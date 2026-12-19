import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  Vector3,
  VertexData,
} from '@babylonjs/core';

import win10WallpaperUrl from '../assets/images/win10_cyan_wallpaper_1797645767890.jpg';

export const PC_SETUP_ID = 'pc_gamer_setup';
export const PC_SCREEN_LOCAL = {
  x: 0.02,
  y: 0.74 + 0.34,
  z: -0.119,
  w: 0.67,
  h: 0.39,
};

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

class BoxBuilder {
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
      v: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]];
      shade: number;
    }[] = [
      { n: [0, 0, 1], v: [[cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]], shade: 1.0 },
      { n: [0, 0, -1], v: [[cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz]], shade: 0.78 },
      { n: [1, 0, 0], v: [[cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz]], shade: 0.9 },
      { n: [-1, 0, 0], v: [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz]], shade: 0.86 },
      { n: [0, 1, 0], v: [[cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz]], shade: 1.05 },
      { n: [0, -1, 0], v: [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]], shade: 0.72 },
    ];

    for (const f of faces) {
      const base = this.positions.length / 3;
      const cr = Math.min(1, r * f.shade);
      const cg = Math.min(1, g * f.shade);
      const cb = Math.min(1, b * f.shade);
      for (const vert of f.v) {
        this.positions.push(vert[0], vert[1], vert[2]);
        this.normals.push(f.n[0], f.n[1], f.n[2]);
        this.colors.push(cr, cg, cb, 1);
      }
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  public build(name: string, scene: Scene, material: StandardMaterial): Mesh {
    const mesh = new Mesh(name, scene);
    const vd = new VertexData();
    vd.positions = this.positions;
    vd.normals = this.normals;
    vd.colors = this.colors;
    vd.indices = this.indices;
    vd.applyToMesh(mesh, false);
    mesh.material = material;
    mesh.refreshBoundingInfo();
    return mesh;
  }
}

export interface PcInteractiveHandle {
  poweredOn: boolean;
  rgbPhase: number;
  rgbLeftMat: StandardMaterial;
  rgbRightMat: StandardMaterial;
  towerLedMat: StandardMaterial;
  screenMat: StandardMaterial;
  screenOffTex: DynamicTexture;
  screenOnTex: DynamicTexture;
  glowLight: PointLight;
  dispose: () => void;
}

// Exact layout (viewer standing in front looking from +Z toward -Z):
// Total width: EXACTLY 2.00m (2 full voxel blocks, x in [-1.00, +1.00])
// Desk height: 0.74m (smoked dark tempered glass top supported by centered pedestal!)
// Left (+X):  HP-style black/silver PC tower + PS2 controller resting on top
// Center:     Widescreen monitor + glowing RGB speaker pair below + full keyboard + gamepad
// Right (-X): Mousepad + mouse, white box pedestal + GeForce GT 710 GPU retail box + mini accessory

const BLACK = '#14171c';
const CHARCOAL = '#242933';
const SILVER = '#c6cdd6';
const DRAPE_DARK = '#1e1b20';
const DRAPE_FOLD = '#302b33';
const DESK_Y = 0.74;

function buildGt710BoxTexture(scene: Scene, name: string): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 256, height: 160 }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  // Sleek dark + silver/blue/green GPU box matching the photo
  const bg = ctx.createLinearGradient(0, 0, 256, 160);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.55, '#1e293b');
  bg.addColorStop(1, '#334155');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 160);

  // Subtle green NVIDIA accent stripe
  ctx.fillStyle = '#76b900';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 148, 256, 12);

  // Graphic GPU fan emblem on right side
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(192, 82, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(192, 82, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(192, 82);
    ctx.lineTo(192 + Math.cos(a) * 32, 82 + Math.sin(a) * 32);
    ctx.stroke();
  }
  ctx.fillStyle = '#76b900';
  ctx.beginPath();
  ctx.arc(192, 82, 10, 0, Math.PI * 2);
  ctx.fill();

  // Crisp GT 710 label
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('GEFORCE', 16, 52);
  ctx.fillStyle = '#76b900';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('GT 710', 14, 96);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('2GB DDR3 · PCIE', 16, 122);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px sans-serif';
  ctx.fillText('HDMI · DVI · VGA', 16, 138);

  tex.update();
  return tex;
}

