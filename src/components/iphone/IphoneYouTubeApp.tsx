import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Cast,
  ChevronDown,
  ChevronUp,
  Flame,
  Home,
  Loader2,
  PlaySquare,
  Search,
  ThumbsUp,
  User,
  X,
} from 'lucide-react';
import { RokuVideoItem } from '../../game/rokuTypes';
import { soundManager } from '../../game/sound';
import { IosKeyboard } from '../IosKeyboard';

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const SAVED_VIDEOS_KEY = 'blococraft_ios_yt_saved_v1';

type YtPhoneTab = 'home' | 'shorts' | 'subs' | 'you';

const CATEGORIES = [
  { label: 'Tudo', query: 'em alta brasil hoje' },
  { label: 'Música', query: 'musicas mais tocadas brasil clipe' },
  { label: 'Jogos', query: 'minecraft construcoes moderna' },
  { label: 'Desenhos', query: 'desenho animado dublado completo' },
  { label: 'Ao vivo', query: 'noticias ao vivo brasil' },
  { label: 'Futebol', query: 'melhores momentos futebol hoje' },
  { label: 'Animes', query: 'anime abertura momentos' },
  { label: 'Comédia', query: 'stand up comedy brasil' },
];

function loadSavedVideos(): RokuVideoItem[] {
  try {
    const raw = localStorage.getItem(SAVED_VIDEOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is RokuVideoItem => v && typeof v.id === 'string' && YT_ID_RE.test(v.id));
  } catch {
    return [];
  }
}

interface IphoneYouTubeAppProps {
  dark: boolean;
  onCastToTv?: (id: string, title: string) => boolean;
  onPlayingChange?: (playing: { title: string; channel: string } | null) => void;
  onKeyboardVisibleChange?: (visible: boolean) => void;
}

