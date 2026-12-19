import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
  VertexData,
} from '@babylonjs/core';

export const GRANITE_TABLE_ID = 'granite_dining_table';
export const WHITE_CHAIR_ID = 'white_tubular_chair';

export const GRANITE_TABLE_SIZE = 0.90;
export const GRANITE_TABLE_TOP_Y = 0.75;
export const CHAIR_SNAP_DISTANCE = 0.44; // tucks checkered cushion cleanly under all 4 sides!

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

class BoxBuilder {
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
      v: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]];
      shade: number;
    }[] = [
      { n: [0, 0, 1], v: [[cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]], shade: 1.0 },
      { n: [0, 0, -1], v: [[cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz]], shade: 0.82 },
      { n: [1, 0, 0], v: [[cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz]], shade: 0.92 },
      { n: [-1, 0, 0], v: [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz]], shade: 0.88 },
      { n: [0, 1, 0], v: [[cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz]], shade: 1.05 },
      { n: [0, -1, 0], v: [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]], shade: 0.72 },
    ];

    for (const f of faces) {
      const base = this.positions.length / 3;
      const cr = Math.min(1, r * f.shade);
      const cg = Math.min(1, g * f.shade);
      const cb = Math.min(1, b * f.shade);
      for (const vert of f.v) {
        this.positions.push(vert[0], vert[1], vert[2]);
        this.normals.push(f.n[0], f.n[1], f.n[2]);
        this.colors.push(cr, cg, cb, 1);
      }
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  public build(name: string, scene: Scene, material: StandardMaterial): Mesh {
    const mesh = new Mesh(name, scene);
    const vd = new VertexData();
    vd.positions = this.positions;
    vd.normals = this.normals;
    vd.colors = this.colors;
    vd.indices = this.indices;
    vd.applyToMesh(mesh, false);
    mesh.material = material;
    mesh.refreshBoundingInfo();
    return mesh;
  }
}

export interface StaticSubMeshHandle {
  dispose: () => void;
}

/** Deterministic PRNG so granite texture stays identical across spawns */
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

