import { Mesh, Scene, ShaderMaterial, StandardMaterial, VertexData } from '@babylonjs/core';
import { BlockDefinition, BLOCKS, BlockId, BlockIdType, TileIndex } from './blocks';
import { VenezianaWindowState } from './venezianaWindow';
import {
  AABB,
  BlockFaceOverrides,
  BlockRotation,
  BlockShape,
  BlockShapeType,
  BoxFaceUVs,
  emitCornerRampMesh,
  emitInnerCornerRampMesh,
  emitQuad,
  emitSculptedShapeMesh,
  emitSubBox,
  emitThinCornerRampMesh,
  emitThinInnerCornerRampMesh,
  FaceDirection,
  getBonecaLocalBoxes,
  getDoorBoundsForAlignment,
  getLocalColliders,
  getVenezianaDoorLayout,
  inverseRotateLocalPoint,
  MeshBuffers,
  NibSide,
  NibSizeIndex,
  normalToFaceDir,
  rotateLocalDir,
  rotateLocalPoint,
  SHAPE_MAP,
  unpackMeta,
  WallAlignment,
} from './shapes';
import {
  ColonialRoofNeighbors,
  emitColonialRoofSlope,
  emitGableWedgeBlock,
  emitRidgeTileBlock,
  emitRoofStructureBlock,
  emitSlopedWallWedge,
  RoofMaterialUVs,
} from './roofGeometry';
import { getTileUVBounds } from './textures';
import { getTownCell, getTownFaceFinishes, getTownGroundBlend, isInTownArea } from './town';
import userHouseSave from '../data/userHouseSave.json';

export const CHUNK_SIZE = 16;
export const WORLD_SIZE_Y = 48;
export const RENDER_RADIUS = 5; // 11x11 chunks active around player
export const UNLOAD_RADIUS = 7; // dispose meshes beyond this chunk radius
export const MAX_GEN_PER_FRAME = 2; // throttle terrain generation per frame
export const MAX_MESH_PER_FRAME = 2; // throttle mesh building per frame

const STORAGE_KEY = 'blococraft_city_v6';

export interface FaceFinish {
  plastered: boolean;
  paintColor?: string;
}

export type BlockFaceFinishes = Partial<Record<FaceDirection, FaceFinish>>;

export interface VoxelFillPiece {
  blockId: BlockIdType;
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  faceFinishes?: BlockFaceFinishes;
}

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
  hitX?: number;
  hitY?: number;
  hitZ?: number;
}

export interface VoxelSnapshot {
  wx: number;
  wy: number;
  wz: number;
  id: BlockIdType;
  meta: number;
  faceFinishes?: BlockFaceFinishes;
  fillPieces?: VoxelFillPiece[];
  underCeramic?: BlockIdType;
  postigoOpen?: boolean;
}

const ALL_FACE_DIRS: readonly FaceDirection[] = [0, 1, 2, 3, 4, 5];

