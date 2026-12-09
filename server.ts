import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLATFORM_FEATURES } from './src/data/platformRegistry.ts';
import {
  WORLD_CATALOG_MAP,
  WORLD_ENVIRONMENT_PRESETS,
  normalizeOwnerKey,
} from './src/data/worldPresets.ts';
import type {
  PersonalWorldState,
  WorldCatalogId,
  WorldEnvironmentPresetId,
  WorldLayoutSnapshot,
  WorldLightingMood,
  WorldPlacedItem,
} from './src/types/world.ts';
import type { UserAuthorizedSnapshot } from './src/server/aetherTools.ts';
import {
  AETHER_MODEL,
  GeminiServiceError,
  classifyGeminiError,
  isGeminiConfigured,
  runAetherAgent,
  streamAetherAgent,
  type PetChatHistoryItem,
} from './src/server/gemini.ts';
import {
  clearUserPetMemories,
  createUserPetMemory,
  deleteUserBuilding,
  deleteUserGame,
  deleteUserPetMemory,
  getUserAiPet,
  getUserAvatar,
  getUserMysteryProgress,
  getUserWorldProgress,
  issueSessionToken,
  listUserBuildings,
  listUserGames,
  listUserPetMemories,
  saveUserAiPet,
  saveUserAvatar,
  saveUserBuilding,
  saveUserGame,
  saveUserMysteryProgress,
  saveUserWorldProgress,
  updateUserPetMemory,
  verifyBearerSession,
} from './src/server/characterStore.ts';
import {
  continueStoryChapter,
  enhanceCreativePrompt,
  generateFullStory,
  generateNpcReply,
  generatePlayableGameSpec,
  generateWorldMystery,
  getStudioProviderStatus,
  rewriteStorySection,
  runImageProvider,
  runVideoProvider,
} from './src/server/studios.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3000 : 3000;
const RATE_LIMIT_MAX = 45;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_MESSAGE_CHARS = 2000;
const MAX_HISTORY_TURNS = 10;

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function inspectRateLimit(clientKey: string, consume: boolean) {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  if (rateBuckets.size > 500) {
    for (const [key, bucket] of rateBuckets.entries()) {
      const fresh = bucket.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) rateBuckets.delete(key);
      else bucket.timestamps = fresh;
    }
  }

  const bucket = rateBuckets.get(clientKey) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  const allowed = bucket.timestamps.length < RATE_LIMIT_MAX;
  if (consume && allowed) {
    bucket.timestamps.push(now);
  }
  rateBuckets.set(clientKey, bucket);

  const remaining = Math.max(0, RATE_LIMIT_MAX - bucket.timestamps.length);
  const oldest = bucket.timestamps[0] ?? now;
  const resetAt = new Date(oldest + RATE_LIMIT_WINDOW_MS).toISOString();
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000)
  );

  return {
    allowed,
    limit: RATE_LIMIT_MAX,
    remaining,
    windowSeconds: RATE_LIMIT_WINDOW_MS / 1000,
    resetAt,
    retryAfterSeconds,
  };
}

function sanitizeShortText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function sanitizeSnapshot(raw: unknown): UserAuthorizedSnapshot {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawProfile =
    obj.profile && typeof obj.profile === 'object'
      ? (obj.profile as Record<string, unknown>)
      : {};
  const rawNotifs = Array.isArray(obj.notifications) ? obj.notifications.slice(0, 15) : [];
  const rawSaved =
    obj.savedSummary && typeof obj.savedSummary === 'object'
      ? (obj.savedSummary as Record<string, unknown>)
      : {};

  const mapList = <T extends Record<string, string>>(
    list: unknown,
    fields: (keyof T)[]
  ): T[] => {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 20).map((item) => {
      const rec = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
      const out: Record<string, string> = {};
      for (const f of fields) {
        out[f as string] = sanitizeShortText(rec[f as string], '', 80);
      }
      return out as T;
    });
  };

  return {
    profile: {
      displayName: sanitizeShortText(rawProfile.displayName, 'Explorer', 60),
      username: sanitizeShortText(rawProfile.username, 'explorer', 40),
      bio: sanitizeShortText(rawProfile.bio, '', 240),
      location: sanitizeShortText(rawProfile.location, '', 60),
      followers: Math.max(0, Number(rawProfile.followers) || 0),
      following: Math.max(0, Number(rawProfile.following) || 0),
      publicProfile: rawProfile.publicProfile !== false,
    },
    notifications: rawNotifs.map((n) => {
      const rec = n && typeof n === 'object' ? (n as Record<string, unknown>) : {};
      return {
        id: sanitizeShortText(rec.id, 'notif', 40),
        title: sanitizeShortText(rec.title, 'Notification', 80),
        detail: sanitizeShortText(rec.detail, '', 160),
        timestamp: sanitizeShortText(rec.timestamp, '', 32),
        read: Boolean(rec.read),
      };
    }),
    savedSummary: {
      bookmarkedPosts: mapList(rawSaved.bookmarkedPosts, ['id', 'title', 'category']),
      stories: mapList(rawSaved.stories, ['id', 'title', 'genre']),
      games: mapList(rawSaved.games, ['id', 'title', 'genre']),
      images: mapList(rawSaved.images, ['id', 'title']),
      draftsCount: Math.max(0, Number(rawSaved.draftsCount) || 0),
    },
  };
}

function parseChatPayload(body: Record<string, unknown> | undefined) {
  if (!body || typeof body !== 'object') {
    return { error: 'Request body must be a JSON object.', code: 'INVALID_REQUEST' };
  }

  const rawMessage = body.message;
  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return { error: 'Please enter a message before sending.', code: 'EMPTY_MESSAGE' };
  }

  const message = rawMessage.trim();
  if (message.length > MAX_MESSAGE_CHARS) {
    return {
      error: `Messages must be ${MAX_MESSAGE_CHARS} characters or fewer.`,
      code: 'MESSAGE_TOO_LONG',
    };
  }

  const history: PetChatHistoryItem[] = [];
  if (Array.isArray(body.history)) {
    const sliced = body.history.slice(-MAX_HISTORY_TURNS);
    for (const item of sliced) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      const sender = entry.sender === 'user' || entry.sender === 'pet' ? entry.sender : null;
      const text = typeof entry.text === 'string' ? entry.text.trim() : '';
      if (sender && text) {
        history.push({ sender, text: text.slice(0, MAX_MESSAGE_CHARS) });
      }
    }
  }

  const rawPet = (body.pet && typeof body.pet === 'object'
    ? body.pet
    : {}) as Record<string, unknown>;
  const rawMemories = Array.isArray(rawPet.memories) ? rawPet.memories : [];
  const memories = rawMemories
    .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
    .slice(0, 6)
    .map((m) => m.trim().slice(0, 220));

  const petContext = {
    name: sanitizeShortText(rawPet.name, 'Aether', 40),
    species: sanitizeShortText(rawPet.species, '', 48) || undefined,
    personality: sanitizeShortText(rawPet.personality, 'Intelligent', 60),
    mood: sanitizeShortText(rawPet.mood, 'curious', 24),
    bio: sanitizeShortText(rawPet.bio, '', 280),
    userName: sanitizeShortText(rawPet.userName, '', 60) || undefined,
    avatarName: sanitizeShortText(rawPet.avatarName, '', 60) || undefined,
    memories,
  };

  const snapshot = sanitizeSnapshot(body.snapshot);
  return { message, history, petContext, snapshot };
}

