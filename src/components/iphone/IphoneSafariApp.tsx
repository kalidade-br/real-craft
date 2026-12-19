import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ExternalLink,
  Globe,
  Lock,
  Plus,
  RotateCw,
  Shield,
  X,
} from 'lucide-react';
import { soundManager } from '../../game/sound';
import { IosKeyboard } from '../IosKeyboard';

export type SafariProxyMode = 'kalidade' | 'local' | 'direct';

const KALIDADE_PROXY = 'https://api-kalidade.vercel.app/api/proxy.js?url=';
const HISTORY_KEY = 'blococraft_ios_safari_hist_v1';

interface SafariTab {
  id: number;
  url: string; // '' means Start Page
  title: string;
  history: string[];
  histIdx: number;
}

interface QuickSite {
  name: string;
  url: string;
  color: string;
  letter: string;
}

const QUICK_SITES: QuickSite[] = [
  { name: 'Google', url: 'https://www.google.com', color: 'from-blue-500 to-cyan-500', letter: 'G' },
  { name: 'Instagram', url: 'https://www.instagram.com', color: 'from-pink-500 via-rose-500 to-amber-400', letter: 'IG' },
  { name: 'Wikipedia', url: 'https://pt.wikipedia.org', color: 'from-slate-600 to-slate-800', letter: 'W' },
  { name: 'G1', url: 'https://g1.globo.com', color: 'from-red-600 to-rose-700', letter: 'g1' },
  { name: 'TikTok', url: 'https://www.tiktok.com', color: 'from-slate-900 to-pink-600', letter: 'TT' },
  { name: 'X', url: 'https://x.com', color: 'from-slate-800 to-black', letter: '𝕏' },
  { name: 'GitHub', url: 'https://github.com', color: 'from-indigo-600 to-slate-900', letter: 'GH' },
  { name: 'Twitch', url: 'https://www.twitch.tv', color: 'from-purple-600 to-violet-800', letter: 'Tw' },
];

function sanitizeTargetUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  // Treat plain text without dot/protocol as a search query on Google
  const looksLikeUrl =
    /^https?:\/\//i.test(raw) || (!raw.includes(' ') && raw.includes('.'));
  if (!looksLikeUrl) {
    return `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
  }
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function loadHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string').slice(0, 20) : [];
  } catch {
    return [];
  }
}

interface IphoneSafariAppProps {
  dark: boolean;
  defaultProxyMode: SafariProxyMode;
  initialUrl?: string;
  onKeyboardVisibleChange?: (visible: boolean) => void;
}

export function IphoneSafariApp({
  dark,
  defaultProxyMode,
  initialUrl,
  onKeyboardVisibleChange,
}: IphoneSafariAppProps) {
  const [proxyMode, setProxyMode] = useState<SafariProxyMode>(defaultProxyMode);
  const [tabs, setTabs] = useState<SafariTab[]>(() => {
    const startUrl = initialUrl ? sanitizeTargetUrl(initialUrl) ?? '' : '';
    return [
      {
        id: 1,
        url: startUrl,
        title: startUrl ? getHostname(startUrl) : 'Início',
        history: startUrl ? [startUrl] : [],
        histIdx: startUrl ? 0 : -1,
      },
    ];
  });
  const [activeTabId, setActiveTabId] = useState(1);
  const [showTabsOverview, setShowTabsOverview] = useState(false);
  const [addressDraft, setAddressDraft] = useState('');
  const [editingAddress, setEditingAddress] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [recentUrls, setRecentUrls] = useState<string[]>(() => loadHistory());
  const [showProxyMenu, setShowProxyMenu] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  useEffect(() => {
    setProxyMode(defaultProxyMode);
  }, [defaultProxyMode]);

  useEffect(() => {
    onKeyboardVisibleChange?.(editingAddress);
    return () => onKeyboardVisibleChange?.(false);
  }, [editingAddress, onKeyboardVisibleChange]);

  const navigate = (rawInput: string) => {
    const clean = sanitizeTargetUrl(rawInput);
    if (!clean) return;
    soundManager.playRemoteOk();
    setEditingAddress(false);
    setShowTabsOverview(false);
    setShowProxyMenu(false);
    setAddressDraft(clean);

    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const base = t.history.slice(0, t.histIdx + 1);
        const nextHist = [...base, clean].slice(-25);
        return {
          ...t,
          url: clean,
          title: getHostname(clean),
          history: nextHist,
          histIdx: nextHist.length - 1,
        };
      })
    );

    setRecentUrls((prev) => {
      const next = [clean, ...prev.filter((u) => u !== clean)].slice(0, 16);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Listen to safe navigation messages strictly from the active Safari sandboxed iframe
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
      const data = e.data as { source?: string; type?: string; url?: string } | null;
      if (!data || data.source !== 'blococraft-safari' || data.type !== 'navigate' || typeof data.url !== 'string') {
        return;
      }
      const safe = sanitizeTargetUrl(data.url);
      if (safe) navigate(safe);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  });

  const goBack = () => {
    if (activeTab.histIdx <= 0) {
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id ? { ...t, url: '', title: 'Início', histIdx: -1 } : t))
      );
      return;
    }
    soundManager.playRemoteClick();
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const nextIdx = Math.max(0, t.histIdx - 1);
        const nextUrl = t.history[nextIdx];
        return { ...t, url: nextUrl, title: getHostname(nextUrl), histIdx: nextIdx };
      })
    );
  };

  const goForward = () => {
    if (activeTab.histIdx >= activeTab.history.length - 1) return;
    soundManager.playRemoteClick();
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const nextIdx = Math.min(t.history.length - 1, t.histIdx + 1);
        const nextUrl = t.history[nextIdx];
        return { ...t, url: nextUrl, title: getHostname(nextUrl), histIdx: nextIdx };
      })
    );
  };

  const createNewTab = () => {
    soundManager.playRemoteClick();
    const nextId = Date.now();
    setTabs((prev) => [...prev, { id: nextId, url: '', title: 'Início', history: [], histIdx: -1 }]);
    setActiveTabId(nextId);
    setShowTabsOverview(false);
    setAddressDraft('');
  };

  const closeTab = (id: number) => {
    soundManager.playRemoteClick();
    setTabs((prev) => {
      if (prev.length === 1) {
        return [{ id: 1, url: '', title: 'Início', history: [], histIdx: -1 }];
      }
      const next = prev.filter((t) => t.id !== id);
      if (activeTabId === id) setActiveTabId(next[next.length - 1].id);
      return next;
    });
  };

  const buildIframeSrc = (url: string): string => {
    if (proxyMode === 'kalidade') return `${KALIDADE_PROXY}${encodeURIComponent(url)}`;
    if (proxyMode === 'local') return `/api/web-proxy?url=${encodeURIComponent(url)}`;
    return url;
  };

  const bg = dark ? 'bg-[#1c1c1e] text-white' : 'bg-[#f2f2f7] text-slate-900';
  const barBg = dark ? 'bg-[#2c2c2e]/95 border-white/10' : 'bg-white/95 border-black/10';
  const subText = dark ? 'text-white/55' : 'text-slate-500';
  const modeLabel =
    proxyMode === 'kalidade'
      ? 'Proxy Kalidade'
      : proxyMode === 'local'
      ? 'Proxy Local'
      : 'Direto';

  const iframeSandbox =
    proxyMode === 'direct'
      ? 'allow-scripts allow-same-origin allow-forms allow-popups'
      : 'allow-scripts allow-forms allow-popups';

  return (
    <div className={`flex flex-col h-full w-full relative overflow-hidden ${bg}`}>
      {/* Subtle Proxy Mode Indicator / Switcher Strip */}
      <div className={`shrink-0 px-2 py-1 flex items-center justify-between border-b text-[9.5px] ${barBg}`}>
        <button
          type="button"
          onClick={() => setShowProxyMenu((v) => !v)}
          className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0a84ff]/15 text-[#0a84ff] font-semibold"
          title="Escolher modo de conexão"
        >
          <Shield className="w-2.5 h-2.5" />
          <span>{modeLabel}</span>
        </button>

        <div className="flex items-center gap-1.5">
          {activeTab.url && (
            <a
              href={activeTab.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-white/10 ${subText}`}
              title="Abrir site real em nova aba (recomendado para login no Instagram)"
            >
              <ExternalLink className="w-2.5 h-2.5" />
              <span>Real</span>
            </a>
          )}
        </div>
      </div>

      {/* Proxy Mode Selector Dropdown */}
      {showProxyMenu && (
        <div
          className={`absolute top-8 left-2 right-2 z-40 rounded-xl border p-2 shadow-2xl ${
            dark ? 'bg-[#2c2c2e] border-white/15 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="text-[10px] font-bold mb-1.5 flex items-center justify-between">
            <span>Modo de Navegação</span>
            <button type="button" onClick={() => setShowProxyMenu(false)}>
              <X className="w-3.5 h-3.5 opacity-60" />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {[
              { id: 'kalidade' as SafariProxyMode, title: 'Proxy Kalidade', desc: 'api-kalidade.vercel.app (sites bloqueados)' },
              { id: 'local' as SafariProxyMode, title: 'Proxy Local', desc: 'Proxy interno seguro com sandbox' },
              { id: 'direct' as SafariProxyMode, title: 'Direto (Sem Proxy)', desc: 'Carrega direto do site real' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundManager.playRemoteClick();
                  setProxyMode(opt.id);
                  setShowProxyMenu(false);
                  setReloadNonce((n) => n + 1);
                }}
                className={`text-left px-2.5 py-1.5 rounded-lg border text-[10px] ${
                  proxyMode === opt.id
                    ? 'bg-[#0a84ff]/20 border-[#0a84ff] text-[#0a84ff]'
                    : dark
                    ? 'border-white/10 hover:bg-white/5'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-bold">{opt.title}</div>
                <div className={`text-[9px] ${subText}`}>{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Viewport */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        {showTabsOverview ? (
          <div className="h-full overflow-y-auto p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-bold">{tabs.length} aba(s)</span>
              <button
                type="button"
                onClick={createNewTab}
                className="flex items-center gap-1 px-2 py-1 rounded-full bg-[#0a84ff] text-white text-[10px] font-semibold"
              >
                <Plus className="w-3 h-3" /> Nova aba
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {tabs.map((t) => (
                <div
                  key={t.id}
                  onClick={() => {
                    setActiveTabId(t.id);
                    setShowTabsOverview(false);
                  }}
                  className={`rounded-xl border p-2.5 cursor-pointer relative ${
                    t.id === activeTabId
                      ? 'border-[#0a84ff] bg-[#0a84ff]/10'
                      : dark
                      ? 'border-white/15 bg-white/5'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(t.id);
                    }}
                    className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-black/40 text-white flex items-center justify-center"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                  <div className="text-[11px] font-bold truncate pr-4">{t.title}</div>
                  <div className={`text-[9px] truncate mt-0.5 ${subText}`}>
                    {t.url || 'Página inicial'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : activeTab.url ? (
          <div className="w-full h-full flex flex-col bg-white">
            <iframe
              ref={iframeRef}
              key={`${activeTab.id}-${activeTab.url}-${proxyMode}-${reloadNonce}`}
              title={`Safari - ${activeTab.title}`}
              src={buildIframeSrc(activeTab.url)}
              sandbox={iframeSandbox}
              referrerPolicy="no-referrer"
              className="w-full flex-1 border-0 bg-white"
            />
            {activeTab.url.includes('instagram.com') && (
              <div className="shrink-0 bg-slate-900/95 text-white px-2.5 py-1.5 flex items-center justify-between gap-2 text-[9px]">
                <span className="truncate">Login do Instagram bloqueado em frames?</span>
                <a
                  href={activeTab.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 px-2 py-0.5 rounded bg-gradient-to-r from-pink-500 to-amber-500 text-white font-bold"
                >
                  Abrir real
                </a>
              </div>
            )}
          </div>
        ) : (
          /* iOS Safari Start Page */
          <div className="h-full overflow-y-auto px-3 pt-4 pb-3">
            <div className="text-center mb-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#29b6f6] to-[#0a84ff] mx-auto flex items-center justify-center shadow-lg mb-1.5">
                <Globe className="w-5 h-5 text-white" />
              </div>
              <div className="text-[14px] font-bold tracking-tight">Safari</div>
              <div className={`text-[9.5px] ${subText}`}>
                Navegue com {modeLabel} ou toque em &quot;Real&quot;
              </div>
            </div>

            <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-1.5 px-0.5">
              Favoritos
            </div>
            <div className="grid grid-cols-4 gap-2.5 mb-4">
              {QUICK_SITES.map((site) => (
                <button
                  key={site.name}
                  type="button"
                  onClick={() => navigate(site.url)}
                  className="flex flex-col items-center gap-1 group"
                >
                  <div
                    className={`w-11 h-11 rounded-[12px] bg-gradient-to-br ${site.color} text-white font-bold text-[14px] flex items-center justify-center shadow-md group-active:scale-95 transition-transform`}
                  >
                    {site.letter}
                  </div>
                  <span className="text-[9px] font-medium truncate w-full text-center">{site.name}</span>
                </button>
              ))}
            </div>

            {recentUrls.length > 0 && (
              <>
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-1.5 px-0.5">
                  Recentes
                </div>
                <div className={`rounded-xl overflow-hidden border ${dark ? 'bg-[#2c2c2e] border-white/10' : 'bg-white border-slate-200'}`}>
                  {recentUrls.slice(0, 5).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => navigate(u)}
                      className={`w-full px-2.5 py-2 flex items-center gap-2 text-left text-[10.5px] border-b last:border-b-0 ${
                        dark ? 'border-white/10 hover:bg-white/5' : 'border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <Bookmark className="w-3 h-3 text-[#0a84ff] shrink-0" />
                      <span className="truncate flex-1">{getHostname(u)}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* iOS Bottom Address Pill & Navigation Bar */}
      <div className={`shrink-0 px-2 pt-1.5 pb-1.5 border-t ${barBg}`}>
        <button
          type="button"
          onClick={() => {
            soundManager.playRemoteClick();
            setAddressDraft(activeTab.url);
            setEditingAddress(true);
          }}
          className={`w-full h-8 rounded-xl px-2.5 flex items-center justify-between text-[11px] mb-1.5 shadow-inner ${
            dark ? 'bg-[#1c1c1e] text-white' : 'bg-slate-200/80 text-slate-900'
          }`}
        >
          <Lock className={`w-3 h-3 shrink-0 mr-1.5 ${activeTab.url ? 'text-emerald-400' : 'opacity-40'}`} />
          <span className="truncate flex-1 text-center">
            {editingAddress
              ? addressDraft || 'Digite um site ou pesquise...'
              : activeTab.url
              ? getHostname(activeTab.url)
              : 'Buscar ou digitar site'}
            {editingAddress && (
              <span className="inline-block w-[1.5px] h-3 bg-[#0a84ff] ml-0.5 align-middle animate-pulse" />
            )}
          </span>
          {editingAddress && addressDraft ? (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                setAddressDraft('');
              }}
              className="ml-1 opacity-60 hover:opacity-100"
            >
              <X className="w-3 h-3" />
            </span>
          ) : (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                soundManager.playRemoteClick();
                setReloadNonce((n) => n + 1);
              }}
              className="ml-1 opacity-60 hover:opacity-100"
            >
              <RotateCw className="w-3 h-3" />
            </span>
          )}
        </button>

        {!editingAddress && (
          <div className="flex items-center justify-around text-[#0a84ff]">
            <button
              type="button"
              onClick={goBack}
              className={`p-1 ${activeTab.url ? 'opacity-100' : 'opacity-30'}`}
              title="Voltar"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goForward}
              className={`p-1 ${activeTab.histIdx < activeTab.history.length - 1 ? 'opacity-100' : 'opacity-30'}`}
              title="Avançar"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setTabs((prev) =>
                  prev.map((t) => (t.id === activeTab.id ? { ...t, url: '', title: 'Início' } : t))
                );
              }}
              className="p-1"
              title="Favoritos / Início"
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowTabsOverview((v) => !v)}
              className="px-1.5 h-5 rounded border border-[#0a84ff] text-[9.5px] font-bold flex items-center justify-center"
              title="Abas"
            >
              {tabs.length}
            </button>
          </div>
        )}
      </div>

      {/* Complete iOS Keyboard with Emojis */}
      <IosKeyboard
        visible={editingAddress}
        dark={dark}
        returnLabel="Ir"
        onInsert={(txt) => setAddressDraft((d) => (d + txt).slice(0, 300))}
        onBackspace={() => setAddressDraft((d) => d.slice(0, -1))}
        onSubmit={() => navigate(addressDraft)}
        onClose={() => setEditingAddress(false)}
      />
    </div>
  );
}
