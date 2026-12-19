import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
  VertexData,
} from '@babylonjs/core';

export const STOVE_GAS_SET_ID = 'stove_gas_set';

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

export interface StoveBurnerRig {
  key: 'burner_fl' | 'burner_bl' | 'burner_br' | 'burner_fr';
  label: string;
  on: boolean;
  flameNode: TransformNode;
  knobPivot: TransformNode;
  phase: number;
}

export interface StoveInteractiveHandle {
  gasOpen: boolean;
  lidOpen: boolean;
  lidProgress: number; // 1 = open upright, 0 = closed flat
  lidPivot: TransformNode;
  ovenDoorOpen: boolean;
  ovenDoorProgress: number; // 0 = closed, 1 = open downward
  ovenDoorPivot: TransformNode;
  ovenOn: boolean;
  ovenFlameNode: TransformNode;
  ovenKnobPivot: TransformNode;
  valvePivot: TransformNode;
  burners: Map<string, StoveBurnerRig>;
  light: PointLight;
  time: number;
  dispose: () => void;
}

// Palette matching the user's real photo
const STOVE_WHITE = '#f1f4f8';
const STOVE_SIDE = '#e3e8ef';
const INOX = '#c6cdd5';
const INOX_DARK = '#8c949e';
const GRATE_BLACK = '#1f2226';
const KNOB_BLACK = '#181a1d';
const OVEN_DARK = '#12151a';
const OVEN_GLASS = '#0d1117';
const CYL_COVER_BASE = '#ece4d4';
const HOSE_COLOR = '#6b6f75';
const VALVE_RED = '#c83434';

// Exact layout (viewer standing in front looking from +Z toward -Z):
// Left side (+X):  White 4-burner gas stove  x in [+0.02, +0.58] (center = +0.30, width = 0.56m)
// Right side (-X): P13 Gas cylinder w/ floral cover x ≈ -0.32 (width ≈ 0.40m)
// Total ensemble footprint: ~1.10m wide × 1.46m tall (with glass lid upright) × 0.62m deep
const SCX = 0.3; // stove center X
const GCX = -0.32; // gas cylinder center X

