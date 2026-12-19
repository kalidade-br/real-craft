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

export const GRANITE_FRUTEIRA_ID = 'fruteira_granito_plastico';

export const GRANITE_FRUTEIRA_IDS = new Set<string>([GRANITE_FRUTEIRA_ID]);

export type FruteiraSoundKind = 'crinkle' | 'drawer' | 'bottle' | 'snap' | 'stone';

export interface GraniteFruteiraHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: FruteiraSoundKind;
    flag?: boolean;
  };
  dispose: () => void;
}

// Target world dimensions matching photo proportions (meters)
const GRANITE_W = 0.50;
const GRANITE_D = 0.40;
const GRANITE_H = 0.028;
const FRAME_W = 0.42;
const FRAME_D = 0.34;
const FRAME_TOP_Y = 0.77; // bottom of granite slab rests right here
const GRANITE_TOP_Y = FRAME_TOP_Y + GRANITE_H; // 0.798m

const BASKET_TOP_Y = 0.48;
const BASKET_LOW_Y = 0.19;
const BASKET_H = 0.115;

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
        shade: 1.05,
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

function addMetalFrame(b: GeomBuilder): void {
  const frameDark = '#1f242c';
  const frameEdge = '#343b46';
  const rubber = '#0f1217';
  const hx = FRAME_W * 0.5;
  const hz = FRAME_D * 0.5;

  // 4 slender dark graphite steel tubular legs
  for (const sx of [-hx, hx]) {
    for (const sz of [-hz, hz]) {
      b.addSegment(sx, 0.012, sz, sx, FRAME_TOP_Y, sz, 0.011, frameEdge, 8);
      b.addBox(sx, 0.008, sz, 0.026, 0.016, 0.026, rubber);
    }
  }

  // Top frame perimeter bars right underneath the granite slab
  b.addSegment(-hx, FRAME_TOP_Y - 0.01, hz, hx, FRAME_TOP_Y - 0.01, hz, 0.0095, frameDark, 6);
  b.addSegment(-hx, FRAME_TOP_Y - 0.01, -hz, hx, FRAME_TOP_Y - 0.01, -hz, 0.0095, frameDark, 6);
  b.addSegment(hx, FRAME_TOP_Y - 0.01, -hz, hx, FRAME_TOP_Y - 0.01, hz, 0.0095, frameDark, 6);
  b.addSegment(-hx, FRAME_TOP_Y - 0.01, -hz, -hx, FRAME_TOP_Y - 0.01, hz, 0.0095, frameDark, 6);

  // Slide rail brackets for upper & lower wire baskets
  for (const ry of [BASKET_TOP_Y, BASKET_LOW_Y]) {
    b.addSegment(-hx, ry, -hz, -hx, ry, hz, 0.007, frameEdge, 6);
    b.addSegment(hx, ry, -hz, hx, ry, hz, 0.007, frameEdge, 6);
    b.addSegment(-hx, ry, -hz, hx, ry, -hz, 0.0065, frameDark, 6);
  }
  // Bottom brace
  b.addSegment(-hx, 0.08, -hz, hx, 0.08, -hz, 0.007, frameDark, 6);
}

function addWireBasketStatic(b: GeomBuilder, baseY: number): void {
  const rail = '#2b323d';
  const wire = '#4b5563';
  const bw = FRAME_W - 0.036;
  const bd = FRAME_D - 0.032;
  const hx = bw * 0.5;
  const hz = bd * 0.5;
  const y0 = baseY + 0.006;
  const y1 = baseY + BASKET_H;

  // Top & bottom thick curved perimeter rims
  for (const ry of [y0, y1]) {
    b.addSegment(-hx, ry, hz, hx, ry, hz, 0.0056, rail, 6);
    b.addSegment(-hx, ry, -hz, hx, ry, -hz, 0.0056, rail, 6);
    b.addSegment(hx, ry, -hz, hx, ry, hz, 0.0056, rail, 6);
    b.addSegment(-hx, ry, -hz, -hx, ry, hz, 0.0056, rail, 6);
  }
  // Front pull lip handle bar slightly elevated
  b.addSegment(-0.085, y1 + 0.008, hz + 0.008, 0.085, y1 + 0.008, hz + 0.008, 0.0046, '#64748b', 6);
  // Corner verticals
  for (const sx of [-hx, hx]) {
    for (const sz of [-hz, hz]) {
      b.addSegment(sx, y0, sz, sx, y1, sz, 0.0044, rail, 5);
    }
  }
  // Fine vertical wires on front, back, left, right + bottom grid
  for (let i = -4; i <= 4; i++) {
    const tx = (i / 4.6) * hx;
    b.addSegment(tx, y0, hz, tx, y1, hz, 0.0021, wire, 4);
    b.addSegment(tx, y0, -hz, tx, y1, -hz, 0.0021, wire, 4);
    b.addSegment(tx, y0, -hz, tx, y0, hz, 0.0021, wire, 4);
  }
  for (let j = -3; j <= 3; j++) {
    const tz = (j / 3.6) * hz;
    b.addSegment(hx, y0, tz, hx, y1, tz, 0.0021, wire, 4);
    b.addSegment(-hx, y0, tz, -hx, y1, tz, 0.0021, wire, 4);
    b.addSegment(-hx, y0, tz, hx, y0, tz, 0.0021, wire, 4);
  }
}

