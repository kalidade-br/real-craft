import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Cpu,
  ExternalLink,
  FileText,
  Globe,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  Power,
  RotateCw,
  Search,
  Shield,
  Terminal,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { RokuVideoItem } from '../game/rokuTypes';
import { soundManager } from '../game/sound';

type PcAppId = 'kalidade' | 'browser' | 'youtube' | 'notepad' | 'calc' | 'specs' | 'cmd';
type BrowserMode = 'direct' | 'kalidade_proxy' | 'local_proxy';

const KALIDADE_URL = 'https://kalidade.vercel.app';
const KALIDADE_PROXY = 'https://api-kalidade.vercel.app/api/proxy.js?url=';
const PC_NOTES_KEY = 'blococraft_pc_notepad_v1';
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const BOOKMARKS = [
  { label: 'Kalidade', url: 'https://kalidade.vercel.app', mode: 'direct' as BrowserMode },
  { label: 'Google', url: 'https://www.google.com', mode: 'kalidade_proxy' as BrowserMode },
  { label: 'Wikipedia', url: 'https://pt.wikipedia.org', mode: 'direct' as BrowserMode },
  { label: 'Instagram', url: 'https://www.instagram.com', mode: 'kalidade_proxy' as BrowserMode },
  { label: 'GitHub', url: 'https://github.com', mode: 'kalidade_proxy' as BrowserMode },
  { label: 'G1', url: 'https://g1.globo.com', mode: 'kalidade_proxy' as BrowserMode },
];

function normalizeUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const looksUrl = /^https?:\/\//i.test(s) || (!s.includes(' ') && s.includes('.'));
  const candidate = looksUrl ? (/^https?:\/\//i.test(s) ? s : `https://${s}`) : `https://www.google.com/search?q=${encodeURIComponent(s)}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function WindowsLogo({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 88" fill="currentColor" className={className} aria-label="Windows">
      <rect x="0" y="0" width="41" height="41" rx="2" />
      <rect x="47" y="0" width="41" height="41" rx="2" />
      <rect x="0" y="47" width="41" height="41" rx="2" />
      <rect x="47" y="47" width="41" height="41" rx="2" />
    </svg>
  );
}

interface PcWindowsModalProps {
  pcName?: string;
  bootFresh: boolean;
  onShutdown: () => void;
  onMinimizeToWorld: () => void;
}

