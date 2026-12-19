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

export const DOUBLE_BOX_BED_ID = 'cama_box_preta_4b';
export const DOUBLE_BOX_BED_IDS = new Set<string>([DOUBLE_BOX_BED_ID]);

// Occupies 4 full blocks (2x2) with comfortable room for two people to lie down!
export const BED_W = 2.0;
export const BED_D = 2.0;
export const BED_TOP_Y = 0.62;

export interface DoubleBoxBedHandle {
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
  mesh.metadata = { furnitureUid: uid, furnitureId: DOUBLE_BOX_BED_ID, partKey, partLabel };
}

/** Crisp ironed white cotton fitted sheet texture with subtle soft weave */
function createWhiteSheetTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 512;
  const tex = new DynamicTexture(`bb_sh_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(41092);

  ctx.fillStyle = '#ebeff1';
  ctx.fillRect(0, 0, S, S);

  // Fine cotton percale weave
  ctx.fillStyle = 'rgba(130,140,148,0.032)';
  for (let y = 0; y < S; y += 3) ctx.fillRect(0, y, S, 1);
  for (let x = 0; x < S; x += 4) ctx.fillRect(x, 0, 1, S);

  // Very gentle smooth fabric sheen patches
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(176,184,190,0.09)';
    ctx.beginPath();
    ctx.ellipse(rnd() * S, rnd() * S, 54 + rnd() * 88, 28 + rnd() * 48, (rnd() - 0.5) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  tex.update();
  return tex;
}

/** Grey & white Moroccan/geometric patterned pillowcase matching the photo! */
function createPatternedPillowTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`bb_pl_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = '#aeb5ba';
  ctx.fillRect(0, 0, S, S);

  // Geometric alternating grey/blue-grey mandala squares
  const cell = 64;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = c * cell;
      const y = r * cell;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#d8dde0' : '#858e96';
      ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = '#525b63';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + 4, cell - 8, cell - 8);
      // Center diamond motif
      ctx.strokeStyle = (r + c) % 2 === 0 ? '#64748b' : '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + cell * 0.5, y + 10);
      ctx.lineTo(x + cell - 10, y + cell * 0.5);
      ctx.lineTo(x + cell * 0.5, y + cell - 10);
      ctx.lineTo(x + 10, y + cell * 0.5);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(x + cell * 0.5, y + cell * 0.5, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft aqua-blue bottom edge trim peeking under pillowcase like photo
  ctx.fillStyle = '#8cc7d6';
  ctx.fillRect(0, S - 12, S, 12);

  tex.update();
  return tex;
}

