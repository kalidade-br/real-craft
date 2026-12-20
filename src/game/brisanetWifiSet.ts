import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  TransformNode,
  VertexData,
} from '@babylonjs/core';

export const BRISANET_WIFI_ID = 'wifi_brisanet';
export const BRISANET_WIFI_IDS = new Set<string>([BRISANET_WIFI_ID]);

// Sleek desktop / wall-mountable Wi-Fi 6 Brisanet fiber router dimensions
export const WIFI_W = 0.44;
export const WIFI_H = 0.30;
export const WIFI_D = 0.24;

export interface BrisanetWifiHandle {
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
      { n: [0, 0, -1], v: [[cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz]], shade: 0.82 },
      { n: [1, 0, 0], v: [[cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz]], shade: 0.92 },
      { n: [-1, 0, 0], v: [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz]], shade: 0.88 },
      { n: [0, 1, 0], v: [[cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz]], shade: 1.05 },
      { n: [0, -1, 0], v: [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]], shade: 0.72 },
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

function tagPickable(mesh: Mesh, uid: string, partKey?: string, partLabel?: string): void {
  mesh.isPickable = true;
  mesh.receiveShadows = true;
  mesh.metadata = { furnitureUid: uid, furnitureId: BRISANET_WIFI_ID, partKey, partLabel };
}

