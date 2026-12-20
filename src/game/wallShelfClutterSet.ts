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

export const WALL_SHELF_CLUTTER_ID = 'prateleira_parede_2b';
export const WALL_SHELF_CLUTTER_IDS = new Set<string>([WALL_SHELF_CLUTTER_ID]);

// Exact requested width: 2 blocks wide (2.0m), mounted flush to wall at z = 0
export const SHELF_W = 2.0;
export const SHELF_H = 0.88; // bracket bottom y=0 to top of blue bag / frame y~0.88
export const SHELF_D = 0.36;

export interface WallShelfClutterHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'fabric' | 'click' | 'snap';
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
      { n: [0, 0, 1], v: [[cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]], shade: 1.0 },
      { n: [0, 0, -1], v: [[cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz]], shade: 0.85 },
      { n: [1, 0, 0], v: [[cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz]], shade: 0.94 },
      { n: [-1, 0, 0], v: [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz]], shade: 0.9 },
      { n: [0, 1, 0], v: [[cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz]], shade: 1.05 },
      { n: [0, -1, 0], v: [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]], shade: 0.78 },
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

function tagPart(
  mesh: Mesh,
  uid: string,
  partKey: string,
  partLabel: string
): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = {
    furnitureUid: uid,
    furnitureId: WALL_SHELF_CLUTTER_ID,
    partKey,
    partLabel,
  };
}

function createPlaidShirtTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`ws_pl_${uid}`, { width: 128, height: 128 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#c84b5c';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(255, 240, 240, 0.55)';
  for (let i = 0; i < 128; i += 24) {
    ctx.fillRect(i, 0, 7, 128);
    ctx.fillRect(0, i, 128, 7);
  }
  ctx.fillStyle = 'rgba(130, 24, 38, 0.45)';
  for (let i = 12; i < 128; i += 24) {
    ctx.fillRect(i, 0, 4, 128);
    ctx.fillRect(0, i, 128, 4);
  }
  tex.update();
  return tex;
}

function createKeyboardTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`ws_kb_${uid}`, { width: 256, height: 96 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#2d3440';
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 14; c++) {
      const kw = r === 4 && c === 4 ? 54 : 13;
      if (r === 4 && c > 4 && c < 8) continue;
      ctx.fillRect(8 + c * 17, 10 + r * 16, kw, 12);
      ctx.fillStyle = '#3f4856';
      ctx.fillRect(9 + c * 17, 11 + r * 16, kw - 2, 4);
      ctx.fillStyle = '#2d3440';
    }
  }
  tex.update();
  return tex;
}

function createBabyFrameTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`ws_fr_${uid}`, { width: 256, height: 192 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#eef0f3';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 188);

  // Top bezel brand print matching the user's photo
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('mytlouuBABY', 128, 28);

  // Subtle recessed glossy grey screen
  const sg = ctx.createLinearGradient(28, 42, 228, 160);
  sg.addColorStop(0, '#9aa3ad');
  sg.addColorStop(0.5, '#7e8792');
  sg.addColorStop(1, '#b6bec8');
  ctx.fillStyle = sg;
  ctx.fillRect(30, 42, 196, 116);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 42, 196, 116);

  tex.update();
  return tex;
}

function createOrangeLabelTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`ws_ol_${uid}`, { width: 128, height: 128 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#e86820';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(255, 245, 235, 0.9)';
  ctx.beginPath();
  ctx.roundRect(22, 26, 84, 72, 14);
  ctx.fill();
  ctx.fillStyle = '#ea580c';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BABY', 64, 56);
  ctx.fillStyle = '#9a3412';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('SABONETE', 64, 76);
  tex.update();
  return tex;
}

function createBlueBagTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`ws_bb_${uid}`, { width: 256, height: 256 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#3b7de3');
  g.addColorStop(0.55, '#2563c9');
  g.addColorStop(1, '#1a4594');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Crinkled nylon sheen creases
  ctx.strokeStyle = 'rgba(186, 218, 255, 0.25)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * 256, Math.random() * 256);
    ctx.quadraticCurveTo(
      Math.random() * 256,
      Math.random() * 256,
      Math.random() * 256,
      Math.random() * 256
    );
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(15, 34, 74, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * 256, Math.random() * 256);
    ctx.lineTo(Math.random() * 256, Math.random() * 256);
    ctx.stroke();
  }
  tex.update();
  return tex;
}