function drawWin10FallbackAndChrome(ctx: CanvasRenderingContext2D, w: number, h: number, drawBg: boolean): void {
  if (drawBg) {
    const grad = ctx.createRadialGradient(w * 0.42, h * 0.68, w * 0.04, w * 0.5, h * 0.5, w * 0.75);
    grad.addColorStop(0, '#5ef2ff');
    grad.addColorStop(0.45, '#00b8f4');
    grad.addColorStop(1, '#0078d4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Classic tilted 4-pane Windows 10 perspective window on the right
    ctx.save();
    ctx.fillStyle = 'rgba(210, 252, 255, 0.45)';
    ctx.beginPath();
    ctx.moveTo(w * 0.62, h * 0.37);
    ctx.lineTo(w * 0.7, h * 0.35);
    ctx.lineTo(w * 0.7, h * 0.49);
    ctx.lineTo(w * 0.62, h * 0.49);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.71, h * 0.348);
    ctx.lineTo(w * 0.81, h * 0.325);
    ctx.lineTo(w * 0.81, h * 0.49);
    ctx.lineTo(w * 0.71, h * 0.49);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.62, h * 0.505);
    ctx.lineTo(w * 0.7, h * 0.505);
    ctx.lineTo(w * 0.7, h * 0.635);
    ctx.lineTo(w * 0.62, h * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.71, h * 0.505);
    ctx.lineTo(w * 0.81, h * 0.505);
    ctx.lineTo(w * 0.81, h * 0.66);
    ctx.lineTo(w * 0.71, h * 0.64);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Left desktop icon cluster (mirrors user photo!)
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 4; c++) {
      if (r === 4 && c > 2) continue;
      ctx.fillStyle = c === 0 && r === 0 ? '#facc15' : c === 2 && r === 1 ? '#38bdf8' : 'rgba(241,245,249,0.9)';
      ctx.fillRect(18 + c * 28, 16 + r * 36, 16, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(16 + c * 28, 35 + r * 36, 20, 3);
    }
  }

  // Right desktop icon cluster (mirrors user photo!)
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 3; c++) {
      if (r === 4 && c < 2) continue;
      ctx.fillStyle = r === 1 && c === 0 ? '#e11d48' : r === 0 && c === 1 ? '#f59e0b' : 'rgba(241,245,249,0.9)';
      ctx.fillRect(w - 98 + c * 30, 16 + r * 36, 16, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(w - 100 + c * 30, 35 + r * 36, 20, 3);
    }
  }

  // Authentic Windows 10 dark taskbar
  const tbH = 26;
  ctx.fillStyle = 'rgba(12, 16, 24, 0.94)';
  ctx.fillRect(0, h - tbH, w, tbH);
  // Start button
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(10, h - tbH + 8, 5, 5);
  ctx.fillRect(16, h - tbH + 8, 5, 5);
  ctx.fillRect(10, h - tbH + 14, 5, 5);
  ctx.fillRect(16, h - tbH + 14, 5, 5);
  // Search box ("Digite aqui para pesquisar")
  ctx.fillStyle = 'rgba(241,245,249,0.92)';
  ctx.fillRect(32, h - tbH + 4, 128, tbH - 8);
  ctx.fillStyle = '#334155';
  ctx.font = '9px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Digite aqui para pesquisar', 40, h - 10);
  // Clock & date on right
  ctx.fillStyle = '#f8fafc';
  ctx.font = '8px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('23:09', w - 12, h - 14);
  ctx.fillText('18/12/2026', w - 12, h - 5);
}

function buildMonitorWallpaperTexture(scene: Scene, name: string, on: boolean): DynamicTexture {
  const w = 640;
  const h = 360;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  if (!on) {
    ctx.fillStyle = '#06080c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.56, 0);
    ctx.lineTo(w * 0.14, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    tex.update();
    return tex;
  }

  // Paint instant crisp cyan Windows 10 desktop so zero blank frame
  drawWin10FallbackAndChrome(ctx, w, h, true);
  tex.update();

  // Upgrade with real high-res generated Windows 10 cyan wallpaper once decoded
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      ctx.drawImage(img, 0, 0, w, h);
      drawWin10FallbackAndChrome(ctx, w, h, false);
      tex.update();
    } catch {
      // texture may be disposed before image finishes loading
    }
  };
  img.src = win10WallpaperUrl;

  return tex;
}

