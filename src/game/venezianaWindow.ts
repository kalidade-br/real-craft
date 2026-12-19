import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
} from '@babylonjs/core';
import { BlockRotation, WallAlignment } from './shapes';

export interface VenezianaWindowState {
  key: string;
  x: number;
  y: number;
  z: number;
  rot: BlockRotation;
  alignment: WallAlignment;
  isFullWall: boolean;
  leftOpen: boolean;
  rightOpen: boolean;
}

interface ActiveVeneziana {
  sig: string;
  root: TransformNode;
  leftPivot: TransformNode;
  rightPivot: TransformNode;
  leftTarget: number;
  rightTarget: number;
  leftAngle: number;
  rightAngle: number;
  disposables: Array<{ dispose: () => void }>;
}

/** Authentic amber/bronze stippled "vidro canelado / fantasia" transom glass texture */
function createStippledGlassTexture(scene: Scene, name: string, warmBright: boolean): DynamicTexture {
  const size = 128;
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  // Base warm amber-brown (left pane catches sunlit gold like photo, mid/right rich dark bronze!)
  ctx.fillStyle = warmBright ? '#9c6318' : '#3a2a1e';
  ctx.fillRect(0, 0, size, size);

  let s = warmBright ? 31337 : 99123;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < 420; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 2 + rnd() * 6;
    if (warmBright) {
      ctx.fillStyle = rnd() > 0.45 ? 'rgba(255,214,102,0.52)' : 'rgba(110,60,12,0.45)';
    } else {
      ctx.fillStyle = rnd() > 0.65 ? 'rgba(210,190,175,0.22)' : 'rgba(28,18,12,0.5)';
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle vertical specular glint across glass
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(255,255,255,0.18)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.03)');
  grad.addColorStop(1, 'rgba(255,255,255,0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  tex.update();
  return tex;
}

/** Builds a single gray metal louvered shutter leaf centered at local X in [0..leafW] or [-leafW..0] */
function buildLouverLeaf(
  namePrefix: string,
  scene: Scene,
  parent: TransformNode,
  dirSign: 1 | -1, // +1 extends toward +X from hinge, -1 extends toward -X from hinge
  leafW: number,
  leafH: number,
  frameMat: StandardMaterial,
  louverMat: StandardMaterial,
  louverDarkMat: StandardMaterial,
  latchMat: StandardMaterial,
  hasLatch: boolean,
  hasHinges: boolean,
  disposables: Array<{ dispose: () => void }>
): void {
  const depth = 0.044;
  const stileW = 0.056;
  const railH = 0.058;
  const cx = dirSign * leafW * 0.5;
  const halfH = leafH * 0.5;

  const mkBox = (n: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial) => {
    const m = MeshBuilder.CreateBox(n, { width: w, height: h, depth: d }, scene);
    m.parent = parent;
    m.position.set(x, y, z);
    m.material = mat;
    m.isPickable = false;
    disposables.push(m);
    return m;
  };

  // Outer vertical stiles (hinge stile + latch stile)
  mkBox(`${namePrefix}_st_h`, stileW, leafH, depth, dirSign * stileW * 0.5, 0, 0, frameMat);
  mkBox(`${namePrefix}_st_l`, stileW, leafH, depth, dirSign * (leafW - stileW * 0.5), 0, 0, frameMat);
  // Top & bottom horizontal rails
  const innerW = leafW - stileW * 2;
  mkBox(`${namePrefix}_r_t`, innerW, railH, depth, cx, halfH - railH * 0.5, 0, frameMat);
  mkBox(`${namePrefix}_r_b`, innerW, railH, depth, cx, -halfH + railH * 0.5, 0, frameMat);

  // Subtle recessed inner dark backdrop strip so louvers read with deep shadow contrast!
  const louverSpanH = leafH - railH * 2;
  const slatCount = 11;
  const slatStep = louverSpanH / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const sy = -halfH + railH + slatStep * (i + 0.5);
    // Angled horizontal steel louver slat (catches daylight realistically from both sides!)
    const slat = mkBox(
      `${namePrefix}_sl_${i}`,
      innerW + 0.008,
      slatStep * 0.72,
      0.036,
      cx,
      sy,
      0,
      i % 2 === 0 ? louverMat : louverDarkMat
    );
    slat.rotation.x = 0.48;
  }

  // Authentic silver sliding bolt latch (ferrolho) on inner stile matching user photo!
  if (hasLatch) {
    const lx = dirSign * (leafW - stileW * 0.42);
    mkBox(`${namePrefix}_lt_plate`, 0.048, 0.028, 0.062, lx, 0.04, 0, latchMat);
    mkBox(`${namePrefix}_lt_pin`, 0.072, 0.012, 0.074, lx + dirSign * 0.016, 0.04, 0, latchMat);
    // Tiny knob
    mkBox(`${namePrefix}_lt_knob`, 0.014, 0.026, 0.082, lx - dirSign * 0.01, 0.045, 0, latchMat);
  }

  // Authentic outer barrel hinges on outer jamb stile
  if (hasHinges) {
    const hx = dirSign * 0.008;
    [-leafH * 0.34, leafH * 0.34].forEach((hy, hi) => {
      const hinge = MeshBuilder.CreateCylinder(
        `${namePrefix}_hg_${hi}`,
        { height: 0.056, diameter: 0.02, tessellation: 8 },
        scene
      );
      hinge.parent = parent;
      hinge.position.set(hx, hy, depth * 0.52);
      hinge.material = latchMat;
      hinge.isPickable = false;
      disposables.push(hinge);
    });
  }
}

