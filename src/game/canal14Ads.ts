/**
 * Combinatorial Brazilian open-TV commercial generator for Canal 14.
 * Generates 10,000+ varied, colorful, realistic TV-style ads so Canal 14
 * feels alive between live breaking crime reports.
 */

export interface Canal14Ad {
  id: string;
  brand: string;
  category: string;
  headline: string;
  slogan: string;
  offer: string;
  priceTag: string;
  phone: string;
  address: string;
  disclaimer: string;
  jingle: string;
  accentHex: string;
  bgFromHex: string;
  bgToHex: string;
  badge: string;
  emoji: string;
  durationSec: number;
}

interface AdTemplate {
  category: string;
  badge: string;
  emoji: string;
  prefixes: string[];
  cores: string[];
  suffixes: string[];
  headlines: string[];
  slogans: string[];
  offers: string[];
  prices: string[];
  disclaimers: string[];
  jingles: string[];
  palettes: Array<{ from: string; to: string; accent: string }>;
}

const AD_TEMPLATES: AdTemplate[] = [
  {
    category: 'Varejo & Móveis',
    badge: 'QUEIMA DE ESTOQUE',
    emoji: '🛋️',
    prefixes: ['Casas', 'Magazine', 'Lojas', 'Empório', 'Central', 'Mega', 'Super', 'Hiper'],
    cores: ['Sol', 'Vitória', 'Horizonte', 'Brasil', 'Popular', 'Estrela', 'Paulista', 'União', 'Bahia', 'Planalto'],
    suffixes: ['Lar', 'Móveis', 'Center', 'Eletro', 'Magazine', 'Express', 'Conforto', 'Brasil'],
    headlines: [
      'SOFÁ RETRÁTIL 3 LUGARES',
      'GELADEIRA INOX FROST FREE',
      'TV 50" 4K ULTRA HD',
      'CAMA BOX QUEEN ORTOPÉDICA',
      'GUARDA-ROUPA CASAL 6 PORTAS',
      'FOGÃO 5 BOCAS MESA VIDRO',
      'MÁQUINA DE LAVAR 12KG',
      'AR-CONDICIONADO SPLIT 12.000 BTUs',
    ],
    slogans: [
      'Quer pagar menos? Vem pra cá agora!',
      'O menor preço do bairro, comprovado!',
      'Seu lar mais bonito sem pesar no bolso!',
      'Comprou hoje, montou amanhã!',
      'Preço de fábrica direto pra sua casa!',
    ],
    offers: [
      '10x sem juros no carnê',
      'Entrada só para daqui 60 dias',
      'Entrega grátis na cidade inteira',
      'Desconto de 35% à vista no PIX',
      'Parcela que cabe no seu salário',
    ],
    prices: ['R$ 899,00', 'R$ 1.299,00', 'R$ 1.499,00', 'R$ 699,90', 'R$ 2.199,00', '10x R$ 99,90', '12x R$ 119,00'],
    disclaimers: [
      'Oferta válida enquanto durar o estoque. Imagens meramente ilustrativas.',
      'Sujeito à aprovação de crédito na loja. Consulte condições no balcão.',
      'Válido para compras na unidade Centro e Praça do Horizonte.',
    ],
    jingles: ['♪ É preço baixo todo dia, só aqui na sua mão! ♪', '♪ Corre, corre, que vai acabar! ♪', '♪ Sua casa merece o melhor! ♪'],
    palettes: [
      { from: '#0f172a', to: '#1e3a8a', accent: '#facc15' },
      { from: '#450a0a', to: '#991b1b', accent: '#fde047' },
      { from: '#14532d', to: '#166534', accent: '#fbbf24' },
      { from: '#1e1b4b', to: '#4338ca', accent: '#38bdf8' },
    ],
  },
  {
    category: 'Supermercado',
    badge: 'TERÇA DO FEIRÃO',
    emoji: '🛒',
    prefixes: ['Super', 'Hiper', 'Mercado', 'Atacadão', 'Rede', 'Armazém', 'Empório'],
    cores: ['Bom Preço', 'Economia', 'Família', 'Acácias', 'Brisa', 'Verde', 'Nacional', 'Modelo', 'Avenida'],
    suffixes: ['Express', 'Mais', 'Super', 'Total', 'Preço Bom', 'Dia a Dia'],
    headlines: [
      'ARROZ 5KG + FEIJÃO 1KG',
      'CONTRAFILÉ FRESQUINHO KG',
      'CERVEJA PURO MALTE PACK',
      'HORTIFRUTI DIRETO DO CAMPO',
      'CESTA BÁSICA COMPLETA 32 ITENS',
      'CAFÉ TORRADO E MOÍDO 500G',
      'FRANGO RESFRIADO KG',
      'ÓLEO DE SOJA 900ML',
    ],
    slogans: [
      'Encha o carrinho gastando muito pouco!',
      'Frescor de verdade todo santo dia!',
      'Passou aqui, economizou de verdade!',
      'Qualidade que a sua família confia!',
    ],
    offers: [
      'Leve 3, pague 2 no setor de limpeza',
      'Clube do Cliente: +15% OFF no caixa',
      'Aberto todos os dias até as 22h',
      'Açougue selecionado na hora',
    ],
    prices: ['R$ 24,99', 'R$ 32,90/kg', 'R$ 4,89', 'R$ 119,90', 'R$ 14,50', 'R$ 39,90', 'R$ 6,99'],
    disclaimers: [
      'Preços sujeitos a alteração sem aviso prévio. Beba com moderação.',
      'Limite de 6 unidades por CPF. Não vendemos bebidas alcoólicas a menores.',
    ],
    jingles: ['♪ É oferta todo dia, vem encher seu carrinho! ♪', '♪ Economia de verdade é só aqui! ♪'],
    palettes: [
      { from: '#064e3b', to: '#047857', accent: '#fde047' },
      { from: '#7c2d12', to: '#c2410c', accent: '#fef08a' },
      { from: '#1e3a8a', to: '#0369a1', accent: '#f97316' },
    ],
  },
  {
    category: 'Veículos & Motos',
    badge: 'FEIRÃO DE SEMINOVOS',
    emoji: '🚗',
    prefixes: ['Auto', 'Mega', 'Brasil', 'Pátio', 'Top', 'Prime', 'Via'],
    cores: ['Car', 'Motors', 'Roda', 'Pista', 'Avenida', 'Sul', 'Oeste', 'Cidade', 'Velocity'],
    suffixes: ['Veículos', 'Multimarcas', 'Autos', 'Motos', 'Prime', 'Showroom'],
    headlines: [
      'HATCH 1.0 COMPLETO 2023',
      'SEDÃ AUTOMÁTICO ÚNICO DONO',
      'MOTO 160CC ZERA 0KM',
      'PICAPE FLEX PARA TRABALHO',
      'SUV FAMILIAR COM GARANTIA',
      'FINANCIAMENTO SEM ENTRADA',
    ],
    slogans: [
      'Saia de carro novo hoje mesmo!',
      'Taxa zero e avaliação justa no seu usado!',
      'Aprovamos seu cadastro em 5 minutos!',
      'Garantia de motor e câmbio por 1 ano!',
    ],
    offers: [
      'IPVA 2026 totalmente pago',
      'Transferência grátis fechando esta semana',
      'Primeira parcela para 90 dias',
      'Supervalorização do seu usado na troca',
    ],
    prices: ['48x R$ 899', 'R$ 54.900', 'R$ 16.490', 'R$ 79.900', '36x R$ 529', 'Entrada R$ 0'],
    disclaimers: [
      'Crédito sujeito à análise da financeira. CET informado na proposta.',
      'Garantia válida conforme manual de revisão da loja.',
    ],
    jingles: ['♪ Acelera pro feirão, seu carro novo tá na mão! ♪', '♪ Quem pesquisa, compra aqui! ♪'],
    palettes: [
      { from: '#111827', to: '#374151', accent: '#ef4444' },
      { from: '#0c4a6e', to: '#0284c7', accent: '#facc15' },
      { from: '#27272a', to: '#18181b', accent: '#22c55e' },
    ],
  },
  {
    category: 'Farmácia & Saúde',
    badge: 'GENÉRICOS ATÉ 70% OFF',
    emoji: '💊',
    prefixes: ['Drogaria', 'Farmácia', 'Rede', 'Saúde', 'Pharma', 'Popular'],
    cores: ['Vida', 'Bem-Estar', 'Brasil', 'Popular', 'Central', 'Mais Saúde', 'Alegria', 'Cuidado'],
    suffixes: ['Popular', 'FarMa', 'Saúde', '24h', 'Express', 'Total'],
    headlines: [
      'GENÉRICOS COM ATÉ 70% DE DESCONTO',
      'LINHA COMPLETA DE VITAMINAS',
      'FRALDAS PACOTE JUMBO EM OFERTA',
      'AFERIÇÃO DE PRESSÃO GRÁTIS',
      'PROTETOR SOLAR FPS 60 200ML',
      'KIT HIGIENE E PERFUMARIA',
    ],
    slogans: [
      'Cuidando de você e de quem você ama!',
      'Atendimento rápido e farmacêutico de plantão!',
      'Saúde não pode esperar — preço baixo de verdade!',
    ],
    offers: [
      'Delivery em até 25 minutos',
      'Na compra de 2 caixas, a 2ª sai pela metade',
      'Programa Farmácia Popular credenciado',
      'Desconto extra com CPF na nota',
    ],
    prices: ['A partir de R$ 4,99', 'R$ 29,90', 'R$ 49,90', '50% OFF', 'R$ 12,99', 'R$ 34,90'],
    disclaimers: [
      'Se persistirem os sintomas, o médico deverá ser consultado.',
      'Medicamentos sujeitos à prescrição médica não são vendidos sem receita.',
    ],
    jingles: ['♪ Na hora de cuidar da saúde, o menor preço está aqui! ♪'],
    palettes: [
      { from: '#0f172a', to: '#0e7490', accent: '#2dd4bf' },
      { from: '#14532d', to: '#059669', accent: '#ffffff' },
      { from: '#881337', to: '#be123c', accent: '#fecdd3' },
    ],
  },
  {
    category: 'Alimentação & Delivery',
    badge: 'PEDIU, CHEGOU QUENTINHO',
    emoji: '🍔',
    prefixes: ['Pizzaria', 'Churrascaria', 'Hamburgueria', 'Cantina', 'Pastelaria', 'Padaria', 'Restaurante'],
    cores: ['Sabor', 'Brasa', 'Dourada', 'Nona', 'Real', 'Estrela', 'Imperador', 'Bairro', 'Esquina'],
    suffixes: ['Grill', 'Express', 'Pizza', 'Lanches', 'Burger', 'Tradicional', 'Gourmet'],
    headlines: [
      'PIZZA GRANDE 8 PEDAÇOS + REFRI 2L',
      'COMBO DUPLO SMASH + FRITAS',
      'RODÍZIO DE CARNES NOBRES',
      'MARMITEX COMPLETA DO DIA',
      'PASTEL GIGANTE + CALDO DE CANA',
      'PÃO FRANCÊS QUENTINHO DE HORA EM HORA',
    ],
    slogans: [
      'Deu fome? A gente resolve em minutos!',
      'Feito no capricho, tempero de casa!',
      'Massa artesanal e recheio de verdade!',
    ],
    offers: [
      'Frete grátis no primeiro pedido',
      'Peça pelo telefone ou no balcão',
      'Borda recheada cortesia às quintas',
      'Aberto até as 23h30 no fim de semana',
    ],
    prices: ['R$ 49,90', 'R$ 29,90', 'R$ 18,00', 'R$ 64,90', 'R$ 12,50', 'R$ 36,90'],
    disclaimers: [
      'Taxa de entrega grátis válida para um raio de até 4km.',
      'Imagens ilustrativas. Promoção não cumulativa.',
    ],
    jingles: ['♪ Bateu aquela fome? Chama que chega voando! ♪'],
    palettes: [
      { from: '#7f1d1d', to: '#b91c1c', accent: '#fbbf24' },
      { from: '#451a03', to: '#92400e', accent: '#fde047' },
      { from: '#1c1917', to: '#44403c', accent: '#f97316' },
    ],
  },
  {
    category: 'Internet & Celular',
    badge: 'FIBRA ULTRA RÁPIDA',
    emoji: '📶',
    prefixes: ['Conecta', 'Fibra', 'Turbo', 'Net', 'Velocidade', 'Link', 'Sky'],
    cores: ['City', 'Brasil', 'Max', 'Total', 'Plus', 'Fast', 'Giga', 'Acácias'],
    suffixes: ['Telecom', 'Fibra', 'Internet', 'Net', 'Connect', 'Mobile'],
    headlines: [
      '600 MEGA DE FIBRA ÓPTICA',
      'WI-FI 6 INCLUSO NA INSTALAÇÃO',
      'PLANOS PARA JOGOS SEM LAG',
      'TROQUE DE CELULAR EM 12X',
      'INTERNET + TV + STREAMING',
    ],
    slogans: [
      'Navegue sem travar a casa inteira!',
      'Suporte técnico local em até 24h!',
      'Estabilidade de verdade na chuva ou no sol!',
    ],
    offers: [
      'Instalação totalmente grátis',
      '1º mês promocional por apenas R$ 49,90',
      'Sem fidelidade abusiva',
      'Roteador dual-band em comodato',
    ],
    prices: ['R$ 79,90/mês', 'R$ 99,90/mês', 'R$ 119,90/mês', 'R$ 69,90/mês', 'R$ 149,90/mês'],
    disclaimers: [
      'Consulte viabilidade técnica no seu endereço. Velocidade garantida via cabo.',
    ],
    jingles: ['♪ Ultra velocidade pra família toda curtir! ♪'],
    palettes: [
      { from: '#312e81', to: '#4f46e5', accent: '#22d3ee' },
      { from: '#0f172a', to: '#0284c7', accent: '#38bdf8' },
      { from: '#4c1d95', to: '#7c3aed', accent: '#f472b6' },
    ],
  },
  {
    category: 'Educação & Cursos',
    badge: 'MATRÍCULAS ABERTAS',
    emoji: '🎓',
    prefixes: ['Instituto', 'Centro', 'Colégio', 'Faculdade', 'Escola', 'Academia'],
    cores: ['Futuro', 'Horizonte', 'Saber', 'Brasil', 'Avança', 'Progresso', 'Carreira', 'Inova'],
    suffixes: ['Técnico', 'Educação', 'Cursos', 'Pro', 'Ensino', 'Plus'],
    headlines: [
      'CURSO TÉCNICO DE INFORMÁTICA',
      'INGLÊS DO BÁSICO AO AVANÇADO',
      'MECÂNICA E ELÉTRICA AUTOMOTIVA',
      'ADMINISTRAÇÃO E FINANÇAS',
      'PREPARATÓRIO PARA CONCURSOS',
    ],
    slogans: [
      'Invista hoje no salário de amanhã!',
      'Certificado válido em todo o território nacional!',
      'Aulas práticas com encaminhamento para estágio!',
    ],
    offers: [
      'Matrícula grátis para os 30 primeiros',
      'Bolsa de até 50% na prova agendada',
      'Material didático incluso',
      'Turmas manhã, noite e sábado',
    ],
    prices: ['R$ 89,90/mês', 'R$ 129,00/mês', 'R$ 159,90/mês', '50% OFF', 'R$ 69,00/mês'],
    disclaimers: [
      'Bolsas válidas para novos alunos conforme regulamento na secretaria.',
    ],
    jingles: ['♪ Seu futuro começa agora, venha estudar! ♪'],
    palettes: [
      { from: '#1e3a8a', to: '#1d4ed8', accent: '#fbbf24' },
      { from: '#134e4a', to: '#0f766e', accent: '#fde047' },
      { from: '#3b0764', to: '#6b21a8', accent: '#facc15' },
    ],
  },
  {
    category: 'Construção & Reforma',
    badge: 'TODA OBRA COM DESCONTO',
    emoji: '🧱',
    prefixes: ['Casa', 'Depósito', 'Mega', 'Central', 'Rei', 'Constru'],
    cores: ['Obra', 'Cimento', 'Tijolo', 'Reforma', 'Construtor', 'Avenida', 'Forte', 'Total'],
    suffixes: ['Materiais', 'Construção', 'Center', 'Lar', 'Forte', 'Acabamentos'],
    headlines: [
      'CIMENTO 50KG EM PROMOÇÃO',
      'PORCELANATO ACETINADO M²',
      'TINTA ACRÍLICA LATA 18L',
      'CAIXA D\'ÁGUA 1.000 LITROS',
      'KIT FERRAMENTAS 120 PEÇAS',
    ],
    slogans: [
      'Do alicerce ao acabamento com preço justo!',
      'Entrega rápida com caminhão próprio na sua obra!',
      'Orçamento sem compromisso na hora!',
    ],
    offers: [
      'Frete grátis acima de R$ 500',
      'Dividimos sua reforma em 12x',
      'Desconto especial para pedreiros',
    ],
    prices: ['R$ 31,90', 'R$ 44,90/m²', 'R$ 189,90', 'R$ 349,00', 'R$ 129,90'],
    disclaimers: [
      'Ofertas válidas somente para retirada ou entrega urbana.',
    ],
    jingles: ['♪ Construiu, reformou? Passa aqui que economizou! ♪'],
    palettes: [
      { from: '#451a03', to: '#b45309', accent: '#fef08a' },
      { from: '#1e293b', to: '#475569', accent: '#fb923c' },
      { from: '#713f12', to: '#a16207', accent: '#ffffff' },
    ],
  },
];

