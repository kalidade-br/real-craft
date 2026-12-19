import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  ArrowUpFromLine,
  Box,
  Car,
  Compass,
  Download,
  Droplets,
  Eye,
  EyeOff,
  Feather,
  Gamepad2,
  LogOut,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  Redo2,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sun,
  Sunset,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FurnitureBar } from './components/FurnitureBar';
import { FurnitureCatalogModal } from './components/FurnitureCatalogModal';
import { GraphicsSettingsPanel } from './components/GraphicsSettingsPanel';
import { ActiveStation, InteractiveBlockModal } from './components/InteractiveBlockModal';
import { MobileHudControls } from './components/MobileHudControls';
import { PaintBar, PAINT_PRESETS } from './components/PaintBar';
import { NibSideMode, RotationMode, ShapeBar } from './components/ShapeBar';
import { RokuRemoteControl } from './components/RokuRemoteControl';
import { RokuTvScreen, RokuTvScreenHandle } from './components/RokuTvScreen';
import { SonyAudioPlayer } from './components/SonyAudioPlayer';
import { SonyRemoteControl } from './components/SonyRemoteControl';
import { IphoneOverlay } from './components/IphoneOverlay';
import { PcFocusHud } from './components/PcFocusHud';
import { PcWindowsDesktop, PcWindowsDesktopHandle } from './components/PcWindowsDesktop';
import { WiringGameModal } from './components/WiringGameModal';
import { YouTubeTvModal } from './components/YouTubeTvModal';
import { GamepadSettingsModal } from './components/GamepadSettingsModal';
import { MinecraftLobby } from './components/MinecraftLobby';
import { MultiplayerChat } from './components/MultiplayerChat';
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
  WorldDetail,
  WorldSummary,
} from './game/multiplayerTypes';
import { createDefaultSkin, PlayerSkinConfig, sanitizeSkinColors, sanitizeSkinImageUrl } from './game/skins';
import type { FurnitureSaveData } from './game/furniture';
import type { WorldSaveData } from './game/world';
import { renderVenezianaBlockPreviewDataUrl } from './game/venezianaWindow';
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
import { getBlockPreviewUrl } from './game/textures';
import { ControlMode, ScreenYouTubeInfo, SeatedFurnitureInfo, TimeOfDay, TvRemoteInfo, VoxelEngine } from './game/VoxelEngine';
import {
  getDefaultGraphicsSettings,
  GraphicsSettings,
  sanitizeGraphicsSettings,
} from './game/graphicsSettings';
import type { NearbyVehicleInfo, VehicleHudInfo } from './game/vehicles3D';

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

