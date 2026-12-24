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
  familyRoleLabel: FamilyRelationLabel;
  familyName: string;
  familyGender: 'm' | 'f';
  familyInterviewLines: string[];
  victimBackground: 'trabalhador' | 'envolvido' | 'ambiguo';
  victimInterviewLines?: string[];
  crowdLines: string[];
}

// Rolling anti-repetition buffer so players virtually never see the same sentence twice
const recentLines: string[] = [];
const RECENT_MAX = 140;

function remember(text: string): string {
  recentLines.push(text);
  if (recentLines.length > RECENT_MAX) recentLines.shift();
  return text;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickFresh(build: () => string, tries = 7): string {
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
  'Passando uma viatura agora pouco e',
  'Olha a hora que já é e',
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
];

const STREET_ELDER_OPENERS = [
  'Meu filho,',
  'Antigamente isso aqui era tudo diferente,',
  'Já tenho idade demais pra me enganar:',
  'No meu tempo de moço,',
  'Vou te dar um conselho de quem já viu muita coisa:',
  'A gente dormia de janela aberta aqui,',
  'Eu vi esse bairro nascer, e te digo:',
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
];

const STREET_ELDER_ENDINGS = [
  'pense bem antes de dar ouvido a conversa torta.',
  'valorize sua mãe e seu trabalho enquanto há tempo.',
  'que Deus proteja cada pessoa de bem que passa por aqui.',
  'quem planta confusão uma hora colhe o dobro.',
  'cuide da sua vida com cabeça fria, tá bom?',
  'a paz dentro de casa vale mais que qualquer dinheiro.',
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
];

const STREET_POLICE_TOPICS = [
  'estamos reforçando o patrulhamento após denúncias de disparos na região',
  'quem tiver informação anônima pode ligar 190, não precisa se identificar',
  'as viaturas estão circulando entre a delegacia, o hospital e a avenida principal',
  'a orientação é evitar aglomeração em ruas escuras durante a madrugada',
  'equipes do SAMU e da perícia costumam trabalhar integradas com a nossa guarnição',
  'qualquer movimentação suspeita em frente a residências deve ser informada imediatamente',
  'nosso efetivo tá em alerta hoje, mas seguimos garantindo o fluxo do bairro',
  'se ouvir tiros, não vá pra janela filmar — procure abrigo imediatamente',
];

const CRIME_REACTION_SNIPPETS = [
  'Tu soube do que rolou agora pouco? Todo mundo em choque na rua!',
  'Ainda tá ecoando aquele tiro na minha cabeça, não consigo acreditar...',
  'Dizem que o cara ainda tava respirando quando caiu no asfalto...',
  'Coitada da família dele, imagina receber uma notícia dessa pelo celular.',
  'Falaram que tinha ligação com facção, mas eu não quero nem botar minha mão no fogo.',
  'Eu conhecia ele de vista, sempre cumprimentava quando ia pro serviço.',
  'O repórter do Canal 14 já tá perguntando pra todo mundo o que aconteceu.',
  'Ninguém fala nada perto da polícia por medo de sobrar pra quem mora aqui.',
  'Tomara que a ambulância chegue logo antes que seja tarde demais.',
  'E o pior: tem gente dizendo que o atirador fugiu a pé pelas travessas.',
];

const SHORT_BUBBLE_REACTIONS = [
  'Eita, tá feio aqui...',
  'Que tristeza, viu...',
  'Cadê o SAMU?',
  'Cuidado nessa rua!',
  'Vi no Canal 14!',
  'Revolta demais...',
  'A família tá mal...',
  'Ninguém merece isso.',
  'Ouviu o tiro?',
  'Deus me livre!',
  'Tô indo pra casa.',
  'Passou a ambulância!',
  'Hospital fica ali!',
  'Tão investigando...',
  'Tudo tão caro hoje.',
  'Bairro mudou demais.',
];

export type NpcDialogueAge = 'adult' | 'elder' | 'child' | 'police';

export function generateStreetChatter(
  ageGroup: NpcDialogueAge,
  isNight: boolean,
  hasRecentCrime = false
): string {
  return pickFresh(() => {
    if (hasRecentCrime && Math.random() < 0.55) {
      const lead = pick([
        'Rapaz, ',
        'Tu viu? ',
        'Gente, ',
        'Sério, ',
        'Nossa, ',
        'Ai meu Deus, ',
        '',
      ]);
      const base = pick(CRIME_REACTION_SNIPPETS);
      const tail = pick([
        ' A cidade não era assim não.',
        ' Tô com o coração na mão.',
        ' Vai dar o que falar no jornal.',
        ' Ninguém tem coragem de testemunhar.',
        ' Que Deus conforte a mãe.',
        '',
      ]);
      return `${lead}${base}${tail}`.trim();
    }
    if (ageGroup === 'police') {
      const lead = pick(['Atenção, cidadão: ', 'Pois é, ', 'Olha, ', 'Em ronda aqui: ', '']);
      const tail = pick([
        ' Mantenha cuidado.',
        ' Qualquer coisa acione o 190.',
        ' Estamos de olho na região.',
        ' Siga com segurança.',
      ]);
      return `${lead}${pick(STREET_POLICE_TOPICS)}.${tail}`.trim();
    }
    if (ageGroup === 'child') {
      const lead = pick(['Sabia que ', 'Ei! ', 'Olha só: ', 'Hoje ', 'Nossa, ']);
      const tail = pick([
        ' Bem doido, né?',
        ' Eu achei muito louco!',
        ' Vou contar pro meu amigo!',
        ' Haha, sério mesmo!',
        ' Fiquei até com medo!',
      ]);
      return `${lead}${pick(STREET_CHILD_TOPICS)}!${tail}`.trim();
    }
    if (ageGroup === 'elder') {
      return `${pick(STREET_ELDER_OPENERS)} ${pick(STREET_ELDER_TOPICS)}, ${pick(STREET_ELDER_ENDINGS)}`;
    }
    const opener = pick(isNight ? STREET_OPENERS_NIGHT : STREET_OPENERS_DAY);
    return `${opener} ${pick(STREET_TOPICS_ADULT)}, ${pick(STREET_ENDINGS_ADULT)}`;
  });
}

export function generateAmbientBubble(hasRecentCrime = false, ageGroup: NpcDialogueAge = 'adult'): string {
  if (hasRecentCrime) {
    return pickFresh(() =>
      pick([
        ...SHORT_BUBBLE_REACTIONS,
        'Era conhecido aqui!',
        'Tava com facção?',
        'Trabalhador demais...',
        'Pobre da mãe dele...',
        'SAMU tá chegando!',
        'Polícia demorou!',
        'Vi tudo da janela!',
      ])
    );
  }
  if (ageGroup === 'police') {
    return pick(['Ronda 190 ativa', 'Tudo sob controle?', 'Olho vivo na rua', 'Qualquer coisa, 190']);
  }
  if (ageGroup === 'child') {
    return pick(['Bora brincar!', 'Quero sorvete!', 'Tô saindo da aula', 'Olha a ambulância!']);
  }
  return pickFresh(() =>
    pick([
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
    ])
  );
}

// ---------------------------------------------------------------------------
// REALISTIC MNC NOTÍCIAS REPORTER + FAMILY INTERVIEW + OPINION GENERATOR
// ---------------------------------------------------------------------------

const FAMILY_ROLES: Array<{ label: FamilyRelationLabel; names: string[]; gender: 'm' | 'f' }> = [
  { label: 'Mãe da vítima', names: ['Dona Maria', 'Dona Francisca', 'Dona Socorro', 'Dona Conceição', 'Dona Lúcia', 'Dona Rosângela'], gender: 'f' },
  { label: 'Pai da vítima', names: ['Seu José', 'Seu Antônio', 'Seu Raimundo', 'Seu Geraldo', 'Seu Manoel', 'Seu Valdir'], gender: 'm' },
  { label: 'Irmão da vítima', names: ['Douglas', 'Everton', 'Welington', 'Júnior', 'Henrique', 'Danilo'], gender: 'm' },
  { label: 'Irmã da vítima', names: ['Camila', 'Vanessa', 'Patrícia', 'Aline', 'Priscila', 'Tatiane'], gender: 'f' },
  { label: 'Esposa da vítima', names: ['Jéssica', 'Amanda', 'Bruna', 'Karine', 'Débora', 'Sabrina'], gender: 'f' },
  { label: 'Tio da vítima', names: ['Seu Cláudio', 'Seu Roberto', 'Tio Edson', 'Tio Marcelo'], gender: 'm' },
  { label: 'Avó da vítima', names: ['Dona Tereza', 'Dona Helena', 'Dona Nair', 'Dona Benedita'], gender: 'f' },
  { label: 'Amigo de infância', names: ['Wesley', 'Fabiano', 'Maicon', 'Renan', 'Caio'], gender: 'm' },
  { label: 'Vizinho de anos', names: ['Seu Sérgio', 'Dona Cleide', 'Dona Regina', 'Seu Moacir'], gender: 'm' },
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
];

const WORKER_OPENERS = [
  'Eu tô sem chão até agora,',
  'Pelo amor de Deus, olha o que fizeram com ele,',
  'Eu não consigo nem respirar direito falando isso,',
  'Cheguei correndo quando me ligaram dizendo que tava caído aqui,',
  'É uma dor que não dá pra explicar,',
  'Meu coração tá em pedaços,',
  'A gente nunca imagina passar por isso na própria rua,',
  'Tava esperando ele chegar pra jantar agora pouco,',
];

const WORKER_FACTS = (name: string, job: string) => [
  `${name} era trabalhador, ralava de ${job} todo dia de manhã até a noite e nunca mexeu com nada de errado`,
  `${name} era o pilar da nossa casa, sempre pagando conta honestamente como ${job} e ajudando todo mundo aqui`,
  `quem conhece sabe que ${name} não tinha briga com ninguém, vivia só do trabalho como ${job} e da família`,
  `nunca teve envolvimento com facção nenhuma! Ele era apenas um ${job} pai de família que tava passando pela rua na hora errada`,
  `não deixa ninguém falar que ele era bandido não! ${name} suava a camisa como ${job}, todo mundo do bairro respeitava`,
];

const WORKER_ENDINGS = [
  'Eu só quero justiça e que a polícia ache quem fez essa covardia.',
  'A polícia demora pra aparecer e quem paga é o povo inocente que trabalha.',
  'Não dá mais pra viver nessa cidade com tanto tiro e tanta impunidade.',
  'Peço pelo amor de Deus que quem viu alguma coisa denuncie no 190.',
  'Só Deus pra dar força pra nossa família atravessar essa madrugada.',
  'Espero que não vire só mais um número esquecido nessa delegacia.',
];

const INVOLVED_OPENERS = [
  'Vou ser sincero com vocês do jornal, não vou mentir:',
  'A gente sofre do mesmo jeito, mesmo sabendo dos erros dele:',
  'Eu já chorava antes mesmo disso acontecer porque eu sabia:',
  'Não vou passar pano porque a família avisou demais:',
  'É doloroso admitir na frente das câmeras, mas a verdade é essa:',
  'Quantas vezes eu ajoelhei no chão pedindo pra ele largar aquilo...',
];

const INVOLVED_ENDINGS = [
  'Mesmo errado, era meu sangue e ninguém merece morrer estendido no asfalto desse jeito.',
  'Ele tinha coração bom com a gente em casa, só escolheu a companhia errada lá fora.',
  'Eu espero que os jovens que tão assistindo agora abram o olho antes que seja a mãe deles chorando aqui.',
  'Não desejo essa cena pra família de ninguém, nem pra quem fez isso.',
  'A gente só queria que o SAMU tivesse chegado a tempo de dar uma segunda chance pra ele.',
  'Quem entra nessa vida de facção acha que tem poder, mas no fim sobra só a dor pra família.',
];

const AMBIGUOUS_LINES = (name: string) => [
  `Olha, eu ouvia fofoca na rua dizendo que ${name} tinha umas amizades meio estranhas, mas dentro de casa ele sempre foi calmo e carinhoso.`,
  `Ninguém sabe ao certo o que motivou isso. Falavam em acerto de contas, falavam em assalto... a gente só quer que investiguem direito.`,
  `Ele sumia uns dias sem dar notícia e voltava calado. A gente perguntava, ele desconversava... agora aconteceu essa tragédia.`,
  `Era um menino querido aqui na rua, mas tava andando diferente nos últimos meses. Não posso acusar ninguém sem prova.`,
];

const ANCHOR_INTROS = (street: string, crimeLabel: string) => [
  `Atenção, interrompemos a programação para um plantão direto da ${street}: ${crimeLabel}.`,
  `Situação grave neste momento na ${street}! Nossa equipe chegou há pouco ao local de ${crimeLabel}.`,
  `Mais um episódio de violência sacode os moradores de Nova Serra! Direto da ${street}, registro de ${crimeLabel}.`,
  `Voltamos ao vivo com imagens exclusivas da ${street}, onde moradores ainda tentam entender ${crimeLabel}.`,
  `Infelizmente não trazemos boas notícias nesta edição: agora pouco na ${street}, caso de ${crimeLabel}.`,
];

const ANCHOR_OPINIONS = [
  'É preciso cobrar respostas: até quando famílias vão precisar chorar no meio da rua por causa da falta de segurança?',
  'Moradores que conversaram com a nossa produção fora do ar relataram medo de sair de casa depois do anoitecer.',
  'A demora na chegada do socorro e das viaturas voltou a gerar indignação entre quem acompanhou tudo da calçada.',
  'Enquanto isso, a população segue refém da insegurança e pede mais iluminação, ronda constante e investigação real.',
  'Um caso como esse mostra como a disputa entre grupos criminosos e a falta de oportunidade acabam atingindo o bairro inteiro.',
  'O clima é de apreensão na vizinhança, muitos comércios fecharam as portas mais cedo temendo novos disparos.',
  'A gente acompanha de perto o trabalho do SAMU, da Polícia Militar e do IML sem cortar nenhum detalhe.',
];

const ANCHOR_SIGN_OFFS = [
  'Se você tiver qualquer pista anônima sobre o autor, ligue 190. O sigilo é absoluto.',
  'Seguimos ao vivo da ocorrência trazendo atualizações assim que o quadro evoluir.',
  'Nossos sentimentos à família. A reportagem completa você acompanha aqui no MNC Notícias.',
  'Qualquer novidade do Hospital Municipal ou da Delegacia do 7º BPM a gente entra no ar na hora.',
];

export function generateNewsScript(opts: {
  type: DialogueCrimeKind;
  streetName: string;
  victimName: string;
  victimWounded?: boolean;
  witnessed?: boolean;
  wantedClothes?: string;
  suspectDesc?: string;
}): GeneratedNewsDialogue {
  const { type, streetName, victimName, victimWounded, witnessed, wantedClothes, suspectDesc } = opts;

  const fam = pick(FAMILY_ROLES);
  const famName = pick(fam.names);
  const job = pick(VICTIM_JOBS);
  const r = Math.random();
  const victimBackground: 'trabalhador' | 'envolvido' | 'ambiguo' =
    type === 'trafico' || type === 'armas'
      ? 'envolvido'
      : r < 0.44
        ? 'trabalhador'
        : r < 0.78
          ? 'envolvido'
          : 'ambiguo';

  // Family interview lines (for deaths, shootouts, wounded victims)
  let familyInterviewLines: string[] = [];
  if (victimBackground === 'trabalhador') {
    familyInterviewLines = [
      pickFresh(() => `${pick(WORKER_OPENERS)} ${pick(WORKER_FACTS(victimName, job))}.`),
      pickFresh(() => pick(WORKER_ENDINGS)),
    ];
  } else if (victimBackground === 'envolvido') {
    familyInterviewLines = [
      pickFresh(() => `${pick(INVOLVED_OPENERS)} ${victimName} ${pick(FACTION_CONTEXTS)}.`),
      pickFresh(() => pick(INVOLVED_ENDINGS)),
    ];
  } else {
    familyInterviewLines = [
      pickFresh(() => pick(AMBIGUOUS_LINES(victimName))),
      pickFresh(() =>
        pick([
          'A polícia tem que investigar fundo e não deixar esse crime ficar impune.',
          'É uma dor que ninguém imagina até acontecer dentro da própria casa.',
          'Agora é esperar notícia do hospital e rezar pelo melhor.',
        ])
      ),
    ];
  }

  let reporterLines: string[] = [];
  let victimInterviewLines: string[] | undefined;

  if (type === 'procurado') {
    reporterLines = [
      pickFresh(
        () =>
          `Plantão urgente! A Polícia Militar procura um suspeito visto por último nas redondezas da ${streetName}. ${
            wantedClothes ? `Testemunhas informaram que ele veste ${wantedClothes}.` : 'A identidade ainda não foi confirmada.'
          }`
      ),
      pickFresh(
        () =>
          `As equipes realizaram buscas em ruas e imóveis próximos, mas o indivíduo conseguiu despistar o cerco. ${pick(
            ANCHOR_OPINIONS
          )}`
      ),
      pickFresh(() => pick(ANCHOR_SIGN_OFFS)),
    ];
  } else if (type === 'assalto') {
    reporterLines = [
      pickFresh(() => pick(ANCHOR_INTROS(streetName, 'um assalto à mão armada'))),
      pickFresh(
        () =>
          witnessed && wantedClothes
            ? `Segundo relatos colhidos no local, o autor fugiu usando ${wantedClothes}. A PM analisa informações dos moradores.`
            : `Ninguém conseguiu identificar o autor no meio da correria. A vítima sobreviveu e conversou ao vivo com a nossa reportagem.`
      ),
      pickFresh(() => pick(ANCHOR_OPINIONS)),
    ];
    victimInterviewLines = [
      pickFresh(
        () =>
          `Olha, eu tava andando de boa na ${streetName} quando ele puxou a arma. Eu achei que ia morrer ali mesmo, minhas pernas tremem até agora.`
      ),
      pickFresh(
        () =>
          witnessed
            ? `Consegui reparar bem na roupa dele na hora que saiu correndo e já passei tudo pros policiais. Espero que peguem!`
            : `Aconteceu rápido demais, só baixei a cabeça com medo de levar um tiro. A gente sai pra trabalhar e não tem mais paz.`
      ),
    ];
  } else if (type === 'trafico') {
    reporterLines = [
      pickFresh(() => pick(ANCHOR_INTROS(streetName, 'uma grande operação contra o tráfico de drogas'))),
      pickFresh(
        () =>
          `Na mesa de provas estão tijolos de entorpecentes, balança e dinheiro recolhidos pela PM. ${
            suspectDesc ? `${suspectDesc} foi detido em flagrante.` : 'Um suspeito foi conduzido à delegacia.'
          }`
      ),
      pickFresh(
        () =>
          `Vizinhos dizem que a movimentação já incomodava há semanas. ${pick(ANCHOR_OPINIONS)}`
      ),
    ];
  } else if (type === 'armas') {
    reporterLines = [
      pickFresh(() => pick(ANCHOR_INTROS(streetName, 'a apreensão de armamento ilegal pesado'))),
      pickFresh(
        () =>
          `Fuzis, pistolas e munição foram retirados de circulação na ${streetName}. Segundo a investigação, o material pode ter relação com disputas de facção.`
      ),
      pickFresh(() => pick(ANCHOR_OPINIONS)),
    ];
  } else {
    // homicidio or tiroteio
    const crimeLabel = victimWounded
      ? `uma tentativa de homicídio — a vítima ainda respira e aguarda socorro do SAMU`
      : type === 'tiroteio'
        ? `uma intensa troca de tiros que terminou em morte`
        : `um homicídio a tiros no meio da via`;

    reporterLines = [
      pickFresh(() => pick(ANCHOR_INTROS(streetName, crimeLabel))),
      pickFresh(() =>
        victimWounded
          ? `A ambulância do SAMU já foi acionada para tentar estabilizar ${victimName} e levar às pressas ao Hospital Municipal. ${
              witnessed && wantedClothes
                ? `Testemunhas viram um suspeito com ${wantedClothes}.`
                : 'Até agora ninguém identificou o autor dos disparos.'
            }`
          : `Testemunhas estão muito abaladas atrás da fita amarela. ${
              witnessed && wantedClothes
                ? `A polícia recebeu a descrição de um suspeito vestindo ${wantedClothes}.`
                : 'Por medo ou falta de visibilidade, ninguém confirmou quem atirou.'
            } ${pick(ANCHOR_OPINIONS)}`
      ),
      pickFresh(() =>
        victimBackground === 'envolvido'
          ? `Conversamos agora com ${fam.label.toLowerCase()}, que não escondeu a preocupação com antigas ligações da vítima com grupos criminosos.`
          : victimBackground === 'trabalhador'
            ? `Familiares estão revoltados e garantem que ${victimName} era trabalhador honesto, sem qualquer ligação com o crime.`
            : `Nossa reportagem ouviu ${fam.label.toLowerCase()}, que pede investigação completa para esclarecer o que realmente aconteceu.`
      ),
    ];
  }

  const crowdLines = [
    ...Array.from({ length: 4 }, () => generateAmbientBubble(true, 'adult')),
  ];

  return {
    reporterLines,
    familyRoleLabel: fam.label,
    familyName: famName,
    familyGender: fam.gender,
    familyInterviewLines,
    victimBackground,
    victimInterviewLines,
    crowdLines,
  };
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
    | 'iml_leaving',
  streetName: string,
  victimName: string
): string[] {
  switch (phase) {
    case 'ambulance_arriving':
      return [
        pickFresh(
          () =>
            `Atenção ao vivo na ${streetName}: ouvimos a sirene! A ambulância do SAMU 192 está chegando neste instante para avaliar ${victimName}.`
        ),
        pickFresh(
          () =>
            `Moradores abrem espaço para a viatura de resgate estacionar. Cada segundo conta agora para salvar uma vida.`
        ),
      ];
    case 'ambulance_treating':
      return [
        pickFresh(
          () =>
            `Socorristas descem com a maleta médica e começam os primeiros socorros em ${victimName}, que ainda apresentava sinais vitais no asfalto.`
        ),
        pickFresh(
          () =>
            `A tensão é enorme aqui na ${streetName}. Familiares choram pedindo que a equipe consiga estabilizar a vítima.`
        ),
      ];
    case 'ambulance_transporting':
      return [
        pickFresh(
          () =>
            `Correria contra o tempo! ${victimName} foi colocado com vida na maca e segue às pressas na ambulância rumo ao Hospital Municipal.`
        ),
        pickFresh(
          () =>
            `O quadro inspira cuidados. Vamos acompanhar a evolução direto da porta do Pronto-Socorro aqui no MNC Notícias.`
        ),
      ];
    case 'pronounced_dead':
      return [
        pickFresh(
          () =>
            `Notícia triste aqui na ${streetName}: os socorristas do SAMU acabaram de constatar o óbito de ${victimName} ainda no local.`
        ),
        pickFresh(
          () =>
            `Infelizmente não houve tempo para levar ao Hospital Municipal. O IML foi acionado e deve chegar para recolher o corpo.`
        ),
      ];
    case 'finished_off':
      return [
        pickFresh(
          () =>
            `URGENTE! Novos disparos foram efetuados contra ${victimName}, que ainda estava respirando no chão! A vítima não resistiu e morreu na hora.`
        ),
        pickFresh(
          () =>
            `Cena chocante de execução fria na ${streetName}! O SAMU agora apenas constata o óbito e chama o IML.`
        ),
      ];
    case 'iml_arriving':
      return [
        pickFresh(
          () =>
            `A van branca do IML acaba de entrar na ${streetName} com o giroflex azul ligado para dar início à remoção.`
        ),
        pickFresh(
          () =>
            `Peritos se preparam para isolar completamente os vestígios e colocar o corpo na bolsa preta.`
        ),
      ];
    case 'iml_bagging':
      return [
        pickFresh(
          () =>
            `Momento de muita dor para a família: os técnicos do IML colocam o corpo na bolsa preta com zíper na ${streetName}.`
        ),
        pickFresh(
          () =>
            `A população acompanha em silêncio atrás da fita amarela enquanto a equipe carrega a vítima até o rabecão.`
        ),
      ];
    case 'iml_leaving':
      return [
        pickFresh(
          () =>
            `A viatura do IML deixa a ${streetName} rumo ao instituto médico legal. A rua volta lentamente à rotina, mas a dor permanece.`
        ),
        pickFresh(() => pick(ANCHOR_SIGN_OFFS)),
      ];
  }
}
