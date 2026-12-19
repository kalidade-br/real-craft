import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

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

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/youtube/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rawCont = typeof req.query.continuation === 'string' ? req.query.continuation.trim() : '';
    const rawExclude = typeof req.query.exclude === 'string' ? req.query.exclude : '';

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
    const cacheKey = `q:${q.toLowerCase()}:p:${pageIdx}`;

    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      const filtered = cached.page.items.filter((it) => !seen.has(it.id));
      res.json({ items: filtered, continuation: nextCursor, cached: true });
      return;
    }

    try {
      // Hardcoded official YouTube public search endpoint (never user-provided URL)
      const spParam = spec.sp ? `&sp=${spec.sp}` : '';
      const targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(effectiveQuery)}${spParam}&hl=pt&gl=BR`;
      const response = await fetch(targetUrl, {
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7',
        },
        signal: AbortSignal.timeout(7000),
      });

      if (!response.ok) {
        res.status(502).json({ error: 'YouTube indisponível no momento.', items: [], continuation: null });
        return;
      }

      const html = await response.text();
      const page = parseYouTubeInitialData(html, new Set<string>());

      if (page.items.length > 0) {
        if (searchCache.size > 200) {
          const oldest = searchCache.keys().next().value;
          if (typeof oldest === 'string') searchCache.delete(oldest);
        }
        searchCache.set(cacheKey, { ts: Date.now(), page });
      }

      const filtered = page.items.filter((it) => !seen.has(it.id));
      res.json({ items: filtered, continuation: nextCursor });
    } catch {
      res.status(502).json({ error: 'Não foi possível buscar vídeos agora.', items: [], continuation: null });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BlocoCraft server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
