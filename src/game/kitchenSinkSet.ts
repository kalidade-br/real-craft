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

export const KITCHEN_SINK_5_ID = 'pia_cozinha_5_blocos';

export const KITCHEN_SINK_5_IDS = new Set<string>([KITCHEN_SINK_5_ID]);

export type KitchenSinkSoundKind = 'faucet' | 'clatter' | 'wash' | 'door' | 'pot' | 'click';

export interface KitchenSinkHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: KitchenSinkSoundKind;
    flag?: boolean;
  };
  dispose: () => void;
}

// Full 5-block wide kitchen sink ensemble (meters)
// Viewer standing at +Z looking toward 0: LEFT = +X (+2.5), CENTER = 0, RIGHT = -X (-2.5)
const TOTAL_W = 4.94;
const CAB_D = 0.9; // Nearly 1 full voxel block deep!
const CAB_H = 0.88;
const TOP_H = 0.04;
const TOP_Y = CAB_H + TOP_H; // 0.92m countertop surface

const SINK_CX = -0.08;
const SINK_W = 0.88;
const SINK_D = 0.54;
const SINK_DEPTH = 0.18;
const SINK_FLOOR_Y = TOP_Y - SINK_DEPTH; // 0.74m

const RACK_CX = -1.48;
const RACK_CZ = -0.02;

const MAX_DISHES = 8;

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

