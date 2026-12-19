export type RokuPage =
  | 'home'
  | 'what_to_watch'
  | 'my_list'
  | 'search'
  | 'channels'
  | 'settings'
  | 'antenna'
  | 'console'
  | 'bluray'
  | 'app_feed'
  | 'youtube_app'
  | 'player';

export type RokuAppId =
  | 'antenna'
  | 'console'
  | 'bluray'
  | 'netflix'
  | 'disney'
  | 'star'
  | 'globoplay'
  | 'appletv'
  | 'prime'
  | 'youtube'
  | 'music'
  | 'news';

export type RokuCommand =
  | { type: 'power' }
  | { type: 'guide' }
  | { type: 'app'; appId: RokuAppId }
  | { type: 'back' }
  | { type: 'home' }
  | { type: 'up' }
  | { type: 'down' }
  | { type: 'left' }
  | { type: 'right' }
  | { type: 'ok' }
  | { type: 'vol'; delta: number }
  | { type: 'ch'; delta: 1 | -1 }
  | { type: 'replay' }
  | { type: 'mute' }
  | { type: 'options' }
  | { type: 'rewind' }
  | { type: 'playpause' }
  | { type: 'ffwd' }
  | { type: 'color'; color: 'red' | 'green' | 'yellow' | 'blue' }
  | { type: 'digit'; value: string }
  | { type: 'exit' }
  | { type: 'dot' };

export interface RokuVideoItem {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
}

export interface RokuAppTile {
  id: RokuAppId;
  label: string;
  searchQuery?: string;
  accent: string;
  kind: 'input' | 'streaming';
}

export const ROKU_SIDEBAR_ITEMS: { id: RokuPage; label: string }[] = [
  { id: 'home', label: 'Tela inicial' },
  { id: 'what_to_watch', label: 'O que assistir' },
  { id: 'my_list', label: 'Minha lista' },
  { id: 'search', label: 'Pesquisar' },
  { id: 'channels', label: 'Canais de streaming' },
  { id: 'settings', label: 'Configurações' },
];

export const ROKU_HOME_TILES: RokuAppTile[] = [
  { id: 'antenna', label: 'Antena de TV', accent: '#334155', kind: 'input' },
  { id: 'console', label: 'Console de jogos', accent: '#1e293b', kind: 'input' },
  { id: 'bluray', label: 'Blu-ray player', accent: '#1f2937', kind: 'input' },
  {
    id: 'netflix',
    label: 'NETFLIX',
    searchQuery: 'netflix trailer oficial dublado lancamentos',
    accent: '#ffffff',
    kind: 'streaming',
  },
  {
    id: 'disney',
    label: 'Disney+',
    searchQuery: 'disney plus trailer oficial dublado',
    accent: '#113ccf',
    kind: 'streaming',
  },
  {
    id: 'star',
    label: 'STAR+',
    searchQuery: 'star plus trailer filmes series dublado',
    accent: '#6b21a8',
    kind: 'streaming',
  },
  {
    id: 'globoplay',
    label: 'globo play',
    searchQuery: 'globoplay novela serie trailer oficial',
    accent: '#e14d2a',
    kind: 'streaming',
  },
  {
    id: 'appletv',
    label: 'tv+',
    searchQuery: 'apple tv plus trailer oficial legendado',
    accent: '#09090b',
    kind: 'streaming',
  },
  {
    id: 'prime',
    label: 'prime video',
    searchQuery: 'prime video trailer oficial dublado',
    accent: '#00a8e1',
    kind: 'streaming',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    searchQuery: 'em alta brasil hoje',
    accent: '#dc2626',
    kind: 'streaming',
  },
  {
    id: 'music',
    label: 'Música',
    searchQuery: 'musicas mais tocadas brasil clipe oficial',
    accent: '#7c3aed',
    kind: 'streaming',
  },
  {
    id: 'news',
    label: 'Notícias 24h',
    searchQuery: 'noticias brasil ao vivo hoje',
    accent: '#0369a1',
    kind: 'streaming',
  },
];

export const ROKU_KEYBOARD_ROWS: string[][] = [
  ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  ['h', 'i', 'j', 'k', 'l', 'm', 'n'],
  ['o', 'p', 'q', 'r', 's', 't', 'u'],
  ['v', 'w', 'x', 'y', 'z', 'ç', '-'],
  ['1', '2', '3', '4', '5', '6', '7'],
  ['8', '9', '0', 'ESPACO', 'APAGAR', 'LIMPAR', 'BUSCAR'],
];

export const ROKU_KEYBOARD_ACTIONS = ['ESPACO', 'APAGAR', 'LIMPAR', 'BUSCAR'] as const;

export const ROKU_LIVE_CHANNELS = [
  { num: 1, name: 'Multi · Home 4K', show: 'Guia & Destaques', color: '#5b21b6' },
  { num: 2, name: 'Globo HD', show: 'Jornal & Novelas', color: '#dc2626' },
  { num: 3, name: 'SBT HD', show: 'Desenhos & Variedades', color: '#2563eb' },
  { num: 4, name: 'Record HD', show: 'Notícias & Filmes', color: '#059669' },
  { num: 5, name: 'SportTV 4K', show: 'BRA 2 × 1 ARG Ao Vivo', color: '#16a34a' },
  { num: 6, name: 'CineMax 4K', show: 'Último Horizonte', color: '#ea580c' },
  { num: 7, name: 'Music TV', show: 'Noite Neon • Hits', color: '#9333ea' },
  { num: 8, name: 'Game Arena', show: 'Campeonato Corrida', color: '#0284c7' },
  { num: 9, name: 'News 24h', show: 'Previsão 26°C • Ao Vivo', color: '#1d4ed8' },
];