/** Crisp top branding texture: white matte body with authentic Brisanet blue & orange accent */
function createBrisanetTopTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 512;
  const H = 256;
  const tex = new DynamicTexture(`bw_top_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Glossy pearl-white casing gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f8fafc');
  bg.addColorStop(0.7, '#eef2f6');
  bg.addColorStop(1, '#dce3ec');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle ventilation slots near rear
  ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
  for (let i = 0; i < 14; i++) {
    ctx.fillRect(58 + i * 28, 22, 14, 34);
  }

  // Brisanet accent strip (electric blue + vibrant orange wave)
  const stripeGrad = ctx.createLinearGradient(60, 0, W - 60, 0);
  stripeGrad.addColorStop(0, '#0056b3');
  stripeGrad.addColorStop(0.62, '#0284c7');
  stripeGrad.addColorStop(0.64, '#f97316');
  stripeGrad.addColorStop(1, '#fb923c');
  ctx.fillStyle = stripeGrad;
  ctx.fillRect(60, 96, W - 120, 8);

  // Brisanet Wi-Fi wave emblem (left)
  ctx.save();
  ctx.translate(148, 152);
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 8, 16, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
  ctx.strokeStyle = '#0056b3';
  ctx.beginPath();
  ctx.arc(0, 8, 29, Math.PI * 1.16, Math.PI * 1.84);
  ctx.stroke();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(0, 12, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Brand wordmark
  ctx.fillStyle = '#0f2d5c';
  ctx.font = 'bold 46px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('brisanet', 194, 150);

  // Subtitle
  ctx.fillStyle = '#f97316';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('FIBRA • WI-FI 6', 198, 188);

  // Front thin LED label bar
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.font = 'bold 10px monospace';
  const labels = ['PWR', 'PON', 'LOS', 'NET', '2.4G', '5G', 'LAN'];
  labels.forEach((lbl, idx) => {
    ctx.fillText(lbl, 94 + idx * 52, 236);
  });

  tex.update();
  return tex;
}

/** Crisp front LED bezel strip with tiny silk-screened legends */
function createFrontFaceTexture(scene: Scene, uid: string): DynamicTexture {
  const W = 512;
  const H = 64;
  const tex = new DynamicTexture(`bw_fr_${uid}`, { width: W, height: H }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0f172a');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Orange bottom pinstripe
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, H - 5, W, 5);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  const labels = ['PWR', 'PON', 'LOS', 'NET', '2.4G', '5G', 'LAN'];
  labels.forEach((lbl, idx) => {
    ctx.fillText(lbl, 80 + idx * 58, 22);
  });

  tex.update();
  return tex;
}

export function buildBrisanetWifiTemplateMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  // Router base silhouette
  b.addBox(0, 0.042, 0, 0.38, 0.068, 0.21, '#eef2f6');
  // Dark front LED visor
  b.addBox(0, 0.042, 0.105, 0.34, 0.038, 0.012, '#0f172a');
  // Blue/orange accent bar
  b.addBox(-0.07, 0.077, 0.02, 0.18, 0.004, 0.016, '#0284c7');
  b.addBox(0.08, 0.077, 0.02, 0.12, 0.004, 0.016, '#f97316');
  // 4 tall Wi-Fi antennas
  [-0.15, -0.05, 0.05, 0.15].forEach((ax) => {
    b.addBox(ax, 0.18, -0.088, 0.018, 0.22, 0.014, '#f8fafc');
  });
  return b.toMesh(`tpl_${BRISANET_WIFI_ID}`, scene, material);
}

export function buildBrisanetWifiCarcassMesh(
  scene: Scene,
  material: StandardMaterial
): Mesh {
  const b = new GeomBuilder();
  b.addBox(0, 0.006, 0, 0.32, 0.012, 0.18, '#cbd5e1');
  return b.toMesh(`carcass_${BRISANET_WIFI_ID}`, scene, material);
}

export function attachBrisanetWifiParts(
  parent: Mesh,
  scene: Scene,
  uid: string
): BrisanetWifiHandle {
  const disposables: { dispose: () => void }[] = [];
  const reg = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Materials
  const bodyMat = reg(new StandardMaterial(`bw_bd_${uid}`, scene));
  bodyMat.diffuseColor = new Color3(0.95, 0.96, 0.98);
  bodyMat.specularColor = new Color3(0.42, 0.44, 0.48);
  bodyMat.specularPower = 60;

  const darkMat = reg(new StandardMaterial(`bw_dk_${uid}`, scene));
  darkMat.diffuseColor = new Color3(0.08, 0.1, 0.14);
  darkMat.specularColor = new Color3(0.2, 0.22, 0.26);

  const orangeMat = reg(new StandardMaterial(`bw_or_${uid}`, scene));
  orangeMat.diffuseColor = new Color3(0.98, 0.45, 0.09);
  orangeMat.specularColor = new Color3(0.4, 0.3, 0.2);

  const portMat = reg(new StandardMaterial(`bw_pt_${uid}`, scene));
  portMat.diffuseColor = new Color3(0.92, 0.72, 0.12); // yellow LAN port accents

  const topTex = reg(createBrisanetTopTexture(scene, uid));
  const topMat = reg(new StandardMaterial(`bw_tp_${uid}`, scene));
  topMat.diffuseTexture = topTex;
  topMat.specularColor = new Color3(0.5, 0.52, 0.56);
  topMat.specularPower = 72;

  const frontTex = reg(createFrontFaceTexture(scene, uid));
  const frontMat = reg(new StandardMaterial(`bw_ft_${uid}`, scene));
  frontMat.diffuseTexture = frontTex;
  frontMat.specularColor = new Color3(0.35, 0.38, 0.42);

  // Subtle rubber feet
  for (const fx of [-0.14, 0.14]) {
    for (const fz of [-0.072, 0.072]) {
      const foot = reg(
        MeshBuilder.CreateCylinder(`bw_ft_${uid}_${fx}_${fz}`, { diameter: 0.026, height: 0.012, tessellation: 10 }, scene)
      );
      foot.parent = parent;
      foot.position.set(fx, 0.006, fz);
      foot.material = darkMat;
      foot.isPickable = false;
    }
  }

  // Main sleek beveled chassis
  const baseBody = reg(
    MeshBuilder.CreateBox(`bw_ch_${uid}`, { width: 0.38, height: 0.056, depth: 0.205 }, scene)
  );
  baseBody.parent = parent;
  baseBody.position.set(0, 0.038, 0);
  baseBody.material = bodyMat;
  tagPickable(baseBody, uid, 'body', 'Roteador Wi-Fi Brisanet');

  // Slight sculpted upper deck
  const upperDeck = reg(
    MeshBuilder.CreateBox(`bw_ud_${uid}`, { width: 0.355, height: 0.016, depth: 0.185 }, scene)
  );
  upperDeck.parent = parent;
  upperDeck.position.set(0, 0.072, -0.002);
  upperDeck.material = bodyMat;
  tagPickable(upperDeck, uid, 'body', 'Roteador Wi-Fi Brisanet');

  // Top branding decal plane (Brisanet Fibra logo + Wi-Fi 6 wave!)
  const topDecal = reg(
    MeshBuilder.CreatePlane(`bw_td_${uid}`, { width: 0.34, height: 0.172 }, scene)
  );
  topDecal.parent = parent;
  topDecal.position.set(0, 0.081, -0.002);
  topDecal.rotation.set(Math.PI * 0.5, Math.PI, 0);
  topDecal.material = topMat;
  tagPickable(topDecal, uid, 'body', 'Wi-Fi Brisanet Fibra');

  // Subtle side orange accents
  for (const side of [-1, 1]) {
    const trim = reg(
      MeshBuilder.CreateBox(`bw_tr_${uid}_${side}`, { width: 0.006, height: 0.01, depth: 0.155 }, scene)
    );
    trim.parent = parent;
    trim.position.set(side * 0.191, 0.036, 0);
    trim.material = orangeMat;
    trim.isPickable = false;
  }

  // Front dark glossy LED visor
  const visor = reg(
    MeshBuilder.CreatePlane(`bw_vs_${uid}`, { width: 0.345, height: 0.042, sideOrientation: Mesh.DOUBLESIDE }, scene)
  );
  visor.parent = parent;
  visor.position.set(0, 0.038, 0.104);
  visor.rotation.y = Math.PI;
  visor.material = frontMat;
  tagPickable(visor, uid, 'button', 'Botão Wi-Fi / LEDs');

  // Rear RJ45 / Fiber / Power ports
  const fiberPort = reg(MeshBuilder.CreateBox(`bw_fp_${uid}`, { width: 0.022, height: 0.018, depth: 0.012 }, scene));
  fiberPort.parent = parent;
  fiberPort.position.set(-0.12, 0.034, -0.104);
  fiberPort.material = orangeMat;
  fiberPort.isPickable = false;

  for (let i = 0; i < 4; i++) {
    const lan = reg(MeshBuilder.CreateBox(`bw_lan_${uid}_${i}`, { width: 0.026, height: 0.02, depth: 0.01 }, scene));
    lan.parent = parent;
    lan.position.set(-0.04 + i * 0.036, 0.034, -0.104);
    lan.material = portMat;
    lan.isPickable = false;
  }

  // Physical reset/power button on the right rear
  const pwrBtn = reg(
    MeshBuilder.CreateCylinder(`bw_pb_${uid}`, { diameter: 0.018, height: 0.014, tessellation: 10 }, scene)
  );
  pwrBtn.parent = parent;
  pwrBtn.position.set(0.14, 0.034, -0.105);
  pwrBtn.rotation.x = Math.PI * 0.5;
  pwrBtn.material = orangeMat;
  tagPickable(pwrBtn, uid, 'power', 'Reiniciar / Ligar Brisanet');

  // 4 articulated angled dual-band antennas
  const antSpecs: Array<{ x: number; tiltZ: number; tiltX: number }> = [
    { x: -0.155, tiltZ: 0.24, tiltX: -0.08 },
    { x: -0.055, tiltZ: 0.07, tiltX: -0.12 },
    { x: 0.055, tiltZ: -0.07, tiltX: -0.12 },
    { x: 0.155, tiltZ: -0.24, tiltX: -0.08 },
  ];
  antSpecs.forEach((sp, idx) => {
    const pivot = reg(new TransformNode(`bw_ap_${uid}_${idx}`, scene));
    pivot.parent = parent;
    pivot.position.set(sp.x, 0.056, -0.092);
    pivot.rotation.set(sp.tiltX, 0, sp.tiltZ);

    const hinge = reg(
      MeshBuilder.CreateCylinder(`bw_ah_${uid}_${idx}`, { diameter: 0.022, height: 0.024, tessellation: 8 }, scene)
    );
    hinge.parent = pivot;
    hinge.rotation.z = Math.PI * 0.5;
    hinge.material = darkMat;
    hinge.isPickable = false;

    const blade = reg(
      MeshBuilder.CreateBox(`bw_ab_${uid}_${idx}`, { width: 0.018, height: 0.215, depth: 0.012 }, scene)
    );
    blade.parent = pivot;
    blade.position.set(0, 0.112, 0);
    blade.material = bodyMat;
    tagPickable(blade, uid, 'antenna', 'Antena Wi-Fi 6 Brisanet');

    const tip = reg(
      MeshBuilder.CreateBox(`bw_at_${uid}_${idx}`, { width: 0.019, height: 0.018, depth: 0.013 }, scene)
    );
    tip.parent = pivot;
    tip.position.set(0, 0.214, 0);
    tip.material = idx === 0 || idx === 3 ? orangeMat : darkMat;
    tip.isPickable = false;
  });

  // 7 animated front status LEDs: PWR, PON, LOS, NET, 2.4G, 5G, LAN
  const ledNames = ['PWR', 'PON', 'LOS', 'NET', '2.4G', '5G', 'LAN'];
  const ledMats: StandardMaterial[] = [];
  ledNames.forEach((lname, idx) => {
    const lm = reg(new StandardMaterial(`bw_lm_${uid}_${lname}`, scene));
    lm.disableLighting = true;
    lm.emissiveColor = new Color3(0.05, 0.05, 0.05);
    lm.diffuseColor = Color3.Black();
    ledMats.push(lm);

    const led = reg(
      MeshBuilder.CreateBox(`bw_ld_${uid}_${lname}`, { width: 0.014, height: 0.008, depth: 0.005 }, scene)
    );
    led.parent = parent;
    // Matches silk-screen spacing facing +Z (viewer right-to-left reversed so flipped cleanly)
    const lx = 0.118 - idx * 0.039;
    led.position.set(lx, 0.029, 0.106);
    led.material = lm;
    led.isPickable = false;
  });

  // Tiny soft status glow light near front LEDs
  const glow = reg(new PointLight(`bw_gl_${uid}`, parent.position.clone(), scene));
  glow.parent = parent;
  glow.position.set(0, 0.06, 0.18);
  glow.range = 1.6;
  glow.intensity = 0.18;
  glow.diffuse = new Color3(0.2, 0.95, 0.55);

  let mode: 'on' | 'rebooting' | 'off' = 'on';
  let rebootTimer = 0;
  let time = Math.random() * 10;

  const setLed = (idx: number, r: number, g: number, b: number) => {
    const m = ledMats[idx];
    if (m) m.emissiveColor.set(r, g, b);
  };

  return {
    update: (dt: number) => {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      time += safeDt;

      if (mode === 'rebooting') {
        rebootTimer -= safeDt;
        const pulse = Math.sin(time * 16) > 0;
        setLed(0, 1.0, 0.55, 0.1);
        setLed(1, pulse ? 0.95 : 0.05, pulse ? 0.55 : 0.05, 0.05);
        setLed(2, pulse ? 0.95 : 0.05, 0.08, 0.08);
        setLed(3, 0.04, 0.04, 0.04);
        setLed(4, !pulse ? 0.1 : 0.03, !pulse ? 0.6 : 0.03, !pulse ? 1.0 : 0.03);
        setLed(5, pulse ? 0.1 : 0.03, pulse ? 0.8 : 0.03, pulse ? 1.0 : 0.03);
        setLed(6, 0.04, 0.04, 0.04);
        glow.diffuse.set(1.0, 0.55, 0.1);
        glow.intensity = pulse ? 0.22 : 0.08;
        if (rebootTimer <= 0) {
          mode = 'on';
        }
        return;
      }

      if (mode === 'off') {
        for (let i = 0; i < ledMats.length; i++) {
          setLed(i, 0.03, 0.03, 0.03);
        }
        glow.intensity = 0;
        return;
      }

      // Online Brisanet Fibra realistic blink pattern!
      const netBlink = Math.sin(time * 9.5) * Math.sin(time * 3.1) > -0.2 ? 1.0 : 0.25;
      const g24Blink = Math.sin(time * 13.7 + 1.2) > -0.4 ? 1.0 : 0.35;
      const g5Blink = Math.sin(time * 17.3 + 0.4) > -0.35 ? 1.0 : 0.3;
      const lanBlink = Math.sin(time * 7.2 + 2.5) > 0.1 ? 0.95 : 0.22;

      setLed(0, 0.12, 1.0, 0.38); // PWR solid green
      setLed(1, 0.12, 1.0, 0.45); // PON solid emerald
      setLed(2, 0.03, 0.03, 0.03); // LOS off (no fiber loss!)
      setLed(3, 0.08 * netBlink, 0.95 * netBlink, 0.52 * netBlink); // NET traffic green
      setLed(4, 0.15 * g24Blink, 0.85 * g24Blink, 1.0 * g24Blink); // 2.4G cyan
      setLed(5, 0.15 * g5Blink, 0.58 * g5Blink, 1.0 * g5Blink); // 5G blue
      setLed(6, 1.0 * lanBlink, 0.58 * lanBlink, 0.1 * lanBlink); // LAN orange
      glow.diffuse.set(0.18, 0.9, 0.65);
      glow.intensity = 0.16;
    },
    interact: (partKey?: string) => {
      if (partKey === 'power') {
        if (mode === 'off') {
          mode = 'rebooting';
          rebootTimer = 2.4;
          return { msg: 'Ligando Wi-Fi Brisanet Fibra... sincronizando sinal!', sound: 'snap', flag: true };
        }
        mode = 'off';
        return { msg: 'Wi-Fi Brisanet desligado.', sound: 'snap', flag: false };
      }
      if (mode === 'off') {
        mode = 'on';
        return { msg: 'Wi-Fi Brisanet 5G: Conectado (500 Mega)!', sound: 'click', flag: true };
      }
      if (mode === 'on') {
        mode = 'rebooting';
        rebootTimer = 2.6;
        return { msg: 'Reiniciando roteador Brisanet Fibra...', sound: 'click', flag: false };
      }
      return { msg: 'Sincronizando fibra óptica Brisanet...', sound: 'click', flag: false };
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/** Crisp 2D catalog preview card for Roteador Wi-Fi Brisanet */
export function renderBrisanetWifiPreviewDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 120;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, 0, 120);
  bg.addColorStop(0, '#0f2547');
  bg.addColorStop(1, '#09111f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 120);

  // Subtle Wi-Fi signal waves above router
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(80, 42, 12, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.beginPath();
  ctx.arc(80, 42, 22, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();

  // 4 antennas
  ctx.fillStyle = '#f8fafc';
  [36, 62, 98, 124].forEach((ax, i) => {
    ctx.save();
    ctx.translate(ax, 76);
    ctx.rotate(i === 0 ? -0.22 : i === 3 ? 0.22 : i === 1 ? -0.06 : 0.06);
    ctx.fillRect(-3.5, -42, 7, 42);
    ctx.fillStyle = i === 0 || i === 3 ? '#f97316' : '#0f172a';
    ctx.fillRect(-3.5, -42, 7, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.restore();
  });

  // Main white chassis
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(28, 72);
  ctx.lineTo(132, 72);
  ctx.lineTo(140, 88);
  ctx.lineTo(20, 88);
  ctx.closePath();
  ctx.fill();

  // Dark front bezel
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(22, 86, 116, 16);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(22, 100, 116, 2.5);

  // LED dots
  const colors = ['#22c55e', '#22c55e', '#334155', '#4ade80', '#38bdf8', '#3b82f6', '#fb923c'];
  colors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(36 + i * 14, 92, 6, 4);
  });

  // Brisanet badge
  ctx.fillStyle = '#0056b3';
  ctx.fillRect(6, 6, 78, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9.5px sans-serif';
  ctx.fillText('BRISANET', 12, 17);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(6, 22, 78, 2.5);

  return c.toDataURL('image/png');
}
