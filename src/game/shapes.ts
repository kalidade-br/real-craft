export const BlockShape = {
  FULL: 0,
  RAMP: 1,
  CORNER_RAMP: 2,
  STAIRS: 3,
  WALL_EDGE: 4,
  WALL_CENTER: 5,
  SLAB_BOTTOM: 6,
  SLAB_TOP: 7,
  PILLAR: 8,
  BEAM: 9,
  ROOF_TIMBER: 10,
  ROOF_RIDGE: 11,
  THIN_RAMP: 12,
  BONECA: 13,
} as const;

export type BlockShapeType = (typeof BlockShape)[keyof typeof BlockShape];
export type BlockRotation = 0 | 1 | 2 | 3;
export type WallAlignment = 'center' | 'front' | 'back';
export type NibSide = 'left' | 'right' | 'both';
export type NibSizeIndex = 0 | 1 | 2 | 3;

export const NIB_SIZE_OPTIONS: { id: NibSizeIndex; label: string; width: number; bothWidth: number }[] = [
  { id: 0, label: '15cm', width: 0.16, bothWidth: 0.16 },
  { id: 1, label: '1/4', width: 0.25, bothWidth: 0.25 },
  { id: 2, label: '1/2', width: 0.50, bothWidth: 0.35 },
  { id: 3, label: '3/4', width: 0.75, bothWidth: 0.42 },
];

export const FaceDir = {
  TOP: 0,    // +Y
  BOTTOM: 1, // -Y
  NORTH: 2,  // +Z
  SOUTH: 3,  // -Z
  EAST: 4,   // +X
  WEST: 5,   // -X
} as const;

export type FaceDirection = (typeof FaceDir)[keyof typeof FaceDir];

export const FACE_DIR_LABELS: Record<FaceDirection, string> = {
  [FaceDir.TOP]: 'Cima',
  [FaceDir.BOTTOM]: 'Baixo',
  [FaceDir.NORTH]: 'Fundo (+Z)',
  [FaceDir.SOUTH]: 'Frente (-Z)',
  [FaceDir.EAST]: 'Direita (+X)',
  [FaceDir.WEST]: 'Esquerda (-X)',
};

export function normalToFaceDir(nx: number, ny: number, nz: number): FaceDirection {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const az = Math.abs(nz);
  if (ay >= ax && ay >= az) {
    return ny >= 0 ? FaceDir.TOP : FaceDir.BOTTOM;
  }
  if (az >= ax) {
    return nz >= 0 ? FaceDir.NORTH : FaceDir.SOUTH;
  }
  return nx >= 0 ? FaceDir.EAST : FaceDir.WEST;
}

export interface FaceOverride {
  tileBounds: [number, number, number, number];
  rgb: [number, number, number];
}

export type BlockFaceOverrides = Partial<Record<FaceDirection, FaceOverride>>;

export interface ShapeDefinition {
  id: BlockShapeType;
  name: string;
  shortName: string;
  rotatable: boolean;
  isRoofLike?: boolean;
  description: string;
}

export const SHAPE_LIST: ShapeDefinition[] = [
  { id: BlockShape.FULL, name: 'Bloco Inteiro', shortName: 'Inteiro', rotatable: false, description: 'Bloco sólido completo 1×1' },
  { id: BlockShape.ROOF_TIMBER, name: 'Telhado c/ Madeira', shortName: 'Telhado', rotatable: true, isRoofLike: true, description: 'Telhado inclinado realista com caibros e beiral de madeira' },
  { id: BlockShape.ROOF_RIDGE, name: 'Cumeeira do Telhado', shortName: 'Cumeeira', rotatable: true, description: 'Topo em V com madeira para fechar o telhado' },
  { id: BlockShape.RAMP, name: 'Rampa Lisa', shortName: 'Rampa', rotatable: true, isRoofLike: true, description: 'Inclinação lisa 45° com encaixe de quinas' },
  { id: BlockShape.THIN_RAMP, name: 'Rampa Fina', shortName: 'Rampa Fina', rotatable: true, isRoofLike: true, description: 'Rampa fina inclinada, vazada por baixo e com encaixe' },
  { id: BlockShape.CORNER_RAMP, name: 'Quina de Telhado', shortName: 'Quina', rotatable: true, description: 'Canto piramidal para cantos externos' },
  { id: BlockShape.STAIRS, name: 'Escada', shortName: 'Escada', rotatable: true, isRoofLike: true, description: 'Degraus caminháveis com encaixe automático' },
  { id: BlockShape.WALL_CENTER, name: 'Parede Fina (Centro)', shortName: 'Parede', rotatable: true, description: 'Parede fina central que conecta quinas, portas e janelas' },
  { id: BlockShape.WALL_EDGE, name: 'Parede de Borda', shortName: 'Borda', rotatable: true, description: 'Parede fina alinhada na borda com encaixe de canto' },
  { id: BlockShape.BONECA, name: 'Boneca de Alvenaria', shortName: 'Boneca', rotatable: true, description: 'Meia-parede na espessura da parede para portas e divisórias' },
  { id: BlockShape.SLAB_BOTTOM, name: 'Laje Inferior / Fina', shortName: 'Laje ↓', rotatable: false, description: 'Laje fina (espessura de parede 24cm) ou meia altura no chão/meio' },
  { id: BlockShape.SLAB_TOP, name: 'Laje Superior / Fina', shortName: 'Laje ↑', rotatable: false, description: 'Laje fina (espessura de parede 24cm) ou meia altura no teto' },
  { id: BlockShape.PILLAR, name: 'Pilar Arquitetônico', shortName: 'Pilar', rotatable: true, description: 'Coluna estrutural em pé ou deitada na grossura da parede' },
  { id: BlockShape.BEAM, name: 'Viga Horizontal', shortName: 'Viga', rotatable: true, description: 'Viga de madeira ou concreto para teto' },
];

export const SHAPE_MAP: Record<BlockShapeType, ShapeDefinition> = SHAPE_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BlockShapeType, ShapeDefinition>
);

