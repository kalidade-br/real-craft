// Shared pure-TS live open TV discovery core (works in Express, Vercel Serverless, and Node ESM)

export const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
export const KALIDADE_PROXY_URL = 'https://api-kalidade.vercel.app/api/proxy.js?url=';
const LIVE_SP = 'EgJAAQ%253D%253D';
const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

export interface DiscoveredTvChannel {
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

export interface RawStreamEntry {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  isLive: boolean;
}

interface ChannelSeed {
  num: number;
  name: string;
  fallbackProgram: string;
  color: string;
  category: string;
  query: string;
  fallbackQuery?: string;
  isCityNews?: boolean;
}

export const OPEN_TV_SEEDS: ChannelSeed[] = [
  {
    num: 2,
    name: 'TV Brasil',
    fallbackProgram: 'Programação Nacional • Aberta',
    color: '#0369a1',
    category: 'Pública',
    query: 'TV Brasil ao vivo oficial',
    fallbackQuery: 'Reporter Brasil TV Brasil ao vivo',
  },
  {
    num: 4,
    name: 'TV Cultura',
    fallbackProgram: 'Cultura & Jornalismo',
    color: '#0284c7',
    category: 'Educativa',
    query: 'TV Cultura ao vivo oficial',
    fallbackQuery: 'Jornal da Cultura ao vivo',
  },
  {
    num: 5,
    name: 'SBT',
    fallbackProgram: 'Jornalismo & Entretenimento',
    color: '#1d4ed8',
    category: 'Aberta',
    query: 'SBT News ao vivo',
    fallbackQuery: 'SBT ao vivo programa oficial',
  },
  {
    num: 7,
    name: 'Globo',
    fallbackProgram: 'Jornalismo Nacional • g1',
    color: '#dc2626',
    category: 'Aberta',
    query: 'g1 ao vivo globo news',
    fallbackQuery: 'Jornal Nacional globo hoje',
  },
  {
    num: 9,
    name: 'CNN Brasil',
    fallbackProgram: 'Notícias 24h',
    color: '#991b1b',
    category: 'Notícias',
    query: 'CNN Brasil ao vivo',
  },
  {
    num: 10,
    name: 'Record',
    fallbackProgram: 'Record News 24h',
    color: '#059669',
    category: 'Aberta',
    query: 'Record News ao vivo 24 horas',
    fallbackQuery: 'Record TV jornal ao vivo',
  },
  {
    num: 12,
    name: 'Band',
    fallbackProgram: 'Band Jornalismo',
    color: '#16a34a',
    category: 'Aberta',
    query: 'Band Jornalismo ao vivo',
    fallbackQuery: 'Jornal da Band ao vivo',
  },
  {
    num: 14,
    name: 'Canal 14',
    fallbackProgram: 'Plantão da Cidade / TV Aberta',
    color: '#b91c1c',
    category: 'Local',
    query: 'TV Brasil ao vivo oficial',
    fallbackQuery: 'TV Brasil jornal ao vivo',
    isCityNews: true,
  },
  {
    num: 15,
    name: 'RedeTV!',
    fallbackProgram: 'Sinal Aberto Nacional',
    color: '#ea580c',
    category: 'Aberta',
    query: 'RedeTV ao vivo jornal',
  },
  {
    num: 16,
    name: 'TV Aparecida',
    fallbackProgram: 'Variedades & Família',
    color: '#0f766e',
    category: 'Aberta',
    query: 'TV Aparecida ao vivo oficial',
  },
  {
    num: 17,
    name: 'TV Gazeta',
    fallbackProgram: 'Jornalismo & Variedades',
    color: '#4338ca',
    category: 'Aberta',
    query: 'TV Gazeta ao vivo jornal',
  },
  {
    num: 18,
    name: 'TV Câmara',
    fallbackProgram: 'Sessões & Notícias',
    color: '#15803d',
    category: 'Pública',
    query: 'TV Camara ao vivo oficial',
  },
  {
    num: 19,
    name: 'TV Senado',
    fallbackProgram: 'Plenário & Jornalismo',
    color: '#1e3a8a',
    category: 'Pública',
    query: 'TV Senado ao vivo oficial',
  },
  {
    num: 20,
    name: 'Jovem Pan News',
    fallbackProgram: 'Jornalismo 24h',
    color: '#b45309',
    category: 'Notícias',
    query: 'Jovem Pan News ao vivo',
  },
  {
    num: 21,
    name: 'Canal Gov',
    fallbackProgram: 'Sinal Público Federal',
    color: '#047857',
    category: 'Pública',
    query: 'Canal Gov ao vivo oficial',
  },
  {
    num: 22,
    name: 'SBT Regional',
    fallbackProgram: 'Afiliada Aberta • Ao Vivo',
    color: '#2563eb',
    category: 'Aberta',
    query: 'SBT afiliada ao vivo jornal local',
  },
];

const DISCOVERY_QUERIES = [
  'TV aberta brasil ao vivo agora',
  'jornal ao vivo 24 horas brasil',
  'noticias brasil ao vivo agora',
];

const EXTRA_COLORS = [
  '#0f766e',
  '#4f46e5',
  '#be123c',
  '#0369a1',
  '#15803d',
  '#a21caf',
  '#c2410c',
  '#1d4ed8',
];

function cleanBroadcastText(raw: string): string {
  return raw
    .replace(/\|?\s*youtube\s*\|?/gi, '')
    .replace(/ao vivo\s*[-–|•:]+\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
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

function isLiveBadgePresent(vr: Record<string, unknown>, durationText: string): boolean {
  if (/ao vivo|live/i.test(durationText)) return true;
  const badges = vr.badges;
  if (Array.isArray(badges)) {
    for (const b of badges) {
      const lbl = (b as { metadataBadgeRenderer?: { style?: string; label?: string } })?.metadataBadgeRenderer;
      if (lbl?.style === 'BADGE_STYLE_TYPE_LIVE_NOW') return true;
      if (typeof lbl?.label === 'string' && /ao vivo|live/i.test(lbl.label)) return true;
    }
  }
  const overlays = vr.thumbnailOverlays;
  if (Array.isArray(overlays)) {
    for (const ov of overlays) {
      const st = (ov as { thumbnailOverlayTimeStatusRenderer?: { style?: string } })?.thumbnailOverlayTimeStatusRenderer?.style;
      if (st === 'LIVE') return true;
    }
  }
  return false;
}

function walkStreams(root: unknown, out: RawStreamEntry[], seen: Set<string>, limit: number): void {
  if (!root || typeof root !== 'object' || out.length >= limit) return;
  if (Array.isArray(root)) {
    for (const item of root) {
      walkStreams(item, out, seen, limit);
      if (out.length >= limit) return;
    }
    return;
  }

  const obj = root as Record<string, unknown>;
  const vr = obj.videoRenderer as Record<string, unknown> | undefined;
  if (vr && typeof vr === 'object') {
    const rawId = vr.videoId;
    if (typeof rawId === 'string' && YT_ID_RE.test(rawId) && !seen.has(rawId)) {
      const title = cleanBroadcastText(readTextRun(vr.title)).slice(0, 110);
      const channel = cleanBroadcastText(readTextRun(vr.ownerText) || readTextRun(vr.longBylineText) || 'Sinal Digital').slice(0, 56);
      const duration = readTextRun(vr.lengthText).slice(0, 24);
      const isLive = isLiveBadgePresent(vr, duration);
      const views = cleanBroadcastText(readTextRun(vr.shortViewCountText) || readTextRun(vr.viewCountText) || '').slice(0, 32);
      if (title) {
        seen.add(rawId);
        out.push({ id: rawId, title, channel, duration: isLive ? 'AO VIVO' : duration, views, isLive });
      }
    }
    return;
  }

  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') {
      walkStreams(val, out, seen, limit);
      if (out.length >= limit) return;
    }
  }
}

export function parseStreamsFromHtml(html: string, limit = 16): RawStreamEntry[] {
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
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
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
    const out: RawStreamEntry[] = [];
    walkStreams(parsed, out, new Set<string>(), limit);
    return out;
  } catch {
    return [];
  }
}

