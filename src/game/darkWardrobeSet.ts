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

export const DARK_WARDROBE_ID = 'guarda_roupa_tabaco_3b';
export const DARK_WARDROBE_IDS = new Set<string>([DARK_WARDROBE_ID]);

// Requested dimensions: ~2 blocks + a bit wide, slightly lower than 2 blocks, almost 1 block deep!
export const WR_W = 2.18;
export const WR_H = 1.92;
export const WR_D = 0.84;

export interface DarkWardrobeHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'door' | 'drawer' | 'click';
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
  mesh.metadata = { furnitureUid: uid, furnitureId: DARK_WARDROBE_ID, partKey, partLabel };
}

/**
 * Rich dark espresso-walnut ("tabaco / nogueira") vertical woodgrain laminate texture
 * with authentic cathedral grain waves matching the photo!
 */
function createDarkWalnutTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 512;
  const H = 512;
  const tex = new DynamicTexture(`dw_wd_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(60291);

  // Warm dark charcoal-brown walnut base
  ctx.fillStyle = '#4c4237';
  ctx.fillRect(0, 0, W, H);

  // Longitudinal subtle wood fibers
  for (let x = 0; x < W; x += 2) {
    const wave = Math.sin(x * 0.08) * 6;
    const dark = rnd() > 0.45;
    ctx.strokeStyle = dark
      ? `rgba(38,31,25,${0.12 + rnd() * 0.2})`
      : `rgba(112,98,82,${0.08 + rnd() * 0.14})`;
    ctx.lineWidth = 1 + rnd() * 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + wave, H * 0.33, x - wave, H * 0.66, x + wave * 0.4, H);
    ctx.stroke();
  }

  // Cathedral grain arches (signature look of Brazilian MDP walnut wardrobes!)
  for (let i = 0; i < 8; i++) {
    const cx = 64 + rnd() * (W - 128);
    const cy = 60 + rnd() * (H - 120);
    for (let r = 1; r <= 6; r++) {
      ctx.strokeStyle = `rgba(34,27,21,${0.18 + (6 - r) * 0.025})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 12, r * 48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Soft pore speckles
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(26,20,16,0.2)' : 'rgba(130,115,96,0.1)';
    ctx.fillRect(rnd() * W, rnd() * H, 1.5, 4 + rnd() * 6);
  }

  tex.update();
  return tex;
}

/** Builds a realistic curved brushed-silver vertical door handle matching the photo! */
function createCurvedSilverHandle(
  name: string,
  scene: Scene,
  parent: TransformNode,
  material: StandardMaterial,
  x: number,
  y: number,
  z: number,
  disposables: { dispose: () => void }[]
): Mesh {
  const path = [
    new Vector3(0, -0.09, 0.0),
    new Vector3(0, -0.06, 0.032),
    new Vector3(0, 0.0, 0.042),
    new Vector3(0, 0.06, 0.032),
    new Vector3(0, 0.09, 0.0),
  ];
  const handle = MeshBuilder.CreateTube(
    name,
    { path, radius: 0.012, tessellation: 10, cap: Mesh.CAP_ALL },
    scene
  );
  handle.parent = parent;
  handle.position.set(x, y, z);
  handle.material = material;
  disposables.push(handle);
  return handle;
}

// =========================================================================
// TEMPLATE & CARCASS MESHES
// =========================================================================

export function buildDarkWardrobeTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, WR_H * 0.5, 0, WR_W, WR_H, WR_D, '#4c4237');
  // Subtle crown & handle silhouettes
  b.addBox(0, WR_H - 0.065, 0.015, WR_W + 0.02, 0.13, WR_D + 0.02, '#43392f');
  b.addBox(0.435, 1.15, WR_D * 0.5 + 0.025, 0.026, 0.18, 0.036, '#cbd5e1');
  b.addBox(0.285, 1.15, WR_D * 0.5 + 0.025, 0.026, 0.18, 0.036, '#cbd5e1');
  b.addBox(-0.435, 0.88, WR_D * 0.5 + 0.025, 0.026, 0.18, 0.036, '#cbd5e1');
  return b.toMesh('tpl_guarda_roupa_tabaco_3b', scene, material);
}

