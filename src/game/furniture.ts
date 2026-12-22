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
  { id: 6, short: 'CH 14', name: 'Canal 14 • Plantão', glowHex: '#ef4444' },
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
 * Custom high-detail procedural furniture catalog (43 items).
 * Front orientation calibrated so yaw = 0 faces +Z (North), yaw = PI/2 faces +X (East),
 * yaw = PI faces -Z (South), yaw = -PI/2 faces -X (West).
 */
export const FURNITURE_CATALOG: FurnitureDefinition[] = [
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
  // CAMA BOX CASAL CAPITONÊ BRANCA (4 BLOCOS · TEXTURA BÁSICA · 2 LUGARES)
  // =========================================================================
  {
    id: 'cama_box_capitone_branca',
    meshIndex: -1,
    name: 'Cama Box Casal Capitonê (Branca)',
    category: 'Quartos',
    rawCtr: [0, 0, 0],
    rawSize: [2.02, 1.16, 2.02],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    seat: {
      kind: 'lie',
      eyeOffsetY: 0.92,
      forwardOffset: 0.12,
      label: 'Deitado na cama box capitonê',
      spots: [
        { x: -0.48, z: 0.1 },
        { x: 0.48, z: 0.1 },
      ],
    },
    accentColor: '#e3dcd3',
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
  // =========================================================================
  // ROTEADOR WI-FI BRISANET FIBRA (MESA OU PAREDE)
  // =========================================================================
  {
    id: 'wifi_brisanet',
    meshIndex: -1,
    name: 'Roteador Wi-Fi Brisanet Fibra',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [0.44, 0.3, 0.24],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#f97316',
    isProcedural: true,
    wallMountable: true,
    tabletop: true,
  },
  // =========================================================================
  // ROTEADOR WI-FI BRISANET PRETO (PAREDE + CAIXINHA DE FIBRA ÓPTICA)
  // =========================================================================
  {
    id: 'wifi_brisanet_preto',
    meshIndex: -1,
    name: 'Wi-Fi Brisanet Preto (Parede)',
    category: 'TV & Painéis',
    rawCtr: [0, 0, 0],
    rawSize: [0.36, 0.68, 0.08],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'appliance',
    accentColor: '#181c23',
    isProcedural: true,
    wallMountable: true,
  },
  // =========================================================================
  // CORTINA CINZA VOILE (AUTO-AJUSTE P/ PORTAS E VÃOS · PADRÃO 2,5×3m)
  // =========================================================================
  {
    id: 'cortina_cinza_3x25',
    meshIndex: -1,
    name: 'Cortina Cinza Voile (Auto / 2,5×3m)',
    category: 'Decoração & Lazer',
    rawCtr: [0, 0, 0],
    rawSize: [2.5, 3.0, 0.08],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#c4c3c1',
    isProcedural: true,
  },
  // =========================================================================
  // PRATELEIRA DE PAREDE 2 BLOCOS (C/ PELÚCIA, SACO AZUL, TECLADOS, ETC.)
  // =========================================================================
  {
    id: 'prateleira_parede_2b',
    meshIndex: -1,
    name: 'Prateleira de Parede Cheia (2 Blocos)',
    category: 'Decoração & Lazer',
    rawCtr: [0, 0, 0],
    rawSize: [2.0, 0.88, 0.36],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#2563eb',
    isProcedural: true,
    wallMountable: true,
  },
  // =========================================================================
  // BANHEIRO REAL COMPLETO (TODOS OS ITENS SEPARADOS!)
  // =========================================================================
  {
    id: 'privada_branca_banheiro',
    meshIndex: -1,
    name: 'Privada Branca c/ Caixa Acoplada',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.42, 0.84, 0.62],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'water',
    seat: {
      kind: 'toilet',
      eyeOffsetY: 1.06,
      forwardOffset: 0.14,
      label: 'Usar a Privada',
    },
    accentColor: '#f8fafc',
    isProcedural: true,
  },
  {
    id: 'pia_marmore_preto_inox',
    meshIndex: -1,
    name: 'Pia Mármore Preto c/ Cuba Inox',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [1.0, 0.82, 0.48],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'water',
    accentColor: '#181c22',
    isProcedural: true,
    wallMountable: true,
  },
  {
    id: 'lixeira_banheiro_cinza',
    meshIndex: -1,
    name: 'Lixeira Banheiro Cinza (Saco Azul)',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.3, 0.34, 0.3],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#2563eb',
    isProcedural: true,
  },
  {
    id: 'suporte_papel_higienico',
    meshIndex: -1,
    name: 'Suporte Papel Higiênico (Parede)',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.16, 0.24, 0.16],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'wood',
    accentColor: '#e2e8f0',
    isProcedural: true,
    wallMountable: true,
  },
  {
    id: 'escova_sanitaria_verde',
    meshIndex: -1,
    name: 'Escova Sanitária Azul-Claro',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.15, 0.44, 0.15],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#99c2c6',
    isProcedural: true,
  },
  {
    id: 'kit_shampoo_verde_banho',
    meshIndex: -1,
    name: 'Shampoos Verde-Água (2 Frascos)',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.24, 0.28, 0.09],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#7dd3b0',
    isProcedural: true,
    tabletop: true,
  },
  {
    id: 'kit_shampoo_roxo_banho',
    meshIndex: -1,
    name: 'Kit Shampoos Roxos (3 Frascos)',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.28, 0.26, 0.09],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#a855f7',
    isProcedural: true,
    tabletop: true,
  },
  {
    id: 'saboneteira_pasta_banho',
    meshIndex: -1,
    name: 'Saboneteira Flor c/ Pasta Closeup',
    category: 'Cozinha & Banho',
    rawCtr: [0, 0, 0],
    rawSize: [0.2, 0.14, 0.18],
    scale: 1,
    frontYaw: 0,
    interactiveKind: 'stone',
    accentColor: '#6d4c4c',
    isProcedural: true,
    tabletop: true,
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
    { uid: 'def_c1_bed', furnitureId: 'cama_box_capitone_branca', x: -4.3, y: F, z: -17.3, yaw: -DEG90 },
    { uid: 'def_c1_lamp', furnitureId: 'lamp_tripod', x: -3.8, y: F, z: -15.8, yaw: 0 },
    { uid: 'def_c1_plant', furnitureId: 'potted_plant', x: -10.1, y: F, z: -15.8, yaw: 0 },

    // =========================================================================
    // CASA 4 — Residência Ardósia & Tijolos (x: 3.24..10.76, z: -20.76..-15.24)
    // Door at (7, 6, -15) facing +Z
    // =========================================================================
    { uid: 'def_c4_sofa', furnitureId: 'sofa_dark_wide', x: 7.4, y: F, z: -19.95, yaw: 0 },
    { uid: 'def_c4_pouf', furnitureId: 'pouf_round', x: 7.4, y: F, z: -18.7, yaw: 0 },
    { uid: 'def_c4_bed', furnitureId: 'cama_box_preta_4b', x: 4.3, y: F, z: -17.4, yaw: DEG90 },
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
    { uid: 'def_c2_bed2', furnitureId: 'cama_box_capitone_branca', x: -19.6, y: F2, z: 1.4, yaw: DEG90 },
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
    { uid: 'def_c3_bunk', furnitureId: 'cama_box_preta_4b', x: 5.1, y: F, z: 18.65, yaw: Math.PI },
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

  return items
    .filter((item) => item.furnitureId in FURNITURE_BY_ID)
    .map((item) => ({ ...item, isTownDefault: true }));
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