// Bit-packed metadata inside 1 byte:
// bits 0..3: shape (0..15; 13=BONECA left, 14=BONECA right, 15=BONECA both)
// bits 4..5: rotation (0..3 -> 0°, 90°, 180°, 270° around Y)
// bit 6: open (doors) | isThin (SLAB_BOTTOM/SLAB_TOP = 24cm wall thickness; PILLAR = lying flat) | bit 0 of nibSize (BONECA)
// bit 7: topHalf (doors) | isCenter (SLAB_BOTTOM when isThin=true -> centered 0.37..0.63; PILLAR when isThin=true -> top 0.74..1.0) | bit 1 of nibSize (BONECA)
export function getSlabYBounds(
  shape: BlockShapeType,
  isThin: boolean,
  isCenter: boolean
): [number, number] {
  if (shape === BlockShape.SLAB_TOP) {
    return isThin ? [0.76, 1.0] : [0.5, 1.0];
  }
  // SLAB_BOTTOM
  if (!isThin) return [0.0, 0.5];
  if (isCenter) return [0.37, 0.63];
  return [0.0, 0.24];
}

export function packMeta(
  shape: BlockShapeType,
  rot: BlockRotation = 0,
  open = false,
  topHalf = false,
  nibSide: NibSide = 'left',
  nibSize: NibSizeIndex = 2
): number {
  if (shape === BlockShape.BONECA) {
    const rawShape = nibSide === 'right' ? 14 : nibSide === 'both' ? 15 : 13;
    return (rawShape & 0x0f) | ((rot & 0x03) << 4) | ((nibSize & 0x03) << 6);
  }
  return (shape & 0x0f) | ((rot & 0x03) << 4) | (open ? 0x40 : 0) | (topHalf ? 0x80 : 0);
}

export function unpackMeta(meta: number): {
  shape: BlockShapeType;
  rot: BlockRotation;
  open: boolean;
  topHalf: boolean;
  nibSide: NibSide;
  nibSize: NibSizeIndex;
} {
  const rawShape = meta & 0x0f;
  const rot = ((meta >> 4) & 0x03) as BlockRotation;
  if (rawShape >= 13 && rawShape <= 15) {
    const nibSide: NibSide = rawShape === 14 ? 'right' : rawShape === 15 ? 'both' : 'left';
    const nibSize = ((meta >> 6) & 0x03) as NibSizeIndex;
    return { shape: BlockShape.BONECA, rot, open: false, topHalf: false, nibSide, nibSize };
  }
  const shape = (rawShape <= BlockShape.THIN_RAMP ? rawShape : BlockShape.FULL) as BlockShapeType;
  const open = (meta & 0x40) !== 0;
  const topHalf = (meta & 0x80) !== 0;
  return { shape, rot, open, topHalf, nibSide: 'left', nibSize: 2 };
}

export function yawToRotation(yaw: number): BlockRotation {
  const twoPi = Math.PI * 2;
  const norm = ((yaw % twoPi) + twoPi) % twoPi;
  const sector = Math.round(norm / (Math.PI / 2)) % 4;
  return sector as BlockRotation;
}

export function rotateLocalPoint(x: number, y: number, z: number, rot: BlockRotation): [number, number, number] {
  switch (rot) {
    case 0:
      return [x, y, z];
    case 1:
      return [z, y, 1 - x];
    case 2:
      return [1 - x, y, 1 - z];
    case 3:
      return [1 - z, y, x];
  }
}

export function inverseRotateLocalPoint(x: number, y: number, z: number, rot: BlockRotation): [number, number, number] {
  switch (rot) {
    case 0:
      return [x, y, z];
    case 1:
      return [1 - z, y, x];
    case 2:
      return [1 - x, y, 1 - z];
    case 3:
      return [z, y, 1 - x];
  }
}

export function rotateLocalDir(dx: number, dy: number, dz: number, rot: BlockRotation): [number, number, number] {
  switch (rot) {
    case 0:
      return [dx, dy, dz];
    case 1:
      return [dz, dy, -dx];
    case 2:
      return [-dx, dy, -dz];
    case 3:
      return [-dz, dy, dx];
  }
}

/**
 * Returns the world [dx, dz] unit direction in which a ramp/roof/stair rises (+Z in local coords).
 */
export function getClimbDirection(rot: BlockRotation): [number, number] {
  const [dx, , dz] = rotateLocalDir(0, 0, 1, rot);
  return [Math.round(dx), Math.round(dz)];
}

