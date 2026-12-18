import { BlockId, BlockIdType } from './blocks';
import { BlockRotation, BlockShape, FaceDir, FaceDirection, packMeta } from './shapes';
import type { BlockFaceFinishes } from './world';

export interface TownCell {
  id: BlockIdType;
  meta: number;
}

export const TOWN_SPAWN = {
  x: 0.5,
  y: 6.12,
  z: -15.5,
  yaw: 0.06,
  pitch: -0.04,
};

interface TownBlueprint {
  cells: Map<string, TownCell>;
  finishes: Map<string, BlockFaceFinishes>;
}

let cachedBlueprint: TownBlueprint | null = null;

function keyOf(wx: number, wy: number, wz: number): string {
  return `${wx},${wy},${wz}`;
}

export function isInTownArea(wx: number, wz: number): boolean {
  return wx >= -24 && wx <= 23 && wz >= -24 && wz <= 23;
}

export function getTownGroundBlend(wx: number, wz: number, rawHeight: number): number {
  const dx = Math.max(0, Math.abs(wx) - 24);
  const dz = Math.max(0, Math.abs(wz) - 24);
  const distOutside = Math.hypot(dx, dz);
  if (distOutside <= 0.001) return 5;
  if (distOutside >= 10) return rawHeight;
  const u = distOutside / 10;
  const t = u * u * (3 - 2 * u);
  return 5 * (1 - t) + rawHeight * t;
}

