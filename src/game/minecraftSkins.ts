// Authentic crisp pixel-art Minecraft people skins inspired by minecraftskins.net/category/people/
// Every character gets a unique pixel-art face, hair style, outfit pattern, and matching UI portrait.

import type { NpcAgeGroup, NpcOutfitPattern } from './npcCatalog';

export interface MinecraftSkinSpec {
  id: string;
  gender: 'f' | 'm';
  ageGroup: NpcAgeGroup;
  skinHex: string;
  skinShadeHex: string;
  eyeHex: string;
  hairHex: string;
  hairHighlightHex: string;
  hairStyle:
    | 'short_boy'
    | 'messy_fringe'
    | 'curly_afro'
    | 'long_straight'
    | 'bob_cut'
    | 'ponytail'
    | 'bald_beard'
    | 'elder_bun'
    | 'elder_side'
    | 'spiky_kid'
    | 'pigtails'
    | 'police_cap';
  beardHex?: string;
  glasses?: boolean;
  blush?: boolean;
  hatHex?: string;
  headbandHex?: string;
  names: string[];
  shirtStyle: NpcOutfitPattern | 'galaxy' | 'overalls' | 'cardigan' | 'track_jacket';
  shirtHex: string;
  accentHex: string;
  pantsHex: string;
  shoeHex: string;
  shortSleeves?: boolean;
}

