import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Blocks,
  Camera,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Coins,
  Compass,
  Crosshair,
  Droplets,
  Eye,
  EyeOff,
  Flag,
  Hammer,
  Heart,
  LifeBuoy,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  Package,
  Pickaxe,
  Receipt,
  RotateCcw,
  Save,
  Settings2,
  Shield,
  Snowflake,
  Sparkles,
  Sprout,
  Sun,
  Swords,
  Thermometer,
  Utensils,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  ZynoraWorldFoundation3D,
  type ZynoraWorldFoundationHandle,
} from '../components/three/ZynoraWorldFoundation3D';
import { CentralValleyMapModal } from '../components/world/CentralValleyMapModal';
import { SandboxBuildBar } from '../components/world/SandboxBuildBar';
import {
  FishingMiniGameModal,
  WorldActivitiesDrawer,
  type CapturedWorldPhoto,
} from '../components/world/WorldActivitiesOverlay';
import { WorldInteractionModal } from '../components/world/WorldInteractionModal';
import { WorldNpcDialogueModal } from '../components/world/WorldNpcDialogueModal';
import {
  PREFERRED_SPAWN_STORAGE_KEY,
  SpawnSelectionModal,
  WORLD_SPAWN_PRESETS,
  type WorldSpawnPreset,
} from '../components/world/SpawnSelectionModal';
import { WorldShopModal } from '../components/world/WorldShopModal';
import { useZynora } from '../context/ZynoraContext';
import {
  applyMarketTradeToEconomy,
  createDefaultEconomyState,
  formatWorldClock,
  getMoonPhaseInfo,
  getTimeOfDayBucket,
  MAGIC_SPELLS,
  pickNextWeatherForSeason,
  SEASON_ORDER,
  tickCivilizationEconomy,
  timePresetToHour,
  WORLD_SEASONS,
  type HorseBondState,
  type LivingCitizenSpec,
  type WorldEconomyState,
  type WorldSeasonId,
} from '../world/continuous/livingUniverseState';
import {
  EXPLORATION_MISSIONS,
  type ActiveWorldEventInfo,
  type ShopItemListing,
} from '../world/continuous/dynamicEventsSystem';
import type { GpsDestination, GpsRouteSummary } from '../world/continuous/gpsNavigationSystem';
import {
  DEFAULT_ACTIVITY_PROGRESS,
  WORLD_QUESTS,
  type ActiveRaceState,
  type ActivityProgressState,
  type FishCatchSpec,
  type WorldQuestDefinition,
} from '../world/activitySystem';
import {
  computeSettlementSummary,
  DEFAULT_EXPANDED_INVENTORY,
  DEFAULT_PLAYER_EQUIPMENT,
  DEFAULT_SURVIVAL_STATE,
  EQUIPMENT_CATALOG,
  stepSurvivalState,
  SURVIVAL_RESOURCE_META,
  type EquipmentId,
  type ExpandedInventory,
  type PlayerEquipmentState,
  type SurvivalCraftRecipe,
  type SurvivalResourceId,
  type SurvivalState,
} from '../world/continuous/survivalCombatSystem';
import {
  CONTINUOUS_BIOMES,
  CONTINUOUS_LANDMARKS,
  CONTINUOUS_WORLD_HALF_SIZE,
  type ContinuousBiomeId,
} from '../world/continuous/worldBiomeMath';
import { SANDBOX_BLOCKS, type SandboxItemSpec } from '../world/sandboxSystem';
import {
  DEFAULT_CAMERA_SETTINGS,
  type CameraControlSettings,
  type CameraModeId,
  type FoundationQuality,
  type FoundationTimeOfDay,
  type FoundationWeatherId,
  type PlayerTelemetry,
  type RaceCourseSpec,
  type RegionLocationMarker,
  type WorldInteractable,
} from '../world/types';