/** Procedural high-detail mottled gray granite texture matching user photo */
function createGraniteTexture(scene: Scene, name: string): DynamicTexture {
  const size = 512;
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const rnd = mulberry32(71042);

  // Neutral cool gray stone base
  ctx.fillStyle = '#8b8e93';
  ctx.fillRect(0, 0, size, size);

  // Soft mineral blotches
  for (let i = 0; i < 650; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 6 + rnd() * 24;
    const v = 95 + Math.floor(rnd() * 115);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 3},${0.16 + rnd() * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.55 + rnd() * 0.7), rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp dark charcoal speckles (authentic Brazilian "Cinza Andorinha / Corumbá" granite)
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const w = 1.5 + rnd() * 4.5;
    const h = 1.2 + rnd() * 3.8;
    const dark = rnd() > 0.42;
    const v = dark ? 35 + Math.floor(rnd() * 48) : 205 + Math.floor(rnd() * 45);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 2},${0.4 + rnd() * 0.45})`;
    ctx.fillRect(x, y, w, h);
  }

  // Subtle polished stone micro-veins
  ctx.strokeStyle = 'rgba(225,230,236,0.22)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    let x = rnd() * size;
    let y = rnd() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rnd() - 0.5) * 90;
      y += (rnd() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  tex.update();
  return tex;
}

/** Authentic fine black-and-white checkered fabric cushion texture matching user photo */
function createCheckeredCushionTexture(scene: Scene, name: string): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const cell = 6;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const ix = Math.floor(x / cell);
      const iy = Math.floor(y / cell);
      const even = (ix + iy) % 2 === 0;
      ctx.fillStyle = even ? '#e6e8ec' : '#30343b';
      ctx.fillRect(x, y, cell, cell);
      // Slight woven linen grain
      ctx.fillStyle = even ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, y, cell, 1);
    }
  }
  tex.update();
  return tex;
}

const WHITE_TUBE = '#eef2f6';
const WHITE_CAP = '#cbd5e1';

/** Builds a smooth cylinder strut between two 3D points */
function createStrut(
  name: string,
  scene: Scene,
  a: Vector3,
  b: Vector3,
  diameter: number,
  mat: StandardMaterial,
  parent: Mesh,
  uid: string,
  furnitureId: string
): Mesh {
  const mesh = MeshBuilder.CreateTube(name, { path: [a, b], radius: diameter * 0.5, tessellation: 10, cap: Mesh.CAP_ALL }, scene);
  mesh.parent = parent;
  mesh.material = mat;
  mesh.isPickable = true;
  mesh.metadata = { furnitureUid: uid, furnitureId };
  return mesh;
}

// ============================================================
// 1. MESA DE GRANITO CINZA (Granite Square Dining Table)
// ============================================================

export function buildGraniteTableTemplateMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  const s = GRANITE_TABLE_SIZE;
  // Tabletop silhouette (clean, zero helmet / pink stand / green cloth!)
  b.addBox(0, GRANITE_TABLE_TOP_Y - 0.018, 0, s, 0.036, s, '#8b8e93');
  // Central white tubular pedestal collar & hub
  b.addBox(0, GRANITE_TABLE_TOP_Y - 0.06, 0, 0.22, 0.04, 0.22, WHITE_TUBE);
  b.addBox(0, 0.58, 0, 0.1, 0.24, 0.1, WHITE_TUBE);
  // 4 splayed foot placeholders for accurate bounding box
  b.addBox(0.28, 0.02, 0.28, 0.05, 0.04, 0.05, WHITE_CAP);
  b.addBox(-0.28, 0.02, 0.28, 0.05, 0.04, 0.05, WHITE_CAP);
  b.addBox(0.28, 0.02, -0.28, 0.05, 0.04, 0.05, WHITE_CAP);
  b.addBox(-0.28, 0.02, -0.28, 0.05, 0.04, 0.05, WHITE_CAP);
  return b.build('tpl_granite_dining_table', scene, material);
}

export function buildGraniteTableCarcassMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  // Small mounting plate under the stone top (the real granite slab & white tubular flared legs are attached separately for crisp smoothness!)
  b.addBox(0, GRANITE_TABLE_TOP_Y - 0.046, 0, 0.34, 0.02, 0.34, '#d8dee6');
  return b.build('tpl_granite_dining_carcass', scene, material);
}

export function attachGraniteTableParts(
  parent: Mesh,
  scene: Scene,
  uid: string,
  furnitureId: string
): StaticSubMeshHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  const graniteTex = createGraniteTexture(scene, `granite_tex_${uid}`);
  const graniteMat = new StandardMaterial(`granite_mat_${uid}`, scene);
  graniteMat.diffuseTexture = graniteTex;
  graniteMat.specularColor = new Color3(0.45, 0.45, 0.48);
  graniteMat.specularPower = 38;
  disposables.push(graniteTex, graniteMat);

  const whiteMat = new StandardMaterial(`granite_leg_mat_${uid}`, scene);
  whiteMat.diffuseColor = new Color3(0.95, 0.96, 0.98);
  whiteMat.specularColor = new Color3(0.42, 0.44, 0.48);
  whiteMat.specularPower = 48;
  disposables.push(whiteMat);

  const capMat = new StandardMaterial(`granite_cap_mat_${uid}`, scene);
  capMat.diffuseColor = new Color3(0.8, 0.83, 0.87);
  disposables.push(capMat);

  // Clean square granite slab (0.90m × 0.90m × 0.036m)
  const slab = MeshBuilder.CreateBox(
    `granite_top_${uid}`,
    { width: GRANITE_TABLE_SIZE, height: 0.036, depth: GRANITE_TABLE_SIZE },
    scene
  );
  slab.parent = parent;
  slab.position.set(0, GRANITE_TABLE_TOP_Y - 0.018, 0);
  slab.material = graniteMat;
  slab.isPickable = true;
  slab.receiveShadows = true;
  slab.metadata = { furnitureUid: uid, furnitureId };
  disposables.push(slab);

  // Subtle central white tubular pedestal hub (matching the photo!)
  const hub = MeshBuilder.CreateCylinder(
    `granite_hub_${uid}`,
    { height: 0.14, diameter: 0.088, tessellation: 14 },
    scene
  );
  hub.parent = parent;
  hub.position.set(0, GRANITE_TABLE_TOP_Y - 0.125, 0);
  hub.material = whiteMat;
  hub.isPickable = true;
  hub.metadata = { furnitureUid: uid, furnitureId };
  disposables.push(hub);

  const collar = MeshBuilder.CreateCylinder(
    `granite_collar_${uid}`,
    { height: 0.025, diameter: 0.15, tessellation: 14 },
    scene
  );
  collar.parent = parent;
  collar.position.set(0, GRANITE_TABLE_TOP_Y - 0.068, 0);
  collar.material = whiteMat;
  collar.isPickable = true;
  collar.metadata = { furnitureUid: uid, furnitureId };
  disposables.push(collar);

  // 4 splayed white angled tubular legs radiating outward from the center hub!
  // Keeps all 4 sides open so chairs slide neatly beneath the granite top!
  const topR = 0.052;
  const botR = 0.285;
  const yHub = GRANITE_TABLE_TOP_Y - 0.14;
  const signs: Array<[number, number]> = [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];
  signs.forEach(([sx, sz], i) => {
    const legTop = new Vector3(sx * topR, yHub, sz * topR);
    const legBot = new Vector3(sx * botR, 0.015, sz * botR);
    disposables.push(
      createStrut(`granite_leg_${uid}_${i}`, scene, legTop, legBot, 0.036, whiteMat, parent, uid, furnitureId)
    );
    // Upper horizontal support arm toward corner underside
    const armEnd = new Vector3(sx * 0.26, GRANITE_TABLE_TOP_Y - 0.044, sz * 0.26);
    disposables.push(
      createStrut(`granite_arm_${uid}_${i}`, scene, new Vector3(sx * 0.04, GRANITE_TABLE_TOP_Y - 0.064, sz * 0.04), armEnd, 0.026, whiteMat, parent, uid, furnitureId)
    );
    // Subtle rubber foot cap
    const cap = MeshBuilder.CreateCylinder(
      `granite_cap_${uid}_${i}`,
      { height: 0.026, diameter: 0.044, tessellation: 10 },
      scene
    );
    cap.parent = parent;
    cap.position.set(sx * botR, 0.013, sz * botR);
    cap.material = capMat;
    cap.isPickable = false;
    disposables.push(cap);
  });

  return {
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function renderGraniteTablePreviewDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 120;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, 0, 120);
  bg.addColorStop(0, '#334155');
  bg.addColorStop(1, '#1e293b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 120);

  // Flared white tubular legs (center X-base)
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(80, 56); ctx.lineTo(44, 102);
  ctx.moveTo(80, 56); ctx.lineTo(116, 102);
  ctx.moveTo(80, 56); ctx.lineTo(60, 96);
  ctx.moveTo(80, 56); ctx.lineTo(100, 96);
  ctx.stroke();

  // Central hub
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(72, 46, 16, 18);

  // Mottled gray granite square tabletop (perspective diamond!)
  ctx.fillStyle = '#94989e';
  ctx.beginPath();
  ctx.moveTo(80, 26);
  ctx.lineTo(136, 44);
  ctx.lineTo(80, 62);
  ctx.lineTo(24, 44);
  ctx.closePath();
  ctx.fill();
  // Edge thickness
  ctx.fillStyle = '#646970';
  ctx.beginPath();
  ctx.moveTo(24, 44);
  ctx.lineTo(80, 62);
  ctx.lineTo(80, 67);
  ctx.lineTo(24, 49);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(136, 44);
  ctx.lineTo(80, 62);
  ctx.lineTo(80, 67);
  ctx.lineTo(136, 49);
  ctx.closePath();
  ctx.fill();

  // Speckles on top
  const rnd = mulberry32(99);
  for (let i = 0; i < 120; i++) {
    const px = 40 + rnd() * 80;
    const py = 33 + rnd() * 22;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(30,35,40,0.45)' : 'rgba(240,245,250,0.5)';
    ctx.fillRect(px, py, 2, 2);
  }

  ctx.fillStyle = 'rgba(15,23,42,0.86)';
  ctx.fillRect(6, 5, 58, 13);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.fillText('GRANITO', 10, 14);

  return c.toDataURL('image/png');
}

// ============================================================
// 2. CADEIRA TUBULAR BRANCA C/ ASSENTO XADREZ (Clean, Separate!)
// ============================================================
// Local orientation: front faces +Z, backrest sits at -Z.

export function buildWhiteChairTemplateMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  // Padded checkered seat cushion silhouette
  b.addBox(0, 0.45, 0.01, 0.40, 0.04, 0.40, '#6e727a');
  // 4 tubular leg silhouette anchors
  b.addBox(0.18, 0.22, 0.19, 0.03, 0.44, 0.03, WHITE_TUBE);
  b.addBox(-0.18, 0.22, 0.19, 0.03, 0.44, 0.03, WHITE_TUBE);
  b.addBox(0.18, 0.44, -0.19, 0.03, 0.88, 0.03, WHITE_TUBE);
  b.addBox(-0.18, 0.44, -0.19, 0.03, 0.88, 0.03, WHITE_TUBE);
  // Top backrest rail
  b.addBox(0, 0.87, -0.22, 0.38, 0.03, 0.03, WHITE_TUBE);
  return b.build('tpl_white_tubular_chair', scene, material);
}

export function buildWhiteChairCarcassMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  // Subtle seat bottom support plate under cushion
  b.addBox(0, 0.425, 0.0, 0.35, 0.015, 0.35, '#e2e8f0');
  return b.build('tpl_white_tubular_chair_carcass', scene, material);
}

export function attachWhiteChairParts(
  parent: Mesh,
  scene: Scene,
  uid: string,
  furnitureId: string
): StaticSubMeshHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  const whiteMat = new StandardMaterial(`wchair_frame_mat_${uid}`, scene);
  whiteMat.diffuseColor = new Color3(0.95, 0.96, 0.98);
  whiteMat.specularColor = new Color3(0.45, 0.48, 0.52);
  whiteMat.specularPower = 52;
  disposables.push(whiteMat);

  const cushionTex = createCheckeredCushionTexture(scene, `wchair_tex_${uid}`);
  const cushionMat = new StandardMaterial(`wchair_cush_mat_${uid}`, scene);
  cushionMat.diffuseTexture = cushionTex;
  cushionMat.specularColor = new Color3(0.12, 0.12, 0.12);
  disposables.push(cushionTex, cushionMat);

  const capMat = new StandardMaterial(`wchair_cap_mat_${uid}`, scene);
  capMat.diffuseColor = new Color3(0.78, 0.82, 0.86);
  disposables.push(capMat);

  // Checkered padded square seat cushion (y = 0.45m, 0.40m × 0.40m)
  const seat = MeshBuilder.CreateBox(
    `wchair_seat_${uid}`,
    { width: 0.4, height: 0.038, depth: 0.4 },
    scene
  );
  seat.parent = parent;
  seat.position.set(0, 0.45, 0.01);
  seat.material = cushionMat;
  seat.isPickable = true;
  seat.receiveShadows = true;
  seat.metadata = { furnitureUid: uid, furnitureId };
  disposables.push(seat);

  const tubeDia = 0.025;
  const wireDia = 0.011;
  const hw = 0.185;

  // Front tubular legs (slight forward splay)
  [-hw, hw].forEach((sx, i) => {
    const fTop = new Vector3(sx, 0.43, 0.165);
    const fBot = new Vector3(sx, 0.012, 0.2);
    disposables.push(createStrut(`wc_fl_${uid}_${i}`, scene, fTop, fBot, tubeDia, whiteMat, parent, uid, furnitureId));

    // Rear upright legs sweeping seamlessly into slight-reclined backrest!
    const rBot = new Vector3(sx, 0.012, -0.205);
    const rMid = new Vector3(sx, 0.43, -0.175);
    const rTop = new Vector3(sx, 0.88, -0.235);
    disposables.push(createStrut(`wc_rl_${uid}_${i}`, scene, rBot, rMid, tubeDia, whiteMat, parent, uid, furnitureId));
    disposables.push(createStrut(`wc_bu_${uid}_${i}`, scene, rMid, rTop, tubeDia, whiteMat, parent, uid, furnitureId));

    // Side frame under seat & lower bracing strut
    disposables.push(
      createStrut(`wc_sr_${uid}_${i}`, scene, new Vector3(sx, 0.43, 0.165), new Vector3(sx, 0.43, -0.175), 0.022, whiteMat, parent, uid, furnitureId)
    );
    disposables.push(
      createStrut(`wc_br_${uid}_${i}`, scene, new Vector3(sx, 0.19, 0.185), new Vector3(sx, 0.19, -0.19), 0.018, whiteMat, parent, uid, furnitureId)
    );

    // Subtle rubber floor caps
    [fBot, rBot].forEach((pt, j) => {
      const cap = MeshBuilder.CreateCylinder(`wc_cap_${uid}_${i}_${j}`, { height: 0.02, diameter: 0.03, tessellation: 10 }, scene);
      cap.parent = parent;
      cap.position.set(pt.x, 0.01, pt.z);
      cap.material = capMat;
      cap.isPickable = false;
      disposables.push(cap);
    });
  });

  // Backrest top rail + crisp white wire GRID (matching right chair in photo, ZERO green bag!)
  const zAtY = (y: number) => -0.175 + ((y - 0.43) / (0.88 - 0.43)) * (-0.235 - -0.175);

  // Top thick rail + 3 horizontal wire bars
  disposables.push(
    createStrut(`wc_btop_${uid}`, scene, new Vector3(-hw, 0.88, zAtY(0.88)), new Vector3(hw, 0.88, zAtY(0.88)), tubeDia, whiteMat, parent, uid, furnitureId)
  );
  [0.79, 0.72, 0.65].forEach((hy, idx) => {
    disposables.push(
      createStrut(`wc_hwire_${uid}_${idx}`, scene, new Vector3(-hw, hy, zAtY(hy)), new Vector3(hw, hy, zAtY(hy)), wireDia, whiteMat, parent, uid, furnitureId)
    );
  });

  // 5 vertical wire bars inside upper backrest frame
  [-0.12, -0.06, 0, 0.06, 0.12].forEach((vx, idx) => {
    disposables.push(
      createStrut(`wc_vwire_${uid}_${idx}`, scene, new Vector3(vx, 0.65, zAtY(0.65)), new Vector3(vx, 0.88, zAtY(0.88)), wireDia, whiteMat, parent, uid, furnitureId)
    );
  });

  // Front & rear under-seat rails
  disposables.push(
    createStrut(`wc_frail_${uid}`, scene, new Vector3(-hw, 0.43, 0.165), new Vector3(hw, 0.43, 0.165), 0.02, whiteMat, parent, uid, furnitureId)
  );
  disposables.push(
    createStrut(`wc_rrail_${uid}`, scene, new Vector3(-hw, 0.43, -0.175), new Vector3(hw, 0.43, -0.175), 0.02, whiteMat, parent, uid, furnitureId)
  );

  return {
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function renderWhiteChairPreviewDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 120;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, 0, 120);
  bg.addColorStop(0, '#334155');
  bg.addColorStop(1, '#1e293b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 120);

  // Backrest wire grid
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(58, 20); ctx.lineTo(102, 20);
  ctx.moveTo(58, 20); ctx.lineTo(54, 102);
  ctx.moveTo(102, 20); ctx.lineTo(106, 102);
  ctx.stroke();

  ctx.lineWidth = 1.8;
  [30, 38, 46].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(58, y); ctx.lineTo(102, y);
    ctx.stroke();
  });
  [68, 76, 84, 92].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 20); ctx.lineTo(x, 46);
    ctx.stroke();
  });

  // Checkered seat cushion
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(56, 60);
  ctx.lineTo(104, 60);
  ctx.lineTo(114, 72);
  ctx.lineTo(46, 72);
  ctx.closePath();
  ctx.clip();
  for (let y = 58; y < 74; y += 4) {
    for (let x = 44; x < 116; x += 4) {
      ctx.fillStyle = (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 ? '#e5e7eb' : '#374151';
      ctx.fillRect(x, y, 4, 4);
    }
  }
  ctx.restore();

  // Front legs
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(50, 72); ctx.lineTo(48, 106);
  ctx.moveTo(110, 72); ctx.lineTo(112, 106);
  ctx.stroke();

  ctx.fillStyle = 'rgba(15,23,42,0.86)';
  ctx.fillRect(6, 5, 58, 13);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.fillText('ENCAIXA', 10, 14);

  return c.toDataURL('image/png');
}
