import {
  AbstractMesh,
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  HemisphericLight,
  InstancedMesh,
  Light,
  Mesh,
  PointLight,
  Ray,
  Scene,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import {
  clearFurnitureSave,
  clearMediaStates,
  FURNITURE_BY_ID,
  FURNITURE_CATALOG,
  FurnitureDefinition,
  FurnitureSaveData,
  getDefaultTownFurniture,
  LED_MODES,
  loadFurnitureSave,
  loadMediaStates,
  MediaInstanceState,
  PlacedFurniture,
  saveFurnitureSave,
  saveMediaStates,
  TV_CHANNELS,
  TvLedMode,
} from './furniture';
import {
  attachMediaChildren,
  buildMediaMesh,
  createMediaMaterials,
  MediaMaterials,
  renderMediaPreviewDataUrl,
} from './mediaFurniture';
import {
  attachKitchenInteractiveParts,
  buildKitchenCarcassMesh,
  buildKitchenFullTemplateMesh,
  KitchenInteractiveHandle,
  RED_KITCHEN_SET_ID,
  renderKitchenPreviewDataUrl,
} from './kitchenEnsemble';
import {
  attachStoveInteractiveParts,
  buildStoveGasCarcassMesh,
  buildStoveGasTemplateMesh,
  renderStoveGasPreviewDataUrl,
  STOVE_GAS_SET_ID,
  StoveInteractiveHandle,
} from './stoveGasSet';
import {
  attachPcInteractiveParts,
  buildPcSetupCarcassMesh,
  buildPcSetupTemplateMesh,
  PC_SCREEN_LOCAL,
  PC_SETUP_ID,
  PcInteractiveHandle,
  renderPcSetupPreviewDataUrl,
} from './pcSetup';
import {
  attachGraniteTableParts,
  attachWhiteChairParts,
  buildGraniteTableCarcassMesh,
  buildGraniteTableTemplateMesh,
  buildWhiteChairCarcassMesh,
  buildWhiteChairTemplateMesh,
  CHAIR_SNAP_DISTANCE,
  GRANITE_TABLE_ID,
  renderGraniteTablePreviewDataUrl,
  renderWhiteChairPreviewDataUrl,
  StaticSubMeshHandle,
  WHITE_CHAIR_ID,
} from './graniteDiningSet';
import {
  attachCornerInteractiveParts,
  buildCornerCarcassMesh,
  buildCornerTemplateMesh,
  getCornerScale,
  MICROWAVE_CORNER_IDS,
  MicrowaveCornerHandle,
  renderCornerPreviewDataUrl,
} from './microwaveCornerSet';
import {
  attachLaundryInteractiveParts,
  buildLaundryCarcassMesh,
  buildLaundryTemplateMesh,
  LAUNDRY_CORNER_IDS,
  LaundryCornerHandle,
  renderLaundryPreviewDataUrl,
} from './laundryCornerSet';
import {
  attachParrotCageParts,
  buildParrotCageCarcassMesh,
  buildParrotCageTemplateMesh,
  PARROT_CAGE_IDS,
  ParrotCageHandle,
  renderParrotCagePreviewDataUrl,
} from './parrotCageSet';
import {
  attachGraniteFruteiraParts,
  buildGraniteFruteiraCarcassMesh,
  buildGraniteFruteiraTemplateMesh,
  GRANITE_FRUTEIRA_IDS,
  GraniteFruteiraHandle,
  renderGraniteFruteiraPreviewDataUrl,
} from './graniteFruteiraSet';
import {
  attachKitchenSinkParts,
  buildKitchenSinkCarcassMesh,
  buildKitchenSinkTemplateMesh,
  KITCHEN_SINK_5_IDS,
  KitchenSinkHandle,
  renderKitchenSinkPreviewDataUrl,
} from './kitchenSinkSet';
import {
  attachFloralChairParts,
  attachMarbleTableParts,
  buildFloralChairCarcassMesh,
  buildFloralChairTemplateMesh,
  buildMarbleSetBundleTemplateMesh,
  buildMarbleTableCarcassMesh,
  buildMarbleTableTemplateMesh,
  FLORAL_CHAIR_ID,
  MARBLE_CHAIR_SNAP_X,
  MARBLE_CHAIR_SNAP_Z,
  MARBLE_DINING_IDS,
  MARBLE_SET_4C_ID,
  MARBLE_TABLE_ID,
  MarbleDiningHandle,
  renderMarbleDiningPreviewDataUrl,
} from './marbleFloralDiningSet';
import {
  attachTvRackParts,
  buildTvRackCarcassMesh,
  buildTvRackTemplateMesh,
  renderTvRackPreviewDataUrl,
  TV_RACK_CLUTTER_IDS,
  TvRackHandle,
} from './tvRackClutterSet';
import {
  attachFloorRackParts,
  attachSantaShelfParts,
  buildFloorRackCarcassMesh,
  buildFloorRackTemplateMesh,
  buildSantaShelfCarcassMesh,
  buildSantaShelfTemplateMesh,
  FLOOR_RACK_CLUTTER_ID,
  renderSantaRackPreviewDataUrl,
  SANTA_FLOOR_RACK_IDS,
  SANTA_WALL_SHELF_ID,
  SantaRackHandle,
} from './santaShelfFloorRackSet';
import {
  attachBeigeSofaParts,
  BEIGE_SOFA_IDS,
  BeigeSofaHandle,
  buildBeigeSofaCarcassMesh,
  buildBeigeSofaTemplateMesh,
  renderBeigeSofaPreviewDataUrl,
} from './beigeSofaSet';
import {
  attachRockingChairParts,
  buildRockingChairCarcassMesh,
  buildRockingChairTemplateMesh,
  renderRockingChairPreviewDataUrl,
  ROCKING_CHAIR_IDS,
  RockingChairHandle,
} from './rockingChairSet';
import {
  attachDoubleBoxBedParts,
  buildDoubleBoxBedCarcassMesh,
  buildDoubleBoxBedTemplateMesh,
  DOUBLE_BOX_BED_IDS,
  DoubleBoxBedHandle,
  renderDoubleBoxBedPreviewDataUrl,
} from './doubleBoxBedSet';
import {
  attachDarkWardrobeParts,
  buildDarkWardrobeCarcassMesh,
  buildDarkWardrobeTemplateMesh,
  DARK_WARDROBE_IDS,
  DarkWardrobeHandle,
  renderDarkWardrobePreviewDataUrl,
} from './darkWardrobeSet';
import {
  attachPedestalFanParts,
  buildPedestalFanCarcassMesh,
  buildPedestalFanTemplateMesh,
  PEDESTAL_FAN_IDS,
  PedestalFanHandle,
  renderPedestalFanPreviewDataUrl,
} from './pedestalFanSet';
import {
  attachSonyRackParts,
  buildSonyRackCarcassMesh,
  buildSonyRackTemplateMesh,
  renderSonyRackPreviewDataUrl,
  SONY_RACK_ID,
  SONY_RACK_IDS,
  SonyRackHandle,
  TV_PAIR_FORWARD_OFFSET,
  TV_PAIR_LIFT_Y,
} from './sonyRackSet';
import {
  attachSunflowerVaseParts,
  buildSunflowerVaseCarcassMesh,
  buildSunflowerVaseTemplateMesh,
  renderSunflowerVasePreviewDataUrl,
  SUNFLOWER_VASE_IDS,
  SunflowerVaseHandle,
} from './sunflowerVaseSet';
import {
  attachTableFanParts,
  buildTableFanCarcassMesh,
  buildTableFanTemplateMesh,
  renderTableFanPreviewDataUrl,
  TABLE_FAN_IDS,
  TableFanHandle,
} from './tableFanSet';
import {
  attachIronGateParts,
  buildIronGateCarcassMesh,
  buildIronGateTemplateMesh,
  computeIronGateCollisionBoxes,
  IG_H,
  IG_W,
  IRON_GATE_ID,
  IRON_GATE_IDS,
  IronGateHandle,
  renderIronGatePreviewDataUrl,
} from './ironGateSet';
import {
  attachBrisanetBlackParts,
  attachBrisanetWifiParts,
  BRISANET_WIFI_BLACK_ID,
  BRISANET_WIFI_IDS,
  BrisanetWifiHandle,
  buildBrisanetBlackCarcassMesh,
  buildBrisanetBlackTemplateMesh,
  buildBrisanetWifiCarcassMesh,
  buildBrisanetWifiTemplateMesh,
  renderBrisanetBlackPreviewDataUrl,
  renderBrisanetWifiPreviewDataUrl,
} from './brisanetWifiSet';
import {
  attachCurtainParts,
  buildCurtainCarcassMesh,
  buildCurtainTemplateMesh,
  CURTAIN_H,
  CURTAIN_ID,
  CURTAIN_IDS,
  CURTAIN_MAX_H,
  CURTAIN_MAX_W,
  CURTAIN_MIN_H,
  CURTAIN_MIN_W,
  CURTAIN_W,
  CurtainHandle,
  renderCurtainPreviewDataUrl,
} from './curtainSet';
import {
  attachWallShelfParts,
  buildWallShelfCarcassMesh,
  buildWallShelfTemplateMesh,
  renderWallShelfPreviewDataUrl,
  WALL_SHELF_CLUTTER_IDS,
  WallShelfClutterHandle,
} from './wallShelfClutterSet';
import {
  attachBathroomParts,
  BATHROOM_REAL_IDS,
  BathroomItemHandle,
  buildBathroomCarcassMesh,
  buildBathroomTemplateMesh,
  renderBathroomPreviewDataUrl,
} from './bathroomRealSet';
import { sonyAudioEngine } from './sonyAudioEngine';
import { AABB } from './shapes';

export interface FurnitureTemplate {
  def: FurnitureDefinition;
  mesh: Mesh;
  localMin: Vector3;
  localMax: Vector3;
  size: [number, number, number];
  previewUrl: string;
}

export interface FurnitureRaycastHit {
  hit: true;
  uid: string;
  furnitureId: string;
  distance: number;
  hitX: number;
  hitY: number;
  hitZ: number;
  nx: number;
  ny: number;
  nz: number;
  worldBox: AABB;
  partKey?: string;
  partLabel?: string;
}

interface ActiveFurnitureInstance {
  data: PlacedFurniture;
  mesh: InstancedMesh | Mesh;
  worldBox: AABB;
  screenMesh?: Mesh;
  ledMesh?: Mesh;
  kitchenRig?: KitchenInteractiveHandle;
  stoveRig?: StoveInteractiveHandle;
  pcRig?: PcInteractiveHandle;
  staticRig?: StaticSubMeshHandle;
  cornerRig?: MicrowaveCornerHandle;
  laundryRig?: LaundryCornerHandle;
  parrotRig?: ParrotCageHandle;
  fruteiraRig?: GraniteFruteiraHandle;
  kitchenSinkRig?: KitchenSinkHandle;
  marbleDiningRig?: MarbleDiningHandle;
  tvRackRig?: TvRackHandle;
  santaRackRig?: SantaRackHandle;
  beigeSofaRig?: BeigeSofaHandle;
  rockingChairRig?: RockingChairHandle;
  doubleBoxBedRig?: DoubleBoxBedHandle;
  darkWardrobeRig?: DarkWardrobeHandle;
  pedestalFanRig?: PedestalFanHandle;
  sonyRackRig?: SonyRackHandle;
  sunflowerVaseRig?: SunflowerVaseHandle;
  tableFanRig?: TableFanHandle;
  ironGateRig?: IronGateHandle;
  brisanetWifiRig?: BrisanetWifiHandle;
  curtainRig?: CurtainHandle;
  wallShelfRig?: WallShelfClutterHandle;
  bathroomRig?: BathroomItemHandle;
}

function computeRotatedAABB(
  localMin: Vector3,
  localMax: Vector3,
  x: number,
  y: number,
  z: number,
  yaw: number
): AABB {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const xs = [localMin.x, localMax.x];
  const zs = [localMin.z, localMax.z];

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const lx of xs) {
    for (const lz of zs) {
      const rx = lx * cos + lz * sin;
      const rz = -lx * sin + lz * cos;
      if (rx < minX) minX = rx;
      if (rx > maxX) maxX = rx;
      if (rz < minZ) minZ = rz;
      if (rz > maxZ) maxZ = rz;
    }
  }

  return {
    minX: x + minX,
    minY: y + localMin.y,
    minZ: z + minZ,
    maxX: x + maxX,
    maxY: y + localMax.y,
    maxZ: z + maxZ,
  };
}

export class FurnitureManager {
  private scene: Scene;
  private material: StandardMaterial;
  private ghostMaterial: StandardMaterial;
  private templates = new Map<string, FurnitureTemplate>();
  private instances = new Map<string, ActiveFurnitureInstance>();
  private removedDefaults = new Set<string>();
  private userPlaced: PlacedFurniture[] = [];
  private mediaStates: Record<string, MediaInstanceState> = {};
  private mediaMats: MediaMaterials | null = null;
  private tvGlowLights = new Map<string, PointLight>();
  private readonly maxTvGlowLights: number;
  private loaded = false;
  private disposed = false;
  private ghostMesh: Mesh | null = null;
  private ghostFurnitureId: string | null = null;
  private kitchenCarcassMesh: Mesh | null = null;
  private stoveCarcassMesh: Mesh | null = null;
  private pcCarcassMesh: Mesh | null = null;
  private graniteTableCarcassMesh: Mesh | null = null;
  private whiteChairCarcassMesh: Mesh | null = null;
  private cornerCarcassMeshes = new Map<string, Mesh>();
  private laundryCarcassMeshes = new Map<string, Mesh>();
  private parrotCarcassMesh: Mesh | null = null;
  private fruteiraCarcassMesh: Mesh | null = null;
  private kitchenSinkCarcassMesh: Mesh | null = null;
  private marbleTableCarcassMesh: Mesh | null = null;
  private floralChairCarcassMesh: Mesh | null = null;
  private tvRackCarcassMesh: Mesh | null = null;
  private santaShelfCarcassMesh: Mesh | null = null;
  private floorRackCarcassMesh: Mesh | null = null;
  private beigeSofaCarcassMesh: Mesh | null = null;
  private rockingChairCarcassMesh: Mesh | null = null;
  private doubleBoxBedCarcassMeshes = new Map<string, Mesh>();
  private darkWardrobeCarcassMesh: Mesh | null = null;
  private pedestalFanCarcassMesh: Mesh | null = null;
  private sonyRackCarcassMesh: Mesh | null = null;
  private sunflowerVaseCarcassMesh: Mesh | null = null;
  private tableFanCarcassMesh: Mesh | null = null;
  private ironGateCarcassMesh: Mesh | null = null;
  private brisanetWifiCarcassMesh: Mesh | null = null;
  private brisanetBlackCarcassMesh: Mesh | null = null;
  private curtainCarcassMesh: Mesh | null = null;
  private wallShelfCarcassMesh: Mesh | null = null;
  private bathroomCarcassMeshes = new Map<string, Mesh>();
  private bassShakeTime = 0;
  private worldColliderQuery: ((wx: number, wy: number, wz: number) => AABB[]) | null = null;
  private onCornerEventCallback?: (msg: string) => void;
  private onReadyCallback?: (previews: Record<string, string>) => void;
  private lastImportedFurnitureJson = '';
  private pendingPreviews: Record<string, string> | null = null;
  private previewCaptureStarted = false;