export interface AABB {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

function rotateAABB(box: AABB, rot: BlockRotation): AABB {
  if (rot === 0) return box;
  const [x1, , z1] = rotateLocalPoint(box.minX, 0, box.minZ, rot);
  const [x2, , z2] = rotateLocalPoint(box.maxX, 0, box.maxZ, rot);
  return {
    minX: Math.min(x1, x2),
    minY: box.minY,
    minZ: Math.min(z1, z2),
    maxX: Math.max(x1, x2),
    maxY: box.maxY,
    maxZ: Math.max(z1, z2),
  };
}

export function getDoorBoundsForAlignment(alignment: WallAlignment): { z0: number; z1: number; flipSwing: boolean } {
  if (alignment === 'front') return { z0: 0.04, z1: 0.20, flipSwing: false };
  if (alignment === 'back') return { z0: 0.80, z1: 0.96, flipSwing: true };
  return { z0: 0.42, z1: 0.58, flipSwing: false };
}

export function getBonecaLocalBoxes(
  rot: BlockRotation,
  alignment: WallAlignment,
  nibSide: NibSide,
  nibSize: NibSizeIndex
): AABB[] {
  const z0 = alignment === 'front' ? 0.0 : alignment === 'back' ? 0.76 : 0.37;
  const z1 = alignment === 'front' ? 0.24 : alignment === 'back' ? 1.0 : 0.63;
  const opt = NIB_SIZE_OPTIONS[nibSize] ?? NIB_SIZE_OPTIONS[2];

  if (nibSide === 'both') {
    const w = opt.bothWidth;
    return [
      rotateAABB({ minX: 0, minY: 0, minZ: z0, maxX: w, maxY: 1, maxZ: z1 }, rot),
      rotateAABB({ minX: 1 - w, minY: 0, minZ: z0, maxX: 1, maxY: 1, maxZ: z1 }, rot),
    ];
  }
  const w = opt.width;
  if (nibSide === 'right') {
    return [rotateAABB({ minX: 1 - w, minY: 0, minZ: z0, maxX: 1, maxY: 1, maxZ: z1 }, rot)];
  }
  return [rotateAABB({ minX: 0, minY: 0, minZ: z0, maxX: w, maxY: 1, maxZ: z1 }, rot)];
}

export interface VenezianaDoorLayout {
  xStart: number;
  xEnd: number;
  outerJamb: number;
  innerPost: number;
  sideLeftW: number;
  sideRightW: number;
  leftSideX0: number;
  leftSideX1: number;
  rightSideX0: number;
  rightSideX1: number;
  leafStart: number;
  leafEnd: number;
  leafW: number;
}

export function getVenezianaDoorLayout(
  xStart: number,
  xEnd: number,
  extLeft = 0,
  extRight = 0
): VenezianaDoorLayout {
  const spanW = Math.max(0.24, xEnd - xStart);
  const outerJamb = Math.min(0.024, spanW * 0.02);
  const innerPost = Math.min(0.024, spanW * 0.02);

  // Align left sidelight to [-extLeft..0], main swinging door leaf to exact [0..1] full block,
  // and right sidelight to [1..1+extRight] so half-block/Boneca walls meet flush with zero gap.
  if (extLeft >= 0.14 || extRight >= 0.14) {
    const hasLeftExt = extLeft >= 0.14;
    const hasRightExt = extRight >= 0.14;
    const leftOuter = hasLeftExt ? outerJamb : 0;
    const leftInner = hasLeftExt ? innerPost : outerJamb;
    const rightOuter = hasRightExt ? outerJamb : 0;
    const rightInner = hasRightExt ? innerPost : outerJamb;

    const leftSideX0 = xStart + leftOuter;
    const leftSideX1 = hasLeftExt ? -leftInner : leftSideX0;
    const leafStart = hasLeftExt ? 0 : xStart + leftInner;

    const rightSideX1 = xEnd - rightOuter;
    const rightSideX0 = hasRightExt ? 1 + rightInner : rightSideX1;
    const leafEnd = hasRightExt ? 1 : xEnd - rightInner;

    return {
      xStart,
      xEnd,
      outerJamb,
      innerPost,
      sideLeftW: Math.max(0, leftSideX1 - leftSideX0),
      sideRightW: Math.max(0, rightSideX1 - rightSideX0),
      leftSideX0,
      leftSideX1,
      rightSideX0,
      rightSideX1,
      leafStart,
      leafEnd,
      leafW: Math.max(0.08, leafEnd - leafStart),
    };
  }

  const minBaseSide = Math.min(0.052, spanW * 0.055);
  const availInner = Math.max(0.12, spanW - outerJamb * 2 - innerPost * 2);

  let sideLeftW = Math.max(minBaseSide, extLeft + 0.035);
  let sideRightW = Math.max(minBaseSide, extRight + 0.035);

  // Fallback for tight 1-block enclosed openings between full solid walls
  const targetMinLeaf = spanW >= 1.35 ? 1.08 : Math.max(0.10, availInner * 0.88);
  const maxSidesTotal = Math.max(0, availInner - targetMinLeaf);
  const rawTotal = sideLeftW + sideRightW;
  if (rawTotal > maxSidesTotal && rawTotal > 0.001) {
    const scale = maxSidesTotal / rawTotal;
    sideLeftW *= scale;
    sideRightW *= scale;
  }

  const leftSideX0 = xStart + outerJamb;
  const leftSideX1 = leftSideX0 + sideLeftW;
  const leafStart = leftSideX1 + innerPost;
  const rightSideX1 = xEnd - outerJamb;
  const rightSideX0 = rightSideX1 - sideRightW;
  const leafEnd = rightSideX0 - innerPost;
  const leafW = Math.max(0.08, leafEnd - leafStart);

  return {
    xStart,
    xEnd,
    outerJamb,
    innerPost,
    sideLeftW,
    sideRightW,
    leftSideX0,
    leftSideX1,
    rightSideX0,
    rightSideX1,
    leafStart,
    leafEnd,
    leafW,
  };
}

/**
 * Returns local [0..1] collision boxes for any sculpted shape, door, or window.
 */
export function getLocalColliders(
  shape: BlockShapeType,
  rot: BlockRotation,
  special?: 'door' | 'window',
  open = false,
  wallAlignment: WallAlignment = 'center',
  nibSide: NibSide = 'left',
  nibSize: NibSizeIndex = 2,
  doorExt?: { extLeft: number; extRight: number; xStart?: number; xEnd?: number; isVeneziana?: boolean },
  topHalf = false
): AABB[] {
  if (special === 'door') {
    const { z0, z1, flipSwing } = getDoorBoundsForAlignment(wallAlignment);
    const extLeft = doorExt?.extLeft ?? 0;
    const extRight = doorExt?.extRight ?? 0;
    const xStart = doorExt?.xStart ?? -extLeft;
    const xEnd = doorExt?.xEnd ?? 1 + extRight;
    if (open) {
      if (doorExt?.isVeneziana) {
        const lay = getVenezianaDoorLayout(xStart, xEnd, extLeft, extRight);
        const leafThick = Math.min(0.10, z1 - z0);
        const swungLeaf = !flipSwing
          ? { minX: lay.leafStart, minY: 0, minZ: z0 + 0.02, maxX: lay.leafStart + leafThick, maxY: 1, maxZ: z0 + 0.02 + lay.leafW }
          : { minX: lay.leafStart, minY: 0, minZ: z1 - 0.02 - lay.leafW, maxX: lay.leafStart + leafThick, maxY: 1, maxZ: z1 - 0.02 };
        return [
          rotateAABB({ minX: lay.xStart, minY: 0, minZ: z0 - 0.02, maxX: lay.leafStart, maxY: 1, maxZ: z1 + 0.02 }, rot),
          rotateAABB(swungLeaf, rot),
          rotateAABB({ minX: lay.leafEnd, minY: 0, minZ: z0 - 0.02, maxX: lay.xEnd, maxY: 1, maxZ: z1 + 0.02 }, rot),
        ];
      }
      const spanW = Math.max(0.14, xEnd - xStart);
      const jambT = Math.min(0.09, spanW * 0.14);
      const leafStart = xStart + jambT;
      const leafW = Math.max(0.08, xEnd - jambT - leafStart);
      if (!flipSwing) {
        return [
          rotateAABB({ minX: xStart, minY: 0, minZ: z0 - 0.02, maxX: leafStart + (z1 - z0) + 0.04, maxY: 1, maxZ: z0 + 0.02 + leafW }, rot),
          rotateAABB({ minX: xEnd - jambT, minY: 0, minZ: z0 - 0.02, maxX: xEnd, maxY: 1, maxZ: z1 + 0.02 }, rot),
        ];
      }
      return [
        rotateAABB({ minX: xStart, minY: 0, minZ: z1 - 0.02 - leafW, maxX: leafStart + (z1 - z0) + 0.04, maxY: 1, maxZ: z1 + 0.02 }, rot),
        rotateAABB({ minX: xEnd - jambT, minY: 0, minZ: z0 - 0.02, maxX: xEnd, maxY: 1, maxZ: z1 + 0.02 }, rot),
      ];
    }
    return [rotateAABB({ minX: xStart, minY: 0, minZ: z0 - 0.02, maxX: xEnd, maxY: 1, maxZ: z1 + 0.02 }, rot)];
  }

  if (special === 'window') {
    const { z0, z1 } = getDoorBoundsForAlignment(wallAlignment);
    return [rotateAABB({ minX: 0, minY: 0, minZ: z0 - 0.02, maxX: 1, maxY: 1, maxZ: z1 + 0.02 }, rot)];
  }

  switch (shape) {
    case BlockShape.FULL:
      return [{ minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 1 }];

    case BlockShape.SLAB_BOTTOM:
    case BlockShape.SLAB_TOP: {
      const [y0, y1] = getSlabYBounds(shape, open, topHalf);
      return [{ minX: 0, minY: y0, minZ: 0, maxX: 1, maxY: y1, maxZ: 1 }];
    }

    case BlockShape.WALL_EDGE:
      return [rotateAABB({ minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 0.24 }, rot)];

    case BlockShape.WALL_CENTER:
      return [rotateAABB({ minX: 0, minY: 0, minZ: 0.37, maxX: 1, maxY: 1, maxZ: 0.63 }, rot)];

    case BlockShape.BONECA:
      return getBonecaLocalBoxes(rot, wallAlignment, nibSide, nibSize);

    case BlockShape.PILLAR:
      if (open) {
        const y0 = topHalf ? 0.74 : 0.0;
        const y1 = topHalf ? 1.0 : 0.26;
        return [rotateAABB({ minX: 0.28, minY: y0, minZ: 0, maxX: 0.72, maxY: y1, maxZ: 1 }, rot)];
      }
      return [{ minX: 0.28, minY: 0, minZ: 0.28, maxX: 0.72, maxY: 1, maxZ: 0.72 }];

    case BlockShape.BEAM:
      return [rotateAABB({ minX: 0.3, minY: 0.62, minZ: 0, maxX: 0.7, maxY: 1, maxZ: 1 }, rot)];

    case BlockShape.STAIRS:
      return [
        rotateAABB({ minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 0.5, maxZ: 1 }, rot),
        rotateAABB({ minX: 0, minY: 0.5, minZ: 0.5, maxX: 1, maxY: 1, maxZ: 1 }, rot),
      ];

    case BlockShape.RAMP:
    case BlockShape.ROOF_TIMBER:
      return [
        rotateAABB({ minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 0.36, maxZ: 1 }, rot),
        rotateAABB({ minX: 0, minY: 0.36, minZ: 0.34, maxX: 1, maxY: 0.7, maxZ: 1 }, rot),
        rotateAABB({ minX: 0, minY: 0.7, minZ: 0.68, maxX: 1, maxY: 1.0, maxZ: 1 }, rot),
      ];

    case BlockShape.THIN_RAMP:
      return [
        rotateAABB({ minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 0.34, maxZ: 0.42 }, rot),
        rotateAABB({ minX: 0, minY: 0.28, minZ: 0.34, maxX: 1, maxY: 0.67, maxZ: 0.74 }, rot),
        rotateAABB({ minX: 0, minY: 0.60, minZ: 0.66, maxX: 1, maxY: 1.0, maxZ: 1.0 }, rot),
      ];

    case BlockShape.ROOF_RIDGE:
      return [{ minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 0.56, maxZ: 1 }];

    case BlockShape.CORNER_RAMP:
      return [
        rotateAABB({ minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 0.45, maxZ: 1 }, rot),
        rotateAABB({ minX: 0.45, minY: 0.45, minZ: 0.45, maxX: 1, maxY: 1.0, maxZ: 1 }, rot),
      ];
  }
}

export interface MeshBuffers {
  pos: number[];
  norm: number[];
  uv: number[];
  col: number[];
  idx: number[];
}

export interface BoxFaceUVs {
  top: [number, number, number, number];
  bottom: [number, number, number, number];
  front: [number, number, number, number];
  side: [number, number, number, number];
}

function shadeForNormal(nx: number, ny: number, nz: number, emissive: boolean): number {
  if (emissive) return 1.15;
  if (ny > 0.6) return 1.0;
  if (ny < -0.6) return 0.74;
  if (Math.abs(nz) > Math.abs(nx)) return nz < 0 ? 0.94 : 0.91;
  return 0.87;
}

function mapTileRange(a: number, b: number, invert: boolean): [number, number] {
  const len = b - a;
  if (len >= 0.999) return [0, 1];
  const clampedLen = Math.max(0.02, Math.min(1, len));
  let start = a - Math.floor(a + 1e-5);
  if (start + clampedLen > 1 + 1e-5) {
    start = invert ? Math.max(0, 1 - clampedLen) : 0;
  }
  const end = Math.min(1, start + clampedLen);
  if (invert) {
    return [Math.max(0, 1 - end), Math.min(1, 1 - start)];
  }
  return [Math.max(0, start), end];
}

export function emitSubBox(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  faces: BoxFaceUVs,
  emissive = false,
  tint = 1.0,
  faceOverrides?: BlockFaceOverrides
): void {
  const faceSpecs: {
    dir: [number, number, number];
    tile: [number, number, number, number];
    uRange: [number, number];
    vRange: [number, number];
    pts: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]];
  }[] = [
    {
      dir: [0, 1, 0],
      tile: faces.top,
      uRange: mapTileRange(x0, x1, false),
      vRange: mapTileRange(z0, z1, false),
      pts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]],
    },
    {
      dir: [0, -1, 0],
      tile: faces.bottom,
      uRange: mapTileRange(x0, x1, false),
      vRange: mapTileRange(z0, z1, true),
      pts: [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]],
    },
    {
      dir: [0, 0, 1],
      tile: faces.side,
      uRange: mapTileRange(x0, x1, true),
      vRange: mapTileRange(y0, y1, false),
      pts: [[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]],
    },
    {
      dir: [0, 0, -1],
      tile: faces.front,
      uRange: mapTileRange(x0, x1, false),
      vRange: mapTileRange(y0, y1, false),
      pts: [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]],
    },
    {
      dir: [1, 0, 0],
      tile: faces.side,
      uRange: mapTileRange(z0, z1, false),
      vRange: mapTileRange(y0, y1, false),
      pts: [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]],
    },
    {
      dir: [-1, 0, 0],
      tile: faces.side,
      uRange: mapTileRange(z0, z1, true),
      vRange: mapTileRange(y0, y1, false),
      pts: [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]],
    },
  ];

  for (const f of faceSpecs) {
    const [rnx, rny, rnz] = rotateLocalDir(f.dir[0], f.dir[1], f.dir[2], rot);
    const light = shadeForNormal(rnx, rny, rnz, emissive) * tint;
    const ov = faceOverrides?.[normalToFaceDir(rnx, rny, rnz)];
    const [u0, v0, u1, v1] = ov ? ov.tileBounds : f.tile;
    const r = ov ? ov.rgb[0] * light : light;
    const g = ov ? ov.rgb[1] * light : light;
    const b = ov ? ov.rgb[2] * light : light;
    const uSpan = u1 - u0;
    const vSpan = v1 - v0;
    const pu0 = u0 + uSpan * f.uRange[0];
    const pu1 = u0 + uSpan * f.uRange[1];
    const pv0 = v0 + vSpan * f.vRange[0];
    const pv1 = v0 + vSpan * f.vRange[1];

    const base = buf.pos.length / 3;
    for (let c = 0; c < 4; c++) {
      const [lx, ly, lz] = rotateLocalPoint(f.pts[c][0], f.pts[c][1], f.pts[c][2], rot);
      buf.pos.push(wx + lx, wy + ly, wz + lz);
      buf.norm.push(rnx, rny, rnz);
      buf.col.push(r, g, b, 1);
    }

    buf.uv.push(pu0, pv0, pu0, pv1, pu1, pv1, pu1, pv0);
    buf.idx.push(base, base + 3, base + 2, base, base + 2, base + 1);
  }
}

