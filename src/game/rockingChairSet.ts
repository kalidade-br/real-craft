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

export const ROCKING_CHAIR_ID = 'cadeira_balanco_fibra';
export const ROCKING_CHAIR_IDS = new Set<string>([ROCKING_CHAIR_ID]);

export const RC_W = 0.62;
export const RC_D = 0.78;
export const RC_H = 1.12;

export interface RockingChairHandle {
  update: (dt: number) => void;
  rock: () => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'wood' | 'click';
  };
  dispose: () => void;
}

function hexToRgb01(hex: string): [number, number, number] {
  const c = Color3.FromHexString(hex);
  return [c.r, c.g, c.b];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
  mesh.metadata = { furnitureUid: uid, furnitureId: ROCKING_CHAIR_ID, partKey, partLabel };
}

/**
 * Seamless brown synthetic fiber ("junco / fibra sintética") basketweave texture for wrapped tubes.
 */
function createWrappedFiberTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`rc_wrp_${uid}`, { width: S, height: S }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(31415);

  ctx.fillStyle = '#5c412f';
  ctx.fillRect(0, 0, S, S);

  // Tightly wrapped glossy brown ribbon bands
  const bandH = 12;
  for (let y = 0; y < S; y += bandH) {
    const shade = 0.88 + rnd() * 0.24;
    const r = Math.min(255, Math.round(148 * shade));
    const g = Math.min(255, Math.round(111 * shade));
    const b = Math.min(255, Math.round(86 * shade));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y + 1, S, bandH - 2);
    // Subtle glossy rib highlight
    ctx.fillStyle = 'rgba(232,202,175,0.22)';
    ctx.fillRect(0, y + 2, S, 2);
    // Dark seam shadow
    ctx.fillStyle = 'rgba(42,27,18,0.52)';
    ctx.fillRect(0, y + bandH - 1.5, S, 1.5);
  }

  // Cross-hatching ribbon sheen
  for (let x = 0; x < S; x += 28) {
    ctx.fillStyle = 'rgba(62,42,30,0.25)';
    ctx.fillRect(x, 0, 2, S);
  }

  tex.update();
  return tex;
}

/**
 * Open woven lattice synthetic wicker texture (with genuine alpha gaps so light shows through backrest & seat!).
 */
function createOpenWeaveTexture(scene: Scene, uid: string): DynamicTexture {
  const S = 512;
  const tex = new DynamicTexture(`rc_wv_${uid}`, { width: S, height: S }, scene, false);
  tex.hasAlpha = true;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const rnd = mulberry32(77219);

  // Clear transparent background so the spaces between strands are open!
  ctx.clearRect(0, 0, S, S);

  const cols = 12;
  const rows = 20;
  const colW = S / cols;
  const rowH = S / rows;

  // Vertical support straps underneath
  for (let c = 0; c < cols; c++) {
    const x = c * colW + colW * 0.22;
    const w = colW * 0.56;
    const shade = 0.86 + rnd() * 0.2;
    ctx.fillStyle = `rgb(${Math.round(134 * shade)},${Math.round(98 * shade)},${Math.round(74 * shade)})`;
    ctx.fillRect(x, 0, w, S);
    ctx.fillStyle = 'rgba(220,188,162,0.18)';
    ctx.fillRect(x + 2, 0, w * 0.35, S);
    ctx.fillStyle = 'rgba(48,32,22,0.38)';
    ctx.fillRect(x + w - 2, 0, 2, S);
  }

  // Horizontal woven ribbons weaving over-and-under vertically!
  for (let r = 0; r < rows; r++) {
    const y = r * rowH + rowH * 0.16;
    const h = rowH * 0.62;
    const shade = 0.88 + rnd() * 0.22;
    const baseR = Math.round(156 * shade);
    const baseG = Math.round(118 * shade);
    const baseB = Math.round(90 * shade);

    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const over = (r + c) % 2 === 0;
      if (over) {
        ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        ctx.fillRect(x, y, colW, h);
        // Glossy top plastic fiber ridge
        ctx.fillStyle = 'rgba(240,214,190,0.3)';
        ctx.fillRect(x, y + 2, colW, h * 0.3);
        ctx.fillStyle = 'rgba(54,36,24,0.45)';
        ctx.fillRect(x, y + h - 2, colW, 2);
      } else {
        // Under-segment slightly darker with edge shadow from vertical strand
        ctx.fillStyle = `rgb(${Math.round(baseR * 0.72)},${Math.round(baseG * 0.72)},${Math.round(baseB * 0.72)})`;
        ctx.fillRect(x, y + 1, colW * 0.24, h - 2);
        ctx.fillRect(x + colW * 0.76, y + 1, colW * 0.24, h - 2);
      }
    }
  }

  tex.update();
  return tex;
}