export function PcWindowsModal({
  bootFresh,
  onShutdown,
  onMinimizeToWorld,
}: PcWindowsModalProps) {
  const [booting, setBooting] = useState(bootFresh);
  const [bootPct, setBootPct] = useState(0);
  const [startOpen, setStartOpen] = useState(false);
  const [openApps, setOpenApps] = useState<PcAppId[]>([]);
  const [activeApp, setActiveApp] = useState<PcAppId | null>(null);
  const [maximized, setMaximized] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // Browser state
  const [browserUrl, setBrowserUrl] = useState(KALIDADE_URL);
  const [browserDraft, setBrowserDraft] = useState(KALIDADE_URL);
  const [browserHistory, setBrowserHistory] = useState<string[]>([KALIDADE_URL]);
  const [browserIdx, setBrowserIdx] = useState(0);
  const [browserMode, setBrowserMode] = useState<BrowserMode>('direct');
  const [browserNonce, setBrowserNonce] = useState(0);
  const browserIframeRef = useRef<HTMLIFrameElement | null>(null);

  // YouTube state
  const [ytQuery, setYtQuery] = useState('minecraft setup gamer pc');
  const [ytVideos, setYtVideos] = useState<RokuVideoItem[]>([]);
  const [ytPlaying, setYtPlaying] = useState<RokuVideoItem | null>(null);
  const [ytLoading, setYtLoading] = useState(false);

  // Notepad state
  const [noteText, setNoteText] = useState(() => {
    try {
      return localStorage.getItem(PC_NOTES_KEY) || 'Meu Setup PC Gamer 🖥️\n- Placa de Vídeo: NVIDIA GeForce GT 710 2GB\n- Controle PS2 + Gamepad USB\n- Caixinhas RGB\n- Meu site: https://kalidade.vercel.app\n';
    } catch {
      return '';
    }
  });

  // Calculator state
  const [calcDisp, setCalcDisp] = useState('0');
  const [calcAcc, setCalcAcc] = useState<number | null>(null);
  const [calcOp, setCalcOp] = useState<string | null>(null);
  const [calcReset, setCalcReset] = useState(false);

  // CMD state
  const [cmdLog, setCmdLog] = useState<string[]>([
    'Microsoft Windows [Versão 11.0.22631]',
    '(c) Setup Gamer BlocoCraft • NVIDIA GeForce GT 710 2GB',
    'Digite "help" para ver os comandos.',
    '',
  ]);
  const [cmdInput, setCmdInput] = useState('');
  const cmdEndRef = useRef<HTMLDivElement | null>(null);

  // Block WASD/player movement while PC screen modal is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (startOpen) setStartOpen(false);
        else onMinimizeToWorld();
        return;
      }
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [startOpen, onMinimizeToWorld]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!booting) return;
    setBootPct(18);
    const t1 = window.setTimeout(() => setBootPct(54), 380);
    const t2 = window.setTimeout(() => setBootPct(88), 960);
    const t3 = window.setTimeout(() => setBootPct(100), 1400);
    const t4 = window.setTimeout(() => setBooting(false), 1850);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [booting]);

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

  // Listen to safe navigation messages from local sandboxed proxy iframe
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

  const openApp = (app: PcAppId) => {
    soundManager.playRemoteClick();
    setStartOpen(false);
    setOpenApps((prev) => (prev.includes(app) ? prev : [...prev, app]));
    setActiveApp(app);
    if (app === 'youtube' && ytVideos.length === 0) {
      void searchYouTube(ytQuery);
    }
  };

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

  const searchYouTube = async (q: string) => {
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
  };

  const runCmd = () => {
    const line = cmdInput.trim();
    setCmdInput('');
    if (!line) return;
    const lower = line.toLowerCase();
    const out: string[] = [`C:\\Users\\BlocoCraft> ${line}`];
    if (lower === 'help') {
      out.push('Comandos: help, specs, kalidade, youtube, browser, date, whoami, clear');
    } else if (lower === 'specs') {
      out.push('CPU: Intel Core i5 Setup • RAM: 8GB DDR3');
      out.push('GPU: NVIDIA GeForce GT 710 2GB DDR3 (HDMI/DVI/VGA)');
      out.push('Áudio: Caixinhas RGB Stereo • Controles: PS2 + Gamepad USB');
    } else if (lower === 'kalidade') {
      out.push('Abrindo https://kalidade.vercel.app ...');
      openApp('kalidade');
    } else if (lower === 'youtube') {
      openApp('youtube');
    } else if (lower === 'browser') {
      openApp('browser');
    } else if (lower === 'date') {
      out.push(now.toLocaleString('pt-BR'));
    } else if (lower === 'whoami') {
      out.push('blococraft\\player (PC Gamer GT 710)');
    } else if (lower === 'clear' || lower === 'cls') {
      setCmdLog([]);
      return;
    } else {
      out.push(`Comando não reconhecido: "${line}". Digite "help".`);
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

  const desktopIcons: Array<{ id: PcAppId; label: string; color: string; icon: React.ReactNode }> = [
    { id: 'kalidade', label: 'Kalidade', color: 'from-emerald-500 to-teal-600', icon: <Globe className="w-6 h-6 text-white" /> },
    { id: 'browser', label: 'Navegador', color: 'from-sky-500 to-blue-600', icon: <Search className="w-6 h-6 text-white" /> },
    { id: 'youtube', label: 'YouTube', color: 'from-red-600 to-rose-600', icon: <Play className="w-6 h-6 text-white fill-white" /> },
    { id: 'notepad', label: 'Bloco Notas', color: 'from-amber-400 to-orange-500', icon: <FileText className="w-6 h-6 text-slate-950" /> },
    { id: 'calc', label: 'Calculadora', color: 'from-slate-600 to-slate-800', icon: <Calculator className="w-6 h-6 text-white" /> },
    { id: 'specs', label: 'Meu PC', color: 'from-lime-500 to-green-700', icon: <Cpu className="w-6 h-6 text-white" /> },
    { id: 'cmd', label: 'CMD', color: 'from-zinc-800 to-black', icon: <Terminal className="w-6 h-6 text-emerald-400" /> },
  ];

  const appMeta = (id: PcAppId) => desktopIcons.find((d) => d.id === id)!;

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

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 select-none"
    >
      {/* Monitor Chassis Bezel */}
      <div className="w-full max-w-[1060px] h-[88vh] max-h-[680px] bg-[#0c0f14] rounded-2xl p-2 sm:p-3 border border-slate-700/80 shadow-[0_28px_80px_rgba(0,0,0,0.85)] flex flex-col">
        {/* Top subtle monitor strip */}
        <div className="shrink-0 flex items-center justify-between px-2 pb-1.5 text-[10px] text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-semibold text-slate-200">PC Gamer • GeForce GT 710 • Caixinhas RGB ON</span>
          </div>
          <button
            type="button"
            onClick={onMinimizeToWorld}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-medium"
          >
            <Minimize2 className="w-3 h-3" />
            <span>Voltar ao Jogo (deixar ligado)</span>
          </button>
        </div>

        {/* Screen */}
        <div className="flex-1 min-h-0 rounded-lg overflow-hidden relative bg-black flex flex-col">
          {booting ? (
            /* WINDOWS BOOT SCREEN */
            <div className="flex-1 bg-black flex flex-col items-center justify-center gap-6">
              <WindowsLogo className="w-16 h-16 text-[#00a4ef] drop-shadow-[0_0_24px_rgba(0,164,239,0.55)]" />
              <div className="w-40 h-1 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-[#00a4ef] rounded-full transition-all duration-300"
                  style={{ width: `${bootPct}%` }}
                />
              </div>
              <div className="text-xs text-slate-400 tracking-wide">Iniciando o Windows • GT 710...</div>
            </div>
          ) : (
            <>
              {/* Desktop Wallpaper (neon emerald inspired by photo!) */}
              <div className="flex-1 min-h-0 relative overflow-hidden bg-[radial-gradient(circle_at_38%_35%,_#4ade80_0%,_#15803d_36%,_#052e16_78%,_#020617_100%)]">
                {/* Stylized subtle glow shapes */}
                <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-emerald-300/20 blur-3xl" />
                <div className="pointer-events-none absolute bottom-0 left-1/4 w-96 h-48 rounded-full bg-cyan-400/15 blur-3xl" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15">
                  <WindowsLogo className="w-48 h-48 text-white" />
                </div>

                {/* Desktop Icons Grid */}
                <div className="relative z-10 p-4 grid grid-cols-2 sm:grid-cols-1 gap-2 w-fit">
                  {desktopIcons.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openApp(item.id)}
                      className="w-[82px] py-2 px-1 rounded-lg hover:bg-white/15 active:bg-white/25 flex flex-col items-center gap-1 transition-colors"
                    >
                      <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${item.color} shadow-lg flex items-center justify-center`}>
                        {item.icon}
                      </div>
                      <span className="text-[10.5px] font-medium text-white drop-shadow text-center leading-tight">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Active Floating Window */}
                {activeApp && (
                  <div
                    className={`absolute z-20 flex flex-col rounded-xl overflow-hidden border border-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.65)] bg-[#141923] text-white ${
                      maximized ? 'inset-1.5' : 'inset-3 sm:inset-x-16 sm:inset-y-5'
                    }`}
                  >
                    {/* Window Titlebar */}
                    <div className="shrink-0 h-9 px-3 bg-[#0f141c] border-b border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span className={`w-4 h-4 rounded bg-gradient-to-br ${appMeta(activeApp).color} flex items-center justify-center`}>
                          <Globe className="w-2.5 h-2.5 text-white" />
                        </span>
                        <span>
                          {activeApp === 'kalidade'
                            ? 'Kalidade — https://kalidade.vercel.app'
                            : appMeta(activeApp).label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setActiveApp(null)}
                          className="w-7 h-6 rounded hover:bg-white/10 flex items-center justify-center"
                          title="Minimizar"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMaximized((m) => !m)}
                          className="w-7 h-6 rounded hover:bg-white/10 flex items-center justify-center"
                          title="Maximizar"
                        >
                          <Maximize2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => closeApp(activeApp)}
                          className="w-7 h-6 rounded hover:bg-red-500 flex items-center justify-center"
                          title="Fechar"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Window Body */}
                    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-950">
                      {/* 1. KALIDADE DIRECT IFRAME */}
                      {activeApp === 'kalidade' && (
                        <div className="flex-1 flex flex-col">
                          <div className="shrink-0 px-3 py-1.5 bg-[#1a2230] border-b border-white/10 flex items-center justify-between text-[11px]">
                            <span className="text-emerald-300 font-mono truncate">{KALIDADE_URL}</span>
                            <a
                              href={KALIDADE_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 font-semibold shrink-0"
                            >
                              <ExternalLink className="w-3 h-3" /> Abrir em nova aba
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

                      {/* 2. FULL BROWSER */}
                      {activeApp === 'browser' && (
                        <div className="flex-1 flex flex-col">
                          <div className="shrink-0 p-2 bg-[#1a2230] border-b border-white/10 flex flex-col gap-1.5">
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
                                className="p-1.5 rounded hover:bg-white/10"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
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
                                className="p-1.5 rounded hover:bg-white/10"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setBrowserNonce((n) => n + 1)}
                                className="p-1.5 rounded hover:bg-white/10"
                              >
                                <RotateCw className="w-3.5 h-3.5" />
                              </button>
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  navigateBrowser(browserDraft);
                                }}
                                className="flex-1 flex items-center gap-1 bg-slate-900 border border-white/15 rounded-full px-3 py-1"
                              >
                                <input
                                  type="text"
                                  value={browserDraft}
                                  onChange={(e) => setBrowserDraft(e.target.value)}
                                  placeholder="Digite um site ou pesquise..."
                                  className="flex-1 bg-transparent outline-none text-xs text-white"
                                />
                                <button type="submit" className="text-sky-400 hover:text-sky-300 text-xs font-semibold">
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
                                className="flex items-center gap-1 px-2 py-1 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-semibold whitespace-nowrap"
                                title="Alternar modo Direto / Proxy Kalidade / Proxy Local"
                              >
                                <Shield className="w-3 h-3" />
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
                                className="p-1.5 rounded hover:bg-white/10 text-slate-300"
                                title="Abrir site real em nova aba"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                            <div className="flex items-center gap-1.5 overflow-x-auto">
                              {BOOKMARKS.map((bm) => (
                                <button
                                  key={bm.label}
                                  type="button"
                                  onClick={() => navigateBrowser(bm.url, bm.mode)}
                                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] text-slate-200 whitespace-nowrap"
                                >
                                  {bm.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <iframe
                            ref={browserIframeRef}
                            key={`${browserUrl}-${browserMode}-${browserNonce}`}
                            title="PC Browser"
                            src={browserIframeSrc}
                            sandbox={browserSandbox}
                            referrerPolicy="no-referrer"
                            className="w-full flex-1 border-0 bg-white"
                          />
                        </div>
                      )}

                      {/* 3. YOUTUBE DESKTOP APP */}
                      {activeApp === 'youtube' && (
                        <div className="flex-1 flex flex-col overflow-hidden bg-[#0f0f0f]">
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void searchYouTube(ytQuery);
                            }}
                            className="shrink-0 p-2 border-b border-white/10 flex items-center gap-2"
                          >
                            <span className="text-red-500 font-bold text-xs px-1">YouTube</span>
                            <input
                              type="text"
                              value={ytQuery}
                              onChange={(e) => setYtQuery(e.target.value)}
                              className="flex-1 bg-[#222] border border-white/15 rounded-full px-3 py-1 text-xs outline-none text-white"
                              placeholder="Pesquisar vídeos..."
                            />
                            <button type="submit" className="px-3 py-1 rounded-full bg-red-600 text-xs font-semibold">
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
                              <div className="shrink-0 p-2 bg-[#161616] flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold truncate">{ytPlaying.title}</span>
                                <button
                                  type="button"
                                  onClick={() => setYtPlaying(null)}
                                  className="px-2.5 py-1 rounded bg-white/15 text-xs"
                                >
                                  Voltar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                              {ytLoading && <div className="col-span-full text-center text-xs text-slate-400 py-8">Buscando vídeos...</div>}
                              {!ytLoading &&
                                ytVideos.map((v) => (
                                  <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => setYtPlaying(v)}
                                    className="text-left rounded-lg overflow-hidden bg-[#1b1b1b] hover:bg-[#262626] transition-colors"
                                  >
                                    <img src={v.thumbnail} alt={v.title} className="w-full aspect-video object-cover" />
                                    <div className="p-2">
                                      <div className="text-[11px] font-semibold line-clamp-2">{v.title}</div>
                                      <div className="text-[9.5px] text-slate-400 mt-0.5 truncate">{v.channel}</div>
                                    </div>
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 4. NOTEPAD */}
                      {activeApp === 'notepad' && (
                        <textarea
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          className="flex-1 w-full bg-[#111827] text-slate-100 p-4 font-mono text-sm outline-none resize-none"
                          placeholder="Escreva suas anotações..."
                        />
                      )}

                      {/* 5. CALCULATOR */}
                      {activeApp === 'calc' && (
                        <div className="flex-1 bg-[#1b1f27] flex flex-col justify-end p-5 max-w-xs w-full mx-auto">
                          <div className="text-right text-3xl font-light pb-4 truncate font-mono">{calcDisp}</div>
                          <div className="grid grid-cols-4 gap-2">
                            {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', 'C', '+'].map((k) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => handleCalcPress(k)}
                                className={`h-11 rounded-lg text-sm font-semibold ${
                                  ['C', '/', '*', '-', '+'].includes(k)
                                    ? 'bg-slate-700 hover:bg-slate-600 text-white'
                                    : 'bg-slate-800 hover:bg-slate-700 text-white'
                                }`}
                              >
                                {k}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => handleCalcPress('=')}
                              className="col-span-4 h-11 rounded-lg text-base font-bold bg-sky-500 hover:bg-sky-400 text-slate-950"
                            >
                              =
                            </button>
                          </div>
                        </div>
                      )}

                      {/* 6. PC SPECS (GT 710!) */}
                      {activeApp === 'specs' && (
                        <div className="flex-1 p-5 overflow-y-auto bg-[#0f172a]">
                          <div className="flex items-center gap-3 mb-4">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-lime-500 to-green-700 flex items-center justify-center">
                              <Cpu className="w-6 h-6 text-white" />
                            </div>
                            <div>
                              <h3 className="text-base font-bold">PC Gamer BlocoCraft</h3>
                              <p className="text-xs text-slate-400">Setup idêntico ao da sua foto</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            {[
                              ['Placa de Vídeo (GPU)', 'NVIDIA GeForce GT 710 2GB DDR3 (na caixa!)'],
                              ['Gabinete', 'HP Pavilion Preto & Prata'],
                              ['Controles', 'Controle PS2 DualShock + Gamepad USB'],
                              ['Áudio', 'Par de Caixinhas RGB Stereo (ativas!)'],
                              ['Mesa', 'Vidro Fumê Escuro (2 blocos) c/ base central'],
                              ['Site Principal', 'https://kalidade.vercel.app'],
                            ].map(([label, val]) => (
                              <div key={label} className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <div className="text-slate-400 text-[10px] uppercase tracking-wider">{label}</div>
                                <div className="text-white font-semibold mt-1">{val}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 7. CMD TERMINAL */}
                      {activeApp === 'cmd' && (
                        <div className="flex-1 bg-black p-3 font-mono text-xs text-emerald-400 flex flex-col overflow-hidden">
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
                            className="shrink-0 pt-2 border-t border-emerald-900 flex items-center gap-1"
                          >
                            <span>C:\Users\BlocoCraft&gt;</span>
                            <input
                              type="text"
                              value={cmdInput}
                              onChange={(e) => setCmdInput(e.target.value)}
                              className="flex-1 bg-transparent outline-none text-emerald-300"
                              autoFocus
                            />
                          </form>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Start Menu */}
                {startOpen && (
                  <div className="absolute bottom-2 left-2 z-30 w-72 rounded-xl bg-[#101826]/95 backdrop-blur-xl border border-white/20 p-3 shadow-2xl">
                    <div className="text-xs font-bold text-slate-300 mb-2">Aplicativos Fixados</div>
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {desktopIcons.slice(0, 6).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openApp(item.id)}
                          className="p-2 rounded-lg hover:bg-white/10 flex flex-col items-center gap-1"
                        >
                          <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${item.color} flex items-center justify-center`}>
                            {item.icon}
                          </div>
                          <span className="text-[10px] text-white truncate w-full text-center">{item.label}</span>
                        </button>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                      <span className="text-[11px] text-slate-300 font-medium">BlocoCraft PC</span>
                      <button
                        type="button"
                        onClick={onShutdown}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/35 text-red-300 text-xs font-semibold"
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>Desligar PC</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Windows Taskbar */}
              <div className="shrink-0 h-11 bg-[#0b1019]/95 border-t border-white/15 px-2 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setStartOpen((v) => !v)}
                    className={`w-9 h-8 rounded-lg flex items-center justify-center transition-colors ${
                      startOpen ? 'bg-white/20 text-[#00a4ef]' : 'hover:bg-white/10 text-[#00a4ef]'
                    }`}
                    title="Menu Iniciar"
                  >
                    <WindowsLogo className="w-4 h-4" />
                  </button>
                  <div className="w-px h-5 bg-white/15 mx-1" />
                  {openApps.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveApp(id)}
                      className={`h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs transition-colors ${
                        activeApp === id ? 'bg-white/20 text-white font-semibold' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full bg-gradient-to-br ${appMeta(id).color}`} />
                      <span className="hidden sm:inline">{appMeta(id).label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 text-slate-300 text-[11px] pr-1">
                  <Wifi className="w-3.5 h-3.5 hidden sm:block" />
                  <Volume2 className="w-3.5 h-3.5 hidden sm:block" />
                  <div className="text-right leading-tight tabular-nums">
                    <div>{now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
                    <div className="text-[9px] text-slate-400">{now.toLocaleDateString('pt-BR')}</div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