export class VenezianaWindowManager {
  private scene: Scene;
  private windows = new Map<string, ActiveVeneziana>();
  private frameMat: StandardMaterial;
  private trimMat: StandardMaterial;
  private louverMat: StandardMaterial;
  private louverDarkMat: StandardMaterial;
  private latchMat: StandardMaterial;
  private glassAmberMat: StandardMaterial;
  private glassBronzeMat: StandardMaterial;
  private amberTex: DynamicTexture;
  private bronzeTex: DynamicTexture;

  constructor(scene: Scene) {
    this.scene = scene;

    // Cool painted gray steel matching user's photo exactly!
    this.frameMat = new StandardMaterial('ven_frame_mat', scene);
    this.frameMat.diffuseColor = Color3.FromHexString('#8b939c');
    this.frameMat.specularColor = new Color3(0.32, 0.34, 0.36);
    this.frameMat.specularPower = 38;

    this.trimMat = new StandardMaterial('ven_trim_mat', scene);
    this.trimMat.diffuseColor = Color3.FromHexString('#a3aab2');
    this.trimMat.specularColor = new Color3(0.24, 0.25, 0.26);

    this.louverMat = new StandardMaterial('ven_louver_mat', scene);
    this.louverMat.diffuseColor = Color3.FromHexString('#9aa2aa');
    this.louverMat.specularColor = new Color3(0.25, 0.26, 0.28);

    this.louverDarkMat = new StandardMaterial('ven_louver_dark_mat', scene);
    this.louverDarkMat.diffuseColor = Color3.FromHexString('#7d858e');
    this.louverDarkMat.specularColor = new Color3(0.18, 0.2, 0.22);

    this.latchMat = new StandardMaterial('ven_latch_mat', scene);
    this.latchMat.diffuseColor = Color3.FromHexString('#cfd6de');
    this.latchMat.specularColor = new Color3(0.65, 0.68, 0.72);
    this.latchMat.specularPower = 64;

    this.amberTex = createStippledGlassTexture(scene, 'ven_glass_amber_tex', true);
    this.glassAmberMat = new StandardMaterial('ven_glass_amber_mat', scene);
    this.glassAmberMat.diffuseTexture = this.amberTex;
    this.glassAmberMat.emissiveColor = new Color3(0.22, 0.14, 0.03);
    this.glassAmberMat.specularColor = new Color3(0.65, 0.55, 0.4);
    this.glassAmberMat.alpha = 0.68;

    this.bronzeTex = createStippledGlassTexture(scene, 'ven_glass_bronze_tex', false);
    this.glassBronzeMat = new StandardMaterial('ven_glass_bronze_mat', scene);
    this.glassBronzeMat.diffuseTexture = this.bronzeTex;
    this.glassBronzeMat.emissiveColor = new Color3(0.06, 0.04, 0.03);
    this.glassBronzeMat.specularColor = new Color3(0.55, 0.52, 0.48);
    this.glassBronzeMat.alpha = 0.66;
  }

  public sync(states: VenezianaWindowState[]): void {
    const seen = new Set<string>();
    for (const st of states) {
      seen.add(st.key);
      const sig = `${st.rot}:${st.alignment}:${st.isFullWall ? 1 : 0}`;
      const existing = this.windows.get(st.key);
      if (existing && existing.sig === sig) {
        existing.leftTarget = st.leftOpen ? 1 : 0;
        existing.rightTarget = st.rightOpen ? 1 : 0;
        continue;
      }
      if (existing) {
        this.disposeWindow(existing);
        this.windows.delete(st.key);
      }
      const created = this.buildWindow(st, sig);
      this.windows.set(st.key, created);
    }

    for (const [key, win] of this.windows) {
      if (!seen.has(key)) {
        this.disposeWindow(win);
        this.windows.delete(key);
      }
    }
  }

