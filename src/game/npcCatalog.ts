import {
  getMinecraftPortraitDataUrl,
  MINECRAFT_PEOPLE_SKINS,
  MinecraftSkinSpec,
} from './minecraftSkins';
import { generateStreetChatter, generateStreetContextualReply } from './realisticDialogue';

export type NpcAgeGroup = 'adult' | 'elder' | 'child' | 'police';

export type NpcPersonalityId =
  | 'simpatico'
  | 'brincalhao'
  | 'apressado'
  | 'timido'
  | 'malhumorado'
  | 'curioso'
  | 'sabio'
  | 'crianca'
  | 'policial';

export type NpcOutfitPattern =
  | 'solid'
  | 'stripes_h'
  | 'stripes_v'
  | 'plaid'
  | 'hoodie'
  | 'jacket'
  | 'jersey'
  | 'floral'
  | 'polo'
  | 'school'
  | 'police';

export type NpcActionId =
  | 'greet'
  | 'chat'
  | 'compliment'
  | 'provoke'
  | 'task'
  | 'selfie'
  | 'help'
  | 'play';

export type NpcReactionType =
  | 'none'
  | 'wave'
  | 'happy_jump'
  | 'angry'
  | 'flee'
  | 'pose'
  | 'think'
  | 'follow'
  | 'hands_up'
  | 'search'
  | 'aim';

export interface NpcReplyOption {
  id: string;
  label: string;
  tone: 'friendly' | 'funny' | 'neutral' | 'cheeky';
  npcAnswer: string;
  moodDelta: number;
  reaction: NpcReactionType;
}

export interface NpcActionOption {
  id: NpcActionId;
  label: string;
  tone: 'friendly' | 'funny' | 'neutral' | 'danger';
}

export interface NpcFaceDef {
  id: string;
  url: string;
  gender: 'f' | 'm';
  ageGroup: NpcAgeGroup;
  skinHex: string;
  hairHex: string;
  names: string[];
}

export const NPC_FACES: NpcFaceDef[] = MINECRAFT_PEOPLE_SKINS.map((s) => ({
  id: s.id,
  url: '',
  gender: s.gender,
  ageGroup: s.ageGroup,
  skinHex: s.skinHex,
  hairHex: s.hairHex,
  names: s.names,
}));

export interface NpcOutfitSpec {
  pattern: NpcOutfitPattern;
  shirtHex: string;
  accentHex: string;
  pantsHex: string;
  shoeHex: string;
  hasBackpack?: boolean;
  hasCap?: boolean;
  capHex?: string;
}

export interface NpcPersonalityMeta {
  id: NpcPersonalityId;
  label: string;
  badgeColor: string;
  greetingsDay: string[];
  greetingsNight: string[];
  chatLines: string[];
  complimentReplies: string[];
  provokeReplies: string[];
  taskLines: string[];
  selfieReplies: string[];
  helpReplies: string[];
  playReplies: string[];
  secrets: string[];
  occupations: string[];
  thoughts: string[];
}

