import type { StreetCrimeStats } from './worldSimulation';

export type DialogueCrimeKind =
  | 'homicidio'
  | 'tiroteio'
  | 'trafico'
  | 'armas'
  | 'assalto'
  | 'procurado';

export type FamilyRelationLabel =
  | 'Mãe da vítima'
  | 'Pai da vítima'
  | 'Irmão da vítima'
  | 'Irmã da vítima'
  | 'Esposa da vítima'
  | 'Companheira da vítima'
  | 'Tio da vítima'
  | 'Tia da vítima'
  | 'Primo da vítima'
  | 'Avó da vítima'
  | 'Amigo de infância'
  | 'Vizinho de anos';

export interface GeneratedNewsDialogue {
  reporterLines: string[];
  hasFamilyOnScene: boolean;
  familyRoleLabel: FamilyRelationLabel;
  familyName: string;
  familyGender: 'm' | 'f';
  familyInterviewLines: string[];
  victimBackground: 'trabalhador' | 'envolvido' | 'ambiguo';
  victimInterviewLines?: string[];
  delegadoName: string;
  delegadoGender: 'm' | 'f';
  delegadoInterviewLines: string[];
  samuDoctorName: string;
  samuGender: 'm' | 'f';
  samuInterviewLines: string[];
  imlExpertName: string;
  imlGender: 'm' | 'f';
  imlInterviewLines: string[];
  crowdLines: string[];
}

// Persistent anti-repetition memory (very large ring buffer so sentences never feel looped)
const recentLines: string[] = [];
const RECENT_MAX = 420;
const recentParts = new Map<string, string[]>();

function remember(text: string): string {
  recentLines.push(text);
  if (recentLines.length > RECENT_MAX) recentLines.shift();
  return text;
}

function pick<T>(arr: readonly T[], bucket?: string): T {
  if (arr.length <= 1) return arr[0];
  if (!bucket) return arr[Math.floor(Math.random() * arr.length)];
  let hist = recentParts.get(bucket);
  if (!hist) {
    hist = [];
    recentParts.set(bucket, hist);
  }
  const maxHist = Math.min(arr.length - 1, Math.max(4, Math.floor(arr.length * 0.65)));
  for (let i = 0; i < 12; i++) {
    const candidate = arr[Math.floor(Math.random() * arr.length)];
    const key = String(candidate);
    if (!hist.includes(key)) {
      hist.push(key);
      if (hist.length > maxHist) hist.shift();
      return candidate;
    }
  }
  const fallback = arr[Math.floor(Math.random() * arr.length)];
  return fallback;
}

function pickFresh(build: () => string, tries = 14): string {
  let out = build();
  for (let i = 0; i < tries; i++) {
    if (!recentLines.includes(out)) return remember(out);
    out = build();
  }
  return remember(out);
}

// ---------------------------------------------------------------------------
// REALISTIC STREET NPC CHATTER & OPINION GENERATOR (Millions of combinations)
// ---------------------------------------------------------------------------

const STREET_OPENERS_DAY = [
  'Rapaz,',
  'Mano,',
  'Olha,',
  'Vou te falar a real,',
  'Sério mesmo,',
  'Tava pensando aqui agora,',
  'Cara, que loucura,',
  'Pois é,',
  'Te contar uma coisa,',
  'Ninguém merece,',
  'Hoje tá daquele jeito:',
  'Nossa, vizinho,',
  'Entre nós aqui,',
  'Tu já reparou?',
  'Acabei de ver ali na esquina:',
  'Minha tia me mandou mensagem dizendo:',
  'Ouvi no grupo do bairro que',
  'Não sei se é verdade, mas dizem que',
  'Faz tempo que eu não via isso:',
  'Tô indo resolver umas coisas porque',
  'Meu chefe comentou cedo que',
  'Até no ônibus todo mundo só fala que',
  'Dói demais ver isso,',
  'Falo mesmo, não tenho medo de falar:',
  'Você viu o tamanho da confusão?',
  'Passei agora em frente à padaria e',
  'Juro por Deus,',
  'Quem mora aqui há anos sabe:',
];

const STREET_OPENERS_NIGHT = [
  'Nessa hora da noite,',
  'Rapaz, de madrugada aqui,',
  'Vou logo pra casa porque',
  'Tô andando rápido porque',
  'Essa rua escura aqui tá complicada:',
  'Minha mãe já me ligou três vezes:',
  'Cuidado andando sozinho aí, viu?',
  'O silêncio de hoje tá estranho...',
  'Passou uma viatura agora pouco e',
  'Olha a hora que já é e',
  'Se eu fosse você não ficava bobeando aqui,',
  'De noite esse bairro vira outro lugar:',
  'Só desci pra comprar remédio e',
  'Tranquei o portão duas vezes hoje porque',
];

const STREET_TOPICS_ADULT = [
  'a gasolina subiu de novo e o salário continua parado no mesmo lugar',
  'o aluguel aqui na Vila Horizonte tá ficando impossível de pagar',
  'tão falando que o movimento lá perto da praça esquentou essa semana',
  'o rapaz da padaria comentou que ouviu disparo ontem de madrugada perto da avenida',
  'a fila no Hospital Municipal tava enorme de manhã cedo, faltando médico de plantão',
  'o pessoal diz que a briga de facção voltou a rondar ali pro lado da baixada',
  'tem morador que nem abre mais o portão depois das nove da noite com medo de assalto',
  'o vizinho que trabalhava de motorista foi embora do bairro semana passada',
  'minha família toda tá querendo se mudar, mas não é fácil largar a casa própria',
  'a viatura demora demais quando acontece coisa séria, mas pra dar blitz aparece em dois minutos',
  'o comércio fechou mais cedo hoje porque ninguém quer arriscar ficar aberto à noite',
  'a dona da farmácia falou que tá vendendo calmante igual água pro pessoal daqui',
  'aquele menino que cresceu na rua de trás acabou se envolvendo com coisa errada',
  'a mãe dele vivia avisando pra largar aquelas amizades, mas ele não quis ouvir ninguém',
  'tem dia que o bairro parece tranquilo demais, no outro já vira notícia no Canal 14',
  'a ambulância do SAMU cortou a avenida inteira ontem à noite com a sirene no talo',
  'o pessoal tá fazendo vaquinha na igreja pra ajudar uma família que perdeu tudo',
  'a luz do poste daquela travessa pisca toda noite e a prefeitura não arruma',
  'meu primo abriu uma oficina ali perto mas disse que o seguro subiu um absurdo',
  'a gente trabalha o mês inteiro honesto pra ver gente se perdendo por dinheiro fácil',
  'o delegado deu entrevista ontem prometendo reforçar a ronda na entrada do bairro',
  'essa barbaridade que anda acontecendo não tem explicação, todo mundo com medo',
  'o preço do feijão e do arroz no mercado subiu de novo e o povo só aperta o cinto',
  'vi um cara todo suspeito rondando a frente da escola ontem na hora da saída',
  'falaram que os peritos do IML trabalharam até três da manhã naquela outra ocorrência',
  'meu irmão perdeu o emprego na obra e tá fazendo bico de motoboy na chuva',
  'ninguém aguenta mais viver com grade na janela e medo de atender a porta',
  'tem vagabundo solto aí que não tem respeito pela vida de um pai de família',
];

const STREET_ENDINGS_ADULT = [
  'e eu sinceramente já nem sei mais o que pensar.',
  'é triste demais ver nossa cidade ficando assim.',
  'tomara que essa semana acalme um pouco.',
  'todo mundo comenta a mesma coisa lá no trabalho.',
  'a gente só quer paz pra criar a família em segurança.',
  'não adianta só reclamar, mas dá uma revolta grande.',
  'se continuar desse jeito ninguém aguenta morar aqui.',
  'eu mesmo evito passar por lá depois que escurece.',
  'cada um que cuide bem dos seus, viu?',
  'mas Deus é maior e a gente segue na luta todo dia.',
  'no fim das contas quem paga o pato é sempre o trabalhador.',
  'só espero não sair mais ninguém machucado nessa história.',
  'quem diria que um lugar tão calmo ia chegar nesse ponto.',
  'fica de olho aberto quando dobrar a esquina.',
  'uma barbaridade dessas devia dar cadeia perpétua.',
  'enquanto a lei for fraca, bandido vai rir da cara do povo.',
  'já pedi pra minha esposa não voltar a pé do ponto.',
  'o negócio tá feio mesmo, viu?',
];