class SinkGeomBuilder {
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
        shade: 0.78,
      },
      {
        n: [1, 0, 0],
        v: [
          [cx + hx, cy - hy, cz + hz],
          [cx + hx, cy - hy, cz - hz],
          [cx + hx, cy + hy, cz - hz],
          [cx + hx, cy + hy, cz + hz],
        ],
        shade: 0.9,
      },
      {
        n: [-1, 0, 0],
        v: [
          [cx - hx, cy - hy, cz - hz],
          [cx - hx, cy - hy, cz + hz],
          [cx - hx, cy + hy, cz + hz],
          [cx - hx, cy + hy, cz - hz],
        ],
        shade: 0.85,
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
        shade: 0.7,
      },
    ];
    for (const f of faces) {
      const base = this.positions.length / 3;
      for (const p of f.v) {
        this.positions.push(p[0], p[1], p[2]);
        this.normals.push(f.n[0], f.n[1], f.n[2]);
        this.colors.push(
          Math.min(1, r * f.shade),
          Math.min(1, g * f.shade),
          Math.min(1, b * f.shade),
          1
        );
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

    let ux = 0;
    let uy = 1;
    let uz = 0;
    if (Math.abs(ay) > 0.92) {
      ux = 1;
      uy = 0;
      uz = 0;
    }
    let vx = ay * uz - az * uy;
    let vy = az * ux - ax * uz;
    let vz = ax * uy - ay * ux;
    const vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
    vx /= vl;
    vy /= vl;
    vz /= vl;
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
      const shade = 0.85 + 0.16 * Math.max(0, ny * 0.6 + nz * 0.4 + 0.3);
      this.positions.push(x0 + nx * radius, y0 + ny * radius, z0 + nz * radius);
      this.normals.push(nx, ny, nz);
      this.colors.push(
        Math.min(1, r * shade),
        Math.min(1, g * shade),
        Math.min(1, b * shade),
        1
      );
      this.positions.push(x1 + nx * radius, y1 + ny * radius, z1 + nz * radius);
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

  public toMesh(name: string, scene: Scene, material: StandardMaterial): Mesh {
    const mesh = new Mesh(name, scene);
    const vd = new VertexData();
    vd.positions = this.positions;
    vd.normals = this.normals;
    vd.colors = this.colors;
    vd.uvs = new Array((this.positions.length / 3) * 2).fill(0);
    vd.indices = this.indices;
    vd.applyToMesh(mesh);
    mesh.material = material;
    return mesh;
  }
}

function addCabinetCarcass(b: SinkGeomBuilder): void {
  const woodDark = '#2d1a11';
  const woodMid = '#46291a';
  const woodPlinth = '#1b100b';
  const steelTop = '#94a3b8';
  const steelEdge = '#cbd5e1';
  const steelSink = '#64748b';
  const steelFloor = '#475569';

  // Dark floor plinth
  b.addBox(0, 0.04, -0.02, TOTAL_W - 0.04, 0.08, CAB_D - 0.08, woodPlinth);
  // Hollow cabinet box (back, bottom shelf, left/right side walls, dividers)
  b.addBox(0, CAB_H * 0.5, -CAB_D * 0.5 + 0.02, TOTAL_W, CAB_H - 0.08, 0.03, woodDark);
  b.addBox(0, 0.1, -0.01, TOTAL_W - 0.04, 0.03, CAB_D - 0.04, woodDark);
  b.addBox(0, 0.46, -0.02, TOTAL_W - 0.06, 0.025, CAB_D - 0.08, woodMid);
  // Left, right, and 3 interior dividers
  [-TOTAL_W * 0.5 + 0.02, 1.24, 0.42, -0.78, TOTAL_W * 0.5 - 0.02].forEach((dx) => {
    b.addBox(dx, CAB_H * 0.5 + 0.02, -0.01, 0.038, CAB_H - 0.1, CAB_D - 0.03, woodMid);
  });

  // Stainless steel countertop built around the hollow recessed sink basin!
  const sinkMinX = SINK_CX - SINK_W * 0.5;
  const sinkMaxX = SINK_CX + SINK_W * 0.5;
  const sinkMinZ = -SINK_D * 0.5 - 0.02;
  const sinkMaxZ = SINK_D * 0.5 - 0.02;
  const frontEdgeZ = CAB_D * 0.5 + 0.03;
  const backEdgeZ = -CAB_D * 0.5;

  // Left deck (+X side of sink)
  const leftW = TOTAL_W * 0.5 - sinkMaxX;
  b.addBox(sinkMaxX + leftW * 0.5, CAB_H + TOP_H * 0.5, 0.015, leftW, TOP_H, CAB_D + 0.03, steelTop);
  // Right deck (-X side of sink)
  const rightW = sinkMinX - -TOTAL_W * 0.5;
  b.addBox(-TOTAL_W * 0.5 + rightW * 0.5, CAB_H + TOP_H * 0.5, 0.015, rightW, TOP_H, CAB_D + 0.03, steelTop);
  // Front & back bridges around sink cutout
  const frontBridgeD = frontEdgeZ - sinkMaxZ;
  b.addBox(SINK_CX, CAB_H + TOP_H * 0.5, sinkMaxZ + frontBridgeD * 0.5, SINK_W, TOP_H, frontBridgeD, steelTop);
  const backBridgeD = sinkMinZ - backEdgeZ;
  b.addBox(SINK_CX, CAB_H + TOP_H * 0.5, backEdgeZ + backBridgeD * 0.5, SINK_W, TOP_H, backBridgeD, steelTop);

  // Crisp raised front anti-spill stainless rim
  b.addBox(0, TOP_Y + 0.008, frontEdgeZ - 0.008, TOTAL_W, 0.016, 0.02, steelEdge);
  // Hollow stainless sink basin interior walls + bottom + chrome drain
  b.addBox(SINK_CX, SINK_FLOOR_Y, -0.02, SINK_W, 0.022, SINK_D, steelFloor);
  b.addBox(sinkMinX + 0.012, SINK_FLOOR_Y + SINK_DEPTH * 0.5, -0.02, 0.024, SINK_DEPTH, SINK_D, steelSink);
  b.addBox(sinkMaxX - 0.012, SINK_FLOOR_Y + SINK_DEPTH * 0.5, -0.02, 0.024, SINK_DEPTH, SINK_D, steelSink);
  b.addBox(SINK_CX, SINK_FLOOR_Y + SINK_DEPTH * 0.5, sinkMinZ + 0.012, SINK_W, SINK_DEPTH, 0.024, steelSink);
  b.addBox(SINK_CX, SINK_FLOOR_Y + SINK_DEPTH * 0.5, sinkMaxZ - 0.012, SINK_W, SINK_DEPTH, 0.024, steelSink);
  // Drain ring
  b.addBox(SINK_CX, SINK_FLOOR_Y + 0.012, -0.04, 0.09, 0.006, 0.09, '#1e293b');
  b.addBox(SINK_CX, SINK_FLOOR_Y + 0.015, -0.04, 0.056, 0.006, 0.056, '#cbd5e1');

  // Subtle green floor mat in front of center door (just like photo!)
  b.addBox(-0.15, 0.007, CAB_D * 0.5 + 0.22, 0.78, 0.014, 0.36, '#2c6e49');
  b.addBox(-0.15, 0.012, CAB_D * 0.5 + 0.22, 0.68, 0.006, 0.29, '#388557');
}

function addTiledBacksplash(b: SinkGeomBuilder): void {
  // Clean off-white ceramic tile backsplash behind the sink (subtle grout grid matching photo)
  const tile = '#ded9d0';
  const backZ = -CAB_D * 0.5 - 0.005;
  b.addBox(0, TOP_Y + 0.38, backZ, TOTAL_W, 0.78, 0.022, tile);
  // Dark grout lines (horizontal + vertical)
  const grout = '#6b655e';
  for (let i = 0; i <= 3; i++) {
    b.addBox(0, TOP_Y + 0.02 + i * 0.24, backZ + 0.012, TOTAL_W, 0.008, 0.004, grout);
  }
  for (let x = -2.25; x <= 2.25; x += 0.38) {
    b.addBox(x, TOP_Y + 0.38, backZ + 0.012, 0.008, 0.78, 0.004, grout);
  }
}

function addLeftCounterDecorAndShelves(b: SinkGeomBuilder): void {
  // Wall spice shelves on the far left (+X side, matching photo!)
  const backZ = -CAB_D * 0.5 + 0.01;
  // Lower grey shelf
  b.addBox(1.88, 1.44, backZ + 0.1, 1.08, 0.026, 0.22, '#64748b');
  // Small white mini spice rack
  b.addBox(2.14, 1.62, backZ + 0.09, 0.46, 0.022, 0.18, '#f1f5f9');
  b.addBox(1.94, 1.53, backZ + 0.09, 0.022, 0.18, 0.14, '#f1f5f9');
  b.addBox(2.34, 1.53, backZ + 0.09, 0.022, 0.18, 0.14, '#f1f5f9');

  // Cooking oil bottle & seasoning jars on shelves
  b.addBox(2.16, 1.72, backZ + 0.09, 0.075, 0.18, 0.075, '#e5d48e');
  b.addBox(2.16, 1.83, backZ + 0.09, 0.035, 0.04, 0.035, '#d97706');
  b.addBox(1.98, 1.52, backZ + 0.1, 0.09, 0.14, 0.09, '#991b1b');
  b.addBox(1.98, 1.6, backZ + 0.1, 0.094, 0.026, 0.094, '#dc2626');
  b.addBox(1.82, 1.52, backZ + 0.1, 0.095, 0.14, 0.095, '#451a03');
  b.addBox(1.82, 1.6, backZ + 0.1, 0.098, 0.026, 0.098, '#ea580c');
  b.addBox(1.66, 1.51, backZ + 0.1, 0.09, 0.12, 0.09, '#f8fafc');
  b.addBox(1.66, 1.58, backZ + 0.1, 0.094, 0.024, 0.094, '#ec4899');
  b.addBox(1.48, 1.5, backZ + 0.1, 0.09, 0.1, 0.09, '#f1f5f9');

  // Countertop LEFT iconic items from photo (spread nicely across deeper 0.90m counter):
  // Red plastic wash basin (bacia vermelha)
  b.addBox(1.78, TOP_Y + 0.1, 0.12, 0.4, 0.2, 0.4, '#b91c1c');
  b.addBox(1.78, TOP_Y + 0.205, 0.12, 0.44, 0.026, 0.44, '#dc2626');
  b.addBox(1.78, TOP_Y + 0.19, 0.12, 0.36, 0.02, 0.36, '#7f1d1d');

  // Red blender (liquidificador vermelho)
  b.addBox(1.18, TOP_Y + 0.085, -0.1, 0.18, 0.17, 0.18, '#dc2626');
  b.addBox(1.18, TOP_Y + 0.25, -0.1, 0.16, 0.2, 0.16, '#e2e8f0');
  b.addBox(1.18, TOP_Y + 0.36, -0.1, 0.17, 0.03, 0.17, '#1f2937');
  b.addBox(1.09, TOP_Y + 0.25, -0.1, 0.04, 0.15, 0.03, '#1f2937');

  // Wooden cutting/knife holder on far left
  b.addBox(2.22, TOP_Y + 0.11, -0.14, 0.12, 0.22, 0.18, '#a47148');

  // Dark pot resting near left edge of sink
  b.addBox(1.28, TOP_Y + 0.06, 0.24, 0.28, 0.12, 0.28, '#1f2937');
  b.addBox(1.28, TOP_Y + 0.12, 0.24, 0.29, 0.016, 0.29, '#94a3b8');

  // Stainless cutlery holder + pink tumbler behind sink
  b.addBox(0.58, TOP_Y + 0.085, -0.26, 0.12, 0.17, 0.12, '#94a3b8');
  b.addBox(0.58, TOP_Y + 0.21, -0.26, 0.05, 0.11, 0.04, '#e2e8f0');

  // Small white power outlet strip on right wall (detail from photo!)
  b.addBox(-1.45, 1.24, backZ + 0.015, 0.26, 0.09, 0.04, '#f1f5f9');
  b.addBox(-1.51, 1.24, backZ + 0.036, 0.04, 0.04, 0.01, '#1e293b');
  b.addBox(-1.39, 1.24, backZ + 0.036, 0.04, 0.04, 0.01, '#1e293b');
}

function addUpperWhiteHangingPotRack(b: SinkGeomBuilder): void {
  const white = '#f1f5f9';
  const railDark = '#cbd5e1';
  const alu = '#cbd5e1';
  const aluDark = '#94a3b8';
  const blackPan = '#1e293b';
  const yellow = '#facc15';
  const backZ = -CAB_D * 0.5 + 0.01;

  // Overhead white steel shelf structure (spanning x: +0.95 .. -2.35)
  const minX = -2.32;
  const maxX = 0.92;
  const rackW = maxX - minX;
  const rackCX = (minX + maxX) * 0.5;
  const yLow = 1.98;
  const yTop = 2.26;
  const d = 0.48;

  // Left, middle, and right white vertical wall support posts
  [minX, rackCX, maxX].forEach((px) => {
    b.addSegment(px, yLow - 0.16, backZ, px, yTop + 0.04, backZ, 0.014, white, 6);
    b.addSegment(px, yLow, backZ, px, yLow, backZ + d, 0.013, white, 6);
    b.addSegment(px, yTop, backZ, px, yTop, backZ + d, 0.013, white, 6);
    b.addSegment(px, yLow, backZ + d, px, yTop, backZ + d, 0.012, white, 6);
    // Diagonal wall support brace
    b.addSegment(px, yLow - 0.14, backZ, px, yLow, backZ + d * 0.72, 0.009, railDark, 5);
  });

  // Wire bars forming lower & upper shelves
  for (let zi = 0; zi <= 4; zi++) {
    const z = backZ + 0.04 + (zi / 4) * (d - 0.04);
    b.addSegment(minX, yLow, z, maxX, yLow, z, 0.006, white, 5);
    b.addSegment(minX, yTop, z, maxX, yTop, z, 0.006, white, 5);
  }
  // Front steel hanging hook bar underneath the lower shelf!
  b.addSegment(minX, yLow - 0.06, backZ + d - 0.02, maxX, yLow - 0.06, backZ + d - 0.02, 0.009, railDark, 6);

  // Stacked aluminum baking pans & yellow tray on top shelves (matching photo!)
  b.addBox(0.32, yTop + 0.08, backZ + 0.18, 0.34, 0.15, 0.34, '#94a3b8');
  b.addBox(0.32, yTop + 0.17, backZ + 0.18, 0.3, 0.08, 0.3, '#be123c');
  b.addBox(-0.62, yTop + 0.1, backZ + 0.18, 0.42, 0.19, 0.42, alu);
  b.addBox(-1.42, yTop + 0.1, backZ + 0.18, 0.38, 0.18, 0.38, '#1f2937');
  b.addBox(-1.42, yTop + 0.19, backZ + 0.18, 0.4, 0.024, 0.4, '#64748b');
  // Iconic bright yellow plastic tray on lower shelf!
  b.addBox(0.18, yLow + 0.04, backZ + 0.18, 0.72, 0.065, 0.28, yellow);
  b.addBox(0.18, yLow + 0.075, backZ + 0.18, 0.75, 0.018, 0.31, '#eab308');

  // === HANGING POTS, COLANDER, SKILLETS & STRIPED LID (along hooks bar!) ===
  const hangZ = backZ + d - 0.02;
  const hooks = [
    { x: 0.74, r: 0.15, col: '#1f2937', back: '#cbd5e1', kind: 'pan' },
    { x: 0.44, r: 0.16, col: alu, back: aluDark, kind: 'colander' },
    { x: 0.08, r: 0.18, col: blackPan, back: alu, kind: 'pan' },
    { x: -0.32, r: 0.19, col: blackPan, back: alu, kind: 'pan' },
    { x: -0.74, r: 0.15, col: aluDark, back: alu, kind: 'pan' },
    { x: -1.16, r: 0.17, col: blackPan, back: alu, kind: 'pan' },
    { x: -1.62, r: 0.18, col: '#7f1d1d', back: '#f8fafc', kind: 'lid' },
    { x: -2.02, r: 0.17, col: blackPan, back: alu, kind: 'pan' },
  ];

  hooks.forEach((h, i) => {
    const hookY = yLow - 0.06;
    const potY = yLow - 0.28 - (i % 2) * 0.05;
    // Steel S-hook
    b.addSegment(h.x, hookY, hangZ, h.x, potY + h.r * 0.85, hangZ, 0.006, railDark, 5);
    // Hanging pot body (disc/box facing forward showing shiny brushed bottom, matching photo!)
    b.addBox(h.x, potY, hangZ - 0.03, h.r * 1.9, h.r * 1.9, 0.09, h.col);
    b.addBox(h.x, potY, hangZ + 0.018, h.r * 1.55, h.r * 1.55, 0.018, h.back);
    // Black pot handle sticking downward/upward
    b.addBox(h.x, potY + h.r + 0.06, hangZ - 0.01, 0.038, 0.12, 0.032, '#0f172a');
    if (h.kind === 'lid') {
      // Striped red & white plate/lid accent!
      b.addBox(h.x, potY, hangZ + 0.03, h.r * 1.1, h.r * 1.1, 0.014, '#991b1b');
      b.addBox(h.x, potY, hangZ + 0.038, h.r * 0.55, h.r * 0.55, 0.014, '#f8fafc');
    }
    if (h.kind === 'colander') {
      // Shiny side handles on stainless colander
      b.addBox(h.x - h.r - 0.02, potY, hangZ, 0.026, 0.09, 0.026, '#e2e8f0');
      b.addBox(h.x + h.r + 0.02, potY, hangZ, 0.026, 0.09, 0.026, '#e2e8f0');
    }
  });
}

function addChromeRackStaticPreview(b: SinkGeomBuilder): void {
  const chrome = '#cbd5e1';
  const rw = 0.88;
  const rd = 0.36;
  const rh = 0.32;
  const hx = rw * 0.5;
  const hz = rd * 0.5;
  [RACK_CX - hx, RACK_CX + hx].forEach((sx) => {
    b.addSegment(sx, TOP_Y, RACK_CZ - hz, sx, TOP_Y + rh, RACK_CZ - hz, 0.008, chrome, 6);
    b.addSegment(sx, TOP_Y, RACK_CZ + hz, sx, TOP_Y + rh, RACK_CZ + hz, 0.008, chrome, 6);
    b.addSegment(sx, TOP_Y + rh, RACK_CZ - hz, sx, TOP_Y + rh, RACK_CZ + hz, 0.008, chrome, 6);
  });
  for (let i = -5; i <= 5; i++) {
    const x = RACK_CX + (i / 5.5) * hx;
    b.addSegment(x, TOP_Y + 0.03, RACK_CZ - hz, x, TOP_Y + 0.03, RACK_CZ + hz, 0.003, chrome, 4);
    b.addSegment(x, TOP_Y + 0.17, RACK_CZ - hz, x, TOP_Y + 0.17, RACK_CZ + hz, 0.003, chrome, 4);
  }
}

export function buildKitchenSinkTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new SinkGeomBuilder();
  addCabinetCarcass(b);
  addTiledBacksplash(b);
  addLeftCounterDecorAndShelves(b);
  addUpperWhiteHangingPotRack(b);
  addChromeRackStaticPreview(b);
  // Closed cabinet doors preview
  [-1.65, -0.15, 0.84, 1.84].forEach((cx) => {
    b.addBox(cx, 0.46, CAB_D * 0.5 + 0.01, 0.86, 0.72, 0.025, '#4e2e1d');
  });
  return b.toMesh('tpl_kitchen_sink_5', scene, material);
}

