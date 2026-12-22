import {
  Color3,
  DynamicTexture,
  Engine,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { getTownSidewalkCells } from './town';
import type { AABB } from './shapes';

interface PoleSpec {
  x: number;
  z: number;
  height: number;
  /** Orientation of crossarm: 'X' spans along X axis (street runs along Z), 'Z' spans along Z axis (street runs along X). */
  armAxis: 'X' | 'Z';
  /** Streetlamp arm direction (0 = none). */
  lampDirX: number;
  lampDirZ: number;
  doubleLamp?: boolean;
  transformer?: boolean;
  group: string;
}

function makeWirePath(a: Vector3, b: Vector3, sag: number, segments = 10): Vector3[] {
  const pts: Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = Vector3.Lerp(a, b, t);
    // Natural catenary approximation: parabolic sag peaking cleanly at midpoint
    p.y -= 4 * t * (1 - t) * sag;
    pts.push(p);
  }
  return pts;
}

function makeStreetSignTexture(scene: Scene, line1: string, line2: string): DynamicTexture {
  const tex = new DynamicTexture(`street-sign-${line1}-${line2}`, { width: 512, height: 192 }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = '#0f4c81';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(line2.toUpperCase(), 256, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText(line1, 256, 120);
  ctx.fillStyle = '#93c5fd';
  ctx.font = '24px Arial, sans-serif';
  ctx.fillText('VILA HORIZONTE • NOVA SERRA', 256, 160);
  tex.update();
  return tex;
}

export class PowerGrid3D {
  private root: TransformNode;
  private lampBulbMat: StandardMaterial;
  private lampLights: PointLight[] = [];
  private lampHeads: Array<{ x: number; y: number; z: number }> = [];
  private lampGroundPools: Mesh | null = null;
  private lampGroundMat: StandardMaterial;
  private lampHaloMesh: Mesh | null = null;
  private lampHaloMat: StandardMaterial;
  private lampTex: DynamicTexture;
  private poleColliders: AABB[] = [];
  private polePositions: Array<{ x: number; z: number; r: number }> = [];
  private isNight = false;
  private isSunset = false;
  private lightSnapThrottle = 1.0;
  private disposed = false;

  constructor(private scene: Scene) {
    this.root = new TransformNode('power-grid-3d', scene);

    // Shared materials (low draw calls, crisp authentic Brazilian utility look)
    const concreteMat = new StandardMaterial('pg-concrete', scene);
    concreteMat.diffuseColor = new Color3(0.68, 0.69, 0.67);
    concreteMat.specularColor = new Color3(0.08, 0.08, 0.08);

    const concreteDarkMat = new StandardMaterial('pg-concrete-base', scene);
    concreteDarkMat.diffuseColor = new Color3(0.46, 0.47, 0.45);
    concreteDarkMat.specularColor = new Color3(0.05, 0.05, 0.05);

    const steelMat = new StandardMaterial('pg-steel', scene);
    steelMat.diffuseColor = new Color3(0.28, 0.30, 0.33);
    steelMat.specularColor = new Color3(0.32, 0.34, 0.36);

    const woodArmMat = new StandardMaterial('pg-crossarm', scene);
    woodArmMat.diffuseColor = new Color3(0.36, 0.27, 0.19);
    woodArmMat.specularColor = new Color3(0.06, 0.06, 0.06);

    const insulatorMat = new StandardMaterial('pg-insulator', scene);
    insulatorMat.diffuseColor = new Color3(0.48, 0.22, 0.12);
    insulatorMat.specularColor = new Color3(0.55, 0.45, 0.4);

    const whiteInsMat = new StandardMaterial('pg-insulator-w', scene);
    whiteInsMat.diffuseColor = new Color3(0.90, 0.91, 0.93);
    whiteInsMat.specularColor = new Color3(0.45, 0.45, 0.45);

    const wireMat = new StandardMaterial('pg-wire-hv', scene);
    wireMat.diffuseColor = new Color3(0.07, 0.07, 0.09);
    wireMat.specularColor = new Color3(0.18, 0.18, 0.22);

    const wireBundleMat = new StandardMaterial('pg-wire-lv', scene);
    wireBundleMat.diffuseColor = new Color3(0.04, 0.04, 0.05);
    wireBundleMat.specularColor = new Color3(0.12, 0.12, 0.14);

    const trafoMat = new StandardMaterial('pg-trafo', scene);
    trafoMat.diffuseColor = new Color3(0.44, 0.48, 0.52);
    trafoMat.specularColor = new Color3(0.25, 0.26, 0.28);

    const lampHousingMat = new StandardMaterial('pg-lamp-housing', scene);
    lampHousingMat.diffuseColor = new Color3(0.22, 0.25, 0.29);
    lampHousingMat.specularColor = new Color3(0.35, 0.35, 0.38);

    this.lampBulbMat = new StandardMaterial('pg-lamp-bulb', scene);
    this.lampBulbMat.diffuseColor = new Color3(1.0, 0.94, 0.78);
    this.lampBulbMat.emissiveColor = new Color3(0.32, 0.28, 0.18);
    this.lampBulbMat.specularColor = Color3.Black();

    // Soft radial warm sodium/LED texture for zero-lag street light pools & bulb halos
    this.lampTex = new DynamicTexture('pg-lamp-pool-tex', { width: 128, height: 128 }, scene, false);
    const lctx = this.lampTex.getContext() as CanvasRenderingContext2D;
    lctx.clearRect(0, 0, 128, 128);
    const grad = lctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(255, 240, 195, 0.95)');
    grad.addColorStop(0.28, 'rgba(255, 214, 130, 0.58)');
    grad.addColorStop(0.62, 'rgba(255, 186, 86, 0.20)');
    grad.addColorStop(1.0, 'rgba(255, 170, 65, 0.0)');
    lctx.fillStyle = grad;
    lctx.fillRect(0, 0, 128, 128);
    this.lampTex.hasAlpha = true;
    this.lampTex.update();

    this.lampGroundMat = new StandardMaterial('pg-lamp-ground-mat', scene);
    this.lampGroundMat.diffuseTexture = this.lampTex;
    this.lampGroundMat.emissiveTexture = this.lampTex;
    this.lampGroundMat.useAlphaFromDiffuseTexture = true;
    this.lampGroundMat.disableLighting = true;
    this.lampGroundMat.alphaMode = Engine.ALPHA_ADD;
    this.lampGroundMat.backFaceCulling = true;
    this.lampGroundMat.zOffset = -2;
    this.lampGroundMat.alpha = 0;

    const coneTex = new DynamicTexture('pg-lamp-cone-tex', { width: 64, height: 128 }, scene, false);
    const cctx = coneTex.getContext() as CanvasRenderingContext2D;
    cctx.clearRect(0, 0, 64, 128);
    const cgrad = cctx.createLinearGradient(0, 0, 0, 128);
    cgrad.addColorStop(0.0, 'rgba(255, 240, 190, 0.85)');
    cgrad.addColorStop(0.35, 'rgba(255, 212, 125, 0.32)');
    cgrad.addColorStop(1.0, 'rgba(255, 190, 90, 0.0)');
    cctx.fillStyle = cgrad;
    cctx.fillRect(0, 0, 64, 128);
    coneTex.hasAlpha = true;
    coneTex.update();

    this.lampHaloMat = new StandardMaterial('pg-lamp-halo-mat', scene);
    this.lampHaloMat.diffuseTexture = coneTex;
    this.lampHaloMat.emissiveTexture = coneTex;
    this.lampHaloMat.useAlphaFromDiffuseTexture = true;
    this.lampHaloMat.disableLighting = true;
    this.lampHaloMat.alphaMode = Engine.ALPHA_ADD;
    this.lampHaloMat.backFaceCulling = false;
    this.lampHaloMat.alpha = 0;

    const baseY = 6.0; // Top of ground voxel block y=5

    // Collect poles grouped by street so wires connect cleanly pole-to-pole
    const poles: PoleSpec[] = [];
    const poleZs = [-104, -84, -64, -42, -24, -8, 8, 24, 42, 64, 84, 104];

    // 1. Rua das Acácias (alternating concrete poles)
    for (let i = 0; i < poleZs.length; i++) {
      const pz = poleZs[i];
      const west = i % 2 === 0;
      poles.push({
        x: west ? -9.5 : -2.5,
        z: pz + 0.5,
        height: 9.2,
        armAxis: 'X',
        lampDirX: west ? 1 : -1,
        lampDirZ: 0,
        transformer: pz === -24 || pz === 24,
        group: 'acacias',
      });
    }

    // 2. Av. Horizonte Central (tall central median poles with DOUBLE cobra-head lamps!)
    for (const pz of poleZs) {
      if (
        Math.abs(pz - -47) <= 4 ||
        Math.abs(pz - 47) <= 4 ||
        Math.abs(pz - -92) <= 4 ||
        Math.abs(pz - 91) <= 4 ||
        Math.abs(pz - 18.5) <= 4
      ) {
        continue;
      }
      poles.push({
        x: 41.0,
        z: pz + 0.5,
        height: 11.0,
        armAxis: 'X',
        lampDirX: 1,
        lampDirZ: 0,
        doubleLamp: true,
        transformer: pz === 8 || pz === -42 || pz === 64,
        group: 'horizonte',
      });
    }

    // 3. Rua das Gaivotas, Rua do Ipê Amarelo (curved!), Rua do Bosque
    for (const [rx, group, dir] of [
      [78.5, 'gaivotas', 1],
      [-58.5, 'ipeamarelo', 1],
      [-97.5, 'bosque', 1],
    ] as Array<[number, string, number]>) {
      for (let pz = -104; pz <= 104; pz += 26) {
        if (pz >= -53 && pz <= -43) continue; // keep Av. do Sol Poente intersection corner clear
        const effectiveX = group === 'ipeamarelo' && pz >= -4 ? -68.5 : rx;
        poles.push({
          x: effectiveX,
          z: pz + 0.5,
          height: 9.0,
          armAxis: 'X',
          lampDirX: dir,
          lampDirZ: 0,
          transformer: pz === 0 && group === 'gaivotas',
          group,
        });
      }
    }

    // 4. Cross streets: Av. do Sol Poente & Rua das Bromélias
    const crossXs = [-104, -78, -50, -24, 0, 24, 50, 78, 104];
    for (const [cz, group, dz] of [
      [-52.5, 'solpoente', 1],
      [42.5, 'bromelias', -1],
    ] as Array<[number, string, number]>) {
      for (const px of crossXs) {
        poles.push({
          x: px + 0.5,
          z: cz,
          height: 8.8,
          armAxis: 'Z',
          lampDirX: 0,
          lampDirZ: dz,
          transformer: px === 0 && group === 'solpoente',
          group,
        });
      }
    }

    // Build real detailed pole geometry
    const concreteMeshes: Mesh[] = [];
    const baseCollarMeshes: Mesh[] = [];
    const armMeshes: Mesh[] = [];
    const steelMeshes: Mesh[] = [];
    const brownInsMeshes: Mesh[] = [];
    const whiteInsMeshes: Mesh[] = [];
    const trafoMeshes: Mesh[] = [];
    const housingMeshes: Mesh[] = [];
    const bulbMeshes: Mesh[] = [];

    const addBox = (
      list: Mesh[],
      name: string,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      rotY = 0
    ) => {
      const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
      m.position.set(x, y, z);
      if (rotY !== 0) m.rotation.y = rotY;
      list.push(m);
    };

    const addLampArm = (px: number, pz: number, yStart: number, dirX: number, dirZ: number) => {
      const reach = 2.15;
      const tipX = px + dirX * reach;
      const tipZ = pz + dirZ * reach;
      const curvePts = [
        new Vector3(px + dirX * 0.12, yStart, pz + dirZ * 0.12),
        new Vector3(px + dirX * 0.75, yStart + 0.55, pz + dirZ * 0.75),
        new Vector3(px + dirX * 1.55, yStart + 0.85, pz + dirZ * 1.55),
        new Vector3(tipX, yStart + 0.82, tipZ),
      ];
      const arm = MeshBuilder.CreateTube(
        'pg-lamp-arm',
        { path: curvePts, radius: 0.048, tessellation: 6 },
        scene
      );
      steelMeshes.push(arm);

      const hw = dirX !== 0 ? 0.62 : 0.30;
      const hd = dirZ !== 0 ? 0.62 : 0.30;
      const headX = tipX + dirX * 0.18;
      const headY = yStart + 0.73;
      const headZ = tipZ + dirZ * 0.18;
      addBox(housingMeshes, 'pg-lamp-head', hw, 0.16, hd, headX, yStart + 0.82, headZ);
      addBox(bulbMeshes, 'pg-lamp-bulb', hw * 0.78, 0.06, hd * 0.78, headX, headY, headZ);
      this.lampHeads.push({ x: headX, y: headY, z: headZ });
    };

    const groups = new Map<string, PoleSpec[]>();

    for (const p of poles) {
      if (!groups.has(p.group)) groups.set(p.group, []);
      groups.get(p.group)!.push(p);

      // Register solid physical collider matching the concrete collar base (0.56m wide) and shaft
      const colRadius = 0.29;
      this.poleColliders.push({
        minX: p.x - colRadius,
        minY: baseY,
        minZ: p.z - colRadius,
        maxX: p.x + colRadius,
        maxY: baseY + p.height,
        maxZ: p.z + colRadius,
      });
      this.polePositions.push({ x: p.x, z: p.z, r: colRadius });

      // Tapered concrete pole shaft
      const shaft = MeshBuilder.CreateCylinder(
        'pg-shaft',
        { height: p.height, diameterTop: 0.22, diameterBottom: 0.38, tessellation: 8 },
        scene
      );
      shaft.position.set(p.x, baseY + p.height * 0.5, p.z);
      concreteMeshes.push(shaft);

      // Reinforced concrete sidewalk collar base
      const collar = MeshBuilder.CreateCylinder(
        'pg-collar',
        { height: 0.45, diameterTop: 0.46, diameterBottom: 0.56, tessellation: 8 },
        scene
      );
      collar.position.set(p.x, baseY + 0.22, p.z);
      baseCollarMeshes.push(collar);

      // Upper high-voltage crossarm (Cruzeta)
      const topY = baseY + p.height - 0.55;
      if (p.armAxis === 'X') {
        addBox(armMeshes, 'pg-arm', 2.4, 0.15, 0.15, p.x, topY, p.z);
        for (const ox of [-0.95, 0, 0.95]) {
          const ins = MeshBuilder.CreateCylinder(
            'pg-ins',
            { height: 0.26, diameterTop: 0.11, diameterBottom: 0.16, tessellation: 6 },
            scene
          );
          ins.position.set(p.x + ox, topY + 0.19, p.z);
          brownInsMeshes.push(ins);
        }
        // V-braces
        const b1 = MeshBuilder.CreateTube(
          'pg-brace',
          { path: [new Vector3(p.x, topY - 0.65, p.z), new Vector3(p.x - 0.65, topY - 0.04, p.z)], radius: 0.024, tessellation: 4 },
          scene
        );
        const b2 = MeshBuilder.CreateTube(
          'pg-brace',
          { path: [new Vector3(p.x, topY - 0.65, p.z), new Vector3(p.x + 0.65, topY - 0.04, p.z)], radius: 0.024, tessellation: 4 },
          scene
        );
        steelMeshes.push(b1, b2);
      } else {
        addBox(armMeshes, 'pg-arm', 0.15, 0.15, 2.4, p.x, topY, p.z);
        for (const oz of [-0.95, 0, 0.95]) {
          const ins = MeshBuilder.CreateCylinder(
            'pg-ins',
            { height: 0.26, diameterTop: 0.11, diameterBottom: 0.16, tessellation: 6 },
            scene
          );
          ins.position.set(p.x, topY + 0.19, p.z + oz);
          brownInsMeshes.push(ins);
        }
      }

      // Secondary low-voltage rack + 4 white porcelain spool insulators (authentic Brazilian rack!)
      const secY = topY - 1.55;
      addBox(steelMeshes, 'pg-rack', 0.10, 0.85, 0.10, p.x + (p.armAxis === 'X' ? 0.16 : 0), secY, p.z + (p.armAxis === 'Z' ? 0.16 : 0));
      for (const dy of [-0.30, -0.10, 0.10, 0.30]) {
        const sp = MeshBuilder.CreateCylinder('pg-spool', { height: 0.10, diameter: 0.14, tessellation: 6 }, scene);
        sp.position.set(p.x + (p.armAxis === 'X' ? 0.22 : 0), secY + dy, p.z + (p.armAxis === 'Z' ? 0.22 : 0));
        whiteInsMeshes.push(sp);
      }

      // Curved steel streetlamp arm(s)
      const lampY = baseY + p.height - 2.6;
      if (p.lampDirX !== 0 || p.lampDirZ !== 0) {
        addLampArm(p.x, p.z, lampY, p.lampDirX, p.lampDirZ);
        if (p.doubleLamp) {
          addLampArm(p.x, p.z, lampY, -p.lampDirX, -p.lampDirZ);
        }
      }

      // Cylindrical distribution transformer with top bushings
      if (p.transformer) {
        const tX = p.x + (p.armAxis === 'X' ? 0.0 : 0.48);
        const tZ = p.z + (p.armAxis === 'X' ? 0.48 : 0.0);
        const tY = lampY - 1.3;
        const body = MeshBuilder.CreateCylinder('pg-trafo-body', { height: 1.25, diameter: 0.72, tessellation: 10 }, scene);
        body.position.set(tX, tY, tZ);
        trafoMeshes.push(body);
        const cap = MeshBuilder.CreateCylinder('pg-trafo-cap', { height: 0.12, diameter: 0.78, tessellation: 10 }, scene);
        cap.position.set(tX, tY + 0.65, tZ);
        steelMeshes.push(cap);
        for (const bo of [-0.18, 0, 0.18]) {
          const bush = MeshBuilder.CreateCylinder('pg-bushing', { height: 0.34, diameter: 0.09, tessellation: 6 }, scene);
          bush.position.set(tX + (p.armAxis === 'X' ? bo : 0), tY + 0.85, tZ + (p.armAxis === 'Z' ? bo : 0));
          brownInsMeshes.push(bush);
        }
        // Mounting bracket to pole
        addBox(steelMeshes, 'pg-trafo-brk', 0.32, 0.14, 0.32, (p.x + tX) * 0.5, tY + 0.3, (p.z + tZ) * 0.5);
      }
    }

    // Build REAL THICK SAGGING CATENARY POWER LINES connecting every pole along each street!
    const hvWireMeshes: Mesh[] = [];
    const lvWireMeshes: Mesh[] = [];

    for (const [groupName, list] of groups.entries()) {
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1];
        const b = list[i];
        const dist = Math.hypot(b.x - a.x, b.z - a.z);
        if (dist > 34) continue; // skip across large open gaps

        const aTop = baseY + a.height - 0.32;
        const bTop = baseY + b.height - 0.32;
        const sag = Math.min(1.35, dist * 0.046);

        // 3 thick high-voltage primary conductors
        for (const off of [-0.95, 0, 0.95]) {
          const pa = new Vector3(
            a.x + (a.armAxis === 'X' ? off : 0),
            aTop,
            a.z + (a.armAxis === 'Z' ? off : 0)
          );
          const pb = new Vector3(
            b.x + (b.armAxis === 'X' ? off : 0),
            bTop,
            b.z + (b.armAxis === 'Z' ? off : 0)
          );
          const wire = MeshBuilder.CreateTube(
            `pg-hv-${groupName}`,
            { path: makeWirePath(pa, pb, sag, 10), radius: 0.032, tessellation: 5 },
            scene
          );
          hvWireMeshes.push(wire);
        }

        // 4 thick low-voltage secondary conductors (bundled look running below HV lines!)
        const aSec = baseY + a.height - 2.1;
        const bSec = baseY + b.height - 2.1;
        for (const dy of [-0.30, -0.10, 0.10, 0.30]) {
          const offSide = 0.22;
          const pa = new Vector3(
            a.x + (a.armAxis === 'X' ? offSide : 0),
            aSec + dy,
            a.z + (a.armAxis === 'Z' ? offSide : 0)
          );
          const pb = new Vector3(
            b.x + (b.armAxis === 'X' ? offSide : 0),
            bSec + dy,
            b.z + (b.armAxis === 'Z' ? offSide : 0)
          );
          const lv = MeshBuilder.CreateTube(
            `pg-lv-${groupName}`,
            { path: makeWirePath(pa, pb, sag * 1.15, 10), radius: dy === 0.30 ? 0.044 : 0.036, tessellation: 5 },
            scene
          );
          lvWireMeshes.push(lv);
        }
      }

      // Authentic sagging house service drops (ramais de entrada!) on Rua das Acácias
      if (groupName === 'acacias') {
        for (const p of list) {
          if (Math.abs(p.z) > 48) continue;
          const secY = baseY + p.height - 2.1;
          const targetSideX = p.x < -5 ? p.x - 3.6 : p.x + 3.6;
          // Run 2 thick black drop cables to nearby house facades (skip user house door zone directly)
          for (const zOff of [-2.8, 3.0]) {
            const tz = p.z + zOff;
            if (targetSideX <= -12 && tz >= 3 && tz <= 18) continue; // preserve user's house frontage cleanly
            const start = new Vector3(p.x, secY, p.z);
            const end = new Vector3(targetSideX, baseY + 3.8, tz);
            const drop = MeshBuilder.CreateTube(
              'pg-drop',
              { path: makeWirePath(start, end, 0.45, 7), radius: 0.028, tessellation: 4 },
              scene
            );
            lvWireMeshes.push(drop);
          }
        }
      }
    }

    // Extra dramatic street-crossing distribution cables at major intersections
    const crossLinks: Array<[Vector3, Vector3, number]> = [
      [new Vector3(-9.5, 12.8, 8.5), new Vector3(-2.5, 12.8, 24.5), 1.15],
      [new Vector3(-9.5, 12.5, -8.5), new Vector3(-2.5, 12.5, -24.5), 1.05],
      [new Vector3(-2.5, 13.0, 42.5), new Vector3(24.5, 12.8, 42.5), 1.1],
      [new Vector3(24.5, 12.8, 42.5), new Vector3(50.5, 12.8, 42.5), 1.1],
      [new Vector3(-24.5, 12.8, -52.5), new Vector3(0.5, 12.8, -52.5), 1.0],
      [new Vector3(0.5, 12.8, -52.5), new Vector3(24.5, 12.8, -52.5), 1.0],
      [new Vector3(41.0, 14.5, 24.5), new Vector3(50.5, 13.0, 42.5), 1.2],
      [new Vector3(41.0, 14.5, -24.5), new Vector3(50.5, 13.0, -52.5), 1.2],
      [new Vector3(-2.5, 12.9, 8.5), new Vector3(-9.5, 12.9, -7.5), 0.95],
      [new Vector3(-9.5, 12.9, -23.5), new Vector3(-2.5, 12.9, -41.5), 0.95],
    ];
    for (const [pa, pb, sag] of crossLinks) {
      lvWireMeshes.push(
        MeshBuilder.CreateTube('pg-xlink', { path: makeWirePath(pa, pb, sag, 10), radius: 0.036, tessellation: 5 }, scene)
      );
    }

    // --- Crisp Painted Road Markings (yellow dashed lines, double avenue stripes & zebra crosswalks) ---
    const roadYellowMat = new StandardMaterial('pg-road-yellow', scene);
    roadYellowMat.diffuseColor = new Color3(0.95, 0.78, 0.14);
    roadYellowMat.specularColor = Color3.Black();
    roadYellowMat.emissiveColor = new Color3(0.08, 0.06, 0.01);

    const roadWhiteMat = new StandardMaterial('pg-road-white', scene);
    roadWhiteMat.diffuseColor = new Color3(0.92, 0.94, 0.96);
    roadWhiteMat.specularColor = Color3.Black();
    roadWhiteMat.emissiveColor = new Color3(0.06, 0.06, 0.06);

    const yellowMarkings: Mesh[] = [];
    const whiteMarkings: Mesh[] = [];
    // Asphalt carpet sits at y=6 with top face 6.082 (seam lines up to 6.087) -> paint stripes flush at 6.093!
    const markY = baseY + 0.094;

    const addMark = (list: Mesh[], w: number, d: number, x: number, z: number) => {
      const m = MeshBuilder.CreateBox('pg-mark', { width: w, height: 0.012, depth: d }, scene);
      m.position.set(x, markY, z);
      list.push(m);
    };

    // Actual asphalt bounds (inclusive block ranges -> world float [min, max+1]):
    // Z roads: Acácias [-9,-3), Av. Horizonte Central [35,47), Gaivotas [80,87), Bosque [-96,-89)
    // X roads: Harmonia [-96,-89), Sol Poente [-51,-43), Travessa da Brisa [16,21) for x in [-3,35),
    //          Bromélias [44,51), Laranjeiras [89,96)
    const isCrossZ = (z: number, x?: number) =>
      (z >= -97 && z <= -88.5) ||
      (z >= -53.8 && z <= -40.5) ||
      (z >= 41.2 && z <= 53.8) ||
      (z >= 88 && z <= 96.5) ||
      (x !== undefined && x >= -10 && x <= 48 && z >= 13.5 && z <= 23.5);
    const isCrossX = (x: number) =>
      (x >= -97 && x <= -88.5) ||
      (x >= -68 && x <= -51) ||
      (x >= -10.5 && x <= -2.0) ||
      (x >= 32.0 && x <= 50.0) ||
      (x >= 79 && x <= 87.5);

    // Av. Horizonte Central (x: 35..47, center = 41.0): double solid yellow centerlines + crisp white edge lines
    for (let z = -112; z <= 112; z += 4) {
      if (isCrossZ(z, 41.0)) continue;
      addMark(yellowMarkings, 0.18, 3.6, 40.7, z);
      addMark(yellowMarkings, 0.18, 3.6, 41.3, z);
      addMark(whiteMarkings, 0.16, 3.6, 35.25, z);
      addMark(whiteMarkings, 0.16, 3.6, 46.75, z);
    }

    // Av. do Sol Poente (z: -51..-43, center = -47.0): dashed yellow centerline + white edges
    for (let x = -112; x <= 112; x += 6) {
      if (isCrossX(x)) continue;
      addMark(yellowMarkings, 3.0, 0.22, x, -47.0);
      addMark(whiteMarkings, 5.4, 0.16, x, -50.75);
      addMark(whiteMarkings, 5.4, 0.16, x, -43.25);
    }

    // Rua das Bromélias (z: 44..51, center = 47.5): dashed yellow centerline + white edges
    for (let x = -112; x <= 112; x += 6) {
      if (isCrossX(x)) continue;
      addMark(yellowMarkings, 2.8, 0.2, x, 47.5);
      addMark(whiteMarkings, 5.2, 0.16, x, 44.25);
      addMark(whiteMarkings, 5.2, 0.16, x, 50.75);
    }

    // Travessa da Brisa (x: -3..35, z: 16..21, center = 18.5)
    for (let x = 0; x <= 32; x += 6) {
      addMark(yellowMarkings, 2.6, 0.18, x, 18.5);
    }

    // Rua da Harmonia & Rua das Laranjeiras
    for (const rz of [-92.5, 92.5]) {
      for (let x = -112; x <= 112; x += 6) {
        if (isCrossX(x)) continue;
        addMark(yellowMarkings, 2.6, 0.18, x, rz);
      }
    }

    // Rua das Acácias (x: -9..-3, center = -6.0): crisp dashed centerline
    for (let z = -110; z <= 110; z += 6) {
      if (isCrossZ(z, -6.0)) continue;
      addMark(yellowMarkings, 0.18, 2.6, -6.0, z);
    }

    // Rua das Gaivotas (center = 83.5) & Rua do Bosque (center = -92.5)
    for (const rx of [83.5, -92.5]) {
      for (let z = -110; z <= 110; z += 6) {
        if (isCrossZ(z)) continue;
        addMark(yellowMarkings, 0.18, 2.6, rx, z);
      }
    }

    // Rua do Ipê Amarelo (curved!)
    for (let z = -110; z <= -4; z += 6) {
      if (isCrossZ(z)) continue;
      addMark(yellowMarkings, 0.18, 2.6, -54.0, z);
    }
    for (let z = 6; z <= 110; z += 6) {
      if (isCrossZ(z)) continue;
      addMark(yellowMarkings, 0.18, 2.6, -64.0, z);
    }

    // Crisp flat white zebra crosswalks strictly ON asphalt approach lanes aligned to sidewalk edges!
    // Av. Horizonte Central (x: 35..47) approaching Sol Poente (-51..-43) & Bromélias (44..51)
    for (const cz of [-52.2, -41.8, 42.8, 52.2]) {
      for (let x = 36.0; x <= 46.0; x += 1.25) {
        addMark(whiteMarkings, 0.62, 1.8, x, cz);
      }
    }
    // Cross-street zebra stripes on Sol Poente (-51..-43) & Bromélias (44..51) approaching Av. Horizonte Central
    for (const cx of [33.8, 48.2]) {
      for (let z = -50.2; z <= -43.8; z += 1.2) addMark(whiteMarkings, 1.8, 0.58, cx, z);
      for (let z = 44.8; z <= 50.2; z += 1.2) addMark(whiteMarkings, 1.8, 0.58, cx, z);
    }
    // Rua das Acácias (x: -9..-3) approaching Sol Poente, Bromélias, and Travessa da Brisa
    for (const cz of [-52.2, -41.8, 42.8, 52.2]) {
      for (let x = -8.3; x <= -3.7; x += 1.1) addMark(whiteMarkings, 0.54, 1.6, x, cz);
    }
    for (const cx of [-2.0, 33.8]) {
      for (let z = 16.7; z <= 20.3; z += 1.1) addMark(whiteMarkings, 1.6, 0.54, cx, z);
    }
    // Rua das Acácias zebra crosswalks flanking Travessa da Brisa (near spawn!)
    for (let x = -8.3; x <= -3.7; x += 1.1) {
      addMark(whiteMarkings, 0.54, 1.6, x, 14.8);
      addMark(whiteMarkings, 0.54, 1.6, x, 22.2);
    }

    // --- Architectural Asphalted Sidewalk Design (curbstone caps, tactile yellow strips, paver joints & drains) ---
    const curbWhiteMat = new StandardMaterial('pg-curb-white', scene);
    curbWhiteMat.diffuseColor = new Color3(0.86, 0.89, 0.92);
    curbWhiteMat.specularColor = new Color3(0.08, 0.08, 0.08);

    const curbYellowMat = new StandardMaterial('pg-curb-yellow', scene);
    curbYellowMat.diffuseColor = new Color3(0.95, 0.78, 0.14);
    curbYellowMat.specularColor = new Color3(0.08, 0.08, 0.08);

    const curbDarkMat = new StandardMaterial('pg-curb-dark', scene);
    curbDarkMat.diffuseColor = new Color3(0.14, 0.17, 0.21);
    curbDarkMat.specularColor = Color3.Black();

    const tactileMat = new StandardMaterial('pg-tactile-yellow', scene);
    tactileMat.diffuseColor = new Color3(0.93, 0.74, 0.11);
    tactileMat.specularColor = new Color3(0.06, 0.06, 0.06);
    tactileMat.emissiveColor = new Color3(0.06, 0.05, 0.01);

    const jointMat = new StandardMaterial('pg-paver-joint', scene);
    jointMat.diffuseColor = new Color3(0.18, 0.21, 0.26);
    jointMat.specularColor = Color3.Black();

    const drainMat = new StandardMaterial('pg-storm-drain', scene);
    drainMat.diffuseColor = new Color3(0.20, 0.24, 0.29);
    drainMat.specularColor = new Color3(0.25, 0.25, 0.25);

    const curbWhiteMeshes: Mesh[] = [];
    const curbYellowMeshes: Mesh[] = [];
    const curbDarkMeshes: Mesh[] = [];
    const tactileMeshes: Mesh[] = [];
    const jointMeshes: Mesh[] = [];
    const drainMeshes: Mesh[] = [];

    const sidewalkTopY = baseY + 0.24;
    const addFlat = (list: Mesh[], w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = MeshBuilder.CreateBox('pg-sw', { width: w, height: h, depth: d }, scene);
      m.position.set(x, y, z);
      list.push(m);
    };

    const swCells = getTownSidewalkCells();
    swCells.forEach((sc) => {
      const cx = sc.x + 0.5;
      const cz = sc.z + 0.5;
      const curbList = sc.isCorner
        ? (((Math.abs(sc.x) + Math.abs(sc.z)) & 1) === 0 ? curbYellowMeshes : curbDarkMeshes)
        : curbWhiteMeshes;

      // 1. Crisp curbstone cap (meio-fio) & painted corner curbs along every road-facing edge
      if (sc.asphN) addFlat(curbList, 1.0, 0.014, 0.18, cx, sidewalkTopY + 0.007, sc.z + 0.91);
      if (sc.asphS) addFlat(curbList, 1.0, 0.014, 0.18, cx, sidewalkTopY + 0.007, sc.z + 0.09);
      if (sc.asphE) addFlat(curbList, 0.18, 0.014, 1.0, sc.x + 0.91, sidewalkTopY + 0.007, cz);
      if (sc.asphW) addFlat(curbList, 0.18, 0.014, 1.0, sc.x + 0.09, sidewalkTopY + 0.007, cz);

      // 2. Concrete expansion joints (juntas de dilatação) dividing clean 2m paved asphalt slabs
      if (sc.isInner) {
        if (Math.abs(sc.x) % 2 === 0) addFlat(jointMeshes, 0.04, 0.008, 1.0, sc.x + 0.02, sidewalkTopY + 0.004, cz);
        if (Math.abs(sc.z) % 2 === 0) addFlat(jointMeshes, 1.0, 0.008, 0.04, cx, sidewalkTopY + 0.004, sc.z + 0.02);
      } else {
        if (sc.asphN || sc.asphS) {
          if (Math.abs(sc.x) % 2 === 0) addFlat(jointMeshes, 0.04, 0.008, 1.0, sc.x + 0.02, sidewalkTopY + 0.004, cz);
          // Longitudinal joint separating outer curb strip from inner promenade
          const jz = sc.asphN ? sc.z + 0.02 : sc.z + 0.98;
          addFlat(jointMeshes, 1.0, 0.008, 0.04, cx, sidewalkTopY + 0.004, jz);
        }
        if (sc.asphE || sc.asphW) {
          if (Math.abs(sc.z) % 2 === 0) addFlat(jointMeshes, 1.0, 0.008, 0.04, cx, sidewalkTopY + 0.004, sc.z + 0.02);
          const jx = sc.asphE ? sc.x + 0.02 : sc.x + 0.98;
          addFlat(jointMeshes, 0.04, 0.008, 1.0, jx, sidewalkTopY + 0.004, cz);
        }
      }

      // 3. Yellow tactile guidance strip (piso tátil) running straight down every street sidewalk!
      if (!sc.isInner) {
        if (sc.isCorner) {
          // Corner tactile warning pad (piso tátil de alerta!)
          addFlat(tactileMeshes, 0.62, 0.012, 0.62, cx, sidewalkTopY + 0.006, cz);
        } else {
          if (sc.asphN) addFlat(tactileMeshes, 1.0, 0.011, 0.22, cx, sidewalkTopY + 0.0055, sc.z + 0.34);
          else if (sc.asphS) addFlat(tactileMeshes, 1.0, 0.011, 0.22, cx, sidewalkTopY + 0.0055, sc.z + 0.66);
          else if (sc.asphE) addFlat(tactileMeshes, 0.22, 0.011, 1.0, sc.x + 0.34, sidewalkTopY + 0.0055, cz);
          else if (sc.asphW) addFlat(tactileMeshes, 0.22, 0.011, 1.0, sc.x + 0.66, sidewalkTopY + 0.0055, cz);
        }
      }

      // 4. Cast-iron storm drain grates (boca-de-lobo) flush along the gutter edge every ~18 blocks
      if (!sc.isCorner) {
        if ((sc.asphN || sc.asphS) && Math.abs(sc.x) % 18 === 6) {
          const gz = sc.asphN ? sc.z + 1.24 : sc.z - 0.24;
          addFlat(drainMeshes, 0.88, 0.012, 0.42, cx, baseY + 0.088, gz);
          addFlat(curbDarkMeshes, 0.72, 0.014, 0.07, cx, baseY + 0.089, gz - 0.1);
          addFlat(curbDarkMeshes, 0.72, 0.014, 0.07, cx, baseY + 0.089, gz);
          addFlat(curbDarkMeshes, 0.72, 0.014, 0.07, cx, baseY + 0.089, gz + 0.1);
        } else if ((sc.asphE || sc.asphW) && Math.abs(sc.z) % 18 === 6) {
          const gx = sc.asphE ? sc.x + 1.24 : sc.x - 0.24;
          addFlat(drainMeshes, 0.42, 0.012, 0.88, gx, baseY + 0.088, cz);
          addFlat(curbDarkMeshes, 0.07, 0.014, 0.72, gx - 0.1, baseY + 0.089, cz);
          addFlat(curbDarkMeshes, 0.07, 0.014, 0.72, gx, baseY + 0.089, cz);
          addFlat(curbDarkMeshes, 0.07, 0.014, 0.72, gx + 0.1, baseY + 0.089, cz);
        }
      }
    });

    // Merge each material group into 1 blazing-fast draw call!
    const finalizeGroup = (meshes: Mesh[], name: string, mat: StandardMaterial) => {
      if (meshes.length === 0) return;
      const merged = Mesh.MergeMeshes(meshes, true, true, undefined, false, false);
      if (merged) {
        merged.name = name;
        merged.material = mat;
        merged.isPickable = false;
        merged.freezeWorldMatrix();
        merged.parent = this.root;
      }
    };

    finalizeGroup(yellowMarkings, 'pg-merged-road-yellow', roadYellowMat);
    finalizeGroup(whiteMarkings, 'pg-merged-road-white', roadWhiteMat);
    finalizeGroup(curbWhiteMeshes, 'pg-merged-curb-white', curbWhiteMat);
    finalizeGroup(curbYellowMeshes, 'pg-merged-curb-yellow', curbYellowMat);
    finalizeGroup(curbDarkMeshes, 'pg-merged-curb-dark', curbDarkMat);
    finalizeGroup(tactileMeshes, 'pg-merged-tactile', tactileMat);
    finalizeGroup(jointMeshes, 'pg-merged-joints', jointMat);
    finalizeGroup(drainMeshes, 'pg-merged-drains', drainMat);
    finalizeGroup(concreteMeshes, 'pg-merged-concrete', concreteMat);
    finalizeGroup(baseCollarMeshes, 'pg-merged-collars', concreteDarkMat);
    finalizeGroup(armMeshes, 'pg-merged-arms', woodArmMat);
    finalizeGroup(steelMeshes, 'pg-merged-steel', steelMat);
    finalizeGroup(brownInsMeshes, 'pg-merged-ins-hv', insulatorMat);
    finalizeGroup(whiteInsMeshes, 'pg-merged-ins-lv', whiteInsMat);
    finalizeGroup(trafoMeshes, 'pg-merged-trafo', trafoMat);
    finalizeGroup(housingMeshes, 'pg-merged-housings', lampHousingMat);
    finalizeGroup(bulbMeshes, 'pg-merged-bulbs', this.lampBulbMat);
    finalizeGroup(hvWireMeshes, 'pg-merged-wires-hv', wireMat);
    finalizeGroup(lvWireMeshes, 'pg-merged-wires-lv', wireBundleMat);

    // Build ONE merged ground-glow pool + ONE merged bulb-halo mesh covering EVERY streetlamp in the city!
    const poolDiscs: Mesh[] = [];
    const haloPlanes: Mesh[] = [];
    for (const h of this.lampHeads) {
      const disc = MeshBuilder.CreateDisc('pg-lpool', { radius: 8.6, tessellation: 14 }, scene);
      disc.position.set(h.x, baseY + 0.125, h.z);
      disc.rotation.x = Math.PI / 2;
      poolDiscs.push(disc);

      // Soft crossed vertical volumetric light shafts under every lamp bulb
      const cone = MeshBuilder.CreateCylinder(
        'pg-lhalo',
        { height: h.y - (baseY + 0.15), diameterTop: 0.9, diameterBottom: 7.2, tessellation: 8, openEnded: true } as any,
        scene
      );
      cone.position.set(h.x, (h.y + baseY + 0.15) * 0.5, h.z);
      haloPlanes.push(cone);
    }
    if (poolDiscs.length > 0) {
      this.lampGroundPools = Mesh.MergeMeshes(poolDiscs, true, true, undefined, false, false);
      if (this.lampGroundPools) {
        this.lampGroundPools.name = 'pg-merged-lamp-pools';
        this.lampGroundPools.material = this.lampGroundMat;
        this.lampGroundPools.isPickable = false;
        this.lampGroundPools.freezeWorldMatrix();
        this.lampGroundPools.setEnabled(false);
        this.lampGroundPools.parent = this.root;
      }
    }
    if (haloPlanes.length > 0) {
      this.lampHaloMesh = Mesh.MergeMeshes(haloPlanes, true, true, undefined, false, false);
      if (this.lampHaloMesh) {
        this.lampHaloMesh.name = 'pg-merged-lamp-halos';
        this.lampHaloMesh.material = this.lampHaloMat;
        this.lampHaloMesh.isPickable = false;
        this.lampHaloMesh.freezeWorldMatrix();
        this.lampHaloMesh.setEnabled(false);
        this.lampHaloMesh.parent = this.root;
      }
    }

    // 2 bright high-range pooled streetlamp PointLights that follow the player to the 2 closest poles!
    // Keeps WebGL2 light count lean while lighting EVERY street & sidewalk strongly wherever you walk/drive!
    for (let i = 0; i < 2; i++) {
      const pl = new PointLight(`pg-street-light-${i}`, new Vector3(-6, 12.2, 11 + i * 16), scene);
      pl.diffuse = new Color3(1.0, 0.85, 0.52);
      pl.specular = new Color3(0.6, 0.48, 0.28);
      pl.intensity = 0.0; // turns on automatically whenever sun is absent/low
      pl.range = 34;
      this.lampLights.push(pl);
    }

    // Crisp blue Brazilian street-name plaques mounted at main corners!
    const streetSigns: Array<{ x: number; z: number; rotY: number; line1: string; line2: string }> = [
      { x: -1.8, z: 16.5, rotY: 0, line1: 'R. das Acácias', line2: 'CEP 00120-045' },
      { x: -1.8, z: 43.2, rotY: Math.PI / 2, line1: 'R. das Bromélias', line2: 'ESQUINA' },
      { x: -1.8, z: -42.5, rotY: 0, line1: 'Av. do Sol Poente', line2: 'AVENIDA' },
      { x: 34.0, z: 15.8, rotY: -Math.PI / 2, line1: 'Av. Horizonte Central', line2: 'PRINCIPAL' },
      { x: 34.0, z: -42.5, rotY: 0, line1: 'Av. Horizonte Central', line2: 'PRAÇA CENTRAL' },
      { x: -58.5, z: -42.2, rotY: 0, line1: 'R. do Ipê Amarelo', line2: 'ESCOLA EMEF' },
      { x: 78.8, z: 42.8, rotY: Math.PI / 2, line1: 'R. das Gaivotas', line2: 'BAIRRO' },
    ];
    const signPostMat = new StandardMaterial('pg-sign-post', scene);
    signPostMat.diffuseColor = new Color3(0.32, 0.34, 0.36);

    signPostMat.freeze();

    streetSigns.forEach((s, idx) => {
      const post = MeshBuilder.CreateCylinder(`street-post-${idx}`, { height: 3.1, diameter: 0.09, tessellation: 6 }, scene);
      post.position.set(s.x, baseY + 1.55, s.z);
      post.material = signPostMat;
      post.parent = this.root;
      post.isPickable = false;
      post.freezeWorldMatrix();

      const boardMat = new StandardMaterial(`street-sign-mat-${idx}`, scene);
      const tex = makeStreetSignTexture(scene, s.line1, s.line2);
      boardMat.diffuseTexture = tex;
      boardMat.specularColor = Color3.Black();
      boardMat.emissiveColor = new Color3(0.08, 0.12, 0.18);
      boardMat.freeze();

      const board = MeshBuilder.CreateBox(`street-sign-board-${idx}`, { width: 1.55, height: 0.56, depth: 0.06 }, scene);
      board.position.set(s.x, baseY + 2.95, s.z);
      board.rotation.y = s.rotY;
      board.material = boardMat;
      board.parent = this.root;
      board.isPickable = false;
      board.freezeWorldMatrix();
    });
  }

  public setTimeOfDay(isNight: boolean, isSunset: boolean): void {
    if (this.disposed) return;
    this.isNight = isNight;
    this.isSunset = isSunset;
    if (isNight) {
      this.lampBulbMat.emissiveColor = new Color3(1.0, 0.88, 0.52);
      this.lampGroundMat.alpha = 0.72;
      this.lampHaloMat.alpha = 0.14;
      this.lampGroundPools?.setEnabled(true);
      this.lampHaloMesh?.setEnabled(true);
      this.lampLights.forEach((l) => {
        l.intensity = 5.2;
      });
    } else if (isSunset) {
      this.lampBulbMat.emissiveColor = new Color3(0.98, 0.76, 0.36);
      this.lampGroundMat.alpha = 0.38;
      this.lampHaloMat.alpha = 0.07;
      this.lampGroundPools?.setEnabled(true);
      this.lampHaloMesh?.setEnabled(true);
      this.lampLights.forEach((l) => {
        l.intensity = 2.4;
      });
    } else {
      this.lampBulbMat.emissiveColor = new Color3(0.28, 0.25, 0.18);
      this.lampGroundMat.alpha = 0;
      this.lampHaloMat.alpha = 0;
      this.lampGroundPools?.setEnabled(false);
      this.lampHaloMesh?.setEnabled(false);
      this.lampLights.forEach((l) => {
        l.intensity = 0.0;
      });
    }
    this.lightSnapThrottle = 1.0;
  }

  public update(dt: number, playerPos: Vector3): void {
    if (this.disposed || (!this.isNight && !this.isSunset) || this.lampHeads.length === 0) return;
    this.lightSnapThrottle += dt;
    if (this.lightSnapThrottle < 0.35) return;
    this.lightSnapThrottle = 0;

    // Move the 2 bright high-range PointLights to the 2 closest streetlamp heads around the player
    let b1 = -1;
    let d1 = Infinity;
    let b2 = -1;
    let d2 = Infinity;
    for (let i = 0; i < this.lampHeads.length; i++) {
      const h = this.lampHeads[i];
      const dx = h.x - playerPos.x;
      const dz = h.z - playerPos.z;
      const d2Sq = dx * dx + dz * dz;
      if (d2Sq < d1) {
        d2 = d1;
        b2 = b1;
        d1 = d2Sq;
        b1 = i;
      } else if (d2Sq < d2) {
        d2 = d2Sq;
        b2 = i;
      }
    }
    const picks = [b1, b2];
    for (let i = 0; i < this.lampLights.length; i++) {
      const idx = picks[i];
      if (idx >= 0) {
        const h = this.lampHeads[idx];
        this.lampLights[i].position.set(h.x, h.y - 0.35, h.z);
      }
    }
  }

  public getPoleCollidersInBox(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number
  ): AABB[] {
    if (this.disposed || this.poleColliders.length === 0) return [];
    const hits: AABB[] = [];
    for (let i = 0; i < this.poleColliders.length; i++) {
      const c = this.poleColliders[i];
      if (
        minX < c.maxX &&
        maxX > c.minX &&
        minY < c.maxY &&
        maxY > c.minY &&
        minZ < c.maxZ &&
        maxZ > c.minZ
      ) {
        hits.push(c);
      }
    }
    return hits;
  }

  public getPolePositions(): Array<{ x: number; z: number; r: number }> {
    return this.disposed ? [] : this.polePositions;
  }

  public dispose(): void {
    this.disposed = true;
    this.poleColliders = [];
    this.polePositions = [];
    this.lampLights.forEach((l) => l.dispose());
    this.lampLights = [];
    this.lampTex.dispose();
    this.root.dispose(false, true);
  }
}
