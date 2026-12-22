import { RokuVideoItem } from './rokuTypes';

export const KALIDADE_PROXY_URL = 'https://api-kalidade.vercel.app/api/proxy.js?url=';

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const CONT_TOKEN_RE = /^[A-Za-z0-9_-]{8,512}$/;
const CACHE_TTL_MS = 5 * 60 * 1000;
const LOCAL_API_COOLDOWN_MS = 5 * 60 * 1000;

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

export interface YouTubeSearchResponse {
  items: RokuVideoItem[];
  continuation: string | null;
  error?: string;
  cached?: boolean;
  source?: 'local' | 'kalidade_proxy';
}

export interface YouTubeSearchOptions {
  q?: string;
  continuation?: string | null;
  exclude?: string;
  timeoutMs?: number;
  live?: boolean;
}

const proxyCache = new Map<string, { ts: number; items: RokuVideoItem[] }>();
let localApiUnavailableUntil = 0;

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function encodeCursor(q: string, p: number): string | null {
  if (!q || p < 0 || p >= YT_PAGE_SPECS.length) return null;
  try {
    return utf8ToBase64Url(JSON.stringify({ q: q.slice(0, 120), p }));
  } catch {
    return null;
  }
}

function decodeCursor(token: string): { q: string; p: number } | null {
  if (!CONT_TOKEN_RE.test(token)) return null;
  try {
    const parsed = JSON.parse(base64UrlToUtf8(token)) as { q?: unknown; p?: unknown };
    if (typeof parsed.q !== 'string' || typeof parsed.p !== 'number') return null;
    const q = parsed.q.trim().slice(0, 120);
    const p = Math.floor(parsed.p);
    if (!q || p < 0 || p >= YT_PAGE_SPECS.length) return null;
    return { q, p };
  } catch {
    return null;
  }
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

function walkYouTubeData(root: unknown, out: RokuVideoItem[], seen: Set<string>): void {
  if (!root || typeof root !== 'object' || out.length >= 30) return;
  if (Array.isArray(root)) {
    for (const item of root) {
      walkYouTubeData(item, out, seen);
      if (out.length >= 30) return;
    }
    return;
  }

  const obj = root as Record<string, unknown>;
  const vr = obj.videoRenderer as Record<string, unknown> | undefined;
  if (vr && typeof vr === 'object') {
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
      walkYouTubeData(val, out, seen);
      if (out.length >= 30) return;
    }
  }
}

export function parseYouTubeInitialDataClient(html: string): RokuVideoItem[] {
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
  if (start === -1) return [];

  const jsonStart = html.indexOf('{', start + markerLen);
  if (jsonStart === -1) return [];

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

  if (jsonEnd === -1) return [];

  try {
    const parsed: unknown = JSON.parse(html.slice(jsonStart, jsonEnd));
    const items: RokuVideoItem[] = [];
    walkYouTubeData(parsed, items, new Set<string>());
    return items;
  } catch {
    return [];
  }
}

function buildExcludeSet(exclude?: string): Set<string> {
  const seen = new Set<string>();
  if (!exclude) return seen;
  for (const rawId of exclude.split(',').slice(0, 400)) {
    const clean = rawId.trim();
    if (YT_ID_RE.test(clean)) seen.add(clean);
  }
  return seen;
}

function sanitizeItems(rawItems: unknown): RokuVideoItem[] {
  if (!Array.isArray(rawItems)) return [];
  const out: RokuVideoItem[] = [];
  const seen = new Set<string>();
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const v = entry as Record<string, unknown>;
    const id = typeof v.id === 'string' ? v.id.trim() : '';
    if (!YT_ID_RE.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      title: String(v.title ?? 'Vídeo do YouTube').slice(0, 140),
      channel: String(v.channel ?? 'YouTube').slice(0, 80),
      duration: String(v.duration ?? '').slice(0, 20),
      views: String(v.views ?? '').slice(0, 40),
      thumbnail:
        typeof v.thumbnail === 'string' && v.thumbnail.startsWith('https://')
          ? v.thumbnail
          : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    });
  }
  return out;
}

