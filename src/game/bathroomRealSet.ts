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

export const BATH_TOILET_ID = 'privada_branca_banheiro';
export const BATH_SINK_ID = 'pia_marmore_preto_inox';
export const BATH_TRASH_ID = 'lixeira_banheiro_cinza';
export const BATH_TP_HOLDER_ID = 'suporte_papel_higienico';
export const BATH_BRUSH_ID = 'escova_sanitaria_verde';
export const BATH_GREEN_BOTTLES_ID = 'kit_shampoo_verde_banho';
export const BATH_PURPLE_BOTTLES_ID = 'kit_shampoo_roxo_banho';
export const BATH_SOAP_SET_ID = 'saboneteira_pasta_banho';

export const BATHROOM_REAL_IDS = new Set<string>([
  BATH_TOILET_ID,
  BATH_SINK_ID,
  BATH_TRASH_ID,
  BATH_TP_HOLDER_ID,
  BATH_BRUSH_ID,
  BATH_GREEN_BOTTLES_ID,
  BATH_PURPLE_BOTTLES_ID,
  BATH_SOAP_SET_ID,
]);

export interface BathroomItemHandle {
  update: (dt: number) => void;
  interact: (partKey?: string) => {
    msg: string;
    sound: 'water' | 'plastic' | 'fabric' | 'click';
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
      { n: [0, 0, -1], v: [[cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz]], shade: 0.85 },
      { n: [1, 0, 0], v: [[cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz]], shade: 0.94 },
      { n: [-1, 0, 0], v: [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz]], shade: 0.9 },
      { n: [0, 1, 0], v: [[cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz]], shade: 1.05 },
      { n: [0, -1, 0], v: [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]], shade: 0.78 },
    ];
    for (const f of faces) {
      const base = this.positions.length / 3;
      for (const p of f.v) {
        this.positions.push(p[0], p[1], p[2]);
        this.normals.push(f.n[0], f.n[1], f.n[2]);
        this.colors.push(
          Math.min(1, r * f.shade),
          Math.min(1, g * f.shade),
          Math.min(1, b * f.shade),
          1
        );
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

function tag(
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

function createBlackMarbleTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`br_mb_${uid}`, { width: 256, height: 256 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#15181d';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle São Gabriel black granite mineral flecks
  for (let i = 0; i < 650; i++) {
    const v = 35 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},${(0.15 + Math.random() * 0.25).toFixed(2)})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2);
  }
  ctx.strokeStyle = 'rgba(200, 210, 225, 0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * 256, Math.random() * 256);
    ctx.lineTo(Math.random() * 256, Math.random() * 256);
    ctx.stroke();
  }
  tex.update();
  return tex;
}

function createSteelBasinTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`br_st_${uid}`, { width: 256, height: 256 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(110, 100, 12, 128, 128, 130);
  g.addColorStop(0, '#eef2f6');
  g.addColorStop(0.42, '#b8c0c9');
  g.addColorStop(0.8, '#8a929c');
  g.addColorStop(1, '#586068');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // Concentric brushed stainless glint
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  for (let r = 18; r < 120; r += 7) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  tex.update();
  return tex;
}

