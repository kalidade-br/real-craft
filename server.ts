import 'dotenv/config';
import dns from 'dns';
import express from 'express';
import fs from 'fs';
import http from 'http';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { registerMultiplayer } from './src/server/multiplayer.ts';
import { discoverOpenTvChannels, fetchRawStreams } from './src/server/liveTvCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const CONT_TOKEN_RE = /^[A-Za-z0-9_-]{8,512}$/;

interface SearchPageSpec {
  sp: string;
  suffix: string;
}

const YT_PAGE_SPECS: SearchPageSpec[] = [
  { sp: '', suffix: '' },
  { sp: 'CAMSAhAB', suffix: '' }, // mais vistos
  { sp: 'EgIYAw%253D%253D', suffix: '' }, // médios (4-20 min)
  { sp: 'EgIYAg%253D%253D', suffix: '' }, // longos (>20 min)
  { sp: 'EgIYAQ%253D%253D', suffix: '' }, // curtos (<4 min)
  { sp: 'CAI%253D', suffix: '' }, // mais recentes
  { sp: 'EgIIBA%253D%253D', suffix: '' }, // este mês
  { sp: 'EgIIBQ%253D%253D', suffix: '' }, // este ano
  { sp: 'EgIgAQ%253D%253D', suffix: '' }, // HD
  { sp: 'CAMSAhAB', suffix: 'melhores' },
  { sp: '', suffix: 'completo' },
  { sp: 'EgIYAg%253D%253D', suffix: 'especial' },
  { sp: '', suffix: '2025' },
  { sp: '', suffix: '2024' },
  { sp: '', suffix: 'classico' },
  { sp: 'CAMSAhAB', suffix: 'top' },
];

function encodeCursor(q: string, p: number): string | null {
  if (!q || p < 0 || p >= YT_PAGE_SPECS.length) return null;
  const payload = JSON.stringify({ q: q.slice(0, 120), p });
  return Buffer.from(payload, 'utf8').toString('base64url');
}

function decodeCursor(token: string): { q: string; p: number } | null {
  if (!CONT_TOKEN_RE.test(token)) return null;
  try {
    const raw = Buffer.from(token, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as { q?: unknown; p?: unknown };
    if (typeof parsed.q !== 'string' || typeof parsed.p !== 'number') return null;
    const q = parsed.q.trim().slice(0, 120);
    const p = Math.floor(parsed.p);
    if (!q || p < 0 || p >= YT_PAGE_SPECS.length) return null;
    return { q, p };
  } catch {
    return null;
  }
}

interface YouTubeSearchItem {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
}

interface ParsedYouTubePage {
  items: YouTubeSearchItem[];
  continuation: string | null;
}

function readTextRun(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as { simpleText?: unknown; runs?: Array<{ text?: unknown }> };
  if (typeof n.simpleText === 'string') return n.simpleText;
  if (Array.isArray(n.runs)) {
    return n.runs
      .map((r) => (typeof r?.text === 'string' ? r.text : ''))
      .join('')
      .trim();
  }
  return '';
}

function walkYouTubeData(
  root: unknown,
  out: YouTubeSearchItem[],
  seen: Set<string>,
  foundContinuation: { token: string | null }
): void {
  if (!root || typeof root !== 'object') return;
  if (Array.isArray(root)) {
    for (const item of root) {
      walkYouTubeData(item, out, seen, foundContinuation);
    }
    return;
  }

  const obj = root as Record<string, unknown>;

  // Capture continuation token for infinite non-repeated pagination
  if (!foundContinuation.token && obj.continuationItemRenderer && typeof obj.continuationItemRenderer === 'object') {
    const cir = obj.continuationItemRenderer as Record<string, unknown>;
    const endpoint = cir.continuationEndpoint as Record<string, unknown> | undefined;
    const cmd = endpoint?.continuationCommand as Record<string, unknown> | undefined;
    if (cmd && typeof cmd.token === 'string' && CONT_TOKEN_RE.test(cmd.token)) {
      foundContinuation.token = cmd.token;
    }
  }

  const vr = obj.videoRenderer as Record<string, unknown> | undefined;
  if (vr && typeof vr === 'object' && out.length < 30) {
    const rawId = vr.videoId;
    if (typeof rawId === 'string' && YT_ID_RE.test(rawId) && !seen.has(rawId)) {
      const title = readTextRun(vr.title).slice(0, 140);
      const channel = (readTextRun(vr.ownerText) || readTextRun(vr.longBylineText) || 'YouTube').slice(0, 80);
      const duration = (readTextRun(vr.lengthText) || 'AO VIVO').slice(0, 20);
      const views = (readTextRun(vr.shortViewCountText) || readTextRun(vr.viewCountText) || '').slice(0, 40);
      if (title) {
        seen.add(rawId);
        out.push({
          id: rawId,
          title,
          channel,
          duration,
          views,
          thumbnail: `https://i.ytimg.com/vi/${rawId}/hqdefault.jpg`,
        });
      }
    }
    return;
  }

  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') {
      walkYouTubeData(val, out, seen, foundContinuation);
    }
  }
}

