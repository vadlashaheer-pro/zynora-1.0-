import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  INITIAL_CONVERSATION,
  INITIAL_CREATORS,
  INITIAL_DRAFTS,
  INITIAL_GAMES,
  INITIAL_MARKET_ITEMS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PET,
  INITIAL_POSTS,
  INITIAL_SETTINGS,
  INITIAL_SHORTS,
  INITIAL_USER,
} from '../data/mockUniverse';
import type { PetAnimationCommand } from '../data/platformRegistry';
import {
  WORLD_CATALOG_MAP,
  createDefaultPersonalWorld,
  normalizeOwnerKey,
} from '../data/worldPresets';
import type {
  PersonalWorldState,
  WorldCatalogId,
  WorldLayoutSnapshot,
  WorldPlacedItem,
} from '../types/world';
import {
  PET_SPECIES_MAP,
  STARTER_AVATAR_COSMETICS,
  createDefaultAiPetProfile,
  createDefaultAvatarProfile,
} from '../data/characterCatalogs';
import {
  UNIVERSE_ZONE_MAP,
  WORLD_COSMETIC_REWARDS,
  computeExplorerRank,
  createDefaultWorldProgression,
  evaluateUnlockedCosmetics,
} from '../data/livingUniverseZones';
import type {
  AiPetProfile,
  PetMemoryRecord,
  UserAvatarProfile,
} from '../types/characters';
import type { UniverseZoneId, WorldProgressionState } from '../types/universe';
import type {
  MysteryCase,
  UserBuildingProject,
  UserMysteryProgress,
  WorldRegionId,
} from '../types/zynoraWorld';
import { ZYNORA_REGION_MAP, createDefaultMysteryProgress } from '../data/zynoraWorldData';
import {
  createDefaultGarageState,
  createDefaultVehicleProfile,
} from '../data/vehicleCatalog';
import type {
  UserVehicleGarageState,
  VehicleCategoryId,
  VehicleCustomizationProfile,
} from '../types/vehicles';
import type {
  ChatLatencyMetrics,
  ChatPreviewCard,
  ConversationMessage,
  CreatorProfile,
  FeedPost,
  GameItem,
  MarketItem,
  NotificationItem,
  PetAnimationSignal,
  PetCompanion,
  SavedGeneratedImage,
  SavedPlayableGame,
  SavedStory,
  ShortItem,
  StudioDraft,
  StudioPrefillState,
  StudioType,
  ToolActivityItem,
  UserProfile,
  UserSettings,
} from '../types/zynora';

interface ToastMessage {
  id: string;
  message: string;
}

export interface PetChatRateLimit {
  limit: number;
  remaining: number;
  windowSeconds: number;
  resetAt: string;
}

export interface StudioProvidersStatus {
  textAndStory: { configured: boolean; model: string };
  image: { configured: boolean; provider: string | null; requirement: string };
  video: { configured: boolean; provider: string | null; requirement: string };
  game: { configured: boolean; aiDesignerConfigured: boolean; engine: string };
}

export interface PetChatStatus {
  checked: boolean;
  configured: boolean;
  model: string;
  streaming: boolean;
  providers: StudioProvidersStatus | null;
  rateLimit: PetChatRateLimit | null;
}

export interface PetChatError {
  message: string;
  code: string;
  failedMessage?: string;
}

interface AgentActionPayload {
  type:
    | 'navigate'
    | 'animate_pet'
    | 'open_notifications'
    | 'save_story'
    | 'save_game'
    | 'save_image'
    | 'prefill_image_studio'
    | 'prefill_video_studio'
    | 'launch_game';
  payload: Record<string, unknown>;
  label: string;
}

interface ZynoraContextValue {
  user: UserProfile;
  pet: PetCompanion;
  petAnimation: PetAnimationSignal;
  triggerPetAnimation: (command: PetAnimationCommand) => void;
  posts: FeedPost[];
  creators: CreatorProfile[];
  shorts: ShortItem[];
  games: GameItem[];
  marketItems: MarketItem[];
  notifications: NotificationItem[];
  notificationsOpen: boolean;
  setNotificationsOpen: (open: boolean) => void;
  aetherDrawerOpen: boolean;
  setAetherDrawerOpen: (open: boolean) => void;
  conversation: ConversationMessage[];
  petChatStatus: PetChatStatus;
  petChatLoading: boolean;
  petChatError: PetChatError | null;
  drafts: StudioDraft[];
  savedStories: SavedStory[];
  activeStoryId: string | null;
  setActiveStoryId: (id: string | null) => void;
  savedGames: SavedPlayableGame[];
  savedImages: SavedGeneratedImage[];
  studioPrefill: StudioPrefillState;
  launchGameId: string | null;
  setLaunchGameId: (id: string | null) => void;
  settings: UserSettings;
  unreadNotificationsCount: number;
  toasts: ToastMessage[];
  registerNavigator: (fn: (route: string) => void) => void;
  showToast: (message: string) => void;
  dismissToast: (id: string) => void;
  addNotification: (input: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => void;
  signInPreview: (payload: { email: string; displayName?: string; username?: string }) => void;
  signOutPreview: () => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  updatePet: (patch: Partial<PetCompanion>) => void;
  updatePetMemory: (memoryId: string, summary: string) => void;
  deletePetMemory: (memoryId: string) => void;
  clearAllPetMemories: () => void;
  togglePostLike: (postId: string) => void;
  togglePostBookmark: (postId: string) => void;
  addPostComment: (postId: string, text: string) => void;
  deletePost: (postId: string) => void;
  publishCreationToFeed: (input: {
    title: string;
    caption: string;
    studio: StudioType;
    category: FeedPost['category'];
    mediaUrl?: string;
  }) => void;
  publishShortItem: (input: {
    title: string;
    description: string;
    duration: string;
    category: string;
    mediaUrl?: string;
  }) => void;
  toggleCreatorFollow: (creatorId: string) => void;
  toggleShortLike: (shortId: string) => void;
  toggleShortBookmark: (shortId: string) => void;
  addShortComment: (shortId: string, text: string) => void;
  toggleMarketWishlist: (itemId: string) => void;
  saveStudioDraft: (draft: Omit<StudioDraft, 'id' | 'createdAt'>) => void;
  deleteStudioDraft: (draftId: string) => void;
  addSavedStory: (story: SavedStory) => void;
  updateSavedStory: (storyId: string, patch: Partial<SavedStory>) => void;
  deleteSavedStory: (storyId: string) => void;
  addSavedGame: (game: SavedPlayableGame) => void;
  updateSavedGame: (gameId: string, patch: Partial<SavedPlayableGame>) => void;
  deleteSavedGame: (gameId: string) => void;
  addSavedImage: (image: SavedGeneratedImage) => void;
  deleteSavedImage: (imageId: string) => void;
  sendPetMessage: (text: string) => Promise<boolean>;
  retryLastPetMessage: () => Promise<boolean>;
  dismissPetChatError: () => void;
  clearPetConversation: () => void;
  refreshPetChatStatus: () => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: <K extends keyof UserSettings>(
    section: K,
    patch: Partial<UserSettings[K]>
  ) => void;
  personalWorld: PersonalWorldState;
  worldSyncStatus: 'local' | 'synced' | 'saving';
  updatePersonalWorld: (
    patch: Partial<
      Pick<
        PersonalWorldState,
        'worldName' | 'presetId' | 'houseAccentColor' | 'lightingMood' | 'lightIntensity'
      >
    >
  ) => void;
  addWorldItem: (catalogId: WorldCatalogId, x: number, z: number) => string;
  updateWorldItem: (
    itemId: string,
    patch: Partial<Pick<WorldPlacedItem, 'x' | 'z' | 'rotationY' | 'colorHex' | 'label'>>
  ) => void;
  removeWorldItem: (itemId: string) => void;
  saveWorldLayout: (name: string) => void;
  restoreWorldLayout: (layoutId: string) => void;
  deleteWorldLayout: (layoutId: string) => void;
  resetPersonalWorld: () => void;
  // Living Universe Exploration Progression & Unlocks (Phase 2.5)
  worldProgress: WorldProgressionState;
  recordZoneDiscovery: (zoneId: UniverseZoneId) => Promise<void>;
  collectWorldRelic: (relicId: string, xpReward: number) => Promise<void>;
  completeWorldChallenge: (challengeId: string, xpReward: number) => Promise<void>;
  claimDailyWorldChallenge: () => Promise<void>;
  // Independent Phase 2 Personal Avatar, AI Pet, and Private Pet Memory Systems
  userAvatar: UserAvatarProfile;
  aiPet: AiPetProfile;
  petMemories: PetMemoryRecord[];
  saveUserAvatarProfile: (next: UserAvatarProfile) => Promise<boolean>;
  resetUserAvatarProfile: () => Promise<void>;
  saveAiPetProfile: (next: AiPetProfile) => Promise<boolean>;
  resetAiPetProfile: () => Promise<void>;
  addApprovedPetMemory: (
    content: string,
    category?: PetMemoryRecord['category']
  ) => Promise<boolean>;
  editApprovedPetMemory: (
    memoryId: string,
    patch: { content?: string; userApproved?: boolean }
  ) => Promise<void>;
  removeApprovedPetMemory: (memoryId: string) => Promise<void>;
  clearApprovedPetMemories: () => Promise<void>;
  // Zynora World — Open-World Buildings & Mysteries
  userBuildings: UserBuildingProject[];
  mysteryProgress: UserMysteryProgress;
  discoveredOpenRegions: WorldRegionId[];
  saveUserBuildingProject: (project: UserBuildingProject) => Promise<UserBuildingProject | null>;
  deleteUserBuildingProject: (buildingId: string) => Promise<void>;
  discoverMysteryClue: (mysteryId: string, clueId: string, clueTitle?: string) => Promise<boolean>;
  solveMysteryCase: (mystery: MysteryCase) => Promise<boolean>;
  addCustomMystery: (mystery: MysteryCase) => Promise<void>;
  setActiveMysteryId: (mysteryId: string | null) => void;
  recordOpenWorldRegionVisit: (regionId: WorldRegionId) => void;
  // 3D Vehicle Garage & World Vehicle Sync
  vehicleGarage: UserVehicleGarageState;
  saveVehicleConfig: (config: VehicleCustomizationProfile) => void;
  resetVehicleConfig: (category: VehicleCategoryId) => void;
  toggleFavoriteVehicle: (category: VehicleCategoryId) => void;
  getAuthToken: () => Promise<string | null>;
  resetLocalPreview: () => void;
}

const STORAGE_KEY = 'zynora_platform_state_v2';
const WORLD_STORAGE_PREFIX = 'zynora_world_v1::';
const WORLD_PROGRESS_PREFIX = 'zynora_world_progress_v25::';
const WORLD_BUILDINGS_PREFIX = 'zynora_world_buildings_v3::';
const WORLD_MYSTERIES_PREFIX = 'zynora_world_mysteries_v3::';
const WORLD_REGIONS_PREFIX = 'zynora_world_regions_v3::';
const AVATAR_STORAGE_PREFIX = 'zynora_avatar_v2::';
const AIPET_STORAGE_PREFIX = 'zynora_aipet_v2::';
const PETMEM_STORAGE_PREFIX = 'zynora_petmem_v2::';
const VEHICLE_GARAGE_PREFIX = 'zynora_vehicle_garage_v4::';

function loadScopedJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadUserWorldFromStorage(
  ownerKey: string,
  displayName?: string
): { world: PersonalWorldState; existed: boolean } {
  try {
    const raw = window.localStorage.getItem(`${WORLD_STORAGE_PREFIX}${ownerKey}`);
    if (raw) {
      const parsed = JSON.parse(raw) as PersonalWorldState;
      if (parsed && Array.isArray(parsed.placedItems)) {
        return {
          world: {
            ...createDefaultPersonalWorld(ownerKey, displayName),
            ...parsed,
            ownerKey,
          },
          existed: true,
        };
      }
    }
  } catch {
    // Fall back to default world
  }
  return {
    world: createDefaultPersonalWorld(ownerKey, displayName),
    existed: false,
  };
}

interface PersistedState {
  user: UserProfile;
  pet: PetCompanion;
  posts: FeedPost[];
  creators: CreatorProfile[];
  shorts: ShortItem[];
  marketItems: MarketItem[];
  notifications: NotificationItem[];
  conversation: ConversationMessage[];
  drafts: StudioDraft[];
  savedStories: SavedStory[];
  savedGames: SavedPlayableGame[];
  savedImages: SavedGeneratedImage[];
  settings: UserSettings;
}

function loadState(): Partial<PersistedState> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return {};
  }
}

