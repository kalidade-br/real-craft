import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';
import { AABB } from './shapes';

export const IRON_GATE_ID = 'grade_ferro_portao';
export const IRON_GATE_IDS = new Set<string>([IRON_GATE_ID]);

// Requested dimensions: almost 3 blocks minus 15cm (= 2.85m), middle gate door = 1 block (1.00m)
export const IG_W = 2.85;
export const IG_DOOR_W = 1.00;
export const IG_SIDE_W = (IG_W - IG_DOOR_W) * 0.5; // 0.925m each side
export const IG_H = 2.16;
export const IG_D = 0.048;

const FRAME_T = 0.034; // square tubular outer frame width
const FRAME_D = 0.036; // tubular frame depth
const BAR_R = 0.0072; // slender round iron bars
const RING_R_TUBE = 0.0068;
const FRIEZE_Y = 1.91;
const BELT_Y = 0.99;

const IRON_FRAME = '#1c2023';
const IRON_BAR = '#262b2f';
const IRON_HARDWARE = '#343b41';

export interface IronGateHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'door' | 'snap' | 'click';
    flag?: boolean;
  };
  isOpen: () => boolean;
  fitWalls: (leftExt: number, rightExt: number, topExt: number) => void;
  getExtensions: () => { leftExt: number; rightExt: number; topExt: number };
  dispose: () => void;
}

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

class GeomBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  public addBox(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    hex: string
  ): void {
    const [r, g, b] = hexToRgb01(hex);
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const faces: { n: [number, number, number]; v: [number, number, number][] }[] = [
      { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
      { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
      { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
      { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
      { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
      { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    ];
    for (const f of faces) {
      const base = this.positions.length / 3;
      for (const [vx, vy, vz] of f.v) {
        this.positions.push(cx + vx, cy + vy, cz + vz);
        this.normals.push(f.n[0], f.n[1], f.n[2]);
        this.colors.push(r, g, b, 1);
      }
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  public addCyl(
    p0: [number, number, number],
    p1: [number, number, number],
    radius: number,
    segs: number,
    hex: string
  ): void {
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) return;

    const ax = dx / len;
    const ay = dy / len;
    const az = dz / len;

    // Pick stable perpendicular basis
    const refX = Math.abs(ay) < 0.9 ? 0 : 1;
    const refY = Math.abs(ay) < 0.9 ? 1 : 0;
    const refZ = 0;

    let ux = ay * refZ - az * refY;
    let uy = az * refX - ax * refZ;
    let uz = ax * refY - ay * refX;
    const uLen = Math.hypot(ux, uy, uz) || 1;
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;

    const vx = ay * uz - az * uy;
    const vy = az * ux - ax * uz;
    const vz = ax * uy - ay * ux;

    const [r, g, b] = hexToRgb01(hex);
    const base = this.positions.length / 3;

    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const nx = ux * ca + vx * sa;
      const ny = uy * ca + vy * sa;
      const nz = uz * ca + vz * sa;

      this.positions.push(p0[0] + nx * radius, p0[1] + ny * radius, p0[2] + nz * radius);
      this.normals.push(nx, ny, nz);
      this.colors.push(r, g, b, 1);

      this.positions.push(p1[0] + nx * radius, p1[1] + ny * radius, p1[2] + nz * radius);
      this.normals.push(nx, ny, nz);
      this.colors.push(r, g, b, 1);
    }

    for (let i = 0; i < segs; i++) {
      const i0 = base + i * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      this.indices.push(i0, i2, i1, i1, i2, i3);
    }
  }

  public addPolyline(
    pts: [number, number, number][],
    radius: number,
    segs: number,
    hex: string
  ): void {
    for (let i = 0; i < pts.length - 1; i++) {
      this.addCyl(pts[i], pts[i + 1], radius, segs, hex);
    }
  }

  public addRingXY(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    tubeR: number,
    segs: number,
    hex: string
  ): void {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, cz]);
    }
    this.addPolyline(pts, tubeR, 5, hex);
  }

  /** Concentric U-arch with straight legs from baseY curving cleanly to peakY */
  public addUArch(
    cx: number,
    baseY: number,
    halfW: number,
    peakY: number,
    tubeR: number,
    hex: string
  ): void {
    const dir = peakY >= baseY ? 1 : -1;
    const totalRise = Math.abs(peakY - baseY);
    const arcR = Math.min(halfW, Math.max(0.03, totalRise - 0.02));
    const straightEndY = peakY - dir * arcR;
    const arcSegs = 14;
    const pts: [number, number, number][] = [];

    pts.push([cx - halfW, baseY, 0]);
    if (Math.abs(straightEndY - baseY) > 0.01) {
      pts.push([cx - halfW, straightEndY, 0]);
    }
    for (let i = 0; i <= arcSegs; i++) {
      const t = i / arcSegs;
      const a = dir > 0 ? Math.PI - t * Math.PI : Math.PI + t * Math.PI;
      pts.push([cx + Math.cos(a) * halfW, straightEndY + Math.sin(a) * arcR, 0]);
    }
    if (Math.abs(straightEndY - baseY) > 0.01) {
      pts.push([cx + halfW, baseY, 0]);
    }
    this.addPolyline(pts, tubeR, 5, hex);
  }

  public toMesh(name: string, scene: Scene, material: StandardMaterial): Mesh {
    const mesh = new Mesh(name, scene);
    const vd = new VertexData();
    vd.positions = this.positions;
    vd.normals = this.normals;
    vd.colors = this.colors;
    vd.indices = this.indices;
    vd.applyToMesh(mesh);
    mesh.material = material;
    mesh.hasVertexAlpha = false;
    return mesh;
  }
}

/**
 * Adds the iconic Brazilian ornate wrought-iron bay matching the user's photo:
 * - Outer rectangular tubular steel frame
 * - Mid-height row of tangent welded iron rings (6 on sides, 7 on center door)
 * - Full-height inner vertical bars aligned through ring seams
 * - 4 nested concentric U-arches above AND 4 below the ring belt
 * - Top frieze band with crisscrossing wave/eye arcs
 */
function buildOrnateBay(
  g: GeomBuilder,
  x0: number,
  x1: number,
  numRings: number,
  isDoor: boolean
): void {
  const cx = (x0 + x1) * 0.5;
  const bayW = x1 - x0;
  const ft = isDoor ? FRAME_T * 0.92 : FRAME_T;
  const fd = isDoor ? FRAME_D * 0.92 : FRAME_D;
  const innerX0 = x0 + ft;
  const innerX1 = x1 - ft;
  const innerW = innerX1 - innerX0;

  // Outer tubular steel perimeter frame
  const bBottom = isDoor ? 0.024 : 0.0;
  const bTop = isDoor ? IG_H - 0.032 : IG_H;
  const frameH = bTop - bBottom;
  const frameCY = bBottom + frameH * 0.5;

  // Left & Right vertical stiles
  g.addBox(x0 + ft * 0.5, frameCY, 0, ft, frameH, fd, IRON_FRAME);
  g.addBox(x1 - ft * 0.5, frameCY, 0, ft, frameH, fd, IRON_FRAME);
  // Bottom rail
  g.addBox(cx, bBottom + ft * 0.5, 0, bayW, ft, fd, IRON_FRAME);
  // Top rail
  g.addBox(cx, bTop - ft * 0.5, 0, bayW, ft, fd, IRON_FRAME);
  // Frieze horizontal divider
  g.addBox(cx, FRIEZE_Y, 0, bayW - ft * 0.4, ft * 0.72, fd * 0.88, IRON_FRAME);

  // Tangent horizontal belt of circular iron rings
  const ringR = innerW / (numRings * 2);
  for (let i = 0; i < numRings; i++) {
    const rx = innerX0 + ringR + i * ringR * 2;
    g.addRingXY(rx, BELT_Y, 0, ringR * 0.94, RING_R_TUBE, 14, IRON_BAR);
  }

  // Straight vertical bars running from bottom rail right up through the ring seams to the top rail
  for (let i = 1; i < numRings; i++) {
    const vx = innerX0 + i * ringR * 2;
    g.addCyl([vx, bBottom + ft * 0.7, 0], [vx, FRIEZE_Y, 0], BAR_R, 5, IRON_BAR);
  }

  // 4 Nested Concentric U-Arches ABOVE the ring belt (inverted-U)
  const upperBaseY = BELT_Y + ringR * 0.88;
  const upperFracs = [0.47, 0.355, 0.24, 0.125];
  const upperPeaks = [FRIEZE_Y - 0.025, FRIEZE_Y - 0.16, FRIEZE_Y - 0.30, FRIEZE_Y - 0.44];
  for (let k = 0; k < 4; k++) {
    g.addUArch(cx, upperBaseY, innerW * upperFracs[k], upperPeaks[k], BAR_R, IRON_BAR);
  }

  // 4 Nested Concentric U-Arches BELOW the ring belt (upright-U)
  const lowerBaseY = BELT_Y - ringR * 0.88;
  const lowerPeaks = [bBottom + 0.048, bBottom + 0.185, bBottom + 0.325, bBottom + 0.465];
  for (let k = 0; k < 4; k++) {
    g.addUArch(cx, lowerBaseY, innerW * upperFracs[k], lowerPeaks[k], BAR_R, IRON_BAR);
  }

  // Top decorative frieze: crisscrossing shallow S-wave / eye arcs matching photo
  const fTop = bTop - ft * 0.8;
  const fMid = (FRIEZE_Y + fTop) * 0.5;
  const fAmp = (fTop - FRIEZE_Y) * 0.42;
  const waveSteps = 22;
  const waveA: [number, number, number][] = [];
  const waveB: [number, number, number][] = [];
  for (let i = 0; i <= waveSteps; i++) {
    const t = i / waveSteps;
    const x = innerX0 + t * innerW;
    const s = Math.sin(t * Math.PI * 2);
    waveA.push([x, fMid + s * fAmp, 0]);
    waveB.push([x, fMid - s * fAmp, 0]);
  }
  g.addPolyline(waveA, BAR_R * 0.88, 5, IRON_BAR);
  g.addPolyline(waveB, BAR_R * 0.88, 5, IRON_BAR);

  // Subtle vertical bars continuing across the frieze center seams
  g.addCyl([innerX0 + innerW * 0.5, FRIEZE_Y, 0], [innerX0 + innerW * 0.5, fTop, 0], BAR_R * 0.85, 5, IRON_BAR);
  g.addCyl([innerX0 + innerW * 0.25, FRIEZE_Y, 0], [innerX0 + innerW * 0.25, fTop, 0], BAR_R * 0.78, 5, IRON_BAR);
  g.addCyl([innerX0 + innerW * 0.75, FRIEZE_Y, 0], [innerX0 + innerW * 0.75, fTop, 0], BAR_R * 0.78, 5, IRON_BAR);

  // Door reinforcement flat bars & lock latch (matching dark top/bottom crossbars & latch box in photo)
  if (isDoor) {
    // Upper-right flat steel bar / lock plate
    g.addBox(x1 - 0.19, 1.71, 0.012, 0.30, 0.032, 0.014, IRON_HARDWARE);
    // Lower-right flat steel brace
    g.addBox(x1 - 0.21, 0.27, 0.012, 0.32, 0.028, 0.014, IRON_HARDWARE);
    // Right-stile lock box & slide bolt latch handle
    g.addBox(x1 - 0.048, BELT_Y + 0.04, 0.016, 0.072, 0.125, 0.036, IRON_HARDWARE);
    g.addBox(x1 - 0.088, BELT_Y + 0.04, 0.028, 0.018, 0.052, 0.022, '#4a5259');
    // Subtle keyhole slot detail
    g.addBox(x1 - 0.046, BELT_Y + 0.03, 0.035, 0.012, 0.024, 0.006, '#0d1012');
    // Left-edge barrel hinges (mounted on jamb side)
    g.addCyl([x0 + 0.002, 0.36, 0.018], [x0 + 0.002, 0.46, 0.018], 0.013, 7, IRON_HARDWARE);
    g.addCyl([x0 + 0.002, 1.66, 0.018], [x0 + 0.002, 1.76, 0.018], 0.013, 7, IRON_HARDWARE);
  }
}

function buildSideExtensionFrame(
  g: GeomBuilder,
  x0: number,
  x1: number
): void {
  const w = Math.abs(x1 - x0);
  if (w < 0.008) return;
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const cx = (minX + maxX) * 0.5;
  const outerX = minX < 0 ? minX : maxX;

  // Outer vertical tubular jamb flush against the wall block
  g.addBox(outerX + (minX < 0 ? FRAME_T * 0.35 : -FRAME_T * 0.35), IG_H * 0.5, 0, FRAME_T * 0.85, IG_H, FRAME_D, IRON_FRAME);
  // Horizontal connecting rails spanning the extension gap
  g.addBox(cx, FRAME_T * 0.5, 0, w, FRAME_T, FRAME_D * 0.92, IRON_FRAME);
  g.addBox(cx, BELT_Y, 0, w, FRAME_T * 0.65, FRAME_D * 0.85, IRON_FRAME);
  g.addBox(cx, FRIEZE_Y, 0, w, FRAME_T * 0.72, FRAME_D * 0.88, IRON_FRAME);
  g.addBox(cx, IG_H - FRAME_T * 0.5, 0, w, FRAME_T, FRAME_D * 0.92, IRON_FRAME);
  // Intermediate vertical bars if extension is wide enough
  const numBars = Math.floor(w / 0.14);
  for (let i = 1; i <= numBars; i++) {
    const bx = minX + (w * i) / (numBars + 1);
    g.addCyl([bx, FRAME_T * 0.8, 0], [bx, IG_H - FRAME_T * 0.8, 0], BAR_R, 5, IRON_BAR);
  }
}

function buildTopTransomExtension(
  g: GeomBuilder,
  leftX: number,
  rightX: number,
  topExt: number
): void {
  if (topExt < 0.018) return;
  const y0 = IG_H;
  const y1 = IG_H + topExt;
  const w = rightX - leftX;
  const cx = (leftX + rightX) * 0.5;
  // Top header rail flush with lintel / ceiling
  g.addBox(cx, y1 - FRAME_T * 0.45, 0, w, FRAME_T * 0.9, FRAME_D * 0.95, IRON_FRAME);
  // Outer vertical continuations
  g.addBox(leftX + FRAME_T * 0.4, y0 + topExt * 0.5, 0, FRAME_T * 0.85, topExt, FRAME_D * 0.95, IRON_FRAME);
  g.addBox(rightX - FRAME_T * 0.4, y0 + topExt * 0.5, 0, FRAME_T * 0.85, topExt, FRAME_D * 0.95, IRON_FRAME);
  // Center doorway jamb continuations
  g.addBox(-IG_DOOR_W * 0.5, y0 + topExt * 0.5, 0, FRAME_T * 0.72, topExt, FRAME_D * 0.88, IRON_FRAME);
  g.addBox(IG_DOOR_W * 0.5, y0 + topExt * 0.5, 0, FRAME_T * 0.72, topExt, FRAME_D * 0.88, IRON_FRAME);
  // Vertical grille bars across top transom
  const step = 0.16;
  const count = Math.max(2, Math.floor(w / step));
  for (let i = 1; i < count; i++) {
    const bx = leftX + (w * i) / count;
    g.addCyl([bx, y0, 0], [bx, y1 - FRAME_T * 0.6, 0], BAR_R * 0.9, 5, IRON_BAR);
  }
}

function buildStaticCarcassGeometry(
  g: GeomBuilder,
  leftExt = 0,
  rightExt = 0,
  topExt = 0
): void {
  const halfW = IG_W * 0.5;
  const doorHalf = IG_DOOR_W * 0.5;

  // Negative ext trims the ornate side panel cleanly so it NEVER clips inside a closer wall!
  const leftBayOuter = leftExt < 0 ? -Math.max(doorHalf + 0.24, halfW + leftExt) : -halfW;
  const rightBayOuter = rightExt < 0 ? Math.max(doorHalf + 0.24, halfW + rightExt) : halfW;

  const leftRings = Math.max(3, Math.round(6 * ((Math.abs(leftBayOuter) - doorHalf) / IG_SIDE_W)));
  const rightRings = Math.max(3, Math.round(6 * ((Math.abs(rightBayOuter) - doorHalf) / IG_SIDE_W)));

  // Left fixed ornate panel
  buildOrnateBay(g, leftBayOuter, -doorHalf, leftRings, false);
  // Right fixed ornate panel
  buildOrnateBay(g, doorHalf, rightBayOuter, rightRings, false);

  // Positive ext builds matching tubular wrought-iron extension flush up to the wall face!
  const totalLeftX = leftExt > 0 ? -halfW - leftExt : leftBayOuter;
  const totalRightX = rightExt > 0 ? halfW + rightExt : rightBayOuter;
  if (leftExt > 0.008) {
    buildSideExtensionFrame(g, totalLeftX, -halfW);
  }
  if (rightExt > 0.008) {
    buildSideExtensionFrame(g, halfW, totalRightX);
  }

  // Top continuous header bar tying both fixed panels cleanly above the 1m gate doorway
  g.addBox(0, IG_H - FRAME_T * 0.5, 0, IG_DOOR_W + FRAME_T * 0.4, FRAME_T, FRAME_D, IRON_FRAME);

  // Optional transom header sealing up to a lintel / ceiling directly above the gate
  if (topExt > 0.018) {
    buildTopTransomExtension(g, totalLeftX, totalRightX, topExt);
  }

  // Small wall-anchor mounting tabs on outer left & right edges
  for (const [side, edgeX] of [
    [-1, totalLeftX],
    [1, totalRightX],
  ] as const) {
    for (const ty of [0.28, 1.08, 1.88]) {
      g.addBox(edgeX + side * 0.01, ty, 0, 0.022, 0.06, 0.024, IRON_HARDWARE);
    }
  }
}

/** Build the center 1.00m door in local coords relative to its LEFT hinge pivot at x = 0 */
function buildDoorGeometryLocalToHinge(g: GeomBuilder): void {
  buildOrnateBay(g, 0, IG_DOOR_W, 7, true);
}

/** Full closed template mesh (used for catalog preview bounds & placement ghost) */
export function buildIronGateTemplateMesh(scene: Scene, material: StandardMaterial): Mesh {
  const g = new GeomBuilder();
  buildStaticCarcassGeometry(g);
  // Add closed door translated into center opening (-0.50 .. +0.50)
  const dg = new GeomBuilder();
  buildDoorGeometryLocalToHinge(dg);
  const full = g.toMesh('iron_gate_tpl_static', scene, material);
  const door = dg.toMesh('iron_gate_tpl_door', scene, material);
  door.position.x = -IG_DOOR_W * 0.5;
  door.bakeCurrentTransformIntoVertices();
  const merged = Mesh.MergeMeshes([full, door], true, true, undefined, false, false);
  if (merged) {
    merged.name = 'iron_gate_template';
    return merged;
  }
  door.dispose();
  return full;
}

/** Static carcass mesh (left + right fixed panels + top header; door is attached as animated hinge child!) */
export function buildIronGateCarcassMesh(scene: Scene, material: StandardMaterial): Mesh {
  const g = new GeomBuilder();
  buildStaticCarcassGeometry(g);
  const mesh = g.toMesh('iron_gate_carcass', scene, material);
  mesh.metadata = { furniturePartKey: 'frame', furniturePartLabel: 'Grade de Ferro' };
  return mesh;
}

export function attachIronGateParts(
  root: Mesh,
  scene: Scene,
  uid: string
): IronGateHandle {
  const mat = (root.material as StandardMaterial) ?? new StandardMaterial(`ig_mat_${uid}`, scene);
  const disposables: { dispose: () => void }[] = [];

  // Invisible hit-box helpers on left/right panels make tapping easy even between slender bars
  const sideHitMat = new StandardMaterial(`ig_hit_${uid}`, scene);
  sideHitMat.alpha = 0;
  sideHitMat.disableLighting = true;
  disposables.push(sideHitMat);

  // Hinge pivot on the LEFT jamb of the 1.00m center doorway (x = -0.50)
  const doorPivot = new TransformNode(`ig_door_pivot_${uid}`, scene);
  doorPivot.parent = root;
  doorPivot.position.set(-IG_DOOR_W * 0.5, 0, 0);
  disposables.push(doorPivot);

  const dg = new GeomBuilder();
  buildDoorGeometryLocalToHinge(dg);
  const doorMesh = dg.toMesh(`ig_door_${uid}`, scene, mat);
  doorMesh.parent = doorPivot;
  doorMesh.isPickable = true;
  doorMesh.receiveShadows = true;
  doorMesh.metadata = {
    furnitureUid: uid,
    furnitureId: IRON_GATE_ID,
    furniturePartKey: 'gate_door',
    furniturePartLabel: 'Portão Central da Grade',
  };
  disposables.push(doorMesh);

  // Invisible pick collider covering the whole center door so mobile players can tap anywhere on the gate!
  const doorHit = MeshBuilder.CreateBox(
    `ig_door_hit_${uid}`,
    { width: IG_DOOR_W - 0.04, height: IG_H - 0.08, depth: 0.09 },
    scene
  );
  doorHit.parent = doorPivot;
  doorHit.position.set(IG_DOOR_W * 0.5, IG_H * 0.5, 0);
  doorHit.material = sideHitMat;
  doorHit.isPickable = true;
  doorHit.visibility = 0.001;
  doorHit.metadata = {
    furnitureUid: uid,
    furnitureId: IRON_GATE_ID,
    furniturePartKey: 'gate_door',
    furniturePartLabel: 'Portão Central da Grade',
  };
  disposables.push(doorHit);

  // Dynamic adaptive side+header mesh (replaces root carcass geometry cleanly when walls change!)
  let curLeftExt = 0;
  let curRightExt = 0;
  let curTopExt = 0;
  let adaptiveMesh: Mesh | null = null;

  const rebuildAdaptiveCarcass = (leftExt: number, rightExt: number, topExt: number) => {
    const l = Math.max(-0.48, Math.min(0.85, Math.round(leftExt * 1000) / 1000));
    const r = Math.max(-0.48, Math.min(0.85, Math.round(rightExt * 1000) / 1000));
    const t = Math.max(0, Math.min(0.95, Math.round(topExt * 1000) / 1000));
    if (
      adaptiveMesh &&
      Math.abs(l - curLeftExt) < 0.004 &&
      Math.abs(r - curRightExt) < 0.004 &&
      Math.abs(t - curTopExt) < 0.004
    ) {
      return;
    }
    curLeftExt = l;
    curRightExt = r;
    curTopExt = t;
    if (adaptiveMesh) {
      adaptiveMesh.dispose();
      adaptiveMesh = null;
    }
    const g = new GeomBuilder();
    buildStaticCarcassGeometry(g, l, r, t);
    const rebuilt = g.toMesh(`ig_carcass_fit_${uid}`, scene, mat);
    rebuilt.parent = root;
    rebuilt.isPickable = true;
    rebuilt.receiveShadows = true;
    rebuilt.metadata = {
      furnitureUid: uid,
      furnitureId: IRON_GATE_ID,
      furniturePartKey: 'frame',
      furniturePartLabel: 'Grade de Ferro',
    };
    adaptiveMesh = rebuilt;
    // Hide the default cloned base vertices so only the exact wall-fitted frame renders
    root.visibility = 0;
    root.isPickable = false;
  };

  // Start slightly ajar? Closed by default; tapping swings it smoothly inward like the photo!
  let open = false;
  let openProg = 0;

  return {
    update: (dt: number) => {
      const target = open ? 1 : 0;
      if (Math.abs(openProg - target) > 0.001) {
        openProg += (target - openProg) * Math.min(1, dt * 6.5);
        if (Math.abs(openProg - target) <= 0.002) openProg = target;
        const eased = 1 - Math.pow(1 - openProg, 3);
        // Swing inward toward +Z just like the photo (negative rotation.y around left hinge swings right stile toward +Z)
        doorPivot.rotation.y = -eased * 1.72; // ~98 degrees wide open
      }
    },
    interact: () => {
      open = !open;
      return {
        msg: open ? 'Portão da grade aberto! Pode passar.' : 'Portão da grade fechado e trancado!',
        sound: 'door',
        flag: open,
      };
    },
    isOpen: () => open && openProg > 0.35,
    fitWalls: (leftExt: number, rightExt: number, topExt: number) => {
      rebuildAdaptiveCarcass(leftExt, rightExt, topExt);
    },
    getExtensions: () => ({ leftExt: curLeftExt, rightExt: curRightExt, topExt: curTopExt }),
    dispose: () => {
      adaptiveMesh?.dispose();
      adaptiveMesh = null;
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Returns exact collision boxes respecting dynamic wall extensions (leftExt, rightExt).
 * When the center gate door is open, only the two side panels collide so players can
 * walk freely right through the 1.00m doorway with zero corner gaps!
 */
export function computeIronGateCollisionBoxes(
  x: number,
  y: number,
  z: number,
  yaw: number,
  isOpen: boolean,
  fullBox: AABB,
  leftExt = 0,
  rightExt = 0,
  topExt = 0
): AABB[] {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const leftOuter = -Math.max(IG_DOOR_W * 0.5 + 0.24, IG_W * 0.5 + leftExt);
  const rightOuter = Math.max(IG_DOOR_W * 0.5 + 0.24, IG_W * 0.5 + rightExt);
  const totalH = IG_H + Math.max(0, topExt);
  const halfD = IG_D * 0.5 + 0.01;

  if (!isOpen) {
    const cxLocal = (leftOuter + rightOuter) * 0.5;
    const halfSpan = (rightOuter - leftOuter) * 0.5;
    const wx = x + cxLocal * cos;
    const wz = z - cxLocal * sin;
    const hx = Math.abs(cos) * halfSpan + Math.abs(sin) * halfD;
    const hz = Math.abs(sin) * halfSpan + Math.abs(cos) * halfD;
    return [
      {
        minX: wx - hx,
        minY: fullBox.minY,
        minZ: wz - hz,
        maxX: wx + hx,
        maxY: y + totalH,
        maxZ: wz + hz,
      },
    ];
  }

  const sides: [number, number][] = [
    [leftOuter, -IG_DOOR_W * 0.5],
    [IG_DOOR_W * 0.5, rightOuter],
  ];
  return sides.map(([s0, s1]) => {
    const lx = (s0 + s1) * 0.5;
    const halfSide = (s1 - s0) * 0.5;
    const wx = x + lx * cos;
    const wz = z - lx * sin;
    const hx = Math.abs(cos) * halfSide + Math.abs(sin) * halfD;
    const hz = Math.abs(sin) * halfSide + Math.abs(cos) * halfD;
    return {
      minX: wx - hx,
      minY: y,
      minZ: wz - hz,
      maxX: wx + hx,
      maxY: y + totalH,
      maxZ: wz + hz,
    };
  });
}

/** Crisp 2D Canvas preview card showing the ornate wrought-iron grille with concentric arches & ajar center gate */
export function renderIronGatePreviewDataUrl(): string {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Bright sky/porch backdrop so the dark wrought-iron grille pops razor-sharp
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, '#cfe3f5');
  bg.addColorStop(0.58, '#e8eef2');
  bg.addColorStop(0.58, '#b8b3aa');
  bg.addColorStop(1, '#8f8b83');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const drawBay = (x0: number, y0: number, w: number, h: number, rings: number, skewOpen = false) => {
    ctx.save();
    if (skewOpen) {
      ctx.translate(x0, y0);
      ctx.transform(0.84, 0.08, 0, 1, 0, 0);
      x0 = 0;
      y0 = 0;
    }
    const cx = x0 + w * 0.5;
    const friezeY = y0 + h * 0.12;
    const beltY = y0 + h * 0.54;
    const r = (w - 6) / (rings * 2);

    ctx.strokeStyle = '#1b1f23';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, y0, w, h);

    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, friezeY);
    ctx.lineTo(x0 + w, friezeY);
    ctx.stroke();

    // Vertical bars
    ctx.lineWidth = 1.6;
    for (let i = 1; i < rings; i++) {
      const vx = x0 + 3 + i * r * 2;
      ctx.beginPath();
      ctx.moveTo(vx, friezeY);
      ctx.lineTo(vx, y0 + h);
      ctx.stroke();
    }

    // Ring belt
    for (let i = 0; i < rings; i++) {
      ctx.beginPath();
      ctx.arc(x0 + 3 + r + i * r * 2, beltY, r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4 Concentric U-arches top & bottom
    const fracs = [0.46, 0.34, 0.22, 0.11];
    for (let k = 0; k < 4; k++) {
      const hw = (w - 6) * fracs[k];
      const topY = friezeY + 4 + k * 9;
      ctx.beginPath();
      ctx.moveTo(cx - hw, beltY - r);
      ctx.lineTo(cx - hw, topY + hw);
      ctx.arc(cx, topY + hw, hw, Math.PI, 0, false);
      ctx.lineTo(cx + hw, beltY - r);
      ctx.stroke();

      const botY = y0 + h - 4 - k * 9;
      ctx.beginPath();
      ctx.moveTo(cx - hw, beltY + r);
      ctx.lineTo(cx - hw, botY - hw);
      ctx.arc(cx, botY - hw, hw, Math.PI, 0, true);
      ctx.lineTo(cx + hw, beltY + r);
      ctx.stroke();
    }

    // Top wave frieze
    ctx.lineWidth = 1.3;
    const fMid = (y0 + friezeY) * 0.5;
    const amp = (friezeY - y0) * 0.36;
    for (const sgn of [1, -1]) {
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const wx = x0 + t * w;
        const wy = fMid + sgn * Math.sin(t * Math.PI * 2) * amp;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  drawBay(16, 42, 72, 168, 6, false);
  drawBay(88, 42, 80, 168, 7, true);
  drawBay(168, 42, 72, 168, 6, false);

  // Subtle top label badge
  ctx.fillStyle = 'rgba(15,23,42,0.78)';
  ctx.fillRect(10, 10, 88, 22);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('2,85m · PORTA', 17, 25);

  return canvas.toDataURL('image/png');
}
