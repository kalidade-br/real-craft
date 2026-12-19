import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';
import { soundManager } from './sound';

export const PARROT_CAGE_ID = 'parrot_cage';

export const PARROT_CAGE_IDS = new Set<string>([PARROT_CAGE_ID]);

type ParrotSoundKind = 'squawk' | 'whistle' | 'talk' | 'flutter' | 'peck' | 'door' | 'water' | 'click';

export interface ParrotCageHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: ParrotSoundKind;
    flag?: boolean;
  };
  dispose: () => void;
}

// Dimensions (meters) matching the photo silhouette + steel stand underneath (~1.70m total, near player height 1.75m)
const STAND_H = 0.46;
const TRAY_W = 0.54;
const TRAY_H = 0.068;
const TRAY_WALL = 0.018;
const APRON_W = 0.50;
const APRON_TOP_Y = STAND_H + 0.33;
const CAGE_R = 0.215;
const CAGE_BOT_Y = STAND_H + 0.31;
const CAGE_TOP_Y = STAND_H + 0.94;
const DOOR_BOT_Y = STAND_H + 0.44;
const DOOR_TOP_Y = STAND_H + 0.68;
const ROOF_R = 0.278;
const ROOF_H = 0.255;

const UPPER_PERCH_Y = STAND_H + 0.725;
const LOWER_PERCH_Y = STAND_H + 0.485;

// Perch anchor coordinates inside cage
// Viewer looking from +Z toward 0: left is +X, right is -X
const UPPER_PERCH_POS = new Vector3(0.01, UPPER_PERCH_Y + 0.01, -0.005);
const LOWER_PERCH_POS = new Vector3(0.0, LOWER_PERCH_Y + 0.01, 0.02);
const FEEDER_SPOT = new Vector3(-0.085, UPPER_PERCH_Y + 0.01, 0.03);
const WATER_SPOT = new Vector3(0.095, LOWER_PERCH_Y + 0.01, 0.035);

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

class CageGeomBuilder {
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
    const faces: {
      n: [number, number, number];
      v: [
        [number, number, number],
        [number, number, number],
        [number, number, number],
        [number, number, number],
      ];
      shade: number;
    }[] = [
      {
        n: [0, 0, 1],
        v: [
          [cx - hx, cy - hy, cz + hz],
          [cx + hx, cy - hy, cz + hz],
          [cx + hx, cy + hy, cz + hz],
          [cx - hx, cy + hy, cz + hz],
        ],
        shade: 1.0,
      },
      {
        n: [0, 0, -1],
        v: [
          [cx + hx, cy - hy, cz - hz],
          [cx - hx, cy - hy, cz - hz],
          [cx - hx, cy + hy, cz - hz],
          [cx + hx, cy + hy, cz - hz],
        ],
        shade: 0.8,
      },
      {
        n: [1, 0, 0],
        v: [
          [cx + hx, cy - hy, cz + hz],
          [cx + hx, cy - hy, cz - hz],
          [cx + hx, cy + hy, cz - hz],
          [cx + hx, cy + hy, cz + hz],
        ],
        shade: 0.92,
      },
      {
        n: [-1, 0, 0],
        v: [
          [cx - hx, cy - hy, cz - hz],
          [cx - hx, cy - hy, cz + hz],
          [cx - hx, cy + hy, cz + hz],
          [cx - hx, cy + hy, cz - hz],
        ],
        shade: 0.86,
      },
      {
        n: [0, 1, 0],
        v: [
          [cx - hx, cy + hy, cz + hz],
          [cx + hx, cy + hy, cz + hz],
          [cx + hx, cy + hy, cz - hz],
          [cx - hx, cy + hy, cz - hz],
        ],
        shade: 1.06,
      },
      {
        n: [0, -1, 0],
        v: [
          [cx - hx, cy - hy, cz - hz],
          [cx + hx, cy - hy, cz - hz],
          [cx + hx, cy - hy, cz + hz],
          [cx - hx, cy - hy, cz + hz],
        ],
        shade: 0.72,
      },
    ];

    for (const f of faces) {
      const base = this.positions.length / 3;
      const cr = Math.min(1, r * f.shade);
      const cg = Math.min(1, g * f.shade);
      const cb = Math.min(1, b * f.shade);
      for (const p of f.v) {
        this.positions.push(p[0], p[1], p[2]);
        this.normals.push(f.n[0], f.n[1], f.n[2]);
        this.colors.push(cr, cg, cb, 1);
      }
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  public addSegment(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    radius: number,
    hex: string,
    sides = 6
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-5) return;
    const ax = dx / len;
    const ay = dy / len;
    const az = dz / len;

    // Pick orthogonal basis
    let ux = 0;
    let uy = 1;
    let uz = 0;
    if (Math.abs(ay) > 0.92) {
      ux = 1;
      uy = 0;
      uz = 0;
    }
    // v = a x u
    let vx = ay * uz - az * uy;
    let vy = az * ux - ax * uz;
    let vz = ax * uy - ay * ux;
    const vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
    vx /= vl;
    vy /= vl;
    vz /= vl;
    // w = a x v
    const wx = ay * vz - az * vy;
    const wy = az * vx - ax * vz;
    const wz = ax * vy - ay * vx;

    const [r, g, b] = hexToRgb01(hex);
    const base = this.positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = vx * ca + wx * sa;
      const ny = vy * ca + wy * sa;
      const nz = vz * ca + wz * sa;
      const shade = 0.86 + 0.16 * Math.max(0, ny * 0.6 + nz * 0.4 + 0.35);
      this.positions.push(
        x0 + nx * radius,
        y0 + ny * radius,
        z0 + nz * radius
      );
      this.normals.push(nx, ny, nz);
      this.colors.push(
        Math.min(1, r * shade),
        Math.min(1, g * shade),
        Math.min(1, b * shade),
        1
      );
      this.positions.push(
        x1 + nx * radius,
        y1 + ny * radius,
        z1 + nz * radius
      );
      this.normals.push(nx, ny, nz);
      this.colors.push(
        Math.min(1, r * shade),
        Math.min(1, g * shade),
        Math.min(1, b * shade),
        1
      );
    }
    for (let i = 0; i < sides; i++) {
      const i0 = base + i * 2;
      const i1 = i0 + 1;
      const i2 = base + ((i + 1) % sides) * 2;
      const i3 = i2 + 1;
      this.indices.push(i0, i2, i3, i0, i3, i1);
    }
  }

  public addRing(
    cy: number,
    radius: number,
    wireRadius: number,
    hex: string,
    segs = 28
  ): void {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      this.addSegment(
        Math.cos(a0) * radius,
        cy,
        Math.sin(a0) * radius,
        Math.cos(a1) * radius,
        cy,
        Math.sin(a1) * radius,
        wireRadius,
        hex,
        5
      );
    }
  }

  public addCone(
    baseY: number,
    baseR: number,
    height: number,
    hex: string,
    segs = 28
  ): void {
    const [r, g, b] = hexToRgb01(hex);
    const tipY = baseY + height;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const x0 = Math.cos(a0) * baseR;
      const z0 = Math.sin(a0) * baseR;
      const x1 = Math.cos(a1) * baseR;
      const z1 = Math.sin(a1) * baseR;
      const am = (a0 + a1) * 0.5;
      const shade = 0.86 + 0.16 * Math.max(0, Math.sin(am) * 0.65 + 0.35);

      const nLen = Math.hypot(baseR, height);
      const ny = baseR / nLen;
      const nr = height / nLen;
      const nx0 = Math.cos(a0) * nr;
      const nz0 = Math.sin(a0) * nr;
      const nx1 = Math.cos(a1) * nr;
      const nz1 = Math.sin(a1) * nr;

      const base = this.positions.length / 3;
      // Outer slope triangle
      this.positions.push(x0, baseY, z0, x1, baseY, z1, 0, tipY, 0);
      this.normals.push(nx0, ny, nz0, nx1, ny, nz1, (nx0 + nx1) * 0.5, ny, (nz0 + nz1) * 0.5);
      for (let k = 0; k < 3; k++) {
        this.colors.push(
          Math.min(1, r * shade),
          Math.min(1, g * shade),
          Math.min(1, b * shade),
          1
        );
      }
      this.indices.push(base, base + 2, base + 1);

      // Dark blue underside
      const under = this.positions.length / 3;
      this.positions.push(x0, baseY, z0, x1, baseY, z1, 0, baseY + 0.015, 0);
      this.normals.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
      for (let k = 0; k < 3; k++) {
        this.colors.push(r * 0.42, g * 0.42, b * 0.48, 1);
      }
      this.indices.push(under, under + 1, under + 2);
    }
  }

  public addUVs(): number[] {
    return new Array((this.positions.length / 3) * 2).fill(0);
  }

  public toMesh(name: string, scene: Scene, material: StandardMaterial): Mesh {
    const mesh = new Mesh(name, scene);
    const vd = new VertexData();
    vd.positions = this.positions;
    vd.normals = this.normals;
    vd.colors = this.colors;
    vd.uvs = this.addUVs();
    vd.indices = this.indices;
    vd.applyToMesh(mesh);
    mesh.material = material;
    return mesh;
  }
}