// =========================================================================
// Procedural High-Resolution Textures (Granite, Crinkled Plastic, Labels)
// =========================================================================

function createSpeckledGraniteTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`fg_gran_${uid}`, { width: 512, height: 512 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Brazilian Cinza Andorinha granite base
  ctx.fillStyle = '#8b9094';
  ctx.fillRect(0, 0, 512, 512);

  let seed = 1337;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Large subtle quartz clouds
  for (let i = 0; i < 650; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 4 + rnd() * 14;
    const v = 115 + Math.floor(rnd() * 75);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.22)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crisp biotite black, charcoal, and bright quartz crystal speckles
  for (let i = 0; i < 9500; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const w = 1 + rnd() * 4.2;
    const h = 1 + rnd() * 3.8;
    const pick = rnd();
    if (pick < 0.34) ctx.fillStyle = `rgba(22,25,28,${0.65 + rnd() * 0.3})`;
    else if (pick < 0.6) ctx.fillStyle = `rgba(58,62,68,${0.55 + rnd() * 0.3})`;
    else if (pick < 0.85) ctx.fillStyle = `rgba(215,220,224,${0.55 + rnd() * 0.35})`;
    else ctx.fillStyle = `rgba(242,245,248,${0.48 + rnd() * 0.35})`;
    ctx.fillRect(x, y, w, h);
  }
  tex.update();
  return tex;
}

/**
 * Generates paired translucent crinkled polyethylene plastic textures:
 * - diffuseTex (RGBA with organic alpha: clearer flat windows + milky white crinkle creases + sharp highlight streaks)
 * - bumpTex (greyscale heightmap so Babylon's lighting bends along every fold realistically!)
 */
function createPlasticWrapTextures(
  scene: Scene,
  uid: string
): { diffuseTex: DynamicTexture; bumpTex: DynamicTexture } {
  const S = 512;
  const diffuseTex = new DynamicTexture(`fg_pld_${uid}`, { width: S, height: S }, scene, false);
  diffuseTex.hasAlpha = true;
  const dCtx = diffuseTex.getContext() as unknown as CanvasRenderingContext2D;

  const bumpTex = new DynamicTexture(`fg_plb_${uid}`, { width: S, height: S }, scene, false);
  const bCtx = bumpTex.getContext() as unknown as CanvasRenderingContext2D;

  // Base subtle translucent polyethylene film (clear enough to read the wire baskets behind!)
  dCtx.clearRect(0, 0, S, S);
  dCtx.fillStyle = 'rgba(226,232,238,0.19)';
  dCtx.fillRect(0, 0, S, S);

  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, S, S);

  let seed = 90210;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Soft cloudy polyethylene sheen patches (like overlapping plastic layers)
  for (let i = 0; i < 95; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const rx = 25 + rnd() * 85;
    const ry = 40 + rnd() * 140;
    const grad = dCtx.createRadialGradient(x, y, 2, x, y, Math.max(rx, ry));
    grad.addColorStop(0, `rgba(242,246,250,${0.08 + rnd() * 0.14})`);
    grad.addColorStop(1, 'rgba(220,228,236,0)');
    dCtx.fillStyle = grad;
    dCtx.beginPath();
    dCtx.ellipse(x, y, rx, ry, (rnd() - 0.5) * 0.6, 0, Math.PI * 2);
    dCtx.fill();
  }

  // Heavy top horizontal bunched creases tucked under the granite countertop (signature look from photo!)
  for (let i = 0; i < 42; i++) {
    const y = 4 + rnd() * 68;
    const x0 = rnd() * (S * 0.5);
    const len = 80 + rnd() * 290;
    const bend = (rnd() - 0.5) * 18;
    const bright = rnd() > 0.35;

    dCtx.strokeStyle = bright
      ? `rgba(255,255,255,${0.28 + rnd() * 0.38})`
      : `rgba(185,196,208,${0.18 + rnd() * 0.22})`;
    dCtx.lineWidth = 1.6 + rnd() * 4.5;
    dCtx.beginPath();
    dCtx.moveTo(x0, y);
    dCtx.quadraticCurveTo(x0 + len * 0.5, y + bend, x0 + len, y + (rnd() - 0.5) * 10);
    dCtx.stroke();

    bCtx.strokeStyle = bright ? 'rgb(225,225,225)' : 'rgb(52,52,52)';
    bCtx.lineWidth = 3 + rnd() * 6;
    bCtx.beginPath();
    bCtx.moveTo(x0, y);
    bCtx.quadraticCurveTo(x0 + len * 0.5, y + bend, x0 + len, y + (rnd() - 0.5) * 10);
    bCtx.stroke();
  }

  // Long sweeping vertical drape folds + glossy diagonal stretch creases
  for (let i = 0; i < 58; i++) {
    const x0 = rnd() * S;
    const y0 = rnd() * S * 0.35;
    const y1 = y0 + 180 + rnd() * 340;
    const drift = (rnd() - 0.5) * 95;
    const midX = x0 + drift * 0.45 + (rnd() - 0.5) * 35;
    const midY = (y0 + y1) * 0.5;
    const isHighlight = rnd() > 0.42;

    // Wide soft milky fold body
    dCtx.strokeStyle = isHighlight
      ? `rgba(244,248,252,${0.11 + rnd() * 0.16})`
      : `rgba(155,168,180,${0.08 + rnd() * 0.11})`;
    dCtx.lineWidth = 8 + rnd() * 18;
    dCtx.lineCap = 'round';
    dCtx.beginPath();
    dCtx.moveTo(x0, y0);
    dCtx.quadraticCurveTo(midX, midY, x0 + drift, y1);
    dCtx.stroke();

    // Sharp crisp white specular glint line right along the crest of the crease!
    if (isHighlight) {
      dCtx.strokeStyle = `rgba(255,255,255,${0.26 + rnd() * 0.34})`;
      dCtx.lineWidth = 1.0 + rnd() * 2.2;
      dCtx.beginPath();
      dCtx.moveTo(x0 + 2, y0);
      dCtx.quadraticCurveTo(midX + 2, midY, x0 + drift + 2, y1);
      dCtx.stroke();
    }

    bCtx.strokeStyle = isHighlight ? 'rgb(218,218,218)' : 'rgb(62,62,62)';
    bCtx.lineWidth = 6 + rnd() * 12;
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.quadraticCurveTo(midX, midY, x0 + drift, y1);
    bCtx.stroke();
  }

  // Fine crisp micro-crinkles scattered randomly across the sheet (authentic thin bag plastic!)
  for (let i = 0; i < 120; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const angle = (rnd() - 0.5) * Math.PI * 1.4;
    const len = 18 + rnd() * 58;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    dCtx.strokeStyle = `rgba(255,255,255,${0.12 + rnd() * 0.24})`;
    dCtx.lineWidth = 0.8 + rnd() * 1.5;
    dCtx.beginPath();
    dCtx.moveTo(x, y);
    dCtx.lineTo(x2, y2);
    dCtx.stroke();

    bCtx.strokeStyle = rnd() > 0.5 ? 'rgb(198,198,198)' : 'rgb(80,80,80)';
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();
  }

  // Slightly thicker frosted double-hem fold along the bottom floor edge
  const hemGrad = dCtx.createLinearGradient(0, S - 64, 0, S);
  hemGrad.addColorStop(0, 'rgba(235,240,245,0)');
  hemGrad.addColorStop(0.55, 'rgba(236,242,248,0.22)');
  hemGrad.addColorStop(1, 'rgba(250,252,255,0.42)');
  dCtx.fillStyle = hemGrad;
  dCtx.fillRect(0, S - 64, S, 64);

  // Subtle vertical seam lines near sides so it looks like a real oversized clear plastic cover
  [18, S - 18].forEach((sx) => {
    dCtx.strokeStyle = 'rgba(255,255,255,0.42)';
    dCtx.lineWidth = 4;
    dCtx.beginPath();
    dCtx.moveTo(sx, 0);
    dCtx.lineTo(sx, S);
    dCtx.stroke();
  });

  diffuseTex.update();
  bumpTex.update();
  return { diffuseTex, bumpTex };
}

