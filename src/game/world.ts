import { Mesh, Scene, StandardMaterial, VertexData } from '@babylonjs/core';
import { BLOCKS, BlockId, BlockIdType, TileIndex } from './blocks';
import {
  AABB,
  BlockRotation,
  BlockShape,
  BoxFaceUVs,
  emitCornerRampMesh,
  emitInnerCornerRampMesh,
  emitQuad,
  emitSculptedShapeMesh,
  emitSubBox,
  getDoorBoundsForAlignment,
  getLocalColliders,
  MeshBuffers,
  rotateLocalDir,
  SHAPE_MAP,
  unpackMeta,
  WallAlignment,
} from './shapes';
import { getTileUVBounds } from './textures';

export const CHUNK_SIZE = 16;
export const WORLD_SIZE_Y = 48;
export const RENDER_RADIUS = 4; // 9x9 chunks active around player
export const UNLOAD_RADIUS = 6; // dispose meshes beyond this chunk radius
export const MAX_GEN_PER_FRAME = 2; // throttle terrain generation per frame
export const MAX_MESH_PER_FRAME = 2; // throttle mesh building per frame

const STORAGE_KEY = 'blococraft_infinite_v1';

export interface RaycastHit {
  hit: boolean;
  bx: number;
  by: number;
  bz: number;
  nx: number;
  ny: number;
  nz: number;
  blockId: BlockIdType;
  distance: number;
}

export interface SavedPlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  flyMode: boolean;
}

interface ChunkData {
  cx: number;
  cz: number;
  key: string;
  blocks: Uint8Array; // 16 * WORLD_SIZE_Y * 16
  meta: Uint8Array; // 16 * WORLD_SIZE_Y * 16 (shape, rotation, door open/half)
  opaqueMesh: Mesh | null;
  cutoutMesh: Mesh | null;
  transparentMesh: Mesh | null;
  dirty: boolean;
}

interface FaceDef {
  dir: [number, number, number];
  shade: number;
  faceType: 'top' | 'bottom' | 'front' | 'side';
  corners: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  aoAxes: [
    [number, number, number],
    [number, number, number],
  ];
  aoSigns: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
}

const FACES: FaceDef[] = [
  // +Y Top
  {
    dir: [0, 1, 0],
    shade: 1.0,
    faceType: 'top',
    corners: [
      [0, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
    aoAxes: [
      [1, 0, 0],
      [0, 0, 1],
    ],
    aoSigns: [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ],
  },
  // -Y Bottom
  {
    dir: [0, -1, 0],
    shade: 0.56,
    faceType: 'bottom',
    corners: [
      [0, 0, 1],
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
    ],
    aoAxes: [
      [1, 0, 0],
      [0, 0, 1],
    ],
    aoSigns: [
      [-1, 1],
      [-1, -1],
      [1, -1],
      [1, 1],
    ],
  },
  // +Z North
  {
    dir: [0, 0, 1],
    shade: 0.86,
    faceType: 'side',
    corners: [
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
      [0, 0, 1],
    ],
    aoAxes: [
      [1, 0, 0],
      [0, 1, 0],
    ],
    aoSigns: [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ],
  },
  // -Z South (Front face toward default spawn camera)
  {
    dir: [0, 0, -1],
    shade: 0.88,
    faceType: 'front',
    corners: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
    aoAxes: [
      [1, 0, 0],
      [0, 1, 0],
    ],
    aoSigns: [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ],
  },
  // +X East
  {
    dir: [1, 0, 0],
    shade: 0.76,
    faceType: 'side',
    corners: [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 0, 1],
    ],
    aoAxes: [
      [0, 0, 1],
      [0, 1, 0],
    ],
    aoSigns: [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ],
  },
  // -X West
  {
    dir: [-1, 0, 0],
    shade: 0.76,
    faceType: 'side',
    corners: [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
      [0, 0, 0],
    ],
    aoAxes: [
      [0, 0, 1],
      [0, 1, 0],
    ],
    aoSigns: [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ],
  },
];

function hash2D(ix: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);

  const v00 = hash2D(ix, iz, seed);
  const v10 = hash2D(ix + 1, iz, seed);
  const v01 = hash2D(ix, iz + 1, seed);
  const v11 = hash2D(ix + 1, iz + 1, seed);

  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fz;
}