type CatalogFilter = 'Todos' | 'Arquitetura' | 'Construção' | 'Interativo' | 'Natural' | 'Especial';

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

  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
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
  const [tvRemote, setTvRemote] = useState<TvRemoteInfo | null>(null);
  const [screenYt, setScreenYt] = useState<ScreenYouTubeInfo | null>(null);
  const [youtubeOpen, setYoutubeOpen] = useState(false);
  const [youtubeStartFullscreen, setYoutubeStartFullscreen] = useState(false);
  const [interactWithTv, setInteractWithTv] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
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
  const toastTimerRef = useRef<number | null>(null);

  const activeBlockId = hotbar[activeSlot];
  const activeBlockDef = BLOCKS[activeBlockId];
  const heldFurnitureDef = heldFurnitureId ? FURNITURE_BY_ID[heldFurnitureId] : null;

  // Precompute isometric block thumbnails
  const blockPreviews = useMemo(() => {
    const map: Record<number, string> = {};
    for (const id of PLACEABLE_BLOCKS) {
      map[id] =
        id === BlockId.VENEZIANA_WINDOW_3
          ? renderVenezianaBlockPreviewDataUrl()
          : getBlockPreviewUrl(id);
    }
    return map;
  }, []);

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
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new VoxelEngine(canvas, {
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
    });

    engineRef.current = engine;

    const mpClient = new MultiplayerClient(skinRef.current, {
      onJoined: (info) => {
        engine.setVehicleSelfPlayerId(info.selfId);
        setChatMessages(info.messages);
        setTimeOfDay(info.timeOfDay);
        engine.setTimeOfDay(info.timeOfDay);
        showActionToast(`Online em "${info.worldName}" (#${info.worldCode})`);
      },
      onPlayersChange: (players) => {
        setRemotePlayers(players);
        engine.setRemotePlayersTarget(players);
      },
      onWorldDelta: (voxels, furniture) => {
        engine.applyRemoteWorldDelta(voxels, furniture);
      },
      onVehicleUpdate: (_fromId, vehicle) => {
        engine.applyRemoteVehicleState(vehicle);
      },
      onTimeChange: (tod) => {
        setTimeOfDay(tod);
        engine.setTimeOfDay(tod);
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) => [...prev.slice(-49), msg]);
      },
      onPingChange: (ms) => setPingMs(ms),
      onStatusChange: (status) => setWsStatus(status),
      onError: (message) => showActionToast(message),
    });
    mpClient.setMotionGetter(() => engine.getPlayerSyncState());
    mpClientRef.current = mpClient;
    engine.registerTvOverlayElement(tvOverlayRef.current);
    engine.registerPcOverlayElement(pcOverlayRef.current);
    engine.setControlMode(initialPrefs.controlMode);
    engine.applyGraphicsSettings(initialPrefs.graphics ?? getDefaultGraphicsSettings());
    engine.setTimeOfDay(initialPrefs.timeOfDay);
    engine.setSculptShape(initialPrefs.sculptShape);
    engine.setSlabThin(initialPrefs.slabThin ?? true);
    engine.setSlabCenter(Boolean(initialPrefs.slabCenter));
    engine.setSculptRotationMode(initialPrefs.sculptRotationMode);
    engine.setNibSideMode(initialPrefs.nibSideMode ?? 'auto');
    engine.setNibSize(initialPrefs.nibSize ?? 2);
    engine.setFillSpaceMode(Boolean(initialPrefs.fillSpaceMode));
    engine.setPaintColor(initialPrefs.paintColor);
    engine.setSelectedBlock(initialPrefs.hotbar[initialPrefs.activeSlot], initialPrefs.activeSlot);
    engine.setModalOpen(true);
    soundManager.setMuted(initialPrefs.muted);

    return () => {
      mpClient.disconnect();
      mpClientRef.current = null;
      engine.registerTvOverlayElement(null);
      engine.registerPcOverlayElement(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, [
    handlePickBlock,
    handlePickFurniture,
    selectHotbarSlot,
    handleInteractBlock,
    handleBlockBroken,
    showActionToast,
    initialPrefs,
  ]);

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
    paintColor,
    showActionToast,
    handleToggleHud,
  ]);

  const handleGamepadConfigChange = useCallback((next: GamepadConfig) => {
    setGamepadConfig(next);
    saveGamepadConfig(next);
  }, []);

  // USB / Bluetooth Gamepad connection events + live gameplay polling loop
  useEffect(() => {
    const syncConnected = () => setGamepadConnected(getConnectedGamepads().length > 0);
    const onConnect = (e: GamepadEvent) => {
      syncConnected();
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

    let rafId = 0;
    let lastTs = performance.now();
    let prevConnected = getConnectedGamepads().length > 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const engine = engineRef.current;
      const gp = getConnectedGamepads()[0] ?? null;
      const nowConnected = Boolean(gp);
      if (nowConnected !== prevConnected) {
        prevConnected = nowConnected;
        setGamepadConnected(nowConnected);
      }

      const isModalOpen =
        lobbyOpen ||
        gamepadModalOpen ||
        catalogOpen ||
        furnitureCatalogOpen ||
        Boolean(activeStation) ||
        Boolean(wiringPrompt) ||
        youtubeOpen;

      if (!started || !engine || !gp || gamepadModalOpen || lobbyOpen) {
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

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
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

  const handleTimeChange = (tod: TimeOfDay) => {
    setTimeOfDay(tod);
    engineRef.current?.setTimeOfDay(tod);
    if (activeWorld) {
      mpClientRef.current?.sendTimeOfDay(tod);
    }
  };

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
      document.documentElement.requestFullscreen?.().catch(() => {});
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
        mapName: 'Meu Mapa BlocoCraft',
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
      {/* Babylon.js WebGL Viewport */}
      <canvas
        ref={canvasRef}
        className={`block w-full h-full outline-none touch-none ${
          controlMode === 'pc' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
        aria-label="Mundo 3D estilo Minecraft em Babylon.js"
      />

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

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center">
          <Box className="w-10 h-10 text-emerald-400 mb-4" />
          <h2 className="font-display text-2xl font-bold text-white mb-2">
            Contexto gráfico WebGL interrompido
          </h2>
          <p className="text-sm text-slate-300 max-w-md mb-6">
            O navegador suspendeu temporariamente a renderização 3D. Recarregue a página para restaurar o mundo.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors"
          >
            Recarregar Mundo
          </button>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {started && !contextLost && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
          {/* Top HUD Strip (Compact <= 52px height) */}
          <div className="flex items-start justify-between gap-2">
              {/* Top-left Coordinates, Target Telemetry & Compact Undo/Redo Buttons */}
              <div className="flex flex-col items-start gap-1.5">
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  className="pointer-events-auto bg-slate-950/65 backdrop-blur-sm border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] sm:text-xs text-slate-200 shadow"
                >
                  <div className="flex items-center gap-2">
                    <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="font-mono-tabular tracking-tight text-white">
                      {coords.x}, {coords.y}, {coords.z}
                    </span>
                    {targetBlockName && (
                      <>
                        <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
                        <span className="text-emerald-300 font-medium hidden sm:inline truncate max-w-[140px]">
                          {targetBlockName}
                        </span>
                      </>
                    )}
                  </div>
                  {targetBlockName && (
                    <div className="sm:hidden text-[10px] text-emerald-300 font-medium truncate max-w-[140px] mt-0.5">
                      {targetBlockName}
                    </div>
                  )}
                </div>

                {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    onPointerUp={(e) => e.stopPropagation()}
                    className="pointer-events-auto flex items-center gap-1 bg-slate-950/65 backdrop-blur-sm border border-white/15 rounded-lg p-1 shadow"
                  >
                    <button
                      type="button"
                      onClick={() => engineRef.current?.undo()}
                      disabled={!canUndo}
                      aria-label="Desfazer última ação"
                      title="Desfazer / Reverter (Ctrl+Z)"
                      className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
                        canUndo
                          ? 'text-white hover:bg-white/15 active:bg-white/25'
                          : 'text-slate-500 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <Undo2 className="w-4 h-4" />
                    </button>
                    <div className="w-px h-4 bg-white/15" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => engineRef.current?.redo()}
                      disabled={!canRedo}
                      aria-label="Refazer ação"
                      title="Refazer / Voltar (Ctrl+Y)"
                      className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
                        canRedo
                          ? 'text-white hover:bg-white/15 active:bg-white/25'
                          : 'text-slate-500 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <Redo2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Classic Mobile Top-Center / Top-Right Quick Buttons */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto flex items-center gap-1 bg-slate-950/65 backdrop-blur-sm border border-white/15 rounded-lg p-1 shadow"
              >
                <button
                  type="button"
                  onClick={handleToggleFly}
                  className={`min-w-[40px] h-9 px-2.5 rounded-md flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    flyMode
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                  title="Alternar Modo Voo (V)"
                >
                  <Feather className="w-4 h-4" />
                  <span className="hidden md:inline">{flyMode ? 'Voando' : 'Voar'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleTimeChange(
                      timeOfDay === 'day' ? 'sunset' : timeOfDay === 'sunset' ? 'night' : 'day'
                    )
                  }
                  aria-label="Alternar horário do dia"
                  title="Alternar Dia / Tarde / Noite"
                  className="min-w-[40px] h-9 px-2 rounded-md flex items-center justify-center text-slate-200 hover:bg-white/10 transition-colors"
                >
                  {timeOfDay === 'day' && <Sun className="w-4 h-4 text-amber-300" />}
                  {timeOfDay === 'sunset' && <Sunset className="w-4 h-4 text-orange-300" />}
                  {timeOfDay === 'night' && <Moon className="w-4 h-4 text-sky-300" />}
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Ativar som' : 'Silenciar som'}
                  className="min-w-[40px] h-9 px-2 rounded-md flex items-center justify-center text-slate-200 hover:bg-white/10 transition-colors"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                  title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                  className="hidden sm:flex min-w-[40px] h-9 px-2 rounded-md items-center justify-center text-slate-200 hover:bg-white/10 transition-colors"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleToggleHud}
                  aria-label={hudHidden ? 'Mostrar formatos' : 'Ocultar formatos'}
                  title={hudHidden ? 'Mostrar formatos (H)' : 'Ocultar formatos (H)'}
                  className={`min-w-[40px] h-9 px-2 rounded-md flex items-center justify-center transition-colors ${
                    hudHidden
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {hudHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    setPhoneOpen((v) => !v);
                  }}
                  aria-label={phoneOpen ? 'Fechar iPhone' : 'Abrir iPhone'}
                  title={phoneOpen ? 'Fechar iPhone' : 'Abrir iPhone'}
                  className={`min-w-[40px] h-9 px-2.5 rounded-md flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    phoneOpen
                      ? 'bg-sky-500 text-slate-950 font-semibold border border-sky-300 shadow-inner'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span className="hidden md:inline">iPhone</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    setGamepadModalOpen(true);
                    engineRef.current?.setModalOpen(true);
                    if (document.pointerLockElement) document.exitPointerLock?.();
                  }}
                  aria-label="Configurar Controle USB"
                  title={gamepadConnected ? 'Controle USB conectado — configurar' : 'Configurar Controle USB'}
                  className={`min-w-[40px] h-9 px-2 rounded-md flex items-center justify-center relative transition-colors ${
                    gamepadConnected
                      ? 'bg-emerald-500/20 text-lime-300 border border-emerald-400/40'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Gamepad2 className="w-4 h-4" />
                  {gamepadConnected && (
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-lime-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenPause}
                  aria-label="Pausar e Menu"
                  title="Menu e Configurações (ESC)"
                  className="min-w-[40px] h-9 px-2.5 rounded-md flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors"
                >
                  <Pause className="w-4 h-4" />
                  <span className="hidden sm:inline">Menu</span>
                </button>
              </div>
            </div>

          {/* Center Crosshair (PC Mode) */}
          {isActivelyPlaying && controlMode === 'pc' && (
            <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
              <div className="relative w-5 h-5">
                <div className="absolute left-1/2 top-0 -translate-x-1/2 w-[2px] h-full bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
                <div className="absolute top-1/2 left-0 -translate-y-1/2 h-[2px] w-full bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
              </div>
            </div>
          )}

          {/* Action Feedback Toast (Note Block / TNT / Lamp / HUD) */}
          {actionToast && (
            <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 bg-slate-950/80 backdrop-blur-sm border border-white/20 rounded-lg px-3.5 py-1.5 text-xs font-medium text-white shadow-xl">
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

          {/* Right-Docked Realistic iPhone with Apple boot, YouTube, Safari Proxy & Emoji Keyboard */}
          {phoneOpen && !paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && (
            <IphoneOverlay
              onClose={() => setPhoneOpen(false)}
              onCastToTv={(id, title) => {
                if (!tvRemote && !screenYt) return false;
                engineRef.current?.setActiveTvYouTube(id, title);
                return true;
              }}
            />
          )}

          {/* Bottom-Center: Vehicle Bar / Seated Bar / Furniture Bar / Block Shape Selector + Hotbar */}
          <div className="flex flex-col items-center gap-1.5 pb-0.5">

            {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && vehicleHud && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl bg-slate-950/90 backdrop-blur-md border border-sky-400/35 px-3 py-2 shadow-2xl"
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
                  className="flex items-center gap-2 rounded-xl bg-sky-500/95 hover:bg-sky-400 active:scale-95 border border-sky-200/50 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-2xl transition-all cursor-pointer"
                >
                  <Car className="w-4 h-4" />
                  <span>
                    Entrar: {nearbyVehicle.carName} ({nearbyVehicle.occupiedCount}/3)
                  </span>
                </button>
              </div>
            )}

            {!paused && !catalogOpen && !furnitureCatalogOpen && !activeStation && !wiringPrompt && !youtubeOpen && !vehicleHud && seatedInfo && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto flex items-center gap-2 rounded-xl bg-slate-950/88 backdrop-blur-md border border-white/20 px-3 py-2 shadow-2xl"
              >
                <span className="text-xs font-semibold text-white whitespace-nowrap">
                  {seatedInfo.label}
                </span>
                {(seatedInfo.kind === 'toilet' || seatedInfo.kind === 'bath') && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerSeatedAction()}
                    className="flex items-center gap-1.5 rounded-lg bg-sky-500/90 hover:bg-sky-400 active:scale-95 px-2.5 py-1.5 text-xs font-semibold text-white transition-all cursor-pointer"
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    <span>{seatedInfo.kind === 'toilet' ? 'Dar Descarga' : 'Água'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => engineRef.current?.standUpFromFurniture()}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-500/90 hover:bg-emerald-400 active:scale-95 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition-all cursor-pointer"
                >
                  <ArrowUpFromLine className="w-3.5 h-3.5" />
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

              {/* Active Item Name Toast */}
              <div className="bg-slate-950/70 backdrop-blur-sm border border-white/15 rounded px-2.5 py-0.5 text-[11px] font-medium text-white shadow">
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
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                className="pointer-events-auto flex items-center bg-slate-900/85 backdrop-blur-sm border-2 border-slate-400/60 rounded-lg p-1 shadow-2xl gap-1"
              >
                {hotbar.map((blockId, idx) => {
                  const isSelected = heldFurnitureId === null && idx === activeSlot;
                  const def = BLOCKS[blockId];
                  // On compact portrait mobile (<640px), show 6 slots + [...] + Móveis to fit cleanly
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
                      className={`${hideOnSmall} relative w-10 h-10 sm:w-11 sm:h-11 rounded items-center justify-center transition-transform duration-100 ${
                        isSelected
                          ? 'bg-slate-600/80 border-2 border-white shadow-inner scale-[1.04]'
                          : 'bg-slate-800/75 border border-slate-600/70 hover:bg-slate-700/80'
                      }`}
                    >
                      <img
                        src={blockPreviews[blockId]}
                        alt={def.name}
                        className="w-7 h-7 sm:w-8 sm:h-8 object-contain pixelated pointer-events-none"
                      />
                      {controlMode === 'pc' && (
                        <span className="absolute top-0.5 left-1 font-mono-tabular text-[9px] text-slate-300/85">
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
                  className="flex w-10 h-10 sm:w-11 sm:h-11 rounded items-center justify-center bg-slate-800/90 border border-slate-500/80 hover:bg-slate-700 text-white transition-colors"
                >
                  <MoreHorizontal className="w-5 h-5" />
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
                  className={`flex h-10 sm:h-11 px-2.5 sm:px-3 rounded items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                    heldFurnitureId !== null || furnitureCatalogOpen
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold shadow-inner'
                      : 'bg-amber-500/20 border-amber-400/50 hover:bg-amber-500/30 text-amber-200 font-medium'
                  }`}
                >
                  <Armchair className="w-4 h-4 shrink-0" />
                  <span className="text-[11px] sm:text-xs">Móveis</span>
                </button>
              </div>

              {controlMode === 'pc' && (
                <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-200/85 bg-slate-950/50 backdrop-blur-sm px-3 py-1 rounded-md border border-white/10">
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
                {(['Todos', 'Arquitetura', 'Construção', 'Interativo', 'Natural', 'Especial'] as CatalogFilter[]).map((cat) => (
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
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4 sm:p-6"
        >
          <div className="w-full max-w-lg bg-slate-900/95 border border-white/15 rounded-2xl p-5 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 mb-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                BlocoCraft 3D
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
                  setLobbyOpen(true);
                  engineRef.current?.setModalOpen(true);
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
      {started && !lobbyOpen && activeWorld && (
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
            engineRef.current?.setModalOpen(true);
            if (document.pointerLockElement) document.exitPointerLock?.();
          }}
        />
      )}

      {/* Minecraft-style Lobby, Saved Worlds, Friend Join, Skins & Auth */}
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
        onGamepadConfigChange={handleGamepadConfigChange}
        onClose={() => {
          setLobbyOpen(false);
          setPaused(false);
          engineRef.current?.setModalOpen(false);
          engineRef.current?.enterGame();
        }}
        onPlayOffline={() => {
          mpClientRef.current?.disconnect();
          engineRef.current?.clearRemotePlayers();
          setActiveWorld(null);
          setChatMessages([]);
          setLobbyOpen(false);
          setStarted(true);
          setPaused(false);
          engineRef.current?.setModalOpen(false);
          engineRef.current?.enterGame();
        }}
        onAuthSuccess={(token, profile) => {
          setAuthToken(token);
          setAccount(profile);
          setSkin(profile.skin);
          setGuestName(profile.displayName);
          mpClientRef.current?.sendSkinUpdate(profile.displayName, profile.skin);
        }}
        onLogout={() => {
          setAuthToken(null);
          setAccount(null);
        }}
        onSkinChange={(nextSkin, nextName) => {
          setSkin(nextSkin);
          setGuestName(nextName);
          try {
            localStorage.setItem('blococraft_player_skin_v1', JSON.stringify(nextSkin));
            localStorage.setItem('blococraft_player_name', nextName);
          } catch {
            // ignore
          }
          mpClientRef.current?.sendSkinUpdate(nextName, nextSkin);
        }}
        onEnterWorld={(detail: WorldDetail) => {
          const engine = engineRef.current;
          if (engine) {
            engine.importMapBackupSnapshot(
              (detail.worldData?.world ?? { deltas: {} }) as WorldSaveData,
              (detail.worldData?.furniture ?? { placed: [], removedDefaults: [] }) as FurnitureSaveData
            );
            engine.setTimeOfDay(detail.timeOfDay);
          }
          setTimeOfDay(detail.timeOfDay);
          setChatMessages(detail.messages ?? []);
          setActiveWorld(detail);
          setLobbyOpen(false);
          setStarted(true);
          setPaused(false);
          engineRef.current?.setModalOpen(false);
          engineRef.current?.enterGame();
          mpClientRef.current?.connect(detail.id, {
            worldCode: detail.code,
            token: authToken ?? undefined,
            guestName: account?.displayName || guestName,
            skin,
          });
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
            showActionToast('Mundo salvo no Google Cloud SQL!');
          } else {
            showActionToast('Não foi possível salvar no SQL.');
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
    </div>
  );
}
