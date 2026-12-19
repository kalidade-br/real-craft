import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Loader2,
  Maximize2,
  MonitorPlay,
  Play,
  RefreshCw,
  Search,
  Tv,
  X,
} from 'lucide-react';

export interface YouTubeVideoItem {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
}

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const HISTORY_KEY = 'blococraft_yt_history_v1';

interface CategorySpec {
  label: string;
  queries: string[];
}

const QUICK_CATEGORIES: CategorySpec[] = [
  {
    label: 'Em Alta',
    queries: ['em alta brasil hoje', 'videos mais vistos youtube brasil', 'virais brasil 2025'],
  },
  {
    label: 'Desenhos',
    queries: [
      'desenhos animados completos dublado',
      'tom e jerry desenho completo',
      'pica pau desenho completo dublado',
      'turma da monica episodios completos',
      'bob esponja desenho dublado',
    ],
  },
  {
    label: 'Músicas',
    queries: [
      'musicas mais tocadas brasil',
      'sertanejo universitario sucessos',
      'pop internacional hits',
      'rock classico melhores musicas',
      'lofi hip hop relaxar',
    ],
  },
  {
    label: 'Filmes',
    queries: [
      'filme completo dublado acao',
      'filme completo dublado comedia',
      'filme completo dublado aventura',
      'filme de animacao completo dublado',
      'filme ficcao cientifica completo dublado',
    ],
  },
  {
    label: 'Futebol',
    queries: [
      'melhores momentos futebol hoje',
      'gols incríveis futebol mundial',
      'futebol brasileiro melhores lances',
    ],
  },
  {
    label: 'Minecraft',
    queries: [
      'minecraft construcoes casa moderna',
      'minecraft sobrevivencia ep 1',
      'minecraft dicas e segredos',
    ],
  },
  {
    label: 'Comédia',
    queries: [
      'stand up comedy brasil',
      'videos engracados brasil compilacao',
      'pegadinhas engracadas brasil',
    ],
  },
  {
    label: 'Animes',
    queries: [
      'anime completo dublado ep 1',
      'melhores lutas de anime',
      'aberturas de anime classicas',
    ],
  },
  {
    label: 'Documentários',
    queries: [
      'documentario natureza completo dublado',
      'documentario espaco universo',
      'documentario historia mundial',
    ],
  },
  {
    label: 'Receitas',
    queries: [
      'receitas faceis e rapidas',
      'receita bolo de chocolate fofinho',
      'comida de rua brasil',
    ],
  },
  {
    label: 'Notícias',
    queries: [
      'noticias ao vivo brasil',
      'jornal ao vivo hoje',
      'tecnologia novidades hoje',
    ],
  },
];

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (YT_ID_RE.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
      return YT_ID_RE.test(seg) ? seg : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const v = parsed.searchParams.get('v') ?? '';
      if (YT_ID_RE.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return YT_ID_RE.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    // regular search query
  }
  return null;
}

function loadHistory(): YouTubeVideoItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is YouTubeVideoItem =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          YT_ID_RE.test(item.id) &&
          typeof item.title === 'string'
      )
      .slice(0, 40);
  } catch {
    return [];
  }
}

function saveHistory(items: YouTubeVideoItem[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore storage errors
  }
}

interface YouTubeTvModalProps {
  tvName: string;
  initialVideoId?: string;
  initialVideoTitle?: string;
  startInFullscreen?: boolean;
  onWatchOnTv3D: (id: string, title: string) => void;
  onClose: () => void;
}

