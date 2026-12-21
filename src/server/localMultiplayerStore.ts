import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { DbSkinColors, DbWorldSnapshot } from '../db/schema.ts';

export interface LocalAccountRow {
  id: number;
  username: string;
  displayName: string;
  passwordHash: string;
  firebaseUid: string | null;
  skinId: string;
  skinColors: DbSkinColors;
  skinImageUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface LocalSessionRow {
  tokenHash: string;
  accountId: number;
  expiresAt: string;
}

export interface LocalWorldRow {
  id: string;
  code: string;
  ownerAccountId: number;
  ownerUsername: string;
  name: string;
  description: string;
  isPublic: boolean;
  timeOfDay: 'day' | 'sunset' | 'night';
  previewImage: string;
  worldData: DbWorldSnapshot;
  modifiedCount: number;
  furnitureCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LocalMessageRow {
  id: number;
  worldId: string;
  senderName: string;
  senderSkinId: string;
  message: string;
  createdAt: string;
}

interface StoreData {
  nextAccountId: number;
  nextMessageId: number;
  accounts: LocalAccountRow[];
  sessions: LocalSessionRow[];
  worlds: LocalWorldRow[];
  messages: LocalMessageRow[];
}

export const DEFAULT_PUBLIC_WORLD_ID = 'blococraft-vila-oficial';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'multiplayer-store.json');

function createSeedWorld(): LocalWorldRow {
  const now = new Date().toISOString();
  return {
    id: DEFAULT_PUBLIC_WORLD_ID,
    code: 'VILA01',
    ownerAccountId: 0,
    ownerUsername: 'oficial',
    name: 'Vila Oficial REAL CRAFT',
    description: 'Sala pública principal — entre, construa, dirija e converse por voz!',
    isPublic: true,
    timeOfDay: 'day',
    previewImage: '',
    worldData: { world: { deltas: {} }, furniture: { placed: [], removedDefaults: [] } },
    modifiedCount: 0,
    furnitureCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

class LocalMultiplayerStore {
  private data: StoreData;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.data = this.load();
    this.ensureSeedWorld();
  }

  private load(): StoreData {
    try {
      if (fs.existsSync(STORE_FILE)) {
        const raw = fs.readFileSync(STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<StoreData>;
        const loadedWorlds = Array.isArray(parsed.worlds)
          ? parsed.worlds.map((w) =>
              w.id === DEFAULT_PUBLIC_WORLD_ID && w.name === 'Vila Oficial BlocoCraft'
                ? { ...w, name: 'Vila Oficial REAL CRAFT' }
                : w
            )
          : [];
        return {
          nextAccountId: typeof parsed.nextAccountId === 'number' ? parsed.nextAccountId : 1,
          nextMessageId: typeof parsed.nextMessageId === 'number' ? parsed.nextMessageId : 1,
          accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
          sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
          worlds: loadedWorlds,
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        };
      }
    } catch (err) {
      console.warn('[Multiplayer] Failed to read local store, starting fresh:', err);
    }
    return {
      nextAccountId: 1,
      nextMessageId: 1,
      accounts: [],
      sessions: [],
      worlds: [],
      messages: [],
    };
  }

  private ensureSeedWorld(): void {
    const hasSeed = this.data.worlds.some((w) => w.id === DEFAULT_PUBLIC_WORLD_ID);
    if (!hasSeed) {
      this.data.worlds.unshift(createSeedWorld());
      this.scheduleSave();
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.flushSync();
    }, 350);
  }

  public flushSync(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${STORE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data), 'utf8');
      fs.renameSync(tmp, STORE_FILE);
    } catch (err) {
      console.warn('[Multiplayer] Failed to persist local store:', err);
    }
  }

  public findAccountByUsername(username: string): LocalAccountRow | null {
    const low = username.toLowerCase();
    return this.data.accounts.find((a) => a.username === low) ?? null;
  }

  public findAccountByFirebaseUid(uid: string): LocalAccountRow | null {
    return this.data.accounts.find((a) => a.firebaseUid === uid) ?? null;
  }

  public findAccountById(id: number): LocalAccountRow | null {
    return this.data.accounts.find((a) => a.id === id) ?? null;
  }

  public createAccount(input: {
    username: string;
    displayName: string;
    passwordHash: string;
    firebaseUid?: string | null;
    skinId: string;
    skinColors: DbSkinColors;
    skinImageUrl?: string;
  }): LocalAccountRow {
    const now = new Date().toISOString();
    const row: LocalAccountRow = {
      id: this.data.nextAccountId++,
      username: input.username.toLowerCase(),
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      firebaseUid: input.firebaseUid ?? null,
      skinId: input.skinId,
      skinColors: input.skinColors,
      skinImageUrl: input.skinImageUrl ?? '',
      createdAt: now,
      updatedAt: now,
    };
    this.data.accounts.push(row);
    this.scheduleSave();
    return row;
  }

  public updateAccountSkin(
    accountId: number,
    patch: { displayName: string; skinId: string; skinColors: DbSkinColors; skinImageUrl: string }
  ): LocalAccountRow | null {
    const row = this.findAccountById(accountId);
    if (!row) return null;
    row.displayName = patch.displayName;
    row.skinId = patch.skinId;
    row.skinColors = patch.skinColors;
    row.skinImageUrl = patch.skinImageUrl;
    row.updatedAt = new Date().toISOString();
    this.scheduleSave();
    return row;
  }

