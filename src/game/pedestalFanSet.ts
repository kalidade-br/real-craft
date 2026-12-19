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

export const PEDESTAL_FAN_ID = 'ventilador_coluna_arno';
export const PEDESTAL_FAN_IDS = new Set<string>([PEDESTAL_FAN_ID]);

// Requested size: 1.5 blocks tall!
export const FAN_W = 0.62;
export const FAN_H = 1.5;
export const FAN_D = 0.56;

const CAGE_RADIUS = 0.305;
const CAGE_CENTER_Y = 1.19; // top at 1.19 + 0.305 ≈ 1.50m (1.5 blocks!)
const CAGE_DEPTH = 0.145;

export interface PedestalFanHandle {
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
  mesh.metadata = { furnitureUid: uid, furnitureId: PEDESTAL_FAN_ID, partKey, partLabel };
}

/**
 * Generates an alpha-masked black front/rear radial grille texture matching
 * the dense curved Arno safety cage lattice from the photo!
 */
function createFanGrilleTexture(
  scene: Scene,
  uid: string,
  suffix: string,
  curved: boolean
): DynamicTexture {
  const S = 512;
  const cx = S * 0.5;
  const cy = S * 0.5;
  const outerR = S * 0.49;

  const tex = new DynamicTexture(`pf_gr_${suffix}_${uid}`, { width: S, height: S }, scene, false);
  tex.hasAlpha = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, S, S);

  // Concentric structural rings
  const ringRadii = curved
    ? [0.21, 0.34, 0.48, 0.62, 0.76, 0.89, 0.96]
    : [0.24, 0.42, 0.60, 0.78, 0.94];
  for (const rf of ringRadii) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * rf, 0, Math.PI * 2);
    ctx.strokeStyle = rf >= 0.94 ? '#15171b' : '#24272d';
    ctx.lineWidth = rf >= 0.94 ? 14 : rf === 0.21 ? 9 : 4.2;
    ctx.stroke();
  }

  // Dense curved/radial safety ribs (matching the distinctive Arno swirl front grille!)
  const ribCount = curved ? 54 : 36;
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    const r0 = outerR * (curved ? 0.20 : 0.22);
    const r1 = outerR * 0.96;
    const x0 = cx + Math.cos(a) * r0;
    const y0 = cy + Math.sin(a) * r0;
    const midA = a + (curved ? 0.24 : 0.0);
    const mx = cx + Math.cos(midA) * (outerR * 0.58);
    const my = cy + Math.sin(midA) * (outerR * 0.58);
    const endA = a + (curved ? 0.14 : 0.0);
    const x1 = cx + Math.cos(endA) * r1;
    const y1 = cy + Math.sin(endA) * r1;

    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.strokeStyle = i % 3 === 0 ? '#2b2f37' : '#1b1d22';
    ctx.lineWidth = curved ? (i % 3 === 0 ? 4.4 : 2.9) : 3.2;
    ctx.stroke();
  }

  // Solid outer plastic rim collar
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.97, 0, Math.PI * 2);
  ctx.strokeStyle = '#181a1f';
  ctx.lineWidth = 18;
  ctx.stroke();

  // Slight glossy highlight along top edge of rim
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.955, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.strokeStyle = 'rgba(130, 138, 150, 0.35)';
  ctx.lineWidth = 4;
  ctx.stroke();

  if (curved) {
    // Inner solid hub backing ring behind the silver ARNO badge
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.20, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1c21';
    ctx.fill();
  }

  tex.update();
  return tex;
}

/**
 * Generates the signature metallic silver & black circular "ARNO" center badge!
 */
function createArnoBadgeTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const cx = S * 0.5;
  const cy = S * 0.5;
  const tex = new DynamicTexture(`pf_bdg_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Outer metallic silver base
  const grad = ctx.createRadialGradient(cx - 24, cy - 28, 18, cx, cy, 128);
  grad.addColorStop(0, '#e5e7eb');
  grad.addColorStop(0.65, '#9ca3af');
  grad.addColorStop(1, '#525866');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Dark recessed border ring
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.strokeStyle = '#1c1f24';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Iconic curved black accent cutouts left & right (matching photo!)
  ctx.strokeStyle = '#181a1f';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, 90, Math.PI * 0.78, Math.PI * 1.22);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 90, -Math.PI * 0.22, Math.PI * 0.22);
  ctx.stroke();

  // Top & bottom subtle black arch slots
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 90, Math.PI * 1.38, Math.PI * 1.62);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 90, Math.PI * 0.38, Math.PI * 0.62);
  ctx.stroke();

  // Inner black pill center oval
  ctx.beginPath();
  ctx.ellipse(cx, cy, 74, 54, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#111317';
  ctx.fill();
  ctx.strokeStyle = '#d1d5db';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Crisp metallic white "ARNO" logo text
  ctx.fillStyle = '#f3f4f6';
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ARNO', cx, cy + 2);

  tex.update();
  return tex;
}

// =========================================================================
// TEMPLATE & CARCASS MESHES
// =========================================================================

export function buildPedestalFanTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Round base footprint approximation + pole + head silhouette for bounding box & ghost preview
  b.addBox(0, 0.03, 0, 0.48, 0.06, 0.48, '#1e2026');
  b.addBox(0, 0.46, 0, 0.055, 0.84, 0.055, '#191b20');
  b.addBox(0, CAGE_CENTER_Y, 0.02, FAN_W, CAGE_RADIUS * 2, 0.24, '#23262d');
  b.addBox(0, CAGE_CENTER_Y, -0.18, 0.16, 0.18, 0.18, '#1c1e24');
  // Silver center badge hint
  b.addBox(0, CAGE_CENTER_Y, 0.15, 0.13, 0.13, 0.02, '#cbd5e1');
  return b.toMesh(`tpl_${PEDESTAL_FAN_ID}`, scene, material);
}

export function buildPedestalFanCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.02, 0, 0.14, 0.04, 0.14, '#1b1d22');
  return b.toMesh(`carcass_${PEDESTAL_FAN_ID}`, scene, material);
}

// =========================================================================
// FULL INTERACTIVE WORKING ARNO PEDESTAL FAN (1.5 BLOCKS TALL!)
// =========================================================================

export function attachPedestalFanParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): PedestalFanHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Materials ---
  const blackMatteMat = reg(new StandardMaterial(`pf_bm_${uid}`, scene));
  blackMatteMat.diffuseColor = new Color3(0.085, 0.09, 0.1);
  blackMatteMat.specularColor = new Color3(0.28, 0.3, 0.34);
  blackMatteMat.specularPower = 30;

  const blackGlossMat = reg(new StandardMaterial(`pf_bg_${uid}`, scene));
  blackGlossMat.diffuseColor = new Color3(0.11, 0.12, 0.135);
  blackGlossMat.specularColor = new Color3(0.55, 0.58, 0.65);
  blackGlossMat.specularPower = 62;

  const bladeMat = reg(new StandardMaterial(`pf_bl_${uid}`, scene));
  bladeMat.diffuseColor = new Color3(0.12, 0.13, 0.15);
  bladeMat.specularColor = new Color3(0.45, 0.48, 0.54);
  bladeMat.specularPower = 48;

  const frontGrilleTex = reg(createFanGrilleTexture(scene, uid, 'f', true));
  const frontGrilleMat = reg(new StandardMaterial(`pf_fgm_${uid}`, scene));
  frontGrilleMat.diffuseTexture = frontGrilleTex;
  frontGrilleMat.useAlphaFromDiffuseTexture = true;
  frontGrilleMat.specularColor = new Color3(0.42, 0.44, 0.5);
  frontGrilleMat.specularPower = 54;
  frontGrilleMat.backFaceCulling = false;

  const rearGrilleTex = reg(createFanGrilleTexture(scene, uid, 'r', false));
  const rearGrilleMat = reg(new StandardMaterial(`pf_rgm_${uid}`, scene));
  rearGrilleMat.diffuseTexture = rearGrilleTex;
  rearGrilleMat.useAlphaFromDiffuseTexture = true;
  rearGrilleMat.specularColor = new Color3(0.32, 0.34, 0.4);
  rearGrilleMat.specularPower = 40;
  rearGrilleMat.backFaceCulling = false;

  const badgeTex = reg(createArnoBadgeTexture(scene, uid));
  const badgeMat = reg(new StandardMaterial(`pf_bdm_${uid}`, scene));
  badgeMat.diffuseTexture = badgeTex;
  badgeMat.specularColor = new Color3(0.75, 0.78, 0.85);
  badgeMat.specularPower = 72;

  const windMat = reg(new StandardMaterial(`pf_wm_${uid}`, scene));
  windMat.diffuseColor = new Color3(0.84, 0.94, 1.0);
  windMat.emissiveColor = new Color3(0.62, 0.82, 0.98);
  windMat.alpha = 0.22;
  windMat.specularColor = new Color3(0, 0, 0);
  windMat.backFaceCulling = false;

  // --- 1. HEAVY ROUND BASE & PEDESTAL COLUMN ---
  const basePlate = reg(
    MeshBuilder.CreateCylinder(
      `pf_base_${uid}`,
      { diameterTop: 0.44, diameterBottom: 0.48, height: 0.048, tessellation: 28 },
      scene
    )
  );
  basePlate.parent = parent;
  basePlate.position.set(0, 0.024, 0);
  basePlate.material = blackMatteMat;
  tagPickable(basePlate, uid, 'power', 'Base do Ventilador');

  // Raised circular central collar around the pole
  const baseCollar = reg(
    MeshBuilder.CreateCylinder(
      `pf_bcol_${uid}`,
      { diameterTop: 0.11, diameterBottom: 0.18, height: 0.048, tessellation: 22 },
      scene
    )
  );
  baseCollar.parent = parent;
  baseCollar.position.set(0, 0.068, 0);
  baseCollar.material = blackGlossMat;
  tagPickable(baseCollar, uid, 'power', 'Base do Ventilador');

  // Lower outer telescoping tube
  const lowerPole = reg(
    MeshBuilder.CreateCylinder(
      `pf_lp_${uid}`,
      { diameter: 0.048, height: 0.44, tessellation: 16 },
      scene
    )
  );
  lowerPole.parent = parent;
  lowerPole.position.set(0, 0.29, 0);
  lowerPole.material = blackGlossMat;
  tagPickable(lowerPole, uid, 'oscillate', 'Coluna do Ventilador');

  // Mid height-adjustment ring collar + thumb knob
  const midRing = reg(
    MeshBuilder.CreateCylinder(
      `pf_mr_${uid}`,
      { diameter: 0.068, height: 0.055, tessellation: 16 },
      scene
    )
  );
  midRing.parent = parent;
  midRing.position.set(0, 0.515, 0);
  midRing.material = blackMatteMat;
  tagPickable(midRing, uid, 'oscillate', 'Trava de Altura');

  // Upper inner pole rising to neck hinge
  const upperPole = reg(
    MeshBuilder.CreateCylinder(
      `pf_up_${uid}`,
      { diameter: 0.042, height: 0.36, tessellation: 16 },
      scene
    )
  );
  upperPole.parent = parent;
  upperPole.position.set(0, 0.70, 0);
  upperPole.material = blackGlossMat;
  tagPickable(upperPole, uid, 'oscillate', 'Coluna Superior');

  // Subtle curved black power cord dropping from motor neck to the floor behind the pole!
  const cord = reg(
    MeshBuilder.CreateTube(
      `pf_cord_${uid}`,
      {
        path: [
          new Vector3(0.02, 0.88, -0.07),
          new Vector3(0.06, 0.64, -0.14),
          new Vector3(0.09, 0.36, -0.17),
          new Vector3(0.11, 0.08, -0.19),
          new Vector3(0.12, 0.015, -0.22),
        ],
        radius: 0.0055,
        tessellation: 6,
      },
      scene
    )
  );
  cord.parent = parent;
  cord.material = blackMatteMat;
  cord.isPickable = false;

  // --- 2. OSCILLATING HEAD PIVOT (rotates smoothly left/right around Y!) ---
  const oscPivot = reg(new TransformNode(`pf_osc_${uid}`, scene));
  oscPivot.parent = parent;
  oscPivot.position.set(0, 0.86, 0);

  // Lower neck bracket cradling the fan head + side tilt adjustment knob (visible in photo!)
  const neckBracket = reg(
    MeshBuilder.CreateBox(
      `pf_nb_${uid}`,
      { width: 0.07, height: 0.14, depth: 0.13 },
      scene
    )
  );
  neckBracket.parent = oscPivot;
  neckBracket.position.set(0, 0.05, -0.02);
  neckBracket.material = blackGlossMat;
  tagPickable(neckBracket, uid, 'oscillate', 'Pescoço (Giro Automático)');

  const tiltKnob = reg(
    MeshBuilder.CreateCylinder(
      `pf_tk_${uid}`,
      { diameter: 0.044, height: 0.105, tessellation: 14 },
      scene
    )
  );
  tiltKnob.parent = oscPivot;
  tiltKnob.rotation.z = Math.PI * 0.5;
  tiltKnob.position.set(0, 0.02, -0.02);
  tiltKnob.material = blackMatteMat;
  tagPickable(tiltKnob, uid, 'oscillate', 'Botão de Giro / Inclinação');

  // Slight upward tilt matching the photo perspective!
  const headPivot = reg(new TransformNode(`pf_head_${uid}`, scene));
  headPivot.parent = oscPivot;
  headPivot.position.set(0, CAGE_CENTER_Y - 0.86, 0.03); // y = 0.33 above oscPivot -> 1.19m world Y!
  headPivot.rotation.x = -0.14;

  // --- 3. REAR MOTOR HOUSING & OSCILLATION PIN ---
  const motorBody = reg(
    MeshBuilder.CreateCylinder(
      `pf_mot_${uid}`,
      { diameterTop: 0.14, diameterBottom: 0.165, height: 0.18, tessellation: 20 },
      scene
    )
  );
  motorBody.parent = headPivot;
  motorBody.rotation.x = Math.PI * 0.5;
  motorBody.position.set(0, -0.02, -0.16);
  motorBody.material = blackMatteMat;
  tagPickable(motorBody, uid, 'oscillate', 'Motor (Giro Automático)');

  const motorCap = reg(
    MeshBuilder.CreateSphere(
      `pf_mcap_${uid}`,
      { diameter: 0.14, segments: 12 },
      scene
    )
  );
  motorCap.parent = headPivot;
  motorCap.position.set(0, -0.02, -0.245);
  motorCap.scaling.set(1, 1, 0.6);
  motorCap.material = blackGlossMat;
  tagPickable(motorCap, uid, 'oscillate', 'Tampa do Motor');

  // Oscillation push-pull pin on top of motor housing
  const oscPin = reg(
    MeshBuilder.CreateCylinder(
      `pf_opin_${uid}`,
      { diameter: 0.024, height: 0.06, tessellation: 10 },
      scene
    )
  );
  oscPin.parent = headPivot;
  oscPin.position.set(0, 0.08, -0.17);
  oscPin.material = blackGlossMat;
  tagPickable(oscPin, uid, 'oscillate', 'Pino de Oscilação');

  // --- 4. DEEP 3D BLACK SAFETY CAGE (FRONT + REAR + SIDE RIBS + CLIPS) ---
  // Front & rear outer rim torus rings
  const frontRim = reg(
    MeshBuilder.CreateTorus(
      `pf_frim_${uid}`,
      { diameter: CAGE_RADIUS * 2, thickness: 0.024, tessellation: 40 },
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
      `pf_rrim_${uid}`,
      { diameter: CAGE_RADIUS * 2 - 0.012, thickness: 0.022, tessellation: 40 },
      scene
    )
  );
  rearRim.parent = headPivot;
  rearRim.rotation.x = Math.PI * 0.5;
  rearRim.position.set(0, 0, -CAGE_DEPTH * 0.5);
  rearRim.material = blackMatteMat;
  tagPickable(rearRim, uid, 'power', 'Grade Traseira');

  // Mid side ring (gives the unmistakable layered thick cage side profile in the photo!)
  const midCageRing = reg(
    MeshBuilder.CreateTorus(
      `pf_mrim_${uid}`,
      { diameter: CAGE_RADIUS * 2 + 0.016, thickness: 0.015, tessellation: 40 },
      scene
    )
  );
  midCageRing.parent = headPivot;
  midCageRing.rotation.x = Math.PI * 0.5;
  midCageRing.position.set(0, 0, 0.0);
  midCageRing.material = blackGlossMat;
  midCageRing.isPickable = false;

  // 28 radial side cage bars bridging front rim to rear rim!
  const sideBarCount = 28;
  for (let i = 0; i < sideBarCount; i++) {
    const a = (i / sideBarCount) * Math.PI * 2;
    const bx = Math.cos(a) * (CAGE_RADIUS + 0.002);
    const by = Math.sin(a) * (CAGE_RADIUS + 0.002);
    const bar = reg(
      MeshBuilder.CreateBox(
        `pf_sb_${uid}_${i}`,
        { width: 0.008, height: 0.012, depth: CAGE_DEPTH },
        scene
      )
    );
    bar.parent = headPivot;
    bar.position.set(bx, by, 0);
    bar.rotation.z = a;
    bar.material = blackMatteMat;
    bar.isPickable = false;
  }

  // 4 side locking latch clips around the outer perimeter (matching the photo!)
  [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((a, i) => {
    const clip = reg(
      MeshBuilder.CreateBox(
        `pf_clp_${uid}_${i}`,
        { width: 0.022, height: 0.044, depth: 0.055 },
        scene
      )
    );
    clip.parent = headPivot;
    clip.position.set(Math.cos(a) * (CAGE_RADIUS + 0.014), Math.sin(a) * (CAGE_RADIUS + 0.014), 0.018);
    clip.rotation.z = a;
    clip.material = blackGlossMat;
    clip.isPickable = false;
  });

  // Alpha-textured curved front safety grille disc
  const frontDisc = reg(
    MeshBuilder.CreateDisc(
      `pf_fd_${uid}`,
      { radius: CAGE_RADIUS, tessellation: 44, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  frontDisc.parent = headPivot;
  frontDisc.position.set(0, 0, CAGE_DEPTH * 0.5 + 0.006);
  // Face forward (+Z)
  frontDisc.rotation.y = Math.PI;
  frontDisc.material = frontGrilleMat;
  tagPickable(frontDisc, uid, 'power', 'Ventilador ARNO (Velocidade)');

  // Alpha-textured rear safety grille disc
  const rearDisc = reg(
    MeshBuilder.CreateDisc(
      `pf_rd_${uid}`,
      { radius: CAGE_RADIUS - 0.006, tessellation: 40, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  rearDisc.parent = headPivot;
  rearDisc.position.set(0, 0, -CAGE_DEPTH * 0.5 - 0.004);
  rearDisc.material = rearGrilleMat;
  tagPickable(rearDisc, uid, 'power', 'Ventilador ARNO (Velocidade)');

  // Signature metallic silver & black "ARNO" center logo badge on front grille!
  const badgeDisc = reg(
    MeshBuilder.CreateCylinder(
      `pf_bdg_${uid}`,
      { diameter: 0.132, height: 0.016, tessellation: 28 },
      scene
    )
  );
  badgeDisc.parent = headPivot;
  badgeDisc.rotation.x = Math.PI * 0.5;
  badgeDisc.position.set(0, 0, CAGE_DEPTH * 0.5 + 0.014);
  badgeDisc.material = blackGlossMat;
  tagPickable(badgeDisc, uid, 'power', 'Ventilador ARNO');

  const badgeFace = reg(
    MeshBuilder.CreateDisc(
      `pf_bdf_${uid}`,
      { radius: 0.064, tessellation: 28, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  badgeFace.parent = headPivot;
  badgeFace.position.set(0, 0, CAGE_DEPTH * 0.5 + 0.023);
  badgeFace.rotation.y = Math.PI;
  badgeFace.material = badgeMat;
  tagPickable(badgeFace, uid, 'power', 'Logo ARNO (Velocidade)');

  // --- 5. SPINNING 6-BLADE ROTOR INSIDE THE CAGE ---
  const rotorPivot = reg(new TransformNode(`pf_rot_${uid}`, scene));
  rotorPivot.parent = headPivot;
  rotorPivot.position.set(0, 0, -0.005);

  const hub = reg(
    MeshBuilder.CreateCylinder(
      `pf_hub_${uid}`,
      { diameterTop: 0.075, diameterBottom: 0.095, height: 0.055, tessellation: 18 },
      scene
    )
  );
  hub.parent = rotorPivot;
  hub.rotation.x = Math.PI * 0.5;
  hub.material = blackGlossMat;
  hub.isPickable = false;

  // 6 wide curved Arno Turbo-style black paddle blades
  const bladeCount = 6;
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const arm = reg(new TransformNode(`pf_ba_${uid}_${i}`, scene));
    arm.parent = rotorPivot;
    arm.rotation.z = angle;

    const blade = reg(
      MeshBuilder.CreateBox(
        `pf_bl_${uid}_${i}`,
        { width: 0.21, height: 0.115, depth: 0.009 },
        scene
      )
    );
    blade.parent = arm;
    blade.position.set(0.145, 0.015, 0);
    blade.rotation.x = 0.44; // aerodynamic pitch!
    blade.rotation.z = -0.18; // subtle swept shape
    blade.material = bladeMat;
    blade.isPickable = false;
  }

  // --- 6. SUBTLE WORKING AIRFLOW STREAKS (drifting forward +Z when ON!) ---
  const windStreaks: { mesh: Mesh; phase: number; ox: number; oy: number }[] = [];
  [
    { ox: -0.12, oy: 0.08, p: 0.0 },
    { ox: 0.11, oy: -0.06, p: 0.22 },
    { ox: 0.0, oy: 0.14, p: 0.44 },
    { ox: -0.09, oy: -0.12, p: 0.66 },
    { ox: 0.14, oy: 0.06, p: 0.85 },
  ].forEach((cfg, i) => {
    const w = reg(
      MeshBuilder.CreateBox(
        `pf_wind_${uid}_${i}`,
        { width: 0.012, height: 0.008, depth: 0.16 },
        scene
      )
    );
    w.parent = headPivot;
    w.material = windMat;
    w.isPickable = false;
    windStreaks.push({ mesh: w, phase: cfg.p, ox: cfg.ox, oy: cfg.oy });
  });

  // --- Runtime Animation State ---
  // Starts ON (speed 2, oscillating) so the fan immediately spins and works!
  let speedLevel = 2; // 0 = off, 1 = low, 2 = med, 3 = high
  let oscillating = true;
  let currentOmega = 18.0; // rad/s
  let oscPhase = 0.0;
  let oscAngle = 0.0;

  const targetOmegas = [0, 10.5, 19.5, 31.0];

  return {
    update: (dt: number) => {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      const targetOmega = targetOmegas[speedLevel] ?? 0;
      const accel = speedLevel > 0 ? 4.2 : 1.5; // realistic spin-up & slower coast-down!
      currentOmega += (targetOmega - currentOmega) * Math.min(1, safeDt * accel);

      if (currentOmega > 0.05) {
        rotorPivot.rotation.z -= currentOmega * safeDt;
      }

      // Smooth horizontal oscillation sweep (±36°) when oscillating AND powered on
      if (oscillating && speedLevel > 0) {
        const oscSpeed = 0.62 + speedLevel * 0.14;
        oscPhase += safeDt * oscSpeed;
        const targetOsc = Math.sin(oscPhase) * 0.63;
        oscAngle += (targetOsc - oscAngle) * Math.min(1, safeDt * 6);
      }
      oscPivot.rotation.y = oscAngle;
      // Oscillation pin slightly recessed when engaged
      oscPin.position.y = oscillating ? 0.068 : 0.088;

      // Update translucent airflow breeze streaks proportional to blade speed
      const windStrength = Math.min(1, currentOmega / 22);
      const showWind = windStrength > 0.08;
      windMat.alpha = showWind ? 0.08 + windStrength * 0.18 : 0;
      for (const s of windStreaks) {
        s.mesh.setEnabled(showWind);
        if (!showWind) continue;
        s.phase = (s.phase + safeDt * (0.9 + windStrength * 1.45)) % 1;
        const dist = CAGE_DEPTH * 0.5 + 0.08 + s.phase * 0.68;
        s.mesh.position.set(
          s.ox * (1 + s.phase * 0.35),
          s.oy * (1 + s.phase * 0.25),
          dist
        );
        const fadeScale = Math.sin(s.phase * Math.PI);
        s.mesh.scaling.set(1, 1, 0.6 + fadeScale * 0.9);
      }
    },
    interact: (partKey?: string) => {
      if (partKey === 'oscillate') {
        oscillating = !oscillating;
        return {
          msg: oscillating
            ? 'Giro automático do ventilador LIGADO!'
            : 'Giro automático do ventilador DESLIGADO!',
          sound: 'snap',
          flag: oscillating,
        };
      }
      // Cycle speed: 0 -> 1 -> 2 -> 3 -> 0
      speedLevel = (speedLevel + 1) % 4;
      const labels = [
        'Ventilador DESLIGADO',
        'Ventilador na Velocidade 1 (Fraca)',
        'Ventilador na Velocidade 2 (Média)',
        'Ventilador na Velocidade 3 (Forte)',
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

export function renderPedestalFanPreviewDataUrl(): string {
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
  ctx.beginPath();
  ctx.ellipse(80, 108, 28, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Round black base & pole
  ctx.fillStyle = '#181a1f';
  ctx.beginPath();
  ctx.ellipse(80, 104, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#252830';
  ctx.fillRect(76, 60, 8, 42);
  // Mid knob & neck bracket
  ctx.fillRect(73, 76, 14, 5);
  ctx.fillStyle = '#1c1f25';
  ctx.fillRect(74, 56, 12, 10);

  // Cage shadow/depth ring
  ctx.fillStyle = '#15171c';
  ctx.beginPath();
  ctx.arc(83, 40, 29, 0, Math.PI * 2);
  ctx.fill();

  // Outer glossy black rim
  ctx.fillStyle = '#272b33';
  ctx.beginPath();
  ctx.arc(79, 40, 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f1115';
  ctx.beginPath();
  ctx.arc(79, 40, 25, 0, Math.PI * 2);
  ctx.fill();

  // 6 blurred spinning fan blades
  ctx.save();
  ctx.translate(79, 40);
  ctx.fillStyle = 'rgba(42, 48, 58, 0.9)';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.ellipse(13, 0, 10, 5, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Concentric grille rings
  ctx.strokeStyle = 'rgba(72, 78, 92, 0.85)';
  ctx.lineWidth = 1.2;
  for (const r of [11, 16, 21, 25]) {
    ctx.beginPath();
    ctx.arc(79, 40, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Curved swirl radial ribs
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(79 + Math.cos(a) * 8, 40 + Math.sin(a) * 8);
    ctx.quadraticCurveTo(
      79 + Math.cos(a + 0.3) * 16,
      40 + Math.sin(a + 0.3) * 16,
      79 + Math.cos(a + 0.15) * 25,
      40 + Math.sin(a + 0.15) * 25
    );
    ctx.stroke();
  }

  // Center metallic silver "ARNO" badge
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(79, 40, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111317';
  ctx.beginPath();
  ctx.ellipse(79, 40, 6.2, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 4.2px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ARNO', 79, 40.3);

  // Subtle cool airflow lines
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.7)';
  ctx.lineWidth = 1.5;
  [
    [116, 29, 134, 27],
    [119, 40, 140, 40],
    [116, 51, 133, 53],
  ].forEach(([x0, y0, x1, y1]) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  });

  // Badge
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 62, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('1.5 BLOCOS', 10, 14);

  return c.toDataURL('image/png');
}
