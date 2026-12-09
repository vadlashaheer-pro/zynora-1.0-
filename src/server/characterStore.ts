import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AVATAR_ACCESSORIES,
  AVATAR_ANIMATIONS,
  AVATAR_BAGS,
  AVATAR_BASE_MODELS,
  AVATAR_BOTTOM_STYLES,
  AVATAR_CATEGORIES,
  AVATAR_EXPRESSIONS,
  AVATAR_EYEBROW_STYLES,
  AVATAR_EYE_STYLES,
  AVATAR_FACE_PRESETS,
  AVATAR_FACIAL_HAIR_STYLES,
  AVATAR_GLASSES,
  AVATAR_HAIR_ACCESSORIES,
  AVATAR_HAIR_STYLES,
  AVATAR_HATS,
  AVATAR_JACKET_STYLES,
  AVATAR_NOSE_STYLES,
  AVATAR_SHOE_STYLES,
  AVATAR_TOP_STYLES,
  FANTASY_ARCHETYPES,
  PET_ACCESSORIES,
  PET_EYE_STYLES,
  PET_OUTFITS,
  PET_PERSONALITIES,
  PET_SKIN_PRESETS,
  PET_SPECIES_MAP,
  PET_STUDIO_MOTIONS,
  STARTER_AVATAR_COSMETICS,
  createDefaultAiPetProfile,
  createDefaultAvatarProfile,
  createStarterPetInventory,
} from '../data/characterCatalogs.ts';
import {
  LIVING_UNIVERSE_ZONES,
  WORLD_RELICS,
  computeExplorerRank,
  createDefaultWorldProgression,
  evaluateUnlockedCosmetics,
} from '../data/livingUniverseZones.ts';
import {
  BUILD_CATALOG_MAP,
  DEFAULT_INTERIOR_STYLE,
  HANDCRAFTED_MYSTERIES,
  ZYNORA_REGION_MAP,
  createDefaultBuildingProject,
  createDefaultMysteryProgress,
} from '../data/zynoraWorldData.ts';
import type {
  AiPetProfile,
  AvatarAccessoryId,
  AvatarAnimationId,
  AvatarBagId,
  AvatarBaseModelId,
  AvatarBottomStyleId,
  AvatarCategoryId,
  AvatarExpressionId,
  AvatarEyebrowStyleId,
  AvatarEyeStyleId,
  AvatarFacePresetId,
  AvatarFacialHairId,
  AvatarGlassesId,
  AvatarHairAccessoryId,
  AvatarHairStyleId,
  AvatarHatId,
  AvatarJacketStyleId,
  AvatarNoseStyleId,
  AvatarOutfitPreset,
  AvatarOutfitStyleTag,
  AvatarShoeStyleId,
  AvatarTopStyleId,
  FantasyArchetypeId,
  PetAccessoryId,
  PetEyeStyleId,
  PetMemoryRecord,
  PetMotionId,
  PetOutfitId,
  PetPersonalityTrait,
  PetSkinPresetId,
  PetSpeciesId,
  SavedAvatarSlot,
  UserAvatarProfile,
} from '../types/characters.ts';
import type { UniverseZoneId, WorldProgressionState } from '../types/universe.ts';
import type { SavedPlayableGame } from '../types/zynora.ts';
import type {
  BuildCatalogId,
  MysteryCase,
  PlacedBuildObject,
  UserBuildingProject,
  UserMysteryProgress,
  WorldRegionId,
} from '../types/zynoraWorld.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', '..', '.zynora-data');

const AVATARS_FILE = path.join(DATA_DIR, 'avatars.json');
const PETS_FILE = path.join(DATA_DIR, 'pets.json');
const MEMORIES_FILE = path.join(DATA_DIR, 'pet_memories.json');
const WORLD_PROGRESS_FILE = path.join(DATA_DIR, 'world_progress.json');
const USER_GAMES_FILE = path.join(DATA_DIR, 'user_games.json');
const WORLD_BUILDINGS_FILE = path.join(DATA_DIR, 'world_buildings.json');
const WORLD_MYSTERIES_FILE = path.join(DATA_DIR, 'world_mysteries.json');

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const MAX_MEMORIES_PER_USER = 40;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

// Ephemeral in-memory HMAC key fallback when SESSION_SECRET env var is not configured
const SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export interface VerifiedSession {
  userId: string;
  email: string;
  displayName: string;
  exp: number;
}

export function normalizeUserId(emailOrHandle: string): string {
  const clean = emailOrHandle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@._-]/g, '')
    .slice(0, 80);
  return clean || 'guest';
}

