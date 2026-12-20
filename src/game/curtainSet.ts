import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  VertexBuffer,
  VertexData,
} from '@babylonjs/core';

export const CURTAIN_ID = 'cortina_cinza_3x25';
export const CURTAIN_IDS = new Set<string>([CURTAIN_ID]);

// Exact requested dimensions: 2.5 blocks wide x 3.0 blocks tall
export const CURTAIN_W = 2.5;
export const CURTAIN_H = 3.0;
export const CURTAIN_D = 0.08;

const COLS = 16; // horizontal segments per panel
const ROWS = 22; // vertical segments per panel

export interface CurtainHandle {
  update: (dt: number, playerX?: number, playerY?: number, playerZ?: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'fabric' | 'click';
    flag?: boolean;
  };
  isOpen: () => boolean;
  dispose: () => void;
}

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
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

  // Base pearl-grey voile tone
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#c6c5c3');
  bg.addColorStop(0.28, '#cfcecc');
  bg.addColorStop(0.75, '#c4c3c1');
  bg.addColorStop(1, '#b6b5b2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft vertical pleat shadows baked subtly into the fabric texture
  for (let x = 0; x < W; x++) {
    const u = x / W;
    const wave =
      Math.sin(u * Math.PI * 16) * 0.52 +
      Math.sin(u * Math.PI * 32 + 0.7) * 0.24 +
      Math.cos(u * Math.PI * 8) * 0.14;
    if (wave > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(wave * 0.16).toFixed(3)})`;
    } else {
      ctx.fillStyle = `rgba(42, 42, 44, ${(-wave * 0.2).toFixed(3)})`;
    }
    ctx.fillRect(x, 0, 1, H);
  }

  // Fine sheer woven linen crosshatch
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let y = 0; y < H; y += 3) {
    ctx.fillRect(0, y, W, 1);
  }
  ctx.fillStyle = 'rgba(30, 30, 34, 0.035)';
  for (let x = 0; x < W; x += 4) {
    ctx.fillRect(x, 0, 1, H);
  }

  // Gathered top header band & delicate ruffle seam
  const hdrGrad = ctx.createLinearGradient(0, 0, 0, 36);
  hdrGrad.addColorStop(0, 'rgba(95, 94, 92, 0.35)');
  hdrGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.18)');
  hdrGrad.addColorStop(1, 'rgba(100, 100, 102, 0.15)');
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(0, 0, W, 36);

  // Subtle bottom hem
  ctx.fillStyle = 'rgba(85, 84, 82, 0.18)';
  ctx.fillRect(0, H - 14, W, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(0, H - 16, W, 2);

  tex.update();
  return tex;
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

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    const count = (cols + 1) * (rows + 1);
    this.dispX = new Float32Array(count);
    this.dispZ = new Float32Array(count);
    this.velX = new Float32Array(count);
    this.velZ = new Float32Array(count);

    for (let r = 0; r <= rows; r++) {
      const v = r / rows; // 0 = top rod, 1 = bottom hem
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        this.positions.push(0, 0, 0);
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

/**
 * Computes exact rest position (x, y, z) for a vertex on either the left or right
 * curtain panel, smoothly morphing between:
 *  - openProg = 0 (closed straight pleated voile covering full 2.50m x 3.00m)
 *  - openProg = 1 (asymmetric tied-back drape matching the user's photo!)
 */
function samplePanelRestPos(
  side: 'left' | 'right',
  u: number, // 0..1 left-to-right across the panel
  v: number, // 0..1 top rod (y=2.97) to floor hem (y=0.01)
  openProg: number,
  time: number
): [number, number, number] {
  const halfW = CURTAIN_W * 0.5; // 1.25
  const rodY = CURTAIN_H - 0.04; // 2.96
  const floorY = 0.01;

  // Soft vertical gathered pleat depth (stronger near top gathers & waist pinch)
  const pleatCount = side === 'left' ? 9.5 : 7.5;
  const pleatWave = Math.sin((u * pleatCount + (side === 'left' ? 0 : 0.35)) * Math.PI * 2);
  const ruffleHeader = v < 0.045 ? Math.sin(u * pleatCount * Math.PI * 2) * 0.018 * (1 - v / 0.045) : 0;

  // Subtle indoor ambient breathing ripple
  const breeze =
    Math.sin(time * 1.15 + u * 5.2 + v * 2.4 + (side === 'left' ? 0 : 1.7)) *
    0.016 *
    Math.pow(v, 1.35);

  if (side === 'left') {
    // CLOSED: spans x = -1.25 .. +0.02
    const closedX = -halfW + u * (halfW + 0.02);

    // OPEN (matching user's photo!):
    // Top spans generously from -1.25 across center to +0.58 (overlapping smoothly)
    // Curves diagonally down to left tieback at y ~ 1.06 (v ~ 0.64), then drapes below
    const topX0 = -halfW;
    const topX1 = 0.56;
    const tieY = 0.63; // v = 0.63 -> y ~ 1.10m (waist height)

    let x0: number;
    let x1: number;
    if (v <= tieY) {
      const k = v / tieY;
      // Graceful catenary sweep toward lower-left matching the photo's diagonal drape!
      const curve = Math.pow(k, 1.18);
      x0 = topX0 + (-halfW + 0.04 - topX0) * curve;
      x1 = topX1 + (-0.18 - topX1) * Math.pow(k, 1.06) + Math.sin(k * Math.PI) * -0.06;
    } else {
      const k = (v - tieY) / (1 - tieY);
      // Below tieback: settles softly down-right with gentle floor flare
      x0 = -halfW + 0.04 - k * 0.02;
      x1 = -0.18 + k * 0.42;
    }
    const openX = x0 + u * (x1 - x0);

    // Smooth blend between closed & open
    const x = closedX + (openX - closedX) * openProg;
    const y = rodY + (floorY - rodY) * v + ruffleHeader;
    // Slight forward layering (+0.022) so overlapping drape reads cleanly without z-fighting
    const pleatAmp = (0.048 * (1 - openProg * 0.3) + (Math.abs(v - tieY) < 0.14 ? 0.02 : 0)) * (0.35 + 0.65 * Math.sin(Math.min(1, v) * Math.PI * 0.9));
    const z = 0.018 + pleatWave * pleatAmp + breeze;
    return [x, y, z];
  } else {
    // CLOSED: spans x = -0.02 .. +1.25
    const closedX = -0.02 + u * (halfW + 0.02);

    // OPEN (exact photo geometry!):
    // Top spans x = -0.14 .. +1.25
    // Pinches sharply into the right waist tieback at x ~ +0.44, v ~ 0.63 (leaving wide right doorway opening!)
    // Below tieback hangs straight down like the photo's narrow pleated tail x = +0.26 .. +0.62
    const topX0 = -0.12;
    const topX1 = halfW;
    const tieV = 0.63;

    let x0: number;
    let x1: number;
    if (v <= tieV) {
      const k = v / tieV;
      // Right edge sweeps sharply inward (creating the signature diagonal doorway opening on the right!)
      const easeIn = Math.pow(k, 1.32);
      const easeLeft = Math.pow(k, 1.05);
      x0 = topX0 + (0.40 - topX0) * easeLeft;
      x1 = topX1 + (0.48 - topX1) * easeIn;
    } else {
      const k = (v - tieV) / (1 - tieV);
      // Pinched waist flares slightly down to the floor on the right doorway edge
      x0 = 0.40 - k * 0.12;
      x1 = 0.48 + k * 0.24;
    }
    const openX = x0 + u * (x1 - x0);

    const x = closedX + (openX - closedX) * openProg;
    const y = rodY + (floorY - rodY) * v + ruffleHeader;
    // Pinched fabric at the waist bunches slightly thicker forward/backward in Z
    const pinchBulge = openProg * Math.exp(-Math.pow((v - tieV) * 6.5, 2)) * 0.032;
    const pleatAmp = 0.044 * (0.35 + 0.65 * Math.sin(Math.min(1, v) * Math.PI * 0.9)) + pinchBulge;
    const z = -0.012 + pleatWave * pleatAmp + breeze;
    return [x, y, z];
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

  // Top metallic rod spanning 2.50m at y = 2.96m
  addBox(0, CURTAIN_H - 0.04, 0, CURTAIN_W + 0.12, 0.04, 0.04, rr, rg, rb);
  // Thin fabric sheet silhouette matching 2.5m x 3.0m footprint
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

/** Tiny invisible anchor carcass so root node has zero visual clash with animated cloth meshes */
export function buildCurtainCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const mesh = MeshBuilder.CreateBox(`carcass_${CURTAIN_ID}`, { width: 0.04, height: 0.04, depth: 0.04 }, scene);
  mesh.material = material;
  mesh.visibility = 0;
  mesh.isPickable = false;
  return mesh;
}

function tagCurtainMesh(mesh: Mesh, uid: string, partKey: string, partLabel: string): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = { furnitureUid: uid, furnitureId: CURTAIN_ID, partKey, partLabel };
}

export function attachCurtainParts(
  root: Mesh,
  scene: Scene,
  uid: string
): CurtainHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Materials ---
  const rodMat = reg(new StandardMaterial(`ct_rd_${uid}`, scene));
  rodMat.diffuseColor = new Color3(0.84, 0.85, 0.87);
  rodMat.specularColor = new Color3(0.85, 0.88, 0.9);
  rodMat.specularPower = 90;

  const tieMat = reg(new StandardMaterial(`ct_tie_${uid}`, scene));
  tieMat.diffuseColor = new Color3(0.76, 0.75, 0.74);
  tieMat.specularColor = new Color3(0.12, 0.12, 0.12);

  const fabricTex = reg(createVoileFabricTexture(scene, uid));
  const fabricMat = reg(new StandardMaterial(`ct_fb_${uid}`, scene));
  fabricMat.diffuseTexture = fabricTex;
  fabricMat.specularColor = new Color3(0.12, 0.12, 0.13);
  fabricMat.specularPower = 18;
  fabricMat.emissiveColor = new Color3(0.1, 0.1, 0.1);
  fabricMat.alpha = 0.9; // Sheer light-filtering voile look!
  fabricMat.backFaceCulling = false;

  // --- Chrome horizontal curtain rod at y = 2.96m spanning 2.50m ---
  const rodY = CURTAIN_H - 0.04;
  const rod = reg(
    MeshBuilder.CreateCylinder(
      `ct_rod_${uid}`,
      { diameter: 0.032, height: CURTAIN_W + 0.18, tessellation: 12 },
      scene
    )
  );
  rod.parent = root;
  rod.position.set(0, rodY, 0);
  rod.rotation.z = Math.PI * 0.5;
  rod.material = rodMat;
  tagCurtainMesh(rod, uid, 'rod', 'Varão da Cortina');

  // Finials + wall mount brackets on left and right ends
  for (const side of [-1, 1]) {
    const finial = reg(MeshBuilder.CreateSphere(`ct_fn_${uid}_${side}`, { diameter: 0.056, segments: 10 }, scene));
    finial.parent = root;
    finial.position.set(side * (CURTAIN_W * 0.5 + 0.1), rodY, 0);
    finial.material = rodMat;
    finial.isPickable = false;

    const bracket = reg(
      MeshBuilder.CreateBox(`ct_bk_${uid}_${side}`, { width: 0.032, height: 0.07, depth: 0.09 }, scene)
    );
    bracket.parent = root;
    bracket.position.set(side * (CURTAIN_W * 0.5 + 0.01), rodY - 0.01, -0.045);
    bracket.material = rodMat;
    bracket.isPickable = false;
  }

  // Center support bracket
  const midBracket = reg(MeshBuilder.CreateBox(`ct_bkm_${uid}`, { width: 0.026, height: 0.06, depth: 0.08 }, scene));
  midBracket.parent = root;
  midBracket.position.set(0, rodY - 0.01, -0.045);
  midBracket.material = rodMat;
  midBracket.isPickable = false;

  // --- Dynamic fabric tieback rings (visible when OPEN like the pinched knot in the photo!) ---
  const rightTie = reg(
    MeshBuilder.CreateTorus(
      `ct_rtie_${uid}`,
      { diameter: 0.115, thickness: 0.022, tessellation: 14 },
      scene
    )
  );
  rightTie.parent = root;
  rightTie.position.set(0.44, 1.11, -0.01);
  rightTie.scaling.set(1.0, 1.0, 0.72);
  rightTie.material = tieMat;
  tagCurtainMesh(rightTie, uid, 'curtain', 'Prendedor da Cortina');

  const leftTie = reg(
    MeshBuilder.CreateTorus(
      `ct_ltie_${uid}`,
      { diameter: 0.13, thickness: 0.02, tessellation: 14 },
      scene
    )
  );
  leftTie.parent = root;
  leftTie.position.set(-1.18, 1.12, 0.015);
  leftTie.rotation.z = 0.28;
  leftTie.scaling.set(1.0, 0.85, 0.7);
  leftTie.material = tieMat;
  tagCurtainMesh(leftTie, uid, 'curtain', 'Prendedor da Cortina');

  // --- Build two updatable dynamic cloth panel meshes ---
  const makePanelMesh = (side: 'left' | 'right') => {
    const pb = new SimplePanelBuilder(COLS, ROWS);
    const mesh = new Mesh(`ct_${side}_${uid}`, scene);
    const vd = new VertexData();
    vd.positions = pb.positions;
    vd.normals = pb.normals;
    vd.uvs = pb.uvs;
    vd.indices = pb.indices;
    vd.applyToMesh(mesh, true); // updatable vertex buffer!
    mesh.parent = root;
    mesh.material = fabricMat;
    mesh.alwaysSelectAsActiveMesh = false;
    tagCurtainMesh(mesh, uid, 'curtain', 'Cortina Cinza (Abrir / Fechar)');
    reg(mesh);
    return { side, pb, mesh, posBuf: new Float32Array(pb.positions.length), normBuf: new Float32Array(pb.normals.length) };
  };

  const panels = [makePanelMesh('left'), makePanelMesh('right')];

  // Start OPEN matching the user's attached photo immediately on placement!
  let open = true;
  let openProg = 1.0;
  let time = Math.random() * 6;
  let rustleBurst = 0;

  // Track previous player local position so we can estimate brush velocity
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
    const stiffness = 28; // fabric elastic return strength
    const damping = Math.exp(-safeDt * 4.8);
    const bodyRadiusX = 0.56;
    const bodyRadiusZ = 0.68;

    for (const panel of panels) {
      const { side, pb, mesh, posBuf, normBuf } = panel;
      const { cols, rows, dispX, dispZ, velX, velZ } = pb;

      for (let r = 0; r <= rows; r++) {
        const v = r / rows; // 0 = pinned at rod, 1 = bottom hem free
        const freeWeight = Math.min(1, v * 1.65); // top 2 rows stay firmly attached to rod
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const idx = r * (cols + 1) + c;

          const [rx, ry, rz] = samplePanelRestPos(side, u, v, openProg, time);

          // Apply interactive cloth flutter impulse when toggled open/closed
          if (rustleBurst > 0.002) {
            velZ[idx] += Math.sin(u * 10 + v * 6 + time * 14) * rustleBurst * freeWeight * safeDt * 6;
          }

          // Real-time player walk-through collision parting physics!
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
              // Smooth vertical capsule influence
              const vyNorm = Math.min(1, Math.min(ry - playerBot, playerTop - ry) / 0.45);
              const strength = fallX * fallZ * vyNorm * freeWeight;

              // Billow fabric forward/backward away from player's body + push direction
              const pushSign = Math.abs(pushDirZ) > 0.15 ? Math.sign(pushDirZ) : dz >= 0 ? 1 : -1;
              const targetPushZ = pushSign * (0.48 + fallZ * 0.25) * strength;
              velZ[idx] += (targetPushZ - dispZ[idx]) * 42 * safeDt;

              // Part fabric gracefully sideways left/right around the player!
              const sideSign =
                Math.abs(dx) > 0.04 ? Math.sign(dx) : side === 'left' ? -1 : 1;
              const targetPushX = sideSign * 0.34 * fallX * fallZ * freeWeight;
              velX[idx] += (targetPushX - dispX[idx]) * 26 * safeDt;
            }
          }

          // Spring-damper back toward rest pose
          velX[idx] += -dispX[idx] * stiffness * safeDt;
          velZ[idx] += -dispZ[idx] * stiffness * safeDt;
          velX[idx] *= damping;
          velZ[idx] *= damping;

          // Keep displacement realistic
          dispX[idx] = Math.max(-0.58, Math.min(0.58, dispX[idx] + velX[idx] * safeDt));
          dispZ[idx] = Math.max(-0.68, Math.min(0.68, dispZ[idx] + velZ[idx] * safeDt));

          // Pin very top row rigidly onto the rod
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

      // Compute clean smooth normals for realistic soft lighting across pleated folds!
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

          let nx = ty * bz - tz * by;
          let ny = tz * bx - tx * bz;
          let nz = tx * by - ty * bx;
          const len = Math.hypot(nx, ny, nz) || 1;
          // Ensure normal favors +Z softly so thin voile catches indoor light evenly
          const o = (r * (cols + 1) + c) * 3;
          normBuf[o] = nx / len;
          normBuf[o + 1] = ny / len;
          normBuf[o + 2] = nz / len;
        }
      }

      mesh.updateVerticesData(VertexBuffer.PositionKind, posBuf);
      mesh.updateVerticesData(VertexBuffer.NormalKind, normBuf);
    }

    // Show tieback bands gracefully only when curtain is gathered open
    const tieVis = Math.max(0, (openProg - 0.35) / 0.65);
    rightTie.visibility = tieVis;
    leftTie.visibility = tieVis;
    rightTie.isPickable = tieVis > 0.2;
    leftTie.isPickable = tieVis > 0.2;
  };

  // Initial mesh pose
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

      if (typeof playerX === 'number' && typeof playerY === 'number' && typeof playerZ === 'number') {
        const yaw = root.rotation.y;
        const cos = Math.cos(yaw);
        const sin = Math.sin(yaw);
        const wx = playerX - root.position.x;
        const wz = playerZ - root.position.z;
        // Transform player world coords into curtain local frame (+X along rod, +Z facing out)
        pLX = wx * cos - wz * sin;
        pLZ = wx * sin + wz * cos;
        pLY = playerY - root.position.y;

        if (prevPlayerLocalZ !== null && prevPlayerLocalX !== null) {
          pushDirZ = (pLZ - prevPlayerLocalZ) / safeDt;
        }
        prevPlayerLocalX = pLX;
        prevPlayerLocalZ = pLZ;

        hasPlayer = Math.abs(pLX) < CURTAIN_W * 0.5 + 0.65 && Math.abs(pLZ) < 0.85 && pLY < CURTAIN_H + 0.3 && pLY > -1.8;
      }

      updatePanels(safeDt, hasPlayer, pLX, pLY, pLZ, pushDirZ);
    },
    interact: () => {
      open = !open;
      rustleBurst = 1.1;
      return {
        msg: open ? 'Cortina aberta e presa (como na foto)!' : 'Cortina fechada — passe por ela para sentir o tecido!',
        sound: 'fabric',
        flag: open,
      };
    },
    isOpen: () => open,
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

  // Warm peach plaster wall background matching the photo vibe
  const wall = ctx.createLinearGradient(0, 0, 160, 120);
  wall.addColorStop(0, '#e3beaa');
  wall.addColorStop(1, '#c99f89');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 160, 120);

  // Dark hallway opening behind the open right side of the curtain
  ctx.fillStyle = '#2e2521';
  ctx.fillRect(96, 20, 44, 96);
  ctx.fillStyle = '#5c4b41';
  ctx.fillRect(112, 24, 24, 88);
  ctx.fillStyle = '#8b7b6f';
  ctx.fillRect(96, 98, 44, 18);

  // Silver horizontal rod
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(12, 16, 136, 4);
  ctx.beginPath();
  ctx.arc(12, 18, 3.2, 0, Math.PI * 2);
  ctx.arc(148, 18, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Left sweeping sheer grey curtain panel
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

  // Diagonal pleat shadows on left panel
  ctx.strokeStyle = 'rgba(70, 70, 72, 0.28)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(20 + i * 11, 18);
    ctx.quadraticCurveTo(18 + i * 8, 52, 20 + i * 4, 86);
    ctx.stroke();
  }

  // Right cinched panel matching the sharp waist tieback in the photo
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

  // Pleat lines converging at right waist tieback
  ctx.strokeStyle = 'rgba(65, 65, 68, 0.34)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(90 + i * 9.5, 18);
    ctx.lineTo(106, 74);
    ctx.stroke();
  }

  // Waist tieback ring accent
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(102, 74);
  ctx.lineTo(112, 74);
  ctx.stroke();

  // Size badge
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(6, 5, 64, 14);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.fillText('2,5 × 3,0m', 11, 15);

  return c.toDataURL('image/png');
}
