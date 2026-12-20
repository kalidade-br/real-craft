import { buildExpandedMarketProducts } from './marketCatalogExpanded';

export type ProductShape =
  | 'bag'
  | 'box'
  | 'carton'
  | 'bottle'
  | 'can'
  | 'loaf'
  | 'fruit'
  | 'tray'
  | 'spray'
  | 'jar'
  | 'tub'
  | 'pouch';

export type ProductCategory =
  | 'Grãos & Mercearia'
  | 'Bebidas'
  | 'Padaria & Frios'
  | 'Laticínios'
  | 'Açougue & Congelados'
  | 'Hortifrúti'
  | 'Doces & Lanches'
  | 'Café & Matinais'
  | 'Limpeza & Higiene'
  | 'Bebê & Infantil'
  | 'Pet Shop'
  | 'Bazar & Casa';

export const MARKET_CATEGORIES: ProductCategory[] = [
  'Grãos & Mercearia',
  'Bebidas',
  'Padaria & Frios',
  'Laticínios',
  'Açougue & Congelados',
  'Hortifrúti',
  'Doces & Lanches',
  'Café & Matinais',
  'Limpeza & Higiene',
  'Bebê & Infantil',
  'Pet Shop',
  'Bazar & Casa',
];

export interface MarketProduct {
  id: string;
  brand: string;
  name: string;
  weight: string;
  price: number;
  category: ProductCategory;
  shape: ProductShape;
  bgColor: string;
  accentColor: string;
  textColor: string;
  badgeText?: string;
  barcode: string;
  consumeLabel: string;
  size: [number, number, number]; // [w, h, d] in world units
}