const STREETS = [
  'Av. das Acácias, 120',
  'Praça do Horizonte, 45',
  'Travessa da Brisa, 310',
  'Rua do Comércio, 88',
  'Av. Brasil, 1500',
  'Corredor Central, lj 14',
  'Esquina da Delegacia',
  'Rua Paulista, 77',
];

function hashPick<T>(arr: T[], seed: number): T {
  const idx = Math.abs(Math.floor(seed)) % arr.length;
  return arr[idx];
}

// Mix integers with splitmix-style hash so sequential ticks look completely varied.
function mixSeed(n: number): number {
  let x = (n + 0x9e3779b9) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return Math.abs(x ^ (x >>> 16));
}

export function generateCanal14Ad(seed: number): Canal14Ad {
  const s0 = mixSeed(seed * 7 + 13);
  const s1 = mixSeed(seed * 17 + 31);
  const s2 = mixSeed(seed * 29 + 53);
  const s3 = mixSeed(seed * 41 + 97);
  const s4 = mixSeed(seed * 59 + 11);
  const s5 = mixSeed(seed * 73 + 23);

  const tpl = hashPick(AD_TEMPLATES, s0);
  const prefix = hashPick(tpl.prefixes, s1);
  const core = hashPick(tpl.cores, s2);
  const suffix = hashPick(tpl.suffixes, s3);
  const brand = `${prefix} ${core} ${suffix}`.replace(/\s+/g, ' ').trim();
  const palette = hashPick(tpl.palettes, s4);

  const ddd = 11 + (s5 % 80);
  const mid = 3000 + (s2 % 6000);
  const end = 1000 + (s4 % 8999);

  return {
    id: `ad_${seed}_${s0.toString(36)}`,
    brand,
    category: tpl.category,
    headline: hashPick(tpl.headlines, s1 + s2),
    slogan: hashPick(tpl.slogans, s2 + s3),
    offer: hashPick(tpl.offers, s3 + s4),
    priceTag: hashPick(tpl.prices, s4 + s5),
    phone: `(${ddd}) 9${mid}-${end}`,
    address: hashPick(STREETS, s0 + s5),
    disclaimer: hashPick(tpl.disclaimers, s1 + s5),
    jingle: hashPick(tpl.jingles, s0 + s3),
    accentHex: palette.accent,
    bgFromHex: palette.from,
    bgToHex: palette.to,
    badge: tpl.badge,
    emoji: tpl.emoji,
    durationSec: 9,
  };
}

