export type FurnitureCategory =
  | 'Todos'
  | 'Sala & Sofás'
  | 'TV & Painéis'
  | 'Cozinha & Banho'
  | 'Quartos'
  | 'Mesas & Cadeiras'
  | 'Decoração & Lazer';

export type FurnitureSoundKind =
  | 'wood'
  | 'stone'
  | 'lamp'
  | 'note'
  | 'water'
  | 'appliance'
  | 'tv'
  | 'panel';

export type FurnitureSeatKind = 'sit' | 'toilet' | 'lie' | 'bath';

export interface FurnitureSeatSpot {
  /** Local X offset from furniture center (facing +Z, +X is viewer left) */
  x: number;
  /** Local Z offset from furniture center (+Z is front) */
  z: number;
  /** Optional yaw offset relative to furniture facing yaw */
  yawOffset?: number;
}

export interface FurnitureSeatSpec {
  kind: FurnitureSeatKind;
  /** Eye height above furniture base (y = 0 at floor) */
  eyeOffsetY: number;
  /** Forward offset toward +Z front (positive sits closer to front edge) */
  forwardOffset: number;
  /** Button / toast action label */
  label: string;
  /** Explicit multi-seat cushion offsets so every seat on a sofa is clickable */
  spots?: FurnitureSeatSpot[];
  /** When true, clicking anywhere on the sofa/bed clamps to the clicked spot */
  freeSeat?: boolean;
}

export interface FurnitureDefinition {
  id: string;
  meshIndex: number;
  name: string;
  category: Exclude<FurnitureCategory, 'Todos'>;
  /** Original mesh center in GLB (used to match each loaded sub-mesh reliably) */
  rawCtr: [number, number, number];
  /** Original mesh size in GLB */
  rawSize: [number, number, number];
  /** Scale applied when spawning into the voxel world */
  scale: number;
  /** Rotation in radians applied to normalize the item's front to +Z */
  frontYaw: number;
  /** Optional interactive feedback on click/tap */
  interactiveKind?: FurnitureSoundKind;
  /** Optional sitting/lying/bath pose */
  seat?: FurnitureSeatSpec;
  /** Optional warm accent color for catalog fallback/particles */
  accentColor: string;
  /** True when geometry is built procedurally instead of loaded from GLB */
  isProcedural?: boolean;
  /** True when piece can mount directly onto vertical walls or TV panels */
  wallMountable?: boolean;
  /** True when piece rests on racks/tables without scanning down to floor */
  tabletop?: boolean;
  /** True when piece includes an interactive Smart TV screen */
  hasScreen?: boolean;
  /** Local OLED screen rectangle placed facing +Z */
  screenLocal?: { w: number; h: number; y: number; z: number };
  /** True when piece includes an interactive LED backlight strip */
  hasLed?: boolean;
  /** Local LED glow halo rectangle placed behind the front panel facing +Z */
  ledLocal?: { w: number; h: number; yCenter: number; z: number };
}

export type TvLedMode = 'off' | 'warm' | 'cool' | 'purple';

export interface TvChannelInfo {
  id: number;
  short: string;
  name: string;
  glowHex: string;
}

export const TV_CHANNELS: TvChannelInfo[] = [
  { id: 0, short: 'Home', name: 'Smart Home', glowHex: '#60a5fa' },
  { id: 1, short: 'Futebol', name: 'Futebol ao Vivo', glowHex: '#4ade80' },
  { id: 2, short: 'Filme', name: 'Filme 4K', glowHex: '#fb923c' },
  { id: 3, short: 'Música', name: 'Clipe Musical', glowHex: '#c084fc' },
  { id: 4, short: 'Game', name: 'Game Arena', glowHex: '#38bdf8' },
  { id: 5, short: 'News', name: 'Notícias 24h', glowHex: '#f87171' },
];

export const LED_MODES: { id: TvLedMode; label: string; hex: string }[] = [
  { id: 'off', label: 'LED Desligado', hex: '#334155' },
  { id: 'warm', label: 'LED Quente', hex: '#fbbf24' },
  { id: 'cool', label: 'LED Azul Gelo', hex: '#7dd3fc' },
  { id: 'purple', label: 'LED Roxo', hex: '#c084fc' },
];

export interface MediaInstanceState {
  tvOn: boolean;
  channel: number;
  volume: number;
  ledMode: TvLedMode;
  youtubeId?: string;
  youtubeTitle?: string;
}

export interface PlacedFurniture {
  uid: string;
  furnitureId: string;
  x: number;
  y: number;
  z: number;
  /** Yaw rotation in radians */
  yaw: number;
  /** True if spawned as part of default town interior layout */
  isTownDefault?: boolean;
}

export interface FurnitureSaveData {
  placed: PlacedFurniture[];
  removedDefaults: string[];
}

const FURNITURE_STORAGE_KEY = 'blococraft_furniture_v1';

/**
 * All 52 furniture/decor models extracted from public/assets/models/furniture_set.glb.
 * Front orientation calibrated so yaw = 0 faces +Z (North), yaw = PI/2 faces +X (East),
 * yaw = PI faces -Z (South), yaw = -PI/2 faces -X (West).
 */
