import {
  Color3,
  DynamicTexture,
  Matrix,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';

export const SONETTO_FULL_SET_ID = 'sonetto_kitchen_set';
export const ROLLING_CART_ID = 'rolling_cart_white';
export const MICROWAVE_CABINET_ID = 'microwave_cabinet_white';
export const SONETTO_MICROWAVE_ID = 'sonetto_microwave';
export const MONDIAL_COFFEE_ID = 'mondial_coffee_maker';
export const WHITE_ORGANIZER_ID = 'white_slot_organizer';
export const RED_TUPPERWARE_ID = 'red_tupperware_stack';
export const ROSE_VASE_ID = 'rose_basket_vase';

export const CART_SCALE = 1.26;
export const CORNER_SCALE = 1.28;

export function getCornerScale(id: string): number {
  return id === ROLLING_CART_ID ? CART_SCALE : CORNER_SCALE;
}

export const MICROWAVE_CORNER_IDS = new Set<string>([
  SONETTO_FULL_SET_ID,
  ROLLING_CART_ID,
  MICROWAVE_CABINET_ID,
  SONETTO_MICROWAVE_ID,
  MONDIAL_COFFEE_ID,
  WHITE_ORGANIZER_ID,
  RED_TUPPERWARE_ID,
  ROSE_VASE_ID,
]);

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
        shade: 0.78,
      },
      {
        n: [1, 0, 0],
        v: [
          [cx + hx, cy - hy, cz + hz],
          [cx + hx, cy - hy, cz - hz],
          [cx + hx, cy + hy, cz - hz],
          [cx + hx, cy + hy, cz + hz],
        ],
        shade: 0.9,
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
        shade: 1.05,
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

function tagPickable(
  mesh: Mesh,
  uid: string,
  furnitureId: string,
  partKey?: string,
  partLabel?: string
): Mesh {
  mesh.isPickable = true;
  mesh.metadata = { furnitureUid: uid, furnitureId, partKey, partLabel };
  return mesh;
}

// =========================================================================
// Procedural High-Detail Textures
// =========================================================================

function createRedFloralMatTexture(scene: Scene, name: string): DynamicTexture {
  const w = 256;
  const h = 192;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  ctx.fillStyle = '#7e2228';
  ctx.fillRect(0, 0, w, h);

  // Woven linen grain
  ctx.fillStyle = 'rgba(255,235,215,0.06)';
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1);
  for (let x = 0; x < w; x += 6) ctx.fillRect(x, 0, 1, h);

  // Ornamental cream border
  ctx.strokeStyle = 'rgba(242,226,204,0.68)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.strokeStyle = 'rgba(242,226,204,0.32)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  // Delicate star/snowflake motifs matching the photo's runner
  const drawStar = (cx: number, cy: number, r: number, col: string) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.fillStyle = '#f7e9d2';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  };

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const ox = col % 2 === 0 ? 0 : 18;
      const px = 34 + col * 48 + (row % 2 === 0 ? 0 : 12);
      const py = 28 + row * 44;
      if (px < w - 22 && py < h - 22) {
        drawStar(px, py, (row + col) % 2 === 0 ? 9 : 6.5, '#f2dcc2');
      }
      if (row < 3 && col < 4) {
        ctx.fillStyle = 'rgba(235,205,168,0.6)';
        ctx.beginPath();
        ctx.arc(54 + col * 48 + ox * 0.3, 50 + row * 44, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  tex.update();
  return tex;
}

function createPerforatedTrayTexture(scene: Scene, name: string): DynamicTexture {
  const w = 256;
  const h = 192;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  tex.hasAlpha = true;

  ctx.fillStyle = '#f2f4f7';
  ctx.fillRect(0, 0, w, h);

  // Subtle molded center ridge shadow
  ctx.strokeStyle = 'rgba(148,163,184,0.32)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Cut out crisp rounded-capsule ventilation slots (transparent alpha!)
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  const rows = 5;
  const cols = 7;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sx = 24 + c * 31;
      const sy = 24 + r * 31;
      ctx.beginPath();
      ctx.roundRect(sx, sy, 18, 8, 4);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  tex.update();
  return tex;
}

function createWireBasketTexture(scene: Scene, name: string): DynamicTexture {
  const size = 128;
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  tex.hasAlpha = true;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#f3f5f8';
  // Thick outer wire perimeter
  ctx.fillRect(0, 0, size, 6);
  ctx.fillRect(0, size - 6, size, 6);
  ctx.fillRect(0, 0, 6, size);
  ctx.fillRect(size - 6, 0, 6, size);
  // Inner coated wire grid lattice
  const step = 18;
  for (let i = step; i < size; i += step) {
    ctx.fillRect(i - 2, 0, 4, size);
    ctx.fillRect(0, i - 2, size, 4);
  }
  // Subtle shade on crossings
  ctx.fillStyle = 'rgba(148,163,184,0.45)';
  for (let y = step; y < size; y += step) {
    for (let x = step; x < size; x += step) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  tex.update();
  return tex;
}

function createSonettoPanelTexture(scene: Scene, name: string): DynamicTexture {
  const w = 160;
  const h = 384;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  // Brushed metallic silver-gray panel
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#9a9fa6');
  grad.addColorStop(0.35, '#aeb3ba');
  grad.addColorStop(0.75, '#969ba3');
  grad.addColorStop(1, '#7e848c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal brushed metal grain
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }

  // Border inset line
  ctx.strokeStyle = 'rgba(30,36,44,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Brand logo "Sonetto" at top
  ctx.fillStyle = '#e5e9ef';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Sonetto', w / 2, 46);
  ctx.fillStyle = 'rgba(20,25,32,0.55)';
  ctx.fillRect(28, 56, w - 56, 1.5);

  // Upper buttons guide labels
  ctx.fillStyle = '#2c323b';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('ABRIR', w / 2, 114);
  ctx.fillText('LIGAR / PAUSA', w / 2, 166);

  // Power rotary dial tick ring (centered y = 228)
  const drawTickRing = (cx: number, cy: number, r: number, count: number, label: string) => {
    ctx.strokeStyle = 'rgba(25,30,36,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * 0.78 + (i / (count - 1)) * Math.PI * 1.56;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
      ctx.lineTo(cx + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5));
      ctx.stroke();
    }
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText(label, cx, cy - r - 9);
  };
  drawTickRing(w / 2, 232, 34, 7, 'POTÊNCIA');
  drawTickRing(w / 2, 326, 34, 9, 'TEMPO');

  ctx.textAlign = 'left';
  tex.update();
  return tex;
}

function createMirrorDoorTexture(scene: Scene, name: string): DynamicTexture {
  const w = 256;
  const h = 192;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  // Smoked reflective dark-silver mirror glass matching the Sonetto aesthetic
  const base = ctx.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, '#36404d');
  base.addColorStop(0.28, '#5f6c7b');
  base.addColorStop(0.5, '#27303c');
  base.addColorStop(0.76, '#4d5a6a');
  base.addColorStop(1, '#1c222b');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm kitchen ambient reflection hints (soft, clean, zero clutter)
  ctx.fillStyle = 'rgba(255,220,170,0.12)';
  ctx.fillRect(0, h * 0.58, w, h * 0.42);
  ctx.fillStyle = 'rgba(215,232,248,0.14)';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(86, 0);
  ctx.lineTo(36, h);
  ctx.lineTo(-10, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.moveTo(148, 0);
  ctx.lineTo(174, 0);
  ctx.lineTo(124, h);
  ctx.lineTo(104, h);
  ctx.closePath();
  ctx.fill();

  // Inner dark gasket frame
  ctx.strokeStyle = 'rgba(15,18,22,0.85)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  tex.update();
  return tex;
}

function createMondialGaugeTexture(scene: Scene, name: string): DynamicTexture {
  const w = 64;
  const h = 192;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  const bg = ctx.createLinearGradient(0, 0, w, 0);
  bg.addColorStop(0, '#1e3a5f');
  bg.addColorStop(0.5, '#6aa9d4');
  bg.addColorStop(1, '#1c3554');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Crisp water measurement markings
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'right';
  const ticks = [
    { y: 26, label: '12' },
    { y: 56, label: '10' },
    { y: 86, label: '8' },
    { y: 116, label: '6' },
    { y: 146, label: '4' },
    { y: 174, label: '2' },
  ];
  for (const t of ticks) {
    ctx.fillRect(10, t.y - 1, 20, 2.5);
    ctx.fillText(t.label, 54, t.y + 4);
  }
  ctx.textAlign = 'left';

  // Vertical glass highlight
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(8, 0, 5, h);

  tex.update();
  return tex;
}

function createWickerTexture(scene: Scene, name: string): DynamicTexture {
  const w = 256;
  const h = 128;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  ctx.fillStyle = '#472a18';
  ctx.fillRect(0, 0, w, h);

  const rowH = 16;
  const colW = 24;
  for (let r = 0; r < h / rowH; r++) {
    for (let c = 0; c < w / colW; c++) {
      const alt = (r + c) % 2 === 0;
      const g = ctx.createLinearGradient(
        c * colW,
        r * rowH,
        c * colW,
        (r + 1) * rowH
      );
      g.addColorStop(0, alt ? '#361e10' : '#4a2b17');
      g.addColorStop(0.5, alt ? '#7b4f30' : '#653e23');
      g.addColorStop(1, '#2b170b');
      ctx.fillStyle = g;
      ctx.fillRect(c * colW + 1, r * rowH + 1, colW - 2, rowH - 2);
    }
  }
  // Darker upper & lower rim lashings
  ctx.fillStyle = '#2d190c';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);
  tex.update();
  return tex;
}

function createTowelTexture(scene: Scene, name: string): DynamicTexture {
  const w = 128;
  const h = 192;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  ctx.fillStyle = '#eee6d8';
  ctx.fillRect(0, 0, w, h);

  // Subtle waffle fabric weave
  ctx.fillStyle = 'rgba(120,100,82,0.08)';
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);

  // Burgundy-red border & center stripe matching the cabinet runner
  ctx.fillStyle = '#7e2228';
  ctx.fillRect(0, 148, w, 22);
  ctx.fillRect(0, 176, w, 6);
  ctx.fillStyle = '#b9444c';
  ctx.fillRect(0, 140, w, 4);

  // Cute floral buds along border
  for (let x = 16; x < w; x += 28) {
    ctx.fillStyle = '#f3e1c8';
    ctx.beginPath();
    ctx.arc(x, 159, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5f7a52';
    ctx.beginPath();
    ctx.ellipse(x + 8, 160, 4, 2, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  tex.update();
  return tex;
}

// =========================================================================
// Unified Rig Handle Interface
// =========================================================================

export interface MicrowaveCornerHandle {
  kind:
    | 'cart'
    | 'cabinet'
    | 'microwave'
    | 'coffee'
    | 'organizer'
    | 'tupperware'
    | 'vase';
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound:
      | 'door'
      | 'drawer'
      | 'beep'
      | 'spark'
      | 'coffee'
      | 'roll'
      | 'fabric'
      | 'select';
    flag?: boolean;
  } | null;
  dispose: () => void;
}

// =========================================================================
// 1. CARRINHO ORGANIZADOR 4 ANDARES (Rolling Cart — Clean, Zero Bags!)
// =========================================================================

export function buildRollingCartTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  const w = 0.4;
  const d = 0.28;
  // 4 steel corner posts + 4 white perforated trays + 4 caster wheel feet
  const tiers = [0.09, 0.31, 0.54, 0.77];
  for (const ty of tiers) {
    b.addBox(0, ty, 0, w, 0.055, d, '#eef1f5');
  }
  const px = w * 0.5 - 0.015;
  const pz = d * 0.5 - 0.015;
  for (const sx of [-px, px]) {
    for (const sz of [-pz, pz]) {
      b.addBox(sx, 0.41, sz, 0.018, 0.78, 0.018, '#b6bec8');
      b.addBox(sx, 0.025, sz, 0.036, 0.05, 0.036, '#1f2329');
    }
  }
  return b.build('tpl_rolling_cart_white', scene, material);
}

export function buildRollingCartCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  // Invisible minimal anchor mesh; actual sliding cart attaches as child transform
  b.addBox(0, 0.002, 0, 0.01, 0.004, 0.01, '#1f2329');
  return b.build('tpl_rolling_cart_carcass', scene, material);
}