export function emitQuad(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  pts: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]],
  normal: [number, number, number],
  tile: [number, number, number, number],
  emissive: boolean,
  tint = 1.0,
  faceOverrides?: BlockFaceOverrides
): void {
  const [rnx, rny, rnz] = rotateLocalDir(normal[0], normal[1], normal[2], rot);
  const light = shadeForNormal(rnx, rny, rnz, emissive) * tint;
  const ov = faceOverrides?.[normalToFaceDir(rnx, rny, rnz)];
  const [u0, v0, u1, v1] = ov ? ov.tileBounds : tile;
  const r = ov ? ov.rgb[0] * light : light;
  const g = ov ? ov.rgb[1] * light : light;
  const b = ov ? ov.rgb[2] * light : light;
  const base = buf.pos.length / 3;

  for (let c = 0; c < 4; c++) {
    const [lx, ly, lz] = rotateLocalPoint(pts[c][0], pts[c][1], pts[c][2], rot);
    buf.pos.push(wx + lx, wy + ly, wz + lz);
    buf.norm.push(rnx, rny, rnz);
    buf.col.push(r, g, b, 1);
  }
  buf.uv.push(u0, v0, u0, v1, u1, v1, u1, v0);
  buf.idx.push(base, base + 3, base + 2, base, base + 2, base + 1);
}

