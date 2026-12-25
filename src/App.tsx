import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  ArrowUpFromLine,
  Banknote,
  Box,
  Briefcase,
  Car,
  Compass,
  Download,
  Droplets,
  Store,
  Eye,
  EyeOff,
  Feather,
  Gamepad2,
  LogOut,
  Maximize2,
  MessageCircle,
  Minimize2,
  Monitor,
  Moon,
  MoreHorizontal,
  Pause,
  PhoneIncoming,
  PhoneOff,
  Play,
  Shield,
  Redo2,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  Smartphone,
  Sun,
  Sunset,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { FurnitureBar } from './components/FurnitureBar';
import { GraphicsSettingsPanel } from './components/GraphicsSettingsPanel';
import type { ActiveStation } from './components/InteractiveBlockModal';
import { MobileHudControls } from './components/MobileHudControls';
import { PaintBar, PAINT_PRESETS } from './components/PaintBar';
import { NibSideMode, RotationMode, ShapeBar } from './components/ShapeBar';
import { RokuRemoteControl } from './components/RokuRemoteControl';
import type { RokuTvScreenHandle } from './components/RokuTvScreen';
import { SonyRemoteControl } from './components/SonyRemoteControl';
import type { PhoneAppId } from './components/IphoneOverlay';
import { PcFocusHud } from './components/PcFocusHud';
import type { PcWindowsDesktopHandle } from './components/PcWindowsDesktop';
import { GamepadSettingsModal } from './components/GamepadSettingsModal';
import { MinecraftLobby } from './components/MinecraftLobby';
import { MultiplayerChat } from './components/MultiplayerChat';
import { GameCalendarHud } from './components/GameCalendarHud';
import { SleepOverlay } from './components/SleepOverlay';
import { VoiceHudBar } from './components/VoiceHudBar';
import { LoadingScreen } from './components/LoadingScreen';

const FurnitureCatalogModal = lazy(() =>
  import('./components/FurnitureCatalogModal').then((m) => ({ default: m.FurnitureCatalogModal }))
);
const InteractiveBlockModal = lazy(() =>
  import('./components/InteractiveBlockModal').then((m) => ({ default: m.InteractiveBlockModal }))
);
const RokuTvScreen = lazy(() =>
  import('./components/RokuTvScreen').then((m) => ({ default: m.RokuTvScreen }))
);
const SonyAudioPlayer = lazy(() =>
  import('./components/SonyAudioPlayer').then((m) => ({ default: m.SonyAudioPlayer }))
);
const IphoneOverlay = lazy(() =>
  import('./components/IphoneOverlay').then((m) => ({ default: m.IphoneOverlay }))
);
const PcWindowsDesktop = lazy(() =>
  import('./components/PcWindowsDesktop').then((m) => ({ default: m.PcWindowsDesktop }))
);
const WiringGameModal = lazy(() =>
  import('./components/WiringGameModal').then((m) => ({ default: m.WiringGameModal }))
);
const YouTubeTvModal = lazy(() =>
  import('./components/YouTubeTvModal').then((m) => ({ default: m.YouTubeTvModal }))
);
const BankTerminalModal = lazy(() =>
  import('./components/BankTerminalModal').then((m) => ({ default: m.BankTerminalModal }))
);
const MarketCheckoutModal = lazy(() =>
  import('./components/MarketCheckoutModal').then((m) => ({ default: m.MarketCheckoutModal }))
);
const MarketShelfModal = lazy(() =>
  import('./components/MarketShelfModal').then((m) => ({ default: m.MarketShelfModal }))
);
const NpcInteractPanel = lazy(() =>
  import('./components/NpcInteractPanel').then((m) => ({ default: m.NpcInteractPanel }))
);
const PoliceEncounterOverlay = lazy(() =>
  import('./components/PoliceEncounterOverlay').then((m) => ({ default: m.PoliceEncounterOverlay }))
);
import { RotateDeviceOverlay } from './components/RotateDeviceOverlay';
import { auth, testFirestoreConnection } from './lib/firebase';
import type { CommerceAnchor } from './game/cityCommerce3D';
import {
  formatBRL,
  normalizeNick,
  type BankAccountState,
  type BankId,
  type MarketCartItem,
  type MarketOrderReceipt,
  type PantryItem,
  type PendingPixPayment,
  type PixTransactionRecord,
  type WhatsAppMsg,
} from './game/economyTypes';
import { PRODUCT_BY_ID, type ProductCategory } from './game/marketCatalog';
import {
  advanceClockToTimeOfDay,
  getGameCalendarState,
  getPendingPaydayMonthKeys,
  IN_GAME_MINUTES_PER_REAL_SECOND,
  loadGameClock,
  MONTHLY_SALARY_BRL,
  saveGameClock,
  type GameClockPersisted,
} from './game/gameClock';
import {
  computeCartTotal,
  creditMonthlySalary,
  ensureFirestoreBankAccount,
  getOrCreateLocalAccount,
  loadCart,
  loadLocalTransactions,
  loadLocalWhatsAppMessages,
  loadOrders,
  loadPantry,
  loadRecentFirestoreTransactions,
  performBankDeposit,
  performBankWithdraw,
  performCashMarketPurchase,
  performPixTransfer,
  recordMarketOrder,
  saveCart,
  saveLocalAccount,
  saveLocalTransaction,
  saveLocalWhatsAppMessage,
  savePantry,
  sendWhatsAppToDatabase,
  subscribeWhatsAppGlobal,
  updateBankProfile,
} from './game/realLifeStore';
import {
  JOB_BY_ID,
  getCareerStats,
  loadJobsState,
  saveJobsState,
  type ActiveShiftTask,
  type JobId,
  type JobsPersistedState,
} from './game/jobsSystem';
import { worldSim } from './game/worldSimulation';
import {
  ProximityVoiceManager,
  type IncomingCallInfo,
  type VoicePeerHud,
} from './game/voiceChat';
import {
  GamepadAction,
  GamepadConfig,
  getConnectedGamepads,
  loadGamepadConfig,
  sampleGamepad,
  saveGamepadConfig,
  triggerGamepadRumble,
} from './game/gamepad';
import { MultiplayerClient } from './game/multiplayerClient';
import type {
  AccountProfile,
  ChatMessageItem,
  RemotePlayerState,
  RoomSleepState,
  WorldDetail,
  WorldSummary,
} from './game/multiplayerTypes';
import { createDefaultSkin, PlayerSkinConfig, sanitizeSkinColors, sanitizeSkinImageUrl } from './game/skins';
import type { FurnitureSaveData } from './game/furniture';
import type { WorldSaveData } from './game/world';
import {
  BLOCKS,
  BlockId,
  BlockIdType,
  DEFAULT_HOTBAR,
  InteractiveType,
  PLACEABLE_BLOCKS,
} from './game/blocks';
import { FURNITURE_BY_ID, FurnitureDefinition } from './game/furniture';
import {
  ChestSlot,
  clearPersistedEntities,
  createEmptyChest,
  createEmptyFurnace,
  FurnaceState,
  getFuelSeconds,
  getSmeltOutput,
  loadPersistedEntities,
  NOTE_NAMES,
  PersistedEntities,
  savePersistedEntities,
} from './game/interactions';
import {
  buildBackupHtml,
  downloadBackupHtml,
  formatBackupDate,
  MapBackupPayload,
  parseBackupHtml,
} from './game/mapBackup';
import { BlockRotation, BlockShape, BlockShapeType, NIB_SIZE_OPTIONS, NibSizeIndex } from './game/shapes';
import { soundManager } from './game/sound';
import type { ControlMode, ScreenYouTubeInfo, SeatedFurnitureInfo, TimeOfDay, TvRemoteInfo, VoxelEngine, WeaponHudState } from './game/VoxelEngine';
import {
  getDefaultGraphicsSettings,
  GRAPHICS_PRESETS,
  GraphicsSettings,
  sanitizeGraphicsSettings,
} from './game/graphicsSettings';
import type { NearbyVehicleInfo, VehicleHudInfo } from './game/vehicles3D';
import type {
  NearbyCitizenOption,
  NearbyNpcInfo,
  PlayerEncounterSnapshot,
  PoliceCallSnapshot,
} from './game/npcCity3D';
import type { CrimeSceneReport } from './game/crimeScene3D';
import type { NpcDialogSnapshot } from './game/npcCatalog';
import { renderContrabandPreviewDataUrl } from './game/contrabandPreviews';

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

type CatalogFilter = 'Todos' | 'Arquitetura' | 'Construção' | 'Interativo' | 'Natural' | 'Especial' | 'Armas' | 'Drogas';

const PREFS_STORAGE_KEY = 'blococraft_prefs_v1';

interface SavedPrefs {
  controlMode: ControlMode;
  hotbar: BlockIdType[];
  activeSlot: number;
  timeOfDay: TimeOfDay;
  muted: boolean;
  sculptShape: BlockShapeType;
  slabThin?: boolean;
  slabCenter?: boolean;
  sculptRotationMode: RotationMode;
  nibSideMode?: NibSideMode;
  nibSize?: NibSizeIndex;
  paintColor: string;
  hudHidden?: boolean;
  fillSpaceMode?: boolean;
  graphics?: GraphicsSettings;
  toolsMigratedV2?: boolean;
  ceramicMigratedV3?: boolean;
  diagonalCeramicMigratedV4?: boolean;
}