export const MINECRAFT_PEOPLE_SKINS: MinecraftSkinSpec[] = [
  // === ADULTS (varied minecraftskins.net/category/people archetypes) ===
  {
    id: 'mc_galaxy_hoodie',
    gender: 'm',
    ageGroup: 'adult',
    skinHex: '#e2b58e',
    skinShadeHex: '#c8946e',
    eyeHex: '#2563eb',
    hairHex: '#3b2417',
    hairHighlightHex: '#5a3a26',
    hairStyle: 'messy_fringe',
    shirtStyle: 'galaxy',
    shirtHex: '#1e1b4b',
    accentHex: '#a855f7',
    pantsHex: '#1e293b',
    shoeHex: '#f8fafc',
    names: ['Lucas Mendes', 'Gabriel Rocha', 'Mateus Costa', 'Felipe Duarte'],
  },
  {
    id: 'mc_pastel_girl',
    gender: 'f',
    ageGroup: 'adult',
    skinHex: '#f0cbb0',
    skinShadeHex: '#d9ad8d',
    eyeHex: '#0ea5e9',
    hairHex: '#e8a2b8',
    hairHighlightHex: '#f6cad7',
    hairStyle: 'long_straight',
    blush: true,
    shirtStyle: 'hoodie',
    shirtHex: '#fbcfe8',
    accentHex: '#f8fafc',
    pantsHex: '#334155',
    shoeHex: '#f472b6',
    names: ['Camila Ferreira', 'Larissa Alves', 'Ana Clara', 'Sofia Nunes'],
  },
  {
    id: 'mc_flannel_beard',
    gender: 'm',
    ageGroup: 'adult',
    skinHex: '#d49d73',
    skinShadeHex: '#b47d54',
    eyeHex: '#4b3621',
    hairHex: '#2a1c15',
    hairHighlightHex: '#463024',
    hairStyle: 'short_boy',
    beardHex: '#241812',
    shirtStyle: 'plaid',
    shirtHex: '#b91c1c',
    accentHex: '#18181b',
    pantsHex: '#1e3a8a',
    shoeHex: '#78350f',
    names: ['Rafael Lima', 'Thiago Souza', 'Marcelo Nogueira', 'Gustavo Dias'],
  },
  {
    id: 'mc_afro_street',
    gender: 'f',
    ageGroup: 'adult',
    skinHex: '#8d5535',
    skinShadeHex: '#6c3e24',
    eyeHex: '#271710',
    hairHex: '#181210',
    hairHighlightHex: '#2f2420',
    hairStyle: 'curly_afro',
    headbandHex: '#f59e0b',
    shirtStyle: 'jacket',
    shirtHex: '#0f766e',
    accentHex: '#fef08a',
    pantsHex: '#18181b',
    shoeHex: '#f8fafc',
    names: ['Aline Santos', 'Tatiane Oliveira', 'Vanessa Moraes', 'Priscila Dias'],
  },
  {
    id: 'mc_denim_guy',
    gender: 'm',
    ageGroup: 'adult',
    skinHex: '#7b4c30',
    skinShadeHex: '#5c3620',
    eyeHex: '#1f1612',
    hairHex: '#141110',
    hairHighlightHex: '#2b2422',
    hairStyle: 'short_boy',
    hatHex: '#dc2626',
    shirtStyle: 'jacket',
    shirtHex: '#1d4ed8',
    accentHex: '#f8fafc',
    pantsHex: '#27272a',
    shoeHex: '#dc2626',
    names: ['Bruno Silva', 'André Ribeiro', 'Diego Barbosa', 'Caio Santana'],
  },
  {
    id: 'mc_blonde_overalls',
    gender: 'f',
    ageGroup: 'adult',
    skinHex: '#efd0b6',
    skinShadeHex: '#d5b092',
    eyeHex: '#16a34a',
    hairHex: '#d4a652',
    hairHighlightHex: '#edd08c',
    hairStyle: 'ponytail',
    blush: true,
    shirtStyle: 'overalls',
    shirtHex: '#f8fafc',
    accentHex: '#2563eb',
    pantsHex: '#1e40af',
    shoeHex: '#7c2d12',
    shortSleeves: true,
    names: ['Fernanda Gomes', 'Amanda Teixeira', 'Carolina Campos', 'Patrícia Vieira'],
  },
  {
    id: 'mc_gamer_glasses',
    gender: 'm',
    ageGroup: 'adult',
    skinHex: '#e7bea0',
    skinShadeHex: '#cca080',
    eyeHex: '#15803d',
    hairHex: '#1f2937',
    hairHighlightHex: '#374151',
    hairStyle: 'messy_fringe',
    glasses: true,
    shirtStyle: 'track_jacket',
    shirtHex: '#111827',
    accentHex: '#22d3ee',
    pantsHex: '#374151',
    shoeHex: '#06b6d4',
    names: ['Pedro Castro', 'Rodrigo Martins', 'Igor Carvalho', 'Daniel Moura'],
  },
  {
    id: 'mc_mint_bob',
    gender: 'f',
    ageGroup: 'adult',
    skinHex: '#f0cdb2',
    skinShadeHex: '#d7af92',
    eyeHex: '#7c3aed',
    hairHex: '#221c1a',
    hairHighlightHex: '#3f3430',
    hairStyle: 'bob_cut',
    blush: true,
    shirtStyle: 'stripes_h',
    shirtHex: '#2dd4bf',
    accentHex: '#f8fafc',
    pantsHex: '#1f2937',
    shoeHex: '#f8fafc',
    shortSleeves: true,
    names: ['Yuki Takahashi', 'Mika Yamamoto', 'Bruna Sato', 'Mariana Hayashi'],
  },
  {
    id: 'mc_sport_jersey',
    gender: 'm',
    ageGroup: 'adult',
    skinHex: '#c98e62',
    skinShadeHex: '#ab744b',
    eyeHex: '#332218',
    hairHex: '#291d16',
    hairHighlightHex: '#463227',
    hairStyle: 'short_boy',
    shirtStyle: 'jersey',
    shirtHex: '#facc15',
    accentHex: '#15803d',
    pantsHex: '#1e293b',
    shoeHex: '#f8fafc',
    shortSleeves: true,
    names: ['Vinícius Melo', 'Henrique Prado', 'Renato Alves', 'Fábio Lopes'],
  },
  {
    id: 'mc_redhead_floral',
    gender: 'f',
    ageGroup: 'adult',
    skinHex: '#f2d3bc',
    skinShadeHex: '#dbb69c',
    eyeHex: '#16a34a',
    hairHex: '#b45309',
    hairHighlightHex: '#ea580c',
    hairStyle: 'long_straight',
    blush: true,
    shirtStyle: 'floral',
    shirtHex: '#fef3c7',
    accentHex: '#ec4899',
    pantsHex: '#334155',
    shoeHex: '#78350f',
    shortSleeves: true,
    names: ['Bianca Ramos', 'Beatriz Pires', 'Juliana Azevedo', 'Helena Costa'],
  },
  {
    id: 'mc_purple_polo',
    gender: 'm',
    ageGroup: 'adult',
    skinHex: '#c58e67',
    skinShadeHex: '#a77450',
    eyeHex: '#1f2937',
    hairHex: '#1b1715',
    hairHighlightHex: '#38302c',
    hairStyle: 'bald_beard',
    beardHex: '#221c18',
    shirtStyle: 'polo',
    shirtHex: '#6d28d9',
    accentHex: '#e9d5ff',
    pantsHex: '#475569',
    shoeHex: '#0f172a',
    shortSleeves: true,
    names: ['Eduardo Freitas', 'Leandro Barros', 'Sérgio Teixeira', 'Paulo César'],
  },

  // === ELDERS ===
  {
    id: 'mc_elder_woman',
    gender: 'f',
    ageGroup: 'elder',
    skinHex: '#dcb08c',
    skinShadeHex: '#c09370',
    eyeHex: '#475569',
    hairHex: '#cbd5e1',
    hairHighlightHex: '#f1f5f9',
    hairStyle: 'elder_bun',
    glasses: true,
    shirtStyle: 'cardigan',
    shirtHex: '#9d174d',
    accentHex: '#fce7f3',
    pantsHex: '#334155',
    shoeHex: '#1f2937',
    names: ['Dona Rosa', 'Dona Marlene', 'Dona Tereza', 'Dona Helena'],
  },
  {
    id: 'mc_elder_man',
    gender: 'm',
    ageGroup: 'elder',
    skinHex: '#cf9e79',
    skinShadeHex: '#b2805e',
    eyeHex: '#334155',
    hairHex: '#9ca3af',
    hairHighlightHex: '#d1d5db',
    hairStyle: 'elder_side',
    beardHex: '#cbd5e1',
    glasses: true,
    shirtStyle: 'cardigan',
    shirtHex: '#166534',
    accentHex: '#fef3c7',
    pantsHex: '#57534e',
    shoeHex: '#451a03',
    names: ['Seu Antônio', 'Seu José', 'Seu Raimundo', 'Seu Geraldo'],
  },

  // === CHILDREN ===
  {
    id: 'mc_kid_boy_school',
    gender: 'm',
    ageGroup: 'child',
    skinHex: '#e6be9a',
    skinShadeHex: '#cb9f7b',
    eyeHex: '#0284c7',
    hairHex: '#4a3121',
    hairHighlightHex: '#6c4932',
    hairStyle: 'spiky_kid',
    shirtStyle: 'school',
    shirtHex: '#f8fafc',
    accentHex: '#1d4ed8',
    pantsHex: '#1e3a8a',
    shoeHex: '#0f172a',
    shortSleeves: true,
    names: ['Enzo Gabriel', 'Davi Lucas', 'Pedrinho', 'Miguelzinho'],
  },
  {
    id: 'mc_kid_girl_pigtails',
    gender: 'f',
    ageGroup: 'child',
    skinHex: '#e9c1a1',
    skinShadeHex: '#cfa382',
    eyeHex: '#6d28d9',
    hairHex: '#2b1c15',
    hairHighlightHex: '#4a3226',
    hairStyle: 'pigtails',
    blush: true,
    shirtStyle: 'stripes_h',
    shirtHex: '#fb7185',
    accentHex: '#fef08a',
    pantsHex: '#2563eb',
    shoeHex: '#f8fafc',
    shortSleeves: true,
    names: ['Sofia', 'Laura', 'Manuela', 'Isabela'],
  },
  {
    id: 'mc_kid_boy_gamer',
    gender: 'm',
    ageGroup: 'child',
    skinHex: '#c9936a',
    skinShadeHex: '#ac7852',
    eyeHex: '#16a34a',
    hairHex: '#1c1917',
    hairHighlightHex: '#3f3f46',
    hairStyle: 'messy_fringe',
    hatHex: '#f97316',
    shirtStyle: 'jersey',
    shirtHex: '#16a34a',
    accentHex: '#fef08a',
    pantsHex: '#1e293b',
    shoeHex: '#f97316',
    shortSleeves: true,
    names: ['Arthur', 'Théo', 'Heitor', 'Bernardo'],
  },

  // === POLICE OFFICERS (clean fictional PM tactical skins) ===
  {
    id: 'mc_police_1',
    gender: 'm',
    ageGroup: 'police',
    skinHex: '#d39f75',
    skinShadeHex: '#b48058',
    eyeHex: '#1e293b',
    hairHex: '#181412',
    hairHighlightHex: '#2d2622',
    hairStyle: 'police_cap',
    beardHex: '#231d19',
    shirtStyle: 'police',
    shirtHex: '#111827',
    accentHex: '#dc2626',
    pantsHex: '#0f172a',
    shoeHex: '#09090b',
    names: ['Sd. Rodrigues', 'Cb. Moreira', 'Sgt. Cavalcanti', 'Sd. Almeida'],
  },
  {
    id: 'mc_police_2',
    gender: 'm',
    ageGroup: 'police',
    skinHex: '#7d4f32',
    skinShadeHex: '#613c24',
    eyeHex: '#111827',
    hairHex: '#111111',
    hairHighlightHex: '#262626',
    hairStyle: 'police_cap',
    shirtStyle: 'police',
    shirtHex: '#0f172a',
    accentHex: '#dc2626',
    pantsHex: '#09090b',
    shoeHex: '#09090b',
    names: ['Cb. Nascimento', 'Sgt. Barbosa', 'Sd. Ferreira', 'Ten. Oliveira'],
  },
  {
    id: 'mc_police_3',
    gender: 'f',
    ageGroup: 'police',
    skinHex: '#e0b492',
    skinShadeHex: '#c49674',
    eyeHex: '#0f766e',
    hairHex: '#261a14',
    hairHighlightHex: '#422f24',
    hairStyle: 'police_cap',
    shirtStyle: 'police',
    shirtHex: '#172554',
    accentHex: '#dc2626',
    pantsHex: '#0f172a',
    shoeHex: '#09090b',
    names: ['Sd. Ribeiro', 'Cb. Martins', 'Sgt. Mendes', 'Sd. Costa'],
  },
];