export function YouTubeTvModal({
  tvName,
  initialVideoId,
  initialVideoTitle,
  startInFullscreen = false,
  onWatchOnTv3D,
  onClose,
}: YouTubeTvModalProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Em Alta');
  const [videos, setVideos] = useState<YouTubeVideoItem[]>([]);
  const [history, setHistory] = useState<YouTubeVideoItem[]>(() => loadHistory());
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [continuation, setContinuation] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<YouTubeVideoItem | null>(() => {
    if (startInFullscreen && initialVideoId && YT_ID_RE.test(initialVideoId)) {
      return {
        id: initialVideoId,
        title: initialVideoTitle || 'Vídeo do YouTube',
        channel: 'YouTube',
        duration: '',
        views: '',
        thumbnail: `https://i.ytimg.com/vi/${initialVideoId}/hqdefault.jpg`,
      };
    }
    return null;
  });

  const seenIdsRef = useRef<Set<string>>(new Set());
  const categoryCursorRef = useRef<Record<string, number>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeQueryRef = useRef<string>('em alta brasil hoje');

  const recordHistory = useCallback((item: YouTubeVideoItem) => {
    setHistory((prev) => {
      const next = [item, ...prev.filter((v) => v.id !== item.id)].slice(0, 40);
      saveHistory(next);
      return next;
    });
  }, []);

  const runSearch = useCallback(
    async (searchText: string, append = false, contToken: string | null = null) => {
      const clean = searchText.trim();
      if (!clean && !contToken) return;

      if (!append) {
        const directId = extractYouTubeId(clean);
        if (directId) {
          const item: YouTubeVideoItem = {
            id: directId,
            title: 'Vídeo carregado por link',
            channel: 'YouTube',
            duration: '',
            views: '',
            thumbnail: `https://i.ytimg.com/vi/${directId}/hqdefault.jpg`,
          };
          recordHistory(item);
          onWatchOnTv3D(item.id, item.title);
          return;
        }
      }

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setErrorMsg(null);
        setShowHistory(false);
        setVideos([]);
        seenIdsRef.current.clear();
        activeQueryRef.current = clean;
      }

      try {
        const excludeIds = Array.from(seenIdsRef.current).slice(-220).join(',');
        const params = new URLSearchParams();
        if (contToken) {
          params.set('continuation', contToken);
        } else {
          params.set('q', clean);
        }
        if (excludeIds) {
          params.set('exclude', excludeIds);
        }

        const resp = await fetch(`/api/youtube/search?${params.toString()}`);
        const data = (await resp.json()) as {
          items?: YouTubeVideoItem[];
          continuation?: string | null;
          error?: string;
        };

        const rawItems = Array.isArray(data.items) ? data.items : [];
        const uniqueNew: YouTubeVideoItem[] = [];
        for (const v of rawItems) {
          if (v && typeof v.id === 'string' && YT_ID_RE.test(v.id) && !seenIdsRef.current.has(v.id)) {
            seenIdsRef.current.add(v.id);
            uniqueNew.push(v);
          }
        }

        setContinuation(typeof data.continuation === 'string' ? data.continuation : null);

        if (append) {
          setVideos((prev) => [...prev, ...uniqueNew]);
        } else {
          setVideos(uniqueNew);
          if (uniqueNew.length === 0) {
            setErrorMsg(
              data.error ||
                'Nenhum vídeo novo encontrado. Tente outro termo ou cole o link de um vídeo.'
            );
          }
        }
      } catch {
        if (!append) {
          setVideos([]);
          setErrorMsg(
            'Busca temporariamente indisponível. Cole qualquer link do YouTube na barra acima.'
          );
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [onWatchOnTv3D, recordHistory]
  );

  useEffect(() => {
    void runSearch('em alta brasil hoje', false, null);
  }, [runSearch]);

  const handleLoadCategory = (cat: CategorySpec, forceNextSubQuery = false) => {
    const prevIdx = categoryCursorRef.current[cat.label] ?? -1;
    const nextIdx = forceNextSubQuery
      ? (prevIdx + 1) % cat.queries.length
      : prevIdx === -1
        ? 0
        : (prevIdx + 1) % cat.queries.length;
    categoryCursorRef.current[cat.label] = nextIdx;
    const q = cat.queries[nextIdx];
    setActiveCategory(cat.label);
    setQuery(q);
    void runSearch(q, false, null);
  };

  const handleWatchOn3DTv = (item: YouTubeVideoItem) => {
    if (!YT_ID_RE.test(item.id)) return;
    recordHistory(item);
    onWatchOnTv3D(item.id, item.title);
  };

  const handleWatchFullscreen = (item: YouTubeVideoItem) => {
    if (!YT_ID_RE.test(item.id)) return;
    recordHistory(item);
    setSelectedVideo(item);
  };

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || showHistory) return;
    if (continuation) {
      void runSearch(activeQueryRef.current, true, continuation);
    } else {
      // Rotate into another sub-query of the active category so videos stay fresh and never repeat
      const cat = QUICK_CATEGORIES.find((c) => c.label === activeCategory);
      if (cat && cat.queries.length > 1) {
        const nextIdx = ((categoryCursorRef.current[cat.label] ?? 0) + 1) % cat.queries.length;
        categoryCursorRef.current[cat.label] = nextIdx;
        void runSearch(cat.queries[nextIdx], true, null);
      }
    }
  }, [activeCategory, continuation, loading, loadingMore, runSearch, showHistory]);

  const handleListScroll = () => {
    const el = scrollRef.current;
    if (!el || !continuation || loading || loadingMore || showHistory) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 260) {
      handleLoadMore();
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveCategory('');
    void runSearch(query, false, null);
  };

  const listToRender = showHistory ? history : videos;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 backdrop-blur-md p-2 sm:p-4"
    >
      <div className="w-full max-w-6xl h-[93vh] sm:h-[89vh] bg-zinc-950 border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Smart TV App Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-3.5 py-2.5 bg-zinc-900/95 border-b border-white/10 shrink-0">
          <div className="flex items-center justify-between sm:justify-start gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center shadow">
                <Play className="w-4 h-4 text-white fill-white ml-0.5" />
              </div>
              <div className="leading-tight">
                <div className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                  <span>YouTube TV</span>
                  {!showHistory && videos.length > 0 && (
                    <span className="text-[10px] font-semibold text-zinc-300 bg-white/10 px-1.5 py-0.5 rounded">
                      {videos.length} únicos
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-zinc-400 truncate max-w-[180px]">{tvName}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar YouTube TV"
              className="sm:hidden w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="flex items-center gap-1.5 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar desenhos, músicas, filmes ou colar link..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-white/15 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 text-xs font-semibold text-white transition-all shrink-0 cursor-pointer"
            >
              Buscar
            </button>
          </form>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar YouTube TV"
            className="hidden sm:flex w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Pills Row */}
        <div className="flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900/60 border-b border-white/10 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowHistory(true);
              setActiveCategory('');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showHistory ? 'bg-white text-zinc-950' : 'bg-white/10 text-zinc-200 hover:bg-white/20'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Recentes</span>
          </button>

          {QUICK_CATEGORIES.map((cat) => {
            const active = !showHistory && activeCategory === cat.label;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => handleLoadCategory(cat, active)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'bg-red-600 text-white' : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                }`}
              >
                <span>{cat.label}</span>
                {active && <RefreshCw className="w-3 h-3 opacity-80" />}
              </button>
            );
          })}
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Fullscreen Preview Player (when user clicks expand) */}
          {selectedVideo && (
            <div className="w-full lg:flex-1 bg-black flex flex-col shrink-0 lg:shrink lg:min-w-0">
              <div className="relative w-full aspect-video lg:aspect-auto lg:flex-1 bg-black">
                <iframe
                  key={selectedVideo.id}
                  src={`https://www.youtube-nocookie.com/embed/${selectedVideo.id}?autoplay=1&rel=0&modestbranding=1`}
                  title={selectedVideo.title}
                  className="absolute inset-0 w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                />
              </div>
              <div className="px-4 py-2.5 bg-zinc-900/95 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">
                    {selectedVideo.title}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {selectedVideo.channel}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleWatchOn3DTv(selectedVideo)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-[11px] font-bold text-white cursor-pointer"
                  >
                    <MonitorPlay className="w-3.5 h-3.5" />
                    <span>Passar na TV 3D</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedVideo(null)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-zinc-200 cursor-pointer"
                  >
                    Catálogo
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Video Results Grid with Infinite Pagination */}
          <div
            ref={scrollRef}
            onScroll={handleListScroll}
            className={`flex-1 overflow-y-auto p-3 bg-zinc-950 min-h-0 ${
              selectedVideo ? 'lg:max-w-[380px] lg:border-l lg:border-white/10' : 'lg:flex-1'
            }`}
          >
            {!selectedVideo && !showHistory && videos.length > 0 && (
              <div className="mb-2.5 px-1 flex items-center justify-between text-[11px] text-zinc-400">
                <span>Toque em qualquer vídeo para passar direto na tela da televisão 3D</span>
              </div>
            )}

            {loading ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center gap-2 text-zinc-400">
                <Loader2 className="w-6 h-6 animate-spin text-red-500" />
                <span className="text-xs font-medium">Buscando vídeos reais do YouTube...</span>
              </div>
            ) : errorMsg && listToRender.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-6 gap-2">
                <Tv className="w-7 h-7 text-zinc-600" />
                <p className="text-xs text-zinc-300 max-w-xs leading-relaxed">{errorMsg}</p>
              </div>
            ) : showHistory && history.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-6 gap-2">
                <Clock className="w-7 h-7 text-zinc-600" />
                <p className="text-xs text-zinc-400">Você ainda não assistiu nenhum vídeo.</p>
              </div>
            ) : (
              <>
                <div
                  className={
                    selectedVideo
                      ? 'flex flex-col gap-2'
                      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3'
                  }
                >
                  {listToRender.map((item) => {
                    const isPlaying = selectedVideo?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`group rounded-xl overflow-hidden border transition-all ${
                          selectedVideo ? 'flex gap-2 p-1.5 items-start' : 'flex flex-col'
                        } ${
                          isPlaying
                            ? 'bg-red-600/20 border-red-500/70'
                            : 'bg-zinc-900/75 border-white/10 hover:bg-zinc-800 hover:border-white/25'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleWatchOn3DTv(item)}
                          title="Passar direto na tela da TV 3D"
                          className={`relative bg-black overflow-hidden shrink-0 cursor-pointer ${
                            selectedVideo ? 'w-32 aspect-video rounded-lg' : 'w-full aspect-video'
                          }`}
                        >
                          <img
                            src={item.thumbnail}
                            alt={item.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          {item.duration && (
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/85 text-[10px] font-semibold text-white">
                              {item.duration}
                            </span>
                          )}
                          <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-red-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow">
                              <MonitorPlay className="w-3 h-3" />
                              <span>Na TV</span>
                            </span>
                          </span>
                        </button>

                        <div
                          className={`flex flex-col justify-between min-w-0 ${
                            selectedVideo ? 'flex-1 py-0.5 pr-1' : 'p-2.5 flex-1'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleWatchOn3DTv(item)}
                            className="text-left cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate mt-1">
                              {item.channel}
                              {item.views ? ` • ${item.views}` : ''}
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 mt-2">
                            <button
                              type="button"
                              onClick={() => handleWatchOn3DTv(item)}
                              className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-red-600/90 hover:bg-red-500 px-2 py-1 text-[10px] font-bold text-white transition-colors cursor-pointer"
                            >
                              <MonitorPlay className="w-3 h-3" />
                              <span>Assistir na TV</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleWatchFullscreen(item)}
                              title="Abrir em Tela Cheia"
                              aria-label="Abrir em Tela Cheia"
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 transition-colors cursor-pointer"
                            >
                              <Maximize2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Load More Infinite Pagination */}
                {!showHistory && (continuation || activeCategory) && (
                  <div className="py-5 flex justify-center">
                    <button
                      type="button"
                      onClick={handleLoadMore}
                      disabled={loadingMore}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-red-400" />
                          <span>Carregando mais vídeos inéditos...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4 text-red-400" />
                          <span>Carregar mais vídeos sem repetir</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