export const NPC_PERSONALITIES: Record<NpcPersonalityId, NpcPersonalityMeta> = {
  simpatico: {
    id: 'simpatico',
    label: 'Simpático',
    badgeColor: '#22c55e',
    greetingsDay: [
      'Opa! Tudo ótimo por aí? Belo dia aqui na Vila Horizonte!',
      'E aí, vizinho! Precisando de alguma coisa é só chamar.',
      'Bom dia! Que sol gostoso hoje na calçada!',
    ],
    greetingsNight: [
      'Boa noite! Cuidado na rua nessa hora, viu?',
      'Opa, acordado até agora também? A rua tá bem calma hoje.',
    ],
    chatLines: [
      'Passei no Supermercado Horizonte cedo, tava cheio de promoção boa!',
      'Gosto demais de caminhar pela Av. Horizonte Central nessa brisa.',
      'Dizem que vai ter festa na Praça do bairro no fim de semana.',
    ],
    complimentReplies: [
      'Poxa, valeu mesmo! Você deixou meu dia bem melhor!',
      'Que gentileza! Pode contar comigo sempre.',
    ],
    provokeReplies: [
      'Ei, calma lá... não precisa falar assim comigo não.',
      'Ué, acordei de bom humor, vou nem brigar com você.',
    ],
    taskLines: [
      'Tô indo resolver umas compras ali na esquina e depois volto pra casa.',
      'Só dando aquela caminhada pra esticar as pernas!',
    ],
    selfieReplies: [
      'Bora! Tira uma bem boa aí pro meu perfil!',
      'Opa, sorrisão pra foto!',
    ],
    helpReplies: [
      'O Supermercado Horizonte fica na avenida principal, só seguir reto!',
      'Se precisar de viatura, a PM passa direto pela Av. Horizonte Central.',
    ],
    playReplies: [
      'Haha, adorei o astral! Bora aproveitar o dia!',
    ],
    secrets: [
      'Esconde o bolo da vizinha pra ninguém comer antes da festa',
      'Acorda às 5h só pra ver o nascer do sol da laje',
      'Faz o melhor café coado da Rua das Acácias',
    ],
    occupations: ['Vendedor(a)', 'Atendente', 'Padeiro(a)', 'Barbeiro(a)', 'Recepcionista'],
    thoughts: ['Indo comprar pão quentinho', 'Pensando no almoço de hoje', 'Curtindo a brisa da tarde'],
  },
  brincalhao: {
    id: 'brincalhao',
    label: 'Brincalhão',
    badgeColor: '#f59e0b',
    greetingsDay: [
      'Fala, lenda! Tá de bobeira ou veio correr dos boletos?',
      'E aí, chefia! Já bateu a meta de sorrisos hoje?',
      'Opa! Me paga um refri no mercado que eu te conto um segredo!',
    ],
    greetingsNight: [
      'Boa noite, corujão! Só os fortes ainda tão andando na rua!',
      'Opa! Vi a viatura passando ali agora pouco, tá tranquilo!',
    ],
    chatLines: [
      'Tentei correr 5 km ontem... parei na padaria nos primeiros 200 metros.',
      'Se o dia 30 chegar logo já vou comemorar meu salário!',
      'Meu vizinho estacionou torto e quase derrubou meu vaso de planta.',
    ],
    complimentReplies: [
      'Aí sim! Eu sei que eu tenho o molho, haha!',
      'Boa! Gostei de você, ganhou moral aqui no bairro!',
    ],
    provokeReplies: [
      'Hahaha tá tirando onda comigo, é? Quero ver sustentar na corrida!',
      'Ih rapaz, hoje você tá afiado hein! Cuidado pra não tropeçar!',
    ],
    taskLines: [
      'Tô procurando a casa que tem o Wi-Fi mais forte... tô só brincando!',
      'Indo ali bater um papo na esquina e ver o movimento da rua.',
    ],
    selfieReplies: [
      'Faz a pose! Só não me marca dormindo no ponto!',
      'Vai ficar capa de revista essa selfie, manda bala!',
    ],
    helpReplies: [
      'Quer ficar rico? Espera o dia 30 que cai o salário direto na conta!',
    ],
    playReplies: [
      'É disso que eu gosto! Alegria de graça!',
    ],
    secrets: [
      'Coleciona figurinhas raras escondido no guarda-roupa',
      'Já cantou pagode no chuveiro às 2h da manhã',
      'Aposta corrida de chinelo com os amigos',
    ],
    occupations: ['Músico(a)', 'Entregador(a)', 'Estudante', 'Influencer Local', 'DJ de Bairro'],
    thoughts: ['Pensando numa piada nova', 'Morrendo de vontade de comer coxinha', 'Planejando o churrasco'],
  },
  apressado: {
    id: 'apressado',
    label: 'Apressado',
    badgeColor: '#06b6d4',
    greetingsDay: [
      'Opa, desculpa a pressa! Tô meio atrasado pro compromisso.',
      'Fala rápido que eu já perdi o horário!',
    ],
    greetingsNight: [
      'Tô correndo pra chegar logo em casa, tá tarde demais.',
      'Boa noite! Não posso parar muito agora.',
    ],
    chatLines: [
      'Todo dia digo que vou sair 10 minutos mais cedo e nunca consigo.',
      'O trânsito perto do mercado hoje tava uma loucura!',
    ],
    complimentReplies: [
      'Valeu mesmo! Agora vou voando senão perco a hora!',
      'Obrigado! Adorei o papo rápido!',
    ],
    provokeReplies: [
      'Olha, tô sem tempo pra discussão agora. Me deixa passar!',
      'Ah pronto, só o que me faltava hoje!',
    ],
    taskLines: [
      'Tô indo resolver uma entrega urgente na outra quadra!',
      'Voltar pra casa rápido antes que o tempo feche.',
    ],
    selfieReplies: [
      'Rápido, um clique só e já vou!',
    ],
    helpReplies: [
      'Segue a avenida principal, não tem erro!',
    ],
    playReplies: [
      'Haha, ok, essa foi boa! Mas preciso correr!',
    ],
    secrets: [
      'Tem 14 alarmes no celular e perde todos',
      'Sempre esquece a chave dentro de casa',
    ],
    occupations: ['Técnico(a) de TI', 'Corretor(a)', 'Motoboy', 'Gerente', 'Enfermeiro(a)'],
    thoughts: ['Tô muito atrasado!', 'Será que desliguei o fogão?', 'Preciso olhar o celular depois'],
  },
  timido: {
    id: 'timido',
    label: 'Tímido',
    badgeColor: '#a855f7',
    greetingsDay: [
      'Oi... tudo bem? Desculpa, tava meio distraído(a) aqui.',
      'Ah, oi! Você também gosta de passear por aqui?',
    ],
    greetingsNight: [
      'Oi... meio escuro agora né? Melhor ficar perto das ruas iluminadas.',
    ],
    chatLines: [
      'Prefiro lugares bem calmos, tipo perto da Capela do Horizonte.',
      'Às vezes eu fico só olhando as nuvens e pensando na vida.',
    ],
    complimentReplies: [
      'Ai, obrigado(a)... fiquei até sem jeito agora!',
      'Nossa, ninguém fala assim comigo normalmente, valeu!',
    ],
    provokeReplies: [
      'Ei... não precisa ser grosso(a)... eu vou sair daqui.',
      'Poxa, não fiz nada pra você... deixa eu ir.',
    ],
    taskLines: [
      'Só dando uma volta rápida pra pegar um ar...',
      'Indo devolver um livro ali perto.',
    ],
    selfieReplies: [
      'Ah... tá bom, mas só uma fotinha rápida...',
    ],
    helpReplies: [
      'Acho que... é só dobrar ali na Rua das Bromélias.',
    ],
    playReplies: [
      'Hihi, obrigada por tentar animar!',
    ],
    secrets: [
      'Escreve poemas em um caderno azul secreto',
      'Conhece o nome de todos os gatos da vizinhança',
    ],
    occupations: ['Bibliotecário(a)', 'Designer', 'Artesã(o)', 'Estudante', 'Florista'],
    thoughts: ['Ouvindo música nos fones', 'Espero que não chova', 'Que dia calminho hoje'],
  },
  malhumorado: {
    id: 'malhumorado',
    label: 'Mal-humorado',
    badgeColor: '#ef4444',
    greetingsDay: [
      'Que é? Fala logo o que você quer.',
      'Hum... mais um dia quente nessa cidade.',
    ],
    greetingsNight: [
      'O que você tá fazendo me parando a essa hora da madrugada?',
    ],
    chatLines: [
      'Esse povo buzina demais aqui na rua, ninguém tem paciência.',
      'Cada vez que eu entro no mercado o preço subiu!',
    ],
    complimentReplies: [
      'Humpf... até que você não é tão chato(a) assim. Valeu.',
      'Tá... obrigado. Não acostuma não.',
    ],
    provokeReplies: [
      'Olha o respeito, rapaz! Vai procurar o que fazer!',
      'Tá querendo arrumar confusão comigo? Sai fora!',
    ],
    taskLines: [
      'Da minha vida cuido eu! Tô indo resolver minhas coisas.',
      'Indo pagar conta. Coisa boa não é.',
    ],
    selfieReplies: [
      'Não quero minha cara em foto nenhuma! Guarda esse celular!',
    ],
    helpReplies: [
      'Olha a placa da rua ali na esquina, ué.',
    ],
    playReplies: [
      'Ah, me poupe com piadinha agora.',
    ],
    secrets: [
      'Chora escondido assistindo novela à noite',
      'No fundo adora dar ração pros cachorros da rua',
    ],
    occupations: ['Mecânico(a)', 'Fiscal', 'Pedreiro(a)', 'Taxista', 'Segurança'],
    thoughts: ['Que calor do caramba', 'Quero só meu sofá e TV', 'Esse povo não sabe dirigir'],
  },
  curioso: {
    id: 'curioso',
    label: 'Curioso',
    badgeColor: '#3b82f6',
    greetingsDay: [
      'Oi! Você é novo(a) aqui no bairro? Nunca te vi nessa rua!',
      'Epa! Viu aquele carro novo passando ali agora mesmo?',
    ],
    greetingsNight: [
      'Psiu! Viu a ronda da Polícia Militar passando agora? Acho que aconteceu alguma coisa!',
    ],
    chatLines: [
      'Sabia que cada prédio aqui tem uma história diferente?',
      'Você mora naquela casa ali da Rua das Acácias? Ficou bem legal!',
    ],
    complimentReplies: [
      'Uau, valeu! Me conta mais sobre você depois!',
      'Que legal ouvir isso! Adoro conversar com gente nova.',
    ],
    provokeReplies: [
      'Oxe! Só fiz uma pergunta e você já ficou estressado(a)!',
    ],
    taskLines: [
      'Tô só observando o movimento pra ficar por dentro de tudo no bairro.',
      'Indo ver se a padaria lançou pão novo hoje.',
    ],
    selfieReplies: [
      'Opa! Me manda depois pra eu mostrar pros meus amigos!',
    ],
    helpReplies: [
      'Eu sei de TUDO aqui em Nova Serra! Pergunta qualquer coisa!',
    ],
    playReplies: [
      'Haha, adorei! Tem mais?',
    ],
    secrets: [
      'Conhece todas as fofocas das últimas 3 quadras',
      'Espia pela janela quando ouve qualquer sirene',
    ],
    occupations: ['Jornalista', 'Fotógrafo(a)', 'Corretor(a)', 'Estudante', 'Blogger'],
    thoughts: ['Quem será que mudou pra cá?', 'Ouvindo uma sirene longe...', 'Queria testar aquele carro'],
  },
  sabio: {
    id: 'sabio',
    label: 'Experiente',
    badgeColor: '#10b981',
    greetingsDay: [
      'Bom dia, meu jovem! Que Deus abençoe seu caminhar hoje.',
      'Olá! Bom ver gente educada andando pela Vila Horizonte.',
    ],
    greetingsNight: [
      'Boa noite, filho(a). Juízo nessa rua à noite, viu?',
    ],
    chatLines: [
      'Vi esse bairro crescer tijolo por tijolo... antigamente era tudo mato!',
      'A pressa é inimiga da perfeição. Aproveita cada momento do dia.',
    ],
    complimentReplies: [
      'Muito obrigado! Educação assim a gente não esquece.',
      'Que palavra bonita! Vida longa pra você!',
    ],
    provokeReplies: [
      'Olha a língua, rapaz. Respeite os mais velhos.',
      'Calma nessa alma, a vida ensina todo mundo.',
    ],
    taskLines: [
      'Indo até a Capela e depois fazer minha caminhada diária.',
      'Dar uma espiada nos netos e comprar fruta fresca.',
    ],
    selfieReplies: [
      'Vamos lá! Deixa eu ajeitar os óculos aqui!',
    ],
    helpReplies: [
      'É só seguir pela Rua das Acácias, lá sempre tem boa gente.',
    ],
    playReplies: [
      'Hehe, riso faz bem pro coração!',
    ],
    secrets: [
      'Guarda receitas secretas de família há 40 anos',
      'Ganha sempre no dominó da praça',
    ],
    occupations: ['Aposentado(a)', 'Costureira', 'Carpinteiro', 'Professor(a) Emérito'],
    thoughts: ['Tempo bom pra molhar as plantas', 'Saudade do café da manhã', 'Olhando o movimento'],
  },
  crianca: {
    id: 'crianca',
    label: 'Criança',
    badgeColor: '#ec4899',
    greetingsDay: [
      'Oiii! Você gosta de jogar videogame também?',
      'Ei! Quer apostar uma corrida até a esquina?',
    ],
    greetingsNight: [
      'Oi! Já tô voltando pra casa porque minha mãe chamou!',
    ],
    chatLines: [
      'Hoje na EMEF Vale Verde eu acertei todas as questões de matemática!',
      'Tô juntando moedinha pra comprar um sorvete grandão no mercado!',
      'Aquele carro preto ali parece muito rápido!',
    ],
    complimentReplies: [
      'Ebaaa! Obrigado(a)! Você é muito legal!',
      'Hehe, valeu! Minha mochila é bem bonita né?',
    ],
    provokeReplies: [
      'Eii! Vou chamar minha mãe hein!',
      'Que feio! Não pode implicar com criança!',
    ],
    taskLines: [
      'Tô saindo da escola e indo brincar com meus amigos!',
      'Minha mãe mandou eu comprar pão e trazer o troco certinho!',
    ],
    selfieReplies: [
      'Obaaa! Faz careta na foto comigo!',
    ],
    helpReplies: [
      'Ali do outro lado da rua tem o mercadinho com bala e refrigerante!',
    ],
    playReplies: [
      'Haha! Pega-pega! Duvido você me alcançar!',
    ],
    secrets: [
      'Esconde o boletim atrás do quadro da sala',
      'Quer ser astronauta ou piloto quando crescer',
    ],
    occupations: ['Estudante (4º ano)', 'Estudante (3º ano)', 'Jogador(a) Mirim'],
    thoughts: ['Quero sorvete!', 'Brincando na calçada', 'Será que já deu hora do desenho?'],
  },
  policial: {
    id: 'policial',
    label: 'Policial Militar',
    badgeColor: '#1e3a8a',
    greetingsDay: [
      'Bom dia, cidadão. Ronda preventiva da PM em Nova Serra. Tudo tranquilo?',
      'Olá. Se notar qualquer movimento suspeito, avise nossa equipe.',
    ],
    greetingsNight: [
      'Boa noite. Na madrugada intensificamos o patrulhamento. Tudo certo por aqui?',
      'Atenção nessa rua à noite. Qualquer emergência, a viatura tá próxima.',
    ],
    chatLines: [
      'Nosso giroflex fica ligado durante a ronda pra sinalizar presença nas ruas.',
      'A madrugada aqui na Vila Horizonte costuma ser tranquila, mas estamos atentos.',
      'Lembre de dirigir com cuidado e respeitar as esquinas.',
    ],
    complimentReplies: [
      'Obrigado pelo reconhecimento! Servir e proteger sempre.',
      'Valeu, cidadão. Nosso dever é manter o bairro seguro.',
    ],
    provokeReplies: [
      'Atenção, cidadão. Desacato não é brincadeira. Circulando.',
      'Recomendo manter a calma e o respeito. Último aviso.',
    ],
    taskLines: [
      'Executando ronda preventiva entre a Rua das Acácias e a Av. Horizonte Central.',
      'Verificando a segurança das escolas e do comércio local.',
    ],
    selfieReplies: [
      'Pode tirar rápido, mas sem atrapalhar a visão da ronda.',
    ],
    helpReplies: [
      'Qualquer emergência ligue 190 ou chame uma viatura na avenida principal.',
      'O trânsito tá liberado, siga com segurança.',
    ],
    playReplies: [
      'Sem brincadeiras durante o serviço, cidadão. Siga seu caminho.',
    ],
    secrets: [
      'Toma 3 xícaras de café forte antes do turno da madrugada',
      'Sempre ajuda os cachorrinhos perdidos a voltarem pros donos',
    ],
    occupations: ['Policial Militar', 'Patrulheiro(a) PM'],
    thoughts: ['Em ronda preventiva', 'Atento ao rádio 190', 'Verificando as esquinas'],
  },
};