export function buildWallShelfTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  const topY = 0.28;
  // 2.0m white MDF shelf board flush to wall (z=0..0.36)
  b.addBox(0, topY - 0.018, SHELF_D * 0.5, SHELF_W, 0.036, SHELF_D, '#eef0f2');
  // 2 white L-brackets
  b.addBox(-0.56, 0.135, 0.025, 0.026, 0.27, 0.05, '#d9dce0');
  b.addBox(-0.56, 0.24, 0.16, 0.022, 0.032, 0.28, '#d9dce0');
  b.addBox(0.56, 0.135, 0.025, 0.026, 0.27, 0.05, '#d9dce0');
  b.addBox(0.56, 0.24, 0.16, 0.022, 0.032, 0.28, '#d9dce0');
  // Clutter silhouette (left plush, keyboards, center blue bag, right frame & red box)
  b.addBox(-0.62, topY + 0.18, 0.18, 0.48, 0.32, 0.26, '#8b5e42');
  b.addBox(-0.46, topY + 0.03, 0.25, 0.58, 0.04, 0.18, '#1f242d');
  b.addBox(0.02, topY + 0.24, 0.19, 0.38, 0.46, 0.28, '#2b67c7');
  b.addBox(0.32, topY + 0.09, 0.25, 0.11, 0.18, 0.08, '#e86820');
  b.addBox(0.68, topY + 0.24, 0.11, 0.44, 0.34, 0.05, '#e8ebee');
  b.addBox(0.76, topY + 0.075, 0.24, 0.38, 0.15, 0.26, '#b84255');
  return b.toMesh(`tpl_${WALL_SHELF_CLUTTER_ID}`, scene, material);
}

export function buildWallShelfCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.262, SHELF_D * 0.5, 0.04, 0.02, 0.04, '#e2e8f0');
  return b.toMesh(`carcass_${WALL_SHELF_CLUTTER_ID}`, scene, material);
}

