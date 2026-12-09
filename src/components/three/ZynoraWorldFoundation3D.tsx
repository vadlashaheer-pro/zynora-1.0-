import React, { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  AiPetProfile,
  AvatarAnimationId,
  PetMotionId,
  PetWorldCommandId,
  UserAvatarProfile,
} from '../../types/characters';
import type {
  VehicleCategoryId,
  VehicleCustomizationProfile,
} from '../../types/vehicles';
import type { WorldWeatherId } from '../../types/zynoraWorld';
import { WorldRaceManager, type ActiveRaceState } from '../../world/activitySystem';
import {
  createPlayableCharacterAdapter,
  type PlayableCharacterAdapter,
} from '../../world/characterAdapter';
import { ContinuousChunkStreamer } from '../../world/continuous/chunkStreamer';
import {
  DynamicWorldEventManager,
  type ActiveWorldEventInfo,
} from '../../world/continuous/dynamicEventsSystem';
import {
  CombatVfxManager,
  EQUIPMENT_CATALOG,
  WorldFarmManager,
  type CropKind,
  type FarmPlotRecord,
  type PlayerEquipmentState,
  type SurvivalResourceId,
} from '../../world/continuous/survivalCombatSystem';
import {
  computeCelestialState,
  MAGIC_SPELLS,
  WORLD_SEASONS,
  type HorseBondState,
  type LivingCitizenSpec,
  type MagicSpellId,
  type WorldSeasonId,
} from '../../world/continuous/livingUniverseState';
import { WorldMagicVfxManager } from '../../world/continuous/magicVfxSystem';
import { ZynoraHorizonVistaSystem } from '../../world/continuous/horizonVistaSystem';
import {
  computeGpsRoute,
  ZynoraGps3DBeacon,
  type GpsDestination,
  type GpsRouteSummary,
} from '../../world/continuous/gpsNavigationSystem';
import {
  WorldEcosystemManager,
  type CreatureDiscoveryInfo,
} from '../../world/continuous/wildlifeMonsterMountSystem';
import {
  CONTINUOUS_BIOMES,
  CONTINUOUS_LANDMARKS,
  CONTINUOUS_WORLD_HALF_SIZE,
  WATER_LEVEL,
  classifyBiomeAt,
  sampleContinuousHeight,
  sampleContinuousTerrain,
  type ContinuousBiomeId,
} from '../../world/continuous/worldBiomeMath';
import { WorldInteractionRegistry } from '../../world/interactionSystem';
import { WorldPlayerController } from '../../world/playerController';
import {
  createDynamicAtmosphereSystem,
  type DynamicAtmosphereSystem,
} from '../../world/regions/sharedProps';
import {
  SANDBOX_BLOCKS,
  WorldSandboxManager,
  type PlacedSandboxRecord,
  type SandboxItemSpec,
} from '../../world/sandboxSystem';
import type {
  CameraControlSettings,
  FoundationQuality,
  FoundationTimeOfDay,
  FoundationWeatherId,
  LoadedRegionInstance,
  MovementDiagnosticEntry,
  PlayerTelemetry,
  RaceCourseSpec,
  RegionLocationMarker,
  VehicleSpawnSpec,
  WorldInteractable,
} from '../../world/types';
import {
  createCityTrafficSystem,
  WorldVehicleManager,
  type CityTrafficController,
  type CityTrafficLaneSpec,
} from '../../world/vehicleSystem';
import { createFirstPersonHandsRig, type FirstPersonHandsRig } from './firstPersonHands';
import {
  createPetSpeciesRig,
  updateSpeciesPetAnimation,
  type PetSpeciesRig,
} from './petSpeciesRig';
import { ZynoraWorldAudio } from './worldAudio';

export interface ContinuousWorldEngineSnapshot {
  playerPos: { x: number; y: number; z: number; yaw: number };
  sandboxRecords: PlacedSandboxRecord[];
  minedNodeIds: string[];
  openedChestIds: string[];
  farms: FarmPlotRecord[];
  ownedMounts: string[];
}

export interface ZynoraWorldFoundationHandle {
  triggerEmote: (emote: AvatarAnimationId) => void;
  triggerJump: () => void;
  setJoystick: (x: number, y: number) => void;
  setMobileSprint: (active: boolean) => void;
  stepZoom: (deltaMeters: number) => void;
  interactNearest: () => void;
  mineOrAttack: (mode?: 'auto' | 'mine' | 'combat') => void;
  farmAction: (crop?: CropKind) => void;
  castSpell: (spellId: MagicSpellId) => boolean;
  applyHorseBondToEngine: (mountId: string, bond: HorseBondState) => void;
  syncHorseBonds: (bonds: Record<string, HorseBondState>) => void;
  requestPointerLock: () => void;
  capturePhoto: () => string | null;
  placeSandboxItem: () => number;
  removeSandboxItem: () => boolean;
  undoSandbox: () => boolean;
  redoSandbox: () => boolean;
  clearSandboxRegion: () => void;
  exitVehicle: () => void;
  startRace: (courseId: string) => boolean;
  stopRace: () => void;
  commandPet: (cmd: PetWorldCommandId) => void;
  setSwimButtons: (dive: boolean, surface: boolean) => void;
  toggleCrouch: () => void;
  honkHorn: () => void;
  playTradeSound: () => void;
  canSetSpawnHere: () => {
    ok: boolean;
    reason?: string;
    pos?: { x: number; y: number; z: number; yaw: number };
  };
  getLastSafePosition: () => { x: number; y: number; z: number; yaw: number } | null;
  getMovementDiagnostics: () => MovementDiagnosticEntry[];
  recoverPlayer: () => { x: number; y: number; z: number; label: string } | null;
  clearInputState: () => void;
  respawnPlayer: (
    mode?: 'custom' | 'last-safe' | 'default' | 'downtown',
    customTarget?: { x: number; y?: number; z: number; yaw?: number; label?: string } | null
  ) => { x: number; y: number; z: number; label: string } | null;
  exportWorldSnapshot: () => ContinuousWorldEngineSnapshot | null;
  restoreWorldSnapshot: (snap: Partial<ContinuousWorldEngineSnapshot>) => void;
}

interface ZynoraWorldFoundation3DProps {
  avatar: UserAvatarProfile;
  pet: AiPetProfile;
  showPet: boolean;
  timeOfDay: FoundationTimeOfDay;
  weather: FoundationWeatherId;
  worldHour?: number;
  dayCount?: number;
  season?: WorldSeasonId;
  activeSpellId?: MagicSpellId;
  horseBonds?: Record<string, HorseBondState>;
  quality: FoundationQuality;
  shadowsEnabled?: boolean;
  reflectionsEnabled?: boolean;
  particlesEnabled?: boolean;
  paused?: boolean;
  inputBlocked?: boolean;
  vehicleGarageConfigs?: Partial<Record<VehicleCategoryId, VehicleCustomizationProfile>>;
  cameraSettings: CameraControlSettings;
  audioMuted: boolean;
  audioVolume: number;
  discoveredLocationIds: string[];
  equipment: PlayerEquipmentState;
  hasSeeds: boolean;
  hasWater: boolean;
  sandboxMode?: boolean;
  selectedSandboxItem?: SandboxItemSpec;
  sandboxRotation?: number;
  bestRaceTimes?: Record<string, number>;
  canAffordSandboxItem?: (item: SandboxItemSpec) => boolean;
  onSandboxPlaced?: (item: SandboxItemSpec, placedBlocks: number) => void;
  onSandboxRemoved?: () => void;
  onSandboxRotate?: () => void;
  onSandboxCountChange?: (count: number) => void;
  onFarmCountChange?: (count: number) => void;
  onGatherResource?: (resource: SurvivalResourceId, amount: number, sourceLabel: string) => void;
  onMonsterDefeated?: (
    monsterName: string,
    loot: Partial<Record<SurvivalResourceId, number>>,
    xpReward: number
  ) => void;
  onPlayerDamaged?: (rawDamage: number, attackerName: string) => void;
  onFarmEvent?: (event: { kind: 'plant' | 'water' | 'harvest'; label: string; yieldItem?: SurvivalResourceId; amount?: number }) => void;
  onFootballGoal?: (score: number) => void;
  onStatusMessage?: (msg: string) => void;
  onRaceStateChange?: (state: ActiveRaceState | null) => void;
  onRaceFinished?: (course: RaceCourseSpec, timeSec: number) => void;
  onLoadProgress?: (stage: string, pct: number) => void;
  onReady?: () => void;
  onTelemetry?: (t: PlayerTelemetry) => void;
  onNearbyInteractable?: (item: WorldInteractable | null) => void;
  onInteract?: (item: WorldInteractable) => void;
  onOpenNpcDialogue?: (citizen: LivingCitizenSpec) => void;
  onMagicCast?: (result: {
    spellId: MagicSpellId;
    staminaCost: number;
    healHp?: number;
    boostedCrops?: number;
    label: string;
  }) => void;
  onCycleSpell?: () => void;
  onHorseCareRequested?: (mountId: string, mountName: string) => void;
  discoveredCreatureSpecies?: string[];
  onDiscoverCreature?: (info: CreatureDiscoveryInfo) => void;
  onDiscoverLocation?: (loc: RegionLocationMarker) => void;
  onCameraDistanceChange?: (distance: number) => void;
  onPointerLockChange?: (locked: boolean) => void;
  onOpenShop?: (shopId: string) => void;
  onChestOpened?: (reward: { credits: number; resources: Record<string, number>; label: string }) => void;
  onEventClaimed?: (reward: { credits: number; crystal: number; title: string }) => void;
  onActiveEventChange?: (evt: ActiveWorldEventInfo) => void;
  customSpawnPoint?: { x: number; y: number; z: number; yaw: number; label?: string } | null;
  activeGpsDestination?: GpsDestination | null;
  onGpsRouteUpdate?: (route: GpsRouteSummary | null) => void;
  onGpsArrived?: (dest: GpsDestination) => void;
  className?: string;
}

const CONTINUOUS_VEHICLES: VehicleSpawnSpec[] = [
  {
    id: 'veh-willow-coupe',
    name: 'Willowbrook GT Coupe',
    type: 'sports-car',
    x: 15,
    z: 156,
    yaw: Math.PI,
    colorHex: '#0EA5E9',
  },
  {
    id: 'veh-home-bicycle',
    name: 'Willowbrook Neighborhood Bike',
    type: 'bicycle',
    x: -11.4,
    z: 156,
    yaw: Math.PI * 0.5,
    colorHex: '#22C55E',
  },
  {
    id: 'veh-downtown-super',
    name: 'Zynora Hyperion Supercar',
    type: 'supercar',
    x: 18,
    z: 8,
    yaw: Math.PI,
    colorHex: '#F43F5E',
  },
  {
    id: 'veh-industrial-suv',
    name: 'Westgate Expedition SUV',
    type: 'suv',
    x: -138,
    z: 56,
    yaw: Math.PI * 0.5,
    colorHex: '#64748B',
  },
  {
    id: 'veh-downtown-moto',
    name: 'Aurora Street Moto',
    type: 'motorcycle',
    x: -14,
    z: 42,
    yaw: Math.PI,
    colorHex: '#F59E0B',
  },
  {
    id: 'veh-forest-rover',
    name: 'Emerald Trail Rover',
    type: 'trail-rover',
    x: -292,
    z: 118,
    yaw: -Math.PI * 0.5,
    colorHex: '#10B981',
  },
  {
    id: 'veh-village-bike',
    name: 'Hearthstone Touring Bicycle',
    type: 'bicycle',
    x: 354,
    z: 108,
    yaw: Math.PI * 0.5,
    colorHex: '#EAB308',
  },
  {
    id: 'veh-marina-boat',
    name: 'Azure Coast Speedboat',
    type: 'speedboat',
    x: 14,
    z: 392,
    yaw: 0,
    colorHex: '#22D3EE',
    waterOnly: true,
  },
  {
    id: 'veh-sky-vtol',
    name: 'Zynora Skywing VTOL',
    type: 'aircraft',
    x: 68,
    z: -74,
    yaw: Math.PI,
    colorHex: '#6366F1',
  },
  {
    id: 'veh-downtown-heli',
    name: 'Zynora Skyhawk Helicopter',
    type: 'helicopter',
    x: 34,
    z: 48,
    yaw: Math.PI,
    colorHex: '#22D3EE',
  },
  {
    id: 'veh-city-bus',
    name: 'Metro Express Transit Bus',
    type: 'transit-bus',
    x: -22,
    z: 74,
    yaw: Math.PI,
    colorHex: '#0284C7',
  },
  {
    id: 'veh-cargo-truck',
    name: 'Westgate Heavy Cargo Truck',
    type: 'cargo-truck',
    x: -112,
    z: 16,
    yaw: Math.PI * 0.5,
    colorHex: '#D97706',
  },
];

const DOWNTOWN_TRAFFIC_LANES: CityTrafficLaneSpec[] = [
  {
    axis: 'z',
    fixedCoord: 3.6,
    dir: -1,
    minRange: -145,
    maxRange: 192,
    speed: 10.5,
    stopLines: [144, 70, 12, -55],
    colorHex: '#38BDF8',
    vehicleType: 'sports-car',
    startCoord: 168,
  },
  {
    axis: 'z',
    fixedCoord: -3.6,
    dir: 1,
    minRange: -145,
    maxRange: 192,
    speed: 9.2,
    stopLines: [-62, -6, 62, 144],
    colorHex: '#0EA5E9',
    vehicleType: 'transit-bus',
    isBus: true,
    startCoord: 96,
  },
  {
    axis: 'z',
    fixedCoord: 3.6,
    dir: -1,
    minRange: -145,
    maxRange: 192,
    speed: 9.8,
    stopLines: [144, 70, 12, -55],
    colorHex: '#F8FAFC',
    vehicleType: 'suv',
    startCoord: 42,
  },
  {
    axis: 'z',
    fixedCoord: -3.6,
    dir: 1,
    minRange: -145,
    maxRange: 192,
    speed: 10.2,
    stopLines: [-62, -6, 62, 144],
    colorHex: '#10B981',
    vehicleType: 'sports-car',
    startCoord: -95,
  },
  {
    axis: 'x',
    fixedCoord: 4.2,
    dir: 1,
    minRange: -165,
    maxRange: 165,
    speed: 10.0,
    stopLines: [-72, -10, 68],
    colorHex: '#F43F5E',
    vehicleType: 'suv',
    startCoord: -120,
  },
  {
    axis: 'x',
    fixedCoord: -4.2,
    dir: -1,
    minRange: -165,
    maxRange: 165,
    speed: 8.6,
    stopLines: [74, 10, -64],
    colorHex: '#F59E0B',
    vehicleType: 'cargo-truck',
    startCoord: 110,
  },
];

const CONTINUOUS_RACES: RaceCourseSpec[] = [
  {
    id: 'race-north-highway',
    name: 'Metropolis North-South Sprint',
    description: 'High-speed highway sprint from Willowbrook through Downtown Zynora.',
    vehicleRecommended: true,
    xpReward: 120,
    checkpoints: [
      { x: 0, z: 110, radius: 7 },
      { x: 0, z: 40, radius: 7 },
      { x: 0, z: -20, radius: 7 },
      { x: 0, z: -95, radius: 7 },
      { x: 0, z: -175, radius: 8 },
    ],
  },
  {
    id: 'race-azure-coast',
    name: 'Azure Coast Speedboat Circuit',
    description: 'Skim the southern bay toward Coralhaven tropical reefs.',
    vehicleRecommended: true,
    waterCourse: true,
    xpReward: 130,
    checkpoints: [
      { x: 14, z: 430, radius: 10 },
      { x: -60, z: 480, radius: 10 },
      { x: -135, z: 540, radius: 10 },
      { x: -210, z: 600, radius: 11 },
    ],
  },
];

