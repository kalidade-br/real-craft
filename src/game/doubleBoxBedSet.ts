import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  VertexData,
} from '@babylonjs/core';

export const DOUBLE_BOX_BED_ID = 'cama_box_preta_4b';
export const CAPITONE_BOX_BED_ID = 'cama_box_capitone_branca';
export const DOUBLE_BOX_BED_IDS = new Set<string>([
  DOUBLE_BOX_BED_ID,
  CAPITONE_BOX_BED_ID,
]);

// Occupies 4 full blocks (2x2) with comfortable room for two people to lie down!
export const BED_W = 2.0;
export const BED_D = 2.0;
export const BED_TOP_Y = 0.62;
export const CAPITONE_BED_TOP_Y = 0.66;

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

function tagPickable(
  mesh: Mesh,
  uid: string,
  furnitureId: string,
  partKey: string,
  partLabel: string
): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = { furnitureUid: uid, furnitureId, partKey, partLabel };
}

// =========================================================================
// TEXTURAS BÁSICAS — CAMA BOX PRETA (LIMPA, SEM LENÇOL 3D)
// =========================================================================

/** Lateral preta do box com listras brancas horizontais */
function createBlackBoxSideTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 512;
  const H = 128;
  const tex = new DynamicTexture(`bb_bside_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, W, H);

  // Textura sutil de tecido corino/suede
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);

  // Listras horizontais brancas de acabamento
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 12, W, 6);
  ctx.fillRect(0, 48, W, 9);
  ctx.fillRect(0, 100, W, 5);

  tex.update();
  return tex;
}

/** Topo completo do colchão: lençol branco + dobra + edredom azul floral + peseira */
function createBlackBedTopTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 512;
  const tex = new DynamicTexture(`bb_top_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Lençol branco na região dos travesseiros (topo / -Z)
  ctx.fillStyle = '#edf1f4';
  ctx.fillRect(0, 0, S, S);

  // Sutil textura de algodão
  ctx.fillStyle = 'rgba(130,145,160,0.04)';
  for (let y = 0; y < S; y += 4) ctx.fillRect(0, y, S, 1);

  // Faixa da dobra do lençol branco (entre y=148..194)
  const splitY = 176;

  // Edredom azul com listras diagonais brancas (parte inferior / frente)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, splitY, S, S - splitY);
  ctx.clip();

  ctx.fillStyle = '#1d4487';
  ctx.fillRect(0, splitY, S, S - splitY);

  ctx.save();
  ctx.translate(S * 0.5, S * 0.5);
  ctx.rotate(-0.42);
  ctx.fillStyle = '#e8edf2';
  for (let x = -S * 1.2; x < S * 1.2; x += 68) {
    ctx.fillRect(x, -S, 28, S * 2);
  }
  ctx.restore();

  // Flores simples no edredom
  const drawFlower = (cx: number, cy: number, r: number, col: string) => {
    ctx.fillStyle = col;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  };
  drawFlower(96, 260, 24, '#be123c');
  drawFlower(262, 290, 26, '#e11d48');
  drawFlower(418, 250, 22, '#dc2626');
  drawFlower(168, 392, 22, '#f59e0b');
  drawFlower(356, 388, 24, '#be123c');

  // Costura matelassê suave
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  for (let i = -S; i < S * 2; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, splitY);
    ctx.lineTo(i + S, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + S, splitY);
    ctx.lineTo(i, S);
    ctx.stroke();
  }

  // Peseira azul-marinho lisa na parte dos pés
  ctx.fillStyle = '#1b315e';
  ctx.fillRect(0, 418, S, 70);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 418, S, 3);
  ctx.fillRect(0, 485, S, 3);
  ctx.restore();

  // Dobra do lençol branco sobre o edredom
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, splitY - 26, S, 32);
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.fillRect(0, splitY + 6, S, 6);

  tex.update();
  return tex;
}