export const FURNITURE_CATALOG: FurnitureDefinition[] = [
  {
    id: 'fridge',
    meshIndex: 0,
    name: 'Geladeira Inox',
    category: 'Cozinha & Banho',
    rawCtr: [4.207, 0.0, 0.0],
    rawSize: [0.58, 1.607, 0.604],
    scale: 1.18,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#cbd5e1',
  },
  {
    id: 'stove',
    meshIndex: 1,
    name: 'Fogão 4 Bocas',
    category: 'Cozinha & Banho',
    rawCtr: [3.425, -0.085, -0.1],
    rawSize: [0.517, 0.655, 0.56],
    scale: 1.38,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#f8fafc',
  },
  {
    id: 'microwave',
    meshIndex: 2,
    name: 'Micro-ondas',
    category: 'Cozinha & Banho',
    rawCtr: [2.816, -0.188, -0.113],
    rawSize: [0.431, 0.22, 0.342],
    scale: 1.4,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#64748b',
  },
  {
    id: 'washer',
    meshIndex: 3,
    name: 'Máquina de Lavar',
    category: 'Cozinha & Banho',
    rawCtr: [2.236, -0.091, -0.124],
    rawSize: [0.501, 0.717, 0.443],
    scale: 1.32,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#e2e8f0',
  },
  {
    id: 'toilet',
    meshIndex: 4,
    name: 'Vaso Sanitário',
    category: 'Cozinha & Banho',
    rawCtr: [1.528, -0.093, -0.148],
    rawSize: [0.349, 0.681, 0.596],
    scale: 1.45,
    frontYaw: Math.PI,
    interactiveKind: 'water',
    seat: { kind: 'toilet', eyeOffsetY: 1.06, forwardOffset: 0.14, label: 'Sentado no vaso' },
    accentColor: '#f8fafc',
  },
  {
    id: 'sofa_beige',
    meshIndex: 5,
    name: 'Sofá Bege Clássico',
    category: 'Sala & Sofás',
    rawCtr: [3.59, -0.331, -1.287],
    rawSize: [1.556, 0.644, 0.84],
    scale: 1.44,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: {
      kind: 'sit',
      eyeOffsetY: 1.08,
      forwardOffset: 0.14,
      label: 'Sentado no sofá',
      spots: [
        { x: -0.64, z: 0.14 },
        { x: 0, z: 0.14 },
        { x: 0.64, z: 0.14 },
      ],
    },
    accentColor: '#d6c3b3',
  },
  {
    id: 'sofa_gray',
    meshIndex: 6,
    name: 'Sofá Cinza Moderno',
    category: 'Sala & Sofás',
    rawCtr: [2.037, -0.263, -1.34],
    rawSize: [1.221, 0.759, 0.737],
    scale: 1.46,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: {
      kind: 'sit',
      eyeOffsetY: 1.1,
      forwardOffset: 0.13,
      label: 'Sentado no sofá',
      spots: [
        { x: -0.48, z: 0.13 },
        { x: 0, z: 0.13 },
        { x: 0.48, z: 0.13 },
      ],
    },
    accentColor: '#94a3b8',
  },
  {
    id: 'sofa_curved_dark',
    meshIndex: 7,
    name: 'Sofá Preto Curvo',
    category: 'Sala & Sofás',
    rawCtr: [0.511, -0.304, -1.27],
    rawSize: [1.545, 0.71, 0.837],
    scale: 1.44,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: {
      kind: 'sit',
      eyeOffsetY: 1.1,
      forwardOffset: 0.14,
      label: 'Sentado no sofá',
      spots: [
        { x: -0.62, z: 0.14 },
        { x: 0, z: 0.14 },
        { x: 0.62, z: 0.14 },
      ],
    },
    accentColor: '#334155',
  },
  {
    id: 'sofa_dark_wide',
    meshIndex: 8,
    name: 'Sofá Amplo Grafite',
    category: 'Sala & Sofás',
    rawCtr: [3.521, -0.267, -2.454],
    rawSize: [1.854, 0.638, 0.896],
    scale: 1.42,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: {
      kind: 'sit',
      eyeOffsetY: 1.08,
      forwardOffset: 0.14,
      label: 'Sentado no sofá',
      spots: [
        { x: -0.82, z: 0.14 },
        { x: -0.27, z: 0.14 },
        { x: 0.27, z: 0.14 },
        { x: 0.82, z: 0.14 },
      ],
    },
    accentColor: '#475569',
  },
  {
    id: 'sofa_corner_l',
    meshIndex: 9,
    name: 'Sofá de Canto em L',
    category: 'Sala & Sofás',
    rawCtr: [0.876, -0.11, -3.192],
    rawSize: [3.24, 0.618, 2.56],
    scale: 1.15,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: {
      kind: 'sit',
      eyeOffsetY: 1.08,
      forwardOffset: 0.25,
      label: 'Sentado no sofá em L',
      freeSeat: true,
    },
    accentColor: '#64748b',
  },
  {
    id: 'table_white',
    meshIndex: 10,
    name: 'Mesa de Jantar Branca',
    category: 'Mesas & Cadeiras',
    rawCtr: [0.36, -0.113, -0.153],
    rawSize: [1.452, 0.598, 0.844],
    scale: 1.18,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#f1f5f9',
  },
  {
    id: 'table_round',
    meshIndex: 11,
    name: 'Mesa Redonda',
    category: 'Mesas & Cadeiras',
    rawCtr: [-1.241, -0.075, -0.206],
    rawSize: [1.281, 0.593, 1.281],
    scale: 1.12,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#d6c3b3',
  },
  {
    id: 'console_desk',
    meshIndex: 12,
    name: 'Aparador Fino',
    category: 'Mesas & Cadeiras',
    rawCtr: [-1.017, -0.205, -1.448],
    rawSize: [0.961, 0.54, 0.311],
    scale: 1.25,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#a88978',
  },
  {
    id: 'desk_classic',
    meshIndex: 13,
    name: 'Escrivaninha Clássica',
    category: 'Mesas & Cadeiras',
    rawCtr: [0.657, -0.152, -3.444],
    rawSize: [1.245, 0.608, 0.567],
    scale: 1.2,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#785038',
  },
  {
    id: 'sideboard_dark',
    meshIndex: 14,
    name: 'Cômoda Escura',
    category: 'Quartos',
    rawCtr: [0.649, -0.145, -4.102],
    rawSize: [1.258, 0.628, 0.511],
    scale: 1.2,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#3f3f46',
  },
  {
    id: 'desk_modern',
    meshIndex: 15,
    name: 'Escrivaninha Moderna',
    category: 'Mesas & Cadeiras',
    rawCtr: [-0.735, -0.09, -3.496],
    rawSize: [1.075, 0.619, 0.525],
    scale: 1.2,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#f8fafc',
  },
  {
    id: 'nightstand',
    meshIndex: 16,
    name: 'Mesinha Lateral',
    category: 'Quartos',
    rawCtr: [-0.268, 0.013, -4.21],
    rawSize: [0.459, 0.404, 0.449],
    scale: 1.45,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#9a7357',
  },
  {
    id: 'armchair_orange',
    meshIndex: 17,
    name: 'Poltrona Laranja',
    category: 'Sala & Sofás',
    rawCtr: [-1.338, 0.274, -2.71],
    rawSize: [0.867, 0.642, 0.795],
    scale: 1.22,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.02, forwardOffset: 0.08, label: 'Sentado na poltrona' },
    accentColor: '#f97316',
  },
  {
    id: 'armchair_dark',
    meshIndex: 18,
    name: 'Poltrona Grafite',
    category: 'Sala & Sofás',
    rawCtr: [-2.324, 0.166, -2.752],
    rawSize: [0.919, 0.621, 0.896],
    scale: 1.22,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.02, forwardOffset: 0.08, label: 'Sentado na poltrona' },
    accentColor: '#52525b',
  },
  {
    id: 'armchair_curved',
    meshIndex: 19,
    name: 'Poltrona Curva Preta',
    category: 'Sala & Sofás',
    rawCtr: [-3.396, 0.126, -2.673],
    rawSize: [1.003, 0.729, 0.828],
    scale: 1.2,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.04, forwardOffset: 0.08, label: 'Sentado na poltrona' },
    accentColor: '#3f3f46',
  },
  {
    id: 'armchair_gray',
    meshIndex: 20,
    name: 'Poltrona Cinza',
    category: 'Sala & Sofás',
    rawCtr: [-4.387, 0.056, -2.697],
    rawSize: [0.694, 0.759, 0.737],
    scale: 1.22,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.04, forwardOffset: 0.08, label: 'Sentado na poltrona' },
    accentColor: '#9ca3af',
  },
  {
    id: 'chair_office_beige',
    meshIndex: 21,
    name: 'Cadeira Escritório Bege',
    category: 'Mesas & Cadeiras',
    rawCtr: [-2.375, 0.319, -1.787],
    rawSize: [0.511, 0.992, 0.603],
    scale: 1.2,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.08, forwardOffset: 0.06, label: 'Sentado na cadeira' },
    accentColor: '#a89080',
  },
  {
    id: 'chair_office_black',
    meshIndex: 22,
    name: 'Cadeira Gamer Preta',
    category: 'Mesas & Cadeiras',
    rawCtr: [-2.97, 0.306, -1.764],
    rawSize: [0.549, 0.981, 0.577],
    scale: 1.2,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.08, forwardOffset: 0.06, label: 'Sentado na cadeira' },
    accentColor: '#27272a',
  },
  {
    id: 'pouf_round',
    meshIndex: 23,
    name: 'Puff Redondo',
    category: 'Sala & Sofás',
    rawCtr: [-1.756, -0.066, -3.78],
    rawSize: [0.347, 0.341, 0.347],
    scale: 1.52,
    frontYaw: 0,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 0.96, forwardOffset: 0.0, label: 'Sentado no puff' },
    accentColor: '#a88f83',
  },
  {
    id: 'chair_gray',
    meshIndex: 24,
    name: 'Cadeira Moderna Cinza',
    category: 'Mesas & Cadeiras',
    rawCtr: [-3.592, 0.281, -1.735],
    rawSize: [0.398, 0.748, 0.458],
    scale: 1.3,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.06, forwardOffset: 0.06, label: 'Sentado na cadeira' },
    accentColor: '#71717a',
  },
  {
    id: 'chair_wood',
    meshIndex: 25,
    name: 'Cadeira Madeira & Estofado',
    category: 'Mesas & Cadeiras',
    rawCtr: [-4.063, 0.254, -1.757],
    rawSize: [0.388, 0.724, 0.413],
    scale: 1.3,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.06, forwardOffset: 0.06, label: 'Sentado na cadeira' },
    accentColor: '#c4a490',
  },
  {
    id: 'stool_wood',
    meshIndex: 26,
    name: 'Banquinho de Madeira',
    category: 'Mesas & Cadeiras',
    rawCtr: [-4.576, 0.376, -1.921],
    rawSize: [0.342, 0.353, 0.342],
    scale: 1.5,
    frontYaw: 0,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 0.98, forwardOffset: 0.0, label: 'Sentado no banquinho' },
    accentColor: '#9c7c6a',
  },
  {
    id: 'bar_stool',
    meshIndex: 27,
    name: 'Banqueta Alta de Bar',
    category: 'Mesas & Cadeiras',
    rawCtr: [-1.844, 0.364, -1.834],
    rawSize: [0.338, 0.745, 0.34],
    scale: 1.26,
    frontYaw: 0,
    interactiveKind: 'stone',
    seat: { kind: 'sit', eyeOffsetY: 1.24, forwardOffset: 0.0, label: 'Sentado na banqueta' },
    accentColor: '#94a3b8',
  },
  {
    id: 'bathtub',
    meshIndex: 28,
    name: 'Banheira Moderna',
    category: 'Cozinha & Banho',
    rawCtr: [-3.085, 0.069, -0.602],
    rawSize: [1.958, 0.654, 0.927],
    scale: 1.1,
    frontYaw: 0,
    interactiveKind: 'water',
    seat: { kind: 'bath', eyeOffsetY: 0.92, forwardOffset: 0.0, label: 'Relaxando na banheira' },
    accentColor: '#e2e8f0',
  },
  {
    id: 'trash_bin',
    meshIndex: 29,
    name: 'Lixeira Metálica',
    category: 'Cozinha & Banho',
    rawCtr: [-4.439, -0.005, -0.285],
    rawSize: [0.186, 0.175, 0.186],
    scale: 2.6,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#cbd5e1',
  },
  {
    id: 'ironing_board',
    meshIndex: 30,
    name: 'Tábua de Passar Roupa',
    category: 'Cozinha & Banho',
    rawCtr: [-3.606, 0.152, 0.234],
    rawSize: [1.112, 0.855, 0.403],
    scale: 1.08,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#a89588',
  },
  {
    id: 'bed_brown_double',
    meshIndex: 31,
    name: 'Cama Casal Completa',
    category: 'Quartos',
    rawCtr: [-3.774, 0.186, 1.678],
    rawSize: [2.443, 0.723, 1.829],
    scale: 1.02,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'lie', eyeOffsetY: 0.84, forwardOffset: 0.12, label: 'Deitado na cama' },
    accentColor: '#d97757',
  },
  {
    id: 'bed_coral_double',
    meshIndex: 32,
    name: 'Cama de Casal Salmão',
    category: 'Quartos',
    rawCtr: [-1.779, 0.105, 1.685],
    rawSize: [1.26, 0.611, 1.503],
    scale: 1.2,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'lie', eyeOffsetY: 0.82, forwardOffset: 0.10, label: 'Deitado na cama' },
    accentColor: '#fb7185',
  },
  {
    id: 'bed_single',
    meshIndex: 33,
    name: 'Cama de Solteiro',
    category: 'Quartos',
    rawCtr: [-0.496, -0.008, 1.842],
    rawSize: [0.904, 0.497, 1.787],
    scale: 1.22,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'lie', eyeOffsetY: 0.80, forwardOffset: 0.08, label: 'Deitado na cama' },
    accentColor: '#64748b',
  },
  {
    id: 'bunk_bed',
    meshIndex: 34,
    name: 'Beliche Colorida',
    category: 'Quartos',
    rawCtr: [0.907, 0.434, 2.178],
    rawSize: [1.38, 1.292, 0.824],
    scale: 1.28,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: { kind: 'lie', eyeOffsetY: 0.86, forwardOffset: 0.12, label: 'Deitado na beliche' },
    accentColor: '#38bdf8',
  },
  {
    id: 'cabinet_white',
    meshIndex: 35,
    name: 'Armário Alto Branco',
    category: 'Quartos',
    rawCtr: [0.435, 0.498, 0.697],
    rawSize: [1.038, 1.654, 0.294],
    scale: 1.15,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#e2e8f0',
  },
  {
    id: 'wardrobe_brown',
    meshIndex: 36,
    name: 'Guarda-Roupa Marrom',
    category: 'Quartos',
    rawCtr: [1.692, 0.575, 0.705],
    rawSize: [0.712, 1.482, 0.316],
    scale: 1.2,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#6b4c3b',
  },
  {
    id: 'bookshelf_classic',
    meshIndex: 37,
    name: 'Estante Grande Clássica',
    category: 'Sala & Sofás',
    rawCtr: [3.215, 0.445, 0.816],
    rawSize: [1.756, 1.78, 0.391],
    scale: 1.1,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    accentColor: '#8b5e3c',
  },
  {
    id: 'arcade_machine',
    meshIndex: 38,
    name: 'Máquina de Fliperama',
    category: 'Decoração & Lazer',
    rawCtr: [-1.908, 0.462, 4.266],
    rawSize: [0.695, 1.775, 0.75],
    scale: 1.02,
    frontYaw: Math.PI,
    interactiveKind: 'note',
    accentColor: '#8b5cf6',
  },
  {
    id: 'shop_counter',
    meshIndex: 39,
    name: 'Balcão de Loja em L',
    category: 'Decoração & Lazer',
    rawCtr: [-3.762, 1.188, 3.587],
    rawSize: [2.047, 2.463, 1.464],
    scale: 0.95,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#b0988a',
  },
  {
    id: 'low_shelf_white',
    meshIndex: 40,
    name: 'Rack Baixo com Nichos',
    category: 'Sala & Sofás',
    rawCtr: [3.327, -0.038, -3.442],
    rawSize: [1.305, 0.585, 0.347],
    scale: 1.15,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#e2e8f0',
  },
  {
    id: 'locker_gray',
    meshIndex: 41,
    name: 'Armário Duplo Cinza',
    category: 'Quartos',
    rawCtr: [3.967, 0.621, 1.931],
    rawSize: [0.758, 1.399, 0.365],
    scale: 1.2,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#94a3b8',
  },
  {
    id: 'lamp_tripod',
    meshIndex: 42,
    name: 'Luminária de Chão Tripé',
    category: 'Decoração & Lazer',
    rawCtr: [-2.576, 0.596, 0.417],
    rawSize: [0.586, 1.551, 0.57],
    scale: 1.05,
    frontYaw: 0,
    interactiveKind: 'lamp',
    accentColor: '#fde68a',
  },
  {
    id: 'lamp_floor',
    meshIndex: 43,
    name: 'Abajur de Chão Laranja',
    category: 'Decoração & Lazer',
    rawCtr: [-1.844, 0.558, 0.473],
    rawSize: [0.523, 1.51, 0.523],
    scale: 1.05,
    frontYaw: 0,
    interactiveKind: 'lamp',
    accentColor: '#fb923c',
  },
  {
    id: 'potted_plant',
    meshIndex: 44,
    name: 'Planta em Vaso',
    category: 'Decoração & Lazer',
    rawCtr: [-2.673, 0.627, -3.824],
    rawSize: [0.573, 1.361, 0.689],
    scale: 1.12,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#22c55e',
  },
  {
    id: 'pool_table',
    meshIndex: 45,
    name: 'Mesa de Sinuca',
    category: 'Decoração & Lazer',
    rawCtr: [-0.316, 0.179, 3.815],
    rawSize: [1.986, 0.546, 1.168],
    scale: 1.1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#16a34a',
  },
  {
    id: 'easel',
    meshIndex: 46,
    name: 'Cavalete de Pintura',
    category: 'Decoração & Lazer',
    rawCtr: [2.717, 0.543, 2.007],
    rawSize: [0.962, 2.3, 0.571],
    scale: 0.85,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#d6c3b3',
  },
  {
    id: 'computer_desk',
    meshIndex: 47,
    name: 'Mesa com Computador',
    category: 'Mesas & Cadeiras',
    rawCtr: [1.635, 0.404, 3.797],
    rawSize: [1.327, 1.024, 0.555],
    scale: 1.1,
    frontYaw: 0,
    interactiveKind: 'note',
    accentColor: '#e2e8f0',
  },
  {
    id: 'grand_piano',
    meshIndex: 48,
    name: 'Piano de Cauda',
    category: 'Decoração & Lazer',
    rawCtr: [3.748, 0.482, 3.55],
    rawSize: [1.404, 1.447, 2.089],
    scale: 1.0,
    frontYaw: 0,
    interactiveKind: 'note',
    accentColor: '#334155',
  },
  {
    id: 'speaker_box',
    meshIndex: 49,
    name: 'Caixa de Som',
    category: 'Decoração & Lazer',
    rawCtr: [-3.103, 0.166, -3.935],
    rawSize: [0.265, 0.443, 0.298],
    scale: 1.65,
    frontYaw: 0,
    interactiveKind: 'note',
    accentColor: '#64748b',
  },
  {
    id: 'park_bench',
    meshIndex: 50,
    name: 'Banco de Praça / Jardim',
    category: 'Decoração & Lazer',
    rawCtr: [3.388, 0.115, -4.435],
    rawSize: [1.573, 0.884, 0.675],
    scale: 1.24,
    frontYaw: Math.PI,
    interactiveKind: 'wood',
    seat: {
      kind: 'sit',
      eyeOffsetY: 1.08,
      forwardOffset: 0.1,
      label: 'Sentado no banco',
      spots: [
        { x: -0.6, z: 0.1 },
        { x: 0, z: 0.1 },
        { x: 0.6, z: 0.1 },
      ],
    },
    accentColor: '#f59e0b',
  },
  {
    id: 'water_cooler',
    meshIndex: 51,
    name: 'Bebedouro de Água',
    category: 'Cozinha & Banho',
    rawCtr: [-3.656, 0.41, -4.05],
    rawSize: [0.259, 1.032, 0.26],
    scale: 1.38,
    frontYaw: 0,
    interactiveKind: 'water',
    accentColor: '#38bdf8',
  },
  // =========================================================================
  // SMART TVs, PAINÉIS, RACK, SOUNDBAR & CONSOLE (Procedurais em alta def.)
  // =========================================================================
  {
    id: 'tv_home_theater',
    meshIndex: -1,
    name: 'Painel Ripado + Smart TV 75"',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [2.24, 1.28, 0.3],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'tv',
    accentColor: '#b47b49',
    isProcedural: true,
    hasScreen: true,
    screenLocal: { w: 1.54, h: 0.86, y: 1.15, z: 0.044 },
    hasLed: true,
    ledLocal: { w: 2.14, h: 1.18, yCenter: 1.12, z: -0.135 },
  },
  {
    id: 'rack_som_sony_conjunto',
    meshIndex: -1,
    name: 'Rack Retrô c/ Som SONY (Conjunto TV 75")',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [2.56, 1.06, 0.56],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#aa7648',
    isProcedural: true,
  },
  {
    id: 'tv_panel_ripado',
    meshIndex: -1,
    name: 'Painel Ripado c/ Prateleira',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [2.22, 1.28, 0.3],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'panel',
    accentColor: '#a87042',
    isProcedural: true,
    hasLed: true,
    ledLocal: { w: 2.12, h: 1.18, yCenter: 1.11, z: -0.145 },
  },
  {
    id: 'tv_panel_marmore',
    meshIndex: -1,
    name: 'Painel Mármore & LED',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [2.24, 1.76, 0.4],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'panel',
    accentColor: '#e2e8f0',
    isProcedural: true,
    hasLed: true,
    ledLocal: { w: 2.14, h: 1.18, yCenter: 1.11, z: -0.145 },
  },
  {
    id: 'tv_panel_suspenso',
    meshIndex: -1,
    name: 'Painel Suspenso Minimalista',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [1.94, 1.24, 0.3],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'panel',
    accentColor: '#f1f5f9',
    isProcedural: true,
    wallMountable: true,
    hasLed: true,
    ledLocal: { w: 1.86, h: 1.06, yCenter: 0.72, z: -0.118 },
  },
  {
    id: 'smart_tv_75',
    meshIndex: -1,
    name: 'Smart TV 75" Cinema 4K',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [1.72, 0.98, 0.09],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'tv',
    accentColor: '#38bdf8',
    isProcedural: true,
    wallMountable: true,
    hasScreen: true,
    screenLocal: { w: 1.65, h: 0.905, y: 0.495, z: 0.046 },
  },
  {
    id: 'smart_tv_55',
    meshIndex: -1,
    name: 'Smart TV 55" 4K',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [1.46, 0.86, 0.09],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'tv',
    accentColor: '#0ea5e9',
    isProcedural: true,
    wallMountable: true,
    hasScreen: true,
    screenLocal: { w: 1.39, h: 0.785, y: 0.435, z: 0.045 },
  },
  {
    id: 'smart_tv_stand_50',
    meshIndex: -1,
    name: 'Smart TV 50" c/ Pé',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [1.3, 0.84, 0.28],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'tv',
    accentColor: '#60a5fa',
    isProcedural: true,
    tabletop: true,
    hasScreen: true,
    screenLocal: { w: 1.24, h: 0.7, y: 0.48, z: 0.036 },
  },
  {
    id: 'tv_rack_moderno',
    meshIndex: -1,
    name: 'Rack de TV Baixo',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [1.92, 0.48, 0.4],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#7c5333',
    isProcedural: true,
  },
  {
    id: 'soundbar_pro',
    meshIndex: -1,
    name: 'Soundbar + Subwoofer',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [1.18, 0.36, 0.26],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'note',
    accentColor: '#1e293b',
    isProcedural: true,
    tabletop: true,
  },
  {
    id: 'game_console',
    meshIndex: -1,
    name: 'Console Next-Gen',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [0.38, 0.32, 0.24],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#e2e8f0',
    isProcedural: true,
    tabletop: true,
  },
  {
    id: 'red_kitchen_set',
    meshIndex: -1,
    name: 'Armário + Geladeira (5 blocos)',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [5.0, 2.28, 0.68],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#b23644',
    isProcedural: true,
  },
  {
    id: 'stove_gas_set',
    meshIndex: -1,
    name: 'Fogão + Botijão de Gás',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [1.1, 1.46, 0.62],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#f1f4f8',
    isProcedural: true,
  },
  {
    id: 'pc_gamer_setup',
    meshIndex: -1,
    name: 'PC Gamer + Mesa (2 blocos)',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [2.0, 1.32, 0.56],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'tv',
    accentColor: '#4ade80',
    isProcedural: true,
  },
  {
    id: 'granite_dining_table',
    meshIndex: -1,
    name: 'Mesa de Granito Cinza',
    category: 'Mesas & Cadeiras',
    rawCtr: [0, 0, 0],
    rawSize: [0.9, 0.75, 0.9],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#9ca3af',
    isProcedural: true,
  },
  {
    id: 'white_tubular_chair',
    meshIndex: -1,
    name: 'Cadeira Tubular Branca (Xadrez)',
    category: 'Mesas & Cadeiras',
    rawCtr: [0, 0, 0],
    rawSize: [0.42, 0.89, 0.44],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.05, forwardOffset: 0.08, label: 'Sentado na cadeira' },
    accentColor: '#e5e7eb',
    isProcedural: true,
  },
  // =========================================================================
  // CANTINHO DO MICRO-ONDAS SONETTO (Conjunto completo + peças separadas)
  // =========================================================================
  {
    id: 'sonetto_kitchen_set',
    meshIndex: -1,
    name: 'Conjunto Armário + Micro-ondas Sonetto',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [1.0, 1.95, 0.54],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#94a3b8',
    isProcedural: true,
  },
  {
    id: 'rolling_cart_white',
    meshIndex: -1,
    name: 'Carrinho Organizador 4 Andares',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.5, 1.01, 0.35],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#f1f5f9',
    isProcedural: true,
  },
  {
    id: 'microwave_cabinet_white',
    meshIndex: -1,
    name: 'Armário Fruteira (Porta + 2 Cestos)',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [1.0, 1.18, 0.54],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#f8fafc',
    isProcedural: true,
  },
  {
    id: 'sonetto_microwave',
    meshIndex: -1,
    name: 'Micro-ondas Espelhado Sonetto',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.82, 0.46, 0.51],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#94a3b8',
    isProcedural: true,
    tabletop: true,
  },
  {
    id: 'mondial_coffee_maker',
    meshIndex: -1,
    name: 'Cafeteira Elétrica Mondial',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.33, 0.42, 0.28],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#1f2937',
    isProcedural: true,
    tabletop: true,
  },
  {
    id: 'white_slot_organizer',
    meshIndex: -1,
    name: 'Organizador Branco Vazado',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.17, 0.32, 0.35],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#f1f5f9',
    isProcedural: true,
    tabletop: true,
  },
  {
    id: 'red_tupperware_stack',
    meshIndex: -1,
    name: 'Pilha de 3 Potes Herméticos',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.22, 0.27, 0.19],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#b4343b',
    isProcedural: true,
    tabletop: true,
  },
  {
    id: 'rose_basket_vase',
    meshIndex: -1,
    name: 'Vasinho Trançado c/ Rosas',
    category: 'Decoração & Lazer',
    rawCtr: [0, 0, 0],
    rawSize: [0.28, 0.31, 0.28],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#be123c',
    isProcedural: true,
    tabletop: true,
  },
  // =========================================================================
  // ÁREA DE SERVIÇO (Tanquinho Wanke + Banquinho c/ Caixa de Ferramentas)
  // =========================================================================
  {
    id: 'wanke_washer',
    meshIndex: -1,
    name: 'Tanquinho Máquina de Lavar Wanke',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.62, 1.0, 0.58],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#e2e8f0',
    isProcedural: true,
  },
  {
    id: 'tool_stool_box',
    meshIndex: -1,
    name: 'Banquinho c/ Caixa de Ferramentas',
    category: 'Decoração & Lazer',
    rawCtr: [0, 0, 0],
    rawSize: [0.46, 0.78, 0.4],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#eab308',
    isProcedural: true,
  },
  // =========================================================================
  // PET (Gaiola de Aço c/ Teto/Base Azul e Papagaio Verde Vivo)
  // =========================================================================
  {
    id: 'parrot_cage',
    meshIndex: -1,
    name: 'Gaiola c/ Papagaio Verde',
    category: 'Decoração & Lazer',
    rawCtr: [0, 0, 0],
    rawSize: [0.56, 1.7, 0.56],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'note',
    accentColor: '#22c55e',
    isProcedural: true,
  },
  // =========================================================================
  // FRUTEIRA DE GRANITO C/ PLÁSTICO REALISTA, COCA-COLA & OVOMALTINE
  // =========================================================================
  {
    id: 'fruteira_granito_plastico',
    meshIndex: -1,
    name: 'Fruteira Granito c/ Capa Plástica',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.52, 1.14, 0.42],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#94a3b8',
    isProcedural: true,
  },
  // =========================================================================
  // PIA COMPLETA DE COZINHA (5 BLOCOS) C/ PANELEIRO, TORNEIRA & LAVA-LOUÇA
  // =========================================================================
  {
    id: 'pia_cozinha_5_blocos',
    meshIndex: -1,
    name: 'Pia + Paneleiro Completo (5 blocos)',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [5.0, 2.38, 0.96],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'water',
    accentColor: '#6b4226',
    isProcedural: true,
  },
  // =========================================================================
  // CONJUNTO MESA DE MÁRMORE PRETO + 4 CADEIRAS TUBULARES FLORAIS (SEPARADAS!)
  // =========================================================================
  {
    id: 'conjunto_mesa_marmore_4c',
    meshIndex: -1,
    name: 'Conjunto Mesa Mármore + 4 Cadeiras',
    category: 'Mesas & Cadeiras',
    rawCtr: [0, 0, 0],
    rawSize: [1.86, 1.07, 1.34],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#334155',
    isProcedural: true,
  },
  {
    id: 'mesa_marmore_preto',
    meshIndex: -1,
    name: 'Mesa de Mármore Preto (4 Pés Brancos)',
    category: 'Mesas & Cadeiras',
    rawCtr: [0, 0, 0],
    rawSize: [1.48, 1.07, 0.96],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#1f2937',
    isProcedural: true,
  },
  {
    id: 'cadeira_floral_branca',
    meshIndex: -1,
    name: 'Cadeira Tubular Branca Floral',
    category: 'Mesas & Cadeiras',
    rawCtr: [0, 0, 0],
    rawSize: [0.42, 0.91, 0.44],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    seat: { kind: 'sit', eyeOffsetY: 1.05, forwardOffset: 0.08, label: 'Sentado na cadeira floral' },
    accentColor: '#e5e7eb',
    isProcedural: true,
  },
  // =========================================================================
  // RACK / PAINEL DE TV (3 BLOCOS, ALTO E FUNDO) C/ BAGUNÇA COMPLETA
  // =========================================================================
  {
    id: 'rack_tv_bagunca_3b',
    meshIndex: -1,
    name: 'Rack de TV c/ Bagunça (3 blocos)',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [3.0, 2.52, 0.88],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#6e6253',
    isProcedural: true,
  },
  // =========================================================================
  // PRATELEIRA DE PAREDE C/ PAPAI NOEL & RACK DE CHÃO VERDE C/ BAGUNÇA
  // =========================================================================
  {
    id: 'prateleira_canto_papai_noel',
    meshIndex: -1,
    name: 'Prateleira de Parede c/ Papai Noel',
    category: 'Decoração & Lazer',
    rawCtr: [0, 0, 0],
    rawSize: [1.46, 0.68, 0.34],
    scale: 1,
    frontYaw: 0,
    wallMountable: true,
    interactiveKind: 'wood',
    accentColor: '#8b8a84',
    isProcedural: true,
  },
  {
    id: 'rack_chao_bagunca',
    meshIndex: -1,
    name: 'Rack de Chão Verde c/ Bagunça',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [1.62, 0.90, 0.82],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#7b9c80',
    isProcedural: true,
  },
  // =========================================================================
  // SOFÁ COM CAPA BEGE + TRAVESSEIRO VERDE (LIMPO, SEM BAGUNÇA!)
  // =========================================================================
  {
    id: 'sofa_capa_bege_verde',
    meshIndex: -1,
    name: 'Sofá Capa Bege c/ Travesseiro Verde',
    category: 'Sala & Sofás',
    rawCtr: [0, 0, 0],
    rawSize: [2.18, 0.88, 0.94],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    seat: {
      kind: 'sit',
      eyeOffsetY: 1.08,
      forwardOffset: 0.14,
      label: 'Sentado no sofá bege',
      spots: [
        { x: -0.58, z: 0.14 },
        { x: 0, z: 0.14 },
        { x: 0.58, z: 0.14 },
      ],
    },
    accentColor: '#c8baa3',
    isProcedural: true,
  },
  // =========================================================================
  // CADEIRA DE BALANÇO DE FIBRA SINTÉTICA MARROM C/ BASE DE AÇO
  // =========================================================================
  {
    id: 'cadeira_balanco_fibra',
    meshIndex: -1,
    name: 'Cadeira de Balanço de Fibra',
    category: 'Mesas & Cadeiras',
    rawCtr: [0, 0, 0],
    rawSize: [0.62, 1.12, 0.78],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    seat: {
      kind: 'sit',
      eyeOffsetY: 1.06,
      forwardOffset: 0.08,
      label: 'Balançando na cadeira de fibra',
    },
    accentColor: '#8b664b',
    isProcedural: true,
  },
  // =========================================================================
  // CAMA BOX CASAL PRETA C/ LISTRAS BRANCAS (4 BLOCOS · 2 PESSOAS DEITAM!)
  // =========================================================================
  {
    id: 'cama_box_preta_4b',
    meshIndex: -1,
    name: 'Cama Box Casal Preta (4 blocos)',
    category: 'Quartos',
    rawCtr: [0, 0, 0],
    rawSize: [2.0, 0.78, 2.0],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    seat: {
      kind: 'lie',
      eyeOffsetY: 0.88,
      forwardOffset: 0.1,
      label: 'Deitado na cama box',
      spots: [
        { x: -0.48, z: 0.08 },
        { x: 0.48, z: 0.08 },
      ],
    },
    accentColor: '#141518',
    isProcedural: true,
  },
  // =========================================================================
  // GUARDA-ROUPA TABACO (3 PORTAS, 1 GAVETA PEQUENA + 1 GRANDE)
  // =========================================================================
  {
    id: 'guarda_roupa_tabaco_3b',
    meshIndex: -1,
    name: 'Guarda-Roupa Tabaco 3 Portas',
    category: 'Quartos',
    rawCtr: [0, 0, 0],
    rawSize: [2.18, 1.92, 0.84],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#4c4237',
    isProcedural: true,
  },
  // =========================================================================
  // VENTILADOR DE COLUNA PRETO ARNO (1.5 BLOCOS · GIRA E FUNCIONA!)
  // =========================================================================
  {
    id: 'ventilador_coluna_arno',
    meshIndex: -1,
    name: 'Ventilador de Coluna ARNO',
    category: 'Sala & Sofás',
    rawCtr: [0, 0, 0],
    rawSize: [0.62, 1.5, 0.56],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#1f232b',
    isProcedural: true,
  },
  // =========================================================================
  // JARRO DE DECORAÇÃO BRANCO COM GIRASSÓIS E FOLHAGENS (1,26m)
  // =========================================================================
  {
    id: 'jarro_girassol_decoracao',
    meshIndex: -1,
    name: 'Jarro Branco c/ Girassóis (1,26m)',
    category: 'Decoração & Lazer',
    rawCtr: [0, 0, 0],
    rawSize: [0.62, 1.26, 0.56],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#f59e0b',
    isProcedural: true,
  },
  // =========================================================================
  // VENTILADOR DE MESA ARNO (PODE COLOCAR EM CIMA DE CADEIRA, MESA, RACK!)
  // =========================================================================
  {
    id: 'ventilador_mesa_arno',
    meshIndex: -1,
    name: 'Ventilador de Mesa ARNO',
    category: 'Sala & Sofás',
    rawCtr: [0, 0, 0],
    rawSize: [0.4, 0.56, 0.3],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#1f232b',
    isProcedural: true,
    tabletop: true,
  },
  // =========================================================================
  // GRADE DE FERRO C/ PORTÃO CENTRAL 1 BLOCO (2,85m — QUASE 3 BLOCOS)
  // =========================================================================
  {
    id: 'grade_ferro_portao',
    meshIndex: -1,
    name: 'Grade de Ferro c/ Portão (2,85m)',
    category: 'Decoração & Lazer',
    rawCtr: [0, 0, 0],
    rawSize: [2.85, 2.16, 0.06],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#1c2023',
    isProcedural: true,
  },
];

