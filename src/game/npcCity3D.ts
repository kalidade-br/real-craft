import {
  Color3,
  DynamicTexture,
  Engine,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import {
  buildRepliesForContext,
  generateNpcProfile,
  getNpcActions,
  getNpcGreeting,
  NPC_PERSONALITIES,
  NpcActionId,
  NpcAgeGroup,
  NpcDialogSnapshot,
  NpcProfile,
  NpcReactionType,
  NpcReplyOption,
  runNpcAction,
} from './npcCatalog';
import {
  drawMinecraftFacePixels,
  drawMinecraftTorsoPixels,
  MINECRAFT_PEOPLE_SKINS,
  MinecraftSkinSpec,
} from './minecraftSkins';
import { getTownSidewalkCells, SidewalkCell } from './town';
import { generateAmbientBubble, generateStreetChatter } from './realisticDialogue';
import { isSpeechActive, speakText, type VoiceRole } from './voiceEngine';
import {
  rayIntersectVehicleObb,
  worldSim,
  type RealWitnessRecord,
  type VehicleRayHit,
} from './worldSimulation';

export interface NearbyNpcInfo {
  id: string;
  name: string;
  ageGroup: NpcAgeGroup;
  personalityLabel: string;
  badgeColor: string;
  isPoliceCar: boolean;
  dist: number;
}

export type PoliceCallStatus =
  | 'idle'
  | 'en_route'
  | 'questioning'
  | 'arresting'
  | 'transporting'
  | 'jailed';

export interface PoliceCallSnapshot {
  status: PoliceCallStatus;
  reason: string;
  unitNumber: string;
  distance: number;
  suspectName?: string;
  message: string;
}

export interface NearbyCitizenOption {
  id: string;
  name: string;
  dist: number;
  personalityLabel: string;
  faceUrl: string;
}

export type PlayerEncounterPhase =
  | 'idle'
  | 'approaching'
  | 'stopped'
  | 'chasing'
  | 'searching'
  | 'arrested_ride'
  | 'jailed';

export interface PlayerStateSnapshot {
  holdingContraband: boolean;
  holdingWeapon: boolean;
  sprinting: boolean;
  underRoof: boolean;
  shirtHex?: string;
  pantsHex?: string;
  hairHex?: string;
  skinHex?: string;
}

export interface PlayerEncounterSnapshot {
  phase: PlayerEncounterPhase;
  unitNumber: string;
  officerName: string;
  message: string;
  escapeDistance?: number;
  escapeTimerLeft?: number;
  arrestGameMinutes?: number;
  releaseGameMinutes?: number;
  remainingGameMinutes?: number;
  jailTotalGameMinutes?: number;
  escapePenaltyDays?: number;
  cellmates?: string[];
}

type NpcBehavior =
  | 'walk'
  | 'idle_look'
  | 'chat_npc'
  | 'react'
  | 'flee'
  | 'cover'
  | 'observe'
  | 'follow'
  | 'dialog'
  | 'stopped'
  | 'arrested'
  | 'jailed';

interface PedestrianEntity {
  id: string;
  profile: NpcProfile;
  root: TransformNode;
  headPivot: TransformNode;
  mouthMesh?: Mesh;
  armL: TransformNode;
  armR: TransformNode;
  legL: TransformNode;
  legR: TransformNode;
  bubbleMesh: Mesh;
  bubbleTex: DynamicTexture;
  bubbleMat: StandardMaterial;
  ownMaterials: StandardMaterial[];
  ownTextures: DynamicTexture[];
  x: number;
  y: number;
  z: number;
  yaw: number;
  cellKey: string;
  targetCellKey: string;
  prevCellKey: string;
  walkSpeed: number;
  walkPhase: number;
  behavior: NpcBehavior;
  behaviorTimer: number;
  reactionType: NpcReactionType;
  thoughtTimer: number;
  greetCooldown: number;
  greetedPeriod: string | null;
  bubbleTimer: number;
  bubbleText: string;
  bubbleShown: boolean;
  chatPartnerId: string | null;
  followTimer: number;
  heightScale: number;
  lastReplies: NpcReplyOption[];
  lastSpokenText: string;
  lastReaction: NpcReactionType;
  visible: boolean;
  policeCarId?: string;
  stationed?: boolean;
  homeYaw?: number;
  jailTimer?: number;
  hp?: number;
  wounded?: boolean;
  bleedTimer?: number;
  dead?: boolean;
  corpseTimer?: number;
  bloodMesh?: Mesh | null;
  handsUpTimer?: number;
  robbedCooldown?: number;
  weaponKind?: 'pistol' | 'rifle';
  staggerTimer?: number;
  staggerDirX?: number;
  staggerDirZ?: number;
  limpTimer?: number;
  coverX?: number;
  coverZ?: number;
  observeX?: number;
  observeZ?: number;
  customMeta?: {
    name: string;
    personalityLabel: string;
    badgeColor: string;
    thought: string;
  };
}

interface PatrolWaypoint {
  x: number;
  z: number;
}

type PoliceVehicleModel = 'pickup' | 'compact';

interface PoliceCarEntity {
  id: string;
  model: PoliceVehicleModel;
  unitNumber: string;
  parked: boolean;
  officerNpcId: string;
  root: TransformNode;
  wheels: TransformNode[];
  driverHeadPivot: TransformNode | null;
  driverNode: TransformNode | null;
  partnerNode: TransformNode | null;
  driverSkinId?: string;
  partnerSkinId?: string;
  steeringWheel: TransformNode | null;
  beaconLeftMat: StandardMaterial;
  beaconRightMat: StandardMaterial;
  haloLeftMat: StandardMaterial;
  haloRightMat: StandardMaterial;
  wallWashLeftMesh: Mesh;
  wallWashRightMesh: Mesh;
  wallWashLeftMat: StandardMaterial;
  wallWashRightMat: StandardMaterial;
  groundGlowMesh: Mesh;
  groundGlowMat: StandardMaterial;
  headLightMat: StandardMaterial;
  tailLightMat: StandardMaterial;
  waypoints: PatrolWaypoint[];
  wpIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  baseSpeed: number;
  wheelRot: number;
  flashPhase: number;
  flashLeftOn: boolean;
  flashRightOn: boolean;
  flashIntensity: number;
  occlusionFactor: number;
  active: boolean;
  stoppingForPlayer: boolean;
}

export type VoxelLightOpacity = 'empty' | 'glass' | 'opaque';

const ROAD_SURFACE_Y = 6.082;
const SIDEWALK_SURFACE_Y = 6.24;

// Builds a pure RIGHT-TURN closed loop keeping police viaturas strictly in the
// RIGHT-HAND lane (faixa da direita) of every paved road from town.ts, with
// smooth curved intersection arcs so they NEVER cut corners or hit median poles!
function buildRightLaneLoop(corners: PatrolWaypoint[], turnRadius = 2.6): PatrolWaypoint[] {
  const out: PatrolWaypoint[] = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const prev = corners[(i - 1 + n) % n];
    const curr = corners[i];
    const next = corners[(i + 1) % n];
    const dxIn = curr.x - prev.x;
    const dzIn = curr.z - prev.z;
    const lenIn = Math.hypot(dxIn, dzIn) || 1;
    const uxIn = dxIn / lenIn;
    const uzIn = dzIn / lenIn;

    const dxOut = next.x - curr.x;
    const dzOut = next.z - curr.z;
    const lenOut = Math.hypot(dxOut, dzOut) || 1;
    const uxOut = dxOut / lenOut;
    const uzOut = dzOut / lenOut;

    const r = Math.min(turnRadius, lenIn * 0.3, lenOut * 0.3);
    const pStart = { x: curr.x - uxIn * r, z: curr.z - uzIn * r };
    const pEnd = { x: curr.x + uxOut * r, z: curr.z + uzOut * r };
    // Quadratic Bézier midpoint for a crisp, natural right-lane curb turn
    const pMid = {
      x: 0.25 * pStart.x + 0.5 * curr.x + 0.25 * pEnd.x,
      z: 0.25 * pStart.z + 0.5 * curr.z + 0.25 * pEnd.z,
    };
    out.push(pStart, pMid, pEnd);
  }
  return out;
}

// Exact right-hand lane coordinates (forward = (sin yaw, cos yaw), right = (cos yaw, -sin yaw)):
// - Av. Horizonte Central [35..47], median poles at x=41.0: +Z -> x=44.0 | -Z -> x=38.0
// - Rua das Acácias [-9..-3]: +Z -> x=-4.5 | -Z -> x=-7.5
// - Rua das Gaivotas [80..87]: +Z -> x=85.25 | -Z -> x=81.75
// - Rua do Ipê Amarelo sul [-57..-51]: +Z -> x=-52.5 | -Z -> x=-55.5
// - Av. do Sol Poente [-51..-43]: +X -> z=-49.0 | -X -> z=-45.0
// - Rua das Bromélias [44..51]: +X -> z=45.75 | -X -> z=49.25
// - Rua da Harmonia [-96..-89]: +X -> z=-94.25 | -X -> z=-90.75
// - Rua das Laranjeiras [89..96]: +X -> z=90.75 | -X -> z=94.25
const PATROL_LOOP_1: PatrolWaypoint[] = buildRightLaneLoop([
  { x: -4.5, z: -45.0 },
  { x: -4.5, z: 45.75 },
  { x: 38.0, z: 45.75 },
  { x: 38.0, z: -45.0 },
]);

const PATROL_LOOP_2: PatrolWaypoint[] = buildRightLaneLoop([
  { x: 44.0, z: -90.75 },
  { x: 44.0, z: 90.75 },
  { x: 81.75, z: 90.75 },
  { x: 81.75, z: -90.75 },
]);

const PATROL_LOOP_3: PatrolWaypoint[] = buildRightLaneLoop([
  { x: -52.5, z: -90.75 },
  { x: -52.5, z: -49.0 },
  { x: -7.5, z: -49.0 },
  { x: -7.5, z: -90.75 },
]);

const PATROL_LOOP_4: PatrolWaypoint[] = buildRightLaneLoop([
  { x: -4.5, z: 49.25 },
  { x: -4.5, z: 90.75 },
  { x: 38.0, z: 90.75 },
  { x: 38.0, z: 49.25 },
]);

const CELL_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + wrapAngle(b - a) * Math.min(1, t);
}

function createAngledGlassPanel(
  name: string,
  width: number,
  yBot: number,
  zBot: number,
  yTop: number,
  zTop: number,
  thickness: number,
  mat: StandardMaterial,
  parent: TransformNode
): Mesh {
  const dy = yTop - yBot;
  const dz = zTop - zBot;
  const height = Math.sqrt(dy * dy + dz * dz);
  const mesh = MeshBuilder.CreateBox(name, { width, height, depth: thickness }, parent.getScene());
  mesh.position.set(0, (yBot + yTop) * 0.5, (zBot + zTop) * 0.5);
  mesh.rotation.x = Math.atan2(dz, dy);
  mesh.material = mat;
  mesh.parent = parent;
  return mesh;
}

function createRadialRedGlowTexture(scene: Scene, name: string): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 128, height: 128 }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 40, 40, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 16, 16, 0.55)');
  grad.addColorStop(0.7, 'rgba(220, 0, 0, 0.18)');
  grad.addColorStop(1, 'rgba(200, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  tex.hasAlpha = true;
  tex.update();
  return tex;
}

export class NpcCity3D {
  private scene: Scene;
  private root: TransformNode;
  private sidewalkMap = new Map<string, SidewalkCell>();
  private sidewalkKeys: string[] = [];
  private faceMatCache = new Map<string, StandardMaterial>();
  private faceTexCache = new Map<string, Texture>();
  private pedestrians: PedestrianEntity[] = [];
  private policeCars: PoliceCarEntity[] = [];
  private giroPoolLights: PointLight[] = [];
  private usedFaceIds = new Set<string>();
  private usedCombos = new Set<string>();
  private usedNames = new Set<string>();
  private currentHour = 10;
  private isNight = false;
  private isSunset = false;
  private activeDialogNpcId: string | null = null;
  private disposed = false;
  private worldBlockQuery: ((bx: number, by: number, bz: number) => VoxelLightOpacity) | null = null;
  private poleQuery: (() => Array<{ x: number; z: number; r: number }>) | null = null;
  private onToast: ((msg: string) => void) | null = null;
  private onPoliceCallChange: ((snap: PoliceCallSnapshot) => void) | null = null;
  private onForceDialogOpen: ((snap: NpcDialogSnapshot) => void) | null = null;
  private onPlayerEncounterChange: ((snap: PlayerEncounterSnapshot) => void) | null = null;
  private onTeleportPlayer: ((x: number, y: number, z: number, yaw?: number) => void) | null = null;
  private onAdvanceGameDay: (() => void) | null = null;
  // Armed foot officers reused cleanly for autonomous night stops/searches, 190 dispatches & player stops!
  private footOffA!: PedestrianEntity;
  private footOffB!: PedestrianEntity;
  private dismountedCarId: string | null = null;
  private returningCarId: string | null = null;
  private returnTimer = 0;
  private cellmateIds = new Set<string>();
  private cellmateChatCooldown = 14;
  private autoStopCooldown = 14;
  private recentCrimeMemoryTimer = 0;
  private aiFrameTick = 0;
  private policeCarHp = new Map<string, number>();
  private dispatchedSceneCarId: string | null = null;
  private dispatchedSceneTarget: {
    x: number;
    z: number;
    witnessed: boolean;
    reasonLabel: string;
    timer: number;
  } | null = null;
  private pendingPoliceDispatch: {
    timer: number;
    x: number;
    z: number;
    witnessed: boolean;
    reasonLabel: string;
  } | null = null;
  private activeStop: {
    carId: string;
    targetNpcId: string;
    phase: 'approach' | 'question' | 'search' | 'release' | 'return';
    timer: number;
    stepIdx: number;
    willDetain: boolean;
  } | null = null;
  private activeCall: {
    status: PoliceCallStatus;
    carId: string;
    reason: string;
    customText: string;
    suspectNpcId: string | null;
    targetX: number;
    targetZ: number;
    phaseTimer: number;
    lastEmit: number;
    dialogOpened?: boolean;
  } | null = null;
  private playerStopCooldown = 48;
  private wallRayTick = 0;
  private getGameMinutes: (() => number) | null = null;
  private onSetGameMinutes: ((totalMinutes: number) => void) | null = null;
  private onTriggerWantedBroadcast: ((clothesDesc: string, streetName?: string) => void) | null = null;
  private playerStateQuery: (() => PlayerStateSnapshot) | null = null;
  private playerEncounter: {
    phase: PlayerEncounterPhase;
    carId: string | null;
    approachTimer: number;
    escapeHold: number;
    searchTimer: number;
    searchIdx: number;
    searchPoints: Array<{ x: number; z: number }>;
    searchKnowsSuspect?: boolean;
    rideTimer: number;
    arrestGameMinutes: number;
    releaseGameMinutes: number;
    jailTotalGameMinutes: number;
    escapePenaltyDays: number;
    lastEmit: number;
    message: string;
  } = {
    phase: 'idle',
    carId: null,
    approachTimer: 0,
    escapeHold: 0,
    searchTimer: 0,
    searchIdx: 0,
    searchPoints: [],
    searchKnowsSuspect: true,
    rideTimer: 0,
    arrestGameMinutes: 0,
    releaseGameMinutes: 0,
    jailTotalGameMinutes: 1440,
    escapePenaltyDays: 0,
    lastEmit: 0,
    message: '',
  };

  private excludedPlayerSkinId: string | null = null;

  constructor(scene: Scene, excludedPlayerSkinId?: string | null) {
    this.scene = scene;
    this.excludedPlayerSkinId = excludedPlayerSkinId?.trim() || null;
    this.root = new TransformNode('npc_city_root', scene);

    // Create 2 shared ZERO-LAG crimson PointLights pooled across the 2 closest PM patrol cars!
    // Pinned right after sun/sky lights in scene.lights with wider realistic range (28m) +
    // fast voxel LOS occlusion so red light illuminates the street & facades far WITHOUT bleeding through walls!
    for (let i = 0; i < 2; i++) {
      const pl = new PointLight(`pm_giro_pool_${i}`, new Vector3(0, -100, 0), scene);
      pl.diffuse = new Color3(1.0, 0.04, 0.04);
      pl.specular = new Color3(0.95, 0.14, 0.14);
      pl.range = 28;
      pl.intensity = 0;
      this.giroPoolLights.push(pl);
    }
    this.pinGiroLightsToFront();

    // Index real sidewalk cells from town.ts (within playable town core)
    const cells = getTownSidewalkCells();
    for (const c of cells) {
      if (c.isInner) continue;
      if (Math.abs(c.x) > 96 || Math.abs(c.z) > 96) continue;
      const k = `${c.x},${c.z}`;
      this.sidewalkMap.set(k, c);
      this.sidewalkKeys.push(k);
    }

    // Create 13 diverse civilian slots (8 adults, 2 elders, 3 children)
    // Visibility & count dynamically match the time of day!
    const roster: NpcAgeGroup[] = [
      'adult',
      'adult',
      'adult',
      'child',
      'adult',
      'elder',
      'adult',
      'child',
      'adult',
      'elder',
      'adult',
      'child',
      'adult',
    ];
    roster.forEach((kind, i) => {
      const id = `ped_${i + 1}`;
      const entity = this.createPedestrian(id, kind);
      this.pedestrians.push(entity);
    });

    // Build PM fleet: 2 White Double-Cab Pickups (like reference photo!) + 2 White Compact Patrol Cars
    // PLUS 1 parked White PM Pickup right inside the Delegacia parking patio!
    this.policeCars.push(this.createPoliceCar('pm_car_1', 'pm_off_1', PATROL_LOOP_1, 0, 'pickup', '0942', false));
    this.policeCars.push(this.createPoliceCar('pm_car_2', 'pm_off_2', PATROL_LOOP_2, 2, 'compact', '0724', false));
    this.policeCars.push(this.createPoliceCar('pm_car_3', 'pm_off_3', PATROL_LOOP_3, 1, 'pickup', '1015', false));
    this.policeCars.push(this.createPoliceCar('pm_car_4', 'pm_off_4', PATROL_LOOP_4, 0, 'compact', '1128', false));
    this.policeCars.push(
      this.createPoliceCar(
        'pm_dp_parked',
        'pm_off_dp_parked',
        [{ x: 2.5, z: 8.6 }],
        0,
        'pickup',
        '0831',
        true,
        -Math.PI / 2
      )
    );

    // Build 3 stationed interactive Minecraft PM officers right at the Delegacia (7º BPM - Nova Serra)!
    // Armed with realistic tactical weapons (rifle on guard/patio, sidearm pistol on reception)!
    this.spawnStationedOfficer('dp_recep', 11.2, 6.02, -2.2, -Math.PI / 2, 'Atendendo no balcão da Delegacia', 'pistol');
    this.spawnStationedOfficer('dp_guard', 4.6, 6.082, -4.6, -Math.PI / 2, 'Fazendo guarda na entrada', 'rifle');
    this.spawnStationedOfficer('dp_patio', 2.8, 6.082, 4.6, -Math.PI / 2, 'Vistoriando a viatura no pátio', 'rifle');

    // Create 2 reusable armed foot officers for dynamic street stops/searches & 190 dispatches!
    this.footOffA = this.createPedestrian('pm_stop_off_a', 'police');
    this.footOffA.stationed = true;
    this.footOffA.visible = false;
    this.footOffA.weaponKind = 'rifle';
    this.footOffA.root.setEnabled(false);
    this.attachRealisticWeapon(this.footOffA.armR, 'rifle', this.footOffA.ownMaterials, 'pm_stop_a_w');
    this.pedestrians.push(this.footOffA);

    this.footOffB = this.createPedestrian('pm_stop_off_b', 'police');
    this.footOffB.stationed = true;
    this.footOffB.visible = false;
    this.footOffB.weaponKind = 'pistol';
    this.footOffB.root.setEnabled(false);
    this.attachRealisticWeapon(this.footOffB.armR, 'pistol', this.footOffB.ownMaterials, 'pm_stop_b_w');
    this.pedestrians.push(this.footOffB);

    // Spawn 6 living, interactive cellmates spread across the 3 sealed Delegacia holding cells!
    this.spawnCellmate('inmate_marcos', 'Detento Marcos', 15.8, 6.1, -10.2, -Math.PI / 2, 'Cumprindo pena na Cela 1');
    this.spawnCellmate('inmate_biel', 'Detento Biel', 15.6, 6.1, -7.8, -Math.PI / 2, 'Contando os dias na Cela 1');
    this.spawnCellmate('inmate_rato', 'Detento Rato', 15.9, 6.1, -3.2, -Math.PI / 2, 'Recolhido na Cela 2');
    this.spawnCellmate('inmate_thiago', 'Detento Thiago', 15.4, 6.1, 0.4, -Math.PI / 2, 'Aguardando audiência na Cela 2');
    this.spawnCellmate('inmate_gordo', 'Detento Gordo', 15.8, 6.1, 5.8, -Math.PI / 2, 'Descansando na Cela 3');
    this.spawnCellmate('inmate_nego', 'Detento Nego', 15.5, 6.1, 8.9, -Math.PI / 2, 'Observando o corredor na Cela 3');

    this.setGameHour(10);
  }

  public setPlayerStateQuery(fn: () => PlayerStateSnapshot): void {
    this.playerStateQuery = fn;
  }

  public setEventCallbacks(opts: {
    onToast?: (msg: string) => void;
    onPoliceCallChange?: (snap: PoliceCallSnapshot) => void;
    onForceDialogOpen?: (snap: NpcDialogSnapshot) => void;
    onPlayerEncounterChange?: (snap: PlayerEncounterSnapshot) => void;
    onTeleportPlayer?: (x: number, y: number, z: number, yaw?: number) => void;
    onAdvanceGameDay?: () => void;
    onSetGameMinutes?: (totalMinutes: number) => void;
    getGameMinutes?: () => number;
    onTriggerWantedBroadcast?: (clothesDesc: string, streetName?: string) => void;
  }): void {
    this.onToast = opts.onToast ?? null;
    this.onPoliceCallChange = opts.onPoliceCallChange ?? null;
    this.onForceDialogOpen = opts.onForceDialogOpen ?? null;
    this.onPlayerEncounterChange = opts.onPlayerEncounterChange ?? null;
    this.onTeleportPlayer = opts.onTeleportPlayer ?? null;
    this.onAdvanceGameDay = opts.onAdvanceGameDay ?? null;
    this.onSetGameMinutes = opts.onSetGameMinutes ?? null;
    this.getGameMinutes = opts.getGameMinutes ?? null;
    this.onTriggerWantedBroadcast = opts.onTriggerWantedBroadcast ?? null;
  }

  private getDayPeriodKey(): string {
    const h = this.currentHour;
    if (h >= 5 && h < 12) return 'morning';
    if (h >= 12 && h < 18) return 'afternoon';
    if (h >= 18 && h < 22) return 'evening';
    return 'night';
  }