function createPasteLabelTexture(scene: Scene, uid: string): DynamicTexture {
  const tex = new DynamicTexture(`br_ps_${uid}`, { width: 128, height: 128 }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#1c2026';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('closeup', 64, 54);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(28, 70, 72, 6);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(42, 82, 44, 5);
  tex.update();
  return tex;
}

// =============================================================================
// TEMPLATE MESHES (ghost preview & bounding boxes)
// =============================================================================

export function buildBathroomTemplateMesh(
  id: string,
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  if (id === BATH_TOILET_ID) {
    b.addBox(0, 0.19, 0.08, 0.34, 0.38, 0.44, '#f1f5f9');
    b.addBox(0, 0.4, 0.12, 0.39, 0.05, 0.46, '#ffffff');
    b.addBox(0, 0.62, -0.17, 0.4, 0.38, 0.22, '#f8fafc');
  } else if (id === BATH_SINK_ID) {
    b.addBox(0, 0.56, 0.24, 1.0, 0.05, 0.48, '#171b22');
    b.addBox(0, 0.64, 0.02, 1.0, 0.12, 0.04, '#171b22');
    b.addBox(0, 0.44, 0.26, 0.44, 0.18, 0.32, '#94a3b8');
    b.addBox(0, 0.3, 0.16, 0.07, 0.22, 0.12, '#e2e8f0');
  } else if (id === BATH_TRASH_ID) {
    b.addBox(0, 0.16, 0, 0.28, 0.32, 0.28, '#2563eb');
    b.addBox(0, 0.33, 0, 0.3, 0.04, 0.3, '#6b7280');
  } else if (id === BATH_TP_HOLDER_ID) {
    b.addBox(0, 0.08, 0.08, 0.14, 0.16, 0.14, '#f8fafc');
  } else if (id === BATH_BRUSH_ID) {
    b.addBox(0, 0.07, 0, 0.14, 0.14, 0.14, '#99c2c6');
    b.addBox(0, 0.26, 0, 0.03, 0.3, 0.03, '#e2e8f0');
  } else if (id === BATH_GREEN_BOTTLES_ID) {
    b.addBox(-0.065, 0.13, 0, 0.095, 0.26, 0.075, '#7dd3b0');
    b.addBox(0.065, 0.13, 0, 0.095, 0.26, 0.075, '#86efac');
  } else if (id === BATH_PURPLE_BOTTLES_ID) {
    b.addBox(-0.095, 0.12, 0, 0.068, 0.24, 0.062, '#c084fc');
    b.addBox(0, 0.115, 0, 0.074, 0.23, 0.056, '#a855f7');
    b.addBox(0.095, 0.11, 0, 0.076, 0.22, 0.064, '#d8b4fe');
  } else {
    // BATH_SOAP_SET_ID
    b.addBox(0, 0.025, 0, 0.2, 0.05, 0.18, '#6d4c4c');
    b.addBox(0, 0.075, 0.01, 0.08, 0.09, 0.05, '#1f242d');
  }
  return b.toMesh(`tpl_${id}`, scene, material);
}

export function buildBathroomCarcassMesh(
  id: string,
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.02, 0, 0.04, 0.02, 0.04, '#cbd5e1');
  return b.toMesh(`carcass_${id}`, scene, material);
}

// =============================================================================
// ATTACH INTERACTIVE PARTS FOR EACH SEPARATE BATHROOM ITEM
// =============================================================================

