import { useCallback, useEffect, useState } from 'react';
import {
  Cast,
  ChevronDown,
  ChevronUp,
  Heart,
  Loader2,
  Share2,
} from 'lucide-react';
import type { ShortVideoItem } from '../../game/economyTypes';
import { soundManager } from '../../game/sound';

interface IphoneShortsAppProps {
  initialSource?: 'shorts' | 'tiktok';
  onCastToTv?: (id: string, title: string) => boolean;
  onShareToWhatsApp?: (video: ShortVideoItem) => void;
}

const CATEGORIES = [
  { label: 'Em alta', q: '' },
  { label: 'Humor', q: 'humor comedia memes brasil' },
  { label: 'Futebol', q: 'futebol dribles gols' },
  { label: 'Games', q: 'minecraft gameplay' },
  { label: 'Dança', q: 'danca trend brasil' },
  { label: 'Música', q: 'musica clipe brasil' },
];

export function IphoneShortsApp({
  initialSource = 'tiktok',
  onCastToTv,
  onShareToWhatsApp,
}: IphoneShortsAppProps) {
  const [source, setSource] = useState<'shorts' | 'tiktok'>(initialSource);
  const [catIdx, setCatIdx] = useState(0);
  const [videos, setVideos] = useState<ShortVideoItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  const fetchVideos = useCallback(async (src: 'shorts' | 'tiktok', q: string, pg: number, append = false) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const url = `/api/short-videos?source=${src}&q=${encodeURIComponent(q)}&page=${pg}`;
      const res = await fetch(url);
      const data = (await res.json()) as { items?: ShortVideoItem[]; error?: string };
      const list = Array.isArray(data.items) ? data.items : [];
      if (append) {
        setVideos((prev) => {
          const seen = new Set(prev.map((v) => v.id));
          return [...prev, ...list.filter((v) => !seen.has(v.id))];
        });
      } else {
        setVideos(list);
        setIdx(0);
      }
      if (list.length === 0 && !append) {
        setErrorMsg(data.error || 'Nenhum vídeo carregado agora.');
      }
    } catch {
      if (!append) setErrorMsg('Falha ao conectar à API de vídeos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchVideos(source, CATEGORIES[catIdx].q, 0, false);
    setPage(0);
  }, [source, catIdx, fetchVideos]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 1800);
  };

  const active = videos[idx];

  const handleNext = () => {
    soundManager.playRemoteClick();
    if (idx + 1 < videos.length) {
      setIdx(idx + 1);
      if (idx + 3 >= videos.length && !loading) {
        const nextP = page + 1;
        setPage(nextP);
        void fetchVideos(source, CATEGORIES[catIdx].q, nextP, true);
      }
    }
  };

  const handlePrev = () => {
    soundManager.playRemoteClick();
    if (idx > 0) setIdx(idx - 1);
  };

  return (
    <div className="h-full w-full bg-black text-white relative overflow-hidden flex flex-col">
      {toast && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-full bg-white text-black text-[9.5px] font-bold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Source Switcher + Categories Overlay */}
      <div className="shrink-0 px-2 pt-1.5 pb-1 bg-gradient-to-b from-black/90 to-transparent z-20 flex flex-col gap-1">
        <div className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => setSource('tiktok')}
            className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-black transition ${
              source === 'tiktok' ? 'bg-gradient-to-r from-[#fe2c55] to-[#25f4ee] text-black' : 'bg-white/15 text-white'
            }`}
          >
            TikTok
          </button>
          <button
            type="button"
            onClick={() => setSource('shorts')}
            className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-black transition ${
              source === 'shorts' ? 'bg-[#ff0000] text-white' : 'bg-white/15 text-white'
            }`}
          >
            Shorts
          </button>
        </div>
        <div className="flex gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORIES.map((c, i) => (
            <button
              key={c.label}
              type="button"
              onClick={() => setCatIdx(i)}
              className={`px-2 py-0.5 rounded-full text-[8px] font-bold whitespace-nowrap ${
                catIdx === i ? 'bg-white text-black' : 'bg-white/15 text-white/85'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main 9:16 Video Viewport */}
      <div className="flex-1 min-h-0 relative bg-black flex items-center justify-center">
        {loading && !active ? (
          <div className="flex flex-col items-center gap-2 text-white/70">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span className="text-[10px]">Carregando {source === 'tiktok' ? 'TikTok' : 'Shorts'}...</span>
          </div>
        ) : errorMsg && !active ? (
          <div className="px-4 text-center text-[10px] text-white/70">{errorMsg}</div>
        ) : active ? (
          <>
            <iframe
              key={`${source}-${active.id}`}
              src={active.embedUrl}
              title={active.title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0 bg-black"
            />

            {/* Right-side vertical TikTok actions */}
            <div className="absolute right-2 bottom-12 z-20 flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundManager.playRemoteClick();
                  setLiked((p) => ({ ...p, [active.id]: !p[active.id] }));
                }}
                className="flex flex-col items-center gap-0.5"
              >
                <div className="w-8 h-8 rounded-full bg-black/55 flex items-center justify-center">
                  <Heart className={`w-4 h-4 ${liked[active.id] ? 'text-[#fe2c55] fill-[#fe2c55]' : 'text-white'}`} />
                </div>
                <span className="text-[8px] font-bold drop-shadow">{liked[active.id] ? 'Curtiu' : 'Curtir'}</span>
              </button>

              {onShareToWhatsApp && (
                <button
                  type="button"
                  onClick={() => {
                    onShareToWhatsApp(active);
                    showToast('Enviado no WhatsApp!');
                  }}
                  className="flex flex-col items-center gap-0.5"
                >
                  <div className="w-8 h-8 rounded-full bg-black/55 flex items-center justify-center">
                    <Share2 className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <span className="text-[8px] font-bold drop-shadow">Zap</span>
                </button>
              )}

              {onCastToTv && (
                <button
                  type="button"
                  onClick={() => {
                    const ok = onCastToTv(active.id, active.title);
                    showToast(ok ? 'Transmitindo na TV 3D!' : 'Ligue uma TV no mundo!');
                  }}
                  className="flex flex-col items-center gap-0.5"
                >
                  <div className="w-8 h-8 rounded-full bg-black/55 flex items-center justify-center">
                    <Cast className="w-3.5 h-3.5 text-sky-400" />
                  </div>
                  <span className="text-[8px] font-bold drop-shadow">TV</span>
                </button>
              )}

              <button
                type="button"
                onClick={handlePrev}
                disabled={idx <= 0}
                className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center disabled:opacity-30"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>

            {/* Bottom Author & Title overlay */}
            <div className="pointer-events-none absolute left-2 right-12 bottom-2 z-20 bg-gradient-to-t from-black/80 via-black/40 to-transparent rounded-xl p-1.5">
              <div className="text-[9.5px] font-black text-white drop-shadow">@{active.author.replace(/\s+/g, '')}</div>
              <div className="text-[8.5px] text-white/90 line-clamp-2 leading-tight">{active.title}</div>
              <div className="text-[7.5px] text-white/65 mt-0.5">{active.views} • {idx + 1}/{videos.length}</div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
