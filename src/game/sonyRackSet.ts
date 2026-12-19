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
import { sonyAudioEngine } from './sonyAudioEngine';

export const SONY_RACK_ID = 'rack_som_sony_conjunto';
export const SONY_RACK_IDS = new Set<string>([SONY_RACK_ID]);

// Bigger, grander mid-century rack designed to pair seamlessly with
// "Painel Ripado + Smart TV 75" (tv_home_theater, width 2.24m)!
export const RK_W = 2.56;
export const RK_H = 1.06;
export const RK_D = 0.56;

// Snap offsets relative to tv_home_theater / tv_panel_ripado
export const TV_PAIR_FORWARD_OFFSET = 0.18; // rack back sits flush against the flat slatted panel!
export const TV_PAIR_LIFT_Y = 0.36; // raises TV 75" cleanly right above the Sony speakers!

export interface SonyRackHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'door' | 'drawer' | 'fabric' | 'clatter' | 'snap' | 'click';
    flag?: boolean;
    openRemote?: boolean;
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
      { n: [0, 0, 1], v: [[cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]], shade: 1.0 },
      { n: [0, 0, -1], v: [[cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz]], shade: 0.8 },
      { n: [1, 0, 0], v: [[cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz]], shade: 0.92 },
      { n: [-1, 0, 0], v: [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz]], shade: 0.86 },
      { n: [0, 1, 0], v: [[cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz]], shade: 1.06 },
      { n: [0, -1, 0], v: [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]], shade: 0.72 },
    ];
    for (const f of faces) {
      const base = this.positions.length / 3;
      for (const p of f.v) {
        this.positions.push(p[0], p[1], p[2]);
        this.normals.push(f.n[0], f.n[1], f.n[2]);
        this.colors.push(Math.min(1, r * f.shade), Math.min(1, g * f.shade), Math.min(1, b * f.shade), 1);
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

function tagPickable(mesh: Mesh, uid: string, partKey?: string, partLabel?: string): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = { furnitureUid: uid, furnitureId: SONY_RACK_ID, partKey, partLabel };
}

/** Warm honey-freijó woodgrain texture matching the Painel Ripado + Smart TV 75"! */
function createFreijoWoodTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 512;
  const H = 256;
  const tex = new DynamicTexture(`sr_wd_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(44821);

  ctx.fillStyle = '#aa7648';
  ctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 2) {
    const dark = rnd() > 0.45;
    ctx.strokeStyle = dark
      ? `rgba(112, 68, 34, ${0.14 + rnd() * 0.22})`
      : `rgba(204, 156, 106, ${0.10 + rnd() * 0.16})`;
    ctx.lineWidth = 1 + rnd() * 2;
    ctx.beginPath();
    const w = Math.sin(y * 0.06) * 5;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.33, y + w, W * 0.66, y - w, W, y + w * 0.4);
    ctx.stroke();
  }
  tex.update();
  return tex;
}

/** Authentic Sony woofer cone mesh texture with concentric dust-cap and white "SONY" logo! */
function createSonyWooferTexture(scene: Scene, uid: string, suffix: string): DynamicTexture {
  const S = 256;
  const cx = S * 0.5;
  const cy = S * 0.5;
  const tex = new DynamicTexture(`sr_sn_${suffix}_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Deep radial woofer gradient (rubber surround -> dark ribbed paper cone -> matte dust cap)
  const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
  g.addColorStop(0, '#0f1013');
  g.addColorStop(0.32, '#16181c');
  g.addColorStop(0.38, '#0b0c0e');
  g.addColorStop(0.76, '#232426');
  g.addColorStop(0.86, '#33312e');
  g.addColorStop(0.95, '#0c0d0f');
  g.addColorStop(1, '#08090b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Subtle concentric speaker grille ribs & acoustic mesh dot grid
  for (let r = 34; r < 114; r += 8) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(200,200,205,0.05)';
  for (let x = 20; x < S - 20; x += 6) {
    for (let y = 20; y < S - 20; y += 6) {
      if (Math.hypot(x - cx, y - cy) < 112) ctx.fillRect(x, y, 2, 2);
    }
  }

  // Subtle inner metallic sheen highlight arc
  ctx.beginPath();
  ctx.arc(cx, cy, 114, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = 'rgba(210,215,222,0.22)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Crisp white "SONY" emblem printed inside center dust-cap
  ctx.fillStyle = '#d4d8df';
  ctx.font = 'bold 21px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SONY', cx, cy + 1);

  tex.update();
  return tex;
}

/** Tiny pharmacy/receipt paper texture reading "rustalina + ..." just like the photo! */
function createReceiptTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`sr_rc_${uid}`, { width: 128, height: 192 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 128, 192);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('rustalina +', 14, 46);
  ctx.fillStyle = '#64748b';
  for (let y = 68; y < 164; y += 14) {
    ctx.fillRect(14, y, 64 + ((y * 13) % 36), 4);
  }
  tex.update();
  return tex;
}

/** Classic TV remote control button layout texture */
function createRemoteTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`sr_rm_${uid}`, { width: 64, height: 192 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, 64, 192);
  // Power button
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(18, 22, 6, 0, Math.PI * 2);
  ctx.fill();
  // Number grid
  ctx.fillStyle = '#64748b';
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillRect(11 + c * 15, 40 + r * 14, 10, 8);
    }
  }
  // D-pad ring
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(32, 122, 16, 0, Math.PI * 2);
  ctx.stroke();
  // Colored bottom buttons
  ['#ef4444', '#22c55e', '#eab308', '#3b82f6'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(10 + i * 11, 158, 8, 8);
  });
  tex.update();
  return tex;
}

/** White rectangular box pack graphic matching the photo */
function createWhitePackTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`sr_pk_${uid}`, { width: 128, height: 96 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, 128, 96);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 88);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(12, 16, 104, 10);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(16, 36, 96, 6);
  ctx.fillRect(22, 50, 84, 5);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('G', 64, 76);
  tex.update();
  return tex;
}