function fbm2D(x: number, z: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, z * freq, seed + i * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

export class VoxelWorld {
  private chunks = new Map<string, ChunkData>();
  private deltas = new Map<string, BlockIdType>();
  private metaDeltas = new Map<string, number>();
  private chunkDeltaIndex = new Map<string, string[]>(); // chunkKey -> list of world block keys in deltas
  private chunkMetaIndex = new Map<string, string[]>(); // chunkKey -> list of world block keys in metaDeltas
  private scene: Scene;
  private opaqueMat: StandardMaterial;
  private transparentMat: StandardMaterial;
  private cutoutMat: StandardMaterial;
  private saveTimer: number | null = null;

  public seed: number;
  public modifiedCount = 0;
  public savedPlayer: SavedPlayerState | null = null;
  private pendingPlayerState: SavedPlayerState | null = null;

  constructor(
    scene: Scene,
    opaqueMat: StandardMaterial,
    transparentMat: StandardMaterial,
    cutoutMat: StandardMaterial
  ) {
    this.scene = scene;
    this.opaqueMat = opaqueMat;
    this.transparentMat = transparentMat;
    this.cutoutMat = cutoutMat;
    this.seed = 42197;

    this.loadFromStorage();
  }

  private chunkKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  private blockKey(wx: number, wy: number, wz: number): string {
    return `${wx},${wy},${wz}`;
  }

  private localIdx(lx: number, ly: number, lz: number): number {
    return (ly * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
  }

  public getSurfaceHeightAt(wx: number, wz: number): { height: number; biome: 'plains' | 'forest' | 'desert' | 'hills' } {
    const distFromOrigin = Math.hypot(wx, wz);
    const biomeNoise = fbm2D(wx * 0.008, wz * 0.008, this.seed + 777, 2);
    const hillNoise = fbm2D(wx * 0.022, wz * 0.022, this.seed + 313, 3);
    const detailNoise = fbm2D(wx * 0.065, wz * 0.065, this.seed + 991, 2);

    let biome: 'plains' | 'forest' | 'desert' | 'hills' = 'plains';
    if (distFromOrigin > 26) {
      if (biomeNoise < 0.34) biome = 'desert';
      else if (biomeNoise > 0.66) biome = 'hills';
      else if (biomeNoise > 0.50) biome = 'forest';
    }

    let rawH = 5;
    if (biome === 'plains' || biome === 'forest') {
      rawH = 4.5 + hillNoise * 4.5 + detailNoise * 1.4;
    } else if (biome === 'desert') {
      rawH = 4.2 + hillNoise * 5.2 + detailNoise * 1.2;
    } else {
      // Hills / mountains
      rawH = 6.5 + hillNoise * 13.5 + detailNoise * 2.5;
    }

    // Smooth spawn clearing around (0, 0) so initial area is flat and welcoming
    if (distFromOrigin < 20) {
      const t = smoothstep(Math.max(0, (distFromOrigin - 8) / 12));
      rawH = 5 * (1 - t) + rawH * t;
    }

    const height = Math.max(2, Math.min(WORLD_SIZE_Y - 12, Math.floor(rawH)));
    return { height, biome };
  }

  private generateChunkData(cx: number, cz: number): ChunkData {
    const blocks = new Uint8Array(CHUNK_SIZE * WORLD_SIZE_Y * CHUNK_SIZE);
    const meta = new Uint8Array(CHUNK_SIZE * WORLD_SIZE_Y * CHUNK_SIZE);
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;

    // 1. Base procedural terrain strata
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const wx = startX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wz = startZ + lz;
        const { height, biome } = this.getSurfaceHeightAt(wx, wz);

        blocks[this.localIdx(lx, 0, lz)] = BlockId.BEDROCK;
        for (let y = 1; y <= height; y++) {
          let id: BlockIdType = BlockId.STONE;
          if (y === height) {
            if (biome === 'desert') id = BlockId.SAND;
            else if (biome === 'hills' && y >= 15) id = BlockId.SNOW;
            else if (biome === 'hills' && y >= 13) id = BlockId.STONE;
            else id = BlockId.GRASS;
          } else if (y >= height - 2) {
            id = biome === 'desert' ? BlockId.SAND : BlockId.DIRT;
          }
          blocks[this.localIdx(lx, y, lz)] = id;
        }
      }
    }

    // 2. Deterministic trees across 8x8 grid cells overlapping this chunk (handles cross-chunk canopies)
    const TREE_CELL = 8;
    const minGx = Math.floor((startX - 3) / TREE_CELL);
    const maxGx = Math.floor((startX + CHUNK_SIZE + 2) / TREE_CELL);
    const minGz = Math.floor((startZ - 3) / TREE_CELL);
    const maxGz = Math.floor((startZ + CHUNK_SIZE + 2) / TREE_CELL);

    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const r = hash2D(gx, gz, this.seed + 555);
        const cellCenterX = gx * TREE_CELL + 4;
        const cellCenterZ = gz * TREE_CELL + 4;
        const { biome } = this.getSurfaceHeightAt(cellCenterX, cellCenterZ);

        if (biome === 'desert') continue;
        const threshold = biome === 'forest' ? 0.58 : biome === 'plains' ? 0.24 : 0.14;
        if (r > threshold) continue;

        const tx = gx * TREE_CELL + 2 + Math.floor(hash2D(gx, gz, this.seed + 11) * 4);
        const tz = gz * TREE_CELL + 2 + Math.floor(hash2D(gx, gz, this.seed + 22) * 4);

        // Keep exact spawn point clear
        if (Math.hypot(tx, tz) < 5) continue;

        const surf = this.getSurfaceHeightAt(tx, tz);
        if (surf.biome === 'desert' || surf.height >= 13) continue;

        const baseY = surf.height + 1;
        const trunkH = 4 + Math.floor(hash2D(gx, gz, this.seed + 33) * 2);

        const setIfInChunk = (wx: number, wy: number, wz: number, id: BlockIdType, onlyAir = false) => {
          if (wy < 1 || wy >= WORLD_SIZE_Y) return;
          const lx = wx - startX;
          const lz = wz - startZ;
          if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return;
          const idx = this.localIdx(lx, wy, lz);
          if (onlyAir && blocks[idx] !== BlockId.AIR) return;
          blocks[idx] = id;
        };

        for (let dy = 0; dy < trunkH; dy++) {
          setIfInChunk(tx, baseY + dy, tz, BlockId.LOG);
        }

        const topY = baseY + trunkH;
        for (let dy = -2; dy <= 1; dy++) {
          const rad = dy <= -1 ? 2 : 1;
          for (let dx = -rad; dx <= rad; dx++) {
            for (let dz = -rad; dz <= rad; dz++) {
              if (dx === 0 && dz === 0 && dy < 0) continue;
              if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) {
                if (dy === -1 || hash2D(tx + dx, tz + dz, this.seed + 71) > 0.45) continue;
              }
              if (dy === 1 && Math.abs(dx) === 1 && Math.abs(dz) === 1) continue;
              setIfInChunk(tx + dx, topY + dy, tz + dz, BlockId.LEAVES, true);
            }
          }
        }
      }
    }

    // 3. Apply saved player deltas & custom shape metadata for this chunk
    const cKey = this.chunkKey(cx, cz);
    const deltaKeys = this.chunkDeltaIndex.get(cKey);
    if (deltaKeys) {
      for (const bKey of deltaKeys) {
        const blockId = this.deltas.get(bKey);
        if (blockId === undefined) continue;
        const [wxStr, wyStr, wzStr] = bKey.split(',');
        const wx = Number(wxStr);
        const wy = Number(wyStr);
        const wz = Number(wzStr);
        if (wy >= 0 && wy < WORLD_SIZE_Y) {
          blocks[this.localIdx(wx - startX, wy, wz - startZ)] = blockId;
        }
      }
    }

    const metaKeys = this.chunkMetaIndex.get(cKey);
    if (metaKeys) {
      for (const bKey of metaKeys) {
        const mVal = this.metaDeltas.get(bKey);
        if (mVal === undefined) continue;
        const [wxStr, wyStr, wzStr] = bKey.split(',');
        const wx = Number(wxStr);
        const wy = Number(wyStr);
        const wz = Number(wzStr);
        if (wy >= 0 && wy < WORLD_SIZE_Y) {
          meta[this.localIdx(wx - startX, wy, wz - startZ)] = mVal;
        }
      }
    }

    return {
      cx,
      cz,
      key: cKey,
      blocks,
      meta,
      opaqueMesh: null,
      cutoutMesh: null,
      transparentMesh: null,
      dirty: true,
    };
  }

  private getOrCreateChunk(cx: number, cz: number): ChunkData {
    const key = this.chunkKey(cx, cz);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = this.generateChunkData(cx, cz);
      this.chunks.set(key, chunk);
    }
    return chunk;
  }

  public ensureInitialChunksAround(wx: number, wz: number): void {
    const pcx = Math.floor(wx / CHUNK_SIZE);
    const pcz = Math.floor(wz / CHUNK_SIZE);
    // Generate immediate 3x3 around spawn so player never falls before first frame
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        this.getOrCreateChunk(pcx + dx, pcz + dz);
      }
    }
    // Mesh immediate center chunks synchronously on boot
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const c = this.chunks.get(this.chunkKey(pcx + dx, pcz + dz));
        if (c && c.dirty) {
          this.rebuildChunkMesh(c);
        }
      }
    }
  }

  /**
   * Streams chunks incrementally around the player without stalling frames.
   */
  public updateStreaming(playerX: number, playerZ: number): void {
    const pcx = Math.floor(playerX / CHUNK_SIZE);
    const pcz = Math.floor(playerZ / CHUNK_SIZE);

    // 1. Unload distant chunks
    for (const [key, chunk] of this.chunks) {
      const dist = Math.max(Math.abs(chunk.cx - pcx), Math.abs(chunk.cz - pcz));
      if (dist > UNLOAD_RADIUS) {
        chunk.opaqueMesh?.dispose();
        chunk.cutoutMesh?.dispose();
        chunk.transparentMesh?.dispose();
        this.chunks.delete(key);
      }
    }

    // 2. Collect missing chunks within RENDER_RADIUS + 1 (need +1 data for accurate chunk edge culling)
    const missing: { cx: number; cz: number; distSq: number }[] = [];
    for (let dx = -RENDER_RADIUS - 1; dx <= RENDER_RADIUS + 1; dx++) {
      for (let dz = -RENDER_RADIUS - 1; dz <= RENDER_RADIUS + 1; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = this.chunkKey(cx, cz);
        if (!this.chunks.has(key)) {
          missing.push({ cx, cz, distSq: dx * dx + dz * dz });
        }
      }
    }

    if (missing.length > 0) {
      missing.sort((a, b) => a.distSq - b.distSq);
      const count = Math.min(MAX_GEN_PER_FRAME, missing.length);
      for (let i = 0; i < count; i++) {
        const { cx, cz } = missing[i];
        const chunk = this.generateChunkData(cx, cz);
        this.chunks.set(chunk.key, chunk);
        // Mark adjacent already-loaded chunks dirty so boundary faces update cleanly
        const neighbors = [
          [cx - 1, cz],
          [cx + 1, cz],
          [cx, cz - 1],
          [cx, cz + 1],
        ];
        for (const [nx, nz] of neighbors) {
          const nChunk = this.chunks.get(this.chunkKey(nx, nz));
          if (nChunk) nChunk.dirty = true;
        }
      }
    }

    // 3. Rebuild closest dirty meshes within RENDER_RADIUS (budgeted per frame)
    const toMesh: { chunk: ChunkData; distSq: number }[] = [];
    for (const chunk of this.chunks.values()) {
      if (!chunk.dirty) continue;
      const dx = chunk.cx - pcx;
      const dz = chunk.cz - pcz;
      if (Math.abs(dx) <= RENDER_RADIUS && Math.abs(dz) <= RENDER_RADIUS) {
        toMesh.push({ chunk, distSq: dx * dx + dz * dz });
      }
    }

    if (toMesh.length > 0) {
      toMesh.sort((a, b) => a.distSq - b.distSq);
      const count = Math.min(MAX_MESH_PER_FRAME, toMesh.length);
      for (let i = 0; i < count; i++) {
        this.rebuildChunkMesh(toMesh[i].chunk);
      }
    }
  }

  public getBlock(wx: number, wy: number, wz: number): BlockIdType {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return BlockId.AIR;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) return BlockId.AIR;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return chunk.blocks[this.localIdx(lx, wy, lz)] as BlockIdType;
  }

  public getBlockMeta(wx: number, wy: number, wz: number): number {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return 0;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) return 0;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return chunk.meta[this.localIdx(lx, wy, lz)] ?? 0;
  }

  public isOpaqueOccluder(wx: number, wy: number, wz: number): boolean {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return false;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) return false;
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const idx = this.localIdx(lx, wy, lz);
    const id = chunk.blocks[idx] as BlockIdType;
    if (id === BlockId.AIR) return false;
    const def = BLOCKS[id];
    if (def.transparent || def.specialShape) return false;
    const { shape } = unpackMeta(chunk.meta[idx] ?? 0);
    return shape === BlockShape.FULL;
  }

  public isSolid(wx: number, wy: number, wz: number): boolean {
    const id = this.getBlock(wx, wy, wz);
    if (id === BlockId.AIR) return false;
    return BLOCKS[id].solid;
  }

  public getBlockState(
    wx: number,
    wy: number,
    wz: number
  ): { id: BlockIdType; shape: typeof BlockShape[keyof typeof BlockShape]; rot: BlockRotation; open: boolean; topHalf: boolean } {
    if (wy < 0 || wy >= WORLD_SIZE_Y) {
      return { id: BlockId.AIR, shape: BlockShape.FULL, rot: 0, open: false, topHalf: false };
    }
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) {
      return { id: BlockId.AIR, shape: BlockShape.FULL, rot: 0, open: false, topHalf: false };
    }
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const idx = this.localIdx(lx, wy, lz);
    const id = chunk.blocks[idx] as BlockIdType;
    const meta = unpackMeta(chunk.meta[idx] ?? 0);
    return { id, ...meta };
  }

  private isWallConnectable(wx: number, wy: number, wz: number): boolean {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return false;
    const def = BLOCKS[st.id];
    if (!def.solid) return false;
    if (def.specialShape === 'door' || def.specialShape === 'window') return true;
    if (
      st.shape === BlockShape.WALL_CENTER ||
      st.shape === BlockShape.WALL_EDGE ||
      st.shape === BlockShape.PILLAR
    ) {
      return true;
    }
    return st.shape === BlockShape.FULL && !def.transparent;
  }

  private getWallCenterConnections(
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation
  ): { posX: boolean; negX: boolean; posZ: boolean; negZ: boolean } {
    let posX = this.isWallConnectable(wx + 1, wy, wz);
    let negX = this.isWallConnectable(wx - 1, wy, wz);
    let posZ = this.isWallConnectable(wx, wy, wz + 1);
    let negZ = this.isWallConnectable(wx, wy, wz - 1);

    const count = (posX ? 1 : 0) + (negX ? 1 : 0) + (posZ ? 1 : 0) + (negZ ? 1 : 0);
    if (count === 0) {
      if (rot % 2 === 0) {
        posX = true;
        negX = true;
      } else {
        posZ = true;
        negZ = true;
      }
    } else if (count === 1) {
      // Extend single straight wall cleanly to block edge along its axis
      if (posX) negX = true;
      else if (negX) posX = true;
      else if (posZ) negZ = true;
      else if (negZ) posZ = true;
    }

    return { posX, negX, posZ, negZ };
  }

  public getWallAlignmentForOpening(
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    isDoor: boolean,
    topHalf: boolean
  ): WallAlignment {
    const checkY = isDoor && topHalf && wy > 0 ? wy - 1 : wy;
    const [dxR, , dzR] = rotateLocalDir(1, 0, 0, rot);
    const [dxL, , dzL] = rotateLocalDir(-1, 0, 0, rot);
    const stepRX = Math.round(dxR);
    const stepRZ = Math.round(dzR);
    const stepLX = Math.round(dxL);
    const stepLZ = Math.round(dzL);

    const alignFromWallState = (st: { id: BlockIdType; shape: typeof BlockShape[keyof typeof BlockShape]; rot: BlockRotation }): WallAlignment | null => {
      if (st.id === BlockId.AIR) return null;
      if (st.shape === BlockShape.WALL_EDGE) {
        if (st.rot === rot) return 'front';
        if (st.rot === ((rot + 2) % 4)) return 'back';
      }
      if (st.shape === BlockShape.WALL_CENTER) {
        return 'center';
      }
      return null;
    };

    // 1. Direct horizontal wall neighbors along opening span (±localX)
    for (const [sx, sz] of [
      [wx + stepRX, wz + stepRZ],
      [wx + stepLX, wz + stepLZ],
    ]) {
      const aligned = alignFromWallState(this.getBlockState(sx, checkY, sz));
      if (aligned) return aligned;
    }

    // 2. Vertical wall neighbors directly above/below (window sitting on top of or under a WALL_EDGE wall)
    const yCandidates = isDoor ? [checkY - 1, checkY + 2, checkY + 1] : [checkY - 1, checkY + 1, checkY - 2];
    for (const cy of yCandidates) {
      if (!this.inYBounds(cy)) continue;
      const aligned = alignFromWallState(this.getBlockState(wx, cy, wz));
      if (aligned) return aligned;
    }

    // 3. Walk across connected multi-pane windows/doors along ±localX (e.g. 2-wide or 3-wide window)
    for (const [sxStep, szStep] of [
      [stepRX, stepRZ],
      [stepLX, stepLZ],
    ]) {
      for (let dist = 1; dist <= 4; dist++) {
        const cx = wx + sxStep * dist;
        const cz = wz + szStep * dist;
        const st = this.getBlockState(cx, checkY, cz);
        if (st.id === BlockId.AIR) break;
        const aligned = alignFromWallState(st);
        if (aligned) return aligned;
        const sDef = BLOCKS[st.id];
        if (sDef.specialShape !== 'window' && sDef.specialShape !== 'door') break;
        for (const cy of yCandidates) {
          if (!this.inYBounds(cy)) continue;
          const vAligned = alignFromWallState(this.getBlockState(cx, cy, cz));
          if (vAligned) return vAligned;
        }
      }
    }

    return 'center';
  }

  private getOpeningBand(
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    isDoor: boolean,
    topHalf: boolean
  ): { axis: 'Z' | 'X'; band: 'S' | 'N' | 'W' | 'E' | 'C' } {
    const alignment = this.getWallAlignmentForOpening(wx, wy, wz, rot, isDoor, topHalf);
    if (rot === 0) {
      return { axis: 'Z', band: alignment === 'front' ? 'S' : alignment === 'back' ? 'N' : 'C' };
    }
    if (rot === 2) {
      return { axis: 'Z', band: alignment === 'front' ? 'N' : alignment === 'back' ? 'S' : 'C' };
    }
    if (rot === 1) {
      return { axis: 'X', band: alignment === 'front' ? 'W' : alignment === 'back' ? 'E' : 'C' };
    }
    return { axis: 'X', band: alignment === 'front' ? 'E' : alignment === 'back' ? 'W' : 'C' };
  }

  private getNeighborZBand(wx: number, wy: number, wz: number): 'S' | 'N' | 'C' | 'FULL' | null {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return null;
    const def = BLOCKS[st.id];
    if (!def.solid) return null;
    if (st.shape === BlockShape.WALL_EDGE) {
      if (st.rot === 0) return 'S';
      if (st.rot === 2) return 'N';
      return null;
    }
    if (def.specialShape === 'door' || def.specialShape === 'window') {
      const ob = this.getOpeningBand(wx, wy, wz, st.rot, def.specialShape === 'door', st.topHalf);
      if (ob.axis === 'Z') return ob.band as 'S' | 'N' | 'C';
      return null;
    }
    if (st.shape === BlockShape.WALL_CENTER || st.shape === BlockShape.PILLAR) {
      return 'C';
    }
    if (st.shape === BlockShape.FULL && !def.transparent) return 'FULL';
    return null;
  }

  private getNeighborXBand(wx: number, wy: number, wz: number): 'W' | 'E' | 'C' | 'FULL' | null {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return null;
    const def = BLOCKS[st.id];
    if (!def.solid) return null;
    if (st.shape === BlockShape.WALL_EDGE) {
      if (st.rot === 1) return 'W';
      if (st.rot === 3) return 'E';
      return null;
    }
    if (def.specialShape === 'door' || def.specialShape === 'window') {
      const ob = this.getOpeningBand(wx, wy, wz, st.rot, def.specialShape === 'door', st.topHalf);
      if (ob.axis === 'X') return ob.band as 'W' | 'E' | 'C';
      return null;
    }
    if (st.shape === BlockShape.WALL_CENTER || st.shape === BlockShape.PILLAR) {
      return 'C';
    }
    if (st.shape === BlockShape.FULL && !def.transparent) return 'FULL';
    return null;
  }

  /**
   * Computes exact world-aligned [x0, z0, x1, z1] sub-boxes inside [0..1] for WALL_EDGE
   * so all 90° outer/inner square corners, T-junctions, and center-wall transitions seal flush.
   */
  private getWallEdgeRects(
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation
  ): [number, number, number, number][] {
    const T = 0.24;
    const C = 0.76;
    const e = this.getNeighborZBand(wx + 1, wy, wz);
    const w = this.getNeighborZBand(wx - 1, wy, wz);
    const n = this.getNeighborXBand(wx, wy, wz + 1);
    const s = this.getNeighborXBand(wx, wy, wz - 1);

    const hasS = (b: string | null) => b === 'S' || b === 'FULL';
    const hasN = (b: string | null) => b === 'N' || b === 'FULL';
    const hasW = (b: string | null) => b === 'W' || b === 'FULL';
    const hasE = (b: string | null) => b === 'E' || b === 'FULL';

    // 1. Clean 2-way L-corner detection (prevents 0.76m overhangs and seals any rotation)
    if (e === 'S' && !w && n === 'E' && !s) return [[C, 0, 1, 1]];
    if (e === 'S' && !w && !n && s === 'E') return [[C, 0, 1, T]];
    if (w === 'S' && !e && n === 'W' && !s) return [[0, 0, T, 1]];
    if (w === 'S' && !e && !n && s === 'W') return [[0, 0, T, T]];
    if (e === 'N' && !w && n === 'E' && !s) return [[C, C, 1, 1]];
    if (e === 'N' && !w && !n && s === 'E') return [[C, 0, 1, 1]];
    if (w === 'N' && !e && n === 'W' && !s) return [[0, C, T, 1]];
    if (w === 'N' && !e && !n && s === 'W') return [[0, 0, T, 1]];

    // Outer wrap-around L-corners where two perpendicular walls meet on the outer edge of this block
    if (e === 'S' && !w && n === 'W' && !s) return [[0, 0, 1, T], [0, T, T, 1]];
    if (w === 'S' && !e && n === 'E' && !s) return [[0, 0, 1, T], [C, T, 1, 1]];
    if (e === 'N' && !w && s === 'W' && !n) return [[0, C, 1, 1], [0, 0, T, C]];
    if (w === 'N' && !e && s === 'E' && !n) return [[0, C, 1, 1], [C, 0, 1, C]];

    const rects: [number, number, number, number][] = [];

    if (rot === 0) {
      // Base South strip (z: 0..T)
      rects.push([0, 0, 1, T]);
      if (hasW(n) || hasN(w)) rects.push([0, T, T, 1]);
      if (hasE(n) || hasN(e)) rects.push([C, T, 1, 1]);
      if (n === 'C') rects.push([0.37, T, 0.63, 1]);
      if (w === 'C') rects.push([0, T, 0.24, 0.63]);
      if (e === 'C') rects.push([0.76, T, 1, 0.63]);
      // Seal outer corner notch when corner voxel (wx±1, wz) is AIR and diagonal (wx±1, wz-1) has perpendicular wall
      if (
        this.getBlock(wx + 1, wy, wz) === BlockId.AIR &&
        this.getNeighborXBand(wx + 1, wy, wz - 1) === 'W'
      ) {
        rects.push([1.0, 0, 1 + T, T]);
      }
      if (
        this.getBlock(wx - 1, wy, wz) === BlockId.AIR &&
        this.getNeighborXBand(wx - 1, wy, wz - 1) === 'E'
      ) {
        rects.push([-T, 0, 0, T]);
      }
    } else if (rot === 2) {
      // Base North strip (z: C..1)
      rects.push([0, C, 1, 1]);
      if (hasW(s) || hasS(w)) rects.push([0, 0, T, C]);
      if (hasE(s) || hasS(e)) rects.push([C, 0, 1, C]);
      if (s === 'C') rects.push([0.37, 0, 0.63, C]);
      if (w === 'C') rects.push([0, 0.37, 0.24, C]);
      if (e === 'C') rects.push([0.76, 0.37, 1, C]);
      // Seal outer corner notch when corner voxel (wx±1, wz) is AIR and diagonal (wx±1, wz+1) has perpendicular wall
      if (
        this.getBlock(wx + 1, wy, wz) === BlockId.AIR &&
        this.getNeighborXBand(wx + 1, wy, wz + 1) === 'W'
      ) {
        rects.push([1.0, C, 1 + T, 1]);
      }
      if (
        this.getBlock(wx - 1, wy, wz) === BlockId.AIR &&
        this.getNeighborXBand(wx - 1, wy, wz + 1) === 'E'
      ) {
        rects.push([-T, C, 0, 1]);
      }
    } else if (rot === 1) {
      // Base West strip (x: 0..T)
      rects.push([0, 0, T, 1]);
      if (hasS(e) || hasE(s)) rects.push([T, 0, 1, T]);
      if (hasN(e) || hasE(n)) rects.push([T, C, 1, 1]);
      if (e === 'C') rects.push([T, 0.37, 1, 0.63]);
      if (s === 'C') rects.push([T, 0, 0.63, 0.24]);
      if (n === 'C') rects.push([T, 0.76, 0.63, 1]);
    } else {
      // Base East strip (x: C..1)
      rects.push([C, 0, 1, 1]);
      if (hasS(w) || hasW(s)) rects.push([0, 0, C, T]);
      if (hasN(w) || hasW(n)) rects.push([0, C, C, 1]);
      if (w === 'C') rects.push([0, 0.37, C, 0.63]);
      if (s === 'C') rects.push([0.37, 0, C, 0.24]);
      if (n === 'C') rects.push([0.37, 0.76, C, 1]);
    }

    return rects;
  }

  public getBlockColliders(wx: number, wy: number, wz: number): AABB[] {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return [];
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) return [];
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const idx = this.localIdx(lx, wy, lz);
    const id = chunk.blocks[idx] as BlockIdType;
    if (id === BlockId.AIR) return [];
    const def = BLOCKS[id];
    if (!def.solid) return [];

    const metaVal = chunk.meta[idx] ?? 0;
    const { shape, rot, open, topHalf } = unpackMeta(metaVal);
    if (shape === BlockShape.FULL && !def.specialShape) {
      return [{ minX: wx, minY: wy, minZ: wz, maxX: wx + 1, maxY: wy + 1, maxZ: wz + 1 }];
    }

    if (def.specialShape === 'door' || def.specialShape === 'window') {
      const wallAlignment = this.getWallAlignmentForOpening(
        wx,
        wy,
        wz,
        rot,
        def.specialShape === 'door',
        topHalf
      );
      const locals = getLocalColliders(shape, rot, def.specialShape, open, wallAlignment);
      return locals.map((b) => ({
        minX: wx + b.minX,
        minY: wy + b.minY,
        minZ: wz + b.minZ,
        maxX: wx + b.maxX,
        maxY: wy + b.maxY,
        maxZ: wz + b.maxZ,
      }));
    }

    if (shape === BlockShape.WALL_CENTER) {
      const conn = this.getWallCenterConnections(wx, wy, wz, rot);
      const boxes: AABB[] = [
        { minX: wx + 0.37, minY: wy, minZ: wz + 0.37, maxX: wx + 0.63, maxY: wy + 1, maxZ: wz + 0.63 },
      ];
      if (conn.negX) boxes.push({ minX: wx, minY: wy, minZ: wz + 0.37, maxX: wx + 0.37, maxY: wy + 1, maxZ: wz + 0.63 });
      if (conn.posX) boxes.push({ minX: wx + 0.63, minY: wy, minZ: wz + 0.37, maxX: wx + 1, maxY: wy + 1, maxZ: wz + 0.63 });
      if (conn.negZ) boxes.push({ minX: wx + 0.37, minY: wy, minZ: wz, maxX: wx + 0.63, maxY: wy + 1, maxZ: wz + 0.37 });
      if (conn.posZ) boxes.push({ minX: wx + 0.37, minY: wy, minZ: wz + 0.63, maxX: wx + 0.63, maxY: wy + 1, maxZ: wz + 1 });
      return boxes;
    }

    if (shape === BlockShape.WALL_EDGE) {
      const rects = this.getWallEdgeRects(wx, wy, wz, rot);
      return rects.map(([x0, z0, x1, z1]) => ({
        minX: wx + x0,
        minY: wy,
        minZ: wz + z0,
        maxX: wx + x1,
        maxY: wy + 1,
        maxZ: wz + z1,
      }));
    }

    const locals = getLocalColliders(shape, rot, def.specialShape, open);
    return locals.map((b) => ({
      minX: wx + b.minX,
      minY: wy + b.minY,
      minZ: wz + b.minZ,
      maxX: wx + b.maxX,
      maxY: wy + b.maxY,
      maxZ: wz + b.maxZ,
    }));
  }

  public inYBounds(wy: number): boolean {
    return wy >= 0 && wy < WORLD_SIZE_Y;
  }

  private recordMetaDelta(chunk: ChunkData, wx: number, wy: number, wz: number, metaVal: number): void {
    const bKey = this.blockKey(wx, wy, wz);
    if (metaVal === 0) {
      this.metaDeltas.delete(bKey);
    } else {
      if (!this.metaDeltas.has(bKey)) {
        const list = this.chunkMetaIndex.get(chunk.key) ?? [];
        list.push(bKey);
        this.chunkMetaIndex.set(chunk.key, list);
      }
      this.metaDeltas.set(bKey, metaVal);
    }
  }

  private rebuildAffectedNeighbors(chunk: ChunkData, cx: number, cz: number, lx: number, lz: number): void {
    this.rebuildChunkMesh(chunk);
    const dx = lx === 0 ? -1 : lx === CHUNK_SIZE - 1 ? 1 : 0;
    const dz = lz === 0 ? -1 : lz === CHUNK_SIZE - 1 ? 1 : 0;
    if (dx !== 0) {
      const n = this.chunks.get(this.chunkKey(cx + dx, cz));
      if (n) this.rebuildChunkMesh(n);
    }
    if (dz !== 0) {
      const n = this.chunks.get(this.chunkKey(cx, cz + dz));
      if (n) this.rebuildChunkMesh(n);
    }
    if (dx !== 0 && dz !== 0) {
      const n = this.chunks.get(this.chunkKey(cx + dx, cz + dz));
      if (n) this.rebuildChunkMesh(n);
    }
  }

  public setBlockAndUpdate(wx: number, wy: number, wz: number, id: BlockIdType, metaVal = 0): boolean {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return false;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.getOrCreateChunk(cx, cz);

    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const idx = this.localIdx(lx, wy, lz);
    const current = chunk.blocks[idx] as BlockIdType;
    const currentMeta = chunk.meta[idx] ?? 0;

    if (current === id && currentMeta === metaVal) return false;
    if (id === BlockId.AIR && !BLOCKS[current].breakable) return false;

    const finalMeta = id === BlockId.AIR ? 0 : metaVal;
    chunk.blocks[idx] = id;
    chunk.meta[idx] = finalMeta;

    // Record delta for infinite persistence
    const bKey = this.blockKey(wx, wy, wz);
    if (!this.deltas.has(bKey)) {
      const list = this.chunkDeltaIndex.get(chunk.key) ?? [];
      list.push(bKey);
      this.chunkDeltaIndex.set(chunk.key, list);
    }
    this.deltas.set(bKey, id);
    this.recordMetaDelta(chunk, wx, wy, wz, finalMeta);
    this.modifiedCount = this.deltas.size + this.metaDeltas.size;

    this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    this.scheduleSave();
    return true;
  }

  public setBlockMetaAndUpdate(wx: number, wy: number, wz: number, metaVal: number): boolean {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return false;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.getOrCreateChunk(cx, cz);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const idx = this.localIdx(lx, wy, lz);
    if (chunk.blocks[idx] === BlockId.AIR) return false;
    if (chunk.meta[idx] === metaVal) return false;

    chunk.meta[idx] = metaVal;
    this.recordMetaDelta(chunk, wx, wy, wz, metaVal);
    this.modifiedCount = this.deltas.size + this.metaDeltas.size;

    this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    this.scheduleSave();
    return true;
  }

  public setBlocksBatch(
    edits: { wx: number; wy: number; wz: number; id: BlockIdType }[]
  ): { wx: number; wy: number; wz: number; prevId: BlockIdType }[] {
    const applied: { wx: number; wy: number; wz: number; prevId: BlockIdType }[] = [];
    const dirtyChunks = new Set<ChunkData>();

    for (const edit of edits) {
      const { wx, wy, wz, id } = edit;
      if (wy < 0 || wy >= WORLD_SIZE_Y) continue;
      const cx = Math.floor(wx / CHUNK_SIZE);
      const cz = Math.floor(wz / CHUNK_SIZE);
      const chunk = this.getOrCreateChunk(cx, cz);

      const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const idx = this.localIdx(lx, wy, lz);
      const current = chunk.blocks[idx] as BlockIdType;

      if (current === id) continue;
      if (id === BlockId.AIR && !BLOCKS[current].breakable) continue;

      chunk.blocks[idx] = id;
      chunk.meta[idx] = 0;
      applied.push({ wx, wy, wz, prevId: current });

      const bKey = this.blockKey(wx, wy, wz);
      if (!this.deltas.has(bKey)) {
        const list = this.chunkDeltaIndex.get(chunk.key) ?? [];
        list.push(bKey);
        this.chunkDeltaIndex.set(chunk.key, list);
      }
      this.deltas.set(bKey, id);
      this.metaDeltas.delete(bKey);

      dirtyChunks.add(chunk);
      if (lx === 0) {
        const n = this.chunks.get(this.chunkKey(cx - 1, cz));
        if (n) dirtyChunks.add(n);
      } else if (lx === CHUNK_SIZE - 1) {
        const n = this.chunks.get(this.chunkKey(cx + 1, cz));
        if (n) dirtyChunks.add(n);
      }
      if (lz === 0) {
        const n = this.chunks.get(this.chunkKey(cx, cz - 1));
        if (n) dirtyChunks.add(n);
      } else if (lz === CHUNK_SIZE - 1) {
        const n = this.chunks.get(this.chunkKey(cx, cz + 1));
        if (n) dirtyChunks.add(n);
      }
    }

    if (applied.length > 0) {
      this.modifiedCount = this.deltas.size + this.metaDeltas.size;
      for (const c of dirtyChunks) {
        this.rebuildChunkMesh(c);
      }
      this.scheduleSave();
    }

    return applied;
  }

  private vertexAO(side1: boolean, side2: boolean, corner: boolean): number {
    if (side1 && side2) return 0.62;
    const count = (side1 ? 1 : 0) + (side2 ? 1 : 0) + (corner ? 1 : 0);
    if (count === 0) return 1.0;
    if (count === 1) return 0.87;
    return 0.74;
  }

  private rebuildChunkMesh(chunk: ChunkData): void {
    chunk.dirty = false;
    chunk.opaqueMesh?.dispose();
    chunk.opaqueMesh = null;
    chunk.cutoutMesh?.dispose();
    chunk.cutoutMesh = null;
    chunk.transparentMesh?.dispose();
    chunk.transparentMesh = null;

    const opPos: number[] = [];
    const opNorm: number[] = [];
    const opUv: number[] = [];
    const opCol: number[] = [];
    const opIdx: number[] = [];

    const cuPos: number[] = [];
    const cuNorm: number[] = [];
    const cuUv: number[] = [];
    const cuCol: number[] = [];
    const cuIdx: number[] = [];

    const trPos: number[] = [];
    const trNorm: number[] = [];
    const trUv: number[] = [];
    const trCol: number[] = [];
    const trIdx: number[] = [];

    const opBuf: MeshBuffers = { pos: opPos, norm: opNorm, uv: opUv, col: opCol, idx: opIdx };
    const cuBuf: MeshBuffers = { pos: cuPos, norm: cuNorm, uv: cuUv, col: cuCol, idx: cuIdx };
    const trBuf: MeshBuffers = { pos: trPos, norm: trNorm, uv: trUv, col: trCol, idx: trIdx };

    const startX = chunk.cx * CHUNK_SIZE;
    const startZ = chunk.cz * CHUNK_SIZE;

    const woodFaces = this.makeUniformFaces(TileIndex.PLANKS);

    for (let y = 0; y < WORLD_SIZE_Y; y++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = startX + lx;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          const wz = startZ + lz;
          const cellIdx = this.localIdx(lx, y, lz);
          const blockId = chunk.blocks[cellIdx] as BlockIdType;
          if (blockId === BlockId.AIR) continue;

          const def = BLOCKS[blockId];
          const metaVal = chunk.meta[cellIdx] ?? 0;
          const { shape, rot, open, topHalf } = unpackMeta(metaVal);

          // Special Realistic 3D Doors (auto-aligned to adjacent thin or full walls)
          if (def.specialShape === 'door') {
            const alignment = this.getWallAlignmentForOpening(wx, y, wz, rot, true, topHalf);
            this.emitRealisticDoor(opBuf, trBuf, wx, y, wz, blockId, rot, open, topHalf, alignment);
            continue;
          }

          // Special Realistic 3D Window (auto-aligned to adjacent thin or full walls)
          if (def.specialShape === 'window') {
            const alignment = this.getWallAlignmentForOpening(wx, y, wz, rot, false, false);
            this.emitRealisticWindow(opBuf, trBuf, wx, y, wz, rot, alignment);
            continue;
          }

          const isCutout = Boolean(def.alphaCutout);
          const isTrans = def.transparent && !isCutout;
          const targetBuf = isCutout ? cuBuf : isTrans ? trBuf : opBuf;

          // Custom Architectural Sculpted Shapes (auto-connecting corners, walls, roofs & timber trims)
          if (shape !== BlockShape.FULL) {
            const faces: BoxFaceUVs = {
              top: getTileUVBounds(def.faces.top),
              bottom: getTileUVBounds(def.faces.bottom),
              front: getTileUVBounds(def.faces.front ?? def.faces.side),
              side: getTileUVBounds(def.faces.side),
            };
            if (shape === BlockShape.WALL_CENTER) {
              this.emitAutoWallCenter(targetBuf, wx, y, wz, rot, faces, def.emissive);
            } else if (shape === BlockShape.WALL_EDGE) {
              this.emitAutoWallEdge(targetBuf, wx, y, wz, rot, faces, def.emissive);
            } else if (
              shape === BlockShape.RAMP ||
              shape === BlockShape.ROOF_TIMBER ||
              shape === BlockShape.STAIRS
            ) {
              this.emitAutoRoofOrStair(targetBuf, wx, y, wz, shape, rot, faces, woodFaces, def.emissive);
            } else {
              emitSculptedShapeMesh(targetBuf, wx, y, wz, shape, rot, faces, woodFaces, def.emissive);
            }
            continue;
          }

          const pos = targetBuf.pos;
          const norm = targetBuf.norm;
          const uv = targetBuf.uv;
          const col = targetBuf.col;
          const idx = targetBuf.idx;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = wx + face.dir[0];
            const ny = y + face.dir[1];
            const nz = wz + face.dir[2];

            // Fast in-chunk lookup when inside chunk, fallback to world lookup at boundaries
            const nlx = lx + face.dir[0];
            const nlz = lz + face.dir[2];
            let neighborId: BlockIdType;
            let neighborMeta = 0;
            if (ny < 0 || ny >= WORLD_SIZE_Y) {
              neighborId = BlockId.AIR;
            } else if (nlx >= 0 && nlx < CHUNK_SIZE && nlz >= 0 && nlz < CHUNK_SIZE) {
              const nIdx = this.localIdx(nlx, ny, nlz);
              neighborId = chunk.blocks[nIdx] as BlockIdType;
              neighborMeta = chunk.meta[nIdx] ?? 0;
            } else {
              neighborId = this.getBlock(nx, ny, nz);
              neighborMeta = this.getBlockMeta(nx, ny, nz);
            }

            if (neighborId !== BlockId.AIR) {
              const neighborDef = BLOCKS[neighborId];
              const neighborShape = unpackMeta(neighborMeta).shape;
              const neighborIsFullOpaque =
                !neighborDef.transparent && !neighborDef.specialShape && neighborShape === BlockShape.FULL;
              if (neighborIsFullOpaque) continue;
              // Cull internal faces only between adjacent full-cube translucent glass blocks
              if (isTrans && neighborId === blockId && neighborShape === BlockShape.FULL) continue;
            }

            const tileIdx =
              face.faceType === 'top'
                ? def.faces.top
                : face.faceType === 'bottom'
                  ? def.faces.bottom
                  : face.faceType === 'front'
                    ? (def.faces.front ?? def.faces.side)
                    : def.faces.side;
            const [u0, v0, u1, v1] = getTileUVBounds(tileIdx);

            const baseVertex = pos.length / 3;
            const aoVals: number[] = [1, 1, 1, 1];

            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              pos.push(wx + corner[0], y + corner[1], wz + corner[2]);
              norm.push(face.dir[0], face.dir[1], face.dir[2]);

              let ao = 1.0;
              if (!def.emissive && !isTrans) {
                const [sx, sy] = face.aoSigns[c];
                const uAx = face.aoAxes[0];
                const vAx = face.aoAxes[1];
                const s1 = this.isOpaqueOccluder(nx + uAx[0] * sx, ny + uAx[1] * sx, nz + uAx[2] * sx);
                const s2 = this.isOpaqueOccluder(nx + vAx[0] * sy, ny + vAx[1] * sy, nz + vAx[2] * sy);
                const cr = this.isOpaqueOccluder(
                  nx + uAx[0] * sx + vAx[0] * sy,
                  ny + uAx[1] * sx + vAx[1] * sy,
                  nz + uAx[2] * sx + vAx[2] * sy
                );
                ao = this.vertexAO(s1, s2, cr);
              }
              aoVals[c] = ao;

              const light = def.emissive ? 1.15 : face.shade * ao;
              col.push(light, light, light, 1.0);
            }

            uv.push(u0, v0, u0, v1, u1, v1, u1, v0);

            // CCW winding matching Babylon.js front-face convention
            if (aoVals[0] + aoVals[2] > aoVals[1] + aoVals[3]) {
              idx.push(
                baseVertex,
                baseVertex + 3,
                baseVertex + 2,
                baseVertex,
                baseVertex + 2,
                baseVertex + 1
              );
            } else {
              idx.push(
                baseVertex + 1,
                baseVertex,
                baseVertex + 3,
                baseVertex + 1,
                baseVertex + 3,
                baseVertex + 2
              );
            }
          }
        }
      }
    }

    if (opPos.length > 0) {
      const mesh = new Mesh(`chunk_op_${chunk.key}`, this.scene);
      const vd = new VertexData();
      vd.positions = opPos;
      vd.normals = opNorm;
      vd.uvs = opUv;
      vd.colors = opCol;
      vd.indices = opIdx;
      vd.applyToMesh(mesh);
      mesh.material = this.opaqueMat;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      chunk.opaqueMesh = mesh;
    }

    if (cuPos.length > 0) {
      const mesh = new Mesh(`chunk_cu_${chunk.key}`, this.scene);
      const vd = new VertexData();
      vd.positions = cuPos;
      vd.normals = cuNorm;
      vd.uvs = cuUv;
      vd.colors = cuCol;
      vd.indices = cuIdx;
      vd.applyToMesh(mesh);
      mesh.material = this.cutoutMat;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      chunk.cutoutMesh = mesh;
    }

    if (trPos.length > 0) {
      const mesh = new Mesh(`chunk_tr_${chunk.key}`, this.scene);
      const vd = new VertexData();
      vd.positions = trPos;
      vd.normals = trNorm;
      vd.uvs = trUv;
      vd.colors = trCol;
      vd.indices = trIdx;
      vd.applyToMesh(mesh);
      mesh.material = this.transparentMat;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      chunk.transparentMesh = mesh;
    }
  }

  private makeUniformFaces(tileIdx: number): BoxFaceUVs {
    const uv = getTileUVBounds(tileIdx);
    return { top: uv, bottom: uv, front: uv, side: uv };
  }

  private emitAutoWallCenter(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    faces: BoxFaceUVs,
    emissive: boolean
  ): void {
    const conn = this.getWallCenterConnections(wx, wy, wz, rot);
    // Center core
    emitSubBox(buf, wx, wy, wz, 0, 0.37, 0.0, 0.37, 0.63, 1.0, 0.63, faces, emissive);
    if (conn.negX) emitSubBox(buf, wx, wy, wz, 0, 0.0, 0.0, 0.37, 0.37, 1.0, 0.63, faces, emissive);
    if (conn.posX) emitSubBox(buf, wx, wy, wz, 0, 0.63, 0.0, 0.37, 1.0, 1.0, 0.63, faces, emissive);
    if (conn.negZ) emitSubBox(buf, wx, wy, wz, 0, 0.37, 0.0, 0.0, 0.63, 1.0, 0.37, faces, emissive);
    if (conn.posZ) emitSubBox(buf, wx, wy, wz, 0, 0.37, 0.0, 0.63, 0.63, 1.0, 1.0, faces, emissive);
  }

  private emitAutoWallEdge(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    faces: BoxFaceUVs,
    emissive: boolean
  ): void {
    const rects = this.getWallEdgeRects(wx, wy, wz, rot);
    for (const [x0, z0, x1, z1] of rects) {
      emitSubBox(buf, wx, wy, wz, 0, x0, 0.0, z0, x1, 1.0, z1, faces, emissive);
    }
  }

  private getRoofRotAt(wx: number, wy: number, wz: number): BlockRotation | null {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return null;
    return SHAPE_MAP[st.shape]?.isRoofLike ? st.rot : null;
  }

  private emitTimberCornerFascia(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    cornerRot: BlockRotation,
    woodFaces: BoxFaceUVs,
    isInner: boolean
  ): void {
    if (!isInner) {
      // Exposed timber eave fascia along the two lower outer edges of an outer hip corner
      emitSubBox(buf, wx, wy, wz, cornerRot, -0.04, 0.0, -0.04, 1.0, 0.14, 0.14, woodFaces, false, 0.92);
      emitSubBox(buf, wx, wy, wz, cornerRot, -0.04, 0.0, 0.14, 0.14, 0.14, 1.0, woodFaces, false, 0.92);
      // Corner diagonal rafter support beam
      emitSubBox(buf, wx, wy, wz, cornerRot, 0.10, 0.12, 0.10, 0.36, 0.36, 0.36, woodFaces, false, 0.88);
      emitSubBox(buf, wx, wy, wz, cornerRot, 0.34, 0.34, 0.34, 0.66, 0.62, 0.66, woodFaces, false, 0.88);
    } else {
      // Exposed valley timber header
      emitSubBox(buf, wx, wy, wz, cornerRot, 0.0, 0.0, -0.04, 0.56, 0.14, 0.14, woodFaces, false, 0.9);
      emitSubBox(buf, wx, wy, wz, cornerRot, -0.04, 0.0, 0.0, 0.14, 0.14, 0.56, woodFaces, false, 0.9);
    }
  }

  private emitAutoRoofOrStair(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    shape: typeof BlockShape[keyof typeof BlockShape],
    rot: BlockRotation,
    faces: BoxFaceUVs,
    woodFaces: BoxFaceUVs,
    emissive: boolean
  ): void {
    // World-space neighbor directions (independent of corner block's own rot!)
    // +Z: rot 0 rises +Z, rot 1 rises +X, rot 2 rises -Z, rot 3 rises -X
    const rN = this.getRoofRotAt(wx, wy, wz + 1);
    const rS = this.getRoofRotAt(wx, wy, wz - 1);
    const rE = this.getRoofRotAt(wx + 1, wy, wz);
    const rW = this.getRoofRotAt(wx - 1, wy, wz);

    // 1. Check outer hip corners (90° turn closing the roof corner with zero V-gap!)
    let outerCornerRot: BlockRotation | null = null;
    if (rE === 0 && rN === 1 && rW !== 0 && rS !== 1) outerCornerRot = 0;
    else if (rW === 0 && rN === 3 && rE !== 0 && rS !== 3) outerCornerRot = 3;
    else if (rW === 2 && rS === 3 && rE !== 2 && rN !== 3) outerCornerRot = 2;
    else if (rE === 2 && rS === 1 && rW !== 2 && rN !== 1) outerCornerRot = 1;

    if (outerCornerRot !== null) {
      emitCornerRampMesh(buf, wx, wy, wz, outerCornerRot, faces, emissive);
      if (shape === BlockShape.ROOF_TIMBER) {
        this.emitTimberCornerFascia(buf, wx, wy, wz, outerCornerRot, woodFaces, false);
      }
      return;
    }

    // 2. Check inner valley corners (L-shaped roof inward intersection)
    let innerCornerRot: BlockRotation | null = null;
    if (rS === 1 && rW === 0 && rN !== 1 && rE !== 0) innerCornerRot = 0;
    else if (rN === 1 && rW === 2 && rS !== 1 && rE !== 2) innerCornerRot = 1;
    else if (rN === 3 && rE === 2 && rS !== 3 && rW !== 2) innerCornerRot = 2;
    else if (rS === 3 && rE === 0 && rN !== 3 && rW !== 0) innerCornerRot = 3;

    if (innerCornerRot !== null) {
      emitInnerCornerRampMesh(buf, wx, wy, wz, innerCornerRot, faces, emissive);
      if (shape === BlockShape.ROOF_TIMBER) {
        this.emitTimberCornerFascia(buf, wx, wy, wz, innerCornerRot, woodFaces, true);
      }
      return;
    }

    emitSculptedShapeMesh(buf, wx, wy, wz, shape, rot, faces, woodFaces, emissive);
  }

  /**
   * Builds a multi-part realistic 3D hinged door aligned seamlessly to thick or thin walls.
   */
  private emitRealisticDoor(
    opBuf: MeshBuffers,
    trBuf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    blockId: BlockIdType,
    rot: BlockRotation,
    open: boolean,
    topHalf: boolean,
    alignment: WallAlignment
  ): void {
    const isModern = blockId === BlockId.DOOR_MODERN;
    const frameFaces = this.makeUniformFaces(isModern ? TileIndex.DOOR_MODERN_PANEL : TileIndex.LOG_SIDE);
    const panelFaces = this.makeUniformFaces(isModern ? TileIndex.DOOR_MODERN_PANEL : TileIndex.DOOR_WOOD_PANEL);
    const handleFaces = this.makeUniformFaces(isModern ? TileIndex.GLASS : TileIndex.BRASS_METAL);
    const glassFaces = this.makeUniformFaces(TileIndex.GLASS);

    const { z0, z1, flipSwing } = getDoorBoundsForAlignment(alignment);
    const frameZ0 = Math.max(0.0, z0 - 0.03);
    const frameZ1 = Math.min(1.0, z1 + 0.03);

    // Outer door jambs (batente) aligned with wall plane
    emitSubBox(opBuf, wx, wy, wz, rot, 0.0, 0.0, frameZ0, 0.09, 1.0, frameZ1, frameFaces, false, 0.85);
    emitSubBox(opBuf, wx, wy, wz, rot, 0.91, 0.0, frameZ0, 1.0, 1.0, frameZ1, frameFaces, false, 0.85);
    if (topHalf) {
      emitSubBox(opBuf, wx, wy, wz, rot, 0.09, 0.91, frameZ0, 0.91, 1.0, frameZ1, frameFaces, false, 0.85);
    }

    // Hinged Door Leaf (rotates 90° around hinge x=0.09)
    const leafBox = (
      x0: number,
      y0: number,
      lz0: number,
      x1: number,
      y1: number,
      lz1: number,
      faces: BoxFaceUVs,
      buf = opBuf,
      tint = 1.0
    ) => {
      if (!open) {
        emitSubBox(buf, wx, wy, wz, rot, x0, y0, lz0, x1, y1, lz1, faces, false, tint);
      } else if (!flipSwing) {
        // Swing 90° into +Z inside cell
        const ox0 = 0.09 + (lz0 - z0);
        const ox1 = 0.09 + (lz1 - z0);
        const maxSwingSpan = Math.min(0.82, 0.96 - z0);
        const ratio = maxSwingSpan / 0.82;
        const oz0 = z0 + 0.02 + (x0 - 0.09) * ratio;
        const oz1 = z0 + 0.02 + (x1 - 0.09) * ratio;
        emitSubBox(buf, wx, wy, wz, rot, ox0, y0, oz0, ox1, y1, oz1, faces, false, tint);
      } else {
        // Swing 90° into -Z inside cell when aligned to back edge
        const ox0 = 0.09 + (lz0 - z0);
        const ox1 = 0.09 + (lz1 - z0);
        const maxSwingSpan = Math.min(0.82, z1 - 0.04);
        const ratio = maxSwingSpan / 0.82;
        const oz1 = z1 - 0.02 - (x0 - 0.09) * ratio;
        const oz0 = z1 - 0.02 - (x1 - 0.09) * ratio;
        emitSubBox(buf, wx, wy, wz, rot, ox0, y0, oz0, ox1, y1, oz1, faces, false, tint);
      }
    };

    const zMid = (z0 + z1) * 0.5;
    if (!topHalf) {
      // Bottom half: sturdy solid door body + raised inset + 3D handle
      leafBox(0.09, 0.0, z0, 0.91, 1.0, z1, panelFaces);
      leafBox(0.20, 0.12, Math.max(0.01, z0 - 0.015), 0.80, 0.78, Math.min(0.99, z1 + 0.015), panelFaces, opBuf, 0.92);
      leafBox(0.72, 0.84, Math.max(0.0, z0 - 0.05), 0.86, 0.91, Math.min(1.0, z1 + 0.05), handleFaces, opBuf, 1.05);
      leafBox(0.79, 0.82, Math.max(0.0, z0 - 0.04), 0.85, 0.93, Math.min(1.0, z1 + 0.04), handleFaces, opBuf, 0.95);
    } else {
      // Top half: stiles, rails, mullion & glass
      leafBox(0.09, 0.0, z0, 0.23, 0.91, z1, panelFaces);
      leafBox(0.77, 0.0, z0, 0.91, 0.91, z1, panelFaces);
      leafBox(0.23, 0.0, z0, 0.77, 0.14, z1, panelFaces);
      leafBox(0.23, 0.77, z0, 0.77, 0.91, z1, panelFaces);
      leafBox(0.48, 0.14, zMid - 0.03, 0.52, 0.77, zMid + 0.03, frameFaces, opBuf, 0.88);
      leafBox(0.23, 0.14, zMid - 0.02, 0.77, 0.77, zMid + 0.02, glassFaces, trBuf, 1.0);
    }
  }

  private hasCoplanarWindowAt(
    nx: number,
    ny: number,
    nz: number,
    rot: BlockRotation,
    alignment: WallAlignment
  ): boolean {
    if (!this.inYBounds(ny)) return false;
    const st = this.getBlockState(nx, ny, nz);
    if (st.id === BlockId.AIR) return false;
    if (BLOCKS[st.id].specialShape !== 'window') return false;
    if (st.rot === rot) {
      return this.getWallAlignmentForOpening(nx, ny, nz, st.rot, false, false) === alignment;
    }
    if (st.rot === ((rot + 2) % 4)) {
      const otherAlign = this.getWallAlignmentForOpening(nx, ny, nz, st.rot, false, false);
      return (
        (alignment === 'center' && otherAlign === 'center') ||
        (alignment === 'front' && otherAlign === 'back') ||
        (alignment === 'back' && otherAlign === 'front')
      );
    }
    return false;
  }

  /**
   * Builds a realistic 3D recessed window frame aligned flush to adjacent thin or full walls,
   * joining seamlessly across multi-wide and multi-tall panoramic window openings.
   */
  private emitRealisticWindow(
    opBuf: MeshBuffers,
    trBuf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    alignment: WallAlignment
  ): void {
    const sashFaces = this.makeUniformFaces(TileIndex.WINDOW_SASH);
    const glassFaces = this.makeUniformFaces(TileIndex.GLASS);
    const { z0, z1 } = getDoorBoundsForAlignment(alignment);
    const sillZ0 = Math.max(-0.04, z0 - 0.05);
    const sillZ1 = Math.min(1.04, z1 + 0.05);
    const sashZ0 = Math.max(0.0, z0 - 0.02);
    const sashZ1 = Math.min(1.0, z1 + 0.02);
    const zMid = (z0 + z1) * 0.5;

    const [dxR, , dzR] = rotateLocalDir(1, 0, 0, rot);
    const [dxL, , dzL] = rotateLocalDir(-1, 0, 0, rot);
    const hasLeftWin = this.hasCoplanarWindowAt(wx + Math.round(dxL), wy, wz + Math.round(dzL), rot, alignment);
    const hasRightWin = this.hasCoplanarWindowAt(wx + Math.round(dxR), wy, wz + Math.round(dzR), rot, alignment);
    const hasBotWin = this.hasCoplanarWindowAt(wx, wy - 1, wz, rot, alignment);
    const hasTopWin = this.hasCoplanarWindowAt(wx, wy + 1, wz, rot, alignment);

    const botY = hasBotWin ? 0.04 : 0.10;
    const topY = hasTopWin ? 0.96 : 0.90;
    const leftX = hasLeftWin ? 0.04 : 0.10;
    const rightX = hasRightWin ? 0.96 : 0.90;

    // Bottom sill (only on lowest row) or slim transom rail when stacked above another window
    if (!hasBotWin) {
      emitSubBox(opBuf, wx, wy, wz, rot, 0.0, 0.0, sillZ0, 1.0, botY, sillZ1, sashFaces, false, 1.06);
    } else {
      emitSubBox(opBuf, wx, wy, wz, rot, 0.0, 0.0, sashZ0, 1.0, botY, sashZ1, sashFaces, false, 0.95);
    }

    // Top, left, and right outer/shared frame
    emitSubBox(opBuf, wx, wy, wz, rot, 0.0, topY, sashZ0, 1.0, 1.0, sashZ1, sashFaces);
    emitSubBox(opBuf, wx, wy, wz, rot, 0.0, botY, sashZ0, leftX, topY, sashZ1, sashFaces);
    emitSubBox(opBuf, wx, wy, wz, rot, rightX, botY, sashZ0, 1.0, topY, sashZ1, sashFaces);

    // Non-overlapping inner cross mullions (vertical full height + split horizontal bars)
    const mx0 = 0.475;
    const mx1 = 0.525;
    const my0 = 0.475;
    const my1 = 0.525;
    const mz0 = zMid - 0.032;
    const mz1 = zMid + 0.032;
    emitSubBox(opBuf, wx, wy, wz, rot, mx0, botY, mz0, mx1, topY, mz1, sashFaces, false, 0.92);
    emitSubBox(opBuf, wx, wy, wz, rot, leftX, my0, mz0, mx0, my1, mz1, sashFaces, false, 0.92);
    emitSubBox(opBuf, wx, wy, wz, rot, mx1, my0, mz0, rightX, my1, mz1, sashFaces, false, 0.92);

    // 4 crisp recessed double-sided glass panes with full beveled specular UVs
    const gFront = zMid - 0.014;
    const gBack = zMid + 0.014;
    const panes: [number, number, number, number][] = [
      [leftX, botY, mx0, my0],
      [mx1, botY, rightX, my0],
      [leftX, my1, mx0, topY],
      [mx1, my1, rightX, topY],
    ];
    for (const [px0, py0, px1, py1] of panes) {
      emitQuad(
        trBuf, wx, wy, wz, rot,
        [[px0, py0, gFront], [px0, py1, gFront], [px1, py1, gFront], [px1, py0, gFront]],
        [0, 0, -1],
        glassFaces.front,
        false
      );
      emitQuad(
        trBuf, wx, wy, wz, rot,
        [[px1, py0, gBack], [px1, py1, gBack], [px0, py1, gBack], [px0, py0, gBack]],
        [0, 0, 1],
        glassFaces.side,
        false
      );
    }
  }

  /**
   * Exact 3D DDA Voxel Raycast (Amanatides & Woo)
   */
  public raycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDistance = 7.5
  ): RaycastHit {
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) {
      return { hit: false, bx: 0, by: 0, bz: 0, nx: 0, ny: 0, nz: 0, blockId: BlockId.AIR, distance: 0 };
    }
    const rx = dx / len;
    const ry = dy / len;
    const rz = dz / len;

    let bx = Math.floor(ox);
    let by = Math.floor(oy);
    let bz = Math.floor(oz);

    const stepX = rx > 0 ? 1 : -1;
    const stepY = ry > 0 ? 1 : -1;
    const stepZ = rz > 0 ? 1 : -1;

    const tDeltaX = rx !== 0 ? Math.abs(1 / rx) : 1e9;
    const tDeltaY = ry !== 0 ? Math.abs(1 / ry) : 1e9;
    const tDeltaZ = rz !== 0 ? Math.abs(1 / rz) : 1e9;

    let tMaxX = rx > 0 ? (bx + 1 - ox) * tDeltaX : (ox - bx) * tDeltaX;
    let tMaxY = ry > 0 ? (by + 1 - oy) * tDeltaY : (oy - by) * tDeltaY;
    let tMaxZ = rz > 0 ? (bz + 1 - oz) * tDeltaZ : (oz - bz) * tDeltaZ;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let dist = 0;

    for (let i = 0; i < 64; i++) {
      if (by >= 0 && by < WORLD_SIZE_Y) {
        const id = this.getBlock(bx, by, bz);
        if (id !== BlockId.AIR) {
          return { hit: true, bx, by, bz, nx, ny, nz, blockId: id, distance: dist };
        }
      }

      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          if (dist > maxDistance) break;
          bx += stepX;
          tMaxX += tDeltaX;
          nx = -stepX;
          ny = 0;
          nz = 0;
        } else {
          dist = tMaxZ;
          if (dist > maxDistance) break;
          bz += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          if (dist > maxDistance) break;
          by += stepY;
          tMaxY += tDeltaY;
          nx = 0;
          ny = -stepY;
          nz = 0;
        } else {
          dist = tMaxZ;
          if (dist > maxDistance) break;
          bz += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      }
    }

    return { hit: false, bx: 0, by: 0, bz: 0, nx: 0, ny: 0, nz: 0, blockId: BlockId.AIR, distance: 0 };
  }

  public updatePlayerSaveState(state: SavedPlayerState): void {
    this.pendingPlayerState = state;
    this.scheduleSave();
  }

  public resetWorld(): void {
    for (const chunk of this.chunks.values()) {
      chunk.opaqueMesh?.dispose();
      chunk.cutoutMesh?.dispose();
      chunk.transparentMesh?.dispose();
    }
    this.chunks.clear();
    this.deltas.clear();
    this.metaDeltas.clear();
    this.chunkDeltaIndex.clear();
    this.chunkMetaIndex.clear();
    this.modifiedCount = 0;
    this.seed = Math.floor(Math.random() * 900000) + 10000;
    this.savedPlayer = null;
    this.pendingPlayerState = null;

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }

    this.ensureInitialChunksAround(0.5, 0.5);
  }

  private scheduleSave(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
    }
    this.saveTimer = window.setTimeout(() => {
      this.saveToStorage();
      this.saveTimer = null;
    }, 500);
  }

  public saveToStorage(): void {
    try {
      const deltaEntries: Record<string, number> = {};
      for (const [k, v] of this.deltas) {
        deltaEntries[k] = v;
      }
      const metaEntries: Record<string, number> = {};
      for (const [k, v] of this.metaDeltas) {
        if (v !== 0) metaEntries[k] = v;
      }
      const payload = JSON.stringify({
        seed: this.seed,
        deltas: deltaEntries,
        metaDeltas: metaEntries,
        player: this.pendingPlayerState ?? this.savedPlayer,
      });
      localStorage.setItem(STORAGE_KEY, payload);
    } catch {
      // Ignore storage quota errors
    }
  }

  private loadFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        seed?: number;
        deltas?: Record<string, number>;
        metaDeltas?: Record<string, number>;
        player?: SavedPlayerState | null;
      };
      if (typeof parsed.seed === 'number') {
        this.seed = parsed.seed;
      }
      if (parsed.deltas) {
        for (const [bKey, val] of Object.entries(parsed.deltas)) {
          const id = val as BlockIdType;
          this.deltas.set(bKey, id);
          const [wxStr, , wzStr] = bKey.split(',');
          const cx = Math.floor(Number(wxStr) / CHUNK_SIZE);
          const cz = Math.floor(Number(wzStr) / CHUNK_SIZE);
          const cKey = this.chunkKey(cx, cz);
          const list = this.chunkDeltaIndex.get(cKey) ?? [];
          list.push(bKey);
          this.chunkDeltaIndex.set(cKey, list);
        }
      }
      if (parsed.metaDeltas) {
        for (const [bKey, val] of Object.entries(parsed.metaDeltas)) {
          if (typeof val !== 'number' || val === 0) continue;
          this.metaDeltas.set(bKey, val);
          const [wxStr, , wzStr] = bKey.split(',');
          const cx = Math.floor(Number(wxStr) / CHUNK_SIZE);
          const cz = Math.floor(Number(wzStr) / CHUNK_SIZE);
          const cKey = this.chunkKey(cx, cz);
          const list = this.chunkMetaIndex.get(cKey) ?? [];
          list.push(bKey);
          this.chunkMetaIndex.set(cKey, list);
        }
      }
      this.modifiedCount = this.deltas.size + this.metaDeltas.size;
      if (parsed.player) {
        this.savedPlayer = parsed.player;
        this.pendingPlayerState = parsed.player;
      }
    } catch {
      // ignore corrupted storage
    }
  }

  public dispose(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
    }
    this.saveToStorage();
    for (const chunk of this.chunks.values()) {
      chunk.opaqueMesh?.dispose();
      chunk.cutoutMesh?.dispose();
      chunk.transparentMesh?.dispose();
    }
    this.chunks.clear();
  }
}