function emitTriangle(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  pts: [[number, number, number], [number, number, number], [number, number, number]],
  normal: [number, number, number],
  tile: [number, number, number, number],
  uvCoords: [[number, number], [number, number], [number, number]],
  emissive: boolean,
  tint = 1.0,
  faceOverrides?: BlockFaceOverrides
): void {
  const [rnx, rny, rnz] = rotateLocalDir(normal[0], normal[1], normal[2], rot);
  const light = shadeForNormal(rnx, rny, rnz, emissive) * tint;
  const ov = faceOverrides?.[normalToFaceDir(rnx, rny, rnz)];
  const [u0, v0, u1, v1] = ov ? ov.tileBounds : tile;
  const r = ov ? ov.rgb[0] * light : light;
  const g = ov ? ov.rgb[1] * light : light;
  const b = ov ? ov.rgb[2] * light : light;
  const base = buf.pos.length / 3;

  for (let c = 0; c < 3; c++) {
    const [lx, ly, lz] = rotateLocalPoint(pts[c][0], pts[c][1], pts[c][2], rot);
    buf.pos.push(wx + lx, wy + ly, wz + lz);
    buf.norm.push(rnx, rny, rnz);
    buf.col.push(r, g, b, 1);
    buf.uv.push(
      u0 + (u1 - u0) * uvCoords[c][0],
      v0 + (v1 - v0) * uvCoords[c][1]
    );
  }
  buf.idx.push(base, base + 2, base + 1);
}