export interface NpcProfile {
  id: string;
  name: string;
  age: number;
  ageGroup: NpcAgeGroup;
  personality: NpcPersonalityId;
  personalityLabel: string;
  badgeColor: string;
  occupation: string;
  monthlyIncome: string;
  secret: string;
  thought: string;
  mood: number; // 0..100
  faceId: string;
  faceUrl: string;
  skinSpec: MinecraftSkinSpec;
  skinHex: string;
  hairHex: string;
  outfit: NpcOutfitSpec;
}

export interface NpcDialogSnapshot {
  npcId: string;
  profile: NpcProfile;
  spokenText: string;
  actionOptions: NpcActionOption[];
  replyOptions: NpcReplyOption[];
  lastReaction: NpcReactionType;
  isPoliceReportDialog?: boolean;
  nearbySuspects?: Array<{ id: string; name: string; dist: number; personalityLabel: string }>;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateNpcProfile(
  id: string,
  kind: NpcAgeGroup,
  usedFaceIds: Set<string>,
  usedCombos: Set<string>,
  usedNames: Set<string>,
  excludeSkinId?: string
): NpcProfile {
  // Pick a distinct Minecraft skin so active pedestrians never look like clones,
  // and NEVER spawn the exact skin currently equipped by the player!
  const candidates = MINECRAFT_PEOPLE_SKINS.filter((f) => {
    if (kind === 'police') return f.ageGroup === 'police';
    if (kind === 'child') return f.ageGroup === 'child';
    if (kind === 'elder') return f.ageGroup === 'elder';
    return f.ageGroup === 'adult';
  });
  const allowed = excludeSkinId
    ? candidates.filter((f) => f.id !== excludeSkinId)
    : candidates;
  const eligible = allowed.length > 0 ? allowed : candidates;
  const unused = eligible.filter((f) => !usedFaceIds.has(f.id));
  const skinPool = unused.length > 0 ? unused : eligible;
  const skin = pick(skinPool);
  usedFaceIds.add(skin.id);
  usedCombos.add(skin.id);

  // Unique name
  const freeNames = skin.names.filter((n) => !usedNames.has(n));
  const name = freeNames.length > 0 ? pick(freeNames) : `${pick(skin.names)} #${id.slice(-2)}`;
  usedNames.add(name);

  // Personality tailored to age group / role
  let personality: NpcPersonalityId;
  if (kind === 'police') {
    personality = 'policial';
  } else if (kind === 'child') {
    personality = 'crianca';
  } else if (kind === 'elder') {
    personality = Math.random() < 0.72 ? 'sabio' : 'simpatico';
  } else {
    personality = pick(['simpatico', 'brincalhao', 'apressado', 'timido', 'malhumorado', 'curioso']);
  }
  const meta = NPC_PERSONALITIES[personality];

  const outfit: NpcOutfitSpec = {
    pattern:
      skin.shirtStyle === 'galaxy' || skin.shirtStyle === 'overalls' || skin.shirtStyle === 'track_jacket'
        ? 'hoodie'
        : skin.shirtStyle === 'cardigan'
        ? 'jacket'
        : skin.shirtStyle,
    shirtHex: skin.shirtHex,
    accentHex: skin.accentHex,
    pantsHex: skin.pantsHex,
    shoeHex: skin.shoeHex,
    hasBackpack: kind === 'child' ? true : Math.random() < 0.18 && kind === 'adult',
    hasCap: Boolean(skin.hatHex || skin.hairStyle === 'police_cap'),
    capHex: skin.hatHex ?? '#0f172a',
  };

  const age =
    kind === 'child'
      ? 7 + Math.floor(Math.random() * 5)
      : kind === 'elder'
      ? 60 + Math.floor(Math.random() * 19)
      : kind === 'police'
      ? 26 + Math.floor(Math.random() * 17)
      : 19 + Math.floor(Math.random() * 28);

  const incomeNum =
    kind === 'child'
      ? 0
      : kind === 'police'
      ? 4200 + Math.floor(Math.random() * 1800)
      : 1742 + Math.floor(Math.random() * 3400);

  return {
    id,
    name,
    age,
    ageGroup: kind,
    personality,
    personalityLabel: meta.label,
    badgeColor: meta.badgeColor,
    occupation: pick(meta.occupations),
    monthlyIncome: kind === 'child' ? 'Mesada' : `R$ ${incomeNum.toLocaleString('pt-BR')}`,
    secret: pick(meta.secrets),
    thought: pick(meta.thoughts),
    mood: personality === 'malhumorado' ? 35 : 58 + Math.floor(Math.random() * 28),
    faceId: skin.id,
    faceUrl: getMinecraftPortraitDataUrl(skin.id),
    skinSpec: skin,
    skinHex: skin.skinHex,
    hairHex: skin.hairHex,
    outfit,
  };
}

export function getNpcGreeting(profile: NpcProfile, hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (profile.ageGroup === 'police') {
    if (h >= 5 && h < 12) return pick(['Opa, bom dia.', 'Bom dia, cidadão.', 'Tudo tranquilo por aí?']);
    if (h >= 12 && h < 18) return pick(['Boa tarde.', 'Opa, boa tarde.', 'Ronda tranquila hoje.']);
    if (h >= 18 && h < 22) return pick(['Opa, boa noite.', 'Boa noite, cidadão.', 'Tranquilo por aqui?']);
    return pick(['Boa noite. Madrugada calma.', 'Opa, boa noite.', 'Atenção nessa hora na rua.']);
  }
  const meta = NPC_PERSONALITIES[profile.personality];
  const isNight = h >= 19 || h < 6;
  return pick(isNight && meta.greetingsNight.length > 0 ? meta.greetingsNight : meta.greetingsDay);
}

export function getNpcActions(profile: NpcProfile): NpcActionOption[] {
  if (profile.ageGroup === 'police') {
    return [
      { id: 'greet', label: 'Cumprimentar', tone: 'friendly' },
      { id: 'task', label: 'Ronda', tone: 'neutral' },
      { id: 'help', label: 'Pedir Ajuda', tone: 'friendly' },
      { id: 'compliment', label: 'Elogiar', tone: 'funny' },
      { id: 'selfie', label: 'Foto', tone: 'neutral' },
      { id: 'provoke', label: 'Provocar', tone: 'danger' },
    ];
  }
  if (profile.ageGroup === 'child') {
    return [
      { id: 'greet', label: 'Dar Oi', tone: 'friendly' },
      { id: 'play', label: 'Brincar', tone: 'funny' },
      { id: 'chat', label: 'Escola', tone: 'neutral' },
      { id: 'compliment', label: 'Elogiar', tone: 'friendly' },
      { id: 'selfie', label: 'Careta', tone: 'funny' },
      { id: 'provoke', label: 'Assustar', tone: 'danger' },
    ];
  }
  return [
    { id: 'greet', label: 'Cumprimentar', tone: 'friendly' },
    { id: 'chat', label: 'Conversar', tone: 'neutral' },
    { id: 'compliment', label: 'Elogiar', tone: 'friendly' },
    { id: 'task', label: 'Perguntar Rota', tone: 'neutral' },
    { id: 'selfie', label: 'Pedir Selfie', tone: 'funny' },
    { id: 'provoke', label: 'Provocar', tone: 'danger' },
  ];
}

export function runNpcAction(
  profile: NpcProfile,
  action: NpcActionId
): { text: string; moodDelta: number; reaction: NpcReactionType; replies: NpcReplyOption[] } {
  switch (action) {
    case 'greet':
      return {
        text: generateStreetChatter(profile.ageGroup, false, Math.random() < 0.35),
        moodDelta: 6,
        reaction: 'wave',
        replies: buildRepliesForContext(profile, 'friendly'),
      };
    case 'chat':
      return {
        text: generateStreetChatter(profile.ageGroup, false, Math.random() < 0.52),
        moodDelta: 5,
        reaction: 'think',
        replies: buildRepliesForContext(profile, 'chat'),
      };
    case 'compliment':
      return {
        text: generateStreetContextualReply(profile.ageGroup, 'compliment'),
        moodDelta: 12,
        reaction: profile.ageGroup === 'child' ? 'happy_jump' : 'wave',
        replies: buildRepliesForContext(profile, 'friendly'),
      };
    case 'provoke':
      return {
        text: generateStreetContextualReply(profile.ageGroup, 'provoke'),
        moodDelta: -22,
        reaction: profile.personality === 'timido' || profile.ageGroup === 'child' ? 'flee' : 'angry',
        replies: buildRepliesForContext(profile, 'tense'),
      };
    case 'task':
      return {
        text: generateStreetContextualReply(profile.ageGroup, 'task'),
        moodDelta: 3,
        reaction: 'think',
        replies: buildRepliesForContext(profile, 'chat'),
      };
    case 'help':
      return {
        text: generateStreetContextualReply(profile.ageGroup, 'help'),
        moodDelta: 4,
        reaction: 'wave',
        replies: buildRepliesForContext(profile, 'friendly'),
      };
    case 'play':
      return {
        text: generateStreetContextualReply(profile.ageGroup, 'play'),
        moodDelta: 14,
        reaction: 'happy_jump',
        replies: buildRepliesForContext(profile, 'funny'),
      };
    case 'selfie':
      return {
        text: generateStreetContextualReply(profile.ageGroup, 'selfie'),
        moodDelta: profile.personality === 'malhumorado' ? -8 : 10,
        reaction: profile.personality === 'malhumorado' ? 'angry' : 'pose',
        replies: buildRepliesForContext(profile, 'funny'),
      };
  }
}

export function buildRepliesForContext(
  profile: NpcProfile,
  context: 'friendly' | 'chat' | 'tense' | 'funny'
): NpcReplyOption[] {
  if (profile.ageGroup === 'police') {
    if (context === 'tense') {
      return [
        {
          id: 'sorry_pm',
          label: 'Foi mal, seu policial!',
          tone: 'friendly',
          npcAnswer: 'Certo. Siga seu caminho com tranquilidade.',
          moodDelta: 10,
          reaction: 'think',
        },
        {
          id: 'ok_pm',
          label: 'Tudo bem, já tô saindo.',
          tone: 'neutral',
          npcAnswer: 'Obrigado pela colaboração. Boa noite.',
          moodDelta: 4,
          reaction: 'none',
        },
        {
          id: 'joke_pm',
          label: 'Tava só brincando!',
          tone: 'funny',
          npcAnswer: 'Entendido, mas cuidado com esse tipo de brincadeira.',
          moodDelta: 0,
          reaction: 'think',
        },
      ];
    }
    return [
      {
        id: 'thanks_pm',
        label: 'Obrigado pela ronda!',
        tone: 'friendly',
        npcAnswer: 'Sempre às ordens! Bairro seguro depende de todos.',
        moodDelta: 10,
        reaction: 'wave',
      },
      {
        id: 'safe_pm',
        label: 'Tá tranquilo por aí?',
        tone: 'neutral',
        npcAnswer: 'Sim, estamos monitorando a avenida e as esquinas principais.',
        moodDelta: 4,
        reaction: 'think',
      },
      {
        id: 'car_pm',
        label: 'Viatura bonita demais!',
        tone: 'funny',
        npcAnswer: 'Valeu! Giroflex novo pra ronda da madrugada.',
        moodDelta: 8,
        reaction: 'pose',
      },
    ];
  }

  if (profile.ageGroup === 'child') {
    return [
      {
        id: 'kid_cool',
        label: 'Você é muito esperto(a)!',
        tone: 'friendly',
        npcAnswer: 'Ebaaa! Valeu! Amanhã vou tirar nota 10 de novo!',
        moodDelta: 14,
        reaction: 'happy_jump',
      },
      {
        id: 'kid_ice',
        label: 'Vou pagar um sorvete depois!',
        tone: 'funny',
        npcAnswer: 'Sério?! Quero de chocolate com granulado!',
        moodDelta: 16,
        reaction: 'happy_jump',
      },
      {
        id: 'kid_home',
        label: 'Toma cuidado na rua!',
        tone: 'neutral',
        npcAnswer: 'Pode deixar! Eu olho pros dois lados antes de atravessar.',
        moodDelta: 6,
        reaction: 'wave',
      },
    ];
  }

  if (context === 'tense') {
    return [
      {
        id: 'apologize',
        label: 'Desculpa, falei da boca pra fora.',
        tone: 'friendly',
        npcAnswer: 'Tá bom... de boa então. Só não faz mais isso.',
        moodDelta: 14,
        reaction: 'think',
      },
      {
        id: 'laugh_off',
        label: 'Calma, era só zoeira!',
        tone: 'funny',
        npcAnswer: 'Haha ah tá... achei que era sério. Beleza!',
        moodDelta: 8,
        reaction: 'wave',
      },
      {
        id: 'stand_ground',
        label: 'Vai cuidar da sua vida!',
        tone: 'cheeky',
        npcAnswer: 'Aff, que perda de tempo! Tchau!',
        moodDelta: -18,
        reaction: 'flee',
      },
    ];
  }

  if (context === 'funny') {
    return [
      {
        id: 'funny_back',
        label: 'Mandou bem demais, haha!',
        tone: 'funny',
        npcAnswer: 'É nóis! Depois a gente se encontra por aí!',
        moodDelta: 10,
        reaction: 'happy_jump',
      },
      {
        id: 'follow_me',
        label: 'Quer dar uma voltinha comigo?',
        tone: 'friendly',
        npcAnswer: 'Bora! Tô de bobeira mesmo, vou te acompanhar um pouco.',
        moodDelta: 12,
        reaction: 'follow',
      },
      {
        id: 'bye_nice',
        label: 'Valeu, até mais!',
        tone: 'neutral',
        npcAnswer: 'Falou! Bom jogo pra você!',
        moodDelta: 5,
        reaction: 'wave',
      },
    ];
  }

  return [
    {
      id: 'agree',
      label: 'Concordo demais!',
      tone: 'friendly',
      npcAnswer: generateStreetContextualReply(profile.ageGroup, 'agree'),
      moodDelta: 9,
      reaction: 'wave',
    },
    {
      id: 'ask_more',
      label: 'Sério? Me conta mais!',
      tone: 'neutral',
      npcAnswer: generateStreetChatter(profile.ageGroup, false, Math.random() < 0.55),
      moodDelta: 6,
      reaction: 'think',
    },
    {
      id: 'walk_along',
      label: 'Bora andar ali um pouco!',
      tone: 'funny',
      npcAnswer: generateStreetContextualReply(profile.ageGroup, 'play'),
      moodDelta: 11,
      reaction: 'follow',
    },
    {
      id: 'cheeky',
      label: 'Ah, duvido muito!',
      tone: 'cheeky',
      npcAnswer: generateStreetContextualReply(profile.ageGroup, 'cheeky'),
      moodDelta: -4,
      reaction: 'angry',
    },
  ];
}