function buildFloralCoverTexture(scene: Scene, name: string): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 256, height: 192 }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  // Warm cream linen base matching the photo's gas cylinder cover
  ctx.fillStyle = CYL_COVER_BASE;
  ctx.fillRect(0, 0, 256, 192);

  // Subtle woven fabric stripes
  ctx.fillStyle = 'rgba(190,175,150,0.18)';
  for (let y = 0; y < 192; y += 8) {
    ctx.fillRect(0, y, 256, 2);
  }
  // Delicate scattered small polka/floral buds
  const buds: [number, number][] = [
    [20, 28], [62, 24], [108, 34], [156, 22], [204, 30], [238, 25],
    [40, 74], [94, 62], [148, 72], [198, 60], [234, 82],
    [18, 128], [76, 140], [134, 124], [186, 138], [228, 128],
    [48, 168], [116, 172], [174, 164], [218, 170],
  ];
  for (const [bx, by] of buds) {
    ctx.fillStyle = '#c89b72';
    ctx.beginPath();
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b9d73';
    ctx.beginPath();
    ctx.arc(bx + 4, by + 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Main soft rose & yellow floral clusters matching the cover in the photo
  const drawFlower = (cx: number, cy: number, petalHex: string, centerHex: string, s: number) => {
    ctx.fillStyle = '#6f875e';
    ctx.beginPath();
    ctx.ellipse(cx - 12 * s, cy + 8 * s, 9 * s, 4 * s, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 12 * s, cy + 6 * s, 8 * s, 3.8 * s, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = petalHex;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 6.5 * s, cy + Math.sin(a) * 6.5 * s, 5.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = centerHex;
    ctx.beginPath();
    ctx.arc(cx, cy, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  };

  drawFlower(64, 108, '#d97a6c', '#e6b85c', 1.25);
  drawFlower(142, 104, '#e5b869', '#b86845', 1.4);
  drawFlower(214, 106, '#d97a6c', '#f0cf7b', 1.15);
  drawFlower(102, 134, '#e2a35c', '#9c5a44', 0.95);
  drawFlower(180, 136, '#cb6e63', '#f2cf78', 0.95);

  // Subtle ribbon trim border at top & bottom
  ctx.fillStyle = '#c8a77e';
  ctx.fillRect(0, 0, 256, 7);
  ctx.fillRect(0, 184, 256, 8);
  tex.update();
  return tex;
}

const BURNER_COORDS: Array<{
  key: 'burner_fl' | 'burner_bl' | 'burner_br' | 'burner_fr';
  label: string;
  x: number;
  z: number;
  knobX: number;
  phase: number;
}> = [
  { key: 'burner_fl', label: 'Boca Frontal Esq.', x: SCX + 0.145, z: 0.08, knobX: SCX + 0.19, phase: 0.0 },
  { key: 'burner_bl', label: 'Boca Traseira Esq.', x: SCX + 0.145, z: -0.11, knobX: SCX + 0.095, phase: 1.7 },
  { key: 'burner_br', label: 'Boca Traseira Dir.', x: SCX - 0.145, z: -0.11, knobX: SCX - 0.095, phase: 3.1 },
  { key: 'burner_fr', label: 'Boca Frontal Dir.', x: SCX - 0.145, z: 0.08, knobX: SCX - 0.19, phase: 4.5 },
];

function addStoveStaticBody(b: BoxBuilder): void {
  // === WHITE 4-BURNER GAS STOVE (hollow oven cavity, NO pots/pans on top!) ===
  // 4 clean stubby feet
  b.addBox(SCX + 0.22, 0.04, 0.21, 0.08, 0.08, 0.08, STOVE_WHITE);
  b.addBox(SCX - 0.22, 0.04, 0.21, 0.08, 0.08, 0.08, STOVE_WHITE);
  b.addBox(SCX + 0.22, 0.04, -0.21, 0.08, 0.08, 0.08, STOVE_WHITE);
  b.addBox(SCX - 0.22, 0.04, -0.21, 0.08, 0.08, 0.08, STOVE_WHITE);

  // Lower white skirt base
  b.addBox(SCX, 0.13, 0.0, 0.56, 0.11, 0.56, STOVE_WHITE);
  // Left & right white outer panels (forming hollow oven)
  b.addBox(SCX + 0.255, 0.51, 0.0, 0.05, 0.67, 0.56, STOVE_SIDE);
  b.addBox(SCX - 0.255, 0.51, 0.0, 0.05, 0.67, 0.56, STOVE_SIDE);
  // Back panel
  b.addBox(SCX, 0.51, -0.26, 0.56, 0.67, 0.04, OVEN_DARK);
  // Top white bezel above oven door
  b.addBox(SCX, 0.8, 0.255, 0.56, 0.1, 0.05, STOVE_WHITE);
  // Oven interior floor & ceiling & dark walls
  b.addBox(SCX, 0.22, -0.02, 0.46, 0.03, 0.48, OVEN_DARK);
  b.addBox(SCX, 0.72, -0.02, 0.46, 0.03, 0.48, OVEN_DARK);
  // Oven chrome wire rack
  b.addBox(SCX, 0.46, -0.01, 0.44, 0.012, 0.36, INOX_DARK);
  for (let i = -2; i <= 2; i++) {
    b.addBox(SCX + i * 0.08, 0.465, -0.01, 0.012, 0.012, 0.36, INOX);
  }
  // Small glowing bulb cap on back upper wall
  b.addBox(SCX - 0.14, 0.66, -0.23, 0.05, 0.05, 0.03, '#fde68a');

  // Stainless-steel cooktop deck (completely clean — ZERO pans!)
  b.addBox(SCX, 0.865, 0.0, 0.57, 0.036, 0.58, INOX);
  // Slight raised lip around front control knob bezel (slanted look matching Consul photo)
  b.addBox(SCX, 0.885, 0.225, 0.55, 0.022, 0.1, '#d2d8df');
  // Rear hinge rail & gas inlet manifold pipe
  b.addBox(SCX, 0.89, -0.255, 0.54, 0.03, 0.05, INOX_DARK);

  // 4 clean Gas Burners + Cast-iron style cross grates
  for (const br of BURNER_COORDS) {
    // Silver burner collar
    b.addBox(br.x, 0.89, br.z, 0.095, 0.016, 0.095, '#aab3bd');
    // Black matte burner cap
    b.addBox(br.x, 0.903, br.z, 0.075, 0.014, 0.075, GRATE_BLACK);
    // Clean grate bars around burner (X and Z cross arms)
    b.addBox(br.x, 0.916, br.z - 0.068, 0.14, 0.012, 0.012, GRATE_BLACK);
    b.addBox(br.x, 0.916, br.z + 0.068, 0.14, 0.012, 0.012, GRATE_BLACK);
    b.addBox(br.x - 0.068, 0.916, br.z, 0.012, 0.012, 0.14, GRATE_BLACK);
    b.addBox(br.x + 0.068, 0.916, br.z, 0.012, 0.012, 0.14, GRATE_BLACK);
  }
  // 2 longitudinal side grate rails
  b.addBox(SCX + 0.22, 0.906, -0.015, 0.014, 0.02, 0.36, GRATE_BLACK);
  b.addBox(SCX - 0.22, 0.906, -0.015, 0.014, 0.02, 0.36, GRATE_BLACK);

  // Gas hose nipple entering right rear side of stove
  b.addBox(SCX - 0.295, 0.72, -0.18, 0.04, 0.04, 0.04, '#b5bcc4');
}

function addGasCylinderStaticParts(b: BoxBuilder): void {
  // Subtle rubber base ring under cylinder
  b.addBox(GCX, 0.015, -0.04, 0.32, 0.03, 0.32, '#2d3136');
  // Metallic collar peeking at top of cover
  b.addBox(GCX, 0.56, -0.04, 0.14, 0.07, 0.14, '#aeb6bf');
  // Gas hose curving from cylinder regulator (-0.32, 0.62, -0.04) across to stove inlet (+0.005, 0.72, -0.18)
  const hosePts: [number, number, number][] = [
    [GCX, 0.62, -0.06],
    [GCX + 0.04, 0.69, -0.12],
    [GCX + 0.12, 0.73, -0.16],
    [GCX + 0.21, 0.73, -0.18],
    [SCX - 0.29, 0.72, -0.18],
  ];
  for (let i = 0; i < hosePts.length - 1; i++) {
    const [x0, y0, z0] = hosePts[i];
    const [x1, y1, z1] = hosePts[i + 1];
    b.addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, Math.abs(x1 - x0) + 0.032, Math.abs(y1 - y0) + 0.028, Math.abs(z1 - z0) + 0.028, HOSE_COLOR);
  }
}

function buildFlameMesh(name: string, scene: Scene, matBlue: StandardMaterial, matTip: StandardMaterial): TransformNode {
  const root = new TransformNode(name, scene);
  // Ring of crisp blue gas flame petals
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cone = MeshBuilder.CreateCylinder(
      `${name}_b_${i}`,
      { diameterTop: 0.004, diameterBottom: 0.022, height: 0.046, tessellation: 6 },
      scene
    );
    cone.parent = root;
    cone.position.set(Math.cos(a) * 0.036, 0.022, Math.sin(a) * 0.036);
    cone.rotation.z = -Math.cos(a) * 0.22;
    cone.rotation.x = Math.sin(a) * 0.22;
    cone.material = matBlue;
    cone.isPickable = false;
  }
  // Inner warm orange tip ring
  const tip = MeshBuilder.CreateCylinder(
    `${name}_tip`,
    { diameterTop: 0.028, diameterBottom: 0.056, height: 0.028, tessellation: 8 },
    scene
  );
  tip.parent = root;
  tip.position.y = 0.015;
  tip.material = matTip;
  tip.isPickable = false;
  root.setEnabled(false);
  return root;
}

/** Full closed silhouette mesh for ghost placement preview & bounding box */
export function buildStoveGasTemplateMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  addStoveStaticBody(b);
  addGasCylinderStaticParts(b);
  // Upright glass lid silhouette
  b.addBox(SCX, 1.18, -0.255, 0.56, 0.56, 0.025, INOX);
  // Closed oven glass door silhouette
  b.addBox(SCX, 0.48, 0.275, 0.5, 0.52, 0.03, OVEN_GLASS);
  // Cylinder cover silhouette box
  b.addBox(GCX, 0.29, -0.04, 0.38, 0.54, 0.38, CYL_COVER_BASE);
  // Control knobs + igniter
  for (const br of BURNER_COORDS) {
    b.addBox(br.knobX, 0.905, 0.225, 0.045, 0.032, 0.045, KNOB_BLACK);
  }
  b.addBox(SCX, 0.905, 0.225, 0.048, 0.032, 0.048, KNOB_BLACK);
  b.addBox(SCX + 0.23, 0.8, 0.285, 0.03, 0.03, 0.02, KNOB_BLACK);
  return b.build('tpl_stove_gas_set', scene, material);
}