export function IphoneYouTubeApp({
  dark,
  onCastToTv,
  onPlayingChange,
  onKeyboardVisibleChange,
}: IphoneYouTubeAppProps) {
  const [tab, setTab] = useState<YtPhoneTab>('home');
  const [activeChip, setActiveChip] = useState(0);
  const [videos, setVideos] = useState<RokuVideoItem[]>([]);
  const [shorts, setShorts] = useState<RokuVideoItem[]>([]);
  const [shortsIdx, setShortsIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [kbOpen, setKbOpen] = useState(false);
  const [playing, setPlaying] = useState<RokuVideoItem | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [subChannels, setSubChannels] = useState<Record<string, boolean>>({});
  const [savedVideos, setSavedVideos] = useState<RokuVideoItem[]>(() => loadSavedVideos());
  const [history, setHistory] = useState<RokuVideoItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    onKeyboardVisibleChange?.(kbOpen);
    return () => onKeyboardVisibleChange?.(false);
  }, [kbOpen, onKeyboardVisibleChange]);

  useEffect(() => {
    if (playing) {
      onPlayingChange?.({ title: playing.title, channel: playing.channel });
    } else if (tab === 'shorts' && shorts[shortsIdx]) {
      onPlayingChange?.({ title: shorts[shortsIdx].title, channel: shorts[shortsIdx].channel });
    } else {
      onPlayingChange?.(null);
    }
  }, [playing, tab, shorts, shortsIdx, onPlayingChange]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2000);
  };

  const fetchList = useCallback(async (query: string, mode: 'feed' | 'shorts' = 'feed') => {
    const clean = query.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch(`/api/youtube/search?q=${encodeURIComponent(clean)}`);
      const data = (await resp.json()) as { items?: RokuVideoItem[]; error?: string };
      const valid = Array.isArray(data.items)
        ? data.items.filter((v) => v && typeof v.id === 'string' && YT_ID_RE.test(v.id)).slice(0, 18)
        : [];
      if (mode === 'shorts') {
        setShorts(valid);
        setShortsIdx(0);
      } else {
        setVideos(valid);
      }
      if (valid.length === 0) setErrorMsg(data.error || 'Nenhum vídeo encontrado.');
    } catch {
      setErrorMsg('Erro ao buscar vídeos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchList(CATEGORIES[0].query, 'feed');
  }, [fetchList]);

  useEffect(() => {
    if (tab === 'shorts' && shorts.length === 0) {
      void fetchList('shorts virais brasil engraçado', 'shorts');
    }
  }, [tab, shorts.length, fetchList]);

  const handleOpenVideo = (item: RokuVideoItem) => {
    soundManager.playRemoteOk();
    setPlaying(item);
    setKbOpen(false);
    setHistory((prev) => [item, ...prev.filter((h) => h.id !== item.id)].slice(0, 20));
  };

  const handleToggleSave = (item: RokuVideoItem) => {
    soundManager.playRemoteClick();
    setSavedVideos((prev) => {
      const exists = prev.some((v) => v.id === item.id);
      const next = exists ? prev.filter((v) => v.id !== item.id) : [item, ...prev].slice(0, 30);
      try {
        localStorage.setItem(SAVED_VIDEOS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      showToast(exists ? 'Removido de Salvos' : 'Salvo em Você');
      return next;
    });
  };

  const handleCast = (item: RokuVideoItem) => {
    if (!onCastToTv) {
      showToast('Ligue uma TV no mundo para transmitir');
      return;
    }
    const ok = onCastToTv(item.id, item.title);
    showToast(ok ? 'Transmitindo na Smart TV 3D!' : 'Coloque ou ligue uma TV 3D no mundo');
  };

  const runSearch = () => {
    const q = searchQuery.trim();
    if (!q) return;
    setKbOpen(false);
    setPlaying(null);
    void fetchList(q, 'feed');
  };

  const bg = dark ? 'bg-[#0f0f0f] text-white' : 'bg-white text-slate-900';
  const cardSub = dark ? 'text-white/60' : 'text-slate-500';
  const chipIdle = dark ? 'bg-[#272727] text-white' : 'bg-slate-100 text-slate-800';
  const chipActive = dark ? 'bg-white text-black' : 'bg-slate-900 text-white';
  const border = dark ? 'border-white/10' : 'border-slate-200';

  const activeShort = shorts[shortsIdx];
  const displayList =
    tab === 'you' ? (savedVideos.length > 0 ? savedVideos : history) : videos;

  return (
    <div className={`flex flex-col h-full w-full relative overflow-hidden ${bg}`}>
      {/* Toast inside YouTube */}
      {toast && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-full bg-white text-black text-[10px] font-semibold shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Top Header */}
      {!searchOpen ? (
        <div className={`shrink-0 h-10 px-3 flex items-center justify-between border-b ${border}`}>
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-4 rounded-[4px] bg-[#ff0000] flex items-center justify-center">
              <div className="w-0 h-0 border-l-[5px] border-l-white border-y-[3px] border-y-transparent ml-0.5" />
            </div>
            <span className="font-bold text-[14px] tracking-tight">YouTube</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (playing) handleCast(playing);
                else showToast('Abra um vídeo para transmitir na TV 3D');
              }}
              className="opacity-85 hover:opacity-100"
              title="Transmitir na TV 3D"
            >
              <Cast className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => showToast('Sem novas notificações')}
              className="opacity-85 hover:opacity-100"
              title="Notificações"
            >
              <Bell className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playRemoteClick();
                setSearchOpen(true);
                setKbOpen(true);
              }}
              className="opacity-85 hover:opacity-100"
              title="Pesquisar"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className={`shrink-0 h-10 px-2 flex items-center gap-1.5 border-b ${border}`}>
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setKbOpen(false);
            }}
            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setKbOpen(true)}
            className={`flex-1 h-7 rounded-full px-3 flex items-center justify-between text-left text-[11px] ${
              dark ? 'bg-[#272727] text-white' : 'bg-slate-100 text-slate-900'
            }`}
          >
            <span className="truncate">
              {searchQuery || <span className={cardSub}>Pesquisar no YouTube</span>}
              {kbOpen && <span className="inline-block w-[1.5px] h-3 bg-[#ff0000] ml-0.5 align-middle animate-pulse" />}
            </span>
            {searchQuery && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  setSearchQuery('');
                }}
                className="ml-1 opacity-60 hover:opacity-100"
              >
                <X className="w-3 h-3" />
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={runSearch}
            className="w-7 h-7 rounded-full flex items-center justify-center bg-[#ff0000] text-white"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {playing ? (
          <div className="flex-1 overflow-y-auto flex flex-col">
            {/* Real Embedded YouTube Player */}
            <div className="w-full aspect-video bg-black shrink-0 relative">
              <iframe
                key={playing.id}
                title={playing.title}
                src={`https://www.youtube.com/embed/${playing.id}?autoplay=1&playsinline=1&rel=0`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                className="w-full h-full border-0"
              />
              <button
                type="button"
                onClick={() => setPlaying(null)}
                className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
                title="Voltar ao feed"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Video Metadata & Actions */}
            <div className={`px-3 py-2.5 border-b ${border}`}>
              <h3 className="text-[12.5px] font-bold leading-snug line-clamp-2">{playing.title}</h3>
              <p className={`text-[10px] mt-0.5 ${cardSub}`}>{playing.views || 'YouTube'}</p>

              {/* Channel row */}
              <div className="flex items-center justify-between gap-2 mt-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-rose-500 to-orange-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {(playing.channel || 'Y').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="text-[11px] font-semibold truncate">{playing.channel}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playRemoteClick();
                    setSubChannels((prev) => ({
                      ...prev,
                      [playing.channel]: !prev[playing.channel],
                    }));
                  }}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold shrink-0 transition-colors ${
                    subChannels[playing.channel]
                      ? dark
                        ? 'bg-[#272727] text-white'
                        : 'bg-slate-200 text-slate-800'
                      : dark
                      ? 'bg-white text-black'
                      : 'bg-black text-white'
                  }`}
                >
                  {subChannels[playing.channel] ? 'Inscrito' : 'Inscrever-se'}
                </button>
              </div>

              {/* Action pills */}
              <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playRemoteClick();
                    setLikedIds((p) => ({ ...p, [playing.id]: !p[playing.id] }));
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                    likedIds[playing.id] ? 'bg-[#ff0000] text-white' : chipIdle
                  }`}
                >
                  <ThumbsUp className="w-3 h-3" />
                  <span>{likedIds[playing.id] ? 'Curtido' : 'Curtir'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleSave(playing)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                    savedVideos.some((v) => v.id === playing.id) ? 'bg-amber-400 text-black' : chipIdle
                  }`}
                >
                  <Bookmark className="w-3 h-3" />
                  <span>{savedVideos.some((v) => v.id === playing.id) ? 'Salvo' : 'Salvar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCast(playing)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 bg-purple-600 text-white"
                >
                  <Cast className="w-3 h-3" />
                  <span>Na TV 3D</span>
                </button>
              </div>
            </div>

            {/* Up next list */}
            <div className="px-3 py-2 flex flex-col gap-2.5">
              <span className="text-[11px] font-bold opacity-80">A seguir</span>
              {videos
                .filter((v) => v.id !== playing.id)
                .slice(0, 6)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenVideo(item)}
                    className="flex gap-2 text-left hover:opacity-90"
                  >
                    <div className="relative w-28 aspect-video rounded-md overflow-hidden bg-slate-800 shrink-0">
                      <img src={item.thumbnail} alt={item.title} className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 right-1 px-1 rounded bg-black/80 text-white text-[8px] font-mono">
                        {item.duration}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10.5px] font-semibold line-clamp-2 leading-snug">{item.title}</div>
                      <div className={`text-[9px] mt-0.5 truncate ${cardSub}`}>{item.channel}</div>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        ) : tab === 'shorts' ? (
          <div className="flex-1 relative bg-black flex flex-col">
            {activeShort ? (
              <>
                <iframe
                  key={activeShort.id}
                  title={activeShort.title}
                  src={`https://www.youtube.com/embed/${activeShort.id}?autoplay=1&playsinline=1&rel=0`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  className="w-full h-full border-0"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent p-3 pr-12">
                  <div className="text-[11px] font-bold text-white line-clamp-2">{activeShort.title}</div>
                  <div className="text-[9.5px] text-white/75 mt-0.5">@{activeShort.channel}</div>
                </div>
                <div className="absolute right-2 bottom-16 flex flex-col gap-2.5 items-center">
                  <button
                    type="button"
                    onClick={() => setShortsIdx((i) => Math.max(0, i - 1))}
                    className="w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
                    title="Short anterior"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLikedIds((p) => ({ ...p, [activeShort.id]: !p[activeShort.id] }))}
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      likedIds[activeShort.id] ? 'bg-[#ff0000] text-white' : 'bg-black/60 text-white'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCast(activeShort)}
                    className="w-8 h-8 rounded-full bg-purple-600/90 text-white flex items-center justify-center"
                    title="Transmitir na TV"
                  >
                    <Cast className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShortsIdx((i) => (i + 1) % Math.max(1, shorts.length))}
                    className="w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
                    title="Próximo Short"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-white/70 text-xs">
                <Loader2 className="w-5 h-5 animate-spin mr-2" /> Carregando Shorts...
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Category Chips */}
            {!searchOpen && tab === 'home' && (
              <div className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 overflow-x-auto border-b ${border}`}>
                {CATEGORIES.map((c, idx) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => {
                      soundManager.playRemoteClick();
                      setActiveChip(idx);
                      void fetchList(c.query, 'feed');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      activeChip === idx ? chipActive : chipIdle
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}

            {/* Feed header for Subs / You */}
            {tab === 'you' && !searchOpen && (
              <div className={`shrink-0 px-3 py-2 border-b ${border} flex items-center justify-between`}>
                <span className="text-[12px] font-bold">
                  {savedVideos.length > 0 ? `Salvos (${savedVideos.length})` : `Histórico (${history.length})`}
                </span>
              </div>
            )}
            {tab === 'subs' && !searchOpen && (
              <div className={`shrink-0 px-3 py-2 border-b ${border}`}>
                <span className="text-[12px] font-bold">Canais inscritos</span>
                <div className="flex items-center gap-2 mt-1.5 overflow-x-auto">
                  {Object.entries(subChannels)
                    .filter(([, ok]) => ok)
                    .map(([ch]) => (
                      <div key={ch} className="flex flex-col items-center shrink-0 w-12">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                          {ch.slice(0, 1).toUpperCase()}
                        </div>
                        <span className="text-[8.5px] truncate w-full text-center mt-0.5">{ch}</span>
                      </div>
                    ))}
                  {Object.values(subChannels).filter(Boolean).length === 0 && (
                    <span className={`text-[10px] ${cardSub}`}>Inscreva-se em um canal ao assistir.</span>
                  )}
                </div>
              </div>
            )}

            {/* Scrollable Video Feed */}
            <div className="flex-1 overflow-y-auto pb-2">
              {loading && (
                <div className="flex items-center justify-center py-8 text-xs opacity-70">
                  <Loader2 className="w-4 h-4 animate-spin mr-2" /> Carregando...
                </div>
              )}
              {!loading && errorMsg && (
                <div className="text-center py-8 px-4 text-xs opacity-65">{errorMsg}</div>
              )}
              {!loading &&
                displayList.length === 0 &&
                !errorMsg &&
                tab === 'you' && (
                  <div className="text-center py-10 px-4 text-[11px] opacity-60">
                    Os vídeos que você salvar ou assistir aparecem aqui.
                  </div>
                )}
              {!loading &&
                displayList.map((item) => (
                  <div key={item.id} className="mb-3">
                    <button
                      type="button"
                      onClick={() => handleOpenVideo(item)}
                      className="w-full text-left block"
                    >
                      <div className="relative w-full aspect-video bg-slate-900 overflow-hidden">
                        <img src={item.thumbnail} alt={item.title} className="w-full h-full object-cover" />
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-white text-[9px] font-mono font-semibold">
                          {item.duration}
                        </span>
                      </div>
                    </button>
                    <div className="flex items-start gap-2 px-2.5 pt-2">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-cyan-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {(item.channel || 'Y').slice(0, 1).toUpperCase()}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenVideo(item)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="text-[11.5px] font-semibold leading-snug line-clamp-2">
                          {item.title}
                        </div>
                        <div className={`text-[9.5px] mt-0.5 truncate ${cardSub}`}>
                          {item.channel} {item.views ? `· ${item.views}` : ''}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSave(item)}
                        className="p-1 opacity-60 hover:opacity-100"
                        title="Salvar"
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${
                            savedVideos.some((v) => v.id === item.id) ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </>
        )}
      </div>

      {/* Bottom Tab Bar (hide while keyboard is up) */}
      {!kbOpen && (
        <div className={`shrink-0 h-11 border-t ${border} flex items-center justify-around px-1`}>
          {[
            { id: 'home' as YtPhoneTab, label: 'Início', icon: Home },
            { id: 'shorts' as YtPhoneTab, label: 'Shorts', icon: Flame },
            { id: 'subs' as YtPhoneTab, label: 'Inscrições', icon: PlaySquare },
            { id: 'you' as YtPhoneTab, label: 'Você', icon: User },
          ].map(({ id, label, icon: Icon }) => {
            const active = tab === id && !playing;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  soundManager.playRemoteClick();
                  setPlaying(null);
                  setSearchOpen(false);
                  setTab(id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 px-2 py-0.5 transition-opacity ${
                  active ? 'opacity-100' : 'opacity-55 hover:opacity-85'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[8.5px] font-medium">{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* iOS Keyboard with Emojis */}
      <IosKeyboard
        visible={kbOpen}
        dark={dark}
        returnLabel="Buscar"
        onInsert={(txt) => setSearchQuery((q) => (q + txt).slice(0, 120))}
        onBackspace={() => setSearchQuery((q) => q.slice(0, -1))}
        onSubmit={runSearch}
        onClose={() => setKbOpen(false)}
      />
    </div>
  );
}
