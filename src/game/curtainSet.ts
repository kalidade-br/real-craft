import {
  BoundingInfo,
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
  VertexBuffer,
  VertexData,
} from '@babylonjs/core';

export const CURTAIN_ID = 'cortina_cinza_3x25';
export const CURTAIN_IDS = new Set<string>([CURTAIN_ID]);

// Default requested dimensions: 2.5 blocks wide x 3.0 blocks tall
export const CURTAIN_W = 2.5;
export const CURTAIN_H = 3.0;
export const CURTAIN_D = 0.08;

export const CURTAIN_MIN_W = 0.68;
export const CURTAIN_MAX_W = 4.4;
export const CURTAIN_MIN_H = 1.15;
export const CURTAIN_MAX_H = 3.55;

const COLS = 16; // horizontal segments per panel
const ROWS = 22; // vertical segments per panel

export interface CurtainHandle {
  update: (dt: number, playerX?: number, playerY?: number, playerZ?: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'fabric' | 'click';
    flag?: boolean;
  };
  fitOpening: (width: number, height: number) => void;
  getDimensions: () => { width: number; height: number; flipped: boolean };
  isOpen: () => boolean;
  isFlipped: () => boolean;
  setFlipped: (flipped: boolean) => void;
  dispose: () => void;
}

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Generates a realistic sheer light-grey voile curtain fabric texture
 * matching the soft cool-grey translucent drape from the user's photo.
 */
function createVoileFabricTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 256;
  const H = 512;
  const tex = new DynamicTexture(`ct_vl_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#cecdcb');
  bg.addColorStop(0.28, '#d5d4d2');
  bg.addColorStop(0.75, '#cac9c7');
  bg.addColorStop(1, '#bdbcb9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  for (let x = 0; x < W; x++) {
    const u = x / W;
    const wave =
      Math.sin(u * Math.PI * 16) * 0.52 +
      Math.sin(u * Math.PI * 32 + 0.7) * 0.24 +
      Math.cos(u * Math.PI * 8) * 0.14;
    if (wave > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(wave * 0.18).toFixed(3)})`;
    } else {
      ctx.fillStyle = `rgba(42, 42, 44, ${(-wave * 0.22).toFixed(3)})`;
    }
    ctx.fillRect(x, 0, 1, H);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let y = 0; y < H; y += 3) {
    ctx.fillRect(0, y, W, 1);
  }
  ctx.fillStyle = 'rgba(30, 30, 34, 0.035)';
  for (let x = 0; x < W; x += 4) {
    ctx.fillRect(x, 0, 1, H);
  }

  const hdrGrad = ctx.createLinearGradient(0, 0, 0, 38);
  hdrGrad.addColorStop(0, 'rgba(90, 89, 87, 0.36)');
  hdrGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.2)');
  hdrGrad.addColorStop(1, 'rgba(100, 100, 102, 0.14)');
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(0, 0, W, 38);

  ctx.fillStyle = 'rgba(85, 84, 82, 0.18)';
  ctx.fillRect(0, H - 14, W, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(0, H - 16, W, 2);

  tex.update();
  return tex;
}

/**
 * Computes exact rest position (x, y, z) for a vertex on either panel,
 * parameterized cleanly by width, height, openProg (0=closed, 1=open photo drape),
 * and flipSign (1 = right doorway opening like photo, -1 = left doorway opening).
 */