function buildTownBlueprint(): TownBlueprint {
  const cells = new Map<string, TownCell>();
  const finishes = new Map<string, BlockFaceFinishes>();

  const set = (wx: number, wy: number, wz: number, id: BlockIdType, meta = 0) => {
    cells.set(keyOf(wx, wy, wz), { id, meta });
  };

  const clear = (wx: number, wy: number, wz: number) => {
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
    const k = keyOf(wx, wy, wz);
    const cur = finishes.get(k) ?? {};
    cur[face] = paintColor ? { plastered: true, paintColor } : { plastered: true };
    finishes.set(k, cur);
  };

  const paintSides = (
    wx: number,
    wy: number,
    wz: number,
    extFace: FaceDirection,
    extColor?: string,
    intFace?: FaceDirection,
    intColor = '#f8fafc'
  ) => {
    paintFace(wx, wy, wz, extFace, extColor);
    if (intFace !== undefined) {
      paintFace(wx, wy, wz, intFace, intColor);
    }
  };

  const placeDoor = (wx: number, wy: number, wz: number, id: BlockIdType, rot: BlockRotation) => {
    set(wx, wy, wz, id, packMeta(BlockShape.FULL, rot, false, false));
    set(wx, wy + 1, wz, id, packMeta(BlockShape.FULL, rot, false, true));
  };

  const placePitchedRoof = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    eaveY: number,
    ridgeAxis: 'x' | 'z',
    gableId: BlockIdType,
    gableExtColor?: string
  ) => {
    if (ridgeAxis === 'x') {
      const midZ = Math.floor((z0 + z1) / 2);
      const halfSpan = midZ - z0;
      // Overhanging eaves + slopes along X from x0 - 1 to x1 + 1
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        for (let step = 0; step <= halfSpan; step++) {
          const ry = eaveY - 1 + step;
          const zS = z0 - 1 + step;
          const zN = z1 + 1 - step;
          set(x, ry, zS, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, 0));
          set(x, ry, zN, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, 2));
        }
        set(x, eaveY + halfSpan, midZ, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_RIDGE, 0));
      }
      // Solid gable walls closing West (x0) and East (x1) ends
      for (const gx of [x0, x1]) {
        const extFace = gx === x0 ? FaceDir.WEST : FaceDir.EAST;
        for (let z = z0 + 1; z <= z1 - 1; z++) {
          const distFromCenter = Math.abs(z - midZ);
          const maxFillY = eaveY + (halfSpan - distFromCenter) - 1;
          for (let y = eaveY; y <= maxFillY; y++) {
            set(gx, y, z, gableId);
            if (gableExtColor) paintFace(gx, y, z, extFace, gableExtColor);
          }
        }
      }
    } else {
      const midX = Math.floor((x0 + x1) / 2);
      const halfSpan = midX - x0;
      for (let z = z0 - 1; z <= z1 + 1; z++) {
        for (let step = 0; step <= halfSpan; step++) {
          const ry = eaveY - 1 + step;
          const xW = x0 - 1 + step;
          const xE = x1 + 1 - step;
          set(xW, ry, z, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, 1));
          set(xE, ry, z, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_TIMBER, 3));
        }
        set(midX, eaveY + halfSpan, z, BlockId.ROOF_TILES, packMeta(BlockShape.ROOF_RIDGE, 1));
      }
      // Solid gable walls closing South (z0) and North (z1) ends
      for (const gz of [z0, z1]) {
        const extFace = gz === z0 ? FaceDir.SOUTH : FaceDir.NORTH;
        for (let x = x0 + 1; x <= x1 - 1; x++) {
          const distFromCenter = Math.abs(x - midX);
          const maxFillY = eaveY + (halfSpan - distFromCenter) - 1;
          for (let y = eaveY; y <= maxFillY; y++) {
            set(x, y, gz, gableId);
            if (gableExtColor) paintFace(x, y, gz, extFace, gableExtColor);
          }
        }
      }
    }
  };

  const placeStreetLamp = (wx: number, wz: number) => {
    set(wx, 5, wz, BlockId.STONE);
    set(wx, 6, wz, BlockId.STONE, packMeta(BlockShape.PILLAR));
    set(wx, 7, wz, BlockId.STONE, packMeta(BlockShape.PILLAR));
    set(wx, 8, wz, BlockId.LAMP_ON);
  };

  // =====================================================================
  // 1. CLEAN FLAT TOWN BASE + ASPHALT ROADS (STRAIGHT, CURVED, 1-WIDE & 3-WIDE)
  // =====================================================================
  fill(-23, 5, -23, 22, 5, 22, BlockId.GRASS);

  // Main 3-wide looping avenue around the Central Square (inner edge ±9, outer edge ±11)
  for (let x = -11; x <= 11; x++) {
    for (let z = -11; z <= 11; z++) {
      const m = Math.max(Math.abs(x), Math.abs(z));
      if (m >= 9 && m <= 11) {
        set(x, 5, z, BlockId.STONE);
        set(x, 6, z, BlockId.ASPHALT);
      }
    }
  }

  // South entrance avenue spur (3-wide straight boulevard leading in from spawn)
  for (let x = -1; x <= 1; x++) {
    for (let z = -20; z <= -12; z++) {
      set(x, 5, z, BlockId.STONE);
      set(x, 6, z, BlockId.ASPHALT);
    }
  }
  // West & East sidewalks along the South entrance boulevard
  fill(-2, 5, -20, -2, 5, -12, BlockId.STONE);
  fill(2, 5, -20, 2, 5, -12, BlockId.STONE);

  // 1-wide curved delivery street branching East & turning North to the Mercadinho
  for (let x = 12; x <= 17; x++) {
    set(x, 5, -10, BlockId.STONE);
    set(x, 6, -10, BlockId.ASPHALT);
  }
  for (let z = -9; z <= -5; z++) {
    set(17, 5, z, BlockId.STONE);
    set(17, 6, z, BlockId.ASPHALT);
  }

  // Outer avenue sidewalks (1-block STONE curb bordering buildings & yards)
  fill(-12, 5, -12, -12, 5, 12, BlockId.STONE);
  fill(12, 5, -12, 12, 5, 12, BlockId.STONE);
  fill(-12, 5, 12, 12, 5, 12, BlockId.STONE);
  fill(-12, 5, -12, -2, 5, -12, BlockId.STONE);
  fill(2, 5, -12, 12, 5, -12, BlockId.STONE);

  // Corner streetlamps along the avenues
  placeStreetLamp(-12, -12);
  placeStreetLamp(12, -12);
  placeStreetLamp(-12, 12);
  placeStreetLamp(12, 12);

  // =====================================================================
  // 2. PRAÇA CENTRAL (x ∈ [-8, 8], z ∈ [-8, 8])
  // =====================================================================
  // Outer STONE sidewalk ring around square
  for (let i = -8; i <= 8; i++) {
    set(i, 5, -8, BlockId.STONE);
    set(i, 5, 8, BlockId.STONE);
    set(-8, 5, i, BlockId.STONE);
    set(8, 5, i, BlockId.STONE);
  }
  // COBBLESTONE cross paths & central plaza circle
  fill(-1, 5, -7, 1, 5, 7, BlockId.COBBLESTONE);
  fill(-7, 5, -1, 7, 5, 1, BlockId.COBBLESTONE);
  fill(-2, 5, -2, 2, 5, 2, BlockId.COBBLESTONE);

  // Central illuminated stone monument
  set(0, 6, 0, BlockId.STONE);
  set(0, 7, 0, BlockId.STONE, packMeta(BlockShape.PILLAR));
  set(0, 8, 0, BlockId.GLOWSTONE);
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    set(dx, 6, dz, BlockId.STONE, packMeta(BlockShape.SLAB_BOTTOM));
  }

  // Park iron railings (IRON_BARS), benches, trees & streetlamps in the 4 quadrants
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      // Corner streetlamp
      placeStreetLamp(sx * 7, sz * 7);

      // Wrought-iron fence along outer perimeter (leaving gate gap near cross paths)
      for (let k = 3; k <= 6; k++) {
        set(sx * k, 6, sz * 7, BlockId.IRON_BARS);
        set(sx * 7, 6, sz * k, BlockId.IRON_BARS);
      }
      // Corner & gate stone posts
      set(sx * 3, 6, sz * 7, BlockId.STONE, packMeta(BlockShape.PILLAR));
      set(sx * 7, 6, sz * 3, BlockId.STONE, packMeta(BlockShape.PILLAR));

      // Wooden park benches facing the center plaza
      set(sx * 3, 6, sz * 2, BlockId.PLANKS, packMeta(BlockShape.SLAB_BOTTOM));
      set(sx * 4, 6, sz * 2, BlockId.PLANKS, packMeta(BlockShape.SLAB_BOTTOM));

      // Decorative shrubs / shade trees
      if (sx !== sz) {
        const tx = sx * 5;
        const tz = sz * 5;
        for (let y = 6; y <= 8; y++) set(tx, y, tz, BlockId.LOG);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            set(tx + dx, 8, tz + dz, BlockId.LEAVES);
            if (Math.abs(dx) + Math.abs(dz) <= 1) {
              set(tx + dx, 9, tz + dz, BlockId.LEAVES);
            }
          }
        }
        set(tx, 8, tz, BlockId.LOG);
      } else {
        set(sx * 5, 6, sz * 5, BlockId.LEAVES);
        set(sx * 5, 7, sz * 5, BlockId.LEAVES);
        set(sx * 4, 6, sz * 5, BlockId.LEAVES);
        set(sx * 5, 6, sz * 4, BlockId.LEAVES);
      }
    }
  }

  // =====================================================================
  // 3. CASA 1 — RESIDÊNCIA CLÁSSICA TIJOLO & CREME (x ∈ [-11, -3], z ∈ [-21, -15])
  // Faces North (+Z) toward South Avenue
  // =====================================================================
  fill(-11, 5, -21, -3, 5, -15, BlockId.STONE);
  fill(-10, 6, -20, -4, 6, -16, BlockId.WHITE_CERAMIC);

  // Exterior walls y = 6..8 (BRICKS base + corners; plastered & painted cream upper walls)
  for (let x = -11; x <= -3; x++) {
    for (let z = -21; z <= -15; z++) {
      const isCorner = (x === -11 || x === -3) && (z === -21 || z === -15);
      const isEdge = x === -11 || x === -3 || z === -21 || z === -15;
      if (!isEdge) continue;

      if (isCorner) {
        fill(x, 6, z, x, 8, z, BlockId.BRICKS);
        continue;
      }

      if (z === -15) {
        // Front North wall (+Z, rot = 2)
        if (x === -7) continue; // door goes here
        if (x === -8) {
          // Boneca left of door (extends from West side of cell to door edge)
          fill(x, 6, z, x, 7, z, BlockId.BRICKS, packMeta(BlockShape.BONECA, 2, false, false, 'right', 2));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
          paintSides(x, 8, z, FaceDir.NORTH, '#fef3c7', FaceDir.SOUTH);
        } else if (x === -6) {
          // Boneca right of door
          fill(x, 6, z, x, 7, z, BlockId.BRICKS, packMeta(BlockShape.BONECA, 2, false, false, 'left', 2));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
          paintSides(x, 8, z, FaceDir.NORTH, '#fef3c7', FaceDir.SOUTH);
        } else if (x === -9 || x === -5) {
          set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
          paintFace(x, 6, z, FaceDir.SOUTH);
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 2));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
          paintSides(x, 8, z, FaceDir.NORTH, '#fef3c7', FaceDir.SOUTH);
        } else {
          set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
          paintFace(x, 6, z, FaceDir.SOUTH);
          fill(x, 7, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
          paintSides(x, 7, z, FaceDir.NORTH, '#fef3c7', FaceDir.SOUTH);
          paintSides(x, 8, z, FaceDir.NORTH, '#fef3c7', FaceDir.SOUTH);
        }
      } else if (z === -21) {
        // Back South wall (-Z, rot = 0)
        set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
        paintFace(x, 6, z, FaceDir.NORTH);
        if (x === -7 || x === -6) {
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 0));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          paintSides(x, 8, z, FaceDir.SOUTH, '#fef3c7', FaceDir.NORTH);
        } else {
          fill(x, 7, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          paintSides(x, 7, z, FaceDir.SOUTH, '#fef3c7', FaceDir.NORTH);
          paintSides(x, 8, z, FaceDir.SOUTH, '#fef3c7', FaceDir.NORTH);
        }
      } else {
        // Side West (x=-11, rot=1) & East (x=-3, rot=3) walls
        const isWest = x === -11;
        const rot: BlockRotation = isWest ? 1 : 3;
        const extF = isWest ? FaceDir.WEST : FaceDir.EAST;
        const intF = isWest ? FaceDir.EAST : FaceDir.WEST;
        set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
        paintFace(x, 6, z, intF);
        if (z === -18) {
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, rot));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
          paintSides(x, 8, z, extF, '#fef3c7', intF);
        } else {
          fill(x, 7, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
          paintSides(x, 7, z, extF, '#fef3c7', intF);
          paintSides(x, 8, z, extF, '#fef3c7', intF);
        }
      }
    }
  }
  placeDoor(-7, 6, -15, BlockId.DOOR_WOOD, 2);

  // Casa 1 Interior furniture & ceiling lights
  set(-10, 6, -20, BlockId.FURNACE, packMeta(BlockShape.FULL, 0));
  set(-9, 6, -20, BlockId.CRAFTING_TABLE);
  set(-4, 6, -20, BlockId.CHEST, packMeta(BlockShape.FULL, 0));
  set(-5, 6, -20, BlockId.CHEST, packMeta(BlockShape.FULL, 0));
  set(-7, 9, -18, BlockId.LAMP_ON);
  set(-4, 9, -17, BlockId.PLANKS, packMeta(BlockShape.BEAM, 0));
  set(-10, 9, -17, BlockId.PLANKS, packMeta(BlockShape.BEAM, 0));

  // Casa 1 Roof & Front Iron Fence
  placePitchedRoof(-11, -21, -3, -15, 9, 'x', BlockId.BRICKS, '#fef3c7');
  fill(-7, 5, -14, -7, 5, -13, BlockId.COBBLESTONE);
  for (let x = -11; x <= -3; x++) {
    if (x === -7) continue;
    set(x, 6, -13, BlockId.IRON_BARS);
  }
  set(-8, 6, -13, BlockId.BRICKS, packMeta(BlockShape.PILLAR));
  set(-6, 6, -13, BlockId.BRICKS, packMeta(BlockShape.PILLAR));
  set(-11, 6, -14, BlockId.IRON_BARS);
  set(-3, 6, -14, BlockId.IRON_BARS);

  // =====================================================================
  // 4. CASA 4 — RESIDÊNCIA ARDÓSIA & TIJOLOS (x ∈ [3, 11], z ∈ [-21, -15])
  // Faces North (+Z) balancing the South entrance boulevard
  // =====================================================================
  fill(3, 5, -21, 11, 5, -15, BlockId.STONE);
  fill(4, 6, -20, 10, 6, -16, BlockId.DIAGONAL_CERAMIC);

  for (let x = 3; x <= 11; x++) {
    for (let z = -21; z <= -15; z++) {
      const isCorner = (x === 3 || x === 11) && (z === -21 || z === -15);
      const isEdge = x === 3 || x === 11 || z === -21 || z === -15;
      if (!isEdge) continue;

      if (isCorner) {
        fill(x, 6, z, x, 8, z, BlockId.BRICKS);
        continue;
      }

      if (z === -15) {
        if (x === 7) continue;
        if (x === 6) {
          fill(x, 6, z, x, 7, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.BONECA, 2, false, false, 'right', 2));
          set(x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 2));
          paintSides(x, 8, z, FaceDir.NORTH, '#e2e8f0', FaceDir.SOUTH);
        } else if (x === 8) {
          fill(x, 6, z, x, 7, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.BONECA, 2, false, false, 'left', 2));
          set(x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 2));
          paintSides(x, 8, z, FaceDir.NORTH, '#e2e8f0', FaceDir.SOUTH);
        } else if (x === 5 || x === 9) {
          set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 2));
          set(x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 2));
          paintSides(x, 8, z, FaceDir.NORTH, '#e2e8f0', FaceDir.SOUTH);
        } else {
          set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
          fill(x, 7, z, x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 2));
          paintSides(x, 7, z, FaceDir.NORTH, '#e2e8f0', FaceDir.SOUTH);
          paintSides(x, 8, z, FaceDir.NORTH, '#e2e8f0', FaceDir.SOUTH);
        }
      } else if (z === -21) {
        set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
        if (x === 7 || x === 8) {
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 0));
          set(x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 0));
          paintSides(x, 8, z, FaceDir.SOUTH, '#e2e8f0', FaceDir.NORTH);
        } else {
          fill(x, 7, z, x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 0));
          paintSides(x, 7, z, FaceDir.SOUTH, '#e2e8f0', FaceDir.NORTH);
          paintSides(x, 8, z, FaceDir.SOUTH, '#e2e8f0', FaceDir.NORTH);
        }
      } else {
        const isWest = x === 3;
        const rot: BlockRotation = isWest ? 1 : 3;
        const extF = isWest ? FaceDir.WEST : FaceDir.EAST;
        const intF = isWest ? FaceDir.EAST : FaceDir.WEST;
        set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
        if (z === -18) {
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, rot));
          set(x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, rot));
          paintSides(x, 8, z, extF, '#e2e8f0', intF);
        } else {
          fill(x, 7, z, x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, rot));
          paintSides(x, 7, z, extF, '#e2e8f0', intF);
          paintSides(x, 8, z, extF, '#e2e8f0', intF);
        }
      }
    }
  }
  placeDoor(7, 6, -15, BlockId.DOOR_MODERN, 2);

  set(4, 6, -20, BlockId.NOTE_BLOCK);
  set(5, 6, -20, BlockId.CHEST, packMeta(BlockShape.FULL, 0));
  set(10, 6, -20, BlockId.CRAFTING_TABLE);
  set(7, 9, -18, BlockId.LAMP_ON);

  placePitchedRoof(3, -21, 11, -15, 9, 'x', BlockId.CONCRETE_WHITE, '#e2e8f0');
  fill(7, 5, -14, 7, 5, -13, BlockId.COBBLESTONE);
  for (let x = 3; x <= 11; x++) {
    if (x === 7) continue;
    set(x, 6, -13, BlockId.IRON_BARS);
  }
  set(6, 6, -13, BlockId.BRICKS, packMeta(BlockShape.PILLAR));
  set(8, 6, -13, BlockId.BRICKS, packMeta(BlockShape.PILLAR));
  set(3, 6, -14, BlockId.IRON_BARS);
  set(11, 6, -14, BlockId.IRON_BARS);

  // =====================================================================
  // 5. CASA 2 — SOBRADO MODERNO AZUL & BRANCO C/ VARANDA (x ∈ [-21, -15], z ∈ [-6, 4])
  // Faces East (+X) toward West Avenue
  // =====================================================================
  fill(-21, 5, -6, -15, 5, 4, BlockId.STONE);
  fill(-20, 6, -5, -16, 6, 3, BlockId.WHITE_CERAMIC);

  // Ground floor walls y = 6..8 + Second floor slab y = 9 + Upper floor walls y = 10..12
  for (let x = -21; x <= -15; x++) {
    for (let z = -6; z <= 4; z++) {
      const isCorner = (x === -21 || x === -15) && (z === -6 || z === 4);
      const isEdge = x === -21 || x === -15 || z === -6 || z === 4;
      if (!isEdge) continue;

      if (isCorner) {
        fill(x, 6, z, x, 12, z, BlockId.BRICKS);
        continue;
      }

      if (x === -15) {
        // East facade (+X, rot = 3)
        // Ground floor (y = 6..8): door at z = -1 with Bonecas at z = -2, 0; panoramic windows at z = 1..2
        if (z === -2) {
          fill(x, 6, z, x, 7, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.BONECA, 3, false, false, 'left', 1));
          set(x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 3));
          paintSides(x, 8, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
        } else if (z === 0) {
          fill(x, 6, z, x, 7, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.BONECA, 3, false, false, 'right', 1));
          set(x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 3));
          paintSides(x, 8, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
        } else if (z === -1) {
          // Door placed below
        } else if (z === 1 || z === 2 || z === -4) {
          set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 3));
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 3));
          set(x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 3));
          paintSides(x, 8, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
        } else {
          set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 3));
          fill(x, 7, z, x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 3));
          paintSides(x, 7, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
          paintSides(x, 8, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
        }

        // Floor divider band y = 9
        set(x, 9, z, BlockId.CONCRETE_WHITE);

        // Second floor East wall (y = 10..12): balcony door at z = -1, panoramic windows at z = 1..2 & -3
        if (z === -1) {
          // Balcony door placed below
        } else if (z === -2) {
          fill(x, 10, z, x, 11, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.BONECA, 3, false, false, 'left', 1));
          set(x, 12, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 3));
          paintSides(x, 12, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
        } else if (z === 0) {
          fill(x, 10, z, x, 11, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.BONECA, 3, false, false, 'right', 1));
          set(x, 12, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 3));
          paintSides(x, 12, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
        } else if (z === 1 || z === 2 || z === -3) {
          set(x, 10, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 3));
          paintSides(x, 10, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
          set(x, 11, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 3));
          set(x, 12, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 3));
          paintSides(x, 12, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
        } else {
          fill(x, 10, z, x, 12, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, 3));
          for (let y = 10; y <= 12; y++) paintSides(x, y, z, FaceDir.EAST, '#bfdbfe', FaceDir.WEST);
        }
      } else {
        // West (x=-21, rot=1), South (z=-6, rot=0), North (z=4, rot=2) walls
        let rot: BlockRotation = 1;
        let extF: FaceDirection = FaceDir.WEST;
        let intF: FaceDirection = FaceDir.EAST;
        if (z === -6) {
          rot = 0;
          extF = FaceDir.SOUTH;
          intF = FaceDir.NORTH;
        } else if (z === 4) {
          rot = 2;
          extF = FaceDir.NORTH;
          intF = FaceDir.SOUTH;
        }

        const isWinCol =
          (x === -21 && (z === -2 || z === 1)) ||
          ((z === -6 || z === 4) && (x === -18 || x === -17));

        set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
        fill(x, 7, z, x, 8, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, rot));
        set(x, 9, z, BlockId.CONCRETE_WHITE);
        fill(x, 10, z, x, 12, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.WALL_EDGE, rot));

        if (isWinCol) {
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, rot));
          set(x, 11, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, rot));
        }

        for (const y of [7, 8, 10, 11, 12]) {
          if (isWinCol && (y === 7 || y === 11)) continue;
          paintSides(x, y, z, extF, '#bfdbfe', intF);
        }
      }
    }
  }

  placeDoor(-15, 6, -1, BlockId.DOOR_MODERN, 3);
  placeDoor(-15, 10, -1, BlockId.DOOR_MODERN, 3);

  // Second floor deck & DIAGONAL_CERAMIC floor + walkable stairwell
  fill(-20, 9, -5, -16, 9, 3, BlockId.CONCRETE_WHITE);
  fill(-20, 10, -5, -16, 10, 3, BlockId.DIAGONAL_CERAMIC);
  // Open stairwell along z = -5, x = -16..-19
  clearBox(-19, 9, -5, -16, 10, -5);
  set(-16, 6, -5, BlockId.PLANKS, packMeta(BlockShape.STAIRS, 3));
  set(-17, 7, -5, BlockId.PLANKS, packMeta(BlockShape.STAIRS, 3));
  set(-18, 8, -5, BlockId.PLANKS, packMeta(BlockShape.STAIRS, 3));
  set(-19, 9, -5, BlockId.PLANKS, packMeta(BlockShape.STAIRS, 3));

  // Second-story balcony cantilevered over front door + IRON_BARS railing
  for (let z = -3; z <= 1; z++) {
    set(-14, 9, z, BlockId.CONCRETE_WHITE, packMeta(BlockShape.SLAB_TOP));
    set(-14, 10, z, BlockId.IRON_BARS);
  }
  set(-14, 10, -3, BlockId.CONCRETE_WHITE, packMeta(BlockShape.PILLAR));
  set(-14, 10, 1, BlockId.CONCRETE_WHITE, packMeta(BlockShape.PILLAR));

  // Front yard path + IRON_BARS garden fence along East road curb (x = -13)
  fill(-14, 5, -1, -13, 5, -1, BlockId.COBBLESTONE);
  for (let z = -6; z <= 4; z++) {
    if (z === -1) continue;
    set(-13, 6, z, BlockId.IRON_BARS);
  }
  set(-13, 6, -2, BlockId.BRICKS, packMeta(BlockShape.PILLAR));
  set(-13, 6, 0, BlockId.BRICKS, packMeta(BlockShape.PILLAR));

  // Interior furniture & lights for Sobrado
  set(-20, 6, 3, BlockId.CHEST, packMeta(BlockShape.FULL, 1));
  set(-20, 6, 2, BlockId.NOTE_BLOCK);
  set(-18, 8, 0, BlockId.LAMP_ON);
  set(-20, 10, 3, BlockId.CHEST, packMeta(BlockShape.FULL, 1));
  set(-18, 12, 0, BlockId.LAMP_ON);

  // Pitched ROOF_TILES roof over 2nd floor
  placePitchedRoof(-21, -6, -15, 4, 13, 'z', BlockId.CONCRETE_WHITE, '#bfdbfe');

  // =====================================================================
  // 6. LOJINHA 1 — PADARIA & CAFÉ DA VILA (x ∈ [-10, -2], z ∈ [14, 20])
  // Faces South (-Z) toward North Avenue & Praça
  // =====================================================================
  fill(-10, 5, 14, -2, 5, 20, BlockId.STONE);
  fill(-10, 5, 12, -2, 5, 13, BlockId.COBBLESTONE); // front café patio
  fill(-9, 6, 15, -3, 6, 19, BlockId.DIAGONAL_CERAMIC);

  for (let x = -10; x <= -2; x++) {
    for (let z = 14; z <= 20; z++) {
      const isCorner = (x === -10 || x === -2) && (z === 14 || z === 20);
      const isEdge = x === -10 || x === -2 || z === 14 || z === 20;
      if (!isEdge) continue;

      if (isCorner) {
        fill(x, 6, z, x, 8, z, BlockId.BRICKS);
        continue;
      }

      if (z === 14) {
        // Storefront South wall (-Z, rot = 0)
        if (x === -6) continue;
        if (x === -7) {
          fill(x, 6, z, x, 7, z, BlockId.BRICKS, packMeta(BlockShape.BONECA, 0, false, false, 'left', 2));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          paintSides(x, 8, z, FaceDir.SOUTH, '#fed7aa', FaceDir.NORTH);
        } else if (x === -5) {
          fill(x, 6, z, x, 7, z, BlockId.BRICKS, packMeta(BlockShape.BONECA, 0, false, false, 'right', 2));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          paintSides(x, 8, z, FaceDir.SOUTH, '#fed7aa', FaceDir.NORTH);
        } else if (x === -9 || x === -8 || x === -4 || x === -3) {
          // Wide bakery display windows
          set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 0));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          paintSides(x, 8, z, FaceDir.SOUTH, '#fed7aa', FaceDir.NORTH);
        }
      } else if (z === 20) {
        set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
        fill(x, 7, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
        paintSides(x, 7, z, FaceDir.NORTH, '#fed7aa', FaceDir.SOUTH);
        paintSides(x, 8, z, FaceDir.NORTH, '#fed7aa', FaceDir.SOUTH);
      } else {
        const isWest = x === -10;
        const rot: BlockRotation = isWest ? 1 : 3;
        const extF = isWest ? FaceDir.WEST : FaceDir.EAST;
        const intF = isWest ? FaceDir.EAST : FaceDir.WEST;
        set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
        if (z === 17) {
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, rot));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
          paintSides(x, 8, z, extF, '#fed7aa', intF);
        } else {
          fill(x, 7, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
          paintSides(x, 7, z, extF, '#fed7aa', intF);
          paintSides(x, 8, z, extF, '#fed7aa', intF);
        }
      }
    }
  }
  placeDoor(-6, 6, 14, BlockId.DOOR_MODERN, 0);

  // Red & white striped bakery awning (rot = 0: low at -Z, rises into storefront at +Z)
  for (let x = -10; x <= -2; x++) {
    const awningId = Math.abs(x) % 2 === 0 ? BlockId.WOOL_RED : BlockId.CONCRETE_WHITE;
    set(x, 8, 13, awningId, packMeta(BlockShape.THIN_RAMP, 0));
  }
  // Café patio iron railings + outdoor table
  for (const x of [-10, -9, -8, -4, -3, -2]) {
    set(x, 6, 12, BlockId.IRON_BARS);
  }
  set(-8, 6, 13, BlockId.PLANKS, packMeta(BlockShape.SLAB_BOTTOM));
  set(-4, 6, 13, BlockId.PLANKS, packMeta(BlockShape.SLAB_BOTTOM));

  // Bakery counter, ovens & display lights
  fill(-8, 6, 17, -4, 6, 17, BlockId.PLANKS, packMeta(BlockShape.SLAB_BOTTOM));
  set(-9, 6, 19, BlockId.FURNACE, packMeta(BlockShape.FULL, 2));
  set(-8, 6, 19, BlockId.FURNACE, packMeta(BlockShape.FULL, 2));
  set(-3, 6, 19, BlockId.CHEST, packMeta(BlockShape.FULL, 2));
  set(-6, 9, 17, BlockId.LAMP_ON);
  set(-4, 9, 17, BlockId.LAMP_ON);
  set(-8, 9, 17, BlockId.LAMP_ON);

  placePitchedRoof(-10, 14, -2, 20, 9, 'x', BlockId.BRICKS, '#fed7aa');

  // =====================================================================
  // 7. CASA 3 — CASINHA DE TIJOLO COM CIMENTO (x ∈ [2, 10], z ∈ [14, 20])
  // Faces South (-Z) toward North Avenue — showcases exposed brick & mortar!
  // =====================================================================
  fill(2, 5, 14, 10, 5, 20, BlockId.STONE);
  fill(3, 6, 15, 9, 6, 19, BlockId.WHITE_CERAMIC);

  for (let x = 2; x <= 10; x++) {
    for (let z = 14; z <= 20; z++) {
      const isCorner = (x === 2 || x === 10) && (z === 14 || z === 20);
      const isEdge = x === 2 || x === 10 || z === 14 || z === 20;
      if (!isEdge) continue;

      if (isCorner) {
        fill(x, 6, z, x, 8, z, BlockId.BRICKS);
        continue;
      }

      if (z === 14) {
        if (x === 6) continue;
        if (x === 5) {
          fill(x, 6, z, x, 7, z, BlockId.BRICKS, packMeta(BlockShape.BONECA, 0, false, false, 'left', 2));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          paintFace(x, 8, z, FaceDir.NORTH);
        } else if (x === 7) {
          fill(x, 6, z, x, 7, z, BlockId.BRICKS, packMeta(BlockShape.BONECA, 0, false, false, 'right', 2));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          paintFace(x, 8, z, FaceDir.NORTH);
        } else if (x === 4 || x === 8) {
          set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 0));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
        } else {
          fill(x, 6, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 0));
          paintFace(x, 7, z, FaceDir.NORTH, '#fef08a');
          paintFace(x, 8, z, FaceDir.NORTH, '#fef08a');
        }
      } else if (z === 20) {
        fill(x, 6, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 2));
        if (x === 6) {
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 2));
        }
      } else {
        const isWest = x === 2;
        const rot: BlockRotation = isWest ? 1 : 3;
        const intF = isWest ? FaceDir.EAST : FaceDir.WEST;
        fill(x, 6, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
        if (z === 17) {
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, rot));
        } else {
          paintFace(x, 7, z, intF, '#fef08a');
          paintFace(x, 8, z, intF, '#fef08a');
        }
      }
    }
  }
  placeDoor(6, 6, 14, BlockId.DOOR_WOOD, 0);

  // Brick chimney on East wall & cozy interior
  fill(10, 9, 17, 10, 12, 17, BlockId.BRICKS);
  set(9, 6, 17, BlockId.FURNACE, packMeta(BlockShape.FULL, 3));
  set(3, 6, 19, BlockId.CHEST, packMeta(BlockShape.FULL, 2));
  set(6, 9, 17, BlockId.LAMP_ON);

  placePitchedRoof(2, 14, 10, 20, 9, 'x', BlockId.BRICKS);
  // Restore chimney top cleanly above roof
  fill(10, 9, 17, 10, 12, 17, BlockId.BRICKS);

  // Front yard wrought-iron fence along z = 12
  fill(6, 5, 12, 6, 5, 13, BlockId.COBBLESTONE);
  for (let x = 2; x <= 10; x++) {
    if (x === 6) continue;
    set(x, 6, 12, BlockId.IRON_BARS);
  }
  set(5, 6, 12, BlockId.BRICKS, packMeta(BlockShape.PILLAR));
  set(7, 6, 12, BlockId.BRICKS, packMeta(BlockShape.PILLAR));

  // =====================================================================
  // 8. LOJINHA 2 — MERCADINHO & FERRAGEM (x ∈ [14, 20], z ∈ [-4, 4])
  // Faces West (-X) toward East Avenue + connects to 1-wide curved alley at z = -5..-10
  // =====================================================================
  fill(14, 5, -4, 20, 5, 4, BlockId.STONE);
  fill(12, 5, -4, 13, 5, 4, BlockId.COBBLESTONE); // covered sidewalk porch
  fill(15, 6, -3, 19, 6, 3, BlockId.WHITE_CERAMIC);

  for (let x = 14; x <= 20; x++) {
    for (let z = -4; z <= 4; z++) {
      const isCorner = (x === 14 || x === 20) && (z === -4 || z === 4);
      const isEdge = x === 14 || x === 20 || z === -4 || z === 4;
      if (!isEdge) continue;

      if (isCorner) {
        fill(x, 6, z, x, 8, z, BlockId.BRICKS);
        continue;
      }

      if (x === 14) {
        // Storefront West facade (-X, rot = 1)
        if (z === 0) continue;
        if (z === -1) {
          fill(x, 6, z, x, 7, z, BlockId.BRICKS, packMeta(BlockShape.BONECA, 1, false, false, 'right', 2));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 1));
          paintSides(x, 8, z, FaceDir.WEST, '#bbf7d0', FaceDir.EAST);
        } else if (z === 1) {
          fill(x, 6, z, x, 7, z, BlockId.BRICKS, packMeta(BlockShape.BONECA, 1, false, false, 'left', 2));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 1));
          paintSides(x, 8, z, FaceDir.WEST, '#bbf7d0', FaceDir.EAST);
        } else if (z === -3 || z === -2 || z === 2 || z === 3) {
          set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 1));
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, 1));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 1));
          paintSides(x, 8, z, FaceDir.WEST, '#bbf7d0', FaceDir.EAST);
        }
      } else if (x === 20) {
        set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 3));
        fill(x, 7, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, 3));
        paintSides(x, 7, z, FaceDir.EAST, '#bbf7d0', FaceDir.WEST);
        paintSides(x, 8, z, FaceDir.EAST, '#bbf7d0', FaceDir.WEST);
      } else {
        const isSouth = z === -4;
        const rot: BlockRotation = isSouth ? 0 : 2;
        const extF = isSouth ? FaceDir.SOUTH : FaceDir.NORTH;
        const intF = isSouth ? FaceDir.NORTH : FaceDir.SOUTH;
        set(x, 6, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
        if (x === 17) {
          set(x, 7, z, BlockId.WINDOW_FRAME, packMeta(BlockShape.FULL, rot));
          set(x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
          paintSides(x, 8, z, extF, '#bbf7d0', intF);
        } else {
          fill(x, 7, z, x, 8, z, BlockId.BRICKS, packMeta(BlockShape.WALL_EDGE, rot));
          paintSides(x, 7, z, extF, '#bbf7d0', intF);
          paintSides(x, 8, z, extF, '#bbf7d0', intF);
        }
      }
    }
  }
  placeDoor(14, 6, 0, BlockId.DOOR_WOOD, 1);

  // Striped shop awning along West storefront (rot = 1: low at -X, rises toward +X)
  for (let z = -4; z <= 4; z++) {
    const awningId = Math.abs(z) % 2 === 0 ? BlockId.WOOL_RED : BlockId.CONCRETE_WHITE;
    set(13, 8, z, awningId, packMeta(BlockShape.THIN_RAMP, 1));
  }

  // Iron security grille along the delivery alley border (z = -5, x = 14..16, tall 2 blocks)
  for (let x = 14; x <= 16; x++) {
    set(x, 6, -5, BlockId.IRON_BARS);
    set(x, 7, -5, BlockId.IRON_BARS);
  }
  set(13, 6, -5, BlockId.STONE, packMeta(BlockShape.PILLAR));

  // Mercadinho display shelves & checkout counter
  set(19, 6, -3, BlockId.GOLD);
  set(19, 7, -3, BlockId.GLOWSTONE);
  set(19, 6, -2, BlockId.DIAMOND);
  set(19, 6, 2, BlockId.CRAFTING_TABLE);
  set(19, 6, 3, BlockId.CHEST, packMeta(BlockShape.FULL, 3));
  set(16, 6, 2, BlockId.PLANKS, packMeta(BlockShape.SLAB_BOTTOM));
  set(16, 6, 3, BlockId.PLANKS, packMeta(BlockShape.SLAB_BOTTOM));
  set(17, 9, 0, BlockId.LAMP_ON);
  set(17, 9, -2, BlockId.LAMP_ON);
  set(17, 9, 2, BlockId.LAMP_ON);

  placePitchedRoof(14, -4, 20, 4, 9, 'z', BlockId.BRICKS, '#bbf7d0');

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
