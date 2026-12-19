export interface SkinColors {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  shoes: string;
  eyes: string;
}

export interface PlayerSkinConfig {
  skinId: string;
  colors: SkinColors;
  imageUrl?: string;
}

export interface SkinPreset {
  id: string;
  name: string;
  tag: string;
  colors: SkinColors;
}

export const SKIN_PRESETS: SkinPreset[] = [
  {
    id: 'builder',
    name: 'Construtor BR',
    tag: 'Clássico',
    colors: {
      skin: '#d9a47f',
      hair: '#4a2e1a',
      shirt: '#02a8b8',
      pants: '#34479b',
      shoes: '#52525b',
      eyes: '#1e3a8a',
    },
  },
  {
    id: 'alex',
    name: 'Exploradora',
    tag: 'Aventura',
    colors: {
      skin: '#ecc2a0',
      hair: '#c26b27',
      shirt: '#4ea832',
      pants: '#5c4033',
      shoes: '#3f3f46',
      eyes: '#15803d',
    },
  },
  {
    id: 'neon',
    name: 'Cyber Neon',
    tag: 'Gamer',
    colors: {
      skin: '#27272a',
      hair: '#06b6d4',
      shirt: '#18181b',
      pants: '#0f172a',
      shoes: '#22d3ee',
      eyes: '#38bdf8',
    },
  },
  {
    id: 'creeper',
    name: 'Musgo Verde',
    tag: 'Criatura',
    colors: {
      skin: '#4ade80',
      hair: '#166534',
      shirt: '#22c55e',
      pants: '#15803d',
      shoes: '#14532d',
      eyes: '#09090b',
    },
  },
  {
    id: 'ender',
    name: 'Vazio Roxo',
    tag: 'Sombrio',
    colors: {
      skin: '#18181b',
      hair: '#09090b',
      shirt: '#27272a',
      pants: '#18181b',
      shoes: '#09090b',
      eyes: '#d946ef',
    },
  },
  {
    id: 'knight',
    name: 'Cavaleiro',
    tag: 'Medieval',
    colors: {
      skin: '#e5b898',
      hair: '#94a3b8',
      shirt: '#cbd5e1',
      pants: '#475569',
      shoes: '#1e293b',
      eyes: '#0f172a',
    },
  },
  {
    id: 'sunset',
    name: 'Fogo Solar',
    tag: 'VIP',
    colors: {
      skin: '#b87a52',
      hair: '#7c2d12',
      shirt: '#f97316',
      pants: '#991b1b',
      shoes: '#450a0a',
      eyes: '#fde047',
    },
  },
  {
    id: 'golden',
    name: 'Rei Dourado',
    tag: 'Lendário',
    colors: {
      skin: '#e3b690',
      hair: '#eab308',
      shirt: '#facc15',
      pants: '#a16207',
      shoes: '#422006',
      eyes: '#0ea5e9',
    },
  },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function getSkinPreset(skinId: string | undefined): SkinPreset {
  return SKIN_PRESETS.find((p) => p.id === skinId) ?? SKIN_PRESETS[0];
}

export function sanitizeHexColor(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim()) ? val.trim().toLowerCase() : fallback;
}

export function sanitizeSkinImageUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.length > 180_000) return '';
  if (
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,')
  ) {
    return trimmed;
  }
  return '';
}

export function sanitizeSkinColors(raw: unknown, fallbackPresetId = 'builder'): SkinColors {
  const base = getSkinPreset(fallbackPresetId).colors;
  if (!raw || typeof raw !== 'object') return { ...base };
  const obj = raw as Record<string, unknown>;
  return {
    skin: sanitizeHexColor(obj.skin, base.skin),
    hair: sanitizeHexColor(obj.hair, base.hair),
    shirt: sanitizeHexColor(obj.shirt, base.shirt),
    pants: sanitizeHexColor(obj.pants, base.pants),
    shoes: sanitizeHexColor(obj.shoes, base.shoes),
    eyes: sanitizeHexColor(obj.eyes, base.eyes),
  };
}

export function createDefaultSkin(): PlayerSkinConfig {
  const base = SKIN_PRESETS[0];
  return {
    skinId: base.id,
    colors: { ...base.colors },
    imageUrl: '',
  };
}

export function drawFaceTexture(ctx: CanvasRenderingContext2D, colors: SkinColors, size = 64): void {
  const px = size / 8;
  ctx.fillStyle = colors.skin;
  ctx.fillRect(0, 0, size, size);

  // Subtle pixel noise on skin
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  ctx.fillRect(0, px * 7, size, px);
  ctx.fillRect(px * 3, px * 4, px * 2, px);

  // Hair bangs
  ctx.fillStyle = colors.hair;
  ctx.fillRect(0, 0, size, px * 2);
  ctx.fillRect(0, px * 2, px, px);
  ctx.fillRect(px * 7, px * 2, px, px);

  // Whites of eyes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(px, px * 4, px * 2, px);
  ctx.fillRect(px * 5, px * 4, px * 2, px);

  // Pupils
  ctx.fillStyle = colors.eyes;
  ctx.fillRect(px * 2, px * 4, px, px);
  ctx.fillRect(px * 5, px * 4, px, px);

  // Mouth
  ctx.fillStyle = 'rgba(60, 28, 16, 0.55)';
  ctx.fillRect(px * 3, px * 6, px * 2, px);
}

export function drawShirtTexture(ctx: CanvasRenderingContext2D, colors: SkinColors, size = 64): void {
  const px = size / 8;
  ctx.fillStyle = colors.shirt;
  ctx.fillRect(0, 0, size, size);

  // Pixel shading & collar
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 0, size, px * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, px * 6, size, px * 2);
  ctx.fillStyle = colors.skin;
  ctx.fillRect(px * 3, 0, px * 2, px);
}