const STREET_ELDER_OPENERS = [
  'Meu filho,',
  'Antigamente isso aqui era tudo diferente,',
  'Já tenho idade demais pra me enganar:',
  'No meu tempo de moço,',
  'Vou te dar um conselho de quem já viu muita coisa:',
  'A gente dormia de janela aberta aqui,',
  'Eu vi esse bairro nascer, e te digo:',
  'Com meus cabelos brancos eu nunca vi tamanho absurdo:',
  'Escuta o que eu tô te falando,',
];

const STREET_ELDER_TOPICS = [
  'hoje ninguém mais respeita pai, mãe e nem os mais velhos',
  'a juventude tá se perdendo muito rápido por causa de influência ruim na esquina',
  'a família sofre em silêncio quando um neto ou filho cai nesse caminho errado',
  'o Hospital Municipal vivia vazio, agora toda noite chega sirene e correria',
  'falta escola aberta à noite, falta esporte e sobra tentação na rua',
  'todo mundo só olha pro celular e não sabe nem o nome do vizinho do lado',
  'eu rezo toda noite pra essa violência passar longe da porta da minha casa',
  'já enterrei muito conhecido novo que achou que vida fácil tinha futuro',
  'esses vagabundos que atiram no meio da rua não sabem o peso da dor de uma mãe',
  'a rua era cheia de criança brincando até tarde, hoje é só medo e tranca no portão',
];

const STREET_ELDER_ENDINGS = [
  'pense bem antes de dar ouvido a conversa torta.',
  'valorize sua mãe e seu trabalho enquanto há tempo.',
  'que Deus proteja cada pessoa de bem que passa por aqui.',
  'quem planta confusão uma hora colhe o dobro.',
  'cuide da sua vida com cabeça fria, tá bom?',
  'a paz dentro de casa vale mais que qualquer dinheiro.',
  'é uma tristeza sem fim assistir o jornal hoje em dia.',
  'só a justiça de cima e a polícia firme pra mudar isso.',
];

const STREET_CHILD_TOPICS = [
  'minha mãe falou que não pode mais brincar na calçada depois que escurece',
  'hoje a tia da escola falou pra gente sempre andar perto do portão',
  'vi a ambulância branca passar correndo fazendo uíííí-uóóó na avenida!',
  'ontem à noite ouvi um barulhão parecendo bomba e meu cachorro se escondeu debaixo da cama',
  'meu tio disse que o hospital fica logo ali perto da delegacia',
  'tô juntando dinheiro da mesada pra comprar sorvete e figurinha no mercado',
  'quando eu crescer quero ser médico ou policial pra ajudar todo mundo aqui',
  'os meninos da rua de baixo tão falando só do que passou ontem na televisão',
  'minha avó desligou a TV porque disse que tava muito triste o jornal',
  'o carro do IML passou ali na rua com aquela luz azul piscando',
];

const STREET_POLICE_TOPICS = [
  'estamos reforçando o patrulhamento após denúncias de disparos na região',
  'quem tiver informação anônima pode ligar 190, não precisa se identificar',
  'as viaturas estão circulando entre a delegacia, o hospital e a avenida principal',
  'a orientação é evitar aglomeração em ruas escuras durante a madrugada',
  'equipes do SAMU e da perícia estão trabalhando integradas com a nossa guarnição',
  'qualquer movimentação suspeita em frente a residências deve ser informada imediatamente',
  'nosso efetivo tá em alerta hoje, mas seguimos garantindo o fluxo do bairro',
  'se ouvir tiros, não vá pra janela filmar — procure abrigo imediatamente',
  'o delegado já pediu apoio da inteligência pra prender os envolvidos',
  'estamos analisando câmeras de comércios e residências próximas ao local',
];

const CRIME_REACTION_SNIPPETS = [
  'Tu soube do que rolou agora pouco? Que barbaridade no meio da rua!',
  'Ainda tá ecoando aquele tiro na minha cabeça, não consigo acreditar...',
  'Dizem que o cara ainda tava respirando quando caiu no asfalto...',
  'Coitada da família dele, imagina receber uma notícia dessa pelo celular.',
  'Falaram que tinha ligação com facção, mas eu não quero nem botar minha mão no fogo.',
  'Eu conhecia ele de vista, sempre cumprimentava quando ia pro serviço.',
  'O repórter do Canal 14 já tá perguntando pra todo mundo o que aconteceu.',
  'Ninguém fala nada perto da polícia por medo de sobrar pra quem mora aqui.',
  'Tomara que a ambulância chegue logo antes que seja tarde demais.',
  'E o pior: tem gente dizendo que o atirador fugiu a pé pelas travessas.',
  'Espero que a polícia prenda esse vagabundo logo, não dá pra deixar solto!',
  'Minha esposa ficou tremendo de medo aqui dentro, fechamos todas as cortinas.',
  'O delegado já chegou falando que vão analisar cada câmera dessa avenida.',
  'Parece que não tinha nem parente perto ainda, vão ter que reconhecer no IML.',
  'Que covardia desgraçada, atirar na luz do dia onde passa criança!',
  'Tô até pensando em trocar de bairro, toda semana é ambulância e rabecão aqui.',
];

const SHORT_BUBBLE_REACTIONS = [
  'Que barbaridade!',
  'Que tristeza, viu...',
  'Cadê o SAMU?',
  'Cuidado nessa rua!',
  'Vi no Canal 14!',
  'Revolta demais...',
  'Prende esse vagabundo!',
  'Ninguém merece isso.',
  'Ouviu o tiro?',
  'Deus me livre!',
  'Tô indo pra casa.',
  'Passou a ambulância!',
  'Chama a perícia!',
  'Tão investigando...',
  'Tudo tão caro hoje.',
  'Bairro mudou demais.',
  'Cadê a segurança?',
  'Mão na consciência!',
  'Delegado tá aí!',
  'Fiquei em choque!',
];

export type NpcDialogueAge = 'adult' | 'elder' | 'child' | 'police';

export function generateStreetChatter(
  ageGroup: NpcDialogueAge,
  isNight: boolean,
  hasRecentCrime = false
): string {
  return pickFresh(() => {
    if (hasRecentCrime && Math.random() < 0.62) {
      const lead = pick(
        ['Rapaz, ', 'Tu viu? ', 'Gente, ', 'Sério, ', 'Nossa, ', 'Ai meu Deus, ', 'Olha isso, ', ''],
        'crime_lead'
      );
      const base = pick(CRIME_REACTION_SNIPPETS, 'crime_snip');
      const tail = pick(
        [
          ' A cidade não era assim não.',
          ' Tô com o coração na mão.',
          ' Vai dar o que falar no jornal.',
          ' Ninguém tem coragem de testemunhar.',
          ' Que Deus conforte a mãe.',
          ' Espero que peguem quem fez isso logo.',
          ' Que mundo doente é esse...',
          '',
        ],
        'crime_tail'
      );
      return `${lead}${base}${tail}`.trim();
    }
    if (ageGroup === 'police') {
      const lead = pick(['Atenção, cidadão: ', 'Pois é, ', 'Olha, ', 'Em ronda aqui: ', ''], 'pm_lead');
      const tail = pick(
        [
          ' Mantenha cuidado.',
          ' Qualquer coisa acione o 190.',
          ' Estamos de olho na região.',
          ' Siga com segurança.',
          ' Bandido nenhum vai ter paz aqui.',
        ],
        'pm_tail'
      );
      return `${lead}${pick(STREET_POLICE_TOPICS, 'pm_topic')}.${tail}`.trim();
    }
    if (ageGroup === 'child') {
      const lead = pick(['Sabia que ', 'Ei! ', 'Olha só: ', 'Hoje ', 'Nossa, '], 'kid_lead');
      const tail = pick(
        [
          ' Bem doido, né?',
          ' Eu achei muito louco!',
          ' Vou contar pro meu amigo!',
          ' Haha, sério mesmo!',
          ' Fiquei até com medo!',
        ],
        'kid_tail'
      );
      return `${lead}${pick(STREET_CHILD_TOPICS, 'kid_topic')}!${tail}`.trim();
    }
    if (ageGroup === 'elder') {
      return `${pick(STREET_ELDER_OPENERS, 'eld_o')} ${pick(STREET_ELDER_TOPICS, 'eld_t')}, ${pick(STREET_ELDER_ENDINGS, 'eld_e')}`;
    }
    const opener = pick(isNight ? STREET_OPENERS_NIGHT : STREET_OPENERS_DAY, isNight ? 'st_on' : 'st_od');
    return `${opener} ${pick(STREET_TOPICS_ADULT, 'st_t')}, ${pick(STREET_ENDINGS_ADULT, 'st_e')}`;
  });
}