function loadPrefs(): SavedPrefs {
  const defaults: SavedPrefs = {
    controlMode: 'mobile',
    hotbar: [...DEFAULT_HOTBAR],
    activeSlot: 0,
    timeOfDay: 'day',
    muted: false,
    sculptShape: BlockShape.FULL,
    slabThin: true,
    slabCenter: false,
    sculptRotationMode: 'auto',
    nibSideMode: 'auto',
    nibSize: 2,
    paintColor: '#f8fafc',
    hudHidden: false,
    fillSpaceMode: false,
    graphics: getDefaultGraphicsSettings(),
    toolsMigratedV2: true,
    ceramicMigratedV3: true,
    diagonalCeramicMigratedV4: true,
  };
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedPrefs>;
    const rawHotbar =
      Array.isArray(parsed.hotbar) &&
      parsed.hotbar.length === 9 &&
      parsed.hotbar.every((id) => typeof id === 'number' && id in BLOCKS)
        ? (parsed.hotbar as BlockIdType[])
        : [...defaults.hotbar];
    // Migrate away any removed CHISEL slot cleanly
    const validHotbar = rawHotbar.map((id, idx) =>
      id === BlockId.CHISEL
        ? (DEFAULT_HOTBAR.find((d) => !rawHotbar.includes(d)) ?? DEFAULT_HOTBAR[idx] ?? BlockId.PLANKS)
        : id
    );
    let finalHotbar = validHotbar;
    if (!parsed.toolsMigratedV2) {
      finalHotbar = [...validHotbar];
      if (!finalHotbar.includes(BlockId.TROWEL)) {
        const targetIdx = finalHotbar[4] !== BlockId.PAINT_ROLLER ? 4 : 5;
        finalHotbar[targetIdx] = BlockId.TROWEL;
      }
      if (!finalHotbar.includes(BlockId.PAINT_ROLLER)) {
        const targetIdx = finalHotbar[5] !== BlockId.TROWEL ? 5 : 4;
        finalHotbar[targetIdx] = BlockId.PAINT_ROLLER;
      }
    }
    if (!parsed.ceramicMigratedV3 && !finalHotbar.includes(BlockId.WHITE_CERAMIC)) {
      finalHotbar = [...finalHotbar];
      if (finalHotbar[2] === BlockId.CONCRETE_WHITE) {
        finalHotbar[2] = BlockId.WHITE_CERAMIC;
        if (finalHotbar[8] === BlockId.LOG) {
          finalHotbar[8] = BlockId.CONCRETE_WHITE;
        }
      } else {
        finalHotbar[8] = BlockId.WHITE_CERAMIC;
      }
    }
    if (!parsed.diagonalCeramicMigratedV4 && !finalHotbar.includes(BlockId.DIAGONAL_CERAMIC)) {
      finalHotbar = [...finalHotbar];
      if (finalHotbar[3] === BlockId.DOOR_WOOD) {
        finalHotbar[3] = BlockId.DIAGONAL_CERAMIC;
        if (
          finalHotbar[8] !== BlockId.WHITE_CERAMIC &&
          finalHotbar[8] !== BlockId.TROWEL &&
          finalHotbar[8] !== BlockId.PAINT_ROLLER
        ) {
          finalHotbar[8] = BlockId.DOOR_WOOD;
        }
      } else if (
        finalHotbar[8] !== BlockId.WHITE_CERAMIC &&
        finalHotbar[8] !== BlockId.TROWEL &&
        finalHotbar[8] !== BlockId.PAINT_ROLLER
      ) {
        finalHotbar[8] = BlockId.DIAGONAL_CERAMIC;
      } else {
        finalHotbar[3] = BlockId.DIAGONAL_CERAMIC;
      }
    }
    const validSlot =
      typeof parsed.activeSlot === 'number' && parsed.activeSlot >= 0 && parsed.activeSlot < 9
        ? Math.floor(parsed.activeSlot)
        : defaults.activeSlot;
    const validMode: ControlMode = parsed.controlMode === 'pc' ? 'pc' : 'mobile';
    const validTime: TimeOfDay =
      parsed.timeOfDay === 'sunset' || parsed.timeOfDay === 'night' ? parsed.timeOfDay : 'day';
    const validShape: BlockShapeType =
      typeof parsed.sculptShape === 'number' && parsed.sculptShape >= 0 && parsed.sculptShape <= BlockShape.BONECA
        ? (parsed.sculptShape as BlockShapeType)
        : defaults.sculptShape;
    const validRotMode: RotationMode =
      parsed.sculptRotationMode === 0 ||
      parsed.sculptRotationMode === 1 ||
      parsed.sculptRotationMode === 2 ||
      parsed.sculptRotationMode === 3
        ? parsed.sculptRotationMode
        : 'auto';
    const validNibSideMode: NibSideMode =
      parsed.nibSideMode === 'left' || parsed.nibSideMode === 'right' || parsed.nibSideMode === 'both'
        ? parsed.nibSideMode
        : 'auto';
    const validNibSize: NibSizeIndex =
      parsed.nibSize === 0 || parsed.nibSize === 1 || parsed.nibSize === 2 || parsed.nibSize === 3
        ? parsed.nibSize
        : 2;
    const validPaintColor =
      typeof parsed.paintColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.paintColor)
        ? parsed.paintColor
        : defaults.paintColor;
    return {
      controlMode: validMode,
      hotbar: finalHotbar,
      activeSlot: validSlot,
      timeOfDay: validTime,
      muted: Boolean(parsed.muted),
      sculptShape: validShape,
      slabThin: typeof parsed.slabThin === 'boolean' ? parsed.slabThin : true,
      slabCenter: Boolean(parsed.slabCenter),
      sculptRotationMode: validRotMode,
      nibSideMode: validNibSideMode,
      nibSize: validNibSize,
      paintColor: validPaintColor,
      hudHidden: Boolean(parsed.hudHidden),
      fillSpaceMode: Boolean(parsed.fillSpaceMode),
      graphics: sanitizeGraphicsSettings(parsed.graphics, defaults.graphics),
      toolsMigratedV2: true,
      ceramicMigratedV3: true,
      diagonalCeramicMigratedV4: true,
    };
  } catch {
    return defaults;
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<VoxelEngine | null>(null);
  const initialPrefs = useMemo(() => loadPrefs(), []);

  const [worldActive, setWorldActive] = useState(false);
  const pendingOnlineWorldRef = useRef<WorldDetail | null>(null);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [bootProgress, setBootProgress] = useState(0.05);
  const [bootLabel, setBootLabel] = useState('Preparando mundo...');
  const [bootDone, setBootDone] = useState(true);
  const [worldEnteringMsg, setWorldEnteringMsg] = useState<string | null>(null);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [controlMode, setControlMode] = useState<ControlMode>(initialPrefs.controlMode);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>('Todos');
  const [hotbar, setHotbar] = useState<BlockIdType[]>(initialPrefs.hotbar);
  const [activeSlot, setActiveSlot] = useState(initialPrefs.activeSlot);
  const [targetBlockName, setTargetBlockName] = useState<string | null>(null);
  const [coords, setCoords] = useState({ x: 0, y: 6, z: 0 });
  const [flyMode, setFlyMode] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(initialPrefs.timeOfDay);
  const [muted, setMuted] = useState(initialPrefs.muted);
  const [sonyRemoteOpen, setSonyRemoteOpen] = useState(false);
  const [modifiedCount, setModifiedCount] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<MapBackupPayload | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [breakRing, setBreakRing] = useState({ progress: 0, x: 0, y: 0 });
  const [activeStation, setActiveStation] = useState<ActiveStation | null>(null);
  const [wiringPrompt, setWiringPrompt] = useState<{ switchKey: string; lampKey: string } | null>(null);
  const [entities, setEntities] = useState<PersistedEntities>(() => loadPersistedEntities());
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [sculptShape, setSculptShape] = useState<BlockShapeType>(initialPrefs.sculptShape);
  const [slabThin, setSlabThin] = useState<boolean>(initialPrefs.slabThin ?? true);
  const [slabCenter, setSlabCenter] = useState<boolean>(Boolean(initialPrefs.slabCenter));
  const [sculptRotationMode, setSculptRotationMode] = useState<RotationMode>(initialPrefs.sculptRotationMode);
  const [nibSideMode, setNibSideMode] = useState<NibSideMode>(initialPrefs.nibSideMode ?? 'auto');
  const [nibSize, setNibSize] = useState<NibSizeIndex>(initialPrefs.nibSize ?? 2);
  const [adjustMode, setAdjustMode] = useState(false);
  const [fillSpaceMode, setFillSpaceMode] = useState<boolean>(Boolean(initialPrefs.fillSpaceMode));
  const [paintColor, setPaintColor] = useState<string>(initialPrefs.paintColor);
  const [hudHidden, setHudHidden] = useState<boolean>(Boolean(initialPrefs.hudHidden));
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(
    () => initialPrefs.graphics ?? getDefaultGraphicsSettings()
  );
  const [furnitureCatalogOpen, setFurnitureCatalogOpen] = useState(false);
  const [heldFurnitureId, setHeldFurnitureId] = useState<string | null>(null);
  const [furnitureYaw, setFurnitureYaw] = useState(0);
  const [furniturePreviews, setFurniturePreviews] = useState<Record<string, string>>({});
  const [furnitureSizes, setFurnitureSizes] = useState<Record<string, [number, number, number]>>({});
  const [seatedInfo, setSeatedInfo] = useState<SeatedFurnitureInfo | null>(null);
  const [vehicleHud, setVehicleHud] = useState<VehicleHudInfo | null>(null);
  const [nearbyVehicle, setNearbyVehicle] = useState<NearbyVehicleInfo | null>(null);
  const [nearbyNpc, setNearbyNpc] = useState<NearbyNpcInfo | null>(null);
  const [policeCallStatus, setPoliceCallStatus] = useState<PoliceCallSnapshot>({
    status: 'idle',
    reason: '',
    unitNumber: '',
    distance: 0,
    message: 'Central 190 pronta para atendimento.',
  });
  const [playerEncounter, setPlayerEncounter] = useState<PlayerEncounterSnapshot>({
    phase: 'idle',
    unitNumber: '',
    officerName: '',
    message: '',
  });
  const [crimeReport, setCrimeReport] = useState<CrimeSceneReport | null>(null);
  const [weaponHud, setWeaponHud] = useState<WeaponHudState | null>(null);
  const mobileFireTimerRef = useRef<number | null>(null);
  const stopMobileFire = useCallback(() => {
    if (mobileFireTimerRef.current !== null) {
      window.clearInterval(mobileFireTimerRef.current);
      mobileFireTimerRef.current = null;
    }
  }, []);
  const startMobileFire = useCallback(() => {
    stopMobileFire();
    engineRef.current?.fireWeapon();
    mobileFireTimerRef.current = window.setInterval(() => {
      engineRef.current?.fireWeapon();
    }, 105);
  }, [stopMobileFire]);
  useEffect(() => {
    if (!weaponHud) stopMobileFire();
    return stopMobileFire;
  }, [weaponHud, stopMobileFire]);
  const [nearbyCitizens, setNearbyCitizens] = useState<NearbyCitizenOption[]>([]);
  const [npcDialog, setNpcDialog] = useState<NpcDialogSnapshot | null>(null);
  const [tvRemote, setTvRemote] = useState<TvRemoteInfo | null>(null);
  const [screenYt, setScreenYt] = useState<ScreenYouTubeInfo | null>(null);
  const [youtubeOpen, setYoutubeOpen] = useState(false);
  const [youtubeStartFullscreen, setYoutubeStartFullscreen] = useState(false);
  const [interactWithTv, setInteractWithTv] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneInitialApp, setPhoneInitialApp] = useState<PhoneAppId>(null);
  const [phoneInitialBankTab, setPhoneInitialBankTab] = useState<
    'home' | 'transfer' | 'scan' | 'receive' | 'banks' | 'history' | undefined
  >(undefined);
  const [phoneBannerNotice, setPhoneBannerNotice] = useState<string | null>(null);
  const [bankAccount, setBankAccount] = useState<BankAccountState>(() =>
    getOrCreateLocalAccount('Construtor')
  );
  const bankAccountRef = useRef<BankAccountState>(bankAccount);
  bankAccountRef.current = bankAccount;
  const [pixTransactions, setPixTransactions] = useState<PixTransactionRecord[]>(() =>
    loadLocalTransactions()
  );
  const [whatsappMessages, setWhatsappMessages] = useState<WhatsAppMsg[]>(() =>
    loadLocalWhatsAppMessages()
  );
  const [cart, setCart] = useState<MarketCartItem[]>(() => loadCart());
  const [pantry, setPantry] = useState<PantryItem[]>(() => loadPantry());
  const [marketOrders, setMarketOrders] = useState<MarketOrderReceipt[]>(() => loadOrders());
  const [pendingPixPayment, setPendingPixPayment] = useState<PendingPixPayment | null>(null);
  const [nearbyCommerce, setNearbyCommerce] = useState<CommerceAnchor | null>(null);
  const [bankModalLabel, setBankModalLabel] = useState<string | null>(null);
  const [marketModal, setMarketModal] = useState<{
    mode: 'cart' | 'checkout';
    cashierName: string;
  } | null>(null);
  const [shelfModal, setShelfModal] = useState<{
    initialCategory: ProductCategory | 'Todos';
    title: string;
  } | null>(null);
  const [gameClock, setGameClock] = useState<GameClockPersisted>(() => loadGameClock());
  const gameClockRef = useRef<GameClockPersisted>(gameClock);
  const [paydayBanner, setPaydayBanner] = useState<string | null>(null);
  const paydayTimerRef = useRef<number | null>(null);
  const calendarState = useMemo(
    () => getGameCalendarState(gameClock.totalGameMinutes),
    [gameClock.totalGameMinutes]
  );
  const [jobsState, setJobsState] = useState<JobsPersistedState>(() => loadJobsState());
  const [activeShiftTask, setActiveShiftTask] = useState<ActiveShiftTask | null>(null);
  const jobsStateRef = useRef<JobsPersistedState>(jobsState);
  jobsStateRef.current = jobsState;
  const activeShiftTaskRef = useRef<ActiveShiftTask | null>(activeShiftTask);
  activeShiftTaskRef.current = activeShiftTask;
  const [isSleeping, setIsSleeping] = useState(false);
  const [sleepState, setSleepState] = useState<RoomSleepState | null>(null);
  const [soloSleepWaking, setSoloSleepWaking] = useState(false);
  const soloSleepTimerRef = useRef<number | null>(null);
  const isSleepingRef = useRef(false);
  const applySyncedClockRef = useRef<
    ((nextMinutes: number, nextTod?: TimeOfDay, silentPayday?: boolean) => void) | null
  >(null);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceLocalSpeaking, setVoiceLocalSpeaking] = useState(false);
  const [voicePeers, setVoicePeers] = useState<VoicePeerHud[]>([]);
  const [directCallTargetId, setDirectCallTargetId] = useState<string | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCallInfo | null>(null);
  const voiceManagerRef = useRef<ProximityVoiceManager | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const [pcState, setPcState] = useState<{
    uid: string;
    focused: boolean;
    bootFresh: boolean;
    zoom: 0 | 1 | 2;
  } | null>(null);
  const [pcTouchpadOpen, setPcTouchpadOpen] = useState(true);
  const [pcIframeActive, setPcIframeActive] = useState(false);
  const [effectiveAudioVol, setEffectiveAudioVol] = useState(60);
  const [audioOccluded, setAudioOccluded] = useState(false);
  const [tvZoomLevel, setTvZoomLevel] = useState<0 | 1 | 2>(0);
  const tvOverlayRef = useRef<HTMLDivElement | null>(null);
  const pcOverlayRef = useRef<HTMLDivElement | null>(null);
  const pcDesktopRef = useRef<PcWindowsDesktopHandle | null>(null);
  const rokuScreenRef = useRef<RokuTvScreenHandle | null>(null);

  // Lobby, Account (session token in memory only), Skin & WebSocket Multiplayer
  const [lobbyOpen, setLobbyOpen] = useState(true);
  // USB / Bluetooth Gamepad Controller state
  const [gamepadConfig, setGamepadConfig] = useState<GamepadConfig>(() => loadGamepadConfig());
  const [gamepadModalOpen, setGamepadModalOpen] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState<boolean>(() => getConnectedGamepads().length > 0);
  const gamepadConfigRef = useRef(gamepadConfig);
  gamepadConfigRef.current = gamepadConfig;
  const gpPrevPressedRef = useRef<Map<GamepadAction, boolean>>(new Map());
  const gpBreakRepeatRef = useRef(0);
  const gpPlaceRepeatRef = useRef(0);
  const [account, setAccount] = useState<AccountProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [guestName, setGuestName] = useState<string>(() => {
    try {
      return localStorage.getItem('blococraft_player_name') || 'Construtor';
    } catch {
      return 'Construtor';
    }
  });
  const [skin, setSkin] = useState<PlayerSkinConfig>(() => {
    try {
      const raw = localStorage.getItem('blococraft_player_skin_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PlayerSkinConfig>;
        const skinId = typeof parsed.skinId === 'string' ? parsed.skinId : 'builder';
        return {
          skinId,
          colors: sanitizeSkinColors(parsed.colors, skinId),
          imageUrl: sanitizeSkinImageUrl(parsed.imageUrl),
        };
      }
    } catch {
      // ignore
    }
    return createDefaultSkin();
  });
  const [activeWorld, setActiveWorld] = useState<WorldSummary | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const skinRef = useRef<PlayerSkinConfig>(skin);
  skinRef.current = skin;
  const authTokenRef = useRef<string | null>(authToken);
  authTokenRef.current = authToken;
  const accountRef = useRef<AccountProfile | null>(account);
  accountRef.current = account;
  const guestNameRef = useRef<string>(guestName);
  guestNameRef.current = guestName;
  useEffect(() => {
    engineRef.current?.setPlayerSkin(skin.skinId, skin.colors);
  }, [skin]);
  const toastTimerRef = useRef<number | null>(null);

  const activeBlockId = hotbar[activeSlot];
  const activeBlockDef = BLOCKS[activeBlockId];
  const heldFurnitureDef = heldFurnitureId ? FURNITURE_BY_ID[heldFurnitureId] : null;

  // Lazily generate isometric block thumbnails ONLY after entering a world (keeps lobby instant & Babylon-free!)
  const [blockPreviews, setBlockPreviews] = useState<Record<number, string>>({});
  useEffect(() => {
    if (!worldActive || Object.keys(blockPreviews).length > 0) return;
    let cancelled = false;
    void Promise.all([
      import('./game/textures'),
      import('./game/venezianaWindow'),
    ]).then(([texMod, venMod]) => {
      if (cancelled) return;
      const map: Record<number, string> = {};
      for (const id of PLACEABLE_BLOCKS) {
        const contrabandIcon = renderContrabandPreviewDataUrl(id);
        map[id] = contrabandIcon
          ? contrabandIcon
          : id === BlockId.VENEZIANA_WINDOW_3
            ? venMod.renderVenezianaBlockPreviewDataUrl()
            : texMod.getBlockPreviewUrl(id);
      }
      setBlockPreviews(map);
    });
    return () => {
      cancelled = true;
    };
  }, [worldActive, blockPreviews]);

  const hotbarRef = useRef(hotbar);
  hotbarRef.current = hotbar;
  const activeSlotRef = useRef(activeSlot);
  activeSlotRef.current = activeSlot;

  useEffect(() => {
    try {
      const payload: SavedPrefs = {
        controlMode,
        hotbar,
        activeSlot,
        timeOfDay,
        muted,
        sculptShape,
        slabThin,
        slabCenter,
        sculptRotationMode,
        nibSideMode,
        nibSize,
        paintColor,
        hudHidden,
        fillSpaceMode,
        graphics: graphicsSettings,
        toolsMigratedV2: true,
        ceramicMigratedV3: true,
        diagonalCeramicMigratedV4: true,
      };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [controlMode, hotbar, activeSlot, timeOfDay, muted, sculptShape, slabThin, slabCenter, sculptRotationMode, nibSideMode, nibSize, paintColor, hudHidden, fillSpaceMode, graphicsSettings]);

  const handleGraphicsSettingsChange = useCallback((next: GraphicsSettings) => {
    setGraphicsSettings(next);
    engineRef.current?.applyGraphicsSettings(next);
  }, []);

  const getChunkStats = useCallback(() => {
    return engineRef.current?.getChunkRuntimeStats() ?? null;
  }, []);

  const selectHotbarSlot = useCallback((slot: number) => {
    const clamped = ((slot % 9) + 9) % 9;
    setActiveSlot(clamped);
    setHeldFurnitureId(null);
    engineRef.current?.setHeldFurniture(null);
    const blockId = hotbarRef.current[clamped];
    const def = BLOCKS[blockId];
    if (!def?.sculptable && def?.specialShape !== 'door' && def?.specialShape !== 'window') {
      setAdjustMode(false);
      engineRef.current?.setAdjustMode(false);
    }
    engineRef.current?.setSelectedBlock(blockId, clamped);
  }, []);

  const handlePickBlock = useCallback((blockId: BlockIdType) => {
    setHeldFurnitureId(null);
    engineRef.current?.setHeldFurniture(null);
    const existingIdx = hotbarRef.current.indexOf(blockId);
    if (existingIdx !== -1) {
      selectHotbarSlot(existingIdx);
      return;
    }
    const slot = activeSlotRef.current;
    setHotbar((prev) => {
      const next = [...prev];
      next[slot] = blockId;
      return next;
    });
    engineRef.current?.setSelectedBlock(blockId, slot);
  }, [selectHotbarSlot]);

  const showActionToast = useCallback((msg: string) => {
    setActionToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setActionToast(null);
    }, 1800);
  }, []);

  const showPhoneBanner = useCallback((msg: string) => {
    setPhoneBannerNotice(msg);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setPhoneBannerNotice(null);
    }, 4000);
  }, []);

  // Sync Firebase Auth -> Firestore Bank Account, Transactions & WhatsApp Global Room
  useEffect(() => {
    let unsubWa: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubWa) {
        unsubWa();
        unsubWa = null;
      }
      if (!user) return;
      void testFirestoreConnection();
      void ensureFirestoreBankAccount(bankAccountRef.current).then((synced) => {
        setBankAccount(synced);
      });
      void loadRecentFirestoreTransactions(user.uid).then((remoteTxs) => {
        if (remoteTxs.length > 0) {
          setPixTransactions((prev) => {
            const byId = new Map<string, PixTransactionRecord>();
            for (const t of [...remoteTxs, ...prev]) byId.set(t.id, t);
            return Array.from(byId.values())
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .slice(0, 60);
          });
        }
      });
      const sub = subscribeWhatsAppGlobal((msgs) => {
        if (msgs.length > 0) {
          setWhatsappMessages((prev) => {
            const byId = new Map<string, WhatsAppMsg>();
            for (const m of [...prev, ...msgs]) byId.set(m.id, m);
            return Array.from(byId.values())
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
              .slice(-150);
          });
        }
      });
      if (sub) unsubWa = sub;
    });
    return () => {
      unsubAuth();
      if (unsubWa) unsubWa();
    };
  }, []);

  // Keep local bank profile name aligned with logged-in account or guest name
  useEffect(() => {
    const desiredName = (account?.displayName || guestName || 'Construtor').trim().slice(0, 32);
    if (!desiredName || bankAccountRef.current.displayName === desiredName) return;
    setBankAccount((prev) => {
      const nextNick = prev.source === 'local' ? normalizeNick(desiredName) : prev.nick;
      const next: BankAccountState = {
        ...prev,
        displayName: desiredName,
        nick: nextNick,
        pixKey: prev.source === 'local' ? `${nextNick}@realbank.pix` : prev.pixKey,
      };
      saveLocalAccount(next);
      return next;
    });
  }, [account?.displayName, guestName]);

  // Periodically feed local player pose to the WebRTC ProximityVoiceManager
  useEffect(() => {
    const id = window.setInterval(() => {
      const pose = engineRef.current?.getPlayerPose();
      if (pose && voiceManagerRef.current) {
        voiceManagerRef.current.setLocalPose(pose.x, pose.y, pose.z, pose.yaw);
      }
    }, 120);
    return () => window.clearInterval(id);
  }, []);

  // Keep central city history & police dossier calendar day synced with the game clock.
  useEffect(() => {
    worldSim.setCurrentDayNumber(calendarState.day);
  }, [calendarState.day]);

  // Advance active profession shift task timer every second.
  useEffect(() => {
    if (!activeShiftTask || activeShiftTask.status !== 'in_progress') return;
    const id = window.setInterval(() => {
      setActiveShiftTask((prev) => {
        if (!prev || prev.status !== 'in_progress') return prev;
        const nextSec = Math.min(prev.durationSec, prev.progressSec + 1);
        if (nextSec >= prev.durationSec) {
          showActionToast(`Tarefa concluída! Receba ${formatBRL(prev.payBRL)} no app Empregos.`);
          return { ...prev, progressSec: nextSec, status: 'ready_to_claim' };
        }
        return { ...prev, progressSec: nextSec };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeShiftTask?.id, activeShiftTask?.status, showActionToast]);

  const handleHireJob = useCallback(
    (jobId: JobId) => {
      const def = JOB_BY_ID[jobId];
      if (!def) return;
      setJobsState((prev) => {
        const next: JobsPersistedState = { ...prev, currentJobId: jobId };
        saveJobsState(next);
        return next;
      });
      setActiveShiftTask(null);
      showActionToast(`Contratado como ${def.title}! Uniforme: ${def.uniformLabel}.`);
    },
    [showActionToast]
  );

  const handleQuitJob = useCallback(() => {
    const curId = jobsStateRef.current.currentJobId;
    const title = curId ? JOB_BY_ID[curId]?.title : null;
    setJobsState((prev) => {
      const next: JobsPersistedState = { ...prev, currentJobId: null };
      saveJobsState(next);
      return next;
    });
    setActiveShiftTask(null);
    if (title) showActionToast(`Você pediu demissão de ${title}.`);
  }, [showActionToast]);

  const handleStartShiftTask = useCallback(
    (task: ActiveShiftTask) => {
      setActiveShiftTask(task);
      showActionToast(`Turno iniciado: ${task.title}`);
    },
    [showActionToast]
  );

  const handleClaimShiftTask = useCallback(() => {
    const task = activeShiftTaskRef.current;
    if (!task || task.status !== 'ready_to_claim') return;
    const job = JOB_BY_ID[task.jobId];
    if (!job) return;
    setActiveShiftTask(null);

    setBankAccount((prev) => {
      const next: BankAccountState = {
        ...prev,
        cashBalance: Math.round((prev.cashBalance + task.payBRL) * 100) / 100,
      };
      saveLocalAccount(next);
      return next;
    });

    setJobsState((prev) => {
      const cur = getCareerStats(prev, task.jobId);
      const nextXp = cur.xp + task.xpGain;
      const nextLevel = 1 + Math.floor(nextXp / 100);
      const nextRep = Math.min(5.0, Math.round((cur.reputation + 0.15) * 100) / 100);
      const next: JobsPersistedState = {
        ...prev,
        careers: {
          ...prev.careers,
          [task.jobId]: {
            xp: nextXp,
            level: nextLevel,
            reputation: nextRep,
            completedTasks: cur.completedTasks + 1,
            earnedTotalBRL: Math.round((cur.earnedTotalBRL + task.payBRL) * 100) / 100,
          },
        },
        history: [
          {
            id: task.id,
            jobTitle: job.title,
            taskTitle: task.title,
            payBRL: task.payBRL,
            atIso: new Date().toISOString(),
          },
          ...prev.history,
        ].slice(0, 30),
      };
      saveJobsState(next);
      return next;
    });

    showActionToast(`+${formatBRL(task.payBRL)} recebido! (${job.title})`);
  }, [showActionToast]);

  const addProductToCart = useCallback(
    (productId: string) => {
      const prod = PRODUCT_BY_ID[productId];
      if (!prod) return;
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.productId === productId);
        const next =
          idx >= 0
            ? prev.map((item, i) => (i === idx ? { ...item, qty: Math.min(99, item.qty + 1) } : item))
            : [...prev, { productId, qty: 1 }];
        saveCart(next);
        return next;
      });
      soundManager.playSelect();
      showActionToast(`+1 ${prod.name} • ${formatBRL(prod.price)}`);
    },
    [showActionToast]
  );

  const handleChangeCartQty = useCallback((productId: string, delta: number) => {
    setCart((prev) => {
      const exists = prev.some((item) => item.productId === productId);
      const next = exists
        ? prev
            .map((item) => (item.productId === productId ? { ...item, qty: item.qty + delta } : item))
            .filter((item) => item.qty > 0)
        : delta > 0
        ? [...prev, { productId, qty: delta }]
        : prev;
      saveCart(next);
      return next;
    });
    if (delta > 0) soundManager.playSelect();
  }, []);

  const handleClearCart = useCallback(() => {
    setCart([]);
    saveCart([]);
  }, []);

  const fulfillMarketOrder = useCallback(
    (method: 'pix' | 'cash', cashierName: string) => {
      const currentCart = cart;
      const total = computeCartTotal(currentCart);
      const orderItems = currentCart
        .map((c) => {
          const p = PRODUCT_BY_ID[c.productId];
          return p ? { productId: p.id, name: p.name, brand: p.brand, qty: c.qty, unitPrice: p.price } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      if (orderItems.length === 0) return;

      const receipt: MarketOrderReceipt = {
        id: `nfc_${Date.now().toString(36)}`,
        cashierName,
        paymentMethod: method,
        bankId: method === 'pix' ? bankAccountRef.current.bankId : undefined,
        total,
        items: orderItems.map(({ productId, name, qty, unitPrice }) => ({
          productId,
          name,
          qty,
          unitPrice,
        })),
        createdAt: new Date().toISOString(),
      };
      void recordMarketOrder(receipt);
      setMarketOrders((prev) => [receipt, ...prev].slice(0, 30));

      setPantry((prev) => {
        const map = new Map<string, PantryItem>();
        for (const p of prev) map.set(p.productId, { ...p });
        for (const item of orderItems) {
          const existing = map.get(item.productId);
          if (existing) {
            existing.qty += item.qty;
          } else {
            map.set(item.productId, {
              productId: item.productId,
              qty: item.qty,
            });
          }
        }
        const next = Array.from(map.values());
        savePantry(next);
        return next;
      });
      setCart([]);
      saveCart([]);
    },
    [cart]
  );

  const handleCommerceInteract = useCallback(
    (anchor: CommerceAnchor | null) => {
      if (!anchor) return;
      if (anchor.closed) {
        showActionToast(anchor.closedMessage || 'Este local está fechado agora.');
        soundManager.playRemoteBack();
        return;
      }
      if (anchor.kind === 'bank_atm') {
        if (document.pointerLockElement) document.exitPointerLock?.();
        engineRef.current?.setModalOpen(true);
        setBankModalLabel(anchor.bankLabel || anchor.label);
        soundManager.playRemoteClick();
      } else if (anchor.kind === 'market_product') {
        if (document.pointerLockElement) document.exitPointerLock?.();
        engineRef.current?.setModalOpen(true);
        const prod = anchor.productId ? PRODUCT_BY_ID[anchor.productId] : undefined;
        setShelfModal({
          initialCategory: prod?.category || 'Todos',
          title: prod ? `Prateleira • ${prod.category}` : 'Gôndola do Supermercado Horizonte',
        });
        soundManager.playRemoteClick();
      } else if (anchor.kind === 'market_cart') {
        if (document.pointerLockElement) document.exitPointerLock?.();
        engineRef.current?.setModalOpen(true);
        setMarketModal({ mode: 'cart', cashierName: 'Caixa' });
        soundManager.playRemoteClick();
      } else if (anchor.kind === 'market_checkout') {
        if (document.pointerLockElement) document.exitPointerLock?.();
        engineRef.current?.setModalOpen(true);
        setMarketModal({ mode: 'checkout', cashierName: anchor.cashierName || 'Carla' });
        soundManager.playRemoteClick();
      }
    },
    []
  );

  const handleSwitchBank = useCallback(
    async (bankId: BankId) => {
      const updated = await updateBankProfile(bankAccountRef.current, { bankId });
      setBankAccount(updated);
      showActionToast(`Banco principal alterado!`);
    },
    [showActionToast]
  );

  const handleBankDeposit = useCallback(
    async (opts: { amount: number; targetNick: string; targetBank: BankId }) => {
      const res = await performBankDeposit({
        account: bankAccountRef.current,
        amount: opts.amount,
        targetNick: opts.targetNick,
        targetBank: opts.targetBank,
      });
      if (!res.ok) return { ok: false, error: res.error };
      setBankAccount(res.account);
      if (res.tx) {
        setPixTransactions((prev) => [res.tx!, ...prev].slice(0, 60));
        if (!res.isSelf) {
          mpClientRef.current?.sendPixNotify({
            toNick: normalizeNick(opts.targetNick),
            fromNick: bankAccountRef.current.nick,
            fromBank: 'especie',
            toBank: opts.targetBank,
            amount: opts.amount,
            description: res.tx.description,
            txId: res.tx.id,
          });
        }
      }
      showActionToast(
        res.isSelf
          ? `Depósito de ${formatBRL(opts.amount)} no PIX!`
          : `Depósito enviado para @${normalizeNick(opts.targetNick)}`
      );
      return { ok: true, isSelf: res.isSelf };
    },
    [showActionToast]
  );

  const handleBankWithdraw = useCallback(
    async (amount: number) => {
      const res = await performBankWithdraw({ account: bankAccountRef.current, amount });
      if (!res.ok) return { ok: false, error: res.error };
      setBankAccount(res.account);
      if (res.tx) {
        setPixTransactions((prev) => [res.tx!, ...prev].slice(0, 60));
      }
      showActionToast(`Saque de ${formatBRL(amount)} em espécie!`);
      return { ok: true };
    },
    [showActionToast]
  );

  const handleSendPix = useCallback(
    async (toNick: string, toBank: BankId, amount: number, desc: string) => {
      const res = await performPixTransfer({
        account: bankAccountRef.current,
        toNick,
        toBank,
        amount,
        description: desc,
      });
      if (!res.ok) return { ok: false, error: res.error };
      setBankAccount(res.account);
      if (res.tx) {
        setPixTransactions((prev) => [res.tx!, ...prev].slice(0, 60));
      }
      mpClientRef.current?.sendPixNotify({
        toNick: normalizeNick(toNick),
        fromNick: bankAccountRef.current.nick,
        fromBank: bankAccountRef.current.bankId,
        toBank,
        amount,
        description: desc,
        txId: res.tx?.id || `pix_${Date.now().toString(36)}`,
      });
      showPhoneBanner(`PIX enviado: ${formatBRL(amount)} → @${normalizeNick(toNick)}`);
      return { ok: true };
    },
    [showPhoneBanner]
  );

  const handlePayPendingPix = useCallback(
    async (bankId: BankId) => {
      if (!pendingPixPayment) return { ok: false, error: 'Nenhum QR Code pendente.' };
      const payAmt = pendingPixPayment.amount;
      const cashierName = pendingPixPayment.cashierName || 'Caixa';
      const acc = { ...bankAccountRef.current, bankId };
      const res = await performPixTransfer({
        account: acc,
        toNick: pendingPixPayment.toNick || 'supermercado.horizonte',
        toBank: pendingPixPayment.toBank,
        amount: payAmt,
        description: `Compra Supermercado (${cashierName})`,
        isMarket: true,
      });
      if (!res.ok) return { ok: false, error: res.error };
      setBankAccount(res.account);
      if (res.tx) {
        setPixTransactions((prev) => [res.tx!, ...prev].slice(0, 60));
      }
      fulfillMarketOrder('pix', cashierName);
      setPendingPixPayment(null);
      showPhoneBanner(`Compra paga no PIX: ${formatBRL(payAmt)}!`);
      showActionToast(`PIX confirmado! Compras enviadas para a Despensa.`);
      return { ok: true };
    },
    [pendingPixPayment, fulfillMarketOrder, showPhoneBanner, showActionToast]
  );

  const handlePayMarketCash = useCallback(
    (cashierName: string) => {
      const total = computeCartTotal(cart);
      const res = performCashMarketPurchase({
        account: bankAccountRef.current,
        amount: total,
        description: `Compra em espécie (${cashierName})`,
      });
      if (!res.ok) return { ok: false, error: res.error };
      setBankAccount(res.account);
      if (res.tx) {
        setPixTransactions((prev) => [res.tx!, ...prev].slice(0, 60));
      }
      fulfillMarketOrder('cash', cashierName);
      showActionToast(`Pago ${formatBRL(total)} em dinheiro! Itens na Despensa.`);
      return { ok: true };
    },
    [cart, fulfillMarketOrder, showActionToast]
  );

  const handleSendWhatsApp = useCallback(
    (payload: {
      roomId: string;
      text: string;
      msgType?: WhatsAppMsg['msgType'];
      metaLabel?: string;
    }) => {
      const acc = bankAccountRef.current;
      const msg: WhatsAppMsg = {
        id: `wa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        roomId: payload.roomId,
        senderUid: acc.uid,
        senderNick: acc.nick,
        senderName: acc.displayName,
        text: payload.text,
        msgType: payload.msgType ?? 'text',
        metaLabel: payload.metaLabel,
        createdAt: new Date().toISOString(),
      };
      setWhatsappMessages(saveLocalWhatsAppMessage(msg));
      void sendWhatsAppToDatabase(msg);
      mpClientRef.current?.sendWhatsAppRelay({
        id: msg.id,
        roomId: msg.roomId,
        senderUid: msg.senderUid,
        senderNick: msg.senderNick,
        senderName: msg.senderName,
        text: msg.text,
        msgType: msg.msgType,
        metaLabel: msg.metaLabel,
        createdAt: msg.createdAt,
      });
    },
    []
  );

  const handleConsumePantryItem = useCallback(
    (productId: string) => {
      const prod = PRODUCT_BY_ID[productId];
      setPantry((prev) => {
        const next = prev
          .map((item) => (item.productId === productId ? { ...item, qty: item.qty - 1 } : item))
          .filter((item) => item.qty > 0);
        savePantry(next);
        return next;
      });
      soundManager.playSelect();
      if (prod) {
        showActionToast(`Você consumiu ${prod.name}!`);
      }
    },
    [showActionToast]
  );

  const handleToggleVoiceEnable = useCallback(async () => {
    const vm = voiceManagerRef.current;
    if (!vm) return;
    if (vm.isEnabled()) {
      vm.disable();
      setVoiceEnabled(false);
      setDirectCallTargetId(null);
      showActionToast('Call de voz encerrada');
    } else {
      const res = await vm.enable();
      if (!res.ok) {
        showActionToast(res.error || 'Não foi possível ativar o microfone');
        return;
      }
      setVoiceEnabled(true);
      setVoiceMuted(vm.isMuted());
      showActionToast('Voz por proximidade ativada!');
    }
  }, [showActionToast]);

  const handleToggleVoiceMute = useCallback(() => {
    const vm = voiceManagerRef.current;
    if (!vm || !vm.isEnabled()) return;
    vm.resumeAudio();
    const next = !vm.isMuted();
    vm.setMuted(next);
    setVoiceMuted(next);
  }, []);

  const handleStartDirectCall = useCallback(
    async (playerId: string, name?: string) => {
      const vm = voiceManagerRef.current;
      if (!vm) return;
      if (!vm.isEnabled()) {
        const res = await vm.enable();
        if (!res.ok) {
          showActionToast(res.error || 'Permita o microfone para ligar.');
          return;
        }
        setVoiceEnabled(true);
        setVoiceMuted(false);
      }
      vm.resumeAudio();
      vm.setDirectCall(playerId);
      setDirectCallTargetId(playerId);
      showActionToast(`Ligando para ${name || 'jogador'}...`);
    },
    [showActionToast]
  );

  const handleAcceptIncomingCall = useCallback(async () => {
    const vm = voiceManagerRef.current;
    if (!vm || !incomingCall) return;
    const { fromId, displayName } = incomingCall;
    setIncomingCall(null);
    const res = await vm.acceptIncomingCall(fromId);
    if (!res.ok) {
      showActionToast(res.error || 'Permita o microfone para atender.');
      return;
    }
    setVoiceEnabled(true);
    setVoiceMuted(vm.isMuted());
    setDirectCallTargetId(fromId);
    showActionToast(`Em ligação com ${displayName}`);
  }, [incomingCall, showActionToast]);

  const handleDeclineIncomingCall = useCallback(() => {
    const vm = voiceManagerRef.current;
    if (!vm || !incomingCall) return;
    vm.declineIncomingCall(incomingCall.fromId);
    setIncomingCall(null);
  }, [incomingCall]);

  const handleHangupDirectCall = useCallback(() => {
    voiceManagerRef.current?.setDirectCall(null);
    setDirectCallTargetId(null);
  }, []);

  const handlePickFurniture = useCallback(
    (furnitureId: string) => {
      setHeldFurnitureId(furnitureId);
      engineRef.current?.setHeldFurniture(furnitureId);
      const def = FURNITURE_BY_ID[furnitureId];
      if (def) {
        showActionToast(`Móvel selecionado: ${def.name}`);
      }
    },
    [showActionToast]
  );

  const handleToggleHud = useCallback(() => {
    setHudHidden((prev) => {
      const next = !prev;
      showActionToast(next ? 'Formatos ocultos (H ou toque no olho)' : 'Formatos exibidos');
      return next;
    });
  }, [showActionToast]);

  useEffect(() => {
    savePersistedEntities(entities);
  }, [entities]);

  // Live background smelting loop for all active furnaces
  useEffect(() => {
    const tickSec = 0.2;
    const cookDurationSec = 2.0;
    const timer = window.setInterval(() => {
      setEntities((prev) => {
        let changed = false;
        const nextFurnaces: Record<string, FurnaceState> = { ...prev.furnaces };

        for (const [key, f] of Object.entries(prev.furnaces)) {
          const outId = getSmeltOutput(f.input);
          const canOutput =
            outId !== null &&
            f.inputCount > 0 &&
            (f.output === null || (f.output === outId && f.outputCount < 64));

          if (f.burnTime <= 0 && !canOutput) continue;

          const nf = { ...f };
          changed = true;

          if (nf.burnTime > 0) {
            nf.burnTime = Math.max(0, nf.burnTime - tickSec);
          }

          if (canOutput && nf.burnTime <= 0 && nf.fuel && nf.fuelCount > 0) {
            const fuelSec = getFuelSeconds(nf.fuel);
            if (fuelSec > 0) {
              nf.burnTime = fuelSec;
              nf.maxBurnTime = fuelSec;
              nf.fuelCount -= 1;
              if (nf.fuelCount <= 0) nf.fuel = null;
            }
          }

          if (canOutput && nf.burnTime > 0 && outId !== null) {
            nf.cookProgress += tickSec / cookDurationSec;
            if (nf.cookProgress >= 1) {
              nf.cookProgress = 0;
              nf.inputCount -= 1;
              if (nf.inputCount <= 0) nf.input = null;
              if (nf.output === outId) {
                nf.outputCount = Math.min(64, nf.outputCount + 1);
              } else {
                nf.output = outId;
                nf.outputCount = 1;
              }
            }
          } else {
            nf.cookProgress = 0;
          }

          nextFurnaces[key] = nf;
        }

        return changed ? { ...prev, furnaces: nextFurnaces } : prev;
      });
    }, 200);

    return () => window.clearInterval(timer);
  }, []);

  const handleInteractBlock = useCallback(
    (type: InteractiveType, bx: number, by: number, bz: number) => {
      const key = `${bx},${by},${bz}`;
      if (type === 'note') {
        setEntities((prev) => {
          const curr = prev.notePitches[key] ?? -1;
          const nextPitch = (curr + 1) % NOTE_NAMES.length;
          soundManager.playNote(nextPitch);
          showActionToast(`♪ Nota: ${NOTE_NAMES[nextPitch]}`);
          return {
            ...prev,
            notePitches: { ...prev.notePitches, [key]: nextPitch },
          };
        });
        return;
      }
      if (type === 'chest' || type === 'furnace' || type === 'crafting') {
        setCatalogOpen(false);
        setFurnitureCatalogOpen(false);
        setActiveStation({ type, key, bx, by, bz });
        engineRef.current?.setModalOpen(true);
      }
    },
    [showActionToast]
  );

  const handleBlockBroken = useCallback((bx: number, by: number, bz: number) => {
    const key = `${bx},${by},${bz}`;
    setEntities((prev) => {
      if (!(key in prev.chests) && !(key in prev.furnaces) && !(key in prev.notePitches)) {
        return prev;
      }
      const chests = { ...prev.chests };
      const furnaces = { ...prev.furnaces };
      const notePitches = { ...prev.notePitches };
      delete chests[key];
      delete furnaces[key];
      delete notePitches[key];
      return { chests, furnaces, notePitches };
    });
    setActiveStation((curr) => (curr && curr.key === key ? null : curr));
  }, []);

  useEffect(() => {
    if (!worldActive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let initTimer: number | null = null;
    let engine: VoxelEngine | null = null;
    let voiceManager: ProximityVoiceManager | null = null;
    let mpClient: MultiplayerClient | null = null;

    const boot = async () => {
      if (cancelled) return;
      try {
        setBootDone(false);
        setBootProgress(0.04);
        setBootLabel('Baixando motor gráfico...');
        const { VoxelEngine: VoxelEngineClass } = await import('./game/VoxelEngine');
        if (cancelled) return;
        setBootProgress(0.09);
        setBootLabel('Iniciando motor 3D...');
        engine = new VoxelEngineClass(canvas, {
      onLoadProgress: (progress, label) => {
        if (cancelled) return;
        setBootProgress(progress);
        setBootLabel(label);
        if (progress >= 1) {
          const pendingWorld = pendingOnlineWorldRef.current;
          pendingOnlineWorldRef.current = null;
          if (pendingWorld && engine) {
            engine.importMapBackupSnapshot(
              (pendingWorld.worldData?.world ?? { deltas: {} }) as WorldSaveData,
              (pendingWorld.worldData?.furniture ?? { placed: [], removedDefaults: [] }) as FurnitureSaveData
            );
            engine.setTimeOfDay(pendingWorld.timeOfDay);
            setTimeOfDay(pendingWorld.timeOfDay);
            setChatMessages(pendingWorld.messages ?? []);
            setActiveWorld(pendingWorld);
            mpClientRef.current?.connect(pendingWorld.id, {
              worldCode: pendingWorld.code,
              token: authTokenRef.current ?? undefined,
              guestName: accountRef.current?.displayName || guestNameRef.current,
              skin: skinRef.current,
            });
          } else {
            engine?.setVehicleSelfPlayerId('local');
          }
          window.setTimeout(() => {
            if (cancelled) return;
            setStarted(true);
            setPaused(false);
            setLobbyOpen(false);
            engineRef.current?.setModalOpen(false);
            engineRef.current?.enterGame();
            setWorldEnteringMsg(null);
            setBootDone(true);
          }, 180);
        }
      },
      onTargetChange: (name) => setTargetBlockName(name),
      onPositionChange: (x, y, z) => setCoords({ x, y, z }),
      onPointerLockChange: (locked) => setPointerLocked(locked),
      onFlyModeChange: (flying) => setFlyMode(flying),
      onHotbarSlotChange: (slot) => selectHotbarSlot(slot),
      onPickBlock: (id) => handlePickBlock(id),
      onPickFurniture: (id) => handlePickFurniture(id),
      onFurnitureReady: (previews, sizes) => {
        setFurniturePreviews(previews);
        setFurnitureSizes(sizes);
      },
      onModifiedCountChange: (count) => setModifiedCount(count),
      onContextLostChange: (lost) => setContextLost(lost),
      onBreakProgress: (progress, x, y) => setBreakRing({ progress, x, y }),
      onInteractBlock: (type, bx, by, bz) => handleInteractBlock(type, bx, by, bz),
      onBlockBroken: (bx, by, bz) => handleBlockBroken(bx, by, bz),
      onToast: (msg) => showActionToast(msg),
      onHistoryChange: (undoAvail, redoAvail) => {
        setCanUndo(undoAvail);
        setCanRedo(redoAvail);
      },
      onWiringPrompt: (info) => {
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        engineRef.current?.setModalOpen(true);
        setWiringPrompt(info);
      },
      onSeatChange: (seat) => setSeatedInfo(seat),
      onTvRemoteChange: (remote) => {
        setTvRemote(remote);
        if (!remote) {
          setInteractWithTv(false);
        }
      },
      onScreenYouTubeChange: (info) => {
        setScreenYt(info);
        if (!info) {
          setInteractWithTv(false);
        }
      },
      onScreenAudioChange: (vol, occluded) => {
        setEffectiveAudioVol(vol);
        setAudioOccluded(occluded);
      },
      onTvZoomChange: (level) => setTvZoomLevel(level),
      onPcStateChange: (info) => {
        setPcState(info);
        if (info?.focused) {
          setPhoneOpen(false);
          setInteractWithTv(false);
          setSonyRemoteOpen(false);
        }
      },
      onSonyRemoteOpen: () => {
        setPhoneOpen(false);
        setInteractWithTv(false);
        setSonyRemoteOpen(true);
        if (document.pointerLockElement) document.exitPointerLock?.();
      },
      onWorldDelta: (voxels, furniture) => {
        mpClientRef.current?.sendWorldDelta(voxels, furniture);
      },
      onVehicleHudChange: (hud) => {
        setVehicleHud(hud);
      },
      onNearbyVehicleChange: (nearby) => {
        setNearbyVehicle(nearby);
      },
      onVehicleStateEmit: (state) => {
        mpClientRef.current?.sendVehicleUpdate(state);
      },
      onNearbyCommerceChange: (anchor) => {
        setNearbyCommerce(anchor);
      },
      onNearbyNpcChange: (npc) => {
        setNearbyNpc(npc);
      },
      onNpcDialogChange: (dialog) => {
        setNpcDialog(dialog);
      },
      onPoliceCallChange: (status) => {
        setPoliceCallStatus(status);
      },
      onPlayerEncounterChange: (enc) => {
        setPlayerEncounter(enc);
      },
      onAdvanceGameDay: () => {
        applySyncedClockRef.current?.(gameClockRef.current.totalGameMinutes + 1440);
      },
      onSetGameMinutes: (totalMinutes) => {
        applySyncedClockRef.current?.(totalMinutes);
      },
      onCrimeReportChange: (report) => {
        setCrimeReport(report);
      },
      onWeaponStateChange: (st) => {
        setWeaponHud(st);
      },
      onRobberyCashEarned: (amount) => {
        const cur = bankAccountRef.current;
        const credited: BankAccountState = {
          ...cur,
          cashBalance: Math.round((cur.cashBalance + amount) * 100) / 100,
          updatedAt: new Date().toISOString(),
        };
        saveLocalAccount(credited);
        bankAccountRef.current = credited;
        setBankAccount(credited);
      },
      });
      setWebglUnavailable(false);
    } catch (err) {
      console.warn('WebGL 3D engine unavailable:', err instanceof Error ? err.message : err);
      engine = null;
      setWebglUnavailable(true);
      setBootProgress(1);
      setBootDone(true);
    }

    engineRef.current = engine;

    voiceManager = new ProximityVoiceManager({
      onSendOffer: (toId, sdp, directCall) => {
        mpClientRef.current?.sendVoiceOffer(toId, sdp, directCall);
      },
      onSendAnswer: (toId, sdp) => {
        mpClientRef.current?.sendVoiceAnswer(toId, sdp);
      },
      onSendIce: (toId, candidate) => {
        mpClientRef.current?.sendVoiceIce(toId, candidate);
      },
      onSendState: (mutedState, speakingState, inCallWith, callAction, targetId) => {
        mpClientRef.current?.sendVoiceState(
          mutedState,
          speakingState,
          inCallWith,
          callAction,
          targetId
        );
      },
      onIncomingCall: (call) => {
        setIncomingCall(call);
      },
      onDirectCallChange: (targetPlayerId) => {
        setDirectCallTargetId(targetPlayerId);
      },
      onHudUpdate: (peers, localSpeaking) => {
        setVoicePeers(peers);
        setVoiceLocalSpeaking(localSpeaking);
        const speakingIds = new Set<string>();
        for (const p of peers) {
          if (p.speaking) speakingIds.add(p.playerId);
        }
        engine?.setSpeakingPlayers(speakingIds);
      },
    });
    voiceManagerRef.current = voiceManager;

    mpClient = new MultiplayerClient(skinRef.current, {
      onJoined: (info) => {
        engine?.setVehicleSelfPlayerId(info.selfId);
        voiceManager?.setSelfId(info.selfId);
        setChatMessages(info.messages);
        if (typeof info.clockMinutes === 'number') {
          applySyncedClockRef.current?.(info.clockMinutes, info.timeOfDay, true);
        } else {
          setTimeOfDay(info.timeOfDay);
          engine?.setTimeOfDay(info.timeOfDay);
        }
        setSleepState(info.sleepState ?? null);
        if (Array.isArray(info.vehicles)) {
          for (const v of info.vehicles) {
            engine?.applyRemoteVehicleState(v);
          }
        }
        showActionToast(`Online em "${info.worldName}" (#${info.worldCode})`);
      },
      onPlayersChange: (players) => {
        setRemotePlayers(players);
        engine?.setRemotePlayersTarget(players);
        voiceManager?.setRemotePlayers(players);
      },
      onPlayerLeave: (playerId) => {
        engine?.removePlayerFromVehicles(playerId);
      },
      onWorldDelta: (voxels, furniture) => {
        engine?.applyRemoteWorldDelta(voxels, furniture);
      },
      onVehicleUpdate: (_fromId, vehicle) => {
        engine?.applyRemoteVehicleState(vehicle);
      },
      onTimeChange: (tod) => {
        setTimeOfDay(tod);
        engine?.setTimeOfDay(tod);
      },
      onClockSync: (clockMinutes, _serverMs, tod) => {
        applySyncedClockRef.current?.(clockMinutes, tod);
      },
      onSleepState: (state) => {
        setSleepState(state);
      },
      onSleepWake: (ev) => {
        applySyncedClockRef.current?.(ev.clockMinutes, ev.timeOfDay);
        isSleepingRef.current = false;
        setIsSleeping(false);
        setSoloSleepWaking(false);
        const hrs = Math.floor(ev.skippedMinutes / 60);
        const mins = ev.skippedMinutes % 60;
        showActionToast(`Bom dia! Vocês dormiram ${hrs}h${mins > 0 ? `${String(mins).padStart(2, '0')}m` : ''}.`);
        soundManager.playRemoteOk();
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) => [...prev.slice(-49), msg]);
      },
      onVoiceOffer: (fromId, sdp, directCall) => {
        void voiceManager?.handleOffer(fromId, sdp, directCall);
      },
      onVoiceAnswer: (fromId, sdp) => {
        void voiceManager?.handleAnswer(fromId, sdp);
      },
      onVoiceIce: (fromId, candidate) => {
        void voiceManager?.handleIce(fromId, candidate);
      },
      onVoiceState: (fromId, mutedState, speakingState, inCallWith, callAction) => {
        voiceManager?.handlePeerState(fromId, mutedState, speakingState, inCallWith, callAction);
      },
      onPixReceived: (ev) => {
        const cur = bankAccountRef.current;
        if (normalizeNick(ev.toNick) !== cur.nick) return;
        const credited: BankAccountState = {
          ...cur,
          bankBalance: Math.round((cur.bankBalance + ev.amount) * 100) / 100,
          updatedAt: new Date().toISOString(),
        };
        saveLocalAccount(credited);
        setBankAccount(credited);
        const tx: PixTransactionRecord = {
          id: ev.txId || `pixin_${Date.now().toString(36)}`,
          fromUid: `nick_${normalizeNick(ev.fromNick)}`,
          toUid: cur.uid,
          fromNick: ev.fromNick,
          toNick: cur.nick,
          fromBank: ev.fromBank as BankId | 'especie' | 'mercado',
          toBank: ev.toBank as BankId | 'especie' | 'mercado',
          amount: ev.amount,
          kind: 'pix',
          description: ev.description || `PIX de @${ev.fromNick}`,
          createdAt: new Date().toISOString(),
        };
        setPixTransactions(saveLocalTransaction(tx));
        soundManager.playSelect();
        showPhoneBanner(`PIX recebido: +${formatBRL(ev.amount)} de @${ev.fromNick}`);
        showActionToast(`PIX recebido: +${formatBRL(ev.amount)} de @${ev.fromNick}!`);
      },
      onWhatsAppMessage: (incoming) => {
        const msg: WhatsAppMsg = {
          id: incoming.id,
          roomId: incoming.roomId,
          senderUid: incoming.senderUid,
          senderNick: incoming.senderNick,
          senderName: incoming.senderName,
          text: incoming.text,
          msgType: incoming.msgType,
          metaLabel: incoming.metaLabel,
          createdAt: incoming.createdAt || new Date().toISOString(),
        };
        setWhatsappMessages(saveLocalWhatsAppMessage(msg));
        if (incoming.senderNick !== bankAccountRef.current.nick) {
          showPhoneBanner(`WhatsApp • ${incoming.senderName}: ${incoming.text.slice(0, 32)}`);
        }
      },
      onPingChange: (ms) => setPingMs(ms),
      onStatusChange: (status) => setWsStatus(status),
      onError: (message) => showActionToast(message),
    });
    if (engine) {
      const eng = engine;
      const client = mpClient;
      client.setMotionGetter(() => eng.getPlayerSyncState());
      eng.registerTvOverlayElement(tvOverlayRef.current);
      eng.registerPcOverlayElement(pcOverlayRef.current);
      eng.setControlMode(initialPrefs.controlMode);
      eng.applyGraphicsSettings(initialPrefs.graphics ?? getDefaultGraphicsSettings());
      eng.setTimeOfDay(initialPrefs.timeOfDay);
      const initCal = getGameCalendarState(gameClockRef.current.totalGameMinutes);
      eng.syncTotalGameMinutes(gameClockRef.current.totalGameMinutes);
      eng.setGameHour(initCal.hour, initCal.minute);
      eng.setSculptShape(initialPrefs.sculptShape);
      eng.setSlabThin(initialPrefs.slabThin ?? true);
      eng.setSlabCenter(Boolean(initialPrefs.slabCenter));
      eng.setSculptRotationMode(initialPrefs.sculptRotationMode);
      eng.setNibSideMode(initialPrefs.nibSideMode ?? 'auto');
      eng.setNibSize(initialPrefs.nibSize ?? 2);
      eng.setFillSpaceMode(Boolean(initialPrefs.fillSpaceMode));
      eng.setPaintColor(initialPrefs.paintColor);
      eng.setSelectedBlock(initialPrefs.hotbar[initialPrefs.activeSlot], initialPrefs.activeSlot);
      eng.setPlayerSkin(skinRef.current.skinId, skinRef.current.colors);
      eng.setModalOpen(true);
    }
    mpClientRef.current = mpClient;
    soundManager.setMuted(initialPrefs.muted);
    };

    // Defer heavy 3D engine initialization by one frame so the crime-warning loading screen paints instantly
    initTimer = window.setTimeout(() => {
      void boot();
    }, 16);

    return () => {
      cancelled = true;
      if (initTimer !== null) {
        window.clearTimeout(initTimer);
      }
      voiceManager?.disable();
      voiceManagerRef.current = null;
      mpClient?.disconnect();
      mpClientRef.current = null;
      if (engine) {
        engine.registerTvOverlayElement(null);
        engine.registerPcOverlayElement(null);
        engine.dispose();
      }
      engineRef.current = null;
    };
  }, [
    worldActive,
    handlePickBlock,
    handlePickFurniture,
    selectHotbarSlot,
    handleInteractBlock,
    handleBlockBroken,
    showActionToast,
    showPhoneBanner,
    initialPrefs,
  ]);

  // Only capture 3D furniture thumbnails when the player actually opens the furniture catalog
  useEffect(() => {
    if (furnitureCatalogOpen && engineRef.current) {
      engineRef.current.requestFurniturePreviews();
    }
  }, [furnitureCatalogOpen]);

  // Keyboard shortcuts for Catalog (B / Tab), Furniture (M), Rotate (R), & Pause (ESC)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!started) return;
      if (e.code === 'KeyB' || e.code === 'Tab') {
        e.preventDefault();
        if (activeStation) {
          setActiveStation(null);
        }
        setFurnitureCatalogOpen(false);
        setCatalogOpen((prev) => {
          const next = !prev;
          engineRef.current?.setModalOpen(next || paused);
          if (!next && !paused && controlMode === 'pc') {
            engineRef.current?.requestLock();
          }
          return next;
        });
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        if (activeStation) {
          setActiveStation(null);
        }
        setCatalogOpen(false);
        setFurnitureCatalogOpen((prev) => {
          const next = !prev;
          engineRef.current?.setModalOpen(next || paused);
          if (!next && !paused && controlMode === 'pc') {
            engineRef.current?.requestLock();
          }
          return next;
        });
      } else if (e.code === 'Escape') {
        if (youtubeOpen) {
          setYoutubeOpen(false);
          setYoutubeStartFullscreen(false);
          engineRef.current?.setModalOpen(paused);
          if (!paused && controlMode === 'pc') {
            engineRef.current?.requestLock();
          }
        } else if (activeStation) {
          if (activeStation.type === 'chest') soundManager.playChestOpen(false);
          setActiveStation(null);
          engineRef.current?.setModalOpen(paused);
          if (!paused && controlMode === 'pc') {
            engineRef.current?.requestLock();
          }
        } else if (furnitureCatalogOpen) {
          setFurnitureCatalogOpen(false);
          engineRef.current?.setModalOpen(paused);
        } else if (catalogOpen) {
          setCatalogOpen(false);
          engineRef.current?.setModalOpen(paused);
        } else if (controlMode === 'mobile') {
          setPaused((prev) => {
            const next = !prev;
            if (next) setInteractWithTv(false);
            engineRef.current?.setModalOpen(next);
            return next;
          });
        }
      } else if (
        e.code === 'KeyR' &&
        heldFurnitureId !== null &&
        !paused &&
        !catalogOpen &&
        !furnitureCatalogOpen &&
        !activeStation
      ) {
        const nextYaw = engineRef.current?.rotateHeldFurniture(Math.PI / 4) ?? 0;
        setFurnitureYaw(nextYaw);
        soundManager.playSelect();
        const deg = Math.round((((nextYaw * 180) / Math.PI) % 360 + 360) % 360);
        showActionToast(`Ângulo do móvel: ${deg}°`);
      } else if (
        e.code === 'KeyR' &&
        heldFurnitureId === null &&
        activeBlockId === BlockId.PAINT_ROLLER &&
        !paused &&
        !catalogOpen &&
        !furnitureCatalogOpen &&
        !activeStation
      ) {
        const curIdx = PAINT_PRESETS.findIndex((p) => p.hex.toLowerCase() === paintColor.toLowerCase());
        const nextPreset = PAINT_PRESETS[(curIdx + 1) % PAINT_PRESETS.length];
        setPaintColor(nextPreset.hex);
        engineRef.current?.setPaintColor(nextPreset.hex);
        soundManager.playSelect();
        showActionToast(`Cor da tinta: ${nextPreset.name}`);
      } else if (
        e.code === 'KeyE' &&
        !paused &&
        !catalogOpen &&
        !furnitureCatalogOpen &&
        !activeStation &&
        !bankModalLabel &&
        !marketModal &&
        !shelfModal &&
        !vehicleHud &&
        nearbyCommerce
      ) {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          e.preventDefault();
          handleCommerceInteract(nearbyCommerce);
        }
      } else if (
        e.code === 'KeyE' &&
        !paused &&
        !catalogOpen &&
        !furnitureCatalogOpen &&
        !activeStation &&
        !bankModalLabel &&
        !marketModal &&
        !shelfModal &&
        !vehicleHud &&
        nearbyNpc
      ) {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          e.preventDefault();
          engineRef.current?.interactNearestNpc();
        }
      } else if (
        e.code === 'KeyH' &&
        !paused &&
        !catalogOpen &&
        !furnitureCatalogOpen &&
        !activeStation
      ) {
        e.preventDefault();
        handleToggleHud();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        !paused &&
        !catalogOpen &&
        !furnitureCatalogOpen &&
        !activeStation
      ) {
        if (e.code === 'KeyZ' && !e.shiftKey) {
          e.preventDefault();
          engineRef.current?.undo();
        } else if (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey)) {
          e.preventDefault();
          engineRef.current?.redo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    started,
    catalogOpen,
    furnitureCatalogOpen,
    heldFurnitureId,
    activeStation,
    youtubeOpen,
    paused,
    controlMode,
    activeBlockId,
    bankModalLabel,
    marketModal,
    shelfModal,
    vehicleHud,
    nearbyCommerce,
    nearbyNpc,
    handleCommerceInteract,
    paintColor,
    showActionToast,
    handleToggleHud,
  ]);

  // Sync living pedestrians, PM patrol cars & exact moving sun position whenever in-game clock changes
  useEffect(() => {
    engineRef.current?.setGameHour(calendarState.hour, calendarState.minute);
  }, [calendarState.hour, calendarState.minute]);

  // Close NPC dialog cleanly if player pauses, opens lobby, or enters a vehicle
  useEffect(() => {
    if ((paused || lobbyOpen || vehicleHud) && npcDialog) {
      engineRef.current?.closeNpcDialog();
    }
  }, [paused, lobbyOpen, vehicleHud, npcDialog]);

  const handleGamepadConfigChange = useCallback((next: GamepadConfig) => {
    setGamepadConfig(next);
    saveGamepadConfig(next);
  }, []);

  // USB / Bluetooth Gamepad connection events + live gameplay polling loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let prevConnected = getConnectedGamepads().length > 0;
    const syncConnected = () => setGamepadConnected(getConnectedGamepads().length > 0);

    const tick = (now: number) => {
      rafId = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const engine = engineRef.current;
      const gp = getConnectedGamepads()[0] ?? null;
      const nowConnected = Boolean(gp);
      if (nowConnected !== prevConnected) {
        prevConnected = nowConnected;
        setGamepadConnected(nowConnected);
      }

      if (!gp) {
        // Completely pause polling RAF when no controller is connected
        return;
      }

      const isModalOpen =
        lobbyOpen ||
        gamepadModalOpen ||
        catalogOpen ||
        furnitureCatalogOpen ||
        Boolean(activeStation) ||
        Boolean(wiringPrompt) ||
        youtubeOpen;

      if (!started || !engine || gamepadModalOpen || lobbyOpen) {
        engine?.setGamepadInput(0, 0, false, false, false, false);
        gpPrevPressedRef.current.clear();
        gpBreakRepeatRef.current = 0;
        gpPlaceRepeatRef.current = 0;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const sample = sampleGamepad(gp, gamepadConfigRef.current, dt, gpPrevPressedRef.current);

      if (sample.justPressed.togglePause) {
        soundManager.playSelect();
        if (furnitureCatalogOpen) {
          setFurnitureCatalogOpen(false);
          engine.setModalOpen(paused);
        } else if (catalogOpen) {
          setCatalogOpen(false);
          engine.setModalOpen(paused);
        } else {
          setPaused((prev) => {
            const next = !prev;
            engine.setModalOpen(next);
            return next;
          });
        }
      }

      if (paused || isModalOpen) {
        engine.setGamepadInput(0, 0, false, false, false, false);
        gpBreakRepeatRef.current = 0;
        gpPlaceRepeatRef.current = 0;
        rafId = requestAnimationFrame(tick);
        return;
      }

      engine.setGamepadInput(
        sample.fwd,
        sample.strafe,
        sample.jump,
        sample.descend,
        sample.sprint,
        sample.activeInput
      );
      if (sample.lookYaw !== 0 || sample.lookPitch !== 0) {
        engine.addLookDelta(sample.lookYaw, sample.lookPitch);
      }

      if (sample.justPressed.toggleFly) {
        soundManager.playSelect();
        engine.toggleFlyMode();
      }
      if (sample.justPressed.hotbarPrev) {
        selectHotbarSlot((activeSlotRef.current + 8) % 9);
      }
      if (sample.justPressed.hotbarNext) {
        selectHotbarSlot((activeSlotRef.current + 1) % 9);
      }
      if (sample.justPressed.pickBlock) {
        engine.triggerPick();
      }
      if (sample.justPressed.openCatalog) {
        soundManager.playSelect();
        setFurnitureCatalogOpen(false);
        setCatalogOpen(true);
        engine.setModalOpen(true);
      }
      if (sample.justPressed.openFurniture) {
        soundManager.playSelect();
        setCatalogOpen(false);
        setFurnitureCatalogOpen(true);
        engine.setModalOpen(true);
      }
      if (sample.justPressed.rotateItem) {
        if (heldFurnitureId !== null) {
          const nextYaw = engine.rotateHeldFurniture(Math.PI / 4);
          setFurnitureYaw(nextYaw);
          soundManager.playSelect();
          const deg = Math.round((((nextYaw * 180) / Math.PI) % 360 + 360) % 360);
          showActionToast(`Ângulo do móvel: ${deg}°`);
        } else if (activeBlockId === BlockId.PAINT_ROLLER) {
          const curIdx = PAINT_PRESETS.findIndex((p) => p.hex.toLowerCase() === paintColor.toLowerCase());
          const nextPreset = PAINT_PRESETS[(curIdx + 1) % PAINT_PRESETS.length];
          setPaintColor(nextPreset.hex);
          engine.setPaintColor(nextPreset.hex);
          soundManager.playSelect();
          showActionToast(`Cor da tinta: ${nextPreset.name}`);
        }
      }

      if (sample.justPressed.breakBlock) {
        engine.triggerBreak();
        triggerGamepadRumble(60, 0.25, 0.15);
        gpBreakRepeatRef.current = 0.26;
      } else if (sample.breakHeld) {
        gpBreakRepeatRef.current -= dt;
        if (gpBreakRepeatRef.current <= 0) {
          engine.triggerBreak();
          gpBreakRepeatRef.current = 0.2;
        }
      } else {
        gpBreakRepeatRef.current = 0;
      }

      if (sample.justPressed.placeBlock) {
        engine.triggerPlace();
        gpPlaceRepeatRef.current = 0.28;
      } else if (sample.placeHeld) {
        gpPlaceRepeatRef.current -= dt;
        if (gpPlaceRepeatRef.current <= 0) {
          engine.triggerPlace();
          gpPlaceRepeatRef.current = 0.22;
        }
      } else {
        gpPlaceRepeatRef.current = 0;
      }

      rafId = requestAnimationFrame(tick);
    };

    const onConnect = (e: GamepadEvent) => {
      syncConnected();
      if (!rafId) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
      showActionToast(`Controle conectado: ${e.gamepad.id.slice(0, 28)}`);
    };
    const onDisconnect = () => {
      syncConnected();
      engineRef.current?.setGamepadInput(0, 0, false, false, false, false);
      showActionToast('Controle USB desconectado');
    };
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    syncConnected();

    if (getConnectedGamepads().length > 0) {
      rafId = requestAnimationFrame(tick);
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
      engineRef.current?.setGamepadInput(0, 0, false, false, false, false);
    };
  }, [
    started,
    paused,
    lobbyOpen,
    gamepadModalOpen,
    catalogOpen,
    furnitureCatalogOpen,
    activeStation,
    wiringPrompt,
    youtubeOpen,
    heldFurnitureId,
    activeBlockId,
    paintColor,
    selectHotbarSlot,
    showActionToast,
  ]);

  const handleEnterGame = () => {
    setStarted(true);
    setPaused(false);
    setCatalogOpen(false);
    setFurnitureCatalogOpen(false);
    setActiveStation(null);
    setConfirmReset(false);
    engineRef.current?.setModalOpen(false);
    engineRef.current?.enterGame();
  };

  const handleOpenPause = () => {
    setToolsMenuOpen(false);
    setPaused(true);
    setCatalogOpen(false);
    setFurnitureCatalogOpen(false);
    setActiveStation(null);
    setYoutubeOpen(false);
    setYoutubeStartFullscreen(false);
    setInteractWithTv(false);
    engineRef.current?.setModalOpen(true);
  };

  const handleControlModeChange = (mode: ControlMode) => {
    setControlMode(mode);
    engineRef.current?.setControlMode(mode);
  };

  // Keep ref in sync so WebSocket callbacks always apply synced clock + payday safely
  const applySyncedClock = useCallback(
    (nextMinutes: number, explicitTod?: TimeOfDay, silentFirstJoin = false) => {
      const prev = gameClockRef.current;
      const nextCal = getGameCalendarState(nextMinutes);
      const tod = explicitTod ?? nextCal.timeOfDay;
      setTimeOfDay(tod);
      engineRef.current?.setTimeOfDay(tod);

      let nextLastPayday = prev.lastPaydayMonthKey;
      if (!silentFirstJoin && nextMinutes > prev.totalGameMinutes) {
        const pendingPaydays = getPendingPaydayMonthKeys(
          prev.totalGameMinutes,
          nextMinutes,
          prev.lastPaydayMonthKey
        );
        for (const p of pendingPaydays) {
          const { account: credited, tx } = creditMonthlySalary(
            bankAccountRef.current,
            p.label,
            MONTHLY_SALARY_BRL
          );
          bankAccountRef.current = credited;
          setBankAccount(credited);
          setPixTransactions((old) => [tx, ...old].slice(0, 60));
          nextLastPayday = p.monthKey;
          setPaydayBanner(`Dia 30! Salário de ${formatBRL(MONTHLY_SALARY_BRL)} depositado (${p.label})`);
          if (paydayTimerRef.current) window.clearTimeout(paydayTimerRef.current);
          paydayTimerRef.current = window.setTimeout(() => setPaydayBanner(null), 8000);
          showPhoneBanner(`Salário recebido: +${formatBRL(MONTHLY_SALARY_BRL)} (${p.label})`);
          soundManager.playRemoteOk();
        }
      } else if (silentFirstJoin && !nextLastPayday && nextCal.day >= 30) {
        // Avoid instant retroactive spam when first joining a room already on day 30
        nextLastPayday = prev.lastPaydayMonthKey;
      }

      const nextClock: GameClockPersisted = {
        totalGameMinutes: nextMinutes,
        lastRealMs: Date.now(),
        lastPaydayMonthKey: nextLastPayday,
      };
      gameClockRef.current = nextClock;
      engineRef.current?.syncTotalGameMinutes(nextMinutes);
      engineRef.current?.setGameHour(nextCal.hour, nextCal.minute);
      setGameClock(nextClock);
      saveGameClock(nextClock);
    },
    [showPhoneBanner]
  );

  useEffect(() => {
    applySyncedClockRef.current = applySyncedClock;
  }, [applySyncedClock]);

  const handleStartSleeping = useCallback(() => {
    if (!seatedInfo || seatedInfo.kind !== 'lie') return;
    if (document.pointerLockElement) document.exitPointerLock?.();
    isSleepingRef.current = true;
    setIsSleeping(true);
    setSoloSleepWaking(false);
    soundManager.playSelect();

    if (activeWorld && wsStatus === 'connected') {
      mpClientRef.current?.sendSleepToggle(true);
      return;
    }

    // Single-player / offline: fade dark with Zzz, then skip 7h to 8h!
    if (soloSleepTimerRef.current) window.clearTimeout(soloSleepTimerRef.current);
    setSoloSleepWaking(true);
    soloSleepTimerRef.current = window.setTimeout(() => {
      soloSleepTimerRef.current = null;
      if (!isSleepingRef.current) return;
      const skippedMinutes = 420 + Math.floor(Math.random() * 61); // 7h00 to 8h00
      const nextMinutes = gameClockRef.current.totalGameMinutes + skippedMinutes;
      applySyncedClock(nextMinutes);
      isSleepingRef.current = false;
      setIsSleeping(false);
      setSoloSleepWaking(false);
      const hrs = Math.floor(skippedMinutes / 60);
      const mins = skippedMinutes % 60;
      showActionToast(`Bom dia! Você dormiu ${hrs}h${mins > 0 ? `${String(mins).padStart(2, '0')}m` : ''}.`);
      soundManager.playRemoteOk();
    }, 2800);
  }, [seatedInfo, activeWorld, wsStatus, applySyncedClock, showActionToast]);

  const handleStopSleeping = useCallback((alsoStandUp = true) => {
    if (soloSleepTimerRef.current) {
      window.clearTimeout(soloSleepTimerRef.current);
      soloSleepTimerRef.current = null;
    }
    const wasSleeping = isSleepingRef.current;
    isSleepingRef.current = false;
    setIsSleeping(false);
    setSoloSleepWaking(false);
    if (wasSleeping && activeWorld && wsStatus === 'connected') {
      mpClientRef.current?.sendSleepToggle(false);
    }
    if (alsoStandUp) {
      engineRef.current?.standUpFromFurniture();
    }
  }, [activeWorld, wsStatus]);

  // Ensure getting out of bed always cancels sleep vote immediately
  useEffect(() => {
    if (!seatedInfo && isSleepingRef.current) {
      handleStopSleeping(false);
    }
  }, [seatedInfo, handleStopSleeping]);

  const handleTimeChange = (tod: TimeOfDay) => {
    setTimeOfDay(tod);
    engineRef.current?.setTimeOfDay(tod);
    // Advance clock smoothly to match selected lighting period
    const cur = gameClockRef.current;
    const advancedMinutes = advanceClockToTimeOfDay(cur.totalGameMinutes, tod);
    applySyncedClock(advancedMinutes, tod);
    if (activeWorld) {
      mpClientRef.current?.sendTimeOfDay(tod);
    }
  };

  // Accelerated real-time clock: every 15 real minutes = 12 in-game hours.
  // Automatically syncs sky lighting and pays R$ 1.742,00 on Day 30 of each month!
  useEffect(() => {
    if (!started || lobbyOpen) return;
    // Reset anchor so staying paused in the menu/lobby never jumps world time forward
    gameClockRef.current = {
      ...gameClockRef.current,
      lastRealMs: Date.now(),
    };
    let tickCount = 0;
    const timer = window.setInterval(() => {
      const now = Date.now();
      const prev = gameClockRef.current;
      const elapsedSec = Math.min(15, Math.max(0.25, (now - prev.lastRealMs) / 1000));
      const nextMinutes = prev.totalGameMinutes + elapsedSec * IN_GAME_MINUTES_PER_REAL_SECOND;

      const prevCal = getGameCalendarState(prev.totalGameMinutes);
      const nextCal = getGameCalendarState(nextMinutes);

      // Update sky lighting when period shifts
      if (prevCal.timeOfDay !== nextCal.timeOfDay) {
        setTimeOfDay(nextCal.timeOfDay);
        engineRef.current?.setTimeOfDay(nextCal.timeOfDay);
      }

      // Check Day 30 payday
      const pendingPaydays = getPendingPaydayMonthKeys(
        prev.totalGameMinutes,
        nextMinutes,
        prev.lastPaydayMonthKey
      );
      let nextLastPayday = prev.lastPaydayMonthKey;
      for (const p of pendingPaydays) {
        const { account: credited, tx } = creditMonthlySalary(
          bankAccountRef.current,
          p.label,
          MONTHLY_SALARY_BRL
        );
        bankAccountRef.current = credited;
        setBankAccount(credited);
        setPixTransactions((old) => [tx, ...old].slice(0, 60));
        nextLastPayday = p.monthKey;

        setPaydayBanner(`Dia 30! Salário de ${formatBRL(MONTHLY_SALARY_BRL)} depositado no seu banco!`);
        if (paydayTimerRef.current) window.clearTimeout(paydayTimerRef.current);
        paydayTimerRef.current = window.setTimeout(() => setPaydayBanner(null), 8000);
        showPhoneBanner(`Salário recebido: +${formatBRL(MONTHLY_SALARY_BRL)} (${p.label})`);
        soundManager.playRemoteOk();
      }

      const nextClock: GameClockPersisted = {
        totalGameMinutes: nextMinutes,
        lastRealMs: now,
        lastPaydayMonthKey: nextLastPayday,
      };
      gameClockRef.current = nextClock;
      engineRef.current?.syncTotalGameMinutes(nextMinutes);
      tickCount++;
      // Throttle React state update to ~2.5s intervals (or immediately on payday/period change) to prevent full-tree lag
      if (tickCount % 3 === 0 || pendingPaydays.length > 0 || prevCal.timeOfDay !== nextCal.timeOfDay) {
        setGameClock(nextClock);
      }
      if (tickCount % 6 === 0 || pendingPaydays.length > 0) {
        saveGameClock(nextClock);
      }
    }, 1000);

    const persistNow = () => {
      saveGameClock(gameClockRef.current);
    };
    const onVisibility = () => {
      if (document.hidden) persistNow();
    };
    window.addEventListener('beforeunload', persistNow);
    window.addEventListener('pagehide', persistNow);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('beforeunload', persistNow);
      window.removeEventListener('pagehide', persistNow);
      document.removeEventListener('visibilitychange', onVisibility);
      persistNow();
    };
  }, [started, lobbyOpen, showPhoneBanner]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundManager.setMuted(next);
  };

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      window.dispatchEvent(new Event('resize'));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen?.()
        .then(() => {
          const ori = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
          return ori?.lock?.('landscape');
        })
        .catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleToggleFly = () => {
    engineRef.current?.toggleFlyMode();
  };

  const handleSelectSculptShape = (shape: BlockShapeType) => {
    setSculptShape(shape);
    engineRef.current?.setSculptShape(shape);
    if (shape === BlockShape.FULL) {
      showActionToast('Formato: Bloco Normal');
    } else if (shape === BlockShape.WALL_CENTER) {
      showActionToast('Formato: Parede (Centro)');
    } else if (shape === BlockShape.WALL_EDGE) {
      showActionToast('Formato: Parede (Borda)');
    } else if (shape === BlockShape.SLAB_BOTTOM) {
      showActionToast(slabThin ? (slabCenter ? 'Formato: Laje Fina (Meio)' : 'Formato: Laje Fina ↓ (24cm)') : 'Formato: Laje Meia ↓');
    } else if (shape === BlockShape.SLAB_TOP) {
      showActionToast(slabThin ? 'Formato: Laje Fina ↑ (24cm)' : 'Formato: Laje Meia ↑');
    } else if (shape === BlockShape.PILLAR) {
      showActionToast(slabThin ? 'Formato: Pilar Deitado' : 'Formato: Pilar em pé');
    }
  };

  const handleSelectSlabThin = (thin: boolean) => {
    setSlabThin(thin);
    engineRef.current?.setSlabThin(thin);
    if (sculptShape === BlockShape.PILLAR) {
      showActionToast(thin ? 'Pilar: Deitado (26cm)' : 'Pilar: Em pé');
    } else {
      showActionToast(thin ? 'Espessura: Fina (24cm - igual parede)' : 'Espessura: Meia altura (50cm)');
    }
  };

  const handleSelectSlabCenter = (center: boolean) => {
    setSlabCenter(center);
    engineRef.current?.setSlabCenter(center);
    if (sculptShape === BlockShape.PILLAR) {
      showActionToast(center ? 'Pilar deitado: Teto' : 'Pilar deitado: Chão');
    } else if (center) {
      showActionToast('Laje Fina: Meio (deitada)');
    }
  };

  const handleCycleRotation = () => {
    const order: RotationMode[] = ['auto', 0, 1, 2, 3];
    const next = order[(order.indexOf(sculptRotationMode) + 1) % order.length];
    setSculptRotationMode(next);
    engineRef.current?.setSculptRotationMode(next);
    showActionToast(next === 'auto' ? 'Direção: Automática' : `Direção travada: ${(next as BlockRotation) * 90}°`);
  };

  const handleToggleAdjustMode = () => {
    const next = !adjustMode;
    setAdjustMode(next);
    engineRef.current?.setAdjustMode(next);
    if (next && fillSpaceMode) {
      setFillSpaceMode(false);
      engineRef.current?.setFillSpaceMode(false);
    }
    showActionToast(next ? 'Modo Girar Bloco ativo' : 'Modo Construir ativo');
  };

  const handleToggleFillSpaceMode = () => {
    const next = !fillSpaceMode;
    setFillSpaceMode(next);
    engineRef.current?.setFillSpaceMode(next);
    if (next && adjustMode) {
      setAdjustMode(false);
      engineRef.current?.setAdjustMode(false);
    }
    showActionToast(next ? 'Preencher Espaço ativo — toque nos vãos para preencher' : 'Preencher Espaço desativado');
  };

  const handleAlignFillPieces = () => {
    const count = engineRef.current?.alignFillPieces() ?? 0;
    showActionToast(
      count > 0
        ? `${count} preenchimento${count > 1 ? 's' : ''} organizado${count > 1 ? 's' : ''} com as paredes!`
        : 'Todos os preenchimentos já estão alinhados!'
    );
  };

  const handleSelectNibSideMode = (mode: NibSideMode) => {
    setNibSideMode(mode);
    engineRef.current?.setNibSideMode(mode);
    const labelMap: Record<NibSideMode, string> = {
      auto: 'Automático',
      left: 'Esquerda',
      right: 'Direita',
      both: 'Dois lados (vão central)',
    };
    showActionToast(`Lado da boneca: ${labelMap[mode]}`);
  };

  const handleSelectNibSize = (size: NibSizeIndex) => {
    setNibSize(size);
    engineRef.current?.setNibSize(size);
    const opt = NIB_SIZE_OPTIONS.find((o) => o.id === size);
    showActionToast(`Largura da boneca: ${opt?.label ?? '1/2'}`);
  };

  const handleSelectPaintColor = useCallback((hex: string) => {
    setPaintColor(hex);
    engineRef.current?.setPaintColor(hex);
  }, []);

  const handleResetWorld = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    clearPersistedEntities();
    setEntities({ chests: {}, furnaces: {}, notePitches: {} });
    setActiveStation(null);
    setFurnitureCatalogOpen(false);
    setHeldFurnitureId(null);
    engineRef.current?.setHeldFurniture(null);
    engineRef.current?.resetWorld();
    setConfirmReset(false);
    setPaused(false);
    setStarted(true);
    engineRef.current?.setModalOpen(false);
    engineRef.current?.enterGame();
  };

  const handleExportBackup = () => {
    const engine = engineRef.current;
    if (!engine) return;
    try {
      setBackupError(null);
      const snapshot = engine.exportMapBackupSnapshot();
      const now = new Date();
      const payload: MapBackupPayload = {
        format: 'blococraft-map-backup',
        version: 1,
        mapName: 'Meu Mapa REAL CRAFT',
        exportedAt: now.toISOString(),
        modifiedCount: snapshot.modifiedCount,
        furnitureCount: snapshot.furnitureCount,
        playerPos: snapshot.playerPos,
        previewImage: snapshot.previewImage,
        world: snapshot.world,
        furniture: snapshot.furniture,
        entities,
      };
      const html = buildBackupHtml(payload);
      const fileName = downloadBackupHtml(html, now);
      soundManager.playClick();
      showActionToast(`Backup salvo: ${fileName}`);
    } catch {
      setBackupError('Não foi possível gerar o arquivo de backup.');
    }
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setBackupError(null);
      const text = await file.text();
      const parsed = parseBackupHtml(text);
      setPendingBackup(parsed);
      soundManager.playClick();
    } catch (err) {
      setPendingBackup(null);
      setBackupError(err instanceof Error ? err.message : 'Erro ao ler o arquivo .html.');
    }
  };

  const handleConfirmImportBackup = () => {
    if (!pendingBackup || !engineRef.current) return;
    savePersistedEntities(pendingBackup.entities);
    setEntities(pendingBackup.entities);
    setActiveStation(null);
    setFurnitureCatalogOpen(false);
    setCatalogOpen(false);
    setHeldFurnitureId(null);
    engineRef.current.setHeldFurniture(null);
    engineRef.current.importMapBackupSnapshot(pendingBackup.world, pendingBackup.furniture);
    setPendingBackup(null);
    setBackupError(null);
    setConfirmReset(false);
    setPaused(false);
    setStarted(true);
    engineRef.current.setModalOpen(false);
    engineRef.current.enterGame();
    soundManager.playClick();
    showActionToast(`Mapa carregado (${formatBackupDate(pendingBackup.exportedAt)})`);
  };

  const handleSelectCatalogBlock = (blockId: BlockIdType) => {
    const slot = activeSlot;
    setHotbar((prev) => {
      const next = [...prev];
      next[slot] = blockId;
      return next;
    });
    setHeldFurnitureId(null);
    engineRef.current?.setHeldFurniture(null);
    engineRef.current?.setSelectedBlock(blockId, slot);
    soundManager.playSelect();
    setCatalogOpen(false);
    engineRef.current?.setModalOpen(paused);
    if (!paused && controlMode === 'pc') {
      engineRef.current?.requestLock();
    }
  };

  const handleSelectFurniture = (item: FurnitureDefinition) => {
    setHeldFurnitureId(item.id);
    engineRef.current?.setHeldFurniture(item.id);
    setFurnitureCatalogOpen(false);
    setCatalogOpen(false);
    engineRef.current?.setModalOpen(paused);
    showActionToast(`Móvel selecionado: ${item.name}`);
    if (!paused && controlMode === 'pc') {
      engineRef.current?.requestLock();
    }
  };

  const handleExitFurnitureMode = () => {
    setHeldFurnitureId(null);
    engineRef.current?.setHeldFurniture(null);
    showActionToast('Modo Blocos ativo');
  };

  const handleRotateHeldFurniture = (stepRad: number) => {
    const nextYaw = engineRef.current?.rotateHeldFurniture(stepRad) ?? 0;
    setFurnitureYaw(nextYaw);
  };

  const filteredCatalogBlocks = useMemo(() => {
    if (catalogFilter === 'Todos') return PLACEABLE_BLOCKS;
    return PLACEABLE_BLOCKS.filter((id) => BLOCKS[id].category === catalogFilter);
  }, [catalogFilter]);

  const pcFocused = Boolean(pcState?.focused);

  const showPauseOverlay =
    !lobbyOpen &&
    (!started ||
      paused ||
      (controlMode === 'pc' &&
        !pointerLocked &&
        !catalogOpen &&
        !furnitureCatalogOpen &&
        !activeStation &&
        !wiringPrompt &&
        !youtubeOpen &&
        !pcFocused)) &&
    !contextLost;

  const isActivelyPlaying =
    started &&
    !lobbyOpen &&
    !paused &&
    !catalogOpen &&
    !furnitureCatalogOpen &&
    !activeStation &&
    !wiringPrompt &&
    !youtubeOpen &&
    !pcFocused &&
    !contextLost &&
    (controlMode === 'mobile' || pointerLocked);

  const shouldRenderTvScreen =
    Boolean(screenYt) &&
    started &&
    !youtubeOpen &&
    !paused &&
    !catalogOpen &&
    !furnitureCatalogOpen &&
    !activeStation &&
    !wiringPrompt &&
    !pcFocused &&
    !contextLost;

  const shouldRenderPcScreen =
    Boolean(pcState) &&
    started &&
    !youtubeOpen &&
    !paused &&
    !catalogOpen &&
    !furnitureCatalogOpen &&
    !activeStation &&
    !wiringPrompt &&
    !contextLost;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 touch-none select-none">
      {/* Babylon.js WebGL Viewport — mounted ONLY after leaving the lobby so the lobby uses 0 GPU/RAM! */}
      {worldActive && (
        <canvas
          ref={canvasRef}
          className={`block w-full h-full outline-none touch-none ${
            controlMode === 'pc' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
          }`}
          aria-label="Mundo 3D estilo Minecraft em Babylon.js"
        />
      )}
      <Suspense fallback={null}>

      {/* 3D Perspective-Projected Multi · Roku TV Screen Overlay (occluded by walls!) */}
      <div
        ref={tvOverlayRef}
        className="w-[640px] h-[360px] origin-top-left fixed left-0 top-0 z-[5] bg-black overflow-hidden rounded-[2px]"
        style={{
          opacity: 0,
          visibility: 'hidden',
          pointerEvents: interactWithTv && shouldRenderTvScreen ? 'auto' : 'none',
          willChange: 'transform',
        }}
      >
        {shouldRenderTvScreen && screenYt && (
          <RokuTvScreen
            ref={rokuScreenRef}
            tvOn={Boolean(screenYt)}
            tvVolume={screenYt.volume}
            effectiveAudioVolume={effectiveAudioVol}
            audioOccluded={audioOccluded}
            zoomLevel={tvZoomLevel}
            hasLed={screenYt.hasLed}
            ledMode={screenYt.ledMode}
            activeVideoId={screenYt.videoId && YT_ID_RE.test(screenYt.videoId) ? screenYt.videoId : undefined}
            activeVideoTitle={screenYt.title}
            crimeReport={crimeReport}
            playerSkin={skin}
            playerName={guestName}
            onBindLiveFeedCanvas={(c) => engineRef.current?.setCrimeLiveFeedCanvas(c)}
            onPlayVideo={(id, title) => engineRef.current?.setActiveTvYouTube(id, title)}
            onClearVideo={() => engineRef.current?.clearActiveTvYouTube()}
            onTogglePower={() => engineRef.current?.toggleActiveTvPower()}
            onAdjustVolume={(d) => engineRef.current?.adjustActiveTvVolume(d)}
            onCycleLed={() => engineRef.current?.cycleActiveTvLed()}
            onCycleZoom={() => engineRef.current?.cycleTvZoom()}
            onCloseRemote={() => {
              setInteractWithTv(false);
              engineRef.current?.closeTvRemote();
            }}
          />
        )}
      </div>

      {/* 3D Perspective-Projected High-Res Windows 10 PC Screen Overlay (occluded by walls!) */}
      <div
        ref={pcOverlayRef}
        onPointerDown={(e) => {
          if (pcState?.focused) e.stopPropagation();
        }}
        onPointerUp={(e) => {
          if (pcState?.focused) e.stopPropagation();
        }}
        onWheel={(e) => {
          if (pcState?.focused) e.stopPropagation();
        }}
        className={
          pcState?.focused && pcState.zoom === 2
            ? 'fixed inset-0 z-[45] bg-black flex items-center justify-center overflow-hidden'
            : 'w-[1280px] h-[720px] origin-top-left fixed left-0 top-0 z-[6] bg-black overflow-hidden rounded-[2px]'
        }
        style={{
          opacity: 0,
          visibility: 'hidden',
          pointerEvents: pcState?.focused && shouldRenderPcScreen ? 'auto' : 'none',
          willChange: 'transform',
        }}
      >
        {shouldRenderPcScreen && pcState && (
          <div
            className="shrink-0 w-[1280px] h-[720px] origin-center"
            style={
              pcState.focused && pcState.zoom === 2
                ? {
                    transform: `scale(${Math.min(
                      typeof window !== 'undefined' ? window.innerWidth / 1280 : 1,
                      typeof window !== 'undefined' ? window.innerHeight / 720 : 1
                    )})`,
                  }
                : undefined
            }
          >
            <PcWindowsDesktop
              ref={pcDesktopRef}
              bootFresh={pcState.bootFresh}
              focused={pcState.focused}
              showVirtualCursor={controlMode === 'mobile' || pcTouchpadOpen}
              onRequestInteract={() => engineRef.current?.focusPc(pcState.uid, false)}
              onAppOpenChange={(active) => setPcIframeActive(active)}
              onExitFocus={() => {
                engineRef.current?.exitPcFocus();
                if (!paused && controlMode === 'pc') {
                  engineRef.current?.requestLock();
                }
              }}
              onShutdown={() => {
                engineRef.current?.setPcPowered(pcState.uid, false);
                if (!paused && controlMode === 'pc') {
                  engineRef.current?.requestLock();
                }
              }}
            />
          </div>
        )}
      </div>

      {/* WebGL Context Lost / Unavailable Fallback */}
      {(contextLost || (webglUnavailable && started && !lobbyOpen && !phoneOpen && !bankModalLabel && !marketModal)) && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-6 text-center">
          <Box className="w-10 h-10 text-emerald-400 mb-4" />
          <h2 className="font-display text-2xl font-bold text-white mb-2">
            {contextLost ? 'Contexto gráfico WebGL interrompido' : 'Renderização 3D (WebGL) indisponível neste navegador'}
          </h2>
          <p className="text-sm text-slate-300 max-w-md mb-6">
            {contextLost
              ? 'O celular suspendeu temporariamente o 3D para economizar memória. Toque abaixo para restaurar no modo leve.'
              : 'Seu celular/navegador pode estar sem memória gráfica ou com WebGL desativado. Feche outras abas e tente novamente no Modo Leve — enquanto isso, o iPhone (PIX, WhatsApp, TikTok), Banco 24h e Mercado funcionam normalmente.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!contextLost && (
              <button
                type="button"
                onClick={() => {
                  setPhoneInitialApp(null);
                  setPhoneOpen(true);
                }}
                className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors flex items-center gap-2"
              >
                <Smartphone className="w-4 h-4" />
                Abrir iPhone (PIX / WhatsApp / TikTok)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                try {
                  const raw = localStorage.getItem(PREFS_STORAGE_KEY);
                  const parsed = raw ? JSON.parse(raw) : {};
                  localStorage.setItem(
                    PREFS_STORAGE_KEY,
                    JSON.stringify({ ...parsed, graphics: { ...GRAPHICS_PRESETS.eco } })
                  );
                } catch {
                  // ignore storage errors
                }
                window.location.reload();
              }}
              className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors"
            >
              Recarregar no Modo Leve
            </button>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {started && !contextLost && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-1.5 sm:p-2.5 md:p-3">
          {/* Top HUD Strip (Compact, single non-wrapping row, zero overlap) */}
          <div className="flex items-center justify-between gap-1 flex-nowrap min-w-0">
            {/* Top-left: Compact Coords + Calendar + Undo/Redo */}
            <div className="flex items-center gap-1 min-w-0">
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto h-7 sm:h-8 bg-slate-950/75 border border-white/15 rounded-lg px-1.5 sm:px-2 flex items-center gap-1 text-[10px] sm:text-xs text-slate-200 shadow min-w-0 shrink"
              >
                <Compass className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" />
                <span className="font-mono-tabular tracking-tight text-white whitespace-nowrap">
                  {coords.x},{coords.y},{coords.z}
                </span>
                {targetBlockName && (
                  <>
                    <span className="text-slate-500 hidden xl:inline" aria-hidden="true">·</span>
                    <span className="text-emerald-300 font-medium hidden xl:inline truncate max-w-[130px]">
                      {targetBlockName}
                    </span>
                  </>
                )}
              </div>

              {started && !lobbyOpen && (
                <GameCalendarHud
                  calendar={calendarState}
                  lastPaydayMonthKey={gameClock.lastPaydayMonthKey}
                  onOpenBank={() => {
                    setPhoneInitialApp('bank');
                    setPhoneInitialBankTab('home');
                    setPhoneOpen(true);
                  }}
                />
              )}

              {paydayBanner && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="fixed top-11 sm:top-12 left-1/2 -translate-x-1/2 z-[125] pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 text-slate-950 font-black text-[11px] sm:text-xs shadow-2xl border border-yellow-200 max-w-[92vw]"
                >
                  <Banknote className="w-4 h-4 shrink-0" />
                  <span className="truncate">{paydayBanner}</span>
                </div>
              )}

              {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  className="pointer-events-auto h-7 sm:h-8 flex items-center bg-slate-950/75 border border-white/15 rounded-lg p-0.5 shadow shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => engineRef.current?.undo()}
                    disabled={!canUndo}
                    aria-label="Desfazer última ação"
                    title="Desfazer (Ctrl+Z)"
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded flex items-center justify-center transition-colors ${
                      canUndo
                        ? 'text-white hover:bg-white/15 active:bg-white/25'
                        : 'text-slate-500 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <div className="w-px h-3.5 bg-white/15" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => engineRef.current?.redo()}
                    disabled={!canRedo}
                    aria-label="Refazer ação"
                    title="Refazer (Ctrl+Y)"
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded flex items-center justify-center transition-colors ${
                      canRedo
                        ? 'text-white hover:bg-white/15 active:bg-white/25'
                        : 'text-slate-500 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Top-right: Compact quick bar (Fly, Voice, iPhone, More Tools, Menu) */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              className="pointer-events-auto relative flex items-center gap-0.5 bg-slate-950/75 border border-white/15 rounded-lg p-0.5 shadow shrink-0"
            >
              <button
                type="button"
                onClick={handleToggleFly}
                className={`h-7 sm:h-8 px-1.5 sm:px-2 rounded-md flex items-center justify-center gap-1 text-[10px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  flyMode
                    ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
                title="Alternar Modo Voo (V)"
                aria-label={flyMode ? 'Desativar voo' : 'Ativar voo'}
              >
                <Feather className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden xl:inline">{flyMode ? 'Voando' : 'Voar'}</span>
              </button>

              {started && !lobbyOpen && (
                <>
                  <div className="w-px h-5 bg-white/15 mx-0.5" aria-hidden="true" />
                  <VoiceHudBar
                    enabled={voiceEnabled}
                    muted={voiceMuted}
                    localSpeaking={voiceLocalSpeaking}
                    peers={voicePeers}
                    directCallTargetId={directCallTargetId}
                    onToggleEnable={handleToggleVoiceEnable}
                    onToggleMute={handleToggleVoiceMute}
                    onHangupDirect={handleHangupDirectCall}
                    onOpenChange={(open) => {
                      if (open) setToolsMenuOpen(false);
                    }}
                    onDirectCall={(pid) => {
                      const peer = voicePeers.find((p) => p.playerId === pid);
                      void handleStartDirectCall(pid, peer?.displayName);
                    }}
                  />
                  {incomingCall && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      className="fixed top-14 left-1/2 -translate-x-1/2 z-[120] pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-950/95 border border-emerald-400/50 shadow-2xl backdrop-blur-md text-white"
                    >
                      <span className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 animate-pulse shrink-0">
                        <PhoneIncoming className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 pr-1">
                        <div className="text-[11px] font-semibold text-emerald-300 leading-tight">
                          Ligação recebida
                        </div>
                        <div className="text-xs font-bold truncate max-w-[140px]">
                          {incomingCall.displayName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleAcceptIncomingCall()}
                        className="h-8 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <PhoneIncoming className="w-3.5 h-3.5" />
                        Atender
                      </button>
                      <button
                        type="button"
                        onClick={handleDeclineIncomingCall}
                        className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <PhoneOff className="w-3.5 h-3.5" />
                        Recusar
                      </button>
                    </div>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  setToolsMenuOpen(false);
                  setPhoneInitialApp(null);
                  setPhoneInitialBankTab(undefined);
                  setNearbyCitizens(engineRef.current?.getNearbyCitizens() ?? []);
                  setPhoneOpen((v) => !v);
                }}
                aria-label={phoneOpen ? 'Fechar iPhone' : 'Abrir iPhone'}
                title={phoneOpen ? 'Fechar iPhone' : 'Abrir iPhone'}
                className={`h-7 sm:h-8 px-1.5 sm:px-2 rounded-md flex items-center justify-center gap-1 text-[10px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 relative ${
                  phoneOpen
                    ? 'bg-sky-500 text-slate-950 font-semibold border border-sky-300 shadow-inner'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden xl:inline">iPhone</span>
                {pendingPixPayment && !phoneOpen && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400 border border-slate-950 animate-pulse" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  setToolsMenuOpen((v) => !v);
                }}
                aria-label="Mais ferramentas"
                title="Mais opções (Clima, Som, Tela, Carteira, Controle)"
                className={`h-7 sm:h-8 px-1.5 rounded-md flex items-center justify-center relative transition-colors shrink-0 ${
                  toolsMenuOpen
                    ? 'bg-white/20 text-white'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <MoreHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                {(cart.length > 0 || gamepadConnected) && !toolsMenuOpen && (
                  <span
                    className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                      cart.length > 0 ? 'bg-amber-400' : 'bg-lime-400'
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenPause}
                aria-label="Pausar e Menu"
                title="Menu e Configurações (ESC)"
                className="h-7 sm:h-8 px-1.5 sm:px-2 rounded-md flex items-center justify-center gap-1 bg-white/10 hover:bg-white/20 text-white text-[10px] sm:text-xs font-medium transition-colors shrink-0"
              >
                <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden lg:inline">Menu</span>
              </button>

              {/* Organized More Tools Popover */}
              {toolsMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setToolsMenuOpen(false);
                    }}
                  />
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute right-0 top-full mt-1.5 w-56 max-h-[calc(100vh-52px)] overflow-y-auto rounded-xl bg-slate-950/95 border border-white/15 p-1.5 text-slate-100 shadow-2xl z-40 flex flex-col gap-0.5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleTimeChange(
                          timeOfDay === 'day' ? 'sunset' : timeOfDay === 'sunset' ? 'night' : 'day'
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-lg flex items-center justify-between text-xs hover:bg-white/10 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        {timeOfDay === 'day' && <Sun className="w-4 h-4 text-amber-300" />}
                        {timeOfDay === 'sunset' && <Sunset className="w-4 h-4 text-orange-300" />}
                        {timeOfDay === 'night' && <Moon className="w-4 h-4 text-sky-300" />}
                        <span>Horário do dia</span>
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {timeOfDay === 'day' ? 'Dia' : timeOfDay === 'sunset' ? 'Tarde' : 'Noite'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center justify-between text-xs hover:bg-white/10 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        {muted ? (
                          <VolumeX className="w-4 h-4 text-rose-300" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-emerald-300" />
                        )}
                        <span>Som do jogo</span>
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {muted ? 'Mudo' : 'Ligado'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleToggleFullscreen();
                        setToolsMenuOpen(false);
                      }}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center justify-between text-xs hover:bg-white/10 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        {isFullscreen ? (
                          <Minimize2 className="w-4 h-4 text-sky-300" />
                        ) : (
                          <Maximize2 className="w-4 h-4 text-sky-300" />
                        )}
                        <span>{isFullscreen ? 'Sair tela cheia' : 'Tela cheia'}</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleHud}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center justify-between text-xs hover:bg-white/10 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        {hudHidden ? (
                          <Eye className="w-4 h-4 text-emerald-300" />
                        ) : (
                          <EyeOff className="w-4 h-4 text-slate-300" />
                        )}
                        <span>Barras de formatos</span>
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {hudHidden ? 'Oculta' : 'Visível'}
                      </span>
                    </button>

                    <div className="my-1 h-px bg-white/10" aria-hidden="true" />

                    <button
                      type="button"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        if (document.pointerLockElement) document.exitPointerLock?.();
                        engineRef.current?.setModalOpen(true);
                        setMarketModal({ mode: 'cart', cashierName: 'Carla' });
                        soundManager.playSelect();
                      }}
                      className="w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-xs bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-400/20 text-emerald-100 transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="flex flex-col items-start leading-tight">
                          <span className="font-semibold">Carteira &amp; PIX</span>
                          <span className="text-[10px] text-emerald-300/90 font-mono-tabular">
                            {formatBRL(bankAccount.cashBalance)} · PIX {formatBRL(bankAccount.bankBalance)}
                          </span>
                        </span>
                      </span>
                      {cart.length > 0 && (
                        <span className="flex items-center gap-0.5 bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded-full text-[10px] font-black shrink-0">
                          <ShoppingCart className="w-3 h-3" />
                          {cart.reduce((s, i) => s + i.qty, 0)}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        if (document.pointerLockElement) document.exitPointerLock?.();
                        engineRef.current?.setModalOpen(true);
                        setShelfModal({
                          initialCategory: 'Todos',
                          title: 'Gôndola do Supermercado Horizonte',
                        });
                        soundManager.playSelect();
                      }}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center justify-between text-xs hover:bg-white/10 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Store className="w-4 h-4 text-yellow-300" />
                        <span>Prateleiras do Mercado</span>
                      </span>
                      <span className="text-[10px] font-bold text-yellow-300">2.800+</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        soundManager.playSelect();
                        setGamepadModalOpen(true);
                        engineRef.current?.setModalOpen(true);
                        if (document.pointerLockElement) document.exitPointerLock?.();
                      }}
                      className="w-full h-9 px-2.5 rounded-lg flex items-center justify-between text-xs hover:bg-white/10 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Gamepad2
                          className={`w-4 h-4 ${
                            gamepadConnected ? 'text-lime-300' : 'text-slate-300'
                          }`}
                        />
                        <span>Controle USB</span>
                      </span>
                      <span
                        className={`text-[10.5px] font-semibold ${
                          gamepadConnected ? 'text-lime-300' : 'text-slate-500'
                        }`}
                      >
                        {gamepadConnected ? 'Conectado' : 'Config.'}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Center Crosshair / Weapon Aim Dot & Hitmarker (PC & Mobile when holding a gun) */}
          {isActivelyPlaying && (controlMode === 'pc' || weaponHud) && (
            <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
              {weaponHud ? (
                <div className="relative flex items-center justify-center">
                  {/* Always-visible crisp center dot */}
                  <div
                    className={`rounded-full shadow-[0_0_4px_rgba(0,0,0,0.95)] transition-all duration-75 ${
                      weaponHud.ads
                        ? 'w-1.5 h-1.5 bg-red-500 ring-1 ring-white/90'
                        : 'w-1.5 h-1.5 bg-white ring-1 ring-black/75'
                    }`}
                  />
                  {/* Dynamic crosshair ticks (tighten when aiming / ADS) */}
                  {!weaponHud.ads && (() => {
                    const gap = 7 + Math.round(weaponHud.spread * 16);
                    return (
                      <>
                        <div className="absolute w-[2px] h-2.5 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" style={{ transform: `translateY(-${gap}px)` }} />
                        <div className="absolute w-[2px] h-2.5 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" style={{ transform: `translateY(${gap}px)` }} />
                        <div className="absolute h-[2px] w-2.5 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" style={{ transform: `translateX(-${gap}px)` }} />
                        <div className="absolute h-[2px] w-2.5 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" style={{ transform: `translateX(${gap}px)` }} />
                      </>
                    );
                  })()}
                  {/* Crisp Hitmarker X on bullet impact */}
                  {weaponHud.hitMarker !== 'none' && (
                    <div
                      className={`absolute w-5 h-5 flex items-center justify-center rotate-45 ${
                        weaponHud.hitMarker === 'kill' || weaponHud.hitMarker === 'headshot'
                          ? 'text-red-500'
                          : 'text-white'
                      }`}
                    >
                      <div className="absolute w-[2px] h-full bg-current shadow" />
                      <div className="absolute h-[2px] w-full bg-current shadow" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative w-5 h-5">
                  <div className="absolute left-1/2 top-0 -translate-x-1/2 w-[2px] h-full bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
                  <div className="absolute top-1/2 left-0 -translate-y-1/2 h-[2px] w-full bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
                </div>
              )}
            </div>
          )}

          {/* Contextual Robbery Prompt when aiming at a scared civilian */}
          {isActivelyPlaying && weaponHud?.robTarget && (
            <div className="pointer-events-auto touch-none fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-40">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.robAimedNpc();
                }}
                className="pointer-events-auto touch-none select-none cursor-pointer flex items-center gap-2 rounded-xl bg-red-600/95 hover:bg-red-500 border border-yellow-300/80 px-3.5 py-2 text-xs font-black uppercase tracking-wide text-white shadow-2xl active:scale-95"
              >
                <span>💰</span>
                <span>
                  {controlMode === 'pc' ? '[E] Assaltar ' : 'Assaltar '}
                  {weaponHud.robTarget.name}
                </span>
              </button>
            </div>
          )}

          {/* Compact Weapon Ammo & ADS Controls */}
          {isActivelyPlaying && weaponHud && (
            <div
              className={`pointer-events-none fixed z-40 flex flex-col items-end gap-2 ${
                controlMode === 'mobile'
                  ? 'bottom-[68px] right-2 sm:right-3 md:bottom-[82px] md:right-4 mb-[env(safe-area-inset-bottom)] mr-[env(safe-area-inset-right)]'
                  : 'bottom-6 right-5'
              }`}
            >
              <div className="pointer-events-none rounded-xl bg-slate-950/85 border border-white/15 px-3 py-1.5 text-right shadow-xl">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  {weaponHud.name}
                  {weaponHud.ads ? ' • MIRA' : ''}
                </div>
                <div className="text-lg font-black leading-none text-white mt-0.5 tabular-nums">
                  {weaponHud.reloading ? (
                    <span className="text-xs text-yellow-300">Recarregando...</span>
                  ) : (
                    <>
                      {weaponHud.ammo}
                      <span className="text-xs text-white/60"> / {weaponHud.maxAmmo}</span>
                    </>
                  )}
                </div>
                {controlMode === 'pc' && (
                  <div className="text-[9px] text-white/60 mt-0.5">
                    Clique: Atirar • Botão dir: Mirar • R: Recarregar
                  </div>
                )}
              </div>

              {controlMode === 'mobile' && (
                <div className="pointer-events-auto touch-none select-none flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      engineRef.current?.reloadWeapon();
                    }}
                    className="pointer-events-auto touch-none select-none cursor-pointer rounded-xl bg-slate-900/95 border border-white/30 px-3 py-2.5 text-[11px] font-black uppercase text-white shadow-lg active:scale-95"
                    aria-label="Recarregar arma"
                  >
                    R
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      engineRef.current?.toggleWeaponAds();
                    }}
                    className={`pointer-events-auto touch-none select-none cursor-pointer rounded-xl border px-3.5 py-2.5 text-[11px] font-black uppercase shadow-lg active:scale-95 ${
                      weaponHud.ads
                        ? 'bg-amber-400 border-amber-200 text-slate-950'
                        : 'bg-slate-900/95 border-white/30 text-white'
                    }`}
                    aria-label="Mirar com arma"
                  >
                    Mirar
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture?.(e.pointerId);
                      startMobileFire();
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      stopMobileFire();
                    }}
                    onPointerCancel={stopMobileFire}
                    onPointerLeave={stopMobileFire}
                    onContextMenu={(e) => e.preventDefault()}
                    className="pointer-events-auto touch-none select-none cursor-pointer rounded-xl bg-red-600/95 border border-red-300/80 px-4 py-3 text-xs font-black uppercase text-white shadow-xl active:scale-95"
                    aria-label="Atirar"
                  >
                    Atirar
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Action Feedback Toast */}
          {actionToast && (
            <div className="pointer-events-none fixed top-10 sm:top-12 left-1/2 -translate-x-1/2 z-30 bg-slate-950/85 border border-white/20 rounded-lg px-2.5 py-1 text-[10px] sm:text-xs font-medium text-white shadow-xl max-w-[90vw] truncate">
              {actionToast}
            </div>
          )}

          {/* Classic Mobile Touch Hold-to-Break Circle */}
          {controlMode === 'mobile' &&
            breakRing.progress > 0 &&
            !paused &&
            !catalogOpen &&
            !furnitureCatalogOpen &&
            !activeStation && (
            <div
              className="pointer-events-none fixed z-30 -translate-x-1/2 -translate-y-1/2"
              style={{ left: breakRing.x, top: breakRing.y }}
            >
              <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90 drop-shadow">
                <circle
                  cx="32"
                  cy="32"
                  r="24"
                  fill="rgba(15, 23, 42, 0.25)"
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeWidth="4"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="24"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="4"
                  strokeDasharray={2 * Math.PI * 24}
                  strokeDashoffset={2 * Math.PI * 24 * (1 - breakRing.progress)}
                  strokeLinecap="round"
                />
              </svg>
            </div>
          )}

          {/* Classic Mobile Touch Controls (D-Pad + Jump/Fly Only) */}
          {controlMode === 'mobile' && !paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && (
            <MobileHudControls
              flyMode={flyMode}
              onMove={(fwd, strafe) => engineRef.current?.setVirtualMove(fwd, strafe)}
              onJumpChange={(held) => engineRef.current?.setVirtualJump(held)}
              onDescendChange={(held) => engineRef.current?.setVirtualDescend(held)}
              onSprintChange={(sprinting) => engineRef.current?.setVirtualSprint(sprinting)}
            />
          )}

          {/* Right-Docked Realistic Clickable Roku TV Remote */}
          {!phoneOpen && !paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && tvRemote && (
            <div className="fixed right-2.5 sm:right-4 top-1/2 -translate-y-1/2 z-30">
              <RokuRemoteControl
                tvOn={tvRemote.tvOn}
                zoomLevel={tvZoomLevel}
                interactWithTv={interactWithTv}
                onCommand={(cmd) => {
                  if (cmd.type === 'power' && !tvRemote.tvOn) {
                    engineRef.current?.toggleActiveTvPower();
                    return;
                  }
                  if (rokuScreenRef.current) {
                    rokuScreenRef.current.handleCommand(cmd);
                  } else if (cmd.type === 'power') {
                    engineRef.current?.toggleActiveTvPower();
                  } else if (cmd.type === 'vol') {
                    engineRef.current?.adjustActiveTvVolume(cmd.delta);
                  } else if (cmd.type === 'color' && cmd.color === 'green') {
                    engineRef.current?.cycleTvZoom();
                  } else if (cmd.type === 'color' && cmd.color === 'yellow') {
                    engineRef.current?.cycleActiveTvLed();
                  } else if (cmd.type === 'home' || cmd.type === 'ok' || cmd.type === 'app') {
                    engineRef.current?.toggleActiveTvPower();
                  } else if (cmd.type === 'exit') {
                    setInteractWithTv(false);
                    engineRef.current?.closeTvRemote();
                  }
                }}
                onCycleZoom={() => engineRef.current?.cycleTvZoom()}
                onToggleInteractTv={() => setInteractWithTv((v) => !v)}
                onClose={() => {
                  setInteractWithTv(false);
                  engineRef.current?.closeTvRemote();
                }}
              />
            </div>
          )}

          {/* Always-mounted Hidden Audio-Only YouTube Player for Sony AV Rack */}
          <SonyAudioPlayer muted={muted} />

          {/* Right-Docked Realistic iPhone with Apple boot, PIX Bank, WhatsApp, TikTok/Shorts, Compras, YouTube & Safari */}
          {phoneOpen && !paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && (
            <IphoneOverlay
              onClose={() => setPhoneOpen(false)}
              onCastToTv={(id, title) => {
                if (!tvRemote && !screenYt) return false;
                engineRef.current?.setActiveTvYouTube(id, title);
                return true;
              }}
              initialApp={phoneInitialApp}
              initialBankTab={phoneInitialBankTab}
              account={bankAccount}
              transactions={pixTransactions}
              whatsappMessages={whatsappMessages}
              remotePlayers={remotePlayers}
              pantry={pantry}
              orders={marketOrders}
              pendingPixPayment={pendingPixPayment}
              bannerNotice={phoneBannerNotice}
              onSwitchBank={handleSwitchBank}
              onSendPix={handleSendPix}
              onPayPendingPix={handlePayPendingPix}
              onDismissPendingPix={() => setPendingPixPayment(null)}
              onOpenAtmHint={() => {
                setPhoneOpen(false);
                showActionToast('Vá até o Banco 24h na Praça ou na frente do Supermercado Horizonte para depositar!');
              }}
              onSendWhatsApp={handleSendWhatsApp}
              onStartDirectCall={(pid, name) => void handleStartDirectCall(pid, name)}
              onConsumePantryItem={handleConsumePantryItem}
              policeCallStatus={policeCallStatus}
              nearbyCitizens={nearbyCitizens}
              onRefreshCitizens={() => {
                setNearbyCitizens(engineRef.current?.getNearbyCitizens() ?? []);
              }}
              onDispatchPolice190={(opts) => {
                const snap = engineRef.current?.dispatchPolice190(opts);
                if (snap) setPoliceCallStatus(snap);
              }}
              jobsState={jobsState}
              activeShiftTask={activeShiftTask}
              onHireJob={handleHireJob}
              onQuitJob={handleQuitJob}
              onStartShiftTask={handleStartShiftTask}
              onClaimShiftTask={handleClaimShiftTask}
            />
          )}

          {/* Bottom-Center: Compact non-overlapping stack kept clear of mobile D-Pad & Jump buttons */}
          <div
            className={`flex flex-col items-center gap-1 mx-auto ${
              controlMode === 'mobile'
                ? 'max-w-[calc(100vw-216px)] md:max-w-[calc(100vw-268px)] mb-[env(safe-area-inset-bottom)]'
                : 'max-w-[96vw]'
            }`}
          >

            {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && !phoneOpen && activeShiftTask && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto flex items-center gap-2 rounded-lg bg-emerald-950/90 border border-emerald-400/45 px-2.5 py-1 shadow-xl text-[11px] text-white"
              >
                <Briefcase className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="font-semibold truncate max-w-[160px]">{activeShiftTask.title}</span>
                {activeShiftTask.status === 'in_progress' ? (
                  <span className="font-mono text-emerald-200 tabular-nums">
                    {activeShiftTask.progressSec}/{activeShiftTask.durationSec}s
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleClaimShiftTask}
                    className="rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black px-2 py-0.5 cursor-pointer"
                  >
                    Receber {formatBRL(activeShiftTask.payBRL)}
                  </button>
                )}
              </div>
            )}

            {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && vehicleHud && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-lg bg-slate-950/90 border border-sky-400/35 px-2 py-1 shadow-xl text-[10px] sm:text-xs"
              >
                <div className="flex items-center gap-1.5 pr-1 border-r border-white/15">
                  <Car className="w-4 h-4 text-sky-400" />
                  <span className="text-xs font-semibold text-white whitespace-nowrap">
                    {vehicleHud.carName}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-sky-200 whitespace-nowrap">
                  {vehicleHud.seatLabel}
                </span>
                <span className="text-xs font-mono font-bold text-emerald-300 tabular-nums whitespace-nowrap px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/25">
                  {vehicleHud.speedKmh} km/h
                </span>
                <span className="text-[11px] font-mono text-slate-300 whitespace-nowrap">
                  {vehicleHud.occupiedCount}/3
                </span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.cycleCarSeat()}
                  className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 active:scale-95 px-2 py-1.5 text-xs font-semibold text-white transition-all cursor-pointer"
                  title="Trocar banco (C)"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Trocar</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.exitCurrentCar()}
                  className="flex items-center gap-1 rounded-lg bg-rose-500/90 hover:bg-rose-400 active:scale-95 px-2.5 py-1.5 text-xs font-semibold text-white transition-all cursor-pointer"
                  title="Sair do carro (E / F)"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sair</span>
                </button>
              </div>
            )}

            {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && !vehicleHud && nearbyVehicle && nearbyVehicle.freeSeat !== null && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto"
              >
                <button
                  type="button"
                  onClick={() => engineRef.current?.enterNearestCar()}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-500/95 hover:bg-sky-400 active:scale-95 border border-sky-200/50 px-2.5 py-1 text-[11px] font-bold text-slate-950 shadow-xl transition-all cursor-pointer"
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>
                    {nearbyVehicle.carName} ({nearbyVehicle.occupiedCount}/3)
                  </span>
                </button>
              </div>
            )}

            {!paused &&
              !catalogOpen &&
              !furnitureCatalogOpen &&
              !activeStation &&
              !wiringPrompt &&
              !youtubeOpen &&
              !bankModalLabel &&
              !marketModal &&
              !shelfModal &&
              !vehicleHud &&
              !npcDialog &&
              nearbyNpc && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  className="pointer-events-auto"
                >
                  <button
                    type="button"
                    onClick={() => engineRef.current?.interactNearestNpc()}
                    className="flex items-center gap-1.5 rounded-lg bg-[#070d1b]/92 hover:bg-slate-800/95 active:scale-95 border px-2.5 py-1 text-[11px] font-bold text-white shadow-xl transition-all cursor-pointer"
                    style={{ borderColor: nearbyNpc.badgeColor }}
                  >
                    {nearbyNpc.isPoliceCar ? (
                      <Shield className="w-3.5 h-3.5 text-red-400" />
                    ) : (
                      <MessageCircle
                        className="w-3.5 h-3.5"
                        style={{ color: nearbyNpc.badgeColor }}
                      />
                    )}
                    <span>
                      {nearbyNpc.isPoliceCar ? 'PM • ' : ''}
                      {nearbyNpc.name} [E]
                    </span>
                  </button>
                </div>
              )}

            {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && !bankModalLabel && !marketModal && !shelfModal && !vehicleHud && nearbyCommerce && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto"
              >
                <button
                  type="button"
                  onClick={() => handleCommerceInteract(nearbyCommerce)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold shadow-xl active:scale-95 transition-all cursor-pointer ${
                    nearbyCommerce.kind === 'bank_atm'
                      ? 'bg-[#820ad1]/95 hover:bg-[#9924e8] border-purple-300/60 text-white'
                      : nearbyCommerce.kind === 'market_checkout'
                      ? 'bg-emerald-600/95 hover:bg-emerald-500 border-emerald-200/60 text-white'
                      : 'bg-amber-400/95 hover:bg-amber-300 border-amber-100/70 text-slate-950'
                  }`}
                >
                  <span className="px-1 py-0.5 rounded bg-black/25 font-mono text-[9px] font-black">
                    E
                  </span>
                  <span className="truncate max-w-[190px] sm:max-w-[260px]">{nearbyCommerce.label}</span>
                </button>
              </div>
            )}

            {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && !vehicleHud && seatedInfo && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto flex items-center gap-1.5 rounded-lg bg-slate-950/90 border border-white/20 px-2 py-1 shadow-xl text-[11px]"
              >
                <span className="font-semibold text-white whitespace-nowrap hidden sm:inline">
                  {seatedInfo.label}
                </span>
                {(seatedInfo.kind === 'toilet' || seatedInfo.kind === 'bath') && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerSeatedAction()}
                    className="flex items-center gap-1 rounded bg-sky-500/90 hover:bg-sky-400 active:scale-95 px-2 py-1 text-[10px] sm:text-xs font-semibold text-white transition-all cursor-pointer"
                  >
                    <Droplets className="w-3 h-3" />
                    <span>{seatedInfo.kind === 'toilet' ? 'Descarga' : 'Água'}</span>
                  </button>
                )}
                {seatedInfo.kind === 'lie' && (
                  <button
                    type="button"
                    onClick={handleStartSleeping}
                    className="flex items-center gap-1 rounded bg-indigo-500/95 hover:bg-indigo-400 active:scale-95 px-2 py-1 text-[10px] sm:text-xs font-bold text-white transition-all cursor-pointer shadow"
                  >
                    <Moon className="w-3 h-3" />
                    <span>Dormir</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleStopSleeping(true)}
                  className="flex items-center gap-1 rounded bg-emerald-500/90 hover:bg-emerald-400 active:scale-95 px-2 py-1 text-[10px] sm:text-xs font-semibold text-slate-950 transition-all cursor-pointer"
                >
                  <ArrowUpFromLine className="w-3 h-3" />
                  <span>Levantar</span>
                </button>
              </div>
            )}

            {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && heldFurnitureId && (
              <FurnitureBar
                furnitureId={heldFurnitureId}
                previewUrl={furniturePreviews[heldFurnitureId]}
                yawRad={furnitureYaw}
                onRotate={handleRotateHeldFurniture}
                onOpenCatalog={() => {
                  setFurnitureCatalogOpen(true);
                  engineRef.current?.setModalOpen(true);
                }}
                onExitFurnitureMode={handleExitFurnitureMode}
              />
            )}

            {!hudHidden &&
              !paused &&
              !catalogOpen &&
              !furnitureCatalogOpen &&
              !activeStation &&
              !heldFurnitureId &&
              (Boolean(activeBlockDef?.sculptable) ||
                activeBlockDef?.specialShape === 'door' ||
                activeBlockDef?.specialShape === 'window') && (
                <ShapeBar
                  selectedShape={sculptShape}
                  onSelectShape={handleSelectSculptShape}
                  slabThin={slabThin}
                  onSelectSlabThin={handleSelectSlabThin}
                  slabCenter={slabCenter}
                  onSelectSlabCenter={handleSelectSlabCenter}
                  rotationMode={sculptRotationMode}
                  onCycleRotation={handleCycleRotation}
                  adjustMode={adjustMode}
                  onToggleAdjustMode={handleToggleAdjustMode}
                  fillSpaceMode={fillSpaceMode}
                  onToggleFillSpaceMode={handleToggleFillSpaceMode}
                  onAlignFillPieces={handleAlignFillPieces}
                  nibSideMode={nibSideMode}
                  onSelectNibSideMode={handleSelectNibSideMode}
                  nibSize={nibSize}
                  onSelectNibSize={handleSelectNibSize}
                  orientationOnly={!activeBlockDef?.sculptable}
                />
              )}

            {!hudHidden &&
              !paused &&
              !catalogOpen &&
              !furnitureCatalogOpen &&
              !activeStation &&
              !heldFurnitureId &&
              activeBlockId === BlockId.PAINT_ROLLER && (
              <PaintBar selectedColor={paintColor} onSelectColor={handleSelectPaintColor} />
            )}

            {!hudHidden &&
              !paused &&
              !catalogOpen &&
              !furnitureCatalogOpen &&
              !activeStation &&
              !heldFurnitureId &&
              activeBlockId === BlockId.TROWEL && (
              <div className="bg-slate-950/80 backdrop-blur-sm border border-white/15 rounded-lg px-3 py-1 text-[10px] sm:text-[11px] text-slate-200 shadow text-center">
                Toque/clique em qualquer lado do bloco para aplicar reboco
              </div>
            )}

              {/* Active Item Name Toast (compact so center view stays clean) */}
              <div className="bg-slate-950/65 border border-white/15 rounded px-2 py-0.5 text-[10px] font-medium text-white shadow truncate max-w-full [@media(max-height:420px)]:hidden">
                {heldFurnitureDef
                  ? `${heldFurnitureDef.name} · Móvel 3D`
                  : activeBlockDef?.sculptable
                    ? `${activeBlockDef.name} · ${
                        sculptShape === BlockShape.FULL
                          ? 'Normal'
                          : sculptShape === BlockShape.WALL_CENTER
                            ? 'Parede'
                            : sculptShape === BlockShape.WALL_EDGE
                              ? 'Parede (Borda)'
                              : sculptShape === BlockShape.BONECA
                                ? 'Boneca'
                                : sculptShape === BlockShape.SLAB_BOTTOM
                                  ? slabThin
                                    ? slabCenter
                                      ? 'Laje Fina Meio'
                                      : 'Laje Fina ↓'
                                    : 'Laje ½ ↓'
                                  : sculptShape === BlockShape.SLAB_TOP
                                    ? slabThin
                                      ? 'Laje Fina ↑'
                                      : 'Laje ½ ↑'
                                    : sculptShape === BlockShape.PILLAR
                                      ? slabThin
                                        ? 'Pilar Deitado'
                                        : 'Pilar'
                                      : sculptShape === BlockShape.BEAM
                                        ? 'Viga'
                                        : 'Modificado'
                      }`
                    : activeBlockDef?.name}
              </div>

              <div
                onClickCapture={(e) => soundManager.playUiClickFromTarget(e.target)}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto flex items-center bg-slate-900/85 border border-slate-400/60 rounded-lg p-0.5 sm:p-1 shadow-2xl gap-0.5 sm:gap-1 max-w-full overflow-x-auto"
              >
                {hotbar.map((blockId, idx) => {
                  const isSelected = heldFurnitureId === null && idx === activeSlot;
                  const def = BLOCKS[blockId];
                  const hideOnSmall = idx >= 6 ? 'hidden sm:flex' : 'flex';
                  return (
                    <button
                      key={`${idx}-${blockId}`}
                      type="button"
                      onClick={() => {
                        soundManager.playSelect();
                        selectHotbarSlot(idx);
                      }}
                      title={`${idx + 1}. ${def.name}`}
                      className={`${hideOnSmall} relative w-8 h-8 md:w-10 md:h-10 rounded items-center justify-center transition-transform duration-100 shrink-0 ${
                        isSelected
                          ? 'bg-slate-600/85 border-2 border-white shadow-inner scale-[1.03]'
                          : 'bg-slate-800/75 border border-slate-600/70 hover:bg-slate-700/80'
                      }`}
                    >
                      <img
                        src={blockPreviews[blockId]}
                        alt={def.name}
                        className="w-6 h-6 md:w-7 md:h-7 object-contain pixelated pointer-events-none"
                      />
                      {controlMode === 'pc' && (
                        <span className="absolute top-0 left-0.5 font-mono-tabular text-[8px] text-slate-300/85">
                          {idx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Classic Mobile [...] More Blocks / Inventory Button */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !catalogOpen;
                    setFurnitureCatalogOpen(false);
                    setCatalogOpen(next);
                    engineRef.current?.setModalOpen(next || paused);
                  }}
                  aria-label="Abrir catálogo de blocos"
                  title="Mais blocos (B)"
                  className="flex w-8 h-8 md:w-10 md:h-10 rounded items-center justify-center bg-slate-800/90 border border-slate-500/80 hover:bg-slate-700 text-white transition-colors shrink-0"
                >
                  <MoreHorizontal className="w-4 h-4 md:w-5 md:h-5" />
                </button>

                {/* Separate 3D Furniture & Decor Catalog Button */}
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    const next = !furnitureCatalogOpen;
                    setCatalogOpen(false);
                    setFurnitureCatalogOpen(next);
                    engineRef.current?.setModalOpen(next || paused);
                  }}
                  aria-label="Abrir catálogo de móveis e decoração"
                  title="Móveis e Decoração 3D (M)"
                  className={`flex h-8 md:h-10 px-2 lg:px-2.5 rounded items-center justify-center gap-1 border transition-colors whitespace-nowrap shrink-0 ${
                    heldFurnitureId !== null || furnitureCatalogOpen
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold shadow-inner'
                      : 'bg-amber-500/20 border-amber-400/50 hover:bg-amber-500/30 text-amber-200 font-medium'
                  }`}
                >
                  <Armchair className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
                  <span className="hidden lg:inline text-xs">Móveis</span>
                </button>
              </div>

              {controlMode === 'pc' && (
                <div className="hidden lg:flex [@media(max-height:520px)]:hidden items-center gap-2 text-[10px] text-slate-200/80 bg-slate-950/50 px-2.5 py-0.5 rounded border border-white/10">
                  <span>WASD Mover</span>
                  <span aria-hidden="true">·</span>
                  <span>Esq Quebrar</span>
                  <span aria-hidden="true">·</span>
                  <span>Dir Colocar</span>
                  <span aria-hidden="true">·</span>
                  <span>B Blocos</span>
                  <span aria-hidden="true">·</span>
                  <span>M Móveis</span>
                  <span aria-hidden="true">·</span>
                  <span>R Girar</span>
                  <span aria-hidden="true">·</span>
                  <span>H Formatos</span>
                </div>
              )}
            </div>
        </div>
      )}

      {/* SONY AV SYSTEM Remote Control (mounted at root z-40 above mobile D-pad & hotbar) */}
      {started &&
        !contextLost &&
        !phoneOpen &&
        !paused &&
        !catalogOpen &&
        !furnitureCatalogOpen &&
        !activeStation &&
        !wiringPrompt &&
        !youtubeOpen &&
        sonyRemoteOpen && <SonyRemoteControl onClose={() => setSonyRemoteOpen(false)} />}

      {/* Block Catalog Modal (B / Tab / [...]) */}
      {catalogOpen && (
        <div
          onClickCapture={(e) => soundManager.playUiClickFromTarget(e.target)}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-xl bg-slate-900/95 border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Inventário de Blocos
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Toque em um bloco para equipar no slot {activeSlot + 1}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCatalogOpen(false);
                  engineRef.current?.setModalOpen(paused);
                  if (!paused && controlMode === 'pc') {
                    engineRef.current?.requestLock();
                  }
                }}
                aria-label="Fechar catálogo"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="px-5 pt-4 overflow-x-auto">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-950/70 rounded-lg border border-white/10">
                {(['Todos', 'Arquitetura', 'Construção', 'Interativo', 'Natural', 'Especial', 'Armas', 'Drogas'] as CatalogFilter[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatalogFilter(cat)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      catalogFilter === cat
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Block Format Selector (Normal vs Parede vs Laje Fina Deitada) */}
            <div className="px-5 pt-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-slate-400">Formato:</span>
              <div
                role="group"
                aria-label="Formato do bloco"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-950/75 rounded-lg border border-white/10"
              >
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    handleSelectSculptShape(BlockShape.FULL);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition-colors whitespace-nowrap ${
                    sculptShape === BlockShape.FULL
                      ? 'bg-emerald-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    handleSelectSculptShape(BlockShape.WALL_CENTER);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition-colors whitespace-nowrap ${
                    sculptShape === BlockShape.WALL_CENTER
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Parede (Centro)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    handleSelectSculptShape(BlockShape.WALL_EDGE);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition-colors whitespace-nowrap ${
                    sculptShape === BlockShape.WALL_EDGE
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Parede (Borda)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    setSlabThin(true);
                    setSlabCenter(false);
                    engineRef.current?.setSlabThin(true);
                    engineRef.current?.setSlabCenter(false);
                    setSculptShape(BlockShape.SLAB_BOTTOM);
                    engineRef.current?.setSculptShape(BlockShape.SLAB_BOTTOM);
                    showActionToast('Formato: Laje Fina ↓ (24cm)');
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition-colors whitespace-nowrap ${
                    sculptShape === BlockShape.SLAB_BOTTOM && slabThin && !slabCenter
                      ? 'bg-sky-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Laje Fina (24cm)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    setSlabThin(true);
                    setSlabCenter(false);
                    engineRef.current?.setSlabThin(true);
                    engineRef.current?.setSlabCenter(false);
                    setSculptShape(BlockShape.SLAB_TOP);
                    engineRef.current?.setSculptShape(BlockShape.SLAB_TOP);
                    showActionToast('Formato: Laje Fina Teto (24cm)');
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition-colors whitespace-nowrap ${
                    sculptShape === BlockShape.SLAB_TOP && slabThin
                      ? 'bg-sky-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Laje Fina ↑
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    setSlabThin(true);
                    setSlabCenter(false);
                    engineRef.current?.setSlabThin(true);
                    engineRef.current?.setSlabCenter(false);
                    setSculptShape(BlockShape.PILLAR);
                    engineRef.current?.setSculptShape(BlockShape.PILLAR);
                    showActionToast('Formato: Pilar Deitado');
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition-colors whitespace-nowrap ${
                    sculptShape === BlockShape.PILLAR && slabThin
                      ? 'bg-sky-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Pilar Deitado
                </button>
              </div>
            </div>

            {/* Block Grid */}
            <div className="p-5 grid grid-cols-3 sm:grid-cols-5 gap-2.5 max-h-[55vh] overflow-y-auto">
              {filteredCatalogBlocks.map((blockId) => {
                const def = BLOCKS[blockId];
                const isActive = blockId === activeBlockId;
                return (
                  <button
                    key={blockId}
                    type="button"
                    onClick={() => handleSelectCatalogBlock(blockId)}
                    className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-colors text-center ${
                      isActive
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : 'bg-slate-800/60 border-white/10 text-slate-200 hover:bg-slate-800 hover:border-white/25'
                    }`}
                  >
                    <img
                      src={blockPreviews[blockId]}
                      alt={def.name}
                      className="w-11 h-11 object-contain pixelated"
                    />
                    <span className="text-[11px] font-medium leading-tight line-clamp-2">
                      {def.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Separate 3D Furniture & Decor Catalog Modal (M / [Móveis]) */}
      {furnitureCatalogOpen && (
        <FurnitureCatalogModal
          activeFurnitureId={heldFurnitureId}
          previews={furniturePreviews}
          sizes={furnitureSizes}
          onSelectFurniture={handleSelectFurniture}
          onClearFurniture={() => {
            handleExitFurnitureMode();
            setFurnitureCatalogOpen(false);
            engineRef.current?.setModalOpen(paused);
            if (!paused && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
          onClose={() => {
            setFurnitureCatalogOpen(false);
            engineRef.current?.setModalOpen(paused);
            if (!paused && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
        />
      )}

      {/* Interactive Station Modal (Baú / Fornalha / Bancada) */}
      {activeStation && (
        <InteractiveBlockModal
          station={activeStation}
          blockPreviews={blockPreviews}
          hotbar={hotbar}
          activeSlot={activeSlot}
          chestSlots={entities.chests[activeStation.key] ?? createEmptyChest()}
          furnaceState={entities.furnaces[activeStation.key] ?? createEmptyFurnace()}
          onClose={() => {
            if (activeStation.type === 'chest') {
              soundManager.playChestOpen(false);
            }
            setActiveStation(null);
            engineRef.current?.setModalOpen(paused);
            if (!paused && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
          onEquipToHotbar={(blockId) => {
            const existingIdx = hotbarRef.current.indexOf(blockId);
            if (existingIdx !== -1) {
              selectHotbarSlot(existingIdx);
              return;
            }
            setHotbar((prev) => {
              const next = [...prev];
              next[activeSlotRef.current] = blockId;
              return next;
            });
            engineRef.current?.setSelectedBlock(blockId, activeSlotRef.current);
          }}
          onUpdateChest={(slots: (ChestSlot | null)[]) => {
            const stationKey = activeStation.key;
            setEntities((prev) => ({
              ...prev,
              chests: { ...prev.chests, [stationKey]: slots },
            }));
          }}
          onUpdateFurnace={(nextState: FurnaceState) => {
            const stationKey = activeStation.key;
            setEntities((prev) => ({
              ...prev,
              furnaces: { ...prev.furnaces, [stationKey]: nextState },
            }));
          }}
        />
      )}

      {/* Electrical Wiring Prompt & 3-Wire Mini-Game Modal */}
      {wiringPrompt && (
        <WiringGameModal
          onComplete={() => {
            const key = wiringPrompt.switchKey;
            setWiringPrompt(null);
            engineRef.current?.completeSwitchWiring(key);
            engineRef.current?.setModalOpen(paused);
            if (!paused && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
          onCancel={() => {
            setWiringPrompt(null);
            engineRef.current?.setModalOpen(paused);
            if (!paused && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
        />
      )}

      {/* Smart TV Real YouTube Cinema Modal */}
      {youtubeOpen && tvRemote && (
        <YouTubeTvModal
          tvName={tvRemote.name}
          initialVideoId={tvRemote.youtubeId}
          initialVideoTitle={tvRemote.youtubeTitle}
          startInFullscreen={youtubeStartFullscreen}
          onWatchOnTv3D={(id, title) => {
            engineRef.current?.setActiveTvYouTube(id, title);
            setYoutubeOpen(false);
            setYoutubeStartFullscreen(false);
            setInteractWithTv(false);
            engineRef.current?.setModalOpen(paused);
            if (!paused && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
          onClose={() => {
            setYoutubeOpen(false);
            setYoutubeStartFullscreen(false);
            engineRef.current?.setModalOpen(paused);
            if (!paused && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
        />
      )}

      {/* Minimal Floating PC Focus Controls & Finger Trackpad */}
      {pcState?.focused && shouldRenderPcScreen && (
        <PcFocusHud
          zoomLevel={pcState.zoom}
          touchpadOpen={pcTouchpadOpen}
          isIframeAppActive={pcIframeActive}
          onToggleTouchpad={() => setPcTouchpadOpen((v) => !v)}
          onCycleZoom={() => engineRef.current?.cyclePcZoom()}
          onExitFocus={() => {
            engineRef.current?.exitPcFocus();
            if (!paused && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
          onShutdown={() => {
            engineRef.current?.setPcPowered(pcState.uid, false);
            if (!paused && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
          onMoveCursor={(dx, dy) => pcDesktopRef.current?.moveCursorBy(dx, dy)}
          onClickCursor={(btn) => pcDesktopRef.current?.clickAtCursor(btn)}
        />
      )}

      {/* Start / Pause Menu Overlay */}
      {showPauseOverlay && (
        <div
          onClickCapture={(e) => soundManager.playUiClickFromTarget(e.target)}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4 sm:p-6"
        >
          <div className="w-full max-w-lg bg-slate-900/95 border border-white/15 rounded-2xl p-5 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 mb-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                REAL CRAFT
              </h1>
              <span className="text-xs font-medium text-emerald-400 whitespace-nowrap">
                Mundo Infinito · Babylon.js
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-5">
              Explore um mundo infinito gerado automaticamente com planícies, florestas, desertos e montanhas. Construa e explore sem travamentos — todo o seu progresso é salvo automaticamente.
            </p>

            {/* Primary Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5 mb-5">
              <button
                type="button"
                onClick={handleEnterGame}
                className="flex-1 flex items-center justify-center gap-2.5 py-3 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{started ? 'Continuar Jogando' : 'Entrar no Mundo'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaused(false);
                  setStarted(false);
                  setActiveWorld(null);
                  setWorldActive(false);
                  setBootDone(true);
                  setLobbyOpen(true);
                  setNpcDialog(null);
                  setPlayerEncounter((prev) => ({ ...prev, phase: 'idle' }));
                }}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#3c8527] hover:bg-[#49a031] border-2 border-lime-400/40 text-white font-display font-bold uppercase text-xs tracking-wide transition-colors"
              >
                <span>Lobby · Online · Skins</span>
              </button>
            </div>

            {/* Control Mode + Sky + Movement Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              {/* HUD Style Switcher */}
              <div className="sm:col-span-2 bg-slate-950/60 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                  <Gamepad2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Estilo de Controles</span>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-white/10">
                  <button
                    type="button"
                    onClick={() => handleControlModeChange('mobile')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      controlMode === 'mobile'
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile Clássico</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleControlModeChange('pc')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      controlMode === 'pc'
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>PC / Mouse</span>
                  </button>
                </div>
              </div>

              <div className="bg-slate-950/60 border border-white/10 rounded-xl p-3">
                <div className="text-xs font-medium text-slate-400 mb-2">Horário do Céu</div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleTimeChange('day')}
                    className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      timeOfDay === 'day' ? 'bg-white/15 text-amber-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Dia
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTimeChange('sunset')}
                    className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      timeOfDay === 'sunset' ? 'bg-white/15 text-orange-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Tarde
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTimeChange('night')}
                    className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      timeOfDay === 'night' ? 'bg-white/15 text-sky-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Noite
                  </button>
                </div>
              </div>

              <div className="bg-slate-950/60 border border-white/10 rounded-xl p-3 flex flex-col justify-between">
                <div className="text-xs font-medium text-slate-400 mb-2">Movimento</div>
                <button
                  type="button"
                  onClick={handleToggleFly}
                  className={`w-full py-1.5 px-3 rounded-md text-xs font-medium transition-colors ${
                    flyMode
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                      : 'bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {flyMode ? 'Modo Voo: Ativo' : 'Modo Caminhada'}
                </button>
              </div>
            </div>

            {/* Chunk Rendering & Performance Optimization */}
            <GraphicsSettingsPanel
              settings={graphicsSettings}
              onChange={handleGraphicsSettingsChange}
              getStats={getChunkStats}
            />

            {/* Portable HTML Map Backup (with live front photo + date + full map data) */}
            <div className="bg-slate-950/60 border border-white/10 rounded-xl p-3.5 mb-5">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div>
                  <div className="text-xs font-semibold text-white">Backup do Mapa (.html)</div>
                  <div className="text-[11px] text-slate-400">
                    Salva foto da frente, data e todo o mapa para guardar ou enviar
                  </div>
                </div>
              </div>

              <input
                ref={backupFileInputRef}
                type="file"
                accept=".html,.htm,text/html"
                onChange={handleBackupFileSelected}
                className="hidden"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-300 text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Salvar Backup (.html)</span>
                </button>
                <button
                  type="button"
                  onClick={() => backupFileInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 text-xs font-semibold transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>Carregar Backup (.html)</span>
                </button>
              </div>

              {backupError && (
                <div className="mt-2.5 text-xs text-red-300 bg-red-500/10 border border-red-400/30 rounded-lg px-3 py-2">
                  {backupError}
                </div>
              )}

              {pendingBackup && (
                <div className="mt-3 rounded-xl border border-emerald-400/35 bg-slate-900/90 overflow-hidden">
                  {pendingBackup.previewImage && (
                    <img
                      src={pendingBackup.previewImage}
                      alt={`Prévia de ${pendingBackup.mapName}`}
                      className="w-full h-36 object-cover block bg-slate-950"
                    />
                  )}
                  <div className="p-3">
                    <div className="text-xs font-semibold text-white">{pendingBackup.mapName}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {formatBackupDate(pendingBackup.exportedAt)} · {pendingBackup.modifiedCount} edições · {pendingBackup.furnitureCount} móveis
                    </div>
                    <div className="flex items-center gap-2 mt-3">
                      <button
                        type="button"
                        onClick={handleConfirmImportBackup}
                        className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors"
                      >
                        Carregar Este Mapa
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingBackup(null)}
                        className="py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-medium transition-colors"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Controls Summary */}
            <div className="border-t border-white/10 pt-4 mb-5">
              {controlMode === 'mobile' ? (
                <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Andar</span>
                    <span className="text-white font-medium">Setas D-Pad</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Girar Câmera</span>
                    <span className="text-white font-medium">Arrastar Tela</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Quebrar Bloco</span>
                    <span className="text-white font-medium">Segurar 1s</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Colocar / Usar</span>
                    <span className="text-white font-medium">1 Clique no Local</span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Mover / Correr</span>
                    <span className="font-mono-tabular text-white">WASD / Shift</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Quebrar Bloco</span>
                    <span className="font-mono-tabular text-white">Clique Esq / X</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Pular / Subir</span>
                    <span className="font-mono-tabular text-white">Espaço</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Colocar / Usar</span>
                    <span className="font-mono-tabular text-white">Clique Dir / E</span>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Utilities */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? 'Som Desativado' : 'Som Ativo'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span>{isFullscreen ? 'Sair Tela Cheia' : 'Tela Cheia'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleHud}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                >
                  {hudHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{hudHidden ? 'Mostrar Formatos' : 'Ocultar Formatos'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    setGamepadModalOpen(true);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    gamepadConnected
                      ? 'bg-emerald-500/15 text-lime-300 border border-emerald-400/35 hover:bg-emerald-500/25'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>{gamepadConnected ? 'Controle USB (ON)' : 'Controle USB'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {modifiedCount > 0 && (
                  <span className="font-mono-tabular text-xs text-slate-400">
                    {modifiedCount} {modifiedCount === 1 ? 'edição' : 'edições'}
                  </span>
                )}
                {started && (
                  <>
                    {confirmReset && (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white transition-colors"
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetWorld}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                        confirmReset
                          ? 'bg-red-500/20 text-red-300 border border-red-400/40 hover:bg-red-500/30'
                          : 'text-slate-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{confirmReset ? 'Confirmar Novo Mundo' : 'Resetar Mundo'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Online Multiplayer HUD + Minecraft Chat */}
      {started && !lobbyOpen && activeWorld && !hudHidden && !pcState?.focused && !interactWithTv && (
        <MultiplayerChat
          worldName={activeWorld.name}
          worldCode={activeWorld.code}
          wsStatus={wsStatus}
          pingMs={pingMs}
          remotePlayers={remotePlayers}
          selfName={account?.displayName || guestName}
          messages={chatMessages}
          onSendMessage={(text) => mpClientRef.current?.sendChat(text)}
          onOpenLobby={() => {
            setLobbyOpen(true);
            setPaused(false);
            setStarted(false);
            setActiveWorld(null);
            setWorldActive(false);
            setBootDone(true);
            if (document.pointerLockElement) document.exitPointerLock?.();
          }}
        />
      )}

      {/* Minecraft-style Lobby, Classic PE Title Screen, Realms, Achievements, Settings, Store, Skins & Auth */}
      <MinecraftLobby
        open={lobbyOpen}
        started={started}
        account={account}
        authToken={authToken}
        guestName={guestName}
        skin={skin}
        activeWorld={activeWorld}
        wsStatus={wsStatus}
        pingMs={pingMs}
        onlinePlayersCount={remotePlayers.length + (wsStatus === 'connected' ? 1 : 0)}
        gamepadConfig={gamepadConfig}
        gamepadConnected={gamepadConnected}
        graphicsSettings={graphicsSettings}
        muted={muted}
        modifiedCount={modifiedCount}
        calendarDay={calendarState.day}
        bankBalance={bankAccount.bankBalance}
        onToggleMute={handleToggleMute}
        onToggleFullscreen={handleToggleFullscreen}
        onGraphicsSettingsChange={handleGraphicsSettingsChange}
        getChunkStats={getChunkStats}
        onGamepadConfigChange={handleGamepadConfigChange}
        onClose={() => {
          setLobbyOpen(false);
          setPaused(false);
          if (worldActive && engineRef.current) {
            engineRef.current.setModalOpen(false);
            engineRef.current.enterGame();
          } else {
            pendingOnlineWorldRef.current = null;
            setBootProgress(0.03);
            setBootLabel('Preparando cidade...');
            setBootDone(false);
            setWorldActive(true);
          }
        }}
        onPlayOffline={() => {
          pendingOnlineWorldRef.current = null;
          setActiveWorld(null);
          setChatMessages([]);
          setLobbyOpen(false);
          setPaused(false);
          if (worldActive && engineRef.current) {
            mpClientRef.current?.disconnect();
            engineRef.current.clearRemotePlayers();
            engineRef.current.setVehicleSelfPlayerId('local');
            setStarted(true);
            engineRef.current.setModalOpen(false);
            engineRef.current.enterGame();
          } else {
            setBootProgress(0.03);
            setBootLabel('Preparando cidade...');
            setBootDone(false);
            setWorldActive(true);
          }
        }}
        onAuthSuccess={(token, profile) => {
          setAuthToken(token);
          setAccount(profile);
          setSkin(profile.skin);
          setGuestName(profile.displayName);
          engineRef.current?.setPlayerSkin(profile.skin.skinId, profile.skin.colors);
          mpClientRef.current?.sendSkinUpdate(profile.displayName, profile.skin);
        }}
        onLogout={() => {
          setAuthToken(null);
          setAccount(null);
        }}
        onSkinChange={(nextSkin, nextName) => {
          setSkin(nextSkin);
          setGuestName(nextName);
          engineRef.current?.setPlayerSkin(nextSkin.skinId, nextSkin.colors);
          try {
            localStorage.setItem('blococraft_player_skin_v1', JSON.stringify(nextSkin));
            localStorage.setItem('blococraft_player_name', nextName);
          } catch {
            // ignore
          }
          mpClientRef.current?.sendSkinUpdate(nextName, nextSkin);
        }}
        onEnterWorld={(detail: WorldDetail) => {
          pendingOnlineWorldRef.current = detail;
          setActiveWorld(detail);
          setChatMessages(detail.messages ?? []);
          setLobbyOpen(false);
          setPaused(false);
          if (worldActive && engineRef.current) {
            setWorldEnteringMsg(`Carregando "${detail.name}"...`);
            window.setTimeout(() => {
              const engine = engineRef.current;
              if (engine) {
                engine.importMapBackupSnapshot(
                  (detail.worldData?.world ?? { deltas: {} }) as WorldSaveData,
                  (detail.worldData?.furniture ?? { placed: [], removedDefaults: [] }) as FurnitureSaveData
                );
                engine.setTimeOfDay(detail.timeOfDay);
              }
              setTimeOfDay(detail.timeOfDay);
              setStarted(true);
              engineRef.current?.setModalOpen(false);
              engineRef.current?.enterGame();
              mpClientRef.current?.connect(detail.id, {
                worldCode: detail.code,
                token: authToken ?? undefined,
                guestName: account?.displayName || guestName,
                skin,
              });
              window.setTimeout(() => setWorldEnteringMsg(null), 350);
            }, 30);
          } else {
            setBootProgress(0.03);
            setBootLabel(`Carregando "${detail.name}"...`);
            setBootDone(false);
            setWorldActive(true);
          }
        }}
        onSaveCurrentWorld={async (worldId: string) => {
          if (!authToken || !engineRef.current) return;
          const snap = engineRef.current.exportMapBackupSnapshot();
          const resp = await fetch(`/api/worlds/${encodeURIComponent(worldId)}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              timeOfDay: engineRef.current.getCurrentTimeOfDay(),
              previewImage: snap.previewImage,
              worldData: { world: snap.world, furniture: snap.furniture },
              modifiedCount: snap.modifiedCount,
              furnitureCount: snap.furnitureCount,
            }),
          });
          if (resp.ok) {
            showActionToast('Mundo salvo no servidor online!');
          } else {
            showActionToast('Não foi possível salvar o mundo.');
          }
        }}
        onCaptureCurrentSnapshot={() => {
          const engine = engineRef.current;
          if (!engine) {
            return {
              worldData: { world: { deltas: {} }, furniture: { placed: [], removedDefaults: [] } },
              modifiedCount: 0,
              furnitureCount: 0,
              previewImage: '',
              timeOfDay: 'day' as const,
            };
          }
          const snap = engine.exportMapBackupSnapshot();
          return {
            worldData: {
              world: snap.world as unknown as Record<string, unknown>,
              furniture: snap.furniture as unknown as Record<string, unknown>,
            },
            modifiedCount: snap.modifiedCount,
            furnitureCount: snap.furnitureCount,
            previewImage: snap.previewImage,
            timeOfDay: engine.getCurrentTimeOfDay(),
          };
        }}
      />

      {/* Banco 24h ATM & Teller Modal */}
      {bankModalLabel && (
        <BankTerminalModal
          bankLabel={bankModalLabel}
          account={bankAccount}
          remotePlayers={remotePlayers}
          onClose={() => {
            setBankModalLabel(null);
            engineRef.current?.setModalOpen(paused || lobbyOpen);
            if (!paused && !lobbyOpen && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
          onDeposit={handleBankDeposit}
          onWithdraw={handleBankWithdraw}
        />
      )}

      {/* Supermercado Horizonte Cart & PIX QR Checkout Modal */}
      {marketModal && (
        <MarketCheckoutModal
          mode={marketModal.mode}
          cashierName={marketModal.cashierName}
          cart={cart}
          account={bankAccount}
          onClose={() => {
            setMarketModal(null);
            engineRef.current?.setModalOpen(paused || lobbyOpen);
            if (!paused && !lobbyOpen && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
          onChangeQty={handleChangeCartQty}
          onClearCart={handleClearCart}
          onPayWithCash={handlePayMarketCash}
          onBrowseShelves={() => {
            setMarketModal(null);
            setShelfModal({
              initialCategory: 'Todos',
              title: 'Gôndola do Supermercado Horizonte',
            });
          }}
          onStartPixQrScan={({ cashierName, amount, brCode }) => {
            setMarketModal(null);
            setPendingPixPayment({
              source: 'market',
              merchantName: 'Supermercado Horizonte',
              cashierName,
              toNick: 'supermercado.horizonte',
              toBank: 'itau',
              amount,
              description: `Compra no caixa ${cashierName}`,
              brCode,
              createdAt: Date.now(),
            });
            setPhoneInitialApp('bank');
            setPhoneInitialBankTab('scan');
            setPhoneOpen(true);
            engineRef.current?.setModalOpen(false);
            showPhoneBanner(`Escaneie o QR Code de ${formatBRL(amount)}!`);
          }}
        />
      )}

      {/* Visual Market Shelf Catalog (choose from 2,800+ products by image) */}
      {shelfModal && (
        <MarketShelfModal
          initialCategory={shelfModal.initialCategory}
          shelfTitle={shelfModal.title}
          cart={cart}
          onClose={() => {
            setShelfModal(null);
            engineRef.current?.setModalOpen(paused || lobbyOpen);
            if (!paused && !lobbyOpen && controlMode === 'pc') {
              engineRef.current?.requestLock();
            }
          }}
          onChangeQty={handleChangeCartQty}
          onOpenCart={() => {
            setShelfModal(null);
            setMarketModal({ mode: 'cart', cashierName: 'Carla' });
          }}
        />
      )}

      {/* Minecraft-style notice when other players are sleeping in the room */}
      {started &&
        !lobbyOpen &&
        !isSleeping &&
        Boolean(activeWorld) &&
        sleepState &&
        sleepState.sleepingIds.length > 0 && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[115] pointer-events-none flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-950/90 border border-indigo-400/50 text-indigo-100 text-xs font-bold shadow-xl backdrop-blur-md">
            <Moon className="w-3.5 h-3.5 text-indigo-300 animate-pulse" />
            <span>
              {sleepState.sleepingNames[0] || 'Jogador'} está dormindo ({sleepState.sleepingIds.length}/{sleepState.totalPlayers}). Deite em uma cama e durma!
            </span>
          </div>
        )}

      {/* Fullscreen dark veil + floating Zzz sleep overlay */}
      {started && !lobbyOpen && isSleeping && (
        <SleepOverlay
          calendar={calendarState}
          isOnline={Boolean(activeWorld) && wsStatus === 'connected'}
          sleepState={sleepState}
          wakingSoon={soloSleepWaking || Boolean(sleepState?.resolveAtMs)}
          onStandUp={() => handleStopSleeping(true)}
        />
      )}

      {/* Standalone USB/Bluetooth Controller Configuration Modal */}
      <GamepadSettingsModal
        open={gamepadModalOpen}
        config={gamepadConfig}
        onChange={handleGamepadConfigChange}
        onClose={() => {
          setGamepadModalOpen(false);
          engineRef.current?.setModalOpen(paused || lobbyOpen);
          if (!paused && !lobbyOpen && controlMode === 'pc') {
            engineRef.current?.requestLock();
          }
        }}
      />

      {/* Progressive World Loading Screen with Crime Warnings (ONLY when entering a world!) */}
      {worldActive && !bootDone && (
        <LoadingScreen
          progress={bootProgress}
          label={bootLabel}
          subtitle="Carregando mapa, viaturas, NPCs e móveis aos poucos para não travar."
        />
      )}

      {/* World Join Transition Loading Screen */}
      {worldEnteringMsg && (
        <LoadingScreen
          progress={0.78}
          label={worldEnteringMsg}
          subtitle="Sincronizando blocos e jogadores online..."
        />
      )}

      {/* Watch Dogs 2–style Citizen / PM Patrol Interaction Panel */}
      {!paused && !lobbyOpen && !vehicleHud && !catalogOpen && !furnitureCatalogOpen && !activeStation && npcDialog && (
        <NpcInteractPanel
          dialog={npcDialog}
          onAction={(npcId, actionId) => engineRef.current?.performNpcAction(npcId, actionId)}
          onReply={(npcId, replyId) => engineRef.current?.sendNpcReply(npcId, replyId)}
          onPoliceExplain={(text) => engineRef.current?.submitPoliceReportExplanation(text)}
          onPoliceAccuse={(suspectNpcId) => engineRef.current?.accuseNpcToPolice(suspectNpcId)}
          onClose={() => engineRef.current?.closeNpcDialog()}
        />
      )}

      {/* Police Stop / Chase / Arrest Ride / 1-Day Jail HUD */}
      {started && !paused && !lobbyOpen && playerEncounter.phase !== 'idle' && (
        <PoliceEncounterOverlay
          encounter={playerEncounter}
          onRespond={(action) => engineRef.current?.respondToPlayerStop(action)}
          onServeJailEarly={() => engineRef.current?.serveJailEarly()}
        />
      )}

      {/* Landscape Orientation Prompt for Portrait Mobile Devices */}
      <RotateDeviceOverlay />
      </Suspense>
    </div>
  );
}