export function attachBathroomParts(
  id: string,
  root: Mesh,
  scene: Scene,
  uid: string
): BathroomItemHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- 1. WHITE TOILET WITH TANK, HINGED LID & FLUSH ---
  if (id === BATH_TOILET_ID) {
    const porcMat = reg(new StandardMaterial(`bt_pc_${uid}`, scene));
    porcMat.diffuseColor = new Color3(0.95, 0.96, 0.97);
    porcMat.specularColor = new Color3(0.75, 0.78, 0.82);
    porcMat.specularPower = 88;

    const chromeMat = reg(new StandardMaterial(`bt_ch_${uid}`, scene));
    chromeMat.diffuseColor = new Color3(0.82, 0.84, 0.88);
    chromeMat.specularColor = new Color3(0.95, 0.96, 0.98);
    chromeMat.specularPower = 110;

    const waterMat = reg(new StandardMaterial(`bt_wt_${uid}`, scene));
    waterMat.diffuseColor = new Color3(0.42, 0.78, 0.95);
    waterMat.emissiveColor = new Color3(0.05, 0.14, 0.22);
    waterMat.alpha = 0.88;

    // Sculpted pedestal base
    const base = reg(
      MeshBuilder.CreateCylinder(
        `bt_bs_${uid}`,
        { diameterTop: 0.28, diameterBottom: 0.31, height: 0.34, tessellation: 16 },
        scene
      )
    );
    base.parent = root;
    base.position.set(0, 0.17, 0.08);
    base.scaling.set(1.0, 1.0, 1.32);
    base.material = porcMat;
    tag(base, uid, id, 'seat', 'Vaso Sanitário (Sentar)');

    // Rounded bowl rim
    const bowl = reg(
      MeshBuilder.CreateCylinder(
        `bt_bw_${uid}`,
        { diameterTop: 0.38, diameterBottom: 0.31, height: 0.14, tessellation: 18 },
        scene
      )
    );
    bowl.parent = root;
    bowl.position.set(0, 0.33, 0.11);
    bowl.scaling.set(0.96, 1.0, 1.24);
    bowl.material = porcMat;
    tag(bowl, uid, id, 'seat', 'Vaso Sanitário (Sentar)');

    // Inner water disc (visible when lid opens!)
    const water = reg(
      MeshBuilder.CreateCylinder(
        `bt_wa_${uid}`,
        { diameter: 0.28, height: 0.02, tessellation: 14 },
        scene
      )
    );
    water.parent = root;
    water.position.set(0, 0.365, 0.11);
    water.scaling.set(0.9, 1.0, 1.12);
    water.material = waterMat;
    water.isPickable = false;

    // Hinged lid pivot at rear of bowl
    const lidPivot = reg(new TransformNode(`bt_lp_${uid}`, scene));
    lidPivot.parent = root;
    lidPivot.position.set(0, 0.405, -0.055);

    const lid = reg(
      MeshBuilder.CreateCylinder(
        `bt_ld_${uid}`,
        { diameter: 0.38, height: 0.032, tessellation: 18 },
        scene
      )
    );
    lid.parent = lidPivot;
    lid.position.set(0, 0.016, 0.165);
    lid.scaling.set(0.96, 1.0, 1.22);
    lid.material = porcMat;
    tag(lid, uid, id, 'lid', 'Tampa do Vaso (Abrir / Fechar)');

    // Rear water tank (caixa acoplada)
    const tank = reg(
      MeshBuilder.CreateBox(
        `bt_tk_${uid}`,
        { width: 0.39, height: 0.37, depth: 0.21 },
        scene
      )
    );
    tank.parent = root;
    tank.position.set(0, 0.61, -0.175);
    tank.material = porcMat;
    tag(tank, uid, id, 'flush', 'Caixa Acoplada (Descarga)');

    const tankLid = reg(
      MeshBuilder.CreateBox(
        `bt_tl_${uid}`,
        { width: 0.415, height: 0.036, depth: 0.228 },
        scene
      )
    );
    tankLid.parent = root;
    tankLid.position.set(0, 0.805, -0.175);
    tankLid.material = porcMat;
    tag(tankLid, uid, id, 'flush', 'Botão Descarga');

    // Dual chrome flush button on top of tank
    const flushBtn = reg(
      MeshBuilder.CreateCylinder(
        `bt_fb_${uid}`,
        { diameter: 0.056, height: 0.018, tessellation: 12 },
        scene
      )
    );
    flushBtn.parent = root;
    flushBtn.position.set(0, 0.828, -0.175);
    flushBtn.material = chromeMat;
    tag(flushBtn, uid, id, 'flush', 'Dar Descarga');

    let lidOpen = false;
    let lidProg = 0;
    let flushTimer = 0;

    return {
      update: (dt: number) => {
        const sDt = Math.min(0.05, Math.max(0.001, dt));
        const target = lidOpen ? 1 : 0;
        if (Math.abs(lidProg - target) > 0.002) {
          lidProg += (target - lidProg) * Math.min(1, sDt * 8);
          lidPivot.rotation.x = -lidProg * 1.48;
        }
        if (flushTimer > 0) {
          flushTimer = Math.max(0, flushTimer - sDt);
          water.rotation.y += sDt * 12;
          water.position.y = 0.365 - Math.sin(flushTimer * 5) * 0.018;
        } else {
          water.position.y = 0.365;
        }
      },
      interact: (partKey?: string) => {
        if (partKey === 'flush') {
          flushTimer = 1.6;
          return { msg: 'Descarga acionada! Splash!', sound: 'water', flag: true };
        }
        lidOpen = !lidOpen;
        return {
          msg: lidOpen ? 'Tampa da privada aberta!' : 'Tampa da privada fechada!',
          sound: 'plastic',
          flag: lidOpen,
        };
      },
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  }

  // --- 2. BLACK MARBLE WALL SINK WITH STAINLESS STEEL BASIN & S-TRAP ---
  if (id === BATH_SINK_ID) {
    const marbleTex = reg(createBlackMarbleTexture(scene, uid));
    const marbleMat = reg(new StandardMaterial(`bs_mb_${uid}`, scene));
    marbleMat.diffuseTexture = marbleTex;
    marbleMat.specularColor = new Color3(0.55, 0.58, 0.65);
    marbleMat.specularPower = 72;

    const steelTex = reg(createSteelBasinTexture(scene, uid));
    const steelMat = reg(new StandardMaterial(`bs_st_${uid}`, scene));
    steelMat.diffuseTexture = steelTex;
    steelMat.specularColor = new Color3(0.95, 0.96, 0.98);
    steelMat.specularPower = 96;

    const whiteMat = reg(new StandardMaterial(`bs_wh_${uid}`, scene));
    whiteMat.diffuseColor = new Color3(0.95, 0.96, 0.97);
    whiteMat.specularColor = new Color3(0.65, 0.68, 0.72);

    const pipeMat = reg(new StandardMaterial(`bs_pp_${uid}`, scene));
    pipeMat.diffuseColor = new Color3(0.84, 0.83, 0.8);
    pipeMat.specularColor = new Color3(0.18, 0.18, 0.18);

    const waterMat = reg(new StandardMaterial(`bs_wt_${uid}`, scene));
    waterMat.diffuseColor = new Color3(0.55, 0.86, 1.0);
    waterMat.emissiveColor = new Color3(0.12, 0.34, 0.5);
    waterMat.alpha = 0.72;

    const deckY = 0.56;
    // Black polished granite countertop (1.0m x 0.48m, flush to wall z=0)
    const top = reg(
      MeshBuilder.CreateBox(
        `bs_tp_${uid}`,
        { width: 1.0, height: 0.044, depth: 0.48 },
        scene
      )
    );
    top.parent = root;
    top.position.set(0, deckY, 0.24);
    top.material = marbleMat;
    tag(top, uid, id, 'faucet', 'Pia de Mármore Preto');

    // Rear backsplash lip
    const back = reg(
      MeshBuilder.CreateBox(
        `bs_bk_${uid}`,
        { width: 1.0, height: 0.13, depth: 0.036 },
        scene
      )
    );
    back.parent = root;
    back.position.set(0, deckY + 0.085, 0.018);
    back.material = marbleMat;
    tag(back, uid, id, 'faucet', 'Pia de Mármore Preto');

    // Oval brushed stainless steel basin inset + hanging bowl underneath
    const basinRim = reg(
      MeshBuilder.CreateTorus(
        `bs_br_${uid}`,
        { diameter: 0.42, thickness: 0.022, tessellation: 20 },
        scene
      )
    );
    basinRim.parent = root;
    basinRim.position.set(0, deckY + 0.024, 0.265);
    basinRim.scaling.set(1.18, 0.88, 0.65);
    basinRim.rotation.x = Math.PI * 0.5;
    basinRim.material = steelMat;
    tag(basinRim, uid, id, 'faucet', 'Cuba Inox da Pia');

    const basinPool = reg(
      MeshBuilder.CreateCylinder(
        `bs_bp_${uid}`,
        { diameter: 0.4, height: 0.02, tessellation: 20 },
        scene
      )
    );
    basinPool.parent = root;
    basinPool.position.set(0, deckY + 0.022, 0.265);
    basinPool.scaling.set(1.16, 1.0, 0.86);
    basinPool.material = steelMat;
    basinPool.isPickable = false;

    const underBowl = reg(
      MeshBuilder.CreateCylinder(
        `bs_ub_${uid}`,
        { diameterTop: 0.4, diameterBottom: 0.18, height: 0.145, tessellation: 18 },
        scene
      )
    );
    underBowl.parent = root;
    underBowl.position.set(0, deckY - 0.085, 0.265);
    underBowl.scaling.set(1.12, 1.0, 0.84);
    underBowl.material = steelMat;
    underBowl.isPickable = false;

    // White corrugated S-trap siphon pipe underneath into wall
    const siphon = reg(
      MeshBuilder.CreateTube(
        `bs_sp_${uid}`,
        {
          path: [
            new Vector3(0, deckY - 0.155, 0.265),
            new Vector3(0, deckY - 0.285, 0.245),
            new Vector3(0, deckY - 0.305, 0.16),
            new Vector3(0, deckY - 0.2, 0.08),
            new Vector3(0, deckY - 0.18, 0.005),
          ],
          radius: 0.028,
          tessellation: 10,
          cap: Mesh.CAP_ALL,
        },
        scene
      )
    );
    siphon.parent = root;
    siphon.material = pipeMat;
    siphon.isPickable = false;

    // Curved white gooseneck faucet & chrome base lever
    const faucetBase = reg(
      MeshBuilder.CreateCylinder(
        `bs_fb_${uid}`,
        { diameter: 0.048, height: 0.08, tessellation: 12 },
        scene
      )
    );
    faucetBase.parent = root;
    faucetBase.position.set(0.14, deckY + 0.062, 0.095);
    faucetBase.material = steelMat;
    tag(faucetBase, uid, id, 'faucet', 'Torneira (Ligar / Desligar)');

    const spout = reg(
      MeshBuilder.CreateTube(
        `bs_fn_${uid}`,
        {
          path: [
            new Vector3(0.14, deckY + 0.095, 0.095),
            new Vector3(0.135, deckY + 0.215, 0.11),
            new Vector3(0.08, deckY + 0.26, 0.18),
            new Vector3(0.02, deckY + 0.23, 0.24),
          ],
          radius: 0.014,
          tessellation: 10,
          cap: Mesh.CAP_ALL,
        },
        scene
      )
    );
    spout.parent = root;
    spout.material = whiteMat;
    tag(spout, uid, id, 'faucet', 'Torneira (Ligar / Desligar)');

    // Animated water stream
    const stream = reg(
      MeshBuilder.CreateCylinder(
        `bs_ws_${uid}`,
        { diameter: 0.016, height: 0.21, tessellation: 8 },
        scene
      )
    );
    stream.parent = root;
    stream.position.set(0.02, deckY + 0.125, 0.24);
    stream.material = waterMat;
    stream.setEnabled(false);
    stream.isPickable = false;

    let waterOn = false;
    let t = 0;

    return {
      update: (dt: number) => {
        if (!waterOn) return;
        t += Math.min(0.05, Math.max(0.001, dt));
        const wob = 0.88 + Math.sin(t * 28) * 0.18;
        stream.scaling.set(wob, 1, wob);
      },
      interact: () => {
        waterOn = !waterOn;
        stream.setEnabled(waterOn);
        return {
          msg: waterOn ? 'Torneira da pia aberta!' : 'Torneira da pia fechada!',
          sound: 'water',
          flag: waterOn,
        };
      },
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  }

  // --- 3. GREY TRASH BIN WITH BLUE LINER & HINGED LID ---
  if (id === BATH_TRASH_ID) {
    const binMat = reg(new StandardMaterial(`btr_b_${uid}`, scene));
    binMat.diffuseColor = new Color3(0.45, 0.48, 0.52);
    binMat.specularColor = new Color3(0.32, 0.34, 0.36);

    const linerMat = reg(new StandardMaterial(`btr_l_${uid}`, scene));
    linerMat.diffuseColor = new Color3(0.18, 0.42, 0.84);
    linerMat.specularColor = new Color3(0.38, 0.44, 0.55);

    const lidMat = reg(new StandardMaterial(`btr_ld_${uid}`, scene));
    lidMat.diffuseColor = new Color3(0.42, 0.44, 0.46);
    lidMat.specularColor = new Color3(0.28, 0.3, 0.32);

    const body = reg(
      MeshBuilder.CreateCylinder(
        `btr_bd_${uid}`,
        { diameterTop: 0.27, diameterBottom: 0.21, height: 0.3, tessellation: 16 },
        scene
      )
    );
    body.parent = root;
    body.position.set(0, 0.15, 0);
    body.material = binMat;
    tag(body, uid, id, 'lid', 'Lixeira Cinza (Abrir / Fechar)');

    // Blue trash liner rim folded over the top
    const liner = reg(
      MeshBuilder.CreateTorus(
        `btr_ln_${uid}`,
        { diameter: 0.275, thickness: 0.026, tessellation: 16 },
        scene
      )
    );
    liner.parent = root;
    liner.position.set(0, 0.292, 0);
    liner.material = linerMat;
    liner.isPickable = false;

    const lidPivot = reg(new TransformNode(`btr_lp_${uid}`, scene));
    lidPivot.parent = root;
    lidPivot.position.set(0, 0.308, -0.135);

    const lid = reg(
      MeshBuilder.CreateCylinder(
        `btr_lt_${uid}`,
        { diameter: 0.292, height: 0.028, tessellation: 18 },
        scene
      )
    );
    lid.parent = lidPivot;
    lid.position.set(0, 0.014, 0.135);
    lid.material = lidMat;
    tag(lid, uid, id, 'lid', 'Tampa da Lixeira');

    const tab = reg(
      MeshBuilder.CreateBox(
        `btr_tb_${uid}`,
        { width: 0.068, height: 0.018, depth: 0.042 },
        scene
      )
    );
    tab.parent = lidPivot;
    tab.position.set(0, 0.016, 0.285);
    tab.material = lidMat;
    tab.isPickable = false;

    let open = false;
    let prog = 0;

    return {
      update: (dt: number) => {
        const sDt = Math.min(0.05, Math.max(0.001, dt));
        const tgt = open ? 1 : 0;
        if (Math.abs(prog - tgt) > 0.002) {
          prog += (tgt - prog) * Math.min(1, sDt * 9);
          lidPivot.rotation.x = -prog * 1.45;
        }
      },
      interact: () => {
        open = !open;
        return {
          msg: open ? 'Tampa da lixeira aberta!' : 'Tampa da lixeira fechada!',
          sound: 'plastic',
          flag: open,
        };
      },
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  }

  // --- 4. WALL TOILET PAPER HOLDER ---
  if (id === BATH_TP_HOLDER_ID) {
    const chromeMat = reg(new StandardMaterial(`btp_ch_${uid}`, scene));
    chromeMat.diffuseColor = new Color3(0.84, 0.86, 0.9);
    chromeMat.specularColor = new Color3(0.96, 0.96, 0.98);

    const paperMat = reg(new StandardMaterial(`btp_pp_${uid}`, scene));
    paperMat.diffuseColor = new Color3(0.96, 0.96, 0.95);
    paperMat.specularColor = new Color3(0.06, 0.06, 0.06);
    paperMat.backFaceCulling = false;

    const plate = reg(
      MeshBuilder.CreateCylinder(
        `btp_pl_${uid}`,
        { diameter: 0.055, height: 0.016, tessellation: 10 },
        scene
      )
    );
    plate.parent = root;
    plate.position.set(0, 0.14, 0.008);
    plate.rotation.x = Math.PI * 0.5;
    plate.material = chromeMat;
    plate.isPickable = false;

    const arm = reg(
      MeshBuilder.CreateBox(`btp_am_${uid}`, { width: 0.012, height: 0.012, depth: 0.11 }, scene)
    );
    arm.parent = root;
    arm.position.set(-0.075, 0.12, 0.055);
    arm.material = chromeMat;
    arm.isPickable = false;

    const roll = reg(
      MeshBuilder.CreateCylinder(
        `btp_rl_${uid}`,
        { diameter: 0.115, height: 0.115, tessellation: 14 },
        scene
      )
    );
    roll.parent = root;
    roll.position.set(0, 0.12, 0.095);
    roll.rotation.z = Math.PI * 0.5;
    roll.material = paperMat;
    tag(roll, uid, id, 'paper', 'Papel Higiênico');

    const flapPivot = reg(new TransformNode(`btp_fp_${uid}`, scene));
    flapPivot.parent = root;
    flapPivot.position.set(0, 0.12, 0.152);
    const flap = reg(
      MeshBuilder.CreatePlane(`btp_fl_${uid}`, { width: 0.112, height: 0.18 }, scene)
    );
    flap.parent = flapPivot;
    flap.position.set(0, -0.09, 0);
    flap.material = paperMat;
    tag(flap, uid, id, 'paper', 'Papel Higiênico');

    let swingVel = 0;
    let swing = 0;

    return {
      update: (dt: number) => {
        const sDt = Math.min(0.05, Math.max(0.001, dt));
        swingVel += -swing * 18 * sDt;
        swingVel *= Math.exp(-sDt * 3.2);
        swing += swingVel * sDt;
        flapPivot.rotation.x = swing;
      },
      interact: () => {
        swingVel = 2.6;
        return { msg: 'Papel higiênico desenrolando!', sound: 'fabric', flag: true };
      },
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  }

  // --- 5. LIGHT-BLUE TOILET BRUSH ---
  if (id === BATH_BRUSH_ID) {
    const cupMat = reg(new StandardMaterial(`bb_cp_${uid}`, scene));
    cupMat.diffuseColor = new Color3(0.62, 0.78, 0.8);
    cupMat.specularColor = new Color3(0.45, 0.52, 0.54);

    const handleMat = reg(new StandardMaterial(`bb_hd_${uid}`, scene));
    handleMat.diffuseColor = new Color3(0.92, 0.94, 0.95);

    const cup = reg(
      MeshBuilder.CreateCylinder(
        `bb_c_${uid}`,
        { diameterTop: 0.125, diameterBottom: 0.105, height: 0.125, tessellation: 14 },
        scene
      )
    );
    cup.parent = root;
    cup.position.set(0, 0.062, 0);
    cup.material = cupMat;
    tag(cup, uid, id, 'brush', 'Escova Sanitária');

    const stickPivot = reg(new TransformNode(`bb_sp_${uid}`, scene));
    stickPivot.parent = root;
    stickPivot.position.set(0, 0.08, 0);

    const stick = reg(
      MeshBuilder.CreateCylinder(
        `bb_st_${uid}`,
        { diameter: 0.018, height: 0.34, tessellation: 8 },
        scene
      )
    );
    stick.parent = stickPivot;
    stick.position.set(0, 0.17, 0);
    stick.rotation.z = 0.08;
    stick.material = handleMat;
    tag(stick, uid, id, 'brush', 'Escova Sanitária');

    let lift = 0;

    return {
      update: (dt: number) => {
        if (lift > 0.002) {
          lift *= Math.exp(-Math.min(0.05, Math.max(0.001, dt)) * 4);
          stickPivot.position.y = 0.08 + lift * 0.12;
        } else {
          stickPivot.position.y = 0.08;
        }
      },
      interact: () => {
        lift = 1.0;
        return { msg: 'Escova sanitária!', sound: 'plastic', flag: true };
      },
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  }

  // --- 6. TWO MINT-GREEN SHAMPOO BOTTLES ---
  if (id === BATH_GREEN_BOTTLES_ID) {
    const mintMat = reg(new StandardMaterial(`bg_mt_${uid}`, scene));
    mintMat.diffuseColor = new Color3(0.56, 0.84, 0.72);
    mintMat.specularColor = new Color3(0.42, 0.5, 0.46);
    mintMat.specularPower = 54;

    const bandMat = reg(new StandardMaterial(`bg_bd_${uid}`, scene));
    bandMat.diffuseColor = new Color3(0.76, 0.56, 0.36);

    const capMat = reg(new StandardMaterial(`bg_cp_${uid}`, scene));
    capMat.diffuseColor = new Color3(0.42, 0.68, 0.56);

    [-0.062, 0.062].forEach((bx, idx) => {
      const bottle = reg(
        MeshBuilder.CreateCylinder(
          `bg_b_${uid}_${idx}`,
          { diameterTop: 0.062, diameterBottom: 0.095, height: 0.22, tessellation: 12 },
          scene
        )
      );
      bottle.parent = root;
      bottle.position.set(bx, 0.11, 0);
      bottle.scaling.set(1.0, 1.0, 0.72);
      bottle.material = mintMat;
      tag(bottle, uid, id, 'bottle', 'Shampoo Verde-Água');

      const band = reg(
        MeshBuilder.CreateCylinder(
          `bg_lb_${uid}_${idx}`,
          { diameterTop: 0.096, diameterBottom: 0.097, height: 0.055, tessellation: 12 },
          scene
        )
      );
      band.parent = root;
      band.position.set(bx, 0.032, 0);
      band.scaling.set(1.0, 1.0, 0.73);
      band.material = bandMat;
      band.isPickable = false;

      const pump = reg(
        MeshBuilder.CreateCylinder(
          `bg_pm_${uid}_${idx}`,
          { diameter: 0.026, height: 0.04, tessellation: 8 },
          scene
        )
      );
      pump.parent = root;
      pump.position.set(bx, 0.24, 0);
      pump.material = capMat;
      pump.isPickable = false;
    });

    return {
      update: () => {},
      interact: () => ({
        msg: 'Par de shampoos verde-água!',
        sound: 'plastic',
        flag: true,
      }),
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  }

  // --- 7. THREE PURPLE / LAVENDER SHAMPOO BOTTLES ---
  if (id === BATH_PURPLE_BOTTLES_ID) {
    const p1Mat = reg(new StandardMaterial(`bp_1_${uid}`, scene));
    p1Mat.diffuseColor = new Color3(0.7, 0.48, 0.84);
    p1Mat.specularColor = new Color3(0.55, 0.48, 0.62);

    const p2Mat = reg(new StandardMaterial(`bp_2_${uid}`, scene));
    p2Mat.diffuseColor = new Color3(0.62, 0.42, 0.76);
    p2Mat.specularColor = new Color3(0.52, 0.44, 0.58);

    const capMat = reg(new StandardMaterial(`bp_cp_${uid}`, scene));
    capMat.diffuseColor = new Color3(0.54, 0.34, 0.68);

    const specs: Array<[number, number, number, number, StandardMaterial]> = [
      [-0.088, 0.23, 0.068, 0.056, p1Mat],
      [0, 0.22, 0.072, 0.05, p2Mat],
      [0.088, 0.21, 0.076, 0.06, p1Mat],
    ];
    specs.forEach(([bx, h, w, d, mat], idx) => {
      const b = reg(
        MeshBuilder.CreateCylinder(
          `bp_b_${uid}_${idx}`,
          { diameterTop: idx === 1 ? w * 1.15 : w * 0.72, diameterBottom: w * 0.9, height: h, tessellation: 12 },
          scene
        )
      );
      b.parent = root;
      b.position.set(bx, h * 0.5, 0);
      b.scaling.set(1.0, 1.0, d / w);
      b.rotation.z = idx === 1 ? 0.08 : idx === 2 ? -0.05 : 0;
      b.material = mat;
      tag(b, uid, id, 'bottle', 'Shampoo Roxo');

      if (idx === 2) {
        const cap = reg(
          MeshBuilder.CreateCylinder(
            `bp_cap_${uid}`,
            { diameter: 0.032, height: 0.042, tessellation: 8 },
            scene
          )
        );
        cap.parent = root;
        cap.position.set(bx + 0.005, h + 0.018, 0);
        cap.material = capMat;
        cap.isPickable = false;
      }
    });

    return {
      update: () => {},
      interact: () => ({
        msg: 'Kit de 3 shampoos roxos!',
        sound: 'plastic',
        flag: true,
      }),
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  }

  // --- 8. FLOWER SOAP DISH + BLACK CLOSEUP TOOTHPASTE TUBE ---
  const dishMat = reg(new StandardMaterial(`bsd_d_${uid}`, scene));
  dishMat.diffuseColor = new Color3(0.46, 0.3, 0.32);
  dishMat.specularColor = new Color3(0.82, 0.72, 0.72);
  dishMat.alpha = 0.85;

  const pasteTex = reg(createPasteLabelTexture(scene, uid));
  const pasteMat = reg(new StandardMaterial(`bsd_p_${uid}`, scene));
  pasteMat.diffuseTexture = pasteTex;

  const dishBase = reg(
    MeshBuilder.CreateCylinder(
      `bsd_bs_${uid}`,
      { diameter: 0.165, height: 0.032, tessellation: 14 },
      scene
    )
  );
  dishBase.parent = root;
  dishBase.position.set(0, 0.016, 0);
  dishBase.material = dishMat;
  tag(dishBase, uid, id, 'soap', 'Saboneteira Flor');

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const petal = reg(
      MeshBuilder.CreateSphere(`bsd_pt_${uid}_${i}`, { diameter: 0.058, segments: 8 }, scene)
    );
    petal.parent = root;
    petal.position.set(Math.cos(a) * 0.072, 0.024, Math.sin(a) * 0.072);
    petal.scaling.set(1, 0.55, 1);
    petal.material = dishMat;
    petal.isPickable = false;
  }

  const tube = reg(
    MeshBuilder.CreateBox(`bsd_tb_${uid}`, { width: 0.068, height: 0.115, depth: 0.038 }, scene)
  );
  tube.parent = root;
  tube.position.set(0, 0.072, 0.008);
  tube.rotation.set(-0.22, 0, -0.1);
  tube.material = pasteMat;
  tag(tube, uid, id, 'soap', 'Pasta de Dente Closeup');

  return {
    update: () => {},
    interact: () => ({
      msg: 'Saboneteira flor com pasta de dente!',
      sound: 'plastic',
      flag: true,
    }),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// =============================================================================
// 2D CATALOG PREVIEW CARDS
// =============================================================================

export function renderBathroomPreviewDataUrl(id: string): string {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 120;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  // Tiled bathroom wall backdrop matching the user's photo!
  ctx.fillStyle = '#dddad5';
  ctx.fillRect(0, 0, 160, 120);
  ctx.strokeStyle = 'rgba(75, 72, 68, 0.35)';
  ctx.lineWidth = 1.4;
  for (let x = 0; x <= 160; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 120);
    ctx.stroke();
  }
  for (let y = 0; y <= 120; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(160, y);
    ctx.stroke();
  }

  if (id === BATH_TOILET_ID) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(48, 18, 48, 44);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(68, 22, 10, 5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(80, 74, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(60, 78, 36, 28);
  } else if (id === BATH_SINK_ID) {
    ctx.fillStyle = '#181c22';
    ctx.fillRect(18, 38, 124, 16);
    ctx.fillRect(18, 24, 124, 16);
    const sg = ctx.createRadialGradient(78, 47, 4, 80, 47, 30);
    sg.addColorStop(0, '#f1f5f9');
    sg.addColorStop(1, '#64748b');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(80, 46, 28, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(106, 38);
    ctx.quadraticCurveTo(106, 12, 86, 26);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(80, 56);
    ctx.quadraticCurveTo(72, 92, 60, 72);
    ctx.stroke();
  } else if (id === BATH_TRASH_ID) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(54, 46, 52, 54);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(52, 42, 56, 8);
    ctx.fillStyle = '#6b7280';
    ctx.beginPath();
    ctx.ellipse(80, 40, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === BATH_TP_HOLDER_ID) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(58, 36, 44, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(62, 42, 36, 28);
    ctx.fillRect(62, 68, 36, 28);
  } else if (id === BATH_BRUSH_ID) {
    ctx.fillStyle = '#99c2c6';
    ctx.fillRect(60, 68, 40, 36);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(77, 18, 6, 54);
  } else if (id === BATH_GREEN_BOTTLES_ID) {
    ctx.fillStyle = '#7dd3b0';
    ctx.fillRect(46, 28, 28, 72);
    ctx.fillRect(86, 28, 28, 72);
    ctx.fillStyle = '#b47b4e';
    ctx.fillRect(46, 86, 28, 14);
    ctx.fillRect(86, 86, 28, 14);
  } else if (id === BATH_PURPLE_BOTTLES_ID) {
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(32, 24, 26, 76);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(66, 30, 28, 70);
    ctx.fillStyle = '#d8b4fe';
    ctx.fillRect(102, 36, 26, 64);
  } else {
    ctx.fillStyle = '#6d4c4c';
    ctx.beginPath();
    ctx.ellipse(80, 78, 38, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f242d';
    ctx.fillRect(64, 34, 32, 42);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 7px sans-serif';
    ctx.fillText('closeup', 66, 54);
  }

  return c.toDataURL('image/png');
}
