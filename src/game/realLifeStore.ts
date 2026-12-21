import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type BankAccountState,
  type BankId,
  type MarketCartItem,
  type MarketOrderReceipt,
  normalizeNick,
  type PantryItem,
  type PixDirectoryEntry,
  type PixTransactionRecord,
  sortDmRoomId,
  type WhatsAppMsg,
} from './economyTypes';
import { PRODUCT_BY_ID } from './marketCatalog';

const LOCAL_ACCT_KEY = 'blococraft_bank_account_v2';
const LOCAL_TX_KEY = 'blococraft_pix_txs_v2';
const LOCAL_WA_KEY = 'blococraft_whatsapp_msgs_v2';
const LOCAL_CART_KEY = 'blococraft_market_cart_v2';
const LOCAL_PANTRY_KEY = 'blococraft_pantry_v2';
const LOCAL_ORDERS_KEY = 'blococraft_market_orders_v2';
const LOCAL_DIR_KEY = 'blococraft_pix_directory_v2';

export const STARTING_CASH_BRL = 1000;
export const STARTING_BANK_BRL = 0;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function safeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toIso(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function getOrCreateLocalAccount(displayName: string, nickHint?: string): BankAccountState {
  const existing = readJson<BankAccountState | null>(LOCAL_ACCT_KEY, null);
  const authUser = auth.currentUser;
  const uid = authUser?.uid || existing?.uid || `guest_${Math.random().toString(36).slice(2, 10)}`;
  if (existing && (!authUser || existing.uid === authUser.uid)) {
    return existing;
  }
  const nick = normalizeNick(nickHint || authUser?.email?.split('@')[0] || displayName || 'jogador');
  const fresh: BankAccountState = {
    uid,
    nick,
    displayName: (displayName || nick).slice(0, 32),
    bankId: 'nubank',
    pixKey: `${nick}@realbank.pix`,
    bankBalance: STARTING_BANK_BRL,
    cashBalance: STARTING_CASH_BRL,
    source: authUser ? 'firestore' : 'local',
    updatedAt: new Date().toISOString(),
  };
  writeJson(LOCAL_ACCT_KEY, fresh);
  upsertLocalDirectory(fresh);
  return fresh;
}

function upsertLocalDirectory(acc: BankAccountState): void {
  const dir = readJson<Record<string, PixDirectoryEntry>>(LOCAL_DIR_KEY, {});
  dir[acc.nick] = {
    uid: acc.uid,
    nick: acc.nick,
    displayName: acc.displayName,
    bankId: acc.bankId,
    pixKey: acc.pixKey,
  };
  writeJson(LOCAL_DIR_KEY, dir);
}

export function saveLocalAccount(acc: BankAccountState): void {
  writeJson(LOCAL_ACCT_KEY, acc);
  upsertLocalDirectory(acc);
}

export function loadLocalTransactions(): PixTransactionRecord[] {
  return readJson<PixTransactionRecord[]>(LOCAL_TX_KEY, []);
}

export function saveLocalTransaction(tx: PixTransactionRecord): PixTransactionRecord[] {
  const prev = loadLocalTransactions().filter((t) => t.id !== tx.id);
  const next = [tx, ...prev].slice(0, 80);
  writeJson(LOCAL_TX_KEY, next);
  return next;
}

export function loadLocalWhatsAppMessages(): WhatsAppMsg[] {
  return readJson<WhatsAppMsg[]>(LOCAL_WA_KEY, [
    {
      id: 'welcome_global_1',
      roomId: 'global',
      senderUid: 'system',
      senderName: 'Prefeitura REAL CRAFT',
      senderNick: 'prefeitura',
      text: 'Bem-vindo ao Grupo do Mundo! Todos começam com R$ 1.000,00 em espécie. Vá ao Banco 24h depositar e use o PIX ou vá ao Supermercado Horizonte!',
      msgType: 'text',
      createdAt: new Date().toISOString(),
    },
  ]);
}

export function saveLocalWhatsAppMessage(msg: WhatsAppMsg): WhatsAppMsg[] {
  const prev = loadLocalWhatsAppMessages();
  if (prev.some((m) => m.id === msg.id)) return prev;
  const next = [...prev, msg].slice(-150);
  writeJson(LOCAL_WA_KEY, next);
  return next;
}

export function loadCart(): MarketCartItem[] {
  return readJson<MarketCartItem[]>(LOCAL_CART_KEY, []);
}

export function saveCart(items: MarketCartItem[]): void {
  writeJson(LOCAL_CART_KEY, items);
}

export function loadPantry(): PantryItem[] {
  return readJson<PantryItem[]>(LOCAL_PANTRY_KEY, []);
}

export function savePantry(items: PantryItem[]): void {
  writeJson(LOCAL_PANTRY_KEY, items);
}

export function loadOrders(): MarketOrderReceipt[] {
  return readJson<MarketOrderReceipt[]>(LOCAL_ORDERS_KEY, []);
}

export function saveOrders(orders: MarketOrderReceipt[]): void {
  writeJson(LOCAL_ORDERS_KEY, orders.slice(0, 30));
}

export function computeCartTotal(cart: MarketCartItem[]): number {
  let sum = 0;
  for (const item of cart) {
    const prod = PRODUCT_BY_ID[item.productId];
    if (prod) sum += prod.price * item.qty;
  }
  return Math.round(sum * 100) / 100;
}

// =========================================================================
//  FIRESTORE REAL DATABASE SYNC (Gracefully falls back if not signed in
//  or if Firestore rules haven't been deployed yet on this project)
// =========================================================================

export async function ensureFirestoreBankAccount(
  localFallback: BankAccountState
): Promise<BankAccountState> {
  const user = auth.currentUser;
  if (!user) return localFallback;
  const ref = doc(db, 'bankAccounts', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      const loaded: BankAccountState = {
        uid: user.uid,
        nick: normalizeNick(String(d.nick || localFallback.nick)),
        displayName: String(d.displayName || localFallback.displayName).slice(0, 32),
        bankId: (['nubank', 'itau', 'bb', 'inter', 'caixa'].includes(d.bankId) ? d.bankId : 'nubank') as BankId,
        pixKey: String(d.pixKey || `${localFallback.nick}@realbank.pix`),
        bankBalance: Number(d.bankBalance ?? 0),
        cashBalance: Number(d.cashBalance ?? STARTING_CASH_BRL),
        source: 'firestore',
        updatedAt: toIso(d.updatedAt),
      };
      saveLocalAccount(loaded);
      return loaded;
    }

    const nick = normalizeNick(localFallback.nick || user.email?.split('@')[0] || 'jogador');
    const pixKey = `${nick}@realbank.pix`;
    await setDoc(ref, {
      uid: user.uid,
      nick,
      displayName: localFallback.displayName.slice(0, 32),
      bankId: localFallback.bankId,
      pixKey,
      bankBalance: STARTING_BANK_BRL,
      cashBalance: STARTING_CASH_BRL,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'pixDirectory', nick), {
      uid: user.uid,
      nick,
      displayName: localFallback.displayName.slice(0, 32),
      bankId: localFallback.bankId,
      pixKey,
      updatedAt: serverTimestamp(),
    });
    const created: BankAccountState = {
      ...localFallback,
      uid: user.uid,
      nick,
      pixKey,
      bankBalance: STARTING_BANK_BRL,
      cashBalance: STARTING_CASH_BRL,
      source: 'firestore',
      updatedAt: new Date().toISOString(),
    };
    saveLocalAccount(created);
    return created;
  } catch (err) {
    console.warn('Firestore bank fallback active:', err instanceof Error ? err.message : err);
    return localFallback;
  }
}