// =========================================================================
// TEMPLATE & CARCASS MESHES
// =========================================================================

export function buildRockingChairTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Base steel runner silhouette
  b.addBox(-0.26, 0.14, 0.02, 0.04, 0.28, 0.66, '#5a6068');
  b.addBox(0.26, 0.14, 0.02, 0.04, 0.28, 0.66, '#5a6068');
  // Seat silhouette
  b.addBox(0, 0.42, 0.06, 0.56, 0.05, 0.48, '#8d6a50');
  // Tall reclined backrest silhouette
  b.addBox(0, 0.78, -0.22, 0.56, 0.68, 0.06, '#8d6a50');
  // Armrest silhouettes
  b.addBox(-0.27, 0.58, 0.05, 0.05, 0.06, 0.48, '#8d6a50');
  b.addBox(0.27, 0.58, 0.05, 0.05, 0.06, 0.48, '#8d6a50');
  return b.toMesh('tpl_cadeira_balanco_fibra', scene, material);
}

export function buildRockingChairCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Tiny hidden structural anchor centered on floor
  b.addBox(0, 0.03, 0, 0.24, 0.03, 0.24, '#5a6068');
  return b.toMesh('carcass_cadeira_balanco_fibra', scene, material);
}

// =========================================================================
// FULL DETAILED ROCKING CHAIR WITH STEEL SPRINGS & SMOOTH GLIDER MOTION
// =========================================================================