function addSteelStand(b: CageGeomBuilder): void {
  const iron = '#7a8696';
  const ironBright = '#94a3b8';
  const rubber = '#0f172a';
  const lx = TRAY_W * 0.455;
  const lz = TRAY_W * 0.455;
  const topY = STAND_H + 0.01;
  const lowShelfY = 0.14;
  const midBraceY = 0.31;

  // 4 sturdy vertical steel/iron legs supporting the cage up to STAND_H
  for (const sx of [-lx, lx]) {
    for (const sz of [-lz, lz]) {
      b.addSegment(sx, 0.012, sz, sx, topY, sz, 0.0115, ironBright, 8);
      // Black rubber floor cap foot
      b.addBox(sx, 0.008, sz, 0.032, 0.016, 0.032, rubber);
      // Small upper steel corner collar cradling the blue tray
      b.addBox(sx, STAND_H + 0.004, sz, 0.036, 0.014, 0.036, iron);
    }
  }

  // Horizontal steel perimeter frame right underneath the blue bottom tray
  b.addSegment(-lx, topY - 0.008, lz, lx, topY - 0.008, lz, 0.009, ironBright, 6);
  b.addSegment(-lx, topY - 0.008, -lz, lx, topY - 0.008, -lz, 0.009, ironBright, 6);
  b.addSegment(lx, topY - 0.008, -lz, lx, topY - 0.008, lz, 0.009, ironBright, 6);
  b.addSegment(-lx, topY - 0.008, -lz, -lx, topY - 0.008, lz, 0.009, ironBright, 6);

  // Lower horizontal crossbar frame + subtle steel shelf bars
  b.addSegment(-lx, lowShelfY, lz, lx, lowShelfY, lz, 0.0072, iron, 6);
  b.addSegment(-lx, lowShelfY, -lz, lx, lowShelfY, -lz, 0.0072, iron, 6);
  b.addSegment(lx, lowShelfY, -lz, lx, lowShelfY, lz, 0.0072, iron, 6);
  b.addSegment(-lx, lowShelfY, -lz, -lx, lowShelfY, lz, 0.0072, iron, 6);
  [-lx * 0.55, 0, lx * 0.55].forEach((bx) => {
    b.addSegment(bx, lowShelfY, -lz, bx, lowShelfY, lz, 0.0045, iron, 5);
  });

  // Side reinforcement X-cross struts for realistic iron stand look
  b.addSegment(lx, lowShelfY, -lz, lx, midBraceY + 0.13, lz, 0.0042, iron, 5);
  b.addSegment(-lx, lowShelfY, -lz, -lx, midBraceY + 0.13, lz, 0.0042, iron, 5);
}

function addBlueBaseTray(b: CageGeomBuilder): void {
  const blueOuter = '#1d4ed8';
  const blueRim = '#2563eb';
  const blueDark = '#172554';
  const steel = '#94a3b8';
  const steelDark = '#64748b';
  const y0 = STAND_H;

  // Bottom slab
  b.addBox(0, y0 + 0.014, 0, TRAY_W, 0.028, TRAY_W, blueDark);
  // 4 tray side walls
  const hw = TRAY_W * 0.5 - TRAY_WALL * 0.5;
  b.addBox(0, y0 + TRAY_H * 0.5, hw, TRAY_W, TRAY_H, TRAY_WALL, blueOuter);
  b.addBox(0, y0 + TRAY_H * 0.5, -hw, TRAY_W, TRAY_H, TRAY_WALL, blueOuter);
  b.addBox(hw, y0 + TRAY_H * 0.5, 0, TRAY_WALL, TRAY_H, TRAY_W - TRAY_WALL * 2, blueOuter);
  b.addBox(-hw, y0 + TRAY_H * 0.5, 0, TRAY_WALL, TRAY_H, TRAY_W - TRAY_WALL * 2, blueOuter);
  // Slightly flared top lip rim
  const lipY = y0 + TRAY_H + 0.005;
  const lipH = 0.012;
  const lipW = TRAY_W + 0.018;
  const lh = lipW * 0.5 - 0.014;
  b.addBox(0, lipY, lh, lipW, lipH, 0.028, blueRim);
  b.addBox(0, lipY, -lh, lipW, lipH, 0.028, blueRim);
  b.addBox(lh, lipY, 0, 0.028, lipH, lipW - 0.056, blueRim);
  b.addBox(-lh, lipY, 0, 0.028, lipH, lipW - 0.056, blueRim);
  // Front pull-tab groove on drawer tray
  b.addBox(0, y0 + TRAY_H * 0.45, TRAY_W * 0.5 + 0.005, 0.12, 0.018, 0.012, '#3b82f6');

  // Wire floor grate inside the tray (just above bottom)
  const grateY = y0 + 0.056;
  const grateHalf = APRON_W * 0.48;
  for (let i = -6; i <= 6; i++) {
    const t = (i / 6) * grateHalf;
    b.addSegment(-grateHalf, grateY, t, grateHalf, grateY, t, 0.0022, steelDark, 4);
  }
  [-grateHalf * 0.55, 0, grateHalf * 0.55].forEach((tx) => {
    b.addSegment(tx, grateY + 0.002, -grateHalf, tx, grateY + 0.002, grateHalf, 0.0026, steel, 4);
  });
}

