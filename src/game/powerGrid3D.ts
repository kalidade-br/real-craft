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
import { getTownSidewalkCells } from './town';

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
  ctx.fillText('MÁRIO ANDREAZZA • BAYEUX - PB', 256, 160);
  tex.update();
  return tex;
}

export class PowerGrid3D {
  private root: TransformNode;
  private lampBulbMat: StandardMaterial;
  private lampLights: PointLight[] = [];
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
    this.lampBulbMat.diffuseColor = new Color3(1.0, 0.92, 0.72);
    this.lampBulbMat.emissiveColor = new Color3(0.35, 0.30, 0.18);
    this.lampBulbMat.specularColor = Color3.Black();

    const baseY = 6.0; // Top of ground voxel block y=5

    // Collect poles grouped by street so wires connect cleanly pole-to-pole
    const poles: PoleSpec[] = [];
    const poleZs = [-104, -84, -64, -42, -24, -8, 8, 24, 42, 64, 84, 104];

    // 1. Rua Manoel Francisco (alternating concrete poles matching user's Street View!)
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
        group: 'manoel',
      });
    }

    // 2. Av. Mário Andreazza (tall central median poles with DOUBLE cobra-head lamps!)
    for (const pz of poleZs) {
      if (Math.abs(pz - -47) <= 4 || Math.abs(pz - 47) <= 4 || Math.abs(pz - -92) <= 4 || Math.abs(pz - 91) <= 4) {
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
        group: 'mario',
      });
    }

    // 3. Rua dos Anjos, Rua São João Batista (curved!), Rua Chico Mendes
    for (const [rx, group, dir] of [
      [78.5, 'anjos', 1],
      [-58.5, 'saojoao', 1],
      [-97.5, 'chico', 1],
    ] as Array<[number, string, number]>) {
      for (let pz = -104; pz <= 104; pz += 26) {
        const effectiveX = group === 'saojoao' && pz >= -4 ? -68.5 : rx;
        poles.push({
          x: effectiveX,
          z: pz + 0.5,
          height: 9.0,
          armAxis: 'X',
          lampDirX: dir,
          lampDirZ: 0,
          transformer: pz === 0 && group === 'anjos',
          group,
        });
      }
    }

    // 4. Cross streets: Av. Vereador Genival Guedes & Rua Severina Alexandre
    const crossXs = [-104, -78, -50, -24, 0, 24, 50, 78, 104];
    for (const [cz, group, dz] of [
      [-52.5, 'genival', 1],
      [42.5, 'severina', -1],
    ] as Array<[number, string, number]>) {
      for (const px of crossXs) {
        poles.push({
          x: px + 0.5,
          z: cz,
          height: 8.8,
          armAxis: 'Z',
          lampDirX: 0,
          lampDirZ: dz,
          transformer: px === 0 && group === 'genival',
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
      addBox(housingMeshes, 'pg-lamp-head', hw, 0.16, hd, tipX + dirX * 0.18, yStart + 0.82, tipZ + dirZ * 0.18);
      addBox(bulbMeshes, 'pg-lamp-bulb', hw * 0.78, 0.06, hd * 0.78, tipX + dirX * 0.18, yStart + 0.73, tipZ + dirZ * 0.18);
    };

    const groups = new Map<string, PoleSpec[]>();

    for (const p of poles) {
      if (!groups.has(p.group)) groups.set(p.group, []);
      groups.get(p.group)!.push(p);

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

      // Authentic sagging house service drops (ramais de entrada!) on Rua Manoel Francisco
      if (groupName === 'manoel') {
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

    // Extra dramatic street-crossing distribution cables at major intersections (just like Bayeux-PB!)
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
    // Z roads: Manoel Francisco [-9,-3), Av. Mário Andreazza [35,47), dos Anjos [80,87), Chico Mendes [-96,-89)
    // X roads: Luiz Gonzaga [-96,-89), Genival Guedes [-51,-43), Travessa Santa Luzia [16,21) for x in [-3,35),
    //          Severina Alexandre [44,51), Margarida Maria Alves [89,96)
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

    // Av. Mário Andreazza (x: 35..47, center = 41.0): double solid yellow centerlines + crisp white edge lines
    for (let z = -112; z <= 112; z += 4) {
      if (isCrossZ(z, 41.0)) continue;
      addMark(yellowMarkings, 0.18, 3.6, 40.7, z);
      addMark(yellowMarkings, 0.18, 3.6, 41.3, z);
      addMark(whiteMarkings, 0.16, 3.6, 35.25, z);
      addMark(whiteMarkings, 0.16, 3.6, 46.75, z);
    }

    // Av. Vereador Genival Guedes (z: -51..-43, center = -47.0): dashed yellow centerline + white edges
    for (let x = -112; x <= 112; x += 6) {
      if (isCrossX(x)) continue;
      addMark(yellowMarkings, 3.0, 0.22, x, -47.0);
      addMark(whiteMarkings, 5.4, 0.16, x, -50.75);
      addMark(whiteMarkings, 5.4, 0.16, x, -43.25);
    }

    // Rua Severina Alexandre (z: 44..51, center = 47.5): dashed yellow centerline + white edges
    for (let x = -112; x <= 112; x += 6) {
      if (isCrossX(x)) continue;
      addMark(yellowMarkings, 2.8, 0.2, x, 47.5);
      addMark(whiteMarkings, 5.2, 0.16, x, 44.25);
      addMark(whiteMarkings, 5.2, 0.16, x, 50.75);
    }

    // Travessa Santa Luzia (x: -3..35, z: 16..21, center = 18.5)
    for (let x = 0; x <= 32; x += 6) {
      addMark(yellowMarkings, 2.6, 0.18, x, 18.5);
    }

    // Rua Compositor Luiz Gonzaga & Rua Margarida Maria Alves
    for (const rz of [-92.5, 92.5]) {
      for (let x = -112; x <= 112; x += 6) {
        if (isCrossX(x)) continue;
        addMark(yellowMarkings, 2.6, 0.18, x, rz);
      }
    }

    // Rua Manoel Francisco (x: -9..-3, center = -6.0): crisp dashed centerline
    for (let z = -110; z <= 110; z += 6) {
      if (isCrossZ(z, -6.0)) continue;
      addMark(yellowMarkings, 0.18, 2.6, -6.0, z);
    }

    // Rua dos Anjos (center = 83.5) & Rua Chico Mendes (center = -92.5)
    for (const rx of [83.5, -92.5]) {
      for (let z = -110; z <= 110; z += 6) {
        if (isCrossZ(z)) continue;
        addMark(yellowMarkings, 0.18, 2.6, rx, z);
      }
    }

    // Rua São João Batista (curved!)
    for (let z = -110; z <= -4; z += 6) {
      if (isCrossZ(z)) continue;
      addMark(yellowMarkings, 0.18, 2.6, -54.0, z);
    }
    for (let z = 6; z <= 110; z += 6) {
      if (isCrossZ(z)) continue;
      addMark(yellowMarkings, 0.18, 2.6, -64.0, z);
    }

    // Crisp flat white zebra crosswalks strictly ON asphalt approach lanes aligned to sidewalk edges!
    // Av. Mário Andreazza (x: 35..47) approaching Genival Guedes (-51..-43) & Severina Alexandre (44..51)
    for (const cz of [-52.2, -41.8, 42.8, 52.2]) {
      for (let x = 36.0; x <= 46.0; x += 1.25) {
        addMark(whiteMarkings, 0.62, 1.8, x, cz);
      }
    }
    // Cross-street zebra stripes on Genival Guedes (-51..-43) & Severina Alexandre (44..51) approaching Av. Mário Andreazza
    for (const cx of [33.8, 48.2]) {
      for (let z = -50.2; z <= -43.8; z += 1.2) addMark(whiteMarkings, 1.8, 0.58, cx, z);
      for (let z = 44.8; z <= 50.2; z += 1.2) addMark(whiteMarkings, 1.8, 0.58, cx, z);
    }
    // Rua Manoel Francisco (x: -9..-3) approaching Genival Guedes, Severina Alexandre, and Travessa Santa Luzia
    for (const cz of [-52.2, -41.8, 42.8, 52.2]) {
      for (let x = -8.3; x <= -3.7; x += 1.1) addMark(whiteMarkings, 0.54, 1.6, x, cz);
    }
    for (const cx of [-2.0, 33.8]) {
      for (let z = 16.7; z <= 20.3; z += 1.1) addMark(whiteMarkings, 1.6, 0.54, cx, z);
    }
    // Rua Manoel Francisco zebra crosswalks flanking Travessa Santa Luzia (near user's house!)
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

    // Key warm streetlamps lighting pools (kept lean so WebGL2 shader light limit stays happy!)
    const lightSpots: Array<[number, number, number]> = [
      [-6, 12.2, 11],
      [41, 14.2, 8],
      [41, 14.2, -24],
    ];
    lightSpots.forEach(([lx, ly, lz], i) => {
      const pl = new PointLight(`pg-street-light-${i}`, new Vector3(lx, ly, lz), scene);
      pl.diffuse = new Color3(1.0, 0.85, 0.62);
      pl.intensity = 0.0; // turns on automatically at sunset/night
      pl.range = 24;
      this.lampLights.push(pl);
    });

    // Crisp blue Brazilian street-name plaques mounted at main corners!
    const streetSigns: Array<{ x: number; z: number; rotY: number; line1: string; line2: string }> = [
      { x: -1.8, z: 16.5, rotY: 0, line1: 'R. Manoel Francisco', line2: 'CEP 58112-328' },
      { x: -1.8, z: 43.2, rotY: Math.PI / 2, line1: 'R. Severina Alexandre', line2: 'ESQUINA' },
      { x: -1.8, z: -42.5, rotY: 0, line1: 'Av. Ver. Genival Guedes', line2: 'AVENIDA' },
      { x: 34.0, z: 15.8, rotY: -Math.PI / 2, line1: 'Av. Mário Andreazza', line2: 'PRINCIPAL' },
      { x: 34.0, z: -42.5, rotY: 0, line1: 'Av. Mário Andreazza', line2: 'PRAÇA CENTRAL' },
      { x: -58.5, z: -42.2, rotY: 0, line1: 'R. São João Batista', line2: 'ESCOLA EMEF' },
      { x: 78.8, z: 42.8, rotY: Math.PI / 2, line1: 'R. dos Anjos', line2: 'BAIRRO' },
    ];
    const signPostMat = new StandardMaterial('pg-sign-post', scene);
    signPostMat.diffuseColor = new Color3(0.32, 0.34, 0.36);

    streetSigns.forEach((s, idx) => {
      const post = MeshBuilder.CreateCylinder(`street-post-${idx}`, { height: 3.1, diameter: 0.09, tessellation: 6 }, scene);
      post.position.set(s.x, baseY + 1.55, s.z);
      post.material = signPostMat;
      post.parent = this.root;
      post.isPickable = false;

      const boardMat = new StandardMaterial(`street-sign-mat-${idx}`, scene);
      const tex = makeStreetSignTexture(scene, s.line1, s.line2);
      boardMat.diffuseTexture = tex;
      boardMat.specularColor = Color3.Black();
      boardMat.emissiveColor = new Color3(0.08, 0.12, 0.18);

      const board = MeshBuilder.CreateBox(`street-sign-board-${idx}`, { width: 1.55, height: 0.56, depth: 0.06 }, scene);
      board.position.set(s.x, baseY + 2.95, s.z);
      board.rotation.y = s.rotY;
      board.material = boardMat;
      board.parent = this.root;
      board.isPickable = false;
    });
  }

  public setTimeOfDay(isNight: boolean, isSunset: boolean): void {
    if (this.disposed) return;
    if (isNight) {
      this.lampBulbMat.emissiveColor = new Color3(1.0, 0.88, 0.52);
      this.lampLights.forEach((l) => {
        l.intensity = 1.65;
      });
    } else if (isSunset) {
      this.lampBulbMat.emissiveColor = new Color3(0.95, 0.72, 0.36);
      this.lampLights.forEach((l) => {
        l.intensity = 0.85;
      });
    } else {
      this.lampBulbMat.emissiveColor = new Color3(0.28, 0.25, 0.18);
      this.lampLights.forEach((l) => {
        l.intensity = 0.0;
      });
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.lampLights.forEach((l) => l.dispose());
    this.lampLights = [];
    this.root.dispose(false, true);
  }
}
