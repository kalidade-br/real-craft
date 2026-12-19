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

export const WANKE_WASHER_ID = 'wanke_washer';
export const TOOL_STOOL_BOX_ID = 'tool_stool_box';

export const LAUNDRY_CORNER_IDS = new Set<string>([
  WANKE_WASHER_ID,
  TOOL_STOOL_BOX_ID,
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
        shade: 1.04,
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

export interface LaundryCornerHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'washer' | 'lid' | 'snap' | 'tool' | 'knob' | 'box';
    flag?: boolean;
  } | null;
  dispose: () => void;
}

// =========================================================================
// Procedural Textures
// =========================================================================

function createEnergyLabelTexture(scene: Scene, name: string): DynamicTexture {
  const w = 128;
  const h = 192;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Blue PROCEL/INMETRO header
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(4, 4, w - 8, 28);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('ENERGIA', 34, 23);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('Mais eficiente', 12, 46);

  // Classic A-E efficiency bars
  const bars = [
    { y: 54, w: 38, col: '#15803d', ltr: 'A' },
    { y: 72, w: 50, col: '#65a30d', ltr: 'B' },
    { y: 90, w: 62, col: '#eab308', ltr: 'C' },
    { y: 108, w: 74, col: '#f97316', ltr: 'D' },
    { y: 126, w: 86, col: '#dc2626', ltr: 'E' },
  ];
  for (const b of bars) {
    ctx.fillStyle = b.col;
    ctx.fillRect(10, b.y, b.w, 13);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText(b.ltr, 14, b.y + 10);
  }
  // Black Class A arrow marker on right
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(94, 54, 22, 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('A', 102, 64);

  ctx.fillStyle = '#64748b';
  ctx.fillRect(12, 152, w - 24, 2);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('Consumo: 0,12 kWh', 16, 168);
  ctx.fillText('Lavagem Classe A', 18, 180);

  tex.update();
  return tex;
}

function createWankePanelTexture(scene: Scene, name: string): DynamicTexture {
  const w = 320;
  const h = 72;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#44484f');
  grad.addColorStop(0.5, '#2c2f35');
  grad.addColorStop(1, '#1f2227');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(200,210,220,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Silver "wanke" logo on left
  ctx.fillStyle = '#dce2e8';
  ctx.font = 'italic bold 22px sans-serif';
  ctx.fillText('wanke', 16, 43);

  // Program dots around center dial (cx = 160, cy = 36)
  ctx.strokeStyle = 'rgba(220,226,232,0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.78 + (i / 5) * Math.PI * 1.56;
    ctx.beginPath();
    ctx.moveTo(160 + Math.cos(a) * 20, 36 + Math.sin(a) * 20);
    ctx.lineTo(160 + Math.cos(a) * 27, 36 + Math.sin(a) * 27);
    ctx.stroke();
  }

  // Labels on right side
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText('SUAVE • NORMAL', 208, 28);
  ctx.fillText('PESADO • MOLHO', 208, 44);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('ENXÁGUE', 228, 58);

  tex.update();
  return tex;
}

function createCardboardBoxFrontTexture(
  scene: Scene,
  name: string,
  sideOnly = false
): DynamicTexture {
  const w = 256;
  const h = 192;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  // Clean white/light-kraft appliance retail box matching the photo
  ctx.fillStyle = sideOnly ? '#dcd3c4' : '#e6dfd2';
  ctx.fillRect(0, 0, w, h);

  // Subtle corrugated cardboard border wear accents
  ctx.fillStyle = '#9c7852';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 8, w, 8);
  ctx.fillStyle = 'rgba(130,95,62,0.16)';
  for (let x = 0; x < w; x += 12) ctx.fillRect(x, 0, 2, h);

  if (sideOnly) {
    // Bold vertical/horizontal MONDIAL side print matching photo!
    ctx.fillStyle = '#181a1f';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MONDIAL', w / 2, 92);
    ctx.fillStyle = '#4b5563';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('AIR FRYER', w / 2, 118);
    ctx.fillStyle = '#9c7852';
    ctx.fillRect(54, 132, w - 108, 5);
    ctx.textAlign = 'left';
  } else {
    // Front stylized appliance graphic + category badges
    ctx.fillStyle = '#1e2228';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('MONDIAL', 16, 36);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('FERRAMENTAS / DIVERSOS', 16, 54);

    // Subtle dark air-fryer silhouette illustration printed on box
    ctx.fillStyle = '#252930';
    ctx.beginPath();
    ctx.roundRect(118, 66, 98, 98, 18);
    ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(130, 108, 74, 22);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(156, 122, 22, 34);

    // Left feature squares
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    [76, 108, 140].forEach((y) => {
      ctx.strokeRect(18, y, 24, 24);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(22, y + 6, 16, 12);
    });
  }

  tex.update();
  return tex;
}

function createCardboardFlapTexture(scene: Scene, name: string): DynamicTexture {
  const w = 192;
  const h = 96;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = '#b48a60';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(72,48,26,0.18)';
  for (let x = 0; x < w; x += 6) ctx.fillRect(x, 0, 2, h);
  ctx.fillStyle = 'rgba(255,245,230,0.18)';
  ctx.fillRect(0, 0, w, 6);
  tex.update();
  return tex;
}

// =========================================================================
// 1. TANQUINHO MÁQUINA DE LAVAR WANKE (Grande, mas nem tanto: 0.62×1.00×0.58m)
// =========================================================================

const WW = 0.62;
const WH = 1.0;
const WD = 0.58;

export function buildWankeWasherTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  // Chamfered silhouette for ghost preview / accurate collision bounds
  b.addBox(0, 0.48, 0, WW, 0.96, WD * 0.92, '#eef1f5');
  b.addBox(0, 0.97, -0.2, WW * 0.88, 0.06, 0.14, '#32363d');
  return b.build('tpl_wanke_washer', scene, material);
}

