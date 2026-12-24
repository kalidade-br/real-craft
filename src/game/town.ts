import { BlockId, BlockIdType } from './blocks';
import { BlockRotation, BlockShape, FaceDir, FaceDirection, packMeta } from './shapes';
import type { BlockFaceFinishes } from './world';

export interface TownCell {
  id: BlockIdType;
  meta: number;
}

/**
 * Spawn right on the sidewalk of Rua das Acácias facing the main house (x: -44..-12, z: 3..18).
 */
export const TOWN_SPAWN = {
  x: -10.5,
  y: 6.3,
  z: 11.0,
  yaw: -Math.PI / 2,
  pitch: -0.08,
};

export interface HouseDecorAnchor {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  bx0: number;
  bx1: number;
  bz0: number;
  bz1: number;
  facing: 'E' | 'W' | 'N' | 'S';
  wallColor: string;
  trimColor: string;
  fenceColor: string;
  floors: number;
  roofStyle: number;
  hasGarden: boolean;
  setback: number;
  doorX: number;
  doorZ: number;
  gateX: number;
  gateZ: number;
  windowSpots: Array<[number, number, number]>;
}

export interface SidewalkCell {
  x: number;
  z: number;
  asphN: boolean; // +Z touches road asphalt
  asphS: boolean; // -Z touches road asphalt
  asphE: boolean; // +X touches road asphalt
  asphW: boolean; // -X touches road asphalt
  isCorner: boolean;
  isInner: boolean;
}

interface TownBlueprint {
  cells: Map<string, TownCell>;
  finishes: Map<string, BlockFaceFinishes>;
  houseAnchors: HouseDecorAnchor[];
  sidewalkCells: SidewalkCell[];
}

let cachedBlueprint: TownBlueprint | null = null;

// Full Vila Horizonte (Nova Serra) neighborhood bounds (~236 x 236 blocks)
export const TOWN_MIN_X = -118;
export const TOWN_MAX_X = 118;
export const TOWN_MIN_Z = -116;
export const TOWN_MAX_Z = 116;

const AREA_MIN_X = TOWN_MIN_X;
const AREA_MAX_X = TOWN_MAX_X;
const AREA_MIN_Z = TOWN_MIN_Z;
const AREA_MAX_Z = TOWN_MAX_Z;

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

// Vibrant Brazilian residential plaster palette (main wall, contrasting trim/platibanda, matching muro)
const HOUSE_COLOR_SCHEMES: Array<{ wall: string; trim: string; fence: string }> = [
  { wall: '#e07a5f', trim: '#fef3c7', fence: '#f5d0b5' }, // coral terracota + creme
  { wall: '#0ea5e9', trim: '#f8fafc', fence: '#e0f2fe' }, // azul turquesa + branco
  { wall: '#facc15', trim: '#78350f', fence: '#fef9c3' }, // amarelo solar + café
  { wall: '#10b981', trim: '#f1f5f9', fence: '#d1fae5' }, // verde esmeralda + gelo
  { wall: '#f472b6', trim: '#fff1f2', fence: '#fce7f3' }, // rosa antigo + branco
  { wall: '#fb923c', trim: '#fffbeb', fence: '#ffedd5' }, // salmão quente + marfim
  { wall: '#3b82f6', trim: '#f8fafc', fence: '#dbeafe' }, // azul royal + branco
  { wall: '#fef3c7', trim: '#b45309', fence: '#fde68a' }, // creme baunilha + ocre
  { wall: '#a78bfa', trim: '#f5f3ff', fence: '#ede9fe' }, // lavanda + branco
  { wall: '#34d399', trim: '#1e293b', fence: '#ecfdf5' }, // menta vibrante + grafite
  { wall: '#f8fafc', trim: '#334155', fence: '#e2e8f0' }, // branco moderno + chumbo
  { wall: '#64748b', trim: '#f8fafc', fence: '#cbd5e1' }, // cinza contemporâneo + branco
  { wall: '#c2410c', trim: '#fef3c7', fence: '#fed7aa' }, // terracota rústica + creme
  { wall: '#2dd4bf', trim: '#134e4a', fence: '#ccfbf1' }, // turquesa tropical + verde escuro
  { wall: '#eab308', trim: '#fefce8', fence: '#fef08a' }, // mostarda + baunilha
  { wall: '#fdba74', trim: '#7c2d12', fence: '#ffedd5' }, // pêssego + mogno
  { wall: '#e11d48', trim: '#fff1f2', fence: '#ffe4e6' }, // vinho suave + marfim
  { wall: '#38bdf8', trim: '#0c4a6e', fence: '#e0f2fe' }, // azul celeste + marinho
  { wall: '#84cc16', trim: '#f7fee7', fence: '#ecfccb' }, // verde limão suave + branco
  { wall: '#d6d3d1', trim: '#44403c', fence: '#e7e5e4' }, // areia quente + café
];

