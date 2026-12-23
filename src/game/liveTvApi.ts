import { searchYouTube } from './youtubeSearch';

export interface OpenTvChannel {
  num: number;
  name: string;
  program: string;
  broadcaster: string;
  color: string;
  streamId: string;
  isLive: boolean;
  viewers: string;
  category: string;
  isCityNews?: boolean;
  autoDiscovered?: boolean;
}

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const CACHE_TTL_MS = 3 * 60 * 1000;
const LOCAL_API_COOLDOWN_MS = 3 * 60 * 1000;

let cachedChannels: { ts: number; channels: OpenTvChannel[] } | null = null;
let apiUnavailableUntil = 0;

function cleanText(raw: string): string {
  return raw
    .replace(/\|?\s*youtube\s*\|?/gi, '')
    .replace(/ao vivo\s*[-–|•:]+\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeChannel(raw: unknown): OpenTvChannel | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  const streamId = typeof c.streamId === 'string' ? c.streamId.trim() : '';
  const num = Number(c.num);
  if (!YT_ID_RE.test(streamId) || !Number.isFinite(num) || num < 1 || num > 999) return null;
  return {
    num: Math.round(num),
    name: cleanText(String(c.name ?? `Canal ${num}`)).slice(0, 32),
    program: cleanText(String(c.program ?? 'Transmissão Digital')).slice(0, 110),
    broadcaster: cleanText(String(c.broadcaster ?? 'Sinal Aberto')).slice(0, 48),
    color:
      typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#1e3a8a',
    streamId,
    isLive: Boolean(c.isLive),
    viewers: cleanText(String(c.viewers ?? '')).slice(0, 32),
    category: cleanText(String(c.category ?? 'Aberta')).slice(0, 24),
    isCityNews: Boolean(c.isCityNews),
    autoDiscovered: Boolean(c.autoDiscovered),
  };
}

interface ClientSeed {
  num: number;
  name: string;
  color: string;
  category: string;
  query: string;
  fallbackQuery?: string;
  isCityNews?: boolean;
}

const CLIENT_SEEDS: ClientSeed[] = [
  { num: 2, name: 'TV Brasil', color: '#0369a1', category: 'Pública', query: 'TV Brasil ao vivo oficial' },
  { num: 4, name: 'TV Cultura', color: '#0284c7', category: 'Educativa', query: 'TV Cultura ao vivo oficial', fallbackQuery: 'Jornal da Cultura ao vivo' },
  { num: 5, name: 'SBT', color: '#1d4ed8', category: 'Aberta', query: 'SBT News ao vivo', fallbackQuery: 'SBT programa ao vivo oficial' },
  { num: 7, name: 'Globo', color: '#dc2626', category: 'Aberta', query: 'g1 ao vivo globo news', fallbackQuery: 'Jornal Nacional globo hoje' },
  { num: 9, name: 'CNN Brasil', color: '#991b1b', category: 'Notícias', query: 'CNN Brasil ao vivo' },
  { num: 10, name: 'Record', color: '#059669', category: 'Aberta', query: 'Record News ao vivo 24 horas' },
  { num: 12, name: 'Band', color: '#16a34a', category: 'Aberta', query: 'Band Jornalismo ao vivo' },
  { num: 14, name: 'Canal 14', color: '#b91c1c', category: 'Local', query: 'TV Brasil ao vivo oficial', isCityNews: true },
  { num: 15, name: 'RedeTV!', color: '#ea580c', category: 'Aberta', query: 'RedeTV ao vivo jornal' },
  { num: 16, name: 'TV Aparecida', color: '#0f766e', category: 'Aberta', query: 'TV Aparecida ao vivo oficial' },
  { num: 17, name: 'TV Gazeta', color: '#4338ca', category: 'Aberta', query: 'TV Gazeta ao vivo jornal' },
  { num: 18, name: 'TV Câmara', color: '#15803d', category: 'Pública', query: 'TV Camara ao vivo oficial' },
  { num: 19, name: 'TV Senado', color: '#1e3a8a', category: 'Pública', query: 'TV Senado ao vivo oficial' },
  { num: 20, name: 'Jovem Pan News', color: '#b45309', category: 'Notícias', query: 'Jovem Pan News ao vivo' },
];

async function discoverClientFallback(): Promise<OpenTvChannel[]> {
  const usedIds = new Set<string>();
  const usedBroadcasters = new Set<string>();
  const out: OpenTvChannel[] = [];

  const results = await Promise.all(
    CLIENT_SEEDS.map(async (seed) => {
      let res = await searchYouTube({ q: seed.query, live: true, timeoutMs: 7000 });
      let items = (res.items || []).filter((it) => it && YT_ID_RE.test(it.id));
      if (items.length === 0 && seed.fallbackQuery) {
        res = await searchYouTube({ q: seed.fallbackQuery, timeoutMs: 7000 });
        items = (res.items || []).filter((it) => it && YT_ID_RE.test(it.id));
      }
      const chosen = items.find((it) => /ao vivo|live/i.test(it.duration)) ?? items[0];
      return { seed, chosen };
    })
  );

  for (const { seed, chosen } of results) {
    if (!chosen) continue;
    if (!seed.isCityNews) {
      if (usedIds.has(chosen.id)) continue;
      usedIds.add(chosen.id);
      usedBroadcasters.add(chosen.channel.toLowerCase());
    }
    out.push({
      num: seed.num,
      name: seed.name,
      program: cleanText(chosen.title) || 'Transmissão Ao Vivo',
      broadcaster: cleanText(chosen.channel) || seed.name,
      color: seed.color,
      streamId: chosen.id,
      isLive: /ao vivo|live/i.test(chosen.duration),
      viewers: cleanText(chosen.views),
      category: seed.category,
      isCityNews: seed.isCityNews,
      autoDiscovered: false,
    });
  }

  // Extra open broadcast scan directly from browser fallback
  const broad = await searchYouTube({ q: 'TV aberta brasil ao vivo agora', live: true, timeoutMs: 7000 });
  let nextNum = 23;
  for (const it of broad.items || []) {
    if (out.length >= 26) break;
    if (!it || !YT_ID_RE.test(it.id)) continue;
    if (!/ao vivo|live/i.test(it.duration)) continue;
    const bKey = it.channel.toLowerCase();
    if (usedIds.has(it.id) || usedBroadcasters.has(bKey)) continue;
    if (/m[uú]sica|lofi|beats|minecraft|free fire|fortnite|roblox|asmr/i.test(`${it.title} ${it.channel}`)) continue;
    usedIds.add(it.id);
    usedBroadcasters.add(bKey);
    out.push({
      num: nextNum,
      name: cleanText(it.channel).slice(0, 22) || `TV Aberta ${nextNum}`,
      program: cleanText(it.title),
      broadcaster: cleanText(it.channel),
      color: '#0f766e',
      streamId: it.id,
      isLive: true,
      viewers: cleanText(it.views),
      category: 'Sinal Aberto',
      autoDiscovered: true,
    });
    nextNum += 1;
  }

  out.sort((a, b) => a.num - b.num);
  return out;
}

/**
 * Fetches all live Brazilian open-TV channels.
 * Works seamlessly on Express (`server.ts`), Vercel Serverless (`/api/live-tv`),
 * and pure static hosting (automatic proxy fallback).
 */
export async function fetchOpenTvChannels(forceRefresh = false): Promise<OpenTvChannel[]> {
  if (!forceRefresh && cachedChannels && Date.now() - cachedChannels.ts < CACHE_TTL_MS && cachedChannels.channels.length > 0) {
    return cachedChannels.channels;
  }

  if (Date.now() >= apiUnavailableUntil) {
    try {
      const qs = forceRefresh ? '?refresh=1' : '';
      const resp = await fetch(`/api/live-tv${qs}`, {
        signal: AbortSignal.timeout(14000),
      });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.status === 404 || resp.status === 405 || !contentType.includes('application/json')) {
        apiUnavailableUntil = Date.now() + LOCAL_API_COOLDOWN_MS;
      } else if (resp.ok) {
        const data = (await resp.json()) as { channels?: unknown };
        if (Array.isArray(data.channels)) {
          const parsed = data.channels.map(sanitizeChannel).filter((c): c is OpenTvChannel => Boolean(c));
          if (parsed.length > 0) {
            cachedChannels = { ts: Date.now(), channels: parsed };
            return parsed;
          }
        }
      }
    } catch {
      // Fallback below
    }
  }

  const fallback = await discoverClientFallback();
  if (fallback.length > 0) {
    cachedChannels = { ts: Date.now(), channels: fallback };
  }
  return fallback;
}