/** Lateral do colchão da cama box preta (branco em cima + faixa azul floral simples) */
function createBlackBedMattressSideTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 512;
  const H = 128;
  const tex = new DynamicTexture(`bb_mside_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = '#ebeff2';
  ctx.fillRect(0, 0, W, H);
  // Borda superior do edredom caindo na textura
  ctx.fillStyle = '#1d4487';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = '#e8edf2';
  for (let x = 20; x < W; x += 64) {
    ctx.fillRect(x, 0, 18, 38);
  }
  ctx.fillStyle = 'rgba(15,23,42,0.16)';
  ctx.fillRect(0, 38, W, 4);

  tex.update();
  return tex;
}

/** Fronha geométrica cinza/branco simples */
function createPatternedPillowTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`bb_pl_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = '#b4bcc2';
  ctx.fillRect(0, 0, S, S);
  const cell = 64;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = c * cell;
      const y = r * cell;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#dce1e5' : '#8d969f';
      ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = '#5c6670';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 6, y + 6, cell - 12, cell - 12);
      ctx.beginPath();
      ctx.moveTo(x + cell * 0.5, y + 14);
      ctx.lineTo(x + cell - 14, y + cell * 0.5);
      ctx.lineTo(x + cell * 0.5, y + cell - 14);
      ctx.lineTo(x + 14, y + cell * 0.5);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#8cc7d6';
  ctx.fillRect(0, S - 10, S, 10);

  tex.update();
  return tex;
}

// =========================================================================
// TEXTURAS BÁSICAS — NOVA CAMA BOX CAPITONÊ BRANCA (BASEADA NA FOTO)
// =========================================================================

