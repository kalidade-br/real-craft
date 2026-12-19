import crypto from 'crypto';
import type http from 'http';
import type { Express, NextFunction, Request, Response } from 'express';
import { and, desc, eq, gt, or } from 'drizzle-orm';
import { WebSocket, WebSocketServer } from 'ws';
import { db, isSqlConfigured } from '../db/index.ts';
import {
  accounts,
  type DbSkinColors,
  type DbWorldSnapshot,
  sessions,
  users,
  worldMessages,
  worlds,
} from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  createDefaultSkin,
  sanitizeSkinColors,
  sanitizeSkinImageUrl,
  type PlayerSkinConfig,
} from '../game/skins.ts';
import type {
  AccountProfile,
  ChatMessageItem,
  ClientWsMessage,
  RemotePlayerState,
  ServerWsMessage,
} from '../game/multiplayerTypes.ts';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/;
const CODE_RE = /^[A-Z0-9]{4,10}$/;
const MAX_WORLD_JSON_BYTES = 10 * 1024 * 1024;
const SAVE_DEBOUNCE_MS = 2500;

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function generateInviteCode(): string {
  const bytes = crypto.randomBytes(6);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += INVITE_CHARS[bytes[i] % INVITE_CHARS.length];
  }
  return out;
}

function toAccountProfile(row: typeof accounts.$inferSelect): AccountProfile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    hasGoogleLink: Boolean(row.firebaseUid),
    skin: {
      skinId: row.skinId,
      colors: sanitizeSkinColors(row.skinColors, row.skinId),
      imageUrl: row.skinImageUrl || '',
    },
  };
}

function sanitizeTimeOfDay(val: unknown): 'day' | 'sunset' | 'night' {
  return val === 'sunset' || val === 'night' ? val : 'day';
}

function sanitizeWorldData(raw: unknown): DbWorldSnapshot {
  if (!raw || typeof raw !== 'object') {
    return { world: { deltas: {} }, furniture: { placed: [], removedDefaults: [] } };
  }
  const obj = raw as Record<string, unknown>;
  const worldObj = obj.world && typeof obj.world === 'object' ? (obj.world as Record<string, unknown>) : { deltas: {} };
  const furnObj =
    obj.furniture && typeof obj.furniture === 'object'
      ? (obj.furniture as Record<string, unknown>)
      : { placed: [], removedDefaults: [] };
  return { world: worldObj, furniture: furnObj };
}

function sanitizePreviewImage(val: unknown): string {
  if (typeof val !== 'string') return '';
  if (val.length > 350_000) return '';
  if (
    val.startsWith('data:image/jpeg;base64,') ||
    val.startsWith('data:image/png;base64,') ||
    val.startsWith('data:image/webp;base64,')
  ) {
    return val;
  }
  return '';
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const tok = header.slice(7).trim();
  return tok.length >= 16 ? tok : null;
}

async function createSessionForAccount(accountId: number): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({
    accountId,
    tokenHash,
    expiresAt,
  });
  return rawToken;
}

async function resolveAccountFromToken(rawToken: string | undefined): Promise<typeof accounts.$inferSelect | null> {
  if (!rawToken || rawToken.length < 16 || !isSqlConfigured()) return null;
  const tokenHash = hashToken(rawToken);
  const rows = await db
    .select({ account: accounts })
    .from(sessions)
    .innerJoin(accounts, eq(sessions.accountId, accounts.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return rows[0]?.account ?? null;
}

interface AuthedRequest extends Request {
  account?: typeof accounts.$inferSelect;
}

async function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = getBearerToken(req);
    if (token) {
      const acc = await resolveAccountFromToken(token);
      if (acc) req.account = acc;
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}

async function requireAccount(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!isSqlConfigured()) {
    res.status(503).json({ error: 'Banco de dados SQL não configurado neste ambiente.' });
    return;
  }
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Faça login para continuar.' });
    return;
  }
  try {
    const acc = await resolveAccountFromToken(token);
    if (!acc) {
      res.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
      return;
    }
    req.account = acc;
    next();
  } catch (err) {
    console.error('Auth lookup error:', err);
    res.status(500).json({ error: 'Erro ao validar sessão.' });
  }
}

interface LiveClient {
  id: string;
  ws: WebSocket;
  worldId: string;
  accountId: number | null;
  state: RemotePlayerState;
}

interface LiveRoom {
  worldId: string;
  worldCode: string;
  worldName: string;
  timeOfDay: 'day' | 'sunset' | 'night';
  clients: Map<string, LiveClient>;
  pendingVoxels: Map<string, Record<string, unknown>>;
  latestFurniture: Record<string, unknown> | null;
  saveTimer: NodeJS.Timeout | null;
  dirty: boolean;
}

const rooms = new Map<string, LiveRoom>();

function sendWs(ws: WebSocket, payload: ServerWsMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: LiveRoom, payload: ServerWsMessage, excludeId?: string): void {
  const encoded = JSON.stringify(payload);
  for (const [id, client] of room.clients.entries()) {
    if (excludeId && id === excludeId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(encoded);
    }
  }
}

