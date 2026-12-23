import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Gamepad2,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Maximize2,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  User,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { GamepadConfig } from '../game/gamepad';
import { ChunkRuntimeStats, GraphicsSettings } from '../game/graphicsSettings';
import { formatBRL } from '../game/economyTypes';
import {
  AccountProfile,
  WorldDetail,
  WorldSummary,
} from '../game/multiplayerTypes';
import { getCitySkinPresets } from '../game/minecraftSkins';
import {
  PlayerSkinConfig,
  sanitizeSkinImageUrl,
  SKIN_PRESETS,
  SkinColors,
} from '../game/skins';
import { logOutGoogle, signInWithGoogle } from '../lib/firebase';
import { soundManager } from '../game/sound';
import { GamepadSettingsPanel } from './GamepadSettingsModal';
import { GraphicsSettingsPanel } from './GraphicsSettingsPanel';
import { McPeLogo } from './McPeLogo';
import { McPePanorama } from './McPePanorama';
import { SkinPreview3D } from './SkinPreview3D';

export type LobbyModalView = 'title' | 'play' | 'achievements' | 'settings' | 'store' | 'skins' | 'account';
type PlaySubTab = 'realms' | 'worlds';
type SettingsSubTab = 'graphics' | 'controller';

interface MinecraftLobbyProps {
  open: boolean;
  started: boolean;
  account: AccountProfile | null;
  authToken: string | null;
  guestName: string;
  skin: PlayerSkinConfig;
  activeWorld: WorldSummary | null;
  wsStatus: 'connecting' | 'connected' | 'disconnected';
  pingMs: number | null;
  onlinePlayersCount: number;
  gamepadConfig: GamepadConfig;
  gamepadConnected: boolean;
  graphicsSettings?: GraphicsSettings;
  muted?: boolean;
  modifiedCount?: number;
  calendarDay?: number;
  bankBalance?: number;
  onToggleMute?: () => void;
  onToggleFullscreen?: () => void;
  onGraphicsSettingsChange?: (next: GraphicsSettings) => void;
  getChunkStats?: () => ChunkRuntimeStats | null;
  onGamepadConfigChange: (next: GamepadConfig) => void;
  onClose: () => void;
  onPlayOffline: () => void;
  onAuthSuccess: (token: string, profile: AccountProfile) => void;
  onLogout: () => void;
  onSkinChange: (skin: PlayerSkinConfig, displayName: string) => void;
  onEnterWorld: (detail: WorldDetail) => void;
  onSaveCurrentWorld: (worldId: string) => Promise<void>;
  onCaptureCurrentSnapshot: () => {
    worldData: { world: Record<string, unknown>; furniture: Record<string, unknown> };
    modifiedCount: number;
    furnitureCount: number;
    previewImage: string;
    timeOfDay: 'day' | 'sunset' | 'night';
  };
}

const MC_PANEL_FRAME =
  'bg-[#26282e] border-2 border-black shadow-[0_20px_60px_rgba(0,0,0,0.8),inset_2px_2px_0_rgba(255,255,255,0.16),inset_-2px_-2px_0_rgba(0,0,0,0.5)]';