function samplePanelRestPos(
  side: 'left' | 'right',
  u: number,
  v: number,
  openProg: number,
  time: number,
  width: number,
  height: number,
  flipSign: number
): [number, number, number] {
  const halfW = width * 0.5;
  const rodY = height - 0.04;
  const floorY = 0.01;
  const wScale = width / CURTAIN_W;
  const hScale = height / CURTAIN_H;

  // Keep folds natural for narrow 1m doors and wide 4m passages
  const pleatDensity = clamp(0.62 + wScale * 0.38, 0.65, 1.3);
  const pleatCount = (side === 'left' ? 9.5 : 7.5) * pleatDensity;
  const pleatWave = Math.sin(
    (u * pleatCount + (side === 'left' ? 0 : 0.35)) * Math.PI * 2
  );
  const ruffleHeader =
    v < 0.048
      ? Math.sin(u * pleatCount * Math.PI * 2) *
        0.018 *
        Math.min(1, hScale) *
        (1 - v / 0.048)
      : 0;

  const breeze =
    Math.sin(time * 1.15 + u * 5.2 + v * 2.4 + (side === 'left' ? 0 : 1.7)) *
    0.015 *
    Math.pow(v, 1.35);

  const overlap = 0.02 * Math.min(1, wScale + 0.25);

  if (side === 'left') {
    const closedX = -halfW + u * (halfW + overlap);
    const tieY = 0.63;

    // Narrow doorways (<= 1.35m) sweep gracefully further aside so walking through feels wide!
    const narrowFactor = width < 1.35 ? 1 - (width - CURTAIN_MIN_W) / (1.35 - CURTAIN_MIN_W) : 0;
    const topX0 = -halfW;
    const topX1 = (0.22 - narrowFactor * 0.14) * width; // 0.55 at 2.5m

    let x0: number;
    let x1: number;
    if (v <= tieY) {
      const k = v / tieY;
      const curve = Math.pow(k, 1.18);
      x0 = topX0 + (-halfW + 0.04 * wScale - topX0) * curve;
      const waistRight = (-0.072 - narrowFactor * 0.12) * width;
      x1 = topX1 + (waistRight - topX1) * Math.pow(k, 1.06) + Math.sin(k * Math.PI) * -0.024 * width;
    } else {
      const k = (v - tieY) / (1 - tieY);
      const waistRight = (-0.072 - narrowFactor * 0.12) * width;
      x0 = -halfW + 0.04 * wScale - k * 0.01 * width;
      x1 = waistRight + k * 0.168 * width;
    }
    const openX = x0 + u * (x1 - x0);
    const x = (closedX + (openX - closedX) * openProg) * flipSign;
    const y = rodY + (floorY - rodY) * v + ruffleHeader;
    const pleatAmp =
      (0.042 * clamp(0.6 + wScale * 0.4, 0.55, 1.05) * (1 - openProg * 0.28) +
        (Math.abs(v - tieY) < 0.14 ? 0.016 : 0)) *
      (0.35 + 0.65 * Math.sin(Math.min(1, v) * Math.PI * 0.9));
    const z = (0.018 + pleatWave * pleatAmp + breeze) * (flipSign === 1 ? 1 : 1);
    return [x, y, z];
  } else {
    const closedX = -overlap + u * (halfW + overlap);
    const tieV = 0.63;

    const isNarrow = width < 1.35;
    const topX0 = -0.048 * width;
    const topX1 = halfW;

    let x0: number;
    let x1: number;
    if (v <= tieV) {
      const k = v / tieV;
      const easeIn = Math.pow(k, 1.32);
      const easeLeft = Math.pow(k, 1.05);
      // For narrow 1-block doors, pinch closer to right jamb so doorway opens generously!
      const pinchLeft = (isNarrow ? 0.26 : 0.16) * width;
      const pinchRight = (isNarrow ? 0.36 : 0.192) * width;
      x0 = topX0 + (pinchLeft - topX0) * easeLeft;
      x1 = topX1 + (pinchRight - topX1) * easeIn;
    } else {
      const k = (v - tieV) / (1 - tieV);
      const pinchLeft = (isNarrow ? 0.26 : 0.16) * width;
      const pinchRight = (isNarrow ? 0.36 : 0.192) * width;
      x0 = pinchLeft - k * 0.048 * width;
      x1 = pinchRight + k * 0.096 * width;
    }
    const openX = x0 + u * (x1 - x0);
    const x = (closedX + (openX - closedX) * openProg) * flipSign;
    const y = rodY + (floorY - rodY) * v + ruffleHeader;
    const pinchBulge = openProg * Math.exp(-Math.pow((v - tieV) * 6.5, 2)) * 0.028;
    const pleatAmp =
      0.04 * clamp(0.6 + wScale * 0.4, 0.55, 1.05) *
        (0.35 + 0.65 * Math.sin(Math.min(1, v) * Math.PI * 0.9)) +
      pinchBulge;
    const z = -0.012 + pleatWave * pleatAmp + breeze;
    return [x, y, z];
  }
}

class SimplePanelBuilder {
  public positions: number[] = [];
  public normals: number[] = [];
  public uvs: number[] = [];
  public indices: number[] = [];
  public dispX: Float32Array;
  public dispZ: Float32Array;
  public velX: Float32Array;
  public velZ: Float32Array;
  public cols: number;
  public rows: number;