function addDeskAndHardware(b: BoxBuilder): void {
  // === 1. CENTERED SUPPORT PEDESTAL (sits right in the MIDDLE of the 2 blocks!) ===
  // Width ~0.92m centered at x=0, draped dark satin fabric look matching photo!
  b.addBox(0, 0.35, -0.02, 0.88, 0.7, 0.48, DRAPE_DARK);
  // Subtle fabric fold accents down the front
  b.addBox(0.28, 0.34, 0.225, 0.14, 0.66, 0.04, DRAPE_FOLD);
  b.addBox(0.0, 0.34, 0.225, 0.18, 0.66, 0.04, DRAPE_DARK);
  b.addBox(-0.28, 0.34, 0.225, 0.15, 0.66, 0.04, DRAPE_FOLD);
  // Top chrome support rails bridging left & right overhang of glass desk
  b.addBox(0, DESK_Y - 0.03, 0.0, 1.56, 0.03, 0.36, CHARCOAL);
  b.addBox(0.55, DESK_Y - 0.03, 0.16, 0.06, 0.04, 0.06, SILVER);
  b.addBox(-0.55, DESK_Y - 0.03, 0.16, 0.06, 0.04, 0.06, SILVER);
  b.addBox(0.55, DESK_Y - 0.03, -0.16, 0.06, 0.04, 0.06, SILVER);
  b.addBox(-0.55, DESK_Y - 0.03, -0.16, 0.06, 0.04, 0.06, SILVER);

  // Subtle side steel diagonal braces supporting the 2-block glass wings
  b.addBox(0.68, 0.66, -0.06, 0.48, 0.04, 0.04, CHARCOAL);
  b.addBox(-0.68, 0.66, -0.06, 0.48, 0.04, 0.04, CHARCOAL);

  // === 2. LEFT (+X): HP-STYLE BLACK & SILVER PC TOWER (gabinete) ===
  const tx = 0.72;
  const tz = -0.02;
  b.addBox(tx, DESK_Y + 0.22, tz, 0.26, 0.44, 0.44, BLACK);
  // Silver vertical front frame trim matching the photo!
  b.addBox(tx, DESK_Y + 0.43, tz + 0.22, 0.26, 0.02, 0.02, SILVER);
  b.addBox(tx, DESK_Y + 0.02, tz + 0.22, 0.26, 0.04, 0.02, SILVER);
  b.addBox(tx + 0.125, DESK_Y + 0.22, tz + 0.22, 0.014, 0.44, 0.02, SILVER);
  b.addBox(tx - 0.125, DESK_Y + 0.22, tz + 0.22, 0.014, 0.44, 0.02, SILVER);
  // DVD Drive bay & recessed USB door
  b.addBox(tx, DESK_Y + 0.34, tz + 0.224, 0.19, 0.045, 0.012, CHARCOAL);
  b.addBox(tx, DESK_Y + 0.28, tz + 0.224, 0.19, 0.032, 0.012, '#0d1014');
  // Small HP silver badge emblem
  b.addBox(tx, DESK_Y + 0.11, tz + 0.225, 0.045, 0.045, 0.008, SILVER);
  // Front air vents
  for (let i = 0; i < 4; i++) {
    b.addBox(tx, DESK_Y + 0.055 + i * 0.012, tz + 0.224, 0.17, 0.005, 0.008, '#2f3540');
  }

  // === 2b. BLACK PS2 CONTROLLER resting on TOP of PC Tower! ===
  const px = tx;
  const py = DESK_Y + 0.46;
  const pz = tz + 0.04;
  // Center bridge + grips
  b.addBox(px, py, pz, 0.16, 0.028, 0.075, BLACK);
  b.addBox(px + 0.075, py - 0.006, pz + 0.042, 0.042, 0.03, 0.078, CHARCOAL);
  b.addBox(px - 0.075, py - 0.006, pz + 0.042, 0.042, 0.03, 0.078, CHARCOAL);
  // Dual analog sticks
  b.addBox(px + 0.028, py + 0.02, pz + 0.02, 0.022, 0.018, 0.022, '#3a404c');
  b.addBox(px - 0.028, py + 0.02, pz + 0.02, 0.022, 0.018, 0.022, '#3a404c');
  // D-pad & action buttons
  b.addBox(px + 0.055, py + 0.017, pz - 0.01, 0.032, 0.01, 0.012, '#475569');
  b.addBox(px + 0.055, py + 0.017, pz - 0.01, 0.012, 0.01, 0.032, '#475569');
  b.addBox(px - 0.055, py + 0.017, pz - 0.01, 0.03, 0.01, 0.03, '#475569');

  // === 3. CENTER: WIDESCREEN MONITOR ===
  const mx = 0.02;
  const mz = -0.14;
  // Monitor base & neck stand
  b.addBox(mx, DESK_Y + 0.012, mz, 0.28, 0.024, 0.18, BLACK);
  b.addBox(mx, DESK_Y + 0.1, mz - 0.04, 0.07, 0.17, 0.04, CHARCOAL);
  // Outer black bezel frame (screen attaches right in front!)
  b.addBox(mx, DESK_Y + 0.34, mz, 0.72, 0.44, 0.038, BLACK);
  // Slight rear housing bulge
  b.addBox(mx, DESK_Y + 0.33, mz - 0.026, 0.56, 0.32, 0.032, CHARCOAL);

  // === 4. PAIR OF MATTE-BLACK RGB SPEAKERS under the monitor (glow rings added interactively!) ===
  b.addBox(mx + 0.095, DESK_Y + 0.058, mz + 0.08, 0.105, 0.105, 0.085, BLACK);
  b.addBox(mx - 0.095, DESK_Y + 0.058, mz + 0.08, 0.105, 0.105, 0.085, BLACK);

  // === 5. FULL-SIZE BLACK KEYBOARD ===
  b.addBox(mx + 0.02, DESK_Y + 0.016, 0.16, 0.62, 0.022, 0.18, BLACK);
  // Sculpted keycap block ridges
  b.addBox(mx + 0.08, DESK_Y + 0.029, 0.16, 0.41, 0.012, 0.125, '#2b303a');
  b.addBox(mx - 0.19, DESK_Y + 0.029, 0.16, 0.095, 0.012, 0.125, '#2b303a');
  b.addBox(mx + 0.06, DESK_Y + 0.032, 0.21, 0.16, 0.01, 0.022, '#3a414f'); // spacebar

  // === 6. EXTRA GAMEPAD & COILED WHITE CABLE beside the monitor/tower ===
  b.addBox(0.45, DESK_Y + 0.014, 0.04, 0.12, 0.014, 0.035, '#e2e8f0'); // white USB cable loop
  b.addBox(0.42, DESK_Y + 0.014, 0.08, 0.09, 0.014, 0.025, '#cbd5e1');
  b.addBox(0.28, DESK_Y + 0.02, 0.01, 0.13, 0.028, 0.075, BLACK); // extra gamepad resting left of speakers
  b.addBox(0.32, DESK_Y + 0.02, 0.04, 0.035, 0.026, 0.055, CHARCOAL);
  b.addBox(0.24, DESK_Y + 0.02, 0.04, 0.035, 0.026, 0.055, CHARCOAL);

  // === 7. RIGHT (-X): MOUSEPAD & BLACK WIRED MOUSE ===
  b.addBox(-0.66, DESK_Y + 0.004, 0.14, 0.36, 0.008, 0.26, '#cbd0d6'); // light gray mousepad
  // Black ergonomic mouse
  b.addBox(-0.66, DESK_Y + 0.024, 0.15, 0.072, 0.034, 0.115, BLACK);
  b.addBox(-0.66, DESK_Y + 0.038, 0.19, 0.014, 0.012, 0.022, '#475569'); // scroll wheel
  // Tiny mouse cable running back
  b.addBox(-0.66, DESK_Y + 0.01, 0.02, 0.01, 0.01, 0.18, BLACK);

  // === 8. RIGHT BACK (-X): SMALL WHITE BOX PEDESTAL (under GT 710 GPU box!) ===
  b.addBox(-0.68, DESK_Y + 0.08, -0.14, 0.28, 0.16, 0.2, '#e8e4de');
  // Mini black accessory/clip sitting on top-left of the GT 710 box (matching photo!)
  b.addBox(-0.62, DESK_Y + 0.355, -0.13, 0.09, 0.07, 0.06, BLACK);
  b.addBox(-0.62, DESK_Y + 0.355, -0.095, 0.055, 0.032, 0.01, '#e2e8f0'); // tiny white sticker
}

