import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Calculator,
  Camera,
  ChevronUp,
  Code2,
  Cpu,
  ExternalLink,
  FileText,
  Folder,
  Gamepad2,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Maximize2,
  MessageSquare,
  Minus,
  Monitor,
  Play,
  Power,
  RotateCw,
  Search,
  Settings,
  Shield,
  Terminal,
  Trash2,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import win10WallpaperUrl from '../assets/images/win10_cyan_wallpaper_1797645767890.jpg';
import { RokuVideoItem } from '../game/rokuTypes';
import { soundManager } from '../game/sound';

export type PcAppId =
  | 'kalidade'
  | 'browser'
  | 'youtube'
  | 'explorer'
  | 'notepad'
  | 'calc'
  | 'specs'
  | 'cmd';

type BrowserMode = 'direct' | 'kalidade_proxy' | 'local_proxy';

const KALIDADE_URL = 'https://kalidade.vercel.app';
const KALIDADE_PROXY = 'https://api-kalidade.vercel.app/api/proxy.js?url=';
const PC_NOTES_KEY = 'blococraft_pc_notepad_v1';
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const DESKTOP_W = 1280;
const DESKTOP_H = 720;

const BOOKMARKS = [
  { label: 'Kalidade', url: 'https://kalidade.vercel.app', mode: 'direct' as BrowserMode },
  { label: 'Google', url: 'https://www.google.com', mode: 'kalidade_proxy' as BrowserMode },
  { label: 'Instagram', url: 'https://www.instagram.com', mode: 'kalidade_proxy' as BrowserMode },
  { label: 'Wikipedia', url: 'https://pt.wikipedia.org', mode: 'direct' as BrowserMode },
  { label: 'GitHub', url: 'https://github.com', mode: 'kalidade_proxy' as BrowserMode },
  { label: 'G1', url: 'https://g1.globo.com', mode: 'kalidade_proxy' as BrowserMode },
];

function normalizeUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const looksUrl = /^https?:\/\//i.test(s) || (!s.includes(' ') && s.includes('.'));
  const candidate = looksUrl
    ? /^https?:\/\//i.test(s)
      ? s
      : `https://${s}`
    : `https://www.google.com/search?q=${encodeURIComponent(s)}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/** Authentic tilted Windows 10 4-pane logo */
function Win10Logo({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 88" fill="currentColor" className={className} aria-label="Windows 10">
      <polygon points="0,12 36,7 36,42 0,42" />
      <polygon points="41,6 88,0 88,42 41,42" />
      <polygon points="0,47 36,47 36,81 0,76" />
      <polygon points="41,47 88,47 88,88 41,82" />
    </svg>
  );
}

/** Classic Windows 10 crisp white arrow cursor */
function Win10CursorArrow({ x, y, clicking }: { x: number; y: number; clicking: boolean }) {
  return (
    <div
      className="pointer-events-none absolute z-[90]"
      style={{
        left: `${x}px`,
        top: `${y}px`,
        transform: clicking ? 'scale(0.88)' : 'scale(1)',
        transformOrigin: 'top left',
      }}
    >
      <svg
        width="24"
        height="30"
        viewBox="0 0 24 30"
        fill="none"
        className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]"
      >
        <path
          d="M2 2L2 23.5L7.4 18.4L11.2 26.8L14.6 25.3L10.8 16.9L18.2 16.7L2 2Z"
          fill="#FFFFFF"
          stroke="#0A0A0A"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/** Classic tiny white bottom-left Windows shortcut arrow overlay */
function ShortcutBadge() {
  return (
    <span className="pointer-events-none absolute bottom-0 left-0 w-3.5 h-3.5 rounded-[2px] bg-white border border-slate-400 flex items-center justify-center shadow-sm">
      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-[#0078d4]" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M2 9.5C2 6.5 4.2 4.5 7.5 4.5H9.5" />
        <path d="M7.2 2.2L9.8 4.5L7.2 6.8" />
      </svg>
    </span>
  );
}

/** Authentic spinning 5-dot Windows 10 boot ring */
function Win10BootSpinner() {
  return (
    <div className="relative w-10 h-10">
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="absolute inset-0 animate-spin"
          style={{
            animationDuration: '2.2s',
            animationDelay: `${i * 0.16}s`,
            animationTimingFunction: 'cubic-bezier(0.35, 0.05, 0.65, 0.95)',
          }}
        >
          <span className="block w-1.5 h-1.5 rounded-full bg-white mx-auto" />
        </span>
      ))}
    </div>
  );
}

interface DesktopShortcut {
  id: string;
  label: string;
  shortcut?: boolean;
  bg: string;
  icon: React.ReactNode;
  action: () => void;
}

export interface PcWindowsDesktopHandle {
  moveCursorBy: (dx: number, dy: number) => void;
  clickAtCursor: (button?: 'left' | 'right') => void;
  openApp: (app: PcAppId) => void;
}

interface PcWindowsDesktopProps {
  bootFresh: boolean;
  focused: boolean;
  showVirtualCursor: boolean;
  onShutdown: () => void;
  onExitFocus: () => void;
  onRequestInteract: () => void;
  onAppOpenChange?: (isIframeAppActive: boolean) => void;
}

export const PcWindowsDesktop = forwardRef<PcWindowsDesktopHandle, PcWindowsDesktopProps>(
  function PcWindowsDesktop(
    {
      bootFresh,
      focused,
      showVirtualCursor,
      onShutdown,
      onExitFocus,
      onRequestInteract,
      onAppOpenChange,
    },
    ref
  ) {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const [booting, setBooting] = useState(bootFresh);
    const [startOpen, setStartOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchText, setSearchText] = useState('');
    const [openApps, setOpenApps] = useState<PcAppId[]>([]);
    const [activeApp, setActiveApp] = useState<PcAppId | null>(null);
    const [maximized, setMaximized] = useState(false);
    const [selectedIconId, setSelectedIconId] = useState<string | null>(null);
    const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
    const [now, setNow] = useState(() => new Date());

    // Virtual Windows cursor state (starts right at center of desktop like the user's photo!)
    const [cursor, setCursor] = useState({ x: 650, y: 365 });
    const [cursorClicking, setCursorClicking] = useState(false);
    const cursorRef = useRef(cursor);
    cursorRef.current = cursor;
    const screenDragRef = useRef<{ id: number; lastX: number; lastY: number; moved: number; time: number } | null>(null);

    // Browser state
    const [browserUrl, setBrowserUrl] = useState(KALIDADE_URL);
    const [browserDraft, setBrowserDraft] = useState(KALIDADE_URL);
    const [browserHistory, setBrowserHistory] = useState<string[]>([KALIDADE_URL]);
    const [browserIdx, setBrowserIdx] = useState(0);
    const [browserMode, setBrowserMode] = useState<BrowserMode>('direct');
    const [browserNonce, setBrowserNonce] = useState(0);
    const browserIframeRef = useRef<HTMLIFrameElement | null>(null);

    // YouTube state
    const [ytQuery, setYtQuery] = useState('setup pc gamer gt 710');
    const [ytVideos, setYtVideos] = useState<RokuVideoItem[]>([]);
    const [ytPlaying, setYtPlaying] = useState<RokuVideoItem | null>(null);
    const [ytLoading, setYtLoading] = useState(false);

    // Explorer state
    const [explorerFolder, setExplorerFolder] = useState<'desktop' | 'docs' | 'downloads' | 'pc'>('pc');

    // Notepad state
    const [noteText, setNoteText] = useState(() => {
      try {
        return (
          localStorage.getItem(PC_NOTES_KEY) ||
          'Setup PC Gamer (Windows 10)\n- GPU: NVIDIA GeForce GT 710 2GB DDR3\n- Gabinete: HP Pavilion + Controle PS2\n- Caixinhas RGB Stereo\n- Meu site: https://kalidade.vercel.app\n'
        );
      } catch {
        return '';
      }
    });

    // Calc state
    const [calcDisp, setCalcDisp] = useState('0');
    const [calcAcc, setCalcAcc] = useState<number | null>(null);
    const [calcOp, setCalcOp] = useState<string | null>(null);
    const [calcReset, setCalcReset] = useState(false);

    // CMD state
    const [cmdLog, setCmdLog] = useState<string[]>([
      'Microsoft Windows [Versão 10.0.19045.4291]',
      '(c) Microsoft Corporation. Todos os direitos reservados.',
      '',
      'Setup: HP Pavilion • GeForce GT 710 2GB • Caixinhas RGB',
      'Digite "help" para listar os comandos disponíveis.',
      '',
    ]);
    const [cmdInput, setCmdInput] = useState('');
    const cmdEndRef = useRef<HTMLDivElement | null>(null);

    const isIframeAppActive =
      activeApp === 'kalidade' || activeApp === 'browser' || activeApp === 'youtube';

    useEffect(() => {
      onAppOpenChange?.(isIframeAppActive);
    }, [isIframeAppActive, onAppOpenChange]);

    useEffect(() => {
      if (bootFresh) setBooting(true);
    }, [bootFresh]);

    useEffect(() => {
      if (!booting) return;
      const t = window.setTimeout(() => setBooting(false), 2050);
      return () => window.clearTimeout(t);
    }, [booting]);

    useEffect(() => {
      const id = window.setInterval(() => setNow(new Date()), 1000);
      return () => window.clearInterval(id);
    }, []);

    useEffect(() => {
      try {
        localStorage.setItem(PC_NOTES_KEY, noteText);
      } catch {
        // ignore
      }
    }, [noteText]);

    useEffect(() => {
      cmdEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [cmdLog]);

    // Safe postMessage listener for local sandboxed proxy browser navigation
    useEffect(() => {
      const onMsg = (e: MessageEvent) => {
        if (!browserIframeRef.current || e.source !== browserIframeRef.current.contentWindow) return;
        const data = e.data as { source?: string; type?: string; url?: string } | null;
        if (!data || data.source !== 'blococraft-safari' || data.type !== 'navigate' || typeof data.url !== 'string') return;
        const safe = normalizeUrl(data.url);
        if (safe) navigateBrowser(safe);
      };
      window.addEventListener('message', onMsg);
      return () => window.removeEventListener('message', onMsg);
    });

    // Block game WASD while focused on the PC
    useEffect(() => {
      if (!focused) return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          if (ctxMenu) setCtxMenu(null);
          else if (startOpen) setStartOpen(false);
          else if (searchOpen) setSearchOpen(false);
          else onExitFocus();
          return;
        }
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') {
          e.stopPropagation();
        }
      };
      window.addEventListener('keydown', onKey, true);
      return () => window.removeEventListener('keydown', onKey, true);
    }, [focused, ctxMenu, startOpen, searchOpen, onExitFocus]);

    const searchYouTube = useCallback(async (q: string) => {
      if (!q.trim()) return;
      setYtLoading(true);
      try {
        const resp = await fetch(`/api/youtube/search?q=${encodeURIComponent(q.trim())}`);
        const data = (await resp.json()) as { items?: RokuVideoItem[] };
        const items = Array.isArray(data.items)
          ? data.items.filter((v) => v && typeof v.id === 'string' && YT_ID_RE.test(v.id)).slice(0, 12)
          : [];
        setYtVideos(items);
      } catch {
        setYtVideos([]);
      } finally {
        setYtLoading(false);
      }
    }, []);

    const openApp = useCallback(
      (app: PcAppId) => {
        soundManager.playRemoteClick();
        setStartOpen(false);
        setSearchOpen(false);
        setCtxMenu(null);
        setOpenApps((prev) => (prev.includes(app) ? prev : [...prev, app]));
        setActiveApp(app);
        if (app === 'youtube' && ytVideos.length === 0) {
          void searchYouTube(ytQuery);
        }
      },
      [searchYouTube, ytQuery, ytVideos.length]
    );

    const openSiteInBrowser = useCallback((url: string, mode: BrowserMode) => {
      soundManager.playRemoteClick();
      setStartOpen(false);
      setSearchOpen(false);
      setCtxMenu(null);
      setBrowserMode(mode);
      setBrowserUrl(url);
      setBrowserDraft(url);
      setBrowserHistory([url]);
      setBrowserIdx(0);
      setOpenApps((prev) => (prev.includes('browser') ? prev : [...prev, 'browser']));
      setActiveApp('browser');
    }, []);

    const closeApp = (app: PcAppId) => {
      soundManager.playRemoteBack();
      setOpenApps((prev) => {
        const next = prev.filter((a) => a !== app);
        if (activeApp === app) setActiveApp(next.length ? next[next.length - 1] : null);
        return next;
      });
    };

    const navigateBrowser = (raw: string, forcedMode?: BrowserMode) => {
      const clean = normalizeUrl(raw);
      if (!clean) return;
      if (forcedMode) setBrowserMode(forcedMode);
      setBrowserUrl(clean);
      setBrowserDraft(clean);
      setBrowserHistory((prev) => {
        const base = prev.slice(0, browserIdx + 1);
        const next = [...base, clean].slice(-25);
        setBrowserIdx(next.length - 1);
        return next;
      });
    };

    const runCmd = () => {
      const line = cmdInput.trim();
      setCmdInput('');
      if (!line) return;
      const lower = line.toLowerCase();
      const out: string[] = [`C:\\Users\\PC> ${line}`];
      if (lower === 'help') {
        out.push('Comandos: help, specs, kalidade, chrome, youtube, explorer, date, whoami, cls');
      } else if (lower === 'specs') {
        out.push('OS: Windows 10 Pro 22H2 (Build 19045)');
        out.push('GPU: NVIDIA GeForce GT 710 2GB DDR3');
        out.push('Gabinete: HP Pavilion • Áudio: Caixinhas RGB • Controle PS2');
      } else if (lower === 'kalidade') {
        openApp('kalidade');
      } else if (lower === 'chrome' || lower === 'browser') {
        openApp('browser');
      } else if (lower === 'youtube') {
        openApp('youtube');
      } else if (lower === 'explorer') {
        openApp('explorer');
      } else if (lower === 'date') {
        out.push(now.toLocaleString('pt-BR'));
      } else if (lower === 'whoami') {
        out.push('desktop-pc\\usuario (GT 710)');
      } else if (lower === 'cls' || lower === 'clear') {
        setCmdLog([]);
        return;
      } else {
        out.push(`'${line}' não é reconhecido como comando interno ou externo.`);
      }
      setCmdLog((prev) => [...prev, ...out, ''].slice(-80));
    };

    const calcOpExec = (a: number, b: number, op: string) => {
      if (op === '+') return a + b;
      if (op === '-') return a - b;
      if (op === '*') return a * b;
      if (op === '/') return b === 0 ? 0 : a / b;
      return b;
    };

    const handleCalcPress = (k: string) => {
      if (k === 'C') {
        setCalcDisp('0');
        setCalcAcc(null);
        setCalcOp(null);
        setCalcReset(false);
      } else if (['+', '-', '*', '/'].includes(k)) {
        const cur = parseFloat(calcDisp) || 0;
        if (calcAcc === null) setCalcAcc(cur);
        else if (calcOp && !calcReset) {
          const res = calcOpExec(calcAcc, cur, calcOp);
          setCalcAcc(res);
          setCalcDisp(String(parseFloat(res.toPrecision(10))));
        }
        setCalcOp(k);
        setCalcReset(true);
      } else if (k === '=') {
        if (calcAcc !== null && calcOp) {
          const res = calcOpExec(calcAcc, parseFloat(calcDisp) || 0, calcOp);
          setCalcDisp(String(parseFloat(res.toPrecision(10))));
          setCalcAcc(null);
          setCalcOp(null);
          setCalcReset(true);
        }
      } else if (calcReset || calcDisp === '0') {
        setCalcDisp(k === '.' ? '0.' : k);
        setCalcReset(false);
      } else if (!(k === '.' && calcDisp.includes('.'))) {
        setCalcDisp((d) => (d + k).slice(0, 12));
      }
    };

    // Real-element click helper under the virtual Windows arrow cursor!
    const triggerCursorClick = useCallback((button: 'left' | 'right' = 'left') => {
      const root = rootRef.current;
      if (!root) return;
      setCursorClicking(true);
      window.setTimeout(() => setCursorClicking(false), 120);

      if (button === 'right') {
        soundManager.playSelect();
        setStartOpen(false);
        setSearchOpen(false);
        setCtxMenu({
          x: Math.min(DESKTOP_W - 210, Math.max(8, cursorRef.current.x)),
          y: Math.min(DESKTOP_H - 220, Math.max(8, cursorRef.current.y)),
        });
        return;
      }

      const rect = root.getBoundingClientRect();
      // Compute viewport coordinate of virtual cursor inside the (possibly matrix3d) overlay!
      const sx = rect.width / DESKTOP_W;
      const sy = rect.height / DESKTOP_H;
      const vx = rect.left + cursorRef.current.x * sx;
      const vy = rect.top + cursorRef.current.y * sy;

      // Also check DOM elements marked with data-pc-hit for flawless accuracy under CSS matrix3d!
      const hits = root.querySelectorAll<HTMLElement>('[data-pc-hit]');
      let best: HTMLElement | null = null;
      let bestZ = -1;
      hits.forEach((el) => {
        // Compute local position by walking offset chain inside root
        let lx = 0;
        let ly = 0;
        let cur: HTMLElement | null = el;
        while (cur && cur !== root) {
          lx += cur.offsetLeft - cur.scrollLeft;
          ly += cur.offsetTop - cur.scrollTop;
          cur = cur.offsetParent as HTMLElement | null;
        }
        const lw = el.offsetWidth;
        const lh = el.offsetHeight;
        if (
          cursorRef.current.x >= lx &&
          cursorRef.current.x <= lx + lw &&
          cursorRef.current.y >= ly &&
          cursorRef.current.y <= ly + lh
        ) {
          const z = Number(el.dataset.pcZ ?? '0');
          if (z >= bestZ) {
            bestZ = z;
            best = el;
          }
        }
      });

      if (best) {
        (best as HTMLElement).click();
        return;
      }

      // Fallback to native elementFromPoint when screen is flat/square
      const el = document.elementFromPoint(vx, vy) as HTMLElement | null;
      if (el && root.contains(el)) {
        el.click();
      } else {
        setCtxMenu(null);
        setSelectedIconId(null);
      }
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        moveCursorBy: (dx: number, dy: number) => {
          setCursor((c) => ({
            x: Math.max(2, Math.min(DESKTOP_W - 8, c.x + dx)),
            y: Math.max(2, Math.min(DESKTOP_H - 8, c.y + dy)),
          }));
        },
        clickAtCursor: (button = 'left') => triggerCursorClick(button),
        openApp,
      }),
      [openApp, triggerCursorClick]
    );

    // Left icon cluster (mirrors user's photo: dense authentic Windows 10 icons!)
    const leftShortcuts: DesktopShortcut[] = [
      { id: 'this_pc', label: 'Este Computador', bg: 'from-sky-400 to-blue-600', icon: <Monitor className="w-6 h-6 text-white" />, action: () => openApp('specs') },
      { id: 'kalidade', label: 'Kalidade', shortcut: true, bg: 'from-emerald-400 to-teal-600', icon: <Globe className="w-6 h-6 text-white" />, action: () => openApp('kalidade') },
      { id: 'youtube', label: 'YouTube', shortcut: true, bg: 'from-red-500 to-red-700', icon: <Play className="w-5 h-5 text-white fill-white" />, action: () => openApp('youtube') },
      { id: 'explorer', label: 'Arquivos', bg: 'from-amber-300 to-amber-500', icon: <Folder className="w-6 h-6 text-amber-950" />, action: () => openApp('explorer') },
      { id: 'notepad', label: 'Bloco Notas', shortcut: true, bg: 'from-sky-100 to-sky-300', icon: <FileText className="w-6 h-6 text-sky-900" />, action: () => openApp('notepad') },
      { id: 'calc', label: 'Calculadora', shortcut: true, bg: 'from-slate-600 to-slate-800', icon: <Calculator className="w-6 h-6 text-white" />, action: () => openApp('calc') },
      { id: 'cmd', label: 'Prompt CMD', shortcut: true, bg: 'from-zinc-800 to-black', icon: <Terminal className="w-6 h-6 text-emerald-400" />, action: () => openApp('cmd') },
      { id: 'gt710', label: 'GT 710 Panel', shortcut: true, bg: 'from-lime-500 to-green-700', icon: <Cpu className="w-6 h-6 text-white" />, action: () => openApp('specs') },
      { id: 'ps2', label: 'Controle PS2', shortcut: true, bg: 'from-indigo-500 to-slate-800', icon: <Gamepad2 className="w-6 h-6 text-white" />, action: () => openApp('specs') },
      { id: 'vscode', label: 'VS Code', shortcut: true, bg: 'from-blue-500 to-blue-700', icon: <Code2 className="w-6 h-6 text-white" />, action: () => openApp('notepad') },
      { id: 'obs', label: 'OBS Studio', shortcut: true, bg: 'from-neutral-700 to-neutral-950', icon: <Camera className="w-6 h-6 text-white" />, action: () => openApp('specs') },
      { id: 'win_cfg', label: 'Configurações', shortcut: true, bg: 'from-slate-500 to-slate-700', icon: <Settings className="w-6 h-6 text-white" />, action: () => openApp('specs') },
      { id: 'layers', label: 'Drivers', shortcut: true, bg: 'from-cyan-500 to-blue-700', icon: <Layers className="w-6 h-6 text-white" />, action: () => openApp('explorer') },
      { id: 'hdd', label: 'Disco (C:)', bg: 'from-zinc-300 to-zinc-500', icon: <HardDrive className="w-6 h-6 text-slate-900" />, action: () => { setExplorerFolder('pc'); openApp('explorer'); } },
      { id: 'photos', label: 'Imagens', bg: 'from-teal-300 to-cyan-600', icon: <ImageIcon className="w-6 h-6 text-white" />, action: () => { setExplorerFolder('docs'); openApp('explorer'); } },
    ];

    // Right icon cluster (mirrors user's photo: Chrome, Instagram, Burp Suite, Samsung Browser, Discord, Lixeira!)
    const rightShortcuts: DesktopShortcut[] = [
      { id: 'chrome_r', label: 'Google Chrome', shortcut: true, bg: 'from-red-500 via-yellow-400 to-green-500', icon: <Globe className="w-6 h-6 text-white drop-shadow" />, action: () => openApp('browser') },
      { id: 'kalidade_r', label: 'kalidade.app', shortcut: true, bg: 'from-emerald-500 to-cyan-600', icon: <ExternalLink className="w-5 h-5 text-white" />, action: () => openApp('kalidade') },
      { id: 'insta_r', label: 'Instagram', shortcut: true, bg: 'from-fuchsia-500 via-pink-500 to-amber-400', icon: <Camera className="w-5 h-5 text-white" />, action: () => openSiteInBrowser('https://www.instagram.com', 'kalidade_proxy') },
      { id: 'burp_r', label: 'Burp Suite', shortcut: true, bg: 'from-orange-500 to-red-600', icon: <Shield className="w-5 h-5 text-white" />, action: () => openApp('cmd') },
      { id: 'samsung_r', label: 'Samsung Web', shortcut: true, bg: 'from-indigo-500 to-purple-600', icon: <Globe className="w-5 h-5 text-white" />, action: () => openApp('browser') },
      { id: 'discord_r', label: 'Discord', shortcut: true, bg: 'from-indigo-500 to-indigo-700', icon: <MessageSquare className="w-5 h-5 text-white" />, action: () => openSiteInBrowser('https://discord.com', 'kalidade_proxy') },
      { id: 'github_r', label: 'GitHub', shortcut: true, bg: 'from-slate-700 to-slate-950', icon: <Code2 className="w-5 h-5 text-white" />, action: () => openSiteInBrowser('https://github.com', 'kalidade_proxy') },
      { id: 'yt_r', label: 'YouTube App', shortcut: true, bg: 'from-rose-600 to-red-700', icon: <Play className="w-5 h-5 text-white fill-white" />, action: () => openApp('youtube') },
      { id: 'wiki_r', label: 'Wikipedia', shortcut: true, bg: 'from-slate-200 to-slate-400', icon: <Search className="w-5 h-5 text-slate-900" />, action: () => openSiteInBrowser('https://pt.wikipedia.org', 'direct') },
      { id: 'trash_r', label: 'Lixeira', bg: 'from-slate-200 to-sky-200', icon: <Trash2 className="w-6 h-6 text-slate-700" />, action: () => openApp('explorer') },
      { id: 'g1_r', label: 'Notícias G1', shortcut: true, bg: 'from-red-600 to-rose-700', icon: <FileText className="w-5 h-5 text-white" />, action: () => openSiteInBrowser('https://g1.globo.com', 'kalidade_proxy') },
    ];

    const appLabels: Record<PcAppId, string> = {
      kalidade: 'Kalidade — https://kalidade.vercel.app',
      browser: 'Google Chrome',
      youtube: 'YouTube',
      explorer: 'Explorador de Arquivos',
      notepad: 'Bloco de Notas',
      calc: 'Calculadora',
      specs: 'Este Computador — GT 710',
      cmd: 'Prompt de Comando',
    };

    const browserIframeSrc =
      browserMode === 'kalidade_proxy'
        ? `${KALIDADE_PROXY}${encodeURIComponent(browserUrl)}`
        : browserMode === 'local_proxy'
        ? `/api/web-proxy?url=${encodeURIComponent(browserUrl)}`
        : browserUrl;

    const browserSandbox =
      browserMode === 'direct'
        ? 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'
        : 'allow-scripts allow-forms allow-popups';

    // Direct touch/drag right on the 3D monitor surface moves the Windows cursor naturally!
    const handleScreenPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!focused) {
        onRequestInteract();
        return;
      }
      if (isIframeAppActive) return;
      screenDragRef.current = {
        id: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: 0,
        time: performance.now(),
      };
    };

    const handleScreenPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const root = rootRef.current;
      if (!focused || !root || isIframeAppActive) return;
      const d = screenDragRef.current;
      if (d && d.id === e.pointerId) {
        const dx = e.clientX - d.lastX;
        const dy = e.clientY - d.lastY;
        d.lastX = e.clientX;
        d.lastY = e.clientY;
        d.moved += Math.hypot(dx, dy);
        // Scale delta relative to current displayed size of the monitor
        const rect = root.getBoundingClientRect();
        const scaleX = DESKTOP_W / Math.max(120, rect.width);
        const scaleY = DESKTOP_H / Math.max(80, rect.height);
        setCursor((c) => ({
          x: Math.max(2, Math.min(DESKTOP_W - 8, c.x + dx * scaleX)),
          y: Math.max(2, Math.min(DESKTOP_H - 8, c.y + dy * scaleY)),
        }));
      } else if (e.pointerType === 'mouse') {
        const rect = root.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * DESKTOP_W;
        const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * DESKTOP_H;
        if (mx >= 0 && my >= 0 && mx <= DESKTOP_W && my <= DESKTOP_H) {
          setCursor({ x: mx, y: my });
        }
      }
    };

    const handleScreenPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      const d = screenDragRef.current;
      if (!d || d.id !== e.pointerId) return;
      screenDragRef.current = null;
      if (showVirtualCursor && d.moved < 9) {
        // Quick tap directly on screen clicks right at cursor!
        const root = rootRef.current;
        if (root && e.pointerType === 'touch') {
          const rect = root.getBoundingClientRect();
          const tx = Math.max(2, Math.min(DESKTOP_W - 8, ((e.clientX - rect.left) / Math.max(1, rect.width)) * DESKTOP_W));
          const ty = Math.max(2, Math.min(DESKTOP_H - 8, ((e.clientY - rect.top) / Math.max(1, rect.height)) * DESKTOP_H));
          setCursor({ x: tx, y: ty });
          cursorRef.current = { x: tx, y: ty };
          triggerCursorClick('left');
        }
      }
    };

    const searchMatches: Array<{ label: string; desc: string; run: () => void }> = [
      { label: 'Kalidade', desc: 'https://kalidade.vercel.app', run: () => openApp('kalidade') },
      { label: 'Google Chrome', desc: 'Navegador web (Direto / Proxy)', run: () => openApp('browser') },
      { label: 'YouTube', desc: 'Buscar e assistir vídeos', run: () => openApp('youtube') },
      { label: 'Explorador de Arquivos', desc: 'Pastas e Disco (C:)', run: () => openApp('explorer') },
      { label: 'Bloco de Notas', desc: 'Anotações salvas', run: () => openApp('notepad') },
      { label: 'Calculadora', desc: 'Calculadora Windows 10', run: () => openApp('calc') },
      { label: 'Este Computador (GT 710)', desc: 'Especificações do PC', run: () => openApp('specs') },
      { label: 'Prompt de Comando (CMD)', desc: 'Terminal Windows', run: () => openApp('cmd') },
      { label: 'Instagram', desc: 'Abrir no navegador', run: () => openSiteInBrowser('https://www.instagram.com', 'kalidade_proxy') },
    ].filter((m) => !searchText.trim() || m.label.toLowerCase().includes(searchText.toLowerCase()));

    return (
      <div
        ref={rootRef}
        onPointerDown={handleScreenPointerDown}
        onPointerMove={handleScreenPointerMove}
        onPointerUp={handleScreenPointerUp}
        onPointerCancel={() => {
          screenDragRef.current = null;
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (focused) triggerCursorClick('right');
        }}
        className="w-[1280px] h-[720px] relative overflow-hidden bg-black select-none font-sans"
        style={{ cursor: focused && showVirtualCursor && !isIframeAppActive ? 'none' : 'default' }}
      >
        {booting ? (
          /* AUTHENTIC WINDOWS 10 BOOT SCREEN */
          <div className="absolute inset-0 bg-black flex flex-col items-center justify-center gap-16">
            <Win10Logo className="w-28 h-28 text-[#00a4ef] drop-shadow-[0_0_24px_rgba(0,164,239,0.45)]" />
            <Win10BootSpinner />
          </div>
        ) : (
          <>
            {/* AUTHENTIC HIGH-RES WINDOWS 10 CYAN DESKTOP WALLPAPER */}
            <img
              src={win10WallpaperUrl}
              alt="Windows 10 Wallpaper"
              draggable={false}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover"
            />

            {/* DESKTOP AREA */}
            <div
              className="absolute inset-x-0 top-0 bottom-[44px]"
              onClick={() => {
                setCtxMenu(null);
                setStartOpen(false);
                setSearchOpen(false);
              }}
            >
              {/* LEFT SHORTCUT CLUSTER (4 columns matching photo!) */}
              <div
                className="absolute left-3 top-3 grid grid-cols-4 gap-x-2 gap-y-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                {leftShortcuts.map((item) => {
                  const selected = selectedIconId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-pc-hit="1"
                      data-pc-z="10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCtxMenu(null);
                        setStartOpen(false);
                        setSearchOpen(false);
                        setSelectedIconId(item.id);
                        item.action();
                      }}
                      className={`w-[78px] py-1.5 px-1 rounded-[3px] flex flex-col items-center gap-1 transition-colors ${
                        selected
                          ? 'bg-white/25 ring-1 ring-white/55'
                          : 'hover:bg-white/15 hover:ring-1 hover:ring-white/30'
                      }`}
                    >
                      <div className="relative w-11 h-11 flex items-center justify-center">
                        <div className={`w-10 h-10 rounded-[6px] bg-gradient-to-br ${item.bg} shadow-md flex items-center justify-center`}>
                          {item.icon}
                        </div>
                        {item.shortcut && <ShortcutBadge />}
                      </div>
                      <span className="text-[11px] font-medium text-white text-center leading-tight line-clamp-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* RIGHT SHORTCUT CLUSTER (3 columns matching photo!) */}
              <div
                className="absolute right-3 top-3 grid grid-cols-3 gap-x-2 gap-y-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                {rightShortcuts.map((item) => {
                  const selected = selectedIconId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-pc-hit="1"
                      data-pc-z="10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCtxMenu(null);
                        setStartOpen(false);
                        setSearchOpen(false);
                        setSelectedIconId(item.id);
                        item.action();
                      }}
                      className={`w-[78px] py-1.5 px-1 rounded-[3px] flex flex-col items-center gap-1 transition-colors ${
                        selected
                          ? 'bg-white/25 ring-1 ring-white/55'
                          : 'hover:bg-white/15 hover:ring-1 hover:ring-white/30'
                      }`}
                    >
                      <div className="relative w-11 h-11 flex items-center justify-center">
                        <div className={`w-10 h-10 rounded-[6px] bg-gradient-to-br ${item.bg} shadow-md flex items-center justify-center`}>
                          {item.icon}
                        </div>
                        {item.shortcut && <ShortcutBadge />}
                      </div>
                      <span className="text-[11px] font-medium text-white text-center leading-tight line-clamp-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* ACTIVE WINDOWS 10 APPLICATION WINDOW */}
              {activeApp && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute z-30 flex flex-col overflow-hidden bg-white text-slate-900 shadow-[0_20px_50px_rgba(0,0,0,0.55)] border border-slate-400/70 ${
                    maximized ? 'inset-0' : 'left-[96px] right-[96px] top-[34px] bottom-[24px] rounded-[2px]'
                  }`}
                >
                  {/* Classic Windows 10 Crisp Titlebar */}
                  <div className="shrink-0 h-9 pl-3 pr-0 bg-white border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-slate-800">
                      <Monitor className="w-4 h-4 text-[#0078d4]" />
                      <span>{appLabels[activeApp]}</span>
                    </div>
                    <div className="flex items-center h-full">
                      <button
                        type="button"
                        data-pc-hit="1"
                        data-pc-z="40"
                        onClick={() => setActiveApp(null)}
                        className="w-11 h-full hover:bg-slate-200 flex items-center justify-center text-slate-700"
                        title="Minimizar"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-pc-hit="1"
                        data-pc-z="40"
                        onClick={() => setMaximized((m) => !m)}
                        className="w-11 h-full hover:bg-slate-200 flex items-center justify-center text-slate-700"
                        title="Maximizar"
                      >
                        <Maximize2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        data-pc-hit="1"
                        data-pc-z="40"
                        onClick={() => closeApp(activeApp)}
                        className="w-12 h-full hover:bg-[#e81123] hover:text-white flex items-center justify-center text-slate-700 transition-colors"
                        title="Fechar"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-950">
                    {activeApp === 'kalidade' && (
                      <div className="flex-1 flex flex-col">
                        <div className="shrink-0 px-3 py-1.5 bg-[#f1f5f9] border-b border-slate-300 flex items-center justify-between text-[12px]">
                          <span className="font-mono text-emerald-700 truncate">{KALIDADE_URL}</span>
                          <a
                            href={KALIDADE_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> Abrir em nova aba
                          </a>
                        </div>
                        <iframe
                          title="Kalidade Website"
                          src={KALIDADE_URL}
                          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                          className="w-full flex-1 border-0 bg-white"
                        />
                      </div>
                    )}

                    {activeApp === 'browser' && (
                      <div className="flex-1 flex flex-col bg-[#f3f4f6]">
                        <div className="shrink-0 px-2.5 py-1.5 bg-[#e5e7eb] border-b border-slate-300 flex flex-col gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (browserIdx > 0) {
                                  const ni = browserIdx - 1;
                                  setBrowserIdx(ni);
                                  setBrowserUrl(browserHistory[ni]);
                                  setBrowserDraft(browserHistory[ni]);
                                }
                              }}
                              className="p-1.5 rounded-full hover:bg-slate-300 text-slate-700"
                            >
                              <ArrowLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (browserIdx < browserHistory.length - 1) {
                                  const ni = browserIdx + 1;
                                  setBrowserIdx(ni);
                                  setBrowserUrl(browserHistory[ni]);
                                  setBrowserDraft(browserHistory[ni]);
                                }
                              }}
                              className="p-1.5 rounded-full hover:bg-slate-300 text-slate-700"
                            >
                              <ArrowRight className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setBrowserNonce((n) => n + 1)}
                              className="p-1.5 rounded-full hover:bg-slate-300 text-slate-700"
                            >
                              <RotateCw className="w-4 h-4" />
                            </button>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                navigateBrowser(browserDraft);
                              }}
                              className="flex-1 flex items-center gap-2 bg-white border border-slate-300 rounded-full px-3.5 py-1"
                            >
                              <input
                                type="text"
                                value={browserDraft}
                                onChange={(e) => setBrowserDraft(e.target.value)}
                                placeholder="Pesquisar no Google ou digitar um URL"
                                className="flex-1 bg-transparent outline-none text-[13px] text-slate-900"
                              />
                              <button type="submit" className="text-[#0078d4] font-semibold text-xs">
                                Ir
                              </button>
                            </form>
                            <button
                              type="button"
                              onClick={() =>
                                setBrowserMode((m) =>
                                  m === 'direct' ? 'kalidade_proxy' : m === 'kalidade_proxy' ? 'local_proxy' : 'direct'
                                )
                              }
                              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0078d4] text-white text-[11px] font-semibold whitespace-nowrap"
                            >
                              <Shield className="w-3.5 h-3.5" />
                              {browserMode === 'direct'
                                ? 'Direto'
                                : browserMode === 'kalidade_proxy'
                                ? 'Proxy Kalidade'
                                : 'Proxy Local'}
                            </button>
                            <a
                              href={browserUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-full hover:bg-slate-300 text-slate-700"
                              title="Abrir em nova aba"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </div>
                          <div className="flex items-center gap-1.5 overflow-x-auto">
                            {BOOKMARKS.map((bm) => (
                              <button
                                key={bm.label}
                                type="button"
                                onClick={() => navigateBrowser(bm.url, bm.mode)}
                                className="px-2.5 py-0.5 rounded bg-white/80 hover:bg-white border border-slate-300 text-[11px] text-slate-800 whitespace-nowrap"
                              >
                                {bm.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <iframe
                          ref={browserIframeRef}
                          key={`${browserUrl}-${browserMode}-${browserNonce}`}
                          title="Google Chrome"
                          src={browserIframeSrc}
                          sandbox={browserSandbox}
                          referrerPolicy="no-referrer"
                          className="w-full flex-1 border-0 bg-white"
                        />
                      </div>
                    )}

                    {activeApp === 'youtube' && (
                      <div className="flex-1 flex flex-col overflow-hidden bg-[#0f0f0f] text-white">
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void searchYouTube(ytQuery);
                          }}
                          className="shrink-0 p-2.5 border-b border-white/10 flex items-center gap-2.5"
                        >
                          <span className="text-red-500 font-bold text-sm px-1">YouTube</span>
                          <input
                            type="text"
                            value={ytQuery}
                            onChange={(e) => setYtQuery(e.target.value)}
                            className="flex-1 bg-[#222] border border-white/15 rounded-full px-4 py-1.5 text-[13px] outline-none text-white"
                            placeholder="Pesquisar vídeos..."
                          />
                          <button type="submit" className="px-4 py-1.5 rounded-full bg-red-600 text-xs font-semibold">
                            Buscar
                          </button>
                        </form>
                        {ytPlaying ? (
                          <div className="flex-1 flex flex-col">
                            <iframe
                              title={ytPlaying.title}
                              src={`https://www.youtube.com/embed/${ytPlaying.id}?autoplay=1&rel=0`}
                              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                              className="w-full flex-1 border-0"
                            />
                            <div className="shrink-0 p-2.5 bg-[#161616] flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold truncate">{ytPlaying.title}</span>
                              <button
                                type="button"
                                onClick={() => setYtPlaying(null)}
                                className="px-3 py-1 rounded bg-white/15 text-xs"
                              >
                                Voltar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-4 gap-3.5">
                            {ytLoading && <div className="col-span-full text-center text-sm text-slate-400 py-10">Buscando vídeos...</div>}
                            {!ytLoading &&
                              ytVideos.map((v) => (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => setYtPlaying(v)}
                                  className="text-left rounded-lg overflow-hidden bg-[#1b1b1b] hover:bg-[#2a2a2a] transition-colors"
                                >
                                  <img src={v.thumbnail} alt={v.title} className="w-full aspect-video object-cover" />
                                  <div className="p-2">
                                    <div className="text-xs font-semibold line-clamp-2">{v.title}</div>
                                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">{v.channel}</div>
                                  </div>
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    )}

                    {activeApp === 'explorer' && (
                      <div className="flex-1 flex bg-white text-slate-900">
                        <div className="w-52 shrink-0 bg-[#f3f4f6] border-r border-slate-200 p-2 flex flex-col gap-1 text-[13px]">
                          {(
                            [
                              ['pc', 'Este Computador', Monitor],
                              ['desktop', 'Área de Trabalho', Layers],
                              ['docs', 'Documentos', FileText],
                              ['downloads', 'Downloads', Folder],
                            ] as const
                          ).map(([id, label, Icon]) => (
                            <button
                              key={id}
                              type="button"
                              data-pc-hit="1"
                              data-pc-z="35"
                              onClick={() => setExplorerFolder(id)}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded text-left ${
                                explorerFolder === id ? 'bg-sky-100 text-sky-900 font-semibold' : 'hover:bg-slate-200'
                              }`}
                            >
                              <Icon className="w-4 h-4 text-[#0078d4]" />
                              <span>{label}</span>
                            </button>
                          ))}
                        </div>
                        <div className="flex-1 p-5 overflow-y-auto">
                          <div className="text-sm font-semibold text-slate-700 mb-4 border-b border-slate-200 pb-2">
                            {explorerFolder === 'pc'
                              ? 'Dispositivos e unidades'
                              : explorerFolder === 'desktop'
                              ? 'Área de Trabalho'
                              : explorerFolder === 'docs'
                              ? 'Documentos'
                              : 'Downloads'}
                          </div>
                          {explorerFolder === 'pc' ? (
                            <div className="grid grid-cols-2 gap-4">
                              <div className="p-3 border border-slate-200 rounded bg-slate-50 flex items-center gap-3">
                                <HardDrive className="w-9 h-9 text-slate-700" />
                                <div className="flex-1">
                                  <div className="text-sm font-semibold">Disco Local (C:)</div>
                                  <div className="w-full h-2.5 bg-slate-200 rounded-sm overflow-hidden my-1">
                                    <div className="h-full w-[58%] bg-[#0078d4]" />
                                  </div>
                                  <div className="text-[11px] text-slate-500">192 GB livres de 465 GB</div>
                                </div>
                              </div>
                              <div className="p-3 border border-slate-200 rounded bg-slate-50 flex items-center gap-3">
                                <Cpu className="w-9 h-9 text-lime-600" />
                                <div>
                                  <div className="text-sm font-semibold">GeForce GT 710 (2GB)</div>
                                  <div className="text-[11px] text-slate-500">Driver NVIDIA ativo • 60 Hz</div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-4 gap-3 text-center text-xs">
                              {[
                                { label: 'kalidade.url', action: () => openApp('kalidade'), color: 'text-emerald-600' },
                                { label: 'GT710_Driver.exe', action: () => openApp('specs'), color: 'text-lime-700' },
                                { label: 'Notas_Setup.txt', action: () => openApp('notepad'), color: 'text-sky-700' },
                                { label: 'YouTube_Link.url', action: () => openApp('youtube'), color: 'text-red-600' },
                              ].map((f) => (
                                <button
                                  key={f.label}
                                  type="button"
                                  data-pc-hit="1"
                                  data-pc-z="35"
                                  onClick={f.action}
                                  className="p-3 rounded hover:bg-sky-50 border border-transparent hover:border-sky-200 flex flex-col items-center gap-1.5"
                                >
                                  <FileText className={`w-9 h-9 ${f.color}`} />
                                  <span className="truncate w-full">{f.label}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {activeApp === 'notepad' && (
                      <textarea
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        className="flex-1 w-full bg-white text-slate-900 p-4 font-mono text-[15px] outline-none resize-none"
                        placeholder="Digite suas anotações..."
                      />
                    )}

                    {activeApp === 'calc' && (
                      <div className="flex-1 bg-[#e6e6e6] flex items-center justify-center p-4">
                        <div className="w-[320px] bg-[#f2f2f2] border border-slate-300 shadow-lg p-3 rounded">
                          <div className="text-right text-4xl font-semibold text-slate-900 pb-4 pt-3 px-2 truncate font-mono">
                            {calcDisp}
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', 'C', '+'].map((k) => (
                              <button
                                key={k}
                                type="button"
                                data-pc-hit="1"
                                data-pc-z="35"
                                onClick={() => handleCalcPress(k)}
                                className="h-12 rounded bg-white hover:bg-slate-200 border border-slate-300 text-base font-semibold text-slate-900"
                              >
                                {k}
                              </button>
                            ))}
                            <button
                              type="button"
                              data-pc-hit="1"
                              data-pc-z="35"
                              onClick={() => handleCalcPress('=')}
                              className="col-span-4 h-12 rounded bg-[#0078d4] hover:bg-[#006cbd] text-white text-lg font-bold"
                            >
                              =
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeApp === 'specs' && (
                      <div className="flex-1 bg-white p-6 overflow-y-auto text-slate-900">
                        <div className="flex items-center gap-4 mb-5">
                          <div className="w-14 h-14 rounded-lg bg-[#0078d4] flex items-center justify-center">
                            <Monitor className="w-8 h-8 text-white" />
                          </div>
                          <div>
                            <h3 className="text-xl font-bold">Windows 10 Pro</h3>
                            <p className="text-sm text-slate-500">Versão 22H2 • Setup PC Gamer 2 Blocos</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          {[
                            ['Placa de Vídeo', 'NVIDIA GeForce GT 710 2GB DDR3'],
                            ['Gabinete', 'HP Pavilion Preto & Prata'],
                            ['Controles', 'PS2 DualShock + Gamepad USB'],
                            ['Áudio', 'Caixinhas RGB (vermelho + ciano ativos!)'],
                            ['Mesa', 'Vidro Fumê Escuro (2 blocos)'],
                            ['Site Principal', 'https://kalidade.vercel.app'],
                          ].map(([l, v]) => (
                            <div key={l} className="p-3.5 rounded bg-slate-100 border border-slate-200">
                              <div className="text-[11px] uppercase tracking-wider text-slate-500">{l}</div>
                              <div className="font-semibold mt-0.5">{v}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeApp === 'cmd' && (
                      <div className="flex-1 bg-black p-4 font-mono text-[14px] text-slate-100 flex flex-col overflow-hidden">
                        <div className="flex-1 overflow-y-auto space-y-0.5">
                          {cmdLog.map((l, i) => (
                            <div key={i} className="whitespace-pre-wrap">{l}</div>
                          ))}
                          <div ref={cmdEndRef} />
                        </div>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            runCmd();
                          }}
                          className="shrink-0 pt-2 border-t border-white/15 flex items-center gap-1"
                        >
                          <span>C:\Users\PC&gt;</span>
                          <input
                            type="text"
                            value={cmdInput}
                            onChange={(e) => setCmdInput(e.target.value)}
                            className="flex-1 bg-transparent outline-none text-white"
                          />
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* AUTHENTIC WINDOWS 10 START MENU */}
              {startOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-0 left-0 z-40 w-[560px] h-[490px] bg-[#161922]/95 backdrop-blur-xl text-white border-t border-r border-white/15 shadow-2xl flex"
                >
                  {/* Left power rail */}
                  <div className="w-12 shrink-0 flex flex-col justify-end items-center pb-2 gap-1 bg-black/25">
                    <button
                      type="button"
                      data-pc-hit="1"
                      data-pc-z="50"
                      onClick={() => openApp('specs')}
                      className="w-10 h-10 hover:bg-white/15 flex items-center justify-center rounded"
                      title="Configurações"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      data-pc-hit="1"
                      data-pc-z="50"
                      onClick={onShutdown}
                      className="w-10 h-10 hover:bg-red-600 flex items-center justify-center rounded"
                      title="Desligar PC"
                    >
                      <Power className="w-4 h-4" />
                    </button>
                  </div>
                  {/* App list */}
                  <div className="w-52 shrink-0 p-2.5 overflow-y-auto flex flex-col gap-1 border-r border-white/10">
                    <div className="text-[11px] text-slate-400 px-2 pb-1">Mais usados</div>
                    {(
                      [
                        ['kalidade', 'Kalidade', Globe],
                        ['browser', 'Google Chrome', Search],
                        ['youtube', 'YouTube', Play],
                        ['explorer', 'Arquivos', Folder],
                        ['notepad', 'Bloco de Notas', FileText],
                        ['calc', 'Calculadora', Calculator],
                        ['specs', 'Este Computador', Cpu],
                        ['cmd', 'Prompt de Comando', Terminal],
                      ] as const
                    ).map(([id, label, Icon]) => (
                      <button
                        key={id}
                        type="button"
                        data-pc-hit="1"
                        data-pc-z="50"
                        onClick={() => openApp(id)}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded hover:bg-white/15 text-left text-[13px]"
                      >
                        <Icon className="w-4 h-4 text-[#38bdf8]" />
                        <span className="truncate">{label}</span>
                      </button>
                    ))}
                  </div>
                  {/* Metro Live Tiles */}
                  <div className="flex-1 p-3.5">
                    <div className="text-[11px] text-slate-300 font-semibold mb-2">Produtividade & Web</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-pc-hit="1"
                        data-pc-z="50"
                        onClick={() => openApp('kalidade')}
                        className="h-24 bg-[#0f766e] hover:bg-[#115e59] p-3 flex flex-col justify-between text-left"
                      >
                        <Globe className="w-6 h-6" />
                        <span className="text-xs font-semibold">Kalidade</span>
                      </button>
                      <button
                        type="button"
                        data-pc-hit="1"
                        data-pc-z="50"
                        onClick={() => openApp('youtube')}
                        className="h-24 bg-[#b91c1c] hover:bg-[#991b1b] p-3 flex flex-col justify-between text-left"
                      >
                        <Play className="w-6 h-6 fill-white" />
                        <span className="text-xs font-semibold">YouTube</span>
                      </button>
                      <button
                        type="button"
                        data-pc-hit="1"
                        data-pc-z="50"
                        onClick={() => openApp('browser')}
                        className="h-24 bg-[#0078d4] hover:bg-[#006cbd] p-3 flex flex-col justify-between text-left"
                      >
                        <Search className="w-6 h-6" />
                        <span className="text-xs font-semibold">Chrome</span>
                      </button>
                      <button
                        type="button"
                        data-pc-hit="1"
                        data-pc-z="50"
                        onClick={() => openApp('specs')}
                        className="h-24 bg-[#3f6212] hover:bg-[#365314] p-3 flex flex-col justify-between text-left"
                      >
                        <Cpu className="w-6 h-6" />
                        <span className="text-xs font-semibold">GT 710 2GB</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* SEARCH POPUP ("Digite aqui para pesquisar") */}
              {searchOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-0 left-[48px] z-40 w-[390px] max-h-[420px] bg-[#1b1f29]/95 backdrop-blur-xl text-white border border-white/15 p-3 shadow-2xl flex flex-col gap-2"
                >
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Pesquisar aplicativos ou sites..."
                    className="w-full px-3 py-2 bg-white text-slate-900 text-sm outline-none rounded-[2px]"
                  />
                  <div className="flex flex-col gap-1 overflow-y-auto">
                    {searchMatches.map((m) => (
                      <button
                        key={m.label}
                        type="button"
                        data-pc-hit="1"
                        data-pc-z="50"
                        onClick={m.run}
                        className="p-2 hover:bg-white/15 rounded text-left"
                      >
                        <div className="text-sm font-semibold">{m.label}</div>
                        <div className="text-[11px] text-slate-400">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* RIGHT-CLICK CONTEXT MENU */}
              {ctxMenu && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute z-50 w-52 bg-[#23262e] border border-white/20 shadow-2xl py-1 text-white text-[12px]"
                  style={{ left: ctxMenu.x, top: ctxMenu.y }}
                >
                  {[
                    { label: 'Abrir Kalidade', action: () => openApp('kalidade') },
                    { label: 'Abrir Google Chrome', action: () => openApp('browser') },
                    { label: 'Atualizar', action: () => setCtxMenu(null) },
                    { label: 'Este Computador (GT 710)', action: () => openApp('specs') },
                    { label: 'Desligar PC', action: onShutdown },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      data-pc-hit="1"
                      data-pc-z="60"
                      onClick={item.action}
                      className="w-full px-3.5 py-1.5 text-left hover:bg-[#0078d4]"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* AUTHENTIC WINDOWS 10 TASKBAR (44px crisp dark translucent!) */}
            <div className="absolute inset-x-0 bottom-0 h-[44px] z-40 bg-[#0d1118]/94 border-t border-white/10 flex items-center justify-between text-white">
              <div className="flex items-center h-full">
                {/* Start button */}
                <button
                  type="button"
                  data-pc-hit="1"
                  data-pc-z="45"
                  onClick={() => {
                    setSearchOpen(false);
                    setCtxMenu(null);
                    setStartOpen((v) => !v);
                  }}
                  className={`w-[48px] h-full flex items-center justify-center transition-colors ${
                    startOpen ? 'bg-white/20 text-[#38bdf8]' : 'hover:bg-white/15 hover:text-[#38bdf8]'
                  }`}
                  title="Iniciar"
                >
                  <Win10Logo className="w-[18px] h-[18px]" />
                </button>

                {/* Authentic White Search Bar ("Digite aqui para pesquisar") */}
                <button
                  type="button"
                  data-pc-hit="1"
                  data-pc-z="45"
                  onClick={() => {
                    setStartOpen(false);
                    setCtxMenu(null);
                    setSearchOpen((v) => !v);
                  }}
                  className="h-full w-[280px] bg-white/95 hover:bg-white text-slate-700 px-3 flex items-center gap-2.5 border-r border-slate-300"
                >
                  <Search className="w-4 h-4 text-slate-600 shrink-0" />
                  <span className="text-[13px] text-slate-600 truncate">Digite aqui para pesquisar</span>
                </button>

                {/* Pinned quick apps */}
                <div className="flex items-center h-full px-1 gap-0.5">
                  <button
                    type="button"
                    data-pc-hit="1"
                    data-pc-z="45"
                    onClick={() => openApp('browser')}
                    className={`w-[46px] h-full flex items-center justify-center hover:bg-white/15 ${
                      activeApp === 'browser' ? 'bg-white/15 border-b-2 border-[#38bdf8]' : ''
                    }`}
                    title="Google Chrome"
                  >
                    <Globe className="w-5 h-5 text-[#38bdf8]" />
                  </button>
                  <button
                    type="button"
                    data-pc-hit="1"
                    data-pc-z="45"
                    onClick={() => openApp('explorer')}
                    className={`w-[46px] h-full flex items-center justify-center hover:bg-white/15 ${
                      activeApp === 'explorer' ? 'bg-white/15 border-b-2 border-[#38bdf8]' : ''
                    }`}
                    title="Explorador de Arquivos"
                  >
                    <Folder className="w-5 h-5 text-amber-400" />
                  </button>
                  <button
                    type="button"
                    data-pc-hit="1"
                    data-pc-z="45"
                    onClick={() => openApp('kalidade')}
                    className={`w-[46px] h-full flex items-center justify-center hover:bg-white/15 ${
                      activeApp === 'kalidade' ? 'bg-white/15 border-b-2 border-[#38bdf8]' : ''
                    }`}
                    title="Kalidade"
                  >
                    <ExternalLink className="w-5 h-5 text-emerald-400" />
                  </button>
                  <button
                    type="button"
                    data-pc-hit="1"
                    data-pc-z="45"
                    onClick={() => openApp('youtube')}
                    className={`w-[46px] h-full flex items-center justify-center hover:bg-white/15 ${
                      activeApp === 'youtube' ? 'bg-white/15 border-b-2 border-[#38bdf8]' : ''
                    }`}
                    title="YouTube"
                  >
                    <Play className="w-5 h-5 text-red-500 fill-red-500" />
                  </button>
                </div>

                {/* Extra open app tabs */}
                {openApps
                  .filter((a) => !['browser', 'explorer', 'kalidade', 'youtube'].includes(a))
                  .map((id) => (
                    <button
                      key={id}
                      type="button"
                      data-pc-hit="1"
                      data-pc-z="45"
                      onClick={() => setActiveApp(id)}
                      className={`h-full px-3 flex items-center gap-1.5 text-[12px] hover:bg-white/15 ${
                        activeApp === id ? 'bg-white/15 border-b-2 border-[#38bdf8] font-semibold' : ''
                      }`}
                    >
                      <Monitor className="w-4 h-4 text-[#38bdf8]" />
                      <span className="truncate max-w-[110px]">{id.toUpperCase()}</span>
                    </button>
                  ))}
              </div>

              {/* System tray */}
              <div className="flex items-center h-full gap-3 pr-2 text-white">
                <ChevronUp className="w-4 h-4 text-slate-300" />
                <Wifi className="w-4 h-4" />
                <Volume2 className="w-4 h-4" />
                <div className="text-right leading-[1.15] text-[12px] tabular-nums pr-1">
                  <div>{now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
                  <div className="text-[11px] text-slate-300">{now.toLocaleDateString('pt-BR')}</div>
                </div>
                <Bell className="w-4 h-4 text-slate-300" />
                <button
                  type="button"
                  data-pc-hit="1"
                  data-pc-z="45"
                  onClick={() => setActiveApp(null)}
                  className="w-2 h-full border-l border-white/25 hover:bg-white/20"
                  title="Mostrar área de trabalho"
                />
              </div>
            </div>
          </>
        )}

        {/* REALISTIC WINDOWS 10 ARROW CURSOR (moves smoothly with finger or mouse!) */}
        {focused && showVirtualCursor && !isIframeAppActive && !booting && (
          <Win10CursorArrow x={cursor.x} y={cursor.y} clicking={cursorClicking} />
        )}
      </div>
    );
  }
);