export function generateStreetContextualReply(
  ageGroup: NpcDialogueAge,
  context: 'compliment' | 'provoke' | 'task' | 'help' | 'play' | 'selfie' | 'agree' | 'cheeky'
): string {
  return pickFresh(() => {
    if (ageGroup === 'police') {
      if (context === 'provoke') {
        return pick([
          'Abaixa o tom aí, cidadão. Tô trabalhando pela sua segurança.',
          'Respeita a farda! Se continuar com desacato vai pra delegacia.',
          'Melhor você seguir seu caminho antes que complique pro seu lado.',
        ], 'pm_prov');
      }
      if (context === 'compliment') {
        return pick([
          'Valeu mesmo! A gente arrisca a vida na rua todo dia por esse bairro.',
          'Obrigado pelo apoio! É bom ouvir reconhecimento do cidadão de bem.',
          'Seguimos firmes! Qualquer emergência pode acionar o 190.',
        ], 'pm_comp');
      }
      return pick([
        'Estamos cobrindo toda a região entre a delegacia, o hospital e as avenidas.',
        'Fique atento ao andar à noite. Viatura em ronda constante por aqui.',
        'A investigação não para. Se vir algo suspeito, passe pra nossa equipe.',
      ], 'pm_gen');
    }
    if (context === 'compliment') {
      return pick([
        'Poxa, brigadão mesmo! Hoje em dia quase ninguém fala uma palavra boa.',
        'Caramba, tu ganhou meu dia agora! Deus te abençoe.',
        'Valeu demais, vizinho! Só notícia ruim no jornal, bom ouvir um elogio.',
        'Nossa, fiquei até sem jeito! Obrigado de coração mesmo.',
      ], 'st_comp');
    }
    if (context === 'provoke') {
      return pick([
        'Ei, tá maluco? Vê lá como você fala comigo no meio da rua!',
        'Sai fora, mano! Eu tô na minha e você vem caçar confusão?',
        'Melhor você baixar a bola antes que alguém chame a polícia!',
        'Que falta de educação é essa? Vai procurar o que fazer!',
      ], 'st_prov');
    }
    if (context === 'task') {
      return pick([
        'Tô correndo pro mercado antes que feche, depois ainda tenho que buscar remédio.',
        'Indo pagar umas contas atrasadas e resolver um pepino lá no centro.',
        'Tô voltando do trabalho esgotado, só queria deitar e assistir um pouco de TV.',
        'Passei no Hospital Municipal pra ver um parente e agora tô voltando pra casa.',
      ], 'st_task');
    }
    if (context === 'help') {
      return pick([
        'A Delegacia fica ali na Rua das Acácias, e o Hospital Municipal logo ao lado!',
        'Se precisar de socorro médico é só discar 192 pro SAMU ou ir pro Pronto-Socorro.',
        'A avenida principal corta o bairro todo, você chega rápido em qualquer loja.',
        'Cuidado naquelas ruas mais escuras à noite, tão acontecendo uns assaltos por lá.',
      ], 'st_help');
    }
    if (context === 'selfie') {
      return pick([
        'Bora tirar logo antes que passe uma viatura atrás e vire meme!',
        'Opa, manda esse sorriso aí! Só não me marca em notícia do Canal 14, viu!',
        'Fechou! Puxa o celular que essa foto vai ficar boa demais.',
      ], 'st_self');
    }
    if (context === 'play') {
      return pick([
        'Haha, tu não existe mesmo! Fez até eu esquecer os problemas do bairro.',
        'Aí sim, deu uma risada sincera agora! Tava precisando mesmo.',
        'Haha, figura demais você! A rua tava tensa, bom dar uma descontraída.',
      ], 'st_play');
    }
    if (context === 'cheeky') {
      return pick([
        'Então tá, continua duvidando... depois não diz que eu não avisei!',
        'Ah é? Pergunta pro rapaz da padaria se eu tô inventando história!',
        'Cada um acredita no que quer, né? Mas a rua não mente.',
      ], 'st_chk');
    }
    return pick([
      'É exatamente isso que eu vivo falando lá em casa! Ainda bem que alguém enxerga.',
      'Né não? A gente trabalha duro e tem que engolir cada absurdo nesse bairro.',
      'Pois é! Se todo mundo pensasse assim a cidade tava bem melhor.',
    ], 'st_agr');
  });
}

export function generateAmbientBubble(hasRecentCrime = false, ageGroup: NpcDialogueAge = 'adult'): string {
  if (hasRecentCrime) {
    return pickFresh(() =>
      pick(
        [
          ...SHORT_BUBBLE_REACTIONS,
          'Era conhecido aqui!',
          'Tava com facção?',
          'Trabalhador demais...',
          'Pobre da mãe dele...',
          'SAMU tá chegando!',
          'Polícia demorou!',
          'Vi tudo da janela!',
          'Covardia pura!',
          'Reconhecer no IML...',
        ],
        'amb_crime'
      )
    );
  }
  if (ageGroup === 'police') {
    return pick(['Ronda 190 ativa', 'Tudo sob controle?', 'Olho vivo na rua', 'Qualquer coisa, 190'], 'amb_pm');
  }
  if (ageGroup === 'child') {
    return pick(['Bora brincar!', 'Quero sorvete!', 'Tô saindo da aula', 'Olha a ambulância!'], 'amb_kid');
  }
  return pickFresh(() =>
    pick(
      [
        'Aluguel tá caro...',
        'Passou no Canal 14',
        'Fila no hospital',
        'Dia puxado hoje',
        'Indo pro trampo',
        'Bairro tá tenso',
        'Ouvi tiro ontem',
        'Que calor, viu...',
        'Vou ligar pra mãe',
        'Mercado subiu tudo',
        'Esperando o ônibus',
        'Tomara que chova',
        'Prende esse povo!',
        'Cadê a viatura?',
      ],
      'amb_day'
    )
  );
}

// ---------------------------------------------------------------------------
// REALISTIC MNC NOTÍCIAS: ANCHOR OPINIONS + DELEGADO + SAMU + IML + FAMÍLIA
// ---------------------------------------------------------------------------

const FAMILY_ROLES: Array<{ label: FamilyRelationLabel; names: string[]; gender: 'm' | 'f' }> = [
  { label: 'Mãe da vítima', names: ['Dona Maria', 'Dona Francisca', 'Dona Socorro', 'Dona Conceição', 'Dona Lúcia', 'Dona Rosângela', 'Dona Ivone', 'Dona Cícera'], gender: 'f' },
  { label: 'Pai da vítima', names: ['Seu José', 'Seu Antônio', 'Seu Raimundo', 'Seu Geraldo', 'Seu Manoel', 'Seu Valdir', 'Seu Sebastião'], gender: 'm' },
  { label: 'Irmão da vítima', names: ['Douglas', 'Everton', 'Welington', 'Júnior', 'Henrique', 'Danilo', 'Igor', 'Leandro'], gender: 'm' },
  { label: 'Irmã da vítima', names: ['Camila', 'Vanessa', 'Patrícia', 'Aline', 'Priscila', 'Tatiane', 'Fernanda'], gender: 'f' },
  { label: 'Esposa da vítima', names: ['Jéssica', 'Amanda', 'Bruna', 'Karine', 'Débora', 'Sabrina', 'Larissa'], gender: 'f' },
  { label: 'Tio da vítima', names: ['Seu Cláudio', 'Seu Roberto', 'Tio Edson', 'Tio Marcelo', 'Tio Adilson'], gender: 'm' },
  { label: 'Avó da vítima', names: ['Dona Tereza', 'Dona Helena', 'Dona Nair', 'Dona Benedita', 'Dona Zilda'], gender: 'f' },
  { label: 'Amigo de infância', names: ['Wesley', 'Fabiano', 'Maicon', 'Renan', 'Caio', 'Breno'], gender: 'm' },
  { label: 'Vizinho de anos', names: ['Seu Sérgio', 'Seu Moacir', 'Seu Walter', 'Seu Jaime'], gender: 'm' },
];

