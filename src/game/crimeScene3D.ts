import {
  Color3,
  Color4,
  DynamicTexture,
  Engine,
  FreeCamera,
  Mesh,
  MeshBuilder,
  RenderTargetTexture,
  Scene,
  StandardMaterial,
  Texture,
  Tools,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { AABB } from './shapes';
import { soundManager } from './sound';
import {
  generateNewsScript,
  generatePhaseReporterLines,
  type FamilyRelationLabel,
} from './realisticDialogue';
import { worldSim, type RealWitnessRecord } from './worldSimulation';

export type CrimeType = 'homicidio' | 'tiroteio' | 'trafico' | 'armas' | 'assalto' | 'procurado';
export type CrimeScenePhase =
  | 'active'
  | 'ambulance_arriving'
  | 'ambulance_treating'
  | 'ambulance_transporting'
  | 'pronounced_dead'
  | 'iml_arriving'
  | 'iml_bagging'
  | 'iml_leaving'
  | 'cleanup_arriving'
  | 'cleanup_washing'
  | 'scene_clearing'
  | 'broadcast';

export interface CrimeSceneReport {
  id: number;
  active: boolean;
  type: CrimeType;
  phase: CrimeScenePhase;
  streetName: string;
  victimName: string;
  victimNames?: string[];
  victimCount?: number;
  victimAlive?: boolean;
  victimWounded?: boolean;
  victimIsPolice?: boolean;
  policeRankLabel?: string;
  victimGender?: 'm' | 'f';
  victimInterviewLines?: string[];
  hasFamilyOnScene?: boolean;
  familyRoleLabel?: FamilyRelationLabel;
  familyName?: string;
  familyGender?: 'm' | 'f';
  familyInterviewLines?: string[];
  victimBackground?: 'trabalhador' | 'envolvido' | 'ambiguo';
  delegadoName?: string;
  delegadoGender?: 'm' | 'f';
  delegadoInterviewLines?: string[];
  samuDoctorName?: string;
  samuGender?: 'm' | 'f';
  samuInterviewLines?: string[];
  imlExpertName?: string;
  imlGender?: 'm' | 'f';
  imlInterviewLines?: string[];
  reporterName: string;
  headline: string;
  detail: string;
  reporterLine: string;
  reporterLines: string[];
  snapshotUrl?: string;
  seizedItems?: string[];
  suspectDesc?: string;
  wantedClothes?: string;
  crimesList?: string[];
  wantedReward?: number;
  timeLabel: string;
  x: number;
  z: number;
  incidentId?: string;
  realWitnessName?: string;
  realWitnessGender?: 'm' | 'f';
  realWitnessLines?: string[];
  caseCodes?: string[];
}

interface CrimeSpot {
  x: number;
  z: number;
  streetName: string;
  carOffsetX: number;
  carOffsetZ: number;
  carYaw: number;
  imlApproachX: number;
  imlApproachZ: number;
  imlStopX: number;
  imlStopZ: number;
  imlYaw: number;
}

interface BubbleRef {
  mesh: Mesh;
  tex: DynamicTexture;
  lines: string[];
  accent: string;
  timer: number;
  idx: number;
}

interface CryingRef {
  armL: TransformNode;
  armR: TransformNode;
  head: TransformNode;
  tearL: Mesh;
  tearR: Mesh;
  phase: number;
}

interface TechRef {
  root: TransformNode;
  armL: TransformNode;
  armR: TransformNode;
  legL: TransformNode;
  legR: TransformNode;
  head?: TransformNode;
  x: number;
  z: number;
  yaw: number;
  walkPhase: number;
}

const CRIME_SPOTS: CrimeSpot[] = [
  {
    x: 38.0,
    z: 12.0,
    streetName: 'Av. Horizonte Central',
    carOffsetX: 0,
    carOffsetZ: -6.2,
    carYaw: 0,
    imlApproachX: 38.0,
    imlApproachZ: 34.0,
    imlStopX: 38.0,
    imlStopZ: 5.9,
    imlYaw: Math.PI,
  },
  {
    x: 44.0,
    z: -22.0,
    streetName: 'Av. Horizonte Central',
    carOffsetX: 0,
    carOffsetZ: 6.2,
    carYaw: Math.PI,
    imlApproachX: 44.0,
    imlApproachZ: -44.0,
    imlStopX: 44.0,
    imlStopZ: -15.8,
    imlYaw: 0,
  },
  {
    x: -4.5,
    z: 28.0,
    streetName: 'Rua das Acácias',
    carOffsetX: 0,
    carOffsetZ: -6.0,
    carYaw: 0,
    imlApproachX: -4.5,
    imlApproachZ: 50.0,
    imlStopX: -4.5,
    imlStopZ: 34.0,
    imlYaw: Math.PI,
  },
  {
    x: -7.5,
    z: -28.0,
    streetName: 'Rua das Acácias',
    carOffsetX: 0,
    carOffsetZ: 6.0,
    carYaw: Math.PI,
    imlApproachX: -7.5,
    imlApproachZ: -50.0,
    imlStopX: -7.5,
    imlStopZ: -34.0,
    imlYaw: 0,
  },
  {
    x: 18.0,
    z: -48.0,
    streetName: 'Av. do Sol Poente',
    carOffsetX: -6.2,
    carOffsetZ: 0,
    carYaw: Math.PI / 2,
    imlApproachX: 40.0,
    imlApproachZ: -48.0,
    imlStopX: 24.4,
    imlStopZ: -48.0,
    imlYaw: -Math.PI / 2,
  },
  {
    x: 16.0,
    z: 46.5,
    streetName: 'Rua das Bromélias',
    carOffsetX: -6.2,
    carOffsetZ: 0,
    carYaw: Math.PI / 2,
    imlApproachX: 38.0,
    imlApproachZ: 46.5,
    imlStopX: 22.4,
    imlStopZ: 46.5,
    imlYaw: -Math.PI / 2,
  },
  {
    x: 62.0,
    z: 48.0,
    streetName: 'Rua das Bromélias',
    carOffsetX: 6.2,
    carOffsetZ: 0,
    carYaw: -Math.PI / 2,
    imlApproachX: 40.0,
    imlApproachZ: 48.0,
    imlStopX: 55.6,
    imlStopZ: 48.0,
    imlYaw: Math.PI / 2,
  },
  {
    x: -32.0,
    z: -46.5,
    streetName: 'Av. do Sol Poente',
    carOffsetX: 6.2,
    carOffsetZ: 0,
    carYaw: -Math.PI / 2,
    imlApproachX: -10.0,
    imlApproachZ: -46.5,
    imlStopX: -25.6,
    imlStopZ: -46.5,
    imlYaw: Math.PI / 2,
  },
];

const VICTIM_NAMES = [
  'Carlos Eduardo',
  'Rafael Mendes',
  'Lucas Ferreira',
  'Marcelo Alves',
  'Diego Souza',
  'André Rocha',
];

const SUSPECT_NAMES = [
  'Leandro Silva ("Léo")',
  'Mateus Oliveira ("Magrão")',
  'Thiago Costa ("TJ")',
  'Gustavo Pereira ("Guga")',
  'Fábio Santos ("Binho")',
  'Rodrigo Lima ("Digão")',
];

const REPORTER_NAMES = ['Camila Duarte', 'Renata Vasconcelos', 'Bruno Tavares', 'Juliana Lima'];

const ROAD_Y = 6.084;
const TAPE_HALF = 3.6;

export class CrimeScene3D {
  private scene: Scene;
  private root: TransformNode;
  private activeNode: TransformNode | null = null;
  private activeMats: StandardMaterial[] = [];
  private activeTexs: DynamicTexture[] = [];
  private tapeColliders: AABB[] = [];
  private bubbles: BubbleRef[] = [];
  private cryingRefs: CryingRef[] = [];
  private beaconLMat: StandardMaterial | null = null;
  private beaconRMat: StandardMaterial | null = null;
  private imlBeaconMat: StandardMaterial | null = null;
  private groundGlowMat: StandardMaterial | null = null;
  private recLightMat: StandardMaterial | null = null;
  private reporterArmR: TransformNode | null = null;
  private muzzleNodes: Mesh[] = [];
  private shootBurstTimer = 0;

  // Body & IML van sequence state (for homicidio / tiroteio)
  private currentSpot: CrimeSpot | null = null;
  private victimNode: TransformNode | null = null;
  private bodyBagNode: TransformNode | null = null;
  private imlVanNode: TransformNode | null = null;
  private imlTechA: TechRef | null = null;
  private imlTechB: TechRef | null = null;
  private imlPhaseTimer = 0;
  private imlPos = { x: 0, z: 0, yaw: 0 };
  private imlVanWheels: Mesh[] = [];

  // Grounded TV broadcast stage (shown ONLY during RTT/snapshot render so remote Canal 14 never floats in void!)
  private broadcastStageNode: TransformNode | null = null;

  // SAMU 192 Ambulance rescue / death-pronouncement sequence
  private ambVanNode: TransformNode | null = null;
  private ambBeaconMat: StandardMaterial | null = null;
  private ambTechA: TechRef | null = null;
  private ambTechB: TechRef | null = null;
  private ambPos = { x: 0, z: 0, yaw: 0 };
  private ambWheels: Mesh[] = [];
  private ambPhaseTimer = 0;
  private victimWounded = false;
  private stretcherNode: TransformNode | null = null;
  private medBagNode: TransformNode | null = null;
  private forensicConesNode: TransformNode | null = null;
  private imlStretcherNode: TransformNode | null = null;

  // Multi-victim support so killing 2+ people NEVER wipes/bugs the scene!
  private extraVictims: Array<{
    name: string;
    node: TransformNode;
    bagNode: TransformNode;
    x: number;
    z: number;
    wounded: boolean;
  }> = [];

  // Urban cleanup crew (arrives AFTER IML departs, scrubs away blood marks progressively!)
  private bloodDiscs: Mesh[] = [];
  private bloodMats: StandardMaterial[] = [];
  private cleanupVanNode: TransformNode | null = null;
  private cleanupWheels: Mesh[] = [];
  private cleanupPos = { x: 0, z: 0, yaw: 0 };
  private cleanupTechA: TechRef | null = null;
  private cleanupTechB: TechRef | null = null;
  private cleanupFoamDisc: Mesh | null = null;
  private cleanupFoamMat: StandardMaterial | null = null;
  private cleanupTimer = 0;

  // Gradual actor arrival & departure (NO instant popping in, NO stuck crying/washing NPCs!)
  private pendingDelTimer = 0;
  private pendingDelMeta: { x: number; z: number; roleLabel: string } | null = null;
  private delTech: TechRef | null = null;
  private delArrived = false;
  private pendingFamTimer = 0;
  private pendingFamMeta: { x: number; z: number; gender: 'm' | 'f'; roleLabel: string } | null = null;
  private famTech: TechRef | null = null;
  private famArrived = false;
  private clearingTimer = 0;
  private clearingWorkersLoaded = false;

  // Fallen police officer military honor guard & memorial shrine
  private pendingHonorTimer = 0;
  private pendingHonorMeta: { x: number; z: number; rankLabel: string } | null = null;
  private honorGuardA: TechRef | null = null;
  private honorGuardB: TechRef | null = null;
  private honorArrived = false;
  private honorShrineNode: TransformNode | null = null;
  private honorCandleMats: StandardMaterial[] = [];
  private honorFlagMesh: Mesh | null = null;

  private animTime = 0;
  private nextSpawnTimer = 28;
  private activeTimeLeft = 0;
  private reporterLineTimer = 0;
  private reporterLineIdx = 0;
  private caseCounter = 0;
  private lastSpotIdx = -1;
  private lastTypeIdx = -1;
  private report: CrimeSceneReport | null = null;
  private wantedBroadcastTimer = 0;
  private onReportChange: ((report: CrimeSceneReport | null) => void) | null = null;
  private onToast: ((msg: string) => void) | null = null;
  private getTimeLabel: (() => string) | null = null;
  private lastPlayerPos: Vector3 = new Vector3(0, 6, 0);
  private activeIncidentId: string | null = null;
  private disposed = false;

  // Live real-time ENG broadcast camera feed (zero overhead unless Canal 14 TV is actively watching!)
  private liveFeedCanvas: HTMLCanvasElement | null = null;
  private liveCam: FreeCamera | null = null;
  private liveRtt: RenderTargetTexture | null = null;
  private liveOffscreen: HTMLCanvasElement | null = null;
  private liveOffscreenCtx: CanvasRenderingContext2D | null = null;
  private liveFeedAttached = false;
  private liveReadTimer = 0;
  private liveReadInFlight = false;
  private liveAngleTimer = 0;
  private liveCamTarget = new Vector3(0, ROAD_Y + 1, 0);
  private liveCamPos = new Vector3(0, ROAD_Y + 3, 0);
  private liveCamNeedsSnap = true;

  constructor(scene: Scene) {
    this.scene = scene;
    this.root = new TransformNode('crime-scene-root', scene);
  }

  public setCallbacks(opts: {
    onReportChange?: (report: CrimeSceneReport | null) => void;
    onToast?: (msg: string) => void;
    getTimeLabel?: () => string;
  }): void {
    this.onReportChange = opts.onReportChange ?? null;
    this.onToast = opts.onToast ?? null;
    this.getTimeLabel = opts.getTimeLabel ?? null;
  }

  public getCurrentReport(): CrimeSceneReport | null {
    return this.report;
  }

  public getTapeColliders(): AABB[] {
    return this.tapeColliders;
  }

  private mkMat(name: string, hex: string, spec = 0.08, emissiveHex?: string): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(spec, spec, spec);
    if (emissiveHex) m.emissiveColor = Color3.FromHexString(emissiveHex);
    this.activeMats.push(m);
    return m;
  }

  private makeTapeTexture(): DynamicTexture {
    const tex = new DynamicTexture('crime-tape-tex', { width: 512, height: 64 }, this.scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = '#111827';
    for (let x = -64; x < 580; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 22, 0);
      ctx.lineTo(x + 6, 64);
      ctx.lineTo(x - 16, 64);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 14, 512, 36);
    ctx.fillStyle = '#09090b';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLÍCIA • NÃO ULTRAPASSE • ISOLADO', 256, 33);
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.uScale = 2.0;
    tex.update();
    this.activeTexs.push(tex);
    return tex;
  }

  private makeBloodTexture(): DynamicTexture {
    const tex = new DynamicTexture('crime-blood-tex', { width: 256, height: 256 }, this.scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 96);
    grad.addColorStop(0, 'rgba(72, 4, 8, 0.96)');
    grad.addColorStop(0.45, 'rgba(135, 10, 16, 0.9)');
    grad.addColorStop(0.75, 'rgba(165, 16, 20, 0.55)');
    grad.addColorStop(1, 'rgba(120, 8, 12, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(128, 128, 92, 68, 0.2, 0, Math.PI * 2);
    ctx.fill();
    const blobs: [number, number, number, number][] = [
      [82, 92, 36, 28],
      [172, 148, 30, 24],
      [148, 76, 22, 18],
      [62, 144, 16, 12],
      [196, 108, 14, 10],
      [112, 186, 18, 13],
      [164, 188, 12, 9],
      [48, 118, 9, 8],
      [212, 152, 8, 8],
      [96, 58, 9, 7],
    ];
    for (const [bx, by, rx, ry] of blobs) {
      ctx.fillStyle = 'rgba(118, 8, 14, 0.88)';
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, bx * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(55, 2, 5, 0.95)';
    ctx.beginPath();
    ctx.ellipse(126, 124, 42, 26, -0.15, 0, Math.PI * 2);
    ctx.fill();
    tex.hasAlpha = true;
    tex.update();
    this.activeTexs.push(tex);
    return tex;
  }

  private drawSpeechBubble(ref: BubbleRef, text: string): void {
    const ctx = ref.tex.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 320, 72);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
    ctx.strokeStyle = ref.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, 308, 60, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const clipped = text.length > 30 ? `${text.slice(0, 29)}…` : text;
    ctx.fillText(clipped, 160, 36);
    ref.tex.hasAlpha = true;
    ref.tex.update();
  }

  private addBubble(
    parent: TransformNode,
    name: string,
    y: number,
    lines: string[],
    accent: string
  ): void {
    const tex = new DynamicTexture(`${name}_bt`, { width: 320, height: 72 }, this.scene, false);
    const mat = new StandardMaterial(`${name}_bm`, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    this.activeTexs.push(tex);
    this.activeMats.push(mat);

    const mesh = MeshBuilder.CreatePlane(`${name}_bp`, { width: 2.1, height: 0.48 }, this.scene);
    mesh.position.set(0, y, 0);
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.parent = parent;

    const ref: BubbleRef = {
      mesh,
      tex,
      lines,
      accent,
      timer: 1.5 + Math.random() * 4.5,
      idx: Math.floor(Math.random() * lines.length),
    };
    this.drawSpeechBubble(ref, ref.lines[ref.idx]);
    this.bubbles.push(ref);
  }

  private buildSimplePerson(
    name: string,
    parent: TransformNode,
    x: number,
    z: number,
    yaw: number,
    opts: {
      shirtHex: string;
      pantsHex: string;
      skinHex: string;
      hairHex: string;
      crying?: boolean;
      police?: boolean;
      reporter?: boolean;
      cameraman?: boolean;
      handcuffed?: boolean;
      imlTech?: boolean;
    }
  ): {
    root: TransformNode;
    armL: TransformNode;
    armR: TransformNode;
    legL: TransformNode;
    legR: TransformNode;
    head: TransformNode;
  } {
    const pRoot = new TransformNode(name, this.scene);
    pRoot.position.set(x, ROAD_Y, z);
    pRoot.rotation.y = yaw;
    pRoot.parent = parent;

    const skinMat = this.mkMat(`${name}_sk`, opts.skinHex);
    const shirtMat = this.mkMat(`${name}_sh`, opts.shirtHex);
    const pantsMat = this.mkMat(`${name}_pt`, opts.pantsHex);
    const hairMat = this.mkMat(`${name}_hr`, opts.hairHex);

    const legL = new TransformNode(`${name}_llp`, this.scene);
    legL.position.set(-0.12, 0.68, 0);
    legL.parent = pRoot;
    const legLM = MeshBuilder.CreateBox(`${name}_ll`, { width: 0.2, height: 0.68, depth: 0.2 }, this.scene);
    legLM.position.set(0, -0.34, 0);
    legLM.material = pantsMat;
    legLM.parent = legL;

    const legR = new TransformNode(`${name}_lrp`, this.scene);
    legR.position.set(0.12, 0.68, 0);
    legR.parent = pRoot;
    const legRM = MeshBuilder.CreateBox(`${name}_lr`, { width: 0.2, height: 0.68, depth: 0.2 }, this.scene);
    legRM.position.set(0, -0.34, 0);
    legRM.material = pantsMat;
    legRM.parent = legR;

    const torso = MeshBuilder.CreateBox(`${name}_tr`, { width: 0.46, height: 0.62, depth: 0.24 }, this.scene);
    torso.position.set(0, 0.99, 0);
    torso.material = shirtMat;
    torso.parent = pRoot;

    const armL = new TransformNode(`${name}_al`, this.scene);
    armL.position.set(-0.33, 1.24, 0);
    armL.parent = pRoot;
    const armLM = MeshBuilder.CreateBox(`${name}_alm`, { width: 0.17, height: 0.58, depth: 0.17 }, this.scene);
    armLM.position.set(0, -0.25, 0);
    armLM.material = shirtMat;
    armLM.parent = armL;

    const armR = new TransformNode(`${name}_ar`, this.scene);
    armR.position.set(0.33, 1.24, 0);
    armR.parent = pRoot;
    const armRM = MeshBuilder.CreateBox(`${name}_arm`, { width: 0.17, height: 0.58, depth: 0.17 }, this.scene);
    armRM.position.set(0, -0.25, 0);
    armRM.material = shirtMat;
    armRM.parent = armR;

    const head = new TransformNode(`${name}_hd`, this.scene);
    head.position.set(0, 1.32, 0);
    head.parent = pRoot;
    const headBox = MeshBuilder.CreateBox(`${name}_hb`, { width: 0.38, height: 0.38, depth: 0.38 }, this.scene);
    headBox.position.set(0, 0.19, 0);
    headBox.material = skinMat;
    headBox.parent = head;

    const hairCap = MeshBuilder.CreateBox(`${name}_hc`, { width: 0.4, height: 0.14, depth: 0.4 }, this.scene);
    hairCap.position.set(0, 0.36, -0.01);
    hairCap.material = opts.police
      ? this.mkMat(`${name}_cap`, '#0f172a')
      : opts.imlTech
        ? this.mkMat(`${name}_imlc`, '#0ea5e9')
        : hairMat;
    hairCap.parent = head;

    const eyeMat = this.mkMat(`${name}_eye`, '#111827');
    for (const sx of [-0.08, 0.08]) {
      const e = MeshBuilder.CreateBox(`${name}_e_${sx}`, { width: 0.05, height: 0.04, depth: 0.02 }, this.scene);
      e.position.set(sx, 0.21, 0.19);
      e.material = eyeMat;
      e.parent = head;
    }

    if (opts.imlTech) {
      // Blue surgical gloves & IML back stripe
      const gloveMat = this.mkMat(`${name}_glv`, '#38bdf8');
      for (const a of [armL, armR]) {
        const g = MeshBuilder.CreateBox(`${name}_gv_${a.name}`, { width: 0.18, height: 0.16, depth: 0.18 }, this.scene);
        g.position.set(0, -0.5, 0);
        g.material = gloveMat;
        g.parent = a;
      }
      const badge = MeshBuilder.CreateBox(`${name}_ib`, { width: 0.4, height: 0.16, depth: 0.27 }, this.scene);
      badge.position.set(0, 1.12, 0);
      badge.material = this.mkMat(`${name}_ibm`, '#1e3a8a');
      badge.parent = pRoot;
    }

    if (opts.handcuffed) {
      armL.rotation.x = 0.65;
      armL.rotation.z = 0.32;
      armR.rotation.x = 0.65;
      armR.rotation.z = -0.32;
      head.rotation.x = 0.28;
      const cuff = MeshBuilder.CreateBox(`${name}_cf`, { width: 0.24, height: 0.06, depth: 0.08 }, this.scene);
      cuff.position.set(0, 0.72, -0.24);
      cuff.material = this.mkMat(`${name}_cfm`, '#94a3b8', 0.65);
      cuff.parent = pRoot;
    }

    if (opts.police) {
      const brim = MeshBuilder.CreateBox(`${name}_brim`, { width: 0.38, height: 0.03, depth: 0.16 }, this.scene);
      brim.position.set(0, 0.31, 0.24);
      brim.material = this.mkMat(`${name}_br`, '#0f172a');
      brim.parent = head;
      const gunMat = this.mkMat(`${name}_gun`, '#111827', 0.45);
      const gun = MeshBuilder.CreateBox(`${name}_gn`, { width: 0.06, height: 0.11, depth: 0.72 }, this.scene);
      gun.position.set(-0.04, -0.34, 0.28);
      gun.material = gunMat;
      gun.parent = armR;
      armR.rotation.x = -0.85;
      armL.rotation.x = -0.65;
    }

    if (opts.reporter) {
      const micStick = MeshBuilder.CreateCylinder(`${name}_mic`, { height: 0.32, diameter: 0.04, tessellation: 8 }, this.scene);
      micStick.position.set(0, -0.45, 0.18);
      micStick.rotation.x = -1.1;
      micStick.material = this.mkMat(`${name}_mics`, '#111827', 0.4);
      micStick.parent = armR;
      const micCube = MeshBuilder.CreateBox(`${name}_micc`, { width: 0.12, height: 0.12, depth: 0.12 }, this.scene);
      micCube.position.set(0, -0.38, 0.36);
      micCube.material = this.mkMat(`${name}_micr`, '#dc2626', 0.2, '#7f1d1d');
      micCube.parent = armR;
      armR.rotation.x = -1.15;
      this.reporterArmR = armR;
    }

    if (opts.cameraman) {
      const camMat = this.mkMat(`${name}_camm`, '#18181b', 0.35);
      const body = MeshBuilder.CreateBox(`${name}_cb`, { width: 0.24, height: 0.22, depth: 0.56 }, this.scene);
      body.position.set(0.24, 1.54, 0.24);
      body.material = camMat;
      body.parent = pRoot;
      const lens = MeshBuilder.CreateCylinder(`${name}_cl`, { height: 0.24, diameter: 0.14, tessellation: 10 }, this.scene);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0.24, 1.54, 0.6);
      lens.material = this.mkMat(`${name}_clm`, '#09090b', 0.6);
      lens.parent = pRoot;
      const recMat = this.mkMat(`${name}_rec`, '#ef4444', 0.1, '#ef4444');
      recMat.disableLighting = true;
      const recLed = MeshBuilder.CreateSphere(`${name}_recl`, { diameter: 0.06, segments: 6 }, this.scene);
      recLed.position.set(0.35, 1.66, 0.44);
      recLed.material = recMat;
      recLed.parent = pRoot;
      this.recLightMat = recMat;
      armR.rotation.x = -1.35;
      armL.rotation.x = -1.15;
    }

    if (opts.crying) {
      const tearMat = this.mkMat(`${name}_tear`, '#38bdf8', 0.3, '#0284c7');
      const tearL = MeshBuilder.CreateBox(`${name}_tl`, { width: 0.04, height: 0.07, depth: 0.03 }, this.scene);
      tearL.position.set(-0.08, 0.13, 0.2);
      tearL.material = tearMat;
      tearL.parent = head;
      const tearR = MeshBuilder.CreateBox(`${name}_tr`, { width: 0.04, height: 0.07, depth: 0.03 }, this.scene);
      tearR.position.set(0.08, 0.13, 0.2);
      tearR.material = tearMat;
      tearR.parent = head;
      armL.rotation.x = -2.25;
      armL.rotation.z = -0.35;
      armR.rotation.x = -2.25;
      armR.rotation.z = 0.35;
      this.cryingRefs.push({ armL, armR, head, tearL, tearR, phase: Math.random() * Math.PI * 2 });
    }

    return { root: pRoot, armL, armR, legL, legR, head };
  }

  private buildParkedCrimeCar(parent: TransformNode, x: number, z: number, yaw: number): void {
    const car = new TransformNode('crime-pm-car', this.scene);
    car.position.set(x, ROAD_Y, z);
    car.rotation.y = yaw;
    car.parent = parent;

    const whiteMat = this.mkMat('cc-w', '#f8fafc', 0.35);
    const redMat = this.mkMat('cc-r', '#b91c1c', 0.3);
    const darkMat = this.mkMat('cc-d', '#111827', 0.25);
    const glassMat = this.mkMat('cc-g', '#0f172a', 0.7);
    const rimMat = this.mkMat('cc-rm', '#cbd5e1', 0.5);

    const chassis = MeshBuilder.CreateBox('cc-ch', { width: 1.85, height: 0.65, depth: 4.1 }, this.scene);
    chassis.position.set(0, 0.62, 0);
    chassis.material = whiteMat;
    chassis.parent = car;

    const stripe = MeshBuilder.CreateBox('cc-st', { width: 1.89, height: 0.24, depth: 2.5 }, this.scene);
    stripe.position.set(0, 0.68, 0.1);
    stripe.material = redMat;
    stripe.parent = car;

    const cab = MeshBuilder.CreateBox('cc-cab', { width: 1.66, height: 0.68, depth: 2.0 }, this.scene);
    cab.position.set(0, 1.24, -0.1);
    cab.material = glassMat;
    cab.parent = car;

    const roof = MeshBuilder.CreateBox('cc-rf', { width: 1.62, height: 0.12, depth: 1.82 }, this.scene);
    roof.position.set(0, 1.6, -0.1);
    roof.material = whiteMat;
    roof.parent = car;

    const barL = this.mkMat('cc-bl', '#ff1a1a', 0.1, '#ff1a1a');
    barL.disableLighting = true;
    const barR = this.mkMat('cc-br', '#ff1a1a', 0.1, '#330606');
    barR.disableLighting = true;
    this.beaconLMat = barL;
    this.beaconRMat = barR;

    const bL = MeshBuilder.CreateBox('cc-bL', { width: 0.45, height: 0.14, depth: 0.24 }, this.scene);
    bL.position.set(-0.38, 1.72, -0.1);
    bL.material = barL;
    bL.parent = car;
    const bR = MeshBuilder.CreateBox('cc-bR', { width: 0.45, height: 0.14, depth: 0.24 }, this.scene);
    bR.position.set(0.38, 1.72, -0.1);
    bR.material = barR;
    bR.parent = car;

    const gTex = new DynamicTexture('cc-gt', { width: 128, height: 128 }, this.scene, false);
    const gCtx = gTex.getContext() as CanvasRenderingContext2D;
    const gr = gCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
    gr.addColorStop(0, 'rgba(255,30,30,0.68)');
    gr.addColorStop(0.55, 'rgba(220,10,10,0.28)');
    gr.addColorStop(1, 'rgba(200,0,0,0)');
    gCtx.fillStyle = gr;
    gCtx.fillRect(0, 0, 128, 128);
    gTex.hasAlpha = true;
    gTex.update();
    this.activeTexs.push(gTex);
    const gMat = new StandardMaterial('cc-gm', this.scene);
    gMat.diffuseTexture = gTex;
    gMat.emissiveTexture = gTex;
    gMat.useAlphaFromDiffuseTexture = true;
    gMat.disableLighting = true;
    gMat.alphaMode = Engine.ALPHA_ADD;
    gMat.zOffset = -2;
    this.activeMats.push(gMat);
    this.groundGlowMat = gMat;
    const gDisc = MeshBuilder.CreateDisc('cc-gd', { radius: 6.0, tessellation: 18 }, this.scene);
    gDisc.position.set(0, 0.04, 0);
    gDisc.rotation.x = Math.PI / 2;
    gDisc.material = gMat;
    gDisc.isPickable = false;
    gDisc.parent = car;

    for (const [wx, wz] of [
      [-0.92, 1.25],
      [0.92, 1.25],
      [-0.92, -1.25],
      [0.92, -1.25],
    ]) {
      const tr = MeshBuilder.CreateCylinder(`cc-w-${wx}-${wz}`, { diameter: 0.72, height: 0.26, tessellation: 10 }, this.scene);
      tr.rotation.z = Math.PI / 2;
      tr.position.set(wx, 0.36, wz);
      tr.material = darkMat;
      tr.parent = car;
      const rm = MeshBuilder.CreateCylinder(`cc-r-${wx}-${wz}`, { diameter: 0.4, height: 0.28, tessellation: 8 }, this.scene);
      rm.rotation.z = Math.PI / 2;
      rm.position.set(wx, 0.36, wz);
      rm.material = rimMat;
      rm.parent = car;
    }
  }

  private buildImlVan(parent: TransformNode, x: number, z: number, yaw: number): TransformNode {
    const van = new TransformNode('iml-van', this.scene);
    van.position.set(x, ROAD_Y, z);
    van.rotation.y = yaw;
    van.parent = parent;

    const whiteMat = this.mkMat('iml-w', '#f8fafc', 0.25);
    const blueMat = this.mkMat('iml-b', '#1e3a8a', 0.2);
    const darkMat = this.mkMat('iml-d', '#111827', 0.22);
    const glassMat = this.mkMat('iml-g', '#0f172a', 0.65);

    const body = MeshBuilder.CreateBox('iml-body', { width: 2.05, height: 1.55, depth: 4.9 }, this.scene);
    body.position.set(0, 1.18, -0.25);
    body.material = whiteMat;
    body.parent = van;

    const hood = MeshBuilder.CreateBox('iml-hood', { width: 1.98, height: 0.78, depth: 1.1 }, this.scene);
    hood.position.set(0, 0.79, 2.35);
    hood.material = whiteMat;
    hood.parent = van;

    const ws = MeshBuilder.CreateBox('iml-ws', { width: 1.84, height: 0.68, depth: 0.16 }, this.scene);
    ws.position.set(0, 1.5, 2.18);
    ws.material = glassMat;
    ws.parent = van;

    const stripe = MeshBuilder.CreateBox('iml-st', { width: 2.09, height: 0.22, depth: 4.86 }, this.scene);
    stripe.position.set(0, 0.9, -0.25);
    stripe.material = blueMat;
    stripe.parent = van;

    // "IML" bold side signage texture
    const imlTex = new DynamicTexture('iml-label', { width: 256, height: 96 }, this.scene, false);
    const ictx = imlTex.getContext() as CanvasRenderingContext2D;
    ictx.fillStyle = '#f8fafc';
    ictx.fillRect(0, 0, 256, 96);
    ictx.fillStyle = '#1e3a8a';
    ictx.font = 'bold 54px system-ui, sans-serif';
    ictx.textAlign = 'center';
    ictx.textBaseline = 'middle';
    ictx.fillText('IML', 128, 38);
    ictx.fillStyle = '#dc2626';
    ictx.font = 'bold 18px system-ui, sans-serif';
    ictx.fillText('PERÍCIA • POLÍCIA CIENTÍFICA', 128, 76);
    imlTex.update();
    this.activeTexs.push(imlTex);
    const imlSignMat = new StandardMaterial('iml-sign-mat', this.scene);
    imlSignMat.diffuseTexture = imlTex;
    this.activeMats.push(imlSignMat);
    for (const sx of [-1.04, 1.04]) {
      const p = MeshBuilder.CreatePlane(`iml-pl-${sx}`, { width: 2.5, height: 0.92 }, this.scene);
      p.position.set(sx, 1.45, -0.4);
      p.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      p.material = imlSignMat;
      p.isPickable = false;
      p.parent = van;
    }

    const beacon = this.mkMat('iml-bc', '#38bdf8', 0.1, '#0284c7');
    beacon.disableLighting = true;
    this.imlBeaconMat = beacon;
    const bMesh = MeshBuilder.CreateBox('iml-bmesh', { width: 0.9, height: 0.16, depth: 0.28 }, this.scene);
    bMesh.position.set(0, 2.04, 1.35);
    bMesh.material = beacon;
    bMesh.parent = van;

    this.imlVanWheels = [];
    for (const [wx, wz] of [
      [-1.02, 1.65],
      [1.02, 1.65],
      [-1.02, -1.65],
      [1.02, -1.65],
    ]) {
      const w = MeshBuilder.CreateCylinder(`iml-w-${wx}-${wz}`, { diameter: 0.78, height: 0.28, tessellation: 10 }, this.scene);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.39, wz);
      w.material = darkMat;
      w.parent = van;
      this.imlVanWheels.push(w);
    }

    return van;
  }

  private buildBroadcastStage(parent: TransformNode, spot: CrimeSpot): TransformNode {
    const stage = new TransformNode('crime-tv-stage', this.scene);
    stage.parent = parent;

    // Expansive asphalt ground plane (prevents void/sky-only frames when player watches TV from far away!)
    const groundMat = this.mkMat('tv-asph', '#1e2430', 0.12);
    const ground = MeshBuilder.CreateGround('tv-ground', { width: 64, height: 64 }, this.scene);
    ground.position.set(spot.x, ROAD_Y - 0.02, spot.z);
    ground.material = groundMat;
    ground.isPickable = false;
    ground.parent = stage;

    // Yellow dashed road center line + white curbs
    const lineMat = this.mkMat('tv-line', '#facc15', 0.05);
    const curbMat = this.mkMat('tv-curb', '#94a3b8', 0.12);
    const grassMat = this.mkMat('tv-grass', '#1f3f29', 0.06);
    for (let d = -26; d <= 26; d += 5) {
      const dash = MeshBuilder.CreateBox(`tv-dash-${d}`, { width: 0.28, height: 0.04, depth: 2.6 }, this.scene);
      dash.position.set(spot.x, ROAD_Y + 0.002, spot.z + d);
      dash.material = lineMat;
      dash.isPickable = false;
      dash.parent = stage;
    }
    for (const side of [-1, 1]) {
      const curb = MeshBuilder.CreateBox(`tv-curb-${side}`, { width: 4.5, height: 0.18, depth: 64 }, this.scene);
      curb.position.set(spot.x + side * 7.8, ROAD_Y + 0.07, spot.z);
      curb.material = curbMat;
      curb.isPickable = false;
      curb.parent = stage;
      const lawn = MeshBuilder.CreateBox(`tv-lawn-${side}`, { width: 18, height: 0.14, depth: 64 }, this.scene);
      lawn.position.set(spot.x + side * 19.0, ROAD_Y + 0.05, spot.z);
      lawn.material = grassMat;
      lawn.isPickable = false;
      lawn.parent = stage;
    }

    // Surrounding Brazilian neighborhood building silhouettes & warm window lights
    const wallPalette = ['#d6c5b3', '#b8cdd9', '#d9bfb3', '#cbd5e1', '#d1c7b7'];
    const winMat = this.mkMat('tv-win', '#fef08a', 0.1, '#ca8a04');
    const poleMat = this.mkMat('tv-pole', '#475569', 0.2);
    const lampMat = this.mkMat('tv-lamp', '#fef9c3', 0.1, '#fef08a');
    for (const side of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        const bh = 5.5 + ((Math.abs(i * 7 + (side > 0 ? 3 : 1)) % 3) * 2.4);
        const bx = spot.x + side * 14.5;
        const bz = spot.z + i * 10.5;
        const bm = this.mkMat(`tv-bldg-${side}-${i}`, wallPalette[(Math.abs(i) + (side > 0 ? 2 : 0)) % wallPalette.length], 0.08);
        const bldg = MeshBuilder.CreateBox(`tv-bh-${side}-${i}`, { width: 6.2, height: bh, depth: 8.0 }, this.scene);
        bldg.position.set(bx, ROAD_Y + bh * 0.5, bz);
        bldg.material = bm;
        bldg.isPickable = false;
        bldg.parent = stage;

        const wFace = MeshBuilder.CreateBox(`tv-wf-${side}-${i}`, { width: 0.1, height: 1.1, depth: 1.6 }, this.scene);
        wFace.position.set(bx - side * 3.12, ROAD_Y + 2.8, bz - 1.6);
        wFace.material = winMat;
        wFace.isPickable = false;
        wFace.parent = stage;
      }
      // Streetlamp post
      const pole = MeshBuilder.CreateCylinder(`tv-pl-${side}`, { height: 5.2, diameter: 0.18, tessellation: 6 }, this.scene);
      pole.position.set(spot.x + side * 6.0, ROAD_Y + 2.6, spot.z + side * 4.5);
      pole.material = poleMat;
      pole.isPickable = false;
      pole.parent = stage;
      const bulb = MeshBuilder.CreateBox(`tv-bl-${side}`, { width: 0.65, height: 0.16, depth: 0.34 }, this.scene);
      bulb.position.set(spot.x + side * 5.65, ROAD_Y + 5.2, spot.z + side * 4.5);
      bulb.material = lampMat;
      bulb.isPickable = false;
      bulb.parent = stage;
    }

    stage.setEnabled(false);
    return stage;
  }

  private buildAmbulance(parent: TransformNode, x: number, z: number, yaw: number): TransformNode {
    const van = new TransformNode('samu-ambulance', this.scene);
    van.position.set(x, ROAD_Y, z);
    van.rotation.y = yaw;
    van.parent = parent;

    const whiteMat = this.mkMat('amb-w', '#f8fafc', 0.28);
    const orangeMat = this.mkMat('amb-o', '#ea580c', 0.22);
    const redMat = this.mkMat('amb-r', '#dc2626', 0.22);
    const darkMat = this.mkMat('amb-d', '#111827', 0.22);
    const glassMat = this.mkMat('amb-g', '#0f172a', 0.65);

    const body = MeshBuilder.CreateBox('amb-body', { width: 2.1, height: 1.65, depth: 5.0 }, this.scene);
    body.position.set(0, 1.22, -0.2);
    body.material = whiteMat;
    body.parent = van;

    const hood = MeshBuilder.CreateBox('amb-hood', { width: 2.0, height: 0.8, depth: 1.15 }, this.scene);
    hood.position.set(0, 0.8, 2.42);
    hood.material = whiteMat;
    hood.parent = van;

    const ws = MeshBuilder.CreateBox('amb-ws', { width: 1.88, height: 0.68, depth: 0.16 }, this.scene);
    ws.position.set(0, 1.54, 2.25);
    ws.material = glassMat;
    ws.parent = van;

    const stripeO = MeshBuilder.CreateBox('amb-so', { width: 2.14, height: 0.18, depth: 4.94 }, this.scene);
    stripeO.position.set(0, 0.78, -0.2);
    stripeO.material = orangeMat;
    stripeO.parent = van;

    const stripeR = MeshBuilder.CreateBox('amb-sr', { width: 2.14, height: 0.16, depth: 4.94 }, this.scene);
    stripeR.position.set(0, 0.98, -0.2);
    stripeR.material = redMat;
    stripeR.parent = van;

    const ambTex = new DynamicTexture('amb-label', { width: 256, height: 96 }, this.scene, false);
    const actx = ambTex.getContext() as CanvasRenderingContext2D;
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 0, 256, 96);
    actx.fillStyle = '#dc2626';
    actx.font = 'bold 48px system-ui, sans-serif';
    actx.textAlign = 'center';
    actx.textBaseline = 'middle';
    actx.fillText('SAMU', 128, 36);
    actx.fillStyle = '#ea580c';
    actx.font = 'bold 20px system-ui, sans-serif';
    actx.fillText('192 • RESGATE', 128, 74);
    ambTex.update();
    this.activeTexs.push(ambTex);
    const ambSignMat = new StandardMaterial('amb-sign-mat', this.scene);
    ambSignMat.diffuseTexture = ambTex;
    this.activeMats.push(ambSignMat);
    for (const sx of [-1.06, 1.06]) {
      const p = MeshBuilder.CreatePlane(`amb-pl-${sx}`, { width: 2.6, height: 0.92 }, this.scene);
      p.position.set(sx, 1.52, -0.35);
      p.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      p.material = ambSignMat;
      p.isPickable = false;
      p.parent = van;
    }

    const beacon = this.mkMat('amb-bc', '#ef4444', 0.1, '#ef4444');
    beacon.disableLighting = true;
    this.ambBeaconMat = beacon;
    const bMesh = MeshBuilder.CreateBox('amb-bmesh', { width: 0.95, height: 0.18, depth: 0.3 }, this.scene);
    bMesh.position.set(0, 2.12, 1.45);
    bMesh.material = beacon;
    bMesh.parent = van;

    this.ambWheels = [];
    for (const [wx, wz] of [
      [-1.04, 1.7],
      [1.04, 1.7],
      [-1.04, -1.65],
      [1.04, -1.65],
    ]) {
      const w = MeshBuilder.CreateCylinder(`amb-w-${wx}-${wz}`, { diameter: 0.78, height: 0.28, tessellation: 10 }, this.scene);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.39, wz);
      w.material = darkMat;
      w.parent = van;
      this.ambWheels.push(w);
    }

    return van;
  }

  private buildBodyBag(parent: TransformNode, x: number, z: number): TransformNode {
    const bag = new TransformNode('iml-body-bag', this.scene);
    bag.position.set(x, ROAD_Y + 0.18, z);
    bag.rotation.y = 0.55;
    bag.parent = parent;

    const bagMat = this.mkMat('bb-mat', '#0b0f16', 0.35);
    const zipMat = this.mkMat('bb-zip', '#94a3b8', 0.6);
    const strapMat = this.mkMat('bb-str', '#facc15', 0.15);

    const torso = MeshBuilder.CreateBox('bb-t', { width: 0.62, height: 0.3, depth: 1.92 }, this.scene);
    torso.material = bagMat;
    torso.parent = bag;

    // Slight head bump silhouette inside black bag
    const headBump = MeshBuilder.CreateBox('bb-h', { width: 0.42, height: 0.34, depth: 0.42 }, this.scene);
    headBump.position.set(0, 0.06, 0.72);
    headBump.material = bagMat;
    headBump.parent = bag;

    // Silver zipper running along center
    const zip = MeshBuilder.CreateBox('bb-z', { width: 0.04, height: 0.02, depth: 1.86 }, this.scene);
    zip.position.set(0, 0.16, 0);
    zip.material = zipMat;
    zip.parent = bag;

    // Two forensic carry straps
    for (const sz of [-0.45, 0.35]) {
      const s = MeshBuilder.CreateBox(`bb-s-${sz}`, { width: 0.66, height: 0.32, depth: 0.08 }, this.scene);
      s.position.set(0, 0.01, sz);
      s.material = strapMat;
      s.parent = bag;
    }

    return bag;
  }

  private buildPoliceHonorShrine(parent: TransformNode, x: number, z: number): TransformNode {
    const shrine = new TransformNode('pm-honor-shrine', this.scene);
    shrine.position.set(x, ROAD_Y, z);
    shrine.parent = parent;

    const woodMat = this.mkMat('hs-wood', '#4a321f', 0.1);
    const leafMat = this.mkMat('hs-leaf', '#14532d', 0.15);
    const whiteFlMat = this.mkMat('hs-flw', '#f8fafc', 0.12);
    const blueFlMat = this.mkMat('hs-flb', '#2563eb', 0.18, '#1d4ed8');
    const sashMat = this.mkMat('hs-sash', '#09090b', 0.15);
    const goldMat = this.mkMat('hs-gold', '#facc15', 0.4, '#b45309');
    const poleMat = this.mkMat('hs-pole', '#94a3b8', 0.55);
    const waxMat = this.mkMat('hs-wax', '#f1f5f9', 0.15);

    // 1. Coroa de flores (wooden tripod easel + Minecraft blocky green wreath + white/blue flowers + black LUTO sash)
    const easel = new TransformNode('hs-easel', this.scene);
    easel.rotation.y = -0.35;
    easel.parent = shrine;
    for (const ex of [-0.36, 0.36]) {
      const leg = MeshBuilder.CreateBox(`hs-leg-${ex}`, { width: 0.06, height: 1.5, depth: 0.06 }, this.scene);
      leg.position.set(ex, 0.72, 0);
      leg.rotation.z = ex < 0 ? -0.14 : 0.14;
      leg.material = woodMat;
      leg.parent = easel;
    }
    const backLeg = MeshBuilder.CreateBox('hs-leg-bk', { width: 0.06, height: 1.48, depth: 0.06 }, this.scene);
    backLeg.position.set(0, 0.68, -0.34);
    backLeg.rotation.x = 0.44;
    backLeg.material = woodMat;
    backLeg.parent = easel;

    const ringOffsets = [
      [0, 0.44], [0.3, 0.3], [0.42, 0], [0.3, -0.3],
      [0, -0.44], [-0.3, -0.3], [-0.42, 0], [-0.3, 0.3],
    ];
    ringOffsets.forEach(([ox, oy], idx) => {
      const block = MeshBuilder.CreateBox(`hs-wr-${idx}`, { width: 0.24, height: 0.24, depth: 0.14 }, this.scene);
      block.position.set(ox, 1.05 + oy, 0.09);
      block.material = leafMat;
      block.parent = easel;
      const fl = MeshBuilder.CreateBox(`hs-fl-${idx}`, { width: 0.12, height: 0.12, depth: 0.08 }, this.scene);
      fl.position.set(ox, 1.05 + oy, 0.17);
      fl.material = idx % 2 === 0 ? whiteFlMat : blueFlMat;
      fl.parent = easel;
    });
    const sash = MeshBuilder.CreateBox('hs-sash', { width: 0.16, height: 0.92, depth: 0.04 }, this.scene);
    sash.position.set(0, 1.05, 0.2);
    sash.rotation.z = 0.55;
    sash.material = sashMat;
    sash.parent = easel;
    const emblem = MeshBuilder.CreateBox('hs-emb', { width: 0.14, height: 0.14, depth: 0.05 }, this.scene);
    emblem.position.set(0, 1.05, 0.22);
    emblem.material = goldMat;
    emblem.parent = easel;

    // 2. 4 glowing vigil candles (velas) at the base of the wreath
    this.honorCandleMats = [];
    const candleOffsets = [
      [-0.56, 0.38], [-0.26, 0.48], [0.24, 0.46], [0.54, 0.36],
    ];
    candleOffsets.forEach(([cx, cz], idx) => {
      const wax = MeshBuilder.CreateBox(`hs-wax-${idx}`, { width: 0.1, height: 0.24 + (idx % 2) * 0.06, depth: 0.1 }, this.scene);
      wax.position.set(cx, 0.12 + (idx % 2) * 0.03, cz);
      wax.material = waxMat;
      wax.parent = shrine;
      const flameMat = this.mkMat(`hs-flame-${idx}`, '#fde047', 0.1, '#f97316');
      this.honorCandleMats.push(flameMat);
      const flame = MeshBuilder.CreateBox(`hs-flm-${idx}`, { width: 0.06, height: 0.1, depth: 0.06 }, this.scene);
      flame.position.set(cx, 0.28 + (idx % 2) * 0.06, cz);
      flame.material = flameMat;
      flame.parent = shrine;
    });

    // 3. Flagpole with Brazilian/PM tribute flag at HALF-MAST (meio-mastro)
    const pole = MeshBuilder.CreateBox('hs-pole', { width: 0.07, height: 3.1, depth: 0.07 }, this.scene);
    pole.position.set(-0.95, 1.55, -0.2);
    pole.material = poleMat;
    pole.parent = shrine;
    const finial = MeshBuilder.CreateBox('hs-fin', { width: 0.14, height: 0.14, depth: 0.14 }, this.scene);
    finial.position.set(-0.95, 3.14, -0.2);
    finial.material = goldMat;
    finial.parent = shrine;
    const base = MeshBuilder.CreateBox('hs-fbase', { width: 0.38, height: 0.1, depth: 0.38 }, this.scene);
    base.position.set(-0.95, 0.05, -0.2);
    base.material = sashMat;
    base.parent = shrine;

    const flag = MeshBuilder.CreateBox('hs-flag', { width: 0.92, height: 0.56, depth: 0.04 }, this.scene);
    flag.position.set(-0.46, 2.05, -0.2);
    flag.material = this.mkMat('hs-flag-m', '#15803d', 0.15, '#052e16');
    flag.parent = shrine;
    const flagDiamond = MeshBuilder.CreateBox('hs-flag-d', { width: 0.38, height: 0.38, depth: 0.05 }, this.scene);
    flagDiamond.rotation.z = Math.PI / 4;
    flagDiamond.material = goldMat;
    flagDiamond.parent = flag;
    const flagCircle = MeshBuilder.CreateBox('hs-flag-c', { width: 0.2, height: 0.2, depth: 0.06 }, this.scene);
    flagCircle.material = blueFlMat;
    flagCircle.parent = flag;
    const mournRibbon = MeshBuilder.CreateBox('hs-mrib', { width: 0.08, height: 0.42, depth: 0.05 }, this.scene);
    mournRibbon.position.set(-0.42, -0.45, 0);
    mournRibbon.material = sashMat;
    mournRibbon.parent = flag;
    this.honorFlagMesh = flag;

    return shrine;
  }

  private buildStretcher(parent: TransformNode, x: number, z: number, kind: 'samu' | 'iml'): TransformNode {
    const st = new TransformNode(`stretcher-${kind}`, this.scene);
    st.position.set(x, ROAD_Y, z);
    st.parent = parent;

    const metalMat = this.mkMat(`st-mt-${kind}`, '#cbd5e1', 0.65);
    const darkMat = this.mkMat(`st-dk-${kind}`, '#111827', 0.25);
    const mattressMat = this.mkMat(
      `st-pad-${kind}`,
      kind === 'samu' ? '#0284c7' : '#334155',
      0.15
    );
    const sheetMat = this.mkMat(`st-sh-${kind}`, '#f8fafc', 0.08);
    const orangeMat = this.mkMat(`st-or-${kind}`, '#ea580c', 0.2);

    // Top padded frame + side rails
    const deck = MeshBuilder.CreateBox(`st-deck-${kind}`, { width: 0.72, height: 0.1, depth: 2.02 }, this.scene);
    deck.position.set(0, 0.78, 0);
    deck.material = mattressMat;
    deck.parent = st;

    for (const sx of [-0.36, 0.36]) {
      const rail = MeshBuilder.CreateBox(`st-rl-${kind}-${sx}`, { width: 0.05, height: 0.18, depth: 1.68 }, this.scene);
      rail.position.set(sx, 0.89, 0);
      rail.material = kind === 'samu' ? orangeMat : metalMat;
      rail.parent = st;
    }

    // X-frame folding legs & 4 caster wheels
    for (const [lx, lz] of [
      [-0.28, -0.72],
      [0.28, -0.72],
      [-0.28, 0.72],
      [0.28, 0.72],
    ]) {
      const leg = MeshBuilder.CreateCylinder(`st-lg-${kind}-${lx}-${lz}`, { height: 0.68, diameter: 0.06, tessellation: 6 }, this.scene);
      leg.position.set(lx, 0.42, lz);
      leg.material = metalMat;
      leg.parent = st;
      const wh = MeshBuilder.CreateCylinder(`st-wh-${kind}-${lx}-${lz}`, { diameter: 0.16, height: 0.07, tessellation: 8 }, this.scene);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(lx, 0.08, lz);
      wh.material = darkMat;
      wh.parent = st;
    }

    if (kind === 'samu') {
      // Pillow + rolled blanket + IV drip pole
      const pillow = MeshBuilder.CreateBox('st-pil', { width: 0.5, height: 0.12, depth: 0.32 }, this.scene);
      pillow.position.set(0, 0.88, 0.72);
      pillow.material = sheetMat;
      pillow.parent = st;
      const ivPole = MeshBuilder.CreateCylinder('st-iv', { height: 0.95, diameter: 0.04, tessellation: 6 }, this.scene);
      ivPole.position.set(0.32, 1.25, 0.65);
      ivPole.material = metalMat;
      ivPole.parent = st;
      const ivBag = MeshBuilder.CreateBox('st-ivb', { width: 0.1, height: 0.18, depth: 0.06 }, this.scene);
      ivBag.position.set(0.32, 1.62, 0.65);
      ivBag.material = this.mkMat('st-ivbm', '#bae6fd', 0.3, '#38bdf8');
      ivBag.parent = st;
    }

    return st;
  }

  private buildMedicalBag(parent: TransformNode, x: number, z: number): TransformNode {
    const bag = new TransformNode('samu-med-bag', this.scene);
    bag.position.set(x, ROAD_Y, z);
    bag.parent = parent;
    const orangeMat = this.mkMat('mb-or', '#ea580c', 0.25);
    const whiteMat = this.mkMat('mb-wh', '#f8fafc', 0.15);
    const darkMat = this.mkMat('mb-dk', '#111827', 0.2);
    const box = MeshBuilder.CreateBox('mb-bx', { width: 0.56, height: 0.32, depth: 0.36 }, this.scene);
    box.position.set(0, 0.16, 0);
    box.material = orangeMat;
    box.parent = bag;
    const crossH = MeshBuilder.CreateBox('mb-ch', { width: 0.18, height: 0.06, depth: 0.38 }, this.scene);
    crossH.position.set(0, 0.16, 0);
    crossH.material = whiteMat;
    crossH.parent = bag;
    const crossV = MeshBuilder.CreateBox('mb-cv', { width: 0.06, height: 0.18, depth: 0.38 }, this.scene);
    crossV.position.set(0, 0.16, 0);
    crossV.material = whiteMat;
    crossV.parent = bag;
    const handle = MeshBuilder.CreateBox('mb-hd', { width: 0.22, height: 0.06, depth: 0.06 }, this.scene);
    handle.position.set(0, 0.35, 0);
    handle.material = darkMat;
    handle.parent = bag;
    return bag;
  }

  private buildForensicCones(parent: TransformNode, x: number, z: number): TransformNode {
    const grp = new TransformNode('iml-forensic-cones', this.scene);
    grp.parent = parent;
    const coneMat = this.mkMat('fc-yl', '#facc15', 0.18);
    const shellMat = this.mkMat('fc-br', '#d97706', 0.65);
    const offsets: Array<[number, number]> = [
      [-1.15, -0.95],
      [1.2, -0.6],
      [-0.75, 1.3],
      [0.95, 1.15],
    ];
    offsets.forEach(([ox, oz], idx) => {
      const marker = MeshBuilder.CreateBox(`fc-m-${idx}`, { width: 0.22, height: 0.26, depth: 0.18 }, this.scene);
      marker.position.set(x + ox, ROAD_Y + 0.13, z + oz);
      marker.rotation.y = idx * 0.8;
      marker.material = coneMat;
      marker.isPickable = false;
      marker.parent = grp;
      const casing = MeshBuilder.CreateCylinder(`fc-c-${idx}`, { height: 0.04, diameter: 0.05, tessellation: 6 }, this.scene);
      casing.rotation.z = Math.PI / 2;
      casing.position.set(x + ox + 0.16, ROAD_Y + 0.02, z + oz + 0.08);
      casing.material = shellMat;
      casing.isPickable = false;
      casing.parent = grp;
    });
    return grp;
  }

  private buildEvidenceTable(parent: TransformNode, x: number, z: number, kind: 'trafico' | 'armas' | 'assalto'): void {
    const table = new TransformNode('crime-ev-table', this.scene);
    table.position.set(x, ROAD_Y, z);
    table.parent = parent;

    const topMat = this.mkMat('ev-top', '#334155', 0.25);
    const legMat = this.mkMat('ev-leg', '#0f172a', 0.3);
    const top = MeshBuilder.CreateBox('ev-t', { width: 2.2, height: 0.1, depth: 1.1 }, this.scene);
    top.position.set(0, 0.85, 0);
    top.material = topMat;
    top.parent = table;
    for (const [lx, lz] of [
      [-0.95, -0.45],
      [0.95, -0.45],
      [-0.95, 0.45],
      [0.95, 0.45],
    ]) {
      const l = MeshBuilder.CreateBox(`ev-l-${lx}-${lz}`, { width: 0.08, height: 0.85, depth: 0.08 }, this.scene);
      l.position.set(lx, 0.425, lz);
      l.material = legMat;
      l.parent = table;
    }

    if (kind === 'trafico') {
      const whiteBrick = this.mkMat('ev-coke', '#f8fafc', 0.1);
      const greenBrick = this.mkMat('ev-weed', '#15803d', 0.1);
      const tapeMat = this.mkMat('ev-tape', '#ca8a04', 0.2);
      const cashMat = this.mkMat('ev-cash', '#22c55e', 0.1);
      const scaleMat = this.mkMat('ev-sc', '#94a3b8', 0.5);
      for (let i = 0; i < 4; i++) {
        const b = MeshBuilder.CreateBox(`ev-wb-${i}`, { width: 0.34, height: 0.16, depth: 0.22 }, this.scene);
        b.position.set(-0.7 + (i % 2) * 0.38, 0.98 + Math.floor(i / 2) * 0.17, -0.2);
        b.material = whiteBrick;
        b.parent = table;
      }
      for (let i = 0; i < 3; i++) {
        const g = MeshBuilder.CreateBox(`ev-gb-${i}`, { width: 0.36, height: 0.18, depth: 0.24 }, this.scene);
        g.position.set(0.05 + i * 0.25, 0.99, 0.22);
        g.material = greenBrick;
        g.parent = table;
        const t = MeshBuilder.CreateBox(`ev-gt-${i}`, { width: 0.1, height: 0.19, depth: 0.25 }, this.scene);
        t.position.set(0.05 + i * 0.25, 0.99, 0.22);
        t.material = tapeMat;
        t.parent = table;
      }
      const scale = MeshBuilder.CreateBox('ev-scale', { width: 0.34, height: 0.08, depth: 0.34 }, this.scene);
      scale.position.set(0.76, 0.94, -0.22);
      scale.material = scaleMat;
      scale.parent = table;
      const cash = MeshBuilder.CreateBox('ev-cashb', { width: 0.3, height: 0.16, depth: 0.2 }, this.scene);
      cash.position.set(-0.65, 0.98, 0.26);
      cash.material = cashMat;
      cash.parent = table;
    } else if (kind === 'armas') {
      const gunMat = this.mkMat('ev-gun', '#18181b', 0.45);
      const woodMat = this.mkMat('ev-wd', '#92400e', 0.18);
      const crateMat = this.mkMat('ev-cr', '#3f6212', 0.2);
      // 2 Rifles
      for (const rz of [-0.28, -0.04]) {
        const r = MeshBuilder.CreateBox(`ev-rf-${rz}`, { width: 1.05, height: 0.12, depth: 0.08 }, this.scene);
        r.position.set(-0.35, 0.96, rz);
        r.material = gunMat;
        r.parent = table;
        const m = MeshBuilder.CreateBox(`ev-rm-${rz}`, { width: 0.1, height: 0.12, depth: 0.18 }, this.scene);
        m.position.set(-0.32, 0.94, rz + 0.1);
        m.material = gunMat;
        m.parent = table;
      }
      // Shotgun with wood stock
      const sg = MeshBuilder.CreateBox('ev-sg', { width: 0.95, height: 0.1, depth: 0.08 }, this.scene);
      sg.position.set(-0.4, 0.95, 0.28);
      sg.material = woodMat;
      sg.parent = table;
      // 2 Pistols + ammo crate
      for (const pz of [-0.24, 0.1]) {
        const p = MeshBuilder.CreateBox(`ev-ps-${pz}`, { width: 0.28, height: 0.06, depth: 0.16 }, this.scene);
        p.position.set(0.45, 0.93, pz);
        p.material = gunMat;
        p.parent = table;
      }
      const crate = MeshBuilder.CreateBox('ev-crate', { width: 0.46, height: 0.26, depth: 0.34 }, this.scene);
      crate.position.set(0.78, 1.03, 0.0);
      crate.material = crateMat;
      crate.parent = table;
    } else {
      // Dropped robbery bag + cash stacks
      const bag = MeshBuilder.CreateBox('ev-bag', { width: 0.65, height: 0.42, depth: 0.45 }, this.scene);
      bag.position.set(-0.2, 1.11, 0);
      bag.material = this.mkMat('ev-bagm', '#111827', 0.15);
      bag.parent = table;
      const cash = MeshBuilder.CreateBox('ev-cb', { width: 0.34, height: 0.16, depth: 0.22 }, this.scene);
      cash.position.set(0.45, 0.98, 0.08);
      cash.material = this.mkMat('ev-cash2', '#22c55e', 0.1);
      cash.parent = table;
    }
  }

  private drawFallbackSnapshot(
    type: CrimeType,
    streetName: string,
    headline: string,
    wantedClothes?: string
  ): string | undefined {
    if (typeof document === 'undefined') return undefined;
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 270;
    const ctx = c.getContext('2d');
    if (!ctx) return undefined;

    // Stylized in-game night street news frame
    const sky = ctx.createLinearGradient(0, 0, 0, 150);
    sky.addColorStop(0, '#020617');
    sky.addColorStop(1, '#1e293b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 480, 150);
    // City silhouettes
    ctx.fillStyle = '#0f172a';
    for (let x = 0; x < 480; x += 58) {
      const h = 42 + ((x * 37) % 62);
      ctx.fillRect(x, 150 - h, 50, h);
    }
    // Asphalt road
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 150, 480, 120);
    // Red/blue police glow
    const gr = ctx.createRadialGradient(130, 145, 8, 130, 145, 130);
    gr.addColorStop(0, 'rgba(239,68,68,0.65)');
    gr.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 40, 320, 220);

    // Police car silhouette
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(42, 138, 118, 36);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(42, 152, 118, 10);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(88, 128, 22, 10);

    if (type === 'homicidio' || type === 'tiroteio') {
      // Blood pool + fallen victim silhouette
      ctx.fillStyle = 'rgba(127,29,29,0.92)';
      ctx.beginPath();
      ctx.ellipse(275, 206, 62, 22, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(236, 192, 68, 16);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(256, 190, 26, 18);
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.arc(312, 198, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'trafico') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(225, 160, 135, 16);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(238, 146, 30, 14);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(278, 146, 32, 14);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(320, 148, 24, 12);
    } else if (type === 'armas') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(220, 160, 145, 16);
      ctx.fillStyle = '#111827';
      ctx.fillRect(232, 150, 76, 8);
      ctx.fillRect(318, 148, 24, 10);
      ctx.fillStyle = '#3f6212';
      ctx.fillRect(344, 140, 20, 20);
    } else if (type === 'procurado') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(190, 56, 100, 135);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.strokeRect(190, 56, 100, 135);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PROCURADO', 240, 82);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText((wantedClothes ?? 'Suspeito em fuga').slice(0, 22), 240, 168);
    }

    // Yellow police tape
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 224, 480, 16);
    ctx.fillStyle = '#111827';
    for (let x = -10; x < 490; x += 26) {
      ctx.fillRect(x, 224, 10, 16);
    }

    // Camera overlay stamp
    ctx.fillStyle = 'rgba(220,38,38,0.9)';
    ctx.fillRect(12, 12, 92, 24);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('● CAM 14 HD', 18, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(12, 244, 456, 20);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`${streetName.toUpperCase()} — ${headline.slice(0, 40)}`, 18, 258);

    return c.toDataURL('image/jpeg', 0.78);
  }

  private captureSceneSnapshot(
    spot: CrimeSpot,
    type: CrimeType,
    headline: string,
    wantedClothes?: string
  ): void {
    const applyFallback = () => {
      if (!this.report || this.report.type !== type) return;
      const fb = this.drawFallbackSnapshot(type, spot.streetName, headline, wantedClothes);
      if (fb) {
        this.report = { ...this.report, snapshotUrl: fb };
        this.onReportChange?.(this.report);
      }
    };

    // Immediate stylish preview so TV is never empty while offscreen snapshot renders
    applyFallback();

    if (type === 'procurado') return;
    const engine = this.scene.getEngine();
    if (!engine) return;
    const caseId = this.caseCounter;
    try {
      if (this.broadcastStageNode) this.broadcastStageNode.setEnabled(true);
      const snapCam = new FreeCamera('crime-snap-cam', new Vector3(spot.x + 5.8, ROAD_Y + 3.2, spot.z + 5.2), this.scene);
      snapCam.minZ = 0.2;
      snapCam.maxZ = 420;
      snapCam.setTarget(new Vector3(spot.x, ROAD_Y + 0.65, spot.z));
      snapCam.fov = 0.85;
      snapCam.computeWorldMatrix();
      snapCam.getViewMatrix(true);
      snapCam.getProjectionMatrix(true);
      Tools.CreateScreenshotUsingRenderTarget(
        engine,
        snapCam,
        { width: 420, height: 236 },
        (dataUrl) => {
          snapCam.dispose();
          if (this.broadcastStageNode) this.broadcastStageNode.setEnabled(false);
          if (this.disposed || !this.report || this.report.id !== caseId) return;
          if (!dataUrl || dataUrl.length < 1000) return;
          // Guard against solid-blue/blank sky-only WebGL frames overwriting the stylized preview
          const probe = new Image();
          probe.onload = () => {
            if (this.disposed || !this.report || this.report.id !== caseId) return;
            try {
              const pc = document.createElement('canvas');
              pc.width = 42;
              pc.height = 24;
              const pctx = pc.getContext('2d');
              if (!pctx) return;
              pctx.drawImage(probe, 0, 0, 42, 24);
              const px = pctx.getImageData(0, 0, 42, 24).data;
              const r0 = px[0];
              const g0 = px[1];
              const b0 = px[2];
              let varied = false;
              for (let i = 4; i < px.length; i += 28) {
                if (
                  Math.abs(px[i] - r0) > 10 ||
                  Math.abs(px[i + 1] - g0) > 10 ||
                  Math.abs(px[i + 2] - b0) > 10
                ) {
                  varied = true;
                  break;
                }
              }
              if (varied) {
                this.report = { ...this.report, snapshotUrl: dataUrl };
                this.onReportChange?.(this.report);
              }
            } catch {
              // keep fallback snapshot
            }
          };
          probe.src = dataUrl;
        },
        'image/jpeg',
        0.78
      );
    } catch {
      // Keep fallback snapshot safely on weak mobile GPUs
    }
  }

  private pickCrimeType(): CrimeType {
    const pool: CrimeType[] = ['homicidio', 'tiroteio', 'trafico', 'armas', 'assalto'];
    let idx = Math.floor(Math.random() * pool.length);
    if (idx === this.lastTypeIdx) idx = (idx + 1) % pool.length;
    this.lastTypeIdx = idx;
    return pool[idx];
  }

  public triggerWantedBroadcast(clothesDesc: string, streetName = 'Região Central'): void {
    this.wantedBroadcastTimer = 65;
    this.caseCounter += 1;
    const reporterName = REPORTER_NAMES[Math.floor(Math.random() * REPORTER_NAMES.length)];
    const timeLabel = this.getTimeLabel?.() ?? 'Agora';
    const script = generateNewsScript({
      type: 'procurado',
      streetName,
      victimName: 'Suspeito',
      witnessed: true,
      wantedClothes: clothesDesc,
    });
    const reporterLines = script.reporterLines;
    this.reporterLineIdx = 0;
    this.reporterLineTimer = 6.5;
    const fallbackImg = this.drawFallbackSnapshot('procurado', streetName, 'FUGITIVO PROCURADO', clothesDesc);
    this.report = {
      id: this.caseCounter,
      active: true,
      type: 'procurado',
      phase: 'broadcast',
      streetName,
      victimName: 'Polícia Militar — 7º BPM',
      reporterName,
      headline: `PROCURADO: FUGITIVO ESCAPA DA POLÍCIA`,
      detail: `Um suspeito conseguiu fugir de uma abordagem e despistar os policiais que procuraram em várias casas próximas. Características: ${clothesDesc}. Caso aviste, acione imediatamente o 190.`,
      reporterLine: reporterLines[0],
      reporterLines,
      snapshotUrl: fallbackImg,
      wantedClothes: clothesDesc,
      suspectDesc: clothesDesc,
      crimesList: ['ROUBO', 'ASSALTO', 'FUGA DA POLÍCIA'],
      wantedReward: 100000,
      victimAlive: false,
      timeLabel,
      x: this.lastPlayerPos.x,
      z: this.lastPlayerPos.z,
    };
    this.onReportChange?.(this.report);
    this.onToast?.('📺 Seu retrato e descrição de roupa apareceram no Canal 14 como PROCURADO!');
  }

  public markCustomVictimFinishedOff(victimName?: string): void {
    if (!this.report || !this.report.active || !this.currentSpot) return;
    let matchedExtra = false;
    if (victimName) {
      const ex = this.extraVictims.find((v) => v.name === victimName && v.wounded);
      if (ex) {
        ex.wounded = false;
        ex.node.position.y = ROAD_Y + 0.14;
        matchedExtra = true;
      }
    }
    if (!matchedExtra && !this.victimWounded && !this.report.victimWounded) return;
    if (!matchedExtra) this.victimWounded = false;
    const anyStillWounded = this.victimWounded || this.extraVictims.some((v) => v.wounded);
    const vName = victimName || this.report.victimName;
    const count = this.report.victimCount ?? (1 + this.extraVictims.length);
    const isPol = Boolean(this.report.victimIsPolice);
    const lines = generatePhaseReporterLines('finished_off', this.currentSpot.streetName, vName, count, isPol);
    this.report = {
      ...this.report,
      victimWounded: anyStillWounded,
      victimAlive: false,
      headline: isPol
        ? 'LUTO • POLICIAL MILITAR EXECUTADO EM SERVIÇO'
        : count >= 2
          ? `VÍTIMAS EXECUTADAS • ${count} MORTES`
          : 'VÍTIMA EXECUTADA COM NOVOS DISPAROS',
      reporterLines: lines,
      reporterLine: lines[0],
    };
    this.reporterLineIdx = 0;
    this.reporterLineTimer = 5.5;
    if (isPol && !anyStillWounded && !this.pendingHonorMeta && !this.honorGuardA) {
      this.pendingHonorTimer = 4.5;
      this.pendingHonorMeta = {
        x: this.currentSpot.x,
        z: this.currentSpot.z,
        rankLabel: this.report.policeRankLabel || 'PM • 7º BPM',
      };
      this.honorArrived = false;
    }
    if (this.report.phase === 'ambulance_treating' && !anyStillWounded) {
      this.report = { ...this.report, phase: 'pronounced_dead' };
      this.ambPhaseTimer = 0;
    }
    this.onReportChange?.(this.report);
  }

  public triggerCustomCrimeScene(opts: {
    type: 'homicidio' | 'assalto' | 'tiroteio';
    x: number;
    z: number;
    streetName: string;
    victimName: string;
    witnessed: boolean;
    clothesDesc?: string;
    victimWounded?: boolean;
    victimIsPolice?: boolean;
    incidentId?: string;
    realWitnesses?: RealWitnessRecord[];
  }): void {
    const { type, x, z, streetName, witnessed, clothesDesc, victimWounded, victimIsPolice = false } = opts;
    const hasBody = type === 'homicidio' || type === 'tiroteio';
    if (opts.incidentId) this.activeIncidentId = opts.incidentId;

    // MULTI-VICTIM SUPPORT: Killing/shooting 2+ people adds them to the existing scene instead of wiping Victim #1!
    if (
      hasBody &&
      this.activeNode &&
      this.currentSpot &&
      this.report?.active &&
      (this.report.type === 'homicidio' || this.report.type === 'tiroteio') &&
      Math.hypot(x - this.currentSpot.x, z - this.currentSpot.z) < 55
    ) {
      const grp = this.activeNode;
      const vIdx = this.extraVictims.length + 2;
      const bloodTex = this.makeBloodTexture();
      const bloodMat = new StandardMaterial(`crime-blood-ex-${vIdx}`, this.scene);
      bloodMat.diffuseTexture = bloodTex;
      bloodMat.useAlphaFromDiffuseTexture = true;
      bloodMat.specularColor = new Color3(0.35, 0.08, 0.08);
      bloodMat.zOffset = -3;
      this.activeMats.push(bloodMat);

      const bloodPlane = MeshBuilder.CreateDisc(`crime-blood-pool-ex-${vIdx}`, { radius: 1.9, tessellation: 16 }, this.scene);
      bloodPlane.rotation.x = Math.PI / 2;
      bloodPlane.position.set(x, ROAD_Y + 0.016, z);
      bloodPlane.material = bloodMat;
      bloodPlane.isPickable = false;
      bloodPlane.parent = grp;
      this.bloodDiscs.push(bloodPlane);
      this.bloodMats.push(bloodMat);

      const vic = new TransformNode(`crime-victim-ex-${vIdx}`, this.scene);
      vic.position.set(x, ROAD_Y + 0.14, z);
      vic.rotation.set(Math.PI / 2, 0.4 + vIdx * 0.7, 0);
      vic.parent = grp;

      const vTorso = MeshBuilder.CreateBox(`vic-tex-${vIdx}`, { width: 0.46, height: 0.62, depth: 0.22 }, this.scene);
      vTorso.material = this.mkMat(`vic-shex-${vIdx}`, victimIsPolice ? '#1e3a8a' : '#cbd5e1');
      vTorso.parent = vic;
      const vStain = MeshBuilder.CreateBox(`vic-stex-${vIdx}`, { width: 0.34, height: 0.38, depth: 0.24 }, this.scene);
      vStain.position.set(0.03, 0.05, 0);
      vStain.material = this.mkMat(`vic-blex-${vIdx}`, '#7f1d1d', 0.28);
      vStain.parent = vic;
      const vHead = MeshBuilder.CreateBox(`vic-hex-${vIdx}`, { width: 0.36, height: 0.36, depth: 0.36 }, this.scene);
      vHead.position.set(0.04, 0.5, 0);
      vHead.material = this.mkMat(`vic-skex-${vIdx}`, '#d4a373');
      vHead.parent = vic;

      const bag = this.buildBodyBag(grp, x, z);
      bag.setEnabled(false);

      this.extraVictims.push({
        name: opts.victimName,
        node: vic,
        bagNode: bag,
        x,
        z,
        wounded: Boolean(victimWounded),
      });

      const prevNames = this.report.victimNames?.length ? this.report.victimNames : [this.report.victimName];
      const nextNames = [...prevNames, opts.victimName];
      const nextCount = nextNames.length;
      const anyWounded = this.victimWounded || this.extraVictims.some((v) => v.wounded);

      const script = generateNewsScript({
        type: 'tiroteio',
        streetName: this.currentSpot.streetName,
        victimName: opts.victimName,
        victimNames: nextNames,
        victimCount: nextCount,
        victimWounded: anyWounded,
        witnessed,
        wantedClothes: clothesDesc,
      });

      const headline =
        nextCount === 2
          ? 'DUPLO HOMICÍDIO NA CIDADE'
          : nextCount === 3
            ? 'TRIPLO HOMICÍDIO NA CIDADE'
            : `CHACINA • ${nextCount} VÍTIMAS`;

      this.report = {
        ...this.report,
        type: 'tiroteio',
        victimNames: nextNames,
        victimCount: nextCount,
        victimWounded: anyWounded,
        headline,
        detail: script.reporterLines[0],
        reporterLines: script.reporterLines,
        reporterLine: script.reporterLines[0],
        delegadoName: script.delegadoName,
        delegadoGender: script.delegadoGender,
        delegadoInterviewLines: script.delegadoInterviewLines,
        samuDoctorName: script.samuDoctorName,
        samuGender: script.samuGender,
        samuInterviewLines: script.samuInterviewLines,
        imlExpertName: script.imlExpertName,
        imlGender: script.imlGender,
        imlInterviewLines: script.imlInterviewLines,
        wantedClothes: witnessed && clothesDesc ? clothesDesc : this.report.wantedClothes,
        suspectDesc: witnessed && clothesDesc ? clothesDesc : this.report.suspectDesc,
        crimesList: [headline, 'TIROTEIO'],
      };
      this.reporterLineIdx = 0;
      this.reporterLineTimer = 6.0;
      this.onReportChange?.(this.report);
      this.onToast?.(`📺 Canal 14 atualizou para ${headline}!`);
      return;
    }

    this.clearActiveScene(true);
    const spot: CrimeSpot = {
      x,
      z,
      streetName,
      carOffsetX: 0,
      carOffsetZ: -6.2,
      carYaw: 0,
      imlApproachX: x,
      imlApproachZ: z + 24,
      imlStopX: x,
      imlStopZ: z + 6.2,
      imlYaw: Math.PI,
    };
    this.currentSpot = spot;
    this.victimWounded = Boolean(victimWounded);
    this.caseCounter += 1;

    const grp = new TransformNode(`crime-scene-player-${this.caseCounter}`, this.scene);
    grp.parent = this.root;
    this.activeNode = grp;
    this.muzzleNodes = [];
    this.broadcastStageNode = this.buildBroadcastStage(grp, spot);
    if (hasBody) {
      const bloodTex = this.makeBloodTexture();
      const bloodMat = new StandardMaterial('crime-blood-mat-p', this.scene);
      bloodMat.diffuseTexture = bloodTex;
      bloodMat.useAlphaFromDiffuseTexture = true;
      bloodMat.specularColor = new Color3(0.35, 0.08, 0.08);
      bloodMat.zOffset = -3;
      this.activeMats.push(bloodMat);

      const bloodPlane = MeshBuilder.CreateDisc('crime-blood-pool-p', { radius: 2.0, tessellation: 18 }, this.scene);
      bloodPlane.rotation.x = Math.PI / 2;
      bloodPlane.position.set(x, ROAD_Y + 0.015, z);
      bloodPlane.material = bloodMat;
      bloodPlane.isPickable = false;
      bloodPlane.parent = grp;
      this.bloodDiscs.push(bloodPlane);
      this.bloodMats.push(bloodMat);

      const vic = new TransformNode('crime-victim-p', this.scene);
      vic.position.set(x, ROAD_Y + 0.14, z);
      vic.rotation.set(Math.PI / 2, 0.55, 0);
      vic.parent = grp;
      this.victimNode = vic;

      const vTorso = MeshBuilder.CreateBox('vic-tp', { width: 0.46, height: 0.62, depth: 0.22 }, this.scene);
      vTorso.material = this.mkMat('vic-shp', victimIsPolice ? '#1e3a8a' : '#e2e8f0');
      vTorso.parent = vic;
      const vStain = MeshBuilder.CreateBox('vic-stp', { width: 0.34, height: 0.38, depth: 0.24 }, this.scene);
      vStain.position.set(0.03, 0.05, 0);
      vStain.material = this.mkMat('vic-blp', '#7f1d1d', 0.28);
      vStain.parent = vic;
      const vHead = MeshBuilder.CreateBox('vic-hp', { width: 0.36, height: 0.36, depth: 0.36 }, this.scene);
      vHead.position.set(0.04, 0.5, 0);
      vHead.material = this.mkMat('vic-skp', '#d4a373');
      vHead.parent = vic;

      this.bodyBagNode = this.buildBodyBag(grp, x, z);
      this.bodyBagNode.setEnabled(false);
    }

    const script = generateNewsScript({
      type,
      streetName,
      victimName: opts.victimName,
      victimWounded: Boolean(victimWounded),
      victimIsPolice,
      witnessed,
      wantedClothes: clothesDesc,
    });

    // NO instant popping in! Delegado and family arrive walking from down the street!
    if (hasBody) {
      this.pendingDelTimer = 7.5;
      this.pendingDelMeta = {
        x,
        z,
        roleLabel: script.delegadoGender === 'f' ? 'Delegada da Polícia Civil' : 'Delegado da Polícia Civil',
      };
      this.delTech = null;
      this.delArrived = false;
    }
    if (hasBody && script.hasFamilyOnScene) {
      this.pendingFamTimer = 13.5;
      this.pendingFamMeta = {
        x,
        z,
        gender: script.familyGender,
        roleLabel: script.familyRoleLabel,
      };
      this.famTech = null;
      this.famArrived = false;
    }

    const reporterName = REPORTER_NAMES[Math.floor(Math.random() * REPORTER_NAMES.length)];
    const timeLabel = this.getTimeLabel?.() ?? 'Agora';
    const knownText = witnessed && clothesDesc ? `Suspeito: ${clothesDesc}` : 'Autor desconhecido';

    const POLICE_RANKS = ['Sd. PM', 'Cb. PM', '3º Sgt. PM', '2º Sgt. PM', 'Ten. PM'];
    const policeRankLabel = victimIsPolice
      ? `${POLICE_RANKS[Math.floor(Math.random() * POLICE_RANKS.length)]} • 7º BPM`
      : undefined;

    if (hasBody && victimIsPolice && !victimWounded) {
      this.pendingHonorTimer = 9.5;
      this.pendingHonorMeta = {
        x,
        z,
        rankLabel: policeRankLabel || 'PM • 7º BPM',
      };
      this.honorGuardA = null;
      this.honorGuardB = null;
      this.honorArrived = false;
    }

    const headline = victimIsPolice
      ? victimWounded
        ? 'POLICIAL MILITAR BALEADO EM SERVIÇO'
        : 'LUTO • POLICIAL MILITAR MORTO EM SERVIÇO'
      : type === 'assalto'
        ? 'ASSALTO À MÃO ARMADA'
        : victimWounded
          ? 'TENTATIVA DE HOMICÍDIO • VÍTIMA RESPIRA'
          : type === 'tiroteio'
            ? 'TROCA DE TIROS'
            : 'HOMICÍDIO';

    const detail = script.reporterLines[0];

    // Give time for delegado + family to walk in naturally before SAMU arrives!
    this.activeTimeLeft = hasBody ? 32 : 55;
    this.reporterLineIdx = 0;
    this.reporterLineTimer = 6.5;

    const isAliveVictim = type === 'assalto';
    const victimGender: 'm' | 'f' = /\b(maria|ana|camila|larissa|sofia|aline|fernanda|amanda|carolina|patr[ií]cia|bruna|mariana|bianca|beatriz|juliana|helena|rosa|marlene|tereza|laura|manuela|isabela|dona)\b/i.test(
      opts.victimName
    )
      ? 'f'
      : 'm';

    const fallbackImg = this.drawFallbackSnapshot(type, streetName, headline, knownText);
    this.report = {
      id: this.caseCounter,
      active: true,
      type,
      phase: 'active',
      streetName,
      victimName: opts.victimName,
      victimNames: [opts.victimName],
      victimCount: 1,
      victimAlive: isAliveVictim,
      victimWounded: Boolean(victimWounded),
      victimIsPolice,
      policeRankLabel,
      victimGender,
      victimInterviewLines: script.victimInterviewLines,
      hasFamilyOnScene: hasBody ? script.hasFamilyOnScene : false,
      familyRoleLabel: hasBody && script.hasFamilyOnScene ? script.familyRoleLabel : undefined,
      familyName: hasBody && script.hasFamilyOnScene ? script.familyName : undefined,
      familyGender: hasBody && script.hasFamilyOnScene ? script.familyGender : undefined,
      familyInterviewLines: hasBody && script.hasFamilyOnScene ? script.familyInterviewLines : undefined,
      victimBackground: script.victimBackground,
      delegadoName: script.delegadoName,
      delegadoGender: script.delegadoGender,
      delegadoInterviewLines: script.delegadoInterviewLines,
      samuDoctorName: script.samuDoctorName,
      samuGender: script.samuGender,
      samuInterviewLines: script.samuInterviewLines,
      imlExpertName: script.imlExpertName,
      imlGender: script.imlGender,
      imlInterviewLines: script.imlInterviewLines,
      reporterName,
      headline,
      detail,
      reporterLine: script.reporterLines[0],
      reporterLines: script.reporterLines,
      snapshotUrl: fallbackImg,
      wantedClothes: witnessed && clothesDesc ? clothesDesc : undefined,
      suspectDesc: witnessed && clothesDesc ? clothesDesc : undefined,
      crimesList:
        type === 'assalto'
          ? ['ASSALTO À MÃO ARMADA', 'ROUBO']
          : victimWounded
            ? ['TENTATIVA DE HOMICÍDIO']
            : type === 'tiroteio'
              ? ['DISPARO DE ARMA', 'HOMICÍDIO']
              : ['HOMICÍDIO'],
      wantedReward: 100000,
      timeLabel,
      x,
      z,
      incidentId: opts.incidentId,
      realWitnessName: opts.realWitnesses && opts.realWitnesses.length > 0 ? opts.realWitnesses[0].name : undefined,
      realWitnessGender: opts.realWitnesses && opts.realWitnesses.length > 0 ? opts.realWitnesses[0].gender : undefined,
      realWitnessLines: opts.realWitnesses && opts.realWitnesses.length > 0 ? [opts.realWitnesses[0].statement] : undefined,
    };

    this.onReportChange?.(this.report);
    this.captureSceneSnapshot(spot, type, headline);
    this.onToast?.(
      witnessed
        ? `📺 Plantão Canal 14 noticiou o crime com sua descrição!`
        : `📺 Plantão Canal 14 noticiou o crime — autor desconhecido!`
    );
  }

  public triggerCrimeSceneNow(forcedType?: CrimeType): void {
    this.clearActiveScene(true);
    let idx = Math.floor(Math.random() * CRIME_SPOTS.length);
    if (idx === this.lastSpotIdx) idx = (idx + 1) % CRIME_SPOTS.length;
    this.lastSpotIdx = idx;
    const spot = CRIME_SPOTS[idx];
    this.currentSpot = spot;

    const type: CrimeType = forcedType ?? this.pickCrimeType();
    const victimName = VICTIM_NAMES[Math.floor(Math.random() * VICTIM_NAMES.length)];
    const suspectName = SUSPECT_NAMES[Math.floor(Math.random() * SUSPECT_NAMES.length)];
    const reporterName = REPORTER_NAMES[Math.floor(Math.random() * REPORTER_NAMES.length)];
    this.caseCounter += 1;

    const grp = new TransformNode(`crime-scene-${this.caseCounter}`, this.scene);
    grp.parent = this.root;
    this.activeNode = grp;
    this.muzzleNodes = [];
    this.broadcastStageNode = this.buildBroadcastStage(grp, spot);

    const hasBody = type === 'homicidio' || type === 'tiroteio';
    this.victimWounded = hasBody && Math.random() < 0.42;

    if (hasBody) {
      // Blood pool & fallen victim
      const bloodTex = this.makeBloodTexture();
      const bloodMat = new StandardMaterial('crime-blood-mat', this.scene);
      bloodMat.diffuseTexture = bloodTex;
      bloodMat.useAlphaFromDiffuseTexture = true;
      bloodMat.specularColor = new Color3(0.35, 0.08, 0.08);
      bloodMat.zOffset = -3;
      this.activeMats.push(bloodMat);

      const bloodPlane = MeshBuilder.CreateDisc('crime-blood-pool', { radius: 2.15, tessellation: 20 }, this.scene);
      bloodPlane.rotation.x = Math.PI / 2;
      bloodPlane.position.set(spot.x, ROAD_Y + 0.015, spot.z);
      bloodPlane.material = bloodMat;
      bloodPlane.isPickable = false;
      bloodPlane.parent = grp;
      this.bloodDiscs.push(bloodPlane);
      this.bloodMats.push(bloodMat);

      const vic = new TransformNode('crime-victim', this.scene);
      vic.position.set(spot.x, ROAD_Y + 0.14, spot.z);
      vic.rotation.set(Math.PI / 2, 0.55, 0);
      vic.parent = grp;
      this.victimNode = vic;

      const vShirt = this.mkMat('vic-sh', '#e2e8f0');
      const vBlood = this.mkMat('vic-bl', '#7f1d1d', 0.28);
      const vPants = this.mkMat('vic-pt', '#1e293b');
      const vSkin = this.mkMat('vic-sk', '#d4a373');
      const vTorso = MeshBuilder.CreateBox('vic-t', { width: 0.46, height: 0.62, depth: 0.22 }, this.scene);
      vTorso.material = vShirt;
      vTorso.parent = vic;
      const vStain = MeshBuilder.CreateBox('vic-st', { width: 0.34, height: 0.38, depth: 0.24 }, this.scene);
      vStain.position.set(0.03, 0.05, 0);
      vStain.material = vBlood;
      vStain.parent = vic;
      const vHead = MeshBuilder.CreateBox('vic-h', { width: 0.36, height: 0.36, depth: 0.36 }, this.scene);
      vHead.position.set(0.04, 0.5, 0);
      vHead.rotation.z = 0.32;
      vHead.material = vSkin;
      vHead.parent = vic;
      const vHeadBlood = MeshBuilder.CreateBox('vic-hb', { width: 0.2, height: 0.18, depth: 0.38 }, this.scene);
      vHeadBlood.position.set(0.11, 0.52, 0);
      vHeadBlood.material = vBlood;
      vHeadBlood.parent = vic;
      const vLegL = MeshBuilder.CreateBox('vic-ll', { width: 0.2, height: 0.66, depth: 0.2 }, this.scene);
      vLegL.position.set(-0.15, -0.62, 0);
      vLegL.rotation.z = -0.18;
      vLegL.material = vPants;
      vLegL.parent = vic;
      const vLegR = MeshBuilder.CreateBox('vic-lr', { width: 0.2, height: 0.66, depth: 0.2 }, this.scene);
      vLegR.position.set(0.15, -0.62, 0);
      vLegR.rotation.z = 0.25;
      vLegR.material = vPants;
      vLegR.parent = vic;
      const vArmL = MeshBuilder.CreateBox('vic-al', { width: 0.16, height: 0.56, depth: 0.16 }, this.scene);
      vArmL.position.set(-0.42, 0.12, 0);
      vArmL.rotation.z = 0.85;
      vArmL.material = vShirt;
      vArmL.parent = vic;
      const vArmR = MeshBuilder.CreateBox('vic-ar', { width: 0.16, height: 0.56, depth: 0.16 }, this.scene);
      vArmR.position.set(0.42, -0.04, 0);
      vArmR.rotation.z = -0.65;
      vArmR.material = vBlood;
      vArmR.parent = vic;

      // Pre-create hidden black body bag (revealed when IML arrives and bags the body!)
      const bag = this.buildBodyBag(grp, spot.x, spot.z);
      bag.setEnabled(false);
      this.bodyBagNode = bag;
    } else {
      // Evidence table + handcuffed suspect
      const evKind: 'trafico' | 'armas' | 'assalto' =
        type === 'trafico' || type === 'armas' ? type : 'assalto';
      this.buildEvidenceTable(grp, spot.x, spot.z, evKind);
      const susp = this.buildSimplePerson('crime-suspect', grp, spot.x - 1.35, spot.z + 0.9, Math.PI * 0.35, {
        shirtHex: type === 'trafico' ? '#7c3aed' : type === 'armas' ? '#27272a' : '#dc2626',
        pantsHex: '#1e293b',
        skinHex: '#c68642',
        hairHex: '#09090b',
        handcuffed: true,
      });
      this.addBubble(
        susp.root,
        'csusp',
        2.25,
        type === 'trafico'
          ? ['Isso aí não é meu, chefe!', 'Perdi tudo na blitz...']
          : type === 'armas'
            ? ['Comprei pra proteção...', 'Vou responder no juiz!']
            : ['Foi só um erro, seu guarda!'],
        '#f59e0b'
      );
    }

    // Police yellow tape perimeter
    const tapeTex = this.makeTapeTexture();
    const tapeMat = new StandardMaterial('crime-tape-mat', this.scene);
    tapeMat.diffuseTexture = tapeTex;
    tapeMat.emissiveColor = new Color3(0.18, 0.14, 0.02);
    tapeMat.backFaceCulling = false;
    this.activeMats.push(tapeMat);
    const postMat = this.mkMat('crime-post-y', '#facc15', 0.2);
    const baseMat = this.mkMat('crime-post-b', '#111827', 0.2);

    const corners: [number, number][] = [
      [spot.x - TAPE_HALF, spot.z - TAPE_HALF],
      [spot.x + TAPE_HALF, spot.z - TAPE_HALF],
      [spot.x + TAPE_HALF, spot.z + TAPE_HALF],
      [spot.x - TAPE_HALF, spot.z + TAPE_HALF],
    ];
    for (let i = 0; i < 4; i++) {
      const [cx, cz] = corners[i];
      const base = MeshBuilder.CreateCylinder(`cp-b-${i}`, { diameter: 0.36, height: 0.08, tessellation: 10 }, this.scene);
      base.position.set(cx, ROAD_Y + 0.04, cz);
      base.material = baseMat;
      base.parent = grp;
      const post = MeshBuilder.CreateCylinder(`cp-p-${i}`, { diameter: 0.12, height: 1.25, tessellation: 10 }, this.scene);
      post.position.set(cx, ROAD_Y + 0.66, cz);
      post.material = postMat;
      post.parent = grp;
      const [nx, nz] = corners[(i + 1) % 4];
      const len = Math.hypot(nx - cx, nz - cz);
      const midX = (cx + nx) * 0.5;
      const midZ = (cz + nz) * 0.5;
      const yaw = Math.atan2(nx - cx, nz - cz);
      for (const ty of [0.76, 1.12]) {
        const rib = MeshBuilder.CreatePlane(`ct-r-${i}-${ty}`, { width: len, height: 0.14 }, this.scene);
        rib.position.set(midX, ROAD_Y + ty, midZ);
        rib.rotation.y = yaw + Math.PI / 2;
        rib.material = tapeMat;
        rib.isPickable = false;
        rib.parent = grp;
      }
    }

    const t = 0.14;
    this.tapeColliders = [
      { minX: spot.x - TAPE_HALF, maxX: spot.x + TAPE_HALF, minY: 6.0, maxY: 7.8, minZ: spot.z - TAPE_HALF - t, maxZ: spot.z - TAPE_HALF + t },
      { minX: spot.x - TAPE_HALF, maxX: spot.x + TAPE_HALF, minY: 6.0, maxY: 7.8, minZ: spot.z + TAPE_HALF - t, maxZ: spot.z + TAPE_HALF + t },
      { minX: spot.x - TAPE_HALF - t, maxX: spot.x - TAPE_HALF + t, minY: 6.0, maxY: 7.8, minZ: spot.z - TAPE_HALF, maxZ: spot.z + TAPE_HALF },
      { minX: spot.x + TAPE_HALF - t, maxX: spot.x + TAPE_HALF + t, minY: 6.0, maxY: 7.8, minZ: spot.z - TAPE_HALF, maxZ: spot.z + TAPE_HALF },
    ];

    this.buildParkedCrimeCar(grp, spot.x + spot.carOffsetX, spot.z + spot.carOffsetZ, spot.carYaw);

    const off1 = this.buildSimplePerson('crime-off-1', grp, spot.x - 1.9, spot.z - 2.1, Math.atan2(1.9, 2.1), {
      shirtHex: '#1e293b',
      pantsHex: '#0f172a',
      skinHex: '#c68642',
      hairHex: '#111827',
      police: true,
    });
    this.addBubble(
      off1.root,
      'co1',
      2.25,
      hasBody
        ? ['Área isolada! Aguardando IML.', 'Afaste-se da fita amarela!']
        : ['Material apreendido pela PM!', 'Suspeito detido e algemado!'],
      '#ef4444'
    );
    const off2 = this.buildSimplePerson('crime-off-2', grp, spot.x + 2.1, spot.z + 1.8, Math.atan2(-2.1, -1.8), {
      shirtHex: '#1e293b',
      pantsHex: '#0f172a',
      skinHex: '#e0ac69',
      hairHex: '#27272a',
      police: true,
    });

    if (type === 'tiroteio') {
      const mMat = this.mkMat('muzzle-mat', '#fef08a', 0.1, '#facc15');
      mMat.disableLighting = true;
      for (const off of [off1.root, off2.root]) {
        const mf = MeshBuilder.CreateSphere(`mf-${off.name}`, { diameter: 0.36, segments: 6 }, this.scene);
        mf.position.set(0.28, 1.0, 0.72);
        mf.material = mMat;
        mf.setEnabled(false);
        mf.parent = off;
        this.muzzleNodes.push(mf);
      }
      this.shootBurstTimer = 4.5;
    }

    // Canal 14 Reporter + Camera Operator
    const repX = spot.x + 4.8;
    const repZ = spot.z - 1.5;
    const camX = spot.x + 6.6;
    const camZ = spot.z - 1.1;
    const rep = this.buildSimplePerson('crime-reporter', grp, repX, repZ, Math.atan2(camX - repX, camZ - repZ), {
      shirtHex: '#b91c1c',
      pantsHex: '#1e293b',
      skinHex: '#f1c27d',
      hairHex: '#3f2718',
      reporter: true,
    });
    this.buildSimplePerson('crime-cam', grp, camX, camZ, Math.atan2(repX - camX, repZ - camZ), {
      shirtHex: '#111827',
      pantsHex: '#334155',
      skinHex: '#c68642',
      hairHex: '#09090b',
      cameraman: true,
    });

    // Bystanders
    const onlookers = hasBody
      ? [
          { dx: -4.8, dz: 0.4, shirt: '#7c3aed', pants: '#1f2937', skin: '#e0ac69', hair: '#1c1917', crying: true, lines: ['Meu Deus, não acredito!', 'Ele era gente tão boa...', '😭😭 Que tristeza!'] },
          { dx: -4.5, dz: 2.3, shirt: '#db2777', pants: '#1e3a8a', skin: '#f1c27d', hair: '#451a03', crying: true, lines: ['Chama a família dele...', 'O IML já tá chegando!'] },
          { dx: 0.8, dz: 4.9, shirt: '#0284c7', pants: '#1e293b', skin: '#8d5524', hair: '#09090b', crying: true, lines: ['Acabou de acontecer aqui!', 'Escutei os tiros da sala!'] },
          { dx: -1.4, dz: 5.0, shirt: '#059669', pants: '#334155', skin: '#d4a373', hair: '#292524', crying: false, lines: ['Olha o tanto de polícia...', 'Vai passar no Canal 14!'] },
        ]
      : [
          { dx: -4.6, dz: 1.0, shirt: '#059669', pants: '#334155', skin: '#d4a373', hair: '#292524', crying: false, lines: ['A PM apreendeu tudo!', 'Que operação grande!'] },
          { dx: -1.0, dz: 4.9, shirt: '#f59e0b', pants: '#1f2937', skin: '#c68642', hair: '#18181b', crying: false, lines: ['Olha a mesa cheia de prova!', 'Filmando pro Canal 14!'] },
          { dx: 4.5, dz: 2.8, shirt: '#0284c7', pants: '#1e293b', skin: '#e0ac69', hair: '#1c1917', crying: false, lines: ['Tão levando ele pra delegacia!'] },
        ];
    onlookers.forEach((ol, i) => {
      const p = this.buildSimplePerson(`crime-crowd-${i}`, grp, spot.x + ol.dx, spot.z + ol.dz, Math.atan2(-ol.dx, -ol.dz), {
        shirtHex: ol.shirt,
        pantsHex: ol.pants,
        skinHex: ol.skin,
        hairHex: ol.hair,
        crying: ol.crying,
      });
      if (ol.lines) this.addBubble(p.root, `ccr-${i}`, 2.2, ol.lines, ol.crying ? '#38bdf8' : '#facc15');
    });

    // Metadata & dynamic reporter speech lines for each crime type
    const metaByType: Record<
      Exclude<CrimeType, 'procurado'>,
      {
        headline: string;
        detail: string;
        seizedItems?: string[];
        suspectDesc?: string;
        toast: string;
        reporterLines: string[];
        shots: number;
      }
    > = {
      homicidio: {
        headline: `HOMICÍDIO NA ${spot.streetName.toUpperCase()}`,
        detail: `A vítima ${victimName} foi encontrada caída sem vida com marcas de sangue no asfalto. A Polícia Militar isolou o perímetro e aguarda o IML para remover o corpo em bolsa preta.`,
        toast: `💥 Homicídio na ${spot.streetName}! Veja na rua ou no Canal 14 da TV.`,
        reporterLines: [
          `Voltamos AO VIVO da ${spot.streetName}, onde ${victimName} foi assassinado a tiros.`,
          `Moradores choram desesperados atrás da fita amarela da Polícia Militar.`,
          `A perícia já foi acionada e a van do IML está a caminho para recolher o corpo.`,
        ],
        shots: 3,
      },
      tiroteio: {
        headline: `TROCA DE TIROS NA ${spot.streetName.toUpperCase()}`,
        detail: `Intensa troca de tiros assustou moradores na ${spot.streetName}. ${victimName} morreu no confronto. A PM isolou a via e o IML foi chamado para recolhimento do corpo.`,
        toast: `🔫 Troca de tiros na ${spot.streetName}! Ouça os disparos ou ligue o Canal 14.`,
        reporterLines: [
          `URGENTE! Rajadas de tiros ecoaram agora pouco pela ${spot.streetName}!`,
          `Moradores se esconderam dentro de casa durante o confronto armado.`,
          `Uma pessoa não resistiu e o IML fará a remoção do corpo na bolsa preta.`,
        ],
        shots: 5,
      },
      trafico: {
        headline: `GRANDE APREENSÃO DE DROGAS NA ${spot.streetName.toUpperCase()}`,
        detail: `Operação da PM desarticulou ponto de tráfico na ${spot.streetName}. Tijolos de cocaína, tabletes de maconha, balança e dinheiro foram apreendidos; ${suspectName} foi algemado.`,
        seizedItems: ['4 Tijolos de Cocaína', '3 Tabletes de Maconha', 'Balança de Precisão', 'Dinheiro do Tráfico'],
        suspectDesc: suspectName,
        toast: `🚔 Mega apreensão de drogas na ${spot.streetName}! Cobertura ao vivo no Canal 14.`,
        reporterLines: [
          `Plantão direto da ${spot.streetName}! A PM acaba de estourar um ponto de tráfico!`,
          `Veja na mesa a quantidade de tijolos de cocaína, maconha e dinheiro apreendidos.`,
          `O suspeito ${suspectName} já está algemado e vai direto para a Delegacia do 7º BPM.`,
        ],
        shots: 0,
      },
      armas: {
        headline: `ARSENAL ILEGAL APREENDIDO NA ${spot.streetName.toUpperCase()}`,
        detail: `Policiais militares apreenderam fuzis, espingarda calibre 12, pistolas e caixa de munições na ${spot.streetName}. ${suspectName} foi preso em flagrante.`,
        seizedItems: ['2 Fuzis AR-15', '1 Espingarda 12', '2 Pistolas 9mm', 'Caixa de Munições'],
        suspectDesc: suspectName,
        toast: `🚔 Armas pesadas apreendidas na ${spot.streetName}! Veja no Canal 14.`,
        reporterLines: [
          `IMPRESSIONANTE! A Polícia Militar tirou das ruas um verdadeiro arsenal na ${spot.streetName}!`,
          `São fuzis, pistolas e munição de uso restrito exibidos aqui atrás da fita amarela.`,
          `O suspeito ${suspectName} recebeu voz de prisão e será apresentado na Delegacia.`,
        ],
        shots: 0,
      },
      assalto: {
        headline: `ASSALTO FRUSTRADO NA ${spot.streetName.toUpperCase()}`,
        detail: `Após denúncia rápida, a PM interceptou ${suspectName} tentando fugir com dinheiro e malote na ${spot.streetName}. O suspeito está algemado.`,
        seizedItems: ['Malote Roubado', 'Maços de Dinheiro'],
        suspectDesc: suspectName,
        toast: `🚨 Assalto frustrado na ${spot.streetName}! Polícia prendeu o suspeito.`,
        reporterLines: [
          `Ao vivo da ${spot.streetName}: a PM agiu rápido e impediu um assalto agora mesmo.`,
          `O suspeito foi contido antes de escapar e todo o dinheiro foi recuperado.`,
          `Acompanhe tudo em tempo real aqui no Plantão Canal 14.`,
        ],
        shots: 0,
      },
    };

    const info = metaByType[type as Exclude<CrimeType, 'procurado'>];
    const dynamicScript = generateNewsScript({
      type,
      streetName: spot.streetName,
      victimName,
      victimWounded: this.victimWounded,
      suspectDesc: info.suspectDesc,
    });
    this.addBubble(
      rep.root,
      'crep',
      2.3,
      [`AO VIVO no Canal 14!`, info.headline.slice(0, 28), 'Entrevista com a família!'],
      '#ef4444'
    );

    const timeLabel = this.getTimeLabel?.() ?? 'Agora';
    this.activeTimeLeft = hasBody ? 42 : 85; // Allow full news opening + interview before SAMU arrives!
    this.reporterLineIdx = 0;
    this.reporterLineTimer = 6.5;

    const isAliveVictim = !hasBody && type === 'assalto';
    const victimGender: 'm' | 'f' = /\b(maria|ana|camila|larissa|sofia|aline|fernanda|amanda|carolina|patr[ií]cia|bruna|mariana|bianca|beatriz|juliana|helena|rosa|marlene|tereza|laura|manuela|isabela|dona)\b/i.test(
      victimName
    )
      ? 'f'
      : 'm';

    this.report = {
      id: this.caseCounter,
      active: true,
      type,
      phase: 'active',
      streetName: spot.streetName,
      victimName: hasBody ? victimName : isAliveVictim ? victimName : suspectName,
      victimNames: hasBody ? [victimName] : undefined,
      victimCount: 1,
      victimAlive: isAliveVictim,
      victimWounded: this.victimWounded,
      victimGender,
      victimInterviewLines: dynamicScript.victimInterviewLines,
      hasFamilyOnScene: hasBody ? dynamicScript.hasFamilyOnScene : false,
      familyRoleLabel: hasBody && dynamicScript.hasFamilyOnScene ? dynamicScript.familyRoleLabel : undefined,
      familyName: hasBody && dynamicScript.hasFamilyOnScene ? dynamicScript.familyName : undefined,
      familyGender: hasBody && dynamicScript.hasFamilyOnScene ? dynamicScript.familyGender : undefined,
      familyInterviewLines: hasBody && dynamicScript.hasFamilyOnScene ? dynamicScript.familyInterviewLines : undefined,
      victimBackground: dynamicScript.victimBackground,
      delegadoName: dynamicScript.delegadoName,
      delegadoGender: dynamicScript.delegadoGender,
      delegadoInterviewLines: dynamicScript.delegadoInterviewLines,
      samuDoctorName: dynamicScript.samuDoctorName,
      samuGender: dynamicScript.samuGender,
      samuInterviewLines: dynamicScript.samuInterviewLines,
      imlExpertName: dynamicScript.imlExpertName,
      imlGender: dynamicScript.imlGender,
      imlInterviewLines: dynamicScript.imlInterviewLines,
      reporterName,
      headline: info.headline,
      detail: dynamicScript.reporterLines[0],
      reporterLine: dynamicScript.reporterLines[0],
      reporterLines: dynamicScript.reporterLines,
      seizedItems: info.seizedItems,
      suspectDesc: info.suspectDesc,
      crimesList:
        type === 'trafico'
          ? ['TRÁFICO DE DROGAS']
          : type === 'armas'
            ? ['PORTE ILEGAL DE ARMAS']
            : type === 'assalto'
              ? ['ROUBO', 'ASSALTO']
              : ['HOMICÍDIO', 'TIROTEIO'],
      wantedReward: 100000,
      timeLabel,
      x: spot.x,
      z: spot.z,
    };

    if (info.shots > 0) {
      const distToPlayer = Math.hypot(this.lastPlayerPos.x - spot.x, this.lastPlayerPos.z - spot.z);
      soundManager.playGunshots(distToPlayer, info.shots);
    }

    this.onReportChange?.(this.report);
    this.captureSceneSnapshot(spot, type, info.headline);
    this.onToast?.(info.toast);
  }

  private startAmbulanceArrival(): void {
    if (!this.activeNode || !this.currentSpot || !this.report) return;
    const spot = this.currentSpot;
    this.ambPos = { x: spot.imlApproachX, z: spot.imlApproachZ, yaw: spot.imlYaw };
    this.ambVanNode = this.buildAmbulance(this.activeNode, this.ambPos.x, this.ambPos.z, this.ambPos.yaw);
    const lines = generatePhaseReporterLines('ambulance_arriving', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, Boolean(this.report.victimIsPolice));
    this.report = {
      ...this.report,
      phase: 'ambulance_arriving',
      reporterLines: lines,
      reporterLine: lines[0],
    };
    this.reporterLineIdx = 0;
    this.reporterLineTimer = 5.5;
    this.onReportChange?.(this.report);
    this.onToast?.(`🚑 Ambulância do SAMU 192 a caminho da ${spot.streetName}!`);
  }

  private spawnAmbulanceMedics(): void {
    if (!this.activeNode || !this.ambVanNode) return;
    const rearX = this.ambPos.x - Math.sin(this.ambPos.yaw) * 3.1;
    const rearZ = this.ambPos.z - Math.cos(this.ambPos.yaw) * 3.1;
    const sideX = Math.cos(this.ambPos.yaw) * 0.72;
    const sideZ = -Math.sin(this.ambPos.yaw) * 0.72;
    const ma = this.buildSimplePerson('amb-tech-a', this.activeNode, rearX - sideX, rearZ - sideZ, this.ambPos.yaw, {
      shirtHex: '#ea580c',
      pantsHex: '#0f172a',
      skinHex: '#e0ac69',
      hairHex: '#111827',
    });
    const mb = this.buildSimplePerson('amb-tech-b', this.activeNode, rearX + sideX, rearZ + sideZ, this.ambPos.yaw, {
      shirtHex: '#0f172a',
      pantsHex: '#1e293b',
      skinHex: '#c68642',
      hairHex: '#27272a',
    });
    this.addBubble(
      ma.root,
      'amb-ba',
      2.25,
      this.victimWounded
        ? ['SAMU! Ainda tem pulso!', 'Prepara a maca rápido!']
        : ['SAMU! Checando sinais...', 'Sem resposta... chama IML.'],
      '#ea580c'
    );
    this.ambTechA = { ...ma, x: rearX - sideX, z: rearZ - sideZ, yaw: this.ambPos.yaw, walkPhase: 0 };
    this.ambTechB = { ...mb, x: rearX + sideX, z: rearZ + sideZ, yaw: this.ambPos.yaw, walkPhase: 0 };
    this.stretcherNode = this.buildStretcher(this.activeNode, rearX, rearZ, 'samu');
    this.medBagNode = this.buildMedicalBag(this.activeNode, rearX + sideX * 1.2, rearZ + sideZ * 1.2);
  }

  private startImlArrival(): void {
    if (!this.activeNode || !this.currentSpot || !this.report) return;
    const spot = this.currentSpot;
    this.imlPos = { x: spot.imlApproachX, z: spot.imlApproachZ, yaw: spot.imlYaw };
    this.imlVanNode = this.buildImlVan(this.activeNode, this.imlPos.x, this.imlPos.z, this.imlPos.yaw);
    this.forensicConesNode = this.buildForensicCones(this.activeNode, spot.x, spot.z);
    const lines = generatePhaseReporterLines('iml_arriving', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, Boolean(this.report.victimIsPolice));
    this.report = {
      ...this.report,
      phase: 'iml_arriving',
      reporterLines: lines,
      reporterLine: lines[0],
    };
    this.reporterLineIdx = 0;
    this.reporterLineTimer = 5.5;
    this.onReportChange?.(this.report);
    this.onToast?.(`🚐 O IML chegou à ${spot.streetName} com peritos e maca.`);
  }

  private spawnImlTechs(): void {
    if (!this.activeNode || !this.imlVanNode) return;
    const rearX = this.imlPos.x - Math.sin(this.imlPos.yaw) * 3.1;
    const rearZ = this.imlPos.z - Math.cos(this.imlPos.yaw) * 3.1;
    const sideX = Math.cos(this.imlPos.yaw) * 0.7;
    const sideZ = -Math.sin(this.imlPos.yaw) * 0.7;
    const ta = this.buildSimplePerson('iml-tech-a', this.activeNode, rearX - sideX, rearZ - sideZ, this.imlPos.yaw, {
      shirtHex: '#f8fafc',
      pantsHex: '#1e3a8a',
      skinHex: '#e0ac69',
      hairHex: '#111827',
      imlTech: true,
    });
    const tb = this.buildSimplePerson('iml-tech-b', this.activeNode, rearX + sideX, rearZ + sideZ, this.imlPos.yaw, {
      shirtHex: '#f8fafc',
      pantsHex: '#1e3a8a',
      skinHex: '#c68642',
      hairHex: '#27272a',
      imlTech: true,
    });
    this.addBubble(ta.root, 'iml-ba', 2.25, ['IML! Traz a maca e bolsa.', 'Numerando cápsulas no chão!'], '#38bdf8');
    this.imlTechA = { ...ta, x: rearX - sideX, z: rearZ - sideZ, yaw: this.imlPos.yaw, walkPhase: 0 };
    this.imlTechB = { ...tb, x: rearX + sideX, z: rearZ + sideZ, yaw: this.imlPos.yaw, walkPhase: 0 };
    this.imlStretcherNode = this.buildStretcher(this.activeNode, rearX, rearZ, 'iml');
  }

  private startCleanupCrew(parent: TransformNode, spot: CrimeSpot): void {
    const truck = new TransformNode('cleanup-truck', this.scene);
    this.cleanupPos = { x: spot.imlApproachX, z: spot.imlApproachZ, yaw: spot.imlYaw };
    truck.position.set(this.cleanupPos.x, ROAD_Y, this.cleanupPos.z);
    truck.rotation.y = this.cleanupPos.yaw;
    truck.parent = parent;

    const orangeMat = this.mkMat('cln-or', '#f97316', 0.25);
    const whiteMat = this.mkMat('cln-wh', '#f8fafc', 0.22);
    const darkMat = this.mkMat('cln-dk', '#111827', 0.2);
    const tankMat = this.mkMat('cln-tk', '#38bdf8', 0.45);
    const amberMat = this.mkMat('cln-am', '#facc15', 0.1, '#f59e0b');

    const cab = MeshBuilder.CreateBox('cln-cab', { width: 1.85, height: 1.45, depth: 1.7 }, this.scene);
    cab.position.set(0, 1.05, 1.15);
    cab.material = orangeMat;
    cab.parent = truck;

    const bed = MeshBuilder.CreateBox('cln-bed', { width: 1.92, height: 0.45, depth: 2.35 }, this.scene);
    bed.position.set(0, 0.72, -0.85);
    bed.material = whiteMat;
    bed.parent = truck;

    const waterTank = MeshBuilder.CreateCylinder('cln-tank', { diameter: 1.12, height: 1.8, tessellation: 10 }, this.scene);
    waterTank.rotation.x = Math.PI / 2;
    waterTank.position.set(0, 1.38, -0.85);
    waterTank.material = tankMat;
    waterTank.parent = truck;

    const beacon = MeshBuilder.CreateBox('cln-bc', { width: 0.65, height: 0.16, depth: 0.22 }, this.scene);
    beacon.position.set(0, 1.86, 1.15);
    beacon.material = amberMat;
    beacon.parent = truck;

    this.cleanupWheels = [];
    for (const [wx, wz] of [
      [-0.95, 1.2],
      [0.95, 1.2],
      [-0.95, -1.2],
      [0.95, -1.2],
    ]) {
      const w = MeshBuilder.CreateCylinder(`cln-w-${wx}-${wz}`, { diameter: 0.72, height: 0.26, tessellation: 8 }, this.scene);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.36, wz);
      w.material = darkMat;
      w.parent = truck;
      this.cleanupWheels.push(w);
    }

    this.cleanupVanNode = truck;
    this.cleanupTimer = 0;

    // Soapy water foam disc (hidden until washing begins)
    const fMat = this.mkMat('cln-foam', '#e0f2fe', 0.35, '#bae6fd');
    fMat.alpha = 0;
    this.cleanupFoamMat = fMat;
    const fDisc = MeshBuilder.CreateDisc('cln-foam-disc', { radius: 2.35, tessellation: 16 }, this.scene);
    fDisc.rotation.x = Math.PI / 2;
    fDisc.position.set(spot.x, ROAD_Y + 0.022, spot.z);
    fDisc.material = fMat;
    fDisc.isPickable = false;
    fDisc.setEnabled(false);
    fDisc.parent = parent;
    this.cleanupFoamDisc = fDisc;

    worldSim.updateIncidentStages(this.activeIncidentId, { cleanupStatus: 'dispatched' });
    this.onToast?.(`🧹 IML saiu. Equipe de Limpeza Urbana a caminho da ${spot.streetName}!`);

    if (this.report) {
      const lines = generatePhaseReporterLines('cleanup_arriving', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, Boolean(this.report.victimIsPolice));
      this.report = { ...this.report, phase: 'cleanup_arriving', reporterLines: lines, reporterLine: lines[0] };
      this.reporterLineIdx = 0;
      this.reporterLineTimer = 5.5;
      this.onReportChange?.(this.report);
    }
  }

  private spawnCleanupWorkers(parent: TransformNode, _spot: CrimeSpot): void {
    const rearX = this.cleanupPos.x - Math.sin(this.cleanupPos.yaw) * 2.6;
    const rearZ = this.cleanupPos.z - Math.cos(this.cleanupPos.yaw) * 2.6;
    const sideX = Math.cos(this.cleanupPos.yaw) * 0.7;
    const sideZ = -Math.sin(this.cleanupPos.yaw) * 0.7;

    const wa = this.buildSimplePerson('cln-a', parent, rearX - sideX, rearZ - sideZ, this.cleanupPos.yaw, {
      shirtHex: '#84cc16',
      pantsHex: '#334155',
      skinHex: '#c68642',
      hairHex: '#18181b',
    });
    const wb = this.buildSimplePerson('cln-b', parent, rearX + sideX, rearZ + sideZ, this.cleanupPos.yaw, {
      shirtHex: '#f97316',
      pantsHex: '#1e293b',
      skinHex: '#e0ac69',
      hairHex: '#27272a',
    });

    // Attach broom / pressure-washer wand to right arms
    const wandMat = this.mkMat('cln-wand', '#cbd5e1', 0.4);
    const brushMat = this.mkMat('cln-br', '#facc15', 0.1);
    for (const wRef of [wa, wb]) {
      const stick = MeshBuilder.CreateCylinder('cln-stk', { height: 1.45, diameter: 0.05, tessellation: 6 }, this.scene);
      stick.position.set(0, -0.58, 0.35);
      stick.rotation.x = Math.PI / 3;
      stick.material = wandMat;
      stick.parent = wRef.armR;
      const head = MeshBuilder.CreateBox('cln-hd', { width: 0.48, height: 0.08, depth: 0.14 }, this.scene);
      head.position.set(0, -1.02, 0.85);
      head.material = brushMat;
      head.parent = wRef.armR;
    }

    this.addBubble(wa.root, 'cln-ba', 2.25, ['Lavando a pista com produto!', 'Equipe de Limpeza Urbana'], '#84cc16');
    this.cleanupTechA = { ...wa, x: rearX - sideX, z: rearZ - sideZ, yaw: this.cleanupPos.yaw, walkPhase: 0 };
    this.cleanupTechB = { ...wb, x: rearX + sideX, z: rearZ + sideZ, yaw: this.cleanupPos.yaw, walkPhase: 0 };
  }

  private moveTech(t: TechRef, tx: number, tz: number, speed: number, dt: number): boolean {
    const dx = tx - t.x;
    const dz = tz - t.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.35) {
      t.legL.rotation.x *= 0.8;
      t.legR.rotation.x *= 0.8;
      return true;
    }
    t.yaw = Math.atan2(dx, dz);
    const step = Math.min(d, speed * dt);
    t.x += (dx / d) * step;
    t.z += (dz / d) * step;
    t.walkPhase += dt * 7.5;
    const sw = Math.sin(t.walkPhase) * 0.45;
    t.legL.rotation.x = sw;
    t.legR.rotation.x = -sw;
    t.root.position.set(t.x, ROAD_Y, t.z);
    t.root.rotation.y = t.yaw;
    return false;
  }

  private clearActiveScene(silent = false): void {
    this.bubbles = [];
    this.cryingRefs = [];
    this.tapeColliders = [];
    this.muzzleNodes = [];
    this.imlVanWheels = [];
    this.beaconLMat = null;
    this.beaconRMat = null;
    this.imlBeaconMat = null;
    this.groundGlowMat = null;
    this.recLightMat = null;
    this.reporterArmR = null;
    this.victimNode = null;
    this.bodyBagNode = null;
    this.imlVanNode = null;
    this.imlTechA = null;
    this.imlTechB = null;
    this.ambVanNode = null;
    this.ambBeaconMat = null;
    this.ambTechA = null;
    this.ambTechB = null;
    this.ambWheels = [];
    this.stretcherNode = null;
    this.medBagNode = null;
    this.forensicConesNode = null;
    this.imlStretcherNode = null;
    this.extraVictims = [];
    this.bloodDiscs = [];
    this.bloodMats = [];
    this.cleanupVanNode = null;
    this.cleanupWheels = [];
    this.cleanupTechA = null;
    this.cleanupTechB = null;
    this.cleanupFoamDisc = null;
    this.cleanupFoamMat = null;
    this.cleanupTimer = 0;
    this.pendingDelTimer = 0;
    this.pendingDelMeta = null;
    this.delTech = null;
    this.delArrived = false;
    this.pendingFamTimer = 0;
    this.pendingFamMeta = null;
    this.famTech = null;
    this.famArrived = false;
    this.clearingTimer = 0;
    this.clearingWorkersLoaded = false;
    this.pendingHonorTimer = 0;
    this.pendingHonorMeta = null;
    this.honorGuardA = null;
    this.honorGuardB = null;
    this.honorArrived = false;
    this.honorShrineNode = null;
    this.honorCandleMats = [];
    this.honorFlagMesh = null;
    this.broadcastStageNode = null;
    this.victimWounded = false;
    this.currentSpot = null;
    if (this.activeNode) {
      this.activeNode.dispose(false, true);
      this.activeNode = null;
    }
    this.syncLiveRttAttachment();
    this.activeMats.forEach((m) => m.dispose());
    this.activeMats = [];
    this.activeTexs.forEach((t) => t.dispose());
    this.activeTexs = [];
    if (!silent && this.report && this.report.active) {
      this.report = { ...this.report, active: false };
      this.onReportChange?.(this.report);
    }
  }

  public setLiveFeedCanvas(canvas: HTMLCanvasElement | null): void {
    this.liveFeedCanvas = canvas;
    this.liveReadTimer = 0;
    this.syncLiveRttAttachment();
  }

  private ensureLiveRtt(): void {
    if (this.liveRtt && this.liveCam) return;
    const w = 320;
    const h = 180;
    const cam = new FreeCamera('crime-live-cam', new Vector3(0, ROAD_Y + 3.2, 0), this.scene);
    cam.minZ = 0.2;
    cam.maxZ = 420;
    cam.fov = 0.86;
    const rtt = new RenderTargetTexture(
      'crime-live-rtt',
      { width: w, height: h },
      this.scene,
      false,
      false,
      Engine.TEXTURETYPE_UNSIGNED_BYTE
    );
    rtt.activeCamera = cam;
    rtt.ignoreCameraViewport = true;
    rtt.clearColor = new Color4(0.08, 0.12, 0.18, 1);
    rtt.renderParticles = false;
    rtt.renderSprites = false;
    rtt.refreshRate = 0; // Rendered explicitly on our throttled timer for 100% reliability & 3x speed
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    this.liveOffscreen = off;
    this.liveOffscreenCtx = off.getContext('2d');
    this.liveCam = cam;
    this.liveRtt = rtt;
  }

  private syncLiveRttAttachment(): void {
    const shouldAttach = Boolean(
      !this.disposed &&
      this.liveFeedCanvas &&
      this.activeNode &&
      this.currentSpot &&
      this.report?.active &&
      this.report.type !== 'procurado'
    );
    if (shouldAttach) {
      this.ensureLiveRtt();
      if (!this.liveFeedAttached) {
        this.liveFeedAttached = true;
        this.liveAngleTimer = 0;
        this.liveCamNeedsSnap = true;
        this.liveReadTimer = 0;
      }
    } else if (this.liveFeedAttached) {
      this.liveFeedAttached = false;
      if (this.liveRtt) this.liveRtt.renderList = [];
    }
  }

  private updateLiveFeed(dt: number): void {
    if (!this.liveFeedCanvas || !this.activeNode || !this.currentSpot || !this.report?.active) {
      if (this.liveFeedAttached) this.syncLiveRttAttachment();
      return;
    }
    if (!this.liveFeedAttached) this.syncLiveRttAttachment();
    if (!this.liveRtt || !this.liveCam || !this.liveOffscreen || !this.liveOffscreenCtx) return;

    const spot = this.currentSpot;
    const phase = this.report.phase;
    this.liveAngleTimer += dt;

    // Smooth handheld ENG camera sway (subtle realistic broadcast operator motion)
    const swayX = Math.sin(this.animTime * 0.9) * 0.22;
    const swayY = Math.sin(this.animTime * 1.45) * 0.09;
    const swayZ = Math.cos(this.animTime * 0.72) * 0.18;

    let desiredPos: Vector3;
    let desiredTarget: Vector3;

    if ((phase === 'ambulance_arriving' || phase === 'ambulance_transporting') && this.ambVanNode) {
      const vx = this.ambPos.x;
      const vz = this.ambPos.z;
      const sideX = Math.cos(this.ambPos.yaw) * 6.5;
      const sideZ = -Math.sin(this.ambPos.yaw) * 6.5;
      desiredPos = new Vector3(
        vx + sideX + Math.sin(this.ambPos.yaw) * 4.2 + swayX,
        ROAD_Y + 2.5 + swayY,
        vz + sideZ + Math.cos(this.ambPos.yaw) * 4.2 + swayZ
      );
      desiredTarget = new Vector3(vx, ROAD_Y + 1.2, vz);
    } else if ((phase === 'ambulance_treating' || phase === 'pronounced_dead') && this.ambTechA) {
      const midX = this.ambTechB ? (this.ambTechA.x + this.ambTechB.x) * 0.5 : spot.x;
      const midZ = this.ambTechB ? (this.ambTechA.z + this.ambTechB.z) * 0.5 : spot.z;
      const angle = this.animTime * 0.2;
      desiredPos = new Vector3(
        midX + Math.cos(angle) * 5.2 + swayX,
        ROAD_Y + 2.15 + swayY,
        midZ + Math.sin(angle) * 5.2 + swayZ
      );
      desiredTarget = new Vector3(midX, ROAD_Y + 0.85, midZ);
    } else if (phase === 'iml_arriving' && this.imlVanNode) {
      // Track approaching white IML van with flashing blue beacon
      const vx = this.imlPos.x;
      const vz = this.imlPos.z;
      const sideX = Math.cos(this.imlPos.yaw) * 6.5;
      const sideZ = -Math.sin(this.imlPos.yaw) * 6.5;
      desiredPos = new Vector3(
        vx + sideX + Math.sin(this.imlPos.yaw) * 4.2 + swayX,
        ROAD_Y + 2.6 + swayY,
        vz + sideZ + Math.cos(this.imlPos.yaw) * 4.2 + swayZ
      );
      desiredTarget = new Vector3(vx, ROAD_Y + 1.25, vz);
    } else if (phase === 'iml_bagging') {
      // Dramatic close-medium framing of forensic techs placing body inside black zippered bag & carrying to van
      const midX = this.imlTechA && this.imlTechB ? (this.imlTechA.x + this.imlTechB.x) * 0.5 : spot.x;
      const midZ = this.imlTechA && this.imlTechB ? (this.imlTechA.z + this.imlTechB.z) * 0.5 : spot.z;
      const angle = this.animTime * 0.18;
      desiredPos = new Vector3(
        midX + Math.cos(angle) * 5.2 + swayX,
        ROAD_Y + 2.15 + swayY,
        midZ + Math.sin(angle) * 5.2 + swayZ
      );
      desiredTarget = new Vector3(midX, ROAD_Y + 0.8, midZ);
    } else if (phase === 'iml_leaving' && this.imlVanNode) {
      // Pan following the departing IML van down the street
      const vx = this.imlPos.x;
      const vz = this.imlPos.z;
      desiredPos = new Vector3(spot.x + 5.6 + swayX, ROAD_Y + 2.5 + swayY, spot.z + 5.2 + swayZ);
      desiredTarget = new Vector3(vx, ROAD_Y + 1.2, vz);
    } else {
      // Active crime scene: cycle 3 cinematic live TV camera angles every ~7s
      const shot = Math.floor(this.liveAngleTimer / 7) % 3;
      const carX = spot.x + spot.carOffsetX;
      const carZ = spot.z + spot.carOffsetZ;
      if (shot === 0) {
        // Angle 1: Low-medium establishing shot showing victim/evidence + flashing police car behind
        const dx = spot.x - carX;
        const dz = spot.z - carZ;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        const perpX = -dz / len;
        const perpZ = dx / len;
        desiredPos = new Vector3(
          spot.x + (dx / len) * 5.2 + perpX * 4.4 + swayX,
          ROAD_Y + 2.25 + swayY,
          spot.z + (dz / len) * 5.2 + perpZ * 4.4 + swayZ
        );
        desiredTarget = new Vector3((spot.x + carX) * 0.5, ROAD_Y + 1.0, (spot.z + carZ) * 0.5);
      } else if (shot === 1) {
        // Angle 2: Police viatura flashing giroflex close angle + officers / yellow tape
        const orbit = this.animTime * 0.2;
        desiredPos = new Vector3(
          carX + Math.cos(orbit) * 6.4 + swayX,
          ROAD_Y + 2.4 + swayY,
          carZ + Math.sin(orbit) * 6.4 + swayZ
        );
        desiredTarget = new Vector3(carX * 0.7 + spot.x * 0.3, ROAD_Y + 1.15, carZ * 0.7 + spot.z * 0.3);
      } else {
        // Angle 3: Elevated wide street shot (police tape, crying crowd, reporter, flashing lights)
        const orbit = this.animTime * 0.14 + 2.1;
        desiredPos = new Vector3(
          spot.x + Math.cos(orbit) * 8.6 + swayX,
          ROAD_Y + 4.35 + swayY,
          spot.z + Math.sin(orbit) * 8.6 + swayZ
        );
        desiredTarget = new Vector3(spot.x, ROAD_Y + 0.9, spot.z);
      }
    }

    if (this.liveCamNeedsSnap) {
      this.liveCamPos.copyFrom(desiredPos);
      this.liveCamTarget.copyFrom(desiredTarget);
      this.liveCamNeedsSnap = false;
    } else {
      const lerpAmt = Math.min(1, dt * 4.5);
      this.liveCamPos = Vector3.Lerp(this.liveCamPos, desiredPos, lerpAmt);
      this.liveCamTarget = Vector3.Lerp(this.liveCamTarget, desiredTarget, lerpAmt);
    }
    this.liveCam.position.copyFrom(this.liveCamPos);
    this.liveCam.setTarget(this.liveCamTarget);

    // Explicit throttled RenderTargetTexture render + readPixels (~8.5 fps), safe on Redmi Note 11
    this.liveReadTimer -= dt;
    if (this.liveReadTimer <= 0 && !this.liveReadInFlight) {
      this.liveReadTimer = 0.115;
      this.liveReadInFlight = true;
      const w = 320;
      const h = 180;
      const rtt = this.liveRtt;
      const cam = this.liveCam;
      const targetCanvas = this.liveFeedCanvas;
      const off = this.liveOffscreen;
      const offCtx = this.liveOffscreenCtx;

      // Render grounded broadcast stage + world + crime scene + vehicles + NPCs (exclude first-person hand/gun!)
      const prevCam = this.scene.activeCamera;
      try {
        if (this.broadcastStageNode) this.broadcastStageNode.setEnabled(true);
        rtt.clearColor = this.scene.clearColor
          ? this.scene.clearColor.clone()
          : new Color4(0.08, 0.12, 0.18, 1);
        rtt.renderList = this.scene.meshes.filter(
          (m) => m.isEnabled() && m.isVisible && m.renderingGroupId === 0
        );
        this.scene.activeCamera = cam;
        cam.computeWorldMatrix();
        cam.getViewMatrix(true);
        cam.getProjectionMatrix(true);
        rtt.render(false, false);
      } catch {
        this.liveReadInFlight = false;
        return;
      } finally {
        if (this.broadcastStageNode) this.broadcastStageNode.setEnabled(false);
        this.scene.activeCamera = prevCam;
      }

      rtt.readPixels(0, 0, undefined, false)?.then((buf) => {
        try {
          if (!buf || !targetCanvas || this.disposed) return;
          const bytes =
            buf instanceof Uint8Array
              ? buf
              : new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
          if (bytes.length !== w * h * 4) return;

          // Guard: NEVER paint a blank solid-blue / uniform empty frame over the fallback image!
          const r0 = bytes[0];
          const g0 = bytes[1];
          const b0 = bytes[2];
          let varied = false;
          for (let s = 1; s <= 18; s++) {
            const idx = Math.floor((s / 19) * (w * h - 1)) * 4;
            if (
              Math.abs(bytes[idx] - r0) > 6 ||
              Math.abs(bytes[idx + 1] - g0) > 6 ||
              Math.abs(bytes[idx + 2] - b0) > 6
            ) {
              varied = true;
              break;
            }
          }
          if (!varied) return;

          const imgData = offCtx.createImageData(w, h);
          imgData.data.set(bytes);
          offCtx.putImageData(imgData, 0, 0);
          if (targetCanvas.width !== w || targetCanvas.height !== h) {
            targetCanvas.width = w;
            targetCanvas.height = h;
          }
          const ctx = targetCanvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.translate(0, h);
            ctx.scale(1, -1);
            ctx.drawImage(off, 0, 0);
            ctx.restore();
          }
        } catch {
          // ignore transient GPU readback errors
        } finally {
          this.liveReadInFlight = false;
        }
      }).catch(() => {
        this.liveReadInFlight = false;
      });
    }
  }

  public update(dt: number, playerPos: Vector3): void {
    if (this.disposed) return;
    this.lastPlayerPos.copyFrom(playerPos);
    this.animTime += dt;

    // Wanted fugitive broadcast ticker (no physical 3D scene) — closes cleanly when timer expires
    // (MncNewsBroadcast owns the speech queue so lines are NEVER cut off or looped by periodic emits!)
    if (this.report?.type === 'procurado' && this.report.active && !this.activeNode) {
      this.wantedBroadcastTimer -= dt;
      if (this.wantedBroadcastTimer <= 0) {
        this.report = { ...this.report, active: false };
        this.onReportChange?.(this.report);
      }
      return;
    }

    if (!this.activeNode) {
      this.nextSpawnTimer -= dt;
      if (this.nextSpawnTimer <= 0) {
        this.triggerCrimeSceneNow();
      }
      return;
    }

    // Shootout muzzle flashes + periodic bursts
    if (this.muzzleNodes.length > 0 && this.report?.type === 'tiroteio' && this.report.phase === 'active') {
      this.shootBurstTimer -= dt;
      const flashing = this.shootBurstTimer > 0 && this.shootBurstTimer < 0.14;
      for (const mf of this.muzzleNodes) mf.setEnabled(flashing);
      if (this.shootBurstTimer <= 0) {
        this.shootBurstTimer = 9 + Math.random() * 6;
        if (this.currentSpot) {
          const d = Math.hypot(playerPos.x - this.currentSpot.x, playerPos.z - this.currentSpot.z);
          if (d < 85) soundManager.playGunshots(d, 2);
        }
      }
    }

    // Phase state machine: seizures end after timer; shootings call SAMU 192 -> Hospital OR Pronounced Dead -> IML!
    const hasBody = this.report?.type === 'homicidio' || this.report?.type === 'tiroteio';
    if (hasBody && this.victimNode && this.victimWounded && this.report?.phase !== 'ambulance_transporting') {
      // Gentle breathing animation on the wounded victim lying on the street
      this.victimNode.position.y = ROAD_Y + 0.14 + Math.sin(this.animTime * 4.5) * 0.025;
    }
    if (hasBody && this.extraVictims.length > 0) {
      for (const ex of this.extraVictims) {
        if (ex.wounded && ex.node.isEnabled()) {
          ex.node.position.y = ROAD_Y + 0.14 + Math.sin(this.animTime * 4.7 + ex.x) * 0.025;
        }
      }
    }

    if (this.report?.phase === 'active') {
      this.activeTimeLeft -= dt;
      if (this.activeTimeLeft <= 0) {
        if (hasBody && this.victimNode && this.bodyBagNode) {
          this.startAmbulanceArrival();
        } else {
          this.clearActiveScene(false);
          this.nextSpawnTimer = 70 + Math.random() * 45;
          return;
        }
      }
    } else if (this.report?.phase === 'ambulance_arriving' && this.currentSpot && this.ambVanNode) {
      const spot = this.currentSpot;
      const dx = spot.imlStopX - this.ambPos.x;
      const dz = spot.imlStopZ - this.ambPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.5) {
        const speed = 6.2;
        const step = Math.min(dist, speed * dt);
        this.ambPos.x += (dx / dist) * step;
        this.ambPos.z += (dz / dist) * step;
        this.ambPos.yaw = Math.atan2(dx, dz);
        this.ambVanNode.position.set(this.ambPos.x, ROAD_Y, this.ambPos.z);
        this.ambVanNode.rotation.y = this.ambPos.yaw;
        for (const w of this.ambWheels) w.rotation.x += speed * dt * 2.6;
      } else {
        this.spawnAmbulanceMedics();
        this.ambPhaseTimer = 0;
        const lines = generatePhaseReporterLines('ambulance_treating', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, Boolean(this.report.victimIsPolice));
        this.report = { ...this.report, phase: 'ambulance_treating', reporterLines: lines, reporterLine: lines[0] };
        this.reporterLineIdx = 0;
        this.reporterLineTimer = 5.5;
        this.onReportChange?.(this.report);
      }
    } else if (this.report?.phase === 'ambulance_treating' && this.currentSpot && this.ambTechA && this.ambTechB) {
      const spot = this.currentSpot;
      this.ambPhaseTimer += dt;
      if (this.ambPhaseTimer < 4.5) {
        this.moveTech(this.ambTechA, spot.x - 0.85, spot.z, 2.2, dt);
        this.moveTech(this.ambTechB, spot.x + 0.85, spot.z, 2.2, dt);
        if (this.stretcherNode) {
          this.stretcherNode.position.set(
            (this.ambTechA.x + this.ambTechB.x) * 0.5,
            ROAD_Y,
            (this.ambTechA.z + this.ambTechB.z) * 0.5
          );
          this.stretcherNode.rotation.y = this.ambTechA.yaw;
        }
      } else if (this.ambPhaseTimer < 10.5) {
        this.ambTechA.armL.rotation.x = -0.9;
        this.ambTechA.armR.rotation.x = -0.9;
        this.ambTechB.armL.rotation.x = -0.9;
        this.ambTechB.armR.rotation.x = -0.9;
        if (this.medBagNode) this.medBagNode.position.set(spot.x + 1.15, ROAD_Y, spot.z + 0.6);
      } else if (this.victimWounded || this.extraVictims.some((v) => v.wounded)) {
        // Still breathing! Roll stretcher to ambulance & rush victim to Hospital Municipal!
        const rearX = this.ambPos.x - Math.sin(this.ambPos.yaw) * 3.0;
        const rearZ = this.ambPos.z - Math.cos(this.ambPos.yaw) * 3.0;
        const okA = this.moveTech(this.ambTechA, rearX - 0.55, rearZ, 2.1, dt);
        const okB = this.moveTech(this.ambTechB, rearX + 0.55, rearZ, 2.1, dt);
        const mx = (this.ambTechA.x + this.ambTechB.x) * 0.5;
        const mz = (this.ambTechA.z + this.ambTechB.z) * 0.5;
        if (this.stretcherNode) {
          this.stretcherNode.position.set(mx, ROAD_Y, mz);
          this.stretcherNode.rotation.y = this.ambPos.yaw;
        }
        if (this.victimNode) {
          this.victimNode.position.set(mx, ROAD_Y + 0.9, mz);
        }
        if ((okA && okB) || this.ambPhaseTimer >= 16.5) {
          if (this.victimNode) this.victimNode.setEnabled(false);
          if (this.stretcherNode) this.stretcherNode.setEnabled(false);
          if (this.medBagNode) this.medBagNode.setEnabled(false);
          this.ambTechA.root.setEnabled(false);
          this.ambTechB.root.setEnabled(false);
          this.ambPhaseTimer = 0;
          const vRec = worldSim.updateVictimStatus(this.activeIncidentId, this.report.victimName, 'hospitalized');
          worldSim.updateIncidentStages(this.activeIncidentId, { samuStatus: 'hospital_admitted' });
          const hospCode = vRec?.caseCode ?? 'HOSP-0101';
          const radio = worldSim.pushRadio(
            'SAMU',
            'QSL',
            `Paciente ${this.report.victimName} encaminhado ao Hospital Municipal (${hospCode}).`,
            `samu_hosp_${this.report.id}`
          );
          if (radio) this.onToast?.(`📻 Rádio SAMU [${radio.code}]: ${radio.message}`);
          const lines = generatePhaseReporterLines('ambulance_transporting', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, Boolean(this.report.victimIsPolice));
          this.report = {
            ...this.report,
            phase: 'ambulance_transporting',
            reporterLines: lines,
            reporterLine: lines[0],
            caseCodes: [hospCode],
          };
          this.reporterLineIdx = 0;
          this.reporterLineTimer = 5.5;
          this.onReportChange?.(this.report);
          this.onToast?.(`🏥 ${this.report.victimName} deu entrada no Hospital Municipal (${hospCode})!`);
        }
      } else {
        // Already dead -> SAMU pronounces death & calls IML!
        worldSim.updateVictimStatus(this.activeIncidentId, this.report.victimName, 'dead');
        worldSim.updateIncidentStages(this.activeIncidentId, { samuStatus: 'pronounced_dead', imlStatus: 'called' });
        const lines = generatePhaseReporterLines('pronounced_dead', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, Boolean(this.report.victimIsPolice));
        this.report = { ...this.report, phase: 'pronounced_dead', reporterLines: lines, reporterLine: lines[0] };
        this.ambPhaseTimer = 0;
        this.reporterLineIdx = 0;
        this.reporterLineTimer = 5.5;
        this.onReportChange?.(this.report);
      }
    } else if (this.report?.phase === 'pronounced_dead' && this.currentSpot && this.ambVanNode) {
      const spot = this.currentSpot;
      this.ambPhaseTimer += dt;
      if (this.ambTechA) this.ambTechA.root.setEnabled(false);
      if (this.ambTechB) this.ambTechB.root.setEnabled(false);
      if (this.stretcherNode) this.stretcherNode.setEnabled(false);
      if (this.medBagNode) this.medBagNode.setEnabled(false);
      const dx = spot.imlApproachX - this.ambPos.x;
      const dz = spot.imlApproachZ - this.ambPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.8 && this.ambPhaseTimer < 6.5) {
        const speed = 6.5;
        const step = Math.min(dist, speed * dt);
        this.ambPos.x += (dx / dist) * step;
        this.ambPos.z += (dz / dist) * step;
        this.ambPos.yaw = Math.atan2(dx, dz);
        this.ambVanNode.position.set(this.ambPos.x, ROAD_Y, this.ambPos.z);
        this.ambVanNode.rotation.y = this.ambPos.yaw;
        for (const w of this.ambWheels) w.rotation.x += speed * dt * 2.8;
      } else {
        this.ambVanNode.dispose(false, true);
        this.ambVanNode = null;
        this.ambBeaconMat = null;
        this.startImlArrival();
      }
    } else if (this.report?.phase === 'ambulance_transporting' && this.currentSpot && this.ambVanNode) {
      const spot = this.currentSpot;
      this.ambPhaseTimer += dt;
      const dx = spot.imlApproachX - this.ambPos.x;
      const dz = spot.imlApproachZ - this.ambPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.8 && this.ambPhaseTimer < 8.5) {
        const speed = 7.4;
        const step = Math.min(dist, speed * dt);
        this.ambPos.x += (dx / dist) * step;
        this.ambPos.z += (dz / dist) * step;
        this.ambPos.yaw = Math.atan2(dx, dz);
        this.ambVanNode.position.set(this.ambPos.x, ROAD_Y, this.ambPos.z);
        this.ambVanNode.rotation.y = this.ambPos.yaw;
        for (const w of this.ambWheels) w.rotation.x += speed * dt * 3.0;
      } else {
        this.clearActiveScene(false);
        this.nextSpawnTimer = 65 + Math.random() * 45;
        return;
      }
    } else if (this.report?.phase === 'iml_arriving' && this.currentSpot && this.imlVanNode) {
      const spot = this.currentSpot;
      const dx = spot.imlStopX - this.imlPos.x;
      const dz = spot.imlStopZ - this.imlPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.45) {
        const speed = 5.4;
        const step = Math.min(dist, speed * dt);
        this.imlPos.x += (dx / dist) * step;
        this.imlPos.z += (dz / dist) * step;
        this.imlPos.yaw = Math.atan2(dx, dz);
        this.imlVanNode.position.set(this.imlPos.x, ROAD_Y, this.imlPos.z);
        this.imlVanNode.rotation.y = this.imlPos.yaw;
        for (const w of this.imlVanWheels) w.rotation.x += speed * dt * 2.5;
      } else {
        this.spawnImlTechs();
        this.imlPhaseTimer = 0;
        const lines = generatePhaseReporterLines('iml_bagging', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, Boolean(this.report.victimIsPolice));
        this.report = { ...this.report, phase: 'iml_bagging', reporterLines: lines, reporterLine: lines[0] };
        this.reporterLineIdx = 0;
        this.reporterLineTimer = 5.5;
        this.onReportChange?.(this.report);
      }
    } else if (this.report?.phase === 'iml_bagging' && this.currentSpot && this.imlTechA && this.imlTechB) {
      const spot = this.currentSpot;
      this.imlPhaseTimer += dt;
      if (this.imlPhaseTimer < 4.5) {
        // Walk from rear of IML van with wheeled stretcher to body
        this.moveTech(this.imlTechA, spot.x - 0.8, spot.z, 2.1, dt);
        this.moveTech(this.imlTechB, spot.x + 0.8, spot.z, 2.1, dt);
        if (this.imlStretcherNode) {
          this.imlStretcherNode.position.set(
            (this.imlTechA.x + this.imlTechB.x) * 0.5,
            ROAD_Y,
            (this.imlTechA.z + this.imlTechB.z) * 0.5
          );
          this.imlStretcherNode.rotation.y = this.imlTechA.yaw;
        }
      } else if (this.imlPhaseTimer < 9.0) {
        // Place exposed body (and any extra victims!) inside black zippered body bags!
        if (this.victimNode?.isEnabled()) {
          this.victimNode.setEnabled(false);
          if (this.bodyBagNode) this.bodyBagNode.setEnabled(true);
        }
        for (const ex of this.extraVictims) {
          if (ex.node.isEnabled()) {
            ex.node.setEnabled(false);
            ex.bagNode.setEnabled(true);
          }
        }
        this.imlTechA.armL.rotation.x = -1.0;
        this.imlTechA.armR.rotation.x = -1.0;
        this.imlTechB.armL.rotation.x = -1.0;
        this.imlTechB.armR.rotation.x = -1.0;
      } else if (this.imlPhaseTimer < 15.0) {
        // Roll black body bag on IML stretcher back to rear doors of rabecão!
        const rearX = this.imlPos.x - Math.sin(this.imlPos.yaw) * 3.0;
        const rearZ = this.imlPos.z - Math.cos(this.imlPos.yaw) * 3.0;
        const okA = this.moveTech(this.imlTechA, rearX - 0.55, rearZ, 1.85, dt);
        const okB = this.moveTech(this.imlTechB, rearX + 0.55, rearZ, 1.85, dt);
        const mx = (this.imlTechA.x + this.imlTechB.x) * 0.5;
        const mz = (this.imlTechA.z + this.imlTechB.z) * 0.5;
        if (this.imlStretcherNode) {
          this.imlStretcherNode.position.set(mx, ROAD_Y, mz);
          this.imlStretcherNode.rotation.y = this.imlPos.yaw;
        }
        if (this.bodyBagNode) {
          this.bodyBagNode.position.set(mx, ROAD_Y + 0.96, mz);
          this.bodyBagNode.rotation.y = this.imlPos.yaw;
        }
        if (okA && okB) {
          this.imlPhaseTimer = 15.0;
        }
      } else {
        // Load black bag & stretcher inside van, hide extra bags/cones/techs, drive away cleanly!
        if (this.bodyBagNode) this.bodyBagNode.setEnabled(false);
        if (this.imlStretcherNode) this.imlStretcherNode.setEnabled(false);
        if (this.forensicConesNode) this.forensicConesNode.setEnabled(false);
        for (const ex of this.extraVictims) ex.bagNode.setEnabled(false);
        this.imlTechA.root.setEnabled(false);
        this.imlTechB.root.setEnabled(false);
        this.imlPhaseTimer = 0;
        const collectedCodes: string[] = [];
        const allNames = this.report.victimNames?.length ? this.report.victimNames : [this.report.victimName];
        for (const vName of allNames) {
          const rec = worldSim.updateVictimStatus(this.activeIncidentId, vName, 'iml_collected');
          if (rec?.caseCode) collectedCodes.push(rec.caseCode);
        }
        worldSim.updateIncidentStages(this.activeIncidentId, { imlStatus: 'collected', policeStatus: 'cleared' });
        const codeText = collectedCodes.length > 0 ? collectedCodes.join(', ') : 'IML-2026';
        const radio = worldSim.pushRadio(
          'IML',
          'QTH',
          `Recolhimento concluído (${codeText}). Seguindo para necropsia.`,
          `iml_done_${this.report.id}`
        );
        if (radio) this.onToast?.(`📻 Rádio IML [${radio.code}]: ${radio.message}`);
        const isPol = Boolean(this.report.victimIsPolice);
        const lines = generatePhaseReporterLines('iml_leaving', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, isPol);
        if (isPol) {
          const honRadio = worldSim.pushRadio(
            'PM',
            'QAP',
            `Continência prestada ao irmão de farda ${this.report.victimName}. Cortejo do 7º BPM em deslocamento. Descanse em paz.`,
            `pm_hon_${this.report.id}`
          );
          if (honRadio) this.onToast?.(`🫡 Rádio PM [${honRadio.code}]: ${honRadio.message}`);
        }
        this.report = {
          ...this.report,
          phase: 'iml_leaving',
          reporterLines: lines,
          reporterLine: lines[0],
          caseCodes: collectedCodes.length > 0 ? collectedCodes : this.report.caseCodes,
        };
        this.reporterLineIdx = 0;
        this.reporterLineTimer = 5.5;
        this.onReportChange?.(this.report);
      }
    } else if (this.report?.phase === 'iml_leaving' && this.currentSpot && this.imlVanNode) {
      const spot = this.currentSpot;
      this.imlPhaseTimer += dt;
      const dx = spot.imlApproachX - this.imlPos.x;
      const dz = spot.imlApproachZ - this.imlPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.8 && this.imlPhaseTimer < 8.5) {
        const speed = 6.2;
        const step = Math.min(dist, speed * dt);
        this.imlPos.x += (dx / dist) * step;
        this.imlPos.z += (dz / dist) * step;
        this.imlPos.yaw = Math.atan2(dx, dz);
        this.imlVanNode.position.set(this.imlPos.x, ROAD_Y, this.imlPos.z);
        this.imlVanNode.rotation.y = this.imlPos.yaw;
        for (const w of this.imlVanWheels) w.rotation.x += speed * dt * 2.8;
      } else {
        // IML departed -> keep blood marks on asphalt and dispatch Equipe de Limpeza Urbana!
        if (this.imlVanNode) {
          this.imlVanNode.dispose(false, true);
          this.imlVanNode = null;
          this.imlBeaconMat = null;
        }
        if (this.bloodDiscs.length > 0 && this.activeNode && this.currentSpot) {
          this.startCleanupCrew(this.activeNode, this.currentSpot);
        } else {
          this.clearActiveScene(false);
          this.nextSpawnTimer = 65 + Math.random() * 45;
        }
        return;
      }
    } else if (this.report?.phase === 'cleanup_arriving' && this.currentSpot && this.cleanupVanNode) {
      const spot = this.currentSpot;
      this.cleanupTimer += dt;
      const dx = spot.imlStopX - this.cleanupPos.x;
      const dz = spot.imlStopZ - this.cleanupPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.6 && this.cleanupTimer < 8.5) {
        const speed = 5.0;
        const step = Math.min(dist, speed * dt);
        this.cleanupPos.x += (dx / dist) * step;
        this.cleanupPos.z += (dz / dist) * step;
        this.cleanupPos.yaw = Math.atan2(dx, dz);
        this.cleanupVanNode.position.set(this.cleanupPos.x, ROAD_Y, this.cleanupPos.z);
        this.cleanupVanNode.rotation.y = this.cleanupPos.yaw;
        for (const w of this.cleanupWheels) w.rotation.x += speed * dt * 2.5;
      } else {
        this.spawnCleanupWorkers(this.activeNode!, spot);
        this.cleanupTimer = 0;
        worldSim.updateIncidentStages(this.activeIncidentId, { cleanupStatus: 'washing' });
        const lines = generatePhaseReporterLines('cleanup_washing', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, Boolean(this.report.victimIsPolice));
        this.report = { ...this.report, phase: 'cleanup_washing', reporterLines: lines, reporterLine: lines[0] };
        this.reporterLineIdx = 0;
        this.reporterLineTimer = 5.5;
        this.onReportChange?.(this.report);
      }
    } else if (this.report?.phase === 'cleanup_washing' && this.currentSpot && this.cleanupTechA && this.cleanupTechB) {
      const spot = this.currentSpot;
      this.cleanupTimer += dt;
      const washDuration = 12.0;
      const progress = Math.min(1, this.cleanupTimer / washDuration);

      // Workers walk onto stain and animate sweeping/pressure-washing side to side
      const sweepA = Math.sin(this.cleanupTimer * 4.2) * 0.45;
      const sweepB = Math.cos(this.cleanupTimer * 3.8) * 0.45;
      this.moveTech(this.cleanupTechA, spot.x - 0.75 + sweepA, spot.z + 0.3, 1.8, dt);
      this.moveTech(this.cleanupTechB, spot.x + 0.75 + sweepB, spot.z - 0.3, 1.8, dt);
      this.cleanupTechA.armR.rotation.x = -1.15 + Math.sin(this.cleanupTimer * 6.5) * 0.35;
      this.cleanupTechB.armR.rotation.x = -1.15 + Math.cos(this.cleanupTimer * 6.2) * 0.35;

      // Progressively fade and shrink blood marks on the asphalt!
      const stainAlpha = Math.max(0, 1 - progress * 1.05);
      const stainScale = Math.max(0.15, 1 - progress * 0.75);
      for (let bi = 0; bi < this.bloodMats.length; bi++) {
        this.bloodMats[bi].alpha = stainAlpha;
      }
      for (let bi = 0; bi < this.bloodDiscs.length; bi++) {
        this.bloodDiscs[bi].scaling.set(stainScale, stainScale, 1);
      }
      if (this.cleanupFoamDisc && this.cleanupFoamMat) {
        this.cleanupFoamDisc.setEnabled(true);
        const foamVis = Math.sin(progress * Math.PI);
        this.cleanupFoamMat.alpha = 0.52 * foamVis;
        const fScale = 0.7 + progress * 0.85;
        this.cleanupFoamDisc.scaling.set(fScale, fScale, 1);
      }

      if (progress >= 1) {
        worldSim.updateIncidentStages(this.activeIncidentId, { cleanupStatus: 'clean' });
        if (this.cleanupFoamDisc) this.cleanupFoamDisc.setEnabled(false);
        for (const bd of this.bloodDiscs) bd.setEnabled(false);
        // Stop crying so family turns and walks away calmly!
        this.cryingRefs = [];
        if (this.famTech) {
          this.famTech.armL.rotation.set(0, 0, 0);
          this.famTech.armR.rotation.set(0, 0, 0);
          this.famTech.head?.rotation.set(0, 0, 0);
        }
        this.bubbles = [];
        this.clearingTimer = 0;
        this.clearingWorkersLoaded = false;
        const lines = generatePhaseReporterLines('scene_clearing', spot.streetName, this.report.victimName, this.report.victimCount ?? 1, Boolean(this.report.victimIsPolice));
        this.report = { ...this.report, phase: 'scene_clearing', reporterLines: lines, reporterLine: lines[0] };
        this.onReportChange?.(this.report);
        this.onToast?.(`✨ Limpeza concluída! Equipes e familiares deixam a ${spot.streetName}.`);
      }
    } else if (this.report?.phase === 'scene_clearing' && this.currentSpot) {
      const spot = this.currentSpot;
      this.clearingTimer += dt;

      // 1. Both cleanup workers walk back to the rear of the cleanup truck
      if (!this.clearingWorkersLoaded && this.cleanupTechA && this.cleanupTechB && this.cleanupVanNode) {
        const rearX = this.cleanupPos.x - Math.sin(this.cleanupPos.yaw) * 2.8;
        const rearZ = this.cleanupPos.z - Math.cos(this.cleanupPos.yaw) * 2.8;
        const okA = this.moveTech(this.cleanupTechA, rearX - 0.5, rearZ, 2.5, dt);
        const okB = this.moveTech(this.cleanupTechB, rearX + 0.5, rearZ, 2.5, dt);
        if ((okA && okB) || this.clearingTimer >= 3.0) {
          this.cleanupTechA.root.setEnabled(false);
          this.cleanupTechB.root.setEnabled(false);
          this.clearingWorkersLoaded = true;
        }
      } else if (this.cleanupVanNode) {
        // 2. Cleanup truck drives smoothly away down the street
        const tx = spot.imlApproachX;
        const tz = spot.imlApproachZ + 12;
        const dx = tx - this.cleanupPos.x;
        const dz = tz - this.cleanupPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.8) {
          const speed = 6.4;
          const step = Math.min(dist, speed * dt);
          this.cleanupPos.x += (dx / dist) * step;
          this.cleanupPos.z += (dz / dist) * step;
          this.cleanupPos.yaw = Math.atan2(dx, dz);
          this.cleanupVanNode.position.set(this.cleanupPos.x, ROAD_Y, this.cleanupPos.z);
          this.cleanupVanNode.rotation.y = this.cleanupPos.yaw;
          for (const w of this.cleanupWheels) w.rotation.x += speed * dt * 2.8;
        } else {
          this.cleanupVanNode.dispose(false, true);
          this.cleanupVanNode = null;
        }
      }

      // 3. Delegado walks smoothly away
      if (this.delTech) {
        const gone = this.moveTech(this.delTech, spot.x + 22, spot.z - 14, 2.4, dt);
        if (gone) this.delTech.root.setEnabled(false);
      }

      // 4. Family member walks slowly away down the sidewalk (no longer crying!)
      if (this.famTech) {
        const gone = this.moveTech(this.famTech, spot.x - 22, spot.z + 12, 1.9, dt);
        if (gone) this.famTech.root.setEnabled(false);
      }

      // 5. Honor guard lowers salute and marches away gracefully
      if (this.honorGuardA) {
        this.honorGuardA.armR.rotation.set(0, 0, 0);
        const goneA = this.moveTech(this.honorGuardA, spot.x - 20, spot.z - 14, 2.2, dt);
        if (goneA) this.honorGuardA.root.setEnabled(false);
      }
      if (this.honorGuardB) {
        this.honorGuardB.armR.rotation.set(0, 0, 0);
        const goneB = this.moveTech(this.honorGuardB, spot.x + 20, spot.z - 14, 2.2, dt);
        if (goneB) this.honorGuardB.root.setEnabled(false);
      }

      // Once everyone is off-scene, cleanly dispose everything!
      const vanDone = !this.cleanupVanNode;
      if (vanDone || this.clearingTimer >= 9.0) {
        this.clearActiveScene(false);
        this.nextSpawnTimer = 65 + Math.random() * 45;
        return;
      }
    }

    // Gradual walking arrival of Delegado & Family (NEVER popping in at t=0!)
    if (this.activeNode && this.report?.phase !== 'scene_clearing') {
      if (this.pendingDelMeta && !this.delTech) {
        this.pendingDelTimer -= dt;
        if (this.pendingDelTimer <= 0) {
          const sx = this.pendingDelMeta.x + 18;
          const sz = this.pendingDelMeta.z - 10;
          const delNpc = this.buildSimplePerson('crime-del-p', this.activeNode, sx, sz, Math.atan2(-18, 10), {
            shirtHex: '#0f172a',
            pantsHex: '#1e293b',
            skinHex: '#c68642',
            hairHex: '#18181b',
            reporter: false,
          });
          this.addBubble(delNpc.root, 'cdel-p', 2.25, [this.pendingDelMeta.roleLabel, 'Inquérito em andamento'], '#f59e0b');
          this.delTech = { ...delNpc, x: sx, z: sz, yaw: Math.atan2(-18, 10), walkPhase: 0 };
        }
      }
      if (this.delTech && this.pendingDelMeta && !this.delArrived) {
        const arrived = this.moveTech(this.delTech, this.pendingDelMeta.x + 2.9, this.pendingDelMeta.z - 2.6, 2.5, dt);
        if (arrived) {
          this.delArrived = true;
          this.delTech.legL.rotation.x = 0;
          this.delTech.legR.rotation.x = 0;
          this.delTech.root.rotation.y = Math.atan2(-2.9, 2.6);
        }
      }

      if (this.pendingFamMeta && !this.famTech) {
        this.pendingFamTimer -= dt;
        if (this.pendingFamTimer <= 0) {
          const sx = this.pendingFamMeta.x - 19;
          const sz = this.pendingFamMeta.z + 10;
          const famNpc = this.buildSimplePerson('crime-fam-p', this.activeNode, sx, sz, Math.atan2(19, -10), {
            shirtHex: this.pendingFamMeta.gender === 'f' ? '#db2777' : '#2563eb',
            pantsHex: '#1e293b',
            skinHex: '#d4a373',
            hairHex: '#27272a',
            crying: false,
          });
          this.addBubble(
            famNpc.root,
            'cfam-p',
            2.25,
            [this.pendingFamMeta.roleLabel, 'Meu Deus, não acredito...', 'Pede ajuda!'],
            '#38bdf8'
          );
          this.famTech = { ...famNpc, x: sx, z: sz, yaw: Math.atan2(19, -10), walkPhase: 0 };
        }
      }
      if (this.famTech && this.pendingFamMeta && !this.famArrived) {
        const arrived = this.moveTech(this.famTech, this.pendingFamMeta.x - 3.0, this.pendingFamMeta.z + 1.4, 2.3, dt);
        if (arrived) {
          this.famArrived = true;
          this.famTech.legL.rotation.x = 0;
          this.famTech.legR.rotation.x = 0;
          this.famTech.root.rotation.y = Math.atan2(3.0, -1.4);
          // Start crying animation ONLY after arriving beside the body!
          if (this.famTech.head) {
            const tearMat = this.mkMat('fam_tear_arr', '#38bdf8', 0.3, '#0284c7');
            const tearL = MeshBuilder.CreateBox('fam_tl_arr', { width: 0.04, height: 0.07, depth: 0.03 }, this.scene);
            tearL.position.set(-0.08, 0.13, 0.2);
            tearL.material = tearMat;
            tearL.parent = this.famTech.head;
            const tearR = MeshBuilder.CreateBox('fam_tr_arr', { width: 0.04, height: 0.07, depth: 0.03 }, this.scene);
            tearR.position.set(0.08, 0.13, 0.2);
            tearR.material = tearMat;
            tearR.parent = this.famTech.head;
            this.cryingRefs.push({
              armL: this.famTech.armL,
              armR: this.famTech.armR,
              head: this.famTech.head,
              tearL,
              tearR,
              phase: Math.random() * Math.PI * 2,
            });
          }
        }
      }

      // 3. Fallen Police Officer Honor Guard (2 uniformed PM officers walk in, place floral wreath + candles + half-mast flag, and salute!)
      if (this.pendingHonorMeta && !this.honorGuardA && !this.honorGuardB) {
        this.pendingHonorTimer -= dt;
        if (this.pendingHonorTimer <= 0) {
          const sxA = this.pendingHonorMeta.x - 16;
          const szA = this.pendingHonorMeta.z - 11;
          const sxB = this.pendingHonorMeta.x + 16;
          const szB = this.pendingHonorMeta.z - 11;
          const gA = this.buildSimplePerson('pm-hon-a', this.activeNode, sxA, szA, Math.atan2(16, 11), {
            shirtHex: '#1e3a8a',
            pantsHex: '#0f172a',
            skinHex: '#e0ac69',
            hairHex: '#1c1917',
            police: true,
          });
          const gB = this.buildSimplePerson('pm-hon-b', this.activeNode, sxB, szB, Math.atan2(-16, 11), {
            shirtHex: '#1e3a8a',
            pantsHex: '#0f172a',
            skinHex: '#c68642',
            hairHex: '#09090b',
            police: true,
          });
          // Ceremonial white gloves on saluting arms
          const gloveMat = this.mkMat('hon-glv', '#f8fafc', 0.15);
          for (const g of [gA, gB]) {
            const glR = MeshBuilder.CreateBox('hon-gl-r', { width: 0.19, height: 0.14, depth: 0.19 }, this.scene);
            glR.position.set(0, -0.5, 0);
            glR.material = gloveMat;
            glR.parent = g.armR;
            const glL = MeshBuilder.CreateBox('hon-gl-l', { width: 0.19, height: 0.14, depth: 0.19 }, this.scene);
            glL.position.set(0, -0.5, 0);
            glL.material = gloveMat;
            glL.parent = g.armL;
          }
          this.addBubble(gA.root, 'pmh-ba', 2.28, ['🫡 Guarda de Honra', 'Luto • 7º BPM'], '#93c5fd');
          this.addBubble(gB.root, 'pmh-bb', 2.28, ['Continência ao irmão', 'Descanse em paz'], '#93c5fd');
          this.honorGuardA = { ...gA, x: sxA, z: szA, yaw: Math.atan2(16, 11), walkPhase: 0 };
          this.honorGuardB = { ...gB, x: sxB, z: szB, yaw: Math.atan2(-16, 11), walkPhase: 0 };
          this.onToast?.('🫡 Guarda de Honra do 7º BPM chegou para prestar homenagem ao policial!');
        }
      }
      if (this.honorGuardA && this.honorGuardB && this.pendingHonorMeta && !this.honorArrived) {
        const txA = this.pendingHonorMeta.x - 2.15;
        const tzA = this.pendingHonorMeta.z - 1.55;
        const txB = this.pendingHonorMeta.x + 2.15;
        const tzB = this.pendingHonorMeta.z - 1.55;
        const okA = this.moveTech(this.honorGuardA, txA, tzA, 2.35, dt);
        const okB = this.moveTech(this.honorGuardB, txB, tzB, 2.35, dt);
        if (okA && okB) {
          this.honorArrived = true;
          this.honorGuardA.legL.rotation.x = 0;
          this.honorGuardA.legR.rotation.x = 0;
          this.honorGuardB.legL.rotation.x = 0;
          this.honorGuardB.legR.rotation.x = 0;
          this.honorGuardA.root.rotation.y = Math.atan2(2.15, 1.55);
          this.honorGuardB.root.rotation.y = Math.atan2(-2.15, 1.55);
          // Crisp military salute (continência militar)!
          this.honorGuardA.armR.rotation.set(-2.18, 0.25, -0.35);
          this.honorGuardB.armR.rotation.set(-2.18, 0.25, -0.35);
          if (!this.honorShrineNode) {
            this.honorShrineNode = this.buildPoliceHonorShrine(
              this.activeNode,
              this.pendingHonorMeta.x + 1.9,
              this.pendingHonorMeta.z + 1.35
            );
          }
        }
      }
    }

    // Subtle candle flicker & half-mast flag breeze on police memorial shrine
    if (this.honorCandleMats.length > 0) {
      for (let ci = 0; ci < this.honorCandleMats.length; ci++) {
        const flk = 0.72 + Math.sin(this.animTime * 9.5 + ci * 2.1) * 0.28;
        this.honorCandleMats[ci].emissiveColor = new Color3(1.0 * flk, 0.48 * flk, 0.08 * flk);
      }
    }
    if (this.honorFlagMesh) {
      this.honorFlagMesh.rotation.y = Math.sin(this.animTime * 2.4) * 0.14;
    }

    // Flash parked crime car giroflex + IML blue beacon + camera REC LED
    const fast = Math.sin(this.animTime * 15) > 0;
    if (this.beaconLMat && this.beaconRMat) {
      this.beaconLMat.emissiveColor = fast ? new Color3(1, 0.06, 0.06) : new Color3(0.2, 0.02, 0.02);
      this.beaconRMat.emissiveColor = fast ? new Color3(0.2, 0.02, 0.02) : new Color3(1, 0.06, 0.06);
    }
    if (this.imlBeaconMat) {
      this.imlBeaconMat.emissiveColor = fast ? new Color3(0.05, 0.6, 1.0) : new Color3(0.02, 0.12, 0.35);
    }
    if (this.ambBeaconMat) {
      this.ambBeaconMat.emissiveColor = fast ? new Color3(1.0, 0.14, 0.04) : new Color3(0.32, 0.06, 0.02);
    }
    if (this.groundGlowMat) {
      this.groundGlowMat.alpha = fast ? 0.65 : 0.42;
    }
    if (this.recLightMat) {
      this.recLightMat.emissiveColor = Math.sin(this.animTime * 6) > 0 ? new Color3(1, 0.1, 0.1) : new Color3(0.2, 0.02, 0.02);
    }
    if (this.reporterArmR) {
      this.reporterArmR.rotation.x = -1.15 + Math.sin(this.animTime * 3.8) * 0.08;
    }

    // Animate crying onlookers
    for (const c of this.cryingRefs) {
      const s = Math.sin(this.animTime * 7.5 + c.phase);
      c.head.rotation.x = 0.26 + s * 0.08;
      c.armL.rotation.x = -2.25 + s * 0.06;
      c.armR.rotation.x = -2.25 - s * 0.06;
      const drop = ((this.animTime * 1.4 + c.phase) % 1.0) * 0.12;
      c.tearL.position.y = 0.16 - drop;
      c.tearR.position.y = 0.16 - ((drop + 0.06) % 0.12);
    }

    // Speech bubbles visible when nearby
    const sx = this.report?.x ?? 0;
    const sz = this.report?.z ?? 0;
    const near = Math.hypot(playerPos.x - sx, playerPos.z - sz) < 22;
    for (const b of this.bubbles) {
      b.mesh.setEnabled(near);
      if (!near) continue;
      b.timer -= dt;
      if (b.timer <= 0) {
        b.timer = 4.2 + Math.random() * 2.5;
        b.idx = (b.idx + 1) % b.lines.length;
        this.drawSpeechBubble(b, b.lines[b.idx]);
      }
    }

    // Stream live real-time 3D ENG camera feed to Canal 14 TV screen when watching
    this.updateLiveFeed(dt);
  }

  public dispose(): void {
    this.disposed = true;
    this.liveFeedCanvas = null;
    this.syncLiveRttAttachment();
    if (this.liveRtt) {
      this.liveRtt.dispose();
      this.liveRtt = null;
    }
    if (this.liveCam) {
      this.liveCam.dispose();
      this.liveCam = null;
    }
    this.liveOffscreen = null;
    this.liveOffscreenCtx = null;
    this.clearActiveScene(true);
    this.root.dispose();
  }
}
