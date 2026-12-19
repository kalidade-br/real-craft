import { BlockId, BlockIdType } from './blocks';
import { BlockRotation, BlockShape, FaceDir, FaceDirection, packMeta } from './shapes';
import type { BlockFaceFinishes } from './world';

export interface TownCell {
  id: BlockIdType;
  meta: number;
}

/**
 * Spawn right on the sidewalk of Rua Manoel Francisco facing the user's house (x: -44..-12, z: 3..18).
 */
export const TOWN_SPAWN = {
  x: -10.5,
  y: 6.2,
  z: 11.0,
  yaw: -Math.PI / 2,
  pitch: -0.08,
};

interface TownBlueprint {
  cells: Map<string, TownCell>;
  finishes: Map<string, BlockFaceFinishes>;
}

let cachedBlueprint: TownBlueprint | null = null;

// Full Mário Andreazza (Bayeux-PB) neighborhood bounds (~236 x 236 blocks)
const AREA_MIN_X = -118;
const AREA_MAX_X = 118;
const AREA_MIN_Z = -116;
const AREA_MAX_Z = 116;

// Strictly protect the user's house (loaded from src/data/userHouseSave.json) — never overwrite any cell inside!
function isUserHouseFootprint(wx: number, wz: number): boolean {
  return wx >= -44 && wx <= -12 && wz >= 3 && wz <= 18;
}

function keyOf(wx: number, wy: number, wz: number): string {
  return `${wx},${wy},${wz}`;
}

export function isInTownArea(wx: number, wz: number): boolean {
  return wx >= AREA_MIN_X && wx <= AREA_MAX_X && wz >= AREA_MIN_Z && wz <= AREA_MAX_Z;
}

export function getTownGroundBlend(wx: number, wz: number, rawHeight: number): number {
  const dx = Math.max(0, Math.max(AREA_MIN_X - wx, wx - AREA_MAX_X));
  const dz = Math.max(0, Math.max(AREA_MIN_Z - wz, wz - AREA_MAX_Z));
  const distOutside = Math.hypot(dx, dz);
  if (distOutside <= 0.001) return 5;
  if (distOutside >= 16) return rawHeight;
  const u = distOutside / 16;
  const t = u * u * (3 - 2 * u);
  return 5 * (1 - t) + rawHeight * t;
}

// Deterministic fast PRNG so every house, stall, tree, and detail is unique yet consistent for all multiplayer clients
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const HOUSE_PALETTES = [
  '#f5d0b5', // salmão claro
  '#fef3c7', // creme baunilha
  '#a7f3d0', // verde água suave
  '#bfdbfe', // azul bebê
  '#e2e8f0', // cinza reboco claro
  '#fde68a', // amarelo pastel
  '#fecaca', // rosa salmão
  '#f1f5f9', // branco fosco
  '#fed7aa', // pêssego
  '#d6d3d1', // areia / cimento
  '#ddd6fe', // lilás claro
  '#dcfce7', // menta clara
  '#fcd34d', // ocre/mostarda
  '#cbd5e1', // cinza chumbo claro
  '#ffe4e6', // rosa claro (#35B vibe)
  '#bae6fd', // azul celeste
];

const FENCE_PALETTES = ['#cbd5e1', '#e2e8f0', '#94a3b8', '#d6d3d1', '#fef3c7', '#f1f5f9', '#9ca3af', '#fed7aa'];
const CAR_PALETTES = ['#1f2937', '#111827', '#334155', '#7f1d1d', '#1e3a8a', '#e2e8f0', '#991b1b', '#0f766e', '#64748b'];
const AWNING_PAIRS: Array<[BlockIdType, BlockIdType]> = [
  [BlockId.WOOL_RED, BlockId.CONCRETE_WHITE],
  [BlockId.GOLD, BlockId.CONCRETE_WHITE],
  [BlockId.DIAMOND, BlockId.CONCRETE_WHITE],
  [BlockId.GRASS, BlockId.GOLD],
  [BlockId.WOOL_RED, BlockId.GOLD],
  [BlockId.ASPHALT, BlockId.CONCRETE_WHITE],
];

type Cardinal = 'E' | 'W' | 'N' | 'S';