/** Static carcass mesh for live spawned instances (with hollow oven cavity!) */
export function buildStoveGasCarcassMesh(scene: Scene, material: StandardMaterial): Mesh {
  const b = new BoxBuilder();
  addStoveStaticBody(b);
  addGasCylinderStaticParts(b);
  return b.build('tpl_stove_gas_carcass', scene, material);
}

/** Attaches the floral gas cylinder cover, hinged glass lid, panoramic oven door, 5 clickable knobs, igniter button, live flames & oven lamp */
export function attachStoveInteractiveParts(
  parent: Mesh,
  scene: Scene,
  material: StandardMaterial,
  uid: string,
  furnitureId: string
): StoveInteractiveHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  // Shared emissive flame materials
  const matBlue = new StandardMaterial(`stove_flame_blue_${uid}`, scene);
  matBlue.emissiveColor = new Color3(0.18, 0.65, 1.0);
  matBlue.diffuseColor = new Color3(0.1, 0.4, 1.0);
  matBlue.specularColor = Color3.Black();
  matBlue.disableLighting = true;
  disposables.push(matBlue);

  const matTip = new StandardMaterial(`stove_flame_tip_${uid}`, scene);
  matTip.emissiveColor = new Color3(1.0, 0.56, 0.14);
  matTip.diffuseColor = new Color3(1.0, 0.45, 0.1);
  matTip.alpha = 0.72;
  matTip.disableLighting = true;
  disposables.push(matTip);

  const matGlassLid = new StandardMaterial(`stove_lid_glass_${uid}`, scene);
  matGlassLid.diffuseColor = new Color3(0.82, 0.88, 0.92);
  matGlassLid.emissiveColor = new Color3(0.1, 0.13, 0.15);
  matGlassLid.alpha = 0.45;
  matGlassLid.backFaceCulling = false;
  disposables.push(matGlassLid);

  const matOvenGlass = new StandardMaterial(`stove_oven_glass_${uid}`, scene);
  matOvenGlass.diffuseColor = new Color3(0.05, 0.06, 0.08);
  matOvenGlass.emissiveColor = new Color3(0.02, 0.02, 0.03);
  matOvenGlass.alpha = 0.78;
  matOvenGlass.backFaceCulling = false;
  disposables.push(matOvenGlass);

  // Floral fabric cover cylinder (P13 Brazilian gas cylinder!)
  const cylTex = buildFloralCoverTexture(scene, `stove_cyl_tex_${uid}`);
  const cylMat = new StandardMaterial(`stove_cyl_mat_${uid}`, scene);
  cylMat.diffuseTexture = cylTex;
  cylMat.emissiveColor = new Color3(0.16, 0.15, 0.13);
  cylMat.specularColor = new Color3(0.05, 0.05, 0.05);
  disposables.push(cylTex, cylMat);

  // Rounded floral P13 cover (wider belly tapering smoothly at top)
  const coverMesh = MeshBuilder.CreateCylinder(
    `stove_gas_cover_${uid}`,
    { diameterTop: 0.25, diameterBottom: 0.39, height: 0.52, tessellation: 18 },
    scene
  );
  coverMesh.parent = parent;
  coverMesh.position.set(GCX, 0.28, -0.04);
  coverMesh.material = cylMat;
  coverMesh.isPickable = true;
  coverMesh.metadata = { furnitureUid: uid, furnitureId, partKey: 'gas_valve', partLabel: 'Botijão / Registro de Gás' };
  disposables.push(coverMesh);

  // Regulator & interactive gas valve lever on top
  const valvePivot = new TransformNode(`stove_valve_pivot_${uid}`, scene);
  valvePivot.parent = parent;
  valvePivot.position.set(GCX, 0.61, -0.04);
  disposables.push(valvePivot);

  const vB = new BoxBuilder();
  vB.addBox(0, 0, 0, 0.09, 0.06, 0.09, '#9da6b0');
  vB.addBox(0.03, 0.045, 0, 0.08, 0.025, 0.025, VALVE_RED);
  const valveMesh = vB.build(`stove_valve_${uid}`, scene, material);
  valveMesh.parent = valvePivot;
  valveMesh.isPickable = true;
  valveMesh.metadata = { furnitureUid: uid, furnitureId, partKey: 'gas_valve', partLabel: 'Registro de Gás' };
  disposables.push(valveMesh);

  // Hinged Tempered-Glass Lid (starts OPEN upright matching the photo!)
  const lidPivot = new TransformNode(`stove_lid_pivot_${uid}`, scene);
  lidPivot.parent = parent;
  lidPivot.position.set(SCX, 0.895, -0.26);
  disposables.push(lidPivot);

  const lidFrameB = new BoxBuilder();
  // Silver frame border (thin perimeter leaving translucent glass center)
  lidFrameB.addBox(0, 0.55, 0, 0.57, 0.026, 0.026, INOX);
  lidFrameB.addBox(0, 0.015, 0, 0.57, 0.026, 0.026, INOX);
  lidFrameB.addBox(0.272, 0.28, 0, 0.026, 0.55, 0.026, INOX);
  lidFrameB.addBox(-0.272, 0.28, 0, 0.026, 0.55, 0.026, INOX);
  const lidFrame = lidFrameB.build(`stove_lid_frame_${uid}`, scene, material);
  lidFrame.parent = lidPivot;
  lidFrame.isPickable = true;
  lidFrame.metadata = { furnitureUid: uid, furnitureId, partKey: 'lid', partLabel: 'Tampa de Vidro' };
  disposables.push(lidFrame);

  const lidPane = MeshBuilder.CreateBox(`stove_lid_pane_${uid}`, { width: 0.52, height: 0.51, depth: 0.01 }, scene);
  lidPane.parent = lidPivot;
  lidPane.position.set(0, 0.28, 0);
  lidPane.material = matGlassLid;
  lidPane.isPickable = true;
  lidPane.metadata = { furnitureUid: uid, furnitureId, partKey: 'lid', partLabel: 'Tampa de Vidro' };
  disposables.push(lidPane);

  // Panoramic Black Oven Door (bottom-hinged at y=0.20, swings outward toward +Z!)
  const ovenDoorPivot = new TransformNode(`stove_oven_pivot_${uid}`, scene);
  ovenDoorPivot.parent = parent;
  ovenDoorPivot.position.set(SCX, 0.2, 0.27);
  disposables.push(ovenDoorPivot);

  const doorFrameB = new BoxBuilder();
  doorFrameB.addBox(0, 0.52, 0.015, 0.5, 0.06, 0.032, KNOB_BLACK); // top edge
  doorFrameB.addBox(0, 0.03, 0.015, 0.5, 0.06, 0.032, KNOB_BLACK); // bottom edge
  doorFrameB.addBox(0.225, 0.275, 0.015, 0.05, 0.49, 0.032, KNOB_BLACK); // left edge
  doorFrameB.addBox(-0.225, 0.275, 0.015, 0.05, 0.49, 0.032, KNOB_BLACK); // right edge
  // Handle bar on top of oven door
  doorFrameB.addBox(0, 0.545, 0.05, 0.42, 0.022, 0.028, INOX_DARK);
  const doorFrame = doorFrameB.build(`stove_oven_frame_${uid}`, scene, material);
  doorFrame.parent = ovenDoorPivot;
  doorFrame.isPickable = true;
  doorFrame.metadata = { furnitureUid: uid, furnitureId, partKey: 'oven_door', partLabel: 'Porta do Forno' };
  disposables.push(doorFrame);

  const doorGlass = MeshBuilder.CreateBox(`stove_oven_pane_${uid}`, { width: 0.41, height: 0.43, depth: 0.012 }, scene);
  doorGlass.parent = ovenDoorPivot;
  doorGlass.position.set(0, 0.275, 0.014);
  doorGlass.material = matOvenGlass;
  doorGlass.isPickable = true;
  doorGlass.metadata = { furnitureUid: uid, furnitureId, partKey: 'oven_door', partLabel: 'Porta do Forno' };
  disposables.push(doorGlass);

  // Oven interior flame strip (glows warm orange when oven is turned on!)
  const ovenFlameNode = new TransformNode(`stove_oven_flame_${uid}`, scene);
  ovenFlameNode.parent = parent;
  ovenFlameNode.position.set(SCX, 0.26, -0.02);
  const ovenBar = MeshBuilder.CreateBox(`stove_oven_bar_${uid}`, { width: 0.34, height: 0.035, depth: 0.08 }, scene);
  ovenBar.parent = ovenFlameNode;
  ovenBar.material = matTip;
  ovenBar.isPickable = false;
  ovenFlameNode.setEnabled(false);
  disposables.push(ovenFlameNode, ovenBar);

  // Electronic Igniter Button on top-left white front bezel (lights ALL 4 burners!)
  const ignB = new BoxBuilder();
  ignB.addBox(0, 0, 0, 0.032, 0.032, 0.024, KNOB_BLACK);
  ignB.addBox(0, 0, 0.012, 0.016, 0.016, 0.008, '#f59e0b');
  const ignMesh = ignB.build(`stove_igniter_${uid}`, scene, material);
  ignMesh.parent = parent;
  ignMesh.position.set(SCX + 0.225, 0.8, 0.285);
  ignMesh.isPickable = true;
  ignMesh.metadata = { furnitureUid: uid, furnitureId, partKey: 'igniter', partLabel: 'Acendedor Elétrico' };
  disposables.push(ignMesh);

  // Center Oven Control Knob
  const ovenKnobPivot = new TransformNode(`stove_oven_knob_p_${uid}`, scene);
  ovenKnobPivot.parent = parent;
  ovenKnobPivot.position.set(SCX, 0.908, 0.225);
  disposables.push(ovenKnobPivot);
  const okB = new BoxBuilder();
  okB.addBox(0, 0, 0, 0.044, 0.032, 0.044, KNOB_BLACK);
  okB.addBox(0, 0.018, 0.01, 0.008, 0.01, 0.022, '#f97316');
  const ovenKnobMesh = okB.build(`stove_oven_knob_${uid}`, scene, material);
  ovenKnobMesh.parent = ovenKnobPivot;
  ovenKnobMesh.isPickable = true;
  ovenKnobMesh.metadata = { furnitureUid: uid, furnitureId, partKey: 'oven_knob', partLabel: 'Forno' };
  disposables.push(ovenKnobMesh);

  // 4 Individual Burners + Knobs + Flickering Gas Flames!
  const burners = new Map<string, StoveBurnerRig>();
  for (const br of BURNER_COORDS) {
    const knobPivot = new TransformNode(`stove_knob_p_${uid}_${br.key}`, scene);
    knobPivot.parent = parent;
    knobPivot.position.set(br.knobX, 0.908, 0.225);
    disposables.push(knobPivot);

    const kB = new BoxBuilder();
    kB.addBox(0, 0, 0, 0.04, 0.03, 0.04, KNOB_BLACK);
    kB.addBox(0, 0.017, 0.008, 0.007, 0.01, 0.02, STOVE_WHITE);
    const kMesh = kB.build(`stove_knob_${uid}_${br.key}`, scene, material);
    kMesh.parent = knobPivot;
    kMesh.isPickable = true;
    kMesh.metadata = { furnitureUid: uid, furnitureId, partKey: br.key, partLabel: br.label };
    disposables.push(kMesh);

    // Clickable hit target right over the burner grate too!
    const bHit = MeshBuilder.CreateCylinder(`stove_bhit_${uid}_${br.key}`, { diameter: 0.16, height: 0.04, tessellation: 8 }, scene);
    bHit.parent = parent;
    bHit.position.set(br.x, 0.915, br.z);
    bHit.isVisible = false;
    bHit.isPickable = true;
    bHit.metadata = { furnitureUid: uid, furnitureId, partKey: br.key, partLabel: br.label };
    disposables.push(bHit);

    const flameNode = buildFlameMesh(`stove_flame_${uid}_${br.key}`, scene, matBlue, matTip);
    flameNode.parent = parent;
    flameNode.position.set(br.x, 0.912, br.z);
    disposables.push(flameNode);

    burners.set(br.key, {
      key: br.key,
      label: br.label,
      on: false,
      flameNode,
      knobPivot,
      phase: br.phase,
    });
  }

  // Subtle dynamic flame/oven light
  const light = new PointLight(`stove_light_${uid}`, new Vector3(SCX, 1.05, 0.02), scene);
  light.parent = parent;
  light.diffuse = new Color3(1.0, 0.68, 0.35);
  light.intensity = 0;
  light.range = 3.6;
  light.setEnabled(false);

  return {
    gasOpen: true, // ready to ignite right out of the box!
    lidOpen: true, // starts open upright matching the photo!
    lidProgress: 1,
    lidPivot,
    ovenDoorOpen: false,
    ovenDoorProgress: 0,
    ovenDoorPivot,
    ovenOn: false,
    ovenFlameNode,
    ovenKnobPivot,
    valvePivot,
    burners,
    light,
    time: 0,
    dispose: () => {
      for (const d of disposables) d.dispose();
      light.dispose();
    },
  };
}