/** Builds a distinctive black circular drop-ring handle pull matching the photo! */
function createBlackRingPull(
  name: string,
  scene: Scene,
  parent: TransformNode,
  mat: StandardMaterial,
  x: number,
  y: number,
  z: number,
  partKey: string,
  label: string,
  uid: string,
  disposables: { dispose: () => void }[]
): void {
  const boss = MeshBuilder.CreateCylinder(
    `${name}_bs`,
    { diameter: 0.026, height: 0.018, tessellation: 12 },
    scene
  );
  boss.parent = parent;
  boss.rotation.x = Math.PI * 0.5;
  boss.position.set(x, y, z);
  boss.material = mat;
  tagPickable(boss, uid, partKey, label);
  disposables.push(boss);

  const ring = MeshBuilder.CreateTorus(
    `${name}_rg`,
    { diameter: 0.052, thickness: 0.0085, tessellation: 18 },
    scene
  );
  ring.parent = parent;
  ring.rotation.x = Math.PI * 0.5;
  ring.position.set(x, y - 0.025, z + 0.01);
  ring.material = mat;
  tagPickable(ring, uid, partKey, label);
  disposables.push(ring);
}

// =========================================================================
// TEMPLATE & CARCASS MESHES
// =========================================================================

export function buildSonyRackTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Tapered leg hints
  b.addBox(-1.05, 0.085, 0.14, 0.06, 0.17, 0.06, '#7a5230');
  b.addBox(1.05, 0.085, 0.14, 0.06, 0.17, 0.06, '#7a5230');
  b.addBox(-1.05, 0.085, -0.14, 0.06, 0.17, 0.06, '#7a5230');
  b.addBox(1.05, 0.085, -0.14, 0.06, 0.17, 0.06, '#7a5230');
  // Rack body & off-white doors
  b.addBox(0, 0.36, 0, RK_W, 0.38, RK_D, '#a87447');
  b.addBox(0.88, 0.36, RK_D * 0.5 + 0.005, 0.71, 0.31, 0.02, '#cdcec8');
  b.addBox(0.15, 0.36, RK_D * 0.5 + 0.005, 0.71, 0.31, 0.02, '#cdcec8');
  b.addBox(-0.73, 0.33, RK_D * 0.5 + 0.005, 1.0, 0.25, 0.02, '#cdcec8');
  // 3 Sony speakers + side speaker silhouettes
  b.addBox(0.86, 0.74, 0.02, 0.58, 0.37, 0.34, '#141518');
  b.addBox(0.16, 0.77, 0.03, 0.72, 0.43, 0.37, '#111215');
  b.addBox(-0.56, 0.74, 0.02, 0.58, 0.37, 0.34, '#141518');
  b.addBox(-1.07, 0.73, 0.02, 0.32, 0.36, 0.32, '#101114');
  // Silver ring hints
  b.addBox(0.86, 0.71, 0.2, 0.28, 0.28, 0.02, '#cbd5e1');
  b.addBox(0.16, 0.74, 0.22, 0.35, 0.35, 0.02, '#cbd5e1');
  b.addBox(-0.56, 0.71, 0.2, 0.28, 0.28, 0.02, '#cbd5e1');
  // Top clutter silhouette peak
  b.addBox(-0.54, 1.0, 0.0, 0.34, 0.12, 0.22, '#e2e8f0');
  return b.toMesh(`tpl_${SONY_RACK_ID}`, scene, material);
}

export function buildSonyRackCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.18, -0.1, RK_W - 0.3, 0.04, 0.18, '#7d5432');
  return b.toMesh(`carcass_${SONY_RACK_ID}`, scene, material);
}

// =========================================================================
// FULL INTERACTIVE RETRO RACK + 3 SONY SPEAKERS + FULL CLUTTER
// =========================================================================

