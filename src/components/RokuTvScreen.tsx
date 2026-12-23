import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import {
  Disc3,
  Gamepad2,
  Loader2,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Search,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LED_MODES, TvLedMode } from '../game/furniture';
import {
  ROKU_HOME_TILES,
  ROKU_KEYBOARD_ROWS,
  ROKU_LIVE_CHANNELS,
  ROKU_SIDEBAR_ITEMS,
  RokuAppId,
  RokuAppTile,
  RokuCommand,
  RokuLiveChannel,
  RokuPage,
  RokuVideoItem,
} from '../game/rokuTypes';
import type { CrimeSceneReport } from '../game/crimeScene3D';
import { CANAL14_REAL_AD_QUERIES, JN_SUSPENSE_VIDEO_ID, JN_THEME_VIDEO_ID } from '../game/canal14Ads';
import { searchYouTube } from '../game/youtubeSearch';
import { fetchOpenTvChannels, OpenTvChannel } from '../game/liveTvApi';
import { soundManager } from '../game/sound';
import { YouTubeTvScreen, YouTubeTvScreenHandle } from './YouTubeTvScreen';

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const MY_LIST_KEY = 'blococraft_roku_mylist_v1';

function loadMyList(): RokuVideoItem[] {
  try {
    const raw = localStorage.getItem(MY_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (v): v is RokuVideoItem =>
          Boolean(v) && typeof v.id === 'string' && YT_ID_RE.test(v.id) && typeof v.title === 'string'
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}

function saveMyList(list: RokuVideoItem[]): void {
  try {
    localStorage.setItem(MY_LIST_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore storage quota errors
  }
}

function formatClock(): string {
  const now = new Date();
  const h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, '0');
  const suffix = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${suffix}`;
}

const AD_SKIP_TITLE_RE =
  /ao vivo|live|compilad|1 hora|2 horas|3 horas|podcast|react|reagindo|colet[aâ]nea|top\s*10|top\s*20|maratona|compilation/i;

function parseYouTubeDurationSec(dur: string | undefined): number {
  if (!dur) return 0;
  const clean = dur.trim().toLowerCase();
  if (!clean || clean.includes('vivo') || clean.includes('live')) return 99999;
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] ?? 0;
}

export interface RokuTvScreenHandle {
  handleCommand: (cmd: RokuCommand) => void;
}

interface RokuTvScreenProps {
  tvOn: boolean;
  tvVolume: number;
  effectiveAudioVolume: number;
  audioOccluded: boolean;
  zoomLevel: 0 | 1 | 2;
  hasLed: boolean;
  ledMode: TvLedMode;
  activeVideoId?: string;
  activeVideoTitle?: string;
  crimeReport?: CrimeSceneReport | null;
  onBindLiveFeedCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onPlayVideo: (videoId: string, title: string) => void;
  onClearVideo: () => void;
  onTogglePower: () => void;
  onAdjustVolume: (delta: number) => void;
  onCycleLed: () => void;
  onCycleZoom: () => void;
  onCloseRemote: () => void;
}

const PICTURE_MODES = ['Padrão', 'Vívido', 'Cinema', 'Esportes', 'Jogo'] as const;

export const RokuTvScreen = forwardRef<RokuTvScreenHandle, RokuTvScreenProps>(function RokuTvScreen(
  {
    tvOn,
    tvVolume,
    effectiveAudioVolume,
    audioOccluded,
    zoomLevel,
    hasLed,
    ledMode,
    activeVideoId,
    activeVideoTitle,
    crimeReport,
    onBindLiveFeedCanvas,
    onPlayVideo,
    onClearVideo,
    onTogglePower,
    onAdjustVolume,
    onCycleLed,
    onCycleZoom,
    onCloseRemote,
  },
  ref
) {
  const [page, setPage] = useState<RokuPage>(() => (activeVideoId ? 'player' : 'home'));
  const [prevPage, setPrevPage] = useState<RokuPage>('home');
  const [clock, setClock] = useState<string>(() => formatClock());

  // Navigation focus states
  const [focusZone, setFocusZone] = useState<'sidebar' | 'grid' | 'keyboard' | 'results' | 'settings'>('sidebar');
  const [sidebarIdx, setSidebarIdx] = useState(0);
  const [tileIdx, setTileIdx] = useState(0);
  const [gridIdx, setGridIdx] = useState(0);
  const [settingsIdx, setSettingsIdx] = useState(0);

  // On-screen keyboard state (backed by atomic refs to prevent dropped rapid clicks)
  const [searchQuery, setSearchQuery] = useState('');
  const [kbRow, setKbRow] = useState(0);
  const [kbCol, setKbCol] = useState(0);
  const [ytStartInSearch, setYtStartInSearch] = useState(false);
  const [ytSearchActive, setYtSearchActive] = useState(false);
  const ytAppRef = useRef<YouTubeTvScreenHandle | null>(null);
  const kbRowRef = useRef(0);
  const kbColRef = useRef(0);
  const searchQueryRef = useRef('');
  const focusZoneRef = useRef(focusZone);
  kbRowRef.current = kbRow;
  kbColRef.current = kbCol;
  searchQueryRef.current = searchQuery;
  focusZoneRef.current = focusZone;

  // Video lists & current app context
  const [activeAppId, setActiveAppId] = useState<RokuAppId>('youtube');
  const [videos, setVideos] = useState<RokuVideoItem[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [myList, setMyList] = useState<RokuVideoItem[]>(() => loadMyList());
  const [currentVideoItem, setCurrentVideoItem] = useState<RokuVideoItem | null>(null);

  // Live TV / Guide / Channel Entry / Options overlays
  const [liveChIdx, setLiveChIdx] = useState(2); // CH 4 TV Cultura default
  const [prevLiveChIdx, setPrevLiveChIdx] = useState(3); // CH 5 SBT
  const [showGuide, setShowGuide] = useState(false);
  const [guideIdx, setGuideIdx] = useState(2);
  const [showOptions, setShowOptions] = useState(false);
  const [optionsIdx, setOptionsIdx] = useState(0);
  const [muted, setMuted] = useState(false);
  const [pictureModeIdx, setPictureModeIdx] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [showVolHud, setShowVolHud] = useState(false);
  const [channelDigits, setChannelDigits] = useState('');
  const [playbackPaused, setPlaybackPaused] = useState(false);
  const [playerBanner, setPlayerBanner] = useState<string | null>(null);
  const [bootSplash, setBootSplash] = useState(false);
  const [playbackTimeEst, setPlaybackTimeEst] = useState(0);

  // Resolved real-life open TV digital streams keyed by channel number
  const [liveStreams, setLiveStreams] = useState<
    Record<number, { id: string; title: string; channel: string; isLive: boolean; viewers?: string }>
  >({});
  const [discoveredExtras, setDiscoveredExtras] = useState<RokuLiveChannel[]>([]);
  const [scanningChannels, setScanningChannels] = useState(false);
  const [scanDoneOnce, setScanDoneOnce] = useState(false);
  const [liveLoadingCh, setLiveLoadingCh] = useState<number | null>(null);
  const [liveErrorCh, setLiveErrorCh] = useState<Record<number, string>>({});
  const [channelOsd, setChannelOsd] = useState(true);
  const [canal14IdleMode, setCanal14IdleMode] = useState<'ads' | 'tvbrasil'>('ads');

  // Real YouTube commercial video queue for Canal 14 idle breaks
  const [adQueue, setAdQueue] = useState<RokuVideoItem[]>([]);
  const [adIdx, setAdIdx] = useState(0);
  const [adOsd, setAdOsd] = useState(true);
  const [adRetryTick, setAdRetryTick] = useState(0);
  const adQueueRef = useRef<RokuVideoItem[]>([]);
  adQueueRef.current = adQueue;
  const adFetchingRef = useRef(false);
  const adUsedIdsRef = useRef<Set<string>>(new Set());
  const adQueryIdxRef = useRef(Math.floor(Math.random() * CANAL14_REAL_AD_QUERIES.length));
  const adIframeRef = useRef<HTMLIFrameElement | null>(null);
  const adIframeReadyRef = useRef(false);
  const adOsdTimerRef = useRef<number | null>(null);

  // Live real-time 3D ENG camera feed canvas + Jornal Nacional audio refs
  const liveFeedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onBindLiveFeedCanvasRef = useRef(onBindLiveFeedCanvas);
  onBindLiveFeedCanvasRef.current = onBindLiveFeedCanvas;
  const jnAudioIframeRef = useRef<HTMLIFrameElement | null>(null);
  const jnAudioReadyRef = useRef(false);
  const [jnAudioPhase, setJnAudioPhase] = useState<'theme' | 'suspense'>('theme');
  const jnAudioPhaseRef = useRef<'theme' | 'suspense'>('theme');
  jnAudioPhaseRef.current = jnAudioPhase;
  const lastPlantaoIdRef = useRef<number | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const liveIframeRef = useRef<HTMLIFrameElement | null>(null);
  const liveIframeReadyRef = useRef(false);
  const liveInFlightRef = useRef<Set<number>>(new Set());
  const scanInFlightRef = useRef(false);
  const osdTimerRef = useRef<number | null>(null);
  const volTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const digitTimerRef = useRef<number | null>(null);
  const lastFetchedQueryRef = useRef<string>('');
  const wasTvOnRef = useRef(tvOn);
  const iframeReadyRef = useRef(false);

  // Combined open-TV digital channel list (classic channels + dynamically discovered live stations)
  const channelList: RokuLiveChannel[] = [
    ...ROKU_LIVE_CHANNELS.map((base) => {
      const liveInfo = liveStreams[base.num];
      if (!liveInfo || base.isCityNews) return base;
      return {
        ...base,
        show: liveInfo.title || base.show,
      };
    }),
    ...discoveredExtras,
  ];

  // Sync clock every 20s
  useEffect(() => {
    const id = window.setInterval(() => setClock(formatClock()), 20000);
    return () => window.clearInterval(id);
  }, []);

  const fetchMoreRealAds = useCallback(async () => {
    if (adFetchingRef.current) return;
    adFetchingRef.current = true;
    try {
      const collected: RokuVideoItem[] = [];
      const localSeen = new Set<string>();
      for (let attempt = 0; attempt < 3 && collected.length < 5; attempt++) {
        const qIdx = adQueryIdxRef.current % CANAL14_REAL_AD_QUERIES.length;
        adQueryIdxRef.current += 1;
        const query = CANAL14_REAL_AD_QUERIES[qIdx];
        const res = await searchYouTube({ q: query, timeoutMs: 8500 });
        const raw = (res.items || []).filter(
          (it) =>
            it &&
            YT_ID_RE.test(it.id) &&
            !adUsedIdsRef.current.has(it.id) &&
            !localSeen.has(it.id) &&
            !AD_SKIP_TITLE_RE.test(it.title || '')
        );
        // Prefer short real commercials (<= 4 min); relax to <= 7 min only if none found
        let picked = raw.filter((it) => {
          const sec = parseYouTubeDurationSec(it.duration);
          return sec === 0 || sec <= 240;
        });
        if (picked.length === 0) {
          picked = raw.filter((it) => {
            const sec = parseYouTubeDurationSec(it.duration);
            return sec <= 420;
          });
        }
        for (const v of picked) {
          localSeen.add(v.id);
          collected.push(v);
        }
      }
      if (collected.length > 0) {
        const shuffled = [...collected].sort(() => Math.random() - 0.5);
        for (const v of shuffled) adUsedIdsRef.current.add(v.id);
        if (adUsedIdsRef.current.size > 400) adUsedIdsRef.current.clear();
        setAdQueue((prev) => [...prev.slice(-40), ...shuffled]);
      }
    } catch {
      // keep existing queue or retry shortly
    } finally {
      adFetchingRef.current = false;
    }
  }, []);

  const currentChannel = channelList[liveChIdx] ?? channelList[0];
  const isShowingCanal14 = Boolean(tvOn && page === 'antenna' && !activeVideoId && currentChannel?.isCityNews);
  const isShowingPlantao = Boolean(isShowingCanal14 && crimeReport?.active);
  const isShowingRealAds = Boolean(isShowingCanal14 && !crimeReport?.active && canal14IdleMode === 'ads');
  const isLive3DFeedActive = Boolean(isShowingPlantao && crimeReport && crimeReport.type !== 'procurado');

  // Bind live 3D crime scene RenderTargetTexture canvas ONLY while Canal 14 breaking news is on screen
  useEffect(() => {
    if (isLive3DFeedActive && liveFeedCanvasRef.current) {
      onBindLiveFeedCanvasRef.current?.(liveFeedCanvasRef.current);
      return () => {
        onBindLiveFeedCanvasRef.current?.(null);
      };
    }
    onBindLiveFeedCanvasRef.current?.(null);
    return undefined;
  }, [isLive3DFeedActive, crimeReport?.id]);

  // Fetch initial & rolling batches of real YouTube video commercials for Canal 14
  useEffect(() => {
    if (!isShowingRealAds) return;
    if (adQueue.length === 0 || adQueue.length - adIdx <= 3) {
      void fetchMoreRealAds();
    }
  }, [isShowingRealAds, adQueue.length, adIdx, adRetryTick, fetchMoreRealAds]);

  // Auto-advance commercials (safety fallback if YouTube ended event doesn't arrive) + retry when empty
  useEffect(() => {
    if (!isShowingRealAds) return;
    const intervalMs = adQueue.length > 0 ? 35000 : 6000;
    const t = window.setInterval(() => {
      if (adQueue.length > 0) {
        adIframeReadyRef.current = false;
        setAdIdx((i) => (i + 1) % adQueue.length);
      } else {
        setAdRetryTick((n) => n + 1);
      }
    }, intervalMs);
    return () => window.clearInterval(t);
  }, [isShowingRealAds, adQueue.length]);

  // Briefly show minimal commercial corner label on ad switch, then fade cleanly
  useEffect(() => {
    if (!isShowingRealAds) return;
    setAdOsd(true);
    if (adOsdTimerRef.current) window.clearTimeout(adOsdTimerRef.current);
    adOsdTimerRef.current = window.setTimeout(() => setAdOsd(false), 3800);
    return () => {
      if (adOsdTimerRef.current) window.clearTimeout(adOsdTimerRef.current);
    };
  }, [isShowingRealAds, adIdx]);

  // Reset JN audio back to opening theme once per new breaking report, and never clash with Web Audio drone
  useEffect(() => {
    if (isShowingPlantao && crimeReport) {
      const vol = muted ? 0 : Math.max(0, Math.min(100, effectiveAudioVolume));
      if (lastPlantaoIdRef.current !== crimeReport.id) {
        lastPlantaoIdRef.current = crimeReport.id;
        jnAudioReadyRef.current = false;
        setJnAudioPhase('theme');
        if (vol > 0) soundManager.playNewsPlantaoSting(vol);
      }
      soundManager.setNewsSuspense(false, 0);
      return undefined;
    }
    soundManager.setNewsSuspense(false, 0);
    return undefined;
  }, [isShowingPlantao, crimeReport?.id, effectiveAudioVolume, muted]);

  // Fallback timer: after ~22s (when the single JN opening theme finishes), transition to low-volume suspense loop
  useEffect(() => {
    if (!isShowingPlantao || jnAudioPhase !== 'theme') return;
    const t = window.setTimeout(() => {
      jnAudioReadyRef.current = false;
      setJnAudioPhase('suspense');
    }, 22000);
    return () => window.clearTimeout(t);
  }, [isShowingPlantao, jnAudioPhase, crimeReport?.id]);

  // Listen for YouTube IFrame postMessage events (theme ended -> suspense; ad ended/error -> skip to next ad)
  useEffect(() => {
    if (!tvOn) return;
    const onMessage = (ev: MessageEvent) => {
      if (typeof ev.origin !== 'string' || !ev.origin.includes('youtube')) return;
      let data: { event?: string; info?: unknown } | null = null;
      if (typeof ev.data === 'string') {
        try {
          data = JSON.parse(ev.data) as { event?: string; info?: unknown };
        } catch {
          return;
        }
      } else if (ev.data && typeof ev.data === 'object') {
        data = ev.data as { event?: string; info?: unknown };
      }
      if (!data) return;

      const isEnded =
        (data.event === 'onStateChange' && data.info === 0) ||
        (data.event === 'infoDelivery' &&
          typeof data.info === 'object' &&
          data.info !== null &&
          (data.info as { playerState?: number }).playerState === 0);
      const isError = data.event === 'onError';

      if (!isEnded && !isError) return;

      if (ev.source === jnAudioIframeRef.current?.contentWindow) {
        if (jnAudioPhaseRef.current === 'theme') {
          jnAudioReadyRef.current = false;
          setJnAudioPhase('suspense');
        }
      } else if (ev.source === adIframeRef.current?.contentWindow) {
        const len = adQueueRef.current.length;
        if (len > 0) {
          adIframeReadyRef.current = false;
          setAdIdx((i) => (i + 1) % len);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [tvOn]);

  // Apply spatial distance volume to Canal 14 real video ad iframe
  useEffect(() => {
    if (!isShowingRealAds || !adIframeReadyRef.current) return;
    const win = adIframeRef.current?.contentWindow;
    if (!win) return;
    const vol = muted ? 0 : Math.max(0, Math.min(100, effectiveAudioVolume));
    try {
      if (vol === 0) {
        win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [0] }), 'https://www.youtube-nocookie.com');
      } else {
        win.postMessage(JSON.stringify({ event: 'command', func: 'unMute', args: [] }), 'https://www.youtube-nocookie.com');
        win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [vol] }), 'https://www.youtube-nocookie.com');
      }
    } catch {
      // ignore cross-origin restrictions
    }
  }, [isShowingRealAds, adIdx, effectiveAudioVolume, muted]);

  // Apply spatial distance volume to Jornal Nacional theme (full) / suspense bed (very low) iframe
  useEffect(() => {
    if (!isShowingPlantao || !jnAudioReadyRef.current) return;
    const win = jnAudioIframeRef.current?.contentWindow;
    if (!win) return;
    const factor = jnAudioPhase === 'theme' ? 0.78 : 0.22;
    const vol = muted ? 0 : Math.max(0, Math.min(100, Math.round(effectiveAudioVolume * factor)));
    try {
      if (vol === 0) {
        win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [0] }), 'https://www.youtube-nocookie.com');
      } else {
        win.postMessage(JSON.stringify({ event: 'command', func: 'unMute', args: [] }), 'https://www.youtube-nocookie.com');
        win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [vol] }), 'https://www.youtube-nocookie.com');
      }
    } catch {
      // ignore cross-origin restrictions
    }
  }, [isShowingPlantao, jnAudioPhase, effectiveAudioVolume, muted]);

  // Boot splash animation when TV wakes up
  useEffect(() => {
    if (tvOn && !wasTvOnRef.current) {
      setBootSplash(true);
      setShowGuide(false);
      setShowOptions(false);
      const t = window.setTimeout(() => setBootSplash(false), 1150);
      wasTvOnRef.current = true;
      return () => window.clearTimeout(t);
    }
    wasTvOnRef.current = tvOn;
  }, [tvOn]);

  // If video gets set externally while TV is on, switch into player
  useEffect(() => {
    if (activeVideoId && page !== 'player') {
      setPrevPage(page);
      setPage('player');
      setPlaybackPaused(false);
      setPlaybackTimeEst(0);
    }
  }, [activeVideoId, page]);

  // Track approximate playback time for smooth Rewind/Fast-Forward seekTo
  useEffect(() => {
    if (page !== 'player' || !activeVideoId || playbackPaused || !tvOn) return;
    const t = window.setInterval(() => setPlaybackTimeEst((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [page, activeVideoId, playbackPaused, tvOn]);

  const sendYtCommand = useCallback((func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube-nocookie.com'
      );
    } catch {
      // ignore cross-origin restrictions
    }
  }, []);

  const sendLiveYtCommand = useCallback((func: string, args: unknown[] = []) => {
    const win = liveIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube-nocookie.com'
      );
    } catch {
      // ignore cross-origin restrictions
    }
  }, []);

  // Apply real-time spatial distance + wall-muffled volume to YouTube iframe!
  useEffect(() => {
    if (!activeVideoId || !tvOn) return;
    const targetVol = muted ? 0 : Math.max(0, Math.min(100, effectiveAudioVolume));
    if (iframeReadyRef.current) {
      if (targetVol === 0) {
        sendYtCommand('setVolume', [0]);
      } else {
        sendYtCommand('unMute');
        sendYtCommand('setVolume', [targetVol]);
      }
    }
  }, [activeVideoId, effectiveAudioVolume, muted, tvOn, sendYtCommand]);

  // Apply spatial distance volume to live Antenna channel iframe
  useEffect(() => {
    if (page !== 'antenna' || activeVideoId || !tvOn) return;
    const targetVol = muted ? 0 : Math.max(0, Math.min(100, effectiveAudioVolume));
    if (liveIframeReadyRef.current) {
      if (targetVol === 0) {
        sendLiveYtCommand('setVolume', [0]);
      } else {
        sendLiveYtCommand('unMute');
        sendLiveYtCommand('setVolume', [targetVol]);
      }
    }
  }, [page, activeVideoId, liveChIdx, effectiveAudioVolume, muted, tvOn, sendLiveYtCommand]);

  const triggerChannelOsd = useCallback(() => {
    setChannelOsd(true);
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    osdTimerRef.current = window.setTimeout(() => setChannelOsd(false), 4600);
  }, []);

  useEffect(() => {
    if (page === 'antenna' && !activeVideoId && tvOn) {
      triggerChannelOsd();
    }
  }, [page, activeVideoId, tvOn, liveChIdx, triggerChannelOsd]);

  const scanOpenTvChannels = useCallback(async (force = false) => {
    if (scanInFlightRef.current) return;
    scanInFlightRef.current = true;
    setScanningChannels(true);
    try {
      const found: OpenTvChannel[] = await fetchOpenTvChannels(force);
      if (found.length > 0) {
        const nextStreams: Record<number, { id: string; title: string; channel: string; isLive: boolean; viewers?: string }> = {};
        const baseNums = new Set(ROKU_LIVE_CHANNELS.map((c) => c.num));
        const extras: RokuLiveChannel[] = [];
        for (const c of found) {
          nextStreams[c.num] = {
            id: c.streamId,
            title: c.program,
            channel: c.broadcaster,
            isLive: c.isLive,
            viewers: c.viewers,
          };
          if (!baseNums.has(c.num)) {
            extras.push({
              num: c.num,
              name: c.name,
              show: c.program,
              color: c.color,
              category: c.category,
              liveQuery: `${c.name} ao vivo`,
            });
          }
        }
        setLiveStreams((prev) => ({ ...prev, ...nextStreams }));
        setLiveErrorCh((prev) => {
          const copy = { ...prev };
          for (const k of Object.keys(nextStreams)) delete copy[Number(k)];
          return copy;
        });
        setDiscoveredExtras(extras);
      }
    } finally {
      scanInFlightRef.current = false;
      setScanningChannels(false);
      setScanDoneOnce(true);
    }
  }, []);

  const resolveLiveChannel = useCallback(async (ch: RokuLiveChannel, force = false) => {
    if (!ch.liveQuery) return;
    if (!force && (liveStreams[ch.num] || liveInFlightRef.current.has(ch.num))) return;
    liveInFlightRef.current.add(ch.num);
    setLiveLoadingCh(ch.num);
    setLiveErrorCh((prev) => {
      if (!prev[ch.num]) return prev;
      const next = { ...prev };
      delete next[ch.num];
      return next;
    });
    try {
      let chosen: RokuVideoItem | undefined;
      let isLive = false;
      const liveRes = await searchYouTube({ q: ch.liveQuery, live: true, timeoutMs: 8000 });
      const liveItems = (liveRes.items || []).filter((it) => it && YT_ID_RE.test(it.id));
      if (liveItems.length > 0) {
        chosen = liveItems.find((it) => /ao vivo|live/i.test(it.duration)) ?? liveItems[0];
        isLive = /ao vivo|live/i.test(chosen.duration);
      }
      if (!chosen && ch.fallbackQuery) {
        const fbRes = await searchYouTube({ q: ch.fallbackQuery, timeoutMs: 8000 });
        const fbItems = (fbRes.items || []).filter((it) => it && YT_ID_RE.test(it.id));
        if (fbItems.length > 0) {
          chosen = fbItems[0];
          isLive = /ao vivo|live/i.test(chosen.duration);
        }
      }
      if (chosen) {
        liveIframeReadyRef.current = false;
        setLiveStreams((prev) => ({
          ...prev,
          [ch.num]: {
            id: chosen.id,
            title: chosen.title,
            channel: chosen.channel,
            isLive,
            viewers: chosen.views,
          },
        }));
      } else {
        setLiveErrorCh((prev) => ({
          ...prev,
          [ch.num]: 'Sinal digital fraco neste canal no momento.',
        }));
      }
    } catch {
      setLiveErrorCh((prev) => ({
        ...prev,
        [ch.num]: 'Sem recepção digital para este canal agora.',
      }));
    } finally {
      liveInFlightRef.current.delete(ch.num);
      setLiveLoadingCh((cur) => (cur === ch.num ? null : cur));
    }
  }, [liveStreams]);

  // Run full open-TV channel scan automatically when entering Antenna or TV Guide
  useEffect(() => {
    if (!tvOn || (page !== 'antenna' && !showGuide) || scanDoneOnce) return;
    void scanOpenTvChannels(false);
  }, [tvOn, page, showGuide, scanDoneOnce, scanOpenTvChannels]);

  // Automatically tune the active channel if it wasn't populated yet by the full scan
  useEffect(() => {
    if (!tvOn || page !== 'antenna' || activeVideoId) return;
    const ch = channelList[liveChIdx] ?? channelList[0];
    if (!ch || !ch.liveQuery) return;
    // When city has an active crime report OR commercial break is playing, Canal 14 skips live stream fetch
    if (ch.isCityNews && (crimeReport?.active || canal14IdleMode === 'ads')) return;
    if (!liveStreams[ch.num] && !liveErrorCh[ch.num] && !scanningChannels) {
      void resolveLiveChannel(ch);
    }
  }, [tvOn, page, activeVideoId, liveChIdx, channelList, crimeReport?.active, canal14IdleMode, liveStreams, liveErrorCh, scanningChannels, resolveLiveChannel]);

  const flashVolumeHud = useCallback(() => {
    setShowVolHud(true);
    if (volTimerRef.current) window.clearTimeout(volTimerRef.current);
    volTimerRef.current = window.setTimeout(() => setShowVolHud(false), 2200);
  }, []);

  const flashBanner = useCallback((msg: string) => {
    setPlayerBanner(msg);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setPlayerBanner(null), 1800);
  }, []);

  const fetchVideos = useCallback(async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    lastFetchedQueryRef.current = clean;
    setLoadingVideos(true);
    setVideoError(null);
    try {
      const data = await searchYouTube({ q: clean });
      const items = Array.isArray(data.items)
        ? data.items.filter((it) => it && typeof it.id === 'string' && YT_ID_RE.test(it.id))
        : [];
      setVideos(items.slice(0, 12));
      setGridIdx(0);
      if (items.length === 0) {
        setVideoError(data.error || 'Nenhum vídeo encontrado.');
      }
    } catch {
      setVideos([]);
      setVideoError('Sem conexão com o YouTube agora.');
    } finally {
      setLoadingVideos(false);
    }
  }, []);

  const toggleMyList = useCallback((item: RokuVideoItem) => {
    setMyList((prev) => {
      const exists = prev.some((v) => v.id === item.id);
      const next = exists ? prev.filter((v) => v.id !== item.id) : [item, ...prev].slice(0, 30);
      saveMyList(next);
      flashBanner(exists ? 'Removido de Minha lista' : 'Adicionado à Minha lista');
      return next;
    });
  }, [flashBanner]);

  const startPlaying = useCallback(
    (item: RokuVideoItem) => {
      setPrevPage(page === 'player' ? 'home' : page);
      setCurrentVideoItem(item);
      setPlaybackPaused(false);
      setPlaybackTimeEst(0);
      setShowGuide(false);
      setShowOptions(false);
      setPage('player');
      onPlayVideo(item.id, item.title);
      soundManager.playRemoteOk();
    },
    [onPlayVideo, page]
  );

  const openSidebarSection = useCallback(
    (targetPage: RokuPage) => {
      setShowGuide(false);
      setShowOptions(false);
      setPrevPage(page);
      setPage(targetPage);
      if (targetPage === 'home') {
        setFocusZone('grid');
        onClearVideo();
      } else if (targetPage === 'search') {
        setFocusZone('keyboard');
        if (videos.length === 0 && !loadingVideos) {
          void fetchVideos(searchQuery || 'em alta brasil hoje');
        }
      } else if (targetPage === 'what_to_watch') {
        setFocusZone('results');
        void fetchVideos('em alta brasil hoje');
      } else if (targetPage === 'my_list') {
        setFocusZone('results');
        setGridIdx(0);
      } else if (targetPage === 'channels') {
        setFocusZone('grid');
      } else if (targetPage === 'settings') {
        setFocusZone('settings');
        setSettingsIdx(0);
      }
    },
    [fetchVideos, loadingVideos, onClearVideo, page, searchQuery, videos.length]
  );

  const launchApp = useCallback(
    (appId: RokuAppId) => {
      setShowGuide(false);
      setShowOptions(false);
      setActiveAppId(appId);
      setPrevPage(page === 'player' ? 'home' : page);
      if (appId === 'antenna') {
        onClearVideo();
        setPage('antenna');
        const cur = channelList[liveChIdx] ?? channelList[0];
        flashBanner(`CH ${cur.num} • ${cur.name}`);
        return;
      }
      if (appId === 'console') {
        onClearVideo();
        setPage('console');
        flashBanner('HDMI 1 • Console de Jogos');
        return;
      }
      if (appId === 'bluray') {
        onClearVideo();
        setPage('bluray');
        flashBanner('HDMI 2 • Blu-ray Player');
        return;
      }
      if (appId === 'youtube') {
        onClearVideo();
        setYtStartInSearch(false);
        setPage('youtube_app');
        return;
      }
      const tile = ROKU_HOME_TILES.find((t) => t.id === appId);
      setPage('app_feed');
      setFocusZone('results');
      void fetchVideos(tile?.searchQuery || 'em alta brasil hoje');
    },
    [channelList, fetchVideos, flashBanner, liveChIdx, onClearVideo, page]
  );

  const commitChannelDigits = useCallback(
    (raw: string) => {
      const n = parseInt(raw, 10);
      if (!Number.isFinite(n)) return;
      const idx = channelList.findIndex((c) => c.num === n);
      if (idx !== -1) {
        setPrevLiveChIdx(liveChIdx);
        setLiveChIdx(idx);
        onClearVideo();
        setPage('antenna');
        flashBanner(`CH ${channelList[idx].num} • ${channelList[idx].name}`);
        soundManager.playTvChannel();
      } else {
        flashBanner(`Canal ${n} sem sinal`);
      }
    },
    [channelList, flashBanner, liveChIdx, onClearVideo]
  );

  const handleKeyboardKey = useCallback(
    (key: string) => {
      soundManager.playRemoteClick();
      if (key === 'ESPACO') {
        const next = (searchQueryRef.current + ' ').slice(0, 48);
        searchQueryRef.current = next;
        setSearchQuery(next);
      } else if (key === 'APAGAR') {
        const next = searchQueryRef.current.slice(0, -1);
        searchQueryRef.current = next;
        setSearchQuery(next);
      } else if (key === 'LIMPAR') {
        searchQueryRef.current = '';
        setSearchQuery('');
      } else if (key === 'BUSCAR') {
        const target = searchQueryRef.current.trim() || 'em alta brasil hoje';
        void fetchVideos(target);
        focusZoneRef.current = 'results';
        setFocusZone('results');
      } else {
        const next = (searchQueryRef.current + key).slice(0, 48);
        searchQueryRef.current = next;
        setSearchQuery(next);
      }
    },
    [fetchVideos]
  );

  // Allow direct physical keyboard typing whenever Roku Search or YouTube TV Search is active
  useEffect(() => {
    if (!tvOn) return;
    const isRokuSearch = page === 'search';
    const isYtSearch = page === 'youtube_app' && ytSearchActive;
    if (!isRokuSearch && !isYtSearch) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Backspace' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        if (isYtSearch) ytAppRef.current?.handleTextKey(e.key);
        else handleKeyboardKey(e.key === 'Backspace' ? 'APAGAR' : e.key === 'Enter' ? 'BUSCAR' : 'ESPACO');
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z0-9çÇáéíóúâêôãõà\-_.]$/.test(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (isYtSearch) ytAppRef.current?.handleTextKey(e.key);
        else handleKeyboardKey(e.key.toLowerCase());
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [tvOn, page, ytSearchActive, handleKeyboardKey]);

  const applyOptionsSelection = useCallback(
    (idx: number) => {
      if (idx === 0) {
        onCycleZoom();
      } else if (idx === 1) {
        if (hasLed) onCycleLed();
        else setPictureModeIdx((i) => (i + 1) % PICTURE_MODES.length);
      } else if (idx === 2) {
        setMuted((m) => !m);
        flashVolumeHud();
      } else if (idx === 3) {
        setPictureModeIdx((i) => (i + 1) % PICTURE_MODES.length);
      } else if (idx === 4) {
        setBrightness((b) => (b >= 100 ? 75 : b === 75 ? 55 : 100));
      } else if (idx === 5 && (currentVideoItem || activeVideoId)) {
        const item: RokuVideoItem = currentVideoItem ?? {
          id: activeVideoId!,
          title: activeVideoTitle || 'Vídeo do YouTube',
          channel: 'YouTube',
          duration: '',
          views: '',
          thumbnail: `https://i.ytimg.com/vi/${activeVideoId}/hqdefault.jpg`,
        };
        toggleMyList(item);
      }
      soundManager.playRemoteOk();
    },
    [activeVideoId, activeVideoTitle, currentVideoItem, flashVolumeHud, hasLed, onCycleLed, onCycleZoom, toggleMyList]
  );

  const handleCommand = useCallback(
    (cmd: RokuCommand) => {
      if (cmd.type === 'power') {
        onTogglePower();
        return;
      }
      if (!tvOn) {
        // Pressing Home/OK/App button wakes up the TV like a real Roku TV
        if (cmd.type === 'home' || cmd.type === 'ok' || cmd.type === 'app') {
          onTogglePower();
          if (cmd.type === 'app') {
            window.setTimeout(() => launchApp(cmd.appId), 200);
          }
        }
        return;
      }

      if (cmd.type === 'vol') {
        setMuted(false);
        onAdjustVolume(cmd.delta);
        flashVolumeHud();
        return;
      }
      if (cmd.type === 'mute') {
        soundManager.playRemoteClick();
        setMuted((m) => {
          const next = !m;
          sendYtCommand(next ? 'mute' : 'unMute');
          return next;
        });
        flashVolumeHud();
        return;
      }
      if (cmd.type === 'options') {
        soundManager.playRemoteClick();
        setShowGuide(false);
        setShowOptions((v) => !v);
        setOptionsIdx(0);
        return;
      }
      if (cmd.type === 'guide') {
        soundManager.playRemoteClick();
        setShowOptions(false);
        setGuideIdx(liveChIdx);
        setShowGuide((v) => !v);
        return;
      }
      if (cmd.type === 'home') {
        soundManager.playRemoteBack();
        setShowGuide(false);
        setShowOptions(false);
        onClearVideo();
        setPage('home');
        setSidebarIdx(0);
        setFocusZone('sidebar');
        return;
      }
      if (cmd.type === 'exit') {
        soundManager.playRemoteBack();
        if (showOptions) {
          setShowOptions(false);
        } else if (showGuide) {
          setShowGuide(false);
        } else if (page !== 'home') {
          onClearVideo();
          setPage('home');
          setFocusZone('sidebar');
        } else {
          onCloseRemote();
        }
        return;
      }
      if (cmd.type === 'app') {
        soundManager.playRemoteOk();
        launchApp(cmd.appId);
        return;
      }
      if (cmd.type === 'color') {
        soundManager.playRemoteClick();
        if (cmd.color === 'red') launchApp('youtube');
        else if (cmd.color === 'green') onCycleZoom();
        else if (cmd.color === 'yellow') {
          if (hasLed) onCycleLed();
          else {
            setPictureModeIdx((i) => {
              const n = (i + 1) % PICTURE_MODES.length;
              flashBanner(`Imagem: ${PICTURE_MODES[n]}`);
              return n;
            });
          }
        } else if (cmd.color === 'blue') {
          if (page === 'youtube_app' && ytAppRef.current?.handleCommand(cmd)) return;
          openSidebarSection('search');
        }
        return;
      }
      if (cmd.type === 'ch') {
        soundManager.playTvChannel();
        if (page === 'antenna' || page === 'home') {
          const next = (liveChIdx + cmd.delta + channelList.length) % channelList.length;
          setPrevLiveChIdx(liveChIdx);
          setLiveChIdx(next);
          onClearVideo();
          setPage('antenna');
          flashBanner(`CH ${channelList[next].num} • ${channelList[next].name}`);
        } else if (page === 'app_feed' || page === 'what_to_watch' || page === 'search') {
          const next = Math.max(0, Math.min(videos.length - 1, gridIdx + cmd.delta * 3));
          setGridIdx(next);
        }
        return;
      }
      if (cmd.type === 'replay') {
        soundManager.playRemoteClick();
        if (page === 'player' && activeVideoId) {
          const target = Math.max(0, playbackTimeEst - 10);
          setPlaybackTimeEst(target);
          sendYtCommand('seekTo', [target, true]);
          flashBanner('↺ -10s');
        } else if (page === 'antenna') {
          const safePrev = Math.min(prevLiveChIdx, channelList.length - 1);
          const tmp = liveChIdx;
          setLiveChIdx(safePrev);
          setPrevLiveChIdx(tmp);
          flashBanner(`CH ${channelList[safePrev].num} • ${channelList[safePrev].name}`);
        }
        return;
      }
      if (cmd.type === 'playpause') {
        soundManager.playRemoteClick();
        if (page === 'player' && activeVideoId) {
          setPlaybackPaused((p) => {
            const next = !p;
            sendYtCommand(next ? 'pauseVideo' : 'playVideo');
            flashBanner(next ? '⏸ Pausado' : '▶ Reproduzindo');
            return next;
          });
        }
        return;
      }
      if (cmd.type === 'rewind') {
        soundManager.playRemoteClick();
        if (page === 'player' && activeVideoId) {
          const target = Math.max(0, playbackTimeEst - 15);
          setPlaybackTimeEst(target);
          sendYtCommand('seekTo', [target, true]);
          flashBanner('⏪ -15s');
        }
        return;
      }
      if (cmd.type === 'ffwd') {
        soundManager.playRemoteClick();
        if (page === 'player' && activeVideoId) {
          const target = playbackTimeEst + 15;
          setPlaybackTimeEst(target);
          sendYtCommand('seekTo', [target, true]);
          flashBanner('⏩ +15s');
        }
        return;
      }
      if (cmd.type === 'digit') {
        if (page === 'search') {
          handleKeyboardKey(cmd.value);
          return;
        }
        if (page === 'youtube_app' && ytAppRef.current?.isSearchActive()) {
          ytAppRef.current.handleTextKey(cmd.value);
          return;
        }
        soundManager.playRemoteClick();
        const nextDigits = (channelDigits + cmd.value).slice(-2);
        setChannelDigits(nextDigits);
        if (digitTimerRef.current) window.clearTimeout(digitTimerRef.current);
        digitTimerRef.current = window.setTimeout(() => {
          commitChannelDigits(nextDigits);
          setChannelDigits('');
        }, 700);
        return;
      }
      if (cmd.type === 'dot') {
        if (page === 'search') {
          handleKeyboardKey('.');
        } else if (page === 'youtube_app' && ytAppRef.current?.isSearchActive()) {
          ytAppRef.current.handleTextKey('.');
        } else {
          const cur = channelList[liveChIdx] ?? channelList[0];
          flashBanner(`${cur.num}.1 HD • ${pictureModeIdx >= 0 ? PICTURE_MODES[pictureModeIdx] : ''}`);
        }
        return;
      }
      // Route navigation/action commands directly into the gray YouTube TV app when active
      if (page === 'youtube_app' && !showGuide && !showOptions) {
        const handled = ytAppRef.current?.handleCommand(cmd);
        if (handled) return;
      }

      if (cmd.type === 'back') {
        soundManager.playRemoteBack();
        if (showOptions) {
          setShowOptions(false);
        } else if (showGuide) {
          setShowGuide(false);
        } else if (page === 'player') {
          onClearVideo();
          setPage(prevPage === 'player' ? 'home' : prevPage);
        } else if (page !== 'home') {
          setPage('home');
          setFocusZone('sidebar');
        } else {
          onCloseRemote();
        }
        return;
      }

      // Options modal navigation
      if (showOptions) {
        const optCount = currentVideoItem || activeVideoId ? 6 : 5;
        if (cmd.type === 'up') {
          soundManager.playRemoteClick();
          setOptionsIdx((i) => (i - 1 + optCount) % optCount);
        } else if (cmd.type === 'down') {
          soundManager.playRemoteClick();
          setOptionsIdx((i) => (i + 1) % optCount);
        } else if (cmd.type === 'ok') {
          applyOptionsSelection(optionsIdx);
        }
        return;
      }

      // Guide modal navigation
      if (showGuide) {
        if (cmd.type === 'up') {
          soundManager.playRemoteClick();
          setGuideIdx((i) => (i - 1 + channelList.length) % channelList.length);
        } else if (cmd.type === 'down') {
          soundManager.playRemoteClick();
          setGuideIdx((i) => (i + 1) % channelList.length);
        } else if (cmd.type === 'ok') {
          const safeIdx = Math.min(guideIdx, channelList.length - 1);
          soundManager.playRemoteOk();
          setPrevLiveChIdx(liveChIdx);
          setLiveChIdx(safeIdx);
          setShowGuide(false);
          onClearVideo();
          setPage('antenna');
          flashBanner(`CH ${channelList[safeIdx].num} • ${channelList[safeIdx].name}`);
        }
        return;
      }

      // Player view D-pad controls
      if (page === 'player') {
        if (cmd.type === 'ok') {
          setPlaybackPaused((p) => {
            const next = !p;
            sendYtCommand(next ? 'pauseVideo' : 'playVideo');
            flashBanner(next ? '⏸ Pausado' : '▶ Reproduzindo');
            return next;
          });
        } else if (cmd.type === 'left') {
          const target = Math.max(0, playbackTimeEst - 10);
          setPlaybackTimeEst(target);
          sendYtCommand('seekTo', [target, true]);
          flashBanner('⏪ -10s');
        } else if (cmd.type === 'right') {
          const target = playbackTimeEst + 10;
          setPlaybackTimeEst(target);
          sendYtCommand('seekTo', [target, true]);
          flashBanner('⏩ +10s');
        } else if (cmd.type === 'up') {
          onAdjustVolume(5);
          flashVolumeHud();
        } else if (cmd.type === 'down') {
          onAdjustVolume(-5);
          flashVolumeHud();
        }
        return;
      }

      // Live Antenna channel switching with D-pad
      if (page === 'antenna') {
        if (cmd.type === 'up' || cmd.type === 'right') {
          const next = (liveChIdx + 1) % channelList.length;
          setLiveChIdx(next);
          soundManager.playTvChannel();
          flashBanner(`CH ${channelList[next].num} • ${channelList[next].name}`);
        } else if (cmd.type === 'down' || cmd.type === 'left') {
          const next = (liveChIdx - 1 + channelList.length) % channelList.length;
          setLiveChIdx(next);
          soundManager.playTvChannel();
          flashBanner(`CH ${channelList[next].num} • ${channelList[next].name}`);
        } else if (cmd.type === 'ok') {
          setGuideIdx(liveChIdx);
          setShowGuide(true);
        }
        return;
      }

      // Search page with atomic symmetric 7-column On-Screen Keyboard + Results
      if (page === 'search') {
        const curZone = focusZoneRef.current;
        if (curZone === 'keyboard') {
          const rows = ROKU_KEYBOARD_ROWS.length;
          const cols = 7;
          if (cmd.type === 'up') {
            soundManager.playRemoteClick();
            const nr = Math.max(0, kbRowRef.current - 1);
            kbRowRef.current = nr;
            setKbRow(nr);
          } else if (cmd.type === 'down') {
            soundManager.playRemoteClick();
            const nr = Math.min(rows - 1, kbRowRef.current + 1);
            kbRowRef.current = nr;
            setKbRow(nr);
          } else if (cmd.type === 'left') {
            soundManager.playRemoteClick();
            if (kbColRef.current === 0) {
              focusZoneRef.current = 'sidebar';
              setFocusZone('sidebar');
            } else {
              const nc = kbColRef.current - 1;
              kbColRef.current = nc;
              setKbCol(nc);
            }
          } else if (cmd.type === 'right') {
            soundManager.playRemoteClick();
            if (kbColRef.current >= cols - 1) {
              if (videos.length > 0) {
                focusZoneRef.current = 'results';
                setFocusZone('results');
              }
            } else {
              const nc = kbColRef.current + 1;
              kbColRef.current = nc;
              setKbCol(nc);
            }
          } else if (cmd.type === 'ok') {
            const key = ROKU_KEYBOARD_ROWS[kbRowRef.current]?.[kbColRef.current];
            if (key) handleKeyboardKey(key);
          }
          return;
        }
        if (focusZone === 'results') {
          if (cmd.type === 'left') {
            soundManager.playRemoteClick();
            if (gridIdx % 2 === 0) setFocusZone('keyboard');
            else setGridIdx((i) => Math.max(0, i - 1));
          } else if (cmd.type === 'right') {
            soundManager.playRemoteClick();
            if (gridIdx < videos.length - 1) setGridIdx((i) => i + 1);
          } else if (cmd.type === 'up') {
            soundManager.playRemoteClick();
            setGridIdx((i) => Math.max(0, i - 2));
          } else if (cmd.type === 'down') {
            soundManager.playRemoteClick();
            setGridIdx((i) => Math.min(videos.length - 1, i + 2));
          } else if (cmd.type === 'ok' && videos[gridIdx]) {
            startPlaying(videos[gridIdx]);
          }
          return;
        }
      }

      // Sidebar focus navigation (shared across home & subpages)
      if (focusZone === 'sidebar') {
        if (cmd.type === 'up') {
          soundManager.playRemoteClick();
          const next = (sidebarIdx - 1 + ROKU_SIDEBAR_ITEMS.length) % ROKU_SIDEBAR_ITEMS.length;
          setSidebarIdx(next);
          if (page === 'home' || next === 0) {
            setPage(ROKU_SIDEBAR_ITEMS[next].id);
            if (ROKU_SIDEBAR_ITEMS[next].id === 'what_to_watch') void fetchVideos('em alta brasil hoje');
          }
        } else if (cmd.type === 'down') {
          soundManager.playRemoteClick();
          const next = (sidebarIdx + 1) % ROKU_SIDEBAR_ITEMS.length;
          setSidebarIdx(next);
          if (page === 'home' || next === 0) {
            setPage(ROKU_SIDEBAR_ITEMS[next].id);
            if (ROKU_SIDEBAR_ITEMS[next].id === 'what_to_watch') void fetchVideos('em alta brasil hoje');
          }
        } else if (cmd.type === 'right' || cmd.type === 'ok') {
          soundManager.playRemoteOk();
          const chosen = ROKU_SIDEBAR_ITEMS[sidebarIdx].id;
          if (chosen === 'home' || chosen === 'channels') {
            setPage(chosen);
            setFocusZone('grid');
          } else if (chosen === 'search') {
            openSidebarSection('search');
          } else if (chosen === 'settings') {
            openSidebarSection('settings');
          } else if (chosen === 'my_list') {
            openSidebarSection('my_list');
          } else {
            openSidebarSection('what_to_watch');
          }
        }
        return;
      }

      // Home / Streaming channels 3-column grid
      if (focusZone === 'grid') {
        const total = ROKU_HOME_TILES.length;
        if (cmd.type === 'left') {
          soundManager.playRemoteClick();
          if (tileIdx % 3 === 0) setFocusZone('sidebar');
          else setTileIdx((i) => i - 1);
        } else if (cmd.type === 'right') {
          soundManager.playRemoteClick();
          if (tileIdx < total - 1) setTileIdx((i) => i + 1);
        } else if (cmd.type === 'up') {
          soundManager.playRemoteClick();
          if (tileIdx >= 3) setTileIdx((i) => i - 3);
        } else if (cmd.type === 'down') {
          soundManager.playRemoteClick();
          if (tileIdx + 3 < total) setTileIdx((i) => i + 3);
        } else if (cmd.type === 'ok') {
          soundManager.playRemoteOk();
          launchApp(ROKU_HOME_TILES[tileIdx].id);
        }
        return;
      }

      // Settings list
      if (focusZone === 'settings' && page === 'settings') {
        const count = 5;
        if (cmd.type === 'left') {
          soundManager.playRemoteClick();
          setFocusZone('sidebar');
        } else if (cmd.type === 'up') {
          soundManager.playRemoteClick();
          setSettingsIdx((i) => (i - 1 + count) % count);
        } else if (cmd.type === 'down') {
          soundManager.playRemoteClick();
          setSettingsIdx((i) => (i + 1) % count);
        } else if (cmd.type === 'ok' || cmd.type === 'right') {
          soundManager.playRemoteOk();
          if (settingsIdx === 0) onCycleZoom();
          else if (settingsIdx === 1) {
            if (hasLed) onCycleLed();
          } else if (settingsIdx === 2) {
            setMuted((m) => !m);
            flashVolumeHud();
          } else if (settingsIdx === 3) {
            setPictureModeIdx((i) => (i + 1) % PICTURE_MODES.length);
          } else if (settingsIdx === 4) {
            setBrightness((b) => (b >= 100 ? 75 : b === 75 ? 55 : 100));
          }
        }
        return;
      }

      // Video results grid (O que assistir / Minha lista / Streaming App Feed)
      if (focusZone === 'results') {
        const list = page === 'my_list' ? myList : videos;
        if (cmd.type === 'left') {
          soundManager.playRemoteClick();
          if (list.length === 0 || gridIdx % 3 === 0) setFocusZone('sidebar');
          else setGridIdx((i) => Math.max(0, i - 1));
        } else if (cmd.type === 'right') {
          soundManager.playRemoteClick();
          if (gridIdx < list.length - 1) setGridIdx((i) => i + 1);
        } else if (cmd.type === 'up') {
          soundManager.playRemoteClick();
          if (gridIdx >= 3) setGridIdx((i) => i - 3);
        } else if (cmd.type === 'down') {
          soundManager.playRemoteClick();
          if (gridIdx + 3 < list.length) setGridIdx((i) => i + 3);
        } else if (cmd.type === 'ok' && list[gridIdx]) {
          startPlaying(list[gridIdx]);
        }
      }
    },
    [
      activeVideoId,
      applyOptionsSelection,
      channelDigits,
      channelList,
      commitChannelDigits,
      currentVideoItem,
      fetchVideos,
      flashBanner,
      flashVolumeHud,
      focusZone,
      gridIdx,
      guideIdx,
      handleKeyboardKey,
      hasLed,
      launchApp,
      liveChIdx,
      myList,
      onAdjustVolume,
      onClearVideo,
      onCloseRemote,
      onCycleLed,
      onCycleZoom,
      onTogglePower,
      openSidebarSection,
      optionsIdx,
      page,
      pictureModeIdx,
      playbackTimeEst,
      prevLiveChIdx,
      prevPage,
      sendYtCommand,
      settingsIdx,
      showGuide,
      showOptions,
      sidebarIdx,
      startPlaying,
      tileIdx,
      tvOn,
      videos,
    ]
  );

  useImperativeHandle(ref, () => ({ handleCommand }), [handleCommand]);

  const activeAppTile = ROKU_HOME_TILES.find((t) => t.id === activeAppId);
  const ledLabel = LED_MODES.find((m) => m.id === ledMode)?.label ?? 'LED';
  const zoomLabel = zoomLevel === 0 ? 'Normal' : zoomLevel === 1 ? 'Médio (1.6x)' : 'Próximo (2.4x)';

  if (!tvOn) {
    return <div className="w-full h-full bg-[#07090e]" />;
  }

  // Visible 9-tile window on Home so it matches Multi · Roku TV cleanly and scrolls on row 4
  const homeScrollRow = tileIdx >= 9 ? 1 : 0;
  const visibleTiles = ROKU_HOME_TILES.slice(homeScrollRow * 3, homeScrollRow * 3 + 9);
  const visibleOffset = homeScrollRow * 3;

  const renderTileVisual = (tile: RokuAppTile) => {
    if (tile.id === 'antenna') {
      return (
        <div className="flex flex-col items-center justify-center gap-1.5 text-white/95">
          <Radio className="w-8 h-8 stroke-[1.75]" />
          <span className="text-[11px] font-medium tracking-tight">{tile.label}</span>
        </div>
      );
    }
    if (tile.id === 'console') {
      return (
        <div className="flex flex-col items-center justify-center gap-1.5 text-white/95">
          <Gamepad2 className="w-8 h-8 stroke-[1.75]" />
          <span className="text-[11px] font-medium tracking-tight">{tile.label}</span>
        </div>
      );
    }
    if (tile.id === 'bluray') {
      return (
        <div className="flex flex-col items-center justify-center gap-1.5 text-white/95">
          <Disc3 className="w-8 h-8 stroke-[1.75]" />
          <span className="text-[11px] font-medium tracking-tight">{tile.label}</span>
        </div>
      );
    }
    if (tile.id === 'netflix') {
      return <span className="text-xl font-black tracking-wider text-[#e50914]">NETFLIX</span>;
    }
    if (tile.id === 'disney') {
      return <span className="text-lg font-extrabold italic tracking-tight text-white">Disney+</span>;
    }
    if (tile.id === 'star') {
      return (
        <span className="text-lg font-black tracking-widest text-white flex items-center">
          ST<Star className="w-4 h-4 mx-0.5 text-rose-400 fill-rose-400" />R+
        </span>
      );
    }
    if (tile.id === 'globoplay') {
      return (
        <span className="text-base font-extrabold leading-none text-white text-center lowercase">
          globo
          <br />
          play
        </span>
      );
    }
    if (tile.id === 'appletv') {
      return <span className="text-2xl font-bold tracking-tight text-white">tv+</span>;
    }
    if (tile.id === 'prime') {
      return (
        <div className="flex flex-col items-center">
          <span className="text-sm font-extrabold tracking-tight text-slate-950">prime video</span>
          <div className="w-12 h-1.5 rounded-full border-b-2 border-slate-950 -mt-0.5" />
        </div>
      );
    }
    if (tile.id === 'youtube') {
      return (
        <div className="flex items-center gap-1.5 text-white font-extrabold text-sm">
          <span className="w-6 h-4 rounded bg-white flex items-center justify-center">
            <Play className="w-3 h-3 text-red-600 fill-red-600" />
          </span>
          <span>YouTube</span>
        </div>
      );
    }
    return <span className="text-sm font-bold text-white">{tile.label}</span>;
  };

  const getTileBg = (tile: RokuAppTile): string => {
    switch (tile.id) {
      case 'antenna':
      case 'console':
      case 'bluray':
        return 'bg-gradient-to-br from-[#2d2140] to-[#1d152c]';
      case 'netflix':
        return 'bg-white';
      case 'disney':
        return 'bg-gradient-to-br from-[#1d4ed8] via-[#172554] to-[#0f172a]';
      case 'star':
        return 'bg-gradient-to-br from-[#4c1d95] via-[#701a75] to-[#1e1b4b]';
      case 'globoplay':
        return 'bg-gradient-to-br from-[#f97316] to-[#dc2626]';
      case 'appletv':
        return 'bg-[#09090b]';
      case 'prime':
        return 'bg-gradient-to-br from-[#38bdf8] to-[#0284c7]';
      case 'youtube':
        return 'bg-gradient-to-br from-[#ef4444] to-[#991b1b]';
      case 'music':
        return 'bg-gradient-to-br from-[#9333ea] to-[#db2777]';
      default:
        return 'bg-gradient-to-br from-[#0284c7] to-[#1e3a8a]';
    }
  };

  const listToDisplay = page === 'my_list' ? myList : videos;

  return (
    <div
      className="relative w-full h-full overflow-hidden text-white select-none"
      style={{
        background: 'radial-gradient(circle at 72% 28%, #341157 0%, #1a092b 48%, #0b0414 100%)',
        filter: `brightness(${brightness}%) ${pictureModeIdx === 1 ? 'saturate(1.22)' : pictureModeIdx === 2 ? 'contrast(1.06) sepia(0.08)' : ''}`,
      }}
    >
      {/* Boot splash */}
      {bootSplash && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-[#2e1065] via-[#4c1d95] to-[#1e1b4b]">
          <div className="text-4xl font-black tracking-tight text-white">
            Multi · <span className="text-purple-200">Roku TV</span>
          </div>
          <div className="mt-3 text-xs tracking-widest uppercase text-purple-200/80">Iniciando sistema...</div>
        </div>
      )}

      {/* Fullscreen YouTube Video Player ON the TV Screen */}
      {activeVideoId && page === 'player' && (
        <div className="absolute inset-0 z-20 bg-black">
          <iframe
            ref={iframeRef}
            key={activeVideoId}
            src={`https://www.youtube-nocookie.com/embed/${activeVideoId}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1&controls=1`}
            title={activeVideoTitle || 'YouTube na TV'}
            className="w-full h-full border-0 block"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            onLoad={() => {
              iframeReadyRef.current = true;
              window.setTimeout(() => {
                iframeRef.current?.contentWindow?.postMessage(
                  JSON.stringify({ event: 'listening' }),
                  'https://www.youtube-nocookie.com'
                );
                const vol = muted ? 0 : Math.max(0, Math.min(100, effectiveAudioVolume));
                sendYtCommand('setVolume', [vol]);
              }, 350);
            }}
          />
          {playbackPaused && (
            <div className="absolute inset-0 pointer-events-none bg-black/35 flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-black/70 border border-white/30 flex items-center justify-center">
                <Pause className="w-8 h-8 text-white" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Antenna Live TV Channel View (pure open-broadcast style, zero YouTube chrome) */}
      {page === 'antenna' && !activeVideoId && (() => {
        const ch = channelList[liveChIdx] ?? channelList[0];
        const showCityPlantao = Boolean(ch.isCityNews && crimeReport?.active);
        if (showCityPlantao && crimeReport) {
          const titleMap: Record<CrimeSceneReport['type'], string> = {
            homicidio: 'HOMICÍDIO',
            tiroteio: 'TROCA DE TIROS',
            trafico: 'APREENSÃO DE DROGAS',
            armas: 'APREENSÃO DE ARMAS',
            assalto: 'ASSALTO FRUSTRADO',
            procurado: 'PROCURADO PELA POLÍCIA',
          };
          const shortTitle =
            crimeReport.phase === 'iml_arriving'
              ? 'IML CHEGA AO LOCAL'
              : crimeReport.phase === 'iml_bagging'
                ? 'IML RECOLHE O CORPO'
                : crimeReport.phase === 'iml_leaving'
                  ? 'IML DEIXA O LOCAL'
                  : titleMap[crimeReport.type] ?? 'PLANTÃO DE POLÍCIA';

          const subLine =
            crimeReport.type === 'procurado'
              ? `Suspeito em fuga${crimeReport.wantedClothes ? ` • ${crimeReport.wantedClothes}` : ''}`
              : crimeReport.phase === 'iml_arriving'
                ? `Equipe do Instituto Médico Legal se aproxima da ${crimeReport.streetName}`
                : crimeReport.phase === 'iml_bagging'
                  ? `Perícia isola a área enquanto corpo é colocado na bolsa preta em ${crimeReport.streetName}`
                  : crimeReport.phase === 'iml_leaving'
                    ? `Viatura do IML deixa a ocorrência na ${crimeReport.streetName}`
                    : crimeReport.wantedClothes
                      ? `Suspeito visto na ${crimeReport.streetName}: ${crimeReport.wantedClothes}`
                      : `Autor desconhecido • Polícia faz ronda na ${crimeReport.streetName}`;

          const isThemePhase = jnAudioPhase === 'theme';
          const jnAudioSrc = isThemePhase
            ? `https://www.youtube-nocookie.com/embed/${JN_THEME_VIDEO_ID}?autoplay=1&enablejsapi=1&controls=0&rel=0&playsinline=1`
            : `https://www.youtube-nocookie.com/embed/${JN_SUSPENSE_VIDEO_ID}?autoplay=1&loop=1&playlist=${JN_SUSPENSE_VIDEO_ID}&enablejsapi=1&controls=0&rel=0&playsinline=1`;
          const jnVolFactor = isThemePhase ? 0.78 : 0.22;

          return (
            <div className="absolute inset-0 z-10 overflow-hidden bg-[#070b14]">
              {/* Hidden JN theme (plays ONCE) -> low-volume looping suspense soundtrack (obeys TV spatial volume/mute) */}
              <iframe
                ref={jnAudioIframeRef}
                key={`jn-audio-${crimeReport.id}-${jnAudioPhase}`}
                src={jnAudioSrc}
                title="JN Audio"
                className="pointer-events-none absolute w-px h-px opacity-0 -left-10 -top-10 border-0"
                allow="autoplay; encrypted-media"
                referrerPolicy="strict-origin-when-cross-origin"
                onLoad={() => {
                  jnAudioReadyRef.current = true;
                  window.setTimeout(() => {
                    const win = jnAudioIframeRef.current?.contentWindow;
                    if (!win) return;
                    const vol = muted ? 0 : Math.max(0, Math.min(100, Math.round(effectiveAudioVolume * jnVolFactor)));
                    try {
                      win.postMessage(JSON.stringify({ event: 'listening', id: 'jn-audio' }), 'https://www.youtube-nocookie.com');
                      win.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }), 'https://www.youtube-nocookie.com');
                      win.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onError'] }), 'https://www.youtube-nocookie.com');
                      if (vol === 0) {
                        win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [0] }), 'https://www.youtube-nocookie.com');
                      } else {
                        win.postMessage(JSON.stringify({ event: 'command', func: 'unMute', args: [] }), 'https://www.youtube-nocookie.com');
                        win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [vol] }), 'https://www.youtube-nocookie.com');
                      }
                    } catch {
                      // ignore
                    }
                  }, 350);
                }}
              />

              {/* Fallback snapshot underneath while live 3D camera warms up (or for wanted alerts) */}
              {crimeReport.snapshotUrl && (
                <img
                  src={crimeReport.snapshotUrl}
                  alt={shortTitle}
                  className="absolute inset-0 w-full h-full object-cover bg-[#070b14]"
                />
              )}

              {/* True live real-time 3D ENG camera feed (transparent until a valid varied 3D frame arrives) */}
              {crimeReport.type !== 'procurado' && (
                <canvas
                  key={`live-feed-${crimeReport.id}`}
                  ref={liveFeedCanvasRef}
                  width={320}
                  height={180}
                  className="absolute inset-0 w-full h-full object-cover bg-transparent"
                />
              )}

              {/* Subtle top-left corner broadcast tag matching classic Brazilian TV GC */}
              <div className="pointer-events-none absolute top-3 left-4 text-[13px] font-black tracking-tight text-white/95 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                #JN14
              </div>

              {/* Minimalist Jornal Nacional-style lower-third GC (no victim names, no clutter!) */}
              <div className="pointer-events-none absolute bottom-3 left-3 right-4 flex items-stretch shadow-[0_6px_18px_rgba(0,0,0,0.55)]">
                {/* Left stacked logo + orange clock bar */}
                <div className="w-[74px] sm:w-[82px] shrink-0 flex flex-col">
                  <div className="flex-1 bg-white flex items-center justify-center px-1.5 py-1">
                    <span className="text-[19px] font-black leading-none tracking-tighter text-[#0052a5]">
                      JN<span className="text-[#f59e0b]">.</span>
                    </span>
                  </div>
                  <div className="bg-[#f59e0b] text-white text-[10px] font-black leading-none py-1 text-center tracking-wide">
                    {crimeReport.timeLabel || clock}
                  </div>
                </div>

                {/* Right stacked dark navy headline bar + crisp white subline bar */}
                <div className="flex-1 min-w-0 flex flex-col justify-end">
                  <div className="self-start max-w-full bg-[#0b1526]/95 px-3 py-1.5">
                    <div className="text-base sm:text-xl font-black uppercase tracking-tight text-white leading-none truncate">
                      {shortTitle}
                    </div>
                  </div>
                  <div className="w-full bg-white/95 px-3 py-1">
                    <div className="text-[10px] sm:text-[11px] font-bold text-[#0f172a] leading-tight truncate">
                      {subLine}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // Canal 14 Real YouTube Video Commercials Break (continuous real Brazilian TV ads!)
        if (ch.isCityNews && canal14IdleMode === 'ads') {
          const currentAd = adQueue.length > 0 ? adQueue[adIdx % adQueue.length] : null;
          if (currentAd) {
            return (
              <div
                className="absolute inset-0 z-10 overflow-hidden bg-black"
                onClick={() => {
                  setAdOsd(true);
                  if (adOsdTimerRef.current) window.clearTimeout(adOsdTimerRef.current);
                  adOsdTimerRef.current = window.setTimeout(() => setAdOsd(false), 3800);
                }}
              >
                <div className="pointer-events-none absolute inset-0 overflow-hidden bg-black">
                  <iframe
                    ref={adIframeRef}
                    key={`ad-${currentAd.id}`}
                    src={`https://www.youtube-nocookie.com/embed/${currentAd.id}?autoplay=1&enablejsapi=1&controls=0&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&cc_load_policy=0`}
                    title="Comercial Canal 14"
                    className="w-full h-full border-0 block scale-[1.06] origin-center"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    referrerPolicy="strict-origin-when-cross-origin"
                    sandbox="allow-scripts allow-same-origin allow-presentation"
                    onLoad={() => {
                      adIframeReadyRef.current = true;
                      window.setTimeout(() => {
                        const win = adIframeRef.current?.contentWindow;
                        if (!win) return;
                        const vol = muted ? 0 : Math.max(0, Math.min(100, effectiveAudioVolume));
                        try {
                          win.postMessage(JSON.stringify({ event: 'listening', id: 'c14-ad' }), 'https://www.youtube-nocookie.com');
                          win.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }), 'https://www.youtube-nocookie.com');
                          win.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onError'] }), 'https://www.youtube-nocookie.com');
                          if (vol === 0) {
                            win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [0] }), 'https://www.youtube-nocookie.com');
                          } else {
                            win.postMessage(JSON.stringify({ event: 'command', func: 'unMute', args: [] }), 'https://www.youtube-nocookie.com');
                            win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [vol] }), 'https://www.youtube-nocookie.com');
                          }
                        } catch {
                          // ignore
                        }
                      }, 350);
                    }}
                  />
                </div>

                {/* Minimal corner broadcast tag + quick controls */}
                <div
                  className={`absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 transition-opacity duration-500 ${
                    adOsd ? 'opacity-100' : 'opacity-40'
                  }`}
                >
                  <div className="pointer-events-none flex items-center gap-2 rounded bg-black/65 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white">
                    <span className="rounded bg-[#0052a5] px-1.5 py-0.5 text-[9px]">JN14</span>
                    <span>Comercial</span>
                  </div>
                  <div className={`flex items-center gap-1.5 ${adOsd ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        adIframeReadyRef.current = false;
                        setAdIdx((i) => (i + 1) % Math.max(1, adQueue.length));
                      }}
                      className="cursor-pointer rounded bg-black/75 hover:bg-black/95 border border-white/20 px-2.5 py-1 text-[10px] font-bold text-white"
                    >
                      Próximo
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCanal14IdleMode('tvbrasil');
                      }}
                      className="cursor-pointer rounded bg-[#0052a5]/90 hover:bg-[#0052a5] px-2.5 py-1 text-[10px] font-bold text-white"
                    >
                      TV Aberta
                    </button>
                  </div>
                </div>
              </div>
            );
          }

          // Clean dark broadcast slate while real YouTube video commercials load
          return (
            <div className="absolute inset-0 z-10 flex flex-col justify-between overflow-hidden bg-[#070b14] text-white">
              <div className="flex items-center justify-between px-4 py-2 bg-black/50 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#0052a5] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
                    CANAL 14 HD
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-white/75">
                    Intervalo Comercial
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void fetchMoreRealAds();
                    }}
                    className="cursor-pointer rounded bg-white/10 hover:bg-white/20 px-2 py-0.5 text-[9px] font-bold"
                  >
                    Tentar agora
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCanal14IdleMode('tvbrasil');
                    }}
                    className="cursor-pointer rounded bg-[#0052a5] hover:bg-blue-600 px-2 py-0.5 text-[9px] font-bold"
                  >
                    TV Aberta
                  </button>
                </div>
              </div>
              <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
                <div className="flex items-center gap-2 text-2xl font-black tracking-tighter text-white">
                  <span className="text-[#3b82f6]">JN</span>
                  <span className="text-[#f59e0b]">.</span>
                  <span className="text-white/90 text-xl font-extrabold">14</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-white/70">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#3b82f6]" />
                  <span>Buscando comercial em vídeo...</span>
                </div>
              </div>
              <div className="bg-black/60 px-4 py-1.5 flex items-center justify-between text-[9px] text-white/60 shrink-0 border-t border-white/10">
                <span>CANAL 14 • Programação comercial</span>
                <span className="font-bold text-[#f59e0b]">{clock}</span>
              </div>
            </div>
          );
        }

        if (ch.liveQuery) {
          const stream = liveStreams[ch.num];
          const isLoading = (liveLoadingCh === ch.num || scanningChannels) && !stream;
          const errMsg = liveErrorCh[ch.num];

          return (
            <div
              className="absolute inset-0 z-10 flex flex-col justify-between overflow-hidden bg-black"
              onClick={() => {
                triggerChannelOsd();
                if (stream) {
                  const vol = muted ? 0 : Math.max(0, Math.min(100, effectiveAudioVolume));
                  sendLiveYtCommand('playVideo');
                  if (vol > 0) {
                    sendLiveYtCommand('unMute');
                    sendLiveYtCommand('setVolume', [vol]);
                  }
                }
              }}
              style={
                !stream
                  ? { background: `linear-gradient(135deg, ${ch.color} 0%, #0f172a 72%)` }
                  : undefined
              }
            >
              {/* Overscanned frameless broadcast view — hides player chrome completely */}
              {stream && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden bg-black">
                  <iframe
                    ref={liveIframeRef}
                    key={`live-${ch.num}-${stream.id}`}
                    src={`https://www.youtube-nocookie.com/embed/${stream.id}?autoplay=1&enablejsapi=1&controls=0&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&cc_load_policy=0`}
                    title={`CH ${ch.num} • ${ch.name}`}
                    className="w-full h-full border-0 block scale-[1.06] origin-center"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    referrerPolicy="strict-origin-when-cross-origin"
                    sandbox="allow-scripts allow-same-origin allow-presentation"
                    onLoad={() => {
                      liveIframeReadyRef.current = true;
                      window.setTimeout(() => {
                        liveIframeRef.current?.contentWindow?.postMessage(
                          JSON.stringify({ event: 'listening' }),
                          'https://www.youtube-nocookie.com'
                        );
                        const vol = muted ? 0 : Math.max(0, Math.min(100, effectiveAudioVolume));
                        if (vol === 0) sendLiveYtCommand('setVolume', [0]);
                        else {
                          sendLiveYtCommand('unMute');
                          sendLiveYtCommand('setVolume', [vol]);
                        }
                      }, 360);
                    }}
                  />
                </div>
              )}

              {/* Classic open-TV corner channel bug (minimal when OSD fades) */}
              <div className="pointer-events-none absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
                <div
                  className={`flex items-center gap-2 rounded-md border border-white/15 px-2.5 py-1 shadow transition-opacity duration-500 ${
                    channelOsd ? 'bg-black/75 opacity-100' : 'bg-black/40 opacity-65'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-[11px] font-black tracking-wide">
                    {ch.num}.1 HD
                  </span>
                  {channelOsd && (
                    <span className="text-[11px] font-bold text-white/95">
                      • {ch.isCityNews ? 'Canal 14 • TV Brasil' : ch.name}
                    </span>
                  )}
                  {channelOsd && (
                    <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-black uppercase">
                      {stream?.isLive ? 'AO VIVO' : 'DIGITAL'}
                    </span>
                  )}
                </div>

                <div
                  className={`flex items-center gap-2 transition-opacity duration-500 ${
                    channelOsd ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 bg-black/70 border border-white/15 px-2 py-1 rounded-md">
                    {ch.isCityNews ? 'Sinal Aberto' : ch.category || 'TV Aberta'}
                  </span>
                  {ch.isCityNews && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCanal14IdleMode('ads');
                      }}
                      className="pointer-events-auto cursor-pointer text-[10px] font-bold bg-amber-500 text-slate-950 px-2 py-1 rounded-md hover:bg-amber-400"
                    >
                      Propagandas
                    </button>
                  )}
                  <span className="text-[11px] font-semibold text-white/95 bg-black/70 border border-white/15 px-2.5 py-1 rounded-md">
                    {clock}
                  </span>
                </div>
              </div>

              {/* Tuning / no-signal state before broadcast locks in */}
              {!stream && (
                <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
                  <div className="text-5xl font-black tracking-tight drop-shadow">{ch.num}.1 HD</div>
                  <div className="text-2xl font-bold mt-1">
                    {ch.isCityNews ? 'Canal 14 • Sinal Aberto' : ch.name}
                  </div>
                  <div className="text-xs text-white/85 mt-1">{ch.show}</div>
                  {isLoading ? (
                    <div className="mt-4 flex items-center gap-2 bg-black/45 px-3.5 py-2 rounded-full text-xs">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sintonizando sinal digital aberto...</span>
                    </div>
                  ) : errMsg ? (
                    <div className="mt-4 flex flex-col items-center gap-2">
                      <div className="text-xs text-amber-200 bg-black/45 px-3 py-1.5 rounded-lg">
                        {errMsg}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void resolveLiveChannel(ch, true);
                        }}
                        className="cursor-pointer rounded-lg bg-white text-slate-950 px-3.5 py-1.5 text-xs font-bold hover:bg-slate-200"
                      >
                        Buscar sinal novamente
                      </button>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Classic fading broadcast lower-third bar when zapping channels */}
              {stream && (
                <div
                  className={`pointer-events-none absolute bottom-3 left-3 right-3 rounded-lg border border-white/15 bg-gradient-to-r from-black/85 via-black/75 to-black/60 px-3.5 py-2 backdrop-blur-sm transition-opacity duration-500 ${
                    channelOsd ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: ch.color }}
                        />
                        <span className="text-xs font-black tracking-wide truncate">
                          CH {ch.num} • {ch.isCityNews ? 'Canal 14 • TV Brasil Aberta' : ch.name}
                        </span>
                        {stream.viewers && (
                          <span className="text-[10px] text-white/65 shrink-0">
                            • {stream.viewers}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-white/85 truncate mt-0.5">
                        {stream.title}
                      </div>
                    </div>
                    <div className="shrink-0 text-right text-[10px] text-white/70 leading-tight">
                      <div>▲▼ Canal</div>
                      <div>OK Guia ({channelList.length})</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        }

        return (
          <div
            className="absolute inset-0 z-10 flex flex-col justify-between p-5"
            style={{
              background: `linear-gradient(135deg, ${ch.color} 0%, #0f172a 72%)`,
            }}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 bg-black/55 px-3 py-1.5 rounded-lg">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                <span className="text-xs font-bold tracking-wider uppercase">TV ABERTA DIGITAL</span>
              </div>
              <div className="text-sm font-semibold text-white/90 bg-black/45 px-3 py-1 rounded-lg">
                {clock}
              </div>
            </div>
            <div className="text-center">
              <div className="text-5xl font-black tracking-tight drop-shadow">CH {ch.num}</div>
              <div className="text-2xl font-bold mt-1">{ch.name}</div>
              <div className="text-sm text-white/85 mt-1">{ch.show}</div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-white/75 bg-black/45 px-3 py-1.5 rounded-lg">
              <span>▲▼ Mudar Canal • OK Guia de Canais ({channelList.length})</span>
              <span>HOME Menu</span>
            </div>
          </div>
        );
      })()}

      {/* HDMI Console View */}
      {page === 'console' && !activeVideoId && (
        <div className="absolute inset-0 z-10 bg-gradient-to-br from-[#0c4a6e] via-[#1e3a8a] to-[#0f172a] flex flex-col items-center justify-center p-6 text-center">
          <Gamepad2 className="w-16 h-16 text-sky-300 mb-3" />
          <div className="text-2xl font-black">Console de Jogos • HDMI 1</div>
          <div className="text-xs text-sky-200 mt-1">1080p 60Hz • Modo Jogo Ativo</div>
          <div className="mt-5 text-[11px] text-white/70 bg-black/35 px-3 py-1.5 rounded-lg">
            Pressione HOME ou VOLTAR no controle para sair
          </div>
        </div>
      )}

      {/* HDMI Blu-ray View */}
      {page === 'bluray' && !activeVideoId && (
        <div className="absolute inset-0 z-10 bg-gradient-to-br from-[#312e81] via-[#1e1b4b] to-[#09090b] flex flex-col items-center justify-center p-6 text-center">
          <Disc3 className="w-16 h-16 text-purple-300 animate-spin mb-3" style={{ animationDuration: '6s' }} />
          <div className="text-2xl font-black">Blu-ray Player • HDMI 2</div>
          <div className="text-xs text-purple-200 mt-1">Insira um disco ou abra o YouTube / Netflix</div>
          <div className="mt-5 text-[11px] text-white/70 bg-black/35 px-3 py-1.5 rounded-lg">
            Pressione HOME no controle para voltar à Tela inicial
          </div>
        </div>
      )}

      {/* Authentic Gray YouTube TV Interface ON the TV Screen */}
      {page === 'youtube_app' && !activeVideoId && (
        <div className="absolute inset-0 z-10">
          <YouTubeTvScreen
            ref={ytAppRef}
            myList={myList}
            startInSearch={ytStartInSearch}
            onPlayVideo={(vid) => {
              setPrevPage('youtube_app');
              setCurrentVideoItem(vid);
              setPlaybackPaused(false);
              setPlaybackTimeEst(0);
              setPage('player');
              onPlayVideo(vid.id, vid.title);
            }}
            onExitToRoku={() => {
              setPage('home');
              setFocusZone('grid');
            }}
            onSearchActiveChange={setYtSearchActive}
          />
        </div>
      )}

      {/* Main Roku TV OS Shell (Home, Search Keyboard, Apps, Settings) */}
      {page !== 'player' && page !== 'antenna' && page !== 'console' && page !== 'bluray' && page !== 'youtube_app' && (
        <div className="w-full h-full flex flex-col px-6 py-4">
          {/* Header: Multi · Roku TV + Clock */}
          <div className="flex items-center justify-between mb-3 shrink-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[19px] font-semibold tracking-tight text-white">Multi</span>
              <span className="text-purple-300 text-sm">·</span>
              <span className="text-[19px] font-extrabold tracking-tight text-white">Roku TV</span>
            </div>
            <div className="flex items-center gap-3">
              {audioOccluded && (
                <span className="text-[10px] text-purple-200/75 bg-white/10 px-2 py-0.5 rounded">
                  Atrás da parede
                </span>
              )}
              <span className="text-[14px] font-semibold text-white/90">{clock}</span>
            </div>
          </div>

          <div className="flex-1 flex gap-5 min-h-0">
            {/* Left Sidebar Menu (exact match to Roku screenshot!) */}
            <div className="w-[152px] shrink-0 flex flex-col gap-1 pt-2">
              {ROKU_SIDEBAR_ITEMS.map((item, idx) => {
                const isSelected = sidebarIdx === idx;
                const isFocused = focusZone === 'sidebar' && isSelected;
                const isCurrentPage = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSidebarIdx(idx);
                      openSidebarSection(item.id);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-[4px] text-[13px] transition-all cursor-pointer truncate ${
                      isFocused
                        ? 'bg-white text-[#140721] font-bold shadow-[0_0_0_2px_rgba(255,255,255,0.45)]'
                        : isCurrentPage
                          ? 'bg-white/18 text-white font-semibold'
                          : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}

              {/* Small subtle hint for remote */}
              <div className="mt-auto text-[9px] text-purple-200/65 leading-tight pb-1">
                Use o controle roxo
                <br />
                ▲ ▼ ◄ ► • OK • *
              </div>
            </div>

            {/* Right Main Panel */}
            <div className="flex-1 min-w-0 flex flex-col min-h-0">
              {/* HOME & CHANNELS 3x3 TILE GRID */}
              {(page === 'home' || page === 'channels') && (
                <div className="flex-1 flex flex-col min-h-0">
                  <div className="grid grid-cols-3 grid-rows-3 gap-2.5 flex-1 min-h-0">
                    {visibleTiles.map((tile, localIdx) => {
                      const absIdx = visibleOffset + localIdx;
                      const focused = focusZone === 'grid' && tileIdx === absIdx;
                      return (
                        <button
                          key={tile.id}
                          type="button"
                          onClick={() => {
                            setTileIdx(absIdx);
                            launchApp(tile.id);
                          }}
                          className={`relative rounded-[4px] flex items-center justify-center overflow-hidden transition-transform cursor-pointer ${getTileBg(
                            tile
                          )} ${
                            focused
                              ? 'scale-[1.04] z-10 ring-[3px] ring-white shadow-xl'
                              : 'opacity-95 hover:opacity-100'
                          }`}
                        >
                          {renderTileVisual(tile)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-[10px] text-purple-200/75">
                    <span>{ROKU_HOME_TILES[tileIdx]?.label}</span>
                    <span>
                      {tileIdx + 1} / {ROKU_HOME_TILES.length} (▼ YouTube, Música, Notícias)
                    </span>
                  </div>
                </div>
              )}

              {/* SEARCH PAGE: ON-SCREEN TV KEYBOARD + LIVE YOUTUBE RESULTS */}
              {page === 'search' && (
                <div className="flex-1 flex gap-3 min-h-0">
                  {/* Left: Input Box + Realistic Symmetric 7-col On-Screen Keyboard */}
                  <div className="w-[244px] shrink-0 flex flex-col gap-2">
                    <div className="flex items-center gap-1.5 bg-white/12 border border-white/25 rounded px-2.5 py-1.5">
                      <Search className="w-3.5 h-3.5 text-purple-200 shrink-0" />
                      <span className="text-[12px] text-white truncate flex-1 font-medium">
                        {searchQuery || <span className="text-white/45">Pesquisar no YouTube</span>}
                      </span>
                      <span className="w-0.5 h-3.5 bg-white animate-pulse shrink-0" />
                    </div>

                    <div className="flex flex-col gap-1">
                      {ROKU_KEYBOARD_ROWS.map((row, rIdx) => (
                        <div key={rIdx} className="grid grid-cols-7 gap-1">
                          {row.map((ch, cIdx) => {
                            const focused = focusZone === 'keyboard' && kbRow === rIdx && kbCol === cIdx;
                            const isAction = ch.length > 1;
                            const label =
                              ch === 'ESPACO' ? '␣' : ch === 'APAGAR' ? '⌫' : ch === 'LIMPAR' ? 'CLR' : ch === 'BUSCAR' ? 'OK' : ch;
                            return (
                              <button
                                key={ch}
                                type="button"
                                onClick={() => {
                                  kbRowRef.current = rIdx;
                                  kbColRef.current = cIdx;
                                  focusZoneRef.current = 'keyboard';
                                  setKbRow(rIdx);
                                  setKbCol(cIdx);
                                  setFocusZone('keyboard');
                                  handleKeyboardKey(ch);
                                }}
                                className={`h-[29px] rounded-[4px] font-semibold flex items-center justify-center cursor-pointer ${
                                  focused
                                    ? 'bg-white text-[#140721] font-bold scale-105 shadow z-10'
                                    : ch === 'BUSCAR'
                                      ? 'bg-purple-600 text-white'
                                      : isAction
                                        ? 'bg-white/20 text-white'
                                        : 'bg-white/12 text-white hover:bg-white/25'
                                } ${isAction ? 'text-[9px]' : 'text-[12px] uppercase'}`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>

                    <div className="text-[9px] text-purple-200/70 leading-tight mt-auto">
                      Use o D-pad + OK ou digite direto no teclado do PC
                    </div>
                  </div>

                  {/* Right: Live YouTube Search Results */}
                  <div className="flex-1 min-w-0 flex flex-col min-h-0">
                    <div className="text-[11px] font-semibold text-purple-200 mb-1.5 truncate">
                      {loadingVideos
                        ? 'Buscando no YouTube...'
                        : lastFetchedQueryRef.current
                          ? `Resultados: "${lastFetchedQueryRef.current}"`
                          : 'Destaques'}
                    </div>
                    {loadingVideos ? (
                      <div className="flex-1 flex items-center justify-center">
                        <Loader2 className="w-6 h-6 animate-spin text-purple-300" />
                      </div>
                    ) : videoError ? (
                      <div className="flex-1 flex items-center justify-center text-[11px] text-white/75 text-center px-2">
                        {videoError}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5 overflow-hidden">
                        {videos.slice(0, 6).map((vid, idx) => {
                          const focused = focusZone === 'results' && gridIdx === idx;
                          return (
                            <button
                              key={vid.id}
                              type="button"
                              onClick={() => startPlaying(vid)}
                              className={`flex flex-col rounded overflow-hidden bg-black/45 text-left cursor-pointer ${
                                focused ? 'ring-2 ring-white scale-[1.03] z-10' : 'opacity-90'
                              }`}
                            >
                              <img
                                src={vid.thumbnail}
                                alt={vid.title}
                                className="w-full h-[46px] object-cover"
                              />
                              <div className="p-1 text-[9px] font-semibold leading-tight line-clamp-2 text-white">
                                {vid.title}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* WHAT TO WATCH / MY LIST / APP FEED */}
              {(page === 'what_to_watch' || page === 'my_list' || page === 'app_feed') && (
                <div className="flex-1 flex flex-col min-h-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-sm font-bold text-white">
                      {page === 'what_to_watch'
                        ? 'O que assistir hoje'
                        : page === 'my_list'
                          ? 'Minha lista'
                          : activeAppTile?.label || 'Streaming'}
                    </div>
                    <div className="text-[10px] text-purple-200/80">OK Assistir • * Opções</div>
                  </div>

                  {loadingVideos ? (
                    <div className="flex-1 flex items-center justify-center gap-2 text-xs text-purple-200">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Carregando conteúdo...</span>
                    </div>
                  ) : listToDisplay.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-xs text-white/70 text-center px-6">
                      {page === 'my_list'
                        ? 'Sua lista está vazia. Pressione * em um vídeo para adicionar!'
                        : videoError || 'Nenhum vídeo encontrado.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 flex-1 min-h-0 overflow-hidden">
                      {listToDisplay.slice(0, 6).map((vid, idx) => {
                        const focused = focusZone === 'results' && gridIdx === idx;
                        return (
                          <button
                            key={vid.id}
                            type="button"
                            onClick={() => startPlaying(vid)}
                            className={`flex flex-col rounded overflow-hidden bg-black/50 text-left cursor-pointer ${
                              focused ? 'ring-[2.5px] ring-white scale-[1.03] z-10' : 'opacity-90'
                            }`}
                          >
                            <div className="relative h-[68px] bg-black overflow-hidden">
                              <img
                                src={vid.thumbnail}
                                alt={vid.title}
                                className="w-full h-full object-cover"
                              />
                              {vid.duration && (
                                <span className="absolute bottom-1 right-1 bg-black/85 text-[8px] font-bold px-1 rounded">
                                  {vid.duration}
                                </span>
                              )}
                            </div>
                            <div className="p-1.5 flex-1">
                              <div className="text-[10px] font-semibold leading-tight line-clamp-2">
                                {vid.title}
                              </div>
                              <div className="text-[8px] text-purple-200/70 truncate mt-0.5">
                                {vid.channel}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* SETTINGS */}
              {page === 'settings' && (
                <div className="flex-1 flex flex-col gap-1.5 pt-1">
                  <div className="text-sm font-bold mb-1">Configurações da Multi · Roku TV</div>
                  {[
                    { label: 'Zoom da Tela', value: zoomLabel },
                    { label: 'Luz LED do Painel', value: hasLed ? ledLabel : 'Não disponível' },
                    { label: 'Som da TV', value: muted ? 'Mudo' : `Volume ${tvVolume}%` },
                    { label: 'Modo de Imagem', value: PICTURE_MODES[pictureModeIdx] },
                    { label: 'Brilho', value: `${brightness}%` },
                  ].map((row, idx) => {
                    const focused = focusZone === 'settings' && settingsIdx === idx;
                    return (
                      <button
                        key={row.label}
                        type="button"
                        onClick={() => {
                          setSettingsIdx(idx);
                          applyOptionsSelection(idx);
                        }}
                        className={`flex items-center justify-between px-3 py-2 rounded text-xs cursor-pointer ${
                          focused ? 'bg-white text-[#140721] font-bold' : 'bg-white/10 text-white'
                        }`}
                      >
                        <span>{row.label}</span>
                        <span className={focused ? 'text-purple-700' : 'text-purple-200'}>{row.value}</span>
                      </button>
                    );
                  })}
                  <div className="mt-auto text-[10px] text-purple-200/75">
                    Áudio espacial ativo • Volume atual na distância: {muted ? 0 : effectiveAudioVolume}%
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Channel Number Input Overlay */}
      {channelDigits && (
        <div className="absolute top-4 right-5 z-40 bg-black/85 border border-white/25 rounded-lg px-4 py-2 text-3xl font-black tracking-widest">
          {channelDigits}
        </div>
      )}

      {/* Live TV GUIDE Overlay */}
      {showGuide && (
        <div className="absolute inset-0 z-40 bg-[#0d0516]/95 p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold">Guia Digital • TV Aberta HD</span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                {channelList.length} canais
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void scanOpenTvChannels(true)}
                disabled={scanningChannels}
                className="cursor-pointer rounded bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[10px] font-bold text-white flex items-center gap-1 disabled:opacity-60"
              >
                {scanningChannels ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RotateCcw className="w-3 h-3" />
                )}
                <span>{scanningChannels ? 'Sintonizando...' : 'Buscar canais ao vivo'}</span>
              </button>
              <span className="hidden sm:inline text-[10px] text-purple-200">OK Assistir • VOLTAR Sair</span>
            </div>
          </div>
          <div className="flex-1 flex flex-col gap-1 overflow-y-auto pr-1">
            {channelList.map((ch, idx) => {
              const focused = guideIdx === idx;
              const info = liveStreams[ch.num];
              return (
                <button
                  key={ch.num}
                  type="button"
                  onClick={() => {
                    setPrevLiveChIdx(liveChIdx);
                    setLiveChIdx(idx);
                    setShowGuide(false);
                    onClearVideo();
                    setPage('antenna');
                  }}
                  className={`flex items-center justify-between gap-3 px-3 py-1.5 rounded text-xs cursor-pointer shrink-0 ${
                    focused ? 'bg-white text-[#140721] font-bold' : 'bg-white/8 text-white/90 hover:bg-white/15'
                  }`}
                >
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono w-7 text-center font-black">{ch.num}.1</span>
                    <span className="font-semibold">{ch.name}</span>
                    {info?.isLive && !ch.isCityNews && (
                      <span className="rounded bg-red-600 px-1 py-0.5 text-[8px] font-black uppercase text-white">
                        AO VIVO
                      </span>
                    )}
                    {ch.isCityNews && crimeReport?.active && (
                      <span className="rounded bg-red-600 px-1 py-0.5 text-[8px] font-black uppercase text-white animate-pulse">
                        PLANTÃO
                      </span>
                    )}
                  </div>
                  <span
                    className={`truncate text-[11px] ${
                      focused ? 'text-purple-700' : 'text-purple-200/80'
                    }`}
                  >
                    {ch.isCityNews
                      ? crimeReport?.active
                        ? `Plantão na ${crimeReport.streetName}`
                        : info?.title || 'Sinal aberto digital • TV Brasil'
                      : info?.title || ch.show}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Roku Options (*) Overlay */}
      {showOptions && (
        <div className="absolute top-0 right-0 bottom-0 w-[230px] z-40 bg-[#140721]/95 border-l border-white/20 p-4 flex flex-col gap-1.5 shadow-2xl">
          <div className="text-sm font-extrabold mb-1">Opções (*)</div>
          {[
            { label: `Zoom: ${zoomLabel}` },
            { label: hasLed ? `LED: ${ledLabel}` : `Imagem: ${PICTURE_MODES[pictureModeIdx]}` },
            { label: muted ? 'Ativar som' : 'Silenciar (Mudo)' },
            { label: `Imagem: ${PICTURE_MODES[pictureModeIdx]}` },
            { label: `Brilho: ${brightness}%` },
            ...(currentVideoItem || activeVideoId
              ? [
                  {
                    label: myList.some((v) => v.id === (currentVideoItem?.id ?? activeVideoId))
                      ? 'Remover de Minha lista'
                      : 'Salvar em Minha lista',
                  },
                ]
              : []),
          ].map((opt, idx) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => applyOptionsSelection(idx)}
              className={`text-left px-3 py-2 rounded text-xs cursor-pointer ${
                optionsIdx === idx ? 'bg-white text-[#140721] font-bold' : 'bg-white/10 text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Player Status Banner (Play/Pause/Seek/Channel) */}
      {playerBanner && (
        <div className="absolute top-4 left-5 z-40 bg-black/82 border border-white/20 rounded-lg px-3 py-1.5 text-xs font-bold flex items-center gap-1.5">
          <RotateCcw className="w-3.5 h-3.5 text-purple-300 hidden" />
          <span>{playerBanner}</span>
        </div>
      )}

      {/* Realistic Volume HUD Bar */}
      {showVolHud && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 bg-black/85 border border-white/20 rounded-full px-4 py-1.5 flex items-center gap-2.5 shadow-xl">
          {muted || tvVolume === 0 ? (
            <VolumeX className="w-4 h-4 text-rose-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-purple-300" />
          )}
          <div className="w-32 h-2 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-purple-400 transition-all"
              style={{ width: `${muted ? 0 : tvVolume}%` }}
            />
          </div>
          <span className="text-xs font-bold w-8 text-right">{muted ? 'Mudo' : `${tvVolume}`}</span>
        </div>
      )}
    </div>
  );
});