function parseYouTubeInitialData(html: string, seen: Set<string>): ParsedYouTubePage {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = '];
  let start = -1;
  let markerLen = 0;
  for (const m of markers) {
    const idx = html.indexOf(m);
    if (idx !== -1) {
      start = idx;
      markerLen = m.length;
      break;
    }
  }
  if (start === -1) return { items: [], continuation: null };

  const jsonStart = html.indexOf('{', start + markerLen);
  if (jsonStart === -1) return { items: [], continuation: null };

  let depth = 0;
  let inString = false;
  let escaped = false;
  let jsonEnd = -1;

  for (let i = jsonStart; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        jsonEnd = i + 1;
        break;
      }
    }
  }

  if (jsonEnd === -1) return { items: [], continuation: null };
  const parsed: unknown = JSON.parse(html.slice(jsonStart, jsonEnd));
  const items: YouTubeSearchItem[] = [];
  const foundContinuation = { token: null as string | null };
  walkYouTubeData(parsed, items, seen, foundContinuation);
  return { items, continuation: null };
}

const searchCache = new Map<string, { ts: number; page: ParsedYouTubePage }>();
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_PROXY_BYTES = 2 * 1024 * 1024;
const MAX_PROXY_REDIRECTS = 4;

function isPrivateIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (clean.startsWith('::ffff:')) {
    return isPrivateIp(clean.slice(7));
  }
  const version = net.isIP(clean);
  if (version === 4) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true;
    }
    if (clean.startsWith('ff')) return true;
    return false;
  }
  return true;
}