export async function fetchRawStreams(
  query: string,
  liveOnly: boolean,
  timeoutMs = 5500,
  limit = 12
): Promise<RawStreamEntry[]> {
  const q = query.trim().slice(0, 120);
  if (!q) return [];
  const sp = liveOnly ? `&sp=${LIVE_SP}` : '';
  const targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}${sp}&hl=pt&gl=BR`;
  const proxyUrl = `${KALIDADE_PROXY_URL}${encodeURIComponent(targetUrl)}`;

  const attempt = async (url: string, ms: number): Promise<RawStreamEntry[]> => {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': DEFAULT_UA,
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7',
      },
      signal: AbortSignal.timeout(ms),
    });
    if (!resp.ok) return [];
    const html = await resp.text();
    return parseStreamsFromHtml(html, limit);
  };

  try {
    const direct = await attempt(targetUrl, timeoutMs);
    if (direct.length > 0) return direct;
  } catch {
    // Fallback to external proxy below
  }

  try {
    return await attempt(proxyUrl, timeoutMs + 2500);
  } catch {
    return [];
  }
}

let cachedList: { ts: number; channels: DiscoveredTvChannel[] } | null = null;
const CACHE_TTL_MS = 4 * 60 * 1000;

export async function discoverOpenTvChannels(forceRefresh = false): Promise<DiscoveredTvChannel[]> {
  if (!forceRefresh && cachedList && Date.now() - cachedList.ts < CACHE_TTL_MS && cachedList.channels.length > 0) {
    return cachedList.channels;
  }

  const usedIds = new Set<string>();
  const usedBroadcasters = new Set<string>();
  const channels: DiscoveredTvChannel[] = [];

  // Resolve curated Brazilian open TV channels in parallel batches
  const seedResults = await Promise.all(
    OPEN_TV_SEEDS.map(async (seed) => {
      let items = await fetchRawStreams(seed.query, true, 5200, 8);
      let chosen = items.find((it) => it.isLive) ?? items[0];
      if (!chosen && seed.fallbackQuery) {
        items = await fetchRawStreams(seed.fallbackQuery, false, 4800, 6);
        chosen = items.find((it) => it.isLive) ?? items[0];
      }
      return { seed, chosen };
    })
  );

  for (const { seed, chosen } of seedResults) {
    if (!chosen) continue;
    // Allow Canal 14 to share TV Brasil stream when city is calm
    if (!seed.isCityNews) {
      if (usedIds.has(chosen.id)) continue;
      usedIds.add(chosen.id);
      usedBroadcasters.add(chosen.channel.toLowerCase());
    }
    channels.push({
      num: seed.num,
      name: seed.name,
      program: chosen.title || seed.fallbackProgram,
      broadcaster: chosen.channel || seed.name,
      color: seed.color,
      streamId: chosen.id,
      isLive: chosen.isLive,
      viewers: chosen.views,
      category: seed.category,
      isCityNews: seed.isCityNews,
      autoDiscovered: false,
    });
  }

  // Broad discovery pass to find MORE live open-TV channels automatically!
  const discBatches = await Promise.all(
    DISCOVERY_QUERIES.map((dq) => fetchRawStreams(dq, true, 4800, 14))
  );

  let nextNum = 23;
  for (const batch of discBatches) {
    for (const item of batch) {
      if (channels.length >= 30) break;
      if (!item.isLive) continue;
      const bKey = item.channel.toLowerCase();
      if (usedIds.has(item.id) || usedBroadcasters.has(bKey)) continue;
      if (/m[uú]sica|lofi|beats|study|chill|gaming|minecraft|free fire|fortnite|roblox|asmr/i.test(`${item.title} ${item.channel}`)) {
        continue;
      }
      usedIds.add(item.id);
      usedBroadcasters.add(bKey);
      const shortName = item.channel.replace(/\s*(oficial|live|ao vivo|tv)\s*$/i, '').trim().slice(0, 22) || `TV Aberta ${nextNum}`;
      channels.push({
        num: nextNum,
        name: shortName,
        program: item.title,
        broadcaster: item.channel,
        color: EXTRA_COLORS[nextNum % EXTRA_COLORS.length],
        streamId: item.id,
        isLive: true,
        viewers: item.views,
        category: 'Sinal Aberto',
        autoDiscovered: true,
      });
      nextNum += 1;
    }
  }

  channels.sort((a, b) => a.num - b.num);
  if (channels.length > 0) {
    cachedList = { ts: Date.now(), channels };
  }
  return channels;
}