// Draw a crisp 8x8 Minecraft face grid onto a canvas context
export function drawMinecraftFacePixels(
  ctx: CanvasRenderingContext2D,
  skin: MinecraftSkinSpec,
  size: number
): void {
  const p = size / 8;
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x * p), Math.floor(y * p), Math.ceil(w * p), Math.ceil(h * p));
  };

  // Base skin
  px(0, 0, 8, 8, skin.skinHex);
  // Subtle Minecraft cheek & chin shading
  px(0, 7, 8, 1, skin.skinShadeHex);
  px(0, 6, 1, 1, skin.skinShadeHex);
  px(7, 6, 1, 1, skin.skinShadeHex);

  // Classic Minecraft eyes (row 4): white outer + colored pupil inner
  px(1, 4, 2, 1, '#f8fafc');
  px(2, 4, 1, 1, skin.eyeHex);
  px(5, 4, 2, 1, '#f8fafc');
  px(5, 4, 1, 1, skin.eyeHex);

  // Cute sparkle / eyebrows (row 3)
  px(1, 3, 2, 1, skin.hairHex);
  px(5, 3, 2, 1, skin.hairHex);

  // Subtle nose & mouth
  px(3, 5, 2, 1, skin.skinShadeHex);
  if (skin.blush) {
    px(1, 5, 1, 1, '#f472b6');
    px(6, 5, 1, 1, '#f472b6');
  }
  if (skin.ageGroup === 'police') {
    px(3, 6, 2, 1, '#9f6b4b'); // serious neutral mouth
  } else {
    px(3, 6, 2, 1, '#8c5346'); // friendly mouth
  }

  // Beard / stubble overlay
  if (skin.beardHex) {
    px(1, 6, 2, 1, skin.beardHex);
    px(5, 6, 2, 1, skin.beardHex);
    px(0, 5, 1, 3, skin.beardHex);
    px(7, 5, 1, 3, skin.beardHex);
    px(1, 7, 6, 1, skin.beardHex);
    px(3, 5, 2, 1, skin.beardHex); // mustache
  }

  // Hair bangs & style on front face
  switch (skin.hairStyle) {
    case 'police_cap':
      px(0, 0, 8, 2, '#0f172a');
      px(0, 2, 8, 1, '#1e293b'); // cap visor shadow
      px(3, 0, 2, 1, '#facc15'); // golden generic shield emblem
      px(3, 1, 2, 1, '#dc2626'); // red tactical trim
      break;
    case 'messy_fringe':
    case 'spiky_kid':
      px(0, 0, 8, 2, skin.hairHex);
      px(1, 0, 2, 1, skin.hairHighlightHex);
      px(5, 0, 2, 1, skin.hairHighlightHex);
      px(0, 2, 2, 1, skin.hairHex);
      px(3, 2, 1, 1, skin.hairHex);
      px(6, 2, 2, 1, skin.hairHex);
      px(0, 3, 1, 1, skin.hairHex);
      px(7, 3, 1, 1, skin.hairHex);
      break;
    case 'long_straight':
    case 'pigtails':
      px(0, 0, 8, 2, skin.hairHex);
      px(2, 0, 2, 1, skin.hairHighlightHex);
      px(5, 1, 1, 1, skin.hairHighlightHex);
      px(0, 2, 1, 6, skin.hairHex);
      px(7, 2, 1, 6, skin.hairHex);
      px(1, 2, 1, 1, skin.hairHex);
      px(6, 2, 1, 1, skin.hairHex);
      break;
    case 'bob_cut':
      px(0, 0, 8, 2, skin.hairHex);
      px(1, 0, 3, 1, skin.hairHighlightHex);
      px(0, 2, 1, 5, skin.hairHex);
      px(7, 2, 1, 5, skin.hairHex);
      px(2, 2, 2, 1, skin.hairHex);
      break;
    case 'curly_afro':
      px(0, 0, 8, 2, skin.hairHex);
      px(1, 0, 1, 1, skin.hairHighlightHex);
      px(4, 0, 1, 1, skin.hairHighlightHex);
      px(6, 1, 1, 1, skin.hairHighlightHex);
      px(0, 2, 1, 2, skin.hairHex);
      px(7, 2, 1, 2, skin.hairHex);
      if (skin.headbandHex) px(0, 2, 8, 1, skin.headbandHex);
      break;
    case 'elder_bun':
      px(0, 0, 8, 2, skin.hairHex);
      px(2, 0, 3, 1, skin.hairHighlightHex);
      px(0, 2, 1, 2, skin.hairHex);
      px(7, 2, 1, 2, skin.hairHex);
      break;
    case 'elder_side':
      px(0, 0, 8, 1, skin.hairHex);
      px(0, 1, 2, 2, skin.hairHex);
      px(6, 1, 2, 2, skin.hairHex);
      break;
    case 'bald_beard':
      px(0, 0, 8, 1, skin.skinShadeHex);
      break;
    case 'ponytail':
      px(0, 0, 8, 2, skin.hairHex);
      px(2, 0, 2, 1, skin.hairHighlightHex);
      px(0, 2, 1, 2, skin.hairHex);
      px(7, 2, 1, 2, skin.hairHex);
      px(1, 2, 1, 1, skin.hairHex);
      break;
    case 'short_boy':
    default:
      px(0, 0, 8, 2, skin.hairHex);
      px(2, 0, 2, 1, skin.hairHighlightHex);
      px(0, 2, 1, 1, skin.hairHex);
      px(7, 2, 1, 1, skin.hairHex);
      break;
  }

  // Optional baseball cap front band
  if (skin.hatHex) {
    px(0, 0, 8, 2, skin.hatHex);
    px(0, 2, 8, 1, 'rgba(0,0,0,0.3)');
    px(3, 1, 2, 1, '#ffffff');
  }

  // Optional pixel-art glasses
  if (skin.glasses) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, Math.floor(p * 0.25));
    ctx.strokeRect(1 * p, 3.7 * p, 2.3 * p, 1.6 * p);
    ctx.strokeRect(4.7 * p, 3.7 * p, 2.3 * p, 1.6 * p);
    px(3, 4, 2, 0.35, '#0f172a');
  }
}

