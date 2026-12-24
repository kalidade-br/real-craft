import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { rayIntersectVehicleObb, type VehicleRayHit } from './worldSimulation';

interface Waypoint {
  x: number;
  z: number;
}

type BodyKind = 'sedan' | 'hatch' | 'pickup' | 'suv';

interface TrafficCar {
  id: string;
  kind: BodyKind;
  root: TransformNode;
  wheels: Mesh[];
  waypoints: Waypoint[];
  wpIdx: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  baseSpeed: number;
  halfW: number;
  halfL: number;
  height: number;
  hp: number;
  panicTimer: number;
  hazardTimer: number;
  joltPitch: number;
  visible: boolean;
}

const ROAD_SURFACE_Y = 6.082;

function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + wrapAngle(b - a) * Math.min(1, t);
}

/**
 * Builds a smooth closed loop keeping every straight segment strictly inside the
 * Brazilian CTB/DETRAN RIGHT-HAND lane (faixa da direita) of the paved town roads:
 *  - Moving +Z: right lane is +X half
 *  - Moving -Z: right lane is -X half
 *  - Moving +X: right lane is -Z half
 *  - Moving -X: right lane is +Z half
 */
function buildRightLaneLoop(corners: Waypoint[], turnRadius = 2.6): Waypoint[] {
  const out: Waypoint[] = [];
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
    const pMid = {
      x: 0.25 * pStart.x + 0.5 * curr.x + 0.25 * pEnd.x,
      z: 0.25 * pStart.z + 0.5 * curr.z + 0.25 * pEnd.z,
    };
    out.push(pStart, pMid, pEnd);
  }
  return out;
}

// Verified exact right-hand lane centers from src/game/town.ts:
// - Av. Horizonte Central [35..47]: +Z -> x=44.0 | -Z -> x=38.0
// - Rua das Acácias [-9..-3]:       +Z -> x=-4.5 | -Z -> x=-7.5
// - Rua das Gaivotas [80..87]:      +Z -> x=85.25 | -Z -> x=81.75
// - Rua do Ipê Amarelo sul [-57..-51]: +Z -> x=-52.5 | -Z -> x=-55.5
// - Av. do Sol Poente [-51..-43]:   +X -> z=-49.0 | -X -> z=-45.0
// - Rua das Bromélias [44..51]:     +X -> z=45.75 | -X -> z=49.25
// - Rua da Harmonia [-96..-89]:     +X -> z=-94.25 | -X -> z=-90.75
// - Rua das Laranjeiras [89..96]:   +X -> z=90.75 | -X -> z=94.25

const LOOP_CENTER_A = buildRightLaneLoop([
  { x: -4.5, z: -45.0 },
  { x: -4.5, z: 45.75 },
  { x: 38.0, z: 45.75 },
  { x: 38.0, z: -45.0 },
]);

const LOOP_EAST_B = buildRightLaneLoop([
  { x: 44.0, z: -90.75 },
  { x: 44.0, z: 90.75 },
  { x: 81.75, z: 90.75 },
  { x: 81.75, z: -90.75 },
]);

const LOOP_SOUTH_C = buildRightLaneLoop([
  { x: -52.5, z: -90.75 },
  { x: -52.5, z: -49.0 },
  { x: 38.0, z: -49.0 },
  { x: 38.0, z: -90.75 },
]);

const LOOP_NORTH_D = buildRightLaneLoop([
  { x: -4.5, z: 49.25 },
  { x: -4.5, z: 90.75 },
  { x: 81.75, z: 90.75 },
  { x: 81.75, z: 49.25 },
]);

/**
 * Very light civilian traffic manager (only 4 low-poly vehicles total!)
 * engineered to add life to the city streets with virtually zero CPU/GPU cost.
 */
export class CivilianTraffic3D {
  private scene: Scene;
  private root: TransformNode;
  private cars: TrafficCar[] = [];
  private sharedMats: StandardMaterial[] = [];
  private headLightMat: StandardMaterial;
  private tailLightMat: StandardMaterial;
  private isNight = false;
  private disposed = false;
  private posScratch: Array<{ x: number; z: number }> = [];
  private hazardBlinkPhase = 0;

