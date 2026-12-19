import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Clock,
  Delete,
  Film,
  Gamepad2,
  Home,
  Loader2,
  Music,
  Play,
  Radio,
  Search,
  Space,
} from 'lucide-react';
import { RokuCommand, RokuVideoItem } from '../game/rokuTypes';
import { soundManager } from '../game/sound';

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

type YtTab = 'search' | 'home' | 'music' | 'live' | 'gaming' | 'movies' | 'library';
type YtFocusZone = 'rail' | 'chips' | 'grid' | 'keyboard' | 'results';

interface YtRailItem {
  id: YtTab;
  label: string;
  query?: string;
}

const YT_RAIL_ITEMS: YtRailItem[] = [
  { id: 'search', label: 'Pesquisar' },
  { id: 'home', label: 'Início', query: 'em alta brasil hoje' },
  { id: 'music', label: 'Música', query: 'musicas mais tocadas brasil clipe oficial' },
  { id: 'live', label: 'Ao vivo', query: 'noticias ao vivo brasil' },
  { id: 'gaming', label: 'Jogos', query: 'minecraft construcoes casa moderna' },
  { id: 'movies', label: 'Filmes', query: 'filme completo dublado' },
  { id: 'library', label: 'Biblioteca' },
];

const YT_CHIPS: { label: string; query: string }[] = [
  { label: 'Tudo', query: 'em alta brasil hoje' },
  { label: 'Desenhos', query: 'desenhos animados completos dublado' },
  { label: 'Músicas', query: 'musicas mais tocadas brasil' },
  { label: 'Filmes', query: 'filme completo dublado acao' },
  { label: 'Futebol', query: 'melhores momentos futebol hoje' },
  { label: 'Minecraft', query: 'minecraft sobrevivencia construcoes' },
  { label: 'Animes', query: 'anime completo dublado' },
  { label: 'Comédia', query: 'stand up comedy brasil' },
  { label: 'Notícias', query: 'jornal ao vivo brasil hoje' },
];

// Complete 27 letters (a-z + ç) + 0-9 + space/backspace/clear/search in clean 7-col grid!
const YT_KB_GRID: string[][] = [
  ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  ['h', 'i', 'j', 'k', 'l', 'm', 'n'],
  ['o', 'p', 'q', 'r', 's', 't', 'u'],
  ['v', 'w', 'x', 'y', 'z', 'ç', '-'],
  ['1', '2', '3', '4', '5', '6', '7'],
  ['8', '9', '0', 'ESPACO', 'APAGAR', 'LIMPAR', 'BUSCAR'],
];

const KB_ROWS = YT_KB_GRID.length;
const KB_COLS = 7;

export interface YouTubeTvScreenHandle {
  handleCommand: (cmd: RokuCommand) => boolean;
  handleTextKey: (key: string) => void;
  isSearchActive: () => boolean;
}

interface YouTubeTvScreenProps {
  myList: RokuVideoItem[];
  onPlayVideo: (item: RokuVideoItem) => void;
  onExitToRoku: () => void;
  onSearchActiveChange?: (active: boolean) => void;
  startInSearch?: boolean;
}

