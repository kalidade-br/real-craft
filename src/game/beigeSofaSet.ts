import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  VertexData,
} from '@babylonjs/core';

export const BEIGE_SOFA_ID = 'sofa_capa_bege_verde';
export const BEIGE_SOFA_IDS = new Set<string>([BEIGE_SOFA_ID]);

export const SOFA_W = 2.18;
export const SOFA_D = 0.94;
export const SOFA_H = 0.88;

export interface BeigeSofaHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'fabric' | 'click';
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
  mesh.metadata = { furnitureUid: uid, furnitureId: BEIGE_SOFA_ID, partKey, partLabel };
}

/** Soft warm sand/cream-beige elastic slipcover fabric texture with subtle tension folds */
function createBeigeSlipcoverTexture(scene: Scene, uid: string, wrinkled: boolean): DynamicTexture {
  const S = 512;
  const tex = new DynamicTexture(`bs_fab_${wrinkled ? 'w' : 's'}_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(wrinkled ? 13901 : 48201);

  // Warm cream-beige base matching photo!
  ctx.fillStyle = '#c8baa3';
  ctx.fillRect(0, 0, S, S);

  // Fine knitted elastic weave grain
  ctx.fillStyle = 'rgba(110,96,76,0.045)';
  for (let y = 0; y < S; y += 3) {
    ctx.fillRect(0, y, S, 1);
  }
  ctx.fillStyle = 'rgba(255,248,236,0.035)';
  for (let x = 0; x < S; x += 4) {
    ctx.fillRect(x, 0, 1, S);
  }

  // Soft tonal fabric clouds
  for (let i = 0; i < 65; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const rx = 34 + rnd() * 72;
    const ry = 18 + rnd() * 44;
    const light = rnd() > 0.5;
    ctx.fillStyle = light ? 'rgba(226,214,194,0.16)' : 'rgba(148,132,109,0.14)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rnd() - 0.5) * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Realistic soft slipcover tension creases (stronger on the seat cushion!)
  const count = wrinkled ? 22 : 10;
  for (let i = 0; i < count; i++) {
    const x0 = rnd() * S;
    const y0 = rnd() * S;
    const len = 70 + rnd() * 140;
    const ang = (rnd() - 0.5) * 1.4;
    ctx.save();
    ctx.translate(x0, y0);
    ctx.rotate(ang);
    ctx.strokeStyle = `rgba(116,101,80,${wrinkled ? 0.24 : 0.13})`;
    ctx.lineWidth = wrinkled ? 4 + rnd() * 5 : 3 + rnd() * 3;
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.quadraticCurveTo(0, (rnd() - 0.5) * 24, len * 0.5, 0);
    ctx.stroke();

    ctx.strokeStyle = `rgba(244,236,222,${wrinkled ? 0.22 : 0.12})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, -4);
    ctx.quadraticCurveTo(0, (rnd() - 0.5) * 24 - 4, len * 0.5, -4);
    ctx.stroke();
    ctx.restore();
  }

  tex.update();
  return tex;
}