// Draw crisp 8x12 Minecraft torso pixel art
export function drawMinecraftTorsoPixels(
  ctx: CanvasRenderingContext2D,
  skin: MinecraftSkinSpec,
  size: number
): void {
  const pw = size / 8;
  const ph = size / 12;
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x * pw), Math.floor(y * ph), Math.ceil(w * pw), Math.ceil(h * ph));
  };

  px(0, 0, 8, 12, skin.shirtHex);

  switch (skin.shirtStyle) {
    case 'galaxy':
      px(0, 0, 8, 12, '#0f172a');
      px(0, 2, 8, 4, '#312e81');
      px(1, 3, 6, 4, '#581c87');
      px(2, 5, 4, 3, '#a21caf');
      px(1, 1, 1, 1, '#f8fafc');
      px(6, 2, 1, 1, '#bae6fd');
      px(3, 4, 1, 1, '#fef08a');
      px(5, 7, 1, 1, '#f8fafc');
      px(2, 9, 1, 1, '#c4b5fd');
      px(2, 0, 1, 3, '#e2e8f0');
      px(5, 0, 1, 3, '#e2e8f0');
      px(1, 8, 6, 3, 'rgba(0,0,0,0.32)');
      break;
    case 'overalls':
      px(0, 0, 8, 12, skin.shirtHex);
      px(1, 0, 1, 5, skin.accentHex);
      px(6, 0, 1, 5, skin.accentHex);
      px(1, 4, 6, 8, skin.accentHex);
      px(1, 4, 1, 1, '#facc15');
      px(6, 4, 1, 1, '#facc15');
      px(2, 6, 4, 3, 'rgba(0,0,0,0.2)');
      break;
    case 'cardigan':
      px(0, 0, 8, 12, skin.shirtHex);
      px(2, 0, 4, 12, skin.accentHex);
      px(3, 2, 1, 1, '#475569');
      px(3, 5, 1, 1, '#475569');
      px(3, 8, 1, 1, '#475569');
      break;
    case 'track_jacket':
      px(0, 0, 8, 12, skin.shirtHex);
      px(3, 0, 2, 12, skin.accentHex);
      px(0, 3, 8, 1, skin.accentHex);
      px(0, 11, 8, 1, 'rgba(255,255,255,0.22)');
      break;
    case 'stripes_h':
      for (let y = 1; y < 12; y += 3) px(0, y, 8, 1, skin.accentHex);
      break;
    case 'plaid':
      for (let y = 0; y < 12; y += 3) px(0, y, 8, 1, skin.accentHex);
      for (let x = 0; x < 8; x += 3) px(x, 0, 1, 12, skin.accentHex);
      px(3, 0, 2, 12, 'rgba(0,0,0,0.25)');
      break;
    case 'hoodie':
      px(2, 0, 1, 4, skin.accentHex);
      px(5, 0, 1, 4, skin.accentHex);
      px(1, 7, 6, 3, 'rgba(0,0,0,0.16)');
      px(0, 11, 8, 1, 'rgba(0,0,0,0.22)');
      break;
    case 'jacket':
      px(2, 0, 4, 12, skin.accentHex);
      px(2, 0, 1, 12, 'rgba(255,255,255,0.35)');
      px(5, 0, 1, 12, 'rgba(255,255,255,0.35)');
      break;
    case 'jersey':
      px(0, 0, 8, 1, skin.accentHex);
      px(0, 10, 8, 1, skin.accentHex);
      px(2, 3, 4, 5, skin.accentHex);
      px(3, 4, 2, 3, skin.shirtHex);
      break;
    case 'floral':
      px(1, 2, 2, 2, skin.accentHex);
      px(5, 3, 2, 2, skin.accentHex);
      px(2, 7, 2, 2, skin.accentHex);
      px(5, 8, 2, 2, skin.accentHex);
      px(1, 3, 1, 1, '#facc15');
      px(5, 4, 1, 1, '#facc15');
      break;
    case 'polo':
      px(0, 0, 8, 2, skin.accentHex);
      px(3, 2, 2, 3, skin.accentHex);
      px(0, 5, 8, 1, skin.accentHex);
      break;
    case 'school':
      px(0, 0, 8, 2, skin.accentHex);
      px(3, 2, 2, 5, skin.accentHex); // tie
      px(5, 3, 2, 2, '#facc15'); // school crest
      px(0, 11, 8, 1, 'rgba(0,0,0,0.12)');
      break;
    case 'police':
      px(0, 0, 8, 12, '#111827');
      px(1, 2, 6, 7, '#1e293b'); // tactical vest
      px(0, 8, 8, 1, '#dc2626'); // crisp red tactical stripe
      px(1, 3, 2, 1, '#facc15'); // gold badge
      px(5, 3, 2, 1, '#94a3b8'); // radio pocket
      px(0, 10, 8, 2, '#020617'); // utility belt
      px(3, 10, 2, 2, '#64748b'); // belt buckle
      break;
    default:
      px(0, 11, 8, 1, 'rgba(0,0,0,0.2)');
      break;
  }

  // Neck shadow
  px(2, 0, 4, 1, skin.skinShadeHex);
}

