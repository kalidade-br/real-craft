export type BankId = 'nubank' | 'itau' | 'bb' | 'inter' | 'caixa';

export interface BankMeta {
  id: BankId;
  name: string;
  shortName: string;
  primary: string;
  secondary: string;
  textOnPrimary: string;
  ispb: string;
  code: string;
  tagline: string;
}

export const BRAZILIAN_BANKS: BankMeta[] = [
  {
    id: 'nubank',
    name: 'Nubank',
    shortName: 'Nu',
    primary: '#820AD1',
    secondary: '#4B0082',
    textOnPrimary: '#FFFFFF',
    ispb: '18236120',
    code: '260',
    tagline: 'Conta digital sem taxas',
  },
  {
    id: 'itau',
    name: 'Itaú Unibanco',
    shortName: 'Itaú',
    primary: '#EC7000',
    secondary: '#003087',
    textOnPrimary: '#FFFFFF',
    ispb: '60701190',
    code: '341',
    tagline: 'Feito de futuro',
  },
  {
    id: 'bb',
    name: 'Banco do Brasil',
    shortName: 'BB',
    primary: '#F9D600',
    secondary: '#0038A8',
    textOnPrimary: '#0038A8',
    ispb: '00000000',
    code: '001',
    tagline: 'Pra tudo que você imaginar',
  },
  {
    id: 'inter',
    name: 'Banco Inter',
    shortName: 'Inter',
    primary: '#FF7A00',
    secondary: '#1F2937',
    textOnPrimary: '#FFFFFF',
    ispb: '00416968',
    code: '077',
    tagline: 'Super App financeiro',
  },
  {
    id: 'caixa',
    name: 'Caixa Econômica',
    shortName: 'Caixa',
    primary: '#005CA9',
    secondary: '#F39200',
    textOnPrimary: '#FFFFFF',
    ispb: '00360305',
    code: '104',
    tagline: 'O banco de todos os brasileiros',
  },
];

export const BANK_BY_ID: Record<BankId, BankMeta> = Object.fromEntries(
  BRAZILIAN_BANKS.map((b) => [b.id, b])
) as Record<BankId, BankMeta>;

export interface BankAccountState {
  uid: string;
  nick: string;
  displayName: string;
  bankId: BankId;
  pixKey: string;
  bankBalance: number;
  cashBalance: number;
  source: 'firestore' | 'server' | 'local';
  updatedAt: string;
}

export interface PixDirectoryEntry {
  uid: string;
  nick: string;
  displayName: string;
  bankId: BankId;
  pixKey: string;
}

export interface PixTransactionRecord {
  id: string;
  fromUid: string;
  toUid: string;
  fromNick: string;
  toNick: string;
  fromBank: BankId | 'especie' | 'mercado' | 'prefeitura';
  toBank: BankId | 'especie' | 'mercado' | 'prefeitura';
  amount: number;
  kind: 'deposit' | 'withdraw' | 'pix' | 'market' | 'salary';
  description: string;
  createdAt: string;
}

export interface WhatsAppMsg {
  id: string;
  roomId: string; // 'global' or sorted 'uidA_uidB'
  senderUid: string;
  senderName: string;
  senderNick: string;
  text: string;
  msgType: 'text' | 'pix' | 'video' | 'call';
  metaLabel?: string;
  createdAt: string;
}

export interface MarketCartItem {
  productId: string;
  qty: number;
}

export interface MarketOrderReceipt {
  id: string;
  cashierName: string;
  paymentMethod: 'pix' | 'cash';
  bankId?: BankId;
  total: number;
  items: Array<{ productId: string; name: string; qty: number; unitPrice: number }>;
  createdAt: string;
  brCode?: string;
}

export interface PantryItem {
  productId: string;
  qty: number;
}

export interface PendingPixPayment {
  source: 'market' | 'p2p';
  merchantName: string;
  cashierName?: string;
  toNick: string;
  toBank: BankId;
  amount: number;
  description: string;
  brCode: string;
  createdAt: number;
}

export interface ShortVideoItem {
  id: string;
  source: 'shorts' | 'tiktok';
  title: string;
  author: string;
  views: string;
  duration: string;
  thumbnail: string;
  embedUrl: string;
  externalUrl: string;
}

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function normalizeNick(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_.-]/g, '')
    .slice(0, 24);
  return cleaned || 'jogador';
}

export function buildPixBrCode(opts: {
  merchantName: string;
  merchantCity?: string;
  pixKey: string;
  amount: number;
  txId?: string;
}): string {
  const field = (id: string, val: string) =>
    `${id}${String(val.length).padStart(2, '0')}${val}`;
  const cleanName = opts.merchantName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .trim()
    .slice(0, 25) || 'REALCRAFT PIX';
  const cleanCity = (opts.merchantCity || 'NOVA SERRA')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .slice(0, 15);
  const gui = field('00', 'br.gov.bcb.pix') + field('01', opts.pixKey.slice(0, 50));
  const payload =
    field('00', '01') +
    field('26', gui) +
    field('52', '0000') +
    field('53', '986') +
    (opts.amount > 0 ? field('54', opts.amount.toFixed(2)) : '') +
    field('58', 'BR') +
    field('59', cleanName) +
    field('60', cleanCity) +
    field('62', field('05', (opts.txId || 'REALCRAFT').replace(/[^A-Za-z0-9]/g, '').slice(0, 20) || '***')) +
    '6304';

  // Standard CRC16-CCITT (0xFFFF)
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      if ((crc & 0x8000) !== 0) crc = ((crc << 1) ^ 0x1021) & 0xffff;
      else crc = (crc << 1) & 0xffff;
    }
  }
  return payload + crc.toString(16).toUpperCase().padStart(4, '0');
}

export function sortDmRoomId(uidA: string, uidB: string): string {
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  const a = safe(uidA);
  const b = safe(uidB);
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}