const DELEGADO_PROFILES: Array<{ name: string; gender: 'm' | 'f'; unit: string }> = [
  { name: 'Dr. Ricardo Mendes', gender: 'm', unit: 'Divisão de Homicídios da Polícia Civil' },
  { name: 'Dra. Fernanda Alencar', gender: 'f', unit: '14ª Delegacia de Polícia Civil' },
  { name: 'Dr. Marcelo Nogueira', gender: 'm', unit: 'Plantão Central da Polícia Civil' },
  { name: 'Dra. Patrícia Azevedo', gender: 'f', unit: 'Delegacia de Investigação Geral' },
  { name: 'Dr. Cláudio Ferreira', gender: 'm', unit: 'DHPP de Nova Serra' },
  { name: 'Dra. Renata Oliveira', gender: 'f', unit: '14ª Delegacia de Polícia Civil' },
];

const SAMU_NAMES: Array<{ name: string; gender: 'm' | 'f' }> = [
  { name: 'Dr. Tiago Ribeiro (SAMU)', gender: 'm' },
  { name: 'Dra. Carla Santana (SAMU)', gender: 'f' },
  { name: 'Dr. Felipe Rocha (SAMU)', gender: 'm' },
  { name: 'Dra. Juliana Moura (SAMU)', gender: 'f' },
  { name: 'Enf. Robson Dias (SAMU)', gender: 'm' },
  { name: 'Dra. Beatriz Campos (SAMU)', gender: 'f' },
];

const IML_NAMES: Array<{ name: string; gender: 'm' | 'f' }> = [
  { name: 'Perito Paulo Carvalho (IML)', gender: 'm' },
  { name: 'Perita Andréa Nunes (IML)', gender: 'f' },
  { name: 'Perito Marcos Teixeira (IML)', gender: 'm' },
  { name: 'Perita Simone Costa (IML)', gender: 'f' },
  { name: 'Perito Renato Lopes (IML)', gender: 'm' },
];

const VICTIM_JOBS = [
  'motoboy',
  'pedreiro',
  'ajudante de carga',
  'mecânico',
  'padeiro',
  'barbeiro',
  'vendedor de loja',
  'eletricista',
  'motorista de aplicativo',
  'estoquista no mercado',
  'garçom',
  'pintor residencial',
  'entregador de gás',
];

const FACTION_CONTEXTS = [
  'tinha dívida com o pessoal do tráfico lá da outra ponta do bairro',
  'andava se metendo com uma facção rival e já vinha sofrendo ameaça faz meses',
  'foi visto ontem discutindo com uns caras de outra quebrada por causa de ponto de venda',
  'já tinha passagem por envolvimento com facção, mas dizia pra mãe que ia sair dessa vida',
  'estava devendo dinheiro pro grupo que domina a área perto da baixada',
  'tinha recebido recado no celular dizendo pra não pisar mais naquela avenida',
  'andava com companhias pesadas ligadas ao crime organizado da zona sul',
  'estava tentando se afastar da facção, mas infelizmente o passado cobrou a conta',
  'foi avisado pela própria mãe que aquele grupo ia cobrar caro uma hora ou outra',
];

const WORKER_OPENERS = [
  'Eu tô sem chão até agora,',
  'Pelo amor de Deus, olha a barbaridade que fizeram com ele,',
  'Eu não consigo nem respirar direito falando isso,',
  'Cheguei correndo quando me ligaram dizendo que tava caído aqui,',
  'É uma dor que rasga o peito,',
  'Meu coração tá em pedaços,',
  'A gente nunca imagina passar por uma tragédia dessas na própria rua,',
  'Tava esperando ele chegar pra jantar agora pouco,',
  'Me diz como é que um pai aguenta ver o filho estendido no asfalto?',
];

const WORKER_FACTS = (name: string, job: string) => [
  `${name} era trabalhador, ralava de ${job} todo dia de manhã até a noite e nunca mexeu com nada de errado`,
  `${name} era o pilar da nossa casa, sempre pagando conta honestamente como ${job} e ajudando todo mundo aqui`,
  `quem conhece sabe que ${name} não tinha briga com ninguém, vivia só do trabalho como ${job} e da família`,
  `nunca teve envolvimento com facção nenhuma! Ele era apenas um ${job} pai de família que tava passando pela rua na hora errada`,
  `não deixa ninguém falar que ele era bandido não! ${name} suava a camisa como ${job}, todo mundo do bairro respeitava`,
  `ele saiu de casa de chinelo só pra comprar pão depois do turno de ${job} e acontece uma covardia dessas`,
];

const WORKER_ENDINGS = [
  'Eu só quero justiça e que a polícia coloque esse vagabundo atrás das grades.',
  'A polícia demora pra aparecer e quem paga é o povo inocente que trabalha.',
  'Não dá mais pra viver nessa cidade com tanto tiro e tanta impunidade.',
  'Peço pelo amor de Deus que quem viu alguma coisa denuncie no 190.',
  'Só Deus pra dar força pra nossa família atravessar essa madrugada.',
  'Espero que não vire só mais um número esquecido nessa delegacia.',
  'Esse assassino frio tirou a vida de um inocente, tem que apodrecer na cadeia!',
];

const INVOLVED_OPENERS = [
  'Vou ser sincero com vocês do jornal, não vou mentir:',
  'A gente sofre do mesmo jeito, mesmo sabendo dos erros dele:',
  'Eu já chorava antes mesmo disso acontecer porque eu sabia:',
  'Não vou passar pano porque a família avisou demais:',
  'É doloroso admitir na frente das câmeras, mas a verdade é essa:',
  'Quantas vezes eu ajoelhei no chão pedindo pra ele largar aquilo...',
  'Ninguém em casa queria acreditar, mas todo mundo já temia essa ligação:',
];

const INVOLVED_ENDINGS = [
  'Mesmo errado, era meu sangue e ninguém merece morrer estendido no asfalto desse jeito.',
  'Ele tinha coração bom com a gente em casa, só escolheu a companhia errada lá fora.',
  'Eu espero que os jovens que tão assistindo agora abram o olho antes que seja a mãe deles chorando aqui.',
  'Não desejo essa cena pra família de ninguém, nem pra quem fez isso.',
  'A gente só queria que o SAMU tivesse chegado a tempo de dar uma segunda chance pra ele.',
  'Quem entra nessa vida de facção acha que tem poder, mas no fim sobra só a dor pra família.',
  'A gente perdeu ele primeiro pras ruas e agora perdeu pra sempre.',
];

const AMBIGUOUS_LINES = (name: string) => [
  `Olha, eu ouvia fofoca na rua dizendo que ${name} tinha umas amizades meio estranhas, mas dentro de casa ele sempre foi calmo e carinhoso.`,
  `Ninguém sabe ao certo o que motivou isso. Falavam em acerto de contas, falavam em assalto... a gente só quer que investiguem direito.`,
  `Ele sumia uns dias sem dar notícia e voltava calado. A gente perguntava, ele desconversava... agora aconteceu essa tragédia.`,
  `Era um menino querido aqui na rua, mas tava andando diferente nos últimos meses. Não posso acusar ninguém sem prova.`,
  `Tinha dia que ele trabalhava direito, tinha dia que sumia de madrugada. A polícia vai ter que esclarecer quem fez essa crueldade.`,
];

const ANCHOR_INTROS = (street: string, crimeLabel: string) => [
  `Atenção, interrompemos a programação para um plantão direto da ${street}: ${crimeLabel}.`,
  `Situação gravíssima neste momento na ${street}! Nossa equipe chegou ao local de ${crimeLabel}.`,
  `Mais um episódio de pura violência sacode Nova Serra! Direto da ${street}, registro de ${crimeLabel}.`,
  `Voltamos ao vivo com imagens exclusivas da ${street}, onde moradores estão em choque com ${crimeLabel}.`,
  `Infelizmente trazemos notícias revoltantes nesta edição: agora pouco na ${street}, caso de ${crimeLabel}.`,
  `É revoltante o que está acontecendo na nossa cidade! Agora mesmo na ${street}: ${crimeLabel}.`,
];

