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

export const SUNFLOWER_VASE_ID = 'jarro_girassol_decoracao';
export const SUNFLOWER_VASE_IDS = new Set<string>([SUNFLOWER_VASE_ID]);

// Requested height: 1.20m to 1.30m!
export const VASE_W = 0.62;
export const VASE_H = 1.26;
export const VASE_D = 0.56;

export interface SunflowerVaseHandle {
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
  mesh.metadata = { furnitureUid: uid, furnitureId: SUNFLOWER_VASE_ID, partKey, partLabel };
}

/** Smooth pearl-white ceramic floor vase texture with subtle grey architectural vein shading */
function createCeramicVaseTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 256;
  const H = 256;
  const tex = new DynamicTexture(`sv_cr_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f3f4f6');
  g.addColorStop(0.55, '#e8eaee');
  g.addColorStop(1, '#d5d9e0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle marble-like faint grey wisps
  ctx.strokeStyle = 'rgba(148, 155, 168, 0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(20, 40);
  ctx.bezierCurveTo(90, 95, 140, 140, 220, 210);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(180, 12);
  ctx.bezierCurveTo(130, 88, 110, 160, 60, 240);
  ctx.stroke();

  tex.update();
  return tex;
}

/** Alpha-masked lush palm/fern frond matching the photo's rich green tropical leaves! */
function createPalmFrondTexture(
  scene: Scene,
  uid: string,
  suffix: string,
  bright: boolean
): DynamicTexture {
  const W = 256;
  const H = 384;
  const tex = new DynamicTexture(`sv_pm_${suffix}_${uid}`, { width: W, height: H }, scene, false);
  tex.hasAlpha = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, W, H);

  const cx = W * 0.5;
  // Central stem
  ctx.strokeStyle = bright ? '#3f762b' : '#1b3f22';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, H - 6);
  ctx.quadraticCurveTo(cx + 8, H * 0.45, cx, 18);
  ctx.stroke();

  // Paired tapered palm leaflets along both sides
  const pairs = 13;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = H - 48 - t * (H - 86);
    const len = Math.sin(t * Math.PI * 0.88 + 0.18) * 102 + 24;
    const thick = (1 - t * 0.45) * 14 + 5;
    for (const dir of [-1, 1]) {
      const grad = ctx.createLinearGradient(cx, y, cx + dir * len, y - 34);
      if (bright) {
        grad.addColorStop(0, '#3e7b2e');
        grad.addColorStop(0.6, '#5f9e3e');
        grad.addColorStop(1, '#7fbc52');
      } else {
        grad.addColorStop(0, '#183d20');
        grad.addColorStop(0.65, '#25562c');
        grad.addColorStop(1, '#366f3a');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, y + thick * 0.35);
      ctx.quadraticCurveTo(cx + dir * len * 0.52, y - 28 - thick * 0.4, cx + dir * len, y - 36);
      ctx.quadraticCurveTo(cx + dir * len * 0.55, y - 10 + thick * 0.45, cx, y - thick * 0.4);
      ctx.closePath();
      ctx.fill();

      // Subtle glossy center vein
      ctx.strokeStyle = bright ? 'rgba(190,235,140,0.4)' : 'rgba(110,165,115,0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.quadraticCurveTo(cx + dir * len * 0.5, y - 18, cx + dir * len * 0.9, y - 31);
      ctx.stroke();
    }
  }

  // Tip leaflet
  ctx.fillStyle = bright ? '#6fb047' : '#2f6534';
  ctx.beginPath();
  ctx.moveTo(cx - 7, 36);
  ctx.quadraticCurveTo(cx, 0, cx + 7, 36);
  ctx.closePath();
  ctx.fill();

  tex.update();
  return tex;
}

/** Alpha-masked vibrant layered orange-gold sunflower head with rich dark brown fuzzy seed disc! */
function createSunflowerTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const cx = S * 0.5;
  const cy = S * 0.5;
  const tex = new DynamicTexture(`sv_sf_${uid}`, { width: S, height: S }, scene, false);
  tex.hasAlpha = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, S, S);
  const rnd = mulberry32(91042);

  // Back petal ring (warmer deep orange)
  const backCount = 18;
  for (let i = 0; i < backCount; i++) {
    const a = (i / backCount) * Math.PI * 2 + 0.14;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const pg = ctx.createLinearGradient(34, 0, 118, 0);
    pg.addColorStop(0, '#c2410c');
    pg.addColorStop(0.45, '#ea580c');
    pg.addColorStop(1, '#fb923c');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(32, -8);
    ctx.quadraticCurveTo(84, -18, 118, 0);
    ctx.quadraticCurveTo(84, 18, 32, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Front petal ring (brighter golden-orange / yellow-tipped like photo!)
  const frontCount = 18;
  for (let i = 0; i < frontCount; i++) {
    const a = (i / frontCount) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const pg = ctx.createLinearGradient(36, 0, 122, 0);
    pg.addColorStop(0, '#d97706');
    pg.addColorStop(0.45, '#f59e0b');
    pg.addColorStop(0.85, '#fbbf24');
    pg.addColorStop(1, '#fde047');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(34, -7);
    ctx.quadraticCurveTo(86, -15, 120 + (i % 2) * 3, 0);
    ctx.quadraticCurveTo(86, 15, 34, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Fuzzy dark chocolate-brown seed center disc
  const cg = ctx.createRadialGradient(cx - 6, cy - 6, 4, cx, cy, 48);
  cg.addColorStop(0, '#22110b');
  cg.addColorStop(0.68, '#361a10');
  cg.addColorStop(0.92, '#542a15');
  cg.addColorStop(1, '#713813');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, 47, 0, Math.PI * 2);
  ctx.fill();

  // Golden-brown pollen & seed speckles
  for (let i = 0; i < 190; i++) {
    const r = Math.sqrt(rnd()) * 43;
    const a = rnd() * Math.PI * 2;
    ctx.fillStyle = r > 32 ? 'rgba(245, 158, 11, 0.55)' : 'rgba(92, 52, 28, 0.65)';
    ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.2, 2.2);
  }

  tex.update();
  return tex;
}

/** Alpha-masked cluster of tiny delicate lemon-yellow blossoms for the tall twigs! */
function createYellowBlossomClusterTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`sv_yb_${uid}`, { width: S, height: S }, scene, false);
  tex.hasAlpha = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, S, S);
  const rnd = mulberry32(73109);

  // Subtle dark twiglets inside cluster
  ctx.strokeStyle = '#4a3728';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 240);
  ctx.lineTo(124, 52);
  ctx.moveTo(126, 170);
  ctx.lineTo(62, 112);
  ctx.moveTo(126, 146);
  ctx.lineTo(192, 92);
  ctx.stroke();

  // Tiny soft yellow 5-petal florets
  const spots: [number, number, number][] = [
    [126, 62, 22], [96, 86, 19], [156, 80, 20],
    [66, 114, 21], [116, 122, 24], [186, 98, 20],
    [88, 158, 20], [156, 142, 22], [128, 176, 19],
    [176, 172, 18], [62, 148, 16], [134, 92, 18],
  ];
  for (const [fx, fy, rad] of spots) {
    const ox = fx + (rnd() - 0.5) * 8;
    const oy = fy + (rnd() - 0.5) * 8;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + rnd() * 0.3;
      const px = ox + Math.cos(a) * rad * 0.62;
      const py = oy + Math.sin(a) * rad * 0.62;
      ctx.fillStyle = p % 2 === 0 ? '#fef08a' : '#facc15';
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.arc(ox, oy, rad * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  tex.update();
  return tex;
}

// =========================================================================
// TEMPLATE & CARCASS MESHES
// =========================================================================

export function buildSunflowerVaseTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Tapered white floor vase silhouette + lush foliage + sunflowers + tall yellow blossoms (1.26m tall)
  b.addBox(0, 0.28, 0, 0.26, 0.56, 0.26, '#e5e7eb');
  b.addBox(0, 0.68, 0, 0.52, 0.32, 0.48, '#2d6a34');
  b.addBox(0.05, 0.85, 0.1, 0.22, 0.22, 0.12, '#f59e0b');
  b.addBox(-0.14, 0.81, 0.08, 0.19, 0.19, 0.11, '#ea580c');
  b.addBox(0, 1.09, -0.02, 0.42, 0.34, 0.32, '#fde047');
  return b.toMesh(`tpl_${SUNFLOWER_VASE_ID}`, scene, material);
}

export function buildSunflowerVaseCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.02, 0, 0.16, 0.04, 0.16, '#d5d9e0');
  return b.toMesh(`carcass_${SUNFLOWER_VASE_ID}`, scene, material);
}

// =========================================================================
// FULL INTERACTIVE WHITE CERAMIC FLOOR VASE WITH SUNFLOWERS (1.26m!)
// =========================================================================

export function attachSunflowerVaseParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): SunflowerVaseHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Materials ---
  const vaseTex = reg(createCeramicVaseTexture(scene, uid));
  const vaseMat = reg(new StandardMaterial(`sv_vm_${uid}`, scene));
  vaseMat.diffuseTexture = vaseTex;
  vaseMat.specularColor = new Color3(0.55, 0.56, 0.6);
  vaseMat.specularPower = 62;

  const soilMat = reg(new StandardMaterial(`sv_sl_${uid}`, scene));
  soilMat.diffuseColor = new Color3(0.14, 0.11, 0.09);

  const stemMat = reg(new StandardMaterial(`sv_st_${uid}`, scene));
  stemMat.diffuseColor = new Color3(0.26, 0.18, 0.13);

  const seedCenterMat = reg(new StandardMaterial(`sv_sc_${uid}`, scene));
  seedCenterMat.diffuseColor = new Color3(0.16, 0.09, 0.06);

  const darkPalmTex = reg(createPalmFrondTexture(scene, uid, 'dk', false));
  const darkPalmMat = reg(new StandardMaterial(`sv_dp_${uid}`, scene));
  darkPalmMat.diffuseTexture = darkPalmTex;
  darkPalmMat.useAlphaFromDiffuseTexture = true;
  darkPalmMat.specularColor = new Color3(0.26, 0.34, 0.24);
  darkPalmMat.specularPower = 44;
  darkPalmMat.backFaceCulling = false;

  const brightPalmTex = reg(createPalmFrondTexture(scene, uid, 'br', true));
  const brightPalmMat = reg(new StandardMaterial(`sv_bp_${uid}`, scene));
  brightPalmMat.diffuseTexture = brightPalmTex;
  brightPalmMat.useAlphaFromDiffuseTexture = true;
  brightPalmMat.specularColor = new Color3(0.22, 0.3, 0.18);
  brightPalmMat.specularPower = 36;
  brightPalmMat.backFaceCulling = false;

  const sunflowerTex = reg(createSunflowerTexture(scene, uid));
  const sunflowerMat = reg(new StandardMaterial(`sv_sfm_${uid}`, scene));
  sunflowerMat.diffuseTexture = sunflowerTex;
  sunflowerMat.useAlphaFromDiffuseTexture = true;
  sunflowerMat.specularColor = new Color3(0.16, 0.12, 0.06);
  sunflowerMat.backFaceCulling = false;

  const yellowBlossomTex = reg(createYellowBlossomClusterTexture(scene, uid));
  const yellowBlossomMat = reg(new StandardMaterial(`sv_ybm_${uid}`, scene));
  yellowBlossomMat.diffuseTexture = yellowBlossomTex;
  yellowBlossomMat.useAlphaFromDiffuseTexture = true;
  yellowBlossomMat.specularColor = new Color3(0.12, 0.12, 0.06);
  yellowBlossomMat.backFaceCulling = false;

  // --- 1. TALL WHITE TAPERED SQUARE CERAMIC VASE (y = 0 .. 0.58m) ---
  const vaseH = 0.58;
  const vase = reg(
    MeshBuilder.CreateCylinder(
      `sv_vase_${uid}`,
      { diameterTop: 0.43, diameterBottom: 0.31, height: vaseH, tessellation: 4 },
      scene
    )
  );
  vase.parent = parent;
  vase.position.set(0, vaseH * 0.5, 0);
  vase.rotation.y = Math.PI * 0.25; // crisp square faces aligned with X/Z!
  vase.material = vaseMat;
  tagPickable(vase, uid, 'vase', 'Jarro Branco (1,26m)');

  // Subtle dark floral foam / soil top recessed inside the mouth
  const soil = reg(
    MeshBuilder.CreateCylinder(
      `sv_soil_${uid}`,
      { diameter: 0.38, height: 0.04, tessellation: 4 },
      scene
    )
  );
  soil.parent = parent;
  soil.position.set(0, vaseH - 0.025, 0);
  soil.rotation.y = Math.PI * 0.25;
  soil.material = soilMat;
  soil.isPickable = false;

  // --- 2. SWAYING BOUQUET PIVOT (anchored at vase mouth y = 0.55) ---
  const bouquetPivot = reg(new TransformNode(`sv_bq_${uid}`, scene));
  bouquetPivot.parent = parent;
  bouquetPivot.position.set(0, 0.55, 0);

  // Helper to place a curved-looking alpha frond card fanning outward from center
  const addFrond = (
    name: string,
    w: number,
    h: number,
    yaw: number,
    tiltX: number,
    rollZ: number,
    ox: number,
    oy: number,
    oz: number,
    bright: boolean
  ) => {
    const p = reg(new TransformNode(`${name}_p`, scene));
    p.parent = bouquetPivot;
    p.position.set(ox, oy, oz);
    p.rotation.set(tiltX, yaw, rollZ);

    const card = reg(
      MeshBuilder.CreatePlane(name, { width: w, height: h, sideOrientation: Mesh.DOUBLESIDE }, scene)
    );
    card.parent = p;
    card.position.set(0, h * 0.42, 0);
    card.material = bright ? brightPalmMat : darkPalmMat;
    tagPickable(card, uid, 'flowers', 'Folhagem de Palmeira');
  };

  // Lower tier: deep dark glossy palm fronds cascading gracefully around the vase rim!
  addFrond(`sv_fl1_${uid}`, 0.30, 0.40, 0.2, 1.12, 0.15, 0.06, 0.02, 0.10, false);
  addFrond(`sv_fl2_${uid}`, 0.30, 0.38, -0.55, 1.16, -0.18, -0.06, 0.01, 0.10, false);
  addFrond(`sv_fl3_${uid}`, 0.28, 0.36, 1.25, 1.08, 0.1, 0.11, 0.02, -0.02, false);
  addFrond(`sv_fl4_${uid}`, 0.28, 0.36, -1.35, 1.1, -0.12, -0.10, 0.01, -0.02, false);
  addFrond(`sv_fl5_${uid}`, 0.28, 0.38, 2.75, 1.02, 0.0, 0.0, 0.03, -0.09, false);
  addFrond(`sv_fl6_${uid}`, 0.26, 0.34, -2.55, 1.05, 0.12, -0.06, 0.02, -0.08, false);

  // Upper tier: vibrant brighter arching palm fronds framing the hero sunflowers!
  addFrond(`sv_fu1_${uid}`, 0.29, 0.42, 0.92, 0.88, -0.25, 0.11, 0.08, 0.07, true); // hero left frond!
  addFrond(`sv_fu2_${uid}`, 0.26, 0.36, -0.82, 0.82, 0.18, -0.09, 0.08, 0.06, true);
  addFrond(`sv_fu3_${uid}`, 0.25, 0.34, 0.15, 0.96, 0.05, 0.02, 0.05, 0.09, true);
  addFrond(`sv_fu4_${uid}`, 0.25, 0.35, 2.1, 0.72, -0.1, 0.06, 0.09, -0.06, true);

  // --- 3. THREE BIG ORANGE-GOLD SUNFLOWERS (matching the photo!) ---
  const addSunflower = (
    name: string,
    x: number,
    y: number,
    z: number,
    diam: number,
    rx: number,
    ry: number
  ) => {
    // Stem reaching down into vase soil
    const stem = reg(
      MeshBuilder.CreateTube(
        `${name}_st`,
        {
          path: [new Vector3(x * 0.25, -0.02, z * 0.25), new Vector3(x * 0.7, y * 0.5, z * 0.7), new Vector3(x, y, z)],
          radius: 0.0085,
          tessellation: 6,
        },
        scene
      )
    );
    stem.parent = bouquetPivot;
    stem.material = stemMat;
    stem.isPickable = false;

    const headPivot = reg(new TransformNode(`${name}_hp`, scene));
    headPivot.parent = bouquetPivot;
    headPivot.position.set(x, y, z);
    headPivot.rotation.set(rx, ry, 0);

    // Layered double flower plane for crisp full petals from oblique angles
    const face = reg(
      MeshBuilder.CreatePlane(`${name}_f`, { width: diam, height: diam, sideOrientation: Mesh.DOUBLESIDE }, scene)
    );
    face.parent = headPivot;
    face.rotation.y = Math.PI;
    face.material = sunflowerMat;
    tagPickable(face, uid, 'flowers', 'Girassol');

    // Subtle 3D domed dark-brown fuzzy seed center protruding forward (+Z)
    const dome = reg(
      MeshBuilder.CreateSphere(`${name}_dm`, { diameter: diam * 0.34, segments: 10 }, scene)
    );
    dome.parent = headPivot;
    dome.position.set(0, 0, 0.008);
    dome.scaling.set(1, 1, 0.35);
    dome.material = seedCenterMat;
    tagPickable(dome, uid, 'flowers', 'Girassol');
  };

  // Exact trio from photo: hero front-center/left, companion right, upper-left tilted sunflower
  addSunflower(`sv_sf1_${uid}`, 0.04, 0.29, 0.13, 0.25, -0.35, -0.18);
  addSunflower(`sv_sf2_${uid}`, -0.14, 0.25, 0.09, 0.22, -0.38, 0.22);
  addSunflower(`sv_sf3_${uid}`, 0.14, 0.42, -0.02, 0.21, -0.78, -0.32);

  // --- 4. TALL BRANCHING TWIGS WITH LEMON-YELLOW BLOSSOM CLUSTERS (reaching 1.26m!) ---
  const branches: Array<{ pts: Vector3[]; clusters: Array<{ x: number; y: number; z: number; s: number; ry: number }> }> = [
    {
      pts: [new Vector3(0.0, 0, 0), new Vector3(0.05, 0.34, -0.03), new Vector3(0.11, 0.69, -0.05)], // top ~1.24m!
      clusters: [
        { x: 0.09, y: 0.62, z: -0.04, s: 0.22, ry: 0.2 },
        { x: 0.06, y: 0.46, z: -0.02, s: 0.20, ry: 1.4 },
      ],
    },
    {
      pts: [new Vector3(-0.02, 0, 0), new Vector3(-0.06, 0.35, -0.04), new Vector3(-0.10, 0.70, -0.06)], // top ~1.25m!
      clusters: [
        { x: -0.09, y: 0.61, z: -0.05, s: 0.23, ry: -0.3 },
        { x: -0.04, y: 0.45, z: -0.03, s: 0.20, ry: 1.9 },
      ],
    },
    {
      pts: [new Vector3(-0.04, 0, 0.02), new Vector3(-0.16, 0.28, 0.01), new Vector3(-0.27, 0.50, 0.04)],
      clusters: [
        { x: -0.23, y: 0.42, z: 0.04, s: 0.20, ry: 0.6 },
      ],
    },
    {
      pts: [new Vector3(0.03, 0, 0.02), new Vector3(0.12, 0.28, 0.01), new Vector3(0.18, 0.54, -0.02)],
      clusters: [
        { x: 0.16, y: 0.48, z: -0.01, s: 0.19, ry: -0.8 },
      ],
    },
    // Little trailing yellow accent drooping near front-right edge of the vase (visible in photo!)
    {
      pts: [new Vector3(-0.06, 0.02, 0.08), new Vector3(-0.12, 0.0, 0.14), new Vector3(-0.14, -0.10, 0.17)],
      clusters: [
        { x: -0.13, y: -0.04, z: 0.16, s: 0.15, ry: 0.25 },
      ],
    },
  ];

  branches.forEach((br, bi) => {
    const twig = reg(
      MeshBuilder.CreateTube(
        `sv_tw_${uid}_${bi}`,
        { path: br.pts, radius: 0.006, tessellation: 6 },
        scene
      )
    );
    twig.parent = bouquetPivot;
    twig.material = stemMat;
    twig.isPickable = false;

    br.clusters.forEach((cl, ci) => {
      // Crossed double cards so the tiny yellow blossoms look lush and 3D from every angle!
      for (let k = 0; k < 2; k++) {
        const card = reg(
          MeshBuilder.CreatePlane(
            `sv_yb_${uid}_${bi}_${ci}_${k}`,
            { width: cl.s, height: cl.s, sideOrientation: Mesh.DOUBLESIDE },
            scene
          )
        );
        card.parent = bouquetPivot;
        card.position.set(cl.x, cl.y, cl.z);
        card.rotation.y = cl.ry + k * (Math.PI * 0.5);
        card.material = yellowBlossomMat;
        tagPickable(card, uid, 'flowers', 'Florzinhas Amarelas');
      }
    });
  });

  // --- Subtle indoor breeze & interactive rustle state ---
  let time = Math.random() * 10;
  let jiggleAmp = 0;
  let jigglePhase = 0;

  return {
    update: (dt: number) => {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      time += safeDt;
      if (jiggleAmp > 0.002) {
        jigglePhase += safeDt * 14;
        jiggleAmp *= Math.exp(-safeDt * 4.5);
      } else {
        jiggleAmp = 0;
      }
      const swayX = Math.sin(time * 0.9) * 0.012 + Math.sin(jigglePhase) * jiggleAmp;
      const swayZ = Math.cos(time * 0.72) * 0.012 + Math.cos(jigglePhase * 0.85) * jiggleAmp * 0.8;
      bouquetPivot.rotation.set(swayX, 0, swayZ);
    },
    interact: (partKey?: string) => {
      jiggleAmp = 0.09;
      jigglePhase = 0;
      if (partKey === 'vase') {
        return { msg: 'Jarro branco de decoração (1,26m)', sound: 'click' };
      }
      return { msg: 'Arranjo de girassóis e folhagens balançou!', sound: 'fabric' };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2D CATALOG PREVIEW
// =========================================================================

export function renderSunflowerVasePreviewDataUrl(): string {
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

  // Floor shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(80, 110, 22, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tall white tapered square ceramic vase
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(64, 62);
  ctx.lineTo(96, 62);
  ctx.lineTo(90, 110);
  ctx.lineTo(70, 110);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(80, 62);
  ctx.lineTo(96, 62);
  ctx.lineTo(90, 110);
  ctx.lineTo(80, 110);
  ctx.closePath();
  ctx.fill();

  // Dark twigs & small bright yellow blossoms reaching top
  ctx.strokeStyle = '#5c4033';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, 58); ctx.lineTo(72, 16);
  ctx.moveTo(84, 58); ctx.lineTo(92, 14);
  ctx.moveTo(80, 56); ctx.lineTo(108, 30);
  ctx.stroke();

  [
    [72, 18], [84, 15], [96, 20], [66, 28], [104, 29], [80, 26], [92, 34],
  ].forEach(([bx, by]) => {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
  });

  // Layered green palm fronds
  ctx.fillStyle = '#1f4f28';
  ctx.beginPath();
  ctx.ellipse(62, 62, 18, 8, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(98, 60, 19, 8, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4e8f35';
  ctx.beginPath();
  ctx.ellipse(60, 48, 16, 7, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(96, 50, 14, 6, 0.6, 0, Math.PI * 2);
  ctx.fill();

  // Two vivid orange-gold sunflowers
  const drawSf = (x: number, y: number, r: number) => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#f59e0b' : '#ea580c';
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.6, r * 0.3, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2b150e';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  };
  drawSf(77, 46, 8);
  drawSf(92, 48, 6.8);

  // Height badge
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 62, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('1,26m', 10, 14);

  return c.toDataURL('image/png');
}
