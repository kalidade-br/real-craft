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
import { getTownHouseDecorAnchors } from './town';
import { CityCommerce3D, type CommerceAnchor } from './cityCommerce3D';

/**
 * Ultra-detailed 3D Babylon.js commercial, institutional, and neighborhood interiors
 * for Vila Horizonte (Nova Serra): Supermarket w/ full shelves/products/coolers/checkouts,
 * Pizzeria w/ domed brick oven/pizzas/boxes/menu/tables, Bar & Espetinho w/ bottle wall/taps/pool table/grill,
 * Pharmacy, Salon, Barber Shop, Açaí Shop, Hardware Store, Bakery, Beverage Depot, Clothing Store,
 * Bodega, School classrooms w/ desks & chalkboards, Church altar & pews, Daycare, Mechanic w/ lift & tires,
 * Plaza market stalls overflowing with fruits/goods, and Soccer field nets!
 */
export class CityInteriors3D {
  private root: TransformNode;
  private textures: DynamicTexture[] = [];
  private glowLights: PointLight[] = [];
  private fireMat: StandardMaterial | null = null;
  private waterMat: StandardMaterial | null = null;
  private barberPole: Mesh | null = null;
  private commerce: CityCommerce3D;
  private nightShutters: Array<{
    mesh: Mesh;
    sign: Mesh;
    openFrom: number;
    openUntil: number;
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
    closed: boolean;
  }> = [];
  private currentHour = 10;
  private animTime = 0;
  private disposed = false;

  constructor(private scene: Scene) {
    this.root = new TransformNode('city-interiors-3d', scene);

    // Build shared materials first
    const mats = this.createSharedMaterials();
    const baseY = 6.0; // Top face of ground voxel block y=5

    this.buildSupermarket(mats, baseY);
    this.buildPizzeria(mats, baseY);
    this.buildBarEspetinho(mats, baseY);
    this.buildAvenueShops(mats, baseY);
    this.buildSchoolClassrooms(mats, baseY);
    this.buildChurch(mats, baseY);
    this.buildDaycare(mats, baseY);
    this.buildMechanicShop(mats, baseY);
    this.buildPlazaStallsAndField(mats, baseY);
    this.buildGatedCondos(mats, baseY);
    this.buildPoliceStation(mats, baseY);
    this.buildHospital(mats, baseY);
    this.buildNightShutters(baseY);
    this.buildHouseExteriorDecor(mats, baseY);
    this.commerce = new CityCommerce3D(this.scene, this.root, baseY);
    this.optimizeStaticHierarchy();
    this.setGameHour(10);
  }

  private optimizeStaticHierarchy(): void {
    const meshes = this.root.getChildMeshes(false);
    const frozenMats = new Set<StandardMaterial>();
    for (const m of meshes) {
      m.isPickable = false;
      // Keep animated meshes (barber pole and NPC/commerce animated nodes) unfrozen
      const nm = m.name || '';
      const isAnimated =
        m === this.barberPole ||
        nm.includes('npc') ||
        nm.includes('cashier') ||
        nm.includes('vendor') ||
        nm.includes('attendant') ||
        nm.includes('clerk') ||
        nm.includes('worker') ||
        nm.includes('mech') ||
        nm.includes('barber') ||
        nm.includes('head') ||
        nm.includes('arm') ||
        nm.includes('leg');
      if (!isAnimated) {
        m.freezeWorldMatrix();
        m.doNotSyncBoundingInfo = true;
      }
      const mat = m.material;
      if (
        mat instanceof StandardMaterial &&
        mat !== this.fireMat &&
        mat !== this.waterMat &&
        !frozenMats.has(mat)
      ) {
        mat.freeze();
        frozenMats.add(mat);
      }
    }
  }

  public findNearestInteractive(px: number, py: number, pz: number): CommerceAnchor | null {
    return this.commerce.findNearestInteractive(px, py, pz);
  }

  public setGameHour(hour: number): void {
    const h = ((Math.floor(hour) % 24) + 24) % 24;
    this.currentHour = h;
    this.commerce.setGameHour(h);
    for (const s of this.nightShutters) {
      const open =
        s.openFrom < s.openUntil
          ? h >= s.openFrom && h < s.openUntil
          : h >= s.openFrom || h < s.openUntil;
      s.closed = !open;
      s.mesh.setEnabled(s.closed);
      s.sign.setEnabled(s.closed);
    }
  }

  public getClosedShutterColliders(): Array<{
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
  }> {
    const out: Array<{ minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number }> = [];
    for (const s of this.nightShutters) {
      if (s.closed) {
        out.push({
          minX: s.minX,
          minY: s.minY,
          minZ: s.minZ,
          maxX: s.maxX,
          maxY: s.maxY,
          maxZ: s.maxZ,
        });
      }
    }
    return out;
  }