export function MinecraftLobby({
  open,
  started,
  account,
  authToken,
  guestName,
  skin,
  activeWorld,
  wsStatus,
  pingMs,
  onlinePlayersCount,
  gamepadConfig,
  gamepadConnected,
  graphicsSettings,
  muted = false,
  modifiedCount = 0,
  calendarDay = 1,
  bankBalance = 0,
  onToggleMute,
  onToggleFullscreen,
  onGraphicsSettingsChange,
  getChunkStats,
  onGamepadConfigChange,
  onClose,
  onPlayOffline,
  onAuthSuccess,
  onLogout,
  onSkinChange,
  onEnterWorld,
  onSaveCurrentWorld,
  onCaptureCurrentSnapshot,
}: MinecraftLobbyProps) {
  const [view, setView] = useState<LobbyModalView>('title');
  const [playTab, setPlayTab] = useState<PlaySubTab>('realms');
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>('graphics');
  const [worldsList, setWorldsList] = useState<WorldSummary[]>([]);
  const [loadingWorlds, setLoadingWorlds] = useState(false);
  const [worldsError, setWorldsError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [busyWorldId, setBusyWorldId] = useState<string | null>(null);

  // Create world form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('Meu Mundo');
  const [newDesc, setNewDesc] = useState('Aberto para todos na rede');
  const [newPublic, setNewPublic] = useState(true);
  const [cloneCurrent, setCloneCurrent] = useState(true);
  const [creating, setCreating] = useState(false);

  // Optional join private world by code
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joiningByCode, setJoiningByCode] = useState(false);

  // Account login/register
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayNameDraft, setDisplayNameDraft] = useState(account?.displayName || guestName || 'Construtor');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Skin editor draft & category filter
  const [skinDraft, setSkinDraft] = useState<PlayerSkinConfig>(skin);
  const [savingSkin, setSavingSkin] = useState(false);
  const [skinFilter, setSkinFilter] = useState<'todas' | 'cidade' | 'policia' | 'idosos' | 'criancas' | 'classicas'>('todas');
  const citySkinPresets = getCitySkinPresets();

  useEffect(() => {
    setSkinDraft(skin);
  }, [skin]);

  useEffect(() => {
    setDisplayNameDraft(account?.displayName || guestName || 'Construtor');
  }, [account, guestName]);

  // Reset to classic title screen whenever reopened while not in active gameplay
  useEffect(() => {
    if (open && !started) {
      setView('title');
    }
  }, [open, started]);

  const showTempMsg = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((cur) => (cur === msg ? null : cur)), 2800);
  };

  const loadWorlds = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoadingWorlds(true);
        setWorldsError(null);
      }
      try {
        const headers: Record<string, string> = {};
        if (authToken) headers.Authorization = `Bearer ${authToken}`;
        const resp = await fetch('/api/worlds', { headers });
        const data = (await resp.json()) as { worlds?: WorldSummary[]; error?: string };
        if (!resp.ok) {
          if (!silent) {
            setWorldsError(data.error || 'Servidor online indisponível.');
            setWorldsList([]);
          }
          return;
        }
        setWorldsList(Array.isArray(data.worlds) ? data.worlds : []);
      } catch {
        if (!silent) {
          setWorldsError('Sem conexão com o servidor online. Você ainda pode jogar offline!');
          setWorldsList([]);
        }
      } finally {
        if (!silent) setLoadingWorlds(false);
      }
    },
    [authToken]
  );

  // Poll realms only when Play panel is actively open
  useEffect(() => {
    if (!open || view !== 'play') return;
    void loadWorlds(false);
    const timer = window.setInterval(() => {
      void loadWorlds(true);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [open, view, loadWorlds]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password,
          displayName: displayNameDraft.trim() || username.trim(),
        }),
      });
      const data = (await resp.json()) as { token?: string; account?: AccountProfile; error?: string };
      if (!resp.ok || !data.token || !data.account) {
        setAuthError(data.error || 'Não foi possível autenticar.');
        return;
      }
      setPassword('');
      onAuthSuccess(data.token, data.account);
      showTempMsg(
        authMode === 'register'
          ? `Conta @${data.account.username} criada!`
          : `Bem-vindo, ${data.account.displayName}!`
      );
      setView('title');
    } catch {
      setAuthError('Servidor offline. Não foi possível conectar agora.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const resp = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = (await resp.json()) as { token?: string; account?: AccountProfile; error?: string };
      if (!resp.ok || !data.token || !data.account) {
        setAuthError(data.error || 'Falha ao validar conta Google.');
        return;
      }
      onAuthSuccess(data.token, data.account);
      showTempMsg(`Conectado como ${data.account.displayName}!`);
      setView('title');
    } catch {
      setAuthError('Login Google cancelado ou indisponível.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogoutClick = async () => {
    try {
      if (authToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      }
      await logOutGoogle();
    } catch {
      // ignore
    }
    onLogout();
    showTempMsg('Você saiu da conta.');
  };

  const handleCreateWorld = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !account) {
      setView('account');
      setAuthError('Entre ou crie uma conta para salvar mundos na rede.');
      return;
    }
    setCreating(true);
    setWorldsError(null);
    try {
      const snap = cloneCurrent
        ? onCaptureCurrentSnapshot()
        : {
            worldData: { world: { deltas: {} }, furniture: { placed: [], removedDefaults: [] } },
            modifiedCount: 0,
            furnitureCount: 0,
            previewImage: '',
            timeOfDay: 'day' as const,
          };

      const resp = await fetch('/api/worlds', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: newName.trim() || 'Meu Mundo',
          description: newDesc.trim(),
          isPublic: newPublic,
          timeOfDay: snap.timeOfDay,
          previewImage: snap.previewImage,
          worldData: snap.worldData,
          modifiedCount: snap.modifiedCount,
          furnitureCount: snap.furnitureCount,
        }),
      });
      const data = (await resp.json()) as { world?: WorldSummary; error?: string };
      if (!resp.ok || !data.world) {
        setWorldsError(data.error || 'Erro ao criar mundo.');
        return;
      }
      setShowCreateForm(false);
      showTempMsg(
        data.world.isPublic
          ? `Realm "${data.world.name}" aberto na rede!`
          : `Mundo privado "${data.world.name}" criado! Código: ${data.world.code}`
      );
      await loadWorlds(false);
    } catch {
      setWorldsError('Falha ao conectar ao servidor online.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleWorldVisibility = async (w: WorldSummary) => {
    if (!authToken) return;
    setBusyWorldId(w.id);
    try {
      const resp = await fetch(`/api/worlds/${encodeURIComponent(w.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ isPublic: !w.isPublic }),
      });
      if (resp.ok) {
        showTempMsg(!w.isPublic ? `"${w.name}" agora aparece em Realms!` : `"${w.name}" ficou privado.`);
        await loadWorlds(true);
      }
    } finally {
      setBusyWorldId(null);
    }
  };

  const handleEnterWorldClick = async (summary: WorldSummary, codeParam?: string) => {
    setBusyWorldId(summary.id);
    setWorldsError(null);
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const query = codeParam ? `?code=${encodeURIComponent(codeParam)}` : '';
      const resp = await fetch(`/api/worlds/${encodeURIComponent(summary.id)}${query}`, { headers });
      const data = (await resp.json()) as { world?: WorldDetail; error?: string };
      if (!resp.ok || !data.world) {
        setWorldsError(data.error || 'Não foi possível entrar neste mundo.');
        return;
      }
      onEnterWorld(data.world);
    } catch {
      setWorldsError('Erro de conexão ao abrir o mundo.');
    } finally {
      setBusyWorldId(null);
    }
  };

  const handleJoinByCode = async (e: FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) {
      setWorldsError('Digite um código válido (ex: K7P9QM).');
      return;
    }
    setJoiningByCode(true);
    setWorldsError(null);
    try {
      const resp = await fetch(`/api/worlds/code/${encodeURIComponent(clean)}`);
      const data = (await resp.json()) as { world?: WorldSummary; error?: string };
      if (!resp.ok || !data.world) {
        setWorldsError(data.error || 'Código não encontrado.');
        return;
      }
      await handleEnterWorldClick(data.world, clean);
    } catch {
      setWorldsError('Sem conexão com o servidor online.');
    } finally {
      setJoiningByCode(false);
    }
  };

  const handleDeleteWorld = async (worldId: string) => {
    if (!authToken) return;
    setBusyWorldId(worldId);
    try {
      const resp = await fetch(`/api/worlds/${encodeURIComponent(worldId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (resp.ok) {
        setWorldsList((prev) => prev.filter((w) => w.id !== worldId));
        showTempMsg('Mundo excluído.');
      }
    } finally {
      setBusyWorldId(null);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 1800);
  };

  const handleSaveSkin = async (overrideSkin?: PlayerSkinConfig) => {
    const targetSkin = overrideSkin ?? skinDraft;
    const cleanName = displayNameDraft.trim().slice(0, 24) || 'Construtor';
    setSavingSkin(true);
    try {
      if (authToken && account) {
        const resp = await fetch('/api/auth/skin', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ displayName: cleanName, skin: targetSkin }),
        });
        const data = (await resp.json()) as { account?: AccountProfile; error?: string };
        if (resp.ok && data.account) {
          onSkinChange(data.account.skin, data.account.displayName);
          showTempMsg('Skin salva na sua conta!');
          return;
        }
      }
      onSkinChange(targetSkin, cleanName);
      showTempMsg('Skin aplicada!');
    } catch {
      onSkinChange(targetSkin, cleanName);
      showTempMsg('Skin aplicada localmente.');
    } finally {
      setSavingSkin(false);
    }
  };

  const handleSkinUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const safe = sanitizeSkinImageUrl(raw);
      if (!safe) {
        showTempMsg('Use uma imagem PNG/JPG pequena (até 120KB).');
        return;
      }
      setSkinDraft((prev) => ({ ...prev, imageUrl: safe }));
      showTempMsg('Textura de skin carregada!');
    };
    reader.readAsDataURL(file);
  };

  const requestLandscapeFullscreen = () => {
    onToggleFullscreen?.();
    try {
      const ori = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      ori?.lock?.('landscape').catch(() => {});
    } catch {
      // ignore unsupported orientation lock
    }
  };

  if (!open) return null;

  const displayName = account?.displayName || guestName || 'Construtor';
  const myWorlds = account ? worldsList.filter((w) => w.ownerAccountId === account.id) : [];
  const realmWorlds = worldsList.filter((w) => w.isPublic);

  const achievements = [
    {
      id: 'first_block',
      title: 'Primeiro Bloco',
      desc: 'Quebre ou coloque seu primeiro bloco no mundo.',
      done: modifiedCount >= 1,
      progress: `${Math.min(1, modifiedCount)}/1`,
    },
    {
      id: 'builder_50',
      title: 'Construtor de Bairro',
      desc: 'Faça 50 edições de blocos na sua cidade.',
      done: modifiedCount >= 50,
      progress: `${Math.min(50, modifiedCount)}/50`,
    },
    {
      id: 'architect_200',
      title: 'Arquiteto Mestre',
      desc: 'Acumule 200 alterações de blocos no mapa.',
      done: modifiedCount >= 200,
      progress: `${Math.min(200, modifiedCount)}/200`,
    },
    {
      id: 'account_cloud',
      title: 'Identidade na Nuvem',
      desc: 'Entre ou crie uma conta para salvar mundos.',
      done: Boolean(account),
      progress: account ? '1/1' : '0/1',
    },
    {
      id: 'online_friend',
      title: 'Vida em Rede',
      desc: 'Entre em um Realm online com outros jogadores.',
      done: Boolean(activeWorld && wsStatus === 'connected'),
      progress: activeWorld && wsStatus === 'connected' ? '1/1' : '0/1',
    },
    {
      id: 'calendar_day',
      title: 'Morador Fiel',
      desc: 'Avance além do dia 1 no calendário do jogo.',
      done: calendarDay >= 2,
      progress: `Dia ${calendarDay}/2`,
    },
    {
      id: 'salary_month',
      title: 'Dia 30 Chegou!',
      desc: 'Alcance o dia 30 e receba seu salário de R$ 1.742,00.',
      done: calendarDay >= 30 || bankBalance >= 1742,
      progress: calendarDay >= 30 || bankBalance >= 1742 ? 'Concluído' : `Dia ${calendarDay}/30`,
    },
    {
      id: 'rich_bank',
      title: 'Cofre Cheio',
      desc: 'Acumule saldo bancário acima de R$ 500,00.',
      done: bankBalance >= 500,
      progress: formatBRL(Math.min(500, bankBalance)),
    },
  ];
  const unlockedCount = achievements.filter((a) => a.done).length;

  // ---------------------------------------------------------------------------
  // VIEW 1: EXACT CLASSIC MINECRAFT PE v1.1.5 TITLE SCREEN (LANDSCAPE FIRST)
  // ---------------------------------------------------------------------------
  if (view === 'title') {
    return (
      <div
        onClickCapture={(e) => soundManager.playUiClickFromTarget(e.target)}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden select-none"
      >
        <McPePanorama />

        {/* Subtle status toast */}
        {statusMsg && (
          <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 bg-black/80 border-2 border-[#7dff4f] px-4 py-1.5 text-xs font-pixel text-[#9eff7d] mc-pe-shadow-text">
            {statusMsg}
          </div>
        )}

        {/* Top-right compact Back-to-Game / Fullscreen controls */}
        <div className="relative z-10 flex items-center justify-between px-3 pt-2.5 sm:px-5 sm:pt-3">
          <div className="flex items-center gap-2">
            {wsStatus === 'connected' && (
              <div className="bg-black/55 border border-white/25 px-2 py-1 text-[10px] font-mono-tabular text-[#8cff66] flex items-center gap-1.5">
                <Wifi className="w-3 h-3" />
                <span>
                  Online ({onlinePlayersCount}){pingMs ? ` · ${pingMs}ms` : ''}
                </span>
              </div>
            )}
            {gamepadConnected && (
              <div className="bg-black/55 border border-[#8cff66]/45 px-2 py-1 text-[10px] font-mono-tabular text-[#b8ff9d] flex items-center gap-1">
                <Gamepad2 className="w-3 h-3" />
                <span>Controle</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={requestLandscapeFullscreen}
                aria-label="Tela cheia deitada"
                title="Tela cheia deitada"
                className="mc-pe-btn w-9 h-9 flex items-center justify-center"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            )}
            {started && (
              <button
                type="button"
                onClick={onClose}
                className="mc-pe-btn h-9 px-3 text-[11px] flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Voltar</span>
              </button>
            )}
          </div>
        </div>

        {/* Center Logo + Button Stack (Exact MCPE v1.1.5 Landscape Layout) */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 -mt-3 sm:-mt-5">
          <div className="mb-3 sm:mb-5">
            <McPeLogo splashIndex={Math.floor(Date.now() / 60000)} />
          </div>

          {/* Exact 3-row classic button stack: Play / Achievements / Settings + Store */}
          <div className="w-[248px] sm:w-[300px] md:w-[332px] flex flex-col gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setView('play')}
              className="mc-pe-btn w-full h-[44px] sm:h-[48px] md:h-[52px] text-[15px] sm:text-[17px] tracking-wide flex items-center justify-center"
            >
              Play
            </button>

            <button
              type="button"
              onClick={() => setView('achievements')}
              className="mc-pe-btn w-full h-[44px] sm:h-[48px] md:h-[52px] text-[15px] sm:text-[17px] tracking-wide flex items-center justify-center"
            >
              Achievements
            </button>

            <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setView('settings')}
                className="mc-pe-btn w-full h-[44px] sm:h-[48px] md:h-[52px] text-[14px] sm:text-[16px] tracking-wide flex items-center justify-center"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={() => setView('store')}
                className="mc-pe-btn w-full h-[44px] sm:h-[48px] md:h-[52px] text-[14px] sm:text-[16px] tracking-wide flex items-center justify-center"
              >
                Store
              </button>
            </div>
          </div>
        </div>

        {/* Bottom-Right Floating Player Character Preview + Hanger Button */}
        <div className="fixed right-3 sm:right-8 md:right-12 bottom-7 sm:bottom-9 z-20 flex flex-col items-center">
          <div className="hidden xs:flex sm:flex flex-col items-center">
            <SkinPreview3D
              skin={skin}
              playerName={displayName}
              size={typeof window !== 'undefined' && window.innerHeight < 520 ? 96 : 126}
            />
          </div>
          <button
            type="button"
            onClick={() => setView('skins')}
            aria-label="Trocar skin"
            title="Trocar skin"
            className="mc-pe-btn w-12 h-11 sm:w-14 sm:h-12 flex items-center justify-center -mt-1"
          >
            {/* Classic hanger icon matching reference */}
            <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 6a2 2 0 1 0-2-2" />
              <path d="M12 6v2" />
              <path d="M12 8L4 15.5a1 1 0 0 0 .7 1.7h14.6a1 1 0 0 0 .7-1.7L12 8z" />
            </svg>
          </button>
        </div>

        {/* Bottom Bar: Sign In (left), © Brand (bottom-left), Version (bottom-right) */}
        <div className="relative z-10 px-2.5 sm:px-4 pb-1.5 sm:pb-2 flex flex-col gap-1">
          <div className="flex items-end justify-between pl-4 sm:pl-8">
            <button
              type="button"
              onClick={() => setView('account')}
              className="mc-pe-btn min-w-[106px] sm:min-w-[128px] h-[38px] sm:h-[42px] px-3 text-[12px] sm:text-[13px] flex items-center justify-center gap-1.5 truncate max-w-[180px]"
            >
              {account ? (
                <>
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{account.displayName}</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] sm:text-[12px] font-pixel text-white mc-pe-shadow-text px-0.5">
            <span>© REAL CRAFT</span>
            <span>v1.1.5</span>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // SUB-PANELS: PLAY / ACHIEVEMENTS / SETTINGS / STORE / SKINS / ACCOUNT
  // ---------------------------------------------------------------------------
  const panelTitles: Record<Exclude<LobbyModalView, 'title'>, string> = {
    play: 'Jogar — Realms & Mundos',
    achievements: `Conquistas (${unlockedCount}/${achievements.length})`,
    settings: 'Configurações',
    store: 'Loja de Skins & Pacotes',
    skins: 'Skin & Personagem',
    account: account ? 'Minha Conta' : 'Entrar / Criar Conta',
  };

  return (
    <div
      onClickCapture={(e) => soundManager.playUiClickFromTarget(e.target)}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 select-none"
    >
      <McPePanorama />

      <div
        className={`relative z-10 w-full h-full max-w-5xl sm:max-h-[90dvh] flex flex-col overflow-hidden ${MC_PANEL_FRAME}`}
      >
        {/* Classic stone top header */}
        <header className="bg-[#c6c6c6] border-b-2 border-black px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 shrink-0 shadow-[inset_0_2px_0_#ffffff]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setView('title')}
              className="mc-pe-btn h-9 px-2.5 text-[11px] flex items-center gap-1 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Voltar</span>
            </button>
            <h1 className="font-pixel text-xs sm:text-sm md:text-base text-[#2a2a2a] truncate">
              {panelTitles[view]}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {wsStatus === 'connected' ? (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 bg-[#264d1a] border border-black text-[10px] font-mono-tabular text-[#8cff66]">
                <Wifi className="w-3 h-3" />
                {onlinePlayersCount}{pingMs ? ` · ${pingMs}ms` : ''}
              </span>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 bg-black/20 border border-black/40 text-[10px] font-mono-tabular text-[#3a3a3a]">
                <WifiOff className="w-3 h-3" />
                Offline
              </span>
            )}
            {started && (
              <button
                type="button"
                onClick={onClose}
                className="mc-pe-btn-green h-9 px-3 text-[11px] flex items-center gap-1"
              >
                <span>Voltar ao Jogo</span>
              </button>
            )}
          </div>
        </header>

        {/* Status banner */}
        {statusMsg && (
          <div className="bg-[#2d5c1e] border-b-2 border-black text-[#a8ff8c] text-xs font-semibold px-4 py-1.5 text-center shrink-0">
            {statusMsg}
          </div>
        )}

        {/* Play sub-navigation */}
        {view === 'play' && (
          <nav className="bg-[#383b42] border-b-2 border-black px-2 pt-1.5 flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPlayTab('realms')}
              className={`min-h-[38px] px-4 text-xs font-pixel flex items-center gap-1.5 border-2 border-b-0 ${
                playTab === 'realms'
                  ? 'bg-[#26282e] text-[#8cff66] border-black'
                  : 'bg-[#5a5e68] text-slate-100 border-[#1b1d21]'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Realms ({realmWorlds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setPlayTab('worlds')}
              className={`min-h-[38px] px-4 text-xs font-pixel flex items-center gap-1.5 border-2 border-b-0 ${
                playTab === 'worlds'
                  ? 'bg-[#26282e] text-[#8cff66] border-black'
                  : 'bg-[#5a5e68] text-slate-100 border-[#1b1d21]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Meus Mundos ({myWorlds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (started) onClose();
                else onPlayOffline();
              }}
              className="ml-auto mb-1.5 mc-pe-btn-green min-h-[36px] px-4 text-[11px] flex items-center gap-1.5"
            >
              <span>{started ? 'Continuar' : 'Jogar Offline'}</span>
            </button>
          </nav>
        )}

        {/* Settings sub-navigation */}
        {view === 'settings' && (
          <nav className="bg-[#383b42] border-b-2 border-black px-2 pt-1.5 flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsTab('graphics')}
              className={`min-h-[38px] px-4 text-xs font-pixel flex items-center gap-1.5 border-2 border-b-0 ${
                settingsTab === 'graphics'
                  ? 'bg-[#26282e] text-[#8cff66] border-black'
                  : 'bg-[#5a5e68] text-slate-100 border-[#1b1d21]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Gráficos & Chunks</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsTab('controller')}
              className={`min-h-[38px] px-4 text-xs font-pixel flex items-center gap-1.5 border-2 border-b-0 ${
                settingsTab === 'controller'
                  ? 'bg-[#26282e] text-[#8cff66] border-black'
                  : 'bg-[#5a5e68] text-slate-100 border-[#1b1d21]'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Controle USB</span>
            </button>
          </nav>
        )}

        {/* Scrollable Content Body */}
        <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 bg-[#202227]">
          {/* ==================== PLAY: REALMS & WORLDS ==================== */}
          {view === 'play' && (
            <div className="space-y-3.5">
              {worldsError && (
                <div className="px-3 py-2 bg-red-950/80 border-2 border-red-700 text-red-200 text-xs">
                  {worldsError}
                </div>
              )}

              {playTab === 'realms' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-300">
                      Mundos abertos online aparecem aqui automaticamente. Toque para entrar!
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void loadWorlds(false)}
                        aria-label="Atualizar Realms"
                        className="mc-pe-btn w-10 h-10 flex items-center justify-center"
                      >
                        <RefreshCw className={`w-4 h-4 ${loadingWorlds ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!account) {
                            setView('account');
                            setAuthError('Entre ou crie uma conta para hospedar seu Realm.');
                            return;
                          }
                          setPlayTab('worlds');
                          setShowCreateForm(true);
                        }}
                        className="mc-pe-btn-green h-10 px-3 text-[11px] flex items-center gap-1"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Criar Realm</span>
                      </button>
                    </div>
                  </div>

                  {loadingWorlds && realmWorlds.length === 0 ? (
                    <div className="bg-[#181a1f] border-2 border-black p-6 text-center text-xs text-slate-300">
                      Procurando mundos na rede...
                    </div>
                  ) : realmWorlds.length === 0 ? (
                    <div className="bg-[#181a1f] border-2 border-black p-6 text-center space-y-3">
                      <Radio className="w-9 h-9 text-[#8cff66]/80 mx-auto" />
                      <div className="text-sm font-bold text-white">Nenhum Realm aberto agora</div>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        Você pode jogar offline imediatamente ou criar seu primeiro mundo online.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (started) onClose();
                          else onPlayOffline();
                        }}
                        className="mc-pe-btn-green h-11 px-6 text-xs"
                      >
                        Jogar Offline Agora
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {realmWorlds.map((w) => {
                        const isLive = w.onlineCount > 0;
                        const isCurrent = activeWorld?.id === w.id;
                        return (
                          <div
                            key={w.id}
                            className={`bg-[#181a1f] border-2 p-2.5 flex flex-col gap-2 ${
                              isCurrent ? 'border-[#8cff66]' : 'border-black'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-16 h-14 bg-[#0e1014] border border-white/15 overflow-hidden shrink-0 flex items-center justify-center relative">
                                {w.previewImage ? (
                                  <img src={w.previewImage} alt={w.name} className="w-full h-full object-cover" />
                                ) : (
                                  <Globe className="w-6 h-6 text-emerald-500/60" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-display font-bold text-sm text-white truncate">
                                  {w.name}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  @{w.ownerUsername}
                                </div>
                                <div className="text-[10px] font-mono-tabular text-[#8cff66] flex items-center gap-1 mt-0.5">
                                  <Users className="w-3 h-3" />
                                  <span>{isLive ? `${w.onlineCount} online` : '0 online'}</span>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busyWorldId === w.id}
                              onClick={() => void handleEnterWorldClick(w)}
                              className="mc-pe-btn-green w-full h-9 text-[11px]"
                            >
                              {busyWorldId === w.id ? 'Entrando...' : isCurrent ? 'Voltar' : 'Entrar'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Join private world by code */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCodeBox((v) => !v)}
                      className="text-xs text-slate-300 hover:text-[#8cff66] flex items-center gap-1.5 font-semibold"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{showCodeBox ? 'Esconder código privado' : 'Entrar com código privado'}</span>
                    </button>
                    {showCodeBox && (
                      <form onSubmit={handleJoinByCode} className="mt-2 flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={joinCode}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 10))}
                          placeholder="CÓDIGO (EX: K7P9QM)"
                          className="flex-1 min-h-[40px] bg-[#111317] border-2 border-black px-3 text-xs font-mono-tabular text-white outline-none focus:border-[#8cff66]"
                        />
                        <button type="submit" disabled={joiningByCode} className="mc-pe-btn h-10 px-5 text-xs">
                          {joiningByCode ? 'Abrindo...' : 'Entrar'}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              )}

              {playTab === 'worlds' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-300">
                      {account ? 'Gerencie seus mundos salvos na nuvem.' : 'Entre na sua conta para salvar mundos online.'}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {activeWorld && authToken && (
                        <button
                          type="button"
                          onClick={() => void onSaveCurrentWorld(activeWorld.id)}
                          className="mc-pe-btn h-10 px-3 text-[11px] flex items-center gap-1.5"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Salvar Atual</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!account) {
                            setView('account');
                            return;
                          }
                          setShowCreateForm((v) => !v);
                        }}
                        className="mc-pe-btn-green h-10 px-3 text-[11px] flex items-center gap-1"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Novo Mundo</span>
                      </button>
                    </div>
                  </div>

                  {showCreateForm && (
                    <form onSubmit={handleCreateWorld} className="bg-[#181a1f] border-2 border-[#4f8b37] p-3 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="Nome do mundo"
                          className="min-h-[40px] bg-[#101216] border-2 border-black px-3 text-xs text-white outline-none focus:border-[#8cff66]"
                        />
                        <input
                          type="text"
                          value={newDesc}
                          onChange={(e) => setNewDesc(e.target.value)}
                          placeholder="Descrição curta"
                          className="min-h-[40px] bg-[#101216] border-2 border-black px-3 text-xs text-white outline-none focus:border-[#8cff66]"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={newPublic} onChange={(e) => setNewPublic(e.target.checked)} className="w-4 h-4 accent-lime-500" />
                          <span>Público em Realms</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={cloneCurrent} onChange={(e) => setCloneCurrent(e.target.checked)} className="w-4 h-4 accent-lime-500" />
                          <span>Salvar construções atuais</span>
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="submit" disabled={creating} className="mc-pe-btn-green h-9 px-5 text-xs">
                          {creating ? 'Salvando...' : 'Criar'}
                        </button>
                        <button type="button" onClick={() => setShowCreateForm(false)} className="mc-pe-btn h-9 px-4 text-xs">
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}

                  {!account ? (
                    <div className="bg-[#181a1f] border-2 border-black p-6 text-center space-y-3">
                      <Lock className="w-8 h-8 text-amber-300 mx-auto" />
                      <p className="text-xs text-slate-300">Faça login para criar e sincronizar mundos.</p>
                      <button type="button" onClick={() => setView('account')} className="mc-pe-btn-green h-10 px-6 text-xs">
                        Entrar / Criar Conta
                      </button>
                    </div>
                  ) : myWorlds.length === 0 ? (
                    <div className="bg-[#181a1f] border-2 border-black p-6 text-center text-xs text-slate-400">
                      Nenhum mundo salvo ainda. Clique em <strong>Novo Mundo</strong> acima.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {myWorlds.map((w) => (
                        <div key={w.id} className="bg-[#181a1f] border-2 border-black p-2.5 flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-sm text-white truncate">{w.name}</span>
                            <button
                              type="button"
                              onClick={() => void handleToggleWorldVisibility(w)}
                              className="text-[10px] px-2 py-0.5 bg-black/50 border border-white/25 text-slate-200 shrink-0"
                            >
                              {w.isPublic ? 'Público' : 'Privado'}
                            </button>
                          </div>
                          {!w.isPublic && (
                            <div className="flex items-center justify-between bg-[#101216] px-2 py-1 border border-white/10 text-[11px] font-mono-tabular text-amber-300">
                              <span>Código: {w.code}</span>
                              <button type="button" onClick={() => handleCopyCode(w.code)} className="text-slate-300 hover:text-white">
                                {copiedCode === w.code ? <Check className="w-3.5 h-3.5 text-[#8cff66]" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 mt-auto">
                            <button
                              type="button"
                              disabled={busyWorldId === w.id}
                              onClick={() => void handleEnterWorldClick(w)}
                              className="mc-pe-btn-green flex-1 h-9 text-[11px]"
                            >
                              {busyWorldId === w.id ? 'Abrindo...' : 'Entrar'}
                            </button>
                            <button
                              type="button"
                              disabled={busyWorldId === w.id}
                              onClick={() => void handleDeleteWorld(w.id)}
                              className="w-9 h-9 bg-red-950 border-2 border-black text-red-200 flex items-center justify-center hover:bg-red-800"
                              aria-label="Excluir mundo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==================== ACHIEVEMENTS ==================== */}
          {view === 'achievements' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {achievements.map((ach) => (
                <div
                  key={ach.id}
                  className={`border-2 p-3 flex items-center gap-3 ${
                    ach.done
                      ? 'bg-[#21331a] border-[#6bc44f]'
                      : 'bg-[#181a1f] border-black'
                  }`}
                >
                  <div
                    className={`w-11 h-11 border-2 border-black flex items-center justify-center shrink-0 ${
                      ach.done ? 'bg-[#3c8527] text-yellow-200' : 'bg-[#2c2f36] text-slate-400'
                    }`}
                  >
                    <Award className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-pixel text-xs text-white truncate">{ach.title}</span>
                      <span className={`text-[10px] font-mono-tabular shrink-0 ${ach.done ? 'text-[#8cff66]' : 'text-slate-400'}`}>
                        {ach.progress}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{ach.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ==================== SETTINGS ==================== */}
          {view === 'settings' && (
            <div className="space-y-3">
              {settingsTab === 'graphics' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {onToggleMute && (
                      <button
                        type="button"
                        onClick={onToggleMute}
                        className="mc-pe-btn h-11 px-4 text-xs flex items-center justify-center gap-2"
                      >
                        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                        <span>{muted ? 'Som: Desligado' : 'Som: Ligado'}</span>
                      </button>
                    )}
                    {onToggleFullscreen && (
                      <button
                        type="button"
                        onClick={requestLandscapeFullscreen}
                        className="mc-pe-btn h-11 px-4 text-xs flex items-center justify-center gap-2"
                      >
                        <Maximize2 className="w-4 h-4" />
                        <span>Tela Cheia Deitada</span>
                      </button>
                    )}
                  </div>
                  {graphicsSettings && onGraphicsSettingsChange && (
                    <GraphicsSettingsPanel
                      settings={graphicsSettings}
                      onChange={onGraphicsSettingsChange}
                      getStats={getChunkStats}
                    />
                  )}
                </>
              ) : (
                <GamepadSettingsPanel
                  config={gamepadConfig}
                  onChange={onGamepadConfigChange}
                  compact
                />
              )}
            </div>
          )}

          {/* ==================== STORE (SKIN PACKS) ==================== */}
          {view === 'store' && (() => {
            const filters: Array<{ id: typeof skinFilter; label: string }> = [
              { id: 'todas', label: 'Todas' },
              { id: 'cidade', label: 'Cidade' },
              { id: 'policia', label: 'Polícia' },
              { id: 'idosos', label: 'Idosos' },
              { id: 'criancas', label: 'Crianças' },
              { id: 'classicas', label: 'Clássicas' },
            ];
            const visibleCity =
              skinFilter === 'classicas'
                ? []
                : citySkinPresets.filter((p) => {
                    if (skinFilter === 'todas') return true;
                    if (skinFilter === 'cidade') return p.ageGroup === 'adult';
                    if (skinFilter === 'policia') return p.ageGroup === 'police';
                    if (skinFilter === 'idosos') return p.ageGroup === 'elder';
                    if (skinFilter === 'criancas') return p.ageGroup === 'child';
                    return true;
                  });
            const visibleClassic =
              skinFilter === 'todas' || skinFilter === 'classicas' ? SKIN_PRESETS : [];

            return (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 bg-[#181a1f] border-2 border-black p-3">
                  <div className="flex items-center gap-2.5">
                    <ShoppingBag className="w-6 h-6 text-[#ffd84d]" />
                    <div>
                      <div className="font-pixel text-xs text-white">Pacote de Skins REAL CRAFT</div>
                      <div className="text-[11px] text-slate-300">
                        A skin que você equipar sai das ruas automaticamente.
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => setView('skins')} className="mc-pe-btn h-9 px-3 text-[11px] shrink-0">
                    Editor
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {filters.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSkinFilter(f.id)}
                      className={`px-2.5 py-1.5 text-[10px] font-bold border-2 ${
                        skinFilter === f.id
                          ? 'bg-[#2a3b23] border-[#8cff66] text-[#8cff66]'
                          : 'bg-[#181a1f] border-black text-slate-300 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-[52vh] overflow-y-auto pr-1">
                  {visibleCity.map((preset) => {
                    const active = skin.skinId === preset.id && !skin.imageUrl;
                    const nextSkin: PlayerSkinConfig = {
                      skinId: preset.id,
                      colors: { ...preset.colors },
                      imageUrl: '',
                    };
                    return (
                      <div
                        key={preset.id}
                        className={`bg-[#181a1f] border-2 p-2.5 flex flex-col items-center gap-2 ${
                          active ? 'border-[#8cff66]' : 'border-black'
                        }`}
                      >
                        <img
                          src={preset.portraitUrl}
                          alt={preset.name}
                          className="w-12 h-12 border-2 border-black [image-rendering:pixelated]"
                        />
                        <div className="text-center w-full">
                          <div className="font-pixel text-[10px] text-white truncate">{preset.name}</div>
                          <div className="text-[9px] text-slate-400">{preset.tag}</div>
                        </div>
                        <button
                          type="button"
                          disabled={savingSkin}
                          onClick={() => {
                            setSkinDraft(nextSkin);
                            void handleSaveSkin(nextSkin);
                          }}
                          className={`${active ? 'mc-pe-btn' : 'mc-pe-btn-green'} w-full h-9 text-[10px]`}
                        >
                          {active ? 'Equipada' : 'Equipar'}
                        </button>
                      </div>
                    );
                  })}

                  {visibleClassic.map((preset) => {
                    const active = skin.skinId === preset.id && !skin.imageUrl;
                    const nextSkin: PlayerSkinConfig = {
                      skinId: preset.id,
                      colors: { ...preset.colors },
                      imageUrl: '',
                    };
                    return (
                      <div
                        key={preset.id}
                        className={`bg-[#181a1f] border-2 p-2.5 flex flex-col items-center gap-2 ${
                          active ? 'border-[#8cff66]' : 'border-black'
                        }`}
                      >
                        <div className="flex gap-1 py-3">
                          <span className="w-5 h-5 border border-black" style={{ background: preset.colors.skin }} />
                          <span className="w-5 h-5 border border-black" style={{ background: preset.colors.hair }} />
                          <span className="w-5 h-5 border border-black" style={{ background: preset.colors.shirt }} />
                          <span className="w-5 h-5 border border-black" style={{ background: preset.colors.pants }} />
                        </div>
                        <div className="text-center w-full">
                          <div className="font-pixel text-[10px] text-white truncate">{preset.name}</div>
                          <div className="text-[9px] text-slate-400">{preset.tag}</div>
                        </div>
                        <button
                          type="button"
                          disabled={savingSkin}
                          onClick={() => {
                            setSkinDraft(nextSkin);
                            void handleSaveSkin(nextSkin);
                          }}
                          className={`${active ? 'mc-pe-btn' : 'mc-pe-btn-green'} w-full h-9 text-[10px]`}
                        >
                          {active ? 'Equipada' : 'Equipar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* ==================== SKINS EDITOR ==================== */}
          {view === 'skins' && (() => {
            const filters: Array<{ id: typeof skinFilter; label: string }> = [
              { id: 'todas', label: 'Todas' },
              { id: 'cidade', label: 'Cidade' },
              { id: 'policia', label: 'Polícia' },
              { id: 'idosos', label: 'Idosos' },
              { id: 'criancas', label: 'Crianças' },
              { id: 'classicas', label: 'Clássicas' },
            ];
            const visibleCity =
              skinFilter === 'classicas'
                ? []
                : citySkinPresets.filter((p) => {
                    if (skinFilter === 'todas') return true;
                    if (skinFilter === 'cidade') return p.ageGroup === 'adult';
                    if (skinFilter === 'policia') return p.ageGroup === 'police';
                    if (skinFilter === 'idosos') return p.ageGroup === 'elder';
                    if (skinFilter === 'criancas') return p.ageGroup === 'child';
                    return true;
                  });
            const visibleClassic =
              skinFilter === 'todas' || skinFilter === 'classicas' ? SKIN_PRESETS : [];

            return (
              <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-4">
                <div className="bg-[#181a1f] border-2 border-black p-3 flex flex-col items-center justify-center gap-2">
                  <SkinPreview3D skin={skinDraft} playerName={displayNameDraft || displayName} size={146} />
                  <p className="text-[10px] text-center text-[#8cff66] leading-tight">
                    A skin equipada sai das ruas automaticamente.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="bg-[#181a1f] border-2 border-black p-3">
                    <label className="block text-[11px] font-semibold uppercase text-slate-300 mb-1">
                      Nome exibido
                    </label>
                    <input
                      type="text"
                      value={displayNameDraft}
                      onChange={(e) => setDisplayNameDraft(e.target.value.slice(0, 24))}
                      placeholder="Seu apelido"
                      className="w-full min-h-[40px] bg-[#101216] border-2 border-black px-3 text-sm text-white outline-none focus:border-[#8cff66]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {filters.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSkinFilter(f.id)}
                        className={`px-2 py-1 text-[10px] font-bold border-2 ${
                          skinFilter === f.id
                            ? 'bg-[#2a3b23] border-[#8cff66] text-[#8cff66]'
                            : 'bg-[#181a1f] border-black text-slate-300 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-[210px] overflow-y-auto pr-1">
                    {visibleCity.map((preset) => {
                      const selected = skinDraft.skinId === preset.id && !skinDraft.imageUrl;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setSkinDraft({
                              skinId: preset.id,
                              colors: { ...preset.colors },
                              imageUrl: '',
                            })
                          }
                          className={`p-2 flex items-center gap-2 text-left border-2 ${
                            selected ? 'bg-[#2a3b23] border-[#8cff66]' : 'bg-[#181a1f] border-black'
                          }`}
                        >
                          <img
                            src={preset.portraitUrl}
                            alt={preset.name}
                            className="w-8 h-8 shrink-0 border border-black [image-rendering:pixelated]"
                          />
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold text-white truncate">{preset.name}</div>
                            <div className="text-[9px] text-slate-400 truncate">{preset.tag}</div>
                          </div>
                        </button>
                      );
                    })}

                    {visibleClassic.map((preset) => {
                      const selected = skinDraft.skinId === preset.id && !skinDraft.imageUrl;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setSkinDraft({
                              skinId: preset.id,
                              colors: { ...preset.colors },
                              imageUrl: '',
                            })
                          }
                          className={`p-2 text-left border-2 ${
                            selected ? 'bg-[#2a3b23] border-[#8cff66]' : 'bg-[#181a1f] border-black'
                          }`}
                        >
                          <div className="flex gap-1 mb-1">
                            <span className="w-3.5 h-3.5 border border-black/50" style={{ background: preset.colors.skin }} />
                            <span className="w-3.5 h-3.5 border border-black/50" style={{ background: preset.colors.shirt }} />
                            <span className="w-3.5 h-3.5 border border-black/50" style={{ background: preset.colors.pants }} />
                          </div>
                          <div className="text-[10px] font-bold text-white truncate">{preset.name}</div>
                        </button>
                      );
                    })}
                  </div>

                <div className="bg-[#181a1f] border-2 border-black p-3">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {(
                      [
                        ['skin', 'Pele'],
                        ['hair', 'Cabelo'],
                        ['shirt', 'Camisa'],
                        ['pants', 'Calça'],
                        ['shoes', 'Tênis'],
                        ['eyes', 'Olhos'],
                      ] as Array<[keyof SkinColors, string]>
                    ).map(([key, label]) => (
                      <label key={key} className="flex flex-col items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                        <input
                          type="color"
                          value={skinDraft.colors[key]}
                          onChange={(e) =>
                            setSkinDraft((prev) => ({
                              ...prev,
                              imageUrl: '',
                              colors: { ...prev.colors, [key]: e.target.value },
                            }))
                          }
                          className="w-full h-8 bg-transparent border border-white/20 cursor-pointer"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="mc-pe-btn h-10 px-4 text-xs flex items-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{skinDraft.imageUrl ? 'Trocar PNG' : 'Enviar Skin PNG'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleSkinUpload(e.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={savingSkin}
                    onClick={() => void handleSaveSkin()}
                    className="mc-pe-btn-green h-10 px-6 text-xs"
                  >
                    {savingSkin ? 'Salvando...' : 'Aplicar Skin'}
                  </button>
                </div>
              </div>
              </div>
            );
          })()}

          {/* ==================== ACCOUNT ==================== */}
          {view === 'account' && (
            <div className="max-w-md mx-auto">
              {account ? (
                <div className="bg-[#181a1f] border-2 border-black p-5 space-y-4 text-center">
                  <div className="w-12 h-12 mx-auto bg-[#2a4a20] border-2 border-black flex items-center justify-center">
                    <KeyRound className="w-6 h-6 text-[#8cff66]" />
                  </div>
                  <div>
                    <div className="font-pixel text-base text-white">{account.displayName}</div>
                    <div className="text-xs font-mono-tabular text-slate-400">@{account.username}</div>
                  </div>
                  <p className="text-xs text-slate-300">
                    Conta conectada! Seus mundos online, skins e chats ficam salvos.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleLogoutClick()}
                    className="mc-pe-btn w-full h-11 text-xs flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sair da Conta</span>
                  </button>
                </div>
              ) : (
                <div className="bg-[#181a1f] border-2 border-black p-4 space-y-3">
                  <div className="grid grid-cols-2 border-2 border-black">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthError(null);
                      }}
                      className={`h-10 text-xs font-pixel ${
                        authMode === 'login' ? 'bg-[#3c8527] text-white' : 'bg-[#2c2f36] text-slate-300'
                      }`}
                    >
                      Entrar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setAuthError(null);
                      }}
                      className={`h-10 text-xs font-pixel ${
                        authMode === 'register' ? 'bg-[#3c8527] text-white' : 'bg-[#2c2f36] text-slate-300'
                      }`}
                    >
                      Criar Conta
                    </button>
                  </div>

                  {authError && (
                    <div className="px-3 py-2 bg-red-950 border-2 border-red-700 text-red-200 text-xs">
                      {authError}
                    </div>
                  )}

                  <form onSubmit={handleAuthSubmit} className="space-y-2.5">
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Usuário"
                      autoComplete="username"
                      className="w-full min-h-[42px] bg-[#101216] border-2 border-black px-3 text-sm text-white outline-none focus:border-[#8cff66]"
                    />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Senha (mínimo 3 caracteres)"
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                      className="w-full min-h-[42px] bg-[#101216] border-2 border-black px-3 text-sm text-white outline-none focus:border-[#8cff66]"
                    />
                    {authMode === 'register' && (
                      <input
                        type="text"
                        value={displayNameDraft}
                        onChange={(e) => setDisplayNameDraft(e.target.value.slice(0, 24))}
                        placeholder="Apelido no jogo (opcional)"
                        className="w-full min-h-[42px] bg-[#101216] border-2 border-black px-3 text-sm text-white outline-none focus:border-[#8cff66]"
                      />
                    )}
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="mc-pe-btn-green w-full h-11 text-xs flex items-center justify-center gap-2"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{authBusy ? 'Aguarde...' : authMode === 'register' ? 'Criar Conta' : 'Entrar'}</span>
                    </button>
                  </form>

                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleGoogleLogin()}
                    className="mc-pe-btn w-full h-10 text-xs"
                  >
                    Entrar com Google
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