// --- Per-User Personal 3D World Persistence (Validated Local JSON Store) ---
const WORLD_DATA_DIR = path.resolve(__dirname, '.zynora-data');
const WORLD_DATA_FILE = path.join(WORLD_DATA_DIR, 'worlds.json');
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_LIGHTING_MOODS: WorldLightingMood[] = ['balanced', 'bright', 'cozy', 'neon'];
const MAX_PLACED_ITEMS = 40;
const MAX_SAVED_LAYOUTS = 12;
const WORLD_COORD_LIMIT = 15.8;

function clampCoord(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(-WORLD_COORD_LIMIT, Math.min(WORLD_COORD_LIMIT, Math.round(num * 100) / 100));
}

function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function sanitizePlacedItems(rawList: unknown): WorldPlacedItem[] {
  if (!Array.isArray(rawList)) return [];
  const items: WorldPlacedItem[] = [];
  for (const entry of rawList.slice(0, MAX_PLACED_ITEMS)) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const catalogId = String(rec.catalogId || '') as WorldCatalogId;
    const spec = WORLD_CATALOG_MAP[catalogId];
    if (!spec) continue;
    const rotRaw = Number(rec.rotationY);
    const rotationY = Number.isFinite(rotRaw) ? Math.round(rotRaw * 1000) / 1000 : 0;
    items.push({
      id: sanitizeShortText(rec.id, `item-${Date.now()}-${items.length}`, 64),
      catalogId,
      label: sanitizeShortText(rec.label, spec.name, 64),
      x: clampCoord(rec.x),
      z: clampCoord(rec.z),
      rotationY,
      colorHex: sanitizeHexColor(rec.colorHex, spec.defaultColor),
    });
  }
  return items;
}

function sanitizePersonalWorld(ownerKey: string, raw: unknown): PersonalWorldState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const presetCandidate = String(obj.presetId || 'twilight-sanctuary') as WorldEnvironmentPresetId;
  const presetId: WorldEnvironmentPresetId =
    presetCandidate in WORLD_ENVIRONMENT_PRESETS ? presetCandidate : 'twilight-sanctuary';

  const moodCandidate = String(obj.lightingMood || 'balanced') as WorldLightingMood;
  const lightingMood: WorldLightingMood = VALID_LIGHTING_MOODS.includes(moodCandidate)
    ? moodCandidate
    : 'balanced';

  const rawIntensity = Number(obj.lightIntensity);
  const lightIntensity = Number.isFinite(rawIntensity)
    ? Math.max(0.6, Math.min(1.4, Math.round(rawIntensity * 100) / 100))
    : 1.0;

  const placedItems = sanitizePlacedItems(obj.placedItems);

  const savedLayouts: WorldLayoutSnapshot[] = [];
  if (Array.isArray(obj.savedLayouts)) {
    for (const rawLayout of obj.savedLayouts.slice(0, MAX_SAVED_LAYOUTS)) {
      if (!rawLayout || typeof rawLayout !== 'object') continue;
      const lr = rawLayout as Record<string, unknown>;
      const lp = String(lr.presetId || presetId) as WorldEnvironmentPresetId;
      const lm = String(lr.lightingMood || lightingMood) as WorldLightingMood;
      const li = Number(lr.lightIntensity);
      savedLayouts.push({
        id: sanitizeShortText(lr.id, `layout-${Date.now()}-${savedLayouts.length}`, 64),
        name: sanitizeShortText(lr.name, 'Saved Layout', 48),
        savedAt: sanitizeShortText(lr.savedAt, new Date().toISOString(), 40),
        presetId: lp in WORLD_ENVIRONMENT_PRESETS ? lp : presetId,
        houseAccentColor: sanitizeHexColor(lr.houseAccentColor, '#7C5CFF'),
        lightingMood: VALID_LIGHTING_MOODS.includes(lm) ? lm : 'balanced',
        lightIntensity: Number.isFinite(li) ? Math.max(0.6, Math.min(1.4, li)) : 1.0,
        placedItems: sanitizePlacedItems(lr.placedItems),
      });
    }
  }

  return {
    ownerKey,
    worldName: sanitizeShortText(obj.worldName, 'Zynora Personal Villa', 64),
    presetId,
    houseAccentColor: sanitizeHexColor(obj.houseAccentColor, '#7C5CFF'),
    lightingMood,
    lightIntensity,
    placedItems,
    savedLayouts,
    updatedAt: sanitizeShortText(obj.updatedAt, new Date().toISOString(), 40),
  };
}

function readWorldStore(): Record<string, PersonalWorldState> {
  try {
    if (!fs.existsSync(WORLD_DATA_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(WORLD_DATA_FILE, 'utf-8'));
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, PersonalWorldState>)
      : {};
  } catch {
    return {};
  }
}

function writeWorldStore(store: Record<string, PersonalWorldState>): void {
  fs.mkdirSync(WORLD_DATA_DIR, { recursive: true });
  const tmpFile = `${WORLD_DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, WORLD_DATA_FILE);
}

// --- ZYNORA WORLD 2.0 Continuous Sandbox Persistence (Validated Local JSON Store) ---
const CONTINUOUS_WORLD_FILE = path.join(WORLD_DATA_DIR, 'continuous_world.json');

interface ContinuousWorldSnapshot {
  ownerKey: string;
  playerPos: { x: number; y: number; z: number; yaw: number };
  survival: { health: number; hunger: number; thirst: number; stamina: number; bodyTempC: number };
  inventory: Record<string, number>;
  equipment: {
    owned: string[];
    equipped: { tool: string; weapon: string; offhand: string | null; armor: string | null };
  };
  sandboxRecords: Array<{
    key: string;
    x: number;
    y: number;
    z: number;
    kind: 'block' | 'furniture';
    itemId: string;
    rotQuarter: number;
  }>;
  minedNodeIds: string[];
  farms: Array<{ id: string; x: number; y: number; z: number; crop: string; growth: number; watered: boolean }>;
  discoveredIds: string[];
  ownedMounts: string[];
  xp: number;
  credits?: number;
  customSpawnPoint?: { x: number; y: number; z: number; yaw: number; label: string } | null;
  openedChestIds?: string[];
  completedMissionIds?: string[];
  updatedAt: string;
}

function readContinuousWorldStore(): Record<string, ContinuousWorldSnapshot> {
  try {
    if (!fs.existsSync(CONTINUOUS_WORLD_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(CONTINUOUS_WORLD_FILE, 'utf-8'));
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, ContinuousWorldSnapshot>)
      : {};
  } catch {
    return {};
  }
}

function writeContinuousWorldStore(store: Record<string, ContinuousWorldSnapshot>): void {
  fs.mkdirSync(WORLD_DATA_DIR, { recursive: true });
  const tmpFile = `${CONTINUOUS_WORLD_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, CONTINUOUS_WORLD_FILE);
}