// Strong, realistic Brazilian police-show anchor opinions ("espero que esse vagabundo seja preso", "barbaridade", etc.)
const ANCHOR_RAW_OPINIONS = [
  'Olha, é uma barbaridade o que fizeram aqui! Eu falo mesmo: espero que a polícia coloque as mãos nesse vagabundo o quanto antes!',
  'Que covardia desgraçada! Um cidadão não pode nem sair na própria rua sem correr o risco de ser executado por um bandido sem coração.',
  'É absurdo, revoltante, inaceitável! Um criminoso desses não merece andar solto no meio de trabalhadores e crianças.',
  'A gente pergunta: cadê a resposta firme contra a violência? Esse vagabundo tem que ser preso e pagar caro atrás das grades!',
  'Que barbaridade sem tamanho! Não tem como assistir a uma cena dessas sem ficar indignado com tanta frieza.',
  'Espero sinceramente que a investigação não esfrie e que o autor dessa crueldade seja capturado nas próximas horas!',
  'Enquanto o trabalhador acorda às cinco da manhã pra pagar imposto, tem marginal atirando no meio da rua como se a vida não valesse nada.',
  'Não dá pra passar pano pra uma violência dessa! É cadeia fechada pro vagabundo que apertou o gatilho!',
  'A demora na chegada do socorro e das viaturas revolta ainda mais quem presenciou tudo da calçada.',
  'Nossa cidade pede socorro! Famílias estão chorando agora mesmo por causa da audácia de criminosos que se acham donos da rua.',
  'É de embrulhar o estômago. Mais uma família destruída, mais uma noite de sirene e sangue no asfalto de Nova Serra.',
  'Se a justiça funcionar de verdade dessa vez, esse covarde não vê a luz do sol por muitos anos!',
];

const ANCHOR_SIGN_OFFS = [
  'Se você tiver qualquer pista anônima sobre o vagabundo que fugiu, ligue 190. O sigilo é total.',
  'Seguimos ao vivo da ocorrência trazendo cada atualização do SAMU, da Delegacia e do IML.',
  'Nossos profundos sentimentos à família. Continuamos cobrando justiça aqui no MNC Notícias.',
  'Qualquer novidade do Hospital Municipal ou da prisão desse suspeito a gente entra no ar na hora.',
  'Denuncie, não se cale! É a sua informação anônima que ajuda a tirar esse criminoso de circulação.',
];

const NO_FAMILY_LINES = (victimName: string) => [
  `Até o momento nenhum familiar compareceu à cena para reconhecer o corpo. Segundo o IML, ${victimName} será levado para exame e aguardará reconhecimento oficial da família.`,
  `Uma cena ainda mais triste: ainda não há parentes no local. A perícia recolhe documentos e digitais para localizar a família e fazer o reconhecimento no instituto.`,
  `Ninguém da família chegou até agora para identificar oficialmente a vítima. O corpo segue ao IML, onde deve permanecer aguardando reconhecimento de algum parente.`,
];