function cloneFaceFinishes(ff: BlockFaceFinishes | undefined): BlockFaceFinishes | undefined {
  if (!ff) return undefined;
  const out: BlockFaceFinishes = {};
  for (const k of ALL_FACE_DIRS) {
    const v = ff[k];
    if (v) out[k] = { ...v };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function cloneFillPieces(list: VoxelFillPiece[] | undefined): VoxelFillPiece[] | undefined {
  if (!list || list.length === 0) return undefined;
  return list.map((p) => ({
    blockId: p.blockId,
    minX: p.minX,
    minY: p.minY,
    minZ: p.minZ,
    maxX: p.maxX,
    maxY: p.maxY,
    maxZ: p.maxZ,
    ...(p.faceFinishes ? { faceFinishes: cloneFaceFinishes(p.faceFinishes) } : {}),
  }));
}

export interface SavedPlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  flyMode: boolean;
}

export interface WorldSaveData {
  seed?: number;
  deltas?: Record<string, number>;
  metaDeltas?: Record<string, number>;
  faceFinishes?: Record<string, BlockFaceFinishes>;
  fillPieces?: Record<string, VoxelFillPiece[]>;
  underCeramics?: Record<string, number>;
  openPostigos?: string[];
  player?: SavedPlayerState | null;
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
  grassMesh: Mesh | null;
  dirty: boolean;
  hasGrassBuilt: boolean;
  visible: boolean;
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
    shade: 0.74,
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
    shade: 0.92,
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
    shade: 0.94,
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
    shade: 0.87,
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
    shade: 0.87,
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

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [1, 1, 1];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [1, 1, 1];
  return [r / 255, g / 255, b / 255];
}

export class VoxelWorld {
  private chunks = new Map<string, ChunkData>();
  private deltas = new Map<string, BlockIdType>();
  private metaDeltas = new Map<string, number>();
  private faceFinishes = new Map<string, BlockFaceFinishes>();
  private fillPieces = new Map<string, VoxelFillPiece[]>();
  private underCeramics = new Map<string, BlockIdType>();
  private openPostigos = new Set<string>();
  private chunkDeltaIndex = new Map<string, string[]>(); // chunkKey -> list of world block keys in deltas
  private chunkMetaIndex = new Map<string, string[]>(); // chunkKey -> list of world block keys in metaDeltas
  private chunkLampIndex = new Map<
    string,
    { key: string; x: number; y: number; z: number; on: boolean; mountY: number }[]
  >();
  private chunkVenezianaIndex = new Map<string, VenezianaWindowState[]>();
  private scene: Scene;
  private opaqueMat: StandardMaterial;
  private transparentMat: StandardMaterial;
  private cutoutMat: StandardMaterial;
  private grassMat: ShaderMaterial | null;
  private saveTimer: number | null = null;

  public seed: number;
  public modifiedCount = 0;
  public savedPlayer: SavedPlayerState | null = null;
  public onVoxelWillChange: ((wx: number, wy: number, wz: number) => void) | null = null;
  public onChunkMeshesChanged: ((cx: number, cz: number) => void) | null = null;
  private pendingPlayerState: SavedPlayerState | null = null;

  // Dynamic chunk streaming / performance configuration
  private renderRadius = RENDER_RADIUS;
  private unloadRadius = UNLOAD_RADIUS;
  private maxGenPerFrame = MAX_GEN_PER_FRAME;
  private maxMeshPerFrame = MAX_MESH_PER_FRAME;
  private chunkBuildBudgetMs = 6;
  private grassTuftsEnabled = true;
  private lastStreamCx = Number.NaN;
  private lastStreamCz = Number.NaN;
  private lastMissingScanComplete = false;
  private pendingGenCount = 0;
  private visibleChunkCount = 0;
  private dirtyChunkCount = 0;

  constructor(
    scene: Scene,
    opaqueMat: StandardMaterial,
    transparentMat: StandardMaterial,
    cutoutMat: StandardMaterial,
    grassMat: ShaderMaterial | null = null
  ) {
    this.scene = scene;
    this.opaqueMat = opaqueMat;
    this.transparentMat = transparentMat;
    this.cutoutMat = cutoutMat;
    this.grassMat = grassMat;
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
    if (!isInTownArea(wx, wz) && distFromOrigin > 26) {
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

    // Flatten the small town footprint smoothly to y = 5
    rawH = getTownGroundBlend(wx, wz, rawH);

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

        // Keep town footprint clear of random procedural trees
        if (isInTownArea(tx, tz) || Math.hypot(tx, tz) < 5) continue;

        const surf = this.getSurfaceHeightAt(tx, tz);
        if (surf.biome === 'desert' || surf.height >= 13) continue;

        const baseY = surf.height + 1;
        const trunkH = 4 + Math.floor(hash2D(gx, gz, this.seed + 33) * 2);

        const setIfInChunk = (wx: number, wy: number, wz: number, id: BlockIdType, onlyAir = false) => {
          if (wy < 1 || wy >= WORLD_SIZE_Y) return;
          if (isInTownArea(wx, wz)) return;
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

    // 2.5. Stamp ready-made Mário Andreazza neighborhood blueprint (roads, square, houses, shops, POIs)
    if (
      isInTownArea(startX, startZ) ||
      isInTownArea(startX + CHUNK_SIZE - 1, startZ) ||
      isInTownArea(startX, startZ + CHUNK_SIZE - 1) ||
      isInTownArea(startX + CHUNK_SIZE - 1, startZ + CHUNK_SIZE - 1)
    ) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = startX + lx;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          const wz = startZ + lz;
          if (!isInTownArea(wx, wz)) continue;
          for (let y = 1; y < WORLD_SIZE_Y; y++) {
            const cell = getTownCell(wx, y, wz);
            if (cell !== undefined) {
              const idx = this.localIdx(lx, y, lz);
              blocks[idx] = cell.id;
              meta[idx] = cell.meta;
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
      grassMesh: null,
      dirty: true,
      hasGrassBuilt: false,
      visible: true,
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

  private setChunkVisibility(chunk: ChunkData, visible: boolean): void {
    chunk.visible = visible;
    if (chunk.opaqueMesh && chunk.opaqueMesh.isEnabled() !== visible) {
      chunk.opaqueMesh.setEnabled(visible);
    }
    if (chunk.cutoutMesh && chunk.cutoutMesh.isEnabled() !== visible) {
      chunk.cutoutMesh.setEnabled(visible);
    }
    if (chunk.transparentMesh && chunk.transparentMesh.isEnabled() !== visible) {
      chunk.transparentMesh.setEnabled(visible);
    }
    const grassVisible = visible && this.grassTuftsEnabled;
    if (chunk.grassMesh && chunk.grassMesh.isEnabled() !== grassVisible) {
      chunk.grassMesh.setEnabled(grassVisible);
    }
  }

  public setChunkSettings(opts: {
    renderRadius: number;
    maxGenPerFrame: number;
    maxMeshPerFrame: number;
    chunkBuildBudgetMs: number;
    grassTufts: boolean;
  }): void {
    const nextRadius = Math.max(2, Math.min(8, Math.round(opts.renderRadius)));
    const nextUnload = nextRadius + 2;
    const prevGrass = this.grassTuftsEnabled;

    this.renderRadius = nextRadius;
    this.unloadRadius = nextUnload;
    this.maxGenPerFrame = Math.max(1, Math.min(4, Math.round(opts.maxGenPerFrame)));
    this.maxMeshPerFrame = Math.max(1, Math.min(4, Math.round(opts.maxMeshPerFrame)));
    this.chunkBuildBudgetMs = Math.max(2, Math.min(16, Math.round(opts.chunkBuildBudgetMs)));
    this.grassTuftsEnabled = Boolean(opts.grassTufts);

    const hasCenter = Number.isFinite(this.lastStreamCx) && Number.isFinite(this.lastStreamCz);
    let visibleCount = 0;

    for (const [key, chunk] of this.chunks) {
      if (hasCenter) {
        const dist = Math.max(
          Math.abs(chunk.cx - this.lastStreamCx),
          Math.abs(chunk.cz - this.lastStreamCz)
        );
        if (dist > this.unloadRadius) {
          chunk.opaqueMesh?.dispose();
          chunk.cutoutMesh?.dispose();
          chunk.transparentMesh?.dispose();
          chunk.grassMesh?.dispose();
          this.chunks.delete(key);
          continue;
        }
        const shouldShow = dist <= this.renderRadius;
        this.setChunkVisibility(chunk, shouldShow);
        if (shouldShow && (chunk.opaqueMesh || chunk.cutoutMesh || chunk.transparentMesh)) {
          visibleCount++;
        }
      } else if (chunk.grassMesh) {
        chunk.grassMesh.setEnabled(chunk.visible && this.grassTuftsEnabled);
      }

      if (this.grassTuftsEnabled && !prevGrass && !chunk.hasGrassBuilt) {
        chunk.dirty = true;
      }
    }

    if (hasCenter) {
      this.visibleChunkCount = visibleCount;
    }

    // Force missing ring rescan on next streaming tick
    this.lastMissingScanComplete = false;
  }

  public getChunkStats(): {
    loadedChunks: number;
    visibleChunks: number;
    dirtyChunks: number;
    pendingGen: number;
    renderRadius: number;
    maxActiveChunks: number;
  } {
    const side = this.renderRadius * 2 + 1;
    return {
      loadedChunks: this.chunks.size,
      visibleChunks: this.visibleChunkCount,
      dirtyChunks: this.dirtyChunkCount,
      pendingGen: this.pendingGenCount,
      renderRadius: this.renderRadius,
      maxActiveChunks: side * side,
    };
  }

  /**
   * Streams chunks incrementally around the player with a frame-time budget
   * and visibility culling to prevent stuttering and lag spikes.
   */
  public updateStreaming(playerX: number, playerZ: number): void {
    const pcx = Math.floor(playerX / CHUNK_SIZE);
    const pcz = Math.floor(playerZ / CHUNK_SIZE);
    const movedChunk = pcx !== this.lastStreamCx || pcz !== this.lastStreamCz;
    const frameStart = performance.now();

    if (movedChunk) {
      this.lastStreamCx = pcx;
      this.lastStreamCz = pcz;
      this.lastMissingScanComplete = false;

      // 1. Unload distant chunks & toggle visibility on cached border ring
      for (const [key, chunk] of this.chunks) {
        const dist = Math.max(Math.abs(chunk.cx - pcx), Math.abs(chunk.cz - pcz));
        if (dist > this.unloadRadius) {
          chunk.opaqueMesh?.dispose();
          chunk.cutoutMesh?.dispose();
          chunk.transparentMesh?.dispose();
          chunk.grassMesh?.dispose();
          this.chunks.delete(key);
        } else {
          this.setChunkVisibility(chunk, dist <= this.renderRadius);
        }
      }
    }

    // 2. Collect missing chunks within renderRadius + 1 (only when chunk changed or ring incomplete)
    if (!this.lastMissingScanComplete) {
      const missing: { cx: number; cz: number; distSq: number }[] = [];
      const dataRadius = this.renderRadius + 1;
      for (let dx = -dataRadius; dx <= dataRadius; dx++) {
        for (let dz = -dataRadius; dz <= dataRadius; dz++) {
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
        const cap = Math.min(this.maxGenPerFrame, missing.length);
        let generated = 0;
        for (let i = 0; i < cap; i++) {
          if (generated > 0 && performance.now() - frameStart >= this.chunkBuildBudgetMs) {
            break;
          }
          const { cx, cz } = missing[i];
          const chunk = this.generateChunkData(cx, cz);
          chunk.visible = Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) <= this.renderRadius;
          this.chunks.set(chunk.key, chunk);
          generated++;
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
        this.pendingGenCount = missing.length - generated;
      } else {
        this.pendingGenCount = 0;
        this.lastMissingScanComplete = true;
      }
    }

    // 3. Rebuild closest dirty meshes within renderRadius (count + ms budgeted per frame)
    const toMesh: { chunk: ChunkData; distSq: number }[] = [];
    let visibleCount = 0;
    for (const chunk of this.chunks.values()) {
      const dx = chunk.cx - pcx;
      const dz = chunk.cz - pcz;
      const inRange = Math.abs(dx) <= this.renderRadius && Math.abs(dz) <= this.renderRadius;
      if (inRange && (chunk.opaqueMesh || chunk.cutoutMesh || chunk.transparentMesh)) {
        visibleCount++;
      }
      if (chunk.dirty && inRange) {
        toMesh.push({ chunk, distSq: dx * dx + dz * dz });
      }
    }

    this.dirtyChunkCount = toMesh.length;
    this.visibleChunkCount = visibleCount;

    if (toMesh.length > 0) {
      toMesh.sort((a, b) => a.distSq - b.distSq);
      const cap = Math.min(this.maxMeshPerFrame, toMesh.length);
      let built = 0;
      for (let i = 0; i < cap; i++) {
        if (built > 0 && performance.now() - frameStart >= this.chunkBuildBudgetMs) {
          break;
        }
        const ch = toMesh[i].chunk;
        this.rebuildChunkMesh(ch);
        this.setChunkVisibility(ch, true);
        built++;
      }
      this.dirtyChunkCount = toMesh.length - built;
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
  ): {
    id: BlockIdType;
    shape: typeof BlockShape[keyof typeof BlockShape];
    rot: BlockRotation;
    open: boolean;
    topHalf: boolean;
    nibSide: NibSide;
    nibSize: NibSizeIndex;
  } {
    if (wy < 0 || wy >= WORLD_SIZE_Y) {
      return { id: BlockId.AIR, shape: BlockShape.FULL, rot: 0, open: false, topHalf: false, nibSide: 'left', nibSize: 2 };
    }
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) {
      return { id: BlockId.AIR, shape: BlockShape.FULL, rot: 0, open: false, topHalf: false, nibSide: 'left', nibSize: 2 };
    }
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const idx = this.localIdx(lx, wy, lz);
    const id = chunk.blocks[idx] as BlockIdType;
    const meta = unpackMeta(chunk.meta[idx] ?? 0);
    return { id, ...meta };
  }

  private bonecaTouchesBoundary(
    wx: number,
    wy: number,
    wz: number,
    st: { rot: BlockRotation; nibSide: NibSide; nibSize: NibSizeIndex },
    fromDx: number,
    fromDz: number
  ): boolean {
    if (fromDx === 0 && fromDz === 0) return true;
    const alignment = this.getWallAlignmentForOpening(wx, wy, wz, st.rot, false, false);
    const boxes = getBonecaLocalBoxes(st.rot, alignment, st.nibSide, st.nibSize);
    for (const b of boxes) {
      if (fromDx === 1 && b.minX <= 0.005) return true;
      if (fromDx === -1 && b.maxX >= 0.995) return true;
      if (fromDz === 1 && b.minZ <= 0.005) return true;
      if (fromDz === -1 && b.maxZ >= 0.995) return true;
    }
    return false;
  }

  private isWallConnectable(wx: number, wy: number, wz: number, fromDx = 0, fromDz = 0): boolean {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return false;
    const def = BLOCKS[st.id];
    if (!def.solid || def.interactive) return false;
    if (def.specialShape === 'door' || def.specialShape === 'window') return true;
    if (def.specialShape) return false;
    if (st.shape === BlockShape.BONECA) {
      return this.bonecaTouchesBoundary(wx, wy, wz, st, fromDx, fromDz);
    }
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
    let posX = this.isWallConnectable(wx + 1, wy, wz, 1, 0);
    let negX = this.isWallConnectable(wx - 1, wy, wz, -1, 0);
    let posZ = this.isWallConnectable(wx, wy, wz + 1, 0, 1);
    let negZ = this.isWallConnectable(wx, wy, wz - 1, 0, -1);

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
    const yCandidates = isDoor ? [checkY - 1, checkY + 2, checkY + 1] : [checkY - 1, checkY + 1, checkY + 2, checkY - 2];
    for (const cy of yCandidates) {
      if (!this.inYBounds(cy)) continue;
      const aligned = alignFromWallState(this.getBlockState(wx, cy, wz));
      if (aligned) return aligned;
    }

    // 3. Walk across connected multi-pane windows/doors/bonecas along ±localX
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
        const isParallelBoneca = st.shape === BlockShape.BONECA && st.rot % 2 === rot % 2;
        if (sDef.specialShape !== 'window' && sDef.specialShape !== 'door' && !isParallelBoneca) break;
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
  ): { axis: 'Z' | 'X'; band: 'S' | 'N' | 'W' | 'E' | 'C' | 'FULL' } {
    let alignment: WallAlignment;
    if (!isDoor && this.getBlock(wx, wy, wz) === BlockId.VENEZIANA_WINDOW_3) {
      const ctx = this.resolveVenezianaContext(wx, wy, wz, rot, topHalf);
      if (ctx?.isFullWall) {
        return { axis: rot % 2 === 0 ? 'Z' : 'X', band: 'FULL' };
      }
      alignment = ctx ? ctx.alignment : this.getWallAlignmentForOpening(wx, wy, wz, rot, false, false);
    } else {
      alignment = this.getWallAlignmentForOpening(wx, wy, wz, rot, isDoor, topHalf);
    }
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

  private getNeighborZBand(
    wx: number,
    wy: number,
    wz: number,
    touchX?: 'min' | 'max'
  ): 'S' | 'N' | 'C' | 'FULL' | null {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return null;
    const def = BLOCKS[st.id];
    if (!def.solid) return null;
    if (st.shape === BlockShape.WALL_EDGE) {
      if (st.rot === 0) return 'S';
      if (st.rot === 2) return 'N';
      return null;
    }
    if (st.shape === BlockShape.BONECA) {
      if (st.rot !== 0 && st.rot !== 2) return null;
      const fromDx = touchX === 'min' ? 1 : touchX === 'max' ? -1 : 0;
      if (fromDx !== 0 && !this.bonecaTouchesBoundary(wx, wy, wz, st, fromDx, 0)) return null;
      const ob = this.getOpeningBand(wx, wy, wz, st.rot, false, false);
      return ob.axis === 'Z' ? (ob.band as 'S' | 'N' | 'C' | 'FULL') : null;
    }
    if (def.specialShape === 'door' || def.specialShape === 'window') {
      const ob = this.getOpeningBand(wx, wy, wz, st.rot, def.specialShape === 'door', st.topHalf);
      if (ob.axis === 'Z') return ob.band as 'S' | 'N' | 'C' | 'FULL';
      return null;
    }
    if (st.shape === BlockShape.WALL_CENTER || st.shape === BlockShape.PILLAR) {
      return 'C';
    }
    if (st.shape === BlockShape.FULL && !def.transparent && !def.specialShape && !def.interactive) return 'FULL';
    return null;
  }

  private getNeighborXBand(
    wx: number,
    wy: number,
    wz: number,
    touchZ?: 'min' | 'max'
  ): 'W' | 'E' | 'C' | 'FULL' | null {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return null;
    const def = BLOCKS[st.id];
    if (!def.solid) return null;
    if (st.shape === BlockShape.WALL_EDGE) {
      if (st.rot === 1) return 'W';
      if (st.rot === 3) return 'E';
      return null;
    }
    if (st.shape === BlockShape.BONECA) {
      if (st.rot !== 1 && st.rot !== 3) return null;
      const fromDz = touchZ === 'min' ? 1 : touchZ === 'max' ? -1 : 0;
      if (fromDz !== 0 && !this.bonecaTouchesBoundary(wx, wy, wz, st, 0, fromDz)) return null;
      const ob = this.getOpeningBand(wx, wy, wz, st.rot, false, false);
      return ob.axis === 'X' ? (ob.band as 'W' | 'E' | 'C' | 'FULL') : null;
    }
    if (def.specialShape === 'door' || def.specialShape === 'window') {
      const ob = this.getOpeningBand(wx, wy, wz, st.rot, def.specialShape === 'door', st.topHalf);
      if (ob.axis === 'X') return ob.band as 'W' | 'E' | 'C' | 'FULL';
      return null;
    }
    if (st.shape === BlockShape.WALL_CENTER || st.shape === BlockShape.PILLAR) {
      return 'C';
    }
    if (st.shape === BlockShape.FULL && !def.transparent && !def.specialShape && !def.interactive) return 'FULL';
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
    const e = this.getNeighborZBand(wx + 1, wy, wz, 'min');
    const w = this.getNeighborZBand(wx - 1, wy, wz, 'max');
    const n = this.getNeighborXBand(wx, wy, wz + 1, 'min');
    const s = this.getNeighborXBand(wx, wy, wz - 1, 'max');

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
      if (w === 'N') rects.push([0, T, 0.24, 1]);
      if (e === 'N') rects.push([0.76, T, 1, 1]);
      // Seal corner when adjacent block along X holds a perpendicular far-edge wall (avoids 0.76m gap!)
      const eastSt = this.getBlockState(wx + 1, wy, wz);
      if (eastSt.id !== BlockId.AIR && eastSt.shape === BlockShape.WALL_EDGE && eastSt.rot === 3) {
        rects.push([1.0, 0, 1 + C, T]);
      }
      const westSt = this.getBlockState(wx - 1, wy, wz);
      if (westSt.id !== BlockId.AIR && westSt.shape === BlockShape.WALL_EDGE && westSt.rot === 1) {
        rects.push([-C, 0, 0, T]);
      }
      // Seal outer corner notch when corner voxel (wx±1, wz) is AIR and diagonal (wx±1, wz-1) has perpendicular wall
      if (
        this.getBlock(wx + 1, wy, wz) === BlockId.AIR &&
        (this.getNeighborXBand(wx + 1, wy, wz - 1) === 'W' ||
          this.getNeighborXBand(wx + 1, wy, wz - 1) === 'C')
      ) {
        rects.push([1.0, 0, 1 + T, T]);
      }
      if (
        this.getBlock(wx - 1, wy, wz) === BlockId.AIR &&
        (this.getNeighborXBand(wx - 1, wy, wz - 1) === 'E' ||
          this.getNeighborXBand(wx - 1, wy, wz - 1) === 'C')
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
      if (w === 'S') rects.push([0, 0, 0.24, C]);
      if (e === 'S') rects.push([0.76, 0, 1, C]);
      // Seal corner when adjacent block along X holds a perpendicular far-edge wall
      const eastSt = this.getBlockState(wx + 1, wy, wz);
      if (eastSt.id !== BlockId.AIR && eastSt.shape === BlockShape.WALL_EDGE && eastSt.rot === 3) {
        rects.push([1.0, C, 1 + C, 1]);
      }
      const westSt = this.getBlockState(wx - 1, wy, wz);
      if (westSt.id !== BlockId.AIR && westSt.shape === BlockShape.WALL_EDGE && westSt.rot === 1) {
        rects.push([-C, C, 0, 1]);
      }
      // Seal outer corner notch when corner voxel (wx±1, wz) is AIR and diagonal (wx±1, wz+1) has perpendicular wall
      if (
        this.getBlock(wx + 1, wy, wz) === BlockId.AIR &&
        (this.getNeighborXBand(wx + 1, wy, wz + 1) === 'W' ||
          this.getNeighborXBand(wx + 1, wy, wz + 1) === 'C')
      ) {
        rects.push([1.0, C, 1 + T, 1]);
      }
      if (
        this.getBlock(wx - 1, wy, wz) === BlockId.AIR &&
        (this.getNeighborXBand(wx - 1, wy, wz + 1) === 'E' ||
          this.getNeighborXBand(wx - 1, wy, wz + 1) === 'C')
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
      if (s === 'E') rects.push([T, 0, 1, 0.24]);
      if (n === 'E') rects.push([T, 0.76, 1, 1]);
      // Seal corner when adjacent block along Z holds a perpendicular far-edge wall
      const northSt = this.getBlockState(wx, wy, wz + 1);
      if (northSt.id !== BlockId.AIR && northSt.shape === BlockShape.WALL_EDGE && northSt.rot === 2) {
        rects.push([0, 1.0, T, 1 + C]);
      }
      const southSt = this.getBlockState(wx, wy, wz - 1);
      if (southSt.id !== BlockId.AIR && southSt.shape === BlockShape.WALL_EDGE && southSt.rot === 0) {
        rects.push([0, -C, T, 0]);
      }
      if (
        this.getBlock(wx, wy, wz + 1) === BlockId.AIR &&
        (this.getNeighborZBand(wx + 1, wy, wz + 1) === 'S' ||
          this.getNeighborZBand(wx + 1, wy, wz + 1) === 'C')
      ) {
        rects.push([0, 1.0, T, 1 + T]);
      }
      if (
        this.getBlock(wx, wy, wz - 1) === BlockId.AIR &&
        (this.getNeighborZBand(wx + 1, wy, wz - 1) === 'N' ||
          this.getNeighborZBand(wx + 1, wy, wz - 1) === 'C')
      ) {
        rects.push([0, -T, T, 0]);
      }
    } else {
      // Base East strip (x: C..1)
      rects.push([C, 0, 1, 1]);
      if (hasS(w) || hasW(s)) rects.push([0, 0, C, T]);
      if (hasN(w) || hasW(n)) rects.push([0, C, C, 1]);
      if (w === 'C') rects.push([0, 0.37, C, 0.63]);
      if (s === 'C') rects.push([0.37, 0, C, 0.24]);
      if (n === 'C') rects.push([0.37, 0.76, C, 1]);
      if (s === 'W') rects.push([0, 0, C, 0.24]);
      if (n === 'W') rects.push([0, 0.76, C, 1]);
      // Seal corner when adjacent block along Z holds a perpendicular far-edge wall
      const northSt = this.getBlockState(wx, wy, wz + 1);
      if (northSt.id !== BlockId.AIR && northSt.shape === BlockShape.WALL_EDGE && northSt.rot === 2) {
        rects.push([C, 1.0, 1, 1 + C]);
      }
      const southSt = this.getBlockState(wx, wy, wz - 1);
      if (southSt.id !== BlockId.AIR && southSt.shape === BlockShape.WALL_EDGE && southSt.rot === 0) {
        rects.push([C, -C, 1, 0]);
      }
      if (
        this.getBlock(wx, wy, wz + 1) === BlockId.AIR &&
        (this.getNeighborZBand(wx - 1, wy, wz + 1) === 'S' ||
          this.getNeighborZBand(wx - 1, wy, wz + 1) === 'C')
      ) {
        rects.push([C, 1.0, 1, 1 + T]);
      }
      if (
        this.getBlock(wx, wy, wz - 1) === BlockId.AIR &&
        (this.getNeighborZBand(wx - 1, wy, wz - 1) === 'N' ||
          this.getNeighborZBand(wx - 1, wy, wz - 1) === 'C')
      ) {
        rects.push([C, -T, 1, 0]);
      }
    }

    return rects;
  }

  private getDoorExtensionForBonecas(
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    topHalf: boolean,
    alignment: WallAlignment,
    doorBlockId?: BlockIdType
  ): { extLeft: number; extRight: number } {
    const bottomY = topHalf && wy > 0 ? wy - 1 : wy;
    const topY = bottomY + 1;
    const { z0, z1 } = getDoorBoundsForAlignment(alignment);
    const allowAnyThinBlock = doorBlockId === BlockId.DOOR_VENEZIANA;
    const maxGap = allowAnyThinBlock ? 0.95 : 0.9;

    const measureSideGap = (sideDir: -1 | 1): number => {
      const [dx, , dz] = rotateLocalDir(sideDir, 0, 0, rot);
      const stepX = Math.round(dx);
      const stepZ = Math.round(dz);
      const nx = wx + stepX;
      const nz = wz + stepZ;

      const measureAtY = (cy: number): { isFrameHost: boolean; isAir: boolean; gap: number } => {
        if (!this.inYBounds(cy)) return { isFrameHost: false, isAir: true, gap: 0 };
        const st = this.getBlockState(nx, cy, nz);
        if (st.id === BlockId.AIR || (allowAnyThinBlock && BLOCKS[st.id]?.specialShape === 'ceramic')) {
          return { isFrameHost: false, isAir: true, gap: 0 };
        }
        const sDef = BLOCKS[st.id];
        const isBoneca = st.shape === BlockShape.BONECA;
        const isThinBlock =
          allowAnyThinBlock &&
          sDef.solid &&
          !sDef.specialShape &&
          st.shape !== BlockShape.FULL &&
          st.shape !== BlockShape.RAMP &&
          st.shape !== BlockShape.CORNER_RAMP &&
          st.shape !== BlockShape.THIN_RAMP &&
          st.shape !== BlockShape.ROOF_TIMBER &&
          st.shape !== BlockShape.ROOF_RIDGE;

        if (!isBoneca && !isThinBlock) {
          return { isFrameHost: false, isAir: false, gap: 0 };
        }

        let hostBoxes: AABB[];
        if (isBoneca) {
          const bAlign = this.getWallAlignmentForOpening(nx, cy, nz, st.rot, false, false);
          hostBoxes = getBonecaLocalBoxes(st.rot, bAlign, st.nibSide, st.nibSize);
        } else if (st.shape === BlockShape.WALL_CENTER) {
          const conn = this.getWallCenterConnections(nx, cy, nz, st.rot);
          hostBoxes = [{ minX: 0.37, minY: 0, minZ: 0.37, maxX: 0.63, maxY: 1, maxZ: 0.63 }];
          if (conn.posX) hostBoxes.push({ minX: 0.63, minY: 0, minZ: 0.37, maxX: 1, maxY: 1, maxZ: 0.63 });
          if (conn.negX) hostBoxes.push({ minX: 0, minY: 0, minZ: 0.37, maxX: 0.37, maxY: 1, maxZ: 0.63 });
          if (conn.posZ) hostBoxes.push({ minX: 0.37, minY: 0, minZ: 0.63, maxX: 0.63, maxY: 1, maxZ: 1 });
          if (conn.negZ) hostBoxes.push({ minX: 0.37, minY: 0, minZ: 0, maxX: 0.63, maxY: 1, maxZ: 0.37 });
        } else {
          hostBoxes = getLocalColliders(st.shape, st.rot);
        }

        let touchesDoorPlane = false;
        let minLocalX = Infinity;
        let maxLocalX = -Infinity;

        for (const b of hostBoxes) {
          const [lx1, , lz1] = inverseRotateLocalPoint(stepX + b.minX, 0, stepZ + b.minZ, rot);
          const [lx2, , lz2] = inverseRotateLocalPoint(stepX + b.maxX, 0, stepZ + b.maxZ, rot);
          const bx0 = Math.min(lx1, lx2);
          const bx1 = Math.max(lx1, lx2);
          const bz0 = Math.min(lz1, lz2);
          const bz1 = Math.max(lz1, lz2);
          if (bz1 >= z0 - 0.14 && bz0 <= z1 + 0.14) {
            touchesDoorPlane = true;
            if (bx0 < minLocalX) minLocalX = bx0;
            if (bx1 > maxLocalX) maxLocalX = bx1;
          }
        }

        if (!touchesDoorPlane) {
          return { isFrameHost: true, isAir: false, gap: 0 };
        }

        let gap = 0;
        if (sideDir === -1) {
          if (maxLocalX < -0.01) {
            gap = Math.min(maxGap, -maxLocalX);
          }
        } else {
          if (minLocalX > 1.01) {
            gap = Math.min(maxGap, minLocalX - 1.0);
          }
        }

        if (gap > 0) {
          const fills = this.getFillPieces(nx, cy, nz);
          for (const f of fills) {
            const [fx1, , fz1] = inverseRotateLocalPoint(stepX + f.minX, 0, stepZ + f.minZ, rot);
            const [fx2, , fz2] = inverseRotateLocalPoint(stepX + f.maxX, 0, stepZ + f.maxZ, rot);
            const fbx0 = Math.min(fx1, fx2);
            const fbx1 = Math.max(fx1, fx2);
            const fbz0 = Math.min(fz1, fz2);
            const fbz1 = Math.max(fz1, fz2);
            if (fbz1 > z0 - 0.03 && fbz0 < z1 + 0.03) {
              if (sideDir === -1 && fbx1 > -gap - 0.005) {
                gap = Math.max(0, Math.min(gap, -fbx1));
              } else if (sideDir === 1 && fbx0 < 1 + gap + 0.005) {
                gap = Math.max(0, Math.min(gap, fbx0 - 1));
              }
            }
          }
        }

        return { isFrameHost: true, isAir: false, gap: gap > 0.01 ? gap : 0 };
      };

      const bot = measureAtY(bottomY);
      const top = measureAtY(topY);

      if (bot.isFrameHost && top.isFrameHost) {
        return Math.min(bot.gap, top.gap);
      }
      if (bot.isFrameHost && top.isAir) {
        return bot.gap;
      }
      if (top.isFrameHost && bot.isAir) {
        return top.gap;
      }
      if (allowAnyThinBlock && bot.isAir && top.isAir) {
        // Default 0.50 half-block sidelight on each open side (0.5 | 1.0 | 0.5 total 2-block width)
        return 0.5;
      }
      return 0;
    };

    return {
      extLeft: measureSideGap(-1),
      extRight: measureSideGap(1),
    };
  }

  private getDoorSpanBounds(
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    topHalf: boolean,
    alignment: WallAlignment,
    blockId?: BlockIdType
  ): { extLeft: number; extRight: number; xStart: number; xEnd: number; isVeneziana?: boolean } {
    const { z0, z1 } = getDoorBoundsForAlignment(alignment);
    const bottomY = topHalf && wy > 0 ? wy - 1 : wy;
    const topY = bottomY + 1;
    let insetLeft = 0;
    let insetRight = 0;

    for (const cy of [bottomY, topY]) {
      if (!this.inYBounds(cy)) continue;
      const fills = this.getFillPieces(wx, cy, wz);
      for (const f of fills) {
        const [lx1, , lz1] = inverseRotateLocalPoint(f.minX, 0, f.minZ, rot);
        const [lx2, , lz2] = inverseRotateLocalPoint(f.maxX, 0, f.maxZ, rot);
        const bx0 = Math.min(lx1, lx2);
        const bx1 = Math.max(lx1, lx2);
        const bz0 = Math.min(lz1, lz2);
        const bz1 = Math.max(lz1, lz2);
        if (bz1 < z0 - 0.05 || bz0 > z1 + 0.05) continue;
        if (bx0 <= 0.01 && bx1 <= 0.49) {
          insetLeft = Math.max(insetLeft, bx1);
        } else if (bx1 >= 0.99 && bx0 >= 0.51) {
          insetRight = Math.max(insetRight, 1 - bx0);
        }
      }
    }

    const rawExt = this.getDoorExtensionForBonecas(wx, wy, wz, rot, topHalf, alignment, blockId);
    const extLeft = insetLeft > 0.01 ? 0 : rawExt.extLeft;
    const extRight = insetRight > 0.01 ? 0 : rawExt.extRight;
    let xStart = insetLeft > 0.01 ? insetLeft : -extLeft;
    let xEnd = insetRight > 0.01 ? 1 - insetRight : 1 + extRight;
    if (xEnd - xStart < 0.14) {
      const mid = (xStart + xEnd) * 0.5;
      xStart = mid - 0.07;
      xEnd = mid + 0.07;
    }
    return { extLeft, extRight, xStart, xEnd, isVeneziana: blockId === BlockId.DOOR_VENEZIANA };
  }

  public getBaseColliders(wx: number, wy: number, wz: number): AABB[] {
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
    const { shape, rot, open, topHalf, nibSide, nibSize } = unpackMeta(metaVal);
    if (shape === BlockShape.FULL && !def.specialShape) {
      return [{ minX: wx, minY: wy, minZ: wz, maxX: wx + 1, maxY: wy + 1, maxZ: wz + 1 }];
    }

    if (def.specialShape === 'ceramic' || def.specialShape === 'asphalt') {
      return [{ minX: wx, minY: wy, minZ: wz, maxX: wx + 1, maxY: wy + 0.082, maxZ: wz + 1 }];
    }

    if (def.specialShape === 'iron_bars') {
      const { cx, cz, posX, negX, posZ, negZ } = this.getIronBarsLayout(wx, wy, wz);
      const boxes: AABB[] = [
        { minX: wx + cx - 0.06, minY: wy, minZ: wz + cz - 0.06, maxX: wx + cx + 0.06, maxY: wy + 1, maxZ: wz + cz + 0.06 },
      ];
      if (!posX && !negX && !posZ && !negZ) {
        boxes.push({ minX: wx, minY: wy, minZ: wz + cz - 0.05, maxX: wx + 1, maxY: wy + 1, maxZ: wz + cz + 0.05 });
      } else {
        if (negX) boxes.push({ minX: wx, minY: wy, minZ: wz + cz - 0.05, maxX: wx + cx, maxY: wy + 1, maxZ: wz + cz + 0.05 });
        if (posX) boxes.push({ minX: wx + cx, minY: wy, minZ: wz + cz - 0.05, maxX: wx + 1, maxY: wy + 1, maxZ: wz + cz + 0.05 });
        if (negZ) boxes.push({ minX: wx + cx - 0.05, minY: wy, minZ: wz, maxX: wx + cx + 0.05, maxY: wy + 1, maxZ: wz + cz });
        if (posZ) boxes.push({ minX: wx + cx - 0.05, minY: wy, minZ: wz + cz, maxX: wx + cx + 0.05, maxY: wy + 1, maxZ: wz + 1 });
      }
      return boxes;
    }

    if (
      def.specialShape === 'roof_slope' ||
      def.specialShape === 'roof_half_low' ||
      def.specialShape === 'roof_half_high' ||
      def.specialShape === 'roof_gable_half' ||
      def.specialShape === 'wall_ramp_low' ||
      def.specialShape === 'wall_ramp_high' ||
      def.specialShape === 'wall_ramp_full' ||
      def.specialShape === 'roof_gentle'
    ) {
      const isLowHalf = def.specialShape === 'roof_half_low' || def.specialShape === 'wall_ramp_low';
      const isHighHalf = def.specialShape === 'roof_half_high' || def.specialShape === 'wall_ramp_high';
      const isWallSolid =
        def.specialShape === 'roof_gable_half' ||
        def.specialShape === 'wall_ramp_low' ||
        def.specialShape === 'wall_ramp_high' ||
        def.specialShape === 'wall_ramp_full';
      const gentleTier = (open ? 1 : 0) + (topHalf ? 2 : 0);
      const y0 =
        def.specialShape === 'roof_gentle' ? gentleTier * 0.25 : isHighHalf ? 0.5 : 0.0;
      const y1 =
        def.specialShape === 'roof_gentle' ? (gentleTier + 1) * 0.25 : isLowHalf ? 0.5 : 1.0;
      const steps = 4;
      const boxes: AABB[] = [];
      for (let i = 0; i < steps; i++) {
        const z0 = i / steps;
        const z1 = (i + 1) / steps;
        const topY = y0 + (y1 - y0) * z1;
        const botY = Math.max(0, (y0 + (y1 - y0) * z0) - 0.16);
        const [rx1, , rz1] = rotateLocalPoint(0, 0, z0, rot);
        const [rx2, , rz2] = rotateLocalPoint(1, 0, z1, rot);
        boxes.push({
          minX: wx + Math.min(rx1, rx2),
          minY: wy + (isWallSolid ? 0 : botY),
          minZ: wz + Math.min(rz1, rz2),
          maxX: wx + Math.max(rx1, rx2),
          maxY: wy + topY,
          maxZ: wz + Math.max(rz1, rz2),
        });
      }
      return boxes;
    }

    if (def.specialShape === 'roof_ridge_tile') {
      const [rx1, , rz1] = rotateLocalPoint(0, 0, 0.25, rot);
      const [rx2, , rz2] = rotateLocalPoint(1, 0, 0.75, rot);
      return [{
        minX: wx + Math.min(rx1, rx2),
        minY: wy,
        minZ: wz + Math.min(rz1, rz2),
        maxX: wx + Math.max(rx1, rx2),
        maxY: wy + 0.4,
        maxZ: wz + Math.max(rz1, rz2),
      }];
    }

    if (def.specialShape === 'roof_structure') {
      return [{ minX: wx, minY: wy + 0.56, minZ: wz, maxX: wx + 1, maxY: wy + 0.96, maxZ: wz + 1 }];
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
      const doorExt =
        def.specialShape === 'door'
          ? this.getDoorSpanBounds(wx, wy, wz, rot, topHalf, wallAlignment, id)
          : undefined;
      const locals = getLocalColliders(shape, rot, def.specialShape, open, wallAlignment, 'left', 2, doorExt);
      return locals.map((b) => ({
        minX: wx + b.minX,
        minY: wy + b.minY,
        minZ: wz + b.minZ,
        maxX: wx + b.maxX,
        maxY: wy + b.maxY,
        maxZ: wz + b.maxZ,
      }));
    }

    if (shape === BlockShape.BONECA) {
      const wallAlignment = this.getWallAlignmentForOpening(wx, wy, wz, rot, false, false);
      const locals = getBonecaLocalBoxes(rot, wallAlignment, nibSide, nibSize);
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

    const locals = getLocalColliders(shape, rot, undefined, open, 'center', 'left', 2, undefined, topHalf);
    return locals.map((b) => ({
      minX: wx + b.minX,
      minY: wy + b.minY,
      minZ: wz + b.minZ,
      maxX: wx + b.maxX,
      maxY: wy + b.maxY,
      maxZ: wz + b.maxZ,
    }));
  }

  public getBlockColliders(wx: number, wy: number, wz: number): AABB[] {
    const boxes = this.getBaseColliders(wx, wy, wz);
    if (boxes.length === 0) return boxes;
    const fills = this.fillPieces.get(this.blockKey(wx, wy, wz));
    if (fills && fills.length > 0) {
      for (const f of fills) {
        boxes.push({
          minX: wx + f.minX,
          minY: wy + f.minY,
          minZ: wz + f.minZ,
          maxX: wx + f.maxX,
          maxY: wy + f.maxY,
          maxZ: wz + f.maxZ,
        });
      }
    }
    if (this.underCeramics.has(this.blockKey(wx, wy, wz))) {
      boxes.push({ minX: wx, minY: wy, minZ: wz, maxX: wx + 1, maxY: wy + 0.082, maxZ: wz + 1 });
    }
    const venExts = this.getWallVenezianaExtensions(wx, wy, wz);
    for (const b of venExts) {
      boxes.push({
        minX: wx + b.minX,
        minY: wy + b.minY,
        minZ: wz + b.minZ,
        maxX: wx + b.maxX,
        maxY: wy + b.maxY,
        maxZ: wz + b.maxZ,
      });
    }
    return boxes;
  }

  public getUnderCeramic(wx: number, wy: number, wz: number): BlockIdType {
    return this.underCeramics.get(this.blockKey(wx, wy, wz)) ?? BlockId.AIR;
  }

  public canHoldUnderCeramic(wx: number, wy: number, wz: number): boolean {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return false;
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return false;
    const def = BLOCKS[st.id];
    if (!def || def.isTool || def.specialShape === 'ceramic' || def.specialShape === 'asphalt') return false;
    if (def.specialShape === 'door' || def.specialShape === 'window' || def.specialShape === 'iron_bars') {
      return true;
    }
    if (st.shape !== BlockShape.FULL) return true;
    return (this.fillPieces.get(this.blockKey(wx, wy, wz))?.length ?? 0) > 0;
  }

  public setUnderCeramic(wx: number, wy: number, wz: number, ceramicId: BlockIdType): boolean {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return false;
    if (BLOCKS[ceramicId]?.specialShape !== 'ceramic') return false;
    const bKey = this.blockKey(wx, wy, wz);
    if (this.underCeramics.get(bKey) === ceramicId) return false;
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.getOrCreateChunk(cx, cz);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    this.onVoxelWillChange?.(wx, wy, wz);
    this.underCeramics.set(bKey, ceramicId);
    this.modifiedCount =
      this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;
    this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    this.scheduleSave();
    return true;
  }

  public getFillPieces(wx: number, wy: number, wz: number): VoxelFillPiece[] {
    return this.fillPieces.get(this.blockKey(wx, wy, wz)) ?? [];
  }

  public addFillPiece(wx: number, wy: number, wz: number, piece: VoxelFillPiece): boolean {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return false;
    const snap3 = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
    const minX = snap3(piece.minX);
    const minY = snap3(piece.minY);
    const minZ = snap3(piece.minZ);
    const maxX = snap3(piece.maxX);
    const maxY = snap3(piece.maxY);
    const maxZ = snap3(piece.maxZ);
    if (maxX - minX < 0.03 || maxY - minY < 0.03 || maxZ - minZ < 0.03) return false;

    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.getOrCreateChunk(cx, cz);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    if (chunk.blocks[this.localIdx(lx, wy, lz)] === BlockId.AIR) return false;

    const bKey = this.blockKey(wx, wy, wz);
    const entry: VoxelFillPiece = {
      blockId: piece.blockId,
      minX,
      minY,
      minZ,
      maxX,
      maxY,
      maxZ,
      ...(piece.faceFinishes ? { faceFinishes: { ...piece.faceFinishes } } : {}),
    };
    this.onVoxelWillChange?.(wx, wy, wz);
    const list = [...(this.fillPieces.get(bKey) ?? []), entry];
    this.fillPieces.set(bKey, list);
    this.modifiedCount =
      this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;
    this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    this.scheduleSave();
    return true;
  }

  public getAlignedBandsAt(wx: number, wy: number, wz: number, axis: 'x' | 'z'): [number, number][] {
    const out: [number, number][] = [];
    const seen = new Set<string>();
    const pushBand = (a: number, b: number) => {
      const b0 = Math.round(Math.max(0, Math.min(1, a)) * 1000) / 1000;
      const b1 = Math.round(Math.max(0, Math.min(1, b)) * 1000) / 1000;
      if (b1 - b0 < 0.08 || b1 - b0 > 0.36) return;
      const key = `${b0}:${b1}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push([b0, b1]);
    };

    const coords: [number, number, number][] = [
      [wx, wy, wz],
      [wx + 1, wy, wz],
      [wx - 1, wy, wz],
      [wx, wy, wz + 1],
      [wx, wy, wz - 1],
      [wx, wy - 1, wz],
      [wx, wy + 1, wz],
    ];

    for (const [cx, cy, cz] of coords) {
      if (!this.inYBounds(cy)) continue;
      const st = this.getBlockState(cx, cy, cz);
      if (st.id === BlockId.AIR) continue;
      const def = BLOCKS[st.id];
      if (!def) continue;

      if (st.shape === BlockShape.WALL_CENTER) {
        if ((axis === 'z' && st.rot % 2 === 0) || (axis === 'x' && st.rot % 2 === 1)) {
          pushBand(0.37, 0.63);
        }
      } else if (st.shape === BlockShape.WALL_EDGE) {
        if (axis === 'z') {
          if (st.rot === 0) pushBand(0.0, 0.24);
          else if (st.rot === 2) pushBand(0.76, 1.0);
        } else {
          if (st.rot === 1) pushBand(0.0, 0.24);
          else if (st.rot === 3) pushBand(0.76, 1.0);
        }
      } else if (st.shape === BlockShape.BONECA) {
        const bAlign = this.getWallAlignmentForOpening(cx, cy, cz, st.rot, false, false);
        const boxes = getBonecaLocalBoxes(st.rot, bAlign, st.nibSide, st.nibSize);
        for (const b of boxes) {
          const spanX = b.maxX - b.minX;
          const spanZ = b.maxZ - b.minZ;
          if (axis === 'z' && spanZ <= 0.34 && spanZ < spanX + 0.05) {
            pushBand(b.minZ, b.maxZ);
          } else if (axis === 'x' && spanX <= 0.34 && spanX < spanZ + 0.05) {
            pushBand(b.minX, b.maxX);
          }
        }
      } else if (def.specialShape === 'door' || def.specialShape === 'window') {
        const isDoor = def.specialShape === 'door';
        const align = this.getWallAlignmentForOpening(cx, cy, cz, st.rot, isDoor, st.topHalf);
        const winFlip = st.rot === 2 || st.rot === 3;
        const p0 = align === 'center' ? 0.37 : (align === 'front') !== winFlip ? 0.0 : 0.76;
        const p1 = align === 'center' ? 0.63 : (align === 'front') !== winFlip ? 0.24 : 1.0;
        if ((axis === 'z' && st.rot % 2 === 0) || (axis === 'x' && st.rot % 2 === 1)) {
          pushBand(p0, p1);
        }
      }
    }

    return out;
  }

  public alignAllFillPieces(): number {
    if (this.fillPieces.size === 0) return 0;
    const snap3 = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
    const snapEdge = (v: number) => {
      const clamped = Math.max(0, Math.min(1, v));
      const stops = [0, 0.24, 0.37, 0.5, 0.63, 0.76, 1.0];
      for (const s of stops) {
        if (Math.abs(clamped - s) <= 0.095) return s;
      }
      return snap3(clamped);
    };
    const snapAxisBand = (wx: number, wy: number, wz: number, axis: 'x' | 'z', a0: number, a1: number): [number, number] => {
      const span = a1 - a0;
      const mid = (a0 + a1) * 0.5;
      if (span >= 0.10 && span <= 0.38) {
        const neighborBands = this.getAlignedBandsAt(wx, wy, wz, axis);
        let bestBand: [number, number] | null = null;
        let bestDist = 0.26;
        for (const nb of neighborBands) {
          const nMid = (nb[0] + nb[1]) * 0.5;
          const d = Math.abs(mid - nMid);
          if (d < bestDist) {
            bestDist = d;
            bestBand = nb;
          }
        }
        if (bestBand) return bestBand;

        const canonical: [number, number][] = [
          [0.0, 0.24],
          [0.37, 0.63],
          [0.76, 1.0],
        ];
        bestDist = Infinity;
        for (const cb of canonical) {
          const cMid = (cb[0] + cb[1]) * 0.5;
          const d = Math.abs(mid - cMid);
          if (d < bestDist) {
            bestDist = d;
            bestBand = cb;
          }
        }
        if (bestBand) return bestBand;
      }
      return [snapEdge(a0), snapEdge(a1)];
    };

    const dirtyChunks = new Set<ChunkData>();
    let changed = 0;

    for (const [bKey, fills] of this.fillPieces) {
      if (!fills || fills.length === 0) continue;
      const [wx, wy, wz] = bKey.split(',').map(Number);
      if (Number.isNaN(wx) || Number.isNaN(wy) || Number.isNaN(wz)) continue;

      let voxelChanged = false;
      const nextFills = fills.map((f) => {
        const [nMinX, nMaxX] = snapAxisBand(wx, wy, wz, 'x', f.minX, f.maxX);
        const [nMinZ, nMaxZ] = snapAxisBand(wx, wy, wz, 'z', f.minZ, f.maxZ);
        const nMinY = snapEdge(f.minY);
        const nMaxY = snapEdge(f.maxY);
        if (nMaxX - nMinX < 0.03 || nMaxY - nMinY < 0.03 || nMaxZ - nMinZ < 0.03) return f;
        const diff =
          Math.abs(nMinX - f.minX) > 1e-3 ||
          Math.abs(nMaxX - f.maxX) > 1e-3 ||
          Math.abs(nMinY - f.minY) > 1e-3 ||
          Math.abs(nMaxY - f.maxY) > 1e-3 ||
          Math.abs(nMinZ - f.minZ) > 1e-3 ||
          Math.abs(nMaxZ - f.maxZ) > 1e-3;
        if (!diff) return f;
        voxelChanged = true;
        changed++;
        return {
          ...f,
          minX: nMinX,
          minY: nMinY,
          minZ: nMinZ,
          maxX: nMaxX,
          maxY: nMaxY,
          maxZ: nMaxZ,
        };
      });

      if (voxelChanged) {
        this.fillPieces.set(bKey, nextFills);
        const cx = Math.floor(wx / CHUNK_SIZE);
        const cz = Math.floor(wz / CHUNK_SIZE);
        const c = this.chunks.get(this.chunkKey(cx, cz));
        if (c) dirtyChunks.add(c);
        const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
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
    }

    if (changed > 0) {
      for (const c of dirtyChunks) {
        this.rebuildChunkMesh(c);
      }
      this.scheduleSave();
    }
    return changed;
  }

  private findFillPieceIndexAtPoint(
    wx: number,
    wy: number,
    wz: number,
    hitX: number,
    hitY: number,
    hitZ: number,
    nx: number,
    ny: number,
    nz: number
  ): number {
    const fills = this.fillPieces.get(this.blockKey(wx, wy, wz));
    if (!fills || fills.length === 0) return -1;

    const px = hitX - nx * 0.015 - wx;
    const py = hitY - ny * 0.015 - wy;
    const pz = hitZ - nz * 0.015 - wz;
    const eps = 0.005;

    for (let i = fills.length - 1; i >= 0; i--) {
      const f = fills[i];
      if (
        px >= f.minX - eps &&
        px <= f.maxX + eps &&
        py >= f.minY - eps &&
        py <= f.maxY + eps &&
        pz >= f.minZ - eps &&
        pz <= f.maxZ + eps
      ) {
        return i;
      }
    }
    return -1;
  }

  public removeFillPieceAtPoint(
    wx: number,
    wy: number,
    wz: number,
    hitX: number,
    hitY: number,
    hitZ: number,
    nx: number,
    ny: number,
    nz: number
  ): BlockIdType | null {
    const bKey = this.blockKey(wx, wy, wz);
    const fills = this.fillPieces.get(bKey);
    if (!fills || fills.length === 0) return null;

    const hitIdx = this.findFillPieceIndexAtPoint(wx, wy, wz, hitX, hitY, hitZ, nx, ny, nz);
    if (hitIdx === -1) return null;

    this.onVoxelWillChange?.(wx, wy, wz);
    const removed = fills[hitIdx];
    const next = fills.filter((_, idx) => idx !== hitIdx);
    if (next.length === 0) {
      this.fillPieces.delete(bKey);
    } else {
      this.fillPieces.set(bKey, next);
    }

    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.getOrCreateChunk(cx, cz);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    this.modifiedCount =
      this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;
    this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    this.scheduleSave();
    return removed.blockId;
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
    const dx = lx <= 1 ? -1 : lx >= CHUNK_SIZE - 2 ? 1 : 0;
    const dz = lz <= 1 ? -1 : lz >= CHUNK_SIZE - 2 ? 1 : 0;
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

    this.onVoxelWillChange?.(wx, wy, wz);
    if ((id === BlockId.AIR || id !== BlockId.DOOR_VENEZIANA) && wy > 0) {
      if (this.openPostigos.has(this.blockKey(wx, wy - 1, wz))) {
        this.onVoxelWillChange?.(wx, wy - 1, wz);
      }
    }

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
    if (id === BlockId.AIR || !this.canPlasterBlock(id)) {
      this.faceFinishes.delete(bKey);
    }
    if (id === BlockId.AIR || (unpackMeta(finalMeta).shape === BlockShape.FULL && !BLOCKS[id]?.specialShape)) {
      this.fillPieces.delete(bKey);
    }
    const newDef = BLOCKS[id];
    if (
      id === BlockId.AIR ||
      newDef?.specialShape === 'ceramic' ||
      (unpackMeta(finalMeta).shape === BlockShape.FULL && !newDef?.specialShape && !newDef?.transparent)
    ) {
      this.underCeramics.delete(bKey);
    }
    if (id === BlockId.AIR || id !== BlockId.DOOR_VENEZIANA) {
      this.openPostigos.delete(bKey);
      this.openPostigos.delete(this.blockKey(wx, wy - 1, wz));
    }
    this.recordMetaDelta(chunk, wx, wy, wz, finalMeta);
    this.modifiedCount =
      this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;

    this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    this.scheduleSave();
    return true;
  }

  public isPostigoOpen(wx: number, wy: number, wz: number): boolean {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id !== BlockId.DOOR_VENEZIANA) return false;
    const bottomY = st.topHalf && wy > 0 ? wy - 1 : wy;
    return this.openPostigos.has(this.blockKey(wx, bottomY, wz));
  }

  public togglePostigo(wx: number, wy: number, wz: number): boolean {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id !== BlockId.DOOR_VENEZIANA) return false;
    const bottomY = st.topHalf && wy > 0 ? wy - 1 : wy;
    const bKey = this.blockKey(wx, bottomY, wz);
    const nextOpen = !this.openPostigos.has(bKey);
    this.onVoxelWillChange?.(wx, bottomY, wz);
    if (nextOpen) {
      this.openPostigos.add(bKey);
    } else {
      this.openPostigos.delete(bKey);
    }
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (chunk) {
      const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    }
    this.scheduleSave();
    return nextOpen;
  }

  public isHitOnDoorPostigo(
    wx: number,
    wy: number,
    wz: number,
    hitX: number,
    hitY: number,
    hitZ: number
  ): boolean {
    const st = this.getBlockState(wx, wy, wz);
    if (st.id !== BlockId.DOOR_VENEZIANA || !st.topHalf) return false;
    const alignment = this.getWallAlignmentForOpening(wx, wy, wz, st.rot, true, true);
    const { z0, z1, flipSwing } = getDoorBoundsForAlignment(alignment);
    const span = this.getDoorSpanBounds(wx, wy, wz, st.rot, true, alignment, st.id);
    const lay = getVenezianaDoorLayout(span.xStart, span.xEnd, span.extLeft, span.extRight);

    const stileW = Math.min(0.095, lay.leafW * 0.14);
    const innerMulW = Math.min(0.048, lay.leafW * 0.068);
    const innerW = Math.max(0.06, lay.leafW - stileW * 2);
    const bayW = (innerW - innerMulW * 2) / 3;
    if (bayW <= 0.03) return false;

    const m1 = lay.leafStart + stileW + bayW;
    const m2 = m1 + innerMulW + bayW;
    const px0 = m1 + innerMulW - 0.02;
    const px1 = m2 + 0.02;
    const py0 = 0.08;
    const py1 = 0.82;

    const localY = hitY - wy;
    if (localY < py0 || localY > py1) return false;

    const [lx, , lz] = inverseRotateLocalPoint(hitX - wx, localY, hitZ - wz, st.rot);

    if (!st.open) {
      return lx >= px0 - 0.03 && lx <= px1 + 0.03;
    }

    // When main door is open, check the postigo region on the swung door leaf
    const leafCoordX = !flipSwing
      ? lay.leafStart + (lz - (z0 + 0.02))
      : lay.leafStart + ((z1 - 0.02) - lz);
    return leafCoordX >= px0 - 0.03 && leafCoordX <= px1 + 0.03;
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

    this.onVoxelWillChange?.(wx, wy, wz);
    chunk.meta[idx] = metaVal;
    this.recordMetaDelta(chunk, wx, wy, wz, metaVal);
    this.modifiedCount =
      this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;

    this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    this.scheduleSave();
    return true;
  }

  public captureVoxel(wx: number, wy: number, wz: number): VoxelSnapshot {
    if (wy < 0 || wy >= WORLD_SIZE_Y) {
      return { wx, wy, wz, id: BlockId.AIR, meta: 0 };
    }
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.getOrCreateChunk(cx, cz);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const idx = this.localIdx(lx, wy, lz);
    const id = chunk.blocks[idx] as BlockIdType;
    const meta = chunk.meta[idx] ?? 0;
    const bKey = this.blockKey(wx, wy, wz);
    const ff = cloneFaceFinishes(this.getEffectiveFaceFinishes(wx, wy, wz));
    const fills = cloneFillPieces(this.fillPieces.get(bKey));
    const underCeramic = this.underCeramics.get(bKey);
    const postigoOpen = this.openPostigos.has(bKey);
    return {
      wx,
      wy,
      wz,
      id,
      meta,
      ...(ff ? { faceFinishes: ff } : {}),
      ...(fills ? { fillPieces: fills } : {}),
      ...(underCeramic !== undefined ? { underCeramic } : {}),
      ...(postigoOpen ? { postigoOpen: true } : {}),
    };
  }

  public applyVoxelSnapshots(snaps: VoxelSnapshot[]): void {
    if (snaps.length === 0) return;
    const dirtyChunks = new Map<string, ChunkData>();
    const markDirty = (cx: number, cz: number) => {
      const key = this.chunkKey(cx, cz);
      if (dirtyChunks.has(key)) return;
      const c = this.chunks.get(key);
      if (c) dirtyChunks.set(key, c);
    };

    for (const snap of snaps) {
      const { wx, wy, wz, id } = snap;
      if (wy < 0 || wy >= WORLD_SIZE_Y) continue;
      const cx = Math.floor(wx / CHUNK_SIZE);
      const cz = Math.floor(wz / CHUNK_SIZE);
      const chunk = this.getOrCreateChunk(cx, cz);
      const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const idx = this.localIdx(lx, wy, lz);
      const finalMeta = id === BlockId.AIR ? 0 : snap.meta;

      chunk.blocks[idx] = id;
      chunk.meta[idx] = finalMeta;

      const bKey = this.blockKey(wx, wy, wz);
      if (!this.deltas.has(bKey)) {
        const list = this.chunkDeltaIndex.get(chunk.key) ?? [];
        list.push(bKey);
        this.chunkDeltaIndex.set(chunk.key, list);
      }
      this.deltas.set(bKey, id);
      this.recordMetaDelta(chunk, wx, wy, wz, finalMeta);

      const ff = cloneFaceFinishes(snap.faceFinishes);
      if (ff && id !== BlockId.AIR) {
        this.faceFinishes.set(bKey, ff);
      } else {
        this.faceFinishes.delete(bKey);
      }

      const fills = cloneFillPieces(snap.fillPieces);
      if (fills && id !== BlockId.AIR) {
        this.fillPieces.set(bKey, fills);
      } else {
        this.fillPieces.delete(bKey);
      }

      if (snap.underCeramic !== undefined && id !== BlockId.AIR) {
        this.underCeramics.set(bKey, snap.underCeramic);
      } else {
        this.underCeramics.delete(bKey);
      }

      if (snap.postigoOpen && id === BlockId.DOOR_VENEZIANA) {
        this.openPostigos.add(bKey);
      } else {
        this.openPostigos.delete(bKey);
      }

      dirtyChunks.set(chunk.key, chunk);
      const dx = lx <= 1 ? -1 : lx >= CHUNK_SIZE - 2 ? 1 : 0;
      const dz = lz <= 1 ? -1 : lz >= CHUNK_SIZE - 2 ? 1 : 0;
      if (dx !== 0) markDirty(cx + dx, cz);
      if (dz !== 0) markDirty(cx, cz + dz);
      if (dx !== 0 && dz !== 0) markDirty(cx + dx, cz + dz);
    }

    this.modifiedCount =
      this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;
    for (const c of dirtyChunks.values()) {
      this.rebuildChunkMesh(c);
    }
    this.scheduleSave();
  }

  public canPlasterBlock(id: BlockIdType): boolean {
    if (id === BlockId.AIR) return false;
    const def = BLOCKS[id];
    if (!def) return false;
    return def.solid && !def.isTool && !def.specialShape;
  }

  public getEffectiveFaceFinishes(wx: number, wy: number, wz: number): BlockFaceFinishes | undefined {
    const bKey = this.blockKey(wx, wy, wz);
    const base = !this.deltas.has(bKey) ? getTownFaceFinishes(wx, wy, wz) : undefined;
    const custom = this.faceFinishes.get(bKey);
    if (!base && !custom) return undefined;
    if (!base) return custom;
    if (!custom) return base;
    return { ...base, ...custom };
  }

  public getFaceFinish(wx: number, wy: number, wz: number, face: FaceDirection): FaceFinish | undefined {
    return this.getEffectiveFaceFinishes(wx, wy, wz)?.[face];
  }

  private buildFaceOverrides(finishes?: BlockFaceFinishes): BlockFaceOverrides | undefined {
    if (!finishes) return undefined;
    const overrides: BlockFaceOverrides = {};
    let hasAny = false;
    const plasterUv = getTileUVBounds(TileIndex.PLASTER);
    const paintBaseUv = getTileUVBounds(TileIndex.PLASTER_PAINT_BASE);

    for (let f = 0; f < 6; f++) {
      const faceDir = f as FaceDirection;
      const fin = finishes[faceDir];
      if (!fin?.plastered) continue;
      hasAny = true;
      if (fin.paintColor) {
        overrides[faceDir] = {
          tileBounds: paintBaseUv,
          rgb: hexToRgb01(fin.paintColor),
        };
      } else {
        overrides[faceDir] = {
          tileBounds: plasterUv,
          rgb: [1, 1, 1],
        };
      }
    }
    return hasAny ? overrides : undefined;
  }

  public getBlockFaceOverrides(wx: number, wy: number, wz: number): BlockFaceOverrides | undefined {
    return this.buildFaceOverrides(this.getEffectiveFaceFinishes(wx, wy, wz));
  }

  public plasterBlockFace(
    wx: number,
    wy: number,
    wz: number,
    face: FaceDirection,
    hitPoint?: { hitX: number; hitY: number; hitZ: number; nx: number; ny: number; nz: number }
  ): 'plastered' | 'replastered' | 'already' | 'invalid' {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return 'invalid';

    const bKey = this.blockKey(wx, wy, wz);
    if (hitPoint) {
      const fillIdx = this.findFillPieceIndexAtPoint(
        wx,
        wy,
        wz,
        hitPoint.hitX,
        hitPoint.hitY,
        hitPoint.hitZ,
        hitPoint.nx,
        hitPoint.ny,
        hitPoint.nz
      );
      if (fillIdx !== -1) {
        const fills = this.fillPieces.get(bKey);
        const piece = fills?.[fillIdx];
        if (!fills || !piece || !this.canPlasterBlock(piece.blockId)) return 'invalid';
        const existing = piece.faceFinishes ?? {};
        const curFace = existing[face];
        if (curFace?.plastered && !curFace.paintColor) {
          return 'already';
        }
        const wasPainted = Boolean(curFace?.paintColor);
        const nextFills = fills.slice();
        nextFills[fillIdx] = {
          ...piece,
          faceFinishes: {
            ...existing,
            [face]: { plastered: true },
          },
        };
        this.onVoxelWillChange?.(wx, wy, wz);
        this.fillPieces.set(bKey, nextFills);
        this.modifiedCount =
          this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;
        const cx = Math.floor(wx / CHUNK_SIZE);
        const cz = Math.floor(wz / CHUNK_SIZE);
        const chunk = this.getOrCreateChunk(cx, cz);
        const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
        this.scheduleSave();
        return wasPainted ? 'replastered' : 'plastered';
      }
    }

    const id = this.getBlock(wx, wy, wz);
    if (!this.canPlasterBlock(id)) return 'invalid';

    const existing = this.getEffectiveFaceFinishes(wx, wy, wz) ?? {};
    const curFace = existing[face];

    if (curFace?.plastered && !curFace.paintColor) {
      return 'already';
    }

    const wasPainted = Boolean(curFace?.paintColor);
    this.onVoxelWillChange?.(wx, wy, wz);
    this.faceFinishes.set(bKey, {
      ...existing,
      [face]: { plastered: true },
    });
    this.modifiedCount =
      this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;

    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.getOrCreateChunk(cx, cz);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    this.scheduleSave();
    return wasPainted ? 'replastered' : 'plastered';
  }

  public paintBlockFace(
    wx: number,
    wy: number,
    wz: number,
    face: FaceDirection,
    colorHex: string,
    hitPoint?: { hitX: number; hitY: number; hitZ: number; nx: number; ny: number; nz: number }
  ): 'painted' | 'needs_plaster' | 'invalid' {
    if (wy < 0 || wy >= WORLD_SIZE_Y) return 'invalid';

    const bKey = this.blockKey(wx, wy, wz);
    if (hitPoint) {
      const fillIdx = this.findFillPieceIndexAtPoint(
        wx,
        wy,
        wz,
        hitPoint.hitX,
        hitPoint.hitY,
        hitPoint.hitZ,
        hitPoint.nx,
        hitPoint.ny,
        hitPoint.nz
      );
      if (fillIdx !== -1) {
        const fills = this.fillPieces.get(bKey);
        const piece = fills?.[fillIdx];
        if (!fills || !piece || !this.canPlasterBlock(piece.blockId)) return 'invalid';
        const existing = piece.faceFinishes;
        const curFace = existing?.[face];
        if (!curFace?.plastered) {
          return 'needs_plaster';
        }
        const nextFills = fills.slice();
        nextFills[fillIdx] = {
          ...piece,
          faceFinishes: {
            ...existing,
            [face]: { plastered: true, paintColor: colorHex },
          },
        };
        this.onVoxelWillChange?.(wx, wy, wz);
        this.fillPieces.set(bKey, nextFills);
        this.modifiedCount =
          this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;
        const cx = Math.floor(wx / CHUNK_SIZE);
        const cz = Math.floor(wz / CHUNK_SIZE);
        const chunk = this.getOrCreateChunk(cx, cz);
        const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
        this.scheduleSave();
        return 'painted';
      }
    }

    const id = this.getBlock(wx, wy, wz);
    if (!this.canPlasterBlock(id)) return 'invalid';

    const existing = this.getEffectiveFaceFinishes(wx, wy, wz);
    const curFace = existing?.[face];
    if (!curFace?.plastered) {
      return 'needs_plaster';
    }

    this.onVoxelWillChange?.(wx, wy, wz);
    this.faceFinishes.set(bKey, {
      ...existing,
      [face]: { plastered: true, paintColor: colorHex },
    });
    this.modifiedCount =
      this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;

    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const chunk = this.getOrCreateChunk(cx, cz);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    this.rebuildAffectedNeighbors(chunk, cx, cz, lx, lz);
    this.scheduleSave();
    return 'painted';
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
      this.faceFinishes.delete(bKey);
      this.fillPieces.delete(bKey);
      this.underCeramics.delete(bKey);
      if (id !== BlockId.DOOR_VENEZIANA) {
        this.openPostigos.delete(bKey);
      }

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
      this.modifiedCount =
        this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;
      for (const c of dirtyChunks) {
        this.rebuildChunkMesh(c);
      }
      this.scheduleSave();
    }

    return applied;
  }

  private vertexAO(side1: boolean, side2: boolean, corner: boolean): number {
    if (side1 && side2) return 0.78;
    const count = (side1 ? 1 : 0) + (side2 ? 1 : 0) + (corner ? 1 : 0);
    if (count === 0) return 1.0;
    if (count === 1) return 0.92;
    return 0.85;
  }

  private rebuildChunkMesh(chunk: ChunkData): void {
    chunk.dirty = false;
    chunk.hasGrassBuilt = this.grassTuftsEnabled && Boolean(this.grassMat);
    chunk.opaqueMesh?.dispose();
    chunk.opaqueMesh = null;
    chunk.cutoutMesh?.dispose();
    chunk.cutoutMesh = null;
    chunk.transparentMesh?.dispose();
    chunk.transparentMesh = null;
    chunk.grassMesh?.dispose();
    chunk.grassMesh = null;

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

    const grPos: number[] = [];
    const grNorm: number[] = [];
    const grUv: number[] = [];
    const grCol: number[] = [];
    const grIdx: number[] = [];

    const opBuf: MeshBuffers = { pos: opPos, norm: opNorm, uv: opUv, col: opCol, idx: opIdx };
    const cuBuf: MeshBuffers = { pos: cuPos, norm: cuNorm, uv: cuUv, col: cuCol, idx: cuIdx };
    const trBuf: MeshBuffers = { pos: trPos, norm: trNorm, uv: trUv, col: trCol, idx: trIdx };
    const grBuf: MeshBuffers = { pos: grPos, norm: grNorm, uv: grUv, col: grCol, idx: grIdx };

    const startX = chunk.cx * CHUNK_SIZE;
    const startZ = chunk.cz * CHUNK_SIZE;

    const woodFaces = this.makeUniformFaces(TileIndex.PLANKS);
    const chunkLamps: { key: string; x: number; y: number; z: number; on: boolean; mountY: number }[] = [];
    const chunkVenezianas: VenezianaWindowState[] = [];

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
          const { shape, rot, open, topHalf, nibSide, nibSize } = unpackMeta(metaVal);

          if (this.fillPieces.size > 0) {
            this.emitFillPieces(opBuf, cuBuf, trBuf, wx, y, wz);
          }

          if (this.underCeramics.size > 0 && def.specialShape !== 'ceramic') {
            const underCer = this.underCeramics.get(this.blockKey(wx, y, wz));
            if (underCer) {
              this.emitUnderCeramicOverlay(opBuf, wx, y, wz, underCer);
            }
          }

          // Special Realistic 3D Doors (auto-aligned to adjacent thin or full walls)
          if (def.specialShape === 'door') {
            const alignment = this.getWallAlignmentForOpening(wx, y, wz, rot, true, topHalf);
            this.emitRealisticDoor(opBuf, trBuf, wx, y, wz, blockId, rot, open, topHalf, alignment);
            continue;
          }

          // Special Realistic 3D Window (auto-aligned to adjacent thin or full walls)
          if (def.specialShape === 'window') {
            if (blockId === BlockId.VENEZIANA_WINDOW_3) {
              const venCtx = this.resolveVenezianaContext(wx, y, wz, rot, topHalf);
              if (!venCtx) continue;
              if (venCtx.side === 'center') {
                chunkVenezianas.push({
                  key: this.blockKey(wx, y, wz),
                  x: wx,
                  y,
                  z: wz,
                  rot,
                  alignment: venCtx.alignment,
                  isFullWall: venCtx.isFullWall,
                  leftOpen: false,
                  rightOpen: false,
                });
              }
              continue;
            }
            const alignment = this.getWallAlignmentForOpening(wx, y, wz, rot, false, false);
            this.emitRealisticWindow(opBuf, trBuf, wx, y, wz, rot, alignment);
            continue;
          }

          // Special Ceramic Floor Tiles with Grout Joints & Auto Wall Baseboards (Rodapé)
          if (def.specialShape === 'ceramic') {
            if (blockId === BlockId.DIAGONAL_CERAMIC) {
              this.emitDiagonalCeramicFloorAndBaseboard(opBuf, wx, y, wz);
            } else {
              this.emitCeramicFloorAndBaseboard(opBuf, wx, y, wz);
            }
            continue;
          }

          // Special Asphalt Carpet with Auto Straight & Curved Traffic Markings
          if (def.specialShape === 'asphalt') {
            this.emitAsphaltCarpet(opBuf, wx, y, wz);
            continue;
          }

          // Special Wrought-Iron Grilles / Fences (Grades de Ferro)
          if (def.specialShape === 'iron_bars') {
            this.emitIronBars(opBuf, wx, y, wz);
            continue;
          }

          // Special Interlocking Colonial Clay Roof & Thin Wall Ramp Blocks
          if (
            def.specialShape === 'roof_slope' ||
            def.specialShape === 'roof_half_low' ||
            def.specialShape === 'roof_half_high' ||
            def.specialShape === 'roof_ridge_tile' ||
            def.specialShape === 'roof_gable_half' ||
            def.specialShape === 'roof_structure' ||
            def.specialShape === 'wall_ramp_low' ||
            def.specialShape === 'wall_ramp_high' ||
            def.specialShape === 'wall_ramp_full' ||
            def.specialShape === 'roof_gentle'
          ) {
            this.emitColonialRoofBlock(opBuf, wx, y, wz, def.specialShape, rot, open, topHalf);
            continue;
          }

          if (def.specialShape === 'ceiling_lamp') {
            this.emitCeilingLamp(opBuf, wx, y, wz, open);
            chunkLamps.push({
              key: this.blockKey(wx, y, wz),
              x: wx,
              y,
              z: wz,
              on: open,
              mountY: this.getCeilingLampMountY(wx, y, wz),
            });
            continue;
          }

          if (def.specialShape === 'wall_switch') {
            this.emitWallSwitch(opBuf, wx, y, wz, rot, open, topHalf);
            continue;
          }

          const isCutout = Boolean(def.alphaCutout);
          const isTrans = def.transparent && !isCutout;
          const targetBuf = isCutout ? cuBuf : isTrans ? trBuf : opBuf;
          const faceOverrides = this.getBlockFaceOverrides(wx, y, wz);

          // Emit natural wind-swaying 3D grass tufts on top of unplastered full grass blocks
          if (
            this.grassTuftsEnabled &&
            this.grassMat &&
            blockId === BlockId.GRASS &&
            shape === BlockShape.FULL &&
            !faceOverrides?.[0] &&
            y + 1 < WORLD_SIZE_Y &&
            chunk.blocks[this.localIdx(lx, y + 1, lz)] === BlockId.AIR &&
            !(Math.abs(wx) <= 1 && Math.abs(wz) <= 1)
          ) {
            const tuftChance = hash2D(wx, wz, this.seed + 911);
            if (tuftChance < 0.28) {
              const ox = 0.24 + hash2D(wx, wz, this.seed + 912) * 0.52;
              const oz = 0.24 + hash2D(wx, wz, this.seed + 913) * 0.52;
              const w = 0.58 + hash2D(wx, wz, this.seed + 914) * 0.34;
              const h = 0.36 + hash2D(wx, wz, this.seed + 915) * 0.30;
              const ang = hash2D(wx, wz, this.seed + 916) * Math.PI;
              const tint = 0.90 + hash2D(wx, wz, this.seed + 917) * 0.18;
              this.emitGrassTuft(grBuf, wx + ox, y + 1, wz + oz, w, h, ang, tint);

              if (hash2D(wx, wz, this.seed + 918) < 0.38) {
                const ox2 = ox > 0.5 ? 0.18 + hash2D(wx, wz, this.seed + 919) * 0.24 : 0.58 + hash2D(wx, wz, this.seed + 919) * 0.24;
                const oz2 = oz > 0.5 ? 0.18 + hash2D(wx, wz, this.seed + 920) * 0.24 : 0.58 + hash2D(wx, wz, this.seed + 920) * 0.24;
                const w2 = 0.40 + hash2D(wx, wz, this.seed + 921) * 0.20;
                const h2 = 0.25 + hash2D(wx, wz, this.seed + 922) * 0.18;
                const ang2 = hash2D(wx, wz, this.seed + 923) * Math.PI;
                this.emitGrassTuft(grBuf, wx + ox2, y + 1, wz + oz2, w2, h2, ang2, tint * 0.96);
              }
            }
          }

          // Custom Architectural Sculpted Shapes (auto-connecting corners, walls, roofs & timber trims)
          if (shape !== BlockShape.FULL) {
            const faces: BoxFaceUVs = {
              top: getTileUVBounds(def.faces.top),
              bottom: getTileUVBounds(def.faces.bottom),
              front: getTileUVBounds(def.faces.front ?? def.faces.side),
              side: getTileUVBounds(def.faces.side),
            };
            if (shape === BlockShape.WALL_CENTER) {
              this.emitAutoWallCenter(targetBuf, wx, y, wz, rot, faces, def.emissive, faceOverrides);
            } else if (shape === BlockShape.WALL_EDGE) {
              this.emitAutoWallEdge(targetBuf, wx, y, wz, rot, faces, def.emissive, faceOverrides);
            } else if (shape === BlockShape.BONECA) {
              const alignment = this.getWallAlignmentForOpening(wx, y, wz, rot, false, false);
              const boxes = getBonecaLocalBoxes(rot, alignment, nibSide, nibSize);
              for (const b of boxes) {
                emitSubBox(targetBuf, wx, y, wz, 0, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, faces, def.emissive, 1.0, faceOverrides);
              }
            } else if (
              shape === BlockShape.RAMP ||
              shape === BlockShape.THIN_RAMP ||
              shape === BlockShape.ROOF_TIMBER ||
              shape === BlockShape.STAIRS
            ) {
              this.emitAutoRoofOrStair(targetBuf, wx, y, wz, shape, rot, faces, woodFaces, def.emissive, faceOverrides);
            } else {
              emitSculptedShapeMesh(targetBuf, wx, y, wz, shape, rot, faces, woodFaces, def.emissive, faceOverrides, open, topHalf);
            }
            if (shape === BlockShape.WALL_CENTER || shape === BlockShape.WALL_EDGE || shape === BlockShape.BONECA) {
              const venExts = this.getWallVenezianaExtensions(wx, y, wz);
              for (const b of venExts) {
                emitSubBox(targetBuf, wx, y, wz, 0, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, faces, def.emissive, 1.0, faceOverrides);
              }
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
            const ov = faceOverrides?.[normalToFaceDir(face.dir[0], face.dir[1], face.dir[2])];
            const fBuf = ov ? opBuf : targetBuf;
            const fPos = fBuf.pos;
            const fNorm = fBuf.norm;
            const fUv = fBuf.uv;
            const fCol = fBuf.col;
            const fIdx = fBuf.idx;
            const [u0, v0, u1, v1] = ov ? ov.tileBounds : getTileUVBounds(tileIdx);
            const ovR = ov ? ov.rgb[0] : 1;
            const ovG = ov ? ov.rgb[1] : 1;
            const ovB = ov ? ov.rgb[2] : 1;

            const baseVertex = fPos.length / 3;
            const aoVals: number[] = [1, 1, 1, 1];

            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              fPos.push(wx + corner[0], y + corner[1], wz + corner[2]);
              fNorm.push(face.dir[0], face.dir[1], face.dir[2]);

              let ao = 1.0;
              if (!def.emissive && (!isTrans || ov)) {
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
              fCol.push(light * ovR, light * ovG, light * ovB, 1.0);
            }

            fUv.push(u0, v0, u0, v1, u1, v1, u1, v0);

            // CCW winding matching Babylon.js front-face convention
            if (aoVals[0] + aoVals[2] > aoVals[1] + aoVals[3]) {
              fIdx.push(
                baseVertex,
                baseVertex + 3,
                baseVertex + 2,
                baseVertex,
                baseVertex + 2,
                baseVertex + 1
              );
            } else {
              fIdx.push(
                baseVertex + 1,
                baseVertex,
                baseVertex + 3,
                baseVertex + 1,
                baseVertex + 3,
                baseVertex + 2
              );
            }
          }
          const fullVenExts = this.getWallVenezianaExtensions(wx, y, wz);
          if (fullVenExts.length > 0) {
            const extFaces: BoxFaceUVs = {
              top: getTileUVBounds(def.faces.top),
              bottom: getTileUVBounds(def.faces.bottom),
              front: getTileUVBounds(def.faces.front ?? def.faces.side),
              side: getTileUVBounds(def.faces.side),
            };
            for (const b of fullVenExts) {
              emitSubBox(targetBuf, wx, y, wz, 0, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, extFaces, def.emissive, 1.0, faceOverrides);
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
      mesh.receiveShadows = true;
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
      mesh.receiveShadows = true;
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
      mesh.receiveShadows = true;
      mesh.freezeWorldMatrix();
      chunk.transparentMesh = mesh;
    }

    if (grPos.length > 0 && this.grassMat) {
      const mesh = new Mesh(`chunk_gr_${chunk.key}`, this.scene);
      const vd = new VertexData();
      vd.positions = grPos;
      vd.normals = grNorm;
      vd.uvs = grUv;
      vd.colors = grCol;
      vd.indices = grIdx;
      vd.applyToMesh(mesh);
      mesh.material = this.grassMat;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      chunk.grassMesh = mesh;
    }

    this.setChunkVisibility(chunk, chunk.visible);

    if (chunkLamps.length > 0) {
      this.chunkLampIndex.set(chunk.key, chunkLamps);
    } else {
      this.chunkLampIndex.delete(chunk.key);
    }

    if (chunkVenezianas.length > 0) {
      this.chunkVenezianaIndex.set(chunk.key, chunkVenezianas);
    } else {
      this.chunkVenezianaIndex.delete(chunk.key);
    }

    this.onChunkMeshesChanged?.(chunk.cx, chunk.cz);
  }

  public getShadowCasterMeshes(): Mesh[] {
    const casters: Mesh[] = [];
    for (const chunk of this.chunks.values()) {
      if (chunk.opaqueMesh) casters.push(chunk.opaqueMesh);
    }
    return casters;
  }

  public getShadowCasterMeshesNear(x: number, z: number, radius: number): Mesh[] {
    const minCx = Math.floor((x - radius) / CHUNK_SIZE);
    const maxCx = Math.floor((x + radius) / CHUNK_SIZE);
    const minCz = Math.floor((z - radius) / CHUNK_SIZE);
    const maxCz = Math.floor((z + radius) / CHUNK_SIZE);
    const casters: Mesh[] = [];
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const chunk = this.chunks.get(this.chunkKey(cx, cz));
        if (chunk?.opaqueMesh) {
          casters.push(chunk.opaqueMesh);
        }
      }
    }
    return casters;
  }

  public findNearestCeilingLamp(x: number, y: number, z: number, maxDist = 48): [number, number, number] | null {
    let best: [number, number, number] | null = null;
    let bestD2 = maxDist * maxDist;

    for (const list of this.chunkLampIndex.values()) {
      for (const lamp of list) {
        const dx = lamp.x + 0.5 - x;
        const dy = lamp.y + 0.7 - y;
        const dz = lamp.z + 0.5 - z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = [lamp.x, lamp.y, lamp.z];
        }
      }
    }
    return best;
  }

  public getCeilingLampStates(): { key: string; x: number; y: number; z: number; on: boolean; mountY: number }[] {
    const lamps: { key: string; x: number; y: number; z: number; on: boolean; mountY: number }[] = [];
    for (const list of this.chunkLampIndex.values()) {
      for (const lamp of list) {
        lamps.push(lamp);
      }
    }
    return lamps;
  }

  private resolveVenezianaContext(
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    topHalf: boolean
  ): {
    side: 'center' | 'left' | 'right';
    cx: number;
    cz: number;
    alignment: WallAlignment;
    isFullWall: boolean;
  } | null {
    const [dxL, , dzL] = rotateLocalDir(-1, 0, 0, rot);
    const sdx = Math.round(dxL);
    const sdz = Math.round(dzL);
    let side: 'center' | 'left' | 'right' = 'center';
    let cx = wx;
    let cz = wz;

    if (topHalf) {
      const checkCenter = (tx: number, tz: number) => {
        if (this.getBlock(tx, wy, tz) !== BlockId.VENEZIANA_WINDOW_3) return false;
        const m = unpackMeta(this.getBlockMeta(tx, wy, tz));
        return !m.topHalf && m.rot === rot;
      };
      if (checkCenter(wx - sdx, wz - sdz)) {
        // Current voxel is at (cx + sdx, wy, cz + sdz) -> local -X (left wing)
        side = 'left';
        cx = wx - sdx;
        cz = wz - sdz;
      } else if (checkCenter(wx + sdx, wz + sdz)) {
        // Current voxel is at (cx - sdx, wy, cz - sdz) -> local +X (right wing)
        side = 'right';
        cx = wx + sdx;
        cz = wz + sdz;
      } else {
        return null;
      }
    }

    const alignment = this.getWallAlignmentForOpening(cx, wy, cz, rot, false, false);
    const outerL = this.getBlockState(cx + sdx * 2, wy, cz + sdz * 2);
    const outerR = this.getBlockState(cx - sdx * 2, wy, cz - sdz * 2);
    const aboveC = wy + 1 < WORLD_SIZE_Y ? this.getBlockState(cx, wy + 1, cz) : null;
    const belowC = wy > 0 ? this.getBlockState(cx, wy - 1, cz) : null;
    const isThinWall = (st: { id: BlockIdType; shape: BlockShapeType }) =>
      st.id !== BlockId.AIR &&
      (st.shape === BlockShape.WALL_EDGE || st.shape === BlockShape.WALL_CENTER || st.shape === BlockShape.BONECA);
    const isOpaqueFull = (st: { id: BlockIdType; shape: BlockShapeType } | null) =>
      Boolean(st && st.id !== BlockId.AIR && st.shape === BlockShape.FULL && !BLOCKS[st.id]?.specialShape && !BLOCKS[st.id]?.transparent);
    const hasThinSide = isThinWall(outerL) || isThinWall(outerR);
    // Treat as full-thickness wall if either side wall is full-block, OR (no thin side walls and lintel/sill is full-block)
    const isFullWall =
      isOpaqueFull(outerL) ||
      isOpaqueFull(outerR) ||
      (!hasThinSide && (isOpaqueFull(aboveC) || isOpaqueFull(belowC)));

    return { side, cx, cz, alignment, isFullWall };
  }

  private getWallVenezianaExtensions(wx: number, wy: number, wz: number): AABB[] {
    if (!this.inYBounds(wy)) return [];
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return [];
    const def = BLOCKS[st.id];
    if (!def || def.specialShape || !def.solid || def.transparent || def.interactive) return [];
    const isWallShape =
      st.shape === BlockShape.FULL ||
      st.shape === BlockShape.WALL_CENTER ||
      st.shape === BlockShape.WALL_EDGE ||
      st.shape === BlockShape.BONECA;
    if (!isWallShape) return [];

    const out: AABB[] = [];
    const dirs: [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (const [dx, dz] of dirs) {
      const nx = wx + dx;
      const nz = wz + dz;
      const nSt = this.getBlockState(nx, wy, nz);
      if (nSt.id !== BlockId.VENEZIANA_WINDOW_3 || !nSt.topHalf) continue;
      const venCtx = this.resolveVenezianaContext(nx, wy, nz, nSt.rot, true);
      if (!venCtx || venCtx.side === 'center') continue;
      // Only extend when this wall block sits strictly on the outer side of this wing facing the window center
      if (dx !== venCtx.cx - nx || dz !== venCtx.cz - nz) continue;

      const winAlign = venCtx.alignment;
      const winFlip = nSt.rot === 2 || nSt.rot === 3;
      const winP0 = venCtx.isFullWall ? 0.0 : winAlign === 'center' ? 0.37 : (winAlign === 'front') !== winFlip ? 0.0 : 0.76;
      const winP1 = venCtx.isFullWall ? 1.0 : winAlign === 'center' ? 0.63 : (winAlign === 'front') !== winFlip ? 0.24 : 1.0;

      // Determine wall's own perpendicular band & near edge facing the window
      let perp0 = winP0;
      let perp1 = winP1;
      let nearStart = dx !== 0 ? (dx > 0 ? 1.0 : 0.0) : dz > 0 ? 1.0 : 0.0;

      if (st.shape === BlockShape.FULL) {
        perp0 = 0.0;
        perp1 = 1.0;
      } else if (st.shape === BlockShape.WALL_CENTER) {
        perp0 = 0.37;
        perp1 = 0.63;
      } else if (st.shape === BlockShape.WALL_EDGE) {
        if (dx !== 0) {
          if (st.rot === 0) {
            perp0 = 0.0;
            perp1 = 0.24;
          } else if (st.rot === 2) {
            perp0 = 0.76;
            perp1 = 1.0;
          } else if (st.rot === 1 && dx > 0) {
            nearStart = 0.24;
          } else if (st.rot === 3 && dx < 0) {
            nearStart = 0.76;
          }
        } else {
          if (st.rot === 1) {
            perp0 = 0.0;
            perp1 = 0.24;
          } else if (st.rot === 3) {
            perp0 = 0.76;
            perp1 = 1.0;
          } else if (st.rot === 0 && dz > 0) {
            nearStart = 0.24;
          } else if (st.rot === 2 && dz < 0) {
            nearStart = 0.76;
          }
        }
      } else if (st.shape === BlockShape.BONECA) {
        const bAlign = this.getWallAlignmentForOpening(wx, wy, wz, st.rot, false, false);
        const bBoxes = getBonecaLocalBoxes(st.rot, bAlign, st.nibSide, st.nibSize);
        if (bBoxes.length > 0) {
          if (dx !== 0) {
            perp0 = Math.min(...bBoxes.map((b) => b.minZ));
            perp1 = Math.max(...bBoxes.map((b) => b.maxZ));
            nearStart = dx > 0 ? Math.max(...bBoxes.map((b) => b.maxX)) : Math.min(...bBoxes.map((b) => b.minX));
          } else {
            perp0 = Math.min(...bBoxes.map((b) => b.minX));
            perp1 = Math.max(...bBoxes.map((b) => b.maxX));
            nearStart = dz > 0 ? Math.max(...bBoxes.map((b) => b.maxZ)) : Math.min(...bBoxes.map((b) => b.minZ));
          }
        }
      }

      const ext = 0.51;
      if (dx === 1) {
        out.push({ minX: nearStart, minY: 0, minZ: perp0, maxX: 1.0 + ext, maxY: 1, maxZ: perp1 });
      } else if (dx === -1) {
        out.push({ minX: -ext, minY: 0, minZ: perp0, maxX: nearStart, maxY: 1, maxZ: perp1 });
      } else if (dz === 1) {
        out.push({ minX: perp0, minY: 0, minZ: nearStart, maxX: perp1, maxY: 1, maxZ: 1.0 + ext });
      } else if (dz === -1) {
        out.push({ minX: perp0, minY: 0, minZ: -ext, maxX: perp1, maxY: 1, maxZ: nearStart });
      }
    }

    return out;
  }

  public getVenezianaWindowStates(): VenezianaWindowState[] {
    const out: VenezianaWindowState[] = [];
    for (const list of this.chunkVenezianaIndex.values()) {
      for (const w of list) {
        const [dxL, , dzL] = rotateLocalDir(-1, 0, 0, w.rot);
        const sdx = Math.round(dxL);
        const sdz = Math.round(dzL);
        const lId = this.getBlock(w.x + sdx, w.y, w.z + sdz);
        const rId = this.getBlock(w.x - sdx, w.y, w.z - sdz);
        const leftOpen = lId === BlockId.VENEZIANA_WINDOW_3 && unpackMeta(this.getBlockMeta(w.x + sdx, w.y, w.z + sdz)).open;
        const rightOpen = rId === BlockId.VENEZIANA_WINDOW_3 && unpackMeta(this.getBlockMeta(w.x - sdx, w.y, w.z - sdz)).open;
        out.push({ ...w, leftOpen, rightOpen });
      }
    }
    return out;
  }

  public getCeilingLampMountY(wx: number, wy: number, wz: number): number {
    // Snap upward into a sloped colonial roof directly above if present
    if (wy + 1 < WORLD_SIZE_Y) {
      const aboveId = this.getBlock(wx, wy + 1, wz);
      const aboveDef = BLOCKS[aboveId];
      if (aboveDef?.specialShape === 'roof_gentle') {
        const m = unpackMeta(this.getBlockMeta(wx, wy + 1, wz));
        const tier = (m.open ? 1 : 0) + (m.topHalf ? 2 : 0);
        return wy + 1 + Math.max(0.0, (tier + 0.5) * 0.25 - 0.14);
      }
      if (aboveDef?.specialShape === 'roof_half_low') return wy + 1.12;
      if (aboveDef?.specialShape === 'roof_half_high') return wy + 1.55;
      if (aboveDef?.specialShape === 'roof_slope') return wy + 1.32;
    }
    return wy + 1.0;
  }

  private getWallSwitchBackOffset(wx: number, wy: number, wz: number, rot: BlockRotation): number {
    // Behind direction (where wall lives) relative to switch voxel
    const bx = rot === 1 ? wx - 1 : rot === 3 ? wx + 1 : wx;
    const bz = rot === 0 ? wz - 1 : rot === 2 ? wz + 1 : wz;
    const behindId = this.getBlock(bx, wy, bz);
    if (behindId === BlockId.AIR) return 0.0;
    const behindDef = BLOCKS[behindId];
    if (!behindDef || behindDef.specialShape) return 0.0;
    const bm = unpackMeta(this.getBlockMeta(bx, wy, bz));
    if (bm.shape === BlockShape.WALL_CENTER) {
      // Wall thickness sits at 0.37..0.63 in the neighbor voxel -> distance from shared boundary is 0.37
      return -0.37;
    }
    if (bm.shape === BlockShape.WALL_EDGE) {
      const cols = getLocalColliders(bm.shape, bm.rot, undefined, false, 'center', bm.nibSide, bm.nibSize);
      if (cols.length > 0) {
        let bestDist = 0;
        if (rot === 0) bestDist = Math.max(0, 1 - Math.max(...cols.map((c) => c.maxZ)));
        else if (rot === 2) bestDist = Math.max(0, Math.min(...cols.map((c) => c.minZ)));
        else if (rot === 1) bestDist = Math.max(0, 1 - Math.max(...cols.map((c) => c.maxX)));
        else if (rot === 3) bestDist = Math.max(0, Math.min(...cols.map((c) => c.minX)));
        return -Math.min(0.78, bestDist);
      }
    }
    return 0.0;
  }

  private emitCeilingLamp(buf: MeshBuffers, wx: number, wy: number, wz: number, isOn: boolean): void {
    const mountOffset = this.getCeilingLampMountY(wx, wy, wz) - wy;
    const whiteMat = this.makeUniformFaces(TileIndex.CONCRETE_WHITE);
    const socketMat = this.makeUniformFaces(TileIndex.IRON_METAL);
    const bulbMat = this.makeUniformFaces(TileIndex.BULB_GLASS);

    // Ceiling drop stem if snapped up into sloped rafters
    if (mountOffset > 1.02) {
      emitSubBox(buf, wx, wy, wz, 0, 0.47, 0.96, 0.47, 0.53, mountOffset, 0.53, socketMat, false, 0.62);
    }

    // Round-ish stepped white ceiling plafon rosette
    emitSubBox(buf, wx, wy, wz, 0, 0.34, mountOffset - 0.045, 0.34, 0.66, mountOffset, 0.66, whiteMat, false, 0.97);
    emitSubBox(buf, wx, wy, wz, 0, 0.38, mountOffset - 0.075, 0.38, 0.62, mountOffset - 0.045, 0.62, whiteMat, false, 0.92);

    // Metallic threaded socket collar
    emitSubBox(buf, wx, wy, wz, 0, 0.425, mountOffset - 0.145, 0.425, 0.575, mountOffset - 0.075, 0.575, socketMat, false, 0.72);

    // Frosted LED bulb neck + glowing opal globe
    const glowTint = isOn ? 1.85 : 0.88;
    emitSubBox(buf, wx, wy, wz, 0, 0.415, mountOffset - 0.185, 0.415, 0.585, mountOffset - 0.145, 0.585, bulbMat, isOn, glowTint);
    emitSubBox(buf, wx, wy, wz, 0, 0.37, mountOffset - 0.315, 0.37, 0.63, mountOffset - 0.185, 0.63, bulbMat, isOn, glowTint);
    emitSubBox(buf, wx, wy, wz, 0, 0.415, mountOffset - 0.365, 0.415, 0.585, mountOffset - 0.315, 0.585, bulbMat, isOn, glowTint);
  }

  private emitWallSwitch(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    isOn: boolean,
    isWired: boolean
  ): void {
    const zBack = this.getWallSwitchBackOffset(wx, wy, wz, rot);
    const whiteMat = this.makeUniformFaces(TileIndex.CONCRETE_WHITE);
    const darkMat = this.makeUniformFaces(TileIndex.IRON_METAL);
    const rockerMat = this.makeUniformFaces(TileIndex.CONCRETE_WHITE);
    const ledMat = this.makeUniformFaces(isWired ? TileIndex.BULB_GLASS : TileIndex.BRICKS);

    // 4x2 glossy white Brazilian wall plate ("espelho")
    const x0 = 0.375;
    const x1 = 0.625;
    const y0 = 0.30;
    const y1 = 0.70;
    const plateDepth = 0.036;
    emitSubBox(buf, wx, wy, wz, rot, x0, y0, zBack, x1, y1, zBack + plateDepth, whiteMat, false, 0.99);

    // Subtle thin bevel border shadow framing the modules
    emitSubBox(buf, wx, wy, wz, rot, 0.418, 0.352, zBack + plateDepth, 0.582, 0.648, zBack + plateDepth + 0.008, whiteMat, false, 0.89);

    // Top module: 3D white rocker light switch (angled UP when ON, DOWN when OFF)
    const rx0 = 0.445;
    const rx1 = 0.555;
    const rzBase = zBack + plateDepth + 0.008;
    // Upper half rocker
    emitSubBox(
      buf, wx, wy, wz, rot,
      rx0, 0.578, rzBase, rx1, 0.635, rzBase + (isOn ? 0.030 : 0.011),
      rockerMat, false, isOn ? 1.03 : 0.90
    );
    // Lower half rocker
    emitSubBox(
      buf, wx, wy, wz, rot,
      rx0, 0.520, rzBase, rx1, 0.578, rzBase + (isOn ? 0.011 : 0.030),
      rockerMat, false, isOn ? 0.90 : 1.03
    );

    // Tiny subtle indicator dot right beside rocker (warm glow when ON, subtle dark/red dot if unwired)
    if (!isWired) {
      emitSubBox(buf, wx, wy, wz, rot, 0.562, 0.622, rzBase, 0.575, 0.635, rzBase + 0.012, ledMat, true, 0.95);
    } else if (isOn) {
      emitSubBox(buf, wx, wy, wz, rot, 0.562, 0.622, rzBase, 0.575, 0.635, rzBase + 0.012, ledMat, true, 1.45);
    }

    // Bottom module: NBR 14136 hexagonal recessed 3-pin outlet
    const ox0 = 0.438;
    const ox1 = 0.562;
    const oy0 = 0.368;
    const oy1 = 0.468;
    const ozFront = zBack + plateDepth + 0.012;
    // Recessed charcoal well backing
    emitSubBox(buf, wx, wy, wz, rot, ox0 + 0.012, oy0 + 0.012, zBack + plateDepth + 0.004, ox1 - 0.012, oy1 - 0.012, ozFront, darkMat, false, 0.42);
    // Molded stepped rim mimicking hexagonal NBR 14136 recess
    emitSubBox(buf, wx, wy, wz, rot, ox0 + 0.016, oy1 - 0.012, zBack + plateDepth + 0.004, ox1 - 0.016, oy1, ozFront + 0.008, whiteMat, false, 0.92);
    emitSubBox(buf, wx, wy, wz, rot, ox0 + 0.016, oy0, zBack + plateDepth + 0.004, ox1 - 0.016, oy0 + 0.012, ozFront + 0.008, whiteMat, false, 0.92);
    emitSubBox(buf, wx, wy, wz, rot, ox0, oy0 + 0.024, zBack + plateDepth + 0.004, ox0 + 0.016, oy1 - 0.024, ozFront + 0.008, whiteMat, false, 0.92);
    emitSubBox(buf, wx, wy, wz, rot, ox1 - 0.016, oy0 + 0.024, zBack + plateDepth + 0.004, ox1, oy1 - 0.024, ozFront + 0.008, whiteMat, false, 0.92);

    // 3 dark NBR 14136 round socket holes (left, right, offset center ground)
    const hz = ozFront + 0.003;
    emitSubBox(buf, wx, wy, wz, rot, 0.464, 0.402, ozFront - 0.004, 0.479, 0.418, hz, darkMat, false, 0.08);
    emitSubBox(buf, wx, wy, wz, rot, 0.521, 0.402, ozFront - 0.004, 0.536, 0.418, hz, darkMat, false, 0.08);
    emitSubBox(buf, wx, wy, wz, rot, 0.4925, 0.427, ozFront - 0.004, 0.5075, 0.443, hz, darkMat, false, 0.08);
  }

  private emitGrassTuft(
    buf: MeshBuffers,
    gx: number,
    gy: number,
    gz: number,
    width: number,
    height: number,
    baseAngle: number,
    tint: number
  ): void {
    const halfW = width * 0.5;
    const baseY = gy - 0.025;
    const topY = gy + height;
    const rootShade = 0.88 * tint;
    const tipShade = 1.08 * tint;

    for (let p = 0; p < 3; p++) {
      const theta = baseAngle + (p * Math.PI) / 3;
      const dx = Math.cos(theta) * halfW;
      const dz = Math.sin(theta) * halfW;
      const base = buf.pos.length / 3;

      buf.pos.push(
        gx - dx, baseY, gz - dz,
        gx + dx, baseY, gz + dz,
        gx + dx, topY, gz + dz,
        gx - dx, topY, gz - dz
      );
      buf.norm.push(
        0, 1, 0,
        0, 1, 0,
        0, 1, 0,
        0, 1, 0
      );
      buf.uv.push(
        0, 0,
        1, 0,
        1, 1,
        0, 1
      );
      buf.col.push(
        rootShade, rootShade, rootShade, 1,
        rootShade, rootShade, rootShade, 1,
        tipShade, tipShade, tipShade, 1,
        tipShade, tipShade, tipShade, 1
      );
      buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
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
    emissive: boolean,
    faceOverrides?: BlockFaceOverrides
  ): void {
    const conn = this.getWallCenterConnections(wx, wy, wz, rot);
    // Center core
    emitSubBox(buf, wx, wy, wz, 0, 0.37, 0.0, 0.37, 0.63, 1.0, 0.63, faces, emissive, 1.0, faceOverrides);
    if (conn.negX) emitSubBox(buf, wx, wy, wz, 0, 0.0, 0.0, 0.37, 0.37, 1.0, 0.63, faces, emissive, 1.0, faceOverrides);
    if (conn.posX) emitSubBox(buf, wx, wy, wz, 0, 0.63, 0.0, 0.37, 1.0, 1.0, 0.63, faces, emissive, 1.0, faceOverrides);
    if (conn.negZ) emitSubBox(buf, wx, wy, wz, 0, 0.37, 0.0, 0.0, 0.63, 1.0, 0.37, faces, emissive, 1.0, faceOverrides);
    if (conn.posZ) emitSubBox(buf, wx, wy, wz, 0, 0.37, 0.0, 0.63, 0.63, 1.0, 1.0, faces, emissive, 1.0, faceOverrides);
  }

  private emitAutoWallEdge(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    rot: BlockRotation,
    faces: BoxFaceUVs,
    emissive: boolean,
    faceOverrides?: BlockFaceOverrides
  ): void {
    const rects = this.getWallEdgeRects(wx, wy, wz, rot);
    for (const [x0, z0, x1, z1] of rects) {
      emitSubBox(buf, wx, wy, wz, 0, x0, 0.0, z0, x1, 1.0, z1, faces, emissive, 1.0, faceOverrides);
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
    emissive: boolean,
    faceOverrides?: BlockFaceOverrides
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
      if (shape === BlockShape.THIN_RAMP) {
        emitThinCornerRampMesh(buf, wx, wy, wz, outerCornerRot, faces, emissive, faceOverrides);
      } else {
        emitCornerRampMesh(buf, wx, wy, wz, outerCornerRot, faces, emissive, faceOverrides);
      }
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
      if (shape === BlockShape.THIN_RAMP) {
        emitThinInnerCornerRampMesh(buf, wx, wy, wz, innerCornerRot, faces, emissive, faceOverrides);
      } else {
        emitInnerCornerRampMesh(buf, wx, wy, wz, innerCornerRot, faces, emissive, faceOverrides);
      }
      if (shape === BlockShape.ROOF_TIMBER) {
        this.emitTimberCornerFascia(buf, wx, wy, wz, innerCornerRot, woodFaces, true);
      }
      return;
    }

    emitSculptedShapeMesh(buf, wx, wy, wz, shape, rot, faces, woodFaces, emissive, faceOverrides);
  }

  private isCeramicAt(wx: number, wy: number, wz: number): boolean {
    if (!this.inYBounds(wy)) return false;
    if (BLOCKS[this.getBlock(wx, wy, wz)]?.specialShape === 'ceramic') return true;
    return this.underCeramics.has(this.blockKey(wx, wy, wz));
  }

  private hasCeramicForDoor(wx: number, bottomY: number, wz: number): boolean {
    if (this.isCeramicAt(wx, bottomY, wz) || this.isCeramicAt(wx, bottomY - 1, wz)) {
      return true;
    }
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (dx === 0 && dz === 0) continue;
        if (this.isCeramicAt(wx + dx, bottomY, wz + dz)) return true;
      }
    }
    return false;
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
    const isWhiteFlat = blockId === BlockId.DOOR_WHITE;
    const isVeneziana = blockId === BlockId.DOOR_VENEZIANA;
    const frameFaces = this.makeUniformFaces(
      isVeneziana
        ? TileIndex.DOOR_VENEZIANA_WHITE
        : isWhiteFlat
          ? TileIndex.DOOR_WHITE_FRAME
          : isModern
            ? TileIndex.DOOR_MODERN_PANEL
            : TileIndex.LOG_SIDE
    );
    const panelFaces = this.makeUniformFaces(
      isVeneziana
        ? TileIndex.DOOR_VENEZIANA_WHITE
        : isWhiteFlat
          ? TileIndex.DOOR_WHITE_PANEL
          : isModern
            ? TileIndex.DOOR_MODERN_PANEL
            : TileIndex.DOOR_WOOD_PANEL
    );
    const handleFaces = this.makeUniformFaces(
      isVeneziana
        ? TileIndex.DOOR_VENEZIANA_METAL
        : isWhiteFlat
          ? TileIndex.IRON_METAL
          : isModern
            ? TileIndex.GLASS
            : TileIndex.BRASS_METAL
    );
    const louverFaces = this.makeUniformFaces(TileIndex.DOOR_VENEZIANA_LOUVER);
    const glassFaces = this.makeUniformFaces(TileIndex.GLASS);

    const { z0, z1, flipSwing } = getDoorBoundsForAlignment(alignment);
    const frameZ0 = Math.max(0.0, z0 - 0.03);
    const frameZ1 = Math.min(1.0, z1 + 0.03);
    const { extLeft, extRight, xStart, xEnd } = this.getDoorSpanBounds(wx, wy, wz, rot, topHalf, alignment, blockId);
    const spanW = Math.max(0.14, xEnd - xStart);
    const jambT = Math.min(0.09, spanW * 0.14);
    const venezianaLayout = isVeneziana ? getVenezianaDoorLayout(xStart, xEnd, extLeft, extRight) : null;
    const leafStart = venezianaLayout ? venezianaLayout.leafStart : xStart + jambT;
    const leafEnd = venezianaLayout ? venezianaLayout.leafEnd : xEnd - jambT;
    const leafW = Math.max(0.08, leafEnd - leafStart);
    const bottomY = topHalf && wy > 0 ? wy - 1 : wy;
    const overCeramic = !topHalf && this.hasCeramicForDoor(wx, bottomY, wz);
    const jambY0 = overCeramic ? 0.082 : 0.0;
    const leafY0 = overCeramic ? 0.088 : 0.0;
    const frameTint = isWhiteFlat || isVeneziana ? 1.0 : 0.85;
    const zMid = (z0 + z1) * 0.5;

    if (venezianaLayout) {
      // Outer left & right white jambs + inner divider posts separating fixed veneziana sidelights from swinging leaf
      if (venezianaLayout.leftSideX0 > venezianaLayout.xStart + 0.002) {
        emitSubBox(opBuf, wx, wy, wz, rot, venezianaLayout.xStart, jambY0, frameZ0, venezianaLayout.leftSideX0, 1.0, frameZ1, frameFaces, false, 0.99);
      }
      if (venezianaLayout.leafStart > venezianaLayout.leftSideX1 + 0.002) {
        emitSubBox(opBuf, wx, wy, wz, rot, venezianaLayout.leftSideX1, jambY0, frameZ0, venezianaLayout.leafStart, 1.0, frameZ1, frameFaces, false, 0.99);
      }
      if (venezianaLayout.rightSideX0 > venezianaLayout.leafEnd + 0.002) {
        emitSubBox(opBuf, wx, wy, wz, rot, venezianaLayout.leafEnd, jambY0, frameZ0, venezianaLayout.rightSideX0, 1.0, frameZ1, frameFaces, false, 0.99);
      }
      if (venezianaLayout.xEnd > venezianaLayout.rightSideX1 + 0.002) {
        emitSubBox(opBuf, wx, wy, wz, rot, venezianaLayout.rightSideX1, jambY0, frameZ0, venezianaLayout.xEnd, 1.0, frameZ1, frameFaces, false, 0.99);
      }

      if (topHalf) {
        // Slimmer continuous header rail across entire span so the door leaf looks taller and grander
        emitSubBox(opBuf, wx, wy, wz, rot, venezianaLayout.xStart, 0.95, frameZ0, venezianaLayout.xEnd, 1.0, frameZ1, frameFaces, false, 1.0);
      }

      const emitSidelight = (sx0: number, sx1: number) => {
        if (sx1 - sx0 < 0.025) return;
        const insetZ0 = Math.max(0.01, zMid - 0.028);
        const insetZ1 = Math.min(0.99, zMid + 0.028);
        if (!topHalf) {
          // Bottom kick rail
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, jambY0, z0, sx1, Math.min(0.20, jambY0 + 0.08), z1, panelFaces, false, 0.98);
          // Lower solid panel
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, Math.min(0.20, jambY0 + 0.08), insetZ0, sx1, 0.36, insetZ1, panelFaces, false, 0.94);
          // Horizontal divider rail
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, 0.36, z0, sx1, 0.42, z1, panelFaces, false, 1.0);
          // Lower-middle slatted veneziana louver vent
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, 0.42, insetZ0, sx1, 0.95, insetZ1, louverFaces, false, 0.98);
          // Top rail meeting upper half
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, 0.95, z0, sx1, 1.0, z1, panelFaces, false, 1.0);
        } else {
          // Lower divider rail
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, 0.0, z0, sx1, 0.06, z1, panelFaces, false, 1.0);
          // Middle solid flat panel (matching photo)
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, 0.06, insetZ0, sx1, 0.38, insetZ1, panelFaces, false, 0.94);
          // Horizontal divider rail
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, 0.38, z0, sx1, 0.44, z1, panelFaces, false, 1.0);
          // Upper slatted veneziana louver vent
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, 0.44, insetZ0, sx1, 0.91, insetZ1, louverFaces, false, 0.98);
          // Top rail under header
          emitSubBox(opBuf, wx, wy, wz, rot, sx0, 0.91, z0, sx1, 0.95, z1, panelFaces, false, 1.0);
        }
      };

      emitSidelight(venezianaLayout.leftSideX0, venezianaLayout.leftSideX1);
      emitSidelight(venezianaLayout.rightSideX0, venezianaLayout.rightSideX1);
    } else {
      // Outer door jambs (batente) aligned with wall plane and resting cleanly above ceramic floors
      emitSubBox(opBuf, wx, wy, wz, rot, xStart, jambY0, frameZ0, leafStart, 1.0, frameZ1, frameFaces, false, frameTint);
      emitSubBox(opBuf, wx, wy, wz, rot, leafEnd, jambY0, frameZ0, xEnd, 1.0, frameZ1, frameFaces, false, frameTint);
      if (topHalf) {
        emitSubBox(opBuf, wx, wy, wz, rot, leafStart, 0.91, frameZ0, leafEnd, 1.0, frameZ1, frameFaces, false, frameTint);
      }
    }

    // Hinged Door Leaf (rotates 90° around hinge x=leafStart)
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
        // Swing 90° into +Z keeping exact 1:1 door dimensions (never shrink leaf when opening)
        const ox0 = leafStart + (lz0 - z0);
        const ox1 = leafStart + (lz1 - z0);
        const oz0 = z0 + 0.02 + (x0 - leafStart);
        const oz1 = z0 + 0.02 + (x1 - leafStart);
        emitSubBox(buf, wx, wy, wz, rot, ox0, y0, oz0, ox1, y1, oz1, faces, false, tint);
      } else {
        // Swing 90° into -Z keeping exact 1:1 door dimensions when aligned to back edge
        const ox0 = leafStart + (lz0 - z0);
        const ox1 = leafStart + (lz1 - z0);
        const oz1 = z1 - 0.02 - (x0 - leafStart);
        const oz0 = z1 - 0.02 - (x1 - leafStart);
        emitSubBox(buf, wx, wy, wz, rot, ox0, y0, oz0, ox1, y1, oz1, faces, false, tint);
      }
    };

    if (!topHalf) {
      if (isVeneziana) {
        const coreZ0 = Math.max(0.01, zMid - 0.025);
        const coreZ1 = Math.min(0.99, zMid + 0.025);
        const stileW = Math.min(0.095, leafW * 0.14);
        const innerMulW = Math.min(0.048, leafW * 0.068);
        const kickTop = Math.min(0.24, leafY0 + 0.14);

        // Recessed solid core backing so all almofada panels show crisp 3D shadow relief
        leafBox(leafStart, leafY0, coreZ0, leafEnd, 1.0, coreZ1, panelFaces, opBuf, 0.90);
        // Left & right vertical stiles
        leafBox(leafStart, leafY0, z0, leafStart + stileW, 1.0, z1, panelFaces, opBuf, 1.0);
        leafBox(leafEnd - stileW, leafY0, z0, leafEnd, 1.0, z1, panelFaces, opBuf, 1.0);
        // Bottom kick rail
        leafBox(leafStart + stileW, leafY0, z0, leafEnd - stileW, kickTop, z1, panelFaces, opBuf, 0.99);
        // Mid horizontal lock rail
        leafBox(leafStart + stileW, 0.62, z0, leafEnd - stileW, 0.70, z1, panelFaces, opBuf, 1.0);
        // Top divider rail separating wide lock-band panel from upper half
        leafBox(leafStart + stileW, 0.94, z0, leafEnd - stileW, 1.0, z1, panelFaces, opBuf, 1.0);

        // 2 raised vertical mullions forming 3 classic lower almofadas
        const innerW = Math.max(0.06, leafW - stileW * 2);
        const bayW = (innerW - innerMulW * 2) / 3;
        if (bayW > 0.03) {
          const m1 = leafStart + stileW + bayW;
          const m2 = m1 + innerMulW + bayW;
          leafBox(m1, kickTop, z0, m1 + innerMulW, 0.62, z1, panelFaces, opBuf, 1.0);
          leafBox(m2, kickTop, z0, m2 + innerMulW, 0.62, z1, panelFaces, opBuf, 1.0);
          // Slightly proud beveled centers inside each lower bay
          for (let i = 0; i < 3; i++) {
            const bx0 = leafStart + stileW + i * (bayW + innerMulW) + 0.015;
            const bx1 = leafStart + stileW + i * (bayW + innerMulW) + bayW - 0.015;
            if (bx1 > bx0 + 0.01) {
              leafBox(bx0, kickTop + 0.025, Math.max(0.01, coreZ0 - 0.009), bx1, 0.595, Math.min(0.99, coreZ1 + 0.009), panelFaces, opBuf, 0.95);
            }
          }
        }

        // Wide horizontal upper-middle recessed almofada band (matching photo)
        if (leafEnd - stileW > leafStart + stileW + 0.04) {
          leafBox(
            leafStart + stileW + 0.02,
            0.725,
            Math.max(0.01, coreZ0 - 0.009),
            leafEnd - stileW - 0.02,
            0.915,
            Math.min(0.99, coreZ1 + 0.009),
            panelFaces,
            opBuf,
            0.95
          );
        }

        // Ornate brushed-silver vertical escutcheon lock plate + handle + keyhole on BOTH faces
        const plateW = Math.min(0.044, stileW * 0.62);
        const plateX1 = leafEnd - Math.max(0.012, (stileW - plateW) * 0.45);
        const plateX0 = plateX1 - plateW;
        const plateMidX = (plateX0 + plateX1) * 0.5;
        leafBox(plateX0, 0.69, Math.max(0.0, z0 - 0.02), plateX1, 0.95, Math.min(1.0, z1 + 0.02), handleFaces, opBuf, 0.98);
        // Tapered pointed tips matching classic lock plate
        leafBox(plateMidX - plateW * 0.28, 0.665, Math.max(0.0, z0 - 0.018), plateMidX + plateW * 0.28, 0.975, Math.min(1.0, z1 + 0.018), handleFaces, opBuf, 0.98);
        // Handle lever/knob protruding both sides
        const leverLen = Math.min(0.105, leafW * 0.16);
        leafBox(plateMidX - leverLen, 0.825, Math.max(0.0, z0 - 0.058), plateMidX + plateW * 0.35, 0.865, Math.min(1.0, z1 + 0.058), handleFaces, opBuf, 1.04);
        // Keyhole shadow slot
        leafBox(plateMidX - 0.008, 0.725, Math.max(0.0, z0 - 0.025), plateMidX + 0.008, 0.768, Math.min(1.0, z1 + 0.025), this.makeUniformFaces(TileIndex.IRON_METAL), opBuf, 0.55);
      } else if (isWhiteFlat) {
        // Smooth flat white door leaf + sleek dark graphite vertical lock plate, lever handle, and lower latch
        leafBox(leafStart, leafY0, z0, leafEnd, 1.0, z1, panelFaces, opBuf, 1.0);
        const lockEdge = Math.min(0.05, leafW * 0.10);
        const plateW = Math.min(0.036, leafW * 0.08);
        const leverLen = Math.min(0.115, leafW * 0.25);
        const lockX1 = leafEnd - lockEdge;
        const lockX0 = lockX1 - plateW;
        // Vertical escutcheon plate
        leafBox(lockX0, 0.77, Math.max(0.0, z0 - 0.022), lockX1, 0.96, Math.min(1.0, z1 + 0.022), handleFaces, opBuf, 0.72);
        // Upper lever handle
        leafBox(lockX1 - leverLen, 0.875, Math.max(0.0, z0 - 0.052), lockX1 - 0.004, 0.905, Math.min(1.0, z1 + 0.052), handleFaces, opBuf, 0.62);
        // Lower keyhole / privacy thumb-turn bar
        leafBox(lockX1 - leverLen * 0.75, 0.805, Math.max(0.0, z0 - 0.042), lockX1 - 0.004, 0.832, Math.min(1.0, z1 + 0.042), handleFaces, opBuf, 0.68);
      } else {
        // Bottom half: sturdy solid door body + raised inset + 3D handle
        const insetPad = leafW * 0.13;
        const handleInset = Math.min(0.19, leafW * 0.45);
        const handleEdge = Math.min(0.05, leafW * 0.12);
        const handlePost = Math.min(0.12, leafW * 0.30);
        leafBox(leafStart, leafY0, z0, leafEnd, 1.0, z1, panelFaces);
        if (leafEnd - insetPad > leafStart + insetPad + 0.02) {
          leafBox(
            leafStart + insetPad,
            overCeramic ? 0.17 : 0.12,
            Math.max(0.01, z0 - 0.015),
            leafEnd - insetPad,
            0.78,
            Math.min(0.99, z1 + 0.015),
            panelFaces,
            opBuf,
            0.92
          );
        }
        leafBox(
          leafEnd - handleInset,
          0.84,
          Math.max(0.0, z0 - 0.05),
          leafEnd - handleEdge,
          0.91,
          Math.min(1.0, z1 + 0.05),
          handleFaces,
          opBuf,
          1.05
        );
        leafBox(
          leafEnd - handlePost,
          0.82,
          Math.max(0.0, z0 - 0.04),
          leafEnd - Math.min(0.06, handleEdge),
          0.93,
          Math.min(1.0, z1 + 0.04),
          handleFaces,
          opBuf,
          0.95
        );
      }
    } else if (isVeneziana) {
      const postigoOpen = this.isPostigoOpen(wx, bottomY, wz);
      const coreZ0 = Math.max(0.01, zMid - 0.025);
      const coreZ1 = Math.min(0.99, zMid + 0.025);
      const stileW = Math.min(0.095, leafW * 0.14);
      const innerMulW = Math.min(0.048, leafW * 0.068);
      const innerW = Math.max(0.06, leafW - stileW * 2);
      const bayW = (innerW - innerMulW * 2) / 3;

      // Left & right vertical stiles
      leafBox(leafStart, 0.0, z0, leafStart + stileW, 0.95, z1, panelFaces, opBuf, 1.0);
      leafBox(leafEnd - stileW, 0.0, z0, leafEnd, 0.95, z1, panelFaces, opBuf, 1.0);
      // Bottom & top rails
      leafBox(leafStart + stileW, 0.0, z0, leafEnd - stileW, 0.08, z1, panelFaces, opBuf, 1.0);
      leafBox(leafStart + stileW, 0.82, z0, leafEnd - stileW, 0.95, z1, panelFaces, opBuf, 1.0);

      if (bayW > 0.03) {
        const m1 = leafStart + stileW + bayW;
        const m2 = m1 + innerMulW + bayW;
        // Solid recessed core for LEFT and RIGHT bays (center bay stays open when postigoOpen is true!)
        leafBox(leafStart + stileW, 0.08, coreZ0, m1 + innerMulW, 0.82, coreZ1, panelFaces, opBuf, 0.90);
        leafBox(m2, 0.08, coreZ0, leafEnd - stileW, 0.82, coreZ1, panelFaces, opBuf, 0.90);
        if (!postigoOpen) {
          leafBox(m1 + innerMulW, 0.08, coreZ0, m2, 0.82, coreZ1, panelFaces, opBuf, 0.90);
        }

        // 2 raised vertical mullions forming 3 upper almofadas
        leafBox(m1, 0.08, z0, m1 + innerMulW, 0.82, z1, panelFaces, opBuf, 1.0);
        leafBox(m2, 0.08, z0, m2 + innerMulW, 0.82, z1, panelFaces, opBuf, 1.0);

        // Side recessed panel bevels
        const leftBx0 = leafStart + stileW + 0.015;
        const leftBx1 = m1 - 0.015;
        if (leftBx1 > leftBx0 + 0.01) {
          leafBox(leftBx0, 0.11, Math.max(0.01, coreZ0 - 0.009), leftBx1, 0.79, Math.min(0.99, coreZ1 + 0.009), panelFaces, opBuf, 0.95);
        }
        const rightBx0 = m2 + innerMulW + 0.015;
        const rightBx1 = leafEnd - stileW - 0.015;
        if (rightBx1 > rightBx0 + 0.01) {
          leafBox(rightBx0, 0.11, Math.max(0.01, coreZ0 - 0.009), rightBx1, 0.79, Math.min(0.99, coreZ1 + 0.009), panelFaces, opBuf, 0.95);
        }

        // Center hinged wooden POSTIGO shutter window (closes flush OR swings open 90° on left hinges!)
        const px0 = m1 + innerMulW - 0.012;
        const px1 = m2 + 0.012;
        const py0 = 0.10;
        const py1 = 0.80;
        const postW = px1 - px0;
        const postZ0 = Math.max(0.0, z0 - 0.028);
        const postZ1 = Math.min(1.0, z1 + 0.028);
        const postT = 0.055;

        // 2 tiny silver hinges fixed on left edge of postigo frame
        leafBox(px0 - 0.012, 0.22, Math.max(0.0, postZ0 - 0.01), px0 + 0.012, 0.31, Math.min(1.0, postZ1 + 0.01), handleFaces, opBuf, 1.0);
        leafBox(px0 - 0.012, 0.59, Math.max(0.0, postZ0 - 0.01), px0 + 0.012, 0.68, Math.min(1.0, postZ1 + 0.01), handleFaces, opBuf, 1.0);

        if (!postigoOpen) {
          // Subtle dark perimeter shadow gap behind right/bottom of closed postigo
          leafBox(px0 + 0.012, py0 - 0.012, Math.max(0.0, z0 - 0.008), px1 + 0.012, py1, Math.min(1.0, z1 + 0.008), this.makeUniformFaces(TileIndex.IRON_METAL), opBuf, 0.72);
          // Postigo outer raised frame
          leafBox(px0, py0, postZ0, px1, py1, postZ1, panelFaces, opBuf, 1.02);
          // Recessed panel center inside the postigo door
          if (postW > 0.08) {
            leafBox(px0 + 0.03, py0 + 0.06, Math.max(0.0, postZ0 - 0.004), px1 - 0.03, py1 - 0.06, Math.min(1.0, postZ1 + 0.004), panelFaces, opBuf, 0.93);
          }
          // Small silver horizontal latch/pull on right edge of postigo
          leafBox(px1 - 0.055, 0.435, Math.max(0.0, postZ0 - 0.022), px1 + 0.022, 0.465, Math.min(1.0, postZ1 + 0.022), handleFaces, opBuf, 1.04);
        } else {
          // Inner frame lip lining the open postigo window hole
          leafBox(m1 + innerMulW, 0.08, z0, m2, 0.105, z1, panelFaces, opBuf, 0.96);
          leafBox(m1 + innerMulW, 0.795, z0, m2, 0.82, z1, panelFaces, opBuf, 0.96);
          // Swing postigo shutter 90° around left hinge px0 (stays real 1:1 size!)
          const swingDir = !flipSwing ? 1 : -1;
          const pzA = !flipSwing ? postZ1 - 0.01 : postZ0 + 0.01;
          const pzB = pzA + swingDir * Math.min(0.42, postW);
          const sz0 = Math.max(0.0, Math.min(pzA, pzB));
          const sz1 = Math.min(1.0, Math.max(pzA, pzB));
          leafBox(px0, py0, sz0, px0 + postT, py1, sz1, panelFaces, opBuf, 1.02);
          // Recessed inner center on swung postigo
          if (sz1 - sz0 > 0.10) {
            leafBox(px0 - 0.004, py0 + 0.06, sz0 + 0.03, px0 + postT + 0.004, py1 - 0.06, sz1 - 0.03, panelFaces, opBuf, 0.93);
          }
          // Silver latch protruding from swung tip
          const tipZ0 = !flipSwing ? sz1 - 0.045 : sz0;
          const tipZ1 = !flipSwing ? sz1 : sz0 + 0.045;
          leafBox(px0 - 0.018, 0.435, tipZ0, px0 + postT + 0.018, 0.465, tipZ1, handleFaces, opBuf, 1.04);
        }
      } else {
        leafBox(leafStart, 0.0, coreZ0, leafEnd, 0.95, coreZ1, panelFaces, opBuf, 0.90);
      }
    } else if (isWhiteFlat) {
      // Top half: continuous smooth flat white leaf with no glass
      leafBox(leafStart, 0.0, z0, leafEnd, 0.91, z1, panelFaces, opBuf, 1.0);
    } else {
      // Top half: stiles, rails, mullion & glass
      const xMid = (leafStart + leafEnd) * 0.5;
      const stileW = Math.min(0.14, leafW * 0.22);
      const mulHalf = Math.min(0.02, leafW * 0.05);
      leafBox(leafStart, 0.0, z0, leafStart + stileW, 0.91, z1, panelFaces);
      leafBox(leafEnd - stileW, 0.0, z0, leafEnd, 0.91, z1, panelFaces);
      leafBox(leafStart + stileW, 0.0, z0, leafEnd - stileW, 0.14, z1, panelFaces);
      leafBox(leafStart + stileW, 0.77, z0, leafEnd - stileW, 0.91, z1, panelFaces);
      if (leafEnd - stileW > leafStart + stileW + mulHalf * 2 + 0.01) {
        leafBox(xMid - mulHalf, 0.14, zMid - 0.03, xMid + mulHalf, 0.77, zMid + 0.03, frameFaces, opBuf, 0.88);
      }
      if (leafEnd - stileW > leafStart + stileW + 0.01) {
        leafBox(leafStart + stileW, 0.14, zMid - 0.02, leafEnd - stileW, 0.77, zMid + 0.02, glassFaces, trBuf, 1.0);
      }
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

  private isCeramicBaseboardWall(id: BlockIdType, _shape: BlockShapeType): boolean {
    if (id === BlockId.AIR) return false;
    const def = BLOCKS[id];
    if (!def || !def.solid || def.isTool) return false;
    if (def.specialShape === 'ceramic' || def.specialShape === 'asphalt' || def.specialShape === 'iron_bars') {
      return false;
    }
    return true;
  }

  private getWallCollidersForCeramic(
    cx: number,
    wy: number,
    cz: number
  ): {
    colliders: AABB[];
    boxIsOpening: boolean[];
    isOpening: boolean;
    isWall: boolean;
    isPartialShape: boolean;
  } {
    const empty = { colliders: [], boxIsOpening: [], isOpening: false, isWall: false, isPartialShape: false };
    const st = this.getBlockState(cx, wy, cz);
    if (st.id === BlockId.AIR) return empty;
    const def = BLOCKS[st.id];
    if (!def) return empty;

    const floorFills = this.getFillPieces(cx, wy, cz)
      .filter((f) => f.minY <= 0.05 && f.maxY >= 0.20)
      .map((f) => ({
        minX: cx + f.minX,
        minY: wy + f.minY,
        minZ: cz + f.minZ,
        maxX: cx + f.maxX,
        maxY: wy + f.maxY,
        maxZ: cz + f.maxZ,
      }));

    if (def.specialShape === 'door' || def.specialShape === 'window') {
      const alignment = this.getWallAlignmentForOpening(
        cx,
        wy,
        cz,
        st.rot,
        def.specialShape === 'door',
        st.topHalf
      );
      const doorExt =
        def.specialShape === 'door'
          ? this.getDoorSpanBounds(cx, wy, cz, st.rot, st.topHalf, alignment, st.id)
          : undefined;
      const locals = getLocalColliders(st.shape, st.rot, def.specialShape, false, alignment, 'left', 2, doorExt);
      const colliders: AABB[] = locals.map((b) => ({
        minX: cx + b.minX,
        minY: wy + b.minY,
        minZ: cz + b.minZ,
        maxX: cx + b.maxX,
        maxY: wy + b.maxY,
        maxZ: cz + b.maxZ,
      }));
      const boxIsOpening: boolean[] = colliders.map(() => true);
      for (const ff of floorFills) {
        colliders.push(ff);
        boxIsOpening.push(false);
      }
      return {
        colliders,
        boxIsOpening,
        isOpening: true,
        isWall: true,
        isPartialShape: floorFills.length > 0,
      };
    }

    if (!this.isCeramicBaseboardWall(st.id, st.shape)) {
      if (floorFills.length === 0) return empty;
      return {
        colliders: floorFills,
        boxIsOpening: floorFills.map(() => false),
        isOpening: false,
        isWall: true,
        isPartialShape: true,
      };
    }

    if (st.shape === BlockShape.FULL) {
      return {
        colliders: [{ minX: cx, minY: wy, minZ: cz, maxX: cx + 1, maxY: wy + 1, maxZ: cz + 1 }],
        boxIsOpening: [false],
        isOpening: false,
        isWall: true,
        isPartialShape: false,
      };
    }

    if (st.shape === BlockShape.WALL_CENTER) {
      const conn = this.getWallCenterConnections(cx, wy, cz, st.rot);
      const boxes: AABB[] = [];
      if (conn.negX || conn.posX) {
        boxes.push({
          minX: cx + (conn.negX ? 0 : 0.37),
          minY: wy,
          minZ: cz + 0.37,
          maxX: cx + (conn.posX ? 1 : 0.63),
          maxY: wy + 1,
          maxZ: cz + 0.63,
        });
      }
      if (conn.negZ || conn.posZ) {
        boxes.push({
          minX: cx + 0.37,
          minY: wy,
          minZ: cz + (conn.negZ ? 0 : 0.37),
          maxX: cx + 0.63,
          maxY: wy + 1,
          maxZ: cz + (conn.posZ ? 1 : 0.63),
        });
      }
      if (boxes.length === 0) {
        boxes.push({ minX: cx + 0.37, minY: wy, minZ: cz + 0.37, maxX: cx + 0.63, maxY: wy + 1, maxZ: cz + 0.63 });
      }
      for (const ff of floorFills) {
        boxes.push(ff);
      }
      return {
        colliders: boxes,
        boxIsOpening: boxes.map(() => false),
        isOpening: false,
        isWall: true,
        isPartialShape: floorFills.length > 0,
      };
    }

    const cols = this.getBlockColliders(cx, wy, cz);
    return {
      colliders: cols,
      boxIsOpening: cols.map(() => false),
      isOpening: false,
      isWall: true,
      isPartialShape: true,
    };
  }

  private getWallContactOnSide(
    wx: number,
    wy: number,
    wz: number,
    dx: number,
    dz: number
  ): {
    extGap: number;
    extSpanMin: number;
    extSpanMax: number;
    isOpening: boolean;
    extraFloorRects: [number, number, number, number][];
    wallSegs: { pos: number; min: number; max: number; isOpening: boolean }[];
    sideWalls: { axisPos: number; inwardDir: 1 | -1; alongMin: number; alongMax: number }[];
  } {
    const empty = {
      extGap: 0,
      extSpanMin: 0,
      extSpanMax: 1,
      isOpening: false,
      extraFloorRects: [] as [number, number, number, number][],
      wallSegs: [] as { pos: number; min: number; max: number; isOpening: boolean }[],
      sideWalls: [] as { axisPos: number; inwardDir: 1 | -1; alongMin: number; alongMax: number }[],
    };
    const nx = wx + dx;
    const nz = wz + dz;
    const info = this.getWallCollidersForCeramic(nx, wy, nz);
    if (!info.isWall || info.colliders.length === 0) return empty;
    const neighborHasUnderCeramic = this.underCeramics.has(this.blockKey(nx, wy, nz));
    const neighborBlock = this.getBlock(nx, wy, nz);
    const isDoorNeighbor = BLOCKS[neighborBlock]?.specialShape === 'door';
    const ceramicAcross = this.isCeramicAt(nx + dx, wy, nz + dz);

    // Convert floor-touching colliders to local (wx, wy, wz) coords & measure facing span
    type LocalBox = { perp0: number; perp1: number; depthNear: number; depthFar: number; isOpening: boolean };
    const boxes: LocalBox[] = [];
    for (let i = 0; i < info.colliders.length; i++) {
      const c = info.colliders[i];
      if (c.minY > wy + 0.05 || c.maxY < wy + 0.20) continue;
      const boxOpen = info.boxIsOpening[i] ?? info.isOpening;
      if (dz === -1) {
        boxes.push({ perp0: c.minX - wx, perp1: c.maxX - wx, depthNear: wz - c.maxZ, depthFar: wz - c.minZ, isOpening: boxOpen });
      } else if (dz === 1) {
        boxes.push({ perp0: c.minX - wx, perp1: c.maxX - wx, depthNear: c.minZ - (wz + 1), depthFar: c.maxZ - (wz + 1), isOpening: boxOpen });
      } else if (dx === -1) {
        boxes.push({ perp0: c.minZ - wz, perp1: c.maxZ - wz, depthNear: wx - c.maxX, depthFar: wx - c.minX, isOpening: boxOpen });
      } else {
        boxes.push({ perp0: c.minZ - wz, perp1: c.maxZ - wz, depthNear: c.minX - (wx + 1), depthFar: c.maxX - (wx + 1), isOpening: boxOpen });
      }
    }
    if (boxes.length === 0) return empty;

    const hasMixedDoorWithJambs = info.isOpening && boxes.some((b) => !b.isOpening);

    const toLocalFloorRectBetween = (
      perp0: number,
      perp1: number,
      d0: number,
      d1: number
    ): [number, number, number, number] => {
      if (dz === -1) return [perp0, -d1, perp1, -d0];
      if (dz === 1) return [perp0, 1 + d0, perp1, 1 + d1];
      if (dx === -1) return [-d1, perp0, -d0, perp1];
      return [1 + d0, perp0, 1 + d1, perp1];
    };
    const toLocalFloorRect = (perp0: number, perp1: number, depth: number): [number, number, number, number] =>
      toLocalFloorRectBetween(perp0, perp1, 0, depth);

    const neighborHasDoorCovering = (sideSign: -1 | 1, depthNear: number): boolean => {
      const px = dx === 0 ? sideSign : 0;
      const pz = dz === 0 ? sideSign : 0;
      const adj = this.getWallCollidersForCeramic(nx + px, wy, nz + pz);
      if (!adj.isOpening) return false;
      for (let i = 0; i < adj.colliders.length; i++) {
        if (!(adj.boxIsOpening[i] ?? adj.isOpening)) continue;
        const c = adj.colliders[i];
        if (c.minY > wy + 0.05 || c.maxY < wy + 0.20) continue;
        const dNear =
          dz === -1
            ? wz - c.maxZ
            : dz === 1
              ? c.minZ - (wz + 1)
              : dx === -1
                ? wx - c.maxX
                : c.minX - (wx + 1);
        const p0 = dz !== 0 ? c.minX - wx : c.minZ - wz;
        const p1 = dz !== 0 ? c.maxX - wx : c.maxZ - wz;
        const overlapsOpenEdge = sideSign < 0 ? p0 < 0.95 && p1 > -0.05 : p1 > 0.05 && p0 < 1.05;
        if (overlapsOpenEdge && Math.abs(dNear - depthNear) <= 0.16) {
          return true;
        }
      }
      return false;
    };

    // Find wide continuous wall/opening parallel to this edge (width >= 0.60 inside [0..1])
    let bestWide: LocalBox | null = null;
    if (!hasMixedDoorWithJambs) {
      for (const b of boxes) {
        const clippedW = Math.min(1, b.perp1) - Math.max(0, b.perp0);
        if (clippedW >= 0.60 && b.depthNear >= -0.005 && b.depthNear <= 0.80) {
          if (!bestWide || b.depthNear < bestWide.depthNear) {
            bestWide = b;
          }
        }
      }
    }

    if (bestWide) {
      const extGap = Math.max(0, bestWide.depthNear);
      let extSpanMin = Math.max(0, bestWide.perp0);
      let extSpanMax = Math.min(1, bestWide.perp1);
      const extraFloorRects: [number, number, number, number][] = [];
      const wallSegs: { pos: number; min: number; max: number; isOpening: boolean }[] = [];
      const sideWalls: { axisPos: number; inwardDir: 1 | -1; alongMin: number; alongMax: number }[] = [];

      if (extGap > 0.01) {
        for (const b of boxes) {
          if (b === bestWide) continue;
          if (b.depthNear < extGap - 0.02 && b.depthFar > 0.02) {
            const bs0 = Math.max(0, b.perp0);
            const bs1 = Math.min(1, b.perp1);
            // Side arm / fillPiece blocking edge [0..0.45] or [0.55..1]
            if (b.perp0 <= 0.02 && b.perp1 < 0.45) {
              const cut = bs1;
              if (cut >= extSpanMin - 0.005) {
                extSpanMin = Math.max(extSpanMin, cut);
                if (!b.isOpening) {
                  const armDepth = Math.max(0, b.depthNear);
                  const a0 = dz === -1 || dx === -1 ? -extGap : 1;
                  const a1 = dz === -1 || dx === -1 ? -armDepth : 1 + armDepth;
                  if (a1 - a0 > 0.02) {
                    sideWalls.push({ axisPos: cut, inwardDir: 1, alongMin: a0, alongMax: a1 });
                  }
                  if (armDepth <= 0.015 && cut - bs0 >= 0.06) {
                    wallSegs.push({ pos: dz === -1 || dx === -1 ? 0 : 1, min: bs0, max: cut, isOpening: false });
                  } else if (armDepth > 0.015 && cut - bs0 >= 0.06) {
                    extraFloorRects.push(toLocalFloorRect(bs0, cut, armDepth));
                    wallSegs.push({
                      pos: dz === -1 || dx === -1 ? -armDepth : 1 + armDepth,
                      min: bs0,
                      max: cut,
                      isOpening: false,
                    });
                  }
                }
              }
            } else if (b.perp1 >= 0.98 && b.perp0 > 0.55) {
              const cut = bs0;
              if (cut <= extSpanMax + 0.005) {
                extSpanMax = Math.min(extSpanMax, cut);
                if (!b.isOpening) {
                  const armDepth = Math.max(0, b.depthNear);
                  const a0 = dz === -1 || dx === -1 ? -extGap : 1;
                  const a1 = dz === -1 || dx === -1 ? -armDepth : 1 + armDepth;
                  if (a1 - a0 > 0.02) {
                    sideWalls.push({ axisPos: cut, inwardDir: -1, alongMin: a0, alongMax: a1 });
                  }
                  if (armDepth <= 0.015 && bs1 - cut >= 0.06) {
                    wallSegs.push({ pos: dz === -1 || dx === -1 ? 0 : 1, min: cut, max: bs1, isOpening: false });
                  } else if (armDepth > 0.015 && bs1 - cut >= 0.06) {
                    extraFloorRects.push(toLocalFloorRect(cut, bs1, armDepth));
                    wallSegs.push({
                      pos: dz === -1 || dx === -1 ? -armDepth : 1 + armDepth,
                      min: cut,
                      max: bs1,
                      isOpening: false,
                    });
                  }
                }
              }
            }
          }
        }
      }

      if (extSpanMax - extSpanMin >= 0.20) {
        const wallPos = dz === -1 || dx === -1 ? -extGap : 1 + extGap;
        wallSegs.push({ pos: wallPos, min: extSpanMin, max: extSpanMax, isOpening: info.isOpening });
      } else if (wallSegs.length === 0) {
        return empty;
      }

      // Complete ceramic cleanly underneath the door opening without ever crossing to the far room side
      if (!neighborHasUnderCeramic && isDoorNeighbor) {
        const doorMidDepth = Math.max(0, Math.min(1, (bestWide.depthNear + bestWide.depthFar) * 0.5));
        const doorEndDepth = ceramicAcross
          ? doorMidDepth
          : Math.min(1.0, Math.max(doorMidDepth, bestWide.depthFar));
        if (doorEndDepth > extGap + 0.01) {
          extraFloorRects.push(toLocalFloorRectBetween(extSpanMin, extSpanMax, extGap, doorEndDepth));
        }
      }

      if (neighborHasUnderCeramic) {
        return { extGap: 0, extSpanMin, extSpanMax, isOpening: info.isOpening, extraFloorRects: [], wallSegs, sideWalls: [] };
      }

      return { extGap, extSpanMin, extSpanMax, isOpening: info.isOpening, extraFloorRects, wallSegs, sideWalls };
    }

    // Partial shapes (Bonecas of all widths, pillars, fillPieces, doors with embedded jambs, 90° rotated pieces)
    if (info.isPartialShape || hasMixedDoorWithJambs) {
      const valid = boxes
        .map((b) => ({
          ...b,
          s0: Math.max(0, b.perp0),
          s1: Math.min(1, b.perp1),
        }))
        .filter(
          (b) =>
            b.s1 - b.s0 >= 0.06 &&
            b.depthNear >= -0.005 &&
            b.depthNear <= 0.90 &&
            (isDoorNeighbor || !ceramicAcross || b.depthNear <= 0.50)
        );

      if (valid.length > 0) {
        // Use the nearest facing layer so a perpendicular 'both' Boneca or stacked fill never draws floor through its front nib
        let minDepth = Infinity;
        for (const b of valid) {
          if (b.depthNear < minDepth) minDepth = b.depthNear;
        }
        const frontBoxes = valid.filter((b) => b.depthNear <= minDepth + 0.025);
        const extGap = Math.max(0, minDepth);
        const wallPos = dz === -1 || dx === -1 ? -extGap : 1 + extGap;
        const wallSegs: { pos: number; min: number; max: number; isOpening: boolean }[] = [];
        const extraFloorRects: [number, number, number, number][] = [];

        // Merge touching solid front segments cleanly (prevents seam gaps & phantom extensions)
        const solidSorted = frontBoxes
          .filter((b) => !b.isOpening)
          .map((b) => ({ s0: b.s0, s1: b.s1 }))
          .sort((a, b) => a.s0 - b.s0);
        const mergedSolid: { s0: number; s1: number }[] = [];
        for (const seg of solidSorted) {
          const prev = mergedSolid[mergedSolid.length - 1];
          if (prev && seg.s0 <= prev.s1 + 0.02) {
            prev.s1 = Math.max(prev.s1, seg.s1);
          } else {
            mergedSolid.push({ s0: seg.s0, s1: seg.s1 });
          }
        }
        for (const seg of mergedSolid) {
          wallSegs.push({ pos: wallPos, min: seg.s0, max: seg.s1, isOpening: false });
        }

        if (neighborHasUnderCeramic) {
          return { ...empty, isOpening: info.isOpening, wallSegs };
        }

        // Complete ceramic underneath the doorway opening span between embedded Boneca jambs
        // (stops at door centerline when ceramic is on the other side, or at the outer frame face otherwise)
        if (isDoorNeighbor) {
          const fromD = extGap <= 0.015 ? 0 : extGap;
          for (const b of frontBoxes) {
            if (!b.isOpening || b.s1 - b.s0 < 0.06) continue;
            const midD = Math.max(0, Math.min(1, (b.depthNear + b.depthFar) * 0.5));
            const endD = ceramicAcross ? midD : Math.min(1.0, Math.max(midD, b.depthFar));
            if (endD > fromD + 0.01) {
              extraFloorRects.push(toLocalFloorRectBetween(b.s0, b.s1, fromD, endD));
            }
          }
          // If flush jambs were present, still emit the doorway threshold extension!
          if (extGap <= 0.015) {
            return { ...empty, isOpening: info.isOpening, extraFloorRects, wallSegs };
          }
        } else if (mergedSolid.length >= 2) {
          // Extend ceramic cleanly through an open doorway gap between two Bonecas / two fillPieces
          // stopping strictly at the jambs' own centerline/back face (never past the baseboard plane)
          const fromD = extGap <= 0.015 ? 0 : extGap;
          let minFar = Infinity;
          for (const b of frontBoxes) {
            if (!b.isOpening && b.depthFar < minFar) minFar = b.depthFar;
          }
          if (!Number.isFinite(minFar)) minFar = extGap;
          const midD = Math.max(0, Math.min(1, (fromD + minFar) * 0.5));
          const gapFillDepth = ceramicAcross ? midD : Math.min(1.0, Math.max(midD, minFar));
          if (gapFillDepth > fromD + 0.01) {
            for (let i = 0; i < mergedSolid.length - 1; i++) {
              const gapS0 = mergedSolid[i].s1;
              const gapS1 = mergedSolid[i + 1].s0;
              if (gapS1 - gapS0 < 0.20) continue;
              const blockedBehind = boxes.some(
                (b) =>
                  !b.isOpening &&
                  b.perp1 > gapS0 + 0.03 &&
                  b.perp0 < gapS1 - 0.03 &&
                  b.depthFar > fromD + 0.02 &&
                  b.depthNear < gapFillDepth - 0.02
              );
              if (!blockedBehind) {
                extraFloorRects.push(toLocalFloorRectBetween(gapS0, gapS1, fromD, gapFillDepth));
              }
            }
          }
          if (extGap <= 0.015 && extraFloorRects.length > 0) {
            return { ...empty, isOpening: info.isOpening, extraFloorRects, wallSegs };
          }
        }

        if (extGap <= 0.015) {
          // Flush partial block / fillPiece / door jamb: baseboard only
          return { ...empty, isOpening: info.isOpening, wallSegs };
        }

        // Door with embedded Boneca jambs: span [0..1] up to the door/jamb plane
        if (hasMixedDoorWithJambs) {
          return {
            extGap,
            extSpanMin: 0,
            extSpanMax: 1,
            isOpening: info.isOpening,
            extraFloorRects,
            wallSegs,
            sideWalls: [],
          };
        }

        // Non-door partial pieces (Bonecas, pillars, fillPieces, 90° rotated pieces):
        // ceramic goes strictly to each piece's own baseboard width [seg.s0..seg.s1] and depth extGap
        const first = mergedSolid[0];
        const extSpanMin = first ? first.s0 : 0;
        const extSpanMax = first ? first.s1 : 1;
        if (mergedSolid.length > 1) {
          for (let i = 1; i < mergedSolid.length; i++) {
            extraFloorRects.push(toLocalFloorRect(mergedSolid[i].s0, mergedSolid[i].s1, extGap));
          }
        }
        return {
          extGap,
          extSpanMin,
          extSpanMax,
          isOpening: info.isOpening,
          extraFloorRects,
          wallSegs,
          sideWalls: [],
        };
      }
    }

    // No wide parallel wall: check if narrow perpendicular wall touches the [0..1] boundary flush (gap <= 0.015)
    if (!info.isOpening) {
      const wallPos = dz === -1 || dx === -1 ? 0 : 1;
      const flushSegs: { pos: number; min: number; max: number; isOpening: boolean }[] = [];
      for (const b of boxes) {
        if (Math.abs(b.depthNear) <= 0.015) {
          const s0 = Math.max(0, b.perp0);
          const s1 = Math.min(1, b.perp1);
          if (s1 - s0 >= 0.08) {
            flushSegs.push({ pos: wallPos, min: s0, max: s1, isOpening: false });
          }
        }
      }
      if (flushSegs.length > 0) {
        return { ...empty, wallSegs: flushSegs };
      }
    }

    return empty;
  }

  private getCornerCeramicState(
    wx: number,
    wy: number,
    wz: number,
    sx: -1 | 1,
    sz: -1 | 1,
    extX: number,
    extZ: number
  ): {
    openPocket: boolean;
    isAir: boolean;
    isOpening: boolean;
    partialFillRect: [number, number, number, number] | null;
    blockedXFaceSeg: [number, number] | null;
    blockedZFaceSeg: [number, number] | null;
  } {
    const cx = wx + sx;
    const cz = wz + sz;
    const info = this.getWallCollidersForCeramic(cx, wy, cz);
    if (!info.isWall || info.colliders.length === 0) {
      // Never emit a floating corner square into AIR or on top of another ceramic block
      return {
        openPocket: false,
        isAir: !this.isCeramicAt(cx, wy, cz),
        isOpening: false,
        partialFillRect: null,
        blockedXFaceSeg: null,
        blockedZFaceSeg: null,
      };
    }

    const px0 = sx < 0 ? wx - extX : wx + 1;
    const px1 = sx < 0 ? wx : wx + 1 + extX;
    const pz0 = sz < 0 ? wz - extZ : wz + 1;
    const pz1 = sz < 0 ? wz : wz + 1 + extZ;
    const outerX = sx < 0 ? px0 : px1;
    const outerZ = sz < 0 ? pz0 : pz1;

    let overlapsPocket = false;
    let hasXWallBound = false;
    let hasZWallBound = false;
    let blockedXFaceSeg: [number, number] | null = null;
    let blockedZFaceSeg: [number, number] | null = null;
    let maxAllowedX = sx < 0 ? px0 : px1;
    let maxAllowedZ = sz < 0 ? pz0 : pz1;
    let anchorBlocked = false;
    const anchorX = sx < 0 ? wx - 0.02 : wx + 1.02;
    const anchorZ = sz < 0 ? wz - 0.02 : wz + 1.02;

    for (let i = 0; i < info.colliders.length; i++) {
      const c = info.colliders[i];
      if (c.minY > wy + 0.05 || c.maxY < wy + 0.20) continue;
      const boxOpen = info.boxIsOpening[i] ?? info.isOpening;
      if (!boxOpen) {
        const edgeX = sx < 0 ? c.maxX : c.minX;
        const edgeZ = sz < 0 ? c.maxZ : c.minZ;
        if (Math.abs(edgeX - outerX) <= 0.025 && c.maxZ >= pz0 - 0.025 && c.minZ <= pz1 + 0.025) {
          hasXWallBound = true;
        }
        if (Math.abs(edgeZ - outerZ) <= 0.025 && c.maxX >= px0 - 0.025 && c.minX <= px1 + 0.025) {
          hasZWallBound = true;
        }
      }
      if (c.maxX > px0 + 0.02 && c.minX < px1 - 0.02 && c.maxZ > pz0 + 0.02 && c.minZ < pz1 - 0.02) {
        overlapsPocket = true;
        if (!boxOpen) {
          if (anchorX >= c.minX - 0.01 && anchorX <= c.maxX + 0.01 && anchorZ >= c.minZ - 0.01 && anchorZ <= c.maxZ + 0.01) {
            anchorBlocked = true;
          } else {
            const xDist = sx < 0 ? wx - c.maxX : c.minX - (wx + 1);
            const zDist = sz < 0 ? wz - c.maxZ : c.minZ - (wz + 1);
            if (xDist >= zDist) {
              if (sx < 0) maxAllowedX = Math.max(maxAllowedX, c.maxX);
              else maxAllowedX = Math.min(maxAllowedX, c.minX);
            } else {
              if (sz < 0) maxAllowedZ = Math.max(maxAllowedZ, c.maxZ);
              else maxAllowedZ = Math.min(maxAllowedZ, c.minZ);
            }
          }
        }
      }
      const xBoundary = sx < 0 ? wx : wx + 1;
      const zBoundary = sz < 0 ? wz : wz + 1;
      if (
        !boxOpen &&
        (sx < 0 ? Math.abs(c.maxX - xBoundary) <= 0.015 : Math.abs(c.minX - xBoundary) <= 0.015) &&
        c.maxZ > pz0 + 0.04 &&
        c.minZ < pz1 - 0.04
      ) {
        const z0 = Math.max(pz0, c.minZ) - wz;
        const z1 = Math.min(pz1, c.maxZ) - wz;
        if (z1 - z0 >= 0.04) {
          blockedXFaceSeg = blockedXFaceSeg ? [Math.min(blockedXFaceSeg[0], z0), Math.max(blockedXFaceSeg[1], z1)] : [z0, z1];
        }
      }
      if (
        !boxOpen &&
        (sz < 0 ? Math.abs(c.maxZ - zBoundary) <= 0.015 : Math.abs(c.minZ - zBoundary) <= 0.015) &&
        c.maxX > px0 + 0.04 &&
        c.minX < px1 - 0.04
      ) {
        const x0 = Math.max(px0, c.minX) - wx;
        const x1 = Math.min(px1, c.maxX) - wx;
        if (x1 - x0 >= 0.04) {
          blockedZFaceSeg = blockedZFaceSeg ? [Math.min(blockedZFaceSeg[0], x0), Math.max(blockedZFaceSeg[1], x1)] : [x0, x1];
        }
      }
    }

    let partialFillRect: [number, number, number, number] | null = null;
    if (overlapsPocket && !anchorBlocked) {
      const rx0 = sx < 0 ? maxAllowedX - wx : 1;
      const rx1 = sx < 0 ? 0 : maxAllowedX - wx;
      const rz0 = sz < 0 ? maxAllowedZ - wz : 1;
      const rz1 = sz < 0 ? 0 : maxAllowedZ - wz;
      if (rx1 - rx0 >= 0.04 && rz1 - rz0 >= 0.04) {
        partialFillRect = [rx0, rz0, rx1, rz1];
      }
    }

    // Only fill an open corner pocket when actual wall/baseboard faces bound BOTH axes of that corner
    const enclosedOpenPocket = !overlapsPocket && hasXWallBound && hasZWallBound;

    return {
      openPocket: enclosedOpenPocket,
      isAir: false,
      isOpening: info.isOpening,
      partialFillRect,
      blockedXFaceSeg: overlapsPocket ? blockedXFaceSeg : null,
      blockedZFaceSeg: overlapsPocket ? blockedZFaceSeg : null,
    };
  }

  private buildCeramicFloorAndBaseboardPlan(
    wx: number,
    wy: number,
    wz: number
  ): {
    floorRects: [number, number, number, number][];
    mergedSingleRect: [number, number, number, number] | null;
    hBaseboards: { zWall: number; inwardDir: 1 | -1; x0: number; x1: number }[];
    vBaseboards: { xWall: number; inwardDir: 1 | -1; z0: number; z1: number }[];
  } {
    const cNegZ = this.getWallContactOnSide(wx, wy, wz, 0, -1);
    const cPosZ = this.getWallContactOnSide(wx, wy, wz, 0, 1);
    const cNegX = this.getWallContactOnSide(wx, wy, wz, -1, 0);
    const cPosX = this.getWallContactOnSide(wx, wy, wz, 1, 0);

    const floorRects: [number, number, number, number][] = [[0, 0, 1, 1]];
    const hBaseboards: { zWall: number; inwardDir: 1 | -1; x0: number; x1: number }[] = [];
    const vBaseboards: { xWall: number; inwardDir: 1 | -1; z0: number; z1: number }[] = [];

    if (cNegZ.extGap > 0.01) {
      floorRects.push([cNegZ.extSpanMin, -cNegZ.extGap, cNegZ.extSpanMax, 0]);
    }
    if (cPosZ.extGap > 0.01) {
      floorRects.push([cPosZ.extSpanMin, 1, cPosZ.extSpanMax, 1 + cPosZ.extGap]);
    }
    if (cNegX.extGap > 0.01) {
      floorRects.push([-cNegX.extGap, cNegX.extSpanMin, 0, cNegX.extSpanMax]);
    }
    if (cPosX.extGap > 0.01) {
      floorRects.push([1, cPosX.extSpanMin, 1 + cPosX.extGap, cPosX.extSpanMax]);
    }
    for (const r of cNegZ.extraFloorRects) floorRects.push(r);
    for (const r of cPosZ.extraFloorRects) floorRects.push(r);
    for (const r of cNegX.extraFloorRects) floorRects.push(r);
    for (const r of cPosX.extraFloorRects) floorRects.push(r);

    for (const s of cNegZ.wallSegs) {
      if (!s.isOpening) hBaseboards.push({ zWall: s.pos, inwardDir: 1, x0: s.min, x1: s.max });
    }
    for (const sw of cNegZ.sideWalls) {
      vBaseboards.push({ xWall: sw.axisPos, inwardDir: sw.inwardDir, z0: sw.alongMin, z1: sw.alongMax });
    }

    for (const s of cPosZ.wallSegs) {
      if (!s.isOpening) hBaseboards.push({ zWall: s.pos, inwardDir: -1, x0: s.min, x1: s.max });
    }
    for (const sw of cPosZ.sideWalls) {
      vBaseboards.push({ xWall: sw.axisPos, inwardDir: sw.inwardDir, z0: sw.alongMin, z1: sw.alongMax });
    }

    for (const s of cNegX.wallSegs) {
      if (!s.isOpening) vBaseboards.push({ xWall: s.pos, inwardDir: 1, z0: s.min, z1: s.max });
    }
    for (const sw of cNegX.sideWalls) {
      hBaseboards.push({ zWall: sw.axisPos, inwardDir: sw.inwardDir, x0: sw.alongMin, x1: sw.alongMax });
    }

    for (const s of cPosX.wallSegs) {
      if (!s.isOpening) vBaseboards.push({ xWall: s.pos, inwardDir: -1, z0: s.min, z1: s.max });
    }
    for (const sw of cPosX.sideWalls) {
      hBaseboards.push({ zWall: sw.axisPos, inwardDir: sw.inwardDir, x0: sw.alongMin, x1: sw.alongMax });
    }

    // Check the 4 diagonal corner pockets when adjacent side strips meet at a corner
    const corners: Array<{
      sx: -1 | 1;
      sz: -1 | 1;
      hasX: boolean;
      hasZ: boolean;
      extX: number;
      extZ: number;
    }> = [
      {
        sx: -1,
        sz: -1,
        hasX: cNegX.extGap > 0.01 && cNegX.extSpanMin <= 0.01,
        hasZ: cNegZ.extGap > 0.01 && cNegZ.extSpanMin <= 0.01,
        extX: cNegX.extGap,
        extZ: cNegZ.extGap,
      },
      {
        sx: 1,
        sz: -1,
        hasX: cPosX.extGap > 0.01 && cPosX.extSpanMin <= 0.01,
        hasZ: cNegZ.extGap > 0.01 && cNegZ.extSpanMax >= 0.99,
        extX: cPosX.extGap,
        extZ: cNegZ.extGap,
      },
      {
        sx: -1,
        sz: 1,
        hasX: cNegX.extGap > 0.01 && cNegX.extSpanMax >= 0.99,
        hasZ: cPosZ.extGap > 0.01 && cPosZ.extSpanMin <= 0.01,
        extX: cNegX.extGap,
        extZ: cPosZ.extGap,
      },
      {
        sx: 1,
        sz: 1,
        hasX: cPosX.extGap > 0.01 && cPosX.extSpanMax >= 0.99,
        hasZ: cPosZ.extGap > 0.01 && cPosZ.extSpanMax >= 0.99,
        extX: cPosX.extGap,
        extZ: cPosZ.extGap,
      },
    ];

    for (const cn of corners) {
      if (!cn.hasX && !cn.hasZ) continue;
      const extX = cn.hasX ? cn.extX : 0;
      const extZ = cn.hasZ ? cn.extZ : 0;
      const x0 = cn.sx < 0 ? -extX : 1;
      const x1 = cn.sx < 0 ? 0 : 1 + extX;
      const z0 = cn.sz < 0 ? -extZ : 1;
      const z1 = cn.sz < 0 ? 0 : 1 + extZ;

      if (cn.hasX && cn.hasZ) {
        const cs = this.getCornerCeramicState(wx, wy, wz, cn.sx, cn.sz, extX, extZ);
        if (cs.openPocket) {
          floorRects.push([x0, z0, x1, z1]);
          if (!cs.isOpening && !cs.isAir) {
            hBaseboards.push({
              zWall: cn.sz < 0 ? z0 : z1,
              inwardDir: cn.sz < 0 ? 1 : -1,
              x0,
              x1,
            });
            vBaseboards.push({
              xWall: cn.sx < 0 ? x0 : x1,
              inwardDir: cn.sx < 0 ? 1 : -1,
              z0,
              z1,
            });
          }
        } else {
          if (cs.partialFillRect) {
            floorRects.push(cs.partialFillRect);
          }
          if (cs.blockedZFaceSeg) {
            hBaseboards.push({
              zWall: cn.sz < 0 ? 0 : 1,
              inwardDir: cn.sz < 0 ? 1 : -1,
              x0: cs.blockedZFaceSeg[0],
              x1: cs.blockedZFaceSeg[1],
            });
          }
          if (cs.blockedXFaceSeg) {
            vBaseboards.push({
              xWall: cn.sx < 0 ? 0 : 1,
              inwardDir: cn.sx < 0 ? 1 : -1,
              z0: cs.blockedXFaceSeg[0],
              z1: cs.blockedXFaceSeg[1],
            });
          }
        }
      } else if (cn.hasX) {
        const cs = this.getCornerCeramicState(wx, wy, wz, cn.sx, cn.sz, extX, 0.24);
        if (cs.blockedZFaceSeg) {
          hBaseboards.push({
            zWall: cn.sz < 0 ? 0 : 1,
            inwardDir: cn.sz < 0 ? 1 : -1,
            x0: cs.blockedZFaceSeg[0],
            x1: cs.blockedZFaceSeg[1],
          });
        }
      } else if (cn.hasZ) {
        const cs = this.getCornerCeramicState(wx, wy, wz, cn.sx, cn.sz, 0.24, extZ);
        if (cs.blockedXFaceSeg) {
          vBaseboards.push({
            xWall: cn.sx < 0 ? 0 : 1,
            inwardDir: cn.sx < 0 ? 1 : -1,
            z0: cs.blockedXFaceSeg[0],
            z1: cs.blockedXFaceSeg[1],
          });
        }
        // Tie-breaker: if there is no diagonal ceramic at (wx+sx, wy, wz+sz), fill outer corner pocket from Z-side ceramic
        if (!this.isCeramicAt(wx + cn.sx, wy, wz + cn.sz) && !this.isCeramicAt(wx + cn.sx, wy, wz)) {
          const outerFills = this.getOuterCornerPocketFills(wx, wy, wz, cn.sx, cn.sz);
          for (const r of outerFills) floorRects.push(r);
        }
      }
    }

    // Convex/outer wall corners (quina): fill the missing pocket square inside diagonal partial walls
    // (e.g., WALL_CENTER L-corner 0.37x0.37, PILLAR 0.28x0.28, WALL_EDGE corner, BONECA corner)
    const myCerId = this.getCeramicTypeAt(wx, wy, wz);
    for (const cn of corners) {
      if (cn.hasX || cn.hasZ) continue;
      const adjXId = this.getCeramicTypeAt(wx + cn.sx, wy, wz);
      const adjZId = this.getCeramicTypeAt(wx, wy, wz + cn.sz);
      if (adjXId === BlockId.AIR && adjZId === BlockId.AIR) continue;
      // Avoid pushing a mismatched tiny corner square into another room's ceramic
      if (adjXId !== myCerId && adjZId !== myCerId) continue;
      const outerFills = this.getOuterCornerPocketFills(wx, wy, wz, cn.sx, cn.sz);
      for (const r of outerFills) floorRects.push(r);
    }

    // Check if floorRects form a single seamless bounding rectangle
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    let totalArea = 0;
    for (const [rx0, rz0, rx1, rz1] of floorRects) {
      if (rx0 < minX) minX = rx0;
      if (rz0 < minZ) minZ = rz0;
      if (rx1 > maxX) maxX = rx1;
      if (rz1 > maxZ) maxZ = rz1;
      totalArea += (rx1 - rx0) * (rz1 - rz0);
    }
    const bboxArea = (maxX - minX) * (maxZ - minZ);
    const mergedSingleRect: [number, number, number, number] | null =
      Math.abs(bboxArea - totalArea) < 1e-4 ? [minX, minZ, maxX, maxZ] : null;

    return { floorRects, mergedSingleRect, hBaseboards, vBaseboards };
  }

  private emitSleekBaseboards(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    hBaseboards: { zWall: number; inwardDir: 1 | -1; x0: number; x1: number }[],
    vBaseboards: { xWall: number; inwardDir: 1 | -1; z0: number; z1: number }[],
    tileFaces: BoxFaceUVs,
    groutFaces: BoxFaceUVs,
    perMeterCount: 2 | 3
  ): void {
    const BASE_H = 0.172;
    const GROUT_H = 0.175;
    const BASE_T = 0.014;
    const GROUT_T = 0.009;
    const JOINT_HALF = perMeterCount === 3 ? 0.007 : 0.011;

    const buildSegs = (start: number, end: number): [number, number][] => {
      const segs: [number, number][] = [];
      const kMin = Math.floor(start * perMeterCount + 1e-5);
      const kMax = Math.floor(end * perMeterCount - 1e-5);
      for (let k = kMin; k <= kMax; k++) {
        const s0 = Math.max(start, k / perMeterCount + JOINT_HALF);
        const s1 = Math.min(end, (k + 1) / perMeterCount - JOINT_HALF);
        if (s1 - s0 > 0.025) {
          segs.push([s0, s1]);
        }
      }
      return segs;
    };

    for (const hb of hBaseboards) {
      let xStart = hb.x0;
      let xEnd = hb.x1;
      for (const vb of vBaseboards) {
        if (vb.z0 <= hb.zWall + 0.02 && vb.z1 >= hb.zWall - 0.02) {
          if (Math.abs(vb.xWall - xStart) < 0.02 && vb.inwardDir === 1) {
            xStart += BASE_T;
          }
          if (Math.abs(vb.xWall - xEnd) < 0.02 && vb.inwardDir === -1) {
            xEnd -= BASE_T;
          }
        }
      }
      if (xEnd - xStart <= 0.025) continue;

      const zG0 = hb.inwardDir === 1 ? hb.zWall : hb.zWall - GROUT_T;
      const zG1 = hb.inwardDir === 1 ? hb.zWall + GROUT_T : hb.zWall;
      emitSubBox(buf, wx, wy, wz, 0, xStart, 0.082, zG0, xEnd, GROUT_H, zG1, groutFaces, false, 0.96);

      const zB0 = hb.inwardDir === 1 ? hb.zWall : hb.zWall - BASE_T;
      const zB1 = hb.inwardDir === 1 ? hb.zWall + BASE_T : hb.zWall;
      const segs = buildSegs(xStart, xEnd);
      for (let i = 0; i < segs.length; i++) {
        const [cx0, cx1] = segs[i];
        const shade = perMeterCount === 3 ? 0.95 + hash2D(wx * 3 + i, wz, 513) * 0.05 : 1.0;
        emitSubBox(buf, wx, wy, wz, 0, cx0, 0.082, zB0, cx1, BASE_H, zB1, tileFaces, false, shade);
      }
    }

    for (const vb of vBaseboards) {
      const zStart = vb.z0;
      const zEnd = vb.z1;
      if (zEnd - zStart <= 0.025) continue;

      const xG0 = vb.inwardDir === 1 ? vb.xWall : vb.xWall - GROUT_T;
      const xG1 = vb.inwardDir === 1 ? vb.xWall + GROUT_T : vb.xWall;
      emitSubBox(buf, wx, wy, wz, 0, xG0, 0.082, zStart, xG1, GROUT_H, zEnd, groutFaces, false, 0.96);

      const xB0 = vb.inwardDir === 1 ? vb.xWall : vb.xWall - BASE_T;
      const xB1 = vb.inwardDir === 1 ? vb.xWall + BASE_T : vb.xWall;
      const segs = buildSegs(zStart, zEnd);
      for (let i = 0; i < segs.length; i++) {
        const [cz0, cz1] = segs[i];
        const shade = perMeterCount === 3 ? 0.95 + hash2D(wx, wz * 3 + i, 521) * 0.05 : 1.0;
        emitSubBox(buf, wx, wy, wz, 0, xB0, 0.082, cz0, xB1, BASE_H, cz1, tileFaces, false, shade);
      }
    }
  }

  private subtractFloorRects(
    base: [number, number, number, number],
    blockers: [number, number, number, number][]
  ): [number, number, number, number][] {
    let rects: [number, number, number, number][] = [base];
    for (const [bx0, bz0, bx1, bz1] of blockers) {
      const next: [number, number, number, number][] = [];
      for (const [rx0, rz0, rx1, rz1] of rects) {
        if (bx1 <= rx0 + 1e-4 || bx0 >= rx1 - 1e-4 || bz1 <= rz0 + 1e-4 || bz0 >= rz1 - 1e-4) {
          next.push([rx0, rz0, rx1, rz1]);
          continue;
        }
        if (bx0 - rx0 > 0.01) next.push([rx0, rz0, bx0, rz1]);
        if (rx1 - bx1 > 0.01) next.push([bx1, rz0, rx1, rz1]);
        const ox0 = Math.max(rx0, bx0);
        const ox1 = Math.min(rx1, bx1);
        if (ox1 - ox0 > 0.01) {
          if (bz0 - rz0 > 0.01) next.push([ox0, rz0, ox1, bz0]);
          if (rz1 - bz1 > 0.01) next.push([ox0, bz1, ox1, rz1]);
        }
      }
      rects = next;
      if (rects.length === 0) break;
    }
    return rects;
  }

  private getOuterCornerPocketFills(
    wx: number,
    wy: number,
    wz: number,
    sx: -1 | 1,
    sz: -1 | 1
  ): [number, number, number, number][] {
    const cx = wx + sx;
    const cz = wz + sz;
    if (this.underCeramics.has(this.blockKey(cx, wy, cz))) return [];
    const info = this.getWallCollidersForCeramic(cx, wy, cz);
    if (!info.isWall || info.colliders.length === 0 || info.isOpening) return [];

    const solidBoxes: Array<{ dx0: number; dx1: number; dz0: number; dz1: number }> = [];
    for (let i = 0; i < info.colliders.length; i++) {
      if (info.boxIsOpening[i] ?? info.isOpening) continue;
      const c = info.colliders[i];
      if (c.minY > wy + 0.05 || c.maxY < wy + 0.20) continue;
      const lx0 = c.minX - wx;
      const lx1 = c.maxX - wx;
      const lz0 = c.minZ - wz;
      const lz1 = c.maxZ - wz;
      const dx0 = sx < 0 ? -lx1 : lx0 - 1;
      const dx1 = sx < 0 ? -lx0 : lx1 - 1;
      const dz0 = sz < 0 ? -lz1 : lz0 - 1;
      const dz1 = sz < 0 ? -lz0 : lz1 - 1;
      if (dx1 <= 0.005 || dz1 <= 0.005) continue;
      // If a solid collider touches the inner corner anchor, there is no open corner pocket
      if (dx0 <= 0.015 && dz0 <= 0.015) return [];
      solidBoxes.push({
        dx0: Math.max(0, dx0),
        dx1: Math.min(1, dx1),
        dz0: Math.max(0, dz0),
        dz1: Math.min(1, dz1),
      });
    }
    if (solidBoxes.length === 0) return [];

    let maxX = 1.0;
    let maxZ = 1.0;
    // Pass 1: boxes flush with an edge cap the perpendicular axis cleanly
    for (const b of solidBoxes) {
      if (b.dx0 <= 0.015) maxZ = Math.min(maxZ, b.dz0);
      if (b.dz0 <= 0.015) maxX = Math.min(maxX, b.dx0);
    }
    // Pass 2: remaining boxes overlapping [0..maxX]x[0..maxZ] cap by their primary wall orientation
    for (const b of solidBoxes) {
      if (b.dx0 >= maxX - 0.01 || b.dz0 >= maxZ - 0.01) continue;
      const wxSpan = b.dx1 - b.dx0;
      const wzSpan = b.dz1 - b.dz0;
      if (wxSpan > wzSpan + 0.02) {
        maxZ = Math.min(maxZ, b.dz0);
      } else if (wzSpan > wxSpan + 0.02) {
        maxX = Math.min(maxX, b.dx0);
      } else {
        // Equal / square pillar corner: keep the pocket square at its inner corner distance
        maxX = Math.min(maxX, b.dx0);
        maxZ = Math.min(maxZ, b.dz0);
      }
    }
    // Only fill enclosed corner pockets (both axes bounded by wall arms/pillar — never leak a strip past a single Boneca)
    if (maxX <= 0.03 || maxZ <= 0.03 || maxX >= 0.99 || maxZ >= 0.99) return [];

    const rx0 = sx < 0 ? -maxX : 1;
    const rx1 = sx < 0 ? 0 : 1 + maxX;
    const rz0 = sz < 0 ? -maxZ : 1;
    const rz1 = sz < 0 ? 0 : 1 + maxZ;
    const pocket: [number, number, number, number] = [rx0, rz0, rx1, rz1];

    // Subtract any coverage already emitted into (cx, wy, cz) by adjacent side ceramics (zero Z-fighting)
    const covered: [number, number, number, number][] = [];
    const collectNeighborCoverage = (nx: number, nz: number, dirX: number, dirZ: number) => {
      if (!this.isCeramicAt(nx, wy, nz) || this.underCeramics.has(this.blockKey(nx, wy, nz))) return;
      const ox = nx - wx;
      const oz = nz - wz;
      const ct = this.getWallContactOnSide(nx, wy, nz, dirX, dirZ);
      if (ct.extGap > 0.01) {
        if (dirZ === -1) {
          covered.push([ox + ct.extSpanMin, oz - ct.extGap, ox + ct.extSpanMax, oz]);
        } else if (dirZ === 1) {
          covered.push([ox + ct.extSpanMin, oz + 1, ox + ct.extSpanMax, oz + 1 + ct.extGap]);
        } else if (dirX === -1) {
          covered.push([ox - ct.extGap, oz + ct.extSpanMin, ox, oz + ct.extSpanMax]);
        } else {
          covered.push([ox + 1, oz + ct.extSpanMin, ox + 1 + ct.extGap, oz + ct.extSpanMax]);
        }
      }
      for (const r of ct.extraFloorRects) {
        covered.push([ox + r[0], oz + r[1], ox + r[2], oz + r[3]]);
      }
    };
    collectNeighborCoverage(wx + sx, wz, 0, sz);
    collectNeighborCoverage(wx, wz + sz, sx, 0);

    return this.subtractFloorRects(pocket, covered);
  }

  private getCeramicTypeAt(wx: number, wy: number, wz: number): BlockIdType {
    if (!this.inYBounds(wy)) return BlockId.AIR;
    const id = this.getBlock(wx, wy, wz);
    if (BLOCKS[id]?.specialShape === 'ceramic') return id;
    return this.underCeramics.get(this.blockKey(wx, wy, wz)) ?? BlockId.AIR;
  }

  private emitUnderCeramicOverlay(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    ceramicId: BlockIdType
  ): void {
    const st = this.getBlockState(wx, wy, wz);
    const def = BLOCKS[st.id];
    const blockers: [number, number, number, number][] = [];
    // Subtract non-opening floor-touching solid geometry (Bonecas, walls, fillPieces) so vertical faces never Z-fight
    if (def && def.specialShape !== 'door' && def.specialShape !== 'window' && def.specialShape !== 'iron_bars') {
      const baseCols = this.getBaseColliders(wx, wy, wz);
      for (const c of baseCols) {
        if (c.minY <= wy + 0.05 && c.maxY >= wy + 0.20) {
          blockers.push([c.minX - wx, c.minZ - wz, c.maxX - wx, c.maxZ - wz]);
        }
      }
    }
    const fills = this.getFillPieces(wx, wy, wz);
    for (const f of fills) {
      if (f.minY <= 0.05 && f.maxY >= 0.20) {
        blockers.push([f.minX, f.minZ, f.maxX, f.maxZ]);
      }
    }

    const negXCer = this.getCeramicTypeAt(wx - 1, wy, wz);
    const posXCer = this.getCeramicTypeAt(wx + 1, wy, wz);
    const negZCer = this.getCeramicTypeAt(wx, wy, wz - 1);
    const posZCer = this.getCeramicTypeAt(wx, wy, wz + 1);

    const emitForType = (typeId: BlockIdType, rects: [number, number, number, number][]) => {
      if (rects.length === 0) return;
      if (typeId === BlockId.DIAGONAL_CERAMIC) {
        this.emitDiagonalCeramicFloorAndBaseboard(buf, wx, wy, wz, rects);
      } else {
        this.emitCeramicFloorAndBaseboard(buf, wx, wy, wz, rects);
      }
    };

    // For doors (and windows), split cleanly along the opening plane when opposite rooms have different ceramics
    // or stop at the outer door frame face so ceramic never pokes out into the other room or yard.
    if (def && (def.specialShape === 'door' || def.specialShape === 'window')) {
      const alignment = this.getWallAlignmentForOpening(wx, wy, wz, st.rot, def.specialShape === 'door', st.topHalf);
      const locals = getLocalColliders(st.shape, st.rot, def.specialShape, false, alignment);
      const refBox = locals[0];
      if (refBox) {
        const spanX = refBox.maxX - refBox.minX;
        const spanZ = refBox.maxZ - refBox.minZ;
        const isWallAlongX = spanX >= spanZ;
        const plane0 = isWallAlongX ? Math.max(0, refBox.minZ) : Math.max(0, refBox.minX);
        const plane1 = isWallAlongX ? Math.min(1, refBox.maxZ) : Math.min(1, refBox.maxX);
        const planeMid = (plane0 + plane1) * 0.5;
        const sideACer = isWallAlongX ? negZCer : negXCer;
        const sideBCer = isWallAlongX ? posZCer : posXCer;

        const sideARect: [number, number, number, number] | null = (() => {
          if (sideACer === BlockId.AIR && sideBCer !== BlockId.AIR) return null;
          if (sideACer === BlockId.AIR && sideBCer === BlockId.AIR) {
            return isWallAlongX ? [0, 0, 1, planeMid] : [0, 0, planeMid, 1];
          }
          const end = sideBCer !== BlockId.AIR ? planeMid : Math.min(1, plane1);
          return isWallAlongX ? [0, 0, 1, end] : [0, 0, end, 1];
        })();
        const sideBRect: [number, number, number, number] | null = (() => {
          if (sideBCer === BlockId.AIR && sideACer !== BlockId.AIR) return null;
          if (sideACer === BlockId.AIR && sideBCer === BlockId.AIR) {
            return isWallAlongX ? [0, planeMid, 1, 1] : [planeMid, 0, 1, 1];
          }
          const start = sideACer !== BlockId.AIR ? planeMid : Math.max(0, plane0);
          return isWallAlongX ? [0, start, 1, 1] : [start, 0, 1, 1];
        })();

        const clipOpen = (r: [number, number, number, number] | null) =>
          r ? (blockers.length > 0 ? this.subtractFloorRects(r, blockers) : [r]) : [];

        if (sideACer !== BlockId.AIR && sideBCer !== BlockId.AIR && sideACer !== sideBCer) {
          emitForType(sideACer, clipOpen(sideARect));
          emitForType(sideBCer, clipOpen(sideBRect));
          return;
        }
        const chosenA = sideACer !== BlockId.AIR ? sideACer : ceramicId;
        const chosenB = sideBCer !== BlockId.AIR ? sideBCer : ceramicId;
        if (sideARect && sideBRect && chosenA === chosenB) {
          emitForType(chosenA, [...clipOpen(sideARect), ...clipOpen(sideBRect)]);
          return;
        }
        if (sideARect) emitForType(chosenA, clipOpen(sideARect));
        if (sideBRect) emitForType(chosenB, clipOpen(sideBRect));
        return;
      }
    }

    const openRects =
      blockers.length > 0
        ? this.subtractFloorRects([0, 0, 1, 1], blockers)
        : [[0, 0, 1, 1] as [number, number, number, number]];
    if (openRects.length === 0) return;

    // For dividing walls / Bonecas / fillPieces: keep each side's strip strictly matched to the room it faces
    // so one ceramic type NEVER bleeds under the wall onto the opposite side.
    if (openRects.length > 1) {
      const grouped = new Map<BlockIdType, [number, number, number, number][]>();
      const pushRect = (id: BlockIdType, r: [number, number, number, number]) => {
        const list = grouped.get(id) ?? [];
        list.push(r);
        grouped.set(id, list);
      };
      for (const r of openRects) {
        const [rx0, rz0, rx1, rz1] = r;
        const touchesNegX = rx0 <= 0.015;
        const touchesPosX = rx1 >= 0.985;
        const touchesNegZ = rz0 <= 0.015;
        const touchesPosZ = rz1 >= 0.985;
        // Collect ceramic neighbors that strictly border this side strip (excluding full-span opposite faces)
        const sideCers: BlockIdType[] = [];
        if (touchesNegX && !touchesPosX && negXCer !== BlockId.AIR) sideCers.push(negXCer);
        if (touchesPosX && !touchesNegX && posXCer !== BlockId.AIR) sideCers.push(posXCer);
        if (touchesNegZ && !touchesPosZ && negZCer !== BlockId.AIR) sideCers.push(negZCer);
        if (touchesPosZ && !touchesNegZ && posZCer !== BlockId.AIR) sideCers.push(posZCer);

        if (sideCers.length > 0) {
          // If this strip faces the opposite room's different ceramic, use that room's ceramic instead of bleeding across
          const resolved = sideCers.includes(ceramicId) ? ceramicId : sideCers[0];
          pushRect(resolved, r);
        } else {
          // Open middle gap (e.g. doorway between two Bonecas): split at midpoint if opposite rooms differ
          const hasDiffZ = negZCer !== BlockId.AIR && posZCer !== BlockId.AIR && negZCer !== posZCer;
          const hasDiffX = negXCer !== BlockId.AIR && posXCer !== BlockId.AIR && negXCer !== posXCer;
          if (hasDiffZ && rz0 < 0.49 && rz1 > 0.51) {
            pushRect(negZCer, [rx0, rz0, rx1, 0.5]);
            pushRect(posZCer, [rx0, 0.5, rx1, rz1]);
          } else if (hasDiffX && rx0 < 0.49 && rx1 > 0.51) {
            pushRect(negXCer, [rx0, rz0, 0.5, rz1]);
            pushRect(posXCer, [0.5, rz0, rx1, rz1]);
          } else {
            // Check if this strip only belongs to the far room side with AIR on it while opposite side matches ceramicId
            const farOnlyAir =
              (touchesNegZ && !touchesPosZ && negZCer === BlockId.AIR && posZCer === ceramicId) ||
              (touchesPosZ && !touchesNegZ && posZCer === BlockId.AIR && negZCer === ceramicId) ||
              (touchesNegX && !touchesPosX && negXCer === BlockId.AIR && posXCer === ceramicId) ||
              (touchesPosX && !touchesNegX && posXCer === BlockId.AIR && negXCer === ceramicId);
            if (!farOnlyAir) {
              // If an open doorway gap spans both sides with ceramic on only one side, stop at the outer jamb face
              let cr0 = rx0;
              let cz0 = rz0;
              let cr1 = rx1;
              let cz1 = rz1;
              if (touchesNegZ && touchesPosZ && negZCer !== posZCer && (negZCer === BlockId.AIR || posZCer === BlockId.AIR)) {
                const bMinZ = Math.min(...blockers.map((b) => b[1]));
                const bMaxZ = Math.max(...blockers.map((b) => b[3]));
                if (negZCer === BlockId.AIR) cz0 = Math.max(cz0, bMinZ);
                else cz1 = Math.min(cz1, bMaxZ);
              } else if (touchesNegX && touchesPosX && negXCer !== posXCer && (negXCer === BlockId.AIR || posXCer === BlockId.AIR)) {
                const bMinX = Math.min(...blockers.map((b) => b[0]));
                const bMaxX = Math.max(...blockers.map((b) => b[2]));
                if (negXCer === BlockId.AIR) cr0 = Math.max(cr0, bMinX);
                else cr1 = Math.min(cr1, bMaxX);
              }
              if (cr1 - cr0 > 0.01 && cz1 - cz0 > 0.01) {
                pushRect(ceramicId, [cr0, cz0, cr1, cz1]);
              }
            }
          }
        }
      }
      for (const [typeId, rects] of grouped) {
        emitForType(typeId, rects);
      }
      return;
    }

    emitForType(ceramicId, openRects);
  }

  /**
   * Emits white porcelain floor tiles over a cementitious grout bed ("massa de divisão")
   * plus sleek, flush rectangular ceramic wall baseboards ("rodapé") strictly against valid wall faces.
   */
  private emitCeramicFloorAndBaseboard(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    customRects?: [number, number, number, number][]
  ): void {
    const ceramicFaces = this.makeUniformFaces(TileIndex.CERAMIC_WHITE);
    const groutFaces = this.makeUniformFaces(TileIndex.CERAMIC_GROUT);
    const plan = customRects ? null : this.buildCeramicFloorAndBaseboardPlan(wx, wy, wz);
    const activeRects = customRects ?? (plan!.mergedSingleRect ? [plan!.mergedSingleRect] : plan!.floorRects);

    const buildTileSegs = (start: number, end: number): [number, number][] => {
      const segs: [number, number][] = [];
      const kMin = Math.floor(start * 2 + 1e-5);
      const kMax = Math.floor(end * 2 - 1e-5);
      for (let k = kMin; k <= kMax; k++) {
        const t0 = Math.max(start, k * 0.5 + 0.018);
        const t1 = Math.min(end, (k + 1) * 0.5 - 0.018);
        if (t1 - t0 > 0.03) {
          segs.push([t0, t1]);
        }
      }
      return segs;
    };

    // 1 & 2. Grout mortar bed + 2x2 white porcelain floor plaques clipped strictly to valid floor rects
    for (const [rx0, rz0, rx1, rz1] of activeRects) {
      if (rx1 - rx0 <= 0.01 || rz1 - rz0 <= 0.01) continue;
      emitSubBox(buf, wx, wy, wz, 0, rx0, 0.0, rz0, rx1, 0.076, rz1, groutFaces, false, 0.96);

      const xSegs = buildTileSegs(rx0, rx1);
      const zSegs = buildTileSegs(rz0, rz1);
      for (const [tx0, tx1] of xSegs) {
        for (const [tz0, tz1] of zSegs) {
          emitSubBox(buf, wx, wy, wz, 0, tx0, 0.074, tz0, tx1, 0.082, tz1, ceramicFaces, false, 1.0);
        }
      }
    }

    // 3. Sleek wall-flush baseboards ("rodapé")
    if (plan) {
      this.emitSleekBaseboards(buf, wx, wy, wz, plan.hBaseboards, plan.vBaseboards, ceramicFaces, groutFaces, 2);
    }
  }

  private clipPolyHalfPlane(
    poly: [number, number][],
    axis: 'x' | 'z',
    limit: number,
    keepGreater: boolean
  ): [number, number][] {
    if (poly.length === 0) return [];
    const out: [number, number][] = [];
    const isInside = (p: [number, number]): boolean => {
      const val = axis === 'x' ? p[0] : p[1];
      return keepGreater ? val >= limit - 1e-6 : val <= limit + 1e-6;
    };
    const intersect = (a: [number, number], b: [number, number]): [number, number] => {
      const va = axis === 'x' ? a[0] : a[1];
      const vb = axis === 'x' ? b[0] : b[1];
      const denom = vb - va;
      const t = Math.abs(denom) < 1e-9 ? 0 : (limit - va) / denom;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    };

    let prev = poly[poly.length - 1];
    let prevIn = isInside(prev);
    for (const curr of poly) {
      const currIn = isInside(curr);
      if (currIn) {
        if (!prevIn) out.push(intersect(prev, curr));
        out.push(curr);
      } else if (prevIn) {
        out.push(intersect(prev, curr));
      }
      prev = curr;
      prevIn = currIn;
    }
    return out;
  }

  /**
   * Emits 45°-rotated standing-on-tip marbled porcelain diamond tiles over dark charcoal
   * cementitious grout ("massa de divisão") that seamlessly complete whole diamonds across
   * adjacent blocks, plus sleek wall-flush baseboards ("rodapé").
   */
  private emitDiagonalCeramicFloorAndBaseboard(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    customRects?: [number, number, number, number][]
  ): void {
    const marbleFaces = this.makeUniformFaces(TileIndex.CERAMIC_MARBLE);
    const groutFaces = this.makeUniformFaces(TileIndex.CERAMIC_GROUT_DARK);
    const [tu0, tv0, tu1, tv1] = getTileUVBounds(TileIndex.CERAMIC_MARBLE);
    const uSpan = tu1 - tu0;
    const vSpan = tv1 - tv0;

    const adjNegX = this.getBlock(wx - 1, wy, wz) === BlockId.DIAGONAL_CERAMIC || this.underCeramics.get(this.blockKey(wx - 1, wy, wz)) === BlockId.DIAGONAL_CERAMIC;
    const adjPosX = this.getBlock(wx + 1, wy, wz) === BlockId.DIAGONAL_CERAMIC || this.underCeramics.get(this.blockKey(wx + 1, wy, wz)) === BlockId.DIAGONAL_CERAMIC;
    const adjNegZ = this.getBlock(wx, wy, wz - 1) === BlockId.DIAGONAL_CERAMIC || this.underCeramics.get(this.blockKey(wx, wy, wz - 1)) === BlockId.DIAGONAL_CERAMIC;
    const adjPosZ = this.getBlock(wx, wy, wz + 1) === BlockId.DIAGONAL_CERAMIC || this.underCeramics.get(this.blockKey(wx, wy, wz + 1)) === BlockId.DIAGONAL_CERAMIC;

    const plan = customRects ? null : this.buildCeramicFloorAndBaseboardPlan(wx, wy, wz);
    const activeRects = customRects ?? (plan!.mergedSingleRect ? [plan!.mergedSingleRect] : plan!.floorRects);

    const S = 0.5;
    const G = 0.019; // ~2.7cm crisp charcoal grout joint between diamonds
    const yGrout = 0.076;
    const yBot = 0.074;
    const yTop = 0.082;

    for (let rIdx = 0; rIdx < activeRects.length; rIdx++) {
      const [rx0, rz0, rx1, rz1] = activeRects[rIdx];
      if (rx1 - rx0 <= 0.01 || rz1 - rz0 <= 0.01) continue;

      // 1. Continuous cementitious mortar / grout bed filling all joints between diamonds
      emitSubBox(buf, wx, wy, wz, 0, rx0, 0.0, rz0, rx1, yGrout, rz1, groutFaces, false, 0.98);

      // 2. 45-degree rotated diamond porcelain plaques aligned in world diagonal (u, v) space
      const uMin = rx0 + rz0;
      const uMax = rx1 + rz1;
      const vMin = rx0 - rz1;
      const vMax = rx1 - rz0;
      const iuStart = Math.floor(uMin / S) - 1;
      const iuEnd = Math.floor(uMax / S) + 1;
      const ivStart = Math.floor(vMin / S) - 1;
      const ivEnd = Math.floor(vMax / S) + 1;

      for (let iu = iuStart; iu <= iuEnd; iu++) {
        const u0 = iu * S + G;
        const u1 = (iu + 1) * S - G;
        const iuWorld = (wx + wz) * 2 + iu;
        for (let iv = ivStart; iv <= ivEnd; iv++) {
          const v0 = iv * S + G;
          const v1 = (iv + 1) * S - G;
          const ivWorld = (wx - wz) * 2 + iv;

          let poly: [number, number][] = [
            [(u0 + v0) * 0.5, (u0 - v0) * 0.5],
            [(u0 + v1) * 0.5, (u0 - v1) * 0.5],
            [(u1 + v1) * 0.5, (u1 - v1) * 0.5],
            [(u1 + v0) * 0.5, (u1 - v0) * 0.5],
          ];

          poly = this.clipPolyHalfPlane(poly, 'x', rx0, true);
          poly = this.clipPolyHalfPlane(poly, 'x', rx1, false);
          poly = this.clipPolyHalfPlane(poly, 'z', rz0, true);
          poly = this.clipPolyHalfPlane(poly, 'z', rz1, false);

          if (poly.length < 3) continue;

          const cleaned: [number, number][] = [];
          for (const p of poly) {
            const prev = cleaned[cleaned.length - 1];
            if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-4) {
              cleaned.push(p);
            }
          }
          if (
            cleaned.length >= 3 &&
            Math.hypot(cleaned[0][0] - cleaned[cleaned.length - 1][0], cleaned[0][1] - cleaned[cleaned.length - 1][1]) <=
              1e-4
          ) {
            cleaned.pop();
          }
          if (cleaned.length < 3) continue;

          let area2 = 0;
          for (let i = 0; i < cleaned.length; i++) {
            const [ax, az] = cleaned[i];
            const [bx, bz] = cleaned[(i + 1) % cleaned.length];
            area2 += ax * bz - bx * az;
          }
          if (Math.abs(area2) < 1e-5) continue;
          if (area2 < 0) cleaned.reverse();

          const tileShade = 0.945 + hash2D(iuWorld, ivWorld, 771) * 0.055;
          const flipU = (iuWorld & 1) !== 0;
          const flipV = (ivWorld & 1) !== 0;
          const invDSpanU = 1 / (u1 - u0);
          const invDSpanV = 1 / (v1 - v0);

          const topBase = buf.pos.length / 3;
          for (const [lx, lz] of cleaned) {
            const uCoord = lx + lz;
            const vCoord = lx - lz;
            let fu = Math.max(0, Math.min(1, (uCoord - u0) * invDSpanU));
            let fv = Math.max(0, Math.min(1, (vCoord - v0) * invDSpanV));
            if (flipU) fu = 1 - fu;
            if (flipV) fv = 1 - fv;

            buf.pos.push(wx + lx, wy + yTop, wz + lz);
            buf.norm.push(0, 1, 0);
            buf.uv.push(tu0 + uSpan * fu, tv0 + vSpan * fv);
            buf.col.push(tileShade, tileShade, tileShade, 1);
          }
          for (let i = 1; i < cleaned.length - 1; i++) {
            buf.idx.push(topBase, topBase + i, topBase + i + 1);
          }

          for (let i = 0; i < cleaned.length; i++) {
            const [ax, az] = cleaned[i];
            const [bx, bz] = cleaned[(i + 1) % cleaned.length];
            const edgeLen = Math.hypot(bx - ax, bz - az);
            if (edgeLen < 1e-4) continue;

            // Suppress vertical thickness faces along shared neighbor block borders or internal multi-rect seams
            if (adjNegX && Math.abs(ax) < 1e-4 && Math.abs(bx) < 1e-4) continue;
            if (adjPosX && Math.abs(ax - 1) < 1e-4 && Math.abs(bx - 1) < 1e-4) continue;
            if (adjNegZ && Math.abs(az) < 1e-4 && Math.abs(bz) < 1e-4) continue;
            if (adjPosZ && Math.abs(az - 1) < 1e-4 && Math.abs(bz - 1) < 1e-4) continue;
            if (activeRects.length > 1) {
              const midX = (ax + bx) * 0.5;
              const midZ = (az + bz) * 0.5;
              const sharedInternal = activeRects.some((o, oIdx) => {
                if (oIdx === rIdx) return false;
                if (Math.abs(ax - bx) < 1e-4) {
                  return (
                    (Math.abs(ax - o[0]) < 1e-4 || Math.abs(ax - o[2]) < 1e-4) &&
                    midZ >= o[1] - 1e-4 &&
                    midZ <= o[3] + 1e-4
                  );
                }
                if (Math.abs(az - bz) < 1e-4) {
                  return (
                    (Math.abs(az - o[1]) < 1e-4 || Math.abs(az - o[3]) < 1e-4) &&
                    midX >= o[0] - 1e-4 &&
                    midX <= o[2] + 1e-4
                  );
                }
                return false;
              });
              if (sharedInternal) continue;
            }

            const nx = (bz - az) / edgeLen;
            const nz = -(bx - ax) / edgeLen;
            const dirShade = (Math.abs(nz) > Math.abs(nx) ? (nz < 0 ? 0.94 : 0.91) : 0.87) * tileShade;
            const uLen = Math.min(1, edgeLen);

            const eBase = buf.pos.length / 3;
            buf.pos.push(
              wx + ax, wy + yBot, wz + az,
              wx + ax, wy + yTop, wz + az,
              wx + bx, wy + yTop, wz + bz,
              wx + bx, wy + yBot, wz + bz
            );
            for (let v = 0; v < 4; v++) {
              buf.norm.push(nx, 0, nz);
              buf.col.push(dirShade, dirShade, dirShade, 1);
            }
            buf.uv.push(
              tu0, tv0,
              tu0, tv0 + vSpan * 0.04,
              tu0 + uSpan * uLen, tv0 + vSpan * 0.04,
              tu0 + uSpan * uLen, tv0
            );
            buf.idx.push(eBase, eBase + 3, eBase + 2, eBase, eBase + 2, eBase + 1);
          }
        }
      }
    }

    // 3. Sleek wall-flush baseboards ("rodapé")
    if (plan) {
      this.emitSleekBaseboards(buf, wx, wy, wz, plan.hBaseboards, plan.vBaseboards, marbleFaces, groutFaces, 3);
    }
  }

  private isAsphaltAt(wx: number, wy: number, wz: number): boolean {
    if (!this.inYBounds(wy)) return false;
    return BLOCKS[this.getBlock(wx, wy, wz)]?.specialShape === 'asphalt';
  }

  private getOuterAsphaltCorner(
    wx: number,
    wy: number,
    wz: number
  ): { pivotX: number; pivotZ: number; angStart: number; angEnd: number; diagDx: number; diagDz: number } | null {
    const n = this.isAsphaltAt(wx, wy, wz + 1);
    const s = this.isAsphaltAt(wx, wy, wz - 1);
    const e = this.isAsphaltAt(wx + 1, wy, wz);
    const w = this.isAsphaltAt(wx - 1, wy, wz);
    if (s && e && !n && !w) return { pivotX: 1, pivotZ: 0, angStart: Math.PI * 0.5, angEnd: Math.PI, diagDx: 1, diagDz: -1 };
    if (s && w && !n && !e) return { pivotX: 0, pivotZ: 0, angStart: 0, angEnd: Math.PI * 0.5, diagDx: -1, diagDz: -1 };
    if (n && e && !s && !w) return { pivotX: 1, pivotZ: 1, angStart: Math.PI, angEnd: Math.PI * 1.5, diagDx: 1, diagDz: 1 };
    if (n && w && !s && !e) return { pivotX: 0, pivotZ: 1, angStart: Math.PI * 1.5, angEnd: Math.PI * 2, diagDx: -1, diagDz: 1 };
    return null;
  }

  private emitArcStrip(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    px: number,
    pz: number,
    rIn: number,
    rOut: number,
    angStart: number,
    angEnd: number,
    segments: number,
    yBot: number,
    yTop: number,
    tile: [number, number, number, number],
    withOuterRim: boolean,
    withInnerRim = false
  ): void {
    const [tu0, tv0, tu1, tv1] = tile;
    const uSpan = tu1 - tu0;
    const vSpan = tv1 - tv0;
    const step = (angEnd - angStart) / segments;

    const pushTopQuad = (
      ax: number, az: number,
      bx: number, bz: number,
      cx: number, cz: number,
      dx: number, dz: number
    ) => {
      // Orient CCW looking from +Y (cross > 0)
      const cross = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      const pts: [number, number][] =
        cross >= 0
          ? [[ax, az], [bx, bz], [cx, cz], [dx, dz]]
          : [[ax, az], [dx, dz], [cx, cz], [bx, bz]];
      const base = buf.pos.length / 3;
      for (const [qx, qz] of pts) {
        buf.pos.push(wx + qx, wy + yTop, wz + qz);
        buf.norm.push(0, 1, 0);
        buf.col.push(1.0, 1.0, 1.0, 1.0);
        buf.uv.push(tu0 + uSpan * Math.min(1, Math.max(0, qx)), tv0 + vSpan * Math.min(1, Math.max(0, qz)));
      }
      buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    const pushSideWall = (ax: number, az: number, bx: number, bz: number, outNx: number, outNz: number) => {
      const shade = Math.abs(outNz) > Math.abs(outNx) ? (outNz < 0 ? 0.92 : 0.89) : 0.86;
      // Ensure outward winding: (b - a) x (up) points along (outNx, outNz)
      const crossY = (bx - ax) * outNz - (bz - az) * outNx;
      const sx0 = crossY >= 0 ? bx : ax;
      const sz0 = crossY >= 0 ? bz : az;
      const sx1 = crossY >= 0 ? ax : bx;
      const sz1 = crossY >= 0 ? az : bz;
      const base = buf.pos.length / 3;
      buf.pos.push(
        wx + sx0, wy + yBot, wz + sz0,
        wx + sx0, wy + yTop, wz + sz0,
        wx + sx1, wy + yTop, wz + sz1,
        wx + sx1, wy + yBot, wz + sz1
      );
      for (let v = 0; v < 4; v++) {
        buf.norm.push(outNx, 0, outNz);
        buf.col.push(shade, shade, shade, 1);
      }
      buf.uv.push(tu0, tv0, tu0, tv0 + vSpan * 0.1, tu1, tv0 + vSpan * 0.1, tu1, tv0);
      buf.idx.push(base, base + 3, base + 2, base, base + 2, base + 1);
    };

    for (let i = 0; i < segments; i++) {
      const a0 = angStart + i * step;
      const a1 = angStart + (i + 1) * step;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const ox0 = px + c0 * rOut;
      const oz0 = pz + s0 * rOut;
      const ox1 = px + c1 * rOut;
      const oz1 = pz + s1 * rOut;

      const ix0 = px + c0 * rIn;
      const iz0 = pz + s0 * rIn;
      const ix1 = px + c1 * rIn;
      const iz1 = pz + s1 * rIn;

      pushTopQuad(ix0, iz0, ox0, oz0, ox1, oz1, ix1, iz1);

      if (withOuterRim && yTop > yBot) {
        const midA = (a0 + a1) * 0.5;
        pushSideWall(ox0, oz0, ox1, oz1, Math.cos(midA), Math.sin(midA));
      }
      if (withInnerRim && rIn > 0.001 && yTop > yBot) {
        const midA = (a0 + a1) * 0.5;
        pushSideWall(ix1, iz1, ix0, iz0, -Math.cos(midA), -Math.sin(midA));
      }
    }
  }

  private emitAsphaltCarpet(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number
  ): void {
    const T = 0.082;
    const YL0 = 0.082;
    const YL1 = 0.087;
    const asphaltFaces = this.makeUniformFaces(TileIndex.ASPHALT);
    const whiteFaces = this.makeUniformFaces(TileIndex.ROAD_LINE_WHITE);
    const yellowFaces = this.makeUniformFaces(TileIndex.ROAD_LINE_YELLOW);

    const n = this.isAsphaltAt(wx, wy, wz + 1);
    const s = this.isAsphaltAt(wx, wy, wz - 1);
    const e = this.isAsphaltAt(wx + 1, wy, wz);
    const w = this.isAsphaltAt(wx - 1, wy, wz);
    const ne = this.isAsphaltAt(wx + 1, wy, wz + 1);
    const nw = this.isAsphaltAt(wx - 1, wy, wz + 1);
    const se = this.isAsphaltAt(wx + 1, wy, wz - 1);
    const sw = this.isAsphaltAt(wx - 1, wy, wz - 1);
    const count = (n ? 1 : 0) + (s ? 1 : 0) + (e ? 1 : 0) + (w ? 1 : 0);

    const outerCorner = this.getOuterAsphaltCorner(wx, wy, wz);

    // 1. Base asphalt slab (curved outer corner vs full rectangular)
    if (outerCorner) {
      this.emitArcStrip(
        buf, wx, wy, wz,
        outerCorner.pivotX, outerCorner.pivotZ,
        0, 1.0,
        outerCorner.angStart, outerCorner.angEnd,
        8,
        0, T,
        asphaltFaces.top,
        true
      );
      // Close the two straight chord faces along the connected sides
      emitSubBox(buf, wx, wy, wz, 0, outerCorner.pivotX === 1 ? 0.99 : 0, 0, outerCorner.pivotZ === 1 ? 0.99 : 0, outerCorner.pivotX === 1 ? 1 : 0.01, T, outerCorner.pivotZ === 1 ? 1 : 0.01, asphaltFaces, false, 0.96);
    } else {
      emitSubBox(buf, wx, wy, wz, 0, 0, 0, 0, 1, T, 1, asphaltFaces, false, 1.0);
    }

    const emitLine = (x0: number, z0: number, x1: number, z1: number, faces: BoxFaceUVs) => {
      emitSubBox(buf, wx, wy, wz, 0, x0, YL0, z0, x1, YL1, z1, faces, false, 1.0);
    };

    const emitYellowDashesCurve = (px: number, pz: number, aStart: number, aEnd: number) => {
      const span = aEnd - aStart;
      const dashAngles: [number, number][] = [
        [aStart + span * 0.06, aStart + span * 0.30],
        [aStart + span * 0.38, aStart + span * 0.62],
        [aStart + span * 0.70, aStart + span * 0.94],
      ];
      for (const [da0, da1] of dashAngles) {
        this.emitArcStrip(buf, wx, wy, wz, px, pz, 0.46, 0.54, da0, da1, 3, YL0, YL1, yellowFaces.top, true, true);
      }
    };

    // 2. Outer 90° curve (1-wide road bend OR outer corner of a wide curved boulevard)
    if (outerCorner) {
      const isWide = this.isAsphaltAt(wx + outerCorner.diagDx, wy, wz + outerCorner.diagDz);
      this.emitArcStrip(
        buf, wx, wy, wz,
        outerCorner.pivotX, outerCorner.pivotZ,
        0.88, 0.96,
        outerCorner.angStart, outerCorner.angEnd,
        8, YL0, YL1,
        whiteFaces.top,
        true, true
      );
      if (!isWide) {
        this.emitArcStrip(
          buf, wx, wy, wz,
          outerCorner.pivotX, outerCorner.pivotZ,
          0.04, 0.12,
          outerCorner.angStart, outerCorner.angEnd,
          8, YL0, YL1,
          whiteFaces.top,
          true, true
        );
        emitYellowDashesCurve(outerCorner.pivotX, outerCorner.pivotZ, outerCorner.angStart, outerCorner.angEnd);
      }
      return;
    }

    // 3. Interior 4-neighbor tiles (center lane of 3-wide curves, straight 3-wide centerlines, or intersection corners)
    if (count === 4) {
      const nwOuter = this.getOuterAsphaltCorner(wx - 1, wy, wz + 1);
      const neOuter = this.getOuterAsphaltCorner(wx + 1, wy, wz + 1);
      const swOuter = this.getOuterAsphaltCorner(wx - 1, wy, wz - 1);
      const seOuter = this.getOuterAsphaltCorner(wx + 1, wy, wz - 1);

      if (nwOuter) {
        emitYellowDashesCurve(1, 0, Math.PI * 0.5, Math.PI);
        return;
      }
      if (neOuter) {
        emitYellowDashesCurve(0, 0, 0, Math.PI * 0.5);
        return;
      }
      if (swOuter) {
        emitYellowDashesCurve(1, 1, Math.PI, Math.PI * 1.5);
        return;
      }
      if (seOuter) {
        emitYellowDashesCurve(0, 1, Math.PI * 1.5, Math.PI * 2);
        return;
      }

      // Inner curb corners where a wide road curves or meets an intersection
      if (!sw) this.emitArcStrip(buf, wx, wy, wz, 0, 0, 0.04, 0.12, 0, Math.PI * 0.5, 4, YL0, YL1, whiteFaces.top, true, true);
      if (!se) this.emitArcStrip(buf, wx, wy, wz, 1, 0, 0.04, 0.12, Math.PI * 0.5, Math.PI, 4, YL0, YL1, whiteFaces.top, true, true);
      if (!ne) this.emitArcStrip(buf, wx, wy, wz, 1, 1, 0.04, 0.12, Math.PI, Math.PI * 1.5, 4, YL0, YL1, whiteFaces.top, true, true);
      if (!nw) this.emitArcStrip(buf, wx, wy, wz, 0, 1, 0.04, 0.12, Math.PI * 1.5, Math.PI * 2, 4, YL0, YL1, whiteFaces.top, true, true);
      if (!sw || !se || !ne || !nw) return;

      // 3-wide straight center lane yellow dashed centerline
      const n2 = this.isAsphaltAt(wx, wy, wz + 2);
      const s2 = this.isAsphaltAt(wx, wy, wz - 2);
      const e2 = this.isAsphaltAt(wx + 2, wy, wz);
      const w2 = this.isAsphaltAt(wx - 2, wy, wz);

      if (n2 && s2 && !e2 && !w2) {
        emitLine(0.46, 0.08, 0.54, 0.42, yellowFaces);
        emitLine(0.46, 0.58, 0.54, 0.92, yellowFaces);
      } else if (e2 && w2 && !n2 && !s2) {
        emitLine(0.08, 0.46, 0.42, 0.54, yellowFaces);
        emitLine(0.58, 0.46, 0.92, 0.54, yellowFaces);
      }
      return;
    }

    // 4. White curb edge lines on all non-asphalt sides
    if (!w) emitLine(0.04, 0.0, 0.12, 1.0, whiteFaces);
    if (!e) emitLine(0.88, 0.0, 0.96, 1.0, whiteFaces);
    if (!s) emitLine(0.0, 0.04, 1.0, 0.12, whiteFaces);
    if (!n) emitLine(0.0, 0.88, 1.0, 0.96, whiteFaces);

    // 5. Yellow centerlines for 1-wide & 2-wide straight roads & dead-ends
    if (n && s && !e && !w) {
      // 1-wide N-S straight
      emitLine(0.46, 0.08, 0.54, 0.42, yellowFaces);
      emitLine(0.46, 0.58, 0.54, 0.92, yellowFaces);
    } else if (e && w && !n && !s) {
      // 1-wide E-W straight
      emitLine(0.08, 0.46, 0.42, 0.54, yellowFaces);
      emitLine(0.58, 0.46, 0.92, 0.54, yellowFaces);
    } else if (count === 1) {
      if (n) emitLine(0.46, 0.50, 0.54, 0.92, yellowFaces);
      if (s) emitLine(0.46, 0.08, 0.54, 0.50, yellowFaces);
      if (e) emitLine(0.50, 0.46, 0.92, 0.54, yellowFaces);
      if (w) emitLine(0.08, 0.46, 0.50, 0.54, yellowFaces);
    } else if (count === 3) {
      // Crosswalk / intersection curb continuity or 2-wide seam
      if (!w && n && s && e && !this.isAsphaltAt(wx + 2, wy, wz)) {
        emitLine(0.95, 0.10, 1.00, 0.42, yellowFaces);
        emitLine(0.95, 0.58, 1.00, 0.90, yellowFaces);
      } else if (!e && n && s && w && !this.isAsphaltAt(wx - 2, wy, wz)) {
        emitLine(0.00, 0.10, 0.05, 0.42, yellowFaces);
        emitLine(0.00, 0.58, 0.05, 0.90, yellowFaces);
      } else if (!s && e && w && n && !this.isAsphaltAt(wx, wy, wz + 2)) {
        emitLine(0.10, 0.95, 0.42, 1.00, yellowFaces);
        emitLine(0.58, 0.95, 0.90, 1.00, yellowFaces);
      } else if (!n && e && w && s && !this.isAsphaltAt(wx, wy, wz - 2)) {
        emitLine(0.10, 0.00, 0.42, 0.05, yellowFaces);
        emitLine(0.58, 0.00, 0.90, 0.05, yellowFaces);
      }
      // Subtle pedestrian crosswalk stripe when a single-wide lane joins an avenue
      if (!w && nw && sw && !this.isAsphaltAt(wx - 1, wy, wz) && this.isAsphaltAt(wx + 1, wy, wz)) {
        // Leave avenue edge clean with subtle T-entry bars
        emitLine(0.16, 0.18, 0.28, 0.36, whiteFaces);
        emitLine(0.16, 0.42, 0.28, 0.58, whiteFaces);
        emitLine(0.16, 0.64, 0.28, 0.82, whiteFaces);
      } else if (!e && ne && se && !this.isAsphaltAt(wx + 1, wy, wz) && this.isAsphaltAt(wx - 1, wy, wz)) {
        emitLine(0.72, 0.18, 0.84, 0.36, whiteFaces);
        emitLine(0.72, 0.42, 0.84, 0.58, whiteFaces);
        emitLine(0.72, 0.64, 0.84, 0.82, whiteFaces);
      }
    }
  }

  private isIronBarConnectable(wx: number, wy: number, wz: number): boolean {
    if (!this.inYBounds(wy)) return false;
    const st = this.getBlockState(wx, wy, wz);
    if (st.id === BlockId.AIR) return false;
    const def = BLOCKS[st.id];
    if (!def || !def.solid) return false;
    if (def.specialShape === 'ceramic' || def.specialShape === 'asphalt') return false;
    return true;
  }

  private getIronBarsLayout(
    wx: number,
    wy: number,
    wz: number
  ): { cx: number; cz: number; posX: boolean; negX: boolean; posZ: boolean; negZ: boolean } {
    let cx = 0.5;
    let cz = 0.5;

    const alignFromState = (st: { id: BlockIdType; shape: BlockShapeType; rot: BlockRotation }, nx: number, ny: number, nz: number) => {
      if (st.id === BlockId.AIR) return;
      if (st.shape === BlockShape.WALL_EDGE) {
        if (st.rot === 0) cz = 0.12;
        else if (st.rot === 2) cz = 0.88;
        else if (st.rot === 1) cx = 0.12;
        else if (st.rot === 3) cx = 0.88;
      } else if (st.shape === BlockShape.BONECA) {
        const align = this.getWallAlignmentForOpening(nx, ny, nz, st.rot, false, false);
        if (st.rot % 2 === 0) {
          cz = align === 'front' ? 0.12 : align === 'back' ? 0.88 : 0.5;
        } else {
          cx = align === 'front' ? 0.12 : align === 'back' ? 0.88 : 0.5;
        }
      }
    };

    if (wy > 0) {
      alignFromState(this.getBlockState(wx, wy - 1, wz), wx, wy - 1, wz);
    }
    if (cx === 0.5 && cz === 0.5) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nSt = this.getBlockState(wx + dx, wy, wz + dz);
        if (nSt.id !== BlockId.AIR) alignFromState(nSt, wx + dx, wy, wz + dz);
      }
    }

    const posX = this.isIronBarConnectable(wx + 1, wy, wz);
    const negX = this.isIronBarConnectable(wx - 1, wy, wz);
    const posZ = this.isIronBarConnectable(wx, wy, wz + 1);
    const negZ = this.isIronBarConnectable(wx, wy, wz - 1);

    return { cx, cz, posX, negX, posZ, negZ };
  }

  private getRoofMaterials(): RoofMaterialUVs {
    return {
      tileTop: this.makeUniformFaces(TileIndex.ROOF_TILE_TOP),
      tileUnder: this.makeUniformFaces(TileIndex.ROOF_TILE_UNDER),
      ridgeCap: this.makeUniformFaces(TileIndex.ROOF_RIDGE_CAP),
      timber: this.makeUniformFaces(TileIndex.ROOF_TIMBER_DARK),
      timberEnd: this.makeUniformFaces(TileIndex.ROOF_TIMBER_END),
      plaster: this.makeUniformFaces(TileIndex.PLASTER),
    };
  }

  private isColonialRoofSlopeAt(wx: number, wy: number, wz: number): boolean {
    if (!this.inYBounds(wy)) return false;
    const sp = BLOCKS[this.getBlock(wx, wy, wz)]?.specialShape;
    return sp === 'roof_slope' || sp === 'roof_half_low' || sp === 'roof_half_high' || sp === 'roof_gentle';
  }

  private emitColonialRoofBlock(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number,
    specialShape:
      | 'roof_slope'
      | 'roof_half_low'
      | 'roof_half_high'
      | 'roof_ridge_tile'
      | 'roof_gable_half'
      | 'roof_structure'
      | 'wall_ramp_low'
      | 'wall_ramp_high'
      | 'wall_ramp_full'
      | 'roof_gentle',
    rot: BlockRotation,
    open: boolean,
    topHalf: boolean
  ): void {
    const mats = this.getRoofMaterials();
    const faceOverrides = this.getBlockFaceOverrides(wx, wy, wz);
    const belowOv = wy > 0 ? this.getBlockFaceOverrides(wx, wy - 1, wz) : undefined;

    if (specialShape === 'roof_ridge_tile') {
      emitRidgeTileBlock(buf, wx, wy, wz, rot, mats);
      return;
    }

    if (specialShape === 'roof_structure') {
      const hasN = this.getBlock(wx, wy, wz + 1) === BlockId.ROOF_STRUCTURE;
      const hasS = this.getBlock(wx, wy, wz - 1) === BlockId.ROOF_STRUCTURE;
      const hasE = this.getBlock(wx + 1, wy, wz) === BlockId.ROOF_STRUCTURE;
      const hasW = this.getBlock(wx - 1, wy, wz) === BlockId.ROOF_STRUCTURE;
      const hasCross = rot % 2 === 0 ? (hasN || hasS) : (hasE || hasW);
      emitRoofStructureBlock(buf, wx, wy, wz, rot, mats, hasCross);
      return;
    }

    if (
      specialShape === 'roof_gable_half' ||
      specialShape === 'wall_ramp_low' ||
      specialShape === 'wall_ramp_high' ||
      specialShape === 'wall_ramp_full'
    ) {
      const y0 =
        specialShape === 'wall_ramp_high'
          ? 0.5
          : specialShape === 'wall_ramp_low' || specialShape === 'wall_ramp_full'
            ? 0.0
            : open
              ? 0.0
              : topHalf
                ? 0.5
                : 0.0;
      const y1 =
        specialShape === 'wall_ramp_low'
          ? 0.5
          : specialShape === 'wall_ramp_high' || specialShape === 'wall_ramp_full'
            ? 1.0
            : open
              ? 1.0
              : topHalf
                ? 1.0
                : 0.5;
      const below = wy > 0 ? this.getBlockState(wx, wy - 1, wz) : null;
      let wallMode: 'full' | 'thin' | 'thin_cross' = 'thin';
      if (below && below.id !== BlockId.AIR) {
        if (below.shape === BlockShape.WALL_CENTER) {
          const isParallel = (below.rot % 2) !== (rot % 2);
          wallMode = isParallel ? 'thin' : 'thin_cross';
        } else if (below.shape === BlockShape.FULL && !BLOCKS[below.id]?.specialShape) {
          wallMode = 'full';
        }
      }
      emitGableWedgeBlock(buf, wx, wy, wz, rot, y0, y1, wallMode, mats, faceOverrides ?? belowOv);
      return;
    }

    const gentleTier = (open ? 1 : 0) + (topHalf ? 2 : 0);
    const y0 =
      specialShape === 'roof_gentle'
        ? gentleTier * 0.25
        : specialShape === 'roof_half_high'
          ? 0.5
          : 0.0;
    const y1 =
      specialShape === 'roof_gentle'
        ? (gentleTier + 1) * 0.25
        : specialShape === 'roof_half_low'
          ? 0.5
          : 1.0;

    // Direction vectors in world space for this roof's local axes
    const [fx, , fz] = rotateLocalDir(0, 0, 1, rot); // upslope (+Z local)
    const [rx, , rz] = rotateLocalDir(1, 0, 0, rot); // right (+X local)

    // Neighbor checks (same level OR stepped up/down for continuous slopes)
    const hasLowerNeighbor =
      this.isColonialRoofSlopeAt(wx - fx, wy, wz - fz) ||
      this.isColonialRoofSlopeAt(wx - fx, wy - 1, wz - fz);

    const upperSame = this.getBlockState(wx + fx, wy, wz + fz);
    const upperSameSp = BLOCKS[upperSame.id]?.specialShape;
    const upperUp = this.getBlockState(wx + fx, wy + 1, wz + fz);
    const upperUpSp = BLOCKS[upperUp.id]?.specialShape;
    const oppositeRot = ((rot + 2) & 3) as BlockRotation;

    const hasUpperNeighbor =
      (this.isColonialRoofSlopeAt(wx + fx, wy, wz + fz) && upperSame.rot === rot) ||
      (this.isColonialRoofSlopeAt(wx + fx, wy + 1, wz + fz) && upperUp.rot === rot);

    const hasRidgeAtHighEdge =
      (upperSameSp === 'roof_slope' ||
        upperSameSp === 'roof_half_low' ||
        upperSameSp === 'roof_half_high' ||
        upperSameSp === 'roof_gentle') &&
      upperSame.rot === oppositeRot;

    const hasLeft =
      this.isColonialRoofSlopeAt(wx - rx, wy, wz - rz);
    const hasRight =
      this.isColonialRoofSlopeAt(wx + rx, wy, wz + rz);

    // Emit heavy main purlin beam (terça/viga) cleanly every 4 blocks (e.g. z=9 and z=13)
    const slopeCoord = Math.abs(fz) > 0 ? wz : wx;
    const isHighEave = !hasUpperNeighbor && !hasRidgeAtHighEdge && !upperUpSp?.startsWith('roof_');
    const hasPurlin = !hasRidgeAtHighEdge && hasLowerNeighbor && hasUpperNeighbor && (Math.abs(slopeCoord) % 4 === 1);

    // Auto exact diagonal thin/full wall seal underneath rafters when resting on a wall!
    // Uses REAL neighbor connections (not stored placement rot) so corners & long walls never rotate wrongly.
    let wallSealMode: ColonialRoofNeighbors['wallSealMode'] = 'none';
    let sealBothCorner = false;
    if (wy > 0) {
      const below = this.getBlockState(wx, wy - 1, wz);
      const belowDef = BLOCKS[below.id];
      const belowIsSolidWall =
        below.id !== BlockId.AIR &&
        ((belowDef?.solid && !belowDef.specialShape && !belowDef.transparent) ||
          belowDef?.specialShape === 'wall_ramp_low' ||
          belowDef?.specialShape === 'wall_ramp_high' ||
          belowDef?.specialShape === 'wall_ramp_full' ||
          belowDef?.specialShape === 'roof_gable_half');
      if (belowIsSolidWall) {
        if (below.shape === BlockShape.WALL_CENTER) {
          const conn = this.getWallCenterConnections(wx, wy - 1, wz, below.rot);
          const runsZ = conn.negZ || conn.posZ;
          const runsX = conn.negX || conn.posX;
          const isParallel = rot % 2 === 0 ? runsZ : runsX;
          const isCross = rot % 2 === 0 ? runsX : runsZ;
          if (isParallel && isCross) {
            wallSealMode = 'thin_parallel';
            sealBothCorner = true;
          } else if (isCross) {
            wallSealMode = 'thin_cross_high';
          } else {
            wallSealMode = 'thin_parallel';
          }
        } else if (below.shape === BlockShape.FULL) {
          wallSealMode = 'full';
        }
      }
    }

    const neighbors: ColonialRoofNeighbors = {
      hasLowerNeighbor,
      hasUpperNeighbor,
      hasRidgeAtHighEdge,
      openLeft: !hasLeft,
      openRight: !hasRight,
      hasPurlin,
      wallSealMode,
      wallFaceOverrides: faceOverrides ?? belowOv,
      isEave: !hasLowerNeighbor,
      isHighEave,
      timberShade: 0.96 + ((Math.abs(wx * 5 + wz * 3) % 3) * 0.03),
    };

    emitColonialRoofSlope(buf, wx, wy, wz, rot, y0, y1, mats, neighbors, undefined);
    if (sealBothCorner) {
      emitSlopedWallWedge(buf, wx, wy, wz, rot, y0, y1, 0.0, 1.0, 0.37, 0.63, mats.plaster, faceOverrides ?? belowOv);
    }
  }

  private emitIronBars(
    buf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number
  ): void {
    const ironFaces = this.makeUniformFaces(TileIndex.IRON_METAL);
    const { cx, cz, posX, negX, posZ, negZ } = this.getIronBarsLayout(wx, wy, wz);
    const hasAbove = this.isIronBarConnectable(wx, wy + 1, wz);
    const topBarY = hasAbove ? 1.0 : 0.93;

    // Center post
    emitSubBox(buf, wx, wy, wz, 0, cx - 0.04, 0.0, cz - 0.04, cx + 0.04, hasAbove ? 1.0 : 0.96, cz + 0.04, ironFaces, false, 1.04);
    if (!hasAbove) {
      emitSubBox(buf, wx, wy, wz, 0, cx - 0.024, 0.96, cz - 0.024, cx + 0.024, 1.02, cz + 0.024, ironFaces, false, 1.12);
    }

    const emitXArm = (x0: number, x1: number) => {
      if (x1 - x0 <= 0.02) return;
      emitSubBox(buf, wx, wy, wz, 0, x0, 0.08, cz - 0.03, x1, 0.14, cz + 0.03, ironFaces, false, 0.95);
      emitSubBox(buf, wx, wy, wz, 0, x0, 0.48, cz - 0.028, x1, 0.54, cz + 0.028, ironFaces, false, 0.98);
      emitSubBox(buf, wx, wy, wz, 0, x0, 0.84, cz - 0.032, x1, 0.90, cz + 0.032, ironFaces, false, 1.02);

      for (const px of [0.16, 0.36, 0.64, 0.84]) {
        if (px <= x0 + 0.04 || px >= x1 - 0.04 || Math.abs(px - cx) < 0.07) continue;
        emitSubBox(buf, wx, wy, wz, 0, px - 0.024, 0.0, cz - 0.024, px + 0.024, topBarY, cz + 0.024, ironFaces, false, 1.0);
        if (!hasAbove) {
          emitSubBox(buf, wx, wy, wz, 0, px - 0.014, 0.93, cz - 0.014, px + 0.014, 0.99, cz + 0.014, ironFaces, false, 1.1);
        }
      }
    };

    const emitZArm = (z0: number, z1: number) => {
      if (z1 - z0 <= 0.02) return;
      emitSubBox(buf, wx, wy, wz, 0, cx - 0.03, 0.08, z0, cx + 0.03, 0.14, z1, ironFaces, false, 0.95);
      emitSubBox(buf, wx, wy, wz, 0, cx - 0.028, 0.48, z0, cx + 0.028, 0.54, z1, ironFaces, false, 0.98);
      emitSubBox(buf, wx, wy, wz, 0, cx - 0.032, 0.84, z0, cx + 0.032, 0.90, z1, ironFaces, false, 1.02);

      for (const pz of [0.16, 0.36, 0.64, 0.84]) {
        if (pz <= z0 + 0.04 || pz >= z1 - 0.04 || Math.abs(pz - cz) < 0.07) continue;
        emitSubBox(buf, wx, wy, wz, 0, cx - 0.024, 0.0, pz - 0.024, cx + 0.024, topBarY, pz + 0.024, ironFaces, false, 1.0);
        if (!hasAbove) {
          emitSubBox(buf, wx, wy, wz, 0, cx - 0.014, 0.93, pz - 0.014, cx + 0.014, 0.99, pz + 0.014, ironFaces, false, 1.1);
        }
      }
    };

    if (!posX && !negX && !posZ && !negZ) {
      emitXArm(0.0, cx);
      emitXArm(cx, 1.0);
    } else {
      if (negX) emitXArm(0.0, cx);
      if (posX) emitXArm(cx, 1.0);
      if (negZ) emitZArm(0.0, cz);
      if (posZ) emitZArm(cz, 1.0);
    }
  }

  private intersectRayAABB(
    ox: number,
    oy: number,
    oz: number,
    rx: number,
    ry: number,
    rz: number,
    box: AABB
  ): { t: number; nx: number; ny: number; nz: number } | null {
    let tmin = -Infinity;
    let tmax = Infinity;
    let hitNx = 0;
    let hitNy = 0;
    let hitNz = 0;

    // X slab
    if (Math.abs(rx) < 1e-8) {
      if (ox < box.minX || ox > box.maxX) return null;
    } else {
      const invX = 1 / rx;
      let t1 = (box.minX - ox) * invX;
      let t2 = (box.maxX - ox) * invX;
      let nSign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        nSign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = nSign;
        hitNy = 0;
        hitNz = 0;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }

    // Y slab
    if (Math.abs(ry) < 1e-8) {
      if (oy < box.minY || oy > box.maxY) return null;
    } else {
      const invY = 1 / ry;
      let t1 = (box.minY - oy) * invY;
      let t2 = (box.maxY - oy) * invY;
      let nSign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        nSign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = 0;
        hitNy = nSign;
        hitNz = 0;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }

    // Z slab
    if (Math.abs(rz) < 1e-8) {
      if (oz < box.minZ || oz > box.maxZ) return null;
    } else {
      const invZ = 1 / rz;
      let t1 = (box.minZ - oz) * invZ;
      let t2 = (box.maxZ - oz) * invZ;
      let nSign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        nSign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = 0;
        hitNy = 0;
        hitNz = nSign;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }

    if (tmax < 0 || tmin < 0) return null;
    return { t: tmin, nx: hitNx, ny: hitNy, nz: hitNz };
  }

  private intersectRayTriangle(
    ox: number,
    oy: number,
    oz: number,
    rx: number,
    ry: number,
    rz: number,
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number]
  ): number | null {
    const e1x = b[0] - a[0];
    const e1y = b[1] - a[1];
    const e1z = b[2] - a[2];
    const e2x = c[0] - a[0];
    const e2y = c[1] - a[1];
    const e2z = c[2] - a[2];

    const px = ry * e2z - rz * e2y;
    const py = rz * e2x - rx * e2z;
    const pz = rx * e2y - ry * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-7) return null;

    const invDet = 1 / det;
    const tx = ox - a[0];
    const ty = oy - a[1];
    const tz = oz - a[2];
    const u = (tx * px + ty * py + tz * pz) * invDet;
    if (u < -1e-4 || u > 1 + 1e-4) return null;

    const qx = ty * e1z - tz * e1y;
    const qy = tz * e1x - tx * e1z;
    const qz = tx * e1y - ty * e1x;
    const v = (rx * qx + ry * qy + rz * qz) * invDet;
    if (v < -1e-4 || u + v > 1 + 1e-4) return null;

    const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
    return t >= 0 ? t : null;
  }

  private intersectRayMeshFacets(
    ox: number,
    oy: number,
    oz: number,
    rx: number,
    ry: number,
    rz: number,
    bx: number,
    by: number,
    bz: number,
    rot: BlockRotation,
    facets: {
      pts: [number, number, number][];
      normal: [number, number, number];
    }[]
  ): { t: number; nx: number; ny: number; nz: number } | null {
    let bestT = Infinity;
    let bestN: [number, number, number] | null = null;

    for (const facet of facets) {
      const worldPts: [number, number, number][] = facet.pts.map(([px, py, pz]) => {
        const [lx, ly, lz] = rotateLocalPoint(px, py, pz, rot);
        return [bx + lx, by + ly, bz + lz];
      });
      const [wnx, wny, wnz] = rotateLocalDir(facet.normal[0], facet.normal[1], facet.normal[2], rot);
      // Back-face cull against ray direction so clicking front never hits inside face
      if (wnx * rx + wny * ry + wnz * rz > 0.01) continue;

      for (let i = 1; i + 1 < worldPts.length; i++) {
        const t = this.intersectRayTriangle(ox, oy, oz, rx, ry, rz, worldPts[0], worldPts[i], worldPts[i + 1]);
        if (t !== null && t < bestT) {
          bestT = t;
          bestN = [wnx, wny, wnz];
        }
      }
    }

    if (bestN === null) return null;
    return { t: bestT, nx: bestN[0], ny: bestN[1], nz: bestN[2] };
  }

  private intersectRayNonFullBlock(
    ox: number,
    oy: number,
    oz: number,
    rx: number,
    ry: number,
    rz: number,
    bx: number,
    by: number,
    bz: number,
    shape: typeof BlockShape[keyof typeof BlockShape],
    rot: BlockRotation,
    special?: BlockDefinition['specialShape']
  ): { t: number; nx: number; ny: number; nz: number } | null {
    const invSqrt2 = Math.SQRT1_2;
    let facetBest: { t: number; nx: number; ny: number; nz: number } | null = null;
    if (!special && shape === BlockShape.RAMP) {
      facetBest = this.intersectRayMeshFacets(ox, oy, oz, rx, ry, rz, bx, by, bz, rot, [
        { pts: [[0, 0, 0], [0, 1, 1], [1, 1, 1], [1, 0, 0]], normal: [0, invSqrt2, -invSqrt2] },
        { pts: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], normal: [0, -1, 0] },
        { pts: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], normal: [0, 0, 1] },
        { pts: [[1, 0, 0], [1, 1, 1], [1, 0, 1]], normal: [1, 0, 0] },
        { pts: [[0, 0, 1], [0, 1, 1], [0, 0, 0]], normal: [-1, 0, 0] },
      ]);
    } else if (!special && shape === BlockShape.THIN_RAMP) {
      const T = 0.22;
      const H = 0.78;
      facetBest = this.intersectRayMeshFacets(ox, oy, oz, rx, ry, rz, bx, by, bz, rot, [
        { pts: [[0, 0, 0], [0, 1, 1], [1, 1, 1], [1, 0, 0]], normal: [0, invSqrt2, -invSqrt2] },
        { pts: [[1, 0, T], [1, H, 1], [0, H, 1], [0, 0, T]], normal: [0, -invSqrt2, invSqrt2] },
        { pts: [[0, 0, T], [0, 0, 0], [1, 0, 0], [1, 0, T]], normal: [0, -1, 0] },
        { pts: [[1, H, 1], [1, 1, 1], [0, 1, 1], [0, H, 1]], normal: [0, 0, 1] },
        { pts: [[1, 0, 0], [1, 1, 1], [1, H, 1], [1, 0, T]], normal: [1, 0, 0] },
        { pts: [[0, 0, T], [0, H, 1], [0, 1, 1], [0, 0, 0]], normal: [-1, 0, 0] },
      ]);
    } else if (!special && shape === BlockShape.CORNER_RAMP) {
      facetBest = this.intersectRayMeshFacets(ox, oy, oz, rx, ry, rz, bx, by, bz, rot, [
        { pts: [[0, 0, 0], [1, 1, 1], [1, 0, 0]], normal: [0, invSqrt2, -invSqrt2] },
        { pts: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], normal: [-invSqrt2, invSqrt2, 0] },
        { pts: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], normal: [0, -1, 0] },
        { pts: [[1, 0, 1], [1, 1, 1], [0, 0, 1]], normal: [0, 0, 1] },
        { pts: [[1, 0, 0], [1, 1, 1], [1, 0, 1]], normal: [1, 0, 0] },
      ]);
    }

    if (!special && (shape === BlockShape.RAMP || shape === BlockShape.THIN_RAMP || shape === BlockShape.CORNER_RAMP)) {
      const fills = this.fillPieces.get(this.blockKey(bx, by, bz));
      if (!fills || fills.length === 0) return facetBest;
      let best = facetBest;
      for (const f of fills) {
        const res = this.intersectRayAABB(ox, oy, oz, rx, ry, rz, {
          minX: bx + f.minX,
          minY: by + f.minY,
          minZ: bz + f.minZ,
          maxX: bx + f.maxX,
          maxY: by + f.maxY,
          maxZ: bz + f.maxZ,
        });
        if (res && (!best || res.t < best.t)) {
          best = res;
        }
      }
      return best;
    }

    const boxes: AABB[] =
      !special && shape === BlockShape.PILLAR
        ? [
            { minX: bx + 0.22, minY: by, minZ: bz + 0.22, maxX: bx + 0.78, maxY: by + 0.12, maxZ: bz + 0.78 },
            { minX: bx + 0.30, minY: by + 0.12, minZ: bz + 0.30, maxX: bx + 0.70, maxY: by + 0.88, maxZ: bz + 0.70 },
            { minX: bx + 0.22, minY: by + 0.88, minZ: bz + 0.22, maxX: bx + 0.78, maxY: by + 1.0, maxZ: bz + 0.78 },
            ...this.getFillPieces(bx, by, bz).map((f) => ({
              minX: bx + f.minX,
              minY: by + f.minY,
              minZ: bz + f.minZ,
              maxX: bx + f.maxX,
              maxY: by + f.maxY,
              maxZ: bz + f.maxZ,
            })),
          ]
        : this.getBlockColliders(bx, by, bz);

    if (special === 'ceiling_lamp') {
      const mountY = this.getCeilingLampMountY(bx, by, bz);
      const lampBoxes: AABB[] = [
        {
          minX: bx + 0.30,
          minY: Math.min(by + 0.56, mountY - 0.42),
          minZ: bz + 0.30,
          maxX: bx + 0.70,
          maxY: Math.max(by + 1.0, mountY),
          maxZ: bz + 0.70,
        },
      ];
      let bestLamp: { t: number; nx: number; ny: number; nz: number } | null = null;
      for (const box of lampBoxes) {
        const res = this.intersectRayAABB(ox, oy, oz, rx, ry, rz, box);
        if (res && (!bestLamp || res.t < bestLamp.t)) bestLamp = res;
      }
      return bestLamp;
    }

    if (special === 'wall_switch') {
      const zBack = this.getWallSwitchBackOffset(bx, by, bz, rot);
      const pts: [number, number, number][] = [
        rotateLocalPoint(0.32, 0.24, zBack, rot),
        rotateLocalPoint(0.68, 0.76, zBack + 0.11, rot),
      ];
      const minX = bx + Math.min(pts[0][0], pts[1][0]);
      const maxX = bx + Math.max(pts[0][0], pts[1][0]);
      const minY = by + Math.min(pts[0][1], pts[1][1]);
      const maxY = by + Math.max(pts[0][1], pts[1][1]);
      const minZ = bz + Math.min(pts[0][2], pts[1][2]);
      const maxZ = bz + Math.max(pts[0][2], pts[1][2]);
      return this.intersectRayAABB(ox, oy, oz, rx, ry, rz, { minX, minY, minZ, maxX, maxY, maxZ });
    }

    let best: { t: number; nx: number; ny: number; nz: number } | null = null;
    for (const box of boxes) {
      const res = this.intersectRayAABB(ox, oy, oz, rx, ry, rz, box);
      if (res && (!best || res.t < best.t)) {
        best = res;
      }
    }
    return best;
  }

  private intersectAdjacentStretchedDoor(
    ox: number,
    oy: number,
    oz: number,
    rx: number,
    ry: number,
    rz: number,
    bx: number,
    by: number,
    bz: number
  ): {
    t: number;
    nx: number;
    ny: number;
    nz: number;
    doorX: number;
    doorY: number;
    doorZ: number;
    blockId: BlockIdType;
  } | null {
    const offsets: [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    let best: {
      t: number;
      nx: number;
      ny: number;
      nz: number;
      doorX: number;
      doorY: number;
      doorZ: number;
      blockId: BlockIdType;
    } | null = null;

    for (const [dx, dz] of offsets) {
      const dnx = bx + dx;
      const dnz = bz + dz;
      const nId = this.getBlock(dnx, by, dnz);
      if (nId === BlockId.AIR || BLOCKS[nId]?.specialShape !== 'door') continue;
      const cols = this.getBaseColliders(dnx, by, dnz);
      for (const c of cols) {
        const clipped: AABB = {
          minX: Math.max(bx, c.minX),
          minY: Math.max(by, c.minY),
          minZ: Math.max(bz, c.minZ),
          maxX: Math.min(bx + 1, c.maxX),
          maxY: Math.min(by + 1, c.maxY),
          maxZ: Math.min(bz + 1, c.maxZ),
        };
        if (
          clipped.maxX <= clipped.minX + 1e-4 ||
          clipped.maxY <= clipped.minY + 1e-4 ||
          clipped.maxZ <= clipped.minZ + 1e-4
        ) {
          continue;
        }
        const hit = this.intersectRayAABB(ox, oy, oz, rx, ry, rz, clipped);
        if (hit && (!best || hit.t < best.t)) {
          best = { ...hit, doorX: dnx, doorY: by, doorZ: dnz, blockId: nId };
        }
      }
    }
    return best;
  }

  /**
   * Exact 3D DDA Voxel Raycast (Amanatides & Woo) with sub-part precision for sculpted blocks & thin ramps.
   */
  public raycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDistance = 7.5,
    skipTransparent = false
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

    const toCardinalNormal = (hnx: number, hny: number, hnz: number): [number, number, number] => {
      const ax = Math.abs(hnx);
      const ay = Math.abs(hny);
      const az = Math.abs(hnz);
      if (ay >= ax && ay >= az) return [0, hny >= 0 ? 1 : -1, 0];
      if (az >= ax) return [0, 0, hnz >= 0 ? 1 : -1];
      return [hnx >= 0 ? 1 : -1, 0, 0];
    };

    for (let i = 0; i < 64; i++) {
      if (by >= 0 && by < WORLD_SIZE_Y) {
        const st = this.getBlockState(bx, by, bz);
        if (st.id === BlockId.AIR) {
          const adjDoorHit = this.intersectAdjacentStretchedDoor(ox, oy, oz, rx, ry, rz, bx, by, bz);
          if (adjDoorHit && adjDoorHit.t <= maxDistance) {
            const [cnx, cny, cnz] = toCardinalNormal(adjDoorHit.nx, adjDoorHit.ny, adjDoorHit.nz);
            return {
              hit: true,
              bx: adjDoorHit.doorX,
              by: adjDoorHit.doorY,
              bz: adjDoorHit.doorZ,
              nx: cnx,
              ny: cny,
              nz: cnz,
              blockId: adjDoorHit.blockId,
              distance: adjDoorHit.t,
              hitX: ox + rx * adjDoorHit.t,
              hitY: oy + ry * adjDoorHit.t,
              hitZ: oz + rz * adjDoorHit.t,
            };
          }
        } else {
          const def = BLOCKS[st.id];
          if (skipTransparent && def.transparent && def.specialShape !== 'door') {
            // Allow TV screens to stay visible through glass windows and foliage
          } else if (st.shape === BlockShape.FULL && !def.specialShape) {
            return {
              hit: true,
              bx,
              by,
              bz,
              nx,
              ny,
              nz,
              blockId: st.id,
              distance: dist,
              hitX: ox + rx * dist,
              hitY: oy + ry * dist,
              hitZ: oz + rz * dist,
            };
          } else {
            const subHit = this.intersectRayNonFullBlock(
              ox, oy, oz, rx, ry, rz,
              bx, by, bz, st.shape, st.rot, def.specialShape
            );
            const adjDoorHit =
              def.specialShape !== 'door'
                ? this.intersectAdjacentStretchedDoor(ox, oy, oz, rx, ry, rz, bx, by, bz)
                : null;

            if (adjDoorHit && adjDoorHit.t <= maxDistance && (!subHit || adjDoorHit.t < subHit.t)) {
              const [cnx, cny, cnz] = toCardinalNormal(adjDoorHit.nx, adjDoorHit.ny, adjDoorHit.nz);
              return {
                hit: true,
                bx: adjDoorHit.doorX,
                by: adjDoorHit.doorY,
                bz: adjDoorHit.doorZ,
                nx: cnx,
                ny: cny,
                nz: cnz,
                blockId: adjDoorHit.blockId,
                distance: adjDoorHit.t,
                hitX: ox + rx * adjDoorHit.t,
                hitY: oy + ry * adjDoorHit.t,
                hitZ: oz + rz * adjDoorHit.t,
              };
            }

            if (subHit && subHit.t <= maxDistance) {
              const [cnx, cny, cnz] = toCardinalNormal(subHit.nx, subHit.ny, subHit.nz);
              return {
                hit: true,
                bx,
                by,
                bz,
                nx: cnx,
                ny: cny,
                nz: cnz,
                blockId: st.id,
                distance: subHit.t,
                hitX: ox + rx * subHit.t,
                hitY: oy + ry * subHit.t,
                hitZ: oz + rz * subHit.t,
              };
            }
          }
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

  private emitFillPieces(
    opBuf: MeshBuffers,
    cuBuf: MeshBuffers,
    trBuf: MeshBuffers,
    wx: number,
    wy: number,
    wz: number
  ): void {
    const fills = this.fillPieces.get(this.blockKey(wx, wy, wz));
    if (!fills || fills.length === 0) return;
    for (const f of fills) {
      const fDef = BLOCKS[f.blockId];
      if (!fDef || f.blockId === BlockId.AIR) continue;
      const isCutout = Boolean(fDef.alphaCutout);
      const isTrans = fDef.transparent && !isCutout;
      const fOverrides = this.buildFaceOverrides(f.faceFinishes);
      const buf = fOverrides ? opBuf : isCutout ? cuBuf : isTrans ? trBuf : opBuf;
      const faces: BoxFaceUVs = {
        top: getTileUVBounds(fDef.faces.top),
        bottom: getTileUVBounds(fDef.faces.bottom),
        front: getTileUVBounds(fDef.faces.front ?? fDef.faces.side),
        side: getTileUVBounds(fDef.faces.side),
      };
      emitSubBox(buf, wx, wy, wz, 0, f.minX, f.minY, f.minZ, f.maxX, f.maxY, f.maxZ, faces, fDef.emissive, 1.0, fOverrides);
    }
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
      chunk.grassMesh?.dispose();
    }
    this.chunks.clear();
    this.deltas.clear();
    this.metaDeltas.clear();
    this.faceFinishes.clear();
    this.fillPieces.clear();
    this.underCeramics.clear();
    this.openPostigos.clear();
    this.chunkDeltaIndex.clear();
    this.chunkMetaIndex.clear();
    this.chunkLampIndex.clear();
    this.chunkVenezianaIndex.clear();
    this.modifiedCount = 0;
    this.seed = Math.floor(Math.random() * 900000) + 10000;
    this.savedPlayer = null;
    this.pendingPlayerState = null;
    this.lastStreamCx = Number.NaN;
    this.lastStreamCz = Number.NaN;
    this.lastMissingScanComplete = false;
    this.pendingGenCount = 0;
    this.visibleChunkCount = 0;
    this.dirtyChunkCount = 0;

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }

    // Always restore the user's original plastered house with diagonal colonial clay roof!
    this.applySaveData(userHouseSave as unknown as WorldSaveData);
    this.saveToStorage();

    this.ensureInitialChunksAround(-11, 11);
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

  public exportSaveData(): WorldSaveData {
    const deltaEntries: Record<string, number> = {};
    for (const [k, v] of this.deltas) {
      deltaEntries[k] = v;
    }
    const metaEntries: Record<string, number> = {};
    for (const [k, v] of this.metaDeltas) {
      if (v !== 0) metaEntries[k] = v;
    }
    const finishEntries: Record<string, BlockFaceFinishes> = {};
    for (const [k, v] of this.faceFinishes) {
      finishEntries[k] = v;
    }
    const fillEntries: Record<string, VoxelFillPiece[]> = {};
    for (const [k, v] of this.fillPieces) {
      if (v.length > 0) fillEntries[k] = v;
    }
    const underCeramicEntries: Record<string, number> = {};
    for (const [k, v] of this.underCeramics) {
      underCeramicEntries[k] = v;
    }
    return {
      seed: this.seed,
      deltas: deltaEntries,
      metaDeltas: metaEntries,
      faceFinishes: finishEntries,
      fillPieces: fillEntries,
      underCeramics: underCeramicEntries,
      openPostigos: Array.from(this.openPostigos),
      player: this.pendingPlayerState ?? this.savedPlayer,
    };
  }

  public importSaveData(data: WorldSaveData): void {
    for (const chunk of this.chunks.values()) {
      chunk.opaqueMesh?.dispose();
      chunk.cutoutMesh?.dispose();
      chunk.transparentMesh?.dispose();
      chunk.grassMesh?.dispose();
    }
    this.chunks.clear();
    this.deltas.clear();
    this.metaDeltas.clear();
    this.faceFinishes.clear();
    this.fillPieces.clear();
    this.underCeramics.clear();
    this.openPostigos.clear();
    this.chunkDeltaIndex.clear();
    this.chunkMetaIndex.clear();
    this.chunkLampIndex.clear();
    this.chunkVenezianaIndex.clear();
    this.modifiedCount = 0;
    this.savedPlayer = null;
    this.pendingPlayerState = null;
    this.lastStreamCx = Number.NaN;
    this.lastStreamCz = Number.NaN;
    this.lastMissingScanComplete = false;
    this.pendingGenCount = 0;
    this.visibleChunkCount = 0;
    this.dirtyChunkCount = 0;

    this.applySaveData(data);
    this.ensureUserHousePresent();
    this.saveToStorage();

    const restored = this.savedPlayer as SavedPlayerState | null;
    const spawnX = restored?.x ?? -11;
    const spawnZ = restored?.z ?? 11;
    this.ensureInitialChunksAround(spawnX, spawnZ);
  }

  public saveToStorage(): void {
    try {
      const payload = JSON.stringify(this.exportSaveData());
      localStorage.setItem(STORAGE_KEY, payload);
    } catch {
      // Ignore storage quota errors
    }
  }

  private applySaveData(parsed: WorldSaveData): void {
    if (typeof parsed.seed === 'number' && Number.isFinite(parsed.seed)) {
      this.seed = parsed.seed;
    }
    if (parsed.deltas && typeof parsed.deltas === 'object') {
      for (const [bKey, val] of Object.entries(parsed.deltas)) {
        if (typeof val !== 'number' || !Number.isFinite(val)) continue;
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
    if (parsed.metaDeltas && typeof parsed.metaDeltas === 'object') {
      for (const [bKey, val] of Object.entries(parsed.metaDeltas)) {
        if (typeof val !== 'number' || val === 0 || !Number.isFinite(val)) continue;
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
    if (parsed.faceFinishes && typeof parsed.faceFinishes === 'object') {
      for (const [bKey, val] of Object.entries(parsed.faceFinishes)) {
        if (val && typeof val === 'object') {
          this.faceFinishes.set(bKey, val);
        }
      }
    }
    if (parsed.fillPieces && typeof parsed.fillPieces === 'object') {
      for (const [bKey, val] of Object.entries(parsed.fillPieces)) {
        if (Array.isArray(val) && val.length > 0) {
          this.fillPieces.set(bKey, val);
        }
      }
    }
    if (parsed.underCeramics && typeof parsed.underCeramics === 'object') {
      for (const [bKey, val] of Object.entries(parsed.underCeramics)) {
        if (typeof val === 'number' && BLOCKS[val as BlockIdType]?.specialShape === 'ceramic') {
          this.underCeramics.set(bKey, val as BlockIdType);
        }
      }
    }
    if (Array.isArray(parsed.openPostigos)) {
      for (const bKey of parsed.openPostigos) {
        if (typeof bKey === 'string') {
          this.openPostigos.add(bKey);
        }
      }
    }
    this.modifiedCount =
      this.deltas.size + this.metaDeltas.size + this.faceFinishes.size + this.fillPieces.size + this.underCeramics.size;
    if (
      parsed.player &&
      typeof parsed.player.x === 'number' &&
      typeof parsed.player.y === 'number' &&
      typeof parsed.player.z === 'number'
    ) {
      const cleanPlayer: SavedPlayerState = {
        x: parsed.player.x,
        y: parsed.player.y,
        z: parsed.player.z,
        yaw: typeof parsed.player.yaw === 'number' ? parsed.player.yaw : 0,
        pitch: typeof parsed.player.pitch === 'number' ? parsed.player.pitch : 0,
        flyMode: Boolean(parsed.player.flyMode),
      };
      this.savedPlayer = cleanPlayer;
      this.pendingPlayerState = cleanPlayer;
    }
  }

  private ensureUserHousePresent(): void {
    const houseData = userHouseSave as unknown as WorldSaveData;
    const houseDeltas = houseData.deltas ?? {};
    let existingInHouse = 0;
    for (const bKey of Object.keys(houseDeltas)) {
      if (this.deltas.has(bKey)) existingInHouse++;
    }
    // If the user's house footprint (1,101 blocks) was lost after a previous reset or blank online world, restore it!
    if (existingInHouse < 200) {
      if (houseData.deltas) {
        for (const [bKey, val] of Object.entries(houseData.deltas)) {
          if (typeof val !== 'number' || !Number.isFinite(val)) continue;
          if (!this.deltas.has(bKey)) {
            this.deltas.set(bKey, val as BlockIdType);
            const [wxStr, , wzStr] = bKey.split(',');
            const cx = Math.floor(Number(wxStr) / CHUNK_SIZE);
            const cz = Math.floor(Number(wzStr) / CHUNK_SIZE);
            const cKey = this.chunkKey(cx, cz);
            const list = this.chunkDeltaIndex.get(cKey) ?? [];
            list.push(bKey);
            this.chunkDeltaIndex.set(cKey, list);
          }
        }
      }
      if (houseData.metaDeltas) {
        for (const [bKey, val] of Object.entries(houseData.metaDeltas)) {
          if (typeof val !== 'number' || val === 0 || !Number.isFinite(val)) continue;
          if (!this.metaDeltas.has(bKey)) {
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
      }
      if (houseData.faceFinishes) {
        for (const [bKey, val] of Object.entries(houseData.faceFinishes)) {
          if (val && typeof val === 'object' && !this.faceFinishes.has(bKey)) {
            this.faceFinishes.set(bKey, val);
          }
        }
      }
      if (houseData.fillPieces) {
        for (const [bKey, val] of Object.entries(houseData.fillPieces)) {
          if (Array.isArray(val) && val.length > 0 && !this.fillPieces.has(bKey)) {
            this.fillPieces.set(bKey, val);
          }
        }
      }
      if (houseData.underCeramics) {
        for (const [bKey, val] of Object.entries(houseData.underCeramics)) {
          if (
            typeof val === 'number' &&
            BLOCKS[val as BlockIdType]?.specialShape === 'ceramic' &&
            !this.underCeramics.has(bKey)
          ) {
            this.underCeramics.set(bKey, val as BlockIdType);
          }
        }
      }
      this.modifiedCount =
        this.deltas.size +
        this.metaDeltas.size +
        this.faceFinishes.size +
        this.fillPieces.size +
        this.underCeramics.size;
    }
  }

  private loadFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorldSaveData;
        this.applySaveData(parsed);
        this.ensureUserHousePresent();
        return;
      }
      // First load: restore the user's house complete with the new interlocking colonial clay roof
      this.applySaveData(userHouseSave as unknown as WorldSaveData);
    } catch {
      // fallback to roofed house blueprint if storage is corrupted
      this.applySaveData(userHouseSave as unknown as WorldSaveData);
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
      chunk.grassMesh?.dispose();
    }
    this.chunks.clear();
    this.chunkLampIndex.clear();
    this.chunkVenezianaIndex.clear();
  }
}