export function attachSonyRackParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): SonyRackHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Materials ---
  const freijoTex = reg(createFreijoWoodTexture(scene, uid));
  const woodMat = reg(new StandardMaterial(`sr_wm_${uid}`, scene));
  woodMat.diffuseTexture = freijoTex;
  woodMat.specularColor = new Color3(0.24, 0.18, 0.12);
  woodMat.specularPower = 26;

  const legWoodMat = reg(new StandardMaterial(`sr_lw_${uid}`, scene));
  legWoodMat.diffuseColor = new Color3(0.54, 0.36, 0.21);
  legWoodMat.specularColor = new Color3(0.18, 0.14, 0.1);

  const creamFrontMat = reg(new StandardMaterial(`sr_cf_${uid}`, scene));
  creamFrontMat.diffuseColor = new Color3(0.8, 0.81, 0.78);
  creamFrontMat.specularColor = new Color3(0.22, 0.22, 0.2);
  creamFrontMat.specularPower = 28;

  const innerDarkMat = reg(new StandardMaterial(`sr_id_${uid}`, scene));
  innerDarkMat.diffuseColor = new Color3(0.14, 0.11, 0.09);

  const blackMetalMat = reg(new StandardMaterial(`sr_bm_${uid}`, scene));
  blackMetalMat.diffuseColor = new Color3(0.08, 0.08, 0.09);
  blackMetalMat.specularColor = new Color3(0.52, 0.54, 0.6);
  blackMetalMat.specularPower = 60;

  const speakerBodyMat = reg(new StandardMaterial(`sr_sb_${uid}`, scene));
  speakerBodyMat.diffuseColor = new Color3(0.065, 0.068, 0.075);
  speakerBodyMat.specularColor = new Color3(0.32, 0.34, 0.38);
  speakerBodyMat.specularPower = 38;

  const chromeMat = reg(new StandardMaterial(`sr_ch_${uid}`, scene));
  chromeMat.diffuseColor = new Color3(0.84, 0.86, 0.9);
  chromeMat.specularColor = new Color3(1, 1, 1);
  chromeMat.specularPower = 88;

  const sonyConeTexL = reg(createSonyWooferTexture(scene, uid, 'l'));
  const sonyConeMat = reg(new StandardMaterial(`sr_sc_${uid}`, scene));
  sonyConeMat.diffuseTexture = sonyConeTexL;
  sonyConeMat.specularColor = new Color3(0.45, 0.45, 0.48);
  sonyConeMat.specularPower = 48;

  const bassWaveMat = reg(new StandardMaterial(`sr_bw_${uid}`, scene));
  bassWaveMat.diffuseColor = new Color3(0.45, 0.82, 1.0);
  bassWaveMat.emissiveColor = new Color3(0.28, 0.66, 0.96);
  bassWaveMat.alpha = 0;

  const pinkCaseMat = reg(new StandardMaterial(`sr_pkc_${uid}`, scene));
  pinkCaseMat.diffuseColor = new Color3(0.95, 0.42, 0.54);
  pinkCaseMat.specularColor = new Color3(0.35, 0.3, 0.32);

  const phoneScreenMat = reg(new StandardMaterial(`sr_phs_${uid}`, scene));
  phoneScreenMat.diffuseColor = new Color3(0.05, 0.06, 0.08);
  phoneScreenMat.emissiveColor = new Color3(0, 0, 0);
  phoneScreenMat.specularColor = new Color3(0.9, 0.92, 1);
  phoneScreenMat.specularPower = 96;

  const receiptTex = reg(createReceiptTexture(scene, uid));
  const receiptMat = reg(new StandardMaterial(`sr_rcm_${uid}`, scene));
  receiptMat.diffuseTexture = receiptTex;
  receiptMat.backFaceCulling = false;

  const remoteTex = reg(createRemoteTexture(scene, uid));
  const remoteMat = reg(new StandardMaterial(`sr_rmm_${uid}`, scene));
  remoteMat.diffuseTexture = remoteTex;

  const packTex = reg(createWhitePackTexture(scene, uid));
  const packMat = reg(new StandardMaterial(`sr_pkm_${uid}`, scene));
  packMat.diffuseTexture = packTex;

  const whiteClothMat = reg(new StandardMaterial(`sr_wc_${uid}`, scene));
  whiteClothMat.diffuseColor = new Color3(0.93, 0.93, 0.95);
  whiteClothMat.specularColor = new Color3(0.08, 0.08, 0.08);

  const purpleClothMat = reg(new StandardMaterial(`sr_pc_${uid}`, scene));
  purpleClothMat.diffuseColor = new Color3(0.46, 0.34, 0.66);

  const bookCoverMat = reg(new StandardMaterial(`sr_bc_${uid}`, scene));
  bookCoverMat.diffuseColor = new Color3(0.44, 0.31, 0.21);

  const bookPagesMat = reg(new StandardMaterial(`sr_bp_${uid}`, scene));
  bookPagesMat.diffuseColor = new Color3(0.88, 0.82, 0.72);

  const leatherMat = reg(new StandardMaterial(`sr_lt_${uid}`, scene));
  leatherMat.diffuseColor = new Color3(0.11, 0.11, 0.13);

  const lighterRedMat = reg(new StandardMaterial(`sr_lr_${uid}`, scene));
  lighterRedMat.diffuseColor = new Color3(0.85, 0.18, 0.18);

  const cordBrownMat = reg(new StandardMaterial(`sr_cb_${uid}`, scene));
  cordBrownMat.diffuseColor = new Color3(0.36, 0.21, 0.16);

  const shoeWhiteMat = reg(new StandardMaterial(`sr_sw_${uid}`, scene));
  shoeWhiteMat.diffuseColor = new Color3(0.88, 0.87, 0.84);

  const shoeBlackMat = reg(new StandardMaterial(`sr_shb_${uid}`, scene));
  shoeBlackMat.diffuseColor = new Color3(0.11, 0.11, 0.13);

  const ledMat = reg(new StandardMaterial(`sr_led_${uid}`, scene));
  ledMat.diffuseColor = new Color3(0.25, 0.75, 1.0);
  ledMat.emissiveColor = new Color3(0.12, 0.55, 0.95);

  const whiteCableMat = reg(new StandardMaterial(`sr_wcb_${uid}`, scene));
  whiteCableMat.diffuseColor = new Color3(0.85, 0.84, 0.82);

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

  // --- 1. SPLAYED MID-CENTURY WOOD LEGS + SNEAKERS UNDERNEATH ---
  [
    { x: 1.04, z: 0.16, rz: -0.14, rx: -0.1 },
    { x: 1.04, z: -0.16, rz: -0.14, rx: 0.1 },
    { x: -1.04, z: 0.16, rz: 0.14, rx: -0.1 },
    { x: -1.04, z: -0.16, rz: 0.14, rx: 0.1 },
  ].forEach((lg, i) => {
    const leg = reg(
      MeshBuilder.CreateCylinder(
        `sr_leg_${uid}_${i}`,
        { diameterTop: 0.056, diameterBottom: 0.032, height: 0.185, tessellation: 12 },
        scene
      )
    );
    leg.parent = parent;
    leg.position.set(lg.x, 0.09, lg.z);
    leg.rotation.set(lg.rx, 0, lg.rz);
    leg.material = legWoodMat;
    leg.isPickable = false;
  });

  // Pair of black & white sneakers tucked cleanly beneath left side of rack (matching photo!)
  const sneakerGroup = reg(new TransformNode(`sr_snk_${uid}`, scene));
  sneakerGroup.parent = parent;
  sneakerGroup.position.set(0.46, 0, 0.02);
  [
    { x: 0.11, ry: 0.08 },
    { x: -0.11, ry: -0.12 },
  ].forEach((s, i) => {
    const sole = reg(MeshBuilder.CreateBox(`sr_sls_${uid}_${i}`, { width: 0.115, height: 0.03, depth: 0.255 }, scene));
    sole.parent = sneakerGroup;
    sole.position.set(s.x, 0.015, 0.04);
    sole.rotation.y = s.ry;
    sole.material = shoeWhiteMat;
    tagPickable(sole, uid, 'sneakers', 'Tênis embaixo do rack');

    const upper = reg(MeshBuilder.CreateBox(`sr_slu_${uid}_${i}`, { width: 0.105, height: 0.058, depth: 0.22 }, scene));
    upper.parent = sneakerGroup;
    upper.position.set(s.x, 0.055, 0.032);
    upper.rotation.y = s.ry;
    upper.material = shoeBlackMat;
    tagPickable(upper, uid, 'sneakers', 'Tênis embaixo do rack');

    // Tiny white heel trim
    const heel = reg(MeshBuilder.CreateBox(`sr_slh_${uid}_${i}`, { width: 0.108, height: 0.028, depth: 0.02 }, scene));
    heel.parent = sneakerGroup;
    heel.position.set(s.x, 0.05, 0.145);
    heel.rotation.y = s.ry;
    heel.material = shoeWhiteMat;
    heel.isPickable = false;
  });

  // --- 2. WARM FREIJÓ WOOD CARCASS ---
  const baseY = 0.17;
  const topY = 0.52;
  const topSlabT = 0.036;
  const counterTopY = topY + topSlabT; // 0.556
  const cabH = topY - baseY; // 0.35
  const frontZ = RK_D * 0.5 - 0.016;

  // Bottom & top slabs
  addBox(`sr_bot_${uid}`, 0, baseY + 0.015, 0, RK_W, 0.03, RK_D, woodMat, 'body', 'Rack Retrô');
  addBox(`sr_top_${uid}`, 0, topY + topSlabT * 0.5, 0, RK_W + 0.015, topSlabT, RK_D + 0.015, woodMat, 'body', 'Rack Retrô');
  // Outer side walls
  addBox(`sr_wl_${uid}`, RK_W * 0.5 - 0.018, baseY + cabH * 0.5, 0, 0.036, cabH, RK_D, woodMat, 'body', 'Rack Retrô');
  addBox(`sr_wr_${uid}`, -RK_W * 0.5 + 0.018, baseY + cabH * 0.5, 0, 0.036, cabH, RK_D, woodMat, 'body', 'Rack Retrô');
  // Back wall
  addBox(`sr_bk_${uid}`, 0, baseY + cabH * 0.5, -RK_D * 0.5 + 0.015, RK_W - 0.04, cabH, 0.03, innerDarkMat);
  // Inner vertical divider between 2 left doors (+X) and 1 right wide drawer (-X)
  const divX = -0.22;
  addBox(`sr_dv_${uid}`, divX, baseY + cabH * 0.5, 0, 0.03, cabH, RK_D - 0.04, innerDarkMat);
  // Inner horizontal shelf inside 2-door cabinet + dark recess behind drawer gap
  addBox(`sr_sh_${uid}`, 0.51, baseY + 0.16, -0.02, 1.44, 0.024, RK_D - 0.08, woodMat);
  // Tiny stored items visible inside when opening doors!
  addBox(`sr_ib1_${uid}`, 0.92, baseY + 0.22, -0.06, 0.24, 0.09, 0.2, bookCoverMat);
  addBox(`sr_ib2_${uid}`, 0.22, baseY + 0.21, -0.08, 0.28, 0.07, 0.22, shoeBlackMat);
  addBox(`sr_ib3_${uid}`, 0.64, baseY + 0.08, -0.06, 0.34, 0.09, 0.22, whiteClothMat);

  // Subtle curved white/grey TV cable behind speakers (like photo!)
  const tvCord = reg(
    MeshBuilder.CreateTube(
      `sr_tvc_${uid}`,
      {
        path: [
          new Vector3(0.95, 1.04, -0.22),
          new Vector3(0.68, 0.88, -0.24),
          new Vector3(0.35, 0.92, -0.24),
          new Vector3(0.08, 0.72, -0.23),
        ],
        radius: 0.007,
        tessellation: 6,
      },
      scene
    )
  );
  tvCord.parent = parent;
  tvCord.material = whiteCableMat;
  tvCord.isPickable = false;

  // --- 3. INTERACTIVE OFF-WHITE DOORS & WIDE RIGHT DRAWER WITH BLACK RING PULLS ---
  const doorH = 0.312;
  const doorY = baseY + 0.03 + doorH * 0.5;
  const doorW = 0.712;

  // 3a. Left Door (+X edge hinged at x = +1.242)
  const leftDoorPivot = reg(new TransformNode(`sr_dlp_${uid}`, scene));
  leftDoorPivot.parent = parent;
  leftDoorPivot.position.set(1.242, doorY, frontZ);
  const leftDoor = reg(MeshBuilder.CreateBox(`sr_dl_${uid}`, { width: doorW, height: doorH, depth: 0.026 }, scene));
  leftDoor.parent = leftDoorPivot;
  leftDoor.position.set(-doorW * 0.5, 0, 0);
  leftDoor.material = creamFrontMat;
  tagPickable(leftDoor, uid, 'door_l', 'Porta Esquerda do Rack');
  createBlackRingPull(`sr_rl_${uid}`, scene, leftDoorPivot, blackMetalMat, -doorW + 0.085, -0.02, 0.018, 'door_l', 'Puxador Esquerdo', uid, disposables);

  // 3b. Center Door (hinged on right side at x = divX + 0.018 = -0.202)
  const centerDoorPivot = reg(new TransformNode(`sr_dcp_${uid}`, scene));
  centerDoorPivot.parent = parent;
  centerDoorPivot.position.set(divX + 0.018, doorY, frontZ);
  const centerDoor = reg(MeshBuilder.CreateBox(`sr_dc_${uid}`, { width: doorW, height: doorH, depth: 0.026 }, scene));
  centerDoor.parent = centerDoorPivot;
  centerDoor.position.set(doorW * 0.5, 0, 0);
  centerDoor.material = creamFrontMat;
  tagPickable(centerDoor, uid, 'door_c', 'Porta Central do Rack');
  createBlackRingPull(`sr_rc_${uid}`, scene, centerDoorPivot, blackMetalMat, doorW - 0.085, -0.02, 0.018, 'door_c', 'Puxador Central', uid, disposables);

  // 3c. Right Wide Sliding Drawer (leaving iconic open dark gap right above it!)
  const drawerW = 1.005;
  const drawerH = 0.245;
  const drawerPivot = reg(new TransformNode(`sr_drp_${uid}`, scene));
  drawerPivot.parent = parent;
  drawerPivot.position.set(-0.735, baseY + 0.03 + drawerH * 0.5, frontZ);
  const drawerFront = reg(MeshBuilder.CreateBox(`sr_drf_${uid}`, { width: drawerW, height: drawerH, depth: 0.026 }, scene));
  drawerFront.parent = drawerPivot;
  drawerFront.material = creamFrontMat;
  tagPickable(drawerFront, uid, 'drawer_r', 'Gaveta do Rack');
  createBlackRingPull(`sr_rr_${uid}`, scene, drawerPivot, blackMetalMat, 0, 0.068, 0.018, 'drawer_r', 'Puxador da Gaveta', uid, disposables);

  // Inner drawer tray & stored dark remote/cables
  const tray = reg(MeshBuilder.CreateBox(`sr_dtr_${uid}`, { width: drawerW - 0.08, height: 0.16, depth: 0.36 }, scene));
  tray.parent = drawerPivot;
  tray.position.set(0, -0.03, -0.2);
  tray.material = innerDarkMat;
  tray.isPickable = false;

  // --- 4. THREE MASSIVE BLACK SONY SPEAKERS + FAR-RIGHT MINI TOWER ON TOP! ---
  const wooferNodes: Array<{ mesh: Mesh; baseZ: number }> = [];
  const buildSonySpeaker = (
    name: string,
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    ringDiam: number,
    ry: number
  ): TransformNode => {
    const grp = reg(new TransformNode(`${name}_g`, scene));
    grp.parent = parent;
    grp.position.set(cx, counterTopY + h * 0.5, cz);
    grp.rotation.y = ry;

    // Main faceted matte-black cabinet
    const cab = reg(MeshBuilder.CreateBox(`${name}_b`, { width: w, height: h, depth: d }, scene));
    cab.parent = grp;
    cab.material = speakerBodyMat;
    tagPickable(cab, uid, 'sony', 'Som SONY (Ligar / Desligar)');

    // Slanted top brow fairing matching Sony Shake/Muteki faceted style!
    const brow = reg(MeshBuilder.CreateBox(`${name}_br`, { width: w * 0.94, height: h * 0.18, depth: d * 0.3 }, scene));
    brow.parent = grp;
    brow.position.set(0, h * 0.38, d * 0.36);
    brow.rotation.x = 0.42;
    brow.material = blackMetalMat;
    tagPickable(brow, uid, 'sony', 'Som SONY');

    // Bottom bass reflex vent slot
    const vent = reg(MeshBuilder.CreateBox(`${name}_v`, { width: w * 0.58, height: 0.04, depth: 0.03 }, scene));
    vent.parent = grp;
    vent.position.set(0, -h * 0.42, d * 0.48);
    vent.material = innerDarkMat;
    vent.isPickable = false;

    // Big circular brushed-chrome woofer bezel ring
    const bezel = reg(
      MeshBuilder.CreateTorus(
        `${name}_bz`,
        { diameter: ringDiam, thickness: 0.026, tessellation: 32 },
        scene
      )
    );
    bezel.parent = grp;
    bezel.rotation.x = Math.PI * 0.5;
    bezel.position.set(0, -h * 0.05, d * 0.5 + 0.008);
    bezel.material = chromeMat;
    tagPickable(bezel, uid, 'sony', 'Som SONY (Ligar / Desligar)');

    // Inner recessed woofer cone disc with crisp white SONY logo!
    const cone = reg(
      MeshBuilder.CreateDisc(
        `${name}_cn`,
        { radius: ringDiam * 0.48, tessellation: 32, sideOrientation: Mesh.DOUBLESIDE },
        scene
      )
    );
    cone.parent = grp;
    cone.position.set(0, -h * 0.05, d * 0.5 + 0.002);
    cone.rotation.y = Math.PI;
    cone.material = sonyConeMat;
    tagPickable(cone, uid, 'sony', 'Som SONY');
    wooferNodes.push({ mesh: cone, baseZ: d * 0.5 + 0.002 });

    return grp;
  };

  // Left Sony speaker (+X), Center GIANT Sony subwoofer, Right Sony speaker
  buildSonySpeaker(`sr_spL_${uid}`, 0.86, 0.02, 0.58, 0.37, 0.34, 0.31, -0.05);
  const centerSub = buildSonySpeaker(`sr_spC_${uid}`, 0.16, 0.03, 0.72, 0.43, 0.37, 0.38, 0.0);
  buildSonySpeaker(`sr_spR_${uid}`, -0.56, 0.02, 0.58, 0.37, 0.34, 0.31, 0.04);

  // Far-right black mini-component / side speaker tower (-X edge)
  const sideUnit = reg(MeshBuilder.CreateBox(`sr_spS_${uid}`, { width: 0.31, height: 0.36, depth: 0.32 }, scene));
  sideUnit.parent = parent;
  sideUnit.position.set(-1.07, counterTopY + 0.18, 0.02);
  sideUnit.rotation.y = 0.14;
  sideUnit.material = blackMetalMat;
  tagPickable(sideUnit, uid, 'sony', 'Som SONY / Caixa Lateral');

  const ledDot = reg(MeshBuilder.CreateSphere(`sr_ledd_${uid}`, { diameter: 0.018, segments: 8 }, scene));
  ledDot.parent = sideUnit;
  ledDot.position.set(-0.08, 0.12, 0.165);
  ledDot.material = ledMat;
  ledDot.isPickable = false;

  // Translucent pulsing bass wave ring radiating from the giant center subwoofer!
  const bassWave = reg(
    MeshBuilder.CreateTorus(
      `sr_bwv_${uid}`,
      { diameter: 0.42, thickness: 0.012, tessellation: 32 },
      scene
    )
  );
  bassWave.parent = centerSub;
  bassWave.rotation.x = Math.PI * 0.5;
  bassWave.position.set(0, -0.02, 0.22);
  bassWave.material = bassWaveMat;
  bassWave.isPickable = false;

  // --- 5. ALL SMALL CLUTTER DETAILS ON TOP OF THE SPEAKERS (EXACT PHOTO LAYOUT!) ---

  // 5a. On LEFT Sony speaker (topY = counterTopY + 0.37 = 0.926)
  const leftTopY = counterTopY + 0.37;
  // White pharmacy receipt paper ("rustalina + ...")
  const receipt = reg(MeshBuilder.CreateBox(`sr_rec_${uid}`, { width: 0.11, height: 0.008, depth: 0.17 }, scene));
  receipt.parent = parent;
  receipt.position.set(1.01, leftTopY + 0.014, 0.07);
  receipt.rotation.set(0.08, 0.38, -0.1);
  receipt.material = receiptMat;
  tagPickable(receipt, uid, 'paper', 'Papelzinho "rustalina"');

  // Coiled tiny copper/brown cable beside receipt
  const coil = reg(MeshBuilder.CreateTorus(`sr_cl_${uid}`, { diameter: 0.075, thickness: 0.012, tessellation: 16 }, scene));
  coil.parent = parent;
  coil.position.set(0.95, leftTopY + 0.012, 0.0);
  coil.material = cordBrownMat;
  coil.isPickable = false;

  // Smartphone in hot-pink / coral bumper case lying flat!
  const phoneCase = reg(MeshBuilder.CreateBox(`sr_phc_${uid}`, { width: 0.11, height: 0.016, depth: 0.19 }, scene));
  phoneCase.parent = parent;
  phoneCase.position.set(0.8, leftTopY + 0.008, 0.05);
  phoneCase.rotation.y = 0.14;
  phoneCase.material = pinkCaseMat;
  tagPickable(phoneCase, uid, 'phone', 'Celular (Capinha Rosa)');

  const phoneScreen = reg(MeshBuilder.CreateBox(`sr_phsc_${uid}`, { width: 0.094, height: 0.006, depth: 0.172 }, scene));
  phoneScreen.parent = phoneCase;
  phoneScreen.position.set(0, 0.007, 0);
  phoneScreen.material = phoneScreenMat;
  tagPickable(phoneScreen, uid, 'phone', 'Celular (Capinha Rosa)');

  // 5b. On GIANT CENTER Sony subwoofer (topY = counterTopY + 0.43 = 0.986)
  const centerTopY = counterTopY + 0.43;
  // Dark black notebook / wallet lying toward back-left
  const notebook = addBox(`sr_nb_${uid}`, 0.3, centerTopY + 0.02, -0.04, 0.19, 0.04, 0.22, leatherMat, 'clutter', 'Caderninho Preto');
  notebook.rotation.y = 0.12;

  // First black TV remote next to notebook
  const remote1 = addBox(`sr_r1_${uid}`, 0.15, centerTopY + 0.014, -0.05, 0.06, 0.026, 0.2, remoteMat, 'remote', 'Controle Remoto');
  remote1.rotation.y = -0.18;

  // White rectangular pack box in front
  const whitePack = addBox(`sr_wpk_${uid}`, 0.26, centerTopY + 0.02, 0.09, 0.15, 0.036, 0.09, packMat, 'clutter', 'Caixinha Branca');
  whitePack.rotation.y = 0.08;

  // Tiny white & red disposable lighter beside pack
  const lighterBody = reg(MeshBuilder.CreateCylinder(`sr_ltb_${uid}`, { diameter: 0.028, height: 0.075, tessellation: 10 }, scene));
  lighterBody.parent = parent;
  lighterBody.rotation.x = Math.PI * 0.5;
  lighterBody.position.set(0.11, centerTopY + 0.014, 0.09);
  lighterBody.material = whiteClothMat;
  tagPickable(lighterBody, uid, 'clutter', 'Isqueiro');
  const lighterCap = reg(MeshBuilder.CreateCylinder(`sr_ltc_${uid}`, { diameter: 0.028, height: 0.02, tessellation: 10 }, scene));
  lighterCap.parent = lighterBody;
  lighterCap.position.set(0, 0.036, 0);
  lighterCap.material = lighterRedMat;
  lighterCap.isPickable = false;

  // Round stacked ribbed brushed-silver metal ashtray (front-right of center sub!)
  const ashBase = reg(MeshBuilder.CreateCylinder(`sr_ash_${uid}`, { diameter: 0.135, height: 0.06, tessellation: 22 }, scene));
  ashBase.parent = parent;
  ashBase.position.set(-0.04, centerTopY + 0.03, 0.04);
  ashBase.material = chromeMat;
  tagPickable(ashBase, uid, 'ashtray', 'Cinzeiro de Metal');
  const ashRim = reg(MeshBuilder.CreateTorus(`sr_ashr_${uid}`, { diameter: 0.138, thickness: 0.016, tessellation: 22 }, scene));
  ashRim.parent = ashBase;
  ashRim.position.set(0, 0.026, 0);
  ashRim.material = chromeMat;
  ashRim.isPickable = false;
  const ashInner = reg(MeshBuilder.CreateCylinder(`sr_ashi_${uid}`, { diameter: 0.105, height: 0.01, tessellation: 18 }, scene));
  ashInner.parent = ashBase;
  ashInner.position.set(0, 0.028, 0);
  ashInner.material = innerDarkMat;
  ashInner.isPickable = false;

  // 5c. On RIGHT Sony speaker (topY = 0.926)
  const rightTopY = counterTopY + 0.37;
  // Second black TV remote
  const remote2 = addBox(`sr_r2_${uid}`, -0.35, rightTopY + 0.014, 0.01, 0.06, 0.026, 0.2, remoteMat, 'remote', 'Controle da TV');
  remote2.rotation.y = 0.22;

  // Thick vintage hardcover book (aged cream pages + brown leather cover)
  const book = addBox(`sr_bkp_${uid}`, -0.58, rightTopY + 0.032, 0.01, 0.28, 0.062, 0.23, bookPagesMat, 'book', 'Livro Antigo');
  book.rotation.y = -0.14;
  const bookTopCov = reg(MeshBuilder.CreateBox(`sr_bkt_${uid}`, { width: 0.295, height: 0.01, depth: 0.242 }, scene));
  bookTopCov.parent = book;
  bookTopCov.position.set(0, 0.032, 0);
  bookTopCov.material = bookCoverMat;
  bookTopCov.isPickable = false;
  const bookBotCov = reg(MeshBuilder.CreateBox(`sr_bkb_${uid}`, { width: 0.295, height: 0.01, depth: 0.242 }, scene));
  bookBotCov.parent = book;
  bookBotCov.position.set(0, -0.032, 0);
  bookBotCov.material = bookCoverMat;
  bookBotCov.isPickable = false;

  // White ruffled crochet / lace doily draped over the vintage book!
  const doily = reg(MeshBuilder.CreateSphere(`sr_dl_${uid}`, { diameter: 0.23, segments: 12 }, scene));
  doily.parent = book;
  doily.position.set(0.01, 0.065, 0.01);
  doily.scaling.set(1.15, 0.34, 0.92);
  doily.material = whiteClothMat;
  tagPickable(doily, uid, 'cloth', 'Paninho Branco de Crochê');

  // 5d. On FAR-RIGHT side speaker (topY = counterTopY + 0.36 = 0.916)
  const purpleCloth = reg(MeshBuilder.CreateBox(`sr_pcloth_${uid}`, { width: 0.16, height: 0.04, depth: 0.14 }, scene));
  purpleCloth.parent = parent;
  purpleCloth.position.set(-1.06, counterTopY + 0.38, 0.05);
  purpleCloth.rotation.y = 0.32;
  purpleCloth.material = purpleClothMat;
  tagPickable(purpleCloth, uid, 'cloth', 'Paninho Roxo');

  // --- Register jumping / vibrating clutter props driven by subwoofer bass! ---
  const bounceProps: Array<{
    node: TransformNode;
    baseY: number;
    baseRx: number;
    baseRz: number;
    bounce: number;
    phase: number;
  }> = [
    { node: receipt, baseY: receipt.position.y, baseRx: receipt.rotation.x, baseRz: receipt.rotation.z, bounce: 0.055, phase: 0.2 },
    { node: coil, baseY: coil.position.y, baseRx: coil.rotation.x, baseRz: coil.rotation.z, bounce: 0.032, phase: 1.1 },
    { node: phoneCase, baseY: phoneCase.position.y, baseRx: phoneCase.rotation.x, baseRz: phoneCase.rotation.z, bounce: 0.044, phase: 0.7 },
    { node: notebook, baseY: notebook.position.y, baseRx: notebook.rotation.x, baseRz: notebook.rotation.z, bounce: 0.036, phase: 1.8 },
    { node: remote1, baseY: remote1.position.y, baseRx: remote1.rotation.x, baseRz: remote1.rotation.z, bounce: 0.058, phase: 2.3 },
    { node: whitePack, baseY: whitePack.position.y, baseRx: whitePack.rotation.x, baseRz: whitePack.rotation.z, bounce: 0.068, phase: 0.4 },
    { node: lighterBody, baseY: lighterBody.position.y, baseRx: lighterBody.rotation.x, baseRz: lighterBody.rotation.z, bounce: 0.078, phase: 1.5 },
    { node: ashBase, baseY: ashBase.position.y, baseRx: ashBase.rotation.x, baseRz: ashBase.rotation.z, bounce: 0.052, phase: 2.9 },
    { node: remote2, baseY: remote2.position.y, baseRx: remote2.rotation.x, baseRz: remote2.rotation.z, bounce: 0.050, phase: 0.9 },
    { node: book, baseY: book.position.y, baseRx: book.rotation.x, baseRz: book.rotation.z, bounce: 0.024, phase: 1.4 },
    { node: purpleCloth, baseY: purpleCloth.position.y, baseRx: purpleCloth.rotation.x, baseRz: purpleCloth.rotation.z, bounce: 0.032, phase: 2.6 },
    { node: sneakerGroup, baseY: sneakerGroup.position.y, baseRx: 0, baseRz: 0, bounce: 0.022, phase: 0.6 },
  ];

  // --- Animation State ---
  let openL = false;
  let openC = false;
  let openDR = false;
  let phoneLitTimer = 0;

  let animL = 0;
  let animC = 0;
  let animDR = 0;
  let wavePhase = 0;
  let rattleClock = 0;

  return {
    update: (dt: number) => {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      const s = Math.min(1, safeDt * 8);
      animL += ((openL ? 1 : 0) - animL) * s;
      animC += ((openC ? 1 : 0) - animC) * s;
      animDR += ((openDR ? 1 : 0) - animDR) * s;

      // Doors swing outward toward viewer (+Z)
      leftDoorPivot.rotation.y = animL * 1.6;
      centerDoorPivot.rotation.y = -animC * 1.6;
      // Right wide drawer slides smoothly forward (+Z)
      drawerPivot.position.z = frontZ + animDR * 0.34;

      const audio = sonyAudioEngine.getState();
      const activePlay = audio.power && audio.playing && audio.volume > 0;
      const pulse = activePlay ? audio.beatPulse : audio.power ? 0.05 : 0;
      const drive = activePlay ? audio.rumbleDrive : 0;

      // Real Sony woofer cone pumping excursion + scaling!
      const sc = 1 + pulse * (0.045 + (audio.bass / 100) * 0.04);
      const pumpZ = pulse * (0.008 + (audio.bass / 100) * 0.024);
      for (const w of wooferNodes) {
        w.mesh.scaling.set(sc, sc, 1);
        w.mesh.position.z = w.baseZ + (activePlay ? pumpZ : 0);
      }

      // Dynamic bass shockwave ring radiating from the giant center subwoofer
      if (activePlay) {
        wavePhase = (wavePhase + safeDt * (1.2 + drive * 1.6)) % 1;
        const ws = 0.92 + wavePhase * (0.48 + drive * 0.55);
        bassWave.scaling.set(ws, ws, ws);
        bassWave.position.z = 0.2 + wavePhase * (0.14 + drive * 0.16);
        bassWaveMat.alpha = Math.sin(wavePhase * Math.PI) * Math.min(0.45, 0.12 + drive * 0.28);
        ledMat.emissiveColor.set(0.18 + pulse * 0.35, 0.65 + pulse * 0.3, 1.0);
      } else {
        bassWaveMat.alpha = 0;
        ledMat.emissiveColor.set(
          audio.power ? 0.08 : 0.02,
          audio.power ? 0.28 : 0.02,
          audio.power ? 0.5 : 0.03
        );
      }

      // Objects physically jump, bounce & rattle on top of the Sony speakers!
      rattleClock += safeDt * 28;
      for (const p of bounceProps) {
        if (drive > 0.015) {
          const jitter = Math.abs(Math.sin(rattleClock * 0.45 + p.phase));
          const hop = drive * p.bounce * (0.45 + 0.55 * jitter);
          const targetY = p.baseY + hop;
          p.node.position.y += (targetY - p.node.position.y) * Math.min(1, safeDt * 22);
          p.node.rotation.x = p.baseRx + Math.sin(rattleClock + p.phase) * drive * 0.09;
          p.node.rotation.z = p.baseRz + Math.cos(rattleClock * 1.15 + p.phase) * drive * 0.09;
        } else {
          // Settle cleanly back to exact resting position with zero drift
          p.node.position.y += (p.baseY - p.node.position.y) * Math.min(1, safeDt * 12);
          p.node.rotation.x += (p.baseRx - p.node.rotation.x) * Math.min(1, safeDt * 12);
          p.node.rotation.z += (p.baseRz - p.node.rotation.z) * Math.min(1, safeDt * 12);
        }
      }

      // Phone screen brief glow timer
      if (phoneLitTimer > 0) {
        phoneLitTimer = Math.max(0, phoneLitTimer - safeDt);
        const glow = Math.min(1, phoneLitTimer * 2);
        phoneScreenMat.emissiveColor.set(0.26 * glow, 0.56 * glow, 0.88 * glow);
      } else {
        phoneScreenMat.emissiveColor.set(0, 0, 0);
      }
    },
    interact: (partKey?: string) => {
      switch (partKey) {
        case 'door_l':
          openL = !openL;
          return { msg: openL ? 'Porta esquerda do rack aberta!' : 'Porta esquerda do rack fechada!', sound: 'door', flag: openL };
        case 'door_c':
          openC = !openC;
          return { msg: openC ? 'Porta central do rack aberta!' : 'Porta central do rack fechada!', sound: 'door', flag: openC };
        case 'drawer_r':
          openDR = !openDR;
          return { msg: openDR ? 'Gaveta do rack aberta!' : 'Gaveta do rack fechada!', sound: 'drawer', flag: openDR };
        case 'sony':
        case 'remote':
          return {
            msg: 'Controle SONY AV SYSTEM aberto!',
            sound: 'snap',
            flag: true,
            openRemote: true,
          };
        case 'phone':
          phoneLitTimer = 2.6;
          return { msg: 'Celular rosa acendeu a tela!', sound: 'click' };
        case 'cloth':
          return { msg: 'Paninho ajeitado sobre a caixa!', sound: 'fabric' };
        case 'book':
          return { msg: 'Livro antigo apoiado na caixa de som!', sound: 'fabric' };
        case 'ashtray':
          return { msg: 'Cinzeiro de metal tilintou!', sound: 'clatter' };
        case 'paper':
          return { msg: 'Recibo "rustalina" mexido!', sound: 'fabric' };
        case 'sneakers':
          return { msg: 'Tênis guardado embaixo do rack!', sound: 'fabric' };
        case 'clutter':
          return { msg: 'Objetos em cima do som!', sound: 'click' };
        default: {
          const allOpen = openL && openC && openDR;
          openL = !allOpen;
          openC = !allOpen;
          openDR = !allOpen;
          return {
            msg: !allOpen ? 'Portas e gaveta do rack abertas!' : 'Portas e gaveta do rack fechadas!',
            sound: 'door',
            flag: !allOpen,
          };
        }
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

export function renderSonyRackPreviewDataUrl(): string {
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

  // Subtle slatted TV panel hint behind (conjunto badge!)
  ctx.fillStyle = 'rgba(180, 123, 73, 0.25)';
  ctx.fillRect(22, 8, 116, 44);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(36, 12, 88, 36);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.strokeRect(36, 12, 88, 36);

  // Floor shadow & sneakers under left side
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(14, 108, 132, 6);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(42, 102, 10, 7);
  ctx.fillRect(55, 102, 10, 7);

  // Splayed wooden legs
  ctx.strokeStyle = '#8b5e36';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(24, 92); ctx.lineTo(18, 110);
  ctx.moveTo(136, 92); ctx.lineTo(142, 110);
  ctx.stroke();

  // Warm Freijó rack body & off-white doors/drawer
  ctx.fillStyle = '#a87447';
  ctx.fillRect(14, 70, 132, 24);
  ctx.fillStyle = '#cdcec8';
  ctx.fillRect(17, 73, 36, 18);
  ctx.fillRect(55, 73, 36, 18);
  ctx.fillRect(94, 77, 49, 14);
  // Black circular ring pulls
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.6;
  [
    [49, 82],
    [60, 82],
    [118, 82],
  ].forEach(([rx, ry]) => {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 3 Sony speakers + side speaker
  const drawSpeaker = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.fillStyle = '#111215';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1d1f24';
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + h * 0.54, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 4px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SONY', x + w * 0.5, y + h * 0.57);
  };
  drawSpeaker(16, 44, 34, 26, 10);
  drawSpeaker(52, 38, 42, 32, 13);
  drawSpeaker(96, 44, 34, 26, 10);
  ctx.fillStyle = '#0f1014';
  ctx.fillRect(132, 46, 14, 24);

  // Tiny pink phone, silver ashtray, white doily accents
  ctx.fillStyle = '#f472b6';
  ctx.fillRect(28, 41, 10, 3);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(80, 34, 10, 4);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(102, 39, 18, 5);

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 68, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CONJUNTO TV', 10, 14);

  return c.toDataURL('image/png');
}
