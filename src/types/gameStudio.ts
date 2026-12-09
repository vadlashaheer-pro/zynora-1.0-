export type GameGenreId =
  | 'racing'
  | 'platformer'
  | 'exploration'
  | 'puzzle'
  | 'simulation'
  | 'sports'
  | 'strategy'
  | 'story';

export type GameDifficultyId = 'Relaxed' | 'Balanced' | 'Challenging';

export type GameVisualStyleId =
  | 'Neon Cyberpunk'
  | 'Fantasy Watercolor'
  | 'Solar Horizon'
  | 'Retro Arcade'
  | 'Noir Mystery'
  | 'Eco Futurism';

export interface RacingGameConfig {
  trackName: string;
  laps: number;
  maxSpeed: number;
  boostStrength: number;
  rivalCount: number;
  trackTheme: 'neon-city' | 'canyon-highway' | 'orbital-ring';
}

export interface PlatformerGameConfig {
  worldName: string;
  gravity: number;
  jumpPower: number;
  targetStars: number;
  hazardSpeed: number;
  theme: 'sky-islands' | 'cyber-rooftops' | 'crystal-caverns';
}

export interface ExplorationGameConfig {
  realmName: string;
  relicTarget: number;
  shrineTitle: string;
  biome: 'ancient-ruins' | 'bioluminescent-forest' | 'desert-citadel';
  loreClues: string[];
}

export interface PuzzleGameConfig {
  puzzleTitle: string;
  gridSize: number;
  levels: number;
  theme: 'energy-circuit' | 'crystal-beams' | 'cyber-matrix';
}

export interface SimulationGameConfig {
  sanctuaryName: string;
  targetProsperity: number;
  startingCrystals: number;
  biome: 'eco-city' | 'pet-haven' | 'orbital-garden';
}

export interface SportsGameConfig {
  stadiumName: string;
  sportType: 'hover-soccer' | 'star-basketball';
  shotsPerMatch: number;
  targetScore: number;
  windStrength: number;
}

export interface StrategyGameConfig {
  battlefieldName: string;
  totalWaves: number;
  startingEnergy: number;
  baseHealth: number;
  theme: 'prism-citadel' | 'neon-grid';
}

export interface StorySceneChoice {
  label: string;
  nextSceneId: string;
  grantsClue?: string;
  requiresClue?: string;
  moodDelta?: number;
}

export interface StorySceneNode {
  id: string;
  title: string;
  location: string;
  speaker: string;
  narrative: string;
  backdropPalette: [string, string, string];
  isEnding?: boolean;
  endingSuccess?: boolean;
  choices: StorySceneChoice[];
}

export interface StoryGameConfig {
  storySubtitle: string;
  protagonist: string;
  setting: string;
  scenes: StorySceneNode[];
}

export interface AdvancedGameSpec {
  id?: string;
  title: string;
  tagline: string;
  genreId: GameGenreId;
  // Kept for backward compatibility with Phase 1 types/cards
  genre?: 'Star Collector' | 'Canyon Runner' | 'Orbital Defense' | string;
  visualStyle: GameVisualStyleId | string;
  environment: string;
  characterName: string;
  difficulty: GameDifficultyId;
  cameraView: string;
  controlsSummary: string;
  objective: string;
  coverImage?: string;
  palette: {
    bgTop: string;
    bgBottom: string;
    primary: string;
    accent: string;
    hazard: string;
  };
  speed?: number;
  targetScore?: number;
  durationSec?: number;
  racingConfig?: RacingGameConfig;
  platformerConfig?: PlatformerGameConfig;
  explorationConfig?: ExplorationGameConfig;
  puzzleConfig?: PuzzleGameConfig;
  simulationConfig?: SimulationGameConfig;
  sportsConfig?: SportsGameConfig;
  strategyConfig?: StrategyGameConfig;
  storyConfig?: StoryGameConfig;
  createdAt?: string;
  updatedAt?: string;
}