export function emitRampMesh(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  faces: BoxFaceUVs,
  emissive = false,
  faceOverrides?: BlockFaceOverrides
): void {
  emitQuad(
    buf, wx, wy, wz, rot,
    [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]],
    [0, -1, 0],
    faces.bottom,
    emissive,
    1.0,
    faceOverrides
  );
  emitQuad(
    buf, wx, wy, wz, rot,
    [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]],
    [0, 0, 1],
    faces.side,
    emissive,
    1.0,
    faceOverrides
  );
  const invSqrt2 = Math.SQRT1_2;
  emitQuad(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [0, 1, 1], [1, 1, 1], [1, 0, 0]],
    [0, invSqrt2, -invSqrt2],
    faces.top,
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, 0, 0], [1, 1, 1], [1, 0, 1]],
    [1, 0, 0],
    faces.side,
    [[0, 0], [1, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 1], [0, 1, 1], [0, 0, 0]],
    [-1, 0, 0],
    faces.side,
    [[0, 0], [0, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
}

const THIN_RAMP_T = 0.22;
const THIN_RAMP_H = 1 - THIN_RAMP_T;

/**
 * Thin sloped ramp plate (Rampa Fina): 0.22m thickness rising cleanly from (0,0,0) to (1,1,1), open underneath.
 */
export function emitThinRampMesh(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  faces: BoxFaceUVs,
  emissive = false,
  faceOverrides?: BlockFaceOverrides
): void {
  const T = THIN_RAMP_T;
  const H = THIN_RAMP_H;
  const invSqrt2 = Math.SQRT1_2;

  // Top sloped face
  emitQuad(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [0, 1, 1], [1, 1, 1], [1, 0, 0]],
    [0, invSqrt2, -invSqrt2],
    faces.top,
    emissive,
    1.0,
    faceOverrides
  );
  // Underside sloped face
  emitQuad(
    buf, wx, wy, wz, rot,
    [[1, 0, T], [1, H, 1], [0, H, 1], [0, 0, T]],
    [0, -invSqrt2, invSqrt2],
    faces.bottom,
    emissive,
    0.96,
    faceOverrides
  );
  // Bottom foot strip along z: 0..T
  emitQuad(
    buf, wx, wy, wz, rot,
    [[0, 0, T], [0, 0, 0], [1, 0, 0], [1, 0, T]],
    [0, -1, 0],
    faces.bottom,
    emissive,
    1.0,
    faceOverrides
  );
  // Back vertical strip at z = 1, y: H..1
  emitQuad(
    buf, wx, wy, wz, rot,
    [[1, H, 1], [1, 1, 1], [0, 1, 1], [0, H, 1]],
    [0, 0, 1],
    faces.side,
    emissive,
    1.0,
    faceOverrides
  );
  // +X side triangles
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, 0, 0], [1, 1, 1], [1, H, 1]],
    [1, 0, 0],
    faces.side,
    [[0, 0], [1, 1], [1, H]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, 0, 0], [1, H, 1], [1, 0, T]],
    [1, 0, 0],
    faces.side,
    [[0, 0], [1, H], [T, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  // -X side triangles
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, T], [0, 1, 1], [0, 0, 0]],
    [-1, 0, 0],
    faces.side,
    [[1 - T, 0], [0, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, T], [0, H, 1], [0, 1, 1]],
    [-1, 0, 0],
    faces.side,
    [[1 - T, 0], [0, H], [0, 1]],
    emissive,
    1.0,
    faceOverrides
  );
}

export function emitCornerRampMesh(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  faces: BoxFaceUVs,
  emissive = false,
  faceOverrides?: BlockFaceOverrides
): void {
  emitQuad(
    buf, wx, wy, wz, rot,
    [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]],
    [0, -1, 0],
    faces.bottom,
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, 0, 1], [1, 1, 1], [0, 0, 1]],
    [0, 0, 1],
    faces.side,
    [[0, 0], [0, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, 0, 0], [1, 1, 1], [1, 0, 1]],
    [1, 0, 0],
    faces.side,
    [[0, 0], [1, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  const invSqrt2 = Math.SQRT1_2;
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [1, 1, 1], [1, 0, 0]],
    [0, invSqrt2, -invSqrt2],
    faces.top,
    [[0, 0], [1, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
    [-invSqrt2, invSqrt2, 0],
    faces.top,
    [[0, 0], [1, 1], [0, 1]],
    emissive,
    1.0,
    faceOverrides
  );
}

export function emitThinCornerRampMesh(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  faces: BoxFaceUVs,
  emissive = false,
  faceOverrides?: BlockFaceOverrides
): void {
  const T = THIN_RAMP_T;
  const H = THIN_RAMP_H;
  const invSqrt2 = Math.SQRT1_2;

  // Top slopes
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [1, 1, 1], [1, 0, 0]],
    [0, invSqrt2, -invSqrt2],
    faces.top,
    [[0, 0], [1, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
    [-invSqrt2, invSqrt2, 0],
    faces.top,
    [[0, 0], [1, 1], [0, 1]],
    emissive,
    1.0,
    faceOverrides
  );
  // Bottom foot strips
  emitQuad(
    buf, wx, wy, wz, rot,
    [[T, 0, T], [0, 0, 0], [1, 0, 0], [1, 0, T]],
    [0, -1, 0],
    faces.bottom,
    emissive,
    1.0,
    faceOverrides
  );
  emitQuad(
    buf, wx, wy, wz, rot,
    [[0, 0, 1], [0, 0, 0], [T, 0, T], [T, 0, 1]],
    [0, -1, 0],
    faces.bottom,
    emissive,
    1.0,
    faceOverrides
  );
  // Underside slopes
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, 0, T], [1, H, 1], [T, 0, T]],
    [0, -invSqrt2, invSqrt2],
    faces.bottom,
    [[1, 0], [1, 1], [T, 0]],
    emissive,
    0.96,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[T, 0, T], [1, H, 1], [T, 0, 1]],
    [invSqrt2, -invSqrt2, 0],
    faces.bottom,
    [[0, 0], [1, 1], [0, 1]],
    emissive,
    0.96,
    faceOverrides
  );
  // +Z edge
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[T, 0, 1], [1, 1, 1], [0, 0, 1]],
    [0, 0, 1],
    faces.side,
    [[1 - T, 0], [0, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[T, 0, 1], [1, H, 1], [1, 1, 1]],
    [0, 0, 1],
    faces.side,
    [[1 - T, 0], [0, H], [0, 1]],
    emissive,
    1.0,
    faceOverrides
  );
  // +X edge
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, 0, 0], [1, 1, 1], [1, H, 1]],
    [1, 0, 0],
    faces.side,
    [[0, 0], [1, 1], [1, H]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, 0, 0], [1, H, 1], [1, 0, T]],
    [1, 0, 0],
    faces.side,
    [[0, 0], [1, H], [T, 0]],
    emissive,
    1.0,
    faceOverrides
  );
}

/**
 * Inner Valley Corner Ramp: full height along +Z and +X walls meeting in a sloped valley toward (0,0,0).
 */