const TIME_LIGHT_PRESETS: Record<
  FoundationTimeOfDay,
  {
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiIntensity: number;
    exposure: number;
    isNight: boolean;
  }
> = {
  morning: {
    sunColor: '#FFE5B4',
    sunIntensity: 2.1,
    sunPos: [58, 36, 42],
    hemiIntensity: 0.92,
    exposure: 1.08,
    isNight: false,
  },
  day: {
    sunColor: '#FFF4DC',
    sunIntensity: 2.45,
    sunPos: [44, 68, 34],
    hemiIntensity: 0.98,
    exposure: 1.1,
    isNight: false,
  },
  'golden-hour': {
    sunColor: '#FFB36B',
    sunIntensity: 2.15,
    sunPos: [-64, 22, 38],
    hemiIntensity: 0.82,
    exposure: 1.04,
    isNight: true,
  },
  night: {
    sunColor: '#9CC2FF',
    sunIntensity: 0.85,
    sunPos: [-36, 54, -30],
    hemiIntensity: 0.52,
    exposure: 0.94,
    isNight: true,
  },
};

function mapToAudioWeather(weather: FoundationWeatherId): WorldWeatherId {
  if (weather === 'rainy' || weather === 'stormy') return 'rain';
  if (weather === 'foggy' || weather === 'snowy' || weather === 'sandstorm') return 'fog';
  if (weather === 'windy') return 'cloudy';
  return weather;
}

function resolveContinuousAtmosphere(
  biomeId: ContinuousBiomeId,
  timeOfDay: FoundationTimeOfDay,
  weather: FoundationWeatherId,
  underwater: boolean
) {
  const lp = TIME_LIGHT_PRESETS[timeOfDay];
  const biome = CONTINUOUS_BIOMES[biomeId];

  if (underwater) {
    return {
      skyHex: '#0A4B6B',
      fogHex: '#094362',
      fogDensity: 0.036,
      sunColor: '#67E8F9',
      sunIntensity: 0.85,
      hemiSky: '#22D3EE',
      hemiGround: '#082F49',
      hemiIntensity: 0.8,
      exposure: 0.92,
      isNight: lp.isNight,
      particleTint: '#67E8F9',
    };
  }

  const skyCol = new THREE.Color(biome.skyHex);
  const fogCol = new THREE.Color(biome.fogHex);

  if (timeOfDay === 'night') {
    skyCol.lerp(new THREE.Color('#0E1832'), 0.84);
    fogCol.lerp(new THREE.Color('#132140'), 0.84);
  } else if (timeOfDay === 'golden-hour') {
    skyCol.lerp(new THREE.Color('#D88D68'), 0.58);
    fogCol.lerp(new THREE.Color('#E29F78'), 0.55);
  } else if (timeOfDay === 'morning') {
    skyCol.lerp(new THREE.Color('#B4D6F2'), 0.35);
    fogCol.lerp(new THREE.Color('#C8E1F4'), 0.35);
  }

  let sunIntensity = lp.sunIntensity;
  let hemiIntensity = lp.hemiIntensity;
  let fogDensity = biome.fogDensity + (timeOfDay === 'night' ? 0.0014 : 0);
  let exposure = lp.exposure;

  if (weather === 'cloudy') {
    skyCol.lerp(new THREE.Color('#7C8EA8'), 0.42);
    fogCol.lerp(new THREE.Color('#95A4BA'), 0.45);
    sunIntensity *= 0.68;
    fogDensity += 0.0012;
  } else if (weather === 'rainy') {
    skyCol.lerp(new THREE.Color('#475569'), 0.65);
    fogCol.lerp(new THREE.Color('#475569'), 0.68);
    sunIntensity *= 0.48;
    fogDensity += 0.0028;
  } else if (weather === 'stormy') {
    skyCol.lerp(new THREE.Color('#1E293B'), 0.82);
    fogCol.lerp(new THREE.Color('#1E293B'), 0.8);
    sunIntensity *= 0.34;
    fogDensity += 0.0038;
  } else if (weather === 'snowy') {
    const snowCol = timeOfDay === 'night' ? new THREE.Color('#1E3A5F') : new THREE.Color('#DCEBFA');
    skyCol.lerp(snowCol, 0.58);
    fogCol.lerp(snowCol, 0.66);
    sunIntensity *= 0.74;
    fogDensity += 0.0028;
  } else if (weather === 'sandstorm') {
    const sandCol = new THREE.Color('#D4A366');
    skyCol.lerp(sandCol, 0.72);
    fogCol.lerp(sandCol, 0.78);
    sunIntensity *= 0.66;
    fogDensity += 0.0052;
  } else if (weather === 'foggy') {
    const mistCol = timeOfDay === 'night' ? new THREE.Color('#1E2C47') : new THREE.Color('#C8D6E4');
    skyCol.lerp(mistCol, 0.62);
    fogCol.lerp(mistCol, 0.78);
    sunIntensity *= 0.64;
    fogDensity += 0.0052;
  }

  const particleTint =
    biomeId === 'fantasy-kingdom'
      ? '#C084FC'
      : biomeId === 'polar'
        ? '#E0F2FE'
        : biomeId === 'desert'
          ? '#FDE68A'
          : biomeId === 'volcanic'
            ? '#FB7185'
            : '#BAE6FD';

  return {
    skyHex: `#${skyCol.getHexString()}`,
    fogHex: `#${fogCol.getHexString()}`,
    fogDensity,
    sunColor: lp.sunColor,
    sunIntensity,
    hemiSky: biome.hemiSky,
    hemiGround: biome.hemiGround,
    hemiIntensity,
    exposure,
    isNight: lp.isNight,
    particleTint,
  };
}

function probeSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

// Scenic spawn yaw from (0, 148) facing East-Northeast directly across the medieval village plaza,
// animated mountain waterfall, floating arcane crystals, soaring Solaris dragon & hilltop Royal Castle!
const SCENIC_VISTA_YAW = 1.98;

/**
 * Normalizes movement keys using BOTH KeyboardEvent.code and KeyboardEvent.key so WASD, Arrows,
 * Space, Shift, Crouch/Dive (C/Ctrl) work reliably across QWERTY, AZERTY, IME, virtual & iframe keyboards.
 */
function normalizeMovementKeyCode(e: KeyboardEvent): string {
  const k = e.key ? e.key.toLowerCase() : '';
  if (e.code === 'KeyW' || k === 'w') return 'KeyW';
  if (e.code === 'KeyS' || k === 's') return 'KeyS';
  if (e.code === 'KeyA' || k === 'a') return 'KeyA';
  if (e.code === 'KeyD' || k === 'd') return 'KeyD';
  if (e.code === 'ArrowUp' || k === 'arrowup') return 'ArrowUp';
  if (e.code === 'ArrowDown' || k === 'arrowdown') return 'ArrowDown';
  if (e.code === 'ArrowLeft' || k === 'arrowleft') return 'ArrowLeft';
  if (e.code === 'ArrowRight' || k === 'arrowright') return 'ArrowRight';
  if (e.code === 'Space' || k === ' ' || k === 'spacebar') return 'Space';
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || k === 'shift') return 'ShiftLeft';
  if (e.code === 'KeyC' || k === 'c') return 'KeyC';
  if (e.code === 'ControlLeft' || e.code === 'ControlRight' || k === 'control') return 'ControlLeft';
  if (e.code === 'KeyE' || k === 'e') return 'KeyE';
  if (e.code === 'KeyF' || k === 'f') return 'KeyF';
  if (e.code === 'KeyG' || k === 'g') return 'KeyG';
  if (e.code === 'KeyH' || k === 'h') return 'KeyH';
  if (e.code === 'KeyK' || k === 'k') return 'KeyK';
  if (e.code === 'KeyT' || k === 't') return 'KeyT';
  if (e.code === 'KeyY' || k === 'y') return 'KeyY';
  return e.code || k;
}

