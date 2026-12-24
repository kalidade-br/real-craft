import { useEffect, useState } from 'react';
import {
  Battery,
  Briefcase,
  Calculator,
  Clock,
  Compass,
  Flame,
  Landmark,
  MessageCircle,
  NotebookPen,
  Play,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Signal,
  Wifi,
  X,
} from 'lucide-react';
import type {
  BankAccountState,
  BankId,
  MarketOrderReceipt,
  PantryItem,
  PendingPixPayment,
  PixTransactionRecord,
  ShortVideoItem,
  WhatsAppMsg,
} from '../game/economyTypes';
import type { RemotePlayerState } from '../game/multiplayerTypes';
import { soundManager } from '../game/sound';
import { IphoneBankApp } from './iphone/IphoneBankApp';
import {
  IPHONE_WALLPAPERS,
  IphoneCalculatorApp,
  IphoneClockApp,
  IphoneNotesApp,
  IphoneSettingsApp,
} from './iphone/IphoneMiniApps';
import { IphoneSafariApp, SafariProxyMode } from './iphone/IphoneSafariApp';
import { IphoneShortsApp } from './iphone/IphoneShortsApp';
import { IphoneWalletPantryApp } from './iphone/IphoneWalletPantryApp';
import { IphoneWhatsAppApp } from './iphone/IphoneWhatsAppApp';
import { IphoneYouTubeApp } from './iphone/IphoneYouTubeApp';
import { IphonePolice190App } from './iphone/IphonePolice190App';
import { IphoneJobsApp } from './iphone/IphoneJobsApp';
import type { ActiveShiftTask, JobId, JobsPersistedState } from '../game/jobsSystem';
import type { NearbyCitizenOption, PoliceCallSnapshot } from '../game/npcCity3D';

export type PhoneAppId =
  | null
  | 'bank'
  | 'whatsapp'
  | 'tiktok'
  | 'pantry'
  | 'safari'
  | 'youtube'
  | 'instagram'
  | 'notes'
  | 'calculator'
  | 'clock'
  | 'police190'
  | 'jobs'
  | 'settings';

type BootStage = 'boot' | 'lock' | 'home';

const PHONE_PREFS_KEY = 'blococraft_ios_prefs_v1';

interface PhonePrefs {
  dark: boolean;
  wallpaperId: string;
  defaultProxyMode: SafariProxyMode;
}

function loadPhonePrefs(): PhonePrefs {
  try {
    const raw = localStorage.getItem(PHONE_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PhonePrefs>;
      return {
        dark: typeof parsed.dark === 'boolean' ? parsed.dark : true,
        wallpaperId: typeof parsed.wallpaperId === 'string' ? parsed.wallpaperId : 'pearl',
        defaultProxyMode:
          parsed.defaultProxyMode === 'local' || parsed.defaultProxyMode === 'direct'
            ? parsed.defaultProxyMode
            : 'kalidade',
      };
    }
  } catch {
    // ignore
  }
  return { dark: true, wallpaperId: 'pearl', defaultProxyMode: 'kalidade' };
}

function AppleLogo({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 384 512" fill="currentColor" className={className} aria-label="Apple">
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </svg>
  );
}

interface IphoneOverlayProps {
  onClose: () => void;
  onCastToTv?: (id: string, title: string) => boolean;
  initialApp?: PhoneAppId;
  initialBankTab?: 'home' | 'transfer' | 'scan' | 'receive' | 'banks' | 'history';
  account: BankAccountState;
  transactions: PixTransactionRecord[];
  whatsappMessages: WhatsAppMsg[];
  remotePlayers: RemotePlayerState[];
  pantry: PantryItem[];
  orders: MarketOrderReceipt[];
  pendingPixPayment: PendingPixPayment | null;
  bannerNotice?: string | null;
  onSwitchBank: (bankId: BankId) => void;
  onSendPix: (toNick: string, toBank: BankId, amount: number, desc: string) => Promise<{ ok: boolean; error?: string }>;
  onPayPendingPix: (bankId: BankId) => Promise<{ ok: boolean; error?: string }>;
  onDismissPendingPix: () => void;
  onOpenAtmHint: () => void;
  onSendWhatsApp: (msg: { roomId: string; text: string; msgType?: WhatsAppMsg['msgType']; metaLabel?: string }) => void;
  onStartDirectCall?: (playerId: string, name: string) => void;
  onConsumePantryItem: (productId: string) => void;
  policeCallStatus?: PoliceCallSnapshot;
  nearbyCitizens?: NearbyCitizenOption[];
  onRefreshCitizens?: () => void;
  onDispatchPolice190?: (opts: { reason: string; customText: string; suspectNpcId?: string | null }) => void;
  jobsState?: JobsPersistedState;
  activeShiftTask?: ActiveShiftTask | null;
  onHireJob?: (jobId: JobId) => void;
  onQuitJob?: () => void;
  onStartShiftTask?: (task: ActiveShiftTask) => void;
  onClaimShiftTask?: () => void;
}

