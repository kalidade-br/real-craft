export type GraphicsPreset = 'eco' | 'balanced' | 'high' | 'ultra' | 'custom';
export type TargetFpsCap = 0 | 30 | 60;
export type ResolutionScale = 0.5 | 0.65 | 0.85 | 1.0;

export interface GraphicsSettings {
  preset: GraphicsPreset;
  /** Chunk radius around player (2 = 5×5, 4 = 9×9, 7 = 15×15). */
  renderRadius: number;
  /** Max new chunk data arrays generated per frame. */
  maxGenPerFrame: number;
  /** Max chunk meshes rebuilt per frame. */
  maxMeshPerFrame: number;
  /** Soft frame-time budget in ms for chunk generation + meshing. */
  chunkBuildBudgetMs: number;
  /** Internal 3D resolution multiplier (hardwareScalingLevel = 1 / scale). */
  resolutionScale: ResolutionScale;
  /** Wind-animated 3D grass tufts on grass blocks. */
  grassTufts: boolean;
  /** Dynamic ShadowGenerator maps on active ceiling lamps. */
  lampShadows: boolean;
  /** Maximum simultaneous active lamp point lights (0–4). */
  maxActiveLamps: number;
  /** Distance fog fading distant chunk edges smoothly into the sky. */
  fogEnabled: boolean;
  /** Hide distant furniture meshes outside the active chunk radius. */
  furnitureCulling: boolean;
  /** Show drifting clouds in the sky. */
  cloudsEnabled: boolean;
  /** Optional FPS cap (0 = uncapped, 30 or 60 = frame pacing). */
  targetFpsCap: TargetFpsCap;
}

export interface ChunkRuntimeStats {
  fps: number;
  loadedChunks: number;
  visibleChunks: number;
  dirtyChunks: number;
  pendingGen: number;
  renderRadius: number;
  maxActiveChunks: number;
}

export const GRAPHICS_PRESETS: Record<Exclude<GraphicsPreset, 'custom'>, GraphicsSettings> = {
  eco: {
    preset: 'eco',
    renderRadius: 2,
    maxGenPerFrame: 1,
    maxMeshPerFrame: 1,
    chunkBuildBudgetMs: 4,
    resolutionScale: 0.5,
    grassTufts: false,
    lampShadows: false,
    maxActiveLamps: 0,
    fogEnabled: true,
    furnitureCulling: true,
    cloudsEnabled: true,
    targetFpsCap: 30,
  },
  balanced: {
    preset: 'balanced',
    renderRadius: 3,
    maxGenPerFrame: 2,
    maxMeshPerFrame: 1,
    chunkBuildBudgetMs: 6,
    resolutionScale: 0.85,
    grassTufts: false,
    lampShadows: false,
    maxActiveLamps: 2,
    fogEnabled: true,
    furnitureCulling: true,
    cloudsEnabled: true,
    targetFpsCap: 60,
  },
  high: {
    preset: 'high',
    renderRadius: 4,
    maxGenPerFrame: 2,
    maxMeshPerFrame: 1,
    chunkBuildBudgetMs: 7,
    resolutionScale: 1.0,
    grassTufts: false,
    lampShadows: true,
    maxActiveLamps: 3,
    fogEnabled: true,
    furnitureCulling: true,
    cloudsEnabled: true,
    targetFpsCap: 0,
  },
  ultra: {
    preset: 'ultra',
    renderRadius: 6,
    maxGenPerFrame: 2,
    maxMeshPerFrame: 2,
    chunkBuildBudgetMs: 10,
    resolutionScale: 1.0,
    grassTufts: false,
    lampShadows: true,
    maxActiveLamps: 4,
    fogEnabled: true,
    furnitureCulling: false,
    cloudsEnabled: true,
    targetFpsCap: 0,
  },
};

export const RESOLUTION_SCALE_OPTIONS: { value: ResolutionScale; label: string }[] = [
  { value: 0.5, label: '50%' },
  { value: 0.65, label: '65%' },
  { value: 0.85, label: '85%' },
  { value: 1.0, label: '100%' },
];

export const FPS_CAP_OPTIONS: { value: TargetFpsCap; label: string }[] = [
  { value: 30, label: '30 FPS' },
  { value: 60, label: '60 FPS' },
  { value: 0, label: 'Livre' },
];

export type DevicePerformanceTier = 'potato' | 'mobile' | 'desktop';

export function detectIsMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  );
}

export function detectDeviceTier(): DevicePerformanceTier {
  if (typeof window === 'undefined') return 'desktop';
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null;
  const isMobile = detectIsMobileDevice();
  const isVeryOldDevice =
    (mem !== null && mem <= 3) ||
    (cores !== null && cores <= 4) ||
    /Android\s([1-8]\.|9\b)|GT-S5300|SM-G530|SM-J[1-5]/i.test(navigator.userAgent);

  if (isMobile && isVeryOldDevice) return 'potato';
  if (isVeryOldDevice && !isMobile && mem !== null && mem <= 2) return 'potato';
  if (isMobile) return 'mobile';
  return 'desktop';
}