function addLowerWireApron(b: CageGeomBuilder): void {
  const steel = '#94a3b8';
  const steelBright = '#cbd5e1';
  const h = APRON_W * 0.5;
  const y0 = STAND_H + TRAY_H;
  const y1 = APRON_TOP_Y;

  // 4 sturdy corner posts
  for (const sx of [-h, h]) {
    for (const sz of [-h, h]) {
      b.addSegment(sx, y0, sz, sx, y1, sz, 0.0046, steelBright, 6);
    }
  }
  // 2 horizontal square wire rings (mid & top)
  for (const ry of [y0 + 0.02, (y0 + y1) * 0.52, y1]) {
    b.addSegment(-h, ry, h, h, ry, h, 0.0036, steelBright, 5);
    b.addSegment(-h, ry, -h, h, ry, -h, 0.0036, steelBright, 5);
    b.addSegment(h, ry, -h, h, ry, h, 0.0036, steelBright, 5);
    b.addSegment(-h, ry, -h, -h, ry, h, 0.0036, steelBright, 5);
  }
  // Fine vertical steel bars on all 4 sides of the square base guard
  const count = 11;
  for (let i = 1; i < count; i++) {
    const t = -h + (i / count) * APRON_W;
    b.addSegment(t, y0, h, t, y1, h, 0.002, steel, 4);
    b.addSegment(t, y0, -h, t, y1, -h, 0.002, steel, 4);
    b.addSegment(h, y0, t, h, y1, t, 0.002, steel, 4);
    b.addSegment(-h, y0, t, -h, y1, t, 0.002, steel, 4);
  }
  // Diagonal transition struts connecting lower square corners to cylindrical cage ring
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const a = Math.atan2(sz, sx);
      b.addSegment(
        sx * h,
        y1,
        sz * h,
        Math.cos(a) * CAGE_R,
        CAGE_BOT_Y + 0.015,
        Math.sin(a) * CAGE_R,
        0.0034,
        steelBright,
        5
      );
    }
  }
}

function addUpperWireCylinder(b: CageGeomBuilder, includeStaticDoor: boolean): void {
  const steel = '#9aa5b4';
  const steelBright = '#cbd5e1';

  // Horizontal steel wire rings
  [CAGE_BOT_Y, DOOR_BOT_Y, DOOR_TOP_Y, STAND_H + 0.81, CAGE_TOP_Y].forEach((ry, idx) => {
    const wr = idx === 0 || idx === 4 ? 0.0044 : 0.0032;
    b.addRing(ry, CAGE_R, wr, idx === 0 || idx === 4 ? steelBright : steel, 28);
  });

  // 28 vertical steel bars around cylinder; leave gap for front hinged door (+Z face)
  const bars = 28;
  for (let i = 0; i < bars; i++) {
    const angle = (i / bars) * Math.PI * 2;
    const x = Math.cos(angle) * CAGE_R;
    const z = Math.sin(angle) * CAGE_R;
    const isFrontDoorGap = z > 0.14 && Math.abs(x) < 0.072;
    const isRib = i % 7 === 0;
    const wr = isRib ? 0.0038 : 0.0021;
    const col = isRib ? steelBright : steel;

    if (isFrontDoorGap) {
      // Bar above and below the door opening
      b.addSegment(x, CAGE_BOT_Y, z, x, DOOR_BOT_Y, z, wr, col, 4);
      b.addSegment(x, DOOR_TOP_Y, z, x, CAGE_TOP_Y, z, wr, col, 4);
    } else {
      b.addSegment(x, CAGE_BOT_Y, z, x, CAGE_TOP_Y, z, wr, col, 5);
    }
  }

  // Steel door frame surround rails on the cylinder opening
  b.addSegment(-0.074, DOOR_BOT_Y, CAGE_R - 0.012, -0.074, DOOR_TOP_Y, CAGE_R - 0.012, 0.0034, steelBright, 5);
  b.addSegment(0.074, DOOR_BOT_Y, CAGE_R - 0.012, 0.074, DOOR_TOP_Y, CAGE_R - 0.012, 0.0034, steelBright, 5);

  if (includeStaticDoor) {
    // Closed door bars for template preview mesh
    const dz = CAGE_R - 0.004;
    b.addSegment(-0.068, DOOR_BOT_Y + 0.006, dz, 0.068, DOOR_BOT_Y + 0.006, dz, 0.0032, steelBright, 5);
    b.addSegment(-0.068, DOOR_TOP_Y - 0.006, dz, 0.068, DOOR_TOP_Y - 0.006, dz, 0.0032, steelBright, 5);
    for (let k = -2; k <= 2; k++) {
      b.addSegment(k * 0.028, DOOR_BOT_Y + 0.006, dz, k * 0.028, DOOR_TOP_Y - 0.006, dz, 0.0021, steel, 4);
    }
  }
}

function addBlueRoofAndPerches(b: CageGeomBuilder): void {
  const blueRoof = '#1d4ed8';
  const steelBright = '#cbd5e1';

  // Conical blue roof with slight overhang
  b.addCone(CAGE_TOP_Y - 0.005, ROOF_R, ROOF_H, blueRoof, 28);
  // Subtle steel rim ring under the eave
  b.addRing(CAGE_TOP_Y - 0.004, ROOF_R - 0.002, 0.004, '#1e40af', 28);
  // Tiny blue cap button + steel hanging ring at very peak
  const peakY = CAGE_TOP_Y + ROOF_H - 0.005;
  b.addBox(0, peakY + 0.008, 0, 0.036, 0.016, 0.036, '#1e3a8a');
  const ringCy = peakY + 0.038;
  const ringR = 0.022;
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2;
    const a1 = ((i + 1) / 12) * Math.PI * 2;
    b.addSegment(
      Math.cos(a0) * ringR,
      ringCy + Math.sin(a0) * ringR,
      0,
      Math.cos(a1) * ringR,
      ringCy + Math.sin(a1) * ringR,
      0,
      0.0036,
      steelBright,
      5
    );
  }

  // Two natural wooden perches inside the cage (matching photo!)
  // Upper perch running diagonally across upper cage
  b.addSegment(-0.185, UPPER_PERCH_Y, -0.08, 0.185, UPPER_PERCH_Y, 0.08, 0.011, '#7c4d25', 8);
  // Wood bark accent rings on upper perch
  [-0.1, 0.0, 0.1].forEach((px) => {
    b.addSegment(px - 0.01, UPPER_PERCH_Y, px * 0.43 - 0.004, px + 0.01, UPPER_PERCH_Y, px * 0.43 + 0.004, 0.0118, '#5c381a', 7);
  });

  // Lower perch running front-left to back-right
  b.addSegment(-0.195, LOWER_PERCH_Y, 0.055, 0.195, LOWER_PERCH_Y, -0.055, 0.011, '#8c5a30', 8);
}

function addStaticPreviewParrot(b: CageGeomBuilder): void {
  // Simple crisp green parrot silhouette inside the cage for ghost preview / AABB bounds
  const py = UPPER_PERCH_Y + 0.01;
  b.addBox(0.01, py + 0.085, -0.005, 0.088, 0.13, 0.082, '#49b83d');
  b.addBox(0.01, py + 0.175, 0.005, 0.072, 0.068, 0.072, '#53c844');
  b.addBox(0.01, py + 0.165, 0.052, 0.024, 0.028, 0.036, '#374151');
  b.addBox(0.01, py + 0.01, -0.095, 0.034, 0.12, 0.02, '#1e822a');
}

export function buildParrotCageTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new CageGeomBuilder();
  addSteelStand(b);
  addBlueBaseTray(b);
  addLowerWireApron(b);
  addUpperWireCylinder(b, true);
  addBlueRoofAndPerches(b);
  addStaticPreviewParrot(b);
  return b.toMesh('tpl_parrot_cage', scene, material);
}