export const FURNITURE_BY_ID: Record<string, FurnitureDefinition> = Object.fromEntries(
  FURNITURE_CATALOG.map((item) => [item.id, item])
);

const DEG90 = Math.PI / 2;

/**
 * Curated interior & plaza furniture layout organized cleanly inside every house and shop.
 * All coordinates respect wall thickness (0.24m), ceramic floor height (6.082 / 10.082),
 * doorways, stairwells, and existing interactive blocks.
 */
export function getDefaultTownFurniture(): PlacedFurniture[] {
  const F = 6.082; // ground floor ceramic top
  const F2 = 10.082; // second floor ceramic top
  const G = 6.0; // cobblestone / plaza ground top

  const items: Omit<PlacedFurniture, 'isTownDefault'>[] = [
    // =========================================================================
    // CASA 1 — Residência Clássica Tijolo & Creme (x: -10.76..-3.24, z: -20.76..-15.24)
    // Door at (-7, 6, -15) facing +Z
    // =========================================================================
    { uid: 'def_c1_sofa', furnitureId: 'sofa_beige', x: -10.02, y: F, z: -17.4, yaw: DEG90 },
    { uid: 'def_c1_pouf', furnitureId: 'pouf_round', x: -8.6, y: F, z: -17.4, yaw: 0 },
    { uid: 'def_c1_pc', furnitureId: 'computer_desk', x: -7.0, y: F, z: -20.1, yaw: 0 },
    { uid: 'def_c1_chair', furnitureId: 'chair_office_beige', x: -7.0, y: F, z: -19.2, yaw: Math.PI },
    { uid: 'def_c1_bed', furnitureId: 'bed_single', x: -4.3, y: F, z: -17.3, yaw: -DEG90 },
    { uid: 'def_c1_lamp', furnitureId: 'lamp_tripod', x: -3.8, y: F, z: -15.8, yaw: 0 },
    { uid: 'def_c1_plant', furnitureId: 'potted_plant', x: -10.1, y: F, z: -15.8, yaw: 0 },

    // =========================================================================
    // CASA 4 — Residência Ardósia & Tijolos (x: 3.24..10.76, z: -20.76..-15.24)
    // Door at (7, 6, -15) facing +Z
    // =========================================================================
    { uid: 'def_c4_sofa', furnitureId: 'sofa_dark_wide', x: 7.4, y: F, z: -19.95, yaw: 0 },
    { uid: 'def_c4_pouf', furnitureId: 'pouf_round', x: 7.4, y: F, z: -18.7, yaw: 0 },
    { uid: 'def_c4_bed', furnitureId: 'bed_coral_double', x: 4.3, y: F, z: -17.4, yaw: DEG90 },
    { uid: 'def_c4_fridge', furnitureId: 'fridge', x: 10.2, y: F, z: -18.7, yaw: -DEG90 },
    { uid: 'def_c4_stove', furnitureId: 'stove', x: 10.2, y: F, z: -17.7, yaw: -DEG90 },
    { uid: 'def_c4_lamp', furnitureId: 'lamp_floor', x: 10.2, y: F, z: -15.8, yaw: 0 },
    { uid: 'def_c4_plant', furnitureId: 'potted_plant', x: 3.9, y: F, z: -15.8, yaw: 0 },

    // =========================================================================
    // CASA 2 — Sobrado Moderno Azul & Branco (x: -20.76..-15.24, z: -5.76..3.76)
    // Ground Door at (-15, 6, -1) facing +X; Staircase along z = -5
    // =========================================================================
    { uid: 'def_c2_fridge', furnitureId: 'fridge', x: -20.2, y: F, z: 1.0, yaw: DEG90 },
    { uid: 'def_c2_stove', furnitureId: 'stove', x: -20.2, y: F, z: 0.1, yaw: DEG90 },
    { uid: 'def_c2_table', furnitureId: 'table_white', x: -17.3, y: F, z: 2.0, yaw: DEG90 },
    { uid: 'def_c2_chair1', furnitureId: 'chair_gray', x: -18.2, y: F, z: 2.0, yaw: DEG90 },
    { uid: 'def_c2_chair2', furnitureId: 'chair_gray', x: -16.4, y: F, z: 2.0, yaw: -DEG90 },
    { uid: 'def_c2_sofa', furnitureId: 'sofa_gray', x: -19.95, y: F, z: -2.2, yaw: DEG90 },
    { uid: 'def_c2_rack', furnitureId: 'low_shelf_white', x: -16.0, y: F, z: -2.8, yaw: -DEG90 },
    { uid: 'def_c2_plant', furnitureId: 'potted_plant', x: -16.0, y: F, z: 3.2, yaw: 0 },
    { uid: 'def_c2_lamp', furnitureId: 'lamp_tripod', x: -20.2, y: F, z: -3.7, yaw: 0 },

    // Sobrado 2º Andar (y = 10.082) — Balcony door at (-15, 10, -1), stairs clear at z = -5
    { uid: 'def_c2_bed2', furnitureId: 'bed_coral_double', x: -19.6, y: F2, z: 1.4, yaw: DEG90 },
    { uid: 'def_c2_wardrobe', furnitureId: 'wardrobe_brown', x: -20.3, y: F2, z: -0.4, yaw: DEG90 },
    { uid: 'def_c2_pc2', furnitureId: 'computer_desk', x: -17.0, y: F2, z: 3.1, yaw: Math.PI },
    { uid: 'def_c2_gchair', furnitureId: 'chair_office_black', x: -17.0, y: F2, z: 2.2, yaw: 0 },
    { uid: 'def_c2_toilet', furnitureId: 'toilet', x: -20.2, y: F2, z: -2.1, yaw: DEG90 },
    { uid: 'def_c2_washer', furnitureId: 'washer', x: -20.2, y: F2, z: -3.1, yaw: DEG90 },
    { uid: 'def_c2_tub', furnitureId: 'bathtub', x: -17.4, y: F2, z: -3.5, yaw: 0 },

    // =========================================================================
    // LOJINHA 1 — Padaria & Café da Vila (x: -9.76..-2.24, z: 14.24..19.76)
    // Door at (-6, 6, 14) facing -Z; counter slabs at z = 17, x = -8..-4
    // =========================================================================
    { uid: 'def_l1_fridge', furnitureId: 'fridge', x: -2.8, y: F, z: 18.2, yaw: -DEG90 },
    { uid: 'def_l1_cooler', furnitureId: 'water_cooler', x: -2.8, y: F, z: 14.8, yaw: -DEG90 },
    { uid: 'def_l1_table1', furnitureId: 'table_round', x: -8.0, y: F, z: 15.85, yaw: 0 },
    { uid: 'def_l1_stool1', furnitureId: 'bar_stool', x: -9.05, y: F, z: 15.85, yaw: DEG90 },
    { uid: 'def_l1_stool2', furnitureId: 'bar_stool', x: -6.95, y: F, z: 15.85, yaw: -DEG90 },
    { uid: 'def_l1_table2', furnitureId: 'table_round', x: -4.4, y: F, z: 15.8, yaw: 0 },
    { uid: 'def_l1_stool3', furnitureId: 'bar_stool', x: -3.35, y: F, z: 15.8, yaw: -DEG90 },
    { uid: 'def_l1_plant', furnitureId: 'potted_plant', x: -9.3, y: F, z: 14.7, yaw: 0 },
    // Café patio outside
    { uid: 'def_l1_bench', furnitureId: 'park_bench', x: -8.4, y: G, z: 11.4, yaw: Math.PI },
    { uid: 'def_l1_plant_ext', furnitureId: 'potted_plant', x: -2.8, y: G, z: 13.4, yaw: 0 },

    // =========================================================================
    // CASA 3 — Casinha de Tijolo com Cimento (x: 2.24..9.76, z: 14.24..19.76)
    // Door at (6, 6, 14) facing -Z
    // =========================================================================
    { uid: 'def_c3_bunk', furnitureId: 'bunk_bed', x: 5.1, y: F, z: 18.9, yaw: Math.PI },
    { uid: 'def_c3_desk', furnitureId: 'desk_classic', x: 3.1, y: F, z: 16.6, yaw: DEG90 },
    { uid: 'def_c3_dchair', furnitureId: 'chair_wood', x: 3.9, y: F, z: 16.6, yaw: -DEG90 },
    { uid: 'def_c3_arm', furnitureId: 'armchair_orange', x: 8.6, y: F, z: 18.7, yaw: -DEG90 },
    { uid: 'def_c3_lamp', furnitureId: 'lamp_floor', x: 9.1, y: F, z: 15.0, yaw: 0 },
    { uid: 'def_c3_bin', furnitureId: 'trash_bin', x: 8.6, y: F, z: 16.0, yaw: 0 },
    { uid: 'def_c3_plant', furnitureId: 'potted_plant', x: 3.0, y: F, z: 14.8, yaw: 0 },

    // =========================================================================
    // LOJINHA 2 — Mercadinho & Ferragem (x: 14.24..19.76, z: -3.76..3.76)
    // Door at (14, 6, 0) facing -X
    // =========================================================================
    { uid: 'def_l2_shelf', furnitureId: 'bookshelf_classic', x: 19.45, y: F, z: -0.2, yaw: -DEG90 },
    { uid: 'def_l2_rack', furnitureId: 'low_shelf_white', x: 17.5, y: F, z: -3.1, yaw: 0 },
    { uid: 'def_l2_arcade', furnitureId: 'arcade_machine', x: 15.2, y: F, z: -2.8, yaw: 0 },
    { uid: 'def_l2_cooler', furnitureId: 'water_cooler', x: 15.0, y: F, z: 2.8, yaw: DEG90 },
    { uid: 'def_l2_plant', furnitureId: 'potted_plant', x: 15.0, y: F, z: -1.6, yaw: 0 },

    // =========================================================================
    // PRAÇA CENTRAL — Bancos de Praça acolhedores perto do monumento
    // =========================================================================
    { uid: 'def_plaza_bench_s', furnitureId: 'park_bench', x: 0.5, y: G, z: -3.5, yaw: 0 },
    { uid: 'def_plaza_bench_n', furnitureId: 'park_bench', x: 0.5, y: G, z: 4.5, yaw: Math.PI },
  ];

  return items.map((item) => ({ ...item, isTownDefault: true }));
}