function sanitizeContinuousWorldSnapshot(ownerKey: string, raw: unknown): ContinuousWorldSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const p = (obj.playerPos && typeof obj.playerPos === 'object' ? obj.playerPos : {}) as Record<string, unknown>;
  const clampW = (v: unknown, def: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(-1160, Math.min(1160, Math.round(n * 100) / 100)) : def;
  };
  const s = (obj.survival && typeof obj.survival === 'object' ? obj.survival : {}) as Record<string, unknown>;
  const clampPct = (v: unknown, def: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n * 10) / 10)) : def;
  };
  const invRaw = (obj.inventory && typeof obj.inventory === 'object' ? obj.inventory : {}) as Record<string, unknown>;
  const inventory: Record<string, number> = {};
  for (const [k, v] of Object.entries(invRaw).slice(0, 30)) {
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) inventory[sanitizeShortText(k, 'wood', 32)] = Math.min(9999, Math.floor(n));
  }
  const eqRaw = (obj.equipment && typeof obj.equipment === 'object' ? obj.equipment : {}) as Record<string, unknown>;
  const eqCur = (eqRaw.equipped && typeof eqRaw.equipped === 'object' ? eqRaw.equipped : {}) as Record<string, unknown>;
  const sandboxRecords: ContinuousWorldSnapshot['sandboxRecords'] = [];
  if (Array.isArray(obj.sandboxRecords)) {
    for (const rec of obj.sandboxRecords.slice(0, 800)) {
      if (!rec || typeof rec !== 'object') continue;
      const r = rec as Record<string, unknown>;
      sandboxRecords.push({
        key: sanitizeShortText(r.key, '', 48),
        x: clampW(r.x, 0),
        y: Math.max(-20, Math.min(120, Number(r.y) || 0)),
        z: clampW(r.z, 0),
        kind: r.kind === 'furniture' ? 'furniture' : 'block',
        itemId: sanitizeShortText(r.itemId, 'oak-planks', 40),
        rotQuarter: Math.max(0, Math.min(3, Math.floor(Number(r.rotQuarter) || 0))),
      });
    }
  }
  const farms: ContinuousWorldSnapshot['farms'] = [];
  if (Array.isArray(obj.farms)) {
    for (const f of obj.farms.slice(0, 120)) {
      if (!f || typeof f !== 'object') continue;
      const fr = f as Record<string, unknown>;
      farms.push({
        id: sanitizeShortText(fr.id, `farm-${farms.length}`, 64),
        x: clampW(fr.x, 0),
        y: Math.max(-10, Math.min(80, Number(fr.y) || 0)),
        z: clampW(fr.z, 0),
        crop: sanitizeShortText(fr.crop, 'wheat', 24),
        growth: Math.max(0, Math.min(1, Number(fr.growth) || 0.2)),
        watered: Boolean(fr.watered),
      });
    }
  }
  const strList = (val: unknown, max: number) =>
    Array.isArray(val)
      ? val.filter((v): v is string => typeof v === 'string').slice(0, max).map((v) => v.slice(0, 64))
      : [];

  const rawSpawn = obj.customSpawnPoint;
  let customSpawnPoint: ContinuousWorldSnapshot['customSpawnPoint'] = null;
  if (rawSpawn && typeof rawSpawn === 'object') {
    const sp = rawSpawn as Record<string, unknown>;
    if (Number.isFinite(Number(sp.x)) && Number.isFinite(Number(sp.z))) {
      customSpawnPoint = {
        x: clampW(sp.x, 0),
        y: Math.max(-10, Math.min(120, Number(sp.y) || 0.5)),
        z: clampW(sp.z, 148),
        yaw: Number.isFinite(Number(sp.yaw)) ? Number(sp.yaw) : Math.PI,
        label: sanitizeShortText(sp.label, 'Custom Spawn Point', 64),
      };
    }
  }

  return {
    ownerKey,
    playerPos: {
      x: clampW(p.x, 0),
      y: Math.max(-20, Math.min(120, Number(p.y) || 0.5)),
      z: clampW(p.z, 148),
      yaw: Number.isFinite(Number(p.yaw)) ? Number(p.yaw) : Math.PI,
    },
    survival: {
      health: clampPct(s.health, 100),
      hunger: clampPct(s.hunger, 94),
      thirst: clampPct(s.thirst, 92),
      stamina: clampPct(s.stamina, 100),
      bodyTempC: Number.isFinite(Number(s.bodyTempC)) ? Math.max(31, Math.min(42, Number(s.bodyTempC))) : 37,
    },
    inventory,
    equipment: {
      owned: strList(eqRaw.owned, 24),
      equipped: {
        tool: sanitizeShortText(eqCur.tool, 'stone-pickaxe', 32),
        weapon: sanitizeShortText(eqCur.weapon, 'iron-sword', 32),
        offhand: typeof eqCur.offhand === 'string' ? sanitizeShortText(eqCur.offhand, '', 32) || null : null,
        armor: typeof eqCur.armor === 'string' ? sanitizeShortText(eqCur.armor, '', 32) || null : null,
      },
    },
    sandboxRecords,
    minedNodeIds: strList(obj.minedNodeIds, 600),
    farms,
    discoveredIds: strList(obj.discoveredIds, 100),
    ownedMounts: strList(obj.ownedMounts, 20),
    xp: Math.max(0, Math.min(999999, Math.floor(Number(obj.xp) || 0))),
    credits: Number.isFinite(Number(obj.credits))
      ? Math.max(0, Math.min(9999999, Math.floor(Number(obj.credits))))
      : 250,
    customSpawnPoint,
    openedChestIds: strList(obj.openedChestIds, 120),
    completedMissionIds: strList(obj.completedMissionIds, 60),
    updatedAt: new Date().toISOString(),
  };
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // --- Platform & AI Status Endpoints ---
  app.get('/api/pet/status', (req: Request, res: Response) => {
    const rate = inspectRateLimit(getClientKey(req), false);
    res.json({
      configured: isGeminiConfigured(),
      model: AETHER_MODEL,
      streaming: true,
      featuresCount: PLATFORM_FEATURES.length,
      providers: getStudioProviderStatus(),
      rateLimit: {
        limit: rate.limit,
        remaining: rate.remaining,
        windowSeconds: rate.windowSeconds,
        resetAt: rate.resetAt,
      },
    });
  });

  app.get('/api/studios/status', (_req: Request, res: Response) => {
    res.json({
      providers: getStudioProviderStatus(),
      features: PLATFORM_FEATURES,
    });
  });

  // --- Aether AI Agent (JSON endpoint) ---
  app.post('/api/pet/chat', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const parsed = parseChatPayload(req.body as Record<string, unknown> | undefined);
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error, code: parsed.code });
      return;
    }

    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Usage limit reached (${rateCheck.limit} requests per ${Math.round(
          rateCheck.windowSeconds / 60
        )} minutes). Please wait ${rateCheck.retryAfterSeconds}s.`,
        code: 'RATE_LIMITED',
        rateLimit: {
          limit: rateCheck.limit,
          remaining: 0,
          windowSeconds: rateCheck.windowSeconds,
          resetAt: rateCheck.resetAt,
        },
      });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in AI Studio under Settings > Secrets to connect Aether to live Gemini.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const rate = inspectRateLimit(clientKey, true);

    try {
      const result = await runAetherAgent({
        message: parsed.message,
        history: parsed.history,
        pet: parsed.petContext,
        snapshot: parsed.snapshot,
      });

      res.json({
        reply: result.reply,
        model: result.model,
        toolEvents: result.toolEvents,
        clientActions: result.clientActions,
        metrics: result.metrics,
        rateLimit: {
          limit: rate.limit,
          remaining: rate.remaining,
          windowSeconds: rate.windowSeconds,
          resetAt: rate.resetAt,
        },
      });
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({
        error: err.message,
        code: err.code,
        rateLimit: {
          limit: rate.limit,
          remaining: rate.remaining,
          windowSeconds: rate.windowSeconds,
          resetAt: rate.resetAt,
        },
      });
    }
  });

  // --- Aether AI Agent (SSE Streaming endpoint for fast TTFT) ---
  app.post('/api/pet/chat/stream', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const parsed = parseChatPayload(req.body as Record<string, unknown> | undefined);
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error, code: parsed.code });
      return;
    }

    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Usage limit reached (${rateCheck.limit} requests per ${Math.round(
          rateCheck.windowSeconds / 60
        )} minutes). Please wait ${rateCheck.retryAfterSeconds}s.`,
        code: 'RATE_LIMITED',
      });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in AI Studio under Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const rate = inspectRateLimit(clientKey, true);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const writeEvent = (event: string, data: unknown) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const result = await streamAetherAgent(
        {
          message: parsed.message,
          history: parsed.history,
          pet: parsed.petContext,
          snapshot: parsed.snapshot,
        },
        {
          onToken: (text) => {
            writeEvent('token', { text });
          },
          onTool: (tool) => {
            writeEvent('tool', {
              toolName: tool.toolName,
              ok: tool.ok,
              summary: tool.summary,
              clientActions: tool.clientActions,
            });
          },
        }
      );

      writeEvent('done', {
        reply: result.reply,
        model: result.model,
        toolEvents: result.toolEvents,
        clientActions: result.clientActions,
        metrics: result.metrics,
        rateLimit: {
          limit: rate.limit,
          remaining: rate.remaining,
          windowSeconds: rate.windowSeconds,
          resetAt: rate.resetAt,
        },
      });
    } catch (error) {
      const err = error instanceof GeminiServiceError ? error : classifyGeminiError(error);
      writeEvent('error', {
        error: err.message,
        code: err.code,
        rateLimit: {
          limit: rate.limit,
          remaining: rate.remaining,
          windowSeconds: rate.windowSeconds,
          resetAt: rate.resetAt,
        },
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // --- Creative Studio Endpoints ---
  app.post('/api/studio/enhance-prompt', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Rate limit reached. Try again shortly.', code: 'RATE_LIMITED' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'API_KEY_MISSING' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const prompt = sanitizeShortText(body.prompt, '', 800);
    if (!prompt) {
      res.status(400).json({ error: 'Please provide a prompt to enhance.', code: 'INVALID_REQUEST' });
      return;
    }
    const rawStudio = String(body.studio || 'image');
    const studio: 'image' | 'video' | 'shorts' =
      rawStudio === 'video' ? 'video' : rawStudio === 'shorts' ? 'shorts' : 'image';
    const style = sanitizeShortText(body.style, '', 60) || undefined;

    inspectRateLimit(clientKey, true);
    try {
      const result = await enhanceCreativePrompt({ studio, prompt, style });
      res.json(result);
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({ error: err.message, code: err.code });
    }
  });

  app.post('/api/studio/story', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Rate limit reached. Try again shortly.', code: 'RATE_LIMITED' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'API_KEY_MISSING' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const prompt = sanitizeShortText(body.prompt, '', 1000);
    if (!prompt) {
      res.status(400).json({ error: 'Enter a story premise first.', code: 'INVALID_REQUEST' });
      return;
    }
    const genre = sanitizeShortText(body.genre, 'Sci-Fi Adventure', 48);
    const rawLen = String(body.length || 'medium');
    const length: 'short' | 'medium' | 'long' =
      rawLen === 'short' ? 'short' : rawLen === 'long' ? 'long' : 'medium';
    const characters = sanitizeShortText(body.characters, '', 240) || undefined;
    const companionName = sanitizeShortText(body.companionName, 'Aether', 40);

    inspectRateLimit(clientKey, true);
    try {
      const story = await generateFullStory({
        prompt,
        genre,
        length,
        characters,
        companionName,
      });
      res.json(story);
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({ error: err.message, code: err.code });
    }
  });

  app.post('/api/studio/story/continue', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Rate limit reached.', code: 'RATE_LIMITED' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'API_KEY_MISSING' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const title = sanitizeShortText(body.title, 'Untitled Story', 100);
    const genre = sanitizeShortText(body.genre, 'Adventure', 48);
    const existingText = sanitizeShortText(body.existingText, '', 4000);
    const direction = sanitizeShortText(body.direction, '', 300) || undefined;
    if (!existingText) {
      res.status(400).json({ error: 'Existing story text is required.', code: 'INVALID_REQUEST' });
      return;
    }
    inspectRateLimit(clientKey, true);
    try {
      const chapter = await continueStoryChapter({ title, genre, existingText, direction });
      res.json(chapter);
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({ error: err.message, code: err.code });
    }
  });

  app.post('/api/studio/story/rewrite', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Rate limit reached.', code: 'RATE_LIMITED' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'API_KEY_MISSING' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const text = sanitizeShortText(body.text, '', 4000);
    const instruction = sanitizeShortText(body.instruction, 'Polish imagery and pacing', 200);
    if (!text) {
      res.status(400).json({ error: 'Passage text is required.', code: 'INVALID_REQUEST' });
      return;
    }
    inspectRateLimit(clientKey, true);
    try {
      const result = await rewriteStorySection({ text, instruction });
      res.json(result);
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({ error: err.message, code: err.code });
    }
  });

  app.post('/api/studio/image', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Rate limit reached.', code: 'RATE_LIMITED' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const prompt = sanitizeShortText(body.prompt, '', 800);
    if (!prompt) {
      res.status(400).json({ error: 'Enter an image prompt first.', code: 'INVALID_REQUEST' });
      return;
    }
    const style = sanitizeShortText(body.style, 'Futuristic Cinema', 60);
    const validRatios = ['1:1', '16:9', '4:3', '3:4', '9:16'] as const;
    const rawRatio = String(body.aspectRatio || '16:9');
    const aspectRatio = (validRatios.find((r) => r === rawRatio) ?? '16:9') as
      | '1:1'
      | '16:9'
      | '4:3'
      | '3:4'
      | '9:16';
    const quality = body.quality === 'high' ? 'high' : 'standard';

    inspectRateLimit(clientKey, true);
    try {
      const result = await runImageProvider({ prompt, style, aspectRatio, quality });
      res.status(result.available ? 200 : 503).json(result);
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({ available: false, missingConfiguration: err.message });
    }
  });

  app.post('/api/studio/video', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Rate limit reached.', code: 'RATE_LIMITED' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const prompt = sanitizeShortText(body.prompt, '', 800);
    if (!prompt) {
      res.status(400).json({ error: 'Enter a video scene prompt first.', code: 'INVALID_REQUEST' });
      return;
    }
    const rawRatio = String(body.aspectRatio || '16:9');
    const aspectRatio: '16:9' | '9:16' | '1:1' =
      rawRatio === '9:16' ? '9:16' : rawRatio === '1:1' ? '1:1' : '16:9';
    const durationSeconds = Math.min(
      30,
      Math.max(5, Math.round(Number(body.durationSeconds) || 10))
    );
    const hasReferenceImage = Boolean(body.hasReferenceImage);

    inspectRateLimit(clientKey, true);
    try {
      const result = await runVideoProvider({
        prompt,
        aspectRatio,
        durationSeconds,
        hasReferenceImage,
      });
      res.status(result.available ? 200 : 200).json(result);
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({ available: false, missingConfiguration: err.message });
    }
  });

  app.post('/api/studio/game', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Rate limit reached.', code: 'RATE_LIMITED' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'API_KEY_MISSING' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const idea = sanitizeShortText(body.idea, '', 600);
    if (!idea) {
      res.status(400).json({ error: 'Describe a game idea first.', code: 'INVALID_REQUEST' });
      return;
    }
    const genre = sanitizeShortText(body.genre, 'auto', 40);
    const visualStyle = sanitizeShortText(body.visualStyle, '', 48) || undefined;
    const characterName = sanitizeShortText(body.characterName, '', 40) || undefined;
    const environment = sanitizeShortText(body.environment, '', 56) || undefined;
    const rawDiff = sanitizeShortText(body.difficulty, 'Balanced', 24);
    const difficulty =
      rawDiff === 'Relaxed' || rawDiff === 'Challenging' ? rawDiff : 'Balanced';

    inspectRateLimit(clientKey, true);
    try {
      const result = await generatePlayableGameSpec({
        idea,
        genre,
        visualStyle,
        characterName,
        environment,
        difficulty,
      });
      res.json(result);
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({ error: err.message, code: err.code });
    }
  });

  // --- Per-User Personal 3D World Persistence Endpoints ---
  app.get('/api/world', (req: Request, res: Response) => {
    const rawOwner = typeof req.query.owner === 'string' ? req.query.owner : '';
    const ownerKey = normalizeOwnerKey(rawOwner).slice(0, 80);
    if (!rawOwner.trim()) {
      res.status(400).json({ error: 'Missing owner parameter.', code: 'INVALID_REQUEST' });
      return;
    }
    const store = readWorldStore();
    const saved = store[ownerKey] ?? null;
    res.json({
      found: Boolean(saved),
      ownerKey,
      world: saved,
    });
  });

  app.put('/api/world', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawOwner = typeof body.ownerKey === 'string' ? body.ownerKey : '';
    if (!rawOwner.trim()) {
      res.status(400).json({ error: 'ownerKey is required.', code: 'INVALID_REQUEST' });
      return;
    }
    const ownerKey = normalizeOwnerKey(rawOwner).slice(0, 80);
    const sanitized = sanitizePersonalWorld(ownerKey, body.world);
    if (!sanitized) {
      res.status(400).json({ error: 'Invalid world payload.', code: 'INVALID_REQUEST' });
      return;
    }
    try {
      const store = readWorldStore();
      store[ownerKey] = sanitized;
      writeWorldStore(store);
      res.json({
        saved: true,
        ownerKey,
        world: sanitized,
      });
    } catch {
      res.status(500).json({ error: 'Failed to persist world state.', code: 'STORAGE_ERROR' });
    }
  });

  // --- ZYNORA WORLD 2.0 Continuous Open-World State Persistence ---
  app.get('/api/world/continuous-state', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    const rawOwner = session?.userId || (typeof req.query.owner === 'string' ? req.query.owner : 'guest-explorer');
    const ownerKey = normalizeOwnerKey(rawOwner).slice(0, 80);
    const store = readContinuousWorldStore();
    const saved = store[ownerKey] ?? null;
    res.json({ found: Boolean(saved), ownerKey, state: saved });
  });

  app.put('/api/world/continuous-state', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    const body = (req.body || {}) as Record<string, unknown>;
    const rawOwner = session?.userId || (typeof body.ownerKey === 'string' ? body.ownerKey : 'guest-explorer');
    const ownerKey = normalizeOwnerKey(rawOwner).slice(0, 80);
    const sanitized = sanitizeContinuousWorldSnapshot(ownerKey, body.state ?? body);
    if (!sanitized) {
      res.status(400).json({ error: 'Invalid continuous world payload.', code: 'INVALID_REQUEST' });
      return;
    }
    try {
      const store = readContinuousWorldStore();
      store[ownerKey] = sanitized;
      writeContinuousWorldStore(store);
      res.json({ saved: true, ownerKey, state: sanitized });
    } catch {
      res.status(500).json({ error: 'Failed to save continuous world state.', code: 'STORAGE_ERROR' });
    }
  });

  // --- Server-Authoritative Economy Transaction Validation ---
  const VALID_ECONOMY_RESOURCES = new Set([
    'wood', 'stone', 'glass', 'metal', 'crystal', 'wheat', 'fish', 'coal',
    'iron', 'copper', 'gold', 'zynoraCore', 'sand', 'snow', 'berries',
    'meat', 'water', 'cookedMeal', 'seeds',
  ]);

  app.post('/api/world/economy/transact', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    const body = (req.body || {}) as Record<string, unknown>;
    const rawOwner = session?.userId || (typeof body.ownerKey === 'string' ? body.ownerKey : 'guest-explorer');
    const ownerKey = normalizeOwnerKey(rawOwner).slice(0, 80);

    const action = typeof body.action === 'string' ? body.action : '';
    if (action !== 'buy' && action !== 'sell' && action !== 'service' && action !== 'wage') {
      res.status(400).json({ error: 'Invalid transaction action.', code: 'INVALID_ACTION' });
      return;
    }

    const totalPrice = Math.floor(Number(body.totalPrice));
    const maxPrice = action === 'wage' ? 100 : 5000;
    if (!Number.isFinite(totalPrice) || totalPrice < 1 || totalPrice > maxPrice) {
      res.status(400).json({ error: 'Invalid transaction price.', code: 'INVALID_PRICE' });
      return;
    }

    const resourceId = typeof body.resourceId === 'string' ? body.resourceId : null;
    const amount = resourceId ? Math.floor(Number(body.amount)) : 0;
    if (action !== 'service' && action !== 'wage') {
      if (!resourceId || !VALID_ECONOMY_RESOURCES.has(resourceId)) {
        res.status(400).json({ error: 'Invalid resource ID.', code: 'INVALID_RESOURCE' });
        return;
      }
      if (!Number.isFinite(amount) || amount < 1 || amount > 50) {
        res.status(400).json({ error: 'Invalid resource quantity.', code: 'INVALID_AMOUNT' });
        return;
      }
    } else if (resourceId && (!VALID_ECONOMY_RESOURCES.has(resourceId) || !Number.isFinite(amount) || amount < 1 || amount > 10)) {
      res.status(400).json({ error: 'Invalid service bonus item.', code: 'INVALID_RESOURCE' });
      return;
    }

    try {
      const store = readContinuousWorldStore();
      const existing = store[ownerKey] ?? sanitizeContinuousWorldSnapshot(ownerKey, {
        credits: typeof body.clientCredits === 'number' ? Math.max(0, Math.min(50000, Math.floor(body.clientCredits))) : 350,
        inventory: body.clientInventory && typeof body.clientInventory === 'object' ? body.clientInventory : {},
      });
      if (!existing) {
        res.status(500).json({ error: 'Unable to initialize account ledger.', code: 'STORAGE_ERROR' });
        return;
      }

      const currentCredits = typeof existing.credits === 'number' && Number.isFinite(existing.credits) ? existing.credits : 350;
      const nextInventory: Record<string, number> = { ...existing.inventory };
      let nextCredits = currentCredits;

      if (action === 'buy' || action === 'service') {
        if (currentCredits < totalPrice) {
          res.status(400).json({
            error: 'Insufficient Zynora Credits for this transaction.',
            code: 'INSUFFICIENT_CREDITS',
            credits: currentCredits,
          });
          return;
        }
        nextCredits = currentCredits - totalPrice;
        if (resourceId && amount > 0) {
          nextInventory[resourceId] = Math.min(9999, (nextInventory[resourceId] ?? 0) + amount);
        }
      } else if (action === 'sell' && resourceId) {
        const ownedQty = nextInventory[resourceId] ?? 0;
        if (ownedQty < amount) {
          res.status(400).json({
            error: 'Insufficient items in backpack to sell.',
            code: 'INSUFFICIENT_ITEMS',
            available: ownedQty,
          });
          return;
        }
        nextInventory[resourceId] = ownedQty - amount;
        nextCredits = Math.min(999999, currentCredits + totalPrice);
      } else if (action === 'wage') {
        nextCredits = Math.min(999999, currentCredits + totalPrice);
      }

      existing.credits = nextCredits;
      existing.inventory = nextInventory;
      existing.updatedAt = new Date().toISOString();
      store[ownerKey] = existing;
      writeContinuousWorldStore(store);

      res.json({
        ok: true,
        action,
        ownerKey,
        credits: nextCredits,
        inventory: nextInventory,
      });
    } catch {
      res.status(500).json({ error: 'Failed to process economy transaction.', code: 'STORAGE_ERROR' });
    }
  });

  // --- Player Property Deeds & Shared Visit Registry (Ownership-Validated Persistence) ---
  const PROPERTY_REGISTRY_FILE = path.join(WORLD_DATA_DIR, 'property_registry.json');
  interface PropertyGuestbookNote {
    id: string;
    author: string;
    message: string;
    createdAt: string;
  }
  interface PropertyDeedRecord {
    ownerKey: string;
    propertyName: string;
    district: string;
    tagline: string;
    visibility: 'private' | 'friends' | 'public';
    placedCount: number;
    guestbook: PropertyGuestbookNote[];
    updatedAt: string;
  }

  const readPropertyRegistry = (): Record<string, PropertyDeedRecord> => {
    try {
      if (!fs.existsSync(PROPERTY_REGISTRY_FILE)) return {};
      const parsed = JSON.parse(fs.readFileSync(PROPERTY_REGISTRY_FILE, 'utf-8'));
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, PropertyDeedRecord>) : {};
    } catch {
      return {};
    }
  };

  const writePropertyRegistry = (reg: Record<string, PropertyDeedRecord>): void => {
    fs.mkdirSync(WORLD_DATA_DIR, { recursive: true });
    const tmp = `${PROPERTY_REGISTRY_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(reg, null, 2), 'utf-8');
    fs.renameSync(tmp, PROPERTY_REGISTRY_FILE);
  };

  app.get('/api/world/properties', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    const rawOwner = session?.userId || (typeof req.query.owner === 'string' ? req.query.owner : 'guest-explorer');
    const ownerKey = normalizeOwnerKey(rawOwner).slice(0, 80);
    const reg = readPropertyRegistry();
    const myProperty = reg[ownerKey] ?? {
      ownerKey,
      propertyName: 'Willowbrook Residence',
      district: 'Willowbrook Avenue',
      tagline: 'Cozy neighborhood homestead overlooking Aethelgard Citadel.',
      visibility: 'private' as const,
      placedCount: 0,
      guestbook: [],
      updatedAt: new Date().toISOString(),
    };
    const publicProperties = Object.values(reg)
      .filter((p) => p.visibility === 'public')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 24);
    res.json({ myProperty, publicProperties });
  });

  app.post('/api/world/properties/claim', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    const body = (req.body || {}) as Record<string, unknown>;
    const rawOwner = session?.userId || (typeof body.ownerKey === 'string' ? body.ownerKey : 'guest-explorer');
    const ownerKey = normalizeOwnerKey(rawOwner).slice(0, 80);

    // Ownership guard: callers cannot edit another owner's property key when targeting a different owner
    if (typeof body.targetOwnerKey === 'string' && normalizeOwnerKey(body.targetOwnerKey).slice(0, 80) !== ownerKey) {
      res.status(403).json({ error: 'You can only modify your own property deed.', code: 'FORBIDDEN' });
      return;
    }

    const visRaw = typeof body.visibility === 'string' ? body.visibility : 'private';
    const visibility: 'private' | 'friends' | 'public' =
      visRaw === 'public' || visRaw === 'friends' ? visRaw : 'private';

    try {
      const reg = readPropertyRegistry();
      const prev = reg[ownerKey];
      const record: PropertyDeedRecord = {
        ownerKey,
        propertyName: sanitizeShortText(body.propertyName, prev?.propertyName ?? 'Willowbrook Residence', 48),
        district: sanitizeShortText(body.district, prev?.district ?? 'Willowbrook Avenue', 40),
        tagline: sanitizeShortText(body.tagline, prev?.tagline ?? 'Welcome to my Zynora homestead!', 120),
        visibility,
        placedCount: Math.max(0, Math.min(2000, Math.floor(Number(body.placedCount) || prev?.placedCount || 0))),
        guestbook: Array.isArray(prev?.guestbook) ? prev.guestbook.slice(0, 20) : [],
        updatedAt: new Date().toISOString(),
      };
      reg[ownerKey] = record;
      writePropertyRegistry(reg);
      res.json({ ok: true, property: record });
    } catch {
      res.status(500).json({ error: 'Failed to update property deed.', code: 'STORAGE_ERROR' });
    }
  });

  app.post('/api/world/properties/guestbook', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const targetOwnerKey = normalizeOwnerKey(typeof body.targetOwnerKey === 'string' ? body.targetOwnerKey : '').slice(0, 80);
    const message = sanitizeShortText(body.message, '', 140);
    const author = sanitizeShortText(body.author, 'Zynora Traveler', 40);
    if (!targetOwnerKey || !message) {
      res.status(400).json({ error: 'Target property and message are required.', code: 'INVALID_REQUEST' });
      return;
    }
    try {
      const reg = readPropertyRegistry();
      const target = reg[targetOwnerKey];
      if (!target || target.visibility !== 'public') {
        res.status(403).json({ error: 'This property is not accepting public guestbook entries.', code: 'PROPERTY_PRIVATE' });
        return;
      }
      const note: PropertyGuestbookNote = {
        id: `gb-${Date.now()}`,
        author,
        message,
        createdAt: new Date().toISOString(),
      };
      target.guestbook = [note, ...(target.guestbook || [])].slice(0, 20);
      target.updatedAt = new Date().toISOString();
      writePropertyRegistry(reg);
      res.json({ ok: true, note, guestbook: target.guestbook });
    } catch {
      res.status(500).json({ error: 'Failed to sign guestbook.', code: 'STORAGE_ERROR' });
    }
  });

  // --- Authenticated Session Token Issuance (In-Memory Bearer Session) ---
  app.post('/api/auth/session', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const email = sanitizeShortText(body.email, '', 120);
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid email is required to establish a session.', code: 'INVALID_REQUEST' });
      return;
    }
    const displayName = sanitizeShortText(body.displayName, '', 60) || undefined;
    const issued = issueSessionToken({ email, displayName });
    res.json({
      token: issued.token,
      userId: issued.session.userId,
      expiresAt: new Date(issued.session.exp).toISOString(),
    });
  });

  // --- Independent USER AVATAR Endpoints (Ownership Enforced via Bearer Token) ---
  app.get('/api/avatar', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to load avatar.', code: 'UNAUTHORIZED' });
      return;
    }
    const avatar = getUserAvatar(session.userId, session.displayName);
    res.json({ avatar });
  });

  app.put('/api/avatar', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to save avatar.', code: 'UNAUTHORIZED' });
      return;
    }
    const rateCheck = inspectRateLimit(`char:${session.userId}`, true);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Too many save requests. Try again shortly.', code: 'RATE_LIMITED' });
      return;
    }
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const avatar = saveUserAvatar(session.userId, body.avatar ?? body, session.displayName);
      res.json({ saved: true, avatar });
    } catch {
      res.status(500).json({ error: 'Unable to save avatar profile.', code: 'STORAGE_ERROR' });
    }
  });

  // --- Independent AI PET Endpoints (Ownership Enforced via Bearer Token) ---
  app.get('/api/pet-profile', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to load AI pet.', code: 'UNAUTHORIZED' });
      return;
    }
    const pet = getUserAiPet(session.userId);
    res.json({ pet });
  });

  app.put('/api/pet-profile', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to save AI pet.', code: 'UNAUTHORIZED' });
      return;
    }
    const rateCheck = inspectRateLimit(`char:${session.userId}`, true);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Too many save requests. Try again shortly.', code: 'RATE_LIMITED' });
      return;
    }
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const pet = saveUserAiPet(session.userId, body.pet ?? body);
      res.json({ saved: true, pet });
    } catch {
      res.status(500).json({ error: 'Unable to save AI pet profile.', code: 'STORAGE_ERROR' });
    }
  });

  // --- Independent Private PET MEMORY Endpoints (Explicitly User-Approved) ---
  app.get('/api/pet-memories', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to view pet memories.', code: 'UNAUTHORIZED' });
      return;
    }
    const memories = listUserPetMemories(session.userId);
    res.json({ memories });
  });

  app.post('/api/pet-memories', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to save pet memory.', code: 'UNAUTHORIZED' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const content = sanitizeShortText(body.content, '', 240);
    if (!content) {
      res.status(400).json({ error: 'Memory content cannot be empty.', code: 'INVALID_REQUEST' });
      return;
    }
    const pet = getUserAiPet(session.userId);
    const memory = createUserPetMemory(session.userId, pet.petId, {
      content,
      category: typeof body.category === 'string' ? body.category : 'Preference',
      userApproved: body.userApproved !== false,
    });
    res.status(201).json({ memory });
  });

  app.patch('/api/pet-memories/:memoryId', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to edit pet memory.', code: 'UNAUTHORIZED' });
      return;
    }
    const memoryId = sanitizeShortText(req.params.memoryId, '', 64);
    const body = (req.body || {}) as Record<string, unknown>;
    const updated = updateUserPetMemory(session.userId, memoryId, {
      content: typeof body.content === 'string' ? body.content : undefined,
      userApproved: typeof body.userApproved === 'boolean' ? body.userApproved : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Memory not found for this user.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ memory: updated });
  });

  app.delete('/api/pet-memories/:memoryId', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to delete pet memory.', code: 'UNAUTHORIZED' });
      return;
    }
    const memoryId = sanitizeShortText(req.params.memoryId, '', 64);
    if (memoryId === 'all') {
      clearUserPetMemories(session.userId);
      res.json({ cleared: true });
      return;
    }
    const removed = deleteUserPetMemory(session.userId, memoryId);
    if (!removed) {
      res.status(404).json({ error: 'Memory not found for this user.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ deleted: true, memoryId });
  });

  // --- Living Universe Exploration Progression Endpoints (Bearer Protected) ---
  app.get('/api/world-progress', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to load world progress.', code: 'UNAUTHORIZED' });
      return;
    }
    const progress = getUserWorldProgress(session.userId);
    res.json({ progress });
  });

  app.put('/api/world-progress', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to save world progress.', code: 'UNAUTHORIZED' });
      return;
    }
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const progress = saveUserWorldProgress(session.userId, body.progress ?? body);
      res.json({ saved: true, progress });
    } catch {
      res.status(500).json({ error: 'Unable to save world progression.', code: 'STORAGE_ERROR' });
    }
  });

  // --- User-Saved Multi-Genre Game Projects Endpoints (Bearer Protected) ---
  app.get('/api/games', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to load saved games.', code: 'UNAUTHORIZED' });
      return;
    }
    const games = listUserGames(session.userId);
    res.json({ games });
  });

  app.post('/api/games', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to save a game.', code: 'UNAUTHORIZED' });
      return;
    }
    const rateCheck = inspectRateLimit(`games:${session.userId}`, true);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Too many save requests. Try again shortly.', code: 'RATE_LIMITED' });
      return;
    }
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const game = saveUserGame(session.userId, body.game ?? body);
      res.status(201).json({ saved: true, game });
    } catch {
      res.status(500).json({ error: 'Unable to save game project.', code: 'STORAGE_ERROR' });
    }
  });

  app.delete('/api/games/:gameId', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to delete a game.', code: 'UNAUTHORIZED' });
      return;
    }
    const gameId = sanitizeShortText(req.params.gameId, '', 64);
    const removed = deleteUserGame(session.userId, gameId);
    if (!removed) {
      res.status(404).json({ error: 'Game project not found for this user.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ deleted: true, gameId });
  });

  // --- ZYNORA WORLD: Multi-Project Build Mode Persistence (Bearer Protected) ---
  app.get('/api/world/buildings', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to load buildings.', code: 'UNAUTHORIZED' });
      return;
    }
    const buildings = listUserBuildings(session.userId);
    res.json({ buildings });
  });

  app.post('/api/world/buildings', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to save building.', code: 'UNAUTHORIZED' });
      return;
    }
    const rateCheck = inspectRateLimit(`bld:${session.userId}`, true);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Too many save requests. Try again shortly.', code: 'RATE_LIMITED' });
      return;
    }
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const building = saveUserBuilding(session.userId, body.building ?? body);
      res.status(201).json({ saved: true, building });
    } catch {
      res.status(500).json({ error: 'Unable to save building project.', code: 'STORAGE_ERROR' });
    }
  });

  app.delete('/api/world/buildings/:buildingId', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to delete building.', code: 'UNAUTHORIZED' });
      return;
    }
    const buildingId = sanitizeShortText(req.params.buildingId, '', 64);
    const removed = deleteUserBuilding(session.userId, buildingId);
    if (!removed) {
      res.status(404).json({ error: 'Building project not found for this user.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ deleted: true, buildingId });
  });

  // --- ZYNORA WORLD: Mysteries Progress & Gemini AI Mystery Generator ---
  app.get('/api/world/mysteries', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to load mysteries.', code: 'UNAUTHORIZED' });
      return;
    }
    const progress = getUserMysteryProgress(session.userId);
    res.json({ progress });
  });

  app.put('/api/world/mysteries', (req: Request, res: Response) => {
    const session = verifyBearerSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required to save mystery progress.', code: 'UNAUTHORIZED' });
      return;
    }
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const progress = saveUserMysteryProgress(session.userId, body.progress ?? body);
      res.json({ saved: true, progress });
    } catch {
      res.status(500).json({ error: 'Unable to save mystery progress.', code: 'STORAGE_ERROR' });
    }
  });

  app.post('/api/world/mysteries/generate', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Rate limit reached. Try again shortly.', code: 'RATE_LIMITED' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'API_KEY_MISSING' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const regionId = sanitizeShortText(body.regionId, 'modern-city', 40);
    const theme = sanitizeShortText(body.theme, '', 160) || undefined;
    const rawDiff = sanitizeShortText(body.difficulty, 'Detective', 24);
    const difficulty: 'Explorer' | 'Detective' | 'Master' =
      rawDiff === 'Explorer' || rawDiff === 'Master' ? rawDiff : 'Detective';

    inspectRateLimit(clientKey, true);
    try {
      const result = await generateWorldMystery({ regionId, theme, difficulty });
      res.json(result);
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({ error: err.message, code: err.code });
    }
  });

  app.post('/api/world/npc-chat', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    const rateCheck = inspectRateLimit(clientKey, false);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: 'Rate limit reached. Try again shortly.', code: 'RATE_LIMITED' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'API_KEY_MISSING' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const playerMessage = sanitizeShortText(body.playerMessage ?? body.message, '', 400);
    if (!playerMessage) {
      res.status(400).json({ error: 'Please type a message for the NPC.', code: 'INVALID_REQUEST' });
      return;
    }
    const npcName = sanitizeShortText(body.npcName, 'Zynora Guide', 48);
    const npcRole = sanitizeShortText(body.npcRole, 'Resident', 48);
    const regionName = sanitizeShortText(body.regionName, 'Modern City', 48);
    const npcGreeting = sanitizeShortText(body.npcGreeting, 'Welcome to Zynora World!', 260);
    const mysteryTip = sanitizeShortText(body.mysteryTip, '', 260) || undefined;

    inspectRateLimit(clientKey, true);
    try {
      const result = await generateNpcReply({
        npcName,
        npcRole,
        regionName,
        npcGreeting,
        mysteryTip,
        playerMessage,
      });
      res.json(result);
    } catch (error) {
      const err = classifyGeminiError(error);
      res.status(err.status).json({ error: err.message, code: err.code });
    }
  });

  // Catch unhandled /api/* routes with JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    let cachedViteMiddleware: express.RequestHandler | null = null;
    const viteReadyPromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: hmrDisabled ? false : { server: httpServer },
            watch: hmrDisabled ? null : undefined,
          },
          appType: 'spa',
        })
      )
      .then((vite) => {
        cachedViteMiddleware = vite.middlewares;
        return vite.middlewares;
      });

    viteReadyPromise.catch((err) => {
      console.error('Vite middleware failed to initialize:', err);
    });

    app.use((req, res, next) => {
      if (cachedViteMiddleware) {
        cachedViteMiddleware(req, res, next);
        return;
      }
      viteReadyPromise
        .then((mw) => mw(req, res, next))
        .catch(next);
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*splat', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Zynora server listening on http://0.0.0.0:${PORT} (Gemini configured: ${isGeminiConfigured()}, model: ${AETHER_MODEL})`
    );
  });
}

createServer().catch((err) => {
  console.error('Failed to start Zynora server:', err);
  process.exit(1);
});
