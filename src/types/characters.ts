export type AvatarCategoryId = 'male' | 'female' | 'fantasy';

export type FantasyArchetypeId =
  | 'elf'
  | 'fairy'
  | 'wizard'
  | 'warrior'
  | 'starborn'
  | 'sylvan'
  | 'aether-kin'
  | 'ancient-guardian'
  | 'crystal-being'
  | 'shadow-walker';

export type SkinRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';

export type AvatarSkinCollectionId =
  | 'royal'
  | 'cyberpunk'
  | 'fantasy'
  | 'warrior'
  | 'streetwear'
  | 'space'
  | 'adventure'
  | 'ancient-kingdom'
  | 'crystal'
  | 'legendary-zynora';

export type AvatarLipStyleId = 'natural' | 'full' | 'sculpted' | 'glossy';
export type AvatarSkinFinishId = 'natural' | 'porcelain' | 'bronze-glow' | 'crystalline' | 'celestial';
export type AvatarGloveStyleId = 'none' | 'fingerless' | 'leather' | 'gauntlets' | 'silk';
export type AvatarMaskStyleId = 'none' | 'cyber-half' | 'masquerade' | 'kitsune' | 'obsidian-visor';
export type AvatarAuraEffectId =
  | 'none'
  | 'starlight'
  | 'cyber-pulse'
  | 'arcane-runes'
  | 'crystal-shards'
  | 'royal-gold'
  | 'shadow-mist';

export type AvatarFabricMaterialId =
  | 'auto'
  | 'cotton'
  | 'denim'
  | 'leather'
  | 'wool'
  | 'silk'
  | 'sportswear'
  | 'armor';

export interface AvatarFaceSliders {
  jawWidth: number; // 0.85 .. 1.18
  eyeSize: number; // 0.82 .. 1.25
  eyeSpacing: number; // 0.85 .. 1.18
  noseLength: number; // 0.82 .. 1.24
  noseWidth?: number; // 0.80 .. 1.25
  lipFullness: number; // 0.78 .. 1.32
  mouthWidth?: number; // 0.84 .. 1.20
  cheekboneHeight?: number; // 0.84 .. 1.20
  chinLength?: number; // 0.85 .. 1.20
  browHeight?: number; // 0.85 .. 1.18
  shoulderWidth: number; // 0.86 .. 1.22
  heightScale: number; // 0.90 .. 1.12
}

export const DEFAULT_FACE_SLIDERS: AvatarFaceSliders = {
  jawWidth: 1.0,
  eyeSize: 1.0,
  eyeSpacing: 1.0,
  noseLength: 1.0,
  noseWidth: 1.0,
  lipFullness: 1.0,
  mouthWidth: 1.0,
  cheekboneHeight: 1.0,
  chinLength: 1.0,
  browHeight: 1.0,
  shoulderWidth: 1.0,
  heightScale: 1.0,
};

export type AvatarFacePresetId =
  | 'classic'
  | 'sculpted'
  | 'soft'
  | 'mystic'
  | 'rugged'
  | 'radiant'
  | 'aristocratic'
  | 'chiseled';

export type AvatarNoseStyleId = 'balanced' | 'refined' | 'aquiline' | 'broad';

export type AvatarFacialHairId =
  | 'none'
  | 'stubble'
  | 'trimmed-beard'
  | 'full-beard'
  | 'goatee'
  | 'mustache';

export type AvatarBaseModelId = 'classic' | 'athletic' | 'compact' | 'tall';

export type AvatarHairStyleId =
  | 'short-fade'
  | 'side-part'
  | 'curly-crop'
  | 'wavy-mid'
  | 'long-swept'
  | 'layered-wave'
  | 'twin-buns'
  | 'spiky-crest'
  | 'long-flow'
  | 'bob-cut'
  | 'curly-volume'
  | 'braided'
  | 'elf-braids'
  | 'arcane-long';

export type AvatarEyeStyleId =
  | 'classic'
  | 'almond'
  | 'bright'
  | 'cyber'
  | 'sharp'
  | 'winged'
  | 'starlight'
  | 'luminous-rune';

export type AvatarEyebrowStyleId = 'natural' | 'arched' | 'bold' | 'expressive' | 'soft-arch';

export type AvatarHairAccessoryId = 'none' | 'headband' | 'star-clip' | 'cyber-pins';

export type AvatarExpressionId =
  | 'neutral'
  | 'smile'
  | 'happy'
  | 'surprised'
  | 'confused'
  | 'sad'
  | 'angry'
  | 'curious'
  | 'focused'
  | 'wink'
  | 'speaking';

export type AvatarTopStyleId =
  | 'tee'
  | 'shirt'
  | 'top'
  | 'hoodie'
  | 'tunic'
  | 'blazer'
  | 'sport-jersey'
  | 'dress'
  | 'arcane-robe'
  | 'runic-armor';

export type AvatarJacketStyleId =
  | 'none'
  | 'bomber'
  | 'tech-coat'
  | 'vest'
  | 'winter-coat'
  | 'royal-mantle';