  private buildWindow(st: VenezianaWindowState, sig: string): ActiveVeneziana {
    const disposables: Array<{ dispose: () => void }> = [];
    const root = new TransformNode(`ven_win_${st.key}`, this.scene);

    const yaw =
      st.rot === 0 ? 0 : st.rot === 1 ? Math.PI * 0.5 : st.rot === 2 ? Math.PI : -Math.PI * 0.5;
    // Align Z inside block [0..1] to match shapes.ts getDoorBoundsForAlignment EXACTLY so walls join flush!
    const localZ =
      st.isFullWall
        ? 0.0
        : st.alignment === 'front'
        ? -0.38
        : st.alignment === 'back'
        ? 0.38
        : 0.0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    root.position.set(
      st.x + 0.5 + localZ * sin,
      st.y + 0.5,
      st.z + 0.5 + localZ * cos
    );
    root.rotation.set(0, yaw, 0);

    // Standardized 2.00m window centered inside the 3-block span:
    // 0.50m (left block inner half) + 1.00m (middle block) + 0.50m (right block inner half)
    // Outer 0.50m of left & right blocks are filled by masonry bonecas in world.ts.
    // Slightly wider (2.04m × 1.02m) so casing overlaps 2cm into both bonecas with ZERO seam!
    const totalW = 2.04;
    const totalH = 1.02;
    const sleeveD = st.isFullWall ? 1.02 : st.alignment === 'center' ? 0.28 : 0.26;
    const frameThick = 0.046;

    const mkBox = (n: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial) => {
      const m = MeshBuilder.CreateBox(n, { width: w, height: h, depth: d }, this.scene);
      m.parent = root;
      m.position.set(x, y, z);
      m.material = mat;
      m.isPickable = false;
      disposables.push(m);
      return m;
    };

    // Outer perimeter steel casing wrapping wall/boneca thickness cleanly (ZERO crack!)
    mkBox(`ven_top_${st.key}`, totalW, frameThick, sleeveD, 0, totalH * 0.5 - frameThick * 0.5, 0, this.trimMat);
    mkBox(`ven_bot_${st.key}`, totalW, frameThick, sleeveD, 0, -totalH * 0.5 + frameThick * 0.5, 0, this.trimMat);
    mkBox(`ven_lft_${st.key}`, frameThick, totalH, sleeveD, -totalW * 0.5 + frameThick * 0.5, 0, 0, this.trimMat);
    mkBox(`ven_rgt_${st.key}`, frameThick, totalH, sleeveD, totalW * 0.5 - frameThick * 0.5, 0, 0, this.trimMat);

    // Horizontal transom divider bar (separating upper fixed amber/bronze glass from lower 3 louvered leaves!)
    const transomY = 0.255;
    mkBox(`ven_transom_${st.key}`, totalW - frameThick * 2, 0.034, Math.min(0.14, sleeveD), 0, transomY, 0, this.frameMat);

    // Two vertical mullions dividing the standardized 2.00m window into 3 equal bays (left, fixed middle, right!)
    const bayW = (totalW - frameThick * 2) / 3; // ~0.643m
    [-bayW * 0.5, bayW * 0.5].forEach((mx, i) => {
      mkBox(`ven_mull_${st.key}_${i}`, 0.028, totalH - frameThick * 2, Math.min(0.11, sleeveD), mx, 0, 0, this.frameMat);
    });

    // Upper Fixed Transom Glass Panes (3 panes matching photo: warm golden amber left + bronze center/right!)
    const glassH = totalH * 0.5 - frameThick - transomY - 0.014;
    const glassY = transomY + 0.017 + glassH * 0.5;
    [-bayW, 0, bayW].forEach((gx, idx) => {
      const pane = mkBox(
        `ven_glass_${st.key}_${idx}`,
        bayW - 0.024,
        glassH,
        0.018,
        gx,
        glassY,
        0,
        idx === 0 ? this.glassAmberMat : this.glassBronzeMat
      );
      pane.isPickable = false;
    });

    // Lower 3 Louvered Shutter Leaves
    const leafH = transomY - 0.017 - (-totalH * 0.5 + frameThick);
    const leafCenterY = -totalH * 0.5 + frameThick + leafH * 0.5;
    const leafW = bayW - 0.024;

    // 1. LEFT LEAF (OPENS outward, hinged on far-left outer jamb!)
    const leftPivot = new TransformNode(`ven_lp_${st.key}`, this.scene);
    leftPivot.parent = root;
    leftPivot.position.set(-bayW * 1.5 + 0.012, leafCenterY, 0);
    buildLouverLeaf(
      `ven_lf_${st.key}`,
      this.scene,
      leftPivot,
      1,
      leafW,
      leafH,
      this.frameMat,
      this.louverMat,
      this.louverDarkMat,
      this.latchMat,
      true,
      true,
      disposables
    );

    // 2. MIDDLE LEAF (FIXED! Never opens!)
    const midGroup = new TransformNode(`ven_mp_${st.key}`, this.scene);
    midGroup.parent = root;
    midGroup.position.set(-leafW * 0.5, leafCenterY, 0);
    buildLouverLeaf(
      `ven_mf_${st.key}`,
      this.scene,
      midGroup,
      1,
      leafW,
      leafH,
      this.frameMat,
      this.louverMat,
      this.louverDarkMat,
      this.latchMat,
      false,
      false,
      disposables
    );

    // 3. RIGHT LEAF (OPENS outward, hinged on far-right outer jamb!)
    const rightPivot = new TransformNode(`ven_rp_${st.key}`, this.scene);
    rightPivot.parent = root;
    rightPivot.position.set(bayW * 1.5 - 0.012, leafCenterY, 0);
    buildLouverLeaf(
      `ven_rf_${st.key}`,
      this.scene,
      rightPivot,
      -1,
      leafW,
      leafH,
      this.frameMat,
      this.louverMat,
      this.louverDarkMat,
      this.latchMat,
      true,
      true,
      disposables
    );

    const leftAngle = st.leftOpen ? 1 : 0;
    const rightAngle = st.rightOpen ? 1 : 0;
    leftPivot.rotation.y = leftAngle * (Math.PI * 0.52);
    rightPivot.rotation.y = -rightAngle * (Math.PI * 0.52);

    return {
      sig,
      root,
      leftPivot,
      rightPivot,
      leftTarget: leftAngle,
      rightTarget: rightAngle,
      leftAngle,
      rightAngle,
      disposables,
    };
  }

