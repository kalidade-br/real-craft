import { BlockId, BlockIdType } from './blocks';

const ENTITIES_STORAGE_KEY = 'blococraft_entities_v1';

export interface ChestSlot {
  id: BlockIdType;
  count: number;
}

export interface FurnaceState {
  input: BlockIdType | null;
  inputCount: number;
  fuel: BlockIdType | null;
  fuelCount: number;
  output: BlockIdType | null;
  outputCount: number;
  burnTime: number;
  maxBurnTime: number;
  cookProgress: number; // 0..1
}

export interface SmeltRecipe {
  input: BlockIdType;
  output: BlockIdType;
  label: string;
}

export const SMELTING_RECIPES: SmeltRecipe[] = [
  { input: BlockId.SAND, output: BlockId.GLASS, label: 'Areia → Vidro' },
  { input: BlockId.COBBLESTONE, output: BlockId.STONE, label: 'Pedregulho → Pedra Lisa' },
  { input: BlockId.STONE, output: BlockId.BRICKS, label: 'Pedra Lisa → Tijolos' },
  { input: BlockId.LOG, output: BlockId.GLOWSTONE, label: 'Tronco → Pedra Luminosa' },
  { input: BlockId.GOLD, output: BlockId.DIAMOND, label: 'Ouro → Bloco de Diamante' },
];

export const FUEL_BURN_SECONDS: Partial<Record<BlockIdType, number>> = {
  [BlockId.LOG]: 12,
  [BlockId.PLANKS]: 8,
  [BlockId.CRAFTING_TABLE]: 8,
  [BlockId.CHEST]: 8,
  [BlockId.LEAVES]: 4,
  [BlockId.WOOL_RED]: 4,
};

export interface CraftingRecipe {
  id: string;
  name: string;
  output: BlockIdType;
  outputCount: number;
  /** 3x3 pattern using BlockIdType or 0 (empty) */
  pattern: BlockIdType[];
  /** Flexible ingredient list for 1-click auto-fill */
  summary: string;
}

const A = BlockId.AIR;
const L = BlockId.LOG;
const P = BlockId.PLANKS;
const C = BlockId.COBBLESTONE;
const S = BlockId.STONE;
const D = BlockId.SAND;
const G = BlockId.GLASS;
const AU = BlockId.GOLD;
const W = BlockId.WOOL_RED;

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'planks',
    name: 'Tábuas de Carvalho',
    output: BlockId.PLANKS,
    outputCount: 4,
    pattern: [A, A, A, A, L, A, A, A, A],
    summary: '1× Tronco',
  },
  {
    id: 'crafting_table',
    name: 'Bancada de Trabalho',
    output: BlockId.CRAFTING_TABLE,
    outputCount: 1,
    pattern: [P, P, A, P, P, A, A, A, A],
    summary: '4× Tábuas',
  },
  {
    id: 'chest',
    name: 'Baú',
    output: BlockId.CHEST,
    outputCount: 1,
    pattern: [P, P, P, P, A, P, P, P, P],
    summary: '8× Tábuas',
  },
  {
    id: 'furnace',
    name: 'Fornalha',
    output: BlockId.FURNACE,
    outputCount: 1,
    pattern: [C, C, C, C, A, C, C, C, C],
    summary: '8× Pedregulho',
  },
  {
    id: 'tnt',
    name: 'Dinamite (TNT)',
    output: BlockId.TNT,
    outputCount: 1,
    pattern: [W, D, W, D, W, D, W, D, W],
    summary: 'Lã + Areia',
  },
  {
    id: 'note_block',
    name: 'Bloco Musical',
    output: BlockId.NOTE_BLOCK,
    outputCount: 1,
    pattern: [P, P, P, P, AU, P, P, P, P],
    summary: '8× Tábuas + Ouro',
  },
  {
    id: 'lamp',
    name: 'Lâmpada',
    output: BlockId.LAMP_OFF,
    outputCount: 1,
    pattern: [A, G, A, G, BlockId.GLOWSTONE, G, A, G, A],
    summary: 'Vidro + Pedra Luminosa',
  },
  {
    id: 'bricks',
    name: 'Tijolos',
    output: BlockId.BRICKS,
    outputCount: 4,
    pattern: [S, S, A, S, S, A, A, A, A],
    summary: '4× Pedra Lisa',
  },
  {
    id: 'glowstone',
    name: 'Pedra Luminosa',
    output: BlockId.GLOWSTONE,
    outputCount: 2,
    pattern: [A, G, A, G, AU, G, A, G, A],
    summary: 'Vidro + Ouro',
  },
  {
    id: 'diamond',
    name: 'Bloco de Diamante',
    output: BlockId.DIAMOND,
    outputCount: 1,
    pattern: [AU, AU, AU, AU, AU, AU, AU, AU, AU],
    summary: '9× Ouro',
  },
  {
    id: 'door_wood',
    name: 'Porta de Carvalho',
    output: BlockId.DOOR_WOOD,
    outputCount: 1,
    pattern: [P, P, A, P, G, A, P, P, A],
    summary: 'Tábuas + Vidro',
  },
  {
    id: 'door_modern',
    name: 'Porta Moderna Vidro',
    output: BlockId.DOOR_MODERN,
    outputCount: 1,
    pattern: [S, G, A, S, G, A, S, S, A],
    summary: 'Pedra + Vidro',
  },
  {
    id: 'window_frame',
    name: 'Janela Realista',
    output: BlockId.WINDOW_FRAME,
    outputCount: 2,
    pattern: [P, P, P, P, G, P, P, P, P],
    summary: '8× Tábuas + Vidro',
  },
  {
    id: 'concrete_white',
    name: 'Concreto Branco',
    output: BlockId.CONCRETE_WHITE,
    outputCount: 4,
    pattern: [S, D, A, D, S, A, A, A, A],
    summary: 'Pedra + Areia',
  },
  {
    id: 'roof_tiles',
    name: 'Telhas Cerâmicas',
    output: BlockId.ROOF_TILES,
    outputCount: 4,
    pattern: [BlockId.BRICKS, BlockId.BRICKS, A, BlockId.BRICKS, BlockId.BRICKS, A, A, A, A],
    summary: '4× Tijolos',
  },
];