export function buildWankeWasherCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  // Minimal base rim anchor; glossy chamfered white outer tub attaches in attachWankeWasherParts
  b.addBox(0, 0.015, 0, WW * 0.82, 0.03, WD * 0.82, '#d5dbe2');
  return b.build('tpl_wanke_washer_carcass', scene, material);
}

export function attachWankeWasherParts(
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  furnitureId: string
): LaundryCornerHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  const whitePolyMat = new StandardMaterial(`wk_white_${uid}`, scene);
  whitePolyMat.diffuseColor = new Color3(0.95, 0.96, 0.98);
  whitePolyMat.specularColor = new Color3(0.55, 0.58, 0.62);
  whitePolyMat.specularPower = 48;
  disposables.push(whitePolyMat);

  const whiteRimMat = new StandardMaterial(`wk_rim_${uid}`, scene);
  whiteRimMat.diffuseColor = new Color3(0.92, 0.94, 0.96);
  whiteRimMat.specularColor = new Color3(0.45, 0.48, 0.52);
  disposables.push(whiteRimMat);

  const innerTubMat = new StandardMaterial(`wk_tub_${uid}`, scene);
  innerTubMat.diffuseColor = new Color3(0.84, 0.87, 0.9);
  innerTubMat.specularColor = new Color3(0.25, 0.28, 0.32);
  disposables.push(innerTubMat);

  const darkTrimMat = new StandardMaterial(`wk_dark_${uid}`, scene);
  darkTrimMat.diffuseColor = new Color3(0.14, 0.16, 0.19);
  darkTrimMat.specularColor = new Color3(0.4, 0.44, 0.48);
  disposables.push(darkTrimMat);

  const smokeLidMat = new StandardMaterial(`wk_lid_smoke_${uid}`, scene);
  smokeLidMat.diffuseColor = new Color3(0.08, 0.09, 0.12);
  smokeLidMat.specularColor = new Color3(0.88, 0.92, 0.98);
  smokeLidMat.specularPower = 72;
  smokeLidMat.alpha = 0.84;
  disposables.push(smokeLidMat);

  const shakerNode = new TransformNode(`wk_shake_${uid}`, scene);
  shakerNode.parent = parent;
  disposables.push(shakerNode);

  // Subtle recessed dark base feet skirt
  const baseSkirt = MeshBuilder.CreateCylinder(
    `wk_base_${uid}`,
    { diameterTop: 0.58, diameterBottom: 0.53, height: 0.055, tessellation: 8 },
    scene
  );
  baseSkirt.parent = shakerNode;
  baseSkirt.position.y = 0.028;
  baseSkirt.rotation.y = Math.PI / 8;
  baseSkirt.scaling.set(1.06, 1, 0.98);
  baseSkirt.material = whiteRimMat;
  tagPickable(baseSkirt, uid, furnitureId, 'body', 'Tanquinho Wanke');
  disposables.push(baseSkirt);

  // Lower hollow chamfered polymer cabinet walls (built around real open top tub!)
  const bodyB = new BoxBuilder();
  const bodyH = 0.86;
  const bodyY = 0.48;
  // Wide front, back, left & right outer panels + 4 diagonal corner chamfers simulated cleanly!
  bodyB.addBox(0, bodyY, WD * 0.5 - 0.055, WW - 0.12, bodyH, 0.06, '#f6f8fa'); // front
  bodyB.addBox(0, bodyY, -WD * 0.5 + 0.055, WW - 0.12, bodyH, 0.06, '#edf1f5'); // back
  bodyB.addBox(WW * 0.5 - 0.055, bodyY, 0, 0.06, bodyH, WD - 0.14, '#f1f4f8'); // left
  bodyB.addBox(-WW * 0.5 + 0.055, bodyY, 0, 0.06, bodyH, WD - 0.14, '#f1f4f8'); // right
  // Inner solid lower tub bottom deck
  bodyB.addBox(0, 0.36, 0.02, WW - 0.14, 0.06, WD - 0.16, '#cfd6df');
  // Lower front skirt plinth indentation (subtle horizontal contour line visible in photo!)
  bodyB.addBox(0, 0.18, WD * 0.5 - 0.048, WW - 0.14, 0.25, 0.04, '#edf1f5');
  const bodyMesh = bodyB.build(`wk_body_${uid}`, scene, material);
  bodyMesh.parent = shakerNode;
  tagPickable(bodyMesh, uid, furnitureId, 'body', 'Ligar / Pausar Lavagem');
  disposables.push(bodyMesh);

  // 4 Smooth rounded vertical corner pillars giving the iconic Wanke chamfered silhouette!
  const cornerCoords: Array<[number, number]> = [
    [WW * 0.5 - 0.065, WD * 0.5 - 0.065],
    [-WW * 0.5 + 0.065, WD * 0.5 - 0.065],
    [WW * 0.5 - 0.065, -WD * 0.5 + 0.065],
    [-WW * 0.5 + 0.065, -WD * 0.5 + 0.065],
  ];
  cornerCoords.forEach(([cx, cz], i) => {
    const col = MeshBuilder.CreateCylinder(
      `wk_col_${uid}_${i}`,
      { diameterTop: 0.14, diameterBottom: 0.11, height: 0.9, tessellation: 12 },
      scene
    );
    col.parent = shakerNode;
    col.position.set(cx, 0.49, cz);
    col.material = whitePolyMat;
    tagPickable(col, uid, furnitureId, 'body', 'Ligar / Pausar Lavagem');
    disposables.push(col);
  });

  // Top molded white rim collar surrounding the recessed smoked lid opening
  const rimB = new BoxBuilder();
  rimB.addBox(0, 0.925, WD * 0.5 - 0.055, WW - 0.08, 0.05, 0.085, '#f8fafc'); // front lip
  rimB.addBox(0, 0.935, -WD * 0.5 + 0.095, WW - 0.08, 0.075, 0.16, '#f6f8fa'); // rear control deck
  rimB.addBox(WW * 0.5 - 0.055, 0.93, 0.0, 0.085, 0.06, WD - 0.09, '#f6f8fa'); // left shoulder
  rimB.addBox(-WW * 0.5 + 0.055, 0.93, 0.0, 0.085, 0.06, WD - 0.09, '#f6f8fa'); // right shoulder
  const rimMesh = rimB.build(`wk_rim_${uid}`, scene, material);
  rimMesh.parent = shakerNode;
  tagPickable(rimMesh, uid, furnitureId, 'body', 'Tanquinho Wanke');
  disposables.push(rimMesh);

  // Left upper PROCEL / INMETRO Class A Energy Sticker (+X side facing front-left!)
  const stickerTex = createEnergyLabelTexture(scene, `wk_stk_tex_${uid}`);
  const stickerMat = new StandardMaterial(`wk_stk_mat_${uid}`, scene);
  stickerMat.diffuseTexture = stickerTex;
  disposables.push(stickerTex, stickerMat);

  const sticker = MeshBuilder.CreatePlane(
    `wk_sticker_${uid}`,
    { width: 0.115, height: 0.175 },
    scene
  );
  sticker.parent = shakerNode;
  sticker.position.set(WW * 0.5 - 0.023, 0.72, 0.12);
  sticker.rotation.y = -Math.PI * 0.5;
  sticker.material = stickerMat;
  sticker.isPickable = false;
  disposables.push(sticker);

  // Rear dark brushed control strip panel ("wanke") + rotary program dial
  const panelTex = createWankePanelTexture(scene, `wk_pan_tex_${uid}`);
  const panelMat = new StandardMaterial(`wk_pan_mat_${uid}`, scene);
  panelMat.diffuseTexture = panelTex;
  panelMat.specularColor = new Color3(0.45, 0.48, 0.52);
  disposables.push(panelTex, panelMat);

  const panel = MeshBuilder.CreatePlane(
    `wk_panel_${uid}`,
    { width: 0.36, height: 0.082 },
    scene
  );
  panel.parent = shakerNode;
  panel.position.set(0, 0.975, -0.195);
  panel.rotation.x = Math.PI * 0.44;
  panel.rotation.y = Math.PI;
  panel.material = panelMat;
  tagPickable(panel, uid, furnitureId, 'dial', 'Painel de Programas Wanke');
  disposables.push(panel);

  // Clickable black rotary selector knob centered on control panel
  const dialPivot = new TransformNode(`wk_dial_p_${uid}`, scene);
  dialPivot.parent = shakerNode;
  dialPivot.position.set(0, 0.992, -0.195);
  dialPivot.rotation.x = -0.18;
  disposables.push(dialPivot);

  const knob = MeshBuilder.CreateCylinder(
    `wk_knob_${uid}`,
    { diameter: 0.056, height: 0.028, tessellation: 18 },
    scene
  );
  knob.parent = dialPivot;
  knob.material = darkTrimMat;
  tagPickable(knob, uid, furnitureId, 'dial', 'Seletor de Programas');
  disposables.push(knob);

  const knobBar = MeshBuilder.CreateBox(
    `wk_kbar_${uid}`,
    { width: 0.012, height: 0.032, depth: 0.052 },
    scene
  );
  knobBar.parent = dialPivot;
  knobBar.position.y = 0.008;
  knobBar.material = whitePolyMat;
  tagPickable(knobBar, uid, furnitureId, 'dial', 'Seletor de Programas');
  disposables.push(knobBar);

  // Interior hollow lint filter cup (filtro pega-fiapos)
  const filter = MeshBuilder.CreateBox(
    `wk_filter_${uid}`,
    { width: 0.04, height: 0.14, depth: 0.07 },
    scene
  );
  filter.parent = shakerNode;
  filter.position.set(-0.2, 0.68, 0.04);
  filter.material = innerTubMat;
  filter.isPickable = false;
  disposables.push(filter);

  // Interior radial turbine agitator (batedor) at bottom of tub!
  const agitatorPivot = new TransformNode(`wk_agit_${uid}`, scene);
  agitatorPivot.parent = shakerNode;
  agitatorPivot.position.set(0, 0.405, 0.025);
  disposables.push(agitatorPivot);

  const agDisc = MeshBuilder.CreateCylinder(
    `wk_agdisc_${uid}`,
    { diameter: 0.28, height: 0.026, tessellation: 20 },
    scene
  );
  agDisc.parent = agitatorPivot;
  agDisc.material = innerTubMat;
  tagPickable(agDisc, uid, furnitureId, 'body', 'Batedor / Iniciar Lavagem');
  disposables.push(agDisc);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const fin = MeshBuilder.CreateBox(
      `wk_fin_${uid}_${i}`,
      { width: 0.02, height: 0.03, depth: 0.12 },
      scene
    );
    fin.parent = agitatorPivot;
    fin.position.set(Math.cos(a) * 0.07, 0.018, Math.sin(a) * 0.07);
    fin.rotation.y = -a + Math.PI * 0.5;
    fin.material = whiteRimMat;
    fin.isPickable = false;
    disposables.push(fin);
  }

  // Translucent soapy swirling water surface + animated white foam bubbles!
  const waterMat = new StandardMaterial(`wk_water_${uid}`, scene);
  waterMat.diffuseColor = new Color3(0.45, 0.78, 0.96);
  waterMat.specularColor = new Color3(0.9, 0.96, 1.0);
  waterMat.alpha = 0.62;
  disposables.push(waterMat);

  const water = MeshBuilder.CreateCylinder(
    `wk_water_m_${uid}`,
    { diameter: 0.44, height: 0.012, tessellation: 20 },
    scene
  );
  water.parent = shakerNode;
  water.position.set(0, 0.42, 0.025);
  water.material = waterMat;
  water.isPickable = false;
  water.setEnabled(false);
  disposables.push(water);

  const foamMat = new StandardMaterial(`wk_foam_${uid}`, scene);
  foamMat.diffuseColor = new Color3(0.96, 0.98, 1.0);
  foamMat.emissiveColor = new Color3(0.25, 0.28, 0.3);
  foamMat.alpha = 0.85;
  disposables.push(foamMat);

  const bubbles: Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const bb = MeshBuilder.CreateSphere(
      `wk_bub_${uid}_${i}`,
      { diameter: 0.048 + (i % 3) * 0.018, segments: 6 },
      scene
    );
    bb.parent = shakerNode;
    bb.material = foamMat;
    bb.isPickable = false;
    bb.setEnabled(false);
    bubbles.push(bb);
    disposables.push(bb);
  }

  // Rear drain hose tucked neatly against back panel
  const hosePath = [
    new Vector3(-0.18, 0.14, -WD * 0.5 + 0.02),
    new Vector3(-0.22, 0.36, -WD * 0.5 - 0.02),
    new Vector3(-0.22, 0.62, -WD * 0.5 - 0.02),
    new Vector3(-0.18, 0.72, -WD * 0.5 + 0.01),
  ];
  const hose = MeshBuilder.CreateTube(
    `wk_hose_${uid}`,
    { path: hosePath, radius: 0.016, tessellation: 8, cap: Mesh.CAP_ALL },
    scene
  );
  hose.parent = shakerNode;
  hose.material = innerTubMat;
  hose.isPickable = false;
  disposables.push(hose);

  // Hinged DARK SMOKED TRANSLUCENT TOP LID (rear hinged at z = -0.13)
  const lidPivot = new TransformNode(`wk_lid_p_${uid}`, scene);
  lidPivot.parent = shakerNode;
  lidPivot.position.set(0, 0.955, -0.135);
  disposables.push(lidPivot);

  const lidBase = MeshBuilder.CreateBox(
    `wk_lid_${uid}`,
    { width: 0.45, height: 0.026, depth: 0.35 },
    scene
  );
  lidBase.parent = lidPivot;
  lidBase.position.set(0, 0.008, 0.175);
  lidBase.material = smokeLidMat;
  tagPickable(lidBase, uid, furnitureId, 'lid', 'Tampa Fumê do Tanquinho');
  disposables.push(lidBase);

  // Raised smooth dome bezel on top lid matching the photo's dark lid contour
  const lidDome = MeshBuilder.CreateBox(
    `wk_lid_dome_${uid}`,
    { width: 0.36, height: 0.022, depth: 0.25 },
    scene
  );
  lidDome.parent = lidPivot;
  lidDome.position.set(0, 0.024, 0.175);
  lidDome.material = darkTrimMat;
  tagPickable(lidDome, uid, furnitureId, 'lid', 'Tampa Fumê do Tanquinho');
  disposables.push(lidDome);

  // Front handle grip recess on lid
  const lidGrip = MeshBuilder.CreateBox(
    `wk_lid_grip_${uid}`,
    { width: 0.14, height: 0.012, depth: 0.026 },
    scene
  );
  lidGrip.parent = lidPivot;
  lidGrip.position.set(0, 0.026, 0.33);
  lidGrip.material = whiteRimMat;
  tagPickable(lidGrip, uid, furnitureId, 'lid', 'Abrir Tampa');
  disposables.push(lidGrip);

  const programs = ['Desligado', 'Suave', 'Normal', 'Pesado', 'Enxágue'];
  let progIdx = 0;
  let lidOpen = false;
  let lidProg = 0;
  let waterLevel = 0;
  let t = 0;

  return {
    update: (dt: number) => {
      t += dt;
      const sp = Math.min(1, dt * 8.5);
      const lTarget = lidOpen ? 1 : 0;
      if (Math.abs(lidProg - lTarget) > 0.001) {
        lidProg += (lTarget - lidProg) * sp;
        if (Math.abs(lidProg - lTarget) <= 0.002) lidProg = lTarget;
        const e = 1 - Math.pow(1 - lidProg, 3);
        lidPivot.rotation.x = -e * Math.PI * 0.56;
      }

      const running = progIdx > 0;
      const targetWater = running ? 1 : 0;
      waterLevel += (targetWater - waterLevel) * Math.min(1, dt * 2.2);

      if (waterLevel > 0.02) {
        water.setEnabled(true);
        water.position.y = 0.42 + waterLevel * 0.34;
        const spinSpeed =
          progIdx === 1 ? 2.2 : progIdx === 2 ? 3.6 : progIdx === 3 ? 5.2 : 4.2;
        if (running) {
          // Authentic alternating tanquinho agitator motion!
          agitatorPivot.rotation.y += Math.sin(t * 2.6) * spinSpeed * dt;
          shakerNode.position.x = Math.sin(t * 36) * 0.0018;
          shakerNode.position.z = Math.cos(t * 31) * 0.0018;
        }
        bubbles.forEach((bb, i) => {
          bb.setEnabled(true);
          const a = (i / bubbles.length) * Math.PI * 2 + t * (running ? 1.8 : 0.25);
          const r = 0.08 + (i % 3) * 0.055;
          bb.position.set(
            Math.cos(a) * r,
            water.position.y + 0.012 + Math.sin(t * 4 + i) * 0.006,
            0.025 + Math.sin(a) * r
          );
        });
      } else {
        if (water.isEnabled()) water.setEnabled(false);
        for (const bb of bubbles) {
          if (bb.isEnabled()) bb.setEnabled(false);
        }
        shakerNode.position.x = 0;
        shakerNode.position.z = 0;
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'lid') {
        lidOpen = !lidOpen;
        return {
          msg: `Tampa do tanquinho: ${lidOpen ? 'aberta' : 'fechada'}`,
          sound: 'lid',
          flag: lidOpen,
        };
      }
      if (partKey === 'dial') {
        progIdx = (progIdx + 1) % programs.length;
        dialPivot.rotation.y = (progIdx / programs.length) * Math.PI * 1.6 - 0.8;
        return {
          msg:
            progIdx === 0
              ? 'Tanquinho Wanke DESLIGADO (escoando água)'
              : `Programa: ${programs[progIdx]} — lavando!`,
          sound: progIdx === 0 ? 'washer' : 'knob',
          flag: progIdx > 0,
        };
      }
      // Body / tub click starts/stops Normal wash for instant fun!
      progIdx = progIdx === 0 ? 2 : 0;
      dialPivot.rotation.y = (progIdx / programs.length) * Math.PI * 1.6 - 0.8;
      return {
        msg:
          progIdx > 0
            ? 'Tanquinho Wanke LIGADO (Modo Normal — água e espuma!)'
            : 'Tanquinho Wanke DESLIGADO',
        sound: 'washer',
        flag: progIdx > 0,
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2. BANQUINHO PRETO C/ CAIXA DE FERRAMENTAS CHEIA (0.46×0.78×0.40m)
// =========================================================================

export function buildToolStoolBoxTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  // Stool silhouette + open cardboard box + toolbox silhouette
  b.addBox(0, 0.21, 0, 0.42, 0.42, 0.38, '#1b1d22');
  b.addBox(0, 0.56, 0, 0.4, 0.3, 0.34, '#d8cfc0');
  b.addBox(0, 0.72, 0, 0.34, 0.08, 0.24, '#5a6068');
  return b.build('tpl_tool_stool_box', scene, material);
}

export function buildToolStoolBoxCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new BoxBuilder();
  const stoolTopY = 0.41;

  // === STURDY BLACK MOLDED PLASTIC STOOL (Banquinho Preto) ===
  b.addBox(0, stoolTopY - 0.018, 0, 0.35, 0.036, 0.33, '#17191e');
  b.addBox(0, stoolTopY - 0.044, 0, 0.31, 0.022, 0.29, '#22252b');
  // 4 reinforced black legs
  const lx = 0.145;
  const lz = 0.135;
  for (const sx of [-lx, lx]) {
    for (const sz of [-lz, lz]) {
      b.addBox(sx, stoolTopY * 0.5 - 0.01, sz, 0.052, stoolTopY - 0.02, 0.052, '#14161a');
      // Slightly wider foot pads
      b.addBox(sx * 1.04, 0.014, sz * 1.04, 0.06, 0.028, 0.06, '#0f1114');
    }
  }
  // Horizontal brace stretchers around all 4 sides
  b.addBox(0, 0.14, lz, 0.28, 0.032, 0.028, '#1d2026');
  b.addBox(0, 0.14, -lz, 0.28, 0.032, 0.028, '#1d2026');
  b.addBox(lx, 0.14, 0, 0.028, 0.032, 0.26, '#1d2026');
  b.addBox(-lx, 0.14, 0, 0.028, 0.032, 0.26, '#1d2026');

  // === CARDBOARD BOX BASE SHELL (Hollow inside on top of stool!) ===
  const boxH = 0.26;
  const boxW = 0.39;
  const boxD = 0.33;
  const by = stoolTopY;
  // Floor
  b.addBox(0, by + 0.008, 0, boxW, 0.016, boxD, '#b0865c');
  // Inner walls
  b.addBox(0, by + boxH * 0.5, boxD * 0.5 - 0.008, boxW, boxH, 0.014, '#c49c73');
  b.addBox(0, by + boxH * 0.5, -boxD * 0.5 + 0.008, boxW, boxH, 0.014, '#be956d');
  b.addBox(boxW * 0.5 - 0.008, by + boxH * 0.5, 0, 0.014, boxH, boxD, '#ba9068');
  b.addBox(-boxW * 0.5 + 0.008, by + boxH * 0.5, 0, 0.014, boxH, boxD, '#ba9068');

  // === GREY HARD-SHELL TOOLBOX BASE (sitting packed inside the cardboard box!) ===
  b.addBox(0.01, by + 0.115, 0.01, 0.32, 0.19, 0.21, '#585e67');
  // Hollow dark interior floor inside toolbox
  b.addBox(0.01, by + 0.16, 0.01, 0.29, 0.11, 0.18, '#282c32');

  return b.build('tpl_tool_stool_box_carcass', scene, material);
}

export function attachToolStoolBoxParts(
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  furnitureId: string
): LaundryCornerHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const by = 0.41;
  const boxH = 0.26;
  const boxW = 0.39;
  const boxD = 0.33;

  // Printed retail box graphics on outer front & side panels ("MONDIAL")
  const frontTex = createCardboardBoxFrontTexture(scene, `tsb_front_tex_${uid}`, false);
  const frontMat = new StandardMaterial(`tsb_front_mat_${uid}`, scene);
  frontMat.diffuseTexture = frontTex;
  disposables.push(frontTex, frontMat);

  const sideTex = createCardboardBoxFrontTexture(scene, `tsb_side_tex_${uid}`, true);
  const sideMat = new StandardMaterial(`tsb_side_mat_${uid}`, scene);
  sideMat.diffuseTexture = sideTex;
  disposables.push(sideTex, sideMat);

  const flapTex = createCardboardFlapTexture(scene, `tsb_flap_tex_${uid}`);
  const flapMat = new StandardMaterial(`tsb_flap_mat_${uid}`, scene);
  flapMat.diffuseTexture = flapTex;
  flapMat.backFaceCulling = false;
  disposables.push(flapTex, flapMat);

  const frontP = MeshBuilder.CreatePlane(
    `tsb_front_p_${uid}`,
    { width: boxW, height: boxH },
    scene
  );
  frontP.parent = parent;
  frontP.position.set(0, by + boxH * 0.5, boxD * 0.5 + 0.002);
  frontP.rotation.y = Math.PI;
  frontP.material = frontMat;
  tagPickable(frontP, uid, furnitureId, 'box_flap', 'Caixa de Papelão');
  disposables.push(frontP);

  const rightP = MeshBuilder.CreatePlane(
    `tsb_right_p_${uid}`,
    { width: boxD, height: boxH },
    scene
  );
  rightP.parent = parent;
  rightP.position.set(-boxW * 0.5 - 0.002, by + boxH * 0.5, 0);
  rightP.rotation.y = Math.PI * 0.5;
  rightP.material = sideMat;
  tagPickable(rightP, uid, furnitureId, 'box_flap', 'Caixa de Papelão');
  disposables.push(rightP);

  const leftP = MeshBuilder.CreatePlane(
    `tsb_left_p_${uid}`,
    { width: boxD, height: boxH },
    scene
  );
  leftP.parent = parent;
  leftP.position.set(boxW * 0.5 + 0.002, by + boxH * 0.5, 0);
  leftP.rotation.y = -Math.PI * 0.5;
  leftP.material = sideMat;
  tagPickable(leftP, uid, furnitureId, 'box_flap', 'Caixa de Papelão');
  disposables.push(leftP);

  // Open folded cardboard top flaps (interactive rear/front flaps!)
  const fFlapPivot = new TransformNode(`tsb_fflap_p_${uid}`, scene);
  fFlapPivot.parent = parent;
  fFlapPivot.position.set(0, by + boxH, boxD * 0.5);
  fFlapPivot.rotation.x = 1.65;
  disposables.push(fFlapPivot);

  const fFlap = MeshBuilder.CreateBox(
    `tsb_fflap_${uid}`,
    { width: boxW - 0.02, height: 0.008, depth: 0.14 },
    scene
  );
  fFlap.parent = fFlapPivot;
  fFlap.position.set(0, 0, 0.07);
  fFlap.material = flapMat;
  tagPickable(fFlap, uid, furnitureId, 'box_flap', 'Aba da Caixa');
  disposables.push(fFlap);

  const rFlapPivot = new TransformNode(`tsb_rflap_p_${uid}`, scene);
  rFlapPivot.parent = parent;
  rFlapPivot.position.set(0, by + boxH, -boxD * 0.5);
  rFlapPivot.rotation.x = -0.35;
  disposables.push(rFlapPivot);

  const rFlap = MeshBuilder.CreateBox(
    `tsb_rflap_${uid}`,
    { width: boxW - 0.02, height: 0.008, depth: 0.17 },
    scene
  );
  rFlap.parent = rFlapPivot;
  rFlap.position.set(0, 0, -0.085);
  rFlap.material = flapMat;
  tagPickable(rFlap, uid, furnitureId, 'box_flap', 'Aba Traseira da Caixa');
  disposables.push(rFlap);

  // Materials for toolbox + colorful tools
  const tbGreyMat = new StandardMaterial(`tsb_tbg_${uid}`, scene);
  tbGreyMat.diffuseColor = new Color3(0.39, 0.42, 0.46);
  tbGreyMat.specularColor = new Color3(0.32, 0.34, 0.38);
  disposables.push(tbGreyMat);

  const yellowMat = new StandardMaterial(`tsb_yel_${uid}`, scene);
  yellowMat.diffuseColor = new Color3(0.92, 0.72, 0.12);
  yellowMat.specularColor = new Color3(0.45, 0.38, 0.15);
  disposables.push(yellowMat);

  const steelMat = new StandardMaterial(`tsb_stl_${uid}`, scene);
  steelMat.diffuseColor = new Color3(0.76, 0.79, 0.84);
  steelMat.specularColor = new Color3(0.9, 0.94, 1.0);
  disposables.push(steelMat);

  const redMat = new StandardMaterial(`tsb_red_${uid}`, scene);
  redMat.diffuseColor = new Color3(0.78, 0.16, 0.16);
  disposables.push(redMat);

  const blueMat = new StandardMaterial(`tsb_blu_${uid}`, scene);
  blueMat.diffuseColor = new Color3(0.14, 0.44, 0.78);
  disposables.push(blueMat);

  const woodMat = new StandardMaterial(`tsb_wd_${uid}`, scene);
  woodMat.diffuseColor = new Color3(0.68, 0.46, 0.25);
  disposables.push(woodMat);

  const blackMat = new StandardMaterial(`tsb_blk_${uid}`, scene);
  blackMat.diffuseColor = new Color3(0.12, 0.13, 0.16);
  disposables.push(blackMat);

  // Bright yellow snap latches on front of toolbox (matches photo!)
  [-0.08, 0.1].forEach((lx, i) => {
    const latch = MeshBuilder.CreateBox(
      `tsb_latch_${uid}_${i}`,
      { width: 0.036, height: 0.044, depth: 0.018 },
      scene
    );
    latch.parent = parent;
    latch.position.set(lx, by + 0.215, 0.122);
    latch.material = yellowMat;
    tagPickable(latch, uid, furnitureId, 'toolbox_lid', 'Trava Amarela da Maleta');
    disposables.push(latch);
  });

  // === HINGED GREY & YELLOW TOOLBOX LID (opens smoothly!) ===
  const lidPivot = new TransformNode(`tsb_lid_p_${uid}`, scene);
  lidPivot.parent = parent;
  lidPivot.position.set(0.01, by + 0.215, -0.095);
  disposables.push(lidPivot);

  const tbLid = MeshBuilder.CreateBox(
    `tsb_tblid_${uid}`,
    { width: 0.324, height: 0.044, depth: 0.214 },
    scene
  );
  tbLid.parent = lidPivot;
  tbLid.position.set(0, 0.022, 0.105);
  tbLid.material = tbGreyMat;
  tagPickable(tbLid, uid, furnitureId, 'toolbox_lid', 'Tampa da Caixa de Ferramentas');
  disposables.push(tbLid);

  // Iconic bright yellow carrying handle right on top of the grey toolbox lid!
  const hPath = [
    new Vector3(-0.075, 0.042, 0.105),
    new Vector3(-0.075, 0.078, 0.105),
    new Vector3(0.075, 0.078, 0.105),
    new Vector3(0.075, 0.042, 0.105),
  ];
  const handle = MeshBuilder.CreateTube(
    `tsb_handle_${uid}`,
    { path: hPath, radius: 0.011, tessellation: 8, cap: Mesh.CAP_ALL },
    scene
  );
  handle.parent = lidPivot;
  handle.material = yellowMat;
  tagPickable(handle, uid, furnitureId, 'toolbox_lid', 'Alça da Maleta de Ferramentas');
  disposables.push(handle);

  // === FULL SET OF 3D TOOLS PACKED INSIDE TOOLBOX + CARD BOX ===
  const toolNodes: Array<{ key: string; label: string; node: TransformNode; baseY: number; bounce: number }> = [];

  const registerTool = (key: string, label: string, x: number, y: number, z: number): TransformNode => {
    const tn = new TransformNode(`tsb_tool_${uid}_${key}`, scene);
    tn.parent = parent;
    tn.position.set(x, y, z);
    disposables.push(tn);
    toolNodes.push({ key, label, node: tn, baseY: y, bounce: 0 });
    return tn;
  };

  // 1. Claw Hammer (martelo)
  const hammer = registerTool('hammer', 'Martelo', 0.04, by + 0.24, 0.0);
  const hmStick = MeshBuilder.CreateCylinder(`tsb_hms_${uid}`, { diameter: 0.02, height: 0.24, tessellation: 8 }, scene);
  hmStick.parent = hammer;
  hmStick.rotation.z = Math.PI * 0.45;
  hmStick.material = woodMat;
  tagPickable(hmStick, uid, furnitureId, 'tool:hammer', 'Martelo');
  const hmHead = MeshBuilder.CreateBox(`tsb_hmh_${uid}`, { width: 0.036, height: 0.034, depth: 0.1 }, scene);
  hmHead.parent = hammer;
  hmHead.position.set(-0.095, 0.015, 0);
  hmHead.material = steelMat;
  tagPickable(hmHead, uid, furnitureId, 'tool:hammer', 'Martelo');
  disposables.push(hmStick, hmHead);

  // 2. Red & Yellow Screwdrivers
  const screw = registerTool('screwdriver', 'Chaves de Fenda e Philips', -0.05, by + 0.235, 0.06);
  const sdGrip = MeshBuilder.CreateCylinder(`tsb_sdg_${uid}`, { diameter: 0.026, height: 0.085, tessellation: 10 }, scene);
  sdGrip.parent = screw;
  sdGrip.rotation.z = Math.PI * 0.5;
  sdGrip.material = redMat;
  tagPickable(sdGrip, uid, furnitureId, 'tool:screwdriver', 'Chave de Fenda');
  const sdShaft = MeshBuilder.CreateCylinder(`tsb_sds_${uid}`, { diameter: 0.008, height: 0.13, tessellation: 8 }, scene);
  sdShaft.parent = screw;
  sdShaft.position.x = 0.095;
  sdShaft.rotation.z = Math.PI * 0.5;
  sdShaft.material = steelMat;
  tagPickable(sdShaft, uid, furnitureId, 'tool:screwdriver', 'Chave de Fenda');
  disposables.push(sdGrip, sdShaft);

  // 3. Blue-Grip Pliers (alicate)
  const pliers = registerTool('pliers', 'Alicate', 0.07, by + 0.23, -0.05);
  [-0.014, 0.014].forEach((oz, i) => {
    const pG = MeshBuilder.CreateBox(`tsb_plg_${uid}_${i}`, { width: 0.1, height: 0.014, depth: 0.016 }, scene);
    pG.parent = pliers;
    pG.position.set(0.02, 0, oz);
    pG.rotation.y = oz > 0 ? 0.16 : -0.16;
    pG.material = blueMat;
    tagPickable(pG, uid, furnitureId, 'tool:pliers', 'Alicate');
    disposables.push(pG);
  });
  const pJaw = MeshBuilder.CreateBox(`tsb_plj_${uid}`, { width: 0.055, height: 0.016, depth: 0.032 }, scene);
  pJaw.parent = pliers;
  pJaw.position.x = -0.05;
  pJaw.material = steelMat;
  tagPickable(pJaw, uid, furnitureId, 'tool:pliers', 'Alicate');
  disposables.push(pJaw);

  // 4. Chrome Combination Wrench (chave de boca)
  const wrench = registerTool('wrench', 'Chave de Boca', -0.01, by + 0.232, -0.04);
  const wBar = MeshBuilder.CreateBox(`tsb_wb_${uid}`, { width: 0.18, height: 0.01, depth: 0.02 }, scene);
  wBar.parent = wrench;
  wBar.material = steelMat;
  tagPickable(wBar, uid, furnitureId, 'tool:wrench', 'Chave de Boca');
  const wRing = MeshBuilder.CreateTorus(`tsb_wr_${uid}`, { diameter: 0.038, thickness: 0.01, tessellation: 12 }, scene);
  wRing.parent = wrench;
  wRing.position.x = -0.095;
  wRing.material = steelMat;
  tagPickable(wRing, uid, furnitureId, 'tool:wrench', 'Chave de Boca');
  disposables.push(wBar, wRing);

  // 5. Yellow Tape Measure (trena) + Black Electrical Tape Roll (fita isolante)
  const tape = registerTool('tape', 'Trena 5m', -0.1, by + 0.25, 0.01);
  const tmBox = MeshBuilder.CreateBox(`tsb_tm_${uid}`, { width: 0.058, height: 0.055, depth: 0.036 }, scene);
  tmBox.parent = tape;
  tmBox.material = yellowMat;
  tagPickable(tmBox, uid, furnitureId, 'tool:tape', 'Trena 5m');
  disposables.push(tmBox);

  const iso = registerTool('iso_tape', 'Fita Isolante', 0.135, by + 0.23, 0.055);
  const isoRing = MeshBuilder.CreateTorus(`tsb_iso_${uid}`, { diameter: 0.052, thickness: 0.018, tessellation: 14 }, scene);
  isoRing.parent = iso;
  isoRing.material = blackMat;
  tagPickable(isoRing, uid, furnitureId, 'tool:iso_tape', 'Fita Isolante');
  disposables.push(isoRing);

  // Extra wooden tool handle + extra metal rod sticking neatly out of the side of the cardboard box!
  const spareHandle = MeshBuilder.CreateCylinder(
    `tsb_spare_${uid}`,
    { diameter: 0.022, height: 0.25, tessellation: 10 },
    scene
  );
  spareHandle.parent = parent;
  spareHandle.position.set(-0.155, by + 0.24, -0.085);
  spareHandle.rotation.z = -0.22;
  spareHandle.rotation.x = 0.18;
  spareHandle.material = woodMat;
  tagPickable(spareHandle, uid, furnitureId, 'tool:hammer', 'Cabo / Ferramenta Extra');
  disposables.push(spareHandle);

  // Hardware jar (parafusos & buchas) beside toolbox inside box
  const jar = MeshBuilder.CreateCylinder(
    `tsb_jar_${uid}`,
    { diameter: 0.06, height: 0.085, tessellation: 12 },
    scene
  );
  jar.parent = parent;
  jar.position.set(-0.145, by + 0.18, 0.1);
  jar.material = redMat;
  tagPickable(jar, uid, furnitureId, 'tool:tape', 'Pote de Parafusos e Buchas');
  disposables.push(jar);

  let lidOpen = false;
  let lidProg = 0;
  let flapsOpen = true;
  let flapProg = 1;

  return {
    update: (dt: number) => {
      const sp = Math.min(1, dt * 8.5);
      const lTarget = lidOpen ? 1 : 0;
      if (Math.abs(lidProg - lTarget) > 0.001) {
        lidProg += (lTarget - lidProg) * sp;
        if (Math.abs(lidProg - lTarget) <= 0.002) lidProg = lTarget;
        const e = 1 - Math.pow(1 - lidProg, 3);
        lidPivot.rotation.x = -e * Math.PI * 0.62;
      }

      const fTarget = flapsOpen ? 1 : 0;
      if (Math.abs(flapProg - fTarget) > 0.001) {
        flapProg += (fTarget - flapProg) * sp;
        if (Math.abs(flapProg - fTarget) <= 0.002) flapProg = fTarget;
        fFlapPivot.rotation.x = 0.35 + flapProg * 1.3;
        rFlapPivot.rotation.x = -0.35 - flapProg * 0.45;
      }

      for (const tn of toolNodes) {
        if (tn.bounce > 0.001) {
          tn.bounce = Math.max(0, tn.bounce - dt * 3.5);
          tn.node.position.y = tn.baseY + Math.sin(tn.bounce * Math.PI) * 0.065;
        }
      }
    },
    interact: (partKey?: string) => {
      if (partKey?.startsWith('tool:')) {
        const key = partKey.slice(5);
        if (!lidOpen) {
          lidOpen = true;
          return {
            msg: 'Caixa de ferramentas aberta — toque nas ferramentas!',
            sound: 'snap',
            flag: true,
          };
        }
        const tn = toolNodes.find((x) => x.key === key);
        if (tn) {
          tn.bounce = 1;
          return { msg: `Ferramenta: ${tn.label}`, sound: 'tool' };
        }
      }
      if (partKey === 'box_flap') {
        flapsOpen = !flapsOpen;
        return {
          msg: flapsOpen
            ? 'Abas da caixa abertas'
            : 'Abas da caixa encostadas',
          sound: 'box',
        };
      }
      lidOpen = !lidOpen;
      return {
        msg: lidOpen
          ? 'Caixa de ferramentas ABERTA! Cheia de ferramentas'
          : 'Caixa de ferramentas fechada',
        sound: 'snap',
        flag: lidOpen,
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// Factory Dispatcher + 2D Catalog Previews
// =========================================================================

export function buildLaundryTemplateMesh(
  id: string,
  scene: Scene,
  material: StandardMaterial
): Mesh {
  return id === WANKE_WASHER_ID
    ? buildWankeWasherTemplateMesh(scene, material)
    : buildToolStoolBoxTemplateMesh(scene, material);
}

export function buildLaundryCarcassMesh(
  id: string,
  scene: Scene,
  material: StandardMaterial
): Mesh {
  return id === WANKE_WASHER_ID
    ? buildWankeWasherCarcassMesh(scene, material)
    : buildToolStoolBoxCarcassMesh(scene, material);
}

export function attachLaundryInteractiveParts(
  id: string,
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string
): LaundryCornerHandle {
  return id === WANKE_WASHER_ID
    ? attachWankeWasherParts(parent, scene, material, uid, id)
    : attachToolStoolBoxParts(parent, scene, material, uid, id);
}

export function renderLaundryPreviewDataUrl(id: string): string {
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
  ctx.fillRect(34, 102, 92, 5);

  if (id === WANKE_WASHER_ID) {
    // Tall faceted white tanquinho body
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.roundRect(48, 22, 64, 80, 10);
    ctx.fill();
    // Dark smoked lid
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.roundRect(56, 26, 48, 18, 6);
    ctx.fill();
    // Top control strip + dial
    ctx.fillStyle = '#334155';
    ctx.fillRect(62, 17, 36, 7);
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(80, 20, 4, 0, Math.PI * 2);
    ctx.fill();
    // Energy sticker on left side
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(50, 48, 8, 5);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(50, 54, 7, 3);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(50, 58, 7, 3);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(50, 62, 7, 3);
  } else {
    // Black plastic stool
    ctx.fillStyle = '#18181b';
    ctx.fillRect(54, 62, 52, 6);
    ctx.fillRect(56, 68, 7, 34);
    ctx.fillRect(97, 68, 7, 34);
    ctx.fillRect(62, 86, 36, 4);
    // Open Mondial cardboard box
    ctx.fillStyle = '#dcd3c4';
    ctx.fillRect(46, 36, 68, 28);
    ctx.fillStyle = '#9c7852';
    ctx.fillRect(46, 36, 68, 4);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 8px sans-serif';
    ctx.fillText('MONDIAL', 58, 52);
    // Grey toolbox w/ yellow handle peeking inside!
    ctx.fillStyle = '#64748b';
    ctx.fillRect(54, 24, 52, 14);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(70, 18, 20, 6);
    ctx.fillRect(64, 32, 6, 6);
    ctx.fillRect(90, 32, 6, 6);
  }

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 62, 13);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('INTERATIVO', 10, 14);

  return c.toDataURL('image/png');
}