async function fetchViaLocalApi(
  options: YouTubeSearchOptions
): Promise<YouTubeSearchResponse | null> {
  if (Date.now() < localApiUnavailableUntil) return null;

  const params = new URLSearchParams();
  if (options.continuation) {
    params.set('continuation', options.continuation);
  } else if (options.q) {
    params.set('q', options.q.trim());
  }
  if (options.exclude) {
    params.set('exclude', options.exclude);
  }
  if (options.live) {
    params.set('live', '1');
  }

  try {
    const resp = await fetch(`/api/youtube/search?${params.toString()}`, {
      signal: AbortSignal.timeout(options.timeoutMs ?? 6000),
    });

    // Static hosting (e.g. Vercel SPA without backend) returns 404 or index.html
    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (resp.status === 404 || resp.status === 405 || !contentType.includes('application/json')) {
      localApiUnavailableUntil = Date.now() + LOCAL_API_COOLDOWN_MS;
      return null;
    }

    if (!resp.ok) return null;

    const data = (await resp.json()) as {
      items?: unknown;
      continuation?: unknown;
      error?: unknown;
      cached?: unknown;
    };
    const items = sanitizeItems(data.items);
    if (items.length === 0) return null;

    return {
      items,
      continuation: typeof data.continuation === 'string' ? data.continuation : null,
      cached: Boolean(data.cached),
      source: 'local',
    };
  } catch {
    return null;
  }
}

async function fetchViaKalidadeProxy(
  options: YouTubeSearchOptions
): Promise<YouTubeSearchResponse> {
  const seen = buildExcludeSet(options.exclude);
  let q = (options.q ?? '').trim().slice(0, 120);
  let pageIdx = 0;

  if (options.continuation) {
    const decoded = decodeCursor(options.continuation);
    if (!decoded) {
      return { items: [], continuation: null, error: 'Token de página inválido.', source: 'kalidade_proxy' };
    }
    q = decoded.q;
    pageIdx = decoded.p;
  }

  if (!q) {
    return { items: [], continuation: null, error: 'Informe um termo de busca.', source: 'kalidade_proxy' };
  }

  const spec = YT_PAGE_SPECS[pageIdx] ?? YT_PAGE_SPECS[0];
  const effectiveQuery = spec.suffix ? `${q} ${spec.suffix}` : q;
  const nextCursor = encodeCursor(q, pageIdx + 1);
  const cacheKey = `q:${q.toLowerCase()}:p:${pageIdx}${options.live ? ':live' : ''}`;

  const cached = proxyCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return {
      items: cached.items.filter((it) => !seen.has(it.id)),
      continuation: nextCursor,
      cached: true,
      source: 'kalidade_proxy',
    };
  }

  const spValue = options.live && pageIdx === 0 ? 'EgJAAQ%253D%253D' : spec.sp;
  const spParam = spValue ? `&sp=${spValue}` : '';
  const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(effectiveQuery)}${spParam}&hl=pt&gl=BR`;
  const proxyUrl = `${KALIDADE_PROXY_URL}${encodeURIComponent(youtubeUrl)}`;

  try {
    const resp = await fetch(proxyUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(options.timeoutMs ?? 12000),
    });

    if (!resp.ok) {
      return {
        items: [],
        continuation: null,
        error: 'Proxy do YouTube indisponível no momento.',
        source: 'kalidade_proxy',
      };
    }

    const html = await resp.text();
    const parsed = parseYouTubeInitialDataClient(html);

    if (parsed.length > 0) {
      if (proxyCache.size > 120) {
        const oldest = proxyCache.keys().next().value;
        if (typeof oldest === 'string') proxyCache.delete(oldest);
      }
      proxyCache.set(cacheKey, { ts: Date.now(), items: parsed });
    }

    const filtered = parsed.filter((it) => !seen.has(it.id));
    return {
      items: filtered,
      continuation: nextCursor,
      error: filtered.length === 0 ? 'Nenhum vídeo encontrado.' : undefined,
      source: 'kalidade_proxy',
    };
  } catch {
    return {
      items: [],
      continuation: null,
      error: 'Não foi possível buscar vídeos agora.',
      source: 'kalidade_proxy',
    };
  }
}

/**
 * Fetches YouTube search results using the local `/api/youtube/search` endpoint first,
 * and automatically falls back to `https://api-kalidade.vercel.app/api/proxy.js?url=`
 * when running without a backend (e.g. static Vercel deploy) or when the local API fails.
 */
export async function searchYouTube(options: YouTubeSearchOptions): Promise<YouTubeSearchResponse> {
  const localResult = await fetchViaLocalApi(options);
  if (localResult && localResult.items.length > 0) {
    return localResult;
  }
  return fetchViaKalidadeProxy(options);
}
