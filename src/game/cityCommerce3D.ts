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
} from '@babylonjs/core';
import { drawProductPackagingCanvas, MARKET_PRODUCTS, type MarketProduct } from './marketCatalog';

export type CommerceInteractiveKind =
  | 'bank_atm'
  | 'market_product'
  | 'market_cart'
  | 'market_checkout';

export interface CommerceAnchor {
  id: string;
  kind: CommerceInteractiveKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
  sublabel: string;
  productId?: string;
  cashierName?: string;
  bankLabel?: string;
  closed?: boolean;
  closedMessage?: string;
}

interface AnimatedNpc {
  node: TransformNode;
  head: Mesh;
  baseY: number;
  phase: number;
  baseYaw: number;
}

/**
 * Adds interactive Brazilian commerce to the 3D city:
 * - Banco 24h ATMs (Praça Central near spawn, RealBank Mini-Agência outside market, and inside market)
 * - Seu Roberto (Bank Teller NPC behind glass)
 * - Real packaged Brazilian products (Tio João, Camil, Pilão, Coca-Cola, Italac, Oreo, OMO, Lacta, etc.)
 *   on the Supermercado Horizonte shelves, coolers, bakery & hortifrúti
 * - 3 animated cashier NPCs (Carla, Marcos, Bia) with glowing PIX QR Code totems on each checkout lane
 * - Interactive shopping cart station
 * - Automatic business hours: Banco/ATMs (08h–21h), Supermercado (07h–22h). Only Delegacia stays open 24h!
 */
export class CityCommerce3D {
  private root: TransformNode;
  private textures: DynamicTexture[] = [];
  private lights: PointLight[] = [];
  private npcs: AnimatedNpc[] = [];
  private atmScreenMats: StandardMaterial[] = [];
  private bankNpcNodes: TransformNode[] = [];
  private marketNpcNodes: TransformNode[] = [];
  private currentHour = 10;
  private isBankOpen = true;
  private isMarketOpen = true;
  public readonly anchors: CommerceAnchor[] = [];
  private animTime = 0;

  constructor(private scene: Scene, parentRoot: TransformNode, baseY = 6.0) {
    this.root = new TransformNode('city-commerce-3d', scene);
    this.root.parent = parentRoot;

    this.buildBankNodes(baseY);
    this.buildMarketProducts(baseY);
    this.buildMarketCashiersAndCartStation(baseY);
    this.setGameHour(10);
  }

  private makeTex(
    name: string,
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  ): DynamicTexture {
    const tex = new DynamicTexture(name, { width: w, height: h }, this.scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    draw(ctx, w, h);
    tex.update();
    this.textures.push(tex);
    return tex;
  }

  private colorMat(name: string, hex: string, emissiveHex?: string): StandardMaterial {
    const m = new StandardMaterial(`cc-${name}`, this.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.18, 0.18, 0.18);
    if (emissiveHex) m.emissiveColor = Color3.FromHexString(emissiveHex);
    return m;
  }

  private box(
    name: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: StandardMaterial,
    rotY = 0
  ): Mesh {
    const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene);
    b.position.set(x, y, z);
    b.rotation.y = rotY;
    b.material = mat;
    b.isPickable = false;
    b.parent = this.root;
    return b;
  }