export function IphoneOverlay({
  onClose,
  onCastToTv,
  initialApp = null,
  initialBankTab,
  account,
  transactions,
  whatsappMessages,
  remotePlayers,
  pantry,
  orders,
  pendingPixPayment,
  bannerNotice,
  onSwitchBank,
  onSendPix,
  onPayPendingPix,
  onDismissPendingPix,
  onOpenAtmHint,
  onSendWhatsApp,
  onStartDirectCall,
  onConsumePantryItem,
  policeCallStatus,
  nearbyCitizens = [],
  onRefreshCitizens,
  onDispatchPolice190,
  jobsState,
  activeShiftTask = null,
  onHireJob,
  onQuitJob,
  onStartShiftTask,
  onClaimShiftTask,
}: IphoneOverlayProps) {
  const [prefs, setPrefs] = useState<PhonePrefs>(() => loadPhonePrefs());
  const [stage, setStage] = useState<BootStage>(initialApp ? 'home' : 'boot');
  const [bootProgress, setBootProgress] = useState(0);
  const [activeApp, setActiveApp] = useState<PhoneAppId>(initialApp);
  const [bankTabHint, setBankTabHint] = useState<'home' | 'transfer' | 'scan' | 'receive' | 'banks' | 'history' | undefined>(initialBankTab);
  const [now, setNow] = useState(() => new Date());
  const [playingInfo, setPlayingInfo] = useState<{ title: string; channel: string } | null>(null);
  const [kbActive, setKbActive] = useState(false);

  useEffect(() => {
    if (initialApp) {
      setStage('home');
      setActiveApp(initialApp);
      setBankTabHint(initialBankTab);
    }
  }, [initialApp, initialBankTab]);

  useEffect(() => {
    try {
      localStorage.setItem(PHONE_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (stage !== 'boot') return;
    setBootProgress(12);
    const t1 = window.setTimeout(() => setBootProgress(55), 320);
    const t2 = window.setTimeout(() => setBootProgress(92), 820);
    const t3 = window.setTimeout(() => setBootProgress(100), 1150);
    const t4 = window.setTimeout(() => setStage('lock'), 1400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [stage]);

  const handleReboot = () => {
    soundManager.playRemoteClick();
    setActiveApp(null);
    setPlayingInfo(null);
    setBootProgress(0);
    setStage('boot');
  };

  const handleHomeIndicator = () => {
    soundManager.playRemoteBack();
    if (stage === 'lock') {
      setStage('home');
      return;
    }
    if (activeApp) {
      setActiveApp(null);
      setKbActive(false);
    }
  };

  const wp = IPHONE_WALLPAPERS.find((w) => w.id === prefs.wallpaperId) ?? IPHONE_WALLPAPERS[0];
  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  const isLightWallpaper = wp.id === 'pearl';
  const statusTextClass =
    activeApp === null
      ? isLightWallpaper
        ? 'text-slate-900'
        : 'text-white'
      : activeApp === 'calculator' || activeApp === 'clock' || activeApp === 'bank' || activeApp === 'tiktok' || activeApp === 'pantry' || prefs.dark
      ? 'text-white'
      : 'text-slate-900';

  const apps: Array<{
    id: Exclude<PhoneAppId, null>;
    label: string;
    bg: string;
    badge?: number;
    renderIcon: () => React.ReactNode;
  }> = [
    {
      id: 'bank',
      label: 'PIX Bank',
      bg: 'bg-gradient-to-br from-[#820ad1] via-[#5b0da3] to-[#32bcad]',
      badge: pendingPixPayment ? 1 : undefined,
      renderIcon: () => <Landmark className="w-6 h-6 text-white" />,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      bg: 'bg-gradient-to-b from-[#25d366] to-[#128c7e]',
      renderIcon: () => <MessageCircle className="w-6 h-6 text-white fill-white" />,
    },
    {
      id: 'tiktok',
      label: 'TikTok',
      bg: 'bg-gradient-to-br from-black via-[#111827] to-[#fe2c55]',
      renderIcon: () => <Flame className="w-6 h-6 text-[#25f4ee]" />,
    },
    {
      id: 'pantry',
      label: 'Compras',
      bg: 'bg-gradient-to-br from-[#1d4ed8] to-[#facc15]',
      badge: pantry.reduce((s, p) => s + p.qty, 0) || undefined,
      renderIcon: () => <ShoppingBag className="w-6 h-6 text-white" />,
    },
    {
      id: 'safari',
      label: 'Safari',
      bg: 'bg-gradient-to-br from-[#38bdf8] via-[#0ea5e9] to-[#2563eb]',
      renderIcon: () => <Compass className="w-6 h-6 text-white" />,
    },
    {
      id: 'youtube',
      label: 'YouTube',
      bg: 'bg-white',
      renderIcon: () => (
        <div className="w-7 h-5 rounded-[5px] bg-[#ff0000] flex items-center justify-center shadow-sm">
          <Play className="w-3 h-3 text-white fill-white ml-0.5" />
        </div>
      ),
    },
    {
      id: 'instagram',
      label: 'Instagram',
      bg: 'bg-gradient-to-tr from-[#feda75] via-[#d62976] to-[#4f5bd5]',
      renderIcon: () => (
        <div className="w-6 h-6 rounded-[7px] border-2 border-white flex items-center justify-center relative">
          <div className="w-2.5 h-2.5 rounded-full border-2 border-white" />
          <div className="w-1 h-1 rounded-full bg-white absolute top-0.5 right-0.5" />
        </div>
      ),
    },
    {
      id: 'notes',
      label: 'Notas',
      bg: 'bg-gradient-to-b from-[#fde047] via-[#fef9c3] to-white',
      renderIcon: () => <NotebookPen className="w-6 h-6 text-amber-600" />,
    },
    {
      id: 'calculator',
      label: 'Calculadora',
      bg: 'bg-gradient-to-b from-[#2c2c2e] to-[#0c0c0e]',
      renderIcon: () => <Calculator className="w-6 h-6 text-[#ff9f0a]" />,
    },
    {
      id: 'clock',
      label: 'Relógio',
      bg: 'bg-black',
      renderIcon: () => <Clock className="w-6 h-6 text-white" />,
    },
    {
      id: 'police190',
      label: '190 PM',
      bg: 'bg-gradient-to-br from-[#dc2626] via-[#7f1d1d] to-[#1e3a8a]',
      badge:
        policeCallStatus && policeCallStatus.status !== 'idle' && policeCallStatus.status !== 'jailed'
          ? 1
          : undefined,
      renderIcon: () => <ShieldAlert className="w-6 h-6 text-white" />,
    },
    {
      id: 'jobs',
      label: 'Empregos',
      bg: 'bg-gradient-to-br from-[#10b981] via-[#047857] to-[#0f172a]',
      badge: activeShiftTask?.status === 'ready_to_claim' ? 1 : undefined,
      renderIcon: () => <Briefcase className="w-6 h-6 text-white" />,
    },
    {
      id: 'settings',
      label: 'Ajustes',
      bg: 'bg-gradient-to-b from-[#9ca3af] to-[#4b5563]',
      renderIcon: () => <Settings className="w-6 h-6 text-white" />,
    },
  ];

  const dockApps = [apps[0], apps[1], apps[2], apps[5]]; // PIX Bank, WhatsApp, TikTok, YouTube

  const handleShareShortToWhatsApp = (video: ShortVideoItem) => {
    onSendWhatsApp({
      roomId: 'global',
      text: `Assiste esse ${video.source === 'tiktok' ? 'TikTok' : 'Short'}: "${video.title}" ${video.externalUrl}`,
      msgType: 'video',
      metaLabel: video.title,
    });
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="fixed right-2.5 sm:right-5 top-1/2 -translate-y-1/2 z-30 flex items-center select-none pointer-events-auto"
    >
      <div className="relative flex items-center">
        {/* Left side hardware buttons */}
        <div className="w-[3px] h-5 bg-slate-400/90 rounded-l-sm absolute -left-[2.5px] top-[92px]" />
        <div className="w-[3px] h-9 bg-slate-400/90 rounded-l-sm absolute -left-[2.5px] top-[128px]" />
        <div className="w-[3px] h-9 bg-slate-400/90 rounded-l-sm absolute -left-[2.5px] top-[174px]" />

        {/* Right side Power button */}
        <button
          type="button"
          onClick={() => {
            soundManager.playRemoteClick();
            if (stage === 'lock') setStage('home');
            else if (stage === 'home') {
              setActiveApp(null);
              setStage('lock');
            }
          }}
          title="Botão lateral (bloquear/desbloquear)"
          className="w-[3.5px] h-14 bg-slate-400/95 hover:bg-slate-200 rounded-r-sm absolute -right-[3px] top-[140px] cursor-pointer"
        />

        {/* Metallic Frame */}
        <div className="w-[268px] sm:w-[290px] h-[545px] sm:h-[588px] max-h-[88vh] rounded-[42px] p-[5px] bg-gradient-to-br from-[#d4d8df] via-[#8e959e] to-[#cbd1d9] shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_0_0_1px_rgba(255,255,255,0.6)]">
          <div className="w-full h-full rounded-[37px] bg-black p-[4px] relative overflow-hidden">
            <div className={`w-full h-full rounded-[33px] overflow-hidden relative flex flex-col ${wp.style}`}>
              {stage !== 'boot' && activeApp === null && wp.image && (
                <img
                  src={wp.image}
                  alt="Papel de parede iPhone"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                />
              )}

              {stage === 'boot' ? (
                <div className="absolute inset-0 bg-black flex flex-col items-center justify-center z-50">
                  <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-3 right-3 w-7 h-7 rounded-full bg-white/10 text-white/70 hover:bg-white/20 flex items-center justify-center"
                    title="Fechar iPhone"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <AppleLogo className="w-16 h-16 text-white drop-shadow-[0_0_18px_rgba(255,255,255,0.25)] animate-pulse" />
                  <div className="w-28 h-[3px] rounded-full bg-white/20 mt-8 overflow-hidden">
                    <div
                      className="h-full bg-white rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${bootProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  {/* Status Bar + Dynamic Island */}
                  <div
                    className={`shrink-0 h-8 px-4 flex items-center justify-between relative z-30 ${statusTextClass}`}
                  >
                    <span className="text-[10.5px] font-bold tracking-tight tabular-nums">{timeStr}</span>

                    <button
                      type="button"
                      onClick={() => {
                        if (bannerNotice) setActiveApp('bank');
                        else if (playingInfo) setActiveApp('youtube');
                      }}
                      className={`h-[19px] bg-black rounded-full absolute left-1/2 -translate-x-1/2 top-1.5 flex items-center justify-center transition-all duration-300 px-2 ${
                        playingInfo || bannerNotice ? 'w-[116px] gap-1.5' : 'w-[74px]'
                      }`}
                    >
                      {bannerNotice ? (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                          <span className="text-[8px] font-semibold text-white truncate">{bannerNotice}</span>
                        </>
                      ) : playingInfo ? (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-[#ff3b30] animate-pulse shrink-0" />
                          <span className="text-[8px] font-semibold text-white truncate">{playingInfo.title}</span>
                        </>
                      ) : (
                        <div className="w-2 h-2 rounded-full bg-[#1a1a2e] border border-white/10 ml-auto mr-1" />
                      )}
                    </button>

                    <div className="flex items-center gap-1">
                      <Signal className="w-3 h-3" />
                      <Wifi className="w-3 h-3" />
                      <Battery className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Lock Screen */}
                  {stage === 'lock' && (
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playRemoteOk();
                        setStage('home');
                      }}
                      className="flex-1 relative z-20 flex flex-col items-center justify-between py-6 px-4 text-center cursor-pointer"
                    >
                      <div className={isLightWallpaper ? 'text-slate-900' : 'text-white drop-shadow'}>
                        <div className="text-[11px] font-semibold capitalize opacity-85">{dateStr}</div>
                        <div className="text-[54px] font-bold leading-none tracking-tight mt-1 tabular-nums">
                          {timeStr}
                        </div>
                      </div>

                      <div className="w-full flex flex-col items-center gap-2">
                        <div
                          className={`w-full rounded-2xl backdrop-blur-md px-3 py-2 text-left border ${
                            isLightWallpaper
                              ? 'bg-white/75 border-white/80 text-slate-900'
                              : 'bg-black/50 border-white/15 text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[9px] font-bold opacity-70">
                            <span>REALCRAFT OS • PIX</span>
                            <span>agora</span>
                          </div>
                          <div className="text-[10.5px] font-semibold mt-0.5">
                            Carteira: R$ {account.cashBalance.toFixed(2).replace('.', ',')} • Banco: R$ {account.bankBalance.toFixed(2).replace('.', ',')}
                          </div>
                        </div>
                        <div className={`text-[9.5px] font-semibold opacity-75 ${isLightWallpaper ? 'text-slate-900' : 'text-white'}`}>
                          Toque na tela para desbloquear
                        </div>
                      </div>
                    </button>
                  )}

                  {/* Home Screen */}
                  {stage === 'home' && activeApp === null && (
                    <div className="flex-1 relative z-20 flex flex-col justify-between px-3 pt-3 pb-2">
                      <div className="grid grid-cols-4 gap-x-2 gap-y-3">
                        {apps.map((app) => (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => {
                              soundManager.playRemoteClick();
                              setActiveApp(app.id);
                              if (app.id === 'bank') setBankTabHint(pendingPixPayment ? 'scan' : 'home');
                            }}
                            className="flex flex-col items-center gap-1 group relative"
                          >
                            <div
                              className={`w-[46px] h-[46px] rounded-[13px] ${app.bg} shadow-[0_6px_14px_rgba(0,0,0,0.22)] flex items-center justify-center group-active:scale-90 transition-transform relative`}
                            >
                              {app.renderIcon()}
                              {app.badge && app.badge > 0 && (
                                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center shadow">
                                  {app.badge}
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[8.8px] font-semibold truncate w-full text-center ${
                                isLightWallpaper ? 'text-slate-900' : 'text-white drop-shadow'
                              }`}
                            >
                              {app.label}
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col items-center gap-2">
                        <div
                          className={`w-full rounded-[22px] px-2.5 py-2 backdrop-blur-xl border flex items-center justify-around shadow-lg ${
                            isLightWallpaper
                              ? 'bg-white/55 border-white/70'
                              : 'bg-white/20 border-white/25'
                          }`}
                        >
                          {dockApps.map((app) => (
                            <button
                              key={`dock-${app.id}`}
                              type="button"
                              onClick={() => {
                                soundManager.playRemoteClick();
                                setActiveApp(app.id);
                              }}
                              className={`w-[44px] h-[44px] rounded-[12px] ${app.bg} shadow-md flex items-center justify-center active:scale-90 transition-transform`}
                              title={app.label}
                            >
                              {app.renderIcon()}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Active App Viewport */}
                  {stage === 'home' && activeApp !== null && (
                    <div className="flex-1 min-h-0 relative z-20 overflow-hidden">
                      {activeApp === 'bank' && (
                        <IphoneBankApp
                          account={account}
                          transactions={transactions}
                          remotePlayers={remotePlayers}
                          pendingPayment={pendingPixPayment}
                          initialTab={bankTabHint}
                          onSwitchBank={onSwitchBank}
                          onSendPix={onSendPix}
                          onPayPendingPix={onPayPendingPix}
                          onDismissPending={onDismissPendingPix}
                          onOpenAtmHint={onOpenAtmHint}
                        />
                      )}
                      {activeApp === 'whatsapp' && (
                        <IphoneWhatsAppApp
                          dark={prefs.dark}
                          account={account}
                          messages={whatsappMessages}
                          remotePlayers={remotePlayers}
                          onSendMessage={onSendWhatsApp}
                          onStartDirectCall={onStartDirectCall}
                          onOpenPixToNick={() => {
                            setBankTabHint('transfer');
                            setActiveApp('bank');
                          }}
                          onKeyboardVisibleChange={setKbActive}
                        />
                      )}
                      {activeApp === 'tiktok' && (
                        <IphoneShortsApp
                          initialSource="tiktok"
                          onCastToTv={onCastToTv}
                          onShareToWhatsApp={handleShareShortToWhatsApp}
                        />
                      )}
                      {activeApp === 'pantry' && (
                        <IphoneWalletPantryApp
                          pantry={pantry}
                          orders={orders}
                          onConsumeItem={onConsumePantryItem}
                        />
                      )}
                      {activeApp === 'safari' && (
                        <IphoneSafariApp
                          dark={prefs.dark}
                          defaultProxyMode={prefs.defaultProxyMode}
                          onKeyboardVisibleChange={setKbActive}
                        />
                      )}
                      {activeApp === 'instagram' && (
                        <IphoneSafariApp
                          key="ig-mode"
                          dark={prefs.dark}
                          defaultProxyMode={prefs.defaultProxyMode}
                          initialUrl="https://www.instagram.com"
                          onKeyboardVisibleChange={setKbActive}
                        />
                      )}
                      {activeApp === 'youtube' && (
                        <IphoneYouTubeApp
                          dark={prefs.dark}
                          onCastToTv={onCastToTv}
                          onPlayingChange={setPlayingInfo}
                          onKeyboardVisibleChange={setKbActive}
                        />
                      )}
                      {activeApp === 'notes' && (
                        <IphoneNotesApp dark={prefs.dark} onKeyboardVisibleChange={setKbActive} />
                      )}
                      {activeApp === 'calculator' && <IphoneCalculatorApp />}
                      {activeApp === 'clock' && <IphoneClockApp />}
                      {activeApp === 'police190' && (
                        <IphonePolice190App
                          callStatus={
                            policeCallStatus ?? {
                              status: 'idle',
                              reason: '',
                              unitNumber: '',
                              distance: 0,
                              message: 'Central 190 pronta.',
                            }
                          }
                          nearbyCitizens={nearbyCitizens}
                          onRefreshCitizens={() => onRefreshCitizens?.()}
                          onDispatch={(opts) => onDispatchPolice190?.(opts)}
                        />
                      )}
                      {activeApp === 'jobs' && jobsState && (
                        <IphoneJobsApp
                          dark={prefs.dark}
                          jobsState={jobsState}
                          activeTask={activeShiftTask}
                          onHireJob={(jobId) => onHireJob?.(jobId)}
                          onQuitJob={() => onQuitJob?.()}
                          onStartTask={(task) => onStartShiftTask?.(task)}
                          onClaimTask={() => onClaimShiftTask?.()}
                        />
                      )}
                      {activeApp === 'settings' && (
                        <IphoneSettingsApp
                          dark={prefs.dark}
                          onToggleDark={() => setPrefs((p) => ({ ...p, dark: !p.dark }))}
                          wallpaperId={prefs.wallpaperId}
                          onChangeWallpaper={(wallpaperId) => setPrefs((p) => ({ ...p, wallpaperId }))}
                          defaultProxyMode={prefs.defaultProxyMode}
                          onChangeProxyMode={(defaultProxyMode) =>
                            setPrefs((p) => ({ ...p, defaultProxyMode }))
                          }
                          onReboot={handleReboot}
                        />
                      )}
                    </div>
                  )}

                  {/* Bottom iOS Home Indicator Bar */}
                  {!kbActive && (
                    <button
                      type="button"
                      onClick={handleHomeIndicator}
                      aria-label="Voltar para a tela inicial do iPhone"
                      className={`shrink-0 h-5 flex items-center justify-center relative z-30 cursor-pointer ${
                        activeApp === null
                          ? 'bg-transparent'
                          : activeApp === 'calculator' || activeApp === 'clock' || activeApp === 'bank' || activeApp === 'tiktok' || activeApp === 'pantry' || prefs.dark
                          ? 'bg-black'
                          : 'bg-white'
                      }`}
                    >
                      <span
                        className={`w-24 h-1 rounded-full transition-opacity hover:opacity-100 ${
                          activeApp === null && isLightWallpaper
                            ? 'bg-slate-900/65'
                            : 'bg-white/75'
                        }`}
                      />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Floating Close Button (Top-left outside chassis so it never blocks iPhone screen) */}
        <button
          type="button"
          onClick={() => {
            soundManager.playRemoteBack();
            onClose();
          }}
          title="Guardar iPhone"
          className="absolute -top-2 -left-3 w-7 h-7 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-white/25 text-white shadow-xl flex items-center justify-center z-40"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