/** Crisp 2D thumbnail preview for the Furniture Catalog card */
export function renderStoveGasPreviewDataUrl(): string {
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

  // Floor shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(20, 102, 120, 6);

  // Upright glass lid
  ctx.fillStyle = 'rgba(203,213,225,0.4)';
  ctx.strokeStyle = INOX;
  ctx.lineWidth = 2;
  ctx.fillRect(34, 14, 52, 34);
  ctx.strokeRect(34, 14, 52, 34);

  // White stove body
  ctx.fillStyle = STOVE_WHITE;
  ctx.fillRect(34, 48, 52, 55);
  // Stainless cooktop + 4 clean burners (NO pans!)
  ctx.fillStyle = INOX;
  ctx.fillRect(33, 44, 54, 6);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(42, 40, 6, 4);
  ctx.fillRect(58, 40, 6, 4);
  ctx.fillRect(72, 40, 6, 4);
  // Black panoramic oven door
  ctx.fillStyle = OVEN_GLASS;
  ctx.fillRect(40, 56, 40, 38);
  ctx.fillStyle = INOX_DARK;
  ctx.fillRect(42, 53, 36, 2.5);
  // Igniter dot
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(37, 50, 3, 3);

  // Gas hose curving to cylinder
  ctx.strokeStyle = HOSE_COLOR;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(86, 62);
  ctx.quadraticCurveTo(104, 48, 114, 58);
  ctx.stroke();

  // P13 Gas cylinder w/ cream floral cover
  ctx.fillStyle = CYL_COVER_BASE;
  ctx.beginPath();
  ctx.ellipse(115, 83, 19, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  // Little floral accents
  ctx.fillStyle = '#d97a6c';
  ctx.beginPath();
  ctx.arc(108, 84, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e5b869';
  ctx.beginPath();
  ctx.arc(121, 80, 4, 0, Math.PI * 2);
  ctx.fill();
  // Regulator valve
  ctx.fillStyle = '#aeb6bf';
  ctx.fillRect(111, 56, 8, 7);
  ctx.fillStyle = VALVE_RED;
  ctx.fillRect(114, 53, 7, 3);

  // Badge
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(6, 5, 52, 13);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.fillText('FUNCIONAL', 9, 14);

  return c.toDataURL('image/png');
}