export const BASE_MARKET_PRODUCTS: MarketProduct[] = [
  // Grãos & Mercearia
  {
    id: 'arroz-tio-joao',
    brand: 'TIO JOÃO',
    name: 'Arroz Branco Tio João',
    weight: '5 kg',
    price: 29.9,
    category: 'Grãos & Mercearia',
    shape: 'bag',
    bgColor: '#1d4ed8',
    accentColor: '#facc15',
    textColor: '#ffffff',
    badgeText: 'TIPO 1',
    barcode: '7896006711114',
    consumeLabel: 'Preparou um arroz soltinho!',
    size: [0.34, 0.44, 0.16],
  },
  {
    id: 'feijao-camil',
    brand: 'CAMIL',
    name: 'Feijão Carioca Camil',
    weight: '1 kg',
    price: 8.5,
    category: 'Grãos & Mercearia',
    shape: 'bag',
    bgColor: '#dc2626',
    accentColor: '#fef3c7',
    textColor: '#ffffff',
    badgeText: 'CARIOCA',
    barcode: '7896006712340',
    consumeLabel: 'Feijão fresquinho no prato!',
    size: [0.24, 0.34, 0.12],
  },
  {
    id: 'cafe-pilao',
    brand: 'PILÃO',
    name: 'Café Pilão Tradicional',
    weight: '500 g',
    price: 19.9,
    category: 'Grãos & Mercearia',
    shape: 'box',
    bgColor: '#991b1b',
    accentColor: '#f59e0b',
    textColor: '#fef9c3',
    badgeText: 'FORTE',
    barcode: '7896089012456',
    consumeLabel: 'Tomou um cafezinho forte!',
    size: [0.18, 0.28, 0.14],
  },
  {
    id: 'oleo-liza',
    brand: 'LIZA',
    name: 'Óleo de Soja Liza',
    weight: '900 ml',
    price: 7.99,
    category: 'Grãos & Mercearia',
    shape: 'bottle',
    bgColor: '#eab308',
    accentColor: '#16a34a',
    textColor: '#1e293b',
    badgeText: 'SOJA',
    barcode: '7896036090244',
    consumeLabel: 'Guardou o óleo na despensa!',
    size: [0.14, 0.36, 0.14],
  },
  {
    id: 'macarrao-renata',
    brand: 'RENATA',
    name: 'Espaguete Renata nº 8',
    weight: '500 g',
    price: 4.99,
    category: 'Grãos & Mercearia',
    shape: 'bag',
    bgColor: '#1e40af',
    accentColor: '#fbbf24',
    textColor: '#fef08a',
    badgeText: 'OVOS',
    barcode: '7896022201122',
    consumeLabel: 'Cozinhou uma macarronada!',
    size: [0.16, 0.38, 0.1],
  },
  {
    id: 'acucar-uniao',
    brand: 'UNIÃO',
    name: 'Açúcar Refinado União',
    weight: '1 kg',
    price: 5.29,
    category: 'Grãos & Mercearia',
    shape: 'bag',
    bgColor: '#f97316',
    accentColor: '#ffffff',
    textColor: '#ffffff',
    badgeText: 'REFINADO',
    barcode: '7891910000197',
    consumeLabel: 'Adoçou o café com União!',
    size: [0.22, 0.32, 0.12],
  },
  {
    id: 'azeite-gallo',
    brand: 'GALLO',
    name: 'Azeite Gallo Extra Virgem',
    weight: '500 ml',
    price: 39.9,
    category: 'Grãos & Mercearia',
    shape: 'bottle',
    bgColor: '#14532d',
    accentColor: '#facc15',
    textColor: '#fef08a',
    badgeText: 'EXTRA VIRGEM',
    barcode: '5601207100105',
    consumeLabel: 'Temperou a salada com azeite!',
    size: [0.13, 0.38, 0.13],
  },
  {
    id: 'miojo-nissin',
    brand: 'NISSIN',
    name: 'Lámen Nissin Galinha Caipira',
    weight: '85 g',
    price: 3.29,
    category: 'Grãos & Mercearia',
    shape: 'box',
    bgColor: '#ea580c',
    accentColor: '#fef08a',
    textColor: '#ffffff',
    badgeText: '3 MIN',
    barcode: '7891079000229',
    consumeLabel: 'Fez um miojo em 3 minutos!',
    size: [0.2, 0.18, 0.08],
  },

  // Bebidas
  {
    id: 'coca-cola-2l',
    brand: 'Coca-Cola',
    name: 'Coca-Cola Original 2L',
    weight: '2 L',
    price: 10.9,
    category: 'Bebidas',
    shape: 'bottle',
    bgColor: '#b91c1c',
    accentColor: '#ffffff',
    textColor: '#ffffff',
    badgeText: 'GELADA',
    barcode: '7894900011517',
    consumeLabel: 'Abriu uma Coca-Cola geladinha! *tsssh*',
    size: [0.18, 0.44, 0.18],
  },
  {
    id: 'guarana-antarctica',
    brand: 'Guaraná',
    name: 'Guaraná Antarctica 2L',
    weight: '2 L',
    price: 9.49,
    category: 'Bebidas',
    shape: 'bottle',
    bgColor: '#15803d',
    accentColor: '#ef4444',
    textColor: '#ffffff',
    badgeText: 'ORIGINAL',
    barcode: '7891991010856',
    consumeLabel: 'Bebeu Guaraná Antarctica gelado!',
    size: [0.18, 0.44, 0.18],
  },
  {
    id: 'leite-italac',
    brand: 'ITALAC',
    name: 'Leite Integral Italac',
    weight: '1 L',
    price: 5.49,
    category: 'Bebidas',
    shape: 'carton',
    bgColor: '#0284c7',
    accentColor: '#e0f2fe',
    textColor: '#ffffff',
    badgeText: 'INTEGRAL',
    barcode: '7898080640017',
    consumeLabel: 'Bebeu um copo de leite fresco!',
    size: [0.14, 0.34, 0.12],
  },
  {
    id: 'suco-del-valle',
    brand: 'DEL VALLE',
    name: 'Suco Del Valle Laranja',
    weight: '1 L',
    price: 8.9,
    category: 'Bebidas',
    shape: 'carton',
    bgColor: '#f59e0b',
    accentColor: '#16a34a',
    textColor: '#ffffff',
    badgeText: 'FRUTA',
    barcode: '7894900530001',
    consumeLabel: 'Tomou um suco de laranja gelado!',
    size: [0.14, 0.34, 0.12],
  },
  {
    id: 'agua-crystal',
    brand: 'CRYSTAL',
    name: 'Água Mineral Crystal',
    weight: '500 ml',
    price: 2.5,
    category: 'Bebidas',
    shape: 'bottle',
    bgColor: '#38bdf8',
    accentColor: '#e0f2fe',
    textColor: '#0f172a',
    badgeText: 'SEM GÁS',
    barcode: '7894900531008',
    consumeLabel: 'Hidratado! Bebeu água Crystal.',
    size: [0.12, 0.32, 0.12],
  },
  {
    id: 'heineken-ln',
    brand: 'Heineken',
    name: 'Heineken Long Neck (zero álcool)',
    weight: '330 ml',
    price: 6.99,
    category: 'Bebidas',
    shape: 'bottle',
    bgColor: '#166534',
    accentColor: '#dc2626',
    textColor: '#ffffff',
    badgeText: '0.0%',
    barcode: '7896045506125',
    consumeLabel: 'Bebeu uma gelada 0.0%!',
    size: [0.12, 0.3, 0.12],
  },

  // Doces & Lanches
  {
    id: 'biscoito-oreo',
    brand: 'OREO',
    name: 'Biscoito Oreo Original',
    weight: '90 g',
    price: 5.99,
    category: 'Doces & Lanches',
    shape: 'box',
    bgColor: '#1e3a8a',
    accentColor: '#60a5fa',
    textColor: '#ffffff',
    badgeText: 'ORIGINAL',
    barcode: '7622210574527',
    consumeLabel: 'Comeu um biscoito Oreo!',
    size: [0.28, 0.14, 0.12],
  },
  {
    id: 'chocolate-lacta',
    brand: 'LACTA',
    name: 'Chocolate Lacta Ao Leite',
    weight: '80 g',
    price: 7.49,
    category: 'Doces & Lanches',
    shape: 'box',
    bgColor: '#1d4ed8',
    accentColor: '#38bdf8',
    textColor: '#ffffff',
    badgeText: 'AO LEITE',
    barcode: '7622300860516',
    consumeLabel: 'Saboreou um chocolate Lacta!',
    size: [0.26, 0.14, 0.06],
  },
  {
    id: 'nescau-400g',
    brand: 'NESCAU',
    name: 'Achocolatado Nescau',
    weight: '370 g',
    price: 11.9,
    category: 'Doces & Lanches',
    shape: 'can',
    bgColor: '#dc2626',
    accentColor: '#facc15',
    textColor: '#fef08a',
    badgeText: 'ENERGIA',
    barcode: '7891000249215',
    consumeLabel: 'Preparou um Nescau bem forte!',
    size: [0.18, 0.28, 0.18],
  },

  // Padaria & Frios
  {
    id: 'pao-pullmann',
    brand: 'PULLMANN',
    name: 'Pão de Forma Pullmann',
    weight: '480 g',
    price: 9.9,
    category: 'Padaria & Frios',
    shape: 'loaf',
    bgColor: '#ea580c',
    accentColor: '#fef3c7',
    textColor: '#ffffff',
    badgeText: 'TRAD.',
    barcode: '7896002300114',
    consumeLabel: 'Comeu uma fatia de pão quentinho!',
    size: [0.34, 0.24, 0.2],
  },
  {
    id: 'queijo-mussarela',
    brand: 'TIROLEZ',
    name: 'Mussarela Fatiada',
    weight: '300 g',
    price: 16.9,
    category: 'Padaria & Frios',
    shape: 'tray',
    bgColor: '#facc15',
    accentColor: '#b91c1c',
    textColor: '#7c2d12',
    badgeText: 'FATIADA',
    barcode: '7896051112013',
    consumeLabel: 'Fez um misto quente com mussarela!',
    size: [0.28, 0.09, 0.22],
  },
  {
    id: 'pizza-sadia',
    brand: 'SADIA',
    name: 'Pizza Sadia Calabresa',
    weight: '460 g',
    price: 18.9,
    category: 'Padaria & Frios',
    shape: 'box',
    bgColor: '#b91c1c',
    accentColor: '#facc15',
    textColor: '#ffffff',
    badgeText: 'FORNO',
    barcode: '7891515486518',
    consumeLabel: 'Assou uma pizza Sadia de calabresa!',
    size: [0.4, 0.08, 0.4],
  },

  // Limpeza & Higiene
  {
    id: 'sabao-omo',
    brand: 'OMO',
    name: 'Sabão OMO Lavagem Perfeita',
    weight: '1.6 kg',
    price: 22.9,
    category: 'Limpeza & Higiene',
    shape: 'box',
    bgColor: '#2563eb',
    accentColor: '#ef4444',
    textColor: '#ffffff',
    badgeText: '1.6 KG',
    barcode: '7891150064317',
    consumeLabel: 'Roupas cheirosas com OMO!',
    size: [0.28, 0.38, 0.14],
  },
  {
    id: 'papel-neve',
    brand: 'NEVE',
    name: 'Papel Higiênico Neve 12un',
    weight: '12 rolos',
    price: 24.9,
    category: 'Limpeza & Higiene',
    shape: 'bag',
    bgColor: '#0ea5e9',
    accentColor: '#ffffff',
    textColor: '#ffffff',
    badgeText: '12 UN',
    barcode: '7896007549808',
    consumeLabel: 'Abasteceu o banheiro com Neve!',
    size: [0.38, 0.36, 0.24],
  },

  // Hortifrúti
  {
    id: 'banana-prata',
    brand: 'HORTIFRÚTI',
    name: 'Banana Prata kg',
    weight: '1 kg',
    price: 6.9,
    category: 'Hortifrúti',
    shape: 'fruit',
    bgColor: '#facc15',
    accentColor: '#713f12',
    textColor: '#422006',
    badgeText: 'FRESCA',
    barcode: '2000000001015',
    consumeLabel: 'Comeu uma banana prata docinha!',
    size: [0.24, 0.18, 0.2],
  },
  {
    id: 'maca-gala',
    brand: 'HORTIFRÚTI',
    name: 'Maçã Gala Selecionada',
    weight: '1 kg',
    price: 9.5,
    category: 'Hortifrúti',
    shape: 'fruit',
    bgColor: '#dc2626',
    accentColor: '#16a34a',
    textColor: '#ffffff',
    badgeText: 'DOCE',
    barcode: '2000000001022',
    consumeLabel: 'Comeu uma maçã Gala crocante!',
    size: [0.2, 0.2, 0.2],
  },
];