const HOUSE_PALETTES = HOUSE_COLOR_SCHEMES.map((s) => s.wall);
const FENCE_PALETTES = HOUSE_COLOR_SCHEMES.map((s) => s.fence);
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
  const houseAnchors: HouseDecorAnchor[] = [];
  const rng = createRng(42091847);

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

  const paintAllFaces = (wx: number, wy: number, wz: number, color: string) => {
    paintAllSides(wx, wy, wz, color);
    paintFace(wx, wy, wz, FaceDir.TOP, color);
    paintFace(wx, wy, wz, FaceDir.BOTTOM, color);
  };

  const setPainted = (wx: number, wy: number, wz: number, color: string, meta = 0) => {
    set(wx, wy, wz, BlockId.CONCRETE_WHITE, meta);
    paintAllFaces(wx, wy, wz, color);
  };

  // Thin plastered & painted brick wall block (keeps thin WALL_CENTER brick geometry with smooth colorful reboco!)
  const setBrickPainted = (wx: number, wy: number, wz: number, color: string, meta = 0) => {
    set(wx, wy, wz, BlockId.BRICKS, meta);
    paintAllFaces(wx, wy, wz, color);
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

  // Thin 0.24m architectural slab (matches Brazilian curb & eave thickness!)
  const THIN_SLAB = packMeta(BlockShape.SLAB_BOTTOM, 0, true, false);

  // Thin masonry brick wall along any rectangle perimeter (no bulky 1x1 full blocks even at corners!)
  const rectWallMeta = (x: number, z: number, rx0: number, rx1: number, rz0: number, rz1: number) => {
    const onX = x === rx0 || x === rx1;
    const onZ = z === rz0 || z === rz1;
    return packMeta(BlockShape.WALL_CENTER, onX && !onZ ? 1 : 0);
  };

  // Floor helper: solid sub-base at y=5 and thin ceramic/asphalt carpet at y=6 (top = 6.082)
  const fillFloorCarpet = (x0: number, z0: number, x1: number, z1: number, carpetId: BlockIdType) => {
    fill(x0, 5, z0, x1, 5, z1, BlockId.STONE);
    fill(x0, 6, z0, x1, 6, z1, carpetId);
  };

  const roadAsphaltKeys = new Set<string>();
  const isAsphaltCell = (wx: number, wz: number): boolean => {
    if (roadAsphaltKeys.has(keyOf(wx, 6, wz))) return true;
    const c = cells.get(keyOf(wx, 6, wz));
    return c !== undefined && c.id === BlockId.ASPHALT && c.meta === 0;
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
          if (useBricks) set(x, y, gz, BlockId.BRICKS, packMeta(BlockShape.WALL_CENTER, 0));
          else setBrickPainted(x, y, gz, gableColor, packMeta(BlockShape.WALL_CENTER, 0));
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
          if (useBricks) set(gx, y, z, BlockId.BRICKS, packMeta(BlockShape.WALL_CENTER, 1));
          else setBrickPainted(gx, y, z, gableColor, packMeta(BlockShape.WALL_CENTER, 1));
        }
      }
    }
  };

  // Single-slope modern shed roof (telhado 1 água / meia-água contemporânea!)
  const placeRoofShed = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    eaveY: number,
    facing: Cardinal,
    wallColor: string,
    useBricks: boolean
  ) => {
    const isEW = facing === 'E' || facing === 'W';
    const span = isEW ? x1 - x0 : z1 - z0;
    const maxRise = Math.min(3, Math.max(1, Math.floor(span * 0.45)));
    if (isEW) {
      for (let x = x0; x <= x1; x++) {
        const t = facing === 'E' ? (x1 - x) / Math.max(1, span) : (x - x0) / Math.max(1, span);
        const ry = eaveY + Math.floor(t * maxRise);
        const rRot: BlockRotation = facing === 'E' ? 1 : 3;
        for (let z = z0; z <= z1; z++) {
          set(x, ry, z, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, rRot));
        }
        for (const gz of [z0, z1]) {
          for (let y = eaveY; y < ry; y++) {
            if (useBricks) set(x, y, gz, BlockId.BRICKS, packMeta(BlockShape.WALL_CENTER, 0));
            else setBrickPainted(x, y, gz, wallColor, packMeta(BlockShape.WALL_CENTER, 0));
          }
        }
      }
    } else {
      for (let z = z0; z <= z1; z++) {
        const t = facing === 'N' ? (z1 - z) / Math.max(1, span) : (z - z0) / Math.max(1, span);
        const ry = eaveY + Math.floor(t * maxRise);
        const rRot: BlockRotation = facing === 'N' ? 2 : 0;
        for (let x = x0; x <= x1; x++) {
          set(x, ry, z, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, rRot));
        }
        for (const gx of [x0, x1]) {
          for (let y = eaveY; y < ry; y++) {
            if (useBricks) set(gx, y, z, BlockId.BRICKS, packMeta(BlockShape.WALL_CENTER, 1));
            else setBrickPainted(gx, y, z, wallColor, packMeta(BlockShape.WALL_CENTER, 1));
          }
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
    set(wx, wy + 1, wz, BlockId.CONCRETE_WHITE, THIN_SLAB);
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
    trimColor?: string;
    fenceColor?: string;
    floors?: number;
    hasBricks?: boolean;
    hasCobogo?: boolean;
    hasWaterTank?: boolean;
    hasSatDish?: boolean;
    fenceStyle?: number;
    roofStyle?: number;
    hasGarden?: boolean;
  }) => {
    // Pick distinct vibrant color scheme from previous house
    let cIdx = Math.floor(rng() * HOUSE_COLOR_SCHEMES.length);
    if (cIdx === prevColorIdx) cIdx = (cIdx + 1 + Math.floor(rng() * 7)) % HOUSE_COLOR_SCHEMES.length;
    prevColorIdx = cIdx;
    const scheme = HOUSE_COLOR_SCHEMES[cIdx];

    const wallColor = forcedOpts?.wallColor ?? scheme.wall;
    const trimColor = forcedOpts?.trimColor ?? scheme.trim;
    const fenceColor = forcedOpts?.fenceColor ?? scheme.fence;
    // ~15% exposed brick accents; ~85% smooth colorful plastered thin brick walls!
    const hasBricks = forcedOpts?.hasBricks ?? rng() < 0.14;
    const floors = forcedOpts?.floors ?? (rng() < 0.28 ? 2 : rng() < 0.08 ? 3 : 1);
    const floorH = 3;
    const wallH = floors * floorH + (rng() < 0.35 && floors === 1 ? 1 : 0);
    const fenceStyle = forcedOpts?.fenceStyle ?? rInt(1, 5); // 1=muro rebocado, 2=baixo+grade, 3=pórtico iluminado, 4=garagem aberta, 5=jardim aberto
    const roofStyle = forcedOpts?.roofStyle ?? rInt(0, 5); // 0=2águasZ, 1=2águasX, 2=platibanda, 3=platibanda dupla, 4=terraço gourmet, 5=1 água moderna
    const setback = fenceStyle === 0 ? 0 : rInt(1, 2);
    const hasGarden = forcedOpts?.hasGarden ?? (setback >= 1 && rng() < 0.78);
    const doorBlock: BlockIdType = pick([BlockId.DOOR_WOOD, BlockId.DOOR_WHITE, BlockId.DOOR_MODERN, BlockId.DOOR_VENEZIANA]);
    const windowBlock: BlockIdType = pick([BlockId.VENEZIANA_WINDOW_3, BlockId.WINDOW_FRAME, BlockId.GLASS]);
    const gateBlock: BlockIdType = pick([BlockId.IRON_BARS, BlockId.DOOR_MODERN, BlockId.DOOR_VENEZIANA]);

    // Footprint adjusted by setback for front yard/garden/porch
    let bx0 = x0, bx1 = x1, bz0 = z0, bz1 = z1;
    if (facing === 'E') bx1 -= setback;
    if (facing === 'W') bx0 += setback;
    if (facing === 'N') bz1 -= setback;
    if (facing === 'S') bz0 += setback;
    if (bx1 - bx0 < 4 || bz1 - bz0 < 4) {
      bx0 = x0; bx1 = x1; bz0 = z0; bz1 = z1;
    }

    const rot: BlockRotation = facing === 'E' ? 1 : facing === 'W' ? 3 : facing === 'N' ? 2 : 0;

    // Ground floor: solid stone base at y=5 + thin ceramic interior floor at y=6
    clearBox(bx0 + 1, 6, bz0 + 1, bx1 - 1, 5 + wallH, bz1 - 1);
    fill(x0, 5, z0, x1, 5, z1, BlockId.STONE);
    if (hasGarden) {
      fill(x0, 5, z0, x1, 5, z1, BlockId.GRASS);
      fill(bx0, 5, bz0, bx1, 5, bz1, BlockId.STONE);
    }
    const interiorFloor = pick([BlockId.WHITE_CERAMIC, BlockId.DIAGONAL_CERAMIC]);
    fill(bx0 + 1, 6, bz0 + 1, bx1 - 1, 6, bz1 - 1, interiorFloor);

    // Outer shell walls: thin brick WALL_CENTER with vibrant smooth plaster paint (or exposed brick accent!)
    for (let x = bx0; x <= bx1; x++) {
      for (let z = bz0; z <= bz1; z++) {
        if (x !== bx0 && x !== bx1 && z !== bz0 && z !== bz1) continue;
        const wm = rectWallMeta(x, z, bx0, bx1, bz0, bz1);
        for (let y = 6; y <= 5 + wallH; y++) {
          const isTopBand = y === 5 + wallH && !hasBricks;
          const isBrickAccent = hasBricks || (!isTopBand && y === 6 && rng() < 0.04);
          if (isBrickAccent) {
            set(x, y, z, BlockId.BRICKS, wm);
          } else {
            setBrickPainted(x, y, z, isTopBand ? trimColor : wallColor, wm);
          }
        }
      }
    }

    // Thin internal floor slabs for multi-story houses (0.24m)
    for (let f = 1; f < floors; f++) {
      fill(bx0, 5 + f * floorH + 1, bz0, bx1, 5 + f * floorH + 1, bz1, BlockId.STONE, THIN_SLAB);
      // Contrasting horizontal facade ribbon at floor slab line
      if (!hasBricks) {
        for (let x = bx0; x <= bx1; x++) {
          setBrickPainted(x, 5 + f * floorH + 1, bz0, trimColor, rectWallMeta(x, bz0, bx0, bx1, bz0, bz1));
          setBrickPainted(x, 5 + f * floorH + 1, bz1, trimColor, rectWallMeta(x, bz1, bx0, bx1, bz0, bz1));
        }
        for (let z = bz0; z <= bz1; z++) {
          setBrickPainted(bx0, 5 + f * floorH + 1, z, trimColor, rectWallMeta(bx0, z, bx0, bx1, bz0, bz1));
          setBrickPainted(bx1, 5 + f * floorH + 1, z, trimColor, rectWallMeta(bx1, z, bx0, bx1, bz0, bz1));
        }
      }
    }

    // 6 distinct roof styles with contrasting painted trims!
    const eaveY = 6 + wallH;
    fill(bx0, eaveY, bz0, bx1, eaveY, bz1, BlockId.STONE, THIN_SLAB);
    if (roofStyle === 0) {
      placeRoofPitchedZ(bx0, bx1, bz0, bz1, eaveY, hasBricks ? wallColor : trimColor, hasBricks);
    } else if (roofStyle === 1) {
      placeRoofPitchedX(bx0, bx1, bz0, bz1, eaveY, hasBricks ? wallColor : trimColor, hasBricks);
    } else if (roofStyle === 2) {
      // Platibanda moderna com friso colorido
      for (let x = bx0; x <= bx1; x++) {
        const wmN = rectWallMeta(x, bz0, bx0, bx1, bz0, bz1);
        const wmS = rectWallMeta(x, bz1, bx0, bx1, bz0, bz1);
        if (hasBricks) {
          set(x, eaveY + 1, bz0, BlockId.BRICKS, wmN);
          set(x, eaveY + 1, bz1, BlockId.BRICKS, wmS);
        } else {
          setBrickPainted(x, eaveY + 1, bz0, trimColor, wmN);
          setBrickPainted(x, eaveY + 1, bz1, trimColor, wmS);
        }
      }
      for (let z = bz0; z <= bz1; z++) {
        const wmW = rectWallMeta(bx0, z, bx0, bx1, bz0, bz1);
        const wmE = rectWallMeta(bx1, z, bx0, bx1, bz0, bz1);
        if (hasBricks) {
          set(bx0, eaveY + 1, z, BlockId.BRICKS, wmW);
          set(bx1, eaveY + 1, z, BlockId.BRICKS, wmE);
        } else {
          setBrickPainted(bx0, eaveY + 1, z, trimColor, wmW);
          setBrickPainted(bx1, eaveY + 1, z, trimColor, wmE);
        }
      }
    } else if (roofStyle === 3) {
      // Platibanda escalonada dupla de 2 cores (estilo alto padrão brasileiro!)
      for (let x = bx0; x <= bx1; x++) {
        setBrickPainted(x, eaveY + 1, bz0, wallColor, rectWallMeta(x, bz0, bx0, bx1, bz0, bz1));
        setBrickPainted(x, eaveY + 1, bz1, wallColor, rectWallMeta(x, bz1, bx0, bx1, bz0, bz1));
        if (facing === 'N' || facing === 'S') {
          if (Math.abs(x - Math.floor((bx0 + bx1) / 2)) <= 1) {
            setBrickPainted(x, eaveY + 2, facing === 'N' ? bz1 : bz0, trimColor, packMeta(BlockShape.WALL_CENTER, 0));
          }
        }
      }
      for (let z = bz0; z <= bz1; z++) {
        setBrickPainted(bx0, eaveY + 1, z, wallColor, rectWallMeta(bx0, z, bx0, bx1, bz0, bz1));
        setBrickPainted(bx1, eaveY + 1, z, wallColor, rectWallMeta(bx1, z, bx0, bx1, bz0, bz1));
        if (facing === 'E' || facing === 'W') {
          if (Math.abs(z - Math.floor((bz0 + bz1) / 2)) <= 1) {
            setBrickPainted(facing === 'E' ? bx1 : bx0, eaveY + 2, z, trimColor, packMeta(BlockShape.WALL_CENTER, 1));
          }
        }
      }
    } else if (roofStyle === 4) {
      // Terraço com anexo gourmet de tijolinho aparente + laje fina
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
      fill(ax0, eaveY + 4, az0, ax1, eaveY + 4, az1, BlockId.STONE, THIN_SLAB);
      // Protective iron terrace railing
      for (let x = bx0; x <= bx1; x++) {
        if (x < ax0 || x > ax1) set(x, eaveY + 1, facing === 'N' ? bz1 : bz0, BlockId.IRON_BARS);
      }
    } else {
      // Telhado 1 água moderno (meia-água inclinada!)
      placeRoofShed(bx0, bx1, bz0, bz1, eaveY, facing, trimColor, hasBricks);
    }

    // Facade door, windows, upper balcony / cobogó
    const midX = Math.floor((bx0 + bx1) / 2);
    const midZ = Math.floor((bz0 + bz1) / 2);
    const doorOff = rInt(-1, 1);
    let doorX = midX;
    let doorZ = midZ;
    let gateX = midX;
    let gateZ = midZ;
    const windowSpots: Array<[number, number, number]> = [];

    if (facing === 'E' || facing === 'W') {
      const fx = facing === 'E' ? bx1 : bx0;
      doorX = fx;
      doorZ = Math.max(bz0 + 1, Math.min(bz1 - 1, midZ + doorOff));
      placeDoor(fx, 6, doorZ, doorBlock, rot);
      for (let z = bz0 + 1; z <= bz1 - 1; z += 2) {
        if (Math.abs(z - doorZ) >= 2) {
          set(fx, 7, z, windowBlock, packMeta(BlockShape.FULL, rot));
          windowSpots.push([fx, 7, z]);
        }
      }
      for (let f = 1; f < floors; f++) {
        const wy = 6 + f * floorH + 1;
        for (let z = bz0 + 1; z <= bz1 - 1; z++) {
          if (forcedOpts?.hasCobogo || (z % 2 === 0 && rng() < 0.65)) {
            set(fx, wy, z, f === 1 && forcedOpts?.hasCobogo ? BlockId.IRON_BARS : windowBlock, packMeta(BlockShape.FULL, rot));
            if (forcedOpts?.hasCobogo) set(fx, wy - 1, z, BlockId.VENEZIANA_WINDOW_3, packMeta(BlockShape.FULL, rot));
            else windowSpots.push([fx, wy, z]);
          }
        }
      }
    } else {
      const fz = facing === 'N' ? bz1 : bz0;
      doorX = Math.max(bx0 + 1, Math.min(bx1 - 1, midX + doorOff));
      doorZ = fz;
      placeDoor(doorX, 6, fz, doorBlock, rot);
      for (let x = bx0 + 1; x <= bx1 - 1; x += 2) {
        if (Math.abs(x - doorX) >= 2) {
          set(x, 7, fz, windowBlock, packMeta(BlockShape.FULL, rot));
          windowSpots.push([x, 7, fz]);
        }
      }
      for (let f = 1; f < floors; f++) {
        const wy = 6 + f * floorH + 1;
        for (let x = bx0 + 1; x <= bx1 - 1; x++) {
          if (x % 2 === 0 && rng() < 0.65) {
            set(x, wy, fz, windowBlock, packMeta(BlockShape.FULL, rot));
            windowSpots.push([x, wy, fz]);
          }
        }
      }
    }

    // Interior warm light
    set(midX, 5 + floorH, midZ, BlockId.LAMP_ON);

    // Front yard wall / gate / portico + stone walkway & manicured garden beds!
    if (fenceStyle > 0 && setback > 0) {
      const isZLine = facing === 'E' || facing === 'W';
      const wallShapeZ = packMeta(BlockShape.WALL_CENTER, 1);
      const wallShapeX = packMeta(BlockShape.WALL_CENTER, 0);
      if (isZLine) {
        const wx = facing === 'E' ? x1 : x0;
        gateX = wx;
        gateZ = doorZ;
        // Stone stepping walkway from front gate straight to the door
        if (hasGarden) {
          for (let px = Math.min(bx0, wx); px <= Math.max(bx1, wx); px++) {
            if (px > bx0 && px < bx1) continue;
            set(px, 5, gateZ, BlockId.COBBLESTONE);
          }
        }
        for (let z = z0; z <= z1; z++) {
          if (fenceStyle === 4 && Math.abs(z - gateZ) <= 1) continue; // open garage
          setBrickPainted(wx, 6, z, fenceColor, wallShapeZ);
          if (fenceStyle === 1 || fenceStyle === 3) setBrickPainted(wx, 7, z, fenceColor, wallShapeZ);
          else if (fenceStyle === 2) set(wx, 7, z, BlockId.IRON_BARS);
        }
        if (fenceStyle !== 4) placeDoor(wx, 6, gateZ, gateBlock, rot);
        if (fenceStyle === 3) {
          setBrickPainted(wx, 8, gateZ, trimColor, THIN_SLAB);
          setBrickPainted(wx, 8, Math.min(z1, gateZ + 1), trimColor, THIN_SLAB);
        }
        // Small trimmed garden bushes flanking gate inside yard
        if (hasGarden && setback >= 2) {
          const gx = facing === 'E' ? wx - 1 : wx + 1;
          if (z0 + 1 !== gateZ) set(gx, 6, z0 + 1, BlockId.LEAVES);
          if (z1 - 1 !== gateZ) set(gx, 6, z1 - 1, BlockId.LEAVES);
        }
      } else {
        const wz = facing === 'N' ? z1 : z0;
        gateX = doorX;
        gateZ = wz;
        if (hasGarden) {
          for (let pz = Math.min(bz0, wz); pz <= Math.max(bz1, wz); pz++) {
            if (pz > bz0 && pz < bz1) continue;
            set(gateX, 5, pz, BlockId.COBBLESTONE);
          }
        }
        for (let x = x0; x <= x1; x++) {
          if (fenceStyle === 4 && Math.abs(x - gateX) <= 1) continue;
          setBrickPainted(x, 6, wz, fenceColor, wallShapeX);
          if (fenceStyle === 1 || fenceStyle === 3) setBrickPainted(x, 7, wz, fenceColor, wallShapeX);
          else if (fenceStyle === 2) set(x, 7, wz, BlockId.IRON_BARS);
        }
        if (fenceStyle !== 4) placeDoor(gateX, 6, wz, gateBlock, rot);
        if (fenceStyle === 3) {
          setBrickPainted(gateX, 8, wz, trimColor, THIN_SLAB);
        }
        if (hasGarden && setback >= 2) {
          const gz = facing === 'N' ? wz - 1 : wz + 1;
          if (x0 + 1 !== gateX) set(x0 + 1, 6, gz, BlockId.LEAVES);
          if (x1 - 1 !== gateX) set(x1 - 1, 6, gz, BlockId.LEAVES);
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

    houseAnchors.push({
      x0, x1, z0, z1, bx0, bx1, bz0, bz1, facing,
      wallColor, trimColor, fenceColor, floors, roofStyle, hasGarden, setback,
      doorX, doorZ, gateX, gateZ, windowSpots,
    });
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
      // Avoid clipping the main house on the West side of Rua das Acácias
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
    clearBox(x0 + 1, 6, z0 + 1, x1 - 1, 5 + totalH, z1 - 1);
    fillFloorCarpet(x0, z0, x1, z1, BlockId.WHITE_CERAMIC);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
        const wm = rectWallMeta(x, z, x0, x1, z0, z1);
        for (let y = 6; y <= 5 + totalH; y++) {
          setBrickPainted(x, y, z, y >= 6 + height ? signColor : color, wm);
        }
      }
    }
    fill(x0, 6 + totalH, z0, x1, 6 + totalH, z1, BlockId.STONE, THIN_SLAB);
    const midZ = Math.floor((z0 + z1) / 2);
    const midX = Math.floor((x0 + x1) / 2);
    if (facing === 'E' || facing === 'W') {
      const fx = facing === 'E' ? x1 : x0;
      const ax = fx + (facing === 'E' ? 1 : -1);
      for (let z = z0 + 1; z <= z1 - 1; z++) {
        set(fx, 6, z, z === midZ || z === midZ + 1 ? BlockId.AIR : BlockId.GLASS);
        set(fx, 7, z, z === midZ || z === midZ + 1 ? BlockId.AIR : BlockId.GLASS);
        set(ax, 8, z, z % 2 === 0 ? awningA : awningB, THIN_SLAB);
        setPainted(fx, 9, z, signColor, packMeta(BlockShape.WALL_CENTER, 1));
      }
    } else {
      const fz = facing === 'N' ? z1 : z0;
      const az = fz + (facing === 'N' ? 1 : -1);
      for (let x = x0 + 1; x <= x1 - 1; x++) {
        set(x, 6, fz, x === midX || x === midX + 1 ? BlockId.AIR : BlockId.GLASS);
        set(x, 7, fz, x === midX || x === midX + 1 ? BlockId.AIR : BlockId.GLASS);
        set(x, 8, az, x % 2 === 0 ? awningA : awningB, THIN_SLAB);
        setPainted(x, 9, fz, signColor, packMeta(BlockShape.WALL_CENTER, 0));
      }
    }
    // Ceiling light inside (3D counters, shelves, products & signs come from CityInteriors3D!)
    set(midX, 5 + height, midZ, BlockId.LAMP_ON);
    void color;
    void rot;
  };

  // =========================================================================
  // 1. MALHA VIÁRIA COMPLETA DE VILA HORIZONTE (Nova Serra)
  // =========================================================================
  // Smooth drivable asphalt roads at y=6 (top = 6.082) on solid stone base y=5,
  // with sleek low 0.24m asphalted concrete sidewalks (top = 6.24 -> only 15.8cm curb, no jump needed!).
  // Pass 1: ALL asphalt first so NO sidewalk ever cuts across an intersection!
  const rawSidewalkSet = new Set<string>();
  const setAsphaltRect = (x0: number, x1: number, z0: number, z1: number) => {
    fillFloorCarpet(x0, z0, x1, z1, BlockId.ASPHALT);
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
        roadAsphaltKeys.add(keyOf(x, 6, z));
      }
    }
  };
  const setSidewalkRect = (x0: number, x1: number, z0: number, z1: number) => {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
        if (isAsphaltCell(x, z)) continue;
        set(x, 5, z, BlockId.STONE);
        set(x, 6, z, BlockId.ASPHALT, THIN_SLAB);
        rawSidewalkSet.add(`${x},${z}`);
      }
    }
  };

  // --- Pass 1: Todas as pistas (asfalto liso, cruzamentos 100% abertos) ---
  setAsphaltRect(35, 46, -114, 114);    // Av. Horizonte Central
  setAsphaltRect(80, 86, -114, 114);    // Rua das Gaivotas
  setAsphaltRect(-9, -4, -114, 114);    // Rua das Acácias
  setAsphaltRect(-57, -52, -114, 2);    // Rua do Ipê Amarelo (sul)
  setAsphaltRect(-67, -62, 1, 114);     // Rua do Ipê Amarelo (norte)
  setAsphaltRect(-67, -52, -2, 4);      // Curva Rua do Ipê Amarelo
  setAsphaltRect(-96, -90, -114, 114);  // Rua do Bosque
  setAsphaltRect(-116, 116, -51, -44);  // Av. do Sol Poente
  setAsphaltRect(-116, 116, 44, 50);    // Rua das Bromélias
  setAsphaltRect(-116, 116, -96, -90);  // Rua da Harmonia
  setAsphaltRect(-116, 116, 89, 95);    // Rua das Laranjeiras
  setAsphaltRect(-3, 34, 16, 20);       // Travessa da Brisa

  // --- Pass 2: Calçadas finas de tijolo (0.24m), nunca sobrescrevendo asfalto ---
  const addSidewalkZ = (x0: number, x1: number, z0: number, z1: number) => {
    setSidewalkRect(x0 - 2, x0 - 1, z0, z1);
    setSidewalkRect(x1 + 1, x1 + 2, z0, z1);
  };
  const addSidewalkX = (x0: number, x1: number, z0: number, z1: number) => {
    setSidewalkRect(x0, x1, z0 - 2, z0 - 1);
    setSidewalkRect(x0, x1, z1 + 1, z1 + 2);
  };

  addSidewalkZ(35, 46, -114, 114);
  addSidewalkZ(80, 86, -114, 114);
  addSidewalkZ(-9, -4, -114, 114);
  setSidewalkRect(-11, -10, 3, 18);     // calçada fina de tijolo em frente à casa do usuário
  addSidewalkZ(-57, -52, -114, 2);
  addSidewalkZ(-67, -62, 1, 114);
  setSidewalkRect(-67, -58, -4, -3);
  setSidewalkRect(-61, -52, 5, 6);
  addSidewalkZ(-96, -90, -114, 114);

  addSidewalkX(-116, 116, -51, -44);
  addSidewalkX(-116, 116, 44, 50);
  addSidewalkX(-116, 116, -96, -90);
  addSidewalkX(-116, 116, 89, 95);
  addSidewalkX(-3, 34, 16, 20);

  // =========================================================================
  // 2. ÍCONES DA RUA DAS ACÁCIAS (Casas + Casa Principal Intacta!)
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

  // Sobrado da Varanda de Cobogó (Foto 1 — z: -17..-7) — rebocado rosa/menta c/ tijolo de destaque
  fill(-25, 5, -17, -12, 5, -7, BlockId.COBBLESTONE);
  clearBox(-24, 6, -16, -14, 8, -8);
  for (let x = -25; x <= -13; x++) {
    for (let z = -17; z <= -7; z++) {
      if (x !== -25 && x !== -13 && z !== -17 && z !== -7) continue;
      const wm = rectWallMeta(x, z, -25, -13, -17, -7);
      for (let y = 6; y <= 8; y++) {
        if (z === -17 && y >= 7) set(x, y, z, BlockId.BRICKS, wm);
        else setBrickPainted(x, y, z, '#fbcfe8', wm);
      }
    }
  }
  placeDoor(-13, 6, -10, BlockId.DOOR_MODERN, 1);
  set(-13, 7, -13, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 1));
  set(-13, 7, -15, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 1));
  for (let z = -17; z <= -7; z++) setBrickPainted(-12, 6, z, '#cbd5e1', packMeta(BlockShape.WALL_CENTER, 1));
  clear(-12, 6, -10);
  // External concrete stairs on South side
  for (let i = 0; i < 4; i++) {
    set(-12, 6 + i, -16 + i, BlockId.STONE, packMeta(BlockShape.STAIRS, 2));
    set(-13, 6 + i, -16 + i, BlockId.STONE);
  }
  fill(-25, 9, -17, -12, 9, -7, BlockId.STONE, THIN_SLAB);
  clearBox(-24, 10, -16, -13, 12, -8);
  for (let y = 10; y <= 12; y++) {
    for (let z = -17; z <= -7; z++) set(-25, y, z, BlockId.BRICKS, packMeta(BlockShape.WALL_CENTER, 1));
    for (let x = -25; x <= -12; x++) {
      set(x, y, -17, BlockId.BRICKS, packMeta(BlockShape.WALL_CENTER, 0));
      setBrickPainted(x, y, -7, '#bbf7d0', packMeta(BlockShape.WALL_CENTER, 0));
    }
  }
  for (let z = -16; z <= -8; z++) {
    set(-12, 10, z, BlockId.VENEZIANA_WINDOW_3, packMeta(BlockShape.FULL, 1));
    set(-12, 11, z, BlockId.IRON_BARS);
  }
  for (const pz of [-17, -12, -7]) {
    setBrickPainted(-12, 10, pz, '#f8fafc', packMeta(BlockShape.PILLAR));
    setBrickPainted(-12, 11, pz, '#f8fafc', packMeta(BlockShape.PILLAR));
    setBrickPainted(-12, 12, pz, '#f8fafc', packMeta(BlockShape.PILLAR));
  }
  placeRoofPitchedZ(-25, -12, -17, -7, 13, '#f8fafc', false);

  // Rest of West side South of main house down to Av. do Sol Poente
  fillHouseRowZ(-24, -12, -41, -18, 'E');

  // #4 — Muro rebocado creme/terracota c/ pórtico + parabólica + jardim (Foto 2 — z: 19..26)
  buildUniqueHouse(-24, -12, 19, 26, 'E', {
    wallColor: '#fde68a',
    trimColor: '#b45309',
    fenceColor: '#f8fafc',
    floors: 1,
    fenceStyle: 3,
    roofStyle: 0,
    hasSatDish: true,
    hasBricks: false,
    hasGarden: true,
  });
  // Muro fino rebocado (Foto 2 — z: 27..31, deixando a calçada completamente livre!)
  for (let z = 27; z <= 31; z++) {
    setBrickPainted(-12, 6, z, '#94a3b8', packMeta(BlockShape.WALL_CENTER, 1));
    setBrickPainted(-12, 7, z, '#cbd5e1', packMeta(BlockShape.WALL_CENTER, 1));
    setBrickPainted(-12, 8, z, '#475569', THIN_SLAB);
  }

  // Prédio/Sobrado alto de tijolo aparente 3 ANDARES (paredes finas de tijolo!)
  fill(-25, 5, 32, -13, 5, 41, BlockId.COBBLESTONE);
  clearBox(-24, 6, 33, -15, 16, 40);
  for (let x = -25; x <= -15; x++) {
    for (let z = 32; z <= 41; z++) {
      if (x !== -25 && x !== -15 && z !== 32 && z !== 41) continue;
      const wm = rectWallMeta(x, z, -25, -15, 32, 41);
      for (let y = 6; y <= 16; y++) set(x, y, z, BlockId.BRICKS, wm);
    }
  }
  for (const wy of [10, 14]) {
    clear(-15, wy, 35); clear(-15, wy + 1, 35);
    clear(-15, wy, 38); clear(-15, wy + 1, 38);
    clear(-18, wy, 32); clear(-18, wy + 1, 32);
    clear(-21, wy, 32); clear(-21, wy + 1, 32);
  }
  fill(-25, 17, 32, -15, 17, 41, BlockId.STONE, THIN_SLAB);
  clearBox(-14, 6, 33, -13, 7, 40);
  for (let z = 32; z <= 41; z++) {
    set(-12, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_CENTER, 1));
    set(-12, 7, z, BlockId.BRICKS, packMeta(BlockShape.WALL_CENTER, 1));
  }
  fill(-14, 8, 32, -12, 8, 41, BlockId.STONE, THIN_SLAB);
  placeDoor(-12, 6, 35, BlockId.DOOR_VENEZIANA, 1);
  placeDoor(-12, 6, 39, BlockId.DOOR_MODERN, 1);

  // =========================================================================
  // 3. GRANDES PONTOS DE VILA HORIZONTE (Escola, Praça, Pizzaria, Bar, Mercado, Capela, Creche, Campo, Oficina!)
  // =========================================================================

  // --- ESCOLA MUNICIPAL EMEF VALE VERDE (azul royal e branco gelo rebocados!) ---
  fill(-87, 5, -41, -60, 5, -6, BlockId.STONE);
  for (let x = -87; x <= -60; x++) {
    setBrickPainted(x, 6, -41, '#1d4ed8', packMeta(BlockShape.WALL_CENTER, 0));
    setBrickPainted(x, 7, -41, '#f8fafc', packMeta(BlockShape.WALL_CENTER, 0));
    setBrickPainted(x, 6, -6, '#1d4ed8', packMeta(BlockShape.WALL_CENTER, 0));
    setBrickPainted(x, 7, -6, '#f8fafc', packMeta(BlockShape.WALL_CENTER, 0));
  }
  for (let z = -41; z <= -6; z++) {
    setBrickPainted(-87, 6, z, '#1d4ed8', packMeta(BlockShape.WALL_CENTER, 1));
    setBrickPainted(-87, 7, z, '#f8fafc', packMeta(BlockShape.WALL_CENTER, 1));
    if (z < -25 || z > -21) {
      setBrickPainted(-60, 6, z, '#1d4ed8', packMeta(BlockShape.WALL_CENTER, 1));
      setBrickPainted(-60, 7, z, '#f8fafc', packMeta(BlockShape.WALL_CENTER, 1));
    } else {
      set(-60, 7, z, BlockId.IRON_BARS);
    }
  }
  // Two classroom blocks (thin plastered brick walls!)
  for (const bz of [-39, -18]) {
    clearBox(-84, 6, bz + 1, -65, 9, bz + 8);
    for (let x = -85; x <= -64; x++) {
      for (let z = bz; z <= bz + 9; z++) {
        if (x !== -85 && x !== -64 && z !== bz && z !== bz + 9) continue;
        const wm = rectWallMeta(x, z, -85, -64, bz, bz + 9);
        for (let y = 6; y <= 10; y++) setBrickPainted(x, y, z, y === 6 ? '#1d4ed8' : y === 10 ? '#facc15' : '#f8fafc', wm);
      }
    }
    for (let x = -84; x <= -65; x++) {
      if (x % 4 === 0) {
        set(x, 7, bz + 9, BlockId.GLASS); set(x, 8, bz + 9, BlockId.GLASS);
      }
    }
    placeDoor(-78, 6, bz + 9, BlockId.DOOR_WOOD, 2);
    placeDoor(-70, 6, bz + 9, BlockId.DOOR_WOOD, 2);
    set(-75, 9, bz + 4, BlockId.LAMP_ON);
    set(-69, 9, bz + 4, BlockId.LAMP_ON);
    placeRoofPitchedX(-85, -64, bz, bz + 9, 11, '#bfdbfe', false);
  }
  // School courtyard sports court (Quadra Poliesportiva — flush asphalt at y=6 on solid y=5)
  fillFloorCarpet(-84, -28, -66, -20, BlockId.ASPHALT);
  for (let x = -83; x <= -67; x++) { set(x, 5, -28, BlockId.CONCRETE_WHITE); set(x, 5, -20, BlockId.CONCRETE_WHITE); clear(x, 6, -28); clear(x, 6, -20); }
  for (let z = -28; z <= -20; z++) { set(-83, 5, z, BlockId.CONCRETE_WHITE); set(-75, 5, z, BlockId.CONCRETE_WHITE); set(-67, 5, z, BlockId.CONCRETE_WHITE); clear(-83, 6, z); clear(-75, 6, z); clear(-67, 6, z); }
  // Goals
  for (const gx of [-83, -67]) {
    set(gx, 6, -25, BlockId.IRON_BARS); set(gx, 6, -23, BlockId.IRON_BARS);
    set(gx, 7, -25, BlockId.IRON_BARS); set(gx, 7, -24, BlockId.IRON_BARS); set(gx, 7, -23, BlockId.IRON_BARS);
  }
  // Flagpole
  for (let y = 6; y <= 11; y++) set(-62, y, -29, BlockId.IRON_BARS);
  set(-61, 11, -29, BlockId.GRASS); set(-61, 10, -29, BlockId.GOLD);

  // --- PRAÇA DO HORIZONTE + FEIRINHA & BARRACAS (x: -1..32, z: -41..-16) ---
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

  // --- SUPERMERCADO & PADARIA HORIZONTE (paredes finas de tijolo + estacionamento nivelado!) ---
  fillFloorCarpet(49, -18, 77, 18, BlockId.ASPHALT);
  fillFloorCarpet(56, -16, 76, 16, BlockId.WHITE_CERAMIC);
  clearBox(57, 7, -15, 75, 11, 15);
  for (let x = 56; x <= 76; x++) {
    for (let z = -16; z <= 16; z++) {
      if (x !== 56 && x !== 76 && z !== -16 && z !== 16) continue;
      const wm = rectWallMeta(x, z, 56, 76, -16, 16);
      for (let y = 6; y <= 11; y++) {
        set(x, y, z, BlockId.BRICKS, wm);
      }
    }
  }
  fill(56, 12, -16, 76, 12, 16, BlockId.STONE, THIN_SLAB);
  // Wide glass storefront & double entrance
  for (let z = -12; z <= 12; z++) {
    if (Math.abs(z) <= 2) { clear(56, 6, z); clear(56, 7, z); clear(56, 8, z); }
    else { set(56, 6, z, BlockId.GLASS); set(56, 7, z, BlockId.GLASS); }
  }
  // Supermarket ceiling lights (aisles, coolers, bakery, checkouts & carts come from CityInteriors3D!)
  for (const lz of [-10, 0, 10]) { set(60, 11, lz, BlockId.LAMP_ON); set(68, 11, lz, BlockId.LAMP_ON); }
  // Leave supermarket parking lot clean for real drivable cars!

  // --- PIZZARIA & LANCHONETE DA AVENIDA (x: 49..77, z: 22..41) ---
  fill(49, 5, 22, 77, 5, 41, BlockId.STONE);
  buildShop(55, 76, 23, 40, 'W', '#b91c1c', BlockId.WOOL_RED, BlockId.CONCRETE_WHITE, '#111827', 5, false);
  // Domed oven, pizzas, counter, boxes, menu, tables & patio umbrellas come from CityInteriors3D!
  for (const tz of [26, 36]) {
    set(52, 10, tz, BlockId.LAMP_ON);
  }

  // --- BAR & ESPETINHO DO MIRANTE (x: 49..77, z: -41..-22) ---
  fill(49, 5, -41, 77, 5, -22, BlockId.COBBLESTONE);
  buildShop(56, 76, -40, -23, 'W', '#1e293b', BlockId.GOLD, BlockId.ASPHALT, '#facc15', 4, true);
  // Warm patio string lights (bar counter, taps, bottles, pool table, grill & tables come from CityInteriors3D!)
  for (let z = -39; z <= -25; z += 4) {
    set(51, 9, z, BlockId.LAMP_ON);
  }

  // --- CORREDOR DE LOJAS & BARRACAS NA AV. HORIZONTE CENTRAL (Oeste: x: 19..32) ---
  buildShop(20, 32, -13, -4, 'E', '#f8fafc', BlockId.WOOL_RED, BlockId.CONCRETE_WHITE, '#dc2626', 4, false); // Farmácia
  buildShop(20, 32, -3, 5, 'E', '#fbcfe8', BlockId.CONCRETE_WHITE, BlockId.WOOL_RED, '#db2777', 4, false); // Salão de Beleza
  buildShop(20, 32, 6, 14, 'E', '#1e293b', BlockId.DIAMOND, BlockId.CONCRETE_WHITE, '#f59e0b', 4, false); // Barbearia / Celular
  buildShop(20, 32, 23, 32, 'E', '#7e22ce', BlockId.CONCRETE_WHITE, BlockId.GOLD, '#6b21a8', 4, false); // Açaiteria
  buildShop(20, 32, 33, 41, 'E', '#fb923c', BlockId.GOLD, BlockId.ASPHALT, '#ea580c', 4, false); // Material de Construção
  // Building sand & brick pile outside construction shop
  set(32, 6, 40, BlockId.BRICKS, THIN_SLAB);
  // Street food carts/stalls along avenue edge
  placeMarketStall(31, -40, 2, 3, BlockId.GOLD, BlockId.CONCRETE_WHITE, BlockId.LEAVES); // água de coco / tapioca

  // --- CAPELA DO HORIZONTE (colonial neoclássica c/ torres gêmeas e jardins!) ---
  fill(-44, 5, 54, -14, 5, 84, BlockId.GRASS);
  // Tiled atrium walkway & central plaza
  fill(-34, 5, 54, -24, 5, 81, BlockId.COBBLESTONE);
  fill(-41, 5, 58, -17, 5, 80, BlockId.STONE);
  clearBox(-39, 6, 60, -19, 12, 78);
  // Ivory cream plastered nave with golden ochre pilasters & royal blue cornice trim
  for (let x = -40; x <= -18; x++) {
    for (let z = 59; z <= 79; z++) {
      if (x !== -40 && x !== -18 && z !== 59 && z !== 79) continue;
      const wm = rectWallMeta(x, z, -40, -18, 59, 79);
      const isCorner = (x === -40 || x === -18) && (z === 59 || z === 79);
      const isPilaster = isCorner || ((x === -40 || x === -18) && (z === 64 || z === 69 || z === 74)) || (z === 59 && (x === -34 || x === -24));
      for (let y = 6; y <= 13; y++) {
        const col = y === 13 ? '#1e40af' : y === 12 || y === 6 || isPilaster ? '#f59e0b' : '#fffbeb';
        setBrickPainted(x, y, z, col, wm);
      }
    }
  }
  // Arched nave windows on East & West walls
  for (const wz of [62, 66, 71, 76]) {
    for (const wx of [-40, -18]) {
      set(wx, 8, wz, BlockId.GLASS);
      set(wx, 9, wz, BlockId.GLASS);
      set(wx, 10, wz, BlockId.GLASS);
    }
  }
  // Grand triple wooden entrance doors + covered front portico steps
  placeDoor(-31, 6, 59, BlockId.DOOR_WOOD, 0);
  placeDoor(-29, 6, 59, BlockId.DOOR_WOOD, 0);
  placeDoor(-27, 6, 59, BlockId.DOOR_WOOD, 0);
  for (const cx of [-32, -26]) {
    for (let y = 6; y <= 10; y++) setBrickPainted(cx, y, 57, '#fef3c7', packMeta(BlockShape.PILLAR));
  }
  fill(-32, 11, 57, -26, 11, 58, BlockId.CONCRETE_WHITE, THIN_SLAB);
  for (let x = -32; x <= -26; x++) paintAllFaces(x, 11, 57, '#f59e0b');
  // Central decorative pediment triangle above entrance
  for (let x = -34; x <= -24; x++) {
    setBrickPainted(x, 14, 59, '#fffbeb', packMeta(BlockShape.WALL_CENTER, 0));
    if (Math.abs(x - -29) <= 3) setBrickPainted(x, 15, 59, '#f59e0b', packMeta(BlockShape.WALL_CENTER, 0));
    if (Math.abs(x - -29) <= 1) setBrickPainted(x, 16, 59, '#1e40af', packMeta(BlockShape.WALL_CENTER, 0));
  }
  // Twin ornate colonial bell towers (torres sineiras!) framing the facade
  for (const [tx0, tx1] of [[-40, -35], [-23, -18]] as Array<[number, number]>) {
    const tmid = Math.floor((tx0 + tx1) / 2);
    for (let x = tx0; x <= tx1; x++) {
      for (let z = 58; z <= 63; z++) {
        if (x !== tx0 && x !== tx1 && z !== 58 && z !== 63) continue;
        const wm = rectWallMeta(x, z, tx0, tx1, 58, 63);
        const isEdge = (x === tx0 || x === tx1) && (z === 58 || z === 63);
        for (let y = 14; y <= 20; y++) {
          const col = y === 17 || y === 20 ? '#1e40af' : isEdge ? '#f59e0b' : '#fffbeb';
          setBrickPainted(x, y, z, col, wm);
        }
      }
    }
    // Open belfry arches on all 4 sides
    clear(tmid, 18, 58); clear(tmid, 19, 58);
    clear(tmid, 18, 63); clear(tmid, 19, 63);
    clear(tx0, 18, 60); clear(tx0, 19, 60);
    clear(tx1, 18, 60); clear(tx1, 19, 60);
    fill(tx0, 21, 58, tx1, 21, 63, BlockId.CONCRETE_WHITE, THIN_SLAB);
    for (let x = tx0; x <= tx1; x++) {
      for (let z = 58; z <= 63; z++) paintAllFaces(x, 21, z, '#1e40af');
    }
    // Golden cross atop each tower
    for (let y = 22; y <= 24; y++) set(tmid, y, 60, BlockId.GOLD);
    set(tmid - 1, 23, 60, BlockId.GOLD);
    set(tmid + 1, 23, 60, BlockId.GOLD);
  }
  // Low ornamental churchyard garden wall + side hedges & shade trees
  for (let x = -44; x <= -14; x++) {
    if (Math.abs(x - -29) > 3) {
      setBrickPainted(x, 6, 54, '#fffbeb', packMeta(BlockShape.WALL_CENTER, 0));
      set(x, 7, 54, BlockId.IRON_BARS);
    }
  }
  for (let z = 54; z <= 84; z++) {
    setBrickPainted(-44, 6, z, '#fffbeb', packMeta(BlockShape.WALL_CENTER, 1));
    setBrickPainted(-14, 6, z, '#fffbeb', packMeta(BlockShape.WALL_CENTER, 1));
    if (z % 4 === 0) {
      set(-42, 6, z, BlockId.LEAVES);
      set(-16, 6, z, BlockId.LEAVES);
    }
  }
  set(-38, 6, 56, BlockId.LEAVES); set(-37, 6, 56, BlockId.LEAVES);
  set(-20, 6, 56, BlockId.LEAVES); set(-21, 6, 56, BlockId.LEAVES);
  set(-29, 12, 68, BlockId.LAMP_ON);
  set(-29, 12, 74, BlockId.LAMP_ON);
  placeRoofPitchedZ(-40, -18, 63, 79, 14, '#fef3c7', false);

  // --- CRECHE PEQUENO SOL (rebocada arco-íris alegre c/ paredes finas!) ---
  fill(-44, 5, -86, -14, 5, -55, BlockId.GRASS);
  clearBox(-40, 6, -82, -18, 8, -69);
  const rainbow = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'];
  for (let x = -41; x <= -17; x++) {
    for (let z = -83; z <= -68; z++) {
      if (x !== -41 && x !== -17 && z !== -83 && z !== -68) continue;
      const wm = rectWallMeta(x, z, -41, -17, -83, -68);
      for (let y = 6; y <= 9; y++) {
        const col = y === 6 && z === -68 ? rainbow[Math.abs(x) % 4] : y === 9 ? '#38bdf8' : '#fef08a';
        setBrickPainted(x, y, z, col, wm);
      }
    }
  }
  placeDoor(-29, 6, -68, BlockId.DOOR_WHITE, 2);
  placeRoofPitchedX(-41, -17, -83, -68, 10, '#fde047', false);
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

  // --- OFICINA MECÂNICA & LAVA-JATO (paredes finas de tijolo + pátio nivelado!) ---
  fillFloorCarpet(-1, 54, 32, 84, BlockId.ASPHALT);
  fill(4, 5, 62, 28, 5, 82, BlockId.STONE);
  clearBox(4, 6, 62, 28, 6, 82);
  clearBox(5, 7, 63, 27, 11, 81);
  for (let x = 4; x <= 28; x++) {
    for (let z = 62; z <= 82; z++) {
      if (x !== 4 && x !== 28 && z !== 62 && z !== 82) continue;
      const wm = rectWallMeta(x, z, 4, 28, 62, 82);
      for (let y = 6; y <= 11; y++) {
        if (z === 62 && x >= 8 && x <= 24 && y <= 9) continue; // open wide garage bays
        set(x, y, z, BlockId.BRICKS, wm);
      }
    }
  }
  fill(4, 12, 62, 28, 12, 82, BlockId.STONE, THIN_SLAB);
  set(12, 10, 72, BlockId.LAMP_ON);
  set(20, 10, 72, BlockId.LAMP_ON);
  placeCar(10, 68, true, '#991b1b');
  placeCar(18, 68, true, '#334155');
  // Tire stack
  set(26, 6, 63, BlockId.BRICKS, THIN_SLAB); set(25, 6, 63, BlockId.BRICKS, THIN_SLAB);

  // =========================================================================
  // 3.5. CONDOMÍNIOS FECHADOS (Guarita, Muro c/ Grade, Piscina, Chafariz, Jardins & Sobrados!)
  // =========================================================================
  const buildGatedCondo = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    wallCol: string,
    accentCol: string,
    houseSchemes: Array<{ wall: string; trim: string; roof: number }>
  ) => {
    fill(x0, 5, z0, x1, 5, z1, BlockId.GRASS);
    // Internal stone driveway from West entrance gatehouse into central courtyard
    const gateZMid = Math.floor((z0 + z1) / 2);
    fill(x0, 5, gateZMid - 2, x1 - 3, 5, gateZMid + 2, BlockId.COBBLESTONE);
    // Outer closed perimeter wall (thin plastered brick + iron security bars on top!)
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
        if (x === x0 && Math.abs(z - gateZMid) <= 2) continue; // open entrance bay
        const wm = rectWallMeta(x, z, x0, x1, z0, z1);
        setBrickPainted(x, 6, z, accentCol, wm);
        setBrickPainted(x, 7, z, wallCol, wm);
        set(x, 8, z, BlockId.IRON_BARS);
      }
    }
    // Grand Entrance Gatehouse (Guarita) facing West street
    for (let z = gateZMid - 4; z <= gateZMid - 3; z++) {
      for (let x = x0; x <= x0 + 2; x++) {
        setBrickPainted(x, 6, z, wallCol, rectWallMeta(x, z, x0, x0 + 2, gateZMid - 4, gateZMid - 3));
        set(x, 7, z, BlockId.GLASS);
      }
    }
    fill(x0, 8, gateZMid - 4, x0 + 2, 8, gateZMid + 3, BlockId.CONCRETE_WHITE, THIN_SLAB);
    for (let x = x0; x <= x0 + 2; x++) {
      for (let z = gateZMid - 4; z <= gateZMid + 3; z++) paintAllFaces(x, 8, z, accentCol);
    }
    setBrickPainted(x0, 6, gateZMid + 3, accentCol, packMeta(BlockShape.PILLAR));
    setBrickPainted(x0, 7, gateZMid + 3, accentCol, packMeta(BlockShape.PILLAR));
    set(x0 + 1, 7, gateZMid - 3, BlockId.LAMP_ON);
    set(x0 + 1, 7, gateZMid + 3, BlockId.LAMP_ON);

    // 4 Coordinated modern 2-story residences around the central leisure garden!
    const topZ0 = z0 + 2;
    const topZ1 = gateZMid - 4;
    const botZ0 = gateZMid + 4;
    const botZ1 = z1 - 2;
    const leftX0 = x0 + 4;
    const leftX1 = x0 + 13;
    const rightX0 = x0 + 15;
    const rightX1 = x1 - 2;

    buildUniqueHouse(leftX0, leftX1, topZ0, topZ1, 'N', {
      wallColor: houseSchemes[0].wall, trimColor: houseSchemes[0].trim, fenceColor: wallCol,
      floors: 2, fenceStyle: 5, roofStyle: houseSchemes[0].roof, hasBricks: false, hasGarden: true,
    });
    buildUniqueHouse(rightX0, rightX1, topZ0, topZ1, 'N', {
      wallColor: houseSchemes[1].wall, trimColor: houseSchemes[1].trim, fenceColor: wallCol,
      floors: 2, fenceStyle: 5, roofStyle: houseSchemes[1].roof, hasBricks: false, hasGarden: true,
    });
    buildUniqueHouse(leftX0, leftX1, botZ0, botZ1, 'S', {
      wallColor: houseSchemes[2].wall, trimColor: houseSchemes[2].trim, fenceColor: wallCol,
      floors: 2, fenceStyle: 5, roofStyle: houseSchemes[2].roof, hasBricks: false, hasGarden: true,
    });
    buildUniqueHouse(rightX0, rightX1, botZ0, botZ1, 'S', {
      wallColor: houseSchemes[3].wall, trimColor: houseSchemes[3].trim, fenceColor: wallCol,
      floors: 2, fenceStyle: 5, roofStyle: houseSchemes[3].roof, hasBricks: false, hasGarden: true,
    });

    // Landscaped corner trees inside the condominium
    placeTree(x0 + 2, z0 + 2, 5, true);
    placeTree(x0 + 2, z1 - 2, 5, true);
    placeTree(x1 - 2, gateZMid, 4, true);
  };

  // Condomínio 1: Residencial Parque Azul (x: 49..77, z: 54..86 — Av. Horizonte Central!)
  buildGatedCondo(49, 77, 54, 86, '#f8fafc', '#0f766e', [
    { wall: '#f8fafc', trim: '#0f766e', roof: 3 },
    { wall: '#ccfbf1', trim: '#134e4a', roof: 2 },
    { wall: '#fef3c7', trim: '#0f766e', roof: 5 },
    { wall: '#e0f2fe', trim: '#0369a1', roof: 3 },
  ]);

  // Condomínio 2: Condomínio Alta Vista (x: 89..116, z: 54..86 — Rua das Gaivotas!)
  buildGatedCondo(89, 116, 54, 86, '#fef3c7', '#b45309', [
    { wall: '#fed7aa', trim: '#9a3412', roof: 0 },
    { wall: '#fef9c3', trim: '#b45309', roof: 3 },
    { wall: '#fecaca', trim: '#991b1b', roof: 1 },
    { wall: '#d9f99d', trim: '#3f6212', roof: 5 },
  ]);

  // =========================================================================
  // 4. TODAS AS DEMAIS QUADRAS RESIDENCIAIS (Casas 100% únicas, coloridas e c/ jardins!)
  // =========================================================================
  // --- DELEGACIA DE POLÍCIA AMPLIADA • 7º BPM — NOVA SERRA (x: -1..18, z: -13..13, frente p/ Rua das Acácias!) ---
  fill(-1, 5, -13, 18, 5, 13, BlockId.STONE);
  for (let x = -1; x <= 18; x++) {
    for (let z = -13; z <= 13; z++) {
      // Skip the building footprint so asphalt carpet never buries the interior floor!
      if (x >= 6 && x <= 18 && z >= -13 && z <= 12) continue;
      set(x, 6, z, BlockId.ASPHALT);
    }
  }
  // Solid STONE foundation at y=5 + flush WHITE_CERAMIC carpet at y=6 across entire large interior!
  fill(6, 5, -13, 18, 5, 12, BlockId.STONE);
  clearBox(6, 6, -13, 18, 10, 12);
  fill(6, 6, -13, 18, 6, 12, BlockId.WHITE_CERAMIC);
  // Crisp white ceramic entrance threshold step at the front doorway (x:6, z:-4..-1)
  fill(6, 5, -4, 6, 5, -1, BlockId.STONE);
  fill(6, 6, -4, 6, 6, -1, BlockId.WHITE_CERAMIC);
  // Crisp white plastered walls w/ dark-charcoal base & bold red PM stripe (matches white pickup livery!)
  for (let x = 6; x <= 18; x++) {
    for (let z = -13; z <= 12; z++) {
      if (x !== 6 && x !== 18 && z !== -13 && z !== 12) continue;
      const wm = rectWallMeta(x, z, 6, 18, -13, 12);
      // Wide open front entrance doorway facing West onto Rua das Acácias
      if (x === 6 && z >= -4 && z <= -1) continue;
      // Front glass reception windows
      if (x === 6 && ((z >= -11 && z <= -6) || (z >= 1 && z <= 10))) {
        setBrickPainted(x, 6, z, '#111827', wm);
        set(x, 7, z, BlockId.GLASS);
        set(x, 8, z, BlockId.GLASS);
        setBrickPainted(x, 9, z, '#b91c1c', wm);
        setBrickPainted(x, 10, z, '#f8fafc', wm);
        continue;
      }
      // Side South windows facing Travessa da Brisa
      if (z === 12 && (x === 8 || x === 9 || x === 11)) {
        setBrickPainted(x, 6, z, '#111827', wm);
        set(x, 7, z, BlockId.GLASS);
        set(x, 8, z, BlockId.GLASS);
        setBrickPainted(x, 9, z, '#b91c1c', wm);
        setBrickPainted(x, 10, z, '#f8fafc', wm);
        continue;
      }
      for (let y = 6; y <= 10; y++) {
        const col = y === 6 ? '#111827' : y === 9 ? '#b91c1c' : '#f8fafc';
        setBrickPainted(x, y, z, col, wm);
      }
    }
  }
  // Thin flat roof slab + bold charcoal/red parapet roof trim
  fill(5, 11, -13, 18, 11, 13, BlockId.STONE, THIN_SLAB);
  for (let x = 5; x <= 18; x++) {
    paintAllFaces(x, 11, -13, '#111827');
    paintAllFaces(x, 11, 13, '#111827');
  }
  for (let z = -13; z <= 13; z++) {
    paintAllFaces(5, 11, z, '#b91c1c');
    paintAllFaces(18, 11, z, '#111827');
  }
  // THREE completely SEALED floor-to-ceiling iron-bar holding cells (Xadrez 1, 2, 3) along East wing!
  // Front bar wall at x = 13 (z = -12..11) + full bar dividers at z = -6 and z = 3 (x = 13..17)
  for (let z = -12; z <= 11; z++) {
    for (let y = 6; y <= 10; y++) {
      set(13, y, z, BlockId.IRON_BARS);
    }
  }
  for (let x = 14; x <= 17; x++) {
    for (let y = 6; y <= 10; y++) {
      set(x, y, -6, BlockId.IRON_BARS);
      set(x, y, 3, BlockId.IRON_BARS);
    }
  }
  // Low security perimeter wall on North edge of patio (parking open toward Rua das Acácias & south!)
  for (let x = -1; x <= 5; x++) {
    setBrickPainted(x, 6, -13, '#111827', packMeta(BlockShape.WALL_CENTER, 0));
    set(x, 7, -13, BlockId.IRON_BARS);
  }
  // Bright interior station lamps across lobby + all 3 holding cells + patio security lamps
  set(9, 10, -9, BlockId.LAMP_ON);
  set(9, 10, -2, BlockId.LAMP_ON);
  set(9, 10, 6, BlockId.LAMP_ON);
  set(15, 10, -9, BlockId.LAMP_ON);
  set(15, 10, -1, BlockId.LAMP_ON);
  set(15, 10, 7, BlockId.LAMP_ON);
  set(5, 9, -2, BlockId.LAMP_ON);
  set(5, 9, 5, BlockId.LAMP_ON);
  // --- HOSPITAL MUNICIPAL NOVA SERRA • PRONTO-SOCORRO 192 (x: -1..16, z: 23..41, frente p/ Rua das Acácias!) ---
  fill(-1, 5, 23, 16, 5, 41, BlockId.STONE);
  for (let x = -1; x <= 16; x++) {
    for (let z = 23; z <= 41; z++) {
      if (x >= 6 && x <= 16 && z >= 23 && z <= 41) continue;
      set(x, 6, z, BlockId.ASPHALT);
    }
  }
  fill(6, 5, 23, 16, 5, 41, BlockId.STONE);
  clearBox(6, 6, 23, 16, 10, 41);
  fill(6, 6, 23, 16, 6, 41, BlockId.WHITE_CERAMIC);
  // Crisp white ceramic entrance ramp at Pronto-Socorro doorway (x:6, z:30..33)
  fill(6, 5, 30, 6, 5, 33, BlockId.STONE);
  fill(6, 6, 30, 6, 6, 33, BlockId.WHITE_CERAMIC);
  for (let x = 6; x <= 16; x++) {
    for (let z = 23; z <= 41; z++) {
      if (x !== 6 && x !== 16 && z !== 23 && z !== 41) continue;
      const wm = rectWallMeta(x, z, 6, 16, 23, 41);
      // Wide open Pronto-Socorro entrance facing West onto Rua das Acácias
      if (x === 6 && z >= 30 && z <= 33) continue;
      // Front glass reception / emergency windows
      if (x === 6 && ((z >= 25 && z <= 28) || (z >= 35 && z <= 39))) {
        setBrickPainted(x, 6, z, '#0284c7', wm);
        set(x, 7, z, BlockId.GLASS);
        set(x, 8, z, BlockId.GLASS);
        setBrickPainted(x, 9, z, '#dc2626', wm);
        setBrickPainted(x, 10, z, '#f8fafc', wm);
        continue;
      }
      // Side North windows facing Delegacia
      if (z === 23 && (x === 8 || x === 9 || x === 12 || x === 13)) {
        setBrickPainted(x, 6, z, '#0284c7', wm);
        set(x, 7, z, BlockId.GLASS);
        set(x, 8, z, BlockId.GLASS);
        setBrickPainted(x, 9, z, '#dc2626', wm);
        setBrickPainted(x, 10, z, '#f8fafc', wm);
        continue;
      }
      for (let y = 6; y <= 10; y++) {
        const col = y === 6 ? '#0284c7' : y === 9 ? '#dc2626' : '#f8fafc';
        setBrickPainted(x, y, z, col, wm);
      }
    }
  }
  // Thin flat hospital roof slab + crisp white/red medical parapet
  fill(5, 11, 23, 16, 11, 41, BlockId.STONE, THIN_SLAB);
  for (let x = 5; x <= 16; x++) {
    paintAllFaces(x, 11, 23, '#0284c7');
    paintAllFaces(x, 11, 41, '#0284c7');
  }
  for (let z = 23; z <= 41; z++) {
    paintAllFaces(5, 11, z, '#dc2626');
    paintAllFaces(16, 11, z, '#0284c7');
  }
  // Bright interior hospital lamps + ambulance bay security light
  set(9, 10, 26, BlockId.LAMP_ON);
  set(9, 10, 32, BlockId.LAMP_ON);
  set(9, 10, 38, BlockId.LAMP_ON);
  set(14, 10, 27, BlockId.LAMP_ON);
  set(14, 10, 36, BlockId.LAMP_ON);
  set(5, 9, 31, BlockId.LAMP_ON);
  // South & North corners of Rua das Acácias (beyond Av. do Sol Poente & Rua das Bromélias)
  fillHouseRowZ(-24, -12, -87, -54, 'E');
  fillHouseRowZ(-1, 16, -87, -54, 'W');
  fillHouseRowZ(-1, 16, -114, -99, 'W');
  fillHouseRowZ(-24, -12, -114, -99, 'E');
  fillHouseRowZ(-24, -12, 98, 114, 'E');
  fillHouseRowZ(-1, 16, 98, 114, 'W');

  // West of main house / Rua do Ipê Amarelo (preservando a Capela em x:-44..-14, z:54..84!)
  fillHouseRowZ(-49, -28, -41, -1, 'E');
  fillHouseRowZ(-49, -28, 22, 41, 'E');
  fillHouseRowZ(-59, -46, 54, 86, 'W');
  fillHouseRowZ(-87, -70, 5, 41, 'E');
  fillHouseRowZ(-87, -70, 54, 86, 'E');
  fillHouseRowZ(-87, -70, -87, -54, 'E');
  fillHouseRowZ(-49, -45, -87, -54, 'W');
  fillHouseRowZ(-114, -99, -41, 41, 'E');
  fillHouseRowZ(-114, -99, 54, 86, 'E');
  fillHouseRowZ(-114, -99, -87, -54, 'E');

  // East of Av. Horizonte Central & Rua das Gaivotas (condomínios ocupam z:54..86!)
  fillHouseRowZ(49, 64, -87, -54, 'W');
  fillHouseRowZ(66, 77, -87, -54, 'E');
  fillHouseRowZ(89, 103, 5, 41, 'W');
  fillHouseRowZ(89, 103, -87, -54, 'W');
  fillHouseRowZ(105, 116, 5, 41, 'W');
  fillHouseRowZ(105, 116, -87, -54, 'W');

  // North & South border streets (Rua da Harmonia & Rua das Laranjeiras)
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

  // Extra corner shops & bodegas along Av. do Sol Poente (varied facades instead of one huge block)
  buildShop(20, 32, -86, -77, 'E', '#bae6fd', BlockId.DIAMOND, BlockId.CONCRETE_WHITE, '#0369a1', 4, true); // Padaria & Confeitaria
  buildShop(20, 32, -76, -66, 'E', '#fde68a', BlockId.GOLD, BlockId.WOOL_RED, '#b45309', 4, false); // Depósito de Bebidas
  buildShop(20, 32, -65, -54, 'E', '#fecaca', BlockId.WOOL_RED, BlockId.CONCRETE_WHITE, '#b91c1c', 4, true); // Loja de Roupas & Variedades
  buildShop(-113, -99, -86, -73, 'E', '#fef08a', BlockId.GOLD, BlockId.CONCRETE_WHITE, '#b45309', 4, false); // Bodega / Mercadinho da Esquina
  fillHouseRowZ(-113, -99, -71, -54, 'E');

  // =========================================================================
  // 5. CARROS, MOTOS, POSTES DE CONCRETO, TRANSFORMADORES & FIAÇÃO AÉREA REAL!
  // =========================================================================
  // Keep roads and sidewalks completely clear for driving and smooth walking!
  void placeCar;
  void placeMotorcycle;
  void CAR_PALETTES;
  void placeUtilityPole;
  void placeWire;

  // Neighborhood tropical trees framing streets, yards, and corners (strictly off roads & sidewalks!)
  const treeCoords: Array<[number, number, number, boolean]> = [
    [-26, -30, 5, true], [-26, 36, 6, true], [29, -40, 5, false],
    [-46, -41, 6, true], [-46, 41, 6, true], [32, -55, 6, true], [49, 55, 6, true],
    [-88, -55, 6, true], [-88, 41, 6, true], [89, 41, 5, true], [89, -41, 6, true],
    [16, -99, 5, true], [-30, 86, 6, true], [112, 86, 5, false], [-110, -86, 5, false],
    [-110, 41, 6, true], [110, -99, 5, true],
  ];
  for (const [tx, tz, th, lush] of treeCoords) {
    placeTree(tx, tz, th, lush);
  }

  // Finalize & architecturally finish every surviving asphalted sidewalk block!
  const sidewalkCells: SidewalkCell[] = [];
  rawSidewalkSet.forEach((k) => {
    const comma = k.indexOf(',');
    const sx = Number(k.slice(0, comma));
    const sz = Number(k.slice(comma + 1));
    const c = cells.get(keyOf(sx, 6, sz));
    if (!c || c.id !== BlockId.ASPHALT || c.meta !== THIN_SLAB) return;

    const asphN = isAsphaltCell(sx, sz + 1);
    const asphS = isAsphaltCell(sx, sz - 1);
    const asphE = isAsphaltCell(sx + 1, sz);
    const asphW = isAsphaltCell(sx - 1, sz);
    const touchesRoad = asphN || asphS || asphE || asphW;
    const isCorner =
      (asphN && asphE) ||
      (asphN && asphW) ||
      (asphS && asphE) ||
      (asphS && asphW) ||
      (touchesRoad && (
        isAsphaltCell(sx + 1, sz + 1) && !asphN && !asphE ||
        isAsphaltCell(sx - 1, sz + 1) && !asphN && !asphW ||
        isAsphaltCell(sx + 1, sz - 1) && !asphS && !asphE ||
        isAsphaltCell(sx - 1, sz - 1) && !asphS && !asphW
      ));

    // Also detect diagonal corner apron cells right behind an intersection curb
    const nearCorner =
      !touchesRoad &&
      (isAsphaltCell(sx + 1, sz + 1) ||
        isAsphaltCell(sx - 1, sz + 1) ||
        isAsphaltCell(sx + 1, sz - 1) ||
        isAsphaltCell(sx - 1, sz - 1));

    // Sleek architectural paved asphalt palette contrasting crisply against dark #252930 roads!
    const tileAlt = ((Math.floor(sx / 2) + Math.floor(sz / 2)) & 1) === 0;
    const topColor = isCorner || nearCorner
      ? '#646e7d'
      : touchesRoad
        ? '#3f4754' // darker graphite asphalt border along curb
        : tileAlt
          ? '#525b68' // crisp concrete-asphalt slab A
          : '#49525e'; // crisp concrete-asphalt slab B

    paintFace(sx, 6, sz, FaceDir.TOP, topColor);
    // Crisp bright concrete curbstone (meio-fio) on every face dropping down to the asphalt road!
    if (asphN) paintFace(sx, 6, sz, FaceDir.NORTH, isCorner ? '#fde047' : '#e2e8f0');
    if (asphS) paintFace(sx, 6, sz, FaceDir.SOUTH, isCorner ? '#fde047' : '#e2e8f0');
    if (asphE) paintFace(sx, 6, sz, FaceDir.EAST, isCorner ? '#fde047' : '#e2e8f0');
    if (asphW) paintFace(sx, 6, sz, FaceDir.WEST, isCorner ? '#fde047' : '#e2e8f0');

    // Keep solid stone edge under the curb clean concrete gray instead of raw dark stone
    if (asphN || asphS || asphE || asphW) {
      paintAllSides(sx, 5, sz, '#94a3b8');
    }

    sidewalkCells.push({ x: sx, z: sz, asphN, asphS, asphE, asphW, isCorner: isCorner || nearCorner, isInner: !touchesRoad });
  });

  return { cells, finishes, houseAnchors, sidewalkCells };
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

export function getTownHouseDecorAnchors(): HouseDecorAnchor[] {
  return getBlueprint().houseAnchors;
}

export function getTownSidewalkCells(): SidewalkCell[] {
  return getBlueprint().sidewalkCells;
}