export function attachWallShelfParts(
  root: Mesh,
  scene: Scene,
  uid: string
): WallShelfClutterHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Shared Materials ---
  const mdfMat = reg(new StandardMaterial(`ws_mdf_${uid}`, scene));
  mdfMat.diffuseColor = new Color3(0.93, 0.935, 0.94);
  mdfMat.specularColor = new Color3(0.28, 0.28, 0.3);
  mdfMat.specularPower = 36;

  const brkMat = reg(new StandardMaterial(`ws_brk_${uid}`, scene));
  brkMat.diffuseColor = new Color3(0.84, 0.85, 0.86);
  brkMat.specularColor = new Color3(0.45, 0.47, 0.5);

  const blackMat = reg(new StandardMaterial(`ws_bk_${uid}`, scene));
  blackMat.diffuseColor = new Color3(0.11, 0.125, 0.15);
  blackMat.specularColor = new Color3(0.28, 0.3, 0.34);

  const greyBagMat = reg(new StandardMaterial(`ws_gb_${uid}`, scene));
  greyBagMat.diffuseColor = new Color3(0.76, 0.78, 0.8);
  greyBagMat.specularColor = new Color3(0.32, 0.33, 0.35);

  const blueBagTex = reg(createBlueBagTexture(scene, uid));
  const blueBagMat = reg(new StandardMaterial(`ws_bbm_${uid}`, scene));
  blueBagMat.diffuseTexture = blueBagTex;
  blueBagMat.specularColor = new Color3(0.38, 0.45, 0.6);
  blueBagMat.specularPower = 34;

  const furMat = reg(new StandardMaterial(`ws_fur_${uid}`, scene));
  furMat.diffuseColor = new Color3(0.48, 0.31, 0.22);
  furMat.specularColor = new Color3(0.08, 0.06, 0.05);

  const creamMat = reg(new StandardMaterial(`ws_cr_${uid}`, scene));
  creamMat.diffuseColor = new Color3(0.9, 0.86, 0.8);
  creamMat.specularColor = new Color3(0.08, 0.08, 0.08);

  const plaidTex = reg(createPlaidShirtTexture(scene, uid));
  const plaidMat = reg(new StandardMaterial(`ws_plm_${uid}`, scene));
  plaidMat.diffuseTexture = plaidTex;
  plaidMat.specularColor = new Color3(0.08, 0.08, 0.08);

  const kbTex = reg(createKeyboardTexture(scene, uid));
  const kbMat = reg(new StandardMaterial(`ws_kbm_${uid}`, scene));
  kbMat.diffuseTexture = kbTex;
  kbMat.specularColor = new Color3(0.25, 0.26, 0.3);

  const orangeMat = reg(new StandardMaterial(`ws_or_${uid}`, scene));
  orangeMat.diffuseColor = new Color3(0.94, 0.44, 0.12);
  orangeMat.specularColor = new Color3(0.65, 0.52, 0.4);
  orangeMat.specularPower = 72;
  orangeMat.alpha = 0.92;

  const orangeCapMat = reg(new StandardMaterial(`ws_oc_${uid}`, scene));
  orangeCapMat.diffuseColor = new Color3(0.98, 0.52, 0.14);
  orangeCapMat.specularColor = new Color3(0.42, 0.34, 0.28);

  const orangeLblTex = reg(createOrangeLabelTexture(scene, uid));
  const orangeLblMat = reg(new StandardMaterial(`ws_olm_${uid}`, scene));
  orangeLblMat.diffuseTexture = orangeLblTex;

  const redBoxMat = reg(new StandardMaterial(`ws_rb_${uid}`, scene));
  redBoxMat.diffuseColor = new Color3(0.68, 0.25, 0.32);
  redBoxMat.specularColor = new Color3(0.14, 0.12, 0.13);

  const redLidMat = reg(new StandardMaterial(`ws_rl_${uid}`, scene));
  redLidMat.diffuseColor = new Color3(0.76, 0.3, 0.37);
  redLidMat.specularColor = new Color3(0.16, 0.13, 0.14);

  const frameMat = reg(new StandardMaterial(`ws_fm_${uid}`, scene));
  frameMat.diffuseColor = new Color3(0.92, 0.93, 0.94);
  frameMat.specularColor = new Color3(0.35, 0.36, 0.38);

  const frameFaceTex = reg(createBabyFrameTexture(scene, uid));
  const frameFaceMat = reg(new StandardMaterial(`ws_ffm_${uid}`, scene));
  frameFaceMat.diffuseTexture = frameFaceTex;
  frameFaceMat.emissiveColor = new Color3(0.06, 0.06, 0.07);
  frameFaceMat.specularColor = new Color3(0.45, 0.48, 0.52);

  const metalMat = reg(new StandardMaterial(`ws_mt_${uid}`, scene));
  metalMat.diffuseColor = new Color3(0.78, 0.8, 0.83);
  metalMat.specularColor = new Color3(0.92, 0.94, 0.96);
  metalMat.specularPower = 84;

  const snackGoldMat = reg(new StandardMaterial(`ws_sg_${uid}`, scene));
  snackGoldMat.diffuseColor = new Color3(0.84, 0.72, 0.42);
  snackGoldMat.specularColor = new Color3(0.75, 0.7, 0.52);

  // =========================================================================
  // 1. WHITE 2-BLOCK SHELF PLANK & L-BRACKETS (MÃO FRANCESA)
  // =========================================================================
  const topY = 0.28;
  const plank = reg(
    MeshBuilder.CreateBox(
      `ws_pk_${uid}`,
      { width: SHELF_W, height: 0.036, depth: SHELF_D },
      scene
    )
  );
  plank.parent = root;
  plank.position.set(0, topY - 0.018, SHELF_D * 0.5);
  plank.material = mdfMat;
  tagPart(plank, uid, 'shelf', 'Prateleira de Parede (2 Blocos)');

  // Thin crisp front shadow edge trim
  const frontLip = reg(
    MeshBuilder.CreateBox(
      `ws_lp_${uid}`,
      { width: SHELF_W, height: 0.01, depth: 0.008 },
      scene
    )
  );
  frontLip.parent = root;
  frontLip.position.set(0, topY - 0.034, SHELF_D - 0.002);
  frontLip.material = brkMat;
  frontLip.isPickable = false;

  // Two metal L-brackets with diagonal support rib underneath
  for (const bx of [-0.56, 0.56]) {
    const vert = reg(
      MeshBuilder.CreateBox(
        `ws_bv_${uid}_${bx}`,
        { width: 0.022, height: 0.265, depth: 0.026 },
        scene
      )
    );
    vert.parent = root;
    vert.position.set(bx, 0.132, 0.013);
    vert.material = brkMat;
    vert.isPickable = false;

    const horiz = reg(
      MeshBuilder.CreateBox(
        `ws_bh_${uid}_${bx}`,
        { width: 0.024, height: 0.022, depth: 0.285 },
        scene
      )
    );
    horiz.parent = root;
    horiz.position.set(bx, topY - 0.047, 0.142);
    horiz.material = brkMat;
    horiz.isPickable = false;

    const strut = reg(
      MeshBuilder.CreateBox(
        `ws_bs_${uid}_${bx}`,
        { width: 0.018, height: 0.34, depth: 0.018 },
        scene
      )
    );
    strut.parent = root;
    strut.position.set(bx, 0.135, 0.125);
    strut.rotation.x = 0.78;
    strut.material = brkMat;
    strut.isPickable = false;

    const screw = reg(
      MeshBuilder.CreateCylinder(
        `ws_sc_${uid}_${bx}`,
        { diameter: 0.012, height: 0.01, tessellation: 8 },
        scene
      )
    );
    screw.parent = root;
    screw.position.set(bx, 0.025, 0.028);
    screw.rotation.x = Math.PI * 0.5;
    screw.material = metalMat;
    screw.isPickable = false;
  }

  // =========================================================================
  // 2. FAR-LEFT: WHITE PLASTIC BAG & SPOTTED PLUSH DOG
  // =========================================================================
  const whiteBag = reg(
    MeshBuilder.CreateSphere(`ws_wb_${uid}`, { diameter: 0.26, segments: 12 }, scene)
  );
  whiteBag.parent = root;
  whiteBag.position.set(-0.84, topY + 0.135, 0.15);
  whiteBag.scaling.set(0.95, 1.08, 0.85);
  whiteBag.material = greyBagMat;
  tagPart(whiteBag, uid, 'bag_white', 'Sacola Branca');

  // Tiny spotted plush puppy peeking from front left
  const dogHead = reg(MeshBuilder.CreateSphere(`ws_dh_${uid}`, { diameter: 0.12, segments: 10 }, scene));
  dogHead.parent = root;
  dogHead.position.set(-0.68, topY + 0.12, 0.22);
  dogHead.material = creamMat;
  tagPart(dogHead, uid, 'plush', 'Ursinho & Cachorrinho de Pelúcia');
  for (const s of [-0.04, 0.035]) {
    const spot = reg(MeshBuilder.CreateSphere(`ws_sp_${uid}_${s}`, { diameter: 0.045, segments: 8 }, scene));
    spot.parent = root;
    spot.position.set(-0.68 + s, topY + 0.135, 0.26);
    spot.material = blackMat;
    spot.isPickable = false;
  }

  // =========================================================================
  // 3. LEFT-UPPER: BROWN PLUSH MONKEY/TEDDY IN RED PLAID SHIRT
  // =========================================================================
  const plushPivot = reg(new TransformNode(`ws_pp_${uid}`, scene));
  plushPivot.parent = root;
  plushPivot.position.set(-0.56, topY + 0.26, 0.16);

  const plushTorso = reg(
    MeshBuilder.CreateCylinder(`ws_pt_${uid}`, { diameter: 0.14, height: 0.2, tessellation: 10 }, scene)
  );
  plushTorso.parent = plushPivot;
  plushTorso.rotation.z = Math.PI * 0.42;
  plushTorso.material = plaidMat;
  tagPart(plushTorso, uid, 'plush', 'Pelúcia de Camisa Xadrez');

  const plushHead = reg(MeshBuilder.CreateSphere(`ws_ph_${uid}`, { diameter: 0.165, segments: 12 }, scene));
  plushHead.parent = plushPivot;
  plushHead.position.set(0.11, 0.05, 0.02);
  plushHead.material = furMat;
  tagPart(plushHead, uid, 'plush', 'Pelúcia de Camisa Xadrez');

  const snout = reg(MeshBuilder.CreateSphere(`ws_sn_${uid}`, { diameter: 0.088, segments: 10 }, scene));
  snout.parent = plushPivot;
  snout.position.set(0.14, 0.035, 0.082);
  snout.scaling.set(1.15, 0.85, 0.72);
  snout.material = creamMat;
  snout.isPickable = false;

  // Plush raised legs & cream feet sticking up left just like the photo
  for (const lz of [-0.04, 0.04]) {
    const leg = reg(
      MeshBuilder.CreateCylinder(`ws_lg_${uid}_${lz}`, { diameter: 0.058, height: 0.18, tessellation: 8 }, scene)
    );
    leg.parent = plushPivot;
    leg.position.set(-0.15, 0.055, lz);
    leg.rotation.z = -0.9;
    leg.material = furMat;
    leg.isPickable = false;

    const foot = reg(MeshBuilder.CreateSphere(`ws_ft_${uid}_${lz}`, { diameter: 0.072, segments: 8 }, scene));
    foot.parent = plushPivot;
    foot.position.set(-0.22, 0.115, lz);
    foot.scaling.set(1.2, 0.72, 0.85);
    foot.material = creamMat;
    foot.isPickable = false;
  }

  // Dark pouch & folded blue cloth tucked behind keyboards
  const darkPouch = reg(MeshBuilder.CreateSphere(`ws_dp_${uid}`, { diameter: 0.2, segments: 10 }, scene));
  darkPouch.parent = root;
  darkPouch.position.set(-0.34, topY + 0.11, 0.17);
  darkPouch.scaling.set(1.1, 0.82, 0.9);
  darkPouch.material = blackMat;
  tagPart(darkPouch, uid, 'bag_dark', 'Bolsa Preta');

  // =========================================================================
  // 4. LEFT-FRONT: TWO BLACK KEYBOARDS ALONG THE SHELF EDGE
  // =========================================================================
  const addKeyboard = (name: string, kx: number, kz: number, rotY: number) => {
    const kb = reg(
      MeshBuilder.CreateBox(`ws_${name}_${uid}`, { width: 0.42, height: 0.028, depth: 0.155 }, scene)
    );
    kb.parent = root;
    kb.position.set(kx, topY + 0.015, kz);
    kb.rotation.y = rotY;
    kb.material = blackMat;
    tagPart(kb, uid, 'keyboard', 'Teclados Extras');

    const keys = reg(
      MeshBuilder.CreatePlane(`ws_${name}k_${uid}`, { width: 0.39, height: 0.132 }, scene)
    );
    keys.parent = kb;
    keys.position.set(0, 0.015, 0);
    keys.rotation.set(Math.PI * 0.5, 0, 0);
    keys.material = kbMat;
    keys.isPickable = false;
  };
  addKeyboard('kb1', -0.72, 0.275, 0.03);
  addKeyboard('kb2', -0.34, 0.268, -0.04);

  // Small coiled black keyboard cable dangling gently near the front left
  const cord = reg(
    MeshBuilder.CreateTube(
      `ws_cd_${uid}`,
      {
        path: [
          new Vector3(-0.62, topY + 0.03, 0.21),
          new Vector3(-0.52, topY + 0.08, 0.26),
          new Vector3(-0.46, topY + 0.04, 0.29),
        ],
        radius: 0.006,
        tessellation: 6,
      },
      scene
    )
  );
  cord.parent = root;
  cord.material = blackMat;
  cord.isPickable = false;

  // =========================================================================
  // 5. CENTER HERO: ROYAL-BLUE TIED PLASTIC / NYLON BAG
  // =========================================================================
  const bagPivot = reg(new TransformNode(`ws_bp_${uid}`, scene));
  bagPivot.parent = root;
  bagPivot.position.set(0.03, topY, 0.185);

  const bagBody = reg(
    MeshBuilder.CreateSphere(`ws_bgy_${uid}`, { diameter: 0.38, segments: 14 }, scene)
  );
  bagBody.parent = bagPivot;
  bagBody.position.set(0, 0.2, 0);
  bagBody.scaling.set(1.04, 1.15, 0.84);
  bagBody.material = blueBagMat;
  tagPart(bagBody, uid, 'blue_bag', 'Saco Azul Cheio');

  const bagTop = reg(
    MeshBuilder.CreateCylinder(
      `ws_bgt_${uid}`,
      { diameterTop: 0.14, diameterBottom: 0.34, height: 0.2, tessellation: 12 },
      scene
    )
  );
  bagTop.parent = bagPivot;
  bagTop.position.set(-0.01, 0.34, 0);
  bagTop.scaling.set(1.0, 1.0, 0.78);
  bagTop.material = blueBagMat;
  tagPart(bagTop, uid, 'blue_bag', 'Saco Azul Cheio');

  // Twisted top knot ears
  for (const s of [-1, 1]) {
    const ear = reg(
      MeshBuilder.CreateBox(`ws_be_${uid}_${s}`, { width: 0.055, height: 0.1, depth: 0.035 }, scene)
    );
    ear.parent = bagPivot;
    ear.position.set(s * 0.032 - 0.01, 0.455, 0);
    ear.rotation.z = s * 0.36;
    ear.material = blueBagMat;
    ear.isPickable = false;
  }

  // Side handle loop sweeping up left
  const handle = reg(
    MeshBuilder.CreateTorus(
      `ws_bh_${uid}`,
      { diameter: 0.16, thickness: 0.022, tessellation: 12 },
      scene
    )
  );
  handle.parent = bagPivot;
  handle.position.set(-0.125, 0.36, 0.02);
  handle.rotation.z = 0.55;
  handle.material = blueBagMat;
  handle.isPickable = false;

  // =========================================================================
  // 6. FRONT-RIGHT CENTER: TRANSLUCENT ORANGE BABY SOAP BOTTLE
  // =========================================================================
  const bottlePivot = reg(new TransformNode(`ws_otp_${uid}`, scene));
  bottlePivot.parent = root;
  bottlePivot.position.set(0.32, topY, 0.285);

  const bBody = reg(
    MeshBuilder.CreateCylinder(
      `ws_ob_${uid}`,
      { diameterTop: 0.088, diameterBottom: 0.105, height: 0.135, tessellation: 12 },
      scene
    )
  );
  bBody.parent = bottlePivot;
  bBody.position.set(0, 0.068, 0);
  bBody.scaling.set(1.08, 1.0, 0.65);
  bBody.material = orangeMat;
  tagPart(bBody, uid, 'bottle', 'Frasco Laranja Baby');

  const bLabel = reg(
    MeshBuilder.CreatePlane(
      `ws_olp_${uid}`,
      { width: 0.082, height: 0.088, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  bLabel.parent = bottlePivot;
  bLabel.position.set(0, 0.068, 0.036);
  bLabel.rotation.y = Math.PI;
  bLabel.material = orangeLblMat;
  bLabel.isPickable = false;

  const bCap = reg(
    MeshBuilder.CreateCylinder(
      `ws_ocp_${uid}`,
      { diameter: 0.056, height: 0.052, tessellation: 10 },
      scene
    )
  );
  bCap.parent = bottlePivot;
  bCap.position.set(0, 0.158, 0);
  bCap.material = orangeCapMat;
  tagPart(bCap, uid, 'bottle', 'Frasco Laranja Baby');

  // =========================================================================
  // 7. RIGHT BACK: DIGITAL FRAME / TABLET STAND ("mytlouuBABY")
  // =========================================================================
  const frameBox = reg(
    MeshBuilder.CreateBox(
      `ws_frm_${uid}`,
      { width: 0.44, height: 0.34, depth: 0.032 },
      scene
    )
  );
  frameBox.parent = root;
  frameBox.position.set(0.66, topY + 0.245, 0.085);
  frameBox.rotation.set(-0.12, -0.06, 0.06);
  frameBox.material = frameMat;
  tagPart(frameBox, uid, 'frame', 'Porta-Retrato mytlouuBABY');

  const frameScreen = reg(
    MeshBuilder.CreatePlane(
      `ws_fsc_${uid}`,
      { width: 0.425, height: 0.325, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  frameScreen.parent = frameBox;
  frameScreen.position.set(0, 0, 0.018);
  frameScreen.rotation.y = Math.PI;
  frameScreen.material = frameFaceMat;
  tagPart(frameScreen, uid, 'frame', 'Porta-Retrato mytlouuBABY');

  // =========================================================================
  // 8. RIGHT FRONT: NOTEBOOKS, RED BOX, BABY SNEAKERS, SUNGLASSES, POUCH & KEYS
  // =========================================================================
  // White notebooks stack beneath box/front
  for (let i = 0; i < 3; i++) {
    const nb = reg(
      MeshBuilder.CreateBox(
        `ws_nb_${uid}_${i}`,
        { width: 0.22, height: 0.022, depth: 0.2 },
        scene
      )
    );
    nb.parent = root;
    nb.position.set(0.5, topY + 0.012 + i * 0.024, 0.23);
    nb.rotation.y = (i - 1) * 0.04;
    nb.material = mdfMat;
    nb.isPickable = false;
  }

  // Red cardboard box with lid on far right edge
  const redBox = reg(
    MeshBuilder.CreateBox(
      `ws_rbx_${uid}`,
      { width: 0.36, height: 0.11, depth: 0.24 },
      scene
    )
  );
  redBox.parent = root;
  redBox.position.set(0.76, topY + 0.055, 0.25);
  redBox.material = redBoxMat;
  tagPart(redBox, uid, 'red_box', 'Caixa Vermelha');

  const redLid = reg(
    MeshBuilder.CreateBox(
      `ws_rld_${uid}`,
      { width: 0.376, height: 0.044, depth: 0.256 },
      scene
    )
  );
  redLid.parent = root;
  redLid.position.set(0.76, topY + 0.118, 0.25);
  redLid.material = redLidMat;
  tagPart(redLid, uid, 'red_box', 'Caixa Vermelha');

  // Pair of tiny black & white baby sneakers resting behind red box
  for (const sx of [0.54, 0.62]) {
    const shoe = reg(
      MeshBuilder.CreateBox(`ws_sh_${uid}_${sx}`, { width: 0.068, height: 0.058, depth: 0.12 }, scene)
    );
    shoe.parent = root;
    shoe.position.set(sx, topY + 0.115, 0.21);
    shoe.rotation.y = sx < 0.58 ? 0.2 : -0.15;
    shoe.material = blackMat;
    shoe.isPickable = false;

    const sole = reg(
      MeshBuilder.CreateBox(`ws_sl_${uid}_${sx}`, { width: 0.072, height: 0.016, depth: 0.125 }, scene)
    );
    sole.parent = shoe;
    sole.position.set(0, -0.025, 0);
    sole.material = creamMat;
    sole.isPickable = false;
  }

  // Shiny crinkly gold/blue pouch far right
  const snack = reg(
    MeshBuilder.CreateBox(`ws_snk_${uid}`, { width: 0.18, height: 0.085, depth: 0.12 }, scene)
  );
  snack.parent = root;
  snack.position.set(0.84, topY + 0.175, 0.2);
  snack.rotation.set(0.1, -0.25, 0.08);
  snack.material = snackGoldMat;
  snack.isPickable = false;

  // Dangling metallic house keys hanging right off the front shelf lip!
  const keyPivot = reg(new TransformNode(`ws_kp_${uid}`, scene));
  keyPivot.parent = root;
  keyPivot.position.set(0.51, topY - 0.012, SHELF_D + 0.008);

  const keyRing = reg(
    MeshBuilder.CreateTorus(
      `ws_kr_${uid}`,
      { diameter: 0.036, thickness: 0.005, tessellation: 10 },
      scene
    )
  );
  keyRing.parent = keyPivot;
  keyRing.position.set(0, -0.018, 0);
  keyRing.material = metalMat;
  tagPart(keyRing, uid, 'keys', 'Chaves Penduradas');

  for (const [kx, kz, ang] of [
    [-0.008, 0.004, 0.14],
    [0.008, -0.003, -0.18],
  ] as Array<[number, number, number]>) {
    const blade = reg(
      MeshBuilder.CreateBox(`ws_ky_${uid}_${kx}`, { width: 0.011, height: 0.068, depth: 0.004 }, scene)
    );
    blade.parent = keyPivot;
    blade.position.set(kx, -0.056, kz);
    blade.rotation.z = ang;
    blade.material = metalMat;
    tagPart(blade, uid, 'keys', 'Chaves Penduradas');
  }

  // --- Interactive Animation State ---
  let time = 0;
  let keySwingVel = 0;
  let keySwingAng = 0;
  let bagBounce = 0;
  let bottleWobble = 0;
  let plushBounce = 0;
  let frameLit = false;
  let boxOpen = false;
  let boxOpenProg = 0;

  return {
    update: (dt: number) => {
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      time += safeDt;

      // Dangling key pendulum physics
      keySwingVel += -keySwingAng * 22 * safeDt;
      keySwingVel *= Math.exp(-safeDt * 2.4);
      keySwingAng += keySwingVel * safeDt;
      keyPivot.rotation.z = keySwingAng + Math.sin(time * 1.4) * 0.025;

      // Blue bag wiggle
      if (bagBounce > 0.002) {
        bagBounce *= Math.exp(-safeDt * 4.2);
        bagPivot.scaling.set(
          1 + Math.sin(time * 22) * bagBounce * 0.06,
          1 - Math.sin(time * 22) * bagBounce * 0.05,
          1 + Math.sin(time * 22) * bagBounce * 0.06
        );
      } else {
        bagPivot.scaling.set(1, 1, 1);
      }

      // Orange bottle playful wobble
      if (bottleWobble > 0.002) {
        bottleWobble *= Math.exp(-safeDt * 3.8);
        bottlePivot.rotation.z = Math.sin(time * 20) * bottleWobble * 0.24;
      } else {
        bottlePivot.rotation.z = 0;
      }

      // Plush gentle hop
      if (plushBounce > 0.002) {
        plushBounce *= Math.exp(-safeDt * 4.5);
        plushPivot.position.y = topY + 0.26 + Math.abs(Math.sin(time * 16)) * plushBounce * 0.08;
      } else {
        plushPivot.position.y = topY + 0.26;
      }

      // Red box lid lift
      const targetBox = boxOpen ? 1 : 0;
      if (Math.abs(boxOpenProg - targetBox) > 0.002) {
        boxOpenProg += (targetBox - boxOpenProg) * Math.min(1, safeDt * 7.5);
        redLid.position.y = topY + 0.118 + boxOpenProg * 0.045;
        redLid.rotation.x = -boxOpenProg * 0.28;
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'keys') {
        keySwingVel = 3.8;
        return { msg: 'Chaves balançando!', sound: 'click', flag: true };
      }
      if (partKey === 'blue_bag') {
        bagBounce = 1.0;
        return { msg: 'Saco azul cheio de coisas!', sound: 'fabric', flag: true };
      }
      if (partKey === 'bottle') {
        bottleWobble = 1.0;
        return { msg: 'Sabonete líquido / óleo baby laranja!', sound: 'snap', flag: true };
      }
      if (partKey === 'plush') {
        plushBounce = 1.0;
        return { msg: 'Ursinho de camisa xadrez!', sound: 'fabric', flag: true };
      }
      if (partKey === 'frame') {
        frameLit = !frameLit;
        frameFaceMat.emissiveColor = frameLit
          ? new Color3(0.42, 0.45, 0.48)
          : new Color3(0.06, 0.06, 0.07);
        return {
          msg: frameLit
            ? 'Porta-retrato mytlouuBABY ligado!'
            : 'Porta-retrato mytlouuBABY desligado.',
          sound: 'click',
          flag: frameLit,
        };
      }
      if (partKey === 'red_box') {
        boxOpen = !boxOpen;
        return {
          msg: boxOpen ? 'Caixa vermelha aberta!' : 'Caixa vermelha fechada!',
          sound: 'snap',
          flag: boxOpen,
        };
      }
      if (partKey === 'keyboard') {
        return { msg: 'Dois teclados pretos guardados na prateleira!', sound: 'click', flag: true };
      }
      keySwingVel = 1.8;
      return { msg: 'Prateleira de parede (2 blocos) com baguncinha real!', sound: 'click', flag: true };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/** Crisp 2D catalog preview card for the 2-block cluttered wall shelf */
export function renderWallShelfPreviewDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 120;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const wall = ctx.createLinearGradient(0, 0, 160, 120);
  wall.addColorStop(0, '#e3beaa');
  wall.addColorStop(1, '#c89f8b');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 160, 120);

  // Two metal L-brackets
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(42, 74, 4, 34);
  ctx.fillRect(114, 74, 4, 34);

  // White shelf board
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(6, 68, 148, 7);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(6, 73, 148, 2);

  // Plush & keyboards left
  ctx.fillStyle = '#8b5e42';
  ctx.beginPath();
  ctx.arc(30, 50, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c84b5c';
  ctx.fillRect(16, 46, 16, 12);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(12, 62, 46, 6);

  // Blue tied bag center
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.ellipse(80, 50, 17, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(74, 26, 12, 10);

  // Orange bottle
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.roundRect(101, 52, 12, 16, 3);
  ctx.fill();

  // Digital frame right
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(114, 30, 38, 28);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(118, 36, 30, 18);

  // Red box far right
  ctx.fillStyle = '#be123c';
  ctx.fillRect(122, 57, 32, 12);

  // Hanging silver keys
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(118, 74);
  ctx.lineTo(118, 84);
  ctx.stroke();

  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(5, 5, 76, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.fillText('2 BLOCOS', 11, 15);

  return c.toDataURL('image/png');
}