/**
 * Matches a 3x3 crafting grid against defined recipes (allowing translation of smaller patterns).
 */
export function matchCraftingGrid(grid: BlockIdType[]): CraftingRecipe | null {
  for (const recipe of CRAFTING_RECIPES) {
    if (matchesShapedPattern(grid, recipe.pattern)) {
      return recipe;
    }
  }
  return null;
}

function normalizeBox(arr: BlockIdType[]): { w: number; h: number; cells: BlockIdType[] } {
  let minX = 3;
  let maxX = -1;
  let minY = 3;
  let maxY = -1;
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      if (arr[y * 3 + x] !== BlockId.AIR) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return { w: 0, h: 0, cells: [] };
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const cells: BlockIdType[] = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      cells.push(arr[y * 3 + x]);
    }
  }
  return { w, h, cells };
}

function matchesShapedPattern(grid: BlockIdType[], pattern: BlockIdType[]): boolean {
  const a = normalizeBox(grid);
  const b = normalizeBox(pattern);
  if (a.w === 0 || a.w !== b.w || a.h !== b.h) return false;
  for (let i = 0; i < a.cells.length; i++) {
    if (a.cells[i] !== b.cells[i]) return false;
  }
  return true;
}

export function getSmeltOutput(input: BlockIdType | null): BlockIdType | null {
  if (!input) return null;
  const found = SMELTING_RECIPES.find((r) => r.input === input);
  return found ? found.output : null;
}

export function getFuelSeconds(fuel: BlockIdType | null): number {
  if (!fuel) return 0;
  return FUEL_BURN_SECONDS[fuel] ?? 0;
}

export const NOTE_NAMES = [
  'Dó4', 'Ré4', 'Mi4', 'Fá4', 'Sol4', 'Lá4',
  'Si4', 'Dó5', 'Ré5', 'Mi5', 'Sol5', 'Lá5',
];

export interface PersistedEntities {
  chests: Record<string, (ChestSlot | null)[]>;
  furnaces: Record<string, FurnaceState>;
  notePitches: Record<string, number>;
}

export function createEmptyChest(): (ChestSlot | null)[] {
  return Array.from({ length: 27 }, () => null);
}

export function createEmptyFurnace(): FurnaceState {
  return {
    input: null,
    inputCount: 0,
    fuel: null,
    fuelCount: 0,
    output: null,
    outputCount: 0,
    burnTime: 0,
    maxBurnTime: 0,
    cookProgress: 0,
  };
}

export function loadPersistedEntities(): PersistedEntities {
  try {
    const raw = localStorage.getItem(ENTITIES_STORAGE_KEY);
    if (!raw) return { chests: {}, furnaces: {}, notePitches: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedEntities>;
    return {
      chests: parsed.chests && typeof parsed.chests === 'object' ? parsed.chests : {},
      furnaces: parsed.furnaces && typeof parsed.furnaces === 'object' ? parsed.furnaces : {},
      notePitches: parsed.notePitches && typeof parsed.notePitches === 'object' ? parsed.notePitches : {},
    };
  } catch {
    return { chests: {}, furnaces: {}, notePitches: {} };
  }
}

export function savePersistedEntities(data: PersistedEntities): void {
  try {
    localStorage.setItem(ENTITIES_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearPersistedEntities(): void {
  try {
    localStorage.removeItem(ENTITIES_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