const TIME_PRESETS: { id: FoundationTimeOfDay; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'day', label: 'Day' },
  { id: 'golden-hour', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

const WEATHER_PRESETS: { id: FoundationWeatherId; label: string }[] = [
  { id: 'sunny', label: 'Clear' },
  { id: 'cloudy', label: 'Cloudy' },
  { id: 'rainy', label: 'Rain' },
  { id: 'stormy', label: 'Storm' },
  { id: 'foggy', label: 'Fog' },
  { id: 'snowy', label: 'Snow' },
  { id: 'sandstorm', label: 'Sandstorm' },
];

const COMPASS_POINTS = [
  { label: 'N', deg: 0 },
  { label: 'NE', deg: 45 },
  { label: 'E', deg: 90 },
  { label: 'SE', deg: 135 },
  { label: 'S', deg: 180 },
  { label: 'SW', deg: 225 },
  { label: 'W', deg: 270 },
  { label: 'NW', deg: 315 },
];

const CONTINUOUS_LOCAL_KEY = 'zynora_continuous_world_v2::';
const CAMERA_SETTINGS_STORAGE = 'zynora_camera_settings_v1';

function loadCameraSettings(): CameraControlSettings {
  try {
    const raw = window.localStorage.getItem(CAMERA_SETTINGS_STORAGE);
    if (raw) {
      const p = JSON.parse(raw) as Partial<CameraControlSettings>;
      return { ...DEFAULT_CAMERA_SETTINGS, ...p };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_CAMERA_SETTINGS };
}

export function WorldPage() {
  const navigate = useNavigate();
  const {
    user,
    userAvatar,
    aiPet,
    worldProgress,
    vehicleGarage,
    settings,
    completeWorldChallenge,
  } = useZynora();

  const ownerKey = (user.email || user.username || 'guest-explorer').toLowerCase();

  // Loading & Living Universe World Atmosphere
  const [worldReady, setWorldReady] = useState(false);
  const [loadStage, setLoadStage] = useState('Initializing Zynora Living Fantasy Universe...');
  const [loadPct, setLoadPct] = useState(10);
  const [worldHour, setWorldHour] = useState(10.5);
  const [dayCount, setDayCount] = useState(1);
  const [season, setSeason] = useState<WorldSeasonId>('spring');
  const [autoCycle, setAutoCycle] = useState(true);
  const [autoWeather, setAutoWeather] = useState(true);
  const [weather, setWeather] = useState<FoundationWeatherId>('sunny');
  const timeOfDay = useMemo(() => getTimeOfDayBucket(worldHour), [worldHour]);
  const moonPhase = useMemo(() => getMoonPhaseInfo(dayCount), [dayCount]);
  const [quality, setQuality] = useState<FoundationQuality>(settings.graphics?.quality ?? 'high');
  const [cameraSettings, setCameraSettings] = useState<CameraControlSettings>(() => loadCameraSettings());
  const [audioMuted, setAudioMuted] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0.5);
  const [showPet, setShowPet] = useState(true);

  // Survival, Inventory, Equipment, Civilization Economy & Magic State
  const [survival, setSurvival] = useState<SurvivalState>({ ...DEFAULT_SURVIVAL_STATE });
  const [inventory, setInventory] = useState<ExpandedInventory>({ ...DEFAULT_EXPANDED_INVENTORY });
  const [equipment, setEquipment] = useState<PlayerEquipmentState>({ ...DEFAULT_PLAYER_EQUIPMENT });
  const [economy, setEconomy] = useState<WorldEconomyState>(() => createDefaultEconomyState());
  const [activeNpcCitizen, setActiveNpcCitizen] = useState<LivingCitizenSpec | null>(null);
  const [activeSpellIndex, setActiveSpellIndex] = useState(0);
  const activeSpell = MAGIC_SPELLS[activeSpellIndex] ?? MAGIC_SPELLS[0];
  const [discoveredIds, setDiscoveredIds] = useState<string[]>(['lm-willowbrook']);
  const [discoveredCreatureSpecies, setDiscoveredCreatureSpecies] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('zynora_discovered_creatures_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === 'string');
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [activityProgress, setActivityProgress] = useState<ActivityProgressState>({
    counts: { ...DEFAULT_ACTIVITY_PROGRESS.counts },
    completedQuestIds: [],
    openedTreasureIds: [],
    bestRaceTimes: {},
    caughtFishNames: [],
  });
  const [placedSandboxCount, setPlacedSandboxCount] = useState(0);
  const [farmPlotCount, setFarmPlotCount] = useState(0);
  const [credits, setCredits] = useState(250);
  const [customSpawnPoint, setCustomSpawnPoint] = useState<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    label: string;
  } | null>(null);
  const [completedMissionIds, setCompletedMissionIds] = useState<string[]>([]);
  const [activeShopId, setActiveShopId] = useState<string | null>(null);
  const [transitModalOpen, setTransitModalOpen] = useState(false);
  const [preferredSpawnId, setPreferredSpawnId] = useState<WorldSpawnPreset['id']>(() => {
    try {
      const saved = window.localStorage.getItem(PREFERRED_SPAWN_STORAGE_KEY);
      if (saved === 'city' || saved === 'village' || saved === 'beach' || saved === 'forest') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'city';
  });
  const [spawnSelectorOpen, setSpawnSelectorOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(PREFERRED_SPAWN_STORAGE_KEY);
      return !(saved === 'city' || saved === 'village' || saved === 'beach' || saved === 'forest');
    } catch {
      return true;
    }
  });
  const initialPreferredSpawnAppliedRef = useRef(false);
  const [propertyDeedOpen, setPropertyDeedOpen] = useState(false);
  const [propertyNameInput, setPropertyNameInput] = useState('Willowbrook Residence');
  const [propertyTaglineInput, setPropertyTaglineInput] = useState('Cozy neighborhood homestead overlooking Aethelgard Citadel.');
  const [propertyVisibility, setPropertyVisibility] = useState<'private' | 'friends' | 'public'>('private');
  const [publicProperties, setPublicProperties] = useState<
    Array<{
      ownerKey: string;
      propertyName: string;
      district: string;
      tagline: string;
      placedCount: number;
      guestbook: Array<{ id: string; author: string; message: string; createdAt: string }>;
    }>
  >([]);
  const [guestbookDraft, setGuestbookDraft] = useState('');
  const [libraryChapterIdx, setLibraryChapterIdx] = useState<number | null>(null);
  const [activeWorldEvent, setActiveWorldEvent] = useState<ActiveWorldEventInfo | null>(null);
  const [activeGpsDestination, setActiveGpsDestination] = useState<GpsDestination | null>(null);
  const [gpsRoute, setGpsRoute] = useState<GpsRouteSummary | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [walletLedger, setWalletLedger] = useState<
    Array<{
      id: string;
      label: string;
      delta: number;
      category: 'purchase' | 'sale' | 'job' | 'delivery' | 'reward' | 'service';
      timestamp: number;
    }>
  >([
    {
      id: 'init-grant',
      label: 'Zynora Resident Starter Balance',
      delta: 250,
      category: 'reward',
      timestamp: Date.now(),
    },
  ]);
  const [activeDelivery, setActiveDelivery] = useState<{
    id: string;
    parcelName: string;
    pickupName: string;
    destName: string;
    destX: number;
    destZ: number;
    reward: number;
  } | null>(null);
  const deliveryIndexRef = useRef(0);
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [respawnConfirmOpen, setRespawnConfirmOpen] = useState(false);
  const [respawnChoice, setRespawnChoice] = useState<'custom' | 'last-safe' | 'default' | 'downtown'>('default');
  const [respawnFlash, setRespawnFlash] = useState(false);

  // Live Telemetry
  const [telemetry, setTelemetry] = useState<PlayerTelemetry>({
    x: 0,
    y: 0.5,
    z: 148,
    yaw: Math.PI,
    cameraYaw: Math.PI,
    cameraPitch: -0.24,
    cameraMode: cameraSettings.cameraMode,
    firstPersonBlend: cameraSettings.cameraMode === 'first-person' ? 1 : 0,
    speed: 0,
    turnRate: 0,
    state: 'idle',
    grounded: true,
    insideInterior: false,
    currentLocationName: 'Willowbrook Suburbs',
    biomeId: 'suburbs',
    biomeName: 'Willowbrook Suburbs',
    inShelter: false,
    inWater: false,
    underwater: false,
  });

  // Minimal Game HUD Panels
  const [hudHidden, setHudHidden] = useState(false);
  const [miniMapOpen, setMiniMapOpen] = useState(true);
  const [mapOpen, setMapOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activitiesOpen, setActivitiesOpen] = useState(false);
  const [activitiesTab, setActivitiesTab] = useState<'quests' | 'crafting' | 'gear' | 'photos'>('crafting');
  const [sandboxMode, setSandboxMode] = useState(false);
  const [selectedSandboxItem, setSelectedSandboxItem] = useState<SandboxItemSpec>(SANDBOX_BLOCKS[0]);
  const [sandboxRotation, setSandboxRotation] = useState(0);
  const [creativeUnlimited, setCreativeUnlimited] = useState(false);
  const [nearbyInteractable, setNearbyInteractable] = useState<WorldInteractable | null>(null);
  const [activeInteractionModal, setActiveInteractionModal] = useState<WorldInteractable | null>(null);
  const [fishingSpot, setFishingSpot] = useState<WorldInteractable | null>(null);
  const [activeRace, setActiveRace] = useState<ActiveRaceState | null>(null);
  const [photos, setPhotos] = useState<CapturedWorldPhoto[]>([]);
  const [discoveryBanner, setDiscoveryBanner] = useState<{ title: string; subtitle: string; xp: number } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [savingWorld, setSavingWorld] = useState(false);

  const worldRef = useRef<ZynoraWorldFoundationHandle | null>(null);
  const hydratedRef = useRef(false);
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  const currentBiomeId = (telemetry.biomeId as ContinuousBiomeId) || 'suburbs';
  const activeBiome = CONTINUOUS_BIOMES[currentBiomeId] ?? CONTINUOUS_BIOMES.suburbs;
  const settlement = useMemo(
    () => computeSettlementSummary(placedSandboxCount, farmPlotCount),
    [placedSandboxCount, farmPlotCount]
  );

  const isGamePaused = pauseMenuOpen || respawnConfirmOpen || (worldReady && spawnSelectorOpen);
  const isUiBlockingInput =
    pauseMenuOpen ||
    respawnConfirmOpen ||
    (worldReady && spawnSelectorOpen) ||
    mapOpen ||
    settingsOpen ||
    activitiesOpen ||
    transitModalOpen ||
    propertyDeedOpen ||
    walletModalOpen ||
    libraryChapterIdx !== null ||
    Boolean(activeShopId) ||
    Boolean(activeNpcCitizen) ||
    Boolean(fishingSpot) ||
    Boolean(activeInteractionModal);

  const prevUiBlockingRef = useRef(false);
  useEffect(() => {
    if (prevUiBlockingRef.current && !isUiBlockingInput) {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      worldRef.current?.clearInputState();
    }
    prevUiBlockingRef.current = isUiBlockingInput;
  }, [isUiBlockingInput]);

  // Persist camera settings
  useEffect(() => {
    try {
      window.localStorage.setItem(CAMERA_SETTINGS_STORAGE, JSON.stringify(cameraSettings));
    } catch {
      // ignore
    }
  }, [cameraSettings]);

  // Auto-dismiss toasts
  useEffect(() => {
    if (!discoveryBanner) return;
    const t = window.setTimeout(() => setDiscoveryBanner(null), 4200);
    return () => window.clearTimeout(t);
  }, [discoveryBanner]);

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  // Save Continuous World State to Express Backend + localStorage
  const saveContinuousWorld = useCallback(
    async (silent = false) => {
      const snap = worldRef.current?.exportWorldSnapshot();
      if (!snap) return;
      if (!silent) setSavingWorld(true);
      const payload = {
        ownerKey,
        state: {
          ...snap,
          survival: {
            health: survival.health,
            hunger: survival.hunger,
            thirst: survival.thirst,
            stamina: survival.stamina,
            bodyTempC: survival.bodyTempC,
          },
          inventory,
          equipment,
          discoveredIds,
          xp: worldProgress.xp,
          credits,
          walletLedger: walletLedger.slice(0, 40),
          customSpawnPoint,
          completedMissionIds,
          worldHour,
          dayCount,
          season,
          economy,
        },
      };
      try {
        window.localStorage.setItem(`${CONTINUOUS_LOCAL_KEY}${ownerKey}`, JSON.stringify(payload.state));
      } catch {
        // ignore quota errors
      }
      try {
        const res = await fetch('/api/world/continuous-state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!silent) {
          setStatusNotice(res.ok ? 'Living World progress saved!' : 'Saved locally to browser storage.');
        }
      } catch {
        if (!silent) setStatusNotice('Saved locally to browser storage.');
      } finally {
        if (!silent) setSavingWorld(false);
      }
    },
    [
      completedMissionIds,
      credits,
      customSpawnPoint,
      dayCount,
      discoveredIds,
      economy,
      equipment,
      inventory,
      ownerKey,
      season,
      survival,
      walletLedger,
      worldHour,
      worldProgress.xp,
    ]
  );

  // Load saved continuous world state once 3D engine is ready
  useEffect(() => {
    if (!worldReady || hydratedRef.current) return;
    hydratedRef.current = true;
    let cancelled = false;
    (async () => {
      let restored: Record<string, unknown> | null = null;
      try {
        const res = await fetch(`/api/world/continuous-state?owner=${encodeURIComponent(ownerKey)}`);
        if (res.ok) {
          const data = (await res.json()) as { found?: boolean; state?: Record<string, unknown> };
          if (data.found && data.state) restored = data.state;
        }
      } catch {
        // fallback below
      }
      if (!restored) {
        try {
          const raw = window.localStorage.getItem(`${CONTINUOUS_LOCAL_KEY}${ownerKey}`);
          if (raw) restored = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          // ignore
        }
      }
      if (cancelled || !restored) return;
      if (restored.inventory && typeof restored.inventory === 'object') {
        setInventory((prev) => ({ ...prev, ...(restored!.inventory as Partial<ExpandedInventory>) }));
      }
      if (restored.equipment && typeof restored.equipment === 'object') {
        const eq = restored.equipment as Partial<PlayerEquipmentState>;
        if (Array.isArray(eq.owned) && eq.equipped) {
          setEquipment({
            owned: eq.owned.filter((id) => id in EQUIPMENT_CATALOG) as EquipmentId[],
            equipped: {
              tool: (eq.equipped.tool in EQUIPMENT_CATALOG ? eq.equipped.tool : 'stone-pickaxe') as EquipmentId,
              weapon: (eq.equipped.weapon in EQUIPMENT_CATALOG ? eq.equipped.weapon : 'iron-sword') as EquipmentId,
              offhand: eq.equipped.offhand && eq.equipped.offhand in EQUIPMENT_CATALOG ? (eq.equipped.offhand as EquipmentId) : null,
              armor: eq.equipped.armor && eq.equipped.armor in EQUIPMENT_CATALOG ? (eq.equipped.armor as EquipmentId) : null,
            },
          });
        }
      }
      if (Array.isArray(restored.discoveredIds)) {
        setDiscoveredIds(restored.discoveredIds as string[]);
      }
      if (typeof restored.credits === 'number' && Number.isFinite(restored.credits)) {
        setCredits(Math.max(0, Math.floor(restored.credits)));
      }
      if (Array.isArray(restored.walletLedger) && restored.walletLedger.length > 0) {
        setWalletLedger(
          restored.walletLedger as Array<{
            id: string;
            label: string;
            delta: number;
            category: 'purchase' | 'sale' | 'job' | 'delivery' | 'reward' | 'service';
            timestamp: number;
          }>
        );
      }
      if (restored.customSpawnPoint && typeof restored.customSpawnPoint === 'object') {
        const sp = restored.customSpawnPoint as { x?: number; y?: number; z?: number; yaw?: number; label?: string };
        if (typeof sp.x === 'number' && typeof sp.z === 'number') {
          setCustomSpawnPoint({
            x: sp.x,
            y: typeof sp.y === 'number' ? sp.y : 2,
            z: sp.z,
            yaw: typeof sp.yaw === 'number' ? sp.yaw : Math.PI,
            label: sp.label || 'Custom Spawn Point',
          });
        }
      }
      if (Array.isArray(restored.completedMissionIds)) {
        setCompletedMissionIds(restored.completedMissionIds as string[]);
      }
      if (restored.survival && typeof restored.survival === 'object') {
        setSurvival((prev) => ({ ...prev, ...(restored!.survival as Partial<SurvivalState>) }));
      }
      if (typeof restored.worldHour === 'number' && Number.isFinite(restored.worldHour)) {
        setWorldHour(((restored.worldHour % 24) + 24) % 24);
      }
      if (typeof restored.dayCount === 'number' && Number.isFinite(restored.dayCount) && restored.dayCount >= 1) {
        setDayCount(Math.floor(restored.dayCount));
      }
      if (typeof restored.season === 'string' && restored.season in WORLD_SEASONS) {
        setSeason(restored.season as WorldSeasonId);
      }
      if (restored.economy && typeof restored.economy === 'object') {
        const restEco = restored.economy as Partial<WorldEconomyState>;
        const mergedEco: WorldEconomyState = {
          ...createDefaultEconomyState(),
          ...restEco,
          marketStock: {
            ...createDefaultEconomyState().marketStock,
            ...(restEco.marketStock ?? {}),
          },
          npcRelations: restEco.npcRelations ?? {},
          horseBonds: {
            ...createDefaultEconomyState().horseBonds,
            ...(restEco.horseBonds ?? {}),
          },
          recentEvents: Array.isArray(restEco.recentEvents)
            ? restEco.recentEvents
            : createDefaultEconomyState().recentEvents,
        };
        setEconomy(mergedEco);
        worldRef.current?.syncHorseBonds(mergedEco.horseBonds);
      }
      worldRef.current?.restoreWorldSnapshot({
        playerPos: restored.playerPos as { x: number; y: number; z: number; yaw: number } | undefined,
        sandboxRecords: Array.isArray(restored.sandboxRecords)
          ? (restored.sandboxRecords as never[])
          : undefined,
        openedChestIds: Array.isArray(restored.openedChestIds)
          ? (restored.openedChestIds as string[])
          : undefined,
        farms: Array.isArray(restored.farms) ? (restored.farms as never[]) : undefined,
        ownedMounts: Array.isArray(restored.ownedMounts)
          ? (restored.ownedMounts as string[])
          : undefined,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [ownerKey, worldReady]);

  // Periodic background autosave every 25s
  useEffect(() => {
    if (!worldReady) return;
    const id = window.setInterval(() => {
      void saveContinuousWorld(true);
    }, 25000);
    return () => window.clearInterval(id);
  }, [saveContinuousWorld, worldReady]);

  // Continuous 24h Celestial Day/Night Clock & Seasonal Rotation (1 game hour ~= 32 real seconds)
  useEffect(() => {
    if (!worldReady || isGamePaused || !autoCycle) return;
    const id = window.setInterval(() => {
      setWorldHour((prev) => {
        const next = prev + 0.032; // ~1.92 game minutes per real second
        if (next >= 24) {
          setDayCount((d) => {
            const nd = d + 1;
            if (nd % 4 === 1) {
              setSeason((curS) => {
                const idx = SEASON_ORDER.indexOf(curS);
                const nextS = SEASON_ORDER[(idx + 1) % SEASON_ORDER.length];
                setStatusNotice(`Season shifted to ${WORLD_SEASONS[nextS].label} — ${WORLD_SEASONS[nextS].tagline}`);
                return nextS;
              });
            }
            return nd;
          });
          return next - 24;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [autoCycle, isGamePaused, worldReady]);

  // Organic Seasonal Dynamic Weather Transitions (every ~95s when autoWeather is enabled)
  useEffect(() => {
    if (!worldReady || isGamePaused || !autoWeather) return;
    const id = window.setInterval(() => {
      const seed = (dayCount * 0.37 + worldHour * 0.13 + Math.random()) % 1;
      const nextW = pickNextWeatherForSeason(season, currentBiomeId, seed);
      setWeather(nextW);
    }, 95000);
    return () => window.clearInterval(id);
  }, [autoWeather, currentBiomeId, dayCount, isGamePaused, season, worldHour, worldReady]);

  // Live Civilization Supply-Chain Economy Tick (every 18s: Farmer -> Baker, Miner -> Blacksmith, Fisherman & Carpenter)
  useEffect(() => {
    if (!worldReady || isGamePaused) return;
    const id = window.setInterval(() => {
      setEconomy((prev) => tickCivilizationEconomy(prev, season, weather, worldHour));
    }, 18000);
    return () => window.clearInterval(id);
  }, [isGamePaused, season, weather, worldHour, worldReady]);

  // Real-time 1 Hz Survival Vitals & Temperature Tick (season-aware, paused while Pause/Respawn Menu is open)
  useEffect(() => {
    if (!worldReady || isGamePaused) return;
    const id = window.setInterval(() => {
      setSurvival((prev) =>
        stepSurvivalState(prev, 1.0, {
          biomeId: currentBiomeId,
          isNight: timeOfDay === 'night',
          weather,
          season,
          sprinting: telemetry.state === 'sprint' || telemetry.state === 'run',
          swimming: Boolean(telemetry.inWater),
          inShelter: Boolean(telemetry.inShelter),
          shelterName: telemetry.shelterName ?? null,
          nearCampfire: false,
          equipment,
        })
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    currentBiomeId,
    equipment,
    isGamePaused,
    season,
    telemetry.inShelter,
    telemetry.inWater,
    telemetry.shelterName,
    telemetry.state,
    timeOfDay,
    weather,
    worldReady,
  ]);

  // Automatic Exploration Mission Completion Check (Awards Zynora Credits & XP)
  useEffect(() => {
    if (!worldReady) return;
    const newlyDone = EXPLORATION_MISSIONS.filter((m) => {
      if (completedMissionIds.includes(m.id)) return false;
      if (m.id === 'mission-master-builder') return placedSandboxCount >= 12;
      const dist = Math.hypot(telemetry.x - m.targetX, telemetry.z - m.targetZ);
      if (m.id === 'mission-sunken-vault') {
        return dist <= 55 && (Boolean(telemetry.underwater) || Boolean(telemetry.inWater) || dist <= 28);
      }
      return dist <= 55;
    });
    if (newlyDone.length > 0) {
      setCompletedMissionIds((prev) => [...prev, ...newlyDone.map((m) => m.id)]);
      const totalCredits = newlyDone.reduce((acc, m) => acc + m.creditReward, 0);
      setCredits((prev) => prev + totalCredits);
      const first = newlyDone[0];
      setDiscoveryBanner({
        title: `Mission Complete: ${first.title}`,
        subtitle: `+${first.creditReward} ZC Earned`,
        xp: first.xpReward,
      });
      newlyDone.forEach((m) => void completeWorldChallenge(`mission:${m.id}`, m.xpReward));
    }
  }, [
    completedMissionIds,
    completeWorldChallenge,
    placedSandboxCount,
    telemetry.inWater,
    telemetry.underwater,
    telemetry.x,
    telemetry.z,
    worldReady,
  ]);

  const incrementQuestMetric = useCallback(
    (metric: WorldQuestDefinition['metric'], amount = 1) => {
      setActivityProgress((prev) => {
        const nextCount = (prev.counts[metric] ?? 0) + amount;
        const nextCounts = { ...prev.counts, [metric]: nextCount };
        const newlyCompleted = WORLD_QUESTS.filter(
          (q) =>
            q.metric === metric &&
            nextCount >= q.target &&
            !prev.completedQuestIds.includes(q.id)
        );
        if (newlyCompleted.length > 0) {
          const first = newlyCompleted[0];
          setDiscoveryBanner({ title: first.title, subtitle: 'World Quest Completed', xp: first.xpReward });
          newlyCompleted.forEach((q) => void completeWorldChallenge(`quest:${q.id}`, q.xpReward));
        }
        return {
          ...prev,
          counts: nextCounts,
          completedQuestIds: [...prev.completedQuestIds, ...newlyCompleted.map((q) => q.id)],
        };
      });
    },
    [completeWorldChallenge]
  );

  // Survival Actions: Consume Food / Water, Craft Gear, Equip Gear
  const handleConsumeItem = useCallback((id: SurvivalResourceId) => {
    const meta = SURVIVAL_RESOURCE_META[id];
    if (!meta?.edible) return;
    setInventory((prev) => {
      if ((prev[id] ?? 0) <= 0) return prev;
      return { ...prev, [id]: prev[id] - 1 };
    });
    setSurvival((prev) => ({
      ...prev,
      health: Math.min(prev.maxHealth, prev.health + (meta.edible?.health ?? 0)),
      hunger: Math.min(100, prev.hunger + (meta.edible?.hunger ?? 0)),
      thirst: Math.min(100, prev.thirst + (meta.edible?.thirst ?? 0)),
      stamina: Math.min(100, prev.stamina + (meta.edible?.stamina ?? 0)),
    }));
    setStatusNotice(`Consumed ${meta.label}!`);
  }, []);

  const handleQuickEat = useCallback(() => {
    const order: SurvivalResourceId[] = ['cookedMeal', 'fish', 'berries', 'wheat', 'meat'];
    const found = order.find((id) => (inventory[id] ?? 0) > 0);
    if (!found) {
      setStatusNotice('No food in bag — forage Wild Berries, fish, or cook meals (Q -> Craft).');
      return;
    }
    handleConsumeItem(found);
  }, [handleConsumeItem, inventory]);

  const handleQuickDrink = useCallback(() => {
    if ((inventory.water ?? 0) > 0) {
      handleConsumeItem('water');
    } else if (telemetry.inWater) {
      setSurvival((prev) => ({ ...prev, thirst: Math.min(100, prev.thirst + 35) }));
      setStatusNotice('Drank fresh river/lake water (+35 Thirst).');
    } else {
      setStatusNotice('No water flask — craft Pure Water from Snow or drink at Silverwind River!');
    }
  }, [handleConsumeItem, inventory.water, telemetry.inWater]);

  const handleCraftSurvivalRecipe = useCallback((recipe: SurvivalCraftRecipe) => {
    setInventory((prev) => {
      const ok = Object.entries(recipe.inputs).every(
        ([k, amt]) => (prev[k as SurvivalResourceId] ?? 0) >= (amt ?? 0)
      );
      if (!ok) return prev;
      const next = { ...prev };
      Object.entries(recipe.inputs).forEach(([k, amt]) => {
        const key = k as SurvivalResourceId;
        next[key] = Math.max(0, (next[key] ?? 0) - (amt ?? 0));
      });
      if (recipe.outputs) {
        Object.entries(recipe.outputs).forEach(([k, amt]) => {
          const key = k as SurvivalResourceId;
          next[key] = (next[key] ?? 0) + (amt ?? 0);
        });
      }
      return next;
    });
    if (recipe.unlockEquipment) {
      const gearId = recipe.unlockEquipment;
      const spec = EQUIPMENT_CATALOG[gearId];
      setEquipment((prev) => ({
        owned: prev.owned.includes(gearId) ? prev.owned : [...prev.owned, gearId],
        equipped: { ...prev.equipped, [spec.slot]: gearId },
      }));
      setStatusNotice(`Crafted & equipped ${spec.name}!`);
    } else {
      setStatusNotice(`Crafted ${recipe.label}!`);
    }
  }, []);

  const handleEquipItem = useCallback((id: EquipmentId) => {
    const spec = EQUIPMENT_CATALOG[id];
    setEquipment((prev) => ({
      ...prev,
      equipped: { ...prev.equipped, [spec.slot]: id },
    }));
    setStatusNotice(`Equipped ${spec.name}.`);
  }, []);

  const handleGatherResource = useCallback(
    (resource: SurvivalResourceId, amount: number, sourceLabel: string) => {
      setInventory((prev) => ({ ...prev, [resource]: (prev[resource] ?? 0) + amount }));
      incrementQuestMetric('harvest', 1);
      void completeWorldChallenge(`mine:${resource}:${Date.now()}`, 20);
      setStatusNotice(`Mined +${amount} ${SURVIVAL_RESOURCE_META[resource]?.label ?? resource} from ${sourceLabel}!`);
    },
    [completeWorldChallenge, incrementQuestMetric]
  );

  const handleMonsterDefeated = useCallback(
    (monsterName: string, loot: Partial<Record<SurvivalResourceId, number>>, xpReward: number) => {
      setInventory((prev) => {
        const next = { ...prev };
        Object.entries(loot).forEach(([k, v]) => {
          const key = k as SurvivalResourceId;
          next[key] = (next[key] ?? 0) + (v ?? 0);
        });
        return next;
      });
      const lootText = Object.entries(loot)
        .map(([k, v]) => `+${v} ${SURVIVAL_RESOURCE_META[k as SurvivalResourceId]?.label ?? k}`)
        .join(', ');
      setDiscoveryBanner({ title: `${monsterName} Defeated`, subtitle: lootText || 'Area Cleared', xp: xpReward });
      void completeWorldChallenge(`monster:${monsterName}:${Date.now()}`, xpReward);
    },
    [completeWorldChallenge]
  );

  const handlePlayerDamaged = useCallback(
    (rawDamage: number, attackerName: string) => {
      const shieldDef = equipment.equipped.offhand
        ? EQUIPMENT_CATALOG[equipment.equipped.offhand]?.defenseBonus ?? 0
        : 0;
      const armorDef = equipment.equipped.armor
        ? EQUIPMENT_CATALOG[equipment.equipped.armor]?.defenseBonus ?? 0
        : 0;
      const reduced = Math.max(2, Math.round(rawDamage * (1 - Math.min(0.65, shieldDef + armorDef))));
      setSurvival((prev) => {
        const nextHp = prev.health - reduced;
        if (nextHp <= 0) {
          const res = worldRef.current?.respawnPlayer(customSpawnPoint ? 'custom' : 'default', customSpawnPoint);
          setStatusNotice(
            `Defeated by ${attackerName} — respawned safely at ${res?.label ?? 'Safe Spawn'} with all progress preserved!`
          );
          return { ...prev, health: 85, hunger: Math.max(55, prev.hunger), thirst: Math.max(55, prev.thirst) };
        }
        return { ...prev, health: nextHp };
      });
      setStatusNotice(`${attackerName} struck for -${reduced} HP! Press K / Click to counter-attack.`);
    },
    [customSpawnPoint, equipment.equipped.armor, equipment.equipped.offhand]
  );

  // Respawn System: Set Personal Spawn Point + Execute Safe Respawn (Zero Progress Loss)
  const handleSetCustomSpawnHere = useCallback(() => {
    const check = worldRef.current?.canSetSpawnHere();
    if (!check?.ok || !check.pos) {
      setStatusNotice(check?.reason ?? 'Move onto safe dry land to set a personal spawn point.');
      return;
    }
    const nextSpawn = {
      ...check.pos,
      label: activeBiome.name,
    };
    setCustomSpawnPoint(nextSpawn);
    setStatusNotice(`Personal Spawn Point saved in ${activeBiome.name}!`);
    window.setTimeout(() => void saveContinuousWorld(true), 120);
  }, [activeBiome.name, saveContinuousWorld]);

  const openRespawnDialog = useCallback(
    (preferred?: 'custom' | 'last-safe' | 'default' | 'downtown') => {
      if (document.pointerLockElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
      const distToDefault = Math.hypot(telemetry.x - 0, telemetry.z - 148);
      const lastSafe = worldRef.current?.getLastSafePosition();
      const distToLastSafe = lastSafe
        ? Math.hypot(telemetry.x - lastSafe.x, telemetry.z - lastSafe.z)
        : 0;

      if (preferred) {
        setRespawnChoice(preferred);
      } else if (customSpawnPoint) {
        setRespawnChoice('custom');
      } else if (telemetry.inWater && distToLastSafe > 4) {
        setRespawnChoice('last-safe');
      } else if (distToDefault > 12) {
        setRespawnChoice('default');
      } else {
        setRespawnChoice('downtown');
      }
      setPauseMenuOpen(false);
      setRespawnConfirmOpen(true);
    },
    [customSpawnPoint, telemetry.inWater, telemetry.x, telemetry.z]
  );

  const handleRecoverPlayer = useCallback(() => {
    const res = worldRef.current?.recoverPlayer();
    setPauseMenuOpen(false);
    setRespawnConfirmOpen(false);
    setSettingsOpen(false);
    setMapOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (res) {
      setRespawnFlash(true);
      window.setTimeout(() => setRespawnFlash(false), 280);
      setStatusNotice(
        `Recovered safely to ${res.label} (${Math.round(res.x)}m, ${Math.round(res.z)}m) — physics reset & progress preserved.`
      );
      window.setTimeout(() => void saveContinuousWorld(true), 120);
    } else {
      setStatusNotice('World is still loading — try Recover Player again in a moment.');
    }
  }, [saveContinuousWorld]);

  const handleConfirmRespawn = useCallback(() => {
    const res = worldRef.current?.respawnPlayer(respawnChoice, customSpawnPoint);
    setRespawnConfirmOpen(false);
    setPauseMenuOpen(false);
    setSettingsOpen(false);
    setMapOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (res) {
      setRespawnFlash(true);
      window.setTimeout(() => setRespawnFlash(false), 380);
      setSurvival((prev) => ({
        ...prev,
        health: Math.max(80, prev.health),
        stamina: 100,
      }));
      setStatusNotice(`Respawned safely at ${res.label} (${Math.round(res.x)}m, ${Math.round(res.z)}m) — all progress preserved!`);
      window.setTimeout(() => void saveContinuousWorld(true), 120);
    } else {
      setStatusNotice('World is still loading — try Respawn again in a moment.');
    }
  }, [customSpawnPoint, respawnChoice, saveContinuousWorld]);

  // Apply remembered Village/Beach/Forest spawn choice on first world ready (if user remembered a non-city spawn)
  useEffect(() => {
    if (!worldReady || spawnSelectorOpen || initialPreferredSpawnAppliedRef.current) return;
    initialPreferredSpawnAppliedRef.current = true;
    if (preferredSpawnId !== 'city' && !customSpawnPoint) {
      const preset = WORLD_SPAWN_PRESETS.find((p) => p.id === preferredSpawnId);
      if (preset) {
        worldRef.current?.respawnPlayer('custom', {
          x: preset.x,
          y: 2,
          z: preset.z,
          yaw: preset.yaw,
          label: preset.name,
        });
      }
    }
  }, [customSpawnPoint, preferredSpawnId, spawnSelectorOpen, worldReady]);

  const handleSelectWorldSpawn = useCallback(
    (preset: WorldSpawnPreset, rememberDefault: boolean) => {
      setPreferredSpawnId(preset.id);
      if (rememberDefault) {
        try {
          window.localStorage.setItem(PREFERRED_SPAWN_STORAGE_KEY, preset.id);
        } catch {
          // ignore
        }
      }
      setSpawnSelectorOpen(false);
      setPauseMenuOpen(false);
      setRespawnConfirmOpen(false);
      initialPreferredSpawnAppliedRef.current = true;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const res = worldRef.current?.respawnPlayer('custom', {
        x: preset.x,
        y: 2,
        z: preset.z,
        yaw: preset.yaw,
        label: preset.name,
      });
      if (res) {
        setRespawnFlash(true);
        window.setTimeout(() => setRespawnFlash(false), 320);
        setStatusNotice(
          `Spawned at ${preset.name} (${Math.round(res.x)}m, ${Math.round(res.z)}m) — walk or drive anywhere seamlessly!`
        );
        window.setTimeout(() => void saveContinuousWorld(true), 180);
      }
    },
    [saveContinuousWorld]
  );

  const syncEconomyTransactionToServer = useCallback(
    (payload: {
      action: 'buy' | 'sell' | 'service' | 'wage';
      totalPrice: number;
      resourceId?: SurvivalResourceId;
      amount?: number;
    }) => {
      void fetch('/api/world/economy/transact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerKey,
          ...payload,
          clientCredits: credits,
          clientInventory: inventory,
        }),
      }).catch(() => {
        // Offline local state remains active until next continuous-state save
      });
    },
    [credits, inventory, ownerKey]
  );

  const recordWalletEntry = useCallback(
    (
      label: string,
      delta: number,
      category: 'purchase' | 'sale' | 'job' | 'delivery' | 'reward' | 'service'
    ) => {
      setWalletLedger((prev) => [
        {
          id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label,
          delta,
          category,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 39),
      ]);
    },
    []
  );

  // Automatic Express Delivery Job Arrival & Server-Validated Payout (+85 ZC / +45 XP)
  useEffect(() => {
    if (!activeDelivery) return;
    const dist = Math.hypot(telemetry.x - activeDelivery.destX, telemetry.z - activeDelivery.destZ);
    if (dist > 9.5) return;
    const completed = activeDelivery;
    setActiveDelivery(null);
    setActiveGpsDestination((prev) => (prev?.id === completed.id ? null : prev));
    setCredits((c) => c + completed.reward);
    recordWalletEntry(`Express Delivery: ${completed.parcelName} -> ${completed.destName}`, completed.reward, 'delivery');
    syncEconomyTransactionToServer({ action: 'wage', totalPrice: completed.reward });
    worldRef.current?.playTradeSound();
    void completeWorldChallenge(`delivery:${completed.id}`, 45);
    setDiscoveryBanner({
      title: 'EXPRESS DELIVERY COMPLETE',
      subtitle: `${completed.parcelName} delivered to ${completed.destName} (+${completed.reward} ZC)`,
      xp: 45,
    });
    setStatusNotice(`Delivered ${completed.parcelName} to ${completed.destName} (+${completed.reward} ZC · +45 XP)!`);
  }, [activeDelivery, completeWorldChallenge, recordWalletEntry, syncEconomyTransactionToServer, telemetry.x, telemetry.z]);

  // Shop Buy/Sell, Direct NPC Trade, Horse Care, Magic & Live World Events
  const handleShopBuy = useCallback(
    (listing: ShopItemListing) => {
      if (credits < listing.buyPrice) return;
      setCredits((c) => Math.max(0, c - listing.buyPrice));
      recordWalletEntry(`Bought +${listing.amount} ${listing.label}`, -listing.buyPrice, 'purchase');
      setInventory((prev) => ({
        ...prev,
        [listing.resourceId]: (prev[listing.resourceId] ?? 0) + listing.amount,
      }));
      setEconomy((prev) =>
        applyMarketTradeToEconomy(
          prev,
          listing.resourceId,
          -listing.amount,
          undefined,
          `Bought +${listing.amount} ${listing.label} for ${listing.buyPrice} ZC.`,
          worldHour
        )
      );
      syncEconomyTransactionToServer({
        action: 'buy',
        totalPrice: listing.buyPrice,
        resourceId: listing.resourceId,
        amount: listing.amount,
      });
      worldRef.current?.playTradeSound();
      setStatusNotice(`Purchased +${listing.amount} ${listing.label} for ${listing.buyPrice} ZC.`);
    },
    [credits, recordWalletEntry, syncEconomyTransactionToServer, worldHour]
  );

  const handleShopSell = useCallback(
    (resourceId: SurvivalResourceId, unitPrice: number) => {
      if ((inventory[resourceId] ?? 0) <= 0) return;
      setInventory((prev) => {
        if ((prev[resourceId] ?? 0) <= 0) return prev;
        return { ...prev, [resourceId]: prev[resourceId] - 1 };
      });
      setCredits((c) => c + unitPrice);
      recordWalletEntry(`Sold 1 ${SURVIVAL_RESOURCE_META[resourceId]?.label ?? resourceId}`, unitPrice, 'sale');
      setEconomy((prev) =>
        applyMarketTradeToEconomy(
          prev,
          resourceId,
          1,
          undefined,
          `Supplied 1 ${SURVIVAL_RESOURCE_META[resourceId]?.label ?? resourceId} to settlement market (+${unitPrice} ZC).`,
          worldHour
        )
      );
      syncEconomyTransactionToServer({
        action: 'sell',
        totalPrice: unitPrice,
        resourceId,
        amount: 1,
      });
      worldRef.current?.playTradeSound();
      setStatusNotice(`Sold 1 ${SURVIVAL_RESOURCE_META[resourceId]?.label ?? resourceId} for +${unitPrice} ZC.`);
    },
    [inventory, recordWalletEntry, syncEconomyTransactionToServer, worldHour]
  );

  const handleNpcTalkRecord = useCallback((citizenId: string, topic: string) => {
    setEconomy((prev) => {
      const cur = prev.npcRelations[citizenId] ?? {
        friendship: 10,
        timesSpoken: 0,
        giftedCount: 0,
        lastTopic: topic,
      };
      return {
        ...prev,
        npcRelations: {
          ...prev.npcRelations,
          [citizenId]: {
            ...cur,
            friendship: Math.min(100, cur.friendship + 2),
            timesSpoken: cur.timesSpoken + 1,
            lastTopic: topic,
          },
        },
      };
    });
  }, []);

  const handleNpcGiftFavorite = useCallback(
    (citizen: LivingCitizenSpec) => {
      const fav = citizen.favoriteGift;
      if ((inventory[fav] ?? 0) <= 0) return;
      setInventory((prev) => ({ ...prev, [fav]: Math.max(0, (prev[fav] ?? 0) - 1) }));
      setEconomy((prev) => {
        const cur = prev.npcRelations[citizen.id] ?? {
          friendship: 10,
          timesSpoken: 1,
          giftedCount: 0,
          lastTopic: 'gift',
        };
        return {
          ...prev,
          reputation: Math.min(100, prev.reputation + 2),
          npcRelations: {
            ...prev.npcRelations,
            [citizen.id]: {
              ...cur,
              friendship: Math.min(100, cur.friendship + 12),
              giftedCount: cur.giftedCount + 1,
              lastTopic: 'gift',
            },
          },
        };
      });
      worldRef.current?.playTradeSound();
      setStatusNotice(`Gifted ${SURVIVAL_RESOURCE_META[fav]?.label ?? fav} to ${citizen.name} (+12 Friendship)!`);
    },
    [inventory]
  );

  const handleBuyFromCitizen = useCallback(
    (citizen: LivingCitizenSpec, resourceId: SurvivalResourceId, unitPrice: number) => {
      if (credits < unitPrice) return;
      setCredits((c) => Math.max(0, c - unitPrice));
      setInventory((prev) => ({ ...prev, [resourceId]: (prev[resourceId] ?? 0) + 1 }));
      const label = SURVIVAL_RESOURCE_META[resourceId]?.label ?? resourceId;
      setEconomy((prev) =>
        applyMarketTradeToEconomy(
          prev,
          resourceId,
          -1,
          citizen.id,
          `Bought 1 ${label} from ${citizen.name} (${unitPrice} ZC).`,
          worldHour
        )
      );
      worldRef.current?.playTradeSound();
      setStatusNotice(`Bought 1 ${label} from ${citizen.name} for ${unitPrice} ZC.`);
    },
    [credits, worldHour]
  );

  const handleSellToCitizen = useCallback(
    (citizen: LivingCitizenSpec, resourceId: SurvivalResourceId, unitPrice: number) => {
      if ((inventory[resourceId] ?? 0) <= 0) return;
      setInventory((prev) => ({ ...prev, [resourceId]: Math.max(0, (prev[resourceId] ?? 0) - 1) }));
      setCredits((c) => c + unitPrice);
      const label = SURVIVAL_RESOURCE_META[resourceId]?.label ?? resourceId;
      setEconomy((prev) =>
        applyMarketTradeToEconomy(
          prev,
          resourceId,
          1,
          citizen.id,
          `Sold 1 ${label} to ${citizen.name} (+${unitPrice} ZC).`,
          worldHour
        )
      );
      worldRef.current?.playTradeSound();
      setStatusNotice(`Sold 1 ${label} to ${citizen.name} for +${unitPrice} ZC.`);
    },
    [inventory, worldHour]
  );

  const handleCycleSpell = useCallback(() => {
    setActiveSpellIndex((prev) => {
      const next = (prev + 1) % MAGIC_SPELLS.length;
      const spec = MAGIC_SPELLS[next];
      setStatusNotice(`Active Spell: ${spec.name} (${spec.element}) — Press T to cast.`);
      return next;
    });
  }, []);

  const handleMagicCast = useCallback(
    (res: { spellId: string; staminaCost: number; healHp?: number; boostedCrops?: number; label: string }) => {
      setSurvival((prev) => ({
        ...prev,
        stamina: Math.max(0, prev.stamina - res.staminaCost),
        health: res.healHp ? Math.min(prev.maxHealth, prev.health + res.healHp) : prev.health,
      }));
      setStatusNotice(res.label);
    },
    []
  );

  const handleHorseCareRequested = useCallback(
    (mountId: string, mountName: string) => {
      const feedFood: SurvivalResourceId | null =
        (inventory.wheat ?? 0) > 0 ? 'wheat' : (inventory.berries ?? 0) > 0 ? 'berries' : null;
      if (feedFood) {
        setInventory((prev) => ({ ...prev, [feedFood]: Math.max(0, (prev[feedFood] ?? 0) - 1) }));
      }
      const gain = feedFood ? 14 : 6;
      setEconomy((prev) => {
        const cur: HorseBondState = prev.horseBonds[mountId] ?? {
          bond: 10,
          staminaBonus: 0,
          speedBonus: 0,
          lastFedDay: 0,
        };
        const nextBondVal = Math.min(100, cur.bond + gain);
        const nextState: HorseBondState = {
          bond: nextBondVal,
          staminaBonus: Math.round((nextBondVal / 100) * 35),
          speedBonus: Math.round((nextBondVal / 100) * 35) / 10,
          lastFedDay: dayCount,
        };
        worldRef.current?.applyHorseBondToEngine(mountId, nextState);
        setStatusNotice(
          feedFood
            ? `Fed ${SURVIVAL_RESOURCE_META[feedFood].label} to ${mountName}! Bond ${nextBondVal}% (+${nextState.speedBonus} m/s speed)`
            : `Groomed ${mountName}! Bond ${nextBondVal}% (bring Wheat or Berries for +14 Bond)`
        );
        return {
          ...prev,
          horseBonds: { ...prev.horseBonds, [mountId]: nextState },
        };
      });
    },
    [dayCount, inventory.berries, inventory.wheat]
  );

  const handleChestOpened = useCallback(
    (reward: { credits: number; resources: Record<string, number>; label: string }) => {
      setCredits((c) => c + reward.credits);
      setInventory((prev) => {
        const next = { ...prev };
        Object.entries(reward.resources).forEach(([k, v]) => {
          const key = k as SurvivalResourceId;
          next[key] = (next[key] ?? 0) + (v ?? 0);
        });
        return next;
      });
      setDiscoveryBanner({
        title: `${reward.label} Opened!`,
        subtitle: `+${reward.credits} ZC & Treasure Loot`,
        xp: 65,
      });
      void completeWorldChallenge(`chest:${reward.label}:${Date.now()}`, 65);
    },
    [completeWorldChallenge]
  );

  const handleEventClaimed = useCallback(
    (reward: { credits: number; crystal: number; title: string }) => {
      setCredits((c) => c + reward.credits);
      setInventory((prev) => ({ ...prev, crystal: (prev.crystal ?? 0) + reward.crystal }));
      setDiscoveryBanner({
        title: reward.title,
        subtitle: `Live Event Claimed · +${reward.credits} ZC · +${reward.crystal} Crystal`,
        xp: 120,
      });
      void completeWorldChallenge(`event:${reward.title}:${Date.now()}`, 120);
    },
    [completeWorldChallenge]
  );

  const handleFarmEvent = useCallback(
    (ev: { kind: 'plant' | 'water' | 'harvest'; label: string; yieldItem?: SurvivalResourceId; amount?: number }) => {
      if (ev.kind === 'plant') {
        setInventory((prev) => ({ ...prev, seeds: Math.max(0, (prev.seeds ?? 0) - 1) }));
      } else if (ev.kind === 'harvest' && ev.yieldItem && ev.amount) {
        setInventory((prev) => ({
          ...prev,
          [ev.yieldItem!]: (prev[ev.yieldItem!] ?? 0) + ev.amount!,
          seeds: (prev.seeds ?? 0) + 1,
        }));
        incrementQuestMetric('harvest', 1);
      }
      setStatusNotice(ev.label);
    },
    [incrementQuestMetric]
  );

  const canAffordSandboxItem = useCallback(
    (item: SandboxItemSpec) =>
      creativeUnlimited ||
      Object.entries(item.cost).every(([res, amt]) => (inventory[res as SurvivalResourceId] ?? 0) >= (amt ?? 0)),
    [creativeUnlimited, inventory]
  );

  const handleSandboxPlaced = useCallback(
    (item: SandboxItemSpec, placedBlocks: number) => {
      if (!creativeUnlimited) {
        setInventory((prev) => {
          const next = { ...prev };
          Object.entries(item.cost).forEach(([res, amt]) => {
            const key = res as SurvivalResourceId;
            next[key] = Math.max(0, (next[key] ?? 0) - (amt ?? 0));
          });
          return next;
        });
      }
      incrementQuestMetric('build', 1);
      setStatusNotice(`Placed ${item.label} (${placedBlocks}) — Settlement: ${settlement.tier}`);
    },
    [creativeUnlimited, incrementQuestMetric, settlement.tier]
  );

  const handleCatchFish = useCallback(
    (fish: FishCatchSpec) => {
      setInventory((prev) => ({ ...prev, fish: (prev.fish ?? 0) + 1 }));
      incrementQuestMetric('fish', 1);
      void completeWorldChallenge(`fish:${fish.name}:${Date.now()}`, fish.xpReward);
    },
    [completeWorldChallenge, incrementQuestMetric]
  );

  const handleCapturePhoto = useCallback(() => {
    const dataUrl = worldRef.current?.capturePhoto();
    if (!dataUrl) return;
    const newPhoto: CapturedWorldPhoto = {
      id: `photo-${Date.now()}`,
      dataUrl,
      regionName: activeBiome.name,
      locationName: telemetry.currentLocationName,
      capturedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setPhotos((prev) => [newPhoto, ...prev].slice(0, 12));
    incrementQuestMetric('photo', 1);
    setStatusNotice(`Travel Photo saved from ${activeBiome.name}!`);
  }, [activeBiome.name, incrementQuestMetric, telemetry.currentLocationName]);

  const handleDiscoverLocation = useCallback(
    (loc: RegionLocationMarker) => {
      setDiscoveredIds((prev) => (prev.includes(loc.id) ? prev : [...prev, loc.id]));
      setDiscoveryBanner({ title: loc.name, subtitle: loc.subtitle, xp: loc.xpReward });
      void completeWorldChallenge(`world:${loc.id}`, loc.xpReward);
    },
    [completeWorldChallenge]
  );

  const handleInteract = useCallback(
    (item: WorldInteractable) => {
      if (item.kind === 'fish') {
        setFishingSpot(item);
        return;
      }
      if (item.kind === 'workbench') {
        setActivitiesTab('crafting');
        setActivitiesOpen(true);
        setSettingsOpen(false);
        return;
      }
      if (item.kind === 'rest') {
        setSurvival((prev) => ({
          ...prev,
          health: 100,
          hunger: Math.max(prev.hunger, 92),
          thirst: Math.max(prev.thirst, 92),
          stamina: 100,
        }));
        if (worldHour >= 20 || worldHour < 6.5) {
          setWorldHour(8.0);
          setDayCount((d) => d + 1);
        }
        setStatusNotice('Rested in your Willowbrook Residence · Full Health & Stamina restored!');
        setDiscoveryBanner({
          title: 'WELL RESTED AT HOME',
          subtitle: 'Health, Stamina & Energy restored to 100%',
          xp: 15,
        });
        return;
      }
      if (item.kind === 'cook') {
        if ((inventory.meat ?? 0) >= 1) {
          setInventory((prev) => ({
            ...prev,
            meat: Math.max(0, (prev.meat ?? 0) - 1),
            cookedMeal: (prev.cookedMeal ?? 0) + 1,
          }));
          setSurvival((prev) => ({ ...prev, stamina: Math.min(100, prev.stamina + 18) }));
          setStatusNotice('Cooked a Gourmet Home Meal from 1 Meat (+1 Cooked Meal in Backpack)!');
        } else if ((inventory.berries ?? 0) >= 2) {
          setInventory((prev) => ({
            ...prev,
            berries: Math.max(0, (prev.berries ?? 0) - 2),
            cookedMeal: (prev.cookedMeal ?? 0) + 1,
          }));
          setSurvival((prev) => ({ ...prev, stamina: Math.min(100, prev.stamina + 15) }));
          setStatusNotice('Baked a Warm Berry Tart from 2 Berries (+1 Cooked Meal in Backpack)!');
        } else {
          setStatusNotice('Kitchen needs 1 Meat or 2 Berries to cook — forage nearby or visit Café Lumière!');
        }
        return;
      }
      if (item.kind === 'shop' && item.shopId) {
        setActiveShopId(item.shopId);
        return;
      }
      if (item.kind === 'transit') {
        setTransitModalOpen(true);
        return;
      }
      if (item.kind === 'delivery-job') {
        if (activeDelivery) {
          setStatusNotice(
            `Delivery in progress: Bring ${activeDelivery.parcelName} to ${activeDelivery.destName} (follow live 3D GPS route!).`
          );
          return;
        }
        const deliveryCatalog = [
          { parcelName: 'Artisan Espresso & Pastries', destName: 'Downtown Civic Office', destX: -13.0, destZ: 24.0 },
          { parcelName: 'Luxury Silk & Watch Box', destName: 'Zynora Crest Luxury Mansion', destX: 82.0, destZ: 171.0 },
          { parcelName: 'Fresh Valley Produce Crate', destName: 'Zynora Galleria Grand Mall', destX: 156.0, destZ: 40.0 },
          { parcelName: 'Archival Chronicle Parcel', destName: 'Willowbrook Library Lounge', destX: 15.0, destZ: 162.0 },
        ];
        let picked = deliveryCatalog[deliveryIndexRef.current % deliveryCatalog.length];
        for (let tries = 0; tries < deliveryCatalog.length; tries++) {
          const cand = deliveryCatalog[(deliveryIndexRef.current + tries) % deliveryCatalog.length];
          if (Math.hypot(cand.destX - item.x, cand.destZ - item.z) > 25) {
            picked = cand;
            deliveryIndexRef.current = (deliveryIndexRef.current + tries + 1) % deliveryCatalog.length;
            break;
          }
        }
        const jobId = `delivery-${Date.now()}`;
        const job = {
          id: jobId,
          parcelName: picked.parcelName,
          pickupName: item.title,
          destName: picked.destName,
          destX: picked.destX,
          destZ: picked.destZ,
          reward: 85,
        };
        setActiveDelivery(job);
        setActiveGpsDestination({
          id: jobId,
          name: `Deliver: ${picked.destName}`,
          subtitle: `${picked.parcelName} · +85 ZC`,
          category: 'event',
          x: picked.destX,
          z: picked.destZ,
          accentHex: '#F59E0B',
        });
        worldRef.current?.playTradeSound();
        setDiscoveryBanner({
          title: 'EXPRESS DELIVERY STARTED',
          subtitle: `Deliver ${picked.parcelName} to ${picked.destName} (+85 ZC)`,
          xp: 10,
        });
        setStatusNotice(`Delivery accepted! Follow the live 3D GPS route to ${picked.destName} for +85 ZC.`);
        return;
      }
      if (item.kind === 'office-work') {
        if (survival.stamina < 15) {
          setStatusNotice('You need at least 15 Stamina to work an office shift — rest at home or grab espresso at Café Lumière.');
          return;
        }
        const wage = 45;
        setCredits((c) => c + wage);
        recordWalletEntry('Downtown Civic Operations Shift', wage, 'job');
        setSurvival((prev) => ({
          ...prev,
          stamina: Math.max(0, prev.stamina - 15),
          hunger: Math.max(0, prev.hunger - 5),
        }));
        syncEconomyTransactionToServer({ action: 'wage', totalPrice: wage });
        worldRef.current?.playTradeSound();
        void completeWorldChallenge(`office-shift:${Date.now()}`, 30);
        setDiscoveryBanner({
          title: 'CIVIC SHIFT COMPLETED',
          subtitle: 'Coordinated Downtown transit & market logistics (+45 ZC)',
          xp: 30,
        });
        setStatusNotice('Completed Downtown Civic Operations shift (+45 ZC · +30 XP)!');
        return;
      }
      if (item.kind === 'wardrobe') {
        setStatusNotice('Opening your Master Bedroom Wardrobe & Outfit Customizer...');
        navigate('/avatar');
        return;
      }
      if (item.kind === 'read-book') {
        setLibraryChapterIdx((prev) => (prev === null ? 0 : (prev + 1) % 5));
        setSurvival((prev) => ({ ...prev, stamina: Math.min(100, prev.stamina + 25) }));
        void completeWorldChallenge('willow-library-chronicles', 20);
        setStatusNotice('Opened Zynora World Chronicles in Willowbrook Reading Lounge (+25 Stamina).');
        return;
      }
      if (item.kind === 'property-deed') {
        setPropertyDeedOpen(true);
        void fetch(`/api/world/properties?owner=${encodeURIComponent(ownerKey)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (!data) return;
            if (data.myProperty) {
              setPropertyNameInput(data.myProperty.propertyName || 'Willowbrook Residence');
              setPropertyTaglineInput(data.myProperty.tagline || '');
              setPropertyVisibility(data.myProperty.visibility || 'private');
            }
            if (Array.isArray(data.publicProperties)) {
              setPublicProperties(data.publicProperties);
            }
          })
          .catch(() => {
            // keep local defaults
          });
        return;
      }
      if (item.kind === 'garage-service') {
        const tunePrice = 20;
        if (credits < tunePrice) {
          setStatusNotice(`Auto Tune-Up & Refuel costs ${tunePrice} ZC (You have ${credits} ZC).`);
          return;
        }
        setCredits((c) => Math.max(0, c - tunePrice));
        recordWalletEntry('Auto Garage Tune-Up & Refuel', -tunePrice, 'service');
        setSurvival((prev) => ({
          ...prev,
          stamina: 100,
          health: Math.min(100, prev.health + 20),
        }));
        syncEconomyTransactionToServer({ action: 'service', totalPrice: tunePrice });
        worldRef.current?.playTradeSound();
        setDiscoveryBanner({
          title: 'AUTO GARAGE TUNE-UP',
          subtitle: 'Mechanic Viktor tuned your ride & restored Stamina',
          xp: 25,
        });
        setStatusNotice('Vehicle tuned & topped up by Mechanic Viktor (-20 ZC · +25 XP)!');
        return;
      }
      if (item.kind === 'cafe') {
        const mealPrice = 25;
        if (credits < mealPrice) {
          setStatusNotice(`Café Lumière Espresso & Bistro Meal costs ${mealPrice} ZC (You have ${credits} ZC).`);
          return;
        }
        setCredits((c) => Math.max(0, c - mealPrice));
        recordWalletEntry(item.title || 'Café Lumière Espresso & Meal', -mealPrice, 'service');
        setSurvival((prev) => ({
          ...prev,
          hunger: Math.min(100, prev.hunger + 55),
          thirst: Math.min(100, prev.thirst + 45),
          stamina: Math.min(100, prev.stamina + 35),
          health: Math.min(100, prev.health + 15),
        }));
        setInventory((prev) => ({ ...prev, cookedMeal: (prev.cookedMeal ?? 0) + 1 }));
        syncEconomyTransactionToServer({
          action: 'service',
          totalPrice: mealPrice,
          resourceId: 'cookedMeal',
          amount: 1,
        });
        worldRef.current?.playTradeSound();
        setStatusNotice('Ordered Espresso & Bistro Meal at Café Lumière (-25 ZC · +1 Cooked Meal)!');
        return;
      }
      setActiveInteractionModal(item);
    },
    [
      activeDelivery,
      completeWorldChallenge,
      credits,
      inventory.berries,
      inventory.meat,
      navigate,
      ownerKey,
      recordWalletEntry,
      survival.stamina,
      syncEconomyTransactionToServer,
      worldHour,
    ]
  );

  const handleRaceFinished = useCallback(
    (course: RaceCourseSpec, timeSec: number) => {
      const reward = course.xpReward ?? 120;
      setDiscoveryBanner({ title: `${course.name} Complete!`, subtitle: `Finished in ${timeSec.toFixed(2)}s`, xp: reward });
      incrementQuestMetric('race', 1);
      void completeWorldChallenge(`race:${course.id}:${Date.now()}`, reward);
    },
    [completeWorldChallenge, incrementQuestMetric]
  );

  const handleDiscoverCreature = useCallback(
    (info: { species: string; name: string; habitat: string; lore: string; xp: number }) => {
      setDiscoveredCreatureSpecies((prev) => {
        if (prev.includes(info.species)) return prev;
        const next = [...prev, info.species];
        try {
          window.localStorage.setItem('zynora_discovered_creatures_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setDiscoveryBanner({
        title: `CREATURE DISCOVERED: ${info.name}`,
        subtitle: `${info.habitat} — ${info.lore}`,
        xp: info.xp,
      });
      setStatusNotice(`Bestiary unlocked: ${info.name} (${info.habitat}) · +${info.xp} XP`);
      void completeWorldChallenge(`creature-discovery:${info.species}`, info.xp);
    },
    [completeWorldChallenge]
  );

  // Stable single-registration Global Keyboard Shortcuts (zero listener churn / zero duplicates)
  const shortcutStateRef = useRef({
    activeInteractionModal,
    activeNpcCitizen,
    activeShopId,
    activeSpellId: activeSpell.id,
    activitiesOpen,
    fishingSpot,
    handleQuickDrink,
    handleQuickEat,
    handleRecoverPlayer,
    isUiBlockingInput,
    mapOpen,
    openRespawnDialog,
    pauseMenuOpen,
    respawnConfirmOpen,
    sandboxMode,
    settingsOpen,
    transitModalOpen,
    propertyDeedOpen,
    walletModalOpen,
    libraryChapterIdx,
    drivingVehicleName: telemetry.drivingVehicleName,
  });
  shortcutStateRef.current = {
    activeInteractionModal,
    activeNpcCitizen,
    activeShopId,
    activeSpellId: activeSpell.id,
    activitiesOpen,
    fishingSpot,
    handleQuickDrink,
    handleQuickEat,
    handleRecoverPlayer,
    isUiBlockingInput,
    mapOpen,
    openRespawnDialog,
    pauseMenuOpen,
    respawnConfirmOpen,
    sandboxMode,
    settingsOpen,
    transitModalOpen,
    propertyDeedOpen,
    walletModalOpen,
    libraryChapterIdx,
    drivingVehicleName: telemetry.drivingVehicleName,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        (e.target.tagName === 'INPUT' ||
          e.target.tagName === 'TEXTAREA' ||
          e.target.tagName === 'SELECT' ||
          e.target.isContentEditable)
      ) {
        return;
      }
      const s = shortcutStateRef.current;

      // Escape: close top modal or toggle Pause Menu
      if (e.code === 'Escape') {
        if (e.repeat) return;
        e.preventDefault();
        if (s.respawnConfirmOpen) {
          setRespawnConfirmOpen(false);
        } else if (
          s.activeNpcCitizen ||
          s.activeShopId ||
          s.transitModalOpen ||
          s.propertyDeedOpen ||
          s.walletModalOpen ||
          s.libraryChapterIdx !== null ||
          s.mapOpen ||
          s.settingsOpen ||
          s.activitiesOpen ||
          s.fishingSpot ||
          s.activeInteractionModal ||
          s.sandboxMode
        ) {
          setActiveNpcCitizen(null);
          setActiveShopId(null);
          setTransitModalOpen(false);
          setPropertyDeedOpen(false);
          setWalletModalOpen(false);
          setLibraryChapterIdx(null);
          setMapOpen(false);
          setSettingsOpen(false);
          setActivitiesOpen(false);
          setFishingSpot(null);
          setActiveInteractionModal(null);
          setSandboxMode(false);
        } else {
          setPauseMenuOpen((v) => !v);
        }
        return;
      }

      // F8 / Shift+U: Instant Stuck Player Recovery (works even from menus)
      if (e.code === 'F8' || (e.shiftKey && e.code === 'KeyU')) {
        if (e.repeat) return;
        e.preventDefault();
        s.handleRecoverPlayer();
        return;
      }

      // F9 / Shift+R: Safe Respawn Dialog
      if (e.code === 'F9' || (e.shiftKey && e.code === 'KeyR' && !s.sandboxMode)) {
        if (e.repeat) return;
        e.preventDefault();
        s.openRespawnDialog();
        return;
      }

      // Allow M and Q to close their own open drawers cleanly
      if (e.code === 'KeyM' && !e.repeat && s.mapOpen) {
        setMapOpen(false);
        return;
      }
      if (e.code === 'KeyQ' && !e.repeat && s.activitiesOpen) {
        setActivitiesOpen(false);
        return;
      }

      // Block all other HUD/gameplay hotkeys while a menu or modal is active
      if (s.isUiBlockingInput || e.repeat) return;

      if (e.code === 'KeyV') {
        setCameraSettings((prev) => ({
          ...prev,
          cameraMode: prev.cameraMode === 'first-person' ? 'third-person' : 'first-person',
        }));
      } else if (e.code === 'KeyB') {
        setSandboxMode((v) => !v);
      } else if (e.code === 'KeyQ') {
        setActivitiesOpen((v) => !v);
        setMapOpen(false);
        setSettingsOpen(false);
      } else if (e.code === 'KeyM') {
        setMapOpen((v) => !v);
        setActivitiesOpen(false);
        setSettingsOpen(false);
      } else if (e.code === 'KeyH') {
        if (!s.drivingVehicleName) {
          setHudHidden((v) => !v);
        }
      } else if (e.code === 'Digit1') {
        worldRef.current?.mineOrAttack('mine');
      } else if (e.code === 'Digit2') {
        worldRef.current?.mineOrAttack('combat');
      } else if (e.code === 'Digit3') {
        s.handleQuickEat();
      } else if (e.code === 'Digit4') {
        s.handleQuickDrink();
      } else if (e.code === 'Digit5') {
        worldRef.current?.farmAction('wheat');
      } else if (e.code === 'Digit6') {
        setSandboxMode((v) => !v);
      } else if (e.code === 'Digit7') {
        setActivitiesTab('crafting');
        setActivitiesOpen((v) => !v);
      } else if (e.code === 'Digit8') {
        worldRef.current?.castSpell(s.activeSpellId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Mobile Virtual Joystick
  const onJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };
  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOriginRef.current) return;
    const maxR = 32;
    const dx = e.clientX - joyOriginRef.current.x;
    const dy = e.clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0 ? (dx / dist) * clamped : 0;
    const ny = dist > 0 ? (dy / dist) * clamped : 0;
    setJoyKnob({ x: nx, y: ny });
    worldRef.current?.setJoystick(nx / maxR, ny / maxR);
  };
  const onJoyEnd = () => {
    joyOriginRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    worldRef.current?.setJoystick(0, 0);
  };

  const headingDeg = (((180 - (telemetry.cameraYaw * 180) / Math.PI) % 360) + 360) % 360;
  const miniMapPx = 50 + (telemetry.x / CONTINUOUS_WORLD_HALF_SIZE) * 44;
  const miniMapPy = 50 + (telemetry.z / CONTINUOUS_WORLD_HALF_SIZE) * 44;

  const weatherIcon =
    weather === 'stormy' ? <CloudLightning className="w-3.5 h-3.5 text-amber-300" />
    : weather === 'rainy' ? <CloudRain className="w-3.5 h-3.5 text-[#38BDF8]" />
    : weather === 'snowy' ? <Snowflake className="w-3.5 h-3.5 text-[#BAE6FD]" />
    : weather === 'sandstorm' ? <Wind className="w-3.5 h-3.5 text-amber-400" />
    : weather === 'foggy' ? <CloudFog className="w-3.5 h-3.5 text-[#CBD5E1]" />
    : weather === 'cloudy' ? <Cloud className="w-3.5 h-3.5 text-[#94A3B8]" />
    : <Sun className="w-3.5 h-3.5 text-amber-300" />;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#060914] text-[#F4F6FB] select-none">
      {/* FULL-VIEWPORT SEAMLESS CONTINUOUS 3D OPEN WORLD */}
      <ZynoraWorldFoundation3D
        ref={worldRef}
        avatar={userAvatar}
        pet={aiPet}
        showPet={showPet}
        timeOfDay={timeOfDay}
        weather={weather}
        worldHour={worldHour}
        dayCount={dayCount}
        season={season}
        activeSpellId={activeSpell.id}
        horseBonds={economy.horseBonds}
        quality={quality}
        shadowsEnabled={settings.graphics?.shadows ?? true}
        reflectionsEnabled={settings.graphics?.reflections ?? true}
        particlesEnabled={settings.graphics?.particleEffects ?? true}
        paused={isGamePaused}
        inputBlocked={isUiBlockingInput}
        vehicleGarageConfigs={vehicleGarage.configs}
        cameraSettings={cameraSettings}
        audioMuted={audioMuted}
        audioVolume={audioVolume}
        discoveredLocationIds={discoveredIds}
        equipment={equipment}
        hasSeeds={(inventory.seeds ?? 0) > 0}
        hasWater={(inventory.water ?? 0) > 0}
        sandboxMode={sandboxMode}
        selectedSandboxItem={selectedSandboxItem}
        sandboxRotation={sandboxRotation}
        bestRaceTimes={activityProgress.bestRaceTimes}
        canAffordSandboxItem={canAffordSandboxItem}
        onSandboxPlaced={handleSandboxPlaced}
        onSandboxRemoved={() => setStatusNotice('Removed placed block.')}
        onSandboxRotate={() => setSandboxRotation((r) => (r + 1) % 4)}
        onSandboxCountChange={setPlacedSandboxCount}
        onFarmCountChange={setFarmPlotCount}
        onGatherResource={handleGatherResource}
        onMonsterDefeated={handleMonsterDefeated}
        onPlayerDamaged={handlePlayerDamaged}
        onFarmEvent={handleFarmEvent}
        onFootballGoal={(score) => setDiscoveryBanner({ title: 'STADIUM GOAL!', subtitle: `Match Score: ${score}`, xp: 30 })}
        onStatusMessage={setStatusNotice}
        onRaceStateChange={setActiveRace}
        onRaceFinished={handleRaceFinished}
        onLoadProgress={(s, p) => {
          setLoadStage(s);
          setLoadPct(p);
        }}
        onReady={() => setWorldReady(true)}
        onTelemetry={setTelemetry}
        onNearbyInteractable={setNearbyInteractable}
        onInteract={handleInteract}
        onOpenNpcDialogue={(citizen) => setActiveNpcCitizen(citizen)}
        onMagicCast={handleMagicCast}
        onCycleSpell={handleCycleSpell}
        onHorseCareRequested={handleHorseCareRequested}
        onDiscoverLocation={handleDiscoverLocation}
        discoveredCreatureSpecies={discoveredCreatureSpecies}
        onDiscoverCreature={handleDiscoverCreature}
        onCameraDistanceChange={(dist) =>
          setCameraSettings((prev) =>
            Math.abs(prev.cameraDistance - dist) < 0.05 ? prev : { ...prev, cameraDistance: dist }
          )
        }
        onOpenShop={(shopId) => setActiveShopId(shopId)}
        onChestOpened={handleChestOpened}
        onEventClaimed={handleEventClaimed}
        onActiveEventChange={setActiveWorldEvent}
        customSpawnPoint={customSpawnPoint}
        activeGpsDestination={activeGpsDestination}
        onGpsRouteUpdate={setGpsRoute}
        onGpsArrived={(dest) => {
          setActiveGpsDestination(null);
          setGpsRoute(null);
          setDiscoveryBanner({
            title: 'DESTINATION REACHED',
            subtitle: `Arrived at ${dest.name}`,
            xp: 25,
          });
        }}
        className="w-full h-full"
      />

      {/* INITIAL SEAMLESS WORLD LOADING OVERLAY */}
      {!worldReady && (
        <div className="fixed inset-0 z-50 bg-[#050814] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md w-full space-y-6">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#101A3B] border border-[#22D3EE]/60 flex items-center justify-center">
              <Compass className="w-7 h-7 text-[#22D3EE]" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-widest uppercase text-[#67E8F9]">
                Zynora World 5.0 · Living 2.4km Open Universe
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                Entering Continuous Open World
              </h1>
              <p className="text-xs text-[#98A4C8] leading-relaxed">
                Cities, suburbs, villages, forests, deserts, polar glaciers, tropical islands &amp;
                underground mines — all connected seamlessly with zero region teleports.
              </p>
            </div>
            <div className="space-y-2">
              <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#22D3EE] to-[#7C5CFF] transition-all duration-300"
                  style={{ width: `${Math.max(12, loadPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#98A4C8] tabular-nums">
                <span>{loadStage}</span>
                <span>{loadPct}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RESTORE HUD BUTTON */}
      {hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className="fixed top-4 right-4 z-30 h-10 px-3.5 rounded-xl bg-[#0A0F24]/94 border border-white/[0.16] text-xs font-medium text-white inline-flex items-center gap-2 cursor-pointer"
        >
          <Eye className="w-4 h-4 text-[#22D3EE]" />
          <span>Show HUD (H)</span>
        </button>
      )}

      {/* TOP MINIMAL GAME HUD (ZERO TELEPORT REGION SWITCHER!) */}
      {!hudHidden && worldReady && (
        <header className="pointer-events-none fixed top-0 inset-x-0 z-20 p-3 sm:p-4 flex items-start justify-between gap-3">
          {/* Top-Left: Return + Live Seamless Biome & Temperature Plaque + Live Event */}
          <div className="pointer-events-auto flex flex-col items-start gap-1.5 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  void saveContinuousWorld(true);
                  navigate('/home');
                }}
                className="h-10 px-3 rounded-xl bg-[#0A0F24]/92 border border-white/[0.14] text-xs font-medium text-[#D8E2F8] hover:text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hub</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMapOpen(true);
                }}
                className="h-10 px-3.5 rounded-xl bg-[#0A0F24]/92 border border-white/[0.14] hover:border-[#22D3EE]/60 text-left inline-flex items-center gap-2.5 cursor-pointer min-w-0"
              >
                <MapPin className="w-4 h-4 shrink-0" style={{ color: activeBiome.accentHex }} />
                <div className="leading-tight min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {telemetry.shelterName
                      ? `${telemetry.shelterName} (Inside)`
                      : telemetry.underwater
                        ? 'Underwater Ocean Reef'
                        : activeBiome.name}
                  </p>
                  <p className="text-[10px] text-[#98A4C8] truncate tabular-nums">
                    {WORLD_SEASONS[season].label} · Day {dayCount} · {formatWorldClock(worldHour)} ·{' '}
                    {survival.ambientTempC}°C · {discoveredIds.length}/{CONTINUOUS_LANDMARKS.length}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setWalletModalOpen(true);
                }}
                title="Z-Coin Wallet & Transaction History Ledger"
                className="hidden md:inline-flex h-10 px-3 rounded-xl bg-[#0A0F24]/92 border border-amber-400/35 hover:border-amber-300 text-amber-200 items-center gap-1.5 text-xs font-bold tabular-nums shrink-0 cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5 text-amber-300" />
                <span>{credits} ZC</span>
              </button>
            </div>

            {activeWorldEvent && !activeWorldEvent.claimed && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMapOpen(true);
                }}
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#110D28]/92 border border-purple-400/45 text-[11px] text-purple-100 hover:border-purple-300 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-purple-300 shrink-0" />
                <span className="font-semibold truncate max-w-[200px]">{activeWorldEvent.title}</span>
                <span className="font-mono text-[10px] text-purple-300 tabular-nums">
                  {Math.round(Math.hypot(activeWorldEvent.x - telemetry.x, activeWorldEvent.z - telemetry.z))}m · {activeWorldEvent.remainingSec}s
                </span>
              </button>
            )}
          </div>

          {/* Top-Center: Fortnite / Free Fire Cardinal Compass + Live GPS Waypoint Tracker */}
          <div className="hidden lg:flex flex-col items-center gap-1 pointer-events-auto">
            <div className="flex items-center justify-center relative w-72 h-9 rounded-xl bg-[#0A0F24]/92 border border-white/[0.14] overflow-hidden">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0.5 h-2 bg-[#22D3EE]" />
              {COMPASS_POINTS.map((pt) => {
                let delta = pt.deg - headingDeg;
                if (delta > 180) delta -= 360;
                if (delta < -180) delta += 360;
                if (Math.abs(delta) > 85) return null;
                const xPct = 50 + (delta / 85) * 46;
                return (
                  <span
                    key={pt.label}
                    style={{ left: `${xPct}%` }}
                    className={`absolute -translate-x-1/2 font-mono ${
                      pt.label === 'N'
                        ? 'text-xs font-bold text-[#22D3EE]'
                        : pt.label.length === 1
                          ? 'text-xs font-semibold text-white'
                          : 'text-[10px] text-[#8E9AC0]'
                    }`}
                  >
                    {pt.label}
                  </span>
                );
              })}
              {gpsRoute && (() => {
                let gDelta = gpsRoute.bearingDeg - headingDeg;
                if (gDelta > 180) gDelta -= 360;
                if (gDelta < -180) gDelta += 360;
                const gx = Math.max(6, Math.min(94, 50 + (gDelta / 85) * 46));
                return (
                  <span
                    style={{ left: `${gx}%` }}
                    title={`GPS: ${gpsRoute.destination.name} (${gpsRoute.totalDistanceM}m)`}
                    className="absolute -translate-x-1/2 bottom-1 w-2.5 h-2.5 rotate-45 bg-[#22D3EE] border border-white"
                  />
                );
              })()}
            </div>
            {gpsRoute && activeGpsDestination && (
              <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-lg bg-[#0A132C]/94 border border-[#22D3EE]/50 text-[11px] text-white">
                <Compass className="w-3 h-3 text-[#22D3EE] shrink-0" />
                <span className="font-semibold truncate max-w-[165px]">
                  {activeGpsDestination.name}
                </span>
                <span className="font-mono text-[#67E8F9] tabular-nums">
                  {gpsRoute.totalDistanceM}m
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setActiveGpsDestination(null);
                    setGpsRoute(null);
                  }}
                  aria-label="Clear GPS Waypoint"
                  className="text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            {activeDelivery && (
              <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-lg bg-[#1A1305]/94 border border-amber-400/55 text-[11px] text-amber-100">
                <Package className="w-3 h-3 text-amber-300 shrink-0" />
                <span className="font-semibold truncate max-w-[205px]">
                  {activeDelivery.parcelName} → {activeDelivery.destName}
                </span>
                <span className="font-mono text-amber-300 tabular-nums">
                  {Math.round(Math.hypot(activeDelivery.destX - telemetry.x, activeDelivery.destZ - telemetry.z))}m · +{activeDelivery.reward} ZC
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setActiveDelivery(null);
                    setActiveGpsDestination((prev) => (prev?.id === activeDelivery.id ? null : prev));
                    setStatusNotice('Express delivery cancelled.');
                  }}
                  aria-label="Cancel Active Delivery"
                  className="text-amber-300/80 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Top-Right: Responsive Wrapping Controls — Respawn & Menu ALWAYS Visible */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 max-w-[62vw]">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                openRespawnDialog();
              }}
              title="Respawn Safely to Dry Land (Shift+R / F9)"
              className="h-10 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/55 text-xs font-bold text-amber-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
              <span>Respawn</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setPauseMenuOpen(true);
              }}
              title="Pause Menu & Spawn Point (Esc)"
              className="h-10 px-3 rounded-xl bg-[#0A0F24]/92 border border-white/[0.18] hover:border-[#22D3EE] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Menu className="w-4 h-4 text-[#22D3EE]" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            <div className="h-10 p-1 rounded-xl bg-[#0A0F24]/92 border border-white/[0.14] inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setCameraSettings((p) => ({ ...p, cameraMode: 'third-person' }));
                }}
                className={`h-full px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  cameraSettings.cameraMode === 'third-person'
                    ? 'bg-[#22D3EE] text-[#050914]'
                    : 'text-[#9AA6C8] hover:text-white'
                }`}
              >
                3rd
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setCameraSettings((p) => ({ ...p, cameraMode: 'first-person' }));
                }}
                className={`h-full px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  cameraSettings.cameraMode === 'first-person'
                    ? 'bg-[#7C5CFF] text-white'
                    : 'text-[#9AA6C8] hover:text-white'
                }`}
              >
                1st
              </button>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSandboxMode((v) => !v);
              }}
              title="Sandbox Build Mode (B)"
              className={`h-10 px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                sandboxMode
                  ? 'bg-[#22D3EE] border-[#67E8F9] text-[#050914]'
                  : 'bg-[#0A0F24]/92 border-white/[0.14] text-white hover:border-[#22D3EE]/60'
              }`}
            >
              <Blocks className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Build</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setActivitiesOpen((v) => !v);
                setSettingsOpen(false);
              }}
              title="Crafting, Gear & Missions (Q)"
              className={`h-10 px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                activitiesOpen
                  ? 'bg-amber-400 border-amber-300 text-[#050914]'
                  : 'bg-[#0A0F24]/92 border-white/[0.14] text-white hover:border-amber-400/60'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Craft</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setMapOpen(true);
              }}
              title="Seamless Continent Map (M)"
              className="h-10 px-2.5 rounded-xl bg-[#0A0F24]/92 border border-white/[0.14] hover:border-[#22D3EE]/60 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MapIcon className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span className="hidden lg:inline">Map</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                void saveContinuousWorld(false);
              }}
              title="Save Continuous World Progress"
              className={`h-10 w-10 rounded-xl bg-[#0A0F24]/92 border text-emerald-300 inline-flex items-center justify-center cursor-pointer ${
                savingWorld ? 'border-emerald-400 bg-emerald-500/15' : 'border-white/[0.14] hover:border-emerald-400/60'
              }`}
            >
              <Save className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                handleCapturePhoto();
              }}
              title="Snap 3D Travel Photo"
              className="hidden sm:inline-flex h-10 w-10 rounded-xl bg-[#0A0F24]/92 border border-white/[0.14] hover:border-[#7C5CFF] text-[#A78BFA] items-center justify-center cursor-pointer"
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSettingsOpen((v) => !v);
                setActivitiesOpen(false);
              }}
              title="World & Camera Settings"
              className="h-10 w-10 rounded-xl bg-[#0A0F24]/92 border border-white/[0.14] text-[#C8D1EA] hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <Settings2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setHudHidden(true);
              }}
              title="Hide HUD (H)"
              className="hidden md:inline-flex h-10 w-10 rounded-xl bg-[#0A0F24]/92 border border-white/[0.14] text-[#C8D1EA] hover:text-white items-center justify-center cursor-pointer"
            >
              <EyeOff className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* BRIEF SMOOTH RESPAWN TRANSITION OVERLAY */}
      {respawnFlash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-[#050A18]/70 transition-opacity duration-300" />
      )}

      {/* DISCOVERY / VICTORY BANNER */}
      {discoveryBanner && !hudHidden && (
        <div className="pointer-events-none fixed top-16 inset-x-0 z-25 flex justify-center px-4">
          <div className="px-5 py-3 rounded-2xl bg-[#0A1128]/95 border border-[#22D3EE]/55 shadow-[0_16px_45px_rgba(0,0,0,0.85)] text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#67E8F9]">
              {discoveryBanner.subtitle} · +{discoveryBanner.xp} XP
            </p>
            <p className="font-display text-lg font-semibold text-white">{discoveryBanner.title}</p>
          </div>
        </div>
      )}

      {/* SUBTLE STATUS TOAST */}
      {statusNotice && !hudHidden && (
        <div className="pointer-events-none fixed top-32 inset-x-0 z-25 flex justify-center px-4">
          <div className="px-4 py-1.5 rounded-xl bg-[#0A0F24]/92 border border-white/[0.16] text-xs text-[#E2E8F8]">
            {statusNotice}
          </div>
        </div>
      )}

      {/* ACTIVE RACE HUD */}
      {activeRace && !hudHidden && (
        <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-25 px-4 py-2 rounded-xl bg-[#0A0F24]/95 border border-[#22D3EE]/60 flex items-center gap-4 text-xs">
          <span className="font-semibold text-white">{activeRace.courseName}</span>
          <span className="font-mono text-[#67E8F9] tabular-nums">
            CP {activeRace.checkpointIndex}/{activeRace.totalCheckpoints} · {activeRace.elapsedSec.toFixed(1)}s
          </span>
          <button
            type="button"
            onClick={() => worldRef.current?.stopRace()}
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            Quit
          </button>
        </div>
      )}

      {/* FIRST-PERSON SUBTLE RETICLE */}
      {!hudHidden && worldReady && cameraSettings.cameraMode === 'first-person' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <Crosshair className="w-4 h-4 text-white/55" />
        </div>
      )}

      {/* STUCK PLAYER RECOVERY PROMPT (ONLY APPEARS WHEN GENUINELY BLOCKED WHILE MOVING) */}
      {!hudHidden && worldReady && telemetry.isStuck && !pauseMenuOpen && !respawnConfirmOpen && (
        <div className="pointer-events-none fixed top-20 inset-x-0 z-30 flex justify-center px-4">
          <div className="pointer-events-auto max-w-lg w-full px-4 py-3 rounded-2xl bg-[#190F18]/95 border border-amber-400/60 shadow-[0_18px_50px_rgba(0,0,0,0.88)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/45 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">Movement Obstruction Detected</p>
                <p className="text-[11px] text-amber-200/90 truncate">
                  {telemetry.stuckReason || 'Character appears blocked — recover to last verified safe ground.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleRecoverPlayer();
                }}
                className="px-3 py-1.5 rounded-xl bg-[#22D3EE] hover:bg-[#38BDF8] text-[#050914] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LifeBuoy className="w-3.5 h-3.5" />
                <span>Recover (F8)</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  openRespawnDialog();
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-amber-100 text-xs font-semibold cursor-pointer"
              >
                Respawn
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONTEXTUAL INTERACTION / DRIVING / RIDING / SWIMMING & DIVING BAR */}
      {!hudHidden && worldReady && (nearbyInteractable || telemetry.drivingVehicleName || telemetry.ridingMountName || telemetry.inWater) && (
        <div className="pointer-events-none fixed bottom-24 inset-x-0 z-20 flex flex-col items-center gap-2 px-4">
          {telemetry.drivingVehicleName || telemetry.ridingMountName ? (
            <div className="pointer-events-auto px-4 py-2 rounded-xl bg-[#0A0F24]/94 border border-[#22D3EE]/50 flex flex-wrap items-center justify-center gap-3 text-xs">
              <span className="font-semibold text-white">
                {telemetry.drivingVehicleName || telemetry.ridingMountName}
              </span>
              <span className="font-mono text-[#67E8F9] tabular-nums">
                {telemetry.speedKmh ?? 0} km/h
              </span>
              {(telemetry.drivingVehicleType === 'helicopter' || telemetry.drivingVehicleType === 'aircraft') && (
                <span className="font-mono text-emerald-300 tabular-nums">
                  ALT {Math.round(telemetry.vehicleAltitude ?? 0)}m · Space Up · C Down
                </span>
              )}
              {telemetry.drivingVehicleName && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    worldRef.current?.honkHorn();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-[#E2E8F8] font-semibold cursor-pointer"
                >
                  Horn (H)
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  worldRef.current?.exitVehicle();
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>Exit (F)</span>
              </button>
            </div>
          ) : (
            <>
              {nearbyInteractable && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    worldRef.current?.interactNearest();
                  }}
                  className="pointer-events-auto px-4 py-2 rounded-xl bg-[#0A1128]/95 border border-[#22D3EE]/60 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                >
                  <span className="px-1.5 py-0.5 rounded bg-[#22D3EE] text-[#050914] font-mono text-[10px]">
                    {nearbyInteractable.kind === 'vehicle' ? 'F' : 'E'}
                  </span>
                  <span>
                    {nearbyInteractable.actionLabel}: {nearbyInteractable.title}
                  </span>
                </button>
              )}

              {telemetry.inWater && (
                <div className="pointer-events-auto px-3.5 py-2 rounded-2xl bg-[#071F32]/95 border border-[#38BDF8]/55 flex flex-wrap items-center justify-center gap-2 text-xs text-[#E0F2FE] shadow-[0_12px_32px_rgba(0,0,0,0.72)]">
                  <span className="font-semibold text-[#67E8F9] tabular-nums">
                    {telemetry.underwater || telemetry.diving ? 'Diving Underwater' : 'Swimming'} ·{' '}
                    {(telemetry.waterDepth ?? 0).toFixed(1)}m
                  </span>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.currentTarget.blur();
                      worldRef.current?.setSwimButtons(true, false);
                    }}
                    onPointerUp={() => worldRef.current?.setSwimButtons(false, false)}
                    onPointerLeave={() => worldRef.current?.setSwimButtons(false, false)}
                    onPointerCancel={() => worldRef.current?.setSwimButtons(false, false)}
                    className="px-2.5 py-1 rounded-lg bg-[#0EA5E9]/25 hover:bg-[#0EA5E9]/40 border border-[#38BDF8]/50 text-white font-semibold inline-flex items-center gap-1 cursor-pointer select-none"
                  >
                    <ArrowDown className="w-3 h-3" />
                    <span>Dive (C)</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.currentTarget.blur();
                      worldRef.current?.setSwimButtons(false, true);
                    }}
                    onPointerUp={() => worldRef.current?.setSwimButtons(false, false)}
                    onPointerLeave={() => worldRef.current?.setSwimButtons(false, false)}
                    onPointerCancel={() => worldRef.current?.setSwimButtons(false, false)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/50 text-emerald-100 font-semibold inline-flex items-center gap-1 cursor-pointer select-none"
                  >
                    <ArrowUp className="w-3 h-3" />
                    <span>Surface / Exit (Space)</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      openRespawnDialog('last-safe');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-100 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Respawn Shore</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* SANDBOX BUILDING 2.0 BAR */}
      {!hudHidden && worldReady && sandboxMode && (
        <SandboxBuildBar
          selectedItem={selectedSandboxItem}
          onSelectItem={setSelectedSandboxItem}
          rotationQuarter={sandboxRotation}
          onRotate={() => setSandboxRotation((r) => (r + 1) % 4)}
          creativeUnlimited={creativeUnlimited}
          onToggleCreative={() => setCreativeUnlimited((v) => !v)}
          resources={inventory}
          placedCount={placedSandboxCount}
          settlementTier={settlement.tier}
          onPlace={() => worldRef.current?.placeSandboxItem()}
          onRemove={() => worldRef.current?.removeSandboxItem()}
          onUndo={() => worldRef.current?.undoSandbox()}
          onRedo={() => worldRef.current?.redoSandbox()}
          onClearRegion={() => worldRef.current?.clearSandboxRegion()}
          onOpenCrafting={() => {
            setActivitiesTab('crafting');
            setActivitiesOpen(true);
          }}
          onClose={() => setSandboxMode(false)}
        />
      )}

      {/* BOTTOM-LEFT: COMPACT SURVIVAL VITALS PANEL */}
      {!hudHidden && worldReady && (
        <div className="pointer-events-none fixed bottom-3 left-3 z-20 hidden sm:flex flex-col gap-1.5 w-52 p-2.5 rounded-2xl bg-[#0A0F24]/90 border border-white/[0.12]">
          <div className="flex items-center justify-between text-[10px] font-semibold">
            <span className="inline-flex items-center gap-1 text-[#CBD5E1]">
              <Thermometer className="w-3 h-3 text-[#38BDF8]" />
              {survival.bodyTempC.toFixed(1)}°C
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider ${
                survival.statusTag === 'Freezing' || survival.statusTag === 'Overheating'
                  ? 'bg-rose-500/25 text-rose-200'
                  : survival.statusTag === 'Sheltered'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-white/[0.08] text-[#9EEAF9]'
              }`}
            >
              {survival.statusTag}
            </span>
          </div>
          {[
            { label: 'HP', val: survival.health, color: '#F43F5E', icon: <Heart className="w-3 h-3 text-rose-400" /> },
            { label: 'Food', val: survival.hunger, color: '#F59E0B', icon: <Utensils className="w-3 h-3 text-amber-400" /> },
            { label: 'Water', val: survival.thirst, color: '#38BDF8', icon: <Droplets className="w-3 h-3 text-sky-400" /> },
            { label: 'Stam', val: survival.stamina, color: '#4ADE80', icon: <Zap className="w-3 h-3 text-emerald-400" /> },
          ].map((bar) => (
            <div key={bar.label} className="flex items-center gap-1.5">
              {bar.icon}
              <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(0, Math.min(100, bar.val))}%`, backgroundColor: bar.color }}
                />
              </div>
              <span className="w-7 text-right font-mono text-[10px] text-[#98A4C8] tabular-nums">
                {Math.round(bar.val)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* BOTTOM-CENTER: 7-SLOT SURVIVAL & SANDBOX HOTBAR */}
      {!hudHidden && worldReady && !sandboxMode && (
        <div className="pointer-events-none fixed bottom-3 inset-x-0 z-20 flex justify-center px-3">
          <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-2xl bg-[#0A0F24]/92 border border-white/[0.14] shadow-[0_14px_40px_rgba(0,0,0,0.8)]">
            {[
              {
                key: '1',
                label: 'Mine',
                icon: <Pickaxe className="w-4 h-4 text-[#CBD5E1]" />,
                badge: EQUIPMENT_CATALOG[equipment.equipped.tool]?.miningPower ? `T${EQUIPMENT_CATALOG[equipment.equipped.tool].miningPower}` : 'T1',
                onClick: () => worldRef.current?.mineOrAttack('mine'),
              },
              {
                key: '2',
                label: 'Combat',
                icon: <Swords className="w-4 h-4 text-[#A78BFA]" />,
                badge: `${EQUIPMENT_CATALOG[equipment.equipped.weapon]?.attackDamage ?? 24}`,
                onClick: () => worldRef.current?.mineOrAttack('combat'),
              },
              {
                key: '3',
                label: 'Eat',
                icon: <Utensils className="w-4 h-4 text-amber-300" />,
                badge: `${(inventory.cookedMeal ?? 0) + (inventory.berries ?? 0) + (inventory.fish ?? 0)}`,
                onClick: handleQuickEat,
              },
              {
                key: '4',
                label: 'Water',
                icon: <Droplets className="w-4 h-4 text-sky-300" />,
                badge: `${inventory.water ?? 0}`,
                onClick: handleQuickDrink,
              },
              {
                key: '5',
                label: 'Farm (G)',
                icon: <Sprout className="w-4 h-4 text-emerald-300" />,
                badge: `${inventory.seeds ?? 0}`,
                onClick: () => worldRef.current?.farmAction('wheat'),
              },
              {
                key: '6',
                label: 'Build (B)',
                icon: <Blocks className="w-4 h-4 text-[#22D3EE]" />,
                badge: `${placedSandboxCount}`,
                onClick: () => setSandboxMode(true),
              },
              {
                key: '7',
                label: 'Bag (Q)',
                icon: <Shield className="w-4 h-4 text-amber-200" />,
                badge: `${equipment.owned.length}`,
                onClick: () => {
                  setActivitiesTab('gear');
                  setActivitiesOpen(true);
                },
              },
              {
                key: '8',
                label: `${activeSpell.name.split(' ')[0]} (T)`,
                icon: <Sparkles className="w-4 h-4" style={{ color: activeSpell.accentHex }} />,
                badge: 'Y',
                onClick: () => worldRef.current?.castSpell(activeSpell.id),
              },
            ].map((slot) => (
              <button
                key={slot.key}
                type="button"
                onClick={slot.onClick}
                title={`${slot.label} (Key ${slot.key})`}
                className="relative w-12 h-12 sm:w-14 sm:h-12 rounded-xl bg-white/[0.04] hover:bg-white/[0.11] border border-white/[0.09] hover:border-[#22D3EE]/55 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono text-[#7C89AD]">{slot.key}</span>
                {slot.icon}
                <span className="text-[9px] text-[#C8D1EA] font-medium truncate max-w-[48px]">{slot.label.split(' ')[0]}</span>
                <span className="absolute top-0.5 right-1 text-[8px] font-mono text-[#67E8F9] tabular-nums">
                  {slot.badge}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* BOTTOM-RIGHT: COMPACT TOGGLEABLE CORNER MINI-MAP */}
      {!hudHidden && worldReady && (
        <div className="pointer-events-auto fixed bottom-3 right-3 z-20 hidden md:flex flex-col items-end gap-1.5">
          {miniMapOpen ? (
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              title="Click to open full Seamless Continent Map (M)"
              className="relative w-32 h-32 rounded-2xl bg-[#092138]/95 border border-white/[0.18] hover:border-[#22D3EE] overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.8)] cursor-pointer"
            >
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <rect x="0" y="0" width="100" height="100" fill="#0B3B5E" />
                <path d="M 0,0 L 100,0 L 100,24 Q 50,26 0,21 Z" fill="#DCEBFA" fillOpacity="0.82" />
                <path d="M 4,22 Q 50,18 96,23 L 96,86 Q 60,82 4,56 Z" fill="#29523A" />
                <path d="M 60,56 Q 82,52 96,62 L 96,92 Q 74,94 60,76 Z" fill="#C49A5A" fillOpacity="0.82" />
                <rect x="41" y="42" width="18" height="14" rx="2" fill="#334155" />
                <line x1="50" y1="14" x2="50" y2="66" stroke="#E2E8F0" strokeOpacity="0.6" strokeWidth="1.2" />
                <line x1="16" y1="50" x2="86" y2="54" stroke="#E2E8F0" strokeOpacity="0.55" strokeWidth="1.2" />
                <circle cx={miniMapPx} cy={miniMapPy} r="3.4" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="1.1" />
              </svg>
              <span className="absolute top-1 right-1.5 text-[9px] font-mono font-bold text-[#67E8F9]">N</span>
              <span className="absolute bottom-1 inset-x-1 text-[8px] font-semibold text-white truncate text-center bg-[#060B1A]/75 rounded px-1">
                {activeBiome.name}
              </span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setMiniMapOpen((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-[#0A0F24]/90 border border-white/[0.12] text-[10px] text-[#9AA6C8] hover:text-white cursor-pointer"
          >
            {miniMapOpen ? 'Hide Mini-Map' : 'Show Mini-Map'}
          </button>
        </div>
      )}

      {/* MOBILE VIRTUAL JOYSTICK */}
      {!hudHidden && worldReady && (
        <div className="sm:hidden fixed bottom-20 left-4 z-20">
          <div
            onPointerDown={onJoyStart}
            onPointerMove={onJoyMove}
            onPointerUp={onJoyEnd}
            onPointerCancel={onJoyEnd}
            className="w-20 h-20 rounded-full bg-[#0A0F24]/80 border border-white/20 flex items-center justify-center touch-none"
          >
            <div
              className="w-9 h-9 rounded-full bg-[#22D3EE]/85"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>
        </div>
      )}

      {/* WORLD & WEATHER SETTINGS DRAWER */}
      {settingsOpen && (
        <aside className="fixed top-[66px] right-3 w-[340px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-84px)] overflow-y-auto z-30 rounded-2xl bg-[#0A0F24] border border-white/[0.16] shadow-[0_24px_75px_rgba(0,0,0,0.88)] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-white">World &amp; Controls</h3>
            <button type="button" onClick={() => setSettingsOpen(false)} className="text-[#9AA6C8] hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#9AA6C8]">
                Celestial Clock · {formatWorldClock(worldHour)}
              </span>
              <span className="font-mono text-[10px] text-[#67E8F9]">
                Day {dayCount} · {moonPhase.label}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {TIME_PRESETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setWorldHour(timePresetToHour(t.id))}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    timeOfDay === t.id ? 'bg-[#22D3EE] text-[#050914]' : 'bg-white/[0.05] text-[#C8D1EA]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setAutoCycle((v) => !v)}
                className={`py-1 px-2 rounded-lg text-[10.5px] font-semibold cursor-pointer border ${
                  autoCycle
                    ? 'bg-[#22D3EE]/15 border-[#22D3EE]/50 text-[#E0F2FE]'
                    : 'bg-white/[0.04] border-white/[0.1] text-[#9AA6C8]'
                }`}
              >
                24h Cycle: {autoCycle ? 'Live' : 'Paused'}
              </button>
              <button
                type="button"
                onClick={() => setAutoWeather((v) => !v)}
                className={`py-1 px-2 rounded-lg text-[10.5px] font-semibold cursor-pointer border ${
                  autoWeather
                    ? 'bg-[#7C5CFF]/20 border-[#A78BFA]/50 text-[#EDE9FE]'
                    : 'bg-white/[0.04] border-white/[0.1] text-[#9AA6C8]'
                }`}
              >
                Auto-Weather: {autoWeather ? 'On' : 'Manual'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#9AA6C8]">Living Season</span>
              <span className="text-[10px] text-emerald-300">
                Crops {Math.round(WORLD_SEASONS[season].cropGrowthMultiplier * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {SEASON_ORDER.map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => setSeason(sid)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    season === sid ? 'bg-emerald-400 text-[#050914]' : 'bg-white/[0.05] text-[#C8D1EA]'
                  }`}
                >
                  {WORLD_SEASONS[sid].label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-[#9AA6C8] inline-flex items-center gap-1.5">
              {weatherIcon} Dynamic Weather
            </p>
            <div className="grid grid-cols-4 gap-1">
              {WEATHER_PRESETS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWeather(w.id)}
                  className={`py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
                    weather === w.id ? 'bg-[#7C5CFF] text-white' : 'bg-white/[0.05] text-[#C8D1EA]'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-white">Civilization Supply Ledger</span>
              <span className="font-mono text-[10px] text-amber-300">Trust {economy.reputation}/100</span>
            </div>
            <div className="space-y-1 text-[10.5px] text-[#A8B4D4]">
              {economy.recentEvents.slice(0, 3).map((ev) => (
                <p key={ev.id} className="leading-snug">
                  <span className="font-mono text-[#67E8F9] mr-1">{ev.timeLabel}</span>
                  {ev.text}
                </p>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => setAudioMuted((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              {audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#22D3EE]" />}
              <span>{audioMuted ? 'Muted' : 'Audio On'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPet((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-xs text-white cursor-pointer"
            >
              AI Pet: {showPet ? 'Visible' : 'Hidden'}
            </button>
          </div>

          <div className="pt-2 border-t border-white/[0.08] space-y-2">
            <button
              type="button"
              onClick={handleRecoverPlayer}
              className="w-full py-2 px-3 rounded-xl bg-[#22D3EE]/15 hover:bg-[#22D3EE]/25 border border-[#22D3EE]/50 text-[#E0F2FE] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LifeBuoy className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span>Recover Player — Last Safe Spot (F8)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                openRespawnDialog();
              }}
              className="w-full py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
              <span>Respawn Player (Shift+R / F9)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleSetCustomSpawnHere();
                setSettingsOpen(false);
              }}
              className="w-full py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5 text-emerald-300" />
              <span>Set Personal Spawn Point Here</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[11px] text-[#A8B3D4] space-y-2">
            <p className="font-semibold text-white">Controls Reference</p>
            <div className="grid grid-cols-[110px_1fr] gap-y-1 gap-x-2 text-[10.5px]">
              <span className="font-mono text-[#67E8F9]">W A S D</span>
              <span>Move (Walk / Climb Slopes)</span>
              <span className="font-mono text-[#67E8F9]">Shift / 2×W</span>
              <span>Run &amp; Sprint</span>
              <span className="font-mono text-[#67E8F9]">Space</span>
              <span>Jump / Surface in Water</span>
              <span className="font-mono text-[#67E8F9]">C</span>
              <span>Crouch (Land) / Dive (Water)</span>
              <span className="font-mono text-[#67E8F9]">T / Y</span>
              <span>Cast Magic Spell / Switch Spell</span>
              <span className="font-mono text-[#67E8F9]">Mouse / Wheel</span>
              <span>Look Around &amp; Zoom Camera</span>
              <span className="font-mono text-[#67E8F9]">V</span>
              <span>Switch 1st / 3rd Person</span>
              <span className="font-mono text-[#67E8F9]">Esc</span>
              <span>Pause Menu / Close Panels</span>
              <span className="font-mono text-[#67E8F9]">F8 / Shift+U</span>
              <span>Recover Player (Safe Spot)</span>
              <span className="font-mono text-[#67E8F9]">F9 / Shift+R</span>
              <span>Respawn Menu</span>
              <span className="font-mono text-[#67E8F9]">E / F / K</span>
              <span>Talk·Trade·Feed / Ride / Mine</span>
              <span className="font-mono text-[#67E8F9]">B / M / Q / G</span>
              <span>Build · Map · Craft · Farm</span>
            </div>
          </div>
        </aside>
      )}

      {/* SEAMLESS CONTINENT MAP (ORIENTATION & DISCOVERY ONLY — ZERO TELEPORT) */}
      <CentralValleyMapModal
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        playerPos={{ x: telemetry.x, z: telemetry.z, yaw: telemetry.yaw, cameraYaw: telemetry.cameraYaw }}
        currentBiomeId={currentBiomeId}
        discoveredLocationIds={discoveredIds}
        placedBlockCount={placedSandboxCount}
        farmPlotCount={farmPlotCount}
        settlementTier={settlement.tier}
        customSpawnPoint={customSpawnPoint}
        activeWorldEvent={activeWorldEvent}
        activeGpsDestination={activeGpsDestination}
        onSetGpsDestination={(dest) => {
          setActiveGpsDestination(dest);
          if (dest) {
            setStatusNotice(`GPS Route locked to ${dest.name} — follow the 3D chevrons & sky beacon!`);
          } else {
            setGpsRoute(null);
            setStatusNotice('GPS Waypoint cleared.');
          }
        }}
      />

      {/* SURVIVAL CRAFTING, EQUIPMENT, INVENTORY, MISSIONS & PHOTOS DRAWER */}
      <WorldActivitiesDrawer
        open={activitiesOpen}
        initialTab={activitiesTab}
        onClose={() => setActivitiesOpen(false)}
        inventory={inventory}
        equipment={equipment}
        activityProgress={activityProgress}
        photos={photos}
        onCraftSurvivalRecipe={handleCraftSurvivalRecipe}
        onEquipItem={handleEquipItem}
        onConsumeItem={handleConsumeItem}
        onCapturePhoto={handleCapturePhoto}
        onDeletePhoto={(id) => setPhotos((prev) => prev.filter((p) => p.id !== id))}
        completedMissionIds={completedMissionIds}
        playerPos={{ x: telemetry.x, z: telemetry.z }}
      />

      {/* FUNCTIONAL IN-WORLD SHOP MODAL (LIVE SUPPLY/DEMAND ECONOMY) */}
      {activeShopId && (
        <WorldShopModal
          shopId={activeShopId}
          credits={credits}
          resources={inventory}
          economy={economy}
          onBuy={handleShopBuy}
          onSell={handleShopSell}
          onClose={() => setActiveShopId(null)}
        />
      )}

      {/* LIVING CITIZEN CONVERSATION & DIRECT PROFESSION TRADE MODAL */}
      {activeNpcCitizen && (
        <WorldNpcDialogueModal
          citizen={activeNpcCitizen}
          worldHour={worldHour}
          season={season}
          weather={weather}
          credits={credits}
          resources={inventory}
          economy={economy}
          onTalkRecord={handleNpcTalkRecord}
          onGiftFavorite={handleNpcGiftFavorite}
          onBuyFromCitizen={handleBuyFromCitizen}
          onSellToCitizen={handleSellToCitizen}
          onClose={() => setActiveNpcCitizen(null)}
        />
      )}

      {/* ZYNORA EXPRESS PUBLIC TRANSIT BUS MODAL */}
      {transitModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zynora Express Public Transit"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040712]/80 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0A0F24] border border-white/[0.16] shadow-[0_28px_85px_rgba(0,0,0,0.9)] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                  Zynora Public Transit · 10 ZC Fare
                </p>
                <h2 className="font-display text-lg font-semibold text-white">Express Bus Line</h2>
              </div>
              <button
                type="button"
                onClick={() => setTransitModalOpen(false)}
                aria-label="Close Transit Schedule"
                className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] text-[#B8C2E0] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5">
              <p className="text-xs text-[#94A3B8] mb-3">
                Select a continental Express Bus stop. Your balance: <span className="text-white font-semibold">{credits} ZC</span>.
              </p>
              {[
                { label: 'Downtown Zynora Plaza', subtitle: 'Metropolis Skyscrapers, Galleria & Clinic', x: 0, z: 26, yaw: Math.PI },
                { label: 'Azure Coast Marina Pier', subtitle: 'Waterfront Harbor, Boats & Coralhaven Ferry', x: 6, z: 344, yaw: 0 },
                { label: 'Hearthstone Village Square', subtitle: 'Countryside Farms, Stables & Stone Bridge', x: 338, z: 114, yaw: -Math.PI / 2 },
                { label: 'Willowbrook Avenue Hub', subtitle: 'Home, Café Lumière, Fresh Market & Auto Garage', x: -6.5, z: 144.5, yaw: Math.PI },
              ].map((stop) => (
                <button
                  key={stop.label}
                  type="button"
                  onClick={() => {
                    const fare = 10;
                    if (credits < fare) {
                      setStatusNotice(`Express Bus ticket costs ${fare} ZC (You have ${credits} ZC).`);
                      return;
                    }
                    setCredits((c) => Math.max(0, c - fare));
                    recordWalletEntry(`Express Bus Ticket to ${stop.label}`, -fare, 'service');
                    syncEconomyTransactionToServer({ action: 'service', totalPrice: fare });
                    worldRef.current?.respawnPlayer('custom', {
                      x: stop.x,
                      z: stop.z,
                      yaw: stop.yaw,
                      label: stop.label,
                    });
                    worldRef.current?.playTradeSound();
                    setTransitModalOpen(false);
                    setDiscoveryBanner({
                      title: 'EXPRESS TRANSIT ARRIVAL',
                      subtitle: `Arrived at ${stop.label} (-10 ZC)`,
                      xp: 10,
                    });
                    setStatusNotice(`Zynora Express Bus arrived at ${stop.label} (-10 ZC).`);
                  }}
                  className="w-full text-left px-4 py-3 rounded-xl bg-white/[0.04] hover:bg-[#0EA5E9]/20 border border-white/[0.1] hover:border-[#38BDF8]/50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-white">{stop.label}</div>
                    <div className="text-[11px] text-[#94A3B8]">{stop.subtitle}</div>
                  </div>
                  <span className="text-xs font-semibold text-[#38BDF8] shrink-0">10 ZC</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Z-COIN WALLET & TRANSACTION HISTORY LEDGER MODAL */}
      {walletModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Z-Coin Wallet & Transaction Ledger"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040712]/80 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#0A0F24] border border-amber-400/35 shadow-[0_28px_85px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-[82vh]">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
                  <Receipt className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                    Zynora Banking &amp; Economy
                  </p>
                  <h2 className="font-display text-lg font-semibold text-white">Z-Coin Wallet Ledger</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Close Wallet Ledger"
                className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] text-[#B8C2E0] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30">
                  <p className="text-[10px] uppercase tracking-wider text-amber-200/80">Balance</p>
                  <p className="font-mono text-lg font-bold text-amber-200 tabular-nums">{credits} ZC</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25">
                  <p className="text-[10px] uppercase tracking-wider text-emerald-200/80">Earned</p>
                  <p className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                    +{walletLedger.filter((t) => t.delta > 0).reduce((acc, t) => acc + t.delta, 0)} ZC
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/25">
                  <p className="text-[10px] uppercase tracking-wider text-rose-200/80">Spent</p>
                  <p className="font-mono text-lg font-bold text-rose-300 tabular-nums">
                    {walletLedger.filter((t) => t.delta < 0).reduce((acc, t) => acc + t.delta, 0)} ZC
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AC0]">
                  Recent Transactions ({walletLedger.length})
                </p>
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {walletLedger.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate">{entry.label}</p>
                        <p className="text-[10px] text-[#8E9AC0] uppercase tracking-wider">
                          {entry.category} · {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                          entry.delta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} ZC
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WILLOWBROOK READING LOUNGE — ZYNORA WORLD CHRONICLES MODAL */}
      {libraryChapterIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zynora World Chronicles"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040712]/80 p-4"
        >
          {(() => {
            const chapters = [
              {
                title: 'I. The Founding of Willowbrook Avenue',
                region: 'Willowbrook Suburbs',
                body: 'Built along the gentle terrace south of Zynora Metropolis, Willowbrook grew around its stone fountain, bakery ovens, and cedar homesteads. Every dawn, Farmer Bram sends wheat across Silverwind Bridge while Café Lumière opens its terrace to early commuters.',
              },
              {
                title: 'II. Crown Citadel & the Sky Waterfall',
                region: 'Aethelgard Overlook',
                body: 'Perched high on the eastern ridge, the Aethelgard Crown Citadel overlooks the valley through mist rising from its glacial plunge pool. Arcane crystals suspended near the cliffs hum brightest at twilight.',
              },
              {
                title: 'III. Downtown Zynora & the Express Line',
                region: 'Downtown Metropolis',
                body: 'Chief Architect Marcus Vance designed the Grand Boulevard so pedestrians, bicycles, cars, and Express Buses share one continuous corridor from Azure Coast Marina all the way to the Dragonspine alpine pass.',
              },
              {
                title: 'IV. Tides of Azure Coast & Coralhaven',
                region: 'Sapphire Ocean',
                body: 'Sailors at Azure Marina Pier chart currents past the Sunken Coral Vault toward Coralhaven Tropical Island. Sea turtles and vibrant reef fish shelter beneath the illuminated coral arches below the surface.',
              },
              {
                title: 'V. Northern Lights of Glacierheim',
                region: 'Polar Frontier',
                body: 'Far north beyond the alpine peaks, Dr. Soren Lindqvist maintains the heated Glacierheim Polar Station. Explorers who pack warm alpine stew and thermal gear witness emerald auroras dancing above frost-crowned pines.',
              },
            ];
            const ch = chapters[libraryChapterIdx % chapters.length];
            return (
              <div className="w-full max-w-lg rounded-2xl bg-[#0A0F24] border border-white/[0.16] shadow-[0_28px_85px_rgba(0,0,0,0.9)] overflow-hidden">
                <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-[#A78BFA]">
                      Willowbrook Community Library · {ch.region}
                    </p>
                    <h2 className="font-display text-lg font-semibold text-white">{ch.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLibraryChapterIdx(null)}
                    aria-label="Close Chronicles"
                    className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] text-[#B8C2E0] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-5 space-y-4">
                  <p className="text-sm leading-relaxed text-[#CBD5E1]">{ch.body}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
                    <span className="text-xs text-[#94A3B8]">
                      Chapter {(libraryChapterIdx % chapters.length) + 1} of {chapters.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setLibraryChapterIdx((i) => ((i ?? 0) + 1) % chapters.length)}
                        className="px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] text-white text-xs font-semibold cursor-pointer"
                      >
                        Next Chapter
                      </button>
                      <button
                        type="button"
                        onClick={() => setLibraryChapterIdx(null)}
                        className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white text-xs font-semibold cursor-pointer"
                      >
                        Done Reading
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* PLAYER PROPERTY DEED & SHARED HOMES REGISTRY MODAL */}
      {propertyDeedOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Property Ownership Deed"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040712]/80 p-4"
        >
          <div className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl bg-[#0A0F24] border border-white/[0.16] shadow-[0_28px_85px_rgba(0,0,0,0.9)] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between shrink-0">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#38BDF8]">
                  Zynora Land Registry · Ownership Deed
                </p>
                <h2 className="font-display text-lg font-semibold text-white">Your Property & Public Homes</h2>
              </div>
              <button
                type="button"
                onClick={() => setPropertyDeedOpen(false)}
                aria-label="Close Property Deed"
                className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] text-[#B8C2E0] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Residence Name
                  <input
                    type="text"
                    maxLength={48}
                    value={propertyNameInput}
                    onChange={(e) => setPropertyNameInput(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-[#38BDF8]"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Welcome Tagline
                  <input
                    type="text"
                    maxLength={120}
                    value={propertyTaglineInput}
                    onChange={(e) => setPropertyTaglineInput(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-[#38BDF8]"
                  />
                </label>
                <div className="flex items-center gap-2 pt-1">
                  {(['private', 'friends', 'public'] as const).map((vis) => (
                    <button
                      key={vis}
                      type="button"
                      onClick={() => setPropertyVisibility(vis)}
                      className={`flex-1 py-2 rounded-xl text-xs font-semibold capitalize border cursor-pointer ${
                        propertyVisibility === vis
                          ? 'bg-[#0EA5E9]/25 border-[#38BDF8] text-white'
                          : 'bg-white/[0.04] border-white/[0.1] text-[#94A3B8]'
                      }`}
                    >
                      {vis}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void fetch('/api/world/properties/claim', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        ownerKey,
                        propertyName: propertyNameInput,
                        tagline: propertyTaglineInput,
                        visibility: propertyVisibility,
                        placedCount: placedSandboxCount,
                      }),
                    })
                      .then((r) => (r.ok ? r.json() : null))
                      .then((res) => {
                        if (res?.ok) {
                          setStatusNotice(`Saved Property Deed "${res.property.propertyName}" (${res.property.visibility}).`);
                          return fetch(`/api/world/properties?owner=${encodeURIComponent(ownerKey)}`)
                            .then((r2) => (r2.ok ? r2.json() : null))
                            .then((d2) => {
                              if (d2 && Array.isArray(d2.publicProperties)) setPublicProperties(d2.publicProperties);
                            });
                        }
                      })
                      .catch(() => setStatusNotice('Could not reach property registry right now.'));
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#38BDF8] text-[#050914] font-semibold text-sm cursor-pointer"
                >
                  Save Property Deed ({placedSandboxCount} Placed Structures)
                </button>
              </div>

              <div className="pt-3 border-t border-white/[0.1] space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Public Zynora Properties ({publicProperties.length})
                </h3>
                {publicProperties.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No public properties listed yet. Set your residence to Public above to open your guestbook!
                  </p>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      maxLength={140}
                      placeholder="Write a guestbook note to sign a public home..."
                      value={guestbookDraft}
                      onChange={(e) => setGuestbookDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#38BDF8]"
                    />
                    {publicProperties.map((prop) => (
                      <div key={prop.ownerKey} className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-white">{prop.propertyName}</div>
                            <div className="text-[11px] text-[#94A3B8]">
                              {prop.district} · {prop.placedCount} structures
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const msg = guestbookDraft.trim() || 'Visited and loved your Zynora home!';
                              void fetch('/api/world/properties/guestbook', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  targetOwnerKey: prop.ownerKey,
                                  author: user?.displayName || user?.username || 'Zynora Explorer',
                                  message: msg,
                                }),
                              })
                                .then((r) => (r.ok ? r.json() : null))
                                .then((d) => {
                                  if (d?.ok) {
                                    setGuestbookDraft('');
                                    setPublicProperties((prev) =>
                                      prev.map((p) => (p.ownerKey === prop.ownerKey ? { ...p, guestbook: d.guestbook } : p))
                                    );
                                    setStatusNotice(`Signed guestbook at ${prop.propertyName}!`);
                                  }
                                });
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0EA5E9]/25 hover:bg-[#0EA5E9]/40 text-[#E0F2FE] text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            Sign Guestbook
                          </button>
                        </div>
                        <p className="text-xs text-[#CBD5E1]">{prop.tagline}</p>
                        {prop.guestbook.length > 0 && (
                          <div className="pt-1 border-t border-white/[0.06] space-y-1">
                            {prop.guestbook.slice(0, 2).map((n) => (
                              <div key={n.id} className="text-[11px] text-[#94A3B8]">
                                <span className="text-[#38BDF8] font-medium">{n.author}:</span> {n.message}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MENU MODAL (ESC OR TOP-RIGHT MENU BUTTON — CONTAINS RESPAWN SYSTEM) */}
      {pauseMenuOpen && !respawnConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zynora World Pause Menu"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040712]/84 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0A0F24] border border-white/[0.16] shadow-[0_28px_85px_rgba(0,0,0,0.9)] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#67E8F9]">
                  Zynora World 5.0 · Paused
                </p>
                <h2 className="font-display text-lg font-semibold text-white">Game Menu</h2>
              </div>
              <button
                type="button"
                onClick={() => setPauseMenuOpen(false)}
                aria-label="Resume Game"
                className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] text-[#B8C2E0] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              <button
                type="button"
                onClick={() => setPauseMenuOpen(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#22D3EE] hover:bg-[#38BDF8] text-[#050914] font-semibold text-sm cursor-pointer"
              >
                Resume Exploring
              </button>

              <button
                type="button"
                onClick={handleRecoverPlayer}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0EA5E9]/20 hover:bg-[#0EA5E9]/30 border border-[#38BDF8]/50 text-[#E0F2FE] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LifeBuoy className="w-4 h-4 text-[#38BDF8]" />
                <span>Recover Player (Last Safe Spot)</span>
              </button>

              <button
                type="button"
                onClick={() => openRespawnDialog()}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-100 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-amber-300" />
                <span>Respawn Player</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPauseMenuOpen(false);
                  setSpawnSelectorOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/45 text-indigo-100 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-4 h-4 text-indigo-300" />
                <span>Choose Spawn Region (City / Village)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleSetCustomSpawnHere();
                  setPauseMenuOpen(false);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-100 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Flag className="w-4 h-4 text-emerald-300" />
                <span>Set Personal Spawn Point Here</span>
              </button>

              {customSpawnPoint && (
                <p className="text-[11px] text-center text-emerald-300/90 tabular-nums">
                  Current Personal Spawn: {customSpawnPoint.label} ({Math.round(customSpawnPoint.x)}m,{' '}
                  {Math.round(customSpawnPoint.z)}m)
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    void saveContinuousWorld(false);
                    setPauseMenuOpen(false);
                  }}
                  className="py-2 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Save World</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPauseMenuOpen(false);
                    setMapOpen(true);
                  }}
                  className="py-2 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MapIcon className="w-3.5 h-3.5 text-[#22D3EE]" />
                  <span>World Map</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPauseMenuOpen(false);
                    setActivitiesTab('quests');
                    setActivitiesOpen(true);
                  }}
                  className="py-2 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>Missions</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPauseMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="py-2 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5 text-[#A78BFA]" />
                  <span>Settings</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  void saveContinuousWorld(true);
                  navigate('/home');
                }}
                className="w-full py-2 px-4 rounded-xl bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.1] hover:border-rose-400/40 text-xs font-semibold text-[#C8D1EA] hover:text-rose-200 cursor-pointer"
              >
                Save &amp; Return to Zynora Hub
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESPAWN CONFIRMATION DIALOG (SAFE DRY-LAND RECOVERY, ZERO PROGRESS LOSS) */}
      {respawnConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Player Respawn"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040712]/88 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0A0F24] border border-amber-400/45 shadow-[0_28px_85px_rgba(0,0,0,0.92)] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
                  <RotateCcw className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-white">Confirm Respawn</h2>
                  <p className="text-[11px] text-[#98A4C8]">Choose a safe, obstacle-free dry land point</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRespawnConfirmOpen(false)}
                aria-label="Cancel Respawn"
                className="p-1.5 rounded-lg text-[#9AA6C8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="space-y-2">
                {customSpawnPoint && (
                  <button
                    type="button"
                    onClick={() => setRespawnChoice('custom')}
                    className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                      respawnChoice === 'custom'
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-white/[0.03] border-white/[0.1] text-[#C8D1EA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold">Personal Spawn Point</p>
                      <span className="font-mono text-[10px] text-emerald-300 tabular-nums">
                        {Math.round(Math.hypot(customSpawnPoint.x - telemetry.x, customSpawnPoint.z - telemetry.z))}m away
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9AA6C8] tabular-nums">
                      {customSpawnPoint.label} ({Math.round(customSpawnPoint.x)}m, {Math.round(customSpawnPoint.z)}m)
                    </p>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setRespawnChoice('default')}
                  className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                    respawnChoice === 'default'
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#C8D1EA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold">Willowbrook Fantasy Vista Spawn</p>
                    <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                      {Math.round(Math.hypot(0 - telemetry.x, 148 - telemetry.z))}m away
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9AA6C8]">
                    Open dry overlook facing the medieval village plaza, waterfall &amp; hilltop Royal Castle (X: 0, Z: 148).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setRespawnChoice('downtown')}
                  className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                    respawnChoice === 'downtown'
                      ? 'bg-[#7C5CFF]/20 border-[#A78BFA] text-white'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#C8D1EA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold">Downtown Zynora Plaza</p>
                    <span className="font-mono text-[10px] text-[#C4B5FD] tabular-nums">
                      {Math.round(Math.hypot(0 - telemetry.x, 24 - telemetry.z))}m away
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9AA6C8]">
                    Open safe plaza in front of Downtown Zynora skyline &amp; shops (X: 0, Z: 24).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setRespawnChoice('last-safe')}
                  className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                    respawnChoice === 'last-safe'
                      ? 'bg-[#22D3EE]/15 border-[#22D3EE] text-white'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#C8D1EA]'
                  }`}
                >
                  <p className="text-xs font-semibold">Nearest Safe Dry Ground</p>
                  <p className="text-[11px] text-[#9AA6C8]">
                    Returns you to high dry land right before you entered water or danger.
                  </p>
                </button>
              </div>

              <p className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 rounded-xl px-3 py-2">
                All built structures, inventory, Zynora Credits, equipment &amp; discoveries are 100% preserved.
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRespawnConfirmOpen(false)}
                  className="py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRespawn}
                  className="py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#050914] text-xs font-bold cursor-pointer"
                >
                  Confirm Respawn
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FISHING MINI-GAME & INTERACTION MODAL */}
      <FishingMiniGameModal
        open={Boolean(fishingSpot)}
        spotTitle={fishingSpot?.title ?? 'Azure Coast Pier'}
        regionId="island-paradise"
        onCatch={handleCatchFish}
        onClose={() => setFishingSpot(null)}
      />

      <WorldInteractionModal
        item={activeInteractionModal}
        onClose={() => setActiveInteractionModal(null)}
      />

      {/* CITY / VILLAGE / COAST / FOREST SPAWN SELECTION SCREEN */}
      <SpawnSelectionModal
        open={worldReady && spawnSelectorOpen}
        initialPresetId={preferredSpawnId}
        allowClose={true}
        onSelectSpawn={handleSelectWorldSpawn}
        onClose={() => setSpawnSelectorOpen(false)}
      />
    </div>
  );
}
