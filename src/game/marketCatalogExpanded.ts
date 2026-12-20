import type { MarketProduct, ProductCategory, ProductShape } from './marketCatalog';

interface CategoryPalette {
  bg: string;
  accent: string;
  text: string;
}

interface ProductGroupSpec {
  category: ProductCategory;
  brands: string[];
  items: Array<{
    base: string;
    variants: string[];
    weights: string[];
    basePrice: number;
    shape: ProductShape;
    consume: string;
    badge?: string;
    size?: [number, number, number];
  }>;
  palettes: CategoryPalette[];
}

const DEFAULT_SIZES: Record<ProductShape, [number, number, number]> = {
  bag: [0.24, 0.34, 0.14],
  box: [0.22, 0.28, 0.14],
  carton: [0.14, 0.34, 0.12],
  bottle: [0.14, 0.36, 0.14],
  can: [0.12, 0.26, 0.12],
  loaf: [0.32, 0.22, 0.18],
  fruit: [0.22, 0.2, 0.2],
  tray: [0.28, 0.1, 0.22],
  spray: [0.14, 0.38, 0.12],
  jar: [0.16, 0.26, 0.16],
  tub: [0.24, 0.18, 0.24],
  pouch: [0.2, 0.3, 0.1],
};

const GROUPS: ProductGroupSpec[] = [
  {
    category: 'Grãos & Mercearia',
    brands: ['Tio João', 'Camil', 'Kicaldo', 'Yoki', 'Urbano', 'Prato Fino', 'Renata', 'Barilla', 'Adria', 'Heinz', 'Fugini', 'Quero'],
    palettes: [
      { bg: '#1d4ed8', accent: '#facc15', text: '#ffffff' },
      { bg: '#dc2626', accent: '#fef3c7', text: '#ffffff' },
      { bg: '#15803d', accent: '#fde047', text: '#ffffff' },
      { bg: '#ea580c', accent: '#ffffff', text: '#ffffff' },
      { bg: '#0f766e', accent: '#fef08a', text: '#ffffff' },
      { bg: '#991b1b', accent: '#f59e0b', text: '#fef9c3' },
    ],
    items: [
      { base: 'Arroz', variants: ['Branco Tipo 1', 'Parboilizado', 'Integral', 'Arbóreo', 'Jasmim', 'Negro'], weights: ['1 kg', '2 kg', '5 kg'], basePrice: 8.9, shape: 'bag', consume: 'Preparou um arroz soltinho!', badge: 'TIPO 1' },
      { base: 'Feijão', variants: ['Carioca', 'Preto', 'Fradinho', 'Branco', 'Rajado'], weights: ['1 kg', '2 kg'], basePrice: 8.4, shape: 'bag', consume: 'Feijão fresquinho no prato!', badge: 'SAFRA' },
      { base: 'Macarrão', variants: ['Espaguete', 'Parafuso', 'Penne', 'Talharim', 'Lasanha', 'Conchinha'], weights: ['500 g', '1 kg'], basePrice: 5.2, shape: 'bag', consume: 'Cozinhou uma macarronada deliciosa!', badge: 'SÊMOLA' },
      { base: 'Molho de Tomate', variants: ['Tradicional', 'Manjericão', 'Bolonhesa', 'Picante', 'Ervas Finas'], weights: ['300 g', '520 g'], basePrice: 3.49, shape: 'pouch', consume: 'Temperou a massa com molho!', badge: 'PURO' },
      { base: 'Farinha', variants: ['de Trigo Especial', 'de Mandioca', 'de Rosca', 'de Milho Flocada'], weights: ['500 g', '1 kg'], basePrice: 5.8, shape: 'bag', consume: 'Guardou a farinha na despensa!', badge: 'EXTRA' },
      { base: 'Açúcar', variants: ['Refinado', 'Cristal', 'Demerara', 'Mascavo'], weights: ['1 kg', '2 kg'], basePrice: 5.4, shape: 'bag', consume: 'Guardou o açúcar na despensa!' },
      { base: 'Óleo', variants: ['de Soja', 'de Girassol', 'de Canola', 'de Milho'], weights: ['900 ml'], basePrice: 8.5, shape: 'bottle', consume: 'Guardou o óleo na cozinha!' },
      { base: 'Azeite', variants: ['Extra Virgem', 'Clássico', 'Orgânico'], weights: ['250 ml', '500 ml'], basePrice: 28.9, shape: 'bottle', consume: 'Temperou o prato com azeite!', badge: 'VIRGEM' },
      { base: 'Atum Sólido', variants: ['ao Óleo', 'em Água', 'Defumado'], weights: ['170 g'], basePrice: 9.9, shape: 'can', consume: 'Preparou um lanche com atum!' },
      { base: 'Milho Verde', variants: ['em Conserva', 'Vaporizado', 'com Ervilha'], weights: ['170 g', '200 g'], basePrice: 4.5, shape: 'can', consume: 'Adicionou milho na receita!' },
      { base: 'Maionese', variants: ['Tradicional', 'com Alho', 'Limão', 'Defumada'], weights: ['250 g', '500 g'], basePrice: 9.2, shape: 'jar', consume: 'Deixou o lanche mais cremoso!' },
      { base: 'Ketchup', variants: ['Tradicional', 'Picante', 'Bacon', 'Zero Açúcar'], weights: ['397 g', '567 g'], basePrice: 11.4, shape: 'bottle', consume: 'Colocou ketchup no sanduíche!' },
      { base: 'Sal', variants: ['Refinado', 'Grosso Churrasco', 'Marinho', 'Rosa do Himalaia'], weights: ['500 g', '1 kg'], basePrice: 3.9, shape: 'bag', consume: 'Guardou o sal no armário!' },
      { base: 'Tempero Pronto', variants: ['Carne', 'Frango', 'Legumes', 'Alho e Sal'], weights: ['60 g', '300 g'], basePrice: 5.5, shape: 'jar', consume: 'Temperou o jantar!' },
    ],
  },
  {
    category: 'Bebidas',
    brands: ['Coca-Cola', 'Guaraná', 'Fanta', 'Sprite', 'Pepsi', 'Del Valle', 'Maguary', 'Crystal', 'Lipton', 'Red Bull', 'Monster', 'Heineken'],
    palettes: [
      { bg: '#b91c1c', accent: '#ffffff', text: '#ffffff' },
      { bg: '#15803d', accent: '#facc15', text: '#ffffff' },
      { bg: '#0284c7', accent: '#e0f2fe', text: '#ffffff' },
      { bg: '#ea580c', accent: '#fef08a', text: '#ffffff' },
      { bg: '#1e293b', accent: '#38bdf8', text: '#ffffff' },
      { bg: '#7c3aed', accent: '#f8fafc', text: '#ffffff' },
    ],
    items: [
      { base: 'Refrigerante Cola', variants: ['Original', 'Sem Açúcar', 'Limão', 'Café'], weights: ['350 ml', '600 ml', '1.5 L', '2 L'], basePrice: 4.5, shape: 'bottle', consume: 'Bebeu um refri trincando!', badge: 'GELADA' },
      { base: 'Refrigerante Guaraná', variants: ['Original', 'Zero', 'Açaí', 'Laranja'], weights: ['350 ml', '1 L', '2 L'], basePrice: 4.2, shape: 'can', consume: 'Tomou um guaraná geladinho!' },
      { base: 'Suco Néctar', variants: ['Laranja', 'Uva', 'Manga', 'Pêssego', 'Maracujá', 'Goiaba'], weights: ['200 ml', '1 L'], basePrice: 3.9, shape: 'carton', consume: 'Tomou um suco refrescante!', badge: 'FRUTA' },
      { base: 'Suco Integral', variants: ['Uva Tinto', 'Laranja', 'Maçã', 'Tangerina'], weights: ['900 ml', '1.5 L'], basePrice: 11.9, shape: 'bottle', consume: 'Suco 100% natural!', badge: '100%' },
      { base: 'Água Mineral', variants: ['Sem Gás', 'Com Gás', 'Limão', 'Tônica'], weights: ['500 ml', '1.5 L'], basePrice: 2.5, shape: 'bottle', consume: 'Hidratado e renovado!' },
      { base: 'Chá Gelado', variants: ['Pêssego', 'Limão', 'Frutas Vermelhas', 'Verde'], weights: ['350 ml', '1 L'], basePrice: 4.8, shape: 'bottle', consume: 'Tomou um chá gelado!' },
      { base: 'Energético', variants: ['Clássico', 'Zero', 'Tropical', 'Manga Loco', 'Melancia'], weights: ['250 ml', '473 ml'], basePrice: 8.9, shape: 'can', consume: 'Energia no máximo!', badge: 'ENERGY' },
      { base: 'Isotônico', variants: ['Limão', 'Uva', 'Laranja', 'Frutas Cítricas', 'Morango'], weights: ['500 ml'], basePrice: 5.5, shape: 'bottle', consume: 'Repôs as energias!' },
      { base: 'Cerveja 0.0%', variants: ['Pilsen', 'Puro Malte', 'Trigo', 'IPA Zero'], weights: ['330 ml', '350 ml'], basePrice: 5.9, shape: 'can', consume: 'Bebeu uma gelada 0.0%!', badge: '0.0%' },
      { base: 'Água de Coco', variants: ['Integral', 'com Limão', 'Natural'], weights: ['200 ml', '1 L'], basePrice: 6.4, shape: 'carton', consume: 'Refrescante água de coco!' },
      { base: 'Bebida Vegetal', variants: ['Aveia', 'Amêndoa', 'Coco', 'Soja Baunilha'], weights: ['1 L'], basePrice: 12.9, shape: 'carton', consume: 'Tomou bebida vegetal!' },
    ],
  },
  {
    category: 'Padaria & Frios',
    brands: ['Pullmann', 'Wickbold', 'Seven Boys', 'Bauducco', 'Visconti', 'Tirolez', 'Sadia', 'Perdigão', 'Seara', 'Polenghi'],
    palettes: [
      { bg: '#ea580c', accent: '#fef3c7', text: '#ffffff' },
      { bg: '#d97706', accent: '#ffffff', text: '#ffffff' },
      { bg: '#b91c1c', accent: '#facc15', text: '#ffffff' },
      { bg: '#ca8a04', accent: '#fef9c3', text: '#0f172a' },
      { bg: '#92400e', accent: '#fde68a', text: '#ffffff' },
    ],
    items: [
      { base: 'Pão de Forma', variants: ['Tradicional', 'Integral', '12 Grãos', 'Artesanal', 'Zero Açúcar'], weights: ['400 g', '500 g'], basePrice: 9.2, shape: 'loaf', consume: 'Comeu uma fatia de pão macio!', badge: 'MACIO' },
      { base: 'Pão de Hambúrguer', variants: ['Brioche', 'Australiano', 'Tradicional', 'com Gergelim'], weights: ['200 g', '400 g'], basePrice: 8.9, shape: 'bag', consume: 'Preparou um hambúrguer!' },
      { base: 'Torrada', variants: ['Tradicional', 'Integral', 'Multigrãos', 'Levemente Salgada'], weights: ['142 g'], basePrice: 5.5, shape: 'box', consume: 'Torradinha crocante!' },
      { base: 'Bolo Caseiro', variants: ['Chocolate', 'Laranja', 'Fubá', 'Cenoura', 'Baunilha'], weights: ['250 g', '400 g'], basePrice: 9.9, shape: 'box', consume: 'Saboreou uma fatia de bolo!', badge: 'FOFINHO' },
      { base: 'Queijo', variants: ['Mussarela Fatiada', 'Prato Fatiado', 'Cheddar', 'Minas Frescal', 'Parmesão', 'Provolone'], weights: ['150 g', '300 g'], basePrice: 13.9, shape: 'tray', consume: 'Fez um misto quente com queijo!', badge: 'FRIOS' },
      { base: 'Presunto', variants: ['Cozido', 'de Peru', 'de Parma', 'Magro'], weights: ['150 g', '300 g'], basePrice: 11.4, shape: 'tray', consume: 'Montou um sanduíche caprichado!' },
      { base: 'Mortadela', variants: ['Tradicional', 'Defumada', 'de Frango', 'Bolognesa'], weights: ['200 g', '400 g'], basePrice: 8.5, shape: 'tray', consume: 'Pão com mortadela clássico!' },
      { base: 'Peito de Peru', variants: ['Defumado', 'Light', 'Ervas'], weights: ['180 g'], basePrice: 14.9, shape: 'tray', consume: 'Lanche leve com peito de peru!' },
      { base: 'Salame', variants: ['Italiano', 'Hamburguês', 'Pepperoni'], weights: ['100 g', '150 g'], basePrice: 13.5, shape: 'tray', consume: 'Petisco de salame fatiado!' },
      { base: 'Pão de Queijo', variants: ['Tradicional', 'Coquetel', 'com Recheio'], weights: ['400 g', '1 kg'], basePrice: 14.9, shape: 'bag', consume: 'Pão de queijo quentinho!' },
    ],
  },
  {
    category: 'Laticínios',
    brands: ['Italac', 'Piracanjuba', 'Parmalat', 'Nestlé', 'Danone', 'Vigor', 'Batavo', 'Qualy', 'Liza', 'Elegê'],
    palettes: [
      { bg: '#0284c7', accent: '#ffffff', text: '#ffffff' },
      { bg: '#0369a1', accent: '#facc15', text: '#ffffff' },
      { bg: '#ec4899', accent: '#ffffff', text: '#ffffff' },
      { bg: '#2563eb', accent: '#e0f2fe', text: '#ffffff' },
      { bg: '#f59e0b', accent: '#1e3a8a', text: '#0f172a' },
    ],
    items: [
      { base: 'Leite UHT', variants: ['Integral', 'Desnatado', 'Semidesnatado', 'Zero Lactose'], weights: ['1 L'], basePrice: 5.49, shape: 'carton', consume: 'Bebeu um copo de leite fresco!', badge: 'UHT' },
      { base: 'Iogurte', variants: ['Morango', 'Natural', 'Coco', 'Frutas Vermelhas', 'Grego Baunilha', 'Pêssego'], weights: ['170 g', '500 g', '900 g'], basePrice: 4.5, shape: 'tub', consume: 'Tomou um iogurte cremoso!', badge: 'CREMOSO' },
      { base: 'Requeijão', variants: ['Tradicional', 'Light', 'Cheddar', 'Ervas Finas'], weights: ['200 g', '400 g'], basePrice: 8.9, shape: 'tub', consume: 'Passou requeijão no pão!' },
      { base: 'Manteiga', variants: ['Com Sal', 'Sem Sal', 'Extra Cremosa'], weights: ['200 g', '500 g'], basePrice: 12.9, shape: 'tub', consume: 'Derreteu manteiga no pão quente!' },
      { base: 'Margarina', variants: ['Cremosa', 'Com Sal', 'Sem Sal', 'Sabor Manteiga'], weights: ['250 g', '500 g'], basePrice: 7.4, shape: 'tub', consume: 'Guardou a margarina na geladeira!' },
      { base: 'Leite Condensado', variants: ['Integral', 'Semidesnatado', 'Moça'], weights: ['395 g'], basePrice: 6.9, shape: 'carton', consume: 'Pronto para fazer brigadeiro!', badge: 'DOCE' },
      { base: 'Creme de Leite', variants: ['Tradicional', 'Leve', 'Frescor'], weights: ['200 g', '300 g'], basePrice: 3.9, shape: 'carton', consume: 'Perfeito para sobremesa!' },
      { base: 'Cream Cheese', variants: ['Tradicional', 'Light', 'Ervas'], weights: ['150 g', '300 g'], basePrice: 10.9, shape: 'tub', consume: 'Passou cream cheese na torrada!' },
      { base: 'Bebida Láctea', variants: ['Chocolate', 'Vitamina de Frutas', 'Morango', 'Cappuccino'], weights: ['200 ml', '1 L'], basePrice: 3.5, shape: 'carton', consume: 'Bebeu achocolatado gelado!' },
    ],
  },
  {
    category: 'Açougue & Congelados',
    brands: ['Sadia', 'Perdigão', 'Seara', 'Friboi', 'Swift', 'Aurora', 'McCain', 'Kibon', 'Frooty', 'Pif Paf'],
    palettes: [
      { bg: '#991b1b', accent: '#facc15', text: '#ffffff' },
      { bg: '#b91c1c', accent: '#ffffff', text: '#ffffff' },
      { bg: '#1e3a8a', accent: '#38bdf8', text: '#ffffff' },
      { bg: '#7c2d12', accent: '#fdba74', text: '#ffffff' },
      { bg: '#4c1d95', accent: '#f472b6', text: '#ffffff' },
    ],
    items: [
      { base: 'Frango', variants: ['Peito Filé', 'Coxa e Sobrecoxa', 'Asa', 'Inteiro Temperado', 'Sassami'], weights: ['500 g', '1 kg'], basePrice: 17.9, shape: 'tray', consume: 'Assou um frango suculento!', badge: 'FRESCO' },
      { base: 'Carne Bovina', variants: ['Patinho Moído', 'Alcatra', 'Contrafilé', 'Picanha', 'Acém', 'Maminha'], weights: ['500 g', '1 kg'], basePrice: 28.9, shape: 'tray', consume: 'Fez um belo churrasco!', badge: 'BOVINA' },
      { base: 'Carne Suína', variants: ['Bisteca', 'Lombo', 'Costela', 'Linguiça Toscana', 'Calabresa'], weights: ['500 g', '800 g'], basePrice: 18.5, shape: 'tray', consume: 'Preparou carne suína temperada!' },
      { base: 'Peixe Congelado', variants: ['Filé de Tilápia', 'Salmão', 'Merluza', 'Sardinha', 'Camarão'], weights: ['400 g', '800 g'], basePrice: 26.9, shape: 'bag', consume: 'Grelhou um peixe fresquinho!' },
      { base: 'Pizza Congelada', variants: ['Calabresa', 'Mussarela', 'Portuguesa', 'Frango c/ Catupiry', '4 Queijos'], weights: ['460 g'], basePrice: 17.9, shape: 'box', consume: 'Assou uma pizza quentinha!', badge: 'FORNO' },
      { base: 'Lasanha', variants: ['Bolonhesa', '4 Queijos', 'Frango', 'Presunto e Queijo'], weights: ['600 g', '1 kg'], basePrice: 15.9, shape: 'box', consume: 'Jantar garantido com lasanha!' },
      { base: 'Hambúrguer', variants: ['Bovino', 'Picanha', 'Frango', 'Artesanal'], weights: ['360 g', '672 g'], basePrice: 14.5, shape: 'box', consume: 'Fritou hambúrguer na chapa!' },
      { base: 'Nuggets', variants: ['Frango Tradicional', 'Crocante', 'com Queijo'], weights: ['300 g', '700 g'], basePrice: 12.9, shape: 'box', consume: 'Nuggets bem crocantes!' },
      { base: 'Batata Frita', variants: ['Corte Tradicional', 'Ondulada', 'Noisette', 'Rústica'], weights: ['400 g', '720 g'], basePrice: 13.5, shape: 'bag', consume: 'Batata frita sequinha!' },
      { base: 'Sorvete', variants: ['Chocolate', 'Creme', 'Morango', 'Flocos', 'Napolitano', 'Açaí'], weights: ['1.5 L', '2 L'], basePrice: 23.9, shape: 'tub', consume: 'Tomou um sorvete gelado!', badge: 'GELADO' },
    ],
  },
  {
    category: 'Hortifrúti',
    brands: ['Hortifrúti', 'Fazenda Verde', 'Campo Fresco', 'Orgânicos BR'],
    palettes: [
      { bg: '#16a34a', accent: '#facc15', text: '#ffffff' },
      { bg: '#dc2626', accent: '#16a34a', text: '#ffffff' },
      { bg: '#facc15', accent: '#713f12', text: '#422006' },
      { bg: '#ea580c', accent: '#16a34a', text: '#ffffff' },
      { bg: '#7e22ce', accent: '#22c55e', text: '#ffffff' },
    ],
    items: [
      { base: 'Banana', variants: ['Prata', 'Nanica', 'da Terra', 'Maçã'], weights: ['1 kg', 'Cacho'], basePrice: 6.9, shape: 'fruit', consume: 'Comeu uma banana docinha!', badge: 'FRESCA' },
      { base: 'Maçã', variants: ['Gala', 'Fuji', 'Verde', 'Turma'], weights: ['1 kg', 'Bandeja'], basePrice: 9.5, shape: 'fruit', consume: 'Comeu uma maçã crocante!' },
      { base: 'Laranja', variants: ['Pera', 'Lima', 'Bahia', 'Suco'], weights: ['1 kg', '2 kg'], basePrice: 5.9, shape: 'fruit', consume: 'Laranja fresquinha!' },
      { base: 'Uva', variants: ['Vitória s/ Semente', 'Thompson Verde', 'Niágara', 'Itália'], weights: ['500 g', '1 kg'], basePrice: 11.9, shape: 'fruit', consume: 'Uvas bem docinhas!' },
      { base: 'Tomate', variants: ['Italiano', 'Salada', 'Cereja', 'Cármen'], weights: ['500 g', '1 kg'], basePrice: 8.9, shape: 'fruit', consume: 'Cortou tomate para salada!' },
      { base: 'Batata', variants: ['Inglesa', 'Doce', 'Asterix', 'Lavada'], weights: ['1 kg', '2 kg'], basePrice: 6.5, shape: 'fruit', consume: 'Guardou as batatas!' },
      { base: 'Cenoura', variants: ['Extra', 'Baby', 'Orgânica'], weights: ['500 g', '1 kg'], basePrice: 6.2, shape: 'fruit', consume: 'Cenoura fresquinha!' },
      { base: 'Alface', variants: ['Crespa', 'Americana', 'Roxa', 'Lisa'], weights: ['1 unidade'], basePrice: 3.9, shape: 'fruit', consume: 'Fez uma salada verde!' },
      { base: 'Cebola', variants: ['Branca', 'Roxa', 'Nacional'], weights: ['1 kg'], basePrice: 6.8, shape: 'fruit', consume: 'Cebola fresca para tempero!' },
      { base: 'Ovos', variants: ['Brancos', 'Caipira', 'Vermelhos', 'Jumbo'], weights: ['12 un', '20 un', '30 un'], basePrice: 11.9, shape: 'tray', consume: 'Fritou um ovo caprichado!', badge: 'GRANJA' },
      { base: 'Morango', variants: ['Selecionado', 'Orgânico'], weights: ['250 g', '500 g'], basePrice: 9.9, shape: 'fruit', consume: 'Comeu morangos frescos!' },
      { base: 'Brócolis', variants: ['Ninja', 'Comum', 'Higienizado'], weights: ['300 g', '1 unidade'], basePrice: 7.5, shape: 'fruit', consume: 'Verdura saudável na mesa!' },
    ],
  },
  {
    category: 'Doces & Lanches',
    brands: ['Oreo', 'Lacta', 'Garoto', 'Nestlé', 'Bis', 'Ruffles', 'Doritos', 'Cheetos', 'Bauducco', 'Piraquê', 'Marilan', 'Trident'],
    palettes: [
      { bg: '#1e3a8a', accent: '#60a5fa', text: '#ffffff' },
      { bg: '#7c2d12', accent: '#facc15', text: '#fef9c3' },
      { bg: '#db2777', accent: '#ffffff', text: '#ffffff' },
      { bg: '#dc2626', accent: '#fde047', text: '#ffffff' },
      { bg: '#6d28d9', accent: '#fef08a', text: '#ffffff' },
    ],
    items: [
      { base: 'Biscoito Recheado', variants: ['Chocolate', 'Morango', 'Baunilha', 'Limão', 'Negresco', 'Oreo'], weights: ['90 g', '140 g'], basePrice: 4.5, shape: 'box', consume: 'Comeu biscoito recheado!', badge: 'CROCANTE' },
      { base: 'Biscoito Salgado', variants: ['Cream Cracker', 'Água e Sal', 'Maizena', 'Gergelim', 'Integral'], weights: ['160 g', '400 g'], basePrice: 5.2, shape: 'bag', consume: 'Lanchou biscoito crocante!' },
      { base: 'Chocolate Barra', variants: ['Ao Leite', 'Meio Amargo', 'Branco', 'Castanha', 'Avelã', 'Crocante'], weights: ['80 g', '90 g', '165 g'], basePrice: 6.9, shape: 'box', consume: 'Saboreou um chocolate delicioso!', badge: 'CACAU' },
      { base: 'Wafer', variants: ['Chocolate', 'Morango', 'Limão', 'Avelã', 'Torta Holandesa'], weights: ['115 g', '140 g'], basePrice: 4.2, shape: 'bag', consume: 'Wafer levinho e doce!' },
      { base: 'Salgadinho Batata', variants: ['Original', 'Cebola e Salsa', 'Churrasco', 'Sour Cream'], weights: ['76 g', '134 g'], basePrice: 8.5, shape: 'bag', consume: 'Salgadinho crocante na hora!', badge: 'CHIPS' },
      { base: 'Tortilla Nacho', variants: ['Queijo Nacho', 'Sweet Chili', 'Original', 'Dinamita'], weights: ['84 g', '140 g'], basePrice: 9.2, shape: 'bag', consume: 'Crocante demais!' },
      { base: 'Amendoim', variants: ['Japonês', 'Torrado Salgado', 'Caramelizado', 'Pimenta'], weights: ['120 g', '250 g'], basePrice: 5.9, shape: 'bag', consume: 'Petiscou amendoim!' },
      { base: 'Pipoca Micro-ondas', variants: ['Manteiga', 'Natural', 'Bacon', 'Caramelo'], weights: ['90 g', '100 g'], basePrice: 4.4, shape: 'bag', consume: 'Pipoca pronta para o filme!' },
      { base: 'Barra de Cereal', variants: ['Banana c/ Chocolate', 'Morango', 'Castanha', 'Aveia e Mel'], weights: ['3 un', '6 un'], basePrice: 6.9, shape: 'box', consume: 'Energia rápida e saudável!' },
      { base: 'Caixa de Bombom', variants: ['Sortidos', 'Ao Leite', 'Ouro Branco', 'Sonho de Valsa'], weights: ['250 g', '300 g'], basePrice: 13.9, shape: 'box', consume: 'Abriu a caixa de bombons!', badge: 'FESTA' },
    ],
  },
  {
    category: 'Café & Matinais',
    brands: ['Pilão', 'Melitta', '3 Corações', 'Nescafé', 'Nescau', 'Toddy', 'Quaker', 'Kellogg\'s', 'Nesfit', 'Jasmine'],
    palettes: [
      { bg: '#78350f', accent: '#facc15', text: '#fef9c3' },
      { bg: '#991b1b', accent: '#f59e0b', text: '#fef9c3' },
      { bg: '#b45309', accent: '#ffffff', text: '#ffffff' },
      { bg: '#0f766e', accent: '#fde68a', text: '#ffffff' },
    ],
    items: [
      { base: 'Café Torrado', variants: ['Tradicional', 'Extraforte', 'Gourmet', 'Descafeinado', 'Orgânico'], weights: ['250 g', '500 g'], basePrice: 16.9, shape: 'box', consume: 'Passou um cafezinho fresco!', badge: 'TORRADO' },
      { base: 'Café Solúvel', variants: ['Tradição', 'Matinal', 'Cappuccino', 'Suave'], weights: ['100 g', '200 g'], basePrice: 14.5, shape: 'jar', consume: 'Café instantâneo bem quente!' },
      { base: 'Achocolatado', variants: ['Original', 'Light', 'Radical', 'Power'], weights: ['370 g', '750 g'], basePrice: 10.9, shape: 'can', consume: 'Achocolatado cremoso!' },
      { base: 'Cereal Matinal', variants: ['Sucrilhos', 'Chocolate', 'Mel e Aveia', 'Integral'], weights: ['240 g', '690 g'], basePrice: 14.9, shape: 'box', consume: 'Café da manhã reforçado!', badge: 'FIBRAS' },
      { base: 'Aveia', variants: ['Flocos Finos', 'Flocos Grossos', 'Farelo'], weights: ['170 g', '450 g'], basePrice: 6.5, shape: 'box', consume: 'Mingau ou vitamina nutritiva!' },
      { base: 'Granola', variants: ['Tradicional', 'Castanhas', 'Frutas Secas', 'Zero Açúcar'], weights: ['250 g', '800 g'], basePrice: 11.9, shape: 'pouch', consume: 'Granola crocante com iogurte!' },
      { base: 'Geleia', variants: ['Morango', 'Uva', 'Amora', 'Damasco', 'Laranja'], weights: ['230 g', '320 g'], basePrice: 11.5, shape: 'jar', consume: 'Passou geleia na torrada!' },
      { base: 'Mel Puro', variants: ['Silvestre', 'Flor de Laranjeira', 'Orgânico'], weights: ['250 g', '500 g'], basePrice: 17.9, shape: 'jar', consume: 'Adoçou com mel puro!' },
    ],
  },
  {
    category: 'Limpeza & Higiene',
    brands: ['OMO', 'Ariel', 'Ypê', 'Comfort', 'Downy', 'Veja', 'Pinho Sol', 'Dove', 'Lux', 'Pantene', 'Colgate', 'Rexona', 'Neve', 'Nivea'],
    palettes: [
      { bg: '#2563eb', accent: '#ef4444', text: '#ffffff' },
      { bg: '#0ea5e9', accent: '#ffffff', text: '#ffffff' },
      { bg: '#0891b2', accent: '#facc15', text: '#ffffff' },
      { bg: '#14b8a6', accent: '#ffffff', text: '#0f172a' },
      { bg: '#db2777', accent: '#fce7f3', text: '#ffffff' },
      { bg: '#4f46e5', accent: '#e0e7ff', text: '#ffffff' },
    ],
    items: [
      { base: 'Sabão em Pó', variants: ['Lavagem Perfeita', 'Puro Cuidado', 'Multiação', 'Branco Absoluto'], weights: ['800 g', '1.6 kg', '2.4 kg'], basePrice: 14.9, shape: 'box', consume: 'Roupas limpas e cheirosas!', badge: 'ATIVO' },
      { base: 'Sabão Líquido', variants: ['Concentrado', 'Roupas Delicadas', 'Esporte', 'Bebê'], weights: ['1 L', '3 L'], basePrice: 22.9, shape: 'pouch', consume: 'Roupa impecável!' },
      { base: 'Amaciante', variants: ['Brisa Azul', 'Lavanda', 'Floral', 'Concentrado', 'Sensível'], weights: ['500 ml', '1.5 L', '2 L'], basePrice: 11.9, shape: 'bottle', consume: 'Cheirinho de roupa macia!' },
      { base: 'Detergente', variants: ['Neutro', 'Limão', 'Coco', 'Maçã', 'Clear'], weights: ['500 ml'], basePrice: 2.89, shape: 'bottle', consume: 'Louça brilhando!' },
      { base: 'Limpador Multiuso', variants: ['Original', 'Campestre', 'Cítrico', 'Perfumado'], weights: ['500 ml'], basePrice: 6.9, shape: 'spray', consume: 'Casa limpa e brilhando!', badge: 'SPRAY' },
      { base: 'Desinfetante', variants: ['Pinho', 'Lavanda', 'Eucalipto', 'Marinho', 'Talco'], weights: ['1 L', '2 L'], basePrice: 8.5, shape: 'bottle', consume: 'Ambiente perfumado e limpo!' },
      { base: 'Água Sanitária', variants: ['Tradicional', 'Perfumada', 'Gel'], weights: ['1 L', '2 L'], basePrice: 5.5, shape: 'bottle', consume: 'Desinfecção garantida!' },
      { base: 'Shampoo', variants: ['Hidratação', 'Reconstrução', 'Anticaspa', 'Cachos', 'Brilho'], weights: ['200 ml', '400 ml'], basePrice: 16.9, shape: 'bottle', consume: 'Cabelo cheiroso e sedoso!' },
      { base: 'Condicionador', variants: ['Nutrição', 'Reparação', 'Cachos', 'Liso'], weights: ['200 ml', '400 ml'], basePrice: 17.9, shape: 'bottle', consume: 'Fios macios e hidratados!' },
      { base: 'Sabonete', variants: ['Original', 'Aloe Vera', 'Lavanda', 'Erva Doce', 'Karité'], weights: ['85 g', '6 un'], basePrice: 3.5, shape: 'box', consume: 'Banho refrescante!' },
      { base: 'Creme Dental', variants: ['Total', 'Branqueador', 'Menta Forte', 'Sensível'], weights: ['70 g', '90 g'], basePrice: 5.9, shape: 'box', consume: 'Sorriso limpo e fresco!' },
      { base: 'Desodorante', variants: ['Dry', 'Invisible', 'Clinical', 'Bamboo', 'Fresh'], weights: ['150 ml'], basePrice: 14.9, shape: 'can', consume: 'Proteção o dia inteiro!' },
      { base: 'Papel Higiênico', variants: ['Folha Dupla', 'Folha Tripla', 'Neutro', 'Perfumado'], weights: ['4 rolos', '12 rolos', '16 rolos'], basePrice: 12.9, shape: 'bag', consume: 'Estoque do banheiro garantido!' },
    ],
  },
  {
    category: 'Bebê & Infantil',
    brands: ['Pampers', 'Huggies', 'PomPom', 'Johnson\'s', 'Granado', 'Nestlé Mucilon', 'Aptamil'],
    palettes: [
      { bg: '#38bdf8', accent: '#ffffff', text: '#0f172a' },
      { bg: '#06b6d4', accent: '#fde047', text: '#ffffff' },
      { bg: '#f472b6', accent: '#ffffff', text: '#ffffff' },
      { bg: '#a78bfa', accent: '#f8fafc', text: '#ffffff' },
    ],
    items: [
      { base: 'Fralda Descartável', variants: ['P', 'M', 'G', 'XG', 'XXG'], weights: ['30 un', '50 un', '70 un'], basePrice: 44.9, shape: 'bag', consume: 'Pacote de fraldas guardado!', badge: 'CONFORTO' },
      { base: 'Lenço Umedecido', variants: ['Suave', 'Camomila', 'Sem Perfume', 'Higiene Pura'], weights: ['48 un', '96 un'], basePrice: 11.9, shape: 'pouch', consume: 'Limpeza suave pro bebê!' },
      { base: 'Shampoo Infantil', variants: ['Hora do Sono', 'Camomila', 'Glicerina', 'Cheirinho de Bebê'], weights: ['200 ml', '400 ml'], basePrice: 18.9, shape: 'bottle', consume: 'Sem lágrimas!' },
      { base: 'Cereal Infantil', variants: ['Arroz', 'Milho', 'Multicereais', 'Aveia'], weights: ['180 g', '360 g'], basePrice: 9.5, shape: 'pouch', consume: 'Papinha nutritiva!' },
      { base: 'Pomada Assadura', variants: ['Preventiva', 'Amêndoas', 'Suave'], weights: ['45 g', '120 g'], basePrice: 19.9, shape: 'tub', consume: 'Proteção delicada!' },
    ],
  },
  {
    category: 'Pet Shop',
    brands: ['Pedigree', 'Whiskas', 'Golden', 'Premier', 'GranPlus', 'Friskies', 'Pipicat'],
    palettes: [
      { bg: '#eab308', accent: '#1e3a8a', text: '#0f172a' },
      { bg: '#9333ea', accent: '#facc15', text: '#ffffff' },
      { bg: '#16a34a', accent: '#ffffff', text: '#ffffff' },
      { bg: '#0f766e', accent: '#f97316', text: '#ffffff' },
    ],
    items: [
      { base: 'Ração Cão', variants: ['Adulto Carne', 'Adulto Frango', 'Filhote', 'Raças Pequenas', 'Sênior'], weights: ['1 kg', '3 kg', '10 kg'], basePrice: 22.9, shape: 'bag', consume: 'Seu doguinho amou!', badge: 'PET' },
      { base: 'Ração Gato', variants: ['Carne', 'Peixe', 'Frango', 'Castrados', 'Filhote'], weights: ['500 g', '1 kg', '3 kg'], basePrice: 18.9, shape: 'bag', consume: 'Miau feliz com a ração!' },
      { base: 'Sachê Pet', variants: ['Carne ao Molho', 'Frango', 'Salmão', 'Cordeiro'], weights: ['85 g'], basePrice: 3.49, shape: 'pouch', consume: 'Petisco molhadinho!' },
      { base: 'Petisco Biscoito', variants: ['Ossinho', 'Dental', 'Carne', 'Misto'], weights: ['150 g', '300 g'], basePrice: 11.9, shape: 'box', consume: 'Recompensa pro pet!' },
      { base: 'Areia Sanitária', variants: ['Clássica', 'Perfumada', 'Sílica', 'Floral'], weights: ['4 kg', '12 kg'], basePrice: 19.9, shape: 'bag', consume: 'Caixa de areia renovada!' },
    ],
  },
  {
    category: 'Bazar & Casa',
    brands: ['Duracell', 'Philips', 'Wydas', 'Scotch-Brite', 'Bombril', 'Borges', 'SBP', 'Raid', 'Brilho Fácil'],
    palettes: [
      { bg: '#334155', accent: '#facc15', text: '#ffffff' },
      { bg: '#1e293b', accent: '#22c55e', text: '#ffffff' },
      { bg: '#0369a1', accent: '#f8fafc', text: '#ffffff' },
      { bg: '#b45309', accent: '#fef3c7', text: '#ffffff' },
    ],
    items: [
      { base: 'Pilha Alcalina', variants: ['AA', 'AAA', '9V', 'Recarregável AA'], weights: ['2 un', '4 un', '8 un'], basePrice: 14.9, shape: 'box', consume: 'Controles carregados!' },
      { base: 'Lâmpada LED', variants: ['Branco Frio 9W', 'Branco Quente 9W', '12W', '15W'], weights: ['1 un', '3 un'], basePrice: 9.9, shape: 'box', consume: 'Iluminação econômica!' },
      { base: 'Saco de Lixo', variants: ['15 L', '30 L', '50 L', '100 L'], weights: ['20 un', '30 un'], basePrice: 9.5, shape: 'bag', consume: 'Casa sempre organizada!' },
      { base: 'Esponja Multiuso', variants: ['Anti-risco', 'Dupla Face', 'Lã de Aço'], weights: ['3 un', '6 un'], basePrice: 6.9, shape: 'bag', consume: 'Pronta pra lavar a louça!' },
      { base: 'Papel Alumínio', variants: ['Rolo Curto', 'Rolo Longo', 'Resistente'], weights: ['4 m', '7.5 m'], basePrice: 8.5, shape: 'box', consume: 'Pronto pro forno!' },
      { base: 'Guardanapo', variants: ['Folha Simples', 'Folha Dupla', 'Festa'], weights: ['50 un', '100 un'], basePrice: 4.9, shape: 'bag', consume: 'Mesa posta!' },
      { base: 'Inseticida', variants: ['Aerosol Multi', 'Eucalipto', 'Sem Cheiro'], weights: ['300 ml', '450 ml'], basePrice: 13.9, shape: 'can', consume: 'Casa protegida!' },
      { base: 'Vela Aromática', variants: ['Baunilha', 'Lavanda', 'Canela', 'Citronela'], weights: ['1 un', '2 un'], basePrice: 12.9, shape: 'jar', consume: 'Ambiente super agradável!' },
    ],
  },
];