/** Dark forest-green woven cushion texture matching the photo's pillow */
function createGreenPillowTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`bs_gp_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(99123);

  ctx.fillStyle = '#1f3e31';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, S, 1.5);
  }
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(54,96,76,0.16)' : 'rgba(12,26,20,0.18)';
    ctx.beginPath();
    ctx.ellipse(rnd() * S, rnd() * S, 20 + rnd() * 34, 8 + rnd() * 14, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  tex.update();
  return tex;
}

/** Deforms a subdivided box into a soft, plush upholstered cushion or wrinkled sofa part */
function createSoftBox(
  name: string,
  scene: Scene,
  width: number,
  height: number,
  depth: number,
  subdivs: number,
  roundness: number,
  wrinkleAmp: number,
  seed: number
): Mesh {
  const raw = MeshBuilder.CreateBox(`${name}_base`, { width, height, depth }, scene);
  // Use a subdivided ground-like sphere/box approximation via tessellated cube mapping
  raw.dispose();

  const mesh = MeshBuilder.CreateSphere(
    name,
    { diameterX: width, diameterY: height, diameterZ: depth, segments: subdivs },
    scene
  );
  const pos = mesh.getVerticesData('position');
  if (pos) {
    const hx = width * 0.5;
    const hy = height * 0.5;
    const hz = depth * 0.5;
    for (let i = 0; i < pos.length; i += 3) {
      // Superellipsoid-style shaping: keeps clean flat sofa faces while softening edges!
      const nx = pos[i] / Math.max(0.001, hx);
      const ny = pos[i + 1] / Math.max(0.001, hy);
      const nz = pos[i + 2] / Math.max(0.001, hz);
      const p = roundness; // higher = boxier with soft rounded corners
      const sx = Math.sign(nx) * Math.pow(Math.abs(nx), 1 / p);
      const sy = Math.sign(ny) * Math.pow(Math.abs(ny), 1 / p);
      const sz = Math.sign(nz) * Math.pow(Math.abs(nz), 1 / p);

      let x = sx * hx;
      let y = sy * hy;
      let z = sz * hz;

      if (wrinkleAmp > 0) {
        const w1 = Math.sin(x * 13 + z * 9 + seed) * Math.cos(z * 11 - x * 7 + seed);
        const w2 = Math.sin(x * 23 - z * 16 + seed * 1.4);
        // Stronger creases on top & front surfaces
        const topMask = Math.max(0, sy * 0.7 + 0.35);
        y += (w1 * 0.65 + w2 * 0.35) * wrinkleAmp * topMask;
        z += w1 * wrinkleAmp * 0.25;
      }

      pos[i] = x;
      pos[i + 1] = y;
      pos[i + 2] = z;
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

export function buildBeigeSofaTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Base deck
  b.addBox(0, 0.26, 0.04, SOFA_W, 0.38, SOFA_D - 0.08, '#c8baa3');
  // Left & Right armrests
  b.addBox(SOFA_W * 0.5 - 0.11, 0.38, 0.02, 0.22, 0.62, SOFA_D - 0.06, '#c8baa3');
  b.addBox(-SOFA_W * 0.5 + 0.11, 0.38, 0.02, 0.22, 0.62, SOFA_D - 0.06, '#c8baa3');
  // Backrest
  b.addBox(0, 0.64, -SOFA_D * 0.5 + 0.15, SOFA_W, 0.48, 0.28, '#c8baa3');
  // Single dark green pillow silhouette
  b.addBox(0.28, 0.58, -0.14, 0.38, 0.34, 0.12, '#1f3e31');
  return b.toMesh('tpl_sofa_capa_bege_verde', scene, material);
}

export function buildBeigeSofaCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.22, 0, SOFA_W - 0.36, 0.26, SOFA_D - 0.36, '#baa990');
  return b.toMesh('carcass_sofa_capa_bege_verde', scene, material);
}

// =========================================================================
// FULL DETAILED SOFA + SINGLE GREEN PILLOW
// =========================================================================

export function attachBeigeSofaParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): BeigeSofaHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const smoothBeigeTex = reg(createBeigeSlipcoverTexture(scene, uid, false));
  const smoothBeigeMat = reg(new StandardMaterial(`bs_sm_${uid}`, scene));
  smoothBeigeMat.diffuseTexture = smoothBeigeTex;
  smoothBeigeMat.specularColor = new Color3(0.08, 0.075, 0.065);
  smoothBeigeMat.specularPower = 14;

  const wrinkledBeigeTex = reg(createBeigeSlipcoverTexture(scene, uid, true));
  const wrinkledBeigeMat = reg(new StandardMaterial(`bs_wr_${uid}`, scene));
  wrinkledBeigeMat.diffuseTexture = wrinkledBeigeTex;
  wrinkledBeigeMat.specularColor = new Color3(0.09, 0.08, 0.07);
  wrinkledBeigeMat.specularPower = 14;

  const woodFootMat = reg(new StandardMaterial(`bs_ft_${uid}`, scene));
  woodFootMat.diffuseColor = new Color3(0.42, 0.27, 0.16);
  woodFootMat.specularColor = new Color3(0.18, 0.14, 0.1);

  const greenPillowTex = reg(createGreenPillowTexture(scene, uid));
  const greenPillowMat = reg(new StandardMaterial(`bs_gp_${uid}`, scene));
  greenPillowMat.diffuseTexture = greenPillowTex;
  greenPillowMat.specularColor = new Color3(0.06, 0.08, 0.06);
  greenPillowMat.specularPower = 10;

  // --- 1. Four short tapered warm-brown wooden feet (exact photo match!) ---
  const footX = SOFA_W * 0.5 - 0.16;
  const footZ = SOFA_D * 0.5 - 0.15;
  [
    [footX, footZ],
    [-footX, footZ],
    [footX, -footZ],
    [-footX, -footZ],
  ].forEach(([fx, fz], i) => {
    const foot = reg(
      MeshBuilder.CreateCylinder(
        `bs_f_${uid}_${i}`,
        { diameterTop: 0.072, diameterBottom: 0.048, height: 0.09, tessellation: 12 },
        scene
      )
    );
    foot.parent = parent;
    foot.position.set(fx, 0.045, fz);
    foot.material = woodFootMat;
    foot.isPickable = false;
  });

  // --- 2. Main lower apron/base covered by smooth beige slipcover ---
  const baseBody = reg(
    MeshBuilder.CreateBox(
      `bs_base_${uid}`,
      { width: SOFA_W - 0.04, height: 0.28, depth: SOFA_D - 0.06 },
      scene
    )
  );
  baseBody.parent = parent;
  baseBody.position.set(0, 0.215, 0.0);
  baseBody.material = smoothBeigeMat;
  tagPickable(baseBody, uid, 'sofa', 'Sofá Bege c/ Capa');

  // --- 3. Plush rounded boxy side armrests (+X left, -X right) ---
  [-1, 1].forEach((side, i) => {
    const arm = reg(createSoftBox(`bs_arm_${uid}_${i}`, scene, 0.26, 0.62, SOFA_D - 0.03, 18, 3.2, 0.008, i * 3.1));
    arm.parent = parent;
    arm.position.set(side * (SOFA_W * 0.5 - 0.13), 0.39, 0.01);
    arm.material = smoothBeigeMat;
    tagPickable(arm, uid, 'sofa', 'Braço do Sofá Bege');
  });

  // --- 4. Deep, comfy slightly-wrinkled seat cushion deck (3-seater!) ---
  const seatDeck = reg(createSoftBox(`bs_seat_${uid}`, scene, SOFA_W - 0.42, 0.20, 0.66, 22, 3.0, 0.014, 1.7));
  seatDeck.parent = parent;
  seatDeck.position.set(0, 0.365, 0.12);
  seatDeck.material = wrinkledBeigeMat;
  tagPickable(seatDeck, uid, 'sofa', 'Assento do Sofá Bege');

  // Front soft rolled cushion lip along front edge (+Z)
  const frontRoll = reg(createSoftBox(`bs_fr_${uid}`, scene, SOFA_W - 0.44, 0.16, 0.16, 16, 2.2, 0.008, 4.2));
  frontRoll.parent = parent;
  frontRoll.position.set(0, 0.355, 0.39);
  frontRoll.material = smoothBeigeMat;
  tagPickable(frontRoll, uid, 'sofa', 'Assento do Sofá Bege');

  // --- 5. Thick rounded reclining backrest wrapped in beige elastic slipcover ---
  const backMain = reg(createSoftBox(`bs_bk_${uid}`, scene, SOFA_W - 0.06, 0.56, 0.28, 22, 2.8, 0.012, 6.4));
  backMain.parent = parent;
  backMain.position.set(0, 0.61, -SOFA_D * 0.5 + 0.16);
  backMain.rotation.x = -0.1;
  backMain.material = wrinkledBeigeMat;
  tagPickable(backMain, uid, 'sofa', 'Encosto do Sofá Bege');

  // Soft back outer skirt for clean 360-degree view
  const backSkirt = reg(
    MeshBuilder.CreateBox(
      `bs_bks_${uid}`,
      { width: SOFA_W - 0.04, height: 0.72, depth: 0.08 },
      scene
    )
  );
  backSkirt.parent = parent;
  backSkirt.position.set(0, 0.44, -SOFA_D * 0.5 + 0.05);
  backSkirt.material = smoothBeigeMat;
  tagPickable(backSkirt, uid, 'sofa', 'Sofá Bege c/ Capa');

  // --- 6. SINGLE dark forest-green throw pillow (NO clutter, ONLY the green pillow!) ---
  const pillowPivot = reg(new TransformNode(`bs_pp_${uid}`, scene));
  pillowPivot.parent = parent;
  pillowPivot.position.set(0.28, 0.46, -0.13);

  const pillow = reg(createSoftBox(`bs_pil_${uid}`, scene, 0.42, 0.36, 0.14, 16, 1.8, 0.008, 8.9));
  pillow.parent = pillowPivot;
  pillow.position.set(0, 0.16, 0.01);
  pillow.rotation.set(-0.24, -0.12, 0.04);
  pillow.material = greenPillowMat;
  tagPickable(pillow, uid, 'pillow', 'Travesseiro Verde');

  // --- Subtle fluff animation on the green pillow ---
  let fluffAnim = 0;

  return {
    update: (dt: number) => {
      const cdt = Math.min(0.05, Math.max(0, dt));
      if (fluffAnim > 0) {
        fluffAnim = Math.max(0, fluffAnim - cdt * 3.0);
        const s = Math.sin(fluffAnim * Math.PI);
        pillowPivot.position.y = 0.46 + s * 0.032;
        pillow.scaling.set(1 + s * 0.06, 1 - s * 0.04, 1 + s * 0.08);
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'pillow') {
        fluffAnim = 1;
        return { msg: 'Travesseiro verde fofinho!', sound: 'fabric' };
      }
      return { msg: 'Sentado no sofá bege!', sound: 'click' };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2D CATALOG PREVIEW
// =========================================================================

export function renderBeigeSofaPreviewDataUrl(): string {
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
  ctx.fillRect(18, 96, 124, 6);

  // Tapered wooden feet
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(28, 90, 9, 9);
  ctx.fillRect(123, 90, 9, 9);

  // Backrest
  ctx.fillStyle = '#b9aa92';
  ctx.beginPath();
  ctx.roundRect(22, 34, 116, 40, 10);
  ctx.fill();

  // Seat deck & subtle fabric folds
  ctx.fillStyle = '#cbbca5';
  ctx.fillRect(28, 56, 104, 24);
  ctx.strokeStyle = 'rgba(116,101,80,0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(46, 66);
  ctx.quadraticCurveTo(72, 62, 104, 68);
  ctx.stroke();

  // Lower skirt base
  ctx.fillStyle = '#c1b29b';
  ctx.fillRect(20, 72, 120, 20);

  // Soft side armrests
  ctx.fillStyle = '#d3c5ae';
  ctx.beginPath();
  ctx.roundRect(16, 48, 22, 44, 7);
  ctx.roundRect(122, 48, 22, 44, 7);
  ctx.fill();

  // Single dark forest-green throw pillow!
  ctx.fillStyle = '#1f3e31';
  ctx.beginPath();
  ctx.roundRect(82, 42, 30, 26, 6);
  ctx.fill();
  ctx.strokeStyle = '#335c4a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(85, 45, 24, 20);

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 58, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('SOFÁ BEGE', 10, 14);

  return c.toDataURL('image/png');
}