/** Approximate count of unique ad combinations available on Canal 14. */
export const CANAL_14_AD_COMBINATIONS = 250_000;

/** Classic Jornal Nacional theme music requested by user for breaking news (plays once). */
export const JN_THEME_VIDEO_ID = 'Y4qSjOehs80';

/** Low-volume looping suspense soundtrack requested by user after JN theme finishes. */
export const JN_SUSPENSE_VIDEO_ID = '7y4kJtkioFk';

/** Diverse Brazilian TV commercial queries so Canal 14 plays thousands of real YouTube video ads. */
export const CANAL14_REAL_AD_QUERIES: string[] = [
  'comercial tv brasileiro',
  'propaganda supermercado brasil',
  'comercial carro brasil',
  'comercial refrigerante brasil',
  'comercial cerveja brasil',
  'propaganda farmacia brasil',
  'comercial banco brasil',
  'comercial fast food brasil',
  'propaganda loja moveis brasil',
  'comercial celular brasil',
  'comercial internet fibra brasil',
  'comercial tv brasil 2024',
  'comercial tv brasil 2025',
  'comercial eletrodomestico brasil',
  'propaganda delivery brasil',
  'comercial chocolate brasil',
  'comercial cafe brasil',
  'propaganda tenis esportivo brasil',
  'comercial sabao detergente brasil',
  'comercial colchao brasil',
  'comercial seguro carro brasil',
  'comercial moto brasil',
  'comercial shampoo perfume brasil',
  'propaganda construcao brasil',
  'comercial faculdade curso brasil',
  'comercial tv antigo brasil classico',
  'melhores comerciais brasileiros tv',
  'propaganda varejo black friday brasil',
  'comercial loja departamento brasil',
  'comercial companhia aerea viagem brasil',
  'comercial posto gasolina brasil',
  'propaganda pizza lanches brasil',
];