  private makeQrMat(name: string, title: string, accentHex = '#32bcad'): StandardMaterial {
    const tex = this.makeTex(`qr-${name}`, 256, 320, (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 0, w, 52);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PIX • PAGUE AQUI', w / 2, 27);

      // Crisp white QR frame
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(28, 70, 200, 200);
      ctx.fillStyle = '#0f172a';
      const cell = 10;
      const ox = 38;
      const oy = 80;
      const drawFinder = (gx: number, gy: number) => {
        ctx.fillRect(ox + gx * cell, oy + gy * cell, 5 * cell, 5 * cell);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox + (gx + 1) * cell, oy + (gy + 1) * cell, 3 * cell, 3 * cell);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ox + (gx + 2) * cell, oy + (gy + 2) * cell, cell, cell);
      };
      drawFinder(0, 0);
      drawFinder(13, 0);
      drawFinder(0, 13);
      for (let r = 0; r < 18; r++) {
        for (let c = 0; c < 18; c++) {
          const inFinder = (r < 6 && c < 6) || (r < 6 && c > 11) || (r > 11 && c < 6);
          if (inFinder) continue;
          if (((r * 7 + c * 13 + title.length * 3) % 3) === 0) {
            ctx.fillRect(ox + c * cell, oy + r * cell, cell - 1, cell - 1);
          }
        }
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 18px Arial, sans-serif';
      ctx.fillText(title, w / 2, 295);
    });
    const mat = new StandardMaterial(`qr-mat-${name}`, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveColor = new Color3(0.45, 0.45, 0.45);
    mat.specularColor = Color3.Black();
    return mat;
  }

  private spawnNpc(
    id: string,
    x: number,
    baseY: number,
    z: number,
    yaw: number,
    opts: {
      shirtHex: string;
      apronHex: string;
      skinHex: string;
      hairHex: string;
      pantsHex: string;
      tagText: string;
      tagBg: string;
    }
  ): TransformNode {
    const node = new TransformNode(`npc-${id}`, this.scene);
    node.position.set(x, baseY, z);
    node.rotation.y = yaw;
    node.parent = this.root;

    const mkPart = (n: string, w: number, h: number, d: number, px: number, py: number, pz: number, mat: StandardMaterial) => {
      const m = MeshBuilder.CreateBox(`npc-${id}-${n}`, { width: w, height: h, depth: d }, this.scene);
      m.position.set(px, py, pz);
      m.material = mat;
      m.isPickable = false;
      m.parent = node;
      return m;
    };

    const skinMat = this.colorMat(`skin-${id}`, opts.skinHex);
    const shirtMat = this.colorMat(`shirt-${id}`, opts.shirtHex);
    const apronMat = this.colorMat(`apron-${id}`, opts.apronHex);
    const hairMat = this.colorMat(`hair-${id}`, opts.hairHex);
    const pantsMat = this.colorMat(`pants-${id}`, opts.pantsHex);

    // Legs
    mkPart('lleg', 0.2, 0.72, 0.2, -0.12, 0.36, 0, pantsMat);
    mkPart('rleg', 0.2, 0.72, 0.2, 0.12, 0.36, 0, pantsMat);
    // Torso & apron
    mkPart('torso', 0.48, 0.66, 0.26, 0, 1.05, 0, shirtMat);
    mkPart('apron', 0.44, 0.56, 0.04, 0, 0.96, 0.145, apronMat);
    // Arms
    mkPart('larm', 0.18, 0.62, 0.18, -0.34, 1.03, 0.06, skinMat);
    mkPart('rarm', 0.18, 0.62, 0.18, 0.34, 1.03, 0.06, skinMat);
    // Head + hair + eyes
    const head = mkPart('head', 0.42, 0.42, 0.42, 0, 1.61, 0, skinMat);
    const hair = MeshBuilder.CreateBox(`npc-${id}-hair`, { width: 0.44, height: 0.14, depth: 0.44 }, this.scene);
    hair.position.set(0, 0.18, 0);
    hair.material = hairMat;
    hair.isPickable = false;
    hair.parent = head;
    const eyeMat = this.colorMat(`eye-${id}`, '#0f172a');
    for (const ex of [-0.09, 0.09]) {
      const eye = MeshBuilder.CreateBox(`npc-${id}-eye-${ex}`, { width: 0.05, height: 0.05, depth: 0.02 }, this.scene);
      eye.position.set(ex, 0.03, 0.215);
      eye.material = eyeMat;
      eye.isPickable = false;
      eye.parent = head;
    }

    // Overhead name badge
    const tagTex = this.makeTex(`npc-tag-${id}`, 256, 56, (ctx, w, h) => {
      ctx.fillStyle = opts.tagBg;
      ctx.fillRect(4, 6, w - 8, h - 12);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 6, w - 8, h - 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 21px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.tagText, w / 2, h / 2);
    });
    const tagMat = new StandardMaterial(`npc-tagmat-${id}`, this.scene);
    tagMat.diffuseTexture = tagTex;
    tagMat.emissiveColor = new Color3(0.55, 0.55, 0.55);
    tagMat.specularColor = Color3.Black();
    const tag = MeshBuilder.CreatePlane(`npc-badge-${id}`, { width: 1.25, height: 0.28 }, this.scene);
    tag.position.set(0, 2.22, 0);
    tag.billboardMode = Mesh.BILLBOARDMODE_ALL;
    tag.material = tagMat;
    tag.isPickable = false;
    tag.parent = node;

    this.npcs.push({
      node,
      head,
      baseY,
      phase: Math.random() * Math.PI * 2,
      baseYaw: yaw,
    });
    return node;
  }

  private buildAtmTotem(
    id: string,
    x: number,
    baseY: number,
    z: number,
    rotY: number,
    bankLabel: string
  ): void {
    const group = new TransformNode(`atm-group-${id}`, this.scene);
    group.position.set(x, baseY, z);
    group.rotation.y = rotY;
    group.parent = this.root;

    const redMat = this.colorMat(`atm-red-${id}`, '#b91c1c', '#300808');
    const whiteMat = this.colorMat(`atm-white-${id}`, '#f8fafc');
    const darkMat = this.colorMat(`atm-dark-${id}`, '#1e293b');
    const screenTex = this.makeTex(`atm-scr-${id}`, 256, 192, (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, w, 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BANCO 24 HORAS', w / 2, 26);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText('DEPÓSITO • PIX', w / 2, 92);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText('Deposite espécie por nick', w / 2, 130);
      ctx.fillStyle = '#facc15';
      ctx.fillText('APERTE [E] / TOCAR', w / 2, 162);
    });
    const screenMat = new StandardMaterial(`atm-scrmat-${id}`, this.scene);
    screenMat.diffuseTexture = screenTex;
    screenMat.emissiveColor = new Color3(0.65, 0.65, 0.65);
    this.atmScreenMats.push(screenMat);

    const addPart = (n: string, w: number, h: number, d: number, px: number, py: number, pz: number, mat: StandardMaterial) => {
      const m = MeshBuilder.CreateBox(`atm-${id}-${n}`, { width: w, height: h, depth: d }, this.scene);
      m.position.set(px, py, pz);
      m.material = mat;
      m.isPickable = false;
      m.parent = group;
      return m;
    };

    // Body + top red illuminated canopy + screen + cash slot + keypad
    addPart('body', 0.92, 1.95, 0.72, 0, 0.98, 0, whiteMat);
    addPart('top', 1.0, 0.44, 0.82, 0, 2.15, 0, redMat);
    addPart('screen', 0.68, 0.5, 0.04, 0, 1.48, 0.365, screenMat);
    addPart('keypad', 0.58, 0.14, 0.24, 0, 1.06, 0.42, darkMat);
    addPart('slot', 0.46, 0.06, 0.06, 0, 0.84, 0.365, darkMat);

    // Subtle glowing beacon light
    const light = new PointLight(`atm-light-${id}`, new Vector3(x, baseY + 2.4, z), this.scene);
    light.diffuse = new Color3(1.0, 0.35, 0.35);
    light.intensity = 0.75;
    light.range = 8;
    this.lights.push(light);

    this.anchors.push({
      id: `atm-${id}`,
      kind: 'bank_atm',
      x,
      y: baseY + 1.2,
      z,
      radius: 3.1,
      label: `Banco 24h · ${bankLabel}`,
      sublabel: 'Depositar espécie • Sacar • PIX',
      bankLabel,
    });
  }

  private buildBankNodes(baseY: number): void {
    // 1. Praça Central right near Spawn (visible immediately on login!)
    this.buildAtmTotem('praca', 5.8, baseY, 3.6, -Math.PI / 2, 'Praça Central');

    // 2. RealBank Mini-Agência glass kiosk beside Supermercado Horizonte entrance
    const kx = 52.8;
    const kz = -13.2;
    const marbleMat = this.colorMat('bk-marble', '#f1f5f9');
    const navyMat = this.colorMat('bk-navy', '#0f2d6b', '#081736');
    const goldMat = this.colorMat('bk-gold', '#facc15', '#423600');
    const glassMat = new StandardMaterial('bk-glass', this.scene);
    glassMat.diffuseColor = Color3.FromHexString('#7dd3fc');
    glassMat.alpha = 0.32;

    // Platform + roof + back wall + side columns + teller counter
    this.box('bk-floor', 4.4, 0.14, 4.6, kx, baseY + 0.07, kz, marbleMat);
    this.box('bk-roof', 4.6, 0.42, 4.8, kx, baseY + 3.15, kz, navyMat);
    this.box('bk-trim', 4.66, 0.1, 4.86, kx, baseY + 2.94, kz, goldMat);
    this.box('bk-back', 0.25, 2.9, 4.4, kx + 2.0, baseY + 1.5, kz, navyMat);
    this.box('bk-side-n', 4.0, 2.9, 0.18, kx, baseY + 1.5, kz - 2.1, glassMat);
    this.box('bk-counter', 0.72, 1.02, 2.8, kx + 0.5, baseY + 0.58, kz + 0.1, marbleMat);
    this.box('bk-sec-glass', 0.08, 0.85, 2.6, kx + 0.18, baseY + 1.52, kz + 0.1, glassMat);

    // Sign facing Av. Horizonte Central (-X)
    const signTex = this.makeTex('bk-sign', 512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#0f2d6b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 42px Arial, sans-serif';
      ctx.fillText('REALBANK • 24H', w / 2, 48);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText('NU • ITAÚ • BB • INTER • CAIXA • PIX', w / 2, 92);
    });
    const signMat = new StandardMaterial('bk-sign-mat', this.scene);
    signMat.diffuseTexture = signTex;
    signMat.emissiveColor = new Color3(0.45, 0.45, 0.45);
    const sign = MeshBuilder.CreateBox('bk-facade-sign', { width: 0.12, height: 0.88, depth: 4.5 }, this.scene);
    sign.position.set(kx - 2.28, baseY + 3.2, kz);
    sign.material = signMat;
    sign.isPickable = false;
    sign.parent = this.root;

    // Bank Teller NPC (Seu Roberto)
    const robertoNode = this.spawnNpc('roberto', kx + 1.25, baseY + 0.14, kz + 0.1, -Math.PI / 2, {
      shirtHex: '#f8fafc',
      apronHex: '#0f2d6b',
      skinHex: '#e6b89c',
      hairHex: '#475569',
      pantsHex: '#1e293b',
      tagText: '🏦 Seu Roberto · Caixa',
      tagBg: '#0f2d6b',
    });
    this.bankNpcNodes.push(robertoNode);

    this.anchors.push({
      id: 'bank-teller-roberto',
      kind: 'bank_atm',
      x: kx - 0.1,
      y: baseY + 1.2,
      z: kz + 0.1,
      radius: 3.4,
      label: 'Agência RealBank (Seu Roberto)',
      sublabel: 'Depositar R$ 1.000 espécie • Saque • PIX',
      bankLabel: 'Agência RealBank',
    });

    // 3. ATM right inside Supermercado Horizonte next to checkout!
    this.buildAtmTotem('mercado', 57.6, baseY, -13.6, Math.PI / 2, 'Supermercado Horizonte');
  }

  private createProductMesh(
    product: MarketProduct,
    x: number,
    y: number,
    z: number,
    rotY: number,
    idx: number
  ): void {
    const tex = this.makeTex(`prod-tex-${product.id}`, 256, 256, (ctx, w, h) => {
      drawProductPackagingCanvas(ctx, w, h, product);
    });
    const mat = new StandardMaterial(`prod-mat-${product.id}`, this.scene);
    mat.diffuseTexture = tex;
    mat.specularColor = new Color3(0.22, 0.22, 0.22);

    const [pw, ph, pd] = product.size;
    let mesh: Mesh;
    if (product.shape === 'bottle' || product.shape === 'can') {
      mesh = MeshBuilder.CreateCylinder(
        `mkt-prod-${product.id}-${idx}`,
        { height: ph, diameter: Math.max(pw, pd), tessellation: 10 },
        this.scene
      );
    } else if (product.shape === 'fruit') {
      mesh = MeshBuilder.CreateSphere(
        `mkt-prod-${product.id}-${idx}`,
        { diameter: pw, segments: 8 },
        this.scene
      );
    } else {
      mesh = MeshBuilder.CreateBox(
        `mkt-prod-${product.id}-${idx}`,
        { width: pw, height: ph, depth: pd },
        this.scene
      );
    }
    mesh.position.set(x, y + ph * 0.5, z);
    mesh.rotation.y = rotY;
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.parent = this.root;
  }

  private buildMarketProducts(baseY: number): void {
    // Distribute ALL 24 real Brazilian products across clearly accessible spots
    // on both sides of the Supermercado Horizonte aisles, coolers, bakery, and produce island!
    const placements: Array<{ productId: string; x: number; y: number; z: number; rotY: number }> = [
      // Aisle 1 (x = 64.6) - Grãos & Mercearia (west face x = 63.95)
      { productId: 'arroz-tio-joao', x: 63.95, y: 1.0, z: -9.5, rotY: Math.PI / 2 },
      { productId: 'feijao-camil', x: 63.95, y: 1.0, z: -7.5, rotY: Math.PI / 2 },
      { productId: 'cafe-pilao', x: 63.95, y: 1.25, z: -5.5, rotY: Math.PI / 2 },
      { productId: 'oleo-liza', x: 63.95, y: 1.0, z: -3.5, rotY: Math.PI / 2 },
      { productId: 'macarrao-renata', x: 63.95, y: 1.0, z: 4.0, rotY: Math.PI / 2 },
      { productId: 'acucar-uniao', x: 63.95, y: 1.0, z: 6.2, rotY: Math.PI / 2 },
      { productId: 'azeite-gallo', x: 63.95, y: 1.25, z: 8.4, rotY: Math.PI / 2 },
      { productId: 'miojo-nissin', x: 63.95, y: 1.0, z: 10.4, rotY: Math.PI / 2 },

      // Aisle 2 (x = 67.6) - Bebidas & Doces (west face x = 66.95)
      { productId: 'coca-cola-2l', x: 66.95, y: 1.0, z: -9.5, rotY: Math.PI / 2 },
      { productId: 'guarana-antarctica', x: 66.95, y: 1.0, z: -7.2, rotY: Math.PI / 2 },
      { productId: 'leite-italac', x: 66.95, y: 1.0, z: -5.0, rotY: Math.PI / 2 },
      { productId: 'suco-del-valle', x: 66.95, y: 1.0, z: -3.2, rotY: Math.PI / 2 },
      { productId: 'biscoito-oreo', x: 66.95, y: 1.0, z: 4.2, rotY: Math.PI / 2 },
      { productId: 'chocolate-lacta', x: 66.95, y: 1.1, z: 6.4, rotY: Math.PI / 2 },
      { productId: 'nescau-400g', x: 66.95, y: 1.0, z: 8.8, rotY: Math.PI / 2 },
      { productId: 'agua-crystal', x: 66.95, y: 1.0, z: 10.8, rotY: Math.PI / 2 },

      // Aisle 3 (x = 70.6) - Limpeza & Congelados (west face x = 69.95)
      { productId: 'sabao-omo', x: 69.95, y: 1.0, z: -8.2, rotY: Math.PI / 2 },
      { productId: 'papel-neve', x: 69.95, y: 1.0, z: -5.0, rotY: Math.PI / 2 },
      { productId: 'heineken-ln', x: 69.95, y: 1.0, z: 4.8, rotY: Math.PI / 2 },
      { productId: 'pizza-sadia', x: 69.95, y: 1.0, z: 8.2, rotY: Math.PI / 2 },

      // Bakery counter (Padaria)
      { productId: 'pao-pullmann', x: 61.5, y: 0.98, z: -13.1, rotY: 0 },
      { productId: 'queijo-mussarela', x: 62.6, y: 0.98, z: -13.1, rotY: 0 },

      // Hortifrúti island
      { productId: 'banana-prata', x: 60.6, y: 1.0, z: 9.0, rotY: -Math.PI / 2 },
      { productId: 'maca-gala', x: 60.6, y: 1.0, z: 11.2, rotY: -Math.PI / 2 },
    ];

    const byId = new Map(MARKET_PRODUCTS.map((p) => [p.id, p]));
    placements.forEach((pl, idx) => {
      const prod = byId.get(pl.productId);
      if (!prod) return;

      // Render a neat row of 3 packages per SKU so shelves look genuinely stocked!
      for (let k = -1; k <= 1; k++) {
        const dz = k * (Math.max(prod.size[0], prod.size[2]) + 0.08);
        this.createProductMesh(
          prod,
          pl.x + (Math.abs(pl.rotY) < 0.1 ? dz : 0),
          baseY + pl.y,
          pl.z + (Math.abs(pl.rotY) >= 0.1 ? dz : 0),
          pl.rotY,
          idx * 3 + k + 1
        );
      }

      // Small yellow shelf price tag above product group
      const priceTex = this.makeTex(`tag-${prod.id}`, 256, 96, (ctx, w, h) => {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, w - 6, h - 6);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 26px Arial, sans-serif';
        ctx.fillText(prod.brand, w / 2, 32);
        ctx.fillStyle = '#b91c1c';
        ctx.font = '900 34px Arial, sans-serif';
        ctx.fillText(`R$ ${prod.price.toFixed(2).replace('.', ',')}`, w / 2, 74);
      });
      const priceMat = new StandardMaterial(`ptag-${prod.id}`, this.scene);
      priceMat.diffuseTexture = priceTex;
      priceMat.emissiveColor = new Color3(0.32, 0.32, 0.32);
      const tagPlane = MeshBuilder.CreatePlane(`mkt-ptag-${prod.id}`, { width: 0.72, height: 0.27 }, this.scene);
      tagPlane.position.set(pl.x - (Math.abs(pl.rotY) >= 0.1 ? 0.18 : 0), baseY + pl.y + 0.62, pl.z + (Math.abs(pl.rotY) < 0.1 ? 0.18 : 0));
      tagPlane.billboardMode = Mesh.BILLBOARDMODE_ALL;
      tagPlane.material = priceMat;
      tagPlane.isPickable = false;
      tagPlane.parent = this.root;

      this.anchors.push({
        id: `prod-${prod.id}`,
        kind: 'market_product',
        x: pl.x,
        y: baseY + pl.y + 0.25,
        z: pl.z,
        radius: 2.45,
        label: `Prateleira • ${prod.category}`,
        sublabel: 'Ver produtos pela imagem e pegar',
        productId: prod.id,
      });
    });
  }

  private buildMarketCashiersAndCartStation(baseY: number): void {
    const cashiers = [
      { z: -8.5, name: 'Carla', shirt: '#1d4ed8', hair: '#78350f', skin: '#e6b89c' },
      { z: -3.5, name: 'Marcos', shirt: '#0369a1', hair: '#1e293b', skin: '#b07b57' },
      { z: 4.2, name: 'Bia', shirt: '#2563eb', hair: '#451a03', skin: '#f1c6a7' },
    ];

    cashiers.forEach((c, idx) => {
      // Cashier NPC behind register
      const cashierNode = this.spawnNpc(`cashier-${idx}`, 59.35, baseY, c.z + 1.0, Math.PI, {
        shirtHex: c.shirt,
        apronHex: '#facc15',
        skinHex: c.skin,
        hairHex: c.hair,
        pantsHex: '#1e293b',
        tagText: `💳 Caixa ${idx + 1} · ${c.name}`,
        tagBg: '#1e3a8a',
      });
      this.marketNpcNodes.push(cashierNode);

      // Glowing PIX QR Code display totem on checkout counter!
      const qrMat = this.makeQrMat(`chk-${idx}`, `CAIXA ${idx + 1} • ${c.name.toUpperCase()}`);
      const totem = MeshBuilder.CreateBox(`mkt-pix-totem-${idx}`, { width: 0.08, height: 0.56, depth: 0.44 }, this.scene);
      totem.position.set(58.55, baseY + 1.28, c.z + 0.25);
      totem.material = qrMat;
      totem.isPickable = false;
      totem.parent = this.root;

      this.anchors.push({
        id: `checkout-${idx}`,
        kind: 'market_checkout',
        x: 58.9,
        y: baseY + 1.2,
        z: c.z,
        radius: 3.1,
        label: `Caixa ${idx + 1} (${c.name})`,
        sublabel: 'Pagar carrinho com QR Code PIX ou espécie',
        cashierName: c.name,
      });
    });

    // Shopping cart station prompt at entrance
    this.anchors.push({
      id: 'market-cart-station',
      kind: 'market_cart',
      x: 58.3,
      y: baseY + 0.9,
      z: 12.6,
      radius: 3.0,
      label: 'Pegar / Abrir Carrinho',
      sublabel: 'Supermercado Horizonte • Produtos reais',
    });
  }

  public setGameHour(hour: number): void {
    const h = ((Math.floor(hour) % 24) + 24) % 24;
    this.currentHour = h;
    // Banks & ATMs operate 08:00–20:59; Supermercado operates 07:00–21:59 (only Delegacia is 24h!)
    this.isBankOpen = h >= 8 && h < 21;
    this.isMarketOpen = h >= 7 && h < 22;

    for (const mat of this.atmScreenMats) {
      mat.emissiveColor = this.isBankOpen ? new Color3(0.65, 0.65, 0.65) : new Color3(0.18, 0.04, 0.04);
      mat.diffuseColor = this.isBankOpen ? new Color3(1, 1, 1) : new Color3(0.45, 0.25, 0.25);
    }
    for (const l of this.lights) {
      l.intensity = this.isBankOpen ? 0.85 : 0.12;
    }
    for (const n of this.bankNpcNodes) {
      n.setEnabled(this.isBankOpen);
    }
    for (const n of this.marketNpcNodes) {
      n.setEnabled(this.isMarketOpen);
    }
  }

  public getCurrentHour(): number {
    return this.currentHour;
  }

  public findNearestInteractive(px: number, py: number, pz: number): CommerceAnchor | null {
    let best: CommerceAnchor | null = null;
    let bestDist = Infinity;
    for (const a of this.anchors) {
      const dy = Math.abs(py + 1.1 - a.y);
      if (dy > 3.2) continue;
      const d = Math.hypot(px - a.x, pz - a.z);
      if (d <= a.radius && d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    if (!best) return null;
    if (best.kind === 'bank_atm' && !this.isBankOpen) {
      return {
        ...best,
        closed: true,
        label: `${best.label} (Fechado)`,
        sublabel: 'Funcionamento: 08h às 21h',
        closedMessage: 'Banco e caixas fechados à noite (abre às 08h). Somente a Delegacia fica 24h.',
      };
    }
    if (
      (best.kind === 'market_product' || best.kind === 'market_cart' || best.kind === 'market_checkout') &&
      !this.isMarketOpen
    ) {
      return {
        ...best,
        closed: true,
        label: 'Supermercado Horizonte (Fechado)',
        sublabel: 'Funcionamento: 07h às 22h',
        closedMessage: 'Supermercado fechado agora (abre às 07h).',
      };
    }
    return best;
  }

  public update(dt: number): void {
    this.animTime += dt;
    for (const npc of this.npcs) {
      // Gentle realistic idle breathing & subtle head look
      const breath = Math.sin(this.animTime * 2.2 + npc.phase) * 0.015;
      npc.node.position.y = npc.baseY + breath;
      npc.head.rotation.y = Math.sin(this.animTime * 0.9 + npc.phase) * 0.28;
    }
  }

  public dispose(): void {
    this.lights.forEach((l) => l.dispose());
    this.lights = [];
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
    this.root.dispose(false, true);
  }
}
