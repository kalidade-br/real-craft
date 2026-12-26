import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  Effect,
  Engine,
  FreeCamera,
  HemisphericLight,
  ImageProcessingConfiguration,
  Matrix,
  Mesh,
  MeshBuilder,
  PointLight,
  Quaternion,
  RenderTargetTexture,
  Scene,
  ShaderMaterial,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
  Viewport,
} from '@babylonjs/core';
import skyDayUrl from '../assets/images/sky_day_dome_1797947970049.jpg';
import skySunsetUrl from '../assets/images/sky_sunset_dome_1797947971370.jpg';
import skyNightUrl from '../assets/images/sky_night_dome_1797947972096.jpg';
import { BLOCKS, BlockId, BlockIdType, InteractiveType, isContrabandBlock, isWeaponBlock } from './blocks';
import { IN_GAME_MINUTES_PER_REAL_SECOND } from './gameClock';
import {
  clearElectricalCircuits,
  ElectricalCircuit,
  loadElectricalCircuits,
  makeBlockKey,
  parseBlockKey,
  saveElectricalCircuits,
} from './electrical';
import { FURNITURE_BY_ID, FurnitureSaveData, TV_CHANNELS, TvLedMode } from './furniture';
import { FurnitureManager, FurnitureRaycastHit } from './FurnitureManager';
import { computeHomographyMatrix3d } from './homography';
import { NOTE_NAMES } from './interactions';
import { LAUNDRY_CORNER_IDS } from './laundryCornerSet';
import { MICROWAVE_CORNER_IDS } from './microwaveCornerSet';
import { GRANITE_FRUTEIRA_IDS } from './graniteFruteiraSet';
import { KITCHEN_SINK_5_IDS } from './kitchenSinkSet';
import { FLORAL_CHAIR_ID, MARBLE_TABLE_ID } from './marbleFloralDiningSet';
import { PARROT_CAGE_IDS } from './parrotCageSet';
import { TV_RACK_CLUTTER_IDS } from './tvRackClutterSet';
import { SANTA_FLOOR_RACK_IDS } from './santaShelfFloorRackSet';
import { BEIGE_SOFA_ID } from './beigeSofaSet';
import { ROCKING_CHAIR_ID } from './rockingChairSet';
import { DOUBLE_BOX_BED_ID } from './doubleBoxBedSet';
import { DARK_WARDROBE_IDS } from './darkWardrobeSet';
import { PEDESTAL_FAN_IDS } from './pedestalFanSet';
import { SONY_RACK_ID, SONY_RACK_IDS } from './sonyRackSet';
import { sonyAudioEngine } from './sonyAudioEngine';
import { SUNFLOWER_VASE_IDS } from './sunflowerVaseSet';
import { TABLE_FAN_IDS } from './tableFanSet';
import { IRON_GATE_ID, IRON_GATE_IDS } from './ironGateSet';
import { BRISANET_WIFI_IDS } from './brisanetWifiSet';
import { CURTAIN_H, CURTAIN_ID, CURTAIN_IDS, CURTAIN_W } from './curtainSet';
import { WALL_SHELF_CLUTTER_IDS } from './wallShelfClutterSet';
import { BATHROOM_REAL_IDS, BATH_TOILET_ID } from './bathroomRealSet';
import { VenezianaWindowManager } from './venezianaWindow';
import {
  AABB,
  BlockRotation,
  BlockShape,
  BlockShapeType,
  FACE_DIR_LABELS,
  getBonecaLocalBoxes,
  getClimbDirection,
  getLocalColliders,
  NIB_SIZE_OPTIONS,
  NibSide,
  NibSizeIndex,
  normalToFaceDir,
  packMeta,
  rotateLocalDir,
  SHAPE_MAP,
  unpackMeta,
  yawToRotation,
} from './shapes';
import { soundManager } from './sound';
import {
  createCrackTextures,
  createVoxelAtlasTexture,
  getTileUVBounds,
} from './textures';
import { TOWN_MAX_X, TOWN_MAX_Z, TOWN_MIN_X, TOWN_MIN_Z, TOWN_SPAWN } from './town';
import {
  CHUNK_SIZE,
  GROUND_BEDROCK_Y,
  RaycastHit,
  VoxelSnapshot,
  VoxelWorld,
  WORLD_SIZE_Y,
  WorldSaveData,
} from './world';
import {
  ChunkRuntimeStats,
  detectDeviceTier,
  getDefaultGraphicsSettings,
  GraphicsSettings,
} from './graphicsSettings';
import { RemotePlayersManager } from './RemotePlayersManager';
import { PowerGrid3D } from './powerGrid3D';
import { CityInteriors3D } from './cityInteriors3D';
import type { CommerceAnchor } from './cityCommerce3D';
import {
  NearbyVehicleInfo,
  VehicleHudInfo,
  VehicleNetState,
  Vehicles3D,
  VehicleSeatIndex,
} from './vehicles3D';
import type { LocalPlayerMotion, RemotePlayerState } from './multiplayerTypes';
import {
  NearbyCitizenOption,
  NearbyNpcInfo,
  NpcCity3D,
  PlayerEncounterSnapshot,
  PoliceCallSnapshot,
} from './npcCity3D';
import { CrimeScene3D, CrimeSceneReport } from './crimeScene3D';
import { CivilianTraffic3D } from './civilianTraffic3D';
import { worldSim } from './worldSimulation';
import type { NpcActionId, NpcDialogSnapshot } from './npcCatalog';

export type TimeOfDay = 'day' | 'sunset' | 'night';
export type ControlMode = 'mobile' | 'pc';

export interface SeatedFurnitureInfo {
  uid: string;
  furnitureId: string;
  name: string;
  kind: 'sit' | 'toilet' | 'lie' | 'bath';
  label: string;
}

export interface TvRemoteInfo {
  uid: string;
  furnitureId: string;
  name: string;
  tvOn: boolean;
  channel: number;
  volume: number;
  hasLed: boolean;
  ledMode: TvLedMode;
  youtubeId?: string;
  youtubeTitle?: string;
}

export interface ScreenYouTubeInfo {
  uid: string;
  name: string;
  videoId?: string;
  title?: string;
  channel: number;
  volume: number;
  hasLed: boolean;
  ledMode: TvLedMode;
}

export interface EngineCallbacks {
  onTargetChange?: (blockName: string | null) => void;
  onPositionChange?: (x: number, y: number, z: number) => void;
  onPointerLockChange?: (locked: boolean) => void;
  onFlyModeChange?: (flying: boolean) => void;
  onHotbarSlotChange?: (slot: number) => void;
  onPickBlock?: (blockId: BlockIdType) => void;
  onPickFurniture?: (furnitureId: string) => void;
  onFurnitureReady?: (
    previews: Record<string, string>,
    sizes: Record<string, [number, number, number]>
  ) => void;
  onModifiedCountChange?: (count: number) => void;
  onContextLostChange?: (lost: boolean) => void;
  onBreakProgress?: (progress: number, x: number, y: number) => void;
  onInteractBlock?: (type: InteractiveType, bx: number, by: number, bz: number) => void;
  onBlockBroken?: (bx: number, by: number, bz: number, prevId: BlockIdType) => void;
  onToast?: (message: string) => void;
  onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void;
  onWiringPrompt?: (info: { switchKey: string; lampKey: string }) => void;
  onSeatChange?: (seat: SeatedFurnitureInfo | null) => void;
  onTvRemoteChange?: (remote: TvRemoteInfo | null) => void;
  onScreenYouTubeChange?: (info: ScreenYouTubeInfo | null) => void;
  onScreenAudioChange?: (effectiveVolume: number, occluded: boolean) => void;
  onTvZoomChange?: (zoomLevel: 0 | 1 | 2) => void;
  onOpenPc?: (uid: string, bootFresh: boolean) => void;
  onPcStateChange?: (info: { uid: string; focused: boolean; bootFresh: boolean; zoom: 0 | 1 | 2 } | null) => void;
  onSonyRemoteOpen?: () => void;
  onWorldDelta?: (voxels: VoxelSnapshot[], furniture?: FurnitureSaveData) => void;
  onVehicleHudChange?: (hud: VehicleHudInfo | null) => void;
  onNearbyVehicleChange?: (nearby: NearbyVehicleInfo | null) => void;
  onVehicleStateEmit?: (state: VehicleNetState) => void;
  onNearbyCommerceChange?: (anchor: CommerceAnchor | null) => void;
  onNearbyNpcChange?: (npc: NearbyNpcInfo | null) => void;
  onNpcDialogChange?: (dialog: NpcDialogSnapshot | null) => void;
  onPoliceCallChange?: (status: PoliceCallSnapshot) => void;
  onPlayerEncounterChange?: (encounter: PlayerEncounterSnapshot) => void;
  onAdvanceGameDay?: () => void;
  onSetGameMinutes?: (totalMinutes: number) => void;
  onCrimeReportChange?: (report: CrimeSceneReport | null) => void;
  onWeaponStateChange?: (state: WeaponHudState | null) => void;
  onRobberyCashEarned?: (amount: number, victimName: string, witnessed: boolean) => void;
  onLoadProgress?: (progress: number, label: string) => void;
}

export interface WeaponHudState {
  weaponId: BlockIdType;
  name: string;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  ads: boolean;
  hitMarker: 'none' | 'hit' | 'headshot' | 'kill';
  spread: number;
  robTarget: { id: string; name: string; dist: number } | null;
}

type CombinedTarget =
  | { kind: 'none' }
  | { kind: 'voxel'; voxel: RaycastHit }
  | { kind: 'furniture'; furn: FurnitureRaycastHit };

interface BreakParticle {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ActiveTnt {
  bx: number;
  by: number;
  bz: number;
  timer: number;
  mesh: Mesh;
  mat: StandardMaterial;
}

const PLAYER_HALF_W = 0.28;
const PLAYER_HEIGHT = 1.75;
const PLAYER_EYE_H = 1.56;
const GRAVITY = -22.0;
const JUMP_VEL = 7.9;
const WALK_SPEED = 4.9;
const SPRINT_SPEED = 7.5;
const FLY_SPEED = 9.5;
const BASE_FOV = 1.02; // ~58 deg vertical FOV

const BREAK_HOLD_DURATION = 1.0;
const CHAIN_BREAK_INTERVAL = 0.14;
const MAX_UNDO_HISTORY = 40;

interface HistoryEntry {
  beforeVoxels: VoxelSnapshot[];
  afterVoxels: VoxelSnapshot[];
  beforeFurniture?: FurnitureSaveData;
  afterFurniture?: FurnitureSaveData;
}

interface ActiveUndoStroke {
  beforeVoxels: Map<string, VoxelSnapshot>;
  beforeFurniture?: FurnitureSaveData;
  afterFurniture?: FurnitureSaveData;
}

export class VoxelEngine {
  private canvas: HTMLCanvasElement;
  private engine: Engine;
  private scene: Scene;
  private camera: FreeCamera;
  private hemiLight: HemisphericLight;
  private dirLight: DirectionalLight;
  private world: VoxelWorld;
  private opaqueMat: StandardMaterial;
  private cutoutMat: StandardMaterial;
  private transparentMat: StandardMaterial;
  private grassMat: ShaderMaterial | null = null;
  private targetBox: Mesh;
  private crackBox: Mesh;
  private crackMat: StandardMaterial;
  private crackTextures: DynamicTexture[];
  private handMesh: Mesh;
  private sunDisc: Mesh;
  private sunHalo: Mesh;
  private moonDisc: Mesh;
  private skyDome: Mesh;
  private skyDomeMat: ShaderMaterial;
  private sunShadowGen: ShadowGenerator | null = null;
  private sunShadowPos = new Vector3(9999, 0, 9999);
  private lastSunShadowAngle = -999;
  private sunShadowThrottle = 0;
  private gameHourFloat = 10.0;
  private skyTime = 0;
  private lastSkyPeriod: TimeOfDay = 'day';
  private clouds: { mesh: Mesh; offsetX: number; offsetZ: number; y: number; speed: number }[] = [];
  private particles: BreakParticle[] = [];
  private activeTnts: ActiveTnt[] = [];
  private circuits: Map<string, ElectricalCircuit> = new Map();
  private activeLampLights = new Map<
    string,
    { light: PointLight; sg: ShadowGenerator | null; bulbGlow: Mesh; x: number; z: number; dirty: boolean }
  >();
  private lampGlowMat: StandardMaterial | null = null;
  private readonly isMobileGpu: boolean;
  private readonly isWeakDevice: boolean;
  private graphicsSettings: GraphicsSettings;
  private shadowCastersDirty = true;
  private lampSyncThrottle = 0;
  private furnitureCullThrottle = 0;
  private commerceCheckThrottle = 0;
  private adaptiveLowFpsSec = 0;
  private adaptiveScaleExtra = 0;
  private readyForPlay = false;
  private readonly tempOrbitTarget = new Vector3();
  private readonly tempRackVec = new Vector3();
  private lastFrameRenderMs = 0;
  private smoothedFps = 60;

  private callbacks: EngineCallbacks;

  // Player state
  private pos = new Vector3(0.5, 6.02, 0.5);
  private vel = new Vector3(0, 0, 0);
  private yaw = 0.55;
  private pitch = -0.18;
  private onGround = false;
  private flyMode = false;
  private started = false;
  private pointerLocked = false;
  private modalOpen = false;
  private pendingBassShakeAmp = 0;
  private selectedBlock: BlockIdType = BlockId.PLANKS;
  private playerSkinId: string = (() => {
    try {
      const raw = localStorage.getItem('blococraft_player_skin_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { skinId?: unknown };
        if (typeof parsed.skinId === 'string' && parsed.skinId.trim()) return parsed.skinId.trim();
      }
    } catch {
      // ignore storage errors
    }
    return 'builder';
  })();
  private playerClothingColors: { shirt: string; pants: string; hair: string; skin: string } = {
    shirt: '#02a8b8',
    pants: '#34479b',
    hair: '#4a2e1a',
    skin: '#d9a47f',
  };
  private activeSlot = 0;
  private sculptShape: BlockShapeType = BlockShape.FULL;
  private sculptRotationMode: 'auto' | BlockRotation = 'auto';
  private slabThin = true;
  private slabCenter = false;
  private nibSideMode: 'auto' | NibSide = 'auto';
  private nibSize: NibSizeIndex = 2;
  private adjustMode = false;
  private fillSpaceMode = false;
  private paintColor = '#f8fafc';

  // Input state
  private keys = new Set<string>();
  private lastTarget: CombinedTarget = { kind: 'none' };
  private lastTargetName: string | null = null;
  private lastNearbyCommerceId: string | null = null;
  private swingTimer = 0;
  private walkBobPhase = 0;
  private stepDistAccum = 0;
  private orbitAngle = 0;
  private hudThrottle = 0;
  private savePosThrottle = 0;
  private lastPosReport = '';
  private timeOfDay: TimeOfDay = 'day';
  private controlMode: ControlMode = 'mobile';
  private disposed = false;

  // 3D Furniture & Decor subsystem
  private furnitureManager: FurnitureManager;
  private venezianaManager: VenezianaWindowManager;
  private remotePlayersManager: RemotePlayersManager;
  private powerGrid3D: PowerGrid3D | null = null;
  private cityInteriors3D: CityInteriors3D | null = null;
  private vehicles3D: Vehicles3D | null = null;
  private npcCity3D: NpcCity3D | null = null;
  private crimeScene3D: CrimeScene3D | null = null;
  private civilianTraffic3D: CivilianTraffic3D | null = null;
  private trafficObstacleScratch: Array<{ x: number; z: number }> = [];
  private policeObstacleScratch: Array<{ x: number; z: number }> = [];
  private totalGameMinutes = 8 * 60;
  private npcNearbyThrottle = 0;
  private lastNearbyNpcKey = '';
  private activeNpcDialogId: string | null = null;

  // First-person realistic weapon combat & robbery state
  private weaponRoot: TransformNode | null = null;
  private weaponGroups = new Map<BlockIdType, TransformNode>();
  private weaponMuzzleFlash: Mesh | null = null;
  private weaponTracers: Array<{ mesh: Mesh; mat: StandardMaterial; life: number }> = [];
  private weaponAmmo: Partial<Record<BlockIdType, number>> = {
    [BlockId.PISTOL_9MM]: 12,
    [BlockId.REVOLVER_38]: 6,
    [BlockId.RIFLE_AR15]: 30,
    [BlockId.SHOTGUN_12]: 8,
  };
  private weaponAds = false;
  private weaponAdsBlend = 0;
  private weaponRecoil = 0;
  private weaponFlashTimer = 0;
  private weaponFireCooldown = 0;
  private weaponReloadTimer = 0;
  private weaponHitMarker: 'none' | 'hit' | 'headshot' | 'kill' = 'none';
  private weaponHitMarkerTimer = 0;
  private weaponRobTarget: { id: string; name: string; dist: number } | null = null;
  private weaponHudThrottle = 0;
  private weaponLastEmitKey = '';

  private activeVehicle: { carId: string; seat: VehicleSeatIndex } | null = null;
  private vehicleSelfId = 'local';
  private vehicleNetThrottle = 0;
  private vehicleHudThrottle = 0;
  private vehicleNearbyThrottle = 0;
  private lastNearbyVehicleKey = '';
  private remotePlayersTarget: RemotePlayerState[] = [];
  private isApplyingRemote = false;
  private swingSeq = 0;
  private heldFurnitureId: string | null = null;
  private furnitureYaw = 0;
  private furnitureNoteIdx = 0;
  private seated: (SeatedFurnitureInfo & {
    seatKey: string;
    eyeX: number;
    eyeY: number;
    eyeZ: number;
    standX: number;
    standY: number;
    standZ: number;
    facingYaw: number;
    seatLockTimer: number;
  }) | null = null;
  private activeTvUid: string | null = null;
  private tvOverlayEl: HTMLDivElement | null = null;
  private lastScreenYtKey: string | null = null;
  private lastEffectiveAudioVol = -1;
  private lastAudioOccluded = false;
  private tvZoomLevel: 0 | 1 | 2 = 0;
  private activePcUid: string | null = null;
  private pcOverlayEl: HTMLDivElement | null = null;
  private pcFocused = false;
  private pcZoomLevel: 0 | 1 | 2 = 0;
  private pcBootFresh = false;
  private lastEmittedPcKey: string | null = null;

  // Virtual Mobile HUD & Touch Mechanics
  private virtualFwd = 0;
  private virtualStrafe = 0;
  private virtualJump = false;
  private virtualDescend = false;
  private virtualSprint = false;
  // USB / Bluetooth Gamepad input
  private gpFwd = 0;
  private gpStrafe = 0;
  private gpJump = false;
  private gpDescend = false;
  private gpSprint = false;
  private gpActive = false;
  private activeTouchId: number | null = null;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchStartTime = 0;
  private touchCurrX = 0;
  private touchCurrY = 0;
  private lastLookX = 0;
  private lastLookY = 0;
  private isDraggingLook = false;
  private holdBreakTimer = 0;
  private holdDidBreak = false;
  private chainBreakActive = false;
  private chainBreakCooldown = 0;
  private holdSoundStep = 0;
  private lastCrackStage = -1;

  // Undo / Redo edit history
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private activeUndoStroke: ActiveUndoStroke | null = null;
  private strokeGrouped = false;

  // Bound listeners for cleanup
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onBeforeUnloadBound: () => void;
  private onBlurBound: () => void;

  private static createResilientEngine(canvas: HTMLCanvasElement, isMobile: boolean): Engine {
    const mobileAttempts: Array<{ antialias: boolean; options: ConstructorParameters<typeof Engine>[2] }> = [
      {
        antialias: false,
        options: {
          preserveDrawingBuffer: false,
          stencil: false,
          antialias: false,
          alpha: false,
          depth: true,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
          doNotHandleContextLost: false,
          doNotHandleTouchAction: true,
        },
      },
      {
        antialias: false,
        options: {
          preserveDrawingBuffer: false,
          stencil: false,
          antialias: false,
          alpha: false,
          depth: true,
          powerPreference: 'low-power',
          failIfMajorPerformanceCaveat: false,
          doNotHandleContextLost: false,
          doNotHandleTouchAction: true,
          disableWebGL2Support: true,
        },
      },
      {
        antialias: false,
        options: {
          preserveDrawingBuffer: false,
          stencil: false,
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
          disableWebGL2Support: true,
        },
      },
      {
        antialias: false,
        options: {
          failIfMajorPerformanceCaveat: false,
        },
      },
    ];

    const desktopAttempts: Array<{ antialias: boolean; options: ConstructorParameters<typeof Engine>[2] }> = [
      {
        antialias: true,
        options: {
          preserveDrawingBuffer: false,
          stencil: false,
          antialias: true,
          powerPreference: 'high-performance',
          failIfMajorPerformanceCaveat: false,
        },
      },
      {
        antialias: false,
        options: {
          preserveDrawingBuffer: false,
          stencil: false,
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        },
      },
      {
        antialias: false,
        options: {
          preserveDrawingBuffer: false,
          stencil: false,
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
          disableWebGL2Support: true,
        },
      },
    ];

    const attempts = isMobile ? mobileAttempts : desktopAttempts;
    let lastError: unknown = null;
    for (const attempt of attempts) {
      let candidate: Engine | null = null;
      try {
        // 4th arg adaptToDeviceRatio=false keeps FHD+ weak phones from allocating huge backbuffers
        candidate = new Engine(canvas, attempt.antialias, attempt.options, false);
        const rc = candidate.getRenderingCanvas();
        const gl =
          (rc?.getContext('webgl2') as WebGLRenderingContext | null) ||
          (rc?.getContext('webgl') as WebGLRenderingContext | null) ||
          (rc?.getContext('experimental-webgl') as WebGLRenderingContext | null);
        if (candidate.isDisposed || (gl && gl.isContextLost())) {
          candidate.dispose();
          lastError = new Error('WebGL context lost during initialization');
          continue;
        }
        return candidate;
      } catch (err) {
        try {
          candidate?.dispose();
        } catch {
          // ignore cleanup failure
        }
        lastError = err;
      }
    }
    throw lastError instanceof Error ? lastError : new Error('WebGL not supported');
  }

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.isMobileGpu =
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
    this.isWeakDevice = detectDeviceTier() === 'potato';
    this.graphicsSettings = getDefaultGraphicsSettings(this.isMobileGpu);

    this.engine = VoxelEngine.createResilientEngine(canvas, this.isMobileGpu);
    this.engine.enableOfflineSupport = false;

    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.scene.constantlyUpdateMeshUnderPointer = false;
    this.scene.blockMaterialDirtyMechanism = true;
    this.scene.ambientColor = new Color3(0.20, 0.23, 0.28);
    this.scene.fogMode = Scene.FOGMODE_LINEAR;
    this.scene.fogStart = 88;
    this.scene.fogEnd = 195;

    // Cinematic ACES filmic tone mapping on desktop; skipped on weak mobile GPUs to save fill-rate & avoid shader crashes
    if (!this.isMobileGpu) {
      this.scene.imageProcessingConfiguration.toneMappingEnabled = true;
      this.scene.imageProcessingConfiguration.toneMappingType =
        ImageProcessingConfiguration.TONEMAPPING_ACES;
      this.scene.imageProcessingConfiguration.contrast = 1.09;
      this.scene.imageProcessingConfiguration.exposure = 1.04;
    } else {
      this.scene.imageProcessingConfiguration.toneMappingEnabled = false;
    }

    this.camera = new FreeCamera('player-cam', this.pos.clone(), this.scene);
    this.camera.minZ = 0.1;
    this.camera.maxZ = this.isMobileGpu ? 220 : 320;
    this.camera.fov = BASE_FOV;

    this.hemiLight = new HemisphericLight('hemi', new Vector3(0.1, 1, 0.05), this.scene);
    this.dirLight = new DirectionalLight('sun-dir', new Vector3(-0.45, -1, -0.35), this.scene);
    this.dirLight.position = new Vector3(0, 62, 0);
    this.dirLight.autoUpdateExtends = false;
    this.dirLight.shadowOrthoScale = 0;
    this.dirLight.orthoLeft = -28;
    this.dirLight.orthoRight = 28;
    this.dirLight.orthoTop = 28;
    this.dirLight.orthoBottom = -28;
    this.dirLight.shadowMinZ = 2;
    this.dirLight.shadowMaxZ = 140;

    // Smart-cached sun/moon shadow map on desktop high/ultra only (skips weak/mobile/balanced GPUs to prevent entry freeze & low FPS)
    this.syncSunShadowGen();

    this.callbacks.onLoadProgress?.(0.12, 'Preparando texturas...');
    const atlasTex = createVoxelAtlasTexture(this.scene, this.isMobileGpu || this.isWeakDevice);
    this.callbacks.onLoadProgress?.(0.28, 'Configurando materiais...');

    this.opaqueMat = new StandardMaterial('voxel-opaque-mat', this.scene);
    this.opaqueMat.diffuseTexture = atlasTex;
    this.opaqueMat.specularColor = new Color3(0.05, 0.05, 0.055);
    this.opaqueMat.specularPower = 48;
    this.opaqueMat.emissiveColor = new Color3(0.05, 0.05, 0.055);
    const maxLights = this.isMobileGpu || this.isWeakDevice ? 2 : 4;
    this.opaqueMat.ambientColor = new Color3(0.42, 0.44, 0.48);
    this.opaqueMat.maxSimultaneousLights = maxLights;
    this.opaqueMat.backFaceCulling = true;

    this.cutoutMat = new StandardMaterial('voxel-cutout-mat', this.scene);
    this.cutoutMat.diffuseTexture = atlasTex;
    this.cutoutMat.specularColor = new Color3(0.02, 0.02, 0.02);
    this.cutoutMat.emissiveColor = new Color3(0.05, 0.05, 0.055);
    this.cutoutMat.ambientColor = new Color3(0.42, 0.44, 0.48);
    this.cutoutMat.maxSimultaneousLights = maxLights;
    this.cutoutMat.backFaceCulling = true;
    this.cutoutMat.useAlphaFromDiffuseTexture = true;
    this.cutoutMat.transparencyMode = StandardMaterial.MATERIAL_ALPHATEST;
    this.cutoutMat.alphaCutOff = 0.42;

    this.transparentMat = new StandardMaterial('voxel-trans-mat', this.scene);
    this.transparentMat.diffuseTexture = atlasTex;
    this.transparentMat.specularColor = new Color3(0.18, 0.2, 0.24);
    this.transparentMat.specularPower = 64;
    this.transparentMat.emissiveColor = new Color3(0.04, 0.045, 0.05);
    this.transparentMat.ambientColor = new Color3(0.42, 0.44, 0.48);
    this.transparentMat.maxSimultaneousLights = maxLights;
    this.transparentMat.backFaceCulling = true;
    this.transparentMat.useAlphaFromDiffuseTexture = true;
    this.transparentMat.transparencyMode = StandardMaterial.MATERIAL_ALPHABLEND;

    this.world = new VoxelWorld(
      this.scene,
      this.opaqueMat,
      this.transparentMat,
      this.cutoutMat,
      null
    );
    this.world.onVoxelWillChange = (wx, wy, wz) => this.captureVoxelBefore(wx, wy, wz);
    this.world.onChunkMeshesChanged = (cx, cz) => {
      const chunkMinX = cx * 16;
      const chunkMaxX = chunkMinX + 16;
      const chunkMinZ = cz * 16;
      const chunkMaxZ = chunkMinZ + 16;
      const pad = 16;
      let anyAffected = false;
      for (const entry of this.activeLampLights.values()) {
        if (
          entry.x >= chunkMinX - pad &&
          entry.x <= chunkMaxX + pad &&
          entry.z >= chunkMinZ - pad &&
          entry.z <= chunkMaxZ + pad
        ) {
          entry.dirty = true;
          anyAffected = true;
        }
      }
      if (anyAffected) {
        this.shadowCastersDirty = true;
      }
    };
    this.circuits = loadElectricalCircuits();
    if (this.world.savedPlayer) {
      const sp = this.world.savedPlayer;
      this.pos.set(
        Math.max(TOWN_MIN_X + 0.5, Math.min(TOWN_MAX_X - 0.5, sp.x)),
        Math.max(GROUND_BEDROCK_Y + 1.05, Math.min(WORLD_SIZE_Y - 1, sp.y)),
        Math.max(TOWN_MIN_Z + 0.5, Math.min(TOWN_MAX_Z - 0.5, sp.z))
      );
      this.yaw = sp.yaw;
      this.pitch = sp.pitch;
      this.flyMode = Boolean(sp.flyMode);
    } else {
      this.pos.set(TOWN_SPAWN.x, TOWN_SPAWN.y, TOWN_SPAWN.z);
      this.yaw = TOWN_SPAWN.yaw;
      this.pitch = TOWN_SPAWN.pitch;
    }
    this.camera.position.copyFrom(this.pos);
    this.callbacks.onLoadProgress?.(0.42, 'Gerando terreno inicial...');
    this.world.ensureInitialChunksAround(this.pos.x, this.pos.z);
    this.callbacks.onLoadProgress?.(0.62, 'Ajustando iluminação...');
    this.syncLampLights(true);

    this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
    this.callbacks.onPositionChange?.(Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z));
    this.callbacks.onFlyModeChange?.(this.flyMode);

    // Block highlight wireframe
    this.targetBox = MeshBuilder.CreateBox('target-highlight', { size: 1.006 }, this.scene);
    this.targetBox.visibility = 0;
    this.targetBox.isPickable = false;
    this.targetBox.enableEdgesRendering();
    this.targetBox.edgesWidth = 2.6;
    this.targetBox.edgesColor = new Color4(0.06, 0.09, 0.14, 0.92);
    this.targetBox.setEnabled(false);

    // Block break crack overlay box
    this.crackTextures = createCrackTextures(this.scene);
    this.crackMat = new StandardMaterial('crack-mat', this.scene);
    this.crackMat.diffuseTexture = this.crackTextures[0];
    this.crackMat.useAlphaFromDiffuseTexture = true;
    this.crackMat.emissiveColor = new Color3(0.1, 0.1, 0.1);
    this.crackMat.specularColor = Color3.Black();
    this.crackMat.backFaceCulling = true;

    this.crackBox = MeshBuilder.CreateBox('break-crack', { size: 1.008 }, this.scene);
    this.crackBox.material = this.crackMat;
    this.crackBox.isPickable = false;
    this.crackBox.setEnabled(false);

    // Seamless 360° AI panoramic sky dome + smooth moving Sun & Moon + soft atmospheric corona
    const skyBundle = this.createPanoramicSkyDome();
    this.skyDome = skyBundle.mesh;
    this.skyDomeMat = skyBundle.mat;

    this.sunDisc = MeshBuilder.CreateDisc('sun-disc', { radius: 6.5, tessellation: 24 }, this.scene);
    const sunMat = new StandardMaterial('sun-mat', this.scene);
    sunMat.emissiveColor = new Color3(1.0, 0.96, 0.84);
    sunMat.diffuseColor = Color3.White();
    sunMat.disableLighting = true;
    sunMat.backFaceCulling = false;
    this.sunDisc.material = sunMat;
    this.sunDisc.isPickable = false;
    this.sunDisc.alphaIndex = 2;

    const haloTex = new DynamicTexture('sun-halo-tex', { width: 128, height: 128 }, this.scene, false);
    const hctx = haloTex.getContext() as CanvasRenderingContext2D;
    const grad = hctx.createRadialGradient(64, 64, 6, 64, 64, 64);
    grad.addColorStop(0.0, 'rgba(255, 248, 214, 0.95)');
    grad.addColorStop(0.28, 'rgba(255, 224, 150, 0.42)');
    grad.addColorStop(0.65, 'rgba(255, 198, 120, 0.10)');
    grad.addColorStop(1.0, 'rgba(255, 190, 110, 0.0)');
    hctx.clearRect(0, 0, 128, 128);
    hctx.fillStyle = grad;
    hctx.fillRect(0, 0, 128, 128);
    haloTex.update();

    this.sunHalo = MeshBuilder.CreatePlane('sun-halo', { size: 36 }, this.scene);
    const haloMat = new StandardMaterial('sun-halo-mat', this.scene);
    haloMat.diffuseTexture = haloTex;
    haloMat.emissiveTexture = haloTex;
    haloMat.useAlphaFromDiffuseTexture = true;
    haloMat.disableLighting = true;
    haloMat.alphaMode = Engine.ALPHA_ADD;
    haloMat.backFaceCulling = false;
    this.sunHalo.material = haloMat;
    this.sunHalo.isPickable = false;
    this.sunHalo.alphaIndex = 1;

    this.moonDisc = MeshBuilder.CreateDisc('moon-disc', { radius: 4.8, tessellation: 20 }, this.scene);
    const moonMat = new StandardMaterial('moon-mat', this.scene);
    moonMat.emissiveColor = new Color3(0.86, 0.91, 1.0);
    moonMat.diffuseColor = new Color3(0.86, 0.91, 1.0);
    moonMat.disableLighting = true;
    moonMat.backFaceCulling = false;
    this.moonDisc.material = moonMat;
    this.moonDisc.isPickable = false;
    this.moonDisc.alphaIndex = 2;

    this.createClouds();

    // First-person held block + 3D firearms viewmodel
    this.handMesh = this.createHandBlockMesh();
    this.createFirstPersonWeapons();
    this.updateHandBlockUVs(this.selectedBlock);

    // 3D Furniture Manager (GLB loader + town interior decor + placement)
    this.furnitureManager = new FurnitureManager(this.scene, (previews) => {
      this.callbacks.onFurnitureReady?.(previews, this.furnitureManager.getAllSizes());
    });
    this.furnitureManager.setCornerEventCallback((msg) => {
      soundManager.playMicrowaveDing();
      this.callbacks.onToast?.(msg);
    });
    this.furnitureManager.setWorldColliderQuery((bx, by, bz) =>
      this.world.getBlockColliders(bx, by, bz)
    );
    this.callbacks.onLoadProgress?.(0.38, 'Montando bairro...');
    this.venezianaManager = new VenezianaWindowManager(this.scene);
    this.venezianaManager.sync(this.world.getVenezianaWindowStates());
    this.remotePlayersManager = new RemotePlayersManager(this.scene);

    this.scene.blockMaterialDirtyMechanism = false;
    this.applyGraphicsSettings(this.graphicsSettings);
    this.setTimeOfDay('day');

    // Stage heavy 3D city modules & furniture in non-blocking slices so the loading screen stays smooth!
    void this.bootCitySubsystemsAsync();