/** Full static template mesh used for translucent ghost placement preview & bounding box */
export function buildPcSetupTemplateMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  addDeskAndHardware(b);
  // Smoked dark glass tabletop silhouette (2.00m wide × 0.56m deep!)
  b.addBox(0, DESK_Y, 0, 2.0, 0.022, 0.56, '#151c24');
  // GT 710 box silhouette
  b.addBox(-0.68, DESK_Y + 0.24, -0.14, 0.29, 0.16, 0.11, '#334155');
  return b.build('tpl_pc_gamer_setup', scene, material);
}

/** Static carcass mesh for live spawned PC instances */
export function buildPcSetupCarcassMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  addDeskAndHardware(b);
  return b.build('tpl_pc_gamer_carcass', scene, material);
}

/** Attaches dark smoked glass desktop, GT 710 box texture, monitor screen, tower LED & animated RGB speaker rings! */
export function attachPcInteractiveParts(
  parent: Mesh,
  scene: Scene,
  uid: string,
  furnitureId: string
): PcInteractiveHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  // Dark Smoked Tempered Glass Tabletop (2.00m × 0.56m!)
  const glassMat = new StandardMaterial(`pc_glass_mat_${uid}`, scene);
  glassMat.diffuseColor = new Color3(0.05, 0.07, 0.1);
  glassMat.emissiveColor = new Color3(0.02, 0.03, 0.04);
  glassMat.specularColor = new Color3(0.55, 0.62, 0.72);
  glassMat.alpha = 0.82;
  disposables.push(glassMat);

  const glassTop = MeshBuilder.CreateBox(`pc_glass_top_${uid}`, { width: 2.0, height: 0.022, depth: 0.56 }, scene);
  glassTop.parent = parent;
  glassTop.position.set(0, DESK_Y, 0);
  glassTop.material = glassMat;
  glassTop.isPickable = true;
  glassTop.metadata = { furnitureUid: uid, furnitureId };
  disposables.push(glassTop);

  // GeForce GT 710 Retail Box with crisp custom artwork!
  const gtTex = buildGt710BoxTexture(scene, `pc_gt710_tex_${uid}`);
  const gtMat = new StandardMaterial(`pc_gt710_mat_${uid}`, scene);
  gtMat.diffuseTexture = gtTex;
  gtMat.emissiveColor = new Color3(0.18, 0.2, 0.22);
  gtMat.specularColor = new Color3(0.25, 0.25, 0.25);
  disposables.push(gtTex, gtMat);

  const gtBox = MeshBuilder.CreateBox(`pc_gt710_box_${uid}`, { width: 0.29, height: 0.16, depth: 0.11 }, scene);
  gtBox.parent = parent;
  gtBox.position.set(-0.68, DESK_Y + 0.24, -0.14);
  gtBox.material = gtMat;
  gtBox.isPickable = true;
  gtBox.metadata = { furnitureUid: uid, furnitureId };
  disposables.push(gtBox);

  // Widescreen Monitor Panel (toggles between dark off & bright green Windows wallpaper!)
  const screenOffTex = buildMonitorWallpaperTexture(scene, `pc_scr_off_${uid}`, false);
  const screenOnTex = buildMonitorWallpaperTexture(scene, `pc_scr_on_${uid}`, true);
  const screenMat = new StandardMaterial(`pc_scr_mat_${uid}`, scene);
  screenMat.diffuseTexture = screenOffTex;
  screenMat.emissiveColor = new Color3(0.05, 0.05, 0.05);
  screenMat.specularColor = new Color3(0.15, 0.15, 0.15);
  disposables.push(screenMat);

  const screenPlane = MeshBuilder.CreatePlane(`pc_screen_${uid}`, { width: PC_SCREEN_LOCAL.w, height: PC_SCREEN_LOCAL.h }, scene);
  screenPlane.parent = parent;
  screenPlane.position.set(PC_SCREEN_LOCAL.x, PC_SCREEN_LOCAL.y, PC_SCREEN_LOCAL.z);
  screenPlane.rotation.y = Math.PI; // face +Z toward player standing in front!
  screenPlane.material = screenMat;
  screenPlane.isPickable = true;
  screenPlane.metadata = { furnitureUid: uid, furnitureId };
  disposables.push(screenPlane);

  // PC Tower Power Button LED (glows crisp cyan-blue when ON!)
  const towerLedMat = new StandardMaterial(`pc_led_mat_${uid}`, scene);
  towerLedMat.diffuseColor = new Color3(0.12, 0.14, 0.18);
  towerLedMat.emissiveColor = new Color3(0.02, 0.02, 0.02);
  disposables.push(towerLedMat);

  const towerLed = MeshBuilder.CreateBox(`pc_tower_led_${uid}`, { width: 0.036, height: 0.036, depth: 0.014 }, scene);
  towerLed.parent = parent;
  towerLed.position.set(0.72, DESK_Y + 0.21, 0.205);
  towerLed.material = towerLedMat;
  towerLed.isPickable = false;
  disposables.push(towerLed);

  // Glowing RGB Speaker Rings (pulse smoothly through rainbow colors when PC is ON!)
  const rgbLeftMat = new StandardMaterial(`pc_rgb_l_${uid}`, scene);
  rgbLeftMat.diffuseColor = new Color3(0.16, 0.18, 0.22);
  rgbLeftMat.emissiveColor = Color3.Black();
  rgbLeftMat.disableLighting = true;
  const rgbRightMat = new StandardMaterial(`pc_rgb_r_${uid}`, scene);
  rgbRightMat.diffuseColor = new Color3(0.16, 0.18, 0.22);
  rgbRightMat.emissiveColor = Color3.Black();
  rgbRightMat.disableLighting = true;
  disposables.push(rgbLeftMat, rgbRightMat);

  const leftRing = MeshBuilder.CreateTorus(`pc_spkr_ring_l_${uid}`, { diameter: 0.072, thickness: 0.014, tessellation: 18 }, scene);
  leftRing.parent = parent;
  leftRing.position.set(0.115, DESK_Y + 0.058, -0.015);
  leftRing.rotation.x = Math.PI / 2;
  leftRing.material = rgbLeftMat;
  leftRing.isPickable = false;

  const rightRing = MeshBuilder.CreateTorus(`pc_spkr_ring_r_${uid}`, { diameter: 0.072, thickness: 0.014, tessellation: 18 }, scene);
  rightRing.parent = parent;
  rightRing.position.set(-0.075, DESK_Y + 0.058, -0.015);
  rightRing.rotation.x = Math.PI / 2;
  rightRing.material = rgbRightMat;
  rightRing.isPickable = false;
  disposables.push(leftRing, rightRing);

  // Subtle ambient monitor/RGB glow light (bright cyan like Windows 10!)
  const glowLight = new PointLight(`pc_glow_${uid}`, new Vector3(0.02, DESK_Y + 0.34, 0.22), scene);
  glowLight.parent = parent;
  glowLight.diffuse = new Color3(0.24, 0.82, 1.0);
  glowLight.intensity = 0;
  glowLight.range = 3.2;
  glowLight.setEnabled(false);

  return {
    poweredOn: false,
    rgbPhase: 0,
    rgbLeftMat,
    rgbRightMat,
    towerLedMat,
    screenMat,
    screenOffTex,
    screenOnTex,
    glowLight,
    dispose: () => {
      for (const d of disposables) d.dispose();
      screenOffTex.dispose();
      screenOnTex.dispose();
      glowLight.dispose();
    },
  };
}

