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

export const TV_RACK_CLUTTER_ID = 'rack_tv_bagunca_3b';
export const TV_RACK_CLUTTER_IDS = new Set<string>([TV_RACK_CLUTTER_ID]);

// Requested dimensions: 3 blocks wide, a bit taller than standard, almost 1 block deep!
export const RACK_W = 3.0;
export const RACK_H = 2.52;
export const RACK_D = 0.88;

const WHEEL_H = 0.06;
const BASE_H = 0.56; // white lower cabinet y = 0.06 .. 0.62
const GAP_H = 0.03; // shadow reveal gap y = 0.62 .. 0.65
const TOP_H = 0.08; // wood bench top y = 0.65 .. 0.73
const TOP_Y = WHEEL_H + BASE_H + GAP_H + TOP_H; // 0.73
const PANEL_D = 0.10; // vertical back wood panel thickness
const PANEL_Z = -RACK_D * 0.5 + PANEL_D * 0.5; // -0.39
const SHELF_INNER_Y = 2.02;

export type TvRackSoundKind = 'door' | 'crinkle' | 'fabric' | 'snap' | 'clatter' | 'click';

export interface TvRackHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: TvRackSoundKind;
    flag?: boolean;
  };
  dispose: () => void;
}

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
    mesh.refreshBoundingInfo();
    return mesh;
  }
}

function tagPickable(
  mesh: Mesh,
  uid: string,
  partKey?: string,
  partLabel?: string
): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = {
    furnitureUid: uid,
    furnitureId: TV_RACK_CLUTTER_ID,
    partKey,
    partLabel,
  };
}

/**
 * Horizontal interlocking rustic taupe/walnut wood plank texture for the tall TV panel & countertop.
 * Includes grain streaks, plank tone variation, horizontal seams, screw holes, and the dark round cable grommet!
 */
