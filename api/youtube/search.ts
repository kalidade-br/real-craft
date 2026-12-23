import { fetchRawStreams } from '../../src/server/liveTvCore.ts';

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
    res.status(405).json({ error: 'Método não permitido.', items: [], continuation: null });
    return;
  }

  const rawQ = req.query?.q;
  const q = typeof rawQ === 'string' ? rawQ.trim().slice(0, 120) : '';
  const isLive = req.query?.live === '1' || req.query?.live === 'true';

  if (!q) {
    res.status(400).json({ error: 'Informe um termo de busca.', items: [], continuation: null });
    return;
  }

  try {
    const rawItems = await fetchRawStreams(q, isLive, 6500, 24);
    const items = rawItems.map((it) => ({
      id: it.id,
      title: it.title,
      channel: it.channel,
      duration: it.duration || (it.isLive ? 'AO VIVO' : ''),
      views: it.views,
      thumbnail: `https://i.ytimg.com/vi/${it.id}/hqdefault.jpg`,
    }));
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=240');
    res.status(200).json({ items, continuation: null, source: 'vercel_api' });
  } catch {
    res.status(502).json({ error: 'Busca indisponível agora.', items: [], continuation: null });
  }
}
