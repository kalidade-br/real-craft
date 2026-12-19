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

export const MARBLE_TABLE_ID = 'mesa_marmore_preto';
export const FLORAL_CHAIR_ID = 'cadeira_floral_branca';
export const MARBLE_SET_4C_ID = 'conjunto_mesa_marmore_4c';

export const MARBLE_DINING_IDS = new Set<string>([
  MARBLE_TABLE_ID,
  FLORAL_CHAIR_ID,
  MARBLE_SET_4C_ID,
]);

export const MARBLE_TABLE_W = 1.48;
export const MARBLE_TABLE_D = 0.96;
export const MARBLE_SLAB_H = 0.088;
export const MARBLE_TABLE_TOP_Y = 0.78;
export const MARBLE_CHAIR_SNAP_X = 0.73; // short-end chair snap (left/right along rectangle)
export const MARBLE_CHAIR_SNAP_Z = 0.47; // long-side chair snap (front/back along rectangle)

export type MarbleDiningSoundKind = 'pour' | 'flower' | 'glass' | 'stone' | 'click';

export interface MarbleDiningHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: MarbleDiningSoundKind;
    flag?: boolean;
  };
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

/**
 * Rich dark charcoal/black marble texture with bold diagonal white & warm beige mineral veins
 * faithfully matching the user's photo!
 */
function createBlackMarbleTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 768;
  const H = 512;
  const tex = new DynamicTexture(`md_mrb_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(424242);

  // Dark slate-black marble base
  ctx.fillStyle = '#24292e';
  ctx.fillRect(0, 0, W, H);

  // Soft grey & obsidian stone clouds
  for (let i = 0; i < 600; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const rx = 16 + rnd() * 52;
    const ry = 8 + rnd() * 28;
    const v = 32 + Math.floor(rnd() * 58);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.28)`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dramatic wide diagonal warm grey-beige mineral band (signature feature from photo!)
  ctx.save();
  ctx.fillStyle = 'rgba(176,170,152,0.54)';
  ctx.beginPath();
  ctx.moveTo(330, 512);
  ctx.lineTo(465, 405);
  ctx.lineTo(645, 335);
  ctx.lineTo(768, 280);
  ctx.lineTo(768, 360);
  ctx.lineTo(630, 428);
  ctx.lineTo(445, 512);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(235,230,214,0.7)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  // Sharp fine crystalline white calcite veins crossing organically
  for (let i = 0; i < 32; i++) {
    ctx.strokeStyle =
      i % 3 === 0
        ? `rgba(240,242,245,${0.48 + rnd() * 0.3})`
        : `rgba(195,200,204,${0.25 + rnd() * 0.3})`;
    ctx.lineWidth = i % 5 === 0 ? 3.4 : 1.2 + rnd() * 1.6;
    ctx.beginPath();
    let x = rnd() * W;
    let y = rnd() * H;
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rnd() - 0.3) * 115;
      y += (rnd() - 0.5) * 65;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Fine mineral grain speckles
  for (let i = 0; i < 3200; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const bright = rnd() > 0.5;
    ctx.fillStyle = bright
      ? `rgba(220,224,228,${0.12 + rnd() * 0.16})`
      : `rgba(12,14,16,${0.22 + rnd() * 0.25})`;
    ctx.fillRect(x, y, 2, 2);
  }

  tex.update();
  return tex;
}

/**
 * Monochrome black-and-white floral upholstery print matching the curved tubular chairs in the photo!
 */
function createFloralFabricTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`md_flr_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Off-white woven cotton/vinyl seat base
  ctx.fillStyle = '#eceef0';
  ctx.fillRect(0, 0, S, S);

  // Subtle fabric weave
  ctx.fillStyle = 'rgba(0,0,0,0.03)';
  for (let y = 0; y < S; y += 4) ctx.fillRect(0, y, S, 1);

  const drawFlower = (cx: number, cy: number, r: number, rot: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    // Soft grey outer petals
    const petals = 7;
    for (let i = 0; i < petals; i++) {
      ctx.save();
      ctx.rotate((i / petals) * Math.PI * 2);
      const grad = ctx.createLinearGradient(0, 0, 0, -r);
      grad.addColorStop(0, '#18181b');
      grad.addColorStop(0.55, '#52525b');
      grad.addColorStop(1, '#d4d4d8');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.56, r * 0.28, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.12);
      ctx.lineTo(0, -r * 0.85);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Graceful botanical dark stems & leaves
  const stems: [number, number, number, number][] = [
    [20, 240, 110, 120],
    [120, 250, 220, 80],
    [0, 110, 140, 40],
    [140, 160, 250, 200],
  ];
  ctx.strokeStyle = '#27272a';
  ctx.lineWidth = 2.5;
  for (const [x0, y0, x1, y1] of stems) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5 + 18, (y0 + y1) * 0.5 - 12, x1, y1);
    ctx.stroke();
  }

  // Scattered monochrome black/grey leaves
  const leaves: [number, number, number][] = [
    [52, 68, 0.7],
    [186, 52, -0.5],
    [34, 194, -0.9],
    [164, 214, 0.6],
    [224, 148, -0.3],
    [118, 146, 0.9],
  ];
  for (const [lx, ly, ang] of leaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    ctx.fillStyle = '#3f3f46';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Iconic large black-and-grey roses/daisies from the photo!
  drawFlower(78, 74, 42, 0.2);
  drawFlower(198, 110, 38, -0.4);
  drawFlower(118, 196, 44, 0.65);
  drawFlower(18, 152, 28, -0.2);
  drawFlower(214, 218, 30, 0.35);

  tex.update();
  return tex;
}

function tagPickable(
  mesh: Mesh,
  uid: string,
  furnitureId: string,
  partKey?: string,
  partLabel?: string
): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = { furnitureUid: uid, furnitureId, partKey, partLabel };
}

// =========================================================================
// 1. BLACK MARBLE TABLE (mesa_marmore_preto)
// =========================================================================

export function buildMarbleTableTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  const w = MARBLE_TABLE_W;
  const d = MARBLE_TABLE_D;
  const h = MARBLE_SLAB_H;
  b.addBox(0, MARBLE_TABLE_TOP_Y - h * 0.5, 0, w, h, d, '#262b30');
  const lox = w * 0.5 - 0.11;
  const loz = d * 0.5 - 0.10;
  const legH = MARBLE_TABLE_TOP_Y - h;
  [
    [lox, loz],
    [-lox, loz],
    [lox, -loz],
    [-lox, -loz],
  ].forEach(([lx, lz]) => {
    b.addBox(lx, legH * 0.5, lz, 0.08, legH, 0.08, '#eef2f6');
  });
  // Vase height silhouette so bounding box fits props cleanly
  b.addBox(0.18, MARBLE_TABLE_TOP_Y + 0.14, -0.06, 0.2, 0.28, 0.2, '#facc15');
  return b.toMesh('tpl_mesa_marmore_preto', scene, material);
}

export function buildMarbleTableCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Thin structural frame apron tucked underneath the thick marble slab
  b.addBox(
    0,
    MARBLE_TABLE_TOP_Y - MARBLE_SLAB_H - 0.014,
    0,
    MARBLE_TABLE_W - 0.26,
    0.028,
    MARBLE_TABLE_D - 0.24,
    '#cbd5e1'
  );
  return b.toMesh('carcass_mesa_marmore_preto', scene, material);
}

export function attachMarbleTableParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): MarbleDiningHandle {
  const disposables: { dispose: () => void }[] = [];

  const marbleTex = createBlackMarbleTexture(scene, uid);
  const marbleMat = new StandardMaterial(`md_mmat_${uid}`, scene);
  marbleMat.diffuseTexture = marbleTex;
  marbleMat.specularColor = new Color3(0.72, 0.74, 0.78);
  marbleMat.specularPower = 78;
  disposables.push(marbleTex, marbleMat);

  const whiteMat = new StandardMaterial(`md_wmat_${uid}`, scene);
  whiteMat.diffuseColor = new Color3(0.95, 0.96, 0.98);
  whiteMat.specularColor = new Color3(0.48, 0.5, 0.54);
  whiteMat.specularPower = 54;
  disposables.push(whiteMat);

  const blackFootMat = new StandardMaterial(`md_bf_${uid}`, scene);
  blackFootMat.diffuseColor = new Color3(0.09, 0.1, 0.12);
  disposables.push(blackFootMat);

  // Thick glossy rectangular black veined marble stone slab
  const topSlab = MeshBuilder.CreateBox(
    `md_top_${uid}`,
    { width: MARBLE_TABLE_W, height: MARBLE_SLAB_H, depth: MARBLE_TABLE_D },
    scene
  );
  topSlab.parent = parent;
  topSlab.position.set(0, MARBLE_TABLE_TOP_Y - MARBLE_SLAB_H * 0.5, 0);
  topSlab.material = marbleMat;
  tagPickable(topSlab, uid, MARBLE_TABLE_ID, 'table', 'Tampo de Mármore Preto');
  disposables.push(topSlab);

  // 4 sturdy round white tubular corner legs with black rubber floor caps (matches photo!)
  const lox = MARBLE_TABLE_W * 0.5 - 0.11;
  const loz = MARBLE_TABLE_D * 0.5 - 0.10;
  const legH = MARBLE_TABLE_TOP_Y - MARBLE_SLAB_H;
  [
    [lox, loz],
    [-lox, loz],
    [lox, -loz],
    [-lox, -loz],
  ].forEach(([lx, lz], idx) => {
    const leg = MeshBuilder.CreateCylinder(
      `md_leg_${uid}_${idx}`,
      { diameter: 0.08, height: legH - 0.014, tessellation: 16 },
      scene
    );
    leg.parent = parent;
    leg.position.set(lx, legH * 0.5 + 0.007, lz);
    leg.material = whiteMat;
    tagPickable(leg, uid, MARBLE_TABLE_ID, 'table', 'Pé Tubular Branco');
    disposables.push(leg);

    const foot = MeshBuilder.CreateCylinder(
      `md_ft_${uid}_${idx}`,
      { diameter: 0.082, height: 0.018, tessellation: 16 },
      scene
    );
    foot.parent = parent;
    foot.position.set(lx, 0.009, lz);
    foot.material = blackFootMat;
    foot.isPickable = false;
    disposables.push(foot);
  });

  // === TABLETOP CENTERPIECES (matching photo — NO blue egg bag!) ===
  // 1. Red coffee thermos carafe (garrafa térmica vermelha)
  const redMat = new StandardMaterial(`md_red_${uid}`, scene);
  redMat.diffuseColor = new Color3(0.68, 0.1, 0.12);
  redMat.specularColor = new Color3(0.8, 0.55, 0.55);
  redMat.specularPower = 72;
  disposables.push(redMat);

  const thermosPivot = new TransformNode(`md_thp_${uid}`, scene);
  thermosPivot.parent = parent;
  thermosPivot.position.set(-0.18, MARBLE_TABLE_TOP_Y, 0.14);
  disposables.push(thermosPivot);

  const thBody = MeshBuilder.CreateCylinder(
    `md_thb_${uid}`,
    { diameterTop: 0.115, diameterBottom: 0.145, height: 0.185, tessellation: 18 },
    scene
  );
  thBody.parent = thermosPivot;
  thBody.position.set(0, 0.095, 0);
  thBody.material = redMat;
  tagPickable(thBody, uid, MARBLE_TABLE_ID, 'thermos', 'Garrafa Térmica Vermelha');
  disposables.push(thBody);

  const thBase = MeshBuilder.CreateCylinder(
    `md_thbase_${uid}`,
    { diameter: 0.148, height: 0.016, tessellation: 18 },
    scene
  );
  thBase.parent = thermosPivot;
  thBase.position.set(0, 0.008, 0);
  thBase.material = blackFootMat;
  thBase.isPickable = false;
  disposables.push(thBase);

  const thCap = MeshBuilder.CreateSphere(
    `md_thc_${uid}`,
    { diameterX: 0.086, diameterY: 0.044, diameterZ: 0.086, segments: 12 },
    scene
  );
  thCap.parent = thermosPivot;
  thCap.position.set(0, 0.195, 0);
  thCap.material = redMat;
  tagPickable(thCap, uid, MARBLE_TABLE_ID, 'thermos', 'Tampa da Garrafa Térmica');
  disposables.push(thCap);

  const thHandle = MeshBuilder.CreateBox(
    `md_thh_${uid}`,
    { width: 0.022, height: 0.12, depth: 0.036 },
    scene
  );
  thHandle.parent = thermosPivot;
  thHandle.position.set(-0.072, 0.115, 0);
  thHandle.rotation.z = -0.18;
  thHandle.material = redMat;
  thHandle.isPickable = false;
  disposables.push(thHandle);

  // 2. Small clear drinking glass next to thermos
  const glassMat = new StandardMaterial(`md_gls_${uid}`, scene);
  glassMat.diffuseColor = new Color3(0.86, 0.93, 0.98);
  glassMat.specularColor = new Color3(1, 1, 1);
  glassMat.specularPower = 96;
  glassMat.alpha = 0.42;
  disposables.push(glassMat);

  const glassPivot = new TransformNode(`md_glp_${uid}`, scene);
  glassPivot.parent = parent;
  glassPivot.position.set(-0.36, MARBLE_TABLE_TOP_Y, 0.09);
  disposables.push(glassPivot);

  const glass = MeshBuilder.CreateCylinder(
    `md_gl_${uid}`,
    { diameterTop: 0.068, diameterBottom: 0.056, height: 0.095, tessellation: 14 },
    scene
  );
  glass.parent = glassPivot;
  glass.position.set(0, 0.0475, 0);
  glass.material = glassMat;
  tagPickable(glass, uid, MARBLE_TABLE_ID, 'glass', 'Copo de Vidro');
  disposables.push(glass);

  // 3. Clear glass vase w/ vibrant yellow roses & green fern leaves!
  const greenLeafMat = new StandardMaterial(`md_lf_${uid}`, scene);
  greenLeafMat.diffuseColor = new Color3(0.2, 0.48, 0.16);
  disposables.push(greenLeafMat);

  const roseYellowMat = new StandardMaterial(`md_ry_${uid}`, scene);
  roseYellowMat.diffuseColor = new Color3(0.98, 0.78, 0.12);
  roseYellowMat.specularColor = new Color3(0.5, 0.45, 0.2);
  disposables.push(roseYellowMat);

  const roseGoldMat = new StandardMaterial(`md_rg_${uid}`, scene);
  roseGoldMat.diffuseColor = new Color3(0.96, 0.62, 0.12);
  disposables.push(roseGoldMat);

  const vasePivot = new TransformNode(`md_vp_${uid}`, scene);
  vasePivot.parent = parent;
  vasePivot.position.set(0.18, MARBLE_TABLE_TOP_Y, -0.06);
  disposables.push(vasePivot);

  const vase = MeshBuilder.CreateCylinder(
    `md_vs_${uid}`,
    { diameterTop: 0.11, diameterBottom: 0.072, height: 0.145, tessellation: 14 },
    scene
  );
  vase.parent = vasePivot;
  vase.position.set(0, 0.0725, 0);
  vase.material = glassMat;
  tagPickable(vase, uid, MARBLE_TABLE_ID, 'vase', 'Vaso c/ Rosas Amarelas');
  disposables.push(vase);

  // Lush radiating fern fronds
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const leaf = MeshBuilder.CreateBox(
      `md_lf_${uid}_${i}`,
      { width: 0.045, height: 0.17, depth: 0.012 },
      scene
    );
    leaf.parent = vasePivot;
    leaf.position.set(Math.cos(a) * 0.06, 0.19, Math.sin(a) * 0.06);
    leaf.rotation.set(Math.sin(a) * 0.58, -a, -Math.cos(a) * 0.58);
    leaf.material = greenLeafMat;
    leaf.isPickable = false;
    disposables.push(leaf);
  }
  // 7 bright yellow/golden roses clustered on top
  const roseOffsets: [number, number, number][] = [
    [0, 0.27, 0],
    [0.06, 0.23, 0.04],
    [-0.06, 0.24, 0.03],
    [0.04, 0.24, -0.06],
    [-0.05, 0.22, -0.05],
    [0.0, 0.21, 0.08],
    [0.08, 0.21, -0.01],
  ];
  roseOffsets.forEach(([rx, ry, rz], i) => {
    const rose = MeshBuilder.CreateSphere(
      `md_rs_${uid}_${i}`,
      { diameter: 0.062 + (i === 0 ? 0.01 : 0), segments: 9 },
      scene
    );
    rose.parent = vasePivot;
    rose.position.set(rx, ry, rz);
    rose.material = i % 2 === 0 ? roseYellowMat : roseGoldMat;
    tagPickable(rose, uid, MARBLE_TABLE_ID, 'vase', 'Rosas Amarelas');
    disposables.push(rose);
  });

  // Subtle interactive bounce/sway state
  let thermosBounce = 0;
  let glassBounce = 0;
  let vaseSway = 0;
  let time = 0;

  return {
    update: (dt: number) => {
      const cdt = Math.min(0.05, Math.max(0, dt));
      time += cdt;
      if (thermosBounce > 0) {
        thermosBounce = Math.max(0, thermosBounce - cdt * 2.8);
        thermosPivot.position.y = MARBLE_TABLE_TOP_Y + Math.sin(thermosBounce * Math.PI) * 0.03;
        thermosPivot.rotation.z = Math.sin(thermosBounce * Math.PI * 2) * 0.14;
      }
      if (glassBounce > 0) {
        glassBounce = Math.max(0, glassBounce - cdt * 3.4);
        glassPivot.position.y = MARBLE_TABLE_TOP_Y + Math.sin(glassBounce * Math.PI) * 0.025;
      }
      if (vaseSway > 0) {
        vaseSway = Math.max(0, vaseSway - cdt * 1.9);
        vasePivot.rotation.z = Math.sin(time * 16) * 0.08 * vaseSway;
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'thermos') {
        thermosBounce = 1;
        return { msg: 'Garrafa térmica vermelha: café quentinho!', sound: 'pour' };
      }
      if (partKey === 'glass') {
        glassBounce = 1;
        return { msg: 'Copo de vidro na mesa!', sound: 'glass' };
      }
      if (partKey === 'vase') {
        vaseSway = 1;
        return { msg: 'Vaso com rosas amarelas frescas!', sound: 'flower' };
      }
      return {
        msg: 'Mesa de Mármore Preto · Use "Cadeira Tubular Branca Floral" para encaixar até 4 cadeiras!',
        sound: 'stone',
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2. WHITE TUBULAR FLORAL CHAIR (cadeira_floral_branca) — SEPARATE & SNAP-ABLE
// =========================================================================

export function buildFloralChairTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Seat cushion silhouette
  b.addBox(0, 0.45, 0.01, 0.39, 0.048, 0.38, '#e5e7eb');
  // Tall curved arched backrest frame placeholder
  b.addBox(-0.18, 0.67, -0.17, 0.028, 0.48, 0.028, '#f8fafc');
  b.addBox(0.18, 0.67, -0.17, 0.028, 0.48, 0.028, '#f8fafc');
  b.addBox(0, 0.9, -0.17, 0.38, 0.03, 0.03, '#f8fafc');
  b.addBox(0, 0.67, -0.165, 0.14, 0.36, 0.03, '#d4d4d8');
  // 4 legs
  [
    [-0.17, 0.17],
    [0.17, 0.17],
    [-0.17, -0.17],
    [0.17, -0.17],
  ].forEach(([lx, lz]) => {
    b.addBox(lx, 0.22, lz, 0.026, 0.44, 0.026, '#f8fafc');
  });
  return b.toMesh('tpl_cadeira_floral_branca', scene, material);
}

export function buildFloralChairCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Tiny hidden anchor under seat frame so the smooth tubular arch & floral cushions are crisp
  b.addBox(0, 0.422, 0.0, 0.3, 0.016, 0.3, '#e2e8f0');
  return b.toMesh('carcass_cadeira_floral_branca', scene, material);
}

export function attachFloralChairParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): MarbleDiningHandle {
  const disposables: { dispose: () => void }[] = [];

  const whiteTubeMat = new StandardMaterial(`fc_wt_${uid}`, scene);
  whiteTubeMat.diffuseColor = new Color3(0.95, 0.96, 0.98);
  whiteTubeMat.specularColor = new Color3(0.55, 0.57, 0.62);
  whiteTubeMat.specularPower = 54;
  disposables.push(whiteTubeMat);

  const blackCapMat = new StandardMaterial(`fc_bc_${uid}`, scene);
  blackCapMat.diffuseColor = new Color3(0.08, 0.09, 0.11);
  disposables.push(blackCapMat);

  const floralTex = createFloralFabricTexture(scene, uid);
  const floralMat = new StandardMaterial(`fc_fl_${uid}`, scene);
  floralMat.diffuseTexture = floralTex;
  floralMat.specularColor = new Color3(0.28, 0.28, 0.3);
  floralMat.specularPower = 32;
  disposables.push(floralTex, floralMat);

  // Curved inverted-U arched white tubular steel backrest + rear legs (classic Brazilian kitchen chair!)
  const archPath: Vector3[] = [
    new Vector3(-0.185, 0.012, -0.21),
    new Vector3(-0.182, 0.43, -0.175),
    new Vector3(-0.182, 0.72, -0.175),
    new Vector3(-0.155, 0.835, -0.175),
    new Vector3(-0.08, 0.892, -0.175),
    new Vector3(0.0, 0.905, -0.175),
    new Vector3(0.08, 0.892, -0.175),
    new Vector3(0.155, 0.835, -0.175),
    new Vector3(0.182, 0.72, -0.175),
    new Vector3(0.182, 0.43, -0.175),
    new Vector3(0.185, 0.012, -0.21),
  ];
  const archTube = MeshBuilder.CreateTube(
    `fc_arch_${uid}`,
    { path: archPath, radius: 0.0145, tessellation: 12, cap: Mesh.CAP_ALL },
    scene
  );
  archTube.parent = parent;
  archTube.material = whiteTubeMat;
  tagPickable(archTube, uid, FLORAL_CHAIR_ID);
  disposables.push(archTube);

  // Front tubular legs curving cleanly beneath seat
  [-0.172, 0.172].forEach((lx, i) => {
    const fLegPath = [
      new Vector3(lx, 0.012, 0.185),
      new Vector3(lx, 0.36, 0.165),
      new Vector3(lx, 0.425, 0.14),
      new Vector3(lx, 0.425, -0.175),
    ];
    const leg = MeshBuilder.CreateTube(
      `fc_fl_${uid}_${i}`,
      { path: fLegPath, radius: 0.013, tessellation: 10, cap: Mesh.CAP_ALL },
      scene
    );
    leg.parent = parent;
    leg.material = whiteTubeMat;
    tagPickable(leg, uid, FLORAL_CHAIR_ID);
    disposables.push(leg);
  });

  // 4 black rubber floor caps
  [
    [-0.185, -0.21],
    [0.185, -0.21],
    [-0.172, 0.185],
    [0.172, 0.185],
  ].forEach(([fx, fz], i) => {
    const cap = MeshBuilder.CreateCylinder(
      `fc_cap_${uid}_${i}`,
      { diameter: 0.032, height: 0.02, tessellation: 10 },
      scene
    );
    cap.parent = parent;
    cap.position.set(fx, 0.01, fz);
    cap.material = blackCapMat;
    cap.isPickable = false;
    disposables.push(cap);
  });

  // Floral padded seat cushion
  const seatCushion = MeshBuilder.CreateBox(
    `fc_seat_${uid}`,
    { width: 0.385, height: 0.048, depth: 0.385 },
    scene
  );
  seatCushion.parent = parent;
  seatCushion.position.set(0, 0.452, 0.005);
  seatCushion.material = floralMat;
  tagPickable(seatCushion, uid, FLORAL_CHAIR_ID);
  disposables.push(seatCushion);

  // Curved vertical center floral backrest pad tucked neatly inside the arched frame (exact photo match!)
  const backPad = MeshBuilder.CreateBox(
    `fc_back_${uid}`,
    { width: 0.145, height: 0.365, depth: 0.034 },
    scene
  );
  backPad.parent = parent;
  backPad.position.set(0, 0.702, -0.168);
  backPad.material = floralMat;
  tagPickable(backPad, uid, FLORAL_CHAIR_ID);
  disposables.push(backPad);

  return {
    update: () => {},
    interact: () => ({ msg: 'Sentado na cadeira floral!', sound: 'click' }),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 3. BUNDLE GHOST PREVIEW (conjunto_mesa_marmore_4c — spawns Table + 4 Chairs!)
// =========================================================================

export function buildMarbleSetBundleTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  const w = MARBLE_TABLE_W;
  const d = MARBLE_TABLE_D;
  const h = MARBLE_SLAB_H;
  // Center thick rectangular marble table ghost
  b.addBox(0, MARBLE_TABLE_TOP_Y - h * 0.5, 0, w, h, d, '#262b30');
  const lox = w * 0.5 - 0.11;
  const loz = d * 0.5 - 0.10;
  const legH = MARBLE_TABLE_TOP_Y - h;
  [
    [lox, loz],
    [-lox, loz],
    [lox, -loz],
    [-lox, -loz],
  ].forEach(([lx, lz]) => {
    b.addBox(lx, legH * 0.5, lz, 0.08, legH, 0.08, '#eef2f6');
  });
  // 4 tucked chair backrest ghosts around all 4 sides of the rectangle
  const dx = MARBLE_CHAIR_SNAP_X + 0.16;
  const dz = MARBLE_CHAIR_SNAP_Z + 0.16;
  b.addBox(0, 0.65, dz, 0.36, 0.46, 0.04, '#e5e7eb');
  b.addBox(0, 0.65, -dz, 0.36, 0.46, 0.04, '#e5e7eb');
  b.addBox(dx, 0.65, 0, 0.04, 0.46, 0.36, '#e5e7eb');
  b.addBox(-dx, 0.65, 0, 0.04, 0.46, 0.36, '#e5e7eb');
  // Vase preview
  b.addBox(0.18, MARBLE_TABLE_TOP_Y + 0.14, -0.06, 0.18, 0.28, 0.18, '#facc15');
  return b.toMesh('tpl_conjunto_mesa_marmore_4c', scene, material);
}

// =========================================================================
// 2D Catalog Previews
// =========================================================================

export function renderMarbleDiningPreviewDataUrl(id: string): string {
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
  ctx.fillRect(36, 102, 88, 5);

  if (id === FLORAL_CHAIR_ID) {
    // Iconic arched white tubular floral chair
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(60, 102);
    ctx.lineTo(60, 32);
    ctx.arc(80, 32, 20, Math.PI, 0, false);
    ctx.lineTo(100, 102);
    ctx.stroke();
    // Floral backrest strip
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(72, 22, 16, 40);
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(80, 34, 4, 0, Math.PI * 2);
    ctx.arc(79, 50, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Seat cushion
    ctx.fillStyle = '#eceef0';
    ctx.fillRect(58, 62, 44, 10);
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(68, 64, 8, 5);
    ctx.fillRect(86, 65, 9, 4);
  } else {
    // Wider rectangular black marble table with thicker stone slab & diagonal vein
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(30, 62, 10, 40);
    ctx.fillRect(120, 62, 10, 40);
    if (id === MARBLE_SET_4C_ID) {
      // Back & side floral chair arches peeking nicely
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      [48, 112].forEach((cx) => {
        ctx.beginPath();
        ctx.moveTo(cx - 12, 62);
        ctx.lineTo(cx - 12, 36);
        ctx.arc(cx, 36, 12, Math.PI, 0, false);
        ctx.lineTo(cx + 12, 62);
        ctx.stroke();
      });
    }
    ctx.fillStyle = '#272c32';
    ctx.fillRect(18, 49, 124, 18);
    ctx.fillStyle = '#1b2025';
    ctx.fillRect(18, 63, 124, 4);
    ctx.strokeStyle = '#d6d3c4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(92, 66);
    ctx.lineTo(132, 49);
    ctx.stroke();
    // Red thermos + yellow rose vase
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(48, 29, 14, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#15803d';
    ctx.fillRect(88, 25, 18, 12);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(94, 23, 5, 0, Math.PI * 2);
    ctx.arc(102, 25, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, id === MARBLE_SET_4C_ID ? 66 : 56, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText(
    id === MARBLE_SET_4C_ID ? 'MESA + 4 CAD.' : id === FLORAL_CHAIR_ID ? 'ENCAIXÁVEL' : 'MÁRMORE',
    10,
    14
  );

  return c.toDataURL('image/png');
}