export function emitInnerCornerRampMesh(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  faces: BoxFaceUVs,
  emissive = false,
  faceOverrides?: BlockFaceOverrides
): void {
  // Bottom (-Y)
  emitQuad(
    buf, wx, wy, wz, rot,
    [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]],
    [0, -1, 0],
    faces.bottom,
    emissive,
    1.0,
    faceOverrides
  );
  // +Z full back face
  emitQuad(
    buf, wx, wy, wz, rot,
    [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]],
    [0, 0, 1],
    faces.side,
    emissive,
    1.0,
    faceOverrides
  );
  // +X full right face
  emitQuad(
    buf, wx, wy, wz, rot,
    [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]],
    [1, 0, 0],
    faces.side,
    emissive,
    1.0,
    faceOverrides
  );
  // -Z triangle (0,0,0) -> (1,1,0) -> (1,0,0)
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [1, 1, 0], [1, 0, 0]],
    [0, 0, -1],
    faces.side,
    [[0, 0], [1, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  // -X triangle (0,0,1) -> (0,1,1) -> (0,0,0)
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 1], [0, 1, 1], [0, 0, 0]],
    [-1, 0, 0],
    faces.side,
    [[0, 0], [0, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  // Two sloped valley triangles meeting along diagonal (0,0,0) -> (1,1,1)
  const invSqrt2 = Math.SQRT1_2;
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [0, 1, 1], [1, 1, 1]],
    [0, invSqrt2, -invSqrt2],
    faces.top,
    [[0, 0], [0, 1], [1, 1]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [1, 1, 1], [1, 1, 0]],
    [-invSqrt2, invSqrt2, 0],
    faces.top,
    [[0, 0], [1, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
}

export function emitThinInnerCornerRampMesh(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  faces: BoxFaceUVs,
  emissive = false,
  faceOverrides?: BlockFaceOverrides
): void {
  const T = THIN_RAMP_T;
  const H = THIN_RAMP_H;
  const invSqrt2 = Math.SQRT1_2;

  // Top valley slopes
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [0, 1, 1], [1, 1, 1]],
    [0, invSqrt2, -invSqrt2],
    faces.top,
    [[0, 0], [0, 1], [1, 1]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [1, 1, 1], [1, 1, 0]],
    [-invSqrt2, invSqrt2, 0],
    faces.top,
    [[0, 0], [1, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  // Bottom corner foot pad
  emitQuad(
    buf, wx, wy, wz, rot,
    [[0, 0, T], [0, 0, 0], [T, 0, 0], [T, 0, T]],
    [0, -1, 0],
    faces.bottom,
    emissive,
    1.0,
    faceOverrides
  );
  // Underside valley slopes
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, H, 1], [0, H, 1], [0, 0, T]],
    [0, -invSqrt2, invSqrt2],
    faces.bottom,
    [[1, 1], [0, 1], [0, T]],
    emissive,
    0.96,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, H, 1], [0, 0, T], [T, 0, T]],
    [0, -invSqrt2, invSqrt2],
    faces.bottom,
    [[1, 1], [0, T], [T, T]],
    emissive,
    0.96,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, H, 0], [1, H, 1], [T, 0, T]],
    [invSqrt2, -invSqrt2, 0],
    faces.bottom,
    [[1, 0], [1, 1], [T, T]],
    emissive,
    0.96,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[1, H, 0], [T, 0, T], [T, 0, 0]],
    [invSqrt2, -invSqrt2, 0],
    faces.bottom,
    [[1, 0], [T, T], [T, 0]],
    emissive,
    0.96,
    faceOverrides
  );
  // +Z back strip
  emitQuad(
    buf, wx, wy, wz, rot,
    [[1, H, 1], [1, 1, 1], [0, 1, 1], [0, H, 1]],
    [0, 0, 1],
    faces.side,
    emissive,
    1.0,
    faceOverrides
  );
  // +X right strip
  emitQuad(
    buf, wx, wy, wz, rot,
    [[1, H, 0], [1, 1, 0], [1, 1, 1], [1, H, 1]],
    [1, 0, 0],
    faces.side,
    emissive,
    1.0,
    faceOverrides
  );
  // -Z front strip
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [1, 1, 0], [1, H, 0]],
    [0, 0, -1],
    faces.side,
    [[0, 0], [1, 1], [1, H]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, 0], [1, H, 0], [T, 0, 0]],
    [0, 0, -1],
    faces.side,
    [[0, 0], [1, H], [T, 0]],
    emissive,
    1.0,
    faceOverrides
  );
  // -X left strip
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, T], [0, H, 1], [0, 1, 1]],
    [-1, 0, 0],
    faces.side,
    [[1 - T, 0], [0, H], [0, 1]],
    emissive,
    1.0,
    faceOverrides
  );
  emitTriangle(
    buf, wx, wy, wz, rot,
    [[0, 0, T], [0, 1, 1], [0, 0, 0]],
    [-1, 0, 0],
    faces.side,
    [[1 - T, 0], [0, 1], [1, 0]],
    emissive,
    1.0,
    faceOverrides
  );
}

/**
 * Realistic Roof with Timber Under-Structure:
 * - Stepped overhanging roof courses on top (using the block's texture)
 * - Exposed wooden fascia trim & diagonal rafters + purlin underneath!
 */