export function generateNewsScript(opts: {
  type: DialogueCrimeKind;
  streetName: string;
  victimName: string;
  victimNames?: string[];
  victimCount?: number;
  victimWounded?: boolean;
  victimIsPolice?: boolean;
  witnessed?: boolean;
  wantedClothes?: string;
  suspectDesc?: string;
}): GeneratedNewsDialogue {
  const {
    type,
    streetName,
    victimName,
    victimNames,
    victimCount = 1,
    victimWounded,
    victimIsPolice = false,
    witnessed,
    wantedClothes,
    suspectDesc,
  } = opts;

  const isMulti = victimCount >= 2;
  const allNamesText =
    victimNames && victimNames.length >= 2
      ? victimNames.slice(0, -1).join(', ') + ' e ' + victimNames[victimNames.length - 1]
      : victimName;

  const fam = pick(FAMILY_ROLES, 'fam_role');
  const famName = pick(fam.names, 'fam_name');
  const job = pick(VICTIM_JOBS, 'vic_job');
  const delegadoPick = pick(DELEGADO_PROFILES, 'del_name');
  const delegadoName = delegadoPick.name;
  const delegadoGender = delegadoPick.gender;
  const delegadoUnit = delegadoPick.unit;
  const samuPick = pick(SAMU_NAMES, 'samu_name');
  const imlPick = pick(IML_NAMES, 'iml_name');

  const hasBody = type === 'homicidio' || type === 'tiroteio';
  // Family ALWAYS appears (~86% of the time; 100% for fallen police officers!)
  const hasFamilyOnScene = hasBody && (victimIsPolice ? true : Math.random() > 0.14);

  const r = Math.random();
  const victimBackground: 'trabalhador' | 'envolvido' | 'ambiguo' =
    victimIsPolice
      ? 'trabalhador'
      : type === 'trafico' || type === 'armas'
        ? 'envolvido'
        : r < 0.44
          ? 'trabalhador'
          : r < 0.78
            ? 'envolvido'
            : 'ambiguo';

  // Family interview lines
  let familyInterviewLines: string[] = [];
  if (hasFamilyOnScene) {
    if (victimIsPolice) {
      familyInterviewLines = [
        pickFresh(() =>
          pick([
            `Ele saiu de casa cedo fardado, deu um beijo na nossa família e disse que ia voltar pro jantar. Ele amava proteger essa cidade.`,
            `A gente sempre rezava toda vez que ele vestia essa farda. ${victimName} era um homem honrado, dedicou a vida pra defender pessoas que nem conhecia.`,
            `É uma dor que não cabe no peito. Ele nunca fugiu do dever, sempre dizia que a farda era a promessa dele com a população.`,
          ], 'pm_fam_1')
        ),
        pickFresh(() =>
          pick([
            `Só pedimos respeito e justiça. Que o responsável por tirar a vida de um servidor público seja identificado e responda perante a lei.`,
            `Agora resta a saudade e o orgulho do homem que ele foi. Que a corporação e a sociedade nunca esqueçam quem caiu protegendo as ruas.`,
          ], 'pm_fam_2')
        ),
      ];
    } else if (victimBackground === 'trabalhador') {
      familyInterviewLines = [
        pickFresh(() => `${pick(WORKER_OPENERS, 'wk_o')} ${pick(WORKER_FACTS(victimName, job), 'wk_f')}.`),
        pickFresh(() => pick(WORKER_ENDINGS, 'wk_e')),
      ];
    } else if (victimBackground === 'envolvido') {
      familyInterviewLines = [
        pickFresh(() => `${pick(INVOLVED_OPENERS, 'inv_o')} ${victimName} ${pick(FACTION_CONTEXTS, 'fac_c')}.`),
        pickFresh(() => pick(INVOLVED_ENDINGS, 'inv_e')),
      ];
    } else {
      familyInterviewLines = [
        pickFresh(() => pick(AMBIGUOUS_LINES(victimName), 'amb_l')),
        pickFresh(() =>
          pick(
            [
              'A polícia tem que investigar fundo e não deixar essa barbaridade impune.',
              'É uma dor que ninguém imagina até acontecer dentro da própria casa.',
              'Agora é esperar notícia do hospital e rezar pelo melhor.',
              'Que prendam logo esse covarde antes que faça outra vítima na cidade.',
            ],
            'amb_e'
          )
        ),
      ];
    }
  }

  // Grounded, realistic Brazilian Polícia Civil press statement (strictly confirmed facts vs unknown)
  const delegadoInterviewLines: string[] = victimIsPolice
    ? [
        pickFresh(() =>
          witnessed && wantedClothes
            ? `É um momento de profundo luto para todas as forças de segurança. A ${delegadoUnit} já instaurou inquérito prioritário sobre o ataque contra o policial militar ${victimName} na ${streetName}. Há relato preliminar de um suspeito com ${wantedClothes}, mas ainda sem identificação civil confirmada.`
            : `Falo com muito pesar neste momento. A ${delegadoUnit} assumiu com prioridade absoluta a apuração da morte do policial militar na ${streetName}. Atacar um agente em serviço é um atentado contra toda a sociedade.`
        ),
        pickFresh(() =>
          pick([
            'Estamos trabalhando de forma integrada com o comando da Polícia Militar, perícia científica e monitoramento por câmeras para identificar e responsabilizar o autor nos termos da lei.',
            'Nossos sentimentos à família e aos colegas de farda. O inquérito segue em sigilo para preservar as diligências, e qualquer denúncia anônima pode ser feita pelo 190.',
          ], 'del_pm_2')
        ),
      ]
    : [
    pickFresh(() =>
      isMulti
        ? `Boa noite. A ${delegadoUnit} já instaurou inquérito sobre essa ocorrência grave na ${streetName}. Temos ${victimCount} vítimas confirmadas até o momento, e o local foi totalmente isolado para o trabalho da Polícia Científica.`
        : type === 'assalto'
          ? witnessed && wantedClothes
            ? `Aqui na ${delegadoUnit}, registramos o boletim de ocorrência e já ouvimos a vítima. A descrição da vestimenta, ${wantedClothes}, foi repassada às equipes em patrulhamento, mas a identidade do suspeito ainda não foi confirmada.`
            : `Já abrimos investigação sobre o roubo ocorrido na ${streetName}. A vítima está segura e vamos requisitar imagens de câmeras da região para identificar o autor.`
          : victimWounded
            ? witnessed && wantedClothes
              ? `O caso na ${streetName} está sendo apurado pela ${delegadoUnit} como tentativa de homicídio. Temos relato preliminar de um suspeito com ${wantedClothes}, mas ainda não confirmamos identidade nem motivação.`
              : `A ${delegadoUnit} já está no local da tentativa de homicídio na ${streetName}. A prioridade agora é o atendimento médico da vítima; em paralelo, solicitamos câmeras próximas e ouviremos testemunhas.`
            : witnessed && wantedClothes
              ? `A ${delegadoUnit} assumiu o inquérito deste caso na ${streetName}. Uma testemunha relatou ter visto um indivíduo com ${wantedClothes}, informação que já está sob checagem. Por enquanto, não vamos adiantar autoria.`
              : `Neste primeiro momento, trabalhamos com os fatos confirmados aqui na ${streetName}. Ainda não temos identificação confirmada do autor dos disparos e nenhuma linha de investigação está descartada antes do laudo pericial.`
    ),
    pickFresh(() =>
      pick(
        [
          'A perícia técnica já está recolhendo vestígios e cápsulas para o laudo balístico. Também vamos solicitar imagens de câmeras comerciais e residenciais do entorno.',
          'Qualquer pessoa que tenha presenciado a movimentação pode colaborar de forma anônima pelo telefone 190 ou diretamente na delegacia. O sigilo é garantido por lei.',
          'Por respeito à família e para não atrapalhar as diligências em andamento, outras informações sobre suspeitos só serão divulgadas após confirmação técnica.',
          'Vamos ouvir familiares e moradores próximos para entender a rotina da vítima antes do crime. Só depois dos laudos poderemos confirmar se há ligação com conflitos anteriores.',
        ],
        'del_l2'
      )
    ),
  ];

  // SAMU 192 medical interview lines
  const samuInterviewLines: string[] = [
    pickFresh(() =>
      victimWounded
        ? `Quando nossa ambulância chegou na ${streetName}, ${
            isMulti ? 'uma das vítimas ainda apresentava pulso fraco' : `${victimName} ainda apresentava sinais vitais`
          }. Estamos estabilizando o sangramento na maca pra levar às pressas ao Hospital Municipal.`
        : isMulti
          ? `Infelizmente, diante da gravidade dos disparos, a nossa equipe do SAMU encontrou ${victimCount} vítimas já sem sinais vitais aqui na via.`
          : `Nossa equipe tentou as manobras de reanimação assim que acessou ${victimName}, mas infelizmente os ferimentos foram graves demais e o óbito foi constatado no local.`
    ),
    pickFresh(() =>
      victimWounded
        ? 'Cada minuto faz diferença agora. A sala vermelha do Pronto-Socorro já foi avisada da nossa chegada.'
        : 'Nosso papel agora é repassar a ocorrência pra Polícia Científica e pro IML realizarem os procedimentos técnicos.'
    ),
  ];

  // IML / Polícia Científica forensic expert interview lines
  const imlInterviewLines: string[] = [
    pickFresh(() =>
      !hasFamilyOnScene
        ? `Até o fechamento desta perícia nenhum familiar apareceu para reconhecer ${victimName}. Vamos recolher o corpo na bolsa técnica e aguardar reconhecimento formal no IML.`
        : `Nossa equipe isolou e numerou os vestígios e cápsulas encontrados no asfalto da ${streetName}. O corpo já está preparado na maca para encaminhamento ao IML.`
    ),
    pickFresh(() =>
      pick(
        [
          'O laudo balístico e a autópsia vão ajudar o delegado a confirmar a distância e o calibre usados no crime.',
          'Toda a coleta fotográfica foi registrada antes da remoção para garantir provas robustas no inquérito.',
          'A família poderá acompanhar a liberação após a conclusão do exame pericial no instituto.',
        ],
        'iml_l2'
      )
    ),
  ];

  let reporterLines: string[] = [];
  let victimInterviewLines: string[] | undefined;

  if (type === 'procurado') {
    reporterLines = [
      pickFresh(
        () =>
          `Plantão urgente! A Polícia Militar procura um suspeito visto por último na região da ${streetName}. ${
            wantedClothes ? `Testemunhas informaram que ele veste ${wantedClothes}.` : 'A identidade ainda não foi confirmada.'
          }`
      ),
      pickFresh(() => pick(ANCHOR_RAW_OPINIONS, 'anc_op')),
      pickFresh(() => pick(ANCHOR_SIGN_OFFS, 'anc_so')),
    ];
  } else if (type === 'assalto') {
    reporterLines = [
      pickFresh(() => pick(ANCHOR_INTROS(streetName, 'um assalto à mão armada'), 'anc_in')),
      pickFresh(() =>
        witnessed && wantedClothes
          ? `Segundo relatos colhidos no local, o vagabundo fugiu usando ${wantedClothes}. A PM analisa imagens da região.`
          : `Ninguém conseguiu identificar o autor no meio da correria. A vítima sobreviveu e conversou ao vivo com a nossa reportagem.`
      ),
      pickFresh(() => pick(ANCHOR_RAW_OPINIONS, 'anc_op')),
    ];
    victimInterviewLines = [
      pickFresh(
        () =>
          `Olha, eu tava andando de boa na ${streetName} quando ele puxou a arma na minha cara. Achei que ia morrer ali mesmo, minhas pernas tremem até agora.`
      ),
      pickFresh(() =>
        witnessed
          ? `Consegui reparar bem na roupa dele na hora que saiu correndo e já passei tudo pro delegado. Espero que prendam esse vagabundo!`
          : `Aconteceu rápido demais, só baixei a cabeça com medo de levar um tiro. É uma barbaridade sair pra trabalhar e não ter mais paz.`
      ),
    ];
  } else if (type === 'trafico') {
    reporterLines = [
      pickFresh(() => pick(ANCHOR_INTROS(streetName, 'uma grande operação contra o tráfico de drogas'), 'anc_in')),
      pickFresh(
        () =>
          `Na mesa de provas estão tijolos de entorpecentes, balança e dinheiro recolhidos pela PM. ${
            suspectDesc ? `${suspectDesc} foi detido em flagrante.` : 'Um suspeito foi conduzido à delegacia.'
          }`
      ),
      pickFresh(() => pick(ANCHOR_RAW_OPINIONS, 'anc_op')),
    ];
  } else if (type === 'armas') {
    reporterLines = [
      pickFresh(() => pick(ANCHOR_INTROS(streetName, 'a apreensão de armamento ilegal pesado'), 'anc_in')),
      pickFresh(
        () =>
          `Fuzis, pistolas e munição foram retirados de circulação na ${streetName}. Segundo o delegado, o material pode ter relação com disputas de facção.`
      ),
      pickFresh(() => pick(ANCHOR_RAW_OPINIONS, 'anc_op')),
    ];
  } else if (victimIsPolice) {
    reporterLines = [
      pickFresh(() =>
        victimWounded
          ? `Plantão extraordinário de luto na ${streetName}. Um policial militar em serviço foi baleado e ainda respira. Equipes do SAMU 192 e da Polícia Civil seguem mobilizadas.`
          : `Nota de pesar e luto oficial em Nova Serra. Um policial militar foi morto em serviço agora pouco na ${streetName}. ${
              witnessed && wantedClothes
                ? `Testemunhas informaram um suspeito com ${wantedClothes}.`
                : 'A identidade do autor ainda não foi confirmada pelas autoridades.'
            }`
      ),
      pickFresh(() =>
        pick([
          'A farda que representa a proteção da população hoje está em luto. Colegas de batalhão prestam homenagens enquanto a perícia trabalha no local.',
          'É uma perda irreparável para a segurança pública e para uma família inteira que esperava esse profissional voltar para casa ao fim do turno.',
        ], 'pm_anc_2')
      ),
      pickFresh(() =>
        'Prestamos toda nossa solidariedade à família, aos amigos e a toda a Polícia Militar neste momento difícil.'
      ),
    ];
  } else {
    // homicidio or tiroteio (single or MULTIPLE victims!)
    const crimeLabel = isMulti
      ? victimCount === 2
        ? `um duplo homicídio brutal que chocou os moradores`
        : victimCount === 3
          ? `um triplo homicídio com cenas fortes de execução`
          : `uma chacina com ${victimCount} vítimas baleadas no meio da rua`
      : victimWounded
        ? `uma tentativa de homicídio — a vítima ainda respira e aguarda socorro do SAMU`
        : type === 'tiroteio'
          ? `uma intensa troca de tiros que terminou em morte`
          : `um homicídio a tiros no meio da via`;

    reporterLines = [
      pickFresh(() => pick(ANCHOR_INTROS(streetName, crimeLabel), 'anc_in')),
      pickFresh(() =>
        isMulti
          ? `São ${victimCount} vítimas caídas na ${streetName}: ${allNamesText}. Uma verdadeira barbaridade! ${
              witnessed && wantedClothes
                ? `Testemunhas viram um atirador usando ${wantedClothes}.`
                : 'O atirador fugiu sem deixar pistas confirmadas.'
            }`
          : victimWounded
            ? `A ambulância do SAMU foi acionada às pressas para tentar estabilizar ${victimName} e levar ao Hospital Municipal. ${
                witnessed && wantedClothes
                  ? `Testemunhas viram um suspeito com ${wantedClothes}.`
                  : 'Até agora ninguém identificou o autor dos disparos.'
              }`
            : `Testemunhas estão em choque atrás da fita amarela. ${
                witnessed && wantedClothes
                  ? `A polícia recebeu a descrição de um suspeito vestindo ${wantedClothes}.`
                  : 'Por medo ou falta de visibilidade, ninguém confirmou quem atirou.'
              }`
      ),
      pickFresh(() => pick(ANCHOR_RAW_OPINIONS, 'anc_op')),
      pickFresh(() =>
        !hasFamilyOnScene
          ? pick(NO_FAMILY_LINES(victimName), 'no_fam')
          : victimBackground === 'envolvido'
            ? `Conversamos agora com ${fam.label.toLowerCase()}, que não escondeu a preocupação com antigas ligações da vítima com grupos criminosos.`
            : victimBackground === 'trabalhador'
              ? `Familiares estão revoltados e garantem que ${victimName} era trabalhador honesto, sem qualquer ligação com o crime.`
              : `Nossa reportagem ouviu ${fam.label.toLowerCase()}, que pede investigação completa para esclarecer essa tragédia.`
      ),
    ];
  }

  const crowdLines = [
    ...Array.from({ length: 4 }, () => generateAmbientBubble(true, 'adult')),
  ];

  return {
    reporterLines,
    hasFamilyOnScene,
    familyRoleLabel: fam.label,
    familyName: famName,
    familyGender: fam.gender,
    familyInterviewLines,
    victimBackground,
    victimInterviewLines,
    delegadoName,
    delegadoGender,
    delegadoInterviewLines,
    samuDoctorName: samuPick.name,
    samuGender: samuPick.gender,
    samuInterviewLines,
    imlExpertName: imlPick.name,
    imlGender: imlPick.gender,
    imlInterviewLines,
    crowdLines,
  };
}