export function buildKitchenSinkCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new SinkGeomBuilder();
  addCabinetCarcass(b);
  addTiledBacksplash(b);
  addLeftCounterDecorAndShelves(b);
  addUpperWhiteHangingPotRack(b);
  return b.toMesh('carcass_kitchen_sink_5', scene, material);
}

function tagPickable(
  mesh: Mesh,
  uid: string,
  partKey: string,
  partLabel: string
): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = { furnitureUid: uid, furnitureId: KITCHEN_SINK_5_ID, partKey, partLabel };
}

function createWoodDoorTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`ks_wd_${uid}`, { width: 256, height: 256 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#472818';
  ctx.fillRect(0, 0, 256, 256);

  // Dark walnut frame border
  ctx.strokeStyle = '#331c10';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, 232, 232);

  // Horizontal wooden louver slats (signature look from photo!)
  for (let y = 30; y < 226; y += 16) {
    ctx.fillStyle = '#5c3420';
    ctx.fillRect(28, y, 200, 10);
    ctx.fillStyle = '#24130a';
    ctx.fillRect(28, y + 10, 200, 5);
  }
  tex.update();
  return tex;
}

interface DishSpec {
  id: number;
  label: string;
  cleanPos: Vector3;
  cleanRot: Vector3;
  dirtyPos: Vector3;
  dirtyRot: Vector3;
  buildMesh: (parent: TransformNode, scene: Scene, uid: string, disposables: { dispose: () => void }[]) => Mesh;
}