export function getDefaultGraphicsSettings(isMobile = detectIsMobileDevice()): GraphicsSettings {
  const tier = isMobile ? detectDeviceTier() : detectDeviceTier();
  if (tier === 'potato') {
    return {
      ...GRAPHICS_PRESETS.eco,
      preset: 'eco',
      renderRadius: 2,
      maxGenPerFrame: 1,
      maxMeshPerFrame: 1,
      chunkBuildBudgetMs: 4,
      resolutionScale: 0.5,
      grassTufts: false,
      lampShadows: false,
      maxActiveLamps: 0,
      fogEnabled: true,
      furnitureCulling: true,
      cloudsEnabled: true,
      targetFpsCap: 30,
    };
  }
  if (isMobile || tier === 'mobile') {
    return {
      ...GRAPHICS_PRESETS.eco,
      preset: 'eco',
      renderRadius: 2,
      maxGenPerFrame: 2,
      maxMeshPerFrame: 1,
      chunkBuildBudgetMs: 5,
      resolutionScale: 0.5,
      grassTufts: false,
      lampShadows: false,
      maxActiveLamps: 1,
      cloudsEnabled: true,
      targetFpsCap: 30,
    };
  }
  return { ...GRAPHICS_PRESETS.balanced };
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function sanitizeGraphicsSettings(
  raw: unknown,
  fallback: GraphicsSettings = getDefaultGraphicsSettings()
): GraphicsSettings {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Partial<Record<keyof GraphicsSettings, unknown>>;

  const preset: GraphicsPreset =
    obj.preset === 'eco' ||
    obj.preset === 'balanced' ||
    obj.preset === 'high' ||
    obj.preset === 'ultra' ||
    obj.preset === 'custom'
      ? obj.preset
      : 'custom';

  const resolutionScale: ResolutionScale =
    obj.resolutionScale === 0.5 ||
    obj.resolutionScale === 0.65 ||
    obj.resolutionScale === 0.85 ||
    obj.resolutionScale === 1.0
      ? obj.resolutionScale
      : fallback.resolutionScale;

  const targetFpsCap: TargetFpsCap =
    obj.targetFpsCap === 0 || obj.targetFpsCap === 30 || obj.targetFpsCap === 60
      ? obj.targetFpsCap
      : fallback.targetFpsCap;

  return {
    preset,
    renderRadius: clampInt(obj.renderRadius, 2, 8, fallback.renderRadius),
    maxGenPerFrame: clampInt(obj.maxGenPerFrame, 1, 4, fallback.maxGenPerFrame),
    maxMeshPerFrame: clampInt(obj.maxMeshPerFrame, 1, 4, fallback.maxMeshPerFrame),
    chunkBuildBudgetMs: clampInt(obj.chunkBuildBudgetMs, 2, 16, fallback.chunkBuildBudgetMs),
    resolutionScale,
    grassTufts: typeof obj.grassTufts === 'boolean' ? obj.grassTufts : fallback.grassTufts,
    lampShadows: typeof obj.lampShadows === 'boolean' ? obj.lampShadows : fallback.lampShadows,
    maxActiveLamps: clampInt(obj.maxActiveLamps, 0, 4, fallback.maxActiveLamps),
    fogEnabled: typeof obj.fogEnabled === 'boolean' ? obj.fogEnabled : fallback.fogEnabled,
    furnitureCulling:
      typeof obj.furnitureCulling === 'boolean' ? obj.furnitureCulling : fallback.furnitureCulling,
    cloudsEnabled: typeof obj.cloudsEnabled === 'boolean' ? obj.cloudsEnabled : fallback.cloudsEnabled,
    targetFpsCap,
  };
}

export function detectMatchingPreset(settings: GraphicsSettings): GraphicsPreset {
  const keys: Exclude<GraphicsPreset, 'custom'>[] = ['eco', 'balanced', 'high', 'ultra'];
  for (const key of keys) {
    const p = GRAPHICS_PRESETS[key];
    if (
      settings.renderRadius === p.renderRadius &&
      settings.maxGenPerFrame === p.maxGenPerFrame &&
      settings.maxMeshPerFrame === p.maxMeshPerFrame &&
      settings.chunkBuildBudgetMs === p.chunkBuildBudgetMs &&
      settings.resolutionScale === p.resolutionScale &&
      settings.grassTufts === p.grassTufts &&
      settings.lampShadows === p.lampShadows &&
      settings.maxActiveLamps === p.maxActiveLamps &&
      settings.fogEnabled === p.fogEnabled &&
      settings.furnitureCulling === p.furnitureCulling &&
      settings.cloudsEnabled === p.cloudsEnabled &&
      settings.targetFpsCap === p.targetFpsCap
    ) {
      return key;
    }
  }
  return 'custom';
}
