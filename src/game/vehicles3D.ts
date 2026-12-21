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
} from '@babylonjs/core';
import type { AABB } from './shapes';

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
  // Remote interpolation targets
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  targetSpeed: number;
  targetSteer: number;
  lastRemoteMs: number;
}

const WHEEL_HALF_TRACK = 0.88;
const WHEEL_HALF_BASE = 1.24;
const WHEEL_BASE = WHEEL_HALF_BASE * 2;
const WHEEL_TRACK = WHEEL_HALF_TRACK * 2;
const MAX_CLIMB_HEIGHT = 0.56;
const MAX_TILT_RAD = 0.42;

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

    this.glassMat = this.makeColorMat('veh-glass', '#bae6fd', 0.65);
    this.glassMat.alpha = 0.24;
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
    const cabinBackZ = isSedan ? -1.15 : -1.48;
    const hoodLen = 1.22;

    // Lower chassis & bumpers
    mkBox(`${id}-floor`, 1.78, 0.16, bodyLen - 0.1, 0, 0.42, 0, this.darkTrimMat);
    // Side lower doors (thin hollow walls so 1st-person cabin is completely open inside!)
    mkBox(`${id}-side-l`, 0.10, 0.56, bodyLen - 0.2, -0.87, 0.72, 0, bodyMat);
    mkBox(`${id}-side-r`, 0.10, 0.56, bodyLen - 0.2, 0.87, 0.72, 0, bodyMat);
    // Front hood + grille + front bumper
    mkBox(`${id}-hood`, 1.78, 0.48, hoodLen, 0, 0.74, bodyLen * 0.5 - hoodLen * 0.5 - 0.05, bodyMat, 0.07);
    mkBox(`${id}-grille`, 1.05, 0.24, 0.06, 0, 0.62, bodyLen * 0.5 - 0.02, this.darkTrimMat);
    mkBox(`${id}-fbumper`, 1.86, 0.22, 0.18, 0, 0.40, bodyLen * 0.5 - 0.02, this.darkTrimMat);
    mkBox(`${id}-fplate`, 0.48, 0.14, 0.04, 0, 0.42, bodyLen * 0.5 + 0.08, this.plateMat);
    // Rear trunk + bumper + license plate
    const trunkLen = isSedan ? 0.88 : 0.42;
    mkBox(`${id}-trunk`, 1.78, 0.58, trunkLen, 0, 0.76, -bodyLen * 0.5 + trunkLen * 0.5 + 0.04, bodyMat);
    mkBox(`${id}-rbumper`, 1.86, 0.22, 0.18, 0, 0.40, -bodyLen * 0.5 + 0.02, this.darkTrimMat);
    mkBox(`${id}-rplate`, 0.48, 0.14, 0.04, 0, 0.56, -bodyLen * 0.5 - 0.04, this.plateMat);

    // Headlights & Brake lights
    for (const sx of [-0.66, 0.66]) {
      mkBox(`${id}-hl-${sx}`, 0.34, 0.16, 0.08, sx, 0.72, bodyLen * 0.5 - 0.01, headlightMat);
      mkBox(`${id}-bl-${sx}`, 0.36, 0.18, 0.08, sx, 0.80, -bodyLen * 0.5 + 0.01, brakeMat);
      // Side mirrors
      mkBox(`${id}-mir-${sx}`, 0.20, 0.11, 0.14, sx > 0 ? 0.99 : -0.99, 1.06, 0.62, bodyMat);
    }

    // Cabin Roof + Thin A/B/C Pillars (for clear 1st-person visibility!)
    const roofZ0 = cabinBackZ;
    const roofZ1 = 0.56;
    mkBox(`${id}-roof`, 1.62, 0.08, roofZ1 - roofZ0, 0, roofY, (roofZ0 + roofZ1) * 0.5, bodyMat);
    for (const sx of [-0.80, 0.80]) {
      // A-pillars (sloped toward windshield)
      mkBox(`${id}-apil-${sx}`, 0.07, 0.76, 0.07, sx, (0.98 + roofY) * 0.5, 0.76, this.darkTrimMat, 0.52);
      // B-pillars
      mkBox(`${id}-bpil-${sx}`, 0.07, roofY - 0.96, 0.07, sx, (0.96 + roofY) * 0.5, -0.18, this.darkTrimMat);
      // C-pillars
      mkBox(`${id}-cpil-${sx}`, 0.09, roofY - 0.96, 0.10, sx, (0.96 + roofY) * 0.5, cabinBackZ + 0.04, bodyMat, -0.25);
    }

    // Windshield & windows (transparent!)
    mkBox(`${id}-ws`, 1.56, 0.72, 0.04, 0, (0.98 + roofY) * 0.5, 0.76, this.glassMat, 0.52);
    mkBox(`${id}-rwin`, 1.54, roofY - 0.98, 0.04, 0, (0.98 + roofY) * 0.5, cabinBackZ + 0.02, this.glassMat, -0.25);
    for (const sx of [-0.83, 0.83]) {
      mkBox(`${id}-swin-${sx}`, 0.03, roofY - 1.02, (roofZ1 - roofZ0) + 0.1, sx, (1.02 + roofY) * 0.5, (roofZ0 + roofZ1) * 0.5, this.glassMat);
    }

    // --- Rich First-Person Interior: Dashboard, Speedometer Cluster, Steering Wheel & 3 Seats ---
    mkBox(`${id}-dash`, 1.66, 0.30, 0.52, 0, 0.92, 0.76, this.dashMat);
    mkBox(`${id}-cluster`, 0.44, 0.16, 0.04, -0.44, 1.01, 0.52, this.clusterMat);
    // Center console + gear shifter
    mkBox(`${id}-console`, 0.28, 0.28, 1.15, 0, 0.62, 0.16, this.darkTrimMat);
    const shifter = MeshBuilder.CreateCylinder(`${id}-shifter`, { height: 0.24, diameter: 0.05, tessellation: 6 }, this.scene);
    shifter.position.set(0, 0.84, 0.24);
    shifter.material = this.chromeMat;
    shifter.parent = root;
    shifter.isPickable = false;
    // Rear-view mirror
    mkBox(`${id}-rvm`, 0.26, 0.07, 0.05, 0, roofY - 0.16, 0.52, this.darkTrimMat);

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
      targetX: x,
      targetY: y,
      targetZ: z,
      targetYaw: yaw,
      targetSpeed: 0,
      targetSteer: 0,
      lastRemoteMs: 0,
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
    // Remove occupant from any other car first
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
    return chosen;
  }

  public cycleSeat(carId: string, occupantId: string): VehicleSeatIndex | null {
    const car = this.cars.get(carId);
    if (!car) return null;
    const cur = car.seats.indexOf(occupantId);
    if (cur < 0) return null;
    for (let step = 1; step <= 2; step++) {
      const next = ((cur + step) % 3) as VehicleSeatIndex;
      if (car.seats[next] === null) {
        car.seats[cur] = null;
        car.seats[next] = occupantId;
        return next;
      }
    }
    return cur as VehicleSeatIndex;
  }

  public leaveCar(occupantId: string): { carId: string; seat: VehicleSeatIndex } | null {
    for (const car of this.cars.values()) {
      const idx = car.seats.indexOf(occupantId);
      if (idx >= 0) {
        car.seats[idx] = null;
        if (idx === 0) car.speed *= 0.2;
        return { carId: car.id, seat: idx as VehicleSeatIndex };
      }
    }
    return null;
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

  public applyRemoteState(state: VehicleNetState, selfPlayerId: string): void {
    const car = this.cars.get(state.id);
    if (!car) return;
    // Never overwrite the car if WE are currently driving it!
    if (car.seats[0] === selfPlayerId || car.seats[0] === 'local') return;
    car.targetX = state.x;
    car.targetY = state.y;
    car.targetZ = state.z;
    car.targetYaw = state.yaw;
    car.targetSpeed = state.speed;
    car.targetSteer = state.steer;
    car.seats = [
      state.seats[0] === selfPlayerId ? 'local' : state.seats[0],
      state.seats[1] === selfPlayerId ? 'local' : state.seats[1],
      state.seats[2] === selfPlayerId ? 'local' : state.seats[2],
    ];
    car.lastRemoteMs = performance.now();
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

    // Speed-sensitive yaw turn rate
    let deltaYaw = 0;
    if (Math.abs(car.speed) > 0.15) {
      const turnDir = car.speed >= 0 ? 1 : -1;
      const turnFactor = Math.min(1, Math.abs(car.speed) / 4.2);
      deltaYaw = car.steer * turnFactor * 2.15 * turnDir * dt;
      car.yaw += deltaYaw;
    }

    // Attempt forward motion with solid wall/building collision check (low curbs/slabs remain climbable!)
    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    const nx = car.x + fx * car.speed * dt;
    const nz = car.z + fz * car.speed * dt;

    if (!this.collidesWorld(nx, car.y, nz, car.yaw)) {
      car.x = nx;
      car.z = nz;
    } else if (!this.collidesWorld(nx, car.y, car.z, car.yaw)) {
      car.x = nx;
      car.speed *= 0.65;
    } else if (!this.collidesWorld(car.x, car.y, nz, car.yaw)) {
      car.z = nz;
      car.speed *= 0.65;
    } else {
      car.speed *= -0.18;
    }

    // Ground-following 4-wheel suspension physics (curbs, slabs, ramps, bumps!)
    this.stepCarSuspension(car, dt, longAccel);
    car.lastSpeed = car.speed;

    // Visual braking taillights
    const isBraking = brake || (throttle < -0.1 && car.speed > 0.5);
    car.brakeMat.emissiveColor = isBraking ? new Color3(1.0, 0.08, 0.05) : new Color3(0.22, 0.01, 0.01);

    this.syncCarVisuals(car, dt);
    return deltaYaw;
  }

  private collidesWorld(cx: number, cy: number, cz: number, yaw = 0): boolean {
    // Check 4 rotated bumper corners against solid boxes above climbable curb height
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const localCorners: Array<[number, number]> = [
      [-0.78, 1.50],
      [0.78, 1.50],
      [-0.78, -1.50],
      [0.78, -1.50],
    ];
    const climbCap = cy + MAX_CLIMB_HEIGHT;
    const minBy = Math.max(0, Math.floor(cy + 0.15));
    const maxBy = Math.floor(cy + 1.55);
    for (const [ox, oz] of localCorners) {
      const px = cx + ox * cos + oz * sin;
      const pz = cz - ox * sin + oz * cos;
      const bx = Math.floor(px);
      const bz = Math.floor(pz);
      for (let by = minBy; by <= maxBy; by++) {
        const boxes = this.lastCollisionQuery(bx, by, bz);
        if (!boxes || boxes.length === 0) continue;
        for (const b of boxes) {
          // Ignore low climbable curbs/slabs/asphalt carpets so cars roll smoothly onto them and tilt
          if (b.maxY <= climbCap) continue;
          if (px >= b.minX - 0.08 && px <= b.maxX + 0.08 && pz >= b.minZ - 0.08 && pz <= b.maxZ + 0.08) {
            return true;
          }
        }
      }
    }
    return false;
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
    for (const car of this.cars.values()) {
      if (car.id === localDrivenCarId) continue;
      // Smoothly interpolate remote cars driven by friends!
      if (car.lastRemoteMs > 0 && now - car.lastRemoteMs < 4000) {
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
      } else {
        car.speed *= Math.max(0, 1 - dt * 5);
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
      car.seats = [null, null, null];
      car.lastRemoteMs = 0;
      this.settleCarInstant(car);
      this.syncCarVisuals(car, 0);
    });
    this.setTimeOfDay(this.isNight, this.isSunset);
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