// Cache generated crisp pixel-art face portrait dataURLs for UI cards
const portraitCache = new Map<string, string>();

export function getMinecraftPortraitDataUrl(skinId: string): string {
  const cached = portraitCache.get(skinId);
  if (cached) return cached;
  const skin = MINECRAFT_PEOPLE_SKINS.find((s) => s.id === skinId) ?? MINECRAFT_PEOPLE_SKINS[0];
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    drawMinecraftFacePixels(ctx, skin, 128);
  }
  const url = canvas.toDataURL('image/png');
  portraitCache.set(skinId, url);
  return url;
}

export function getMinecraftSkinById(skinId: string): MinecraftSkinSpec {
  return MINECRAFT_PEOPLE_SKINS.find((s) => s.id === skinId) ?? MINECRAFT_PEOPLE_SKINS[0];
}

export function isCitySkinId(skinId: string | undefined): boolean {
  if (!skinId) return false;
  return MINECRAFT_PEOPLE_SKINS.some((s) => s.id === skinId);
}

export interface CitySkinPreset {
  id: string;
  name: string;
  tag: string;
  ageGroup: NpcAgeGroup;
  colors: {
    skin: string;
    hair: string;
    shirt: string;
    pants: string;
    shoes: string;
    eyes: string;
  };
  portraitUrl: string;
}

