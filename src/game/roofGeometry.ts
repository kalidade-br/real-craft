import {
  BlockFaceOverrides,
  BlockRotation,
  BoxFaceUVs,
  emitQuad,
  emitSubBox,
  MeshBuffers,
} from './shapes';

export interface ColonialRoofNeighbors {
  /** Low edge (-Z local) connects to a roof block */
  hasLowerNeighbor: boolean;
  /** High edge (+Z local) connects to a roof block going same direction */
  hasUpperNeighbor: boolean;
  /** High edge (+Z local) meets an opposite roof slope -> emit ridge cap (cumeeira) */
  hasRidgeAtHighEdge: boolean;
  /** Left side (-X local) has no neighboring roof block -> emit gable bargeboard */
  openLeft: boolean;
  /** Right side (+X local) has no neighboring roof block -> emit gable bargeboard */
  openRight: boolean;
  /** Emit a heavy horizontal purlin beam (terça/viga) underneath this block */
  hasPurlin: boolean;
  /** Emit an exact diagonal sloped wall seal directly underneath the rafters */
  wallSealMode: 'none' | 'full' | 'thin_parallel' | 'thin_cross_low' | 'thin_cross_high';
  /** Optional plaster/paint overrides inherited from the wall below */
  wallFaceOverrides?: BlockFaceOverrides;
  /** Optional custom wood tint variation */
  timberShade?: number;
  /** True for outer low eave overhang row */
  isEave?: boolean;
  /** True for outer high back eave overhang row */
  isHighEave?: boolean;
}

export interface RoofMaterialUVs {
  tileTop: BoxFaceUVs;
  tileUnder: BoxFaceUVs;
  ridgeCap: BoxFaceUVs;
  timber: BoxFaceUVs;
  timberEnd: BoxFaceUVs;
  plaster: BoxFaceUVs;
}

type Vec3 = [number, number, number];

/**
 * Emits a true angled rectangular beam aligned to the roof slope y(z) = y0 + (y1 - y0) * z.
 * Offset d0..d1 is measured perpendicular to the slope surface.
 */
function emitSlopedPrism(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  y0: number,
  y1: number,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  d0: number,
  d1: number,
  topFace: [number, number, number, number],
  bottomFace: [number, number, number, number],
  sideFace: [number, number, number, number],
  endFace: [number, number, number, number],
  tint = 1.0,
  faceOverrides?: BlockFaceOverrides
): void {
  const dy = y1 - y0;
  const slopeLen = Math.hypot(1, dy);
  const nyUp = 1 / slopeLen;
  const nzUp = -dy / slopeLen;
  const nyFwd = dy / slopeLen;
  const nzFwd = 1 / slopeLen;

  const pt = (x: number, z: number, d: number): Vec3 => [
    x,
    y0 + dy * z + nyUp * d,
    z + nzUp * d,
  ];

  const p000 = pt(x0, z0, d0);
  const p001 = pt(x0, z0, d1);
  const p010 = pt(x0, z1, d0);
  const p011 = pt(x0, z1, d1);
  const p100 = pt(x1, z0, d0);
  const p101 = pt(x1, z0, d1);
  const p110 = pt(x1, z1, d0);
  const p111 = pt(x1, z1, d1);

  emitQuad(buf, wx, wy, wz, rot, [p001, p011, p111, p101], [0, nyUp, nzUp], topFace, false, tint, faceOverrides);
  emitQuad(buf, wx, wy, wz, rot, [p010, p000, p100, p110], [0, -nyUp, -nzUp], bottomFace, false, tint * 0.94, faceOverrides);
  emitQuad(buf, wx, wy, wz, rot, [p000, p001, p101, p100], [0, -nyFwd, -nzFwd], endFace, false, tint * 0.90, faceOverrides);
  emitQuad(buf, wx, wy, wz, rot, [p110, p111, p011, p010], [0, nyFwd, nzFwd], endFace, false, tint * 0.90, faceOverrides);
  emitQuad(buf, wx, wy, wz, rot, [p100, p101, p111, p110], [1, 0, 0], sideFace, false, tint * 0.96, faceOverrides);
  emitQuad(buf, wx, wy, wz, rot, [p010, p011, p001, p000], [-1, 0, 0], sideFace, false, tint * 0.96, faceOverrides);
}

/**
 * Emits an exact thin or full plastered wall wedge rising cleanly from y = 0 up to the diagonal
 * roof plane y(z) = y0 + (y1 - y0) * z (matching the exact wall thickness 0.37..0.63!).
 */