const ZynoraContext = createContext<ZynoraContextValue | null>(null);

export function ZynoraProvider({ children }: { children: React.ReactNode }) {
  const persisted = loadState();

  const [user, setUser] = useState<UserProfile>(persisted.user ?? INITIAL_USER);
  const [pet, setPet] = useState<PetCompanion>(persisted.pet ?? INITIAL_PET);
  const [petAnimation, setPetAnimation] = useState<PetAnimationSignal>({
    command: 'idle',
    seq: 0,
  });
  const [posts, setPosts] = useState<FeedPost[]>(persisted.posts ?? INITIAL_POSTS);
  const [creators, setCreators] = useState<CreatorProfile[]>(
    persisted.creators ?? INITIAL_CREATORS
  );
  const [shorts, setShorts] = useState<ShortItem[]>(persisted.shorts ?? INITIAL_SHORTS);
  const [games] = useState<GameItem[]>(INITIAL_GAMES);
  const [marketItems, setMarketItems] = useState<MarketItem[]>(
    persisted.marketItems ?? INITIAL_MARKET_ITEMS
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    persisted.notifications ?? INITIAL_NOTIFICATIONS
  );
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [aetherDrawerOpen, setAetherDrawerOpen] = useState(false);

  const [savedStories, setSavedStories] = useState<SavedStory[]>(
    persisted.savedStories ?? []
  );
  const [activeStoryId, setActiveStoryId] = useState<string | null>(
    persisted.savedStories?.[0]?.id ?? null
  );
  const [savedGames, setSavedGames] = useState<SavedPlayableGame[]>(
    persisted.savedGames ?? []
  );
  const [savedImages, setSavedImages] = useState<SavedGeneratedImage[]>(
    persisted.savedImages ?? []
  );
  const [studioPrefill, setStudioPrefill] = useState<StudioPrefillState>({});
  const [launchGameId, setLaunchGameId] = useState<string | null>(null);

  const [conversation, setConversation] = useState<ConversationMessage[]>(() => {
    const saved = persisted.conversation ?? INITIAL_CONVERSATION;
    return saved
      .filter((msg) => msg.id !== 'msg-1' && !msg.text.includes('(Preview Dialogue)'))
      .map((msg) => ({ ...msg, streaming: false }));
  });

  const conversationRef = useRef<ConversationMessage[]>(conversation);
  useEffect(() => {
    conversationRef.current = conversation;
  }, [conversation]);

  const navigatorRef = useRef<((route: string) => void) | null>(null);
  const registerNavigator = useCallback((fn: (route: string) => void) => {
    navigatorRef.current = fn;
  }, []);

  const [petChatStatus, setPetChatStatus] = useState<PetChatStatus>({
    checked: false,
    configured: false,
    model: 'gemini-3.1-flash-lite',
    streaming: true,
    providers: null,
    rateLimit: null,
  });
  const [petChatLoading, setPetChatLoading] = useState(false);
  const [petChatError, setPetChatError] = useState<PetChatError | null>(null);

  const [drafts, setDrafts] = useState<StudioDraft[]>(persisted.drafts ?? INITIAL_DRAFTS);
  const [settings, setSettings] = useState<UserSettings>(persisted.settings ?? INITIAL_SETTINGS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const worldOwnerKey = normalizeOwnerKey(user.email || user.username);
  const [personalWorld, setPersonalWorld] = useState<PersonalWorldState>(
    () => loadUserWorldFromStorage(worldOwnerKey, user.displayName).world
  );
  const [worldSyncStatus, setWorldSyncStatus] = useState<'local' | 'synced' | 'saving'>('local');
  const worldSyncTimerRef = useRef<number | null>(null);

  const persistPersonalWorld = useCallback(
    (next: PersonalWorldState) => {
      try {
        window.localStorage.setItem(
          `${WORLD_STORAGE_PREFIX}${next.ownerKey}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage quota issues
      }
      setWorldSyncStatus('saving');
      if (worldSyncTimerRef.current !== null) {
        window.clearTimeout(worldSyncTimerRef.current);
      }
      worldSyncTimerRef.current = window.setTimeout(() => {
        void fetch('/api/world', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ownerKey: next.ownerKey, world: next }),
        })
          .then((res) => {
            setWorldSyncStatus(res.ok ? 'synced' : 'local');
          })
          .catch(() => {
            setWorldSyncStatus('local');
          });
      }, 320);
    },
    []
  );

  // Switch & hydrate personal 3D world whenever authenticated user changes
  useEffect(() => {
    let cancelled = false;
    const localLoaded = loadUserWorldFromStorage(worldOwnerKey, user.displayName);
    setPersonalWorld(localLoaded.world);
    setWorldSyncStatus('local');

    void fetch(`/api/world?owner=${encodeURIComponent(worldOwnerKey)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { found?: boolean; world?: PersonalWorldState } | null) => {
        if (cancelled || !data?.found || !data.world) return;
        const serverTime = Date.parse(data.world.updatedAt || '') || 0;
        const localTime = localLoaded.existed
          ? Date.parse(localLoaded.world.updatedAt || '') || 0
          : 0;
        if (!localLoaded.existed || serverTime >= localTime) {
          setPersonalWorld(data.world);
          try {
            window.localStorage.setItem(
              `${WORLD_STORAGE_PREFIX}${worldOwnerKey}`,
              JSON.stringify(data.world)
            );
          } catch {
            // Ignore quota issues
          }
          setWorldSyncStatus('synced');
        }
      })
      .catch(() => {
        // Offline / local-only fallback
      });

    return () => {
      cancelled = true;
    };
  }, [worldOwnerKey, user.displayName]);

  useEffect(() => {
    return () => {
      if (worldSyncTimerRef.current !== null) {
        window.clearTimeout(worldSyncTimerRef.current);
      }
    };
  }, []);

  // --- Independent Phase 2 Character Systems & In-Memory Bearer Session ---
  const authTokenRef = useRef<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<UserAvatarProfile>(() =>
    loadScopedJson(
      `${AVATAR_STORAGE_PREFIX}${worldOwnerKey}`,
      createDefaultAvatarProfile(worldOwnerKey, user.displayName)
    )
  );
  const [aiPet, setAiPet] = useState<AiPetProfile>(() =>
    loadScopedJson(`${AIPET_STORAGE_PREFIX}${worldOwnerKey}`, createDefaultAiPetProfile(worldOwnerKey))
  );
  const [petMemories, setPetMemories] = useState<PetMemoryRecord[]>(() =>
    loadScopedJson<PetMemoryRecord[]>(`${PETMEM_STORAGE_PREFIX}${worldOwnerKey}`, [])
  );
  const [worldProgress, setWorldProgress] = useState<WorldProgressionState>(() =>
    loadScopedJson<WorldProgressionState>(
      `${WORLD_PROGRESS_PREFIX}${worldOwnerKey}`,
      createDefaultWorldProgression(worldOwnerKey)
    )
  );
  const [userBuildings, setUserBuildings] = useState<UserBuildingProject[]>(() =>
    loadScopedJson<UserBuildingProject[]>(`${WORLD_BUILDINGS_PREFIX}${worldOwnerKey}`, [])
  );
  const [mysteryProgress, setMysteryProgress] = useState<UserMysteryProgress>(() =>
    loadScopedJson<UserMysteryProgress>(
      `${WORLD_MYSTERIES_PREFIX}${worldOwnerKey}`,
      createDefaultMysteryProgress(worldOwnerKey)
    )
  );
  const [discoveredOpenRegions, setDiscoveredOpenRegions] = useState<WorldRegionId[]>(() =>
    loadScopedJson<WorldRegionId[]>(`${WORLD_REGIONS_PREFIX}${worldOwnerKey}`, ['modern-city'])
  );

  const ensureAuthToken = useCallback(async (): Promise<string | null> => {
    if (authTokenRef.current) return authTokenRef.current;
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email || `${user.username || 'explorer'}@zynora.local`,
          displayName: user.displayName,
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { token?: string };
      if (data.token) {
        authTokenRef.current = data.token;
        return data.token;
      }
    } catch {
      // Offline fallback
    }
    return null;
  }, [user.displayName, user.email, user.username]);

  // Re-issue session token & hydrate separate Avatar, AI Pet, Memories, World Progress, and Games per user
  useEffect(() => {
    let cancelled = false;
    authTokenRef.current = null;

    const cachedAvatar = loadScopedJson(
      `${AVATAR_STORAGE_PREFIX}${worldOwnerKey}`,
      createDefaultAvatarProfile(worldOwnerKey, user.displayName)
    );
    const cachedPet = loadScopedJson(
      `${AIPET_STORAGE_PREFIX}${worldOwnerKey}`,
      createDefaultAiPetProfile(worldOwnerKey)
    );
    const cachedMemories = loadScopedJson<PetMemoryRecord[]>(
      `${PETMEM_STORAGE_PREFIX}${worldOwnerKey}`,
      []
    );
    const cachedProgress = loadScopedJson<WorldProgressionState>(
      `${WORLD_PROGRESS_PREFIX}${worldOwnerKey}`,
      createDefaultWorldProgression(worldOwnerKey)
    );
    const cachedBuildings = loadScopedJson<UserBuildingProject[]>(
      `${WORLD_BUILDINGS_PREFIX}${worldOwnerKey}`,
      []
    );
    const cachedMysteries = loadScopedJson<UserMysteryProgress>(
      `${WORLD_MYSTERIES_PREFIX}${worldOwnerKey}`,
      createDefaultMysteryProgress(worldOwnerKey)
    );
    const cachedRegions = loadScopedJson<WorldRegionId[]>(
      `${WORLD_REGIONS_PREFIX}${worldOwnerKey}`,
      ['modern-city']
    );
    setUserAvatar(cachedAvatar);
    setAiPet(cachedPet);
    setPetMemories(cachedMemories);
    setWorldProgress(cachedProgress);
    setUserBuildings(cachedBuildings);
    setMysteryProgress(cachedMysteries);
    setDiscoveredOpenRegions(cachedRegions);

    void (async () => {
      const token = await ensureAuthToken();
      if (cancelled || !token) return;
      const headers = { Authorization: `Bearer ${token}` };

      try {
        const [avRes, petRes, memRes, progRes, gamesRes, bldRes, mysRes] = await Promise.all([
          fetch('/api/avatar', { headers }),
          fetch('/api/pet-profile', { headers }),
          fetch('/api/pet-memories', { headers }),
          fetch('/api/world-progress', { headers }),
          fetch('/api/games', { headers }),
          fetch('/api/world/buildings', { headers }),
          fetch('/api/world/mysteries', { headers }),
        ]);

        if (!cancelled && avRes.ok) {
          const data = (await avRes.json()) as { avatar?: UserAvatarProfile };
          if (data.avatar) {
            setUserAvatar(data.avatar);
            window.localStorage.setItem(
              `${AVATAR_STORAGE_PREFIX}${worldOwnerKey}`,
              JSON.stringify(data.avatar)
            );
          }
        }
        if (!cancelled && petRes.ok) {
          const data = (await petRes.json()) as { pet?: AiPetProfile };
          if (data.pet) {
            setAiPet(data.pet);
            window.localStorage.setItem(
              `${AIPET_STORAGE_PREFIX}${worldOwnerKey}`,
              JSON.stringify(data.pet)
            );
            setPet((prev) => ({
              ...prev,
              name: data.pet!.petName,
              speciesTitle: PET_SPECIES_MAP[data.pet!.species]?.name || prev.speciesTitle,
            }));
          }
        }
        if (!cancelled && memRes.ok) {
          const data = (await memRes.json()) as { memories?: PetMemoryRecord[] };
          if (Array.isArray(data.memories)) {
            setPetMemories(data.memories);
            window.localStorage.setItem(
              `${PETMEM_STORAGE_PREFIX}${worldOwnerKey}`,
              JSON.stringify(data.memories)
            );
          }
        }
        if (!cancelled && progRes.ok) {
          const data = (await progRes.json()) as { progress?: WorldProgressionState };
          if (data.progress) {
            setWorldProgress(data.progress);
            window.localStorage.setItem(
              `${WORLD_PROGRESS_PREFIX}${worldOwnerKey}`,
              JSON.stringify(data.progress)
            );
          }
        }
        if (!cancelled && gamesRes.ok) {
          const data = (await gamesRes.json()) as { games?: SavedPlayableGame[] };
          if (Array.isArray(data.games) && data.games.length > 0) {
            setSavedGames((prev) => {
              const serverIds = new Set(data.games!.map((g) => g.id));
              return [...data.games!, ...prev.filter((g) => !serverIds.has(g.id))];
            });
          }
        }
        if (!cancelled && bldRes.ok) {
          const data = (await bldRes.json()) as { buildings?: UserBuildingProject[] };
          if (Array.isArray(data.buildings)) {
            setUserBuildings(data.buildings);
            window.localStorage.setItem(
              `${WORLD_BUILDINGS_PREFIX}${worldOwnerKey}`,
              JSON.stringify(data.buildings)
            );
          }
        }
        if (!cancelled && mysRes.ok) {
          const data = (await mysRes.json()) as { progress?: UserMysteryProgress };
          if (data.progress) {
            setMysteryProgress(data.progress);
            window.localStorage.setItem(
              `${WORLD_MYSTERIES_PREFIX}${worldOwnerKey}`,
              JSON.stringify(data.progress)
            );
          }
        }
      } catch {
        // Keep local cache if offline
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ensureAuthToken, user.displayName, worldOwnerKey]);

  const triggerPetAnimation = useCallback((command: PetAnimationCommand) => {
    setPetAnimation((prev) => ({ command, seq: prev.seq + 1 }));
  }, []);

  const refreshPetChatStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/pet/status');
      if (!response.ok) {
        setPetChatStatus((prev) => ({ ...prev, checked: true, configured: false }));
        return;
      }
      const data = (await response.json()) as {
        configured?: boolean;
        model?: string;
        streaming?: boolean;
        providers?: StudioProvidersStatus;
        rateLimit?: PetChatRateLimit;
      };
      setPetChatStatus({
        checked: true,
        configured: Boolean(data.configured),
        model: data.model || 'gemini-3.1-flash-lite',
        streaming: data.streaming !== false,
        providers: data.providers ?? null,
        rateLimit: data.rateLimit ?? null,
      });
    } catch {
      setPetChatStatus((prev) => ({ ...prev, checked: true, configured: false }));
    }
  }, []);

  useEffect(() => {
    void refreshPetChatStatus();
  }, [refreshPetChatStatus]);

  useEffect(() => {
    try {
      const stateToSave: PersistedState = {
        user,
        pet,
        posts,
        creators,
        shorts,
        marketItems,
        notifications,
        conversation: conversation.filter((m) => !m.streaming).slice(-40),
        drafts,
        savedStories: savedStories.slice(0, 20),
        savedGames: savedGames.slice(0, 20),
        savedImages: savedImages.slice(0, 10),
        settings,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
    } catch {
      // Ignore storage quota issues
    }
  }, [
    user,
    pet,
    posts,
    creators,
    shorts,
    marketItems,
    notifications,
    conversation,
    drafts,
    savedStories,
    savedGames,
    savedImages,
    settings,
  ]);

  const showToast = useCallback((message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addNotification = useCallback(
    (input: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => {
      const item: NotificationItem = {
        ...input,
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        read: false,
      };
      setNotifications((prev) => [item, ...prev.slice(0, 24)]);
    },
    []
  );

  const signInPreview = (payload: {
    email: string;
    displayName?: string;
    username?: string;
  }) => {
    const cleanEmail = payload.email.trim();
    const fallbackName = cleanEmail.split('@')[0] || 'Explorer';
    const displayName = payload.displayName?.trim() || user.displayName || fallbackName;
    const username =
      payload.username?.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') ||
      user.username ||
      fallbackName.toLowerCase().replace(/[^a-z0-9_]/g, '');
    const initials = displayName
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    setUser((prev) => ({
      ...prev,
      email: cleanEmail,
      displayName,
      username,
      avatarInitials: initials || 'ZN',
      isAuthenticated: true,
    }));
    showToast(`Signed in as ${displayName} (local session).`);
  };

  const signOutPreview = () => {
    setUser((prev) => ({ ...prev, isAuthenticated: false }));
    showToast('Signed out of local session.');
  };

  const updateUserProfile = (patch: Partial<UserProfile>) => {
    setUser((prev) => {
      const updated = { ...prev, ...patch };
      if (patch.displayName) {
        const initials = patch.displayName
          .trim()
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        if (initials) updated.avatarInitials = initials;
      }
      return updated;
    });
    showToast('Profile details saved.');
  };

  const updatePet = (patch: Partial<PetCompanion>) => {
    setPet((prev) => ({ ...prev, ...patch }));
  };

  const updatePetMemory = (memoryId: string, summary: string) => {
    const clean = summary.trim();
    if (!clean) return;
    setPet((prev) => ({
      ...prev,
      memories: prev.memories.map((m) =>
        m.id === memoryId ? { ...m, summary: clean } : m
      ),
    }));
    showToast('Updated companion memory.');
  };

  const deletePetMemory = (memoryId: string) => {
    setPet((prev) => ({
      ...prev,
      memories: prev.memories.filter((m) => m.id !== memoryId),
    }));
    showToast('Memory removed from companion context.');
  };

  const clearAllPetMemories = () => {
    setPet((prev) => ({ ...prev, memories: [] }));
    showToast('All stored companion memories cleared.');
  };

  const togglePostLike = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              likedByMe: !post.likedByMe,
              likes: post.likedByMe ? Math.max(0, post.likes - 1) : post.likes + 1,
            }
          : post
      )
    );
  };

  const togglePostBookmark = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId ? { ...post, bookmarked: !post.bookmarked } : post
      )
    );
    showToast('Updated your saved creations.');
  };

  const addPostComment = (postId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              comments: [
                ...post.comments,
                {
                  id: `c-${Date.now()}`,
                  authorName: user.displayName,
                  authorHandle: user.username,
                  text: trimmed,
                  timestamp: 'Just now',
                },
              ],
            }
          : post
      )
    );
    showToast('Comment posted.');
  };

  const deletePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    showToast('Post deleted from feed.');
  };

  const publishCreationToFeed = (input: {
    title: string;
    caption: string;
    studio: StudioType;
    category: FeedPost['category'];
    mediaUrl?: string;
  }) => {
    const newPost: FeedPost = {
      id: `post-${Date.now()}`,
      authorName: user.displayName,
      authorHandle: user.username,
      authorInitials: user.avatarInitials,
      authorAccent: 'from-[#7C5CFF] to-[#22D3EE]',
      petName: pet.name,
      title: input.title.trim(),
      caption: input.caption.trim(),
      category: input.category,
      studioOrigin: input.studio,
      mediaUrl: input.mediaUrl,
      visualVariant:
        input.studio === 'game'
          ? 'constellation'
          : input.studio === 'story'
            ? 'waveform'
            : input.studio === 'shorts'
              ? 'prism'
              : 'aurora',
      createdAt: 'Just now',
      likes: 0,
      likedByMe: false,
      bookmarked: false,
      comments: [],
    };
    setPosts((prev) => [newPost, ...prev]);
    addNotification({
      type: 'studio',
      title: `Published "${newPost.title}"`,
      detail: `Shared to your Zynora Home feed from ${input.studio.toUpperCase()} Studio.`,
      route: '/home',
    });
    showToast(`Published "${newPost.title}" to your feed.`);
  };

  const publishShortItem = (input: {
    title: string;
    description: string;
    duration: string;
    category: string;
    mediaUrl?: string;
  }) => {
    const item: ShortItem = {
      id: `short-${Date.now()}`,
      title: input.title.trim(),
      creatorName: user.displayName,
      creatorHandle: user.username,
      petName: pet.name,
      description: input.description.trim(),
      duration: input.duration,
      category: input.category,
      mediaUrl: input.mediaUrl,
      visualTheme: 'aurora',
      isUserCreated: true,
      likes: 0,
      likedByMe: false,
      bookmarked: false,
      comments: [],
    };
    setShorts((prev) => [item, ...prev]);
    addNotification({
      type: 'studio',
      title: `Published Short "${item.title}"`,
      detail: 'Added to the Zynora Shorts vertical feed.',
      route: '/shorts',
    });
    showToast(`Published "${item.title}" to Shorts.`);
  };

  const toggleCreatorFollow = (creatorId: string) => {
    let targetName = '';
    let nextFollowing = false;
    setCreators((prev) =>
      prev.map((creator) => {
        if (creator.id !== creatorId) return creator;
        targetName = creator.name;
        nextFollowing = !creator.following;
        return { ...creator, following: nextFollowing };
      })
    );
    setUser((prev) => ({
      ...prev,
      following: nextFollowing ? prev.following + 1 : Math.max(0, prev.following - 1),
    }));
    if (targetName) {
      showToast(nextFollowing ? `Following ${targetName}` : `Unfollowed ${targetName}`);
    }
  };

  const toggleShortLike = (shortId: string) => {
    setShorts((prev) =>
      prev.map((short) =>
        short.id === shortId
          ? {
              ...short,
              likedByMe: !short.likedByMe,
              likes: short.likedByMe ? Math.max(0, short.likes - 1) : short.likes + 1,
            }
          : short
      )
    );
  };

  const toggleShortBookmark = (shortId: string) => {
    setShorts((prev) =>
      prev.map((short) =>
        short.id === shortId ? { ...short, bookmarked: !short.bookmarked } : short
      )
    );
    showToast('Updated saved shorts.');
  };

  const addShortComment = (shortId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setShorts((prev) =>
      prev.map((short) =>
        short.id === shortId
          ? {
              ...short,
              comments: [
                ...short.comments,
                {
                  id: `sc-${Date.now()}`,
                  authorName: user.displayName,
                  authorHandle: user.username,
                  text: trimmed,
                  timestamp: 'Just now',
                },
              ],
            }
          : short
      )
    );
  };

  const toggleMarketWishlist = (itemId: string) => {
    setMarketItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, wishlisted: !item.wishlisted } : item
      )
    );
    showToast('Updated marketplace watchlist.');
  };

  const saveStudioDraft = (draft: Omit<StudioDraft, 'id' | 'createdAt'>) => {
    const entry: StudioDraft = {
      ...draft,
      id: `draft-${Date.now()}`,
      createdAt: 'Saved just now',
    };
    setDrafts((prev) => [entry, ...prev]);
    showToast(`Saved "${draft.title}" to drafts.`);
  };

  const deleteStudioDraft = (draftId: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== draftId));
    showToast('Draft removed.');
  };

  const addSavedStory = useCallback(
    (story: SavedStory) => {
      setSavedStories((prev) => [story, ...prev.filter((s) => s.id !== story.id)]);
      setActiveStoryId(story.id);
      addNotification({
        type: 'studio',
        title: `Story saved: ${story.title}`,
        detail: `${story.chapters.length} chapters in ${story.genre} ready in Story Studio.`,
        route: '/create?studio=story',
      });
    },
    [addNotification]
  );

  const updateSavedStory = (storyId: string, patch: Partial<SavedStory>) => {
    setSavedStories((prev) =>
      prev.map((s) => (s.id === storyId ? { ...s, ...patch } : s))
    );
  };

  const deleteSavedStory = (storyId: string) => {
    setSavedStories((prev) => prev.filter((s) => s.id !== storyId));
    setActiveStoryId((prev) => (prev === storyId ? null : prev));
    showToast('Story deleted from library.');
  };

  const addSavedGame = useCallback(
    (game: SavedPlayableGame) => {
      const normalized: SavedPlayableGame = {
        ...game,
        creatorHandle: game.creatorHandle || user.username,
        createdAt: game.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setSavedGames((prev) => [normalized, ...prev.filter((g) => g.id !== normalized.id)]);
      void ensureAuthToken().then((token) => {
        if (!token) return;
        void fetch('/api/games', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ game: normalized }),
        }).catch(() => {});
      });
      addNotification({
        type: 'studio',
        title: `Playable game ready: ${normalized.title}`,
        detail: `${normalized.genre} game saved to Game Studio and Play.`,
        route: '/play',
      });
    },
    [addNotification, ensureAuthToken, user.username]
  );

  const updateSavedGame = useCallback(
    (gameId: string, patch: Partial<SavedPlayableGame>) => {
      let updatedItem: SavedPlayableGame | null = null;
      setSavedGames((prev) =>
        prev.map((g) => {
          if (g.id !== gameId) return g;
          updatedItem = { ...g, ...patch, updatedAt: new Date().toISOString() };
          return updatedItem;
        })
      );
      if (updatedItem) {
        const payload = updatedItem;
        void ensureAuthToken().then((token) => {
          if (!token) return;
          void fetch('/api/games', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ game: payload }),
          }).catch(() => {});
        });
      }
    },
    [ensureAuthToken]
  );

  const deleteSavedGame = (gameId: string) => {
    setSavedGames((prev) => prev.filter((g) => g.id !== gameId));
    void ensureAuthToken().then((token) => {
      if (!token) return;
      void fetch(`/api/games/${encodeURIComponent(gameId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    });
    showToast('Game removed from library.');
  };

  const addSavedImage = useCallback(
    (image: SavedGeneratedImage) => {
      setSavedImages((prev) => [image, ...prev.filter((i) => i.id !== image.id)]);
      addNotification({
        type: 'studio',
        title: `Image saved: ${image.title}`,
        detail: `Generated via ${image.provider} and saved to your Content Library.`,
        route: '/profile?tab=library',
      });
    },
    [addNotification]
  );

  const deleteSavedImage = (imageId: string) => {
    setSavedImages((prev) => prev.filter((i) => i.id !== imageId));
    showToast('Image deleted from library.');
  };

  const applyClientActions = useCallback(
    (actions: AgentActionPayload[]): ChatPreviewCard | undefined => {
      let previewCard: ChatPreviewCard | undefined;
      for (const action of actions) {
        switch (action.type) {
          case 'navigate': {
            const route = typeof action.payload.route === 'string' ? action.payload.route : '';
            if (route && navigatorRef.current) {
              navigatorRef.current(route);
            }
            break;
          }
          case 'animate_pet': {
            const cmd = action.payload.command as PetAnimationCommand | undefined;
            if (cmd) {
              triggerPetAnimation(cmd);
              showToast(`${pet.name}: ${cmd}`);
            }
            break;
          }
          case 'open_notifications': {
            setNotificationsOpen(true);
            break;
          }
          case 'save_story': {
            const story = action.payload as unknown as SavedStory;
            if (story?.id && story?.title) {
              addSavedStory(story);
              previewCard = {
                kind: 'story',
                id: story.id,
                title: story.title,
                subtitle: `${story.genre} · ${story.chapters?.length ?? 0} chapters`,
              };
            }
            break;
          }
          case 'save_game': {
            const spec = action.payload as unknown as SavedPlayableGame;
            if (spec?.id && spec?.title) {
              addSavedGame(spec);
              previewCard = {
                kind: 'game',
                id: spec.id,
                title: spec.title,
                subtitle: `${spec.genre} · Playable Arcade`,
              };
            }
            break;
          }
          case 'save_image': {
            const img = action.payload as unknown as SavedGeneratedImage;
            if (img?.id && img?.imageDataUrl) {
              addSavedImage({ ...img, createdAt: 'Just now' });
              previewCard = {
                kind: 'image',
                id: img.id,
                title: img.title,
                subtitle: `${img.style} · ${img.aspectRatio}`,
                imageDataUrl: img.imageDataUrl,
              };
            }
            break;
          }
          case 'prefill_image_studio': {
            setStudioPrefill((prev) => ({
              ...prev,
              image: {
                prompt: String(action.payload.prompt || ''),
                style: String(action.payload.style || 'Futuristic Cinema'),
                aspectRatio: String(action.payload.aspectRatio || '16:9'),
                seq: Date.now(),
              },
            }));
            break;
          }
          case 'prefill_video_studio': {
            setStudioPrefill((prev) => ({
              ...prev,
              video: {
                prompt: String(action.payload.prompt || ''),
                aspectRatio: String(action.payload.aspectRatio || '16:9'),
                durationSeconds: Number(action.payload.durationSeconds || 10),
                shotPlan:
                  typeof action.payload.shotPlan === 'string'
                    ? action.payload.shotPlan
                    : undefined,
                seq: Date.now(),
              },
            }));
            break;
          }
          case 'launch_game': {
            const gid = typeof action.payload.gameId === 'string' ? action.payload.gameId : '';
            if (gid) setLaunchGameId(gid);
            break;
          }
        }
      }
      return previewCard;
    },
    [addSavedGame, addSavedImage, addSavedStory, pet.name, showToast, triggerPetAnimation]
  );

  const formatTimeLabel = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const invokePetChat = async (trimmed: string): Promise<boolean> => {
    if (!trimmed || petChatLoading) return false;

    const priorHistory = conversationRef.current
      .filter((m) => !m.streaming && m.text.trim().length > 0)
      .slice(-10)
      .map((msg) => ({
        sender: msg.sender,
        text: msg.text,
      }));

    const userMsgId = `u-${Date.now()}`;
    const petMsgId = `p-${Date.now() + 1}`;

    const userMsg: ConversationMessage = {
      id: userMsgId,
      sender: 'user',
      text: trimmed,
      timestamp: formatTimeLabel(),
    };

    const streamingPetMsg: ConversationMessage = {
      id: petMsgId,
      sender: 'pet',
      text: '',
      timestamp: formatTimeLabel(),
      streaming: true,
      toolActivities: [],
    };

    setConversation((prev) => [...prev, userMsg, streamingPetMsg]);
    setPetChatError(null);
    setPetChatLoading(true);
    triggerPetAnimation('think');

    const snapshot = {
      profile: {
        displayName: user.displayName,
        username: user.username,
        bio: user.bio,
        location: user.location,
        followers: user.followers,
        following: user.following,
        publicProfile: settings.privacy.publicProfile,
      },
      notifications: notifications.slice(0, 12).map((n) => ({
        id: n.id,
        title: n.title,
        detail: n.detail,
        timestamp: n.timestamp,
        read: n.read,
      })),
      savedSummary: {
        bookmarkedPosts: posts
          .filter((p) => p.bookmarked)
          .map((p) => ({ id: p.id, title: p.title, category: p.category })),
        stories: savedStories.map((s) => ({ id: s.id, title: s.title, genre: s.genre })),
        games: savedGames.map((g) => ({ id: g.id, title: g.title, genre: g.genre })),
        images: savedImages.map((i) => ({ id: i.id, title: i.title })),
        draftsCount: drafts.length,
      },
    };

    try {
      const approvedMemories =
        aiPet.memorySettings.enabled
          ? petMemories
              .filter((m) => m.userApproved && m.content.trim().length > 0)
              .slice(0, 6)
              .map((m) => m.content)
          : [];

      const speciesSpec = PET_SPECIES_MAP[aiPet.species];
      const response = await fetch('/api/pet/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: priorHistory,
          pet: {
            name: aiPet.petName || pet.name,
            species: speciesSpec ? `${speciesSpec.name} (${speciesSpec.category})` : pet.speciesTitle,
            personality: aiPet.personality,
            mood: pet.mood,
            bio: pet.bio,
            userName: user.displayName,
            avatarName: userAvatar.displayName,
            memories: approvedMemories,
          },
          snapshot,
        }),
      });

      if (!response.ok || !response.body) {
        const errData = (await response.json().catch(() => ({}))) as {
          error?: string;
          code?: string;
        };
        setConversation((prev) =>
          prev.filter((item) => item.id !== userMsgId && item.id !== petMsgId)
        );
        setPetChatError({
          message: errData.error || 'Unable to reach Gemini right now. Please try again.',
          code: errData.code || 'UPSTREAM_ERROR',
          failedMessage: trimmed,
        });
        triggerPetAnimation('idle');
        return false;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const streamState: { error: { error: string; code: string } | null } = { error: null };
      let sawAnimationAction = false;
      let latestPreviewCard: ChatPreviewCard | undefined;
      const accumulatedTools: ToolActivityItem[] = [];

      const handleSseBlock = (rawBlock: string) => {
        const lines = rawBlock.split('\n');
        let eventName = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
        }
        if (!dataLine) return;

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(dataLine) as Record<string, unknown>;
        } catch {
          return;
        }

        if (eventName === 'token') {
          const chunk = typeof parsed.text === 'string' ? parsed.text : '';
          if (chunk) {
            setConversation((prev) =>
              prev.map((m) => (m.id === petMsgId ? { ...m, text: m.text + chunk } : m))
            );
          }
        } else if (eventName === 'tool') {
          const toolItem: ToolActivityItem = {
            toolName: String(parsed.toolName || 'tool'),
            ok: Boolean(parsed.ok),
            summary: String(parsed.summary || ''),
          };
          accumulatedTools.push(toolItem);
          const actions = Array.isArray(parsed.clientActions)
            ? (parsed.clientActions as AgentActionPayload[])
            : [];
          if (actions.some((a) => a.type === 'animate_pet')) {
            sawAnimationAction = true;
          }
          const card = applyClientActions(actions);
          if (card) latestPreviewCard = card;

          setConversation((prev) =>
            prev.map((m) =>
              m.id === petMsgId
                ? {
                    ...m,
                    toolActivities: [...accumulatedTools],
                    previewCard: latestPreviewCard ?? m.previewCard,
                  }
                : m
            )
          );
        } else if (eventName === 'done') {
          const finalReply = typeof parsed.reply === 'string' ? parsed.reply : '';
          const metrics = parsed.metrics as ChatLatencyMetrics | undefined;
          const rateLimit = parsed.rateLimit as PetChatRateLimit | undefined;
          const model = typeof parsed.model === 'string' ? parsed.model : undefined;

          setPetChatStatus((prev) => ({
            ...prev,
            checked: true,
            configured: true,
            model: model || prev.model,
            rateLimit: rateLimit ?? prev.rateLimit,
          }));

          setConversation((prev) =>
            prev.map((m) =>
              m.id === petMsgId
                ? {
                    ...m,
                    text: finalReply || m.text,
                    streaming: false,
                    metrics,
                    toolActivities:
                      accumulatedTools.length > 0 ? [...accumulatedTools] : m.toolActivities,
                    previewCard: latestPreviewCard ?? m.previewCard,
                  }
                : m
            )
          );
        } else if (eventName === 'error') {
          streamState.error = {
            error: String(parsed.error || 'Gemini streaming error.'),
            code: String(parsed.code || 'UPSTREAM_ERROR'),
          };
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';
        for (const part of parts) {
          if (part.trim()) handleSseBlock(part);
        }
      }
      if (buffer.trim()) {
        handleSseBlock(buffer);
      }

      if (streamState.error) {
        setConversation((prev) =>
          prev.filter((item) => item.id !== userMsgId && item.id !== petMsgId)
        );
        setPetChatError({
          message: streamState.error.error,
          code: streamState.error.code,
          failedMessage: trimmed,
        });
        triggerPetAnimation('idle');
        return false;
      }

      if (!sawAnimationAction) {
        triggerPetAnimation('idle');
      }

      return true;
    } catch {
      setConversation((prev) =>
        prev.filter((item) => item.id !== userMsgId && item.id !== petMsgId)
      );
      setPetChatError({
        message:
          'Network error contacting the Zynora backend server. Verify the server is running and try again.',
        code: 'NETWORK_ERROR',
        failedMessage: trimmed,
      });
      triggerPetAnimation('idle');
      return false;
    } finally {
      setPetChatLoading(false);
    }
  };

  const sendPetMessage = async (text: string): Promise<boolean> => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    return invokePetChat(trimmed);
  };

  const retryLastPetMessage = async (): Promise<boolean> => {
    if (!petChatError?.failedMessage) return false;
    return invokePetChat(petChatError.failedMessage);
  };

  const dismissPetChatError = () => {
    setPetChatError(null);
  };

  const clearPetConversation = () => {
    setConversation([]);
    setPetChatError(null);
    showToast(`Cleared conversation history with ${pet.name}.`);
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('All notifications marked as read.');
  };

  const updateSettings = <K extends keyof UserSettings>(
    section: K,
    patch: Partial<UserSettings[K]>
  ) => {
    setSettings((prev) => ({
      ...prev,
      [section]: {
        ...(prev[section] ?? INITIAL_SETTINGS[section]),
        ...patch,
      },
    }));
  };

  const updatePersonalWorld = useCallback(
    (
      patch: Partial<
        Pick<
          PersonalWorldState,
          'worldName' | 'presetId' | 'houseAccentColor' | 'lightingMood' | 'lightIntensity'
        >
      >
    ) => {
      setPersonalWorld((prev) => {
        const next: PersonalWorldState = {
          ...prev,
          ...patch,
          ownerKey: worldOwnerKey,
          updatedAt: new Date().toISOString(),
        };
        persistPersonalWorld(next);
        return next;
      });
    },
    [persistPersonalWorld, worldOwnerKey]
  );

  const addWorldItem = useCallback(
    (catalogId: WorldCatalogId, x: number, z: number): string => {
      const spec = WORLD_CATALOG_MAP[catalogId];
      const newId = `witem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setPersonalWorld((prev) => {
        if (prev.placedItems.length >= 40) {
          showToast('Maximum of 40 placed objects reached. Remove an item first.');
          return prev;
        }
        const item: WorldPlacedItem = {
          id: newId,
          catalogId,
          label: spec.name,
          x: Math.round(x * 100) / 100,
          z: Math.round(z * 100) / 100,
          rotationY: 0,
          colorHex: spec.defaultColor,
        };
        const next: PersonalWorldState = {
          ...prev,
          ownerKey: worldOwnerKey,
          placedItems: [...prev.placedItems, item],
          updatedAt: new Date().toISOString(),
        };
        persistPersonalWorld(next);
        return next;
      });
      showToast(`Placed ${spec.name} in your 3D world.`);
      return newId;
    },
    [persistPersonalWorld, showToast, worldOwnerKey]
  );

  const updateWorldItem = useCallback(
    (
      itemId: string,
      patch: Partial<Pick<WorldPlacedItem, 'x' | 'z' | 'rotationY' | 'colorHex' | 'label'>>
    ) => {
      setPersonalWorld((prev) => {
        const next: PersonalWorldState = {
          ...prev,
          ownerKey: worldOwnerKey,
          placedItems: prev.placedItems.map((item) =>
            item.id === itemId ? { ...item, ...patch } : item
          ),
          updatedAt: new Date().toISOString(),
        };
        persistPersonalWorld(next);
        return next;
      });
    },
    [persistPersonalWorld, worldOwnerKey]
  );

  const removeWorldItem = useCallback(
    (itemId: string) => {
      setPersonalWorld((prev) => {
        const next: PersonalWorldState = {
          ...prev,
          ownerKey: worldOwnerKey,
          placedItems: prev.placedItems.filter((item) => item.id !== itemId),
          updatedAt: new Date().toISOString(),
        };
        persistPersonalWorld(next);
        return next;
      });
      showToast('Removed object from your 3D world.');
    },
    [persistPersonalWorld, showToast, worldOwnerKey]
  );

  const saveWorldLayout = useCallback(
    (name: string) => {
      const cleanName = name.trim().slice(0, 48) || 'Saved World Layout';
      setPersonalWorld((prev) => {
        const snapshot: WorldLayoutSnapshot = {
          id: `layout-${Date.now()}`,
          name: cleanName,
          savedAt: new Date().toISOString(),
          presetId: prev.presetId,
          houseAccentColor: prev.houseAccentColor,
          lightingMood: prev.lightingMood,
          lightIntensity: prev.lightIntensity,
          placedItems: prev.placedItems.map((item) => ({ ...item })),
        };
        const next: PersonalWorldState = {
          ...prev,
          ownerKey: worldOwnerKey,
          savedLayouts: [snapshot, ...prev.savedLayouts].slice(0, 12),
          updatedAt: new Date().toISOString(),
        };
        persistPersonalWorld(next);
        return next;
      });
      showToast(`Saved layout "${cleanName}".`);
    },
    [persistPersonalWorld, showToast, worldOwnerKey]
  );

  const restoreWorldLayout = useCallback(
    (layoutId: string) => {
      setPersonalWorld((prev) => {
        const target = prev.savedLayouts.find((l) => l.id === layoutId);
        if (!target) return prev;
        const next: PersonalWorldState = {
          ...prev,
          ownerKey: worldOwnerKey,
          presetId: target.presetId,
          houseAccentColor: target.houseAccentColor,
          lightingMood: target.lightingMood,
          lightIntensity: target.lightIntensity,
          placedItems: target.placedItems.map((item) => ({ ...item })),
          updatedAt: new Date().toISOString(),
        };
        persistPersonalWorld(next);
        showToast(`Restored layout "${target.name}".`);
        return next;
      });
    },
    [persistPersonalWorld, showToast, worldOwnerKey]
  );

  const deleteWorldLayout = useCallback(
    (layoutId: string) => {
      setPersonalWorld((prev) => {
        const next: PersonalWorldState = {
          ...prev,
          ownerKey: worldOwnerKey,
          savedLayouts: prev.savedLayouts.filter((l) => l.id !== layoutId),
          updatedAt: new Date().toISOString(),
        };
        persistPersonalWorld(next);
        return next;
      });
      showToast('Deleted saved world layout.');
    },
    [persistPersonalWorld, showToast, worldOwnerKey]
  );

  const resetPersonalWorld = useCallback(() => {
    const fresh = createDefaultPersonalWorld(worldOwnerKey, user.displayName);
    setPersonalWorld((prev) => {
      const next: PersonalWorldState = {
        ...fresh,
        savedLayouts: prev.savedLayouts,
      };
      persistPersonalWorld(next);
      return next;
    });
    showToast('Reset your 3D estate to its default layout.');
  }, [persistPersonalWorld, showToast, user.displayName, worldOwnerKey]);

  const saveUserAvatarProfile = useCallback(
    async (next: UserAvatarProfile): Promise<boolean> => {
      const localUpdated: UserAvatarProfile = {
        ...next,
        userId: worldOwnerKey,
        updatedAt: new Date().toISOString(),
      };
      setUserAvatar(localUpdated);
      try {
        window.localStorage.setItem(
          `${AVATAR_STORAGE_PREFIX}${worldOwnerKey}`,
          JSON.stringify(localUpdated)
        );
      } catch {
        // Ignore quota
      }
      const token = await ensureAuthToken();
      if (token) {
        try {
          const res = await fetch('/api/avatar', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ avatar: localUpdated }),
          });
          if (res.ok) {
            const data = (await res.json()) as { avatar?: UserAvatarProfile };
            if (data.avatar) {
              setUserAvatar(data.avatar);
              window.localStorage.setItem(
                `${AVATAR_STORAGE_PREFIX}${worldOwnerKey}`,
                JSON.stringify(data.avatar)
              );
            }
          }
        } catch {
          // Local copy preserved
        }
      }
      showToast(`Saved personal avatar "${localUpdated.displayName}".`);
      return true;
    },
    [ensureAuthToken, showToast, worldOwnerKey]
  );

  const resetUserAvatarProfile = useCallback(async () => {
    const fresh = createDefaultAvatarProfile(worldOwnerKey, user.displayName);
    await saveUserAvatarProfile(fresh);
  }, [saveUserAvatarProfile, user.displayName, worldOwnerKey]);

  const saveAiPetProfile = useCallback(
    async (next: AiPetProfile): Promise<boolean> => {
      const localUpdated: AiPetProfile = {
        ...next,
        userId: worldOwnerKey,
        updatedAt: new Date().toISOString(),
      };
      setAiPet(localUpdated);
      setPet((prev) => ({
        ...prev,
        name: localUpdated.petName,
        speciesTitle: PET_SPECIES_MAP[localUpdated.species]?.name || prev.speciesTitle,
      }));
      try {
        window.localStorage.setItem(
          `${AIPET_STORAGE_PREFIX}${worldOwnerKey}`,
          JSON.stringify(localUpdated)
        );
      } catch {
        // Ignore quota
      }
      const token = await ensureAuthToken();
      if (token) {
        try {
          const res = await fetch('/api/pet-profile', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ pet: localUpdated }),
          });
          if (res.ok) {
            const data = (await res.json()) as { pet?: AiPetProfile };
            if (data.pet) {
              setAiPet(data.pet);
              window.localStorage.setItem(
                `${AIPET_STORAGE_PREFIX}${worldOwnerKey}`,
                JSON.stringify(data.pet)
              );
            }
          }
        } catch {
          // Local copy preserved
        }
      }
      showToast(`Saved AI pet "${localUpdated.petName}" (${localUpdated.personality}).`);
      return true;
    },
    [ensureAuthToken, showToast, worldOwnerKey]
  );

  const resetAiPetProfile = useCallback(async () => {
    const fresh = createDefaultAiPetProfile(worldOwnerKey);
    await saveAiPetProfile(fresh);
  }, [saveAiPetProfile, worldOwnerKey]);

  const addApprovedPetMemory = useCallback(
    async (
      content: string,
      category: PetMemoryRecord['category'] = 'Preference'
    ): Promise<boolean> => {
      const clean = content.trim().slice(0, 240);
      if (!clean) return false;
      const now = new Date().toISOString();
      let record: PetMemoryRecord = {
        memoryId: `mem_${Date.now()}`,
        userId: worldOwnerKey,
        petId: aiPet.petId,
        content: clean,
        category,
        userApproved: true,
        createdAt: now,
        updatedAt: now,
      };
      const token = await ensureAuthToken();
      if (token) {
        try {
          const res = await fetch('/api/pet-memories', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ content: clean, category, userApproved: true }),
          });
          if (res.ok) {
            const data = (await res.json()) as { memory?: PetMemoryRecord };
            if (data.memory) record = data.memory;
          }
        } catch {
          // Local fallback
        }
      }
      setPetMemories((prev) => {
        const next = [record, ...prev].slice(0, 40);
        try {
          window.localStorage.setItem(`${PETMEM_STORAGE_PREFIX}${worldOwnerKey}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast('Approved memory saved privately to your AI pet.');
      return true;
    },
    [aiPet.petId, ensureAuthToken, showToast, worldOwnerKey]
  );

  const editApprovedPetMemory = useCallback(
    async (memoryId: string, patch: { content?: string; userApproved?: boolean }) => {
      const token = await ensureAuthToken();
      if (token) {
        void fetch(`/api/pet-memories/${encodeURIComponent(memoryId)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(patch),
        }).catch(() => {});
      }
      setPetMemories((prev) => {
        const next = prev.map((m) =>
          m.memoryId === memoryId
            ? {
                ...m,
                content: patch.content?.trim() ? patch.content.trim().slice(0, 240) : m.content,
                userApproved:
                  typeof patch.userApproved === 'boolean' ? patch.userApproved : m.userApproved,
                updatedAt: new Date().toISOString(),
              }
            : m
        );
        try {
          window.localStorage.setItem(`${PETMEM_STORAGE_PREFIX}${worldOwnerKey}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast('Updated pet memory.');
    },
    [ensureAuthToken, showToast, worldOwnerKey]
  );

  const removeApprovedPetMemory = useCallback(
    async (memoryId: string) => {
      const token = await ensureAuthToken();
      if (token) {
        void fetch(`/api/pet-memories/${encodeURIComponent(memoryId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
      setPetMemories((prev) => {
        const next = prev.filter((m) => m.memoryId !== memoryId);
        try {
          window.localStorage.setItem(`${PETMEM_STORAGE_PREFIX}${worldOwnerKey}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast('Memory deleted.');
    },
    [ensureAuthToken, showToast, worldOwnerKey]
  );

  const clearApprovedPetMemories = useCallback(async () => {
    const token = await ensureAuthToken();
    if (token) {
      void fetch('/api/pet-memories/all', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setPetMemories([]);
    try {
      window.localStorage.setItem(`${PETMEM_STORAGE_PREFIX}${worldOwnerKey}`, '[]');
    } catch {
      // ignore
    }
    showToast('All private pet memories cleared.');
  }, [ensureAuthToken, showToast, worldOwnerKey]);

  // --- Living Universe Exploration Progression & Cosmetic Unlock Sync ---
  const commitWorldProgress = useCallback(
    async (
      updater: (prev: WorldProgressionState) => WorldProgressionState | null,
      toastMessage?: string
    ) => {
      let computed: WorldProgressionState | null = null;
      let newlyUnlocked: string[] = [];

      setWorldProgress((prev) => {
        const nextDraft = updater(prev);
        if (!nextDraft) return prev;
        const unlockedCosmetics = evaluateUnlockedCosmetics(nextDraft);
        newlyUnlocked = unlockedCosmetics.filter((id) => !prev.unlockedCosmetics.includes(id));
        const finalNext: WorldProgressionState = {
          ...nextDraft,
          rank: computeExplorerRank(nextDraft.xp),
          unlockedCosmetics,
          updatedAt: new Date().toISOString(),
        };
        computed = finalNext;
        try {
          window.localStorage.setItem(
            `${WORLD_PROGRESS_PREFIX}${worldOwnerKey}`,
            JSON.stringify(finalNext)
          );
        } catch {
          // ignore quota
        }
        return finalNext;
      });

      if (!computed) return;
      if (toastMessage) showToast(toastMessage);

      // Sync newly unlocked exploration cosmetics into Avatar & Pet client state immediately
      if (newlyUnlocked.length > 0) {
        for (const id of newlyUnlocked) {
          const meta = WORLD_COSMETIC_REWARDS.find((r) => r.key === id);
          if (meta) {
            showToast(`Reward Unlocked: ${meta.label}!`);
          }
        }
        const avatarUnlocks = newlyUnlocked.filter((id) => id.startsWith('avatar:'));
        if (avatarUnlocks.length > 0) {
          setUserAvatar((prev) => {
            const owned = Array.from(
              new Set([...STARTER_AVATAR_COSMETICS, ...(prev.ownedCosmetics ?? []), ...avatarUnlocks])
            );
            const updated = { ...prev, ownedCosmetics: owned, updatedAt: new Date().toISOString() };
            try {
              window.localStorage.setItem(`${AVATAR_STORAGE_PREFIX}${worldOwnerKey}`, JSON.stringify(updated));
            } catch {
              // ignore
            }
            return updated;
          });
        }
        const petUnlocks = newlyUnlocked.filter((id) => id.startsWith('pet:'));
        if (petUnlocks.length > 0) {
          setAiPet((prev) => {
            const nextInv = prev.inventory.map((item) => {
              const unlockKey =
                item.slot === 'skin'
                  ? `pet:skin:${item.itemKey}`
                  : item.slot === 'accessory'
                    ? `pet:acc:${item.itemKey}`
                    : `pet:outfit:${item.itemKey}`;
              return petUnlocks.includes(unlockKey) ? { ...item, unlocked: true } : item;
            });
            const updated = { ...prev, inventory: nextInv, updatedAt: new Date().toISOString() };
            try {
              window.localStorage.setItem(`${AIPET_STORAGE_PREFIX}${worldOwnerKey}`, JSON.stringify(updated));
            } catch {
              // ignore
            }
            return updated;
          });
        }
      }

      const token = await ensureAuthToken();
      if (token && computed) {
        try {
          await fetch('/api/world-progress', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ progress: computed }),
          });
        } catch {
          // local cache preserved
        }
      }
    },
    [ensureAuthToken, showToast, worldOwnerKey]
  );

  const recordZoneDiscovery = useCallback(
    async (zoneId: UniverseZoneId) => {
      const zoneName = UNIVERSE_ZONE_MAP[zoneId]?.name ?? zoneId;
      await commitWorldProgress(
        (prev) => {
          if (prev.discoveredZones.includes(zoneId)) return null;
          return {
            ...prev,
            xp: prev.xp + 60,
            discoveredZones: [...prev.discoveredZones, zoneId],
          };
        },
        `Discovered ${zoneName}! (+60 XP)`
      );
    },
    [commitWorldProgress]
  );

  const collectWorldRelic = useCallback(
    async (relicId: string, xpReward: number) => {
      await commitWorldProgress(
        (prev) => {
          if (prev.collectedRelics.includes(relicId)) return null;
          return {
            ...prev,
            xp: prev.xp + xpReward,
            collectedRelics: [...prev.collectedRelics, relicId],
          };
        },
        `Relic shard collected! (+${xpReward} XP)`
      );
    },
    [commitWorldProgress]
  );

  const completeWorldChallenge = useCallback(
    async (challengeId: string, xpReward: number) => {
      await commitWorldProgress(
        (prev) => {
          if (prev.completedChallenges.includes(challengeId)) return null;
          return {
            ...prev,
            xp: prev.xp + xpReward,
            completedChallenges: [...prev.completedChallenges, challengeId],
          };
        },
        `World challenge completed! (+${xpReward} XP)`
      );
    },
    [commitWorldProgress]
  );

  const claimDailyWorldChallenge = useCallback(async () => {
    const todayKey = new Date().toISOString().slice(0, 10);
    await commitWorldProgress(
      (prev) => {
        if (prev.dailyChallengeDate === todayKey) return null;
        return {
          ...prev,
          xp: prev.xp + 120,
          dailyChallengeDate: todayKey,
        };
      },
      'Daily Living Universe Challenge claimed! (+120 XP)'
    );
  }, [commitWorldProgress]);

  // --- Zynora World Open-World Buildings & Mystery Progression ---
  const saveUserBuildingProject = useCallback(
    async (project: UserBuildingProject): Promise<UserBuildingProject | null> => {
      const normalized: UserBuildingProject = {
        ...project,
        userId: worldOwnerKey,
        updatedAt: new Date().toISOString(),
        createdAt: project.createdAt || new Date().toISOString(),
      };
      setUserBuildings((prev) => {
        const filtered = prev.filter((b) => b.id !== normalized.id);
        const next = [normalized, ...filtered].slice(0, 20);
        try {
          window.localStorage.setItem(
            `${WORLD_BUILDINGS_PREFIX}${worldOwnerKey}`,
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        return next;
      });
      const token = await ensureAuthToken();
      if (token) {
        try {
          const res = await fetch('/api/world/buildings', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ building: normalized }),
          });
          if (res.ok) {
            const data = (await res.json()) as { building?: UserBuildingProject };
            if (data.building) {
              setUserBuildings((prev) => {
                const next = [data.building!, ...prev.filter((b) => b.id !== data.building!.id)];
                try {
                  window.localStorage.setItem(
                    `${WORLD_BUILDINGS_PREFIX}${worldOwnerKey}`,
                    JSON.stringify(next)
                  );
                } catch {
                  // ignore
                }
                return next;
              });
              showToast(`Saved "${data.building.name}" to Zynora World.`);
              return data.building;
            }
          }
        } catch {
          // local fallback kept
        }
      }
      showToast(`Saved "${normalized.name}" locally.`);
      return normalized;
    },
    [ensureAuthToken, showToast, worldOwnerKey]
  );

  const deleteUserBuildingProject = useCallback(
    async (buildingId: string) => {
      setUserBuildings((prev) => {
        const next = prev.filter((b) => b.id !== buildingId);
        try {
          window.localStorage.setItem(
            `${WORLD_BUILDINGS_PREFIX}${worldOwnerKey}`,
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        return next;
      });
      const token = await ensureAuthToken();
      if (token) {
        void fetch(`/api/world/buildings/${encodeURIComponent(buildingId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
      showToast('Building project removed.');
    },
    [ensureAuthToken, showToast, worldOwnerKey]
  );

  const syncMysteryProgressToServer = useCallback(
    async (next: UserMysteryProgress) => {
      try {
        window.localStorage.setItem(
          `${WORLD_MYSTERIES_PREFIX}${worldOwnerKey}`,
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      const token = await ensureAuthToken();
      if (!token) return;
      try {
        await fetch('/api/world/mysteries', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ progress: next }),
        });
      } catch {
        // local cache preserved
      }
    },
    [ensureAuthToken, worldOwnerKey]
  );

  const discoverMysteryClue = useCallback(
    async (mysteryId: string, clueId: string, clueTitle?: string): Promise<boolean> => {
      let added = false;
      let nextState: UserMysteryProgress | null = null;
      setMysteryProgress((prev) => {
        const existing = prev.discoveredClues[mysteryId] ?? [];
        if (existing.includes(clueId)) return prev;
        added = true;
        nextState = {
          ...prev,
          activeMysteryId: mysteryId,
          discoveredClues: {
            ...prev.discoveredClues,
            [mysteryId]: [...existing, clueId],
          },
          updatedAt: new Date().toISOString(),
        };
        return nextState;
      });
      if (!added || !nextState) return false;
      showToast(`Clue Discovered: ${clueTitle || 'Mystery Evidence'} (+25 XP)`);
      void commitWorldProgress((prev) => ({ ...prev, xp: prev.xp + 25 }));
      await syncMysteryProgressToServer(nextState);
      return true;
    },
    [commitWorldProgress, showToast, syncMysteryProgressToServer]
  );

  const solveMysteryCase = useCallback(
    async (mystery: MysteryCase): Promise<boolean> => {
      let newlySolved = false;
      let nextState: UserMysteryProgress | null = null;
      setMysteryProgress((prev) => {
        if (prev.solvedMysteries.includes(mystery.id)) return prev;
        newlySolved = true;
        const titles = mystery.rewardTitle
          ? Array.from(new Set([...prev.earnedTitles, mystery.rewardTitle]))
          : prev.earnedTitles;
        nextState = {
          ...prev,
          solvedMysteries: [...prev.solvedMysteries, mystery.id],
          earnedTitles: titles,
          updatedAt: new Date().toISOString(),
        };
        return nextState;
      });
      if (!newlySolved || !nextState) return false;

      showToast(`Mystery Solved: ${mystery.title}! Earned "${mystery.rewardTitle}" (+${mystery.rewardXp} XP)`);
      void commitWorldProgress((prev) => ({
        ...prev,
        xp: prev.xp + mystery.rewardXp,
        completedChallenges: prev.completedChallenges.includes(`mystery:${mystery.id}`)
          ? prev.completedChallenges
          : [...prev.completedChallenges, `mystery:${mystery.id}`],
      }));

      // Apply immediate cosmetic unlock to Avatar or Pet if attached to the mystery
      if (mystery.rewardUnlockKey?.startsWith('avatar:')) {
        const unlockKey = mystery.rewardUnlockKey;
        setUserAvatar((prev) => {
          const owned = Array.from(
            new Set([...STARTER_AVATAR_COSMETICS, ...(prev.ownedCosmetics ?? []), unlockKey])
          );
          const updated = { ...prev, ownedCosmetics: owned, updatedAt: new Date().toISOString() };
          try {
            window.localStorage.setItem(
              `${AVATAR_STORAGE_PREFIX}${worldOwnerKey}`,
              JSON.stringify(updated)
            );
          } catch {
            // ignore
          }
          return updated;
        });
      } else if (mystery.rewardUnlockKey?.startsWith('pet:')) {
        const unlockKey = mystery.rewardUnlockKey;
        setAiPet((prev) => {
          const nextInv = prev.inventory.map((item) => {
            const key =
              item.slot === 'skin'
                ? `pet:skin:${item.itemKey}`
                : item.slot === 'accessory'
                  ? `pet:acc:${item.itemKey}`
                  : `pet:outfit:${item.itemKey}`;
            return key === unlockKey ? { ...item, unlocked: true } : item;
          });
          const updated = { ...prev, inventory: nextInv, updatedAt: new Date().toISOString() };
          try {
            window.localStorage.setItem(
              `${AIPET_STORAGE_PREFIX}${worldOwnerKey}`,
              JSON.stringify(updated)
            );
          } catch {
            // ignore
          }
          return updated;
        });
      }

      await syncMysteryProgressToServer(nextState);
      return true;
    },
    [commitWorldProgress, showToast, syncMysteryProgressToServer, worldOwnerKey]
  );

  const addCustomMystery = useCallback(
    async (mystery: MysteryCase) => {
      let nextState: UserMysteryProgress | null = null;
      setMysteryProgress((prev) => {
        const filtered = prev.customMysteries.filter((m) => m.id !== mystery.id);
        nextState = {
          ...prev,
          activeMysteryId: mystery.id,
          customMysteries: [mystery, ...filtered].slice(0, 12),
          updatedAt: new Date().toISOString(),
        };
        return nextState;
      });
      if (nextState) {
        showToast(`New AI Mystery added: "${mystery.title}"`);
        await syncMysteryProgressToServer(nextState);
      }
    },
    [showToast, syncMysteryProgressToServer]
  );

  const setActiveMysteryId = useCallback(
    (mysteryId: string | null) => {
      setMysteryProgress((prev) => {
        const next = { ...prev, activeMysteryId: mysteryId, updatedAt: new Date().toISOString() };
        try {
          window.localStorage.setItem(
            `${WORLD_MYSTERIES_PREFIX}${worldOwnerKey}`,
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        return next;
      });
    },
    [worldOwnerKey]
  );

  const recordOpenWorldRegionVisit = useCallback(
    (regionId: WorldRegionId) => {
      setDiscoveredOpenRegions((prev) => {
        if (prev.includes(regionId)) return prev;
        const next = [...prev, regionId];
        try {
          window.localStorage.setItem(
            `${WORLD_REGIONS_PREFIX}${worldOwnerKey}`,
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        const meta = ZYNORA_REGION_MAP[regionId];
        if (meta) {
          void commitWorldProgress(
            (wp) => ({ ...wp, xp: wp.xp + meta.xpReward }),
            `Region Discovered: ${meta.name}! (+${meta.xpReward} XP)`
          );
        }
        return next;
      });
    },
    [commitWorldProgress, worldOwnerKey]
  );

  // 3D Vehicle Garage state (scoped per ownerKey & synced into Zynora World)
  const [vehicleGarage, setVehicleGarage] = useState<UserVehicleGarageState>(() => {
    const saved = loadScopedJson<UserVehicleGarageState | null>(
      `${VEHICLE_GARAGE_PREFIX}${worldOwnerKey}`,
      null
    );
    const defaults = createDefaultGarageState();
    if (!saved || !saved.configs) return defaults;
    return {
      ...defaults,
      ...saved,
      configs: { ...defaults.configs, ...saved.configs },
    };
  });

  useEffect(() => {
    const saved = loadScopedJson<UserVehicleGarageState | null>(
      `${VEHICLE_GARAGE_PREFIX}${worldOwnerKey}`,
      null
    );
    const defaults = createDefaultGarageState();
    setVehicleGarage(
      saved && saved.configs
        ? { ...defaults, ...saved, configs: { ...defaults.configs, ...saved.configs } }
        : defaults
    );
  }, [worldOwnerKey]);

  const persistGarage = useCallback(
    (next: UserVehicleGarageState) => {
      try {
        window.localStorage.setItem(`${VEHICLE_GARAGE_PREFIX}${worldOwnerKey}`, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
    },
    [worldOwnerKey]
  );

  const saveVehicleConfig = useCallback(
    (config: VehicleCustomizationProfile) => {
      setVehicleGarage((prev) => {
        const next: UserVehicleGarageState = {
          ...prev,
          selectedCategory: config.category,
          configs: {
            ...prev.configs,
            [config.category]: { ...config, updatedAt: new Date().toISOString() },
          },
        };
        persistGarage(next);
        return next;
      });
      showToast(`Saved ${config.customName || config.category} to Garage & Zynora World.`);
    },
    [persistGarage, showToast]
  );

  const resetVehicleConfig = useCallback(
    (category: VehicleCategoryId) => {
      const fresh = createDefaultVehicleProfile(category);
      setVehicleGarage((prev) => {
        const next: UserVehicleGarageState = {
          ...prev,
          configs: { ...prev.configs, [category]: fresh },
        };
        persistGarage(next);
        return next;
      });
      showToast(`Reset ${fresh.customName} to factory spec.`);
    },
    [persistGarage, showToast]
  );

  const toggleFavoriteVehicle = useCallback(
    (category: VehicleCategoryId) => {
      setVehicleGarage((prev) => {
        const exists = prev.favoriteCategories.includes(category);
        const favoriteCategories = exists
          ? prev.favoriteCategories.filter((c) => c !== category)
          : [...prev.favoriteCategories, category];
        const next = { ...prev, favoriteCategories };
        persistGarage(next);
        return next;
      });
    },
    [persistGarage]
  );

  const resetLocalPreview = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(`${WORLD_STORAGE_PREFIX}${worldOwnerKey}`);
    window.localStorage.removeItem(`${WORLD_PROGRESS_PREFIX}${worldOwnerKey}`);
    window.localStorage.removeItem(`${WORLD_BUILDINGS_PREFIX}${worldOwnerKey}`);
    window.localStorage.removeItem(`${WORLD_MYSTERIES_PREFIX}${worldOwnerKey}`);
    window.localStorage.removeItem(`${WORLD_REGIONS_PREFIX}${worldOwnerKey}`);
    window.localStorage.removeItem(`${AVATAR_STORAGE_PREFIX}${worldOwnerKey}`);
    window.localStorage.removeItem(`${AIPET_STORAGE_PREFIX}${worldOwnerKey}`);
    window.localStorage.removeItem(`${PETMEM_STORAGE_PREFIX}${worldOwnerKey}`);
    window.localStorage.removeItem(`${VEHICLE_GARAGE_PREFIX}${worldOwnerKey}`);
    setVehicleGarage(createDefaultGarageState());
    setUser(INITIAL_USER);
    setPet(INITIAL_PET);
    setPosts(INITIAL_POSTS);
    setCreators(INITIAL_CREATORS);
    setShorts(INITIAL_SHORTS);
    setMarketItems(INITIAL_MARKET_ITEMS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setConversation(INITIAL_CONVERSATION);
    setDrafts(INITIAL_DRAFTS);
    setSavedStories([]);
    setSavedGames([]);
    setSavedImages([]);
    setSettings(INITIAL_SETTINGS);
    showToast('Local workspace reset to defaults.');
  };

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  return (
    <ZynoraContext.Provider
      value={{
        user,
        pet,
        petAnimation,
        triggerPetAnimation,
        posts,
        creators,
        shorts,
        games,
        marketItems,
        notifications,
        notificationsOpen,
        setNotificationsOpen,
        aetherDrawerOpen,
        setAetherDrawerOpen,
        conversation,
        petChatStatus,
        petChatLoading,
        petChatError,
        drafts,
        savedStories,
        activeStoryId,
        setActiveStoryId,
        savedGames,
        savedImages,
        studioPrefill,
        launchGameId,
        setLaunchGameId,
        settings,
        unreadNotificationsCount,
        toasts,
        registerNavigator,
        showToast,
        dismissToast,
        addNotification,
        signInPreview,
        signOutPreview,
        updateUserProfile,
        updatePet,
        updatePetMemory,
        deletePetMemory,
        clearAllPetMemories,
        togglePostLike,
        togglePostBookmark,
        addPostComment,
        deletePost,
        publishCreationToFeed,
        publishShortItem,
        toggleCreatorFollow,
        toggleShortLike,
        toggleShortBookmark,
        addShortComment,
        toggleMarketWishlist,
        saveStudioDraft,
        deleteStudioDraft,
        addSavedStory,
        updateSavedStory,
        deleteSavedStory,
        addSavedGame,
        updateSavedGame,
        deleteSavedGame,
        addSavedImage,
        deleteSavedImage,
        sendPetMessage,
        retryLastPetMessage,
        dismissPetChatError,
        clearPetConversation,
        refreshPetChatStatus,
        markNotificationRead,
        markAllNotificationsRead,
        updateSettings,
        personalWorld,
        worldSyncStatus,
        updatePersonalWorld,
        addWorldItem,
        updateWorldItem,
        removeWorldItem,
        saveWorldLayout,
        restoreWorldLayout,
        deleteWorldLayout,
        resetPersonalWorld,
        worldProgress,
        recordZoneDiscovery,
        collectWorldRelic,
        completeWorldChallenge,
        claimDailyWorldChallenge,
        userAvatar,
        aiPet,
        petMemories,
        saveUserAvatarProfile,
        resetUserAvatarProfile,
        saveAiPetProfile,
        resetAiPetProfile,
        addApprovedPetMemory,
        editApprovedPetMemory,
        removeApprovedPetMemory,
        clearApprovedPetMemories,
        userBuildings,
        mysteryProgress,
        discoveredOpenRegions,
        saveUserBuildingProject,
        deleteUserBuildingProject,
        discoverMysteryClue,
        solveMysteryCase,
        addCustomMystery,
        setActiveMysteryId,
        recordOpenWorldRegionVisit,
        vehicleGarage,
        saveVehicleConfig,
        resetVehicleConfig,
        toggleFavoriteVehicle,
        getAuthToken: ensureAuthToken,
        resetLocalPreview,
      }}
    >
      {children}
    </ZynoraContext.Provider>
  );
}

export function useZynora() {
  const ctx = useContext(ZynoraContext);
  if (!ctx) {
    throw new Error('useZynora must be used inside ZynoraProvider');
  }
  return ctx;
}
