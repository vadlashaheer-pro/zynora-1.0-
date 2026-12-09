export type WorldRegionId =
  | 'modern-city'
  | 'forest-region'
  | 'village-region'
  | 'fantasy-kingdom'
  | 'island-paradise';

export type WorldWeatherId = 'sunny' | 'cloudy' | 'rain' | 'fog';

export type WorldTimePresetId = 'sunrise' | 'day' | 'sunset' | 'night';

export type WorldQualityId = 'low' | 'balanced' | 'high';

export type BuildCategoryId = 'structures' | 'furniture' | 'outdoor' | 'special';

export type BuildCatalogId =
  // Structures (8)
  | 'wall-modern'
  | 'floor-tile'
  | 'pitched-roof'
  | 'doorway-frame'
  | 'window-wall'
  | 'timber-stairs'
  | 'garden-fence'
  | 'arch-gate'
  // Furniture (7)
  | 'cozy-bed'
  | 'lounge-sofa'
  | 'dining-table'
  | 'accent-chair'
  | 'bookshelf-unit'
  | 'storage-cabinet'
  | 'floor-lamp'
  // Outdoor (7)
  | 'oak-tree'
  | 'pine-tree'
  | 'flower-bed'
  | 'stone-fountain'
  | 'park-bench'
  | 'street-lamp'
  | 'garden-pergola'
  // Special Structures (6)
  | 'castle-tower'
  | 'arcane-spire'
  | 'timber-bridge'
  | 'market-stall'
  | 'windmill-plot'
  | 'community-gazebo';

export interface BuildItemSpec {
  id: BuildCatalogId;
  name: string;
  category: BuildCategoryId;
  description: string;
  defaultColor: string;
  footprintRadius: number;
  defaultScale: number;
  supportsInterior?: boolean;
  unlockKey?: string;
}

export interface PlacedBuildObject {
  id: string;
  catalogId: BuildCatalogId;
  regionId: WorldRegionId;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  scale: number;
  colorHex: string;
}

export interface InteriorStyleConfig {
  wallColor: string;
  floorColor: string;
  lightingTone: 'warm' | 'daylight' | 'aurora';
}

export interface UserBuildingProject {
  id: string;
  userId: string;
  name: string;
  regionId: WorldRegionId;
  objects: PlacedBuildObject[];
  interiorStyle: InteriorStyleConfig;
  // Multiplayer-ready visibility metadata (no fake online users)
  visibility: 'private' | 'friends' | 'neighborhood';
  neighborhoodId?: string;
  createdAt: string;
  updatedAt: string;
}

export type MysteryPuzzleType =
  | 'sequence'
  | 'symbol-match'
  | 'riddle'
  | 'pattern'
  | 'compass';

export interface MysteryClue {
  id: string;
  title: string;
  locationHint: string;
  regionId: WorldRegionId;
  x: number;
  z: number;
  evidenceText: string;
  npcWitnessId?: string;
}

export interface MysteryPuzzle {
  type: MysteryPuzzleType;
  prompt: string;
  hint: string;
  options?: string[];
  symbols?: { id: string; label: string; glyph: string }[];
  correctAnswer: string;
}

export interface MysteryCase {
  id: string;
  title: string;
  regionId: WorldRegionId;
  difficulty: 'Explorer' | 'Detective' | 'Master';
  summary: string;
  setting: string;
  clues: MysteryClue[];
  puzzle: MysteryPuzzle;
  // Secret resolution revealed ONLY after solving
  resolutionStory: string;
  rewardXp: number;
  rewardTitle: string;
  rewardUnlockKey?: string;
  isAiGenerated?: boolean;
  createdAt?: string;
}

export interface UserMysteryProgress {
  userId: string;
  discoveredClues: Record<string, string[]>; // mysteryId -> clueIds[]
  solvedMysteries: string[];
  earnedTitles: string[];
  activeMysteryId: string | null;
  customMysteries: MysteryCase[];
  updatedAt: string;
}

export interface WorldNpcSpec {
  id: string;
  name: string;
  role: string;
  regionId: WorldRegionId;
  x: number;
  z: number;
  patrolRadius: number;
  primaryColor: string;
  accentColor: string;
  skinTone: string;
  greeting: string;
  dialogueLines: string[];
  mysteryId?: string;
  mysteryClueTip?: string;
}

export interface ZynoraRegionSpec {
  id: WorldRegionId;
  name: string;
  subtitle: string;
  description: string;
  center: [number, number];
  spawnPoint: [number, number];
  radius: number;
  accentHex: string;
  skyHex: string;
  fogHex: string;
  groundHex: string;
  mapCoords: { x: number; y: number }; // 0..100 SVG world map percentage
  landmarks: string[];
  audioBiome: 'city' | 'forest' | 'village' | 'fantasy' | 'island';
  xpReward: number;
}
