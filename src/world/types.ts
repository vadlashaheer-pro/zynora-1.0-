import type * as THREE from 'three';

export type FoundationRegionId =
  | 'central-valley'
  | 'modern-city'
  | 'forest-region'
  | 'village-region'
  | 'fantasy-kingdom'
  | 'island-paradise';

export type LockedFrontierId = 'obsidian-caldera' | 'celestial-spire';

export type RegionAvailabilityStatus = 'playable' | 'coming-soon';

export type FoundationTimeOfDay = 'morning' | 'day' | 'golden-hour' | 'night';
export type FoundationWeatherId =
  | 'sunny'
  | 'cloudy'
  | 'rainy'
  | 'stormy'
  | 'foggy'
  | 'windy'
  | 'snowy'
  | 'sandstorm';
export type FoundationQuality = 'low' | 'medium' | 'balanced' | 'high' | 'ultra';
export type RegionAudioBiome =
  | 'city'
  | 'forest'
  | 'village'
  | 'fantasy'
  | 'island'
  | 'desert'
  | 'polar'
  | 'cave'
  | 'underwater';
export type CameraModeId = 'third-person' | 'first-person';

export interface CameraControlSettings {
  cameraMode: CameraModeId;
  cameraSensitivity: number; // 0.3 .. 2.5 (overall orbit/look responsiveness)
  mouseSensitivity: number; // 0.3 .. 2.5 (mouse delta multiplier)
  cameraDistance: number; // 3.5 .. 14.0 meters (third-person distance)
  fov: number; // 50 .. 95 degrees
  invertVertical: boolean;
}

export const DEFAULT_CAMERA_SETTINGS: CameraControlSettings = {
  cameraMode: 'third-person',
  cameraSensitivity: 1.0,
  mouseSensitivity: 1.0,
  cameraDistance: 6.4,
  fov: 62,
  invertVertical: false,
};

export type WorldInteractionKind =
  | 'enter-interior'
  | 'exit-interior'
  | 'elevator'
  | 'examine'
  | 'read-sign'
  | 'landmark'
  | 'discover-location'
  | 'frontier-gate'
  | 'region-portal'
  | 'bench'
  | 'npc'
  | 'mystery'
  | 'shop'
  | 'vehicle'
  | 'harvest'
  | 'fish'
  | 'race'
  | 'treasure'
  | 'workbench'
  | 'camp'
  | 'farm'
  | 'dine'
  | 'ride'
  | 'museum'
  | 'door'
  | 'chest'
  | 'sit'
  | 'event'
  | 'rest'
  | 'cook'
  | 'cafe'
  | 'garage-service'
  | 'transit'
  | 'office-work'
  | 'read-book'
  | 'property-deed'
  | 'wardrobe'
  | 'delivery-job';

export type VehicleTypeId =
  | 'sports-car'
  | 'supercar'
  | 'suv'
  | 'motorcycle'
  | 'trail-rover'
  | 'bicycle'
  | 'speedboat'
  | 'aircraft'
  | 'helicopter'
  | 'transit-bus'
  | 'cargo-truck';

export interface VehicleSpawnSpec {
  id: string;
  name: string;
  type: VehicleTypeId;
  x: number;
  z: number;
  yaw: number;
  colorHex?: string;
  bodyHex?: string;
  accentHex?: string;
  waterOnly?: boolean;
}

export type ResourceId =
  | 'wood'
  | 'stone'
  | 'glass'
  | 'metal'
  | 'crystal'
  | 'wheat'
  | 'fish'
  | 'coal'
  | 'iron'
  | 'copper'
  | 'gold'
  | 'zynoraCore'
  | 'sand'
  | 'snow'
  | 'berries'
  | 'meat'
  | 'water'
  | 'cookedMeal'
  | 'seeds';

export interface RaceCourseSpec {
  id: string;
  name: string;
  description: string;
  vehicleRecommended?: boolean;
  waterCourse?: boolean;
  xpReward?: number;
  checkpoints: { x: number; z: number; y?: number; yOffset?: number; radius?: number }[];
}

export interface WorldBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  height?: number;
}

export interface WorldCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface WorldInteractable {
  id: string;
  title: string;
  subtitle?: string;
  actionLabel: string;
  kind: WorldInteractionKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  bodyText: string;
  details?: string[];
  locationId?: string;
  targetPosition?: { x: number; y?: number; z: number; yaw?: number };
  targetRegionId?: FoundationRegionId;
  futureRegionId?: FoundationRegionId;
  xpReward?: number;
  // Activity & Vehicle hooks
  vehicleId?: string;
  resourceId?: ResourceId;
  resourceAmount?: number;
  raceCourseId?: string;
  questId?: string;
  treasureId?: string;
  doorId?: string;
  chestId?: string;
  shopId?: string;
  seatPosition?: { x: number; y: number; z: number; yaw: number };
}