/** Helper: desenha linhas onduladas suaves do matelassê branco/creme */
function drawWavyQuiltLines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rows: number,
  amp: number
): void {
  const step = h / rows;
  for (let r = 0; r <= rows; r++) {
    const baseY = r * step;
    // Sombra da costura
    ctx.strokeStyle = 'rgba(138, 126, 114, 0.32)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = baseY + Math.sin((x / w) * Math.PI * 10 + r * 0.35) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Brilho sutil logo abaixo da costura
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = baseY + 2.2 + Math.sin((x / w) * Math.PI * 10 + r * 0.35) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** Topo matelassê acolchoado branco/creme do colchão (losangos suaves) */
function createCapitoneMattressTopTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 512;
  const tex = new DynamicTexture(`cb_mtop_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = '#f2eee8';
  ctx.fillRect(0, 0, S, S);

  // Matelassê acolchoado em losangos suaves
  const cell = 64;
  for (let r = -1; r < S / cell + 2; r++) {
    for (let c = -1; c < S / cell + 2; c++) {
      const cx = c * cell + (r % 2 === 0 ? 0 : cell * 0.5);
      const cy = r * cell;
      const g = ctx.createRadialGradient(cx, cy - 4, 2, cx, cy, cell * 0.58);
      g.addColorStop(0, 'rgba(255,255,255,0.72)');
      g.addColorStop(0.7, 'rgba(232,226,217,0.18)');
      g.addColorStop(1, 'rgba(155,143,130,0.34)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy - cell * 0.5);
      ctx.lineTo(cx + cell * 0.5, cy);
      ctx.lineTo(cx, cy + cell * 0.5);
      ctx.lineTo(cx - cell * 0.5, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Costuras diagonais finas
  ctx.strokeStyle = 'rgba(148,136,124,0.34)';
  ctx.lineWidth = 1.8;
  for (let i = -S; i < S * 2; i += cell) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + S, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
  }

  // Vivo (borda) discreto ao redor do colchão
  ctx.strokeStyle = 'rgba(130,118,106,0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, S - 8, S - 8);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, S - 16, S - 16);

  tex.update();
  return tex;
}

/** Lateral do colchão com Pillow-Top, costuras onduladas e etiqueta "Cama in Box" */
function createCapitoneMattressSideTexture(
  scene: Scene,
  uid: string,
  withLabel: boolean
): DynamicTexture {
  const W = 512;
  const H = 160;
  const tex = new DynamicTexture(
    `cb_mside_${withLabel ? 'f' : 's'}_${uid}`,
    { width: W, height: H },
    scene,
    false
  );
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Fundo creme suave com leve gradiente vertical
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#f4f0ea');
  grad.addColorStop(0.5, '#eae4dc');
  grad.addColorStop(1, '#dfd7cd');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  drawWavyQuiltLines(ctx, W, H, 6, 4.8);

  // Dupla costura / vivo do pillow-top
  ctx.fillStyle = 'rgba(115, 102, 92, 0.55)';
  ctx.fillRect(0, 5, W, 3);
  ctx.fillRect(0, 54, W, 4);
  ctx.fillRect(0, H - 7, W, 4);

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(0, 8, W, 2);
  ctx.fillRect(0, 58, W, 2);

  // Etiqueta discreta no canto direito frontal (igual à foto)
  if (withLabel) {
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.beginPath();
    ctx.roundRect(W - 118, 88, 92, 28, 4);
    ctx.fill();
    ctx.fillStyle = '#c81e1e';
    ctx.beginPath();
    ctx.arc(W - 106, 102, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('Cama in Box', W - 96, 104);
    ctx.fillStyle = '#6b7280';
    ctx.font = '8px sans-serif';
    ctx.fillText('Pillow Top', W - 82, 113);
  }

  tex.update();
  return tex;
}

/** Base do box branco/creme com ondas horizontais */
function createCapitoneBaseSideTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 512;
  const H = 128;
  const tex = new DynamicTexture(`cb_bside_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#e3dcd3');
  grad.addColorStop(0.5, '#eae4dc');
  grad.addColorStop(1, '#d8d0c5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  drawWavyQuiltLines(ctx, W, H, 5, 4.5);

  // Acabamento superior/inferior do box
  ctx.fillStyle = 'rgba(110, 98, 88, 0.45)';
  ctx.fillRect(0, 0, W, 3);
  ctx.fillRect(0, H - 4, W, 4);

  tex.update();
  return tex;
}

/** Cabeceira marrom-taupe capitonê em textura plana básica */
function createCapitoneHeadboardTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 512;
  const H = 256;
  const tex = new DynamicTexture(`cb_hb_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Suede / couro marrom taupe quente (igual à foto)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#6a584a');
  bg.addColorStop(0.6, '#58483c');
  bg.addColorStop(1, '#43352c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const cols = 8;
  const rows = 4;
  const cw = W / cols;
  const rh = H / rows;

  // Almofadas em losango com brilho suave
  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const cx = c * cw + (r % 2 === 0 ? 0 : cw * 0.5);
      const cy = r * rh + rh * 0.25;
      const g = ctx.createRadialGradient(cx, cy - 6, 4, cx, cy, cw * 0.62);
      g.addColorStop(0, 'rgba(148, 126, 108, 0.55)');
      g.addColorStop(0.65, 'rgba(72, 58, 48, 0.12)');
      g.addColorStop(1, 'rgba(28, 20, 16, 0.52)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy - rh * 0.55);
      ctx.lineTo(cx + cw * 0.55, cy);
      ctx.lineTo(cx, cy + rh * 0.55);
      ctx.lineTo(cx - cw * 0.55, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Vincos diagonais do capitonê
  ctx.strokeStyle = 'rgba(28, 20, 15, 0.58)';
  ctx.lineWidth = 2.4;
  for (let i = -H; i <= W + H; i += cw) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H * 1.12, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + H * 1.12, 0);
    ctx.lineTo(i, H);
    ctx.stroke();
  }

  // Botões fundos do capitonê
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const bx = c * cw + (r % 2 === 0 ? cw * 0.5 : 0);
      const by = r * rh + rh * 0.5;
      ctx.fillStyle = 'rgba(16, 11, 8, 0.72)';
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c4b3f';
      ctx.beginPath();
      ctx.arc(bx - 1, by - 1, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Borda superior/lateral mais escura para acabamento
  ctx.strokeStyle = 'rgba(26, 19, 15, 0.5)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  tex.update();
  return tex;
}

/** Fronha lisa bege/cinza claro básica (igual à foto) */
function createPlainBeigePillowTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 128;
  const tex = new DynamicTexture(`cb_pil_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#cfc9c0');
  grad.addColorStop(0.5, '#dcd6ce');
  grad.addColorStop(1, '#c5beb4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Borda discreta de costura
  ctx.strokeStyle = 'rgba(120, 112, 102, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, S - 12, S - 12);

  tex.update();
  return tex;
}

// =========================================================================
// TEMPLATE & CARCASS MESHES
// =========================================================================

export function buildDoubleBoxBedTemplateMesh(
  scene: Scene,
  material: StandardMaterial,
  id: string = DOUBLE_BOX_BED_ID
): Mesh {
  const b = new GeomBuilder();
  if (id === CAPITONE_BOX_BED_ID) {
    // Pés de madeira marrom
    b.addBox(-0.88, 0.045, -0.88, 0.07, 0.09, 0.07, '#6b4428');
    b.addBox(0.88, 0.045, -0.88, 0.07, 0.09, 0.07, '#6b4428');
    b.addBox(-0.88, 0.045, 0.88, 0.07, 0.09, 0.07, '#6b4428');
    b.addBox(0.88, 0.045, 0.88, 0.07, 0.09, 0.07, '#6b4428');
    // Base box creme
    b.addBox(0, 0.225, 0.03, BED_W - 0.02, 0.27, BED_D - 0.08, '#e3dcd3');
    // Colchão branco pillow-top
    b.addBox(0, 0.51, 0.03, BED_W, 0.30, BED_D - 0.06, '#f2eee8');
    // Cabeceira capitonê marrom-taupe
    b.addBox(0, 0.58, -0.94, BED_W + 0.02, 1.16, 0.11, '#58483c');
    // Dois travesseiros básicos bege/cinza
    b.addBox(-0.46, 0.71, -0.62, 0.74, 0.11, 0.40, '#d6d0c7');
    b.addBox(0.46, 0.71, -0.62, 0.74, 0.11, 0.40, '#d6d0c7');
    return b.toMesh(`tpl_${id}`, scene, material);
  }

  // Cama Box Preta (simplificada!)
  b.addBox(0, 0.24, 0, BED_W, 0.32, BED_D, '#14161a');
  b.addBox(0, 0.50, 0, BED_W, 0.24, BED_D, '#ebeff1');
  b.addBox(0, 0.625, 0.32, BED_W, 0.015, 1.36, '#1d4487');
  b.addBox(0, 0.625, -0.34, BED_W, 0.016, 0.16, '#f8fafc');
  b.addBox(-0.46, 0.675, -0.66, 0.74, 0.11, 0.40, '#b4bcc2');
  b.addBox(0.46, 0.675, -0.66, 0.74, 0.11, 0.40, '#b4bcc2');
  return b.toMesh(`tpl_${id}`, scene, material);
}

export function buildDoubleBoxBedCarcassMesh(
  scene: Scene,
  material: StandardMaterial,
  id: string = DOUBLE_BOX_BED_ID
): Mesh {
  const b = new GeomBuilder();
  const col = id === CAPITONE_BOX_BED_ID ? '#e3dcd3' : '#14161a';
  b.addBox(0, 0.14, 0, BED_W - 0.3, 0.18, BED_D - 0.3, col);
  return b.toMesh(`carcass_${id}`, scene, material);
}

// =========================================================================
// BUILDERS — GEOMETRIA BÁSICA + TEXTURA LIMPA (LEVE E SEM BUGS)
// =========================================================================

function buildCapitoneBoxBed(
  parent: Mesh,
  scene: Scene,
  uid: string
): DoubleBoxBedHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const footMat = reg(new StandardMaterial(`cb_ft_${uid}`, scene));
  footMat.diffuseColor = Color3.FromHexString('#6b4428');
  footMat.specularColor = new Color3(0.18, 0.14, 0.1);

  const baseSideTex = reg(createCapitoneBaseSideTexture(scene, uid));
  const baseSideMat = reg(new StandardMaterial(`cb_bsm_${uid}`, scene));
  baseSideMat.diffuseTexture = baseSideTex;
  baseSideMat.specularColor = new Color3(0.06, 0.06, 0.06);

  const matSideTex = reg(createCapitoneMattressSideTexture(scene, uid, false));
  const matSideMat = reg(new StandardMaterial(`cb_msm_${uid}`, scene));
  matSideMat.diffuseTexture = matSideTex;
  matSideMat.specularColor = new Color3(0.06, 0.06, 0.06);

  const matFrontTex = reg(createCapitoneMattressSideTexture(scene, uid, true));
  const matFrontMat = reg(new StandardMaterial(`cb_mfm_${uid}`, scene));
  matFrontMat.diffuseTexture = matFrontTex;
  matFrontMat.specularColor = new Color3(0.06, 0.06, 0.06);

  const matTopTex = reg(createCapitoneMattressTopTexture(scene, uid));
  const matTopMat = reg(new StandardMaterial(`cb_mtm_${uid}`, scene));
  matTopMat.diffuseTexture = matTopTex;
  matTopMat.specularColor = new Color3(0.07, 0.07, 0.07);

  const headboardTex = reg(createCapitoneHeadboardTexture(scene, uid));
  const headboardFrontMat = reg(new StandardMaterial(`cb_hfm_${uid}`, scene));
  headboardFrontMat.diffuseTexture = headboardTex;
  headboardFrontMat.specularColor = new Color3(0.14, 0.11, 0.09);
  headboardFrontMat.specularPower = 22;

  const headboardEdgeMat = reg(new StandardMaterial(`cb_hem_${uid}`, scene));
  headboardEdgeMat.diffuseColor = Color3.FromHexString('#4a3c32');
  headboardEdgeMat.specularColor = new Color3(0.08, 0.07, 0.06);

  const pillowTex = reg(createPlainBeigePillowTexture(scene, uid));
  const pillowMat = reg(new StandardMaterial(`cb_plm_${uid}`, scene));
  pillowMat.diffuseTexture = pillowTex;
  pillowMat.specularColor = new Color3(0.06, 0.06, 0.06);

  // 1. Pés curtinhos de madeira marrom (y = 0 .. 0.09)
  [-0.86, 0, 0.86].forEach((fx, xi) => {
    [-0.80, 0.84].forEach((fz, zi) => {
      const foot = reg(
        MeshBuilder.CreateCylinder(
          `cb_f_${uid}_${xi}_${zi}`,
          { diameterTop: 0.068, diameterBottom: 0.052, height: 0.09, tessellation: 8 },
          scene
        )
      );
      foot.parent = parent;
      foot.position.set(fx, 0.045, fz);
      foot.material = footMat;
      foot.isPickable = false;
    });
  });

  // 2. Base box creme/branca (y = 0.09 .. 0.36)
  const boxW = BED_W - 0.02;
  const boxD = BED_D - 0.09;
  const boxBase = reg(
    MeshBuilder.CreateBox(`cb_base_${uid}`, { width: boxW, height: 0.27, depth: boxD }, scene)
  );
  boxBase.parent = parent;
  boxBase.position.set(0, 0.225, 0.03);
  boxBase.material = baseSideMat;
  tagPickable(boxBase, uid, CAPITONE_BOX_BED_ID, 'bed', 'Cama Box Capitonê (2 Lugares)');

  // 3. Colchão pillow-top básico (y = 0.36 .. 0.66)
  const matD = BED_D - 0.07;
  const mattressBody = reg(
    MeshBuilder.CreateBox(`cb_mat_${uid}`, { width: BED_W, height: 0.292, depth: matD }, scene)
  );
  mattressBody.parent = parent;
  mattressBody.position.set(0, 0.506, 0.03);
  mattressBody.material = matSideMat;
  tagPickable(mattressBody, uid, CAPITONE_BOX_BED_ID, 'bed', 'Cama Box Capitonê (2 Lugares)');

  // Face frontal (+Z) com etiqueta "Cama in Box"
  const frontLabel = reg(
    MeshBuilder.CreatePlane(`cb_mf_${uid}`, { width: BED_W, height: 0.292 }, scene)
  );
  frontLabel.parent = parent;
  frontLabel.position.set(0, 0.506, 0.03 + matD * 0.5 + 0.002);
  frontLabel.rotation.y = Math.PI;
  frontLabel.material = matFrontMat;
  tagPickable(frontLabel, uid, CAPITONE_BOX_BED_ID, 'bed', 'Cama Box Capitonê (2 Lugares)');

  // Tampo superior plano com textura matelassê em losangos
  const mattressTop = reg(
    MeshBuilder.CreateBox(`cb_mtop_${uid}`, { width: BED_W + 0.004, height: 0.014, depth: matD + 0.004 }, scene)
  );
  mattressTop.parent = parent;
  mattressTop.position.set(0, CAPITONE_BED_TOP_Y - 0.007, 0.03);
  mattressTop.material = matTopMat;
  tagPickable(mattressTop, uid, CAPITONE_BOX_BED_ID, 'bed', 'Colchão Capitonê (2 Lugares)');

  // 4. Cabeceira marrom-taupe capitonê plana básica (z = -0.945)
  const hbW = BED_W + 0.02;
  const hbH = 1.16;
  const hbD = 0.11;
  const headboard = reg(
    MeshBuilder.CreateBox(`cb_hb_${uid}`, { width: hbW, height: hbH, depth: hbD }, scene)
  );
  headboard.parent = parent;
  headboard.position.set(0, hbH * 0.5, -0.945);
  headboard.material = headboardEdgeMat;
  tagPickable(headboard, uid, CAPITONE_BOX_BED_ID, 'bed', 'Cabeceira Capitonê');

  const headboardFace = reg(
    MeshBuilder.CreatePlane(`cb_hbf_${uid}`, { width: hbW - 0.008, height: hbH - 0.008 }, scene)
  );
  headboardFace.parent = parent;
  headboardFace.position.set(0, hbH * 0.5, -0.945 + hbD * 0.5 + 0.002);
  headboardFace.rotation.y = Math.PI;
  headboardFace.material = headboardFrontMat;
  tagPickable(headboardFace, uid, CAPITONE_BOX_BED_ID, 'bed', 'Cabeceira Capitonê');

  // 5. Dois travesseiros simples (caixas básicas levemente inclinadas)
  [-0.47, 0.47].forEach((px, i) => {
    const pillow = reg(
      MeshBuilder.CreateBox(`cb_pil_${uid}_${i}`, { width: 0.74, height: 0.105, depth: 0.40 }, scene)
    );
    pillow.parent = parent;
    pillow.position.set(px, CAPITONE_BED_TOP_Y + 0.06, -0.63);
    pillow.rotation.set(0.18, 0, 0);
    pillow.material = pillowMat;
    tagPickable(pillow, uid, CAPITONE_BOX_BED_ID, 'bed', 'Cama Box Capitonê (2 Lugares)');
  });

  return {
    update: () => {},
    interact: () => ({ msg: 'Deitado na cama box capitonê (2 lugares)!', sound: 'click' }),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

function buildBlackBoxBed(
  parent: Mesh,
  scene: Scene,
  uid: string
): DoubleBoxBedHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const footMat = reg(new StandardMaterial(`bb_ft_${uid}`, scene));
  footMat.diffuseColor = new Color3(0.08, 0.08, 0.09);

  const boxTex = reg(createBlackBoxSideTexture(scene, uid));
  const boxMat = reg(new StandardMaterial(`bb_bm_${uid}`, scene));
  boxMat.diffuseTexture = boxTex;
  boxMat.specularColor = new Color3(0.1, 0.1, 0.12);

  const matSideTex = reg(createBlackBedMattressSideTexture(scene, uid));
  const matSideMat = reg(new StandardMaterial(`bb_msm_${uid}`, scene));
  matSideMat.diffuseTexture = matSideTex;
  matSideMat.specularColor = new Color3(0.06, 0.06, 0.07);

  const topTex = reg(createBlackBedTopTexture(scene, uid));
  const topMat = reg(new StandardMaterial(`bb_tm_${uid}`, scene));
  topMat.diffuseTexture = topTex;
  topMat.specularColor = new Color3(0.07, 0.07, 0.08);

  const pillowTex = reg(createPatternedPillowTexture(scene, uid));
  const pillowMat = reg(new StandardMaterial(`bb_plm_${uid}`, scene));
  pillowMat.diffuseTexture = pillowTex;
  pillowMat.specularColor = new Color3(0.06, 0.06, 0.07);

  // 1. Pés curtinhos pretos (y = 0 .. 0.08)
  [-0.86, 0, 0.86].forEach((fx, xi) => {
    [-0.86, 0.86].forEach((fz, zi) => {
      const foot = reg(
        MeshBuilder.CreateCylinder(
          `bb_f_${uid}_${xi}_${zi}`,
          { diameterTop: 0.068, diameterBottom: 0.056, height: 0.08, tessellation: 8 },
          scene
        )
      );
      foot.parent = parent;
      foot.position.set(fx, 0.04, fz);
      foot.material = footMat;
      foot.isPickable = false;
    });
  });

  // 2. Base box preta c/ listras brancas na textura (y = 0.08 .. 0.40)
  const boxBase = reg(
    MeshBuilder.CreateBox(`bb_base_${uid}`, { width: BED_W - 0.02, height: 0.32, depth: BED_D - 0.02 }, scene)
  );
  boxBase.parent = parent;
  boxBase.position.set(0, 0.24, 0);
  boxBase.material = boxMat;
  tagPickable(boxBase, uid, DOUBLE_BOX_BED_ID, 'bed', 'Cama Box Preta (2 Lugares)');

  // 3. Colchão simples retangular (y = 0.40 .. 0.62) — sem lençol 3D bugado!
  const mattress = reg(
    MeshBuilder.CreateBox(`bb_mat_${uid}`, { width: BED_W, height: 0.212, depth: BED_D }, scene)
  );
  mattress.parent = parent;
  mattress.position.set(0, 0.506, 0);
  mattress.material = matSideMat;
  tagPickable(mattress, uid, DOUBLE_BOX_BED_ID, 'bed', 'Cama Box Preta (2 Lugares)');

  // Face superior plana com textura de lençol branco (em -Z sob travesseiros) + edredom floral + peseira
  const topCap = reg(
    MeshBuilder.CreateGround(`bb_top_${uid}`, { width: BED_W, height: BED_D }, scene)
  );
  topCap.parent = parent;
  topCap.position.set(0, BED_TOP_Y + 0.002, 0);
  topCap.rotation.y = Math.PI;
  topCap.material = topMat;
  tagPickable(topCap, uid, DOUBLE_BOX_BED_ID, 'bed', 'Cama Box Preta (2 Lugares)');

  // 4. Dois travesseiros simples básicos
  [-0.47, 0.47].forEach((px, i) => {
    const pillow = reg(
      MeshBuilder.CreateBox(`bb_pil_${uid}_${i}`, { width: 0.74, height: 0.105, depth: 0.40 }, scene)
    );
    pillow.parent = parent;
    pillow.position.set(px, BED_TOP_Y + 0.056, -0.66);
    pillow.rotation.set(0.12, 0, 0);
    pillow.material = pillowMat;
    tagPickable(pillow, uid, DOUBLE_BOX_BED_ID, 'bed', 'Cama Box Preta (2 Lugares)');
  });

  return {
    update: () => {},
    interact: () => ({ msg: 'Deitado na cama box preta (2 lugares)!', sound: 'click' }),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function attachDoubleBoxBedParts(
  parent: Mesh,
  scene: Scene,
  uid: string,
  id: string = DOUBLE_BOX_BED_ID
): DoubleBoxBedHandle {
  if (id === CAPITONE_BOX_BED_ID) {
    return buildCapitoneBoxBed(parent, scene, uid);
  }
  return buildBlackBoxBed(parent, scene, uid);
}

// =========================================================================
// 2D CATALOG PREVIEWS
// =========================================================================

export function renderDoubleBoxBedPreviewDataUrl(id: string = DOUBLE_BOX_BED_ID): string {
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

  if (id === CAPITONE_BOX_BED_ID) {
    // Sombra
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(16, 100, 128, 6);

    // Cabeceira capitonê marrom-taupe
    ctx.fillStyle = '#58483c';
    ctx.beginPath();
    ctx.roundRect(16, 16, 128, 42, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(28,20,15,0.5)';
    ctx.lineWidth = 1;
    for (let x = 24; x < 144; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x + 20, 56);
      ctx.moveTo(x + 20, 16);
      ctx.lineTo(x, 56);
      ctx.stroke();
    }
    ctx.fillStyle = '#2c221b';
    for (let x = 34; x < 138; x += 20) {
      for (let y = 26; y < 50; y += 16) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dois travesseiros simples bege
    [26, 84].forEach((px) => {
      ctx.fillStyle = '#d6d0c7';
      ctx.beginPath();
      ctx.roundRect(px, 42, 50, 14, 3);
      ctx.fill();
    });

    // Pés de madeira marrom
    ctx.fillStyle = '#6b4428';
    ctx.fillRect(22, 93, 7, 9);
    ctx.fillRect(131, 93, 7, 9);

    // Base box creme ondulada
    ctx.fillStyle = '#e0d9d0';
    ctx.fillRect(18, 76, 124, 19);
    // Colchão branco pillow-top
    ctx.fillStyle = '#f2eee8';
    ctx.fillRect(16, 54, 128, 22);
    ctx.strokeStyle = 'rgba(130,118,106,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(16, 61);
    ctx.lineTo(144, 61);
    ctx.moveTo(16, 76);
    ctx.lineTo(144, 76);
    ctx.stroke();

    // Etiqueta vermelha/preta sutil
    ctx.fillStyle = '#c81e1e';
    ctx.fillRect(114, 65, 5, 5);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(120, 66, 18, 3);

    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(6, 5, 76, 13);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 8px sans-serif';
    ctx.fillText('CAPITONÊ · 2P', 10, 14);
    return c.toDataURL('image/png');
  }

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(16, 98, 128, 6);

  // Pés
  ctx.fillStyle = '#09090b';
  ctx.fillRect(24, 92, 8, 8);
  ctx.fillRect(128, 92, 8, 8);

  // Base preta com listras brancas
  ctx.fillStyle = '#14161a';
  ctx.fillRect(18, 66, 124, 28);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(18, 74, 124, 3);
  ctx.fillRect(18, 85, 124, 2.5);

  // Colchão branco + textura simples do edredom azul
  ctx.fillStyle = '#ebeff1';
  ctx.fillRect(16, 48, 128, 19);
  ctx.fillStyle = '#1d4487';
  ctx.fillRect(16, 48, 128, 9);
  ctx.fillStyle = '#e8edf2';
  for (let x = 24; x < 138; x += 22) ctx.fillRect(x, 48, 8, 9);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(16, 44, 128, 5);

  // Dois travesseiros básicos
  [28, 86].forEach((px) => {
    ctx.fillStyle = '#b4bcc2';
    ctx.fillRect(px, 34, 46, 12);
    ctx.fillStyle = '#dce1e5';
    ctx.fillRect(px + 6, 36, 12, 8);
    ctx.fillRect(px + 26, 36, 12, 8);
  });

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 72, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('4 BLOCOS · 2P', 10, 14);

  return c.toDataURL('image/png');
}