const _baseIds = new Set(BASE_MARKET_PRODUCTS.map((p) => p.id));

export const MARKET_PRODUCTS: MarketProduct[] = [
  ...BASE_MARKET_PRODUCTS,
  ...buildExpandedMarketProducts(_baseIds),
];

export const PRODUCT_BY_ID: Record<string, MarketProduct> = Object.fromEntries(
  MARKET_PRODUCTS.map((p) => [p.id, p])
);

export function drawProductPackagingCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  product: MarketProduct
): void {
  // Rich realistic packaging background
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, product.bgColor);
  grad.addColorStop(1, product.bgColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle sheen stripe
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.42, 0);
  ctx.lineTo(w * 0.15, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Top & bottom brand trim bands
  ctx.fillStyle = product.accentColor;
  ctx.fillRect(0, 0, w, Math.round(h * 0.13));
  ctx.fillRect(0, Math.round(h * 0.87), w, Math.round(h * 0.13));

  // Center white label card for crisp readability in 3D
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(w * 0.08, h * 0.2, w * 0.84, h * 0.44);
  ctx.strokeStyle = product.accentColor;
  ctx.lineWidth = Math.max(2, w * 0.015);
  ctx.strokeRect(w * 0.08, h * 0.2, w * 0.84, h * 0.44);

  // Brand name bold
  ctx.fillStyle = product.bgColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const brandSize = Math.max(16, Math.round(w * (product.brand.length > 7 ? 0.15 : 0.19)));
  ctx.font = `900 ${brandSize}px Arial, sans-serif`;
  ctx.fillText(product.brand, w / 2, h * 0.36);

  // Product subtitle
  ctx.fillStyle = '#0f172a';
  ctx.font = `bold ${Math.max(10, Math.round(w * 0.075))}px Arial, sans-serif`;
  const shortName = product.name.replace(product.brand, '').trim().slice(0, 18) || product.category;
  ctx.fillText(shortName, w / 2, h * 0.53);

  // Badge pill
  if (product.badgeText) {
    ctx.fillStyle = product.accentColor;
    ctx.fillRect(w * 0.22, h * 0.68, w * 0.56, h * 0.12);
    ctx.fillStyle = product.bgColor === '#facc15' || product.accentColor === '#facc15' || product.accentColor === '#fef3c7' || product.accentColor === '#fef08a' || product.accentColor === '#ffffff' || product.accentColor === '#e0f2fe'
      ? '#0f172a'
      : '#ffffff';
    ctx.font = `900 ${Math.max(9, Math.round(w * 0.075))}px Arial, sans-serif`;
    ctx.fillText(product.badgeText, w / 2, h * 0.745);
  }

  // Price & weight in bottom bar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(w * 0.08, h * 0.885, w * 0.84, h * 0.1);
  ctx.fillStyle = '#fef08a';
  ctx.font = `bold ${Math.max(10, Math.round(w * 0.08))}px monospace`;
  ctx.fillText(`${product.weight}  R$${product.price.toFixed(2).replace('.', ',')}`, w / 2, h * 0.935);
}
