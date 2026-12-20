import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { GamepadConfig } from '../game/gamepad';
import {
  AccountProfile,
  WorldDetail,
  WorldSummary,
} from '../game/multiplayerTypes';
import {
  PlayerSkinConfig,
  sanitizeSkinImageUrl,
  SKIN_PRESETS,
  SkinColors,
} from '../game/skins';
import { logOutGoogle, signInWithGoogle } from '../lib/firebase';
import { GamepadSettingsPanel } from './GamepadSettingsModal';
import { SkinPreview3D } from './SkinPreview3D';

type LobbyTab = 'realms' | 'worlds' | 'skins' | 'controller' | 'account';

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

const MC_BTN_BASE =
  'border-2 font-display uppercase tracking-wider font-bold transition-transform active:translate-y-[1px] select-none rounded-sm';
const MC_GREEN =
  `${MC_BTN_BASE} bg-[#3c8527] hover:bg-[#49a031] text-white border-t-[#63c142] border-l-[#5ab53d] border-r-[#2a621b] border-b-[#1f4a14] shadow-[0_3px_0_#14330c]`;
const MC_STONE =
  `${MC_BTN_BASE} bg-[#4b4f58] hover:bg-[#5c616d] text-slate-100 border-t-[#777e8c] border-l-[#6b7280] border-r-[#2e3138] border-b-[#23262b]`;