  /** Build a crisp realistic 3D tactical pistol (.40) or carbine rifle (5.56) mounted in an officer's hand. */
  private attachRealisticWeapon(
    armNode: TransformNode,
    kind: 'pistol' | 'rifle',
    ownMats: StandardMaterial[],
    prefix: string
  ): TransformNode {
    const wRoot = new TransformNode(`${prefix}_root`, this.scene);
    // Positioned right in the lower grip of the right arm
    wRoot.parent = armNode;

    const steelMat = this.makeColorMat(`${prefix}_steel`, '#1f242d', ownMats, 0.55);
    const darkMetalMat = this.makeColorMat(`${prefix}_dark`, '#0f1318', ownMats, 0.42);
    const polymerMat = this.makeColorMat(`${prefix}_poly`, '#181a1f', ownMats, 0.18);
    const sightMat = new StandardMaterial(`${prefix}_sight`, this.scene);
    sightMat.diffuseColor = Color3.FromHexString('#22c55e');
    sightMat.emissiveColor = new Color3(0.18, 0.9, 0.35);
    ownMats.push(sightMat);

    const mk = (n: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial, rx = 0) => {
      const m = MeshBuilder.CreateBox(`${prefix}_${n}`, { width: w, height: h, depth: d }, this.scene);
      m.position.set(x, y, z);
      if (rx !== 0) m.rotation.x = rx;
      m.material = mat;
      m.isPickable = false;
      m.parent = wRoot;
      return m;
    };

    if (kind === 'pistol') {
      wRoot.position.set(0.01, -0.5, 0.12);
      // Slide & beveled upper frame
      mk('slide', 0.048, 0.056, 0.25, 0, 0.04, 0.11, steelMat);
      mk('frame', 0.044, 0.032, 0.22, 0, 0.0, 0.1, polymerMat);
      // Barrel tip extending slightly forward
      const barrel = MeshBuilder.CreateCylinder(`${prefix}_brl`, { height: 0.07, diameter: 0.024, tessellation: 8 }, this.scene);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.042, 0.255);
      barrel.material = darkMetalMat;
      barrel.isPickable = false;
      barrel.parent = wRoot;
      // Ergonomic angled grip + magazine baseplate
      mk('grip', 0.042, 0.125, 0.068, 0, -0.065, 0.015, polymerMat, -0.2);
      mk('magb', 0.045, 0.018, 0.074, 0, -0.128, 0.002, darkMetalMat, -0.2);
      // Trigger guard
      mk('tgrd', 0.016, 0.04, 0.06, 0, -0.028, 0.082, polymerMat);
      // Under-barrel tactical flashlight
      mk('light', 0.038, 0.03, 0.085, 0, -0.024, 0.19, darkMetalMat);
      // Crisp illuminated front/rear iron sights
      mk('sr', 0.036, 0.014, 0.016, 0, 0.074, 0.01, sightMat);
      mk('sf', 0.014, 0.016, 0.014, 0, 0.074, 0.22, sightMat);
    } else {
      // Tactical 5.56 Carbine / Rifle held across chest/side in low-ready!
      wRoot.position.set(-0.04, -0.44, 0.16);
      wRoot.rotation.set(0.18, -0.12, 0);
      // Lower & upper receiver
      mk('recv', 0.064, 0.088, 0.34, 0, 0.02, 0.08, darkMetalMat);
      mk('uppr', 0.056, 0.042, 0.32, 0, 0.072, 0.08, steelMat);
      // Perforated tactical handguard rail
      mk('hgrd', 0.058, 0.062, 0.32, 0, 0.036, 0.39, darkMetalMat);
      // Extended barrel + muzzle flash hider
      const brl = MeshBuilder.CreateCylinder(`${prefix}_brl`, { height: 0.28, diameter: 0.026, tessellation: 8 }, this.scene);
      brl.rotation.x = Math.PI / 2;
      brl.position.set(0, 0.042, 0.66);
      brl.material = steelMat;
      brl.isPickable = false;
      brl.parent = wRoot;
      const muzzle = MeshBuilder.CreateCylinder(`${prefix}_muz`, { height: 0.06, diameter: 0.036, tessellation: 8 }, this.scene);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.042, 0.79);
      muzzle.material = darkMetalMat;
      muzzle.isPickable = false;
      muzzle.parent = wRoot;
      // Curved 30-round magazine
      mk('mag1', 0.044, 0.13, 0.072, 0, -0.075, 0.18, polymerMat, 0.12);
      mk('mag2', 0.044, 0.09, 0.07, 0, -0.165, 0.205, polymerMat, 0.26);
      // Pistol grip & vertical foregrip
      mk('grip', 0.042, 0.12, 0.062, 0, -0.065, -0.015, polymerMat, -0.22);
      mk('fgrip', 0.036, 0.1, 0.042, 0, -0.045, 0.36, polymerMat);
      // Telescoping stock & buttpad
      mk('stkt', 0.038, 0.038, 0.24, 0, 0.032, -0.2, steelMat);
      mk('stkb', 0.056, 0.14, 0.065, 0, -0.005, -0.32, polymerMat);
      // Red-dot optic sight on top rail
      mk('rdot_body', 0.048, 0.056, 0.088, 0, 0.12, 0.09, darkMetalMat);
      const redDotMat = new StandardMaterial(`${prefix}_rdot`, this.scene);
      redDotMat.diffuseColor = new Color3(1, 0.1, 0.1);
      redDotMat.emissiveColor = new Color3(1, 0.12, 0.12);
      ownMats.push(redDotMat);
      mk('rdot_lens', 0.022, 0.022, 0.01, 0, 0.12, 0.136, redDotMat);
      // Tactical weapon flashlight on side rail
      mk('taclight', 0.03, 0.03, 0.095, 0.045, 0.035, 0.44, steelMat);
    }

    return wRoot;
  }

  private pinGiroLightsToFront(): void {
    // Move the 2 pooled crimson giroflex lights right after hemi/dir lights (index 2 & 3)
    // so Babylon StandardMaterial ALWAYS includes them on every house wall & street mesh!
    const lights = this.scene.lights;
    for (let i = this.giroPoolLights.length - 1; i >= 0; i--) {
      const target = this.giroPoolLights[i];
      const idx = lights.indexOf(target);
      if (idx > 2) {
        lights.splice(idx, 1);
        lights.splice(Math.min(2, lights.length), 0, target);
      }
    }
  }

  public setWorldBlockQuery(fn: (bx: number, by: number, bz: number) => VoxelLightOpacity): void {
    this.worldBlockQuery = fn;
  }

  public setPoleQuery(fn: () => Array<{ x: number; z: number; r: number }>): void {
    this.poleQuery = fn;
  }

  /** Fast fixed-step voxel raymarch returning occlusion transmittance (0 = solid wall, 0.32 = glass, 1 = clear). */
  private traceLightOcclusion(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number
  ): number {
    if (!this.worldBlockQuery) return 1.0;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.8) return 1.0;

    const stepSize = 0.6;
    const steps = Math.min(48, Math.floor((dist - 0.5) / stepSize));
    let hitGlass = false;
    let lastKey = '';
    for (let i = 1; i <= steps; i++) {
      const t = (i * stepSize) / dist;
      const bx = Math.floor(x0 + dx * t);
      const by = Math.floor(y0 + dy * t);
      const bz = Math.floor(z0 + dz * t);
      const key = `${bx},${by},${bz}`;
      if (key === lastKey) continue;
      lastKey = key;
      const op = this.worldBlockQuery(bx, by, bz);
      if (op === 'opaque') return 0.0;
      if (op === 'glass') hitGlass = true;
    }
    return hitGlass ? 0.32 : 1.0;
  }

  /** Cast a short horizontal ray to locate the closest exterior opaque wall face (returns null if open air). */
  private castWallRay(
    ox: number,
    oy: number,
    oz: number,
    dirX: number,
    dirZ: number,
    maxDist = 8.0
  ): { hitDist: number; hitX: number; hitZ: number; nx: number; nz: number } | null {
    if (!this.worldBlockQuery) return null;
    const step = 0.25;
    let prevBx = Math.floor(ox);
    let prevBz = Math.floor(oz);
    const by = Math.floor(oy);
    for (let d = 0.8; d <= maxDist; d += step) {
      const px = ox + dirX * d;
      const pz = oz + dirZ * d;
      const bx = Math.floor(px);
      const bz = Math.floor(pz);
      if (bx === prevBx && bz === prevBz) continue;
      if (this.worldBlockQuery(bx, by, bz) === 'opaque') {
        // Compute exact axis-aligned normal pointing back toward the ray origin (street side!)
        let nx = prevBx - bx;
        let nz = prevBz - bz;
        if (Math.abs(nx) + Math.abs(nz) !== 1) {
          if (Math.abs(dirX) >= Math.abs(dirZ)) {
            nx = dirX > 0 ? -1 : 1;
            nz = 0;
          } else {
            nx = 0;
            nz = dirZ > 0 ? -1 : 1;
          }
        }
        // Snap exact plane coordinate right on the street-facing wall boundary
        const hitX = nx === 1 ? bx + 1 : nx === -1 ? bx : px;
        const hitZ = nz === 1 ? bz + 1 : nz === -1 ? bz : pz;
        return { hitDist: d, hitX, hitZ, nx, nz };
      }
      prevBx = bx;
      prevBz = bz;
    }
    return null;
  }

  /** True when player stands under a solid opaque ceiling/roof (prevents street flashes leaking indoors). */
  private isPointIndoors(x: number, y: number, z: number): boolean {
    if (!this.worldBlockQuery) return false;
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    const startY = Math.floor(y) + 1;
    for (let dy = 0; dy <= 5; dy++) {
      if (this.worldBlockQuery(bx, startY + dy, bz) === 'opaque') return true;
    }
    return false;
  }

  private spawnStationedOfficer(
    id: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    thought: string,
    weapon: 'pistol' | 'rifle' = 'pistol'
  ): void {
    const ent = this.createPedestrian(id, 'police');
    ent.x = x;
    ent.y = y;
    ent.z = z;
    ent.yaw = yaw;
    ent.homeYaw = yaw;
    ent.stationed = true;
    ent.behavior = 'idle_look';
    ent.profile.thought = thought;
    ent.weaponKind = weapon;
    ent.customMeta = {
      name: ent.profile.name,
      personalityLabel: ent.profile.personalityLabel,
      badgeColor: ent.profile.badgeColor,
      thought,
    };
    ent.visible = true;
    ent.root.position.set(x, y, z);
    ent.root.rotation.y = yaw;
    ent.root.setEnabled(true);
    this.attachRealisticWeapon(ent.armR, weapon, ent.ownMaterials, `${id}_wpn`);
    this.pedestrians.push(ent);
  }

  private spawnCellmate(
    id: string,
    name: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    thought: string
  ): void {
    const ent = this.createPedestrian(id, 'adult');
    ent.profile.name = name;
    ent.profile.personalityLabel = 'Colega de cela';
    ent.profile.badgeColor = '#f59e0b';
    ent.profile.thought = thought;
    ent.customMeta = {
      name,
      personalityLabel: 'Colega de cela',
      badgeColor: '#f59e0b',
      thought,
    };
    ent.x = x;
    ent.y = y;
    ent.z = z;
    ent.yaw = yaw;
    ent.homeYaw = yaw;
    ent.stationed = true;
    ent.behavior = 'jailed';
    ent.reactionType = 'none';
    ent.visible = true;
    ent.root.position.set(x, y, z);
    ent.root.rotation.y = yaw;
    ent.root.setEnabled(true);
    this.cellmateIds.add(id);
    this.pedestrians.push(ent);
  }

  /**
   * Immediately updates the skin excluded from appearing on city streets, police, or cellmates.
   * Any active NPC currently wearing that skin is cleanly rebuilt with a different allowed skin.
   */
  public setExcludedPlayerSkinId(skinId: string | null): void {
    const next = skinId?.trim() || null;
    if (next === this.excludedPlayerSkinId) return;
    this.excludedPlayerSkinId = next;
    if (!next) return;

    // 1. Rebuild any pedestrian/officer/cellmate wearing the player's newly chosen skin
    for (let i = 0; i < this.pedestrians.length; i++) {
      const old = this.pedestrians[i];
      if (old.profile.skinSpec.id !== next) continue;

      const fresh = this.createPedestrian(old.id, old.profile.ageGroup, old.policeCarId);
      fresh.x = old.x;
      fresh.y = old.y;
      fresh.z = old.z;
      fresh.yaw = old.yaw;
      fresh.homeYaw = old.homeYaw;
      fresh.cellKey = old.cellKey;
      fresh.targetCellKey = old.targetCellKey;
      fresh.prevCellKey = old.prevCellKey;
      fresh.behavior = old.behavior;
      fresh.behaviorTimer = old.behaviorTimer;
      fresh.reactionType = old.reactionType;
      fresh.visible = old.visible;
      fresh.stationed = old.stationed;
      fresh.hp = old.hp;
      fresh.dead = old.dead;
      fresh.corpseTimer = old.corpseTimer;
      fresh.bloodMesh = old.bloodMesh;
      fresh.handsUpTimer = old.handsUpTimer;
      fresh.robbedCooldown = old.robbedCooldown;
      fresh.weaponKind = old.weaponKind;
      fresh.customMeta = old.customMeta;

      if (old.customMeta) {
        fresh.profile.name = old.customMeta.name;
        fresh.profile.personalityLabel = old.customMeta.personalityLabel;
        fresh.profile.badgeColor = old.customMeta.badgeColor;
        fresh.profile.thought = old.customMeta.thought;
      }

      fresh.root.position.set(old.x, old.y, old.z);
      fresh.root.rotation.y = old.yaw;
      fresh.root.setEnabled(old.root.isEnabled());
      if (old.dead) {
        fresh.root.rotation.x = old.root.rotation.x;
        fresh.root.rotation.z = old.root.rotation.z;
      }
      if (old.weaponKind) {
        this.attachRealisticWeapon(fresh.armR, old.weaponKind, fresh.ownMaterials, `${fresh.id}_wpn`);
      }

      // Cleanly dispose old NPC visual resources
      old.root.dispose(false, false);
      old.ownMaterials.forEach((m) => m.dispose());
      old.ownTextures.forEach((t) => t.dispose());
      old.bubbleMat.dispose();
      old.bubbleTex.dispose();

      this.pedestrians[i] = fresh;
      if (this.footOffA?.id === fresh.id) this.footOffA = fresh;
      if (this.footOffB?.id === fresh.id) this.footOffB = fresh;
    }

    // 2. Refresh police car driver/partner meshes if either wore the excluded skin
    for (const car of this.policeCars) {
      if (car.parked) continue;
      const isPickup = car.model === 'pickup';
      const seatZ = isPickup ? 0.36 : 0.14;
      const officer = this.pedestrians.find((p) => p.id === car.officerNpcId);
      if (car.driverSkinId === next && officer) {
        const wasEnabled = car.driverNode?.isEnabled() ?? true;
        car.driverNode?.dispose(false, false);
        const drv = this.buildCarOfficer(`${car.id}_drv`, officer.profile.skinSpec, car.root, -0.38, seatZ, true);
        if (isPickup) drv.root.position.y = 0.76;
        drv.root.setEnabled(wasEnabled);
        car.driverNode = drv.root;
        car.driverHeadPivot = drv.headPivot;
        car.driverSkinId = officer.profile.skinSpec.id;
      }
      if (car.partnerSkinId === next) {
        const wasEnabled = car.partnerNode?.isEnabled() ?? true;
        car.partnerNode?.dispose(false, false);
        const avoidDriver = car.driverSkinId ?? officer?.profile.skinSpec.id;
        const partnerSkin =
          MINECRAFT_PEOPLE_SKINS.find(
            (s) => s.ageGroup === 'police' && s.id !== next && s.id !== avoidDriver
          ) ??
          MINECRAFT_PEOPLE_SKINS.find((s) => s.ageGroup === 'police' && s.id !== next) ??
          MINECRAFT_PEOPLE_SKINS.find((s) => s.ageGroup === 'police')!;
        const prt = this.buildCarOfficer(`${car.id}_prt`, partnerSkin, car.root, 0.38, seatZ - 0.04, false);
        if (isPickup) prt.root.position.y = 0.76;
        prt.root.setEnabled(wasEnabled);
        car.partnerNode = prt.root;
        car.partnerSkinId = partnerSkin.id;
      }
    }

    // Recalculate active used face IDs cleanly so subsequent respawns stay diverse
    this.usedFaceIds.clear();
    for (const p of this.pedestrians) {
      this.usedFaceIds.add(p.profile.faceId);
    }
  }

  private getOrCreateFaceMat(skin: MinecraftSkinSpec): StandardMaterial {
    const existing = this.faceMatCache.get(skin.id);
    if (existing) return existing;
    const tex = new DynamicTexture(`mc_face_tex_${skin.id}`, { width: 64, height: 64 }, this.scene, false, Texture.NEAREST_SAMPLINGMODE);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.imageSmoothingEnabled = false;
    drawMinecraftFacePixels(ctx, skin, 64);
    tex.update(true);
    const mat = new StandardMaterial(`npc_face_mat_${skin.id}`, this.scene);
    mat.diffuseTexture = tex;
    mat.specularColor = new Color3(0.03, 0.03, 0.03);
    mat.emissiveColor = new Color3(0.1, 0.1, 0.1);
    mat.backFaceCulling = true;
    this.faceTexCache.set(skin.id, tex);
    this.faceMatCache.set(skin.id, mat);
    return mat;
  }

  private buildCarOfficer(
    name: string,
    skin: MinecraftSkinSpec,
    parent: TransformNode,
    seatX: number,
    seatZ: number,
    isDriver: boolean
  ): { headPivot: TransformNode; root: TransformNode } {
    const root = new TransformNode(name, this.scene);
    root.position.set(seatX, 0.62, seatZ);
    root.parent = parent;

    const skinMat = new StandardMaterial(`${name}_sk`, this.scene);
    skinMat.diffuseColor = Color3.FromHexString(skin.skinHex);
    skinMat.specularColor = new Color3(0.04, 0.04, 0.04);

    const hairMat = new StandardMaterial(`${name}_hr`, this.scene);
    hairMat.diffuseColor = Color3.FromHexString(skin.hairHex);

    const uniformTex = new DynamicTexture(`${name}_ut`, { width: 64, height: 96 }, this.scene, false, Texture.NEAREST_SAMPLINGMODE);
    const uctx = uniformTex.getContext() as CanvasRenderingContext2D;
    uctx.imageSmoothingEnabled = false;
    drawMinecraftTorsoPixels(uctx, skin, 64);
    uniformTex.update(true);

    const uniformMat = new StandardMaterial(`${name}_um`, this.scene);
    uniformMat.diffuseTexture = uniformTex;
    uniformMat.emissiveColor = new Color3(0.06, 0.07, 0.1);
    uniformMat.specularColor = new Color3(0.06, 0.06, 0.06);

    // Seated torso
    const torso = MeshBuilder.CreateBox(`${name}_torso`, { width: 0.38, height: 0.44, depth: 0.22 }, this.scene);
    torso.position.set(0, 0.22, 0);
    torso.material = uniformMat;
    torso.parent = root;

    // Seated head with crisp Minecraft PM officer face & police cap!
    const headPivot = new TransformNode(`${name}_hp`, this.scene);
    headPivot.position.set(0, 0.46, 0);
    headPivot.parent = root;

    const headSize = 0.32;
    const head = MeshBuilder.CreateBox(`${name}_head`, { width: headSize, height: headSize, depth: headSize }, this.scene);
    head.position.y = headSize * 0.5;
    head.material = skinMat;
    head.parent = headPivot;

    const facePlane = MeshBuilder.CreatePlane(`${name}_face`, { width: headSize * 0.98, height: headSize * 0.98 }, this.scene);
    facePlane.position.set(0, headSize * 0.5, headSize * 0.5 + 0.005);
    facePlane.rotation.y = Math.PI;
    facePlane.material = this.getOrCreateFaceMat(skin);
    facePlane.parent = headPivot;

    const hairBack = MeshBuilder.CreateBox(`${name}_hb`, { width: headSize + 0.01, height: headSize * 0.85, depth: 0.06 }, this.scene);
    hairBack.position.set(0, headSize * 0.48, -headSize * 0.48);
    hairBack.material = hairMat;
    hairBack.parent = headPivot;

    // Crisp dark police cap + visor brim
    const capMat = new StandardMaterial(`${name}_cap`, this.scene);
    capMat.diffuseColor = Color3.FromHexString('#0f172a');
    const capCrown = MeshBuilder.CreateBox(`${name}_cc`, { width: headSize + 0.04, height: 0.1, depth: headSize + 0.04 }, this.scene);
    capCrown.position.set(0, headSize + 0.02, 0);
    capCrown.material = capMat;
    capCrown.parent = headPivot;
    const capBrim = MeshBuilder.CreateBox(`${name}_cb`, { width: headSize + 0.02, height: 0.03, depth: 0.15 }, this.scene);
    capBrim.position.set(0, headSize - 0.02, headSize * 0.5 + 0.055);
    capBrim.material = capMat;
    capBrim.parent = headPivot;

    // Arms reaching steering wheel (for driver) or resting on lap/radio (for partner)
    for (const side of [-1, 1]) {
      const arm = MeshBuilder.CreateBox(`${name}_arm_${side}`, { width: 0.12, height: 0.34, depth: 0.12 }, this.scene);
      if (isDriver) {
        arm.position.set(side * 0.22, 0.34, 0.18);
        arm.rotation.x = -1.18;
      } else {
        arm.position.set(side * 0.23, 0.26, 0.06);
        arm.rotation.x = -0.35;
      }
      arm.material = uniformMat;
      arm.parent = root;
    }

    return { headPivot, root };
  }

  private makeColorMat(name: string, hex: string, ownMats: StandardMaterial[], spec = 0.08): StandardMaterial {
    const mat = new StandardMaterial(name, this.scene);
    mat.diffuseColor = Color3.FromHexString(hex);
    mat.specularColor = new Color3(spec, spec, spec);
    ownMats.push(mat);
    return mat;
  }

  private pickSpawnCellKey(preferNearPlayer = false, px = 0, pz = 0): string {
    if (this.sidewalkKeys.length === 0) return '0,0';
    if (preferNearPlayer) {
      const near = this.sidewalkKeys.filter((k) => {
        const c = this.sidewalkMap.get(k)!;
        const d = Math.hypot(c.x + 0.5 - px, c.z + 0.5 - pz);
        return d >= 10 && d <= 42;
      });
      if (near.length > 0) return near[Math.floor(Math.random() * near.length)];
    }
    // Prefer central streets near house/school/supermarket so city feels immediately alive
    const central = this.sidewalkKeys.filter((k) => {
      const c = this.sidewalkMap.get(k)!;
      return c.x >= -24 && c.x <= 60 && c.z >= -60 && c.z <= 56;
    });
    const pool = central.length > 0 ? central : this.sidewalkKeys;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private getNextCellKey(currentKey: string, prevKey: string): string {
    const cur = this.sidewalkMap.get(currentKey);
    if (!cur) return this.pickSpawnCellKey();
    const candidates: string[] = [];
    for (const [dx, dz] of CELL_DIRS) {
      const nk = `${cur.x + dx},${cur.z + dz}`;
      if (this.sidewalkMap.has(nk)) candidates.push(nk);
    }
    if (candidates.length === 0) return currentKey;
    const forward = candidates.filter((k) => k !== prevKey);
    const pool = forward.length > 0 ? forward : candidates;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private createPedestrian(
    id: string,
    kind: NpcAgeGroup,
    policeCarId?: string
  ): PedestrianEntity {
    const profile = generateNpcProfile(
      id,
      kind,
      this.usedFaceIds,
      this.usedCombos,
      this.usedNames,
      this.excludedPlayerSkinId ?? undefined
    );
    const ownMats: StandardMaterial[] = [];
    const ownTex: DynamicTexture[] = [];

    const pedRoot = new TransformNode(`npc_${id}`, this.scene);
    pedRoot.parent = this.root;

    const baseScale = kind === 'child' ? 0.66 : kind === 'elder' ? 0.94 : 0.96 + Math.random() * 0.08;
    pedRoot.scaling.setAll(baseScale);

    const skinMat = this.makeColorMat(`npc_skin_${id}`, profile.skinHex, ownMats, 0.05);
    const hairMat = this.makeColorMat(`npc_hair_${id}`, profile.hairHex, ownMats, 0.06);
    const pantsMat = this.makeColorMat(`npc_pants_${id}`, profile.outfit.pantsHex, ownMats, 0.04);
    const shoeMat = this.makeColorMat(`npc_shoe_${id}`, profile.outfit.shoeHex, ownMats, 0.14);

    const shirtTex = new DynamicTexture(`npc_shirt_tex_${id}`, { width: 64, height: 96 }, this.scene, false, Texture.NEAREST_SAMPLINGMODE);
    const sctx = shirtTex.getContext() as CanvasRenderingContext2D;
    sctx.imageSmoothingEnabled = false;
    drawMinecraftTorsoPixels(sctx, profile.skinSpec, 64);
    shirtTex.update(true);
    ownTex.push(shirtTex);
    const shirtMat = new StandardMaterial(`npc_shirt_mat_${id}`, this.scene);
    shirtMat.diffuseTexture = shirtTex;
    shirtMat.specularColor = new Color3(0.04, 0.04, 0.04);
    ownMats.push(shirtMat);

    // Legs (pivoted at hip y = 0.72)
    const legL = new TransformNode(`npc_legL_${id}`, this.scene);
    legL.position.set(-0.11, 0.72, 0);
    legL.parent = pedRoot;
    const legLMesh = MeshBuilder.CreateBox(`npc_legL_m_${id}`, { width: 0.18, height: 0.62, depth: 0.18 }, this.scene);
    legLMesh.position.y = -0.31;
    legLMesh.material = pantsMat;
    legLMesh.parent = legL;
    const shoeL = MeshBuilder.CreateBox(`npc_shoeL_${id}`, { width: 0.19, height: 0.11, depth: 0.25 }, this.scene);
    shoeL.position.set(0, -0.66, 0.03);
    shoeL.material = shoeMat;
    shoeL.parent = legL;

    const legR = new TransformNode(`npc_legR_${id}`, this.scene);
    legR.position.set(0.11, 0.72, 0);
    legR.parent = pedRoot;
    const legRMesh = MeshBuilder.CreateBox(`npc_legR_m_${id}`, { width: 0.18, height: 0.62, depth: 0.18 }, this.scene);
    legRMesh.position.y = -0.31;
    legRMesh.material = pantsMat;
    legRMesh.parent = legR;
    const shoeR = MeshBuilder.CreateBox(`npc_shoeR_${id}`, { width: 0.19, height: 0.11, depth: 0.25 }, this.scene);
    shoeR.position.set(0, -0.66, 0.03);
    shoeR.material = shoeMat;
    shoeR.parent = legR;

    // Torso
    const torso = MeshBuilder.CreateBox(`npc_torso_${id}`, { width: 0.44, height: 0.56, depth: 0.24 }, this.scene);
    torso.position.set(0, 1.0, 0);
    torso.material = shirtMat;
    torso.parent = pedRoot;

    // Optional backpack (all kids + some adults)
    if (profile.outfit.hasBackpack) {
      const packColor = kind === 'child' ? profile.outfit.accentHex : '#334155';
      const packMat = this.makeColorMat(`npc_pack_${id}`, packColor, ownMats, 0.06);
      const pack = MeshBuilder.CreateBox(`npc_pack_m_${id}`, { width: 0.34, height: 0.42, depth: 0.16 }, this.scene);
      pack.position.set(0, 0.99, -0.19);
      pack.material = packMat;
      pack.parent = pedRoot;
    }

    // Arms (pivoted at shoulder y = 1.24) — full sleeves for hoodies/jackets, short sleeves for tees/jerseys!
    const isShort = Boolean(profile.skinSpec.shortSleeves);
    const sleeveH = isShort ? 0.22 : 0.44;
    const sleeveY = -sleeveH * 0.5 + 0.01;
    const handH = isShort ? 0.34 : 0.14;
    const handY = -(sleeveH + handH * 0.5) + 0.01;

    const armL = new TransformNode(`npc_armL_${id}`, this.scene);
    armL.position.set(-0.31, 1.24, 0);
    armL.parent = pedRoot;
    const sleeveL = MeshBuilder.CreateBox(`npc_slvL_${id}`, { width: 0.15, height: sleeveH, depth: 0.16 }, this.scene);
    sleeveL.position.y = sleeveY;
    sleeveL.material = shirtMat;
    sleeveL.parent = armL;
    const skinArmL = MeshBuilder.CreateBox(`npc_skArmL_${id}`, { width: 0.13, height: handH, depth: 0.13 }, this.scene);
    skinArmL.position.y = handY;
    skinArmL.material = skinMat;
    skinArmL.parent = armL;

    const armR = new TransformNode(`npc_armR_${id}`, this.scene);
    armR.position.set(0.31, 1.24, 0);
    armR.parent = pedRoot;
    const sleeveR = MeshBuilder.CreateBox(`npc_slvR_${id}`, { width: 0.15, height: sleeveH, depth: 0.16 }, this.scene);
    sleeveR.position.y = sleeveY;
    sleeveR.material = shirtMat;
    sleeveR.parent = armR;
    const skinArmR = MeshBuilder.CreateBox(`npc_skArmR_${id}`, { width: 0.13, height: handH, depth: 0.13 }, this.scene);
    skinArmR.position.y = handY;
    skinArmR.material = skinMat;
    skinArmR.parent = armR;

    // Head with photorealistic face portrait!
    const headPivot = new TransformNode(`npc_headP_${id}`, this.scene);
    headPivot.position.set(0, 1.29, 0);
    headPivot.parent = pedRoot;

    const headSize = kind === 'child' ? 0.39 : 0.36;
    const headBox = MeshBuilder.CreateBox(`npc_head_${id}`, { width: headSize, height: headSize, depth: headSize }, this.scene);
    headBox.position.y = headSize * 0.52;
    headBox.material = skinMat;
    headBox.parent = headPivot;

    // Front crisp Minecraft pixel-art face facing +Z (NPC forward direction)
    const facePlane = MeshBuilder.CreatePlane(`npc_face_${id}`, { width: headSize * 0.99, height: headSize * 0.99 }, this.scene);
    facePlane.position.set(0, headSize * 0.52, headSize * 0.5 + 0.005);
    facePlane.rotation.y = Math.PI;
    facePlane.material = this.getOrCreateFaceMat(profile.skinSpec);
    facePlane.parent = headPivot;

    // 3D talking mouth overlay (scales smoothly while speaking — zero per-frame texture upload!)
    const mouthMat = this.makeColorMat(`npc_mthm_${id}`, '#3a1114', ownMats, 0.05);
    const mouthMesh = MeshBuilder.CreateBox(
      `npc_mth_${id}`,
      { width: headSize * 0.24, height: headSize * 0.09, depth: 0.02 },
      this.scene
    );
    mouthMesh.position.set(0, headSize * 0.26, headSize * 0.5 + 0.014);
    mouthMesh.material = mouthMat;
    mouthMesh.isPickable = false;
    mouthMesh.setEnabled(false);
    mouthMesh.parent = headPivot;

    // Distinct Minecraft hair shapes (ponytail, pigtails, afro volume, elder bun!)
    if (profile.skinSpec.hairStyle === 'ponytail') {
      const tail = MeshBuilder.CreateBox(`npc_pt_${id}`, { width: 0.14, height: 0.24, depth: 0.1 }, this.scene);
      tail.position.set(0, headSize * 0.44, -headSize * 0.6);
      tail.rotation.x = 0.2;
      tail.material = hairMat;
      tail.parent = headPivot;
    } else if (profile.skinSpec.hairStyle === 'pigtails') {
      for (const sx of [-1, 1]) {
        const pg = MeshBuilder.CreateBox(`npc_pg_${id}_${sx}`, { width: 0.1, height: 0.22, depth: 0.1 }, this.scene);
        pg.position.set(sx * (headSize * 0.56), headSize * 0.44, -0.04);
        pg.material = hairMat;
        pg.parent = headPivot;
      }
    } else if (profile.skinSpec.hairStyle === 'elder_bun') {
      const bun = MeshBuilder.CreateBox(`npc_bun_${id}`, { width: 0.16, height: 0.14, depth: 0.14 }, this.scene);
      bun.position.set(0, headSize * 0.66, -headSize * 0.58);
      bun.material = hairMat;
      bun.parent = headPivot;
    } else if (profile.skinSpec.hairStyle === 'curly_afro') {
      const afro = MeshBuilder.CreateBox(`npc_afro_${id}`, { width: headSize + 0.11, height: headSize * 0.42, depth: headSize + 0.1 }, this.scene);
      afro.position.set(0, headSize * 0.88, -0.02);
      afro.material = hairMat;
      afro.parent = headPivot;
    }

    // Hair cap + back hair
    const hairTop = MeshBuilder.CreateBox(
      `npc_hairT_${id}`,
      { width: headSize + 0.02, height: 0.08, depth: headSize + 0.02 },
      this.scene
    );
    hairTop.position.set(0, headSize * 0.52 + headSize * 0.49, -0.005);
    hairTop.material = hairMat;
    hairTop.parent = headPivot;

    const hairBack = MeshBuilder.CreateBox(
      `npc_hairB_${id}`,
      { width: headSize + 0.02, height: headSize * 0.85, depth: 0.07 },
      this.scene
    );
    hairBack.position.set(0, headSize * 0.5, -headSize * 0.5);
    hairBack.material = hairMat;
    hairBack.parent = headPivot;

    if (profile.outfit.hasCap) {
      const capMat = this.makeColorMat(`npc_cap_${id}`, profile.outfit.capHex || '#1e293b', ownMats, 0.08);
      const capCrown = MeshBuilder.CreateBox(
        `npc_capC_${id}`,
        { width: headSize + 0.04, height: 0.11, depth: headSize + 0.04 },
        this.scene
      );
      capCrown.position.set(0, headSize + 0.03, 0);
      capCrown.material = capMat;
      capCrown.parent = headPivot;
      const capBrim = MeshBuilder.CreateBox(
        `npc_capB_${id}`,
        { width: headSize + 0.02, height: 0.03, depth: 0.16 },
        this.scene
      );
      capBrim.position.set(0, headSize - 0.01, headSize * 0.5 + 0.06);
      capBrim.material = capMat;
      capBrim.parent = headPivot;
    }

    // Compact overhead speech/name bubble
    const bubbleTex = new DynamicTexture(`npc_bub_tex_${id}`, { width: 320, height: 76 }, this.scene, false);
    bubbleTex.hasAlpha = true;
    const bubbleMat = new StandardMaterial(`npc_bub_mat_${id}`, this.scene);
    bubbleMat.diffuseTexture = bubbleTex;
    bubbleMat.emissiveTexture = bubbleTex;
    bubbleMat.useAlphaFromDiffuseTexture = true;
    bubbleMat.disableLighting = true;
    bubbleMat.backFaceCulling = false;

    const bubbleMesh = MeshBuilder.CreatePlane(`npc_bub_${id}`, { width: 2.15, height: 0.52 }, this.scene);
    bubbleMesh.position.set(0, 2.15, 0);
    bubbleMesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    bubbleMesh.material = bubbleMat;
    bubbleMesh.isPickable = false;
    bubbleMesh.setEnabled(false);
    bubbleMesh.parent = pedRoot;

    // Initial spawn on a real sidewalk
    const spawnKey = this.pickSpawnCellKey();
    const sc = this.sidewalkMap.get(spawnKey) ?? { x: 10, z: 42 };
    const x = sc.x + 0.5;
    const z = sc.z + 0.5;
    pedRoot.position.set(x, SIDEWALK_SURFACE_Y, z);

    const nextKey = this.getNextCellKey(spawnKey, '');
    const greeting = getNpcGreeting(profile, this.currentHour);

    // Police officers attached to patrol cars stay hidden on foot (we talk to them inside the car!)
    if (policeCarId) {
      pedRoot.setEnabled(false);
    }

    return {
      id,
      profile,
      root: pedRoot,
      headPivot,
      mouthMesh,
      armL,
      armR,
      legL,
      legR,
      bubbleMesh,
      bubbleTex,
      bubbleMat,
      ownMaterials: ownMats,
      ownTextures: ownTex,
      x,
      y: SIDEWALK_SURFACE_Y,
      z,
      yaw: 0,
      cellKey: spawnKey,
      targetCellKey: nextKey,
      prevCellKey: spawnKey,
      walkSpeed: kind === 'child' ? 1.95 : kind === 'elder' ? 1.05 : 1.45 + Math.random() * 0.45,
      walkPhase: Math.random() * Math.PI * 2,
      behavior: 'walk',
      behaviorTimer: 4 + Math.random() * 7,
      reactionType: 'none',
      thoughtTimer: 6 + Math.random() * 8,
      greetCooldown: 0,
      greetedPeriod: null,
      bubbleTimer: 0,
      bubbleText: '',
      bubbleShown: false,
      chatPartnerId: null,
      followTimer: 0,
      heightScale: baseScale,
      lastReplies: buildRepliesForContext(profile, 'friendly'),
      lastSpokenText: greeting,
      lastReaction: 'none',
      visible: !policeCarId,
      policeCarId,
    };
  }

  private createPoliceCar(
    carId: string,
    officerNpcId: string,
    waypoints: PatrolWaypoint[],
    startIdx: number,
    model: PoliceVehicleModel,
    unitNumber: string,
    parked = false,
    fixedYaw?: number
  ): PoliceCarEntity {
    const startWp = waypoints[startIdx % waypoints.length];
    const nextWp = waypoints[(startIdx + 1) % waypoints.length];
    const initYaw =
      fixedYaw !== undefined
        ? fixedYaw
        : waypoints.length > 1
        ? Math.atan2(nextWp.x - startWp.x, nextWp.z - startWp.z)
        : 0;

    const carRoot = new TransformNode(`pm_car_${carId}`, this.scene);
    carRoot.position.set(startWp.x, ROAD_SURFACE_Y, startWp.z);
    carRoot.rotation.y = initYaw;
    carRoot.parent = this.root;

    const mkMat = (name: string, hex: string, spec = 0.35, emissive?: string) => {
      const m = new StandardMaterial(name, this.scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(spec, spec, spec);
      if (emissive) m.emissiveColor = Color3.FromHexString(emissive);
      return m;
    };

    const whiteMat = mkMat(`${carId}_wht`, '#f8fafc', 0.45);
    const blackMat = mkMat(`${carId}_blk`, '#111827', 0.35);
    const trimMat = mkMat(`${carId}_trm`, '#1f2937', 0.32);
    const tireMat = mkMat(`${carId}_tir`, '#0b0d10', 0.12);
    const rimMat = mkMat(`${carId}_rim`, '#cbd5e1', 0.72);
    const glassMat = new StandardMaterial(`${carId}_gls`, this.scene);
    glassMat.diffuseColor = new Color3(0.18, 0.28, 0.36);
    glassMat.alpha = 0.28; // Clear enough to see both PM officers inside driving!
    glassMat.specularColor = new Color3(0.85, 0.9, 1);

    // Authentic White + Red Door Stripe + Black Rear Stripe + Checkered Borders livery (fictional 7º BPM - Nova Serra!)
    const drawCheckeredEdge = (ctx: CanvasRenderingContext2D, y: number, w: number, h: number) => {
      for (let x = 0; x < w; x += 12) {
        ctx.fillStyle = (x / 12) % 2 === 0 ? '#0f172a' : '#f8fafc';
        ctx.fillRect(x, y, 12, h);
      }
    };

    const liveryTex = new DynamicTexture(`${carId}_liv_tex`, { width: 512, height: 128 }, this.scene, false);
    const lctx = liveryTex.getContext() as CanvasRenderingContext2D;
    // White base body
    lctx.fillStyle = '#f8fafc';
    lctx.fillRect(0, 0, 512, 128);
    // Bold BLACK rear section stripe (caçamba / traseira!)
    lctx.fillStyle = '#111827';
    lctx.fillRect(0, 26, 204, 62);
    // Bold RED diagonal-cut main stripe across doors
    lctx.fillStyle = '#dc2626';
    lctx.beginPath();
    lctx.moveTo(192, 26);
    lctx.lineTo(512, 26);
    lctx.lineTo(512, 88);
    lctx.lineTo(222, 88);
    lctx.closePath();
    lctx.fill();
    // Crisp checkered black/white top & bottom trim borders (like the attached photo!)
    drawCheckeredEdge(lctx, 22, 512, 6);
    drawCheckeredEdge(lctx, 88, 512, 6);
    // Lower black door rub molding
    lctx.fillStyle = '#111827';
    lctx.fillRect(210, 108, 225, 10);
    // Unit number on rear black stripe (fictional!)
    lctx.fillStyle = '#f8fafc';
    lctx.font = 'bold 28px Arial, sans-serif';
    lctx.textAlign = 'center';
    lctx.fillText(unitNumber, 92, 66);
    // Bold POLÍCIA MILITAR on red door stripe
    lctx.fillStyle = '#ffffff';
    lctx.font = 'bold 31px Arial, sans-serif';
    lctx.fillText('POLÍCIA  MILITAR', 356, 68);
    // Fictional battalion underneath
    lctx.fillStyle = '#111827';
    lctx.font = 'bold 17px Arial, sans-serif';
    lctx.fillText('7º BPM', 392, 111);
    liveryTex.update();

    const sideMatR = new StandardMaterial(`${carId}_sideR`, this.scene);
    sideMatR.diffuseTexture = liveryTex;
    sideMatR.specularColor = new Color3(0.32, 0.32, 0.32);

    const liveryTexMir = new DynamicTexture(`${carId}_livM_tex`, { width: 512, height: 128 }, this.scene, false);
    const mctx = liveryTexMir.getContext() as CanvasRenderingContext2D;
    // Left side mirrored so front (+Z) aligns with hood on left!
    mctx.fillStyle = '#f8fafc';
    mctx.fillRect(0, 0, 512, 128);
    mctx.fillStyle = '#111827';
    mctx.fillRect(308, 26, 204, 62);
    mctx.fillStyle = '#dc2626';
    mctx.beginPath();
    mctx.moveTo(0, 26);
    mctx.lineTo(320, 26);
    mctx.lineTo(290, 88);
    mctx.lineTo(0, 88);
    mctx.closePath();
    mctx.fill();
    drawCheckeredEdge(mctx, 22, 512, 6);
    drawCheckeredEdge(mctx, 88, 512, 6);
    mctx.fillStyle = '#111827';
    mctx.fillRect(77, 108, 225, 10);
    mctx.fillStyle = '#f8fafc';
    mctx.font = 'bold 28px Arial, sans-serif';
    mctx.textAlign = 'center';
    mctx.fillText(unitNumber, 420, 66);
    mctx.fillStyle = '#ffffff';
    mctx.font = 'bold 31px Arial, sans-serif';
    mctx.fillText('POLÍCIA  MILITAR', 156, 68);
    mctx.fillStyle = '#111827';
    mctx.font = 'bold 17px Arial, sans-serif';
    mctx.fillText('7º BPM', 120, 111);
    liveryTexMir.update();

    const sideMatL = new StandardMaterial(`${carId}_sideL`, this.scene);
    sideMatL.diffuseTexture = liveryTexMir;
    sideMatL.specularColor = new Color3(0.32, 0.32, 0.32);

    const isPickup = model === 'pickup';
    const bodyLen = isPickup ? 4.86 : 4.02;
    const bodyW = isPickup ? 1.92 : 1.82;
    const bodyH = isPickup ? 0.68 : 0.6;
    const bodyY = isPickup ? 0.72 : 0.6;
    const roofY = isPickup ? 1.66 : 1.44;
    const barY = roofY + 0.08;

    // Main lower body chassis (white!)
    const lowerBody = MeshBuilder.CreateBox(`${carId}_body`, { width: bodyW, height: bodyH, depth: bodyLen }, this.scene);
    lowerBody.position.set(0, bodyY, 0);
    lowerBody.material = whiteMat;
    lowerBody.parent = carRoot;

    // Side decals matching EXACT white/red/black checkered livery from photo
    const decLen = isPickup ? 4.56 : 3.74;
    const decH = isPickup ? 0.62 : 0.54;
    const decalR = MeshBuilder.CreatePlane(`${carId}_decR`, { width: decLen, height: decH }, this.scene);
    decalR.position.set(bodyW * 0.5 + 0.008, bodyY, 0);
    decalR.rotation.y = Math.PI / 2;
    decalR.material = sideMatR;
    decalR.parent = carRoot;

    const decalL = MeshBuilder.CreatePlane(`${carId}_decL`, { width: decLen, height: decH }, this.scene);
    decalL.position.set(-bodyW * 0.5 - 0.008, bodyY, 0);
    decalL.rotation.y = -Math.PI / 2;
    decalL.material = sideMatL;
    decalL.parent = carRoot;

    if (isPickup) {
      // === WHITE DOUBLE-CAB PICKUP TRUCK (MATCHING ATTACHED PHOTO!) ===
      // Raised white hood
      const hood = MeshBuilder.CreateBox(`${carId}_hood`, { width: 1.84, height: 0.16, depth: 1.18 }, this.scene);
      hood.position.set(0, 1.07, 1.76);
      hood.rotation.x = 0.06;
      hood.material = whiteMat;
      hood.parent = carRoot;

      // Double-cab roof (sits forward, leaving real open pickup cargo bed behind!)
      const cabRoof = MeshBuilder.CreateBox(`${carId}_roof`, { width: 1.72, height: 0.09, depth: 1.82 }, this.scene);
      cabRoof.position.set(0, roofY, 0.28);
      cabRoof.material = whiteMat;
      cabRoof.parent = carRoot;

      // Rear open cargo bed dark floor liner (caçamba!)
      const bedLiner = MeshBuilder.CreateBox(`${carId}_bed`, { width: 1.66, height: 0.08, depth: 1.62 }, this.scene);
      bedLiner.position.set(0, 0.96, -1.52);
      bedLiner.material = blackMat;
      bedLiner.parent = carRoot;
      // Bed side top black rail caps
      for (const sx of [-0.9, 0.9]) {
        const rail = MeshBuilder.CreateBox(`${carId}_rail_${sx}`, { width: 0.12, height: 0.06, depth: 1.74 }, this.scene);
        rail.position.set(sx, 1.08, -1.52);
        rail.material = blackMat;
        rail.parent = carRoot;
      }
      // Red tailgate stripe on rear bed door
      const tailStripe = MeshBuilder.CreateBox(`${carId}_tstr`, { width: 1.88, height: 0.24, depth: 0.04 }, this.scene);
      tailStripe.position.set(0, 0.78, -2.42);
      tailStripe.material = mkMat(`${carId}_red_s`, '#dc2626', 0.2);
      tailStripe.parent = carRoot;

      // Angled pickup windshield + flat rear cab window
      createAngledGlassPanel(`${carId}_ws`, 1.6, 1.06, 1.24, roofY, 0.98, 0.04, glassMat, carRoot);
      const rearCabGlass = MeshBuilder.CreateBox(`${carId}_rw`, { width: 1.56, height: 0.52, depth: 0.04 }, this.scene);
      rearCabGlass.position.set(0, 1.36, -0.62);
      rearCabGlass.material = glassMat;
      rearCabGlass.parent = carRoot;

      // Side double-cab windows + A/B/C pillars + black side mirrors
      for (const sx of [-1, 1]) {
        const sw = MeshBuilder.CreateBox(`${carId}_sw_${sx}`, { width: 0.03, height: 0.52, depth: 1.54 }, this.scene);
        sw.position.set(sx * 0.84, 1.36, 0.18);
        sw.material = glassMat;
        sw.parent = carRoot;

        const pilB = MeshBuilder.CreateBox(`${carId}_pB_${sx}`, { width: 0.06, height: 0.56, depth: 0.09 }, this.scene);
        pilB.position.set(sx * 0.85, 1.36, 0.22);
        pilB.material = trimMat;
        pilB.parent = carRoot;

        const pilC = MeshBuilder.CreateBox(`${carId}_pC_${sx}`, { width: 0.09, height: 0.58, depth: 0.14 }, this.scene);
        pilC.position.set(sx * 0.84, 1.36, -0.58);
        pilC.material = whiteMat;
        pilC.parent = carRoot;

        createAngledGlassPanel(`${carId}_pA_${sx}`, 0.08, 1.06, 1.24, roofY, 0.98, 0.07, whiteMat, carRoot).position.x = sx * 0.84;

        // Black side wing mirror
        const mir = MeshBuilder.CreateBox(`${carId}_mir_${sx}`, { width: 0.22, height: 0.14, depth: 0.14 }, this.scene);
        mir.position.set(sx * 1.01, 1.15, 0.95);
        mir.material = blackMat;
        mir.parent = carRoot;
      }

      // Front chrome/black grille
      const grille = MeshBuilder.CreateBox(`${carId}_grl`, { width: 1.08, height: 0.34, depth: 0.06 }, this.scene);
      grille.position.set(0, 0.78, 2.43);
      grille.material = trimMat;
      grille.parent = carRoot;
    } else {
      // === WHITE COMPACT PM PATROL CAR (VIATURA PEQUENA) ===
      const hood = MeshBuilder.CreateBox(`${carId}_hood`, { width: 1.74, height: 0.14, depth: 1.0 }, this.scene);
      hood.position.set(0, 0.92, 1.44);
      hood.rotation.x = 0.08;
      hood.material = whiteMat;
      hood.parent = carRoot;

      const roof = MeshBuilder.CreateBox(`${carId}_roof`, { width: 1.62, height: 0.08, depth: 1.62 }, this.scene);
      roof.position.set(0, roofY, -0.18);
      roof.material = whiteMat;
      roof.parent = carRoot;

      createAngledGlassPanel(`${carId}_ws`, 1.52, 0.9, 0.98, roofY, 0.62, 0.04, glassMat, carRoot);
      createAngledGlassPanel(`${carId}_rw`, 1.52, 0.9, -1.28, roofY, -0.96, 0.04, glassMat, carRoot);

      for (const sx of [-1, 1]) {
        const sw = MeshBuilder.CreateBox(`${carId}_sw_${sx}`, { width: 0.03, height: 0.48, depth: 1.58 }, this.scene);
        sw.position.set(sx * 0.78, 1.18, -0.18);
        sw.material = glassMat;
        sw.parent = carRoot;

        const pilB = MeshBuilder.CreateBox(`${carId}_pB_${sx}`, { width: 0.05, height: 0.5, depth: 0.08 }, this.scene);
        pilB.position.set(sx * 0.79, 1.18, -0.12);
        pilB.material = trimMat;
        pilB.parent = carRoot;

        createAngledGlassPanel(`${carId}_pA_${sx}`, 0.07, 0.9, 0.98, roofY, 0.62, 0.07, whiteMat, carRoot).position.x = sx * 0.78;
        createAngledGlassPanel(`${carId}_pC_${sx}`, 0.08, 0.9, -1.28, roofY, -0.96, 0.07, whiteMat, carRoot).position.x = sx * 0.78;
      }
    }

    // Bumpers
    const halfLen = bodyLen * 0.5;
    const fBumper = MeshBuilder.CreateBox(`${carId}_fb`, { width: bodyW + 0.04, height: 0.24, depth: 0.16 }, this.scene);
    fBumper.position.set(0, 0.4, halfLen + 0.04);
    fBumper.material = isPickup ? whiteMat : trimMat;
    fBumper.parent = carRoot;

    const rBumper = MeshBuilder.CreateBox(`${carId}_rb`, { width: bodyW + 0.04, height: 0.24, depth: 0.16 }, this.scene);
    rBumper.position.set(0, 0.42, -halfLen - 0.04);
    rBumper.material = trimMat;
    rBumper.parent = carRoot;

    // Headlights & crisp tall red Taillights (pickup style!)
    const headLightMat = mkMat(`${carId}_hl`, '#fef9c3', 0.2, '#fde047');
    const tailLightMat = mkMat(`${carId}_tl`, '#dc2626', 0.2, '#991b1b');
    for (const sx of [-bodyW * 0.34, bodyW * 0.34]) {
      const hl = MeshBuilder.CreateBox(`${carId}_hl_${sx}`, { width: 0.38, height: 0.16, depth: 0.06 }, this.scene);
      hl.position.set(sx, bodyY + 0.08, halfLen + 0.02);
      hl.material = headLightMat;
      hl.parent = carRoot;

      const tlH = isPickup ? 0.44 : 0.16;
      const tl = MeshBuilder.CreateBox(`${carId}_tl_${sx}`, { width: isPickup ? 0.18 : 0.36, height: tlH, depth: 0.06 }, this.scene);
      tl.position.set(isPickup ? sx * 1.32 : sx, bodyY + 0.08, -halfLen - 0.02);
      tl.material = tailLightMat;
      tl.parent = carRoot;
    }

    // === INTERIOR CABIN: STEERING WHEEL + VISIBLE PM DRIVER & PARTNER! ===
    const officer = this.createPedestrian(officerNpcId, 'police', carId);
    this.pedestrians.push(officer);

    let driverHeadPivot: TransformNode | null = null;
    let driverNode: TransformNode | null = null;
    let partnerNode: TransformNode | null = null;
    let driverSkinId: string | undefined;
    let partnerSkinId: string | undefined;
    let steeringWheel: TransformNode | null = null;
    if (!parked) {
      steeringWheel = new TransformNode(`${carId}_swheel`, this.scene);
      steeringWheel.position.set(-0.38, isPickup ? 1.08 : 0.92, isPickup ? 0.72 : 0.5);
      steeringWheel.rotation.x = 0.35;
      steeringWheel.parent = carRoot;
      const swRing = MeshBuilder.CreateTorus(`${carId}_swring`, { diameter: 0.26, thickness: 0.035, tessellation: 12 }, this.scene);
      swRing.rotation.x = Math.PI / 2;
      swRing.material = trimMat;
      swRing.parent = steeringWheel;

      const seatZ = isPickup ? 0.36 : 0.14;
      const drv = this.buildCarOfficer(`${carId}_drv`, officer.profile.skinSpec, carRoot, -0.38, seatZ, true);
      driverHeadPivot = drv.headPivot;
      driverNode = drv.root;
      driverSkinId = officer.profile.skinSpec.id;
      if (isPickup) {
        drv.root.position.y = 0.76;
      }
      const partnerSkin =
        MINECRAFT_PEOPLE_SKINS.find(
          (s) =>
            s.ageGroup === 'police' &&
            s.id !== officer.profile.skinSpec.id &&
            s.id !== this.excludedPlayerSkinId
        ) ??
        MINECRAFT_PEOPLE_SKINS.find(
          (s) => s.ageGroup === 'police' && s.id !== this.excludedPlayerSkinId
        ) ??
        officer.profile.skinSpec;
      const prt = this.buildCarOfficer(`${carId}_prt`, partnerSkin, carRoot, 0.38, seatZ - 0.04, false);
      partnerNode = prt.root;
      partnerSkinId = partnerSkin.id;
      if (isPickup) {
        prt.root.position.y = 0.76;
      }
    }

    // === REALISTIC SLIM RED LED GIROFLEX LIGHTBAR ===
    const barZ = isPickup ? 0.48 : -0.05;
    const barBase = MeshBuilder.CreateBox(`${carId}_gbar`, { width: 1.32, height: 0.06, depth: 0.26 }, this.scene);
    barBase.position.set(0, barY, barZ);
    barBase.material = trimMat;
    barBase.parent = carRoot;

    const beaconLeftMat = new StandardMaterial(`${carId}_bl`, this.scene);
    beaconLeftMat.diffuseColor = new Color3(1.0, 0.06, 0.06);
    beaconLeftMat.emissiveColor = new Color3(1.0, 0.03, 0.03);
    beaconLeftMat.disableLighting = true;

    const beaconRightMat = new StandardMaterial(`${carId}_br`, this.scene);
    beaconRightMat.diffuseColor = new Color3(1.0, 0.06, 0.06);
    beaconRightMat.emissiveColor = new Color3(0.22, 0.02, 0.02);
    beaconRightMat.disableLighting = true;

    const beaconL = MeshBuilder.CreateBox(`${carId}_bL`, { width: 0.48, height: 0.12, depth: 0.24 }, this.scene);
    beaconL.position.set(-0.38, barY + 0.06, barZ);
    beaconL.material = beaconLeftMat;
    beaconL.parent = carRoot;

    const beaconR = MeshBuilder.CreateBox(`${carId}_bR`, { width: 0.48, height: 0.12, depth: 0.24 }, this.scene);
    beaconR.position.set(0.38, barY + 0.06, barZ);
    beaconR.material = beaconRightMat;
    beaconR.parent = carRoot;

    const giroCenter = MeshBuilder.CreateBox(`${carId}_bC`, { width: 0.22, height: 0.1, depth: 0.2 }, this.scene);
    giroCenter.position.set(0, barY + 0.055, barZ);
    giroCenter.material = whiteMat;
    giroCenter.parent = carRoot;

    // Volumetric red LED halos around beacons (zero-lag additive billboard!)
    const haloTex = createRadialRedGlowTexture(this.scene, `${carId}_halo_tex`);
    const mkAddMat = (name: string) => {
      const m = new StandardMaterial(name, this.scene);
      m.diffuseTexture = haloTex;
      m.emissiveTexture = haloTex;
      m.useAlphaFromDiffuseTexture = true;
      m.disableLighting = true;
      m.alphaMode = Engine.ALPHA_ADD;
      m.backFaceCulling = false;
      return m;
    };

    const haloLeftMat = mkAddMat(`${carId}_hL_mat`);
    const haloRightMat = mkAddMat(`${carId}_hR_mat`);
    const haloL = MeshBuilder.CreatePlane(`${carId}_hL`, { size: 2.35 }, this.scene);
    haloL.position.set(-0.4, barY + 0.08, barZ);
    haloL.billboardMode = Mesh.BILLBOARDMODE_ALL;
    haloL.material = haloLeftMat;
    haloL.isPickable = false;
    haloL.parent = carRoot;

    const haloR = MeshBuilder.CreatePlane(`${carId}_hR`, { size: 2.35 }, this.scene);
    haloR.position.set(0.4, barY + 0.08, barZ);
    haloR.billboardMode = Mesh.BILLBOARDMODE_ALL;
    haloR.material = haloRightMat;
    haloR.isPickable = false;
    haloR.parent = carRoot;

    // World-space, ONE-SIDED facade bounce planes (snapped dynamically flush onto real street-facing walls!).
    // With backFaceCulling = true facing back toward the street, red bounce NEVER shows inside houses!
    const mkWallMat = (name: string) => {
      const m = new StandardMaterial(name, this.scene);
      m.diffuseTexture = haloTex;
      m.emissiveTexture = haloTex;
      m.useAlphaFromDiffuseTexture = true;
      m.disableLighting = true;
      m.alphaMode = Engine.ALPHA_ADD;
      m.backFaceCulling = true;
      m.zOffset = -1;
      return m;
    };
    const wallWashLeftMat = mkWallMat(`${carId}_wwL_mat`);
    const wallWashRightMat = mkWallMat(`${carId}_wwR_mat`);
    const wallWashLeftMesh = MeshBuilder.CreatePlane(`${carId}_wwL`, { width: 8.5, height: 4.6 }, this.scene);
    wallWashLeftMesh.material = wallWashLeftMat;
    wallWashLeftMesh.isPickable = false;
    wallWashLeftMesh.setEnabled(false);
    wallWashLeftMesh.parent = this.root;

    const wallWashRightMesh = MeshBuilder.CreatePlane(`${carId}_wwR`, { width: 8.5, height: 4.6 }, this.scene);
    wallWashRightMesh.material = wallWashRightMat;
    wallWashRightMesh.isPickable = false;
    wallWashRightMesh.setEnabled(false);
    wallWashRightMesh.parent = this.root;

    // Wide red asphalt reflection disc clamped dynamically between left & right street walls!
    const groundGlowMat = mkAddMat(`${carId}_gg_mat`);
    groundGlowMat.zOffset = -2;
    const groundGlowMesh = MeshBuilder.CreateDisc(`${carId}_gg`, { radius: 7.5, tessellation: 24 }, this.scene);
    groundGlowMesh.position.set(0, 0.04, 0);
    groundGlowMesh.rotation.x = Math.PI / 2;
    groundGlowMesh.material = groundGlowMat;
    groundGlowMesh.isPickable = false;
    groundGlowMesh.parent = carRoot;

    // Rugged spinning steel wheels (larger on pickup!)
    const wheels: TransformNode[] = [];
    const whR = isPickup ? 0.42 : 0.34;
    const whZFront = isPickup ? 1.54 : 1.24;
    const whZBack = isPickup ? -1.42 : -1.24;
    const wheelCoords: [number, number][] = [
      [-bodyW * 0.49, whZFront],
      [bodyW * 0.49, whZFront],
      [-bodyW * 0.49, whZBack],
      [bodyW * 0.49, whZBack],
    ];
    for (let i = 0; i < wheelCoords.length; i++) {
      const [wx, wz] = wheelCoords[i];
      const wp = new TransformNode(`${carId}_wh_${i}`, this.scene);
      wp.position.set(wx, whR, wz);
      wp.parent = carRoot;
      const tire = MeshBuilder.CreateCylinder(
        `${carId}_tr_${i}`,
        { diameter: whR * 2, height: 0.26, tessellation: 12 },
        this.scene
      );
      tire.rotation.z = Math.PI / 2;
      tire.material = tireMat;
      tire.parent = wp;
      const rim = MeshBuilder.CreateCylinder(
        `${carId}_rm_${i}`,
        { diameter: whR * 1.15, height: 0.28, tessellation: 8 },
        this.scene
      );
      rim.rotation.z = Math.PI / 2;
      rim.material = rimMat;
      rim.parent = wp;
      wheels.push(wp);
    }

    return {
      id: carId,
      model,
      unitNumber,
      parked,
      officerNpcId,
      root: carRoot,
      wheels,
      driverHeadPivot,
      driverNode,
      partnerNode,
      driverSkinId,
      partnerSkinId,
      steeringWheel,
      beaconLeftMat,
      beaconRightMat,
      haloLeftMat,
      haloRightMat,
      wallWashLeftMesh,
      wallWashRightMesh,
      wallWashLeftMat,
      wallWashRightMat,
      groundGlowMesh,
      groundGlowMat,
      headLightMat,
      tailLightMat,
      waypoints,
      wpIdx: startIdx % waypoints.length,
      x: startWp.x,
      y: ROAD_SURFACE_Y,
      z: startWp.z,
      yaw: initYaw,
      speed: 0,
      baseSpeed: parked ? 0 : 4.1,
      wheelRot: 0,
      flashPhase: Math.random() * Math.PI * 2,
      flashLeftOn: false,
      flashRightOn: false,
      flashIntensity: 0,
      occlusionFactor: 1.0,
      active: true,
      stoppingForPlayer: false,
    };
  }

  private drawBubble(ent: PedestrianEntity, text: string, accentHex: string): void {
    const ctx = ent.bubbleTex.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 320, 76);

    // Dark Watch Dogs 2 translucent card
    ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(6, 4, 308, 60, 12);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(150, 64);
    ctx.lineTo(170, 64);
    ctx.lineTo(160, 74);
    ctx.closePath();
    ctx.fill();

    // Name header
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(ent.profile.name, 18, 12);

    // Text line (clamped neatly)
    ctx.fillStyle = '#f8fafc';
    ctx.font = '15px sans-serif';
    const trimmed = text.length > 34 ? `${text.slice(0, 33)}…` : text;
    ctx.fillText(trimmed, 18, 34);

    ent.bubbleTex.update();
    ent.bubbleText = text;
  }

  private showBubble(ent: PedestrianEntity, text: string, duration = 4.2): void {
    this.drawBubble(ent, text, ent.profile.badgeColor);
    ent.bubbleTimer = duration;
    ent.bubbleShown = true;
    ent.bubbleMesh.setEnabled(true);
  }

  public setTimeOfDay(isNight: boolean, isSunset: boolean): void {
    this.isNight = isNight;
    this.isSunset = isSunset;
    const headCol = isNight || isSunset ? '#fef08a' : '#e2e8f0';
    for (const car of this.policeCars) {
      car.headLightMat.emissiveColor = Color3.FromHexString(isNight || isSunset ? '#fef08a' : '#475569');
      car.headLightMat.diffuseColor = Color3.FromHexString(headCol);
      car.tailLightMat.emissiveColor = Color3.FromHexString(isNight || isSunset ? '#ef4444' : '#7f1d1d');
    }
  }

  public getPoliceCarPositions(): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < this.policeCars.length; i++) {
      const c = this.policeCars[i];
      out.push({ x: c.x, z: c.z });
    }
    return out;
  }

  public raycastPoliceCarHit(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): (VehicleRayHit & { carId: string; unitNumber: string; parked: boolean }) | null {
    let best: (VehicleRayHit & { carId: string; unitNumber: string; parked: boolean }) | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.policeCars.length; i++) {
      const car = this.policeCars[i];
      if (!car.active) continue;
      const halfW = car.model === 'pickup' ? 1.06 : 0.96;
      const halfL = car.model === 'pickup' ? 2.55 : 2.15;
      const height = car.model === 'pickup' ? 1.88 : 1.62;
      const hit = rayIntersectVehicleObb(
        ox,
        oy,
        oz,
        dx,
        dy,
        dz,
        bestDist,
        car.x,
        car.y,
        car.z,
        car.yaw,
        halfW,
        halfL,
        height
      );
      if (hit && hit.dist < bestDist) {
        bestDist = hit.dist;
        best = {
          ...hit,
          carId: car.id,
          unitNumber: car.unitNumber,
          parked: car.parked,
        };
      }
    }
    return best;
  }

  public applyPoliceCarBulletImpact(
    carId: string,
    damage: number,
    isCabin: boolean
  ): { x: number; z: number; unitNumber: string; hp: number; alerted: boolean } | null {
    const car = this.policeCars.find((c) => c.id === carId);
    if (!car) return null;
    const prevHp = this.policeCarHp.get(carId) ?? 120;
    const nextHp = Math.max(0, prevHp - Math.max(5, damage * 0.28));
    this.policeCarHp.set(carId, nextHp);
    car.flashIntensity = Math.min(2.2, (car.flashIntensity || 1) + 0.6);

    const radio = worldSim.pushRadio(
      'PM',
      'QRR',
      `Viatura ${car.unitNumber} sob ataque${isCabin ? ' (estilhaço na cabine!)' : ''}! Solicitando apoio imediato!`,
      `pm_hit_${car.id}`
    );
    if (radio) {
      this.onToast?.(`📻 Rádio PM [${radio.code}]: ${radio.message}`);
    }
    // Immediate tactical alert when a police viatura is shot directly
    if (this.playerEncounter.phase === 'idle' || this.playerEncounter.phase === 'searching') {
      this.alertPolicePatrolAt(car.x, car.z, true, `Viatura ${car.unitNumber} alvejada`);
    }
    return { x: car.x, z: car.z, unitNumber: car.unitNumber, hp: Math.round(nextHp), alerted: true };
  }

  public setGameHour(hour: number): void {
    const h = ((Math.floor(hour) % 24) + 24) % 24;
    this.currentHour = h;

    // Schedule by time of day:
    // Madrugada (22:00 - 05:59): very few adults, NO children, BOTH PM patrol cars cruising!
    // Evening (18:00 - 21:59): moderate adults, max 1 child, 2 PM patrol cars
    // Day (06:00 - 17:59): lively city with adults, elders & children, 1 PM patrol car
    const isMadrugada = h >= 22 || h < 6;
    const isEvening = h >= 18 && h < 22;

    const maxAdults = isMadrugada ? 3 : isEvening ? 5 : 8;
    const maxElders = isMadrugada ? 0 : isEvening ? 1 : 2;
    const maxChildren = isMadrugada ? 0 : isEvening ? 1 : 3;

    let adults = 0;
    let elders = 0;
    let children = 0;

    for (const ent of this.pedestrians) {
      if (ent.policeCarId || ent.stationed) continue; // handled via policeCars or stationed at Delegacia
      let show = false;
      if (ent.profile.ageGroup === 'adult' && adults < maxAdults) {
        adults++;
        show = true;
      } else if (ent.profile.ageGroup === 'elder' && elders < maxElders) {
        elders++;
        show = true;
      } else if (ent.profile.ageGroup === 'child' && children < maxChildren) {
        children++;
        show = true;
      }
      ent.visible = show;
      ent.root.setEnabled(show);
      if (!show && this.activeDialogNpcId === ent.id) {
        this.activeDialogNpcId = null;
      }
    }

    // Schedule: 1 patrolling + parked by day, 2 patrolling + parked evening, ALL 4 patrolling + parked madrugada!
    let movingIdx = 0;
    this.policeCars.forEach((car) => {
      if (car.parked) {
        car.active = true;
      } else {
        car.active = isMadrugada ? true : isEvening ? movingIdx < 2 : movingIdx === 0;
        car.baseSpeed = isMadrugada ? 3.5 : 4.2;
        movingIdx++;
      }
      car.root.setEnabled(car.active);
      car.groundGlowMesh.setEnabled(car.active);
      if (!car.active) {
        car.wallWashLeftMesh.setEnabled(false);
        car.wallWashRightMesh.setEnabled(false);
      }
    });
  }

  public update(
    dt: number,
    playerPos: Vector3,
    carPositions: { x: number; z: number }[] = [],
    cameraPos?: Vector3,
    playerInVehicle = false
  ): void {
    if (this.disposed) return;
    this.aiFrameTick = (this.aiFrameTick + 1) & 255;
    this.wallRayTick = (this.wallRayTick + 1) & 1;
    const runWallRaysThisFrame = this.wallRayTick === 0;
    const eyePos = cameraPos ?? playerPos;
    const viewerIndoors = this.isPointIndoors(eyePos.x, eyePos.y, eyePos.z);

    if (this.recentCrimeMemoryTimer > 0) this.recentCrimeMemoryTimer -= dt;
    if (this.pendingPoliceDispatch) {
      this.pendingPoliceDispatch.timer -= dt;
      if (this.pendingPoliceDispatch.timer <= 0) {
        const job = this.pendingPoliceDispatch;
        this.pendingPoliceDispatch = null;
        this.executeDelayedPoliceArrival(job.x, job.z, job.witnessed, job.reasonLabel);
      }
    }

    // Track real dispatched viatura driving to crime scene before officers exit its doors
    if (this.dispatchedSceneCarId && this.dispatchedSceneTarget) {
      const dCar = this.policeCars.find((c) => c.id === this.dispatchedSceneCarId);
      if (!dCar) {
        this.dispatchedSceneCarId = null;
        this.dispatchedSceneTarget = null;
      } else {
        this.dispatchedSceneTarget.timer += dt;
        const dd = Math.hypot(this.dispatchedSceneTarget.x - dCar.x, this.dispatchedSceneTarget.z - dCar.z);
        if (dd <= 9.5 || this.dispatchedSceneTarget.timer >= 20) {
          const tgt = this.dispatchedSceneTarget;
          this.dispatchedSceneCarId = null;
          this.dispatchedSceneTarget = null;
          this.deployOfficersFromCar(dCar, tgt.x, tgt.z, tgt.witnessed, tgt.reasonLabel);
        }
      }
    }

    // 1. Update PM Police Fleet (realistic triple-burst LED giroflex + lateral wall wash + zero-lag light pool!)
    const activeByDist: { car: PoliceCarEntity; dist: number }[] = [];

    for (const car of this.policeCars) {
      if (!car.active) continue;

      const cycleSpeed = car.parked ? 3.8 : this.isNight ? 5.2 : 4.6;
      car.flashPhase += dt * cycleSpeed;
      // Realistic Brazilian PM triple-burst alternating LED flash pattern!
      const cyc = ((car.flashPhase % 1.0) + 1.0) % 1.0;
      const leftWindow = cyc < 0.44;
      const rightWindow = cyc >= 0.5 && cyc < 0.94;
      const subPulse = leftWindow
        ? Math.sin((cyc / 0.44) * Math.PI * 5) > 0.08
        : rightWindow
        ? Math.sin(((cyc - 0.5) / 0.44) * Math.PI * 5) > 0.08
        : false;

      const lHot = leftWindow && subPulse;
      const rHot = rightWindow && subPulse;
      car.flashLeftOn = lHot;
      car.flashRightOn = rHot;

      const dim = car.parked ? 0.5 : 1.0;
      car.beaconLeftMat.emissiveColor.set(lHot ? 1.0 : 0.14, 0.02, 0.02);
      car.beaconRightMat.emissiveColor.set(rHot ? 1.0 : 0.14, 0.02, 0.02);
      car.haloLeftMat.alpha = lHot ? (this.isNight ? 0.82 : 0.5) * dim : 0.02;
      car.haloRightMat.alpha = rHot ? (this.isNight ? 0.82 : 0.5) * dim : 0.02;

      const distPlayer = Math.hypot(playerPos.x - car.x, playerPos.z - car.z);
      const nearCar = distPlayer < 38 && !viewerIndoors;

      // Lateral facade rays: clamp ground glow & snap one-sided red wall-wash flush to REAL exterior walls!
      let leftClear = 7.5;
      let rightClear = 7.5;
      if (nearCar && runWallRaysThisFrame) {
        const rightX = Math.cos(car.yaw);
        const rightZ = -Math.sin(car.yaw);
        const barWorldY = car.y + (car.model === 'pickup' ? 1.72 : 1.5);
        const hitL = this.castWallRay(car.x, barWorldY, car.z, -rightX, -rightZ, 15.0);
        const hitR = this.castWallRay(car.x, barWorldY, car.z, rightX, rightZ, 15.0);
        const washBase = (this.isNight ? 0.68 : this.isSunset ? 0.38 : 0.14) * dim;

        if (hitL) {
          leftClear = Math.max(1.2, hitL.hitDist);
          const falloff = Math.max(0, 1 - hitL.hitDist / 16.5);
          car.wallWashLeftMesh.setEnabled(lHot && !viewerIndoors);
          if (lHot && !viewerIndoors) {
            car.wallWashLeftMesh.position.set(hitL.hitX + hitL.nx * 0.08, barWorldY - 0.1, hitL.hitZ + hitL.nz * 0.08);
            car.wallWashLeftMesh.rotation.y = Math.atan2(-hitL.nx, -hitL.nz);
            const s = 0.72 + Math.min(0.85, hitL.hitDist * 0.08);
            car.wallWashLeftMesh.scaling.set(s, s * 0.9, 1);
            car.wallWashLeftMat.alpha = washBase * falloff;
          }
        } else {
          car.wallWashLeftMesh.setEnabled(false);
          car.wallWashLeftMat.alpha = 0;
        }

        if (hitR) {
          rightClear = Math.max(1.2, hitR.hitDist);
          const falloff = Math.max(0, 1 - hitR.hitDist / 16.5);
          car.wallWashRightMesh.setEnabled(rHot && !viewerIndoors);
          if (rHot && !viewerIndoors) {
            car.wallWashRightMesh.position.set(hitR.hitX + hitR.nx * 0.08, barWorldY - 0.1, hitR.hitZ + hitR.nz * 0.08);
            car.wallWashRightMesh.rotation.y = Math.atan2(-hitR.nx, -hitR.nz);
            const s = 0.72 + Math.min(0.85, hitR.hitDist * 0.08);
            car.wallWashRightMesh.scaling.set(s, s * 0.9, 1);
            car.wallWashRightMat.alpha = washBase * falloff;
          }
        } else {
          car.wallWashRightMesh.setEnabled(false);
          car.wallWashRightMat.alpha = 0;
        }
      } else if (!nearCar) {
        car.wallWashLeftMesh.setEnabled(false);
        car.wallWashRightMesh.setEnabled(false);
      }

      // Clamp asphalt reflection disc strictly between left & right house facades!
      const halfSpan = (leftClear + rightClear) * 0.5;
      const centerShift = (rightClear - leftClear) * 0.5;
      const flashSideBias = lHot ? -0.85 : rHot ? 0.85 : 0;
      const clampedX = Math.max(-leftClear + 0.7, Math.min(rightClear - 0.7, centerShift + flashSideBias));
      car.groundGlowMesh.position.x = clampedX * 0.55;
      car.groundGlowMesh.scaling.set(Math.min(1, halfSpan / 6.8), 1, 1);
      car.groundGlowMat.alpha =
        (lHot || rHot ? (this.isNight ? 0.78 : this.isSunset ? 0.48 : 0.2) : 0.04) * dim;

      const baseLight = this.isNight ? 13.5 : this.isSunset ? 6.2 : 2.2;
      car.flashIntensity = lHot || rHot ? baseLight * dim : 0.0;

      activeByDist.push({ car, dist: distPlayer });

      // Animate driver looking slightly left/right on patrol
      if (car.driverHeadPivot) {
        car.driverHeadPivot.rotation.y = Math.sin(car.flashPhase * 0.9) * 0.22;
      }

      // Parked Delegacia pickup stays parked with standby giroflex!
      if (car.parked) {
        car.speed = 0;
        const officer = this.pedestrians.find((p) => p.id === car.officerNpcId);
        if (officer) {
          officer.x = car.x;
          officer.y = car.y + 0.4;
          officer.z = car.z;
        }
        continue;
      }

      // Sync attached officer position for proximity/dialog
      const officer = this.pedestrians.find((p) => p.id === car.officerNpcId);
      if (officer) {
        officer.x = car.x;
        officer.y = car.y + 0.4;
        officer.z = car.z;
      }

      // Check player proximity (slow down & stop politely so player can interact or never get run over!)
      const inDialog = this.activeDialogNpcId === car.officerNpcId;
      let shouldStop = inDialog;
      if (distPlayer < 4.5) {
        const toPlayerX = (playerPos.x - car.x) / Math.max(0.01, distPlayer);
        const toPlayerZ = (playerPos.z - car.z) / Math.max(0.01, distPlayer);
        const forwardDot = toPlayerX * Math.sin(car.yaw) + toPlayerZ * Math.cos(car.yaw);
        if (forwardDot > 0.3 || distPlayer < 2.9) {
          shouldStop = true;
        }
      }

      // Also check parked/player cars ahead to pause politely instead of clipping
      if (!shouldStop) {
        for (const cp of carPositions) {
          const dc = Math.hypot(cp.x - car.x, cp.z - car.z);
          if (dc < 5.2 && dc > 0.5) {
            const dot = ((cp.x - car.x) / dc) * Math.sin(car.yaw) + ((cp.z - car.z) / dc) * Math.cos(car.yaw);
            if (dot > 0.65) {
              shouldStop = true;
              break;
            }
          }
        }
      }

      // Hold position while assigned to an active street stop, 190 scene, player encounter, or returning officers!
      const isHeldForStop = this.activeStop?.carId === car.id;
      const isCallCar = this.activeCall?.carId === car.id;
      const isEncounterCar = this.playerEncounter.carId === car.id;
      const isReturningCar = this.returningCarId === car.id;
      const isArrestRideCar = isEncounterCar && this.playerEncounter.phase === 'arrested_ride';

      if (isArrestRideCar) {
        // Drive straight to Delegacia without stopping for player proximity!
        shouldStop = false;
      } else {
        if (isHeldForStop || isReturningCar) {
          shouldStop = true;
        }
        if (isCallCar && this.activeCall) {
          if (this.activeCall.status === 'questioning' || this.activeCall.status === 'arresting') {
            shouldStop = true;
          }
        }
        if (
          isEncounterCar &&
          (this.playerEncounter.phase === 'approaching' ||
            this.playerEncounter.phase === 'stopped' ||
            this.playerEncounter.phase === 'chasing' ||
            this.playerEncounter.phase === 'searching')
        ) {
          shouldStop = true;
        }
      }

      car.stoppingForPlayer = shouldStop;
      const targetSpeed = shouldStop ? 0 : isArrestRideCar ? 7.8 : isCallCar ? 7.2 : car.baseSpeed;
      car.speed += (targetSpeed - car.speed) * Math.min(1, dt * 3.8);

      // Navigate along 190 call target, Delegacia jail dropoff, OR normal patrol loop
      let goalX: number;
      let goalZ: number;
      let isPatrolWp = true;
      const isSceneDispatchCar = this.dispatchedSceneCarId === car.id && this.dispatchedSceneTarget !== null;
      if (isArrestRideCar) {
        goalX = -2.2;
        goalZ = 8.6;
        isPatrolWp = false;
      } else if (isSceneDispatchCar && this.dispatchedSceneTarget) {
        goalX = this.dispatchedSceneTarget.x;
        goalZ = this.dispatchedSceneTarget.z;
        isPatrolWp = false;
      } else if (isCallCar && this.activeCall && this.activeCall.status === 'en_route') {
        goalX = this.activeCall.targetX;
        goalZ = this.activeCall.targetZ;
        isPatrolWp = false;
      } else if (isCallCar && this.activeCall && this.activeCall.status === 'transporting') {
        goalX = -2.2;
        goalZ = 8.6;
        isPatrolWp = false;
      } else {
        const wp = car.waypoints[car.wpIdx];
        goalX = wp.x;
        goalZ = wp.z;
      }

      const dx = goalX - car.x;
      const dz = goalZ - car.z;
      const distWp = Math.hypot(dx, dz);
      const wpReach = isPatrolWp ? 1.45 : 0.6;
      if (isPatrolWp && distWp < wpReach) {
        car.wpIdx = (car.wpIdx + 1) % car.waypoints.length;
      } else if (distWp > 0.6) {
        let desiredYaw = Math.atan2(dx, dz);
        // On off-loop 190 calls, gently steer around any utility pole straight ahead
        const poles = this.poleQuery?.() ?? [];
        if (!isPatrolWp && poles.length > 0 && car.speed > 0.4) {
          const fwdX = Math.sin(desiredYaw);
          const fwdZ = Math.cos(desiredYaw);
          for (let pi = 0; pi < poles.length; pi++) {
            const p = poles[pi];
            const px = p.x - car.x;
            const pz = p.z - car.z;
            const along = px * fwdX + pz * fwdZ;
            if (along < 0.2 || along > 5.8) continue;
            const perp = px * fwdZ - pz * fwdX;
            const safeClear = 1.6 + p.r;
            if (Math.abs(perp) < safeClear) {
              const steerSign = perp >= 0 ? -1 : 1;
              desiredYaw = wrapAngle(desiredYaw + steerSign * 0.62);
              break;
            }
          }
        }
        const turnDelta = wrapAngle(desiredYaw - car.yaw);
        car.yaw = lerpAngle(car.yaw, desiredYaw, dt * (isPatrolWp ? 4.2 + car.speed * 0.45 : 3.2 + car.speed * 0.3));
        if (car.steeringWheel) {
          car.steeringWheel.rotation.z = Math.max(-0.85, Math.min(0.85, -turnDelta * 2.2));
        }
      }

      const nextCarX = car.x + Math.sin(car.yaw) * car.speed * dt;
      const nextCarZ = car.z + Math.cos(car.yaw) * car.speed * dt;

      // Prevent off-loop police cars from EVER clipping through walls or glass buildings!
      let blockedWall = false;
      if (!isPatrolWp && this.worldBlockQuery) {
        const probeX = nextCarX + Math.sin(car.yaw) * 1.45;
        const probeZ = nextCarZ + Math.cos(car.yaw) * 1.45;
        const wState = this.worldBlockQuery(Math.floor(probeX), 7, Math.floor(probeZ));
        if (wState === 'opaque' || wState === 'glass') {
          blockedWall = true;
          car.speed = 0;
          car.yaw = wrapAngle(car.yaw + dt * 1.9);
        }
      }
      if (!blockedWall) {
        car.x = nextCarX;
        car.z = nextCarZ;
      }

      // Hard physical separation from utility poles so no viatura can ever clip through a pole
      const poles = this.poleQuery?.();
      if (poles && poles.length > 0) {
        const carRadius = car.model === 'pickup' ? 1.18 : 1.05;
        for (let pi = 0; pi < poles.length; pi++) {
          const p = poles[pi];
          const ox = car.x - p.x;
          const oz = car.z - p.z;
          const minDist = carRadius + p.r;
          const dSq = ox * ox + oz * oz;
          if (dSq < minDist * minDist) {
            const d = Math.sqrt(dSq) || 0.001;
            car.x = p.x + (ox / d) * minDist;
            car.z = p.z + (oz / d) * minDist;
          }
        }
      }

      car.root.position.set(car.x, car.y, car.z);
      car.root.rotation.y = car.yaw;

      car.wheelRot += car.speed * dt * 2.9;
      for (const w of car.wheels) {
        w.rotation.x = car.wheelRot;
      }
    }

    // Bind the 2 ZERO-LAG shared crimson PointLights to the 2 closest active PM patrol cars within 52m,
    // strictly occluded via voxel LOS so red light NEVER passes through solid walls or roofs!
    activeByDist.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < this.giroPoolLights.length; i++) {
      const pl = this.giroPoolLights[i];
      const pick = activeByDist[i];
      if (!pick || pick.dist > 52 || pick.car.flashIntensity <= 0.05) {
        pl.intensity = 0;
        if (pick) pick.car.occlusionFactor *= 0.85;
        continue;
      }
      const c = pick.car;
      const barY = c.y + (c.model === 'pickup' ? 1.85 : 1.62);
      const sideOff = c.flashLeftOn ? -0.9 : c.flashRightOn ? 0.9 : 0;
      const rx = Math.cos(c.yaw) * sideOff;
      const rz = -Math.sin(c.yaw) * sideOff;
      const lx = c.x + rx;
      const ly = barY;
      const lz = c.z + rz;

      const los = this.traceLightOcclusion(lx, ly, lz, eyePos.x, eyePos.y, eyePos.z);
      // If standing indoors under a solid roof, completely cut street giroflex unless visible through glass/door!
      const targetOcc = viewerIndoors ? Math.min(los, los < 1 ? los : 0.45) : los;
      c.occlusionFactor += (targetOcc - c.occlusionFactor) * Math.min(1, dt * 14);

      // Smooth long-range falloff so giroflex reaches further down streets & facades!
      const distFade = Math.max(0, 1 - Math.max(0, pick.dist - 14) / 38);
      pl.position.set(lx, ly + 0.35, lz);
      pl.intensity = c.flashIntensity * c.occlusionFactor * distFade;
    }

    // 1b. Update officers walking back to re-enter their car cleanly
    if (this.returningCarId) {
      const rCar = this.policeCars.find((c) => c.id === this.returningCarId);
      if (!rCar) {
        this.hideStopOfficers();
      } else {
        this.returnTimer -= dt;
        const spotA = this.findSafeDismountSpot(rCar, -1, 1);
        const spotB = this.findSafeDismountSpot(rCar, 1, -1);
        const okA = this.walkEntityToward(this.footOffA, spotA.x, spotA.z, 2.7, dt);
        const okB = this.walkEntityToward(this.footOffB, spotB.x, spotB.z, 2.7, dt);
        if ((okA && okB) || this.returnTimer <= 0) {
          this.hideStopOfficers();
        }
      }
    }

    // 1c. Update active 190 call, player encounter (stop/chase/arrest/jail) & autonomous street stops!
    this.updateActiveCall(dt, playerPos);
    this.updatePlayerEncounter(dt, playerPos, playerInVehicle);
    if (!this.activeCall && this.playerEncounter.phase === 'idle' && !this.returningCarId) {
      this.updateAutoStop(dt, playerPos);
    }

    // 2. Update living pedestrians (autonomous free-will AI with distance-tiered mobile optimization)
    for (let piIdx = 0; piIdx < this.pedestrians.length; piIdx++) {
      const ent = this.pedestrians[piIdx];
      if (!ent.visible) continue;

      const distPlayer = Math.hypot(playerPos.x - ent.x, playerPos.z - ent.z);

      // Mobile-first priority throttling: full speed near player, lighter step when far away
      const isUrgent = Boolean(ent.wounded || ent.dead || ent.behavior === 'flee' || ent.behavior === 'dialog' || ent.behavior === 'stopped' || ent.behavior === 'arrested' || ent.staggerTimer);
      let entDt = dt;
      if (!isUrgent) {
        if (distPlayer > 62) {
          if (((this.aiFrameTick + piIdx) & 3) !== 0) continue;
          entDt = Math.min(0.25, dt * 4);
        } else if (distPlayer > 24) {
          if (((this.aiFrameTick + piIdx) & 1) !== 0) continue;
          entDt = Math.min(0.14, dt * 2);
        }
      }

      if (ent.limpTimer && ent.limpTimer > 0) ent.limpTimer -= entDt;
      if (ent.staggerTimer && ent.staggerTimer > 0) ent.staggerTimer -= entDt;
      if (ent.greetCooldown > 0) ent.greetCooldown -= entDt;
      ent.thoughtTimer -= entDt;
      if (ent.thoughtTimer <= 0) {
        ent.thoughtTimer = 9 + Math.random() * 11;
        const thoughts = NPC_PERSONALITIES[ent.profile.personality].thoughts;
        ent.profile.thought = thoughts[Math.floor(Math.random() * thoughts.length)];
      }

      // Hide bubble cleanly when timed out or player is far away
      if (ent.bubbleTimer > 0) {
        ent.bubbleTimer -= dt;
      }
      if (ent.wounded && !ent.dead) {
        ent.bleedTimer = (ent.bleedTimer ?? 42) - dt;
        // Visible shallow breathing motion while lying wounded on the asphalt!
        const breath = Math.sin(performance.now() * 0.0042) * 0.025;
        ent.root.rotation.x = Math.PI / 2;
        ent.root.position.set(ent.x, ent.y + 0.16 + breath, ent.z);
        if (ent.bubbleTimer <= 0) {
          const gasps = [
            'Argh... ainda tô respirando...',
            'Me ajuda... chama o SAMU...',
            'Ai... tá doendo demais...',
            'Não me deixa morrer aqui...',
          ];
          this.showBubble(ent, gasps[Math.floor(Math.random() * gasps.length)], 3.8);
        }
        if (ent.bleedTimer <= 0) {
          // Victim succumbed to bleeding before ambulance reached them
          ent.wounded = false;
          ent.dead = true;
          ent.corpseTimer = 140;
          ent.bubbleShown = false;
          ent.bubbleMesh.setEnabled(false);
        }
        continue;
      }
      if (ent.dead) {
        ent.corpseTimer = (ent.corpseTimer ?? 140) - dt;
        if (ent.bubbleShown) {
          ent.bubbleShown = false;
          ent.bubbleMesh.setEnabled(false);
        }
        // Keep body lying flat on the street until cleanup timer finishes
        ent.root.rotation.x = Math.PI / 2;
        ent.root.position.set(ent.x, ent.y + 0.16, ent.z);
        if (ent.corpseTimer <= 0) {
          ent.dead = false;
          ent.wounded = false;
          ent.hp = 100;
          ent.root.rotation.x = 0;
          if (ent.bloodMesh) {
            ent.bloodMesh.dispose();
            ent.bloodMesh = null;
          }
          const spawnKey = this.pickSpawnCellKey();
          const sc = this.sidewalkMap.get(spawnKey) ?? { x: 10, z: 42 };
          ent.x = sc.x + 0.5;
          ent.y = SIDEWALK_SURFACE_Y;
          ent.z = sc.z + 0.5;
          ent.behavior = 'walk';
          ent.cellKey = spawnKey;
          ent.targetCellKey = this.getNextCellKey(spawnKey, '');
        }
        continue;
      }

      if (ent.robbedCooldown && ent.robbedCooldown > 0) ent.robbedCooldown -= dt;
      if (ent.handsUpTimer && ent.handsUpTimer > 0) {
        ent.handsUpTimer -= dt;
        const faceYaw = Math.atan2(playerPos.x - ent.x, playerPos.z - ent.z);
        ent.yaw = lerpAngle(ent.yaw, faceYaw, dt * 8);
        ent.armL.rotation.x = -2.85 + Math.sin(performance.now() * 0.015) * 0.08;
        ent.armR.rotation.x = -2.85 - Math.sin(performance.now() * 0.015) * 0.08;
        ent.legL.rotation.x *= 0.85;
        ent.legR.rotation.x *= 0.85;
        ent.root.position.set(ent.x, ent.y, ent.z);
        ent.root.rotation.y = ent.yaw;
        if (ent.bubbleTimer > 0 && distPlayer < 14) {
          ent.bubbleShown = true;
          ent.bubbleMesh.setEnabled(true);
        }
        continue;
      }

      const wantBubble = ent.bubbleTimer > 0 && distPlayer < 13.5;
      if (wantBubble !== ent.bubbleShown) {
        ent.bubbleShown = wantBubble;
        ent.bubbleMesh.setEnabled(wantBubble);
      }

      // 3D talking mouth animation synchronized with dialog speech OR ambient bubble speech!
      if (ent.mouthMesh) {
        const talkingInDialog = this.activeDialogNpcId === ent.id && isSpeechActive();
        const ambientTalking = !this.activeDialogNpcId && wantBubble && ent.bubbleTimer > 1.2 && distPlayer < 9.5;
        if (talkingInDialog || ambientTalking) {
          ent.mouthMesh.setEnabled(true);
          const openAmt = 0.45 + Math.abs(Math.sin(performance.now() * 0.018 + ent.x)) * 1.45;
          ent.mouthMesh.scaling.set(0.85 + openAmt * 0.2, openAmt, 1);
        } else {
          ent.mouthMesh.setEnabled(false);
        }
      }

      // Natural NPC silence: DO NOT speak unsolicitedly to strangers walking past!
      // Only a small fraction (~22%) of NPCs who personally witnessed/heard a RECENT event may whisper a comment once.
      const periodKey = this.getDayPeriodKey();
      if (
        distPlayer < 4.5 &&
        ent.greetCooldown <= 0 &&
        ent.greetedPeriod !== periodKey &&
        ent.behavior !== 'dialog' &&
        ent.behavior !== 'flee' &&
        ent.behavior !== 'chat_npc' &&
        ent.behavior !== 'stopped' &&
        ent.behavior !== 'arrested' &&
        ent.behavior !== 'jailed' &&
        ent.id !== 'pm_stop_off_a' &&
        ent.id !== 'pm_stop_off_b'
      ) {
        const mem = worldSim.getNpcLatestMemory(ent.id, 180);
        if (mem && (mem.role === 'witness' || mem.role === 'heard')) {
          ent.greetedPeriod = `${periodKey}_${mem.incidentId}`;
          ent.greetCooldown = 140 + Math.random() * 60;
          // Only ~22% of real witnesses comment naturally — everyone else stays quiet!
          if (Math.random() < 0.22) {
            const witnessPool = [
              `Que situação aqui na ${mem.streetName}... até agora tô abalado.`,
              `Foi ali na ${mem.streetName}, um susto enorme pra quem tava passando.`,
              `Ainda bem que a emergência foi acionada na ${mem.streetName}.`,
              `Nunca pensei que ia ver isso de perto na ${mem.streetName}...`,
            ];
            const heardPool = [
              `Ouvi um barulho muito forte vindo da ${mem.streetName} agora há pouco.`,
              `Parece que deu problema perto da ${mem.streetName}, todo mundo ficou tenso.`,
              `A rua ficou estranha depois daquele barulho na ${mem.streetName}.`,
            ];
            const pool = mem.role === 'witness' ? witnessPool : heardPool;
            const remark = pool[Math.floor(Math.random() * pool.length)];
            if (remark !== ent.lastSpokenText) {
              ent.lastSpokenText = remark;
              this.showBubble(ent, remark, 4.2);
              if (!this.activeDialogNpcId && !isSpeechActive()) {
                const vRole: VoiceRole =
                  ent.profile.ageGroup === 'police'
                    ? 'police'
                    : ent.profile.ageGroup === 'elder'
                      ? 'elder'
                      : ent.profile.ageGroup === 'child'
                        ? 'child'
                        : 'pedestrian';
                speakText(remark, {
                  role: vRole,
                  gender: ent.profile.skinSpec.gender === 'f' ? 'f' : 'm',
                  seedKey: `${ent.profile.id}:${ent.profile.name}`,
                  volume: 0.55,
                });
              }
            }
          }
        }
      }

      // Follow timer expiration
      if (ent.behavior === 'follow') {
        ent.followTimer -= dt;
        if (ent.followTimer <= 0 || distPlayer > 24) {
          ent.behavior = 'walk';
          ent.behaviorTimer = 5;
        }
      }

      let moving = false;
      let speedMult = 1;

      if (ent.behavior === 'dialog' || ent.behavior === 'stopped' || ent.behavior === 'arrested') {
        if (ent.behavior === 'dialog') {
          const faceYaw = Math.atan2(playerPos.x - ent.x, playerPos.z - ent.z);
          ent.yaw = lerpAngle(ent.yaw, faceYaw, dt * 6);
        }
      } else if (ent.behavior === 'jailed') {
        if (this.cellmateIds.has(ent.id)) {
          // Cellmates stay permanently inside the Delegacia cell and casually look toward the player or each other
          const lookYaw =
            distPlayer < 5.5
              ? Math.atan2(playerPos.x - ent.x, playerPos.z - ent.z)
              : (ent.homeYaw ?? ent.yaw) + Math.sin(performance.now() * 0.0007 + ent.z) * 0.28;
          ent.yaw = lerpAngle(ent.yaw, lookYaw, dt * 2.4);
          if (this.playerEncounter.phase === 'jailed') {
            this.cellmateChatCooldown -= dt;
            if (this.cellmateChatCooldown <= 0 && distPlayer < 6.0) {
              this.cellmateChatCooldown = 14 + Math.random() * 10;
              const lines =
                ent.id === 'inmate_marcos'
                  ? ['Mais um dia nessa cela... paciência.', 'Dorme um pouco que o dia passa rápido.', 'Se quebrar a grade ganha +1 dia!']
                  : ent.id === 'inmate_biel'
                    ? ['Correu da PM também, mano?', 'Amanhã tu sai, relaxa.', 'Delegacia tá lotada hoje!']
                    : ent.id === 'inmate_rato'
                      ? ['Agradece por não ser 2 dias...', 'Não mexe na grade de ferro não!']
                      : ent.id === 'inmate_thiago'
                        ? ['Caí numa blitz com coisa errada...', 'Quero ver o Canal 14 daqui.']
                        : ent.id === 'inmate_gordo'
                          ? ['O café daqui é péssimo, né?', 'Fica tranquilo que 24h passam.']
                          : ['A PM tá rondando a cidade inteira.', 'Boa sorte aí, parceiro.'];
              this.showBubble(ent, lines[Math.floor(Math.random() * lines.length)], 4.0);
            }
          }
        } else {
          ent.jailTimer = (ent.jailTimer ?? 45) - dt;
          if (ent.jailTimer <= 0) {
            // Released after serving brief time so neighborhood stays populated!
            const spawnKey = this.pickSpawnCellKey();
            const sc = this.sidewalkMap.get(spawnKey) ?? { x: 10, z: 42 };
            ent.x = sc.x + 0.5;
            ent.y = SIDEWALK_SURFACE_Y;
            ent.z = sc.z + 0.5;
            ent.behavior = 'walk';
            ent.reactionType = 'none';
            ent.jailTimer = undefined;
          }
        }
      } else if (ent.stationed) {
        // Delegacia officers hold their post smoothly, watching the street calmly (no waving!)
        ent.yaw = lerpAngle(ent.yaw, (ent.homeYaw ?? ent.yaw) + Math.sin(performance.now() * 0.0005 + ent.x) * 0.16, dt * 2.0);
      } else if (ent.behavior === 'flee') {
        ent.behaviorTimer -= entDt;
        const limpFactor = ent.limpTimer && ent.limpTimer > 0 ? 0.52 : 1.0;
        const awayYaw = Math.atan2(ent.x - playerPos.x, ent.z - playerPos.z);
        ent.yaw = lerpAngle(ent.yaw, awayYaw, entDt * 7);
        const nx = ent.x + Math.sin(ent.yaw) * ent.walkSpeed * 1.9 * limpFactor * entDt;
        const nz = ent.z + Math.cos(ent.yaw) * ent.walkSpeed * 1.9 * limpFactor * entDt;
        if (
          Math.abs(nx) < 92 &&
          Math.abs(nz) < 92 &&
          (!this.worldBlockQuery || this.worldBlockQuery(Math.floor(nx), 7, Math.floor(nz)) !== 'opaque')
        ) {
          ent.x = nx;
          ent.z = nz;
        }
        moving = true;
        speedMult = 1.85 * limpFactor;
        if (ent.behaviorTimer <= 0) {
          ent.behavior = 'walk';
          ent.behaviorTimer = 5;
        }
      } else if (ent.behavior === 'cover') {
        ent.behaviorTimer -= entDt;
        const tx = ent.coverX ?? ent.x;
        const tz = ent.coverZ ?? ent.z;
        const dCov = Math.hypot(tx - ent.x, tz - ent.z);
        if (dCov > 0.6) {
          const toYaw = Math.atan2(tx - ent.x, tz - ent.z);
          ent.yaw = lerpAngle(ent.yaw, toYaw, entDt * 7);
          const nx = ent.x + Math.sin(ent.yaw) * ent.walkSpeed * 1.65 * entDt;
          const nz = ent.z + Math.cos(ent.yaw) * ent.walkSpeed * 1.65 * entDt;
          if (!this.worldBlockQuery || this.worldBlockQuery(Math.floor(nx), 7, Math.floor(nz)) !== 'opaque') {
            ent.x = nx;
            ent.z = nz;
          }
          moving = true;
          speedMult = 1.6;
        } else {
          // Ducking behind wall/cover looking cautiously toward the threat
          ent.yaw = lerpAngle(ent.yaw, Math.atan2(playerPos.x - ent.x, playerPos.z - ent.z), entDt * 3);
        }
        if (ent.behaviorTimer <= 0) {
          ent.behavior = 'walk';
          ent.behaviorTimer = 6;
        }
      } else if (ent.behavior === 'observe') {
        ent.behaviorTimer -= entDt;
        const ox = ent.observeX ?? playerPos.x;
        const oz = ent.observeZ ?? playerPos.z;
        ent.yaw = lerpAngle(ent.yaw, Math.atan2(ox - ent.x, oz - ent.z), entDt * 3.5);
        ent.reactionType = 'think';
        if (ent.behaviorTimer <= 0) {
          ent.behavior = 'walk';
          ent.reactionType = 'none';
          ent.behaviorTimer = 6;
        }
      } else if (ent.behavior === 'follow') {
        if (distPlayer > 2.6) {
          const toYaw = Math.atan2(playerPos.x - ent.x, playerPos.z - ent.z);
          ent.yaw = lerpAngle(ent.yaw, toYaw, dt * 5.5);
          ent.x += Math.sin(ent.yaw) * ent.walkSpeed * 1.2 * dt;
          ent.z += Math.cos(ent.yaw) * ent.walkSpeed * 1.2 * dt;
          moving = true;
          speedMult = 1.2;
        }
      } else if (ent.behavior === 'react' || ent.behavior === 'idle_look' || ent.behavior === 'chat_npc') {
        ent.behaviorTimer -= dt;
        if (ent.behavior === 'chat_npc' && ent.chatPartnerId) {
          const partner = this.pedestrians.find((p) => p.id === ent.chatPartnerId);
          if (partner && partner.visible) {
            ent.yaw = lerpAngle(ent.yaw, Math.atan2(partner.x - ent.x, partner.z - ent.z), dt * 4);
          }
        }
        if (ent.behaviorTimer <= 0) {
          ent.behavior = 'walk';
          ent.reactionType = 'none';
          ent.chatPartnerId = null;
          ent.behaviorTimer = 4 + Math.random() * 8;
        }
      } else {
        // Walk autonomously along real sidewalk graph!
        ent.behaviorTimer -= dt;
        const target = this.sidewalkMap.get(ent.targetCellKey);
        if (!target) {
          ent.targetCellKey = this.pickSpawnCellKey();
        } else {
          const tx = target.x + 0.5;
          const tz = target.z + 0.5;
          const dx = tx - ent.x;
          const dz = tz - ent.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.22) {
            ent.prevCellKey = ent.cellKey;
            ent.cellKey = ent.targetCellKey;
            ent.targetCellKey = this.getNextCellKey(ent.cellKey, ent.prevCellKey);
            // Random idle pause or think moment
            if (Math.random() < 0.14) {
              ent.behavior = 'idle_look';
              ent.behaviorTimer = 2.0 + Math.random() * 3.5;
            }
          } else {
            const desiredYaw = Math.atan2(dx, dz);
            ent.yaw = lerpAngle(ent.yaw, desiredYaw, dt * 6.5);
            const step = Math.min(dist, ent.walkSpeed * dt);
            ent.x += Math.sin(ent.yaw) * step;
            ent.z += Math.cos(ent.yaw) * step;
            moving = true;
          }
        }

        // Occasional spontaneous NPC-to-NPC conversation when passing near another pedestrian!
        if (ent.behaviorTimer <= 0) {
          ent.behaviorTimer = 5 + Math.random() * 8;
          for (const other of this.pedestrians) {
            if (other.id === ent.id || !other.visible || other.behavior !== 'walk') continue;
            if (Math.hypot(other.x - ent.x, other.z - ent.z) < 2.8) {
              ent.behavior = 'chat_npc';
              other.behavior = 'chat_npc';
              ent.chatPartnerId = other.id;
              other.chatPartnerId = ent.id;
              ent.behaviorTimer = 4.2;
              other.behaviorTimer = 4.2;
              if (distPlayer < 14) {
                const line = generateAmbientBubble(this.recentCrimeMemoryTimer > 0, ent.profile.ageGroup);
                this.showBubble(ent, line, 4.0);
              }
              break;
            }
          }
        }
      }

      // Apply transform + limb animations
      let yOffset = 0;
      if (moving) {
        ent.walkPhase += dt * (ent.profile.ageGroup === 'child' ? 11.5 : 7.8) * speedMult;
        const swing = Math.sin(ent.walkPhase) * 0.55;
        ent.legL.rotation.x = swing;
        ent.legR.rotation.x = -swing;
        ent.armL.rotation.x = -swing * 0.72;
        ent.armR.rotation.x = swing * 0.72;
        ent.armR.rotation.z = 0;
        ent.armL.rotation.z = 0;
        if (ent.profile.ageGroup === 'child') {
          yOffset = Math.abs(Math.sin(ent.walkPhase)) * 0.06;
        }
      } else {
        // Return limbs smoothly to rest or expressive reaction pose
        ent.legL.rotation.x *= 0.85;
        ent.legR.rotation.x *= 0.85;
        ent.armL.rotation.x *= 0.85;
        ent.armR.rotation.x *= 0.85;
        ent.armL.rotation.z *= 0.85;
        ent.armR.rotation.z *= 0.85;

        const rType = ent.behavior === 'dialog' ? ent.lastReaction : ent.reactionType;
        const t = performance.now() * 0.006;
        if (rType === 'wave') {
          ent.armR.rotation.x = -2.4;
          ent.armR.rotation.z = Math.sin(t * 2.2) * 0.35 + 0.2;
        } else if (rType === 'happy_jump') {
          yOffset = Math.abs(Math.sin(t * 1.9)) * 0.26;
          ent.armL.rotation.x = -2.6;
          ent.armR.rotation.x = -2.6;
        } else if (rType === 'pose') {
          ent.armR.rotation.x = -1.6;
          ent.armR.rotation.z = 0.6;
          ent.armL.rotation.z = -0.35;
        } else if (rType === 'angry') {
          ent.headPivot.rotation.y = Math.sin(t * 2.5) * 0.22;
          ent.armL.rotation.x = -0.7;
          ent.armR.rotation.x = -0.7;
        } else if (rType === 'hands_up') {
          ent.armL.rotation.x = -2.85;
          ent.armR.rotation.x = -2.85;
          ent.armL.rotation.z = -0.22;
          ent.armR.rotation.z = 0.22;
        } else if (rType === 'search') {
          ent.armL.rotation.x = -1.35 + Math.sin(t * 3.2) * 0.28;
          ent.armR.rotation.x = -1.35 - Math.sin(t * 3.2) * 0.28;
          ent.armL.rotation.z = 0.18;
          ent.armR.rotation.z = -0.18;
        } else if (rType === 'aim') {
          ent.armR.rotation.x = -1.45;
          ent.armR.rotation.z = -0.05;
          ent.armL.rotation.x = -1.1;
          ent.armL.rotation.z = 0.32;
        } else if (ent.behavior === 'idle_look' || rType === 'think') {
          ent.headPivot.rotation.y = Math.sin(t * 0.6) * 0.28;
        } else {
          ent.headPivot.rotation.y *= 0.88;
        }
      }

      if (!ent.policeCarId && !ent.stationed && ent.behavior !== 'jailed') {
        const poles = this.poleQuery?.();
        if (poles && poles.length > 0) {
          const npcRadius = 0.34;
          for (let pi = 0; pi < poles.length; pi++) {
            const p = poles[pi];
            const ox = ent.x - p.x;
            const oz = ent.z - p.z;
            const minDist = npcRadius + p.r;
            const dSq = ox * ox + oz * oz;
            if (dSq < minDist * minDist) {
              const d = Math.sqrt(dSq) || 0.001;
              ent.x = p.x + (ox / d) * minDist;
              ent.z = p.z + (oz / d) * minDist;
            }
          }
        }
      }

      // Physical hit-recoil tilt & crouch behind cover (never robotic!)
      let tiltX = 0;
      let coverDropY = 0;
      if (ent.staggerTimer && ent.staggerTimer > 0) {
        tiltX = Math.sin(ent.staggerTimer * 28) * 0.28;
        ent.x += (ent.staggerDirX ?? 0) * entDt * 1.8;
        ent.z += (ent.staggerDirZ ?? 0) * entDt * 1.8;
      } else if (ent.behavior === 'cover') {
        coverDropY = -0.22;
        tiltX = 0.22;
      }
      if (ent.limpTimer && ent.limpTimer > 0 && moving) {
        yOffset -= Math.abs(Math.sin(ent.walkPhase)) * 0.08;
      }

      ent.root.position.set(ent.x, ent.y + yOffset + coverDropY, ent.z);
      ent.root.rotation.y = ent.yaw;
      ent.root.rotation.x = tiltX;
    }
  }

  private walkEntityToward(ent: PedestrianEntity, tx: number, tz: number, speed: number, dt: number): boolean {
    const dx = tx - ent.x;
    const dz = tz - ent.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.35) {
      ent.legL.rotation.x *= 0.8;
      ent.legR.rotation.x *= 0.8;
      return true;
    }
    const desiredYaw = Math.atan2(dx, dz);
    ent.yaw = lerpAngle(ent.yaw, desiredYaw, dt * 6.5);
    const step = Math.min(d, speed * dt);
    const moveX = Math.sin(ent.yaw) * step;
    const moveZ = Math.cos(ent.yaw) * step;

    // Axis-separated wall collision + sliding so officers NEVER clip through buildings or glass!
    const tryX = ent.x + moveX;
    const tryZ = ent.z + moveZ;
    if (!this.isWallBlocked(tryX, ent.z)) {
      ent.x = tryX;
    }
    if (!this.isWallBlocked(ent.x, tryZ)) {
      ent.z = tryZ;
    }

    ent.walkPhase += dt * 8.2;
    const sw = Math.sin(ent.walkPhase) * 0.52;
    ent.legL.rotation.x = sw;
    ent.legR.rotation.x = -sw;
    ent.root.position.set(ent.x, ent.y, ent.z);
    ent.root.rotation.y = ent.yaw;
    return false;
  }

  private isWallBlocked(x: number, z: number): boolean {
    if (!this.worldBlockQuery) return false;
    const pad = 0.28;
    const samples: Array<[number, number]> = [
      [x - pad, z - pad],
      [x + pad, z - pad],
      [x - pad, z + pad],
      [x + pad, z + pad],
    ];
    for (const [sx, sz] of samples) {
      const bx = Math.floor(sx);
      const bz = Math.floor(sz);
      const w6 = this.worldBlockQuery(bx, 6, bz);
      const w7 = this.worldBlockQuery(bx, 7, bz);
      if (w6 === 'opaque' || w6 === 'glass' || w7 === 'opaque' || w7 === 'glass') {
        return true;
      }
    }
    return false;
  }

  private emitCallSnapshot(force = false): void {
    if (!this.onPoliceCallChange) return;
    if (!this.activeCall) {
      this.onPoliceCallChange({
        status: 'idle',
        reason: '',
        unitNumber: '',
        distance: 0,
        message: 'Central 190 pronta para atendimento.',
      });
      return;
    }
    const now = performance.now();
    if (!force && now - this.activeCall.lastEmit < 350) return;
    this.activeCall.lastEmit = now;
    const car = this.policeCars.find((c) => c.id === this.activeCall!.carId);
    const suspect = this.activeCall.suspectNpcId
      ? this.pedestrians.find((p) => p.id === this.activeCall!.suspectNpcId)
      : undefined;
    const tx = this.activeCall.status === 'transporting' ? -2.2 : this.activeCall.targetX;
    const tz = this.activeCall.status === 'transporting' ? 8.6 : this.activeCall.targetZ;
    const dist = car ? Math.round(Math.hypot(car.x - tx, car.z - tz)) : 0;
    const msgMap: Record<PoliceCallStatus, string> = {
      idle: 'Central 190 pronta para atendimento.',
      en_route: `Viatura ${car?.unitNumber ?? 'PM'} a caminho (${dist}m)!`,
      questioning: 'Policial no local! Explique o que aconteceu.',
      arresting: `Abordando e prendendo ${suspect?.profile.name ?? 'o suspeito'}...`,
      transporting: `Levando ${suspect?.profile.name ?? 'o suspeito'} para a Delegacia (7º BPM)!`,
      jailed: `${suspect?.profile.name ?? 'Suspeito'} foi entregue no Xadrez da Delegacia!`,
    };
    this.onPoliceCallChange({
      status: this.activeCall.status,
      reason: this.activeCall.reason,
      unitNumber: car?.unitNumber ?? '0942',
      distance: dist,
      suspectName: suspect?.profile.name,
      message: msgMap[this.activeCall.status],
    });
  }

  private setCarOccupantsVisible(car: PoliceCarEntity, visible: boolean): void {
    car.driverNode?.setEnabled(visible);
    car.partnerNode?.setEnabled(visible);
  }

  private isSpotBlockedForOfficer(x: number, z: number): boolean {
    if (this.isWallBlocked(x, z)) {
      return true;
    }
    const poles = this.poleQuery?.();
    if (poles && poles.length > 0) {
      for (let i = 0; i < poles.length; i++) {
        const p = poles[i];
        if (Math.hypot(x - p.x, z - p.z) < p.r + 0.65) return true;
      }
    }
    return false;
  }

  private findSafeDismountSpot(
    car: PoliceCarEntity,
    side: -1 | 1,
    fallbackFwd: number
  ): { x: number; z: number } {
    const rightX = Math.cos(car.yaw);
    const rightZ = -Math.sin(car.yaw);
    const fwdX = Math.sin(car.yaw);
    const fwdZ = Math.cos(car.yaw);
    const candidates = [
      { x: car.x + rightX * side * 2.15, z: car.z + rightZ * side * 2.15 },
      { x: car.x - rightX * side * 2.15, z: car.z - rightZ * side * 2.15 },
      { x: car.x + fwdX * fallbackFwd * 2.9, z: car.z + fwdZ * fallbackFwd * 2.9 },
      { x: car.x - fwdX * fallbackFwd * 2.9, z: car.z - fwdZ * fallbackFwd * 2.9 },
    ];
    for (const c of candidates) {
      if (!this.isSpotBlockedForOfficer(c.x, c.z)) return c;
    }
    return candidates[0];
  }

  private dismountOfficersFromCar(
    car: PoliceCarEntity,
    faceX: number,
    faceZ: number,
    reactionType: NpcReactionType
  ): void {
    if (this.dismountedCarId && this.dismountedCarId !== car.id) {
      const prevCar = this.policeCars.find((c) => c.id === this.dismountedCarId);
      if (prevCar) this.setCarOccupantsVisible(prevCar, true);
    }
    this.returningCarId = null;
    this.returnTimer = 0;
    this.dismountedCarId = car.id;
    this.setCarOccupantsVisible(car, false);

    const spotA = this.findSafeDismountSpot(car, -1, 1);
    const spotB = this.findSafeDismountSpot(car, 1, -1);

    this.footOffA.x = spotA.x;
    this.footOffA.z = spotA.z;
    this.footOffA.y = ROAD_SURFACE_Y;
    this.footOffA.yaw = Math.atan2(faceX - spotA.x, faceZ - spotA.z);
    this.footOffA.behavior = 'idle_look';
    this.footOffA.visible = true;
    this.footOffA.root.position.set(spotA.x, ROAD_SURFACE_Y, spotA.z);
    this.footOffA.root.rotation.y = this.footOffA.yaw;
    this.footOffA.root.setEnabled(true);
    this.footOffA.reactionType = reactionType;

    this.footOffB.x = spotB.x;
    this.footOffB.z = spotB.z;
    this.footOffB.y = ROAD_SURFACE_Y;
    this.footOffB.yaw = Math.atan2(faceX - spotB.x, faceZ - spotB.z);
    this.footOffB.behavior = 'idle_look';
    this.footOffB.visible = true;
    this.footOffB.root.position.set(spotB.x, ROAD_SURFACE_Y, spotB.z);
    this.footOffB.root.rotation.y = this.footOffB.yaw;
    this.footOffB.root.setEnabled(true);
    this.footOffB.reactionType = reactionType;
  }

  private hideStopOfficers(): void {
    this.footOffA.visible = false;
    this.footOffA.root.setEnabled(false);
    this.footOffA.reactionType = 'none';
    this.footOffB.visible = false;
    this.footOffB.root.setEnabled(false);
    this.footOffB.reactionType = 'none';
    if (this.dismountedCarId) {
      const prevCar = this.policeCars.find((c) => c.id === this.dismountedCarId);
      if (prevCar) this.setCarOccupantsVisible(prevCar, true);
      this.dismountedCarId = null;
    }
    this.returningCarId = null;
    this.returnTimer = 0;
  }

  private beginOfficersReturn(carId: string): void {
    this.returningCarId = carId;
    this.returnTimer = 5.5;
    this.footOffA.reactionType = 'none';
    this.footOffB.reactionType = 'none';
  }

  private updateAutoStop(dt: number, playerPos: Vector3): void {
    // Autonomous street stops & searches happen most frequently at night/evening (and occasionally day)
    if (!this.activeStop) {
      this.autoStopCooldown -= dt;
      if (this.autoStopCooldown > 0) return;
      const isNightNow = this.isNight || this.currentHour >= 19 || this.currentHour < 6;
      // Most of the time patrols simply cruise calmly ("rondando"); occasional street frisks occur!
      this.autoStopCooldown = isNightNow ? 52 + Math.random() * 28 : 95 + Math.random() * 45;

      // Pick a moving active patrol car reasonably near the player & a nearby visible civilian!
      const candidates = this.policeCars.filter(
        (c) => c.active && !c.parked && Math.hypot(c.x - playerPos.x, c.z - playerPos.z) < 55
      );
      if (candidates.length === 0) return;
      const car = candidates[0];
      const civilian = this.pedestrians.find(
        (p) =>
          p.visible &&
          !p.policeCarId &&
          !p.stationed &&
          p.profile.ageGroup === 'adult' &&
          p.behavior === 'walk' &&
          Math.hypot(p.x - car.x, p.z - car.z) < 11.5
      );
      if (!civilian) return;

      // Deploy 2 armed PM officers cleanly outside the stopped viatura doors!
      civilian.behavior = 'stopped';
      civilian.reactionType = 'hands_up';
      this.dismountOfficersFromCar(car, civilian.x, civilian.z, 'aim');

      this.showBubble(this.footOffA, 'Parado! Mãos pra cima, abordagem!', 4.2);
      this.activeStop = {
        carId: car.id,
        targetNpcId: civilian.id,
        phase: 'approach',
        timer: 3.5,
        stepIdx: 0,
        willDetain: Math.random() < 0.25,
      };
      if (Math.hypot(car.x - playerPos.x, car.z - playerPos.z) < 28) {
        this.onToast?.(`🚔 PM abordando ${civilian.profile.name} na rua!`);
      }
      return;
    }

    const st = this.activeStop;
    const car = this.policeCars.find((c) => c.id === st.carId);
    const target = this.pedestrians.find((p) => p.id === st.targetNpcId);
    if (!car || !target || !target.visible) {
      this.hideStopOfficers();
      this.activeStop = null;
      return;
    }

    // Face target
    target.yaw = lerpAngle(target.yaw, Math.atan2(this.footOffA.x - target.x, this.footOffA.z - target.z), dt * 6);
    this.footOffB.yaw = lerpAngle(this.footOffB.yaw, Math.atan2(target.x - this.footOffB.x, target.z - this.footOffB.z), dt * 5);

    if (st.phase === 'approach') {
      const standX = target.x + Math.sin(target.yaw) * 1.5;
      const standZ = target.z + Math.cos(target.yaw) * 1.5;
      const arrived = this.walkEntityToward(this.footOffA, standX, standZ, 2.2, dt);
      st.timer -= dt;
      if (arrived || st.timer <= 0) {
        st.phase = 'question';
        st.timer = 4.5;
        st.stepIdx = 0;
        this.showBubble(this.footOffA, 'Boa noite. De onde tá vindo essa hora?', 4.0);
        this.showBubble(target, 'Tô voltando pra casa, seu policial!', 4.0);
      }
    } else if (st.phase === 'question') {
      st.timer -= dt;
      if (st.timer <= 0) {
        if (st.stepIdx === 0) {
          st.stepIdx = 1;
          st.timer = 4.2;
          this.showBubble(this.footOffA, 'Tem algo ilícito? Vou revistar.', 3.8);
          this.showBubble(target, 'Nada não, pode olhar tranquilo.', 3.8);
        } else {
          st.phase = 'search';
          st.timer = 4.4;
          this.footOffA.reactionType = 'search';
        }
      }
    } else if (st.phase === 'search') {
      const nearX = target.x + Math.sin(target.yaw) * 0.92;
      const nearZ = target.z + Math.cos(target.yaw) * 0.92;
      this.walkEntityToward(this.footOffA, nearX, nearZ, 1.6, dt);
      this.footOffA.yaw = lerpAngle(this.footOffA.yaw, Math.atan2(target.x - this.footOffA.x, target.z - this.footOffA.z), dt * 6);
      st.timer -= dt;
      if (st.timer <= 0) {
        this.footOffA.reactionType = 'none';
        st.phase = 'release';
        st.timer = 3.2;
        this.showBubble(this.footOffA, 'Certo, liberado. Siga com cuidado.', 3.2);
        target.reactionType = 'none';
        target.behavior = 'walk';
      }
    } else if (st.phase === 'release') {
      const backA = this.walkEntityToward(this.footOffA, car.x, car.z, 2.2, dt);
      st.timer -= dt;
      if (backA || st.timer <= 0) {
        this.hideStopOfficers();
        this.activeStop = null;
      }
    }
  }

  private updateActiveCall(dt: number, playerPos: Vector3): void {
    const call = this.activeCall;
    if (!call) return;
    const car = this.policeCars.find((c) => c.id === call.carId);
    if (!car) {
      this.activeCall = null;
      this.emitCallSnapshot(true);
      return;
    }

    if (call.status === 'en_route') {
      const d = Math.hypot(car.x - call.targetX, car.z - call.targetZ);
      this.emitCallSnapshot(false);
      if (d < 6.0) {
        // Arrived! Hide seated occupants and dismount BOTH armed PM officers cleanly outside the doors!
        call.status = 'questioning';
        call.dialogOpened = false;
        call.phaseTimer = call.suspectNpcId ? 3.2 : 2.6;
        this.dismountOfficersFromCar(car, playerPos.x, playerPos.z, 'none');
        this.footOffA.lastSpokenText =
          call.customText
            ? `Central 190 passou: "${call.customText}". O que aconteceu exatamente?`
            : `Central 190 recebeu sua denúncia (${call.reason}). O que aconteceu e quem você quer acusar?`;
        this.showBubble(this.footOffA, 'Central 190! Já estamos descendo!', 4.2);
        this.onToast?.(`👮 Viatura ${car.unitNumber} chegou! Os policiais desceram do carro.`);
        this.emitCallSnapshot(true);
      }
      return;
    }

    if (call.status === 'questioning') {
      // Walk both officers smoothly over to the player so they visibly approach on foot
      const toPX = this.footOffA.x - playerPos.x;
      const toPZ = this.footOffA.z - playerPos.z;
      const distA = Math.hypot(toPX, toPZ) || 1;
      const standAX = playerPos.x + (toPX / distA) * 2.15;
      const standAZ = playerPos.z + (toPZ / distA) * 2.15;
      if (distA > 2.4) {
        this.walkEntityToward(this.footOffA, standAX, standAZ, 2.8, dt);
      } else {
        this.footOffA.yaw = lerpAngle(
          this.footOffA.yaw,
          Math.atan2(playerPos.x - this.footOffA.x, playerPos.z - this.footOffA.z),
          dt * 6
        );
      }
      const flankX = playerPos.x - (toPZ / distA) * 2.3 + (toPX / distA) * 2.5;
      const flankZ = playerPos.z + (toPX / distA) * 2.3 + (toPZ / distA) * 2.5;
      if (Math.hypot(this.footOffB.x - flankX, this.footOffB.z - flankZ) > 0.7) {
        this.walkEntityToward(this.footOffB, flankX, flankZ, 2.5, dt);
      } else {
        this.footOffB.yaw = lerpAngle(
          this.footOffB.yaw,
          Math.atan2(playerPos.x - this.footOffB.x, playerPos.z - this.footOffB.z),
          dt * 5
        );
      }

      if (call.suspectNpcId) {
        call.phaseTimer -= dt;
        if (call.phaseTimer <= 0) {
          call.status = 'arresting';
          call.phaseTimer = 5.5;
          this.emitCallSnapshot(true);
        }
      } else if (!call.dialogOpened) {
        call.phaseTimer -= dt;
        if (distA <= 3.1 || call.phaseTimer <= 0) {
          call.dialogOpened = true;
          this.showBubble(this.footOffA, 'Central 190! O que houve?', 5.0);
          const snap = this.buildPoliceReportSnapshot();
          if (snap) {
            this.activeDialogNpcId = this.footOffA.id;
            this.onForceDialogOpen?.(snap);
          }
        }
      }
      return;
    }

    if (call.status === 'arresting') {
      const suspect = call.suspectNpcId
        ? this.pedestrians.find((p) => p.id === call.suspectNpcId)
        : undefined;
      if (!suspect) {
        this.beginOfficersReturn(car.id);
        this.activeCall = null;
        this.emitCallSnapshot(true);
        return;
      }
      suspect.behavior = 'arrested';
      suspect.reactionType = 'hands_up';
      suspect.visible = true;
      suspect.root.setEnabled(true);
      this.footOffA.reactionType = 'aim';
      const reached = this.walkEntityToward(this.footOffA, suspect.x + 1.1, suspect.z, 2.9, dt);
      this.walkEntityToward(this.footOffB, suspect.x - 1.2, suspect.z + 1.0, 2.5, dt);
      call.phaseTimer -= dt;
      if (reached) {
        this.showBubble(this.footOffA, 'Mãos na cabeça! Você tá detido!', 3.5);
        this.showBubble(suspect, 'Ei, calma! Eu explico na delegacia!', 3.5);
      }
      if (call.phaseTimer <= 0) {
        // Put suspect inside the viatura & drive straight to Delegacia (7º BPM)!
        suspect.root.setEnabled(false);
        this.hideStopOfficers();
        call.status = 'transporting';
        call.phaseTimer = 45;
        this.onToast?.(`🚓 ${suspect.profile.name} foi preso(a) e está sendo levado(a) para a Delegacia!`);
        this.emitCallSnapshot(true);
      }
      return;
    }

    if (call.status === 'transporting') {
      const d = Math.hypot(car.x - -2.2, car.z - 8.6);
      call.phaseTimer -= dt;
      this.emitCallSnapshot(false);
      if (d < 6.0 || call.phaseTimer <= 0) {
        const suspect = call.suspectNpcId
          ? this.pedestrians.find((p) => p.id === call.suspectNpcId)
          : undefined;
        if (suspect) {
          // Place suspect behind iron bars inside the Delegacia holding cell (Xadrez)!
          suspect.x = 13.0;
          suspect.y = 6.02;
          suspect.z = -9.0;
          suspect.yaw = -Math.PI / 2;
          suspect.behavior = 'jailed';
          suspect.reactionType = 'none';
          suspect.jailTimer = 50;
          suspect.root.position.set(suspect.x, suspect.y, suspect.z);
          suspect.root.rotation.y = suspect.yaw;
          suspect.root.setEnabled(true);
          this.showBubble(suspect, 'Me tira daqui...', 5.0);
          this.onToast?.(`🔒 ${suspect.profile.name} foi recolhido(a) na cela da Delegacia!`);
        }
        call.status = 'jailed';
        call.phaseTimer = 6.0;
        this.emitCallSnapshot(true);
      }
      return;
    }

    if (call.status === 'jailed') {
      call.phaseTimer -= dt;
      if (call.phaseTimer <= 0) {
        this.activeCall = null;
        this.emitCallSnapshot(true);
      }
    }
  }

  private describeColorPt(hex?: string): string {
    if (!hex) return 'escura';
    const c = hex.replace('#', '');
    if (c.length !== 6) return 'escura';
    const r = parseInt(c.slice(0, 2), 16);
    const g = parseInt(c.slice(2, 4), 16);
    const b = parseInt(c.slice(4, 6), 16);
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    if (lum > 210) return 'branca';
    if (lum < 48) return 'preta';
    if (r > g + 55 && r > b + 55) return 'vermelha';
    if (g > r + 40 && g > b + 40) return 'verde';
    if (b > r + 40 && b > g + 35) return 'azul';
    if (r > 180 && g > 150 && b < 110) return 'amarela';
    if (r > 170 && g > 90 && b < 70) return 'laranja';
    if (r > 110 && b > 110 && g < 100) return 'roxa';
    if (r > 100 && g > 65 && b < 60) return 'marrom';
    return 'cinza';
  }

  private buildWantedClothingDescription(): string {
    const st = this.playerStateQuery?.();
    const shirt = this.describeColorPt(st?.shirtHex);
    const pants = this.describeColorPt(st?.pantsHex);
    const hair = this.describeColorPt(st?.hairHex);
    return `camiseta ${shirt}, calça ${pants} e cabelo ${hair}`;
  }

  private isInsideAnyBuildingOrDelegacia(px: number, pz: number): boolean {
    if (px >= 4.2 && px <= 19.0 && pz >= -14.0 && pz <= 13.5) return true;
    // Hospital Municipal Nova Serra
    if (px >= 5.0 && px <= 17.0 && pz >= 22.5 && pz <= 41.5) return true;
    const st = this.playerStateQuery?.();
    if (st?.underRoof) return true;
    return false;
  }

  private emitEncounterSnapshot(force = false): void {
    if (!this.onPlayerEncounterChange) return;
    const now = performance.now();
    const enc = this.playerEncounter;
    if (!force && now - enc.lastEmit < 250) return;
    enc.lastEmit = now;
    const car = enc.carId ? this.policeCars.find((c) => c.id === enc.carId) : undefined;
    this.onPlayerEncounterChange({
      phase: enc.phase,
      unitNumber: car?.unitNumber ?? '0942',
      officerName: this.footOffA.profile.name,
      message: enc.message,
      escapeDistance:
        enc.phase === 'chasing' ? Math.round(enc.escapeHold < 0 ? 0 : this._lastChaseDist) : undefined,
      escapeTimerLeft:
        enc.phase === 'chasing' && enc.escapeHold > 0
          ? Math.max(0, Math.ceil(5 - enc.escapeHold))
          : enc.phase === 'searching'
            ? Math.max(0, Math.ceil(enc.searchTimer))
            : undefined,
      arrestGameMinutes: enc.phase === 'jailed' ? enc.arrestGameMinutes : undefined,
      releaseGameMinutes: enc.phase === 'jailed' ? enc.releaseGameMinutes : undefined,
      remainingGameMinutes:
        enc.phase === 'jailed'
          ? Math.max(0, Math.ceil(enc.releaseGameMinutes - (this.getGameMinutes?.() ?? enc.arrestGameMinutes)))
          : undefined,
      jailTotalGameMinutes: enc.phase === 'jailed' ? enc.jailTotalGameMinutes : undefined,
      escapePenaltyDays: enc.phase === 'jailed' ? enc.escapePenaltyDays : undefined,
      cellmates:
        enc.phase === 'jailed'
          ? ['Marcos', 'Biel', 'Rato', 'Thiago', 'Gordo', 'Nego']
          : undefined,
    });
  }

  private _lastChaseDist = 0;

  private updatePlayerEncounter(dt: number, playerPos: Vector3, playerInVehicle: boolean): void {
    const enc = this.playerEncounter;

    if (enc.phase === 'idle') {
      if (this.activeCall || this.activeStop || this.returningCarId || this.activeDialogNpcId || playerInVehicle) {
        return;
      }
      // NEVER pull over the player inside houses, shops, or the Delegacia!
      if (this.isInsideAnyBuildingOrDelegacia(playerPos.x, playerPos.z)) {
        return;
      }
      this.playerStopCooldown -= dt;
      if (this.playerStopCooldown > 0) return;

      const pState = this.playerStateQuery?.();
      const isNightNow = this.isNight || this.currentHour >= 19 || this.currentHour < 6;
      const suspicious = Boolean(
        pState?.holdingContraband || (isNightNow && pState?.sprinting)
      );

      const candidates = this.policeCars.filter(
        (c) =>
          c.active &&
          !c.parked &&
          Math.hypot(c.x - playerPos.x, c.z - playerPos.z) < (suspicious ? 19.0 : 13.0)
      );
      if (candidates.length === 0) {
        this.playerStopCooldown = 2.5;
        return;
      }

      // Officers mostly patrol calmly — only pull over when suspicious (holding weapon/drug, running at night) or rare routine blitz!
      if (!suspicious && Math.random() > (isNightNow ? 0.22 : 0.08)) {
        this.playerStopCooldown = isNightNow ? 26 + Math.random() * 14 : 45 + Math.random() * 22;
        return;
      }

      candidates.sort(
        (a, b) =>
          Math.hypot(a.x - playerPos.x, a.z - playerPos.z) -
          Math.hypot(b.x - playerPos.x, b.z - playerPos.z)
      );
      const car = candidates[0];
      this.playerStopCooldown = isNightNow ? 36 + Math.random() * 18 : 65 + Math.random() * 25;
      this.dismountOfficersFromCar(car, playerPos.x, playerPos.z, 'aim');
      enc.phase = 'approaching';
      enc.carId = car.id;
      enc.approachTimer = 5.5;
      enc.escapeHold = 0;
      const reasonTxt = pState?.holdingWeapon
        ? 'Indivíduo armado detectado! Parado!'
        : pState?.holdingContraband
          ? 'Atitude suspeita com material ilícito!'
          : 'Abordagem de rotina da PM!';
      enc.message = `Viatura ${car.unitNumber}: ${reasonTxt}`;
      this.showBubble(this.footOffA, pState?.holdingContraband ? 'Ei! Larga isso e mão pra cima!' : 'Ei! Parado aí! Abordagem da PM!', 4.2);
      this.onToast?.(`🚨 Viatura ${car.unitNumber} parou para te abordar!`);
      this.emitEncounterSnapshot(true);
      return;
    }

    const car = enc.carId ? this.policeCars.find((c) => c.id === enc.carId) : undefined;
    if (!car && enc.phase !== 'jailed') {
      this.hideStopOfficers();
      enc.phase = 'idle';
      enc.carId = null;
      this.emitEncounterSnapshot(true);
      return;
    }

    if (enc.phase === 'approaching') {
      const toPX = this.footOffA.x - playerPos.x;
      const toPZ = this.footOffA.z - playerPos.z;
      const distA = Math.hypot(toPX, toPZ) || 1;
      const standAX = playerPos.x + (toPX / distA) * 2.1;
      const standAZ = playerPos.z + (toPZ / distA) * 2.1;
      this.walkEntityToward(this.footOffA, standAX, standAZ, 3.1, dt);
      const flankX = playerPos.x - (toPZ / distA) * 2.2 + (toPX / distA) * 2.3;
      const flankZ = playerPos.z + (toPX / distA) * 2.2 + (toPZ / distA) * 2.3;
      this.walkEntityToward(this.footOffB, flankX, flankZ, 2.8, dt);
      enc.approachTimer -= dt;
      if (distA <= 2.75 || enc.approachTimer <= 0) {
        enc.phase = 'stopped';
        enc.message = 'Abordagem da PM! Mãos na cabeça — escolha como agir.';
        this.showBubble(this.footOffA, 'Mãos pra cima! O que tá fazendo aqui?', 4.5);
        if (typeof document !== 'undefined' && document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        this.emitEncounterSnapshot(true);
      } else {
        this.emitEncounterSnapshot(false);
      }
      return;
    }

    if (enc.phase === 'stopped') {
      this.footOffA.yaw = lerpAngle(
        this.footOffA.yaw,
        Math.atan2(playerPos.x - this.footOffA.x, playerPos.z - this.footOffA.z),
        dt * 6
      );
      this.footOffB.yaw = lerpAngle(
        this.footOffB.yaw,
        Math.atan2(playerPos.x - this.footOffB.x, playerPos.z - this.footOffB.z),
        dt * 6
      );
      // If player walks/runs away during the stop, automatically start a live chase!
      const distPlayer = Math.hypot(playerPos.x - this.footOffA.x, playerPos.z - this.footOffA.z);
      if (distPlayer > 6.2) {
        enc.phase = 'chasing';
        enc.escapeHold = 0;
        enc.message = 'Você fugiu da abordagem! Corra para despistar os policiais!';
        this.showBubble(this.footOffA, 'Ei! Ele tá fugindo! Pega ele!', 4.0);
        this.onToast?.('🏃 Você fugiu da abordagem! A polícia está atrás de você!');
        this.emitEncounterSnapshot(true);
      }
      return;
    }

    if (enc.phase === 'chasing') {
      this.footOffA.reactionType = 'aim';
      this.footOffB.reactionType = 'aim';
      this.walkEntityToward(this.footOffA, playerPos.x, playerPos.z, 4.9, dt);
      this.walkEntityToward(this.footOffB, playerPos.x, playerPos.z, 4.55, dt);

      // Keep chasing officers separated from poles
      const poles = this.poleQuery?.();
      if (poles && poles.length > 0) {
        for (const off of [this.footOffA, this.footOffB]) {
          for (let i = 0; i < poles.length; i++) {
            const p = poles[i];
            const ox = off.x - p.x;
            const oz = off.z - p.z;
            const minDist = 0.36 + p.r;
            const dSq = ox * ox + oz * oz;
            if (dSq < minDist * minDist) {
              const d = Math.sqrt(dSq) || 0.001;
              off.x = p.x + (ox / d) * minDist;
              off.z = p.z + (oz / d) * minDist;
            }
          }
        }
      }

      const dA = Math.hypot(this.footOffA.x - playerPos.x, this.footOffA.z - playerPos.z);
      const dB = Math.hypot(this.footOffB.x - playerPos.x, this.footOffB.z - playerPos.z);
      const minDist = Math.min(dA, dB);
      this._lastChaseDist = minDist;

      if (minDist < 2.15) {
        this.arrestPlayer();
        return;
      }

      const hiddenInside = this.isInsideAnyBuildingOrDelegacia(playerPos.x, playerPos.z);

      if (minDist >= 26 || (hiddenInside && minDist >= 10.5)) {
        // Enter house-to-house street search phase instead of omnisciently tracking player through walls!
        enc.phase = 'searching';
        enc.searchTimer = 18;
        enc.searchIdx = 0;
        enc.searchPoints = [
          { x: this.footOffA.x + (playerPos.x - this.footOffA.x) * 0.45, z: this.footOffA.z + (playerPos.z - this.footOffA.z) * 0.45 },
          { x: playerPos.x + 8.5, z: playerPos.z - 5.5 },
          { x: playerPos.x - 8.5, z: playerPos.z + 5.5 },
        ];
        enc.message = 'Os policiais perderam você de vista e estão procurando pelas casas próximas!';
        this.showBubble(this.footOffA, 'Cadê ele?! Olha nas casas próximas!', 4.2);
        this.onToast?.('🔍 A polícia perdeu você de vista e está fazendo buscas nas casas!');
        this.emitEncounterSnapshot(true);
        return;
      }

      enc.escapeHold = Math.max(0, enc.escapeHold - dt * 0.6);
      enc.message = `Fuga ativa! A polícia está a ${Math.round(minDist)}m!`;
      this.emitEncounterSnapshot(false);
      return;
    }

    if (enc.phase === 'searching') {
      enc.searchTimer -= dt;
      const hiddenInside = this.isInsideAnyBuildingOrDelegacia(playerPos.x, playerPos.z);
      const pt = enc.searchPoints[enc.searchIdx] ?? { x: this.footOffA.x, z: this.footOffA.z };
      const reached = this.walkEntityToward(this.footOffA, pt.x, pt.z, 2.5, dt);
      this.walkEntityToward(this.footOffB, pt.x + 1.8, pt.z - 1.2, 2.35, dt);
      if (reached && enc.searchIdx < enc.searchPoints.length - 1) {
        enc.searchIdx += 1;
        this.showBubble(this.footOffA, 'Nada nessa porta... olha ali na esquina!', 3.8);
      }

      const dA = Math.hypot(this.footOffA.x - playerPos.x, this.footOffA.z - playerPos.z);
      const dB = Math.hypot(this.footOffB.x - playerPos.x, this.footOffB.z - playerPos.z);
      const minDist = Math.min(dA, dB);

      const knows = enc.searchKnowsSuspect !== false;
      const pSt = this.playerStateQuery?.();
      const caughtRedHanded = !knows && Boolean(pSt?.holdingWeapon) && minDist < 6.8;

      if (!hiddenInside && ((knows && minDist < 8.5) || caughtRedHanded)) {
        enc.phase = 'chasing';
        enc.searchKnowsSuspect = true;
        enc.message = caughtRedHanded
          ? 'Os policiais viram você armado na cena do crime! Corra!'
          : 'Os policiais te avistaram de novo! Corra!';
        this.showBubble(this.footOffA, caughtRedHanded ? 'Mão na cabeça! Solta essa arma!' : 'Ali tá ele! Pega!', 3.8);
        this.onToast?.(caughtRedHanded ? '🚨 Você foi flagrado armado pela ronda!' : '🚨 A polícia te encontrou!');
        this.emitEncounterSnapshot(true);
        return;
      }

      if (enc.searchTimer <= 0) {
        const carId = enc.carId;
        const shouldBroadcastWanted = knows;
        const clothes = shouldBroadcastWanted ? this.buildWantedClothingDescription() : '';
        enc.phase = 'idle';
        enc.carId = null;
        enc.message = '';
        enc.searchKnowsSuspect = true;
        this.playerStopCooldown = 55;
        if (carId) this.beginOfficersReturn(carId);
        else this.hideStopOfficers();
        if (shouldBroadcastWanted && clothes) {
          this.onTriggerWantedBroadcast?.(clothes, this.getStreetNameAt(playerPos.x, playerPos.z));
          this.onToast?.('🏃 Os policiais desistiram da busca — seu caso foi para a TV!');
        } else {
          this.onToast?.('🕵️ A ronda não encontrou o suspeito e encerrou as buscas no local.');
        }
        this.emitEncounterSnapshot(true);
        return;
      }

      enc.message = knows
        ? `Polícia procurando nas casas próximas (${Math.ceil(enc.searchTimer)}s)... Fique escondido!`
        : `Polícia fazendo ronda no local sem pistas do suspeito (${Math.ceil(enc.searchTimer)}s).`;
      this.emitEncounterSnapshot(false);
      return;
    }

    if (enc.phase === 'arrested_ride' && car) {
      enc.rideTimer -= dt;
      const d = Math.hypot(car.x - -2.2, car.z - 8.6);
      enc.message = `Preso na viatura ${car.unitNumber} a caminho da Delegacia (${Math.round(d)}m)...`;
      this.emitEncounterSnapshot(false);
      if (d < 6.2 || enc.rideTimer <= 0) {
        // Arrive at Delegacia -> lock player inside expanded Xadrez (Cela 1) for EXACTLY 1 full in-game day (1440 min)!
        const nowMins = this.getGameMinutes?.() ?? 0;
        this.onTeleportPlayer?.(15.2, 6.1, -9.0, -Math.PI / 2);
        enc.phase = 'jailed';
        enc.arrestGameMinutes = nowMins;
        enc.releaseGameMinutes = nowMins + 1440;
        enc.jailTotalGameMinutes = 1440;
        enc.escapePenaltyDays = 0;
        enc.message = 'Você está preso por 1 dia no jogo com 6 detentos na Delegacia.';
        const marcos = this.pedestrians.find((p) => p.id === 'inmate_marcos');
        const biel = this.pedestrians.find((p) => p.id === 'inmate_biel');
        if (marcos) this.showBubble(marcos, 'Bem-vindo à Cela 1! São 24h exatas aqui.', 5.0);
        if (biel) this.showBubble(biel, 'Não quebra a grade senão dão +1 dia!', 5.0);
        this.onToast?.('🔒 Você foi preso por 1 dia exato na Delegacia ampliada (3 celas e 6 detentos)!');
        this.emitEncounterSnapshot(true);
      }
      return;
    }

    if (enc.phase === 'jailed') {
      const curMins = this.getGameMinutes?.() ?? enc.arrestGameMinutes;
      if (curMins >= enc.releaseGameMinutes) {
        this.releasePlayerFromJail(false);
        return;
      }
      this.emitEncounterSnapshot(false);
    }
  }

  private arrestPlayer(): void {
    const enc = this.playerEncounter;
    const car = enc.carId ? this.policeCars.find((c) => c.id === enc.carId) : this.policeCars.find((c) => !c.parked);
    if (car) {
      car.active = true;
      car.root.setEnabled(true);
      car.groundGlowMesh.setEnabled(true);
      enc.carId = car.id;
    }
    this.hideStopOfficers();
    enc.phase = 'arrested_ride';
    enc.rideTimer = 28;
    enc.escapeHold = 0;
    enc.message = `Você foi preso! A viatura ${car?.unitNumber ?? 'PM'} está te levando para a Delegacia.`;
    this.onToast?.('🔒 Você foi preso e colocado na viatura rumo à Delegacia!');
    this.emitEncounterSnapshot(true);
  }

  private releasePlayerFromJail(advanceToExactRelease = false): void {
    const enc = this.playerEncounter;
    const targetRelease = enc.releaseGameMinutes;
    this.onTeleportPlayer?.(3.8, 6.12, -2.5, -Math.PI / 2);
    enc.phase = 'idle';
    enc.carId = null;
    enc.arrestGameMinutes = 0;
    enc.releaseGameMinutes = 0;
    enc.message = '';
    this.playerStopCooldown = 48;
    if (advanceToExactRelease && targetRelease > 0) {
      if (this.onSetGameMinutes) {
        this.onSetGameMinutes(targetRelease);
      } else {
        this.onAdvanceGameDay?.();
      }
    }
    this.onToast?.('🌅 Exatamente 1 dia se passou! Você cumpriu a pena e foi liberado da Delegacia.');
    this.emitEncounterSnapshot(true);
  }

  public respondToPlayerStop(action: 'cooperate' | 'argue' | 'resist' | 'flee' | 'surrender'): void {
    const enc = this.playerEncounter;
    if (action === 'surrender' && enc.phase === 'chasing') {
      this.arrestPlayer();
      return;
    }
    if (enc.phase !== 'stopped') return;
    const carId = enc.carId;
    if (action === 'cooperate') {
      this.footOffA.reactionType = 'search';
      this.showBubble(this.footOffA, 'Tudo certo, pode seguir. Boa noite!', 4.2);
      this.onToast?.('👮 Você cooperou com a abordagem e foi liberado.');
      enc.phase = 'idle';
      enc.carId = null;
      enc.message = '';
      this.playerStopCooldown = 42;
      if (carId) this.beginOfficersReturn(carId);
      else this.hideStopOfficers();
      this.emitEncounterSnapshot(true);
      return;
    }
    if (action === 'argue') {
      if (Math.random() < 0.5) {
        this.showBubble(this.footOffA, 'Mais respeito da próxima vez. Liberado.', 4.0);
        this.onToast?.('👮 O policial deu uma bronca e te liberou.');
        enc.phase = 'idle';
        enc.carId = null;
        enc.message = '';
        this.playerStopCooldown = 32;
        if (carId) this.beginOfficersReturn(carId);
        else this.hideStopOfficers();
        this.emitEncounterSnapshot(true);
      } else {
        enc.phase = 'chasing';
        enc.escapeHold = 0;
        enc.message = 'Desacato! A polícia vai te prender — corra ou se entregue!';
        this.showBubble(this.footOffA, 'Desacato! Você tá preso, cidadão!', 4.2);
        this.onToast?.('🚨 Desacato! Os policiais partiram para cima!');
        this.emitEncounterSnapshot(true);
      }
      return;
    }
    if (action === 'resist' || action === 'flee') {
      enc.phase = 'chasing';
      enc.escapeHold = 0;
      enc.message =
        action === 'resist'
          ? 'Você reagiu à abordagem! Fuja ou será preso!'
          : 'Fuga em andamento! Despiste os policiais!';
      this.showBubble(
        this.footOffA,
        action === 'resist' ? 'Resistiu à abordagem! Pega ele!' : 'Ele tá correndo! Pega ele!',
        4.2
      );
      this.onToast?.(
        action === 'resist'
          ? '🚨 Você reagiu! Fuja antes que te prendam!'
          : '🏃 Você saiu correndo! Despiste a polícia!'
      );
      this.emitEncounterSnapshot(true);
    }
  }

  public serveJailEarly(): void {
    if (this.playerEncounter.phase !== 'jailed') return;
    this.releasePlayerFromJail(true);
  }

  public isPlayerJailed(): boolean {
    return this.playerEncounter.phase === 'jailed';
  }

  public isInsideDelegaciaCellZone(x: number, z: number): boolean {
    return x >= 12.2 && x <= 18.8 && z >= -13.5 && z <= 12.5;
  }

  public penalizeEscapeAttempt(): void {
    const enc = this.playerEncounter;
    if (enc.phase !== 'jailed') return;
    enc.releaseGameMinutes += 1440;
    enc.jailTotalGameMinutes += 1440;
    enc.escapePenaltyDays += 1;
    enc.message = `Tentativa de fuga! +1 dia adicionado à sua pena (+${enc.escapePenaltyDays}d extra).`;
    const marcos = this.pedestrians.find((p) => p.id === 'inmate_marcos');
    const guard = this.pedestrians.find((p) => p.id === 'dp_recep');
    if (marcos) this.showBubble(marcos, 'Eu avisei pra não quebrar a grade!!', 4.5);
    if (guard) this.showBubble(guard, 'Tentativa de fuga! Mais 1 dia de cadeia!', 5.0);
    this.onToast?.('🚨 TENTATIVA DE FUGA! Quebrar a grade da cela aumentou sua pena em +1 dia!');
    this.emitEncounterSnapshot(true);
  }

  public getPoliceCarRidePose(): { eyePos: Vector3; targetPos: Vector3 } | null {
    if (this.playerEncounter.phase !== 'arrested_ride' || !this.playerEncounter.carId) {
      return null;
    }
    const car = this.policeCars.find((c) => c.id === this.playerEncounter.carId);
    if (!car) return null;
    const fwdX = Math.sin(car.yaw);
    const fwdZ = Math.cos(car.yaw);
    const seatY = car.y + (car.model === 'pickup' ? 1.48 : 1.28);
    const eyePos = new Vector3(car.x - fwdX * 0.42, seatY, car.z - fwdZ * 0.42);
    const targetPos = new Vector3(car.x + fwdX * 14, seatY - 0.14, car.z + fwdZ * 14);
    return { eyePos, targetPos };
  }

  public getNearbyCitizens(px: number, pz: number, maxDist = 45): NearbyCitizenOption[] {
    return this.pedestrians
      .filter((p) => p.visible && !p.policeCarId && !p.stationed && p.behavior !== 'jailed')
      .map((p) => ({
        id: p.id,
        name: p.profile.name,
        dist: Math.round(Math.hypot(p.x - px, p.z - pz)),
        personalityLabel: p.profile.personalityLabel,
        faceUrl: p.profile.faceUrl,
      }))
      .filter((c) => c.dist <= maxDist)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 8);
  }

  public dispatchPolice190(opts: {
    playerX: number;
    playerZ: number;
    reason: string;
    customText: string;
    suspectNpcId?: string | null;
  }): PoliceCallSnapshot {
    // Abort any minor street stop so the nearest viatura responds immediately to 190!
    if (this.activeStop) {
      const target = this.pedestrians.find((p) => p.id === this.activeStop!.targetNpcId);
      if (target && target.behavior === 'stopped') {
        target.behavior = 'walk';
        target.reactionType = 'none';
      }
      this.hideStopOfficers();
      this.activeStop = null;
    }

    const movingCars = this.policeCars.filter((c) => !c.parked);
    movingCars.sort(
      (a, b) =>
        Math.hypot(a.x - opts.playerX, a.z - opts.playerZ) -
        Math.hypot(b.x - opts.playerX, b.z - opts.playerZ)
    );
    const chosen = movingCars[0] ?? this.policeCars[0];
    chosen.active = true;
    chosen.root.setEnabled(true);
    chosen.groundGlowMesh.setEnabled(true);

    this.activeCall = {
      status: 'en_route',
      carId: chosen.id,
      reason: opts.reason || 'Denúncia 190',
      customText: opts.customText.trim(),
      suspectNpcId: opts.suspectNpcId ?? null,
      targetX: opts.playerX,
      targetZ: opts.playerZ,
      phaseTimer: 0,
      lastEmit: 0,
    };

    const dist = Math.round(Math.hypot(chosen.x - opts.playerX, chosen.z - opts.playerZ));
    this.onToast?.(`🚨 Central 190: Viatura ${chosen.unitNumber} despachada (${dist}m)!`);
    const snap: PoliceCallSnapshot = {
      status: 'en_route',
      reason: this.activeCall.reason,
      unitNumber: chosen.unitNumber,
      distance: dist,
      suspectName: opts.suspectNpcId
        ? this.pedestrians.find((p) => p.id === opts.suspectNpcId)?.profile.name
        : undefined,
      message: `Viatura ${chosen.unitNumber} a caminho (${dist}m)!`,
    };
    this.onPoliceCallChange?.(snap);
    return snap;
  }

  public getPoliceCallSnapshot(): PoliceCallSnapshot {
    if (!this.activeCall) {
      return { status: 'idle', reason: '', unitNumber: '', distance: 0, message: 'Central 190 pronta.' };
    }
    const car = this.policeCars.find((c) => c.id === this.activeCall!.carId);
    const suspect = this.activeCall.suspectNpcId
      ? this.pedestrians.find((p) => p.id === this.activeCall!.suspectNpcId)
      : undefined;
    const dist = car ? Math.round(Math.hypot(car.x - this.activeCall.targetX, car.z - this.activeCall.targetZ)) : 0;
    return {
      status: this.activeCall.status,
      reason: this.activeCall.reason,
      unitNumber: car?.unitNumber ?? '0942',
      distance: dist,
      suspectName: suspect?.profile.name,
      message: this.activeCall.reason,
    };
  }

  private buildPoliceReportSnapshot(): NpcDialogSnapshot | null {
    if (!this.activeCall) return null;
    const nearbySuspects = this.getNearbyCitizens(this.footOffA.x, this.footOffA.z, 40).map((c) => ({
      id: c.id,
      name: c.name,
      dist: c.dist,
      personalityLabel: c.personalityLabel,
    }));
    return {
      npcId: this.footOffA.id,
      profile: { ...this.footOffA.profile },
      spokenText: this.footOffA.lastSpokenText,
      actionOptions: getNpcActions(this.footOffA.profile),
      replyOptions: [
        {
          id: 'rep_resolved',
          label: 'Era só alarme falso, obrigado!',
          tone: 'friendly',
          npcAnswer: 'Tranquilo, cidadão. Seguimos na ronda. Boa noite!',
          moodDelta: 5,
          reaction: 'none',
        },
        {
          id: 'rep_patrol',
          label: 'Vi alguém suspeito correndo ali.',
          tone: 'neutral',
          npcAnswer: 'Entendido! Vamos intensificar a ronda nesse quarteirão. Se reconhecer quem foi, acuse aqui embaixo.',
          moodDelta: 2,
          reaction: 'think',
        },
      ],
      lastReaction: 'none',
      isPoliceReportDialog: true,
      nearbySuspects,
    };
  }

  public submitPoliceReportExplanation(text: string): NpcDialogSnapshot | null {
    if (!this.activeCall) return null;
    const clean = text.trim();
    if (!clean) return this.buildPoliceReportSnapshot();
    this.activeCall.customText = clean;
    this.footOffA.lastSpokenText = `Anotado no boletim: "${clean}". Se quiser que a gente prenda alguém próximo, escolha o nome abaixo!`;
    this.showBubble(this.footOffA, 'Anotado no boletim 190!', 3.8);
    return this.buildPoliceReportSnapshot();
  }

  public accuseNpcToPolice(suspectNpcId: string): NpcDialogSnapshot | null {
    if (!this.activeCall) return null;
    const suspect = this.pedestrians.find((p) => p.id === suspectNpcId);
    if (!suspect) return this.buildPoliceReportSnapshot();
    this.activeCall.suspectNpcId = suspectNpcId;
    this.activeCall.status = 'arresting';
    this.activeCall.phaseTimer = 5.5;
    this.footOffA.lastSpokenText = `Entendido! Vamos abordar e prender ${suspect.profile.name} agora mesmo!`;
    this.showBubble(this.footOffA, `Abordando ${suspect.profile.name}!`, 4.0);
    this.emitCallSnapshot(true);
    return this.buildPoliceReportSnapshot();
  }

  public findNearestInteractable(
    px: number,
    py: number,
    pz: number,
    maxDist = 4.2
  ): NearbyNpcInfo | null {
    let best: NearbyNpcInfo | null = null;
    let bestDist = maxDist;

    for (const ent of this.pedestrians) {
      if (ent.policeCarId) {
        const car = this.policeCars.find((c) => c.id === ent.policeCarId);
        if (!car || !car.active) continue;
        const d = Math.hypot(car.x - px, car.z - pz);
        if (d < Math.max(bestDist, 4.6) && Math.abs(car.y - py) < 4.0) {
          if (d < bestDist + 0.5 && (!best || d < best.dist)) {
            bestDist = d;
            best = {
              id: ent.id,
              name: ent.profile.name,
              ageGroup: ent.profile.ageGroup,
              personalityLabel: ent.profile.personalityLabel,
              badgeColor: ent.profile.badgeColor,
              isPoliceCar: true,
              dist: d,
            };
          }
        }
        continue;
      }

      if (!ent.visible || ent.dead) continue;
      const d = Math.hypot(ent.x - px, ent.z - pz);
      if (d < bestDist && Math.abs(ent.y - py) < 3.0) {
        bestDist = d;
        best = {
          id: ent.id,
          name: ent.profile.name,
          ageGroup: ent.profile.ageGroup,
          personalityLabel: ent.profile.personalityLabel,
          badgeColor: ent.profile.badgeColor,
          isPoliceCar: false,
          dist: d,
        };
      }
    }

    return best;
  }

  public getStreetNameAt(x: number, z: number): string {
    if (x >= 4 && x <= 20 && z >= -15 && z <= 14) return 'Delegacia do 7º BPM';
    if (x >= 0 && x <= 18 && z >= 22 && z <= 42) return 'Hospital Municipal';
    if (Math.abs(x - 38) < 16) return 'Av. Horizonte Central';
    if (Math.abs(x + 6) < 14) return 'Rua das Acácias';
    if (Math.abs(z + 47) < 14) return 'Av. do Sol Poente';
    if (Math.abs(z - 47) < 14) return 'Rua das Bromélias';
    return 'Região Central';
  }

  public checkWitnesses(
    eventX: number,
    eventZ: number,
    excludeNpcId?: string,
    incidentId?: string
  ): {
    witnessed: boolean;
    witnessCount: number;
    policeSaw: boolean;
    clothesDesc?: string;
    witnessList: RealWitnessRecord[];
  } {
    let witnessCount = 0;
    let policeSaw = false;
    const witnessList: RealWitnessRecord[] = [];
    const playerInside = this.isInsideAnyBuildingOrDelegacia(eventX, eventZ);
    const streetName = this.getStreetNameAt(eventX, eventZ);

    for (const ent of this.pedestrians) {
      if (ent.id === excludeNpcId || !ent.visible || ent.dead || ent.wounded || ent.policeCarId || ent.behavior === 'jailed') {
        continue;
      }
      const d = Math.hypot(ent.x - eventX, ent.z - eventZ);
      const isPolice = ent.profile.ageGroup === 'police';
      const maxSight = isPolice ? 34 : 26;
      if (d > maxSight) continue;

      const npcInside = this.isInsideAnyBuildingOrDelegacia(ent.x, ent.z);
      if (playerInside !== npcInside && d > 9) continue;

      // Wall occlusion check along line of sight
      let blocked = false;
      if (this.worldBlockQuery && d > 2.5) {
        for (const t of [0.28, 0.52, 0.76]) {
          const sx = eventX + (ent.x - eventX) * t;
          const sz = eventZ + (ent.z - eventZ) * t;
          const blk = this.worldBlockQuery(Math.floor(sx), 7, Math.floor(sz));
          if (blk === 'opaque') {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) continue;

      witnessCount += 1;
      const statementOptions = isPolice
        ? [
            `A guarnição visualizou a ação aqui na ${streetName} e acionou o reforço pelo rádio.`,
            `Eu estava na ronda da ${streetName} e confirmei os disparos com características do suspeito.`,
          ]
        : [
            `Eu tava bem aqui na ${streetName}, ouvi o estrondo e vi tudo! Que barbaridade, não dá mais pra sair de casa!`,
            `Meu Deus, eu passei na ${streetName} na hora! Foi um desespero, espero que a polícia pegue esse vagabundo logo!`,
            `Tava a poucos metros dali na ${streetName}. Corri pra me esconder atrás da parede, todo mundo entrou em pânico!`,
          ];
      const statement = statementOptions[Math.floor(Math.random() * statementOptions.length)];

      if (witnessList.length < 5) {
        witnessList.push({
          npcId: ent.id,
          name: ent.profile.name,
          gender: ent.profile.skinSpec.gender === 'f' ? 'f' : 'm',
          ageGroup: ent.profile.ageGroup,
          x: ent.x,
          z: ent.z,
          sawSuspect: true,
          statement,
        });
      }

      if (incidentId) {
        worldSim.addNpcMemory(ent.id, {
          incidentId,
          kind: 'tiroteio',
          streetName,
          role: 'witness',
          atSec: worldSim.getTimeSec(),
          sawShooter: true,
        });
      }

      if (isPolice) policeSaw = true;
      else if (ent.id !== 'pm_stop_off_a' && ent.id !== 'pm_stop_off_b' && !ent.stationed) {
        ent.behavior = 'flee';
        ent.behaviorTimer = 9 + Math.random() * 5;
        this.showBubble(ent, 'SOCORRO! CHAMA A POLÍCIA!', 4.2);
      }
    }

    const witnessed = witnessCount > 0;
    return {
      witnessed,
      witnessCount,
      policeSaw,
      clothesDesc: witnessed ? this.buildWantedClothingDescription() : undefined,
      witnessList,
    };
  }

  public panicNearbyNpcs(x: number, z: number, radius = 24, incidentId?: string): void {
    const streetName = this.getStreetNameAt(x, z);
    for (const ent of this.pedestrians) {
      if (!ent.visible || ent.dead || ent.wounded || ent.policeCarId || ent.behavior === 'jailed' || ent.stationed) continue;
      if (ent.id === 'pm_stop_off_a' || ent.id === 'pm_stop_off_b') continue;
      if (ent.profile.ageGroup === 'police') continue;
      const d = Math.hypot(ent.x - x, ent.z - z);
      if (d > radius) continue;

      if (incidentId) {
        worldSim.addNpcMemory(ent.id, {
          incidentId,
          kind: 'disparos',
          streetName,
          role: 'heard',
          atSec: worldSim.getTimeSec(),
        });
      }

      // Personality-based realistic reaction: seek cover, observe from afar, warn, or flee!
      const p = ent.profile.personality;
      if ((p === 'timido' || p === 'sabio') && d > 5.5) {
        const awayX = (ent.x - x) / (d || 1);
        const awayZ = (ent.z - z) / (d || 1);
        ent.behavior = 'cover';
        ent.coverX = Math.max(-90, Math.min(90, ent.x + awayX * 5.2 + (Math.random() - 0.5) * 3));
        ent.coverZ = Math.max(-90, Math.min(90, ent.z + awayZ * 5.2 + (Math.random() - 0.5) * 3));
        ent.behaviorTimer = 9 + Math.random() * 5;
        if (Math.random() < 0.4) this.showBubble(ent, 'Abaixa! Protege atrás do muro!', 3.6);
      } else if ((p === 'curioso' || p === 'brincalhao') && d > 11.5) {
        ent.behavior = 'observe';
        ent.observeX = x;
        ent.observeZ = z;
        ent.behaviorTimer = 10 + Math.random() * 6;
        if (Math.random() < 0.45) this.showBubble(ent, 'O que tá acontecendo ali?!', 3.8);
      } else {
        ent.behavior = 'flee';
        ent.behaviorTimer = 8 + Math.random() * 5;
        if (Math.random() < 0.48) {
          const cries = ['TIRO! CORRE!', 'MEU DEUS, TIRO!', 'SOCORRO!', 'VAMO SAIR DAQUI!'];
          this.showBubble(ent, cries[Math.floor(Math.random() * cries.length)], 3.6);
        }
      }
    }
  }

  public hitscanShootNpc(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    damage: number
  ): {
    hit: boolean;
    headshot?: boolean;
    hitZone?: 'head' | 'torso' | 'legs';
    wounded?: boolean;
    killed?: boolean;
    finishedOff?: boolean;
    npcId?: string;
    name?: string;
    gender?: 'm' | 'f';
    isPolice?: boolean;
    x?: number;
    y?: number;
    z?: number;
    dist?: number;
  } {
    let bestT = maxDist;
    let bestEnt: PedestrianEntity | null = null;
    let bestHead = false;
    let bestZone: 'head' | 'torso' | 'legs' = 'torso';

    const invLen = 1 / Math.max(0.0001, Math.hypot(dx, dy, dz));
    const ndx = dx * invLen;
    const ndy = dy * invLen;
    const ndz = dz * invLen;

    for (const ent of this.pedestrians) {
      // Allow hitting ALL visible characters including stationed police, delegado & active foot officers!
      if (!ent.visible || ent.dead || ent.policeCarId) continue;

      const cx = ent.x;
      const cz = ent.z;
      const toX = cx - ox;
      const toZ = cz - oz;
      const horizLenSq = ndx * ndx + ndz * ndz;
      if (horizLenSq < 0.0001) continue;

      const t = (toX * ndx + toZ * ndz) / horizLenSq;
      if (t <= 0.35 || t >= bestT) continue;

      const px = ox + ndx * t;
      const py = oy + ndy * t;
      const pz = oz + ndz * t;
      const rDist = Math.hypot(px - cx, pz - cz);
      const crouchScale = ent.behavior === 'cover' ? 0.78 : 1.0;
      const h = ent.wounded ? 0.65 : 1.88 * ent.heightScale * crouchScale;

      if (rDist <= (ent.wounded ? 0.76 : 0.48) && py >= ent.y - 0.15 && py <= ent.y + h + 0.18) {
        bestT = t;
        bestEnt = ent;
        if (!ent.wounded && py >= ent.y + h * 0.73) {
          bestHead = true;
          bestZone = 'head';
        } else if (!ent.wounded && py <= ent.y + h * 0.36) {
          bestHead = false;
          bestZone = 'legs';
        } else {
          bestHead = false;
          bestZone = 'torso';
        }
      }
    }

    if (!bestEnt) return { hit: false };

    const wasWounded = Boolean(bestEnt.wounded);
    const mult = bestZone === 'head' ? 2.4 : bestZone === 'legs' ? 0.72 : 1.0;
    const dealt = damage * mult;
    bestEnt.hp = (bestEnt.hp ?? 100) - dealt;
    bestEnt.handsUpTimer = 0;

    // Physical impact recoil / limp (no robotic freezing!)
    bestEnt.staggerTimer = 0.28;
    bestEnt.staggerDirX = ndx;
    bestEnt.staggerDirZ = ndz;
    if (bestZone === 'legs' && !bestEnt.dead) {
      bestEnt.limpTimer = 14;
    }

    let killed = false;
    let wounded = false;
    let finishedOff = false;

    const ensureBloodPool = (ent: PedestrianEntity) => {
      if (ent.bloodMesh) return;
      const bMat = new StandardMaterial(`npc_blood_${ent.id}`, this.scene);
      bMat.diffuseColor = new Color3(0.42, 0.03, 0.03);
      bMat.specularColor = new Color3(0.25, 0.06, 0.06);
      bMat.zOffset = -3;
      const disc = MeshBuilder.CreateDisc(`npc_blood_disc_${ent.id}`, { radius: 1.05, tessellation: 14 }, this.scene);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(ent.x, ent.y + 0.02, ent.z);
      disc.material = bMat;
      disc.isPickable = false;
      disc.parent = this.root;
      ent.bloodMesh = disc;
    };

    if (wasWounded) {
      killed = true;
      finishedOff = true;
      bestEnt.wounded = false;
      bestEnt.dead = true;
      bestEnt.corpseTimer = 140;
      bestEnt.behavior = 'idle_look';
      bestEnt.bubbleShown = false;
      bestEnt.bubbleMesh.setEnabled(false);
      bestEnt.root.rotation.x = Math.PI / 2;
      bestEnt.root.position.set(bestEnt.x, bestEnt.y + 0.16, bestEnt.z);
      ensureBloodPool(bestEnt);
      this.recentCrimeMemoryTimer = 160;
    } else if (bestEnt.hp <= 0) {
      if (!bestHead && bestEnt.hp > -45 && bestEnt.profile.ageGroup !== 'police') {
        wounded = true;
        bestEnt.wounded = true;
        bestEnt.bleedTimer = 46;
        bestEnt.hp = 35;
        bestEnt.behavior = 'idle_look';
        bestEnt.root.rotation.x = Math.PI / 2;
        bestEnt.root.position.set(bestEnt.x, bestEnt.y + 0.16, bestEnt.z);
        ensureBloodPool(bestEnt);
        this.showBubble(bestEnt, 'Argh... chama a ambulância... ainda tô respirando!', 4.2);
        this.recentCrimeMemoryTimer = 140;
      } else {
        killed = true;
        bestEnt.dead = true;
        bestEnt.corpseTimer = 140;
        bestEnt.behavior = 'idle_look';
        bestEnt.bubbleShown = false;
        bestEnt.bubbleMesh.setEnabled(false);
        bestEnt.root.rotation.x = Math.PI / 2;
        bestEnt.root.position.set(bestEnt.x, bestEnt.y + 0.16, bestEnt.z);
        ensureBloodPool(bestEnt);
        this.recentCrimeMemoryTimer = 160;
      }
    } else if (bestEnt.profile.ageGroup !== 'police') {
      bestEnt.behavior = 'flee';
      bestEnt.behaviorTimer = 12;
      this.showBubble(bestEnt, bestZone === 'legs' ? 'AI, MINHA PERNA! ME AJUDA!' : 'AI! LEVEI UM TIRO, SOCORRO!', 4.2);
    } else {
      const radio = worldSim.pushRadio('PM', 'QRR', `Agente ${bestEnt.profile.name} alvejado! Reforço total!`, `off_hit_${bestEnt.id}`);
      if (radio) this.onToast?.(`📻 Rádio PM [${radio.code}]: ${radio.message}`);
      this.showBubble(bestEnt, 'POLÍCIA ALVEJADA! REFORÇO!', 4.0);
    }

    return {
      hit: true,
      headshot: bestHead,
      hitZone: bestZone,
      wounded,
      killed,
      finishedOff,
      npcId: bestEnt.id,
      name: bestEnt.profile.name,
      gender: bestEnt.profile.skinSpec.gender === 'f' ? 'f' : 'm',
      isPolice: bestEnt.profile.ageGroup === 'police',
      x: bestEnt.x,
      y: bestEnt.y,
      z: bestEnt.z,
      dist: bestT,
    };
  }

  public findAimedRobberyTarget(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist = 8.5
  ): { id: string; name: string; dist: number } | null {
    const invLen = 1 / Math.max(0.0001, Math.hypot(dx, dy, dz));
    const ndx = dx * invLen;
    const ndy = dy * invLen;
    const ndz = dz * invLen;
    let best: { id: string; name: string; dist: number } | null = null;
    let bestEnt: PedestrianEntity | null = null;
    let bestDist = maxDist;

    for (const ent of this.pedestrians) {
      if (
        !ent.visible ||
        ent.dead ||
        ent.policeCarId ||
        ent.behavior === 'jailed' ||
        ent.profile.ageGroup === 'police' ||
        (ent.robbedCooldown && ent.robbedCooldown > 0)
      ) {
        continue;
      }
      const toX = ent.x - ox;
      const toZ = ent.z - oz;
      const horizLenSq = ndx * ndx + ndz * ndz;
      if (horizLenSq < 0.0001) continue;
      const t = (toX * ndx + toZ * ndz) / horizLenSq;
      if (t <= 0.5 || t >= bestDist) continue;
      const px = ox + ndx * t;
      const py = oy + ndy * t;
      const pz = oz + ndz * t;
      if (Math.hypot(px - ent.x, pz - ent.z) <= 0.72 && py >= ent.y - 0.2 && py <= ent.y + 2.2) {
        bestDist = t;
        bestEnt = ent;
        best = { id: ent.id, name: ent.profile.name, dist: t };
      }
    }

    if (bestEnt) {
      bestEnt.handsUpTimer = 0.75;
      if (bestEnt.bubbleTimer <= 0.2) {
        this.showBubble(bestEnt, 'Calma! Não atira!', 2.2);
      }
    }
    return best;
  }

  public robNpc(npcId: string): {
    ok: boolean;
    amount: number;
    name: string;
    x: number;
    z: number;
    streetName: string;
    witnessed: boolean;
    clothesDesc?: string;
  } | null {
    const ent = this.pedestrians.find((p) => p.id === npcId);
    if (!ent || ent.dead || !ent.visible || (ent.robbedCooldown && ent.robbedCooldown > 0)) {
      return null;
    }
    const amount = Math.round((85 + Math.random() * 595) / 5) * 5;
    ent.robbedCooldown = 180;
    ent.handsUpTimer = 0;
    ent.behavior = 'flee';
    ent.behaviorTimer = 11;
    this.showBubble(ent, `Toma os R$ ${amount}! Me deixa ir!`, 4.5);

    const w = this.checkWitnesses(ent.x, ent.z, ent.id);
    const streetName = this.getStreetNameAt(ent.x, ent.z);
    return {
      ok: true,
      amount,
      name: ent.profile.name,
      x: ent.x,
      z: ent.z,
      streetName,
      witnessed: w.witnessed,
      clothesDesc: w.clothesDesc,
    };
  }

  public alertPolicePatrolAt(x: number, z: number, witnessed: boolean, reasonLabel = 'Disparos'): void {
    const enc = this.playerEncounter;
    if (enc.phase === 'jailed' || enc.phase === 'arrested_ride') return;
    this.recentCrimeMemoryTimer = 160;

    // Realistic police response delay (12–24 seconds instead of spawning out of thin air!)
    const delaySec = witnessed ? 12 + Math.random() * 6 : 18 + Math.random() * 7;
    if (!this.pendingPoliceDispatch || delaySec < this.pendingPoliceDispatch.timer) {
      this.pendingPoliceDispatch = {
        timer: delaySec,
        x,
        z,
        witnessed,
        reasonLabel,
      };
    }
    this.onToast?.(
      witnessed
        ? `📞 Alguém ligou 190 (${reasonLabel}). A viatura pode demorar ~${Math.round(delaySec)}s para chegar!`
        : `🤫 Ninguém viu você! Mesmo assim a ronda pode checar o barulho em ~${Math.round(delaySec)}s.`
    );
  }

  private executeDelayedPoliceArrival(
    x: number,
    z: number,
    witnessed: boolean,
    reasonLabel: string
  ): void {
    const enc = this.playerEncounter;
    if (enc.phase === 'jailed' || enc.phase === 'arrested_ride') return;

    let car = this.policeCars.find((c) => c.id === enc.carId);
    if (!car) {
      let bestDist = Infinity;
      for (const c of this.policeCars) {
        if (c.parked || !c.active) continue;
        const d = Math.hypot(c.x - x, c.z - z);
        if (d < bestDist) {
          bestDist = d;
          car = c;
        }
      }
    }

    if (car) {
      // REAL dispatch: drive the nearest active viatura to the scene first (no teleporting cops out of thin air!)
      const dist = Math.hypot(car.x - x, car.z - z);
      const radio = worldSim.pushRadio(
        'PM',
        'QAP',
        `Viatura ${car.unitNumber} a caminho da ${this.getStreetNameAt(x, z)} (${reasonLabel}).`,
        `dispatch_${car.unitNumber}`
      );
      if (radio) this.onToast?.(`📻 Rádio PM [${radio.code}]: ${radio.message}`);

      if (dist <= 10.5) {
        this.deployOfficersFromCar(car, x, z, witnessed, reasonLabel);
      } else {
        this.dispatchedSceneCarId = car.id;
        this.dispatchedSceneTarget = { x, z, witnessed, reasonLabel, timer: 0 };
        enc.carId = car.id;
        worldSim.updateIncidentStages(null, { policeStatus: 'dispatched' });
      }
    }
  }

  private deployOfficersFromCar(
    car: PoliceCarEntity,
    x: number,
    z: number,
    witnessed: boolean,
    reasonLabel: string
  ): void {
    const enc = this.playerEncounter;
    if (enc.phase === 'jailed' || enc.phase === 'arrested_ride') return;

    // Officers exit strictly from the REAL viatura doors!
    const spotA = this.findSafeDismountSpot(car, -1, 1);
    const spotB = this.findSafeDismountSpot(car, 1, -1);
    this.footOffA.x = spotA.x;
    this.footOffA.y = SIDEWALK_SURFACE_Y;
    this.footOffA.z = spotA.z;
    this.footOffB.x = spotB.x;
    this.footOffB.y = SIDEWALK_SURFACE_Y;
    this.footOffB.z = spotB.z;
    this.footOffA.visible = true;
    this.footOffB.visible = true;
    this.footOffA.root.setEnabled(true);
    this.footOffB.root.setEnabled(true);
    enc.carId = car.id;

    worldSim.updateIncidentStages(null, { policeStatus: 'on_scene' });
    enc.phase = 'searching';
    enc.searchTimer = witnessed ? 30 : 22;
    enc.searchIdx = 0;
    enc.searchKnowsSuspect = witnessed;
    enc.searchPoints = [
      { x: x + 3.2, z: z - 2.4 },
      { x: x - 4.5, z: z + 3.8 },
      { x: x + 6.5, z: z + 5.2 },
    ];
    enc.message = witnessed
      ? `Polícia chegou ao local (${reasonLabel}) com suas características! Fuja!`
      : `Polícia chegou para checar (${reasonLabel}) — ninguém te viu!`;

    if (witnessed) {
      this.showBubble(this.footOffA, 'Suspeito identificado! Fecha o cerco!', 4.2);
      this.onToast?.('🚨 A viatura chegou! Os policiais desembarcaram com descrição da sua roupa!');
    } else {
      this.showBubble(this.footOffA, 'Alguém viu quem fez isso? Fazendo ronda...', 4.5);
      this.onToast?.('🚓 A viatura chegou ao local, mas ninguém soube dizer quem foi.');
    }
    this.emitEncounterSnapshot(true);
  }

  private buildSnapshot(ent: PedestrianEntity): NpcDialogSnapshot {
    return {
      npcId: ent.id,
      profile: { ...ent.profile },
      spokenText: ent.lastSpokenText,
      actionOptions: getNpcActions(ent.profile),
      replyOptions: ent.lastReplies,
      lastReaction: ent.lastReaction,
    };
  }

  public openDialog(npcId: string): NpcDialogSnapshot | null {
    if (this.activeCall && npcId === this.footOffA.id && this.activeCall.status === 'questioning') {
      this.activeDialogNpcId = npcId;
      return this.buildPoliceReportSnapshot();
    }
    const ent = this.pedestrians.find((p) => p.id === npcId);
    if (!ent) return null;
    this.activeDialogNpcId = npcId;
    if (this.cellmateIds.has(npcId)) {
      const greeting =
        npcId === 'inmate_marcos'
          ? 'Fala, parceiro! Tá aqui por causa de quê? Relaxa que 1 dia passa.'
          : 'E aí, novato no xadrez? Também caí numa abordagem da PM.';
      ent.lastSpokenText = greeting;
      ent.lastReaction = 'none';
      ent.lastReplies = [
        {
          id: 'jail_why',
          label: 'E você, tá preso por quê?',
          tone: 'friendly',
          npcAnswer:
            npcId === 'inmate_marcos'
              ? 'Tentei fugir de uma blitz de noite e a viatura me alcançou ali na avenida.'
              : 'Discuti com o policial na abordagem e deu desacato na hora.',
          moodDelta: 6,
          reaction: 'none',
        },
        {
          id: 'jail_tip',
          label: 'Como faço pro tempo passar mais rápido?',
          tone: 'neutral',
          npcAnswer: 'É só dormir e cumprir o dia no botão da tela que logo a guarda te solta.',
          moodDelta: 5,
          reaction: 'think',
        },
        {
          id: 'jail_escape',
          label: 'Dá pra fugir daqui?',
          tone: 'funny',
          npcAnswer: 'Nem tenta! Essas barras são de ferro maciço e tem policial armado lá fora.',
          moodDelta: 3,
          reaction: 'none',
        },
      ];
      this.showBubble(ent, greeting, 4.5);
      return this.buildSnapshot(ent);
    }
    if (!ent.policeCarId && !ent.stationed) {
      ent.behavior = 'dialog';
    }
    const greeting = generateStreetChatter(
      ent.profile.ageGroup,
      this.isNight,
      this.recentCrimeMemoryTimer > 0
    );
    void getNpcGreeting;
    ent.lastSpokenText = greeting;
    ent.lastReaction = 'none';
    ent.lastReplies = buildRepliesForContext(
      ent.profile,
      ent.profile.personality === 'malhumorado' ? 'tense' : 'friendly'
    );
    if (!ent.policeCarId) {
      this.showBubble(ent, greeting, 4.5);
    }
    return this.buildSnapshot(ent);
  }

  public performAction(npcId: string, actionId: NpcActionId): NpcDialogSnapshot | null {
    const ent = this.pedestrians.find((p) => p.id === npcId);
    if (!ent) return null;
    const res = runNpcAction(ent.profile, actionId);
    ent.profile.mood = Math.max(0, Math.min(100, ent.profile.mood + res.moodDelta));
    ent.lastSpokenText = res.text;
    ent.lastReplies = res.replies;
    ent.lastReaction = res.reaction;
    ent.reactionType = res.reaction;
    if (!ent.policeCarId) {
      this.showBubble(ent, res.text, 5.0);
      if (res.reaction === 'flee') {
        ent.behavior = 'flee';
        ent.behaviorTimer = 6.5;
        this.activeDialogNpcId = null;
      } else if (res.reaction === 'follow') {
        ent.behavior = 'follow';
        ent.followTimer = 20;
      }
    }
    return this.buildSnapshot(ent);
  }

  public sendReply(npcId: string, replyId: string): NpcDialogSnapshot | null {
    if (this.activeCall && npcId === this.footOffA.id && this.activeCall.status === 'questioning') {
      if (replyId === 'rep_resolved') {
        this.footOffA.lastSpokenText = 'Tranquilo, cidadão. Seguimos na ronda. Boa noite!';
        this.showBubble(this.footOffA, 'Alarme falso. Seguindo ronda.', 3.2);
        const callCarId = this.activeCall.carId;
        this.activeCall = null;
        this.activeDialogNpcId = null;
        this.beginOfficersReturn(callCarId);
        this.emitCallSnapshot(true);
        return null;
      }
      if (replyId === 'rep_patrol') {
        this.footOffA.lastSpokenText =
          'Entendido! Vamos intensificar a ronda nesse quarteirão. Se reconhecer quem foi, acuse aqui embaixo.';
        this.showBubble(this.footOffA, 'Ronda reforçada no local.', 3.8);
        return this.buildPoliceReportSnapshot();
      }
    }
    const ent = this.pedestrians.find((p) => p.id === npcId);
    if (!ent) return null;
    const chosen = ent.lastReplies.find((r) => r.id === replyId);
    if (!chosen) return this.buildSnapshot(ent);
    ent.profile.mood = Math.max(0, Math.min(100, ent.profile.mood + chosen.moodDelta));
    ent.lastSpokenText = chosen.npcAnswer;
    ent.lastReaction = chosen.reaction;
    ent.reactionType = chosen.reaction;
    if (!ent.policeCarId) {
      this.showBubble(ent, chosen.npcAnswer, 5.0);
      if (chosen.reaction === 'flee') {
        ent.behavior = 'flee';
        ent.behaviorTimer = 7.0;
        this.activeDialogNpcId = null;
      } else if (chosen.reaction === 'follow') {
        ent.behavior = 'follow';
        ent.followTimer = 22;
      }
    }
    if (!this.cellmateIds.has(npcId)) {
      ent.lastReplies = buildRepliesForContext(
        ent.profile,
        chosen.moodDelta < 0 ? 'tense' : chosen.tone === 'funny' ? 'funny' : 'chat'
      );
    }
    return this.buildSnapshot(ent);
  }

  public closeDialog(npcId: string): void {
    if (this.activeDialogNpcId === npcId) {
      this.activeDialogNpcId = null;
    }
    const ent = this.pedestrians.find((p) => p.id === npcId);
    if (ent) {
      // Keep character quiet after conversation ends until a new real event happens
      ent.greetCooldown = Math.max(ent.greetCooldown, 140);
      if (ent.behavior === 'dialog') {
        ent.behavior = 'walk';
        ent.reactionType = 'none';
        ent.behaviorTimer = 6;
      }
      if (ent.mouthMesh) ent.mouthMesh.setEnabled(false);
    }
  }

  public getDialogSnapshot(npcId: string): NpcDialogSnapshot | null {
    const ent = this.pedestrians.find((p) => p.id === npcId);
    if (!ent) return null;
    return this.buildSnapshot(ent);
  }

  public dispose(): void {
    this.disposed = true;
    for (const ent of this.pedestrians) {
      ent.ownTextures.forEach((t) => t.dispose());
      ent.ownMaterials.forEach((m) => m.dispose());
      ent.bubbleTex.dispose();
      ent.bubbleMat.dispose();
      ent.root.dispose();
    }
    this.pedestrians = [];
    this.giroPoolLights.forEach((l) => l.dispose());
    this.giroPoolLights = [];
    for (const car of this.policeCars) {
      car.beaconLeftMat.dispose();
      car.beaconRightMat.dispose();
      car.haloLeftMat.dispose();
      car.haloRightMat.dispose();
      car.wallWashLeftMat.dispose();
      car.wallWashRightMat.dispose();
      car.groundGlowMat.dispose();
      car.headLightMat.dispose();
      car.tailLightMat.dispose();
      car.root.dispose();
    }
    this.policeCars = [];
    this.faceMatCache.forEach((m) => m.dispose());
    this.faceTexCache.forEach((t) => t.dispose());
    this.faceMatCache.clear();
    this.faceTexCache.clear();
    this.root.dispose();
  }
}