export function emitSlopedWallWedge(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  y0: number,
  y1: number,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  plaster: BoxFaceUVs,
  faceOverrides?: BlockFaceOverrides
): void {
  const dy = y1 - y0;
  const h0 = Math.max(0, y0 + dy * z0);
  const h1 = Math.max(0, y0 + dy * z1);
  if (h0 < 0.005 && h1 < 0.005) return;

  const slopeLen = Math.hypot(1, dy);
  const nyUp = 1 / slopeLen;
  const nzUp = -dy / slopeLen;

  const pL0: Vec3 = [x0, 0, z0];
  const pL1: Vec3 = [x0, h0, z0];
  const pL2: Vec3 = [x0, h1, z1];
  const pL3: Vec3 = [x0, 0, z1];

  const pR0: Vec3 = [x1, 0, z0];
  const pR1: Vec3 = [x1, h0, z0];
  const pR2: Vec3 = [x1, h1, z1];
  const pR3: Vec3 = [x1, 0, z1];

  // Right side (+X)
  emitQuad(buf, wx, wy, wz, rot, [pR0, pR1, pR2, pR3], [1, 0, 0], plaster.side, false, 1.0, faceOverrides);
  // Left side (-X)
  emitQuad(buf, wx, wy, wz, rot, [pL3, pL2, pL1, pL0], [-1, 0, 0], plaster.side, false, 1.0, faceOverrides);
  // Top sloped cap
  emitQuad(buf, wx, wy, wz, rot, [pL1, pL2, pR2, pR1], [0, nyUp, nzUp], plaster.top, false, 0.96, faceOverrides);
  // Bottom
  emitQuad(buf, wx, wy, wz, rot, [pL3, pL0, pR0, pR3], [0, -1, 0], plaster.bottom, false, 0.92, faceOverrides);
  // High back face (+Z)
  if (h1 > 0.005) {
    emitQuad(buf, wx, wy, wz, rot, [pR3, pR2, pL2, pL3], [0, 0, 1], plaster.side, false, 0.98, faceOverrides);
  }
  // Low front face (-Z)
  if (h0 > 0.005) {
    emitQuad(buf, wx, wy, wz, rot, [pL0, pL1, pR1, pR0], [0, 0, -1], plaster.side, false, 0.98, faceOverrides);
  }
}

/**
 * Emits a slim, photorealistic Brazilian colonial clay roof slope with exposed hardwood framing:
 * - Occasional heavy main purlin beam (terça/viga) spanning perpendicularly underneath rafters
 * - Evenly spaced slender rafters (caibros) running cleanly up the slope
 * - Crisp thin battens (ripas) perpendicular to rafters forming the iconic rectangular grid
 * - Curved 3D colonial clay barrel tiles (canais e capas) resting right on top of the ripas
 * - Subtle hairline daylight slits between select channel tiles matching the photo
 * - Automatic eave fascia (testeira), gable bargeboards, ridge cap, and exact diagonal wall seal
 */
