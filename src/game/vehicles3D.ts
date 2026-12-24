import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';
import type { AABB } from './shapes';
import { rayIntersectVehicleObb, type VehicleRayHit } from './worldSimulation';

export type VehicleSeatIndex = 0 | 1 | 2;

export const VEHICLE_SEAT_LABELS: Record<VehicleSeatIndex, string> = {
  0: 'Motorista',
  1: 'Passageiro (Frente)',
  2: 'Banco de Trás',
};

export interface VehicleNetState {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steer: number;
  seats: [string | null, string | null, string | null]; // playerId or 'local'
  t: number;
}

export interface VehicleHudInfo {
  carId: string;
  carName: string;
  seat: VehicleSeatIndex;
  seatLabel: string;
  speedKmh: number;
  occupiedCount: number;
  seats: [string | null, string | null, string | null];
}

export interface NearbyVehicleInfo {
  carId: string;
  carName: string;
  distance: number;
  freeSeat: VehicleSeatIndex | null;
  occupiedCount: number;
}

interface CarInstance {
  id: string;
  name: string;
  colorHex: string;
  style: 'hatch' | 'sedan' | 'suv';
  root: TransformNode;
  steeringWheel: TransformNode;
  frontWheelPivots: [TransformNode, TransformNode];
  wheelSpinNodes: Mesh[];
  brakeMat: StandardMaterial;
  headlightMat: StandardMaterial;
  headlightPool: PointLight;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number; // 0 = facing +Z
  pitch: number; // + = nose down (Babylon YXZ)
  roll: number;  // + = right side up
  pitchVel: number;
  rollVel: number;
  accelPitch: number;
  steerRoll: number;
  lastSpeed: number;
  grounded: boolean;
  speed: number;
  steer: number;
  wheelAngle: number;
  seats: [string | null, string | null, string | null];
  // Rigid-body bump & collision state
  halfW: number;
  halfL: number;
  roofY: number;
  mass: number;
  knockVx: number;
  knockVz: number;
  yawVel: number;
  bumpActiveUntilMs: number;
  lastImpactMs: number;
  hp: number;
  dirtyNet: boolean;
  // Remote interpolation targets
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  targetSpeed: number;
  targetSteer: number;
  lastRemoteMs: number;
  lastRemotePacketT: number;
}

interface ObbHit {
  hit: boolean;
  nx: number; // unit normal pointing from B -> A
  nz: number;
  depth: number;
  contactX: number;
  contactZ: number;
}

const WHEEL_HALF_TRACK = 0.88;
const WHEEL_HALF_BASE = 1.24;
const WHEEL_BASE = WHEEL_HALF_BASE * 2;
const WHEEL_TRACK = WHEEL_HALF_TRACK * 2;
const MAX_CLIMB_HEIGHT = 0.56;
const MAX_TILT_RAD = 0.42;
const SUBSTEP_MAX_DIST = 0.16;

// Local eye positions for the 3 seats inside the car cabin (car faces +Z)
const SEAT_EYE_LOCAL: Record<VehicleSeatIndex, Vector3> = {
  0: new Vector3(-0.44, 1.38, 0.14), // Motorista (esquerda)
  1: new Vector3(0.44, 1.38, 0.14),  // Passageiro frente (direita)
  2: new Vector3(0.0, 1.41, -0.78),  // Passageiro banco de trás
};

export const INITIAL_VEHICLES: Array<{
  id: string;
  name: string;
  colorHex: string;
  style: 'hatch' | 'sedan' | 'suv';
  x: number;
  z: number;
  yaw: number;
}> = [
  {
    id: 'car-manoel-preto',
    name: 'Hatch Preto',
    colorHex: '#18181b',
    style: 'hatch',
    x: -6.0,
    z: 14.5,
    yaw: 0, // facing North on Rua das Acácias right outside the main house!
  },
  {
    id: 'car-mercado-prata',
    name: 'Sedan Prata',
    colorHex: '#cbd5e1',
    style: 'sedan',
    x: 52.0,
    z: -2.0,
    yaw: 0, // in front of Supermercado Horizonte
  },
  {
    id: 'car-av-vermelho',
    name: 'SUV Vermelho',
    colorHex: '#b91c1c',
    style: 'suv',
    x: 37.8,
    z: 22.0,
    yaw: Math.PI, // facing South on Av. Horizonte Central
  },
  {
    id: 'car-praca-azul',
    name: 'Hatch Azul',
    colorHex: '#1d4ed8',
    style: 'hatch',
    x: 14.0,
    z: -48.6,
    yaw: -Math.PI / 2, // facing West on Av. do Sol Poente
  },
];

export class Vehicles3D {
  private cars = new Map<string, CarInstance>();
  private textures: DynamicTexture[] = [];
  private disposed = false;
  private isNight = false;
  private isSunset = false;
  private lastCollisionQuery: (bx: number, by: number, bz: number) => AABB[] = () => [];
  private lastBoxColliderQuery: (
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number
  ) => AABB[] = () => [];
  private onImpactCallback: ((intensity: number, kind: 'wall' | 'car') => void) | null = null;
  private bumpedNetThrottle = 0;

  // Shared materials
  private rubberMat: StandardMaterial;
  private rimMat: StandardMaterial;
  private chromeMat: StandardMaterial;
  private darkTrimMat: StandardMaterial;
  private dashMat: StandardMaterial;
  private seatMat: StandardMaterial;
  private glassMat: StandardMaterial;
  private plateMat: StandardMaterial;
  private clusterMat: StandardMaterial;

  constructor(private scene: Scene) {
    this.rubberMat = this.makeColorMat('veh-rubber', '#141518', 0.08);
    this.rimMat = this.makeColorMat('veh-rim', '#d1d5db', 0.72);
    this.chromeMat = this.makeColorMat('veh-chrome', '#f1f5f9', 0.8);
    this.darkTrimMat = this.makeColorMat('veh-trim', '#1f2937', 0.16);
    this.dashMat = this.makeColorMat('veh-dash', '#111318', 0.12);
    this.seatMat = this.makeColorMat('veh-seat', '#27272a', 0.08);

    this.glassMat = this.makeColorMat('veh-glass', '#bae6fd', 0.78);
    this.glassMat.alpha = 0.22;
    this.glassMat.specularPower = 96;
    this.glassMat.backFaceCulling = false;

    const plateTex = new DynamicTexture('veh-plate-tex', { width: 256, height: 84 }, scene, true);
    const pctx = plateTex.getContext() as CanvasRenderingContext2D;
    pctx.fillStyle = '#f8fafc';
    pctx.fillRect(0, 0, 256, 84);
    pctx.fillStyle = '#1d4ed8';
    pctx.fillRect(0, 0, 256, 22);
    pctx.fillStyle = '#ffffff';
    pctx.font = 'bold 14px Arial';
    pctx.textAlign = 'center';
    pctx.fillText('REAL CRAFT • NOVA SERRA', 128, 16);
    pctx.fillStyle = '#0f172a';
    pctx.font = 'bold 42px monospace';
    pctx.fillText('BRC5E83', 128, 66);
    plateTex.update();
    this.textures.push(plateTex);
    this.plateMat = new StandardMaterial('veh-plate-mat', scene);
    this.plateMat.diffuseTexture = plateTex;
    this.plateMat.specularColor = Color3.Black();

    const clusterTex = new DynamicTexture('veh-cluster-tex', { width: 256, height: 96 }, scene, true);
    const cctx = clusterTex.getContext() as CanvasRenderingContext2D;
    cctx.fillStyle = '#09090b';
    cctx.fillRect(0, 0, 256, 96);
    cctx.strokeStyle = '#38bdf8';
    cctx.lineWidth = 4;
    cctx.beginPath(); cctx.arc(64, 54, 34, Math.PI * 0.8, Math.PI * 2.2); cctx.stroke();
    cctx.beginPath(); cctx.arc(192, 54, 34, Math.PI * 0.8, Math.PI * 2.2); cctx.stroke();
    cctx.fillStyle = '#e0f2fe';
    cctx.font = 'bold 20px monospace';
    cctx.textAlign = 'center';
    cctx.fillText('KM/H', 64, 62);
    cctx.fillText('RPM', 192, 62);
    cctx.fillStyle = '#22c55e';
    cctx.fillText('D', 128, 56);
    clusterTex.update();
    this.textures.push(clusterTex);
    this.clusterMat = new StandardMaterial('veh-cluster-mat', scene);
    this.clusterMat.diffuseTexture = clusterTex;
    this.clusterMat.emissiveColor = new Color3(0.45, 0.55, 0.65);

    for (const def of INITIAL_VEHICLES) {
      this.spawnCar(def.id, def.name, def.colorHex, def.style, def.x, 6.082, def.z, def.yaw);
    }
  }

  public setWorldColliderQuery(fn: (bx: number, by: number, bz: number) => AABB[]): void {
    this.lastCollisionQuery = fn;
    for (const car of this.cars.values()) {
      this.settleCarInstant(car);
    }
  }