export interface RegionLocationMarker {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  x: number;
  z: number;
  discoverRadius: number;
  spawnX: number;
  spawnZ: number;
  hidden?: boolean;
  xpReward: number;
  category: 'settlement' | 'landmark' | 'nature' | 'hidden' | 'city' | 'dungeon' | 'ocean';
}

export interface FoundationRegionMetadata {
  id: FoundationRegionId;
  name: string;
  tagline: string;
  description: string;
  status: RegionAvailabilityStatus;
  unlocked: boolean;
  biomeLabel: string;
  audioBiome: RegionAudioBiome;
  accentHex: string;
  mapCoords: { x: number; y: number }; // 0..100 atlas percentage
  plannedHighlights: string[];
  connectedRegions: FoundationRegionId[];
  spawnPoint: { x: number; z: number; yaw: number };
  playableRadius: number;
  atmosphere: {
    skyHex: string;
    fogHex: string;
    fogDensity: number;
    sunColor: string;
    sunIntensity: number;
    hemiSky: string;
    hemiGround: string;
    nightSkyHex: string;
    nightFogHex: string;
    rainTintHex: string;
  };
}

export interface LockedFrontierMetadata {
  id: LockedFrontierId;
  name: string;
  tagline: string;
  description: string;
  biomeLabel: string;
  accentHex: string;
  mapCoords: { x: number; y: number };
  plannedHighlights: string[];
  unlockHint: string;
}

export interface LoadedRegionInstance {
  id: FoundationRegionId;
  group: THREE.Group;
  interactables: WorldInteractable[];
  locations: RegionLocationMarker[];
  circleColliders: WorldCircleCollider[];
  boxColliders: WorldBoxCollider[];
  vehicleSpawns?: VehicleSpawnSpec[];
  raceCourses?: RaceCourseSpec[];
  sampleHeight: (x: number, z: number, currentY?: number) => number;
  sampleWater?: (x: number, z: number) => {
    isWater: boolean;
    waterLevel: number;
    depth: number;
    inCave: boolean;
  };
  isBlockedWater?: (x: number, z: number) => boolean;
  isInsideInterior?: (x: number, z: number) => boolean;
  defaultTrailName?: string;
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isNight: boolean,
    weather?: FoundationWeatherId
  ) => void;
  triggerAction?: (interactableId: string) => void;
  dispose: () => void;
}

export interface WorldRegionFactory {
  id: FoundationRegionId;
  build: (options: {
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    onProgress?: (stage: string, pct: number) => void;
  }) => LoadedRegionInstance;
}

export type PlayerLocomotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'land'
  | 'climb'
  | 'turn-left'
  | 'turn-right'
  | 'crouch'
  | 'sit'
  | 'swim'
  | 'float'
  | 'dive'
  | 'ride';

export type PlayerMovementMode =
  | 'grounded'
  | 'airborne'
  | 'jumping'
  | 'falling'
  | 'swimming'
  | 'floating'
  | 'diving'
  | 'climbing'
  | 'riding'
  | 'interacting'
  | 'respawning'
  | 'disabled';

export interface MovementDiagnosticEntry {
  timestamp: number;
  mode: PlayerMovementMode;
  reason: string;
  x: number;
  y: number;
  z: number;
  activeKeys: string[];
}

export interface PlayerTelemetry {
  x: number;
  y: number;
  z: number;
  yaw: number;
  cameraYaw: number;
  cameraPitch: number;
  cameraMode: CameraModeId;
  firstPersonBlend: number; // 0 = full third-person, 1 = full first-person
  speed: number;
  acceleration?: number; // signed horizontal accel (m/s^2) for start/stop animation lean
  turnRate: number; // rad/s signed turn speed for banking & turn-in-place anims
  state: PlayerLocomotionState;
  movementMode?: PlayerMovementMode;
  grounded: boolean;
  insideInterior: boolean;
  currentLocationName: string;
  drivingVehicleName?: string | null;
  drivingVehicleType?: VehicleTypeId | null;
  speedKmh?: number;
  vehicleAltitude?: number;
  biomeId?: string;
  biomeName?: string;
  temperatureC?: number;
  inWater?: boolean;
  underwater?: boolean;
  diving?: boolean;
  waterDepth?: number;
  inShelter?: boolean;
  shelterName?: string | null;
  ridingMountName?: string | null;
  crouching?: boolean;
  sitting?: boolean;
  climbing?: boolean;
  slopeAngleDeg?: number;
  verticalVelocity?: number;
  isStuck?: boolean;
  stuckReason?: string | null;
  lastBlockingColliderId?: string | null;
}
