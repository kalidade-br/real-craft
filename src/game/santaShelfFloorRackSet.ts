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

export const SANTA_WALL_SHELF_ID = 'prateleira_canto_papai_noel';
export const FLOOR_RACK_CLUTTER_ID = 'rack_chao_bagunca';

export const SANTA_FLOOR_RACK_IDS = new Set<string>([
  SANTA_WALL_SHELF_ID,
  FLOOR_RACK_CLUTTER_ID,
]);

export type SantaRackSoundKind = 'jingle' | 'fabric' | 'crinkle' | 'snap' | 'clatter' | 'click';

export interface SantaRackHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: SantaRackSoundKind;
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
  furnitureId: string,
  partKey?: string,
  partLabel?: string
): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = { furnitureUid: uid, furnitureId, partKey, partLabel };
}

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
      if (y < -sy * 0.2) y = -sy * 0.2 + (y + sy * 0.2) * 0.25;
      const n1 = Math.sin(x * 16 + seed) * Math.cos(z * 14 + seed * 1.5);
      const n2 = Math.sin(y * 22 - x * 12 + seed * 0.7);
      const disp = 1 + (n1 * 0.62 + n2 * 0.38) * roughness;
      pos[i] = x * disp;
      pos[i + 1] = y * (0.94 + Math.abs(n1) * roughness * 0.75);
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

/** Creates a rounded-front horizontal shelf slab matching the sage-green floor rack (zero earcut dependency) */
function createRoundedShelfMesh(
  name: string,
  scene: Scene,
  width: number,
  depth: number,
  height: number,
  radius: number
): Mesh {
  const r = Math.min(radius, width * 0.42, depth * 0.42);
  const backBox = MeshBuilder.CreateBox(
    `${name}_bk`,
    { width, height, depth: depth - r },
    scene
  );
  backBox.position.set(0, height * 0.5, -r * 0.5);

  const frontStrip = MeshBuilder.CreateBox(
    `${name}_fs`,
    { width: width - r * 2, height, depth: r },
    scene
  );
  frontStrip.position.set(0, height * 0.5, depth * 0.5 - r * 0.5);

  const cLeft = MeshBuilder.CreateCylinder(
    `${name}_cl`,
    { diameter: r * 2, height, tessellation: 14 },
    scene
  );
  cLeft.position.set(width * 0.5 - r, height * 0.5, depth * 0.5 - r);

  const cRight = MeshBuilder.CreateCylinder(
    `${name}_cr`,
    { diameter: r * 2, height, tessellation: 14 },
    scene
  );
  cRight.position.set(-width * 0.5 + r, height * 0.5, depth * 0.5 - r);

  const merged = Mesh.MergeMeshes([backBox, frontStrip, cLeft, cRight], true, true, undefined, false, false);
  if (!merged) {
    const fallback = MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    fallback.position.y = height * 0.5;
    return fallback;
  }
  merged.name = name;
  merged.refreshBoundingInfo();
  return merged;
}

// =========================================================================
// PROCEDURAL TEXTURES
// =========================================================================

function createSpeckledGraniteTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`sf_gr_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(90321);
  ctx.fillStyle = '#8b8a84';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 3600; i++) {
    const v = rnd();
    ctx.fillStyle =
      v < 0.34 ? '#34332f' : v < 0.65 ? '#c4c1b8' : v < 0.85 ? '#6d6962' : '#e5e2d8';
    const sz = 1 + rnd() * 3.2;
    ctx.fillRect(rnd() * S, rnd() * S, sz, sz);
  }
  tex.update();
  return tex;
}

function createMothersDayPlaqueTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`sf_mdp_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#e8e4da';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#7c7669';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, S - 20, S - 20);
  // Decorative dark red roses along left and right borders
  [
    [34, 62],
    [34, 118],
    [222, 66],
    [222, 122],
    [128, 224],
  ].forEach(([rx, ry]) => {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(rx, ry, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.arc(rx - 3, ry - 3, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#292524';
  ctx.font = 'italic 15px serif';
  ctx.textAlign = 'center';
  ctx.fillText('Mãe, agradeço', 128, 66);
  ctx.fillText('todo apoio e', 128, 92);
  ctx.fillText('carinho em todos', 128, 118);
  ctx.fillText('os momentos.', 128, 144);
  ctx.fillStyle = '#4c1d1d';
  ctx.font = 'bold italic 19px serif';
  ctx.fillText('Feliz dia das Mães', 128, 194);
  tex.update();
  return tex;
}

function createPortraitFrameTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 256;
  const H = 256;
  const tex = new DynamicTexture(`sf_prt_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  // Soft warm pastel backdrop
  ctx.fillStyle = '#e8c8d4';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#c48ea2';
  ctx.fillRect(0, 0, 120, H);
  // Cute cartoon girl face on left side (matching photo behind Santa!)
  ctx.fillStyle = '#f5d0c5';
  ctx.beginPath();
  ctx.arc(64, 110, 34, 0, Math.PI * 2);
  ctx.fill();
  // Pink hat/hair
  ctx.fillStyle = '#d96b98';
  ctx.beginPath();
  ctx.arc(64, 92, 36, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#4a3228';
  ctx.fillRect(30, 108, 16, 48);
  ctx.fillRect(82, 108, 16, 48);
  // Big cute eyes & smile
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(52, 112, 5, 0, Math.PI * 2);
  ctx.arc(76, 112, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9f1239';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 122, 8, 0.2, Math.PI - 0.2);
  ctx.stroke();
  tex.update();
  return tex;
}

function createTropicalPrintTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`rk_trp_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(44112);
  // Deep ocean teal-green base
  ctx.fillStyle = '#1f5e52';
  ctx.fillRect(0, 0, S, S);
  // Layered botanical palm leaves in sage, mint & cream
  for (let i = 0; i < 42; i++) {
    ctx.save();
    ctx.translate(rnd() * S, rnd() * S);
    ctx.rotate(rnd() * Math.PI * 2);
    ctx.fillStyle =
      i % 4 === 0 ? '#d8e2c8' : i % 3 === 0 ? '#6aa88e' : i % 2 === 0 ? '#2f7a68' : '#143f37';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 + rnd() * 22, 8 + rnd() * 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  tex.update();
  return tex;
}

function createT60BagTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`rk_t60_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#a8c6df';
  ctx.fillRect(0, 0, S, S);
  // Subtle fabric creases
  ctx.strokeStyle = 'rgba(65,98,132,0.22)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 72);
  ctx.lineTo(S, 118);
  ctx.moveTo(0, 178);
  ctx.lineTo(S, 144);
  ctx.stroke();
  // Bold white "T60" lettering matching photo!
  ctx.fillStyle = 'rgba(248,250,252,0.92)';
  ctx.font = 'bold 92px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('T60', S * 0.52, S * 0.52);
  tex.update();
  return tex;
}

// =========================================================================
// 1. WALL-MOUNTED GRANITE SHELVES WITH SANTA CLAUS (prateleira_canto_papai_noel)
// =========================================================================

export function buildSantaShelfTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Main granite wall shelf (~1 block wide) + left angled wing (~0.45 block) -> ~1.45 blocks total
  b.addBox(-0.18, 0.04, -0.02, 0.94, 0.036, 0.28, '#8b8a84');
  b.addBox(0.49, 0.04, 0.06, 0.44, 0.036, 0.24, '#8b8a84');
  // Silhouettes for frame, Santa, plant & plaque
  b.addBox(-0.22, 0.34, -0.10, 0.48, 0.54, 0.06, '#573b2c');
  b.addBox(-0.18, 0.28, 0.01, 0.22, 0.44, 0.16, '#f8fafc');
  b.addBox(0.10, 0.20, 0.02, 0.24, 0.30, 0.22, '#1f4f2b');
  b.addBox(0.50, 0.20, 0.06, 0.28, 0.30, 0.06, '#e8e4da');
  return b.toMesh('tpl_prateleira_canto_papai_noel', scene, material);
}

export function buildSantaShelfCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(-0.18, 0.038, -0.12, 0.72, 0.024, 0.04, '#6d6962');
  return b.toMesh('carcass_prateleira_canto_papai_noel', scene, material);
}

export function attachSantaShelfParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): SantaRackHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const graniteTex = reg(createSpeckledGraniteTexture(scene, uid));
  const graniteMat = reg(new StandardMaterial(`sf_gm_${uid}`, scene));
  graniteMat.diffuseTexture = graniteTex;
  graniteMat.specularColor = new Color3(0.55, 0.55, 0.52);
  graniteMat.specularPower = 54;

  const whiteMat = reg(new StandardMaterial(`sf_wm_${uid}`, scene));
  whiteMat.diffuseColor = new Color3(0.95, 0.94, 0.92);
  whiteMat.specularColor = new Color3(0.28, 0.28, 0.28);

  const darkWoodMat = reg(new StandardMaterial(`sf_dw_${uid}`, scene));
  darkWoodMat.diffuseColor = new Color3(0.22, 0.14, 0.1);

  const pinkBorderMat = reg(new StandardMaterial(`sf_pb_${uid}`, scene));
  pinkBorderMat.diffuseColor = new Color3(0.84, 0.56, 0.62);

  const blackMat = reg(new StandardMaterial(`sf_bk_${uid}`, scene));
  blackMat.diffuseColor = new Color3(0.11, 0.11, 0.13);

  const skinMat = reg(new StandardMaterial(`sf_sk_${uid}`, scene));
  skinMat.diffuseColor = new Color3(0.92, 0.76, 0.66);

  const goldMat = reg(new StandardMaterial(`sf_au_${uid}`, scene));
  goldMat.diffuseColor = new Color3(0.96, 0.76, 0.18);
  goldMat.specularColor = new Color3(1, 0.96, 0.72);
  goldMat.specularPower = 86;

  const redMat = reg(new StandardMaterial(`sf_rd_${uid}`, scene));
  redMat.diffuseColor = new Color3(0.68, 0.12, 0.16);

  const leafDarkMat = reg(new StandardMaterial(`sf_ld_${uid}`, scene));
  leafDarkMat.diffuseColor = new Color3(0.14, 0.3, 0.16);

  const leafMidMat = reg(new StandardMaterial(`sf_lm_${uid}`, scene));
  leafMidMat.diffuseColor = new Color3(0.24, 0.42, 0.2);

  // --- Main horizontal granite shelf (right/center) ---
  const mainLedge = reg(
    MeshBuilder.CreateBox(`sf_ml_${uid}`, { width: 0.94, height: 0.036, depth: 0.28 }, scene)
  );
  mainLedge.parent = parent;
  mainLedge.position.set(-0.18, 0.04, -0.02);
  mainLedge.material = graniteMat;
  tagPickable(mainLedge, uid, SANTA_WALL_SHELF_ID, 'shelf', 'Prateleira de Granito');

  // --- Left slightly-angled granite wing shelf (corner look!) ---
  const wingPivot = reg(new TransformNode(`sf_wp_${uid}`, scene));
  wingPivot.parent = parent;
  wingPivot.position.set(0.28, 0.04, -0.02);
  wingPivot.rotation.y = 0.28;

  const wingLedge = reg(
    MeshBuilder.CreateBox(`sf_wl_${uid}`, { width: 0.46, height: 0.036, depth: 0.24 }, scene)
  );
  wingLedge.parent = wingPivot;
  wingLedge.position.set(0.21, 0, 0.02);
  wingLedge.material = graniteMat;
  tagPickable(wingLedge, uid, SANTA_WALL_SHELF_ID, 'shelf', 'Prateleira de Granito');

  const sY = 0.058;

  // --- Left wing items: Tall pink bottle + Mother's Day framed plaque ---
  const pinkMat = reg(new StandardMaterial(`sf_pk_${uid}`, scene));
  pinkMat.diffuseColor = new Color3(0.92, 0.34, 0.62);
  const pinkBottle = reg(
    MeshBuilder.CreateCylinder(`sf_pb2_${uid}`, { diameter: 0.11, height: 0.34, tessellation: 14 }, scene)
  );
  pinkBottle.parent = wingPivot;
  pinkBottle.position.set(0.36, 0.19, -0.02);
  pinkBottle.material = pinkMat;
  tagPickable(pinkBottle, uid, SANTA_WALL_SHELF_ID, 'pink_bottle', 'Garrafa Rosa');

  const plaquePivot = reg(new TransformNode(`sf_plqp_${uid}`, scene));
  plaquePivot.parent = wingPivot;
  plaquePivot.position.set(0.18, 0.018, 0.04);
  plaquePivot.rotation.x = -0.18;
  const plaqueTex = reg(createMothersDayPlaqueTexture(scene, uid));
  const plaqueMat = reg(new StandardMaterial(`sf_plqm_${uid}`, scene));
  plaqueMat.diffuseTexture = plaqueTex;
  const plaqueBox = reg(
    MeshBuilder.CreateBox(`sf_plq_${uid}`, { width: 0.28, height: 0.28, depth: 0.022 }, scene)
  );
  plaqueBox.parent = plaquePivot;
  plaqueBox.position.set(0, 0.14, 0);
  plaqueBox.material = plaqueMat;
  tagPickable(plaqueBox, uid, SANTA_WALL_SHELF_ID, 'plaque', 'Quadro Feliz Dia das Mães');

  // --- Main shelf: Leaning Portrait Frame behind Santa ---
  const framePivot = reg(new TransformNode(`sf_frp_${uid}`, scene));
  framePivot.parent = parent;
  framePivot.position.set(-0.08, sY, -0.11);
  framePivot.rotation.x = -0.12;
  const frameOuter = reg(
    MeshBuilder.CreateBox(`sf_fo_${uid}`, { width: 0.56, height: 0.58, depth: 0.032 }, scene)
  );
  frameOuter.parent = framePivot;
  frameOuter.position.set(0, 0.29, 0);
  frameOuter.material = darkWoodMat;
  tagPickable(frameOuter, uid, SANTA_WALL_SHELF_ID, 'frame', 'Porta-Retrato');

  const framePinkTrim = reg(
    MeshBuilder.CreateBox(`sf_fpt_${uid}`, { width: 0.036, height: 0.58, depth: 0.034 }, scene)
  );
  framePinkTrim.parent = framePivot;
  framePinkTrim.position.set(0.28, 0.29, 0.002);
  framePinkTrim.material = pinkBorderMat;
  framePinkTrim.isPickable = false;

  const prtTex = reg(createPortraitFrameTexture(scene, uid));
  const prtMat = reg(new StandardMaterial(`sf_prtm_${uid}`, scene));
  prtMat.diffuseTexture = prtTex;
  const prtFace = reg(
    MeshBuilder.CreateBox(`sf_pf_${uid}`, { width: 0.48, height: 0.50, depth: 0.012 }, scene)
  );
  prtFace.parent = framePivot;
  prtFace.position.set(0, 0.29, 0.016);
  prtFace.material = prtMat;
  tagPickable(prtFace, uid, SANTA_WALL_SHELF_ID, 'frame', 'Porta-Retrato');

  // --- Star of the show: White Santa Claus Doll playing Golden Saxophone! ---
  const santaPivot = reg(new TransformNode(`sf_snp_${uid}`, scene));
  santaPivot.parent = parent;
  santaPivot.position.set(-0.06, sY, 0.01);

  const addSantaPart = (m: Mesh, mat: StandardMaterial) => {
    reg(m);
    m.parent = santaPivot;
    m.material = mat;
    tagPickable(m, uid, SANTA_WALL_SHELF_ID, 'santa', 'Papai Noel c/ Saxofone');
    return m;
  };
  // Boots
  [-0.042, 0.042].forEach((bx, i) => {
    const boot = addSantaPart(MeshBuilder.CreateBox(`sf_sb_${uid}_${i}`, { width: 0.056, height: 0.055, depth: 0.088 }, scene), blackMat);
    boot.position.set(bx, 0.028, 0.016);
    const leg = addSantaPart(MeshBuilder.CreateCylinder(`sf_slg_${uid}_${i}`, { diameter: 0.068, height: 0.13, tessellation: 10 }, scene), whiteMat);
    leg.position.set(bx, 0.11, 0);
  });
  // Fluffy white coat torso
  const torso = addSantaPart(MeshBuilder.CreateCylinder(`sf_st_${uid}`, { diameterTop: 0.15, diameterBottom: 0.19, height: 0.19, tessellation: 12 }, scene), whiteMat);
  torso.position.set(0, 0.245, 0);
  // Subtle red ribbon tie / belt detail
  const tie = addSantaPart(MeshBuilder.CreateBox(`sf_sti_${uid}`, { width: 0.026, height: 0.11, depth: 0.02 }, scene), redMat);
  tie.position.set(-0.01, 0.26, 0.082);
  // Arms
  [-0.095, 0.095].forEach((ax, i) => {
    const arm = addSantaPart(MeshBuilder.CreateCylinder(`sf_sa_${uid}_${i}`, { diameter: 0.058, height: 0.13, tessellation: 10 }, scene), whiteMat);
    arm.position.set(ax, 0.265, 0.02);
    arm.rotation.z = i === 0 ? -0.45 : 0.45;
    arm.rotation.x = 0.4;
  });
  // Warm peach head + beard + furry hood
  const head = addSantaPart(MeshBuilder.CreateSphere(`sf_sh_${uid}`, { diameter: 0.125, segments: 12 }, scene), skinMat);
  head.position.set(0, 0.39, 0.01);
  const beard = addSantaPart(MeshBuilder.CreateSphere(`sf_sbd_${uid}`, { diameterX: 0.145, diameterY: 0.11, diameterZ: 0.105, segments: 10 }, scene), whiteMat);
  beard.position.set(0, 0.352, 0.042);
  const hood = addSantaPart(MeshBuilder.CreateSphere(`sf_shd_${uid}`, { diameterX: 0.165, diameterY: 0.155, diameterZ: 0.15, segments: 12 }, scene), whiteMat);
  hood.position.set(0, 0.41, -0.018);
  // Eyes
  [-0.022, 0.022].forEach((ex, i) => {
    const eye = reg(MeshBuilder.CreateSphere(`sf_se_${uid}_${i}`, { diameter: 0.016, segments: 6 }, scene));
    eye.parent = santaPivot;
    eye.position.set(ex, 0.402, 0.068);
    eye.material = blackMat;
    eye.isPickable = false;
  });
  // Shiny golden saxophone!
  const saxPath = [
    new Vector3(0.015, 0.35, 0.095),
    new Vector3(0.032, 0.27, 0.112),
    new Vector3(0.045, 0.22, 0.112),
    new Vector3(0.072, 0.225, 0.112),
    new Vector3(0.088, 0.268, 0.11),
  ];
  const saxTube = addSantaPart(MeshBuilder.CreateTube(`sf_sax_${uid}`, { path: saxPath, radius: 0.012, tessellation: 8 }, scene), goldMat);
  saxTube.isPickable = true;
  const saxBell = addSantaPart(MeshBuilder.CreateCylinder(`sf_sbl_${uid}`, { diameterTop: 0.048, diameterBottom: 0.018, height: 0.045, tessellation: 10 }, scene), goldMat);
  saxBell.position.set(0.092, 0.285, 0.11);
  saxBell.rotation.z = -0.35;

  // --- Tiny white mini pot with succulent right next to Santa's left foot ---
  const miniPivot = reg(new TransformNode(`sf_mnp_${uid}`, scene));
  miniPivot.parent = parent;
  miniPivot.position.set(0.11, sY, 0.05);
  const miniPot = reg(MeshBuilder.CreateBox(`sf_mp_${uid}`, { width: 0.088, height: 0.088, depth: 0.088 }, scene));
  miniPot.parent = miniPivot;
  miniPot.position.set(0, 0.044, 0);
  miniPot.material = whiteMat;
  tagPickable(miniPot, uid, SANTA_WALL_SHELF_ID, 'mini_plant', 'Vasinho Mini');
  const miniLeaf = reg(createCrumpledMound(`sf_mlf_${uid}`, scene, 0.095, 0.075, 0.095, 4.1, 0.28, 8));
  miniLeaf.parent = miniPivot;
  miniLeaf.position.set(0, 0.105, 0);
  miniLeaf.material = leafMidMat;
  tagPickable(miniLeaf, uid, SANTA_WALL_SHELF_ID, 'mini_plant', 'Suculenta');

  // --- Small lying dark-red plush/doll tucked right in front of Santa ---
  const redPlush = reg(createCrumpledMound(`sf_rp_${uid}`, scene, 0.17, 0.046, 0.068, 7.2, 0.25, 8));
  redPlush.parent = parent;
  redPlush.position.set(-0.18, sY + 0.022, 0.078);
  redPlush.rotation.y = 0.22;
  redPlush.material = redMat;
  tagPickable(redPlush, uid, SANTA_WALL_SHELF_ID, 'santa', 'Enfeite Vermelho');

  // --- White ceramic round planter pot w/ black drip rim & lush dark green leaves (right side -X!) ---
  const plantPivot = reg(new TransformNode(`sf_plp_${uid}`, scene));
  plantPivot.parent = parent;
  plantPivot.position.set(-0.38, sY, 0.01);

  const potBody = reg(MeshBuilder.CreateCylinder(`sf_ptb_${uid}`, { diameterTop: 0.23, diameterBottom: 0.21, height: 0.135, tessellation: 16 }, scene));
  potBody.parent = plantPivot;
  potBody.position.set(0, 0.068, 0);
  potBody.material = whiteMat;
  tagPickable(potBody, uid, SANTA_WALL_SHELF_ID, 'plant', 'Vaso Branco c/ Planta');

  const potRim = reg(MeshBuilder.CreateCylinder(`sf_ptr_${uid}`, { diameter: 0.235, height: 0.028, tessellation: 16 }, scene));
  potRim.parent = plantPivot;
  potRim.position.set(0, 0.132, 0);
  potRim.material = blackMat;
  potRim.isPickable = false;

  // Lush radiating dark fern leaves + tall broad leaf matching photo!
  const bigLeaf = reg(MeshBuilder.CreateSphere(`sf_blf_${uid}`, { diameterX: 0.15, diameterY: 0.28, diameterZ: 0.025, segments: 10 }, scene));
  bigLeaf.parent = plantPivot;
  bigLeaf.position.set(0.05, 0.28, -0.02);
  bigLeaf.rotation.z = 0.2;
  bigLeaf.material = leafDarkMat;
  tagPickable(bigLeaf, uid, SANTA_WALL_SHELF_ID, 'plant', 'Planta');

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lf = reg(MeshBuilder.CreateBox(`sf_lf_${uid}_${i}`, { width: 0.05, height: 0.18, depth: 0.012 }, scene));
    lf.parent = plantPivot;
    lf.position.set(Math.cos(a) * 0.075, 0.21, Math.sin(a) * 0.075);
    lf.rotation.set(Math.sin(a) * 0.62, -a, -Math.cos(a) * 0.62);
    lf.material = i % 2 === 0 ? leafMidMat : leafDarkMat;
    lf.isPickable = false;
  }

  // --- Animation State ---
  let santaBounce = 0;
  let frameWobble = 0;
  let plantSway = 0;
  let bottleBounce = 0;
  let time = 0;

  return {
    update: (dt: number) => {
      const cdt = Math.min(0.05, Math.max(0, dt));
      time += cdt;
      if (santaBounce > 0) {
        santaBounce = Math.max(0, santaBounce - cdt * 2.1);
        santaPivot.position.y = sY + Math.sin(santaBounce * Math.PI * 2) * 0.025 * santaBounce;
        santaPivot.rotation.z = Math.sin(time * 16) * 0.12 * santaBounce;
      }
      if (frameWobble > 0) {
        frameWobble = Math.max(0, frameWobble - cdt * 2.6);
        framePivot.rotation.z = Math.sin(time * 18) * 0.06 * frameWobble;
      }
      if (plantSway > 0) {
        plantSway = Math.max(0, plantSway - cdt * 2.2);
        plantPivot.rotation.z = Math.sin(time * 14) * 0.07 * plantSway;
      }
      if (bottleBounce > 0) {
        bottleBounce = Math.max(0, bottleBounce - cdt * 3.4);
        pinkBottle.position.y = 0.19 + Math.sin(bottleBounce * Math.PI) * 0.03;
      }
    },
    interact: (partKey?: string) => {
      switch (partKey) {
        case 'santa':
          santaBounce = 1;
          return { msg: 'Papai Noel tocando saxofone dourado!', sound: 'jingle' };
        case 'plaque':
          return { msg: 'Quadro: "Feliz dia das Mães"!', sound: 'click' };
        case 'frame':
          frameWobble = 1;
          return { msg: 'Porta-retrato na prateleira de granito!', sound: 'clatter' };
        case 'plant':
        case 'mini_plant':
          plantSway = 1;
          return { msg: 'Plantinhas decorativas na prateleira!', sound: 'fabric' };
        case 'pink_bottle':
          bottleBounce = 1;
          return { msg: 'Garrafa rosa no cantinho!', sound: 'snap' };
        default:
          return { msg: 'Prateleira de Parede c/ Papai Noel · Clique no Papai Noel!', sound: 'click' };
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2. SAGE-GREEN & OAK FLOOR RACK WITH CLUTTER (rack_chao_bagunca)
// =========================================================================

export function buildFloorRackTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Two rounded sage-green shelves + oak right leg
  b.addBox(0.1, 0.14, 0, 1.44, 0.035, 0.78, '#7b9c80');
  b.addBox(0.1, 0.36, 0, 1.44, 0.035, 0.78, '#7b9c80');
  b.addBox(-0.62, 0.19, 0, 0.36, 0.38, 0.74, '#b8834d');
  // Clutter silhouettes
  b.addBox(0.46, 0.62, -0.14, 0.36, 0.52, 0.28, '#111827'); // black backpack
  b.addBox(-0.08, 0.58, -0.04, 0.72, 0.38, 0.52, '#6b1630'); // burgundy pile
  b.addBox(-0.56, 0.44, 0.22, 0.36, 0.16, 0.30, '#a8c6df'); // T60 blue bag
  return b.toMesh('tpl_rack_chao_bagunca', scene, material);
}

export function buildFloorRackCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.12, 0, 0.9, 0.02, 0.4, '#7b9c80');
  return b.toMesh('carcass_rack_chao_bagunca', scene, material);
}

export function attachFloorRackParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): SantaRackHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const sageMat = reg(new StandardMaterial(`rk_sg_${uid}`, scene));
  sageMat.diffuseColor = new Color3(0.48, 0.62, 0.49);
  sageMat.specularColor = new Color3(0.28, 0.3, 0.28);
  sageMat.specularPower = 30;

  const oakMat = reg(new StandardMaterial(`rk_ok_${uid}`, scene));
  oakMat.diffuseColor = new Color3(0.72, 0.51, 0.3);
  oakMat.specularColor = new Color3(0.32, 0.26, 0.2);

  const blackBagMat = reg(new StandardMaterial(`rk_bb_${uid}`, scene));
  blackBagMat.diffuseColor = new Color3(0.08, 0.09, 0.11);
  blackBagMat.specularColor = new Color3(0.3, 0.32, 0.35);
  blackBagMat.specularPower = 26;

  const silverMat = reg(new StandardMaterial(`rk_sv_${uid}`, scene));
  silverMat.diffuseColor = new Color3(0.84, 0.86, 0.9);
  silverMat.specularColor = new Color3(1, 1, 1);
  silverMat.specularPower = 84;

  const burgundyMat = reg(new StandardMaterial(`rk_bg_${uid}`, scene));
  burgundyMat.diffuseColor = new Color3(0.36, 0.07, 0.15);
  burgundyMat.specularColor = new Color3(0.08, 0.05, 0.06);
  burgundyMat.specularPower = 12;

  const darkNavyMat = reg(new StandardMaterial(`rk_dn_${uid}`, scene));
  darkNavyMat.diffuseColor = new Color3(0.09, 0.1, 0.13);

  const pinkClothMat = reg(new StandardMaterial(`rk_pc_${uid}`, scene));
  pinkClothMat.diffuseColor = new Color3(0.78, 0.48, 0.58);

  const greyClothMat = reg(new StandardMaterial(`rk_gc_${uid}`, scene));
  greyClothMat.diffuseColor = new Color3(0.45, 0.47, 0.5);

  const lilacClothMat = reg(new StandardMaterial(`rk_lc_${uid}`, scene));
  lilacClothMat.diffuseColor = new Color3(0.72, 0.65, 0.84);

  const whiteClothMat = reg(new StandardMaterial(`rk_wc_${uid}`, scene));
  whiteClothMat.diffuseColor = new Color3(0.92, 0.93, 0.94);

  const tropicalTex = reg(createTropicalPrintTexture(scene, uid));
  const tropicalMat = reg(new StandardMaterial(`rk_trm_${uid}`, scene));
  tropicalMat.diffuseTexture = tropicalTex;

  const t60Tex = reg(createT60BagTexture(scene, uid));
  const t60Mat = reg(new StandardMaterial(`rk_t60m_${uid}`, scene));
  t60Mat.diffuseTexture = t60Tex;

  // --- Structure: Two rounded sage-green shelves + oak right curved side panel ---
  const lowerShelf = reg(createRoundedShelfMesh(`rk_ls_${uid}`, scene, 1.38, 0.78, 0.036, 0.16));
  lowerShelf.parent = parent;
  lowerShelf.position.set(0.12, 0.13, 0);
  lowerShelf.material = sageMat;
  tagPickable(lowerShelf, uid, FLOOR_RACK_CLUTTER_ID, 'rack', 'Rack Verde de Chão');

  const upperShelf = reg(createRoundedShelfMesh(`rk_us_${uid}`, scene, 1.38, 0.78, 0.036, 0.16));
  upperShelf.parent = parent;
  upperShelf.position.set(0.12, 0.334, 0);
  upperShelf.material = sageMat;
  tagPickable(upperShelf, uid, FLOOR_RACK_CLUTTER_ID, 'rack', 'Rack Verde de Chão');

  // Support legs hidden slightly inward + wooden right side panel
  [
    [0.54, -0.26],
    [0.54, 0.24],
    [-0.22, -0.26],
  ].forEach(([lx, lz], i) => {
    const leg = reg(MeshBuilder.CreateCylinder(`rk_lg_${uid}_${i}`, { diameter: 0.055, height: 0.35, tessellation: 10 }, scene));
    leg.parent = parent;
    leg.position.set(lx, 0.175, lz);
    leg.material = oakMat;
    leg.isPickable = false;
  });

  const oakSide = reg(MeshBuilder.CreateBox(`rk_os_${uid}`, { width: 0.32, height: 0.39, depth: 0.76 }, scene));
  oakSide.parent = parent;
  oakSide.position.set(-0.62, 0.195, 0);
  oakSide.material = oakMat;
  tagPickable(oakSide, uid, FLOOR_RACK_CLUTTER_ID, 'rack', 'Lateral de Madeira');

  const topY = 0.37;

  // --- 1. Standing Black Fabric Backpack w/ Silver Zippers (back-left +X) ---
  const bpPivot = reg(new TransformNode(`rk_bpp_${uid}`, scene));
  bpPivot.parent = parent;
  bpPivot.position.set(0.46, topY, -0.14);
  const bpMain = reg(createCrumpledMound(`rk_bpm_${uid}`, scene, 0.38, 0.56, 0.28, 3.3, 0.08, 12));
  bpMain.parent = bpPivot;
  bpMain.position.set(0, 0.26, 0);
  bpMain.rotation.y = 0.22;
  bpMain.material = blackBagMat;
  tagPickable(bpMain, uid, FLOOR_RACK_CLUTTER_ID, 'backpack', 'Mochila Preta');
  const bpFront = reg(createCrumpledMound(`rk_bpf_${uid}`, scene, 0.28, 0.38, 0.12, 6.1, 0.08, 10));
  bpFront.parent = bpPivot;
  bpFront.position.set(0.02, 0.18, 0.12);
  bpFront.rotation.y = 0.22;
  bpFront.material = blackBagMat;
  tagPickable(bpFront, uid, FLOOR_RACK_CLUTTER_ID, 'backpack', 'Bolso da Mochila');
  // Shiny silver zipper pulls
  [
    [0.09, 0.31, 0.14],
    [0.03, 0.24, 0.17],
    [-0.08, 0.36, 0.10],
  ].forEach(([zx, zy, zz], i) => {
    const zip = reg(MeshBuilder.CreateBox(`rk_zp_${uid}_${i}`, { width: 0.016, height: 0.042, depth: 0.012 }, scene));
    zip.parent = bpPivot;
    zip.position.set(zx, zy, zz);
    zip.material = silverMat;
    zip.isPickable = false;
  });

  // --- 2. Dark Navy/Black Folded Clothes Base Layer ---
  const darkLayer = reg(createCrumpledMound(`rk_dl_${uid}`, scene, 0.96, 0.14, 0.52, 8.7, 0.2, 12));
  darkLayer.parent = parent;
  darkLayer.position.set(-0.08, topY + 0.055, 0.06);
  darkLayer.material = darkNavyMat;
  tagPickable(darkLayer, uid, FLOOR_RACK_CLUTTER_ID, 'clothes', 'Roupas Pretas Dobradas');

  // --- 3. Big Deep Burgundy / Maroon Sweater/Blanket Pile (center-right hero!) ---
  const burgPivot = reg(new TransformNode(`rk_bgp_${uid}`, scene));
  burgPivot.parent = parent;
  burgPivot.position.set(-0.06, topY + 0.09, -0.02);
  [
    [0, 0.14, 0, 0.72, 0.3, 0.5, 2.4],
    [-0.06, 0.28, -0.06, 0.54, 0.22, 0.38, 5.1],
    [0.14, 0.18, 0.08, 0.42, 0.2, 0.32, 9.2],
  ].forEach(([cx, cy, cz, sx, sy, sz, sd], i) => {
    const m = reg(createCrumpledMound(`rk_bm_${uid}_${i}`, scene, sx, sy, sz, sd, 0.22, 12));
    m.parent = burgPivot;
    m.position.set(cx, cy, cz);
    m.material = burgundyMat;
    tagPickable(m, uid, FLOOR_RACK_CLUTTER_ID, 'burgundy', 'Casaco / Cobertor Vinho');
  });

  // --- 4. Small Crumpled Pink, Grey & White Clothes (left side near backpack) ---
  const pinkCl = reg(createCrumpledMound(`rk_pkc_${uid}`, scene, 0.26, 0.11, 0.24, 1.5, 0.24, 10));
  pinkCl.parent = parent;
  pinkCl.position.set(0.36, topY + 0.06, 0.14);
  pinkCl.material = pinkClothMat;
  tagPickable(pinkCl, uid, FLOOR_RACK_CLUTTER_ID, 'clothes', 'Roupa Rosa');

  const greyCl = reg(createCrumpledMound(`rk_grc_${uid}`, scene, 0.24, 0.12, 0.22, 4.9, 0.24, 10));
  greyCl.parent = parent;
  greyCl.position.set(0.28, topY + 0.11, 0.08);
  greyCl.material = greyClothMat;
  tagPickable(greyCl, uid, FLOOR_RACK_CLUTTER_ID, 'clothes', 'Roupa Cinza');

  // --- 5. Tropical Green Palm-Leaf Printed Shorts/Shirt (front-center!) ---
  const tropPivot = reg(new TransformNode(`rk_trpp_${uid}`, scene));
  tropPivot.parent = parent;
  tropPivot.position.set(-0.08, topY + 0.055, 0.24);
  const tropCl = reg(createCrumpledMound(`rk_trp_${uid}`, scene, 0.36, 0.14, 0.28, 7.6, 0.22, 12));
  tropCl.parent = tropPivot;
  tropCl.position.set(0, 0.02, 0);
  tropCl.material = tropicalMat;
  tagPickable(tropCl, uid, FLOOR_RACK_CLUTTER_ID, 'tropical', 'Roupa Verde Estampada');

  // --- 6. Small Soft Lilac/Lavender Cloth Peeking at Front Edge ---
  const lilacCl = reg(createCrumpledMound(`rk_llc_${uid}`, scene, 0.2, 0.09, 0.18, 2.8, 0.24, 10));
  lilacCl.parent = parent;
  lilacCl.position.set(0.14, topY + 0.04, 0.32);
  lilacCl.material = lilacClothMat;
  tagPickable(lilacCl, uid, FLOOR_RACK_CLUTTER_ID, 'clothes', 'Pano Lilás');

  // --- 7. Baby-Blue "T60" Bag/Hoodie Draped on Front-Right Edge (-X) ---
  const t60Pivot = reg(new TransformNode(`rk_t60p_${uid}`, scene));
  t60Pivot.parent = parent;
  t60Pivot.position.set(-0.48, topY + 0.06, 0.22);
  const t60Bag = reg(createCrumpledMound(`rk_t60_${uid}`, scene, 0.42, 0.21, 0.32, 3.7, 0.16, 12));
  t60Bag.parent = t60Pivot;
  t60Bag.position.set(0, 0.02, 0);
  t60Bag.rotation.y = -0.35;
  t60Bag.material = t60Mat;
  tagPickable(t60Bag, uid, FLOOR_RACK_CLUTTER_ID, 't60_bag', 'Bolsa Azul "T60"');

  // White shirt folded peek behind T60 bag on far right
  const whiteSh = reg(createCrumpledMound(`rk_wsh_${uid}`, scene, 0.32, 0.16, 0.32, 5.9, 0.18, 10));
  whiteSh.parent = parent;
  whiteSh.position.set(-0.52, topY + 0.12, -0.06);
  whiteSh.material = whiteClothMat;
  tagPickable(whiteSh, uid, FLOOR_RACK_CLUTTER_ID, 'clothes', 'Camiseta Branca');

  // Second black bag edge hanging off far right wooden side (-X)
  const sideBag = reg(createCrumpledMound(`rk_sdb_${uid}`, scene, 0.2, 0.34, 0.26, 8.2, 0.12, 10));
  sideBag.parent = parent;
  sideBag.position.set(-0.76, 0.22, 0.24);
  sideBag.material = blackBagMat;
  tagPickable(sideBag, uid, FLOOR_RACK_CLUTTER_ID, 'backpack', 'Bolsa Preta Lateral');

  // --- Animation State ---
  let bpBounce = 0;
  let burgBounce = 0;
  let tropBounce = 0;
  let t60Bounce = 0;

  return {
    update: (dt: number) => {
      const cdt = Math.min(0.05, Math.max(0, dt));
      if (bpBounce > 0) {
        bpBounce = Math.max(0, bpBounce - cdt * 3.2);
        bpPivot.position.y = topY + Math.sin(bpBounce * Math.PI) * 0.032;
      }
      if (burgBounce > 0) {
        burgBounce = Math.max(0, burgBounce - cdt * 2.8);
        burgPivot.position.y = topY + 0.09 + Math.sin(burgBounce * Math.PI) * 0.028;
      }
      if (tropBounce > 0) {
        tropBounce = Math.max(0, tropBounce - cdt * 3.2);
        tropPivot.position.y = topY + 0.055 + Math.sin(tropBounce * Math.PI) * 0.026;
      }
      if (t60Bounce > 0) {
        t60Bounce = Math.max(0, t60Bounce - cdt * 3.2);
        t60Pivot.position.y = topY + 0.06 + Math.sin(t60Bounce * Math.PI) * 0.028;
      }
    },
    interact: (partKey?: string) => {
      switch (partKey) {
        case 'backpack':
          bpBounce = 1;
          return { msg: 'Mochila preta com zíperes!', sound: 'snap' };
        case 'burgundy':
          burgBounce = 1;
          return { msg: 'Pilha de roupa/cobertor vinho!', sound: 'fabric' };
        case 'tropical':
          tropBounce = 1;
          return { msg: 'Roupa verde estampada tropical!', sound: 'fabric' };
        case 't60_bag':
          t60Bounce = 1;
          return { msg: 'Bolsa azul clara "T60"!', sound: 'crinkle' };
        case 'clothes':
          burgBounce = 1;
          return { msg: 'Roupas amassadas em cima do rack!', sound: 'fabric' };
        default:
          return { msg: 'Rack de Chão Verde c/ Bagunça · Clique na mochila ou nas roupas!', sound: 'click' };
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2D CATALOG PREVIEWS
// =========================================================================

export function renderSantaRackPreviewDataUrl(id: string): string {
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

  if (id === SANTA_WALL_SHELF_ID) {
    // Granite wall shelves
    ctx.fillStyle = '#8b8a84';
    ctx.fillRect(16, 78, 128, 8);
    // Mother's Day plaque + pink bottle
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(20, 44, 12, 34);
    ctx.fillStyle = '#e8e4da';
    ctx.fillRect(34, 52, 24, 26);
    // Portrait frame behind Santa
    ctx.fillStyle = '#4a2f22';
    ctx.fillRect(62, 24, 46, 54);
    ctx.fillStyle = '#e8c8d4';
    ctx.fillRect(66, 28, 38, 46);
    // White Santa Claus + gold sax
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(76, 36, 22, 42, 6);
    ctx.fill();
    ctx.fillStyle = '#f5d0c5';
    ctx.beginPath();
    ctx.arc(87, 42, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(88, 50, 7, 14);
    // White plant pot + lush green foliage
    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.arc(124, 50, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(112, 62, 24, 16);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(112, 62, 24, 4);
  } else {
    // Rounded sage green floor rack + oak leg
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(18, 102, 124, 6);
    ctx.fillStyle = '#b8834d';
    ctx.fillRect(114, 66, 24, 38);
    ctx.fillStyle = '#7b9c80';
    ctx.beginPath();
    ctx.roundRect(20, 88, 98, 9, 4);
    ctx.roundRect(20, 66, 98, 9, 4);
    ctx.fill();
    // Black backpack
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect(26, 28, 28, 40, 8);
    ctx.fill();
    // Burgundy blanket pile
    ctx.fillStyle = '#6b1630';
    ctx.beginPath();
    ctx.ellipse(78, 48, 32, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tropical green shorts + T60 baby blue bag
    ctx.fillStyle = '#1f5e52';
    ctx.fillRect(62, 58, 28, 12);
    ctx.fillStyle = '#a8c6df';
    ctx.beginPath();
    ctx.roundRect(96, 52, 34, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('T60', 104, 66);
  }

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 62, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText(id === SANTA_WALL_SHELF_ID ? 'DE PAREDE' : 'RACK CHÃO', 10, 14);

  return c.toDataURL('image/png');
}
