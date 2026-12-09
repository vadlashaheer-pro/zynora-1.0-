import type { PetAnimationCommand } from '../data/platformRegistry';

export type WorldEnvironmentPresetId =
  | 'twilight-sanctuary'
  | 'golden-dawn'
  | 'aurora-grove'
  | 'sunset-terrace';

export type WorldLightingMood = 'balanced' | 'bright' | 'cozy' | 'neon';

export type WorldTimeOfDay = 'sunrise' | 'day' | 'sunset' | 'night';

export type WorldCameraMode =
  | 'follow'
  | 'free'
  | 'house'
  | 'garden'
  | 'fountain'
  | 'playground'
  | 'aerial';

export type WorldCatalogId =
  | 'pet-bed'
  | 'lounge-chair'
  | 'garden-bench'
  | 'bouncy-ball'
  | 'star-toy'
  | 'neon-plant'
  | 'blossom-planter'
  | 'glow-lantern'
  | 'agility-hoop'
  | 'coffee-table';

export type WorldInteractiveKind =
  | 'door'
  | 'pet-bed'
  | 'furniture'
  | 'bench'
  | 'ball'
  | 'toy'
  | 'plant'
  | 'fountain';

export interface WorldCatalogItem {
  id: WorldCatalogId;
  name: string;
  category: 'Pet' | 'Furniture' | 'Garden' | 'Play';
  interactiveKind: WorldInteractiveKind;
  radius: number;
  defaultColor: string;
  description: string;
  petReaction: PetAnimationCommand;
}

export interface WorldPlacedItem {
  id: string;
  catalogId: WorldCatalogId;
  label: string;
  x: number;
  z: number;
  rotationY: number;
  colorHex: string;
}

export interface WorldLayoutSnapshot {
  id: string;
  name: string;
  savedAt: string;
  presetId: WorldEnvironmentPresetId;
  houseAccentColor: string;
  lightingMood: WorldLightingMood;
  lightIntensity: number;
  placedItems: WorldPlacedItem[];
}

export interface PersonalWorldState {
  ownerKey: string;
  worldName: string;
  presetId: WorldEnvironmentPresetId;
  houseAccentColor: string;
  lightingMood: WorldLightingMood;
  lightIntensity: number;
  placedItems: WorldPlacedItem[];
  savedLayouts: WorldLayoutSnapshot[];
  updatedAt: string;
}

export interface WorldInteractableTarget {
  id: string;
  label: string;
  kind: WorldInteractiveKind;
  x: number;
  z: number;
  approachRadius: number;
  actionHint: string;
  petReaction: PetAnimationCommand;
  isPlacedItem?: boolean;
}