export function loadFurnitureSave(): FurnitureSaveData {
  try {
    const raw = localStorage.getItem(FURNITURE_STORAGE_KEY);
    if (!raw) {
      return { placed: [], removedDefaults: [] };
    }
    const parsed = JSON.parse(raw) as Partial<FurnitureSaveData>;
    const placed: PlacedFurniture[] = Array.isArray(parsed.placed)
      ? parsed.placed.filter(
          (p): p is PlacedFurniture =>
            Boolean(p) &&
            typeof p.uid === 'string' &&
            typeof p.furnitureId === 'string' &&
            p.furnitureId in FURNITURE_BY_ID &&
            typeof p.x === 'number' &&
            typeof p.y === 'number' &&
            typeof p.z === 'number' &&
            typeof p.yaw === 'number'
        )
      : [];
    const removedDefaults: string[] = Array.isArray(parsed.removedDefaults)
      ? parsed.removedDefaults.filter((id): id is string => typeof id === 'string')
      : [];
    return { placed, removedDefaults };
  } catch {
    return { placed: [], removedDefaults: [] };
  }
}

export function saveFurnitureSave(data: FurnitureSaveData): void {
  try {
    localStorage.setItem(FURNITURE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearFurnitureSave(): void {
  try {
    localStorage.removeItem(FURNITURE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

const MEDIA_STORAGE_KEY = 'blococraft_media_v1';

export function loadMediaStates(): Record<string, MediaInstanceState> {
  try {
    const raw = localStorage.getItem(MEDIA_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<MediaInstanceState>>;
    const out: Record<string, MediaInstanceState> = {};
    for (const [uid, st] of Object.entries(parsed)) {
      if (!st || typeof st !== 'object') continue;
      const led: TvLedMode =
        st.ledMode === 'warm' || st.ledMode === 'cool' || st.ledMode === 'purple' ? st.ledMode : 'off';
      out[uid] = {
        tvOn: Boolean(st.tvOn),
        channel:
          typeof st.channel === 'number'
            ? ((Math.floor(st.channel) % TV_CHANNELS.length) + TV_CHANNELS.length) % TV_CHANNELS.length
            : 0,
        volume: typeof st.volume === 'number' ? Math.max(0, Math.min(100, Math.round(st.volume))) : 60,
        ledMode: led,
        youtubeId:
          typeof st.youtubeId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(st.youtubeId)
            ? st.youtubeId
            : undefined,
        youtubeTitle:
          typeof st.youtubeTitle === 'string' ? st.youtubeTitle.slice(0, 140) : undefined,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveMediaStates(states: Record<string, MediaInstanceState>): void {
  try {
    localStorage.setItem(MEDIA_STORAGE_KEY, JSON.stringify(states));
  } catch {
    // ignore
  }
}

export function clearMediaStates(): void {
  try {
    localStorage.removeItem(MEDIA_STORAGE_KEY);
  } catch {
    // ignore
  }
}