export const YouTubeTvScreen = forwardRef<YouTubeTvScreenHandle, YouTubeTvScreenProps>(
  function YouTubeTvScreen(
    { myList, onPlayVideo, onExitToRoku, onSearchActiveChange, startInSearch = false },
    ref
  ) {
    const [tab, setTab] = useState<YtTab>(startInSearch ? 'search' : 'home');
    const [focusZone, setFocusZone] = useState<YtFocusZone>(startInSearch ? 'keyboard' : 'grid');
    const [railIdx, setRailIdx] = useState(startInSearch ? 0 : 1);
    const [chipIdx, setChipIdx] = useState(0);
    const [gridIdx, setGridIdx] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [kbRow, setKbRow] = useState(0);
    const [kbCol, setKbCol] = useState(0);
    const [videos, setVideos] = useState<RokuVideoItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [activeQueryLabel, setActiveQueryLabel] = useState('Em alta no Brasil');

    // Atomic refs so rapid D-pad / OK clicks NEVER drop or mis-read a letter
    const tabRef = useRef(tab);
    const focusZoneRef = useRef(focusZone);
    const railIdxRef = useRef(railIdx);
    const chipIdxRef = useRef(chipIdx);
    const gridIdxRef = useRef(gridIdx);
    const kbRowRef = useRef(kbRow);
    const kbColRef = useRef(kbCol);
    const searchQueryRef = useRef(searchQuery);
    const videosRef = useRef(videos);
    const myListRef = useRef(myList);

    tabRef.current = tab;
    focusZoneRef.current = focusZone;
    railIdxRef.current = railIdx;
    chipIdxRef.current = chipIdx;
    gridIdxRef.current = gridIdx;
    kbRowRef.current = kbRow;
    kbColRef.current = kbCol;
    searchQueryRef.current = searchQuery;
    videosRef.current = videos;
    myListRef.current = myList;

    const searchTimerRef = useRef<number | null>(null);

    const setZoneSync = (z: YtFocusZone) => {
      focusZoneRef.current = z;
      setFocusZone(z);
    };

    const setTabSync = (t: YtTab) => {
      tabRef.current = t;
      setTab(t);
    };

    const setGridIdxSync = (idx: number) => {
      gridIdxRef.current = idx;
      setGridIdx(idx);
    };

    const setKbPosSync = (r: number, c: number) => {
      const clampedR = Math.max(0, Math.min(KB_ROWS - 1, r));
      const clampedC = Math.max(0, Math.min(KB_COLS - 1, c));
      kbRowRef.current = clampedR;
      kbColRef.current = clampedC;
      setKbRow(clampedR);
      setKbCol(clampedC);
    };

    useEffect(() => {
      onSearchActiveChange?.(tab === 'search');
      return () => onSearchActiveChange?.(false);
    }, [tab, onSearchActiveChange]);

    const fetchVideos = useCallback(async (query: string, label?: string) => {
      const clean = query.trim();
      if (!clean) return;
      setLoading(true);
      setErrorMsg(null);
      if (label) setActiveQueryLabel(label);
      else setActiveQueryLabel(`"${clean}"`);
      try {
        const resp = await fetch(`/api/youtube/search?q=${encodeURIComponent(clean)}`);
        const data = (await resp.json()) as { items?: RokuVideoItem[]; error?: string };
        const items = Array.isArray(data.items)
          ? data.items.filter((it) => it && typeof it.id === 'string' && YT_ID_RE.test(it.id))
          : [];
        const sliced = items.slice(0, 12);
        videosRef.current = sliced;
        setVideos(sliced);
        setGridIdxSync(0);
        if (sliced.length === 0) {
          setErrorMsg(data.error || 'Nenhum vídeo encontrado.');
        }
      } catch {
        videosRef.current = [];
        setVideos([]);
        setErrorMsg('Busca indisponível no momento.');
      } finally {
        setLoading(false);
      }
    }, []);

    // Initial load
    useEffect(() => {
      void fetchVideos('em alta brasil hoje', 'Em alta no Brasil');
    }, [fetchVideos]);

    // Auto-search softly after user pauses typing in search box
    const scheduleLiveSearch = useCallback(
      (nextQ: string) => {
        if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
        const trimmed = nextQ.trim();
        if (trimmed.length < 2) return;
        searchTimerRef.current = window.setTimeout(() => {
          void fetchVideos(trimmed);
        }, 650);
      },
      [fetchVideos]
    );

    const applyKey = useCallback(
      (key: string) => {
        soundManager.playRemoteClick();
        if (key === 'ESPACO') {
          const next = (searchQueryRef.current + ' ').slice(0, 48);
          searchQueryRef.current = next;
          setSearchQuery(next);
          scheduleLiveSearch(next);
        } else if (key === 'APAGAR') {
          const next = searchQueryRef.current.slice(0, -1);
          searchQueryRef.current = next;
          setSearchQuery(next);
          scheduleLiveSearch(next);
        } else if (key === 'LIMPAR') {
          searchQueryRef.current = '';
          setSearchQuery('');
        } else if (key === 'BUSCAR') {
          if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
          const q = searchQueryRef.current.trim() || 'em alta brasil hoje';
          void fetchVideos(q);
          setZoneSync('results');
        } else {
          const next = (searchQueryRef.current + key).slice(0, 48);
          searchQueryRef.current = next;
          setSearchQuery(next);
          scheduleLiveSearch(next);
        }
      },
      [fetchVideos, scheduleLiveSearch]
    );

    const openTab = useCallback(
      (target: YtTab) => {
        setTabSync(target);
        setGridIdxSync(0);
        if (target === 'search') {
          setZoneSync('keyboard');
          return;
        }
        if (target === 'library') {
          setActiveQueryLabel('Biblioteca • Minha lista');
          setZoneSync('grid');
          return;
        }
        const item = YT_RAIL_ITEMS.find((r) => r.id === target);
        if (item?.query) {
          void fetchVideos(item.query, item.label);
        }
        setZoneSync('grid');
      },
      [fetchVideos]
    );

    const handleTextKey = useCallback(
      (rawKey: string) => {
        if (tabRef.current !== 'search') return;
        if (rawKey === 'Backspace') {
          applyKey('APAGAR');
        } else if (rawKey === 'Enter') {
          applyKey('BUSCAR');
        } else if (rawKey === ' ') {
          applyKey('ESPACO');
        } else if (rawKey.length === 1 && /^[a-zA-Z0-9çÇáéíóúâêôãõà\-_.]$/.test(rawKey)) {
          applyKey(rawKey.toLowerCase());
        }
      },
      [applyKey]
    );

    const handleCommand = useCallback(
      (cmd: RokuCommand): boolean => {
        const curTab = tabRef.current;
        const curZone = focusZoneRef.current;
        const curList = curTab === 'library' ? myListRef.current : videosRef.current;

        if (cmd.type === 'digit') {
          if (curTab === 'search') {
            applyKey(cmd.value);
            return true;
          }
          return false;
        }
        if (cmd.type === 'dot') {
          if (curTab === 'search') {
            applyKey('.');
            return true;
          }
          return false;
        }
        if (cmd.type === 'color' && cmd.color === 'blue') {
          soundManager.playRemoteOk();
          railIdxRef.current = 0;
          setRailIdx(0);
          openTab('search');
          return true;
        }
        if (cmd.type === 'back') {
          soundManager.playRemoteBack();
          if (curTab === 'search' && curZone === 'results') {
            setZoneSync('keyboard');
            return true;
          }
          if (curTab !== 'home') {
            railIdxRef.current = 1;
            setRailIdx(1);
            openTab('home');
            return true;
          }
          onExitToRoku();
          return true;
        }
        if (cmd.type === 'home' || cmd.type === 'exit') {
          return false; // let RokuTvScreen return to Multi · Roku TV Home
        }

        // Rail sidebar navigation
        if (curZone === 'rail') {
          if (cmd.type === 'up') {
            soundManager.playRemoteClick();
            const next = (railIdxRef.current - 1 + YT_RAIL_ITEMS.length) % YT_RAIL_ITEMS.length;
            railIdxRef.current = next;
            setRailIdx(next);
            return true;
          }
          if (cmd.type === 'down') {
            soundManager.playRemoteClick();
            const next = (railIdxRef.current + 1) % YT_RAIL_ITEMS.length;
            railIdxRef.current = next;
            setRailIdx(next);
            return true;
          }
          if (cmd.type === 'right' || cmd.type === 'ok') {
            soundManager.playRemoteOk();
            openTab(YT_RAIL_ITEMS[railIdxRef.current].id);
            return true;
          }
          return true;
        }

        // Search On-Screen Keyboard (atomic row/col!)
        if (curTab === 'search' && curZone === 'keyboard') {
          if (cmd.type === 'up') {
            soundManager.playRemoteClick();
            setKbPosSync(kbRowRef.current - 1, kbColRef.current);
            return true;
          }
          if (cmd.type === 'down') {
            soundManager.playRemoteClick();
            setKbPosSync(kbRowRef.current + 1, kbColRef.current);
            return true;
          }
          if (cmd.type === 'left') {
            soundManager.playRemoteClick();
            if (kbColRef.current === 0) {
              setZoneSync('rail');
            } else {
              setKbPosSync(kbRowRef.current, kbColRef.current - 1);
            }
            return true;
          }
          if (cmd.type === 'right') {
            soundManager.playRemoteClick();
            if (kbColRef.current >= KB_COLS - 1) {
              if (videosRef.current.length > 0) setZoneSync('results');
            } else {
              setKbPosSync(kbRowRef.current, kbColRef.current + 1);
            }
            return true;
          }
          if (cmd.type === 'ok') {
            const key = YT_KB_GRID[kbRowRef.current]?.[kbColRef.current];
            if (key) applyKey(key);
            return true;
          }
          return true;
        }

        // Search Results (2-column grid on right)
        if (curTab === 'search' && curZone === 'results') {
          const cols = 2;
          if (cmd.type === 'left') {
            soundManager.playRemoteClick();
            if (gridIdxRef.current % cols === 0) setZoneSync('keyboard');
            else setGridIdxSync(Math.max(0, gridIdxRef.current - 1));
            return true;
          }
          if (cmd.type === 'right') {
            soundManager.playRemoteClick();
            setGridIdxSync(Math.min(curList.length - 1, gridIdxRef.current + 1));
            return true;
          }
          if (cmd.type === 'up') {
            soundManager.playRemoteClick();
            setGridIdxSync(Math.max(0, gridIdxRef.current - cols));
            return true;
          }
          if (cmd.type === 'down') {
            soundManager.playRemoteClick();
            setGridIdxSync(Math.min(curList.length - 1, gridIdxRef.current + cols));
            return true;
          }
          if (cmd.type === 'ok' && curList[gridIdxRef.current]) {
            soundManager.playRemoteOk();
            onPlayVideo(curList[gridIdxRef.current]);
            return true;
          }
          return true;
        }

        // Category chips bar (top)
        if (curZone === 'chips') {
          if (cmd.type === 'left') {
            soundManager.playRemoteClick();
            if (chipIdxRef.current === 0) setZoneSync('rail');
            else {
              const next = chipIdxRef.current - 1;
              chipIdxRef.current = next;
              setChipIdx(next);
            }
            return true;
          }
          if (cmd.type === 'right') {
            soundManager.playRemoteClick();
            const next = Math.min(YT_CHIPS.length - 1, chipIdxRef.current + 1);
            chipIdxRef.current = next;
            setChipIdx(next);
            return true;
          }
          if (cmd.type === 'down') {
            soundManager.playRemoteClick();
            setZoneSync('grid');
            return true;
          }
          if (cmd.type === 'ok') {
            soundManager.playRemoteOk();
            const chip = YT_CHIPS[chipIdxRef.current];
            void fetchVideos(chip.query, chip.label);
            setZoneSync('grid');
            return true;
          }
          return true;
        }

        // Main YouTube TV 3-column video grid
        if (curZone === 'grid') {
          const cols = 3;
          if (cmd.type === 'left') {
            soundManager.playRemoteClick();
            if (curList.length === 0 || gridIdxRef.current % cols === 0) {
              setZoneSync('rail');
            } else {
              setGridIdxSync(Math.max(0, gridIdxRef.current - 1));
            }
            return true;
          }
          if (cmd.type === 'right') {
            soundManager.playRemoteClick();
            if (curList.length > 0) {
              setGridIdxSync(Math.min(curList.length - 1, gridIdxRef.current + 1));
            }
            return true;
          }
          if (cmd.type === 'up') {
            soundManager.playRemoteClick();
            if (gridIdxRef.current < cols && curTab !== 'library') {
              setZoneSync('chips');
            } else {
              setGridIdxSync(Math.max(0, gridIdxRef.current - cols));
            }
            return true;
          }
          if (cmd.type === 'down') {
            soundManager.playRemoteClick();
            if (gridIdxRef.current + cols < curList.length) {
              setGridIdxSync(gridIdxRef.current + cols);
            }
            return true;
          }
          if (cmd.type === 'ok' && curList[gridIdxRef.current]) {
            soundManager.playRemoteOk();
            onPlayVideo(curList[gridIdxRef.current]);
            return true;
          }
          return true;
        }

        return false;
      },
      [applyKey, fetchVideos, onExitToRoku, onPlayVideo, openTab]
    );

    useImperativeHandle(
      ref,
      () => ({
        handleCommand,
        handleTextKey,
        isSearchActive: () => tabRef.current === 'search',
      }),
      [handleCommand, handleTextKey]
    );

    const railIcon = (id: YtTab) => {
      const cls = 'w-4 h-4 shrink-0';
      switch (id) {
        case 'search':
          return <Search className={cls} />;
        case 'home':
          return <Home className={cls} />;
        case 'music':
          return <Music className={cls} />;
        case 'live':
          return <Radio className={cls} />;
        case 'gaming':
          return <Gamepad2 className={cls} />;
        case 'movies':
          return <Film className={cls} />;
        case 'library':
          return <Clock className={cls} />;
      }
    };

    const listToDisplay = tab === 'library' ? myList : videos;
    // Scroll window smoothly so rows beyond 6 stay visible on TV!
    const gridCols = tab === 'search' ? 2 : 3;
    const gridRowStart = Math.max(0, Math.floor(gridIdx / gridCols) - 1);
    const windowOffset = gridRowStart * gridCols;
    const visibleVideos = listToDisplay.slice(windowOffset, windowOffset + 6);
    const railExpanded = focusZone === 'rail';

    return (
      <div className="w-full h-full flex bg-[#0f0f0f] text-white overflow-hidden select-none">
        {/* Left Slim YouTube TV Gray Rail */}
        <div
          className={`h-full bg-[#161616] border-r border-white/8 flex flex-col py-3 px-1.5 gap-1 shrink-0 transition-all duration-150 ${
            railExpanded ? 'w-[132px]' : 'w-[46px]'
          }`}
        >
          {/* Mini YouTube red play logo at top of rail */}
          <div className="flex items-center gap-2 px-1.5 mb-2 overflow-hidden">
            <div className="w-6 h-4 rounded-[4px] bg-[#ff0000] flex items-center justify-center shrink-0">
              <Play className="w-2.5 h-2.5 text-white fill-white ml-[1px]" />
            </div>
            {railExpanded && (
              <span className="text-[13px] font-bold tracking-tight whitespace-nowrap">YouTube</span>
            )}
          </div>

          {YT_RAIL_ITEMS.map((item, idx) => {
            const active = tab === item.id;
            const focused = railExpanded && railIdx === idx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  railIdxRef.current = idx;
                  setRailIdx(idx);
                  openTab(item.id);
                }}
                className={`flex items-center gap-2.5 h-[32px] px-2 rounded-md text-[12px] transition-colors cursor-pointer overflow-hidden ${
                  focused
                    ? 'bg-white text-[#0f0f0f] font-bold'
                    : active
                      ? 'bg-[#2a2a2a] text-white font-semibold border-l-2 border-[#ff0000]'
                      : 'text-[#aaaaaa] hover:text-white'
                }`}
              >
                {railIcon(item.id)}
                {railExpanded && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </button>
            );
          })}
        </div>

        {/* Main Content Area (Gray YouTube TV surface) */}
        <div className="flex-1 min-w-0 h-full flex flex-col bg-[#0f0f0f] px-4 py-3 overflow-hidden">
          {tab === 'search' ? (
            /* YOUTUBE TV SEARCH WITH COMPLETE FIXED ON-SCREEN KEYBOARD */
            <div className="flex-1 flex gap-3.5 min-h-0">
              {/* Left: Input + Complete Keyboard */}
              <div className="w-[262px] shrink-0 flex flex-col gap-2">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#212121] border border-white/15">
                  <Search className="w-3.5 h-3.5 text-[#aaaaaa] shrink-0" />
                  <span className="text-[13px] font-medium text-white truncate flex-1">
                    {searchQuery || <span className="text-[#717171]">Pesquisar no YouTube</span>}
                  </span>
                  <span className="w-0.5 h-4 bg-white animate-pulse shrink-0" />
                </div>

                <div className="flex flex-col gap-1">
                  {YT_KB_GRID.map((row, rIdx) => (
                    <div key={rIdx} className="grid grid-cols-7 gap-1">
                      {row.map((key, cIdx) => {
                        const focused =
                          focusZone === 'keyboard' && kbRow === rIdx && kbCol === cIdx;
                        const isAction = key.length > 1;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setKbPosSync(rIdx, cIdx);
                              setZoneSync('keyboard');
                              applyKey(key);
                            }}
                            className={`h-[31px] rounded-[5px] flex items-center justify-center font-semibold transition-transform cursor-pointer ${
                              focused
                                ? 'bg-white text-[#0f0f0f] scale-105 shadow-md font-bold z-10'
                                : key === 'BUSCAR'
                                  ? 'bg-[#ff0000] text-white'
                                  : isAction
                                    ? 'bg-[#303030] text-[#f1f1f1]'
                                    : 'bg-[#212121] text-[#f1f1f1] hover:bg-[#303030]'
                            } ${isAction ? 'text-[9px]' : 'text-[13px] uppercase'}`}
                          >
                            {key === 'ESPACO' ? (
                              <Space className="w-3.5 h-3.5" />
                            ) : key === 'APAGAR' ? (
                              <Delete className="w-3.5 h-3.5" />
                            ) : key === 'LIMPAR' ? (
                              'CLR'
                            ) : key === 'BUSCAR' ? (
                              'OK'
                            ) : (
                              key
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>

                <div className="text-[9.5px] text-[#888888] leading-snug mt-auto">
                  D-pad roxo + OK • Ou digite no teclado do PC • Botão vermelho = Buscar
                </div>
              </div>

              {/* Right: Live YouTube Search Results */}
              <div className="flex-1 min-w-0 flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12px] font-bold text-[#f1f1f1] truncate">
                    {loading ? 'Pesquisando...' : activeQueryLabel}
                  </span>
                  {videos.length > 0 && (
                    <span className="text-[10px] text-[#888888] shrink-0">
                      {gridIdx + 1}/{videos.length}
                    </span>
                  )}
                </div>

                {loading ? (
                  <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#ff0000]" />
                  </div>
                ) : errorMsg ? (
                  <div className="flex-1 flex items-center justify-center text-[11px] text-[#aaaaaa] text-center px-3">
                    {errorMsg}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 flex-1 min-h-0 overflow-hidden">
                    {visibleVideos.map((vid, localIdx) => {
                      const absIdx = windowOffset + localIdx;
                      const focused = focusZone === 'results' && gridIdx === absIdx;
                      return (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() => {
                            setGridIdxSync(absIdx);
                            onPlayVideo(vid);
                          }}
                          className={`flex flex-col rounded-md overflow-hidden bg-[#181818] text-left cursor-pointer transition-transform ${
                            focused ? 'ring-2 ring-white scale-[1.03] z-10 bg-[#272727]' : ''
                          }`}
                        >
                          <div className="relative h-[56px] w-full bg-black overflow-hidden">
                            <img
                              src={vid.thumbnail}
                              alt={vid.title}
                              className="w-full h-full object-cover"
                            />
                            {vid.duration && (
                              <span className="absolute bottom-1 right-1 bg-black/85 text-[8px] font-bold px-1 rounded text-white">
                                {vid.duration}
                              </span>
                            )}
                          </div>
                          <div className="p-1.5 min-w-0">
                            <div className="text-[9.5px] font-semibold leading-tight line-clamp-2 text-[#f1f1f1]">
                              {vid.title}
                            </div>
                            <div className="text-[8px] text-[#aaaaaa] truncate mt-0.5">
                              {vid.channel}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* YOUTUBE TV HOME / CATEGORY / LIBRARY FEED */
            <div className="flex-1 flex flex-col min-h-0">
              {/* Top Bar: YouTube TV logo + Category Chips */}
              <div className="flex items-center justify-between mb-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <div className="w-6 h-4 rounded-[4px] bg-[#ff0000] flex items-center justify-center">
                    <Play className="w-2.5 h-2.5 text-white fill-white ml-[1px]" />
                  </div>
                  <span className="text-[15px] font-extrabold tracking-tight text-white">
                    YouTube
                  </span>
                  <span className="text-[10px] font-bold bg-[#272727] text-[#aaaaaa] px-1.5 py-0.5 rounded">
                    TV
                  </span>
                </div>
                <div className="text-[10px] text-[#888888]">
                  {activeQueryLabel}
                  {listToDisplay.length > 0 ? ` • ${gridIdx + 1}/${listToDisplay.length}` : ''}
                </div>
              </div>

              {tab !== 'library' && (
                <div className="flex items-center gap-1.5 mb-2.5 overflow-hidden shrink-0">
                  {YT_CHIPS.slice(0, 7).map((chip, idx) => {
                    const focused = focusZone === 'chips' && chipIdx === idx;
                    const active = chipIdx === idx && focusZone !== 'chips';
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => {
                          chipIdxRef.current = idx;
                          setChipIdx(idx);
                          void fetchVideos(chip.query, chip.label);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          focused
                            ? 'bg-white text-[#0f0f0f] font-bold'
                            : active
                              ? 'bg-[#3f3f3f] text-white'
                              : 'bg-[#272727] text-[#d4d4d4] hover:bg-[#3f3f3f]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Video Grid */}
              {loading ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs text-[#aaaaaa]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#ff0000]" />
                  <span>Carregando vídeos do YouTube...</span>
                </div>
              ) : listToDisplay.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-xs text-[#888888] text-center px-6">
                  {tab === 'library'
                    ? 'Sua Biblioteca está vazia. Pressione * em um vídeo para salvar.'
                    : errorMsg || 'Nenhum vídeo encontrado.'}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 flex-1 min-h-0 overflow-hidden">
                  {visibleVideos.map((vid, localIdx) => {
                    const absIdx = windowOffset + localIdx;
                    const focused = focusZone === 'grid' && gridIdx === absIdx;
                    const initial = (vid.channel?.[0] ?? 'Y').toUpperCase();
                    return (
                      <button
                        key={vid.id}
                        type="button"
                        onClick={() => {
                          setGridIdxSync(absIdx);
                          onPlayVideo(vid);
                        }}
                        className={`flex flex-col rounded-lg overflow-hidden bg-[#181818] text-left cursor-pointer transition-transform ${
                          focused
                            ? 'ring-[2.5px] ring-white scale-[1.04] z-10 bg-[#272727] shadow-xl'
                            : 'hover:bg-[#212121]'
                        }`}
                      >
                        <div className="relative h-[78px] w-full bg-black overflow-hidden">
                          <img
                            src={vid.thumbnail}
                            alt={vid.title}
                            className="w-full h-full object-cover"
                          />
                          {vid.duration && (
                            <span className="absolute bottom-1 right-1 bg-black/88 text-[8.5px] font-bold px-1 rounded text-white">
                              {vid.duration}
                            </span>
                          )}
                        </div>
                        <div className="p-2 flex items-start gap-1.5 min-w-0 flex-1">
                          <div className="w-5 h-5 rounded-full bg-[#3f3f3f] text-[9px] font-bold text-white flex items-center justify-center shrink-0 mt-0.5">
                            {initial}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-semibold leading-tight line-clamp-2 text-[#f1f1f1]">
                              {vid.title}
                            </div>
                            <div className="text-[8.5px] text-[#aaaaaa] truncate mt-0.5">
                              {vid.channel}
                              {vid.views ? ` • ${vid.views}` : ''}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-1.5 flex items-center justify-between text-[9.5px] text-[#717171]">
                <span>◄ Menu • ▲ Categorias • OK Assistir</span>
                <span>VOLTAR Sair do YouTube</span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);