  public createSession(accountId: number, tokenHash: string, expiresAtMs: number): void {
    const now = Date.now();
    this.data.sessions = this.data.sessions.filter(
      (s) => new Date(s.expiresAt).getTime() > now
    );
    this.data.sessions.push({
      tokenHash,
      accountId,
      expiresAt: new Date(expiresAtMs).toISOString(),
    });
    this.scheduleSave();
  }

  public resolveAccountByTokenHash(tokenHash: string): LocalAccountRow | null {
    const now = Date.now();
    const sess = this.data.sessions.find(
      (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > now
    );
    if (!sess) return null;
    return this.findAccountById(sess.accountId);
  }

  public deleteSession(tokenHash: string): void {
    const before = this.data.sessions.length;
    this.data.sessions = this.data.sessions.filter((s) => s.tokenHash !== tokenHash);
    if (this.data.sessions.length !== before) this.scheduleSave();
  }

  public listWorlds(accountId: number | null): LocalWorldRow[] {
    return this.data.worlds
      .filter((w) => w.isPublic || (accountId !== null && w.ownerAccountId === accountId))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 60);
  }

  public findWorldById(id: string): LocalWorldRow | null {
    return this.data.worlds.find((w) => w.id === id) ?? null;
  }

  public findWorldByCode(code: string): LocalWorldRow | null {
    const upper = code.toUpperCase();
    return this.data.worlds.find((w) => w.code === upper) ?? null;
  }

  public createWorld(input: {
    code: string;
    ownerAccountId: number;
    ownerUsername: string;
    name: string;
    description: string;
    isPublic: boolean;
    timeOfDay: 'day' | 'sunset' | 'night';
    previewImage: string;
    worldData: DbWorldSnapshot;
    modifiedCount: number;
    furnitureCount: number;
  }): LocalWorldRow {
    const now = new Date().toISOString();
    const row: LocalWorldRow = {
      id: crypto.randomUUID(),
      code: input.code.toUpperCase(),
      ownerAccountId: input.ownerAccountId,
      ownerUsername: input.ownerUsername,
      name: input.name,
      description: input.description,
      isPublic: input.isPublic,
      timeOfDay: input.timeOfDay,
      previewImage: input.previewImage,
      worldData: input.worldData,
      modifiedCount: input.modifiedCount,
      furnitureCount: input.furnitureCount,
      createdAt: now,
      updatedAt: now,
    };
    this.data.worlds.unshift(row);
    this.scheduleSave();
    return row;
  }

  public updateWorld(
    id: string,
    patch: Partial<
      Pick<
        LocalWorldRow,
        | 'name'
        | 'description'
        | 'isPublic'
        | 'timeOfDay'
        | 'previewImage'
        | 'worldData'
        | 'modifiedCount'
        | 'furnitureCount'
      >
    >
  ): LocalWorldRow | null {
    const row = this.findWorldById(id);
    if (!row) return null;
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.description !== undefined) row.description = patch.description;
    if (patch.isPublic !== undefined) row.isPublic = patch.isPublic;
    if (patch.timeOfDay !== undefined) row.timeOfDay = patch.timeOfDay;
    if (patch.previewImage !== undefined) row.previewImage = patch.previewImage;
    if (patch.worldData !== undefined) row.worldData = patch.worldData;
    if (patch.modifiedCount !== undefined) row.modifiedCount = patch.modifiedCount;
    if (patch.furnitureCount !== undefined) row.furnitureCount = patch.furnitureCount;
    row.updatedAt = new Date().toISOString();
    this.scheduleSave();
    return row;
  }

  public deleteWorld(id: string): boolean {
    const before = this.data.worlds.length;
    this.data.worlds = this.data.worlds.filter((w) => w.id !== id);
    this.data.messages = this.data.messages.filter((m) => m.worldId !== id);
    if (this.data.worlds.length !== before) {
      this.scheduleSave();
      return true;
    }
    return false;
  }

  public getMessages(worldId: string, limit = 35): LocalMessageRow[] {
    return this.data.messages.filter((m) => m.worldId === worldId).slice(-limit);
  }

  public addMessage(input: {
    worldId: string;
    senderName: string;
    senderSkinId: string;
    message: string;
  }): LocalMessageRow {
    const row: LocalMessageRow = {
      id: this.data.nextMessageId++,
      worldId: input.worldId,
      senderName: input.senderName,
      senderSkinId: input.senderSkinId,
      message: input.message,
      createdAt: new Date().toISOString(),
    };
    this.data.messages.push(row);
    // Cap messages per world to keep file lean
    const sameWorld = this.data.messages.filter((m) => m.worldId === input.worldId);
    if (sameWorld.length > 120) {
      const oldestKeepId = sameWorld[sameWorld.length - 120].id;
      this.data.messages = this.data.messages.filter(
        (m) => m.worldId !== input.worldId || m.id >= oldestKeepId
      );
    }
    this.scheduleSave();
    return row;
  }
}

export const localStore = new LocalMultiplayerStore();