export function issueSessionToken(input: {
  email: string;
  displayName?: string;
}): { token: string; session: VerifiedSession } {
  const email = normalizeUserId(input.email);
  const displayName = (input.displayName || email.split('@')[0] || 'Explorer')
    .trim()
    .slice(0, 60);
  const session: VerifiedSession = {
    userId: email,
    email,
    displayName,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(session), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return {
    token: `${payloadB64}.${sig}`,
    session,
  };
}

export function verifyBearerSession(authHeader: string | undefined): VerifiedSession | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  const parts = rawToken.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf-8')
    ) as VerifiedSession;
    if (!parsed || typeof parsed.userId !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readJsonStore<T>(filePath: string): Record<string, T> {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  try {
    if (!fs.existsSync(resolved)) return {};
    const parsed = JSON.parse(fs.readFileSync(resolved, 'utf-8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function writeJsonStore<T>(filePath: string, data: Record<string, T>): void {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${resolved}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, resolved);
}

function pickHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_RE.test(val.trim()) ? val.trim() : fallback;
}

function pickFrom<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  const s = String(val || '');
  return (allowed as readonly string[]).includes(s) ? (s as T) : fallback;
}

function cleanText(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const t = val.trim();
  return t ? t.slice(0, maxLen) : fallback;
}

// ============================================================================
// USER AVATAR CRUD (Strictly Scoped to Verified userId)
// ============================================================================

const AVATAR_CATEGORY_IDS = AVATAR_CATEGORIES.map((c) => c.id);
const FANTASY_TYPE_IDS = FANTASY_ARCHETYPES.map((f) => f.id);
const FACE_PRESET_IDS = AVATAR_FACE_PRESETS.map((f) => f.id);
const BASE_MODEL_IDS = AVATAR_BASE_MODELS.map((x) => x.id);
const HAIR_STYLE_IDS = AVATAR_HAIR_STYLES.map((x) => x.id);
const EYE_STYLE_IDS = AVATAR_EYE_STYLES.map((x) => x.id);
const EYEBROW_STYLE_IDS = AVATAR_EYEBROW_STYLES.map((x) => x.id);
const NOSE_STYLE_IDS = AVATAR_NOSE_STYLES.map((x) => x.id);
const FACIAL_HAIR_IDS = AVATAR_FACIAL_HAIR_STYLES.map((x) => x.id);
const HAIR_ACC_IDS = AVATAR_HAIR_ACCESSORIES.map((x) => x.id);
const EXPRESSION_IDS = AVATAR_EXPRESSIONS.map((x) => x.id);
const TOP_IDS = AVATAR_TOP_STYLES.map((x) => x.id);
const JACKET_IDS = AVATAR_JACKET_STYLES.map((x) => x.id);
const BOTTOM_IDS = AVATAR_BOTTOM_STYLES.map((x) => x.id);
const SHOE_IDS = AVATAR_SHOE_STYLES.map((x) => x.id);
const HAT_IDS = AVATAR_HATS.map((x) => x.id);
const GLASSES_IDS = AVATAR_GLASSES.map((x) => x.id);
const ACC_IDS = AVATAR_ACCESSORIES.map((x) => x.id);
const BAG_IDS = AVATAR_BAGS.map((x) => x.id);
const AVATAR_ANIM_IDS = AVATAR_ANIMATIONS.map((x) => x.id);
const OUTFIT_STYLE_TAGS: AvatarOutfitStyleTag[] = [
  'Casual',
  'Formal',
  'Sportswear',
  'Seasonal',
  'Fantasy',
];

function sanitizeAvatarAppearance(
  rawApp: Record<string, unknown>,
  fallback: UserAvatarProfile['appearance']
): UserAvatarProfile['appearance'] {
  const rawProp = Number(rawApp.proportionScale);
  const proportionScale = Number.isFinite(rawProp)
    ? Math.max(0.88, Math.min(1.14, Math.round(rawProp * 100) / 100))
    : (fallback.proportionScale ?? 1.0);
  return {
    skinTone: pickHex(rawApp.skinTone, fallback.skinTone),
    hairStyle: pickFrom<AvatarHairStyleId>(rawApp.hairStyle, HAIR_STYLE_IDS, fallback.hairStyle),
    hairColor: pickHex(rawApp.hairColor, fallback.hairColor),
    eyeColor: pickHex(rawApp.eyeColor, fallback.eyeColor),
    eyeStyle: pickFrom<AvatarEyeStyleId>(rawApp.eyeStyle, EYE_STYLE_IDS, fallback.eyeStyle ?? 'classic'),
    eyebrowStyle: pickFrom<AvatarEyebrowStyleId>(
      rawApp.eyebrowStyle,
      EYEBROW_STYLE_IDS,
      fallback.eyebrowStyle ?? 'natural'
    ),
    noseStyle: pickFrom<AvatarNoseStyleId>(
      rawApp.noseStyle,
      NOSE_STYLE_IDS,
      fallback.noseStyle ?? 'balanced'
    ),
    facialHair: pickFrom<AvatarFacialHairId>(
      rawApp.facialHair,
      FACIAL_HAIR_IDS,
      fallback.facialHair ?? 'none'
    ),
    hairAccessory: pickFrom<AvatarHairAccessoryId>(
      rawApp.hairAccessory,
      HAIR_ACC_IDS,
      fallback.hairAccessory ?? 'none'
    ),
    proportionScale,
    expression: pickFrom<AvatarExpressionId>(rawApp.expression, EXPRESSION_IDS, fallback.expression),
    topStyle: pickFrom<AvatarTopStyleId>(rawApp.topStyle, TOP_IDS, fallback.topStyle),
    topColor: pickHex(rawApp.topColor, fallback.topColor),
    jacketStyle: pickFrom<AvatarJacketStyleId>(
      rawApp.jacketStyle,
      JACKET_IDS,
      fallback.jacketStyle
    ),
    jacketColor: pickHex(rawApp.jacketColor, fallback.jacketColor),
    bottomStyle: pickFrom<AvatarBottomStyleId>(
      rawApp.bottomStyle,
      BOTTOM_IDS,
      fallback.bottomStyle
    ),
    bottomColor: pickHex(rawApp.bottomColor, fallback.bottomColor),
    shoeStyle: pickFrom<AvatarShoeStyleId>(rawApp.shoeStyle, SHOE_IDS, fallback.shoeStyle),
    shoeColor: pickHex(rawApp.shoeColor, fallback.shoeColor),
  };
}

function sanitizeAvatarEquipped(
  rawEq: Record<string, unknown>,
  fallback: UserAvatarProfile['equippedItems']
): UserAvatarProfile['equippedItems'] {
  return {
    hat: pickFrom<AvatarHatId>(rawEq.hat, HAT_IDS, fallback.hat),
    glasses: pickFrom<AvatarGlassesId>(rawEq.glasses, GLASSES_IDS, fallback.glasses),
    accessory: pickFrom<AvatarAccessoryId>(rawEq.accessory, ACC_IDS, fallback.accessory),
    bag: pickFrom<AvatarBagId>(rawEq.bag, BAG_IDS, fallback.bag ?? 'none'),
  };
}

export function getUserAvatar(userId: string, displayName?: string): UserAvatarProfile {
  const store = readJsonStore<UserAvatarProfile>(AVATARS_FILE);
  if (store[userId]) {
    const existing = store[userId];
    return {
      ...existing,
      ownedCosmetics: Array.isArray(existing.ownedCosmetics)
        ? existing.ownedCosmetics
        : [...STARTER_AVATAR_COSMETICS],
      savedOutfits: Array.isArray(existing.savedOutfits) ? existing.savedOutfits : [],
    };
  }
  const created = createDefaultAvatarProfile(userId, displayName);
  store[userId] = created;
  writeJsonStore(AVATARS_FILE, store);
  return created;
}

export function saveUserAvatar(
  userId: string,
  raw: unknown,
  fallbackDisplayName?: string
): UserAvatarProfile {
  const store = readJsonStore<UserAvatarProfile>(AVATARS_FILE);
  const existing = store[userId] ?? createDefaultAvatarProfile(userId, fallbackDisplayName);
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawApp =
    rec.appearance && typeof rec.appearance === 'object'
      ? (rec.appearance as Record<string, unknown>)
      : {};
  const rawEq =
    rec.equippedItems && typeof rec.equippedItems === 'object'
      ? (rec.equippedItems as Record<string, unknown>)
      : {};
  const rawAnim =
    rec.animationPreferences && typeof rec.animationPreferences === 'object'
      ? (rec.animationPreferences as Record<string, unknown>)
      : {};

  const sanitizedAppearance = sanitizeAvatarAppearance(rawApp, existing.appearance);
  const sanitizedEquipped = sanitizeAvatarEquipped(rawEq, existing.equippedItems);

  const savedOutfits: AvatarOutfitPreset[] = Array.isArray(rec.savedOutfits)
    ? rec.savedOutfits.slice(0, 16).map((entry, idx) => {
        const er = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
        return {
          id: cleanText(er.id, `outfit_${Date.now()}_${idx}`, 48),
          name: cleanText(er.name, `Saved Look ${idx + 1}`, 40),
          category: er.category
            ? pickFrom<AvatarCategoryId>(er.category, AVATAR_CATEGORY_IDS, 'female')
            : undefined,
          styleTag: er.styleTag
            ? pickFrom<AvatarOutfitStyleTag>(er.styleTag, OUTFIT_STYLE_TAGS, 'Casual')
            : undefined,
          appearance: sanitizeAvatarAppearance(
            (er.appearance && typeof er.appearance === 'object'
              ? er.appearance
              : {}) as Record<string, unknown>,
            sanitizedAppearance
          ),
          equippedItems: sanitizeAvatarEquipped(
            (er.equippedItems && typeof er.equippedItems === 'object'
              ? er.equippedItems
              : {}) as Record<string, unknown>,
            sanitizedEquipped
          ),
          createdAt: cleanText(er.createdAt, new Date().toISOString(), 40),
        };
      })
    : (existing.savedOutfits ?? []);

  const savedCharacters: SavedAvatarSlot[] = Array.isArray(rec.savedCharacters)
    ? rec.savedCharacters.slice(0, 10).map((entry, idx) => {
        const er = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
        const slotCat = pickFrom<AvatarCategoryId>(er.category, AVATAR_CATEGORY_IDS, 'female');
        return {
          id: cleanText(er.id, `char_${Date.now()}_${idx}`, 48),
          name: cleanText(er.name, `Character ${idx + 1}`, 40),
          category: slotCat,
          fantasyType:
            slotCat === 'fantasy'
              ? pickFrom<FantasyArchetypeId>(er.fantasyType, FANTASY_TYPE_IDS, 'elf')
              : undefined,
          facePreset: pickFrom<AvatarFacePresetId>(er.facePreset, FACE_PRESET_IDS, 'classic'),
          modelId: pickFrom<AvatarBaseModelId>(er.modelId, BASE_MODEL_IDS, 'classic'),
          customGlbId: typeof er.customGlbId === 'string' ? er.customGlbId.slice(0, 64) : undefined,
          customGlbName:
            typeof er.customGlbName === 'string' ? er.customGlbName.slice(0, 80) : undefined,
          appearance: sanitizeAvatarAppearance(
            (er.appearance && typeof er.appearance === 'object'
              ? er.appearance
              : {}) as Record<string, unknown>,
            sanitizedAppearance
          ),
          equippedItems: sanitizeAvatarEquipped(
            (er.equippedItems && typeof er.equippedItems === 'object'
              ? er.equippedItems
              : {}) as Record<string, unknown>,
            sanitizedEquipped
          ),
          createdAt: cleanText(er.createdAt, new Date().toISOString(), 40),
        };
      })
    : (existing.savedCharacters ?? []);

  const ownedSet = new Set<string>([
    ...STARTER_AVATAR_COSMETICS,
    ...(Array.isArray(existing.ownedCosmetics) ? existing.ownedCosmetics : []),
  ]);

  const category = pickFrom<AvatarCategoryId>(
    rec.category,
    AVATAR_CATEGORY_IDS,
    existing.category ?? 'female'
  );

  const updated: UserAvatarProfile = {
    avatarId: existing.avatarId,
    userId,
    displayName: cleanText(rec.displayName, existing.displayName, 48),
    category,
    fantasyType:
      category === 'fantasy'
        ? pickFrom<FantasyArchetypeId>(
            rec.fantasyType,
            FANTASY_TYPE_IDS,
            existing.fantasyType ?? 'elf'
          )
        : undefined,
    facePreset: pickFrom<AvatarFacePresetId>(
      rec.facePreset,
      FACE_PRESET_IDS,
      existing.facePreset ?? 'classic'
    ),
    modelId: pickFrom<AvatarBaseModelId>(rec.modelId, BASE_MODEL_IDS, existing.modelId),
    customGlbId:
      typeof rec.customGlbId === 'string' && rec.customGlbId.trim()
        ? rec.customGlbId.trim().slice(0, 64)
        : undefined,
    customGlbName:
      typeof rec.customGlbName === 'string' && rec.customGlbName.trim()
        ? rec.customGlbName.trim().slice(0, 80)
        : undefined,
    appearance: sanitizedAppearance,
    equippedItems: sanitizedEquipped,
    animationPreferences: {
      defaultIdle: pickFrom<AvatarAnimationId>(
        rawAnim.defaultIdle,
        AVATAR_ANIM_IDS,
        existing.animationPreferences.defaultIdle
      ),
      greetingEmote: pickFrom<AvatarAnimationId>(
        rawAnim.greetingEmote,
        AVATAR_ANIM_IDS,
        existing.animationPreferences.greetingEmote
      ),
      showPetBesideAvatar:
        typeof rawAnim.showPetBesideAvatar === 'boolean'
          ? rawAnim.showPetBesideAvatar
          : existing.animationPreferences.showPetBesideAvatar,
    },
    savedOutfits,
    savedCharacters,
    ownedCosmetics: Array.from(ownedSet),
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  store[userId] = updated;
  writeJsonStore(AVATARS_FILE, store);
  return updated;
}

// ============================================================================
// AI PET CRUD (Completely Independent from User Avatar)
// ============================================================================

const PET_PERSONALITY_IDS = PET_PERSONALITIES.map((p) => p.id);
const PET_SKIN_IDS = PET_SKIN_PRESETS.map((s) => s.id);
const PET_EYE_IDS = PET_EYE_STYLES.map((e) => e.id);
const PET_OUTFIT_IDS = PET_OUTFITS.map((o) => o.id);
const PET_ACC_IDS = PET_ACCESSORIES.map((a) => a.id);
const PET_MOTION_IDS = PET_STUDIO_MOTIONS.map((m) => m.id);

function mergePetInventory(
  existing: AiPetProfile['inventory'] | undefined
): AiPetProfile['inventory'] {
  const starter = createStarterPetInventory();
  if (!Array.isArray(existing) || existing.length === 0) return starter;
  const unlockedKeys = new Set(existing.filter((i) => i.unlocked).map((i) => `${i.slot}:${i.itemKey}`));
  return starter.map((item) => ({
    ...item,
    unlocked: item.unlocked || unlockedKeys.has(`${item.slot}:${item.itemKey}`),
  }));
}

export function getUserAiPet(userId: string): AiPetProfile {
  const store = readJsonStore<AiPetProfile>(PETS_FILE);
  if (store[userId]) {
    return {
      ...store[userId],
      inventory: mergePetInventory(store[userId].inventory),
    };
  }
  const created = createDefaultAiPetProfile(userId);
  store[userId] = created;
  writeJsonStore(PETS_FILE, store);
  return created;
}

export function saveUserAiPet(userId: string, raw: unknown): AiPetProfile {
  const store = readJsonStore<AiPetProfile>(PETS_FILE);
  const existing = store[userId] ?? createDefaultAiPetProfile(userId);
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawApp =
    rec.appearance && typeof rec.appearance === 'object'
      ? (rec.appearance as Record<string, unknown>)
      : {};
  const rawEq =
    rec.equippedItems && typeof rec.equippedItems === 'object'
      ? (rec.equippedItems as Record<string, unknown>)
      : {};
  const rawMem =
    rec.memorySettings && typeof rec.memorySettings === 'object'
      ? (rec.memorySettings as Record<string, unknown>)
      : {};
  const rawAnim =
    rec.animationPreferences && typeof rec.animationPreferences === 'object'
      ? (rec.animationPreferences as Record<string, unknown>)
      : {};

  const speciesCandidate = String(rec.species || existing.species) as PetSpeciesId;
  const species: PetSpeciesId =
    speciesCandidate in PET_SPECIES_MAP ? speciesCandidate : existing.species;

  const updated: AiPetProfile = {
    petId: existing.petId,
    userId,
    species,
    modelId: `procedural-${species}-v2`,
    petName: cleanText(rec.petName, existing.petName, 40),
    personality: pickFrom<PetPersonalityTrait>(
      rec.personality,
      PET_PERSONALITY_IDS,
      existing.personality
    ),
    appearance: {
      skinPreset: pickFrom<PetSkinPresetId>(
        rawApp.skinPreset,
        PET_SKIN_IDS,
        existing.appearance.skinPreset
      ),
      primaryColor: pickHex(rawApp.primaryColor, existing.appearance.primaryColor),
      secondaryColor: pickHex(rawApp.secondaryColor, existing.appearance.secondaryColor),
      accentColor: pickHex(rawApp.accentColor, existing.appearance.accentColor),
      eyeColor: pickHex(rawApp.eyeColor, existing.appearance.eyeColor),
      eyeStyle: pickFrom<PetEyeStyleId>(
        rawApp.eyeStyle,
        PET_EYE_IDS,
        existing.appearance.eyeStyle
      ),
    },
    equippedItems: {
      outfit: pickFrom<PetOutfitId>(rawEq.outfit, PET_OUTFIT_IDS, existing.equippedItems.outfit),
      accessory: pickFrom<PetAccessoryId>(
        rawEq.accessory,
        PET_ACC_IDS,
        existing.equippedItems.accessory
      ),
    },
    inventory: mergePetInventory(existing.inventory),
    memorySettings: {
      enabled:
        typeof rawMem.enabled === 'boolean' ? rawMem.enabled : existing.memorySettings.enabled,
      requireExplicitApproval:
        typeof rawMem.requireExplicitApproval === 'boolean'
          ? rawMem.requireExplicitApproval
          : true,
    },
    animationPreferences: {
      defaultIdle: pickFrom<PetMotionId>(
        rawAnim.defaultIdle,
        PET_MOTION_IDS,
        existing.animationPreferences?.defaultIdle ?? 'idle'
      ),
      greetingMotion: pickFrom<PetMotionId>(
        rawAnim.greetingMotion,
        PET_MOTION_IDS,
        existing.animationPreferences?.greetingMotion ?? 'wave'
      ),
    },
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  store[userId] = updated;
  writeJsonStore(PETS_FILE, store);
  return updated;
}

// ============================================================================
// LIVING UNIVERSE EXPLORATION PROGRESSION & COSMETIC UNLOCK SYNC
// ============================================================================

const VALID_ZONE_IDS = new Set<UniverseZoneId>(LIVING_UNIVERSE_ZONES.map((z) => z.id));
const VALID_RELIC_IDS = new Set<string>(WORLD_RELICS.map((r) => r.id));

function syncUnlockedCosmeticsToProfiles(userId: string, unlockedIds: string[]): void {
  if (unlockedIds.length === 0) return;

  // Sync Avatar unlocks
  const avatarUnlocks = unlockedIds.filter((id) => id.startsWith('avatar:'));
  if (avatarUnlocks.length > 0) {
    const avatarStore = readJsonStore<UserAvatarProfile>(AVATARS_FILE);
    const avatar = avatarStore[userId] ?? createDefaultAvatarProfile(userId);
    const owned = new Set([...STARTER_AVATAR_COSMETICS, ...(avatar.ownedCosmetics ?? [])]);
    let changed = false;
    for (const id of avatarUnlocks) {
      if (!owned.has(id)) {
        owned.add(id);
        changed = true;
      }
    }
    if (changed) {
      avatarStore[userId] = {
        ...avatar,
        ownedCosmetics: Array.from(owned),
        updatedAt: new Date().toISOString(),
      };
      writeJsonStore(AVATARS_FILE, avatarStore);
    }
  }

  // Sync Pet unlocks
  const petUnlocks = unlockedIds.filter((id) => id.startsWith('pet:'));
  if (petUnlocks.length > 0) {
    const petStore = readJsonStore<AiPetProfile>(PETS_FILE);
    const pet = petStore[userId] ?? createDefaultAiPetProfile(userId);
    const inv = mergePetInventory(pet.inventory);
    let changed = false;
    const nextInv = inv.map((item) => {
      const unlockKey =
        item.slot === 'skin'
          ? `pet:skin:${item.itemKey}`
          : item.slot === 'accessory'
            ? `pet:acc:${item.itemKey}`
            : `pet:outfit:${item.itemKey}`;
      if (!item.unlocked && petUnlocks.includes(unlockKey)) {
        changed = true;
        return { ...item, unlocked: true };
      }
      return item;
    });
    if (changed) {
      petStore[userId] = {
        ...pet,
        inventory: nextInv,
        updatedAt: new Date().toISOString(),
      };
      writeJsonStore(PETS_FILE, petStore);
    }
  }
}

export function getUserWorldProgress(userId: string): WorldProgressionState {
  const store = readJsonStore<WorldProgressionState>(WORLD_PROGRESS_FILE);
  if (store[userId]) return store[userId];
  const created = createDefaultWorldProgression(userId);
  store[userId] = created;
  writeJsonStore(WORLD_PROGRESS_FILE, store);
  return created;
}

export function saveUserWorldProgress(userId: string, raw: unknown): WorldProgressionState {
  const store = readJsonStore<WorldProgressionState>(WORLD_PROGRESS_FILE);
  const existing = store[userId] ?? createDefaultWorldProgression(userId);
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  const discoveredSet = new Set<UniverseZoneId>(existing.discoveredZones);
  if (Array.isArray(rec.discoveredZones)) {
    for (const z of rec.discoveredZones) {
      if (typeof z === 'string' && VALID_ZONE_IDS.has(z as UniverseZoneId)) {
        discoveredSet.add(z as UniverseZoneId);
      }
    }
  }

  const relicSet = new Set<string>(existing.collectedRelics);
  if (Array.isArray(rec.collectedRelics)) {
    for (const r of rec.collectedRelics) {
      if (typeof r === 'string' && VALID_RELIC_IDS.has(r)) {
        relicSet.add(r);
      }
    }
  }

  const challengeSet = new Set<string>(existing.completedChallenges);
  if (Array.isArray(rec.completedChallenges)) {
    for (const c of rec.completedChallenges.slice(0, 30)) {
      if (typeof c === 'string' && c.trim()) {
        challengeSet.add(c.trim().slice(0, 64));
      }
    }
  }

  const rawXp = Number(rec.xp);
  const xp = Number.isFinite(rawXp)
    ? Math.max(existing.xp, Math.min(25000, Math.round(rawXp)))
    : existing.xp;

  const dailyChallengeDate =
    typeof rec.dailyChallengeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rec.dailyChallengeDate)
      ? rec.dailyChallengeDate
      : existing.dailyChallengeDate;

  const draft: WorldProgressionState = {
    userId,
    xp,
    rank: computeExplorerRank(xp),
    discoveredZones: Array.from(discoveredSet),
    collectedRelics: Array.from(relicSet),
    completedChallenges: Array.from(challengeSet),
    unlockedCosmetics: existing.unlockedCosmetics,
    dailyChallengeDate,
    updatedAt: new Date().toISOString(),
  };

  draft.unlockedCosmetics = evaluateUnlockedCosmetics(draft);
  store[userId] = draft;
  writeJsonStore(WORLD_PROGRESS_FILE, store);
  syncUnlockedCosmeticsToProfiles(userId, draft.unlockedCosmetics);
  return draft;
}

// ============================================================================
// USER-SAVED MULTI-GENRE GAMES CRUD (Strictly Scoped to Verified userId)
// ============================================================================

const MAX_GAMES_PER_USER = 30;

export function listUserGames(userId: string): SavedPlayableGame[] {
  const store = readJsonStore<SavedPlayableGame[]>(USER_GAMES_FILE);
  return Array.isArray(store[userId]) ? store[userId] : [];
}

export function saveUserGame(userId: string, raw: unknown): SavedPlayableGame {
  const store = readJsonStore<SavedPlayableGame[]>(USER_GAMES_FILE);
  const list = Array.isArray(store[userId]) ? store[userId] : [];
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const id = cleanText(rec.id, `game_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`, 64);
  const nowIso = new Date().toISOString();

  const sanitized: SavedPlayableGame = {
    ...(rec as unknown as SavedPlayableGame),
    id,
    title: cleanText(rec.title, 'Untitled Zynora Game', 60),
    genre: cleanText(rec.genre, 'Exploration', 40),
    tagline: cleanText(rec.tagline, 'Playable game built in Zynora Game Studio.', 180),
    objective: cleanText(rec.objective, 'Complete the objective to win.', 200),
    playerName: cleanText(rec.playerName ?? rec.characterName, 'Explorer', 40),
    collectibleName: cleanText(rec.collectibleName, 'Lumina Shard', 40),
    hazardName: cleanText(rec.hazardName, 'Hazard', 40),
    accentColor: pickHex(rec.accentColor, '#22D3EE'),
    secondaryColor: pickHex(rec.secondaryColor, '#8B5CF6'),
    speed: Math.min(10, Math.max(1, Number(rec.speed) || 5)),
    hazardRate: Math.min(8, Math.max(1, Number(rec.hazardRate) || 3)),
    targetScore: Math.min(1000, Math.max(50, Number(rec.targetScore) || 200)),
    createdAt: cleanText(rec.createdAt, nowIso, 40),
    updatedAt: nowIso,
  };

  const filtered = list.filter((g) => g.id !== id);
  store[userId] = [sanitized, ...filtered].slice(0, MAX_GAMES_PER_USER);
  writeJsonStore(USER_GAMES_FILE, store);
  return sanitized;
}

export function deleteUserGame(userId: string, gameId: string): boolean {
  const store = readJsonStore<SavedPlayableGame[]>(USER_GAMES_FILE);
  const list = Array.isArray(store[userId]) ? store[userId] : [];
  const next = list.filter((g) => g.id !== gameId);
  if (next.length === list.length) return false;
  store[userId] = next;
  writeJsonStore(USER_GAMES_FILE, store);
  return true;
}

// ============================================================================
// PRIVATE PET MEMORY CRUD (Explicitly User-Approved & User-Scoped)
// ============================================================================

const MEMORY_CATEGORIES = ['Preference', 'Creative Style', 'Personal Note'] as const;

export function listUserPetMemories(userId: string): PetMemoryRecord[] {
  const store = readJsonStore<PetMemoryRecord[]>(MEMORIES_FILE);
  return Array.isArray(store[userId]) ? store[userId] : [];
}

export function createUserPetMemory(
  userId: string,
  petId: string,
  input: { content: string; category?: string; userApproved?: boolean }
): PetMemoryRecord {
  const store = readJsonStore<PetMemoryRecord[]>(MEMORIES_FILE);
  const list = Array.isArray(store[userId]) ? store[userId] : [];
  const now = new Date().toISOString();
  const record: PetMemoryRecord = {
    memoryId: `mem_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    userId,
    petId: cleanText(petId, 'pet_default', 48),
    content: cleanText(input.content, '', 240),
    category: pickFrom(input.category, MEMORY_CATEGORIES, 'Preference'),
    userApproved: input.userApproved !== false,
    createdAt: now,
    updatedAt: now,
  };
  store[userId] = [record, ...list].slice(0, MAX_MEMORIES_PER_USER);
  writeJsonStore(MEMORIES_FILE, store);
  return record;
}

export function updateUserPetMemory(
  userId: string,
  memoryId: string,
  patch: { content?: string; userApproved?: boolean }
): PetMemoryRecord | null {
  const store = readJsonStore<PetMemoryRecord[]>(MEMORIES_FILE);
  const list = Array.isArray(store[userId]) ? store[userId] : [];
  const idx = list.findIndex((m) => m.memoryId === memoryId && m.userId === userId);
  if (idx === -1) return null;

  const current = list[idx];
  const updated: PetMemoryRecord = {
    ...current,
    content:
      typeof patch.content === 'string' && patch.content.trim()
        ? patch.content.trim().slice(0, 240)
        : current.content,
    userApproved:
      typeof patch.userApproved === 'boolean' ? patch.userApproved : current.userApproved,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  store[userId] = list;
  writeJsonStore(MEMORIES_FILE, store);
  return updated;
}

export function deleteUserPetMemory(userId: string, memoryId: string): boolean {
  const store = readJsonStore<PetMemoryRecord[]>(MEMORIES_FILE);
  const list = Array.isArray(store[userId]) ? store[userId] : [];
  const next = list.filter((m) => !(m.memoryId === memoryId && m.userId === userId));
  if (next.length === list.length) return false;
  store[userId] = next;
  writeJsonStore(MEMORIES_FILE, store);
  return true;
}

export function clearUserPetMemories(userId: string): void {
  const store = readJsonStore<PetMemoryRecord[]>(MEMORIES_FILE);
  store[userId] = [];
  writeJsonStore(MEMORIES_FILE, store);
}

// ============================================================================
// ZYNORA WORLD: MULTI-PROJECT BUILDING SYSTEM CRUD (Strictly User-Scoped)
// ============================================================================

const MAX_BUILDINGS_PER_USER = 16;
const MAX_OBJECTS_PER_BUILDING = 120;
const WORLD_BOUND_MAX = 118;

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
}

export function listUserBuildings(userId: string): UserBuildingProject[] {
  const store = readJsonStore<UserBuildingProject[]>(WORLD_BUILDINGS_FILE);
  if (Array.isArray(store[userId]) && store[userId].length > 0) {
    return store[userId];
  }
  const starter = [createDefaultBuildingProject(userId)];
  store[userId] = starter;
  writeJsonStore(WORLD_BUILDINGS_FILE, store);
  return starter;
}

export function saveUserBuilding(userId: string, raw: unknown): UserBuildingProject {
  const store = readJsonStore<UserBuildingProject[]>(WORLD_BUILDINGS_FILE);
  const list = Array.isArray(store[userId]) ? store[userId] : [];
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const id = cleanText(rec.id, `bld_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`, 64);
  const regionCand = String(rec.regionId || 'modern-city') as WorldRegionId;
  const regionId: WorldRegionId = regionCand in ZYNORA_REGION_MAP ? regionCand : 'modern-city';

  const rawObjs = Array.isArray(rec.objects) ? rec.objects.slice(0, MAX_OBJECTS_PER_BUILDING) : [];
  const objects: PlacedBuildObject[] = [];
  for (let i = 0; i < rawObjs.length; i++) {
    const entry = rawObjs[i];
    if (!entry || typeof entry !== 'object') continue;
    const o = entry as Record<string, unknown>;
    const catId = String(o.catalogId || '') as BuildCatalogId;
    const spec = BUILD_CATALOG_MAP[catId];
    if (!spec) continue;
    const oRegCand = String(o.regionId || regionId) as WorldRegionId;
    objects.push({
      id: cleanText(o.id, `obj_${Date.now()}_${i}`, 64),
      catalogId: catId,
      regionId: oRegCand in ZYNORA_REGION_MAP ? oRegCand : regionId,
      x: clampNum(o.x, -WORLD_BOUND_MAX, WORLD_BOUND_MAX, 0),
      y: clampNum(o.y, -1, 30, 0),
      z: clampNum(o.z, -WORLD_BOUND_MAX, WORLD_BOUND_MAX, 0),
      rotationY: clampNum(o.rotationY, -Math.PI * 4, Math.PI * 4, 0),
      scale: clampNum(o.scale, 0.5, 2.5, 1),
      colorHex: pickHex(o.colorHex, spec.defaultColor),
    });
  }

  const rawInt =
    rec.interiorStyle && typeof rec.interiorStyle === 'object'
      ? (rec.interiorStyle as Record<string, unknown>)
      : {};
  const lightTone =
    rawInt.lightingTone === 'daylight' || rawInt.lightingTone === 'aurora'
      ? rawInt.lightingTone
      : 'warm';
  const visibility =
    rec.visibility === 'friends' || rec.visibility === 'neighborhood' ? rec.visibility : 'private';

  const nowIso = new Date().toISOString();
  const project: UserBuildingProject = {
    id,
    userId,
    name: cleanText(rec.name, 'Untitled Creation', 56),
    regionId,
    objects,
    interiorStyle: {
      wallColor: pickHex(rawInt.wallColor, DEFAULT_INTERIOR_STYLE.wallColor),
      floorColor: pickHex(rawInt.floorColor, DEFAULT_INTERIOR_STYLE.floorColor),
      lightingTone: lightTone,
    },
    visibility,
    neighborhoodId:
      typeof rec.neighborhoodId === 'string' ? rec.neighborhoodId.trim().slice(0, 48) : undefined,
    createdAt: cleanText(rec.createdAt, nowIso, 40),
    updatedAt: nowIso,
  };

  const filtered = list.filter((b) => b.id !== id);
  store[userId] = [project, ...filtered].slice(0, MAX_BUILDINGS_PER_USER);
  writeJsonStore(WORLD_BUILDINGS_FILE, store);
  return project;
}

export function deleteUserBuilding(userId: string, buildingId: string): boolean {
  const store = readJsonStore<UserBuildingProject[]>(WORLD_BUILDINGS_FILE);
  const list = Array.isArray(store[userId]) ? store[userId] : [];
  const next = list.filter((b) => b.id !== buildingId);
  if (next.length === list.length) return false;
  store[userId] = next;
  writeJsonStore(WORLD_BUILDINGS_FILE, store);
  return true;
}

// ============================================================================
// ZYNORA WORLD: MYSTERIES, CLUES & REWARD PERSISTENCE (Strictly User-Scoped)
// ============================================================================

export function getUserMysteryProgress(userId: string): UserMysteryProgress {
  const store = readJsonStore<UserMysteryProgress>(WORLD_MYSTERIES_FILE);
  if (store[userId]) {
    return {
      ...createDefaultMysteryProgress(userId),
      ...store[userId],
      userId,
    };
  }
  const created = createDefaultMysteryProgress(userId);
  store[userId] = created;
  writeJsonStore(WORLD_MYSTERIES_FILE, store);
  return created;
}

export function saveUserMysteryProgress(userId: string, raw: unknown): UserMysteryProgress {
  const store = readJsonStore<UserMysteryProgress>(WORLD_MYSTERIES_FILE);
  const existing = store[userId] ?? createDefaultMysteryProgress(userId);
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  const discoveredClues: Record<string, string[]> = { ...existing.discoveredClues };
  if (rec.discoveredClues && typeof rec.discoveredClues === 'object') {
    for (const [mId, clueArr] of Object.entries(rec.discoveredClues as Record<string, unknown>)) {
      if (!Array.isArray(clueArr)) continue;
      const cleanId = mId.trim().slice(0, 64);
      if (!cleanId) continue;
      const prev = new Set(discoveredClues[cleanId] ?? []);
      for (const cid of clueArr.slice(0, 12)) {
        if (typeof cid === 'string' && cid.trim()) prev.add(cid.trim().slice(0, 64));
      }
      discoveredClues[cleanId] = Array.from(prev);
    }
  }

  const solvedSet = new Set<string>(existing.solvedMysteries);
  if (Array.isArray(rec.solvedMysteries)) {
    for (const sid of rec.solvedMysteries.slice(0, 40)) {
      if (typeof sid === 'string' && sid.trim()) solvedSet.add(sid.trim().slice(0, 64));
    }
  }

  const titlesSet = new Set<string>(existing.earnedTitles);
  if (Array.isArray(rec.earnedTitles)) {
    for (const t of rec.earnedTitles.slice(0, 40)) {
      if (typeof t === 'string' && t.trim()) titlesSet.add(t.trim().slice(0, 48));
    }
  }

  const customMysteries: MysteryCase[] = Array.isArray(rec.customMysteries)
    ? (rec.customMysteries as MysteryCase[]).slice(0, 12)
    : existing.customMysteries;

  const updated: UserMysteryProgress = {
    userId,
    discoveredClues,
    solvedMysteries: Array.from(solvedSet),
    earnedTitles: Array.from(titlesSet),
    activeMysteryId:
      typeof rec.activeMysteryId === 'string' ? rec.activeMysteryId.slice(0, 64) : existing.activeMysteryId,
    customMysteries,
    updatedAt: new Date().toISOString(),
  };

  store[userId] = updated;
  writeJsonStore(WORLD_MYSTERIES_FILE, store);

  // Automatically unlock Avatar & Pet cosmetic rewards for solved handcrafted mysteries!
  const unlockedRewardKeys: string[] = [];
  for (const m of HANDCRAFTED_MYSTERIES) {
    if (solvedSet.has(m.id) && m.rewardUnlockKey) {
      unlockedRewardKeys.push(m.rewardUnlockKey);
    }
  }
  if (unlockedRewardKeys.length > 0) {
    syncUnlockedCosmeticsToProfiles(userId, unlockedRewardKeys);
  }

  return updated;
}