  constructor(scene: Scene, onReady?: (previews: Record<string, string>) => void) {
    this.scene = scene;
    this.onReadyCallback = onReady;

    const isMobile =
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));

    this.material = new StandardMaterial('furniture-shared-mat', scene);
    this.material.diffuseColor = new Color3(1, 1, 1);
    this.material.specularColor = new Color3(0.08, 0.08, 0.08);
    this.material.emissiveColor = new Color3(0.14, 0.14, 0.14);
    this.material.ambientColor = new Color3(0.55, 0.55, 0.55);
    this.material.maxSimultaneousLights = isMobile ? 5 : 7;
    this.material.backFaceCulling = false;

    this.ghostMaterial = new StandardMaterial('furniture-ghost-mat', scene);
    this.ghostMaterial.diffuseColor = new Color3(0.35, 0.95, 0.65);
    this.ghostMaterial.emissiveColor = new Color3(0.18, 0.65, 0.4);
    this.ghostMaterial.specularColor = Color3.Black();
    this.ghostMaterial.alpha = 0.52;
    this.ghostMaterial.backFaceCulling = false;

    this.maxTvGlowLights = isMobile ? 1 : 2;
    const save = loadFurnitureSave();
    this.removedDefaults = new Set(save.removedDefaults);
    this.userPlaced = save.placed;
    this.mediaStates = loadMediaStates();
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public setCornerEventCallback(cb: (msg: string) => void): void {
    this.onCornerEventCallback = cb;
  }

  public setTimeOfDayLighting(tod: 'day' | 'sunset' | 'night'): void {
    if (tod === 'day') {
      this.material.emissiveColor = new Color3(0.14, 0.14, 0.14);
      this.material.ambientColor = new Color3(0.55, 0.55, 0.55);
    } else if (tod === 'sunset') {
      this.material.emissiveColor = new Color3(0.08, 0.06, 0.06);
      this.material.ambientColor = new Color3(0.42, 0.36, 0.34);
    } else {
      this.material.emissiveColor = new Color3(0.025, 0.028, 0.04);
      this.material.ambientColor = new Color3(0.18, 0.22, 0.32);
    }
  }

  public async loadAsync(onProgress?: (ratio: number) => void): Promise<void> {
    const previews: Record<string, string> = {};

    try {
      // Register procedural Smart TVs, TV panels, racks, soundbar, console, and 5-block kitchen + fridge set
      this.mediaMats = createMediaMaterials(this.scene);
      const totalItems = Math.max(1, FURNITURE_CATALOG.length);
      let processedIdx = 0;
      for (const def of FURNITURE_CATALOG) {
        processedIdx++;
        if (processedIdx % 2 === 0) {
          onProgress?.((processedIdx / totalItems) * 0.72);
          await new Promise<void>((r) => setTimeout(r, 0));
          if (this.disposed) return;
        }
        if (!def.isProcedural) continue;
        if (def.id === RED_KITCHEN_SET_ID) {
          const fullMesh = buildKitchenFullTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildKitchenCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.kitchenCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderKitchenPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, {
            def,
            mesh: fullMesh,
            localMin,
            localMax,
            size,
            previewUrl,
          });
          continue;
        }
        if (def.id === STOVE_GAS_SET_ID) {
          const fullMesh = buildStoveGasTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildStoveGasCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.stoveCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderStoveGasPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, {
            def,
            mesh: fullMesh,
            localMin,
            localMax,
            size,
            previewUrl,
          });
          continue;
        }
        if (def.id === PC_SETUP_ID) {
          const fullMesh = buildPcSetupTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildPcSetupCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.pcCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderPcSetupPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, {
            def,
            mesh: fullMesh,
            localMin,
            localMax,
            size,
            previewUrl,
          });
          continue;
        }
        if (def.id === GRANITE_TABLE_ID) {
          const fullMesh = buildGraniteTableTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildGraniteTableCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.graniteTableCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderGraniteTablePreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (def.id === WHITE_CHAIR_ID) {
          const fullMesh = buildWhiteChairTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildWhiteChairCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.whiteChairCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderWhiteChairPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (MICROWAVE_CORNER_IDS.has(def.id)) {
          const fullMesh = buildCornerTemplateMesh(def.id, this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildCornerCarcassMesh(def.id, this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.cornerCarcassMeshes.set(def.id, carcass);
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderCornerPreviewDataUrl(def.id);
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (LAUNDRY_CORNER_IDS.has(def.id)) {
          const fullMesh = buildLaundryTemplateMesh(def.id, this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildLaundryCarcassMesh(def.id, this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.laundryCarcassMeshes.set(def.id, carcass);
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderLaundryPreviewDataUrl(def.id);
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (PARROT_CAGE_IDS.has(def.id)) {
          const fullMesh = buildParrotCageTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildParrotCageCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.parrotCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderParrotCagePreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (GRANITE_FRUTEIRA_IDS.has(def.id)) {
          const fullMesh = buildGraniteFruteiraTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildGraniteFruteiraCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.fruteiraCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderGraniteFruteiraPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (KITCHEN_SINK_5_IDS.has(def.id)) {
          const fullMesh = buildKitchenSinkTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildKitchenSinkCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.kitchenSinkCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderKitchenSinkPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (MARBLE_DINING_IDS.has(def.id)) {
          const fullMesh =
            def.id === MARBLE_TABLE_ID
              ? buildMarbleTableTemplateMesh(this.scene, this.material)
              : def.id === FLORAL_CHAIR_ID
                ? buildFloralChairTemplateMesh(this.scene, this.material)
                : buildMarbleSetBundleTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          if (def.id === MARBLE_TABLE_ID) {
            const c = buildMarbleTableCarcassMesh(this.scene, this.material);
            c.isPickable = false;
            c.setEnabled(false);
            this.marbleTableCarcassMesh = c;
          } else if (def.id === FLORAL_CHAIR_ID) {
            const c = buildFloralChairCarcassMesh(this.scene, this.material);
            c.isPickable = false;
            c.setEnabled(false);
            this.floralChairCarcassMesh = c;
          }
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderMarbleDiningPreviewDataUrl(def.id);
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (TV_RACK_CLUTTER_IDS.has(def.id)) {
          const fullMesh = buildTvRackTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildTvRackCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.tvRackCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderTvRackPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (SANTA_FLOOR_RACK_IDS.has(def.id)) {
          const isShelf = def.id === SANTA_WALL_SHELF_ID;
          const fullMesh = isShelf
            ? buildSantaShelfTemplateMesh(this.scene, this.material)
            : buildFloorRackTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = isShelf
            ? buildSantaShelfCarcassMesh(this.scene, this.material)
            : buildFloorRackCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          if (isShelf) this.santaShelfCarcassMesh = carcass;
          else this.floorRackCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderSantaRackPreviewDataUrl(def.id);
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (BEIGE_SOFA_IDS.has(def.id)) {
          const fullMesh = buildBeigeSofaTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildBeigeSofaCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.beigeSofaCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderBeigeSofaPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (ROCKING_CHAIR_IDS.has(def.id)) {
          const fullMesh = buildRockingChairTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildRockingChairCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.rockingChairCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderRockingChairPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (DOUBLE_BOX_BED_IDS.has(def.id)) {
          const fullMesh = buildDoubleBoxBedTemplateMesh(this.scene, this.material, def.id);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildDoubleBoxBedCarcassMesh(this.scene, this.material, def.id);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.doubleBoxBedCarcassMeshes.set(def.id, carcass);
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderDoubleBoxBedPreviewDataUrl(def.id);
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (DARK_WARDROBE_IDS.has(def.id)) {
          const fullMesh = buildDarkWardrobeTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildDarkWardrobeCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.darkWardrobeCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderDarkWardrobePreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (PEDESTAL_FAN_IDS.has(def.id)) {
          const fullMesh = buildPedestalFanTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildPedestalFanCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.pedestalFanCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderPedestalFanPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (SONY_RACK_IDS.has(def.id)) {
          const fullMesh = buildSonyRackTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildSonyRackCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.sonyRackCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderSonyRackPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (SUNFLOWER_VASE_IDS.has(def.id)) {
          const fullMesh = buildSunflowerVaseTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildSunflowerVaseCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.sunflowerVaseCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderSunflowerVasePreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (TABLE_FAN_IDS.has(def.id)) {
          const fullMesh = buildTableFanTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildTableFanCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.tableFanCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderTableFanPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (IRON_GATE_IDS.has(def.id)) {
          const fullMesh = buildIronGateTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildIronGateCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.ironGateCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderIronGatePreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (def.id === BRISANET_WIFI_BLACK_ID) {
          const fullMesh = buildBrisanetBlackTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildBrisanetBlackCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.brisanetBlackCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderBrisanetBlackPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (BRISANET_WIFI_IDS.has(def.id)) {
          const fullMesh = buildBrisanetWifiTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildBrisanetWifiCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.brisanetWifiCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderBrisanetWifiPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (CURTAIN_IDS.has(def.id)) {
          const fullMesh = buildCurtainTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildCurtainCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.curtainCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderCurtainPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (WALL_SHELF_CLUTTER_IDS.has(def.id)) {
          const fullMesh = buildWallShelfTemplateMesh(this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildWallShelfCarcassMesh(this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.wallShelfCarcassMesh = carcass;
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderWallShelfPreviewDataUrl();
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        if (BATHROOM_REAL_IDS.has(def.id)) {
          const fullMesh = buildBathroomTemplateMesh(def.id, this.scene, this.material);
          fullMesh.isPickable = false;
          fullMesh.setEnabled(false);
          const carcass = buildBathroomCarcassMesh(def.id, this.scene, this.material);
          carcass.isPickable = false;
          carcass.setEnabled(false);
          this.bathroomCarcassMeshes.set(def.id, carcass);
          const normBi = fullMesh.getBoundingInfo();
          const localMin = normBi.boundingBox.minimum.clone();
          const localMax = normBi.boundingBox.maximum.clone();
          const size: [number, number, number] = [
            Number((localMax.x - localMin.x).toFixed(2)),
            Number((localMax.y - localMin.y).toFixed(2)),
            Number((localMax.z - localMin.z).toFixed(2)),
          ];
          const previewUrl = renderBathroomPreviewDataUrl(def.id);
          previews[def.id] = previewUrl;
          this.templates.set(def.id, { def, mesh: fullMesh, localMin, localMax, size, previewUrl });
          continue;
        }
        const mesh = buildMediaMesh(def.id, this.scene, this.material);
        mesh.isPickable = false;
        mesh.setEnabled(false);
        const normBi = mesh.getBoundingInfo();
        const localMin = normBi.boundingBox.minimum.clone();
        const localMax = normBi.boundingBox.maximum.clone();
        const size: [number, number, number] = [
          Number((localMax.x - localMin.x).toFixed(2)),
          Number((localMax.y - localMin.y).toFixed(2)),
          Number((localMax.z - localMin.z).toFixed(2)),
        ];
        const previewUrl = renderMediaPreviewDataUrl(def.id);
        previews[def.id] = previewUrl;
        this.templates.set(def.id, {
          def,
          mesh,
          localMin,
          localMax,
          size,
          previewUrl,
        });
      }

      this.loaded = true;
      onProgress?.(0.75);
      await this.spawnAllSavedAndDefaultsAsync((spRatio) => {
        onProgress?.(0.75 + spRatio * 0.25);
      });
      if (this.disposed) return;
      onProgress?.(1);
      this.onReadyCallback?.({ ...previews });
      this.pendingPreviews = previews;

    } catch (err) {
      console.error('Erro ao inicializar móveis procedurais:', err);
    }
  }

  public startPreviewCapture(): void {
    if (this.previewCaptureStarted || !this.pendingPreviews || this.disposed) return;
    this.previewCaptureStarted = true;
    void this.captureReal3DPreviewsAsync(this.pendingPreviews);
  }

  private async spawnAllSavedAndDefaultsAsync(onProgress?: (ratio: number) => void): Promise<void> {
    this.clearAllInstances();
    const defaults = getDefaultTownFurniture();
    const toSpawn: PlacedFurniture[] = [];
    for (const item of defaults) {
      if (this.removedDefaults.has(item.uid)) continue;
      const override = this.userPlaced.find((p) => p.uid === item.uid);
      if (override) continue;
      toSpawn.push(item);
    }
    for (const item of this.userPlaced) {
      toSpawn.push(item);
    }
    const total = Math.max(1, toSpawn.length);
    const prevDirty = this.scene.blockMaterialDirtyMechanism;
    this.scene.blockMaterialDirtyMechanism = true;
    try {
      for (let i = 0; i < toSpawn.length; i++) {
        if (this.disposed) return;
        this.spawnInstance(toSpawn[i]);
        if ((i + 1) % 5 === 0) {
          onProgress?.((i + 1) / total);
          this.scene.blockMaterialDirtyMechanism = prevDirty;
          await new Promise<void>((r) => setTimeout(r, 0));
          if (this.disposed) return;
          this.scene.blockMaterialDirtyMechanism = true;
        }
      }
    } finally {
      this.scene.blockMaterialDirtyMechanism = prevDirty;
    }
  }

  private spawnAllSavedAndDefaults(): void {
    this.clearAllInstances();

    const defaults = getDefaultTownFurniture();
    for (const item of defaults) {
      if (this.removedDefaults.has(item.uid)) continue;
      const override = this.userPlaced.find((p) => p.uid === item.uid);
      if (override) continue;
      this.spawnInstance(item);
    }

    for (const item of this.userPlaced) {
      this.spawnInstance(item);
    }
  }

  private clearAllInstances(): void {
    for (const gl of this.tvGlowLights.values()) {
      gl.dispose();
    }
    this.tvGlowLights.clear();
    for (const inst of this.instances.values()) {
      inst.screenMesh?.dispose();
      inst.ledMesh?.dispose();
      inst.kitchenRig?.dispose();
      inst.stoveRig?.dispose();
      inst.pcRig?.dispose();
      inst.staticRig?.dispose();
      inst.cornerRig?.dispose();
      inst.laundryRig?.dispose();
      inst.parrotRig?.dispose();
      inst.fruteiraRig?.dispose();
      inst.kitchenSinkRig?.dispose();
      inst.marbleDiningRig?.dispose();
      inst.tvRackRig?.dispose();
      inst.santaRackRig?.dispose();
      inst.beigeSofaRig?.dispose();
      inst.rockingChairRig?.dispose();
      inst.doubleBoxBedRig?.dispose();
      inst.darkWardrobeRig?.dispose();
      inst.pedestalFanRig?.dispose();
      inst.sonyRackRig?.dispose();
      inst.sunflowerVaseRig?.dispose();
      inst.tableFanRig?.dispose();
      inst.ironGateRig?.dispose();
      inst.brisanetWifiRig?.dispose();
      inst.curtainRig?.dispose();
      inst.wallShelfRig?.dispose();
      inst.bathroomRig?.dispose();
      inst.mesh.dispose();
    }
    this.instances.clear();
  }

  private getOrInitMediaState(uid: string, furnitureId: string): MediaInstanceState {
    if (!this.mediaStates[uid]) {
      const def = FURNITURE_BY_ID[furnitureId];
      this.mediaStates[uid] = {
        tvOn: false,
        channel: 0,
        volume: 60,
        ledMode: def?.hasLed ? 'warm' : 'off',
      };
    }
    return this.mediaStates[uid];
  }

  public updateCrimeReport(report: import('./crimeScene3D').CrimeSceneReport | null): void {
    this.mediaMats?.updateCrimeReport(report);
  }

  private applyMediaVisuals(inst: ActiveFurnitureInstance): void {
    if (!this.mediaMats) return;
    const def = FURNITURE_BY_ID[inst.data.furnitureId];
    if (!def) return;
    const st = this.getOrInitMediaState(inst.data.uid, inst.data.furnitureId);

    if (inst.screenMesh) {
      inst.screenMesh.material = st.tvOn
        ? this.mediaMats.channelMats[st.channel] ?? this.mediaMats.channelMats[0]
        : this.mediaMats.screenOffMat;
    }
    if (inst.ledMesh) {
      if (st.ledMode === 'off') {
        inst.ledMesh.setEnabled(false);
      } else {
        inst.ledMesh.material = this.mediaMats.ledMats[st.ledMode];
        inst.ledMesh.setEnabled(true);
      }
    }

    // Soft non-shadow-casting TV ambient glow light (capped for mobile FPS)
    const existing = this.tvGlowLights.get(inst.data.uid);
    if (def.hasScreen && st.tvOn && def.screenLocal) {
      const chInfo = TV_CHANNELS[st.channel] ?? TV_CHANNELS[0];
      const glowColor = Color3.FromHexString(chInfo.glowHex);
      const frontX = Math.sin(inst.data.yaw);
      const frontZ = Math.cos(inst.data.yaw);
      const lx = inst.data.x + frontX * (def.screenLocal.z + 0.55);
      const ly = inst.data.y + def.screenLocal.y;
      const lz = inst.data.z + frontZ * (def.screenLocal.z + 0.55);

      if (existing) {
        existing.position.set(lx, ly, lz);
        existing.diffuse = glowColor;
        existing.specular = glowColor.scale(0.3);
      } else if (this.tvGlowLights.size < this.maxTvGlowLights) {
        const pl = new PointLight(`tv-glow-${inst.data.uid}`, new Vector3(lx, ly, lz), this.scene);
        pl.diffuse = glowColor;
        pl.specular = glowColor.scale(0.3);
        pl.intensity = 1.65;
        pl.range = 6.2;
        pl.falloffType = PointLight.FALLOFF_PHYSICAL;
        this.tvGlowLights.set(inst.data.uid, pl);
      }
    } else if (existing) {
      existing.dispose();
      this.tvGlowLights.delete(inst.data.uid);
    }
  }

  private spawnInstance(item: PlacedFurniture): ActiveFurnitureInstance | null {
    const tpl = this.templates.get(item.furnitureId);
    if (!tpl) return null;

    let mesh: InstancedMesh | Mesh;
    let screenMesh: Mesh | undefined;
    let ledMesh: Mesh | undefined;
    let kitchenRig: KitchenInteractiveHandle | undefined;
    let stoveRig: StoveInteractiveHandle | undefined;
    let pcRig: PcInteractiveHandle | undefined;
    let staticRig: StaticSubMeshHandle | undefined;
    let cornerRig: MicrowaveCornerHandle | undefined;
    let laundryRig: LaundryCornerHandle | undefined;
    let parrotRig: ParrotCageHandle | undefined;
    let fruteiraRig: GraniteFruteiraHandle | undefined;
    let kitchenSinkRig: KitchenSinkHandle | undefined;
    let marbleDiningRig: MarbleDiningHandle | undefined;
    let tvRackRig: TvRackHandle | undefined;
    let santaRackRig: SantaRackHandle | undefined;
    let beigeSofaRig: BeigeSofaHandle | undefined;
    let rockingChairRig: RockingChairHandle | undefined;
    let doubleBoxBedRig: DoubleBoxBedHandle | undefined;
    let darkWardrobeRig: DarkWardrobeHandle | undefined;
    let pedestalFanRig: PedestalFanHandle | undefined;
    let sonyRackRig: SonyRackHandle | undefined;
    let sunflowerVaseRig: SunflowerVaseHandle | undefined;
    let tableFanRig: TableFanHandle | undefined;
    let ironGateRig: IronGateHandle | undefined;
    let brisanetWifiRig: BrisanetWifiHandle | undefined;
    let curtainRig: CurtainHandle | undefined;
    let wallShelfRig: WallShelfClutterHandle | undefined;
    let bathroomRig: BathroomItemHandle | undefined;

    if (item.furnitureId === RED_KITCHEN_SET_ID && this.kitchenCarcassMesh) {
      const cloned = this.kitchenCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      kitchenRig = attachKitchenInteractiveParts(
        cloned,
        this.scene,
        this.material,
        item.uid,
        item.furnitureId
      );
      mesh = cloned;
    } else if (item.furnitureId === STOVE_GAS_SET_ID && this.stoveCarcassMesh) {
      const cloned = this.stoveCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      stoveRig = attachStoveInteractiveParts(
        cloned,
        this.scene,
        this.material,
        item.uid,
        item.furnitureId
      );
      mesh = cloned;
    } else if (item.furnitureId === PC_SETUP_ID && this.pcCarcassMesh) {
      const cloned = this.pcCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      pcRig = attachPcInteractiveParts(cloned, this.scene, item.uid, item.furnitureId);
      mesh = cloned;
    } else if (item.furnitureId === GRANITE_TABLE_ID && this.graniteTableCarcassMesh) {
      const cloned = this.graniteTableCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      staticRig = attachGraniteTableParts(cloned, this.scene, item.uid, item.furnitureId);
      mesh = cloned;
    } else if (item.furnitureId === WHITE_CHAIR_ID && this.whiteChairCarcassMesh) {
      const cloned = this.whiteChairCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      staticRig = attachWhiteChairParts(cloned, this.scene, item.uid, item.furnitureId);
      mesh = cloned;
    } else if (MICROWAVE_CORNER_IDS.has(item.furnitureId)) {
      const baseCarcass = this.cornerCarcassMeshes.get(item.furnitureId);
      if (!baseCarcass) return null;
      const cloned = baseCarcass.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.scaling.setAll(getCornerScale(item.furnitureId));
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      cornerRig = attachCornerInteractiveParts(
        item.furnitureId,
        cloned,
        this.scene,
        this.material,
        item.uid,
        (msg) => this.onCornerEventCallback?.(msg)
      );
      mesh = cloned;
    } else if (LAUNDRY_CORNER_IDS.has(item.furnitureId)) {
      const baseCarcass = this.laundryCarcassMeshes.get(item.furnitureId);
      if (!baseCarcass) return null;
      const cloned = baseCarcass.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      laundryRig = attachLaundryInteractiveParts(
        item.furnitureId,
        cloned,
        this.scene,
        this.material,
        item.uid
      );
      mesh = cloned;
    } else if (PARROT_CAGE_IDS.has(item.furnitureId)) {
      if (!this.parrotCarcassMesh) return null;
      const cloned = this.parrotCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = false;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      parrotRig = attachParrotCageParts(cloned, this.scene, this.material, item.uid);
      mesh = cloned;
    } else if (GRANITE_FRUTEIRA_IDS.has(item.furnitureId)) {
      if (!this.fruteiraCarcassMesh) return null;
      const cloned = this.fruteiraCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      fruteiraRig = attachGraniteFruteiraParts(cloned, this.scene, this.material, item.uid);
      mesh = cloned;
    } else if (KITCHEN_SINK_5_IDS.has(item.furnitureId)) {
      if (!this.kitchenSinkCarcassMesh) return null;
      const cloned = this.kitchenSinkCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      kitchenSinkRig = attachKitchenSinkParts(cloned, this.scene, this.material, item.uid);
      mesh = cloned;
    } else if (item.furnitureId === MARBLE_TABLE_ID && this.marbleTableCarcassMesh) {
      const cloned = this.marbleTableCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      marbleDiningRig = attachMarbleTableParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (item.furnitureId === FLORAL_CHAIR_ID && this.floralChairCarcassMesh) {
      const cloned = this.floralChairCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      marbleDiningRig = attachFloralChairParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (TV_RACK_CLUTTER_IDS.has(item.furnitureId) && this.tvRackCarcassMesh) {
      const cloned = this.tvRackCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      tvRackRig = attachTvRackParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (item.furnitureId === SANTA_WALL_SHELF_ID && this.santaShelfCarcassMesh) {
      const cloned = this.santaShelfCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      santaRackRig = attachSantaShelfParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (item.furnitureId === FLOOR_RACK_CLUTTER_ID && this.floorRackCarcassMesh) {
      const cloned = this.floorRackCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      santaRackRig = attachFloorRackParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (BEIGE_SOFA_IDS.has(item.furnitureId) && this.beigeSofaCarcassMesh) {
      const cloned = this.beigeSofaCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      beigeSofaRig = attachBeigeSofaParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (ROCKING_CHAIR_IDS.has(item.furnitureId) && this.rockingChairCarcassMesh) {
      const cloned = this.rockingChairCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      rockingChairRig = attachRockingChairParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (
      DOUBLE_BOX_BED_IDS.has(item.furnitureId) &&
      this.doubleBoxBedCarcassMeshes.has(item.furnitureId)
    ) {
      const cloned = this.doubleBoxBedCarcassMeshes
        .get(item.furnitureId)!
        .clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      doubleBoxBedRig = attachDoubleBoxBedParts(cloned, this.scene, item.uid, item.furnitureId);
      mesh = cloned;
    } else if (DARK_WARDROBE_IDS.has(item.furnitureId) && this.darkWardrobeCarcassMesh) {
      const cloned = this.darkWardrobeCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      darkWardrobeRig = attachDarkWardrobeParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (PEDESTAL_FAN_IDS.has(item.furnitureId) && this.pedestalFanCarcassMesh) {
      const cloned = this.pedestalFanCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      pedestalFanRig = attachPedestalFanParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (SONY_RACK_IDS.has(item.furnitureId) && this.sonyRackCarcassMesh) {
      const cloned = this.sonyRackCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      sonyRackRig = attachSonyRackParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (SUNFLOWER_VASE_IDS.has(item.furnitureId) && this.sunflowerVaseCarcassMesh) {
      const cloned = this.sunflowerVaseCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      sunflowerVaseRig = attachSunflowerVaseParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (TABLE_FAN_IDS.has(item.furnitureId) && this.tableFanCarcassMesh) {
      const cloned = this.tableFanCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      tableFanRig = attachTableFanParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (IRON_GATE_IDS.has(item.furnitureId) && this.ironGateCarcassMesh) {
      const cloned = this.ironGateCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      ironGateRig = attachIronGateParts(cloned, this.scene, item.uid);
      if (this.worldColliderQuery) {
        const snap = this.findIronGateWallSnap(item.x, item.y, item.z, item.yaw);
        if (snap) {
          ironGateRig.fitWalls(snap.leftExt, snap.rightExt, snap.topExt);
        }
      }
      mesh = cloned;
    } else if (item.furnitureId === BRISANET_WIFI_BLACK_ID && this.brisanetBlackCarcassMesh) {
      const cloned = this.brisanetBlackCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      brisanetWifiRig = attachBrisanetBlackParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (BRISANET_WIFI_IDS.has(item.furnitureId) && this.brisanetWifiCarcassMesh) {
      const cloned = this.brisanetWifiCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      brisanetWifiRig = attachBrisanetWifiParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (CURTAIN_IDS.has(item.furnitureId) && this.curtainCarcassMesh) {
      const cloned = this.curtainCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = false;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      const snap = this.worldColliderQuery
        ? this.findCurtainOpeningSnap(item.x, item.y, item.z, item.yaw, false)
        : null;
      curtainRig = attachCurtainParts(
        cloned,
        this.scene,
        item.uid,
        snap?.width ?? CURTAIN_W,
        snap?.height ?? CURTAIN_H,
        false
      );
      mesh = cloned;
    } else if (WALL_SHELF_CLUTTER_IDS.has(item.furnitureId) && this.wallShelfCarcassMesh) {
      const cloned = this.wallShelfCarcassMesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      wallShelfRig = attachWallShelfParts(cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (BATHROOM_REAL_IDS.has(item.furnitureId) && this.bathroomCarcassMeshes.has(item.furnitureId)) {
      const carcass = this.bathroomCarcassMeshes.get(item.furnitureId)!;
      const cloned = carcass.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      bathroomRig = attachBathroomParts(item.furnitureId, cloned, this.scene, item.uid);
      mesh = cloned;
    } else if (tpl.def.isProcedural) {
      const cloned = tpl.mesh.clone(`furn_${item.uid}`, null, true, false);
      cloned.position.set(item.x, item.y, item.z);
      cloned.rotation.set(0, item.yaw, 0);
      cloned.isPickable = true;
      cloned.receiveShadows = true;
      cloned.setEnabled(true);
      cloned.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      const children = attachMediaChildren(
        cloned,
        this.scene,
        item.uid,
        item.furnitureId,
        tpl.def.screenLocal,
        tpl.def.ledLocal,
        this.mediaMats ?? undefined
      );
      mesh = cloned;
      screenMesh = children.screenMesh;
      ledMesh = children.ledMesh;
    } else {
      const inst = tpl.mesh.createInstance(`furn_${item.uid}`);
      inst.position.set(item.x, item.y, item.z);
      inst.rotation.set(0, item.yaw, 0);
      inst.isPickable = true;
      inst.receiveShadows = true;
      inst.setEnabled(true);
      inst.metadata = { furnitureUid: item.uid, furnitureId: item.furnitureId };
      mesh = inst;
    }

    const worldBox = computeRotatedAABB(
      tpl.localMin,
      tpl.localMax,
      item.x,
      item.y,
      item.z,
      item.yaw
    );

    const record: ActiveFurnitureInstance = {
      data: { ...item },
      mesh,
      worldBox,
      screenMesh,
      ledMesh,
      kitchenRig,
      stoveRig,
      pcRig,
      staticRig,
      cornerRig,
      laundryRig,
      parrotRig,
      fruteiraRig,
      kitchenSinkRig,
      marbleDiningRig,
      tvRackRig,
      santaRackRig,
      beigeSofaRig,
      rockingChairRig,
      doubleBoxBedRig,
      darkWardrobeRig,
      pedestalFanRig,
      sonyRackRig,
      sunflowerVaseRig,
      tableFanRig,
      ironGateRig,
      brisanetWifiRig,
      curtainRig,
      wallShelfRig,
      bathroomRig,
    };
    this.instances.set(item.uid, record);
    if (tpl.def.hasScreen || tpl.def.hasLed) {
      this.applyMediaVisuals(record);
    }
    return record;
  }

  public toggleKitchenPart(
    uid: string,
    partKey?: string
  ): { open: boolean; label: string; soundType: 'fridge' | 'cabinet' | 'drawer' } | null {
    const inst = this.instances.get(uid);
    if (!inst?.kitchenRig) return null;
    if (!partKey) {
      // Clicking the cabinet body opens/closes the main fridge door for convenience
      const fallback = inst.kitchenRig.parts.get('fridge_door');
      if (!fallback) return null;
      fallback.open = !fallback.open;
      return { open: fallback.open, label: fallback.label, soundType: fallback.soundType };
    }
    const rig = inst.kitchenRig.parts.get(partKey);
    if (!rig) return null;
    rig.open = !rig.open;
    return { open: rig.open, label: rig.label, soundType: rig.soundType };
  }

  public toggleStovePart(
    uid: string,
    partKey?: string
  ): { msg: string; kind: 'spark' | 'valve' | 'door' | 'dry' } | null {
    const inst = this.instances.get(uid);
    const st = inst?.stoveRig;
    if (!st) return null;

    const extinguishAll = () => {
      for (const b of st.burners.values()) {
        b.on = false;
        b.flameNode.setEnabled(false);
        b.knobPivot.rotation.y = 0;
      }
      st.ovenOn = false;
      st.ovenFlameNode.setEnabled(false);
      st.ovenKnobPivot.rotation.y = 0;
    };

    if (partKey === 'gas_valve') {
      st.gasOpen = !st.gasOpen;
      st.valvePivot.rotation.y = st.gasOpen ? 0 : Math.PI * 0.5;
      if (!st.gasOpen) {
        extinguishAll();
        return { msg: 'Registro do botijão FECHADO (fogo apagado)', kind: 'valve' };
      }
      return { msg: 'Registro do botijão ABERTO (gás liberado!)', kind: 'valve' };
    }

    if (partKey === 'lid') {
      st.lidOpen = !st.lidOpen;
      if (!st.lidOpen) {
        for (const b of st.burners.values()) {
          b.on = false;
          b.flameNode.setEnabled(false);
          b.knobPivot.rotation.y = 0;
        }
        return { msg: 'Tampa de vidro fechada (bocas apagadas)', kind: 'door' };
      }
      return { msg: 'Tampa de vidro aberta', kind: 'door' };
    }

    if (partKey === 'oven_door') {
      st.ovenDoorOpen = !st.ovenDoorOpen;
      return { msg: `Porta do forno ${st.ovenDoorOpen ? 'aberta' : 'fechada'}`, kind: 'door' };
    }

    if (partKey === 'oven_knob') {
      if (!st.ovenOn && !st.gasOpen) {
        return { msg: 'Abra o registro do botijão de gás primeiro!', kind: 'dry' };
      }
      st.ovenOn = !st.ovenOn;
      st.ovenFlameNode.setEnabled(st.ovenOn);
      st.ovenKnobPivot.rotation.y = st.ovenOn ? Math.PI * 0.45 : 0;
      return { msg: st.ovenOn ? 'Forno aceso!' : 'Forno desligado', kind: 'spark' };
    }

    if (partKey === 'igniter' || !partKey) {
      if (!st.gasOpen) {
        return { msg: 'Abra o registro do botijão de gás primeiro!', kind: 'dry' };
      }
      if (!st.lidOpen) {
        return { msg: 'Abra a tampa de vidro antes de acender!', kind: 'dry' };
      }
      const allOn = Array.from(st.burners.values()).every((b) => b.on);
      const next = !allOn;
      for (const b of st.burners.values()) {
        b.on = next;
        b.flameNode.setEnabled(next);
        b.knobPivot.rotation.y = next ? Math.PI * 0.45 : 0;
      }
      return {
        msg: next ? 'Todas as 4 bocas acesas!' : 'Todas as bocas apagadas',
        kind: 'spark',
      };
    }

    const br = st.burners.get(partKey);
    if (br) {
      if (!br.on && !st.gasOpen) {
        return { msg: 'Abra o registro do botijão de gás primeiro!', kind: 'dry' };
      }
      if (!br.on && !st.lidOpen) {
        return { msg: 'Abra a tampa de vidro antes de acender!', kind: 'dry' };
      }
      br.on = !br.on;
      br.flameNode.setEnabled(br.on);
      br.knobPivot.rotation.y = br.on ? Math.PI * 0.45 : 0;
      return { msg: `${br.label}: ${br.on ? 'acesa' : 'apagada'}`, kind: 'spark' };
    }
    return null;
  }

  public interactCornerPart(
    uid: string,
    partKey?: string
  ): ReturnType<MicrowaveCornerHandle['interact']> {
    const inst = this.instances.get(uid);
    if (!inst?.cornerRig) return null;
    return inst.cornerRig.interact(partKey);
  }

  public interactLaundryPart(
    uid: string,
    partKey?: string
  ): ReturnType<LaundryCornerHandle['interact']> {
    const inst = this.instances.get(uid);
    if (!inst?.laundryRig) return null;
    return inst.laundryRig.interact(partKey);
  }

  public interactParrotCagePart(
    uid: string,
    partKey?: string
  ): ReturnType<ParrotCageHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.parrotRig) return null;
    return inst.parrotRig.interact(partKey);
  }

  public interactFruteiraPart(
    uid: string,
    partKey?: string
  ): ReturnType<GraniteFruteiraHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.fruteiraRig) return null;
    return inst.fruteiraRig.interact(partKey);
  }

  public interactKitchenSinkPart(
    uid: string,
    partKey?: string
  ): ReturnType<KitchenSinkHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.kitchenSinkRig) return null;
    return inst.kitchenSinkRig.interact(partKey);
  }

  public interactMarbleDiningPart(
    uid: string,
    partKey?: string
  ): ReturnType<MarbleDiningHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.marbleDiningRig) return null;
    return inst.marbleDiningRig.interact(partKey);
  }

  public interactTvRackPart(
    uid: string,
    partKey?: string
  ): ReturnType<TvRackHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.tvRackRig) return null;
    return inst.tvRackRig.interact(partKey);
  }

  public interactSantaFloorRackPart(
    uid: string,
    partKey?: string
  ): ReturnType<SantaRackHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.santaRackRig) return null;
    return inst.santaRackRig.interact(partKey);
  }

  public interactBeigeSofaPart(
    uid: string,
    partKey?: string
  ): ReturnType<BeigeSofaHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.beigeSofaRig) return null;
    return inst.beigeSofaRig.interact(partKey);
  }

  public kickRockingChair(uid: string): void {
    this.instances.get(uid)?.rockingChairRig?.rock();
  }

  public interactDoubleBoxBedPart(
    uid: string,
    partKey?: string
  ): ReturnType<DoubleBoxBedHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.doubleBoxBedRig) return null;
    return inst.doubleBoxBedRig.interact(partKey);
  }

  public interactDarkWardrobePart(
    uid: string,
    partKey?: string
  ): ReturnType<DarkWardrobeHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.darkWardrobeRig) return null;
    return inst.darkWardrobeRig.interact(partKey);
  }

  public interactPedestalFanPart(
    uid: string,
    partKey?: string
  ): ReturnType<PedestalFanHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.pedestalFanRig) return null;
    return inst.pedestalFanRig.interact(partKey);
  }

  public interactSonyRackPart(
    uid: string,
    partKey?: string
  ): ReturnType<SonyRackHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.sonyRackRig) return null;
    return inst.sonyRackRig.interact(partKey);
  }

  public interactSunflowerVasePart(
    uid: string,
    partKey?: string
  ): ReturnType<SunflowerVaseHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.sunflowerVaseRig) return null;
    return inst.sunflowerVaseRig.interact(partKey);
  }

  public interactTableFanPart(
    uid: string,
    partKey?: string
  ): ReturnType<TableFanHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.tableFanRig) return null;
    return inst.tableFanRig.interact(partKey);
  }

  public interactIronGatePart(
    uid: string,
    partKey?: string
  ): ReturnType<IronGateHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.ironGateRig) return null;
    return inst.ironGateRig.interact(partKey);
  }

  public interactBrisanetWifiPart(
    uid: string,
    partKey?: string
  ): ReturnType<BrisanetWifiHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.brisanetWifiRig) return null;
    return inst.brisanetWifiRig.interact(partKey);
  }

  public interactCurtainPart(
    uid: string,
    partKey?: string
  ): ReturnType<CurtainHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.curtainRig) return null;
    return inst.curtainRig.interact(partKey);
  }

  public interactWallShelfPart(
    uid: string,
    partKey?: string
  ): ReturnType<WallShelfClutterHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.wallShelfRig) return null;
    return inst.wallShelfRig.interact(partKey);
  }

  public interactBathroomPart(
    uid: string,
    partKey?: string
  ): ReturnType<BathroomItemHandle['interact']> | null {
    const inst = this.instances.get(uid);
    if (!inst?.bathroomRig) return null;
    return inst.bathroomRig.interact(partKey);
  }

  public updateAnimations(
    dt: number,
    playerX?: number,
    playerY?: number,
    playerZ?: number
  ): void {
    const speed = Math.min(1, dt * 8.5);
    for (const inst of this.instances.values()) {
      const kit = inst.kitchenRig;
      if (kit) {
        let fridgeAnyOpen = false;
        for (const rig of kit.parts.values()) {
          const target = rig.open ? 1 : 0;
          if (Math.abs(rig.progress - target) > 0.001) {
            rig.progress += (target - rig.progress) * speed;
            if (Math.abs(rig.progress - target) <= 0.002) rig.progress = target;
            const eased = 1 - Math.pow(1 - rig.progress, 3);
            const val = rig.closedValue + (rig.openValue - rig.closedValue) * eased;
            if (rig.kind === 'hingeY') {
              rig.pivot.rotation.y = val;
            } else if (rig.kind === 'hingeX') {
              rig.pivot.rotation.x = val;
            } else {
              rig.pivot.position.z = val;
            }
          }
          if ((rig.key === 'fridge_door' || rig.key === 'freezer_door') && rig.progress > 0.06) {
            fridgeAnyOpen = true;
          }
        }
        if (fridgeAnyOpen) {
          if (!kit.fridgeLight.isEnabled()) kit.fridgeLight.setEnabled(true);
          const fOpen = Math.max(
            kit.parts.get('fridge_door')?.progress ?? 0,
            kit.parts.get('freezer_door')?.progress ?? 0
          );
          kit.fridgeLight.intensity = fOpen * 1.45;
        } else if (kit.fridgeLight.isEnabled()) {
          kit.fridgeLight.intensity = 0;
          kit.fridgeLight.setEnabled(false);
        }
      }

      const st = inst.stoveRig;
      if (st) {
        st.time += dt;
        // Animate hinged glass lid (1 = upright open = 0 rad, 0 = flat closed = +PI*0.49 rad)
        const lidTarget = st.lidOpen ? 1 : 0;
        if (Math.abs(st.lidProgress - lidTarget) > 0.001) {
          st.lidProgress += (lidTarget - st.lidProgress) * speed;
          if (Math.abs(st.lidProgress - lidTarget) <= 0.002) st.lidProgress = lidTarget;
          st.lidPivot.rotation.x = (1 - st.lidProgress) * Math.PI * 0.49;
        }
        // Animate panoramic oven door (0 = closed = 0 rad, 1 = open = +PI*0.42 rad)
        const ovenTarget = st.ovenDoorOpen ? 1 : 0;
        if (Math.abs(st.ovenDoorProgress - ovenTarget) > 0.001) {
          st.ovenDoorProgress += (ovenTarget - st.ovenDoorProgress) * speed;
          if (Math.abs(st.ovenDoorProgress - ovenTarget) <= 0.002) st.ovenDoorProgress = ovenTarget;
          st.ovenDoorPivot.rotation.x = st.ovenDoorProgress * Math.PI * 0.42;
        }
        // Flicker active burner flames
        let litCount = 0;
        for (const br of st.burners.values()) {
          if (!br.on) continue;
          litCount++;
          const flick = 0.9 + Math.sin(st.time * 18 + br.phase) * 0.14 + Math.cos(st.time * 29 + br.phase) * 0.07;
          br.flameNode.scaling.set(0.95 + flick * 0.08, flick, 0.95 + flick * 0.08);
          br.flameNode.rotation.y = st.time * 3.5 + br.phase;
        }
        if (st.ovenOn) {
          const oflick = 0.92 + Math.sin(st.time * 14) * 0.1;
          st.ovenFlameNode.scaling.set(1, oflick, 1);
        }
        const activeHeat = litCount > 0 || st.ovenOn;
        if (activeHeat) {
          if (!st.light.isEnabled()) st.light.setEnabled(true);
          const targetY = litCount > 0 ? 1.05 : 0.46;
          st.light.position.y = targetY;
          st.light.diffuse = litCount > 0 && !st.ovenOn
            ? new Color3(0.42, 0.72, 1.0)
            : new Color3(1.0, 0.62, 0.25);
          st.light.intensity = Math.min(1.6, 0.5 + litCount * 0.25 + (st.ovenOn ? 0.85 : 0))
            * (0.94 + Math.sin(st.time * 16) * 0.06);
        } else if (st.light.isEnabled()) {
          st.light.intensity = 0;
          st.light.setEnabled(false);
        }
      }

      const pc = inst.pcRig;
      if (pc && pc.poweredOn) {
        pc.rgbPhase += dt * 0.35;
        const hueToColor = (h: number): Color3 => {
          const x = ((h % 1) + 1) % 1;
          const r = Math.max(0, Math.min(1, Math.abs(x * 6 - 3) - 1));
          const g = Math.max(0, Math.min(1, 2 - Math.abs(x * 6 - 2)));
          const b = Math.max(0, Math.min(1, 2 - Math.abs(x * 6 - 4)));
          return new Color3(r, g, b);
        };
        pc.rgbLeftMat.emissiveColor = hueToColor(pc.rgbPhase);
        pc.rgbRightMat.emissiveColor = hueToColor(pc.rgbPhase + 0.48);
      }

      inst.cornerRig?.update(dt);
      inst.laundryRig?.update(dt);
      inst.parrotRig?.update(dt);
      inst.fruteiraRig?.update(dt);
      inst.kitchenSinkRig?.update(dt);
      inst.marbleDiningRig?.update(dt);
      inst.tvRackRig?.update(dt);
      inst.santaRackRig?.update(dt);
      inst.beigeSofaRig?.update(dt);
      inst.rockingChairRig?.update(dt);
      inst.doubleBoxBedRig?.update(dt);
      inst.darkWardrobeRig?.update(dt);
      inst.pedestalFanRig?.update(dt);
      inst.sonyRackRig?.update(dt);
      inst.sunflowerVaseRig?.update(dt);
      inst.tableFanRig?.update(dt);
      inst.ironGateRig?.update(dt);
      inst.brisanetWifiRig?.update(dt);
      inst.curtainRig?.update(dt, playerX, playerY, playerZ);
      inst.wallShelfRig?.update(dt);
      inst.bathroomRig?.update(dt);
    }

    // Physical bass vibration: make nearby light/medium furniture jump in sync with Sony subwoofer!
    const audio = sonyAudioEngine.getState();
    const drive = audio.power && audio.playing && audio.rumbleDrive > 0.015 ? audio.rumbleDrive : 0;
    const rackInst = audio.activeRackUid ? this.instances.get(audio.activeRackUid) : null;
    this.bassShakeTime += Math.min(0.05, Math.max(0, dt)) * 30;
    for (const inst of this.instances.values()) {
      if (inst.mesh instanceof InstancedMesh) continue;
      const fid = inst.data.furnitureId;
      // Skip the rack itself and large wall-mounted TV panels / heavy wardrobes / beds
      if (
        fid === SONY_RACK_ID ||
        fid === 'tv_home_theater' ||
        fid === 'tv_panel_ripado' ||
        fid === 'tv_panel_marmore' ||
        fid === 'guarda_roupa_tabaco_3b' ||
        DOUBLE_BOX_BED_IDS.has(fid) ||
        fid === IRON_GATE_ID ||
        fid === CURTAIN_ID
      ) {
        continue;
      }
      if (drive > 0 && rackInst) {
        const d = Math.hypot(
          inst.data.x - rackInst.data.x,
          inst.data.y - rackInst.data.y,
          inst.data.z - rackInst.data.z
        );
        if (d < 5.2) {
          const def = FURNITURE_BY_ID[fid];
          const isLight = Boolean(def?.tabletop) || def?.category === 'Decoração & Lazer' || def?.rawSize[0] < 1.0;
          const weight = isLight ? 1.0 : 0.45;
          const atten = Math.max(0, 1 - d / 5.2);
          const hop = drive * atten * weight * 0.055 * (0.45 + 0.55 * Math.abs(Math.sin(this.bassShakeTime * 0.4 + d * 2.1)));
          inst.mesh.position.y = inst.data.y + hop;
          continue;
        }
      }
      // Cleanly settle back to exact base floor height
      if (Math.abs(inst.mesh.position.y - inst.data.y) > 0.0004) {
        inst.mesh.position.y += (inst.data.y - inst.mesh.position.y) * Math.min(1, dt * 14);
        if (Math.abs(inst.mesh.position.y - inst.data.y) <= 0.0004) {
          inst.mesh.position.y = inst.data.y;
        }
      }
    }
  }

  public getNearestSonyRackPos(
    wx: number,
    wy: number,
    wz: number
  ): { uid: string; x: number; y: number; z: number; dist: number } | null {
    let best: { uid: string; x: number; y: number; z: number; dist: number } | null = null;
    for (const inst of this.instances.values()) {
      if (inst.data.furnitureId !== SONY_RACK_ID) continue;
      const dist = Math.hypot(wx - inst.data.x, wy - (inst.data.y + 0.78), wz - inst.data.z);
      if (!best || dist < best.dist) {
        best = { uid: inst.data.uid, x: inst.data.x, y: inst.data.y + 0.78, z: inst.data.z, dist };
      }
    }
    return best;
  }

  public isPcPowered(uid: string): boolean {
    return Boolean(this.instances.get(uid)?.pcRig?.poweredOn);
  }

  public setPcPowered(uid: string, on: boolean): void {
    const pc = this.instances.get(uid)?.pcRig;
    if (!pc) return;
    pc.poweredOn = on;
    if (on) {
      pc.rgbPhase = 0.0; // Start vivid RED (left) & CYAN (right) like user photo!
      pc.rgbLeftMat.emissiveColor = new Color3(1.0, 0.12, 0.24);
      pc.rgbRightMat.emissiveColor = new Color3(0.0, 0.92, 1.0);
      pc.screenMat.diffuseTexture = pc.screenOnTex;
      pc.screenMat.emissiveColor = new Color3(0.55, 0.82, 0.95);
      pc.towerLedMat.emissiveColor = new Color3(0.15, 0.78, 1.0);
      pc.glowLight.setEnabled(true);
      pc.glowLight.intensity = 1.35;
    } else {
      pc.screenMat.diffuseTexture = pc.screenOffTex;
      pc.screenMat.emissiveColor = new Color3(0.04, 0.04, 0.04);
      pc.towerLedMat.emissiveColor = new Color3(0.02, 0.02, 0.02);
      pc.rgbLeftMat.emissiveColor = Color3.Black();
      pc.rgbRightMat.emissiveColor = Color3.Black();
      pc.glowLight.intensity = 0;
      pc.glowLight.setEnabled(false);
    }
  }

  public getPcScreenWorldQuad(uid: string): {
    tl: Vector3;
    tr: Vector3;
    br: Vector3;
    bl: Vector3;
    center: Vector3;
    normal: Vector3;
  } | null {
    const inst = this.instances.get(uid);
    if (!inst?.pcRig) return null;
    const hw = PC_SCREEN_LOCAL.w * 0.5;
    const hh = PC_SCREEN_LOCAL.h * 0.5;
    const zFront = PC_SCREEN_LOCAL.z + 0.005;
    const yaw = inst.data.yaw;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);

    const toWorld = (lx: number, ly: number, lz: number): Vector3 =>
      new Vector3(
        inst.data.x + lx * cos + lz * sin,
        inst.data.y + ly,
        inst.data.z - lx * sin + lz * cos
      );

    // Standing in front at +Z looking toward -Z: viewer LEFT is +X, viewer RIGHT is -X
    const tl = toWorld(PC_SCREEN_LOCAL.x + hw, PC_SCREEN_LOCAL.y + hh, zFront);
    const tr = toWorld(PC_SCREEN_LOCAL.x - hw, PC_SCREEN_LOCAL.y + hh, zFront);
    const br = toWorld(PC_SCREEN_LOCAL.x - hw, PC_SCREEN_LOCAL.y - hh, zFront);
    const bl = toWorld(PC_SCREEN_LOCAL.x + hw, PC_SCREEN_LOCAL.y - hh, zFront);
    const center = toWorld(PC_SCREEN_LOCAL.x, PC_SCREEN_LOCAL.y, zFront);
    const normal = new Vector3(sin, 0, cos);
    return { tl, tr, br, bl, center, normal };
  }

  public getPcFocusPose(uid: string, aspect: number, vFovRad: number, closeZoom = false): {
    eyePos: Vector3;
    targetPos: Vector3;
  } | null {
    const inst = this.instances.get(uid);
    if (!inst?.pcRig) return null;
    const yaw = inst.data.yaw;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const toWorld = (lx: number, ly: number, lz: number): Vector3 =>
      new Vector3(
        inst.data.x + lx * cos + lz * sin,
        inst.data.y + ly,
        inst.data.z - lx * sin + lz * cos
      );

    const tanHalfV = Math.tan(vFovRad * 0.5);
    const tanHalfH = tanHalfV * Math.max(0.45, aspect);
    // Fit width of monitor cleanly (and leave room for the glowing RGB speakers below when not zoomed!)
    const padW = closeZoom ? 1.06 : 1.24;
    const padH = closeZoom ? 1.08 : 1.48;
    const distW = (PC_SCREEN_LOCAL.w * 0.5 * padW) / tanHalfH;
    const distH = (PC_SCREEN_LOCAL.h * 0.5 * padH) / tanHalfV;
    const dist = Math.max(0.42, Math.min(2.1, Math.max(distW, distH)));
    const targetY = closeZoom ? PC_SCREEN_LOCAL.y : PC_SCREEN_LOCAL.y - 0.045;
    const eyeY = closeZoom ? PC_SCREEN_LOCAL.y : PC_SCREEN_LOCAL.y - 0.025;
    return {
      eyePos: toWorld(PC_SCREEN_LOCAL.x, eyeY, PC_SCREEN_LOCAL.z + dist),
      targetPos: toWorld(PC_SCREEN_LOCAL.x, targetY, PC_SCREEN_LOCAL.z),
    };
  }

  public getActiveOnScreenPc(preferredUid: string | null): { uid: string } | null {
    if (preferredUid) {
      const p = this.instances.get(preferredUid);
      if (p?.pcRig?.poweredOn) return { uid: preferredUid };
    }
    for (const [uid, inst] of this.instances) {
      if (inst.pcRig?.poweredOn) return { uid };
    }
    return null;
  }

  /** Snaps a white tubular chair cleanly under the closest of the 4 sides of a nearby granite dining table */
  public findGraniteTableSnap(
    wx: number,
    wy: number,
    wz: number
  ): { x: number; y: number; z: number; yaw: number } | null {
    let best: { x: number; y: number; z: number; yaw: number; dist: number } | null = null;
    for (const inst of this.instances.values()) {
      const isGranite = inst.data.furnitureId === GRANITE_TABLE_ID;
      const isMarble = inst.data.furnitureId === MARBLE_TABLE_ID;
      if (!isGranite && !isMarble) continue;
      if (Math.abs(wy - inst.data.y) > 0.35) continue;
      const dx = wx - inst.data.x;
      const dz = wz - inst.data.z;
      const d = Math.hypot(dx, dz);
      if (d > (isMarble ? 1.85 : 1.28) || d < 0.01) continue;

      const snapX = isMarble ? MARBLE_CHAIR_SNAP_X : CHAIR_SNAP_DISTANCE;
      const snapZ = isMarble ? MARBLE_CHAIR_SNAP_Z : CHAIR_SNAP_DISTANCE;
      const tYaw = inst.data.yaw;
      const cos = Math.cos(tYaw);
      const sin = Math.sin(tYaw);
      // 4 sides in table local coords: +Z, -Z, +X, -X (chair front faces inward toward table center!)
      const sides: Array<{ lx: number; lz: number; yaw: number }> = [
        { lx: 0, lz: snapZ, yaw: tYaw + Math.PI },
        { lx: 0, lz: -snapZ, yaw: tYaw },
        { lx: snapX, lz: 0, yaw: tYaw - Math.PI * 0.5 },
        { lx: -snapX, lz: 0, yaw: tYaw + Math.PI * 0.5 },
      ];
      for (const s of sides) {
        const sx = inst.data.x + s.lx * cos + s.lz * sin;
        const sz = inst.data.z - s.lx * sin + s.lz * cos;
        const sd = Math.hypot(wx - sx, wz - sz);
        if (sd <= 0.78 && (!best || sd < best.dist)) {
          best = { x: sx, y: inst.data.y, z: sz, yaw: s.yaw, dist: sd };
        }
      }
    }
    return best ? { x: best.x, y: best.y, z: best.z, yaw: best.yaw } : null;
  }

  /**
   * Snaps the Retro Sony Rack directly in front of a nearby Painel Ripado + Smart TV 75"
   * (or tv_panel_ripado) so the two form one perfectly aligned living-room conjunto!
   */
  public findSonyRackTvSnap(
    wx: number,
    wy: number,
    wz: number
  ): { x: number; y: number; z: number; yaw: number; tvUid: string } | null {
    let best: { x: number; y: number; z: number; yaw: number; tvUid: string; dist: number } | null = null;
    for (const inst of this.instances.values()) {
      const fid = inst.data.furnitureId;
      if (fid !== 'tv_home_theater' && fid !== 'tv_panel_ripado') continue;
      const dist = Math.hypot(wx - inst.data.x, wz - inst.data.z);
      if (dist > 2.15) continue;
      // Allow snapping against either floor-level or already-lifted TV panel
      if (Math.abs(wy - inst.data.y) > 0.55 && Math.abs(wy - (inst.data.y - TV_PAIR_LIFT_Y)) > 0.55) continue;
      const sin = Math.sin(inst.data.yaw);
      const cos = Math.cos(inst.data.yaw);
      const sx = inst.data.x + sin * TV_PAIR_FORWARD_OFFSET;
      const sz = inst.data.z + cos * TV_PAIR_FORWARD_OFFSET;
      const floorY = inst.data.y - wy > 0.2 ? inst.data.y - TV_PAIR_LIFT_Y : inst.data.y;
      if (!best || dist < best.dist) {
        best = { x: sx, y: floorY, z: sz, yaw: inst.data.yaw, tvUid: inst.data.uid, dist };
      }
    }
    return best ? { x: best.x, y: best.y, z: best.z, yaw: best.yaw, tvUid: best.tvUid } : null;
  }

  /**
   * Snaps a Painel Ripado + Smart TV 75" (or tv_panel_ripado) directly behind & above
   * a nearby Retro Sony Rack so the TV sits cleanly above the 3 Sony speakers!
   */
  public findTvPanelForSonyRackSnap(
    wx: number,
    wy: number,
    wz: number
  ): { x: number; y: number; z: number; yaw: number } | null {
    let best: { x: number; y: number; z: number; yaw: number; dist: number } | null = null;
    for (const inst of this.instances.values()) {
      if (inst.data.furnitureId !== SONY_RACK_ID) continue;
      if (Math.abs(wy - inst.data.y) > 0.45) continue;
      const dist = Math.hypot(wx - inst.data.x, wz - inst.data.z);
      if (dist > 2.15) continue;
      const sin = Math.sin(inst.data.yaw);
      const cos = Math.cos(inst.data.yaw);
      const sx = inst.data.x - sin * TV_PAIR_FORWARD_OFFSET;
      const sz = inst.data.z - cos * TV_PAIR_FORWARD_OFFSET;
      if (!best || dist < best.dist) {
        best = { x: sx, y: inst.data.y + TV_PAIR_LIFT_Y, z: sz, yaw: inst.data.yaw, dist };
      }
    }
    return best ? { x: best.x, y: best.y, z: best.z, yaw: best.yaw } : null;
  }

  /** Smoothly lifts an aligned TV panel above the Sony speakers when paired as a conjunto */
  public liftPairedTvPanel(tvUid: string, floorY: number): boolean {
    const inst = this.instances.get(tvUid);
    if (!inst) return false;
    const fid = inst.data.furnitureId;
    if (fid !== 'tv_home_theater' && fid !== 'tv_panel_ripado') return false;
    const targetY = Number((floorY + TV_PAIR_LIFT_Y).toFixed(3));
    if (inst.data.y >= targetY - 0.04) return false;
    const tpl = this.templates.get(fid);
    if (!tpl) return false;

    inst.data.y = targetY;
    inst.mesh.position.y = targetY;
    inst.worldBox = computeRotatedAABB(
      tpl.localMin,
      tpl.localMax,
      inst.data.x,
      targetY,
      inst.data.z,
      inst.data.yaw
    );
    if (tpl.def.hasScreen || tpl.def.hasLed) {
      this.applyMediaVisuals(inst);
    }
    const existingIdx = this.userPlaced.findIndex((p) => p.uid === tvUid);
    if (existingIdx !== -1) this.userPlaced[existingIdx] = { ...inst.data };
    else this.userPlaced.push({ ...inst.data });
    this.persist();
    return true;
  }

  /** Connects FurnitureManager to voxel wall colliders so iron gates snap & seal flush to blocks */
  public setWorldColliderQuery(fn: (wx: number, wy: number, wz: number) => AABB[]): void {
    this.worldColliderQuery = fn;
    this.refreshAllIronGates();
    this.refreshAllCurtains();
  }

  /**
   * Snaps the wrought-iron grille (grade_ferro_portao) cleanly into the exact wall plane
   * (orthogonal 0/90/180/270° yaw), centers inside openings when both side walls exist,
   * and measures exact side/top extensions so zero gap or clipping occurs!
   */
  public findIronGateWallSnap(
    wx: number,
    wy: number,
    wz: number,
    rawYaw: number
  ): { x: number; y: number; z: number; yaw: number; leftExt: number; rightExt: number; topExt: number; snapped: boolean } | null {
    const query = this.worldColliderQuery;
    const step = Math.PI * 0.5;
    const orthoYaw = Math.round(rawYaw / step) * step;
    const cos = Math.round(Math.cos(orthoYaw));
    const sin = Math.round(Math.sin(orthoYaw));
    // Local +X direction in world (matches Babylon rotation.y)
    const dirX = cos;
    const dirZ = -sin;
    // Gate depth normal direction in world
    const normX = sin;
    const normZ = cos;

    if (!query) {
      return { x: wx, y: wy, z: wz, yaw: orthoYaw, leftExt: 0, rightExt: 0, topExt: 0, snapped: false };
    }

    const sampleYLevels = [wy + 0.45, wy + 1.05, wy + 1.55];
    let gateX = wx;
    let gateZ = wz;
    let snapped = false;

    const projectAlong = (px: number, pz: number) => (px - gateX) * dirX + (pz - gateZ) * dirZ;
    const projectDepth = (px: number, pz: number) => (px - gateX) * normX + (pz - gateZ) * normZ;

    // 1. Collect solid wall colliders near the gate's plane and align depth flush to nearest wall centerline
    let bestDepthShift: number | null = null;
    let bestDepthScore = 0.58;
    const baseCellX = Math.floor(wx);
    const baseCellZ = Math.floor(wz);
    for (let u = -2; u <= 2; u++) {
      for (let d = -1; d <= 1; d++) {
        const cx = baseCellX + u * dirX + d * normX;
        const cz = baseCellZ + u * dirZ + d * normZ;
        for (const sy of sampleYLevels) {
          const cols = query(cx, Math.floor(sy), cz);
          for (const b of cols) {
            if (b.maxY < wy + 0.35 || b.minY > wy + 1.75) continue;
            const dMin = Math.min(projectDepth(b.minX, b.minZ), projectDepth(b.maxX, b.maxZ));
            const dMax = Math.max(projectDepth(b.minX, b.minZ), projectDepth(b.maxX, b.maxZ));
            const dSpan = dMax - dMin;
            if (dSpan < 0.08) continue;
            const dMid = (dMin + dMax) * 0.5;
            const dist = Math.abs(dMid);
            if (dist < 0.58 && dMin <= 0.52 && dMax >= -0.52) {
              // Prefer aligning with thin walls (WALL_EDGE / WALL_CENTER) over thick full blocks
              const weightedScore = dSpan <= 0.36 ? dist : dist + 0.14;
              if (bestDepthShift === null || weightedScore < bestDepthScore) {
                bestDepthScore = weightedScore;
                bestDepthShift = dMid;
              }
            }
          }
        }
      }
    }
    if (bestDepthShift !== null && Math.abs(bestDepthShift) <= 0.52) {
      gateX += normX * bestDepthShift;
      gateZ += normZ * bestDepthShift;
      snapped = true;
    }

    // 2. Scan left (-u) and right (+u) for exact inner faces of walls crossing the gate plane
    let leftFace: number | null = null;
    let rightFace: number | null = null;
    const scanHalfD = 0.22;
    const minCellX = Math.floor(gateX - 2.6);
    const maxCellX = Math.floor(gateX + 2.6);
    const minCellZ = Math.floor(gateZ - 2.6);
    const maxCellZ = Math.floor(gateZ + 2.6);

    for (let cx = minCellX; cx <= maxCellX; cx++) {
      for (let cz = minCellZ; cz <= maxCellZ; cz++) {
        for (const sy of sampleYLevels) {
          const cols = query(cx, Math.floor(sy), cz);
          for (const b of cols) {
            if (b.maxY < wy + 0.35 || b.minY > wy + 1.85) continue;
            const dMin = Math.min(projectDepth(b.minX, b.minZ), projectDepth(b.maxX, b.maxZ));
            const dMax = Math.max(projectDepth(b.minX, b.minZ), projectDepth(b.maxX, b.maxZ));
            if (dMax < -scanHalfD || dMin > scanHalfD) continue;
            const uMin = Math.min(projectAlong(b.minX, b.minZ), projectAlong(b.maxX, b.maxZ));
            const uMax = Math.max(projectAlong(b.minX, b.minZ), projectAlong(b.maxX, b.maxZ));
            if (uMax <= -0.35 && uMax >= -2.35) {
              if (leftFace === null || uMax > leftFace) leftFace = uMax;
            }
            if (uMin >= 0.35 && uMin <= 2.35) {
              if (rightFace === null || uMin < rightFace) rightFace = uMin;
            }
          }
        }
      }
    }

    let leftExt = 0;
    let rightExt = 0;
    if (leftFace !== null && rightFace !== null) {
      const openingW = rightFace - leftFace;
      if (openingW >= 1.50 && openingW <= 4.45) {
        const uMid = (leftFace + rightFace) * 0.5;
        gateX += dirX * uMid;
        gateZ += dirZ * uMid;
        const extEach = openingW * 0.5 - IG_W * 0.5;
        leftExt = Math.max(-0.48, Math.min(0.85, extEach));
        rightExt = Math.max(-0.48, Math.min(0.85, extEach));
        snapped = true;
      }
    } else if (leftFace !== null) {
      const dist = Math.abs(leftFace);
      if (dist >= 1.0 && dist <= 2.25) {
        leftExt = Math.max(-0.48, Math.min(0.85, dist - IG_W * 0.5));
        snapped = true;
      }
    } else if (rightFace !== null) {
      const dist = Math.abs(rightFace);
      if (dist >= 1.0 && dist <= 2.25) {
        rightExt = Math.max(-0.48, Math.min(0.85, dist - IG_W * 0.5));
        snapped = true;
      }
    }

    // 3. Scan directly above gate (IG_H .. IG_H + 0.92) for a lintel / ceiling to seal top gap
    let topExt = 0;
    let lowestLintelY: number | null = null;
    for (const uOff of [-0.7, 0, 0.7]) {
      const tx = Math.floor(gateX + dirX * uOff);
      const tz = Math.floor(gateZ + dirZ * uOff);
      for (let cy = Math.floor(wy + IG_H); cy <= Math.floor(wy + IG_H + 0.95); cy++) {
        const cols = query(tx, cy, tz);
        for (const b of cols) {
          if (b.minY >= wy + IG_H - 0.03 && b.minY <= wy + IG_H + 0.95) {
            if (lowestLintelY === null || b.minY < lowestLintelY) {
              lowestLintelY = b.minY;
            }
          }
        }
      }
    }
    if (lowestLintelY !== null) {
      topExt = Math.max(0, Math.min(0.95, lowestLintelY - (wy + IG_H)));
    }

    return { x: gateX, y: wy, z: gateZ, yaw: orthoYaw, leftExt, rightExt, topExt, snapped };
  }

  public refreshIronGate(uid: string): void {
    const inst = this.instances.get(uid);
    if (!inst?.ironGateRig || !this.worldColliderQuery) return;
    const snap = this.findIronGateWallSnap(inst.data.x, inst.data.y, inst.data.z, inst.data.yaw);
    if (snap) {
      inst.ironGateRig.fitWalls(snap.leftExt, snap.rightExt, snap.topExt);
    }
  }

  public refreshIronGatesNear(bx: number, by: number, bz: number): void {
    if (!this.worldColliderQuery) return;
    for (const inst of this.instances.values()) {
      if (!inst.ironGateRig) continue;
      if (
        Math.abs(inst.data.x - (bx + 0.5)) <= 3.4 &&
        Math.abs(inst.data.y - by) <= 3.4 &&
        Math.abs(inst.data.z - (bz + 0.5)) <= 3.4
      ) {
        const snap = this.findIronGateWallSnap(inst.data.x, inst.data.y, inst.data.z, inst.data.yaw);
        if (snap) {
          inst.ironGateRig.fitWalls(snap.leftExt, snap.rightExt, snap.topExt);
        }
      }
    }
  }

  public refreshAllIronGates(): void {
    if (!this.worldColliderQuery) return;
    for (const inst of this.instances.values()) {
      if (!inst.ironGateRig) continue;
      const snap = this.findIronGateWallSnap(inst.data.x, inst.data.y, inst.data.z, inst.data.yaw);
      if (snap) {
        inst.ironGateRig.fitWalls(snap.leftExt, snap.rightExt, snap.topExt);
      }
    }
  }

  /**
   * Intelligently detects doorways, passages, arches, and windows for the curtain.
   * Fits width (0.68m .. 4.40m) and height (1.15m .. 3.55m) cleanly to surrounding walls & lintels.
   */
  public findCurtainOpeningSnap(
    wx: number,
    wy: number,
    wz: number,
    rawYaw: number,
    tryAutoAxis = false
  ): {
    x: number;
    y: number;
    z: number;
    yaw: number;
    width: number;
    height: number;
    snapped: boolean;
    kind: 'porta' | 'passagem' | 'janela' | 'livre';
  } {
    const query = this.worldColliderQuery;
    const step = Math.PI * 0.5;
    const baseOrtho = Math.round(rawYaw / step) * step;

    const evaluateAxis = (candYaw: number) => {
      const cos = Math.round(Math.cos(candYaw));
      const sin = Math.round(Math.sin(candYaw));
      const dirX = cos;
      const dirZ = -sin;
      const normX = sin;
      const normZ = cos;

      if (!query) {
        return {
          x: wx,
          y: wy,
          z: wz,
          yaw: candYaw,
          width: CURTAIN_W,
          height: CURTAIN_H,
          snapped: false,
          kind: 'livre' as const,
          score: 0,
        };
      }

      let cxPos = wx;
      let czPos = wz;
      let depthSnapped = false;

      const projAlong = (px: number, pz: number) => (px - cxPos) * dirX + (pz - czPos) * dirZ;
      const projDepth = (px: number, pz: number) => (px - cxPos) * normX + (pz - czPos) * normZ;
      const sampleYLevels = [wy + 0.55, wy + 1.15, wy + 1.75];

      // 1. Align flush to nearest thin wall/frame centerline within 0.55m
      let bestDepthShift: number | null = null;
      let bestDepthScore = 0.58;
      const cellX0 = Math.floor(wx);
      const cellZ0 = Math.floor(wz);
      for (let u = -2; u <= 2; u++) {
        for (let d = -1; d <= 1; d++) {
          const tx = cellX0 + u * dirX + d * normX;
          const tz = cellZ0 + u * dirZ + d * normZ;
          for (const sy of sampleYLevels) {
            const cols = query(tx, Math.floor(sy), tz);
            for (const b of cols) {
              if (b.maxY < wy + 0.35 || b.minY > wy + 1.95) continue;
              const dMin = Math.min(projDepth(b.minX, b.minZ), projDepth(b.maxX, b.maxZ));
              const dMax = Math.max(projDepth(b.minX, b.minZ), projDepth(b.maxX, b.maxZ));
              const dSpan = dMax - dMin;
              if (dSpan < 0.06) continue;
              const dMid = (dMin + dMax) * 0.5;
              const dist = Math.abs(dMid);
              if (dist < 0.56 && dMin <= 0.5 && dMax >= -0.5) {
                const weighted = dSpan <= 0.36 ? dist : dist + 0.14;
                if (bestDepthShift === null || weighted < bestDepthScore) {
                  bestDepthScore = weighted;
                  bestDepthShift = dMid;
                }
              }
            }
          }
        }
      }
      if (bestDepthShift !== null && Math.abs(bestDepthShift) <= 0.52) {
        cxPos += normX * bestDepthShift;
        czPos += normZ * bestDepthShift;
        depthSnapped = true;
      }

      // 2. Scan left (-u) and right (+u) jamb faces spanning doorway/arch/window
      let leftFace: number | null = null;
      let rightFace: number | null = null;
      const scanHalfD = 0.28;
      const minCX = Math.floor(cxPos - 2.6);
      const maxCX = Math.floor(cxPos + 2.6);
      const minCZ = Math.floor(czPos - 2.6);
      const maxCZ = Math.floor(czPos + 2.6);

      for (let cx = minCX; cx <= maxCX; cx++) {
        for (let cz = minCZ; cz <= maxCZ; cz++) {
          for (const sy of sampleYLevels) {
            const cols = query(cx, Math.floor(sy), cz);
            for (const b of cols) {
              if (b.maxY < wy + 0.32 || b.minY > wy + 1.95) continue;
              const dMin = Math.min(projDepth(b.minX, b.minZ), projDepth(b.maxX, b.maxZ));
              const dMax = Math.max(projDepth(b.minX, b.minZ), projDepth(b.maxX, b.maxZ));
              if (dMax < -scanHalfD || dMin > scanHalfD) continue;
              const uMin = Math.min(projAlong(b.minX, b.minZ), projAlong(b.maxX, b.maxZ));
              const uMax = Math.max(projAlong(b.minX, b.minZ), projAlong(b.maxX, b.maxZ));
              if (uMax <= -0.18 && uMax >= -2.45) {
                if (leftFace === null || uMax > leftFace) leftFace = uMax;
              }
              if (uMin >= 0.18 && uMin <= 2.45) {
                if (rightFace === null || uMin < rightFace) rightFace = uMin;
              }
            }
          }
        }
      }

      let width = CURTAIN_W;
      let widthSnapped = false;
      if (leftFace !== null && rightFace !== null) {
        const openingW = rightFace - leftFace;
        if (openingW >= CURTAIN_MIN_W - 0.08 && openingW <= CURTAIN_MAX_W) {
          const uMid = (leftFace + rightFace) * 0.5;
          cxPos += dirX * uMid;
          czPos += dirZ * uMid;
          width = Math.max(CURTAIN_MIN_W, Math.min(CURTAIN_MAX_W, openingW));
          widthSnapped = true;
        }
      }

      // 3. Scan overhead lintel / ceiling directly across opening width
      let height = CURTAIN_H;
      let lowestLintelY: number | null = null;
      const checkOffsets = width < 1.3 ? [0] : [-width * 0.28, 0, width * 0.28];
      for (const uOff of checkOffsets) {
        const tx = Math.floor(cxPos + dirX * uOff);
        const tz = Math.floor(czPos + dirZ * uOff);
        for (let cy = Math.floor(wy + 1.15); cy <= Math.floor(wy + CURTAIN_MAX_H); cy++) {
          const cols = query(tx, cy, tz);
          for (const b of cols) {
            if (b.minY >= wy + 1.15 && b.minY <= wy + CURTAIN_MAX_H) {
              if (lowestLintelY === null || b.minY < lowestLintelY) {
                lowestLintelY = b.minY;
              }
            }
          }
        }
      }
      if (lowestLintelY !== null) {
        height = Math.max(CURTAIN_MIN_H, Math.min(CURTAIN_MAX_H, lowestLintelY - wy - 0.01));
      }

      // Slightly offset curtain forward off thin wall centerline only if no opening gap found
      if (!widthSnapped && depthSnapped) {
        cxPos += normX * 0.14;
        czPos += normZ * 0.14;
      }

      const kind: 'porta' | 'passagem' | 'janela' | 'livre' = !widthSnapped
        ? 'livre'
        : height < 1.65
        ? 'janela'
        : width <= 1.35
        ? 'porta'
        : 'passagem';

      // Prefer real bounded doorway/opening matches!
      const score = (widthSnapped ? 10 : 0) + (depthSnapped ? 3 : 0) + (lowestLintelY !== null ? 2 : 0) - Math.abs(width - 1.8) * 0.15;
      return {
        x: cxPos,
        y: wy,
        z: czPos,
        yaw: candYaw,
        width: Number(width.toFixed(2)),
        height: Number(height.toFixed(2)),
        snapped: widthSnapped || depthSnapped,
        kind,
        score,
      };
    };

    const primary = evaluateAxis(baseOrtho);
    if (!tryAutoAxis || primary.kind !== 'livre') {
      return {
        x: primary.x,
        y: primary.y,
        z: primary.z,
        yaw: primary.yaw,
        width: primary.width,
        height: primary.height,
        snapped: primary.snapped,
        kind: primary.kind,
      };
    }

    // Try perpendicular wall axis automatically when placing free-aim in a doorway!
    const perp = evaluateAxis(baseOrtho + step);
    const chosen = perp.score > primary.score + 2 ? perp : primary;
    return {
      x: chosen.x,
      y: chosen.y,
      z: chosen.z,
      yaw: chosen.yaw,
      width: chosen.width,
      height: chosen.height,
      snapped: chosen.snapped,
      kind: chosen.kind,
    };
  }

  public refreshCurtain(uid: string): { width: number; height: number; kind: string; snapped: boolean } | null {
    const inst = this.instances.get(uid);
    if (!inst?.curtainRig || !this.worldColliderQuery) return null;
    const snap = this.findCurtainOpeningSnap(inst.data.x, inst.data.y, inst.data.z, inst.data.yaw, false);
    inst.curtainRig.fitOpening(snap.width, snap.height);
    const hw = snap.width * 0.5;
    inst.worldBox = computeRotatedAABB(
      new Vector3(-hw, 0, -0.14),
      new Vector3(hw, snap.height, 0.14),
      inst.data.x,
      inst.data.y,
      inst.data.z,
      inst.data.yaw
    );
    return { width: snap.width, height: snap.height, kind: snap.kind, snapped: snap.snapped };
  }

  public refreshCurtainsNear(bx: number, by: number, bz: number): void {
    if (!this.worldColliderQuery) return;
    for (const inst of this.instances.values()) {
      if (!inst.curtainRig) continue;
      if (
        Math.abs(inst.data.x - (bx + 0.5)) <= 3.6 &&
        Math.abs(inst.data.y - by) <= 3.6 &&
        Math.abs(inst.data.z - (bz + 0.5)) <= 3.6
      ) {
        this.refreshCurtain(inst.data.uid);
      }
    }
  }

  public refreshAllCurtains(): void {
    if (!this.worldColliderQuery) return;
    for (const inst of this.instances.values()) {
      if (!inst.curtainRig) continue;
      this.refreshCurtain(inst.data.uid);
    }
  }

  public getMediaState(uid: string): MediaInstanceState | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    return { ...this.getOrInitMediaState(uid, inst.data.furnitureId) };
  }

  public toggleTvPower(uid: string): MediaInstanceState | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const st = this.getOrInitMediaState(uid, inst.data.furnitureId);
    st.tvOn = !st.tvOn;
    saveMediaStates(this.mediaStates);
    this.applyMediaVisuals(inst);
    return { ...st };
  }

  public ensureTvOn(uid: string): MediaInstanceState | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const st = this.getOrInitMediaState(uid, inst.data.furnitureId);
    if (!st.tvOn) {
      st.tvOn = true;
      saveMediaStates(this.mediaStates);
      this.applyMediaVisuals(inst);
    }
    return { ...st };
  }

  public setTvChannel(uid: string, channel: number): MediaInstanceState | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const st = this.getOrInitMediaState(uid, inst.data.furnitureId);
    st.channel = ((Math.floor(channel) % TV_CHANNELS.length) + TV_CHANNELS.length) % TV_CHANNELS.length;
    st.tvOn = true;
    saveMediaStates(this.mediaStates);
    this.applyMediaVisuals(inst);
    return { ...st };
  }

  public adjustTvVolume(uid: string, delta: number): MediaInstanceState | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const st = this.getOrInitMediaState(uid, inst.data.furnitureId);
    st.volume = Math.max(0, Math.min(100, st.volume + delta));
    saveMediaStates(this.mediaStates);
    return { ...st };
  }

  public setTvYouTube(uid: string, videoId: string, title: string): MediaInstanceState | null {
    const inst = this.instances.get(uid);
    if (!inst || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
    const st = this.getOrInitMediaState(uid, inst.data.furnitureId);
    st.youtubeId = videoId;
    st.youtubeTitle = title.slice(0, 140);
    st.tvOn = true;
    saveMediaStates(this.mediaStates);
    this.applyMediaVisuals(inst);
    return { ...st };
  }

  public clearTvYouTube(uid: string): MediaInstanceState | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const st = this.getOrInitMediaState(uid, inst.data.furnitureId);
    delete st.youtubeId;
    delete st.youtubeTitle;
    saveMediaStates(this.mediaStates);
    this.applyMediaVisuals(inst);
    return { ...st };
  }

  public cyclePanelLed(uid: string): { mode: TvLedMode; label: string } | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const def = FURNITURE_BY_ID[inst.data.furnitureId];
    if (!def?.hasLed) return null;
    const st = this.getOrInitMediaState(uid, inst.data.furnitureId);
    const idx = LED_MODES.findIndex((m) => m.id === st.ledMode);
    const next = LED_MODES[(idx + 1) % LED_MODES.length];
    st.ledMode = next.id;
    saveMediaStates(this.mediaStates);
    this.applyMediaVisuals(inst);
    return { mode: next.id, label: next.label };
  }

  public getTvScreenWorldQuad(uid: string): {
    tl: Vector3;
    tr: Vector3;
    br: Vector3;
    bl: Vector3;
    center: Vector3;
    normal: Vector3;
  } | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const def = FURNITURE_BY_ID[inst.data.furnitureId];
    if (!def?.hasScreen || !def.screenLocal) return null;

    const { w, h, y, z } = def.screenLocal;
    const hw = w * 0.5;
    const hh = h * 0.5;
    const zFront = z + 0.008;
    const yaw = inst.data.yaw;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);

    const toWorld = (lx: number, ly: number, lz: number): Vector3 =>
      new Vector3(
        inst.data.x + lx * cos + lz * sin,
        inst.data.y + ly,
        inst.data.z - lx * sin + lz * cos
      );

    // Facing +Z from the sofa: viewer LEFT is +X, viewer RIGHT is -X
    const tl = toWorld(hw, y + hh, zFront);
    const tr = toWorld(-hw, y + hh, zFront);
    const br = toWorld(-hw, y - hh, zFront);
    const bl = toWorld(hw, y - hh, zFront);
    const center = toWorld(0, y, zFront);
    const normal = new Vector3(sin, 0, cos);

    return { tl, tr, br, bl, center, normal };
  }

  public getActiveOnScreenTv(preferredUid: string | null): {
    uid: string;
    name: string;
    tvOn: boolean;
    channel: number;
    volume: number;
    hasLed: boolean;
    ledMode: TvLedMode;
    videoId?: string;
    title?: string;
  } | null {
    const check = (uid: string) => {
      const inst = this.instances.get(uid);
      if (!inst) return null;
      const def = FURNITURE_BY_ID[inst.data.furnitureId];
      if (!def?.hasScreen) return null;
      const st = this.mediaStates[uid];
      if (!st?.tvOn) return null;
      return {
        uid,
        name: def.name,
        tvOn: true,
        channel: st.channel,
        volume: st.volume,
        hasLed: Boolean(def.hasLed),
        ledMode: st.ledMode,
        videoId: st.youtubeId,
        title: st.youtubeTitle,
      };
    };

    if (preferredUid) {
      const pref = check(preferredUid);
      if (pref) return pref;
    }

    for (const uid of this.instances.keys()) {
      const found = check(uid);
      if (found) return found;
    }
    return null;
  }

  public getActiveYouTubeTv(preferredUid: string | null): {
    uid: string;
    name: string;
    videoId: string;
    title: string;
  } | null {
    const check = (uid: string) => {
      const inst = this.instances.get(uid);
      if (!inst) return null;
      const def = FURNITURE_BY_ID[inst.data.furnitureId];
      if (!def?.hasScreen) return null;
      const st = this.mediaStates[uid];
      if (!st?.tvOn || !st.youtubeId) return null;
      return {
        uid,
        name: def.name,
        videoId: st.youtubeId,
        title: st.youtubeTitle || 'Vídeo do YouTube',
      };
    };

    if (preferredUid) {
      const pref = check(preferredUid);
      if (pref) return pref;
    }

    for (const uid of this.instances.keys()) {
      const found = check(uid);
      if (found) return found;
    }
    return null;
  }

  public getSeatPose(
    uid: string,
    hitX?: number,
    _hitY?: number,
    hitZ?: number
  ): {
    uid: string;
    furnitureId: string;
    name: string;
    kind: 'sit' | 'toilet' | 'lie' | 'bath';
    label: string;
    seatKey: string;
    eyeX: number;
    eyeY: number;
    eyeZ: number;
    standX: number;
    standY: number;
    standZ: number;
    facingYaw: number;
  } | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const def = FURNITURE_BY_ID[inst.data.furnitureId];
    if (!def?.seat) return null;

    const yaw = inst.data.yaw;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const frontX = sin;
    const frontZ = cos;

    let localX = 0;
    let localZ = def.seat.forwardOffset;
    let yawOffset = 0;
    let seatKey = `${uid}:0`;

    // Convert world hit into furniture local frame (+Z front, +X right-hand side)
    const hasHit = typeof hitX === 'number' && typeof hitZ === 'number';
    if (hasHit) {
      const dx = hitX - inst.data.x;
      const dz = hitZ - inst.data.z;
      const hitLX = dx * cos - dz * sin;
      const hitLZ = dx * sin + dz * cos;

      if (def.seat.spots && def.seat.spots.length > 0) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < def.seat.spots.length; i++) {
          const sp = def.seat.spots[i];
          const d = Math.hypot(hitLX - sp.x, hitLZ - sp.z);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        const chosen = def.seat.spots[bestIdx];
        localX = chosen.x;
        localZ = chosen.z;
        yawOffset = chosen.yawOffset ?? 0;
        seatKey = `${uid}:${bestIdx}`;
      } else if (def.seat.freeSeat) {
        const tpl = this.templates.get(def.id);
        const minX = (tpl?.localMin.x ?? -1.2) + 0.36;
        const maxX = (tpl?.localMax.x ?? 1.2) - 0.36;
        const minZ = (tpl?.localMin.z ?? -0.9) + 0.36;
        const maxZ = (tpl?.localMax.z ?? 0.9) - 0.36;
        localX = Math.max(minX, Math.min(maxX, hitLX));
        localZ = Math.max(minZ, Math.min(maxZ, hitLZ));
        seatKey = `${uid}:${Math.round(localX * 2)}:${Math.round(localZ * 2)}`;
      }
    }

    const eyeX = inst.data.x + localX * cos + localZ * sin;
    const eyeY = inst.data.y + def.seat.eyeOffsetY;
    const eyeZ = inst.data.z - localX * sin + localZ * cos;

    const box = inst.worldBox;
    const frontExtent =
      Math.abs(frontX) * ((box.maxX - box.minX) * 0.5) +
      Math.abs(frontZ) * ((box.maxZ - box.minZ) * 0.5);
    const standDist = frontExtent + 0.38;

    return {
      uid: inst.data.uid,
      furnitureId: def.id,
      name: def.name,
      kind: def.seat.kind,
      label: def.seat.label,
      seatKey,
      eyeX,
      eyeY,
      eyeZ,
      standX: inst.data.x + localX * cos + frontX * standDist,
      standY: inst.data.y + 0.02,
      standZ: inst.data.z - localX * sin + frontZ * standDist,
      facingYaw: yaw + yawOffset,
    };
  }

  public getTemplate(furnitureId: string): FurnitureTemplate | undefined {
    return this.templates.get(furnitureId);
  }

  public getAllSizes(): Record<string, [number, number, number]> {
    const out: Record<string, [number, number, number]> = {};
    for (const [id, tpl] of this.templates.entries()) {
      out[id] = tpl.size;
    }
    return out;
  }

  public getPlacementBox(
    furnitureId: string,
    x: number,
    y: number,
    z: number,
    yaw: number
  ): AABB | null {
    const tpl = this.templates.get(furnitureId);
    if (!tpl) return null;
    return computeRotatedAABB(tpl.localMin, tpl.localMax, x, y, z, yaw);
  }

  public getSupportOffsetAlongNormal(
    furnitureId: string,
    nx: number,
    nz: number,
    yaw: number
  ): number {
    const tpl = this.templates.get(furnitureId);
    if (!tpl) return 0.35;
    const box = computeRotatedAABB(tpl.localMin, tpl.localMax, 0, 0, 0, yaw);
    if (Math.abs(nx) > 0.5) {
      return nx > 0 ? Math.abs(box.minX) + 0.02 : Math.abs(box.maxX) + 0.02;
    }
    if (Math.abs(nz) > 0.5) {
      return nz > 0 ? Math.abs(box.minZ) + 0.02 : Math.abs(box.maxZ) + 0.02;
    }
    return 0;
  }

  public updateGhost(
    furnitureId: string | null,
    x: number,
    y: number,
    z: number,
    yaw: number,
    visible: boolean,
    valid: boolean,
    scaleX = 1,
    scaleY = 1
  ): void {
    if (!furnitureId || !visible || !this.loaded) {
      if (this.ghostMesh) {
        this.ghostMesh.setEnabled(false);
      }
      return;
    }

    if (this.ghostFurnitureId !== furnitureId || !this.ghostMesh) {
      if (this.ghostMesh) {
        this.ghostMesh.dispose();
        this.ghostMesh = null;
      }
      const tpl = this.templates.get(furnitureId);
      if (!tpl) return;
      const clone = tpl.mesh.clone(`furn_ghost_${furnitureId}`, null, true, false);
      clone.material = this.ghostMaterial;
      clone.isPickable = false;
      clone.renderingGroupId = 0;
      this.ghostMesh = clone;
      this.ghostFurnitureId = furnitureId;
    }

    this.ghostMesh.setEnabled(true);
    this.ghostMesh.position.set(x, y, z);
    this.ghostMesh.rotation.set(0, yaw, 0);
    this.ghostMesh.scaling.set(scaleX, scaleY, 1);

    if (valid) {
      this.ghostMaterial.diffuseColor.set(0.35, 0.95, 0.65);
      this.ghostMaterial.emissiveColor.set(0.18, 0.65, 0.4);
    } else {
      this.ghostMaterial.diffuseColor.set(0.95, 0.35, 0.35);
      this.ghostMaterial.emissiveColor.set(0.75, 0.18, 0.18);
    }
  }

  public hideGhost(): void {
    if (this.ghostMesh) {
      this.ghostMesh.setEnabled(false);
    }
  }

  public placeFurniture(
    furnitureId: string,
    x: number,
    y: number,
    z: number,
    yaw: number
  ): PlacedFurniture | null {
    if (!(furnitureId in FURNITURE_BY_ID)) return null;
    if (furnitureId === MARBLE_SET_4C_ID) {
      // Spawn the black marble table + 4 separate, independent, snappable floral chairs tucked in!
      const table = this.placeFurniture(MARBLE_TABLE_ID, x, y, z, yaw);
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const sides: Array<{ lx: number; lz: number; cyaw: number }> = [
        { lx: 0, lz: MARBLE_CHAIR_SNAP_Z, cyaw: yaw + Math.PI },
        { lx: 0, lz: -MARBLE_CHAIR_SNAP_Z, cyaw: yaw },
        { lx: MARBLE_CHAIR_SNAP_X, lz: 0, cyaw: yaw - Math.PI * 0.5 },
        { lx: -MARBLE_CHAIR_SNAP_X, lz: 0, cyaw: yaw + Math.PI * 0.5 },
      ];
      for (const s of sides) {
        this.placeFurniture(
          FLORAL_CHAIR_ID,
          x + s.lx * cos + s.lz * sin,
          y,
          z - s.lx * sin + s.lz * cos,
          s.cyaw
        );
      }
      return table;
    }
    const uid = `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const item: PlacedFurniture = {
      uid,
      furnitureId,
      x: Number(x.toFixed(3)),
      y: Number(y.toFixed(3)),
      z: Number(z.toFixed(3)),
      yaw,
      isTownDefault: false,
    };
    this.userPlaced.push(item);
    this.persist();
    this.spawnInstance(item);
    return item;
  }

  public removeFurniture(uid: string): FurnitureDefinition | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const def = FURNITURE_BY_ID[inst.data.furnitureId] ?? null;
    const wasDefault = Boolean(inst.data.isTownDefault);

    const gl = this.tvGlowLights.get(uid);
    if (gl) {
      gl.dispose();
      this.tvGlowLights.delete(uid);
    }
    inst.screenMesh?.dispose();
    inst.ledMesh?.dispose();
    inst.kitchenRig?.dispose();
    inst.stoveRig?.dispose();
    inst.pcRig?.dispose();
    inst.staticRig?.dispose();
    inst.cornerRig?.dispose();
    inst.laundryRig?.dispose();
    inst.parrotRig?.dispose();
    inst.fruteiraRig?.dispose();
    inst.kitchenSinkRig?.dispose();
    inst.marbleDiningRig?.dispose();
    inst.tvRackRig?.dispose();
    inst.santaRackRig?.dispose();
    inst.beigeSofaRig?.dispose();
    inst.rockingChairRig?.dispose();
    inst.doubleBoxBedRig?.dispose();
    inst.darkWardrobeRig?.dispose();
    inst.pedestalFanRig?.dispose();
    inst.sonyRackRig?.dispose();
    inst.sunflowerVaseRig?.dispose();
    inst.tableFanRig?.dispose();
    inst.ironGateRig?.dispose();
    inst.brisanetWifiRig?.dispose();
    inst.curtainRig?.dispose();
    inst.wallShelfRig?.dispose();
    inst.bathroomRig?.dispose();
    inst.mesh.dispose();
    this.instances.delete(uid);
    if (this.mediaStates[uid]) {
      delete this.mediaStates[uid];
      saveMediaStates(this.mediaStates);
    }

    this.userPlaced = this.userPlaced.filter((p) => p.uid !== uid);
    if (wasDefault) {
      this.removedDefaults.add(uid);
    }
    this.persist();
    return def;
  }

  public rotateFurniture(uid: string, deltaYaw = Math.PI / 4): PlacedFurniture | null {
    const inst = this.instances.get(uid);
    if (!inst) return null;
    const tpl = this.templates.get(inst.data.furnitureId);
    if (!tpl) return null;

    const stepYaw = inst.curtainRig ? Math.sign(deltaYaw || 1) * (Math.PI / 2) : deltaYaw;
    const nextYaw = inst.data.yaw + stepYaw;
    inst.data.yaw = nextYaw;
    inst.mesh.rotation.y = nextYaw;
    inst.worldBox = computeRotatedAABB(
      tpl.localMin,
      tpl.localMax,
      inst.data.x,
      inst.data.y,
      inst.data.z,
      nextYaw
    );
    if (tpl.def.hasScreen || tpl.def.hasLed) {
      this.applyMediaVisuals(inst);
    }
    if (inst.ironGateRig && this.worldColliderQuery) {
      const snap = this.findIronGateWallSnap(inst.data.x, inst.data.y, inst.data.z, nextYaw);
      if (snap) {
        inst.data.x = snap.x;
        inst.data.z = snap.z;
        inst.data.yaw = snap.yaw;
        inst.mesh.position.set(snap.x, inst.data.y, snap.z);
        inst.mesh.rotation.y = snap.yaw;
        inst.ironGateRig.fitWalls(snap.leftExt, snap.rightExt, snap.topExt);
      }
    } else if (inst.curtainRig) {
      // Snap cleanly along the newly rotated axis & re-fit doorway width/height!
      if (this.worldColliderQuery) {
        const snap = this.findCurtainOpeningSnap(inst.data.x, inst.data.y, inst.data.z, nextYaw, false);
        inst.curtainRig.fitOpening(snap.width, snap.height);
        const hw = snap.width * 0.5;
        inst.worldBox = computeRotatedAABB(
          new Vector3(-hw, 0, -0.14),
          new Vector3(hw, snap.height, 0.14),
          inst.data.x,
          inst.data.y,
          inst.data.z,
          nextYaw
        );
      }
    }

    const existingIdx = this.userPlaced.findIndex((p) => p.uid === uid);
    if (existingIdx !== -1) {
      this.userPlaced[existingIdx] = { ...inst.data };
    } else {
      // Override default item position/rotation
      this.userPlaced.push({ ...inst.data });
    }
    this.persist();
    return { ...inst.data };
  }

  public raycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): FurnitureRaycastHit | null {
    if (!this.loaded || this.instances.size === 0) return null;

    const ray = new Ray(new Vector3(ox, oy, oz), new Vector3(dx, dy, dz), maxDist);
    const pick = this.scene.pickWithRay(ray, (m) => Boolean(m.metadata?.furnitureUid));
    if (!pick || !pick.hit || !pick.pickedMesh || !pick.pickedPoint) return null;

    const uid = pick.pickedMesh.metadata?.furnitureUid as string | undefined;
    const furnitureId = pick.pickedMesh.metadata?.furnitureId as string | undefined;
    if (!uid || !furnitureId) return null;

    const inst = this.instances.get(uid);
    if (!inst) return null;

    const n = pick.getNormal(true) ?? new Vector3(0, 1, 0);
    const partKey = pick.pickedMesh.metadata?.partKey as string | undefined;
    const partLabel = pick.pickedMesh.metadata?.partLabel as string | undefined;
    return {
      hit: true,
      uid,
      furnitureId,
      distance: pick.distance,
      hitX: pick.pickedPoint.x,
      hitY: pick.pickedPoint.y,
      hitZ: pick.pickedPoint.z,
      nx: n.x,
      ny: n.y,
      nz: n.z,
      worldBox: inst.worldBox,
      partKey,
      partLabel,
    };
  }

  public getCollidersInBox(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number
  ): AABB[] {
    if (!this.loaded) return [];
    const out: AABB[] = [];
    for (const inst of this.instances.values()) {
      // Curtain has walk-through cloth physics instead of a solid collider box
      if (CURTAIN_IDS.has(inst.data.furnitureId)) continue;
      const candidateBoxes = inst.ironGateRig
        ? (() => {
            const ex = inst.ironGateRig.getExtensions();
            return computeIronGateCollisionBoxes(
              inst.data.x,
              inst.data.y,
              inst.data.z,
              inst.data.yaw,
              inst.ironGateRig.isOpen(),
              inst.worldBox,
              ex.leftExt,
              ex.rightExt,
              ex.topExt
            );
          })()
        : [inst.worldBox];
      for (const b of candidateBoxes) {
        // Slight horizontal margin (0.04m) keeps interior aisles and doorways comfortable
        const pad = inst.ironGateRig ? 0.01 : 0.04;
        const bMinX = b.minX + pad < b.maxX - pad ? b.minX + pad : b.minX;
        const bMaxX = b.minX + pad < b.maxX - pad ? b.maxX - pad : b.maxX;
        const bMinZ = b.minZ + pad < b.maxZ - pad ? b.minZ + pad : b.minZ;
        const bMaxZ = b.minZ + pad < b.maxZ - pad ? b.maxZ - pad : b.maxZ;
        if (
          bMaxX > minX &&
          bMinX < maxX &&
          b.maxY > minY &&
          b.minY < maxY &&
          bMaxZ > minZ &&
          bMinZ < maxZ
        ) {
          out.push({
            minX: bMinX,
            minY: b.minY,
            minZ: bMinZ,
            maxX: bMaxX,
            maxY: b.maxY,
            maxZ: bMaxZ,
          });
        }
      }
    }
    return out;
  }

  public resetToDefaults(): void {
    clearFurnitureSave();
    clearMediaStates();
    this.mediaStates = {};
    this.removedDefaults.clear();
    this.userPlaced = [];
    if (this.loaded) {
      this.spawnAllSavedAndDefaults();
    }
  }

  public exportSaveData(): FurnitureSaveData {
    return {
      placed: this.userPlaced.map((p) => ({ ...p })),
      removedDefaults: Array.from(this.removedDefaults),
    };
  }

  public importSaveData(data: Partial<FurnitureSaveData>): void {
    const nextRemoved = Array.isArray(data.removedDefaults) ? data.removedDefaults.filter((s) => typeof s === 'string') : [];
    const nextPlaced = Array.isArray(data.placed) ? data.placed.map((p) => ({ ...p })) : [];
    const sig = JSON.stringify({ p: nextPlaced, r: nextRemoved });
    if (sig === this.lastImportedFurnitureJson && this.loaded) {
      return;
    }
    this.lastImportedFurnitureJson = sig;
    this.removedDefaults = new Set(nextRemoved);
    this.userPlaced = nextPlaced;
    this.persist();
    if (this.loaded) {
      this.spawnAllSavedAndDefaults();
    }
  }

  public getPlacedCount(): number {
    return this.instances.size;
  }

  public updateDistanceCulling(playerX: number, playerZ: number, maxDist: number | null): void {
    if (maxDist === null) {
      for (const inst of this.instances.values()) {
        if (!inst.mesh.isEnabled()) inst.mesh.setEnabled(true);
      }
      return;
    }
    const hideDistSq = (maxDist + 4) * (maxDist + 4);
    const showDistSq = maxDist * maxDist;
    for (const inst of this.instances.values()) {
      const dx = inst.data.x - playerX;
      const dz = inst.data.z - playerZ;
      const distSq = dx * dx + dz * dz;
      const currentlyEnabled = inst.mesh.isEnabled();
      if (currentlyEnabled && distSq > hideDistSq) {
        inst.mesh.setEnabled(false);
      } else if (!currentlyEnabled && distSq <= showDistSq) {
        inst.mesh.setEnabled(true);
      }
    }
  }

  private disposeInstanceRigs(inst: ActiveFurnitureInstance): void {
    inst.kitchenRig?.dispose();
    inst.stoveRig?.dispose();
    inst.pcRig?.dispose();
    inst.staticRig?.dispose();
    inst.cornerRig?.dispose();
    inst.laundryRig?.dispose();
    inst.parrotRig?.dispose();
    inst.fruteiraRig?.dispose();
    inst.kitchenSinkRig?.dispose();
    inst.marbleDiningRig?.dispose();
    inst.tvRackRig?.dispose();
    inst.santaRackRig?.dispose();
    inst.beigeSofaRig?.dispose();
    inst.rockingChairRig?.dispose();
    inst.doubleBoxBedRig?.dispose();
    inst.darkWardrobeRig?.dispose();
    inst.pedestalFanRig?.dispose();
    inst.sonyRackRig?.dispose();
    inst.sunflowerVaseRig?.dispose();
    inst.tableFanRig?.dispose();
    inst.ironGateRig?.dispose();
    inst.brisanetWifiRig?.dispose();
    inst.curtainRig?.dispose();
    inst.wallShelfRig?.dispose();
    inst.bathroomRig?.dispose();
  }

  /**
   * Renders crisp real 3D studio snapshots of every furniture piece from its
   * actual Babylon.js mesh & textures using an isolated RenderTargetTexture.
   * Runs one item per frame so gameplay stays silky smooth.
   */
  private async captureReal3DPreviewsAsync(
    previews: Record<string, string>
  ): Promise<void> {
    await new Promise<void>((r) => setTimeout(r, 150));
    if (this.disposed) return;

    const SIZE = 192;
    const OUT_SIZE = 160;
    const THUMB_LAYER = 0x20000000;

    const thumbCam = new ArcRotateCamera(
      'furn_thumb_cam',
      Math.PI * 0.5 - 0.55,
      1.24,
      4.0,
      Vector3.Zero(),
      this.scene
    );
    thumbCam.layerMask = THUMB_LAYER;
    thumbCam.minZ = 0.05;
    thumbCam.maxZ = 80;
    thumbCam.fov = 0.5;

    const rtt = new RenderTargetTexture(
      'furn_thumb_rtt',
      { width: SIZE, height: SIZE },
      this.scene,
      false,
      true
    );
    rtt.clearColor = new Color4(0, 0, 0, 0);
    rtt.activeCamera = thumbCam;
    rtt.useCameraPostProcesses = false;
    rtt.samples = 1;
    rtt.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;

    const scratch = document.createElement('canvas');
    scratch.width = SIZE;
    scratch.height = SIZE;
    const sctx = scratch.getContext('2d');

    const outCanvas = document.createElement('canvas');
    outCanvas.width = OUT_SIZE;
    outCanvas.height = OUT_SIZE;
    const octx = outCanvas.getContext('2d');

    if (!sctx || !octx) {
      rtt.dispose();
      thumbCam.dispose();
      return;
    }

    const frontOrientedIds = new Set<string>([
      CURTAIN_ID,
      ...WALL_SHELF_CLUTTER_IDS,
      BRISANET_WIFI_BLACK_ID,
      IRON_GATE_ID,
      'tv_home_theater',
      'tv_panel_ripado',
      'tv_panel_marmore',
      'tv_panel_suspenso',
      'smart_tv_75',
      'smart_tv_55',
      'smart_tv_stand_50',
      'suporte_papel_higienico',
      'pia_marmore_preto_inox',
      'prateleira_canto_papai_noel',
    ]);

    try {
      let updatedCount = 0;

      for (const def of FURNITURE_CATALOG) {
        if (this.disposed) break;
        if (!this.templates.has(def.id)) continue;

        const tempUid = `__thumb_${def.id}`;
        const tempInst = this.spawnInstance({
          uid: tempUid,
          furnitureId: def.id,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          isTownDefault: false,
        });
        // Remove immediately so world interactions/animations never touch it
        this.instances.delete(tempUid);
        if (!tempInst) continue;

        try {
          const allMeshes: AbstractMesh[] = [tempInst.mesh];
          for (const d of tempInst.mesh.getChildMeshes(false)) {
            allMeshes.push(d);
          }

          // Compute exact world bounding box across visible geometry
          const minV = new Vector3(Infinity, Infinity, Infinity);
          const maxV = new Vector3(-Infinity, -Infinity, -Infinity);
          const visibleMeshes: AbstractMesh[] = [];

          for (const m of allMeshes) {
            m.layerMask = THUMB_LAYER;
            m.isPickable = false;
            m.receiveShadows = false;
            if (!m.isEnabled(false) || !m.isVisible || m.visibility <= 0.02) continue;
            if (m instanceof Mesh && m.getTotalVertices() <= 0) continue;
            if (m instanceof InstancedMesh && m.sourceMesh.getTotalVertices() <= 0) continue;
            if (m instanceof Mesh) m.refreshBoundingInfo();
            m.computeWorldMatrix(true);
            const bi = m.getBoundingInfo().boundingBox;
            const bmin = bi.minimumWorld;
            const bmax = bi.maximumWorld;
            if (
              !Number.isFinite(bmin.x) ||
              !Number.isFinite(bmax.x) ||
              (Math.abs(bmax.x - bmin.x) < 0.001 &&
                Math.abs(bmax.y - bmin.y) < 0.001 &&
                Math.abs(bmax.z - bmin.z) < 0.001)
            ) {
              continue;
            }
            visibleMeshes.push(m);
            minV.minimizeInPlace(bmin);
            maxV.maximizeInPlace(bmax);
          }

          if (visibleMeshes.length === 0 || !Number.isFinite(minV.x)) {
            continue;
          }

          const center = minV.add(maxV).scale(0.5);
          const sizeVec = maxV.subtract(minV);
          const maxDim = Math.max(0.08, sizeVec.x, sizeVec.y, sizeVec.z);
          const radius = maxDim * 1.95;

          const isFront = Boolean(def.wallMountable) || frontOrientedIds.has(def.id);
          thumbCam.alpha = isFront ? Math.PI * 0.5 - 0.30 : Math.PI * 0.5 - 0.56;
          thumbCam.beta = isFront ? 1.40 : 1.22;
          thumbCam.target.copyFrom(center);
          thumbCam.radius = radius;
          thumbCam.getViewMatrix(true);

          // Temporarily switch lights to clean studio lighting & disable fog
          const savedFogMode = this.scene.fogMode;
          const savedAmbient = this.scene.ambientColor.clone();
          const savedLights: {
            light: Light;
            enabled: boolean;
            intensity: number;
            diffuse?: Color3;
            groundColor?: Color3;
            direction?: Vector3;
          }[] = [];

          for (const l of this.scene.lights) {
            const snap: (typeof savedLights)[number] = {
              light: l,
              enabled: l.isEnabled(),
              intensity: l.intensity,
            };
            if (l instanceof HemisphericLight) {
              snap.diffuse = l.diffuse.clone();
              snap.groundColor = l.groundColor.clone();
              snap.direction = l.direction.clone();
              l.setEnabled(true);
              l.intensity = 0.96;
              l.diffuse.set(1, 1, 1);
              l.groundColor.set(0.56, 0.60, 0.66);
              l.direction.set(0.2, 1, 0.3);
            } else if (l instanceof DirectionalLight) {
              snap.diffuse = l.diffuse.clone();
              snap.direction = l.direction.clone();
              l.setEnabled(true);
              l.intensity = 0.82;
              l.diffuse.set(1, 0.98, 0.94);
              l.direction.set(-0.45, -0.78, -0.58);
            } else {
              l.setEnabled(false);
            }
            savedLights.push(snap);
          }

          this.scene.fogMode = Scene.FOGMODE_NONE;
          this.scene.ambientColor.set(0.45, 0.48, 0.52);
          rtt.renderList = visibleMeshes;

          try {
            rtt.render(true, false);
          } finally {
            rtt.renderList = [];
            this.scene.fogMode = savedFogMode;
            this.scene.ambientColor.copyFrom(savedAmbient);
            for (const s of savedLights) {
              s.light.setEnabled(s.enabled);
              s.light.intensity = s.intensity;
              if (s.light instanceof HemisphericLight) {
                if (s.diffuse) s.light.diffuse.copyFrom(s.diffuse);
                if (s.groundColor) s.light.groundColor.copyFrom(s.groundColor);
                if (s.direction) s.light.direction.copyFrom(s.direction);
              } else if (s.light instanceof DirectionalLight) {
                if (s.diffuse) s.light.diffuse.copyFrom(s.diffuse);
                if (s.direction) s.light.direction.copyFrom(s.direction);
              }
            }
          }

          const rawBuf = await rtt.readPixels(0, 0, null, true, false, 0, 0, SIZE, SIZE);
          if (this.disposed || !rawBuf) continue;
          const pixels = rawBuf instanceof Uint8Array
            ? rawBuf
            : new Uint8Array(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength);

          // Flip WebGL Y-up rows into top-down canvas ImageData and detect tight alpha bounds
          const img = sctx.createImageData(SIZE, SIZE);
          let bx0 = SIZE;
          let by0 = SIZE;
          let bx1 = -1;
          let by1 = -1;
          for (let y = 0; y < SIZE; y++) {
            const srcRow = (SIZE - 1 - y) * SIZE * 4;
            const dstRow = y * SIZE * 4;
            for (let x = 0; x < SIZE; x++) {
              const si = srcRow + x * 4;
              const di = dstRow + x * 4;
              const a = pixels[si + 3];
              img.data[di] = pixels[si];
              img.data[di + 1] = pixels[si + 1];
              img.data[di + 2] = pixels[si + 2];
              img.data[di + 3] = a;
              if (a > 12) {
                if (x < bx0) bx0 = x;
                if (x > bx1) bx1 = x;
                if (y < by0) by0 = y;
                if (y > by1) by1 = y;
              }
            }
          }
          if (bx1 < bx0 || by1 < by0) continue;

          sctx.clearRect(0, 0, SIZE, SIZE);
          sctx.putImageData(img, 0, 0);

          // Tight crop centered cleanly inside OUT_SIZE x OUT_SIZE with 6% studio margin
          const cropW = bx1 - bx0 + 1;
          const cropH = by1 - by0 + 1;
          const pad = Math.round(OUT_SIZE * 0.06);
          const avail = OUT_SIZE - pad * 2;
          const scale = Math.min(avail / cropW, avail / cropH);
          const drawW = Math.round(cropW * scale);
          const drawH = Math.round(cropH * scale);
          const drawX = Math.round((OUT_SIZE - drawW) * 0.5);
          const drawY = Math.round((OUT_SIZE - drawH) * 0.5);

          octx.clearRect(0, 0, OUT_SIZE, OUT_SIZE);
          octx.drawImage(scratch, bx0, by0, cropW, cropH, drawX, drawY, drawW, drawH);

          const dataUrl = outCanvas.toDataURL('image/png');
          previews[def.id] = dataUrl;
          const tpl = this.templates.get(def.id);
          if (tpl) tpl.previewUrl = dataUrl;
          updatedCount++;

          if (updatedCount % 6 === 0 && !this.disposed) {
            this.onReadyCallback?.({ ...previews });
          }
        } finally {
          this.disposeInstanceRigs(tempInst);
          tempInst.mesh.dispose();
        }

        // Yield to the browser so game frame rate stays responsive
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
      }

      if (!this.disposed && updatedCount > 0) {
        this.onReadyCallback?.({ ...previews });
      }
    } catch (err) {
      console.warn('Falha ao gerar miniaturas 3D dos móveis:', err);
    } finally {
      rtt.renderList = [];
      rtt.dispose();
      thumbCam.dispose();
    }
  }

  private persist(): void {
    saveFurnitureSave({
      placed: this.userPlaced,
      removedDefaults: Array.from(this.removedDefaults),
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.ghostMesh) {
      this.ghostMesh.dispose();
      this.ghostMesh = null;
    }
    this.clearAllInstances();
    for (const tpl of this.templates.values()) {
      tpl.mesh.dispose();
    }
    this.templates.clear();
    this.kitchenCarcassMesh?.dispose();
    this.kitchenCarcassMesh = null;
    this.stoveCarcassMesh?.dispose();
    this.stoveCarcassMesh = null;
    this.pcCarcassMesh?.dispose();
    this.pcCarcassMesh = null;
    this.graniteTableCarcassMesh?.dispose();
    this.graniteTableCarcassMesh = null;
    this.whiteChairCarcassMesh?.dispose();
    this.whiteChairCarcassMesh = null;
    for (const cm of this.cornerCarcassMeshes.values()) cm.dispose();
    this.cornerCarcassMeshes.clear();
    for (const lm of this.laundryCarcassMeshes.values()) lm.dispose();
    this.laundryCarcassMeshes.clear();
    this.parrotCarcassMesh?.dispose();
    this.parrotCarcassMesh = null;
    this.fruteiraCarcassMesh?.dispose();
    this.fruteiraCarcassMesh = null;
    this.kitchenSinkCarcassMesh?.dispose();
    this.kitchenSinkCarcassMesh = null;
    this.marbleTableCarcassMesh?.dispose();
    this.marbleTableCarcassMesh = null;
    this.floralChairCarcassMesh?.dispose();
    this.floralChairCarcassMesh = null;
    this.tvRackCarcassMesh?.dispose();
    this.tvRackCarcassMesh = null;
    this.santaShelfCarcassMesh?.dispose();
    this.santaShelfCarcassMesh = null;
    this.floorRackCarcassMesh?.dispose();
    this.floorRackCarcassMesh = null;
    this.beigeSofaCarcassMesh?.dispose();
    this.beigeSofaCarcassMesh = null;
    this.rockingChairCarcassMesh?.dispose();
    this.rockingChairCarcassMesh = null;
    for (const m of this.doubleBoxBedCarcassMeshes.values()) m.dispose();
    this.doubleBoxBedCarcassMeshes.clear();
    this.darkWardrobeCarcassMesh?.dispose();
    this.darkWardrobeCarcassMesh = null;
    this.pedestalFanCarcassMesh?.dispose();
    this.pedestalFanCarcassMesh = null;
    this.sonyRackCarcassMesh?.dispose();
    this.sonyRackCarcassMesh = null;
    this.sunflowerVaseCarcassMesh?.dispose();
    this.sunflowerVaseCarcassMesh = null;
    this.tableFanCarcassMesh?.dispose();
    this.tableFanCarcassMesh = null;
    this.ironGateCarcassMesh?.dispose();
    this.ironGateCarcassMesh = null;
    this.brisanetWifiCarcassMesh?.dispose();
    this.brisanetWifiCarcassMesh = null;
    this.brisanetBlackCarcassMesh?.dispose();
    this.brisanetBlackCarcassMesh = null;
    this.curtainCarcassMesh?.dispose();
    this.curtainCarcassMesh = null;
    this.wallShelfCarcassMesh?.dispose();
    this.wallShelfCarcassMesh = null;
    for (const m of this.bathroomCarcassMeshes.values()) m.dispose();
    this.bathroomCarcassMeshes.clear();
    this.mediaMats?.dispose();
    this.mediaMats = null;
    this.material.dispose();
    this.ghostMaterial.dispose();
  }
}