export async function lookupPixByNick(rawNick: string): Promise<PixDirectoryEntry | null> {
  const nick = normalizeNick(rawNick);
  if (auth.currentUser) {
    try {
      const snap = await getDoc(doc(db, 'pixDirectory', nick));
      if (snap.exists()) {
        const d = snap.data();
        return {
          uid: String(d.uid),
          nick: String(d.nick),
          displayName: String(d.displayName),
          bankId: d.bankId as BankId,
          pixKey: String(d.pixKey),
        };
      }
    } catch {
      // fall through to local cache
    }
  }
  const dir = readJson<Record<string, PixDirectoryEntry>>(LOCAL_DIR_KEY, {});
  return dir[nick] ?? null;
}

export async function updateBankProfile(
  acc: BankAccountState,
  patch: { bankId?: BankId; nick?: string; pixKey?: string; displayName?: string }
): Promise<BankAccountState> {
  const nextNick = patch.nick ? normalizeNick(patch.nick) : acc.nick;
  const next: BankAccountState = {
    ...acc,
    nick: nextNick,
    displayName: (patch.displayName ?? acc.displayName).slice(0, 32),
    bankId: patch.bankId ?? acc.bankId,
    pixKey: (patch.pixKey ?? `${nextNick}@realbank.pix`).slice(0, 64),
    updatedAt: new Date().toISOString(),
  };
  saveLocalAccount(next);

  if (auth.currentUser && acc.source === 'firestore') {
    try {
      await updateDoc(doc(db, 'bankAccounts', auth.currentUser.uid), {
        nick: next.nick,
        displayName: next.displayName,
        bankId: next.bankId,
        pixKey: next.pixKey,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'pixDirectory', next.nick), {
        uid: auth.currentUser.uid,
        nick: next.nick,
        displayName: next.displayName,
        bankId: next.bankId,
        pixKey: next.pixKey,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bankAccounts/${auth.currentUser.uid}`);
    }
  }
  return next;
}

export async function performBankDeposit(opts: {
  account: BankAccountState;
  amount: number;
  targetNick: string;
  targetBank: BankId;
}): Promise<{ ok: boolean; error?: string; account: BankAccountState; tx?: PixTransactionRecord; isSelf: boolean }> {
  const amount = Math.round(opts.amount * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Informe um valor maior que R$ 0,00.', account: opts.account, isSelf: false };
  }
  if (amount > opts.account.cashBalance) {
    return { ok: false, error: 'Dinheiro em espécie insuficiente na carteira.', account: opts.account, isSelf: false };
  }
  const cleanTarget = normalizeNick(opts.targetNick || opts.account.nick);
  const isSelf = cleanTarget === opts.account.nick;

  const updated: BankAccountState = {
    ...opts.account,
    cashBalance: Math.round((opts.account.cashBalance - amount) * 100) / 100,
    bankBalance: isSelf
      ? Math.round((opts.account.bankBalance + amount) * 100) / 100
      : opts.account.bankBalance,
    bankId: isSelf ? opts.targetBank : opts.account.bankId,
    updatedAt: new Date().toISOString(),
  };

  const tx: PixTransactionRecord = {
    id: safeId('dep'),
    fromUid: opts.account.uid,
    toUid: isSelf ? opts.account.uid : `nick_${cleanTarget}`,
    fromNick: opts.account.nick,
    toNick: cleanTarget,
    fromBank: 'especie',
    toBank: opts.targetBank,
    amount,
    kind: 'deposit',
    description: isSelf
      ? `Depósito em espécie no Banco 24h`
      : `Depósito em espécie para @${cleanTarget}`,
    createdAt: new Date().toISOString(),
  };

  if (auth.currentUser && opts.account.source === 'firestore') {
    try {
      const uid = auth.currentUser.uid;
      let resolvedToUid = uid;
      if (!isSelf) {
        const target = await lookupPixByNick(cleanTarget);
        if (target) resolvedToUid = target.uid;
      }
      await runTransaction(db, async (trx) => {
        const myRef = doc(db, 'bankAccounts', uid);
        const mySnap = await trx.get(myRef);
        if (!mySnap.exists()) throw new Error('Conta não encontrada');
        const myData = mySnap.data();
        const curCash = Number(myData.cashBalance ?? 0);
        const curBank = Number(myData.bankBalance ?? 0);
        if (curCash < amount) throw new Error('Saldo em espécie insuficiente');

        if (isSelf || resolvedToUid === uid) {
          trx.update(myRef, {
            cashBalance: Math.round((curCash - amount) * 100) / 100,
            bankBalance: Math.round((curBank + amount) * 100) / 100,
            bankId: opts.targetBank,
            updatedAt: serverTimestamp(),
          });
        } else {
          trx.update(myRef, {
            cashBalance: Math.round((curCash - amount) * 100) / 100,
            updatedAt: serverTimestamp(),
          });
          if (!resolvedToUid.startsWith('nick_')) {
            const dstRef = doc(db, 'bankAccounts', resolvedToUid);
            const dstSnap = await trx.get(dstRef);
            if (dstSnap.exists()) {
              trx.update(dstRef, {
                bankBalance: Math.round((Number(dstSnap.data().bankBalance ?? 0) + amount) * 100) / 100,
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
        trx.set(doc(db, 'pixTransactions', tx.id), {
          fromUid: uid,
          toUid: resolvedToUid,
          fromNick: opts.account.nick,
          toNick: cleanTarget,
          fromBank: 'especie',
          toBank: opts.targetBank,
          amount,
          kind: 'deposit',
          description: tx.description,
          createdAt: serverTimestamp(),
        });
      });
    } catch (err) {
      console.warn('Deposit Firestore fallback:', err instanceof Error ? err.message : err);
    }
  }

  saveLocalAccount(updated);
  saveLocalTransaction(tx);
  return { ok: true, account: updated, tx, isSelf };
}

export async function performBankWithdraw(opts: {
  account: BankAccountState;
  amount: number;
}): Promise<{ ok: boolean; error?: string; account: BankAccountState; tx?: PixTransactionRecord }> {
  const amount = Math.round(opts.amount * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Informe um valor maior que R$ 0,00.', account: opts.account };
  }
  if (amount > opts.account.bankBalance) {
    return { ok: false, error: 'Saldo bancário insuficiente para saque.', account: opts.account };
  }

  const updated: BankAccountState = {
    ...opts.account,
    bankBalance: Math.round((opts.account.bankBalance - amount) * 100) / 100,
    cashBalance: Math.round((opts.account.cashBalance + amount) * 100) / 100,
    updatedAt: new Date().toISOString(),
  };

  const tx: PixTransactionRecord = {
    id: safeId('wd'),
    fromUid: opts.account.uid,
    toUid: opts.account.uid,
    fromNick: opts.account.nick,
    toNick: opts.account.nick,
    fromBank: opts.account.bankId,
    toBank: 'especie',
    amount,
    kind: 'withdraw',
    description: 'Saque em espécie no Banco 24h',
    createdAt: new Date().toISOString(),
  };

  if (auth.currentUser && opts.account.source === 'firestore') {
    try {
      const uid = auth.currentUser.uid;
      await runTransaction(db, async (trx) => {
        const myRef = doc(db, 'bankAccounts', uid);
        const snap = await trx.get(myRef);
        if (!snap.exists()) return;
        const curBank = Number(snap.data().bankBalance ?? 0);
        const curCash = Number(snap.data().cashBalance ?? 0);
        if (curBank < amount) throw new Error('Saldo insuficiente');
        trx.update(myRef, {
          bankBalance: Math.round((curBank - amount) * 100) / 100,
          cashBalance: Math.round((curCash + amount) * 100) / 100,
          updatedAt: serverTimestamp(),
        });
        trx.set(doc(db, 'pixTransactions', tx.id), {
          fromUid: uid,
          toUid: uid,
          fromNick: opts.account.nick,
          toNick: opts.account.nick,
          fromBank: opts.account.bankId,
          toBank: 'especie',
          amount,
          kind: 'withdraw',
          description: tx.description,
          createdAt: serverTimestamp(),
        });
      });
    } catch (err) {
      console.warn('Withdraw Firestore fallback:', err instanceof Error ? err.message : err);
    }
  }

  saveLocalAccount(updated);
  saveLocalTransaction(tx);
  return { ok: true, account: updated, tx };
}

export async function performPixTransfer(opts: {
  account: BankAccountState;
  toNick: string;
  toBank: BankId;
  amount: number;
  description: string;
  isMarket?: boolean;
}): Promise<{ ok: boolean; error?: string; account: BankAccountState; tx?: PixTransactionRecord }> {
  const amount = Math.round(opts.amount * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Valor inválido.', account: opts.account };
  }
  if (amount > opts.account.bankBalance) {
    return {
      ok: false,
      error: 'Saldo PIX insuficiente! Vá até um Banco 24h e deposite dinheiro em espécie.',
      account: opts.account,
    };
  }
  const cleanTo = normalizeNick(opts.toNick);
  if (!opts.isMarket && cleanTo === opts.account.nick) {
    return { ok: false, error: 'Você não pode fazer PIX para o próprio nick.', account: opts.account };
  }

  const updated: BankAccountState = {
    ...opts.account,
    bankBalance: Math.round((opts.account.bankBalance - amount) * 100) / 100,
    updatedAt: new Date().toISOString(),
  };

  const tx: PixTransactionRecord = {
    id: safeId(opts.isMarket ? 'mkt' : 'pix'),
    fromUid: opts.account.uid,
    toUid: opts.isMarket ? 'supermercado_horizonte' : `nick_${cleanTo}`,
    fromNick: opts.account.nick,
    toNick: opts.isMarket ? 'supermercado.horizonte' : cleanTo,
    fromBank: opts.account.bankId,
    toBank: opts.isMarket ? 'mercado' : opts.toBank,
    amount,
    kind: opts.isMarket ? 'market' : 'pix',
    description: opts.description.slice(0, 140),
    createdAt: new Date().toISOString(),
  };

  if (auth.currentUser && opts.account.source === 'firestore') {
    try {
      const uid = auth.currentUser.uid;
      let targetUid = tx.toUid;
      if (!opts.isMarket) {
        const entry = await lookupPixByNick(cleanTo);
        if (entry) targetUid = entry.uid;
      }
      await runTransaction(db, async (trx) => {
        const myRef = doc(db, 'bankAccounts', uid);
        const snap = await trx.get(myRef);
        if (!snap.exists()) return;
        const curBank = Number(snap.data().bankBalance ?? 0);
        if (curBank < amount) throw new Error('Saldo insuficiente');
        trx.update(myRef, {
          bankBalance: Math.round((curBank - amount) * 100) / 100,
          updatedAt: serverTimestamp(),
        });
        if (!opts.isMarket && !targetUid.startsWith('nick_') && targetUid !== uid) {
          const dstRef = doc(db, 'bankAccounts', targetUid);
          const dstSnap = await trx.get(dstRef);
          if (dstSnap.exists()) {
            trx.update(dstRef, {
              bankBalance: Math.round((Number(dstSnap.data().bankBalance ?? 0) + amount) * 100) / 100,
              updatedAt: serverTimestamp(),
            });
          }
        }
        trx.set(doc(db, 'pixTransactions', tx.id), {
          fromUid: uid,
          toUid: targetUid,
          fromNick: opts.account.nick,
          toNick: tx.toNick,
          fromBank: opts.account.bankId,
          toBank: tx.toBank,
          amount,
          kind: tx.kind,
          description: tx.description,
          createdAt: serverTimestamp(),
        });
      });
    } catch (err) {
      console.warn('PIX Firestore fallback:', err instanceof Error ? err.message : err);
    }
  }

  saveLocalAccount(updated);
  saveLocalTransaction(tx);
  return { ok: true, account: updated, tx };
}

export function performCashMarketPurchase(opts: {
  account: BankAccountState;
  amount: number;
  description: string;
}): { ok: boolean; error?: string; account: BankAccountState; tx?: PixTransactionRecord } {
  const amount = Math.round(opts.amount * 100) / 100;
  if (amount > opts.account.cashBalance) {
    return { ok: false, error: 'Dinheiro em espécie insuficiente.', account: opts.account };
  }
  const updated: BankAccountState = {
    ...opts.account,
    cashBalance: Math.round((opts.account.cashBalance - amount) * 100) / 100,
    updatedAt: new Date().toISOString(),
  };
  const tx: PixTransactionRecord = {
    id: safeId('mktcash'),
    fromUid: opts.account.uid,
    toUid: 'supermercado_horizonte',
    fromNick: opts.account.nick,
    toNick: 'supermercado.horizonte',
    fromBank: 'especie',
    toBank: 'mercado',
    amount,
    kind: 'market',
    description: opts.description.slice(0, 140),
    createdAt: new Date().toISOString(),
  };
  saveLocalAccount(updated);
  saveLocalTransaction(tx);
  return { ok: true, account: updated, tx };
}

export async function recordMarketOrder(order: MarketOrderReceipt): Promise<void> {
  const orders = [order, ...loadOrders()].slice(0, 30);
  saveOrders(orders);
  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'marketOrders', order.id), {
        uid: auth.currentUser.uid,
        cashierName: order.cashierName,
        paymentMethod: order.paymentMethod,
        total: order.total,
        itemCount: order.items.reduce((s, i) => s + i.qty, 0),
        summary: order.items.map((i) => `${i.qty}x ${i.name}`).join(', ').slice(0, 400),
        createdAt: serverTimestamp(),
      });
    } catch {
      // keep local receipt
    }
  }
}

export async function sendWhatsAppToDatabase(msg: WhatsAppMsg): Promise<void> {
  saveLocalWhatsAppMessage(msg);
  if (!auth.currentUser) return;
  try {
    const payload = {
      senderUid: auth.currentUser.uid,
      senderName: msg.senderName.slice(0, 32),
      senderNick: normalizeNick(msg.senderNick),
      text: msg.text.slice(0, 500),
      msgType: msg.msgType,
      ...(msg.metaLabel ? { metaLabel: msg.metaLabel.slice(0, 120) } : {}),
      createdAt: serverTimestamp(),
    };
    if (msg.roomId === 'global') {
      await setDoc(doc(db, 'whatsappGlobal', msg.id), payload);
    } else {
      const parts = msg.roomId.split('_');
      if (parts.length >= 2) {
        const roomRef = doc(db, 'whatsappRooms', msg.roomId);
        const roomSnap = await getDoc(roomRef);
        if (!roomSnap.exists()) {
          await setDoc(roomRef, {
            participantA: parts[0],
            participantB: parts[1],
            nickA: normalizeNick(msg.senderNick),
            nickB: 'amigo',
            lastText: msg.text.slice(0, 120),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(roomRef, {
            lastText: msg.text.slice(0, 120),
            updatedAt: serverTimestamp(),
          });
        }
        await setDoc(doc(db, 'whatsappRooms', msg.roomId, 'messages', msg.id), payload);
      }
    }
  } catch (err) {
    console.warn('WhatsApp Firestore write fallback:', err instanceof Error ? err.message : err);
  }
}

export function subscribeWhatsAppGlobal(onUpdate: (msgs: WhatsAppMsg[]) => void): Unsubscribe | null {
  if (!auth.currentUser) return null;
  try {
    const q = query(collection(db, 'whatsappGlobal'), orderBy('createdAt', 'asc'), limit(80));
    return onSnapshot(
      q,
      (snap) => {
        const rows: WhatsAppMsg[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            roomId: 'global',
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Jogador'),
            senderNick: String(data.senderNick || 'jogador'),
            text: String(data.text || ''),
            msgType: (data.msgType || 'text') as WhatsAppMsg['msgType'],
            metaLabel: data.metaLabel ? String(data.metaLabel) : undefined,
            createdAt: toIso(data.createdAt),
          };
        });
        if (rows.length > 0) onUpdate(rows);
      },
      (err) => {
        console.warn('WhatsApp global listener paused:', err.message);
      }
    );
  } catch {
    return null;
  }
}

export async function loadRecentFirestoreTransactions(uid: string): Promise<PixTransactionRecord[]> {
  if (!auth.currentUser) return loadLocalTransactions();
  try {
    const qOut = query(collection(db, 'pixTransactions'), where('fromUid', '==', uid), limit(30));
    const qIn = query(collection(db, 'pixTransactions'), where('toUid', '==', uid), limit(30));
    const [sOut, sIn] = await Promise.all([getDocs(qOut), getDocs(qIn)]);
    const map = new Map<string, PixTransactionRecord>();
    for (const d of [...sOut.docs, ...sIn.docs]) {
      const data = d.data();
      map.set(d.id, {
        id: d.id,
        fromUid: String(data.fromUid),
        toUid: String(data.toUid),
        fromNick: String(data.fromNick),
        toNick: String(data.toNick),
        fromBank: data.fromBank,
        toBank: data.toBank,
        amount: Number(data.amount),
        kind: data.kind,
        description: String(data.description),
        createdAt: toIso(data.createdAt),
      });
    }
    const merged = [...map.values(), ...loadLocalTransactions()];
    const dedup = new Map<string, PixTransactionRecord>();
    for (const tx of merged) dedup.set(tx.id, tx);
    return Array.from(dedup.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 60);
  } catch {
    return loadLocalTransactions();
  }
}

export function buildDmRoomId(uidA: string, uidB: string): string {
  return sortDmRoomId(uidA, uidB);
}

export function creditMonthlySalary(
  account: BankAccountState,
  monthLabel: string,
  amount = 1742
): { account: BankAccountState; tx: PixTransactionRecord } {
  const nextBalance = Math.round((account.bankBalance + amount) * 100) / 100;
  const updated: BankAccountState = {
    ...account,
    bankBalance: nextBalance,
    updatedAt: new Date().toISOString(),
  };
  saveLocalAccount(updated);

  const tx: PixTransactionRecord = {
    id: safeId('sal'),
    fromUid: 'prefeitura',
    toUid: updated.uid,
    fromNick: 'prefeitura',
    toNick: updated.nick,
    fromBank: 'prefeitura',
    toBank: updated.bankId,
    amount,
    kind: 'salary',
    description: `Salário Mensal (${monthLabel})`,
    createdAt: new Date().toISOString(),
  };
  saveLocalTransaction(tx);

  // Best-effort sync to Firestore when logged in
  const user = auth.currentUser;
  if (user && updated.source === 'firestore') {
    void updateDoc(doc(db, 'bankAccounts', user.uid), {
      bankBalance: nextBalance,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  return { account: updated, tx };
}

