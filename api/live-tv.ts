import { discoverOpenTvChannels, fetchRawStreams } from '../src/server/liveTvCore.ts';

interface VercelLikeReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelLikeRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelLikeRes;
  json: (body: unknown) => void;
  end: () => void;
}

export default async function handler(req: VercelLikeReq, res: VercelLikeRes): Promise<void> {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Método não permitido.', channels: [] });
    return;
  }

  const rawQ = req.query?.q;
  const q = typeof rawQ === 'string' ? rawQ.trim().slice(0, 120) : '';
  const refresh = req.query?.refresh === '1' || req.query?.refresh === 'true';

  try {
    if (q) {
      const items = await fetchRawStreams(q, true, 6500, 12);
      res.setHeader('Cache-Control', 's-maxage=90, stale-while-revalidate=180');
      res.status(200).json({ items, source: 'vercel_api' });
      return;
    }

    const channels = await discoverOpenTvChannels(refresh);
    res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=300');
    res.status(200).json({
      channels,
      total: channels.length,
      updatedAt: Date.now(),
      source: 'vercel_api',
    });
  } catch {
    res.status(502).json({
      error: 'Sinal digital indisponível no momento.',
      channels: [],
    });
  }
}