export type AvatarBottomStyleId =
  | 'trousers'
  | 'joggers'
  | 'shorts'
  | 'pleated'
  | 'skirt'
  | 'robe-hem'
  | 'greaves';

export type AvatarShoeStyleId = 'sneakers' | 'boots' | 'loafers' | 'heels' | 'armored-boots';

export type AvatarHatId =
  | 'none'
  | 'beanie'
  | 'cap'
  | 'headset'
  | 'crown'
  | 'fedora'
  | 'beret'
  | 'sun-hat'
  | 'wizard-spire'
  | 'circlet';

export type AvatarGlassesId = 'none' | 'visor' | 'round' | 'shades' | 'aviator' | 'monocle';

export type AvatarAccessoryId =
  | 'none'
  | 'backpack'
  | 'scarf'
  | 'holo-watch'
  | 'classic-watch'
  | 'silver-chain'
  | 'pendant-chain'
  | 'pearl-necklace'
  | 'cape'
  | 'arcane-staff'
  | 'crystal-wings';

export type AvatarBagId =
  | 'none'
  | 'sling-bag'
  | 'tech-satchel'
  | 'tote-bag'
  | 'adventurer-pack'
  | 'grimoire-pouch'
  | 'jet-pack';

export type AvatarOutfitStyleTag = 'Casual' | 'Formal' | 'Sportswear' | 'Seasonal' | 'Fantasy';

export type AvatarAnimationId =
  | 'idle'
  | 'stand'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'land'
  | 'climb'
  | 'turn'
  | 'turn-left'
  | 'turn-right'
  | 'crouch'
  | 'swim'
  | 'float'
  | 'dive'
  | 'ride'
  | 'sit'
  | 'sleep'
  | 'mine'
  | 'gather'
  | 'build'
  | 'farm'
  | 'wave'
  | 'dance'
  | 'celebrate'
  | 'greet'
  | 'happy'
  | 'talk'
  | 'look-around'
  | 'interact'
  | 'fantasy-cast'
  | 'fantasy-levitate';

export interface AvatarAppearance {
  skinTone: string;
  skinFinish?: AvatarSkinFinishId;
  hairStyle: AvatarHairStyleId;
  hairColor: string;
  eyeColor: string;
  eyeStyle?: AvatarEyeStyleId;
  eyebrowStyle?: AvatarEyebrowStyleId;
  noseStyle?: AvatarNoseStyleId;
  lipStyle?: AvatarLipStyleId;
  lipColor?: string;
  facialHair?: AvatarFacialHairId;
  hairAccessory?: AvatarHairAccessoryId;
  proportionScale?: number;
  faceSliders?: AvatarFaceSliders;
  expression: AvatarExpressionId;
  topStyle: AvatarTopStyleId;
  topColor: string;
  jacketStyle: AvatarJacketStyleId;
  jacketColor: string;
  bottomStyle: AvatarBottomStyleId;
  bottomColor: string;
  shoeStyle: AvatarShoeStyleId;
  shoeColor: string;
  fabricMaterial?: AvatarFabricMaterialId;
  ageTone?: 'youthful' | 'prime' | 'mature';
}

export interface AvatarEquippedItems {
  hat: AvatarHatId;
  glasses: AvatarGlassesId;
  accessory: AvatarAccessoryId;
  bag?: AvatarBagId;
  gloves?: AvatarGloveStyleId;
  mask?: AvatarMaskStyleId;
  auraEffect?: AvatarAuraEffectId;
}

export interface AvatarOutfitPreset {
  id: string;
  name: string;
  category?: AvatarCategoryId;
  styleTag?: AvatarOutfitStyleTag;
  favorite?: boolean;
  equippedSkinId?: string | null;
  appearance: AvatarAppearance;
  equippedItems: AvatarEquippedItems;
  createdAt: string;
}

export interface SavedAvatarSlot {
  id: string;
  name: string;
  category: AvatarCategoryId;
  fantasyType?: FantasyArchetypeId;
  facePreset?: AvatarFacePresetId;
  modelId: AvatarBaseModelId;
  equippedSkinId?: string | null;
  customGlbId?: string;
  customGlbName?: string;
  appearance: AvatarAppearance;
  equippedItems: AvatarEquippedItems;
  createdAt: string;
}

export interface AvatarAnimationPreferences {
  defaultIdle: AvatarAnimationId;
  greetingEmote: AvatarAnimationId;
  showPetBesideAvatar: boolean;
}