/**
 * Builds a custom subdivided organic wavy plastic drape wrap enclosing the front, left, and right
 * sides of the fruteira (tucked cleanly under the granite slab, billowing gently over the baskets,
 * and ruffling softly where it touches the floor!).
 */
function buildCrinkledPlasticWrapMesh(
  name: string,
  scene: Scene,
  mat: StandardMaterial
): Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const yTop = FRAME_TOP_Y - 0.002;
  const yBot = 0.004;
  const rows = 18;
  const colsPerSide = 14;

  // Parametric path wrapping cleanly from Back-Left -> Front-Left -> Front-Right -> Back-Right
  const hw = FRAME_W * 0.5 + 0.018;
  const hd = FRAME_D * 0.5 + 0.018;

  const samplePerim = (t: number): { x: number; z: number; nx: number; nz: number } => {
    // 0..1: Left side (+X, from -hd to +hd)
    // 1..2: Front side (+Z, from +hx to -hx)
    // 2..3: Right side (-X, from +hd to -hd)
    if (t <= 1) {
      return { x: hw, z: -hd + t * hd * 2, nx: 1, nz: 0 };
    }
    if (t <= 2) {
      const f = t - 1;
      return { x: hw - f * hw * 2, z: hd, nx: 0, nz: 1 };
    }
    const f = t - 2;
    return { x: -hw, z: hd - f * hd * 2, nx: -1, nz: 0 };
  };

  const totalCols = colsPerSide * 3;
  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = top (under granite), 1 = bottom (floor)
    const y = yTop + (yBot - yTop) * v;

    // Natural loose plastic profile:
    // Tightly pinched right under the granite top, gently billowing outward around the baskets,
    // softly flaring & rippling where the excess plastic sheet pools near the floor!
    const topPinch = v < 0.09 ? -0.014 * (1 - v / 0.09) : 0;
    const midBillow = Math.sin(v * Math.PI) * 0.016;
    const bottomFlare = v > 0.72 ? Math.pow((v - 0.72) / 0.28, 1.5) * 0.048 : 0;

    for (let c = 0; c <= totalCols; c++) {
      const u = c / totalCols; // 0..1 around the 3 wrapped sides
      const perimT = u * 3;
      const p = samplePerim(perimT);

      // Smooth rounded corner pull so plastic softens sharply across the metal legs
      const distCorner = Math.min(
        Math.abs(perimT - 1),
        Math.abs(perimT - 2)
      );
      const cornerRound = distCorner < 0.14 ? -0.012 * (1 - distCorner / 0.14) : 0;

      // Multi-frequency organic vertical drape folds & crinkled waves
      const wave1 = Math.sin(u * Math.PI * 16 + v * 1.4) * (0.008 + bottomFlare * 0.35);
      const wave2 = Math.cos(u * Math.PI * 29 - v * 4.2) * (0.0045 + v * 0.004);
      const topCrinkle = v < 0.16 ? Math.sin(u * Math.PI * 44) * 0.0055 * (1 - v / 0.16) : 0;
      const floorRuffle = v > 0.8 ? Math.sin(u * Math.PI * 22 + 0.8) * 0.014 * ((v - 0.8) / 0.2) : 0;

      const offset = topPinch + midBillow + bottomFlare + cornerRound + wave1 + wave2 + topCrinkle + floorRuffle;
      const px = p.x + p.nx * offset;
      const pz = p.z + p.nz * offset;
      const py = y + (v > 0.88 ? Math.abs(Math.sin(u * Math.PI * 18)) * 0.008 : 0);

      positions.push(px, py, pz);
      uvs.push(u * 2.1, v);
    }
  }

  const stride = totalCols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < totalCols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = a + stride;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = positions;
  vd.uvs = uvs;
  vd.indices = indices;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  vd.normals = normals;
  vd.applyToMesh(mesh);
  mesh.material = mat;
  mesh.receiveShadows = false;
  return mesh;
}

function createCocaColaLabelTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`fg_coke_${uid}`, { width: 512, height: 180 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Classic red label band
  ctx.fillStyle = '#c8102e';
  ctx.fillRect(0, 0, 512, 180);

  // Subtle vertical sheen gradient for curved bottle feel
  const g = ctx.createLinearGradient(0, 0, 0, 180);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 180);

  // Centered white ribbon script "Coca-Cola" facing viewer
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic bold 66px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Coca-Cola', 256, 98);

  // Sub-label text matching photo ("SABOR ORIGINAL • MENOS AÇÚCAR")
  ctx.font = 'bold 17px sans-serif';
  ctx.fillStyle = '#fef2f2';
  ctx.fillText('SABOR ORIGINAL', 256, 128);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('MENOS AÇÚCAR', 256, 148);

  // Subtle white swirl stripe below script
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(85, 114);
  ctx.quadraticCurveTo(256, 98, 425, 116);
  ctx.stroke();

  tex.update();
  return tex;
}

function createOvomaltineLabelTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`fg_ovo_${uid}`, { width: 512, height: 220 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Deep chocolate-brown jar label with warm orange/amber glow
  const bg = ctx.createLinearGradient(0, 0, 0, 220);
  bg.addColorStop(0, '#43200f');
  bg.addColorStop(0.5, '#6b3114');
  bg.addColorStop(1, '#311509');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 220);

  // Warm orange-yellow banner diagonal
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.ellipse(256, 95, 170, 54, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.ellipse(256, 92, 152, 42, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Brand name
  ctx.fillStyle = '#451a03';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Ovomaltine', 256, 105);

  // Sub-banner "CREME CROCANTE"
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('CREME', 256, 162);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CROCANTE', 256, 189);

  // Tiny crunchy chocolate scatter dots
  ctx.fillStyle = '#291208';
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.arc(30 + ((i * 67) % 452), 18 + ((i * 43) % 180), 3 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  tex.update();
  return tex;
}

// =========================================================================
// Template & Carcass Builders
// =========================================================================

export function buildGraniteFruteiraTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  addMetalFrame(b);
  addWireBasketStatic(b, BASKET_TOP_Y);
  addWireBasketStatic(b, BASKET_LOW_Y);
  // Granite countertop slab silhouette for ghost preview / AABB bounds
  b.addBox(0, FRAME_TOP_Y + GRANITE_H * 0.5, 0, GRANITE_W, GRANITE_H, GRANITE_D, '#9ca3af');
  // Coca-Cola bottle silhouette (left = +X)
  b.addBox(0.145, GRANITE_TOP_Y + 0.16, -0.02, 0.092, 0.32, 0.092, '#dc2626');
  // Short orange-lid jar
  b.addBox(-0.025, GRANITE_TOP_Y + 0.032, 0.02, 0.072, 0.064, 0.072, '#ea580c');
  // Ovomaltine jar
  b.addBox(-0.14, GRANITE_TOP_Y + 0.06, -0.02, 0.082, 0.12, 0.082, '#78350f');
  return b.toMesh('tpl_granite_fruteira', scene, material);
}

export function buildGraniteFruteiraCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  // Static dark steel frame; speckled granite top, sliding wire baskets, crinkled realistic plastic, and jars are attached dynamically
  const b = new GeomBuilder();
  addMetalFrame(b);
  return b.toMesh('carcass_granite_fruteira', scene, material);
}