    // Bind events
    this.onResizeBound = () => this.engine.resize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onMouseMoveBound = (e) => this.handleMouseMove(e);
    this.onMouseDownBound = (e) => this.handleMouseDown(e);
    this.onMouseUpBound = (e) => this.handleMouseUp(e);
    this.onPointerDownBound = (e) => this.handleCanvasPointerDown(e);
    this.onPointerMoveBound = (e) => this.handleCanvasPointerMove(e);
    this.onPointerUpBound = (e) => this.handleCanvasPointerUp(e);
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onContextMenuBound = (e) => e.preventDefault();
    this.onPointerLockChangeBound = () => this.handlePointerLockChange();
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.callbacks.onContextLostChange?.(true);
    };
    this.onContextRestoredBound = () => {
      this.callbacks.onContextLostChange?.(false);
    };
    this.onBeforeUnloadBound = () => {
      this.persistPlayerNow();
      this.world.saveToStorage();
    };
    this.onBlurBound = () => {
      this.keys.clear();
      this.virtualFwd = 0;
      this.virtualStrafe = 0;
      this.virtualJump = false;
      this.virtualDescend = false;
      this.weaponAds = false;
      this.resetTouchHold();
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    document.addEventListener('mousemove', this.onMouseMoveBound);
    this.canvas.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    this.canvas.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);
    window.addEventListener('wheel', this.onWheelBound, { passive: true });
    this.canvas.addEventListener('contextmenu', this.onContextMenuBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    window.addEventListener('beforeunload', this.onBeforeUnloadBound);
    window.addEventListener('blur', this.onBlurBound);

    this.engine.runRenderLoop(() => {
      if (this.disposed) return;
      const now = performance.now();
      const cap = !this.readyForPlay
        ? 10
        : !this.started
        ? 20
        : this.graphicsSettings.targetFpsCap;
      if (cap > 0 && this.lastFrameRenderMs > 0) {
        const minInterval = 1000 / cap - 1.5;
        if (now - this.lastFrameRenderMs < minInterval) {
          return;
        }
      }
      const frameElapsedMs = this.lastFrameRenderMs > 0 ? now - this.lastFrameRenderMs : 16.67;
      this.lastFrameRenderMs = now;
      if (frameElapsedMs > 0 && frameElapsedMs < 1000) {
        const instFps = 1000 / frameElapsedMs;
        this.smoothedFps = this.smoothedFps * 0.88 + instFps * 0.12;
      }
      const dt = Math.min(frameElapsedMs / 1000, 0.05);
      if (!this.readyForPlay) {
        // Keep the browser snappy while staged world subsystems are still loading
        return;
      }
      this.update(dt);
      this.scene.render();
    });
  }

  private async bootCitySubsystemsAsync(): Promise<void> {
    const yieldFrame = () => new Promise<void>((r) => setTimeout(r, 0));

    await yieldFrame();
    if (this.disposed) return;
    this.callbacks.onLoadProgress?.(0.42, 'Montando ruas e postes...');
    this.scene.blockMaterialDirtyMechanism = true;
    try {
      this.powerGrid3D = new PowerGrid3D(this.scene);
      this.powerGrid3D.setTimeOfDay(this.timeOfDay === 'night', this.timeOfDay === 'sunset');
    } finally {
      this.scene.blockMaterialDirtyMechanism = false;
    }

    await yieldFrame();
    if (this.disposed) return;
    this.callbacks.onLoadProgress?.(0.52, 'Montando lojas e delegacia...');
    this.scene.blockMaterialDirtyMechanism = true;
    try {
    this.cityInteriors3D = new CityInteriors3D(this.scene);
      this.cityInteriors3D.setGameHour(Math.floor(this.gameHourFloat));
    } finally {
      this.scene.blockMaterialDirtyMechanism = false;
    }

    await yieldFrame();
    if (this.disposed) return;
    this.callbacks.onLoadProgress?.(0.62, 'Preparando veículos...');
    this.vehicles3D = new Vehicles3D(this.scene);
    this.vehicles3D.setWorldColliderQuery((bx, by, bz) =>
      this.world.getBlockColliders(bx, by, bz)
    );
    this.vehicles3D.setBoxColliderQuery((minX, minY, minZ, maxX, maxY, maxZ) => {
      const out = this.furnitureManager.getCollidersInBox(minX, minY, minZ, maxX, maxY, maxZ);
      const poleHits = this.powerGrid3D?.getPoleCollidersInBox(minX, minY, minZ, maxX, maxY, maxZ);
      if (poleHits && poleHits.length > 0) {
        for (const p of poleHits) out.push(p);
      }
      const shutters = this.cityInteriors3D?.getClosedShutterColliders();
      if (shutters && shutters.length > 0) {
        for (const s of shutters) {
          if (
            minX < s.maxX &&
            maxX > s.minX &&
            minY < s.maxY &&
            maxY > s.minY &&
            minZ < s.maxZ &&
            maxZ > s.minZ
          ) {
            out.push(s);
          }
        }
      }
      const tapes = this.crimeScene3D?.getTapeColliders();
      if (tapes && tapes.length > 0) {
        for (const t of tapes) {
          if (
            minX < t.maxX &&
            maxX > t.minX &&
            minY < t.maxY &&
            maxY > t.minY &&
            minZ < t.maxZ &&
            maxZ > t.minZ
          ) {
            out.push(t);
          }
        }
      }
      return out;
    });
    this.vehicles3D.setOnImpactCallback((intensity, kind) => {
      soundManager.playCarBump(intensity, kind);
    });
    this.vehicles3D.setTimeOfDay(this.timeOfDay === 'night', this.timeOfDay === 'sunset');

    await yieldFrame();
    if (this.disposed) return;
    this.callbacks.onLoadProgress?.(0.70, 'Colocando moradores e viaturas...');
    this.npcCity3D = new NpcCity3D(this.scene, this.playerSkinId);
    this.npcCity3D.setWorldBlockQuery((bx, by, bz) => {
      if (!this.world.inYBounds(by)) return 'empty';
      const id = this.world.getBlock(bx, by, bz);
      if (id === BlockId.AIR) return 'empty';
      const def = BLOCKS[id];
      if (!def) return 'empty';
      if (def.specialShape === 'window') return 'glass';
      if (def.specialShape === 'door') {
        const doorMeta = unpackMeta(this.world.getBlockMeta(bx, by, bz));
        return doorMeta.open ? 'empty' : 'opaque';
      }
      if (
        def.transparent ||
        def.alphaCutout ||
        def.specialShape === 'iron_bars' ||
        def.specialShape === 'ceiling_lamp' ||
        def.specialShape === 'wall_switch'
      ) {
        return id === BlockId.GLASS ? 'glass' : 'empty';
      }
      return def.solid ? 'opaque' : 'empty';
    });
    this.npcCity3D.setPoleQuery(() => this.powerGrid3D?.getPolePositions() ?? []);
    this.npcCity3D.setTimeOfDay(this.timeOfDay === 'night', this.timeOfDay === 'sunset');
    this.npcCity3D.setGameHour(Math.floor(this.gameHourFloat));
    this.npcCity3D.setPlayerStateQuery(() => {
      const px = Math.floor(this.pos.x);
      const pz = Math.floor(this.pos.z);
      let underRoof = false;
      for (let ry = Math.max(9, Math.floor(this.pos.y) + 2); ry <= 12; ry++) {
        if (!this.world.inYBounds(ry)) continue;
        const bid = this.world.getBlock(px, ry, pz);
        if (bid !== BlockId.AIR && BLOCKS[bid]?.solid && !BLOCKS[bid]?.transparent) {
          underRoof = true;
          break;
        }
      }
      const sprinting =
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        (this.controlMode === 'mobile' && this.virtualSprint) ||
        (!this.modalOpen && this.gpSprint);
      return {
        holdingContraband: isContrabandBlock(this.selectedBlock),
        holdingWeapon: isWeaponBlock(this.selectedBlock),
        sprinting,
        underRoof,
        shirtHex: this.playerClothingColors.shirt,
        pantsHex: this.playerClothingColors.pants,
        hairHex: this.playerClothingColors.hair,
        skinHex: this.playerClothingColors.skin,
      };
    });
    this.npcCity3D.setEventCallbacks({
      onToast: (msg) => this.callbacks.onToast?.(msg),
      onPoliceCallChange: (snap) => this.callbacks.onPoliceCallChange?.(snap),
      onPlayerEncounterChange: (enc) => this.callbacks.onPlayerEncounterChange?.(enc),
      onAdvanceGameDay: () => this.callbacks.onAdvanceGameDay?.(),
      onSetGameMinutes: (mins) => this.callbacks.onSetGameMinutes?.(mins),
      getGameMinutes: () => this.totalGameMinutes,
      onTriggerWantedBroadcast: (clothesDesc, streetName) => {
        this.crimeScene3D?.triggerWantedBroadcast(clothesDesc, streetName);
      },
      onTeleportPlayer: (x, y, z, yaw) => {
        this.clearSeatState();
        this.closeTvRemote();
        if (this.activeVehicle) this.exitCurrentCar();
        this.pos.set(x, y, z);
        this.vel.set(0, 0, 0);
        this.onGround = true;
        this.flyMode = false;
        this.callbacks.onFlyModeChange?.(false);
        if (yaw !== undefined) this.yaw = yaw;
        this.pitch = -0.02;
        this.persistPlayerNow();
      },
      onForceDialogOpen: (snap) => {
        this.activeNpcDialogId = snap.npcId;
        if (document.pointerLockElement === this.canvas) {
          document.exitPointerLock();
        }
        this.callbacks.onNpcDialogChange?.(snap);
      },
    });

    this.crimeScene3D = new CrimeScene3D(this.scene);
    this.crimeScene3D.setCallbacks({
      onToast: (msg) => this.callbacks.onToast?.(msg),
      getTimeLabel: () => {
        const mins = Math.floor(this.totalGameMinutes) % 1440;
        const hh = String(Math.floor(mins / 60)).padStart(2, '0');
        const mm = String(mins % 60).padStart(2, '0');
        return `${hh}:${mm}`;
      },
      onReportChange: (rep) => {
        this.furnitureManager.updateCrimeReport(rep);
        this.callbacks.onCrimeReportChange?.(rep);
      },
    });

    this.civilianTraffic3D = new CivilianTraffic3D(this.scene);
    this.civilianTraffic3D.setNightMode(this.timeOfDay === 'night' || this.timeOfDay === 'sunset');

    await yieldFrame();
    if (this.disposed) return;
    this.callbacks.onLoadProgress?.(0.74, 'Carregando móveis aos poucos...');
    await this.furnitureManager.loadAsync((ratio) => {
      if (this.disposed) return;
      const pct = 0.74 + ratio * 0.2;
      this.callbacks.onLoadProgress?.(
        Math.min(0.94, pct),
        ratio < 0.75 ? 'Carregando móveis...' : 'Organizando casas...'
      );
    });
    if (this.disposed) return;

    await yieldFrame();
    if (this.disposed) return;
    this.callbacks.onLoadProgress?.(0.96, 'Otimizando cenário para seu aparelho...');
    this.runStaticSceneOptimizationPass();
    this.refreshSunShadowMap();
    this.furnitureManager.updateDistanceCulling(
      this.pos.x,
      this.pos.z,
      this.graphicsSettings.furnitureCulling ? this.graphicsSettings.renderRadius * CHUNK_SIZE + 8 : null
    );
    await yieldFrame();
    if (this.disposed) return;

    // Pre-warm shaders & first GPU swap while LoadingScreen still covers the canvas to eliminate the entry freeze & flash
    this.callbacks.onLoadProgress?.(0.98, 'Aquecendo gráficos...');
    await yieldFrame();
    if (this.disposed) return;
    try {
      this.updateSkyAndSun(0.016, true);
      this.scene.render();
    } catch {
      // Non-fatal; render loop will retry cleanly
    }
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    if (this.disposed) return;
    this.readyForPlay = true;
    this.callbacks.onLoadProgress?.(1, 'Pronto!');
  }

  private runStaticSceneOptimizationPass(): void {
    const meshes = this.scene.meshes;
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      if (!m) continue;
      if (m.isWorldMatrixFrozen) {
        m.doNotSyncBoundingInfo = true;
      }
      const nm = m.name || '';
      if (
        nm.startsWith('pg-') ||
        nm.startsWith('street-') ||
        nm.startsWith('sky-') ||
        nm.startsWith('sun-') ||
        nm.startsWith('moon-') ||
        nm.startsWith('mkt-') ||
        nm.startsWith('bar-') ||
        nm.startsWith('ch-') ||
        nm.startsWith('stall-')
      ) {
        m.isPickable = false;
        if (m.isWorldMatrixFrozen) {
          m.doNotSyncBoundingInfo = true;
        }
      }
    }

    // Freeze static non-animated StandardMaterials to slash per-frame CPU overhead and micro-stutters
    const dynamicTokens = [
      'crack',
      'lamp_glow',
      'halo',
      'beacon',
      'wash',
      'glow',
      'fire',
      'water',
      'screen',
      'led',
      'flash',
      'tape',
      'sky',
      'sun',
      'moon',
      'pc',
      'tv',
      'giro',
      'bubble',
      'blood',
      'voxel-opaque',
      'voxel-cutout',
      'voxel-trans',
      'siren',
      'light',
      'lamp',
      'head',
      'brake',
      'blink',
      'signal',
      'traffic',
      'flame',
      'muzzle',
      'spark',
    ];
    const mats = this.scene.materials;
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat || !(mat instanceof StandardMaterial) || mat.isFrozen) continue;
      const lower = (mat.name || '').toLowerCase();
      let isDynamic = false;
      for (let t = 0; t < dynamicTokens.length; t++) {
        if (lower.includes(dynamicTokens[t])) {
          isDynamic = true;
          break;
        }
      }
      if (!isDynamic) {
        try {
          mat.freeze();
        } catch {
          // Ignore materials not yet ready to freeze
        }
      }
    }
    this.scene.cleanCachedTextureBuffer();
  }

  private createPanoramicSkyDome(): { mesh: Mesh; mat: ShaderMaterial } {
    Effect.ShadersStore['skyDomeVertexShader'] = `
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec3 vDir;
      void main(void) {
        vDir = normalize(position);
        gl_Position = worldViewProjection * vec4(position, 1.0);
      }
    `;

    Effect.ShadersStore['skyDomeFragmentShader'] = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
      #else
        precision mediump float;
      #endif
      varying vec3 vDir;
      uniform sampler2D texDay;
      uniform sampler2D texSunset;
      uniform sampler2D texNight;
      uniform float wDay;
      uniform float wSunset;
      uniform float wNight;
      uniform float cloudOffset;
      uniform float showClouds;
      uniform vec3 sunDir;
      uniform vec3 horizonFog;
      uniform vec3 sunGlowColor;

      void main(void) {
        vec3 d = normalize(vDir);
        float elev = clamp(d.y, 0.0, 1.0);
        // Equirectangular hemisphere mapping: bottom edge sits at horizon, top edge at zenith
        float v = clamp(asin(elev) / 1.5707963, 0.008, 0.992);
        float u = atan(d.x, d.z) / 6.2831853 + 0.5;
        float uDay = fract(u + cloudOffset * showClouds);
        float uSun = fract(u + cloudOffset * 0.75 * showClouds);
        float uNight = fract(u + cloudOffset * 0.12);

        vec3 colDay = texture2D(texDay, vec2(uDay, v)).rgb;
        vec3 colSunset = texture2D(texSunset, vec2(uSun, v)).rgb;
        vec3 colNight = texture2D(texNight, vec2(uNight, v)).rgb;

        vec3 skyCol = colDay * wDay + colSunset * wSunset + colNight * wNight;

        // Subtle atmospheric Mie scattering glow around the live moving sun!
        float sunDot = max(0.0, dot(d, normalize(sunDir)));
        float glowStrength = (wDay * 0.28 + wSunset * 0.55) * smoothstep(-0.08, 0.12, sunDir.y);
        skyCol += sunGlowColor * (pow(sunDot, 12.0) * 0.45 + pow(sunDot, 64.0) * 0.85) * glowStrength;

        // Smooth blend right at the horizon so distant fog & sky dome merge seamlessly!
        float horFade = 1.0 - smoothstep(-0.03, 0.15, d.y);
        skyCol = mix(skyCol, horizonFog, horFade * 0.82);

        // Below horizon stays softly tinted to match ground fog
        if (d.y < 0.0) {
          skyCol = mix(skyCol, horizonFog * 0.88, clamp(-d.y * 5.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(skyCol, 1.0);
      }
    `;

    const mkSkyTex = (url: string, name: string) => {
      const t = new Texture(url, this.scene, false, true, Texture.BILINEAR_SAMPLINGMODE);
      t.wrapU = Texture.WRAP_ADDRESSMODE;
      t.wrapV = Texture.CLAMP_ADDRESSMODE;
      t.name = name;
      return t;
    };

    const mat = new ShaderMaterial(
      'sky-dome-mat',
      this.scene,
      { vertex: 'skyDome', fragment: 'skyDome' },
      {
        attributes: ['position'],
        uniforms: [
          'worldViewProjection',
          'wDay',
          'wSunset',
          'wNight',
          'cloudOffset',
          'showClouds',
          'sunDir',
          'horizonFog',
          'sunGlowColor',
        ],
        samplers: ['texDay', 'texSunset', 'texNight'],
      }
    );
    mat.setTexture('texDay', mkSkyTex(skyDayUrl, 'sky_day_tex'));
    mat.setTexture('texSunset', mkSkyTex(skySunsetUrl, 'sky_sunset_tex'));
    mat.setTexture('texNight', mkSkyTex(skyNightUrl, 'sky_night_tex'));
    mat.setFloat('wDay', 1);
    mat.setFloat('wSunset', 0);
    mat.setFloat('wNight', 0);
    mat.setFloat('cloudOffset', 0);
    mat.setFloat('showClouds', 1);
    mat.setVector3('sunDir', new Vector3(0.5, 0.8, 0.3));
    mat.setColor3('horizonFog', new Color3(0.68, 0.84, 0.98));
    mat.setColor3('sunGlowColor', new Color3(1.0, 0.92, 0.72));
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;

    const mesh = MeshBuilder.CreateSphere(
      'sky-dome',
      { diameter: 380, segments: 24, sideOrientation: Mesh.BACKSIDE },
      this.scene
    );
    mesh.material = mat;
    mesh.infiniteDistance = true;
    mesh.isPickable = false;
    mesh.checkCollisions = false;
    mesh.applyFog = false;
    mesh.alphaIndex = -10;
    return { mesh, mat };
  }

  private createClouds(): void {
    // Photorealistic clouds are now seamlessly baked into the 360° panoramic AI sky dome;
    // keep this array empty to avoid flat blocky boxes clashing with the real sky and save draw calls!
    this.clouds = [];
  }

  private createHandBlockMesh(): Mesh {
    const box = MeshBuilder.CreateBox('held-block', { size: 0.28, updatable: true }, this.scene);
    box.material = this.opaqueMat;
    box.parent = this.camera;
    box.position.set(0.42, -0.34, 0.68);
    box.rotation.set(0.15, -0.55, 0.08);
    box.isPickable = false;
    box.renderingGroupId = 1;
    // Set vertex colors to neutral bright so hand block is always crisp
    const count = box.getTotalVertices();
    const colors = new Array(count * 4).fill(1);
    box.setVerticesData('color', colors);
    return box;
  }

  private updateHandBlockUVs(blockId: BlockIdType): void {
    const def = BLOCKS[blockId];
    const holdingGun = isWeaponBlock(blockId);
    this.syncWeaponViewmodelVisibility();
    if (!def || blockId === BlockId.AIR || this.heldFurnitureId !== null || holdingGun) {
      this.handMesh.setEnabled(false);
      return;
    }
    this.handMesh.setEnabled(this.started && !this.modalOpen);
    this.handMesh.material = def.alphaCutout
      ? this.cutoutMat
      : def.transparent &&
          def.specialShape !== 'door' &&
          def.specialShape !== 'window' &&
          def.specialShape !== 'iron_bars' &&
          def.specialShape !== 'roof_slope' &&
          def.specialShape !== 'roof_half_low' &&
          def.specialShape !== 'roof_half_high' &&
          def.specialShape !== 'roof_ridge_tile' &&
          def.specialShape !== 'roof_structure' &&
          def.specialShape !== 'roof_gentle'
        ? this.transparentMat
        : this.opaqueMat;

    if (def.specialShape === 'door') {
      this.handMesh.scaling.set(0.85, 1.45, 0.22);
    } else if (def.specialShape === 'window') {
      this.handMesh.scaling.set(0.95, 0.95, 0.25);
    } else if (def.specialShape === 'iron_bars') {
      this.handMesh.scaling.set(0.95, 0.95, 0.20);
    } else if (
      def.specialShape === 'roof_half_low' ||
      def.specialShape === 'roof_half_high' ||
      def.specialShape === 'roof_gentle' ||
      def.specialShape === 'roof_ridge_tile' ||
      def.specialShape === 'roof_structure'
    ) {
      this.handMesh.scaling.set(1.0, 0.45, 1.0);
    } else if (
      def.specialShape === 'roof_slope' ||
      def.specialShape === 'roof_gable_half' ||
      def.specialShape === 'wall_ramp_full' ||
      def.specialShape === 'wall_ramp_high'
    ) {
      this.handMesh.scaling.set(1.0, 0.72, 1.0);
    } else if (def.specialShape === 'wall_ramp_low') {
      this.handMesh.scaling.set(1.0, 0.45, 1.0);
    } else if (def.specialShape === 'ceiling_lamp') {
      this.handMesh.scaling.set(0.45, 0.52, 0.45);
    } else if (def.specialShape === 'wall_switch') {
      this.handMesh.scaling.set(0.50, 0.72, 0.14);
    } else if (def.specialShape === 'ceramic' || def.specialShape === 'asphalt') {
      this.handMesh.scaling.set(1.0, 0.18, 1.0);
    } else if (def.isTool && def.alphaCutout) {
      this.handMesh.scaling.set(0.95, 0.95, 0.12);
    } else if (def.sculptable && this.sculptShape !== BlockShape.FULL) {
      switch (this.sculptShape) {
        case BlockShape.SLAB_BOTTOM:
        case BlockShape.SLAB_TOP:
          this.handMesh.scaling.set(1, this.slabThin ? 0.26 : 0.52, 1);
          break;
        case BlockShape.WALL_CENTER:
        case BlockShape.WALL_EDGE:
          this.handMesh.scaling.set(1, 1, 0.28);
          break;
        case BlockShape.BONECA: {
          const w = NIB_SIZE_OPTIONS[this.nibSize]?.width ?? 0.5;
          this.handMesh.scaling.set(Math.max(0.24, w), 1, 0.28);
          break;
        }
        case BlockShape.PILLAR:
          if (this.slabThin) {
            this.handMesh.scaling.set(0.48, 0.28, 1);
          } else {
            this.handMesh.scaling.set(0.54, 1, 0.54);
          }
          break;
        case BlockShape.BEAM:
          this.handMesh.scaling.set(0.54, 0.45, 1);
          break;
        case BlockShape.THIN_RAMP:
          this.handMesh.scaling.set(1, 0.45, 1);
          break;
        case BlockShape.ROOF_TIMBER:
        case BlockShape.ROOF_RIDGE:
        case BlockShape.RAMP:
        case BlockShape.CORNER_RAMP:
        case BlockShape.STAIRS:
          this.handMesh.scaling.set(1, 0.78, 1);
          break;
        default:
          this.handMesh.scaling.set(1, 1, 1);
          break;
      }
    } else {
      this.handMesh.scaling.set(1, 1, 1);
    }

    // Babylon CreateBox face order: 0:+Z, 1:-Z, 2:+X, 3:-X, 4:+Y, 5:-Y
    const [sU0, sV0, sU1, sV1] = getTileUVBounds(def.faces.side);
    const [fU0, fV0, fU1, fV1] = getTileUVBounds(def.faces.front ?? def.faces.side);
    const [tU0, tV0, tU1, tV1] = getTileUVBounds(def.faces.top);
    const [bU0, bV0, bU1, bV1] = getTileUVBounds(def.faces.bottom);

    const uvs: number[] = [
      // 0: +Z (BL, BR, TR, TL)
      sU0, sV0, sU1, sV0, sU1, sV1, sU0, sV1,
      // 1: -Z (TR, TL, BL, BR)
      sU1, sV1, sU0, sV1, sU0, sV0, sU1, sV0,
      // 2: +X (TL, BL, BR, TR)
      sU0, sV1, sU0, sV0, sU1, sV0, sU1, sV1,
      // 3: -X (TL, BL, BR, TR) — angled toward player camera
      fU0, fV1, fU0, fV0, fU1, fV0, fU1, fV1,
      // 4: +Y (TL, BL, BR, TR)
      tU0, tV1, tU0, tV0, tU1, tV0, tU1, tV1,
      // 5: -Y (BR, TR, TL, BL)
      bU1, bV0, bU1, bV1, bU0, bV1, bU0, bV0,
    ];
    this.handMesh.updateVerticesData('uv', uvs);
  }

  public setSelectedBlock(blockId: BlockIdType, slotIndex?: number): void {
    this.selectedBlock = blockId;
    if (!isWeaponBlock(blockId)) {
      this.weaponAds = false;
      this.weaponReloadTimer = 0;
      this.weaponRobTarget = null;
    }
    if (typeof slotIndex === 'number') {
      this.activeSlot = slotIndex;
    }
    this.updateHandBlockUVs(blockId);
    this.emitWeaponState(true);
  }

  public setSculptShape(shape: BlockShapeType): void {
    this.sculptShape = shape;
    this.updateHandBlockUVs(this.selectedBlock);
  }

  public setSculptRotationMode(mode: 'auto' | BlockRotation): void {
    this.sculptRotationMode = mode;
  }

  public setSlabThin(thin: boolean): void {
    this.slabThin = thin;
    this.updateHandBlockUVs(this.selectedBlock);
  }

  public setSlabCenter(center: boolean): void {
    this.slabCenter = center;
    this.updateHandBlockUVs(this.selectedBlock);
  }

  public setNibSideMode(mode: 'auto' | NibSide): void {
    this.nibSideMode = mode;
  }

  public setNibSize(size: NibSizeIndex): void {
    this.nibSize = size;
    this.updateHandBlockUVs(this.selectedBlock);
  }

  public setAdjustMode(enabled: boolean): void {
    this.adjustMode = enabled;
  }

  public setFillSpaceMode(enabled: boolean): void {
    this.fillSpaceMode = enabled;
  }

  public alignFillPieces(): number {
    const count = this.world.alignAllFillPieces();
    if (count > 0) {
      this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
      this.furnitureManager.refreshAllIronGates();
      this.furnitureManager.refreshAllCurtains();
    }
    return count;
  }

  public setPaintColor(hex: string): void {
    this.paintColor = hex;
  }

  public setHeldFurniture(furnitureId: string | null): void {
    this.heldFurnitureId = furnitureId;
    if (furnitureId) {
      this.handMesh.setEnabled(false);
    } else {
      this.furnitureManager.hideGhost();
      this.updateHandBlockUVs(this.selectedBlock);
    }
  }

  public setFurnitureYaw(yaw: number): void {
    this.furnitureYaw = yaw;
  }

  public rotateHeldFurniture(deltaRad = Math.PI / 4): number {
    this.furnitureYaw = (this.furnitureYaw + deltaRad) % (Math.PI * 2);
    return this.furnitureYaw;
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.resetTouchHold();
      this.keys.clear();
      this.virtualFwd = 0;
      this.virtualStrafe = 0;
      this.virtualJump = false;
      this.virtualDescend = false;
      this.furnitureManager.hideGhost();
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
    }
    const holdingGun = isWeaponBlock(this.selectedBlock);
    this.handMesh.setEnabled(this.started && !open && !this.activeVehicle && this.heldFurnitureId === null && !holdingGun);
    this.syncWeaponViewmodelVisibility();
  }

  public enterGame(): void {
    this.started = true;
    this.modalOpen = false;
    const holdingGun = isWeaponBlock(this.selectedBlock);
    this.handMesh.setEnabled(!this.activeVehicle && this.heldFurnitureId === null && !holdingGun);
    this.syncWeaponViewmodelVisibility();
    if (this.controlMode === 'pc') {
      this.requestLock();
    }
  }

  public setControlMode(mode: ControlMode): void {
    this.controlMode = mode;
    if (mode === 'mobile' && document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
    this.keys.clear();
    this.virtualFwd = 0;
    this.virtualStrafe = 0;
    this.virtualJump = false;
    this.virtualDescend = false;
    this.resetTouchHold();
  }

  public setVirtualMove(fwd: number, strafe: number): void {
    this.virtualFwd = fwd;
    this.virtualStrafe = strafe;
  }

  public setVirtualJump(held: boolean): void {
    this.virtualJump = held;
  }

  public setVirtualDescend(held: boolean): void {
    this.virtualDescend = held;
  }

  public setPlayerClothingColors(colors: {
    shirt: string;
    pants: string;
    hair: string;
    skin: string;
  }): void {
    this.playerClothingColors = { ...colors };
  }

  public setPlayerSkin(
    skinId: string,
    colors: {
      shirt: string;
      pants: string;
      hair: string;
      skin: string;
    }
  ): void {
    this.playerSkinId = skinId;
    this.playerClothingColors = { ...colors };
    this.npcCity3D?.setExcludedPlayerSkinId(skinId);
  }

  public setVirtualSprint(sprinting: boolean): void {
    this.virtualSprint = sprinting;
  }

  public setGamepadInput(
    fwd: number,
    strafe: number,
    jump: boolean,
    descend: boolean,
    sprint: boolean,
    active: boolean
  ): void {
    this.gpFwd = fwd;
    this.gpStrafe = strafe;
    this.gpJump = jump;
    this.gpDescend = descend;
    this.gpSprint = sprint;
    this.gpActive = active;
  }

  public addLookDelta(yawDelta: number, pitchDelta: number): void {
    if (!this.started || this.modalOpen) return;
    if (yawDelta === 0 && pitchDelta === 0) return;
    const zoomScale = this.tvZoomLevel === 2 ? 0.45 : this.tvZoomLevel === 1 ? 0.68 : 1;
    this.yaw += yawDelta * zoomScale;
    this.pitch += pitchDelta * zoomScale;
    const maxPitch = 1.52;
    if (this.pitch > maxPitch) this.pitch = maxPitch;
    if (this.pitch < -maxPitch) this.pitch = -maxPitch;
  }

  public triggerBreak(): void {
    if (!this.started || this.modalOpen || this.activeVehicle || this.lastTarget.kind === 'none') return;
    this.swingSeq++;
    this.breakTarget(this.lastTarget);
  }

  public triggerPlace(): void {
    if (!this.started || this.modalOpen || this.activeVehicle || this.lastTarget.kind === 'none') return;
    this.swingSeq++;
    this.handleContextUseOrPlace(this.lastTarget, false);
  }

  public triggerPick(): void {
    if (!this.started || this.modalOpen) return;
    this.pickTargetedBlock();
  }

  public requestLock(): void {
    if (this.controlMode === 'pc' && document.pointerLockElement !== this.canvas) {
      this.canvas.requestPointerLock?.();
    }
  }

  public toggleFlyMode(): void {
    this.flyMode = !this.flyMode;
    this.vel.y = 0;
    this.callbacks.onFlyModeChange?.(this.flyMode);
    this.persistPlayerNow();
  }

  public setFlyMode(fly: boolean): void {
    this.flyMode = fly;
    this.vel.y = 0;
    this.callbacks.onFlyModeChange?.(this.flyMode);
    this.persistPlayerNow();
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    if (tod === 'day' && (this.gameHourFloat < 6.8 || this.gameHourFloat > 16.5)) {
      this.gameHourFloat = 10.5;
    } else if (tod === 'sunset' && (this.gameHourFloat < 16.2 || this.gameHourFloat > 19.2)) {
      this.gameHourFloat = 17.6;
    } else if (tod === 'night' && this.gameHourFloat >= 5.8 && this.gameHourFloat < 19.0) {
      this.gameHourFloat = 22.5;
    }
    this.lastSkyPeriod = tod;
    this.applyFogAndCameraDistance();
    this.updateSkyAndSun(0, true);
    this.furnitureManager?.setTimeOfDayLighting(tod);
    this.powerGrid3D?.setTimeOfDay(tod === 'night', tod === 'sunset');
    this.vehicles3D?.setTimeOfDay(tod === 'night', tod === 'sunset');
    this.npcCity3D?.setTimeOfDay(tod === 'night', tod === 'sunset');
    this.civilianTraffic3D?.setNightMode(tod === 'night' || tod === 'sunset');
    this.cityInteriors3D?.setGameHour(Math.floor(this.gameHourFloat));
    this.npcCity3D?.setGameHour(Math.floor(this.gameHourFloat));
    this.syncLampLights(false);
  }

  private applyFogAndCameraDistance(): void {
    const viewDist = this.graphicsSettings.renderRadius * CHUNK_SIZE;
    // Keep camera.maxZ roomy enough so the 380m panoramic sky dome & sun/moon never clip
    this.camera.maxZ = Math.max(240, viewDist + 140);
    if (this.graphicsSettings.fogEnabled) {
      this.scene.fogMode = Scene.FOGMODE_LINEAR;
      this.scene.fogStart = Math.max(24, Math.round(viewDist * 0.62));
      this.scene.fogEnd = Math.max(52, Math.round(viewDist * 1.15));
    } else {
      this.scene.fogMode = Scene.FOGMODE_NONE;
    }
  }

  public getGraphicsSettings(): GraphicsSettings {
    return { ...this.graphicsSettings };
  }

  public getChunkRuntimeStats(): ChunkRuntimeStats {
    const s = this.world.getChunkStats();
    return {
      fps: Math.max(1, Math.round(this.smoothedFps)),
      ...s,
    };
  }

  public applyGraphicsSettings(next: GraphicsSettings): void {
    const prev = this.graphicsSettings;
    const lampConfigChanged =
      prev.lampShadows !== next.lampShadows || prev.maxActiveLamps !== next.maxActiveLamps;
    this.graphicsSettings = { ...next };

    // 1. Hardware resolution scaling (inverse of scale multiplier)
    this.adaptiveScaleExtra = 0;
    this.adaptiveLowFpsSec = 0;
    const scaling = 1 / Math.max(0.5, Math.min(1, next.resolutionScale));
    this.engine.setHardwareScalingLevel(scaling);
    this.engine.resize();

    // 2. Dynamic chunk streaming & grass tuft settings
    this.world.setChunkSettings({
      renderRadius: next.renderRadius,
      maxGenPerFrame: next.maxGenPerFrame,
      maxMeshPerFrame: next.maxMeshPerFrame,
      chunkBuildBudgetMs: next.chunkBuildBudgetMs,
      grassTufts: next.grassTufts,
    });

    // 3. Camera far plane & distance fog tuned to chunk radius
    this.applyFogAndCameraDistance();

    // 4. Clouds visibility (controls panoramic sky dome cloud drift)
    this.skyDomeMat?.setFloat('showClouds', next.cloudsEnabled ? 1 : 0);

    // 5. Furniture distance culling
    this.furnitureManager?.updateDistanceCulling(
      this.pos.x,
      this.pos.z,
      next.furnitureCulling ? next.renderRadius * CHUNK_SIZE + 8 : null
    );
    this.furnitureCullThrottle = 0;

    // 6. Rebuild sun/lamp shadow maps if lighting config changed
    if (lampConfigChanged) {
      this.syncSunShadowGen();
      this.clearAllLampLights();
    }
    this.syncLampLights(lampConfigChanged);
  }

  private syncSunShadowGen(): void {
    const wantSunShadow = !this.isMobileGpu && !this.isWeakDevice && this.graphicsSettings.lampShadows;
    if (wantSunShadow && !this.sunShadowGen) {
      try {
        this.sunShadowGen = new ShadowGenerator(1024, this.dirLight);
        this.sunShadowGen.usePercentageCloserFiltering = false;
        this.sunShadowGen.usePoissonSampling = false;
        this.sunShadowGen.bias = 0.004;
        this.sunShadowGen.normalBias = 0.045;
        this.sunShadowGen.darkness = 0.34;
        const initSunSm = this.sunShadowGen.getShadowMap();
        if (initSunSm) {
          initSunSm.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
        }
        this.shadowCastersDirty = true;
      } catch {
        this.sunShadowGen = null;
      }
    } else if (!wantSunShadow && this.sunShadowGen) {
      this.sunShadowGen.dispose();
      this.sunShadowGen = null;
    }
  }

  private getLampLightIntensity(): number {
    if (this.timeOfDay === 'night') return 3.0;
    if (this.timeOfDay === 'sunset') return 2.1;
    return 1.35;
  }

  private getLampGlowMaterial(): StandardMaterial {
    if (!this.lampGlowMat) {
      this.lampGlowMat = new StandardMaterial('lamp_glow_shared_mat', this.scene);
      this.lampGlowMat.emissiveColor = new Color3(1.0, 0.95, 0.78);
      this.lampGlowMat.diffuseColor = new Color3(1.0, 0.97, 0.85);
      this.lampGlowMat.disableLighting = true;
    }
    return this.lampGlowMat;
  }

  private clearAllLampLights(): void {
    for (const entry of this.activeLampLights.values()) {
      entry.sg?.dispose();
      entry.light.dispose();
      entry.bulbGlow.dispose();
    }
    this.activeLampLights.clear();
  }

  private refreshLampShadowMap(entry: {
    light: PointLight;
    sg: ShadowGenerator | null;
    x: number;
    z: number;
    dirty: boolean;
  }): void {
    if (!entry.sg) {
      entry.dirty = false;
      return;
    }
    const sm = entry.sg.getShadowMap();
    if (!sm) return;
    sm.renderList = this.world.getShadowCasterMeshesNear(entry.x + 0.5, entry.z + 0.5, entry.light.range + 2);
    // Bake once in GPU VRAM; re-bake only when a door/wall near this lamp changes
    sm.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    sm.resetRefreshCounter();
    entry.dirty = false;
  }

  private syncLampLights(forceRebuildShadowList = false): void {
    const allLamps = this.world.getCeilingLampStates();
    const maxActive = this.graphicsSettings.maxActiveLamps;
    const shadowsEnabled = this.graphicsSettings.lampShadows;
    const shadowSize = this.isMobileGpu ? 256 : 512;
    const activeCandidates =
      maxActive <= 0
        ? []
        : allLamps
            .filter((l) => l.on)
            .map((l) => ({
              ...l,
              dist2:
                (l.x + 0.5 - this.pos.x) ** 2 +
                (l.mountY - 0.5 - this.pos.y) ** 2 +
                (l.z + 0.5 - this.pos.z) ** 2,
            }))
            .sort((a, b) => a.dist2 - b.dist2)
            .slice(0, maxActive);

    const wantedKeys = new Set(activeCandidates.map((l) => l.key));

    // Remove lights that turned off, broke, or moved out of active cap
    for (const [key, entry] of this.activeLampLights.entries()) {
      if (!wantedKeys.has(key)) {
        entry.sg?.dispose();
        entry.light.dispose();
        entry.bulbGlow.dispose();
        this.activeLampLights.delete(key);
      }
    }

    const intensity = this.getLampLightIntensity();
    const glowMat = activeCandidates.length > 0 ? this.getLampGlowMaterial() : null;

    for (const lamp of activeCandidates) {
      let entry = this.activeLampLights.get(lamp.key);
      const lightPos = new Vector3(lamp.x + 0.5, lamp.mountY - 0.36, lamp.z + 0.5);
      if (!entry) {
        const light = new PointLight(`lamp_pt_${lamp.key}`, lightPos, this.scene);
        light.diffuse = new Color3(1.0, 0.91, 0.72);
        light.specular = new Color3(0.32, 0.27, 0.18);
        light.range = this.isMobileGpu ? 14 : 16;
        light.intensity = intensity;
        light.shadowMinZ = 0.24;
        light.shadowMaxZ = light.range;

        let sg: ShadowGenerator | null = null;
        if (shadowsEnabled && !this.isMobileGpu) {
          try {
            sg = new ShadowGenerator(shadowSize, light);
            sg.usePoissonSampling = false;
            sg.usePercentageCloserFiltering = false;
            sg.useExponentialShadowMap = false;
            sg.useBlurExponentialShadowMap = false;
            sg.bias = 0.008;
            sg.normalBias = 0.04;
            sg.darkness = 0.0; // Solid walls & closed doors block 100% of light
          } catch {
            sg = null;
          }
        }

        const bulbGlow = MeshBuilder.CreateSphere(
          `lamp_glow_${lamp.key}`,
          { diameter: 0.22, segments: 8 },
          this.scene
        );
        bulbGlow.position.set(lamp.x + 0.5, lamp.mountY - 0.25, lamp.z + 0.5);
        bulbGlow.isPickable = false;
        bulbGlow.material = glowMat;

        entry = { light, sg, bulbGlow, x: lamp.x, z: lamp.z, dirty: true };
        this.refreshLampShadowMap(entry);
        this.activeLampLights.set(lamp.key, entry);
      } else {
        entry.light.position.copyFrom(lightPos);
        entry.light.intensity = intensity;
        entry.bulbGlow.position.set(lamp.x + 0.5, lamp.mountY - 0.25, lamp.z + 0.5);
        if (forceRebuildShadowList || entry.dirty) {
          this.refreshLampShadowMap(entry);
        }
      }
    }

    this.shadowCastersDirty = false;
  }

  public completeSwitchWiring(switchKey: string): void {
    const circuit = this.circuits.get(switchKey);
    if (!circuit) return;
    circuit.wired = true;
    circuit.on = true;
    saveElectricalCircuits(this.circuits);

    const [sx, sy, sz] = parseBlockKey(switchKey);
    if (this.world.getBlock(sx, sy, sz) === BlockId.WALL_SWITCH) {
      const sm = unpackMeta(this.world.getBlockMeta(sx, sy, sz));
      this.world.setBlockMetaAndUpdate(sx, sy, sz, packMeta(BlockShape.FULL, sm.rot, true, true));
    }

    const [lx, ly, lz] = parseBlockKey(circuit.lampKey);
    if (this.world.getBlock(lx, ly, lz) === BlockId.CEILING_LAMP) {
      this.world.setBlockMetaAndUpdate(lx, ly, lz, packMeta(BlockShape.FULL, 0, true, false));
    }

    this.syncLampLights(false);
    soundManager.playCircuitComplete();
    this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
    this.callbacks.onToast?.('Fiação concluída! Lâmpada acesa!');
  }

  private refreshSunShadowMap(): void {
    const sm = this.sunShadowGen?.getShadowMap();
    if (!sm) return;
    sm.renderList = this.world.getShadowCasterMeshesNear(this.pos.x, this.pos.z, 32);
    sm.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    sm.resetRefreshCounter();
    this.sunShadowPos.copyFrom(this.pos);
    this.lastSunShadowAngle = this.gameHourFloat;
  }

  private updateSkyAndSun(dt: number, forceShadowRefresh = false): void {
    if (this.started && !this.modalOpen && dt > 0) {
      this.gameHourFloat = (this.gameHourFloat + dt * (IN_GAME_MINUTES_PER_REAL_SECOND / 60)) % 24;
    }
    this.skyTime += dt;

    // Astronomical sun arc: 06:00 rises East (+X), 12:00 zenith overhead, 18:00 sets West (-X)
    const sunArc = ((this.gameHourFloat - 6.0) / 12.0) * Math.PI;
    const rawSunY = Math.sin(sunArc);
    const sunDir = new Vector3(Math.cos(sunArc) * 0.92, rawSunY, -0.34).normalize();
    const moonDir = sunDir.scale(-1);

    // Smooth crossfade weights for panoramic Day / Sunset / Night sky textures
    const sunElev = sunDir.y;
    const wDay = Math.max(0, Math.min(1, (sunElev - 0.06) / 0.34));
    const wNight = Math.max(0, Math.min(1, (-sunElev + 0.02) / 0.28));
    const wSunsetRaw = Math.max(0, Math.min(1, 1 - Math.abs(sunElev - 0.05) / 0.32));
    const wSum = Math.max(0.001, wDay + wSunsetRaw + wNight);
    const nd = wDay / wSum;
    const ns = wSunsetRaw / wSum;
    const nn = wNight / wSum;

    // Update sky dome shader uniforms
    if (this.skyDomeMat) {
      this.skyDomeMat.setFloat('wDay', nd);
      this.skyDomeMat.setFloat('wSunset', ns);
      this.skyDomeMat.setFloat('wNight', nn);
      this.skyDomeMat.setFloat('cloudOffset', this.skyTime * 0.0022);
      this.skyDomeMat.setVector3('sunDir', sunDir);
    }

    // Place moving glowing Sun disc + corona + Moon disc right in front of the sky dome
    const camPos = this.camera.position;
    const celDist = 165;
    const sunVisible = sunDir.y > -0.14;
    this.sunDisc.setEnabled(sunVisible);
    this.sunHalo.setEnabled(sunVisible);
    if (sunVisible) {
      this.sunDisc.position.set(
        camPos.x + sunDir.x * celDist,
        camPos.y + sunDir.y * celDist,
        camPos.z + sunDir.z * celDist
      );
      this.sunDisc.lookAt(camPos);
      this.sunHalo.position.copyFrom(this.sunDisc.position);
      this.sunHalo.lookAt(camPos);
      const sunMat = this.sunDisc.material as StandardMaterial;
      const haloMat = this.sunHalo.material as StandardMaterial;
      const warmMix = ns;
      sunMat.emissiveColor.set(1.0, 0.96 - warmMix * 0.34, 0.86 - warmMix * 0.56);
      haloMat.alpha = Math.max(0, Math.min(1, (sunDir.y + 0.12) / 0.3)) * (0.72 + warmMix * 0.25);
    }

    const moonVisible = moonDir.y > -0.05;
    this.moonDisc.setEnabled(moonVisible);
    if (moonVisible) {
      this.moonDisc.position.set(
        camPos.x + moonDir.x * celDist,
        camPos.y + moonDir.y * celDist,
        camPos.z + moonDir.z * celDist
      );
      this.moonDisc.lookAt(camPos);
    }

    // Dynamically blend sky fog, hemisphere fill, sun/moon key light, and exposure
    const skyR = 0.54 * nd + 0.86 * ns + 0.03 * nn;
    const skyG = 0.78 * nd + 0.50 * ns + 0.05 * nn;
    const skyB = 0.98 * nd + 0.34 * ns + 0.12 * nn;
    this.scene.clearColor.set(skyR, skyG, skyB, 1);
    this.scene.fogColor.set(
      0.68 * nd + 0.86 * ns + 0.042 * nn,
      0.84 * nd + 0.52 * ns + 0.064 * nn,
      0.98 * nd + 0.38 * ns + 0.135 * nn
    );
    if (this.skyDomeMat) {
      this.skyDomeMat.setColor3('horizonFog', this.scene.fogColor);
      this.skyDomeMat.setColor3(
        'sunGlowColor',
        new Color3(1.0, 0.92 * nd + 0.58 * ns + 0.4 * nn, 0.72 * nd + 0.28 * ns + 0.4 * nn)
      );
    }

    this.hemiLight.diffuse.set(
      0.76 * nd + 0.68 * ns + 0.20 * nn,
      0.88 * nd + 0.56 * ns + 0.28 * nn,
      1.0 * nd + 0.74 * ns + 0.48 * nn
    );
    this.hemiLight.groundColor.set(
      0.42 * nd + 0.36 * ns + 0.05 * nn,
      0.44 * nd + 0.24 * ns + 0.07 * nn,
      0.36 * nd + 0.20 * ns + 0.12 * nn
    );
    this.hemiLight.intensity = 0.68 * nd + 0.48 * ns + 0.22 * nn;

    // Select active key light (sun during day/golden hour, moon at night) and prevent grazing zero-elevation light
    const useSun = sunDir.y >= -0.02;
    const activeDir = useSun
      ? new Vector3(sunDir.x, Math.max(0.24, sunDir.y), sunDir.z).normalize()
      : new Vector3(moonDir.x, Math.max(0.32, moonDir.y), moonDir.z).normalize();

    this.dirLight.diffuse.set(
      1.0 * nd + 1.0 * ns + 0.52 * nn,
      0.95 * nd + 0.62 * ns + 0.66 * nn,
      0.84 * nd + 0.28 * ns + 0.96 * nn
    );
    this.dirLight.intensity = 1.42 * nd + 1.24 * ns + 0.44 * nn;
    if (this.sunShadowGen) {
      this.sunShadowGen.darkness = 0.32 * nd + 0.42 * ns + 0.48 * nn;
    }

    // Snap directional shadow camera center to 2m grid so shadows stay razor-stable with zero shimmer
    const snapX = Math.round(this.pos.x / 2) * 2;
    const snapZ = Math.round(this.pos.z / 2) * 2;
    this.dirLight.position.set(snapX + activeDir.x * 68, 6 + activeDir.y * 68, snapZ + activeDir.z * 68);
    this.dirLight.direction.set(-activeDir.x, -activeDir.y, -activeDir.z);

    const em = 0.035 * nd + 0.02 * ns + 0.008 * nn;
    const emB = 0.042 * nd + 0.026 * ns + 0.016 * nn;
    this.opaqueMat.emissiveColor.set(em, em * 1.04, emB);
    this.cutoutMat.emissiveColor.set(em, em * 1.04, emB);
    this.transparentMat.emissiveColor.set(em * 0.9, em, emB * 0.95);

    if (!this.isMobileGpu) {
      this.scene.imageProcessingConfiguration.exposure = 1.02 * nd + 1.06 * ns + 1.18 * nn;
      this.scene.imageProcessingConfiguration.contrast = 1.08 * nd + 1.12 * ns + 1.14 * nn;
    }

    if (this.grassMat) {
      this.grassMat.setColor3('hemiDiffuse', this.hemiLight.diffuse.scale(this.hemiLight.intensity));
      this.grassMat.setColor3('hemiGround', this.hemiLight.groundColor.scale(this.hemiLight.intensity));
      this.grassMat.setColor3('dirDiffuse', this.dirLight.diffuse.scale(this.dirLight.intensity));
      this.grassMat.setColor3('fogColor', this.scene.fogColor);
    }

    // Sync streetlamps, vehicle headlights, interior lamps & NPCs automatically when twilight crosses
    const livePeriod: TimeOfDay = nn > 0.55 ? 'night' : ns > 0.36 ? 'sunset' : 'day';
    if (livePeriod !== this.lastSkyPeriod) {
      this.lastSkyPeriod = livePeriod;
      this.timeOfDay = livePeriod;
      this.furnitureManager?.setTimeOfDayLighting(livePeriod);
      this.powerGrid3D?.setTimeOfDay(livePeriod === 'night', livePeriod === 'sunset');
      this.vehicles3D?.setTimeOfDay(livePeriod === 'night', livePeriod === 'sunset');
      this.npcCity3D?.setTimeOfDay(livePeriod === 'night', livePeriod === 'sunset');
      this.civilianTraffic3D?.setNightMode(livePeriod === 'night' || livePeriod === 'sunset');
      this.syncLampLights(false);
    }

    // Smart zero-lag shadow map refresh (re-bakes ONLY when sun moved, player walked >= 8m, or blocks changed)
    if (this.sunShadowGen) {
      this.sunShadowThrottle += dt;
      const movedDist = Math.hypot(this.pos.x - this.sunShadowPos.x, this.pos.z - this.sunShadowPos.z);
      const hourMoved = Math.abs(this.gameHourFloat - this.lastSunShadowAngle);
      if (
        forceShadowRefresh ||
        this.shadowCastersDirty ||
        movedDist >= 8.0 ||
        (hourMoved >= 0.04 && this.sunShadowThrottle >= 1.6)
      ) {
        this.sunShadowThrottle = 0;
        this.refreshSunShadowMap();
      }
    }
  }

  private persistPlayerNow(): void {
    this.world.updatePlayerSaveState({
      x: this.pos.x,
      y: this.pos.y,
      z: this.pos.z,
      yaw: this.yaw,
      pitch: this.pitch,
      flyMode: this.flyMode,
    });
  }

  public resetWorld(): void {
    this.activeVehicle = null;
    this.lastNearbyVehicleKey = '';
    this.vehicles3D?.resetAll();
    this.callbacks.onVehicleHudChange?.(null);
    this.callbacks.onNearbyVehicleChange?.(null);
    this.clearSeatState();
    this.closeTvRemote();
    this.clearActiveTnts();
    this.clearAllLampLights();
    this.circuits.clear();
    clearElectricalCircuits();
    this.world.resetWorld();
    this.furnitureManager.resetToDefaults();
    this.pos.set(TOWN_SPAWN.x, TOWN_SPAWN.y, TOWN_SPAWN.z);
    this.vel.set(0, 0, 0);
    this.yaw = TOWN_SPAWN.yaw;
    this.pitch = TOWN_SPAWN.pitch;
    this.flyMode = false;
    this.callbacks.onFlyModeChange?.(false);
    this.resetTouchHold();
    this.clearHistory();
    this.callbacks.onModifiedCountChange?.(0);
    this.callbacks.onPositionChange?.(Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z));
  }

  private hasPendingUndoStroke(): boolean {
    if (!this.activeUndoStroke) return false;
    return this.activeUndoStroke.beforeVoxels.size > 0 || this.activeUndoStroke.afterFurniture !== undefined;
  }

  private notifyHistoryChange(): void {
    this.callbacks.onHistoryChange?.(
      this.undoStack.length > 0 || this.hasPendingUndoStroke(),
      this.redoStack.length > 0
    );
  }

  private clearHistory(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.activeUndoStroke = null;
    this.strokeGrouped = false;
    this.notifyHistoryChange();
  }

  private beginUndoAction(grouped = false): void {
    if (grouped && this.strokeGrouped && this.activeUndoStroke) {
      return;
    }
    if (this.activeUndoStroke) {
      this.commitUndoStroke();
    }
    this.activeUndoStroke = { beforeVoxels: new Map() };
    this.strokeGrouped = grouped;
  }

  private captureVoxelBefore(wx: number, wy: number, wz: number): void {
    if (!this.activeUndoStroke) return;
    const key = `${wx},${wy},${wz}`;
    if (!this.activeUndoStroke.beforeVoxels.has(key)) {
      this.activeUndoStroke.beforeVoxels.set(key, this.world.captureVoxel(wx, wy, wz));
    }
  }

  private captureFurnitureBefore(): void {
    if (!this.activeUndoStroke) return;
    if (this.activeUndoStroke.beforeFurniture === undefined) {
      this.activeUndoStroke.beforeFurniture = this.furnitureManager.exportSaveData();
    }
  }

  private captureFurnitureAfter(): void {
    if (!this.activeUndoStroke) return;
    this.activeUndoStroke.afterFurniture = this.furnitureManager.exportSaveData();
  }

  private finishUndoAction(): void {
    if (this.strokeGrouped) {
      if (this.hasPendingUndoStroke()) {
        this.notifyHistoryChange();
      }
      return;
    }
    this.commitUndoStroke();
  }

  private commitUndoStroke(): void {
    const stroke = this.activeUndoStroke;
    this.activeUndoStroke = null;
    this.strokeGrouped = false;
    if (!stroke) return;

    const beforeVoxels: VoxelSnapshot[] = [];
    const afterVoxels: VoxelSnapshot[] = [];
    for (const before of stroke.beforeVoxels.values()) {
      beforeVoxels.push(before);
      afterVoxels.push(this.world.captureVoxel(before.wx, before.wy, before.wz));
    }
    const hasFurnitureChange =
      stroke.beforeFurniture !== undefined && stroke.afterFurniture !== undefined;

    if (beforeVoxels.length === 0 && !hasFurnitureChange) {
      this.notifyHistoryChange();
      return;
    }

    const entry: HistoryEntry = {
      beforeVoxels,
      afterVoxels,
      ...(hasFurnitureChange
        ? { beforeFurniture: stroke.beforeFurniture, afterFurniture: stroke.afterFurniture }
        : {}),
    };
    this.undoStack.push(entry);
    if (this.undoStack.length > MAX_UNDO_HISTORY) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.notifyHistoryChange();
    if (!this.isApplyingRemote) {
      this.callbacks.onWorldDelta?.(afterVoxels, hasFurnitureChange ? stroke.afterFurniture : undefined);
    }
  }

  public undo(): boolean {
    if (this.activeUndoStroke) {
      this.commitUndoStroke();
    }
    const entry = this.undoStack.pop();
    if (!entry) return false;

    if (entry.beforeVoxels.length > 0) {
      this.world.applyVoxelSnapshots(entry.beforeVoxels);
    }
    if (entry.beforeFurniture) {
      this.furnitureManager.importSaveData(entry.beforeFurniture);
    }
    this.redoStack.push(entry);
    this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
    soundManager.playClick();
    this.notifyHistoryChange();
    if (!this.isApplyingRemote) {
      this.callbacks.onWorldDelta?.(entry.beforeVoxels, entry.beforeFurniture);
    }
    const count = entry.beforeVoxels.length;
    this.callbacks.onToast?.(count > 1 ? `Desfeito (${count} blocos)` : 'Desfeito');
    return true;
  }

  public redo(): boolean {
    const entry = this.redoStack.pop();
    if (!entry) return false;

    if (entry.afterVoxels.length > 0) {
      this.world.applyVoxelSnapshots(entry.afterVoxels);
    }
    if (entry.afterFurniture) {
      this.furnitureManager.importSaveData(entry.afterFurniture);
    }
    this.undoStack.push(entry);
    this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
    soundManager.playClick();
    this.notifyHistoryChange();
    if (!this.isApplyingRemote) {
      this.callbacks.onWorldDelta?.(entry.afterVoxels, entry.afterFurniture);
    }
    const count = entry.afterVoxels.length;
    this.callbacks.onToast?.(count > 1 ? `Refeito (${count} blocos)` : 'Refeito');
    return true;
  }

  public getPlayerSyncState(): LocalPlayerMotion {
    return {
      x: this.pos.x,
      y: this.pos.y,
      z: this.pos.z,
      yaw: this.yaw,
      pitch: this.pitch,
      flying: this.flyMode,
      heldBlockId: this.selectedBlock,
      swingSeq: this.swingSeq,
    };
  }

  public getCurrentTimeOfDay(): TimeOfDay {
    return this.timeOfDay;
  }

  public setRemotePlayersTarget(players: RemotePlayerState[]): void {
    this.remotePlayersTarget = players;
  }

  public clearRemotePlayers(): void {
    this.remotePlayersTarget = [];
    this.remotePlayersManager.clear();
    this.vehicles3D?.clearRemoteSeats(this.vehicleSelfId);
    if (this.activeVehicle && this.vehicles3D) {
      this.callbacks.onVehicleHudChange?.(
        this.vehicles3D.getHudInfo(this.activeVehicle.carId, this.activeVehicle.seat)
      );
    }
  }

  public setSpeakingPlayers(ids: Set<string>): void {
    this.remotePlayersManager.setSpeakingPlayers(ids);
  }

  public getPlayerPose(): { x: number; y: number; z: number; yaw: number } {
    return {
      x: this.pos.x,
      y: this.pos.y,
      z: this.pos.z,
      yaw: this.yaw,
    };
  }

  public requestFurniturePreviews(): void {
    this.furnitureManager?.startPreviewCapture();
  }

  public applyRemoteWorldDelta(voxels: VoxelSnapshot[], furniture?: FurnitureSaveData): void {
    this.isApplyingRemote = true;
    try {
      if (Array.isArray(voxels) && voxels.length > 0) {
        this.world.applyVoxelSnapshots(voxels);
      }
      if (furniture && typeof furniture === 'object') {
        this.furnitureManager.importSaveData(furniture);
      }
      this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
    } finally {
      this.isApplyingRemote = false;
    }
  }

  public setVehicleSelfPlayerId(id: string): void {
    const nextId = id || 'local';
    if (nextId !== this.vehicleSelfId) {
      this.vehicles3D?.rebindOccupantId(this.vehicleSelfId, nextId);
      this.vehicleSelfId = nextId;
    }
  }

  public removePlayerFromVehicles(playerId: string): void {
    if (!this.vehicles3D) return;
    const affected = this.vehicles3D.removePlayerFromAllCars(playerId);
    if (this.activeVehicle && affected.includes(this.activeVehicle.carId)) {
      this.callbacks.onVehicleHudChange?.(
        this.vehicles3D.getHudInfo(this.activeVehicle.carId, this.activeVehicle.seat)
      );
    }
    this.lastNearbyVehicleKey = '';
    this.vehicleNearbyThrottle = 0.2;
  }

  public applyRemoteVehicleState(state: VehicleNetState): void {
    if (!this.vehicles3D) return;
    this.vehicles3D.applyRemoteState(state, this.vehicleSelfId, this.activeVehicle);
    if (this.activeVehicle && this.activeVehicle.carId === state.id) {
      const hud = this.vehicles3D.getHudInfo(this.activeVehicle.carId, this.activeVehicle.seat);
      this.callbacks.onVehicleHudChange?.(hud);
    }
    this.lastNearbyVehicleKey = '';
    this.vehicleNearbyThrottle = 0.2;
  }

  public enterNearestCar(): boolean {
    if (this.npcCity3D?.isPlayerJailed()) {
      this.callbacks.onToast?.('Você está preso na cela e não pode entrar em veículos!');
      return false;
    }
    if (this.activeVehicle || !this.vehicles3D) return false;
    const nearby = this.vehicles3D.findNearestCar(this.pos.x, this.pos.y, this.pos.z);
    if (!nearby || nearby.freeSeat === null) {
      this.callbacks.onToast?.('Nenhum carro com lugar disponível por perto');
      return false;
    }
    this.clearSeatState();
    this.closeTvRemote();
    const occupantId = this.vehicleSelfId || 'local';
    const seat = this.vehicles3D.enterCar(nearby.carId, occupantId, 0);
    if (seat === null) {
      this.callbacks.onToast?.('Esse carro já está lotado (3/3)');
      return false;
    }
    this.activeVehicle = { carId: nearby.carId, seat };
    this.yaw = this.vehicles3D.getCarYaw(nearby.carId);
    this.pitch = -0.05;
    this.vel.set(0, 0, 0);
    this.flyMode = false;
    this.callbacks.onFlyModeChange?.(false);
    this.handMesh.setEnabled(false);
    this.targetBox.setEnabled(false);
    this.crackBox.setEnabled(false);
    this.lastTarget = { kind: 'none' };
    if (this.lastTargetName !== null) {
      this.lastTargetName = null;
      this.callbacks.onTargetChange?.(null);
    }
    this.furnitureManager.hideGhost();
    this.lastNearbyVehicleKey = '';
    this.callbacks.onNearbyVehicleChange?.(null);
    this.callbacks.onVehicleHudChange?.(this.vehicles3D.getHudInfo(nearby.carId, seat));
    const net = this.vehicles3D.getVehicleNetState(nearby.carId);
    if (net) this.callbacks.onVehicleStateEmit?.(net);
    soundManager.playSelect();
    this.callbacks.onToast?.(
      seat === 0
        ? `Dirigindo ${nearby.carName} (WASD/Analógico · Espaço freia · C troca banco)`
        : `No ${nearby.carName} (${seat === 1 ? 'Passageiro Frente' : 'Banco de Trás'})`
    );
    return true;
  }

  public cycleCarSeat(): void {
    if (!this.activeVehicle || !this.vehicles3D) return;
    const occupantId = this.vehicleSelfId || 'local';
    const nextSeat = this.vehicles3D.cycleSeat(this.activeVehicle.carId, occupantId);
    if (nextSeat === null || nextSeat === this.activeVehicle.seat) {
      this.callbacks.onToast?.('Todos os outros bancos estão ocupados');
      return;
    }
    this.activeVehicle = { carId: this.activeVehicle.carId, seat: nextSeat };
    this.callbacks.onVehicleHudChange?.(this.vehicles3D.getHudInfo(this.activeVehicle.carId, nextSeat));
    const net = this.vehicles3D.getVehicleNetState(this.activeVehicle.carId);
    if (net) this.callbacks.onVehicleStateEmit?.(net);
    soundManager.playSelect();
  }

  public exitCurrentCar(): void {
    if (!this.activeVehicle) return;
    const { carId, seat } = this.activeVehicle;
    const occupantId = this.vehicleSelfId || 'local';
    this.vehicles3D?.forceLeaveCar(carId, seat, occupantId);
    this.activeVehicle = null;
    this.keys.delete('Space');

    // Pick a collision-free side next to the car door
    const exitPos = this.vehicles3D?.getCarExitPosition(carId, seat) ?? null;
    if (exitPos) {
      const altSeat: VehicleSeatIndex = seat === 1 ? 0 : 1;
      const altPos = this.vehicles3D?.getCarExitPosition(carId, altSeat) ?? null;
      const trySafe = (p: Vector3): boolean => {
        const bx = Math.floor(p.x);
        const bz = Math.floor(p.z);
        for (const by of [Math.floor(p.y + 0.15), Math.floor(p.y + 0.85), Math.floor(p.y + 1.45)]) {
          const boxes = this.world.getBlockColliders(bx, by, bz);
          if (!boxes) continue;
          for (const b of boxes) {
            if (b.maxY <= p.y + 0.42) continue;
            if (p.x >= b.minX - 0.22 && p.x <= b.maxX + 0.22 && p.z >= b.minZ - 0.22 && p.z <= b.maxZ + 0.22) {
              return false;
            }
          }
        }
        const furnBoxes = this.furnitureManager.getCollidersInBox(
          p.x - 0.22,
          p.y + 0.42,
          p.z - 0.22,
          p.x + 0.22,
          p.y + 1.65,
          p.z + 0.22
        );
        if (furnBoxes.length > 0) return false;
        return true;
      };
      if (trySafe(exitPos)) {
        this.pos.copyFrom(exitPos);
      } else if (altPos && trySafe(altPos)) {
        this.pos.copyFrom(altPos);
      } else {
        this.pos.set(exitPos.x, exitPos.y + 1.9, exitPos.z);
      }
    }
    this.vel.set(0, 0, 0);
    this.onGround = true;
    this.camera.fov = BASE_FOV;
    this.handMesh.setEnabled(this.started && !this.modalOpen && this.heldFurnitureId === null);
    this.lastNearbyVehicleKey = '';
    this.vehicleNearbyThrottle = 0.2;
    this.callbacks.onVehicleHudChange?.(null);
    const net = this.vehicles3D?.getVehicleNetState(carId);
    if (net) this.callbacks.onVehicleStateEmit?.(net);
    soundManager.playSelect();
  }

  public saveWorld(): void {
    this.world.saveToStorage();
  }

  public capturePreviewScreenshot(maxWidth = 960): string {
    try {
      this.scene.render();
      const srcW = this.canvas.width;
      const srcH = this.canvas.height;
      if (srcW <= 0 || srcH <= 0) return '';
      const scale = srcW > maxWidth ? maxWidth / srcW : 1;
      const outW = Math.max(1, Math.round(srcW * scale));
      const outH = Math.max(1, Math.round(srcH * scale));
      const off = document.createElement('canvas');
      off.width = outW;
      off.height = outH;
      const ctx = off.getContext('2d');
      if (!ctx) return '';
      ctx.drawImage(this.canvas, 0, 0, outW, outH);
      return off.toDataURL('image/jpeg', 0.82);
    } catch {
      return '';
    }
  }

  public exportMapBackupSnapshot(): {
    world: WorldSaveData;
    furniture: FurnitureSaveData;
    modifiedCount: number;
    furnitureCount: number;
    playerPos: { x: number; y: number; z: number };
    previewImage: string;
  } {
    this.persistPlayerNow();
    const previewImage = this.capturePreviewScreenshot(960);
    return {
      world: this.world.exportSaveData(),
      furniture: this.furnitureManager.exportSaveData(),
      modifiedCount: this.world.modifiedCount,
      furnitureCount: this.furnitureManager.getPlacedCount(),
      playerPos: { x: this.pos.x, y: this.pos.y, z: this.pos.z },
      previewImage,
    };
  }

  public importMapBackupSnapshot(worldData: WorldSaveData, furnitureData: FurnitureSaveData): void {
    this.activeVehicle = null;
    this.lastNearbyVehicleKey = '';
    this.vehicles3D?.resetAll();
    this.callbacks.onVehicleHudChange?.(null);
    this.callbacks.onNearbyVehicleChange?.(null);
    this.clearSeatState();
    this.closeTvRemote();
    this.clearActiveTnts();
    this.world.importSaveData(worldData);
    this.furnitureManager.importSaveData(furnitureData);
    const sp = this.world.savedPlayer;
    if (sp) {
      this.pos.set(sp.x, sp.y, sp.z);
      this.yaw = sp.yaw;
      this.pitch = sp.pitch;
      this.flyMode = sp.flyMode;
    } else {
      this.pos.set(TOWN_SPAWN.x, TOWN_SPAWN.y, TOWN_SPAWN.z);
      this.yaw = TOWN_SPAWN.yaw;
      this.pitch = TOWN_SPAWN.pitch;
      this.flyMode = false;
    }
    this.vel.set(0, 0, 0);
    this.camera.position.set(this.pos.x, this.pos.y + 1.62, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.callbacks.onFlyModeChange?.(this.flyMode);
    this.resetTouchHold();
    this.clearHistory();
    this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
    this.callbacks.onPositionChange?.(Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z));
  }

  private handlePointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    if (!this.pointerLocked) {
      this.keys.clear();
    }
    this.callbacks.onPointerLockChange?.(this.pointerLocked);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.modalOpen) return;

    this.keys.add(e.code);

    if (!this.started) return;

    // Hotbar 1-9
    if (e.code >= 'Digit1' && e.code <= 'Digit9') {
      const slot = parseInt(e.code.replace('Digit', ''), 10) - 1;
      soundManager.playSelect();
      this.callbacks.onHotbarSlotChange?.(slot);
    }

    if (e.code === 'KeyV' && !this.activeVehicle) {
      this.toggleFlyMode();
    }

    if (e.code === 'KeyZ' && (this.activeTvUid || this.seated || this.tvZoomLevel > 0)) {
      this.cycleTvZoom();
    }

    // Vehicle hotkeys: E/F to enter/exit, C to cycle seat while inside car
    if (this.activeVehicle) {
      if (e.code === 'KeyE' || e.code === 'KeyF') {
        this.exitCurrentCar();
        return;
      }
      if (e.code === 'KeyC') {
        this.cycleCarSeat();
        return;
      }
      return;
    }

    // Trackpad-friendly break / interact-or-place / pick keys
    if (this.pointerLocked || this.controlMode === 'mobile') {
      if (e.code === 'KeyF') {
        const nearCar = this.vehicles3D?.findNearestCar(this.pos.x, this.pos.y, this.pos.z) ?? null;
        if (nearCar && nearCar.freeSeat !== null) {
          this.enterNearestCar();
          return;
        }
        if (this.lastTarget.kind !== 'none') {
          this.handleContextUseOrPlace(this.lastTarget, e.shiftKey);
        }
      } else if (e.code === 'KeyE') {
        if (isWeaponBlock(this.selectedBlock) && this.weaponRobTarget) {
          this.robAimedNpc();
          return;
        }
        const nearCar = this.vehicles3D?.findNearestCar(this.pos.x, this.pos.y, this.pos.z) ?? null;
        const targetingInteractiveFurniture = this.lastTarget.kind === 'furniture';
        const targetingDoor =
          this.lastTarget.kind === 'voxel' &&
          BLOCKS[this.lastTarget.voxel.blockId]?.interactive === 'door';
        if (nearCar && nearCar.freeSeat !== null && !targetingInteractiveFurniture && !targetingDoor) {
          this.enterNearestCar();
          return;
        }
        const nearNpc = this.npcCity3D?.findNearestInteractable(this.pos.x, this.pos.y, this.pos.z) ?? null;
        if (nearNpc && !targetingInteractiveFurniture && !targetingDoor) {
          this.interactNearestNpc();
          return;
        }
        if (this.lastTarget.kind !== 'none') {
          this.handleContextUseOrPlace(this.lastTarget, e.shiftKey);
        }
      } else if (e.code === 'KeyR' && isWeaponBlock(this.selectedBlock)) {
        this.reloadWeapon();
      } else if (e.code === 'KeyX' && this.lastTarget.kind !== 'none') {
        this.breakTarget(this.lastTarget);
      } else if (e.code === 'KeyQ') {
        this.pickTargetedBlock();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.pointerLocked || this.modalOpen) return;
    const zoomScale = this.weaponAds ? 0.56 : this.tvZoomLevel === 2 ? 0.45 : this.tvZoomLevel === 1 ? 0.68 : 1;
    const sens = 0.0022 * zoomScale;
    this.yaw += e.movementX * sens;
    this.pitch -= e.movementY * sens;
    const maxPitch = 1.52;
    if (this.pitch > maxPitch) this.pitch = maxPitch;
    if (this.pitch < -maxPitch) this.pitch = -maxPitch;
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.modalOpen || this.controlMode === 'mobile') return;

    if (!this.pointerLocked) {
      if (this.started) {
        this.requestLock();
      }
      return;
    }

    if (this.activeVehicle) return;

    if (isWeaponBlock(this.selectedBlock) && this.heldFurnitureId === null) {
      if (e.button === 0) {
        this.fireWeapon();
        return;
      }
      if (e.button === 2) {
        this.setWeaponAds(true);
        return;
      }
    }

    if (e.button === 0 && this.lastTarget.kind !== 'none') {
      this.breakTarget(this.lastTarget);
    } else if (e.button === 2 && this.lastTarget.kind !== 'none') {
      const shiftHeld = e.shiftKey || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      this.handleContextUseOrPlace(this.lastTarget, shiftHeld);
    } else if (e.button === 1) {
      e.preventDefault();
      this.pickTargetedBlock();
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 2 && this.weaponAds) {
      this.setWeaponAds(false);
    }
  }

  private raycastCombined(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): CombinedTarget {
    const voxelHit = this.world.raycast(ox, oy, oz, dx, dy, dz, maxDist);
    const furnHit = this.furnitureManager.raycast(ox, oy, oz, dx, dy, dz, maxDist);
    if (furnHit && (!voxelHit.hit || furnHit.distance <= voxelHit.distance + 0.01)) {
      return { kind: 'furniture', furn: furnHit };
    }
    if (voxelHit.hit) {
      return { kind: 'voxel', voxel: voxelHit };
    }
    return { kind: 'none' };
  }

  private raycastFromScreen(clientX: number, clientY: number, maxDist = 7.5): CombinedTarget {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { kind: 'none' };
    }
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const view = this.scene.getViewMatrix();
    const proj = this.scene.getProjectionMatrix();
    const nearPt = Vector3.Unproject(new Vector3(sx, sy, 0), rect.width, rect.height, Matrix.Identity(), view, proj);
    const farPt = Vector3.Unproject(new Vector3(sx, sy, 1), rect.width, rect.height, Matrix.Identity(), view, proj);
    const dir = farPt.subtract(nearPt).normalize();
    return this.raycastCombined(nearPt.x, nearPt.y, nearPt.z, dir.x, dir.y, dir.z, maxDist);
  }

  private resetTouchHold(): void {
    this.commitUndoStroke();
    this.activeTouchId = null;
    this.isDraggingLook = false;
    this.holdBreakTimer = 0;
    this.holdDidBreak = false;
    this.chainBreakActive = false;
    this.chainBreakCooldown = 0;
    this.holdSoundStep = 0;
    this.lastCrackStage = -1;
    this.crackBox.setEnabled(false);
    this.callbacks.onBreakProgress?.(0, 0, 0);
  }

  private handleCanvasPointerDown(e: PointerEvent): void {
    if (!this.started || this.modalOpen || this.controlMode !== 'mobile') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    if (this.activeTouchId === null) {
      this.activeTouchId = e.pointerId;
      this.touchStartX = e.clientX;
      this.touchStartY = e.clientY;
      this.touchStartTime = performance.now();
      this.touchCurrX = e.clientX;
      this.touchCurrY = e.clientY;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      this.isDraggingLook = false;
      this.holdBreakTimer = 0;
      this.holdDidBreak = false;
      this.chainBreakActive = false;
      this.chainBreakCooldown = 0;
      this.holdSoundStep = 0;
      this.lastCrackStage = -1;
    }
  }

  private handleCanvasPointerMove(e: PointerEvent): void {
    if (!this.started || this.modalOpen || this.controlMode !== 'mobile') return;
    if (this.activeTouchId !== e.pointerId) return;

    this.touchCurrX = e.clientX;
    this.touchCurrY = e.clientY;

    if (!this.isDraggingLook && !this.chainBreakActive) {
      const moved = Math.hypot(e.clientX - this.touchStartX, e.clientY - this.touchStartY);
      if (moved > 8) {
        this.isDraggingLook = true;
        this.holdBreakTimer = 0;
        this.holdSoundStep = 0;
        this.lastCrackStage = -1;
        this.crackBox.setEnabled(false);
        this.callbacks.onBreakProgress?.(0, 0, 0);
      }
    }

    if (this.isDraggingLook || this.chainBreakActive) {
      const rawDx = e.clientX - this.lastLookX;
      const rawDy = e.clientY - this.lastLookY;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;

      const dx = Math.max(-80, Math.min(80, rawDx));
      const dy = Math.max(-80, Math.min(80, rawDy));

      const sens = 0.0036;
      this.yaw += dx * sens;
      this.pitch -= dy * sens;
      const maxPitch = 1.52;
      if (this.pitch > maxPitch) this.pitch = maxPitch;
      if (this.pitch < -maxPitch) this.pitch = -maxPitch;
    } else {
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
    }
  }

  private handleCanvasPointerUp(e: PointerEvent): void {
    if (this.activeTouchId !== e.pointerId) return;
    e.preventDefault();

    if (this.started && !this.modalOpen && this.controlMode === 'mobile') {
      const elapsedMs = performance.now() - this.touchStartTime;
      const movedPx = Math.hypot(e.clientX - this.touchStartX, e.clientY - this.touchStartY);
      const isCleanQuickTap =
        !this.isDraggingLook &&
        !this.holdDidBreak &&
        this.holdBreakTimer < 0.2 &&
        elapsedMs < 260 &&
        movedPx <= 8;

      if (isCleanQuickTap && !this.activeVehicle) {
        const hit = this.raycastFromScreen(e.clientX, e.clientY, 6.5);
        if (hit.kind !== 'none') {
          this.handleContextUseOrPlace(hit, false);
        }
      }
    }

    this.resetTouchHold();
  }

  private handleWheel(e: WheelEvent): void {
    if (!this.started || this.modalOpen || this.activeVehicle) return;
    if (this.controlMode === 'pc' && !this.pointerLocked) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    const nextSlot = (this.activeSlot + dir + 9) % 9;
    soundManager.playSelect();
    this.callbacks.onHotbarSlotChange?.(nextSlot);
  }

  private getLookDirection(): Vector3 {
    const cosPitch = Math.cos(this.pitch);
    return new Vector3(
      Math.sin(this.yaw) * cosPitch,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * cosPitch
    );
  }

  private computeFurniturePlacement(target: CombinedTarget): {
    x: number;
    y: number;
    z: number;
    yaw: number;
    valid: boolean;
    scaleX?: number;
    scaleY?: number;
  } | null {
    if (!this.heldFurnitureId || target.kind === 'none') return null;

    const heldDef = FURNITURE_BY_ID[this.heldFurnitureId];
    const isWallMount = Boolean(heldDef?.wallMountable);
    const isTvPanel =
      this.heldFurnitureId === 'tv_panel_ripado' ||
      this.heldFurnitureId === 'tv_panel_marmore' ||
      this.heldFurnitureId === 'tv_home_theater' ||
      this.heldFurnitureId === 'tv_rack_moderno' ||
      this.heldFurnitureId === SONY_RACK_ID;
    const isTabletopItem =
      Boolean(heldDef?.tabletop) ||
      this.heldFurnitureId === 'microwave' ||
      this.heldFurnitureId === 'speaker_box';

    let px = 0;
    let py = 0;
    let pz = 0;
    let placeYaw = this.furnitureYaw;

    if (target.kind === 'furniture') {
      const f = target.furn;
      if (f.ny > 0.55) {
        px = f.hitX;
        py = f.hitY;
        pz = f.hitZ;
      } else {
        if (isWallMount && Math.hypot(f.nx, f.nz) > 0.25) {
          placeYaw = Math.atan2(f.nx, f.nz);
        }
        const off = this.furnitureManager.getSupportOffsetAlongNormal(
          this.heldFurnitureId,
          f.nx,
          f.nz,
          placeYaw
        );
        px = f.hitX + f.nx * off;
        pz = f.hitZ + f.nz * off;
        if (isWallMount && heldDef) {
          py = Math.max(f.worldBox.minY + 0.15, f.hitY - heldDef.rawSize[1] * 0.5);
        } else {
          py = f.worldBox.minY;
        }
      }
    } else {
      const h = target.voxel;
      const hitDef = BLOCKS[h.blockId];
      if (h.ny > 0.5 && h.hitX !== undefined && h.hitY !== undefined && h.hitZ !== undefined) {
        px = h.hitX;
        pz = h.hitZ;
        py = !hitDef?.solid && hitDef?.specialShape !== 'ceramic' && hitDef?.specialShape !== 'asphalt'
          ? h.by
          : h.hitY;
      } else {
        if ((isWallMount || isTvPanel) && Math.hypot(h.nx, h.nz) > 0.25) {
          placeYaw = Math.atan2(h.nx, h.nz);
        }
        const hx = h.hitX ?? h.bx + 0.5 + h.nx * 0.5;
        const hz = h.hitZ ?? h.bz + 0.5 + h.nz * 0.5;
        const off = this.furnitureManager.getSupportOffsetAlongNormal(
          this.heldFurnitureId,
          h.nx,
          h.nz,
          placeYaw
        );
        px = hx + h.nx * off;
        pz = hz + h.nz * off;

        if (isWallMount && heldDef) {
          const hitY = h.hitY ?? h.by + 0.5;
          py = hitY - heldDef.rawSize[1] * 0.5;
        } else {
          const cellX = Math.floor(px);
          const cellZ = Math.floor(pz);
          py = h.by;
          const maxScanDown = isTabletopItem ? 0 : 4;
          for (let dy = 0; dy <= maxScanDown; dy++) {
            const scanY = h.by - dy;
            if (scanY < 0) break;
            const baseSt = this.world.getBlockState(cellX, scanY, cellZ);
            const baseSpecial = BLOCKS[baseSt.id]?.specialShape;
            if (baseSpecial === 'ceramic') {
              py = scanY + 0.082;
              break;
            }
            if (baseSpecial === 'asphalt') {
              py = scanY + 0.05;
              break;
            }
            if (baseSt.id !== BlockId.AIR && BLOCKS[baseSt.id]?.solid) {
              const cols = this.world.getBlockColliders(cellX, scanY, cellZ);
              if (cols.length > 0) {
                py = Math.max(...cols.map((c) => c.maxY));
                break;
              }
            }
          }
        }
      }
    }

    if (this.heldFurnitureId === 'white_tubular_chair' || this.heldFurnitureId === FLORAL_CHAIR_ID) {
      const snap = this.furnitureManager.findGraniteTableSnap(px, py, pz);
      if (snap) {
        px = snap.x;
        py = snap.y;
        pz = snap.z;
        placeYaw = snap.yaw;
      }
    }
    if (this.heldFurnitureId === SONY_RACK_ID) {
      const snap = this.furnitureManager.findSonyRackTvSnap(px, py, pz);
      if (snap) {
        px = snap.x;
        py = snap.y;
        pz = snap.z;
        placeYaw = snap.yaw;
      }
    } else if (
      this.heldFurnitureId === 'tv_home_theater' ||
      this.heldFurnitureId === 'tv_panel_ripado'
    ) {
      const snap = this.furnitureManager.findTvPanelForSonyRackSnap(px, py, pz);
      if (snap) {
        px = snap.x;
        py = snap.y;
        pz = snap.z;
        placeYaw = snap.yaw;
      }
    }
    let ghostScaleX = 1;
    let ghostScaleY = 1;
    if (this.heldFurnitureId === CURTAIN_ID) {
      const snap = this.furnitureManager.findCurtainOpeningSnap(px, py, pz, placeYaw, true);
      px = snap.x;
      py = snap.y;
      pz = snap.z;
      let facingYaw = snap.yaw;
      // Ensure the front side of the snapped curtain faces the player's side of the doorway
      const toPlayerX = this.pos.x - px;
      const toPlayerZ = this.pos.z - pz;
      const frontDot = toPlayerX * Math.sin(facingYaw) + toPlayerZ * Math.cos(facingYaw);
      if (frontDot < -0.05) {
        facingYaw += Math.PI;
      }
      placeYaw = facingYaw;
      ghostScaleX = snap.width / CURTAIN_W;
      ghostScaleY = snap.height / CURTAIN_H;
    } else if (this.heldFurnitureId === IRON_GATE_ID) {
      const snap = this.furnitureManager.findIronGateWallSnap(px, py, pz, placeYaw);
      if (snap) {
        px = snap.x;
        py = snap.y;
        pz = snap.z;
        placeYaw = snap.yaw;
      }
    }

    const box = this.furnitureManager.getPlacementBox(
      this.heldFurnitureId,
      px,
      py,
      pz,
      placeYaw
    );
    let valid = Boolean(box);
    if (box && this.heldFurnitureId !== CURTAIN_ID) {
      const pMinX = this.pos.x - PLAYER_HALF_W + 0.03;
      const pMaxX = this.pos.x + PLAYER_HALF_W - 0.03;
      const pMinY = this.pos.y + 0.04;
      const pMaxY = this.pos.y + PLAYER_HEIGHT - 0.04;
      const pMinZ = this.pos.z - PLAYER_HALF_W + 0.03;
      const pMaxZ = this.pos.z + PLAYER_HALF_W - 0.03;
      if (
        box.minX < pMaxX &&
        box.maxX > pMinX &&
        box.minY < pMaxY &&
        box.maxY > pMinY &&
        box.minZ < pMaxZ &&
        box.maxZ > pMinZ
      ) {
        valid = false;
      }
    }

    return { x: px, y: py, z: pz, yaw: placeYaw, valid, scaleX: ghostScaleX, scaleY: ghostScaleY };
  }

  private clearSeatState(): void {
    if (!this.seated) return;
    this.seated = null;
    this.callbacks.onSeatChange?.(null);
  }

  private sitOnFurniture(uid: string, hitX?: number, hitY?: number, hitZ?: number): void {
    const pose = this.furnitureManager.getSeatPose(uid, hitX, hitY, hitZ);
    if (!pose) return;
    // Clicking the exact same seat stands up; clicking another cushion on the same sofa moves there!
    if (this.seated && this.seated.seatKey === pose.seatKey) {
      this.standUpFromFurniture();
      return;
    }

    this.seated = {
      uid: pose.uid,
      seatKey: pose.seatKey,
      furnitureId: pose.furnitureId,
      name: pose.name,
      kind: pose.kind,
      label: pose.label,
      eyeX: pose.eyeX,
      eyeY: pose.eyeY,
      eyeZ: pose.eyeZ,
      standX: pose.standX,
      standY: pose.standY,
      standZ: pose.standZ,
      facingYaw: pose.facingYaw,
      seatLockTimer: 0.3,
    };
    this.vel.set(0, 0, 0);
    this.onGround = true;
    this.yaw = pose.facingYaw;
    this.pitch = pose.kind === 'lie' ? 0.28 : pose.kind === 'bath' ? -0.14 : -0.05;
    this.walkBobPhase = 0;
    soundManager.playSitDown();
    this.callbacks.onSeatChange?.({
      uid: pose.uid,
      furnitureId: pose.furnitureId,
      name: pose.name,
      kind: pose.kind,
      label: pose.label,
    });
    this.callbacks.onToast?.(pose.label);
  }

  public standUpFromFurniture(): void {
    if (!this.seated) return;
    const s = this.seated;
    this.seated = null;

    const sideX = Math.cos(s.facingYaw);
    const sideZ = -Math.sin(s.facingYaw);
    const candidates: [number, number, number][] = [
      [s.standX, s.standY, s.standZ],
      [s.eyeX + sideX * 0.78, s.standY, s.eyeZ + sideZ * 0.78],
      [s.eyeX - sideX * 0.78, s.standY, s.eyeZ - sideZ * 0.78],
      [s.eyeX, s.standY + 0.65, s.eyeZ],
    ];
    let placed = false;
    for (const [cx, cy, cz] of candidates) {
      if (!this.collidesAt(cx, cy, cz)) {
        this.pos.set(cx, cy, cz);
        placed = true;
        break;
      }
    }
    if (!placed) {
      this.pos.set(s.eyeX, Math.max(s.standY, this.pos.y + 0.35), s.eyeZ);
    }

    this.vel.set(0, 0, 0);
    this.pitch = -0.08;
    soundManager.playSelect();
    this.callbacks.onSeatChange?.(null);
  }

  public triggerSeatedAction(): void {
    if (!this.seated) return;
    if (this.seated.kind === 'toilet') {
      soundManager.playToiletFlush();
      this.callbacks.onToast?.('Descarga acionada!');
    } else if (this.seated.kind === 'bath') {
      soundManager.playWaterPour();
      this.callbacks.onToast?.('Água quentinha na banheira!');
    }
  }

  private emitTvRemoteState(uid: string): void {
    const info = this.furnitureManager.getMediaState(uid);
    if (!info) {
      this.closeTvRemote();
      return;
    }
    const hitDef = this.lastActiveTvDef(uid);
    if (!hitDef) {
      this.closeTvRemote();
      return;
    }
    this.callbacks.onTvRemoteChange?.({
      uid,
      furnitureId: hitDef.id,
      name: hitDef.name,
      tvOn: info.tvOn,
      channel: info.channel,
      volume: info.volume,
      hasLed: Boolean(hitDef.hasLed),
      ledMode: info.ledMode,
      youtubeId: info.youtubeId,
      youtubeTitle: info.youtubeTitle,
    });
  }

  public registerTvOverlayElement(el: HTMLDivElement | null): void {
    this.tvOverlayEl = el;
  }

  public setTvZoomLevel(level: 0 | 1 | 2): void {
    if (this.tvZoomLevel === level) return;
    this.tvZoomLevel = level;
    this.callbacks.onTvZoomChange?.(level);
  }

  public cycleTvZoom(): void {
    const next = ((this.tvZoomLevel + 1) % 3) as 0 | 1 | 2;
    this.tvZoomLevel = next;
    soundManager.playRemoteClick();
    this.callbacks.onTvZoomChange?.(next);
    const label = next === 0 ? 'Zoom: Normal' : next === 1 ? 'Zoom: Médio (1.6x)' : 'Zoom: Próximo (2.4x)';
    this.callbacks.onToast?.(label);
  }

  public registerPcOverlayElement(el: HTMLDivElement | null): void {
    this.pcOverlayEl = el;
  }

  private emitPcState(): void {
    const active = this.furnitureManager.getActiveOnScreenPc(this.activePcUid);
    const key = active ? `${active.uid}:${this.pcFocused}:${this.pcBootFresh}:${this.pcZoomLevel}` : null;
    if (key === this.lastEmittedPcKey) return;
    this.lastEmittedPcKey = key;
    this.callbacks.onPcStateChange?.(
      active
        ? { uid: active.uid, focused: this.pcFocused, bootFresh: this.pcBootFresh, zoom: this.pcZoomLevel }
        : null
    );
  }

  public focusPc(uid: string, bootFresh: boolean): void {
    this.activePcUid = uid;
    this.pcFocused = true;
    this.pcBootFresh = bootFresh;
    this.pcZoomLevel = 0;
    this.vel.set(0, 0, 0);
    this.keys.clear();
    this.virtualFwd = 0;
    this.virtualStrafe = 0;
    this.virtualJump = false;
    this.virtualDescend = false;
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
    this.handMesh.setEnabled(false);
    this.targetBox.setEnabled(false);
    this.emitPcState();
    this.updatePcScreenProjection();
  }

  public exitPcFocus(): void {
    if (!this.pcFocused) return;
    this.pcFocused = false;
    this.pcBootFresh = false;
    this.pcZoomLevel = 0;
    this.handMesh.setEnabled(this.started && !this.modalOpen);
    this.emitPcState();
  }

  public setPcZoomLevel(level: 0 | 1 | 2): void {
    if (this.pcZoomLevel === level) return;
    this.pcZoomLevel = level;
    soundManager.playRemoteClick();
    this.emitPcState();
  }

  public cyclePcZoom(): void {
    const next = ((this.pcZoomLevel + 1) % 3) as 0 | 1 | 2;
    this.setPcZoomLevel(next);
  }

  public setPcPowered(uid: string, on: boolean): void {
    this.furnitureManager.setPcPowered(uid, on);
    if (on) {
      this.activePcUid = uid;
      this.pcBootFresh = true;
    } else if (this.activePcUid === uid) {
      this.pcFocused = false;
      this.pcBootFresh = false;
      this.pcZoomLevel = 0;
      this.activePcUid = null;
      this.handMesh.setEnabled(this.started && !this.modalOpen);
    }
    this.emitPcState();
    this.updatePcScreenProjection();
  }

  private hidePcOverlay(): void {
    if (this.pcOverlayEl) {
      this.pcOverlayEl.style.opacity = '0';
      this.pcOverlayEl.style.visibility = 'hidden';
      this.pcOverlayEl.style.clipPath = '';
    }
  }

  private updatePcScreenProjection(): void {
    const active = this.furnitureManager.getActiveOnScreenPc(this.activePcUid);
    if (active && this.activePcUid !== active.uid) {
      this.activePcUid = active.uid;
    }
    this.emitPcState();

    const el = this.pcOverlayEl;
    if (!active || !this.started || this.modalOpen) {
      this.hidePcOverlay();
      return;
    }

    // When fullscreen flat zoom (level 2) is active, CSS handles flat positioning directly
    if (this.pcFocused && this.pcZoomLevel === 2) {
      if (el) {
        el.style.visibility = 'visible';
        el.style.opacity = '1';
        el.style.clipPath = '';
        el.style.transform = '';
      }
      return;
    }

    const quad = this.furnitureManager.getPcScreenWorldQuad(active.uid);
    if (!quad) {
      this.hidePcOverlay();
      return;
    }

    const camPos = this.camera.position;
    const toCamX = camPos.x - quad.center.x;
    const toCamY = camPos.y - quad.center.y;
    const toCamZ = camPos.z - quad.center.z;
    const dist = Math.hypot(toCamX, toCamY, toCamZ);
    const dotFront = toCamX * quad.normal.x + toCamY * quad.normal.y + toCamZ * quad.normal.z;

    if (dist > 14 || dotFront <= 0.04) {
      this.hidePcOverlay();
      return;
    }

    const cw = this.canvas.clientWidth;
    const ch = this.canvas.clientHeight;
    if (cw <= 0 || ch <= 0) {
      this.hidePcOverlay();
      return;
    }

    const vp = new Viewport(0, 0, cw, ch);
    const viewProj = this.camera.getViewMatrix().multiply(this.camera.getProjectionMatrix());
    const ident = Matrix.Identity();

    const pTL = Vector3.Project(quad.tl, ident, viewProj, vp);
    const pTR = Vector3.Project(quad.tr, ident, viewProj, vp);
    const pBR = Vector3.Project(quad.br, ident, viewProj, vp);
    const pBL = Vector3.Project(quad.bl, ident, viewProj, vp);

    if (
      pTL.z < 0 || pTL.z > 1 ||
      pTR.z < 0 || pTR.z > 1 ||
      pBR.z < 0 || pBR.z > 1 ||
      pBL.z < 0 || pBL.z > 1
    ) {
      this.hidePcOverlay();
      return;
    }

    const minX = Math.min(pTL.x, pTR.x, pBR.x, pBL.x);
    const maxX = Math.max(pTL.x, pTR.x, pBR.x, pBL.x);
    const minY = Math.min(pTL.y, pTR.y, pBR.y, pBL.y);
    const maxY = Math.max(pTL.y, pTR.y, pBR.y, pBL.y);
    if (maxX < 0 || minX > cw || maxY < 0 || minY > ch) {
      this.hidePcOverlay();
      return;
    }

    let clipCss = '';
    if (!this.pcFocused) {
      const sampleScreen = (u: number, v: number): Vector3 => {
        const topX = quad.tl.x + (quad.tr.x - quad.tl.x) * u;
        const topY = quad.tl.y + (quad.tr.y - quad.tl.y) * u;
        const topZ = quad.tl.z + (quad.tr.z - quad.tl.z) * u;
        const botX = quad.bl.x + (quad.br.x - quad.bl.x) * u;
        const botY = quad.bl.y + (quad.br.y - quad.bl.y) * u;
        const botZ = quad.bl.z + (quad.br.z - quad.bl.z) * u;
        return new Vector3(
          topX + (botX - topX) * v,
          topY + (botY - topY) * v,
          topZ + (botZ - topZ) * v
        );
      };
      const visTL = !this.isScreenPointOccluded(camPos, sampleScreen(0.06, 0.08));
      const visTR = !this.isScreenPointOccluded(camPos, sampleScreen(0.94, 0.08));
      const visBR = !this.isScreenPointOccluded(camPos, sampleScreen(0.94, 0.92));
      const visBL = !this.isScreenPointOccluded(camPos, sampleScreen(0.06, 0.92));
      const visC = !this.isScreenPointOccluded(camPos, quad.center);
      if (!visTL && !visTR && !visBR && !visBL && !visC) {
        this.hidePcOverlay();
        return;
      }
      if (!(visTL && visTR && visBR && visBL && visC)) {
        const cols = 7;
        const rows = 5;
        let minU = 1, maxU = 0, minV = 1, maxV = 0;
        let anyVisible = false;
        for (let r = 0; r < rows; r++) {
          const v = (r + 0.5) / rows;
          for (let c = 0; c < cols; c++) {
            const u = (c + 0.5) / cols;
            if (!this.isScreenPointOccluded(camPos, sampleScreen(u, v))) {
              anyVisible = true;
              if (u < minU) minU = u;
              if (u > maxU) maxU = u;
              if (v < minV) minV = v;
              if (v > maxV) maxV = v;
            }
          }
        }
        if (!anyVisible) {
          this.hidePcOverlay();
          return;
        }
        const halfCol = 0.5 / cols;
        const halfRow = 0.5 / rows;
        clipCss = `inset(${Math.max(0, (minV - halfRow * 0.6) * 100).toFixed(1)}% ${Math.max(0, (1 - (maxU + halfCol * 0.6)) * 100).toFixed(1)}% ${Math.max(0, (1 - (maxV + halfRow * 0.6)) * 100).toFixed(1)}% ${Math.max(0, (minU - halfCol * 0.6) * 100).toFixed(1)}%)`;
      }
    }

    const matrix = computeHomographyMatrix3d(
      1280,
      720,
      [pTL.x, pTL.y],
      [pTR.x, pTR.y],
      [pBR.x, pBR.y],
      [pBL.x, pBL.y]
    );
    if (!matrix || !el) {
      this.hidePcOverlay();
      return;
    }

    el.style.visibility = 'visible';
    el.style.opacity = '1';
    el.style.transform = matrix;
    el.style.clipPath = clipCss;
  }

  private getTargetZoomFov(): number {
    if (this.tvZoomLevel === 2) return 0.42;
    if (this.tvZoomLevel === 1) return 0.64;
    return BASE_FOV;
  }

  private isScreenPointOccluded(camPos: Vector3, target: Vector3): boolean {
    const dx = target.x - camPos.x;
    const dy = target.y - camPos.y;
    const dz = target.z - camPos.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.25) return false;
    return this.world.raycast(camPos.x, camPos.y, camPos.z, dx, dy, dz, d - 0.14, true).hit;
  }

  private hideTvOverlay(): void {
    if (this.tvOverlayEl) {
      this.tvOverlayEl.style.opacity = '0';
      this.tvOverlayEl.style.visibility = 'hidden';
      this.tvOverlayEl.style.clipPath = '';
    }
  }

  private updateTvScreenProjection(): void {
    const active = this.furnitureManager.getActiveOnScreenTv(this.activeTvUid);
    const nextKey = active
      ? `${active.uid}:${active.videoId ?? ''}:${active.channel}:${active.volume}:${active.ledMode}`
      : null;
    if (nextKey !== this.lastScreenYtKey) {
      this.lastScreenYtKey = nextKey;
      this.callbacks.onScreenYouTubeChange?.(
        active
          ? {
              uid: active.uid,
              name: active.name,
              videoId: active.videoId,
              title: active.title,
              channel: active.channel,
              volume: active.volume,
              hasLed: active.hasLed,
              ledMode: active.ledMode,
            }
          : null
      );
    }

    const el = this.tvOverlayEl;
    if (!active || !this.started || this.modalOpen) {
      this.hideTvOverlay();
      if (this.lastEffectiveAudioVol !== 0 || this.lastAudioOccluded !== false) {
        this.lastEffectiveAudioVol = 0;
        this.lastAudioOccluded = false;
        this.callbacks.onScreenAudioChange?.(0, false);
      }
      return;
    }

    const quad = this.furnitureManager.getTvScreenWorldQuad(active.uid);
    if (!quad) {
      this.hideTvOverlay();
      return;
    }

    const camPos = this.camera.position;
    const toCamX = camPos.x - quad.center.x;
    const toCamY = camPos.y - quad.center.y;
    const toCamZ = camPos.z - quad.center.z;
    const dist = Math.hypot(toCamX, toCamY, toCamZ);
    const dotFront = toCamX * quad.normal.x + toCamY * quad.normal.y + toCamZ * quad.normal.z;
    const centerOccluded = this.isScreenPointOccluded(camPos, quad.center);

    // Realistic spatial distance + direction + wall muffling audio curve
    let effVol = 0;
    if (!soundManager.isMuted() && dist < 24) {
      const distNorm = Math.max(0, Math.min(1, (dist - 2.4) / 21.6));
      const distFactor = dist <= 2.4 ? 1 : Math.pow(1 - distNorm, 1.85);
      const facingCos = dist > 0.01 ? dotFront / dist : 1;
      const dirFactor = facingCos >= 0.15 ? 1 : facingCos >= -0.25 ? 0.78 : 0.48;
      const wallFactor = centerOccluded ? 0.28 : 1;
      effVol = Math.max(0, Math.min(100, Math.round(active.volume * distFactor * dirFactor * wallFactor)));
    }
    if (effVol !== this.lastEffectiveAudioVol || centerOccluded !== this.lastAudioOccluded) {
      this.lastEffectiveAudioVol = effVol;
      this.lastAudioOccluded = centerOccluded;
      this.callbacks.onScreenAudioChange?.(effVol, centerOccluded);
    }

    // Visual screen culling: behind TV or too far
    if (dist > 18 || dotFront <= 0.06) {
      this.hideTvOverlay();
      return;
    }

    const cw = this.canvas.clientWidth;
    const ch = this.canvas.clientHeight;
    if (cw <= 0 || ch <= 0) {
      this.hideTvOverlay();
      return;
    }

    const vp = new Viewport(0, 0, cw, ch);
    const viewProj = this.camera.getViewMatrix().multiply(this.camera.getProjectionMatrix());
    const ident = Matrix.Identity();

    const pTL = Vector3.Project(quad.tl, ident, viewProj, vp);
    const pTR = Vector3.Project(quad.tr, ident, viewProj, vp);
    const pBR = Vector3.Project(quad.br, ident, viewProj, vp);
    const pBL = Vector3.Project(quad.bl, ident, viewProj, vp);

    if (
      pTL.z < 0 || pTL.z > 1 ||
      pTR.z < 0 || pTR.z > 1 ||
      pBR.z < 0 || pBR.z > 1 ||
      pBL.z < 0 || pBL.z > 1
    ) {
      this.hideTvOverlay();
      return;
    }

    // Reject if quad is completely outside viewport bounds
    const minX = Math.min(pTL.x, pTR.x, pBR.x, pBL.x);
    const maxX = Math.max(pTL.x, pTR.x, pBR.x, pBL.x);
    const minY = Math.min(pTL.y, pTR.y, pBR.y, pBL.y);
    const maxY = Math.max(pTL.y, pTR.y, pBR.y, pBL.y);
    if (maxX < 0 || minX > cw || maxY < 0 || minY > ch) {
      this.hideTvOverlay();
      return;
    }

    // Bilinear screen point helper (u: 0 left -> 1 right, v: 0 top -> 1 bottom)
    const sampleScreen = (u: number, v: number): Vector3 => {
      const topX = quad.tl.x + (quad.tr.x - quad.tl.x) * u;
      const topY = quad.tl.y + (quad.tr.y - quad.tl.y) * u;
      const topZ = quad.tl.z + (quad.tr.z - quad.tl.z) * u;
      const botX = quad.bl.x + (quad.br.x - quad.bl.x) * u;
      const botY = quad.bl.y + (quad.br.y - quad.bl.y) * u;
      const botZ = quad.bl.z + (quad.br.z - quad.bl.z) * u;
      return new Vector3(
        topX + (botX - topX) * v,
        topY + (botY - topY) * v,
        topZ + (botZ - topZ) * v
      );
    };

    // Fast 5-point occlusion check + accurate edge clip when partially behind a wall
    const visTL = !this.isScreenPointOccluded(camPos, sampleScreen(0.06, 0.08));
    const visTR = !this.isScreenPointOccluded(camPos, sampleScreen(0.94, 0.08));
    const visBR = !this.isScreenPointOccluded(camPos, sampleScreen(0.94, 0.92));
    const visBL = !this.isScreenPointOccluded(camPos, sampleScreen(0.06, 0.92));
    const visC = !centerOccluded;

    if (!visTL && !visTR && !visBR && !visBL && !visC) {
      this.hideTvOverlay();
      return;
    }

    let clipCss = '';
    if (!(visTL && visTR && visBR && visBL && visC)) {
      // Sample 9 columns x 5 rows to compute tight visible bounding inset (prevents bleeding through walls!)
      const cols = 9;
      const rows = 5;
      let minU = 1;
      let maxU = 0;
      let minV = 1;
      let maxV = 0;
      let anyVisible = false;
      for (let r = 0; r < rows; r++) {
        const v = (r + 0.5) / rows;
        for (let c = 0; c < cols; c++) {
          const u = (c + 0.5) / cols;
          if (!this.isScreenPointOccluded(camPos, sampleScreen(u, v))) {
            anyVisible = true;
            if (u < minU) minU = u;
            if (u > maxU) maxU = u;
            if (v < minV) minV = v;
            if (v > maxV) maxV = v;
          }
        }
      }
      if (!anyVisible) {
        this.hideTvOverlay();
        return;
      }
      // Refine left/right/top/bottom slightly inside cell width to keep zero bleed
      const halfCol = 0.5 / cols;
      const halfRow = 0.5 / rows;
      const leftPct = Math.max(0, (minU - halfCol * 0.6) * 100);
      const rightPct = Math.max(0, (1 - (maxU + halfCol * 0.6)) * 100);
      const topPct = Math.max(0, (minV - halfRow * 0.6) * 100);
      const bottomPct = Math.max(0, (1 - (maxV + halfRow * 0.6)) * 100);
      clipCss = `inset(${topPct.toFixed(1)}% ${rightPct.toFixed(1)}% ${bottomPct.toFixed(1)}% ${leftPct.toFixed(1)}%)`;
    }

    const matrix = computeHomographyMatrix3d(
      640,
      360,
      [pTL.x, pTL.y],
      [pTR.x, pTR.y],
      [pBR.x, pBR.y],
      [pBL.x, pBL.y]
    );
    if (!matrix) {
      this.hideTvOverlay();
      return;
    }

    if (!el) return;
    el.style.visibility = 'visible';
    el.style.opacity = '1';
    el.style.transform = matrix;
    el.style.clipPath = clipCss;
  }

  public setActiveTvYouTube(videoId: string, title: string): void {
    if (!this.activeTvUid) return;
    const st = this.furnitureManager.setTvYouTube(this.activeTvUid, videoId, title);
    if (!st) return;
    this.emitTvRemoteState(this.activeTvUid);
    this.updateTvScreenProjection();
  }

  public clearActiveTvYouTube(): void {
    if (!this.activeTvUid) return;
    const st = this.furnitureManager.clearTvYouTube(this.activeTvUid);
    if (!st) return;
    this.emitTvRemoteState(this.activeTvUid);
    this.updateTvScreenProjection();
  }

  public setCrimeLiveFeedCanvas(canvas: HTMLCanvasElement | null): void {
    this.crimeScene3D?.setLiveFeedCanvas(canvas);
  }

  private getWeaponSpec(blockId: BlockIdType): {
    kind: 'pistol' | 'revolver' | 'rifle' | 'shotgun';
    maxAmmo: number;
    damage: number;
    fireRate: number;
    reloadSec: number;
    range: number;
    pellets: number;
    spread: number;
    recoilKick: number;
    adsFov: number;
    adsPos: [number, number, number];
    hipPos: [number, number, number];
    muzzleZ: number;
    muzzleY: number;
  } {
    if (blockId === BlockId.REVOLVER_38) {
      return {
        kind: 'revolver',
        maxAmmo: 6,
        damage: 78,
        fireRate: 0.44,
        reloadSec: 1.65,
        range: 68,
        pellets: 1,
        spread: 0.008,
        recoilKick: 0.095,
        adsFov: BASE_FOV * 0.68,
        adsPos: [0, -0.148, 0.42],
        hipPos: [0.27, -0.22, 0.48],
        muzzleZ: 0.36,
        muzzleY: 0.055,
      };
    }
    if (blockId === BlockId.RIFLE_AR15) {
      return {
        kind: 'rifle',
        maxAmmo: 30,
        damage: 42,
        fireRate: 0.125,
        reloadSec: 1.85,
        range: 95,
        pellets: 1,
        spread: 0.012,
        recoilKick: 0.055,
        adsFov: BASE_FOV * 0.6,
        adsPos: [0, -0.135, 0.38],
        hipPos: [0.25, -0.22, 0.46],
        muzzleZ: 0.56,
        muzzleY: 0.055,
      };
    }
    if (blockId === BlockId.SHOTGUN_12) {
      return {
        kind: 'shotgun',
        maxAmmo: 8,
        damage: 24,
        fireRate: 0.78,
        reloadSec: 2.0,
        range: 34,
        pellets: 6,
        spread: 0.068,
        recoilKick: 0.13,
        adsFov: BASE_FOV * 0.76,
        adsPos: [0, -0.142, 0.42],
        hipPos: [0.26, -0.23, 0.48],
        muzzleZ: 0.58,
        muzzleY: 0.052,
      };
    }
    return {
      kind: 'pistol',
      maxAmmo: 12,
      damage: 48,
      fireRate: 0.24,
      reloadSec: 1.25,
      range: 58,
      pellets: 1,
      spread: 0.012,
      recoilKick: 0.062,
      adsFov: BASE_FOV * 0.72,
      adsPos: [0, -0.142, 0.42],
      hipPos: [0.27, -0.215, 0.48],
      muzzleZ: 0.29,
      muzzleY: 0.052,
    };
  }

  private createFirstPersonWeapons(): void {
    const root = new TransformNode('fp-weapon-root', this.scene);
    root.parent = this.camera;
    root.position.set(0.27, -0.22, 0.48);
    this.weaponRoot = root;

    const mkMetal = (name: string, hex: string, spec = 0.55) => {
      const m = new StandardMaterial(name, this.scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(spec, spec, spec);
      return m;
    };
    const darkSteel = mkMetal('wpn-dark', '#1f2937', 0.65);
    const chrome = mkMetal('wpn-chrome', '#9ca3af', 0.85);
    const matteBlack = mkMetal('wpn-black', '#111827', 0.35);
    const wood = mkMetal('wpn-wood', '#713f12', 0.16);

    const addBox = (parent: TransformNode, name: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial, rx = 0) => {
      const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene);
      b.position.set(x, y, z);
      b.rotation.x = rx;
      b.material = mat;
      b.isPickable = false;
      b.renderingGroupId = 1;
      b.parent = parent;
      return b;
    };

    // 1. PISTOL 9MM
    const pistol = new TransformNode('wpn-pistol', this.scene);
    pistol.parent = root;
    addBox(pistol, 'p-slide', 0.056, 0.058, 0.28, 0, 0.045, 0.1, darkSteel);
    addBox(pistol, 'p-frame', 0.048, 0.036, 0.25, 0, 0.008, 0.085, matteBlack);
    addBox(pistol, 'p-grip', 0.046, 0.14, 0.068, 0, -0.065, -0.01, matteBlack, 0.26);
    addBox(pistol, 'p-sight-f', 0.01, 0.016, 0.014, 0, 0.08, 0.22, chrome);
    addBox(pistol, 'p-sight-r', 0.028, 0.014, 0.012, 0, 0.079, -0.02, chrome);
    this.weaponGroups.set(BlockId.PISTOL_9MM, pistol);

    // 2. REVOLVER .38 (classic chrome/steel barrel + cylinder + wood grip)
    const rev = new TransformNode('wpn-revolver', this.scene);
    rev.parent = root;
    addBox(rev, 'r-barrel', 0.042, 0.048, 0.24, 0, 0.052, 0.2, chrome);
    addBox(rev, 'r-frame', 0.052, 0.07, 0.12, 0, 0.04, 0.03, chrome);
    const cyl = MeshBuilder.CreateCylinder('r-cyl', { diameter: 0.072, height: 0.075, tessellation: 10 }, this.scene);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(0, 0.038, 0.045);
    cyl.material = darkSteel;
    cyl.isPickable = false;
    cyl.renderingGroupId = 1;
    cyl.parent = rev;
    addBox(rev, 'r-grip', 0.048, 0.145, 0.07, 0, -0.055, -0.035, wood, 0.34);
    addBox(rev, 'r-sight', 0.01, 0.02, 0.016, 0, 0.082, 0.31, matteBlack);
    this.weaponGroups.set(BlockId.REVOLVER_38, rev);

    // 3. RIFLE AR-15
    const rifle = new TransformNode('wpn-rifle', this.scene);
    rifle.parent = root;
    addBox(rifle, 'ar-body', 0.062, 0.082, 0.36, 0, 0.03, 0.08, matteBlack);
    addBox(rifle, 'ar-hand', 0.056, 0.062, 0.24, 0, 0.035, 0.34, darkSteel);
    addBox(rifle, 'ar-barrel', 0.026, 0.026, 0.22, 0, 0.042, 0.52, chrome);
    addBox(rifle, 'ar-mag', 0.034, 0.15, 0.062, 0, -0.065, 0.12, matteBlack, 0.16);
    addBox(rifle, 'ar-grip', 0.04, 0.12, 0.052, 0, -0.055, -0.06, matteBlack, 0.28);
    addBox(rifle, 'ar-stock', 0.048, 0.095, 0.22, 0, 0.01, -0.2, matteBlack);
    addBox(rifle, 'ar-sight', 0.024, 0.03, 0.016, 0, 0.086, 0.02, chrome);
    this.weaponGroups.set(BlockId.RIFLE_AR15, rifle);

    // 4. SHOTGUN 12
    const shot = new TransformNode('wpn-shotgun', this.scene);
    shot.parent = root;
    addBox(shot, 'sg-body', 0.064, 0.074, 0.32, 0, 0.032, 0.06, darkSteel);
    addBox(shot, 'sg-barrel', 0.036, 0.036, 0.42, 0, 0.052, 0.36, matteBlack);
    addBox(shot, 'sg-tube', 0.032, 0.03, 0.3, 0, 0.014, 0.32, darkSteel);
    addBox(shot, 'sg-pump', 0.058, 0.058, 0.14, 0, 0.01, 0.28, wood);
    addBox(shot, 'sg-stock', 0.052, 0.095, 0.24, 0, -0.01, -0.18, wood, -0.14);
    this.weaponGroups.set(BlockId.SHOTGUN_12, shot);

    // Shared muzzle flash sphere
    const mfMat = new StandardMaterial('wpn-muzzle-mat', this.scene);
    mfMat.emissiveColor = new Color3(1, 0.78, 0.25);
    mfMat.diffuseColor = new Color3(1, 0.9, 0.4);
    mfMat.disableLighting = true;
    const mf = MeshBuilder.CreateSphere('wpn-muzzle-flash', { diameter: 0.18, segments: 6 }, this.scene);
    mf.material = mfMat;
    mf.isPickable = false;
    mf.renderingGroupId = 1;
    mf.setEnabled(false);
    mf.parent = root;
    this.weaponMuzzleFlash = mf;

    this.syncWeaponViewmodelVisibility();
  }

  private syncWeaponViewmodelVisibility(): void {
    if (!this.weaponRoot) return;
    const showAny =
      this.started &&
      !this.modalOpen &&
      !this.activeVehicle &&
      this.heldFurnitureId === null &&
      isWeaponBlock(this.selectedBlock);
    this.weaponRoot.setEnabled(showAny);
    for (const [id, node] of this.weaponGroups.entries()) {
      node.setEnabled(showAny && id === this.selectedBlock);
    }
    if (!showAny && this.weaponMuzzleFlash) {
      this.weaponMuzzleFlash.setEnabled(false);
    }
  }

  private spawnBulletTracer(start: Vector3, end: Vector3): void {
    const dir = end.subtract(start);
    const len = dir.length();
    if (len < 0.6) return;
    const mat = new StandardMaterial(`tr-mat-${performance.now()}`, this.scene);
    mat.emissiveColor = new Color3(1, 0.88, 0.42);
    mat.diffuseColor = new Color3(1, 0.88, 0.42);
    mat.disableLighting = true;
    mat.alpha = 0.9;
    const cyl = MeshBuilder.CreateCylinder('tr-beam', { diameter: 0.025, height: len, tessellation: 5 }, this.scene);
    cyl.position.copyFrom(start.add(end).scale(0.5));
    const up = new Vector3(0, 1, 0);
    const nDir = dir.scale(1 / len);
    const axis = Vector3.Cross(up, nDir);
    const dot = Math.max(-1, Math.min(1, Vector3.Dot(up, nDir)));
    if (axis.lengthSquared() > 0.0001) {
      cyl.rotationQuaternion = Quaternion.RotationAxis(axis.normalize(), Math.acos(dot));
    }
    cyl.material = mat;
    cyl.isPickable = false;
    this.weaponTracers.push({ mesh: cyl, mat, life: 0.085 });
  }

  private spawnBloodParticles(x: number, y: number, z: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const m = MeshBuilder.CreateBox(`blp-${i}-${performance.now()}`, { size: 0.09 }, this.scene);
      m.position.set(x, y, z);
      const mat = new StandardMaterial(`blm-${i}-${performance.now()}`, this.scene);
      mat.diffuseColor = new Color3(0.62, 0.04, 0.04);
      mat.specularColor = Color3.Black();
      m.material = mat;
      m.isPickable = false;
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 3.8,
        vy: 1.5 + Math.random() * 2.8,
        vz: (Math.random() - 0.5) * 3.8,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.75,
      });
    }
  }

  public setWeaponAds(active: boolean): void {
    if (!isWeaponBlock(this.selectedBlock)) {
      this.weaponAds = false;
      return;
    }
    this.weaponAds = active;
    this.emitWeaponState(true);
  }

  public toggleWeaponAds(): void {
    this.setWeaponAds(!this.weaponAds);
  }

  public reloadWeapon(): void {
    if (!isWeaponBlock(this.selectedBlock) || this.weaponReloadTimer > 0) return;
    const spec = this.getWeaponSpec(this.selectedBlock);
    const cur = this.weaponAmmo[this.selectedBlock] ?? spec.maxAmmo;
    if (cur >= spec.maxAmmo) return;
    this.weaponReloadTimer = spec.reloadSec;
    soundManager.playWeaponReload();
    this.emitWeaponState(true);
  }

  public fireWeapon(): void {
    if (
      !this.started ||
      this.modalOpen ||
      this.activeVehicle ||
      !isWeaponBlock(this.selectedBlock) ||
      this.weaponReloadTimer > 0 ||
      this.weaponFireCooldown > 0
    ) {
      return;
    }

    const spec = this.getWeaponSpec(this.selectedBlock);
    const curAmmo = this.weaponAmmo[this.selectedBlock] ?? spec.maxAmmo;
    if (curAmmo <= 0) {
      soundManager.playWeaponEmpty();
      this.reloadWeapon();
      return;
    }

    this.weaponAmmo[this.selectedBlock] = curAmmo - 1;
    this.weaponFireCooldown = spec.fireRate;
    this.weaponRecoil = Math.min(1, this.weaponRecoil + spec.recoilKick * 8);
    this.weaponFlashTimer = 0.055;
    // Kick camera pitch slightly upward for punchy recoil
    this.pitch = Math.min(1.52, this.pitch + spec.recoilKick * (this.weaponAds ? 0.24 : 0.36));

    soundManager.playWeaponShot(spec.kind);
    if (this.weaponMuzzleFlash) {
      this.weaponMuzzleFlash.position.set(0, spec.muzzleY, spec.muzzleZ);
      this.weaponMuzzleFlash.setEnabled(true);
      this.weaponMuzzleFlash.scaling.setAll(0.85 + Math.random() * 0.45);
    }

    const eyePos = new Vector3(this.pos.x, this.pos.y + PLAYER_EYE_H, this.pos.z);
    const baseDir = this.getLookDirection();
    const muzzleWorld = this.weaponMuzzleFlash
      ? this.weaponMuzzleFlash.getAbsolutePosition().clone()
      : eyePos.add(baseDir.scale(0.6));

    let anyHit = false;
    let anyHead = false;
    let anyKilled = false;
    let killedInfo: {
      x: number;
      z: number;
      name: string;
      gender: 'm' | 'f';
      npcId: string;
      isPolice: boolean;
      wounded?: boolean;
      finishedOff?: boolean;
    } | null = null;

    const spreadFactor = this.weaponAds ? spec.spread * 0.35 : spec.spread;
    for (let p = 0; p < spec.pellets; p++) {
      const sx = (Math.random() - 0.5) * spreadFactor * 2;
      const sy = (Math.random() - 0.5) * spreadFactor * 2;
      const sz = (Math.random() - 0.5) * spreadFactor * 2;
      const shotDir = new Vector3(baseDir.x + sx, baseDir.y + sy, baseDir.z + sz).normalize();

      const blockHit = this.raycastCombined(eyePos.x, eyePos.y, eyePos.z, shotDir.x, shotDir.y, shotDir.z, spec.range);
      let maxEntityDist = blockHit.kind === 'voxel' ? blockHit.voxel.distance : blockHit.kind === 'furniture' ? blockHit.furn.distance : spec.range;

      // Unified ballistic cover check: vehicles (player cars, civilian traffic, police viaturas) STOP bullets!
      type VehHitKind =
        | { kind: 'player'; carId: string; dist: number; x: number; y: number; z: number }
        | { kind: 'traffic'; carId: string; dist: number; x: number; y: number; z: number }
        | { kind: 'police'; carId: string; dist: number; x: number; y: number; z: number; isCabin: boolean };
      let closestVehHit: VehHitKind | null = null;

      const pCarHit = this.vehicles3D?.raycastHit(eyePos.x, eyePos.y, eyePos.z, shotDir.x, shotDir.y, shotDir.z, maxEntityDist);
      if (pCarHit && pCarHit.dist < maxEntityDist) {
        maxEntityDist = pCarHit.dist;
        closestVehHit = { kind: 'player', carId: pCarHit.carId, dist: pCarHit.dist, x: pCarHit.x, y: pCarHit.y, z: pCarHit.z };
      }

      const tCarHit = this.civilianTraffic3D?.raycastHit(eyePos.x, eyePos.y, eyePos.z, shotDir.x, shotDir.y, shotDir.z, maxEntityDist);
      if (tCarHit && tCarHit.dist < maxEntityDist) {
        maxEntityDist = tCarHit.dist;
        closestVehHit = { kind: 'traffic', carId: tCarHit.carId, dist: tCarHit.dist, x: tCarHit.x, y: tCarHit.y, z: tCarHit.z };
      }

      const pmCarHit = this.npcCity3D?.raycastPoliceCarHit(eyePos.x, eyePos.y, eyePos.z, shotDir.x, shotDir.y, shotDir.z, maxEntityDist);
      if (pmCarHit && pmCarHit.dist < maxEntityDist) {
        maxEntityDist = pmCarHit.dist;
        closestVehHit = {
          kind: 'police',
          carId: pmCarHit.carId,
          dist: pmCarHit.dist,
          x: pmCarHit.x,
          y: pmCarHit.y,
          z: pmCarHit.z,
          isCabin: pmCarHit.isCabin,
        };
      }

      const npcRes = this.npcCity3D?.hitscanShootNpc(
        eyePos.x,
        eyePos.y,
        eyePos.z,
        shotDir.x,
        shotDir.y,
        shotDir.z,
        maxEntityDist,
        spec.damage
      );

      let endPt = eyePos.add(shotDir.scale(maxEntityDist));
      if (npcRes?.hit && npcRes.x !== undefined && npcRes.y !== undefined && npcRes.z !== undefined) {
        anyHit = true;
        if (npcRes.headshot) anyHead = true;
        if (npcRes.killed || npcRes.wounded) {
          if (npcRes.killed) anyKilled = true;
          killedInfo = {
            x: npcRes.x,
            z: npcRes.z,
            name: npcRes.name ?? 'Morador',
            gender: npcRes.gender ?? 'm',
            npcId: npcRes.npcId ?? '',
            isPolice: Boolean(npcRes.isPolice),
            wounded: Boolean(npcRes.wounded),
            finishedOff: Boolean(npcRes.finishedOff),
          };
        }
        const hitY = npcRes.y + (npcRes.headshot ? 1.55 : npcRes.hitZone === 'legs' ? 0.55 : npcRes.wounded ? 0.3 : 1.05);
        endPt = new Vector3(npcRes.x, hitY, npcRes.z);
        this.spawnBloodParticles(endPt.x, endPt.y, endPt.z, npcRes.killed ? 14 : npcRes.wounded ? 10 : 6);
      } else if (closestVehHit) {
        anyHit = true;
        endPt = new Vector3(closestVehHit.x, closestVehHit.y, closestVehHit.z);
        if (closestVehHit.kind === 'player' && this.vehicles3D) {
          const res = this.vehicles3D.applyBulletImpact(closestVehHit.carId, spec.damage, shotDir.x, shotDir.z);
          if (res?.disabled) {
            this.callbacks.onToast?.(`🔧 ${res.carName} ficou muito danificado pelos tiros!`);
          }
        } else if (closestVehHit.kind === 'traffic' && this.civilianTraffic3D) {
          const res = this.civilianTraffic3D.applyBulletImpact(closestVehHit.carId, spec.damage);
          if (res?.stopped) {
            this.callbacks.onToast?.('🚗 Carro do trânsito parou avariado com pisca-alerta ligado!');
          }
        } else if (closestVehHit.kind === 'police' && this.npcCity3D) {
          this.npcCity3D.applyPoliceCarBulletImpact(closestVehHit.carId, spec.damage, closestVehHit.isCabin);
        }
      }

      if (p < 2 || spec.pellets === 1) {
        this.spawnBulletTracer(muzzleWorld, endPt);
      }
    }

    if (anyHit) {
      this.weaponHitMarker = anyKilled ? 'kill' : anyHead ? 'headshot' : 'hit';
      this.weaponHitMarkerTimer = anyKilled ? 0.34 : 0.2;
      soundManager.playHitMarker(anyHead || anyKilled);
    }

    // Panic nearby civilian traffic cars & pedestrians with shared WorldSimulation incident memory!
    this.civilianTraffic3D?.notifyGunshotNear(this.pos.x, this.pos.z, 28);

    if (killedInfo && this.npcCity3D) {
      if (killedInfo.finishedOff) {
        this.crimeScene3D?.markCustomVictimFinishedOff(killedInfo.name);
        worldSim.updateVictimStatus(null, killedInfo.name, 'dead');
        this.callbacks.onToast?.(`💀 Você finalizou ${killedInfo.name}! O SAMU vai constatar óbito e chamar o IML.`);
        this.npcCity3D.panicNearbyNpcs(this.pos.x, this.pos.z, 24);
      } else {
        const streetName = this.npcCity3D.getStreetNameAt(killedInfo.x, killedInfo.z);
        // Real witness line-of-sight check first so incident & NPC memories share the exact same ID!
        const inc = worldSim.recordIncident({
          kind: killedInfo.isPolice ? 'tiroteio' : 'homicidio',
          x: killedInfo.x,
          z: killedInfo.z,
          streetName,
          witnessed: false,
          victim: {
            npcId: killedInfo.npcId,
            name: killedInfo.name,
            gender: killedInfo.gender,
            wounded: Boolean(killedInfo.wounded),
            x: killedInfo.x,
            z: killedInfo.z,
          },
        });
        const witness = this.npcCity3D.checkWitnesses(killedInfo.x, killedInfo.z, killedInfo.npcId, inc.id);
        this.npcCity3D.panicNearbyNpcs(this.pos.x, this.pos.z, 26, inc.id);
        if (witness.witnessed) {
          worldSim.recordIncident({
            kind: killedInfo.isPolice ? 'tiroteio' : 'homicidio',
            x: killedInfo.x,
            z: killedInfo.z,
            streetName,
            witnessed: true,
            wantedClothesDesc: witness.clothesDesc,
            witnesses: witness.witnessList,
          });
        }
        if (killedInfo.wounded) {
          this.callbacks.onToast?.(
            `🩸 ${killedInfo.name} caiu ferido mas ainda respira! Atire novamente para finalizar ou fuja antes da ambulância!`
          );
        }
        this.crimeScene3D?.triggerCustomCrimeScene({
          type: killedInfo.isPolice ? 'tiroteio' : 'homicidio',
          x: killedInfo.x,
          z: killedInfo.z,
          streetName,
          victimName: killedInfo.name,
          witnessed: witness.witnessed,
          clothesDesc: witness.clothesDesc,
          victimWounded: Boolean(killedInfo.wounded),
          victimIsPolice: Boolean(killedInfo.isPolice),
          incidentId: inc.id,
          realWitnesses: witness.witnessList,
        });
        this.npcCity3D.alertPolicePatrolAt(
          killedInfo.x,
          killedInfo.z,
          witness.witnessed,
          killedInfo.isPolice
            ? 'Policial alvejado'
            : killedInfo.wounded
              ? 'Tentativa de homicídio'
              : 'Homicídio'
        );
      }
    } else if (this.npcCity3D) {
      this.npcCity3D.panicNearbyNpcs(this.pos.x, this.pos.z, 22);
      if (Math.random() < 0.42) {
        const witness = this.npcCity3D.checkWitnesses(this.pos.x, this.pos.z);
        if (witness.policeSaw) {
          this.npcCity3D.alertPolicePatrolAt(this.pos.x, this.pos.z, true, 'Disparos em via pública');
        }
      }
    }

    if ((this.weaponAmmo[this.selectedBlock] ?? 0) === 0) {
      this.reloadWeapon();
    }
    this.emitWeaponState(true);
  }

  public robAimedNpc(): void {
    if (!this.npcCity3D || !isWeaponBlock(this.selectedBlock) || !this.weaponRobTarget) return;
    const res = this.npcCity3D.robNpc(this.weaponRobTarget.id);
    if (!res) return;
    this.weaponRobTarget = null;
    soundManager.playRobberySuccess();
    this.callbacks.onRobberyCashEarned?.(res.amount, res.name, res.witnessed);
    this.callbacks.onToast?.(
      res.witnessed
        ? `💰 Você roubou R$ ${res.amount} de ${res.name}! Testemunhas viram sua roupa!`
        : `💰 Você roubou R$ ${res.amount} de ${res.name}! Ninguém viu quem foi!`
    );
    this.crimeScene3D?.triggerCustomCrimeScene({
      type: 'assalto',
      x: res.x,
      z: res.z,
      streetName: res.streetName,
      victimName: res.name,
      witnessed: res.witnessed,
      clothesDesc: res.clothesDesc,
    });
    this.npcCity3D.alertPolicePatrolAt(res.x, res.z, res.witnessed, 'Assalto à mão armada');
    this.emitWeaponState(true);
  }

  private emitWeaponState(force = false): void {
    if (!this.callbacks.onWeaponStateChange) return;
    if (!isWeaponBlock(this.selectedBlock) || this.heldFurnitureId !== null || this.activeVehicle) {
      if (this.weaponLastEmitKey !== 'none') {
        this.weaponLastEmitKey = 'none';
        this.callbacks.onWeaponStateChange(null);
      }
      return;
    }
    const spec = this.getWeaponSpec(this.selectedBlock);
    const ammo = this.weaponAmmo[this.selectedBlock] ?? spec.maxAmmo;
    const hm = this.weaponHitMarkerTimer > 0 ? this.weaponHitMarker : 'none';
    const key = `${this.selectedBlock}|${ammo}|${this.weaponReloadTimer > 0 ? 1 : 0}|${this.weaponAds ? 1 : 0}|${hm}|${this.weaponRobTarget?.id ?? ''}`;
    if (!force && key === this.weaponLastEmitKey) return;
    this.weaponLastEmitKey = key;
    this.callbacks.onWeaponStateChange({
      weaponId: this.selectedBlock,
      name: BLOCKS[this.selectedBlock]?.name ?? 'Arma',
      ammo,
      maxAmmo: spec.maxAmmo,
      reloading: this.weaponReloadTimer > 0,
      ads: this.weaponAds,
      hitMarker: hm,
      spread: this.weaponRecoil + (this.weaponAds ? 0 : 0.25),
      robTarget: this.weaponRobTarget,
    });
  }

  private lastActiveTvDefMap = new Map<string, string>();

  private lastActiveTvDef(uid: string) {
    const fid = this.lastActiveTvDefMap.get(uid);
    return fid ? FURNITURE_BY_ID[fid] : undefined;
  }

  public closeTvRemote(): void {
    if (this.tvZoomLevel !== 0) {
      this.tvZoomLevel = 0;
      this.callbacks.onTvZoomChange?.(0);
    }
    if (!this.activeTvUid) return;
    this.activeTvUid = null;
    this.callbacks.onTvRemoteChange?.(null);
  }

  public toggleActiveTvPower(): void {
    if (!this.activeTvUid) return;
    const st = this.furnitureManager.toggleTvPower(this.activeTvUid);
    if (!st) return;
    soundManager.playTvPower(st.tvOn);
    this.callbacks.onToast?.(st.tvOn ? `Multi · Roku TV ligada` : 'Smart TV desligada');
    this.emitTvRemoteState(this.activeTvUid);
    this.updateTvScreenProjection();
  }

  public selectActiveTvChannel(channel: number): void {
    if (!this.activeTvUid) return;
    const st = this.furnitureManager.setTvChannel(this.activeTvUid, channel);
    if (!st) return;
    soundManager.playTvChannel();
    this.callbacks.onToast?.(`Canal: ${TV_CHANNELS[st.channel]?.name ?? ''}`);
    this.emitTvRemoteState(this.activeTvUid);
  }

  public cycleActiveTvChannel(dir: 1 | -1): void {
    if (!this.activeTvUid) return;
    const curr = this.furnitureManager.getMediaState(this.activeTvUid);
    if (!curr) return;
    this.selectActiveTvChannel(curr.channel + dir);
  }

  public adjustActiveTvVolume(delta: number): void {
    if (!this.activeTvUid) return;
    const st = this.furnitureManager.adjustTvVolume(this.activeTvUid, delta);
    if (!st) return;
    soundManager.playRemoteClick();
    this.emitTvRemoteState(this.activeTvUid);
    this.updateTvScreenProjection();
  }

  public setActiveTvVolume(value: number): void {
    if (!this.activeTvUid) return;
    const curr = this.furnitureManager.getMediaState(this.activeTvUid);
    if (!curr) return;
    this.furnitureManager.adjustTvVolume(this.activeTvUid, value - curr.volume);
    this.emitTvRemoteState(this.activeTvUid);
    this.updateTvScreenProjection();
  }

  public cycleActiveTvLed(): void {
    if (!this.activeTvUid) return;
    const res = this.furnitureManager.cyclePanelLed(this.activeTvUid);
    if (!res) return;
    soundManager.playLedToggle();
    this.callbacks.onToast?.(res.label);
    this.emitTvRemoteState(this.activeTvUid);
  }

  private interactWithFurniture(hit: FurnitureRaycastHit): void {
    const def = FURNITURE_BY_ID[hit.furnitureId];
    if (!def) return;

    this.swingTimer = 0.7;
    if (def.id === BEIGE_SOFA_ID && hit.partKey === 'pillow') {
      const res = this.furnitureManager.interactBeigeSofaPart(hit.uid, hit.partKey);
      if (res) {
        soundManager.playFabricSway();
        this.callbacks.onToast?.(res.msg);
      }
      return;
    }
    if (def.id === DOUBLE_BOX_BED_ID && (hit.partKey === 'pillow' || hit.partKey === 'blanket')) {
      const res = this.furnitureManager.interactDoubleBoxBedPart(hit.uid, hit.partKey);
      if (res) {
        soundManager.playFabricSway();
        this.callbacks.onToast?.(res.msg);
      }
      return;
    }
    if (def.seat) {
      if (def.id === ROCKING_CHAIR_ID) {
        this.furnitureManager.kickRockingChair(hit.uid);
      }
      this.sitOnFurniture(hit.uid, hit.hitX, hit.hitY, hit.hitZ);
      return;
    }

    if (def.hasScreen) {
      this.lastActiveTvDefMap.set(hit.uid, def.id);
      const prev = this.furnitureManager.getMediaState(hit.uid);
      if (this.activeTvUid === hit.uid && prev?.tvOn) {
        this.emitTvRemoteState(hit.uid);
        this.callbacks.onToast?.('Use o controle Roku ao lado (botão vermelho para desligar)');
      } else {
        this.furnitureManager.ensureTvOn(hit.uid);
        this.activeTvUid = hit.uid;
        soundManager.playTvPower(true);
        this.callbacks.onToast?.(`${def.name} • Multi · Roku TV`);
        this.emitTvRemoteState(hit.uid);
      }
      return;
    }

    if (def.hasLed) {
      const res = this.furnitureManager.cyclePanelLed(hit.uid);
      if (res) {
        soundManager.playLedToggle();
        this.callbacks.onToast?.(`${def.name}: ${res.label}`);
      }
      return;
    }

    if (def.interactiveKind === 'note') {
      const idx = this.furnitureNoteIdx % NOTE_NAMES.length;
      this.furnitureNoteIdx = (this.furnitureNoteIdx + 1) % NOTE_NAMES.length;
      soundManager.playNote(idx);
      this.callbacks.onToast?.(`♪ ${def.name}: ${NOTE_NAMES[idx]}`);
    } else if (def.interactiveKind === 'lamp') {
      soundManager.playClick();
      this.callbacks.onToast?.(`💡 ${def.name}`);
    } else if (def.interactiveKind === 'water') {
      soundManager.playWaterPour();
      this.callbacks.onToast?.(
        def.id === 'water_cooler' ? 'Água gelada servida!' : `💧 ${def.name}`
      );
    } else if (def.id === 'red_kitchen_set') {
      const res = this.furnitureManager.toggleKitchenPart(hit.uid, hit.partKey);
      if (res) {
        if (res.soundType === 'fridge') soundManager.playApplianceBeep();
        else if (res.soundType === 'drawer') soundManager.playSelect();
        else soundManager.playChestOpen(res.open);
        this.callbacks.onToast?.(`${res.label}: ${res.open ? 'aberto' : 'fechado'}`);
      } else {
        this.callbacks.onToast?.('Toque em qualquer porta ou gaveta para abrir/fechar');
      }
    } else if (def.id === 'stove_gas_set') {
      const res = this.furnitureManager.toggleStovePart(hit.uid, hit.partKey);
      if (res) {
        if (res.kind === 'valve') soundManager.playGasValve(res.msg.includes('ABERTO'));
        else if (res.kind === 'spark') soundManager.playGasSpark(res.msg.includes('aces'));
        else if (res.kind === 'dry') soundManager.playGasSpark(false);
        else soundManager.playChestOpen(res.msg.includes('aberta'));
        this.callbacks.onToast?.(res.msg);
      } else {
        this.callbacks.onToast?.('Toque nas bocas, acendedor, tampa, forno ou botijão!');
      }
    } else if (def.id === 'pc_gamer_setup') {
      const wasOn = this.furnitureManager.isPcPowered(hit.uid);
      if (!wasOn) {
        this.furnitureManager.setPcPowered(hit.uid, true);
        soundManager.playTvPower(true);
        this.callbacks.onToast?.('Ligando PC Gamer • Windows 10 + RGB ON!');
      } else {
        soundManager.playSelect();
      }
      this.focusPc(hit.uid, !wasOn);
    } else if (MICROWAVE_CORNER_IDS.has(def.id)) {
      const res = this.furnitureManager.interactCornerPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'door') soundManager.playChestOpen(Boolean(res.flag));
        else if (res.sound === 'drawer') soundManager.playSelect();
        else if (res.sound === 'beep') soundManager.playApplianceBeep();
        else if (res.sound === 'coffee') soundManager.playCoffeeBrew(Boolean(res.flag));
        else if (res.sound === 'roll') soundManager.playCasterRoll();
        else if (res.sound === 'fabric') soundManager.playFabricSway();
        else if (res.sound === 'spark') soundManager.playGasSpark(Boolean(res.flag));
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (LAUNDRY_CORNER_IDS.has(def.id)) {
      const res = this.furnitureManager.interactLaundryPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'washer') soundManager.playWasherStart(Boolean(res.flag));
        else if (res.sound === 'lid') soundManager.playChestOpen(Boolean(res.flag));
        else if (res.sound === 'snap') soundManager.playPlasticSnap(Boolean(res.flag));
        else if (res.sound === 'tool') soundManager.playToolClink();
        else if (res.sound === 'knob') soundManager.playApplianceBeep();
        else soundManager.playFabricSway();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (PARROT_CAGE_IDS.has(def.id)) {
      const res = this.furnitureManager.interactParrotCagePart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'squawk') soundManager.playParrotSquawk(0.9);
        else if (res.sound === 'whistle') soundManager.playParrotWhistle(0.9);
        else if (res.sound === 'talk') soundManager.playParrotTalk(0.95);
        else if (res.sound === 'flutter') soundManager.playParrotFlutter(0.9);
        else if (res.sound === 'peck') soundManager.playParrotPeck(0.9);
        else if (res.sound === 'door') soundManager.playCageDoor(Boolean(res.flag));
        else if (res.sound === 'water') soundManager.playWaterPour();
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (GRANITE_FRUTEIRA_IDS.has(def.id)) {
      const res = this.furnitureManager.interactFruteiraPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'crinkle') soundManager.playPlasticCrinkle();
        else if (res.sound === 'drawer') soundManager.playFabricSway();
        else if (res.sound === 'bottle') soundManager.playHollowBottle();
        else if (res.sound === 'snap') soundManager.playPlasticSnap(true);
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (KITCHEN_SINK_5_IDS.has(def.id)) {
      const res = this.furnitureManager.interactKitchenSinkPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'faucet') soundManager.playSinkFaucet(Boolean(res.flag));
        else if (res.sound === 'clatter') soundManager.playDishClatter();
        else if (res.sound === 'wash') soundManager.playDishWash();
        else if (res.sound === 'door') soundManager.playDoor(Boolean(res.flag));
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (def.id === MARBLE_TABLE_ID) {
      const res = this.furnitureManager.interactMarbleDiningPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'pour') soundManager.playWaterPour();
        else if (res.sound === 'flower') soundManager.playFabricSway();
        else if (res.sound === 'glass') soundManager.playDishClatter();
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (TV_RACK_CLUTTER_IDS.has(def.id)) {
      const res = this.furnitureManager.interactTvRackPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'door') soundManager.playDoor(Boolean(res.flag));
        else if (res.sound === 'crinkle') soundManager.playPlasticCrinkle();
        else if (res.sound === 'fabric') soundManager.playFabricSway();
        else if (res.sound === 'clatter') soundManager.playDishClatter();
        else if (res.sound === 'snap') soundManager.playPlasticSnap(true);
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (SANTA_FLOOR_RACK_IDS.has(def.id)) {
      const res = this.furnitureManager.interactSantaFloorRackPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'jingle') soundManager.playNote(9);
        else if (res.sound === 'crinkle') soundManager.playPlasticCrinkle();
        else if (res.sound === 'fabric') soundManager.playFabricSway();
        else if (res.sound === 'clatter') soundManager.playDishClatter();
        else if (res.sound === 'snap') soundManager.playPlasticSnap(true);
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (DARK_WARDROBE_IDS.has(def.id)) {
      const res = this.furnitureManager.interactDarkWardrobePart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'door') soundManager.playDoor(Boolean(res.flag));
        else if (res.sound === 'drawer') soundManager.playFabricSway();
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (PEDESTAL_FAN_IDS.has(def.id)) {
      const res = this.furnitureManager.interactPedestalFanPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'snap') soundManager.playPlasticSnap(Boolean(res.flag));
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (SONY_RACK_IDS.has(def.id)) {
      const res = this.furnitureManager.interactSonyRackPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'door') soundManager.playDoor(Boolean(res.flag));
        else if (res.sound === 'drawer' || res.sound === 'fabric') soundManager.playFabricSway();
        else if (res.sound === 'clatter') soundManager.playDishClatter();
        else if (res.sound === 'snap') soundManager.playPlasticSnap(Boolean(res.flag));
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
        if (res.openRemote) {
          sonyAudioEngine.setActiveRack(hit.uid);
          this.callbacks.onSonyRemoteOpen?.();
        }
      }
    } else if (SUNFLOWER_VASE_IDS.has(def.id)) {
      const res = this.furnitureManager.interactSunflowerVasePart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'fabric') soundManager.playFabricSway();
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (TABLE_FAN_IDS.has(def.id)) {
      const res = this.furnitureManager.interactTableFanPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'snap') soundManager.playPlasticSnap(Boolean(res.flag));
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (IRON_GATE_IDS.has(def.id)) {
      const res = this.furnitureManager.interactIronGatePart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'door') soundManager.playDoor(Boolean(res.flag));
        else if (res.sound === 'snap') soundManager.playPlasticSnap(Boolean(res.flag));
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (BRISANET_WIFI_IDS.has(def.id)) {
      const res = this.furnitureManager.interactBrisanetWifiPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'snap') soundManager.playPlasticSnap(Boolean(res.flag));
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (CURTAIN_IDS.has(def.id)) {
      const res = this.furnitureManager.interactCurtainPart(hit.uid, hit.partKey);
      if (res) {
        soundManager.playFabricSway();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (WALL_SHELF_CLUTTER_IDS.has(def.id)) {
      const res = this.furnitureManager.interactWallShelfPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'fabric') soundManager.playFabricSway();
        else if (res.sound === 'snap') soundManager.playPlasticSnap(Boolean(res.flag));
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (BATHROOM_REAL_IDS.has(def.id)) {
      if (def.id === BATH_TOILET_ID && hit.partKey === 'seat') {
        this.sitOnFurniture(hit.uid, hit.hitX, hit.hitY, hit.hitZ);
        return;
      }
      const res = this.furnitureManager.interactBathroomPart(hit.uid, hit.partKey);
      if (res) {
        if (res.sound === 'water') soundManager.playWaterPour();
        else if (res.sound === 'fabric') soundManager.playFabricSway();
        else if (res.sound === 'plastic') soundManager.playPlasticSnap(Boolean(res.flag));
        else soundManager.playSelect();
        this.callbacks.onToast?.(res.msg);
      }
    } else if (def.interactiveKind === 'appliance') {
      soundManager.playApplianceBeep();
      const applianceMsg: Record<string, string> = {
        fridge: 'Geladeira aberta!',
        stove: 'Fogão ligado!',
        microwave: 'Micro-ondas ligado: bip!',
        washer: 'Máquina de lavar ligada!',
        game_console: 'Console ligado! Pronto para jogar',
      };
      this.callbacks.onToast?.(applianceMsg[def.id] ?? `${def.name} acionado!`);
    } else {
      soundManager.playSelect();
      this.callbacks.onToast?.(`${def.name} (Segurar: remover · Shift+Dir: girar)`);
    }
  }

  private handleContextUseOrPlace(target: CombinedTarget, bypassInteract: boolean): void {
    if (target.kind === 'none') return;
    this.beginUndoAction(false);
    try {
      this.handleContextUseOrPlaceInner(target, bypassInteract);
    } finally {
      this.finishUndoAction();
    }
  }

  private handleContextUseOrPlaceInner(target: CombinedTarget, bypassInteract: boolean): void {
    if (target.kind === 'none') return;

    // Separate Furniture Placement Mode
    if (this.heldFurnitureId) {
      if (
        !bypassInteract &&
        target.kind === 'voxel' &&
        BLOCKS[target.voxel.blockId]?.interactive === 'door'
      ) {
        this.interactWithBlockAtHit(target.voxel);
        return;
      }
      if (bypassInteract && target.kind === 'furniture') {
        this.captureFurnitureBefore();
        const updated = this.furnitureManager.rotateFurniture(target.furn.uid, Math.PI / 4);
        const def = FURNITURE_BY_ID[target.furn.furnitureId];
        if (updated && def) {
          this.captureFurnitureAfter();
          soundManager.playChisel();
          this.callbacks.onToast?.(`${def.name} girado`);
        }
        return;
      }
      const placement = this.computeFurniturePlacement(target);
      if (!placement) return;
      if (!placement.valid) {
        this.callbacks.onToast?.('Afaste-se um pouco para posicionar o móvel');
        return;
      }
      this.captureFurnitureBefore();
      const placed = this.furnitureManager.placeFurniture(
        this.heldFurnitureId,
        placement.x,
        placement.y,
        placement.z,
        placement.yaw
      );
      if (placed) {
        let pairedMsg = '';
        if (this.heldFurnitureId === SONY_RACK_ID) {
          const snap = this.furnitureManager.findSonyRackTvSnap(
            placement.x,
            placement.y,
            placement.z
          );
          if (snap) {
            this.furnitureManager.liftPairedTvPanel(snap.tvUid, placement.y);
            pairedMsg = ' · Encaixado com Painel Ripado + TV 75"!';
          }
        } else if (this.heldFurnitureId === IRON_GATE_ID) {
          this.furnitureManager.refreshIronGate(placed.uid);
          const snap = this.furnitureManager.findIronGateWallSnap(
            placement.x,
            placement.y,
            placement.z,
            placement.yaw
          );
          if (snap?.snapped) {
            pairedMsg = ' · Conectada às paredes sem espaço!';
          }
        } else if (this.heldFurnitureId === CURTAIN_ID) {
          const info = this.furnitureManager.refreshCurtain(placed.uid);
          if (info && info.kind !== 'livre') {
            pairedMsg = ` · Ajustada à ${info.kind} (${info.width.toFixed(1).replace('.', ',')}×${info.height.toFixed(1).replace('.', ',')}m)!`;
          }
        }
        this.captureFurnitureAfter();
        const def = FURNITURE_BY_ID[this.heldFurnitureId];
        soundManager.playPlace(
          def?.interactiveKind === 'stone' || def?.interactiveKind === 'water'
            ? BlockId.STONE
            : BlockId.PLANKS
        );
        this.callbacks.onToast?.(`${def?.name ?? 'Móvel'} colocado${pairedMsg}`);
      }
      return;
    }

    // Standard Furniture Interaction / Rotation when holding blocks
    if (target.kind === 'furniture') {
      if (this.adjustMode || bypassInteract) {
        this.captureFurnitureBefore();
        const updated = this.furnitureManager.rotateFurniture(target.furn.uid, Math.PI / 4);
        const def = FURNITURE_BY_ID[target.furn.furnitureId];
        if (updated && def) {
          this.captureFurnitureAfter();
          this.swingTimer = 0.85;
          soundManager.playChisel();
          this.callbacks.onToast?.(`${def.name} girado`);
        }
      } else {
        this.interactWithFurniture(target.furn);
      }
      return;
    }

    const hit = target.voxel;
    if (!hit.hit) return;

    if (this.selectedBlock === BlockId.TROWEL) {
      this.useTrowelAtHit(hit);
      return;
    }

    if (this.selectedBlock === BlockId.PAINT_ROLLER) {
      this.usePaintRollerAtHit(hit);
      return;
    }

    if (this.adjustMode || bypassInteract) {
      if (this.adjustBlockAtHit(hit)) {
        return;
      }
      if (this.adjustMode) {
        if (this.interactWithBlockAtHit(hit)) return;
        this.callbacks.onToast?.('Esse bloco não pode ser girado');
        return;
      }
    }

    // Clicking the outer side jamb of a closed door while holding a solid building block places next to the door
    const hitDef = BLOCKS[hit.blockId];
    const selDef = BLOCKS[this.selectedBlock];
    let placeAgainstDoorJamb = false;
    if (
      hitDef?.interactive === 'door' &&
      hit.ny === 0 &&
      selDef &&
      !selDef.isTool &&
      selDef.solid &&
      selDef.specialShape !== 'door' &&
      selDef.specialShape !== 'ceramic'
    ) {
      const doorMeta = unpackMeta(this.world.getBlockMeta(hit.bx, hit.by, hit.bz));
      if (!doorMeta.open) {
        placeAgainstDoorJamb = doorMeta.rot % 2 === 0 ? Math.abs(hit.nx) > 0.5 : Math.abs(hit.nz) > 0.5;
      }
    }

    if (!bypassInteract && !placeAgainstDoorJamb && this.interactWithBlockAtHit(hit)) {
      return;
    }
    this.placeBlockAtHit(hit);
  }

  private useTrowelAtHit(hit: RaycastHit): void {
    const faceDir = normalToFaceDir(hit.nx, hit.ny, hit.nz);
    const hitPoint =
      hit.hitX !== undefined && hit.hitY !== undefined && hit.hitZ !== undefined
        ? { hitX: hit.hitX, hitY: hit.hitY, hitZ: hit.hitZ, nx: hit.nx, ny: hit.ny, nz: hit.nz }
        : undefined;
    const res = this.world.plasterBlockFace(hit.bx, hit.by, hit.bz, faceDir, hitPoint);
    if (res === 'plastered' || res === 'replastered') {
      this.swingTimer = 1.0;
      soundManager.playPlaster();
      this.spawnBreakParticles(hit.bx, hit.by, hit.bz, '#cbc5b9');
      this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
      this.callbacks.onToast?.(
        res === 'replastered'
          ? `Reboco reaplicado (${FACE_DIR_LABELS[faceDir]})`
          : `Reboco aplicado (${FACE_DIR_LABELS[faceDir]})`
      );
    } else if (res === 'already') {
      this.callbacks.onToast?.(`Este lado (${FACE_DIR_LABELS[faceDir]}) já está rebocado`);
    } else {
      this.callbacks.onToast?.('Não é possível rebocar este bloco');
    }
  }

  private usePaintRollerAtHit(hit: RaycastHit): void {
    const faceDir = normalToFaceDir(hit.nx, hit.ny, hit.nz);
    const hitPoint =
      hit.hitX !== undefined && hit.hitY !== undefined && hit.hitZ !== undefined
        ? { hitX: hit.hitX, hitY: hit.hitY, hitZ: hit.hitZ, nx: hit.nx, ny: hit.ny, nz: hit.nz }
        : undefined;
    const res = this.world.paintBlockFace(hit.bx, hit.by, hit.bz, faceDir, this.paintColor, hitPoint);
    if (res === 'painted') {
      this.swingTimer = 1.0;
      soundManager.playPaint();
      this.spawnBreakParticles(hit.bx, hit.by, hit.bz, this.paintColor);
      this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
      this.callbacks.onToast?.(`Lado pintado (${FACE_DIR_LABELS[faceDir]})`);
    } else if (res === 'needs_plaster') {
      soundManager.playClick();
      this.callbacks.onToast?.('Reboque esse lado primeiro com a Colher de Pedreiro!');
    } else {
      this.callbacks.onToast?.('Não é possível pintar este bloco');
    }
  }

  private adjustBlockAtHit(hit: RaycastHit): boolean {
    if (!hit.hit) return false;
    const { bx, by, bz, blockId } = hit;
    const def = BLOCKS[blockId];
    if (!def) return false;

    const currentMeta = this.world.getBlockMeta(bx, by, bz);
    const { shape: curShape, rot: curRot, open: curOpen, topHalf, nibSide: curNibSide, nibSize: curNibSize } = unpackMeta(currentMeta);

    // Rotate 2-block-tall Door cleanly (both halves)
    if (def.specialShape === 'door') {
      const nextRot = ((curRot + 1) % 4) as BlockRotation;
      this.world.setBlockMetaAndUpdate(bx, by, bz, packMeta(curShape, nextRot, curOpen, topHalf));
      const partnerY = topHalf ? by - 1 : by + 1;
      if (this.world.getBlock(bx, partnerY, bz) === blockId) {
        const pMeta = unpackMeta(this.world.getBlockMeta(bx, partnerY, bz));
        this.world.setBlockMetaAndUpdate(
          bx,
          partnerY,
          bz,
          packMeta(pMeta.shape, nextRot, curOpen, !topHalf)
        );
      }
      this.swingTimer = 1.0;
      soundManager.playChisel();
      this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
      this.callbacks.onToast?.(`Porta girada (${nextRot * 90}°)`);
      return true;
    }

    // Rotate Window frame cleanly (3-block Veneziana explains it adapts to wall hole)
    if (def.specialShape === 'window') {
      if (blockId === BlockId.VENEZIANA_WINDOW_3) {
        this.callbacks.onToast?.('A Janela Veneziana 3 blocos já se alinha automaticamente à parede.');
        return true;
      }
      const nextRot = ((curRot + 1) % 4) as BlockRotation;
      if (this.world.setBlockMetaAndUpdate(bx, by, bz, packMeta(curShape, nextRot, false, false))) {
        this.swingTimer = 1.0;
        soundManager.playChisel();
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
        this.callbacks.onToast?.(`Janela girada (${nextRot * 90}°)`);
      }
      return true;
    }

    if (!def.sculptable) return false;

    // Respect explicit FULL (Normal) selection when adjusting non-rotatable sculpted blocks,
    // and apply current thin/center settings to slabs and lying pillars.
    const holdingDef = BLOCKS[this.selectedBlock];
    const targetShape: BlockShapeType = holdingDef?.sculptable ? this.sculptShape : curShape;
    const targetDef = SHAPE_MAP[targetShape];
    const isSlabOrPillar =
      targetShape === BlockShape.SLAB_BOTTOM ||
      targetShape === BlockShape.SLAB_TOP ||
      targetShape === BlockShape.PILLAR;
    const nextOpen = isSlabOrPillar ? this.slabThin : false;
    const nextTopHalf =
      (targetShape === BlockShape.SLAB_BOTTOM || targetShape === BlockShape.PILLAR) &&
      this.slabThin &&
      this.slabCenter;

    let nextRot: BlockRotation =
      this.sculptRotationMode !== 'auto' ? this.sculptRotationMode : yawToRotation(this.yaw);
    let nextNibSide: NibSide = this.nibSideMode !== 'auto' ? this.nibSideMode : curNibSide;
    const nextNibSize: NibSizeIndex = targetShape === BlockShape.BONECA ? this.nibSize : curNibSize;

    if (targetShape === BlockShape.BONECA && curShape === BlockShape.BONECA) {
      if (this.nibSize !== curNibSize) {
        nextRot = curRot;
      } else if (curNibSide === 'left') {
        nextRot = curRot;
        nextNibSide = 'right';
      } else if (curNibSide === 'right') {
        nextRot = curRot;
        nextNibSide = 'both';
      } else {
        nextRot = ((curRot + 1) % 4) as BlockRotation;
        nextNibSide = 'left';
      }
    } else if (!targetDef.rotatable || (targetShape === BlockShape.PILLAR && !nextOpen)) {
      nextRot = 0;
    } else if (curShape === targetShape) {
      nextRot = ((curRot + 1) % 4) as BlockRotation;
    }

    const nextMeta = packMeta(targetShape, nextRot, nextOpen, nextTopHalf, nextNibSide, nextNibSize);
    if (this.world.setBlockMetaAndUpdate(bx, by, bz, nextMeta)) {
      this.swingTimer = 1.0;
      soundManager.playChisel();
      this.spawnBreakParticles(bx, by, bz, def.particleColor);
      this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
      if (targetShape === BlockShape.BONECA) {
        const sideLabel = nextNibSide === 'both' ? 'Ambos' : nextNibSide === 'right' ? 'Dir' : 'Esq';
        const sizeLabel = NIB_SIZE_OPTIONS[nextNibSize]?.label ?? '1/2';
        this.callbacks.onToast?.(`Boneca (${sideLabel} · ${sizeLabel} · ${nextRot * 90}°)`);
      } else if (targetShape === BlockShape.SLAB_BOTTOM || targetShape === BlockShape.SLAB_TOP) {
        const lbl = !nextOpen
          ? targetShape === BlockShape.SLAB_TOP
            ? 'Laje Meia ↑'
            : 'Laje Meia ↓'
          : targetShape === BlockShape.SLAB_TOP
            ? 'Laje Fina ↑'
            : nextTopHalf
              ? 'Laje Fina Meio'
              : 'Laje Fina ↓';
        this.callbacks.onToast?.(lbl);
      } else if (targetShape === BlockShape.PILLAR) {
        this.callbacks.onToast?.(nextOpen ? `Pilar Deitado (${nextRot * 90}°)` : 'Pilar em pé');
      } else {
        const rotLabel = targetDef.rotatable ? ` (${nextRot * 90}°)` : '';
        this.callbacks.onToast?.(`${targetDef.name}${rotLabel}`);
      }
      return true;
    }
    return false;
  }

  private interactWithBlockAtHit(hit: RaycastHit): boolean {
    if (!hit.hit) return false;
    const def = BLOCKS[hit.blockId];
    if (!def?.interactive) return false;

    const { bx, by, bz, blockId } = hit;
    this.swingTimer = 0.85;

    switch (def.interactive) {
      case 'tnt':
        this.igniteTnt(bx, by, bz, 2.2);
        return true;

      case 'lamp': {
        if (blockId === BlockId.WALL_SWITCH) {
          const switchKey = makeBlockKey(bx, by, bz);
          let circuit = this.circuits.get(switchKey);
          if (!circuit) {
            const nearest = this.world.findNearestCeilingLamp(bx + 0.5, by + 0.5, bz + 0.5);
            if (!nearest) {
              soundManager.playClick();
              this.callbacks.onToast?.('Primeiro coloque uma Lâmpada de Teto!');
              return true;
            }
            circuit = {
              switchKey,
              lampKey: makeBlockKey(nearest[0], nearest[1], nearest[2]),
              wired: false,
              on: false,
            };
            this.circuits.set(switchKey, circuit);
            saveElectricalCircuits(this.circuits);
          }

          // Check if linked lamp still exists
          const [lx, ly, lz] = parseBlockKey(circuit.lampKey);
          if (this.world.getBlock(lx, ly, lz) !== BlockId.CEILING_LAMP) {
            const replacement = this.world.findNearestCeilingLamp(bx + 0.5, by + 0.5, bz + 0.5);
            if (!replacement) {
              soundManager.playClick();
              this.callbacks.onToast?.('Nenhuma Lâmpada de Teto encontrada! Coloque uma no teto.');
              return true;
            }
            circuit.lampKey = makeBlockKey(replacement[0], replacement[1], replacement[2]);
            circuit.wired = false;
            circuit.on = false;
            saveElectricalCircuits(this.circuits);
            const sm = unpackMeta(this.world.getBlockMeta(bx, by, bz));
            this.world.setBlockMetaAndUpdate(bx, by, bz, packMeta(BlockShape.FULL, sm.rot, false, false));
          }

          if (!circuit.wired) {
            soundManager.playClick();
            this.callbacks.onWiringPrompt?.({ switchKey, lampKey: circuit.lampKey });
            return true;
          }

          const nextOn = !circuit.on;
          circuit.on = nextOn;
          saveElectricalCircuits(this.circuits);

          const sm = unpackMeta(this.world.getBlockMeta(bx, by, bz));
          this.world.setBlockMetaAndUpdate(bx, by, bz, packMeta(BlockShape.FULL, sm.rot, nextOn, true));
          const [clx, cly, clz] = parseBlockKey(circuit.lampKey);
          if (this.world.getBlock(clx, cly, clz) === BlockId.CEILING_LAMP) {
            this.world.setBlockMetaAndUpdate(clx, cly, clz, packMeta(BlockShape.FULL, 0, nextOn, false));
          }

          this.syncLampLights(false);
          soundManager.playSwitchToggle(nextOn);
          this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
          this.callbacks.onToast?.(nextOn ? 'Lâmpada acesa' : 'Lâmpada apagada');
          return true;
        }

        if (blockId === BlockId.CEILING_LAMP) {
          soundManager.playClick();
          const lampKey = makeBlockKey(bx, by, bz);
          const hasSwitch = Array.from(this.circuits.values()).some((c) => c.lampKey === lampKey && c.wired);
          this.callbacks.onToast?.(
            hasSwitch
              ? 'Use o Interruptor na parede para acender/apagar'
              : 'Coloque um Interruptor c/ Tomada na parede para ligar!'
          );
          return true;
        }

        const nextId = blockId === BlockId.LAMP_OFF ? BlockId.LAMP_ON : BlockId.LAMP_OFF;
        if (this.world.setBlockAndUpdate(bx, by, bz, nextId)) {
          soundManager.playClick();
          this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
          this.callbacks.onToast?.(nextId === BlockId.LAMP_ON ? 'Lâmpada acesa' : 'Lâmpada apagada');
        }
        return true;
      }

      case 'door': {
        // 3-block Gray Louvered Veneziana Window: middle FIXED, left & right wings OPEN independently!
        if (blockId === BlockId.VENEZIANA_WINDOW_3) {
          const metaVal = this.world.getBlockMeta(bx, by, bz);
          const { shape, rot, open, topHalf } = unpackMeta(metaVal);
          if (!topHalf) {
            soundManager.playClick();
            this.callbacks.onToast?.('Folha do meio é fixa! Clique na esquerda ou direita para abrir.');
            return true;
          }
          const nextOpen = !open;
          this.world.setBlockMetaAndUpdate(bx, by, bz, packMeta(shape, rot, nextOpen, true));
          this.venezianaManager.sync(this.world.getVenezianaWindowStates());
          soundManager.playDoor(nextOpen);
          this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
          this.callbacks.onToast?.(nextOpen ? 'Folha da janela aberta' : 'Folha da janela fechada');
          return true;
        }
        if (
          blockId === BlockId.DOOR_VENEZIANA &&
          hit.hitX !== undefined &&
          hit.hitY !== undefined &&
          hit.hitZ !== undefined &&
          this.world.isHitOnDoorPostigo(bx, by, bz, hit.hitX, hit.hitY, hit.hitZ)
        ) {
          const nextPostigoOpen = this.world.togglePostigo(bx, by, bz);
          soundManager.playDoor(nextPostigoOpen);
          this.callbacks.onToast?.(
            nextPostigoOpen ? 'Janelinha da porta aberta' : 'Janelinha da porta fechada'
          );
          return true;
        }
        const metaVal = this.world.getBlockMeta(bx, by, bz);
        const { shape, rot, open, topHalf } = unpackMeta(metaVal);
        const nextOpen = !open;
        this.world.setBlockMetaAndUpdate(bx, by, bz, packMeta(shape, rot, nextOpen, topHalf));
        const partnerY = topHalf ? by - 1 : by + 1;
        if (this.world.getBlock(bx, partnerY, bz) === blockId) {
          const pMeta = unpackMeta(this.world.getBlockMeta(bx, partnerY, bz));
          this.world.setBlockMetaAndUpdate(
            bx,
            partnerY,
            bz,
            packMeta(pMeta.shape, rot, nextOpen, !topHalf)
          );
        }
        soundManager.playDoor(nextOpen);
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
        return true;
      }

      case 'chest':
        soundManager.playChestOpen(true);
        this.callbacks.onInteractBlock?.('chest', bx, by, bz);
        return true;

      case 'furnace':
      case 'crafting':
        soundManager.playClick();
        this.callbacks.onInteractBlock?.(def.interactive, bx, by, bz);
        return true;

      case 'note':
        this.callbacks.onInteractBlock?.('note', bx, by, bz);
        return true;
    }
  }

  private igniteTnt(bx: number, by: number, bz: number, delay = 2.2): void {
    const existing = this.activeTnts.find((t) => t.bx === bx && t.by === by && t.bz === bz);
    if (existing) return;

    const mat = new StandardMaterial('tnt-fuse-mat', this.scene);
    mat.diffuseColor = new Color3(1, 1, 1);
    mat.emissiveColor = new Color3(1, 0.9, 0.85);
    mat.alpha = 0.85;

    const mesh = MeshBuilder.CreateBox('tnt-fuse', { size: 1.03 }, this.scene);
    mesh.position.set(bx + 0.5, by + 0.5, bz + 0.5);
    mesh.material = mat;
    mesh.isPickable = false;

    this.activeTnts.push({ bx, by, bz, timer: delay, mesh, mat });
    soundManager.playFuse();
    this.callbacks.onToast?.('TNT acesa! Afaste-se!');
  }

  private cancelTntAt(bx: number, by: number, bz: number): void {
    const idx = this.activeTnts.findIndex((t) => t.bx === bx && t.by === by && t.bz === bz);
    if (idx !== -1) {
      const t = this.activeTnts[idx];
      t.mesh.dispose();
      t.mat.dispose();
      this.activeTnts.splice(idx, 1);
    }
  }

  private clearActiveTnts(): void {
    for (const t of this.activeTnts) {
      t.mesh.dispose();
      t.mat.dispose();
    }
    this.activeTnts = [];
  }

  private updateActiveTnts(dt: number): void {
    for (let i = this.activeTnts.length - 1; i >= 0; i--) {
      const t = this.activeTnts[i];
      if (this.world.getBlock(t.bx, t.by, t.bz) !== BlockId.TNT) {
        t.mesh.dispose();
        t.mat.dispose();
        this.activeTnts.splice(i, 1);
        continue;
      }
      t.timer -= dt;
      // Accelerating white flash before detonation
      const freq = t.timer < 0.8 ? 16 : 7;
      const pulse = Math.sin(t.timer * freq * Math.PI) > 0;
      t.mesh.setEnabled(pulse);
      const scale = 1.02 + Math.max(0, 1 - t.timer / 2.2) * 0.14;
      t.mesh.scaling.setAll(scale);

      if (t.timer <= 0) {
        t.mesh.dispose();
        t.mat.dispose();
        this.activeTnts.splice(i, 1);
        this.detonateTnt(t.bx, t.by, t.bz);
      }
    }
  }

  private detonateTnt(cx: number, cy: number, cz: number): void {
    const radius = 2.8;
    const rCeil = Math.ceil(radius);
    const edits: { wx: number; wy: number; wz: number; id: BlockIdType }[] = [];
    const chainTnts: { wx: number; wy: number; wz: number }[] = [];

    for (let dx = -rCeil; dx <= rCeil; dx++) {
      for (let dy = -rCeil; dy <= rCeil; dy++) {
        for (let dz = -rCeil; dz <= rCeil; dz++) {
          const dist = Math.hypot(dx, dy, dz);
          if (dist > radius) continue;
          const wx = cx + dx;
          const wy = cy + dy;
          const wz = cz + dz;
          const id = this.world.getBlock(wx, wy, wz);
          if (id === BlockId.AIR || !BLOCKS[id].breakable) continue;
          if (id === BlockId.TNT && (dx !== 0 || dy !== 0 || dz !== 0)) {
            chainTnts.push({ wx, wy, wz });
            continue;
          }
          edits.push({ wx, wy, wz, id: BlockId.AIR });
        }
      }
    }

    const applied = this.world.setBlocksBatch(edits);
    for (const item of applied) {
      this.callbacks.onBlockBroken?.(item.wx, item.wy, item.wz, item.prevId);
    }

    soundManager.playExplosion();
    this.spawnBreakParticles(cx, cy, cz, '#f97316');
    this.spawnBreakParticles(cx, cy + 0.5, cz, '#ef4444');
    this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);

    for (const ct of chainTnts) {
      this.igniteTnt(ct.wx, ct.wy, ct.wz, 0.25);
    }
  }

  private breakTarget(target: CombinedTarget): void {
    const startedHere = !this.strokeGrouped;
    if (startedHere) {
      this.beginUndoAction(false);
    }
    try {
      if (target.kind === 'furniture') {
        if (this.seated && this.seated.uid === target.furn.uid) {
          this.standUpFromFurniture();
        }
        if (this.activeTvUid === target.furn.uid) {
          this.closeTvRemote();
        }
        this.lastActiveTvDefMap.delete(target.furn.uid);
        this.captureFurnitureBefore();
        const def = this.furnitureManager.removeFurniture(target.furn.uid);
        if (def) {
          this.captureFurnitureAfter();
          this.swingTimer = 1.0;
          soundManager.playBreak(
            def.interactiveKind === 'stone' || def.interactiveKind === 'water'
              ? BlockId.STONE
              : BlockId.PLANKS
          );
          this.spawnBreakParticles(
            Math.floor(target.furn.hitX),
            Math.floor(target.furn.hitY),
            Math.floor(target.furn.hitZ),
            def.accentColor
          );
          this.callbacks.onToast?.(`${def.name} removido`);
        }
        return;
      }
      if (target.kind === 'voxel') {
        this.breakBlockAtHit(target.voxel);
      }
    } finally {
      this.finishUndoAction();
    }
  }

  private breakBlockAtHit(hit: RaycastHit): void {
    if (!hit.hit) return;
    const { bx, by, bz, blockId } = hit;
    if (by <= GROUND_BEDROCK_Y || !BLOCKS[blockId]?.breakable) return;

    if (hit.hitX !== undefined && hit.hitY !== undefined && hit.hitZ !== undefined) {
      const removedId = this.world.removeFillPieceAtPoint(
        bx,
        by,
        bz,
        hit.hitX,
        hit.hitY,
        hit.hitZ,
        hit.nx,
        hit.ny,
        hit.nz
      );
      if (removedId !== null) {
        this.swingTimer = 1.0;
        soundManager.playBreak(removedId);
        this.spawnBreakParticles(bx, by, bz, BLOCKS[removedId]?.particleColor ?? '#cbd5e1');
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
        this.callbacks.onToast?.('Preenchimento removido');
        return;
      }
    }

    if (blockId === BlockId.TNT) {
      this.cancelTntAt(bx, by, bz);
    }

    const isDoor = BLOCKS[blockId].specialShape === 'door';
    const doorMeta = isDoor ? unpackMeta(this.world.getBlockMeta(bx, by, bz)) : null;
    const isVen3 = blockId === BlockId.VENEZIANA_WINDOW_3;
    const venMeta = isVen3 ? unpackMeta(this.world.getBlockMeta(bx, by, bz)) : null;

    if (this.world.setBlockAndUpdate(bx, by, bz, BlockId.AIR)) {
      if (
        blockId === BlockId.IRON_BARS &&
        this.npcCity3D?.isPlayerJailed() &&
        this.npcCity3D.isInsideDelegaciaCellZone(bx, bz)
      ) {
        this.npcCity3D.penalizeEscapeAttempt();
      }
      this.furnitureManager.refreshIronGatesNear(bx, by, bz);
      this.furnitureManager.refreshCurtainsNear(bx, by, bz);
      if (isDoor && doorMeta) {
        const partnerY = doorMeta.topHalf ? by - 1 : by + 1;
        if (this.world.getBlock(bx, partnerY, bz) === blockId) {
          this.world.setBlockAndUpdate(bx, partnerY, bz, BlockId.AIR);
        }
      }
      if (isVen3 && venMeta) {
        const [dxL, , dzL] = rotateLocalDir(-1, 0, 0, venMeta.rot);
        const sdx = Math.round(dxL);
        const sdz = Math.round(dzL);
        let cx = bx;
        let cz = bz;
        if (venMeta.topHalf) {
          if (
            this.world.getBlock(bx + sdx, by, bz + sdz) === BlockId.VENEZIANA_WINDOW_3 &&
            !unpackMeta(this.world.getBlockMeta(bx + sdx, by, bz + sdz)).topHalf
          ) {
            cx = bx + sdx;
            cz = bz + sdz;
          } else if (
            this.world.getBlock(bx - sdx, by, bz - sdz) === BlockId.VENEZIANA_WINDOW_3 &&
            !unpackMeta(this.world.getBlockMeta(bx - sdx, by, bz - sdz)).topHalf
          ) {
            cx = bx - sdx;
            cz = bz - sdz;
          }
        }
        for (const step of [-1, 0, 1]) {
          const px = cx + sdx * step;
          const pz = cz + sdz * step;
          if (this.world.getBlock(px, by, pz) === BlockId.VENEZIANA_WINDOW_3) {
            this.world.setBlockAndUpdate(px, by, pz, BlockId.AIR);
          }
        }
        this.venezianaManager.sync(this.world.getVenezianaWindowStates());
      }
      if (blockId === BlockId.WALL_SWITCH) {
        const sKey = makeBlockKey(bx, by, bz);
        const c = this.circuits.get(sKey);
        if (c) {
          const [lx, ly, lz] = parseBlockKey(c.lampKey);
          if (this.world.getBlock(lx, ly, lz) === BlockId.CEILING_LAMP) {
            this.world.setBlockMetaAndUpdate(lx, ly, lz, packMeta(BlockShape.FULL, 0, false, false));
          }
          this.circuits.delete(sKey);
          saveElectricalCircuits(this.circuits);
          this.syncLampLights(false);
        }
      } else if (blockId === BlockId.CEILING_LAMP) {
        const lKey = makeBlockKey(bx, by, bz);
        let changed = false;
        for (const [sKey, c] of this.circuits.entries()) {
          if (c.lampKey === lKey) {
            const [sx, sy, sz] = parseBlockKey(sKey);
            if (this.world.getBlock(sx, sy, sz) === BlockId.WALL_SWITCH) {
              const sm = unpackMeta(this.world.getBlockMeta(sx, sy, sz));
              this.world.setBlockMetaAndUpdate(sx, sy, sz, packMeta(BlockShape.FULL, sm.rot, false, false));
            }
            this.circuits.delete(sKey);
            changed = true;
          }
        }
        if (changed) saveElectricalCircuits(this.circuits);
        this.syncLampLights(false);
      }

      this.swingTimer = 1.0;
      soundManager.playBreak(blockId);
      this.spawnBreakParticles(bx, by, bz, BLOCKS[blockId].particleColor);
      this.callbacks.onBlockBroken?.(bx, by, bz, blockId);
      this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
    }
  }

  private isOverlappingPlayer(x: number, y: number, z: number, height = 1): boolean {
    return (
      x < this.pos.x + PLAYER_HALF_W &&
      x + 1 > this.pos.x - PLAYER_HALF_W &&
      y < this.pos.y + PLAYER_HEIGHT &&
      y + height > this.pos.y &&
      z < this.pos.z + PLAYER_HALF_W &&
      z + 1 > this.pos.z - PLAYER_HALF_W
    );
  }

  private doesPlacedShapeOverlapPlayer(
    tx: number,
    ty: number,
    tz: number,
    shape: BlockShapeType,
    rot: BlockRotation,
    nibSide: NibSide,
    nibSize: NibSizeIndex
  ): boolean {
    const pMinX = this.pos.x - PLAYER_HALF_W;
    const pMaxX = this.pos.x + PLAYER_HALF_W;
    const pMinY = this.pos.y + 0.02;
    const pMaxY = this.pos.y + PLAYER_HEIGHT - 0.02;
    const pMinZ = this.pos.z - PLAYER_HALF_W;
    const pMaxZ = this.pos.z + PLAYER_HALF_W;

    let boxes = [];
    if (shape === BlockShape.BONECA) {
      const align = this.world.getWallAlignmentForOpening(tx, ty, tz, rot, false, false);
      boxes = getBonecaLocalBoxes(rot, align, nibSide, nibSize);
    } else {
      const isThin =
        (shape === BlockShape.SLAB_BOTTOM ||
          shape === BlockShape.SLAB_TOP ||
          shape === BlockShape.PILLAR) &&
        this.slabThin;
      const isCenter =
        (shape === BlockShape.SLAB_BOTTOM || shape === BlockShape.PILLAR) &&
        this.slabThin &&
        this.slabCenter;
      boxes = getLocalColliders(shape, rot, undefined, isThin, 'center', nibSide, nibSize, undefined, isCenter);
    }

    for (const b of boxes) {
      if (
        tx + b.minX < pMaxX &&
        tx + b.maxX > pMinX &&
        ty + b.minY < pMaxY &&
        ty + b.maxY > pMinY &&
        tz + b.minZ < pMaxZ &&
        tz + b.maxZ > pMinZ
      ) {
        return true;
      }
    }
    return false;
  }

  private inferWallOpeningRotation(wx: number, wy: number, wz: number, fallbackRot: BlockRotation): BlockRotation {
    if (this.sculptRotationMode !== 'auto') return this.sculptRotationMode;

    const east = this.world.getBlockState(wx + 1, wy, wz);
    const west = this.world.getBlockState(wx - 1, wy, wz);
    const north = this.world.getBlockState(wx, wy, wz + 1);
    const south = this.world.getBlockState(wx, wy, wz - 1);

    const isOpening = (id: BlockIdType) => {
      const s = BLOCKS[id]?.specialShape;
      return s === 'window' || s === 'door';
    };

    // 1. Prefer snapping parallel to adjacent WALL_EDGE, BONECA, or existing aligned door/window
    for (const st of [east, west]) {
      if (st.id === BlockId.AIR) continue;
      if (
        (st.shape === BlockShape.WALL_EDGE || st.shape === BlockShape.BONECA || isOpening(st.id)) &&
        (st.rot === 0 || st.rot === 2)
      ) {
        return st.rot;
      }
    }
    for (const st of [north, south]) {
      if (st.id === BlockId.AIR) continue;
      if (
        (st.shape === BlockShape.WALL_EDGE || st.shape === BlockShape.BONECA || isOpening(st.id)) &&
        (st.rot === 1 || st.rot === 3)
      ) {
        return st.rot;
      }
    }

    // 2. Check directly below / above (e.g. placing a window/boneca on top of a WALL_EDGE wall or stacked)
    for (const cy of [wy - 1, wy + 1, wy + 2, wy - 2]) {
      if (!this.world.inYBounds(cy)) continue;
      const vst = this.world.getBlockState(wx, cy, wz);
      if (
        vst.id !== BlockId.AIR &&
        (vst.shape === BlockShape.WALL_EDGE || vst.shape === BlockShape.BONECA || isOpening(vst.id))
      ) {
        return vst.rot;
      }
    }

    // 3. Snap parallel to adjacent WALL_CENTER (or perpendicular divider off a broad wall face)
    const hasEWCenter =
      (east.id !== BlockId.AIR && east.shape === BlockShape.WALL_CENTER) ||
      (west.id !== BlockId.AIR && west.shape === BlockShape.WALL_CENTER);
    const hasNSCenter =
      (north.id !== BlockId.AIR && north.shape === BlockShape.WALL_CENTER) ||
      (south.id !== BlockId.AIR && south.shape === BlockShape.WALL_CENTER);

    if (hasEWCenter && !hasNSCenter) return 0;
    if (hasNSCenter && !hasEWCenter) return 1;

    // Perpendicular room divider sticking out of a WALL_EDGE broad face
    const hasEWPerpEdge =
      (east.id !== BlockId.AIR && east.shape === BlockShape.WALL_EDGE && (east.rot === 1 || east.rot === 3)) ||
      (west.id !== BlockId.AIR && west.shape === BlockShape.WALL_EDGE && (west.rot === 1 || west.rot === 3));
    const hasNSPerpEdge =
      (north.id !== BlockId.AIR && north.shape === BlockShape.WALL_EDGE && (north.rot === 0 || north.rot === 2)) ||
      (south.id !== BlockId.AIR && south.shape === BlockShape.WALL_EDGE && (south.rot === 0 || south.rot === 2));

    if (hasNSPerpEdge && east.id === BlockId.AIR && west.id === BlockId.AIR) return 1;
    if (hasEWPerpEdge && north.id === BlockId.AIR && south.id === BlockId.AIR) return 0;

    // 4. Fallback: check flanking walls at wy - 1 or wy + 1
    for (const cy of [wy - 1, wy + 1]) {
      if (!this.world.inYBounds(cy)) continue;
      for (const st of [this.world.getBlockState(wx + 1, cy, wz), this.world.getBlockState(wx - 1, cy, wz)]) {
        if (
          st.id !== BlockId.AIR &&
          (st.shape === BlockShape.WALL_EDGE || st.shape === BlockShape.BONECA) &&
          (st.rot === 0 || st.rot === 2)
        ) {
          return st.rot;
        }
      }
      for (const st of [this.world.getBlockState(wx, cy, wz + 1), this.world.getBlockState(wx, cy, wz - 1)]) {
        if (
          st.id !== BlockId.AIR &&
          (st.shape === BlockShape.WALL_EDGE || st.shape === BlockShape.BONECA) &&
          (st.rot === 1 || st.rot === 3)
        ) {
          return st.rot;
        }
      }
    }

    return fallbackRot;
  }

  private inferBonecaSide(
    tx: number,
    ty: number,
    tz: number,
    rot: BlockRotation,
    hit: RaycastHit
  ): NibSide {
    const [ldx, , ldz] = rotateLocalDir(-1, 0, 0, rot);
    const leftX = Math.round(ldx);
    const leftZ = Math.round(ldz);

    if (hit.ny !== 0) {
      const hitSt = this.world.getBlockState(hit.bx, hit.by, hit.bz);
      if (hitSt.id !== BlockId.AIR && hitSt.shape === BlockShape.BONECA) {
        if (hitSt.rot === rot) return hitSt.nibSide;
        if (hitSt.rot === ((rot + 2) % 4)) {
          if (hitSt.nibSide === 'left') return 'right';
          if (hitSt.nibSide === 'right') return 'left';
          return 'both';
        }
      }
      if (hit.hitX !== undefined && hit.hitZ !== undefined) {
        const offsetFromCenter = (hit.hitX - (tx + 0.5)) * leftX + (hit.hitZ - (tz + 0.5)) * leftZ;
        if (offsetFromCenter > 0.08) return 'left';
        if (offsetFromCenter < -0.08) return 'right';
      }
    } else {
      const vx = -hit.nx;
      const vz = -hit.nz;
      const dot = vx * leftX + vz * leftZ;
      if (dot > 0.5) return 'left';
      if (dot < -0.5) return 'right';
    }

    const leftNeighbor = this.world.getBlock(tx + leftX, ty, tz + leftZ);
    const rightNeighbor = this.world.getBlock(tx - leftX, ty, tz - leftZ);
    const hasLeft = leftNeighbor !== BlockId.AIR && BLOCKS[leftNeighbor]?.solid;
    const hasRight = rightNeighbor !== BlockId.AIR && BLOCKS[rightNeighbor]?.solid;
    if (hasRight && !hasLeft) return 'right';
    return 'left';
  }

  private findFreePocketAtPoint(
    existingBoxes: AABB[],
    px: number,
    py: number,
    pz: number
  ): AABB | null {
    const eps = 1e-4;
    const initial: AABB = { minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 1 };
    let best: AABB | null = null;
    let bestVol = 0;
    let visits = 0;

    const search = (cur: AABB) => {
      if (visits++ > 256) return;
      const dx = cur.maxX - cur.minX;
      const dy = cur.maxY - cur.minY;
      const dz = cur.maxZ - cur.minZ;
      if (dx < 0.03 || dy < 0.03 || dz < 0.03) return;
      const vol = dx * dy * dz;
      if (vol <= bestVol + 1e-6) return;

      let firstOverlap: AABB | null = null;
      for (const b of existingBoxes) {
        if (
          b.maxX > cur.minX + eps &&
          b.minX < cur.maxX - eps &&
          b.maxY > cur.minY + eps &&
          b.minY < cur.maxY - eps &&
          b.maxZ > cur.minZ + eps &&
          b.minZ < cur.maxZ - eps
        ) {
          firstOverlap = b;
          break;
        }
      }

      if (!firstOverlap) {
        best = cur;
        bestVol = vol;
        return;
      }

      const b = firstOverlap;
      const candidates: AABB[] = [];
      if (b.maxX <= px + eps && b.maxX > cur.minX + eps) {
        candidates.push({ ...cur, minX: Math.max(cur.minX, b.maxX) });
      }
      if (b.minX >= px - eps && b.minX < cur.maxX - eps) {
        candidates.push({ ...cur, maxX: Math.min(cur.maxX, b.minX) });
      }
      if (b.maxY <= py + eps && b.maxY > cur.minY + eps) {
        candidates.push({ ...cur, minY: Math.max(cur.minY, b.maxY) });
      }
      if (b.minY >= py - eps && b.minY < cur.maxY - eps) {
        candidates.push({ ...cur, maxY: Math.min(cur.maxY, b.minY) });
      }
      if (b.maxZ <= pz + eps && b.maxZ > cur.minZ + eps) {
        candidates.push({ ...cur, minZ: Math.max(cur.minZ, b.maxZ) });
      }
      if (b.minZ >= pz - eps && b.minZ < cur.maxZ - eps) {
        candidates.push({ ...cur, maxZ: Math.min(cur.maxZ, b.minZ) });
      }

      candidates.sort((a, c) => {
        const va = (a.maxX - a.minX) * (a.maxY - a.minY) * (a.maxZ - a.minZ);
        const vc = (c.maxX - c.minX) * (c.maxY - c.minY) * (c.maxZ - c.minZ);
        return vc - va;
      });

      for (const next of candidates) {
        search(next);
      }
    };

    search(initial);
    return best;
  }

  private fitIntervalAround(minBound: number, maxBound: number, center: number, desiredSize: number): [number, number] {
    const avail = maxBound - minBound;
    if (avail <= desiredSize + 1e-4) {
      return [minBound, maxBound];
    }
    const half = desiredSize * 0.5;
    let s0 = center - half;
    let s1 = center + half;
    if (s0 < minBound) {
      s0 = minBound;
      s1 = minBound + desiredSize;
    } else if (s1 > maxBound) {
      s1 = maxBound;
      s0 = maxBound - desiredSize;
    }
    return [s0, s1];
  }

  private snapIntervalToWallOrGrid(
    tx: number,
    ty: number,
    tz: number,
    axis: 'x' | 'z',
    minBound: number,
    maxBound: number,
    cursorPos: number,
    desiredSize: number,
    canonicalBands: [number, number][]
  ): [number, number] {
    const snap3 = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
    const avail = maxBound - minBound;
    if (avail <= desiredSize + 0.01) {
      return [snap3(minBound), snap3(maxBound)];
    }

    const fitsInPocket = (a: number, b: number) =>
      a >= minBound - 0.015 && b <= maxBound + 0.015 && b - a >= 0.03;

    // 1. Strongly prefer real adjacent wall/boneca/opening planes in the same or neighboring voxels
    const neighborBands = this.world.getAlignedBandsAt(tx, ty, tz, axis);
    let bestNeighbor: [number, number] | null = null;
    let bestDist = Infinity;
    for (const [b0, b1] of neighborBands) {
      if (!fitsInPocket(b0, b1)) continue;
      const mid = (b0 + b1) * 0.5;
      const d = Math.abs(cursorPos - mid);
      if (d < bestDist) {
        bestDist = d;
        bestNeighbor = [b0, b1];
      }
    }
    if (bestNeighbor) {
      return [
        snap3(Math.max(minBound, bestNeighbor[0])),
        snap3(Math.min(maxBound, bestNeighbor[1])),
      ];
    }

    // 2. Otherwise snap strictly to the closest canonical voxel grid band (never raw mouse float!)
    let bestCanon: [number, number] | null = null;
    bestDist = Infinity;
    for (const [b0, b1] of canonicalBands) {
      if (!fitsInPocket(b0, b1)) continue;
      const mid = (b0 + b1) * 0.5;
      const d = Math.abs(cursorPos - mid);
      if (d < bestDist) {
        bestDist = d;
        bestCanon = [b0, b1];
      }
    }
    if (bestCanon) {
      return [
        snap3(Math.max(minBound, bestCanon[0])),
        snap3(Math.min(maxBound, bestCanon[1])),
      ];
    }

    // 3. Fallback: snap cleanly flush to pocket center/edge on 1/8 voxel increments
    const snapped = this.fitIntervalAround(minBound, maxBound, Math.round(cursorPos * 8) / 8, desiredSize);
    return [snap3(snapped[0]), snap3(snapped[1])];
  }

  private fitShapeInFreePocket(
    tx: number,
    ty: number,
    tz: number,
    free: AABB,
    shape: BlockShapeType,
    rot: BlockRotation,
    nibSide: NibSide,
    nibSize: NibSizeIndex,
    px: number,
    pz: number
  ): AABB | null {
    const snap3 = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
    const fx = free.maxX - free.minX;
    const fy = free.maxY - free.minY;
    const fz = free.maxZ - free.minZ;
    if (fx < 0.03 || fy < 0.03 || fz < 0.03) return null;

    const cleanBox = (b: AABB): AABB => ({
      minX: snap3(b.minX),
      minY: snap3(b.minY),
      minZ: snap3(b.minZ),
      maxX: snap3(b.maxX),
      maxY: snap3(b.maxY),
      maxZ: snap3(b.maxZ),
    });

    const wallBands: [number, number][] = [
      [0.0, 0.24],
      [0.37, 0.63],
      [0.76, 1.0],
    ];
    const pillarBands: [number, number][] = [
      [0.28, 0.72],
      [0.0, 0.44],
      [0.56, 1.0],
    ];
    const beamBands: [number, number][] = [
      [0.30, 0.70],
      [0.0, 0.40],
      [0.60, 1.0],
    ];

    if (shape === BlockShape.FULL) {
      return cleanBox(free);
    }

    if (shape === BlockShape.SLAB_BOTTOM) {
      if (this.slabThin) {
        const thick = Math.min(fy, 0.24);
        if (this.slabCenter) {
          const midY = (free.minY + free.maxY) * 0.5;
          const minY = Math.max(free.minY, Math.min(free.maxY - thick, midY - thick * 0.5));
          return cleanBox({ ...free, minY, maxY: minY + thick });
        }
        return cleanBox({ ...free, maxY: free.minY + thick });
      }
      const maxY = free.minY < 0.45 ? Math.min(free.maxY, 0.5) : free.minY + fy * 0.5;
      return cleanBox({ ...free, maxY: maxY - free.minY >= 0.03 ? maxY : free.maxY });
    }

    if (shape === BlockShape.SLAB_TOP) {
      if (this.slabThin) {
        const thick = Math.min(fy, 0.24);
        return cleanBox({ ...free, minY: free.maxY - thick });
      }
      const minY = free.maxY > 0.55 ? Math.max(free.minY, 0.5) : free.maxY - fy * 0.5;
      return cleanBox({ ...free, minY: free.maxY - minY >= 0.03 ? minY : free.minY });
    }

    if (shape === BlockShape.PILLAR) {
      if (this.slabThin) {
        const thickY = Math.min(fy, 0.26);
        const minY = this.slabCenter ? free.maxY - thickY : free.minY;
        const maxY = this.slabCenter ? free.maxY : free.minY + thickY;
        if (rot % 2 === 0) {
          const [minX, maxX] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'x', free.minX, free.maxX, px, 0.44, pillarBands);
          return cleanBox({ minX, minY, minZ: free.minZ, maxX, maxY, maxZ: free.maxZ });
        }
        const [minZ, maxZ] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'z', free.minZ, free.maxZ, pz, 0.44, pillarBands);
        return cleanBox({ minX: free.minX, minY, minZ, maxX: free.maxX, maxY, maxZ });
      }
      const [minX, maxX] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'x', free.minX, free.maxX, px, 0.44, pillarBands);
      const [minZ, maxZ] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'z', free.minZ, free.maxZ, pz, 0.44, pillarBands);
      return cleanBox({ minX, minY: free.minY, minZ, maxX, maxY: free.maxY, maxZ });
    }

    if (shape === BlockShape.BEAM) {
      const minY = free.maxY > 0.66 ? Math.max(free.minY, 0.62) : free.maxY - Math.min(fy, 0.38);
      if (rot % 2 === 0) {
        const [minX, maxX] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'x', free.minX, free.maxX, px, 0.40, beamBands);
        return cleanBox({ minX, minY, minZ: free.minZ, maxX, maxY: free.maxY, maxZ: free.maxZ });
      }
      const [minZ, maxZ] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'z', free.minZ, free.maxZ, pz, 0.40, beamBands);
      return cleanBox({ minX: free.minX, minY, minZ, maxX: free.maxX, maxY: free.maxY, maxZ });
    }

    if (shape === BlockShape.WALL_EDGE) {
      const T = 0.24;
      if (rot % 2 === 0) {
        const [minZ, maxZ] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'z', free.minZ, free.maxZ, pz, T, [
          [0.0, 0.24],
          [0.76, 1.0],
          [0.37, 0.63],
        ]);
        return cleanBox({ minX: free.minX, minY: free.minY, minZ, maxX: free.maxX, maxY: free.maxY, maxZ });
      }
      const [minX, maxX] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'x', free.minX, free.maxX, px, T, [
        [0.0, 0.24],
        [0.76, 1.0],
        [0.37, 0.63],
      ]);
      return cleanBox({ minX, minY: free.minY, minZ: free.minZ, maxX, maxY: free.maxY, maxZ: free.maxZ });
    }

    if (shape === BlockShape.WALL_CENTER) {
      const T = 0.26;
      if (rot % 2 === 0) {
        const [minZ, maxZ] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'z', free.minZ, free.maxZ, pz, T, wallBands);
        return cleanBox({ minX: free.minX, minY: free.minY, minZ, maxX: free.maxX, maxY: free.maxY, maxZ });
      }
      const [minX, maxX] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'x', free.minX, free.maxX, px, T, wallBands);
      return cleanBox({ minX, minY: free.minY, minZ: free.minZ, maxX, maxY: free.maxY, maxZ: free.maxZ });
    }

    if (shape === BlockShape.BONECA) {
      const opt = NIB_SIZE_OPTIONS[nibSize] ?? NIB_SIZE_OPTIONS[2];
      const w = nibSide === 'both' ? opt.bothWidth : opt.width;
      const T = 0.26;
      if (rot % 2 === 0) {
        const [minZ, maxZ] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'z', free.minZ, free.maxZ, pz, T, wallBands);
        const useRight = nibSide === 'right' || (nibSide !== 'left' && px - free.minX > free.maxX - px);
        const minX = useRight ? Math.max(free.minX, free.maxX - w) : free.minX;
        const maxX = useRight ? free.maxX : Math.min(free.maxX, free.minX + w);
        return cleanBox({ minX, minY: free.minY, minZ, maxX, maxY: free.maxY, maxZ });
      }
      const [minX, maxX] = this.snapIntervalToWallOrGrid(tx, ty, tz, 'x', free.minX, free.maxX, px, T, wallBands);
      const useRight = nibSide === 'right' || (nibSide !== 'left' && pz - free.minZ > free.maxZ - pz);
      const minZ = useRight ? Math.max(free.minZ, free.maxZ - w) : free.minZ;
      const maxZ = useRight ? free.maxZ : Math.min(free.maxZ, free.minZ + w);
      return cleanBox({ minX, minY: free.minY, minZ, maxX, maxY: free.maxY, maxZ });
    }

    const locals = getLocalColliders(shape, rot, undefined, false, 'center', nibSide, nibSize);
    if (locals.length > 0) {
      const b = locals[0];
      const clipped: AABB = cleanBox({
        minX: Math.max(free.minX, b.minX),
        minY: Math.max(free.minY, b.minY),
        minZ: Math.max(free.minZ, b.minZ),
        maxX: Math.min(free.maxX, b.maxX),
        maxY: Math.min(free.maxY, b.maxY),
        maxZ: Math.min(free.maxZ, b.maxZ),
      });
      if (
        clipped.maxX - clipped.minX >= 0.04 &&
        clipped.maxY - clipped.minY >= 0.04 &&
        clipped.maxZ - clipped.minZ >= 0.04
      ) {
        return clipped;
      }
    }

    return { ...free };
  }

  private placeBlockAtHit(hit: RaycastHit): void {
    if (!hit.hit) return;
    if (this.selectedBlock === BlockId.AIR || BLOCKS[this.selectedBlock]?.isTool) return;

    let tx = hit.bx + hit.nx;
    let ty = hit.by + hit.ny;
    let tz = hit.bz + hit.nz;

    if (!this.world.inYBounds(ty)) return;

    const def = BLOCKS[this.selectedBlock];
    const hitDef = BLOCKS[hit.blockId];
    const clickingCarpetTop =
      hit.ny === 1 && (hitDef?.specialShape === 'ceramic' || hitDef?.specialShape === 'asphalt');
    const placeShape: BlockShapeType = def.sculptable ? this.sculptShape : BlockShape.FULL;
    const shouldGroundOnCeramic =
      clickingCarpetTop &&
      (def.specialShape === 'door' ||
        def.specialShape === 'iron_bars' ||
        placeShape === BlockShape.WALL_EDGE ||
        placeShape === BlockShape.WALL_CENTER ||
        placeShape === BlockShape.BONECA ||
        placeShape === BlockShape.PILLAR ||
        placeShape === BlockShape.SLAB_BOTTOM ||
        (placeShape === BlockShape.FULL && def.solid && !def.interactive && !def.specialShape));

    if (shouldGroundOnCeramic) {
      ty = hit.by;
    }

    // Special 2-block realistic Door placement (auto-aligned to walls & fits between two Bonecas)
    if (def.specialShape === 'door') {
      const hitStateForDoor = this.world.getBlockState(hit.bx, hit.by, hit.bz);
      if (
        !shouldGroundOnCeramic &&
        hit.ny === 0 &&
        hitStateForDoor.id !== BlockId.AIR &&
        hitStateForDoor.shape === BlockShape.BONECA &&
        hit.hitX !== undefined &&
        hit.hitZ !== undefined
      ) {
        const fracAlongHit =
          Math.abs(hit.nx) > 0.5 ? hit.hitX - hit.bx : Math.abs(hit.nz) > 0.5 ? hit.hitZ - hit.bz : 0;
        const targetCur = this.world.getBlock(tx, ty, tz);
        const neighborOccupied = targetCur !== BlockId.AIR && BLOCKS[targetCur]?.specialShape !== 'ceramic';
        if (fracAlongHit > 0.05 && fracAlongHit < 0.95 && (hitStateForDoor.nibSide === 'both' || neighborOccupied)) {
          tx = hit.bx;
          ty = hit.by;
          tz = hit.bz;
          const belowSt = ty > 0 ? this.world.getBlockState(tx, ty - 1, tz) : null;
          const aboveSt = this.world.inYBounds(ty + 1) ? this.world.getBlockState(tx, ty + 1, tz) : null;
          if (
            belowSt &&
            belowSt.shape === BlockShape.BONECA &&
            belowSt.rot === hitStateForDoor.rot &&
            (!aboveSt || aboveSt.shape !== BlockShape.BONECA)
          ) {
            ty = hit.by - 1;
          }
        }
      }

      if (!this.world.inYBounds(ty + 1)) return;
      const bottomSt = this.world.getBlockState(tx, ty, tz);
      const topSt = this.world.getBlockState(tx, ty + 1, tz);
      const bottomIsBoneca = bottomSt.id !== BlockId.AIR && bottomSt.shape === BlockShape.BONECA;
      const topIsBoneca = topSt.id !== BlockId.AIR && topSt.shape === BlockShape.BONECA;
      const bottomIsFree = bottomSt.id === BlockId.AIR || BLOCKS[bottomSt.id]?.specialShape === 'ceramic';
      const topIsFree = topSt.id === BlockId.AIR;

      if (!bottomIsFree && !bottomIsBoneca) {
        this.callbacks.onToast?.('Já existe um bloco nesse espaço');
        return;
      }
      if (!topIsFree && !topIsBoneca) {
        this.callbacks.onToast?.('Precisa de 2 blocos livres de altura para a porta');
        return;
      }
      if (this.isOverlappingPlayer(tx, ty, tz, 2)) return;

      const extractBonecaPieces = (bx: number, by: number, bz: number, st: typeof bottomSt) => {
        const align = this.world.getWallAlignmentForOpening(bx, by, bz, st.rot, false, false);
        const boxes = getBonecaLocalBoxes(st.rot, align, st.nibSide, st.nibSize);
        const finishes = this.world.getEffectiveFaceFinishes(bx, by, bz);
        return boxes.map((b) => ({
          blockId: st.id,
          minX: b.minX,
          minY: b.minY,
          minZ: b.minZ,
          maxX: b.maxX,
          maxY: b.maxY,
          maxZ: b.maxZ,
          ...(finishes ? { faceFinishes: { ...finishes } } : {}),
        }));
      };

      const bottomFills = bottomIsBoneca ? extractBonecaPieces(tx, ty, tz, bottomSt) : [];
      const topFills = topIsBoneca ? extractBonecaPieces(tx, ty + 1, tz, topSt) : [];
      const finalBottomFills = bottomFills.length > 0 ? bottomFills : topFills;
      const finalTopFills = topFills.length > 0 ? topFills : bottomFills;

      const prevCeramicId =
        BLOCKS[bottomSt.id]?.specialShape === 'ceramic'
          ? bottomSt.id
          : this.world.getUnderCeramic(tx, ty, tz) || null;
      const rot = bottomIsBoneca
        ? bottomSt.rot
        : topIsBoneca
          ? topSt.rot
          : this.inferWallOpeningRotation(tx, ty, tz, yawToRotation(this.yaw));
      const bottomMeta = packMeta(BlockShape.FULL, rot, false, false);
      const topMeta = packMeta(BlockShape.FULL, rot, false, true);
      if (this.world.setBlockAndUpdate(tx, ty, tz, this.selectedBlock, bottomMeta)) {
        this.world.setBlockAndUpdate(tx, ty + 1, tz, this.selectedBlock, topMeta);
        if (prevCeramicId) {
          this.world.setUnderCeramic(tx, ty, tz, prevCeramicId);
        }
        for (const p of finalBottomFills) {
          this.world.addFillPiece(tx, ty, tz, p);
        }
        for (const p of finalTopFills) {
          this.world.addFillPiece(tx, ty + 1, tz, p);
        }
        this.swingTimer = 1.0;
        soundManager.playPlace(this.selectedBlock);
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
      }
      return;
    }

    // Special Window placement (auto-aligned to adjacent thin or full walls)
    if (def.specialShape === 'window') {
      if (this.selectedBlock === BlockId.VENEZIANA_WINDOW_3) {
        const inferredRot = this.inferWallOpeningRotation(tx, ty, tz, yawToRotation(this.yaw));
        const tryRots: BlockRotation[] = [inferredRot, ((inferredRot + 1) % 4) as BlockRotation];
        let chosenRot: BlockRotation | null = null;
        let placeCx = tx;
        let placeCz = tz;
        for (const r of tryRots) {
          const [dxL, , dzL] = rotateLocalDir(-1, 0, 0, r);
          const sdx = Math.round(dxL);
          const sdz = Math.round(dzL);
          for (const offset of [0, 1, -1]) {
            const cx = tx + sdx * offset;
            const cz = tz + sdz * offset;
            if (
              this.world.getBlock(cx - sdx, ty, cz - sdz) === BlockId.AIR &&
              this.world.getBlock(cx, ty, cz) === BlockId.AIR &&
              this.world.getBlock(cx + sdx, ty, cz + sdz) === BlockId.AIR
            ) {
              chosenRot = r;
              placeCx = cx;
              placeCz = cz;
              break;
            }
          }
          if (chosenRot !== null) break;
        }
        if (chosenRot === null) {
          soundManager.playWireError();
          this.callbacks.onToast?.('Quebre 3 blocos na parede para instalar a janela!');
          return;
        }
        const [dxL, , dzL] = rotateLocalDir(-1, 0, 0, chosenRot);
        const sdx = Math.round(dxL);
        const sdz = Math.round(dzL);
        if (
          this.isOverlappingPlayer(placeCx - sdx, ty, placeCz - sdz, 1) ||
          this.isOverlappingPlayer(placeCx, ty, placeCz, 1) ||
          this.isOverlappingPlayer(placeCx + sdx, ty, placeCz + sdz, 1)
        ) {
          return;
        }
        // Center (fixed!), Left wing (topHalf=true), Right wing (topHalf=true)
        this.world.setBlockAndUpdate(placeCx - sdx, ty, placeCz - sdz, BlockId.VENEZIANA_WINDOW_3, packMeta(BlockShape.FULL, chosenRot, false, true));
        this.world.setBlockAndUpdate(placeCx, ty, placeCz, BlockId.VENEZIANA_WINDOW_3, packMeta(BlockShape.FULL, chosenRot, false, false));
        this.world.setBlockAndUpdate(placeCx + sdx, ty, placeCz + sdz, BlockId.VENEZIANA_WINDOW_3, packMeta(BlockShape.FULL, chosenRot, false, true));
        this.venezianaManager.sync(this.world.getVenezianaWindowStates());
        this.swingTimer = 1.0;
        soundManager.playPlace(this.selectedBlock);
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
        this.callbacks.onToast?.('Janela Veneziana (2m) instalada! Complete os lados com parede ou boneca.');
        return;
      }
      if (this.isOverlappingPlayer(tx, ty, tz, 1)) return;
      const rot = this.inferWallOpeningRotation(tx, ty, tz, yawToRotation(this.yaw));
      const metaVal = packMeta(BlockShape.FULL, rot);
      if (this.world.setBlockAndUpdate(tx, ty, tz, this.selectedBlock, metaVal)) {
        this.swingTimer = 1.0;
        soundManager.playPlace(this.selectedBlock);
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
      }
      return;
    }

    // Special Ceiling Lamp placement (hangs from ceiling / sloped roof underside)
    if (def.specialShape === 'ceiling_lamp') {
      if (this.world.getBlock(tx, ty, tz) !== BlockId.AIR) {
        this.callbacks.onToast?.('Já existe um bloco nesse espaço');
        return;
      }
      const metaVal = packMeta(BlockShape.FULL, 0, false, false);
      if (this.world.setBlockAndUpdate(tx, ty, tz, this.selectedBlock, metaVal)) {
        this.swingTimer = 1.0;
        soundManager.playPlace(this.selectedBlock);
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
        this.callbacks.onToast?.('Lâmpada instalada! Agora coloque o Interruptor na parede.');
      }
      return;
    }

    // Special Wall Switch + NBR 14136 3-pin Outlet placement (requires ceiling lamp first!)
    if (def.specialShape === 'wall_switch') {
      const nearestLamp = this.world.findNearestCeilingLamp(tx + 0.5, ty + 0.5, tz + 0.5);
      if (!nearestLamp) {
        soundManager.playWireError();
        this.callbacks.onToast?.('Primeiro coloque uma Lâmpada de Teto!');
        return;
      }
      if (this.world.getBlock(tx, ty, tz) !== BlockId.AIR) {
        this.callbacks.onToast?.('Já existe um bloco nesse espaço');
        return;
      }
      let rot: BlockRotation = yawToRotation(this.yaw);
      if (hit.nz > 0.5) rot = 0;
      else if (hit.nx > 0.5) rot = 1;
      else if (hit.nz < -0.5) rot = 2;
      else if (hit.nx < -0.5) rot = 3;

      const metaVal = packMeta(BlockShape.FULL, rot, false, false);
      if (this.world.setBlockAndUpdate(tx, ty, tz, this.selectedBlock, metaVal)) {
        const switchKey = makeBlockKey(tx, ty, tz);
        const lampKey = makeBlockKey(nearestLamp[0], nearestLamp[1], nearestLamp[2]);
        this.circuits.set(switchKey, { switchKey, lampKey, wired: false, on: false });
        saveElectricalCircuits(this.circuits);
        this.swingTimer = 1.0;
        soundManager.playPlace(this.selectedBlock);
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
        this.callbacks.onWiringPrompt?.({ switchKey, lampKey });
      }
      return;
    }

    // Special Thin Floor Carpet placement (ceramic tiles or asphalt road carpet without overwriting existing blocks)
    if (def.specialShape === 'ceramic' || def.specialShape === 'asphalt') {
      const hitSpecial = BLOCKS[hit.blockId]?.specialShape;
      if ((hitSpecial === 'ceramic' || hitSpecial === 'asphalt') && hit.ny === 1) return;

      // When aiming at the recessed inner face of a Boneca, doorway, partial wall, or fillPiece voxel with ceramic,
      // place the ceramic underneath inside that same voxel instead of pushing into or replacing adjacent blocks.
      if (
        def.specialShape === 'ceramic' &&
        this.world.canHoldUnderCeramic(hit.bx, hit.by, hit.bz) &&
        hit.hitX !== undefined &&
        hit.hitY !== undefined &&
        hit.hitZ !== undefined
      ) {
        const fracAlongHit =
          Math.abs(hit.nx) > 0.5
            ? hit.hitX - hit.bx
            : Math.abs(hit.ny) > 0.5
              ? hit.hitY - hit.by
              : hit.hitZ - hit.bz;
        if (fracAlongHit > 0.03 && fracAlongHit < 0.97) {
          tx = hit.bx;
          ty = hit.by;
          tz = hit.bz;
        }
      }

      const targetState = this.world.getBlockState(tx, ty, tz);
      const targetSpecial = BLOCKS[targetState.id]?.specialShape;
      const isOccupiedByOther =
        targetState.id !== BlockId.AIR && targetSpecial !== 'ceramic' && targetSpecial !== 'asphalt';

      const liftPlayerIfNeeded = (): boolean => {
        const pMinX = this.pos.x - PLAYER_HALF_W;
        const pMaxX = this.pos.x + PLAYER_HALF_W;
        const pMinZ = this.pos.z - PLAYER_HALF_W;
        const pMaxZ = this.pos.z + PLAYER_HALF_W;
        const overlapsFloor =
          pMinX < tx + 1 &&
          pMaxX > tx &&
          pMinZ < tz + 1 &&
          pMaxZ > tz &&
          this.pos.y < ty + 0.082 &&
          this.pos.y + PLAYER_HEIGHT > ty;
        if (overlapsFloor) {
          if (!this.flyMode && Math.abs(this.pos.y - ty) < 0.14 && !this.collidesAt(this.pos.x, ty + 0.086, this.pos.z)) {
            this.pos.y = ty + 0.086;
          } else {
            return false;
          }
        }
        return true;
      };

      if (isOccupiedByOther) {
        if (def.specialShape === 'ceramic' && this.world.canHoldUnderCeramic(tx, ty, tz)) {
          if (!liftPlayerIfNeeded()) return;
          if (this.world.setUnderCeramic(tx, ty, tz, this.selectedBlock)) {
            this.swingTimer = 1.0;
            soundManager.playPlace(this.selectedBlock);
            this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
          }
          return;
        }
        this.callbacks.onToast?.('Já existe um bloco nesse espaço');
        return;
      }

      if (!liftPlayerIfNeeded()) return;
      if (this.world.setBlockAndUpdate(tx, ty, tz, this.selectedBlock, 0)) {
        this.swingTimer = 1.0;
        soundManager.playPlace(this.selectedBlock);
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
      }
      return;
    }

    const targetShape: BlockShapeType = placeShape;
    const shapeDef = SHAPE_MAP[targetShape];
    const hitState = this.world.getBlockState(hit.bx, hit.by, hit.bz);

    // If fillSpaceMode is active and clicking an inner recessed face of a non-full voxel,
    // redirect target into the leftover empty pocket inside (hit.bx, hit.by, hit.bz).
    if (
      this.fillSpaceMode &&
      !shouldGroundOnCeramic &&
      !def.specialShape &&
      !def.interactive &&
      hit.hitX !== undefined &&
      hit.hitY !== undefined &&
      hit.hitZ !== undefined
    ) {
      const fracAlongNormal =
        Math.abs(hit.nx) > 0.5
          ? hit.hitX - hit.bx
          : Math.abs(hit.ny) > 0.5
            ? hit.hitY - hit.by
            : hit.hitZ - hit.bz;
      if (fracAlongNormal > 0.03 && fracAlongNormal < 0.97) {
        tx = hit.bx;
        ty = hit.by;
        tz = hit.bz;
      }
    }

    // If clicking the inner cut face of a partial Boneca and the neighbor voxel is already occupied,
    // redirect placement into the remaining empty space inside the Boneca's own voxel
    if (!shouldGroundOnCeramic && hit.ny === 0 && hitState.id !== BlockId.AIR && hitState.shape === BlockShape.BONECA && hitState.nibSide !== 'both') {
      const nextId = this.world.getBlock(tx, ty, tz);
      const nextOccupied = nextId !== BlockId.AIR && BLOCKS[nextId]?.specialShape !== 'ceramic';
      if (nextOccupied && hit.hitX !== undefined && hit.hitZ !== undefined) {
        const fracAlongHit =
          Math.abs(hit.nx) > 0.5 ? hit.hitX - hit.bx : Math.abs(hit.nz) > 0.5 ? hit.hitZ - hit.bz : 0;
        if (fracAlongHit > 0.05 && fracAlongHit < 0.95) {
          tx = hit.bx;
          ty = hit.by;
          tz = hit.bz;
        }
      }
    }

    // Half-slab stacking: clicking top of a matching thick (0.5m) bottom slab combines into a FULL block
    if (
      targetShape === BlockShape.SLAB_BOTTOM &&
      !this.slabThin &&
      hit.ny === 1 &&
      hit.blockId === this.selectedBlock &&
      hitState.shape === BlockShape.SLAB_BOTTOM &&
      !hitState.open
    ) {
      if (!this.isOverlappingPlayer(hit.bx, hit.by, hit.bz, 1)) {
        if (this.world.setBlockMetaAndUpdate(hit.bx, hit.by, hit.bz, 0)) {
          this.swingTimer = 1.0;
          soundManager.playPlace(this.selectedBlock);
          this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
        }
        return;
      }
    }

    let forcedRot: BlockRotation | null = null;

    // Smart Rising Roofline Snapping:
    // Tapping TOP face of a roof climbs +1Y inward; tapping ALONG the roofline extends the horizontal row
    if (shapeDef.isRoofLike && SHAPE_MAP[hitState.shape]?.isRoofLike) {
      const alongRoofRow = hit.ny === 0 && (hitState.rot % 2 === 0 ? hit.nx !== 0 : hit.nz !== 0);
      if (hit.ny === 1) {
        const [cdx, cdz] = getClimbDirection(hitState.rot);
        const cx = hit.bx + cdx;
        const cy = hit.by + 1;
        const cz = hit.bz + cdz;
        if (this.world.inYBounds(cy) && this.world.getBlock(cx, cy, cz) === BlockId.AIR) {
          tx = cx;
          ty = cy;
          tz = cz;
          forcedRot = this.sculptRotationMode !== 'auto' ? this.sculptRotationMode : hitState.rot;
        }
      } else if (alongRoofRow) {
        forcedRot = this.sculptRotationMode !== 'auto' ? this.sculptRotationMode : hitState.rot;
      }
    }

    let finalRot: BlockRotation = yawToRotation(this.yaw);
    if (this.sculptRotationMode !== 'auto') {
      finalRot = this.sculptRotationMode;
    } else if (forcedRot !== null) {
      finalRot = forcedRot;
    } else if (targetShape === BlockShape.BONECA) {
      if (hit.ny !== 0 && hitState.shape === BlockShape.BONECA) {
        finalRot = hitState.rot;
      } else {
        finalRot = this.inferWallOpeningRotation(tx, ty, tz, yawToRotation(this.yaw));
      }
    } else if (!shapeDef.rotatable) {
      finalRot = 0;
    } else if (
      (targetShape === BlockShape.WALL_CENTER || targetShape === BlockShape.WALL_EDGE) &&
      hitState.shape === targetShape &&
      (hit.ny !== 0 || (hitState.rot % 2 === 0 ? hit.nx !== 0 : hit.nz !== 0))
    ) {
      finalRot = hitState.rot;
    } else if (
      hit.ny === 0 &&
      hitState.shape === targetShape &&
      targetShape === BlockShape.ROOF_RIDGE &&
      (hitState.rot % 2 === 0 ? hit.nx !== 0 : hit.nz !== 0)
    ) {
      finalRot = hitState.rot;
    }

    // Smart auto-snap rotation for interlocking colonial roof & thin wall ramp blocks
    const isColonialRoof =
      def.specialShape === 'roof_slope' ||
      def.specialShape === 'roof_half_low' ||
      def.specialShape === 'roof_half_high' ||
      def.specialShape === 'roof_ridge_tile' ||
      def.specialShape === 'roof_gable_half' ||
      def.specialShape === 'roof_structure' ||
      def.specialShape === 'wall_ramp_low' ||
      def.specialShape === 'wall_ramp_high' ||
      def.specialShape === 'wall_ramp_full' ||
      def.specialShape === 'roof_gentle';
    if (isColonialRoof && this.sculptRotationMode === 'auto') {
      const hitSp = hitDef?.specialShape;
      if (
        hitSp === 'roof_slope' ||
        hitSp === 'roof_half_low' ||
        hitSp === 'roof_half_high' ||
        hitSp === 'roof_ridge_tile' ||
        hitSp === 'roof_gable_half' ||
        hitSp === 'roof_structure' ||
        hitSp === 'wall_ramp_low' ||
        hitSp === 'wall_ramp_high' ||
        hitSp === 'wall_ramp_full' ||
        hitSp === 'roof_gentle'
      ) {
        finalRot = hitState.rot;
      } else {
        finalRot = yawToRotation(this.yaw);
      }
    }

    const curAtTarget = this.world.getBlockState(tx, ty, tz);
    let resolvedNibSide: NibSide =
      targetShape === BlockShape.BONECA
        ? this.nibSideMode !== 'auto'
          ? this.nibSideMode
          : this.inferBonecaSide(tx, ty, tz, finalRot, hit)
        : 'left';

    if (
      this.fillSpaceMode &&
      curAtTarget.id !== BlockId.AIR &&
      !def.specialShape &&
      !def.interactive
    ) {
      const existingLocal: AABB[] = this.world.getBlockColliders(tx, ty, tz).map((b) => ({
        minX: b.minX - tx,
        minY: b.minY - ty,
        minZ: b.minZ - tz,
        maxX: b.maxX - tx,
        maxY: b.maxY - ty,
        maxZ: b.maxZ - tz,
      }));

      const rawHx = (hit.hitX ?? tx + 0.5) - tx;
      const rawHy = (hit.hitY ?? ty + 0.5) - ty;
      const rawHz = (hit.hitZ ?? tz + 0.5) - tz;

      let px = Math.max(0.02, Math.min(0.98, rawHx + hit.nx * 0.03));
      let py = Math.max(0.02, Math.min(0.98, rawHy + hit.ny * 0.03));
      let pz = Math.max(0.02, Math.min(0.98, rawHz + hit.nz * 0.03));

      const isInsideExisting = (x: number, y: number, z: number) =>
        existingLocal.some(
          (b) => x > b.minX + 1e-4 && x < b.maxX - 1e-4 && y > b.minY + 1e-4 && y < b.maxY - 1e-4 && z > b.minZ + 1e-4 && z < b.maxZ - 1e-4
        );

      if (isInsideExisting(px, py, pz)) {
        for (const step of [0.06, 0.12, 0.2]) {
          const cx = Math.max(0.02, Math.min(0.98, rawHx + hit.nx * step));
          const cy = Math.max(0.02, Math.min(0.98, rawHy + hit.ny * step));
          const cz = Math.max(0.02, Math.min(0.98, rawHz + hit.nz * step));
          if (!isInsideExisting(cx, cy, cz)) {
            px = cx;
            py = cy;
            pz = cz;
            break;
          }
        }
      }

      if (isInsideExisting(px, py, pz)) {
        this.callbacks.onToast?.('Não há espaço livre nesse ponto');
        return;
      }

      const free = this.findFreePocketAtPoint(existingLocal, px, py, pz);
      if (!free) {
        this.callbacks.onToast?.('Espaço já está totalmente preenchido');
        return;
      }

      const pieceBox = this.fitShapeInFreePocket(
        tx,
        ty,
        tz,
        free,
        targetShape,
        finalRot,
        resolvedNibSide,
        this.nibSize,
        px,
        pz
      );
      if (!pieceBox) {
        this.callbacks.onToast?.('Espaço muito pequeno para esse formato');
        return;
      }

      const pMinX = this.pos.x - PLAYER_HALF_W;
      const pMaxX = this.pos.x + PLAYER_HALF_W;
      const pMinY = this.pos.y + 0.02;
      const pMaxY = this.pos.y + PLAYER_HEIGHT - 0.02;
      const pMinZ = this.pos.z - PLAYER_HALF_W;
      const pMaxZ = this.pos.z + PLAYER_HALF_W;
      if (
        tx + pieceBox.minX < pMaxX &&
        tx + pieceBox.maxX > pMinX &&
        ty + pieceBox.minY < pMaxY &&
        ty + pieceBox.maxY > pMinY &&
        tz + pieceBox.minZ < pMaxZ &&
        tz + pieceBox.maxZ > pMinZ
      ) {
        this.callbacks.onToast?.('Afaste-se um pouco para colocar aqui');
        return;
      }

      if (
        this.world.addFillPiece(tx, ty, tz, {
          blockId: this.selectedBlock,
          minX: pieceBox.minX,
          minY: pieceBox.minY,
          minZ: pieceBox.minZ,
          maxX: pieceBox.maxX,
          maxY: pieceBox.maxY,
          maxZ: pieceBox.maxZ,
        })
      ) {
        this.swingTimer = 1.0;
        soundManager.playPlace(this.selectedBlock);
        this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
      }
      return;
    }

    if (curAtTarget.id !== BlockId.AIR && BLOCKS[curAtTarget.id]?.specialShape !== 'ceramic') {
      if (curAtTarget.shape === BlockShape.BONECA) {
        if (targetShape === BlockShape.BONECA) {
          finalRot = curAtTarget.rot;
          if (curAtTarget.nibSide !== 'both') {
            const desiredSide =
              this.nibSideMode !== 'auto'
                ? this.nibSideMode
                : this.inferBonecaSide(tx, ty, tz, finalRot, hit);
            if (desiredSide === 'both' || desiredSide !== curAtTarget.nibSide || this.nibSideMode === 'auto') {
              resolvedNibSide = 'both';
            } else {
              resolvedNibSide = desiredSide;
            }
          } else {
            resolvedNibSide = 'both';
          }
        } else if (
          targetShape === BlockShape.WALL_EDGE ||
          targetShape === BlockShape.WALL_CENTER ||
          targetShape === BlockShape.FULL
        ) {
          if (this.sculptRotationMode === 'auto' && targetShape === BlockShape.WALL_EDGE) {
            finalRot = curAtTarget.rot;
          }
        } else {
          this.callbacks.onToast?.('Já existe um bloco nesse espaço');
          return;
        }
      } else {
        this.callbacks.onToast?.('Já existe um bloco nesse espaço');
        return;
      }
    }

    if (this.doesPlacedShapeOverlapPlayer(tx, ty, tz, targetShape, finalRot, resolvedNibSide, this.nibSize)) {
      this.callbacks.onToast?.('Afaste-se um pouco para colocar aqui');
      return;
    }

    let metaVal = 0;
    if (targetShape === BlockShape.BONECA) {
      metaVal = packMeta(BlockShape.BONECA, finalRot, false, false, resolvedNibSide, this.nibSize);
    } else if (
      targetShape === BlockShape.SLAB_BOTTOM ||
      targetShape === BlockShape.SLAB_TOP ||
      targetShape === BlockShape.PILLAR
    ) {
      const isThin = this.slabThin;
      const isCenter =
        (targetShape === BlockShape.SLAB_BOTTOM || targetShape === BlockShape.PILLAR) &&
        this.slabThin &&
        this.slabCenter;
      const rotForShape: BlockRotation = targetShape === BlockShape.PILLAR && isThin ? finalRot : 0;
      metaVal = packMeta(targetShape, rotForShape, isThin, isCenter);
    } else if (targetShape !== BlockShape.FULL) {
      metaVal = packMeta(targetShape, finalRot, false, false);
    }

    if (this.world.setBlockAndUpdate(tx, ty, tz, this.selectedBlock, metaVal)) {
      this.furnitureManager.refreshIronGatesNear(tx, ty, tz);
      this.furnitureManager.refreshCurtainsNear(tx, ty, tz);
      this.swingTimer = 1.0;
      soundManager.playPlace(this.selectedBlock);
      this.callbacks.onModifiedCountChange?.(this.world.modifiedCount);
    }
  }

  private pickTargetedBlock(): void {
    if (this.lastTarget.kind === 'furniture') {
      soundManager.playSelect();
      this.callbacks.onPickFurniture?.(this.lastTarget.furn.furnitureId);
      return;
    }
    if (this.lastTarget.kind !== 'voxel') return;
    const id = this.lastTarget.voxel.blockId;
    if (id !== BlockId.AIR && id !== BlockId.BEDROCK) {
      soundManager.playSelect();
      this.callbacks.onPickBlock?.(id);
    }
  }

  private spawnBreakParticles(bx: number, by: number, bz: number, hexColor: string): void {
    const color = Color3.FromHexString(hexColor);
    for (let i = 0; i < 10; i++) {
      const p = MeshBuilder.CreateBox('particle', { size: 0.14 }, this.scene);
      p.position.set(
        bx + 0.2 + Math.random() * 0.6,
        by + 0.2 + Math.random() * 0.6,
        bz + 0.2 + Math.random() * 0.6
      );
      const mat = new StandardMaterial('p-mat', this.scene);
      mat.diffuseColor = color;
      mat.emissiveColor = color.scale(0.35);
      mat.specularColor = Color3.Black();
      p.material = mat;
      p.isPickable = false;

      this.particles.push({
        mesh: p,
        vx: (Math.random() - 0.5) * 3.8,
        vy: 1.8 + Math.random() * 3.2,
        vz: (Math.random() - 0.5) * 3.8,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.2,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.mesh.material?.dispose();
        p.mesh.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += GRAVITY * 0.75 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 6;
      const scale = Math.max(0.05, 1 - p.life / p.maxLife);
      p.mesh.scaling.setAll(scale);
    }
  }

  private collidesAt(x: number, y: number, z: number): boolean {
    return this.getCollisionVerticalBounds(x, y, z) !== null;
  }

  private getCollisionVerticalBounds(x: number, y: number, z: number): { maxY: number; minY: number } | null {
    const pMinX = x - PLAYER_HALF_W;
    const pMaxX = x + PLAYER_HALF_W;
    const pMinY = y;
    const pMaxY = y + PLAYER_HEIGHT - 0.01;
    const pMinZ = z - PLAYER_HALF_W;
    const pMaxZ = z + PLAYER_HALF_W;

    const minX = Math.floor(pMinX - 1);
    const maxX = Math.floor(pMaxX + 1);
    const minY = Math.floor(pMinY);
    const maxY = Math.floor(pMaxY);
    const minZ = Math.floor(pMinZ - 1);
    const maxZ = Math.floor(pMaxZ + 1);

    let hitAny = false;
    let highestMaxY = -Infinity;
    let lowestMinY = Infinity;

    for (let by = minY; by <= maxY; by++) {
      for (let bx = minX; bx <= maxX; bx++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          const colliders = this.world.getBlockColliders(bx, by, bz);
          for (const c of colliders) {
            if (
              pMinX < c.maxX &&
              pMaxX > c.minX &&
              pMinY < c.maxY &&
              pMaxY > c.minY &&
              pMinZ < c.maxZ &&
              pMaxZ > c.minZ
            ) {
              hitAny = true;
              if (c.maxY > highestMaxY) highestMaxY = c.maxY;
              if (c.minY < lowestMinY) lowestMinY = c.minY;
            }
          }
        }
      }
    }
    const furnColliders = this.furnitureManager.getCollidersInBox(
      pMinX,
      pMinY,
      pMinZ,
      pMaxX,
      pMaxY,
      pMaxZ
    );
    for (const c of furnColliders) {
      hitAny = true;
      if (c.maxY > highestMaxY) highestMaxY = c.maxY;
      if (c.minY < lowestMinY) lowestMinY = c.minY;
    }
    const closedShutters = this.cityInteriors3D?.getClosedShutterColliders() ?? [];
    for (const c of closedShutters) {
      if (
        pMinX < c.maxX &&
        pMaxX > c.minX &&
        pMinY < c.maxY &&
        pMaxY > c.minY &&
        pMinZ < c.maxZ &&
        pMaxZ > c.minZ
      ) {
        hitAny = true;
        if (c.maxY > highestMaxY) highestMaxY = c.maxY;
        if (c.minY < lowestMinY) lowestMinY = c.minY;
      }
    }

    const poleHits = this.powerGrid3D?.getPoleCollidersInBox(pMinX, pMinY, pMinZ, pMaxX, pMaxY, pMaxZ) ?? [];
    for (const c of poleHits) {
      hitAny = true;
      if (c.maxY > highestMaxY) highestMaxY = c.maxY;
      if (c.minY < lowestMinY) lowestMinY = c.minY;
    }

    const tapeCols = this.crimeScene3D?.getTapeColliders() ?? [];
    for (const c of tapeCols) {
      if (
        pMinX < c.maxX &&
        pMaxX > c.minX &&
        pMinY < c.maxY &&
        pMaxY > c.minY &&
        pMinZ < c.maxZ &&
        pMaxZ > c.minZ
      ) {
        hitAny = true;
        if (c.maxY > highestMaxY) highestMaxY = c.maxY;
        if (c.minY < lowestMinY) lowestMinY = c.minY;
      }
    }

    return hitAny ? { maxY: highestMaxY, minY: lowestMinY } : null;
  }

  private tryMoveWithAutoStep(targetX: number, targetZ: number): void {
    const bounds = this.getCollisionVerticalBounds(targetX, this.pos.y, targetZ);
    if (!bounds) {
      this.pos.x = targetX;
      this.pos.z = targetZ;
      return;
    }
    // Auto-step smoothly up slabs, stairs, and ramps (<= 0.55 block height)
    if (!this.flyMode) {
      const stepDelta = bounds.maxY - this.pos.y;
      if (stepDelta > 0 && stepDelta <= 0.55) {
        const steppedY = bounds.maxY + 0.001;
        if (!this.collidesAt(targetX, steppedY, targetZ) && !this.collidesAt(this.pos.x, steppedY, this.pos.z)) {
          this.pos.x = targetX;
          this.pos.z = targetZ;
          this.pos.y = steppedY;
          this.onGround = true;
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    // Arrest ride inside the real patrol car back seat heading to Delegacia!
    const ridePose = this.npcCity3D?.getPoliceCarRidePose() ?? null;
    if (ridePose) {
      const lerpAmt = Math.min(1, dt * 8.5);
      this.camera.position.x += (ridePose.eyePos.x - this.camera.position.x) * lerpAmt;
      this.camera.position.y += (ridePose.eyePos.y - this.camera.position.y) * lerpAmt;
      this.camera.position.z += (ridePose.eyePos.z - this.camera.position.z) * lerpAmt;
      this.camera.setTarget(ridePose.targetPos);
      this.pos.set(ridePose.eyePos.x, ridePose.eyePos.y - PLAYER_EYE_H, ridePose.eyePos.z);
      this.vel.set(0, 0, 0);
      this.camera.fov += (BASE_FOV - this.camera.fov) * Math.min(1, dt * 8);
      this.handMesh.setEnabled(false);
      this.targetBox.setEnabled(false);
      this.crackBox.setEnabled(false);
      this.furnitureManager.hideGhost();
      return;
    }

    if (this.pcFocused && this.activePcUid) {
      const cw = Math.max(1, this.canvas.clientWidth);
      const ch = Math.max(1, this.canvas.clientHeight);
      const targetFov = this.pcZoomLevel === 1 ? 0.72 : BASE_FOV;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 10);
      const pose = this.furnitureManager.getPcFocusPose(
        this.activePcUid,
        cw / ch,
        this.camera.fov,
        this.pcZoomLevel === 1
      );
      if (!pose) {
        this.exitPcFocus();
      } else {
        const lerpAmt = Math.min(1, dt * 9);
        this.camera.position.x += (pose.eyePos.x - this.camera.position.x) * lerpAmt;
        this.camera.position.y += (pose.eyePos.y - this.camera.position.y) * lerpAmt;
        this.camera.position.z += (pose.eyePos.z - this.camera.position.z) * lerpAmt;
        this.camera.setTarget(pose.targetPos);
        this.handMesh.setEnabled(false);
        this.targetBox.setEnabled(false);
        this.crackBox.setEnabled(false);
        this.furnitureManager.hideGhost();
        return;
      }
    }

    const canAcceptInput =
      this.pointerLocked ||
      this.gpActive ||
      (this.activeVehicle !== null && !this.modalOpen) ||
      (this.controlMode === 'mobile' && !this.modalOpen);

    // Movement input (Keyboard + Mobile Virtual D-Pad + USB Gamepad)
    let fwd = (this.controlMode === 'mobile' ? this.virtualFwd : 0) + (this.modalOpen ? 0 : this.gpFwd);
    let strafe = (this.controlMode === 'mobile' ? this.virtualStrafe : 0) + (this.modalOpen ? 0 : this.gpStrafe);
    if (canAcceptInput) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
    }

    const len = Math.hypot(fwd, strafe);
    if (len > 1) {
      fwd /= len;
      strafe /= len;
    }

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const moveX = sinY * fwd + cosY * strafe;
    const moveZ = cosY * fwd - sinY * strafe;

    const sprinting =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      (this.controlMode === 'mobile' && this.virtualSprint) ||
      (!this.modalOpen && this.gpSprint);

    // Vehicle first-person cabin driving / passenger riding (3 seats!)
    if (this.activeVehicle && this.vehicles3D) {
      const { carId, seat } = this.activeVehicle;
      if (seat === 0) {
        const brake =
          canAcceptInput && (this.keys.has('Space') || this.virtualJump || this.gpJump);
        const deltaYaw = this.vehicles3D.updateDriver(carId, dt, fwd, strafe, brake);
        this.yaw += deltaYaw;
      }

      const eye = this.vehicles3D.getSeatEyeWorldPosition(carId, seat);
      if (eye) {
        this.pos.set(eye.x, eye.y - PLAYER_EYE_H, eye.z);
        this.camera.position.copyFrom(eye);
        const look = this.getLookDirection();
        this.camera.setTarget(eye.add(look));
      }
      this.vel.set(0, 0, 0);
      this.onGround = true;
      this.camera.fov += (BASE_FOV - this.camera.fov) * Math.min(1, dt * 10);
      this.handMesh.setEnabled(false);
      this.targetBox.setEnabled(false);
      this.crackBox.setEnabled(false);
      this.furnitureManager.hideGhost();

      this.vehicleHudThrottle += dt;
      if (this.vehicleHudThrottle >= 0.08) {
        this.vehicleHudThrottle = 0;
        this.callbacks.onVehicleHudChange?.(this.vehicles3D.getHudInfo(carId, seat));
      }
      if (seat === 0) {
        this.vehicleNetThrottle += dt;
        if (this.vehicleNetThrottle >= 0.05) {
          this.vehicleNetThrottle = 0;
          const net = this.vehicles3D.getVehicleNetState(carId);
          if (net) this.callbacks.onVehicleStateEmit?.(net);
        }
      }
      this.savePosThrottle += dt;
      if (this.savePosThrottle >= 1.2) {
        this.savePosThrottle = 0;
        this.persistPlayerNow();
      }
      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.25) {
        this.hudThrottle = 0;
        const posStr = `${Math.floor(this.pos.x)},${Math.floor(this.pos.y)},${Math.floor(this.pos.z)}`;
        if (posStr !== this.lastPosReport) {
          this.lastPosReport = posStr;
          this.callbacks.onPositionChange?.(Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z));
        }
      }
      return;
    }

    // On-foot nearby drivable car detection for the Enter button
    this.vehicleNearbyThrottle += dt;
    if (this.vehicleNearbyThrottle >= 0.12 && this.vehicles3D) {
      this.vehicleNearbyThrottle = 0;
      const nearby = this.vehicles3D.findNearestCar(this.pos.x, this.pos.y, this.pos.z);
      const key = nearby ? `${nearby.carId}:${nearby.freeSeat ?? 'full'}:${nearby.occupiedCount}` : '';
      if (key !== this.lastNearbyVehicleKey) {
        this.lastNearbyVehicleKey = key;
        this.callbacks.onNearbyVehicleChange?.(nearby);
      }
    }

    // On-foot nearby living pedestrian / PM patrol car detection
    this.npcNearbyThrottle += dt;
    if (this.npcNearbyThrottle >= 0.14 && this.npcCity3D) {
      this.npcNearbyThrottle = 0;
      const nearbyNpc = this.npcCity3D.findNearestInteractable(this.pos.x, this.pos.y, this.pos.z);
      const nKey = nearbyNpc ? `${nearbyNpc.id}:${nearbyNpc.isPoliceCar ? 'pm' : 'ped'}` : '';
      if (nKey !== this.lastNearbyNpcKey) {
        this.lastNearbyNpcKey = nKey;
        this.callbacks.onNearbyNpcChange?.(nearbyNpc);
      }
    }

    let eyePos: Vector3;
    let lookDir: Vector3;

    if (this.seated) {
      const stillValid = this.furnitureManager.getSeatPose(this.seated.uid);
      if (!stillValid) {
        this.standUpFromFurniture();
      } else {
        this.seated.seatLockTimer = Math.max(0, this.seated.seatLockTimer - dt);
        const wantsStand =
          this.seated.seatLockTimer <= 0 &&
          canAcceptInput &&
          (len > 0.28 || this.keys.has('Space') || this.virtualJump || this.gpJump);
        if (wantsStand) {
          this.standUpFromFurniture();
        }
      }
    }

    if (this.seated) {
      this.vel.set(0, 0, 0);
      this.onGround = true;
      this.walkBobPhase = 0;
      const seatedFov = this.getTargetZoomFov();
      this.camera.fov += (seatedFov - this.camera.fov) * Math.min(1, dt * 10);
      eyePos = new Vector3(this.seated.eyeX, this.seated.eyeY, this.seated.eyeZ);
      this.camera.position.copyFrom(eyePos);
      lookDir = this.getLookDirection();
      this.camera.setTarget(eyePos.add(lookDir));
      if (this.swingTimer > 0) {
        this.swingTimer = Math.max(0, this.swingTimer - dt * 5.2);
      }
      this.handMesh.position.set(0.42, -0.58, 0.68);
      this.handMesh.rotation.set(0.25, -0.55, 0.08);
    } else {
      if (this.flyMode) {
        const speed = FLY_SPEED;
        this.vel.x = moveX * speed;
        this.vel.z = moveZ * speed;
        let vert = 0;
        if (canAcceptInput) {
          if (this.keys.has('Space') || this.virtualJump || this.gpJump) vert += 1;
          if (this.keys.has('ShiftLeft') || this.keys.has('KeyC') || this.virtualDescend || this.gpDescend) vert -= 1;
        }
        this.vel.y = vert * speed * 0.85;
        this.onGround = false;
      } else {
        const speed = sprinting && fwd > 0 ? SPRINT_SPEED : WALK_SPEED;
        this.vel.x = moveX * speed;
        this.vel.z = moveZ * speed;
        this.vel.y += GRAVITY * dt;
        if (this.vel.y < -35) this.vel.y = -35;

        if (canAcceptInput && (this.keys.has('Space') || this.virtualJump || this.gpJump) && this.onGround) {
          this.vel.y = JUMP_VEL;
          this.onGround = false;
        }
      }

      // Smooth FOV zoom / sprint cue
      const zoomFov = this.getTargetZoomFov();
      const targetFov =
        this.tvZoomLevel > 0
          ? zoomFov
          : sprinting && len > 0 && !this.flyMode
            ? BASE_FOV + 0.08
            : BASE_FOV;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 10);

      // Axis-separated AABB collision resolution + smooth stair/ramp auto-step
      const nextX = this.pos.x + this.vel.x * dt;
      this.tryMoveWithAutoStep(nextX, this.pos.z);

      const nextZ = this.pos.z + this.vel.z * dt;
      this.tryMoveWithAutoStep(this.pos.x, nextZ);

      // Clamp player cleanly within the finite flat city perimeter (or inside Delegacia cell while jailed!)
      if (this.npcCity3D?.isPlayerJailed()) {
        this.pos.x = Math.max(12.15, Math.min(14.75, this.pos.x));
        this.pos.z = Math.max(-10.75, Math.min(-6.25, this.pos.z));
      } else {
        this.pos.x = Math.max(TOWN_MIN_X + 0.5, Math.min(TOWN_MAX_X - 0.5, this.pos.x));
        this.pos.z = Math.max(TOWN_MIN_Z + 0.5, Math.min(TOWN_MAX_Z - 0.5, this.pos.z));
      }

      const nextY = this.pos.y + this.vel.y * dt;
      const yBounds = this.getCollisionVerticalBounds(this.pos.x, nextY, this.pos.z);
      if (!yBounds) {
        this.pos.y = Math.max(GROUND_BEDROCK_Y + 1.01, Math.min(WORLD_SIZE_Y - 1.5, nextY));
        this.onGround = false;
      } else {
        if (this.vel.y < 0) {
          this.pos.y = yBounds.maxY + 0.0002;
          this.onGround = true;
        }
        this.vel.y = 0;
      }

      // Head bob & footstep audio
      const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
      if (this.onGround && horizSpeed > 0.5 && len > 0) {
        this.walkBobPhase += dt * horizSpeed * 2.2;
        this.stepDistAccum += horizSpeed * dt;
        if (this.stepDistAccum >= 2.2) {
          this.stepDistAccum = 0;
          const underId = this.world.getBlock(
            Math.floor(this.pos.x),
            Math.floor(this.pos.y - 0.2),
            Math.floor(this.pos.z)
          );
          if (underId !== BlockId.AIR) {
            soundManager.playStep(underId);
          }
        }
      } else {
        this.walkBobPhase = 0;
      }

      const bobY = this.onGround ? Math.sin(this.walkBobPhase) * 0.038 : 0;
      eyePos = new Vector3(this.pos.x, this.pos.y + PLAYER_EYE_H + bobY, this.pos.z);
      this.camera.position.copyFrom(eyePos);

      lookDir = this.getLookDirection();
      this.camera.setTarget(eyePos.add(lookDir));

      // Hand block swing & bob animation
      if (this.swingTimer > 0) {
        this.swingTimer = Math.max(0, this.swingTimer - dt * 5.2);
      }
      const swing = Math.sin(this.swingTimer * Math.PI);
      const handBobX = this.onGround ? Math.cos(this.walkBobPhase * 0.5) * 0.015 : 0;
      const handBobY = this.onGround ? Math.abs(Math.sin(this.walkBobPhase * 0.5)) * 0.018 : 0;
      this.handMesh.position.set(0.42 + handBobX - swing * 0.14, -0.34 - handBobY + swing * 0.06, 0.68 - swing * 0.12);
      this.handMesh.rotation.set(0.15 - swing * 0.65, -0.55 + swing * 0.2, 0.08 + swing * 0.25);

      // Update first-person weapon viewmodel (ADS aim smoothing, recoil kick, reload, muzzle flash, tracers & robbery check)
      if (this.weaponFireCooldown > 0) this.weaponFireCooldown = Math.max(0, this.weaponFireCooldown - dt);
      if (this.weaponRecoil > 0) this.weaponRecoil = Math.max(0, this.weaponRecoil - dt * 5.2);
      if (this.weaponHitMarkerTimer > 0) {
        this.weaponHitMarkerTimer = Math.max(0, this.weaponHitMarkerTimer - dt);
        if (this.weaponHitMarkerTimer === 0) this.weaponHitMarker = 'none';
      }
      if (this.weaponFlashTimer > 0) {
        this.weaponFlashTimer -= dt;
        if (this.weaponFlashTimer <= 0 && this.weaponMuzzleFlash) {
          this.weaponMuzzleFlash.setEnabled(false);
        }
      }
      if (this.weaponReloadTimer > 0) {
        this.weaponReloadTimer -= dt;
        if (this.weaponReloadTimer <= 0 && isWeaponBlock(this.selectedBlock)) {
          this.weaponAmmo[this.selectedBlock] = this.getWeaponSpec(this.selectedBlock).maxAmmo;
          this.weaponReloadTimer = 0;
          this.emitWeaponState(true);
        }
      }

      if (isWeaponBlock(this.selectedBlock) && this.heldFurnitureId === null && !this.activeVehicle && this.weaponRoot) {
        const spec = this.getWeaponSpec(this.selectedBlock);
        const targetAds = this.weaponAds ? 1 : 0;
        this.weaponAdsBlend += (targetAds - this.weaponAdsBlend) * Math.min(1, dt * 14);
        const targetFov = BASE_FOV + (spec.adsFov - BASE_FOV) * this.weaponAdsBlend;
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 12);
        const px = spec.hipPos[0] + (spec.adsPos[0] - spec.hipPos[0]) * this.weaponAdsBlend + handBobX * (1 - this.weaponAdsBlend * 0.8);
        const py = spec.hipPos[1] + (spec.adsPos[1] - spec.hipPos[1]) * this.weaponAdsBlend - handBobY * (1 - this.weaponAdsBlend * 0.8) - (this.weaponReloadTimer > 0 ? 0.14 : 0);
        const pz = spec.hipPos[2] + (spec.adsPos[2] - spec.hipPos[2]) * this.weaponAdsBlend - this.weaponRecoil * 0.08;
        this.weaponRoot.position.set(px, py, pz);
        this.weaponRoot.rotation.set(-this.weaponRecoil * 0.24 - (this.weaponReloadTimer > 0 ? 0.35 : 0), 0, 0);

        // Aimed civilian robbery detection (raises hands scared!)
        this.weaponHudThrottle += dt;
        if (this.weaponHudThrottle >= 0.08) {
          this.weaponHudThrottle = 0;
          this.weaponRobTarget =
            this.npcCity3D?.findAimedRobberyTarget(
              eyePos.x,
              eyePos.y,
              eyePos.z,
              lookDir.x,
              lookDir.y,
              lookDir.z,
              8.5
            ) ?? null;
          this.emitWeaponState(false);
        }
      } else {
        this.weaponAdsBlend = Math.max(0, this.weaponAdsBlend - dt * 10);
        if (this.weaponLastEmitKey !== 'none') {
          this.emitWeaponState(true);
        }
      }

      // Fade bullet tracers
      for (let i = this.weaponTracers.length - 1; i >= 0; i--) {
        const tr = this.weaponTracers[i];
        tr.life -= dt;
        if (tr.life <= 0) {
          tr.mesh.dispose();
          tr.mat.dispose();
          this.weaponTracers.splice(i, 1);
        } else {
          tr.mat.alpha = Math.max(0, tr.life / 0.085);
        }
      }
    }

    // Raycast for targeted block or furniture (screen touch point when holding in Mobile mode, or center look ray)
    const isTouchHolding =
      this.controlMode === 'mobile' && this.activeTouchId !== null && !this.isDraggingLook;
    const target = isTouchHolding
      ? this.raycastFromScreen(this.touchCurrX, this.touchCurrY, 5.5)
      : this.raycastCombined(eyePos.x, eyePos.y, eyePos.z, lookDir.x, lookDir.y, lookDir.z, 6.2);
    this.lastTarget = target;

    // Ghost preview when holding a 3D furniture/decor item
    if (this.heldFurnitureId && !this.modalOpen) {
      const ghostTarget =
        target.kind !== 'none'
          ? target
          : this.raycastCombined(eyePos.x, eyePos.y, eyePos.z, lookDir.x, lookDir.y, lookDir.z, 6.2);
      const placement = this.computeFurniturePlacement(ghostTarget);
      if (placement) {
        this.furnitureManager.updateGhost(
          this.heldFurnitureId,
          placement.x,
          placement.y,
          placement.z,
          placement.yaw,
          true,
          placement.valid,
          placement.scaleX ?? 1,
          placement.scaleY ?? 1
        );
      } else {
        this.furnitureManager.hideGhost();
      }
    } else {
      this.furnitureManager.hideGhost();
    }

    if (target.kind === 'furniture' && (this.controlMode === 'pc' || isTouchHolding || this.heldFurnitureId !== null)) {
      const b = target.furn.worldBox;
      this.targetBox.setEnabled(true);
      this.targetBox.scaling.set(
        Math.max(0.12, b.maxX - b.minX + 0.03),
        Math.max(0.12, b.maxY - b.minY + 0.03),
        Math.max(0.12, b.maxZ - b.minZ + 0.03)
      );
      this.targetBox.position.set(
        (b.minX + b.maxX) * 0.5,
        (b.minY + b.maxY) * 0.5,
        (b.minZ + b.maxZ) * 0.5
      );
    } else if (target.kind === 'voxel' && (this.controlMode === 'pc' || isTouchHolding)) {
      const hit = target.voxel;
      this.targetBox.setEnabled(true);
      const st = this.world.getBlockState(hit.bx, hit.by, hit.bz);
      const def = BLOCKS[hit.blockId];
      if (st.shape === BlockShape.FULL && !def?.specialShape) {
        this.targetBox.scaling.set(1, 1, 1);
        this.targetBox.position.set(hit.bx + 0.5, hit.by + 0.5, hit.bz + 0.5);
      } else {
        const colliders = this.world.getBlockColliders(hit.bx, hit.by, hit.bz);
        if (colliders.length > 0) {
          let minX = Infinity, minY = Infinity, minZ = Infinity;
          let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
          for (const c of colliders) {
            if (c.minX < minX) minX = c.minX;
            if (c.minY < minY) minY = c.minY;
            if (c.minZ < minZ) minZ = c.minZ;
            if (c.maxX > maxX) maxX = c.maxX;
            if (c.maxY > maxY) maxY = c.maxY;
            if (c.maxZ > maxZ) maxZ = c.maxZ;
          }
          const sx = Math.max(0.085, maxX - minX);
          const sy = Math.max(0.085, maxY - minY);
          const sz = Math.max(0.085, maxZ - minZ);
          this.targetBox.scaling.set(sx, sy, sz);
          this.targetBox.position.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
        } else {
          this.targetBox.scaling.set(1, 1, 1);
          this.targetBox.position.set(hit.bx + 0.5, hit.by + 0.5, hit.bz + 0.5);
        }
      }
    } else {
      this.targetBox.setEnabled(false);
    }

    if (target.kind === 'furniture') {
      const fDef = FURNITURE_BY_ID[target.furn.furnitureId];
      let furnName = fDef?.name ?? 'Móvel';
      if (fDef?.seat) {
        const hint =
          fDef.seat.kind === 'lie'
            ? 'Deitar'
            : fDef.seat.kind === 'bath'
              ? 'Relaxar'
              : 'Sentar';
        furnName = `${furnName} (${hint})`;
      } else if (fDef?.hasScreen) {
        furnName = `${furnName} (Controle)`;
      } else if (fDef?.hasLed) {
        furnName = `${furnName} (LED)`;
      }
      if (furnName !== this.lastTargetName) {
        this.lastTargetName = furnName;
        this.callbacks.onTargetChange?.(furnName);
      }
    } else if (target.kind === 'voxel') {
      const hit = target.voxel;
      const baseName = BLOCKS[hit.blockId]?.name ?? null;
      const isFinishTool =
        this.heldFurnitureId === null &&
        (this.selectedBlock === BlockId.TROWEL || this.selectedBlock === BlockId.PAINT_ROLLER);
      const name =
        baseName && isFinishTool
          ? `${baseName} · ${FACE_DIR_LABELS[normalToFaceDir(hit.nx, hit.ny, hit.nz)]}`
          : baseName;
      if (name !== this.lastTargetName) {
        this.lastTargetName = name;
        this.callbacks.onTargetChange?.(name);
      }
    } else if (this.lastTargetName !== null) {
      this.lastTargetName = null;
      this.callbacks.onTargetChange?.(null);
    }

    // Mobile 1-second still hold activates near-instant continuous chain-breaking while finger stays pressed
    const canHoldBreakVoxel =
      target.kind === 'voxel' &&
      target.voxel.by > GROUND_BEDROCK_Y &&
      Boolean(BLOCKS[target.voxel.blockId]?.breakable);
    const canHoldBreakFurniture = target.kind === 'furniture';
    if (isTouchHolding && this.chainBreakActive) {
      if (this.chainBreakCooldown > 0) {
        this.chainBreakCooldown -= dt;
      }
      if ((canHoldBreakVoxel || canHoldBreakFurniture) && this.chainBreakCooldown <= 0) {
        this.breakTarget(target);
        this.chainBreakCooldown = CHAIN_BREAK_INTERVAL;
        this.swingTimer = 0.55;
      }
      if (this.crackBox.isEnabled()) {
        this.lastCrackStage = -1;
        this.crackBox.setEnabled(false);
        this.callbacks.onBreakProgress?.(0, 0, 0);
      }
    } else if (isTouchHolding && (canHoldBreakVoxel || canHoldBreakFurniture)) {
      this.holdBreakTimer += dt;
      if (this.holdBreakTimer > 0.18) {
        const progress = Math.min(1, (this.holdBreakTimer - 0.18) / (BREAK_HOLD_DURATION - 0.18));
        const stage = Math.min(4, Math.floor(progress * 5));

        if (target.kind === 'voxel') {
          const hit = target.voxel;
          this.crackBox.setEnabled(true);
          const hitSpecial = BLOCKS[hit.blockId]?.specialShape;
          if (hitSpecial === 'ceramic' || hitSpecial === 'asphalt') {
            this.crackBox.scaling.set(1, 0.085, 1);
            this.crackBox.position.set(hit.bx + 0.5, hit.by + 0.0425, hit.bz + 0.5);
          } else {
            this.crackBox.scaling.set(1, 1, 1);
            this.crackBox.position.set(hit.bx + 0.5, hit.by + 0.5, hit.bz + 0.5);
          }
          if (stage !== this.lastCrackStage) {
            this.lastCrackStage = stage;
            this.crackMat.diffuseTexture = this.crackTextures[stage];
          }
        } else {
          this.crackBox.setEnabled(false);
        }

        const soundStep = Math.floor((this.holdBreakTimer - 0.18) / 0.22);
        if (soundStep > this.holdSoundStep && progress < 1) {
          this.holdSoundStep = soundStep;
          soundManager.playStep(target.kind === 'voxel' ? target.voxel.blockId : BlockId.PLANKS);
          this.swingTimer = 0.55;
        }

        this.callbacks.onBreakProgress?.(progress, this.touchCurrX, this.touchCurrY);
      }

      if (this.holdBreakTimer >= BREAK_HOLD_DURATION) {
        this.beginUndoAction(true);
        this.breakTarget(target);
        this.holdBreakTimer = 0;
        this.holdDidBreak = true;
        this.chainBreakActive = true;
        this.chainBreakCooldown = CHAIN_BREAK_INTERVAL;
        this.holdSoundStep = 0;
        this.lastCrackStage = -1;
        this.crackBox.setEnabled(false);
        this.callbacks.onBreakProgress?.(0, 0, 0);
      }
    } else {
      if (this.holdBreakTimer > 0 || this.crackBox.isEnabled()) {
        this.holdBreakTimer = 0;
        this.holdSoundStep = 0;
        this.lastCrackStage = -1;
        this.crackBox.setEnabled(false);
        this.callbacks.onBreakProgress?.(0, 0, 0);
      }
    }

    // Throttled coordinate HUD updates & periodic player state save
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      const rx = Math.floor(this.pos.x);
      const ry = Math.floor(this.pos.y);
      const rz = Math.floor(this.pos.z);
      const key = `${rx},${ry},${rz}`;
      if (key !== this.lastPosReport) {
        this.lastPosReport = key;
        this.callbacks.onPositionChange?.(rx, ry, rz);
      }
    }

    this.savePosThrottle += dt;
    if (this.savePosThrottle >= 1.5) {
      this.savePosThrottle = 0;
      this.persistPlayerNow();
    }
  }

  private update(dt: number): void {

    // Stream infinite chunks around player (count + ms budgeted per frame to prevent lag)
    this.world.updateStreaming(this.pos.x, this.pos.z);

    // Distance-cull distant furniture meshes periodically
    this.furnitureCullThrottle += dt;
    if (this.furnitureCullThrottle >= 0.35) {
      this.furnitureCullThrottle = 0;
      if (this.graphicsSettings.furnitureCulling) {
        this.furnitureManager.updateDistanceCulling(
          this.pos.x,
          this.pos.z,
          this.graphicsSettings.renderRadius * CHUNK_SIZE + 8
        );
      }
    }

    // Continuous smooth sun/moon arc, crossfading panoramic sky dome & smart-cached shadows
    this.updateSkyAndSun(dt, false);

    this.updateParticles(dt);
    this.updateActiveTnts(dt);
    this.furnitureManager.updateAnimations(dt, this.pos.x, this.pos.y, this.pos.z);
    this.venezianaManager.update(dt);
    this.remotePlayersManager.sync(this.remotePlayersTarget, dt);

    if (!this.started) {
      // Lightweight scenic orbit camera around current position on title screen
      this.orbitAngle += dt * 0.1;
      const cx = this.pos.x + Math.cos(this.orbitAngle) * 18;
      const cz = this.pos.z + Math.sin(this.orbitAngle) * 18;
      this.camera.position.set(cx, this.pos.y + 8.5, cz);
      this.tempOrbitTarget.set(this.pos.x, this.pos.y + 1.0, this.pos.z);
      this.camera.setTarget(this.tempOrbitTarget);
      this.targetBox.setEnabled(false);
      this.crackBox.setEnabled(false);
      this.handMesh.setEnabled(false);
      this.furnitureManager.hideGhost();
      return;
    }

    // Adaptive FPS stabilizer for very weak/old mobile devices ("Pocket antigo")
    if ((this.isMobileGpu || this.isWeakDevice) && !this.modalOpen && this.smoothedFps < 19) {
      this.adaptiveLowFpsSec += dt;
      if (this.adaptiveLowFpsSec >= 3.0) {
        this.adaptiveLowFpsSec = 0;
        if (this.graphicsSettings.grassTufts || this.graphicsSettings.lampShadows) {
          this.graphicsSettings.grassTufts = false;
          this.graphicsSettings.lampShadows = false;
          this.world.setChunkSettings({
            renderRadius: this.graphicsSettings.renderRadius,
            maxGenPerFrame: 1,
            maxMeshPerFrame: 1,
            chunkBuildBudgetMs: 4,
            grassTufts: false,
          });
          this.clearAllLampLights();
        } else if (this.adaptiveScaleExtra < 0.45) {
          this.adaptiveScaleExtra = Math.min(0.45, this.adaptiveScaleExtra + 0.15);
          const baseScaling = 1 / Math.max(0.5, Math.min(1, this.graphicsSettings.resolutionScale));
          this.engine.setHardwareScalingLevel(Math.min(2.45, baseScaling + this.adaptiveScaleExtra));
        }
      }
    } else if (this.smoothedFps > 24) {
      this.adaptiveLowFpsSec = 0;
    }

    // Live spatial audio + wall muffling + subtle camera sub-bass micro-shake for Sony AV rack!
    const nearestRack = this.furnitureManager.getNearestSonyRackPos(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z
    );
    if (nearestRack) {
      sonyAudioEngine.setActiveRack(nearestRack.uid);
      const st = sonyAudioEngine.getState();
      this.tempRackVec.set(nearestRack.x, nearestRack.y, nearestRack.z);
      const occluded = this.isScreenPointOccluded(this.camera.position, this.tempRackVec);
      let effVol = 0;
      if (!soundManager.isMuted() && st.power && nearestRack.dist < 26) {
        const distNorm = Math.max(0, Math.min(1, (nearestRack.dist - 2.2) / 23.8));
        const distFactor = nearestRack.dist <= 2.2 ? 1 : Math.pow(1 - distNorm, 1.75);
        const wallFactor = occluded ? 0.34 : 1;
        effVol = Math.max(0, Math.min(100, Math.round(st.volume * distFactor * wallFactor)));
      }
      sonyAudioEngine.updateSpatialAudio(effVol, occluded, dt);
      if (st.power && st.playing && st.rumbleDrive > 0.35 && nearestRack.dist < 6.0) {
        const near = Math.max(0, 1 - nearestRack.dist / 6.0);
        this.pendingBassShakeAmp = (st.rumbleDrive - 0.35) * near * 0.014;
      } else {
        this.pendingBassShakeAmp = 0;
      }
    } else {
      sonyAudioEngine.setActiveRack(null);
      sonyAudioEngine.updateSpatialAudio(0, false, dt);
      this.pendingBassShakeAmp = 0;
    }

    this.updatePlayer(dt);
    if (this.vehicles3D) {
      this.vehicles3D.update(dt, this.activeVehicle?.seat === 0 ? this.activeVehicle.carId : null);
      const bumpedCarIds = this.vehicles3D.consumeNetDirtyCarIds();
      for (const bumpedId of bumpedCarIds) {
        const bumpedNet = this.vehicles3D.getVehicleNetState(bumpedId);
        if (bumpedNet) this.callbacks.onVehicleStateEmit?.(bumpedNet);
      }
    }
    if (this.pendingBassShakeAmp > 0.0002) {
      this.camera.position.x += (Math.random() - 0.5) * this.pendingBassShakeAmp;
      this.camera.position.y += (Math.random() - 0.5) * this.pendingBassShakeAmp;
    }
    this.updateTvScreenProjection();
    this.updatePcScreenProjection();

    worldSim.tick(dt);
    this.powerGrid3D?.update(dt, this.pos);
    this.cityInteriors3D?.update(dt);
    this.policeObstacleScratch.length = 0;
    if (this.vehicles3D) {
      const playerCars = this.vehicles3D.getCarWorldPositions();
      for (let i = 0; i < playerCars.length; i++) this.policeObstacleScratch.push(playerCars[i]);
    }
    if (this.civilianTraffic3D) {
      const trafficCars = this.civilianTraffic3D.getTrafficPositions();
      for (let i = 0; i < trafficCars.length; i++) this.policeObstacleScratch.push(trafficCars[i]);
    }
    this.npcCity3D?.update(
      dt,
      this.pos,
      this.policeObstacleScratch,
      this.camera.position,
      this.activeVehicle !== null || this.modalOpen
    );
    this.crimeScene3D?.update(dt, this.pos);
    if (this.civilianTraffic3D) {
      this.trafficObstacleScratch.length = 0;
      if (this.vehicles3D) {
        const playerCars = this.vehicles3D.getCarWorldPositions();
        for (let i = 0; i < playerCars.length; i++) this.trafficObstacleScratch.push(playerCars[i]);
      }
      if (this.npcCity3D) {
        const policeCars = this.npcCity3D.getPoliceCarPositions();
        for (let i = 0; i < policeCars.length; i++) this.trafficObstacleScratch.push(policeCars[i]);
      }
      this.civilianTraffic3D.update(dt, this.pos, this.trafficObstacleScratch);
    }
    this.commerceCheckThrottle += dt;
    if (this.commerceCheckThrottle >= 0.16) {
      this.commerceCheckThrottle = 0;
      const nearbyCommerce = this.cityInteriors3D?.findNearestInteractive(
        this.pos.x,
        this.pos.y,
        this.pos.z
      ) ?? null;
      const nextCommerceId = nearbyCommerce?.id ?? null;
      if (nextCommerceId !== this.lastNearbyCommerceId) {
        this.lastNearbyCommerceId = nextCommerceId;
        this.callbacks.onNearbyCommerceChange?.(nearbyCommerce);
      }
    }
    this.lampSyncThrottle += dt;
    if (this.shadowCastersDirty || this.lampSyncThrottle >= 0.8) {
      this.lampSyncThrottle = 0;
      this.syncLampLights(false);
      this.venezianaManager.sync(this.world.getVenezianaWindowStates());
    }
  }

  public dispose(): void {
    this.disposed = true;
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    document.removeEventListener('mousemove', this.onMouseMoveBound);
    this.canvas.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    this.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    window.removeEventListener('wheel', this.onWheelBound);
    this.canvas.removeEventListener('contextmenu', this.onContextMenuBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    window.removeEventListener('beforeunload', this.onBeforeUnloadBound);
    window.removeEventListener('blur', this.onBlurBound);

    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
    this.persistPlayerNow();
    this.clearSeatState();
    this.closeTvRemote();
    this.clearActiveTnts();
    this.clearAllLampLights();
    this.lampGlowMat?.dispose();
    this.lampGlowMat = null;
    this.furnitureManager.dispose();
    this.venezianaManager.dispose();
    this.remotePlayersManager.dispose();
    this.powerGrid3D?.dispose();
    this.cityInteriors3D?.dispose();
    this.vehicles3D?.dispose();
    this.npcCity3D?.dispose();
    this.crimeScene3D?.dispose();
    this.civilianTraffic3D?.dispose();
    this.civilianTraffic3D = null;
    this.world.dispose();
    this.scene.dispose();
    this.engine.dispose();
  }

  public syncTotalGameMinutes(totalMinutes: number): void {
    if (Number.isFinite(totalMinutes)) {
      this.totalGameMinutes = totalMinutes;
    }
  }

  public setGameHour(hour: number, minute = 0): void {
    const exact = ((hour + minute / 60) % 24 + 24) % 24;
    if (Math.abs(exact - this.gameHourFloat) > 0.35 && Math.abs(exact - this.gameHourFloat) < 23.65) {
      this.gameHourFloat = exact;
      this.updateSkyAndSun(0, true);
    } else {
      this.gameHourFloat = exact;
    }
    this.cityInteriors3D?.setGameHour(hour);
    this.npcCity3D?.setGameHour(hour);
  }

  public getNearbyCitizens(): NearbyCitizenOption[] {
    return this.npcCity3D?.getNearbyCitizens(this.pos.x, this.pos.z) ?? [];
  }

  public getPoliceCallSnapshot(): PoliceCallSnapshot {
    return (
      this.npcCity3D?.getPoliceCallSnapshot() ?? {
        status: 'idle',
        reason: '',
        unitNumber: '',
        distance: 0,
        message: 'Central 190 pronta.',
      }
    );
  }

  public dispatchPolice190(opts: {
    reason: string;
    customText: string;
    suspectNpcId?: string | null;
  }): PoliceCallSnapshot | null {
    if (!this.npcCity3D) return null;
    return this.npcCity3D.dispatchPolice190({
      playerX: this.pos.x,
      playerZ: this.pos.z,
      reason: opts.reason,
      customText: opts.customText,
      suspectNpcId: opts.suspectNpcId,
    });
  }

  public submitPoliceReportExplanation(text: string): void {
    if (!this.npcCity3D) return;
    const snap = this.npcCity3D.submitPoliceReportExplanation(text);
    if (snap) this.callbacks.onNpcDialogChange?.(snap);
  }

  public accuseNpcToPolice(suspectNpcId: string): void {
    if (!this.npcCity3D) return;
    const snap = this.npcCity3D.accuseNpcToPolice(suspectNpcId);
    if (snap) this.callbacks.onNpcDialogChange?.(snap);
  }

  public respondToPlayerStop(action: 'cooperate' | 'argue' | 'resist' | 'flee' | 'surrender'): void {
    this.npcCity3D?.respondToPlayerStop(action);
  }

  public serveJailEarly(): void {
    this.npcCity3D?.serveJailEarly();
  }

  public interactNearestNpc(): boolean {
    if (this.activeVehicle || !this.npcCity3D) return false;
    const nearby = this.npcCity3D.findNearestInteractable(this.pos.x, this.pos.y, this.pos.z);
    if (!nearby) return false;
    const snap = this.npcCity3D.openDialog(nearby.id);
    if (!snap) return false;
    this.activeNpcDialogId = nearby.id;
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
    this.callbacks.onNpcDialogChange?.(snap);
    return true;
  }

  public performNpcAction(npcId: string, actionId: NpcActionId): void {
    if (!this.npcCity3D) return;
    const snap = this.npcCity3D.performAction(npcId, actionId);
    if (!snap) {
      this.closeNpcDialog();
      return;
    }
    if (snap.lastReaction === 'flee') {
      this.activeNpcDialogId = null;
      this.callbacks.onToast?.(`${snap.profile.name} saiu correndo!`);
      this.callbacks.onNpcDialogChange?.(null);
      return;
    }
    this.callbacks.onNpcDialogChange?.(snap);
  }

  public sendNpcReply(npcId: string, replyId: string): void {
    if (!this.npcCity3D) return;
    const snap = this.npcCity3D.sendReply(npcId, replyId);
    if (!snap) {
      this.closeNpcDialog();
      return;
    }
    if (snap.lastReaction === 'flee') {
      this.activeNpcDialogId = null;
      this.callbacks.onToast?.(`${snap.profile.name} ficou bravo(a) e foi embora!`);
      this.callbacks.onNpcDialogChange?.(null);
      return;
    }
    if (snap.lastReaction === 'follow') {
      this.callbacks.onToast?.(`${snap.profile.name} está te acompanhando!`);
    }
    this.callbacks.onNpcDialogChange?.(snap);
  }

  public closeNpcDialog(): void {
    if (this.activeNpcDialogId && this.npcCity3D) {
      this.npcCity3D.closeDialog(this.activeNpcDialogId);
      this.activeNpcDialogId = null;
    }
    this.callbacks.onNpcDialogChange?.(null);
  }
}