async function validateExternalUrl(rawUrl: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return null;
  }
  if (net.isIP(host)) {
    return isPrivateIp(host) ? null : parsed;
  }
  try {
    const records = await dns.promises.lookup(host, { all: true });
    if (!records.length) return null;
    for (const rec of records) {
      if (isPrivateIp(rec.address)) return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function readBodyLimited(response: Response, limit: number): Promise<Buffer | null> {
  if (!response.body) {
    const buf = Buffer.from(await response.arrayBuffer());
    return buf.byteLength <= limit ? buf : null;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  return Buffer.concat(chunks);
}

function escapeHtmlAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function injectProxyHtml(html: string, baseUrl: string): string {
  // Strip meta CSP/X-Frame directives so sandboxed frame can render cleanly
  const cleaned = html
    .replace(/<meta[^>]*http-equiv\s*=\s*["']?(?:content-security-policy|x-frame-options|refresh)["']?[^>]*>/gi, '');

  const safeBase = escapeHtmlAttr(baseUrl);
  const navScript = `<base href="${safeBase}"><script>(function(){document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;var h=a.getAttribute('href')||'';if(!h||h.charAt(0)==='#'||/^javascript:/i.test(h))return;try{var u=new URL(h,document.baseURI).href;if(/^https?:/i.test(u)){e.preventDefault();window.parent.postMessage({source:'blococraft-safari',type:'navigate',url:u},'*');}}catch(_){}},true);document.addEventListener('submit',function(e){var f=e.target;if(!f||!f.action)return;try{var method=(f.method||'get').toLowerCase();if(method!=='get')return;var u=new URL(f.action,document.baseURI);var fd=new FormData(f);fd.forEach(function(v,k){if(typeof v==='string')u.searchParams.set(k,v);});e.preventDefault();window.parent.postMessage({source:'blococraft-safari',type:'navigate',url:u.href},'*');}catch(_){}},true);})();</script>`;

  if (/<head[^>]*>/i.test(cleaned)) {
    return cleaned.replace(/<head[^>]*>/i, (m) => `${m}${navScript}`);
  }
  return `${navScript}${cleaned}`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/youtube/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rawCont = typeof req.query.continuation === 'string' ? req.query.continuation.trim() : '';
    const rawExclude = typeof req.query.exclude === 'string' ? req.query.exclude : '';
    const isLive = req.query.live === '1' || req.query.live === 'true';

    let q = rawQ.slice(0, 120);
    let pageIdx = 0;

    if (rawCont) {
      const decoded = decodeCursor(rawCont);
      if (!decoded) {
        res.status(400).json({ error: 'Token de página inválido.', items: [], continuation: null });
        return;
      }
      q = decoded.q;
      pageIdx = decoded.p;
    }

    const seen = new Set<string>();
    if (rawExclude) {
      const ids = rawExclude.split(',').slice(0, 400);
      for (const id of ids) {
        const clean = id.trim();
        if (YT_ID_RE.test(clean)) seen.add(clean);
      }
    }

    if (!q) {
      res.status(400).json({ error: 'Informe um termo de busca.', items: [], continuation: null });
      return;
    }

    const spec = YT_PAGE_SPECS[pageIdx] ?? YT_PAGE_SPECS[0];
    const effectiveQuery = spec.suffix ? `${q} ${spec.suffix}` : q;
    const nextCursor = encodeCursor(q, pageIdx + 1);
    const cacheKey = `q:${q.toLowerCase()}:p:${pageIdx}${isLive ? ':live' : ''}`;

    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      const filtered = cached.page.items.filter((it) => !seen.has(it.id));
      res.json({ items: filtered, continuation: nextCursor, cached: true });
      return;
    }

    const spValue = isLive && pageIdx === 0 ? 'EgJAAQ%253D%253D' : spec.sp;
    const spParam = spValue ? `&sp=${spValue}` : '';
    const targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(effectiveQuery)}${spParam}&hl=pt&gl=BR`;
    const kalidadeProxyUrl = `https://api-kalidade.vercel.app/api/proxy.js?url=${encodeURIComponent(targetUrl)}`;

    const tryFetchPage = async (url: string, timeoutMs: number): Promise<ParsedYouTubePage> => {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) return { items: [], continuation: null };
      const html = await response.text();
      return parseYouTubeInitialData(html, new Set<string>());
    };

    try {
      let page: ParsedYouTubePage = { items: [], continuation: null };
      let source: 'direct' | 'kalidade_proxy' = 'direct';

      try {
        page = await tryFetchPage(targetUrl, 6000);
      } catch {
        // Direct fetch failed; try external proxy below
      }

      if (page.items.length === 0) {
        source = 'kalidade_proxy';
        page = await tryFetchPage(kalidadeProxyUrl, 10000);
      }

      if (page.items.length > 0) {
        if (searchCache.size > 200) {
          const oldest = searchCache.keys().next().value;
          if (typeof oldest === 'string') searchCache.delete(oldest);
        }
        searchCache.set(cacheKey, { ts: Date.now(), page });
      }

      const filtered = page.items.filter((it) => !seen.has(it.id));
      res.json({ items: filtered, continuation: nextCursor, source });
    } catch {
      res.status(502).json({ error: 'Não foi possível buscar vídeos agora.', items: [], continuation: null });
    }
  });

  // Dynamic open-TV live channel discovery API (shared with Vercel serverless /api/live-tv)
  app.get('/api/live-tv', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    const refresh = req.query.refresh === '1' || req.query.refresh === 'true';

    try {
      if (rawQ) {
        const items = await fetchRawStreams(rawQ, true, 6500, 12);
        res.json({ items, source: 'local' });
        return;
      }
      const channels = await discoverOpenTvChannels(refresh);
      res.json({
        channels,
        total: channels.length,
        updatedAt: Date.now(),
        source: 'local',
      });
    } catch {
      res.status(502).json({
        error: 'Sinal digital indisponível no momento.',
        channels: [],
      });
    }
  });

  // Real vertical video API for YouTube Shorts & TikTok feed inside the iPhone
  app.get('/api/short-videos', async (req, res) => {
    const rawSource = req.query.source === 'tiktok' ? 'tiktok' : 'shorts';
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const rawPage = Number(req.query.page ?? 0);
    const pageIdx = Number.isFinite(rawPage) ? Math.max(0, Math.min(8, Math.floor(rawPage))) : 0;

    const baseQuery = rawQ
      ? rawQ
      : rawSource === 'tiktok'
      ? 'tiktok brasil viral'
      : 'youtube shorts brasil humor';
    const pageSuffixes = ['', 'hoje', 'engraçado', 'trend', 'top', 'viral', '2025', 'incrivel', 'memes'];
    const suffix = pageSuffixes[pageIdx] || '';
    const effectiveQuery =
      rawSource === 'tiktok'
        ? `${baseQuery} shorts ${suffix}`.trim()
        : `${baseQuery} #shorts ${suffix}`.trim();

    const cacheKey = `sv:${rawSource}:${effectiveQuery.toLowerCase()}`;
    const cached = searchCache.get(cacheKey);
    const mapItems = (items: YouTubeSearchItem[]) =>
      items.slice(0, 20).map((it) => ({
        id: it.id,
        source: rawSource,
        title: it.title,
        author: it.channel,
        views: it.views || 'em alta',
        duration: it.duration || '0:45',
        thumbnail: it.thumbnail,
        embedUrl: `https://www.youtube.com/embed/${it.id}?autoplay=1&rel=0&playsinline=1&loop=1&playlist=${it.id}&modestbranding=1`,
        externalUrl: `https://www.youtube.com/shorts/${it.id}`,
      }));

    if (cached && Date.now() - cached.ts < CACHE_TTL_MS && cached.page.items.length > 0) {
      res.json({ items: mapItems(cached.page.items), source: rawSource, nextPage: pageIdx + 1 });
      return;
    }

    const buildUrl = (q: string, useShortFilter: boolean) =>
      `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}${
        useShortFilter ? '&sp=EgIYAQ%3D%3D' : ''
      }&hl=pt&gl=BR`;
    const targetUrl = buildUrl(effectiveQuery, true);
    const broadUrl = buildUrl(rawSource === 'tiktok' ? 'tiktok brasil' : 'shorts brasil', false);
    const kalidadeProxyUrl = `https://api-kalidade.vercel.app/api/proxy.js?url=${encodeURIComponent(targetUrl)}`;

    const tryFetch = async (url: string, timeoutMs: number): Promise<ParsedYouTubePage> => {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) return { items: [], continuation: null };
      const html = await response.text();
      return parseYouTubeInitialData(html, new Set<string>());
    };

    try {
      let page: ParsedYouTubePage = { items: [], continuation: null };
      try {
        page = await tryFetch(targetUrl, 6000);
      } catch {
        // fallback below
      }
      if (page.items.length === 0) {
        try {
          page = await tryFetch(broadUrl, 6000);
        } catch {
          // fallback below
        }
      }
      if (page.items.length === 0) {
        page = await tryFetch(kalidadeProxyUrl, 9000);
      }
      if (page.items.length > 0) {
        searchCache.set(cacheKey, { ts: Date.now(), page });
      }
      res.json({ items: mapItems(page.items), source: rawSource, nextPage: pageIdx + 1 });
    } catch {
      res.status(502).json({ error: 'Não foi possível carregar vídeos curtos agora.', items: [], source: rawSource });
    }
  });

  app.get('/api/web-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).type('text/plain').send('URL inválida.');
      return;
    }

    let currentUrl = await validateExternalUrl(rawUrl);
    if (!currentUrl) {
      res.status(400).type('text/plain').send('Endereço bloqueado ou inválido.');
      return;
    }

    try {
      let response: Response | null = null;
      for (let hop = 0; hop <= MAX_PROXY_REDIRECTS; hop++) {
        const resp = await fetch(currentUrl.href, {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.7',
            'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7',
          },
          signal: AbortSignal.timeout(9000),
        });

        if (resp.status >= 300 && resp.status < 400) {
          const loc = resp.headers.get('location');
          if (!loc || hop === MAX_PROXY_REDIRECTS) {
            res.status(502).type('text/plain').send('Muitos redirecionamentos.');
            return;
          }
          const nextCandidate = new URL(loc, currentUrl.href).href;
          const nextValid = await validateExternalUrl(nextCandidate);
          if (!nextValid) {
            res.status(400).type('text/plain').send('Redirecionamento bloqueado.');
            return;
          }
          currentUrl = nextValid;
          continue;
        }
        response = resp;
        break;
      }

      if (!response) {
        res.status(502).type('text/plain').send('Sem resposta do site.');
        return;
      }

      const contentType = (response.headers.get('content-type') || 'text/plain').toLowerCase();
      const body = await readBodyLimited(response, MAX_PROXY_BYTES);
      if (!body) {
        res.status(413).type('text/plain').send('Página muito grande para carregar no proxy local.');
        return;
      }

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cache-Control', 'no-store');
      // Opaque-origin sandbox: external site scripts can never read app origin/cookies/storage
      res.setHeader('Content-Security-Policy', 'sandbox allow-scripts allow-forms allow-popups');

      if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
        const html = injectProxyHtml(body.toString('utf8'), currentUrl.href);
        res.status(response.status).type('text/html; charset=utf-8').send(html);
        return;
      }

      if (contentType.startsWith('text/plain') || contentType.startsWith('application/json')) {
        res.status(response.status).type('text/plain; charset=utf-8').send(body.toString('utf8'));
        return;
      }

      res.status(415).type('text/plain').send('Tipo de conteúdo não suportado no proxy local.');
    } catch {
      res.status(502).type('text/plain').send('Não foi possível abrir este site pelo proxy local.');
    }
  });

  const httpServer = http.createServer(app);
  const closeMultiplayer = registerMultiplayer(app, httpServer);
  let viteClose: (() => Promise<void>) | null = null;

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    viteClose = () => vite.close();
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down REAL CRAFT server...`);
    const forceTimer = setTimeout(() => process.exit(0), 2500);
    forceTimer.unref();
    httpServer.closeAllConnections?.();
    httpServer.close(async () => {
      try {
        await closeMultiplayer();
        await viteClose?.();
      } catch {
        // ignore close errors during shutdown
      }
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Stop the existing server process and try again.`);
    } else {
      console.error('Server error:', err);
    }
    process.exit(1);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`REAL CRAFT server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
