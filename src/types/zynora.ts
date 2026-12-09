import type { PetAnimationCommand } from '../data/platformRegistry';
import type {
  ExplorationGameConfig,
  GameDifficultyId,
  GameGenreId,
  PlatformerGameConfig,
  PuzzleGameConfig,
  RacingGameConfig,
  SimulationGameConfig,
  SportsGameConfig,
  StoryGameConfig,
  StrategyGameConfig,
} from './gameStudio';

export type PetFinishId = 'obsidian-violet' | 'glacier-cyan' | 'cobalt-chrome' | 'midnight-indigo';

export type PetMoodId = 'calm' | 'curious' | 'playful' | 'focused';

export type PetPersonality =
  | 'Visionary Architect'
  | 'Playful Storyteller'
  | 'Quiet Strategist'
  | 'Cosmic Explorer';

export type StudioType = 'image' | 'story' | 'video' | 'shorts' | 'game';

export interface PetMemoryItem {
  id: string;
  summary: string;
  category: 'Preference' | 'Creative Style' | 'Conversation';
  createdAt: string;
}

export interface PetCompanion {
  name: string;
  speciesTitle: string;
  personality: PetPersonality;
  finish: PetFinishId;
  mood: PetMoodId;
  haloEnabled: boolean;
  bondLevel: number;
  bio: string;
  memories: PetMemoryItem[];
}

export interface PetAnimationSignal {
  command: PetAnimationCommand;
  seq: number;
}

export interface UserProfile {
  displayName: string;
  username: string;
  email: string;
  bio: string;
  location: string;
  avatarInitials: string;
  avatarGradient: string;
  followers: number;
  following: number;
  joinedDate: string;
  isAuthenticated: boolean;
}

export interface PostComment {
  id: string;
  authorName: string;
  authorHandle: string;
  text: string;
  timestamp: string;
}

export interface FeedPost {
  id: string;
  authorName: string;
  authorHandle: string;
  authorInitials: string;
  authorAccent: string;
  petName: string;
  title: string;
  caption: string;
  category: '3D Worlds' | 'Visual Art' | 'Interactive Games' | 'Short Films' | 'Story Craft';
  studioOrigin: StudioType;
  mediaUrl?: string;
  visualVariant?: 'aurora' | 'prism' | 'constellation' | 'waveform';
  createdAt: string;
  likes: number;
  likedByMe: boolean;
  bookmarked: boolean;
  comments: PostComment[];
}

export interface CreatorProfile {
  id: string;
  name: string;
  handle: string;
  initials: string;
  accent: string;
  petName: string;
  specialty: string;
  followers: string;
  creationsCount: number;
  following: boolean;
  featuredMedia?: string;
}

export interface ShortItem {
  id: string;
  title: string;
  creatorName: string;
  creatorHandle: string;
  petName: string;
  description: string;
  duration: string;
  category: string;
  mediaUrl?: string;
  visualTheme: 'nebula' | 'horizon' | 'orbital' | 'aurora';
  isUserCreated?: boolean;
  likes: number;
  likedByMe: boolean;
  bookmarked: boolean;
  comments: PostComment[];
}

export interface SavedPlayableGame {
  id: string;
  title: string;
  genre: 'Star Collector' | 'Canyon Runner' | 'Orbital Defense' | string;
  genreId?: GameGenreId;
  tagline: string;
  objective: string;
  playerName: string;
  collectibleName: string;
  hazardName: string;
  accentColor: string;
  secondaryColor: string;
  speed: number;
  hazardRate: number;
  targetScore: number;
  creatorHandle?: string;
  createdAt?: string;
  updatedAt?: string;
  // Phase 2.5 Multi-Architecture Fields
  visualStyle?: string;
  environment?: string;
  characterName?: string;
  difficulty?: GameDifficultyId;
  cameraView?: string;
  controlsSummary?: string;
  coverImage?: string;
  palette?: {
    bgTop: string;
    bgBottom: string;
    primary: string;
    accent: string;
    hazard: string;
  };
  racingConfig?: RacingGameConfig;
  platformerConfig?: PlatformerGameConfig;
  explorationConfig?: ExplorationGameConfig;
  puzzleConfig?: PuzzleGameConfig;
  simulationConfig?: SimulationGameConfig;
  sportsConfig?: SportsGameConfig;
  strategyConfig?: StrategyGameConfig;
  storyConfig?: StoryGameConfig;
}

export interface GameItem {
  id: string;
  title: string;
  creatorHandle: string;
  category: 'Racing' | 'Co-op Worlds' | 'Puzzle' | 'Companion Quests';
  description: string;
  playersActive: string;
  sessionLength: string;
  featured?: boolean;
  mediaUrl?: string;
  visualTheme: 'horizon' | 'orbital' | 'aurora' | 'relic';
  playableSpec: SavedPlayableGame;
}

export interface MarketItem {
  id: string;
  title: string;
  creatorHandle: string;
  category: 'Companion Halo' | 'World Environment' | 'Studio Preset' | 'Audio Pack';
  previewPrice: string;
  editionLabel: string;
  description: string;
  mediaUrl?: string;
  visualTheme: 'relic' | 'aurora' | 'orbital' | 'nebula';
  wishlisted: boolean;
}

export interface StudioDraft {
  id: string;
  studio: StudioType;
  title: string;
  prompt: string;
  style: string;
  coCreatedWithPet: boolean;
  createdAt: string;
}

export interface SavedStory {
  id: string;
  title: string;
  genre: string;
  synopsis: string;
  characters: string[];
  chapters: { heading: string; content: string }[];
  prompt: string;
  createdAt: string;
}

export interface SavedGeneratedImage {
  id: string;
  title: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  imageDataUrl: string;
  provider: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'pet' | 'studio';
  title: string;
  detail: string;
  timestamp: string;
  read: boolean;
  route: string;
}

export interface ToolActivityItem {
  toolName: string;
  ok: boolean;
  summary: string;
}

export interface ChatLatencyMetrics {
  model: string;
  firstTokenMs: number;
  toolExecutionMs: number;
  totalMs: number;
  usedTools: boolean;
}

export interface ChatPreviewCard {
  kind: 'story' | 'game' | 'image';
  id: string;
  title: string;
  subtitle: string;
  imageDataUrl?: string;
}

export interface ConversationMessage {
  id: string;
  sender: 'user' | 'pet';
  text: string;
  timestamp: string;
  streaming?: boolean;
  toolActivities?: ToolActivityItem[];
  metrics?: ChatLatencyMetrics;
  previewCard?: ChatPreviewCard;
}

export interface StudioPrefillState {
  image?: { prompt: string; style: string; aspectRatio: string; seq: number };
  video?: { prompt: string; aspectRatio: string; durationSeconds: number; shotPlan?: string; seq: number };
}

export type GraphicsQualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface UserSettings {
  privacy: {
    publicProfile: boolean;
    allowPetRemixes: boolean;
    showOnlinePresence: boolean;
    indexInExplore: boolean;
  };
  notifications: {
    likesAndComments: boolean;
    newFollowers: boolean;
    companionPrompts: boolean;
    productUpdates: boolean;
  };
  petMemory: {
    rememberCreativePreferences: boolean;
    rememberConversations: boolean;
    shareContextAcrossStudios: boolean;
  };
  graphics?: {
    quality: GraphicsQualityPreset;
    shadows: boolean;
    reflections: boolean;
    particleEffects: boolean;
  };
}