function createRusticWoodPanelTexture(
  scene: Scene,
  uid: string,
  includeCableHole: boolean
): DynamicTexture {
  const W = 768;
  const H = 512;
  const tex = new DynamicTexture(
    `trk_wd_${includeCableHole ? 'p' : 't'}_${uid}`,
    { width: W, height: H },
    scene,
    false
  );
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(includeCableHole ? 71029 : 88412);

  const rows = includeCableHole ? 6 : 3;
  const rowH = H / rows;
  const palette = [
    [118, 102, 84],
    [106, 92, 75],
    [126, 110, 91],
    [98, 84, 68],
    [112, 97, 79],
    [122, 106, 87],
  ];

  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    // Slight staggered vertical plank breaks like real laminated wood panel
    const splitX = r % 2 === 0 ? Math.floor(W * (0.34 + rnd() * 0.25)) : Math.floor(W * (0.58 + rnd() * 0.2));
    const segments: [number, number][] = includeCableHole
      ? [
          [0, splitX],
          [splitX, W],
        ]
      : [[0, W]];

    for (const [x0, x1] of segments) {
      const base = palette[Math.floor(rnd() * palette.length)];
      const shade = 0.92 + rnd() * 0.16;
      const br = Math.min(255, Math.round(base[0] * shade));
      const bg = Math.min(255, Math.round(base[1] * shade));
      const bb = Math.min(255, Math.round(base[2] * shade));
      ctx.fillStyle = `rgb(${br},${bg},${bb})`;
      ctx.fillRect(x0, y0, x1 - x0, rowH);

      // Organic horizontal grain fibers
      for (let i = 0; i < 48; i++) {
        const gy = y0 + rnd() * rowH;
        const dark = rnd() > 0.35;
        ctx.fillStyle = dark
          ? `rgba(42,32,22,${0.09 + rnd() * 0.18})`
          : `rgba(176,158,134,${0.06 + rnd() * 0.12})`;
        ctx.fillRect(x0, gy, x1 - x0, 1 + rnd() * 2.5);
      }

      // Subtle wavy wood knots
      if (rnd() > 0.35) {
        const kx = x0 + 40 + rnd() * Math.max(20, x1 - x0 - 80);
        const ky = y0 + rowH * (0.25 + rnd() * 0.5);
        ctx.fillStyle = 'rgba(46,35,24,0.34)';
        ctx.beginPath();
        ctx.ellipse(kx, ky, 14 + rnd() * 14, 3 + rnd() * 3, (rnd() - 0.5) * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vertical plank joint line
      if (x0 > 0) {
        ctx.fillStyle = 'rgba(32,24,16,0.45)';
        ctx.fillRect(x0 - 1, y0, 2, rowH);
      }
    }

    // Horizontal dark plank groove
    ctx.fillStyle = 'rgba(32,24,16,0.52)';
    ctx.fillRect(0, y0, W, 2.5);
    ctx.fillStyle = 'rgba(182,164,142,0.16)';
    ctx.fillRect(0, y0 + 2.5, W, 1.5);
  }

  // Note: panel front face has UV top-to-bottom matching Canvas Y=0 (top) to Y=H (bottom)
  if (includeCableHole) {
    // 4 tiny TV-mount screw holes in the middle
    const sx = W * 0.43;
    const sy = H * 0.48;
    ctx.fillStyle = '#231a12';
    [
      [sx - 44, sy - 24],
      [sx + 44, sy - 24],
      [sx - 44, sy + 32],
      [sx + 44, sy + 32],
    ].forEach(([hx, hy]) => {
      ctx.beginPath();
      ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Iconic round dark cable pass-through grommet hole above the black vase!
    const gx = W * 0.42;
    const gy = H * 0.72;
    ctx.fillStyle = '#181410';
    ctx.beginPath();
    ctx.arc(gx, gy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,12,0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  tex.update();
  return tex;
}

/** Crinkled translucent sky-blue "preco" grocery bag texture with bulging white contents */
function createBlueGroceryBagTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`trk_bbg_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, '#78b0f0');
  grad.addColorStop(0.5, '#5b92dc');
  grad.addColorStop(1, '#4476c2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // White bulging shapes peeking through semi-translucent blue polyethylene
  ctx.fillStyle = 'rgba(244,248,255,0.52)';
  ctx.beginPath();
  ctx.ellipse(90, 128, 42, 34, 0.2, 0, Math.PI * 2);
  ctx.ellipse(165, 146, 36, 40, -0.3, 0, Math.PI * 2);
  ctx.ellipse(135, 92, 30, 24, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Crinkle crease highlights & shadows
  for (let i = 0; i < 18; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(26,56,118,0.28)';
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo((i * 29) % S, 0);
    ctx.lineTo(((i * 53) % S) - 20, S);
    ctx.stroke();
  }

  // Printed red & white supermarket logo ("preco")
  ctx.save();
  ctx.translate(128, 134);
  ctx.rotate(-0.14);
  ctx.fillStyle = 'rgba(204,34,42,0.82)';
  ctx.fillRect(-52, -22, 104, 18);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('preco', 0, 16);
  ctx.restore();

  tex.update();
  return tex;
}

/** White shipping label sticker with tiny barcode lines for the black mailer parcel */
function createShippingLabelTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 128;
  const H = 96;
  const tex = new DynamicTexture(`trk_lbl_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Address text lines
  ctx.fillStyle = '#334155';
  ctx.fillRect(14, 16, 62, 5);
  ctx.fillRect(14, 26, 48, 4);
  ctx.fillRect(14, 35, 76, 4);

  // Barcode block
  ctx.fillStyle = '#0f172a';
  for (let x = 16; x < 108; x += 4) {
    const bw = x % 12 === 0 ? 3 : 1.5;
    ctx.fillRect(x, 52, bw, 28);
  }
  tex.update();
  return tex;
}

/** Cream-white Baby Dove lotion bottle label with warm yellow oval badge */
function createLotionLabelTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 128;
  const tex = new DynamicTexture(`trk_lot_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#f7f5ee';
  ctx.fillRect(0, 0, S, S);
  // Warm yellow bottom band
  ctx.fillStyle = '#e7c655';
  ctx.beginPath();
  ctx.ellipse(64, 92, 42, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Soft grey script line
  ctx.fillStyle = '#9ca3af';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('baby', 64, 44);
  ctx.fillStyle = '#b45309';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Dove', 64, 62);
  tex.update();
  return tex;
}

/** Round red-glitter rimmed cream box texture */
function createRedRibbonBoxTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 128;
  const tex = new DynamicTexture(`trk_rbx_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  // Cream pleated middle
  ctx.fillStyle = '#f5e8de';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(180,145,130,0.3)';
  for (let x = 0; x < S; x += 6) ctx.fillRect(x, 0, 2, S);
  // Glittery crimson top & bottom bands
  const drawGlitterBand = (y0: number, h: number) => {
    ctx.fillStyle = '#8e141c';
    ctx.fillRect(0, y0, S, h);
    const rnd = mulberry32(y0 + 19);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = rnd() > 0.5 ? '#dc2626' : '#f87171';
      ctx.fillRect(rnd() * S, y0 + rnd() * h, 2.5, 2.5);
    }
  };
  drawGlitterBand(0, 24);
  drawGlitterBand(S - 20, 20);
  tex.update();
  return tex;
}

/** Creates an organically crumpled/mounded blob mesh (great for plastic bags, mailer parcels & clothes!) */
function createCrumpledMound(
  name: string,
  scene: Scene,
  sx: number,
  sy: number,
  sz: number,
  seed: number,
  roughness: number,
  subdivisions = 12
): Mesh {
  const mesh = MeshBuilder.CreateSphere(
    name,
    { diameterX: sx, diameterY: sy, diameterZ: sz, segments: subdivisions },
    scene
  );
  const pos = mesh.getVerticesData('position');
  if (pos) {
    for (let i = 0; i < pos.length; i += 3) {
      let x = pos[i];
      let y = pos[i + 1];
      let z = pos[i + 2];
      // Flatten underside so items rest naturally on the wood countertop
      if (y < -sy * 0.18) y = -sy * 0.18 + (y + sy * 0.18) * 0.25;
      const n1 = Math.sin(x * 16 + seed) * Math.cos(z * 14 + seed * 1.7);
      const n2 = Math.sin(y * 20 - x * 11 + seed * 0.6);
      const disp = 1 + (n1 * 0.6 + n2 * 0.4) * roughness;
      pos[i] = x * disp;
      pos[i + 1] = y * (0.95 + Math.abs(n1) * roughness * 0.75);
      pos[i + 2] = z * disp;
    }
    mesh.updateVerticesData('position', pos);
    const normals: number[] = [];
    const idx = mesh.getIndices();
    if (idx) {
      VertexData.ComputeNormals(pos, idx, normals);
      mesh.updateVerticesData('normal', normals);
    }
  }
  mesh.refreshBoundingInfo();
  return mesh;
}

// =========================================================================
// TEMPLATE & CARCASS MESHES
// =========================================================================

export function buildTvRackTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Lower white cabinet base (3 blocks wide x almost 1 block deep!)
  b.addBox(0, WHEEL_H + BASE_H * 0.5, -0.02, RACK_W, BASE_H, RACK_D - 0.04, '#f1f5f9');
  // Thick rustic wood bench countertop
  b.addBox(0, TOP_Y - TOP_H * 0.5, 0, RACK_W, TOP_H, RACK_D, '#6e6253');
  // Tall horizontal-plank rustic wood TV back panel
  b.addBox(0, TOP_Y + (RACK_H - TOP_Y) * 0.5, PANEL_Z, RACK_W, RACK_H - TOP_Y, PANEL_D, '#6e6253');
  // Upper white floating box shelf
  b.addBox(0.18, 2.21, -0.20, 2.22, 0.42, 0.28, '#f8fafc');
  // Small silhouettes of clutter so ghost preview matches volume
  b.addBox(0.86, TOP_Y + 0.14, 0.10, 0.34, 0.26, 0.28, '#60a5fa'); // blue bag
  b.addBox(-0.06, TOP_Y + 0.08, 0.10, 0.58, 0.14, 0.38, '#1e293b'); // black parcel
  b.addBox(-0.82, TOP_Y + 0.10, 0.12, 0.62, 0.18, 0.38, '#166534'); // green/grey clothes
  return b.toMesh('tpl_rack_tv_bagunca_3b', scene, material);
}

export function buildTvRackCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Small structural spine hidden behind the wood panel so detailed custom meshes render cleanly
  b.addBox(0, 0.34, -0.25, RACK_W - 0.2, 0.5, 0.2, '#e2e8f0');
  return b.toMesh('carcass_rack_tv_bagunca_3b', scene, material);
}

// =========================================================================
// FULL DETAILED RACK + CLUTTER + INTERACTIONS
// =========================================================================

export function attachTvRackParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): TvRackHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Shared Materials & Textures ---
  const whiteMat = reg(new StandardMaterial(`trk_w_${uid}`, scene));
  whiteMat.diffuseColor = new Color3(0.95, 0.95, 0.94);
  whiteMat.specularColor = new Color3(0.32, 0.32, 0.34);
  whiteMat.specularPower = 38;

  const whiteInnerMat = reg(new StandardMaterial(`trk_wi_${uid}`, scene));
  whiteInnerMat.diffuseColor = new Color3(0.84, 0.85, 0.86);
  whiteInnerMat.specularColor = new Color3(0.15, 0.15, 0.15);

  const grooveMat = reg(new StandardMaterial(`trk_gr_${uid}`, scene));
  grooveMat.diffuseColor = new Color3(0.55, 0.56, 0.58);

  const darkGapMat = reg(new StandardMaterial(`trk_dg_${uid}`, scene));
  darkGapMat.diffuseColor = new Color3(0.24, 0.2, 0.16);

  const chromeMat = reg(new StandardMaterial(`trk_ch_${uid}`, scene));
  chromeMat.diffuseColor = new Color3(0.75, 0.78, 0.82);
  chromeMat.specularColor = new Color3(1, 1, 1);
  chromeMat.specularPower = 80;

  const rubberMat = reg(new StandardMaterial(`trk_rb_${uid}`, scene));
  rubberMat.diffuseColor = new Color3(0.1, 0.1, 0.12);

  const panelWoodTex = reg(createRusticWoodPanelTexture(scene, uid, true));
  const panelWoodMat = reg(new StandardMaterial(`trk_pwm_${uid}`, scene));
  panelWoodMat.diffuseTexture = panelWoodTex;
  panelWoodMat.specularColor = new Color3(0.24, 0.21, 0.18);
  panelWoodMat.specularPower = 26;

  const topWoodTex = reg(createRusticWoodPanelTexture(scene, uid, false));
  const topWoodMat = reg(new StandardMaterial(`trk_twm_${uid}`, scene));
  topWoodMat.diffuseTexture = topWoodTex;
  topWoodMat.specularColor = new Color3(0.32, 0.28, 0.22);
  topWoodMat.specularPower = 34;

  // =========================================================================
  // 1. CASTER WHEELS (6 realistic black wheels with chrome brackets)
  // =========================================================================
  [-1.34, 0, 1.34].forEach((wx, xi) => {
    [-0.32, 0.28].forEach((wz, zi) => {
      const wheel = reg(
        MeshBuilder.CreateCylinder(
          `trk_whl_${uid}_${xi}_${zi}`,
          { diameter: 0.056, height: 0.026, tessellation: 14 },
          scene
        )
      );
      wheel.parent = parent;
      wheel.position.set(wx, 0.028, wz);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.material = rubberMat;
      wheel.isPickable = false;

      const bracket = reg(
        MeshBuilder.CreateBox(
          `trk_brk_${uid}_${xi}_${zi}`,
          { width: 0.036, height: 0.034, depth: 0.044 },
          scene
        )
      );
      bracket.parent = parent;
      bracket.position.set(wx, 0.046, wz);
      bracket.material = chromeMat;
      bracket.isPickable = false;
    });
  });

  // =========================================================================
  // 2. LOWER WHITE CABINET (Left open niche w/ papers + Right slatted door!)
  // =========================================================================
  const cabD = RACK_D - 0.04; // 0.84
  const cabZ = -RACK_D * 0.5 + cabD * 0.5; // -0.02 (front at +0.40)

  const addBox = (
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: StandardMaterial,
    partKey?: string,
    partLabel?: string
  ): Mesh => {
    const m = reg(MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene));
    m.parent = parent;
    m.position.set(x, y, z);
    m.material = mat;
    if (partKey) tagPickable(m, uid, partKey, partLabel);
    else m.isPickable = false;
    return m;
  };

  // Bottom slab
  addBox(`trk_cb_bot_${uid}`, 0, WHEEL_H + 0.018, cabZ, RACK_W, 0.036, cabD, whiteMat, 'rack', 'Rack de TV');
  // Top structural slab right under the wood shadow gap
  addBox(`trk_cb_top_${uid}`, 0, WHEEL_H + BASE_H - 0.018, cabZ, RACK_W, 0.036, cabD, whiteMat, 'rack', 'Rack de TV');
  // Left & Right side walls
  addBox(`trk_cb_sl_${uid}`, RACK_W * 0.5 - 0.018, WHEEL_H + BASE_H * 0.5, cabZ, 0.036, BASE_H, cabD, whiteMat, 'rack', 'Rack de TV');
  addBox(`trk_cb_sr_${uid}`, -RACK_W * 0.5 + 0.018, WHEEL_H + BASE_H * 0.5, cabZ, 0.036, BASE_H, cabD, whiteMat, 'rack', 'Rack de TV');
  // Back panel of lower cabinet
  addBox(`trk_cb_bk_${uid}`, 0, WHEEL_H + BASE_H * 0.5, -RACK_D * 0.5 + 0.018, RACK_W - 0.04, BASE_H - 0.04, 0.028, whiteInnerMat);
  // Center divider between left open niche (+X) and right slatted cabinet (-X)
  addBox(`trk_cb_div_${uid}`, 0.04, WHEEL_H + BASE_H * 0.5 - 0.04, cabZ, 0.034, BASE_H - 0.12, cabD - 0.03, whiteInnerMat);
  // Slim horizontal shelf inside forming the narrow upper open slot (matches photo!)
  addBox(`trk_cb_mid_${uid}`, 0, WHEEL_H + BASE_H - 0.12, cabZ + 0.01, RACK_W - 0.06, 0.028, cabD - 0.02, whiteMat);

  // Dark shadow gap between white base and wood countertop
  addBox(`trk_gap_${uid}`, 0, WHEEL_H + BASE_H + GAP_H * 0.5, cabZ - 0.03, RACK_W - 0.12, GAP_H, cabD - 0.08, darkGapMat);

  // Stack of white/cream papers & folders sitting inside the open left niche (+X)!
  const papersPivot = reg(new TransformNode(`trk_pp_${uid}`, scene));
  papersPivot.parent = parent;
  papersPivot.position.set(0.76, WHEEL_H + 0.036, 0.06);
  const paperMat = reg(new StandardMaterial(`trk_ppm_${uid}`, scene));
  paperMat.diffuseColor = new Color3(0.92, 0.91, 0.87);
  for (let i = 0; i < 4; i++) {
    const sheet = reg(
      MeshBuilder.CreateBox(
        `trk_sh_${uid}_${i}`,
        { width: 0.46 - i * 0.01, height: 0.016, depth: 0.34 - i * 0.01 },
        scene
      )
    );
    sheet.parent = papersPivot;
    sheet.position.set(i * 0.014, 0.008 + i * 0.018, -i * 0.008);
    sheet.rotation.y = 0.28 + (i % 2) * 0.04;
    sheet.material = paperMat;
    tagPickable(sheet, uid, 'papers', 'Pilha de Papéis / Revistas');
  }

  // White crumpled plastic bag edge poking awkwardly out of the narrow slot beneath the wood shelf!
  const whiteBagMat = reg(new StandardMaterial(`trk_wbm_${uid}`, scene));
  whiteBagMat.diffuseColor = new Color3(0.95, 0.96, 0.97);
  whiteBagMat.specularColor = new Color3(0.75, 0.78, 0.82);
  whiteBagMat.specularPower = 60;
  whiteBagMat.alpha = 0.82;

  const slotBag = reg(createCrumpledMound(`trk_slbg_${uid}`, scene, 0.56, 0.08, 0.22, 11.4, 0.22, 10));
  slotBag.parent = parent;
  slotBag.position.set(0.18, WHEEL_H + BASE_H - 0.06, 0.34);
  slotBag.rotation.z = -0.06;
  slotBag.material = whiteBagMat;
  tagPickable(slotBag, uid, 'white_bag', 'Sacola Branca na Fresta');

  // Right-side white slatted interactive sliding drawer/door (4 horizontal slats + 3 crisp grooves!)
  const doorPivot = reg(new TransformNode(`trk_dp_${uid}`, scene));
  doorPivot.parent = parent;
  doorPivot.position.set(-0.71, WHEEL_H + 0.036 + (BASE_H - 0.16) * 0.5, cabZ + cabD * 0.5 - 0.012);

  const doorW = 1.46;
  const doorH = BASE_H - 0.16; // 0.40
  const slatH = doorH / 4 - 0.006;
  for (let i = 0; i < 4; i++) {
    const sy = -doorH * 0.5 + (i + 0.5) * (doorH / 4);
    const slat = reg(
      MeshBuilder.CreateBox(
        `trk_slat_${uid}_${i}`,
        { width: doorW, height: slatH, depth: 0.026 },
        scene
      )
    );
    slat.parent = doorPivot;
    slat.position.set(0, sy, 0);
    slat.material = whiteMat;
    tagPickable(slat, uid, 'door', 'Gavetão Branco Ripado');
    if (i < 3) {
      const groove = reg(
        MeshBuilder.CreateBox(
          `trk_grv_${uid}_${i}`,
          { width: doorW - 0.01, height: 0.007, depth: 0.02 },
          scene
        )
      );
      groove.parent = doorPivot;
      groove.position.set(0, sy + doorH / 8, -0.004);
      groove.material = grooveMat;
      groove.isPickable = false;
    }
  }
  // Drawer interior box behind the slatted front so opening reveals storage!
  const drwBack = reg(
    MeshBuilder.CreateBox(`trk_drwb_${uid}`, { width: doorW - 0.06, height: doorH - 0.06, depth: 0.52 }, scene)
  );
  drwBack.parent = doorPivot;
  drwBack.position.set(0, -0.01, -0.27);
  drwBack.material = whiteInnerMat;
  drwBack.isPickable = false;

  // =========================================================================
  // 3. RUSTIC WOOD COUNTERTOP & TALL HORIZONTAL-PLANK TV PANEL
  // =========================================================================
  addBox(
    `trk_top_${uid}`,
    0,
    TOP_Y - TOP_H * 0.5,
    0,
    RACK_W,
    TOP_H,
    RACK_D,
    topWoodMat,
    'rack',
    'Bancada de Madeira Rústica'
  );

  const panelH = RACK_H - TOP_Y; // 1.79
  const panel = addBox(
    `trk_pnl_${uid}`,
    0,
    TOP_Y + panelH * 0.5,
    PANEL_Z,
    RACK_W,
    panelH,
    PANEL_D,
    panelWoodMat,
    'panel',
    'Painel Ripado de Madeira'
  );
  // Subtle rounded rim around cable hole for extra 3D realism
  const grommet = reg(
    MeshBuilder.CreateTorus(
      `trk_grm_${uid}`,
      { diameter: 0.095, thickness: 0.016, tessellation: 18 },
      scene
    )
  );
  grommet.parent = panel;
  grommet.position.set(0.24, -panelH * 0.22, PANEL_D * 0.5 + 0.002);
  grommet.rotation.x = Math.PI * 0.5;
  grommet.material = rubberMat;
  grommet.isPickable = false;

  // =========================================================================
  // 4. UPPER WHITE FLOATING BOX SHELF (y = 1.99 .. 2.41)
  // =========================================================================
  const shW = 2.22;
  const shH = 0.42;
  const shD = 0.28;
  const shCX = 0.16;
  const shCY = SHELF_INNER_Y + shH * 0.5 - 0.025;
  const shCZ = PANEL_Z + PANEL_D * 0.5 + shD * 0.5; // flush against front of panel
  const shT = 0.032;

  addBox(`trk_sh_bot_${uid}`, shCX, shCY - shH * 0.5 + shT * 0.5, shCZ, shW, shT, shD, whiteMat, 'shelf', 'Nicho Branco Superior');
  addBox(`trk_sh_top_${uid}`, shCX, shCY + shH * 0.5 - shT * 0.5, shCZ, shW, shT, shD, whiteMat, 'shelf', 'Nicho Branco Superior');
  addBox(`trk_sh_l_${uid}`, shCX + shW * 0.5 - shT * 0.5, shCY, shCZ, shT, shH, shD, whiteMat, 'shelf', 'Nicho Branco Superior');
  addBox(`trk_sh_r_${uid}`, shCX - shW * 0.5 + shT * 0.5, shCY, shCZ, shT, shH, shD, whiteMat, 'shelf', 'Nicho Branco Superior');
  addBox(`trk_sh_bk_${uid}`, shCX, shCY, shCZ - shD * 0.5 + 0.012, shW - shT * 2, shH - shT * 2, 0.02, whiteInnerMat);

  // =========================================================================
  // 5. CLUTTER ON UPPER WHITE SHELF (exact match to photo!)
  // =========================================================================
  const sY = shCY - shH * 0.5 + shT; // inner shelf floor ~2.012
  const sZ = shCZ + 0.02;

  // 5a. Crumpled white plastic bag (far left +X)
  const shWhiteBag = reg(createCrumpledMound(`trk_swb_${uid}`, scene, 0.24, 0.14, 0.16, 3.1, 0.24, 10));
  shWhiteBag.parent = parent;
  shWhiteBag.position.set(1.04, sY + 0.06, sZ);
  shWhiteBag.material = whiteBagMat;
  tagPickable(shWhiteBag, uid, 'white_bag', 'Sacolinha Branca no Nicho');

  // 5b. Clear spray/perfume bottle behind white bag
  const glassMat = reg(new StandardMaterial(`trk_gl_${uid}`, scene));
  glassMat.diffuseColor = new Color3(0.84, 0.9, 0.94);
  glassMat.specularColor = new Color3(1, 1, 1);
  glassMat.specularPower = 88;
  glassMat.alpha = 0.52;
  const spray = reg(MeshBuilder.CreateCylinder(`trk_spr_${uid}`, { diameter: 0.075, height: 0.2, tessellation: 12 }, scene));
  spray.parent = parent;
  spray.position.set(0.92, sY + 0.1, sZ - 0.05);
  spray.material = glassMat;
  tagPickable(spray, uid, 'red_boxes', 'Frasco de Spray');
  const sprayCap = reg(MeshBuilder.CreateCylinder(`trk_sprc_${uid}`, { diameter: 0.04, height: 0.045, tessellation: 10 }, scene));
  sprayCap.parent = parent;
  sprayCap.position.set(0.92, sY + 0.22, sZ - 0.05);
  sprayCap.material = rubberMat;
  sprayCap.isPickable = false;

  // 5c. Pair of round cream jewelry boxes with glittery crimson-red ribbon bands!
  const redBoxPivot = reg(new TransformNode(`trk_rbp_${uid}`, scene));
  redBoxPivot.parent = parent;
  redBoxPivot.position.set(0.68, sY, sZ);
  const redBoxTex = reg(createRedRibbonBoxTexture(scene, uid));
  const redBoxMat = reg(new StandardMaterial(`trk_rbm_${uid}`, scene));
  redBoxMat.diffuseTexture = redBoxTex;
  redBoxMat.specularColor = new Color3(0.55, 0.3, 0.3);
  redBoxMat.specularPower = 48;

  [
    [-0.08, 0.145, 0.17],
    [0.08, 0.155, 0.18],
  ].forEach(([bx, diam, bh], i) => {
    const box = reg(
      MeshBuilder.CreateCylinder(
        `trk_rbx_${uid}_${i}`,
        { diameter: diam, height: bh, tessellation: 16 },
        scene
      )
    );
    box.parent = redBoxPivot;
    box.position.set(bx, bh * 0.5, i === 0 ? 0.01 : -0.01);
    box.material = redBoxMat;
    tagPickable(box, uid, 'red_boxes', 'Caixinhas Vermelhas c/ Glitter');
  });

  // 5d. Crumpled bright orange plastic bag tucked next to the red boxes
  const orangeBagMat = reg(new StandardMaterial(`trk_obm_${uid}`, scene));
  orangeBagMat.diffuseColor = new Color3(0.92, 0.34, 0.12);
  orangeBagMat.specularColor = new Color3(0.8, 0.55, 0.45);
  orangeBagMat.specularPower = 52;
  orangeBagMat.alpha = 0.92;
  const orangeBag = reg(createCrumpledMound(`trk_obg_${uid}`, scene, 0.25, 0.14, 0.17, 7.8, 0.26, 10));
  orangeBag.parent = parent;
  orangeBag.position.set(0.38, sY + 0.065, sZ - 0.02);
  orangeBag.material = orangeBagMat;
  tagPickable(orangeBag, uid, 'orange_bag', 'Sacola Laranja Amassada');

  // 5e. Baby Dove lotion pump bottle (cream oval + yellow pump nozzle!)
  const lotionPivot = reg(new TransformNode(`trk_ltp_${uid}`, scene));
  lotionPivot.parent = parent;
  lotionPivot.position.set(0.14, sY, sZ - 0.02);
  const lotionTex = reg(createLotionLabelTexture(scene, uid));
  const lotionMat = reg(new StandardMaterial(`trk_ltm_${uid}`, scene));
  lotionMat.diffuseTexture = lotionTex;
  lotionMat.specularColor = new Color3(0.45, 0.45, 0.42);
  lotionMat.specularPower = 40;
  const yellowPumpMat = reg(new StandardMaterial(`trk_ypm_${uid}`, scene));
  yellowPumpMat.diffuseColor = new Color3(0.96, 0.8, 0.14);

  const lBody = reg(MeshBuilder.CreateCylinder(`trk_ltb_${uid}`, { diameterTop: 0.095, diameterBottom: 0.135, height: 0.22, tessellation: 14 }, scene));
  lBody.parent = lotionPivot;
  lBody.position.set(0, 0.11, 0);
  lBody.scaling.z = 0.72;
  lBody.material = lotionMat;
  tagPickable(lBody, uid, 'lotion', 'Loção Baby Dove');

  const pumpHead = reg(MeshBuilder.CreateCylinder(`trk_lth_${uid}`, { diameter: 0.036, height: 0.06, tessellation: 10 }, scene));
  pumpHead.parent = lotionPivot;
  pumpHead.position.set(0, 0.245, 0);
  pumpHead.material = yellowPumpMat;
  tagPickable(pumpHead, uid, 'lotion', 'Pump da Loção');
  const pumpNozzle = reg(MeshBuilder.CreateBox(`trk_ltn_${uid}`, { width: 0.022, height: 0.016, depth: 0.055 }, scene));
  pumpNozzle.parent = pumpHead;
  pumpNozzle.position.set(0, 0.02, 0.022);
  pumpNozzle.material = yellowPumpMat;
  pumpNozzle.isPickable = false;

  // Small white pill/serum bottle next to Dove lotion
  const tinyBottle = reg(MeshBuilder.CreateCylinder(`trk_tbt_${uid}`, { diameter: 0.048, height: 0.095, tessellation: 12 }, scene));
  tinyBottle.parent = parent;
  tinyBottle.position.set(0.02, sY + 0.0475, sZ + 0.02);
  tinyBottle.material = whiteMat;
  tagPickable(tinyBottle, uid, 'lotion', 'Frasco Pequeno');
  const tinyCap = reg(MeshBuilder.CreateCylinder(`trk_tbc_${uid}`, { diameter: 0.042, height: 0.026, tessellation: 10 }, scene));
  tinyCap.parent = parent;
  tinyCap.position.set(0.02, sY + 0.105, sZ + 0.02);
  tinyCap.material = rubberMat;
  tinyCap.isPickable = false;

  // 5f. Cute ceramic rooster figurine on green rounded base
  const roosterPivot = reg(new TransformNode(`trk_rsp_${uid}`, scene));
  roosterPivot.parent = parent;
  roosterPivot.position.set(-0.22, sY, sZ);
  const greenBaseMat = reg(new StandardMaterial(`trk_gbm_${uid}`, scene));
  greenBaseMat.diffuseColor = new Color3(0.22, 0.68, 0.24);
  const redCombMat = reg(new StandardMaterial(`trk_rcm_${uid}`, scene));
  redCombMat.diffuseColor = new Color3(0.86, 0.14, 0.16);
  const rBase = reg(MeshBuilder.CreateSphere(`trk_rsb_${uid}`, { diameterX: 0.11, diameterY: 0.085, diameterZ: 0.09, segments: 10 }, scene));
  rBase.parent = roosterPivot;
  rBase.position.set(0, 0.04, 0);
  rBase.material = greenBaseMat;
  tagPickable(rBase, uid, 'rooster', 'Boneco Galinho Decorativo');
  const rNeck = reg(MeshBuilder.CreateCylinder(`trk_rsn_${uid}`, { diameterTop: 0.036, diameterBottom: 0.052, height: 0.14, tessellation: 10 }, scene));
  rNeck.parent = roosterPivot;
  rNeck.position.set(0, 0.14, 0);
  rNeck.material = whiteMat;
  tagPickable(rNeck, uid, 'rooster', 'Boneco Galinho Decorativo');
  const rHead = reg(MeshBuilder.CreateSphere(`trk_rsh_${uid}`, { diameter: 0.052, segments: 10 }, scene));
  rHead.parent = roosterPivot;
  rHead.position.set(0, 0.225, 0.008);
  rHead.material = yellowPumpMat;
  tagPickable(rHead, uid, 'rooster', 'Boneco Galinho Decorativo');
  const rComb = reg(MeshBuilder.CreateBox(`trk_rsc_${uid}`, { width: 0.018, height: 0.036, depth: 0.045 }, scene));
  rComb.parent = roosterPivot;
  rComb.position.set(0, 0.26, 0.005);
  rComb.material = redCombMat;
  rComb.isPickable = false;

  // 5g. Lying small pink-white cosmetic tube
  const pinkMat = reg(new StandardMaterial(`trk_pkm_${uid}`, scene));
  pinkMat.diffuseColor = new Color3(0.92, 0.68, 0.72);
  const tube = reg(MeshBuilder.CreateCylinder(`trk_tub_${uid}`, { diameter: 0.034, height: 0.12, tessellation: 10 }, scene));
  tube.parent = parent;
  tube.position.set(-0.42, sY + 0.018, sZ + 0.03);
  tube.rotation.z = Math.PI * 0.5;
  tube.rotation.y = 0.22;
  tube.material = pinkMat;
  tagPickable(tube, uid, 'lotion', 'Tubinho de Creme');

  // 5h. Little soldier/guard figurine standing on a striped round pedestal box!
  const soldierPivot = reg(new TransformNode(`trk_sdp_${uid}`, scene));
  soldierPivot.parent = parent;
  soldierPivot.position.set(-0.68, sY, sZ);
  const blueMat = reg(new StandardMaterial(`trk_blm_${uid}`, scene));
  blueMat.diffuseColor = new Color3(0.16, 0.28, 0.62);
  const sPed = reg(MeshBuilder.CreateCylinder(`trk_sdped_${uid}`, { diameter: 0.135, height: 0.055, tessellation: 14 }, scene));
  sPed.parent = soldierPivot;
  sPed.position.set(0, 0.0275, 0);
  sPed.material = blueMat;
  tagPickable(sPed, uid, 'soldier', 'Boneco Soldadinho Decorativo');
  const sTrim = reg(MeshBuilder.CreateCylinder(`trk_sdt_${uid}`, { diameter: 0.138, height: 0.018, tessellation: 14 }, scene));
  sTrim.parent = soldierPivot;
  sTrim.position.set(0, 0.048, 0);
  sTrim.material = redCombMat;
  sTrim.isPickable = false;
  const sLegs = reg(MeshBuilder.CreateCylinder(`trk_sdl_${uid}`, { diameter: 0.046, height: 0.09, tessellation: 10 }, scene));
  sLegs.parent = soldierPivot;
  sLegs.position.set(0, 0.10, 0);
  sLegs.material = rubberMat;
  tagPickable(sLegs, uid, 'soldier', 'Boneco Soldadinho Decorativo');
  const sTorso = reg(MeshBuilder.CreateBox(`trk_sdto_${uid}`, { width: 0.064, height: 0.095, depth: 0.044 }, scene));
  sTorso.parent = soldierPivot;
  sTorso.position.set(0, 0.185, 0);
  sTorso.material = whiteMat;
  tagPickable(sTorso, uid, 'soldier', 'Boneco Soldadinho Decorativo');
  const sHat = reg(MeshBuilder.CreateCylinder(`trk_sdh_${uid}`, { diameter: 0.06, height: 0.065, tessellation: 10 }, scene));
  sHat.parent = soldierPivot;
  sHat.position.set(0, 0.268, 0);
  sHat.material = rubberMat;
  tagPickable(sHat, uid, 'soldier', 'Boneco Soldadinho Decorativo');

  // =========================================================================
  // 6. CLUTTER ON MAIN WOOD COUNTERTOP (TOP_Y = 0.73) — Left (+X) to Right (-X)
  // =========================================================================

  // 6a. Pair of black athletic sneakers with white soles (leftmost corner +X!)
  const shoesPivot = reg(new TransformNode(`trk_shp_${uid}`, scene));
  shoesPivot.parent = parent;
  shoesPivot.position.set(1.24, TOP_Y, 0.12);
  const shoeBlackMat = reg(new StandardMaterial(`trk_sbm_${uid}`, scene));
  shoeBlackMat.diffuseColor = new Color3(0.11, 0.12, 0.15);
  const shoeBrownMat = reg(new StandardMaterial(`trk_sbr_${uid}`, scene));
  shoeBrownMat.diffuseColor = new Color3(0.32, 0.2, 0.14);

  const buildSneaker = (idx: number, ox: number, oz: number, rotY: number, upperMat: StandardMaterial) => {
    const g = reg(new TransformNode(`trk_snk_${uid}_${idx}`, scene));
    g.parent = shoesPivot;
    g.position.set(ox, 0, oz);
    g.rotation.y = rotY;
    // Crisp white midsole
    const sole = reg(MeshBuilder.CreateBox(`trk_sl_${uid}_${idx}`, { width: 0.34, height: 0.042, depth: 0.135 }, scene));
    sole.parent = g;
    sole.position.set(0, 0.021, 0);
    sole.material = whiteMat;
    tagPickable(sole, uid, 'shoes', 'Tênis Preto c/ Sola Branca');
    // Rounded toe cap
    const toe = reg(MeshBuilder.CreateSphere(`trk_toe_${uid}_${idx}`, { diameterX: 0.14, diameterY: 0.088, diameterZ: 0.132, segments: 10 }, scene));
    toe.parent = g;
    toe.position.set(0.12, 0.056, 0);
    toe.material = upperMat;
    tagPickable(toe, uid, 'shoes', 'Tênis Preto c/ Sola Branca');
    // Mid upper & ankle collar
    const mid = reg(MeshBuilder.CreateBox(`trk_up_${uid}_${idx}`, { width: 0.23, height: 0.105, depth: 0.125 }, scene));
    mid.parent = g;
    mid.position.set(-0.04, 0.088, 0);
    mid.material = upperMat;
    tagPickable(mid, uid, 'shoes', 'Tênis Preto c/ Sola Branca');
    // Tongue + white laces accent
    const lace = reg(MeshBuilder.CreateBox(`trk_lc_${uid}_${idx}`, { width: 0.09, height: 0.014, depth: 0.068 }, scene));
    lace.parent = g;
    lace.position.set(0.05, 0.118, 0);
    lace.rotation.z = -0.35;
    lace.material = whiteMat;
    lace.isPickable = false;
  };
  buildSneaker(0, 0.04, 0.09, 0.34, shoeBlackMat);
  buildSneaker(1, -0.02, -0.09, 0.16, shoeBrownMat);

  // 6b. Translucent blue "preco" plastic grocery bag!
  const blueBagPivot = reg(new TransformNode(`trk_bbp_${uid}`, scene));
  blueBagPivot.parent = parent;
  blueBagPivot.position.set(0.82, TOP_Y, 0.11);
  const blueBagTex = reg(createBlueGroceryBagTexture(scene, uid));
  const blueBagMat = reg(new StandardMaterial(`trk_bbm_${uid}`, scene));
  blueBagMat.diffuseTexture = blueBagTex;
  blueBagMat.specularColor = new Color3(0.75, 0.85, 1.0);
  blueBagMat.specularPower = 64;
  blueBagMat.alpha = 0.9;

  const blueBagBody = reg(createCrumpledMound(`trk_bbb_${uid}`, scene, 0.34, 0.25, 0.28, 2.3, 0.18, 12));
  blueBagBody.parent = blueBagPivot;
  blueBagBody.position.set(0, 0.12, 0);
  blueBagBody.material = blueBagMat;
  tagPickable(blueBagBody, uid, 'blue_bag', 'Sacola Azul "preco"');
  // Tied top plastic ears
  const blueKnot = reg(createCrumpledMound(`trk_bbk_${uid}`, scene, 0.14, 0.11, 0.11, 9.1, 0.26, 8));
  blueKnot.parent = blueBagPivot;
  blueKnot.position.set(-0.02, 0.25, -0.01);
  blueKnot.material = blueBagMat;
  tagPickable(blueKnot, uid, 'blue_bag', 'Sacola Azul "preco"');

  // 6c. Glossy black ceramic round vase w/ delicate white flowers & green stems (directly below cable hole!)
  const vasePivot = reg(new TransformNode(`trk_vp_${uid}`, scene));
  vasePivot.parent = parent;
  vasePivot.position.set(0.46, TOP_Y, -0.01);
  const blackVaseMat = reg(new StandardMaterial(`trk_bvm_${uid}`, scene));
  blackVaseMat.diffuseColor = new Color3(0.08, 0.09, 0.1);
  blackVaseMat.specularColor = new Color3(0.9, 0.92, 0.96);
  blackVaseMat.specularPower = 90;
  const stemMat = reg(new StandardMaterial(`trk_stm_${uid}`, scene));
  stemMat.diffuseColor = new Color3(0.24, 0.36, 0.18);
  const petalWhiteMat = reg(new StandardMaterial(`trk_pwm2_${uid}`, scene));
  petalWhiteMat.diffuseColor = new Color3(0.97, 0.96, 0.92);
  const petalCenterMat = reg(new StandardMaterial(`trk_pcm_${uid}`, scene));
  petalCenterMat.diffuseColor = new Color3(0.94, 0.84, 0.36);

  const vaseBody = reg(MeshBuilder.CreateSphere(`trk_vs_${uid}`, { diameterX: 0.23, diameterY: 0.19, diameterZ: 0.23, segments: 16 }, scene));
  vaseBody.parent = vasePivot;
  vaseBody.position.set(0, 0.095, 0);
  vaseBody.material = blackVaseMat;
  tagPickable(vaseBody, uid, 'vase', 'Vaso Preto c/ Flores Brancas');

  const vaseRim = reg(MeshBuilder.CreateCylinder(`trk_vsr_${uid}`, { diameter: 0.125, height: 0.04, tessellation: 14 }, scene));
  vaseRim.parent = vasePivot;
  vaseRim.position.set(0, 0.185, 0);
  vaseRim.material = blackVaseMat;
  tagPickable(vaseRim, uid, 'vase', 'Vaso Preto c/ Flores Brancas');

  const flowerCoords: [number, number, number, number][] = [
    [0.09, 0.42, 0.03, 0.09],
    [-0.08, 0.37, 0.05, 0.075],
    [0.02, 0.32, 0.08, 0.08],
    [0.14, 0.31, -0.02, 0.07],
    [-0.05, 0.46, -0.03, 0.085],
    [0.03, 0.26, -0.07, 0.068],
    [-0.12, 0.28, 0.01, 0.07],
  ];
  flowerCoords.forEach(([fx, fy, fz, fs], i) => {
    const stemPath = [
      new Vector3(0, 0.17, 0),
      new Vector3(fx * 0.55, 0.17 + (fy - 0.17) * 0.55, fz * 0.55),
      new Vector3(fx, fy, fz),
    ];
    const stem = reg(MeshBuilder.CreateTube(`trk_st_${uid}_${i}`, { path: stemPath, radius: 0.008, tessellation: 6 }, scene));
    stem.parent = vasePivot;
    stem.material = stemMat;
    stem.isPickable = false;

    const blossom = reg(MeshBuilder.CreateSphere(`trk_fl_${uid}_${i}`, { diameterX: fs * 1.15, diameterY: fs * 0.85, diameterZ: fs, segments: 8 }, scene));
    blossom.parent = vasePivot;
    blossom.position.set(fx, fy, fz);
    blossom.material = petalWhiteMat;
    tagPickable(blossom, uid, 'vase', 'Flores Brancas');

    const center = reg(MeshBuilder.CreateSphere(`trk_fc_${uid}_${i}`, { diameter: fs * 0.32, segments: 6 }, scene));
    center.parent = vasePivot;
    center.position.set(fx, fy, fz + fs * 0.28);
    center.material = petalCenterMat;
    center.isPickable = false;
  });
  // Soft radiating dark green leaves around rim
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = reg(MeshBuilder.CreateBox(`trk_lf_${uid}_${i}`, { width: 0.055, height: 0.16, depth: 0.014 }, scene));
    leaf.parent = vasePivot;
    leaf.position.set(Math.cos(a) * 0.085, 0.23, Math.sin(a) * 0.085);
    leaf.rotation.set(Math.sin(a) * 0.65, -a, -Math.cos(a) * 0.65);
    leaf.material = stemMat;
    leaf.isPickable = false;
  }

  // 6d. Large shiny black plastic shipping/delivery parcel bag w/ white label sticker!
  const parcelPivot = reg(new TransformNode(`trk_prp_${uid}`, scene));
  parcelPivot.parent = parent;
  parcelPivot.position.set(-0.08, TOP_Y, 0.12);
  const blackPlasticMat = reg(new StandardMaterial(`trk_bpm_${uid}`, scene));
  blackPlasticMat.diffuseColor = new Color3(0.11, 0.12, 0.14);
  blackPlasticMat.specularColor = new Color3(0.88, 0.9, 0.95);
  blackPlasticMat.specularPower = 72;

  const parcel = reg(createCrumpledMound(`trk_prc_${uid}`, scene, 0.58, 0.17, 0.42, 5.4, 0.16, 12));
  parcel.parent = parcelPivot;
  parcel.position.set(0, 0.075, 0);
  parcel.rotation.y = -0.18;
  parcel.material = blackPlasticMat;
  tagPickable(parcel, uid, 'parcel', 'Encomenda Preta Lacrada');

  const lblTex = reg(createShippingLabelTexture(scene, uid));
  const lblMat = reg(new StandardMaterial(`trk_lbm_${uid}`, scene));
  lblMat.diffuseTexture = lblTex;
  const label = reg(MeshBuilder.CreateBox(`trk_lbl_${uid}`, { width: 0.18, height: 0.008, depth: 0.13 }, scene));
  label.parent = parcelPivot;
  label.position.set(0.03, 0.158, 0.02);
  label.rotation.set(0.08, -0.34, 0.1);
  label.material = lblMat;
  tagPickable(label, uid, 'parcel', 'Etiqueta da Encomenda');

  // 6e. Tangled pile of green & heather-grey crumpled clothes on the right side (-X)!
  const clothesPivot = reg(new TransformNode(`trk_clp_${uid}`, scene));
  clothesPivot.parent = parent;
  clothesPivot.position.set(-0.82, TOP_Y, 0.12);

  const greenClothMat = reg(new StandardMaterial(`trk_gcm_${uid}`, scene));
  greenClothMat.diffuseColor = new Color3(0.1, 0.42, 0.21);
  greenClothMat.specularColor = new Color3(0.08, 0.1, 0.08);
  greenClothMat.specularPower = 12;

  const greyClothMat = reg(new StandardMaterial(`trk_grcm_${uid}`, scene));
  greyClothMat.diffuseColor = new Color3(0.4, 0.43, 0.46);
  greyClothMat.specularColor = new Color3(0.1, 0.1, 0.1);
  greyClothMat.specularPower = 12;

  // Green fabric folds underneath
  [
    [0.08, 0.06, 0.14, 0.56, 0.13, 0.28, 1.2],
    [-0.22, 0.055, 0.16, 0.34, 0.12, 0.26, 4.7],
    [0.26, 0.06, 0.02, 0.28, 0.14, 0.22, 8.3],
  ].forEach(([cx, cy, cz, sx, sy, sz, sd], i) => {
    const mound = reg(createCrumpledMound(`trk_gc_${uid}_${i}`, scene, sx, sy, sz, sd, 0.24, 12));
    mound.parent = clothesPivot;
    mound.position.set(cx, cy, cz);
    mound.material = greenClothMat;
    tagPickable(mound, uid, 'clothes', 'Roupa Verde Amassada');
  });

  // Grey shirt/shorts draped casually on top of the green cloth
  [
    [0.02, 0.14, -0.02, 0.62, 0.14, 0.32, 3.6],
    [-0.18, 0.16, 0.06, 0.32, 0.14, 0.24, 6.2],
    [0.2, 0.145, -0.06, 0.26, 0.12, 0.22, 9.8],
  ].forEach(([cx, cy, cz, sx, sy, sz, sd], i) => {
    const mound = reg(createCrumpledMound(`trk_grc_${uid}_${i}`, scene, sx, sy, sz, sd, 0.22, 12));
    mound.parent = clothesPivot;
    mound.position.set(cx, cy, cz);
    mound.material = greyClothMat;
    tagPickable(mound, uid, 'clothes', 'Roupa Cinza Amassada');
  });

  // 6f. Tangled black AV/RCA cables with tiny yellow, red & white plugs dangling at far right (-X)!
  const cablePaths: Vector3[][] = [
    [
      new Vector3(-1.12, TOP_Y + 0.02, 0.05),
      new Vector3(-1.26, TOP_Y + 0.04, 0.18),
      new Vector3(-1.38, TOP_Y + 0.02, 0.28),
      new Vector3(-1.46, TOP_Y - 0.02, 0.36),
      new Vector3(-1.45, TOP_Y - 0.16, 0.39),
    ],
    [
      new Vector3(-1.18, TOP_Y + 0.02, -0.02),
      new Vector3(-1.34, TOP_Y + 0.05, 0.08),
      new Vector3(-1.44, TOP_Y + 0.03, 0.20),
      new Vector3(-1.50, TOP_Y - 0.08, 0.26),
    ],
  ];
  cablePaths.forEach((path, i) => {
    const tubeMesh = reg(MeshBuilder.CreateTube(`trk_cbl_${uid}_${i}`, { path, radius: 0.008, tessellation: 6 }, scene));
    tubeMesh.parent = parent;
    tubeMesh.material = rubberMat;
    tagPickable(tubeMesh, uid, 'cables', 'Cabos AV Embolados');
  });
  [
    [-1.45, TOP_Y - 0.17, 0.39, yellowPumpMat],
    [-1.50, TOP_Y - 0.09, 0.26, redCombMat],
    [-1.48, TOP_Y - 0.13, 0.33, whiteMat],
  ].forEach(([px, py, pz, mat], i) => {
    const plug = reg(MeshBuilder.CreateCylinder(`trk_plg_${uid}_${i}`, { diameter: 0.022, height: 0.048, tessellation: 8 }, scene));
    plug.parent = parent;
    plug.position.set(px as number, py as number, pz as number);
    plug.rotation.x = 0.3;
    plug.material = mat as StandardMaterial;
    plug.isPickable = false;
  });

  // =========================================================================
  // ANIMATION & INTERACTION STATE
  // =========================================================================
  let doorOpen = false;
  let doorAnim = 0;
  const baseDoorZ = doorPivot.position.z;

  let papersOpen = false;
  let papersAnim = 0;

  let pumpAnim = 0;
  let blueBagBounce = 0;
  let orangeBagBounce = 0;
  let parcelBounce = 0;
  let clothesBounce = 0;
  let shoesBounce = 0;
  let vaseSway = 0;
  let redBoxBounce = 0;
  let roosterBounce = 0;
  let soldierBounce = 0;
  let time = 0;

  return {
    update: (dt: number) => {
      const cdt = Math.min(0.05, Math.max(0, dt));
      time += cdt;

      // Sliding white slatted drawer door
      const targetDoor = doorOpen ? 1 : 0;
      if (Math.abs(doorAnim - targetDoor) > 0.002) {
        doorAnim += (targetDoor - doorAnim) * Math.min(1, cdt * 9);
        doorPivot.position.z = baseDoorZ + doorAnim * 0.36;
      }

      // Papers folder slight pull-out
      const targetPapers = papersOpen ? 1 : 0;
      if (Math.abs(papersAnim - targetPapers) > 0.002) {
        papersAnim += (targetPapers - papersAnim) * Math.min(1, cdt * 8);
        papersPivot.position.z = 0.06 + papersAnim * 0.16;
      }

      if (pumpAnim > 0) {
        pumpAnim = Math.max(0, pumpAnim - cdt * 3.8);
        pumpHead.position.y = 0.245 - Math.sin(pumpAnim * Math.PI) * 0.032;
      }
      if (blueBagBounce > 0) {
        blueBagBounce = Math.max(0, blueBagBounce - cdt * 3.4);
        blueBagPivot.position.y = TOP_Y + Math.sin(blueBagBounce * Math.PI) * 0.03;
        blueBagPivot.rotation.z = Math.sin(blueBagBounce * Math.PI * 2) * 0.08;
      }
      if (orangeBagBounce > 0) {
        orangeBagBounce = Math.max(0, orangeBagBounce - cdt * 3.4);
        orangeBag.position.y = sY + 0.065 + Math.sin(orangeBagBounce * Math.PI) * 0.025;
      }
      if (parcelBounce > 0) {
        parcelBounce = Math.max(0, parcelBounce - cdt * 3.1);
        parcelPivot.position.y = TOP_Y + Math.sin(parcelBounce * Math.PI) * 0.028;
        parcelPivot.rotation.z = Math.sin(parcelBounce * Math.PI * 2) * 0.05;
      }
      if (clothesBounce > 0) {
        clothesBounce = Math.max(0, clothesBounce - cdt * 2.8);
        clothesPivot.position.y = TOP_Y + Math.sin(clothesBounce * Math.PI) * 0.024;
      }
      if (shoesBounce > 0) {
        shoesBounce = Math.max(0, shoesBounce - cdt * 3.6);
        shoesPivot.position.y = TOP_Y + Math.sin(shoesBounce * Math.PI) * 0.032;
      }
      if (vaseSway > 0) {
        vaseSway = Math.max(0, vaseSway - cdt * 1.9);
        vasePivot.rotation.z = Math.sin(time * 16) * 0.08 * vaseSway;
      }
      if (redBoxBounce > 0) {
        redBoxBounce = Math.max(0, redBoxBounce - cdt * 3.4);
        redBoxPivot.position.y = sY + Math.sin(redBoxBounce * Math.PI) * 0.028;
      }
      if (roosterBounce > 0) {
        roosterBounce = Math.max(0, roosterBounce - cdt * 2.4);
        roosterPivot.rotation.z = Math.sin(time * 18) * 0.14 * roosterBounce;
      }
      if (soldierBounce > 0) {
        soldierBounce = Math.max(0, soldierBounce - cdt * 2.4);
        soldierPivot.rotation.z = Math.sin(time * 18) * 0.14 * soldierBounce;
      }
    },
    interact: (partKey?: string) => {
      switch (partKey) {
        case 'door':
          doorOpen = !doorOpen;
          return {
            msg: doorOpen ? 'Gavetão branco aberto!' : 'Gavetão branco fechado!',
            sound: 'door',
            flag: doorOpen,
          };
        case 'papers':
          papersOpen = !papersOpen;
          return {
            msg: papersOpen ? 'Pilha de papéis puxada pra fora!' : 'Papéis guardados no nicho!',
            sound: 'fabric',
          };
        case 'blue_bag':
          blueBagBounce = 1;
          return { msg: 'Sacola azul "preco" com compras!', sound: 'crinkle' };
        case 'orange_bag':
          orangeBagBounce = 1;
          return { msg: 'Sacola laranja guardada no nicho!', sound: 'crinkle' };
        case 'white_bag':
          orangeBagBounce = 1;
          return { msg: 'Sacolinha plástica amassada!', sound: 'crinkle' };
        case 'parcel':
          parcelBounce = 1;
          return { msg: 'Encomenda preta lacrada com etiqueta!', sound: 'crinkle' };
        case 'clothes':
          clothesBounce = 1;
          return { msg: 'Pilha de roupas (verde e cinza) em cima do rack!', sound: 'fabric' };
        case 'shoes':
          shoesBounce = 1;
          return { msg: 'Par de tênis deixado em cima do rack!', sound: 'snap' };
        case 'vase':
          vaseSway = 1;
          return { msg: 'Vaso preto com flores brancas!', sound: 'fabric' };
        case 'lotion':
          pumpAnim = 1;
          return { msg: 'Pump da loção Baby Dove!', sound: 'snap' };
        case 'red_boxes':
          redBoxBounce = 1;
          return { msg: 'Caixinhas vermelhas com glitter no nicho!', sound: 'clatter' };
        case 'rooster':
          roosterBounce = 1;
          return { msg: 'Bonequinho de galo decorativo!', sound: 'snap' };
        case 'soldier':
          soldierBounce = 1;
          return { msg: 'Soldadinho na caixinha listrada!', sound: 'snap' };
        case 'cables':
          return { msg: 'Cabos AV (amarelo, vermelho e branco) embolados!', sound: 'snap' };
        default:
          return {
            msg: 'Rack de TV c/ Bagunça (3 blocos) · Clique no gavetão, sacolas, encomenda ou roupas!',
            sound: 'click',
          };
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2D CATALOG PREVIEW
// =========================================================================

export function renderTvRackPreviewDataUrl(): string {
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

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(14, 108, 132, 6);

  // Tall rustic wooden TV panel
  ctx.fillStyle = '#6f6152';
  ctx.fillRect(18, 14, 124, 62);
  ctx.fillStyle = '#4f4338';
  for (let y = 26; y < 74; y += 12) ctx.fillRect(18, y, 124, 1.5);
  // Cable hole
  ctx.fillStyle = '#181410';
  ctx.beginPath();
  ctx.arc(62, 60, 3, 0, Math.PI * 2);
  ctx.fill();

  // Upper white floating shelf + colorful clutter silhouettes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(28, 18, 96, 18);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(32, 21, 88, 12);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(46, 24, 14, 9);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(62, 26, 10, 7);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(76, 22, 6, 11);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(88, 25, 6, 8);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(102, 24, 8, 9);

  // Wood bench ledge
  ctx.fillStyle = '#7c6d5c';
  ctx.fillRect(16, 72, 128, 6);

  // Countertop clutter (sneaker, blue bag, flowers, black parcel, green/grey clothes!)
  ctx.fillStyle = '#111827';
  ctx.fillRect(20, 66, 14, 6);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(20, 70, 14, 2);
  ctx.fillStyle = '#60a5fa';
  ctx.beginPath();
  ctx.arc(44, 67, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(61, 68, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(58, 58, 3.5, 0, Math.PI * 2);
  ctx.arc(64, 57, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(74, 64, 26, 8);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(82, 65, 8, 4);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(104, 66, 28, 6);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(106, 61, 22, 6);

  // Lower white cabinet + casters
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(18, 78, 124, 26);
  // Left open niche + papers
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(22, 82, 54, 19);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(30, 95, 22, 4);
  // Right slatted drawer lines
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(80, 86, 58, 1.5);
  ctx.fillRect(80, 92, 58, 1.5);
  ctx.fillRect(80, 98, 58, 1.5);
  // Wheels
  ctx.fillStyle = '#111827';
  [26, 80, 134].forEach((wx) => {
    ctx.beginPath();
    ctx.arc(wx, 106, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  // Badge
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 62, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('3 BLOCOS', 10, 14);

  return c.toDataURL('image/png');
}
