import {
  Color3,
  DynamicTexture,
  Engine,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { AABB } from './shapes';
import { soundManager } from './sound';

export interface CrimeSceneReport {
  id: number;
  active: boolean;
  streetName: string;
  victimName: string;
  reporterName: string;
  headline: string;
  detail: string;
  timeLabel: string;
  x: number;
  z: number;
}

interface CrimeSpot {
  x: number;
  z: number;
  streetName: string;
  carOffsetX: number;
  carOffsetZ: number;
  carYaw: number;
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

const CRIME_SPOTS: CrimeSpot[] = [
  { x: 38.0, z: 12.0, streetName: 'Av. Horizonte Central', carOffsetX: 0, carOffsetZ: -6.2, carYaw: 0 },
  { x: 44.0, z: -22.0, streetName: 'Av. Horizonte Central', carOffsetX: 0, carOffsetZ: 6.2, carYaw: Math.PI },
  { x: -4.5, z: 28.0, streetName: 'Rua das Acácias', carOffsetX: 0, carOffsetZ: -6.0, carYaw: 0 },
  { x: -7.5, z: -28.0, streetName: 'Rua das Acácias', carOffsetX: 0, carOffsetZ: 6.0, carYaw: Math.PI },
  { x: 18.0, z: -48.0, streetName: 'Av. do Sol Poente', carOffsetX: -6.2, carOffsetZ: 0, carYaw: Math.PI / 2 },
  { x: 16.0, z: 46.5, streetName: 'Rua das Bromélias', carOffsetX: -6.2, carOffsetZ: 0, carYaw: Math.PI / 2 },
  { x: 62.0, z: 48.0, streetName: 'Rua das Bromélias', carOffsetX: 6.2, carOffsetZ: 0, carYaw: -Math.PI / 2 },
  { x: -32.0, z: -46.5, streetName: 'Av. do Sol Poente', carOffsetX: 6.2, carOffsetZ: 0, carYaw: -Math.PI / 2 },
];

const VICTIM_NAMES = [
  'Carlos Eduardo',
  'Rafael Mendes',
  'Lucas Ferreira',
  'Marcelo Alves',
  'Diego Souza',
  'André Rocha',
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
  private groundGlowMat: StandardMaterial | null = null;
  private recLightMat: StandardMaterial | null = null;
  private reporterArmR: TransformNode | null = null;
  private animTime = 0;
  private nextSpawnTimer = 32; // First incident appears shortly so the city feels alive
  private activeTimeLeft = 0;
  private caseCounter = 0;
  private lastSpotIdx = -1;
  private report: CrimeSceneReport | null = null;
  private onReportChange: ((report: CrimeSceneReport | null) => void) | null = null;
  private onToast: ((msg: string) => void) | null = null;
  private getTimeLabel: (() => string) | null = null;
  private lastPlayerPos: Vector3 = new Vector3(0, 6, 0);
  private disposed = false;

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
    // Main irregular pool
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 96);
    grad.addColorStop(0, 'rgba(72, 4, 8, 0.96)');
    grad.addColorStop(0.45, 'rgba(135, 10, 16, 0.9)');
    grad.addColorStop(0.75, 'rgba(165, 16, 20, 0.55)');
    grad.addColorStop(1, 'rgba(120, 8, 12, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(128, 128, 92, 68, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Secondary pool + splatters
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
    }
  ): { root: TransformNode; armL: TransformNode; armR: TransformNode; head: TransformNode } {
    const pRoot = new TransformNode(name, this.scene);
    pRoot.position.set(x, ROAD_Y, z);
    pRoot.rotation.y = yaw;
    pRoot.parent = parent;

    const skinMat = this.mkMat(`${name}_sk`, opts.skinHex);
    const shirtMat = this.mkMat(`${name}_sh`, opts.shirtHex);
    const pantsMat = this.mkMat(`${name}_pt`, opts.pantsHex);
    const hairMat = this.mkMat(`${name}_hr`, opts.hairHex);

    const legL = MeshBuilder.CreateBox(`${name}_ll`, { width: 0.2, height: 0.68, depth: 0.2 }, this.scene);
    legL.position.set(-0.12, 0.34, 0);
    legL.material = pantsMat;
    legL.parent = pRoot;

    const legR = MeshBuilder.CreateBox(`${name}_lr`, { width: 0.2, height: 0.68, depth: 0.2 }, this.scene);
    legR.position.set(0.12, 0.34, 0);
    legR.material = pantsMat;
    legR.parent = pRoot;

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
    hairCap.material = opts.police ? this.mkMat(`${name}_cap`, '#0f172a') : hairMat;
    hairCap.parent = head;

    // Simple dark eyes
    const eyeMat = this.mkMat(`${name}_eye`, '#111827');
    for (const sx of [-0.08, 0.08]) {
      const e = MeshBuilder.CreateBox(`${name}_e_${sx}`, { width: 0.05, height: 0.04, depth: 0.02 }, this.scene);
      e.position.set(sx, 0.21, 0.19);
      e.material = eyeMat;
      e.parent = head;
    }

    if (opts.police) {
      const brim = MeshBuilder.CreateBox(`${name}_brim`, { width: 0.38, height: 0.03, depth: 0.16 }, this.scene);
      brim.position.set(0, 0.31, 0.24);
      brim.material = this.mkMat(`${name}_br`, '#0f172a');
      brim.parent = head;
      // Tactical carbine across chest
      const gunMat = this.mkMat(`${name}_gun`, '#111827', 0.45);
      const gun = MeshBuilder.CreateBox(`${name}_gn`, { width: 0.06, height: 0.11, depth: 0.72 }, this.scene);
      gun.position.set(-0.04, -0.34, 0.28);
      gun.material = gunMat;
      gun.parent = armR;
      armR.rotation.x = -0.85;
      armL.rotation.x = -0.65;
    }

    if (opts.reporter) {
      // Canal 14 microphone with red cube flag!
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
      // Shoulder TV camera with blinking red REC LED!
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

    return { root: pRoot, armL, armR, head };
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

    // Ground glow disc (additive, zero extra PointLight!)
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

    // Wheels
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

  public triggerCrimeSceneNow(): void {
    this.clearActiveScene(true);
    let idx = Math.floor(Math.random() * CRIME_SPOTS.length);
    if (idx === this.lastSpotIdx) idx = (idx + 1) % CRIME_SPOTS.length;
    this.lastSpotIdx = idx;
    const spot = CRIME_SPOTS[idx];
    const victimName = VICTIM_NAMES[Math.floor(Math.random() * VICTIM_NAMES.length)];
    const reporterName = REPORTER_NAMES[Math.floor(Math.random() * REPORTER_NAMES.length)];
    this.caseCounter += 1;

    const grp = new TransformNode(`crime-scene-${this.caseCounter}`, this.scene);
    grp.parent = this.root;
    this.activeNode = grp;

    // 1. Realistic crimson blood pool & splatters right on asphalt!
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

    // 2. Dead victim lying flat on the ground covered in blood!
    const vic = new TransformNode('crime-victim', this.scene);
    vic.position.set(spot.x, ROAD_Y + 0.14, spot.z);
    vic.rotation.set(Math.PI / 2, 0.55, 0);
    vic.parent = grp;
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

    // 3. Yellow-and-black police tape perimeter ("POLÍCIA • NÃO ULTRAPASSE") + 4 stanchion posts!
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
      // Double yellow caution tape ribbons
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

    // Solid perimeter colliders so player & cars CANNOT cross the yellow police tape!
    const t = 0.14;
    this.tapeColliders = [
      { minX: spot.x - TAPE_HALF, maxX: spot.x + TAPE_HALF, minY: 6.0, maxY: 7.8, minZ: spot.z - TAPE_HALF - t, maxZ: spot.z - TAPE_HALF + t },
      { minX: spot.x - TAPE_HALF, maxX: spot.x + TAPE_HALF, minY: 6.0, maxY: 7.8, minZ: spot.z + TAPE_HALF - t, maxZ: spot.z + TAPE_HALF + t },
      { minX: spot.x - TAPE_HALF - t, maxX: spot.x - TAPE_HALF + t, minY: 6.0, maxY: 7.8, minZ: spot.z - TAPE_HALF, maxZ: spot.z + TAPE_HALF },
      { minX: spot.x + TAPE_HALF - t, maxX: spot.x + TAPE_HALF + t, minY: 6.0, maxY: 7.8, minZ: spot.z - TAPE_HALF, maxZ: spot.z + TAPE_HALF },
    ];

    // 4. Parked PM patrol car with flashing giroflex
    this.buildParkedCrimeCar(grp, spot.x + spot.carOffsetX, spot.z + spot.carOffsetZ, spot.carYaw);

    // 5. Two Armed PM Officers guarding inside the tape
    const off1 = this.buildSimplePerson('crime-off-1', grp, spot.x - 1.9, spot.z - 2.1, Math.atan2(1.9, 2.1), {
      shirtHex: '#1e293b',
      pantsHex: '#0f172a',
      skinHex: '#c68642',
      hairHex: '#111827',
      police: true,
    });
    this.addBubble(off1.root, 'co1', 2.25, ['Afaste-se da fita!', 'Área isolada pela PM!'], '#ef4444');
    this.buildSimplePerson('crime-off-2', grp, spot.x + 2.1, spot.z + 1.8, Math.atan2(-2.1, -1.8), {
      shirtHex: '#1e293b',
      pantsHex: '#0f172a',
      skinHex: '#e0ac69',
      hairHex: '#27272a',
      police: true,
    });

    // 6. Canal 14 Live TV Reporter + Camera Operator!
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
    this.addBubble(
      rep.root,
      'crep',
      2.3,
      [
        'AO VIVO no Canal 14!',
        `Homicídio em ${spot.streetName}!`,
        'A PM isolou toda a área!',
      ],
      '#ef4444'
    );
    this.buildSimplePerson('crime-cam', grp, camX, camZ, Math.atan2(repX - camX, repZ - camZ), {
      shirtHex: '#111827',
      pantsHex: '#334155',
      skinHex: '#c68642',
      hairHex: '#09090b',
      cameraman: true,
    });

    // 7. Crowd around the yellow tape — 3 crying with hands to face & tears!
    const onlookers: Array<{
      dx: number;
      dz: number;
      shirt: string;
      pants: string;
      skin: string;
      hair: string;
      crying: boolean;
      lines?: string[];
    }> = [
      {
        dx: -4.8,
        dz: 0.4,
        shirt: '#7c3aed',
        pants: '#1f2937',
        skin: '#e0ac69',
        hair: '#1c1917',
        crying: true,
        lines: ['Meu Deus, não acredito!', 'Ele era gente tão boa...', '😭😭 Que tristeza!'],
      },
      {
        dx: -4.5,
        dz: 2.3,
        shirt: '#db2777',
        pants: '#1e3a8a',
        skin: '#f1c27d',
        hair: '#451a03',
        crying: true,
        lines: ['Chama a mãe dele...', 'Não para de tremer...', 'Que horror!'],
      },
      {
        dx: 0.8,
        dz: 4.9,
        shirt: '#0284c7',
        pants: '#1e293b',
        skin: '#8d5524',
        hair: '#09090b',
        crying: true,
        lines: ['Acabou de acontecer aqui!', 'Ninguém merece isso...'],
      },
      {
        dx: -1.4,
        dz: 5.0,
        shirt: '#059669',
        pants: '#334155',
        skin: '#d4a373',
        hair: '#292524',
        crying: false,
        lines: ['Olha o tanto de sangue...', 'A cidade tá perigosa!'],
      },
      {
        dx: 4.5,
        dz: 2.8,
        shirt: '#f59e0b',
        pants: '#1f2937',
        skin: '#c68642',
        hair: '#18181b',
        crying: false,
        lines: ['Vai passar no Canal 14!'],
      },
    ];
    onlookers.forEach((ol, i) => {
      const p = this.buildSimplePerson(
        `crime-crowd-${i}`,
        grp,
        spot.x + ol.dx,
        spot.z + ol.dz,
        Math.atan2(-ol.dx, -ol.dz),
        {
          shirtHex: ol.shirt,
          pantsHex: ol.pants,
          skinHex: ol.skin,
          hairHex: ol.hair,
          crying: ol.crying,
        }
      );
      if (ol.lines) {
        this.addBubble(p.root, `ccr-${i}`, 2.2, ol.lines, ol.crying ? '#38bdf8' : '#facc15');
      }
    });

    const timeLabel = this.getTimeLabel?.() ?? 'Agora';
    this.activeTimeLeft = 165; // Stays on the street ~2m45s
    this.report = {
      id: this.caseCounter,
      active: true,
      streetName: spot.streetName,
      victimName,
      reporterName,
      headline: `HOMICÍDIO NA ${spot.streetName.toUpperCase()}`,
      detail: `A vítima, identificada como ${victimName}, foi encontrada caída sem vida com marcas de sangue no asfalto. A Polícia Militar isolou o local com fita amarela enquanto moradores choram ao redor. Equipe do Canal 14 ao vivo.`,
      timeLabel,
      x: spot.x,
      z: spot.z,
    };
    const distToPlayer = Math.hypot(this.lastPlayerPos.x - spot.x, this.lastPlayerPos.z - spot.z);
    soundManager.playGunshots(distToPlayer, 2 + Math.floor(Math.random() * 3));
    this.onReportChange?.(this.report);
    this.onToast?.(`💥 Tiros ouvidos na ${spot.streetName}! Veja na rua ou no Canal 14 da TV.`);
  }

  private clearActiveScene(silent = false): void {
    this.bubbles = [];
    this.cryingRefs = [];
    this.tapeColliders = [];
    this.beaconLMat = null;
    this.beaconRMat = null;
    this.groundGlowMat = null;
    this.recLightMat = null;
    this.reporterArmR = null;
    if (this.activeNode) {
      this.activeNode.dispose(false, true);
      this.activeNode = null;
    }
    this.activeMats.forEach((m) => m.dispose());
    this.activeMats = [];
    this.activeTexs.forEach((t) => t.dispose());
    this.activeTexs = [];
    if (!silent && this.report && this.report.active) {
      this.report = { ...this.report, active: false };
      this.onReportChange?.(this.report);
    }
  }

  public update(dt: number, playerPos: Vector3): void {
    if (this.disposed) return;
    this.lastPlayerPos.copyFrom(playerPos);
    this.animTime += dt;

    if (!this.activeNode) {
      this.nextSpawnTimer -= dt;
      if (this.nextSpawnTimer <= 0) {
        this.triggerCrimeSceneNow();
      }
      return;
    }

    this.activeTimeLeft -= dt;
    if (this.activeTimeLeft <= 0) {
      this.clearActiveScene(false);
      this.nextSpawnTimer = 95 + Math.random() * 55;
      return;
    }

    // Flash parked crime car giroflex + blinking camera REC light!
    const fast = Math.sin(this.animTime * 15) > 0;
    if (this.beaconLMat && this.beaconRMat) {
      this.beaconLMat.emissiveColor = fast ? new Color3(1, 0.06, 0.06) : new Color3(0.2, 0.02, 0.02);
      this.beaconRMat.emissiveColor = fast ? new Color3(0.2, 0.02, 0.02) : new Color3(1, 0.06, 0.06);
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

    // Animate crying onlookers (sobbing shake + falling tear droplets)
    for (const c of this.cryingRefs) {
      const s = Math.sin(this.animTime * 7.5 + c.phase);
      c.head.rotation.x = 0.26 + s * 0.08;
      c.armL.rotation.x = -2.25 + s * 0.06;
      c.armR.rotation.x = -2.25 - s * 0.06;
      const drop = ((this.animTime * 1.4 + c.phase) % 1.0) * 0.12;
      c.tearL.position.y = 0.16 - drop;
      c.tearR.position.y = 0.16 - ((drop + 0.06) % 0.12);
    }

    // Show speech bubbles only when player is nearby (clean & zero-clutter!)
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
  }

  public dispose(): void {
    this.disposed = true;
    this.clearActiveScene(true);
    this.root.dispose();
  }
}