/** Generates a brand-new opinion/commentary line so the broadcast NEVER repeats the same script! */
export function generateExtraBroadcastCommentary(streetName: string, victimName: string, victimCount = 1): string {
  return pickFresh(() => {
    const mode = Math.random();
    if (mode < 0.45) {
      return pick(ANCHOR_RAW_OPINIONS, 'anc_op_extra');
    }
    if (mode < 0.75) {
      return pick([
        `Moradores da ${streetName} que preferiram não mostrar o rosto disseram à produção que ouviram os disparos e se esconderam debaixo da cama.`,
        `A movimentação de curiosos continua grande atrás da fita amarela enquanto a equipe policial tenta preservar cada detalhe da cena.`,
        `Nossa redação entrou em contato com o Hospital Municipal e com a 14ª Delegacia de Polícia Civil cobrando atualização oficial sobre o caso.`,
        victimCount >= 2
          ? `O clima é de pânico total após ${victimCount} mortes seguidas na mesma região. Vários comércios fecharam as portas mais cedo.`
          : `O caso envolvendo ${victimName} já está repercutindo nas redes sociais de todo o bairro com pedidos de justiça e mais ronda.`,
        `Eu vou repetir porque não dá pra calar: é revoltante ver gente de bem presa dentro de casa enquanto vagabundo armada manda na esquina!`,
      ], 'anc_ctx_extra');
    }
    return pick(ANCHOR_SIGN_OFFS, 'anc_so_extra');
  });
}

/**
 * Produces a complete, grounded historical context line differentiating confirmed facts
 * from unknowns, directly matching the real City History memory (never invented!).
 */
export function generateHistoricalContextLine(
  stats: StreetCrimeStats,
  victimCount: number,
  witnessed: boolean
): string {
  return pickFresh(() => {
    const unknownClause = witnessed
      ? 'A identidade civil do autor ainda não foi confirmada pelas autoridades.'
      : 'Até o momento, não há identificação confirmada do suspeito.';

    if (victimCount >= 2 || stats.totalVictims >= 2) {
      return pick([
        `Uma ocorrência extremamente grave mobilizou as equipes policiais na ${stats.streetName}. Mais de uma vítima foi registrada no mesmo endereço, e a investigação segue em andamento. ${unknownClause}`,
        `O balanço atualizado confirma ${Math.max(victimCount, stats.totalVictims)} vítima(s) ligada(s) à ${stats.streetName}. A Delegacia de Homicídios mantém o inquérito aberto. ${unknownClause}`,
        `A situação na ${stats.streetName} é crítica: múltiplas vítimas foram contabilizadas no mesmo setor, com perícia e equipes de apoio em atuação. ${unknownClause}`,
      ], 'hist_multi');
    }

    if (stats.previousDayCases >= 1 && stats.totalCases >= 2) {
      return pick([
        `Este já é o ${stats.totalCases}º caso registrado nos últimos dias na ${stats.streetName}. A sequência de ocorrências preocupa os moradores e aumenta a pressão sobre as autoridades. ${unknownClause}`,
        `Segundo o histórico recente, a ${stats.streetName} volta a registrar violência pela ${stats.totalCases}ª vez em dias consecutivos. O inquérito segue sob responsabilidade policial. ${unknownClause}`,
        `A recorrência na ${stats.streetName} chama atenção: já são ${stats.totalCases} ocorrências documentadas nesta região. ${unknownClause}`,
      ], 'hist_repeat_day');
    }

    if (stats.distinctStreetsInCity >= 2 && stats.cityTotalCases >= 2) {
      return pick([
        `A cidade registra novos episódios de violência em ${stats.distinctStreetsInCity} bairros diferentes, somando ${stats.cityTotalCases} ocorrências no histórico. As autoridades investigam os casos e procuram identificar os responsáveis.`,
        `Com registros em ${stats.distinctStreetsInCity} regiões distintas e ${stats.openInvestigations} inquérito(s) em aberto, a polícia reforça o monitoramento urbano. ${unknownClause}`,
      ], 'hist_city_wave');
    }

    return pick([
      `Até o encerramento deste boletim, o local confirmado é a ${stats.streetName}. A motivação ainda é desconhecida e ${unknownClause.toLowerCase()}`,
      `Os fatos confirmados apontam ocorrência registrada na ${stats.streetName}. Seguimos acompanhando o andamento oficial junto à delegacia e aos órgãos de saúde. ${unknownClause}`,
    ], 'hist_single');
  });
}