  constructor(scene: Scene) {
    this.scene = scene;
    this.root = new TransformNode('civilian-traffic-root', scene);

    const tireMat = this.mkShared('tr-tire', '#111827', 0.14);
    const rimMat = this.mkShared('tr-rim', '#cbd5e1', 0.45);
    const glassMat = this.mkShared('tr-glass', '#1e293b', 0.55);
    const bumperMat = this.mkShared('tr-bump', '#0f172a', 0.2);

    this.headLightMat = this.mkShared('tr-head', '#fef9c3', 0.1, '#fef08a');
    this.tailLightMat = this.mkShared('tr-tail', '#dc2626', 0.1, '#7f1d1d');
    this.headLightMat.disableLighting = true;
    this.tailLightMat.disableLighting = true;

    const specs: Array<{
      id: string;
      kind: BodyKind;
      hex: string;
      loop: Waypoint[];
      startIdx: number;
      speed: number;
    }> = [
      { id: 'civ_1', kind: 'sedan', hex: '#cbd5e1', loop: LOOP_CENTER_A, startIdx: 2, speed: 5.1 },
      { id: 'civ_2', kind: 'hatch', hex: '#f8fafc', loop: LOOP_EAST_B, startIdx: 1, speed: 5.4 },
      { id: 'civ_3', kind: 'pickup', hex: '#b91c1c', loop: LOOP_SOUTH_C, startIdx: 4, speed: 4.8 },
      { id: 'civ_4', kind: 'suv', hex: '#1d4ed8', loop: LOOP_NORTH_D, startIdx: 3, speed: 5.0 },
    ];

    for (const s of specs) {
      this.cars.push(
        this.spawnCar(s.id, s.kind, s.hex, s.loop, s.startIdx, s.speed, tireMat, rimMat, glassMat, bumperMat)
      );
    }
  }