export function attachRollingCartParts(
  parent: Mesh,
  scene: Scene,
  uid: string,
  furnitureId: string
): MicrowaveCornerHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  const trayTex = createPerforatedTrayTexture(scene, `cart_perf_${uid}`);
  const trayFloorMat = new StandardMaterial(`cart_floor_mat_${uid}`, scene);
  trayFloorMat.diffuseTexture = trayTex;
  trayFloorMat.useAlphaFromDiffuseTexture = true;
  trayFloorMat.backFaceCulling = false;
  trayFloorMat.specularColor = new Color3(0.22, 0.24, 0.26);
  disposables.push(trayTex, trayFloorMat);

  const whiteMat = new StandardMaterial(`cart_white_mat_${uid}`, scene);
  whiteMat.diffuseColor = new Color3(0.95, 0.96, 0.98);
  whiteMat.specularColor = new Color3(0.28, 0.3, 0.33);
  disposables.push(whiteMat);

  const metalMat = new StandardMaterial(`cart_metal_mat_${uid}`, scene);
  metalMat.diffuseColor = new Color3(0.76, 0.79, 0.82);
  metalMat.specularColor = new Color3(0.75, 0.78, 0.82);
  metalMat.specularPower = 64;
  disposables.push(metalMat);

  const wheelMat = new StandardMaterial(`cart_wheel_mat_${uid}`, scene);
  wheelMat.diffuseColor = new Color3(0.14, 0.16, 0.19);
  wheelMat.specularColor = new Color3(0.2, 0.22, 0.25);
  disposables.push(wheelMat);

  const cartPivot = new TransformNode(`cart_pivot_${uid}`, scene);
  cartPivot.parent = parent;
  disposables.push(cartPivot);

  const w = 0.4;
  const d = 0.28;
  const hw = w * 0.5;
  const hd = d * 0.5;
  const px = hw - 0.018;
  const pz = hd - 0.018;
  const wheelMeshes: Mesh[] = [];

  // 4 black swivel caster wheels with steel fork brackets
  let wIdx = 0;
  for (const sx of [-px, px]) {
    for (const sz of [-pz, pz]) {
      const wheel = MeshBuilder.CreateCylinder(
        `cart_wheel_${uid}_${wIdx++}`,
        { diameter: 0.048, height: 0.022, tessellation: 14 },
        scene
      );
      wheel.parent = cartPivot;
      wheel.position.set(sx, 0.024, sz);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.material = wheelMat;
      tagPickable(wheel, uid, furnitureId, 'wheel', 'Trava das Rodinhas');
      wheelMeshes.push(wheel);
      disposables.push(wheel);

      const stem = MeshBuilder.CreateCylinder(
        `cart_stem_${uid}_${wIdx}`,
        { diameter: 0.016, height: 0.036, tessellation: 10 },
        scene
      );
      stem.parent = cartPivot;
      stem.position.set(sx, 0.052, sz);
      stem.material = metalMat;
      stem.isPickable = false;
      disposables.push(stem);
    }
  }

  // 4 vertical brushed stainless steel tubular poles
  let pIdx = 0;
  for (const sx of [-px, px]) {
    for (const sz of [-pz, pz]) {
      const pole = MeshBuilder.CreateCylinder(
        `cart_pole_${uid}_${pIdx++}`,
        { diameter: 0.018, height: 0.72, tessellation: 12 },
        scene
      );
      pole.parent = cartPivot;
      pole.position.set(sx, 0.425, sz);
      pole.material = metalMat;
      tagPickable(pole, uid, furnitureId, 'cart', 'Carrinho Organizador');
      disposables.push(pole);
    }
  }

  // 4 clean white perforated plastic trays with raised rim walls & corner collars
  const tiers = [0.08, 0.31, 0.54, 0.77];
  tiers.forEach((ty, idx) => {
    const label = idx === 3 ? 'Bandeja Superior' : `Prateleira ${idx + 1}`;
    const floor = MeshBuilder.CreateGround(
      `cart_floor_${uid}_${idx}`,
      { width: w - 0.02, height: d - 0.02 },
      scene
    );
    floor.parent = cartPivot;
    floor.position.set(0, ty, 0);
    floor.material = trayFloorMat;
    tagPickable(floor, uid, furnitureId, 'cart', label);
    disposables.push(floor);

    // 4 raised tray rim walls (front/back lower slightly than side lip, matching photo!)
    const rims: Array<[number, number, number, number, number, number]> = [
      [0, ty + 0.026, hd - 0.008, w, 0.052, 0.016],
      [0, ty + 0.026, -hd + 0.008, w, 0.052, 0.016],
      [hw - 0.008, ty + 0.026, 0, 0.016, 0.052, d],
      [-hw + 0.008, ty + 0.026, 0, 0.016, 0.052, d],
    ];
    rims.forEach(([rx, ry, rz, sx, sy, sz], ri) => {
      const wall = MeshBuilder.CreateBox(
        `cart_rim_${uid}_${idx}_${ri}`,
        { width: sx, height: sy, depth: sz },
        scene
      );
      wall.parent = cartPivot;
      wall.position.set(rx, ry, rz);
      wall.material = whiteMat;
      tagPickable(wall, uid, furnitureId, 'cart', label);
      disposables.push(wall);
    });

    // Molded rounded corner pole collars
    for (const sx of [-px, px]) {
      for (const sz of [-pz, pz]) {
        const collar = MeshBuilder.CreateCylinder(
          `cart_col_${uid}_${idx}_${sx > 0 ? 1 : 0}_${sz > 0 ? 1 : 0}`,
          { diameter: 0.036, height: 0.056, tessellation: 10 },
          scene
        );
        collar.parent = cartPivot;
        collar.position.set(sx, ty + 0.024, sz);
        collar.material = whiteMat;
        collar.isPickable = false;
        disposables.push(collar);
      }
    }
  });

  // Subtle top handle hole cap (matches black snap grommet visible in photo!)
  const knob = MeshBuilder.CreateCylinder(
    `cart_cap_${uid}`,
    { diameter: 0.026, height: 0.008, tessellation: 10 },
    scene
  );
  knob.parent = cartPivot;
  knob.position.set(0, 0.774, 0.01);
  knob.material = wheelMat;
  knob.isPickable = false;
  disposables.push(knob);

  let rolledOut = false;
  let brakeLocked = false;
  let slideZ = 0;

  return {
    kind: 'cart',
    update: (dt: number) => {
      const targetZ = rolledOut ? 0.28 : 0;
      if (Math.abs(slideZ - targetZ) > 0.0005) {
        const prevZ = slideZ;
        slideZ += (targetZ - slideZ) * Math.min(1, dt * 8);
        if (Math.abs(slideZ - targetZ) <= 0.001) slideZ = targetZ;
        cartPivot.position.z = slideZ;
        const delta = slideZ - prevZ;
        const dAng = delta / 0.024;
        for (const wh of wheelMeshes) wh.rotation.x += dAng;
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'wheel') {
        brakeLocked = !brakeLocked;
        return {
          msg: brakeLocked
            ? 'Rodinhas do carrinho TRAVADAS'
            : 'Rodinhas do carrinho DESTRAVADAS',
          sound: 'select',
        };
      }
      if (brakeLocked) {
        return {
          msg: 'Destrave as rodinhas para puxar o carrinho!',
          sound: 'select',
        };
      }
      rolledOut = !rolledOut;
      return {
        msg: rolledOut ? 'Carrinho puxado para frente' : 'Carrinho recolhido',
        sound: 'roll',
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2. ARMÁRIO FRUTEIRA P/ MICRO-ONDAS (Door + 2 Sliding Wire Baskets + Towel)
// =========================================================================

const CAB_TOP_Y = 0.92;
const CAB_NICHE_FLOOR_Y = 0.48;
const CAB_W = 0.72;
const CAB_TOP_W = 0.78;
const CAB_D = 0.42;

export function buildMicrowaveCabinetTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  // Overhanging white top shelf
  b.addBox(0, CAB_TOP_Y - 0.013, 0, CAB_TOP_W, 0.026, CAB_D, '#f8fafc');
  // Left & right side walls + back + niche deck + bottom deck
  b.addBox(CAB_W * 0.5 - 0.012, 0.45, -0.01, 0.024, 0.89, CAB_D - 0.02, '#eef2f6');
  b.addBox(-CAB_W * 0.5 + 0.012, 0.45, -0.01, 0.024, 0.89, CAB_D - 0.02, '#eef2f6');
  b.addBox(0, 0.45, -CAB_D * 0.5 + 0.012, CAB_W, 0.89, 0.018, '#e2e8f0');
  b.addBox(0, CAB_NICHE_FLOOR_Y - 0.012, -0.01, CAB_W - 0.04, 0.024, CAB_D - 0.02, '#f8fafc');
  b.addBox(0, 0.04, -0.01, CAB_W - 0.04, 0.024, CAB_D - 0.02, '#eef2f6');
  // Center divider + closed left door + 2 wire baskets silhouette
  b.addBox(0, 0.25, -0.01, 0.022, 0.42, CAB_D - 0.03, '#e2e8f0');
  b.addBox(0.175, 0.255, CAB_D * 0.5 - 0.018, 0.33, 0.41, 0.02, '#f8fafc');
  b.addBox(-0.175, 0.34, 0.0, 0.29, 0.13, 0.34, '#eef2f6');
  b.addBox(-0.175, 0.15, 0.0, 0.29, 0.13, 0.34, '#eef2f6');
  return b.build('tpl_microwave_cabinet_white', scene, material);
}

export function buildMicrowaveCabinetCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  const bodyD = CAB_D - 0.02;
  const bodyZ = -0.01;
  // Overhanging top shelf (y top = 0.92 exact!)
  b.addBox(0, CAB_TOP_Y - 0.013, 0, CAB_TOP_W, 0.026, CAB_D, '#f6f8fa');
  // Left & right white MDF side panels
  b.addBox(CAB_W * 0.5 - 0.012, 0.455, bodyZ, 0.024, 0.88, bodyD, '#eef1f5');
  b.addBox(-CAB_W * 0.5 + 0.012, 0.455, bodyZ, 0.024, 0.88, bodyD, '#eef1f5');
  // Clean white back panel
  b.addBox(0, 0.455, -CAB_D * 0.5 + 0.012, CAB_W - 0.02, 0.88, 0.016, '#e7ebf0');
  // Niche floor deck (y top = 0.48 exact!)
  b.addBox(0, CAB_NICHE_FLOOR_Y - 0.012, bodyZ, CAB_W - 0.04, 0.024, bodyD, '#f6f8fa');
  // Bottom cabinet deck & plinth
  b.addBox(0, 0.042, bodyZ, CAB_W - 0.04, 0.024, bodyD, '#f1f4f8');
  b.addBox(0, 0.016, bodyZ - 0.01, CAB_W - 0.05, 0.032, bodyD - 0.04, '#dde3ea');
  // Center vertical divider splitting closed left bay (+X) and wire basket bay (-X)
  b.addBox(0, 0.26, bodyZ, 0.022, 0.42, bodyD - 0.01, '#e8ecf1');
  // Interior shelf inside left closed cabinet (+X side)
  b.addBox(0.175, 0.26, bodyZ - 0.02, 0.32, 0.018, bodyD - 0.06, '#f4f6f9');
  // Clean white plastic rails on right bay (-X) supporting the 2 sliding baskets
  [0.27, 0.09].forEach((ry) => {
    b.addBox(-0.02, ry, bodyZ, 0.014, 0.014, bodyD - 0.06, '#d3dae3');
    b.addBox(-0.33, ry, bodyZ, 0.014, 0.014, bodyD - 0.06, '#d3dae3');
  });
  return b.build('tpl_microwave_cabinet_carcass', scene, material);
}

function createWireBasketRig(
  name: string,
  scene: Scene,
  parent: Mesh,
  uid: string,
  furnitureId: string,
  partKey: string,
  partLabel: string,
  yPos: number,
  gridMat: StandardMaterial,
  wireMat: StandardMaterial
): { pivot: TransformNode; disposables: Array<{ dispose: () => void }> } {
  const disposables: Array<{ dispose: () => void }> = [];
  const pivot = new TransformNode(name, scene);
  pivot.parent = parent;
  pivot.position.set(-0.175, yPos, -0.01);
  disposables.push(pivot);

  const bw = 0.29;
  const bd = 0.34;
  const bh = 0.125;

  // Wire lattice floor
  const floor = MeshBuilder.CreateGround(`${name}_fl`, { width: bw, height: bd }, scene);
  floor.parent = pivot;
  floor.position.set(0, 0, 0);
  floor.material = gridMat;
  tagPickable(floor, uid, furnitureId, partKey, partLabel);
  disposables.push(floor);

  // Back wire wall
  const back = MeshBuilder.CreatePlane(`${name}_bk`, { width: bw, height: bh }, scene);
  back.parent = pivot;
  back.position.set(0, bh * 0.5, -bd * 0.5);
  back.material = gridMat;
  tagPickable(back, uid, furnitureId, partKey, partLabel);
  disposables.push(back);

  // Slightly slanted front wire wall (matches authentic Brazilian fruteira wire basket!)
  const front = MeshBuilder.CreatePlane(`${name}_fr`, { width: bw, height: bh }, scene);
  front.parent = pivot;
  front.position.set(0, bh * 0.49, bd * 0.5 + 0.014);
  front.rotation.x = 0.22;
  front.material = gridMat;
  tagPickable(front, uid, furnitureId, partKey, partLabel);
  disposables.push(front);

  // Left & right wire side walls
  [-bw * 0.5, bw * 0.5].forEach((sx, i) => {
    const side = MeshBuilder.CreatePlane(`${name}_sd_${i}`, { width: bd, height: bh }, scene);
    side.parent = pivot;
    side.position.set(sx, bh * 0.5, 0);
    side.rotation.y = Math.PI * 0.5;
    side.material = gridMat;
    tagPickable(side, uid, furnitureId, partKey, partLabel);
    disposables.push(side);
  });

  // Top crisp rounded white wire rim frame bars
  const rimBars: Array<[number, number, number, number, number, number]> = [
    [0, bh, bd * 0.5 + 0.026, bw + 0.012, 0.01, 0.01],
    [0, bh, -bd * 0.5, bw + 0.012, 0.01, 0.01],
    [-bw * 0.5, bh, 0.01, 0.01, 0.01, bd + 0.026],
    [bw * 0.5, bh, 0.01, 0.01, 0.01, bd + 0.026],
  ];
  rimBars.forEach(([x, y, z, w, h, d], i) => {
    const bar = MeshBuilder.CreateBox(`${name}_rb_${i}`, { width: w, height: h, depth: d }, scene);
    bar.parent = pivot;
    bar.position.set(x, y, z);
    bar.material = wireMat;
    tagPickable(bar, uid, furnitureId, partKey, partLabel);
    disposables.push(bar);
  });

  return { pivot, disposables };
}

export function attachMicrowaveCabinetParts(
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  furnitureId: string
): MicrowaveCornerHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  // Festive burgundy-red & cream patterned runner sitting flush on niche deck
  const matTex = createRedFloralMatTexture(scene, `cab_runner_${uid}`);
  const runnerMat = new StandardMaterial(`cab_runner_mat_${uid}`, scene);
  runnerMat.diffuseTexture = matTex;
  runnerMat.specularColor = new Color3(0.05, 0.05, 0.05);
  disposables.push(matTex, runnerMat);

  const runner = MeshBuilder.CreateGround(
    `cab_runner_plane_${uid}`,
    { width: 0.61, height: 0.36 },
    scene
  );
  runner.parent = parent;
  runner.position.set(0, CAB_NICHE_FLOOR_Y + 0.002, 0.01);
  runner.material = runnerMat;
  runner.isPickable = false;
  disposables.push(runner);

  // Wire basket materials
  const wireTex = createWireBasketTexture(scene, `cab_wire_tex_${uid}`);
  const gridMat = new StandardMaterial(`cab_grid_mat_${uid}`, scene);
  gridMat.diffuseTexture = wireTex;
  gridMat.useAlphaFromDiffuseTexture = true;
  gridMat.backFaceCulling = false;
  gridMat.specularColor = new Color3(0.32, 0.34, 0.38);
  disposables.push(wireTex, gridMat);

  const wireRimMat = new StandardMaterial(`cab_wire_rim_${uid}`, scene);
  wireRimMat.diffuseColor = new Color3(0.95, 0.96, 0.98);
  wireRimMat.specularColor = new Color3(0.36, 0.38, 0.42);
  disposables.push(wireRimMat);

  // Hinged left white cabinet door (+X side, hinged on outer left edge at x = +0.34)
  const doorPivot = new TransformNode(`cab_door_pivot_${uid}`, scene);
  doorPivot.parent = parent;
  doorPivot.position.set(0.34, 0.26, CAB_D * 0.5 - 0.018);
  disposables.push(doorPivot);

  const dB = new BoxBuilder();
  dB.addBox(-0.165, 0, 0.01, 0.33, 0.415, 0.018, '#f8fafc');
  // Sleek brushed silver vertical bar handle on the right side of the door
  dB.addBox(-0.295, -0.02, 0.032, 0.012, 0.13, 0.014, '#c3cbd4');
  dB.addBox(-0.295, 0.035, 0.022, 0.012, 0.012, 0.016, '#94a0ad');
  dB.addBox(-0.295, -0.075, 0.022, 0.012, 0.012, 0.016, '#94a0ad');
  const doorMesh = dB.build(`cab_door_${uid}`, scene, material);
  doorMesh.parent = doorPivot;
  tagPickable(doorMesh, uid, furnitureId, 'door', 'Porta do Armário');
  disposables.push(doorMesh);

  // 2 Sliding white wire-mesh fruit baskets on the right open bay (-X)
  const bTop = createWireBasketRig(
    `cab_btop_${uid}`,
    scene,
    parent,
    uid,
    furnitureId,
    'basket_top',
    'Cesto Aramado Superior',
    0.278,
    gridMat,
    wireRimMat
  );
  const bBot = createWireBasketRig(
    `cab_bbot_${uid}`,
    scene,
    parent,
    uid,
    furnitureId,
    'basket_bot',
    'Cesto Aramado Inferior',
    0.098,
    gridMat,
    wireRimMat
  );
  disposables.push(...bTop.disposables, ...bBot.disposables);

  // Neat hanging patterned cotton kitchen towel on right outer side (-X)
  const towelHook = MeshBuilder.CreateBox(
    `cab_thook_${uid}`,
    { width: 0.018, height: 0.018, depth: 0.16 },
    scene
  );
  towelHook.parent = parent;
  towelHook.position.set(-CAB_W * 0.5 - 0.01, 0.8, 0.0);
  towelHook.material = wireRimMat;
  towelHook.isPickable = false;
  disposables.push(towelHook);

  const towelPivot = new TransformNode(`cab_towel_p_${uid}`, scene);
  towelPivot.parent = parent;
  towelPivot.position.set(-CAB_W * 0.5 - 0.022, 0.8, 0.0);
  disposables.push(towelPivot);

  const towelTex = createTowelTexture(scene, `cab_towel_tex_${uid}`);
  const towelMat = new StandardMaterial(`cab_towel_mat_${uid}`, scene);
  towelMat.diffuseTexture = towelTex;
  towelMat.backFaceCulling = false;
  towelMat.specularColor = new Color3(0.04, 0.04, 0.04);
  disposables.push(towelTex, towelMat);

  const towel = MeshBuilder.CreatePlane(
    `cab_towel_${uid}`,
    { width: 0.16, height: 0.34 },
    scene
  );
  towel.parent = towelPivot;
  towel.position.set(0, -0.17, 0);
  towel.rotation.y = Math.PI * 0.5;
  towel.material = towelMat;
  tagPickable(towel, uid, furnitureId, 'towel', 'Pano de Prato');
  disposables.push(towel);

  let doorOpen = false;
  let doorProg = 0;
  let topOpen = false;
  let topProg = 0;
  let botOpen = false;
  let botProg = 0;
  let towelVel = 0;
  let towelAng = 0;

  return {
    kind: 'cabinet',
    update: (dt: number) => {
      const sp = Math.min(1, dt * 8.5);
      const dtTarget = doorOpen ? 1 : 0;
      if (Math.abs(doorProg - dtTarget) > 0.001) {
        doorProg += (dtTarget - doorProg) * sp;
        if (Math.abs(doorProg - dtTarget) <= 0.002) doorProg = dtTarget;
        const e = 1 - Math.pow(1 - doorProg, 3);
        doorPivot.rotation.y = e * Math.PI * 0.62;
      }

      const tTarget = topOpen ? 1 : 0;
      if (Math.abs(topProg - tTarget) > 0.001) {
        topProg += (tTarget - topProg) * sp;
        if (Math.abs(topProg - tTarget) <= 0.002) topProg = tTarget;
        const e = 1 - Math.pow(1 - topProg, 3);
        bTop.pivot.position.z = -0.01 + e * 0.24;
      }

      const bTarget = botOpen ? 1 : 0;
      if (Math.abs(botProg - bTarget) > 0.001) {
        botProg += (bTarget - botProg) * sp;
        if (Math.abs(botProg - bTarget) <= 0.002) botProg = bTarget;
        const e = 1 - Math.pow(1 - botProg, 3);
        bBot.pivot.position.z = -0.01 + e * 0.24;
      }

      if (Math.abs(towelAng) > 0.001 || Math.abs(towelVel) > 0.001) {
        const accel = -22 * towelAng - 3.6 * towelVel;
        towelVel += accel * dt;
        towelAng += towelVel * dt;
        towelPivot.rotation.z = towelAng;
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'basket_top') {
        topOpen = !topOpen;
        return {
          msg: `Cesto superior: ${topOpen ? 'puxado' : 'recolhido'}`,
          sound: 'drawer',
        };
      }
      if (partKey === 'basket_bot') {
        botOpen = !botOpen;
        return {
          msg: `Cesto inferior: ${botOpen ? 'puxado' : 'recolhido'}`,
          sound: 'drawer',
        };
      }
      if (partKey === 'towel') {
        towelVel += 3.2;
        return { msg: 'Pano de prato balançando!', sound: 'fabric' };
      }
      doorOpen = !doorOpen;
      return {
        msg: `Porta do armário: ${doorOpen ? 'aberta' : 'fechada'}`,
        sound: 'door',
        flag: doorOpen,
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 3. MICRO-ONDAS ESPELHADO "SONETTO" (Hollow Cavity + Light + Spinning Plate)
// =========================================================================

const MW_W = 0.64;
const MW_H = 0.36;
const MW_D = 0.4;

export function buildSonettoMicrowaveTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  b.addBox(0, MW_H * 0.5 + 0.008, 0, MW_W, MW_H - 0.016, MW_D, '#9ca3af');
  // Subtle rubber feet
  for (const sx of [-0.26, 0.26]) {
    for (const sz of [-0.14, 0.14]) {
      b.addBox(sx, 0.008, sz, 0.04, 0.016, 0.04, '#181a1f');
    }
  }
  return b.build('tpl_sonetto_microwave', scene, material);
}

export function buildSonettoMicrowaveCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  const bodyMinY = 0.016;
  const bodyH = MW_H - bodyMinY; // 0.344
  // 4 rubber feet
  for (const sx of [-0.26, 0.26]) {
    for (const sz of [-0.14, 0.14]) {
      b.addBox(sx, 0.008, sz, 0.04, 0.016, 0.04, '#1b1e23');
    }
  }
  // Outer brushed silver chassis forming a HOLLOW enameled cavity!
  // Top slab (exact top at y = 0.36 so pots & vase rest cleanly on it!)
  b.addBox(0, MW_H - 0.014, 0, MW_W, 0.028, MW_D, '#a3a9b1');
  // Bottom floor slab
  b.addBox(0, bodyMinY + 0.014, 0, MW_W, 0.028, MW_D, '#9197a0');
  // Left outer wall (+X)
  b.addBox(MW_W * 0.5 - 0.014, bodyMinY + bodyH * 0.5, 0, 0.028, bodyH, MW_D, '#9aa0a8');
  // Right solid control-panel housing block (-X: x from -0.32 to -0.15)
  b.addBox(-0.235, bodyMinY + bodyH * 0.5, 0, 0.17, bodyH, MW_D, '#8c929b');
  // Back wall
  b.addBox(0.08, bodyMinY + bodyH * 0.5, -MW_D * 0.5 + 0.018, 0.48, bodyH, 0.036, '#90969f');
  // White/cream enameled inner cavity walls
  b.addBox(0.075, bodyMinY + 0.03, 0.01, 0.44, 0.008, 0.34, '#e6eaef'); // floor
  b.addBox(0.075, MW_H - 0.03, 0.01, 0.44, 0.008, 0.34, '#dfe4ea'); // ceiling
  b.addBox(0.29, bodyMinY + bodyH * 0.5, 0.01, 0.008, bodyH - 0.06, 0.34, '#dfe4ea'); // inner left
  b.addBox(-0.146, bodyMinY + bodyH * 0.5, 0.01, 0.008, bodyH - 0.06, 0.34, '#d8dde3'); // inner right
  b.addBox(0.075, bodyMinY + bodyH * 0.5, -MW_D * 0.5 + 0.04, 0.44, bodyH - 0.06, 0.008, '#e3e7ed'); // inner back
  // Side mica wave-guide cover & dark ventilation slots on outer right side
  b.addBox(-0.14, bodyMinY + bodyH * 0.52, -0.02, 0.006, 0.1, 0.08, '#b6bec8');
  // Dark outer trim bezel along lower lip
  b.addBox(0, bodyMinY + 0.008, MW_D * 0.5 - 0.004, MW_W, 0.014, 0.012, '#1f2329');
  return b.build('tpl_sonetto_microwave_carcass', scene, material);
}

export function attachSonettoMicrowaveParts(
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  furnitureId: string,
  onDone?: (msg: string) => void
): MicrowaveCornerHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  // Neat burgundy patterned woven mat resting on top of the microwave (matching photo!)
  const matTex = createRedFloralMatTexture(scene, `mw_mat_tex_${uid}`);
  const matMat = new StandardMaterial(`mw_mat_mat_${uid}`, scene);
  matMat.diffuseTexture = matTex;
  matMat.specularColor = new Color3(0.05, 0.05, 0.05);
  disposables.push(matTex, matMat);

  const topMat = MeshBuilder.CreateGround(
    `mw_top_runner_${uid}`,
    { width: 0.54, height: 0.32 },
    scene
  );
  topMat.parent = parent;
  topMat.position.set(0.0, MW_H + 0.002, 0.0);
  topMat.material = matMat;
  topMat.isPickable = false;
  disposables.push(topMat);

  // Control panel texture on right front face (-X)
  const panelTex = createSonettoPanelTexture(scene, `mw_panel_tex_${uid}`);
  const panelMat = new StandardMaterial(`mw_panel_mat_${uid}`, scene);
  panelMat.diffuseTexture = panelTex;
  panelMat.specularColor = new Color3(0.45, 0.47, 0.5);
  panelMat.specularPower = 36;
  disposables.push(panelTex, panelMat);

  const panel = MeshBuilder.CreatePlane(
    `mw_panel_${uid}`,
    { width: 0.16, height: 0.31 },
    scene
  );
  panel.parent = parent;
  panel.position.set(-0.235, 0.188, MW_D * 0.5 + 0.002);
  panel.rotation.y = Math.PI;
  panel.material = panelMat;
  panel.isPickable = false;
  disposables.push(panel);

  const silverMat = new StandardMaterial(`mw_silver_mat_${uid}`, scene);
  silverMat.diffuseColor = new Color3(0.76, 0.78, 0.81);
  silverMat.specularColor = new Color3(0.82, 0.84, 0.88);
  silverMat.specularPower = 64;
  disposables.push(silverMat);

  const darkTrimMat = new StandardMaterial(`mw_dark_mat_${uid}`, scene);
  darkTrimMat.diffuseColor = new Color3(0.14, 0.16, 0.19);
  darkTrimMat.specularColor = new Color3(0.28, 0.3, 0.34);
  disposables.push(darkTrimMat);

  // 2 Round silver push buttons on control panel
  const openBtn = MeshBuilder.CreateCylinder(
    `mw_open_btn_${uid}`,
    { diameter: 0.022, height: 0.014, tessellation: 14 },
    scene
  );
  openBtn.parent = parent;
  openBtn.position.set(-0.235, 0.275, MW_D * 0.5 + 0.007);
  openBtn.rotation.x = Math.PI * 0.5;
  openBtn.material = silverMat;
  tagPickable(openBtn, uid, furnitureId, 'open_btn', 'Botão Abrir Porta');
  disposables.push(openBtn);

  const startBtn = MeshBuilder.CreateCylinder(
    `mw_start_btn_${uid}`,
    { diameter: 0.024, height: 0.014, tessellation: 14 },
    scene
  );
  startBtn.parent = parent;
  startBtn.position.set(-0.235, 0.232, MW_D * 0.5 + 0.007);
  startBtn.rotation.x = Math.PI * 0.5;
  startBtn.material = silverMat;
  tagPickable(startBtn, uid, furnitureId, 'start_btn', 'Ligar / Pausar Micro-ondas');
  disposables.push(startBtn);

  // Power Rotary Dial (upper dial)
  const powerPivot = new TransformNode(`mw_power_p_${uid}`, scene);
  powerPivot.parent = parent;
  powerPivot.position.set(-0.235, 0.162, MW_D * 0.5 + 0.008);
  disposables.push(powerPivot);

  const pDial = MeshBuilder.CreateCylinder(
    `mw_power_dial_${uid}`,
    { diameter: 0.048, height: 0.018, tessellation: 18 },
    scene
  );
  pDial.parent = powerPivot;
  pDial.rotation.x = Math.PI * 0.5;
  pDial.material = silverMat;
  tagPickable(pDial, uid, furnitureId, 'power_dial', 'Seletor de Potência');
  disposables.push(pDial);

  const pBar = MeshBuilder.CreateBox(
    `mw_power_bar_${uid}`,
    { width: 0.008, height: 0.042, depth: 0.012 },
    scene
  );
  pBar.parent = powerPivot;
  pBar.position.set(0, 0, 0.01);
  pBar.material = darkTrimMat;
  tagPickable(pBar, uid, furnitureId, 'power_dial', 'Seletor de Potência');
  disposables.push(pBar);

  // Timer Rotary Dial (lower dial)
  const timerPivot = new TransformNode(`mw_timer_p_${uid}`, scene);
  timerPivot.parent = parent;
  timerPivot.position.set(-0.235, 0.088, MW_D * 0.5 + 0.008);
  disposables.push(timerPivot);

  const tDial = MeshBuilder.CreateCylinder(
    `mw_timer_dial_${uid}`,
    { diameter: 0.048, height: 0.018, tessellation: 18 },
    scene
  );
  tDial.parent = timerPivot;
  tDial.rotation.x = Math.PI * 0.5;
  tDial.material = silverMat;
  tagPickable(tDial, uid, furnitureId, 'timer_dial', 'Seletor de Tempo');
  disposables.push(tDial);

  const tBar = MeshBuilder.CreateBox(
    `mw_timer_bar_${uid}`,
    { width: 0.008, height: 0.042, depth: 0.012 },
    scene
  );
  tBar.parent = timerPivot;
  tBar.position.set(0, 0, 0.01);
  tBar.material = darkTrimMat;
  tagPickable(tBar, uid, furnitureId, 'timer_dial', 'Seletor de Tempo');
  disposables.push(tBar);

  // Spinning glass turntable inside the cavity!
  const ttPivot = new TransformNode(`mw_turntable_${uid}`, scene);
  ttPivot.parent = parent;
  ttPivot.position.set(0.075, 0.06, 0.01);
  disposables.push(ttPivot);

  const glassMat = new StandardMaterial(`mw_tt_glass_${uid}`, scene);
  glassMat.diffuseColor = new Color3(0.76, 0.88, 0.9);
  glassMat.specularColor = new Color3(0.85, 0.95, 1);
  glassMat.alpha = 0.56;
  disposables.push(glassMat);

  const ttPlate = MeshBuilder.CreateCylinder(
    `mw_tt_plate_${uid}`,
    { diameter: 0.27, height: 0.01, tessellation: 22 },
    scene
  );
  ttPlate.parent = ttPivot;
  ttPlate.material = glassMat;
  tagPickable(ttPlate, uid, furnitureId, 'turntable', 'Prato Giratório');
  disposables.push(ttPlate);

  const ttHub = MeshBuilder.CreateCylinder(
    `mw_tt_hub_${uid}`,
    { diameter: 0.05, height: 0.016, tessellation: 12 },
    scene
  );
  ttHub.parent = ttPivot;
  ttHub.position.y = -0.008;
  ttHub.material = silverMat;
  ttHub.isPickable = false;
  disposables.push(ttHub);

  // Interior warm lamp bulb + dynamic PointLight
  const lampBulbMat = new StandardMaterial(`mw_bulb_mat_${uid}`, scene);
  lampBulbMat.diffuseColor = new Color3(1.0, 0.88, 0.62);
  lampBulbMat.emissiveColor = new Color3(0.06, 0.05, 0.03);
  disposables.push(lampBulbMat);

  const bulb = MeshBuilder.CreateBox(
    `mw_bulb_${uid}`,
    { width: 0.04, height: 0.02, depth: 0.05 },
    scene
  );
  bulb.parent = parent;
  bulb.position.set(-0.135, 0.26, 0.02);
  bulb.material = lampBulbMat;
  bulb.isPickable = false;
  disposables.push(bulb);

  const cavityLight = new PointLight(
    `mw_light_${uid}`,
    new Vector3(0.06, 0.22, 0.04),
    scene
  );
  cavityLight.parent = parent;
  cavityLight.diffuse = new Color3(1.0, 0.8, 0.48);
  cavityLight.intensity = 0;
  cavityLight.range = 2.4;
  cavityLight.setEnabled(false);
  disposables.push(cavityLight);

  // Hinged MIRRORED Glass Door (+X hinge at x = +0.305)
  const doorPivot = new TransformNode(`mw_door_pivot_${uid}`, scene);
  doorPivot.parent = parent;
  doorPivot.position.set(0.305, 0.188, MW_D * 0.5 - 0.002);
  disposables.push(doorPivot);

  const mirrorTex = createMirrorDoorTexture(scene, `mw_mirror_tex_${uid}`);
  const mirrorMat = new StandardMaterial(`mw_mirror_mat_${uid}`, scene);
  mirrorMat.diffuseTexture = mirrorTex;
  mirrorMat.specularColor = new Color3(0.9, 0.94, 1.0);
  mirrorMat.specularPower = 96;
  mirrorMat.alpha = 0.94;
  disposables.push(mirrorTex, mirrorMat);

  const dFrame = new BoxBuilder();
  // Perimeter metallic door bezel (top, bottom, left, right)
  dFrame.addBox(-0.225, 0.146, 0.01, 0.45, 0.022, 0.022, '#9ca2aa');
  dFrame.addBox(-0.225, -0.146, 0.01, 0.45, 0.022, 0.022, '#8b919a');
  dFrame.addBox(-0.011, 0, 0.01, 0.022, 0.314, 0.022, '#9ca2aa');
  dFrame.addBox(-0.439, 0, 0.01, 0.022, 0.314, 0.022, '#969ca5');
  const doorFrameMesh = dFrame.build(`mw_door_frame_${uid}`, scene, material);
  doorFrameMesh.parent = doorPivot;
  tagPickable(doorFrameMesh, uid, furnitureId, 'door', 'Porta do Micro-ondas');
  disposables.push(doorFrameMesh);

  // Mirror glass pane
  const glassPane = MeshBuilder.CreateBox(
    `mw_door_glass_${uid}`,
    { width: 0.408, height: 0.27, depth: 0.014 },
    scene
  );
  glassPane.parent = doorPivot;
  glassPane.position.set(-0.225, 0, 0.011);
  glassPane.material = mirrorMat;
  tagPickable(glassPane, uid, furnitureId, 'door', 'Porta Espelhada');
  disposables.push(glassPane);

  // Iconic curved vertical brushed-silver handle on right edge of door!
  const handlePath = [
    new Vector3(-0.39, -0.125, 0.02),
    new Vector3(-0.395, -0.075, 0.044),
    new Vector3(-0.398, 0.0, 0.052),
    new Vector3(-0.395, 0.075, 0.044),
    new Vector3(-0.39, 0.125, 0.02),
  ];
  const handleMesh = MeshBuilder.CreateTube(
    `mw_handle_${uid}`,
    { path: handlePath, radius: 0.014, tessellation: 10, cap: Mesh.CAP_ALL },
    scene
  );
  handleMesh.parent = doorPivot;
  handleMesh.material = silverMat;
  tagPickable(handleMesh, uid, furnitureId, 'door', 'Puxador do Micro-ondas');
  disposables.push(handleMesh);

  let doorOpen = false;
  let doorProg = 0;
  let powerIdx = 2; // 0=Baixa, 1=Média, 2=Alta
  let timerSec = 0;
  let running = false;
  let btnPress = 0;

  const powerLabels = ['Baixa (30%)', 'Média (60%)', 'Alta (100%)'];
  const updatePowerRot = () => {
    powerPivot.rotation.z = (powerIdx - 1) * -0.75;
  };
  updatePowerRot();

  return {
    kind: 'microwave',
    update: (dt: number) => {
      const sp = Math.min(1, dt * 8.5);
      const dTarget = doorOpen ? 1 : 0;
      if (Math.abs(doorProg - dTarget) > 0.001) {
        doorProg += (dTarget - doorProg) * sp;
        if (Math.abs(doorProg - dTarget) <= 0.002) doorProg = dTarget;
        const e = 1 - Math.pow(1 - doorProg, 3);
        doorPivot.rotation.y = e * Math.PI * 0.64;
      }

      if (btnPress > 0.001) {
        btnPress = Math.max(0, btnPress - dt * 6);
        openBtn.position.z = MW_D * 0.5 + 0.007 - btnPress * 0.006;
      }

      if (running && !doorOpen) {
        timerSec = Math.max(0, timerSec - dt);
        ttPivot.rotation.y += dt * (powerIdx === 0 ? 1.1 : powerIdx === 1 ? 1.7 : 2.3);
        timerPivot.rotation.z = -Math.min(120, timerSec) * 0.032;
        if (timerSec <= 0) {
          running = false;
          onDone?.('Micro-ondas Sonetto: Pronto! BIP BIP BIP!');
        }
      } else {
        timerPivot.rotation.z +=
          (-Math.min(120, timerSec) * 0.032 - timerPivot.rotation.z) * sp;
      }

      const lightOn = doorOpen || running;
      if (lightOn) {
        if (!cavityLight.isEnabled()) cavityLight.setEnabled(true);
        cavityLight.intensity = doorOpen ? 1.35 : 0.95;
        lampBulbMat.emissiveColor = new Color3(1.0, 0.8, 0.42);
      } else if (cavityLight.isEnabled()) {
        cavityLight.intensity = 0;
        cavityLight.setEnabled(false);
        lampBulbMat.emissiveColor = new Color3(0.06, 0.05, 0.03);
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'door' || partKey === 'open_btn') {
        doorOpen = !doorOpen;
        btnPress = 1;
        if (doorOpen && running) {
          running = false;
          return {
            msg: 'Porta aberta — aquecimento pausado',
            sound: 'door',
            flag: true,
          };
        }
        return {
          msg: `Micro-ondas: porta ${doorOpen ? 'aberta' : 'fechada'}`,
          sound: 'door',
          flag: doorOpen,
        };
      }
      if (partKey === 'power_dial') {
        powerIdx = (powerIdx + 1) % powerLabels.length;
        updatePowerRot();
        return {
          msg: `Potência Sonetto: ${powerLabels[powerIdx]}`,
          sound: 'beep',
        };
      }
      if (partKey === 'timer_dial') {
        if (timerSec === 0) timerSec = 30;
        else if (timerSec <= 35) timerSec = 60;
        else if (timerSec <= 65) timerSec = 120;
        else timerSec = 0;
        if (timerSec === 0) running = false;
        return {
          msg:
            timerSec > 0
              ? `Timer ajustado: ${timerSec}s`
              : 'Timer zerado',
          sound: 'beep',
        };
      }
      if (partKey === 'start_btn' || !partKey) {
        if (doorOpen) {
          return {
            msg: 'Feche a porta do micro-ondas antes de ligar!',
            sound: 'beep',
          };
        }
        if (running) {
          running = false;
          return { msg: 'Micro-ondas pausado', sound: 'beep' };
        }
        if (timerSec <= 0) timerSec = 30;
        running = true;
        return {
          msg: `Aquecendo por ${Math.ceil(timerSec)}s (${powerLabels[powerIdx]})!`,
          sound: 'beep',
        };
      }
      if (partKey === 'turntable') {
        return {
          msg: 'Prato giratório de vidro limpo',
          sound: 'select',
        };
      }
      return null;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 4. CAFETEIRA ELÉTRICA PRETA "MONDIAL" (Brew + Steam + Glass Carafe)
// =========================================================================

export function buildMondialCoffeeTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  b.addBox(0, 0.018, 0, 0.25, 0.036, 0.2, '#17191e');
  b.addBox(0.065, 0.17, -0.01, 0.11, 0.29, 0.17, '#1d2026');
  b.addBox(-0.055, 0.1, 0.02, 0.11, 0.14, 0.11, '#2a2e36');
  b.addBox(-0.055, 0.255, 0.01, 0.125, 0.095, 0.13, '#17191e');
  return b.build('tpl_mondial_coffee_maker', scene, material);
}

export function buildMondialCoffeeCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  // Glossy black molded base & warming plate platform
  b.addBox(0, 0.018, 0, 0.25, 0.036, 0.2, '#14161a');
  // Hotplate ring under glass carafe (-X side)
  b.addBox(-0.055, 0.038, 0.018, 0.108, 0.008, 0.108, '#282c32');
  // Left tall water tank tower (+X side)
  b.addBox(0.065, 0.165, -0.012, 0.108, 0.27, 0.165, '#191c21');
  // Upper overhanging brew-head body
  b.addBox(0.01, 0.27, -0.01, 0.21, 0.075, 0.155, '#181b20');
  // Filter funnel basket cone base
  b.addBox(-0.055, 0.205, 0.018, 0.105, 0.055, 0.105, '#20242b');
  return b.build('tpl_mondial_coffee_carcass', scene, material);
}

export function attachMondialCoffeeParts(
  parent: Mesh,
  scene: Scene,
  uid: string,
  furnitureId: string
): MicrowaveCornerHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  const blackGlossMat = new StandardMaterial(`cof_blk_${uid}`, scene);
  blackGlossMat.diffuseColor = new Color3(0.09, 0.1, 0.12);
  blackGlossMat.specularColor = new Color3(0.65, 0.68, 0.72);
  blackGlossMat.specularPower = 64;
  disposables.push(blackGlossMat);

  const silverMat = new StandardMaterial(`cof_silv_${uid}`, scene);
  silverMat.diffuseColor = new Color3(0.76, 0.79, 0.82);
  silverMat.specularColor = new Color3(0.85, 0.88, 0.92);
  disposables.push(silverMat);

  const glassMat = new StandardMaterial(`cof_glass_${uid}`, scene);
  glassMat.diffuseColor = new Color3(0.82, 0.9, 0.94);
  glassMat.specularColor = new Color3(0.95, 0.98, 1.0);
  glassMat.specularPower = 96;
  glassMat.alpha = 0.42;
  disposables.push(glassMat);

  const coffeeMat = new StandardMaterial(`cof_liq_${uid}`, scene);
  coffeeMat.diffuseColor = new Color3(0.14, 0.06, 0.03);
  coffeeMat.specularColor = new Color3(0.45, 0.25, 0.15);
  coffeeMat.alpha = 0.95;
  disposables.push(coffeeMat);

  // Translucent blue water level gauge window on left tower (+X front)
  const gaugeTex = createMondialGaugeTexture(scene, `cof_gauge_tex_${uid}`);
  const gaugeMat = new StandardMaterial(`cof_gauge_mat_${uid}`, scene);
  gaugeMat.diffuseTexture = gaugeTex;
  gaugeMat.specularColor = new Color3(0.6, 0.75, 0.9);
  disposables.push(gaugeTex, gaugeMat);

  const gauge = MeshBuilder.CreatePlane(
    `cof_gauge_${uid}`,
    { width: 0.042, height: 0.165 },
    scene
  );
  gauge.parent = parent;
  gauge.position.set(0.065, 0.175, 0.072);
  gauge.rotation.y = Math.PI;
  gauge.material = gaugeMat;
  tagPickable(gauge, uid, furnitureId, 'power_btn', 'Nível de Água / Ligar');
  disposables.push(gauge);

  // Small illuminated power rocker switch at bottom front (+X)
  const ledMat = new StandardMaterial(`cof_led_${uid}`, scene);
  ledMat.diffuseColor = new Color3(0.32, 0.08, 0.08);
  ledMat.emissiveColor = new Color3(0.08, 0.02, 0.02);
  disposables.push(ledMat);

  const pwrBtn = MeshBuilder.CreateBox(
    `cof_pwr_${uid}`,
    { width: 0.028, height: 0.018, depth: 0.012 },
    scene
  );
  pwrBtn.parent = parent;
  pwrBtn.position.set(0.065, 0.056, 0.076);
  pwrBtn.material = ledMat;
  tagPickable(pwrBtn, uid, furnitureId, 'power_btn', 'Botão Liga/Desliga');
  disposables.push(pwrBtn);

  // Small "MONDIAL" chrome plate badge
  const badge = MeshBuilder.CreateBox(
    `cof_badge_${uid}`,
    { width: 0.052, height: 0.012, depth: 0.004 },
    scene
  );
  badge.parent = parent;
  badge.position.set(0.065, 0.022, 0.101);
  badge.material = silverMat;
  badge.isPickable = false;
  disposables.push(badge);

  // Top hinged flip lid covering water reservoir & coffee filter
  const lidPivot = new TransformNode(`cof_lid_p_${uid}`, scene);
  lidPivot.parent = parent;
  lidPivot.position.set(0.01, 0.308, -0.082);
  disposables.push(lidPivot);

  const lid = MeshBuilder.CreateBox(
    `cof_lid_${uid}`,
    { width: 0.215, height: 0.022, depth: 0.16 },
    scene
  );
  lid.parent = lidPivot;
  lid.position.set(0, 0.011, 0.078);
  lid.material = blackGlossMat;
  tagPickable(lid, uid, furnitureId, 'top_lid', 'Tampa do Reservatório / Filtro');
  disposables.push(lid);

  // Glass Carafe (Jarra de Vidro) on right hotplate (-X) — slides out smoothly to serve!
  const carafePivot = new TransformNode(`cof_carafe_p_${uid}`, scene);
  carafePivot.parent = parent;
  carafePivot.position.set(-0.055, 0.042, 0.018);
  disposables.push(carafePivot);

  const jar = MeshBuilder.CreateCylinder(
    `cof_jar_${uid}`,
    { diameterTop: 0.1, diameterBottom: 0.122, height: 0.118, tessellation: 18 },
    scene
  );
  jar.parent = carafePivot;
  jar.position.y = 0.059;
  jar.material = glassMat;
  tagPickable(jar, uid, furnitureId, 'carafe', 'Jarra de Vidro');
  disposables.push(jar);

  // Dark brewed coffee liquid inside carafe (grows when brewing!)
  const liquid = MeshBuilder.CreateCylinder(
    `cof_liq_${uid}`,
    { diameterTop: 0.095, diameterBottom: 0.112, height: 0.092, tessellation: 16 },
    scene
  );
  liquid.parent = carafePivot;
  liquid.position.y = 0.008;
  liquid.scaling.y = 0.12;
  liquid.material = coffeeMat;
  liquid.isPickable = false;
  disposables.push(liquid);

  // Metallic decorative waist collar + black lid
  const collar = MeshBuilder.CreateCylinder(
    `cof_col_${uid}`,
    { diameter: 0.11, height: 0.014, tessellation: 16 },
    scene
  );
  collar.parent = carafePivot;
  collar.position.y = 0.118;
  collar.material = silverMat;
  tagPickable(collar, uid, furnitureId, 'carafe', 'Jarra de Vidro');
  disposables.push(collar);

  const jarLid = MeshBuilder.CreateCylinder(
    `cof_jlid_${uid}`,
    { diameterTop: 0.092, diameterBottom: 0.104, height: 0.016, tessellation: 16 },
    scene
  );
  jarLid.parent = carafePivot;
  jarLid.position.y = 0.132;
  jarLid.material = blackGlossMat;
  tagPickable(jarLid, uid, furnitureId, 'carafe', 'Jarra de Vidro');
  disposables.push(jarLid);

  // Ergonomic black curved carafe handle
  const hPath = [
    new Vector3(-0.05, 0.115, 0.0),
    new Vector3(-0.088, 0.095, 0.0),
    new Vector3(-0.09, 0.055, 0.0),
    new Vector3(-0.058, 0.025, 0.0),
  ];
  const handle = MeshBuilder.CreateTube(
    `cof_handle_${uid}`,
    { path: hPath, radius: 0.009, tessellation: 8, cap: Mesh.CAP_ALL },
    scene
  );
  handle.parent = carafePivot;
  handle.material = blackGlossMat;
  tagPickable(handle, uid, furnitureId, 'carafe', 'Alça da Jarra');
  disposables.push(handle);

  // Subtle aroma/steam puffs rising when brewing!
  const steamMat = new StandardMaterial(`cof_steam_mat_${uid}`, scene);
  steamMat.diffuseColor = new Color3(0.96, 0.98, 1.0);
  steamMat.emissiveColor = new Color3(0.6, 0.64, 0.68);
  steamMat.alpha = 0.35;
  disposables.push(steamMat);

  const steamPuffs: Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const puff = MeshBuilder.CreateSphere(
      `cof_puff_${uid}_${i}`,
      { diameter: 0.028, segments: 6 },
      scene
    );
    puff.parent = parent;
    puff.material = steamMat;
    puff.isPickable = false;
    puff.setEnabled(false);
    steamPuffs.push(puff);
    disposables.push(puff);
  }

  let brewing = false;
  let lidOpen = false;
  let lidProg = 0;
  let carafeOut = false;
  let carafeProg = 0;
  let fill = 0.12;
  let time = 0;

  return {
    kind: 'coffee',
    update: (dt: number) => {
      time += dt;
      const sp = Math.min(1, dt * 8);
      const lTarget = lidOpen ? 1 : 0;
      if (Math.abs(lidProg - lTarget) > 0.001) {
        lidProg += (lTarget - lidProg) * sp;
        if (Math.abs(lidProg - lTarget) <= 0.002) lidProg = lTarget;
        lidPivot.rotation.x = -lidProg * Math.PI * 0.55;
      }

      const cTarget = carafeOut ? 1 : 0;
      if (Math.abs(carafeProg - cTarget) > 0.001) {
        carafeProg += (cTarget - carafeProg) * sp;
        if (Math.abs(carafeProg - cTarget) <= 0.002) carafeProg = cTarget;
        carafePivot.position.z = 0.018 + carafeProg * 0.13;
        carafePivot.position.y = 0.042 + carafeProg * 0.014;
      }

      if (brewing && !carafeOut) {
        fill = Math.min(1.0, fill + dt * 0.08);
        liquid.scaling.y = fill;
        liquid.position.y = 0.006 + fill * 0.046;
        ledMat.emissiveColor = new Color3(1.0, 0.14, 0.12);
        steamPuffs.forEach((p, idx) => {
          p.setEnabled(true);
          const ph = (time * 0.8 + idx * 0.33) % 1;
          p.position.set(
            -0.055 + Math.sin(time * 2.5 + idx) * 0.014,
            0.165 + ph * 0.12,
            0.03 + Math.cos(time * 2.0 + idx) * 0.01
          );
          const sc = 0.65 + ph * 1.1;
          p.scaling.set(sc, sc, sc);
        });
      } else {
        if (!brewing) ledMat.emissiveColor = new Color3(0.08, 0.02, 0.02);
        for (const p of steamPuffs) {
          if (p.isEnabled()) p.setEnabled(false);
        }
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'top_lid') {
        lidOpen = !lidOpen;
        return {
          msg: `Tampa da cafeteira: ${lidOpen ? 'aberta' : 'fechada'}`,
          sound: 'door',
          flag: lidOpen,
        };
      }
      if (partKey === 'carafe') {
        carafeOut = !carafeOut;
        if (carafeOut && fill > 0.25) {
          fill = Math.max(0.15, fill - 0.12);
          liquid.scaling.y = fill;
          liquid.position.y = 0.006 + fill * 0.046;
        }
        return {
          msg: carafeOut
            ? 'Jarra retirada para servir café!'
            : 'Jarra colocada na base térmica',
          sound: 'drawer',
        };
      }
      brewing = !brewing;
      if (brewing && fill >= 0.99) fill = 0.12;
      return {
        msg: brewing
          ? 'Cafeteira Mondial LIGADA — passando café!'
          : 'Cafeteira Mondial desligada',
        sound: 'coffee',
        flag: brewing,
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 5. ORGANIZADOR BRANCO VAZADO (Clean upright dispenser w/ slot cutouts)
// =========================================================================

export function buildWhiteOrganizerTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  const w = 0.125;
  const h = 0.24;
  const d = 0.26;
  // Side frames + bottom tray
  b.addBox(0, 0.012, 0, w, 0.024, d, '#eef1f5');
  b.addBox(w * 0.5 - 0.008, h * 0.5, -0.01, 0.016, h, d - 0.02, '#f6f8fa');
  b.addBox(-w * 0.5 + 0.008, h * 0.5, -0.01, 0.016, h, d - 0.02, '#f6f8fa');
  b.addBox(0, h * 0.5, -d * 0.5 + 0.01, w, h, 0.016, '#e5eaf0');
  return b.build('tpl_white_slot_organizer', scene, material);
}

export function buildWhiteOrganizerCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  const w = 0.125;
  const h = 0.24;
  const d = 0.26;
  const hw = w * 0.5 - 0.007;
  // Floor deck + raised front curved-style cradle lip
  b.addBox(0, 0.01, 0, w, 0.02, d, '#f2f5f8');
  b.addBox(0, 0.032, d * 0.5 - 0.012, w, 0.034, 0.016, '#f6f8fa');
  // Rear wall
  b.addBox(0, h * 0.5, -d * 0.5 + 0.008, w, h, 0.016, '#e9edf2');
  // Slotted side walls constructed from real crisp ribs leaving open oblong cutout windows!
  [-hw, hw].forEach((sx) => {
    // Top, middle, bottom horizontal rails
    b.addBox(sx, h - 0.012, -0.01, 0.014, 0.024, d - 0.02, '#f6f8fa');
    b.addBox(sx, h * 0.52, -0.01, 0.014, 0.024, d - 0.02, '#f2f5f8');
    // Vertical pillars leaving 2×3 clean cutout slots on each side!
    b.addBox(sx, h * 0.5, -d * 0.5 + 0.018, 0.014, h, 0.022, '#f6f8fa');
    b.addBox(sx, h * 0.5, -0.04, 0.014, h, 0.024, '#f6f8fa');
    b.addBox(sx, h * 0.5, 0.04, 0.014, h, 0.024, '#f6f8fa');
    b.addBox(sx, h * 0.5, d * 0.5 - 0.022, 0.014, h * 0.72, 0.022, '#f6f8fa');
  });
  return b.build('tpl_white_slot_organizer_carcass', scene, material);
}

export function attachWhiteOrganizerParts(
  parent: Mesh,
  scene: Scene,
  uid: string,
  furnitureId: string
): MicrowaveCornerHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  const foilMat = new StandardMaterial(`org_foil_${uid}`, scene);
  foilMat.diffuseColor = new Color3(0.84, 0.87, 0.9);
  foilMat.specularColor = new Color3(0.95, 0.97, 1.0);
  disposables.push(foilMat);

  const filmMat = new StandardMaterial(`org_film_${uid}`, scene);
  filmMat.diffuseColor = new Color3(0.96, 0.94, 0.82);
  filmMat.specularColor = new Color3(0.45, 0.45, 0.45);
  disposables.push(filmMat);

  const rollA = MeshBuilder.CreateCylinder(
    `org_rollA_${uid}`,
    { diameter: 0.056, height: 0.21, tessellation: 14 },
    scene
  );
  rollA.parent = parent;
  rollA.position.set(0, 0.056, 0.0);
  rollA.rotation.x = Math.PI * 0.5;
  rollA.material = foilMat;
  rollA.setEnabled(false);
  tagPickable(rollA, uid, furnitureId, 'org', 'Rolo de Alumínio');
  disposables.push(rollA);

  const rollB = MeshBuilder.CreateCylinder(
    `org_rollB_${uid}`,
    { diameter: 0.052, height: 0.2, tessellation: 14 },
    scene
  );
  rollB.parent = parent;
  rollB.position.set(0, 0.142, -0.01);
  rollB.rotation.x = Math.PI * 0.5;
  rollB.material = filmMat;
  rollB.setEnabled(false);
  tagPickable(rollB, uid, furnitureId, 'org', 'Rolo de Filme');
  disposables.push(rollB);

  let mode = 0; // 0=limpo vazio, 1=alumínio, 2=alumínio + filme
  let nudge = 0;

  return {
    kind: 'organizer',
    update: (dt: number) => {
      if (nudge > 0.001) {
        nudge = Math.max(0, nudge - dt * 6);
        parent.position.y += 0; // keep grounded
        rollA.scaling.y = 1 + nudge * 0.06;
        rollB.scaling.y = 1 + nudge * 0.06;
      }
    },
    interact: () => {
      mode = (mode + 1) % 3;
      rollA.setEnabled(mode >= 1);
      rollB.setEnabled(mode >= 2);
      nudge = 1;
      const msgs = [
        'Organizador branco vazio e limpo',
        'Organizador: rolo de papel alumínio guardado',
        'Organizador: papel alumínio + plástico filme',
      ];
      return { msg: msgs[mode], sound: 'select' };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 6. PILHA DE 3 POTES HERMÉTICOS (Vermelhos c/ Tampa Branca)
// =========================================================================

export function buildRedTupperwareTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  for (let i = 0; i < 3; i++) {
    const y = i * 0.068;
    b.addBox(0, y + 0.026, 0, 0.155, 0.052, 0.135, '#b4343b');
    b.addBox(0, y + 0.059, 0, 0.17, 0.015, 0.15, '#f2f0ec');
  }
  return b.build('tpl_red_tupperware_stack', scene, material);
}

export function buildRedTupperwareCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  // Bottom 2 sealed containers + hollow top container base
  for (let i = 0; i < 2; i++) {
    const y = i * 0.068;
    b.addBox(0, y + 0.026, 0, 0.152, 0.052, 0.132, '#b3323a');
    b.addBox(0, y + 0.054, 0, 0.168, 0.014, 0.148, '#f5f3ef');
    b.addBox(0, y + 0.063, 0, 0.154, 0.008, 0.134, '#e7e4de');
  }
  // Top container hollow walls (so opening top lid shows real inside!)
  const ty = 2 * 0.068;
  b.addBox(0, ty + 0.008, 0, 0.152, 0.012, 0.132, '#8e242a');
  b.addBox(0, ty + 0.028, 0.061, 0.152, 0.048, 0.01, '#b9373f');
  b.addBox(0, ty + 0.028, -0.061, 0.152, 0.048, 0.01, '#b03038');
  b.addBox(0.071, ty + 0.028, 0, 0.01, 0.048, 0.132, '#b5343c');
  b.addBox(-0.071, ty + 0.028, 0, 0.01, 0.048, 0.132, '#b5343c');
  return b.build('tpl_red_tupperware_carcass', scene, material);
}

export function attachRedTupperwareParts(
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  furnitureId: string
): MicrowaveCornerHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  // Hinged top white snap-on lid!
  const lidPivot = new TransformNode(`tup_lid_p_${uid}`, scene);
  lidPivot.parent = parent;
  lidPivot.position.set(0, 2 * 0.068 + 0.054, -0.072);
  disposables.push(lidPivot);

  const lB = new BoxBuilder();
  lB.addBox(0, 0.006, 0.072, 0.168, 0.013, 0.148, '#f6f4f0');
  lB.addBox(0, 0.013, 0.072, 0.15, 0.006, 0.13, '#eae7e1');
  // Corner pull tab
  lB.addBox(0.076, 0.005, 0.146, 0.022, 0.008, 0.016, '#f6f4f0');
  const lidMesh = lB.build(`tup_lid_${uid}`, scene, material);
  lidMesh.parent = lidPivot;
  tagPickable(lidMesh, uid, furnitureId, 'lid', 'Tampa do Pote');
  disposables.push(lidMesh);

  let open = false;
  let prog = 0;

  return {
    kind: 'tupperware',
    update: (dt: number) => {
      const target = open ? 1 : 0;
      if (Math.abs(prog - target) > 0.001) {
        prog += (target - prog) * Math.min(1, dt * 10);
        if (Math.abs(prog - target) <= 0.002) prog = target;
        const e = 1 - Math.pow(1 - prog, 3);
        lidPivot.rotation.x = -e * Math.PI * 0.48;
        lidPivot.position.y = 2 * 0.068 + 0.054 + e * 0.022;
      }
    },
    interact: () => {
      open = !open;
      return {
        msg: open ? 'Tampa do pote aberta!' : 'Pote hermético fechado',
        sound: 'door',
        flag: open,
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 7. VASINHO TRANÇADO C/ ROSAS VERMELHAS E BRANCAS
// =========================================================================

export function buildRoseVaseTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  b.addBox(0, 0.042, 0, 0.12, 0.084, 0.12, '#623c22');
  b.addBox(0, 0.14, 0, 0.19, 0.12, 0.19, '#2e5c2c');
  b.addBox(0.03, 0.19, 0.02, 0.05, 0.05, 0.05, '#9b1c2c');
  b.addBox(-0.04, 0.18, -0.02, 0.05, 0.05, 0.05, '#f2efe9');
  return b.build('tpl_rose_basket_vase', scene, material);
}

export function buildRoseVaseCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  b.addBox(0, 0.002, 0, 0.01, 0.004, 0.01, '#472a18');
  return b.build('tpl_rose_basket_vase_carcass', scene, material);
}

function buildSculptedRose(
  name: string,
  scene: Scene,
  parent: TransformNode,
  pos: Vector3,
  tiltX: number,
  tiltZ: number,
  petalMat: StandardMaterial,
  centerMat: StandardMaterial,
  scale = 1
): Array<{ dispose: () => void }> {
  const out: Array<{ dispose: () => void }> = [];
  const head = new TransformNode(name, scene);
  head.parent = parent;
  head.position.copyFrom(pos);
  head.rotation.set(tiltX, Math.random() * Math.PI * 2, tiltZ);
  head.scaling.set(scale, scale, scale);
  out.push(head);

  const bud = MeshBuilder.CreateSphere(
    `${name}_bud`,
    { diameter: 0.024, segments: 6 },
    scene
  );
  bud.parent = head;
  bud.material = centerMat;
  bud.isPickable = false;
  out.push(bud);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = MeshBuilder.CreateSphere(
      `${name}_p_${i}`,
      { diameterX: 0.03, diameterY: 0.032, diameterZ: 0.012, segments: 6 },
      scene
    );
    petal.parent = head;
    petal.position.set(Math.cos(a) * 0.016, 0.004, Math.sin(a) * 0.016);
    petal.rotation.y = -a + Math.PI * 0.5;
    petal.rotation.x = 0.42;
    petal.material = petalMat;
    petal.isPickable = false;
    out.push(petal);
  }
  return out;
}

export function attachRoseVaseParts(
  parent: Mesh,
  scene: Scene,
  uid: string,
  furnitureId: string
): MicrowaveCornerHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  const spinPivot = new TransformNode(`vase_spin_${uid}`, scene);
  spinPivot.parent = parent;
  disposables.push(spinPivot);

  const wickerTex = createWickerTexture(scene, `vase_wicker_tex_${uid}`);
  const wickerMat = new StandardMaterial(`vase_wicker_mat_${uid}`, scene);
  wickerMat.diffuseTexture = wickerTex;
  wickerMat.specularColor = new Color3(0.08, 0.06, 0.04);
  disposables.push(wickerTex, wickerMat);

  const pot = MeshBuilder.CreateCylinder(
    `vase_pot_${uid}`,
    { diameterTop: 0.125, diameterBottom: 0.105, height: 0.082, tessellation: 18 },
    scene
  );
  pot.parent = spinPivot;
  pot.position.y = 0.041;
  pot.material = wickerMat;
  tagPickable(pot, uid, furnitureId, 'vase', 'Vasinho Trançado');
  disposables.push(pot);

  // Dark moss soil base inside basket
  const soilMat = new StandardMaterial(`vase_soil_${uid}`, scene);
  soilMat.diffuseColor = new Color3(0.16, 0.19, 0.11);
  disposables.push(soilMat);

  const soil = MeshBuilder.CreateCylinder(
    `vase_soil_m_${uid}`,
    { diameter: 0.118, height: 0.014, tessellation: 14 },
    scene
  );
  soil.parent = spinPivot;
  soil.position.y = 0.078;
  soil.material = soilMat;
  soil.isPickable = false;
  disposables.push(soil);

  // Lush foliage leaves + stems
  const leafMat = new StandardMaterial(`vase_leaf_${uid}`, scene);
  leafMat.diffuseColor = new Color3(0.16, 0.34, 0.15);
  leafMat.specularColor = new Color3(0.18, 0.25, 0.16);
  disposables.push(leafMat);

  const stemMat = new StandardMaterial(`vase_stem_${uid}`, scene);
  stemMat.diffuseColor = new Color3(0.14, 0.28, 0.12);
  disposables.push(stemMat);

  const redPetalMat = new StandardMaterial(`vase_red_${uid}`, scene);
  redPetalMat.diffuseColor = new Color3(0.58, 0.07, 0.14);
  redPetalMat.specularColor = new Color3(0.22, 0.08, 0.1);
  disposables.push(redPetalMat);

  const redCoreMat = new StandardMaterial(`vase_redc_${uid}`, scene);
  redCoreMat.diffuseColor = new Color3(0.36, 0.03, 0.07);
  disposables.push(redCoreMat);

  const whitePetalMat = new StandardMaterial(`vase_wh_${uid}`, scene);
  whitePetalMat.diffuseColor = new Color3(0.95, 0.93, 0.88);
  whitePetalMat.specularColor = new Color3(0.25, 0.24, 0.22);
  disposables.push(whitePetalMat);

  const whiteCoreMat = new StandardMaterial(`vase_whc_${uid}`, scene);
  whiteCoreMat.diffuseColor = new Color3(0.88, 0.84, 0.72);
  disposables.push(whiteCoreMat);

  // Ring of lush dark-green leaves radiating around the basket rim
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const leaf = MeshBuilder.CreateSphere(
      `vase_lf_${uid}_${i}`,
      { diameterX: 0.048, diameterY: 0.012, diameterZ: 0.095, segments: 6 },
      scene
    );
    leaf.parent = spinPivot;
    leaf.position.set(
      Math.cos(a) * 0.068,
      0.105 + (i % 2) * 0.024,
      Math.sin(a) * 0.068
    );
    leaf.rotation.y = -a + Math.PI * 0.5;
    leaf.rotation.x = 0.55 - (i % 2) * 0.22;
    leaf.material = leafMat;
    tagPickable(leaf, uid, furnitureId, 'vase', 'Arranjo de Rosas');
    disposables.push(leaf);
  }

  // Rose stems + heads matching photo (crimson red roses + creamy white roses!)
  const roses: Array<{
    pos: Vector3;
    red: boolean;
    tx: number;
    tz: number;
    sc: number;
  }> = [
    { pos: new Vector3(0.01, 0.215, -0.01), red: true, tx: 0.1, tz: -0.08, sc: 1.05 },
    { pos: new Vector3(0.068, 0.175, 0.025), red: true, tx: 0.35, tz: -0.45, sc: 1.0 },
    { pos: new Vector3(-0.072, 0.168, 0.012), red: true, tx: 0.3, tz: 0.52, sc: 0.96 },
    { pos: new Vector3(-0.018, 0.145, 0.068), red: true, tx: 0.52, tz: 0.12, sc: 0.95 },
    { pos: new Vector3(0.036, 0.148, 0.056), red: false, tx: 0.48, tz: -0.25, sc: 1.05 },
    { pos: new Vector3(-0.045, 0.155, -0.048), red: false, tx: -0.42, tz: 0.32, sc: 1.0 },
    { pos: new Vector3(0.028, 0.162, -0.062), red: false, tx: -0.45, tz: -0.22, sc: 0.92 },
  ];

  roses.forEach((r, idx) => {
    const stem = MeshBuilder.CreateTube(
      `vase_st_${uid}_${idx}`,
      {
        path: [new Vector3(r.pos.x * 0.25, 0.08, r.pos.z * 0.25), r.pos],
        radius: 0.0045,
        tessellation: 6,
      },
      scene
    );
    stem.parent = spinPivot;
    stem.material = stemMat;
    stem.isPickable = false;
    disposables.push(stem);

    disposables.push(
      ...buildSculptedRose(
        `vase_rose_${uid}_${idx}`,
        scene,
        spinPivot,
        r.pos,
        r.tx,
        r.tz,
        r.red ? redPetalMat : whitePetalMat,
        r.red ? redCoreMat : whiteCoreMat,
        r.sc
      )
    );
  });

  let targetYaw = 0;
  let curYaw = 0;
  let swayEnergy = 0;
  let t = 0;

  return {
    kind: 'vase',
    update: (dt: number) => {
      t += dt;
      if (Math.abs(curYaw - targetYaw) > 0.001) {
        curYaw += (targetYaw - curYaw) * Math.min(1, dt * 6);
        spinPivot.rotation.y = curYaw;
      }
      if (swayEnergy > 0.002) {
        swayEnergy = Math.max(0, swayEnergy - dt * 1.4);
        spinPivot.rotation.z = Math.sin(t * 9) * swayEnergy * 0.08;
      } else {
        spinPivot.rotation.z = 0;
      }
    },
    interact: () => {
      targetYaw += Math.PI * 0.5;
      swayEnergy = 1;
      return {
        msg: 'Vasinho de rosas girado!',
        sound: 'fabric',
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 8. CONJUNTO COMPLETO MONTADO (Armário + Micro-ondas + Cafeteira + Org + Potes + Rosas)
//    Sem o carrinho de 4 rodinhas! Cada peça continua 100% interativa!
// =========================================================================

interface FullSetPlacement {
  prefix: string;
  id: string;
  pos: [number, number, number];
}

const FULL_SET_LAYOUT: FullSetPlacement[] = [
  { prefix: 'cab', id: MICROWAVE_CABINET_ID, pos: [0, 0, 0] },
  { prefix: 'org', id: WHITE_ORGANIZER_ID, pos: [0.215, 0.48, -0.02] },
  { prefix: 'cof', id: MONDIAL_COFFEE_ID, pos: [-0.155, 0.48, 0.02] },
  { prefix: 'mw', id: SONETTO_MICROWAVE_ID, pos: [0, 0.92, 0.01] },
  { prefix: 'tupL', id: RED_TUPPERWARE_ID, pos: [0.21, 1.28, 0.01] },
  { prefix: 'vase', id: ROSE_VASE_ID, pos: [0, 1.28, -0.01] },
  { prefix: 'tupR', id: RED_TUPPERWARE_ID, pos: [-0.21, 1.28, 0.01] },
];

function buildRawTemplateMesh(
  id: string,
  scene: Scene,
  material: StandardMaterial
): Mesh {
  switch (id) {
    case ROLLING_CART_ID:
      return buildRollingCartTemplateMesh(scene, material);
    case MICROWAVE_CABINET_ID:
      return buildMicrowaveCabinetTemplateMesh(scene, material);
    case SONETTO_MICROWAVE_ID:
      return buildSonettoMicrowaveTemplateMesh(scene, material);
    case MONDIAL_COFFEE_ID:
      return buildMondialCoffeeTemplateMesh(scene, material);
    case WHITE_ORGANIZER_ID:
      return buildWhiteOrganizerTemplateMesh(scene, material);
    case RED_TUPPERWARE_ID:
      return buildRedTupperwareTemplateMesh(scene, material);
    case ROSE_VASE_ID:
    default:
      return buildRoseVaseTemplateMesh(scene, material);
  }
}

function buildFullSetTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const parts: Mesh[] = [];
  for (const item of FULL_SET_LAYOUT) {
    const m = buildRawTemplateMesh(item.id, scene, material);
    m.position.set(item.pos[0], item.pos[1], item.pos[2]);
    m.computeWorldMatrix(true);
    parts.push(m);
  }
  const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, false);
  if (!merged) {
    return buildMicrowaveCabinetTemplateMesh(scene, material);
  }
  merged.name = 'tpl_sonetto_kitchen_set';
  merged.material = material;
  merged.refreshBoundingInfo();
  return merged;
}

function buildFullSetCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  b.addBox(0, 0.002, 0, 0.01, 0.004, 0.01, '#eef1f5');
  return b.build('tpl_sonetto_kitchen_set_carcass', scene, material);
}

function attachFullSetParts(
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  onMicrowaveDone?: (msg: string) => void
): MicrowaveCornerHandle {
  const subRigs = new Map<string, MicrowaveCornerHandle>();
  const disposables: Array<{ dispose: () => void }> = [];

  for (const entry of FULL_SET_LAYOUT) {
    const subMesh = buildCornerCarcassMesh(entry.id, scene, material);
    subMesh.name = `cset_${uid}_${entry.prefix}`;
    subMesh.parent = parent;
    subMesh.position.set(entry.pos[0], entry.pos[1], entry.pos[2]);
    subMesh.receiveShadows = true;
    subMesh.isPickable = true;
    subMesh.metadata = {
      furnitureUid: uid,
      furnitureId: SONETTO_FULL_SET_ID,
      partKey: `${entry.prefix}:body`,
    };
    disposables.push(subMesh);

    const rig = attachSingleCornerParts(
      entry.id,
      subMesh,
      scene,
      material,
      `${uid}_${entry.prefix}`,
      onMicrowaveDone
    );
    subRigs.set(entry.prefix, rig);

    // Re-tag all descendant pickable meshes so clicks route to the exact parent set UID & child sub-rig!
    for (const child of subMesh.getChildMeshes(false)) {
      if (!child.metadata?.furnitureUid) continue;
      const innerKey = (child.metadata.partKey as string | undefined) ?? 'body';
      child.metadata = {
        ...child.metadata,
        furnitureUid: uid,
        furnitureId: SONETTO_FULL_SET_ID,
        partKey: `${entry.prefix}:${innerKey}`,
      };
    }
  }

  return {
    kind: 'cabinet',
    update: (dt: number) => {
      for (const rig of subRigs.values()) rig.update(dt);
    },
    interact: (partKey?: string) => {
      if (!partKey) {
        return subRigs.get('mw')?.interact('door') ?? null;
      }
      const sep = partKey.indexOf(':');
      if (sep === -1) {
        return subRigs.get(partKey)?.interact(undefined) ?? null;
      }
      const prefix = partKey.slice(0, sep);
      const innerKey = partKey.slice(sep + 1);
      const target = subRigs.get(prefix);
      if (!target) return null;
      return target.interact(innerKey === 'body' ? undefined : innerKey);
    },
    dispose: () => {
      for (const rig of subRigs.values()) rig.dispose();
      subRigs.clear();
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// Factory Dispatcher + Crisp 2D Catalog Previews
// =========================================================================

export function buildCornerTemplateMesh(
  id: string,
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const mesh =
    id === SONETTO_FULL_SET_ID
      ? buildFullSetTemplateMesh(scene, material)
      : buildRawTemplateMesh(id, scene, material);
  const s = getCornerScale(id);
  if (s !== 1) {
    mesh.bakeTransformIntoVertices(Matrix.Scaling(s, s, s));
    mesh.refreshBoundingInfo();
  }
  return mesh;
}

export function buildCornerCarcassMesh(
  id: string,
  scene: Scene,
  material: StandardMaterial
): Mesh {
  switch (id) {
    case SONETTO_FULL_SET_ID:
      return buildFullSetCarcassMesh(scene, material);
    case ROLLING_CART_ID:
      return buildRollingCartCarcassMesh(scene, material);
    case MICROWAVE_CABINET_ID:
      return buildMicrowaveCabinetCarcassMesh(scene, material);
    case SONETTO_MICROWAVE_ID:
      return buildSonettoMicrowaveCarcassMesh(scene, material);
    case MONDIAL_COFFEE_ID:
      return buildMondialCoffeeCarcassMesh(scene, material);
    case WHITE_ORGANIZER_ID:
      return buildWhiteOrganizerCarcassMesh(scene, material);
    case RED_TUPPERWARE_ID:
      return buildRedTupperwareCarcassMesh(scene, material);
    case ROSE_VASE_ID:
    default:
      return buildRoseVaseCarcassMesh(scene, material);
  }
}

function attachSingleCornerParts(
  id: string,
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  onMicrowaveDone?: (msg: string) => void
): MicrowaveCornerHandle {
  switch (id) {
    case ROLLING_CART_ID:
      return attachRollingCartParts(parent, scene, uid, id);
    case MICROWAVE_CABINET_ID:
      return attachMicrowaveCabinetParts(parent, scene, material, uid, id);
    case SONETTO_MICROWAVE_ID:
      return attachSonettoMicrowaveParts(
        parent,
        scene,
        material,
        uid,
        id,
        onMicrowaveDone
      );
    case MONDIAL_COFFEE_ID:
      return attachMondialCoffeeParts(parent, scene, uid, id);
    case WHITE_ORGANIZER_ID:
      return attachWhiteOrganizerParts(parent, scene, uid, id);
    case RED_TUPPERWARE_ID:
      return attachRedTupperwareParts(parent, scene, material, uid, id);
    case ROSE_VASE_ID:
    default:
      return attachRoseVaseParts(parent, scene, uid, id);
  }
}

export function attachCornerInteractiveParts(
  id: string,
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  onMicrowaveDone?: (msg: string) => void
): MicrowaveCornerHandle {
  if (id === SONETTO_FULL_SET_ID) {
    return attachFullSetParts(parent, scene, material, uid, onMicrowaveDone);
  }
  return attachSingleCornerParts(id, parent, scene, material, uid, onMicrowaveDone);
}

export function renderCornerPreviewDataUrl(id: string): string {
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

  // Subtle floor shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(30, 102, 100, 5);

  if (id === SONETTO_FULL_SET_ID) {
    // Stacked red containers + rose basket vase on top
    ctx.fillStyle = '#b4343b';
    [46, 98].forEach((x) => {
      [15, 20, 25].forEach((y) => {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x, y, 16, 1.8);
        ctx.fillStyle = '#b4343b';
        ctx.fillRect(x + 1, y + 1.8, 14, 3.2);
      });
    });
    // Rose basket vase centered
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(72, 23, 16, 7);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(80, 19, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.arc(76, 16, 3.2, 0, Math.PI * 2);
    ctx.arc(84, 15, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(80, 20, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Sonetto mirrored microwave
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(42, 30, 76, 24);
    ctx.fillStyle = '#334155';
    ctx.fillRect(45, 33, 46, 18);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(88, 35, 3, 14);
    ctx.beginPath();
    ctx.arc(105, 42, 3.2, 0, Math.PI * 2);
    ctx.arc(105, 49, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Overhanging white cabinet
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(40, 54, 80, 3);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(44, 57, 72, 46);
    // Open niche w/ red runner, white organizer & Mondial coffee maker
    ctx.fillStyle = '#334155';
    ctx.fillRect(47, 58, 66, 20);
    ctx.fillStyle = '#8b2630';
    ctx.fillRect(47, 75, 66, 3);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(50, 62, 10, 14);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(84, 60, 22, 16);
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(87, 63, 4, 9);
    // Lower left door + right 2 wire baskets
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(47, 80, 32, 21);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(74, 87, 2.5, 8);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(81, 80, 32, 21);
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(83, 82, 28, 7);
    ctx.strokeRect(83, 92, 28, 7);

    // Badge
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    ctx.fillRect(6, 5, 58, 13);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 8px sans-serif';
    ctx.fillText('COMPLETO', 10, 14);
    return c.toDataURL('image/png');
  }

  if (id === ROLLING_CART_ID) {
    // Steel corner poles
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(52, 22, 4, 78);
    ctx.fillRect(104, 22, 4, 78);
    // 4 perforated white trays
    [22, 44, 66, 88].forEach((y) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(48, y, 64, 11);
      ctx.fillStyle = '#64748b';
      for (let x = 55; x < 105; x += 9) ctx.fillRect(x, y + 6, 5, 2.5);
    });
    // Black caster wheels
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(54, 102, 5, 0, Math.PI * 2);
    ctx.arc(106, 102, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === MICROWAVE_CABINET_ID) {
    // Overhanging white top
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(36, 18, 88, 6);
    // Body + open niche
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(40, 24, 80, 78);
    ctx.fillStyle = '#334155';
    ctx.fillRect(44, 26, 72, 34);
    // Red runner inside niche
    ctx.fillStyle = '#8b2630';
    ctx.fillRect(44, 55, 72, 5);
    // Left closed white door + silver handle
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(44, 63, 35, 36);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(73, 74, 3, 14);
    // Right 2 white wire baskets
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(82, 63, 34, 36);
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 2;
    ctx.strokeRect(84, 67, 30, 12);
    ctx.strokeRect(84, 83, 30, 12);
  } else if (id === SONETTO_MICROWAVE_ID) {
    // Brushed silver body
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath();
    ctx.roundRect(22, 30, 116, 66, 4);
    ctx.fill();
    // Red runner mat on top
    ctx.fillStyle = '#8b2630';
    ctx.fillRect(28, 26, 104, 5);
    // Mirror glass door
    const g = ctx.createLinearGradient(28, 36, 100, 90);
    g.addColorStop(0, '#334155');
    g.addColorStop(0.45, '#64748b');
    g.addColorStop(1, '#1e293b');
    ctx.fillStyle = g;
    ctx.fillRect(28, 36, 72, 54);
    // Curved silver handle
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(94, 42, 6, 42);
    // Panel logo + 2 dials
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 7px sans-serif';
    ctx.fillText('Sonetto', 105, 42);
    ctx.beginPath();
    ctx.arc(119, 64, 7.5, 0, Math.PI * 2);
    ctx.arc(119, 82, 7.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === MONDIAL_COFFEE_ID) {
    // Black base
    ctx.fillStyle = '#18181b';
    ctx.fillRect(42, 86, 76, 14);
    // Water reservoir tower + blue gauge
    ctx.fillRect(46, 28, 32, 60);
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(54, 38, 12, 36);
    // Red power switch
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(56, 80, 9, 5);
    // Glass carafe w/ dark coffee
    ctx.fillStyle = 'rgba(226,232,240,0.45)';
    ctx.fillRect(82, 52, 30, 34);
    ctx.fillStyle = '#3b1d0e';
    ctx.fillRect(84, 64, 26, 20);
    // Top brew head
    ctx.fillStyle = '#09090b';
    ctx.fillRect(46, 24, 68, 22);
  } else if (id === WHITE_ORGANIZER_ID) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(56, 24, 48, 76);
    ctx.fillStyle = '#334155';
    [34, 52, 70].forEach((y) => {
      ctx.beginPath();
      ctx.roundRect(64, y, 12, 12, 3);
      ctx.roundRect(84, y, 12, 12, 3);
      ctx.fill();
    });
  } else if (id === RED_TUPPERWARE_ID) {
    [24, 48, 72].forEach((y) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(48, y, 64, 6);
      ctx.fillStyle = '#b4343b';
      ctx.fillRect(52, y + 6, 56, 17);
    });
  } else {
    // Rose basket vase
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(56, 68, 48, 32);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(80, 56, 32, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    // Red & white roses
    ctx.fillStyle = '#9f1239';
    [[64, 48], [80, 36], [96, 50]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#f8fafc';
    [[70, 56], [90, 56]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Crisp interactive badge
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 62, 13);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('INTERATIVO', 10, 14);

  return c.toDataURL('image/png');
}