function tagPickable(
  mesh: Mesh,
  uid: string,
  partKey: string,
  partLabel: string
): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = { furnitureUid: uid, furnitureId: GRANITE_FRUTEIRA_ID, partKey, partLabel };
}

export function attachGraniteFruteiraParts(
  parent: Mesh,
  scene: Scene,
  baseMaterial: StandardMaterial,
  uid: string
): GraniteFruteiraHandle {
  const disposables: { dispose: () => void }[] = [];

  // === 1. SPECKLED BRAZILIAN GRANITE COUNTERTOP ===
  const graniteTex = createSpeckledGraniteTexture(scene, uid);
  disposables.push(graniteTex);
  const graniteMat = new StandardMaterial(`fg_gmat_${uid}`, scene);
  graniteMat.diffuseTexture = graniteTex;
  graniteMat.specularColor = new Color3(0.75, 0.78, 0.82);
  graniteMat.specularPower = 64;
  disposables.push(graniteMat);

  const graniteSlab = MeshBuilder.CreateBox(
    `fg_granite_${uid}`,
    { width: GRANITE_W, height: GRANITE_H, depth: GRANITE_D },
    scene
  );
  graniteSlab.parent = parent;
  graniteSlab.position.set(0, FRAME_TOP_Y + GRANITE_H * 0.5, 0);
  graniteSlab.material = graniteMat;
  tagPickable(graniteSlab, uid, 'granite', 'Tampo de Granito Cinza');
  disposables.push(graniteSlab);

  // === 2. TWO SLIDING DARK STEEL WIRE FRUIT BASKETS ===
  const buildBasketMesh = (baseY: number, key: string, label: string) => {
    const b = new GeomBuilder();
    addWireBasketStatic(b, 0);
    const basketMesh = b.toMesh(`fg_bsk_${key}_${uid}`, scene, baseMaterial);
    basketMesh.parent = parent;
    basketMesh.position.set(0, baseY, 0);
    basketMesh.isPickable = false;
    disposables.push(basketMesh);

    const hit = MeshBuilder.CreateBox(
      `fg_bskh_${key}_${uid}`,
      { width: FRAME_W - 0.04, height: BASKET_H + 0.01, depth: FRAME_D - 0.03 },
      scene
    );
    hit.parent = basketMesh;
    hit.position.set(0, BASKET_H * 0.5, 0);
    hit.visibility = 0;
    tagPickable(hit, uid, key, label);
    disposables.push(hit);
    return basketMesh;
  };
  const upperBasket = buildBasketMesh(BASKET_TOP_Y, 'basket_top', 'Cesto Aramado Superior');
  const lowerBasket = buildBasketMesh(BASKET_LOW_Y, 'basket_low', 'Cesto Aramado Inferior');

  // === 3. REALISTIC CRINKLED TRANSPARENT PLASTIC WRAP COVER ===
  const { diffuseTex: plDiff, bumpTex: plBump } = createPlasticWrapTextures(scene, uid);
  disposables.push(plDiff, plBump);

  const plasticMat = new StandardMaterial(`fg_plmat_${uid}`, scene);
  plasticMat.diffuseTexture = plDiff;
  plasticMat.useAlphaFromDiffuseTexture = true;
  plasticMat.bumpTexture = plBump;
  plasticMat.bumpTexture.level = 1.65;
  plasticMat.specularColor = new Color3(1.0, 1.0, 1.0);
  plasticMat.specularPower = 96;
  plasticMat.emissiveColor = new Color3(0.06, 0.07, 0.085);
  plasticMat.backFaceCulling = false;
  plasticMat.alpha = 0.94;
  plasticMat.needDepthPrePass = false;
  disposables.push(plasticMat);

  const plasticPivot = new TransformNode(`fg_plp_${uid}`, scene);
  plasticPivot.parent = parent;
  disposables.push(plasticPivot);

  const plasticWrap = buildCrinkledPlasticWrapMesh(`fg_wrap_${uid}`, scene, plasticMat);
  plasticWrap.parent = plasticPivot;
  tagPickable(plasticWrap, uid, 'plastic', 'Capa de Plástico Transparente');
  disposables.push(plasticWrap);

  // Inner subtle secondary polyethylene specular layer tucked right under granite lip for authentic depth
  const collarMat = new StandardMaterial(`fg_colmat_${uid}`, scene);
  collarMat.diffuseColor = new Color3(0.92, 0.95, 0.98);
  collarMat.specularColor = new Color3(1, 1, 1);
  collarMat.specularPower = 110;
  collarMat.alpha = 0.28;
  collarMat.backFaceCulling = false;
  disposables.push(collarMat);

  const topGather = MeshBuilder.CreateBox(
    `fg_gather_${uid}`,
    { width: FRAME_W + 0.03, height: 0.022, depth: FRAME_D + 0.03 },
    scene
  );
  topGather.parent = plasticPivot;
  topGather.position.set(0, FRAME_TOP_Y - 0.012, 0);
  topGather.material = collarMat;
  topGather.isPickable = false;
  disposables.push(topGather);

  // === 4. EMPTY REALISTIC 2L COCA-COLA PET BOTTLE (left side = +X) ===
  const petMat = new StandardMaterial(`fg_pet_${uid}`, scene);
  petMat.diffuseColor = new Color3(0.86, 0.91, 0.96);
  petMat.specularColor = new Color3(1.0, 1.0, 1.0);
  petMat.specularPower = 110;
  petMat.emissiveColor = new Color3(0.06, 0.07, 0.09);
  petMat.alpha = 0.34;
  petMat.backFaceCulling = false;
  disposables.push(petMat);

  const bottlePivot = new TransformNode(`fg_btl_p_${uid}`, scene);
  bottlePivot.parent = parent;
  bottlePivot.position.set(0.145, GRANITE_TOP_Y, -0.025);
  disposables.push(bottlePivot);

  const bottleProfile = [
    new Vector3(0.0, 0.0, 0),
    new Vector3(0.042, 0.0, 0),
    new Vector3(0.052, 0.018, 0),
    new Vector3(0.053, 0.075, 0),
    new Vector3(0.047, 0.115, 0), // contoured waist
    new Vector3(0.051, 0.145, 0),
    new Vector3(0.053, 0.215, 0),
    new Vector3(0.044, 0.258, 0), // shoulder curve
    new Vector3(0.024, 0.295, 0),
    new Vector3(0.0155, 0.312, 0), // neck
    new Vector3(0.0155, 0.33, 0),
    new Vector3(0.012, 0.33, 0),
  ];
  const petBottle = MeshBuilder.CreateLathe(
    `fg_coke_btl_${uid}`,
    { shape: bottleProfile, tessellation: 22, sideOrientation: Mesh.DOUBLESIDE },
    scene
  );
  petBottle.parent = bottlePivot;
  petBottle.material = petMat;
  tagPickable(petBottle, uid, 'coca', 'Garrafa Coca-Cola 2L');
  disposables.push(petBottle);

  // Subtle dark cola residue puddle right inside bottom dimples
  const residueMat = new StandardMaterial(`fg_res_${uid}`, scene);
  residueMat.diffuseColor = new Color3(0.16, 0.06, 0.04);
  residueMat.alpha = 0.48;
  disposables.push(residueMat);
  const residue = MeshBuilder.CreateCylinder(
    `fg_coke_res_${uid}`,
    { diameterTop: 0.094, diameterBottom: 0.086, height: 0.014, tessellation: 16 },
    scene
  );
  residue.parent = bottlePivot;
  residue.position.set(0, 0.008, 0);
  residue.material = residueMat;
  residue.isPickable = false;
  disposables.push(residue);

  // Wraparound red Coca-Cola label
  const cokeTex = createCocaColaLabelTexture(scene, uid);
  disposables.push(cokeTex);
  const cokeLabelMat = new StandardMaterial(`fg_clab_${uid}`, scene);
  cokeLabelMat.diffuseTexture = cokeTex;
  cokeLabelMat.specularColor = new Color3(0.75, 0.75, 0.78);
  cokeLabelMat.specularPower = 60;
  disposables.push(cokeLabelMat);

  const cokeLabel = MeshBuilder.CreateCylinder(
    `fg_coke_lbl_${uid}`,
    { diameterTop: 0.107, diameterBottom: 0.105, height: 0.072, tessellation: 22, cap: Mesh.NO_CAP },
    scene
  );
  cokeLabel.parent = bottlePivot;
  cokeLabel.position.set(0, 0.175, 0);
  cokeLabel.rotation.y = Math.PI * 0.5; // face "Coca-Cola" straight toward +Z viewer!
  cokeLabel.material = cokeLabelMat;
  tagPickable(cokeLabel, uid, 'coca', 'Garrafa Coca-Cola 2L');
  disposables.push(cokeLabel);

  // Iconic bright red bottle cap + neck ring
  const capRedMat = new StandardMaterial(`fg_capr_${uid}`, scene);
  capRedMat.diffuseColor = new Color3(0.78, 0.08, 0.14);
  capRedMat.specularColor = new Color3(0.65, 0.45, 0.45);
  disposables.push(capRedMat);

  const cap = MeshBuilder.CreateCylinder(
    `fg_coke_cap_${uid}`,
    { diameter: 0.034, height: 0.019, tessellation: 16 },
    scene
  );
  cap.parent = bottlePivot;
  cap.position.set(0, 0.334, 0);
  cap.material = capRedMat;
  tagPickable(cap, uid, 'coca', 'Tampa Coca-Cola');
  disposables.push(cap);

  // === 5. SHORT CLEAR/BROWN JAR WITH ORANGE LID (center-right) ===
  const chocoMat = new StandardMaterial(`fg_chc_${uid}`, scene);
  chocoMat.diffuseColor = new Color3(0.28, 0.14, 0.08);
  chocoMat.specularColor = new Color3(0.45, 0.36, 0.3);
  disposables.push(chocoMat);

  const orangeLidMat = new StandardMaterial(`fg_olid_${uid}`, scene);
  orangeLidMat.diffuseColor = new Color3(0.92, 0.36, 0.09);
  orangeLidMat.specularColor = new Color3(0.6, 0.48, 0.38);
  disposables.push(orangeLidMat);

  const smallJarPivot = new TransformNode(`fg_sj_p_${uid}`, scene);
  smallJarPivot.parent = parent;
  smallJarPivot.position.set(-0.025, GRANITE_TOP_Y, 0.015);
  disposables.push(smallJarPivot);

  const smallJarBody = MeshBuilder.CreateCylinder(
    `fg_sj_b_${uid}`,
    { diameter: 0.068, height: 0.044, tessellation: 16 },
    scene
  );
  smallJarBody.parent = smallJarPivot;
  smallJarBody.position.set(0, 0.022, 0);
  smallJarBody.material = chocoMat;
  tagPickable(smallJarBody, uid, 'small_jar', 'Potinho Tampa Laranja');
  disposables.push(smallJarBody);

  const smallJarLid = MeshBuilder.CreateCylinder(
    `fg_sj_l_${uid}`,
    { diameter: 0.072, height: 0.021, tessellation: 16 },
    scene
  );
  smallJarLid.parent = smallJarPivot;
  smallJarLid.position.set(0, 0.052, 0);
  smallJarLid.material = orangeLidMat;
  tagPickable(smallJarLid, uid, 'small_jar', 'Potinho Tampa Laranja');
  disposables.push(smallJarLid);

  // === 6. OVOMALTINE CREME CROCANTE JAR WITH ORANGE LID (right side = -X) ===
  const ovoTex = createOvomaltineLabelTexture(scene, uid);
  disposables.push(ovoTex);
  const ovoMat = new StandardMaterial(`fg_ovmat_${uid}`, scene);
  ovoMat.diffuseTexture = ovoTex;
  ovoMat.specularColor = new Color3(0.55, 0.48, 0.42);
  disposables.push(ovoMat);

  const ovoPivot = new TransformNode(`fg_ov_p_${uid}`, scene);
  ovoPivot.parent = parent;
  ovoPivot.position.set(-0.142, GRANITE_TOP_Y, -0.02);
  disposables.push(ovoPivot);

  const ovoJar = MeshBuilder.CreateCylinder(
    `fg_ov_b_${uid}`,
    { diameter: 0.08, height: 0.095, tessellation: 18 },
    scene
  );
  ovoJar.parent = ovoPivot;
  ovoJar.position.set(0, 0.0475, 0);
  ovoJar.rotation.y = Math.PI * 0.5;
  ovoJar.material = ovoMat;
  tagPickable(ovoJar, uid, 'ovomaltine', 'Ovomaltine Creme Crocante');
  disposables.push(ovoJar);

  const ovoLid = MeshBuilder.CreateCylinder(
    `fg_ov_l_${uid}`,
    { diameter: 0.082, height: 0.025, tessellation: 18 },
    scene
  );
  ovoLid.parent = ovoPivot;
  ovoLid.position.set(0, 0.106, 0);
  ovoLid.material = orangeLidMat;
  tagPickable(ovoLid, uid, 'ovomaltine', 'Ovomaltine Creme Crocante');
  disposables.push(ovoLid);

  // =========================================================================
  // INTERACTION & ANIMATION STATE
  // =========================================================================
  let plasticOn = true;
  let plasticLift = 0; // 0 = wrapped, 1 = lifted & hidden
  let plasticSway = 0;

  let topOpen = false;
  let topProg = 0;
  let lowOpen = false;
  let lowProg = 0;

  let bottleBounce = 0;
  let smallJarBounce = 0;
  let ovoBounce = 0;
  let time = 0;

  return {
    update: (dt: number) => {
      const cdt = Math.min(0.05, Math.max(0, dt));
      time += cdt;

      // Smooth plastic cover toggle + realistic thin film rustle sway
      const liftTarget = plasticOn ? 0 : 1;
      if (Math.abs(plasticLift - liftTarget) > 0.002) {
        plasticLift += (liftTarget - plasticLift) * Math.min(1, cdt * 7.5);
      }
      if (plasticSway > 0.001) {
        plasticSway = Math.max(0, plasticSway - cdt * 2.2);
      }
      const rustle = Math.sin(time * 22) * plasticSway * 0.018;
      plasticPivot.scaling.set(
        1 + Math.abs(rustle) * 0.6,
        1 - plasticLift * 0.65,
        1 + rustle
      );
      plasticPivot.position.y = plasticLift * 0.45;
      plasticWrap.setEnabled(plasticLift < 0.96);
      topGather.setEnabled(plasticLift < 0.96);
      plasticMat.alpha = Math.max(0, 0.94 * (1 - plasticLift));

      // Smooth sliding wire fruit baskets
      const tTop = topOpen ? 1 : 0;
      if (Math.abs(topProg - tTop) > 0.002) {
        topProg += (tTop - topProg) * Math.min(1, cdt * 8.5);
        upperBasket.position.z = topProg * 0.19;
      }
      const tLow = lowOpen ? 1 : 0;
      if (Math.abs(lowProg - tLow) > 0.002) {
        lowProg += (tLow - lowProg) * Math.min(1, cdt * 8.5);
        lowerBasket.position.z = lowProg * 0.19;
      }

      // Playful tabletop bottle & jar wobble/bounces
      if (bottleBounce > 0) {
        bottleBounce = Math.max(0, bottleBounce - cdt * 3.0);
        bottlePivot.position.y = GRANITE_TOP_Y + Math.sin(bottleBounce * Math.PI) * 0.032;
        bottlePivot.rotation.z = Math.sin(bottleBounce * Math.PI * 5) * 0.09 * bottleBounce;
      }
      if (smallJarBounce > 0) {
        smallJarBounce = Math.max(0, smallJarBounce - cdt * 3.4);
        smallJarPivot.position.y = GRANITE_TOP_Y + Math.sin(smallJarBounce * Math.PI) * 0.025;
      }
      if (ovoBounce > 0) {
        ovoBounce = Math.max(0, ovoBounce - cdt * 3.4);
        ovoPivot.position.y = GRANITE_TOP_Y + Math.sin(ovoBounce * Math.PI) * 0.028;
      }
    },

    interact: (partKey?: string) => {
      if (partKey === 'plastic') {
        plasticOn = !plasticOn;
        plasticSway = 1.0;
        return {
          msg: plasticOn
            ? 'Capa de plástico transparente colocada!'
            : 'Capa de plástico retirada! (Clique nos cestos)',
          sound: 'crinkle',
          flag: plasticOn,
        };
      }
      if (partKey === 'basket_top') {
        if (plasticOn) {
          plasticSway = 0.8;
          return {
            msg: 'Tire a capa plástica primeiro (clique no plástico)',
            sound: 'crinkle',
          };
        }
        topOpen = !topOpen;
        return {
          msg: topOpen ? 'Cesto superior aberto!' : 'Cesto superior fechado',
          sound: 'drawer',
          flag: topOpen,
        };
      }
      if (partKey === 'basket_low') {
        if (plasticOn) {
          plasticSway = 0.8;
          return {
            msg: 'Tire a capa plástica primeiro (clique no plástico)',
            sound: 'crinkle',
          };
        }
        lowOpen = !lowOpen;
        return {
          msg: lowOpen ? 'Cesto inferior aberto!' : 'Cesto inferior fechado',
          sound: 'drawer',
          flag: lowOpen,
        };
      }
      if (partKey === 'coca') {
        bottleBounce = 1;
        return {
          msg: 'Garrafa Coca-Cola 2L vazia!',
          sound: 'bottle',
        };
      }
      if (partKey === 'small_jar') {
        smallJarBounce = 1;
        return {
          msg: 'Potinho de creme tampa laranja!',
          sound: 'snap',
        };
      }
      if (partKey === 'ovomaltine') {
        ovoBounce = 1;
        return {
          msg: 'Ovomaltine Creme Crocante!',
          sound: 'snap',
        };
      }
      // Clicking granite countertop toggles the plastic cover smoothly
      plasticOn = !plasticOn;
      plasticSway = 1.0;
      return {
        msg: plasticOn
          ? 'Tampo de granito · Capa plástica colocada!'
          : 'Tampo de granito · Capa plástica retirada!',
        sound: 'crinkle',
        flag: plasticOn,
      };
    },

    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function renderGraniteFruteiraPreviewDataUrl(): string {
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
  ctx.fillRect(42, 104, 76, 5);

  // Metal frame + baskets
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(54, 48, 52, 56);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(58, 60, 44, 14);
  ctx.strokeRect(58, 82, 44, 14);

  // Translucent crinkled plastic wrap over the rack!
  const pl = ctx.createLinearGradient(48, 48, 112, 108);
  pl.addColorStop(0, 'rgba(241,245,249,0.45)');
  pl.addColorStop(0.5, 'rgba(203,213,225,0.2)');
  pl.addColorStop(1, 'rgba(255,255,255,0.42)');
  ctx.fillStyle = pl;
  ctx.beginPath();
  ctx.moveTo(50, 48);
  ctx.lineTo(110, 48);
  ctx.lineTo(114, 106);
  ctx.lineTo(46, 106);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(62, 50);
  ctx.lineTo(58, 102);
  ctx.moveTo(96, 50);
  ctx.lineTo(100, 102);
  ctx.stroke();

  // Speckled granite countertop
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(44, 42, 72, 7);
  ctx.fillStyle = '#374151';
  for (let i = 0; i < 32; i++) {
    ctx.fillRect(46 + ((i * 19) % 68), 43 + (i % 5), 2, 1.5);
  }

  // Coca-Cola 2L bottle (left)
  ctx.fillStyle = 'rgba(226,232,240,0.45)';
  ctx.beginPath();
  ctx.roundRect(54, 16, 14, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(54, 24, 14, 8);
  ctx.fillRect(58, 12, 6, 4);

  // Small jar + Ovomaltine jar (right)
  ctx.fillStyle = '#78350f';
  ctx.fillRect(79, 34, 10, 8);
  ctx.fillRect(93, 28, 12, 14);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(78, 31, 12, 3);
  ctx.fillRect(92, 25, 14, 3);

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 56, 13);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('REALISTA', 12, 14);

  return c.toDataURL('image/png');
}