const CITY_SKIN_LABELS: Record<string, string> = {
  mc_galaxy_hoodie: 'Moletom Galáxia',
  mc_pastel_girl: 'Rosa Pastel',
  mc_flannel_beard: 'Xadrez Barba',
  mc_afro_street: 'Afro Street',
  mc_denim_guy: 'Jaqueta Jeans',
  mc_blonde_overalls: 'Jardineira',
  mc_gamer_glasses: 'Gamer Óculos',
  mc_mint_bob: 'Menta Bob',
  mc_sport_jersey: 'Camisa Brasil',
  mc_redhead_floral: 'Ruiva Floral',
  mc_purple_polo: 'Polo Roxa',
  mc_elder_woman: 'Dona Rosa',
  mc_elder_man: 'Seu Antônio',
  mc_kid_boy_school: 'Uniforme Escolar',
  mc_kid_girl_pigtails: 'Maria-Chiquinha',
  mc_kid_boy_gamer: 'Garoto Gamer',
  mc_police_1: 'Policial 1',
  mc_police_2: 'Policial 2',
  mc_police_3: 'Policial Fem.',
};

const AGE_GROUP_TAGS: Record<NpcAgeGroup, string> = {
  adult: 'Cidade',
  elder: 'Idoso',
  child: 'Criança',
  police: 'Polícia',
};

let cachedCityPresets: CitySkinPreset[] | null = null;

export function getCitySkinPresets(): CitySkinPreset[] {
  if (cachedCityPresets) return cachedCityPresets;
  cachedCityPresets = MINECRAFT_PEOPLE_SKINS.map((s) => ({
    id: s.id,
    name: CITY_SKIN_LABELS[s.id] ?? s.names[0] ?? s.id,
    tag: AGE_GROUP_TAGS[s.ageGroup],
    ageGroup: s.ageGroup,
    colors: {
      skin: s.skinHex,
      hair: s.hairHex,
      shirt: s.shirtHex,
      pants: s.pantsHex,
      shoes: s.shoeHex,
      eyes: s.eyeHex,
    },
    portraitUrl: getMinecraftPortraitDataUrl(s.id),
  }));
  return cachedCityPresets;
}