export function emitColonialRoofSlope(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  y0: number,
  y1: number,
  mats: RoofMaterialUVs,
  n: ColonialRoofNeighbors,
  faceOverrides?: BlockFaceOverrides
): void {
  const timberTint = n.timberShade ?? 1.0;
  const lowZ = n.isEave ? -0.14 : -0.004;
  const highZ = n.isHighEave ? 1.14 : 1.004;

  // 1. Heavy main purlin beam (terça/viga) running perpendicularly underneath the rafters
  if (n.hasPurlin) {
    emitSlopedPrism(
      buf, wx, wy, wz, rot, y0, y1,
      0.0, 1.0,
      0.38, 0.54,
      -0.23, -0.095,
      mats.timber.top, mats.timber.bottom, mats.timber.side, mats.timber.side,
      timberTint * 0.96
    );
  }

  // 2. Slender rafters (caibros) running cleanly up the slope (3 per block -> authentic tight grid)
  const rafterCenters = [0.166, 0.5, 0.834];
  const rafterHalfW = 0.032;
  for (const rc of rafterCenters) {
    emitSlopedPrism(
      buf, wx, wy, wz, rot, y0, y1,
      rc - rafterHalfW, rc + rafterHalfW,
      lowZ, highZ,
      -0.098, -0.036,
      mats.timber.top, mats.timber.bottom, mats.timber.side, mats.timberEnd.front,
      timberTint * 0.98
    );
  }

  // 3. Thin Battens (ripas) perpendicular to rafters directly underneath clay tiles (4 per block)
  const battenZs = [0.125, 0.375, 0.625, 0.875];
  const battenHalfZ = 0.020;
  for (const bz of battenZs) {
    emitSlopedPrism(
      buf, wx, wy, wz, rot, y0, y1,
      0.0, 1.0,
      bz - battenHalfZ, bz + battenHalfZ,
      -0.036, -0.010,
      mats.timber.top, mats.timber.bottom, mats.timber.side, mats.timberEnd.side,
      timberTint * 1.02
    );
  }

  // 4. Outer low eave fascia (testeira) sealing the front overhang edge
  if (n.isEave) {
    emitSlopedPrism(
      buf, wx, wy, wz, rot, y0, y1,
      -0.005, 1.005,
      lowZ - 0.028, lowZ + 0.012,
      -0.125, 0.035,
      mats.timber.top, mats.timber.bottom, mats.timber.side, mats.timber.side,
      timberTint * 0.92
    );
  }

  // 5. Outer high back eave fascia (testeira superior)
  if (n.isHighEave) {
    emitSlopedPrism(
      buf, wx, wy, wz, rot, y0, y1,
      -0.005, 1.005,
      highZ - 0.012, highZ + 0.028,
      -0.125, 0.055,
      mats.timber.top, mats.timber.bottom, mats.timber.side, mats.timber.side,
      timberTint * 0.92
    );
  }

  // 6. Gable Bargeboard Fascia (testeira lateral) on open left/right outer roof edges
  if (n.openLeft) {
    emitSlopedPrism(
      buf, wx, wy, wz, rot, y0, y1,
      -0.02, 0.038,
      lowZ - (n.isEave ? 0.028 : 0), highZ + (n.isHighEave ? 0.028 : 0),
      -0.125, 0.08,
      mats.timber.top, mats.timber.bottom, mats.timber.side, mats.timberEnd.front,
      timberTint * 0.90
    );
  }
  if (n.openRight) {
    emitSlopedPrism(
      buf, wx, wy, wz, rot, y0, y1,
      0.962, 1.02,
      lowZ - (n.isEave ? 0.028 : 0), highZ + (n.isHighEave ? 0.028 : 0),
      -0.125, 0.08,
      mats.timber.top, mats.timber.bottom, mats.timber.side, mats.timberEnd.front,
      timberTint * 0.90
    );
  }

  // 7. Colonial Clay Roof Tiles (Telhas Cerâmicas — Canais e Capas)
  const cols = 4;
  const colW = 1 / cols;
  const courses: [number, number, number][] = [
    [lowZ - (n.isEave ? 0.02 : 0.006), 0.54, 0.0],
    [0.48, highZ + (n.isHighEave ? 0.02 : 0.006), 0.015],
  ];

  for (let rowIdx = 0; rowIdx < courses.length; rowIdx++) {
    const [cz0, cz1, zLift] = courses[rowIdx];
    for (let c = 0; c < cols; c++) {
      const cx0 = c * colW;
      const cx1 = cx0 + colW;
      // Subtle hairline slits matching the reference photo's faint daylight specks
      const leftSlit = (c === 1 && rowIdx === 0) || (c === 3 && rowIdx === 1) ? 0.008 : 0.0;
      const rightSlit = (c === 2 && rowIdx === 1) || (c === 0 && rowIdx === 0) ? 0.007 : 0.0;
      const tileTone = 0.96 + (((wx * 7 + wz * 13 + c * 5 + rowIdx * 3) & 3) * 0.025);

      emitSlopedPrism(
        buf, wx, wy, wz, rot, y0, y1,
        cx0 + leftSlit, cx1 - rightSlit,
        cz0, cz1,
        -0.010 + zLift * 0.5, 0.024 + zLift * 0.5,
        mats.tileTop.top, mats.tileUnder.bottom, mats.tileUnder.side, mats.tileTop.front,
        tileTone,
        faceOverrides
      );
    }

    for (let k = 0; k <= cols; k++) {
      const seamX = k * colW;
      const halfCap = 0.054;
      const bx0 = Math.max(-0.005, seamX - halfCap);
      const bx1 = Math.min(1.005, seamX + halfCap);
      if (bx1 - bx0 < 0.02) continue;

      const capTone = 0.94 + (((wx * 3 + wz * 11 + k * 7 + rowIdx * 2) & 3) * 0.03);
      emitSlopedPrism(
        buf, wx, wy, wz, rot, y0, y1,
        bx0, bx1,
        cz0 - (n.isEave && rowIdx === 0 ? 0.012 : 0.0), cz1,
        0.020 + zLift * 0.5, 0.064 + zLift * 0.5,
        mats.tileTop.top, mats.tileUnder.bottom, mats.tileTop.side, mats.tileTop.front,
        capTone,
        faceOverrides
      );
      const crestHalf = Math.min(0.030, (bx1 - bx0) * 0.42);
      const midX = (bx0 + bx1) * 0.5;
      emitSlopedPrism(
        buf, wx, wy, wz, rot, y0, y1,
        midX - crestHalf, midX + crestHalf,
        cz0 - (n.isEave && rowIdx === 0 ? 0.012 : 0.0), cz1,
        0.062 + zLift * 0.5, 0.086 + zLift * 0.5,
        mats.tileTop.top, mats.tileUnder.bottom, mats.tileTop.side, mats.tileTop.front,
        capTone * 1.04,
        faceOverrides
      );
    }
  }

  // 8. Automatic Ridge Cap (Cumeeira Colonial) when opposite slopes meet at z = 1
  if (n.hasRidgeAtHighEdge) {
    emitSubBox(
      buf, wx, wy, wz, rot,
      0.0, y1 - 0.20, 0.88,
      1.0, y1 + 0.02, 1.0,
      mats.timber, false, timberTint * 0.9
    );
    emitSubBox(
      buf, wx, wy, wz, rot,
      0.0, y1 + 0.02, 0.80,
      1.0, y1 + 0.14, 1.005,
      mats.ridgeCap, false, 1.02
    );
    emitSubBox(
      buf, wx, wy, wz, rot,
      0.0, y1 + 0.13, 0.88,
      1.0, y1 + 0.21, 1.005,
      mats.ridgeCap, false, 1.06
    );
  }

  // 9. Exact Diagonal Thin/Full Wall Seal straight into the bottom of the rafters!
  if (n.wallSealMode !== 'none') {
    const wOv = n.wallFaceOverrides;
    if (n.wallSealMode === 'full') {
      emitSlopedWallWedge(buf, wx, wy, wz, rot, y0, y1, 0.0, 1.0, 0.0, 1.0, mats.plaster, wOv);
    } else if (n.wallSealMode === 'thin_parallel') {
      // Side gable wall running parallel to the slope (e.g. x = -43, -37, -29, -17)
      emitSlopedWallWedge(buf, wx, wy, wz, rot, y0, y1, 0.37, 0.63, 0.0, 1.0, mats.plaster, wOv);
    } else if (n.wallSealMode === 'thin_cross_low' || n.wallSealMode === 'thin_cross_high') {
      // Front/back wall running perpendicular across the slope (e.g. z = 5, z = 7, z = 16)
      emitSlopedWallWedge(buf, wx, wy, wz, rot, y0, y1, 0.0, 1.0, 0.37, 0.63, mats.plaster, wOv);
    }
  }
}