export const ZynoraWorldFoundation3D = memo(forwardRef<
  ZynoraWorldFoundationHandle,
  ZynoraWorldFoundation3DProps
>(function ZynoraWorldFoundation3D(props, ref) {
  const {
    avatar,
    pet,
    showPet,
    timeOfDay,
    weather,
    quality,
    shadowsEnabled = true,
    reflectionsEnabled = true,
    particlesEnabled = true,
    paused = false,
    inputBlocked = false,
    vehicleGarageConfigs,
    cameraSettings,
    audioMuted,
    audioVolume,
    discoveredLocationIds,
    className = 'w-full h-full',
  } = props;

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [colliderDebugHud, setColliderDebugHud] = useState<{ enabled: boolean; blockingId: string | null }>({
    enabled: false,
    blockingId: null,
  });

  const propsRef = useRef(props);
  propsRef.current = props;
  const discoveredSetRef = useRef<Set<string>>(new Set(discoveredLocationIds));
  discoveredSetRef.current = new Set(discoveredLocationIds);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const envTexRef = useRef<THREE.Texture | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const atmosphereRef = useRef<DynamicAtmosphereSystem | null>(null);
  const chunkStreamerRef = useRef<ContinuousChunkStreamer | null>(null);
  const ecosystemRef = useRef<WorldEcosystemManager | null>(null);
  const farmMgrRef = useRef<WorldFarmManager | null>(null);
  const combatVfxRef = useRef<CombatVfxManager | null>(null);
  const magicVfxRef = useRef<WorldMagicVfxManager | null>(null);
  const horizonVistaRef = useRef<ZynoraHorizonVistaSystem | null>(null);
  const gpsBeaconRef = useRef<ZynoraGps3DBeacon | null>(null);
  const gpsArrivedIdRef = useRef<string | null>(null);
  const lastMagicTimeRef = useRef(0);
  const regionAdapterRef = useRef<LoadedRegionInstance | null>(null);
  const vehicleMgrRef = useRef<WorldVehicleManager | null>(null);
  const cityTrafficRef = useRef<CityTrafficController | null>(null);
  const dynamicEventsRef = useRef<DynamicWorldEventManager | null>(null);
  const vehicleInteractablesRef = useRef<WorldInteractable[]>([]);
  const sandboxMgrRef = useRef<WorldSandboxManager | null>(null);
  const raceMgrRef = useRef<WorldRaceManager | null>(null);
  const interactionRegRef = useRef<WorldInteractionRegistry>(new WorldInteractionRegistry());
  const controllerRef = useRef<WorldPlayerController | null>(null);
  const avatarAdapterRef = useRef<PlayableCharacterAdapter | null>(null);
  const fpHandsRef = useRef<FirstPersonHandsRig | null>(null);
  const petRigRef = useRef<PetSpeciesRig | null>(null);
  const petPosRef = useRef(new THREE.Vector3(2.2, 0.5, 150));
  const petYawRef = useRef(Math.PI);
  const petCommandRef = useRef<PetWorldCommandId>('follow');
  const petExploreTargetRef = useRef({ x: 4, z: 150, nextPickAt: 0 });
  const emoteRef = useRef<{ id: AvatarAnimationId; until: number } | null>(null);
  const nearbyRef = useRef<WorldInteractable | null>(null);
  const audioRef = useRef<ZynoraWorldAudio | null>(null);
  const isSoftGlRef = useRef(false);
  const lastAttackTimeRef = useRef(0);
  const draggingRef = useRef(false);
  const activeTouchIdRef = useRef(-1);

  const syncInteractionRegistry = () => {
    const cs = chunkStreamerRef.current;
    if (!cs) return;
    interactionRegRef.current.clear();
    interactionRegRef.current.registerMany(cs.activeInteractables);
    if (horizonVistaRef.current?.interactables.length) {
      interactionRegRef.current.registerMany(horizonVistaRef.current.interactables);
    }
    interactionRegRef.current.registerMany(vehicleInteractablesRef.current);
    const evInteract = dynamicEventsRef.current?.getInteractable();
    if (evInteract) interactionRegRef.current.registerMany([evInteract]);
  };

  /**
   * Obstacle-free dry-land safe spawn resolver. Never places the player inside buildings,
   * colliders, terrain, caves, or water (checks 2.5m dry buffer around spot).
   */
  const findSafeLandPosition = (targetX: number, targetZ: number): { x: number; y: number; z: number } => {
    const cs = chunkStreamerRef.current;
    const isSpotClear = (tx: number, tz: number): boolean => {
      if (Math.abs(tx) > CONTINUOUS_WORLD_HALF_SIZE - 28 || Math.abs(tz) > CONTINUOUS_WORLD_HALF_SIZE - 28) {
        return false;
      }
      const sample = sampleContinuousTerrain(tx, tz);
      if (sample.isWater || sample.height < 0.65 || sample.inCave) return false;
      // Ensure immediate 2.5m surroundings are also dry so player never spawns on a wet edge
      if (
        sampleContinuousTerrain(tx + 2.5, tz).isWater ||
        sampleContinuousTerrain(tx - 2.5, tz).isWater ||
        sampleContinuousTerrain(tx, tz + 2.5).isWater ||
        sampleContinuousTerrain(tx, tz - 2.5).isWater
      ) {
        return false;
      }
      if (cs) {
        const margin = 1.1;
        for (let i = 0; i < cs.activeBoxColliders.length; i++) {
          const b = cs.activeBoxColliders[i];
          if (b.id.startsWith('walkable-')) continue;
          if (tx + margin > b.minX && tx - margin < b.maxX && tz + margin > b.minZ && tz - margin < b.maxZ) {
            return false;
          }
        }
        for (let i = 0; i < cs.activeCircleColliders.length; i++) {
          const c = cs.activeCircleColliders[i];
          if (Math.hypot(tx - c.x, tz - c.z) < c.radius + margin) {
            return false;
          }
        }
      }
      const hv = horizonVistaRef.current;
      if (hv) {
        const margin = 1.1;
        for (let i = 0; i < hv.boxColliders.length; i++) {
          const b = hv.boxColliders[i];
          if (b.id.startsWith('walkable-')) continue;
          if (tx + margin > b.minX && tx - margin < b.maxX && tz + margin > b.minZ && tz - margin < b.maxZ) {
            return false;
          }
        }
        for (let i = 0; i < hv.circleColliders.length; i++) {
          const c = hv.circleColliders[i];
          if (Math.hypot(tx - c.x, tz - c.z) < c.radius + margin) {
            return false;
          }
        }
      }
      const sbBlocks = sandboxMgrRef.current?.blockColliders;
      if (sbBlocks && sbBlocks.length > 0) {
        const margin = 0.9;
        for (let i = 0; i < sbBlocks.length; i++) {
          const b = sbBlocks[i];
          if (tx + margin > b.minX && tx - margin < b.maxX && tz + margin > b.minZ && tz - margin < b.maxZ) {
            return false;
          }
        }
      }
      return true;
    };

    if (isSpotClear(targetX, targetZ)) {
      return { x: targetX, y: sampleContinuousHeight(targetX, targetZ) + 0.08, z: targetZ };
    }
    const radii = [2.5, 5, 8.5, 13, 20, 28, 40];
    for (let ri = 0; ri < radii.length; ri++) {
      const r = radii[ri];
      for (let a = 0; a < 10; a++) {
        const ang = (a / 10) * Math.PI * 2;
        const tx = targetX + Math.cos(ang) * r;
        const tz = targetZ + Math.sin(ang) * r;
        if (isSpotClear(tx, tz)) {
          return { x: tx, y: sampleContinuousHeight(tx, tz) + 0.08, z: tz };
        }
      }
    }
    // Ultimate guaranteed safe dry spawn in Willowbrook Plaza
    return { x: 0, y: Math.max(2.08, sampleContinuousHeight(0, 148) + 0.08), z: 148 };
  };

  const commitSafePlacement = (
    safe: { x: number; y: number; z: number },
    targetYaw: number,
    label: string
  ): { x: number; y: number; z: number; label: string } => {
    const ctrl = controllerRef.current!;
    ctrl.resetPhysicsAt(safe.x, safe.y, safe.z, targetYaw);
    draggingRef.current = false;
    activeTouchIdRef.current = -1;
    emoteRef.current = null;
    if (avatarAdapterRef.current) {
      avatarAdapterRef.current.root.position.set(safe.x, safe.y, safe.z);
      avatarAdapterRef.current.root.rotation.y = targetYaw;
    }
    if (cameraRef.current) {
      const sinY = Math.sin(targetYaw);
      const cosY = Math.cos(targetYaw);
      const camPos =
        ctrl.cameraMode === 'first-person'
          ? new THREE.Vector3(safe.x, safe.y + 1.62, safe.z)
          : new THREE.Vector3(
              safe.x - cosY * 0.42 - sinY * 6.0,
              safe.y + 2.6,
              safe.z + sinY * 0.42 - cosY * 6.0
            );
      cameraRef.current.position.copy(camPos);
      cameraRef.current.lookAt(safe.x + sinY * 8, safe.y + 2.1, safe.z + cosY * 8);
    }
    // Re-focus 3D viewport after respawn/recovery so WASD responds instantaneously
    mountRef.current?.focus({ preventScroll: true });
    petPosRef.current.set(
      safe.x + 2.0,
      Math.max(0.2, sampleContinuousHeight(safe.x + 2.0, safe.z + 1.4)),
      safe.z + 1.4
    );
    if (petRigRef.current) {
      petRigRef.current.root.position.copy(petPosRef.current);
    }
    const biomeId = classifyBiomeAt(safe.x, safe.z);
    const biomeDef = CONTINUOUS_BIOMES[biomeId];
    propsRef.current.onTelemetry?.({
      x: safe.x,
      y: safe.y,
      z: safe.z,
      yaw: targetYaw,
      cameraYaw: targetYaw,
      cameraPitch: ctrl.lookPitch,
      cameraMode: ctrl.cameraMode,
      firstPersonBlend: ctrl.cameraMode === 'first-person' ? 1 : 0,
      speed: 0,
      turnRate: 0,
      state: 'idle',
      grounded: true,
      insideInterior: false,
      currentLocationName: biomeDef.name,
      biomeId,
      biomeName: biomeDef.name,
      inShelter: false,
      shelterName: null,
      inWater: false,
      underwater: false,
      diving: false,
      waterDepth: 0,
      crouching: false,
      climbing: false,
      slopeAngleDeg: 0,
      verticalVelocity: 0,
      isStuck: false,
      stuckReason: null,
      sitting: false,
      drivingVehicleName: null,
      drivingVehicleType: null,
      ridingMountName: null,
      speedKmh: 0,
      vehicleAltitude: 0,
    });
    audioRef.current?.playInteract();
    return { ...safe, label };
  };

  const executePlayerRecovery = (): { x: number; y: number; z: number; label: string } | null => {
    const ctrl = controllerRef.current;
    const cs = chunkStreamerRef.current;
    const region = regionAdapterRef.current;
    if (!ctrl || !cs || !region) return null;

    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }

    if (vehicleMgrRef.current?.isDriving()) {
      vehicleMgrRef.current.exitVehicle(region);
    }
    if (ecosystemRef.current?.getActiveMount()) {
      ecosystemRef.current.dismount();
    }

    const safePrev = ctrl.getSafePositionForRecovery();
    const rawX = safePrev ? safePrev.x : ctrl.position.x;
    const rawZ = safePrev ? safePrev.z : ctrl.position.z;
    const targetYaw = safePrev ? safePrev.yaw : ctrl.yaw;
    const label = safePrev ? 'Last Verified Safe Ground' : 'Nearest Clear Dry Land';

    cs.warmLoadAround(rawX, rawZ);
    syncInteractionRegistry();
    const safe = findSafeLandPosition(rawX, rawZ);
    return commitSafePlacement(safe, targetYaw, label);
  };

  const executeSafeRespawn = (
    mode: 'custom' | 'last-safe' | 'default' | 'downtown' = 'default',
    customTarget?: { x: number; y?: number; z: number; yaw?: number; label?: string } | null
  ): { x: number; y: number; z: number; label: string } | null => {
    const ctrl = controllerRef.current;
    const cs = chunkStreamerRef.current;
    const region = regionAdapterRef.current;
    if (!ctrl || !cs || !region) return null;

    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }

    // 1. Cleanly exit any vehicle or rideable mount first
    if (vehicleMgrRef.current?.isDriving()) {
      vehicleMgrRef.current.exitVehicle(region);
    }
    if (ecosystemRef.current?.getActiveMount()) {
      ecosystemRef.current.dismount();
    }

    // 2. Choose destination (default frames the scenic fantasy village, waterfall & hilltop castle!)
    let rawX = 0;
    let rawZ = 148;
    let targetYaw = SCENIC_VISTA_YAW;
    let label = 'Willowbrook Fantasy Vista Spawn';

    const custom = customTarget ?? propsRef.current.customSpawnPoint ?? null;
    if (mode === 'custom' && custom && Number.isFinite(custom.x) && Number.isFinite(custom.z)) {
      rawX = custom.x;
      rawZ = custom.z;
      targetYaw = typeof custom.yaw === 'number' ? custom.yaw : Math.PI;
      label = custom.label || 'Personal Spawn Point';
    } else if (mode === 'downtown') {
      rawX = 0;
      rawZ = 24;
      targetYaw = Math.PI;
      label = 'Downtown Zynora Plaza';
    } else if (mode === 'last-safe') {
      const safePrev = ctrl.getSafePositionForRecovery();
      if (safePrev) {
        rawX = safePrev.x;
        rawZ = safePrev.z;
        targetYaw = safePrev.yaw;
        label = 'Last Safe Dry Land';
      }
    }

    // 3. Warm-load chunks around destination & resolve obstacle-free ground spot
    cs.warmLoadAround(rawX, rawZ);
    syncInteractionRegistry();
    const safe = findSafeLandPosition(rawX, rawZ);

    // 4. Reset physics/water/crouch/velocity cleanly without reloading world
    return commitSafePlacement(safe, targetYaw, label);
  };

  const tryPlaceSelectedSandbox = (): number => {
    const sb = sandboxMgrRef.current;
    if (!sb || !propsRef.current.sandboxMode) return 0;
    const item = propsRef.current.selectedSandboxItem ?? SANDBOX_BLOCKS[0];
    if (propsRef.current.canAffordSandboxItem && !propsRef.current.canAffordSandboxItem(item)) {
      propsRef.current.onStatusMessage?.(`Need more resources to place ${item.label}. Mine ore or toggle Creative Free!`);
      return 0;
    }
    const placed = sb.placeSelected(item, propsRef.current.sandboxRotation ?? 0);
    if (placed > 0) {
      audioRef.current?.playBuildPlace();
      emoteRef.current = { id: 'build', until: performance.now() + 420 };
      propsRef.current.onSandboxPlaced?.(item, placed);
      propsRef.current.onSandboxCountChange?.(sb.getPlacedCount());
    }
    return placed;
  };

  const tryRemoveSandbox = (): boolean => {
    const sb = sandboxMgrRef.current;
    if (!sb || !propsRef.current.sandboxMode) return false;
    const ok = sb.removeNearestToPreview();
    if (ok) {
      audioRef.current?.playBuildDelete();
      propsRef.current.onSandboxRemoved?.();
      propsRef.current.onSandboxCountChange?.(sb.getPlacedCount());
    }
    return ok;
  };

  const tryExitVehicleOrMount = () => {
    const vm = vehicleMgrRef.current;
    const eco = ecosystemRef.current;
    const ctrl = controllerRef.current;
    const region = regionAdapterRef.current;
    if (!ctrl || !region) return;

    const resolveSafeExit = (rawX: number, rawY: number, rawZ: number) => {
      const sample = sampleContinuousTerrain(rawX, rawZ);
      // Allow water exit when exiting a speedboat; otherwise ensure land exit is obstacle-free
      if (sample.isWater) {
        return { x: rawX, y: rawY, z: rawZ };
      }
      const boxes = region.boxColliders;
      const circles = region.circleColliders;
      const pad = 0.55;
      let blocked = false;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.id.startsWith('walkable-')) continue;
        if (rawX + pad > b.minX && rawX - pad < b.maxX && rawZ + pad > b.minZ && rawZ - pad < b.maxZ) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (let i = 0; i < circles.length; i++) {
          const c = circles[i];
          if (Math.hypot(rawX - c.x, rawZ - c.z) < c.radius + pad) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) {
        return { x: rawX, y: Math.max(rawY, sampleContinuousHeight(rawX, rawZ) + 0.06), z: rawZ };
      }
      return findSafeLandPosition(rawX, rawZ);
    };

    if (vm?.isDriving()) {
      const spot = vm.exitVehicle(region);
      if (spot) {
        const safe = resolveSafeExit(spot.x, spot.y, spot.z);
        ctrl.teleportToPosition(safe.x, safe.y, safe.z, spot.yaw);
        audioRef.current?.playInteract();
      }
      return;
    }
    if (eco?.getActiveMount()) {
      const spot = eco.dismount();
      if (spot) {
        const safe = resolveSafeExit(spot.x, spot.y, spot.z);
        ctrl.teleportToPosition(safe.x, safe.y, safe.z, ctrl.yaw);
        audioRef.current?.playInteract();
        propsRef.current.onStatusMessage?.('Dismounted.');
      }
    }
  };

  const performMineOrAttack = (mode: 'auto' | 'mine' | 'combat' = 'auto') => {
    const now = performance.now();
    if (now - lastAttackTimeRef.current < 340) return;
    lastAttackTimeRef.current = now;

    const ctrl = controllerRef.current;
    const cs = chunkStreamerRef.current;
    const eco = ecosystemRef.current;
    const vfx = combatVfxRef.current;
    if (!ctrl || !cs || !eco) return;
    if (vehicleMgrRef.current?.isDriving() || eco.getActiveMount()) return;

    emoteRef.current = { id: 'mine', until: now + 380 };
    const eq = propsRef.current.equipment;
    const toolSpec = EQUIPMENT_CATALOG[eq.equipped.tool] ?? EQUIPMENT_CATALOG['stone-pickaxe'];
    const weaponSpec = EQUIPMENT_CATALOG[eq.equipped.weapon] ?? EQUIPMENT_CATALOG['iron-sword'];

    // 1. Check nearby mineable ore/timber node
    if (mode === 'auto' || mode === 'mine') {
      let nearestNodeId: string | null = null;
      let nearestNodePos: THREE.Vector3 | null = null;
      let bestDist = 4.6;
      for (let i = 0; i < cs.activeMineNodes.length; i++) {
        const n = cs.activeMineNodes[i];
        if (n.mined) continue;
        const d = Math.hypot(n.x - ctrl.position.x, n.z - ctrl.position.z);
        if (d < bestDist) {
          bestDist = d;
          nearestNodeId = n.id;
          nearestNodePos = new THREE.Vector3(n.x, n.y + 0.5, n.z);
        }
      }

      if (nearestNodeId && nearestNodePos) {
        const power = toolSpec.miningPower ?? 1;
        const res = cs.damageMineNode(nearestNodeId, 16 * power, power);
        audioRef.current?.playMineHit();
        vfx?.spawnImpactSpark(nearestNodePos);
        if (res.tooHard) {
          propsRef.current.onStatusMessage?.(
            `${res.label} is too hard for ${toolSpec.name} — craft an Iron or Zynora Pickaxe at the Forge!`
          );
          return;
        }
        if (res.broken && res.resource && res.amount) {
          audioRef.current?.playHarvest();
          propsRef.current.onGatherResource?.(res.resource, res.amount, res.label ?? 'Mineral Node');
        } else if (res.hit) {
          propsRef.current.onStatusMessage?.(`Mining ${res.label}... keep hitting (K / Click)`);
        }
        return;
      }
      if (mode === 'mine') {
        propsRef.current.onStatusMessage?.('Move closer to a tree log, rock, crystal, or ore vein to mine.');
        return;
      }
    }

    // 2. Melee / Ranged Combat vs Original Zynora Monsters
    const damage = weaponSpec.attackDamage ?? 24;
    const range = weaponSpec.attackRange ?? 3.8;
    const aimYaw = ctrl.cameraMode === 'first-person' ? ctrl.camYaw : ctrl.yaw;
    audioRef.current?.playSwordSwing();
    if (!weaponSpec.ranged) {
      vfx?.spawnSlash(ctrl.position, aimYaw, weaponSpec.accentHex);
    }

    const hitRes = eco.attackNearestMonster(ctrl.position, aimYaw, damage, range);
    if (hitRes.hit && hitRes.targetPos) {
      if (weaponSpec.ranged) {
        vfx?.spawnRangedBolt(
          new THREE.Vector3(ctrl.position.x, ctrl.position.y + 1.4, ctrl.position.z),
          hitRes.targetPos
        );
      } else {
        vfx?.spawnImpactSpark(hitRes.targetPos);
      }
      if (hitRes.defeated && hitRes.monsterName) {
        audioRef.current?.playClueFound();
        propsRef.current.onMonsterDefeated?.(
          hitRes.monsterName,
          hitRes.loot ?? {},
          hitRes.xpReward ?? 50
        );
      } else if (hitRes.monsterName) {
        propsRef.current.onStatusMessage?.(`Hit ${hitRes.monsterName} with ${weaponSpec.name}!`);
      }
    } else if (weaponSpec.ranged) {
      const target = new THREE.Vector3(
        ctrl.position.x + Math.sin(aimYaw) * 14,
        ctrl.position.y + 1.4 + Math.sin(ctrl.lookPitch) * 6,
        ctrl.position.z + Math.cos(aimYaw) * 14
      );
      vfx?.spawnRangedBolt(
        new THREE.Vector3(ctrl.position.x, ctrl.position.y + 1.4, ctrl.position.z),
        target
      );
    }
  };

  const performFarmAction = (crop: CropKind = 'wheat') => {
    const ctrl = controllerRef.current;
    const fm = farmMgrRef.current;
    if (!ctrl || !fm) return;
    const fx = ctrl.position.x + Math.sin(ctrl.yaw) * 2.2;
    const fz = ctrl.position.z + Math.cos(ctrl.yaw) * 2.2;

    // 1. Harvest ready plot first
    const harvested = fm.harvestNearest(ctrl.position.x, ctrl.position.z, 4.6);
    if (harvested) {
      audioRef.current?.playHarvest();
      propsRef.current.onFarmEvent?.({
        kind: 'harvest',
        label: `Harvested ${harvested.crop} (+${harvested.amount} ${harvested.yieldItem})`,
        yieldItem: harvested.yieldItem,
        amount: harvested.amount,
      });
      return;
    }

    // 2. Water dry nearby plot
    const watered = fm.waterNearest(ctrl.position.x, ctrl.position.z, 4.6);
    if (watered) {
      audioRef.current?.playInteract();
      propsRef.current.onFarmEvent?.({ kind: 'water', label: 'Watered farm plot — accelerated crop growth!' });
      return;
    }

    // 3. Plant new 3D farm plot
    if (!propsRef.current.hasSeeds) {
      propsRef.current.onStatusMessage?.('No Crop Seeds left — gather Wild Berries and craft Seeds (Q -> Craft).');
      return;
    }
    const planted = fm.plantCrop(fx, fz, crop);
    if (planted) {
      audioRef.current?.playBuildPlace();
      propsRef.current.onFarmCountChange?.(fm.getPlotCount());
      propsRef.current.onFarmEvent?.({
        kind: 'plant',
        label: `Planted ${crop} farm plot! Press G again to water it.`,
      });
    } else {
      propsRef.current.onStatusMessage?.('Step onto open dry soil to plant a farm plot.');
    }
  };

  const performCastSpell = (spellId: MagicSpellId): boolean => {
    const spec = MAGIC_SPELLS.find((s) => s.id === spellId) ?? MAGIC_SPELLS[0];
    const now = performance.now();
    if (now - lastMagicTimeRef.current < spec.cooldownSec * 1000) {
      return false;
    }
    const ctrl = controllerRef.current;
    const eco = ecosystemRef.current;
    const fm = farmMgrRef.current;
    const mvfx = magicVfxRef.current;
    if (!ctrl || !eco || !mvfx) return false;
    if (vehicleMgrRef.current?.isDriving()) return false;

    lastMagicTimeRef.current = now;
    const aimYaw = ctrl.cameraMode === 'first-person' ? ctrl.camYaw : ctrl.yaw;
    emoteRef.current = { id: 'fantasy-cast', until: now + 480 };
    audioRef.current?.playClueFound();
    mvfx.spawnSpellCast(spellId, ctrl.position, aimYaw, ctrl.lookPitch);

    if (spellId === 'ember-bolt') {
      const impactCenter = new THREE.Vector3(
        ctrl.position.x + Math.sin(aimYaw) * 11,
        ctrl.position.y + 1.2,
        ctrl.position.z + Math.cos(aimYaw) * 11
      );
      const res = eco.applyMagicAreaDamage(impactCenter, 8.5, spec.damage, 0);
      if (res.defeatedNames.length > 0) {
        propsRef.current.onMonsterDefeated?.(res.defeatedNames[0], res.loot, res.xpReward);
      }
      propsRef.current.onMagicCast?.({
        spellId,
        staminaCost: spec.staminaCost,
        label:
          res.hitCount > 0
            ? `Ember Bolt scorched ${res.hitCount} creature${res.hitCount > 1 ? 's' : ''}!`
            : 'Cast Ember Bolt!',
      });
      return true;
    }

    if (spellId === 'frost-nova') {
      const res = eco.applyMagicAreaDamage(ctrl.position, spec.range, spec.damage, 4.5);
      if (res.defeatedNames.length > 0) {
        propsRef.current.onMonsterDefeated?.(res.defeatedNames[0], res.loot, res.xpReward);
      }
      propsRef.current.onMagicCast?.({
        spellId,
        staminaCost: spec.staminaCost,
        label:
          res.hitCount > 0
            ? `Frost Nova froze & damaged ${res.hitCount} nearby creature${res.hitCount > 1 ? 's' : ''}!`
            : 'Cast Frost Nova!',
      });
      return true;
    }

    if (spellId === 'verdant-bloom') {
      const boosted = fm ? fm.boostNearbyCrops(ctrl.position.x, ctrl.position.z, spec.range) : 0;
      propsRef.current.onMagicCast?.({
        spellId,
        staminaCost: spec.staminaCost,
        healHp: 18,
        boostedCrops: boosted,
        label:
          boosted > 0
            ? `Verdant Bloom restored +18 HP & bloomed ${boosted} farm plot${boosted > 1 ? 's' : ''}!`
            : 'Verdant Bloom restored +18 Health!',
      });
      return true;
    }

    // Starlight Orb
    propsRef.current.onMagicCast?.({
      spellId,
      staminaCost: spec.staminaCost,
      label: 'Summoned Starlight Orb — illuminating dark paths & caves for 25s!',
    });
    return true;
  };

  const startRaceById = (courseId: string): boolean => {
    const region = regionAdapterRef.current;
    const rm = raceMgrRef.current;
    if (!region || !rm) return false;
    const course = CONTINUOUS_RACES.find((c) => c.id === courseId);
    if (!course) return false;
    const best = propsRef.current.bestRaceTimes?.[course.id] ?? null;
    const state = rm.startRace(course, best, region.sampleHeight);
    audioRef.current?.playClueFound();
    propsRef.current.onRaceStateChange?.(state);
    return true;
  };

  const handleInteractTrigger = (item: WorldInteractable) => {
    if (item.kind === 'vehicle' && item.vehicleId && vehicleMgrRef.current) {
      if (vehicleMgrRef.current.enterVehicleById(item.vehicleId)) {
        audioRef.current?.playInteract();
        emoteRef.current = null;
        controllerRef.current?.setSitting(false);
      }
      return;
    }
    if (item.kind === 'door' && item.doorId && chunkStreamerRef.current) {
      const res = chunkStreamerRef.current.toggleDoor(item.doorId);
      if (res.toggled) {
        audioRef.current?.playDoorToggle(res.isOpen);
        emoteRef.current = { id: 'interact', until: performance.now() + 450 };
        propsRef.current.onStatusMessage?.(
          `${res.isOpen ? 'Opened' : 'Closed'} ${res.label ?? item.title}.`
        );
      }
      return;
    }
    if (item.kind === 'chest' && item.chestId && chunkStreamerRef.current) {
      const res = chunkStreamerRef.current.openChest(item.chestId);
      if (res.opened) {
        audioRef.current?.playChestOpen();
        emoteRef.current = { id: 'interact', until: performance.now() + 650 };
        propsRef.current.onChestOpened?.({
          credits: res.rewardCredits ?? 80,
          resources: res.rewardResources ?? { crystal: 2 },
          label: res.label ?? item.title,
        });
      } else if (res.alreadyOpen) {
        propsRef.current.onStatusMessage?.(`${res.label ?? item.title} has already been looted.`);
      }
      return;
    }
    if (item.kind === 'sit' && controllerRef.current) {
      const seat = item.seatPosition ?? { x: item.x, y: sampleContinuousHeight(item.x, item.z), z: item.z, yaw: controllerRef.current.yaw };
      controllerRef.current.sitAt(seat.x, seat.y, seat.z, seat.yaw);
      emoteRef.current = { id: 'sit', until: performance.now() + 60000 };
      audioRef.current?.playInteract();
      propsRef.current.onStatusMessage?.(`Sitting at ${item.title} — press WASD or Space to stand up.`);
      return;
    }
    if (item.kind === 'shop') {
      audioRef.current?.playInteract();
      emoteRef.current = { id: 'interact', until: performance.now() + 500 };
      propsRef.current.onOpenShop?.(item.shopId ?? 'shop-galleria');
      return;
    }
    if (item.kind === 'event' && dynamicEventsRef.current) {
      const reward = dynamicEventsRef.current.claimCurrentEvent();
      if (reward) {
        audioRef.current?.playChestOpen();
        emoteRef.current = { id: 'interact', until: performance.now() + 650 };
        propsRef.current.onEventClaimed?.(reward);
        syncInteractionRegistry();
      }
      return;
    }
    if (item.kind === 'race' && item.raceCourseId) {
      startRaceById(item.raceCourseId);
      propsRef.current.onInteract?.(item);
      return;
    }
    if (item.kind === 'npc' && ecosystemRef.current) {
      const foundNpc = ecosystemRef.current.npcs.find((n) => n.id === item.id);
      if (foundNpc && propsRef.current.onOpenNpcDialogue) {
        audioRef.current?.playInteract();
        propsRef.current.onOpenNpcDialogue(foundNpc.citizenSpec);
        return;
      }
    }
    if (item.id.startsWith('mount-care:')) {
      const mountId = item.id.slice('mount-care:'.length);
      audioRef.current?.playInteract();
      propsRef.current.onHorseCareRequested?.(mountId, item.title);
      return;
    }
    audioRef.current?.playInteract();
    emoteRef.current = { id: 'interact', until: performance.now() + 650 };
    propsRef.current.onInteract?.(item);
  };

  useImperativeHandle(ref, () => ({
    triggerEmote(emote) {
      controllerRef.current?.setSitting(emote === 'sit');
      emoteRef.current = {
        id: emote,
        until: performance.now() + (emote === 'sit' ? 24000 : 2600),
      };
    },
    triggerJump() {
      emoteRef.current = null;
      controllerRef.current?.setSitting(false);
      controllerRef.current?.triggerJump();
      audioRef.current?.playJump();
    },
    setJoystick(x, y) {
      controllerRef.current?.setJoystick(x, y);
    },
    setMobileSprint(active) {
      controllerRef.current?.setMobileSprint(active);
    },
    stepZoom(deltaMeters) {
      const nextDist = controllerRef.current?.stepZoom(deltaMeters);
      if (typeof nextDist === 'number') {
        propsRef.current.onCameraDistanceChange?.(Math.round(nextDist * 10) / 10);
      }
    },
    interactNearest() {
      const ctrl = controllerRef.current;
      const eco = ecosystemRef.current;
      if (nearbyRef.current) {
        handleInteractTrigger(nearbyRef.current);
        return;
      }
      if (ctrl && eco) {
        const npc = eco.findNearestNpc(ctrl.position.x, ctrl.position.z);
        if (npc) {
          audioRef.current?.playInteract();
          if (propsRef.current.onOpenNpcDialogue) {
            propsRef.current.onOpenNpcDialogue(npc.citizenSpec);
          } else {
            propsRef.current.onInteract?.({
              id: npc.id,
              title: npc.name,
              subtitle: npc.role,
              actionLabel: 'Talk',
              kind: 'npc',
              x: npc.x,
              y: npc.y,
              z: npc.z,
              radius: 4,
              bodyText: npc.greeting,
            });
          }
          return;
        }
        const mount = eco.findNearestMount(ctrl.position.x, ctrl.position.z);
        if (mount) {
          audioRef.current?.playInteract();
          propsRef.current.onHorseCareRequested?.(mount.id, mount.name);
          return;
        }
      }
    },
    mineOrAttack(mode = 'auto') {
      performMineOrAttack(mode);
    },
    farmAction(crop = 'wheat') {
      performFarmAction(crop);
    },
    castSpell(spellId) {
      return performCastSpell(spellId);
    },
    applyHorseBondToEngine(mountId, bond) {
      ecosystemRef.current?.applyHorseCare(mountId, bond);
    },
    syncHorseBonds(bonds) {
      ecosystemRef.current?.syncHorseBonds(bonds);
    },
    requestPointerLock() {
      try {
        rendererRef.current?.domElement.requestPointerLock?.();
      } catch {
        // sandboxed iframe fallback
      }
    },
    capturePhoto() {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return null;
      try {
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/jpeg', 0.88);
      } catch {
        return null;
      }
    },
    placeSandboxItem() {
      return tryPlaceSelectedSandbox();
    },
    removeSandboxItem() {
      return tryRemoveSandbox();
    },
    undoSandbox() {
      const ok = sandboxMgrRef.current?.undo() ?? false;
      if (ok) {
        audioRef.current?.playBuildDelete();
        propsRef.current.onSandboxCountChange?.(sandboxMgrRef.current?.getPlacedCount() ?? 0);
      }
      return ok;
    },
    redoSandbox() {
      const ok = sandboxMgrRef.current?.redo() ?? false;
      if (ok) {
        audioRef.current?.playBuildPlace();
        propsRef.current.onSandboxCountChange?.(sandboxMgrRef.current?.getPlacedCount() ?? 0);
      }
      return ok;
    },
    clearSandboxRegion() {
      sandboxMgrRef.current?.clearCurrentRegion();
      propsRef.current.onSandboxCountChange?.(0);
    },
    exitVehicle() {
      tryExitVehicleOrMount();
    },
    startRace(courseId) {
      return startRaceById(courseId);
    },
    stopRace() {
      raceMgrRef.current?.stopRace();
      propsRef.current.onRaceStateChange?.(null);
    },
    commandPet(cmd) {
      petCommandRef.current = cmd;
      if (cmd === 'explore') petExploreTargetRef.current.nextPickAt = 0;
      audioRef.current?.playInteract();
    },
    setSwimButtons(dive, surface) {
      controllerRef.current?.setMobileSwimInput(dive, surface);
    },
    toggleCrouch() {
      controllerRef.current?.toggleCrouch();
    },
    honkHorn() {
      audioRef.current?.playHorn();
    },
    playTradeSound() {
      audioRef.current?.playCoinTrade();
    },
    canSetSpawnHere() {
      const ctrl = controllerRef.current;
      if (!ctrl) return { ok: false, reason: 'World is still loading.' };
      if (vehicleMgrRef.current?.isDriving() || ecosystemRef.current?.getActiveMount()) {
        return { ok: false, reason: 'Exit your vehicle or mount before setting a spawn point.' };
      }
      const sample = sampleContinuousTerrain(ctrl.position.x, ctrl.position.z);
      if (sample.isWater || sample.height < 0.15) {
        return { ok: false, reason: 'Move onto dry land to set a personal spawn point.' };
      }
      if (!ctrl.grounded) {
        return { ok: false, reason: 'Stand on solid ground before setting your spawn point.' };
      }
      return {
        ok: true,
        pos: {
          x: ctrl.position.x,
          y: Math.max(sample.height + 0.05, ctrl.position.y),
          z: ctrl.position.z,
          yaw: ctrl.yaw,
        },
      };
    },
    getLastSafePosition() {
      return controllerRef.current?.getLastSafePosition() ?? null;
    },
    getMovementDiagnostics() {
      return controllerRef.current?.getDiagnostics() ?? [];
    },
    recoverPlayer() {
      return executePlayerRecovery();
    },
    clearInputState() {
      controllerRef.current?.clearKeys();
      draggingRef.current = false;
      activeTouchIdRef.current = -1;
    },
    respawnPlayer(mode = 'default', customTarget = null) {
      return executeSafeRespawn(mode, customTarget);
    },
    exportWorldSnapshot() {
      const ctrl = controllerRef.current;
      const sb = sandboxMgrRef.current;
      const fm = farmMgrRef.current;
      const cs = chunkStreamerRef.current;
      const eco = ecosystemRef.current;
      if (!ctrl || !sb || !fm || !cs || !eco) return null;
      return {
        playerPos: { x: ctrl.position.x, y: ctrl.position.y, z: ctrl.position.z, yaw: ctrl.yaw },
        sandboxRecords: sb.exportRecords(),
        minedNodeIds: cs.getMinedNodeIds(),
        openedChestIds: cs.getOpenedChestIds(),
        farms: fm.exportPlots(),
        ownedMounts: eco.getOwnedMountIds(),
      };
    },
    restoreWorldSnapshot(snap) {
      const ctrl = controllerRef.current;
      const cs = chunkStreamerRef.current;
      const sb = sandboxMgrRef.current;
      const fm = farmMgrRef.current;
      const eco = ecosystemRef.current;
      if (snap.sandboxRecords && sb) {
        const count = sb.importRecords(snap.sandboxRecords);
        propsRef.current.onSandboxCountChange?.(count);
      }
      if (snap.openedChestIds && cs) {
        cs.setOpenedChestIds(snap.openedChestIds);
      }
      if (snap.farms && fm) {
        fm.importPlots(snap.farms);
        propsRef.current.onFarmCountChange?.(fm.getPlotCount());
      }
      if (snap.ownedMounts && eco) {
        eco.setOwnedMountIds(snap.ownedMounts);
      }
      if (snap.playerPos && ctrl && cs) {
        const px = THREE.MathUtils.clamp(snap.playerPos.x, -1120, 1120);
        const pz = THREE.MathUtils.clamp(snap.playerPos.z, -1120, 1120);
        cs.warmLoadAround(px, pz);
        syncInteractionRegistry();
        const sample = sampleContinuousTerrain(px, pz);
        let obstructed = sample.isWater || sample.inCave;
        if (!obstructed) {
          const margin = 0.65;
          for (let i = 0; i < cs.activeBoxColliders.length; i++) {
            const b = cs.activeBoxColliders[i];
            if (px + margin > b.minX && px - margin < b.maxX && pz + margin > b.minZ && pz - margin < b.maxZ) {
              obstructed = true;
              break;
            }
          }
        }
        if (!obstructed) {
          const margin = 0.65;
          for (let i = 0; i < cs.activeCircleColliders.length; i++) {
            const c = cs.activeCircleColliders[i];
            if (Math.hypot(px - c.x, pz - c.z) < c.radius + margin) {
              obstructed = true;
              break;
            }
          }
        }
        if (!obstructed && sb) {
          const margin = 0.55;
          for (let i = 0; i < sb.blockColliders.length; i++) {
            const b = sb.blockColliders[i];
            if (px + margin > b.minX && px - margin < b.maxX && pz + margin > b.minZ && pz - margin < b.maxZ) {
              obstructed = true;
              break;
            }
          }
        }
        // Never restore trapped inside water, caves, buildings, trees, or blocks
        if (obstructed) {
          const safe = findSafeLandPosition(px, pz);
          ctrl.resetPhysicsAt(safe.x, safe.y, safe.z, snap.playerPos.yaw ?? Math.PI);
        } else {
          const py = Math.max(sample.height + 0.04, snap.playerPos.y ?? 0.2);
          ctrl.resetPhysicsAt(px, py, pz, snap.playerPos.yaw ?? Math.PI);
        }
        petPosRef.current.set(
          ctrl.position.x + 2.2,
          Math.max(0.2, sampleContinuousHeight(ctrl.position.x + 2.2, ctrl.position.z + 1.4)),
          ctrl.position.z + 1.4
        );
      }
    },
  }));

  // --------------------------------------------------------------------------
  // 1. SINGLE STABLE CONTINUOUS OPEN-WORLD WEBGL LIFECYCLE
  // --------------------------------------------------------------------------
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = probeSoftwareWebGL();
    isSoftGlRef.current = isSoftwareGl;
    propsRef.current.onLoadProgress?.('Initializing Zynora Continuous Planet Renderer...', 12);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      propsRef.current.cameraSettings.fov,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.06,
      540
    );
    scene.add(camera);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    rendererRef.current = renderer;

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    // Outdoor Photorealistic Sky + Sun + Earth Bounce PBR IBL Environment for Glossy Cars, Glass & Water
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(28, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#87CEFA', side: THREE.BackSide })
    );
    envScene.add(skyDome);
    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#FFF4D6' })
    );
    sunOrb.position.set(14, 15, -12);
    envScene.add(sunOrb);
    const horizonGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(26, 26, 7, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: '#FDE6C4', side: THREE.BackSide })
    );
    horizonGlow.position.y = 1.5;
    envScene.add(horizonGlow);
    const earthBounce = new THREE.Mesh(
      new THREE.CircleGeometry(27, 18),
      new THREE.MeshBasicMaterial({ color: '#3E5E42', side: THREE.DoubleSide })
    );
    earthBounce.rotation.x = -Math.PI / 2;
    earthBounce.position.y = -4;
    envScene.add(earthBounce);
    const envRT = pmrem.fromScene(envScene, 0.04);
    envTexRef.current = envRT.texture;
    scene.environment = reflectionsEnabled ? envRT.texture : null;
    pmrem.dispose();

    const atmosphereSys = createDynamicAtmosphereSystem(isSoftwareGl);
    scene.add(atmosphereSys.group);
    atmosphereRef.current = atmosphereSys;

    const initAtmo = resolveContinuousAtmosphere(
      'suburbs',
      propsRef.current.timeOfDay,
      propsRef.current.weather,
      false
    );
    scene.background = new THREE.Color(initAtmo.skyHex);
    scene.fog = new THREE.FogExp2(initAtmo.fogHex, initAtmo.fogDensity);

    const hemi = new THREE.HemisphereLight(
      initAtmo.hemiSky,
      initAtmo.hemiGround,
      initAtmo.hemiIntensity
    );
    scene.add(hemi);
    hemiLightRef.current = hemi;

    const sun = new THREE.DirectionalLight(initAtmo.sunColor, initAtmo.sunIntensity);
    const initLp = TIME_LIGHT_PRESETS[propsRef.current.timeOfDay];
    sun.position.set(...initLp.sunPos);
    sun.castShadow = !isSoftwareGl;
    const initShadowRes = isSoftwareGl ? 512 : propsRef.current.quality === 'ultra' ? 2048 : 1024;
    sun.shadow.mapSize.set(initShadowRes, initShadowRes);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 210;
    const d = 54;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    scene.add(sun.target);
    sunLightRef.current = sun;

    const rim = new THREE.DirectionalLight('#93C5FD', 0.52);
    rim.castShadow = false;
    scene.add(rim);
    scene.add(rim.target);
    rimLightRef.current = rim;

    // 1. Mount Seamless 2.4km x 2.4km Background Chunk Streamer
    propsRef.current.onLoadProgress?.('Streaming Willowbrook Suburbs & Downtown Skyline...', 38);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const chunkStreamer = new ContinuousChunkStreamer({
      isSoftwareGl,
      maxAnisotropy: maxAniso,
    });
    scene.add(chunkStreamer.root);
    chunkStreamer.warmLoadAround(0, 148);
    chunkStreamerRef.current = chunkStreamer;

    // Adapter exposing live streamed colliders & height math to Controller & Vehicle systems
    const landmarkMarkers: RegionLocationMarker[] = CONTINUOUS_LANDMARKS.map((lm) => ({
      id: lm.id,
      name: lm.name,
      subtitle: lm.subtitle,
      description: lm.description,
      x: lm.x,
      z: lm.z,
      discoverRadius: lm.discoverRadius,
      spawnX: lm.x,
      spawnZ: lm.z,
      xpReward: lm.xpReward,
      category: lm.category,
    }));

    // Mount Always-Visible 3D Horizon Vista (Hilltop Royal Castle, Cascading Waterfall, Medieval Village, Clouds & Move VFX)
    const horizonVista = new ZynoraHorizonVistaSystem(isSoftwareGl);
    scene.add(horizonVista.group);
    horizonVistaRef.current = horizonVista;

    const gpsBeacon = new ZynoraGps3DBeacon(scene);
    gpsBeaconRef.current = gpsBeacon;
    if (propsRef.current.activeGpsDestination) {
      const initRoute = computeGpsRoute(
        propsRef.current.customSpawnPoint?.x ?? 0,
        propsRef.current.customSpawnPoint?.z ?? 148,
        propsRef.current.activeGpsDestination
      );
      gpsBeacon.setRoute(initRoute);
      propsRef.current.onGpsRouteUpdate?.(initRoute);
    }

    // Cached combined colliders (rebuilt only when streamed chunks change — zero per-frame GC!)
    let cachedBoxColliders = [...chunkStreamer.activeBoxColliders, ...horizonVista.boxColliders];
    let cachedCircleColliders = [...chunkStreamer.activeCircleColliders, ...horizonVista.circleColliders];
    const rebuildCombinedColliders = () => {
      cachedBoxColliders = [...chunkStreamer.activeBoxColliders, ...horizonVista.boxColliders];
      cachedCircleColliders = [...chunkStreamer.activeCircleColliders, ...horizonVista.circleColliders];
    };

    const continuousAdapter: LoadedRegionInstance = {
      id: 'central-valley',
      group: chunkStreamer.root,
      interactables: chunkStreamer.activeInteractables,
      locations: landmarkMarkers,
      get circleColliders() {
        return cachedCircleColliders;
      },
      get boxColliders() {
        return cachedBoxColliders;
      },
      vehicleSpawns: CONTINUOUS_VEHICLES,
      raceCourses: CONTINUOUS_RACES,
      sampleHeight: (x, z) => {
        const baseH = sampleContinuousHeight(x, z);
        const ctrl = controllerRef.current;
        const allowPierDeck = !ctrl || !ctrl.inWater || ctrl.position.y >= 0.45;
        // Walkable Azure Marina Pier deck + shore ramp
        if (allowPierDeck && x >= 3.0 && x <= 9.0 && z >= 348.5 && z <= 389.2) {
          const rampT = THREE.MathUtils.clamp((z - 348.5) / 3.0, 0, 1);
          const deckY = THREE.MathUtils.lerp(baseH, 1.15, rampT);
          return Math.max(baseH, deckY);
        }
        // Walkable Silverwind River Stone Bridge deck + smooth bank ramps
        const allowBridgeDeck = !ctrl || !ctrl.inWater || ctrl.position.y >= 1.8;
        if (allowBridgeDeck && x >= 254.0 && x <= 302.0 && z >= 110.0 && z <= 122.0) {
          let rampT = 1;
          if (x < 260.5) rampT = THREE.MathUtils.clamp((x - 254.0) / 6.5, 0, 1);
          else if (x > 295.5) rampT = THREE.MathUtils.clamp((302.0 - x) / 6.5, 0, 1);
          const arch = Math.sin(THREE.MathUtils.clamp((x - 257) / 42, 0, 1) * Math.PI) * 0.22;
          const bridgeY = THREE.MathUtils.lerp(baseH, 3.45 + arch, rampT);
          return Math.max(baseH, bridgeY);
        }
        return baseH;
      },
      sampleWater: (x, z) => {
        const sample = sampleContinuousTerrain(x, z);
        if (sample.inCave) {
          return { isWater: false, waterLevel: WATER_LEVEL, depth: 0, inCave: true };
        }
        const depth = Math.max(0, WATER_LEVEL - sample.height);
        return {
          isWater: sample.isWater && depth > 0.15,
          waterLevel: WATER_LEVEL,
          depth,
          inCave: false,
        };
      },
      isInsideInterior: (x, z) =>
        Boolean(chunkStreamer.isInsideShelter(x, z) || horizonVista.isInsideHorizonInterior(x, z)),
      defaultTrailName: 'Zynora Continuous World',
      update: () => {},
      dispose: () => {},
    };
    regionAdapterRef.current = continuousAdapter;

    // Live Collision Debug Wireframe Overlay (Toggled cleanly with F7 — zero overhead when OFF)
    const colliderDebugGroup = new THREE.Group();
    colliderDebugGroup.visible = false;
    scene.add(colliderDebugGroup);
    const debugWallMat = new THREE.LineBasicMaterial({ color: '#22C55E' });
    const debugWalkMat = new THREE.LineBasicMaterial({ color: '#F59E0B' });
    const debugCircleMat = new THREE.LineBasicMaterial({ color: '#22D3EE' });
    let colliderDebugEnabled = false;
    let colliderDebugRefreshAcc = 0;

    const clearColliderDebugMeshes = () => {
      for (let i = colliderDebugGroup.children.length - 1; i >= 0; i--) {
        const ch = colliderDebugGroup.children[i];
        if (ch instanceof THREE.LineSegments || ch instanceof THREE.LineLoop) {
          ch.geometry.dispose();
        }
        colliderDebugGroup.remove(ch);
      }
    };

    const rebuildColliderDebugOverlay = (px: number, pz: number) => {
      clearColliderDebugMeshes();
      if (!colliderDebugEnabled) return;
      const radiusSq = 48 * 48;
      const boxes = cachedBoxColliders;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        const cx = (b.minX + b.maxX) * 0.5;
        const cz = (b.minZ + b.maxZ) * 0.5;
        const dx = cx - px;
        const dz = cz - pz;
        if (dx * dx + dz * dz > radiusSq) continue;
        const w = Math.max(0.08, b.maxX - b.minX);
        const d = Math.max(0.08, b.maxZ - b.minZ);
        const minY = b.minY ?? sampleContinuousHeight(cx, cz);
        const topY = b.height ?? minY + 3.0;
        const h = Math.max(0.12, topY - minY);
        const boxGeo = new THREE.BoxGeometry(w, h, d);
        const edges = new THREE.EdgesGeometry(boxGeo);
        boxGeo.dispose();
        const line = new THREE.LineSegments(edges, b.id.startsWith('walkable-') ? debugWalkMat : debugWallMat);
        line.position.set(cx, minY + h * 0.5, cz);
        colliderDebugGroup.add(line);
      }
      const circles = cachedCircleColliders;
      for (let i = 0; i < circles.length; i++) {
        const c = circles[i];
        const dx = c.x - px;
        const dz = c.z - pz;
        if (dx * dx + dz * dz > radiusSq) continue;
        const cy = sampleContinuousHeight(c.x, c.z) + 0.65;
        const pts: THREE.Vector3[] = [];
        const segs = 14;
        for (let s = 0; s < segs; s++) {
          const a = (s / segs) * Math.PI * 2;
          pts.push(new THREE.Vector3(Math.cos(a) * c.radius, 0, Math.sin(a) * c.radius));
        }
        const ringGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const ring = new THREE.LineLoop(ringGeo, debugCircleMat);
        ring.position.set(c.x, cy, c.z);
        colliderDebugGroup.add(ring);
      }
    };

    // 2. Mount Living Wildlife, 6 Original Zynora Monsters, Rideable Mounts, Traffic & Live Events
    propsRef.current.onLoadProgress?.('Spawning wildlife, city traffic, live events & vehicles...', 64);
    const ecosystem = new WorldEcosystemManager(isSoftwareGl);
    if (propsRef.current.discoveredCreatureSpecies?.length) {
      ecosystem.setDiscoveredCreatureSpecies(propsRef.current.discoveredCreatureSpecies);
    }
    scene.add(ecosystem.group);
    ecosystemRef.current = ecosystem;

    const farmMgr = new WorldFarmManager();
    scene.add(farmMgr.group);
    farmMgrRef.current = farmMgr;

    const combatVfx = new CombatVfxManager();
    scene.add(combatVfx.group);
    combatVfxRef.current = combatVfx;

    const magicVfx = new WorldMagicVfxManager();
    scene.add(magicVfx.group);
    magicVfxRef.current = magicVfx;

    if (propsRef.current.horseBonds) {
      ecosystem.syncHorseBonds(propsRef.current.horseBonds);
    }

    const vehicleMgr = new WorldVehicleManager();
    scene.add(vehicleMgr.group);
    vehicleMgrRef.current = vehicleMgr;
    const vehInteractables = vehicleMgr.loadRegionVehicles(
      CONTINUOUS_VEHICLES,
      continuousAdapter,
      CONTINUOUS_WORLD_HALF_SIZE - 20,
      !isSoftwareGl,
      propsRef.current.vehicleGarageConfigs
    );
    vehicleInteractablesRef.current = vehInteractables;

    // Downtown Zynora Live AI Traffic System (sits flush on Y=2.0 urban plateau)
    const cityTraffic = createCityTrafficSystem(DOWNTOWN_TRAFFIC_LANES, !isSoftwareGl);
    cityTraffic.group.position.y = 2.0;
    scene.add(cityTraffic.group);
    cityTrafficRef.current = cityTraffic;

    // Live Dynamic World Events (Travelling Caravan, Starfall Meteor, Lantern Festival, Aurora Shrine)
    const dynamicEvents = new DynamicWorldEventManager();
    scene.add(dynamicEvents.group);
    dynamicEventsRef.current = dynamicEvents;
    propsRef.current.onActiveEventChange?.(dynamicEvents.getActiveInfo());

    const sandboxMgr = new WorldSandboxManager(maxAniso, !isSoftwareGl);
    scene.add(sandboxMgr.group);
    scene.add(sandboxMgr.previewGroup);
    sandboxMgrRef.current = sandboxMgr;
    const initPlacedCount = sandboxMgr.loadForRegion('continuous-world');
    propsRef.current.onSandboxCountChange?.(initPlacedCount);

    const raceMgr = new WorldRaceManager();
    scene.add(raceMgr.group);
    raceMgrRef.current = raceMgr;

    syncInteractionRegistry();

    // 3. Playable Ultra-Realistic Avatar + First-Person Hands + AI Pet
    propsRef.current.onLoadProgress?.('Preparing character rig & AI companion...', 84);
    const avAdapter = createPlayableCharacterAdapter(propsRef.current.avatar);
    scene.add(avAdapter.root);
    avatarAdapterRef.current = avAdapter;

    const fpHands = createFirstPersonHandsRig(propsRef.current.avatar);
    camera.add(fpHands.root);
    fpHandsRef.current = fpHands;

    const controller = new WorldPlayerController({
      playableRadius: CONTINUOUS_WORLD_HALF_SIZE - 16,
      eyeHeight: avAdapter.eyeHeight,
    });
    controller.applyCameraSettings(propsRef.current.cameraSettings);
    // Start on the sunlit Willowbrook Avenue front walk right outside Residence #14 (open 360-degree movement!)
    const initSpawnX = propsRef.current.customSpawnPoint?.x ?? -6.5;
    const initSpawnZ = propsRef.current.customSpawnPoint?.z ?? 155.5;
    const initSpawnYaw = propsRef.current.customSpawnPoint?.yaw ?? Math.PI / 2;
    controller.setSpawn(initSpawnX, initSpawnZ, initSpawnYaw, continuousAdapter);
    controllerRef.current = controller;

    avAdapter.root.position.copy(controller.position);
    avAdapter.root.rotation.y = controller.yaw;

    const pRig = createPetSpeciesRig(propsRef.current.pet);
    const petInitX = initSpawnX + 2.4;
    const petInitZ = initSpawnZ + 0.6;
    petPosRef.current.set(petInitX, Math.max(0.2, sampleContinuousHeight(petInitX, petInitZ)), petInitZ);
    pRig.root.position.copy(petPosRef.current);
    pRig.root.visible = propsRef.current.showPet;
    scene.add(pRig.root);
    petRigRef.current = pRig;

    const audio = new ZynoraWorldAudio();
    audio.setMuted(propsRef.current.audioMuted);
    audio.setVolume(propsRef.current.audioVolume);
    audioRef.current = audio;

    if (!isSoftwareGl) {
      // Pre-compile every outer-biome shader (ocean wave water, polar ice, desert cacti, palm/snow/fantasy foliage)
      // once during loading so leaving the main city NEVER stalls WebGL!
      const warmupGeo = new THREE.PlaneGeometry(0.01, 0.01);
      const warmupGroup = new THREE.Group();
      const warmupMats = chunkStreamer.getAllMaterialsForWarmup();
      for (let i = 0; i < warmupMats.length; i++) {
        const m = new THREE.Mesh(warmupGeo, warmupMats[i]);
        m.frustumCulled = false;
        warmupGroup.add(m);
      }
      scene.add(warmupGroup);
      renderer.compile(scene, camera);
      scene.remove(warmupGroup);
      warmupGeo.dispose();
    }

    propsRef.current.onLoadProgress?.('Entering Zynora World 5.0...', 100);
    const readyTimer = window.setTimeout(() => {
      mount.focus({ preventScroll: true });
      propsRef.current.onReady?.();
    }, 220);

    // ------------------------------------------------------------------------
    // INPUT LISTENERS (Pause/Modal-Gated, Focus-Safe, Zero Stuck Keys)
    // ------------------------------------------------------------------------
    let lastPtrX = 0;
    let lastPtrY = 0;
    let downPtrX = 0;
    let downPtrY = 0;
    let downPtrButton = 0;
    let currentBiomeId: ContinuousBiomeId = 'suburbs';

    const unlockAudio = () => {
      const b = CONTINUOUS_BIOMES[currentBiomeId];
      audio.setAmbience(b.audioBiome, mapToAudioWeather(propsRef.current.weather));
      if (!propsRef.current.audioMuted) audio.setMuted(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      // Never process gameplay movement/actions while paused or while a modal/menu blocks input
      if (propsRef.current.paused || propsRef.current.inputBlocked) {
        return;
      }
      if (
        e.target instanceof HTMLElement &&
        (e.target.tagName === 'INPUT' ||
          e.target.tagName === 'TEXTAREA' ||
          e.target.tagName === 'SELECT' ||
          e.target.isContentEditable)
      ) {
        return;
      }

      // Normalize ALL movement/action keys across QWERTY, AZERTY, IME, virtual & iframe keyboards
      const normCode = normalizeMovementKeyCode(e);

      // Prevent browser scrolling or accidental HUD button activation on Space/Arrows/WASD during live play
      if (
        normCode === 'Space' ||
        normCode === 'ArrowUp' ||
        normCode === 'ArrowDown' ||
        normCode === 'ArrowLeft' ||
        normCode === 'ArrowRight' ||
        normCode === 'KeyW' ||
        normCode === 'KeyA' ||
        normCode === 'KeyS' ||
        normCode === 'KeyD'
      ) {
        if (
          normCode === 'Space' ||
          normCode === 'ArrowUp' ||
          normCode === 'ArrowDown' ||
          normCode === 'ArrowLeft' ||
          normCode === 'ArrowRight'
        ) {
          e.preventDefault();
        }
        if (document.activeElement instanceof HTMLButtonElement) {
          document.activeElement.blur();
        }
      }

      unlockAudio();

      // Ctrl+Z / Ctrl+Y Undo/Redo for Sandbox Building 2.0
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
        e.preventDefault();
        if (sandboxMgr.undo()) {
          audio.playBuildDelete();
          propsRef.current.onSandboxCountChange?.(sandboxMgr.getPlacedCount());
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
        e.preventDefault();
        if (sandboxMgr.redo()) {
          audio.playBuildPlace();
          propsRef.current.onSandboxCountChange?.(sandboxMgr.getPlacedCount());
        }
        return;
      }

      // F7: Toggle Live 3D Collision Debug Wireframe Overlay (Green = Walls, Amber = Walkable Stairs, Cyan = Props)
      if (e.code === 'F7') {
        e.preventDefault();
        if (!e.repeat) {
          colliderDebugEnabled = !colliderDebugEnabled;
          colliderDebugGroup.visible = colliderDebugEnabled;
          setColliderDebugHud({
            enabled: colliderDebugEnabled,
            blockingId: colliderDebugEnabled ? controller.lastBlockingColliderId : null,
          });
          if (colliderDebugEnabled) {
            rebuildColliderDebugOverlay(controller.position.x, controller.position.z);
            propsRef.current.onStatusMessage?.(
              'Collision Debug ON (Green = Wall, Amber = Walkable Stairs/Mezzanine, Cyan = Prop) · Press F7 to hide.'
            );
          } else {
            clearColliderDebugMeshes();
            propsRef.current.onStatusMessage?.('Collision Debug Wireframe OFF.');
          }
        }
        return;
      }

      // F: Enter/Exit Vehicle OR Mount/Dismount Rideable Mount (ignore auto-repeat)
      if (e.code === 'KeyF') {
        if (e.repeat) return;
        if (vehicleMgr.isDriving() || ecosystem.getActiveMount()) {
          tryExitVehicleOrMount();
        } else if (vehicleMgr.enterNearest(controller.position)) {
          audio.playInteract();
          emoteRef.current = null;
          controller.setSitting(false);
        } else {
          const nearMount = ecosystem.findNearestMount(controller.position.x, controller.position.z);
          if (nearMount) {
            ecosystem.mountEntity(nearMount);
            audio.playInteract();
            propsRef.current.onStatusMessage?.(
              `Riding ${nearMount.name} — WASD ride, Shift gallop, F dismount.`
            );
          }
        }
        return;
      }

      // K: Mine Ore / Attack Monster
      if (e.code === 'KeyK' && !propsRef.current.sandboxMode) {
        if (!e.repeat) performMineOrAttack('auto');
        return;
      }

      // T: Cast Active Elemental Magic Spell | Y: Cycle Spell
      if (e.code === 'KeyT' && !vehicleMgr.isDriving()) {
        if (!e.repeat) performCastSpell(propsRef.current.activeSpellId ?? 'ember-bolt');
        return;
      }
      if (e.code === 'KeyY' && !e.ctrlKey && !e.metaKey) {
        if (!e.repeat) propsRef.current.onCycleSpell?.();
        return;
      }

      // G: Plant / Water / Harvest Farm
      if (e.code === 'KeyG' && !vehicleMgr.isDriving() && !ecosystem.getActiveMount()) {
        if (!e.repeat) performFarmAction('wheat');
        return;
      }

      // Sandbox Mode keys
      if (propsRef.current.sandboxMode && !vehicleMgr.isDriving() && !ecosystem.getActiveMount()) {
        if (e.code === 'KeyP') {
          if (!e.repeat) tryPlaceSelectedSandbox();
          return;
        }
        if (e.code === 'KeyX') {
          if (!e.repeat) tryRemoveSandbox();
          return;
        }
        if (e.code === 'KeyR') {
          if (!e.repeat) propsRef.current.onSandboxRotate?.();
          return;
        }
      }

      // H while driving honks the vehicle horn
      if (normCode === 'KeyH' && vehicleMgr.isDriving()) {
        if (!e.repeat) audio.playHorn();
        return;
      }

      if (
        normCode === 'Space' &&
        !e.repeat &&
        (controller.grounded || controller.inWater) &&
        !vehicleMgr.isDriving() &&
        !ecosystem.getActiveMount()
      ) {
        if (!controller.inWater) audio.playJump();
      }
      if (normCode === 'KeyE' && !e.repeat && !vehicleMgr.isDriving()) {
        if (nearbyRef.current) {
          handleInteractTrigger(nearbyRef.current);
          return;
        }
        const npc = ecosystem.findNearestNpc(controller.position.x, controller.position.z);
        if (npc) {
          audio.playInteract();
          if (propsRef.current.onOpenNpcDialogue) {
            propsRef.current.onOpenNpcDialogue(npc.citizenSpec);
          } else {
            propsRef.current.onInteract?.({
              id: npc.id,
              title: npc.name,
              subtitle: npc.role,
              actionLabel: 'Talk',
              kind: 'npc',
              x: npc.x,
              y: npc.y,
              z: npc.z,
              radius: 4,
              bodyText: npc.greeting,
            });
          }
          return;
        }
        const nearMount = ecosystem.findNearestMount(controller.position.x, controller.position.z);
        if (nearMount) {
          audio.playInteract();
          propsRef.current.onHorseCareRequested?.(nearMount.id, nearMount.name);
          return;
        }
      }

      controller.onKeyDown(normCode);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const normCode = normalizeMovementKeyCode(e);
      controller.onKeyUp(normCode);
    };
    const onBlur = () => {
      controller.clearKeys();
      draggingRef.current = false;
      activeTouchIdRef.current = -1;
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        onBlur();
      }
    };

    const domEl = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (propsRef.current.paused || propsRef.current.inputBlocked) return;
      // Clear any focused HUD button and focus the 3D container so WASD/Space/C route cleanly immediately
      if (document.activeElement instanceof HTMLElement && document.activeElement !== mount) {
        document.activeElement.blur();
      }
      mount.focus({ preventScroll: true });
      unlockAudio();
      if (e.button === 0 || e.button === 2 || e.pointerType === 'touch') {
        draggingRef.current = true;
        activeTouchIdRef.current = e.pointerId;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
        downPtrX = e.clientX;
        downPtrY = e.clientY;
        downPtrButton = e.button;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (propsRef.current.paused || propsRef.current.inputBlocked) return;
      if (document.pointerLockElement === domEl) {
        controller.applyLookInput(e.movementX, e.movementY, 'mouse');
        return;
      }
      if (!draggingRef.current) return;
      if (activeTouchIdRef.current !== -1 && e.pointerId !== activeTouchIdRef.current) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      controller.applyLookInput(dx, dy, e.pointerType === 'touch' ? 'touch' : 'mouse');
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === activeTouchIdRef.current || !draggingRef.current) {
        const travel = Math.hypot(e.clientX - downPtrX, e.clientY - downPtrY);
        if (
          draggingRef.current &&
          !propsRef.current.paused &&
          !propsRef.current.inputBlocked &&
          travel < 6 &&
          e.target === domEl &&
          !vehicleMgr.isDriving()
        ) {
          if (propsRef.current.sandboxMode) {
            if (downPtrButton === 2) tryRemoveSandbox();
            else if (downPtrButton === 0) tryPlaceSelectedSandbox();
          } else if (downPtrButton === 0 && !ecosystem.getActiveMount()) {
            performMineOrAttack('auto');
          }
        }
        draggingRef.current = false;
        activeTouchIdRef.current = -1;
      }
    };

    const onPointerCancel = () => {
      draggingRef.current = false;
      activeTouchIdRef.current = -1;
    };

    const onPointerLockChange = () => {
      propsRef.current.onPointerLockChange?.(document.pointerLockElement === domEl);
    };
    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.paused || propsRef.current.inputBlocked) return;
      e.preventDefault();
      const nextDist = controller.zoomCamera(e.deltaY);
      propsRef.current.onCameraDistanceChange?.(Math.round(nextDist * 10) / 10);
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    domEl.addEventListener('wheel', onWheel, { passive: false });
    domEl.addEventListener('contextmenu', onContextMenu);
    domEl.addEventListener('webglcontextlost', onContextLost);
    domEl.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver(() => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(mount);

    // ------------------------------------------------------------------------
    // SEAMLESS CONTINUOUS OPEN-WORLD LOOP (SOFTWARE-GL FENCE-SYNC PACED!)
    // ------------------------------------------------------------------------
    let disposed = false;
    let frameHandle = 0;
    const clock = new THREE.Clock();
    let telemetryAcc = 0;
    let eventUiAcc = 0;
    let stepAcc = 0;
    let lastNearbyId: string | null = null;
    let lastEventId = dynamicEvents.getActiveInfo().id;
    let wasInWater = false;
    let smoothWetness = 0;
    let smoothSnow = 0;
    let smoothWind = 0.85;
    let lastTelemetrySig = '';
    let frameCounter = 0;
    let lastWallMs = performance.now();
    let emaFrameMs = 16.7;
    let slowFrameAcc = 0;
    let fastFrameAcc = 0;
    let adaptiveTier = 0; // 0 = full, 1 = shadow every 2nd frame + 1.15 DPR, 2 = shadow every 4th frame + 1.0 DPR + streamRadius 1
    const bgScratch = new THREE.Color(initAtmo.skyHex);
    const fogScratch = new THREE.Color(initAtmo.fogHex);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const startedAt = performance.now();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED && performance.now() - startedAt < 75) {
            frameHandle = window.setTimeout(poll, 4);
          } else {
            if (sync) gl.deleteSync(sync);
            // Give the browser main thread 48ms of breathing room on CPU Software WebGL
            // so keyboard, pointer, and UI events NEVER queue-freeze!
            frameHandle = window.setTimeout(cb, 48);
          }
        };
        frameHandle = window.setTimeout(poll, 4);
      } else {
        frameHandle = window.setTimeout(cb, 48);
      }
    }

    let lastTickErrMsg = '';
    function tick() {
      if (disposed) return;
      try {
      const nowWallMs = performance.now();
      const rawFrameMs = Math.min(250, Math.max(4, nowWallMs - lastWallMs));
      lastWallMs = nowWallMs;
      emaFrameMs = emaFrameMs * 0.88 + rawFrameMs * 0.12;
      frameCounter++;

      // Allow up to 0.11s delta (processed via fixed 1/60s substeps in WorldPlayerController)
      // so movement speed & responsiveness are 100% real-time even on Software WebGL!
      const dt = Math.min(clock.getDelta(), 0.11);
      const elapsed = clock.elapsedTime;
      const lp = TIME_LIGHT_PRESETS[propsRef.current.timeOfDay];

      // Automatic Adaptive FPS Guard (keeps frame rate smooth on laptops & integrated GPUs without freezing)
      if (!isSoftwareGl && !propsRef.current.paused) {
        if (emaFrameMs > 38) {
          slowFrameAcc += dt;
          fastFrameAcc = 0;
          if (slowFrameAcc > 1.2 && adaptiveTier < 2) {
            slowFrameAcc = 0;
            adaptiveTier = emaFrameMs > 54 ? 2 : adaptiveTier + 1;
            const cappedDpr = adaptiveTier >= 2 ? 1.0 : Math.min(window.devicePixelRatio, 1.15);
            renderer.setPixelRatio(cappedDpr);
            if (adaptiveTier >= 2) {
              chunkStreamer.setStreamRadius(1);
            }
          }
        } else if (emaFrameMs < 23 && adaptiveTier > 0) {
          fastFrameAcc += dt;
          slowFrameAcc = 0;
          if (fastFrameAcc > 4.0) {
            fastFrameAcc = 0;
            adaptiveTier = Math.max(0, adaptiveTier - 1);
            const q = propsRef.current.quality;
            const targetDpr =
              adaptiveTier === 1
                ? Math.min(window.devicePixelRatio, 1.15)
                : q === 'low'
                  ? 1
                  : q === 'ultra'
                    ? Math.min(window.devicePixelRatio, 1.75)
                    : Math.min(window.devicePixelRatio, 1.5);
            renderer.setPixelRatio(targetDpr);
            if (adaptiveTier === 0 && q !== 'low') {
              chunkStreamer.setStreamRadius(2);
            }
          }
        }
      }

      // When paused (e.g. Pause Menu or Respawn Modal), keep clock drained and scene rendered with zero simulation drift
      if (propsRef.current.paused) {
        renderer.render(scene, camera);
        return;
      }

      // 1. Stream seamless terrain/city/cave chunks around player (<= 2 chunks/frame)
      chunkStreamer.update(dt, elapsed, controller.position);
      if (chunkStreamer.consumeRegistryChanged()) {
        rebuildCombinedColliders();
        syncInteractionRegistry();
        if (colliderDebugEnabled) {
          rebuildColliderDebugOverlay(controller.position.x, controller.position.z);
        }
      }
      if (colliderDebugEnabled) {
        colliderDebugRefreshAcc += dt;
        if (colliderDebugRefreshAcc >= 0.4) {
          colliderDebugRefreshAcc = 0;
          rebuildColliderDebugOverlay(controller.position.x, controller.position.z);
          setColliderDebugHud((prev) =>
            prev.enabled && prev.blockingId === controller.lastBlockingColliderId
              ? prev
              : { enabled: true, blockingId: controller.lastBlockingColliderId }
          );
        }
      }

      // 2. Vehicles, Rideable Mounts, or On-Foot/Swimming Controller
      const joy = controller.getJoystick();
      vehicleMgr.update(
        dt,
        elapsed,
        controller.getKeys(),
        joy.x,
        joy.y,
        controller.getMobileSprint(),
        continuousAdapter,
        vehicleInteractablesRef.current,
        lp.isNight
      );

      const activeVeh = vehicleMgr.getActiveVehicleInfo();
      const mountUpdate = !activeVeh
        ? ecosystem.updateActiveMount(
            dt,
            elapsed,
            controller.getKeys(),
            joy,
            controller.getMobileSprint()
          )
        : null;

      let tel: PlayerTelemetry;
      if (activeVeh) {
        tel = controller.updateDrivingCamera(
          dt,
          continuousAdapter,
          camera,
          activeVeh.position,
          activeVeh.yaw,
          activeVeh.speedKmh,
          activeVeh.seatHeight,
          activeVeh.name,
          activeVeh.type
        );
        tel.vehicleAltitude = activeVeh.altitude;
      } else if (mountUpdate) {
        tel = controller.updateDrivingCamera(
          dt,
          continuousAdapter,
          camera,
          mountUpdate.pos,
          mountUpdate.yaw,
          mountUpdate.speedKmh,
          mountUpdate.seatHeight,
          mountUpdate.name,
          'motorcycle'
        );
        tel.drivingVehicleName = null;
        tel.drivingVehicleType = null;
        tel.ridingMountName = mountUpdate.name;
      } else {
        tel = controller.update(dt, continuousAdapter, camera, sandboxMgr.blockColliders);
        // Automatic void / out-of-bounds safety recovery without reloading the world!
        if (controller.isOutOfBoundsOrFallen()) {
          const recovered = executeSafeRespawn('last-safe');
          if (recovered) {
            propsRef.current.onStatusMessage?.(`Recovered safely to ${recovered.label}!`);
          }
        }
      }

      // Live Downtown AI Traffic & Dynamic World Events
      const isEwGreen = Math.floor(elapsed / 12) % 2 === 0;
      cityTraffic.update(dt, isEwGreen, lp.isNight, controller.position);
      dynamicEvents.update(dt, elapsed);
      const curEventInfo = dynamicEvents.getActiveInfo();
      if (curEventInfo.id !== lastEventId) {
        lastEventId = curEventInfo.id;
        syncInteractionRegistry();
        propsRef.current.onActiveEventChange?.(curEventInfo);
      }
      eventUiAcc += dt;
      if (eventUiAcc >= 5.0) {
        eventUiAcc = 0;
        propsRef.current.onActiveEventChange?.(curEventInfo);
      }

      // Water splash VFX + audio & procedural vehicle engine hum
      if (tel.inWater && !wasInWater && !activeVeh) {
        audio.playWaterSplash();
        horizonVista.spawnWaterRipple(tel.x, tel.z, true);
      }
      wasInWater = Boolean(tel.inWater);
      audio.updateVehicleEngine(
        Boolean(activeVeh),
        activeVeh?.speedKmh ?? 0,
        activeVeh?.type === 'helicopter' || activeVeh?.type === 'aircraft'
      );

      // Live biome & physical shelter/interior detection (covers both chunk shelters and all horizon buildings!)
      const shelter = chunkStreamer.isInsideShelter(tel.x, tel.z);
      const horizonInteriorName = horizonVista.isInsideHorizonInterior(tel.x, tel.z);
      currentBiomeId = classifyBiomeAt(tel.x, tel.z);
      const biomeDef = CONTINUOUS_BIOMES[currentBiomeId];
      tel.biomeId = currentBiomeId;
      tel.biomeName = biomeDef.name;
      tel.inShelter = Boolean(shelter || horizonInteriorName);
      tel.shelterName = shelter?.name ?? horizonInteriorName ?? null;
      tel.insideInterior = Boolean(shelter || horizonInteriorName);

      if (!activeVeh && !mountUpdate && controller.consumeJustLanded()) {
        audio.playFootstep(true);
        horizonVista.spawnMoveDust(tel.x, tel.y, tel.z, 3);
      }

      // 3. Living Wildlife, 3 Elemental Dragons, Ambient Insects/Birds, 13 Scheduled NPCs, 3D Farms & Magic VFX
      const curWorldHour = propsRef.current.worldHour ?? 12.5;
      const curDayCount = propsRef.current.dayCount ?? 1;
      const curSeason = propsRef.current.season ?? 'spring';
      const curWeather = propsRef.current.weather;
      const celestial = computeCelestialState(curWorldHour, curDayCount);

      const ecoRes = ecosystem.update(
        dt,
        elapsed,
        controller.position,
        tel.speed,
        celestial.isNight,
        Boolean(shelter),
        curWorldHour,
        curWeather,
        curSeason,
        horizonVista.boxColliders
      );
      if (ecoRes.playerDamageTaken > 0 && ecoRes.attackerName) {
        propsRef.current.onPlayerDamaged?.(ecoRes.playerDamageTaken, ecoRes.attackerName);
      }
      if (ecoRes.footballGoal) {
        audio.playClueFound();
        propsRef.current.onFootballGoal?.(ecosystem.footballScore);
      }

      const isRaining = curWeather === 'rainy' || curWeather === 'stormy';
      farmMgr.update(dt, isRaining, WORLD_SEASONS[curSeason].cropGrowthMultiplier);
      combatVfx.update(dt);
      magicVfx.update(dt, elapsed, controller.position);
      horizonVista.update(
        dt,
        elapsed,
        controller.position,
        tel.speed,
        Boolean(tel.inWater),
        tel.grounded,
        celestial.isNight,
        propsRef.current.timeOfDay === 'golden-hour' || propsRef.current.timeOfDay === 'morning',
        curWeather
      );

      // Update live 3D GPS Waypoint Beacon & Ground Chevrons
      const gpsUpdate = gpsBeacon.update(elapsed, controller.position.x, controller.position.z);
      if (gpsUpdate) {
        if (Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) {
          propsRef.current.onGpsRouteUpdate?.(gpsUpdate);
        }
        if (gpsUpdate.arrived && gpsArrivedIdRef.current !== gpsUpdate.destination.id) {
          gpsArrivedIdRef.current = gpsUpdate.destination.id;
          audio.playClueFound();
          propsRef.current.onGpsArrived?.(gpsUpdate.destination);
        }
      }

      // Smoothly modulate terrain wetness, winter snow cover & wind-swaying foliage shaders
      const targetWet = curWeather === 'stormy' ? 1.0 : curWeather === 'rainy' ? 0.82 : 0.0;
      const targetSnow = Math.min(
        1,
        WORLD_SEASONS[curSeason].snowBaseCover + (curWeather === 'snowy' ? 0.35 : 0)
      );
      const targetWind =
        curWeather === 'stormy' || curWeather === 'sandstorm'
          ? 2.25
          : curWeather === 'windy' || curWeather === 'rainy'
            ? 1.55
            : curWeather === 'cloudy'
              ? 1.05
              : 0.78;
      smoothWetness = THREE.MathUtils.damp(smoothWetness, targetWet, 0.85, dt);
      smoothSnow = THREE.MathUtils.damp(smoothSnow, targetSnow, 0.85, dt);
      smoothWind = THREE.MathUtils.damp(smoothWind, targetWind, 1.4, dt);
      chunkStreamer.setEnvironmentState(curSeason, smoothWind, smoothWetness, smoothSnow, dt);

      // 4. Sandbox Ghost Preview
      const selectedItem = propsRef.current.selectedSandboxItem ?? SANDBOX_BLOCKS[0];
      sandboxMgr.updatePreview(
        Boolean(propsRef.current.sandboxMode && !activeVeh && !mountUpdate),
        controller.position,
        tel.cameraYaw,
        tel.cameraPitch,
        (gx, gz) => sampleContinuousHeight(gx, gz),
        selectedItem,
        propsRef.current.sandboxRotation ?? 0
      );

      // 5. Timed Races
      if (raceMgr.isRunning()) {
        const raceRes = raceMgr.update(dt, elapsed, controller.position, sampleContinuousHeight);
        if (raceRes.checkpointHit) audio.playClueFound();
        if (raceRes.finished) {
          propsRef.current.onRaceStateChange?.(null);
          propsRef.current.onRaceFinished?.(raceRes.finished.course, raceRes.finished.timeSec);
        }
      }

      // 6. Orbital Sun / Moon & Rim Lights Follow Player Seamlessly Across 2.4km
      const activeLightDir = celestial.isNight ? celestial.moonDir : celestial.sunDir;
      const sunOffX = activeLightDir[0] * 78;
      const sunOffY = Math.max(16, activeLightDir[1] * 78);
      const sunOffZ = activeLightDir[2] * 78;
      sun.target.position.set(tel.x, tel.y, tel.z);
      sun.position.set(tel.x + sunOffX, tel.y + sunOffY, tel.z + sunOffZ);
      rim.target.position.set(tel.x, tel.y + 1.2, tel.z);
      rim.position.set(tel.x - sunOffX * 0.35, tel.y + 12, tel.z - sunOffZ * 0.35);

      // 7. Smooth Biome Sky/Fog/Underwater Atmosphere Blending + Celestial Moon Phases & Aurora
      const atmo = resolveContinuousAtmosphere(
        currentBiomeId,
        propsRef.current.timeOfDay,
        curWeather,
        Boolean(tel.underwater)
      );
      bgScratch.set(atmo.skyHex);
      fogScratch.set(atmo.fogHex);
      (scene.background as THREE.Color).lerp(bgScratch, Math.min(1, dt * 2.4));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(fogScratch, Math.min(1, dt * 2.4));
        scene.fog.density = THREE.MathUtils.damp(scene.fog.density, atmo.fogDensity, 3.0, dt);
      }
      sun.intensity = THREE.MathUtils.damp(sun.intensity, atmo.sunIntensity, 3.0, dt);
      hemi.intensity = THREE.MathUtils.damp(hemi.intensity, atmo.hemiIntensity, 3.0, dt);
      const auroraZone =
        currentBiomeId === 'polar' ||
        currentBiomeId === 'mountains' ||
        currentBiomeId === 'fantasy-kingdom' ||
        curSeason === 'winter';
      const auroraStrength =
        auroraZone && !tel.underwater
          ? Math.max(0, celestial.starOpacity * (curWeather === 'stormy' ? 0.25 : 0.95))
          : 0;
      atmosphereSys.update(
        dt,
        elapsed,
        controller.position,
        atmo.skyHex,
        atmo.fogHex,
        celestial.isNight,
        curWeather === 'sandstorm' ? 'windy' : curWeather,
        atmo.particleTint,
        {
          sunDir: celestial.sunDir,
          moonDir: celestial.moonDir,
          starOpacity: celestial.starOpacity,
          moonPhaseIndex: celestial.moonPhase.index,
          auroraIntensity: auroraStrength,
        }
      );

      // 8. Avatar & First-Person Hands Animation (Smooth Blended Transitions, Zero Foot-Sliding!)
      let animId: AvatarAnimationId =
        activeVeh || mountUpdate
          ? 'ride'
          : tel.inWater
            ? tel.diving
              ? 'dive'
              : tel.state === 'float'
                ? 'float'
                : 'swim'
            : tel.state === 'idle'
              ? propsRef.current.avatar.animationPreferences.defaultIdle || 'idle'
              : tel.state;
      // Cancel transient emotes immediately when the player walks/runs/jumps so character NEVER slides!
      if (!activeVeh && !mountUpdate && !tel.inWater && emoteRef.current) {
        if (tel.speed > 0.45 || !tel.grounded) {
          emoteRef.current = null;
          controller.setSitting(false);
        } else if (performance.now() < emoteRef.current.until) {
          animId = emoteRef.current.id;
        } else {
          emoteRef.current = null;
          controller.setSitting(false);
        }
      }

      if (avatarAdapterRef.current) {
        const hideInEnclosedCar = activeVeh && activeVeh.type !== 'speedboat' && activeVeh.type !== 'bicycle' && activeVeh.type !== 'motorcycle';
        avatarAdapterRef.current.setFirstPersonHidden(
          tel.firstPersonBlend > 0.65 || Boolean(hideInEnclosedCar)
        );
        avatarAdapterRef.current.root.position.set(
          tel.x,
          mountUpdate ? tel.y + mountUpdate.seatHeight - 0.55 : activeVeh ? tel.y + 0.45 : tel.y,
          tel.z
        );
        avatarAdapterRef.current.root.rotation.y = tel.yaw;
        avatarAdapterRef.current.updateAnimation(
          animId,
          elapsed,
          dt,
          tel.turnRate,
          tel.speed,
          tel.acceleration ?? 0
        );
      }

      if (fpHandsRef.current) {
        fpHandsRef.current.update(
          animId,
          tel.speed,
          tel.turnRate,
          activeVeh ? 0 : tel.firstPersonBlend,
          elapsed,
          dt
        );
      }

      // 9. AI Pet Companion Follow
      if (petRigRef.current) {
        petRigRef.current.root.visible = propsRef.current.showPet && !tel.underwater;
        if (petRigRef.current.root.visible) {
          const pPos = petPosRef.current;
          const cmd = petCommandRef.current;
          let petMotion: PetMotionId = 'idle';
          const followDist = activeVeh || mountUpdate ? 3.8 : 2.0;
          const tx = tel.x - Math.sin(tel.yaw) * followDist + Math.cos(tel.yaw) * 1.4;
          const tz = tel.z - Math.cos(tel.yaw) * followDist - Math.sin(tel.yaw) * 1.4;
          const dx = tx - pPos.x;
          const dz = tz - pPos.z;
          const dist = Math.hypot(dx, dz);
          if (cmd === 'sit') {
            petMotion = 'sit';
          } else if (cmd === 'sleep') {
            petMotion = 'sleep';
          } else if (dist > 0.7) {
            const spd = dist > 20 ? 30 : dist > 5 ? 14 : 5.5;
            pPos.x += (dx / dist) * Math.min(dist, spd * dt);
            pPos.z += (dz / dist) * Math.min(dist, spd * dt);
            petYawRef.current = Math.atan2(dx, dz);
            petMotion = dist > 5 ? 'run' : 'walk';
          }
          pPos.y = Math.max(0.05, sampleContinuousHeight(pPos.x, pPos.z));
          petRigRef.current.root.position.copy(pPos);
          petRigRef.current.root.rotation.y = petYawRef.current;
          updateSpeciesPetAnimation(petRigRef.current, petMotion, elapsed, dt);
        }
      }

      // 10. Footstep Audio (walk, run, sprint, climb)
      if (
        !activeVeh &&
        !mountUpdate &&
        !tel.inWater &&
        (tel.state === 'walk' ||
          tel.state === 'run' ||
          tel.state === 'sprint' ||
          tel.state === 'climb')
      ) {
        stepAcc += dt;
        const interval =
          tel.state === 'sprint'
            ? 0.24
            : tel.state === 'run'
              ? 0.31
              : tel.state === 'climb'
                ? 0.38
                : 0.48;
        if (stepAcc >= interval) {
          stepAcc = 0;
          audio.playFootstep(tel.state === 'run' || tel.state === 'sprint');
        }
      }

      // 11. Diff-Checked 4Hz Telemetry (Zero Idle React Re-Render Churn!), Nearby Interactables & Landmark Auto-Discovery
      telemetryAcc += dt;
      if (telemetryAcc >= 0.25) {
        const tickStep = telemetryAcc;
        telemetryAcc = 0;
        const isIndoorsNow = Boolean(tel.insideInterior);
        audio.setAmbience(
          tel.underwater ? 'underwater' : biomeDef.audioBiome,
          propsRef.current.weather,
          isIndoorsNow
        );
        audio.tickAmbientLife(tickStep, celestial.isNight, isIndoorsNow);
        const telSig = `${Math.round(tel.x * 5)}|${Math.round(tel.y * 5)}|${Math.round(tel.z * 5)}|${Math.round(tel.cameraYaw * 20)}|${Math.round(tel.speed * 4)}|${tel.state}|${tel.biomeId}|${tel.inWater ? 1 : 0}|${tel.underwater ? 1 : 0}|${tel.insideInterior ?? ''}|${tel.drivingVehicleName ?? ''}|${tel.ridingMountName ?? ''}`;
        if (telSig !== lastTelemetrySig) {
          lastTelemetrySig = telSig;
          propsRef.current.onTelemetry?.(tel);
        }
        if (raceMgr.isRunning()) {
          propsRef.current.onRaceStateChange?.(raceMgr.getState());
        }

        let resolvedNearby: WorldInteractable | null = null;
        if (!activeVeh && !mountUpdate) {
          const nearest = interactionRegRef.current.findNearest(tel.x, tel.y, tel.z);
          if (nearest) {
            resolvedNearby = nearest.interactable;
          } else {
            const nearNpc = ecosystem.findNearestNpc(tel.x, tel.z, 4.4);
            if (nearNpc) {
              resolvedNearby = {
                id: nearNpc.id,
                title: `${nearNpc.name} (${nearNpc.role})`,
                subtitle: nearNpc.statusText,
                actionLabel: 'Talk & Trade',
                kind: 'npc',
                x: nearNpc.x,
                y: nearNpc.y,
                z: nearNpc.z,
                radius: 4.4,
                bodyText: nearNpc.greeting,
              };
            } else {
              const nearMount = ecosystem.findNearestMount(tel.x, tel.z, 4.4);
              if (nearMount) {
                resolvedNearby = {
                  id: `mount-care:${nearMount.id}`,
                  title: `${nearMount.name} (Bond ${nearMount.bond}%)`,
                  subtitle: 'Press F to Ride · Press E to Feed & Bond',
                  actionLabel: 'Feed & Bond (F Ride)',
                  kind: 'landmark',
                  x: nearMount.x,
                  y: nearMount.y,
                  z: nearMount.z,
                  radius: 4.4,
                  bodyText: 'Press E to feed Wheat or Berries and strengthen your riding bond, or press F to mount.',
                };
              }
            }
          }
        }
        const nextId = resolvedNearby?.id ?? null;
        if (nextId !== lastNearbyId) {
          lastNearbyId = nextId;
          nearbyRef.current = resolvedNearby;
          propsRef.current.onNearbyInteractable?.(nearbyRef.current);
        }

        for (let i = 0; i < landmarkMarkers.length; i++) {
          const loc = landmarkMarkers[i];
          if (discoveredSetRef.current.has(loc.id)) continue;
          if (Math.hypot(tel.x - loc.x, tel.z - loc.z) <= loc.discoverRadius) {
            discoveredSetRef.current.add(loc.id);
            audio.playClueFound();
            propsRef.current.onDiscoverLocation?.(loc);
          }
        }

        const creatureFound = ecosystem.checkCreatureDiscovery(controller.position);
        if (creatureFound) {
          audio.playClueFound();
          propsRef.current.onDiscoverCreature?.(creatureFound);
        }
      }

      if (renderer.shadowMap.enabled) {
        const shadowInterval = adaptiveTier >= 2 ? 4 : adaptiveTier === 1 ? 2 : 1;
        renderer.shadowMap.needsUpdate = frameCounter % shadowInterval === 0;
      }
      renderer.render(scene, camera);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg !== lastTickErrMsg) {
          lastTickErrMsg = msg;
          console.error('[ZynoraWorldFoundation3D] Recovered from frame error:', err);
        }
      } finally {
        if (!disposed) {
          if (isSoftwareGl) afterDraw(tick);
          else frameHandle = requestAnimationFrame(tick);
        }
      }
    }

    tick();

    return () => {
      disposed = true;
      window.clearTimeout(readyTimer);
      cancelAnimationFrame(frameHandle);
      window.clearTimeout(frameHandle);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('contextmenu', onContextMenu);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);

      if (document.pointerLockElement === domEl) document.exitPointerLock?.();
      if (fpHandsRef.current) {
        camera.remove(fpHandsRef.current.root);
        fpHandsRef.current.dispose();
      }
      scene.remove(camera);
      audio.dispose();
      atmosphereSys.dispose();
      chunkStreamer.dispose();
      ecosystem.dispose();
      farmMgr.dispose();
      combatVfx.dispose();
      magicVfx.dispose();
      horizonVista.dispose();
      gpsBeacon.dispose();
      gpsBeaconRef.current = null;
      vehicleMgr.clear();
      dynamicEvents.dispose();
      sandboxMgr.dispose();
      raceMgr.stopRace();
      clearColliderDebugMeshes();
      debugWallMat.dispose();
      debugWalkMat.dispose();
      debugCircleMat.dispose();
      scene.remove(colliderDebugGroup);
      avatarAdapterRef.current?.dispose();
      petRigRef.current?.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  // Immediately clear held keys & drag state when paused or when a UI modal opens
  useEffect(() => {
    if (paused || inputBlocked) {
      controllerRef.current?.clearKeys();
      draggingRef.current = false;
      activeTouchIdRef.current = -1;
      if (
        rendererRef.current &&
        document.pointerLockElement === rendererRef.current.domElement
      ) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
    } else {
      // Immediately restore keyboard focus to the 3D world viewport when unpausing / closing modals!
      mountRef.current?.focus({ preventScroll: true });
    }
  }, [paused, inputBlocked]);

  // Reactive updates (GPS Waypoint, Camera, Quality, Avatar, Pet, Audio)
  useEffect(() => {
    const beacon = gpsBeaconRef.current;
    const ctrl = controllerRef.current;
    if (!beacon || !ctrl) return;
    if (!props.activeGpsDestination) {
      gpsArrivedIdRef.current = null;
      beacon.setRoute(null);
      propsRef.current.onGpsRouteUpdate?.(null);
      return;
    }
    gpsArrivedIdRef.current = null;
    const route = computeGpsRoute(ctrl.position.x, ctrl.position.z, props.activeGpsDestination);
    beacon.setRoute(route);
    propsRef.current.onGpsRouteUpdate?.(route);
  }, [props.activeGpsDestination]);

  useEffect(() => {
    controllerRef.current?.applyCameraSettings(cameraSettings);
    if (
      cameraSettings.cameraMode !== 'first-person' &&
      rendererRef.current &&
      document.pointerLockElement === rendererRef.current.domElement
    ) {
      document.exitPointerLock?.();
    }
  }, [cameraSettings]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const sun = sunLightRef.current;
    const scene = sceneRef.current;
    if (scene) scene.environment = reflectionsEnabled ? envTexRef.current : null;
    if (!renderer || !sun || isSoftGlRef.current) return;
    if (quality === 'low') {
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = false;
      sun.castShadow = false;
      chunkStreamerRef.current?.setStreamRadius(1);
    } else if (quality === 'medium' || quality === 'balanced') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      renderer.shadowMap.enabled = shadowsEnabled;
      sun.castShadow = shadowsEnabled;
      chunkStreamerRef.current?.setStreamRadius(2);
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality === 'ultra' ? 1.75 : 1.5));
      renderer.shadowMap.enabled = shadowsEnabled;
      sun.castShadow = shadowsEnabled;
      chunkStreamerRef.current?.setStreamRadius(2);
    }
    renderer.shadowMap.needsUpdate = true;
  }, [quality, shadowsEnabled, reflectionsEnabled, particlesEnabled]);

  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const ctrl = controllerRef.current;
    if (!scene || !ctrl || !avatarAdapterRef.current) return;
    scene.remove(avatarAdapterRef.current.root);
    avatarAdapterRef.current.dispose();
    const nextAdapter = createPlayableCharacterAdapter(avatar);
    nextAdapter.root.position.copy(ctrl.position);
    nextAdapter.root.rotation.y = ctrl.yaw;
    scene.add(nextAdapter.root);
    avatarAdapterRef.current = nextAdapter;
    ctrl.setEyeHeight(nextAdapter.eyeHeight);
    if (camera && fpHandsRef.current) {
      camera.remove(fpHandsRef.current.root);
      fpHandsRef.current.dispose();
      const nextHands = createFirstPersonHandsRig(avatar);
      camera.add(nextHands.root);
      fpHandsRef.current = nextHands;
    }
  }, [avatar]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !petRigRef.current) return;
    scene.remove(petRigRef.current.root);
    petRigRef.current.dispose();
    const nextPet = createPetSpeciesRig(pet);
    nextPet.root.position.copy(petPosRef.current);
    nextPet.root.rotation.y = petYawRef.current;
    nextPet.root.visible = showPet;
    scene.add(nextPet.root);
    petRigRef.current = nextPet;
  }, [pet, showPet]);

  useEffect(() => {
    audioRef.current?.setMuted(audioMuted);
    audioRef.current?.setVolume(audioVolume);
  }, [audioMuted, audioVolume]);

  return (
    <div className={`relative ${className}`}>
      <div
        ref={mountRef}
        tabIndex={0}
        className="w-full h-full cursor-grab active:cursor-grabbing outline-none"
      />
      {colliderDebugHud.enabled && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-lg bg-[#050914]/92 border border-emerald-400/50 text-[11px] font-mono text-emerald-200">
          F7 COLLIDER DEBUG · Blocking:{' '}
          <span className="text-white font-semibold">{colliderDebugHud.blockingId ?? 'Clear'}</span> ·
          Green=Wall Amber=Walkable Cyan=Prop
        </div>
      )}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060A17] p-6 text-center">
          <p className="text-sm text-white">3D WebGL context interrupted — restoring...</p>
        </div>
      )}
    </div>
  );
}));