export function emitTimberRoofMesh(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  roofFaces: BoxFaceUVs,
  woodFaces: BoxFaceUVs,
  emissive = false,
  faceOverrides?: BlockFaceOverrides
): void {
  // 1. Overhanging wooden fascia lip at front eave + back header beam
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.0, -0.06, 1.0, 0.14, 0.14, woodFaces, false, 0.94);
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.72, 0.80, 1.0, 0.86, 1.0, woodFaces, false, 0.88);

  // 2. Exposed wooden rafters (caibros) stepping underneath the roof slope
  const rafterXs: [number, number][] = [[0.14, 0.28], [0.72, 0.86]];
  for (const [rx0, rx1] of rafterXs) {
    emitSubBox(buf, wx, wy, wz, rot, rx0, 0.02, 0.04, rx1, 0.28, 0.38, woodFaces, false, 0.9);
    emitSubBox(buf, wx, wy, wz, rot, rx0, 0.28, 0.32, rx1, 0.56, 0.68, woodFaces, false, 0.9);
    emitSubBox(buf, wx, wy, wz, rot, rx0, 0.56, 0.64, rx1, 0.86, 0.98, woodFaces, false, 0.9);
  }
  // Cross purlin beam (terça)
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.34, 0.48, 1.0, 0.46, 0.64, woodFaces, false, 0.84);

  // 3. Three realistic overlapping roof tile courses + top shingle slope
  // Lower eave course (overhangs slightly at z=-0.09)
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.14, -0.09, 1.0, 0.36, 0.36, roofFaces, emissive, 1.0, faceOverrides);
  // Middle course
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.36, 0.24, 1.0, 0.66, 0.70, roofFaces, emissive, 0.98, faceOverrides);
  // Upper course
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.66, 0.58, 1.0, 0.98, 1.04, roofFaces, emissive, 1.02, faceOverrides);
}

/**
 * Peaked Ridge Cap (Cumeeira) with timber tie-beam underneath and angled roof wings meeting at center ridge.
 */
export function emitRoofRidgeMesh(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  rot: BlockRotation,
  roofFaces: BoxFaceUVs,
  woodFaces: BoxFaceUVs,
  emissive = false,
  faceOverrides?: BlockFaceOverrides
): void {
  // Timber tie-beam & end trusses
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.0, 0.08, 1.0, 0.14, 0.92, woodFaces, false, 0.88);
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.14, 0.24, 1.0, 0.28, 0.76, woodFaces, false, 0.92);
  // Left & Right sloped shingle wings
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.08, -0.04, 1.0, 0.32, 0.34, roofFaces, emissive, 0.98, faceOverrides);
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.08, 0.66, 1.0, 0.32, 1.04, roofFaces, emissive, 0.98, faceOverrides);
  // Raised center ridge cap (cumeeira)
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.28, 0.28, 1.0, 0.48, 0.72, roofFaces, emissive, 1.02, faceOverrides);
  emitSubBox(buf, wx, wy, wz, rot, 0.0, 0.46, 0.39, 1.0, 0.58, 0.61, roofFaces, emissive, 1.06, faceOverrides);
}

/**
 * Emits any non-full sculpted block shape into buf.
 */
export function emitSculptedShapeMesh(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  shape: BlockShapeType,
  rot: BlockRotation,
  faces: BoxFaceUVs,
  woodFaces: BoxFaceUVs,
  emissive = false,
  faceOverrides?: BlockFaceOverrides,
  isThin = false,
  isCenter = false
): void {
  switch (shape) {
    case BlockShape.SLAB_BOTTOM:
    case BlockShape.SLAB_TOP: {
      const [y0, y1] = getSlabYBounds(shape, isThin, isCenter);
      emitSubBox(buf, wx, wy, wz, 0, 0, y0, 0, 1, y1, 1, faces, emissive, 1.0, faceOverrides);
      break;
    }
    case BlockShape.WALL_EDGE:
      emitSubBox(buf, wx, wy, wz, rot, 0, 0, 0, 1, 1, 0.24, faces, emissive, 1.0, faceOverrides);
      break;
    case BlockShape.WALL_CENTER:
      emitSubBox(buf, wx, wy, wz, rot, 0, 0, 0.37, 1, 1, 0.63, faces, emissive, 1.0, faceOverrides);
      break;
    case BlockShape.BONECA:
      for (const b of getBonecaLocalBoxes(rot, 'center', 'left', 2)) {
        emitSubBox(buf, wx, wy, wz, 0, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, faces, emissive, 1.0, faceOverrides);
      }
      break;
    case BlockShape.PILLAR:
      if (isThin) {
        const y0 = isCenter ? 0.74 : 0.0;
        const y1 = isCenter ? 1.0 : 0.26;
        // Horizontal lying pillar with wall-thickness profile
        emitSubBox(buf, wx, wy, wz, rot, 0.28, y0, 0.0, 0.72, y1, 1.0, faces, emissive, 1.0, faceOverrides);
      } else {
        // Column shaft + architectural base plinth & top capital
        emitSubBox(buf, wx, wy, wz, 0, 0.22, 0.0, 0.22, 0.78, 0.12, 0.78, faces, emissive, 0.94, faceOverrides);
        emitSubBox(buf, wx, wy, wz, 0, 0.30, 0.12, 0.30, 0.70, 0.88, 0.70, faces, emissive, 1.0, faceOverrides);
        emitSubBox(buf, wx, wy, wz, 0, 0.22, 0.88, 0.22, 0.78, 1.0, 0.78, faces, emissive, 0.96, faceOverrides);
      }
      break;
    case BlockShape.BEAM:
      emitSubBox(buf, wx, wy, wz, rot, 0.3, 0.62, 0, 0.7, 1, 1, faces, emissive, 1.0, faceOverrides);
      break;
    case BlockShape.STAIRS:
      emitSubBox(buf, wx, wy, wz, rot, 0, 0, 0, 1, 0.5, 1, faces, emissive, 1.0, faceOverrides);
      emitSubBox(buf, wx, wy, wz, rot, 0, 0.5, 0.5, 1, 1, 1, faces, emissive, 1.0, faceOverrides);
      break;
    case BlockShape.RAMP:
      emitRampMesh(buf, wx, wy, wz, rot, faces, emissive, faceOverrides);
      break;
    case BlockShape.THIN_RAMP:
      emitThinRampMesh(buf, wx, wy, wz, rot, faces, emissive, faceOverrides);
      break;
    case BlockShape.CORNER_RAMP:
      emitCornerRampMesh(buf, wx, wy, wz, rot, faces, emissive, faceOverrides);
      break;
    case BlockShape.ROOF_TIMBER:
      emitTimberRoofMesh(buf, wx, wy, wz, rot, faces, woodFaces, emissive, faceOverrides);
      break;
    case BlockShape.ROOF_RIDGE:
      emitRoofRidgeMesh(buf, wx, wy, wz, rot, faces, woodFaces, emissive, faceOverrides);
      break;
    default:
      emitSubBox(buf, wx, wy, wz, 0, 0, 0, 0, 1, 1, 1, faces, emissive, 1.0, faceOverrides);
      break;
  }
}