export function attachRockingChairParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): RockingChairHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Materials ---
  const steelMat = reg(new StandardMaterial(`rc_st_${uid}`, scene));
  steelMat.diffuseColor = new Color3(0.4, 0.43, 0.46);
  steelMat.specularColor = new Color3(0.95, 0.96, 1.0);
  steelMat.specularPower = 82;

  const rubberMat = reg(new StandardMaterial(`rc_rb_${uid}`, scene));
  rubberMat.diffuseColor = new Color3(0.11, 0.12, 0.14);

  const wrappedTex = reg(createWrappedFiberTexture(scene, uid));
  const wrappedMat = reg(new StandardMaterial(`rc_wm_${uid}`, scene));
  wrappedMat.diffuseTexture = wrappedTex;
  wrappedMat.specularColor = new Color3(0.45, 0.36, 0.28);
  wrappedMat.specularPower = 40;

  const weaveTex = reg(createOpenWeaveTexture(scene, uid));
  const weaveMat = reg(new StandardMaterial(`rc_wvm_${uid}`, scene));
  weaveMat.diffuseTexture = weaveTex;
  weaveMat.useAlphaFromDiffuseTexture = true;
  weaveMat.backFaceCulling = false;
  weaveMat.specularColor = new Color3(0.5, 0.4, 0.32);
  weaveMat.specularPower = 44;

  const halfW = 0.27;

  // =========================================================================
  // 1. STATIONARY DARK STEEL FLOOR BASE + 2 BROWN CROSSBARS + RUBBER CAPS
  // =========================================================================
  [-halfW, halfW].forEach((sx, i) => {
    const baseSidePath = [
      new Vector3(sx, 0.015, 0.35),
      new Vector3(sx, 0.14, 0.32),
      new Vector3(sx, 0.24, 0.22),
      new Vector3(sx, 0.26, -0.05),
      new Vector3(sx, 0.24, -0.26),
      new Vector3(sx, 0.14, -0.32),
      new Vector3(sx, 0.015, -0.34),
    ];
    const baseTube = reg(
      MeshBuilder.CreateTube(
        `rc_bt_${uid}_${i}`,
        { path: baseSidePath, radius: 0.015, tessellation: 10, cap: Mesh.CAP_ALL },
        scene
      )
    );
    baseTube.parent = parent;
    baseTube.material = steelMat;
    tagPickable(baseTube, uid, 'base', 'Base de Aço');

    // Black rubber floor caps on front & rear feet
    [0.35, -0.34].forEach((fz, j) => {
      const cap = reg(
        MeshBuilder.CreateCylinder(
          `rc_cp_${uid}_${i}_${j}`,
          { diameter: 0.038, height: 0.026, tessellation: 10 },
          scene
        )
      );
      cap.parent = parent;
      cap.position.set(sx, 0.013, fz);
      cap.material = rubberMat;
      cap.isPickable = false;
    });

    // Subtle coiled spring struts connecting fixed base to rocking shell!
    [0.14, -0.14].forEach((sz, k) => {
      const spring = reg(
        MeshBuilder.CreateCylinder(
          `rc_sp_${uid}_${i}_${k}`,
          { diameter: 0.026, height: 0.12, tessellation: 8 },
          scene
        )
      );
      spring.parent = parent;
      spring.position.set(sx, 0.30, sz);
      spring.material = steelMat;
      spring.isPickable = false;
    });
  });

  // 2 horizontal woven-brown crossbars (footrest bar + mid tie bar)
  [
    [0.06, 0.34],
    [0.24, 0.22],
  ].forEach(([by, bz], i) => {
    const bar = reg(
      MeshBuilder.CreateCylinder(
        `rc_cb_${uid}_${i}`,
        { diameter: 0.03, height: halfW * 2, tessellation: 10 },
        scene
      )
    );
    bar.parent = parent;
    bar.position.set(0, by, bz);
    bar.rotation.z = Math.PI * 0.5;
    bar.material = wrappedMat;
    tagPickable(bar, uid, 'base', 'Barra de Apoio Marrom');
  });

  // =========================================================================
  // 2. ROCKING CHAIR SHELL (pivots smoothly around steel spring center!)
  // =========================================================================
  const rockPivot = reg(new TransformNode(`rc_rp_${uid}`, scene));
  rockPivot.parent = parent;
  rockPivot.position.set(0, 0.36, 0);

  // Curved wrapped brown tubular side frames + signature C-curve front loop + high backrest posts!
  [-halfW, halfW].forEach((sx, i) => {
    const framePath = [
      // Under-seat rear going forward
      new Vector3(sx, 0.02, -0.16),
      new Vector3(sx, 0.05, 0.18),
      // Signature front downward C-scroll loop!
      new Vector3(sx, 0.03, 0.30),
      new Vector3(sx, -0.05, 0.34),
      new Vector3(sx, -0.12, 0.29),
      new Vector3(sx, -0.12, 0.20),
    ];
    const loopTube = reg(
      MeshBuilder.CreateTube(
        `rc_lp_${uid}_${i}`,
        { path: framePath, radius: 0.018, tessellation: 10, cap: Mesh.CAP_ALL },
        scene
      )
    );
    loopTube.parent = rockPivot;
    loopTube.material = wrappedMat;
    tagPickable(loopTube, uid, 'seat', 'Cadeira de Balanço');

    // Backrest post rising from rear seat edge & reclining gently back!
    const postPath = [
      new Vector3(sx, 0.04, -0.17),
      new Vector3(sx, 0.32, -0.23),
      new Vector3(sx, 0.72, -0.32),
    ];
    const post = reg(
      MeshBuilder.CreateTube(
        `rc_pt_${uid}_${i}`,
        { path: postPath, radius: 0.017, tessellation: 10, cap: Mesh.CAP_ALL },
        scene
      )
    );
    post.parent = rockPivot;
    post.material = wrappedMat;
    tagPickable(post, uid, 'seat', 'Cadeira de Balanço');

    // Black plastic end-caps at top corners of backrest (matches photo!)
    const topCap = reg(
      MeshBuilder.CreateCylinder(
        `rc_tc_${uid}_${i}`,
        { diameter: 0.036, height: 0.034, tessellation: 10 },
        scene
      )
    );
    topCap.parent = rockPivot;
    topCap.position.set(sx, 0.735, -0.324);
    topCap.rotation.x = -0.22;
    topCap.material = rubberMat;
    topCap.isPickable = false;

    // Gracefully arched wrapped brown armrests!
    const armPath = [
      new Vector3(sx, 0.32, -0.23),
      new Vector3(sx, 0.28, -0.02),
      new Vector3(sx, 0.22, 0.17),
      new Vector3(sx, 0.12, 0.24),
      new Vector3(sx, 0.05, 0.25),
    ];
    const arm = reg(
      MeshBuilder.CreateTube(
        `rc_arm_${uid}_${i}`,
        { path: armPath, radius: 0.019, tessellation: 10, cap: Mesh.CAP_ALL },
        scene
      )
    );
    arm.parent = rockPivot;
    arm.material = wrappedMat;
    tagPickable(arm, uid, 'seat', 'Apoio de Braço');
  });

  // Top horizontal backrest crossbar & front rolled seat crossbar
  const topBar = reg(
    MeshBuilder.CreateCylinder(
      `rc_tb_${uid}`,
      { diameter: 0.03, height: halfW * 2, tessellation: 10 },
      scene
    )
  );
  topBar.parent = rockPivot;
  topBar.position.set(0, 0.71, -0.318);
  topBar.rotation.z = Math.PI * 0.5;
  topBar.material = wrappedMat;
  tagPickable(topBar, uid, 'seat', 'Cadeira de Balanço');

  const frontRoll = reg(
    MeshBuilder.CreateCylinder(
      `rc_fr_${uid}`,
      { diameter: 0.036, height: halfW * 2, tessellation: 12 },
      scene
    )
  );
  frontRoll.parent = rockPivot;
  frontRoll.position.set(0, 0.048, 0.285);
  frontRoll.rotation.z = Math.PI * 0.5;
  frontRoll.material = wrappedMat;
  tagPickable(frontRoll, uid, 'seat', 'Assento de Fibra');

  // --- Open woven synthetic-fiber seat panel ---
  const seatPanel = reg(
    MeshBuilder.CreatePlane(
      `rc_spn_${uid}`,
      { width: halfW * 2 - 0.01, height: 0.45, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  seatPanel.parent = rockPivot;
  seatPanel.position.set(0, 0.056, 0.06);
  seatPanel.rotation.x = Math.PI * 0.5 - 0.05;
  seatPanel.material = weaveMat;
  tagPickable(seatPanel, uid, 'seat', 'Assento Trançado');

  // --- Open woven tall reclined backrest panel ---
  const backPanel = reg(
    MeshBuilder.CreatePlane(
      `rc_bpn_${uid}`,
      { width: halfW * 2 - 0.01, height: 0.69, sideOrientation: Mesh.DOUBLESIDE },
      scene
    )
  );
  backPanel.parent = rockPivot;
  backPanel.position.set(0, 0.375, -0.244);
  backPanel.rotation.x = -0.22;
  backPanel.material = weaveMat;
  tagPickable(backPanel, uid, 'seat', 'Encosto Trançado');

  // --- Soothing rocking spring physics ---
  let rockAmp = 0.045; // tiny inviting idle sway
  let rockPhase = 0;

  return {
    update: (dt: number) => {
      const cdt = Math.min(0.05, Math.max(0, dt));
      if (rockAmp > 0.001) {
        rockPhase += cdt * 3.8;
        rockPivot.rotation.x = Math.sin(rockPhase) * rockAmp;
        // Gently settles back toward calm rest
        rockAmp *= Math.pow(0.76, cdt);
      } else {
        rockPivot.rotation.x = 0;
      }
    },
    rock: () => {
      rockAmp = Math.min(0.14, rockAmp + 0.095);
    },
    interact: () => {
      rockAmp = Math.min(0.14, rockAmp + 0.095);
      return { msg: 'Balançando na cadeira de fibra!', sound: 'wood' };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =========================================================================
// 2D CATALOG PREVIEW
// =========================================================================

export function renderRockingChairPreviewDataUrl(): string {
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
  ctx.fillRect(42, 102, 76, 5);

  // Dark steel base tubes
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(52, 102);
  ctx.lineTo(56, 76);
  ctx.lineTo(104, 76);
  ctx.lineTo(108, 102);
  ctx.stroke();

  // Woven brown backrest
  ctx.fillStyle = '#8b664b';
  ctx.fillRect(54, 18, 52, 46);
  ctx.fillStyle = '#5c412f';
  for (let y = 22; y < 64; y += 6) ctx.fillRect(54, y, 52, 2);
  for (let x = 58; x < 104; x += 8) ctx.fillRect(x, 18, 2, 46);

  // Seat
  ctx.fillStyle = '#9c785c';
  ctx.fillRect(50, 62, 60, 10);

  // Wrapped brown curved armrests & C-scroll front loop
  ctx.strokeStyle = '#a27c5e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(52, 36);
  ctx.quadraticCurveTo(44, 52, 48, 70);
  ctx.moveTo(108, 36);
  ctx.quadraticCurveTo(116, 52, 112, 70);
  ctx.stroke();

  // Crossbar
  ctx.fillStyle = '#7d5b42';
  ctx.fillRect(52, 92, 56, 5);

  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(6, 5, 60, 13);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('BALANÇA', 10, 14);

  return c.toDataURL('image/png');
}