function buildTownBlueprint(): TownBlueprint {
  const cells = new Map<string, TownCell>();
  const finishes = new Map<string, BlockFaceFinishes>();
  const rng = createRng(58112336);

  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const rInt = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

  const set = (wx: number, wy: number, wz: number, id: BlockIdType, meta = 0) => {
    if (isUserHouseFootprint(wx, wz)) return;
    if (wx < AREA_MIN_X || wx > AREA_MAX_X || wz < AREA_MIN_Z || wz > AREA_MAX_Z) return;
    if (wy < 1 || wy >= 46) return;
    cells.set(keyOf(wx, wy, wz), { id, meta });
  };

  const clear = (wx: number, wy: number, wz: number) => {
    if (isUserHouseFootprint(wx, wz)) return;
    const k = keyOf(wx, wy, wz);
    cells.set(k, { id: BlockId.AIR, meta: 0 });
    finishes.delete(k);
  };

  const fill = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    id: BlockIdType,
    meta = 0
  ) => {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          set(x, y, z, id, meta);
        }
      }
    }
  };

  const clearBox = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
          clear(x, y, z);
        }
      }
    }
  };

  const paintFace = (wx: number, wy: number, wz: number, face: FaceDirection, paintColor?: string) => {
    if (isUserHouseFootprint(wx, wz)) return;
    const k = keyOf(wx, wy, wz);
    const cur = finishes.get(k) ?? {};
    cur[face] = paintColor ? { plastered: true, paintColor } : { plastered: true };
    finishes.set(k, cur);
  };

  const paintAllSides = (wx: number, wy: number, wz: number, color: string) => {
    paintFace(wx, wy, wz, FaceDir.NORTH, color);
    paintFace(wx, wy, wz, FaceDir.SOUTH, color);
    paintFace(wx, wy, wz, FaceDir.EAST, color);
    paintFace(wx, wy, wz, FaceDir.WEST, color);
  };

  const setPainted = (wx: number, wy: number, wz: number, color: string, meta = 0) => {
    set(wx, wy, wz, BlockId.CONCRETE_WHITE, meta);
    paintAllSides(wx, wy, wz, color);
  };

  const fillPainted = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    color: string,
    meta = 0
  ) => {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
          setPainted(x, y, z, color, meta);
        }
      }
    }
  };

  const placeDoor = (wx: number, wy: number, wz: number, id: BlockIdType, rot: BlockRotation) => {
    set(wx, wy, wz, id, packMeta(BlockShape.FULL, rot, false, false));
    set(wx, wy + 1, wz, id, packMeta(BlockShape.FULL, rot, false, true));
  };

  const placeRoofPitchedZ = (x0: number, x1: number, z0: number, z1: number, eaveY: number, gableColor: string, useBricks = false) => {
    const midX = Math.floor((x0 + x1) / 2);
    const halfSpan = Math.min(4, Math.max(1, midX - x0));
    for (let z = z0; z <= z1; z++) {
      for (let s = 0; s <= halfSpan; s++) {
        const ry = eaveY + Math.floor(s * 0.5);
        const xW = x0 + s;
        const xE = x1 - s;
        if (xW < xE) {
          set(xW, ry, z, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, 3));
          set(xE, ry, z, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, 1));
        } else {
          set(xW, ry, z, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_RIDGE, 1));
        }
      }
      const topY = eaveY + Math.floor(halfSpan * 0.5);
      if ((x1 - x0) % 2 === 0) set(midX, topY, z, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_RIDGE, 1));
    }
    for (const gz of [z0, z1]) {
      for (let x = x0 + 1; x <= x1 - 1; x++) {
        const dist = Math.abs(x - midX);
        const h = Math.max(0, Math.floor((halfSpan - dist) * 0.5));
        for (let y = eaveY; y < eaveY + h; y++) {
          if (useBricks) set(x, y, gz, BlockId.BRICKS);
          else setPainted(x, y, gz, gableColor);
        }
      }
    }
  };

  const placeRoofPitchedX = (x0: number, x1: number, z0: number, z1: number, eaveY: number, gableColor: string, useBricks = false) => {
    const midZ = Math.floor((z0 + z1) / 2);
    const halfSpan = Math.min(4, Math.max(1, midZ - z0));
    for (let x = x0; x <= x1; x++) {
      for (let s = 0; s <= halfSpan; s++) {
        const ry = eaveY + Math.floor(s * 0.5);
        const zS = z0 + s;
        const zN = z1 - s;
        if (zS < zN) {
          set(x, ry, zS, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, 0));
          set(x, ry, zN, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, 2));
        } else {
          set(x, ry, zS, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_RIDGE, 0));
        }
      }
      const topY = eaveY + Math.floor(halfSpan * 0.5);
      if ((z1 - z0) % 2 === 0) set(x, topY, midZ, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_RIDGE, 0));
    }
    for (const gx of [x0, x1]) {
      for (let z = z0 + 1; z <= z1 - 1; z++) {
        const dist = Math.abs(z - midZ);
        const h = Math.max(0, Math.floor((halfSpan - dist) * 0.5));
        for (let y = eaveY; y < eaveY + h; y++) {
          if (useBricks) set(gx, y, z, BlockId.BRICKS);
          else setPainted(gx, y, z, gableColor);
        }
      }
    }
  };

  const placeTree = (tx: number, tz: number, height = 5, lush = false) => {
    for (let y = 6; y < 6 + height; y++) set(tx, y, tz, BlockId.LOG);
    const topY = 5 + height;
    const rad = lush ? 3 : 2;
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dz = -rad; dz <= rad; dz++) {
        for (let dy = -1; dy <= (lush ? 2 : 1); dy++) {
          const dist = Math.abs(dx) + Math.abs(dz) + Math.abs(dy);
          if (dist <= (lush ? 4 : 3) && !(dx === 0 && dz === 0 && dy <= 0)) {
            set(tx + dx, topY + dy, tz + dz, BlockId.LEAVES);
          }
        }
      }
    }
    set(tx, topY + (lush ? 2 : 1), tz, BlockId.LEAVES);
  };

  const placeWaterTank = (wx: number, wy: number, wz: number) => {
    fillPainted(wx, wy, wz, wx + 1, wy + 1, wz + 1, '#1d4ed8');
  };

  const placeSatDish = (wx: number, wy: number, wz: number) => {
    set(wx, wy, wz, BlockId.IRON_BARS);
    set(wx, wy + 1, wz, BlockId.CONCRETE_WHITE, packMeta(BlockShape.SLAB_BOTTOM));
  };

  const placeUtilityPole = (px: number, pz: number, lampDirX: number, lampDirZ = 0, tall = false, transformer = false) => {
    const top = tall ? 16 : 14;
    for (let y = 6; y <= top; y++) {
      set(px, y, pz, BlockId.STONE, packMeta(BlockShape.PILLAR));
    }
    // Crossbars for high & low voltage lines
    if (lampDirZ === 0) {
      set(px - 1, top - 1, pz, BlockId.IRON_BARS);
      set(px, top - 1, pz, BlockId.IRON_BARS);
      set(px + 1, top - 1, pz, BlockId.IRON_BARS);
    } else {
      set(px, top - 1, pz - 1, BlockId.IRON_BARS);
      set(px, top - 1, pz, BlockId.IRON_BARS);
      set(px, top - 1, pz + 1, BlockId.IRON_BARS);
    }
    if (transformer) {
      setPainted(px, top - 4, pz + (lampDirZ === 0 ? 1 : 0), '#64748b');
    }
    // Streetlamp arm
    if (lampDirX !== 0) {
      set(px + lampDirX, top - 3, pz, BlockId.IRON_BARS);
      set(px + lampDirX * 2, top - 3, pz, BlockId.LAMP_ON);
    } else if (lampDirZ !== 0) {
      set(px, top - 3, pz + lampDirZ, BlockId.IRON_BARS);
      set(px, top - 3, pz + lampDirZ * 2, BlockId.LAMP_ON);
    }
  };

  const placeWire = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, sag = 0.8) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    if (steps === 0) return;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const wx = Math.round(x0 + (x1 - x0) * t);
      const wy = Math.round(y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag);
      const wz = Math.round(z0 + (z1 - z0) * t);
      set(wx, wy, wz, BlockId.IRON_BARS);
    }
  };

  const placeCar = (wx: number, wz: number, alongZ: boolean, bodyColor: string, hasRedCover = false) => {
    if (alongZ) {
      for (let z = wz; z <= wz + 3; z++) {
        for (let x = wx; x <= wx + 1; x++) {
          const isWheel = z === wz || z === wz + 3;
          set(x, 6, z, isWheel ? BlockId.ASPHALT : BlockId.CONCRETE_WHITE);
          if (!isWheel) paintAllSides(x, 6, z, bodyColor);
        }
      }
      set(wx, 7, wz + 1, BlockId.GLASS);
      set(wx + 1, 7, wz + 1, BlockId.GLASS);
      set(wx, 7, wz + 2, hasRedCover ? BlockId.WOOL_RED : BlockId.GLASS);
      set(wx + 1, 7, wz + 2, hasRedCover ? BlockId.WOOL_RED : BlockId.GLASS);
      if (hasRedCover) {
        set(wx, 7, wz, BlockId.WOOL_RED);
        set(wx + 1, 7, wz, BlockId.WOOL_RED);
      } else {
        set(wx, 6, wz + 3, BlockId.LAMP_ON);
        set(wx + 1, 6, wz + 3, BlockId.WOOL_RED);
      }
      setPainted(wx, 7, wz + 1, hasRedCover ? '#b91c1c' : bodyColor, packMeta(BlockShape.SLAB_TOP));
      setPainted(wx + 1, 7, wz + 1, hasRedCover ? '#b91c1c' : bodyColor, packMeta(BlockShape.SLAB_TOP));
    } else {
      for (let x = wx; x <= wx + 3; x++) {
        for (let z = wz; z <= wz + 1; z++) {
          const isWheel = x === wx || x === wx + 3;
          set(x, 6, z, isWheel ? BlockId.ASPHALT : BlockId.CONCRETE_WHITE);
          if (!isWheel) paintAllSides(x, 6, z, bodyColor);
        }
      }
      set(wx + 1, 7, wz, BlockId.GLASS);
      set(wx + 1, 7, wz + 1, BlockId.GLASS);
      set(wx + 2, 7, wz, BlockId.GLASS);
      set(wx + 2, 7, wz + 1, BlockId.GLASS);
      setPainted(wx + 1, 7, wz, bodyColor, packMeta(BlockShape.SLAB_TOP));
      setPainted(wx + 1, 7, wz + 1, bodyColor, packMeta(BlockShape.SLAB_TOP));
      set(wx + 3, 6, wz, BlockId.LAMP_ON);
      set(wx + 3, 6, wz + 1, BlockId.WOOL_RED);
    }
  };

  const placeMotorcycle = (wx: number, wz: number, color: BlockIdType = BlockId.WOOL_RED) => {
    set(wx, 6, wz, BlockId.ASPHALT, packMeta(BlockShape.SLAB_BOTTOM));
    set(wx, 6, wz + 1, color, packMeta(BlockShape.SLAB_BOTTOM));
    set(wx, 7, wz + 1, BlockId.IRON_BARS);
  };

  const placeMarketStall = (x0: number, z0: number, w: number, d: number, c1: BlockIdType, c2: BlockIdType, goods: BlockIdType) => {
    const x1 = x0 + w - 1;
    const z1 = z0 + d - 1;
    // Counter base & goods
    for (let x = x0; x <= x1; x++) {
      set(x, 6, z0, BlockId.PLANKS);
      set(x, 6, z1, BlockId.PLANKS);
      if (d >= 3) set(x, 6, z0 + 1, goods, packMeta(BlockShape.SLAB_BOTTOM));
    }
    // Corner wood poles
    for (const px of [x0, x1]) {
      for (const pz of [z0, z1]) {
        set(px, 7, pz, BlockId.LOG, packMeta(BlockShape.PILLAR));
        set(px, 8, pz, BlockId.LOG, packMeta(BlockShape.PILLAR));
      }
    }
    // Striped canvas awning
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        set(x, 9, z, (x + z) % 2 === 0 ? c1 : c2, packMeta(BlockShape.SLAB_BOTTOM));
      }
    }
    set(Math.floor((x0 + x1) / 2), 8, Math.floor((z0 + z1) / 2), BlockId.LAMP_ON);
  };

  /**
   * Procedural unique Brazilian house generator — ensures NO two neighboring houses share the same facade!
   */
  let prevColorIdx = -1;
  const buildUniqueHouse = (x0: number, x1: number, z0: number, z1: number, facing: Cardinal, forcedOpts?: {
    wallColor?: string;
    floors?: number;
    hasBricks?: boolean;
    hasCobogo?: boolean;
    hasWaterTank?: boolean;
    hasSatDish?: boolean;
    fenceStyle?: number;
    roofStyle?: number;
  }) => {
    // Pick distinct color from previous house
    let cIdx = Math.floor(rng() * HOUSE_PALETTES.length);
    if (cIdx === prevColorIdx) cIdx = (cIdx + 1 + Math.floor(rng() * 5)) % HOUSE_PALETTES.length;
    prevColorIdx = cIdx;

    const wallColor = forcedOpts?.wallColor ?? HOUSE_PALETTES[cIdx];
    const fenceColor = pick(FENCE_PALETTES);
    const hasBricks = forcedOpts?.hasBricks ?? rng() < 0.22;
    const floors = forcedOpts?.floors ?? (rng() < 0.26 ? 2 : rng() < 0.08 ? 3 : 1);
    const floorH = 3;
    const wallH = floors * floorH + (rng() < 0.35 && floors === 1 ? 1 : 0);
    const fenceStyle = forcedOpts?.fenceStyle ?? rInt(0, 5); // 0=none, 1=closed wall, 2=low+bars, 3=portico, 4=open garage, 5=low wall+garden
    const roofStyle = forcedOpts?.roofStyle ?? rInt(0, 4); // 0=pitchedZ, 1=pitchedX, 2=flat parapet, 3=stepped platibanda, 4=brick rooftop annex
    const setback = fenceStyle === 0 ? 0 : rInt(1, 2);
    const doorBlock: BlockIdType = pick([BlockId.DOOR_WOOD, BlockId.DOOR_WHITE, BlockId.DOOR_MODERN, BlockId.DOOR_VENEZIANA]);
    const windowBlock: BlockIdType = pick([BlockId.VENEZIANA_WINDOW_3, BlockId.WINDOW_FRAME, BlockId.GLASS]);
    const gateBlock: BlockIdType = pick([BlockId.IRON_BARS, BlockId.DOOR_MODERN, BlockId.DOOR_VENEZIANA]);

    // Footprint adjusted by setback for front yard/porch
    let bx0 = x0, bx1 = x1, bz0 = z0, bz1 = z1;
    if (facing === 'E') bx1 -= setback;
    if (facing === 'W') bx0 += setback;
    if (facing === 'N') bz1 -= setback;
    if (facing === 'S') bz0 += setback;
    if (bx1 - bx0 < 4 || bz1 - bz0 < 4) {
      bx0 = x0; bx1 = x1; bz0 = z0; bz1 = z1;
    }

    const wallId = hasBricks ? BlockId.BRICKS : BlockId.CONCRETE_WHITE;
    const rot: BlockRotation = facing === 'E' ? 1 : facing === 'W' ? 3 : facing === 'N' ? 2 : 0;

    // Ground floor ceramic/concrete base matching user's architectural finish
    fill(x0, 5, z0, x1, 5, z1, pick([BlockId.WHITE_CERAMIC, BlockId.DIAGONAL_CERAMIC, BlockId.COBBLESTONE]));
    clearBox(bx0 + 1, 6, bz0 + 1, bx1 - 1, 5 + wallH, bz1 - 1);

    // Helper: realistic thin WALL_CENTER blocks along straight spans, FULL at corners so joints seal cleanly!
    const rectWallMeta = (x: number, z: number, rx0: number, rx1: number, rz0: number, rz1: number) => {
      const onX = x === rx0 || x === rx1;
      const onZ = z === rz0 || z === rz1;
      if (onX && onZ) return packMeta(BlockShape.FULL);
      return packMeta(BlockShape.WALL_CENTER, onX ? 1 : 0);
    };

    // Outer shell walls (thin architectural masonry walls instead of bulky 1x1 cubes!)
    for (let x = bx0; x <= bx1; x++) {
      for (let z = bz0; z <= bz1; z++) {
        if (x !== bx0 && x !== bx1 && z !== bz0 && z !== bz1) continue;
        const wm = rectWallMeta(x, z, bx0, bx1, bz0, bz1);
        for (let y = 6; y <= 5 + wallH; y++) {
          const upperBrick = !hasBricks && floors >= 2 && y >= 9 && rng() < 0.08;
          if (hasBricks || upperBrick) {
            set(x, y, z, BlockId.BRICKS, wm);
          } else {
            setPainted(x, y, z, wallColor, wm);
          }
        }
      }
    }

    // Internal floor slabs for multi-story houses
    for (let f = 1; f < floors; f++) {
      fill(bx0, 5 + f * floorH + 1, bz0, bx1, 5 + f * floorH + 1, bz1, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
    }

    // Roof variation
    const eaveY = 6 + wallH;
    fill(bx0, eaveY, bz0, bx1, eaveY, bz1, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
    if (roofStyle === 0) {
      placeRoofPitchedZ(bx0, bx1, bz0, bz1, eaveY, wallColor, hasBricks);
    } else if (roofStyle === 1) {
      placeRoofPitchedX(bx0, bx1, bz0, bz1, eaveY, wallColor, hasBricks);
    } else if (roofStyle === 2) {
      for (let x = bx0; x <= bx1; x++) {
        const wmN = rectWallMeta(x, bz0, bx0, bx1, bz0, bz1);
        const wmS = rectWallMeta(x, bz1, bx0, bx1, bz0, bz1);
        set(x, eaveY + 1, bz0, wallId, wmN); set(x, eaveY + 1, bz1, wallId, wmS);
        if (!hasBricks) { paintAllSides(x, eaveY + 1, bz0, wallColor); paintAllSides(x, eaveY + 1, bz1, wallColor); }
      }
      for (let z = bz0; z <= bz1; z++) {
        const wmW = rectWallMeta(bx0, z, bx0, bx1, bz0, bz1);
        const wmE = rectWallMeta(bx1, z, bx0, bx1, bz0, bz1);
        set(bx0, eaveY + 1, z, wallId, wmW); set(bx1, eaveY + 1, z, wallId, wmE);
        if (!hasBricks) { paintAllSides(bx0, eaveY + 1, z, wallColor); paintAllSides(bx1, eaveY + 1, z, wallColor); }
      }
    } else if (roofStyle === 3) {
      // Modern stepped Brazilian platibanda (thin masonry parapet!)
      for (let x = bx0; x <= bx1; x++) {
        const wmN = rectWallMeta(x, bz0, bx0, bx1, bz0, bz1);
        const wmS = rectWallMeta(x, bz1, bx0, bx1, bz0, bz1);
        setPainted(x, eaveY + 1, bz0, wallColor, wmN); setPainted(x, eaveY + 1, bz1, wallColor, wmS);
        if (facing === 'N' || facing === 'S') {
          if (Math.abs(x - Math.floor((bx0 + bx1) / 2)) <= 1) {
            setPainted(x, eaveY + 2, facing === 'N' ? bz1 : bz0, fenceColor, packMeta(BlockShape.WALL_CENTER, 0));
          }
        }
      }
      for (let z = bz0; z <= bz1; z++) {
        const wmW = rectWallMeta(bx0, z, bx0, bx1, bz0, bz1);
        const wmE = rectWallMeta(bx1, z, bx0, bx1, bz0, bz1);
        setPainted(bx0, eaveY + 1, z, wallColor, wmW); setPainted(bx1, eaveY + 1, z, wallColor, wmE);
        if (facing === 'E' || facing === 'W') {
          if (Math.abs(z - Math.floor((bz0 + bz1) / 2)) <= 1) {
            setPainted(facing === 'E' ? bx1 : bx0, eaveY + 2, z, fenceColor, packMeta(BlockShape.WALL_CENTER, 1));
          }
        }
      }
    } else {
      // Half-built brick rooftop room with thin brick walls (classic Bayeux skyline!)
      const ax0 = bx0 + 1;
      const ax1 = Math.min(bx1, ax0 + Math.max(3, Math.floor((bx1 - bx0) * 0.55)));
      const az0 = bz0 + 1;
      const az1 = Math.min(bz1, az0 + Math.max(3, Math.floor((bz1 - bz0) * 0.55)));
      clearBox(ax0 + 1, eaveY + 1, az0 + 1, ax1 - 1, eaveY + 3, az1 - 1);
      for (let x = ax0; x <= ax1; x++) {
        for (let z = az0; z <= az1; z++) {
          if (x !== ax0 && x !== ax1 && z !== az0 && z !== az1) continue;
          const wm = rectWallMeta(x, z, ax0, ax1, az0, az1);
          for (let y = eaveY + 1; y <= eaveY + 3; y++) set(x, y, z, BlockId.BRICKS, wm);
        }
      }
      fill(ax0, eaveY + 4, az0, ax1, eaveY + 4, az1, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
    }

    // Facade door, windows, upper balcony / cobogó
    const midX = Math.floor((bx0 + bx1) / 2);
    const midZ = Math.floor((bz0 + bz1) / 2);
    const doorOff = rInt(-1, 1);

    if (facing === 'E' || facing === 'W') {
      const fx = facing === 'E' ? bx1 : bx0;
      const dz = Math.max(bz0 + 1, Math.min(bz1 - 1, midZ + doorOff));
      placeDoor(fx, 6, dz, doorBlock, rot);
      for (let z = bz0 + 1; z <= bz1 - 1; z += 2) {
        if (Math.abs(z - dz) >= 2) {
          set(fx, 7, z, windowBlock, packMeta(BlockShape.FULL, rot));
        }
      }
      for (let f = 1; f < floors; f++) {
        const wy = 6 + f * floorH + 1;
        for (let z = bz0 + 1; z <= bz1 - 1; z++) {
          if (forcedOpts?.hasCobogo || (z % 2 === 0 && rng() < 0.65)) {
            set(fx, wy, z, f === 1 && forcedOpts?.hasCobogo ? BlockId.IRON_BARS : windowBlock, packMeta(BlockShape.FULL, rot));
            if (forcedOpts?.hasCobogo) set(fx, wy - 1, z, BlockId.VENEZIANA_WINDOW_3, packMeta(BlockShape.FULL, rot));
          }
        }
      }
    } else {
      const fz = facing === 'N' ? bz1 : bz0;
      const dx = Math.max(bx0 + 1, Math.min(bx1 - 1, midX + doorOff));
      placeDoor(dx, 6, fz, doorBlock, rot);
      for (let x = bx0 + 1; x <= bx1 - 1; x += 2) {
        if (Math.abs(x - dx) >= 2) {
          set(x, 7, fz, windowBlock, packMeta(BlockShape.FULL, rot));
        }
      }
      for (let f = 1; f < floors; f++) {
        const wy = 6 + f * floorH + 1;
        for (let x = bx0 + 1; x <= bx1 - 1; x++) {
          if (x % 2 === 0 && rng() < 0.65) {
            set(x, wy, fz, windowBlock, packMeta(BlockShape.FULL, rot));
          }
        }
      }
    }

    // Interior warm light
    set(midX, 5 + floorH, midZ, BlockId.LAMP_ON);

    // Front yard wall / gate / portico (thin masonry WALL_CENTER muros with corner pillars!)
    if (fenceStyle > 0 && setback > 0) {
      const isZLine = facing === 'E' || facing === 'W';
      const wallShapeZ = packMeta(BlockShape.WALL_CENTER, 1);
      const wallShapeX = packMeta(BlockShape.WALL_CENTER, 0);
      if (isZLine) {
        const wx = facing === 'E' ? x1 : x0;
        const gateZ = Math.max(z0 + 1, Math.min(z1 - 1, midZ + rInt(-1, 1)));
        for (let z = z0; z <= z1; z++) {
          if (fenceStyle === 4 && Math.abs(z - gateZ) <= 1) continue; // open garage
          const fm = z === z0 || z === z1 ? packMeta(BlockShape.FULL) : wallShapeZ;
          setPainted(wx, 6, z, fenceColor, fm);
          if (fenceStyle === 1 || fenceStyle === 3) setPainted(wx, 7, z, fenceColor, fm);
          else if (fenceStyle === 2) set(wx, 7, z, BlockId.IRON_BARS);
        }
        if (fenceStyle !== 4) placeDoor(wx, 6, gateZ, gateBlock, rot);
        if (fenceStyle === 3) {
          set(wx, 8, gateZ, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
          set(wx, 8, Math.min(z1, gateZ + 1), BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
        }
        if (fenceStyle === 5) {
          set(wx + (facing === 'E' ? -1 : 1), 6, z0 + 1, BlockId.LEAVES);
        }
      } else {
        const wz = facing === 'N' ? z1 : z0;
        const gateX = Math.max(x0 + 1, Math.min(x1 - 1, midX + rInt(-1, 1)));
        for (let x = x0; x <= x1; x++) {
          if (fenceStyle === 4 && Math.abs(x - gateX) <= 1) continue;
          const fm = x === x0 || x === x1 ? packMeta(BlockShape.FULL) : wallShapeX;
          setPainted(x, 6, wz, fenceColor, fm);
          if (fenceStyle === 1 || fenceStyle === 3) setPainted(x, 7, wz, fenceColor, fm);
          else if (fenceStyle === 2) set(x, 7, wz, BlockId.IRON_BARS);
        }
        if (fenceStyle !== 4) placeDoor(gateX, 6, wz, gateBlock, rot);
        if (fenceStyle === 3) {
          set(gateX, 8, wz, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
        }
        if (fenceStyle === 5) {
          set(x0 + 1, 6, wz + (facing === 'N' ? -1 : 1), BlockId.LEAVES);
        }
      }
    }

    // Rooftop Brazilian props
    if (forcedOpts?.hasWaterTank || (rng() < 0.25 && bx1 - bx0 >= 5)) {
      placeWaterTank(bx0 + 1, eaveY + 1, bz0 + 1);
    }
    if (forcedOpts?.hasSatDish || rng() < 0.22) {
      placeSatDish(bx1 - 1, eaveY + 1, bz1 - 1);
    }
  };

  /**
   * Builds a row of tightly packed UNIQUE houses along a street segment!
   */
  const fillHouseRowZ = (x0: number, x1: number, zStart: number, zEnd: number, facing: 'E' | 'W') => {
    let cur = zStart;
    while (cur <= zEnd - 5) {
      const rem = zEnd - cur + 1;
      const lotLen = rem <= 12 ? rem : rInt(7, 11);
      const lotEnd = Math.min(zEnd, cur + lotLen - 1);
      // Avoid clipping the user's house on the West side of Manoel Francisco
      if (facing === 'E' && x1 >= -44 && x0 <= -12 && lotEnd >= 3 && cur <= 18) {
        cur = lotEnd + 1;
        continue;
      }
      buildUniqueHouse(x0, x1, cur, lotEnd, facing);
      cur = lotEnd + 1;
    }
  };

  const fillHouseRowX = (xStart: number, xEnd: number, z0: number, z1: number, facing: 'N' | 'S') => {
    let cur = xStart;
    while (cur <= xEnd - 5) {
      const rem = xEnd - cur + 1;
      const lotLen = rem <= 12 ? rem : rInt(7, 11);
      const lotEnd = Math.min(xEnd, cur + lotLen - 1);
      buildUniqueHouse(cur, lotEnd, z0, z1, facing);
      cur = lotEnd + 1;
    }
  };

  /**
   * Helper for a colorful street shop / storefront along the avenue.
   */
  const buildShop = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    facing: Cardinal,
    color: string,
    awningA: BlockIdType,
    awningB: BlockIdType,
    signColor: string,
    height = 4,
    hasUpperFloor = false
  ) => {
    const totalH = height + (hasUpperFloor ? 3 : 0);
    const rot: BlockRotation = facing === 'E' ? 1 : facing === 'W' ? 3 : facing === 'N' ? 2 : 0;
    fill(x0, 5, z0, x1, 5, z1, BlockId.WHITE_CERAMIC);
    clearBox(x0 + 1, 6, z0 + 1, x1 - 1, 5 + totalH, z1 - 1);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
        const onX = x === x0 || x === x1;
        const onZ = z === z0 || z === z1;
        const wm = onX && onZ ? packMeta(BlockShape.FULL) : packMeta(BlockShape.WALL_CENTER, onX ? 1 : 0);
        for (let y = 6; y <= 5 + totalH; y++) {
          setPainted(x, y, z, y >= 6 + height ? pick(HOUSE_PALETTES) : color, wm);
        }
      }
    }
    fill(x0, 6 + totalH, z0, x1, 6 + totalH, z1, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
    const midZ = Math.floor((z0 + z1) / 2);
    const midX = Math.floor((x0 + x1) / 2);
    if (facing === 'E' || facing === 'W') {
      const fx = facing === 'E' ? x1 : x0;
      const ax = fx + (facing === 'E' ? 1 : -1);
      for (let z = z0 + 1; z <= z1 - 1; z++) {
        set(fx, 6, z, z === midZ || z === midZ + 1 ? BlockId.AIR : BlockId.GLASS);
        set(fx, 7, z, z === midZ || z === midZ + 1 ? BlockId.AIR : BlockId.GLASS);
        set(ax, 8, z, z % 2 === 0 ? awningA : awningB, packMeta(BlockShape.SLAB_BOTTOM));
        setPainted(fx, 9, z, signColor);
      }
    } else {
      const fz = facing === 'N' ? z1 : z0;
      const az = fz + (facing === 'N' ? 1 : -1);
      for (let x = x0 + 1; x <= x1 - 1; x++) {
        set(x, 6, fz, x === midX || x === midX + 1 ? BlockId.AIR : BlockId.GLASS);
        set(x, 7, fz, x === midX || x === midX + 1 ? BlockId.AIR : BlockId.GLASS);
        set(x, 8, az, x % 2 === 0 ? awningA : awningB, packMeta(BlockShape.SLAB_BOTTOM));
        setPainted(x, 9, fz, signColor);
      }
    }
    // Ceiling light inside (3D counters, shelves, products & signs come from CityInteriors3D!)
    set(midX, 5 + height, midZ, BlockId.LAMP_ON);
    void rot;
  };

  // =========================================================================
  // 1. MALHA VIÁRIA COMPLETA DE MÁRIO ANDREAZZA (Bayeux - PB)
  // =========================================================================
  // Smooth drivable asphalt roads — painted yellow dashed lines & crosswalks come from PowerGrid3D!
  const drawRoadZ = (x0: number, x1: number, z0: number, z1: number) => {
    fill(x0, 5, z0, x1, 5, z1, BlockId.ASPHALT);
    // Flush sidewalks
    fill(x0 - 2, 5, z0, x0 - 1, 5, z1, BlockId.COBBLESTONE);
    fill(x1 + 1, 5, z0, x1 + 2, 5, z1, BlockId.COBBLESTONE);
  };

  const drawRoadX = (x0: number, x1: number, z0: number, z1: number) => {
    fill(x0, 5, z0, x1, 5, z1, BlockId.ASPHALT);
    fill(x0, 5, z0 - 2, x1, 5, z0 - 1, BlockId.COBBLESTONE);
    fill(x0, 5, z1 + 1, x1, 5, z1 + 2, BlockId.COBBLESTONE);
  };

  // --- Avenidas e Ruas Principais ---
  // Av. Mário Andreazza (avenida larga mão dupla — totalmente livre para dirigir!)
  drawRoadZ(35, 46, -114, 114);
  // Rua dos Anjos (leste)
  drawRoadZ(80, 86, -114, 114);
  // Rua Manoel Francisco (RUA DO USUÁRIO — preservando casa x:-44..-12, z:3..18!)
  drawRoadZ(-9, -4, -114, 114);
  fill(-11, 5, 3, -10, 5, 18, BlockId.CONCRETE_WHITE); // calçada lisa em frente à casa do usuário
  // Rua São João Batista (oeste, com curva suave após a escola!)
  drawRoadZ(-57, -52, -114, 2);
  drawRoadZ(-67, -62, 1, 114);
  fill(-67, 5, -2, -52, 5, 4, BlockId.ASPHALT);
  fill(-67, 5, -4, -58, 5, -3, BlockId.COBBLESTONE);
  fill(-61, 5, 5, -52, 5, 6, BlockId.COBBLESTONE);
  // Rua Chico Mendes (extremo oeste)
  drawRoadZ(-96, -90, -114, 114);

  // --- Ruas Transversais (Leste–Oeste) ---
  // Av. Vereador Genival Guedes (grande avenida transversal sul)
  drawRoadX(-116, 116, -51, -44);
  // Rua Severina Alexandre da Silva (esquina norte da Rua Manoel Francisco!)
  drawRoadX(-116, 116, 44, 50);
  // Rua Compositor Luiz Gonzaga (extremo sul)
  drawRoadX(-116, 116, -96, -90);
  // Rua Margarida Maria Alves (extremo norte)
  drawRoadX(-116, 116, 89, 95);
  // Travessa Santa Luzia (ligação Manoel Francisco -> Av. Mário Andreazza)
  drawRoadX(-3, 34, 16, 20);

  // =========================================================================
  // 2. ÍCONES DA RUA MANOEL FRANCISCO (Fotos 1 e 2 + Sua Casa Intacta!)
  // =========================================================================
  // #35 — Muro cinza c/ caixa de correio preta + pórtico + parabólica
  buildUniqueHouse(-24, -12, -6, 2, 'E', {
    wallColor: '#f5d0b5',
    floors: 1,
    fenceStyle: 3,
    roofStyle: 0,
    hasSatDish: true,
    hasBricks: false,
  });
  set(-12, 7, 1, BlockId.ASPHALT); // caixa de correio preta embutida

  // Sobrado da Varanda de Cobogó (Foto 1 — z: -17..-7)
  fill(-25, 5, -17, -12, 5, -7, BlockId.COBBLESTONE);
  clearBox(-24, 6, -16, -14, 8, -8);
  for (let x = -25; x <= -13; x++) {
    for (let z = -17; z <= -7; z++) {
      if (x !== -25 && x !== -13 && z !== -17 && z !== -7) continue;
      for (let y = 6; y <= 8; y++) {
        if (z === -17 && y >= 7) set(x, y, z, BlockId.BRICKS);
        else setPainted(x, y, z, '#f2c8d2');
      }
    }
  }
  placeDoor(-13, 6, -10, BlockId.DOOR_MODERN, 1);
  set(-13, 7, -13, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 1));
  set(-13, 7, -15, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 1));
  for (let z = -17; z <= -7; z++) setPainted(-12, 6, z, '#cbd5e1');
  clear(-12, 6, -10);
  // External concrete stairs on South side
  for (let i = 0; i < 4; i++) {
    set(-12, 6 + i, -16 + i, BlockId.STONE, packMeta(BlockShape.STAIRS, 2));
    set(-13, 6 + i, -16 + i, BlockId.STONE);
  }
  fill(-25, 9, -17, -12, 9, -7, BlockId.STONE);
  clearBox(-24, 10, -16, -13, 12, -8);
  for (let y = 10; y <= 12; y++) {
    for (let z = -17; z <= -7; z++) set(-25, y, z, BlockId.BRICKS);
    for (let x = -25; x <= -12; x++) { set(x, y, -17, BlockId.BRICKS); setPainted(x, y, -7, '#dcfce7'); }
  }
  for (let z = -16; z <= -8; z++) {
    set(-12, 10, z, BlockId.VENEZIANA_WINDOW_3, packMeta(BlockShape.FULL, 1));
    set(-12, 11, z, BlockId.IRON_BARS);
  }
  for (const pz of [-17, -12, -7]) {
    set(-12, 10, pz, BlockId.CONCRETE_WHITE, packMeta(BlockShape.PILLAR));
    set(-12, 11, pz, BlockId.CONCRETE_WHITE, packMeta(BlockShape.PILLAR));
    set(-12, 12, pz, BlockId.CONCRETE_WHITE, packMeta(BlockShape.PILLAR));
  }
  placeRoofPitchedZ(-25, -12, -17, -7, 13, '#e2e8f0');

  // Rest of West side South of user's house down to Av. Genival Guedes
  fillHouseRowZ(-24, -12, -41, -18, 'E');

  // #4 — Muro branco c/ pórtico piramidal + parabólica (Foto 2 — z: 19..26)
  buildUniqueHouse(-24, -12, 19, 26, 'E', {
    wallColor: '#f5d0b5',
    floors: 1,
    fenceStyle: 3,
    roofStyle: 0,
    hasSatDish: true,
    hasBricks: false,
  });
  // Muro longo + monte de areia na calçada (Foto 2 — z: 27..31)
  for (let z = 27; z <= 31; z++) {
    setPainted(-12, 6, z, '#9ca3af');
    setPainted(-12, 7, z, '#9ca3af');
    setPainted(-12, 8, z, '#cbd5e1', packMeta(BlockShape.SLAB_BOTTOM));
  }
  set(-11, 6, 29, BlockId.SAND, packMeta(BlockShape.SLAB_BOTTOM));
  set(-11, 6, 30, BlockId.SAND, packMeta(BlockShape.SLAB_BOTTOM));
  set(-11, 6, 28, BlockId.SAND, packMeta(BlockShape.RAMP, 3));

  // Prédio/Sobrado alto de tijolo aparente 3 ANDARES (Ícone da Foto 2 — z: 32..41)
  fill(-25, 5, 32, -13, 5, 41, BlockId.COBBLESTONE);
  clearBox(-24, 6, 33, -15, 16, 40);
  for (let x = -25; x <= -15; x++) {
    for (let z = 32; z <= 41; z++) {
      if (x !== -25 && x !== -15 && z !== 32 && z !== 41) continue;
      for (let y = 6; y <= 16; y++) set(x, y, z, BlockId.BRICKS);
    }
  }
  for (const wy of [10, 14]) {
    clear(-15, wy, 35); clear(-15, wy + 1, 35);
    clear(-15, wy, 38); clear(-15, wy + 1, 38);
    clear(-18, wy, 32); clear(-18, wy + 1, 32);
    clear(-21, wy, 32); clear(-21, wy + 1, 32);
  }
  fill(-25, 17, 32, -15, 17, 41, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
  fillPainted(-14, 6, 32, -12, 8, 41, '#fef3c7');
  clearBox(-14, 6, 33, -13, 7, 40);
  placeDoor(-12, 6, 35, BlockId.DOOR_VENEZIANA, 1);
  placeDoor(-12, 6, 39, BlockId.DOOR_MODERN, 1);

  // =========================================================================
  // 3. GRANDES PONTOS REAIS DE MÁRIO ANDREAZZA (Escola, Praça, Pizzaria, Bar, Mercado, Igreja, Creche, Campo, Oficina!)
  // =========================================================================

  // --- ESCOLA MUNICIPAL EMEF JOANA FORTUNATO (x: -87..-60, z: -41..-6) ---
  fill(-87, 5, -41, -60, 5, -6, BlockId.STONE);
  // Blue/white school perimeter wall with wide front gate on East side
  for (let x = -87; x <= -60; x++) {
    setPainted(x, 6, -41, '#1d4ed8'); setPainted(x, 7, -41, '#f8fafc');
    setPainted(x, 6, -6, '#1d4ed8'); setPainted(x, 7, -6, '#f8fafc');
  }
  for (let z = -41; z <= -6; z++) {
    setPainted(-87, 6, z, '#1d4ed8'); setPainted(-87, 7, z, '#f8fafc');
    if (z < -25 || z > -21) {
      setPainted(-60, 6, z, '#1d4ed8'); setPainted(-60, 7, z, '#f8fafc');
    } else {
      set(-60, 7, z, BlockId.IRON_BARS);
    }
  }
  // Two classroom blocks (ground + 2nd floor awning)
  for (const bz of [-39, -18]) {
    fillPainted(-85, 6, bz, -64, 10, bz + 9, '#f8fafc');
    clearBox(-84, 6, bz + 1, -65, 9, bz + 8);
    // Blue school trim stripe & doors/windows
    for (let x = -84; x <= -65; x++) {
      setPainted(x, 6, bz, '#1d4ed8');
      setPainted(x, 6, bz + 9, '#1d4ed8');
      if (x % 4 === 0) {
        set(x, 7, bz + 9, BlockId.GLASS); set(x, 8, bz + 9, BlockId.GLASS);
      }
    }
    placeDoor(-78, 6, bz + 9, BlockId.DOOR_WOOD, 2);
    placeDoor(-70, 6, bz + 9, BlockId.DOOR_WOOD, 2);
    set(-75, 9, bz + 4, BlockId.LAMP_ON);
    set(-69, 9, bz + 4, BlockId.LAMP_ON);
    placeRoofPitchedX(-85, -64, bz, bz + 9, 11, '#dbeafe');
  }
  // School courtyard sports court (Quadra Poliesportiva)
  fill(-84, 5, -28, -66, 5, -20, BlockId.ASPHALT);
  for (let x = -83; x <= -67; x++) { set(x, 5, -28, BlockId.CONCRETE_WHITE); set(x, 5, -20, BlockId.CONCRETE_WHITE); }
  for (let z = -28; z <= -20; z++) { set(-83, 5, z, BlockId.CONCRETE_WHITE); set(-75, 5, z, BlockId.CONCRETE_WHITE); set(-67, 5, z, BlockId.CONCRETE_WHITE); }
  // Goals
  for (const gx of [-83, -67]) {
    set(gx, 6, -25, BlockId.IRON_BARS); set(gx, 6, -23, BlockId.IRON_BARS);
    set(gx, 7, -25, BlockId.IRON_BARS); set(gx, 7, -24, BlockId.IRON_BARS); set(gx, 7, -23, BlockId.IRON_BARS);
  }
  // Flagpole
  for (let y = 6; y <= 11; y++) set(-62, y, -29, BlockId.IRON_BARS);
  set(-61, 11, -29, BlockId.GRASS); set(-61, 10, -29, BlockId.GOLD);

  // --- PRAÇA DO MÁRIO ANDREAZZA + FEIRINHA & BARRACAS (x: -1..32, z: -41..-16) ---
  fill(-1, 5, -41, 32, 5, -16, BlockId.COBBLESTONE);
  fill(2, 5, -38, 12, 5, -19, BlockId.GRASS);
  fill(19, 5, -38, 29, 5, -19, BlockId.GRASS);
  // Central covered kiosk (coreto)
  fill(11, 5, -33, 20, 5, -24, BlockId.STONE);
  for (const kx of [12, 19]) {
    for (const kz of [-32, -25]) {
      for (let y = 6; y <= 9; y++) set(kx, y, kz, BlockId.CONCRETE_WHITE, packMeta(BlockShape.PILLAR));
    }
  }
  fill(11, 10, -33, 20, 10, -24, BlockId.ROOF_TILES, packMeta(BlockShape.SLAB_BOTTOM));
  set(15, 9, -28, BlockId.LAMP_ON);
  set(16, 9, -28, BlockId.LAMP_ON);
  // Plaza benches & lush trees
  for (const bx of [5, 8, 23, 26]) {
    set(bx, 6, -30, BlockId.PLANKS, packMeta(BlockShape.SLAB_BOTTOM));
    set(bx + 1, 6, -30, BlockId.PLANKS, packMeta(BlockShape.SLAB_BOTTOM));
  }
  placeTree(4, -36, 6, true);
  placeTree(27, -36, 6, true);
  placeTree(4, -21, 5, true);
  placeTree(27, -21, 5, true);
  // 6 Colorful street market stalls (barracas de feira!)
  placeMarketStall(2, -17, 4, 2, BlockId.WOOL_RED, BlockId.CONCRETE_WHITE, BlockId.WOOL_RED);
  placeMarketStall(7, -17, 4, 2, BlockId.GRASS, BlockId.GOLD, BlockId.GRASS);
  placeMarketStall(12, -17, 4, 2, BlockId.DIAMOND, BlockId.CONCRETE_WHITE, BlockId.SAND);
  placeMarketStall(17, -17, 4, 2, BlockId.GOLD, BlockId.WOOL_RED, BlockId.GOLD);
  placeMarketStall(22, -17, 4, 2, BlockId.CONCRETE_WHITE, BlockId.WOOL_RED, BlockId.CONCRETE_WHITE);
  placeMarketStall(27, -17, 4, 2, BlockId.DIAMOND, BlockId.GOLD, BlockId.LEAVES);

  // --- SUPERMERCADO & PADARIA MÁRIO ANDREAZZA (x: 49..77, z: -18..18) ---
  fill(49, 5, -18, 77, 5, 18, BlockId.ASPHALT); // estacionamento
  fill(56, 5, -16, 76, 5, 16, BlockId.WHITE_CERAMIC);
  clearBox(57, 6, -15, 75, 11, 15);
  for (let x = 56; x <= 76; x++) {
    for (let z = -16; z <= 16; z++) {
      if (x !== 56 && x !== 76 && z !== -16 && z !== 16) continue;
      for (let y = 6; y <= 11; y++) {
        setPainted(x, y, z, y >= 10 ? '#1d4ed8' : y === 9 ? '#facc15' : '#f8fafc');
      }
    }
  }
  fill(56, 12, -16, 76, 12, 16, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
  // Wide glass storefront & double entrance
  for (let z = -12; z <= 12; z++) {
    if (Math.abs(z) <= 2) { clear(56, 6, z); clear(56, 7, z); clear(56, 8, z); }
    else { set(56, 6, z, BlockId.GLASS); set(56, 7, z, BlockId.GLASS); }
  }
  // Supermarket ceiling lights (aisles, coolers, bakery, checkouts & carts come from CityInteriors3D!)
  for (const lz of [-10, 0, 10]) { set(60, 11, lz, BlockId.LAMP_ON); set(68, 11, lz, BlockId.LAMP_ON); }
  placeCar(50, -12, true, '#e2e8f0');
  placeCar(50, 4, true, '#1e3a8a');

  // --- PIZZARIA & LANCHONETE DA AVENIDA (x: 49..77, z: 22..41) ---
  fill(49, 5, 22, 77, 5, 41, BlockId.STONE);
  buildShop(55, 76, 23, 40, 'W', '#b91c1c', BlockId.WOOL_RED, BlockId.CONCRETE_WHITE, '#111827', 5, false);
  // Domed oven, pizzas, counter, boxes, menu, tables & patio umbrellas come from CityInteriors3D!
  for (const tz of [26, 36]) {
    set(52, 10, tz, BlockId.LAMP_ON);
  }

  // --- BAR & ESPETINHO DO ANDREAZZA (x: 49..77, z: -41..-22) ---
  fill(49, 5, -41, 77, 5, -22, BlockId.COBBLESTONE);
  buildShop(56, 76, -40, -23, 'W', '#1e293b', BlockId.GOLD, BlockId.ASPHALT, '#facc15', 4, true);
  // Warm patio string lights (bar counter, taps, bottles, pool table, grill & tables come from CityInteriors3D!)
  for (let z = -39; z <= -25; z += 4) {
    set(51, 9, z, BlockId.LAMP_ON);
  }

  // --- CORREDOR DE LOJAS & BARRACAS NA AV. MÁRIO ANDREAZZA (Oeste: x: 19..32) ---
  buildShop(20, 32, -13, -4, 'E', '#f8fafc', BlockId.WOOL_RED, BlockId.CONCRETE_WHITE, '#dc2626', 4, false); // Farmácia
  buildShop(20, 32, -3, 5, 'E', '#fbcfe8', BlockId.CONCRETE_WHITE, BlockId.WOOL_RED, '#db2777', 4, false); // Salão de Beleza
  buildShop(20, 32, 6, 14, 'E', '#1e293b', BlockId.DIAMOND, BlockId.CONCRETE_WHITE, '#f59e0b', 4, false); // Barbearia / Celular
  buildShop(20, 32, 23, 32, 'E', '#7e22ce', BlockId.CONCRETE_WHITE, BlockId.GOLD, '#6b21a8', 4, false); // Açaiteria
  buildShop(20, 32, 33, 41, 'E', '#fb923c', BlockId.GOLD, BlockId.ASPHALT, '#ea580c', 4, false); // Material de Construção
  // Building sand & brick pile outside construction shop
  set(32, 6, 40, BlockId.BRICKS, packMeta(BlockShape.SLAB_BOTTOM));
  set(33, 6, 41, BlockId.SAND, packMeta(BlockShape.SLAB_BOTTOM));
  // Street food carts/stalls along avenue edge
  placeMarketStall(31, -40, 2, 3, BlockId.GOLD, BlockId.CONCRETE_WHITE, BlockId.LEAVES); // água de coco / tapioca

  // --- IGREJA / TEMPLO COMUNITÁRIO (x: -44..-14, z: 54..84) ---
  fill(-44, 5, 54, -14, 5, 84, BlockId.STONE);
  fillPainted(-40, 6, 59, -18, 12, 79, '#fef9c3');
  clearBox(-39, 6, 60, -19, 11, 78);
  // Front South double doors facing Rua Severina Alexandre
  placeDoor(-30, 6, 59, BlockId.DOOR_WOOD, 0);
  placeDoor(-28, 6, 59, BlockId.DOOR_WOOD, 0);
  // Tall bell tower with golden cross
  fillPainted(-31, 13, 58, -27, 20, 62, '#fef08a');
  clear(-29, 17, 58); clear(-29, 18, 58);
  for (let y = 21; y <= 25; y++) set(-29, y, 60, BlockId.GOLD);
  set(-30, 23, 60, BlockId.GOLD); set(-28, 23, 60, BlockId.GOLD);
  // Ceiling warm lights inside church (stage, pulpit, glowing cross & pews come from CityInteriors3D!)
  set(-29, 11, 68, BlockId.LAMP_ON);
  set(-29, 11, 74, BlockId.LAMP_ON);
  placeRoofPitchedZ(-40, -18, 59, 79, 13, '#fef08a');

  // --- CRECHE MÃE MANDA (x: -44..-14, z: -86..-55) ---
  fill(-44, 5, -86, -14, 5, -55, BlockId.GRASS);
  fillPainted(-41, 6, -83, -17, 9, -68, '#fef08a');
  clearBox(-40, 6, -82, -18, 8, -69);
  for (let x = -41; x <= -17; x += 4) {
    setPainted(x, 6, -68, '#ef4444'); setPainted(x + 1, 6, -68, '#3b82f6');
    setPainted(x + 2, 6, -68, '#22c55e'); setPainted(x + 3, 6, -68, '#f59e0b');
  }
  placeDoor(-29, 6, -68, BlockId.DOOR_WHITE, 2);
  placeRoofPitchedX(-41, -17, -83, -68, 10, '#fde047');
  // Low colorful fence & playground slide
  for (let x = -44; x <= -14; x++) {
    if (Math.abs(x - -29) > 2) set(x, 6, -55, BlockId.IRON_BARS);
  }
  for (let i = 0; i < 3; i++) set(-36 + i, 6 + i, -62, BlockId.PLANKS);
  for (let i = 0; i < 3; i++) set(-33 + i, 8 - i, -62, BlockId.GOLD, packMeta(BlockShape.RAMP, 1));
  placeTree(-20, -60, 5, true);

  // --- QUADRA / CAMPO DE PELADA & BARZINHO DO CAMPO (x: 89..114, z: -41..-2) ---
  fill(89, 5, -41, 114, 5, -2, BlockId.SAND);
  for (let x = 90; x <= 113; x++) { set(x, 5, -40, BlockId.CONCRETE_WHITE); set(x, 5, -3, BlockId.CONCRETE_WHITE); }
  for (let z = -40; z <= -3; z++) { set(90, 5, z, BlockId.CONCRETE_WHITE); set(113, 5, z, BlockId.CONCRETE_WHITE); }
  for (let x = 90; x <= 113; x++) set(x, 5, -21, BlockId.CONCRETE_WHITE);
  // Goals
  for (const gz of [-40, -3]) {
    for (let x = 99; x <= 104; x++) { set(x, 8, gz, BlockId.IRON_BARS); }
    set(99, 6, gz, BlockId.IRON_BARS); set(99, 7, gz, BlockId.IRON_BARS);
    set(104, 6, gz, BlockId.IRON_BARS); set(104, 7, gz, BlockId.IRON_BARS);
  }
  // Tall floodlight poles around the soccer field
  for (const [fx, fz] of [[89, -41], [114, -41], [89, -2], [114, -2]] as Array<[number, number]>) {
    for (let y = 6; y <= 14; y++) set(fx, y, fz, BlockId.IRON_BARS);
    set(fx, 15, fz, BlockId.LAMP_ON);
  }

  // --- OFICINA MECÂNICA & LAVA-JATO (x: -1..32, z: 54..84) ---
  fill(-1, 5, 54, 32, 5, 84, BlockId.ASPHALT);
  fill(4, 5, 62, 28, 5, 82, BlockId.STONE);
  clearBox(5, 6, 63, 27, 11, 81);
  for (let x = 4; x <= 28; x++) {
    for (let z = 62; z <= 82; z++) {
      if (x !== 4 && x !== 28 && z !== 62 && z !== 82) continue;
      for (let y = 6; y <= 11; y++) {
        if (z === 62 && x >= 8 && x <= 24 && y <= 9) continue; // open wide garage bays
        set(x, y, z, BlockId.BRICKS);
      }
    }
  }
  fill(4, 12, 62, 28, 12, 82, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
  set(12, 10, 72, BlockId.LAMP_ON);
  set(20, 10, 72, BlockId.LAMP_ON);
  placeCar(10, 68, true, '#991b1b');
  placeCar(18, 68, true, '#334155');
  // Tire stack
  set(26, 6, 63, BlockId.ASPHALT); set(26, 7, 63, BlockId.ASPHALT); set(25, 6, 63, BlockId.ASPHALT);

  // =========================================================================
  // 4. TODAS AS DEMAIS QUADRAS RESIDENCIAIS (Casas 100% únicas e sem repetição!)
  // =========================================================================
  // East side of Rua Manoel Francisco (between Manoel Francisco & Av. Mário Andreazza / Praça)
  fillHouseRowZ(-1, 16, -13, 13, 'W');
  fillHouseRowZ(-1, 16, 23, 41, 'W');
  // South & North corners of Manoel Francisco (beyond Av. Genival Guedes & Rua Severina)
  fillHouseRowZ(-24, -12, -87, -54, 'E');
  fillHouseRowZ(-1, 16, -87, -54, 'W');
  fillHouseRowZ(-1, 16, -114, -99, 'W');
  fillHouseRowZ(-24, -12, -114, -99, 'E');
  fillHouseRowZ(-24, -12, 98, 114, 'E');
  fillHouseRowZ(-1, 16, 98, 114, 'W');

  // West of user's house / Rua São João Batista
  fillHouseRowZ(-49, -28, -41, -1, 'E');
  fillHouseRowZ(-49, -28, 22, 41, 'E');
  fillHouseRowZ(-49, -28, 54, 86, 'E'); // beside church
  fillHouseRowZ(-59, -46, 54, 86, 'W');
  fillHouseRowZ(-87, -70, 5, 41, 'E');
  fillHouseRowZ(-87, -70, 54, 86, 'E');
  fillHouseRowZ(-87, -70, -87, -54, 'E');
  fillHouseRowZ(-49, -45, -87, -54, 'W');
  fillHouseRowZ(-114, -99, -41, 41, 'E');
  fillHouseRowZ(-114, -99, 54, 86, 'E');
  fillHouseRowZ(-114, -99, -87, -54, 'E');

  // East of Av. Mário Andreazza & Rua dos Anjos
  fillHouseRowZ(49, 64, 54, 86, 'W');
  fillHouseRowZ(66, 77, 54, 86, 'E');
  fillHouseRowZ(49, 64, -87, -54, 'W');
  fillHouseRowZ(66, 77, -87, -54, 'E');
  fillHouseRowZ(89, 103, 5, 41, 'W');
  fillHouseRowZ(89, 103, 54, 86, 'W');
  fillHouseRowZ(89, 103, -87, -54, 'W');
  fillHouseRowZ(105, 116, 5, 41, 'W');
  fillHouseRowZ(105, 116, 54, 86, 'W');
  fillHouseRowZ(105, 116, -87, -54, 'W');

  // North & South border streets (Compositor Luiz Gonzaga & Margarida Maria Alves)
  fillHouseRowX(20, 32, 98, 113, 'S');
  fillHouseRowX(49, 77, 98, 113, 'S');
  fillHouseRowX(89, 114, 98, 113, 'S');
  fillHouseRowX(-87, -70, 98, 113, 'S');
  fillHouseRowX(-59, -28, 98, 113, 'S');
  fillHouseRowX(20, 32, -113, -99, 'N');
  fillHouseRowX(49, 77, -113, -99, 'N');
  fillHouseRowX(89, 114, -113, -99, 'N');
  fillHouseRowX(-87, -70, -113, -99, 'N');
  fillHouseRowX(-49, -28, -113, -99, 'N');

  // Extra corner shops & bodegas along Av. Genival Guedes (varied facades instead of one huge block)
  buildShop(20, 32, -86, -77, 'E', '#bae6fd', BlockId.DIAMOND, BlockId.CONCRETE_WHITE, '#0369a1', 4, true); // Padaria & Confeitaria
  buildShop(20, 32, -76, -66, 'E', '#fde68a', BlockId.GOLD, BlockId.WOOL_RED, '#b45309', 4, false); // Depósito de Bebidas
  buildShop(20, 32, -65, -54, 'E', '#fecaca', BlockId.WOOL_RED, BlockId.CONCRETE_WHITE, '#b91c1c', 4, true); // Loja de Roupas & Variedades
  buildShop(-113, -99, -86, -73, 'E', '#fef08a', BlockId.GOLD, BlockId.CONCRETE_WHITE, '#b45309', 4, false); // Bodega / Mercadinho da Esquina
  fillHouseRowZ(-113, -99, -71, -54, 'E');

  // =========================================================================
  // 5. CARROS, MOTOS, POSTES DE CONCRETO, TRANSFORMADORES & FIAÇÃO AÉREA REAL!
  // =========================================================================
  // Keep roads completely clear for the REAL drivable 3-seat 3D cars (Vehicles3D)!
  void placeCar;
  void CAR_PALETTES;
  placeMotorcycle(-3, 10);
  placeMotorcycle(33, 26, BlockId.DIAMOND);
  placeMotorcycle(52, -26, BlockId.GOLD);

  // Smooth tapered 3D concrete utility poles, crossarms, transformers, curved streetlamps,
  // thick sagging catenary overhead power lines, and street signs are rendered by PowerGrid3D!
  void placeUtilityPole;
  void placeWire;

  // Neighborhood tropical trees framing streets, yards, and corners (kept strictly off road asphalt!)
  const treeCoords: Array<[number, number, number, boolean]> = [
    [-26, -30, 5, true], [-26, 36, 6, true], [14, 13, 4, false], [29, -40, 5, false],
    [-46, -42, 6, true], [-46, 42, 6, true], [33, -55, 6, true], [48, 55, 6, true],
    [-88, -55, 6, true], [-88, 42, 6, true], [88, 42, 5, true], [88, -42, 6, true],
    [16, -98, 5, true], [-30, 86, 6, true], [112, 86, 5, false], [-110, -86, 5, false],
    [-110, 42, 6, true], [110, -98, 5, true],
  ];
  for (const [tx, tz, th, lush] of treeCoords) {
    placeTree(tx, tz, th, lush);
  }

  return { cells, finishes };
}

function getBlueprint(): TownBlueprint {
  if (!cachedBlueprint) {
    cachedBlueprint = buildTownBlueprint();
  }
  return cachedBlueprint;
}

export function getTownCell(wx: number, wy: number, wz: number): TownCell | undefined {
  if (!isInTownArea(wx, wz)) return undefined;
  return getBlueprint().cells.get(keyOf(wx, wy, wz));
}

export function getTownFaceFinishes(wx: number, wy: number, wz: number): BlockFaceFinishes | undefined {
  if (!isInTownArea(wx, wz)) return undefined;
  return getBlueprint().finishes.get(keyOf(wx, wy, wz));
}