async function flushRoomToDb(room: LiveRoom): Promise<void> {
  if (!room.dirty || !isSqlConfigured()) return;
  if (room.saveTimer) {
    clearTimeout(room.saveTimer);
    room.saveTimer = null;
  }

  const voxelBatch = Array.from(room.pendingVoxels.values());
  const furniturePatch = room.latestFurniture;
  const timeOfDay = room.timeOfDay;
  room.pendingVoxels.clear();
  room.latestFurniture = null;
  room.dirty = false;

  if (voxelBatch.length === 0 && !furniturePatch) {
    try {
      await db
        .update(worlds)
        .set({ timeOfDay, updatedAt: new Date() })
        .where(eq(worlds.id, room.worldId));
    } catch (err) {
      console.error('Failed to persist room timeOfDay:', err);
    }
    return;
  }

  try {
    const existing = await db
      .select({ worldData: worlds.worldData, modifiedCount: worlds.modifiedCount, furnitureCount: worlds.furnitureCount })
      .from(worlds)
      .where(eq(worlds.id, room.worldId))
      .limit(1);
    if (!existing[0]) return;

    const currentData = sanitizeWorldData(existing[0].worldData);
    const wObj = { ...currentData.world };
    const deltas: Record<string, number> = {
      ...((wObj.deltas && typeof wObj.deltas === 'object' ? wObj.deltas : {}) as Record<string, number>),
    };
    const metaDeltas: Record<string, number> = {
      ...((wObj.metaDeltas && typeof wObj.metaDeltas === 'object' ? wObj.metaDeltas : {}) as Record<string, number>),
    };
    const faceFinishes: Record<string, unknown> = {
      ...((wObj.faceFinishes && typeof wObj.faceFinishes === 'object' ? wObj.faceFinishes : {}) as Record<string, unknown>),
    };
    const fillPieces: Record<string, unknown> = {
      ...((wObj.fillPieces && typeof wObj.fillPieces === 'object' ? wObj.fillPieces : {}) as Record<string, unknown>),
    };
    const underCeramics: Record<string, number> = {
      ...((wObj.underCeramics && typeof wObj.underCeramics === 'object' ? wObj.underCeramics : {}) as Record<string, number>),
    };
    const openPostigos = new Set<string>(Array.isArray(wObj.openPostigos) ? (wObj.openPostigos as string[]) : []);

    for (const snap of voxelBatch) {
      const wx = Number(snap.wx);
      const wy = Number(snap.wy);
      const wz = Number(snap.wz);
      const id = Number(snap.id);
      const meta = Number(snap.meta ?? 0);
      if (!Number.isInteger(wx) || !Number.isInteger(wy) || !Number.isInteger(wz)) continue;
      const key = `${wx},${wy},${wz}`;
      deltas[key] = Number.isFinite(id) ? id : 0;
      if (meta !== 0) metaDeltas[key] = meta;
      else delete metaDeltas[key];

      if (snap.faceFinishes && typeof snap.faceFinishes === 'object') {
        faceFinishes[key] = snap.faceFinishes;
      } else {
        delete faceFinishes[key];
      }

      if (Array.isArray(snap.fillPieces) && snap.fillPieces.length > 0) {
        fillPieces[key] = snap.fillPieces;
      } else {
        delete fillPieces[key];
      }

      if (typeof snap.underCeramic === 'number' && snap.underCeramic > 0) {
        underCeramics[key] = snap.underCeramic;
      } else {
        delete underCeramics[key];
      }

      if (snap.postigoOpen) openPostigos.add(key);
      else openPostigos.delete(key);
    }

    wObj.deltas = deltas;
    wObj.metaDeltas = metaDeltas;
    wObj.faceFinishes = faceFinishes;
    wObj.fillPieces = fillPieces;
    wObj.underCeramics = underCeramics;
    wObj.openPostigos = Array.from(openPostigos);

    const nextFurniture = furniturePatch ?? currentData.furniture;
    const placedCount = Array.isArray((nextFurniture as { placed?: unknown }).placed)
      ? ((nextFurniture as { placed: unknown[] }).placed.length)
      : existing[0].furnitureCount;

    await db
      .update(worlds)
      .set({
        timeOfDay,
        worldData: { world: wObj, furniture: nextFurniture },
        modifiedCount: Object.keys(deltas).length,
        furnitureCount: placedCount,
        updatedAt: new Date(),
      })
      .where(eq(worlds.id, room.worldId));
  } catch (err) {
    console.error('Failed to flush multiplayer room deltas to SQL:', err);
  }
}

function scheduleRoomFlush(room: LiveRoom): void {
  room.dirty = true;
  if (room.saveTimer) return;
  room.saveTimer = setTimeout(() => {
    void flushRoomToDb(room);
  }, SAVE_DEBOUNCE_MS);
}

function sanitizeSkinPayload(raw: unknown): PlayerSkinConfig {
  const def = createDefaultSkin();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const skinId = typeof obj.skinId === 'string' && obj.skinId.trim() ? obj.skinId.trim().slice(0, 32) : def.skinId;
  return {
    skinId,
    colors: sanitizeSkinColors(obj.colors, skinId),
    imageUrl: sanitizeSkinImageUrl(obj.imageUrl),
  };
}