export function attachKitchenSinkParts(
  parent: Mesh,
  scene: Scene,
  _baseMaterial: StandardMaterial,
  uid: string
): KitchenSinkHandle {
  const disposables: { dispose: () => void }[] = [];

  const chromeMat = new StandardMaterial(`ks_chr_${uid}`, scene);
  chromeMat.diffuseColor = new Color3(0.82, 0.86, 0.9);
  chromeMat.specularColor = new Color3(1, 1, 1);
  chromeMat.specularPower = 96;
  disposables.push(chromeMat);

  const whitePlateMat = new StandardMaterial(`ks_wpl_${uid}`, scene);
  whitePlateMat.diffuseColor = new Color3(0.95, 0.95, 0.93);
  whitePlateMat.specularColor = new Color3(0.75, 0.75, 0.75);
  whitePlateMat.specularPower = 60;
  disposables.push(whitePlateMat);

  const creamPlateMat = new StandardMaterial(`ks_cpl_${uid}`, scene);
  creamPlateMat.diffuseColor = new Color3(0.93, 0.9, 0.82);
  creamPlateMat.specularColor = new Color3(0.65, 0.65, 0.6);
  disposables.push(creamPlateMat);

  const yellowBowlMat = new StandardMaterial(`ks_yb_${uid}`, scene);
  yellowBowlMat.diffuseColor = new Color3(0.95, 0.78, 0.14);
  yellowBowlMat.specularColor = new Color3(0.6, 0.52, 0.25);
  disposables.push(yellowBowlMat);

  const blackPanMat = new StandardMaterial(`ks_bp_${uid}`, scene);
  blackPanMat.diffuseColor = new Color3(0.14, 0.15, 0.18);
  blackPanMat.specularColor = new Color3(0.5, 0.52, 0.55);
  disposables.push(blackPanMat);

  const glassMat = new StandardMaterial(`ks_gls_${uid}`, scene);
  glassMat.diffuseColor = new Color3(0.82, 0.92, 0.98);
  glassMat.specularColor = new Color3(1, 1, 1);
  glassMat.alpha = 0.45;
  disposables.push(glassMat);

  const blueBowlMat = new StandardMaterial(`ks_bb_${uid}`, scene);
  blueBowlMat.diffuseColor = new Color3(0.24, 0.46, 0.74);
  blueBowlMat.specularColor = new Color3(0.5, 0.6, 0.75);
  disposables.push(blueBowlMat);

  const dirtMat = new StandardMaterial(`ks_drt_${uid}`, scene);
  dirtMat.diffuseColor = new Color3(0.56, 0.26, 0.1);
  dirtMat.specularColor = new Color3(0.2, 0.15, 0.1);
  dirtMat.alpha = 0.92;
  disposables.push(dirtMat);

  // === 1. ARTICULATED DARK WOOD SLATTED CABINET DOORS (4 hinged doors!) ===
  const doorTex = createWoodDoorTexture(scene, uid);
  disposables.push(doorTex);
  const doorMat = new StandardMaterial(`ks_dmat_${uid}`, scene);
  doorMat.diffuseTexture = doorTex;
  doorMat.specularColor = new Color3(0.25, 0.18, 0.12);
  disposables.push(doorMat);

  const doorSpecs = [
    { key: 'door_0', x: 1.85, w: 1.1, hingeSide: 1 },
    { key: 'door_1', x: 0.83, w: 0.76, hingeSide: 1 },
    { key: 'door_2', x: -0.18, w: 1.14, hingeSide: -1 },
    { key: 'door_3', x: -1.62, w: 1.56, hingeSide: -1 },
  ];
  const doors = doorSpecs.map((ds) => {
    const pivot = new TransformNode(`ks_dp_${ds.key}_${uid}`, scene);
    pivot.parent = parent;
    pivot.position.set(ds.x + ds.hingeSide * (ds.w * 0.5), 0.46, CAB_D * 0.5 - 0.005);
    disposables.push(pivot);

    const panel = MeshBuilder.CreateBox(
      `ks_dpan_${ds.key}_${uid}`,
      { width: ds.w - 0.03, height: 0.72, depth: 0.026 },
      scene
    );
    panel.parent = pivot;
    panel.position.set(-ds.hingeSide * (ds.w * 0.5), 0, 0.01);
    panel.material = doorMat;
    tagPickable(panel, uid, ds.key, 'Porta do Armário');
    disposables.push(panel);

    const knob = MeshBuilder.CreateSphere(
      `ks_dkn_${ds.key}_${uid}`,
      { diameter: 0.04, segments: 10 },
      scene
    );
    knob.parent = pivot;
    knob.position.set(-ds.hingeSide * (ds.w - 0.12), 0.08, 0.038);
    knob.material = chromeMat;
    tagPickable(knob, uid, ds.key, 'Puxador da Porta');
    disposables.push(knob);

    return { key: ds.key, pivot, hingeSide: ds.hingeSide, open: false, prog: 0 };
  });

  // === 2. WALL-MOUNTED CHROME GOOSENECK FAUCET + RUNNING WATER & FOAM ===
  const faucetBaseZ = -CAB_D * 0.5 + 0.02;
  const faucetBaseY = TOP_Y + 0.36;

  const escutcheon = MeshBuilder.CreateCylinder(
    `ks_fesc_${uid}`,
    { diameter: 0.08, height: 0.028, tessellation: 14 },
    scene
  );
  escutcheon.parent = parent;
  escutcheon.position.set(SINK_CX, faucetBaseY, faucetBaseZ + 0.014);
  escutcheon.rotation.x = Math.PI * 0.5;
  escutcheon.material = chromeMat;
  tagPickable(escutcheon, uid, 'faucet', 'Torneira da Pia');
  disposables.push(escutcheon);

  // Sculpted curved gooseneck spout reaching cleanly out over the deeper sink basin
  const spoutPath: Vector3[] = [
    new Vector3(SINK_CX, faucetBaseY, faucetBaseZ + 0.02),
    new Vector3(SINK_CX, faucetBaseY + 0.09, faucetBaseZ + 0.12),
    new Vector3(SINK_CX, faucetBaseY + 0.19, faucetBaseZ + 0.24),
    new Vector3(SINK_CX, faucetBaseY + 0.17, faucetBaseZ + 0.37),
    new Vector3(SINK_CX, faucetBaseY + 0.04, faucetBaseZ + 0.4),
  ];
  const spout = MeshBuilder.CreateTube(
    `ks_spout_${uid}`,
    { path: spoutPath, radius: 0.016, tessellation: 12 },
    scene
  );
  spout.parent = parent;
  spout.material = chromeMat;
  tagPickable(spout, uid, 'faucet', 'Torneira (Ligar/Desligar Água)');
  disposables.push(spout);

  // Turnable chrome valve handle on right side of faucet
  const handlePivot = new TransformNode(`ks_fhnd_p_${uid}`, scene);
  handlePivot.parent = parent;
  handlePivot.position.set(SINK_CX - 0.06, faucetBaseY + 0.02, faucetBaseZ + 0.045);
  disposables.push(handlePivot);

  const handleBar = MeshBuilder.CreateBox(
    `ks_fhnd_${uid}`,
    { width: 0.085, height: 0.018, depth: 0.018 },
    scene
  );
  handleBar.parent = handlePivot;
  handleBar.position.set(-0.02, 0, 0);
  handleBar.material = chromeMat;
  tagPickable(handleBar, uid, 'faucet', 'Registro da Torneira');
  disposables.push(handleBar);

  // Invisible generous faucet click target
  const faucetHit = MeshBuilder.CreateBox(
    `ks_fhit_${uid}`,
    { width: 0.22, height: 0.28, depth: 0.3 },
    scene
  );
  faucetHit.parent = parent;
  faucetHit.position.set(SINK_CX, faucetBaseY + 0.09, faucetBaseZ + 0.14);
  faucetHit.visibility = 0;
  tagPickable(faucetHit, uid, 'faucet', 'Torneira (Ligar/Desligar Água)');
  disposables.push(faucetHit);

  // Animated water jet + rising sink water + foam bubbles
  const waterMat = new StandardMaterial(`ks_wat_${uid}`, scene);
  waterMat.diffuseColor = new Color3(0.45, 0.84, 1.0);
  waterMat.emissiveColor = new Color3(0.14, 0.34, 0.46);
  waterMat.specularColor = new Color3(1, 1, 1);
  waterMat.alpha = 0.68;
  disposables.push(waterMat);

  const waterJet = MeshBuilder.CreateCylinder(
    `ks_wjet_${uid}`,
    { diameterTop: 0.022, diameterBottom: 0.036, height: 0.58, tessellation: 12 },
    scene
  );
  waterJet.parent = parent;
  waterJet.position.set(SINK_CX, SINK_FLOOR_Y + 0.29, faucetBaseZ + 0.4);
  waterJet.material = waterMat;
  waterJet.isPickable = false;
  waterJet.setEnabled(false);
  disposables.push(waterJet);

  const basinWater = MeshBuilder.CreateBox(
    `ks_bwat_${uid}`,
    { width: SINK_W - 0.06, height: 0.015, depth: SINK_D - 0.06 },
    scene
  );
  basinWater.parent = parent;
  basinWater.position.set(SINK_CX, SINK_FLOOR_Y + 0.02, -0.02);
  basinWater.material = waterMat;
  basinWater.isPickable = false;
  basinWater.setEnabled(false);
  disposables.push(basinWater);

  const foamMat = new StandardMaterial(`ks_fm_${uid}`, scene);
  foamMat.diffuseColor = new Color3(0.95, 0.99, 1.0);
  foamMat.emissiveColor = new Color3(0.28, 0.34, 0.38);
  foamMat.alpha = 0.85;
  disposables.push(foamMat);

  const bubbles: { mesh: Mesh; baseX: number; baseZ: number; phase: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const bm = MeshBuilder.CreateSphere(
      `ks_bub_${uid}_${i}`,
      { diameter: 0.035 + (i % 3) * 0.018, segments: 8 },
      scene
    );
    bm.parent = parent;
    const bx = SINK_CX + ((i % 4) - 1.5) * 0.14;
    const bz = -0.02 + (Math.floor(i / 4) - 1) * 0.09;
    bm.position.set(bx, SINK_FLOOR_Y + 0.05, bz);
    bm.material = foamMat;
    bm.isPickable = false;
    bm.setEnabled(false);
    disposables.push(bm);
    bubbles.push({ mesh: bm, baseX: bx, baseZ: bz, phase: i * 0.8 });
  }

  // Lime-green dishcloth & yellow/green sponge on front-right edge of sink (matching photo!)
  const clothMat = new StandardMaterial(`ks_clth_${uid}`, scene);
  clothMat.diffuseColor = new Color3(0.68, 0.9, 0.42);
  disposables.push(clothMat);
  const cloth = MeshBuilder.CreateBox(
    `ks_cl_${uid}`,
    { width: 0.24, height: 0.028, depth: 0.15 },
    scene
  );
  cloth.parent = parent;
  cloth.position.set(SINK_CX - 0.36, TOP_Y + 0.014, 0.32);
  cloth.rotation.y = 0.18;
  cloth.material = clothMat;
  tagPickable(cloth, uid, 'sponge', 'Paninho & Esponja (Lavar Louça)');
  disposables.push(cloth);

  const spongeMat = new StandardMaterial(`ks_spg_${uid}`, scene);
  spongeMat.diffuseColor = new Color3(0.14, 0.56, 0.28);
  disposables.push(spongeMat);
  const sponge = MeshBuilder.CreateBox(
    `ks_sp_${uid}`,
    { width: 0.12, height: 0.044, depth: 0.085 },
    scene
  );
  sponge.parent = parent;
  sponge.position.set(SINK_CX - 0.34, TOP_Y + 0.038, 0.3);
  sponge.rotation.y = -0.25;
  sponge.material = spongeMat;
  tagPickable(sponge, uid, 'sponge', 'Esponja (Lavar e Organizar)');
  disposables.push(sponge);

  // === 3. CHROME WIRE DISH DRAINER RACK (escorredor — click to DIRTY dishes step-by-step!) ===
  const rb = new SinkGeomBuilder();
  const rw = 0.96;
  const rd = 0.5;
  const rh = 0.34;
  const rhx = rw * 0.5;
  const rhz = rd * 0.5;
  // Tubular chrome side arches
  [-rhx, rhx].forEach((sx) => {
    rb.addSegment(sx, 0, -rhz, sx, rh, -rhz, 0.009, '#cbd5e1', 6);
    rb.addSegment(sx, 0, rhz, sx, rh, rhz, 0.009, '#cbd5e1', 6);
    rb.addSegment(sx, rh, -rhz, sx, rh, rhz, 0.009, '#cbd5e1', 6);
  });
  // Horizontal rail shelves (top plate slot rack + lower cup deck)
  [0.035, 0.185].forEach((sy) => {
    rb.addSegment(-rhx, sy, -rhz, rhx, sy, -rhz, 0.006, '#e2e8f0', 5);
    rb.addSegment(-rhx, sy, rhz, rhx, sy, rhz, 0.006, '#e2e8f0', 5);
  });
  // Crisp wire plate dividers along upper rack
  for (let i = -6; i <= 6; i++) {
    const x = (i / 6.5) * rhx;
    rb.addSegment(x, 0.035, -rhz, x, 0.035, rhz, 0.0028, '#94a3b8', 4);
    rb.addSegment(x, 0.185, -rhz, x, 0.185, rhz, 0.0028, '#94a3b8', 4);
    if (i < 6) {
      rb.addSegment(x, 0.185, -rhz, x, 0.28, -rhz, 0.0024, '#94a3b8', 4);
      rb.addSegment(x, 0.185, rhz, x, 0.28, rhz, 0.0024, '#94a3b8', 4);
    }
  }
  const rackMesh = rb.toMesh(`ks_rack_${uid}`, scene, chromeMat);
  rackMesh.parent = parent;
  rackMesh.position.set(RACK_CX, TOP_Y, RACK_CZ);
  rackMesh.isPickable = false;
  disposables.push(rackMesh);

  // Invisible rack hitbox — clicking anywhere on the dish rack dirties 1 dish at a time into the sink!
  const rackHit = MeshBuilder.CreateBox(
    `ks_rhit_${uid}`,
    { width: rw + 0.06, height: rh + 0.06, depth: rd + 0.06 },
    scene
  );
  rackHit.parent = parent;
  rackHit.position.set(RACK_CX, TOP_Y + rh * 0.5, RACK_CZ);
  rackHit.visibility = 0;
  tagPickable(rackHit, uid, 'rack', 'Escorredor de Pratos (Clique p/ sujar na pia)');
  disposables.push(rackHit);

  // === 4. EIGHT PROGRESSIVE DISHES (Clean in Rack ↔ Dirty in Sink!) ===
  const dishSpecs: DishSpec[] = [
    {
      id: 0,
      label: 'Prato Branco Grande',
      cleanPos: new Vector3(RACK_CX + 0.3, TOP_Y + 0.28, RACK_CZ),
      cleanRot: new Vector3(0, 0, Math.PI * 0.44),
      dirtyPos: new Vector3(SINK_CX + 0.16, SINK_FLOOR_Y + 0.04, 0.02),
      dirtyRot: new Vector3(0.08, 0.4, 0.1),
      buildMesh: (p, sc, u, d) => {
        const m = MeshBuilder.CreateCylinder(`ks_d0_${u}`, { diameter: 0.25, height: 0.02, tessellation: 18 }, sc);
        m.parent = p;
        m.material = whitePlateMat;
        d.push(m);
        return m;
      },
    },
    {
      id: 1,
      label: 'Prato Creme Raso',
      cleanPos: new Vector3(RACK_CX + 0.18, TOP_Y + 0.28, RACK_CZ),
      cleanRot: new Vector3(0, 0, Math.PI * 0.44),
      dirtyPos: new Vector3(SINK_CX + 0.13, SINK_FLOOR_Y + 0.075, -0.04),
      dirtyRot: new Vector3(-0.14, -0.3, 0.18),
      buildMesh: (p, sc, u, d) => {
        const m = MeshBuilder.CreateCylinder(`ks_d1_${u}`, { diameter: 0.23, height: 0.018, tessellation: 18 }, sc);
        m.parent = p;
        m.material = creamPlateMat;
        d.push(m);
        return m;
      },
    },
    {
      id: 2,
      label: 'Tigela Amarela',
      cleanPos: new Vector3(RACK_CX + 0.04, TOP_Y + 0.25, RACK_CZ + 0.02),
      cleanRot: new Vector3(0.18, 0, 0),
      dirtyPos: new Vector3(SINK_CX - 0.14, SINK_FLOOR_Y + 0.065, 0.04),
      dirtyRot: new Vector3(0.06, 0.25, -0.1),
      buildMesh: (p, sc, u, d) => {
        const m = MeshBuilder.CreateCylinder(`ks_d2_${u}`, { diameterTop: 0.21, diameterBottom: 0.14, height: 0.085, tessellation: 16 }, sc);
        m.parent = p;
        m.material = yellowBowlMat;
        d.push(m);
        return m;
      },
    },
    {
      id: 3,
      label: 'Panela Preta',
      cleanPos: new Vector3(RACK_CX - 0.14, TOP_Y + 0.095, RACK_CZ),
      cleanRot: new Vector3(0, -0.25, 0),
      dirtyPos: new Vector3(SINK_CX + 0.56, TOP_Y + 0.06, 0.08),
      dirtyRot: new Vector3(0, 0.35, 0),
      buildMesh: (p, sc, u, d) => {
        const m = MeshBuilder.CreateCylinder(`ks_d3_${u}`, { diameter: 0.21, height: 0.1, tessellation: 16 }, sc);
        m.parent = p;
        m.material = blackPanMat;
        const h = MeshBuilder.CreateBox(`ks_d3h_${u}`, { width: 0.16, height: 0.024, depth: 0.032 }, sc);
        h.parent = m;
        h.position.set(0.17, 0.02, 0);
        h.material = blackPanMat;
        h.isPickable = false;
        d.push(m, h);
        return m;
      },
    },
    {
      id: 4,
      label: 'Prato Fundo Branco',
      cleanPos: new Vector3(RACK_CX + 0.06, TOP_Y + 0.28, RACK_CZ - 0.04),
      cleanRot: new Vector3(0, 0, Math.PI * 0.44),
      dirtyPos: new Vector3(SINK_CX + 0.58, TOP_Y + 0.13, -0.06),
      dirtyRot: new Vector3(0.08, 0.1, -0.05),
      buildMesh: (p, sc, u, d) => {
        const m = MeshBuilder.CreateCylinder(`ks_d4_${u}`, { diameterTop: 0.22, diameterBottom: 0.16, height: 0.04, tessellation: 16 }, sc);
        m.parent = p;
        m.material = whitePlateMat;
        d.push(m);
        return m;
      },
    },
    {
      id: 5,
      label: 'Tigela Azul',
      cleanPos: new Vector3(RACK_CX - 0.26, TOP_Y + 0.24, RACK_CZ + 0.03),
      cleanRot: new Vector3(0.1, 0, 0),
      dirtyPos: new Vector3(SINK_CX - 0.08, SINK_FLOOR_Y + 0.11, -0.08),
      dirtyRot: new Vector3(0.22, -0.4, 0.14),
      buildMesh: (p, sc, u, d) => {
        const m = MeshBuilder.CreateCylinder(`ks_d5_${u}`, { diameterTop: 0.17, diameterBottom: 0.11, height: 0.08, tessellation: 14 }, sc);
        m.parent = p;
        m.material = blueBowlMat;
        d.push(m);
        return m;
      },
    },
    {
      id: 6,
      label: 'Copo de Vidro',
      cleanPos: new Vector3(RACK_CX + 0.28, TOP_Y + 0.09, RACK_CZ + 0.08),
      cleanRot: new Vector3(0, 0, 0),
      dirtyPos: new Vector3(SINK_CX - 0.24, SINK_FLOOR_Y + 0.055, -0.05),
      dirtyRot: new Vector3(0.32, 0.2, -0.25),
      buildMesh: (p, sc, u, d) => {
        const m = MeshBuilder.CreateCylinder(`ks_d6_${u}`, { diameterTop: 0.088, diameterBottom: 0.072, height: 0.12, tessellation: 14 }, sc);
        m.parent = p;
        m.material = glassMat;
        d.push(m);
        return m;
      },
    },
    {
      id: 7,
      label: 'Tigela Branca',
      cleanPos: new Vector3(RACK_CX + 0.12, TOP_Y + 0.085, RACK_CZ + 0.06),
      cleanRot: new Vector3(0, 0, 0),
      dirtyPos: new Vector3(SINK_CX + 0.54, TOP_Y + 0.185, 0.02),
      dirtyRot: new Vector3(-0.15, 0.5, 0.12),
      buildMesh: (p, sc, u, d) => {
        const m = MeshBuilder.CreateCylinder(`ks_d7_${u}`, { diameterTop: 0.16, diameterBottom: 0.11, height: 0.065, tessellation: 14 }, sc);
        m.parent = p;
        m.material = whitePlateMat;
        d.push(m);
        return m;
      },
    },
  ];

  // Build animated dish nodes with dirty sauce blotch overlay!
  const dishes = dishSpecs.map((spec) => {
    const node = new TransformNode(`ks_dn_${spec.id}_${uid}`, scene);
    node.parent = parent;
    disposables.push(node);

    const mesh = spec.buildMesh(node, scene, uid, disposables);
    tagPickable(mesh, uid, 'dirty_dish', spec.label);

    const stain = MeshBuilder.CreateDisc(
      `ks_st_${spec.id}_${uid}`,
      { radius: 0.055, tessellation: 10 },
      scene
    );
    stain.parent = node;
    stain.position.set(0, 0.019, 0);
    stain.rotation.x = Math.PI * 0.5;
    stain.material = dirtMat;
    stain.isPickable = false;
    disposables.push(stain);

    return {
      spec,
      node,
      mesh,
      stain,
      isDirty: false,
      prog: 0, // 0 = clean in rack, 1 = dirty in sink
    };
  });

  // Start with 3 dishes dirty in the sink (just like the photo!) and 5 clean organized in the rack!
  let dirtyCount = 3;
  for (let i = 0; i < MAX_DISHES; i++) {
    const d = dishes[i];
    d.isDirty = i < dirtyCount;
    d.prog = d.isDirty ? 1 : 0;
    const p = d.isDirty ? d.spec.dirtyPos : d.spec.cleanPos;
    const r = d.isDirty ? d.spec.dirtyRot : d.spec.cleanRot;
    d.node.position.copyFrom(p);
    d.node.rotation.copyFrom(r);
    d.stain.setEnabled(d.isDirty);
    d.mesh.metadata = {
      furnitureUid: uid,
      furnitureId: KITCHEN_SINK_5_ID,
      partKey: d.isDirty ? 'dirty_dish' : 'rack',
      partLabel: d.isDirty ? `${d.spec.label} (Sujo - Clique c/ torneira ligada)` : `${d.spec.label} (Limpo no escorredor)`,
    };
  }

  // Invisible click box over the sink basin so washing dishes is always effortless
  const sinkHit = MeshBuilder.CreateBox(
    `ks_shit_${uid}`,
    { width: SINK_W + 0.05, height: 0.24, depth: SINK_D + 0.05 },
    scene
  );
  sinkHit.parent = parent;
  sinkHit.position.set(SINK_CX, SINK_FLOOR_Y + 0.12, -0.02);
  sinkHit.visibility = 0;
  tagPickable(sinkHit, uid, 'dirty_dish', 'Louça na Pia (Ligar torneira p/ lavar)');
  disposables.push(sinkHit);

  // State
  let faucetOn = false;
  let faucetProg = 0;
  let waterLevel = 0;
  let bubbleBurst = 0;
  let time = 0;

  const syncDishMeta = (d: (typeof dishes)[number]) => {
    d.mesh.metadata = {
      furnitureUid: uid,
      furnitureId: KITCHEN_SINK_5_ID,
      partKey: d.isDirty ? 'dirty_dish' : 'rack',
      partLabel: d.isDirty
        ? `${d.spec.label} (Sujo — ligue a torneira e clique p/ lavar)`
        : `${d.spec.label} (Limpo — clique no escorredor p/ sujar)`,
    };
  };

  return {
    update: (dt: number) => {
      const cdt = Math.min(0.05, Math.max(0, dt));
      time += cdt;

      // Animate hinged dark wood cabinet doors
      for (const door of doors) {
        const tgt = door.open ? 1 : 0;
        if (Math.abs(door.prog - tgt) > 0.002) {
          door.prog += (tgt - door.prog) * Math.min(1, cdt * 8.5);
          door.pivot.rotation.y = door.hingeSide * door.prog * 1.45;
        }
      }

      // Faucet handle turn + running water jet + rising sink water
      const fTgt = faucetOn ? 1 : 0;
      if (Math.abs(faucetProg - fTgt) > 0.002) {
        faucetProg += (fTgt - faucetProg) * Math.min(1, cdt * 10);
        handlePivot.rotation.z = faucetProg * 1.35;
      }

      if (faucetOn) {
        waterJet.setEnabled(true);
        const pulse = 0.9 + Math.sin(time * 28) * 0.12;
        waterJet.scaling.set(pulse, 1, pulse);
        waterLevel = Math.min(1, waterLevel + cdt * 0.45);
      } else {
        waterJet.setEnabled(false);
        waterLevel = Math.max(0, waterLevel - cdt * 0.35);
      }

      if (waterLevel > 0.02) {
        basinWater.setEnabled(true);
        basinWater.position.y = SINK_FLOOR_Y + 0.02 + waterLevel * 0.07;
      } else {
        basinWater.setEnabled(false);
      }

      // Soap foam bubbles (active when faucet runs OR right after washing burst!)
      if (bubbleBurst > 0) bubbleBurst = Math.max(0, bubbleBurst - cdt * 0.7);
      const showBubbles = faucetOn || bubbleBurst > 0.05;
      for (const b of bubbles) {
        b.mesh.setEnabled(showBubbles);
        if (showBubbles) {
          const boost = bubbleBurst > 0 ? 1 + bubbleBurst * 0.75 : 1;
          b.mesh.scaling.setAll(boost * (0.85 + Math.sin(time * 6 + b.phase) * 0.2));
          b.mesh.position.set(
            b.baseX + Math.sin(time * 3 + b.phase) * 0.025,
            SINK_FLOOR_Y + 0.04 + waterLevel * 0.07 + Math.abs(Math.sin(time * 4 + b.phase)) * (0.04 + bubbleBurst * 0.12),
            b.baseZ + Math.cos(time * 2.7 + b.phase) * 0.02
          );
        }
      }

      // Smoothly animate every dish flying between clean rack ↔ dirty sink!
      for (const d of dishes) {
        const tgt = d.isDirty ? 1 : 0;
        if (Math.abs(d.prog - tgt) > 0.002) {
          d.prog += (tgt - d.prog) * Math.min(1, cdt * 6.5);
          const p = d.prog;
          const arcY = Math.sin(p * Math.PI) * 0.28;
          d.node.position.set(
            d.spec.cleanPos.x + (d.spec.dirtyPos.x - d.spec.cleanPos.x) * p,
            d.spec.cleanPos.y + (d.spec.dirtyPos.y - d.spec.cleanPos.y) * p + arcY,
            d.spec.cleanPos.z + (d.spec.dirtyPos.z - d.spec.cleanPos.z) * p
          );
          d.node.rotation.set(
            d.spec.cleanRot.x + (d.spec.dirtyRot.x - d.spec.cleanRot.x) * p,
            d.spec.cleanRot.y + (d.spec.dirtyRot.y - d.spec.cleanRot.y) * p,
            d.spec.cleanRot.z + (d.spec.dirtyRot.z - d.spec.cleanRot.z) * p
          );
        }
        d.stain.setEnabled(d.isDirty && d.prog > 0.45);
      }
    },

    interact: (partKey?: string) => {
      // Cabinet doors toggle
      if (partKey && partKey.startsWith('door_')) {
        const door = doors.find((d) => d.key === partKey);
        if (door) {
          door.open = !door.open;
          return {
            msg: door.open ? 'Porta do armário aberta' : 'Porta do armário fechada',
            sound: 'door',
            flag: door.open,
          };
        }
      }

      // Turn wall-mounted chrome faucet ON / OFF
      if (partKey === 'faucet') {
        faucetOn = !faucetOn;
        return {
          msg: faucetOn
            ? 'Torneira LIGADA! Agora clique nos pratos sujos da pia para lavar!'
            : 'Torneira desligada',
          sound: 'faucet',
          flag: faucetOn,
        };
      }

      // Click the chrome dish drainer rack (escorredor) -> dirties 1 dish at a time into the sink!
      if (partKey === 'rack') {
        const nextClean = dishes.find((d) => !d.isDirty);
        if (!nextClean) {
          return {
            msg: `Todos os ${MAX_DISHES} pratos já estão sujos na pia! Ligue a torneira e clique neles para lavar.`,
            sound: 'clatter',
          };
        }
        nextClean.isDirty = true;
        dirtyCount++;
        syncDishMeta(nextClean);
        const remaining = MAX_DISHES - dirtyCount;
        return {
          msg:
            remaining > 0
              ? `Louça suja na pia (${dirtyCount}/${MAX_DISHES}): ${nextClean.spec.label}. Faltam ${remaining} no escorredor!`
              : `Todos os ${MAX_DISHES} pratos estão na pia sujos! Ligue a torneira para lavar tudo!`,
          sound: 'clatter',
        };
      }

      // Click dirty dishes in the sink OR the sponge/cloth to wash & organize everything!
      if (partKey === 'dirty_dish' || partKey === 'sponge') {
        if (dirtyCount === 0) {
          return {
            msg: 'A pia já está limpinha e organizada! Clique no escorredor para sujar mais pratos.',
            sound: 'click',
          };
        }
        if (!faucetOn) {
          return {
            msg: 'Ligue a torneira primeiro para lavar os pratos!',
            sound: 'click',
          };
        }
        const washed = dirtyCount;
        dirtyCount = 0;
        bubbleBurst = 1.6;
        for (const d of dishes) {
          d.isDirty = false;
          syncDishMeta(d);
        }
        return {
          msg: `Plim! ${washed} pratos lavados e organizados no escorredor!`,
          sound: 'wash',
        };
      }

      return {
        msg: 'Clique na torneira para ligar, na pia/pratos para lavar, ou no escorredor para sujar aos poucos!',
        sound: 'click',
      };
    },

    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function renderKitchenSinkPreviewDataUrl(): string {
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

  // Subtle tile backsplash
  ctx.fillStyle = '#d6d1c7';
  ctx.fillRect(14, 42, 132, 26);

  // Dark walnut slatted cabinet base (5 blocks wide silhouette!)
  ctx.fillStyle = '#472818';
  ctx.fillRect(14, 68, 132, 34);
  ctx.strokeStyle = '#24130a';
  ctx.lineWidth = 1.5;
  [44, 72, 108].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 70);
    ctx.lineTo(x, 100);
    ctx.stroke();
  });

  // Stainless steel countertop + recessed sink
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(12, 65, 136, 5);
  ctx.fillStyle = '#475569';
  ctx.fillRect(66, 65, 28, 4);

  // Wall faucet
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(80, 52);
  ctx.quadraticCurveTo(80, 44, 86, 54);
  ctx.stroke();

  // Red wash basin + red blender on left
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(22, 56, 16, 9);
  ctx.fillRect(42, 59, 9, 6);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(42, 51, 9, 8);

  // Right chrome wire dish rack w/ white clean plates
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(102, 50, 36, 15);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(107, 52, 4, 10);
  ctx.fillRect(114, 52, 4, 10);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(122, 55, 10, 7);

  // Overhead white wire hanging pot rack + hanging pots + yellow tray!
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 16, 86, 12);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(72, 24, 24, 5);
  [66, 82, 98, 114, 130].forEach((px, i) => {
    ctx.fillStyle = i % 2 === 0 ? '#1e293b' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(px, 36, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 58, 13);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('5 BLOCOS', 11, 14);

  return c.toDataURL('image/png');
}
