import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  VertexData,
} from '@babylonjs/core';

export const TABLE_FAN_ID = 'ventilador_mesa_arno';
export const TABLE_FAN_IDS = new Set<string>([TABLE_FAN_ID]);

// Compact tabletop size: sits cleanly on chairs, tables, racks, and shelves!
export const TF_W = 0.40;
export const TF_H = 0.56;
export const TF_D = 0.30;

const CAGE_RADIUS = 0.20;
const CAGE_CENTER_Y = 0.36; // top at 0.36 + 0.20 = 0.56m
const CAGE_DEPTH = 0.105;

export interface TableFanHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'click' | 'snap';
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
  mesh.metadata = { furnitureUid: uid, furnitureId: TABLE_FAN_ID, partKey, partLabel };
}

/** Alpha-masked dense swirl safety grille matching the Arno table fan photo! */
function createTableFanGrilleTexture(
  scene: Scene,
  uid: string,
  suffix: string,
  front: boolean
): DynamicTexture {
  const S = 512;
  const cx = S * 0.5;
  const cy = S * 0.5;
  const outerR = S * 0.49;

  const tex = new DynamicTexture(`tf_gr_${suffix}_${uid}`, { width: S, height: S }, scene, false);
  tex.hasAlpha = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, S, S);

  // Concentric structural rings
  const ringRadii = front
    ? [0.27, 0.40, 0.53, 0.66, 0.79, 0.90, 0.96]
    : [0.26, 0.45, 0.64, 0.82, 0.95];
  for (const rf of ringRadii) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * rf, 0, Math.PI * 2);
    ctx.strokeStyle = rf >= 0.94 ? '#15171b' : '#25282e';
    ctx.lineWidth = rf >= 0.94 ? 14 : rf === 0.27 ? 9 : 4.2;
    ctx.stroke();
  }

  // Sweeping curved swirl ribs (signature Arno table fan spiral pattern!)
  const ribs = front ? 46 : 32;
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    const r0 = outerR * (front ? 0.26 : 0.24);
    const r1 = outerR * 0.95;
    const x0 = cx + Math.cos(a) * r0;
    const y0 = cy + Math.sin(a) * r0;
    const midA = a + (front ? 0.42 : 0.0);
    const mx = cx + Math.cos(midA) * (outerR * 0.58);
    const my = cy + Math.sin(midA) * (outerR * 0.58);
    const endA = a + (front ? 0.28 : 0.0);
    const x1 = cx + Math.cos(endA) * r1;
    const y1 = cy + Math.sin(endA) * r1;

    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.strokeStyle = i % 2 === 0 ? '#24272d' : '#181a1f';
    ctx.lineWidth = front ? 3.5 : 3.0;
    ctx.stroke();
  }

  // Outer dark glossy collar rim
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.97, 0, Math.PI * 2);
  ctx.strokeStyle = '#191b20';
  ctx.lineWidth = 18;
  ctx.stroke();

  if (front) {
    // Solid dark hub behind the swirling ARNO turbine logo badge
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.265, 0, Math.PI * 2);
    ctx.fillStyle = '#111418';
    ctx.fill();
  }

  tex.update();
  return tex;
}

/**
 * Generates the iconic swirling silver/blue/black "ARNO" turbine logo badge
 * matching the photo of the tabletop fan!
 */
function createArnoSwirlBadgeTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const cx = S * 0.5;
  const cy = S * 0.5;
  const tex = new DynamicTexture(`tf_bdg_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Deep glossy slate-navy & black center background
  const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, 128);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.65, '#111827');
  bg.addColorStop(1, '#090b0f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Outer crisp white-silver bezel ring
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Blue subtle accent halo ring
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  ctx.stroke();

  // 6 signature silver sweeping turbine swoosh arcs spiraling around the ARNO center!
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = '#d1d5db';
    ctx.beginPath();
    ctx.moveTo(46, -18);
    ctx.quadraticCurveTo(96, -24, 98, 22);
    ctx.quadraticCurveTo(72, 0, 56, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Dark inner circle behind wordmark
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 3;
  ctx.stroke();

  // White "ARNO" wordmark + tiny subtitle
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ARNO', cx, cy - 3);
  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText('TURBO FORCE', cx, cy + 19);

  tex.update();
  return tex;
}

// =========================================================================
// TEMPLATE & CARCASS MESHES
// =========================================================================

export function buildTableFanTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Contoured black trapezoidal desk base + short neck + round cage silhouette
  b.addBox(0, 0.028, 0, 0.31, 0.056, 0.25, '#1e2026');
  b.addBox(0, 0.13, -0.04, 0.08, 0.16, 0.08, '#191b20');
  b.addBox(0, CAGE_CENTER_Y, 0.01, TF_W, CAGE_RADIUS * 2, 0.17, '#23262d');
  b.addBox(0, CAGE_CENTER_Y, -0.11, 0.12, 0.12, 0.11, '#1c1e24');
  // Center ARNO badge hint
  b.addBox(0, CAGE_CENTER_Y, 0.10, 0.11, 0.11, 0.02, '#cbd5e1');
  return b.toMesh(`tpl_${TABLE_FAN_ID}`, scene, material);
}

export function buildTableFanCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.016, 0, 0.14, 0.032, 0.12, '#1b1d22');
  return b.toMesh(`carcass_${TABLE_FAN_ID}`, scene, material);
}

// =========================================================================
// FULL INTERACTIVE TABLETOP ARNO FAN (PLACES ON CHAIRS, TABLES & RACKS!)
// =========================================================================

export function attachTableFanParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): TableFanHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Materials ---
  const blackMatteMat = reg(new StandardMaterial(`tf_bm_${uid}`, scene));
  blackMatteMat.diffuseColor = new Color3(0.085, 0.09, 0.1);
  blackMatteMat.specularColor = new Color3(0.32, 0.34, 0.38);
  blackMatteMat.specularPower = 34;

  const blackGlossMat = reg(new StandardMaterial(`tf_bg_${uid}`, scene));
  blackGlossMat.diffuseColor = new Color3(0.11, 0.12, 0.14);
  blackGlossMat.specularColor = new Color3(0.6, 0.62, 0.68);
  blackGlossMat.specularPower = 66;

  const bladeMat = reg(new StandardMaterial(`tf_bl_${uid}`, scene));
  bladeMat.diffuseColor = new Color3(0.13, 0.14, 0.16);
  bladeMat.specularColor = new Color3(0.45, 0.48, 0.54);
  bladeMat.specularPower = 48;

  const frontGrilleTex = reg(createTableFanGrilleTexture(scene, uid, 'f', true));
  const frontGrilleMat = reg(new StandardMaterial(`tf_fgm_${uid}`, scene));
  frontGrilleMat.diffuseTexture = frontGrilleTex;
  frontGrilleMat.useAlphaFromDiffuseTexture = true;
  frontGrilleMat.specularColor = new Color3(0.42, 0.44, 0.5);
  frontGrilleMat.specularPower = 54;
  frontGrilleMat.backFaceCulling = false;

  const rearGrilleTex = reg(createTableFanGrilleTexture(scene, uid, 'r', false));
  const rearGrilleMat = reg(new StandardMaterial(`tf_rgm_${uid}`, scene));
  rearGrilleMat.diffuseTexture = rearGrilleTex;
  rearGrilleMat.useAlphaFromDiffuseTexture = true;
  rearGrilleMat.specularColor = new Color3(0.3, 0.32, 0.38);
  rearGrilleMat.specularPower = 38;
  rearGrilleMat.backFaceCulling = false;

  const badgeTex = reg(createArnoSwirlBadgeTexture(scene, uid));
  const badgeMat = reg(new StandardMaterial(`tf_bdm_${uid}`, scene));
  badgeMat.diffuseTexture = badgeTex;
  badgeMat.specularColor = new Color3(0.8, 0.84, 0.9);
  badgeMat.specularPower = 78;

  const windMat = reg(new StandardMaterial(`tf_wm_${uid}`, scene));
  windMat.diffuseColor = new Color3(0.84, 0.94, 1.0);
  windMat.emissiveColor = new Color3(0.62, 0.82, 0.98);
  windMat.alpha = 0.2;
  windMat.specularColor = new Color3(0, 0, 0);
  windMat.backFaceCulling = false;

  // --- 1. CONTOURED TRAPEZOIDAL TABLETOP BASE + ROTARY SPEED DIAL ---
  // Main wide rounded front foot plate
  const basePlate = reg(
    MeshBuilder.CreateCylinder(
      `tf_bp_${uid}`,
      { diameterTop: 0.26, diameterBottom: 0.32, height: 0.042, tessellation: 4 },
      scene
    )
  );
  basePlate.parent = parent;
  basePlate.position.set(0, 0.021, 0.0);
  basePlate.rotation.y = Math.PI * 0.25;
  basePlate.scaling.set(1.42, 1.0, 1.12);
  basePlate.material = blackMatteMat;
  tagPickable(basePlate, uid, 'power', 'Base do Ventilador de Mesa');

  // Raised smooth curved central spine running back-to-front (matching photo!)
  const spine = reg(
    MeshBuilder.CreateBox(
      `tf_sp_${uid}`,
      { width: 0.11, height: 0.045, depth: 0.21 },
      scene
    )
  );
  spine.parent = parent;
  spine.position.set(0, 0.042, 0.005);
  spine.rotation.x = -0.14;
  spine.material = blackGlossMat;
  tagPickable(spine, uid, 'power', 'Botão de Velocidade');

  // Big round rotary speed selector knob right on top of the sloped spine (photo detail!)
  const dialKnob = reg(
    MeshBuilder.CreateCylinder(
      `tf_dk_${uid}`,
      { diameter: 0.048, height: 0.028, tessellation: 18 },
      scene
    )
  );
  dialKnob.parent = parent;
  dialKnob.position.set(0, 0.072, 0.022);
  dialKnob.rotation.x = -0.14;
  dialKnob.material = blackMatteMat;
  tagPickable(dialKnob, uid, 'power', 'Botão de Velocidade (0-1-2-3)');

  const dialPointer = reg(
    MeshBuilder.CreateBox(
      `tf_dp_${uid}`,
      { width: 0.008, height: 0.012, depth: 0.036 },
      scene
    )
  );
  dialPointer.parent = dialKnob;
  dialPointer.position.set(0, 0.014, 0.0);
  dialPointer.material = blackGlossMat;
  dialPointer.isPickable = false;

  // Short sturdy curved rear neck rising straight into the fan head
  const neck = reg(
    MeshBuilder.CreateBox(
      `tf_nk_${uid}`,
      { width: 0.074, height: 0.18, depth: 0.088 },
      scene
    )
  );
  neck.parent = parent;
  neck.position.set(0, 0.135, -0.045);
  neck.rotation.x = -0.16;
  neck.material = blackGlossMat;
  tagPickable(neck, uid, 'oscillate', 'Pescoço (Giro Automático)');

  // --- 2. OSCILLATING HEAD PIVOT ---
  const oscPivot = reg(new TransformNode(`tf_osc_${uid}`, scene));
  oscPivot.parent = parent;
  oscPivot.position.set(0, 0.22, -0.04);

  const headPivot = reg(new TransformNode(`tf_head_${uid}`, scene));
  headPivot.parent = oscPivot;
  headPivot.position.set(0, CAGE_CENTER_Y - 0.22, 0.055);
  headPivot.rotation.x = -0.08;

  // Rear motor body & oscillation push-pin
  const motorBody = reg(
    MeshBuilder.CreateCylinder(
      `tf_mot_${uid}`,
      { diameterTop: 0.105, diameterBottom: 0.125, height: 0.125, tessellation: 18 },
      scene
    )
  );
  motorBody.parent = headPivot;
  motorBody.rotation.x = Math.PI * 0.5;
  motorBody.position.set(0, -0.01, -0.105);
  motorBody.material = blackMatteMat;
  tagPickable(motorBody, uid, 'oscillate', 'Motor (Giro Automático)');

  const oscPin = reg(
    MeshBuilder.CreateCylinder(
      `tf_opin_${uid}`,
      { diameter: 0.02, height: 0.048, tessellation: 10 },
      scene
    )
  );
  oscPin.parent = headPivot;
  oscPin.position.set(0, 0.068, -0.108);
  oscPin.material = blackGlossMat;
  tagPickable(oscPin, uid, 'oscillate', 'Pino de Oscilação');

  // --- 3. DENSE 3D SWIRL SAFETY CAGE ---
  const frontRim = reg(
    MeshBuilder.CreateTorus(
      `tf_frim_${uid}`,
      { diameter: CAGE_RADIUS * 2, thickness: 0.018, tessellation: 36 },
      scene
    )
  );
  frontRim.parent = headPivot;
  frontRim.rotation.x = Math.PI * 0.5;
  frontRim.position.set(0, 0, CAGE_DEPTH * 0.5);
  frontRim.material = blackGlossMat;
  tagPickable(frontRim, uid, 'power', 'Grade Frontal');

  const rearRim = reg(
    MeshBuilder.CreateTorus(
      `tf_rrim_${uid}`,
      { diameter: CAGE_RADIUS * 2 - 0.01, thickness: 0.016, tessellation: 36 },
      scene
    )
  );
  rearRim.parent = headPivot;
  rearRim.rotation.x = Math.PI * 0.5;
  rearRim.position.set(0, 0, -CAGE_DEPTH * 0.5);
  rearRim.material = blackMatteMat;
  tagPickable(rearRim, uid, 'power', 'Grade Traseira');

  // 24 side cage bars connecting front & rear rims
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const bar = reg(
      MeshBuilder.CreateBox(
        `tf_sb_${uid}_${i}`,
        { width: 0.006, height: 0.009, depth: CAGE_DEPTH },
        scene
      )
    );
    bar.parent = headPivot;
    bar.position.set(Math.cos(a) * CAGE_RADIUS, Math.sin(a) * CAGE_RADIUS, 0);
    bar.rotation.z = a;
    bar.material = blackMatteMat;
    bar.isPickable = false;
  }

  // Alpha-textured swirling front & rear grille discs
  const frontDisc = reg(
    MeshBuilder.CreateDisc(
      `tf_fd_${uid}`,
      { radius: CAGE_RADIUS, tessellation: 40, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  frontDisc.parent = headPivot;
  frontDisc.position.set(0, 0, CAGE_DEPTH * 0.5 + 0.005);
  frontDisc.rotation.y = Math.PI;
  frontDisc.material = frontGrilleMat;
  tagPickable(frontDisc, uid, 'power', 'Ventilador de Mesa ARNO');

  const rearDisc = reg(
    MeshBuilder.CreateDisc(
      `tf_rd_${uid}`,
      { radius: CAGE_RADIUS - 0.005, tessellation: 36, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  rearDisc.parent = headPivot;
  rearDisc.position.set(0, 0, -CAGE_DEPTH * 0.5 - 0.004);
  rearDisc.material = rearGrilleMat;
  tagPickable(rearDisc, uid, 'power', 'Ventilador de Mesa ARNO');

  // Iconic swirling ARNO Turbo Force center logo badge!
  const badgeBody = reg(
    MeshBuilder.CreateCylinder(
      `tf_bdg_${uid}`,
      { diameter: 0.112, height: 0.012, tessellation: 26 },
      scene
    )
  );
  badgeBody.parent = headPivot;
  badgeBody.rotation.x = Math.PI * 0.5;
  badgeBody.position.set(0, 0, CAGE_DEPTH * 0.5 + 0.01);
  badgeBody.material = blackGlossMat;
  tagPickable(badgeBody, uid, 'power', 'Logo ARNO (Velocidade)');

  const badgeFace = reg(
    MeshBuilder.CreateDisc(
      `tf_bdf_${uid}`,
      { radius: 0.055, tessellation: 26, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  badgeFace.parent = headPivot;
  badgeFace.position.set(0, 0, CAGE_DEPTH * 0.5 + 0.018);
  badgeFace.rotation.y = Math.PI;
  badgeFace.material = badgeMat;
  tagPickable(badgeFace, uid, 'power', 'Logo ARNO (Velocidade)');

  // --- 4. SPINNING 6-BLADE ROTOR ---
  const rotorPivot = reg(new TransformNode(`tf_rot_${uid}`, scene));
  rotorPivot.parent = headPivot;
  rotorPivot.position.set(0, 0, -0.004);

  const hub = reg(
    MeshBuilder.CreateCylinder(
      `tf_hub_${uid}`,
      { diameterTop: 0.055, diameterBottom: 0.068, height: 0.04, tessellation: 16 },
      scene
    )
  );
  hub.parent = rotorPivot;
  hub.rotation.x = Math.PI * 0.5;
  hub.material = blackGlossMat;
  hub.isPickable = false;

  for (let i = 0; i < 6; i++) {
    const arm = reg(new TransformNode(`tf_ba_${uid}_${i}`, scene));
    arm.parent = rotorPivot;
    arm.rotation.z = (i / 6) * Math.PI * 2;
    const blade = reg(
      MeshBuilder.CreateBox(
        `tf_bl_${uid}_${i}`,
        { width: 0.135, height: 0.078, depth: 0.007 },
        scene
      )
    );
    blade.parent = arm;
    blade.position.set(0.095, 0.01, 0);
    blade.rotation.x = 0.44;
    blade.rotation.z = -0.18;
    blade.material = bladeMat;
    blade.isPickable = false;
  }

  // --- 5. SUBTLE WORKING AIRFLOW STREAKS ---
  const windStreaks: { mesh: Mesh; phase: number; ox: number; oy: number }[] = [];
  [
    { ox: -0.08, oy: 0.05, p: 0.0 },
    { ox: 0.07, oy: -0.04, p: 0.25 },
    { ox: 0.0, oy: 0.09, p: 0.5 },
    { ox: -0.06, oy: -0.07, p: 0.75 },
  ].forEach((cfg, i) => {
    const w = reg(
      MeshBuilder.CreateBox(
        `tf_wind_${uid}_${i}`,
        { width: 0.01, height: 0.006, depth: 0.11 },
        scene
      )
    );
    w.parent = headPivot;
    w.material = windMat;
    w.isPickable = false;
    windStreaks.push({ mesh: w, phase: cfg.p, ox: cfg.ox, oy: cfg.oy });
  });

  // --- Animation State ---
  let speedLevel = 2; // starts ON (medium speed) with gentle oscillation!
  let oscillating = true;
  let currentOmega = 18.0;
  let oscPhase = 0.0;
  let oscAngle = 0.0;
  const targetOmegas = [0, 11.5, 21.0, 33.0];

  return {
    update: (dt: number) => {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      const targetOmega = targetOmegas[speedLevel] ?? 0;
      const accel = speedLevel > 0 ? 4.4 : 1.7;
      currentOmega += (targetOmega - currentOmega) * Math.min(1, safeDt * accel);

      if (currentOmega > 0.05) {
        rotorPivot.rotation.z -= currentOmega * safeDt;
      }

      // Rotate rotary dial knob to visually show speed 0/1/2/3!
      dialKnob.rotation.y = (speedLevel - 1.5) * 0.65;

      if (oscillating && speedLevel > 0) {
        const oscSpeed = 0.68 + speedLevel * 0.14;
        oscPhase += safeDt * oscSpeed;
        const targetOsc = Math.sin(oscPhase) * 0.58;
        oscAngle += (targetOsc - oscAngle) * Math.min(1, safeDt * 6);
      }
      oscPivot.rotation.y = oscAngle;
      oscPin.position.y = oscillating ? 0.058 : 0.076;

      const windStrength = Math.min(1, currentOmega / 22);
      const showWind = windStrength > 0.08;
      windMat.alpha = showWind ? 0.07 + windStrength * 0.16 : 0;
      for (const s of windStreaks) {
        s.mesh.setEnabled(showWind);
        if (!showWind) continue;
        s.phase = (s.phase + safeDt * (1.0 + windStrength * 1.5)) % 1;
        const dist = CAGE_DEPTH * 0.5 + 0.06 + s.phase * 0.44;
        s.mesh.position.set(
          s.ox * (1 + s.phase * 0.35),
          s.oy * (1 + s.phase * 0.25),
          dist
        );
        const fadeScale = Math.sin(s.phase * Math.PI);
        s.mesh.scaling.set(1, 1, 0.55 + fadeScale * 0.85);
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'oscillate') {
        oscillating = !oscillating;
        return {
          msg: oscillating
            ? 'Giro do ventilador de mesa LIGADO!'
            : 'Giro do ventilador de mesa DESLIGADO!',
          sound: 'snap',
          flag: oscillating,
        };
      }
      speedLevel = (speedLevel + 1) % 4;
      const labels = [
        'Ventilador de mesa DESLIGADO',
        'Ventilador de mesa na Velocidade 1',
        'Ventilador de mesa na Velocidade 2',
        'Ventilador de mesa na Velocidade 3',
      ];
      return {
        msg: labels[speedLevel],
        sound: 'click',
        flag: speedLevel > 0,
      };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2D CATALOG PREVIEW
// =========================================================================

export function renderTableFanPreviewDataUrl(): string {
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

  // Subtle surface/chair hint under base
  ctx.fillStyle = '#334155';
  ctx.fillRect(36, 102, 88, 10);

  // Wide trapezoidal black desk base & rotary dial
  ctx.fillStyle = '#181a1f';
  ctx.beginPath();
  ctx.moveTo(58, 86);
  ctx.lineTo(102, 86);
  ctx.lineTo(112, 104);
  ctx.lineTo(48, 104);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b2f38';
  ctx.fillRect(72, 80, 16, 18);
  ctx.fillStyle = '#0f1115';
  ctx.beginPath();
  ctx.arc(80, 95, 5, 0, Math.PI * 2);
  ctx.fill();

  // Outer cage rim & blades
  ctx.fillStyle = '#252830';
  ctx.beginPath();
  ctx.arc(80, 48, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f1115';
  ctx.beginPath();
  ctx.arc(80, 48, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(80, 48);
  ctx.fillStyle = 'rgba(48, 54, 66, 0.9)';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.ellipse(15, 0, 12, 6, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Swirl grille ribs
  ctx.strokeStyle = 'rgba(72, 78, 92, 0.85)';
  ctx.lineWidth = 1.2;
  for (const r of [14, 20, 26, 30]) {
    ctx.beginPath();
    ctx.arc(80, 48, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(80 + Math.cos(a) * 11, 48 + Math.sin(a) * 11);
    ctx.quadraticCurveTo(
      80 + Math.cos(a + 0.45) * 20,
      48 + Math.sin(a + 0.45) * 20,
      80 + Math.cos(a + 0.25) * 30,
      48 + Math.sin(a + 0.25) * 30
    );
    ctx.stroke();
  }

  // Swirling silver-blue-black ARNO center badge
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(80, 48, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(80, 48, 9.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ARNO', 80, 48.2);

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 58, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('DE MESA', 10, 14);

  return c.toDataURL('image/png');
}