  private buildNightShutters(baseY: number): void {
    // Corrugated steel roll-up shutter texture (classic Brazilian "porta de aço")
    const shutterTex = this.makeTex('shutter-steel-tex', 128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(0, y, w, 3);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, y + 6, w, 2);
      }
    });
    const shutterMat = new StandardMaterial('shutter-steel-mat', this.scene);
    shutterMat.diffuseTexture = shutterTex;
    shutterMat.specularColor = new Color3(0.25, 0.25, 0.28);

    const closedSignMat = this.makeSignMat(
      'store-closed-sign',
      '#7f1d1d',
      '#facc15',
      'FECHADO',
      'ABRE CEDO • SÓ DP 24H',
      '#ffffff',
      '#fef08a',
      0.42
    );

    const addShutter = (
      id: string,
      cx: number,
      cz: number,
      w: number,
      h: number,
      d: number,
      openFrom: number,
      openUntil: number,
      signNormalX: number,
      signNormalZ: number
    ) => {
      const m = MeshBuilder.CreateBox(`shutter-${id}`, { width: w, height: h, depth: d }, this.scene);
      m.position.set(cx, baseY + h * 0.5, cz);
      m.material = shutterMat;
      m.isPickable = false;
      m.parent = this.root;
      m.setEnabled(false);

      const sign = MeshBuilder.CreatePlane(`shutter-sign-${id}`, { width: Math.min(2.6, Math.max(w, d) * 0.72), height: 0.75 }, this.scene);
      sign.position.set(
        cx + signNormalX * (w * 0.5 + 0.08),
        baseY + h * 0.62,
        cz + signNormalZ * (d * 0.5 + 0.08)
      );
      if (signNormalX !== 0) sign.rotation.y = signNormalX > 0 ? -Math.PI / 2 : Math.PI / 2;
      else if (signNormalZ > 0) sign.rotation.y = Math.PI;
      sign.material = closedSignMat;
      sign.isPickable = false;
      sign.parent = this.root;
      sign.setEnabled(false);

      this.nightShutters.push({
        mesh: m,
        sign,
        openFrom,
        openUntil,
        minX: cx - w * 0.5,
        minY: baseY,
        minZ: cz - d * 0.5,
        maxX: cx + w * 0.5,
        maxY: baseY + h,
        maxZ: cz + d * 0.5,
        closed: false,
      });
    };

    // Supermercado Horizonte (open 07h–22h)
    addShutter('mercado', 55.8, -0.5, 0.25, 3.2, 6.2, 7, 22, -1, 0);
    // RealBank Mini-Agência (open 08h–21h)
    addShutter('realbank', 50.65, -13.2, 0.2, 2.95, 4.4, 8, 21, -1, 0);
    // Pizzaria (open 11h–23h)
    addShutter('pizzaria', 55.6, 32.0, 0.25, 3.0, 5.2, 11, 23, -1, 0);
    // Barbearia / Salão / Farmácia / Açaí / Materiais along Rua das Acácias / Av.
    addShutter('farmacia', 32.4, -8.5, 0.22, 3.0, 4.2, 7, 22, 1, 0);
    addShutter('salao', 32.4, 1.0, 0.22, 3.0, 4.2, 9, 20, 1, 0);
    addShutter('barbearia', 32.4, 10.0, 0.22, 3.0, 4.2, 9, 21, 1, 0);
    addShutter('acai', 32.4, 27.5, 0.22, 3.0, 4.2, 11, 22, 1, 0);
    addShutter('materiais', 32.4, 37.0, 0.22, 3.0, 4.2, 8, 19, 1, 0);
    // Oficina Mecânica (open 08h–19h)
    addShutter('oficina', 16.5, 62.6, 6.6, 3.2, 0.25, 8, 19, 0, -1);
  }

  private makeTex(
    name: string,
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  ): DynamicTexture {
    const tex = new DynamicTexture(name, { width: w, height: h }, this.scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    draw(ctx, w, h);
    tex.update();
    this.textures.push(tex);
    return tex;
  }

  private makeSignMat(
    name: string,
    bg: string,
    border: string,
    title: string,
    subtitle: string,
    titleColor = '#ffffff',
    subColor = '#fef08a',
    emissive = 0.28
  ): StandardMaterial {
    const tex = this.makeTex(`sign-tex-${name}`, 1024, 256, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = border;
      ctx.lineWidth = 14;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = titleColor;
      ctx.font = 'bold 74px Arial, sans-serif';
      ctx.fillText(title, w / 2, subtitle ? h * 0.42 : h * 0.5);
      if (subtitle) {
        ctx.fillStyle = subColor;
        ctx.font = 'bold 34px Arial, sans-serif';
        ctx.fillText(subtitle, w / 2, h * 0.77);
      }
    });
    const mat = new StandardMaterial(`sign-mat-${name}`, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveColor = new Color3(emissive, emissive, emissive);
    mat.specularColor = Color3.Black();
    return mat;
  }

  private makeTileFloorMat(
    name: string,
    colorA: string,
    colorB: string,
    grout: string,
    cells = 8,
    repU = 4,
    repV = 4
  ): StandardMaterial {
    const tex = this.makeTex(`floor-${name}`, 256, 256, (ctx, w, h) => {
      const sz = w / cells;
      ctx.fillStyle = grout;
      ctx.fillRect(0, 0, w, h);
      for (let gx = 0; gx < cells; gx++) {
        for (let gy = 0; gy < cells; gy++) {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? colorA : colorB;
          ctx.fillRect(gx * sz + 2, gy * sz + 2, sz - 4, sz - 4);
        }
      }
    });
    tex.uScale = repU;
    tex.vScale = repV;
    const mat = new StandardMaterial(`floor-mat-${name}`, this.scene);
    mat.diffuseTexture = tex;
    mat.specularColor = new Color3(0.18, 0.18, 0.20);
    return mat;
  }

  private createSharedMaterials() {
    const colorMat = (name: string, hex: string, spec = 0.12, emissiveHex?: string) => {
      const m = new StandardMaterial(`ci-${name}`, this.scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(spec, spec, spec);
      if (emissiveHex) m.emissiveColor = Color3.FromHexString(emissiveHex);
      return m;
    };

    // High-detail packed supermarket product shelf texture!
    const shelfProductsTex = this.makeTex('ci-shelf-products', 512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, w, h);
      const colors = [
        '#dc2626', '#2563eb', '#16a34a', '#eab308', '#f97316',
        '#9333ea', '#0891b2', '#ec4899', '#f8fafc', '#1e293b',
      ];
      const rows = 4;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const yBase = (r + 1) * rh;
        // Yellow price strip along shelf lip
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, yBase - 12, w, 10);
        ctx.fillStyle = '#1e293b';
        for (let px = 8; px < w; px += 46) ctx.fillRect(px, yBase - 10, 22, 6);
        // Products packed tight!
        let x = 4;
        while (x < w - 12) {
          const pw = 16 + ((x * 7 + r * 13) % 18);
          const ph = 28 + ((x * 11 + r * 5) % 24);
          ctx.fillStyle = colors[(x + r * 3) % colors.length];
          ctx.fillRect(x, yBase - 12 - ph, pw, ph);
          // Product label stripe
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + 2, yBase - 12 - ph * 0.65, pw - 4, Math.max(4, ph * 0.24));
          x += pw + 3;
        }
      }
    });
    const shelfProductsMat = new StandardMaterial('ci-shelf-prod-mat', this.scene);
    shelfProductsMat.diffuseTexture = shelfProductsTex;
    shelfProductsMat.specularColor = new Color3(0.15, 0.15, 0.15);

    // Chilled cooler / drinks fridge interior texture!
    const coolerTex = this.makeTex('ci-cooler-tex', 512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(0, 0, w, h);
      const colors = ['#ef4444', '#22c55e', '#3b82f6', '#f59e0b', '#f8fafc', '#06b6d4', '#16a34a'];
      for (let r = 0; r < 4; r++) {
        const yB = (r + 1) * (h / 4) - 6;
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(0, yB, w, 6);
        for (let x = 8; x < w - 10; x += 22) {
          const isBottle = (x + r) % 3 === 0;
          ctx.fillStyle = colors[(x * 3 + r * 5) % colors.length];
          ctx.fillRect(x, yB - (isBottle ? 46 : 34), isBottle ? 14 : 16, isBottle ? 46 : 34);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + 2, yB - 24, isBottle ? 10 : 12, 8);
        }
      }
    });
    const coolerMat = new StandardMaterial('ci-cooler-mat', this.scene);
    coolerMat.diffuseTexture = coolerTex;
    coolerMat.emissiveColor = new Color3(0.28, 0.34, 0.40);

    // Liquor/bottle backlit bar wall texture
    const barBottlesTex = this.makeTex('ci-bar-bottles', 512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#291a10';
      ctx.fillRect(0, 0, w, h);
      const colors = ['#f59e0b', '#16a34a', '#e0f2fe', '#b91c1c', '#0ea5e9', '#fde047', '#a855f7'];
      for (let r = 0; r < 3; r++) {
        const yB = (r + 1) * (h / 3) - 10;
        // Warm amber backlit LED strip
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(0, yB - 70, w, 5);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(0, yB, w, 10);
        for (let x = 14; x < w - 14; x += 24) {
          const c = colors[(x + r * 2) % colors.length];
          ctx.fillStyle = c;
          ctx.fillRect(x, yB - 42, 14, 42);
          ctx.fillRect(x + 4, yB - 58, 6, 16);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + 2, yB - 26, 10, 12);
        }
      }
    });
    const barBottlesMat = new StandardMaterial('ci-bar-bottles-mat', this.scene);
    barBottlesMat.diffuseTexture = barBottlesTex;
    barBottlesMat.emissiveColor = new Color3(0.28, 0.20, 0.10);

    // Pizza top texture (calabresa / margherita!)
    const pizzaTex = this.makeTex('ci-pizza-tex', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 28, 0, Math.PI * 2); ctx.fill();
      // Pepperoni/calabresa slices + olives + basil
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        const rad = i % 2 === 0 ? 46 : 78;
        ctx.fillStyle = '#991b1b';
        ctx.beginPath(); ctx.arc(w / 2 + Math.cos(ang) * rad, h / 2 + Math.sin(ang) * rad, 14, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.3;
        ctx.fillStyle = '#1f2937';
        ctx.beginPath(); ctx.arc(w / 2 + Math.cos(ang) * 62, h / 2 + Math.sin(ang) * 62, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#15803d';
        ctx.beginPath(); ctx.arc(w / 2 + Math.cos(ang + 0.4) * 38, h / 2 + Math.sin(ang + 0.4) * 38, 6, 0, Math.PI * 2); ctx.fill();
      }
      // Cut slice lines
      ctx.strokeStyle = 'rgba(120,53,15,0.45)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(w / 2 - Math.cos(ang) * 110, h / 2 - Math.sin(ang) * 110);
        ctx.lineTo(w / 2 + Math.cos(ang) * 110, h / 2 + Math.sin(ang) * 110);
        ctx.stroke();
      }
    });
    const pizzaMat = new StandardMaterial('ci-pizza-mat', this.scene);
    pizzaMat.diffuseTexture = pizzaTex;
    pizzaMat.specularColor = new Color3(0.15, 0.12, 0.08);

    // Pizzeria Menu Board
    const menuTex = this.makeTex('ci-pizza-menu', 512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 34px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CARDÁPIO DA CASA', w / 2, 46);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.textAlign = 'left';
      const items = [
        ['CALABRESA ESPECIAL', 'R$ 42'],
        ['MUSSARELA TRADICIONAL', 'R$ 38'],
        ['FRANGO C/ CATUPIRY', 'R$ 44'],
        ['PORTUGUESA COMPLETA', 'R$ 45'],
        ['REFRIGERANTE 2 LITROS', 'R$ 12'],
      ];
      items.forEach(([n, p], idx) => {
        ctx.fillText(n, 36, 94 + idx * 32);
        ctx.fillStyle = '#86efac';
        ctx.textAlign = 'right';
        ctx.fillText(p, w - 36, 94 + idx * 32);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f8fafc';
      });
    });
    const menuMat = new StandardMaterial('ci-menu-mat', this.scene);
    menuMat.diffuseTexture = menuTex;
    menuMat.emissiveColor = new Color3(0.24, 0.24, 0.24);

    // Green school chalkboard texture
    const boardTex = this.makeTex('ci-chalkboard', 512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      ctx.fillStyle = '#f0fdf4';
      ctx.font = '28px Arial, sans-serif';
      ctx.fillText('EMEF Vale Verde - Nova Serra', 34, 58);
      ctx.font = '26px monospace';
      ctx.fillText('2x + 6 = 14  =>  x = 4', 44, 114);
      ctx.fillText('História: Vale das Colinas', 44, 160);
      ctx.fillText('Tarefa: página 42 e 43!', 44, 206);
    });
    const boardMat = new StandardMaterial('ci-board-mat', this.scene);
    boardMat.diffuseTexture = boardTex;
    boardMat.specularColor = Color3.Black();

    // Checkered red/white tablecloth texture
    const clothTex = this.makeTex('ci-cloth', 128, 128, (ctx, w, h) => {
      const s = 32;
      for (let x = 0; x < 4; x++) {
        for (let y = 0; y < 4; y++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#dc2626' : '#f8fafc';
          ctx.fillRect(x * s, y * s, s, s);
        }
      }
    });
    const clothMat = new StandardMaterial('ci-cloth-mat', this.scene);
    clothMat.diffuseTexture = clothTex;

    // Bar soccer TV texture
    const tvSoccerTex = this.makeTex('ci-bar-tv', 256, 144, (ctx, w, h) => {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.beginPath(); ctx.moveTo(w / 2, 10); ctx.lineTo(w / 2, h - 10); ctx.stroke();
      ctx.beginPath(); ctx.arc(w / 2, h / 2, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(10, 10, 96, 22);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 14px Arial';
      ctx.fillText('AO VIVO 2 x 1', 16, 26);
    });
    const tvSoccerMat = new StandardMaterial('ci-tv-soccer', this.scene);
    tvSoccerMat.diffuseTexture = tvSoccerTex;
    tvSoccerMat.emissiveColor = new Color3(0.42, 0.48, 0.42);

    // Barber pole striped texture
    const barberTex = this.makeTex('ci-barber', 128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      for (let i = -h; i < w + h; i += 32) {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(i, 0); ctx.lineTo(i + 12, 0); ctx.lineTo(i + 12 + h, h); ctx.lineTo(i + h, h);
        ctx.fill();
        ctx.fillStyle = '#1d4ed8';
        ctx.beginPath();
        ctx.moveTo(i + 16, 0); ctx.lineTo(i + 26, 0); ctx.lineTo(i + 26 + h, h); ctx.lineTo(i + 16 + h, h);
        ctx.fill();
      }
    });
    const barberMat = new StandardMaterial('ci-barber-mat', this.scene);
    barberMat.diffuseTexture = barberTex;
    barberMat.emissiveColor = new Color3(0.18, 0.18, 0.18);

    // Semi-transparent net texture for soccer goals
    const netTex = this.makeTex('ci-goal-net', 128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      for (let i = -h; i < w + h; i += 16) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, h); ctx.lineTo(i + h, 0); ctx.stroke();
      }
    });
    netTex.hasAlpha = true;
    const netMat = new StandardMaterial('ci-net-mat', this.scene);
    netMat.diffuseTexture = netTex;
    netMat.useAlphaFromDiffuseTexture = true;
    netMat.backFaceCulling = false;

    const glassMat = colorMat('glass', '#bae6fd', 0.55);
    glassMat.alpha = 0.32;

    this.fireMat = colorMat('fire', '#f97316', 0.0, '#ff6600');

    const waterMat = colorMat('water-cyan', '#06b6d4', 0.75, '#0891b2');
    waterMat.alpha = 0.84;
    this.waterMat = waterMat;

    const stainedMat = (name: string, hex: string, emHex: string) => {
      const sm = colorMat(name, hex, 0.35, emHex);
      sm.alpha = 0.88;
      return sm;
    };

    return {
      metal: colorMat('metal', '#cbd5e1', 0.45),
      darkMetal: colorMat('dark-metal', '#334155', 0.4),
      black: colorMat('black', '#18181b', 0.25),
      white: colorMat('white', '#f8fafc', 0.18),
      cream: colorMat('cream', '#fef3c7', 0.1),
      stoneTrim: colorMat('stone-trim', '#e7e5e4', 0.18),
      wood: colorMat('wood', '#854d0e', 0.12),
      deckWood: colorMat('deck-wood', '#b45309', 0.15),
      darkWood: colorMat('dark-wood', '#451a03', 0.15),
      brick: colorMat('brick', '#9a3412', 0.05),
      terracotta: colorMat('terracotta', '#c2410c', 0.1),
      soil: colorMat('soil', '#3b2416', 0.02),
      foliage: colorMat('foliage', '#15803d', 0.06),
      bronze: colorMat('bronze', '#b45309', 0.6),
      teal: colorMat('teal', '#0f766e', 0.18),
      acUnit: colorMat('ac-unit', '#e2e8f0', 0.22),
      red: colorMat('red', '#dc2626', 0.2),
      blue: colorMat('blue', '#1d4ed8', 0.2),
      green: colorMat('green', '#16a34a', 0.15),
      poolGreen: colorMat('pool-green', '#15803d', 0.08),
      yellow: colorMat('yellow', '#facc15', 0.2),
      orange: colorMat('orange', '#f97316', 0.2),
      purple: colorMat('purple', '#7e22ce', 0.2),
      pink: colorMat('pink', '#f472b6', 0.2),
      acai: colorMat('acai', '#4c1d95', 0.2),
      kraft: colorMat('kraft', '#c2996d', 0.05),
      bread: colorMat('bread', '#d97706', 0.08),
      marble: colorMat('marble', '#e2e8f0', 0.45),
      chrome: colorMat('chrome', '#e5e7eb', 0.7),
      gold: colorMat('gold', '#eab308', 0.55),
      ledWhite: colorMat('led-w', '#ffffff', 0.0, '#e0f2fe'),
      ledWarm: colorMat('led-warm', '#fef08a', 0.0, '#f59e0b'),
      flowerRed: colorMat('fl-red', '#ef4444', 0.08),
      flowerPink: colorMat('fl-pink', '#ec4899', 0.08),
      flowerYellow: colorMat('fl-yellow', '#facc15', 0.08),
      flowerViolet: colorMat('fl-violet', '#a855f7', 0.08),
      flowerWhite: colorMat('fl-white', '#fff7ed', 0.08),
      stainedBlue: stainedMat('st-blue', '#2563eb', '#1d4ed8'),
      stainedRed: stainedMat('st-red', '#dc2626', '#b91c1c'),
      stainedGold: stainedMat('st-gold', '#facc15', '#ca8a04'),
      stainedPurple: stainedMat('st-purple', '#9333ea', '#7e22ce'),
      water: waterMat,
      glass: glassMat,
      fire: this.fireMat,
      shelfProducts: shelfProductsMat,
      cooler: coolerMat,
      barBottles: barBottlesMat,
      pizza: pizzaMat,
      menu: menuMat,
      board: boardMat,
      cloth: clothMat,
      tvSoccer: tvSoccerMat,
      barber: barberMat,
      net: netMat,
    };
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
    const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene);
    m.position.set(x, y, z);
    if (rotY !== 0) m.rotation.y = rotY;
    m.material = mat;
    m.isPickable = false;
    m.parent = this.root;
    return m;
  }

  private cyl(
    name: string,
    h: number,
    dTop: number,
    dBot: number,
    x: number,
    y: number,
    z: number,
    mat: StandardMaterial,
    tess = 12
  ): Mesh {
    const m = MeshBuilder.CreateCylinder(name, { height: h, diameterTop: dTop, diameterBottom: dBot, tessellation: tess }, this.scene);
    m.position.set(x, y, z);
    m.material = mat;
    m.isPickable = false;
    m.parent = this.root;
    return m;
  }

  private floorOverlay(name: string, x0: number, x1: number, z0: number, z1: number, y: number, mat: StandardMaterial) {
    this.box(name, x1 - x0, 0.03, z1 - z0, (x0 + x1) * 0.5, y + 0.015, (z0 + z1) * 0.5, mat);
  }

  private addSign(
    name: string,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    rotY: number,
    bg: string,
    border: string,
    title: string,
    subtitle: string,
    titleColor = '#ffffff',
    subColor = '#fef08a'
  ) {
    const mat = this.makeSignMat(name, bg, border, title, subtitle, titleColor, subColor);
    const board = this.box(`sign-${name}`, width, height, 0.14, x, y, z, mat, rotY);
    board.isPickable = false;
  }

  // =========================================================================
  // 1. SUPERMERCADO & PADARIA HORIZONTE (x: 56..76, z: -16..16)
  // =========================================================================
  private buildSupermarket(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    // Crisp bright porcelain tile floor replacing dull blocks!
    this.floorOverlay('mkt-floor', 57, 76, -15, 16, baseY, this.makeTileFloorMat('mkt', '#f8fafc', '#e2e8f0', '#cbd5e1', 8, 5, 8));

    // Giant illuminated exterior facade sign facing Av. Horizonte Central (-X)
    this.addSign('supermercado', 55.85, baseY + 5.2, 0.5, 18.0, 2.2, Math.PI / 2, '#1e3a8a', '#facc15', 'SUPERMERCADO HORIZONTE', 'PADARIA • HORTIFRÚTI • AÇOUGUE • BEBIDAS');

    // 4 double-sided metal gondola shelving aisles PACKED with real colorful product graphics!
    const aisleXs = [64.6, 67.6, 70.6];
    const zSpans: Array<[number, number]> = [[-11.5, -2.5], [2.5, 11.5]];
    const catLabels = ['ARROZ & GRÃOS', 'BEBIDAS & SUCOS', 'LIMPEZA & HIGIENE'];

    aisleXs.forEach((ax, i) => {
      for (const [za, zb] of zSpans) {
        const cz = (za + zb) * 0.5;
        const len = zb - za;
        // Metal central spine & cap shelves
        this.box(`mkt-gond-${ax}-${cz}`, 0.92, 2.05, len, ax, baseY + 1.03, cz, m.shelfProducts);
        this.box(`mkt-gond-top-${ax}-${cz}`, 0.98, 0.08, len + 0.06, ax, baseY + 2.08, cz, m.metal);
        // End-cap promo display box
        this.box(`mkt-endcap-${ax}-${cz}`, 0.96, 1.4, 0.25, ax, baseY + 0.7, zb + 0.14, m.yellow);
      }
      // Hanging aisle category sign overhead!
      this.addSign(`aisle-${i}`, ax, baseY + 3.6, 0.5, 3.0, 0.65, Math.PI / 2, '#1d4ed8', '#facc15', catLabels[i], '');
    });

    // Open refrigerated dairy/drinks wall coolers along back wall (x: 74.9)
    for (let z = -12; z <= 12; z += 4.2) {
      this.box(`mkt-cool-body-${z}`, 1.15, 2.45, 3.9, 75.2, baseY + 1.23, z, m.white);
      this.box(`mkt-cool-in-${z}`, 0.12, 1.9, 3.6, 74.6, baseY + 1.18, z, m.cooler);
      this.box(`mkt-cool-led-${z}`, 0.2, 0.08, 3.6, 74.55, baseY + 2.22, z, m.ledWhite);
    }

    // Bakery Glass Display Counter (Padaria)
    this.box('mkt-bakery-base', 4.6, 0.95, 1.1, 61.5, baseY + 0.48, -13.6, m.wood);
    this.box('mkt-bakery-glass', 4.5, 0.65, 1.0, 61.5, baseY + 1.28, -13.6, m.glass);
    // Golden bread baguettes & round cakes inside!
    for (let bx = 59.8; bx <= 63.2; bx += 0.65) {
      this.cyl(`mkt-bread-${bx}`, 0.18, 0.22, 0.26, bx, baseY + 1.05, -13.6, m.bread, 8);
    }
    this.cyl('mkt-cake-1', 0.26, 0.42, 0.42, 60.4, baseY + 1.1, -13.4, m.pink, 12);
    this.cyl('mkt-cake-2', 0.26, 0.42, 0.42, 62.2, baseY + 1.1, -13.4, m.darkWood, 12);
    this.addSign('padaria-in', 61.5, baseY + 3.2, -14.7, 4.2, 0.75, 0, '#92400e', '#fde047', 'PADARIA & CONFEITARIA', '');

    // Produce island (Hortifrúti) with tilted wooden crates & heaped colorful fruits!
    this.box('mkt-prod-base', 2.4, 0.8, 5.4, 61.2, baseY + 0.4, 10.6, m.wood);
    const fruitMats = [m.red, m.orange, m.yellow, m.green, m.red, m.green];
    for (let i = 0; i < 6; i++) {
      const fz = 8.4 + i * 0.88;
      this.box(`mkt-crate-${i}`, 1.9, 0.22, 0.72, 61.2, baseY + 0.9, fz, m.kraft);
      this.box(`mkt-produce-${i}`, 1.68, 0.16, 0.56, 61.2, baseY + 1.04, fz, fruitMats[i]);
    }

    // 3 Complete Checkout Lanes (Caixas) with conveyor belts, scanners, monitors & cash drawers!
    const checkoutZs = [-8.5, -3.5, 4.2];
    checkoutZs.forEach((cz, idx) => {
      // Main body + black conveyor belt
      this.box(`mkt-chk-body-${idx}`, 2.6, 0.9, 0.95, 59.6, baseY + 0.45, cz, m.blue);
      this.box(`mkt-chk-belt-${idx}`, 1.9, 0.06, 0.62, 59.9, baseY + 0.92, cz, m.black);
      // Monitor & cash register stand
      this.box(`mkt-chk-reg-${idx}`, 0.42, 0.16, 0.42, 58.7, baseY + 0.98, cz - 0.15, m.darkMetal);
      this.box(`mkt-chk-mon-${idx}`, 0.08, 0.34, 0.44, 58.7, baseY + 1.28, cz - 0.15, m.black);
      // Lane number pole
      this.cyl(`mkt-chk-pole-${idx}`, 1.8, 0.05, 0.05, 58.5, baseY + 1.8, cz + 0.35, m.chrome, 6);
      this.box(`mkt-chk-num-${idx}`, 0.38, 0.38, 0.1, 58.5, baseY + 2.7, cz + 0.35, m.yellow);
      // Cashier stool
      this.cyl(`mkt-chk-stool-${idx}`, 0.6, 0.32, 0.32, 59.3, baseY + 0.3, cz + 0.95, m.darkMetal, 8);
    });

    // Metal Shopping Carts (Carrinhos) near entrance!
    for (let i = 0; i < 3; i++) {
      const cz = 12.2 + i * 1.15;
      this.box(`mkt-cart-basket-${i}`, 0.95, 0.48, 0.62, 58.3, baseY + 0.68, cz, m.chrome);
      this.box(`mkt-cart-in-${i}`, 0.85, 0.44, 0.52, 58.3, baseY + 0.72, cz, m.glass);
      this.box(`mkt-cart-bar-${i}`, 0.06, 0.06, 0.66, 57.82, baseY + 0.96, cz, m.red);
      for (const wx of [57.95, 58.65]) {
        for (const wz of [cz - 0.24, cz + 0.24]) {
          this.cyl(`mkt-cart-w-${i}-${wx}-${wz}`, 0.16, 0.14, 0.14, wx, baseY + 0.14, wz, m.black, 6);
        }
      }
    }
  }

  // =========================================================================
  // 2. PIZZARIA & LANCHONETE FORNO A LENHA (x: 55..76, z: 23..40)
  // =========================================================================
  private buildPizzeria(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    this.floorOverlay('piz-floor', 56, 76, 24, 40, baseY, this.makeTileFloorMat('piz', '#fef2f2', '#d6d3d1', '#78350f', 8, 5, 4));
    this.addSign('pizzaria', 54.85, baseY + 4.9, 32.0, 14.5, 2.0, Math.PI / 2, '#991b1b', '#facc15', 'PIZZARIA FORNO A LENHA', 'PIZZAS • MASSAS • ESFIHAS • DELIVERY');

    // Real Domed Brick Wood-Fired Pizza Oven (Forno a Lenha!)
    this.box('piz-oven-base', 3.4, 1.0, 3.6, 72.5, baseY + 0.5, 32.0, m.brick);
    // Firewood stacked in hollow base alcove
    for (let i = 0; i < 4; i++) {
      this.cyl(`piz-log-${i}`, 1.2, 0.22, 0.22, 71.2, baseY + 0.22, 31.2 + i * 0.45, m.darkWood, 6);
    }
    const dome = MeshBuilder.CreateSphere('piz-oven-dome', { diameter: 3.1, segments: 12 }, this.scene);
    dome.scaling.set(1, 0.85, 1);
    dome.position.set(72.5, baseY + 1.5, 32.0);
    dome.material = m.brick;
    dome.isPickable = false;
    dome.parent = this.root;
    // Glowing arched firebox opening!
    this.box('piz-oven-mouth', 0.45, 0.85, 1.3, 71.05, baseY + 1.48, 32.0, m.fire);
    // Chimney flue rising up
    this.cyl('piz-chimney', 3.2, 0.56, 0.62, 72.5, baseY + 3.9, 32.0, m.darkMetal, 10);
    // Long wooden pizza peel leaning beside oven
    this.box('piz-peel', 0.06, 2.1, 0.36, 70.6, baseY + 1.05, 33.9, m.wood);

    // Warm flickering fire PointLight inside oven
    const fireLight = new PointLight('piz-fire-light', new Vector3(70.5, baseY + 1.6, 32.0), this.scene);
    fireLight.diffuse = new Color3(1.0, 0.55, 0.18);
    fireLight.intensity = 1.4;
    fireLight.range = 14;
    this.glowLights.push(fireLight);

    // Granite/marble prep & service counter displaying REAL ROUND PIZZAS & BOXES!
    this.box('piz-counter', 1.35, 1.05, 10.5, 67.5, baseY + 0.53, 32.0, m.brick);
    this.box('piz-counter-top', 1.55, 0.12, 10.8, 67.5, baseY + 1.1, 32.0, m.marble);
    this.box('piz-sneeze', 0.12, 0.55, 7.2, 66.85, baseY + 1.42, 32.0, m.glass);

    // 4 real round 3D pizzas on display counter!
    for (let i = 0; i < 4; i++) {
      this.cyl(`piz-disp-${i}`, 0.05, 0.68, 0.68, 67.5, baseY + 1.2, 29.0 + i * 1.6, m.pizza, 16);
    }
    // Stacks of kraft cardboard pizza boxes ready for delivery!
    for (let b = 0; b < 5; b++) {
      this.box(`piz-box-${b}`, 0.68, 0.11, 0.68, 67.5, baseY + 1.22 + b * 0.12, 35.8, m.kraft);
      this.box(`piz-box2-${b}`, 0.68, 0.11, 0.68, 67.5, baseY + 1.22 + b * 0.12, 36.6, m.kraft);
    }
    // Cash register
    this.box('piz-reg', 0.5, 0.35, 0.5, 67.5, baseY + 1.34, 27.2, m.darkMetal);

    // Illuminated Menu Board above counter
    const menu = this.box('piz-menu', 0.14, 2.0, 4.4, 70.2, baseY + 3.6, 36.8, m.menu);
    menu.rotation.y = Math.PI / 2;

    // Glass-door cold drinks fridge!
    this.box('piz-fridge-body', 1.1, 2.35, 1.9, 69.2, baseY + 1.18, 25.0, m.red);
    this.box('piz-fridge-in', 0.12, 1.85, 1.65, 68.6, baseY + 1.15, 25.0, m.cooler);

    // 6 Indoor dining tables w/ red-white checkered tablecloths, chairs, and fresh pizzas!
    const tXs = [59.2, 63.0];
    const tZs = [27.0, 32.0, 37.0];
    tXs.forEach((tx, xi) => {
      tZs.forEach((tz, zi) => {
        this.cyl(`piz-tleg-${xi}-${zi}`, 0.8, 0.16, 0.24, tx, baseY + 0.4, tz, m.darkWood, 8);
        this.box(`piz-ttop-${xi}-${zi}`, 1.45, 0.1, 1.45, tx, baseY + 0.85, tz, m.cloth);
        // Fresh pizza on wooden board on half the tables!
        if ((xi + zi) % 2 === 0) {
          this.cyl(`piz-tbl-p-${xi}-${zi}`, 0.05, 0.58, 0.58, tx, baseY + 0.93, tz, m.pizza, 14);
        }
        // Ketchup & mustard bottles
        this.cyl(`piz-ket-${xi}-${zi}`, 0.22, 0.08, 0.1, tx - 0.42, baseY + 1.0, tz + 0.35, m.red, 6);
        this.cyl(`piz-mus-${xi}-${zi}`, 0.22, 0.08, 0.1, tx - 0.42, baseY + 1.0, tz + 0.18, m.yellow, 6);
        // Two wooden chairs facing table
        for (const dz of [-0.95, 0.95]) {
          this.box(`piz-ch-s-${xi}-${zi}-${dz}`, 0.48, 0.08, 0.48, tx, baseY + 0.48, tz + dz, m.wood);
          this.box(`piz-ch-b-${xi}-${zi}-${dz}`, 0.48, 0.55, 0.08, tx, baseY + 0.78, tz + dz + (dz < 0 ? -0.2 : 0.2), m.wood);
        }
      });
    });

    // Outdoor patio round tables with big red umbrellas!
    for (const tz of [26.5, 31.5, 36.5]) {
      this.cyl(`piz-patio-leg-${tz}`, 0.82, 0.12, 0.18, 51.8, baseY + 0.41, tz, m.darkMetal, 8);
      this.cyl(`piz-patio-top-${tz}`, 0.08, 1.35, 1.35, 51.8, baseY + 0.85, tz, m.white, 12);
      this.cyl(`piz-patio-pole-${tz}`, 2.5, 0.07, 0.07, 51.8, baseY + 1.3, tz, m.metal, 6);
      const umb = MeshBuilder.CreateCylinder(`piz-umb-${tz}`, { height: 0.45, diameterTop: 0.15, diameterBottom: 2.8, tessellation: 8 }, this.scene);
      umb.position.set(51.8, baseY + 2.65, tz);
      umb.material = m.red;
      umb.isPickable = false;
      umb.parent = this.root;
    }
  }

  // =========================================================================
  // 3. BAR & ESPETINHO DO MIRANTE (x: 56..76, z: -40..-23)
  // =========================================================================
  private buildBarEspetinho(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    this.floorOverlay('bar-floor', 57, 76, -39, -23, baseY, this.makeTileFloorMat('bar', '#3f2e21', '#2f2117', '#1c1917', 6, 4, 4));
    this.addSign('bar', 55.85, baseY + 4.4, -31.5, 15.0, 1.9, Math.PI / 2, '#0f172a', '#facc15', 'BAR & ESPETINHO DO MIRANTE', 'CERVEJA GELADA • SINUCA • CHURRASCO');

    // Long wooden bar counter w/ brass footrail, beer tap tower & 6 tall red stools!
    this.box('bar-counter', 1.25, 1.08, 9.6, 69.5, baseY + 0.54, -31.5, m.darkWood);
    this.box('bar-top', 1.48, 0.1, 9.8, 69.5, baseY + 1.12, -31.5, m.wood);
    this.cyl('bar-footrail', 9.4, 0.06, 0.06, 68.7, baseY + 0.25, -31.5, m.gold, 6).rotation.x = Math.PI / 2;
    // Beer tap tower (Chopeira)
    this.cyl('bar-tap-col', 0.55, 0.18, 0.22, 69.5, baseY + 1.42, -30.5, m.chrome, 10);
    this.box('bar-tap-arm', 0.25, 0.08, 0.4, 69.35, baseY + 1.56, -30.5, m.gold);
    // 6 tall bar stools
    for (let i = 0; i < 6; i++) {
      const sz = -35.2 + i * 1.48;
      this.cyl(`bar-stool-leg-${i}`, 0.78, 0.1, 0.16, 68.1, baseY + 0.39, sz, m.chrome, 8);
      this.cyl(`bar-stool-top-${i}`, 0.14, 0.46, 0.46, 68.1, baseY + 0.82, sz, m.red, 10);
    }

    // Backlit Liquor & Bottle Shelf Wall behind bar!
    this.box('bar-backwall', 0.65, 2.7, 9.8, 74.9, baseY + 1.35, -31.5, m.barBottles);

    // Blue glowing beer freezer (Cervejeira)
    this.box('bar-freezer', 1.1, 2.3, 1.9, 71.8, baseY + 1.15, -38.1, m.blue);
    this.box('bar-freezer-in', 1.65, 1.85, 0.12, 71.8, baseY + 1.12, -37.5, m.cooler);

    // Green felt Pool Table (Sinuca!)
    this.box('bar-pool-base', 3.4, 0.72, 1.9, 62.2, baseY + 0.36, -32.0, m.darkWood);
    this.box('bar-pool-felt', 3.05, 0.12, 1.55, 62.2, baseY + 0.78, -32.0, m.poolGreen);
    // Low-poly billiard rack cluster on pool table
    this.box('bar-balls', 0.38, 0.08, 0.34, 61.68, baseY + 0.87, -32.1, m.yellow);

    // Wall-mounted TV showing live soccer!
    this.box('bar-tv', 2.4, 1.35, 0.12, 63.0, baseY + 2.9, -38.8, m.tvSoccer);

    // Outdoor Espetinho Grill (Churrasqueira) w/ glowing coals & meat skewers!
    this.box('bar-grill-base', 1.5, 1.0, 2.2, 52.0, baseY + 0.5, -33.5, m.brick);
    this.box('bar-grill-coals', 1.2, 0.15, 1.8, 52.0, baseY + 1.05, -33.5, m.fire);
    for (let i = 0; i < 6; i++) {
      this.box(`bar-skewer-${i}`, 0.95, 0.08, 0.08, 52.0, baseY + 1.18, -34.2 + i * 0.28, m.darkWood);
    }
    this.box('bar-grill-hood', 1.65, 0.6, 2.3, 52.0, baseY + 2.45, -33.5, m.chrome);

    // Outdoor yellow plastic bar tables & chairs!
    for (const tz of [-38.0, -35.0, -29.0, -25.5]) {
      this.box(`bar-ptbl-${tz}`, 0.95, 0.08, 0.95, 51.8, baseY + 0.78, tz, m.yellow);
      this.cyl(`bar-ptleg-${tz}`, 0.76, 0.08, 0.1, 51.8, baseY + 0.38, tz, m.yellow, 6);
      this.box(`bar-pch-${tz}`, 0.42, 0.45, 0.42, 50.85, baseY + 0.22, tz, m.yellow);
    }
  }

  // =========================================================================
  // 4. CORREDOR DE LOJAS NA AV. HORIZONTE CENTRAL (x: 20..32, facing +X)
  // =========================================================================
  private buildAvenueShops(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    // 4A. Farmácia Popular (z: -13..-4)
    this.floorOverlay('farm-fl', 21, 32, -12, -5, baseY, this.makeTileFloorMat('farm', '#ffffff', '#f1f5f9', '#cbd5e1', 6, 3, 2));
    this.addSign('farmacia', 32.15, baseY + 3.9, -8.5, 8.2, 1.35, -Math.PI / 2, '#ffffff', '#16a34a', '+ FARMÁCIA POPULAR', 'MEDICAMENTOS • PERFUMARIA', '#dc2626', '#15803d');
    this.box('farm-counter', 1.0, 1.0, 5.2, 28.5, baseY + 0.5, -8.5, m.white);
    this.box('farm-glass', 0.1, 0.5, 4.8, 29.0, baseY + 1.25, -8.5, m.glass);
    this.box('farm-shelves-back', 0.65, 2.3, 6.2, 21.8, baseY + 1.15, -8.5, m.shelfProducts);
    this.box('farm-shelves-side', 4.0, 2.1, 0.65, 25.0, baseY + 1.05, -11.6, m.shelfProducts);

    // 4B. Salão de Beleza (z: -3..5)
    this.floorOverlay('salon-fl', 21, 32, -2, 4, baseY, this.makeTileFloorMat('salon', '#fdf2f8', '#f8fafc', '#f9a8d4', 6, 3, 2));
    this.addSign('salao', 32.15, baseY + 3.9, 1.0, 7.2, 1.3, -Math.PI / 2, '#be185d', '#fbcfe8', 'STUDIO BELEZA', 'CABELO • UNHAS • ESTÉTICA');
    for (let z = -1.2; z <= 3.2; z += 2.2) {
      this.box(`salon-mirror-${z}`, 0.12, 1.4, 1.2, 21.4, baseY + 1.5, z, m.ledWhite);
      this.box(`salon-desk-${z}`, 0.65, 0.82, 1.2, 21.9, baseY + 0.41, z, m.pink);
      this.cyl(`salon-ch-${z}`, 0.55, 0.55, 0.35, 23.3, baseY + 0.28, z, m.pink, 10);
      this.box(`salon-chb-${z}`, 0.14, 0.65, 0.52, 23.6, baseY + 0.78, z, m.pink);
    }

    // 4C. Barbearia & Celular (z: 6..14)
    this.floorOverlay('barb-fl', 21, 32, 7, 13, baseY, this.makeTileFloorMat('barb', '#1e293b', '#334155', '#0f172a', 6, 3, 2));
    this.addSign('barbearia', 32.15, baseY + 3.9, 10.0, 7.2, 1.3, -Math.PI / 2, '#0f172a', '#f59e0b', 'BARBEARIA & CELL', 'CORTE • BARBA • ACESSÓRIOS');
    this.barberPole = this.cyl('barber-pole', 1.15, 0.24, 0.24, 32.6, baseY + 1.9, 13.5, m.barber, 12);
    for (const z of [8.2, 11.4]) {
      this.box(`barb-mir-${z}`, 0.12, 1.4, 1.3, 21.4, baseY + 1.5, z, m.ledWhite);
      this.cyl(`barb-ch-${z}`, 0.6, 0.58, 0.38, 23.2, baseY + 0.3, z, m.black, 10);
      this.box(`barb-chb-${z}`, 0.14, 0.72, 0.56, 23.5, baseY + 0.85, z, m.black);
    }
    this.box('cell-case', 1.0, 1.05, 3.0, 29.0, baseY + 0.53, 12.0, m.glass);

    // 4D. Açaiteria (z: 23..32)
    this.floorOverlay('acai-fl', 21, 32, 24, 31, baseY, this.makeTileFloorMat('acai', '#faf5ff', '#f3e8ff', '#a855f7', 6, 3, 2));
    this.addSign('acaiteria', 32.15, baseY + 3.9, 27.5, 8.2, 1.35, -Math.PI / 2, '#581c87', '#facc15', 'AÇAÍ DO BAIRRO', 'AÇAÍ • MILK-SHAKE • SORVETES');
    this.box('acai-buffet', 1.15, 0.98, 5.4, 24.5, baseY + 0.49, 27.5, m.purple);
    this.box('acai-tub', 0.85, 0.12, 4.8, 24.5, baseY + 1.02, 27.5, m.acai);
    this.box('acai-sneeze', 0.12, 0.55, 5.0, 25.05, baseY + 1.32, 27.5, m.glass);
    this.box('acai-booth', 1.3, 0.82, 1.3, 28.5, baseY + 0.41, 25.5, m.purple);
    this.box('acai-booth2', 1.3, 0.82, 1.3, 28.5, baseY + 0.41, 29.5, m.purple);

    // 4E. Material de Construção (z: 33..41)
    this.floorOverlay('mat-fl', 21, 32, 34, 40, baseY, this.makeTileFloorMat('matc', '#cbd5e1', '#94a3b8', '#64748b', 6, 3, 2));
    this.addSign('construcao', 32.15, baseY + 3.9, 37.0, 7.6, 1.35, -Math.PI / 2, '#c2410c', '#fde047', 'CASA DA CONSTRUÇÃO', 'TINTAS • CIMENTO • HIDRÁULICA');
    this.box('mat-paint-rack', 0.75, 2.2, 5.0, 21.8, baseY + 1.1, 37.0, m.shelfProducts);
    // Stacked cement bags
    for (let i = 0; i < 4; i++) {
      this.box(`mat-cem-${i}`, 1.2, 0.28, 0.85, 26.5, baseY + 0.14 + i * 0.29, 35.0, m.kraft);
    }
    // PVC pipe bundle
    for (let i = 0; i < 4; i++) {
      this.cyl(`mat-pvc-${i}`, 4.5, 0.16, 0.16, 26.5, baseY + 0.16 + (i % 2) * 0.16, 39.2 + Math.floor(i / 2) * 0.22, m.white, 8).rotation.z = Math.PI / 2;
    }

    // 4F. Av. do Sol Poente Corner Shops (x: 20..32, z: -86..-54)
    this.addSign('padaria-sul', 32.15, baseY + 3.9, -81.5, 8.2, 1.3, -Math.PI / 2, '#0369a1', '#fef08a', 'PADARIA & CONFEITARIA', 'PÃO QUENTINHO TODO DIA');
    this.box('pad-counter', 1.1, 1.0, 5.2, 26.0, baseY + 0.5, -81.5, m.wood);
    this.box('pad-glass', 0.1, 0.6, 4.8, 26.5, baseY + 1.3, -81.5, m.glass);

    this.addSign('deposito', 32.15, baseY + 3.9, -71.0, 8.5, 1.3, -Math.PI / 2, '#b45309', '#fde047', 'DEPÓSITO DE BEBIDAS', 'GÁS • ÁGUA • CERVEJA GELADA');
    for (let i = 0; i < 3; i++) {
      this.box(`dep-crate-${i}`, 1.1, 0.9, 1.1, 25.5, baseY + 0.45, -73.0 + i * 1.6, i % 2 === 0 ? m.blue : m.red);
      this.cyl(`dep-gas-${i}`, 0.72, 0.44, 0.44, 29.0, baseY + 0.36, -73.0 + i * 0.7, m.gold, 10);
    }

    this.addSign('roupas', 32.15, baseY + 3.9, -59.5, 8.8, 1.3, -Math.PI / 2, '#991b1b', '#f8fafc', 'MODA & VARIEDADES', 'ROUPAS • CALÇADOS • BOLSAS');
    const shirtMats = [m.red, m.blue, m.yellow, m.pink, m.green];
    for (let i = 0; i < 5; i++) {
      this.box(`roupa-${i}`, 0.35, 1.1, 0.85, 25.5 + i * 0.9, baseY + 1.1, -60.0, shirtMats[i]);
    }

    // 4G. Bodega / Mercadinho (x: -113..-99, z: -86..-73)
    this.addSign('bodega', -98.85, baseY + 3.9, -79.5, 10.0, 1.35, -Math.PI / 2, '#ca8a04', '#ffffff', 'MERCADINHO DA ESQUINA', 'ESTIVA • FRIGORÍFICO • GÁS');
    this.box('bod-shelf', 0.65, 2.2, 8.0, -110.5, baseY + 1.1, -79.5, m.shelfProducts);
    this.box('bod-counter', 1.1, 0.98, 5.0, -104.5, baseY + 0.49, -79.5, m.wood);
  }

  // =========================================================================
  // 5. ESCOLA MUNICIPAL EMEF VALE VERDE (x: -87..-60, z: -41..-6)
  // =========================================================================
  private buildSchoolClassrooms(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    this.addSign('escola', -59.6, baseY + 3.2, -23.0, 8.5, 1.4, -Math.PI / 2, '#1d4ed8', '#facc15', 'EMEF VALE VERDE', 'ESCOLA MUNICIPAL • NOVA SERRA');

    for (const bz of [-39, -18]) {
      const zMid = bz + 4.5;
      // Green chalkboard with chalk math/Portuguese writing on West wall
      this.box(`sch-board-${bz}`, 0.14, 1.85, 4.6, -83.85, baseY + 2.1, zMid, m.board);
      // Teacher desk
      this.box(`sch-tdesk-${bz}`, 1.0, 0.82, 1.8, -81.5, baseY + 0.41, zMid, m.wood);
      // Student desks & chairs rows!
      for (const dx of [-77.5, -74.0, -70.5, -67.0]) {
        for (const dz of [bz + 2.2, bz + 4.5, bz + 6.8]) {
          this.box(`sch-dk-${bz}-${dx}-${dz}`, 0.85, 0.08, 1.15, dx, baseY + 0.72, dz, m.kraft);
          this.box(`sch-dkl-${bz}-${dx}-${dz}`, 0.75, 0.68, 0.95, dx, baseY + 0.34, dz, m.metal);
          this.box(`sch-ch-${bz}-${dx}-${dz}`, 0.42, 0.45, 0.52, dx + 0.75, baseY + 0.23, dz, m.blue);
        }
      }
    }

    // Real diagonal mesh nets inside school courtyard sports court goals!
    this.box('sch-net-w', 0.08, 1.9, 2.6, -83.3, baseY + 0.95, -24.0, m.net);
    this.box('sch-net-e', 0.08, 1.9, 2.6, -66.7, baseY + 0.95, -24.0, m.net);
  }

  // =========================================================================
  // 6. CAPELA DO HORIZONTE (x: -44..-14, z: 54..84)
  // =========================================================================
  private buildChurch(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    this.floorOverlay('ch-floor', -39, -18, 60, 79, baseY, this.makeTileFloorMat('church', '#fefce8', '#f5f5f4', '#d6d3d1', 6, 4, 4));
    this.addSign('igreja', -28.5, baseY + 5.65, 56.92, 6.8, 1.05, 0, '#1e3a8a', '#facc15', 'CAPELA DO HORIZONTE', 'VILA HORIZONTE • NOVA SERRA');

    // Ornate Stained-Glass Rose Window (Rosácea) centered above the portico!
    const roseX = -28.5;
    const roseY = baseY + 6.9;
    const roseZ = 59.26;
    const roseOuter = MeshBuilder.CreateCylinder('ch-rose-ring', { height: 0.22, diameter: 2.5, tessellation: 20 }, this.scene);
    roseOuter.rotation.x = Math.PI / 2;
    roseOuter.position.set(roseX, roseY, roseZ);
    roseOuter.material = m.gold;
    roseOuter.isPickable = false;
    roseOuter.parent = this.root;
    const roseBack = MeshBuilder.CreateCylinder('ch-rose-glass', { height: 0.24, diameter: 2.15, tessellation: 20 }, this.scene);
    roseBack.rotation.x = Math.PI / 2;
    roseBack.position.set(roseX, roseY, roseZ - 0.02);
    roseBack.material = m.stainedBlue;
    roseBack.isPickable = false;
    roseBack.parent = this.root;
    const petalMats = [m.stainedGold, m.stainedRed, m.stainedPurple, m.stainedGold, m.stainedRed, m.stainedPurple, m.stainedGold, m.stainedRed];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const petal = MeshBuilder.CreateCylinder(`ch-rose-p-${i}`, { height: 0.28, diameter: 0.56, tessellation: 10 }, this.scene);
      petal.rotation.x = Math.PI / 2;
      petal.position.set(roseX + Math.cos(ang) * 0.66, roseY + Math.sin(ang) * 0.66, roseZ - 0.03);
      petal.material = petalMats[i];
      petal.isPickable = false;
      petal.parent = this.root;
      const spoke = this.box(`ch-rose-sp-${i}`, 0.07, 2.08, 0.3, roseX, roseY, roseZ - 0.04, m.gold);
      spoke.rotation.z = ang;
    }
    const roseCenter = MeshBuilder.CreateCylinder('ch-rose-c', { height: 0.32, diameter: 0.62, tessellation: 12 }, this.scene);
    roseCenter.rotation.x = Math.PI / 2;
    roseCenter.position.set(roseX, roseY, roseZ - 0.05);
    roseCenter.material = m.ledWarm;
    roseCenter.isPickable = false;
    roseCenter.parent = this.root;

    // Hanging bronze bells inside both open twin belfry towers!
    for (const [idx, tx] of ([-37.5, -20.5]).entries()) {
      const bellY = baseY + 13.0;
      const bellZ = 60.5;
      this.box(`ch-bell-beam-${idx}`, 2.6, 0.22, 0.26, tx, bellY + 0.88, bellZ, m.darkWood);
      this.cyl(`ch-bell-top-${idx}`, 0.48, 0.36, 0.68, tx, bellY + 0.45, bellZ, m.bronze, 12);
      this.cyl(`ch-bell-skirt-${idx}`, 0.62, 0.68, 1.15, tx, bellY - 0.05, bellZ, m.bronze, 14);
      const clapper = MeshBuilder.CreateSphere(`ch-bell-clap-${idx}`, { diameter: 0.26, segments: 8 }, this.scene);
      clapper.position.set(tx, bellY - 0.42, bellZ);
      clapper.material = m.gold;
      clapper.isPickable = false;
      clapper.parent = this.root;
    }

    // Glowing stained-glass arched inserts inside all 8 side nave windows
    const naveZs = [62.5, 66.5, 71.5, 76.5];
    const sideStained = [m.stainedBlue, m.stainedGold, m.stainedRed, m.stainedPurple];
    naveZs.forEach((wz, wi) => {
      for (const wx of [-39.5, -17.5]) {
        this.box(`ch-st-w-${wx}-${wz}`, 0.14, 2.75, 0.84, wx, baseY + 3.45, wz, sideStained[wi % sideStained.length]);
        this.box(`ch-st-f-${wx}-${wz}`, 0.22, 0.1, 0.96, wx, baseY + 4.88, wz, m.gold);
        this.box(`ch-st-b-${wx}-${wz}`, 0.22, 0.1, 0.96, wx, baseY + 2.02, wz, m.gold);
      }
    });

    // Lightweight churchyard flower beds
    for (const bx of [-35.5, -33.5, -23.5, -21.5]) {
      this.box(`ch-bed-${bx}`, 1.65, 0.22, 1.15, bx, baseY + 0.11, 55.6, m.stoneTrim);
      this.box(`ch-bed-s-${bx}`, 1.45, 0.24, 0.95, bx, baseY + 0.12, 55.6, m.soil);
      this.box(`ch-hedges-${bx}`, 1.25, 0.26, 0.72, bx, baseY + 0.34, 55.6, m.foliage);
    }
    for (const lx of [-31.8, -25.2]) {
      this.cyl(`ch-lp-${lx}`, 2.6, 0.1, 0.16, lx, baseY + 1.3, 55.4, m.white, 8);
      const globe = MeshBuilder.CreateSphere(`ch-lg-${lx}`, { diameter: 0.44, segments: 8 }, this.scene);
      globe.position.set(lx, baseY + 2.75, 55.4);
      globe.material = m.ledWarm;
      globe.isPickable = false;
      globe.parent = this.root;
    }
    for (const bnx of [-34.5, -22.5]) {
      this.box(`ch-bench-s-${bnx}`, 2.0, 0.1, 0.5, bnx, baseY + 0.46, 57.5, m.white);
      this.box(`ch-bench-b-${bnx}`, 2.0, 0.44, 0.08, bnx, baseY + 0.72, 57.72, m.white);
      this.box(`ch-bench-l1-${bnx}`, 0.12, 0.44, 0.46, bnx - 0.85, baseY + 0.22, 57.5, m.darkMetal);
      this.box(`ch-bench-l2-${bnx}`, 0.12, 0.44, 0.46, bnx + 0.85, baseY + 0.22, 57.5, m.darkMetal);
    }

    // Raised wooden altar stage + pulpit + glowing wall cross
    this.box('ch-stage', 14.0, 0.45, 4.2, -28.5, baseY + 0.23, 76.2, m.darkWood);
    this.box('ch-pulpit', 1.1, 1.25, 0.85, -28.5, baseY + 1.08, 74.8, m.wood);
    this.box('ch-cross-v', 0.28, 3.2, 0.16, -28.5, baseY + 3.4, 78.6, m.ledWarm);
    this.box('ch-cross-h', 1.9, 0.28, 0.16, -28.5, baseY + 4.0, 78.6, m.ledWarm);

    // 10 Wooden pews in two clean columns
    for (let z = 63.0; z <= 73.0; z += 2.4) {
      for (const px of [-33.5, -23.5]) {
        this.box(`ch-pew-s-${px}-${z}`, 5.2, 0.48, 0.56, px, baseY + 0.24, z, m.wood);
        this.box(`ch-pew-b-${px}-${z}`, 5.2, 0.62, 0.12, px, baseY + 0.72, z - 0.26, m.darkWood);
      }
    }
  }

  // =========================================================================
  // 7. CRECHE PEQUENO SOL (x: -41..-17, z: -83..-68)
  // =========================================================================
  private buildDaycare(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    this.floorOverlay('creche-eva', -40, -17, -82, -68, baseY, this.makeTileFloorMat('eva', '#fde047', '#60a5fa', '#22c55e', 4, 4, 3));
    this.addSign('creche', -29.0, baseY + 3.6, -67.85, 9.2, 1.35, Math.PI, '#2563eb', '#facc15', 'CRECHE PEQUENO SOL', 'EDUCAÇÃO INFANTIL • NOVA SERRA');

    // Low kid-sized rainbow tables & chairs
    const tColors = [m.red, m.yellow, m.green, m.blue];
    let idx = 0;
    for (const tx of [-35.0, -23.0]) {
      for (const tz of [-78.0, -73.0]) {
        this.box(`cr-tbl-${idx}`, 2.1, 0.52, 1.4, tx, baseY + 0.26, tz, tColors[idx % 4]);
        for (const ox of [-0.6, 0.6]) {
          this.box(`cr-ch-${idx}-${ox}`, 0.36, 0.3, 0.36, tx + ox, baseY + 0.15, tz + 1.0, tColors[(idx + 1) % 4]);
        }
        idx++;
      }
    }
    this.box('cr-toys', 4.5, 1.4, 0.7, -29.0, baseY + 0.7, -81.8, m.white);
  }

  // =========================================================================
  // 8. OFICINA MECÂNICA & LAVA-JATO (x: 4..28, z: 62..82)
  // =========================================================================
  private buildMechanicShop(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    this.floorOverlay('ofic-fl', 5, 28, 63, 82, baseY, this.makeTileFloorMat('ofic', '#64748b', '#475569', '#334155', 6, 4, 4));
    this.addSign('oficina', 16.5, baseY + 4.9, 61.85, 12.0, 1.6, 0, '#991b1b', '#facc15', 'OFICINA & LAVA-JATO 24H', 'MECÂNICA • ALINHAMENTO • POLIMENTO');

    // Red 2-post hydraulic car lift!
    for (const lx of [9.0, 13.0]) {
      this.box(`ofic-lift-${lx}`, 0.38, 3.6, 0.44, lx, baseY + 1.8, 70.0, m.red);
    }
    this.box('ofic-lift-bar', 4.3, 0.22, 0.35, 11.0, baseY + 3.6, 70.0, m.red);

    // Red rolling tool cabinet & workbench + blue oil drums!
    this.box('ofic-toolbox', 1.6, 1.25, 0.75, 25.0, baseY + 0.63, 66.5, m.red);
    this.box('ofic-bench', 4.6, 0.92, 1.1, 16.5, baseY + 0.46, 80.5, m.darkMetal);
    for (let i = 0; i < 3; i++) {
      this.cyl(`ofic-drum-${i}`, 1.08, 0.62, 0.62, 6.2 + i * 0.78, baseY + 0.54, 79.8, m.blue, 10);
    }
    // Tire rack filled with round rubber tires!
    for (let i = 0; i < 5; i++) {
      this.cyl(`ofic-tire-${i}`, 0.28, 0.78, 0.78, 25.8, baseY + 0.42, 74.0 + i * 0.85, m.black, 12).rotation.x = Math.PI / 2;
    }
  }

  // =========================================================================
  // 9. PRAÇA (FEIRINHA CHEIA DE FRUTAS!) & CAMPO DE PELADA (REDES REAIS!)
  // =========================================================================
  private buildPlazaStallsAndField(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    this.addSign('praca', 16.0, baseY + 2.4, -40.5, 6.8, 1.1, 0, '#15803d', '#fde047', 'PRAÇA DO HORIZONTE', 'FEIRINHA & LAZER');

    // Lightweight plaza market stall goods
    const stallGoods = [m.red, m.green, m.orange, m.yellow, m.white, m.pink];
    for (let i = 0; i < 6; i++) {
      const sx = 2.0 + i * 5.0;
      this.box(`stall-goods-${i}`, 2.9, 0.22, 0.65, sx + 2.0, baseY + 1.12, -16.5, stallGoods[i]);
    }

    // Real diagonal mesh nets on Campo de Pelada soccer goals!
    this.box('fld-net-s', 5.8, 2.7, 0.08, 102.0, baseY + 1.35, -39.9, m.net);
    this.box('fld-net-n', 5.8, 2.7, 0.08, 102.0, baseY + 1.35, -2.1, m.net);
    // Corner flags
    for (const [fx, fz] of [[90, -40], [113, -40], [90, -3], [113, -3]] as Array<[number, number]>) {
      this.cyl(`fld-flag-p-${fx}-${fz}`, 1.3, 0.05, 0.05, fx, baseY + 0.65, fz, m.white, 6);
      this.box(`fld-flag-${fx}-${fz}`, 0.45, 0.28, 0.04, fx + 0.22, baseY + 1.15, fz, m.yellow);
    }
  }

  // =========================================================================
  // 10. CONDOMÍNIOS FECHADOS (Letreiros, Cancelas, Piscina, Chafariz, Jardins)
  // =========================================================================
  private buildGatedCondos(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    // Helper for small decorative potted palm tree
    const addPalmPlanter = (name: string, x: number, z: number) => {
      this.cyl(`${name}-pot`, 0.58, 0.52, 0.36, x, baseY + 0.29, z, m.terracotta, 10);
      this.cyl(`${name}-soil`, 0.08, 0.46, 0.46, x, baseY + 0.58, z, m.soil, 10);
      this.cyl(`${name}-trunk`, 1.45, 0.11, 0.16, x, baseY + 1.25, z, m.wood, 6);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const frond = this.box(`${name}-fr-${i}`, 0.18, 0.06, 0.95, x + Math.sin(ang) * 0.42, baseY + 2.02, z + Math.cos(ang) * 0.42, m.foliage, ang);
        frond.rotation.x = 0.28;
      }
    };

    // Helper for gatehouse red-white striped boom barrier (cancela)
    const addBoomBarrier = (name: string, x: number, zPivot: number, zEnd: number) => {
      this.box(`${name}-base`, 0.4, 1.15, 0.4, x, baseY + 0.58, zPivot, m.darkMetal);
      const len = zEnd - zPivot;
      const segs = 6;
      const segLen = len / segs;
      for (let i = 0; i < segs; i++) {
        this.box(
          `${name}-arm-${i}`,
          0.12,
          0.12,
          segLen + 0.01,
          x,
          baseY + 1.05,
          zPivot + (i + 0.5) * segLen,
          i % 2 === 0 ? m.red : m.white
        );
      }
    };

    // Helper for warm garden bollard lamp
    const addBollard = (name: string, x: number, z: number) => {
      this.cyl(`${name}-p`, 0.72, 0.12, 0.14, x, baseY + 0.36, z, m.darkMetal, 8);
      this.cyl(`${name}-g`, 0.18, 0.14, 0.14, x, baseY + 0.78, z, m.ledWarm, 8);
      this.cyl(`${name}-c`, 0.06, 0.18, 0.18, x, baseY + 0.9, z, m.darkMetal, 8);
    };

    // --- CONDOMÍNIO 1: RESIDENCIAL JARDIM DAS PALMEIRAS (x: 49..77, z: 54..86) ---
    this.addSign(
      'condo-palmeiras',
      48.82,
      baseY + 2.95,
      70.0,
      7.4,
      1.2,
      Math.PI / 2,
      '#0f766e',
      '#fef3c7',
      'JARDIM DAS PALMEIRAS',
      'CONDOMÍNIO FECHADO • PORTARIA 24H'
    );
    addBoomBarrier('c1-bar', 49.55, 67.8, 72.6);
    addPalmPlanter('c1-p1', 49.3, 65.4);
    addPalmPlanter('c1-p2', 49.3, 74.6);

    // Central courtyard swimming pool + teak deck + loungers + umbrellas!
    const poolX = 65.5;
    const poolZ = 70.5;
    this.box('c1-pool-coping', 8.6, 0.22, 3.8, poolX, baseY + 0.11, poolZ, m.stoneTrim);
    this.box('c1-pool-water', 7.9, 0.18, 3.1, poolX, baseY + 0.16, poolZ, m.water);
    // Teak deck & 2 loungers with turquoise umbrellas at East end
    this.box('c1-deck', 3.4, 0.14, 4.0, 71.5, baseY + 0.07, poolZ, m.deckWood);
    for (const lz of [69.3, 71.7]) {
      this.box(`c1-lounger-${lz}`, 1.55, 0.18, 0.68, 71.5, baseY + 0.28, lz, m.white);
      this.box(`c1-lounger-b-${lz}`, 0.45, 0.36, 0.68, 72.1, baseY + 0.48, lz, m.teal);
      this.cyl(`c1-umb-p-${lz}`, 2.1, 0.06, 0.06, 72.5, baseY + 1.05, lz, m.chrome, 6);
      this.cyl(`c1-umb-${lz}`, 0.36, 0.12, 1.9, 72.5, baseY + 2.18, lz, m.teal, 8);
    }
    addPalmPlanter('c1-p3', 60.4, 68.7);
    addPalmPlanter('c1-p4', 60.4, 72.3);
    for (const bx of [54.0, 58.0, 62.0, 69.5]) {
      addBollard(`c1-b-${bx}`, bx, 68.2);
      addBollard(`c1-b2-${bx}`, bx, 72.8);
    }

    // --- CONDOMÍNIO 2: CONDOMÍNIO VILLA SOL (x: 89..116, z: 54..86) ---
    this.addSign(
      'condo-villasol',
      88.82,
      baseY + 2.95,
      70.0,
      7.4,
      1.2,
      Math.PI / 2,
      '#9a3412',
      '#fde047',
      'CONDOMÍNIO VILLA SOL',
      'RESIDENCIAL • LAZER & SEGURANÇA'
    );
    addBoomBarrier('c2-bar', 89.55, 67.8, 72.6);
    addPalmPlanter('c2-p1', 89.3, 65.4);
    addPalmPlanter('c2-p2', 89.3, 74.6);

    // Central tiered stone water fountain + benches + flowerbeds!
    const fx = 103.5;
    const fz = 70.5;
    this.cyl('c2-fnt-rim', 0.48, 3.6, 3.8, fx, baseY + 0.24, fz, m.stoneTrim, 16);
    this.cyl('c2-fnt-water', 0.4, 3.15, 3.15, fx, baseY + 0.29, fz, m.water, 16);
    this.cyl('c2-fnt-ped', 1.15, 0.56, 0.72, fx, baseY + 0.78, fz, m.stoneTrim, 12);
    this.cyl('c2-fnt-bowl', 0.24, 1.55, 0.8, fx, baseY + 1.38, fz, m.stoneTrim, 14);
    this.cyl('c2-fnt-w2', 0.14, 1.32, 1.32, fx, baseY + 1.48, fz, m.water, 12);
    this.cyl('c2-fnt-jet', 0.65, 0.12, 0.24, fx, baseY + 1.78, fz, m.water, 8);
    // Flanking garden benches & warm bollards
    for (const bx of [99.6, 107.4]) {
      this.box(`c2-bn-s-${bx}`, 0.52, 0.1, 1.9, bx, baseY + 0.46, fz, m.wood);
      this.box(`c2-bn-b-${bx}`, 0.08, 0.42, 1.9, bx + (bx < fx ? -0.22 : 0.22), baseY + 0.7, fz, m.wood);
      this.box(`c2-bn-l1-${bx}`, 0.48, 0.44, 0.12, bx, baseY + 0.22, fz - 0.82, m.darkMetal);
      this.box(`c2-bn-l2-${bx}`, 0.48, 0.44, 0.12, bx, baseY + 0.22, fz + 0.82, m.darkMetal);
    }
    addPalmPlanter('c2-p3', 97.6, 68.5);
    addPalmPlanter('c2-p4', 109.4, 68.5);
    addPalmPlanter('c2-p5', 97.6, 72.5);
    addPalmPlanter('c2-p6', 109.4, 72.5);
    for (const bx of [94.0, 98.5, 108.5, 112.0]) {
      addBollard(`c2-b-${bx}`, bx, 68.1);
      addBollard(`c2-b2-${bx}`, bx, 72.9);
    }
  }

  // =========================================================================
  // 11. DECORAÇÃO EXTERNA DAS CASAS (Floreiras, Lanternas, Correio, AC, Jardins)
  // Meshes agrupados por material via Mesh.MergeMeshes para máximo FPS!
  // =========================================================================
  private buildHouseExteriorDecor(m: ReturnType<CityInteriors3D['createSharedMaterials']>, baseY: number) {
    const anchors = getTownHouseDecorAnchors();
    if (!anchors.length) return;

    const buckets = new Map<StandardMaterial, Mesh[]>();
    const addToBucket = (mat: StandardMaterial, mesh: Mesh) => {
      let arr = buckets.get(mat);
      if (!arr) {
        arr = [];
        buckets.set(mat, arr);
      }
      arr.push(mesh);
    };
    const qBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial, rotY = 0) => {
      const mesh = MeshBuilder.CreateBox('hd', { width: w, height: h, depth: d }, this.scene);
      mesh.position.set(x, y, z);
      if (rotY !== 0) mesh.rotation.y = rotY;
      addToBucket(mat, mesh);
    };

    const flowerMats = [m.flowerRed, m.flowerPink, m.flowerYellow, m.flowerViolet, m.flowerWhite];
    const mailMats = [m.red, m.blue, m.yellow, m.teal, m.darkMetal];

    anchors.forEach((h, hi) => {
      // Strictly protect the user's house footprint
      if (h.bx0 >= -44 && h.bx1 <= -12 && h.bz0 >= 3 && h.bz1 <= 18) return;

      const isZLine = h.facing === 'E' || h.facing === 'W';
      const nx = h.facing === 'E' ? 1 : h.facing === 'W' ? -1 : 0;
      const nz = h.facing === 'N' ? 1 : h.facing === 'S' ? -1 : 0;
      const tx = isZLine ? 0 : 1; // tangent along facade
      const tz = isZLine ? 1 : 0;

      // 1. Window flower boxes (floreiras com flores coloridas!) under front windows
      h.windowSpots.forEach(([wx, wy, wz], wi) => {
        // FULL window outer face sits 0.5m from voxel center (wx+0.5, wz+0.5)
        const cx = wx + 0.5 + nx * 0.62;
        const cz = wz + 0.5 + nz * 0.62;
        const cy = wy + 0.08;
        const bw = isZLine ? 0.24 : 0.86;
        const bd = isZLine ? 0.86 : 0.24;
        qBox(bw, 0.2, bd, cx, cy, cz, m.terracotta);
        qBox(bw * 0.84, 0.06, bd * 0.84, cx, cy + 0.1, cz, m.soil);
        // 3 bright 3D blossoms per flower box
        const fMatA = flowerMats[(hi + wi) % flowerMats.length];
        const fMatB = flowerMats[(hi + wi + 2) % flowerMats.length];
        for (let b = -1; b <= 1; b++) {
          const bx = cx + tx * b * 0.24;
          const bz = cz + tz * b * 0.24;
          qBox(0.14, 0.14, 0.14, bx, cy + 0.2, bz, b === 0 ? fMatB : fMatA);
        }
      });

      // 2. Warm glowing wall/porch lantern right beside the front door (mounted on WALL_CENTER outer face +0.13)
      const lx = h.doorX + 0.5 + nx * 0.22 + tx * 0.66;
      const lz = h.doorZ + 0.5 + nz * 0.22 + tz * 0.66;
      qBox(0.1, 0.08, 0.1, lx - nx * 0.04, baseY + 2.25, lz - nz * 0.04, m.darkMetal);
      qBox(0.16, 0.22, 0.16, lx, baseY + 2.1, lz, m.ledWarm);
      qBox(0.2, 0.05, 0.2, lx, baseY + 2.22, lz, m.darkMetal);

      // 3. Colorful mailbox beside the front gate (when house has a front fence/setback)
      if (h.setback > 0) {
        const mx = h.gateX + 0.5 + nx * 0.24 - tx * 0.82;
        const mz = h.gateZ + 0.5 + nz * 0.24 - tz * 0.82;
        qBox(0.08, 0.95, 0.08, mx, baseY + 0.48, mz, m.darkMetal);
        qBox(isZLine ? 0.34 : 0.22, 0.2, isZLine ? 0.22 : 0.34, mx + nx * 0.04, baseY + 0.98, mz + nz * 0.04, mailMats[hi % mailMats.length]);
      }

      // 4. Exterior split AC condenser unit on modern / platibanda / shed houses
      if (h.roofStyle === 2 || h.roofStyle === 3 || h.roofStyle === 5) {
        const acPosX = isZLine
          ? (h.facing === 'E' ? h.bx1 : h.bx0) + 0.5 + nx * 0.28
          : h.bx0 + 1.5;
        const acPosZ = isZLine
          ? h.bz0 + 1.5
          : (h.facing === 'N' ? h.bz1 : h.bz0) + 0.5 + nz * 0.28;
        const acY = baseY + (h.floors >= 2 ? 4.35 : 2.95);
        const aw = isZLine ? 0.3 : 0.72;
        const ad = isZLine ? 0.72 : 0.3;
        qBox(aw, 0.48, ad, acPosX, acY, acPosZ, m.acUnit);
        qBox(isZLine ? 0.05 : 0.34, 0.32, isZLine ? 0.34 : 0.05, acPosX + nx * 0.16, acY, acPosZ + nz * 0.16, m.darkMetal);
      }

      // 5. Front yard garden flower clusters & potted plants on houses with gardens
      if (h.hasGarden && h.setback >= 2) {
        for (const side of [-1, 1]) {
          // Potted plant flanking the front door
          const px = h.doorX + 0.5 + nx * 0.46 + tx * side * 0.78;
          const pz = h.doorZ + 0.5 + nz * 0.46 + tz * side * 0.78;
          qBox(0.32, 0.34, 0.32, px, baseY + 0.17, pz, m.terracotta);
          qBox(0.38, 0.36, 0.38, px, baseY + 0.48, pz, m.foliage);
          qBox(0.18, 0.14, 0.18, px, baseY + 0.7, pz, flowerMats[(hi + (side > 0 ? 1 : 3)) % flowerMats.length]);

          // Low flowerbed patch partway into the front yard
          const gy = baseY + 0.09;
          const gx = h.doorX + 0.5 + nx * 1.15 + tx * side * 1.65;
          const gz = h.doorZ + 0.5 + nz * 1.15 + tz * side * 1.65;
          const insideLot = gx > h.x0 + 0.3 && gx < h.x1 + 0.7 && gz > h.z0 + 0.3 && gz < h.z1 + 0.7;
          const outsideHouse = gx < h.bx0 || gx > h.bx1 + 1 || gz < h.bz0 || gz > h.bz1 + 1;
          if (insideLot && outsideHouse) {
            qBox(0.68, 0.14, 0.68, gx, gy, gz, m.foliage);
            qBox(0.18, 0.16, 0.18, gx - 0.16, gy + 0.14, gz - 0.14, flowerMats[(hi + 0) % flowerMats.length]);
            qBox(0.18, 0.16, 0.18, gx + 0.16, gy + 0.14, gz + 0.14, flowerMats[(hi + 2) % flowerMats.length]);
          }
        }
      }
    });

    // Merge each material bucket into a single lightweight static draw call!
    let batchIdx = 0;
    buckets.forEach((meshes, mat) => {
      if (meshes.length === 0) return;
      const merged = Mesh.MergeMeshes(meshes, true, true, undefined, false, false);
      if (merged) {
        merged.name = `house-decor-batch-${batchIdx++}`;
        merged.material = mat;
        merged.isPickable = false;
        merged.freezeWorldMatrix();
        merged.parent = this.root;
      }
    });
  }

  private buildPoliceStation(
    m: ReturnType<CityInteriors3D['createSharedMaterials']>,
    baseY: number
  ): void {
    // 0. Spotless porcelain tile floor inside expanded Delegacia + textured concrete floor across 3 holding cells!
    const floorTop = baseY + 0.084;
    this.floorOverlay(
      'dp-floor',
      6.15,
      17.85,
      -12.85,
      11.85,
      floorTop,
      this.makeTileFloorMat('dp', '#f8fafc', '#e2e8f0', '#cbd5e1', 10, 6, 12)
    );
    this.floorOverlay(
      'dp-cell-floor',
      13.15,
      17.85,
      -12.85,
      11.85,
      floorTop + 0.012,
      this.makeTileFloorMat('dp-cell', '#64748b', '#475569', '#334155', 4, 3, 10)
    );
    // Subtle dark rubber entrance welcome mat flush at doorway
    this.box('dp-mat', 1.4, 0.025, 3.6, 6.95, floorTop + 0.04, -2.5, m.darkMetal);

    // 1. Main West rooftop sign facing Rua das Acácias (right across from player's house!)
    const mainSignMat = this.makeSignMat(
      'dp-main-sign',
      '#b91c1c',
      '#111827',
      'POLÍCIA MILITAR',
      'DELEGACIA • 7º BPM • NOVA SERRA • 190',
      '#ffffff',
      '#fef08a',
      0.34
    );
    this.box('dp-sign-frame', 0.25, 1.85, 10.6, 5.78, baseY + 6.35, -1.5, m.black);
    const signW = MeshBuilder.CreatePlane('dp-sign-w', { width: 10.3, height: 1.65 }, this.scene);
    signW.position.set(5.63, baseY + 6.35, -1.5);
    signW.rotation.y = Math.PI / 2;
    signW.material = mainSignMat;
    signW.isPickable = false;
    signW.parent = this.root;

    // 2. Side South sign facing Travessa da Brisa
    const sideSignMat = this.makeSignMat(
      'dp-side-sign',
      '#111827',
      '#dc2626',
      'DELEGACIA • 190',
      '7º BPM • 3 CELAS • NOVA SERRA',
      '#ffffff',
      '#f87171',
      0.3
    );
    const signS = MeshBuilder.CreatePlane('dp-sign-s', { width: 6.4, height: 1.25 }, this.scene);
    signS.position.set(12.0, baseY + 6.2, 13.14);
    signS.rotation.y = Math.PI;
    signS.material = sideSignMat;
    signS.isPickable = false;
    signS.parent = this.root;

    // 3. Checkered black/white PM stripe accent panel over the wide entrance
    const checkTex = this.makeTex('dp-check-stripe', 256, 32, (ctx, w, h) => {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = (x / 16) % 2 === 0 ? '#111827' : '#f8fafc';
        ctx.fillRect(x, 0, 16, 6);
        ctx.fillRect(x, h - 6, 16, 6);
      }
    });
    const checkMat = new StandardMaterial('dp-check-mat', this.scene);
    checkMat.diffuseTexture = checkTex;
    checkMat.emissiveColor = new Color3(0.14, 0.14, 0.14);
    const strip = MeshBuilder.CreatePlane('dp-door-strip', { width: 6.2, height: 0.45 }, this.scene);
    strip.position.set(5.96, baseY + 3.45, -2.5);
    strip.rotation.y = Math.PI / 2;
    strip.material = checkMat;
    strip.isPickable = false;
    strip.parent = this.root;

    // 4. Parking bay lines painted on the front asphalt patio (for parked PM pickup!)
    const yellowMat = new StandardMaterial('dp-bay-yellow', this.scene);
    yellowMat.diffuseColor = Color3.FromHexString('#facc15');
    yellowMat.emissiveColor = new Color3(0.12, 0.1, 0.02);
    for (const lz of [6.6, 10.6]) {
      this.box(`dp-bay-${lz}`, 5.2, 0.025, 0.14, 2.5, baseY + 0.085, lz, yellowMat);
    }
    this.box('dp-bay-end', 0.14, 0.025, 4.14, 5.1, baseY + 0.085, 8.6, yellowMat);

    // 5. Walk-in Reception & Booking Desk (Balcão de Ocorrências)
    this.box('dp-desk-base', 1.1, 1.05, 5.4, 10.2, floorTop + 0.555, -2.2, m.darkMetal);
    this.box('dp-desk-top', 1.32, 0.12, 5.6, 10.2, floorTop + 1.11, -2.2, m.white);
    this.box('dp-desk-stripe', 0.08, 0.22, 5.42, 9.64, floorTop + 0.75, -2.2, mainSignMat);

    // Dual police computer monitors on reception desk
    const screenMat = new StandardMaterial('dp-pc-scr', this.scene);
    screenMat.diffuseColor = Color3.FromHexString('#0ea5e9');
    screenMat.emissiveColor = new Color3(0.12, 0.45, 0.75);
    for (const sz of [-3.5, -0.9]) {
      this.box(`dp-mon-st-${sz}`, 0.18, 0.22, 0.18, 10.25, floorTop + 1.27, sz, m.black);
      this.box(`dp-mon-sc-${sz}`, 0.08, 0.48, 0.72, 10.22, floorTop + 1.51, sz, m.black);
      this.box(`dp-mon-gl-${sz}`, 0.03, 0.38, 0.62, 10.26, floorTop + 1.51, sz, screenMat);
      this.box(`dp-kb-${sz}`, 0.24, 0.04, 0.44, 10.55, floorTop + 1.19, sz, m.darkMetal);
    }

    // Interrogation / Evidence table in South wing
    this.box('dp-int-top', 1.4, 0.12, 2.4, 10.2, floorTop + 0.78, 7.6, m.darkWood);
    this.box('dp-int-leg1', 0.14, 0.74, 0.14, 9.7, floorTop + 0.38, 6.7, m.darkMetal);
    this.box('dp-int-leg2', 0.14, 0.74, 0.14, 10.7, floorTop + 0.38, 6.7, m.darkMetal);
    this.box('dp-int-leg3', 0.14, 0.74, 0.14, 9.7, floorTop + 0.38, 8.5, m.darkMetal);
    this.box('dp-int-leg4', 0.14, 0.74, 0.14, 10.7, floorTop + 0.38, 8.5, m.darkMetal);
    // Evidence lockers on North-West interior wall
    this.box('dp-locker', 0.65, 2.1, 3.2, 7.15, floorTop + 1.06, -9.2, m.darkMetal);
    // Armory / Seized items display rack
    this.box('dp-armory-cab', 0.7, 1.9, 2.8, 10.4, floorTop + 0.96, -11.4, m.black);

    // Cell signage plaques above the 3 holding cells
    for (const [cz, label] of [
      [-9.2, 'CELA 1'],
      [-1.5, 'CELA 2'],
      [7.4, 'CELA 3'],
    ] as const) {
      const cSign = this.makeSignMat(`dp-c-${label}`, '#111827', '#f59e0b', label, 'XADREZ • 7º BPM', '#fde047', '#ffffff', 0.22);
      const cp = MeshBuilder.CreatePlane(`dp-cp-${label}`, { width: 2.2, height: 0.65 }, this.scene);
      cp.position.set(12.88, floorTop + 3.85, cz);
      cp.rotation.y = Math.PI / 2;
      cp.material = cSign;
      cp.isPickable = false;
      cp.parent = this.root;
    }

    // Reception crest board on back wall above the cells
    const crestMat = this.makeSignMat(
      'dp-crest-back',
      '#111827',
      '#dc2626',
      '7º BPM • NOVA SERRA',
      'SERVIR E PROTEGER • 190',
      '#ffffff',
      '#facc15',
      0.22
    );
    const crestPlane = MeshBuilder.CreatePlane('dp-crest-p', { width: 4.8, height: 1.5 }, this.scene);
    crestPlane.position.set(17.9, floorTop + 2.8, -1.5);
    crestPlane.rotation.y = Math.PI / 2;
    crestPlane.material = crestMat;
    crestPlane.isPickable = false;
    crestPlane.parent = this.root;

    // 6. Waiting benches inside lobby + bunks/benches inside ALL 3 holding cells!
    this.box('dp-bench-lobby', 0.62, 0.48, 3.6, 8.0, floorTop + 0.27, 4.0, m.darkWood);
    this.box('dp-bench-back', 0.12, 0.45, 3.6, 7.75, floorTop + 0.69, 4.0, m.darkMetal);
    for (const [idx, cz] of [
      [1, -9.2],
      [2, -1.5],
      [3, 7.4],
    ] as const) {
      this.box(`dp-cell-bench-${idx}`, 0.72, 0.45, 3.4, 16.9, floorTop + 0.265, cz, m.darkMetal);
      this.box(`dp-cell-bed-${idx}`, 0.68, 0.1, 3.2, 16.9, floorTop + 0.54, cz, m.white);
      // Small metal sink/toilet block inside each cell corner
      this.box(`dp-cell-sink-${idx}`, 0.5, 0.72, 0.5, 14.3, floorTop + 0.37, cz + 2.0, m.white);
    }

    // 7. Decorative glowing red/white beacon globe right above front entrance (zero-lag emissive!)
    const entBeaconMat = new StandardMaterial('dp-ent-beacon', this.scene);
    entBeaconMat.diffuseColor = Color3.FromHexString('#dc2626');
    entBeaconMat.emissiveColor = new Color3(1.0, 0.08, 0.08);
    this.box('dp-ent-lamp', 0.28, 0.22, 0.64, 5.82, baseY + 3.85, -2.5, entBeaconMat);
  }

  private buildHospital(
    m: ReturnType<CityInteriors3D['createSharedMaterials']>,
    baseY: number
  ): void {
    const floorTop = baseY + 0.084;
    this.floorOverlay(
      'hosp-floor',
      6.15,
      15.85,
      23.15,
      40.85,
      floorTop,
      this.makeTileFloorMat('hosp', '#f8fafc', '#e0f2fe', '#bae6fd', 9, 5, 14)
    );

    // Bold West rooftop sign facing Rua das Acácias
    const mainSignMat = this.makeSignMat(
      'hosp-main-sign',
      '#ffffff',
      '#dc2626',
      'HOSPITAL MUNICIPAL',
      'PRONTO-SOCORRO 24H • SAMU 192',
      '#b91c1c',
      '#0284c7',
      0.34
    );
    this.box('hosp-sign-frame', 0.25, 1.85, 11.4, 5.78, baseY + 6.35, 32.0, m.white);
    const signW = MeshBuilder.CreatePlane('hosp-sign-w', { width: 11.0, height: 1.65 }, this.scene);
    signW.position.set(5.63, baseY + 6.35, 32.0);
    signW.rotation.y = Math.PI / 2;
    signW.material = mainSignMat;
    signW.isPickable = false;
    signW.parent = this.root;

    // North side sign visible from Delegacia patio
    const sideSignMat = this.makeSignMat(
      'hosp-side-sign',
      '#0284c7',
      '#ffffff',
      'HOSPITAL • 192',
      'EMERGÊNCIA • UTI',
      '#ffffff',
      '#fde047',
      0.28
    );
    const signN = MeshBuilder.CreatePlane('hosp-sign-n', { width: 5.8, height: 1.2 }, this.scene);
    signN.position.set(11.0, baseY + 6.1, 22.86);
    signN.rotation.y = 0;
    signN.material = sideSignMat;
    signN.isPickable = false;
    signN.parent = this.root;

    // Glowing Red Cross emblem directly above Pronto-Socorro entrance
    const crossMat = new StandardMaterial('hosp-cross-glow', this.scene);
    crossMat.diffuseColor = Color3.FromHexString('#dc2626');
    crossMat.emissiveColor = new Color3(0.95, 0.08, 0.08);
    this.box('hosp-cross-v', 0.14, 1.15, 0.34, 5.84, baseY + 4.05, 31.5, crossMat);
    this.box('hosp-cross-h', 0.14, 0.34, 1.15, 5.84, baseY + 4.05, 31.5, crossMat);

    // Ambulance parking bay lines painted on front asphalt patio
    const redBayMat = new StandardMaterial('hosp-bay-red', this.scene);
    redBayMat.diffuseColor = Color3.FromHexString('#dc2626');
    redBayMat.emissiveColor = new Color3(0.18, 0.02, 0.02);
    for (const lz of [34.5, 39.2]) {
      this.box(`hosp-bay-${lz}`, 5.2, 0.025, 0.16, 2.3, baseY + 0.085, lz, redBayMat);
    }
    this.box('hosp-bay-end', 0.16, 0.025, 4.86, 4.9, baseY + 0.085, 36.85, redBayMat);

    // Reception desk & computer terminal
    this.box('hosp-desk-base', 1.0, 1.0, 4.4, 9.6, floorTop + 0.52, 31.5, m.white);
    this.box('hosp-desk-top', 1.24, 0.12, 4.6, 9.6, floorTop + 1.06, 31.5, m.blue);
    this.box('hosp-mon-st', 0.16, 0.22, 0.16, 9.6, floorTop + 1.22, 31.5, m.black);
    this.box('hosp-mon-sc', 0.08, 0.44, 0.68, 9.6, floorTop + 1.44, 31.5, m.black);

    // Waiting benches
    this.box('hosp-bench-1', 0.62, 0.46, 3.2, 7.8, floorTop + 0.25, 26.2, m.blue);
    this.box('hosp-bench-2', 0.62, 0.46, 3.2, 7.8, floorTop + 0.25, 37.8, m.blue);

    // 2 Emergency hospital beds / stretchers with pillows & IV stand
    for (const [idx, bz] of [
      [1, 26.8],
      [2, 36.8],
    ] as const) {
      this.box(`hosp-bed-fr-${idx}`, 2.1, 0.45, 1.05, 13.8, floorTop + 0.26, bz, m.darkMetal);
      this.box(`hosp-bed-mt-${idx}`, 2.02, 0.22, 0.98, 13.8, floorTop + 0.58, bz, m.white);
      this.box(`hosp-bed-pl-${idx}`, 0.42, 0.16, 0.72, 14.5, floorTop + 0.74, bz, m.blue);
      this.box(`hosp-iv-pole-${idx}`, 0.07, 1.85, 0.07, 14.8, floorTop + 0.95, bz + 0.85, m.chrome);
      this.box(`hosp-iv-bag-${idx}`, 0.18, 0.28, 0.1, 14.8, floorTop + 1.72, bz + 0.72, m.white);
    }
  }

  public update(dt: number): void {
    if (this.disposed) return;
    this.animTime += dt;
    // Gentle barber pole spin
    if (this.barberPole) {
      this.barberPole.rotation.y += dt * 1.8;
    }
    // Warm flickering wood-fired pizza oven glow!
    if (this.fireMat) {
      const f = 0.85 + Math.sin(this.animTime * 8.5) * 0.15 + Math.cos(this.animTime * 13.0) * 0.08;
      this.fireMat.emissiveColor = new Color3(f, f * 0.42, 0.06);
    }
    // Subtle sunlit shimmer on condominium pool & fountain water
    if (this.waterMat) {
      const w = 0.48 + Math.sin(this.animTime * 2.1) * 0.08;
      this.waterMat.emissiveColor = new Color3(0.03 * w * 2, 0.38 * w * 1.4, 0.46 * w * 1.4);
    }
    this.commerce.update(dt);
  }

  public dispose(): void {
    this.disposed = true;
    this.commerce.dispose();
    this.glowLights.forEach((l) => l.dispose());
    this.glowLights = [];
    this.textures.forEach((t) => t.dispose());
    this.textures = [];
    this.root.dispose(false, true);
  }
}