/** Crisp 2D thumbnail preview for the Furniture Catalog card */
export function renderPcSetupPreviewDataUrl(): string {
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

  // Center pedestal drape
  ctx.fillStyle = '#1f1b24';
  ctx.fillRect(46, 62, 68, 46);
  // Smoked dark glass desk (2 blocks!)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(8, 58, 144, 6);
  ctx.fillStyle = 'rgba(148,163,184,0.35)';
  ctx.fillRect(8, 58, 144, 2);

  // Left PC tower + PS2 controller
  ctx.fillStyle = '#111827';
  ctx.fillRect(16, 22, 24, 36);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(16, 22, 24, 36);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(26, 39, 4, 4);
  // PS2 controller on top
  ctx.fillStyle = '#0b0f16';
  ctx.fillRect(20, 17, 16, 5);

  // Center widescreen monitor (authentic bright cyan Windows 10 wallpaper!)
  ctx.fillStyle = '#090d14';
  ctx.fillRect(50, 20, 56, 32);
  ctx.fillStyle = '#00c4ff';
  ctx.fillRect(53, 23, 50, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(83, 29, 10, 10);

  // Glowing RGB speaker pair under monitor (red + cyan just like photo!)
  ctx.strokeStyle = '#ff2b4a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(70, 54, 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#00e5ff';
  ctx.beginPath();
  ctx.arc(86, 54, 4, 0, Math.PI * 2);
  ctx.stroke();

  // Keyboard
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(54, 59, 46, 3);

  // Right GT 710 box & mousepad/mouse
  ctx.fillStyle = '#e8e4de';
  ctx.fillRect(114, 44, 28, 14);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(113, 30, 30, 14);
  ctx.fillStyle = '#76b900';
  ctx.fillRect(113, 30, 30, 3);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 6px sans-serif';
  ctx.fillText('GT 710', 117, 40);
  // Mousepad
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(116, 58, 28, 4);

  // Badge
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 52, 13);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.fillText('2 BLOCOS', 9, 14);

  return c.toDataURL('image/png');
}