/** Iconic crumpled colorful striped blue/white + red/yellow floral blanket texture! */
function createColorfulBlanketTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`bb_bk_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(55821);

  // Crisp white base with bold royal-blue diagonal stripes
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(0, 0, S, S);
  ctx.save();
  ctx.rotate(-0.45);
  ctx.fillStyle = '#1d4487';
  for (let x = -S; x < S * 2; x += 56) {
    ctx.fillRect(x, -S, 28, S * 3);
  }
  ctx.restore();

  // Vibrant red, yellow, coral & green floral bursts!
  const drawFloral = (cx: number, cy: number, r: number, col: string) => {
    ctx.fillStyle = col;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  };

  // Scattered botanical green leaves
  ctx.fillStyle = '#1e7a44';
  for (let i = 0; i < 18; i++) {
    ctx.save();
    ctx.translate(rnd() * S, rnd() * S);
    ctx.rotate(rnd() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawFloral(64, 58, 22, '#be123c');
  drawFloral(182, 74, 24, '#e11d48');
  drawFloral(122, 148, 28, '#9f1239');
  drawFloral(48, 206, 20, '#f59e0b');
  drawFloral(208, 196, 22, '#dc2626');
  drawFloral(148, 40, 16, '#fb7185');

  // Subtle diamond quilt stitch lines so the spread comforter looks plush and tailored!
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.6;
  for (let i = -S; i < S * 2; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + S, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
  }

  tex.update();
  return tex;
}

function createSoftRoundedBox(
  name: string,
  scene: Scene,
  width: number,
  height: number,
  depth: number,
  segments: number,
  roundness: number,
  wrinkleAmp: number,
  seed: number
): Mesh {
  const mesh = MeshBuilder.CreateSphere(
    name,
    { diameterX: width, diameterY: height, diameterZ: depth, segments },
    scene
  );
  const pos = mesh.getVerticesData('position');
  if (pos) {
    const hx = width * 0.5;
    const hy = height * 0.5;
    const hz = depth * 0.5;
    for (let i = 0; i < pos.length; i += 3) {
      const nx = pos[i] / Math.max(0.001, hx);
      const ny = pos[i + 1] / Math.max(0.001, hy);
      const nz = pos[i + 2] / Math.max(0.001, hz);
      const p = roundness;
      let x = Math.sign(nx) * Math.pow(Math.abs(nx), 1 / p) * hx;
      let y = Math.sign(ny) * Math.pow(Math.abs(ny), 1 / p) * hy;
      let z = Math.sign(nz) * Math.pow(Math.abs(nz), 1 / p) * hz;
      if (wrinkleAmp > 0) {
        const w =
          Math.sin(x * 12 + z * 8 + seed) * Math.cos(z * 11 - x * 6 + seed * 1.2) * wrinkleAmp;
        const mask = Math.max(0, y / hy * 0.6 + 0.4);
        y += w * mask;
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

export function buildDoubleBoxBedTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // 2x2 black box base (4 blocks!)
  b.addBox(0, 0.24, 0, BED_W, 0.34, BED_D, '#141518');
  // White horizontal trim stripe silhouette
  b.addBox(0, 0.25, 0, BED_W + 0.01, 0.025, BED_D + 0.01, '#e5e7eb');
  // Crisp white sheet mattress
  b.addBox(0, 0.51, 0, BED_W, 0.22, BED_D, '#ebeff1');
  // Neatly spread floral/striped comforter + turned-down white cuff
  b.addBox(0, 0.635, 0.32, BED_W + 0.06, 0.055, 1.38, '#1d4487');
  b.addBox(0, 0.655, -0.32, BED_W + 0.07, 0.055, 0.22, '#f8fafc');
  // Paired pillows
  b.addBox(-0.46, 0.69, -0.68, 0.72, 0.14, 0.44, '#aeb5ba');
  b.addBox(0.46, 0.69, -0.68, 0.72, 0.14, 0.44, '#aeb5ba');
  return b.toMesh('tpl_cama_box_preta_4b', scene, material);
}

export function buildDoubleBoxBedCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.14, 0, BED_W - 0.3, 0.18, BED_D - 0.3, '#141518');
  return b.toMesh('carcass_cama_box_preta_4b', scene, material);
}

// =========================================================================
// FULL DETAILED 4-BLOCK BLACK BOX BED (2 LYING SPOTS!)
// =========================================================================

export function attachDoubleBoxBedParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): DoubleBoxBedHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Materials ---
  const blackBaseMat = reg(new StandardMaterial(`bb_blk_${uid}`, scene));
  blackBaseMat.diffuseColor = new Color3(0.075, 0.078, 0.088);
  blackBaseMat.specularColor = new Color3(0.14, 0.14, 0.16);
  blackBaseMat.specularPower = 18;

  const whiteTrimMat = reg(new StandardMaterial(`bb_wt_${uid}`, scene));
  whiteTrimMat.diffuseColor = new Color3(0.86, 0.85, 0.82);
  whiteTrimMat.specularColor = new Color3(0.28, 0.28, 0.28);

  const footMat = reg(new StandardMaterial(`bb_ft_${uid}`, scene));
  footMat.diffuseColor = new Color3(0.09, 0.09, 0.1);

  const sheetTex = reg(createWhiteSheetTexture(scene, uid));
  const sheetMat = reg(new StandardMaterial(`bb_shm_${uid}`, scene));
  sheetMat.diffuseTexture = sheetTex;
  sheetMat.specularColor = new Color3(0.09, 0.1, 0.11);
  sheetMat.specularPower = 16;

  const pillowTex = reg(createPatternedPillowTexture(scene, uid));
  const pillowMat = reg(new StandardMaterial(`bb_plm_${uid}`, scene));
  pillowMat.diffuseTexture = pillowTex;
  pillowMat.specularColor = new Color3(0.08, 0.08, 0.09);

  const blanketTex = reg(createColorfulBlanketTexture(scene, uid));
  const blanketMat = reg(new StandardMaterial(`bb_bkm_${uid}`, scene));
  blanketMat.diffuseTexture = blanketTex;
  blanketMat.specularColor = new Color3(0.1, 0.1, 0.1);

  // --- 1. Eight short black box-bed feet (y = 0 .. 0.08) ---
  [-0.86, 0, 0.86].forEach((fx, xi) => {
    [-0.86, 0.86].forEach((fz, zi) => {
      const foot = reg(
        MeshBuilder.CreateCylinder(
          `bb_f_${uid}_${xi}_${zi}`,
          { diameterTop: 0.068, diameterBottom: 0.056, height: 0.08, tessellation: 10 },
          scene
        )
      );
      foot.parent = parent;
      foot.position.set(fx, 0.04, fz);
      foot.material = footMat;
      foot.isPickable = false;
    });
  });

  // --- 2. Deep matte black box base (y = 0.08 .. 0.40) w/ crisp white double stripes! ---
  const boxBase = reg(
    MeshBuilder.CreateBox(`bb_base_${uid}`, { width: BED_W - 0.02, height: 0.32, depth: BED_D - 0.02 }, scene)
  );
  boxBase.parent = parent;
  boxBase.position.set(0, 0.24, 0);
  boxBase.material = blackBaseMat;
  tagPickable(boxBase, uid, 'bed', 'Cama Box Preta (2 Lugares)');

  // Signature horizontal white piping / trim bands wrapping all 4 sides (matching photo!)
  [0.145, 0.295, 0.388].forEach((sy, i) => {
    const bandH = i === 1 ? 0.026 : 0.015;
    const band = reg(
      MeshBuilder.CreateBox(
        `bb_str_${uid}_${i}`,
        { width: BED_W - 0.008, height: bandH, depth: BED_D - 0.008 },
        scene
      )
    );
    band.parent = parent;
    band.position.set(0, sy, 0);
    band.material = whiteTrimMat;
    band.isPickable = false;
  });

  // --- 3. Plush crisp white fitted-sheet mattress (y = 0.40 .. 0.62) ---
  const mattress = reg(createSoftRoundedBox(`bb_mat_${uid}`, scene, BED_W, 0.23, BED_D, 24, 5.8, 0.002, 2.2));
  mattress.parent = parent;
  mattress.position.set(0, 0.51, 0);
  mattress.material = sheetMat;
  tagPickable(mattress, uid, 'bed', 'Colchão c/ Lençol Branco');

  // --- 4. Neatly made quilted comforter spread across lower ~68% with side drapes ---
  const blanketPivot = reg(new TransformNode(`bb_bp_${uid}`, scene));
  blanketPivot.parent = parent;
  blanketPivot.position.set(0, BED_TOP_Y, 0.33);

  const comforterTop = reg(createSoftRoundedBox(`bb_ctop_${uid}`, scene, BED_W + 0.07, 0.075, 1.38, 22, 6.2, 0.004, 3.1));
  comforterTop.parent = blanketPivot;
  comforterTop.position.set(0, 0.024, 0);
  comforterTop.material = blanketMat;
  tagPickable(comforterTop, uid, 'blanket', 'Edredom Floral Esticadinho');

  // Draped side & foot skirts hugging the upper mattress edge neatly (keeping black striped base visible!)
  [-1, 1].forEach((side, i) => {
    const skirt = reg(createSoftRoundedBox(`bb_sk_${uid}_${i}`, scene, 0.065, 0.21, 1.38, 12, 4.2, 0.002, 1.5 + i));
    skirt.parent = blanketPivot;
    skirt.position.set(side * (BED_W * 0.5 + 0.015), -0.072, 0);
    skirt.material = blanketMat;
    tagPickable(skirt, uid, 'blanket', 'Edredom Floral Esticadinho');
  });
  const footSkirt = reg(createSoftRoundedBox(`bb_fsk_${uid}`, scene, BED_W + 0.07, 0.21, 0.065, 14, 4.2, 0.002, 4.7));
  footSkirt.parent = blanketPivot;
  footSkirt.position.set(0, -0.072, 0.685);
  footSkirt.material = blanketMat;
  tagPickable(footSkirt, uid, 'blanket', 'Edredom Floral Esticadinho');

  // Crisp folded-back white sheet cuff along the top edge of the comforter!
  const sheetCuffMat = reg(new StandardMaterial(`bb_cf_${uid}`, scene));
  sheetCuffMat.diffuseColor = new Color3(0.96, 0.97, 0.98);
  sheetCuffMat.specularColor = new Color3(0.14, 0.14, 0.16);
  const cuff = reg(createSoftRoundedBox(`bb_cuff_${uid}`, scene, BED_W + 0.09, 0.072, 0.24, 18, 3.6, 0.002, 5.2));
  cuff.parent = blanketPivot;
  cuff.position.set(0, 0.044, -0.62);
  cuff.material = sheetCuffMat;
  tagPickable(cuff, uid, 'blanket', 'Dobra do Lençol Branco');

  // Neatly folded royal-navy foot runner ("peseira") for an elevated hotel finish!
  const navyRunnerMat = reg(new StandardMaterial(`bb_nr_${uid}`, scene));
  navyRunnerMat.diffuseColor = new Color3(0.11, 0.21, 0.42);
  navyRunnerMat.specularColor = new Color3(0.08, 0.09, 0.11);
  const runner = reg(createSoftRoundedBox(`bb_run_${uid}`, scene, BED_W + 0.08, 0.036, 0.34, 16, 4.8, 0.002, 2.9));
  runner.parent = blanketPivot;
  runner.position.set(0, 0.056, 0.42);
  runner.material = navyRunnerMat;
  tagPickable(runner, uid, 'blanket', 'Peseira Azul-Marinho');

  // --- 5. Symmetric pair of plump geometric patterned pillows + 2 cozy accent cushions ---
  const pillowPivot = reg(new TransformNode(`bb_pp_${uid}`, scene));
  pillowPivot.parent = parent;
  pillowPivot.position.set(0, BED_TOP_Y + 0.015, -0.67);

  [-0.48, 0.48].forEach((px, i) => {
    const pillow = reg(createSoftRoundedBox(`bb_pil_${uid}_${i}`, scene, 0.78, 0.175, 0.44, 16, 2.2, 0.004, 6.1 + i * 1.9));
    pillow.parent = pillowPivot;
    pillow.position.set(px, 0.082, 0);
    pillow.rotation.set(0.14, 0, 0);
    pillow.material = pillowMat;
    tagPickable(pillow, uid, 'pillow', 'Travesseiro Estampado');
  });

  // 2 smaller accent cushions nestled cleanly in front (navy + soft aqua)
  const aquaMat = reg(new StandardMaterial(`bb_aq_${uid}`, scene));
  aquaMat.diffuseColor = new Color3(0.49, 0.75, 0.81);
  aquaMat.specularColor = new Color3(0.08, 0.09, 0.1);
  [
    [-0.46, navyRunnerMat],
    [0.46, aquaMat],
  ].forEach(([cx, mat], i) => {
    const cushion = reg(createSoftRoundedBox(`bb_cs_${uid}_${i}`, scene, 0.40, 0.28, 0.13, 14, 1.9, 0.004, 8.2 + i));
    cushion.parent = pillowPivot;
    cushion.position.set(cx as number, 0.125, 0.22);
    cushion.rotation.set(-0.28, i === 0 ? 0.08 : -0.08, 0);
    cushion.material = mat as StandardMaterial;
    tagPickable(cushion, uid, 'pillow', 'Almofada Decorativa');
  });

  // --- Gentle fluff animations ---
  let pillowAnim = 0;
  let blanketAnim = 0;

  return {
    update: (dt: number) => {
      const cdt = Math.min(0.05, Math.max(0, dt));
      if (pillowAnim > 0) {
        pillowAnim = Math.max(0, pillowAnim - cdt * 3.0);
        const s = Math.sin(pillowAnim * Math.PI);
        pillowPivot.position.y = BED_TOP_Y + 0.015 + s * 0.032;
      }
      if (blanketAnim > 0) {
        blanketAnim = Math.max(0, blanketAnim - cdt * 2.8);
        const s = Math.sin(blanketAnim * Math.PI);
        blanketPivot.position.y = BED_TOP_Y + s * 0.022;
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'pillow') {
        pillowAnim = 1;
        return { msg: 'Travesseiros e almofadas fofinhos!', sound: 'fabric' };
      }
      if (partKey === 'blanket') {
        blanketAnim = 1;
        return { msg: 'Edredom forrado e bem esticadinho!', sound: 'fabric' };
      }
      return { msg: 'Deitado na cama box (2 lugares)!', sound: 'click' };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2D CATALOG PREVIEW
// =========================================================================

export function renderDoubleBoxBedPreviewDataUrl(): string {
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
  ctx.fillRect(16, 98, 128, 6);

  // Feet
  ctx.fillStyle = '#09090b';
  ctx.fillRect(24, 92, 8, 8);
  ctx.fillRect(128, 92, 8, 8);

  // Black box base with crisp double white stripes
  ctx.fillStyle = '#141518';
  ctx.fillRect(18, 66, 124, 28);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(18, 74, 124, 3);
  ctx.fillRect(18, 85, 124, 2.5);

  // White fitted-sheet mattress
  ctx.fillStyle = '#ebeff1';
  ctx.beginPath();
  ctx.roundRect(16, 46, 128, 22, 5);
  ctx.fill();

  // Neatly spread quilted blue/white striped floral comforter
  ctx.fillStyle = '#1d4487';
  ctx.beginPath();
  ctx.roundRect(14, 54, 132, 22, 5);
  ctx.fill();
  ctx.fillStyle = '#e8edf2';
  for (let x = 24; x < 138; x += 22) ctx.fillRect(x, 54, 8, 22);
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.arc(48, 64, 4.5, 0, Math.PI * 2);
  ctx.arc(108, 65, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(78, 64, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Folded crisp white cuff + navy foot runner
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(14, 50, 132, 7);
  ctx.fillStyle = '#1e3a6d';
  ctx.fillRect(14, 68, 132, 8);

  // Matching pair of patterned pillows + accent cushions
  [28, 86].forEach((px) => {
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath();
    ctx.roundRect(px, 34, 46, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(px + 6, 38, 12, 9);
    ctx.fillRect(px + 26, 38, 12, 9);
  });
  ctx.fillStyle = '#1e3a6d';
  ctx.beginPath();
  ctx.roundRect(40, 40, 22, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#7ec0cf';
  ctx.beginPath();
  ctx.roundRect(98, 40, 22, 14, 4);
  ctx.fill();

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 72, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('4 BLOCOS · 2P', 10, 14);

  return c.toDataURL('image/png');
}