  constructor(side: 'left' | 'right', cols: number, rows: number, width: number, height: number) {
    this.cols = cols;
    this.rows = rows;
    const count = (cols + 1) * (rows + 1);
    this.dispX = new Float32Array(count);
    this.dispZ = new Float32Array(count);
    this.velX = new Float32Array(count);
    this.velZ = new Float32Array(count);

    // Seed real geometry right away so bounding box is NEVER (0,0,0)!
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const [x, y, z] = samplePanelRestPos(side, u, v, 1.0, 0, width, height, 1);
        this.positions.push(x, y, z);
        this.normals.push(0, 0, 1);
        this.uvs.push(u, 1 - v);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = r * (cols + 1) + c;
        const i1 = i0 + 1;
        const i2 = i0 + (cols + 1);
        const i3 = i2 + 1;
        this.indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
  }
}

/** Static silhouette mesh for placement ghost & catalog preview bounds (2.5m × 3.0m) */
export function buildCurtainTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const [rr, rg, rb] = hexToRgb01('#d4d4d8');
  const [fr, fg, fb] = hexToRgb01('#c4c3c1');

  const addBox = (
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    r: number,
    g: number,
    b: number
  ) => {
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const faces: { n: [number, number, number]; v: [number, number, number][] }[] = [
      { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
      { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
      { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
      { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
      { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
      { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    ];
    for (const f of faces) {
      const base = positions.length / 3;
      for (const [vx, vy, vz] of f.v) {
        positions.push(cx + vx, cy + vy, cz + vz);
        normals.push(f.n[0], f.n[1], f.n[2]);
        colors.push(r, g, b, 1);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  };

  addBox(0, CURTAIN_H - 0.04, 0, CURTAIN_W + 0.12, 0.04, 0.04, rr, rg, rb);
  addBox(0, (CURTAIN_H - 0.06) * 0.5, 0, CURTAIN_W, CURTAIN_H - 0.06, 0.06, fr, fg, fb);

  const mesh = new Mesh(`tpl_${CURTAIN_ID}`, scene);
  const vd = new VertexData();
  vd.positions = positions;
  vd.normals = normals;
  vd.colors = colors;
  vd.uvs = new Array((positions.length / 3) * 2).fill(0);
  vd.indices = indices;
  vd.applyToMesh(mesh);
  mesh.material = material;
  mesh.refreshBoundingInfo();
  return mesh;
}

/** Tiny invisible anchor carcass so root node never interferes visually */
export function buildCurtainCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const mesh = MeshBuilder.CreateBox(
    `carcass_${CURTAIN_ID}`,
    { width: 0.04, height: 0.04, depth: 0.04 },
    scene
  );
  mesh.material = material;
  mesh.visibility = 0;
  mesh.isPickable = false;
  return mesh;
}

function tagCurtainMesh(
  mesh: Mesh,
  uid: string,
  partKey: string,
  partLabel: string
): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = {
    furnitureUid: uid,
    furnitureId: CURTAIN_ID,
    partKey,
    partLabel,
  };
}

export function attachCurtainParts(
  root: Mesh,
  scene: Scene,
  uid: string,
  initialWidth = CURTAIN_W,
  initialHeight = CURTAIN_H,
  initialFlipped = false
): CurtainHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  let curW = clamp(initialWidth, CURTAIN_MIN_W, CURTAIN_MAX_W);
  let curH = clamp(initialHeight, CURTAIN_MIN_H, CURTAIN_MAX_H);
  let flipped = Boolean(initialFlipped);

  // --- Materials (double-sided bright indoor voile) ---
  const rodMat = reg(new StandardMaterial(`ct_rd_${uid}`, scene));
  rodMat.diffuseColor = new Color3(0.86, 0.87, 0.89);
  rodMat.specularColor = new Color3(0.9, 0.92, 0.94);
  rodMat.specularPower = 90;

  const tieMat = reg(new StandardMaterial(`ct_tie_${uid}`, scene));
  tieMat.diffuseColor = new Color3(0.78, 0.77, 0.76);
  tieMat.specularColor = new Color3(0.14, 0.14, 0.14);
  tieMat.emissiveColor = new Color3(0.08, 0.08, 0.08);

  const fabricTex = reg(createVoileFabricTexture(scene, uid));
  const fabricMat = reg(new StandardMaterial(`ct_fb_${uid}`, scene));
  fabricMat.diffuseTexture = fabricTex;
  fabricMat.specularColor = new Color3(0.12, 0.12, 0.13);
  fabricMat.specularPower = 16;
  fabricMat.emissiveColor = new Color3(0.14, 0.14, 0.14);
  fabricMat.alpha = 0.93;
  fabricMat.backFaceCulling = false;

  // --- Chrome horizontal curtain rod (built with height=1 and scaled dynamically!) ---
  const rod = reg(
    MeshBuilder.CreateCylinder(
      `ct_rod_${uid}`,
      { diameter: 0.032, height: 1, tessellation: 12 },
      scene
    )
  );
  rod.parent = root;
  rod.rotation.z = Math.PI * 0.5;
  rod.material = rodMat;
  rod.alwaysSelectAsActiveMesh = true;
  tagCurtainMesh(rod, uid, 'rod', 'Varão (Clique: Virar lado Esquerda/Direita)');

  const leftFinial = reg(
    MeshBuilder.CreateSphere(`ct_fn_${uid}_l`, { diameter: 0.056, segments: 10 }, scene)
  );
  leftFinial.parent = root;
  leftFinial.material = rodMat;
  leftFinial.isPickable = false;

  const rightFinial = reg(
    MeshBuilder.CreateSphere(`ct_fn_${uid}_r`, { diameter: 0.056, segments: 10 }, scene)
  );
  rightFinial.parent = root;
  rightFinial.material = rodMat;
  rightFinial.isPickable = false;

  const leftBracket = reg(
    MeshBuilder.CreateBox(`ct_bk_${uid}_l`, { width: 0.032, height: 0.07, depth: 0.09 }, scene)
  );
  leftBracket.parent = root;
  leftBracket.material = rodMat;
  leftBracket.isPickable = false;

  const rightBracket = reg(
    MeshBuilder.CreateBox(`ct_bk_${uid}_r`, { width: 0.032, height: 0.07, depth: 0.09 }, scene)
  );
  rightBracket.parent = root;
  rightBracket.material = rodMat;
  rightBracket.isPickable = false;

  const midBracket = reg(
    MeshBuilder.CreateBox(`ct_bkm_${uid}`, { width: 0.026, height: 0.06, depth: 0.08 }, scene)
  );
  midBracket.parent = root;
  midBracket.material = rodMat;
  midBracket.isPickable = false;

  // --- Dynamic fabric tieback rings ---
  const rightTie = reg(
    MeshBuilder.CreateTorus(
      `ct_rtie_${uid}`,
      { diameter: 0.115, thickness: 0.022, tessellation: 14 },
      scene
    )
  );
  rightTie.parent = root;
  rightTie.scaling.set(1.0, 1.0, 0.72);
  rightTie.material = tieMat;
  tagCurtainMesh(rightTie, uid, 'flip', 'Prendedor (Clique: Virar lado)');

  const leftTie = reg(
    MeshBuilder.CreateTorus(
      `ct_ltie_${uid}`,
      { diameter: 0.13, thickness: 0.02, tessellation: 14 },
      scene
    )
  );
  leftTie.parent = root;
  leftTie.scaling.set(1.0, 0.85, 0.7);
  leftTie.material = tieMat;
  tagCurtainMesh(leftTie, uid, 'flip', 'Prendedor (Clique: Virar lado)');

  // --- Build two updatable dynamic cloth panel meshes with REAL initial bounds ---
  const makePanelMesh = (side: 'left' | 'right') => {
    const pb = new SimplePanelBuilder(side, COLS, ROWS, curW, curH);
    const mesh = new Mesh(`ct_${side}_${uid}`, scene);
    const vd = new VertexData();
    vd.positions = pb.positions;
    vd.normals = pb.normals;
    vd.uvs = pb.uvs;
    vd.indices = pb.indices;
    vd.applyToMesh(mesh, true);
    mesh.parent = root;
    mesh.material = fabricMat;
    // Prevent frustum-culling disappearance from ANY camera angle!
    mesh.alwaysSelectAsActiveMesh = true;
    tagCurtainMesh(mesh, uid, 'curtain', 'Cortina Cinza (Abrir / Fechar)');
    reg(mesh);
    return {
      side,
      pb,
      mesh,
      posBuf: new Float32Array(pb.positions.length),
      normBuf: new Float32Array(pb.normals.length),
    };
  };

  const panels = [makePanelMesh('left'), makePanelMesh('right')];

  const syncHardwareLayout = () => {
    const rodY = curH - 0.04;
    const flipSign = flipped ? -1 : 1;
    const halfW = curW * 0.5;
    const isNarrow = curW < 1.35;

    rod.position.set(0, rodY, 0);
    rod.scaling.set(1, curW + 0.16, 1);

    leftFinial.position.set(-(halfW + 0.095), rodY, 0);
    rightFinial.position.set(halfW + 0.095, rodY, 0);

    leftBracket.position.set(-(halfW + 0.01), rodY - 0.01, -0.042);
    rightBracket.position.set(halfW + 0.01, rodY - 0.01, -0.042);

    midBracket.setEnabled(curW >= 1.65);
    midBracket.position.set(0, rodY - 0.01, -0.042);

    // Waist tieback Y tracks 37% up from bottom floor
    const waistY = 0.01 + (rodY - 0.01) * (1 - 0.63);
    const pinchMidX = ((isNarrow ? 0.31 : 0.176) * curW) * flipSign;
    rightTie.position.set(pinchMidX, waistY, -0.01);
    rightTie.scaling.set(clamp(curW / CURTAIN_W, 0.6, 1.3), 1.0, 0.72);

    const leftTieX = (-(halfW - 0.05 * (curW / CURTAIN_W))) * flipSign;
    leftTie.position.set(leftTieX, waistY + 0.01, 0.015);
    leftTie.rotation.z = 0.28 * flipSign;
    leftTie.scaling.set(clamp(curW / CURTAIN_W, 0.6, 1.25), 0.85, 0.7);

    // Padded bounding boxes so raycasting & culling always cover the full draped curtain!
    const biMin = new Vector3(-(halfW + 0.25), -0.04, -0.78);
    const biMax = new Vector3(halfW + 0.25, curH + 0.12, 0.78);
    for (const p of panels) {
      p.mesh.setBoundingInfo(new BoundingInfo(biMin, biMax));
    }
    root.setBoundingInfo(new BoundingInfo(biMin, biMax));
  };

  let open = true;
  let openProg = 1.0;
  let time = Math.random() * 6;
  let rustleBurst = 0;

  let prevPlayerLocalX: number | null = null;
  let prevPlayerLocalZ: number | null = null;

  const updatePanels = (
    dt: number,
    hasPlayer: boolean,
    pLX: number,
    pLY: number,
    pLZ: number,
    pushDirZ: number
  ) => {
    const safeDt = Math.min(0.04, Math.max(0.001, dt));
    const stiffness = 28;
    const damping = Math.exp(-safeDt * 4.8);
    const bodyRadiusX = Math.min(0.56, Math.max(0.38, curW * 0.34));
    const bodyRadiusZ = 0.68;
    const flipSign = flipped ? -1 : 1;

    for (const panel of panels) {
      const { side, pb, mesh, posBuf, normBuf } = panel;
      const { cols, rows, dispX, dispZ, velX, velZ } = pb;

      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        const freeWeight = Math.min(1, v * 1.65);
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const idx = r * (cols + 1) + c;

          const [rx, ry, rz] = samplePanelRestPos(
            side,
            u,
            v,
            openProg,
            time,
            curW,
            curH,
            flipSign
          );

          if (rustleBurst > 0.002) {
            velZ[idx] +=
              Math.sin(u * 10 + v * 6 + time * 14) * rustleBurst * freeWeight * safeDt * 6;
          }

          if (hasPlayer && freeWeight > 0.05) {
            const dx = rx + dispX[idx] - pLX;
            const dz = rz - pLZ;
            const absX = Math.abs(dx);
            const absZ = Math.abs(dz);
            const playerTop = pLY + 1.85;
            const playerBot = pLY - 0.1;

            if (absX < bodyRadiusX && absZ < bodyRadiusZ && ry >= playerBot && ry <= playerTop) {
              const fallX = 1 - absX / bodyRadiusX;
              const fallZ = 1 - absZ / bodyRadiusZ;
              const vyNorm = Math.min(1, Math.min(ry - playerBot, playerTop - ry) / 0.45);
              const strength = fallX * fallZ * vyNorm * freeWeight;

              const pushSign = Math.abs(pushDirZ) > 0.15 ? Math.sign(pushDirZ) : dz >= 0 ? 1 : -1;
              const targetPushZ = pushSign * (0.48 + fallZ * 0.25) * strength;
              velZ[idx] += (targetPushZ - dispZ[idx]) * 42 * safeDt;

              const sideSign =
                Math.abs(dx) > 0.04
                  ? Math.sign(dx)
                  : (side === 'left' ? -1 : 1) * flipSign;
              const targetPushX = sideSign * 0.34 * fallX * fallZ * freeWeight;
              velX[idx] += (targetPushX - dispX[idx]) * 26 * safeDt;
            }
          }

          velX[idx] += -dispX[idx] * stiffness * safeDt;
          velZ[idx] += -dispZ[idx] * stiffness * safeDt;
          velX[idx] *= damping;
          velZ[idx] *= damping;

          dispX[idx] = Math.max(-0.52, Math.min(0.52, dispX[idx] + velX[idx] * safeDt));
          dispZ[idx] = Math.max(-0.68, Math.min(0.68, dispZ[idx] + velZ[idx] * safeDt));

          if (r === 0) {
            dispX[idx] = 0;
            dispZ[idx] = 0;
            velX[idx] = 0;
            velZ[idx] = 0;
          }

          const o = idx * 3;
          posBuf[o] = rx + dispX[idx];
          posBuf[o + 1] = ry;
          posBuf[o + 2] = rz + dispZ[idx];
        }
      }

      // Smooth vertex normals (keep sign consistent when flipped horizontally!)
      for (let r = 0; r <= rows; r++) {
        for (let c = 0; c <= cols; c++) {
          const cL = Math.max(0, c - 1);
          const cR = Math.min(cols, c + 1);
          const rU = Math.max(0, r - 1);
          const rD = Math.min(rows, r + 1);

          const iL = (r * (cols + 1) + cL) * 3;
          const iR = (r * (cols + 1) + cR) * 3;
          const iU = (rU * (cols + 1) + c) * 3;
          const iD = (rD * (cols + 1) + c) * 3;

          const tx = posBuf[iR] - posBuf[iL];
          const ty = posBuf[iR + 1] - posBuf[iL + 1];
          const tz = posBuf[iR + 2] - posBuf[iL + 2];

          const bx = posBuf[iD] - posBuf[iU];
          const by = posBuf[iD + 1] - posBuf[iU + 1];
          const bz = posBuf[iD + 2] - posBuf[iU + 2];

          const nx = (ty * bz - tz * by) * flipSign;
          const ny = (tz * bx - tx * bz) * flipSign;
          const nz = (tx * by - ty * bx) * flipSign;
          const len = Math.hypot(nx, ny, nz) || 1;
          const o = (r * (cols + 1) + c) * 3;
          normBuf[o] = nx / len;
          normBuf[o + 1] = ny / len;
          normBuf[o + 2] = nz / len;
        }
      }

      mesh.updateVerticesData(VertexBuffer.PositionKind, posBuf);
      mesh.updateVerticesData(VertexBuffer.NormalKind, normBuf);
    }

    const tieVis = Math.max(0, (openProg - 0.35) / 0.65);
    rightTie.visibility = tieVis;
    leftTie.visibility = tieVis;
    rightTie.isPickable = tieVis > 0.2;
    leftTie.isPickable = tieVis > 0.2;
  };

  syncHardwareLayout();
  updatePanels(0.016, false, 0, 0, 0, 0);

  return {
    update: (dt: number, playerX?: number, playerY?: number, playerZ?: number) => {
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      time += safeDt;

      const target = open ? 1 : 0;
      if (Math.abs(openProg - target) > 0.001) {
        openProg += (target - openProg) * Math.min(1, safeDt * 5.2);
        if (Math.abs(openProg - target) <= 0.002) openProg = target;
      }

      if (rustleBurst > 0.001) {
        rustleBurst *= Math.exp(-safeDt * 3.5);
      } else {
        rustleBurst = 0;
      }

      let hasPlayer = false;
      let pLX = 0;
      let pLY = 0;
      let pLZ = 0;
      let pushDirZ = 0;

      if (
        typeof playerX === 'number' &&
        typeof playerY === 'number' &&
        typeof playerZ === 'number'
      ) {
        const yaw = root.rotation.y;
        const cos = Math.cos(yaw);
        const sin = Math.sin(yaw);
        const wx = playerX - root.position.x;
        const wz = playerZ - root.position.z;
        pLX = wx * cos - wz * sin;
        pLZ = wx * sin + wz * cos;
        pLY = playerY - root.position.y;

        if (prevPlayerLocalZ !== null && prevPlayerLocalX !== null) {
          pushDirZ = (pLZ - prevPlayerLocalZ) / safeDt;
        }
        prevPlayerLocalX = pLX;
        prevPlayerLocalZ = pLZ;

        hasPlayer =
          Math.abs(pLX) < curW * 0.5 + 0.55 &&
          Math.abs(pLZ) < 0.85 &&
          pLY < curH + 0.25 &&
          pLY > -1.8;
      }

      updatePanels(safeDt, hasPlayer, pLX, pLY, pLZ, pushDirZ);
    },
    interact: (partKey?: string) => {
      // Clicking the chrome rod or waist tiebacks flips the opening side Left <-> Right!
      if (partKey === 'rod' || partKey === 'flip') {
        flipped = !flipped;
        rustleBurst = 0.85;
        syncHardwareLayout();
        return {
          msg: flipped
            ? 'Lado da cortina virado: abertura à esquerda!'
            : 'Lado da cortina virado: abertura à direita!',
          sound: 'fabric',
          flag: flipped,
        };
      }
      open = !open;
      rustleBurst = 1.1;
      return {
        msg: open
          ? 'Cortina aberta e presa! (Clique no varão p/ virar o lado)'
          : 'Cortina fechada — passe por ela para o tecido abrir!',
        sound: 'fabric',
        flag: open,
      };
    },
    fitOpening: (width: number, height: number) => {
      const nextW = clamp(width, CURTAIN_MIN_W, CURTAIN_MAX_W);
      const nextH = clamp(height, CURTAIN_MIN_H, CURTAIN_MAX_H);
      if (Math.abs(nextW - curW) > 0.015 || Math.abs(nextH - curH) > 0.015) {
        curW = nextW;
        curH = nextH;
        syncHardwareLayout();
        updatePanels(0.016, false, 0, 0, 0, 0);
      }
    },
    getDimensions: () => ({ width: curW, height: curH, flipped }),
    isOpen: () => open,
    isFlipped: () => flipped,
    setFlipped: (f: boolean) => {
      flipped = f;
      syncHardwareLayout();
      updatePanels(0.016, false, 0, 0, 0, 0);
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/** Crisp 2D catalog preview card reproducing the exact diagonal pearl-grey draped curtain from the user's photo! */
export function renderCurtainPreviewDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 120;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const wall = ctx.createLinearGradient(0, 0, 160, 120);
  wall.addColorStop(0, '#e3beaa');
  wall.addColorStop(1, '#c99f89');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 160, 120);

  ctx.fillStyle = '#2e2521';
  ctx.fillRect(96, 20, 44, 96);
  ctx.fillStyle = '#5c4b41';
  ctx.fillRect(112, 24, 24, 88);
  ctx.fillStyle = '#8b7b6f';
  ctx.fillRect(96, 98, 44, 18);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(12, 16, 136, 4);
  ctx.beginPath();
  ctx.arc(12, 18, 3.2, 0, Math.PI * 2);
  ctx.arc(148, 18, 3.2, 0, Math.PI * 2);
  ctx.fill();

  const lg = ctx.createLinearGradient(16, 18, 92, 114);
  lg.addColorStop(0, '#d2d1cf');
  lg.addColorStop(0.55, '#c2c1bf');
  lg.addColorStop(1, '#a9a8a6');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(16, 18);
  ctx.lineTo(106, 18);
  ctx.quadraticCurveTo(96, 56, 88, 76);
  ctx.lineTo(104, 114);
  ctx.lineTo(16, 114);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(70, 70, 72, 0.28)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(20 + i * 11, 18);
    ctx.quadraticCurveTo(18 + i * 8, 52, 20 + i * 4, 86);
    ctx.stroke();
  }

  const rg = ctx.createLinearGradient(86, 18, 142, 114);
  rg.addColorStop(0, '#cfcecc');
  rg.addColorStop(1, '#adacab');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(86, 18);
  ctx.lineTo(142, 18);
  ctx.quadraticCurveTo(132, 54, 110, 74);
  ctx.lineTo(118, 114);
  ctx.lineTo(96, 114);
  ctx.lineTo(104, 74);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(65, 65, 68, 0.34)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(90 + i * 9.5, 18);
    ctx.lineTo(106, 74);
    ctx.stroke();
  }

  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(102, 74);
  ctx.lineTo(112, 74);
  ctx.stroke();

  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(6, 5, 76, 14);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.fillText('AUTO • 2,5×3m', 10, 15);

  return c.toDataURL('image/png');
}