export interface UserAvatarProfile {
  avatarId: string;
  userId: string;
  displayName: string;
  category?: AvatarCategoryId;
  fantasyType?: FantasyArchetypeId;
  facePreset?: AvatarFacePresetId;
  modelId: AvatarBaseModelId;
  customGlbId?: string;
  customGlbName?: string;
  appearance: AvatarAppearance;
  equippedItems: AvatarEquippedItems;
  animationPreferences: AvatarAnimationPreferences;
  savedOutfits?: AvatarOutfitPreset[];
  savedCharacters?: SavedAvatarSlot[];
  ownedCosmetics?: string[];
  equippedSkinId?: string | null;
  ownedSkinIds?: string[];
  favoriteSkinIds?: string[];
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// INDEPENDENT AI PET SYSTEM (COMPLETELY SEPARATE FROM USER AVATAR)
// ============================================================================

export type PetCategoryId = 'animals' | 'fantasy' | 'robots';

export type PetSpeciesId =
  // Animals (8 — includes Bird)
  | 'fox'
  | 'cat'
  | 'dog'
  | 'rabbit'
  | 'panda'
  | 'tiger'
  | 'wolf'
  | 'celestial-owl'
  // Fantasy & Original Zynora Creatures (6)
  | 'dragon'
  | 'phoenix'
  | 'lumina-sprite'
  | 'nebula-alien'
  | 'crystal-kitsune'
  | 'zynora-lumifox'
  // Robots (3)
  | 'aether-bot'
  | 'cyber-hound'
  | 'prism-drone';

export type PetCollectionId =
  | 'royal-pets'
  | 'fantasy-pets'
  | 'cyber-pets'
  | 'legendary-pets'
  | 'magical-pets'
  | 'adventure-pets';

export type PetSurfacePatternId =
  | 'solid'
  | 'spotted'
  | 'striped'
  | 'celestial-runes'
  | 'crystalline'
  | 'cyber-circuit';

export type PetAuraEffectId =
  | 'none'
  | 'sparkles'
  | 'fireflies'
  | 'frost-mist'
  | 'cyber-rings'
  | 'royal-glow';

export type PetWorldCommandId = 'follow' | 'sit' | 'play' | 'explore' | 'sleep';

export type PetPersonalityTrait =
  | 'Friendly'
  | 'Funny'
  | 'Curious'
  | 'Intelligent'
  | 'Playful'
  | 'Creative'
  | 'Calm'
  | 'Adventurous';

export type PetSkinPresetId =
  | 'signature'
  | 'crystal'
  | 'galaxy'
  | 'neon'
  | 'ice'
  | 'fire'
  | 'nature'
  | 'golden'
  | 'shadow'
  | 'pastel'
  | 'robotic'
  // Legacy Phase 2 IDs preserved for backward compatibility
  | 'midnight-velvet'
  | 'glacier-frost'
  | 'solar-amber'
  | 'sakura-bloom'
  | 'obsidian-chrome';

export type PetEyeStyleId = 'luminous' | 'round' | 'star' | 'visor';

export type PetOutfitId = 'none' | 'collar' | 'scarf' | 'vest' | 'cape' | 'harness';

export type PetAccessoryId =
  | 'none'
  | 'halo'
  | 'crown'
  | 'explorer-hat'
  | 'star-hat'
  | 'bow'
  | 'visor-goggles'
  | 'cyber-shades'
  | 'crystal-wings'
  | 'star-charm'
  | 'star-aura'
  | 'ember-ring';

export type PetMotionId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'wave'
  | 'happy'
  | 'curious'
  | 'excited'
  | 'playful'
  | 'celebrate'
  | 'sit'
  | 'sleep'
  | 'follow'
  | 'stop'
  | 'think'
  | 'listen'
  | 'talk'
  | 'dance';

export interface PetAppearance {
  skinPreset: PetSkinPresetId;
  surfacePattern?: PetSurfacePatternId;
  auraEffect?: PetAuraEffectId;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  eyeColor: string;
  eyeStyle: PetEyeStyleId;
}

export interface PetEquippedItems {
  outfit: PetOutfitId;
  accessory: PetAccessoryId;
}

export interface PetCosmeticInventoryItem {
  id: string;
  slot: 'skin' | 'outfit' | 'accessory';
  itemKey: string;
  label: string;
  rarity: 'Starter' | 'Unlocked' | 'Explorer Reward' | 'Collector';
  unlocked: boolean;
  unlockRequirement?: string;
}

export interface PetMemorySettings {
  enabled: boolean;
  requireExplicitApproval: boolean;
}

export interface PetAnimationPreferences {
  defaultIdle: PetMotionId;
  greetingMotion: PetMotionId;
}

export interface AiPetProfile {
  petId: string;
  userId: string;
  species: PetSpeciesId;
  modelId: string;
  petName: string;
  personality: PetPersonalityTrait;
  appearance: PetAppearance;
  equippedItems: PetEquippedItems;
  inventory: PetCosmeticInventoryItem[];
  memorySettings: PetMemorySettings;
  animationPreferences?: PetAnimationPreferences;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// INDEPENDENT PRIVATE PET MEMORY RECORD
// ============================================================================

export interface PetMemoryRecord {
  memoryId: string;
  userId: string;
  petId: string;
  content: string;
  category: 'Preference' | 'Creative Style' | 'Personal Note';
  userApproved: boolean;
  createdAt: string;
  updatedAt: string;
}