const MC_DARK =
  'bg-[#1c2028]/98 border-2 border-t-[#475062] border-l-[#3d4554] border-r-[#0c0e12] border-b-[#090b0e]';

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
  const [tab, setTab] = useState<LobbyTab>('realms');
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

  // Skin editor draft
  const [skinDraft, setSkinDraft] = useState<PlayerSkinConfig>(skin);
  const [savingSkin, setSavingSkin] = useState(false);

  useEffect(() => {
    setSkinDraft(skin);
  }, [skin]);

  useEffect(() => {
    setDisplayNameDraft(account?.displayName || guestName || 'Construtor');
  }, [account, guestName]);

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

  // Load immediately & auto-refresh like LAN/Realms discovery every 5 seconds while open
  useEffect(() => {
    if (!open || (tab !== 'realms' && tab !== 'worlds')) return;
    void loadWorlds(false);
    const timer = window.setInterval(() => {
      void loadWorlds(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [open, tab, loadWorlds]);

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
      setTab('realms');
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
      setTab('realms');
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
      setTab('account');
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

  const handleSaveSkin = async () => {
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
          body: JSON.stringify({ displayName: cleanName, skin: skinDraft }),
        });
        const data = (await resp.json()) as { account?: AccountProfile; error?: string };
        if (resp.ok && data.account) {
          onSkinChange(data.account.skin, data.account.displayName);
          showTempMsg('Skin salva na sua conta!');
          return;
        }
      }
      onSkinChange(skinDraft, cleanName);
      showTempMsg('Skin aplicada!');
    } catch {
      onSkinChange(skinDraft, cleanName);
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

  if (!open) return null;

  const myWorlds = account ? worldsList.filter((w) => w.ownerAccountId === account.id) : [];
  const realmWorlds = worldsList.filter((w) => w.isPublic);
  const totalOnlineInRealms = realmWorlds.reduce((sum, w) => sum + w.onlineCount, 0);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-0 sm:p-4 select-none"
    >
      <div
        className={`w-full h-[100dvh] sm:h-auto sm:max-w-5xl sm:max-h-[92dvh] flex flex-col overflow-hidden sm:rounded-lg shadow-[0_24px_80px_rgba(0,0,0,0.85)] ${MC_DARK}`}
      >
        {/* Mobile-friendly Compact Minecraft Grass Header */}
        <header className="bg-[#3a7c27] border-b-4 border-[#254d19] px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 bg-[#5a3b23] border-2 border-t-[#7b5537] border-l-[#6c492f] border-r-[#3b2515] border-b-[#2c1b0f] flex items-center justify-center shrink-0">
              <div className="w-full h-2.5 self-start bg-[#52b835]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-white leading-tight tracking-wide drop-shadow-[0_2px_0_rgba(0,0,0,0.75)] truncate">
                BLOCOCRAFT 3D
              </h1>
              <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-mono-tabular text-emerald-100/95 truncate">
                {wsStatus === 'connected' ? (
                  <span className="flex items-center gap-1">
                    <Wifi className="w-3 h-3 text-lime-300" />
                    Online ({onlinePlayersCount}){pingMs ? ` · ${pingMs}ms` : ''}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-emerald-100/85">
                    <WifiOff className="w-3 h-3" />
                    {realmWorlds.length > 0 ? `${realmWorlds.length} Realms ativos` : 'Rede / Local'}
                  </span>
                )}
                {gamepadConnected && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-black/35 border border-lime-300/40 text-lime-200 rounded-sm">
                    <Gamepad2 className="w-3 h-3" />
                    USB
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab('account')}
              className="min-h-[40px] px-2.5 bg-black/35 hover:bg-black/50 border-2 border-black/40 text-[11px] sm:text-xs text-white font-semibold flex items-center gap-1.5 rounded-sm"
            >
              <User className="w-3.5 h-3.5 text-lime-300 shrink-0" />
              <span className="max-w-[82px] sm:max-w-[140px] truncate">
                {account ? account.displayName : 'Conta'}
              </span>
            </button>
            {started && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar lobby"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-black/35 hover:bg-black/60 border-2 border-black/40 text-white rounded-sm"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Minecraft Mobile/Bedrock Clean Navigation Tabs (Big Thumb Targets) */}
        <nav className="bg-[#2a2e38] border-b-2 border-[#12151a] px-1.5 pt-1.5 grid grid-cols-5 gap-1 shrink-0">
          {(
            [
              { id: 'realms', label: 'Realms', icon: Radio, badge: totalOnlineInRealms > 0 ? totalOnlineInRealms : null },
              { id: 'worlds', label: 'Mundos', icon: Globe, badge: myWorlds.length > 0 ? myWorlds.length : null },
              { id: 'skins', label: 'Skin', icon: User, badge: null },
              { id: 'controller', label: 'Controle', icon: Gamepad2, badge: gamepadConnected ? 'ON' : null },
              { id: 'account', label: account ? 'Perfil' : 'Entrar', icon: KeyRound, badge: null },
            ] as const
          ).map(({ id, label, icon: Icon, badge }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative min-h-[46px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-3 py-1.5 text-[10px] sm:text-xs font-display font-bold uppercase tracking-wide border-2 border-b-0 transition-colors rounded-t-sm ${
                  active
                    ? 'bg-[#1a1d24] text-lime-300 border-t-[#616a7d] border-l-[#4f5666] border-r-[#0d0f13]'
                    : 'bg-[#3b404c] hover:bg-[#49505e] text-slate-200 border-t-[#5f6778] border-l-[#545b6a] border-r-[#23262d]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
                {badge !== null && (
                  <span
                    className={`absolute top-0.5 right-0.5 sm:static px-1 rounded-sm text-[9px] font-mono-tabular leading-tight ${
                      badge === 'ON'
                        ? 'bg-lime-400 text-slate-950'
                        : id === 'realms'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-black/45 text-slate-200'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Status Toast */}
        {statusMsg && (
          <div className="bg-[#264d1a] border-b-2 border-[#3f852b] text-lime-200 text-xs font-semibold px-4 py-2 text-center shrink-0">
            {statusMsg}
          </div>
        )}

        {/* Main Body: Desktop Left Showcase + Clean Scrollable Content */}
        <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[240px_1fr] bg-[#1a1d24] overflow-hidden">
          {/* Desktop Left Character Showcase Column */}
          <aside className="hidden md:flex flex-col items-center justify-between p-4 bg-[#14171d] border-r-2 border-[#0c0e12]">
            <div className="w-full flex flex-col items-center">
              <div className="w-full bg-[#222732] border-2 border-[#333947] p-2 flex flex-col items-center rounded-sm">
                <SkinPreview3D
                  skin={tab === 'skins' ? skinDraft : skin}
                  playerName={displayNameDraft || account?.displayName || guestName}
                  size={175}
                />
              </div>
              <div className="mt-3 text-center">
                <div className="font-display font-bold text-base text-white">
                  {account?.displayName || guestName || 'Construtor'}
                </div>
                <div className="text-[11px] font-mono-tabular text-slate-400">
                  {account ? `@${account.username}` : 'Convidado'}
                </div>
              </div>
            </div>

            <div className="w-full space-y-2 mt-4">
              {activeWorld && authToken && (
                <button
                  type="button"
                  onClick={() => void onSaveCurrentWorld(activeWorld.id)}
                  className={`${MC_STONE} w-full min-h-[42px] py-2 px-3 text-xs flex items-center justify-center gap-2`}
                >
                  <Save className="w-3.5 h-3.5 text-amber-300" />
                  <span>Salvar Agora</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (started) onClose();
                  else onPlayOffline();
                }}
                className={`${MC_GREEN} w-full min-h-[48px] py-3 px-4 text-sm flex items-center justify-center gap-2`}
              >
                <span>{started ? 'Continuar Jogo' : 'Jogar Offline'}</span>
              </button>
            </div>
          </aside>

          {/* Dynamic Scrollable Panel */}
          <main className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5">
            {worldsError && (tab === 'realms' || tab === 'worlds') && (
              <div className="mb-3 px-3 py-2.5 bg-red-950/75 border-2 border-red-700/70 text-red-200 text-xs rounded-sm">
                {worldsError}
              </div>
            )}

            {/* TAB 1: REALMS / REDE (All shared worlds appear live — NO code required!) */}
            {tab === 'realms' && (
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-base sm:text-lg font-bold text-white uppercase">
                        Realms na Rede
                      </h2>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-bold text-lime-300 rounded-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-pulse" />
                        Sem Código
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Todos os mundos abertos aparecem aqui automaticamente. Toque para entrar junto!
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void loadWorlds(false)}
                      aria-label="Atualizar Realms"
                      className={`${MC_STONE} min-w-[42px] min-h-[42px] flex items-center justify-center`}
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingWorlds ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!account) {
                          setTab('account');
                          setAuthError('Entre ou crie uma conta para hospedar seu mundo nos Realms.');
                          return;
                        }
                        setTab('worlds');
                        setShowCreateForm(true);
                      }}
                      className={`${MC_GREEN} min-h-[42px] px-3 text-xs flex items-center gap-1`}
                    >
                      <Plus className="w-4 h-4" />
                      <span className="hidden sm:inline">Criar</span>
                    </button>
                  </div>
                </div>

                {/* Realms List */}
                {loadingWorlds && realmWorlds.length === 0 ? (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-6 text-center text-xs text-slate-300 rounded-sm">
                    Procurando mundos na rede...
                  </div>
                ) : realmWorlds.length === 0 ? (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-6 text-center space-y-3 rounded-sm">
                    <Radio className="w-9 h-9 text-lime-400/70 mx-auto" />
                    <div className="text-sm font-bold text-white">Nenhum Realm aberto ainda</div>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Crie um mundo e ele aparecerá aqui automaticamente para todo mundo entrar sem precisar de código!
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (!account) {
                          setTab('account');
                          return;
                        }
                        setTab('worlds');
                        setShowCreateForm(true);
                      }}
                      className={`${MC_GREEN} min-h-[44px] px-5 text-xs inline-flex items-center gap-1.5`}
                    >
                      <Plus className="w-4 h-4" />
                      <span>Criar Primeiro Realm</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {realmWorlds.map((w) => {
                      const isLive = w.onlineCount > 0;
                      const isCurrent = activeWorld?.id === w.id;
                      return (
                        <div
                          key={w.id}
                          className={`bg-[#232833] border-2 rounded-sm overflow-hidden flex flex-col transition-colors ${
                            isCurrent
                              ? 'border-lime-400'
                              : isLive
                                ? 'border-emerald-500/80'
                                : 'border-[#3a4252] hover:border-slate-400'
                          }`}
                        >
                          <div className="flex items-center gap-3 p-2.5">
                            <div className="w-20 h-16 bg-[#101318] border border-[#3a4252] overflow-hidden shrink-0 flex items-center justify-center relative rounded-sm">
                              {w.previewImage ? (
                                <img src={w.previewImage} alt={w.name} className="w-full h-full object-cover" />
                              ) : (
                                <Globe className="w-7 h-7 text-emerald-500/50" />
                              )}
                              <span
                                className={`absolute top-1 left-1 w-2.5 h-2.5 rounded-full border border-black ${
                                  isLive ? 'bg-lime-400 animate-pulse' : 'bg-slate-400'
                                }`}
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-display font-bold text-sm text-white truncate">
                                  {w.name}
                                </span>
                                {isCurrent && (
                                  <span className="px-1 py-0.5 bg-lime-400 text-slate-950 text-[9px] font-bold uppercase rounded-sm shrink-0">
                                    Atual
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                Dono: @{w.ownerUsername}
                              </div>
                              <div className="flex items-center gap-2 mt-1 text-[10px] font-mono-tabular">
                                <span className={isLive ? 'text-lime-300 font-bold' : 'text-slate-400'}>
                                  <Users className="w-3 h-3 inline mr-0.5 -mt-0.5" />
                                  {w.onlineCount} online
                                </span>
                                <span className="text-slate-500">·</span>
                                <span className="text-slate-400">{w.modifiedCount} edições</span>
                              </div>
                            </div>
                          </div>
                          <div className="px-2.5 pb-2.5 mt-auto">
                            <button
                              type="button"
                              disabled={busyWorldId === w.id}
                              onClick={() => void handleEnterWorldClick(w)}
                              className={`${MC_GREEN} w-full min-h-[42px] text-xs flex items-center justify-center`}
                            >
                              {busyWorldId === w.id ? 'Entrando...' : isCurrent ? 'Voltar ao Mundo' : 'Entrar Agora'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Subtle Collapsible Join-by-Code only for private worlds */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCodeBox((v) => !v)}
                    className="text-xs text-slate-400 hover:text-lime-300 flex items-center gap-1.5 font-semibold min-h-[36px]"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{showCodeBox ? 'Esconder código privado' : 'Tem código de mundo privado?'}</span>
                  </button>
                  {showCodeBox && (
                    <form
                      onSubmit={handleJoinByCode}
                      className="mt-2 bg-[#232833] border-2 border-[#363d4d] p-2.5 flex flex-col sm:flex-row gap-2 rounded-sm"
                    >
                      <input
                        type="text"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 10))}
                        placeholder="CÓDIGO PRIVADO (EX: K7P9QM)"
                        className="flex-1 min-h-[42px] bg-[#11141a] border-2 border-[#3e4656] px-3 text-xs font-mono-tabular text-white placeholder:text-slate-500 outline-none focus:border-lime-400 rounded-sm"
                      />
                      <button
                        type="submit"
                        disabled={joiningByCode}
                        className={`${MC_STONE} min-h-[42px] px-4 text-xs whitespace-nowrap`}
                      >
                        {joiningByCode ? 'Abrindo...' : 'Entrar'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: MY WORLDS */}
            {tab === 'worlds' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-white uppercase">
                      Meus Mundos Salvos
                    </h2>
                    <p className="text-xs text-slate-400">
                      {account
                        ? 'Crie e gerencie seus mapas sincronizados na nuvem.'
                        : 'Entre para salvar seus mapas e compartilhar nos Realms.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!account) {
                        setTab('account');
                        setAuthError('Crie uma conta ou entre para criar mundos.');
                        return;
                      }
                      setShowCreateForm((v) => !v);
                    }}
                    className={`${MC_GREEN} min-h-[44px] px-4 text-xs flex items-center gap-1.5`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Novo Mundo</span>
                  </button>
                </div>

                {/* Create World Form */}
                {showCreateForm && (
                  <form
                    onSubmit={handleCreateWorld}
                    className="bg-[#252b37] border-2 border-lime-700/70 p-3.5 space-y-3 rounded-sm"
                  >
                    <h3 className="font-display text-sm font-bold text-lime-300 uppercase">
                      Criar Novo Mundo
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Nome do mundo"
                        className="min-h-[44px] bg-[#11141a] border-2 border-[#3e4656] px-3 text-sm text-white outline-none focus:border-lime-400 rounded-sm"
                      />
                      <input
                        type="text"
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="Descrição curta"
                        className="min-h-[44px] bg-[#11141a] border-2 border-[#3e4656] px-3 text-sm text-white outline-none focus:border-lime-400 rounded-sm"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs text-slate-200">
                      <label className="flex items-center gap-2 cursor-pointer min-h-[36px]">
                        <input
                          type="checkbox"
                          checked={newPublic}
                          onChange={(e) => setNewPublic(e.target.checked)}
                          className="w-4 h-4 accent-lime-500"
                        />
                        <span>Aparecer nos Realms da Rede (sem código)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer min-h-[36px]">
                        <input
                          type="checkbox"
                          checked={cloneCurrent}
                          onChange={(e) => setCloneCurrent(e.target.checked)}
                          className="w-4 h-4 accent-lime-500"
                        />
                        <span>Salvar construções atuais</span>
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="submit" disabled={creating} className={`${MC_GREEN} min-h-[42px] px-5 text-xs`}>
                        {creating ? 'Salvando...' : 'Criar Mundo'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCreateForm(false)}
                        className={`${MC_STONE} min-h-[42px] px-4 text-xs`}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}

                {!account ? (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-5 text-center space-y-3 rounded-sm">
                    <Lock className="w-8 h-8 text-amber-300 mx-auto" />
                    <p className="text-sm text-slate-100 font-semibold">
                      Faça login para ver e criar seus mundos
                    </p>
                    <p className="text-xs text-slate-400">
                      Use qualquer usuário e senha (cria na hora!) ou sua conta Google.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab('account')}
                      className={`${MC_GREEN} min-h-[44px] px-6 text-xs`}
                    >
                      Entrar / Criar Conta
                    </button>
                  </div>
                ) : myWorlds.length === 0 ? (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-6 text-center text-xs text-slate-400 rounded-sm">
                    Você ainda não tem mundos salvos. Clique em <strong className="text-white">Novo Mundo</strong> acima!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {myWorlds.map((w) => (
                      <div
                        key={w.id}
                        className="bg-[#232833] border-2 border-[#3a4252] flex flex-col overflow-hidden rounded-sm"
                      >
                        <div className="h-24 bg-[#101318] relative flex items-center justify-center overflow-hidden">
                          {w.previewImage ? (
                            <img src={w.previewImage} alt={w.name} className="w-full h-full object-cover" />
                          ) : (
                            <Globe className="w-8 h-8 text-emerald-500/40" />
                          )}
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-black/75 text-[10px] font-mono-tabular text-lime-300 border border-white/15">
                            {w.onlineCount} online
                          </span>
                          <button
                            type="button"
                            disabled={busyWorldId === w.id}
                            onClick={() => void handleToggleWorldVisibility(w)}
                            className={`absolute top-1.5 right-1.5 px-2 py-0.5 text-[10px] font-bold border ${
                              w.isPublic
                                ? 'bg-emerald-600/90 border-lime-300 text-white'
                                : 'bg-black/80 border-white/25 text-slate-200'
                            }`}
                            title="Alternar visibilidade na rede Realms"
                          >
                            {w.isPublic ? 'Na Rede' : 'Privado'}
                          </button>
                        </div>
                        <div className="p-3 flex-1 flex flex-col gap-2">
                          <div>
                            <div className="font-display font-bold text-sm text-white truncate">{w.name}</div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {w.modifiedCount} edições · {w.furnitureCount} móveis
                            </div>
                          </div>
                          {!w.isPublic && (
                            <div className="flex items-center justify-between gap-2 bg-[#14171d] px-2.5 py-1.5 border border-[#303746]">
                              <span className="text-[11px] font-mono-tabular text-amber-300">
                                Código: {w.code}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyCode(w.code)}
                                className="text-slate-300 hover:text-white p-1"
                                title="Copiar código"
                              >
                                {copiedCode === w.code ? (
                                  <Check className="w-3.5 h-3.5 text-lime-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          )}
                          <div className="flex items-center gap-2 mt-auto">
                            <button
                              type="button"
                              disabled={busyWorldId === w.id}
                              onClick={() => void handleEnterWorldClick(w)}
                              className={`${MC_GREEN} flex-1 min-h-[42px] text-xs`}
                            >
                              {busyWorldId === w.id ? 'Abrindo...' : 'Entrar'}
                            </button>
                            <button
                              type="button"
                              disabled={busyWorldId === w.id}
                              onClick={() => void handleDeleteWorld(w.id)}
                              className="min-w-[42px] min-h-[42px] flex items-center justify-center bg-red-950/80 hover:bg-red-800 border-2 border-red-700/70 text-red-200 rounded-sm"
                              title="Excluir mundo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SKINS */}
            {tab === 'skins' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-white uppercase">
                      Skin & Personagem
                    </h2>
                    <p className="text-xs text-slate-400">
                      Escolha uma skin, mude as cores ou envie seu PNG.
                    </p>
                  </div>
                </div>

                {/* Mobile inline 3D preview */}
                <div className="md:hidden bg-[#14171d] border-2 border-[#303746] rounded-sm p-2 flex items-center justify-center">
                  <SkinPreview3D
                    skin={skinDraft}
                    playerName={displayNameDraft || account?.displayName || guestName}
                    size={150}
                  />
                </div>

                <div className="bg-[#232833] border-2 border-[#363d4d] p-3 rounded-sm">
                  <label className="block text-[11px] font-semibold uppercase text-slate-300 mb-1">
                    Nome exibido acima da cabeça
                  </label>
                  <input
                    type="text"
                    value={displayNameDraft}
                    onChange={(e) => setDisplayNameDraft(e.target.value.slice(0, 24))}
                    placeholder="Seu apelido"
                    className="w-full min-h-[44px] bg-[#11141a] border-2 border-[#3e4656] px-3 text-sm text-white outline-none focus:border-lime-400 rounded-sm"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SKIN_PRESETS.map((preset) => {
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
                        className={`min-h-[58px] p-2.5 text-left border-2 transition-colors rounded-sm ${
                          selected
                            ? 'bg-[#2a3b23] border-lime-400'
                            : 'bg-[#232833] border-[#3a4252] hover:border-slate-400'
                        }`}
                      >
                        <div className="flex gap-1 mb-1.5">
                          <span className="w-4 h-4 border border-black/40" style={{ background: preset.colors.skin }} />
                          <span className="w-4 h-4 border border-black/40" style={{ background: preset.colors.hair }} />
                          <span className="w-4 h-4 border border-black/40" style={{ background: preset.colors.shirt }} />
                          <span className="w-4 h-4 border border-black/40" style={{ background: preset.colors.pants }} />
                        </div>
                        <div className="text-xs font-bold text-white truncate">{preset.name}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="bg-[#232833] border-2 border-[#363d4d] p-3 rounded-sm">
                  <div className="text-[11px] font-semibold uppercase text-slate-300 mb-2">
                    Cores personalizadas
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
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
                      <label key={key} className="flex flex-col items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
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
                          className="w-full h-9 bg-transparent border border-white/20 cursor-pointer rounded-sm"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                  <label className={`${MC_STONE} min-h-[44px] px-4 text-xs flex items-center justify-center gap-2 cursor-pointer`}>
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
                    className={`${MC_GREEN} min-h-[44px] px-6 text-xs`}
                  >
                    {savingSkin ? 'Salvando...' : 'Aplicar Skin'}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: USB / BLUETOOTH CONTROLLER SETTINGS */}
            {tab === 'controller' && (
              <div className="space-y-3">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white uppercase">
                    Controle USB / Bluetooth
                  </h2>
                  <p className="text-xs text-slate-400">
                    Configure cima, baixo, esquerda, direita, câmera, sensibilidade e todos os botões.
                  </p>
                </div>
                <GamepadSettingsPanel
                  config={gamepadConfig}
                  onChange={onGamepadConfigChange}
                  compact
                />
              </div>
            )}

            {/* TAB 5: ACCOUNT */}
            {tab === 'account' && (
              <div className="max-w-md mx-auto space-y-4">
                {account ? (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-5 space-y-4 text-center rounded-sm">
                    <div className="w-12 h-12 mx-auto bg-emerald-600/25 border-2 border-emerald-500 flex items-center justify-center">
                      <User className="w-6 h-6 text-lime-300" />
                    </div>
                    <div>
                      <div className="font-display text-lg font-bold text-white">{account.displayName}</div>
                      <div className="text-xs font-mono-tabular text-slate-400">@{account.username}</div>
                    </div>
                    <p className="text-xs text-slate-300">
                      Sua conta está conectada. Seus mundos, Realms, chats e skins ficam salvos na nuvem.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleLogoutClick()}
                      className={`${MC_STONE} w-full min-h-[44px] text-xs flex items-center justify-center gap-2`}
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sair da Conta</span>
                    </button>
                  </div>
                ) : (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-4 sm:p-5 space-y-4 rounded-sm">
                    <div className="flex border-2 border-[#15181e]">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('login');
                          setAuthError(null);
                        }}
                        className={`flex-1 min-h-[44px] text-xs font-display font-bold uppercase ${
                          authMode === 'login' ? 'bg-[#3c8527] text-white' : 'bg-[#1a1d24] text-slate-300'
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
                        className={`flex-1 min-h-[44px] text-xs font-display font-bold uppercase ${
                          authMode === 'register' ? 'bg-[#3c8527] text-white' : 'bg-[#1a1d24] text-slate-300'
                        }`}
                      >
                        Criar Conta
                      </button>
                    </div>

                    {authError && (
                      <div className="px-3 py-2 bg-red-950/75 border-2 border-red-700 text-red-200 text-xs">
                        {authError}
                      </div>
                    )}

                    <form onSubmit={handleAuthSubmit} className="space-y-3">
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Usuário (ex: steve_br)"
                        autoComplete="username"
                        className="w-full min-h-[44px] bg-[#11141a] border-2 border-[#3e4656] px-3 text-sm text-white outline-none focus:border-lime-400 rounded-sm"
                      />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Senha (mínimo 3 caracteres)"
                        autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                        className="w-full min-h-[44px] bg-[#11141a] border-2 border-[#3e4656] px-3 text-sm text-white outline-none focus:border-lime-400 rounded-sm"
                      />
                      {authMode === 'register' && (
                        <input
                          type="text"
                          value={displayNameDraft}
                          onChange={(e) => setDisplayNameDraft(e.target.value.slice(0, 24))}
                          placeholder="Apelido no jogo (opcional)"
                          className="w-full min-h-[44px] bg-[#11141a] border-2 border-[#3e4656] px-3 text-sm text-white outline-none focus:border-lime-400 rounded-sm"
                        />
                      )}
                      <button
                        type="submit"
                        disabled={authBusy}
                        className={`${MC_GREEN} w-full min-h-[46px] text-sm flex items-center justify-center gap-2`}
                      >
                        <LogIn className="w-4 h-4" />
                        <span>{authBusy ? 'Aguarde...' : authMode === 'register' ? 'Criar Conta' : 'Entrar'}</span>
                      </button>
                    </form>

                    <div className="flex items-center gap-2 text-[10px] text-slate-500 uppercase">
                      <div className="flex-1 h-px bg-white/10" />
                      <span>ou</span>
                      <div className="flex-1 h-px bg-white/10" />
                    </div>

                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleGoogleLogin()}
                      className={`${MC_STONE} w-full min-h-[44px] text-xs`}
                    >
                      Entrar com Google
                    </button>
                  </div>
                )}
              </div>
            )}
          </main>
        </div>

        {/* Sticky Mobile Bottom Play Bar (Easy 1-Thumb Access) */}
        <footer className="md:hidden bg-[#14171d] border-t-2 border-[#2a303d] px-3 py-2.5 flex items-center gap-2 shrink-0">
          {activeWorld && authToken && (
            <button
              type="button"
              onClick={() => void onSaveCurrentWorld(activeWorld.id)}
              aria-label="Salvar mundo"
              className={`${MC_STONE} min-w-[46px] min-h-[46px] flex items-center justify-center shrink-0`}
            >
              <Save className="w-4 h-4 text-amber-300" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (started) onClose();
              else onPlayOffline();
            }}
            className={`${MC_GREEN} flex-1 min-h-[46px] text-sm flex items-center justify-center gap-2`}
          >
            <span>{started ? 'Continuar Jogo' : 'Jogar Offline'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