export function buildParrotCageCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  // Lightweight solid steel & blue carcass; interactive door, feeder, water cup, and living parrot are attached dynamically
  const b = new CageGeomBuilder();
  addSteelStand(b);
  addBlueBaseTray(b);
  addLowerWireApron(b);
  addUpperWireCylinder(b, false);
  addBlueRoofAndPerches(b);
  return b.toMesh('carcass_parrot_cage', scene, material);
}

function tagPickable(
  mesh: Mesh,
  uid: string,
  furnitureId: string,
  partKey: string,
  partLabel: string
): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = { furnitureUid: uid, furnitureId, partKey, partLabel };
}

function createSeedsTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`pc_seeds_${uid}`, { width: 128, height: 128 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#4a3520';
  ctx.fillRect(0, 0, 128, 128);
  const palette = ['#b8925a', '#6b4e2e', '#d6bc8b', '#2f2419', '#946c3e'];
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = palette[i % palette.length];
    const x = (i * 53) % 128;
    const y = (i * 97) % 128;
    ctx.beginPath();
    ctx.ellipse(x, y, 4.5, 2.6, (i % 6) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  tex.update();
  return tex;
}

export function attachParrotCageParts(
  parent: Mesh,
  scene: Scene,
  _material: StandardMaterial,
  uid: string
): ParrotCageHandle {
  const disposables: { dispose: () => void }[] = [];

  // Shared materials for this instance
  const steelMat = new StandardMaterial(`pc_stl_${uid}`, scene);
  steelMat.diffuseColor = new Color3(0.76, 0.8, 0.86);
  steelMat.specularColor = new Color3(0.9, 0.94, 1.0);
  disposables.push(steelMat);

  const cupBeigeMat = new StandardMaterial(`pc_cup_${uid}`, scene);
  cupBeigeMat.diffuseColor = new Color3(0.86, 0.8, 0.69);
  cupBeigeMat.specularColor = new Color3(0.35, 0.32, 0.28);
  disposables.push(cupBeigeMat);

  const waterCupMat = new StandardMaterial(`pc_wcup_${uid}`, scene);
  waterCupMat.diffuseColor = new Color3(0.14, 0.44, 0.88);
  waterCupMat.specularColor = new Color3(0.45, 0.62, 0.9);
  disposables.push(waterCupMat);

  const waterMat = new StandardMaterial(`pc_wat_${uid}`, scene);
  waterMat.diffuseColor = new Color3(0.35, 0.82, 0.98);
  waterMat.emissiveColor = new Color3(0.05, 0.16, 0.24);
  waterMat.alpha = 0.82;
  disposables.push(waterMat);

  const seedTex = createSeedsTexture(scene, uid);
  disposables.push(seedTex);
  const seedMat = new StandardMaterial(`pc_seed_${uid}`, scene);
  seedMat.diffuseTexture = seedTex;
  disposables.push(seedMat);

  // Invisible hit collar on the blue roof so players can click the roof to toggle auto sound
  const roofHit = MeshBuilder.CreateCylinder(
    `pc_roofhit_${uid}`,
    { diameterTop: 0.04, diameterBottom: ROOF_R * 2, height: ROOF_H, tessellation: 14 },
    scene
  );
  roofHit.parent = parent;
  roofHit.position.set(0, CAGE_TOP_Y + ROOF_H * 0.5 - 0.005, 0);
  roofHit.visibility = 0;
  tagPickable(roofHit, uid, PARROT_CAGE_ID, 'roof', 'Teto Azul (Som do Papagaio)');
  disposables.push(roofHit);

  // Invisible hit box on the steel stand + blue bottom tray so players can grab/remove or interact from the base
  const trayHit = MeshBuilder.CreateBox(
    `pc_trayhit_${uid}`,
    { width: TRAY_W + 0.01, height: STAND_H + TRAY_H + 0.015, depth: TRAY_W + 0.01 },
    scene
  );
  trayHit.parent = parent;
  trayHit.position.set(0, (STAND_H + TRAY_H + 0.015) * 0.5, 0);
  trayHit.visibility = 0;
  tagPickable(trayHit, uid, PARROT_CAGE_ID, 'parrot', 'Gaiola c/ Papagaio Verde');
  disposables.push(trayHit);

  // === HINGED FRONT STEEL WIRE DOOR ===
  const doorPivot = new TransformNode(`pc_door_p_${uid}`, scene);
  doorPivot.parent = parent;
  doorPivot.position.set(0.072, (DOOR_BOT_Y + DOOR_TOP_Y) * 0.5, CAGE_R - 0.006);
  disposables.push(doorPivot);

  const addDoorBar = (x: number, y: number, w: number, h: number, d: number, name: string) => {
    const bar = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    bar.parent = doorPivot;
    bar.position.set(x, y, 0);
    bar.material = steelMat;
    tagPickable(bar, uid, PARROT_CAGE_ID, 'door', 'Portinha da Gaiola');
    disposables.push(bar);
  };
  addDoorBar(-0.072, 0.114, 0.144, 0.008, 0.008, `pc_dt_${uid}`);
  addDoorBar(-0.072, -0.114, 0.144, 0.008, 0.008, `pc_db_${uid}`);
  addDoorBar(-0.14, 0, 0.008, 0.236, 0.008, `pc_dl_${uid}`);
  addDoorBar(-0.004, 0, 0.008, 0.236, 0.008, `pc_dr_${uid}`);
  for (let k = 1; k <= 4; k++) {
    addDoorBar(-0.14 + k * 0.027, 0, 0.0045, 0.228, 0.0045, `pc_dv_${uid}_${k}`);
  }
  // Tiny latch clip on left edge of door
  const latch = MeshBuilder.CreateBox(`pc_latch_${uid}`, { width: 0.018, height: 0.026, depth: 0.016 }, scene);
  latch.parent = doorPivot;
  latch.position.set(-0.144, -0.02, 0.006);
  latch.material = steelMat;
  tagPickable(latch, uid, PARROT_CAGE_ID, 'door', 'Trava da Portinha');
  disposables.push(latch);

  // Invisible click pane spanning door frame so opening the door is effortless
  const doorHit = MeshBuilder.CreateBox(`pc_dhit_${uid}`, { width: 0.144, height: 0.23, depth: 0.02 }, scene);
  doorHit.parent = doorPivot;
  doorHit.position.set(-0.072, 0, 0);
  doorHit.visibility = 0;
  tagPickable(doorHit, uid, PARROT_CAGE_ID, 'door', 'Portinha da Gaiola');
  disposables.push(doorHit);

  // === BEIGE SEED FEEDER CUP (on right side near upper perch, matching photo!) ===
  const feederRoot = new TransformNode(`pc_feed_r_${uid}`, scene);
  feederRoot.parent = parent;
  feederRoot.position.set(-0.165, UPPER_PERCH_Y - 0.035, 0.068);
  feederRoot.rotation.y = 0.42;
  disposables.push(feederRoot);

  const cupBody = MeshBuilder.CreateBox(
    `pc_feed_${uid}`,
    { width: 0.072, height: 0.062, depth: 0.088 },
    scene
  );
  cupBody.parent = feederRoot;
  cupBody.material = cupBeigeMat;
  tagPickable(cupBody, uid, PARROT_CAGE_ID, 'feeder', 'Pote de Sementes');
  disposables.push(cupBody);

  const seedPile = MeshBuilder.CreateBox(
    `pc_seeds_${uid}`,
    { width: 0.06, height: 0.012, depth: 0.074 },
    scene
  );
  seedPile.parent = feederRoot;
  seedPile.position.set(0, 0.029, 0);
  seedPile.material = seedMat;
  tagPickable(seedPile, uid, PARROT_CAGE_ID, 'feeder', 'Sementes do Papagaio');
  disposables.push(seedPile);

  // === SMALL BLUE WATER CUP (left side near lower perch) ===
  const waterRoot = new TransformNode(`pc_wat_r_${uid}`, scene);
  waterRoot.parent = parent;
  waterRoot.position.set(0.168, LOWER_PERCH_Y - 0.028, 0.065);
  waterRoot.rotation.y = -0.38;
  disposables.push(waterRoot);

  const waterCup = MeshBuilder.CreateCylinder(
    `pc_wcup_m_${uid}`,
    { diameterTop: 0.064, diameterBottom: 0.052, height: 0.054, tessellation: 14 },
    scene
  );
  waterCup.parent = waterRoot;
  waterCup.material = waterCupMat;
  tagPickable(waterCup, uid, PARROT_CAGE_ID, 'water', 'Bebedouro de Água');
  disposables.push(waterCup);

  const waterSurface = MeshBuilder.CreateDisc(
    `pc_wsurf_${uid}`,
    { radius: 0.027, tessellation: 14 },
    scene
  );
  waterSurface.parent = waterRoot;
  waterSurface.position.set(0, 0.023, 0);
  waterSurface.rotation.x = Math.PI * 0.5;
  waterSurface.material = waterMat;
  waterSurface.isPickable = false;
  disposables.push(waterSurface);

  // =========================================================================
  // LIVING GREEN PARROT (ARTICULATED MULTI-PART RIG)
  // =========================================================================
  const greenMainMat = new StandardMaterial(`pg_main_${uid}`, scene);
  greenMainMat.diffuseColor = new Color3(0.27, 0.72, 0.22);
  greenMainMat.specularColor = new Color3(0.2, 0.35, 0.16);
  disposables.push(greenMainMat);

  const greenBellyMat = new StandardMaterial(`pg_bel_${uid}`, scene);
  greenBellyMat.diffuseColor = new Color3(0.5, 0.82, 0.26);
  greenBellyMat.specularColor = new Color3(0.18, 0.3, 0.14);
  disposables.push(greenBellyMat);

  const greenWingMat = new StandardMaterial(`pg_wng_${uid}`, scene);
  greenWingMat.diffuseColor = new Color3(0.13, 0.52, 0.17);
  greenWingMat.specularColor = new Color3(0.22, 0.36, 0.18);
  disposables.push(greenWingMat);

  const wingTipBlueMat = new StandardMaterial(`pg_blu_${uid}`, scene);
  wingTipBlueMat.diffuseColor = new Color3(0.16, 0.42, 0.82);
  disposables.push(wingTipBlueMat);

  const tailTipRedMat = new StandardMaterial(`pg_red_${uid}`, scene);
  tailTipRedMat.diffuseColor = new Color3(0.82, 0.22, 0.2);
  disposables.push(tailTipRedMat);

  const beakDarkMat = new StandardMaterial(`pg_bk_${uid}`, scene);
  beakDarkMat.diffuseColor = new Color3(0.18, 0.16, 0.17);
  beakDarkMat.specularColor = new Color3(0.5, 0.48, 0.46);
  disposables.push(beakDarkMat);

  const beakHornMat = new StandardMaterial(`pg_bkh_${uid}`, scene);
  beakHornMat.diffuseColor = new Color3(0.32, 0.27, 0.23);
  beakHornMat.specularColor = new Color3(0.42, 0.38, 0.32);
  disposables.push(beakHornMat);

  const footMat = new StandardMaterial(`pg_ft_${uid}`, scene);
  footMat.diffuseColor = new Color3(0.46, 0.42, 0.41);
  disposables.push(footMat);

  const irisMat = new StandardMaterial(`pg_ir_${uid}`, scene);
  irisMat.diffuseColor = new Color3(0.96, 0.78, 0.16);
  irisMat.emissiveColor = new Color3(0.2, 0.14, 0.02);
  disposables.push(irisMat);

  const pupilMat = new StandardMaterial(`pg_pp_${uid}`, scene);
  pupilMat.diffuseColor = new Color3(0.05, 0.05, 0.07);
  disposables.push(pupilMat);

  const glintMat = new StandardMaterial(`pg_gl_${uid}`, scene);
  glintMat.diffuseColor = new Color3(1, 1, 1);
  glintMat.emissiveColor = new Color3(0.8, 0.8, 0.8);
  disposables.push(glintMat);

  const parrotRoot = new TransformNode(`pg_root_${uid}`, scene);
  parrotRoot.parent = parent;
  parrotRoot.position.copyFrom(UPPER_PERCH_POS);
  disposables.push(parrotRoot);

  // Feet gripping the perch
  [-0.022, 0.022].forEach((fx, i) => {
    const leg = MeshBuilder.CreateCylinder(
      `pg_leg_${uid}_${i}`,
      { diameterTop: 0.012, diameterBottom: 0.01, height: 0.028, tessellation: 8 },
      scene
    );
    leg.parent = parrotRoot;
    leg.position.set(fx, 0.014, 0.0);
    leg.material = footMat;
    leg.isPickable = false;
    disposables.push(leg);

    [-0.008, 0.008].forEach((tx, j) => {
      const toe = MeshBuilder.CreateBox(
        `pg_toe_${uid}_${i}_${j}`,
        { width: 0.007, height: 0.007, depth: 0.022 },
        scene
      );
      toe.parent = parrotRoot;
      toe.position.set(fx + tx, 0.003, 0.008);
      toe.material = footMat;
      toe.isPickable = false;
      disposables.push(toe);
    });
  });

  // Body pivot (tilts forward when pecking/drinking/talking, breathes smoothly)
  const bodyPivot = new TransformNode(`pg_body_p_${uid}`, scene);
  bodyPivot.parent = parrotRoot;
  bodyPivot.position.set(0, 0.088, 0);
  bodyPivot.rotation.x = 0.22; // natural upright bird posture tilted slightly forward
  disposables.push(bodyPivot);

  const torso = MeshBuilder.CreateSphere(
    `pg_torso_${uid}`,
    { diameterX: 0.092, diameterY: 0.132, diameterZ: 0.092, segments: 12 },
    scene
  );
  torso.parent = bodyPivot;
  torso.material = greenMainMat;
  tagPickable(torso, uid, PARROT_CAGE_ID, 'parrot', 'Papagaio Verde');
  disposables.push(torso);

  const belly = MeshBuilder.CreateSphere(
    `pg_belly_${uid}`,
    { diameterX: 0.072, diameterY: 0.1, diameterZ: 0.068, segments: 10 },
    scene
  );
  belly.parent = bodyPivot;
  belly.position.set(0, -0.004, 0.02);
  belly.material = greenBellyMat;
  tagPickable(belly, uid, PARROT_CAGE_ID, 'parrot', 'Papagaio Verde');
  disposables.push(belly);

  // Generous invisible pick sphere so clicking the parrot through steel bars always hits effortlessly
  const parrotHit = MeshBuilder.CreateSphere(
    `pg_hit_${uid}`,
    { diameter: 0.18, segments: 8 },
    scene
  );
  parrotHit.parent = bodyPivot;
  parrotHit.position.set(0, 0.025, 0.008);
  parrotHit.visibility = 0;
  tagPickable(parrotHit, uid, PARROT_CAGE_ID, 'parrot', 'Papagaio Verde');
  disposables.push(parrotHit);

  // === ARTICULATED WINGS (LEFT & RIGHT) ===
  const createWing = (side: 1 | -1) => {
    const wp = new TransformNode(`pg_wp_${uid}_${side}`, scene);
    wp.parent = bodyPivot;
    wp.position.set(side * 0.04, 0.024, -0.006);
    disposables.push(wp);

    const wingMain = MeshBuilder.CreateSphere(
      `pg_wm_${uid}_${side}`,
      { diameterX: 0.028, diameterY: 0.112, diameterZ: 0.074, segments: 10 },
      scene
    );
    wingMain.parent = wp;
    wingMain.position.set(side * 0.006, -0.036, -0.008);
    wingMain.rotation.z = side * -0.14;
    wingMain.material = greenWingMat;
    tagPickable(wingMain, uid, PARROT_CAGE_ID, 'parrot', 'Asa do Papagaio');
    disposables.push(wingMain);

    const wingTip = MeshBuilder.CreateBox(
      `pg_wt_${uid}_${side}`,
      { width: 0.016, height: 0.052, depth: 0.044 },
      scene
    );
    wingTip.parent = wp;
    wingTip.position.set(side * 0.008, -0.088, -0.026);
    wingTip.rotation.x = 0.28;
    wingTip.material = wingTipBlueMat;
    wingTip.isPickable = false;
    disposables.push(wingTip);

    return wp;
  };
  const leftWingPivot = createWing(1);
  const rightWingPivot = createWing(-1);

  // === ARTICULATED TAIL FEATHERS ===
  const tailPivot = new TransformNode(`pg_tail_p_${uid}`, scene);
  tailPivot.parent = bodyPivot;
  tailPivot.position.set(0, -0.05, -0.028);
  tailPivot.rotation.x = -0.35;
  disposables.push(tailPivot);

  [-0.016, 0, 0.016].forEach((tx, idx) => {
    const feather = MeshBuilder.CreateBox(
      `pg_tf_${uid}_${idx}`,
      { width: 0.02, height: idx === 1 ? 0.118 : 0.098, depth: 0.009 },
      scene
    );
    feather.parent = tailPivot;
    feather.position.set(tx, -0.052, -0.004);
    feather.rotation.z = tx * -4.2;
    feather.material = idx === 1 ? greenWingMat : greenMainMat;
    feather.isPickable = false;
    disposables.push(feather);
  });
  const tailAccent = MeshBuilder.CreateBox(
    `pg_ta_${uid}`,
    { width: 0.014, height: 0.026, depth: 0.01 },
    scene
  );
  tailAccent.parent = tailPivot;
  tailAccent.position.set(0, -0.105, -0.005);
  tailAccent.material = tailTipRedMat;
  tailAccent.isPickable = false;
  disposables.push(tailAccent);

  // === ARTICULATED HEAD, EYES, EYELIDS & HOOKED BEAK ===
  const headPivot = new TransformNode(`pg_head_p_${uid}`, scene);
  headPivot.parent = bodyPivot;
  headPivot.position.set(0, 0.072, 0.006);
  disposables.push(headPivot);

  const head = MeshBuilder.CreateSphere(
    `pg_head_${uid}`,
    { diameterX: 0.074, diameterY: 0.068, diameterZ: 0.078, segments: 12 },
    scene
  );
  head.parent = headPivot;
  head.position.set(0, 0.02, 0.006);
  head.material = greenMainMat;
  tagPickable(head, uid, PARROT_CAGE_ID, 'parrot', 'Cabeça do Papagaio');
  disposables.push(head);

  // Cute yellow-green cheek tufts
  [-0.029, 0.029].forEach((cx, i) => {
    const cheek = MeshBuilder.CreateSphere(
      `pg_chk_${uid}_${i}`,
      { diameter: 0.026, segments: 8 },
      scene
    );
    cheek.parent = headPivot;
    cheek.position.set(cx, 0.012, 0.02);
    cheek.material = greenBellyMat;
    cheek.isPickable = false;
    disposables.push(cheek);
  });

  // Eyes with blinking eyelids
  const eyelids: Mesh[] = [];
  [-0.028, 0.028].forEach((ex, i) => {
    const iris = MeshBuilder.CreateSphere(
      `pg_ir_${uid}_${i}`,
      { diameter: 0.017, segments: 8 },
      scene
    );
    iris.parent = headPivot;
    iris.position.set(ex, 0.028, 0.024);
    iris.material = irisMat;
    iris.isPickable = false;
    disposables.push(iris);

    const pupil = MeshBuilder.CreateSphere(
      `pg_pp_${uid}_${i}`,
      { diameter: 0.01, segments: 8 },
      scene
    );
    pupil.parent = headPivot;
    pupil.position.set(ex * 1.15, 0.028, 0.029);
    pupil.material = pupilMat;
    pupil.isPickable = false;
    disposables.push(pupil);

    const glint = MeshBuilder.CreateSphere(
      `pg_gl_${uid}_${i}`,
      { diameter: 0.0045, segments: 6 },
      scene
    );
    glint.parent = headPivot;
    glint.position.set(ex * 1.22, 0.031, 0.032);
    glint.material = glintMat;
    glint.isPickable = false;
    disposables.push(glint);

    const lid = MeshBuilder.CreateSphere(
      `pg_lid_${uid}_${i}`,
      { diameter: 0.021, segments: 8 },
      scene
    );
    lid.parent = headPivot;
    lid.position.set(ex, 0.028, 0.024);
    lid.scaling.y = 0.05;
    lid.material = greenMainMat;
    lid.isPickable = false;
    disposables.push(lid);
    eyelids.push(lid);
  });

  // Strong curved parrot beak (upper hooked + articulated lower jaw!)
  const upperBeak = MeshBuilder.CreateCylinder(
    `pg_ubk_${uid}`,
    { diameterBottom: 0.026, diameterTop: 0.003, height: 0.038, tessellation: 10 },
    scene
  );
  upperBeak.parent = headPivot;
  upperBeak.position.set(0, 0.015, 0.048);
  upperBeak.rotation.x = Math.PI * 0.68;
  upperBeak.material = beakHornMat;
  upperBeak.isPickable = false;
  disposables.push(upperBeak);

  const lowerBeakPivot = new TransformNode(`pg_lbk_p_${uid}`, scene);
  lowerBeakPivot.parent = headPivot;
  lowerBeakPivot.position.set(0, 0.007, 0.034);
  disposables.push(lowerBeakPivot);

  const lowerBeak = MeshBuilder.CreateBox(
    `pg_lbk_${uid}`,
    { width: 0.018, height: 0.011, depth: 0.022 },
    scene
  );
  lowerBeak.parent = lowerBeakPivot;
  lowerBeak.position.set(0, -0.003, 0.011);
  lowerBeak.material = beakDarkMat;
  lowerBeak.isPickable = false;
  disposables.push(lowerBeak);

  // =========================================================================
  // STATE MACHINE: ALIVE, AUTONOMOUS, EXPRESSIVE & INTERACTIVE
  // =========================================================================
  let doorOpen = false;
  let doorProg = 0;
  let ambientVoice = true;

  type ParrotState = 'idle' | 'talking' | 'flapping' | 'hopping' | 'eating' | 'drinking';
  let state: ParrotState = 'idle';
  let stateTimer = 0;
  let stateDur = 1.6;
  let time = Math.random() * 100;

  let currentPerch: 'upper' | 'lower' = 'upper';
  let hopFrom = UPPER_PERCH_POS.clone();
  let hopTo = UPPER_PERCH_POS.clone();
  let shuffleOffsetX = 0;
  let targetShuffleX = 0;

  let targetHeadYaw = 0.25;
  let targetHeadPitch = 0;
  let targetHeadRoll = 0.08;
  let headLookTimer = 1.4;

  let blinkTimer = 2.6;
  let blinkProg = 0;

  let soundCooldown = 5.5 + Math.random() * 5.0;
  let actionCooldown = 4.0 + Math.random() * 4.5;
  let interactCycle = 0;
  let peckSoundTimer = 0;

  const isPlayerNearby = (): boolean => {
    const cam = scene.activeCamera;
    if (!cam) return false;
    return Vector3.Distance(parent.getAbsolutePosition(), cam.position) <= 15.5;
  };

  const playVoice = (kind: 'squawk' | 'whistle' | 'talk', volume = 0.65) => {
    if (kind === 'squawk') soundManager.playParrotSquawk(volume);
    else if (kind === 'whistle') soundManager.playParrotWhistle(volume);
    else soundManager.playParrotTalk(volume);
  };

  const startHop = (to: 'upper' | 'lower', dest?: Vector3) => {
    hopFrom = parrotRoot.position.clone();
    currentPerch = to;
    const base = dest ? dest.clone() : to === 'upper' ? UPPER_PERCH_POS.clone() : LOWER_PERCH_POS.clone();
    hopTo = base;
    shuffleOffsetX = 0;
    targetShuffleX = 0;
    state = 'hopping';
    stateTimer = 0;
    stateDur = 0.56;
    if (isPlayerNearby() && ambientVoice) {
      soundManager.playParrotFlutter(0.7);
    }
  };

  const startTalk = (dur = 1.15) => {
    state = 'talking';
    stateTimer = 0;
    stateDur = dur;
  };

  const startFlap = (dur = 1.25) => {
    state = 'flapping';
    stateTimer = 0;
    stateDur = dur;
    if (isPlayerNearby() && ambientVoice) {
      soundManager.playParrotFlutter(0.8);
    }
  };

  const startEat = () => {
    if (currentPerch !== 'upper') {
      startHop('upper', FEEDER_SPOT);
      return;
    }
    parrotRoot.position.copyFrom(FEEDER_SPOT);
    state = 'eating';
    stateTimer = 0;
    stateDur = 2.6;
    peckSoundTimer = 0.18;
  };

  const startDrink = () => {
    if (currentPerch !== 'lower') {
      startHop('lower', WATER_SPOT);
      return;
    }
    parrotRoot.position.copyFrom(WATER_SPOT);
    state = 'drinking';
    stateTimer = 0;
    stateDur = 2.2;
  };

  return {
    update: (dt: number) => {
      const clampedDt = Math.min(0.05, Math.max(0, dt));
      time += clampedDt;
      stateTimer += clampedDt;

      // Smooth front wire door swing
      const doorTarget = doorOpen ? 1 : 0;
      if (Math.abs(doorProg - doorTarget) > 0.002) {
        doorProg += (doorTarget - doorProg) * Math.min(1, clampedDt * 9);
        doorPivot.rotation.y = -doorProg * 1.95; // swings outward nicely
      }

      // Autonomous blinking
      blinkTimer -= clampedDt;
      if (blinkTimer <= 0) {
        blinkProg = 1;
        blinkTimer = 2.2 + Math.random() * 3.8;
      }
      if (blinkProg > 0) {
        blinkProg = Math.max(0, blinkProg - clampedDt * 9.5);
        const closed = Math.sin(blinkProg * Math.PI);
        for (const lid of eyelids) {
          lid.scaling.y = 0.05 + closed * 0.98;
        }
      }

      // Autonomous ambient vocalizations when player is nearby
      if (ambientVoice) {
        soundCooldown -= clampedDt;
        if (soundCooldown <= 0) {
          soundCooldown = 9.0 + Math.random() * 9.0;
          if (isPlayerNearby() && state === 'idle') {
            const roll = Math.random();
            if (roll < 0.36) {
              playVoice('squawk', 0.42);
              startTalk(0.95);
            } else if (roll < 0.72) {
              playVoice('whistle', 0.45);
              startTalk(1.05);
            } else {
              playVoice('talk', 0.48);
              startTalk(1.1);
            }
          }
        }
      }

      // Autonomous living movements between perches/feeder/water
      if (state === 'idle') {
        actionCooldown -= clampedDt;
        if (actionCooldown <= 0) {
          actionCooldown = 3.8 + Math.random() * 5.0;
          const r = Math.random();
          if (r < 0.28) {
            startHop(currentPerch === 'upper' ? 'lower' : 'upper');
          } else if (r < 0.48) {
            startFlap(1.05);
          } else if (r < 0.7) {
            startEat();
          } else if (r < 0.85) {
            startDrink();
          } else {
            // Shuffle slightly along current perch
            targetShuffleX = (Math.random() - 0.5) * 0.11;
          }
        }

        headLookTimer -= clampedDt;
        if (headLookTimer <= 0) {
          headLookTimer = 0.9 + Math.random() * 2.1;
          targetHeadYaw = (Math.random() - 0.5) * 1.5;
          targetHeadPitch = (Math.random() - 0.5) * 0.42;
          targetHeadRoll = (Math.random() - 0.5) * 0.48;
        }
      }

      // State updates
      let wingSpread = 0;
      let wingFlap = 0;
      let bodyPitch = 0.22;
      let bodyBounceY = 0;
      let beakOpen = 0;
      let targetRootYaw = currentPerch === 'upper' ? 0.12 : -0.1;

      if (state === 'idle') {
        const base = currentPerch === 'upper' ? UPPER_PERCH_POS : LOWER_PERCH_POS;
        shuffleOffsetX += (targetShuffleX - shuffleOffsetX) * Math.min(1, clampedDt * 2.8);
        parrotRoot.position.set(
          base.x + shuffleOffsetX,
          base.y,
          base.z + (currentPerch === 'upper' ? shuffleOffsetX * 0.4 : -shuffleOffsetX * 0.25)
        );
      } else if (state === 'talking') {
        beakOpen = Math.abs(Math.sin(stateTimer * 18)) * 0.52;
        bodyBounceY = Math.abs(Math.sin(stateTimer * 12)) * 0.012;
        targetHeadPitch = Math.sin(stateTimer * 12) * 0.22;
        targetHeadRoll = Math.sin(stateTimer * 7) * 0.25;
        targetHeadYaw = Math.sin(stateTimer * 4.5) * 0.35;
        if (stateTimer >= stateDur) state = 'idle';
      } else if (state === 'flapping') {
        wingSpread = 1.05;
        wingFlap = Math.sin(stateTimer * 32) * 0.58;
        bodyBounceY = Math.abs(Math.sin(stateTimer * 16)) * 0.025;
        beakOpen = 0.28 + Math.abs(Math.sin(stateTimer * 14)) * 0.25;
        bodyPitch = 0.08;
        if (stateTimer >= stateDur) state = 'idle';
      } else if (state === 'hopping') {
        const p = Math.min(1, stateTimer / stateDur);
        const arc = Math.sin(p * Math.PI) * 0.12;
        parrotRoot.position.set(
          hopFrom.x + (hopTo.x - hopFrom.x) * p,
          hopFrom.y + (hopTo.y - hopFrom.y) * p + arc,
          hopFrom.z + (hopTo.z - hopFrom.z) * p
        );
        wingSpread = Math.sin(p * Math.PI) * 1.15;
        wingFlap = Math.sin(p * Math.PI * 6) * 0.5;
        bodyPitch = 0.35;
        if (p >= 1) {
          parrotRoot.position.copyFrom(hopTo);
          if (Vector3.Distance(hopTo, FEEDER_SPOT) < 0.02) {
            state = 'eating';
            stateTimer = 0;
            stateDur = 2.4;
          } else if (Vector3.Distance(hopTo, WATER_SPOT) < 0.02) {
            state = 'drinking';
            stateTimer = 0;
            stateDur = 2.0;
          } else {
            state = 'idle';
          }
        }
      } else if (state === 'eating') {
        targetRootYaw = -1.15; // face toward beige seed feeder on -X side
        const peck = Math.max(0, Math.sin(stateTimer * 9.5));
        bodyPitch = 0.38 + peck * 0.45;
        targetHeadPitch = 0.32 + peck * 0.38;
        targetHeadYaw = 0;
        targetHeadRoll = Math.sin(stateTimer * 5) * 0.1;
        beakOpen = peck * 0.32;
        peckSoundTimer -= clampedDt;
        if (peckSoundTimer <= 0) {
          peckSoundTimer = 0.42 + Math.random() * 0.35;
          if (isPlayerNearby() && ambientVoice) soundManager.playParrotPeck(0.65);
        }
        if (stateTimer >= stateDur) state = 'idle';
      } else if (state === 'drinking') {
        targetRootYaw = 1.15; // face toward blue water cup on +X side
        const sip = Math.max(0, Math.sin(stateTimer * 4.5));
        bodyPitch = 0.34 + sip * 0.42;
        targetHeadPitch = sip < 0.25 ? -0.35 : 0.45; // lifts head to swallow!
        targetHeadYaw = 0;
        targetHeadRoll = 0;
        beakOpen = sip > 0.7 ? 0.22 : 0;
        if (stateTimer >= stateDur) state = 'idle';
      }

      // Smooth breathing, tail wag, head tracking, wing & body transforms
      const breath = 1 + Math.sin(time * 3.8) * 0.03;
      bodyPivot.scaling.set(breath, 1 + Math.sin(time * 3.8) * 0.015, breath);
      bodyPivot.position.y = 0.088 + bodyBounceY + Math.sin(time * 3.8) * 0.002;
      bodyPivot.rotation.x += (bodyPitch - bodyPivot.rotation.x) * Math.min(1, clampedDt * 8);

      parrotRoot.rotation.y += (targetRootYaw - parrotRoot.rotation.y) * Math.min(1, clampedDt * 6);

      const hLerp = Math.min(1, clampedDt * 7);
      headPivot.rotation.y += (targetHeadYaw - headPivot.rotation.y) * hLerp;
      headPivot.rotation.x += (targetHeadPitch - headPivot.rotation.x) * hLerp;
      headPivot.rotation.z += (targetHeadRoll - headPivot.rotation.z) * hLerp;

      leftWingPivot.rotation.z = wingSpread + wingFlap;
      rightWingPivot.rotation.z = -(wingSpread + wingFlap);

      tailPivot.rotation.x = -0.35 + Math.sin(time * 4.5) * 0.09 + (state === 'flapping' ? 0.25 : 0);
      tailPivot.rotation.z = Math.sin(time * 2.4) * 0.06;

      lowerBeakPivot.rotation.x = beakOpen;
    },

    interact: (partKey?: string) => {
      if (partKey === 'door') {
        doorOpen = !doorOpen;
        return {
          msg: doorOpen ? 'Portinha da gaiola aberta!' : 'Portinha da gaiola fechada',
          sound: 'door',
          flag: doorOpen,
        };
      }
      if (partKey === 'roof') {
        ambientVoice = !ambientVoice;
        return {
          msg: ambientVoice
            ? 'Papagaio com som automático ATIVADO!'
            : 'Som automático do papagaio silenciado (clique nele para ouvir)',
          sound: ambientVoice ? 'whistle' : 'click',
          flag: ambientVoice,
        };
      }
      if (partKey === 'feeder') {
        startEat();
        return {
          msg: 'Papagaio bicando sementes!',
          sound: 'peck',
        };
      }
      if (partKey === 'water') {
        startDrink();
        return {
          msg: 'Papagaio bebendo água no bebedouro!',
          sound: 'water',
        };
      }
      // Clicking the parrot itself (or cage) gives lively varied reactions!
      const step = interactCycle++ % 4;
      if (step === 0) {
        startTalk(1.25);
        return {
          msg: 'Papagaio: "Cuá-cuá! Loro quer biscoito!"',
          sound: 'squawk',
        };
      }
      if (step === 1) {
        startFlap(1.3);
        return {
          msg: 'Papagaio batendo as asas feliz! Fiu-fiu!',
          sound: 'whistle',
        };
      }
      if (step === 2) {
        startTalk(1.3);
        return {
          msg: 'Papagaio: "Loro! Loro!"',
          sound: 'talk',
        };
      }
      startHop(currentPerch === 'upper' ? 'lower' : 'upper');
      return {
        msg: 'Papagaio pulou de poleiro!',
        sound: 'flutter',
      };
    },

    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function renderParrotCagePreviewDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 120;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, 0, 120);
  bg.addColorStop(0, '#1e293b');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 120);

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(46, 108, 68, 4);

  // Steel/iron stand legs underneath holding the cage up
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(54, 78);
  ctx.lineTo(54, 109);
  ctx.moveTo(106, 78);
  ctx.lineTo(106, 109);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(54, 98);
  ctx.lineTo(106, 98);
  ctx.stroke();

  // Steel wire lower apron
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(54, 57, 52, 16);
  for (let x = 60; x < 106; x += 6.5) {
    ctx.beginPath();
    ctx.moveTo(x, 57);
    ctx.lineTo(x, 73);
    ctx.stroke();
  }

  // Steel wire upper cylinder
  ctx.strokeRect(60, 27, 40, 30);
  for (let x = 66; x < 100; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 27);
    ctx.lineTo(x, 57);
    ctx.stroke();
  }

  // Perch
  ctx.strokeStyle = '#8b5a2b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(62, 43);
  ctx.lineTo(98, 46);
  ctx.stroke();

  // Green parrot inside!
  ctx.fillStyle = '#49b83d';
  ctx.beginPath();
  ctx.ellipse(80, 37, 6.8, 9.5, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(82, 29, 5.2, 0, Math.PI * 2);
  ctx.fill();
  // Tail
  ctx.fillStyle = '#1e822a';
  ctx.fillRect(76, 42, 4, 9);
  // Eye + Beak
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(84, 28, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.moveTo(86, 28);
  ctx.lineTo(91, 31);
  ctx.lineTo(86, 33);
  ctx.closePath();
  ctx.fill();

  // Blue conical roof
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.moveTo(49, 28);
  ctx.lineTo(80, 10);
  ctx.lineTo(111, 28);
  ctx.closePath();
  ctx.fill();

  // Blue bottom tray on top of stand
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(50, 72, 60, 8);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(48, 71, 64, 2.5);

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 48, 13);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('PET VIVO', 10, 14);

  return c.toDataURL('image/png');
}