export function registerMultiplayer(app: Express, httpServer: http.Server): () => Promise<void> {
  app.use('/api/auth', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.post('/api/auth/register', async (req, res) => {
    if (!isSqlConfigured()) {
      res.status(503).json({ error: 'Banco de dados SQL não configurado.' });
      return;
    }
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawDisplay = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';

    if (!USERNAME_RE.test(rawUsername)) {
      res.status(400).json({ error: 'Usuário deve ter de 3 a 24 caracteres (letras, números, _, . ou -).' });
      return;
    }
    if (password.length < 3 || password.length > 100) {
      res.status(400).json({ error: 'Senha deve ter pelo menos 3 caracteres.' });
      return;
    }

    const username = rawUsername.toLowerCase();
    const displayName = (rawDisplay || rawUsername).slice(0, 24);
    const defaultSkin = createDefaultSkin();

    try {
      const existing = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(eq(accounts.username, username))
        .limit(1);
      if (existing[0]) {
        res.status(409).json({ error: 'Este nome de usuário já está em uso. Tente entrar!' });
        return;
      }

      const [created] = await db
        .insert(accounts)
        .values({
          username,
          displayName,
          passwordHash: hashPassword(password),
          skinId: defaultSkin.skinId,
          skinColors: defaultSkin.colors as DbSkinColors,
          skinImageUrl: '',
        })
        .returning();

      const token = await createSessionForAccount(created.id);
      res.status(201).json({
        token,
        account: toAccountProfile(created),
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Não foi possível criar a conta agora.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    if (!isSqlConfigured()) {
      res.status(503).json({ error: 'Banco de dados SQL não configurado.' });
      return;
    }
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawUsername || !password) {
      res.status(400).json({ error: 'Informe usuário e senha.' });
      return;
    }

    try {
      const rows = await db
        .select()
        .from(accounts)
        .where(eq(accounts.username, rawUsername))
        .limit(1);
      const found = rows[0];
      if (!found || !found.passwordHash || !verifyPassword(password, found.passwordHash)) {
        res.status(401).json({ error: 'Usuário ou senha incorretos.' });
        return;
      }

      const token = await createSessionForAccount(found.id);
      res.json({
        token,
        account: toAccountProfile(found),
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Não foi possível entrar agora.' });
    }
  });

  app.post('/api/auth/google', async (req, res) => {
    if (!isSqlConfigured()) {
      res.status(503).json({ error: 'Banco de dados SQL não configurado.' });
      return;
    }
    const idToken = getBearerToken(req);
    if (!idToken) {
      res.status(401).json({ error: 'Token Google ausente.' });
      return;
    }

    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      const uid = decoded.uid;
      const email = decoded.email ?? '';
      const rawName = (decoded.name || email.split('@')[0] || 'Jogador').replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 18) || 'jogador';

      await db
        .insert(users)
        .values({ uid, email })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email },
        });

      const existing = await db
        .select()
        .from(accounts)
        .where(eq(accounts.firebaseUid, uid))
        .limit(1);

      let acc = existing[0];
      if (!acc) {
        const suffix = crypto.randomBytes(2).toString('hex');
        const uniqueUsername = `${rawName.toLowerCase()}_${suffix}`.slice(0, 24);
        const defaultSkin = createDefaultSkin();
        const [created] = await db
          .insert(accounts)
          .values({
            username: uniqueUsername,
            displayName: (decoded.name || rawName).slice(0, 24),
            passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
            firebaseUid: uid,
            skinId: defaultSkin.skinId,
            skinColors: defaultSkin.colors as DbSkinColors,
            skinImageUrl: '',
          })
          .returning();
        acc = created;
      }

      const token = await createSessionForAccount(acc.id);
      res.json({
        token,
        account: toAccountProfile(acc),
      });
    } catch (err) {
      console.error('Google auth sync error:', err);
      res.status(401).json({ error: 'Falha ao validar login Google.' });
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    try {
      const token = getBearerToken(req);
      if (token && isSqlConfigured()) {
        await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
      }
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });

  app.get('/api/auth/me', requireAccount, async (req: AuthedRequest, res) => {
    res.json({ account: toAccountProfile(req.account!) });
  });

  app.patch('/api/auth/skin', requireAccount, async (req: AuthedRequest, res) => {
    const acc = req.account!;
    const rawDisplay = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : acc.displayName;
    const displayName = (rawDisplay || acc.displayName).slice(0, 24);
    const skin = sanitizeSkinPayload(req.body?.skin);

    try {
      const [updated] = await db
        .update(accounts)
        .set({
          displayName,
          skinId: skin.skinId,
          skinColors: skin.colors as DbSkinColors,
          skinImageUrl: skin.imageUrl ?? '',
          updatedAt: new Date(),
        })
        .where(eq(accounts.id, acc.id))
        .returning();

      res.json({ account: toAccountProfile(updated) });
    } catch (err) {
      console.error('Skin update error:', err);
      res.status(500).json({ error: 'Não foi possível salvar a skin.' });
    }
  });

  app.get('/api/worlds', optionalAuth, async (req: AuthedRequest, res) => {
    if (!isSqlConfigured()) {
      res.status(503).json({ error: 'Banco de dados SQL não configurado.', worlds: [] });
      return;
    }

    try {
      const whereClause = req.account
        ? or(eq(worlds.isPublic, true), eq(worlds.ownerAccountId, req.account.id))
        : eq(worlds.isPublic, true);

      const rows = await db
        .select({
          id: worlds.id,
          code: worlds.code,
          ownerAccountId: worlds.ownerAccountId,
          ownerUsername: worlds.ownerUsername,
          name: worlds.name,
          description: worlds.description,
          isPublic: worlds.isPublic,
          timeOfDay: worlds.timeOfDay,
          previewImage: worlds.previewImage,
          modifiedCount: worlds.modifiedCount,
          furnitureCount: worlds.furnitureCount,
          updatedAt: worlds.updatedAt,
        })
        .from(worlds)
        .where(whereClause)
        .orderBy(desc(worlds.updatedAt))
        .limit(60);

      const mapped = rows
        .map((r) => ({
          ...r,
          timeOfDay: sanitizeTimeOfDay(r.timeOfDay),
          onlineCount: rooms.get(r.id)?.clients.size ?? 0,
          updatedAt: r.updatedAt.toISOString(),
        }))
        .sort((a, b) => {
          if (b.onlineCount !== a.onlineCount) return b.onlineCount - a.onlineCount;
          return b.updatedAt.localeCompare(a.updatedAt);
        });

      res.json({ worlds: mapped });
    } catch (err) {
      console.error('List worlds error:', err);
      res.status(500).json({ error: 'Erro ao carregar mundos.', worlds: [] });
    }
  });

  app.get('/api/worlds/code/:code', optionalAuth, async (req, res) => {
    if (!isSqlConfigured()) {
      res.status(503).json({ error: 'Banco de dados SQL não configurado.' });
      return;
    }
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!CODE_RE.test(code)) {
      res.status(400).json({ error: 'Código inválido.' });
      return;
    }

    try {
      const rows = await db
        .select({
          id: worlds.id,
          code: worlds.code,
          ownerAccountId: worlds.ownerAccountId,
          ownerUsername: worlds.ownerUsername,
          name: worlds.name,
          description: worlds.description,
          isPublic: worlds.isPublic,
          timeOfDay: worlds.timeOfDay,
          previewImage: worlds.previewImage,
          modifiedCount: worlds.modifiedCount,
          furnitureCount: worlds.furnitureCount,
          updatedAt: worlds.updatedAt,
        })
        .from(worlds)
        .where(eq(worlds.code, code))
        .limit(1);

      const found = rows[0];
      if (!found) {
        res.status(404).json({ error: 'Nenhum mundo encontrado com este código.' });
        return;
      }

      res.json({
        world: {
          ...found,
          timeOfDay: sanitizeTimeOfDay(found.timeOfDay),
          onlineCount: rooms.get(found.id)?.clients.size ?? 0,
          updatedAt: found.updatedAt.toISOString(),
        },
      });
    } catch (err) {
      console.error('Find world by code error:', err);
      res.status(500).json({ error: 'Erro ao buscar mundo pelo código.' });
    }
  });

  app.post('/api/worlds', requireAccount, async (req: AuthedRequest, res) => {
    const acc = req.account!;
    const name = (typeof req.body?.name === 'string' ? req.body.name.trim() : '').slice(0, 48);
    if (!name) {
      res.status(400).json({ error: 'Informe um nome para o mundo.' });
      return;
    }

    const description = (typeof req.body?.description === 'string' ? req.body.description.trim() : '').slice(0, 140);
    const isPublic = req.body?.isPublic !== false;
    const timeOfDay = sanitizeTimeOfDay(req.body?.timeOfDay);
    const previewImage = sanitizePreviewImage(req.body?.previewImage);
    const worldData = sanitizeWorldData(req.body?.worldData);
    const serializedLen = Buffer.byteLength(JSON.stringify(worldData), 'utf8');
    if (serializedLen > MAX_WORLD_JSON_BYTES) {
      res.status(413).json({ error: 'O tamanho do mundo excede o limite de salvamento.' });
      return;
    }

    const deltas = worldData.world.deltas;
    const modifiedCount =
      typeof req.body?.modifiedCount === 'number' && Number.isFinite(req.body.modifiedCount)
        ? Math.max(0, Math.floor(req.body.modifiedCount))
        : deltas && typeof deltas === 'object'
        ? Object.keys(deltas).length
        : 0;
    const placed = (worldData.furniture as { placed?: unknown }).placed;
    const furnitureCount =
      typeof req.body?.furnitureCount === 'number' && Number.isFinite(req.body.furnitureCount)
        ? Math.max(0, Math.floor(req.body.furnitureCount))
        : Array.isArray(placed)
        ? placed.length
        : 0;

    try {
      let created: typeof worlds.$inferSelect | null = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        const id = crypto.randomUUID();
        const code = generateInviteCode();
        try {
          const [row] = await db
            .insert(worlds)
            .values({
              id,
              code,
              ownerAccountId: acc.id,
              ownerUsername: acc.username,
              name,
              description,
              isPublic,
              timeOfDay,
              previewImage,
              worldData,
              modifiedCount,
              furnitureCount,
            })
            .returning();
          created = row;
          break;
        } catch {
          // Retry code collision
        }
      }
      if (!created) {
        res.status(500).json({ error: 'Não foi possível gerar um código único para o mundo.' });
        return;
      }

      res.status(201).json({
        world: {
          id: created.id,
          code: created.code,
          ownerAccountId: created.ownerAccountId,
          ownerUsername: created.ownerUsername,
          name: created.name,
          description: created.description,
          isPublic: created.isPublic,
          timeOfDay: sanitizeTimeOfDay(created.timeOfDay),
          previewImage: created.previewImage,
          modifiedCount: created.modifiedCount,
          furnitureCount: created.furnitureCount,
          onlineCount: 0,
          updatedAt: created.updatedAt.toISOString(),
        },
      });
    } catch (err) {
      console.error('Create world error:', err);
      res.status(500).json({ error: 'Erro ao criar mundo.' });
    }
  });

  app.get('/api/worlds/:id', optionalAuth, async (req: AuthedRequest, res) => {
    if (!isSqlConfigured()) {
      res.status(503).json({ error: 'Banco de dados SQL não configurado.' });
      return;
    }
    const worldId = String(req.params.id || '').trim();
    if (!worldId) {
      res.status(400).json({ error: 'Mundo inválido.' });
      return;
    }

    try {
      const rows = await db
        .select()
        .from(worlds)
        .where(eq(worlds.id, worldId))
        .limit(1);
      const found = rows[0];
      if (!found) {
        res.status(404).json({ error: 'Mundo não encontrado.' });
        return;
      }

      // If world is private, require owner or invite code query match
      const suppliedCode = typeof req.query.code === 'string' ? req.query.code.trim().toUpperCase() : '';
      const isOwner = req.account?.id === found.ownerAccountId;
      if (!found.isPublic && !isOwner && suppliedCode !== found.code) {
        res.status(403).json({ error: 'Este mundo é privado. Use o código de convite.' });
        return;
      }

      const activeRoom = rooms.get(found.id);
      if (activeRoom && activeRoom.dirty) {
        await flushRoomToDb(activeRoom);
      }

      const msgs = await db
        .select({
          id: worldMessages.id,
          senderName: worldMessages.senderName,
          senderSkinId: worldMessages.senderSkinId,
          message: worldMessages.message,
          createdAt: worldMessages.createdAt,
        })
        .from(worldMessages)
        .where(eq(worldMessages.worldId, found.id))
        .orderBy(desc(worldMessages.id))
        .limit(35);

      const refreshed = await db
        .select()
        .from(worlds)
        .where(eq(worlds.id, found.id))
        .limit(1);
      const target = refreshed[0] ?? found;

      res.json({
        world: {
          id: target.id,
          code: target.code,
          ownerAccountId: target.ownerAccountId,
          ownerUsername: target.ownerUsername,
          name: target.name,
          description: target.description,
          isPublic: target.isPublic,
          timeOfDay: sanitizeTimeOfDay(target.timeOfDay),
          previewImage: target.previewImage,
          modifiedCount: target.modifiedCount,
          furnitureCount: target.furnitureCount,
          onlineCount: activeRoom?.clients.size ?? 0,
          updatedAt: target.updatedAt.toISOString(),
          worldData: sanitizeWorldData(target.worldData),
          messages: msgs.reverse().map((m) => ({
            id: m.id,
            senderName: m.senderName,
            senderSkinId: m.senderSkinId,
            message: m.message,
            createdAt: m.createdAt.toISOString(),
          })),
        },
      });
    } catch (err) {
      console.error('Get world error:', err);
      res.status(500).json({ error: 'Erro ao carregar mundo.' });
    }
  });

  app.put('/api/worlds/:id', requireAccount, async (req: AuthedRequest, res) => {
    const acc = req.account!;
    const worldId = String(req.params.id || '').trim();

    try {
      const existing = await db
        .select({ id: worlds.id, ownerAccountId: worlds.ownerAccountId, isPublic: worlds.isPublic })
        .from(worlds)
        .where(eq(worlds.id, worldId))
        .limit(1);
      const found = existing[0];
      if (!found) {
        res.status(404).json({ error: 'Mundo não encontrado.' });
        return;
      }
      if (found.ownerAccountId !== acc.id && !found.isPublic) {
        res.status(403).json({ error: 'Sem permissão para salvar neste mundo.' });
        return;
      }

      const patch: Partial<typeof worlds.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (found.ownerAccountId === acc.id) {
        if (typeof req.body?.name === 'string' && req.body.name.trim()) {
          patch.name = req.body.name.trim().slice(0, 48);
        }
        if (typeof req.body?.description === 'string') {
          patch.description = req.body.description.trim().slice(0, 140);
        }
        if (typeof req.body?.isPublic === 'boolean') {
          patch.isPublic = req.body.isPublic;
        }
      }
      if (req.body?.timeOfDay !== undefined) {
        patch.timeOfDay = sanitizeTimeOfDay(req.body.timeOfDay);
      }
      if (req.body?.previewImage !== undefined) {
        patch.previewImage = sanitizePreviewImage(req.body.previewImage);
      }
      if (req.body?.worldData !== undefined) {
        const sanitized = sanitizeWorldData(req.body.worldData);
        if (Buffer.byteLength(JSON.stringify(sanitized), 'utf8') > MAX_WORLD_JSON_BYTES) {
          res.status(413).json({ error: 'Tamanho do mundo excedeu o limite.' });
          return;
        }
        patch.worldData = sanitized;
        const deltas = sanitized.world.deltas;
        patch.modifiedCount =
          typeof req.body?.modifiedCount === 'number'
            ? Math.max(0, Math.floor(req.body.modifiedCount))
            : deltas && typeof deltas === 'object'
            ? Object.keys(deltas).length
            : 0;
        const placed = (sanitized.furniture as { placed?: unknown }).placed;
        patch.furnitureCount =
          typeof req.body?.furnitureCount === 'number'
            ? Math.max(0, Math.floor(req.body.furnitureCount))
            : Array.isArray(placed)
            ? placed.length
            : 0;
      }

      const [updated] = await db
        .update(worlds)
        .set(patch)
        .where(eq(worlds.id, worldId))
        .returning();

      res.json({
        world: {
          id: updated.id,
          code: updated.code,
          ownerAccountId: updated.ownerAccountId,
          ownerUsername: updated.ownerUsername,
          name: updated.name,
          description: updated.description,
          isPublic: updated.isPublic,
          timeOfDay: sanitizeTimeOfDay(updated.timeOfDay),
          previewImage: updated.previewImage,
          modifiedCount: updated.modifiedCount,
          furnitureCount: updated.furnitureCount,
          onlineCount: rooms.get(updated.id)?.clients.size ?? 0,
          updatedAt: updated.updatedAt.toISOString(),
        },
      });
    } catch (err) {
      console.error('Update world error:', err);
      res.status(500).json({ error: 'Erro ao salvar mundo.' });
    }
  });

  app.delete('/api/worlds/:id', requireAccount, async (req: AuthedRequest, res) => {
    const acc = req.account!;
    const worldId = String(req.params.id || '').trim();

    try {
      const existing = await db
        .select({ ownerAccountId: worlds.ownerAccountId })
        .from(worlds)
        .where(eq(worlds.id, worldId))
        .limit(1);
      if (!existing[0]) {
        res.status(404).json({ error: 'Mundo não encontrado.' });
        return;
      }
      if (existing[0].ownerAccountId !== acc.id) {
        res.status(403).json({ error: 'Somente o dono pode excluir este mundo.' });
        return;
      }

      const room = rooms.get(worldId);
      if (room) {
        if (room.saveTimer) clearTimeout(room.saveTimer);
        for (const client of room.clients.values()) {
          sendWs(client.ws, { type: 'error', message: 'O dono excluiu este mundo.' });
          client.ws.close();
        }
        rooms.delete(worldId);
      }

      await db.delete(worlds).where(eq(worlds.id, worldId));
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete world error:', err);
      res.status(500).json({ error: 'Erro ao excluir mundo.' });
    }
  });

  // WebSocket Server mounted on /ws/multiplayer so it never collides with Vite HMR WS
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2 * 1024 * 1024 });

  httpServer.on('upgrade', (req, socket, head) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath !== '/ws/multiplayer') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    let activeClient: LiveClient | null = null;

    const detachClient = () => {
      if (!activeClient) return;
      const client = activeClient;
      activeClient = null;
      const room = rooms.get(client.worldId);
      if (!room) return;
      room.clients.delete(client.id);
      broadcastRoom(room, { type: 'player:leave', playerId: client.id });
      if (room.clients.size === 0) {
        if (room.dirty) {
          void flushRoomToDb(room).finally(() => {
            if (rooms.get(room.worldId)?.clients.size === 0) {
              rooms.delete(room.worldId);
            }
          });
        } else {
          rooms.delete(room.worldId);
        }
      }
    };

    ws.on('message', async (rawData) => {
      let msg: ClientWsMessage;
      try {
        msg = JSON.parse(String(rawData)) as ClientWsMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'ping') {
        sendWs(ws, {
          type: 'pong',
          clientTs: typeof msg.clientTs === 'number' ? msg.clientTs : Date.now(),
          serverTs: Date.now(),
        });
        return;
      }

      if (msg.type === 'room:join') {
        detachClient();
        if (!isSqlConfigured()) {
          sendWs(ws, { type: 'error', message: 'Banco SQL indisponível para modo online.' });
          return;
        }
        const worldId = typeof msg.worldId === 'string' ? msg.worldId.trim() : '';
        if (!worldId) {
          sendWs(ws, { type: 'error', message: 'Mundo inválido.' });
          return;
        }

        try {
          const rows = await db
            .select()
            .from(worlds)
            .where(eq(worlds.id, worldId))
            .limit(1);
          const worldRow = rows[0];
          if (!worldRow) {
            sendWs(ws, { type: 'error', message: 'Mundo não encontrado.' });
            return;
          }

          const acc = await resolveAccountFromToken(msg.token);
          const suppliedCode = typeof msg.worldCode === 'string' ? msg.worldCode.trim().toUpperCase() : '';
          const isOwner = acc !== null && acc.id === worldRow.ownerAccountId;
          if (!worldRow.isPublic && !isOwner && suppliedCode !== worldRow.code) {
            sendWs(ws, { type: 'error', message: 'Este mundo é privado. Use o código de convite.' });
            return;
          }
          const playerId = crypto.randomUUID();
          const username = acc?.username ?? `guest_${playerId.slice(0, 4)}`;
          const displayName = (acc?.displayName ?? (typeof msg.guestName === 'string' ? msg.guestName.trim() : '') ?? 'Jogador').slice(0, 24) || 'Jogador';
          const skin = sanitizeSkinPayload(msg.skin);

          let room = rooms.get(worldRow.id);
          if (!room) {
            room = {
              worldId: worldRow.id,
              worldCode: worldRow.code,
              worldName: worldRow.name,
              timeOfDay: sanitizeTimeOfDay(worldRow.timeOfDay),
              clients: new Map(),
              pendingVoxels: new Map(),
              latestFurniture: null,
              saveTimer: null,
              dirty: false,
            };
            rooms.set(worldRow.id, room);
          }

          const motion = msg.motion ?? { x: 0, y: 6, z: 0, yaw: 0, pitch: 0, flying: false, heldBlockId: 0, swingSeq: 0 };
          const state: RemotePlayerState = {
            playerId,
            username,
            displayName,
            x: Number.isFinite(motion.x) ? motion.x : 0,
            y: Number.isFinite(motion.y) ? motion.y : 6,
            z: Number.isFinite(motion.z) ? motion.z : 0,
            yaw: Number.isFinite(motion.yaw) ? motion.yaw : 0,
            pitch: Number.isFinite(motion.pitch) ? motion.pitch : 0,
            flying: Boolean(motion.flying),
            heldBlockId: Number.isFinite(motion.heldBlockId) ? motion.heldBlockId : 0,
            swingSeq: Number.isFinite(motion.swingSeq) ? motion.swingSeq : 0,
            skin,
            updatedAt: Date.now(),
          };

          const client: LiveClient = {
            id: playerId,
            ws,
            worldId: worldRow.id,
            accountId: acc?.id ?? null,
            state,
          };
          activeClient = client;

          const existingPlayers = Array.from(room.clients.values()).map((c) => c.state);
          room.clients.set(playerId, client);

          const msgs = await db
            .select({
              id: worldMessages.id,
              senderName: worldMessages.senderName,
              senderSkinId: worldMessages.senderSkinId,
              message: worldMessages.message,
              createdAt: worldMessages.createdAt,
            })
            .from(worldMessages)
            .where(eq(worldMessages.worldId, worldRow.id))
            .orderBy(desc(worldMessages.id))
            .limit(35);

          sendWs(ws, {
            type: 'room:joined',
            selfId: playerId,
            worldId: worldRow.id,
            worldCode: worldRow.code,
            worldName: worldRow.name,
            timeOfDay: room.timeOfDay,
            players: existingPlayers,
            messages: msgs.reverse().map((m) => ({
              id: m.id,
              senderName: m.senderName,
              senderSkinId: m.senderSkinId,
              message: m.message,
              createdAt: m.createdAt.toISOString(),
            })),
          });

          broadcastRoom(room, { type: 'player:join', player: state }, playerId);
        } catch (err) {
          console.error('WS room:join error:', err);
          sendWs(ws, { type: 'error', message: 'Erro ao entrar no mundo online.' });
        }
        return;
      }

      if (!activeClient) return;
      const room = rooms.get(activeClient.worldId);
      if (!room) return;

      if (msg.type === 'player:move') {
        const s = activeClient.state;
        if (Number.isFinite(msg.x)) s.x = msg.x;
        if (Number.isFinite(msg.y)) s.y = msg.y;
        if (Number.isFinite(msg.z)) s.z = msg.z;
        if (Number.isFinite(msg.yaw)) s.yaw = msg.yaw;
        if (Number.isFinite(msg.pitch)) s.pitch = msg.pitch;
        s.flying = Boolean(msg.flying);
        if (Number.isFinite(msg.heldBlockId)) s.heldBlockId = msg.heldBlockId;
        if (Number.isFinite(msg.swingSeq)) s.swingSeq = msg.swingSeq;
        s.updatedAt = Date.now();

        broadcastRoom(
          room,
          {
            type: 'player:move',
            playerId: activeClient.id,
            x: s.x,
            y: s.y,
            z: s.z,
            yaw: s.yaw,
            pitch: s.pitch,
            flying: s.flying,
            heldBlockId: s.heldBlockId,
            swingSeq: s.swingSeq,
            t: typeof msg.t === 'number' ? msg.t : Date.now(),
          },
          activeClient.id
        );
        return;
      }

      if (msg.type === 'player:skin') {
        activeClient.state.displayName = String(msg.displayName || activeClient.state.displayName).trim().slice(0, 24) || activeClient.state.displayName;
        activeClient.state.skin = sanitizeSkinPayload(msg.skin);
        broadcastRoom(
          room,
          {
            type: 'player:skin',
            playerId: activeClient.id,
            displayName: activeClient.state.displayName,
            skin: activeClient.state.skin,
          },
          activeClient.id
        );
        return;
      }

      if (msg.type === 'world:delta') {
        const voxels = Array.isArray(msg.voxels) ? msg.voxels.slice(0, 250) : [];
        const furniture = msg.furniture && typeof msg.furniture === 'object' ? msg.furniture : undefined;
        if (voxels.length === 0 && !furniture) return;

        for (const v of voxels) {
          if (v && typeof v === 'object') {
            const key = `${Number(v.wx)},${Number(v.wy)},${Number(v.wz)}`;
            room.pendingVoxels.set(key, v as unknown as Record<string, unknown>);
          }
        }
        if (furniture) {
          room.latestFurniture = furniture as unknown as Record<string, unknown>;
        }
        scheduleRoomFlush(room);

        broadcastRoom(
          room,
          {
            type: 'world:delta',
            fromId: activeClient.id,
            voxels,
            ...(furniture ? { furniture } : {}),
          },
          activeClient.id
        );
        return;
      }

      if (msg.type === 'world:time') {
        const tod = sanitizeTimeOfDay(msg.timeOfDay);
        room.timeOfDay = tod;
        scheduleRoomFlush(room);
        broadcastRoom(room, { type: 'world:time', fromId: activeClient.id, timeOfDay: tod }, activeClient.id);
        return;
      }

      if (msg.type === 'vehicle:update' && msg.vehicle && typeof msg.vehicle.id === 'string') {
        const v = msg.vehicle;
        const safeSeats: [string | null, string | null, string | null] = [
          typeof v.seats?.[0] === 'string' ? (v.seats[0] === 'local' ? activeClient.id : v.seats[0]) : null,
          typeof v.seats?.[1] === 'string' ? (v.seats[1] === 'local' ? activeClient.id : v.seats[1]) : null,
          typeof v.seats?.[2] === 'string' ? (v.seats[2] === 'local' ? activeClient.id : v.seats[2]) : null,
        ];
        broadcastRoom(
          room,
          {
            type: 'vehicle:update',
            fromId: activeClient.id,
            vehicle: {
              id: String(v.id).slice(0, 48),
              x: Number(v.x) || 0,
              y: Number(v.y) || 6,
              z: Number(v.z) || 0,
              yaw: Number(v.yaw) || 0,
              speed: Number(v.speed) || 0,
              steer: Number(v.steer) || 0,
              seats: safeSeats,
              t: Date.now(),
            },
          },
          activeClient.id
        );
        return;
      }

      if (msg.type === 'voice:offer' && typeof msg.toId === 'string' && msg.sdp) {
        const target = room.clients.get(msg.toId);
        if (target && target.ws.readyState === WebSocket.OPEN) {
          sendWs(target.ws, {
            type: 'voice:offer',
            fromId: activeClient.id,
            sdp: msg.sdp,
            directCall: Boolean(msg.directCall),
          });
        }
        return;
      }

      if (msg.type === 'voice:answer' && typeof msg.toId === 'string' && msg.sdp) {
        const target = room.clients.get(msg.toId);
        if (target && target.ws.readyState === WebSocket.OPEN) {
          sendWs(target.ws, {
            type: 'voice:answer',
            fromId: activeClient.id,
            sdp: msg.sdp,
          });
        }
        return;
      }

      if (msg.type === 'voice:ice' && typeof msg.toId === 'string' && msg.candidate) {
        const target = room.clients.get(msg.toId);
        if (target && target.ws.readyState === WebSocket.OPEN) {
          sendWs(target.ws, {
            type: 'voice:ice',
            fromId: activeClient.id,
            candidate: msg.candidate,
          });
        }
        return;
      }

      if (msg.type === 'voice:state') {
        broadcastRoom(
          room,
          {
            type: 'voice:state',
            fromId: activeClient.id,
            muted: Boolean(msg.muted),
            speaking: Boolean(msg.speaking),
            inCallWith: typeof msg.inCallWith === 'string' ? msg.inCallWith : null,
          },
          activeClient.id
        );
        return;
      }

      if (msg.type === 'economy:pix_notify' && typeof msg.toNick === 'string' && Number(msg.amount) > 0) {
        const amount = Math.min(1_000_000, Math.max(0.01, Number(msg.amount)));
        broadcastRoom(
          room,
          {
            type: 'economy:pix_received',
            fromNick: String(msg.fromNick || activeClient.state.username).slice(0, 24),
            fromBank: String(msg.fromBank || 'nubank').slice(0, 16),
            toNick: String(msg.toNick).slice(0, 24).toLowerCase(),
            toBank: String(msg.toBank || 'nubank').slice(0, 16),
            amount,
            description: String(msg.description || 'Transferência PIX').slice(0, 120),
            txId: String(msg.txId || `${Date.now()}`).slice(0, 48),
          },
          activeClient.id
        );
        return;
      }

      if (msg.type === 'whatsapp:send' && msg.msg && typeof msg.msg.text === 'string') {
        const text = msg.msg.text.trim().slice(0, 500);
        if (!text) return;
        const safeMsg = {
          id: String(msg.msg.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 64),
          roomId: String(msg.msg.roomId || 'global').slice(0, 120),
          senderUid: String(msg.msg.senderUid || activeClient.id).slice(0, 128),
          senderName: String(msg.msg.senderName || activeClient.state.displayName).slice(0, 32),
          senderNick: String(msg.msg.senderNick || activeClient.state.username).slice(0, 24),
          text,
          msgType: (['text', 'pix', 'video', 'call'].includes(msg.msg.msgType) ? msg.msg.msgType : 'text') as
            | 'text'
            | 'pix'
            | 'video'
            | 'call',
          metaLabel: typeof msg.msg.metaLabel === 'string' ? msg.msg.metaLabel.slice(0, 120) : undefined,
          createdAt: new Date().toISOString(),
        };
        broadcastRoom(room, { type: 'whatsapp:message', msg: safeMsg }, activeClient.id);
        return;
      }

      if (msg.type === 'chat:send') {
        const text = typeof msg.message === 'string' ? msg.message.trim().slice(0, 220) : '';
        if (!text) return;
        const payload: ChatMessageItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderName: activeClient.state.displayName,
          senderSkinId: activeClient.state.skin.skinId,
          message: text,
          createdAt: new Date().toISOString(),
        };
        broadcastRoom(room, { type: 'chat:message', msg: payload });

        if (isSqlConfigured()) {
          try {
            await db.insert(worldMessages).values({
              worldId: room.worldId,
              senderName: payload.senderName,
              senderSkinId: payload.senderSkinId,
              message: payload.message,
            });
          } catch (err) {
            console.error('Chat persist error:', err);
          }
        }
      }
    });

    ws.on('close', detachClient);
    ws.on('error', detachClient);
  });

  return async () => {
    const flushJobs: Promise<void>[] = [];
    for (const room of rooms.values()) {
      if (room.saveTimer) {
        clearTimeout(room.saveTimer);
        room.saveTimer = null;
      }
      if (room.dirty) {
        flushJobs.push(flushRoomToDb(room));
      }
    }
    await Promise.allSettled(flushJobs);
    wss.close();
  };
}