/**
 * Standalone curved terracotta ridge cap block (Cumeeira Colonial).
 */
export function emitRidgeTileBlock(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  mats: RoofMaterialUVs
): void {
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.0, 0.38, 1.0, 0.18, 0.62, mats.timber, false, 0.92);
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.08, 0.12, 1.0, 0.22, 0.88, mats.ridgeCap, false, 0.98);
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.21, 0.26, 1.0, 0.33, 0.74, mats.ridgeCap, false, 1.02);
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.32, 0.36, 1.0, 0.40, 0.64, mats.ridgeCap, false, 1.06);
}

/**
 * Standalone exposed roof timber framing block (terça + caibros + ripas grid).
 */
export function emitRoofStructureBlock(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  mats: RoofMaterialUVs,
  hasCrossPurlin: boolean
): void {
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.56, 0.40, 1.0, 0.76, 0.60, mats.timber, false, 0.94);
  if (hasCrossPurlin) {
    emitSubBox(buf, wx, wy, wz, rot, 0.40, 0.56, 0.0, 0.60, 0.76, 1.0, mats.timber, false, 0.94);
  }
  for (const rc of [0.166, 0.5, 0.834]) {
    emitSubBox(buf, wx, wy, wz, rot, rc - 0.032, 0.76, 0.0, rc + 0.032, 0.88, 1.0, mats.timber, false, 1.0);
  }
  for (const bz of [0.125, 0.375, 0.625, 0.875]) {
    emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.88, bz - 0.020, 1.0, 0.95, bz + 0.020, mats.timber, false, 1.04);
  }
}

/**
 * Standalone thin or full plastered white gable/wall ramp block (Rampa de Parede)
 * matching exact 0.26m wall thickness or full block width!
 */
export function emitGableWedgeBlock(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  y0: number,
  y1: number,
  wallMode: 'full' | 'thin' | 'thin_cross',
  mats: RoofMaterialUVs,
  faceOverrides?: BlockFaceOverrides
): void {
  if (wallMode === 'thin_cross') {
    emitSlopedWallWedge(buf, wx, wy, wz, rot, y0, y1, 0.0, 1.0, 0.37, 0.63, mats.plaster, faceOverrides);
  } else if (wallMode === 'thin') {
    emitSlopedWallWedge(buf, wx, wy, wz, rot, y0, y1, 0.37, 0.63, 0.0, 1.0, mats.plaster, faceOverrides);
  } else {
    emitSlopedWallWedge(buf, wx, wy, wz, rot, y0, y1, 0.0, 1.0, 0.0, 1.0, mats.plaster, faceOverrides);
  }
}