  private mkShared(name: string, hex: string, spec = 0.2, emissiveHex?: string): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(spec, spec, spec);
    if (emissiveHex) m.emissiveColor = Color3.FromHexString(emissiveHex);
    this.sharedMats.push(m);
    return m;
  }

  private spawnCar(
    id: string,
    kind: BodyKind,
    paintHex: string,
    waypoints: Waypoint[],
    startIdx: number,
    baseSpeed: number,
    tireMat: StandardMaterial,
    rimMat: StandardMaterial,
    glassMat: StandardMaterial,
    bumperMat: StandardMaterial
  ): TrafficCar {
    const car = new TransformNode(`traffic_${id}`, this.scene);
    car.parent = this.root;

    const p0 = waypoints[startIdx % waypoints.length];
    const p1 = waypoints[(startIdx + 1) % waypoints.length];
    const initYaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    car.position.set(p0.x, ROAD_SURFACE_Y, p0.z);
    car.rotation.y = initYaw;

    const paintMat = this.mkShared(`tr_paint_${id}`, paintHex, 0.3);

    const len = kind === 'pickup' ? 4.35 : kind === 'suv' ? 4.25 : kind === 'sedan' ? 4.15 : 3.65;
    const width = kind === 'suv' || kind === 'pickup' ? 1.88 : 1.76;
    const bodyH = kind === 'suv' ? 0.72 : 0.6;
    const cabLen = kind === 'pickup' ? 1.55 : kind === 'suv' ? 2.65 : kind === 'hatch' ? 2.15 : 1.95;
    const cabZ = kind === 'pickup' ? 0.45 : kind === 'hatch' ? -0.25 : -0.1;
    const cabH = kind === 'suv' ? 0.72 : 0.62;

    const body = MeshBuilder.CreateBox(`${id}_bd`, { width, height: bodyH, depth: len }, this.scene);
    body.position.set(0, 0.62, 0);
    body.material = paintMat;
    body.isPickable = false;
    body.parent = car;

    const cab = MeshBuilder.CreateBox(`${id}_cb`, { width: width - 0.16, height: cabH, depth: cabLen }, this.scene);
    cab.position.set(0, 0.62 + bodyH * 0.5 + cabH * 0.5 - 0.04, cabZ);
    cab.material = glassMat;
    cab.isPickable = false;
    cab.parent = car;

    const roof = MeshBuilder.CreateBox(`${id}_rf`, { width: width - 0.2, height: 0.1, depth: cabLen - 0.16 }, this.scene);
    roof.position.set(0, 0.62 + bodyH * 0.5 + cabH - 0.02, cabZ);
    roof.material = paintMat;
    roof.isPickable = false;
    roof.parent = car;

    if (kind === 'pickup') {
      const bed = MeshBuilder.CreateBox(`${id}_bed`, { width: width - 0.14, height: 0.18, depth: 1.5 }, this.scene);
      bed.position.set(0, 0.94, -1.25);
      bed.material = bumperMat;
      bed.isPickable = false;
      bed.parent = car;
    }

    // Bumpers
    for (const bz of [len * 0.5 + 0.02, -len * 0.5 - 0.02]) {
      const bmp = MeshBuilder.CreateBox(`${id}_bmp_${bz > 0 ? 'f' : 'r'}`, { width: width - 0.08, height: 0.18, depth: 0.1 }, this.scene);
      bmp.position.set(0, 0.36, bz);
      bmp.material = bumperMat;
      bmp.isPickable = false;
      bmp.parent = car;
    }

    // Headlights (front = +Z) & Taillights (rear = -Z)
    for (const sx of [-width * 0.34, width * 0.34]) {
      const hl = MeshBuilder.CreateBox(`${id}_hl_${sx}`, { width: 0.32, height: 0.16, depth: 0.05 }, this.scene);
      hl.position.set(sx, 0.66, len * 0.5 + 0.01);
      hl.material = this.headLightMat;
      hl.isPickable = false;
      hl.parent = car;

      const tl = MeshBuilder.CreateBox(`${id}_tl_${sx}`, { width: 0.34, height: 0.16, depth: 0.05 }, this.scene);
      tl.position.set(sx, 0.68, -len * 0.5 - 0.01);
      tl.material = this.tailLightMat;
      tl.isPickable = false;
      tl.parent = car;
    }

    const wheels: Mesh[] = [];
    const wxOff = width * 0.5 + 0.02;
    const wzOff = len * 0.31;
    for (const [wx, wz] of [
      [-wxOff, wzOff],
      [wxOff, wzOff],
      [-wxOff, -wzOff],
      [wxOff, -wzOff],
    ]) {
      const w = MeshBuilder.CreateCylinder(`${id}_w_${wx}_${wz}`, { diameter: 0.66, height: 0.24, tessellation: 8 }, this.scene);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.33, wz);
      w.material = tireMat;
      w.isPickable = false;
      w.parent = car;
      const rm = MeshBuilder.CreateCylinder(`${id}_r_${wx}_${wz}`, { diameter: 0.36, height: 0.26, tessellation: 6 }, this.scene);
      rm.rotation.z = Math.PI / 2;
      rm.position.set(wx, 0.33, wz);
      rm.material = rimMat;
      rm.isPickable = false;
      rm.parent = car;
      wheels.push(w);
    }

    return {
      id,
      kind,
      root: car,
      wheels,
      waypoints,
      wpIdx: (startIdx + 1) % waypoints.length,
      x: p0.x,
      z: p0.z,
      yaw: initYaw,
      speed: baseSpeed * 0.6,
      baseSpeed,
      halfW: width * 0.52,
      halfL: len * 0.52,
      height: 0.62 + bodyH * 0.5 + cabH,
      hp: 100,
      panicTimer: 0,
      hazardTimer: 0,
      joltPitch: 0,
      visible: true,
    };
  }

  public getTrafficPositions(): Array<{ x: number; z: number }> {
    this.posScratch.length = 0;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      this.posScratch.push({ x: c.x, z: c.z });
    }
    return this.posScratch;
  }

  public raycastHit(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): (VehicleRayHit & { carId: string; kind: BodyKind; hp: number }) | null {
    let best: (VehicleRayHit & { carId: string; kind: BodyKind; hp: number }) | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const hit = rayIntersectVehicleObb(
        ox,
        oy,
        oz,
        dx,
        dy,
        dz,
        bestDist,
        car.x,
        ROAD_SURFACE_Y,
        car.z,
        car.yaw,
        car.halfW,
        car.halfL,
        car.height
      );
      if (hit && hit.dist < bestDist) {
        bestDist = hit.dist;
        best = { ...hit, carId: car.id, kind: car.kind, hp: car.hp };
      }
    }
    return best;
  }

  public applyBulletImpact(carId: string, damage: number): {
    hp: number;
    stopped: boolean;
    x: number;
    z: number;
  } | null {
    const car = this.cars.find((c) => c.id === carId);
    if (!car) return null;
    car.hp = Math.max(0, car.hp - Math.max(5, damage * 0.32));
    car.joltPitch = (Math.random() - 0.5) * 0.08;
    car.hazardTimer = 18;
    if (car.hp <= 15) {
      // Heavily damaged vehicle stops with hazards on (cannot keep driving magically!)
      car.panicTimer = 0;
      car.speed = 0;
    } else {
      // Driver floors it briefly in panic to flee the gunfire!
      car.panicTimer = 7;
    }
    return { hp: Math.round(car.hp), stopped: car.hp <= 15, x: car.x, z: car.z };
  }

  public notifyGunshotNear(gx: number, gz: number, radius = 28): void {
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      if (car.hp <= 15) continue;
      const d = Math.hypot(car.x - gx, car.z - gz);
      if (d <= radius) {
        car.panicTimer = Math.max(car.panicTimer, 5.5);
        car.hazardTimer = Math.max(car.hazardTimer, 8);
      }
    }
  }

  public setNightMode(isNight: boolean): void {
    if (this.isNight === isNight) return;
    this.isNight = isNight;
    this.headLightMat.emissiveColor = isNight ? new Color3(1, 0.96, 0.65) : new Color3(0.45, 0.42, 0.25);
    this.tailLightMat.emissiveColor = isNight ? new Color3(0.95, 0.12, 0.12) : new Color3(0.32, 0.05, 0.05);
  }

  public update(
    dt: number,
    playerPos: Vector3,
    otherCars: ReadonlyArray<{ x: number; z: number }>
  ): void {
    if (this.disposed) return;

    this.hazardBlinkPhase += dt * 4.5;
    let anyHazard = false;

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      if (car.panicTimer > 0) car.panicTimer -= dt;
      if (car.hazardTimer > 0) {
        car.hazardTimer -= dt;
        anyHazard = true;
      }
      if (Math.abs(car.joltPitch) > 0.001) {
        car.joltPitch *= Math.max(0, 1 - dt * 10);
      } else {
        car.joltPitch = 0;
      }

      const distPlayer = Math.hypot(playerPos.x - car.x, playerPos.z - car.z);

      // Cheap distance culling when far away
      const wantVis = distPlayer < 140;
      if (wantVis !== car.visible) {
        car.visible = wantVis;
        car.root.setEnabled(wantVis);
      }

      // Disabled car stays stopped safely on the right lane with hazards blinking
      if (car.hp <= 15) {
        car.speed *= Math.max(0, 1 - dt * 4.2);
        if (car.hazardTimer <= 0) {
          // Recover very slowly only when player is far away so traffic stays alive
          if (distPlayer > 85) {
            car.hp = 100;
            car.hazardTimer = 0;
          }
        }
        if (car.visible) {
          car.root.rotation.x = car.joltPitch;
        }
        continue;
      }

      // Check forward clearance (player, player's vehicle, police cars, crime scene tapes, or another traffic car in same lane)
      let shouldBrake = false;
      const fwdX = Math.sin(car.yaw);
      const fwdZ = Math.cos(car.yaw);

      const checkObstacle = (ox: number, oz: number, minAlong: number, maxAlong: number, halfWidth: number): boolean => {
        const dx = ox - car.x;
        const dz = oz - car.z;
        const along = dx * fwdX + dz * fwdZ;
        if (along < minAlong || along > maxAlong) return false;
        const perp = Math.abs(dx * fwdZ - dz * fwdX);
        return perp < halfWidth;
      };

      if (checkObstacle(playerPos.x, playerPos.z, 0.6, 6.2, 1.55)) {
        shouldBrake = true;
      }
      if (!shouldBrake) {
        for (let j = 0; j < this.cars.length; j++) {
          if (i === j) continue;
          const o = this.cars[j];
          if (checkObstacle(o.x, o.z, 1.5, 7.6, 1.9)) {
            shouldBrake = true;
            break;
          }
        }
      }
      if (!shouldBrake && otherCars.length > 0) {
        for (let k = 0; k < otherCars.length; k++) {
          const oc = otherCars[k];
          if (checkObstacle(oc.x, oc.z, 1.5, 7.4, 2.0)) {
            shouldBrake = true;
            break;
          }
        }
      }

      const desiredBase = car.panicTimer > 0 ? car.baseSpeed * 1.45 : car.baseSpeed;
      const targetSpeed = shouldBrake ? 0 : desiredBase;
      car.speed += (targetSpeed - car.speed) * Math.min(1, dt * (shouldBrake ? 5.2 : 3.2));

      const wp = car.waypoints[car.wpIdx];
      const dx = wp.x - car.x;
      const dz = wp.z - car.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.35) {
        car.wpIdx = (car.wpIdx + 1) % car.waypoints.length;
      } else if (d > 0.3 && car.speed > 0.08) {
        const desiredYaw = Math.atan2(dx, dz);
        car.yaw = lerpAngle(car.yaw, desiredYaw, dt * (3.8 + car.speed * 0.4));
      }

      car.x += Math.sin(car.yaw) * car.speed * dt;
      car.z += Math.cos(car.yaw) * car.speed * dt;

      if (car.visible) {
        car.root.position.set(car.x, ROAD_SURFACE_Y, car.z);
        car.root.rotation.y = car.yaw;
        car.root.rotation.x = car.joltPitch;
        if (car.speed > 0.05) {
          const spin = car.speed * dt * 2.9;
          for (let wi = 0; wi < car.wheels.length; wi++) {
            car.wheels[wi].rotation.x += spin;
          }
        }
      }
    }

    if (anyHazard) {
      const blink = Math.sin(this.hazardBlinkPhase) > 0;
      this.tailLightMat.emissiveColor = blink
        ? new Color3(1.0, 0.45, 0.05)
        : new Color3(this.isNight ? 0.95 : 0.32, this.isNight ? 0.12 : 0.05, this.isNight ? 0.12 : 0.05);
    } else if (!this.isNight) {
      this.tailLightMat.emissiveColor = new Color3(0.32, 0.05, 0.05);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.root.dispose(false, true);
    this.sharedMats.forEach((m) => m.dispose());
    this.sharedMats = [];
    this.cars = [];
  }
}