function computeWeightMultiplier(weight: string): number {
  const w = weight.toLowerCase();
  if (w.includes('10 kg') || w.includes('12 kg')) return 3.6;
  if (w.includes('5 kg') || w.includes('70 un')) return 2.8;
  if (w.includes('3 kg') || w.includes('3 l') || w.includes('50 un')) return 2.1;
  if (w.includes('2 kg') || w.includes('2 l') || w.includes('2.4 kg') || w.includes('16 rolos') || w.includes('30 un')) return 1.65;
  if (w.includes('1.5 l') || w.includes('1.6 kg') || w.includes('12 rolos') || w.includes('900 g') || w.includes('800 g') || w.includes('1 l') || w.includes('1 kg')) return 1.25;
  if (w.includes('200 ml') || w.includes('150 g') || w.includes('100 g') || w.includes('85 g') || w.includes('70 g')) return 0.78;
  return 1.0;
}

function makeEan(seed: number): string {
  const body = String(789000000000 + ((seed * 7919 + 12345) % 999999999)).slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(body[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return body + String(check);
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
}

let cachedExpanded: MarketProduct[] | null = null;

/**
 * Generates ~1,200+ deterministic, authentic Brazilian supermarket products across 12 categories.
 */
export function buildExpandedMarketProducts(existingIds: Set<string>): MarketProduct[] {
  if (cachedExpanded) return cachedExpanded;
  const out: MarketProduct[] = [];
  let seq = 1;

  for (const group of GROUPS) {
    for (let iIdx = 0; iIdx < group.items.length; iIdx++) {
      const spec = group.items[iIdx];
      for (let vIdx = 0; vIdx < spec.variants.length; vIdx++) {
        const variant = spec.variants[vIdx];
        for (let wIdx = 0; wIdx < spec.weights.length; wIdx++) {
          const weight = spec.weights[wIdx];
          // Multiple competing brands per product/size just like a real supermarket shelf!
          const brandCopies = group.brands.length >= 7 ? 3 : 2;
          for (let bCopy = 0; bCopy < brandCopies; bCopy++) {
            const brandIdx = (iIdx * 3 + vIdx + wIdx * 2 + bCopy * 2) % group.brands.length;
            const brand = group.brands[brandIdx];
            const pal = group.palettes[(iIdx + vIdx * 2 + wIdx + bCopy) % group.palettes.length];
            const id = `m-${seq}-${slugify(`${spec.base}-${variant}-${brand}-${weight}`)}`;
            seq++;
            if (existingIds.has(id)) continue;

            const jitter = 0.88 + ((seq * 17) % 27) * 0.01;
            const price = Math.max(
              1.49,
              Math.round(spec.basePrice * computeWeightMultiplier(weight) * jitter * 100) / 100
            );

            out.push({
              id,
              brand: brand.toUpperCase(),
              name: `${spec.base} ${variant} ${brand}`,
              weight,
              price,
              category: group.category,
              shape: spec.shape,
              bgColor: pal.bg,
              accentColor: pal.accent,
              textColor: pal.text,
              badgeText: spec.badge || (bCopy === 1 ? 'OFERTA' : wIdx === spec.weights.length - 1 ? 'FAMÍLIA' : undefined),
              barcode: makeEan(seq),
              consumeLabel: spec.consume,
              size: spec.size || DEFAULT_SIZES[spec.shape],
            });
          }
        }
      }
    }
  }

  cachedExpanded = out;
  return out;
}