  public update(dt: number): void {
    const k = Math.min(1, dt * 8.5);
    const maxAngle = Math.PI * 0.52;
    for (const win of this.windows.values()) {
      if (Math.abs(win.leftTarget - win.leftAngle) > 0.002) {
        win.leftAngle += (win.leftTarget - win.leftAngle) * k;
        win.leftPivot.rotation.y = win.leftAngle * maxAngle;
      }
      if (Math.abs(win.rightTarget - win.rightAngle) > 0.002) {
        win.rightAngle += (win.rightTarget - win.rightAngle) * k;
        win.rightPivot.rotation.y = -win.rightAngle * maxAngle;
      }
    }
  }

  private disposeWindow(win: ActiveVeneziana): void {
    for (const d of win.disposables) d.dispose();
    win.leftPivot.dispose();
    win.rightPivot.dispose();
    win.root.dispose();
  }

  public dispose(): void {
    for (const win of this.windows.values()) this.disposeWindow(win);
    this.windows.clear();
    this.amberTex.dispose();
    this.bronzeTex.dispose();
    this.glassAmberMat.dispose();
    this.glassBronzeMat.dispose();
    this.frameMat.dispose();
    this.trimMat.dispose();
    this.louverMat.dispose();
    this.louverDarkMat.dispose();
    this.latchMat.dispose();
  }
}

/** Crisp 2D catalog preview thumbnail of the 2m gray louvered window framed by 0.5m bonecas in a 3-block span */
export function renderVenezianaBlockPreviewDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  // Clean open sky/background on outer halves where player places wall or boneca
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 96, 96);

  // Subtle dashed guide lines showing the 3-block span around the 2m window
  ctx.save();
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1;
  ctx.strokeRect(2.5, 24.5, 13.5, 47);
  ctx.strokeRect(80, 24.5, 13.5, 47);
  ctx.restore();

  // Outer gray steel frame (2 blocks wide centered in the 3-block span)
  ctx.fillStyle = '#7c848d';
  ctx.fillRect(16, 24, 64, 48);

  // 3 Upper stippled amber/bronze transom glass panes
  ctx.fillStyle = '#b4741a';
  ctx.fillRect(19, 27, 18, 10);
  ctx.fillStyle = '#3d2c20';
  ctx.fillRect(39, 27, 18, 10);
  ctx.fillRect(59, 27, 18, 10);

  // 3 Lower gray louvered shutter leaves
  [19, 39, 59].forEach((lx, idx) => {
    ctx.fillStyle = '#9aa2aa';
    ctx.fillRect(lx, 39, 18, 30);
    // Horizontal louver slats
    ctx.fillStyle = '#626a73';
    for (let y = 43; y < 67; y += 3) {
      ctx.fillRect(lx + 2.5, y, 13, 1.5);
    }
    // Silver bolt latches on left & right leaves
    if (idx === 0) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(lx + 14.5, 52, 3.5, 3);
    } else if (idx === 2) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(lx, 52, 3.5, 3);
    }
  });

  // Badge "2M"
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(4, 4, 30, 13);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.fillText('2M', 10, 13);

  return c.toDataURL('image/png');
}
