import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Plus,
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
import { signInWithGoogle, logOutGoogle } from '../lib/firebase';
import { SkinPreview3D } from './SkinPreview3D';

type LobbyTab = 'worlds' | 'online' | 'skins' | 'account';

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
  'border-2 font-display uppercase tracking-wider font-bold transition-transform active:translate-y-[1px] select-none';
const MC_GREEN =
  `${MC_BTN_BASE} bg-[#3c8527] hover:bg-[#49a031] text-white border-t-[#63c142] border-l-[#5ab53d] border-r-[#2a621b] border-b-[#1f4a14] shadow-[0_3px_0_#14330c]`;
const MC_STONE =
  `${MC_BTN_BASE} bg-[#4b4f58] hover:bg-[#5c616d] text-slate-100 border-t-[#777e8c] border-l-[#6b7280] border-r-[#2e3138] border-b-[#23262b]`;
const MC_DARK =
  'bg-[#1e222a]/95 border-2 border-t-[#3d4452] border-l-[#363c48] border-r-[#0d0f13] border-b-[#0b0d11]';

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
  onClose,
  onPlayOffline,
  onAuthSuccess,
  onLogout,
  onSkinChange,
  onEnterWorld,
  onSaveCurrentWorld,
  onCaptureCurrentSnapshot,
}: MinecraftLobbyProps) {
  const [tab, setTab] = useState<LobbyTab>('worlds');
  const [worldsList, setWorldsList] = useState<WorldSummary[]>([]);
  const [loadingWorlds, setLoadingWorlds] = useState(false);
  const [worldsError, setWorldsError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [busyWorldId, setBusyWorldId] = useState<string | null>(null);

  // Create world form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('Meu Mundo');
  const [newDesc, setNewDesc] = useState('Casa e cidade construída com amigos');
  const [newPublic, setNewPublic] = useState(true);
  const [cloneCurrent, setCloneCurrent] = useState(true);
  const [creating, setCreating] = useState(false);

  // Join by invite code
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

  const loadWorlds = useCallback(async () => {
    setLoadingWorlds(true);
    setWorldsError(null);
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const resp = await fetch('/api/worlds', { headers });
      const data = (await resp.json()) as { worlds?: WorldSummary[]; error?: string };
      if (!resp.ok) {
        setWorldsError(data.error || 'Servidor online indisponível.');
        setWorldsList([]);
        return;
      }
      setWorldsList(Array.isArray(data.worlds) ? data.worlds : []);
    } catch {
      setWorldsError('Sem conexão com o servidor online. Você ainda pode jogar offline!');
      setWorldsList([]);
    } finally {
      setLoadingWorlds(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (open && (tab === 'worlds' || tab === 'online')) {
      void loadWorlds();
    }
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
      setTab('worlds');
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
      setTab('worlds');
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
      setAuthError('Entre ou crie uma conta para salvar mundos na nuvem.');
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
      showTempMsg(`Mundo "${data.world.name}" criado! Código: ${data.world.code}`);
      await loadWorlds();
    } catch {
      setWorldsError('Falha ao conectar ao banco SQL.');
    } finally {
      setCreating(false);
    }
  };

  const handleEnterWorldClick = async (summary: WorldSummary, codeParam?: string) => {
    setBusyWorldId(summary.id);
    setWorldsError(null);
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const query = codeParam ? `?code=${encodeURIComponent(codeParam)}` : `?code=${encodeURIComponent(summary.code)}`;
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
          showTempMsg('Skin salva na sua conta SQL!');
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
  const publicWorlds = worldsList.filter((w) => w.isPublic);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-2 sm:p-5 select-none"
    >
      <div
        className={`w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.8)] ${MC_DARK}`}
      >
        {/* Top Minecraft Grass Bar Header */}
        <div className="relative bg-[#3a7c27] border-b-4 border-[#254d19] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-[#5a3b23] border-2 border-t-[#7b5537] border-l-[#6c492f] border-r-[#3b2515] border-b-[#2c1b0f] flex items-center justify-center shrink-0">
              <div className="w-full h-3 self-start bg-[#52b835]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide drop-shadow-[0_2px_0_rgba(0,0,0,0.75)] truncate">
                BLOCOCRAFT 3D
              </h1>
              <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-emerald-100/95">
                {wsStatus === 'connected' ? (
                  <span className="flex items-center gap-1">
                    <Wifi className="w-3 h-3 text-lime-300" />
                    Online ({onlinePlayersCount}) {pingMs ? `· ${pingMs}ms` : ''}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-emerald-100/80">
                    <WifiOff className="w-3 h-3" />
                    Lobby Principal
                  </span>
                )}
                {activeWorld && (
                  <span className="px-1.5 py-0.5 bg-black/30 border border-white/20 text-[10px]">
                    {activeWorld.name} · {activeWorld.code}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTab('account')}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-black/35 hover:bg-black/50 border-2 border-black/40 text-xs text-white font-semibold"
            >
              <User className="w-3.5 h-3.5 text-lime-300" />
              <span>{account ? `@${account.username}` : 'Entrar / Conta'}</span>
            </button>
            {started && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 bg-black/35 hover:bg-black/60 border-2 border-black/40 text-white"
                aria-label="Fechar lobby"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Minecraft Navigation Tabs */}
        <div className="bg-[#2c303a] border-b-2 border-[#14171c] px-2 pt-2 flex items-end gap-1 overflow-x-auto">
          {(
            [
              { id: 'worlds', label: 'Mundos', icon: Globe },
              { id: 'online', label: 'Amigos Online', icon: Users },
              { id: 'skins', label: 'Skins', icon: User },
              { id: 'account', label: account ? 'Conta' : 'Entrar', icon: KeyRound },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-display font-bold uppercase tracking-wide border-2 border-b-0 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1e222a] text-lime-300 border-t-[#5c6475] border-l-[#4f5666] border-r-[#0d0f13]'
                    : 'bg-[#3b404c] hover:bg-[#49505e] text-slate-200 border-t-[#5f6778] border-l-[#545b6a] border-r-[#23262d]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Status Toast */}
        {statusMsg && (
          <div className="bg-[#264d1a] border-b-2 border-[#3f852b] text-lime-200 text-xs font-semibold px-4 py-2 text-center">
            {statusMsg}
          </div>
        )}

        {/* Main Body Split: Left 3D Character + Right Panel */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 md:grid-cols-[260px_1fr] bg-[#1a1d24]">
          {/* Left Character Showcase Column (Minecraft Launcher style) */}
          <div className="flex flex-col items-center justify-between p-4 bg-[#14171d] border-b-2 md:border-b-0 md:border-r-2 border-[#0c0e12]">
            <div className="w-full flex flex-col items-center">
              <div className="w-full bg-[#222732] border-2 border-[#333947] p-2 flex flex-col items-center">
                <SkinPreview3D
                  skin={tab === 'skins' ? skinDraft : skin}
                  playerName={displayNameDraft || account?.displayName || guestName}
                  size={185}
                />
              </div>
              <div className="mt-3 text-center">
                <div className="font-display font-bold text-base text-white">
                  {account?.displayName || guestName || 'Construtor'}
                </div>
                <div className="text-[11px] font-mono-tabular text-slate-400">
                  {account ? `@${account.username} · Conta SQL` : 'Convidado · Sem Login'}
                </div>
              </div>
            </div>

            <div className="w-full space-y-2 mt-4">
              {activeWorld && authToken && (
                <button
                  type="button"
                  onClick={() => void onSaveCurrentWorld(activeWorld.id)}
                  className={`${MC_STONE} w-full py-2 px-3 text-xs flex items-center justify-center gap-2`}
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
                className={`${MC_GREEN} w-full py-3 px-4 text-base flex items-center justify-center gap-2`}
              >
                <span>{started ? 'Continuar' : 'Jogar Offline'}</span>
              </button>
            </div>
          </div>

          {/* Right Dynamic Tab Panel */}
          <div className="p-4 sm:p-5 overflow-y-auto">
            {worldsError && (tab === 'worlds' || tab === 'online') && (
              <div className="mb-3 px-3 py-2 bg-red-950/70 border-2 border-red-700/70 text-red-200 text-xs">
                {worldsError}
              </div>
            )}

            {/* TAB: MY WORLDS */}
            {tab === 'worlds' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white uppercase">
                      Meus Mundos Salvos
                    </h2>
                    <p className="text-xs text-slate-400">
                      {account
                        ? 'Todos os seus mundos sincronizados no Google Cloud SQL.'
                        : 'Entre com usuário e senha (ou Google) para salvar e acessar seus mundos.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void loadWorlds()}
                      className={`${MC_STONE} p-2`}
                      title="Atualizar lista"
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingWorlds ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!account) {
                          setTab('account');
                          setAuthError('Crie uma conta ou entre para criar mundos na nuvem.');
                          return;
                        }
                        setShowCreateForm((v) => !v);
                      }}
                      className={`${MC_GREEN} px-3 py-2 text-xs flex items-center gap-1.5`}
                    >
                      <Plus className="w-4 h-4" />
                      <span>Novo Mundo</span>
                    </button>
                  </div>
                </div>

                {/* Join Friend by Code */}
                <form
                  onSubmit={handleJoinByCode}
                  className="bg-[#232833] border-2 border-[#363d4d] p-3 flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 10))}
                    placeholder="CÓDIGO DO AMIGO (EX: K7P9QM)"
                    className="flex-1 bg-[#11141a] border-2 border-[#3e4656] px-3 py-2 text-xs font-mono-tabular text-white placeholder:text-slate-500 outline-none focus:border-lime-400"
                  />
                  <button
                    type="submit"
                    disabled={joiningByCode}
                    className={`${MC_STONE} px-4 py-2 text-xs whitespace-nowrap`}
                  >
                    {joiningByCode ? 'Entrando...' : 'Entrar no Mapa'}
                  </button>
                </form>

                {/* Create World Form */}
                {showCreateForm && (
                  <form
                    onSubmit={handleCreateWorld}
                    className="bg-[#252b37] border-2 border-lime-700/70 p-4 space-y-3"
                  >
                    <h3 className="font-display text-sm font-bold text-lime-300 uppercase">
                      Criar Novo Mundo no SQL
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Nome do mundo"
                        className="bg-[#11141a] border-2 border-[#3e4656] px-3 py-2 text-xs text-white outline-none focus:border-lime-400"
                      />
                      <input
                        type="text"
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="Descrição curta"
                        className="bg-[#11141a] border-2 border-[#3e4656] px-3 py-2 text-xs text-white outline-none focus:border-lime-400"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newPublic}
                          onChange={(e) => setNewPublic(e.target.checked)}
                          className="accent-lime-500"
                        />
                        <span>Público (aparece para amigos online)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cloneCurrent}
                          onChange={(e) => setCloneCurrent(e.target.checked)}
                          className="accent-lime-500"
                        />
                        <span>Salvar construções atuais neste mundo</span>
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="submit" disabled={creating} className={`${MC_GREEN} px-4 py-2 text-xs`}>
                        {creating ? 'Salvando...' : 'Criar e Salvar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCreateForm(false)}
                        className={`${MC_STONE} px-3 py-2 text-xs`}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}

                {/* My Worlds List */}
                {!account ? (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-5 text-center space-y-3">
                    <Lock className="w-8 h-8 text-amber-300 mx-auto" />
                    <p className="text-sm text-slate-200 font-semibold">
                      Faça login para ver e criar seus mundos salvos
                    </p>
                    <p className="text-xs text-slate-400">
                      Use qualquer usuário e senha (cria na hora!) ou sua conta Google.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab('account')}
                      className={`${MC_GREEN} px-5 py-2 text-xs`}
                    >
                      Entrar / Criar Conta
                    </button>
                  </div>
                ) : myWorlds.length === 0 ? (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-6 text-center text-xs text-slate-400">
                    Você ainda não tem mundos salvos no SQL. Clique em <strong className="text-white">Novo Mundo</strong> acima para salvar sua cidade!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {myWorlds.map((w) => (
                      <div
                        key={w.id}
                        className="bg-[#232833] border-2 border-[#3a4252] flex flex-col overflow-hidden"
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
                          <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-black/75 text-[10px] text-slate-200 border border-white/15">
                            {w.isPublic ? 'Público' : 'Privado'}
                          </span>
                        </div>
                        <div className="p-3 flex-1 flex flex-col gap-2">
                          <div>
                            <div className="font-display font-bold text-sm text-white truncate">{w.name}</div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {w.modifiedCount} blocos editados · {w.furnitureCount} móveis
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 bg-[#14171d] px-2 py-1 border border-[#303746]">
                            <span className="text-[11px] font-mono-tabular text-amber-300">
                              Código: {w.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(w.code)}
                              className="text-slate-300 hover:text-white"
                              title="Copiar código"
                            >
                              {copiedCode === w.code ? (
                                <Check className="w-3.5 h-3.5 text-lime-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <div className="flex items-center gap-2 mt-auto">
                            <button
                              type="button"
                              disabled={busyWorldId === w.id}
                              onClick={() => void handleEnterWorldClick(w)}
                              className={`${MC_GREEN} flex-1 py-1.5 text-xs`}
                            >
                              {busyWorldId === w.id ? 'Abrindo...' : 'Entrar'}
                            </button>
                            <button
                              type="button"
                              disabled={busyWorldId === w.id}
                              onClick={() => void handleDeleteWorld(w.id)}
                              className="p-1.5 bg-red-950/80 hover:bg-red-800 border-2 border-red-700/70 text-red-200"
                              title="Excluir mundo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: FRIENDS ONLINE */}
            {tab === 'online' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white uppercase">
                      Servidores & Mundos Públicos
                    </h2>
                    <p className="text-xs text-slate-400">
                      Entre no mapa de amigos em tempo real via WebSocket.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadWorlds()}
                    className={`${MC_STONE} px-3 py-1.5 text-xs flex items-center gap-1.5`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingWorlds ? 'animate-spin' : ''}`} />
                    <span>Atualizar</span>
                  </button>
                </div>

                {publicWorlds.length === 0 ? (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-6 text-center text-xs text-slate-400">
                    Nenhum mundo público criado ainda. Crie o primeiro na aba <strong className="text-white">Mundos</strong> e compartilhe o código!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {publicWorlds.map((w) => (
                      <div
                        key={w.id}
                        className="bg-[#232833] border-2 border-[#3a4252] hover:border-lime-500/80 p-3 flex items-center gap-3 transition-colors"
                      >
                        <div className="w-16 h-12 bg-[#101318] border border-[#3a4252] overflow-hidden shrink-0 flex items-center justify-center">
                          {w.previewImage ? (
                            <img src={w.previewImage} alt={w.name} className="w-full h-full object-cover" />
                          ) : (
                            <Globe className="w-6 h-6 text-emerald-500/50" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-sm text-white truncate">{w.name}</span>
                            <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 bg-[#12161c] text-amber-300 border border-[#303746]">
                              {w.code}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            Dono: @{w.ownerUsername} · {w.modifiedCount} blocos · {w.onlineCount} jogando agora
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busyWorldId === w.id}
                          onClick={() => void handleEnterWorldClick(w)}
                          className={`${MC_GREEN} px-4 py-2 text-xs shrink-0`}
                        >
                          {busyWorldId === w.id ? '...' : 'Entrar'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: SKINS */}
            {tab === 'skins' && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white uppercase">
                    Estúdio de Skin & Personagem
                  </h2>
                  <p className="text-xs text-slate-400">
                    Escolha uma skin pronta, personalize as cores ou envie sua textura PNG.
                  </p>
                </div>

                {/* Nickname input */}
                <div className="bg-[#232833] border-2 border-[#363d4d] p-3">
                  <label className="block text-[11px] font-semibold uppercase text-slate-300 mb-1">
                    Nome exibido acima da cabeça
                  </label>
                  <input
                    type="text"
                    value={displayNameDraft}
                    onChange={(e) => setDisplayNameDraft(e.target.value.slice(0, 24))}
                    placeholder="Seu apelido"
                    className="w-full bg-[#11141a] border-2 border-[#3e4656] px-3 py-2 text-xs text-white outline-none focus:border-lime-400"
                  />
                </div>

                {/* Skin Presets Grid */}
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
                        className={`p-2 text-left border-2 transition-colors ${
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
                        <div className="text-[10px] text-slate-400">{preset.tag}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Colors */}
                <div className="bg-[#232833] border-2 border-[#363d4d] p-3">
                  <div className="text-[11px] font-semibold uppercase text-slate-300 mb-2">
                    Cores personalizadas
                  </div>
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
                          className="w-full h-7 bg-transparent border border-white/20 cursor-pointer"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Upload Custom PNG Texture */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className={`${MC_STONE} px-3 py-2 text-xs flex items-center gap-2 cursor-pointer`}>
                    <Upload className="w-3.5 h-3.5" />
                    <span>{skinDraft.imageUrl ? 'Trocar Imagem PNG' : 'Enviar Skin (PNG/JPG)'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleSkinUpload(e.target.files?.[0])}
                    />
                  </label>
                  {skinDraft.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setSkinDraft((prev) => ({ ...prev, imageUrl: '' }))}
                      className="text-xs text-red-300 hover:underline"
                    >
                      Remover imagem
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={savingSkin}
                    onClick={() => void handleSaveSkin()}
                    className={`${MC_GREEN} px-5 py-2 text-xs ml-auto`}
                  >
                    {savingSkin ? 'Salvando...' : 'Aplicar e Salvar Skin'}
                  </button>
                </div>
              </div>
            )}

            {/* TAB: ACCOUNT */}
            {tab === 'account' && (
              <div className="max-w-md mx-auto space-y-4">
                {account ? (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-5 space-y-4 text-center">
                    <div className="w-12 h-12 mx-auto bg-emerald-600/25 border-2 border-emerald-500 flex items-center justify-center">
                      <User className="w-6 h-6 text-lime-300" />
                    </div>
                    <div>
                      <div className="font-display text-lg font-bold text-white">{account.displayName}</div>
                      <div className="text-xs font-mono-tabular text-slate-400">@{account.username}</div>
                    </div>
                    <p className="text-xs text-slate-300">
                      Sua conta está conectada ao Google Cloud SQL. Seus mundos, chats e skins ficam salvos automaticamente.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleLogoutClick()}
                      className={`${MC_STONE} w-full py-2.5 text-xs flex items-center justify-center gap-2`}
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sair da Conta</span>
                    </button>
                  </div>
                ) : (
                  <div className="bg-[#232833] border-2 border-[#363d4d] p-5 space-y-4">
                    <div className="flex border-2 border-[#15181e]">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('login');
                          setAuthError(null);
                        }}
                        className={`flex-1 py-2 text-xs font-display font-bold uppercase ${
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
                        className={`flex-1 py-2 text-xs font-display font-bold uppercase ${
                          authMode === 'register' ? 'bg-[#3c8527] text-white' : 'bg-[#1a1d24] text-slate-300'
                        }`}
                      >
                        Criar Conta
                      </button>
                    </div>

                    <p className="text-xs text-slate-300">
                      {authMode === 'register'
                        ? 'Crie qualquer usuário e senha para guardar seus mundos e jogar com amigos.'
                        : 'Entre com seu usuário e senha para acessar seus mundos salvos.'}
                    </p>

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
                        className="w-full bg-[#11141a] border-2 border-[#3e4656] px-3 py-2.5 text-sm text-white outline-none focus:border-lime-400"
                      />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Senha (mínimo 3 caracteres)"
                        autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                        className="w-full bg-[#11141a] border-2 border-[#3e4656] px-3 py-2.5 text-sm text-white outline-none focus:border-lime-400"
                      />
                      {authMode === 'register' && (
                        <input
                          type="text"
                          value={displayNameDraft}
                          onChange={(e) => setDisplayNameDraft(e.target.value.slice(0, 24))}
                          placeholder="Apelido no jogo (opcional)"
                          className="w-full bg-[#11141a] border-2 border-[#3e4656] px-3 py-2.5 text-sm text-white outline-none focus:border-lime-400"
                        />
                      )}
                      <button
                        type="submit"
                        disabled={authBusy}
                        className={`${MC_GREEN} w-full py-2.5 text-sm flex items-center justify-center gap-2`}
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
                      className={`${MC_STONE} w-full py-2.5 text-xs`}
                    >
                      Entrar com Google
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