export function buildDarkWardrobeCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.35, -WR_D * 0.5 + 0.08, WR_W - 0.2, 0.5, 0.12, '#3d342b');
  return b.toMesh('carcass_guarda_roupa_tabaco_3b', scene, material);
}

// =========================================================================
// FULL INTERACTIVE 3-DOOR + 2-DRAWER (1 SMALL + 1 LARGE) WARDROBE
// =========================================================================

export function attachDarkWardrobeParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): DarkWardrobeHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Materials ---
  const walnutTex = reg(createDarkWalnutTexture(scene, uid));
  const walnutMat = reg(new StandardMaterial(`dw_wm_${uid}`, scene));
  walnutMat.diffuseTexture = walnutTex;
  walnutMat.specularColor = new Color3(0.24, 0.21, 0.18);
  walnutMat.specularPower = 28;

  const innerMat = reg(new StandardMaterial(`dw_in_${uid}`, scene));
  innerMat.diffuseColor = new Color3(0.26, 0.22, 0.18);
  innerMat.specularColor = new Color3(0.1, 0.09, 0.08);

  const silverHandleMat = reg(new StandardMaterial(`dw_sh_${uid}`, scene));
  silverHandleMat.diffuseColor = new Color3(0.76, 0.78, 0.8);
  silverHandleMat.specularColor = new Color3(0.95, 0.96, 1.0);
  silverHandleMat.specularPower = 72;

  const chromeMat = reg(new StandardMaterial(`dw_ch_${uid}`, scene));
  chromeMat.diffuseColor = new Color3(0.84, 0.86, 0.9);
  chromeMat.specularColor = new Color3(1, 1, 1);
  chromeMat.specularPower = 88;

  const seamMat = reg(new StandardMaterial(`dw_sm_${uid}`, scene));
  seamMat.diffuseColor = new Color3(0.09, 0.07, 0.06);

  // Clothing materials inside the wardrobe
  const clothColors = [
    new Color3(0.12, 0.24, 0.45), // navy
    new Color3(0.86, 0.87, 0.89), // white
    new Color3(0.55, 0.13, 0.18), // burgundy
    new Color3(0.16, 0.46, 0.36), // forest teal
    new Color3(0.28, 0.31, 0.36), // slate grey
    new Color3(0.78, 0.68, 0.56), // beige
  ];
  const clothMats = clothColors.map((col, idx) => {
    const m = reg(new StandardMaterial(`dw_cl_${uid}_${idx}`, scene));
    m.diffuseColor = col;
    return m;
  });

  const wallT = 0.04;
  const frontZ = WR_D * 0.5 - 0.03; // door plane
  const bodyD = WR_D - 0.04;
  const bodyZ = -WR_D * 0.5 + bodyD * 0.5;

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

  // --- 1. Outer Dark Walnut Carcass, Crown Header & Kickplate ---
  // Top crown fascia ("chapéu superior" matching photo!)
  addBox(`dw_top_${uid}`, 0, WR_H - 0.065, bodyZ + 0.015, WR_W, 0.13, WR_D, walnutMat, 'body', 'Guarda-Roupa Tabaco');
  // Bottom kickplate / plinth
  addBox(`dw_bot_${uid}`, 0, 0.04, bodyZ - 0.01, WR_W - 0.02, 0.08, bodyD - 0.04, walnutMat, 'body', 'Guarda-Roupa Tabaco');
  // Left (+X) and Right (-X) solid outer walls
  addBox(`dw_wl_${uid}`, WR_W * 0.5 - wallT * 0.5, 0.935, bodyZ, wallT, 1.71, bodyD, walnutMat, 'body', 'Guarda-Roupa Tabaco');
  addBox(`dw_wr_${uid}`, -WR_W * 0.5 + wallT * 0.5, 0.935, bodyZ, wallT, 1.71, bodyD, walnutMat, 'body', 'Guarda-Roupa Tabaco');
  // Back wall
  addBox(`dw_bk_${uid}`, 0, 0.955, -WR_D * 0.5 + 0.018, WR_W - 0.02, 1.75, 0.036, innerMat);
  // Inner vertical divider separating 2-door+drawers left side (+X) and 1-tall-door right side (-X)!
  const divX = -0.35;
  addBox(`dw_dv_${uid}`, divX, 0.935, bodyZ, 0.036, 1.71, bodyD - 0.03, innerMat);
  // Floor panel inside lower shelf area above the two drawers on left side
  addBox(`dw_fl_${uid}`, 0.36, 0.585, bodyZ, 1.38, 0.03, bodyD - 0.04, innerMat);
  // Upper shelf ("maleiro") inside left compartment
  addBox(`dw_up_${uid}`, 0.36, 1.44, bodyZ, 1.38, 0.03, bodyD - 0.04, innerMat);
  // Shelves inside right tall 1-door compartment (-X)
  [0.44, 0.80, 1.16, 1.50].forEach((sy, i) => {
    addBox(`dw_rs_${uid}_${i}`, -0.71, sy, bodyZ, 0.68, 0.028, bodyD - 0.04, innerMat);
  });

  // Subtle dark shadow recess lines behind door seams
  addBox(`dw_sm1_${uid}`, divX, 0.935, frontZ - 0.015, 0.03, 1.70, 0.02, seamMat);

  // --- 2. Clothes & Folded Linens Inside (visible when opening doors!) ---
  // Chrome hanging rod inside left 2-door section
  const rod = reg(MeshBuilder.CreateCylinder(`dw_rod_${uid}`, { diameter: 0.028, height: 1.34, tessellation: 10 }, scene));
  rod.parent = parent;
  rod.position.set(0.36, 1.34, -0.02);
  rod.rotation.z = Math.PI * 0.5;
  rod.material = chromeMat;
  rod.isPickable = false;

  // Hanging shirts on left rod
  for (let i = 0; i < 6; i++) {
    const sx = 0.88 - i * 0.20;
    const hShirt = reg(MeshBuilder.CreateBox(`dw_hs_${uid}_${i}`, { width: 0.07, height: 0.52 - (i % 2) * 0.06, depth: 0.40 }, scene));
    hShirt.parent = parent;
    hShirt.position.set(sx, 1.02, -0.02);
    hShirt.material = clothMats[i % clothMats.length];
    hShirt.isPickable = false;
  }

  // Folded stacks on left upper shelf ("maleiro")
  [0.68, 0.04].forEach((fx, i) => {
    for (let s = 0; s < 3; s++) {
      const box = addBox(`dw_lu_${uid}_${i}_${s}`, fx, 1.495 + s * 0.075, -0.05, 0.34, 0.065, 0.32, clothMats[(i * 2 + s) % clothMats.length]);
      box.isPickable = false;
    }
  });

  // Folded shirts & towels on right compartment shelves
  [0.44, 0.80, 1.16, 1.50].forEach((sy, r) => {
    [-0.55, -0.87].forEach((fx, c) => {
      const count = r === 3 ? 2 : 2 + ((r + c) % 2);
      for (let s = 0; s < count; s++) {
        const box = addBox(`dw_rf_${uid}_${r}_${c}_${s}`, fx, sy + 0.05 + s * 0.07, -0.04, 0.26, 0.06, 0.32, clothMats[(r + c + s) % clothMats.length]);
        box.isPickable = false;
      }
    });
  });

  // --- 3. THREE HINGED WALNUT DOORS + CURVED BRUSHED-SILVER HANDLES ---
  const doorH_short = 1.20; // y = 0.59 .. 1.79
  const doorW_short = 0.68;
  const doorT = 0.032;

  // 3a. Left Door (+X edge hinged at x = +1.05)
  const leftDoorPivot = reg(new TransformNode(`dw_dlp_${uid}`, scene));
  leftDoorPivot.parent = parent;
  leftDoorPivot.position.set(1.05, 0.59 + doorH_short * 0.5, frontZ);
  const leftDoor = reg(MeshBuilder.CreateBox(`dw_dl_${uid}`, { width: doorW_short, height: doorH_short, depth: doorT }, scene));
  leftDoor.parent = leftDoorPivot;
  leftDoor.position.set(-doorW_short * 0.5, 0, 0);
  leftDoor.material = walnutMat;
  tagPickable(leftDoor, uid, 'door_l', 'Porta Esquerda');
  const handleL = createCurvedSilverHandle(`dw_hl_${uid}`, scene, leftDoorPivot, silverHandleMat, -doorW_short + 0.065, -0.04, doorT * 0.5, disposables);
  tagPickable(handleL, uid, 'door_l', 'Puxador Esquerdo');

  // 3b. Center Door (hinged on right side at x = divX + 0.02 = -0.33)
  const centerDoorPivot = reg(new TransformNode(`dw_dcp_${uid}`, scene));
  centerDoorPivot.parent = parent;
  centerDoorPivot.position.set(divX + 0.02, 0.59 + doorH_short * 0.5, frontZ);
  const centerDoor = reg(MeshBuilder.CreateBox(`dw_dc_${uid}`, { width: doorW_short, height: doorH_short, depth: doorT }, scene));
  centerDoor.parent = centerDoorPivot;
  centerDoor.position.set(doorW_short * 0.5, 0, 0);
  centerDoor.material = walnutMat;
  tagPickable(centerDoor, uid, 'door_c', 'Porta Central');
  const handleC = createCurvedSilverHandle(`dw_hc_${uid}`, scene, centerDoorPivot, silverHandleMat, doorW_short - 0.065, -0.04, doorT * 0.5, disposables);
  tagPickable(handleC, uid, 'door_c', 'Puxador Central');

  // 3c. Right Tall Door (full height y = 0.09 .. 1.79, hinged on far-right edge at x = -1.05)
  const doorH_tall = 1.70;
  const doorW_tall = 0.69;
  const rightDoorPivot = reg(new TransformNode(`dw_drp_${uid}`, scene));
  rightDoorPivot.parent = parent;
  rightDoorPivot.position.set(-1.05, 0.09 + doorH_tall * 0.5, frontZ);
  const rightDoor = reg(MeshBuilder.CreateBox(`dw_dr_${uid}`, { width: doorW_tall, height: doorH_tall, depth: doorT }, scene));
  rightDoor.parent = rightDoorPivot;
  rightDoor.position.set(doorW_tall * 0.5, 0, 0);
  rightDoor.material = walnutMat;
  tagPickable(rightDoor, uid, 'door_r', 'Porta Alta Direita');
  // Iconic lower-mid curved silver handle on tall door (matches photo!)
  const handleR = createCurvedSilverHandle(`dw_hr_${uid}`, scene, rightDoorPivot, silverHandleMat, doorW_tall - 0.075, -0.06, doorT * 0.5, disposables);
  tagPickable(handleR, uid, 'door_r', 'Puxador Direito');

  // --- 4. TWO STACKED DRAWERS (1 SMALL UPPER + 1 LARGE LOWER) UNDERNEATH LEFT 2 DOORS ---
  const drawerW = 1.38;
  const makeDrawer = (key: 'drawer_t' | 'drawer_b', label: string, cy: number, dh: number, idx: number) => {
    const piv = reg(new TransformNode(`dw_dwp_${uid}_${idx}`, scene));
    piv.parent = parent;
    piv.position.set(0.36, cy, frontZ);
    const front = reg(MeshBuilder.CreateBox(`dw_dwf_${uid}_${idx}`, { width: drawerW, height: dh, depth: doorT }, scene));
    front.parent = piv;
    front.material = walnutMat;
    tagPickable(front, uid, key, label);

    // Subtle dark recessed shadow groove between drawers matching photo
    const grip = reg(MeshBuilder.CreateBox(`dw_dwg_${uid}_${idx}`, { width: drawerW - 0.05, height: 0.016, depth: 0.016 }, scene));
    grip.parent = piv;
    grip.position.set(0, dh * 0.5 - 0.01, -0.008);
    grip.material = seamMat;
    grip.isPickable = false;

    // Inner drawer box holding folded clothes!
    const tray = reg(MeshBuilder.CreateBox(`dw_dwt_${uid}_${idx}`, { width: drawerW - 0.1, height: Math.max(0.08, dh - 0.045), depth: 0.52 }, scene));
    tray.parent = piv;
    tray.position.set(0, -0.015, -0.28);
    tray.material = innerMat;
    tray.isPickable = false;

    [-0.36, 0.0, 0.36].forEach((cx, ci) => {
      const f = reg(MeshBuilder.CreateBox(`dw_dwc_${uid}_${idx}_${ci}`, { width: 0.28, height: Math.max(0.05, dh * 0.5), depth: 0.30 }, scene));
      f.parent = piv;
      f.position.set(cx, 0.0, -0.26);
      f.material = clothMats[(idx * 3 + ci) % clothMats.length];
      f.isPickable = false;
    });
    return piv;
  };

  // Upper small/shallow drawer (y = 0.43 .. 0.57) & lower large/deep drawer (y = 0.09 .. 0.41)
  const drawerTopPivot = makeDrawer('drawer_t', 'Gaveta Pequena Superior', 0.50, 0.14, 0);
  const drawerBotPivot = makeDrawer('drawer_b', 'Gaveta Grande Inferior', 0.25, 0.32, 1);

  // --- Animation State ---
  let openL = false;
  let openC = false;
  let openR = false;
  let openDT = false;
  let openDB = false;

  let animL = 0;
  let animC = 0;
  let animR = 0;
  let animDT = 0;
  let animDB = 0;

  return {
    update: (dt: number) => {
      const s = Math.min(1, Math.max(0, dt) * 8);
      animL += ((openL ? 1 : 0) - animL) * s;
      animC += ((openC ? 1 : 0) - animC) * s;
      animR += ((openR ? 1 : 0) - animR) * s;
      animDT += ((openDT ? 1 : 0) - animDT) * s;
      animDB += ((openDB ? 1 : 0) - animDB) * s;

      // Doors swing outward toward viewer (+Z)
      leftDoorPivot.rotation.y = animL * 1.65;
      centerDoorPivot.rotation.y = -animC * 1.65;
      rightDoorPivot.rotation.y = -animR * 1.65;

      // Drawers slide smoothly toward viewer (+Z)
      drawerTopPivot.position.z = frontZ + animDT * 0.36;
      drawerBotPivot.position.z = frontZ + animDB * 0.36;
    },
    interact: (partKey?: string) => {
      switch (partKey) {
        case 'door_l':
          openL = !openL;
          return { msg: openL ? 'Porta esquerda aberta!' : 'Porta esquerda fechada!', sound: 'door', flag: openL };
        case 'door_c':
          openC = !openC;
          return { msg: openC ? 'Porta central aberta!' : 'Porta central fechada!', sound: 'door', flag: openC };
        case 'door_r':
          openR = !openR;
          return { msg: openR ? 'Porta direita aberta!' : 'Porta direita fechada!', sound: 'door', flag: openR };
        case 'drawer_t':
          openDT = !openDT;
          return { msg: openDT ? 'Gaveta pequena aberta!' : 'Gaveta pequena fechada!', sound: 'drawer', flag: openDT };
        case 'drawer_b':
          openDB = !openDB;
          return { msg: openDB ? 'Gaveta grande aberta!' : 'Gaveta grande fechada!', sound: 'drawer', flag: openDB };
        default: {
          const allOpen = openL && openC && openR;
          openL = !allOpen;
          openC = !allOpen;
          openR = !allOpen;
          return {
            msg: !allOpen ? 'Portas do guarda-roupa abertas!' : 'Portas do guarda-roupa fechadas!',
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

export function renderDarkWardrobePreviewDataUrl(): string {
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
  ctx.fillRect(32, 102, 96, 6);

  // Compact dark walnut wardrobe silhouette (~2 blocks+ wide, slightly under 2 blocks tall)
  ctx.fillStyle = '#4c4237';
  ctx.fillRect(36, 28, 88, 76);

  // Subtle woodgrain lines
  ctx.fillStyle = 'rgba(32,25,19,0.28)';
  for (let x = 40; x < 122; x += 6) ctx.fillRect(x, 28, 1.5, 76);

  // Crown fascia seam
  ctx.fillStyle = '#2b231d';
  ctx.fillRect(36, 33, 88, 2);
  // Door vertical seams (2 left doors above drawers + 1 right tall door)
  ctx.fillRect(65, 33, 2, 49);
  ctx.fillRect(94, 33, 2, 71);
  // Two drawers: 1 small upper drawer (7px) + 1 large lower drawer (15px)
  ctx.fillRect(36, 82, 58, 2);
  ctx.fillRect(36, 89, 58, 2);

  // Curved brushed-silver handles (paired left/center + lower right!)
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.2;
  [
    [60, 56],
    [71, 56],
    [100, 66],
  ].forEach(([hx, hy]) => {
    ctx.beginPath();
    ctx.moveTo(hx, hy - 5);
    ctx.lineTo(hx, hy + 5);
    ctx.stroke();
  });

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 68, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('2 BLOCOS+', 10, 14);

  return c.toDataURL('image/png');
}