export function generatePhaseReporterLines(
  phase:
    | 'ambulance_arriving'
    | 'ambulance_treating'
    | 'ambulance_transporting'
    | 'pronounced_dead'
    | 'finished_off'
    | 'iml_arriving'
    | 'iml_bagging'
    | 'iml_leaving'
    | 'cleanup_arriving'
    | 'cleanup_washing'
    | 'scene_clearing',
  streetName: string,
  victimName: string,
  victimCount = 1,
  victimIsPolice = false
): string[] {
  if (victimIsPolice) {
    switch (phase) {
      case 'ambulance_arriving':
        return [
          pickFresh(
            () =>
              `Atenção ao vivo na ${streetName}: o SAMU 192 chega às pressas enquanto policiais do 7º BPM se aproximam para prestar apoio e homenagem ao colega fardado ${victimName}.`
          ),
        ];
      case 'ambulance_treating':
        return [
          pickFresh(
            () =>
              `Esforço total dos socorristas na ${streetName} para salvar a vida do policial militar ${victimName}. Colegas de farda formam cordão de isolamento e acompanham emocionados.`
          ),
        ];
      case 'ambulance_transporting':
        return [
          pickFresh(
            () =>
              `O policial militar ${victimName} é levado às pressas ao Hospital Municipal sob escolta da própria corporação. Torcemos pela recuperação do servidor.`
          ),
        ];
      case 'pronounced_dead':
        return [
          pickFresh(
            () =>
              `Momento de profundo luto na ${streetName}: a equipe do SAMU confirma oficialmente a morte do policial militar ${victimName}. Colegas de batalhão iniciam as honras fúnebres.`
          ),
          pickFresh(
            () =>
              `Uma guarda de honra fardada do 7º BPM se aproxima em silêncio para prestar continência, depositar uma coroa de flores e acender velas em memória do militar.`
          ),
        ];
      case 'finished_off':
        return [
          pickFresh(
            () =>
              `ATENTADO COVARDE! O policial militar ${victimName}, já ferido no chão, foi executado com novos disparos na ${streetName}. A corporação inteira decreta luto oficial e mobiliza todas as equipes.`
          ),
          pickFresh(
            () =>
              `Tristeza e revolta: colegas fardados prestam continência e homenagem ao militar caído em serviço enquanto a Polícia Civil caça o autor do crime.`
          ),
        ];
      case 'iml_arriving':
        return [
          pickFresh(
            () =>
              `Sob silêncio absoluto na ${streetName}, a viatura do IML chega escoltada pela Polícia Militar. Dois policiais da guarda de honra prestam continência ao lado da coroa de flores, velas e da bandeira a meio-mastro.`
          ),
        ];
      case 'iml_bagging':
        return [
          pickFresh(
            () =>
              `Cena emocionante: a guarda de honra do 7º BPM mantém continência firme enquanto o corpo do policial ${victimName} é conduzido com todo respeito até a maca do IML.`
          ),
        ];
      case 'iml_leaving':
        return [
          pickFresh(
            () =>
              `As sirenes tocam em respeito: o cortejo do IML deixa a ${streetName} com o adeus emocionado da tropa e da família. As homenagens com flores e velas permanecem no local.`
          ),
        ];
      case 'cleanup_arriving':
        return [
          pickFresh(
            () =>
              `Após a saída do cortejo fúnebre, a equipe de limpeza urbana chega à ${streetName} para higienizar a via preservando o memorial com coroa de flores e velas do policial ${victimName}.`
          ),
        ];
      case 'cleanup_washing':
        return [
          pickFresh(
            () =>
              `Enquanto a pista é lavada com cuidado, os policiais da guarda de honra permanecem em continência ao lado da bandeira a meio-mastro na ${streetName}.`
          ),
        ];
      case 'scene_clearing':
        return [
          pickFresh(
            () =>
              `Cerimônia de homenagem encerrada na ${streetName}. A guarda de honra baixa a continência, a família deixa o local acompanhada pelo comando e as equipes liberam a via. Descanse em paz, guerreiro.`
          ),
        ];
    }
  }

  switch (phase) {
    case 'ambulance_arriving':
      return [
        pickFresh(
          () =>
            `Atenção ao vivo na ${streetName}: ouvimos a sirene! A ambulância do SAMU 192 está chegando neste instante com os cones e maca para atender ${
              victimCount >= 2 ? `as ${victimCount} vítimas` : victimName
            }.`
        ),
        pickFresh(() => pick(ANCHOR_RAW_OPINIONS, 'anc_op')),
      ];
    case 'ambulance_treating':
      return [
        pickFresh(
          () =>
            `Socorristas descem com a maleta médica e a maca com rodinhas e iniciam os primeiros socorros em ${victimName} no meio do asfalto.`
        ),
        pickFresh(
          () =>
            `A tensão é enorme aqui na ${streetName}. Familiares e moradores acompanham cada segundo atrás da fita amarela.`
        ),
      ];
    case 'ambulance_transporting':
      return [
        pickFresh(
          () =>
            `Correria contra o tempo! ${victimName} foi colocado com vida na maca e segue às pressas na ambulância rumo ao Hospital Municipal.`
        ),
        pickFresh(() => pick(ANCHOR_RAW_OPINIONS, 'anc_op')),
      ];
    case 'pronounced_dead':
      return [
        pickFresh(
          () =>
            `Notícia devastadora aqui na ${streetName}: a equipe do SAMU acabou de constatar o óbito ${
              victimCount >= 2 ? `das vítimas` : `de ${victimName}`
            } ainda no local.`
        ),
        pickFresh(
          () =>
            `Infelizmente não houve tempo para levar ao Hospital Municipal. O IML foi acionado e deve chegar com a perícia para recolher os vestígios e o corpo.`
        ),
      ];
    case 'finished_off':
      return [
        pickFresh(
          () =>
            `QUE BARBARIDADE! Novos disparos foram efetuados contra ${victimName}, que ainda estava respirando no chão! A vítima não resistiu e morreu na hora.`
        ),
        pickFresh(
          () =>
            `Cena chocante de execução fria na ${streetName}! Espero que a polícia prenda esse vagabundo logo — o SAMU agora apenas constata o óbito e chama o IML.`
        ),
      ];
    case 'iml_arriving':
      return [
        pickFresh(
          () =>
            `A viatura branca do IML e da Polícia Científica acaba de entrar na ${streetName} com o giroflex azul ligado para dar início à perícia e remoção.`
        ),
        pickFresh(
          () =>
            `Peritos posicionam cones numerados ao lado dos vestígios antes de colocar o corpo na bolsa preta e na maca do rabecão.`
        ),
      ];
    case 'iml_bagging':
      return [
        pickFresh(
          () =>
            `Momento muito forte para a família: os peritos do IML fecham a bolsa preta com zíper e transferem o corpo para a maca com rodinhas na ${streetName}.`
        ),
        pickFresh(() => pick(ANCHOR_RAW_OPINIONS, 'anc_op')),
      ];
    case 'iml_leaving':
      return [
        pickFresh(
          () =>
            `A viatura do IML deixa a ${streetName} rumo ao instituto médico legal. As marcas na pista aguardam a equipe de limpeza urbana.`
        ),
      ];
    case 'cleanup_arriving':
      return [
        pickFresh(
          () =>
            `Após a remoção realizada pelo IML, a equipe de limpeza urbana chega à ${streetName} com equipamentos de higienização para lavar a via.`
        ),
      ];
    case 'cleanup_washing':
      return [
        pickFresh(
          () =>
            `Trabalhadores fazem a lavagem completa do asfalto na ${streetName}. Assim que a pista for liberada, todas as equipes deixam o local.`
        ),
      ];
    case 'scene_clearing':
      return [
        pickFresh(
          () =>
            `A higienização na ${streetName} foi concluída. As equipes de limpeza, polícia e familiares deixam o local neste momento e a via é liberada ao trânsito. Encerramos nossa cobertura por aqui.`
        ),
      ];
  }
}