  public setBoxColliderQuery(
    fn: (minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number) => AABB[]
  ): void {
    this.lastBoxColliderQuery = fn;
  }

  public setOnImpactCallback(fn: ((intensity: number, kind: 'wall' | 'car') => void) | null): void {
    this.onImpactCallback = fn;
  }

  private makeColorMat(name: string, hex: string, spec = 0.25): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(spec, spec, spec);
    return m;
  }

  private spawnCar(
    id: string,
    name: string,
    colorHex: string,
    style: 'hatch' | 'sedan' | 'suv',
    x: number,
    y: number,
    z: number,
    yaw: number
  ): CarInstance {
    const root = new TransformNode(`vehicle-${id}`, this.scene);
    root.position.set(x, y, z);
    root.rotation.y = yaw;

    const bodyMat = new StandardMaterial(`veh-body-${id}`, this.scene);
    bodyMat.diffuseColor = Color3.FromHexString(colorHex);
    bodyMat.specularColor = new Color3(0.55, 0.55, 0.60);
    bodyMat.specularPower = 48;

    const headlightMat = new StandardMaterial(`veh-hl-${id}`, this.scene);
    headlightMat.diffuseColor = new Color3(1, 0.98, 0.9);
    headlightMat.emissiveColor = new Color3(0.35, 0.34, 0.28);

    const brakeMat = new StandardMaterial(`veh-bl-${id}`, this.scene);
    brakeMat.diffuseColor = new Color3(0.65, 0.05, 0.05);
    brakeMat.emissiveColor = new Color3(0.18, 0.01, 0.01);

    const mkBox = (n: string, w: number, h: number, d: number, px: number, py: number, pz: number, mat: StandardMaterial, rotX = 0) => {
      const m = MeshBuilder.CreateBox(n, { width: w, height: h, depth: d }, this.scene);
      m.position.set(px, py, pz);
      if (rotX !== 0) m.rotation.x = rotX;
      m.material = mat;
      m.parent = root;
      m.isPickable = false;
      return m;
    };

    const isSuv = style === 'suv';
    const isSedan = style === 'sedan';
    const bodyLen = isSedan ? 4.4 : 4.05;
    const roofY = isSuv ? 1.72 : 1.56;
    const beltY = 0.99;
    const wsBotY = 0.98;
    const wsBotZ = isSedan ? 1.02 : 0.90;
    const roofZ1 = isSedan ? 0.48 : 0.42;
    const roofZ0 = isSedan ? -0.96 : isSuv ? -1.62 : -1.46;
    const rwBotY = 1.01;
    const rwBotZ = isSedan ? -1.48 : isSuv ? -1.86 : -1.82;
    const halfW = 0.94;
    const halfL = bodyLen * 0.5 + 0.04;
    const mass = isSuv ? 1.45 : isSedan ? 1.18 : 1.0;

    // Helper: create a sloped panel or pillar connecting exact bottom (y0, z0) -> top (y1, z1)
    // Babylon left-handed +X rotation: local +Y aligns with (0, dy, dz) when rotX = atan2(dz, dy)
    const mkSpanPanel = (
      n: string,
      w: number,
      thickness: number,
      x: number,
      y0: number,
      z0: number,
      y1: number,
      z1: number,
      mat: StandardMaterial
    ) => {
      const dy = y1 - y0;
      const dz = z1 - z0;
      const len = Math.hypot(dy, dz);
      const rotX = Math.atan2(dz, dy);
      return mkBox(n, w, len, thickness, x, (y0 + y1) * 0.5, (z0 + z1) * 0.5, mat, rotX);
    };

    // Helper: create a flush trapezoid side window quad matching sloped A & C pillars
    const mkSideWindow = (n: string, sx: number) => {
      const mesh = new Mesh(n, this.scene);
      const vd = new VertexData();
      // 4 corners: bottom-rear, bottom-front, top-front, top-rear
      vd.positions = [
        sx, beltY, rwBotZ + 0.04,
        sx, beltY, wsBotZ - 0.04,
        sx, roofY - 0.03, roofZ1 - 0.02,
        sx, roofY - 0.03, roofZ0 + 0.02,
      ];
      vd.indices = sx > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      const normals: number[] = [];
      VertexData.ComputeNormals(vd.positions, vd.indices, normals);
      vd.normals = normals;
      vd.applyToMesh(mesh);
      mesh.material = this.glassMat;
      mesh.parent = root;
      mesh.isPickable = false;
      return mesh;
    };

    // Lower chassis & bumpers
    mkBox(`${id}-floor`, 1.78, 0.16, bodyLen - 0.1, 0, 0.42, 0, this.darkTrimMat);
    // Side lower doors (thin hollow walls so 1st-person cabin is completely open inside!)
    mkBox(`${id}-side-l`, 0.10, 0.58, bodyLen - 0.2, -0.87, 0.72, 0, bodyMat);
    mkBox(`${id}-side-r`, 0.10, 0.58, bodyLen - 0.2, 0.87, 0.72, 0, bodyMat);
    // Front hood sloped cleanly from cowl (wsBotZ) down to grille
    const hoodRearZ = wsBotZ + 0.02;
    const hoodFrontZ = bodyLen * 0.5 - 0.04;
    const hoodLen = hoodFrontZ - hoodRearZ;
    mkBox(`${id}-hood`, 1.78, 0.48, hoodLen, 0, 0.72, (hoodRearZ + hoodFrontZ) * 0.5, bodyMat, 0.06);
    // Windshield base cowl panel (seals gap between hood and windshield glass)
    mkBox(`${id}-cowl`, 1.78, 0.10, 0.18, 0, wsBotY - 0.03, wsBotZ, this.darkTrimMat);
    mkBox(`${id}-grille`, 1.05, 0.24, 0.06, 0, 0.62, bodyLen * 0.5 - 0.02, this.darkTrimMat);
    mkBox(`${id}-fbumper`, 1.86, 0.22, 0.18, 0, 0.40, bodyLen * 0.5 - 0.02, this.darkTrimMat);
    mkBox(`${id}-fplate`, 0.48, 0.14, 0.04, 0, 0.42, bodyLen * 0.5 + 0.08, this.plateMat);
    // Rear trunk/tailgate deck flush with bottom of rear window
    const trunkLen = isSedan ? 0.76 : 0.34;
    mkBox(`${id}-trunk`, 1.78, 0.60, trunkLen, 0, 0.74, -bodyLen * 0.5 + trunkLen * 0.5 + 0.04, bodyMat);
    mkBox(`${id}-rbumper`, 1.86, 0.22, 0.18, 0, 0.40, -bodyLen * 0.5 + 0.02, this.darkTrimMat);
    mkBox(`${id}-rplate`, 0.48, 0.14, 0.04, 0, 0.56, -bodyLen * 0.5 - 0.04, this.plateMat);

    // Headlights & Brake lights
    for (const sx of [-0.66, 0.66]) {
      mkBox(`${id}-hl-${sx}`, 0.34, 0.16, 0.08, sx, 0.72, bodyLen * 0.5 - 0.01, headlightMat);
      mkBox(`${id}-bl-${sx}`, 0.36, 0.18, 0.08, sx, 0.80, -bodyLen * 0.5 + 0.01, brakeMat);
      // Side mirrors positioned cleanly at front door edge
      mkBox(`${id}-mir-${sx}`, 0.20, 0.11, 0.14, sx > 0 ? 0.99 : -0.99, 1.06, wsBotZ - 0.22, bodyMat);
    }

    // Cabin Roof (extends smoothly from roofZ0 to roofZ1)
    mkBox(`${id}-roof`, 1.66, 0.08, roofZ1 - roofZ0 + 0.06, 0, roofY, (roofZ0 + roofZ1) * 0.5, bodyMat);
    // Top windshield & rear gasket strips so glass edges sit cleanly inside the roofline
    mkBox(`${id}-ws-top-trim`, 1.64, 0.06, 0.07, 0, roofY - 0.02, roofZ1, this.darkTrimMat);
    mkBox(`${id}-rw-top-trim`, 1.64, 0.06, 0.07, 0, roofY - 0.02, roofZ0, this.darkTrimMat);
    mkBox(`${id}-rw-bot-trim`, 1.72, 0.06, 0.08, 0, rwBotY, rwBotZ, this.darkTrimMat);

    // Exact fitted A / B / C pillars meeting hood cowl, roof corners, and rear deck!
    for (const sx of [-0.81, 0.81]) {
      // A-pillars sloped BACK from cowl (wsBotZ) to roof front edge (roofZ1)
      mkSpanPanel(`${id}-apil-${sx}`, 0.075, 0.075, sx, wsBotY, wsBotZ, roofY, roofZ1, this.darkTrimMat);
      // B-pillars vertical divider
      mkBox(`${id}-bpil-${sx}`, 0.065, roofY - beltY, 0.07, sx, (beltY + roofY) * 0.5, -0.18, this.darkTrimMat);
      // C-pillars sloped FORWARD from rear deck (rwBotZ) to roof rear edge (roofZ0)
      mkSpanPanel(`${id}-cpil-${sx}`, 0.095, 0.095, sx, rwBotY, rwBotZ, roofY, roofZ0, bodyMat);
      // Upper roof door rail connecting A/B/C pillars
      mkBox(`${id}-rail-${sx}`, 0.06, 0.06, roofZ1 - roofZ0 + 0.04, sx, roofY - 0.01, (roofZ0 + roofZ1) * 0.5, this.darkTrimMat);
    }

    // Properly angled Front Windshield (tilted BACK onto the roof!) & Rear Window (tilted FORWARD onto the roof!)
    mkSpanPanel(`${id}-ws`, 1.56, 0.03, 0, wsBotY + 0.01, wsBotZ, roofY - 0.01, roofZ1, this.glassMat);
    mkSpanPanel(`${id}-rwin`, 1.54, 0.03, 0, rwBotY + 0.01, rwBotZ, roofY - 0.01, roofZ0, this.glassMat);
    // Windshield wiper blades resting neatly at base of windshield
    const wsSlopeAngle = Math.atan2(roofZ1 - wsBotZ, roofY - wsBotY);
    for (const wx of [-0.34, 0.24]) {
      const wiper = mkBox(`${id}-wiper-${wx}`, 0.48, 0.025, 0.025, wx, wsBotY + 0.06, wsBotZ - 0.035, this.rubberMat, wsSlopeAngle);
      wiper.rotation.z = -0.08;
    }

    // Flush trapezoid side windows matching the sloped A & C pillars on both sides!
    mkSideWindow(`${id}-swin-l`, -0.835);
    mkSideWindow(`${id}-swin-r`, 0.835);

    // --- Rich First-Person Interior: Dashboard, Speedometer Cluster, Steering Wheel & 3 Seats ---
    const dashZ = wsBotZ - 0.20;
    mkBox(`${id}-dash`, 1.66, 0.28, 0.46, 0, 0.90, dashZ, this.dashMat);
    mkBox(`${id}-cluster`, 0.44, 0.16, 0.04, -0.44, 1.00, dashZ - 0.22, this.clusterMat);
    // Center console + gear shifter
    mkBox(`${id}-console`, 0.28, 0.28, 1.15, 0, 0.62, 0.16, this.darkTrimMat);
    const shifter = MeshBuilder.CreateCylinder(`${id}-shifter`, { height: 0.24, diameter: 0.05, tessellation: 6 }, this.scene);
    shifter.position.set(0, 0.84, 0.24);
    shifter.material = this.chromeMat;
    shifter.parent = root;
    shifter.isPickable = false;
    // Rear-view mirror hanging cleanly just inside top of the windshield
    mkBox(`${id}-rvm`, 0.26, 0.07, 0.05, 0, roofY - 0.15, roofZ1 - 0.08, this.darkTrimMat);

    // Steering Wheel (rotates dynamically when steering!)
    const steeringWheel = new TransformNode(`${id}-steer-node`, this.scene);
    steeringWheel.parent = root;
    steeringWheel.position.set(-0.44, 1.00, 0.42);
    steeringWheel.rotation.x = 0.38;
    const swRim = MeshBuilder.CreateTorus(`${id}-sw-rim`, { diameter: 0.34, thickness: 0.042, tessellation: 16 }, this.scene);
    swRim.rotation.x = Math.PI / 2;
    swRim.material = this.rubberMat;
    swRim.parent = steeringWheel;
    swRim.isPickable = false;
    const swHub = MeshBuilder.CreateCylinder(`${id}-sw-hub`, { height: 0.06, diameter: 0.11, tessellation: 10 }, this.scene);
    swHub.rotation.x = Math.PI / 2;
    swHub.material = this.darkTrimMat;
    swHub.parent = steeringWheel;
    swHub.isPickable = false;
    const swSpoke = MeshBuilder.CreateBox(`${id}-sw-spoke`, { width: 0.30, height: 0.04, depth: 0.03 }, this.scene);
    swSpoke.material = this.chromeMat;
    swSpoke.parent = steeringWheel;
    swSpoke.isPickable = false;

    // 3 Sculpted Seats (Driver front-left, Passenger front-right, Rear wide bench seat!)
    for (const sx of [-0.44, 0.44]) {
      mkBox(`${id}-seat-b-${sx}`, 0.48, 0.12, 0.50, sx, 0.64, 0.08, this.seatMat);
      mkBox(`${id}-seat-bk-${sx}`, 0.46, 0.56, 0.12, sx, 0.94, -0.14, this.seatMat, -0.14);
      mkBox(`${id}-head-${sx}`, 0.24, 0.16, 0.10, sx, 1.28, -0.18, this.seatMat);
    }
    // Rear passenger bench (Seat 2)
    mkBox(`${id}-rseat-b`, 1.48, 0.14, 0.52, 0, 0.68, -0.82, this.seatMat);
    mkBox(`${id}-rseat-bk`, 1.48, 0.54, 0.14, 0, 0.98, -1.08, this.seatMat, -0.12);
    mkBox(`${id}-rhead`, 0.28, 0.15, 0.10, 0, 1.30, -1.12, this.seatMat);

    // --- 4 Spinning Rubber Tires with Silver Alloy Rims ---
    const wheelSpinNodes: Mesh[] = [];
    const frontWheelPivots: [TransformNode, TransformNode] = [
      new TransformNode(`${id}-wp-fl`, this.scene),
      new TransformNode(`${id}-wp-fr`, this.scene),
    ];
    const wheelPositions: Array<[number, number, boolean, number]> = [
      [-0.88, 1.24, true, 0],
      [0.88, 1.24, true, 1],
      [-0.88, -1.24, false, -1],
      [0.88, -1.24, false, -1],
    ];
    wheelPositions.forEach(([wx, wz, isFront, pivotIdx], i) => {
      const parent = isFront ? frontWheelPivots[pivotIdx] : root;
      if (isFront) {
        parent.parent = root;
        parent.position.set(wx, 0.34, wz);
      }
      const tire = MeshBuilder.CreateCylinder(`${id}-tire-${i}`, { height: 0.26, diameter: 0.68, tessellation: 14 }, this.scene);
      tire.rotation.z = Math.PI / 2;
      if (!isFront) tire.position.set(wx, 0.34, wz);
      tire.material = this.rubberMat;
      tire.parent = parent;
      tire.isPickable = false;

      const rim = MeshBuilder.CreateCylinder(`${id}-rim-${i}`, { height: 0.28, diameter: 0.42, tessellation: 10 }, this.scene);
      rim.rotation.z = Math.PI / 2;
      rim.material = this.rimMat;
      rim.parent = tire;
      rim.isPickable = false;

      wheelSpinNodes.push(tire);
    });

    // Dynamic headlight road pool light (turns on at dusk/night when driven or parked)
    const headlightPool = new PointLight(`veh-pool-${id}`, new Vector3(0, 0.85, bodyLen * 0.5 + 2.6), this.scene);
    headlightPool.parent = root;
    headlightPool.diffuse = new Color3(1.0, 0.94, 0.78);
    headlightPool.intensity = 0;
    headlightPool.range = 18;

    const inst: CarInstance = {
      id,
      name,
      colorHex,
      style,
      root,
      steeringWheel,
      frontWheelPivots,
      wheelSpinNodes,
      brakeMat,
      headlightMat,
      headlightPool,
      x,
      y,
      z,
      vy: 0,
      yaw,
      pitch: 0,
      roll: 0,
      pitchVel: 0,
      rollVel: 0,
      accelPitch: 0,
      steerRoll: 0,
      lastSpeed: 0,
      grounded: false,
      speed: 0,
      steer: 0,
      wheelAngle: 0,
      seats: [null, null, null],
      halfW,
      halfL,
      roofY,
      mass,
      knockVx: 0,
      knockVz: 0,
      yawVel: 0,
      bumpActiveUntilMs: 0,
      lastImpactMs: 0,
      hp: 100,
      dirtyNet: false,
      targetX: x,
      targetY: y,
      targetZ: z,
      targetYaw: yaw,
      targetSpeed: 0,
      targetSteer: 0,
      lastRemoteMs: 0,
      lastRemotePacketT: 0,
    };
    this.cars.set(id, inst);
    return inst;
  }

  private getGroundHeightAt(x: number, z: number, refY: number): number | null {
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    const minBy = Math.max(0, Math.floor(refY - 1.5));
    const maxBy = Math.floor(refY + 1.1);
    let bestY: number | null = null;
    const climbCap = refY + MAX_CLIMB_HEIGHT;
    for (let by = maxBy; by >= minBy; by--) {
      const boxes = this.lastCollisionQuery(bx, by, bz);
      if (!boxes || boxes.length === 0) continue;
      for (const b of boxes) {
        if (x >= b.minX - 0.08 && x <= b.maxX + 0.08 && z >= b.minZ - 0.08 && z <= b.maxZ + 0.08) {
          if (b.maxY <= climbCap && (bestY === null || b.maxY > bestY)) {
            bestY = b.maxY;
          }
        }
      }
    }
    return bestY;
  }

  private sampleCarSuspension(car: CarInstance): {
    targetY: number;
    targetPitch: number;
    targetRoll: number;
    hasGround: boolean;
  } {
    const cos = Math.cos(car.yaw);
    const sin = Math.sin(car.yaw);
    const sampleWheel = (lx: number, lz: number): number | null => {
      const wx = car.x + lx * cos + lz * sin;
      const wz = car.z - lx * sin + lz * cos;
      return this.getGroundHeightAt(wx, wz, car.y);
    };
    const fl = sampleWheel(-WHEEL_HALF_TRACK, WHEEL_HALF_BASE);
    const fr = sampleWheel(WHEEL_HALF_TRACK, WHEEL_HALF_BASE);
    const rl = sampleWheel(-WHEEL_HALF_TRACK, -WHEEL_HALF_BASE);
    const rr = sampleWheel(WHEEL_HALF_TRACK, -WHEEL_HALF_BASE);

    const vals = [fl, fr, rl, rr].filter((v): v is number => v !== null);
    if (vals.length === 0) {
      return { targetY: car.y, targetPitch: 0, targetRoll: 0, hasGround: false };
    }
    const avgAll = vals.reduce((s, v) => s + v, 0) / vals.length;
    const hFL = fl ?? avgAll;
    const hFR = fr ?? avgAll;
    const hRL = rl ?? avgAll;
    const hRR = rr ?? avgAll;

    const frontAvg = (hFL + hFR) * 0.5;
    const rearAvg = (hRL + hRR) * 0.5;
    const leftAvg = (hFL + hRL) * 0.5;
    const rightAvg = (hFR + hRR) * 0.5;

    // Slight blend toward highest wheel so chassis never sinks noticeably into a step
    const maxWheel = Math.max(hFL, hFR, hRL, hRR);
    const targetY = avgAll * 0.72 + maxWheel * 0.28;

    // Babylon YXZ Euler: +rotX dips +Z (front) down; +rotZ lifts +X (right) up
    const rawPitch = Math.atan2(rearAvg - frontAvg, WHEEL_BASE);
    const rawRoll = Math.atan2(rightAvg - leftAvg, WHEEL_TRACK);
    const targetPitch = Math.max(-MAX_TILT_RAD, Math.min(MAX_TILT_RAD, rawPitch));
    const targetRoll = Math.max(-MAX_TILT_RAD, Math.min(MAX_TILT_RAD, rawRoll));

    return { targetY, targetPitch, targetRoll, hasGround: true };
  }

  private settleCarInstant(car: CarInstance): void {
    const sample = this.sampleCarSuspension(car);
    if (!sample.hasGround) return;
    car.y = sample.targetY;
    car.vy = 0;
    car.pitch = sample.targetPitch;
    car.roll = sample.targetRoll;
    car.pitchVel = 0;
    car.rollVel = 0;
    car.grounded = true;
    this.syncCarVisuals(car, 0);
  }

  private stepCarSuspension(car: CarInstance, dt: number, longitudinalAccel = 0): void {
    const sample = this.sampleCarSuspension(car);
    const safeDt = Math.min(dt, 0.05);

    if (sample.hasGround) {
      car.grounded = true;
      const dy = sample.targetY - car.y;
      if (dy > 0.02) {
        // Quick smooth lift when climbing a curb/slab
        car.vy += dy * 130 * safeDt;
        car.vy *= Math.max(0, 1 - 14 * safeDt);
      } else if (dy < -0.18) {
        // Gravity drop off a higher block/ledge
        car.vy -= 22.0 * safeDt;
      } else {
        car.vy += dy * 95 * safeDt;
        car.vy *= Math.max(0, 1 - 13 * safeDt);
      }
      car.y += car.vy * safeDt;
      // Never clip deep inside the ground or float wildly away during large hitches
      if (car.y < sample.targetY - 0.14) {
        car.y = sample.targetY - 0.14;
        if (car.vy < 0) car.vy = 0;
      } else if (car.y > sample.targetY + 0.45 && car.vy > 0) {
        car.vy *= 0.4;
      }
      if (Math.abs(sample.targetY - car.y) < 0.004 && Math.abs(car.vy) < 0.02) {
        car.y = sample.targetY;
        car.vy = 0;
      }
    } else if (car.grounded) {
      // No loaded chunk ground directly under car yet — settle gently
      car.vy = 0;
    }

    // Dynamic chassis body motion (acceleration squat, brake dive, cornering body roll)
    const targetAccelPitch = Math.max(-0.075, Math.min(0.065, -longitudinalAccel * 0.0042));
    car.accelPitch += (targetAccelPitch - car.accelPitch) * Math.min(1, safeDt * 7.5);

    const lateralFactor = car.steer * car.speed * Math.min(1, Math.abs(car.speed) / 6.0);
    const targetSteerRoll = Math.max(-0.09, Math.min(0.09, lateralFactor * 0.011));
    car.steerRoll += (targetSteerRoll - car.steerRoll) * Math.min(1, safeDt * 6.5);

    // Spring-damper for terrain pitch & roll
    const desiredPitch = sample.hasGround ? sample.targetPitch : 0;
    const desiredRoll = sample.hasGround ? sample.targetRoll : 0;
    car.pitchVel += (desiredPitch - car.pitch) * 68 * safeDt;
    car.pitchVel *= Math.max(0, 1 - 10.5 * safeDt);
    car.pitch += car.pitchVel * safeDt;
    car.pitch = Math.max(-MAX_TILT_RAD, Math.min(MAX_TILT_RAD, car.pitch));

    car.rollVel += (desiredRoll - car.roll) * 74 * safeDt;
    car.rollVel *= Math.max(0, 1 - 11.0 * safeDt);
    car.roll += car.rollVel * safeDt;
    car.roll = Math.max(-MAX_TILT_RAD, Math.min(MAX_TILT_RAD, car.roll));
  }

  public getSeatEyeWorldPosition(carId: string, seat: VehicleSeatIndex): Vector3 | null {
    const car = this.cars.get(carId);
    if (!car) return null;
    const local = SEAT_EYE_LOCAL[seat];
    // Apply local roll (Z), pitch (X), then yaw (Y) matching Babylon's default YXZ order
    const cr = Math.cos(car.roll + car.steerRoll);
    const sr = Math.sin(car.roll + car.steerRoll);
    const x1 = local.x * cr - local.y * sr;
    const y1 = local.x * sr + local.y * cr;
    const z1 = local.z;

    const cp = Math.cos(car.pitch + car.accelPitch);
    const sp = Math.sin(car.pitch + car.accelPitch);
    const x2 = x1;
    const y2 = y1 * cp - z1 * sp;
    const z2 = y1 * sp + z1 * cp;

    const cy = Math.cos(car.yaw);
    const sy = Math.sin(car.yaw);
    return new Vector3(
      car.x + x2 * cy + z2 * sy,
      car.y + y2,
      car.z - x2 * sy + z2 * cy
    );
  }

  public getCarYaw(carId: string): number {
    return this.cars.get(carId)?.yaw ?? 0;
  }

  public getCarExitPosition(carId: string, seat: VehicleSeatIndex): Vector3 | null {
    const car = this.cars.get(carId);
    if (!car) return null;
    const sideX = seat === 1 ? 1.55 : -1.55;
    const backZ = seat === 2 ? -0.8 : 0.15;
    const cos = Math.cos(car.yaw);
    const sin = Math.sin(car.yaw);
    const ex = car.x + sideX * cos + backZ * sin;
    const ez = car.z - sideX * sin + backZ * cos;
    return new Vector3(ex, car.y + 0.12, ez);
  }

  public findNearestCar(px: number, py: number, pz: number, maxDist = 4.2): NearbyVehicleInfo | null {
    let best: NearbyVehicleInfo | null = null;
    for (const car of this.cars.values()) {
      const dist = Math.hypot(car.x - px, car.y + 0.9 - py, car.z - pz);
      if (dist <= maxDist && (!best || dist < best.distance)) {
        const freeIdx = car.seats.findIndex((s) => s === null);
        best = {
          carId: car.id,
          carName: car.name,
          distance: dist,
          freeSeat: freeIdx >= 0 ? (freeIdx as VehicleSeatIndex) : null,
          occupiedCount: car.seats.filter((s) => s !== null).length,
        };
      }
    }
    return best;
  }

  public enterCar(carId: string, occupantId: string, preferredSeat?: VehicleSeatIndex): VehicleSeatIndex | null {
    const car = this.cars.get(carId);
    if (!car) return null;
    // Remove occupant from any other car first (including any lingering 'local' alias)
    this.leaveCar(occupantId);
    let chosen: VehicleSeatIndex | null = null;
    if (preferredSeat !== undefined && car.seats[preferredSeat] === null) {
      chosen = preferredSeat;
    } else {
      const idx = car.seats.findIndex((s) => s === null);
      if (idx >= 0) chosen = idx as VehicleSeatIndex;
    }
    if (chosen === null) return null;
    car.seats[chosen] = occupantId;
    if (chosen === 0) {
      car.lastRemoteMs = 0;
    }
    return chosen;
  }

  public cycleSeat(carId: string, occupantId: string): VehicleSeatIndex | null {
    const car = this.cars.get(carId);
    if (!car) return null;
    let cur = car.seats.indexOf(occupantId);
    if (cur < 0 && occupantId !== 'local') {
      cur = car.seats.indexOf('local');
    }
    if (cur < 0) return null;
    for (let step = 1; step <= 2; step++) {
      const next = ((cur + step) % 3) as VehicleSeatIndex;
      if (car.seats[next] === null) {
        car.seats[cur] = null;
        car.seats[next] = occupantId;
        if (next === 0) {
          car.lastRemoteMs = 0;
        }
        return next;
      }
    }
    return cur as VehicleSeatIndex;
  }

  public leaveCar(occupantId: string): { carId: string; seat: VehicleSeatIndex } | null {
    let result: { carId: string; seat: VehicleSeatIndex } | null = null;
    for (const car of this.cars.values()) {
      for (let idx = 0; idx < car.seats.length; idx++) {
        if (car.seats[idx] === occupantId) {
          car.seats[idx] = null;
          if (idx === 0) {
            car.speed *= 0.2;
            car.lastRemoteMs = 0;
          }
          if (!result) result = { carId: car.id, seat: idx as VehicleSeatIndex };
        }
      }
    }
    return result;
  }

  public forceLeaveCar(carId: string, seat: VehicleSeatIndex, occupantId: string): void {
    const car = this.cars.get(carId);
    if (car) {
      const cur = car.seats[seat];
      if (cur === occupantId || cur === 'local') {
        car.seats[seat] = null;
      }
      if (seat === 0) {
        car.speed *= 0.2;
        car.lastRemoteMs = 0;
      }
    }
    this.leaveCar(occupantId);
    if (occupantId !== 'local') {
      this.leaveCar('local');
    }
  }

  public rebindOccupantId(oldId: string, newId: string): void {
    if (!oldId || !newId || oldId === newId) return;
    for (const car of this.cars.values()) {
      for (let i = 0; i < car.seats.length; i++) {
        if (car.seats[i] === oldId) {
          car.seats[i] = newId;
        }
      }
    }
  }

  public clearRemoteSeats(keepLocalId: string): void {
    for (const car of this.cars.values()) {
      for (let i = 0; i < car.seats.length; i++) {
        const s = car.seats[i];
        if (s !== null && s !== keepLocalId && s !== 'local') {
          car.seats[i] = null;
          if (i === 0) {
            car.speed *= 0.2;
            car.lastRemoteMs = 0;
          }
        }
      }
      car.lastRemotePacketT = 0;
    }
  }

  public removePlayerFromAllCars(playerId: string): string[] {
    if (!playerId) return [];
    const affected: string[] = [];
    for (const car of this.cars.values()) {
      let changed = false;
      for (let i = 0; i < car.seats.length; i++) {
        if (car.seats[i] === playerId) {
          car.seats[i] = null;
          if (i === 0) {
            car.speed *= 0.2;
            car.lastRemoteMs = 0;
          }
          changed = true;
        }
      }
      if (changed) affected.push(car.id);
    }
    return affected;
  }

  public getHudInfo(carId: string, seat: VehicleSeatIndex): VehicleHudInfo | null {
    const car = this.cars.get(carId);
    if (!car) return null;
    return {
      carId: car.id,
      carName: car.name,
      seat,
      seatLabel: VEHICLE_SEAT_LABELS[seat],
      speedKmh: Math.round(Math.abs(car.speed) * 3.6),
      occupiedCount: car.seats.filter((s) => s !== null).length,
      seats: [...car.seats] as [string | null, string | null, string | null],
    };
  }

  public getVehicleNetState(carId: string): VehicleNetState | null {
    const car = this.cars.get(carId);
    if (!car) return null;
    return {
      id: car.id,
      x: car.x,
      y: car.y,
      z: car.z,
      yaw: car.yaw,
      speed: car.speed,
      steer: car.steer,
      seats: [...car.seats] as [string | null, string | null, string | null],
      t: Date.now(),
    };
  }

  public applyRemoteState(
    state: VehicleNetState,
    selfPlayerId: string,
    activeVehicle: { carId: string; seat: VehicleSeatIndex } | null = null
  ): void {
    const car = this.cars.get(state.id);
    if (!car) return;

    const isLocalInThisCar = activeVehicle !== null && activeVehicle.carId === car.id;
    const isLocalDriver = isLocalInThisCar && activeVehicle.seat === 0;

    // Reject stale out-of-order packets (allow large jumps in case of server clock skew)
    if (
      typeof state.t === 'number' &&
      car.lastRemotePacketT > 0 &&
      state.t < car.lastRemotePacketT &&
      car.lastRemotePacketT - state.t < 15000
    ) {
      return;
    }
    if (typeof state.t === 'number') {
      car.lastRemotePacketT = state.t;
    }

    // Sanitize remote seats: never allow a remote packet to re-insert us into a seat we already exited,
    // and never convert our online selfPlayerId to 'local' (which caused leave/re-enter seat lockouts).
    const nextSeats: [string | null, string | null, string | null] = [null, null, null];
    for (let i = 0; i < 3; i++) {
      const incoming = state.seats?.[i] ?? null;
      if (isLocalInThisCar && activeVehicle.seat === i) {
        nextSeats[i] = selfPlayerId;
      } else if (incoming === selfPlayerId || incoming === 'local') {
        nextSeats[i] = null;
      } else {
        nextSeats[i] = typeof incoming === 'string' && incoming.length > 0 ? incoming : null;
      }
    }

    // If WE are actively driving this car, keep our authoritative physics & driver seat!
    if (isLocalDriver) {
      car.seats[0] = selfPlayerId;
      car.seats[1] = nextSeats[1];
      car.seats[2] = nextSeats[2];
      return;
    }

    car.targetX = Number.isFinite(state.x) ? state.x : car.x;
    car.targetY = Number.isFinite(state.y) ? state.y : car.y;
    car.targetZ = Number.isFinite(state.z) ? state.z : car.z;
    car.targetYaw = Number.isFinite(state.yaw) ? state.yaw : car.yaw;
    car.targetSpeed = Number.isFinite(state.speed) ? state.speed : 0;
    car.targetSteer = Number.isFinite(state.steer) ? state.steer : 0;
    car.seats = nextSeats;
    car.lastRemoteMs = performance.now();
  }

  private emitImpact(intensity: number, kind: 'wall' | 'car', car: CarInstance): void {
    const now = performance.now();
    if (now - car.lastImpactMs < 160 || intensity < 0.18) return;
    car.lastImpactMs = now;
    this.onImpactCallback?.(intensity, kind);
  }

  public consumeNetDirtyCarIds(): string[] {
    const out: string[] = [];
    for (const car of this.cars.values()) {
      if (car.dirtyNet) {
        car.dirtyNet = false;
        out.push(car.id);
      }
    }
    return out;
  }

  // Exact 2D Separating Axis Theorem: rotated car OBB vs axis-aligned box AABB
  private obbIntersectsAABB(
    cx: number,
    cz: number,
    yaw: number,
    halfW: number,
    halfL: number,
    box: AABB
  ): boolean {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    // Car local X axis (right) = (cos, -sin), local Z axis (fwd) = (sin, cos)
    const rx = cos;
    const rz = -sin;
    const fx = sin;
    const fz = cos;

    const bcx = (box.minX + box.maxX) * 0.5;
    const bcz = (box.minZ + box.maxZ) * 0.5;
    const bhx = (box.maxX - box.minX) * 0.5;
    const bhz = (box.maxZ - box.minZ) * 0.5;

    const dx = cx - bcx;
    const dz = cz - bcz;

    // 1. World X axis
    const carProjX = Math.abs(rx) * halfW + Math.abs(fx) * halfL;
    if (Math.abs(dx) >= bhx + carProjX) return false;
    // 2. World Z axis
    const carProjZ = Math.abs(rz) * halfW + Math.abs(fz) * halfL;
    if (Math.abs(dz) >= bhz + carProjZ) return false;
    // 3. Car local X (right) axis
    const boxProjR = Math.abs(rx) * bhx + Math.abs(rz) * bhz;
    if (Math.abs(dx * rx + dz * rz) >= halfW + boxProjR) return false;
    // 4. Car local Z (forward) axis
    const boxProjF = Math.abs(fx) * bhx + Math.abs(fz) * bhz;
    if (Math.abs(dx * fx + dz * fz) >= halfL + boxProjF) return false;

    return true;
  }

  // Exact 2D Separating Axis Theorem: Car A OBB vs Car B OBB, returning Minimum Translation Vector (B -> A)
  private testCarVsCarOBB(a: CarInstance, b: CarInstance): ObbHit {
    const aCos = Math.cos(a.yaw);
    const aSin = Math.sin(a.yaw);
    const bCos = Math.cos(b.yaw);
    const bSin = Math.sin(b.yaw);

    const aRx = aCos, aRz = -aSin, aFx = aSin, aFz = aCos;
    const bRx = bCos, bRz = -bSin, bFx = bSin, bFz = bCos;

    const dx = a.x - b.x;
    const dz = a.z - b.z;

    let minOverlap = Infinity;
    let bestNx = 0;
    let bestNz = 0;

    const axes: Array<[number, number]> = [
      [aRx, aRz],
      [aFx, aFz],
      [bRx, bRz],
      [bFx, bFz],
    ];

    for (const [ax, az] of axes) {
      const dist = dx * ax + dz * az;
      const projA =
        Math.abs(aRx * ax + aRz * az) * a.halfW +
        Math.abs(aFx * ax + aFz * az) * a.halfL;
      const projB =
        Math.abs(bRx * ax + bRz * az) * b.halfW +
        Math.abs(bFx * ax + bFz * az) * b.halfL;
      const overlap = projA + projB - Math.abs(dist);
      if (overlap <= 0) {
        return { hit: false, nx: 0, nz: 0, depth: 0, contactX: 0, contactZ: 0 };
      }
      if (overlap < minOverlap) {
        minOverlap = overlap;
        const sign = dist >= 0 ? 1 : -1;
        bestNx = ax * sign;
        bestNz = az * sign;
      }
    }

    return {
      hit: true,
      nx: bestNx,
      nz: bestNz,
      depth: minOverlap,
      contactX: (a.x + b.x) * 0.5,
      contactZ: (a.z + b.z) * 0.5,
    };
  }

  private resolveCarPairCollision(a: CarInstance, b: CarInstance, isADriven: boolean): boolean {
    if (Math.abs(a.y - b.y) > 1.45) return false;
    const hit = this.testCarVsCarOBB(a, b);
    if (!hit.hit) return false;

    const invMA = 1 / a.mass;
    const invMB = 1 / b.mass;
    const invSum = invMA + invMB;
    const shareA = invMA / invSum;
    const shareB = invMB / invSum;

    // 1. Separate both cars cleanly so bumpers NEVER pass through each other
    const sep = hit.depth + 0.008;
    const targetAX = a.x + hit.nx * sep * shareA;
    const targetAZ = a.z + hit.nz * sep * shareA;
    const targetBX = b.x - hit.nx * sep * shareB;
    const targetBZ = b.z - hit.nz * sep * shareB;

    const aBlocked = this.collidesWorld(targetAX, a.y, targetAZ, a.yaw, a.halfW, a.halfL, a.roofY);
    const bBlocked = this.collidesWorld(targetBX, b.y, targetBZ, b.yaw, b.halfW, b.halfL, b.roofY);

    if (!aBlocked && !bBlocked) {
      a.x = targetAX;
      a.z = targetAZ;
      b.x = targetBX;
      b.z = targetBZ;
    } else if (!aBlocked && bBlocked) {
      const fullAX = a.x + hit.nx * sep;
      const fullAZ = a.z + hit.nz * sep;
      if (!this.collidesWorld(fullAX, a.y, fullAZ, a.yaw, a.halfW, a.halfL, a.roofY)) {
        a.x = fullAX;
        a.z = fullAZ;
      }
    } else if (aBlocked && !bBlocked) {
      const fullBX = b.x - hit.nx * sep;
      const fullBZ = b.z - hit.nz * sep;
      if (!this.collidesWorld(fullBX, b.y, fullBZ, b.yaw, b.halfW, b.halfL, b.roofY)) {
        b.x = fullBX;
        b.z = fullBZ;
      }
    }

    // 2. Realistic momentum & impulse transfer (rear-ending pushes the hit car FORWARD!)
    const aFx = Math.sin(a.yaw), aFz = Math.cos(a.yaw);
    const bFx = Math.sin(b.yaw), bFz = Math.cos(b.yaw);

    const vAx = aFx * a.speed + a.knockVx;
    const vAz = aFz * a.speed + a.knockVz;
    const vBx = bFx * b.speed + b.knockVx;
    const vBz = bFz * b.speed + b.knockVz;

    const rvx = vAx - vBx;
    const rvz = vAz - vBz;
    const vn = rvx * hit.nx + rvz * hit.nz;

    if (vn < 0) {
      const impactSpeed = -vn;
      const restitution = 0.34;
      const j = (-(1 + restitution) * vn) / invSum;

      const dvAx = j * invMA * hit.nx;
      const dvAz = j * invMA * hit.nz;
      const dvBx = -j * invMB * hit.nx;
      const dvBz = -j * invMB * hit.nz;

      // Project impulse onto each car's longitudinal axis (forward/reverse roll!) & lateral knockback
      const aLongDv = dvAx * aFx + dvAz * aFz;
      const aLatVx = dvAx - aLongDv * aFx;
      const aLatVz = dvAz - aLongDv * aFz;

      const bLongDv = dvBx * bFx + dvBz * bFz;
      const bLatVx = dvBx - bLongDv * bFx;
      const bLatVz = dvBz - bLongDv * bFz;

      // Hitting car slows down naturally; bumped car gets a crisp real-feeling forward/back roll!
      a.speed += aLongDv * 0.92;
      a.knockVx += aLatVx * 0.65;
      a.knockVz += aLatVz * 0.65;

      const bumpBoost = Math.abs(b.speed) < 0.8 ? 0.82 : 0.90;
      b.speed += bLongDv * bumpBoost;
      b.knockVx += bLatVx * 0.75;
      b.knockVz += bLatVz * 0.75;

      // Subtle off-center yaw spin on glancing / corner bumper hits
      const rAx = hit.contactX - a.x, rAz = hit.contactZ - a.z;
      const rBx = hit.contactX - b.x, rBz = hit.contactZ - b.z;
      const torqueA = rAx * dvAz - rAz * dvAx;
      const torqueB = rBx * dvBz - rBz * dvBx;
      a.yawVel += Math.max(-0.9, Math.min(0.9, -torqueA * 0.035));
      b.yawVel += Math.max(-1.2, Math.min(1.2, -torqueB * 0.055));

      // Realistic suspension squat/dive kick on impact!
      a.accelPitch += Math.max(-0.08, Math.min(0.08, -aLongDv * 0.012));
      b.accelPitch += Math.max(-0.09, Math.min(0.09, -bLongDv * 0.016));

      // Clamp velocities safely
      a.speed = Math.max(-10, Math.min(18.5, a.speed));
      b.speed = Math.max(-11, Math.min(16.0, b.speed));

      const now = performance.now();
      if (isADriven || impactSpeed > 0.35) {
        b.bumpActiveUntilMs = now + 2600;
        b.lastRemoteMs = 0; // Let local physics smoothly roll the bumped car!
        b.dirtyNet = true;
      }
      if (!isADriven && impactSpeed > 0.35) {
        a.bumpActiveUntilMs = now + 2600;
        a.lastRemoteMs = 0;
        a.dirtyNet = true;
      }

      if (impactSpeed > 0.8) {
        this.emitImpact(Math.min(1, impactSpeed / 12), 'car', a);
      }
    } else if (isADriven && Math.abs(a.speed) > 0.6) {
      // Gentle constant pushing of a parked car when bumper is already touching
      const pushDir = (b.x - a.x) * bFx + (b.z - a.z) * bFz >= 0 ? 1 : -1;
      b.speed += pushDir * Math.min(2.0, Math.abs(a.speed) * 0.25);
      b.bumpActiveUntilMs = performance.now() + 1800;
      b.lastRemoteMs = 0;
      b.dirtyNet = true;
    }

    return true;
  }

  private resolveCarCollisionsFor(mover: CarInstance, isDriven: boolean): void {
    for (const other of this.cars.values()) {
      if (other.id === mover.id) continue;
      this.resolveCarPairCollision(mover, other, isDriven);
    }
  }

  private stepCarHorizontalMotion(car: CarInstance, dt: number, isDriven: boolean): void {
    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    const totalVx = fx * car.speed + car.knockVx;
    const totalVz = fz * car.speed + car.knockVz;
    const totalDist = Math.hypot(totalVx * dt, totalVz * dt);

    const steps = totalDist <= 1e-4 ? 1 : Math.min(10, Math.ceil(totalDist / SUBSTEP_MAX_DIST));
    const subDt = dt / steps;

    for (let s = 0; s < steps; s++) {
      const cfx = Math.sin(car.yaw);
      const cfz = Math.cos(car.yaw);
      const stepDx = (cfx * car.speed + car.knockVx) * subDt;
      const stepDz = (cfz * car.speed + car.knockVz) * subDt;

      if (Math.abs(stepDx) > 1e-5 || Math.abs(stepDz) > 1e-5) {
        const nx = car.x + stepDx;
        const nz = car.z + stepDz;
        const alreadyColliding = this.collidesWorld(
          car.x,
          car.y,
          car.z,
          car.yaw,
          car.halfW,
          car.halfL,
          car.roofY
        );

        if (!this.collidesWorld(nx, car.y, nz, car.yaw, car.halfW, car.halfL, car.roofY)) {
          car.x = nx;
          car.z = nz;
        } else if (!this.collidesWorld(nx, car.y, car.z, car.yaw, car.halfW, car.halfL, car.roofY)) {
          car.x = nx;
          const impactMag = Math.abs(car.speed);
          car.speed *= 0.72;
          car.knockVz *= -0.18;
          if (impactMag > 2.5) {
            this.emitImpact(Math.min(1, impactMag / 15), 'wall', car);
            car.accelPitch += 0.025 * Math.sign(car.speed || 1);
          }
        } else if (!this.collidesWorld(car.x, car.y, nz, car.yaw, car.halfW, car.halfL, car.roofY)) {
          car.z = nz;
          const impactMag = Math.abs(car.speed);
          car.speed *= 0.72;
          car.knockVx *= -0.18;
          if (impactMag > 2.5) {
            this.emitImpact(Math.min(1, impactMag / 15), 'wall', car);
            car.accelPitch += 0.025 * Math.sign(car.speed || 1);
          }
        } else if (alreadyColliding) {
          // Only allow exiting overlap slowly if a block/furniture was placed inside the car
          const prevDist = this.measureWorldOverlapCount(
            car.x,
            car.y,
            car.z,
            car.yaw,
            car.halfW,
            car.halfL,
            car.roofY
          );
          const nextDist = this.measureWorldOverlapCount(
            nx,
            car.y,
            nz,
            car.yaw,
            car.halfW,
            car.halfL,
            car.roofY
          );
          if (nextDist <= prevDist) {
            car.x = nx;
            car.z = nz;
            car.speed *= 0.55;
          } else {
            car.speed = 0;
            car.knockVx = 0;
            car.knockVz = 0;
            break;
          }
        } else {
          // Solid wall/furniture hit! Crisp stop with slight realistic rebound & hood dive
          const impactMag = Math.hypot(car.speed, Math.hypot(car.knockVx, car.knockVz));
          if (impactMag > 1.8) {
            this.emitImpact(Math.min(1, impactMag / 14), 'wall', car);
            car.accelPitch += Math.max(-0.075, Math.min(0.075, car.speed * 0.008));
          }
          car.speed = impactMag > 2.2 ? -car.speed * 0.16 : 0;
          car.knockVx *= -0.2;
          car.knockVz *= -0.2;
          break;
        }
      }

      // Check solid car-to-car bumper collisions & impulse transfer at every sub-step!
      this.resolveCarCollisionsFor(car, isDriven);
    }

    // Decay residual lateral knockback & yaw spin via tire friction
    const gripDecay = Math.max(0, 1 - dt * 7.2);
    car.knockVx *= gripDecay;
    car.knockVz *= gripDecay;
    if (Math.hypot(car.knockVx, car.knockVz) < 0.04) {
      car.knockVx = 0;
      car.knockVz = 0;
    }

    if (Math.abs(car.yawVel) > 0.005) {
      const nextYaw = car.yaw + car.yawVel * dt;
      if (!this.collidesWorld(car.x, car.y, car.z, nextYaw, car.halfW, car.halfL, car.roofY)) {
        car.yaw = nextYaw;
      } else {
        car.yawVel = 0;
      }
      car.yawVel *= Math.max(0, 1 - dt * 6.5);
    } else {
      car.yawVel = 0;
    }
  }

  public updateDriver(
    carId: string,
    dt: number,
    throttle: number,
    steerInput: number,
    brake: boolean
  ): number {
    const car = this.cars.get(carId);
    if (!car) return 0;

    const maxFwd = 18.5; // ~66 km/h smooth city drive!
    const maxRev = -7.2;
    const accel = 11.5;
    const brakeForce = 21.0;

    const prevSpeed = car.speed;
    if (brake) {
      if (Math.abs(car.speed) < 0.35) car.speed = 0;
      else car.speed -= Math.sign(car.speed) * brakeForce * dt;
    } else if (throttle > 0.05) {
      car.speed += throttle * accel * dt;
    } else if (throttle < -0.05) {
      car.speed += throttle * (car.speed > 0.5 ? brakeForce : 7.5) * dt;
    } else {
      // Natural rolling friction / coasting
      const drag = 4.6 * dt;
      if (Math.abs(car.speed) <= drag) car.speed = 0;
      else car.speed -= Math.sign(car.speed) * drag;
    }
    car.speed = Math.max(maxRev, Math.min(maxFwd, car.speed));
    const longAccel = dt > 1e-4 ? (car.speed - prevSpeed) / dt : 0;

    // Smooth steering angle
    const targetSteer = steerInput * 0.52;
    car.steer += (targetSteer - car.steer) * Math.min(1, dt * 8.5);

    // Speed-sensitive yaw turn rate (only rotate if not wedged directly against a wall!)
    let deltaYaw = 0;
    if (Math.abs(car.speed) > 0.15) {
      const turnDir = car.speed >= 0 ? 1 : -1;
      const turnFactor = Math.min(1, Math.abs(car.speed) / 4.2);
      const wantDelta = car.steer * turnFactor * 2.15 * turnDir * dt;
      const candidateYaw = car.yaw + wantDelta;
      const alreadyHit = this.collidesWorld(car.x, car.y, car.z, car.yaw, car.halfW, car.halfL, car.roofY);
      if (alreadyHit || !this.collidesWorld(car.x, car.y, car.z, candidateYaw, car.halfW, car.halfL, car.roofY)) {
        car.yaw = candidateYaw;
        deltaYaw = wantDelta;
      }
    }

    // Sub-stepped horizontal motion with solid voxel, furniture, gate & car-to-car physics!
    this.stepCarHorizontalMotion(car, dt, true);

    // Ground-following 4-wheel suspension physics (curbs, slabs, ramps, bumps!)
    this.stepCarSuspension(car, dt, longAccel);
    car.lastSpeed = car.speed;

    // Visual braking taillights
    const isBraking = brake || (throttle < -0.1 && car.speed > 0.5);
    car.brakeMat.emissiveColor = isBraking ? new Color3(1.0, 0.08, 0.05) : new Color3(0.22, 0.01, 0.01);

    this.syncCarVisuals(car, dt);
    return deltaYaw;
  }

  private getCarWorldAabbBounds(
    cx: number,
    cy: number,
    cz: number,
    yaw: number,
    halfW: number,
    halfL: number,
    roofY: number
  ): { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number } {
    const absCos = Math.abs(Math.cos(yaw));
    const absSin = Math.abs(Math.sin(yaw));
    const extX = absCos * halfW + absSin * halfL;
    const extZ = absSin * halfW + absCos * halfL;
    return {
      minX: cx - extX,
      maxX: cx + extX,
      minY: cy + MAX_CLIMB_HEIGHT,
      maxY: cy + roofY + 0.06,
      minZ: cz - extZ,
      maxZ: cz + extZ,
    };
  }

  private collidesWorld(
    cx: number,
    cy: number,
    cz: number,
    yaw = 0,
    halfW = 0.94,
    halfL = 2.06,
    roofY = 1.56
  ): boolean {
    const climbCap = cy + MAX_CLIMB_HEIGHT;
    const topCap = cy + roofY + 0.06;
    const bounds = this.getCarWorldAabbBounds(cx, cy, cz, yaw, halfW, halfL, roofY);

    const minBx = Math.floor(bounds.minX);
    const maxBx = Math.floor(bounds.maxX);
    const minBz = Math.floor(bounds.minZ);
    const maxBz = Math.floor(bounds.maxZ);
    const minBy = Math.max(0, Math.floor(cy + 0.12));
    const maxBy = Math.floor(topCap);

    // 1. Check ALL solid voxel blocks inside car's exact oriented footprint
    for (let bx = minBx; bx <= maxBx; bx++) {
      for (let bz = minBz; bz <= maxBz; bz++) {
        for (let by = minBy; by <= maxBy; by++) {
          const boxes = this.lastCollisionQuery(bx, by, bz);
          if (!boxes || boxes.length === 0) continue;
          for (const b of boxes) {
            if (b.maxY <= climbCap || b.minY >= topCap) continue;
            if (this.obbIntersectsAABB(cx, cz, yaw, halfW, halfL, b)) {
              return true;
            }
          }
        }
      }
    }

    // 2. Check ALL solid furniture, walls, closed gates, counters, benches & fences!
    const furnBoxes = this.lastBoxColliderQuery(
      bounds.minX,
      bounds.minY,
      bounds.minZ,
      bounds.maxX,
      bounds.maxY,
      bounds.maxZ
    );
    if (furnBoxes && furnBoxes.length > 0) {
      for (const b of furnBoxes) {
        if (b.maxY <= climbCap || b.minY >= topCap) continue;
        if (this.obbIntersectsAABB(cx, cz, yaw, halfW, halfL, b)) {
          return true;
        }
      }
    }

    return false;
  }

  private measureWorldOverlapCount(
    cx: number,
    cy: number,
    cz: number,
    yaw: number,
    halfW: number,
    halfL: number,
    roofY: number
  ): number {
    const climbCap = cy + MAX_CLIMB_HEIGHT;
    const topCap = cy + roofY + 0.06;
    const bounds = this.getCarWorldAabbBounds(cx, cy, cz, yaw, halfW, halfL, roofY);
    let count = 0;

    for (let bx = Math.floor(bounds.minX); bx <= Math.floor(bounds.maxX); bx++) {
      for (let bz = Math.floor(bounds.minZ); bz <= Math.floor(bounds.maxZ); bz++) {
        for (let by = Math.max(0, Math.floor(cy + 0.12)); by <= Math.floor(topCap); by++) {
          const boxes = this.lastCollisionQuery(bx, by, bz);
          if (!boxes) continue;
          for (const b of boxes) {
            if (b.maxY <= climbCap || b.minY >= topCap) continue;
            if (this.obbIntersectsAABB(cx, cz, yaw, halfW, halfL, b)) count++;
          }
        }
      }
    }
    const furnBoxes = this.lastBoxColliderQuery(
      bounds.minX,
      bounds.minY,
      bounds.minZ,
      bounds.maxX,
      bounds.maxY,
      bounds.maxZ
    );
    if (furnBoxes) {
      for (const b of furnBoxes) {
        if (b.maxY <= climbCap || b.minY >= topCap) continue;
        if (this.obbIntersectsAABB(cx, cz, yaw, halfW, halfL, b)) count++;
      }
    }
    return count;
  }

  private syncCarVisuals(car: CarInstance, dt: number): void {
    car.root.position.set(car.x, car.y, car.z);
    car.root.rotation.set(car.pitch + car.accelPitch, car.yaw, car.roll + car.steerRoll);
    // Rotate steering wheel visibly in first-person!
    car.steeringWheel.rotation.z = -car.steer * 2.4;
    // Pivot front tires & spin all 4 wheels proportional to speed!
    car.frontWheelPivots[0].rotation.y = car.steer;
    car.frontWheelPivots[1].rotation.y = car.steer;
    car.wheelAngle += (car.speed / 0.34) * dt;
    for (const w of car.wheelSpinNodes) {
      w.rotation.x = car.wheelAngle;
    }
  }

  public update(dt: number, localDrivenCarId: string | null): void {
    if (this.disposed) return;
    const now = performance.now();
    this.bumpedNetThrottle += dt;
    const shouldFlagNet = this.bumpedNetThrottle >= 0.065;
    if (shouldFlagNet) this.bumpedNetThrottle = 0;

    for (const car of this.cars.values()) {
      if (car.id === localDrivenCarId) continue;

      const isBumpedRolling =
        now < car.bumpActiveUntilMs ||
        Math.abs(car.speed) > 0.08 ||
        Math.hypot(car.knockVx, car.knockVz) > 0.06 ||
        Math.abs(car.yawVel) > 0.01;

      if (car.lastRemoteMs > 0 && now - car.lastRemoteMs < 4000 && now >= car.bumpActiveUntilMs) {
        // Smoothly interpolate remote cars driven by friends!
        const k = Math.min(1, dt * 14);
        car.x += (car.targetX - car.x) * k;
        car.y += (car.targetY - car.y) * k;
        car.z += (car.targetZ - car.z) * k;
        let diff = car.targetYaw - car.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        car.yaw += diff * k;
        car.speed += (car.targetSpeed - car.speed) * k;
        car.steer += (car.targetSteer - car.steer) * k;
        this.stepCarSuspension(car, dt, 0);
      } else if (isBumpedRolling) {
        // Roll a bumped / coasting car realistically with walls, furniture, domino car hits & tire drag!
        const rollingDrag = 5.4 * dt;
        if (Math.abs(car.speed) <= rollingDrag) car.speed = 0;
        else car.speed -= Math.sign(car.speed) * rollingDrag;
        car.steer *= Math.max(0, 1 - dt * 5);

        this.stepCarHorizontalMotion(car, dt, false);
        this.stepCarSuspension(car, dt, -Math.sign(car.speed) * 5.4);
        if (shouldFlagNet) {
          car.dirtyNet = true;
        }
        if (
          Math.abs(car.speed) < 0.04 &&
          Math.hypot(car.knockVx, car.knockVz) < 0.04 &&
          Math.abs(car.yawVel) < 0.008 &&
          now < car.bumpActiveUntilMs
        ) {
          car.bumpActiveUntilMs = 0;
          car.dirtyNet = true;
        }
      } else {
        car.speed = 0;
        car.knockVx = 0;
        car.knockVz = 0;
        car.yawVel = 0;
        car.steer *= Math.max(0, 1 - dt * 6);
        this.stepCarSuspension(car, dt, 0);
      }
      this.syncCarVisuals(car, dt);
    }
  }

  public setTimeOfDay(isNight: boolean, isSunset: boolean): void {
    this.isNight = isNight;
    this.isSunset = isSunset;
    for (const car of this.cars.values()) {
      if (isNight) {
        car.headlightMat.emissiveColor = new Color3(1.0, 0.96, 0.80);
        car.headlightPool.intensity = 1.6;
      } else if (isSunset) {
        car.headlightMat.emissiveColor = new Color3(0.85, 0.78, 0.60);
        car.headlightPool.intensity = 0.8;
      } else {
        car.headlightMat.emissiveColor = new Color3(0.32, 0.31, 0.25);
        car.headlightPool.intensity = 0;
      }
    }
  }

  public resetAll(): void {
    INITIAL_VEHICLES.forEach((def) => {
      const car = this.cars.get(def.id);
      if (!car) return;
      car.x = def.x;
      car.y = 6.082;
      car.vy = 0;
      car.z = def.z;
      car.yaw = def.yaw;
      car.pitch = 0;
      car.roll = 0;
      car.pitchVel = 0;
      car.rollVel = 0;
      car.accelPitch = 0;
      car.steerRoll = 0;
      car.lastSpeed = 0;
      car.grounded = false;
      car.speed = 0;
      car.steer = 0;
      car.wheelAngle = 0;
      car.knockVx = 0;
      car.knockVz = 0;
      car.yawVel = 0;
      car.bumpActiveUntilMs = 0;
      car.lastImpactMs = 0;
      car.hp = 100;
      car.dirtyNet = false;
      car.targetX = def.x;
      car.targetY = 6.082;
      car.targetZ = def.z;
      car.targetYaw = def.yaw;
      car.targetSpeed = 0;
      car.targetSteer = 0;
      car.seats = [null, null, null];
      car.lastRemoteMs = 0;
      car.lastRemotePacketT = 0;
      this.settleCarInstant(car);
      this.syncCarVisuals(car, 0);
    });
    this.setTimeOfDay(this.isNight, this.isSunset);
  }

  public getCarWorldPositions(): { x: number; z: number }[] {
    const out: { x: number; z: number }[] = [];
    for (const car of this.cars.values()) {
      out.push({ x: car.x, z: car.z });
    }
    return out;
  }

  public raycastHit(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): (VehicleRayHit & { carId: string; carName: string; hp: number; occupied: boolean }) | null {
    let best: (VehicleRayHit & { carId: string; carName: string; hp: number; occupied: boolean }) | null = null;
    let bestDist = maxDist;
    for (const car of this.cars.values()) {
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
        car.halfW,
        car.halfL,
        car.roofY
      );
      if (hit && hit.dist < bestDist) {
        bestDist = hit.dist;
        best = {
          ...hit,
          carId: car.id,
          carName: car.name,
          hp: car.hp,
          occupied: car.seats.some((s) => s !== null),
        };
      }
    }
    return best;
  }

  public applyBulletImpact(carId: string, damage: number, shotDirX: number, shotDirZ: number): {
    hp: number;
    disabled: boolean;
    carName: string;
    x: number;
    z: number;
  } | null {
    const car = this.cars.get(carId);
    if (!car) return null;
    const prevHp = car.hp;
    car.hp = Math.max(0, car.hp - Math.max(4, damage * 0.28));
    // Physical suspension jolt & slight lateral impulse on impact
    car.pitchVel += (Math.random() - 0.5) * 0.45;
    car.rollVel += (Math.random() - 0.5) * 0.65;
    car.knockVx += shotDirX * 0.22;
    car.knockVz += shotDirZ * 0.22;
    car.bumpActiveUntilMs = Math.max(car.bumpActiveUntilMs, performance.now() + 260);
    if (car.hp <= 0) {
      car.speed *= 0.2;
    }
    this.onImpactCallback?.(0.32, 'car');
    return {
      hp: Math.round(car.hp),
      disabled: prevHp > 0 && car.hp <= 0,
      carName: car.name,
      x: car.x,
      z: car.z,
    };
  }

  public dispose(): void {
    this.disposed = true;
    for (const car of this.cars.values()) {
      car.headlightPool.dispose();
      car.root.dispose(false, true);
    }
    this.cars.clear();
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
  }
}
