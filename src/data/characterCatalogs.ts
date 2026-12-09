import type {
  AiPetProfile,
  AvatarAccessoryId,
  AvatarAnimationId,
  AvatarAuraEffectId,
  AvatarBagId,
  AvatarBaseModelId,
  AvatarBottomStyleId,
  AvatarCategoryId,
  AvatarEyebrowStyleId,
  AvatarExpressionId,
  AvatarEyeStyleId,
  AvatarFabricMaterialId,
  AvatarFacePresetId,
  AvatarFacialHairId,
  AvatarGlassesId,
  AvatarGloveStyleId,
  AvatarHairAccessoryId,
  AvatarHairStyleId,
  AvatarHatId,
  AvatarJacketStyleId,
  AvatarLipStyleId,
  AvatarMaskStyleId,
  AvatarNoseStyleId,
  AvatarOutfitStyleTag,
  AvatarShoeStyleId,
  AvatarSkinFinishId,
  AvatarTopStyleId,
  FantasyArchetypeId,
  PetAccessoryId,
  PetAuraEffectId,
  PetCategoryId,
  PetCosmeticInventoryItem,
  PetEyeStyleId,
  PetMotionId,
  PetOutfitId,
  PetPersonalityTrait,
  PetSkinPresetId,
  PetSpeciesId,
  PetSurfacePatternId,
  UserAvatarProfile,
} from '../types/characters';
import { DEFAULT_FACE_SLIDERS } from '../types/characters';
import type { PetSkinPatternType } from '../components/three/petSkinTextures';
import { STARTER_OWNED_SKIN_IDS } from './skinCollections';

// ============================================================================
// PERSONAL AVATAR CATALOGS (MALE, FEMALE & 7 DISTINCT FANTASY SPECIES)
// ============================================================================

export interface AvatarCategorySpec {
  id: AvatarCategoryId;
  name: string;
  title: string;
  tagline: string;
  highlights: string[];
  accentHex: string;
  gradientClass: string;
}

export const AVATAR_CATEGORIES: AvatarCategorySpec[] = [
  {
    id: 'male',
    name: 'Male',
    title: 'Male Characters',
    tagline: 'Structured masculine builds, facial hair, tailored casual, formal, sport & seasonal wardrobes.',
    highlights: ['Face & Facial Hair', 'Short/Wavy/Curly/Long Hair', 'Tailored Apparel & Gear'],
    accentHex: '#38BDF8',
    gradientClass: 'from-[#0C2545] via-[#131C3A] to-[#0B1022]',
  },
  {
    id: 'female',
    name: 'Female',
    title: 'Female Characters',
    tagline: 'Sculpted feminine builds, braided/wavy/curly hairstyles, dresses, skirts, formal & seasonal looks.',
    highlights: ['Sculpted Face & Brows', 'Braids, Waves & Curls', 'Dresses, Skirts & Couture'],
    accentHex: '#F472B6',
    gradientClass: 'from-[#3B123C] via-[#1E1538] to-[#0B1022]',
  },
  {
    id: 'fantasy',
    name: 'Fantasy',
    title: 'Fantasy Characters',
    tagline: '10 original playable fantasy species with custom anatomy, wings, horns, crystals, runes & magical VFX.',
    highlights: ['10 Original Species', 'Wings, Horns & Crystals', 'Arcane Robes & Armor'],
    accentHex: '#A78BFA',
    gradientClass: 'from-[#1F1247] via-[#0F2442] to-[#0B1022]',
  },
];

export interface FantasyArchetypeSpec {
  id: FantasyArchetypeId;
  name: string;
  speciesClass: string;
  tagline: string;
  traits: string;
  skeletonProfile: string;
  defaultSkin: string;
  defaultHair: string;
  defaultHairStyle: AvatarHairStyleId;
  defaultEye: string;
  defaultEyeStyle: AvatarEyeStyleId;
  defaultTopStyle: AvatarTopStyleId;
  defaultTopColor: string;
  defaultJacketStyle: AvatarJacketStyleId;
  defaultJacketColor: string;
  defaultBottomStyle: AvatarBottomStyleId;
  defaultBottomColor: string;
  defaultShoeStyle: AvatarShoeStyleId;
  defaultShoeColor: string;
  accentGlow: string;
  expectedGlbPath: string;
}

export const FANTASY_ARCHETYPES: FantasyArchetypeSpec[] = [
  {
    id: 'elf',
    name: 'Highland Elf',
    speciesClass: 'Elven Kin',
    tagline: 'Elongated pointed ears, gilded crescent circlet, leaf-forged pauldrons & emerald sigil.',
    traits: 'Pointed ears · Crown circlet · Sylvan pauldrons',
    skeletonProfile: 'Tall slender elven humanoid rig',
    defaultSkin: '#F2DAC9',
    defaultHair: '#E2E8F0',
    defaultHairStyle: 'elf-braids',
    defaultEye: '#10B981',
    defaultEyeStyle: 'almond',
    defaultTopStyle: 'tunic',
    defaultTopColor: '#0F3D36',
    defaultJacketStyle: 'royal-mantle',
    defaultJacketColor: '#10B981',
    defaultBottomStyle: 'trousers',
    defaultBottomColor: '#1E293B',
    defaultShoeStyle: 'boots',
    defaultShoeColor: '#452A1D',
    accentGlow: '#34D399',
    expectedGlbPath: '/assets/models/avatars/fantasy_elf.glb',
  },
  {
    id: 'wizard',
    name: 'Arcane Wizard',
    speciesClass: 'Archmage',
    tagline: 'Spired astral hat, flowing arcane robes, orbiting constellation ring & hovering focus crystal.',
    traits: 'Arcane spire hat · Orbiting rune halo · Levitating crystal',
    skeletonProfile: 'Robed caster humanoid rig + floating orbit node',
    defaultSkin: '#E8BC9B',
    defaultHair: '#CBD5E1',
    defaultHairStyle: 'arcane-long',
    defaultEye: '#60A5FA',
    defaultEyeStyle: 'luminous-rune',
    defaultTopStyle: 'arcane-robe',
    defaultTopColor: '#1E1B4B',
    defaultJacketStyle: 'royal-mantle',
    defaultJacketColor: '#4F46E5',
    defaultBottomStyle: 'robe-hem',
    defaultBottomColor: '#17153B',
    defaultShoeStyle: 'boots',
    defaultShoeColor: '#1E243B',
    accentGlow: '#60A5FA',
    expectedGlbPath: '/assets/models/avatars/fantasy_wizard.glb',
  },
  {
    id: 'fairy',
    name: 'Lumina Fairy',
    speciesClass: 'Fae Winged',
    tagline: 'Articulated iridescent crystal butterfly wings, floral luminous wreath & orbiting pollen motes.',
    traits: 'Animated crystal wings · Floral crown · Floating sparkles',
    skeletonProfile: 'Winged fae rig (dual articulated wing pivots)',
    defaultSkin: '#F5D5CB',
    defaultHair: '#EC4899',
    defaultHairStyle: 'layered-wave',
    defaultEye: '#22D3EE',
    defaultEyeStyle: 'starlight',
    defaultTopStyle: 'dress',
    defaultTopColor: '#7C5CFF',
    defaultJacketStyle: 'none',
    defaultJacketColor: '#22D3EE',
    defaultBottomStyle: 'skirt',
    defaultBottomColor: '#4C1D95',
    defaultShoeStyle: 'heels',
    defaultShoeColor: '#F472B6',
    accentGlow: '#F472B6',
    expectedGlbPath: '/assets/models/avatars/fantasy_fairy.glb',
  },
  {
    id: 'starborn',
    name: 'Starborn Celestial',
    speciesClass: 'Magical Humanoid',
    tagline: 'Iridescent nebula skin, floating crystalline halo shards & zero-gravity levitating stride.',
    traits: 'Nebula crystalline skin · Halo shards · Levitating stance',
    skeletonProfile: 'Levitating celestial rig (zero-G hover locomotion)',
    defaultSkin: '#6D6AE8',
    defaultHair: '#22D3EE',
    defaultHairStyle: 'arcane-long',
    defaultEye: '#FEF08A',
    defaultEyeStyle: 'starlight',
    defaultTopStyle: 'arcane-robe',
    defaultTopColor: '#1E1B4B',
    defaultJacketStyle: 'royal-mantle',
    defaultJacketColor: '#22D3EE',
    defaultBottomStyle: 'robe-hem',
    defaultBottomColor: '#0F172A',
    defaultShoeStyle: 'boots',
    defaultShoeColor: '#22D3EE',
    accentGlow: '#22D3EE',
    expectedGlbPath: '/assets/models/avatars/fantasy_starborn.glb',
  },
  {
    id: 'warrior',
    name: 'Astral Warrior',
    speciesClass: 'Fantasy Knight',
    tagline: 'Forged plate pauldrons, runic chest cuirass, horned helm crest & runic greatsword on back.',
    traits: 'Forged plate armor · Horned crest · Back greatsword',
    skeletonProfile: 'Heavy armored vanguard humanoid rig',
    defaultSkin: '#D49A74',
    defaultHair: '#1B1D26',
    defaultHairStyle: 'spiky-crest',
    defaultEye: '#F59E0B',
    defaultEyeStyle: 'sharp',
    defaultTopStyle: 'runic-armor',
    defaultTopColor: '#334155',
    defaultJacketStyle: 'royal-mantle',
    defaultJacketColor: '#B45309',
    defaultBottomStyle: 'greaves',
    defaultBottomColor: '#1E243B',
    defaultShoeStyle: 'armored-boots',
    defaultShoeColor: '#475569',
    accentGlow: '#F59E0B',
    expectedGlbPath: '/assets/models/avatars/fantasy_warrior.glb',
  },
  {
    id: 'sylvan',
    name: 'Sylvan Guardian',
    speciesClass: 'Mythical Humanoid',
    tagline: 'Branching stag antler crown, living bark shoulders, mossy tunic & orbiting forest fireflies.',
    traits: 'Antler crown · Living bark armor · Orbiting fireflies',
    skeletonProfile: 'Mythical forest spirit humanoid rig + firefly orbit',
    defaultSkin: '#8FB996',
    defaultHair: '#14532D',
    defaultHairStyle: 'wavy-mid',
    defaultEye: '#FDE047',
    defaultEyeStyle: 'luminous-rune',
    defaultTopStyle: 'tunic',
    defaultTopColor: '#14532D',
    defaultJacketStyle: 'vest',
    defaultJacketColor: '#78350F',
    defaultBottomStyle: 'trousers',
    defaultBottomColor: '#1C2E24',
    defaultShoeStyle: 'boots',
    defaultShoeColor: '#5C3D2E',
    accentGlow: '#A3E635',
    expectedGlbPath: '/assets/models/avatars/fantasy_sylvan.glb',
  },
  {
    id: 'aether-kin',
    name: 'Zynora Aether-Kin',
    speciesClass: 'Original Zynora Species',
    tagline: 'Original Zynora prism-born humanoid with floating diamond-shard wings, twin rune crest & energy veins.',
    traits: 'Floating prism wings · Twin energy crest · Aether aura',
    skeletonProfile: 'Original Zynora Aether-Kin hover & prism-wing rig',
    defaultSkin: '#B8D4F4',
    defaultHair: '#7C5CFF',
    defaultHairStyle: 'elf-braids',
    defaultEye: '#22D3EE',
    defaultEyeStyle: 'luminous-rune',
    defaultTopStyle: 'runic-armor',
    defaultTopColor: '#1B1E3D',
    defaultJacketStyle: 'royal-mantle',
    defaultJacketColor: '#7C5CFF',
    defaultBottomStyle: 'greaves',
    defaultBottomColor: '#10152B',
    defaultShoeStyle: 'armored-boots',
    defaultShoeColor: '#22D3EE',
    accentGlow: '#38BDF8',
    expectedGlbPath: '/assets/models/avatars/fantasy_aether_kin.glb',
  },
  {
    id: 'ancient-guardian',
    name: 'Ancient Guardian',
    speciesClass: 'Forged Relic Sentinel',
    tagline: 'Monumental stone-and-gold temple sentinel with carved obsidian shoulders, glowing rune core & gilded crest.',
    traits: 'Carved stone shoulders · Golden sun-rune core · Gilded crest',
    skeletonProfile: 'Heavy temple guardian rig with radiant core plates',
    defaultSkin: '#7E8796',
    defaultHair: '#F59E0B',
    defaultHairStyle: 'short-fade',
    defaultEye: '#FBBF24',
    defaultEyeStyle: 'luminous-rune',
    defaultTopStyle: 'runic-armor',
    defaultTopColor: '#272936',
    defaultJacketStyle: 'royal-mantle',
    defaultJacketColor: '#D97706',
    defaultBottomStyle: 'greaves',
    defaultBottomColor: '#1F2433',
    defaultShoeStyle: 'armored-boots',
    defaultShoeColor: '#92400E',
    accentGlow: '#F59E0B',
    expectedGlbPath: '/assets/models/avatars/fantasy_ancient_guardian.glb',
  },
  {
    id: 'crystal-being',
    name: 'Crystal Being',
    speciesClass: 'Prismatic Geode Entity',
    tagline: 'Refractive translucent crystal humanoid with faceted quartz crown, prism shoulder shards & iridescent glow.',
    traits: 'Faceted crystal crown · Prism shoulder shards · Refractive skin',
    skeletonProfile: 'Prismatic crystal humanoid rig with orbiting mineral shards',
    defaultSkin: '#A5F3FC',
    defaultHair: '#38BDF8',
    defaultHairStyle: 'spiky-crest',
    defaultEye: '#E879F9',
    defaultEyeStyle: 'starlight',
    defaultTopStyle: 'runic-armor',
    defaultTopColor: '#0E7490',
    defaultJacketStyle: 'none',
    defaultJacketColor: '#38BDF8',
    defaultBottomStyle: 'greaves',
    defaultBottomColor: '#164E63',
    defaultShoeStyle: 'armored-boots',
    defaultShoeColor: '#22D3EE',
    accentGlow: '#22D3EE',
    expectedGlbPath: '/assets/models/avatars/fantasy_crystal_being.glb',
  },
  {
    id: 'shadow-walker',
    name: 'Shadow Walker',
    speciesClass: 'Umbral Rift Nomad',
    tagline: 'Stealthy void-touched wanderer with smoked obsidian horns, twin drifting ember ribbons & violet eyes.',
    traits: 'Obsidian curved horns · Shadow drift wisps · Umbral gaze',
    skeletonProfile: 'Agile shadow-step nomad rig with void tendrils',
    defaultSkin: '#3F3A56',
    defaultHair: '#11131F',
    defaultHairStyle: 'long-swept',
    defaultEye: '#C084FC',
    defaultEyeStyle: 'cyber',
    defaultTopStyle: 'tunic',
    defaultTopColor: '#131120',
    defaultJacketStyle: 'tech-coat',
    defaultJacketColor: '#1E1638',
    defaultBottomStyle: 'trousers',
    defaultBottomColor: '#0F0D1A',
    defaultShoeStyle: 'boots',
    defaultShoeColor: '#181426',
    accentGlow: '#A855F7',
    expectedGlbPath: '/assets/models/avatars/fantasy_shadow_walker.glb',
  },
];

export const AVATAR_LIP_STYLES: { id: AvatarLipStyleId; name: string }[] = [
  { id: 'natural', name: 'Natural' },
  { id: 'full', name: 'Full Soft' },
  { id: 'sculpted', name: 'Sculpted' },
  { id: 'glossy', name: 'Studio Gloss' },
];

export const AVATAR_LIP_COLORS: { hex: string; label: string }[] = [
  { hex: '#C4796B', label: 'Natural Rose' },
  { hex: '#A85D53', label: 'Terracotta' },
  { hex: '#D95D78', label: 'Berry Pink' },
  { hex: '#B91C1C', label: 'Crimson' },
  { hex: '#7E22CE', label: 'Plum Violet' },
  { hex: '#38BDF8', label: 'Frost Cyan' },
];

export const AVATAR_SKIN_FINISHES: { id: AvatarSkinFinishId; name: string; subtitle: string }[] = [
  { id: 'natural', name: 'Natural', subtitle: 'Lifelike soft skin sheen' },
  { id: 'porcelain', name: 'Porcelain', subtitle: 'Smooth refined satin finish' },
  { id: 'bronze-glow', name: 'Bronze Glow', subtitle: 'Warm studio specular sheen' },
  { id: 'crystalline', name: 'Crystalline', subtitle: 'Refractive prism fantasy sheen' },
  { id: 'celestial', name: 'Celestial', subtitle: 'Iridescent starlight glow' },
];

export const AVATAR_GLOVES: { id: AvatarGloveStyleId; name: string }[] = [
  { id: 'none', name: 'Bare Hands' },
  { id: 'fingerless', name: 'Street Fingerless' },
  { id: 'leather', name: 'Tactical Leather' },
  { id: 'gauntlets', name: 'Armored Gauntlets' },
  { id: 'silk', name: 'Royal Silk Gloves' },
];

export const AVATAR_MASKS: { id: AvatarMaskStyleId; name: string }[] = [
  { id: 'none', name: 'No Mask' },
  { id: 'cyber-half', name: 'Cyber Respirator' },
  { id: 'masquerade', name: 'Gilded Masquerade' },
  { id: 'kitsune', name: 'Kitsune Half-Mask' },
  { id: 'obsidian-visor', name: 'Obsidian Visor' },
];

export const AVATAR_AURA_EFFECTS: { id: AvatarAuraEffectId; name: string; colorHex: string }[] = [
  { id: 'none', name: 'None', colorHex: '#64748B' },
  { id: 'starlight', name: 'Starlight Orbit', colorHex: '#60A5FA' },
  { id: 'cyber-pulse', name: 'Cyber Pulse Ring', colorHex: '#22D3EE' },
  { id: 'arcane-runes', name: 'Arcane Sigils', colorHex: '#A855F7' },
  { id: 'crystal-shards', name: 'Prism Shards', colorHex: '#38BDF8' },
  { id: 'royal-gold', name: 'Royal Gold Sparks', colorHex: '#F59E0B' },
  { id: 'shadow-mist', name: 'Umbral Wisps', colorHex: '#7C3AED' },
];

export const AVATAR_FACE_PRESETS: {
  id: AvatarFacePresetId;
  name: string;
  categories: AvatarCategoryId[];
}[] = [
  { id: 'classic', name: 'Classic Balanced', categories: ['male', 'female', 'fantasy'] },
  { id: 'sculpted', name: 'Sculpted Jaw', categories: ['male', 'female', 'fantasy'] },
  { id: 'rugged', name: 'Strong Angular', categories: ['male', 'fantasy'] },
  { id: 'chiseled', name: 'Chiseled Editorial', categories: ['male', 'female', 'fantasy'] },
  { id: 'soft', name: 'Soft Warm', categories: ['female', 'male', 'fantasy'] },
  { id: 'radiant', name: 'Radiant Oval', categories: ['female', 'fantasy'] },
  { id: 'aristocratic', name: 'High Cheekbone', categories: ['female', 'male', 'fantasy'] },
  { id: 'mystic', name: 'Mystic Ethereal', categories: ['fantasy', 'female', 'male'] },
];

export const AVATAR_FABRIC_MATERIALS: {
  id: AvatarFabricMaterialId;
  name: string;
  subtitle: string;
}[] = [
  { id: 'auto', name: 'Garment Native', subtitle: 'Matches each clothing item' },
  { id: 'cotton', name: 'Woven Cotton', subtitle: 'Soft breathable twill weave' },
  { id: 'denim', name: 'Raw Denim', subtitle: 'Diagonal twill + contrast seams' },
  { id: 'leather', name: 'Full-Grain Leather', subtitle: 'Pebbled satin sheen' },
  { id: 'wool', name: 'Brushed Wool', subtitle: 'Warm matte knit texture' },
  { id: 'silk', name: 'Atelier Silk', subtitle: 'Luminous anisotropic drape' },
  { id: 'sportswear', name: 'Tech Mesh', subtitle: 'Athletic micro-knit finish' },
  { id: 'armor', name: 'Forged Plate', subtitle: 'Brushed metallic armor weave' },
];

export const AVATAR_NOSE_STYLES: { id: AvatarNoseStyleId; name: string }[] = [
  { id: 'balanced', name: 'Balanced' },
  { id: 'refined', name: 'Refined' },
  { id: 'aquiline', name: 'Aquiline' },
  { id: 'broad', name: 'Strong Broad' },
];

export const AVATAR_FACIAL_HAIR_STYLES: { id: AvatarFacialHairId; name: string }[] = [
  { id: 'none', name: 'Clean Shaven' },
  { id: 'stubble', name: 'Light Stubble' },
  { id: 'trimmed-beard', name: 'Trimmed Beard' },
  { id: 'full-beard', name: 'Full Beard' },
  { id: 'goatee', name: 'Goatee' },
  { id: 'mustache', name: 'Classic Mustache' },
];

export const AVATAR_BASE_MODELS: {
  id: AvatarBaseModelId;
  name: string;
  description: string;
  heightScale: number;
  shoulderScale: number;
  torsoScale: number;
}[] = [
  {
    id: 'classic',
    name: 'Classic Explorer',
    description: 'Balanced contemporary proportions',
    heightScale: 1.0,
    shoulderScale: 1.0,
    torsoScale: 1.0,
  },
  {
    id: 'athletic',
    name: 'Athletic Vanguard',
    description: 'Broader shoulders and poised stance',
    heightScale: 1.04,
    shoulderScale: 1.14,
    torsoScale: 1.08,
  },
  {
    id: 'compact',
    name: 'Agile Creator',
    description: 'Compact, expressive stylized build',
    heightScale: 0.93,
    shoulderScale: 0.94,
    torsoScale: 0.95,
  },
  {
    id: 'tall',
    name: 'Tall Editorial',
    description: 'Tall, slender silhouette',
    heightScale: 1.08,
    shoulderScale: 0.98,
    torsoScale: 0.96,
  },
];

export const AVATAR_SKIN_TONES = [
  { hex: '#F6DFCE', label: 'Alabaster Ivory' },
  { hex: '#F0CBB0', label: 'Warm Fair' },
  { hex: '#E4B492', label: 'Warm Sand' },
  { hex: '#D49E76', label: 'Sunlit Olive' },
  { hex: '#C2825A', label: 'Golden Honey' },
  { hex: '#A56744', label: 'Rich Caramel' },
  { hex: '#7F4A2E', label: 'Deep Chestnut' },
  { hex: '#522E1D', label: 'Mahogany Espresso' },
  { hex: '#B8D4F4', label: 'Aether Frost' },
  { hex: '#8FB996', label: 'Sylvan Moss' },
  { hex: '#6D6AE8', label: 'Starborn Indigo' },
];

export interface AvatarHairStyleSpec {
  id: AvatarHairStyleId;
  name: string;
  textureTag: 'Short' | 'Medium' | 'Long' | 'Curly' | 'Wavy' | 'Braided' | 'Fantasy';
  categories: AvatarCategoryId[];
}

export const AVATAR_HAIR_STYLES: AvatarHairStyleSpec[] = [
  { id: 'short-fade', name: 'Modern Fade', textureTag: 'Short', categories: ['male', 'female', 'fantasy'] },
  { id: 'side-part', name: 'Tailored Side Part', textureTag: 'Short', categories: ['male', 'fantasy'] },
  { id: 'curly-crop', name: 'Curly Crop', textureTag: 'Curly', categories: ['male', 'female', 'fantasy'] },
  { id: 'wavy-mid', name: 'Wavy Mid-Length', textureTag: 'Wavy', categories: ['male', 'female', 'fantasy'] },
  { id: 'long-swept', name: 'Long Swept Back', textureTag: 'Long', categories: ['male', 'fantasy'] },
  { id: 'spiky-crest', name: 'Kinetic Crest', textureTag: 'Short', categories: ['male', 'fantasy'] },
  { id: 'bob-cut', name: 'Sleek Short Bob', textureTag: 'Short', categories: ['female', 'fantasy'] },
  { id: 'layered-wave', name: 'Layered Wave', textureTag: 'Wavy', categories: ['female', 'male', 'fantasy'] },
  { id: 'curly-volume', name: 'Curly Volume', textureTag: 'Curly', categories: ['female', 'fantasy'] },
  { id: 'braided', name: 'Crown Braids', textureTag: 'Braided', categories: ['female', 'fantasy'] },
  { id: 'twin-buns', name: 'Orbit Buns', textureTag: 'Medium', categories: ['female', 'fantasy'] },
  { id: 'long-flow', name: 'Long Cascade', textureTag: 'Long', categories: ['female', 'fantasy'] },
  { id: 'elf-braids', name: 'Elven Silver Braids', textureTag: 'Fantasy', categories: ['fantasy', 'female'] },
  { id: 'arcane-long', name: 'Arcane Flowing Mane', textureTag: 'Fantasy', categories: ['fantasy', 'male', 'female'] },
];

export const AVATAR_HAIR_ACCESSORIES: { id: AvatarHairAccessoryId; name: string }[] = [
  { id: 'none', name: 'None' },
  { id: 'headband', name: 'Luminous Headband' },
  { id: 'star-clip', name: 'Starlight Clip' },
  { id: 'cyber-pins', name: 'Studio Hair Pins' },
];

export const AVATAR_EYE_STYLES: {
  id: AvatarEyeStyleId;
  name: string;
  categories: AvatarCategoryId[];
}[] = [
  { id: 'classic', name: 'Classic Round', categories: ['male', 'female', 'fantasy'] },
  { id: 'almond', name: 'Sleek Almond', categories: ['male', 'female', 'fantasy'] },
  { id: 'sharp', name: 'Defined Sharp', categories: ['male', 'fantasy'] },
  { id: 'bright', name: 'Bright Expressive', categories: ['female', 'male', 'fantasy'] },
  { id: 'winged', name: 'Winged Liner', categories: ['female', 'fantasy'] },
  { id: 'starlight', name: 'Starlight Glow', categories: ['fantasy', 'female'] },
  { id: 'luminous-rune', name: 'Arcane Rune Iris', categories: ['fantasy'] },
  { id: 'cyber', name: 'Luminous Ring', categories: ['male', 'female', 'fantasy'] },
];

export const AVATAR_EYEBROW_STYLES: { id: AvatarEyebrowStyleId; name: string }[] = [
  { id: 'natural', name: 'Natural' },
  { id: 'bold', name: 'Bold Defined' },
  { id: 'arched', name: 'Sculpted Arch' },
  { id: 'soft-arch', name: 'Soft Tapered' },
  { id: 'expressive', name: 'Expressive' },
];

export const AVATAR_HAIR_COLORS = [
  { hex: '#1B1D26', label: 'Midnight Black' },
  { hex: '#3B281E', label: 'Dark Espresso' },
  { hex: '#6B442A', label: 'Warm Chestnut' },
  { hex: '#A47148', label: 'Honey Caramel' },
  { hex: '#D9B675', label: 'Champagne Blonde' },
  { hex: '#B84438', label: 'Auburn Copper' },
  { hex: '#E2E8F0', label: 'Silver Frost' },
  { hex: '#7C5CFF', label: 'Arcane Violet' },
  { hex: '#22D3EE', label: 'Glacier Cyan' },
  { hex: '#EC4899', label: 'Lumina Rose' },
  { hex: '#14532D', label: 'Sylvan Emerald' },
];

export const AVATAR_EYE_COLORS = [
  { hex: '#5B3A24', label: 'Deep Espresso' },
  { hex: '#855228', label: 'Amber Hazel' },
  { hex: '#3B78B8', label: 'Ocean Blue' },
  { hex: '#2E7D5B', label: 'Forest Green' },
  { hex: '#5E7287', label: 'Storm Grey' },
  { hex: '#22D3EE', label: 'Aether Cyan' },
  { hex: '#8B5CF6', label: 'Mystic Violet' },
  { hex: '#E69A28', label: 'Solar Gold' },
  { hex: '#EC4899', label: 'Fae Rose' },
];

export const AVATAR_EXPRESSIONS: { id: AvatarExpressionId; name: string }[] = [
  { id: 'neutral', name: 'Neutral' },
  { id: 'smile', name: 'Soft Smile' },
  { id: 'happy', name: 'Happy' },
  { id: 'surprised', name: 'Surprised' },
  { id: 'confused', name: 'Confused' },
  { id: 'curious', name: 'Curious' },
  { id: 'focused', name: 'Focused' },
  { id: 'sad', name: 'Sad' },
  { id: 'angry', name: 'Angry' },
  { id: 'wink', name: 'Wink' },
  { id: 'speaking', name: 'Speaking' },
];

export interface WardrobeItemSpec<T extends string> {
  id: T;
  name: string;
  styleTag: AvatarOutfitStyleTag;
  categories: AvatarCategoryId[];
  unlockKey?: string;
  unlockHint?: string;
}

export const AVATAR_TOP_STYLES: WardrobeItemSpec<AvatarTopStyleId>[] = [
  { id: 'tee', name: 'Crewneck T-Shirt', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'shirt', name: 'Tailored Button Shirt', styleTag: 'Formal', categories: ['male', 'female', 'fantasy'] },
  { id: 'top', name: 'Sculpted Studio Top', styleTag: 'Casual', categories: ['female', 'fantasy'] },
  { id: 'hoodie', name: 'Pullover Hoodie', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'sport-jersey', name: 'Athletic Performance Top', styleTag: 'Sportswear', categories: ['male', 'female', 'fantasy'] },
  { id: 'blazer', name: 'Formal Tailored Blazer', styleTag: 'Formal', categories: ['male', 'female', 'fantasy'] },
  { id: 'dress', name: 'Flared Studio Dress', styleTag: 'Formal', categories: ['female', 'fantasy'] },
  { id: 'tunic', name: 'Wayfarer Tunic', styleTag: 'Fantasy', categories: ['fantasy', 'male', 'female'] },
  { id: 'arcane-robe', name: 'Arcane Runic Robe', styleTag: 'Fantasy', categories: ['fantasy'] },
  { id: 'runic-armor', name: 'Forged Plate Cuirass', styleTag: 'Fantasy', categories: ['fantasy'] },
];

export const AVATAR_JACKET_STYLES: WardrobeItemSpec<AvatarJacketStyleId>[] = [
  { id: 'none', name: 'No Outerwear', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'bomber', name: 'Varsity Bomber', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'vest', name: 'Athletic Utility Vest', styleTag: 'Sportswear', categories: ['male', 'female', 'fantasy'] },
  { id: 'tech-coat', name: 'Tailored Trench Coat', styleTag: 'Formal', categories: ['male', 'female', 'fantasy'] },
  { id: 'winter-coat', name: 'Seasonal Parka Coat', styleTag: 'Seasonal', categories: ['male', 'female', 'fantasy'] },
  { id: 'royal-mantle', name: 'Fantasy Shoulder Mantle', styleTag: 'Fantasy', categories: ['fantasy'] },
];

export const AVATAR_BOTTOM_STYLES: WardrobeItemSpec<AvatarBottomStyleId>[] = [
  { id: 'trousers', name: 'Tailored Trousers', styleTag: 'Formal', categories: ['male', 'female', 'fantasy'] },
  { id: 'joggers', name: 'Athletic Joggers', styleTag: 'Sportswear', categories: ['male', 'female', 'fantasy'] },
  { id: 'shorts', name: 'Summer Shorts', styleTag: 'Seasonal', categories: ['male', 'female', 'fantasy'] },
  { id: 'pleated', name: 'Pleated Skirt', styleTag: 'Casual', categories: ['female', 'fantasy'] },
  { id: 'skirt', name: 'Flowing Midi Skirt', styleTag: 'Formal', categories: ['female', 'fantasy'] },
  { id: 'robe-hem', name: 'Layered Robe Skirt', styleTag: 'Fantasy', categories: ['fantasy'] },
  { id: 'greaves', name: 'Armored Greaves', styleTag: 'Fantasy', categories: ['fantasy'] },
];

export const AVATAR_SHOE_STYLES: WardrobeItemSpec<AvatarShoeStyleId>[] = [
  { id: 'sneakers', name: 'Sport Sneakers', styleTag: 'Sportswear', categories: ['male', 'female', 'fantasy'] },
  { id: 'loafers', name: 'Formal Dress Loafers', styleTag: 'Formal', categories: ['male', 'female', 'fantasy'] },
  { id: 'boots', name: 'Explorer Boots', styleTag: 'Seasonal', categories: ['male', 'female', 'fantasy'] },
  { id: 'heels', name: 'Sculpted Heels', styleTag: 'Formal', categories: ['female', 'fantasy'] },
  { id: 'armored-boots', name: 'Runic Sabatons', styleTag: 'Fantasy', categories: ['fantasy'] },
];

export const AVATAR_HATS: WardrobeItemSpec<AvatarHatId>[] = [
  { id: 'none', name: 'None', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'cap', name: 'Athletic Cap', styleTag: 'Sportswear', categories: ['male', 'female', 'fantasy'] },
  { id: 'beanie', name: 'Winter Knit Beanie', styleTag: 'Seasonal', categories: ['male', 'female', 'fantasy'] },
  { id: 'fedora', name: 'Tailored Fedora', styleTag: 'Formal', categories: ['male', 'female', 'fantasy'] },
  { id: 'beret', name: 'Atelier Beret', styleTag: 'Casual', categories: ['female', 'fantasy'] },
  { id: 'sun-hat', name: 'Summer Sun Hat', styleTag: 'Seasonal', categories: ['female', 'fantasy'] },
  { id: 'headset', name: 'Creator Headset', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'circlet', name: 'Elven Circlet', styleTag: 'Fantasy', categories: ['fantasy', 'female', 'male'] },
  { id: 'wizard-spire', name: 'Arcane Wizard Hat', styleTag: 'Fantasy', categories: ['fantasy'] },
  { id: 'crown', name: 'Starlight Crown', styleTag: 'Fantasy', categories: ['male', 'female', 'fantasy'], unlockKey: 'avatar:hat:crown', unlockHint: 'Explore hidden locations in Zynora World' },
];

export const AVATAR_GLASSES: WardrobeItemSpec<AvatarGlassesId>[] = [
  { id: 'none', name: 'None', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'round', name: 'Titanium Round', styleTag: 'Formal', categories: ['male', 'female', 'fantasy'] },
  { id: 'shades', name: 'Midnight Shades', styleTag: 'Seasonal', categories: ['male', 'female', 'fantasy'] },
  { id: 'aviator', name: 'Classic Aviators', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'visor', name: 'Aether Visor', styleTag: 'Sportswear', categories: ['male', 'female', 'fantasy'] },
  { id: 'monocle', name: 'Arcane Monocle', styleTag: 'Fantasy', categories: ['fantasy', 'male', 'female'] },
];

export const AVATAR_ACCESSORIES: WardrobeItemSpec<AvatarAccessoryId>[] = [
  { id: 'none', name: 'None', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'classic-watch', name: 'Chronograph Watch', styleTag: 'Formal', categories: ['male', 'female', 'fantasy'] },
  { id: 'holo-watch', name: 'Smart Sport Watch', styleTag: 'Sportswear', categories: ['male', 'female', 'fantasy'] },
  { id: 'silver-chain', name: 'Silver Link Chain', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'pendant-chain', name: 'Lumina Pendant', styleTag: 'Formal', categories: ['female', 'male', 'fantasy'] },
  { id: 'pearl-necklace', name: 'Pearl Collar', styleTag: 'Formal', categories: ['female', 'fantasy'] },
  { id: 'scarf', name: 'Winter Cashmere Scarf', styleTag: 'Seasonal', categories: ['male', 'female', 'fantasy'] },
  { id: 'backpack', name: 'Daypack', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'arcane-staff', name: 'Arcane Crystal Staff', styleTag: 'Fantasy', categories: ['fantasy'] },
  { id: 'crystal-wings', name: 'Prism Wing Mantle', styleTag: 'Fantasy', categories: ['fantasy'] },
  { id: 'cape', name: 'Royal Cloak', styleTag: 'Fantasy', categories: ['male', 'female', 'fantasy'], unlockKey: 'avatar:acc:cape', unlockHint: 'Discover Central Valley landmarks' },
];

export const AVATAR_BAGS: WardrobeItemSpec<AvatarBagId>[] = [
  { id: 'none', name: 'None', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'sling-bag', name: 'Crossbody Sling', styleTag: 'Casual', categories: ['male', 'female', 'fantasy'] },
  { id: 'tech-satchel', name: 'Leather Messenger', styleTag: 'Formal', categories: ['male', 'female', 'fantasy'] },
  { id: 'tote-bag', name: 'Atelier Tote Bag', styleTag: 'Casual', categories: ['female', 'fantasy'] },
  { id: 'adventurer-pack', name: 'Trail Explorer Pack', styleTag: 'Seasonal', categories: ['male', 'female', 'fantasy'] },
  { id: 'grimoire-pouch', name: 'Runic Grimoire Tome', styleTag: 'Fantasy', categories: ['fantasy'] },
  { id: 'jet-pack', name: 'Glider Pack', styleTag: 'Sportswear', categories: ['male', 'female', 'fantasy'], unlockKey: 'avatar:bag:jet-pack', unlockHint: 'Explore Zynora World milestones' },
];

export const AVATAR_CLOTHING_COLORS = [
  { hex: '#1E243B', label: 'Obsidian Navy' },
  { hex: '#334155', label: 'Slate Charcoal' },
  { hex: '#E2E8F0', label: 'Chalk White' },
  { hex: '#7C5CFF', label: 'Zynora Violet' },
  { hex: '#22D3EE', label: 'Glacier Cyan' },
  { hex: '#2563EB', label: 'Royal Cobalt' },
  { hex: '#0F766E', label: 'Deep Teal' },
  { hex: '#10B981', label: 'Forest Emerald' },
  { hex: '#D97706', label: 'Warm Amber' },
  { hex: '#BE185D', label: 'Crimson Rose' },
  { hex: '#78350F', label: 'Saddle Leather' },
];

export interface CuratedOutfitSpec {
  id: string;
  name: string;
  styleTag: AvatarOutfitStyleTag;
  categories: AvatarCategoryId[];
  topStyle: AvatarTopStyleId;
  topColor: string;
  jacketStyle: AvatarJacketStyleId;
  jacketColor: string;
  bottomStyle: AvatarBottomStyleId;
  bottomColor: string;
  shoeStyle: AvatarShoeStyleId;
  shoeColor: string;
  hat?: AvatarHatId;
  glasses?: AvatarGlassesId;
  accessory?: AvatarAccessoryId;
  bag?: AvatarBagId;
}

export const AVATAR_OUTFIT_PRESETS: CuratedOutfitSpec[] = [
  // MALE CURATED OUTFITS
  {
    id: 'male-casual-street',
    name: 'Urban Casual',
    styleTag: 'Casual',
    categories: ['male'],
    topStyle: 'hoodie',
    topColor: '#1E243B',
    jacketStyle: 'bomber',
    jacketColor: '#334155',
    bottomStyle: 'joggers',
    bottomColor: '#1E243B',
    shoeStyle: 'sneakers',
    shoeColor: '#E2E8F0',
    accessory: 'silver-chain',
    bag: 'sling-bag',
  },
  {
    id: 'male-formal-tailored',
    name: 'Executive Tailored',
    styleTag: 'Formal',
    categories: ['male'],
    topStyle: 'blazer',
    topColor: '#1E243B',
    jacketStyle: 'none',
    jacketColor: '#1E243B',
    bottomStyle: 'trousers',
    bottomColor: '#1E243B',
    shoeStyle: 'loafers',
    shoeColor: '#78350F',
    accessory: 'classic-watch',
    bag: 'tech-satchel',
  },
  {
    id: 'male-sport-active',
    name: 'Apex Sportswear',
    styleTag: 'Sportswear',
    categories: ['male'],
    topStyle: 'sport-jersey',
    topColor: '#2563EB',
    jacketStyle: 'vest',
    jacketColor: '#1E243B',
    bottomStyle: 'shorts',
    bottomColor: '#334155',
    shoeStyle: 'sneakers',
    shoeColor: '#22D3EE',
    hat: 'cap',
    accessory: 'holo-watch',
  },
  {
    id: 'male-winter-expedition',
    name: 'Alpine Winter',
    styleTag: 'Seasonal',
    categories: ['male'],
    topStyle: 'shirt',
    topColor: '#E2E8F0',
    jacketStyle: 'winter-coat',
    jacketColor: '#0F766E',
    bottomStyle: 'trousers',
    bottomColor: '#334155',
    shoeStyle: 'boots',
    shoeColor: '#78350F',
    hat: 'beanie',
    accessory: 'scarf',
  },
  // FEMALE CURATED OUTFITS
  {
    id: 'female-casual-atelier',
    name: 'Downtown Atelier',
    styleTag: 'Casual',
    categories: ['female'],
    topStyle: 'top',
    topColor: '#E2E8F0',
    jacketStyle: 'bomber',
    jacketColor: '#7C5CFF',
    bottomStyle: 'pleated',
    bottomColor: '#1E243B',
    shoeStyle: 'sneakers',
    shoeColor: '#E2E8F0',
    hat: 'beret',
    bag: 'tote-bag',
  },
  {
    id: 'female-formal-gala',
    name: 'Evening Gala Dress',
    styleTag: 'Formal',
    categories: ['female'],
    topStyle: 'dress',
    topColor: '#BE185D',
    jacketStyle: 'none',
    jacketColor: '#1E243B',
    bottomStyle: 'skirt',
    bottomColor: '#BE185D',
    shoeStyle: 'heels',
    shoeColor: '#1E243B',
    accessory: 'pearl-necklace',
  },
  {
    id: 'female-sport-stride',
    name: 'Kinetic Athletics',
    styleTag: 'Sportswear',
    categories: ['female'],
    topStyle: 'sport-jersey',
    topColor: '#22D3EE',
    jacketStyle: 'vest',
    jacketColor: '#1E243B',
    bottomStyle: 'joggers',
    bottomColor: '#334155',
    shoeStyle: 'sneakers',
    shoeColor: '#E2E8F0',
    accessory: 'holo-watch',
  },
  {
    id: 'female-seasonal-summer',
    name: 'Sunlit Summer',
    styleTag: 'Seasonal',
    categories: ['female'],
    topStyle: 'top',
    topColor: '#D97706',
    jacketStyle: 'none',
    jacketColor: '#E2E8F0',
    bottomStyle: 'skirt',
    bottomColor: '#E2E8F0',
    shoeStyle: 'loafers',
    shoeColor: '#78350F',
    hat: 'sun-hat',
    glasses: 'shades',
  },
  // FANTASY CURATED OUTFITS
  {
    id: 'fantasy-archmage',
    name: 'Archmage Vestments',
    styleTag: 'Fantasy',
    categories: ['fantasy'],
    topStyle: 'arcane-robe',
    topColor: '#1E1B4B',
    jacketStyle: 'royal-mantle',
    jacketColor: '#7C5CFF',
    bottomStyle: 'robe-hem',
    bottomColor: '#1E243B',
    shoeStyle: 'boots',
    shoeColor: '#1E243B',
    accessory: 'arcane-staff',
    bag: 'grimoire-pouch',
  },
  {
    id: 'fantasy-vanguard',
    name: 'Runic Vanguard Armor',
    styleTag: 'Fantasy',
    categories: ['fantasy'],
    topStyle: 'runic-armor',
    topColor: '#334155',
    jacketStyle: 'royal-mantle',
    jacketColor: '#D97706',
    bottomStyle: 'greaves',
    bottomColor: '#1E243B',
    shoeStyle: 'armored-boots',
    shoeColor: '#334155',
  },
  {
    id: 'fantasy-sylvan-ranger',
    name: 'Emerald Grove Garb',
    styleTag: 'Fantasy',
    categories: ['fantasy'],
    topStyle: 'tunic',
    topColor: '#10B981',
    jacketStyle: 'vest',
    jacketColor: '#78350F',
    bottomStyle: 'trousers',
    bottomColor: '#1E243B',
    shoeStyle: 'boots',
    shoeColor: '#78350F',
    bag: 'adventurer-pack',
  },
  {
    id: 'fantasy-celestial-court',
    name: 'Celestial Court',
    styleTag: 'Fantasy',
    categories: ['fantasy'],
    topStyle: 'dress',
    topColor: '#7C5CFF',
    jacketStyle: 'royal-mantle',
    jacketColor: '#22D3EE',
    bottomStyle: 'robe-hem',
    bottomColor: '#1E243B',
    shoeStyle: 'heels',
    shoeColor: '#22D3EE',
    hat: 'circlet',
    accessory: 'pendant-chain',
  },
];

export const AVATAR_ANIMATIONS: {
  id: AvatarAnimationId;
  label: string;
  group: 'Locomotion' | 'Social' | 'Fantasy';
}[] = [
  { id: 'idle', label: 'Idle', group: 'Locomotion' },
  { id: 'stand', label: 'Hero Stance', group: 'Locomotion' },
  { id: 'walk', label: 'Walk', group: 'Locomotion' },
  { id: 'run', label: 'Run', group: 'Locomotion' },
  { id: 'sprint', label: 'Sprint', group: 'Locomotion' },
  { id: 'jump', label: 'Jump', group: 'Locomotion' },
  { id: 'land', label: 'Land', group: 'Locomotion' },
  { id: 'turn', label: 'Turn', group: 'Locomotion' },
  { id: 'sit', label: 'Sit', group: 'Locomotion' },
  { id: 'look-around', label: 'Look Around', group: 'Social' },
  { id: 'wave', label: 'Wave', group: 'Social' },
  { id: 'greet', label: 'Greet', group: 'Social' },
  { id: 'dance', label: 'Dance', group: 'Social' },
  { id: 'celebrate', label: 'Celebrate', group: 'Social' },
  { id: 'interact', label: 'Interact', group: 'Social' },
  { id: 'fantasy-cast', label: 'Arcane Cast', group: 'Fantasy' },
  { id: 'fantasy-levitate', label: 'Levitate', group: 'Fantasy' },
];

export const STARTER_AVATAR_COSMETICS: string[] = [
  'avatar:hat:none',
  'avatar:hat:beanie',
  'avatar:hat:cap',
  'avatar:hat:fedora',
  'avatar:hat:beret',
  'avatar:hat:sun-hat',
  'avatar:hat:headset',
  'avatar:hat:circlet',
  'avatar:hat:wizard-spire',
  'avatar:acc:none',
  'avatar:acc:backpack',
  'avatar:acc:scarf',
  'avatar:acc:holo-watch',
  'avatar:acc:classic-watch',
  'avatar:acc:silver-chain',
  'avatar:acc:pendant-chain',
  'avatar:acc:pearl-necklace',
  'avatar:acc:arcane-staff',
  'avatar:acc:crystal-wings',
  'avatar:bag:none',
  'avatar:bag:sling-bag',
  'avatar:bag:tech-satchel',
  'avatar:bag:tote-bag',
  'avatar:bag:adventurer-pack',
  'avatar:bag:grimoire-pouch',
];


// ============================================================================
// AI PET SPECIES, SKINS, PERSONALITIES & COSMETIC INVENTORY CATALOGS
// ============================================================================

export type PetArchetype = 'quadruped' | 'winged' | 'sprite' | 'biped-bot' | 'drone';

export interface PetSpeciesSpec {
  id: PetSpeciesId;
  name: string;
  category: PetCategoryId;
  archetype: PetArchetype;
  tagline: string;
  defaultPrimary: string;
  defaultSecondary: string;
  defaultAccent: string;
  defaultEye: string;
  defaultPersonality: PetPersonalityTrait;
  expectedGlbPath: string;
}

export const PET_SPECIES_CATALOG: PetSpeciesSpec[] = [
  // ANIMALS (7)
  {
    id: 'fox',
    name: 'Aurora Fox',
    category: 'animals',
    archetype: 'quadruped',
    tagline: 'Nimble starlit fox with sweeping brush tail',
    defaultPrimary: '#EA6A32',
    defaultSecondary: '#F8EDE3',
    defaultAccent: '#22D3EE',
    defaultEye: '#22D3EE',
    defaultPersonality: 'Curious',
    expectedGlbPath: '/assets/models/pets/fox.glb',
  },
  {
    id: 'cat',
    name: 'Nebula Cat',
    category: 'animals',
    archetype: 'quadruped',
    tagline: 'Graceful companion feline with luminous whiskers',
    defaultPrimary: '#3B425E',
    defaultSecondary: '#D8E1F5',
    defaultAccent: '#7C5CFF',
    defaultEye: '#38BDF8',
    defaultPersonality: 'Calm',
    expectedGlbPath: '/assets/models/pets/cat.glb',
  },
  {
    id: 'dog',
    name: 'Comet Pup',
    category: 'animals',
    archetype: 'quadruped',
    tagline: 'Loyal, energetic best friend with wagging tail',
    defaultPrimary: '#C68B59',
    defaultSecondary: '#F5E6D3',
    defaultAccent: '#3B82F6',
    defaultEye: '#10B981',
    defaultPersonality: 'Friendly',
    expectedGlbPath: '/assets/models/pets/dog.glb',
  },
  {
    id: 'rabbit',
    name: 'Lunar Rabbit',
    category: 'animals',
    archetype: 'quadruped',
    tagline: 'Spring-footed bunny with tall expressive ears',
    defaultPrimary: '#E8ECF7',
    defaultSecondary: '#F9A8D4',
    defaultAccent: '#7C5CFF',
    defaultEye: '#EC4899',
    defaultPersonality: 'Playful',
    expectedGlbPath: '/assets/models/pets/rabbit.glb',
  },
  {
    id: 'panda',
    name: 'Zen Panda',
    category: 'animals',
    archetype: 'quadruped',
    tagline: 'Gentle monochrome bear with serene studio charm',
    defaultPrimary: '#F1F5F9',
    defaultSecondary: '#181C28',
    defaultAccent: '#10B981',
    defaultEye: '#22D3EE',
    defaultPersonality: 'Calm',
    expectedGlbPath: '/assets/models/pets/panda.glb',
  },
  {
    id: 'tiger',
    name: 'Solar Tiger',
    category: 'animals',
    archetype: 'quadruped',
    tagline: 'Bold striped cub brimming with adventurous energy',
    defaultPrimary: '#F59E0B',
    defaultSecondary: '#1E2230',
    defaultAccent: '#22D3EE',
    defaultEye: '#FDE047',
    defaultPersonality: 'Adventurous',
    expectedGlbPath: '/assets/models/pets/tiger.glb',
  },
  {
    id: 'wolf',
    name: 'Astral Wolf',
    category: 'animals',
    archetype: 'quadruped',
    tagline: 'Noble silver-coated guardian of your digital space',
    defaultPrimary: '#7886A3',
    defaultSecondary: '#E2E8F0',
    defaultAccent: '#60A5FA',
    defaultEye: '#22D3EE',
    defaultPersonality: 'Intelligent',
    expectedGlbPath: '/assets/models/pets/wolf.glb',
  },
  {
    id: 'celestial-owl',
    name: 'Skycrest Owl',
    category: 'animals',
    archetype: 'winged',
    tagline: 'Expressive perched avian companion with sweeping feathered wings and golden eyes',
    defaultPrimary: '#94A3B8',
    defaultSecondary: '#F8FAFC',
    defaultAccent: '#F59E0B',
    defaultEye: '#FBBF24',
    defaultPersonality: 'Intelligent',
    expectedGlbPath: '/assets/models/pets/celestial_owl.glb',
  },

  // FANTASY & ORIGINAL ZYNORA CREATURES (6)
  {
    id: 'dragon',
    name: 'Starlight Dragon',
    category: 'fantasy',
    archetype: 'winged',
    tagline: 'Winged miniature wyrm with crystal horns and spine',
    defaultPrimary: '#5B3DF5',
    defaultSecondary: '#22D3EE',
    defaultAccent: '#F59E0B',
    defaultEye: '#FDE047',
    defaultPersonality: 'Adventurous',
    expectedGlbPath: '/assets/models/pets/dragon.glb',
  },
  {
    id: 'phoenix',
    name: 'Ember Phoenix',
    category: 'fantasy',
    archetype: 'winged',
    tagline: 'Radiant firebird with feathered crest and glowing plumes',
    defaultPrimary: '#F97316',
    defaultSecondary: '#FDE047',
    defaultAccent: '#EC4899',
    defaultEye: '#FEF08A',
    defaultPersonality: 'Creative',
    expectedGlbPath: '/assets/models/pets/phoenix.glb',
  },
  {
    id: 'lumina-sprite',
    name: 'Lumina Sprite',
    category: 'fantasy',
    archetype: 'sprite',
    tagline: 'Floating magical forest spirit with crystal petals',
    defaultPrimary: '#10B981',
    defaultSecondary: '#A7F3D0',
    defaultAccent: '#22D3EE',
    defaultEye: '#F4F6FB',
    defaultPersonality: 'Creative',
    expectedGlbPath: '/assets/models/pets/lumina_sprite.glb',
  },
  {
    id: 'nebula-alien',
    name: 'Nebula Visitor',
    category: 'fantasy',
    archetype: 'sprite',
    tagline: 'Playful star-born alien with twin glowing antennae',
    defaultPrimary: '#38BDF8',
    defaultSecondary: '#A855F7',
    defaultAccent: '#34D399',
    defaultEye: '#FDE047',
    defaultPersonality: 'Funny',
    expectedGlbPath: '/assets/models/pets/nebula_alien.glb',
  },
  {
    id: 'crystal-kitsune',
    name: 'Crystal Kitsune',
    category: 'fantasy',
    archetype: 'quadruped',
    tagline: 'Original Zynora mythic three-tailed prism spirit',
    defaultPrimary: '#E2E8F0',
    defaultSecondary: '#7C5CFF',
    defaultAccent: '#22D3EE',
    defaultEye: '#C084FC',
    defaultPersonality: 'Intelligent',
    expectedGlbPath: '/assets/models/pets/crystal_kitsune.glb',
  },
  {
    id: 'zynora-lumifox',
    name: 'Zynora Star-Lynx',
    category: 'fantasy',
    archetype: 'quadruped',
    tagline: 'Signature Zynora original bioluminescent lynx with floating crystal crown and twin tail wisps',
    defaultPrimary: '#1E1B4B',
    defaultSecondary: '#38BDF8',
    defaultAccent: '#F472B6',
    defaultEye: '#67E8F9',
    defaultPersonality: 'Playful',
    expectedGlbPath: '/assets/models/pets/zynora_lumifox.glb',
  },

  // ROBOTS (3)
  {
    id: 'aether-bot',
    name: 'Aether Companion',
    category: 'robots',
    archetype: 'biped-bot',
    tagline: 'Zynora’s iconic ceramic-and-titanium AI companion robot',
    defaultPrimary: '#1B223C',
    defaultSecondary: '#38466D',
    defaultAccent: '#7C5CFF',
    defaultEye: '#22D3EE',
    defaultPersonality: 'Intelligent',
    expectedGlbPath: '/assets/models/pets/aether_bot.glb',
  },
  {
    id: 'cyber-hound',
    name: 'Cyber Hound',
    category: 'robots',
    archetype: 'quadruped',
    tagline: 'Futuristic articulated robotic pup with optical visor',
    defaultPrimary: '#24304C',
    defaultSecondary: '#94A3B8',
    defaultAccent: '#22D3EE',
    defaultEye: '#38BDF8',
    defaultPersonality: 'Playful',
    expectedGlbPath: '/assets/models/pets/cyber_hound.glb',
  },
  {
    id: 'prism-drone',
    name: 'Prism AI Orb',
    category: 'robots',
    archetype: 'drone',
    tagline: 'Custom fictional floating gyro-core AI creature',
    defaultPrimary: '#1D2944',
    defaultSecondary: '#7C5CFF',
    defaultAccent: '#22D3EE',
    defaultEye: '#67E8F9',
    defaultPersonality: 'Curious',
    expectedGlbPath: '/assets/models/pets/prism_drone.glb',
  },
];

export const PET_SPECIES_MAP: Record<PetSpeciesId, PetSpeciesSpec> = PET_SPECIES_CATALOG.reduce(
  (acc, spec) => {
    acc[spec.id] = spec;
    return acc;
  },
  {} as Record<PetSpeciesId, PetSpeciesSpec>
);

export const PET_PERSONALITIES: {
  id: PetPersonalityTrait;
  tagline: string;
  conversationStyle: string;
}[] = [
  {
    id: 'Friendly',
    tagline: 'Warm, encouraging, and welcoming',
    conversationStyle: 'Speaks warmly, celebrates small wins, and checks in kindly.',
  },
  {
    id: 'Funny',
    tagline: 'Witty, lighthearted, and full of clever puns',
    conversationStyle: 'Sprinkles gentle humor, playful banter, and crisp punchlines.',
  },
  {
    id: 'Curious',
    tagline: 'Inquisitive, observant, and eager to explore',
    conversationStyle: 'Asks thoughtful follow-ups and spots interesting details.',
  },
  {
    id: 'Intelligent',
    tagline: 'Clear, analytical, and insightful',
    conversationStyle: 'Gives crisp, structured insights and smart recommendations.',
  },
  {
    id: 'Playful',
    tagline: 'Upbeat, bouncy, and game-loving',
    conversationStyle: 'Energetic tone that loves emotes, games, and spontaneous fun.',
  },
  {
    id: 'Creative',
    tagline: 'Imaginative, poetic, and studio-minded',
    conversationStyle: 'Suggests vivid stories, visual twists, and bold ideas.',
  },
  {
    id: 'Calm',
    tagline: 'Grounded, soothing, and unhurried',
    conversationStyle: 'Uses peaceful phrasing, steady pacing, and reassuring clarity.',
  },
  {
    id: 'Adventurous',
    tagline: 'Daring, upbeat, and quest-ready',
    conversationStyle: 'Treats every project and world exploration like an expedition.',
  },
];

export interface PetSkinPresetSpec {
  id: PetSkinPresetId;
  name: string;
  subtitle: string;
  patternType: PetSkinPatternType;
  swatchGradient: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  metalnessBoost: number;
  roughness: number;
  clearcoat: number;
  iridescence: number;
  emissiveColor?: string;
  emissiveIntensity: number;
  particleColor?: string;
  starterOwned: boolean;
  unlockKey?: string;
  unlockHint?: string;
}

export const PET_SKIN_PRESETS: PetSkinPresetSpec[] = [
  {
    id: 'signature',
    name: 'Species Signature',
    subtitle: 'Original calibrated species finish',
    patternType: 'none',
    swatchGradient: 'from-[#334155] via-[#7C5CFF] to-[#22D3EE]',
    metalnessBoost: 0,
    roughness: 0.36,
    clearcoat: 0.2,
    iridescence: 0,
    emissiveIntensity: 0,
    starterOwned: true,
  },
  {
    id: 'crystal',
    name: 'Crystal Prism',
    subtitle: 'Faceted translucent crystal & prism motes',
    patternType: 'crystal',
    swatchGradient: 'from-[#67E8F9] via-[#A5B4FC] to-[#F0FDFA]',
    primaryColor: '#A5F3FC',
    secondaryColor: '#C7D2FE',
    accentColor: '#38BDF8',
    metalnessBoost: 0.18,
    roughness: 0.12,
    clearcoat: 1.0,
    iridescence: 0.9,
    emissiveColor: '#38BDF8',
    emissiveIntensity: 0.25,
    particleColor: '#67E8F9',
    starterOwned: true,
  },
  {
    id: 'galaxy',
    name: 'Galaxy Nebula',
    subtitle: 'Deep starfield cosmos with orbiting stars',
    patternType: 'galaxy',
    swatchGradient: 'from-[#090B1E] via-[#6D28D9] to-[#22D3EE]',
    primaryColor: '#1E1B4B',
    secondaryColor: '#5B21B6',
    accentColor: '#C084FC',
    metalnessBoost: 0.24,
    roughness: 0.26,
    clearcoat: 0.72,
    iridescence: 0.55,
    emissiveColor: '#7C5CFF',
    emissiveIntensity: 0.32,
    particleColor: '#E9D5FF',
    starterOwned: true,
  },
  {
    id: 'neon',
    name: 'Neon Cyber',
    subtitle: 'Luminous circuit grid & electric cyan glow',
    patternType: 'neon',
    swatchGradient: 'from-[#090E21] via-[#EC4899] to-[#22D3EE]',
    primaryColor: '#0F172A',
    secondaryColor: '#EC4899',
    accentColor: '#22D3EE',
    metalnessBoost: 0.38,
    roughness: 0.2,
    clearcoat: 0.85,
    iridescence: 0.3,
    emissiveColor: '#22D3EE',
    emissiveIntensity: 0.42,
    particleColor: '#22D3EE',
    starterOwned: true,
  },
  {
    id: 'ice',
    name: 'Glacier Ice',
    subtitle: 'Frosted crystal flakes & winter shimmer',
    patternType: 'ice',
    swatchGradient: 'from-[#ECFEFF] via-[#67E8F9] to-[#0284C7]',
    primaryColor: '#CFFAFE',
    secondaryColor: '#38BDF8',
    accentColor: '#7DD3FC',
    metalnessBoost: 0.22,
    roughness: 0.14,
    clearcoat: 0.95,
    iridescence: 0.65,
    emissiveColor: '#38BDF8',
    emissiveIntensity: 0.18,
    particleColor: '#E0F2FE',
    starterOwned: true,
  },
  {
    id: 'fire',
    name: 'Fire Fantasy',
    subtitle: 'Molten ember veins & rising flame sparks',
    patternType: 'fire',
    swatchGradient: 'from-[#7F1D1D] via-[#F97316] to-[#FDE047]',
    primaryColor: '#DC2626',
    secondaryColor: '#F97316',
    accentColor: '#FDE047',
    metalnessBoost: 0.16,
    roughness: 0.28,
    clearcoat: 0.45,
    iridescence: 0.2,
    emissiveColor: '#F97316',
    emissiveIntensity: 0.45,
    particleColor: '#FDE047',
    starterOwned: true,
  },
  {
    id: 'nature',
    name: 'Botanical Nature',
    subtitle: 'Living leaf veins & bioluminescent pollen',
    patternType: 'nature',
    swatchGradient: 'from-[#064E3B] via-[#10B981] to-[#A7F3D0]',
    primaryColor: '#10B981',
    secondaryColor: '#047857',
    accentColor: '#A7F3D0',
    metalnessBoost: 0.05,
    roughness: 0.42,
    clearcoat: 0.25,
    iridescence: 0.15,
    emissiveColor: '#34D399',
    emissiveIntensity: 0.2,
    particleColor: '#FEF08A',
    starterOwned: true,
  },
  {
    id: 'golden',
    name: 'Royal Golden',
    subtitle: 'Brushed 24k metallic gold & warm gleam',
    patternType: 'golden',
    swatchGradient: 'from-[#92400E] via-[#F59E0B] to-[#FEF08A]',
    primaryColor: '#F59E0B',
    secondaryColor: '#B45309',
    accentColor: '#FEF08A',
    metalnessBoost: 0.88,
    roughness: 0.16,
    clearcoat: 0.9,
    iridescence: 0.15,
    emissiveColor: '#F59E0B',
    emissiveIntensity: 0.18,
    particleColor: '#FEF08A',
    starterOwned: false,
    unlockKey: 'pet:skin:golden',
    unlockHint: 'Discover all 5 Living Universe zones',
  },
  {
    id: 'shadow',
    name: 'Eclipse Shadow',
    subtitle: 'Obsidian velvet with mystic violet wisps',
    patternType: 'shadow',
    swatchGradient: 'from-[#05060D] via-[#1E1B4B] to-[#7C5CFF]',
    primaryColor: '#111322',
    secondaryColor: '#312E81',
    accentColor: '#8B5CF6',
    metalnessBoost: 0.22,
    roughness: 0.48,
    clearcoat: 0.3,
    iridescence: 0.35,
    emissiveColor: '#6D28D9',
    emissiveIntensity: 0.28,
    particleColor: '#A78BFA',
    starterOwned: true,
  },
  {
    id: 'pastel',
    name: 'Cloud Pastel',
    subtitle: 'Pearlescent soft bloom gradient sheen',
    patternType: 'pastel',
    swatchGradient: 'from-[#FBCFE8] via-[#DDD6FE] to-[#BAE6FD]',
    primaryColor: '#F9A8D4',
    secondaryColor: '#C4B5FD',
    accentColor: '#7DD3FC',
    metalnessBoost: 0.08,
    roughness: 0.28,
    clearcoat: 0.65,
    iridescence: 0.75,
    emissiveColor: '#F472B6',
    emissiveIntensity: 0.12,
    particleColor: '#FBCFE8',
    starterOwned: true,
  },
  {
    id: 'robotic',
    name: 'Futuristic Robotic',
    subtitle: 'Riveted titanium armor plating & cyan LEDs',
    patternType: 'robotic',
    swatchGradient: 'from-[#1E293B] via-[#64748B] to-[#22D3EE]',
    primaryColor: '#475569',
    secondaryColor: '#94A3B8',
    accentColor: '#22D3EE',
    metalnessBoost: 0.85,
    roughness: 0.18,
    clearcoat: 0.92,
    iridescence: 0.1,
    emissiveColor: '#22D3EE',
    emissiveIntensity: 0.22,
    particleColor: '#38BDF8',
    starterOwned: true,
  },
];

export const PET_COLOR_SWATCHES = [
  { hex: '#1B223C', label: 'Midnight' },
  { hex: '#7C5CFF', label: 'Violet' },
  { hex: '#22D3EE', label: 'Cyan' },
  { hex: '#3B82F6', label: 'Cobalt' },
  { hex: '#EA6A32', label: 'Fox Copper' },
  { hex: '#F59E0B', label: 'Amber' },
  { hex: '#10B981', label: 'Emerald' },
  { hex: '#EC4899', label: 'Rose' },
  { hex: '#E8ECF7', label: 'Pearl' },
];

export const PET_EYE_STYLES: { id: PetEyeStyleId; name: string }[] = [
  { id: 'luminous', name: 'Luminous' },
  { id: 'round', name: 'Expressive Round' },
  { id: 'star', name: 'Starlight' },
  { id: 'visor', name: 'Optical Visor' },
];

export const PET_OUTFITS: {
  id: PetOutfitId;
  name: string;
  category: 'Natural' | 'Collar & Neck' | 'Armor & Coat';
}[] = [
  { id: 'none', name: 'Natural', category: 'Natural' },
  { id: 'collar', name: 'Luminous Collar', category: 'Collar & Neck' },
  { id: 'scarf', name: 'Winter Scarf', category: 'Collar & Neck' },
  { id: 'vest', name: 'Explorer Vest', category: 'Armor & Coat' },
  { id: 'cape', name: 'Nebula Cape', category: 'Armor & Coat' },
  { id: 'harness', name: 'Holo Harness', category: 'Armor & Coat' },
];

export interface PetAccessorySpec {
  id: PetAccessoryId;
  name: string;
  category: 'None' | 'Hat' | 'Glasses' | 'Wings' | 'Special FX';
  compatibleArchetypes: PetArchetype[];
  starterOwned: boolean;
  unlockKey?: string;
  unlockHint?: string;
}

const ALL_ARCHETYPES: PetArchetype[] = ['quadruped', 'winged', 'sprite', 'biped-bot', 'drone'];

export const PET_ACCESSORIES: PetAccessorySpec[] = [
  { id: 'none', name: 'None', category: 'None', compatibleArchetypes: ALL_ARCHETYPES, starterOwned: true },
  { id: 'halo', name: 'Orbital Halo', category: 'Special FX', compatibleArchetypes: ALL_ARCHETYPES, starterOwned: true },
  { id: 'crown', name: 'Prism Crown', category: 'Hat', compatibleArchetypes: ALL_ARCHETYPES, starterOwned: true },
  { id: 'explorer-hat', name: 'Explorer Cap', category: 'Hat', compatibleArchetypes: ['quadruped', 'winged', 'sprite', 'biped-bot'], starterOwned: true },
  { id: 'star-hat', name: 'Starlight Wizard Hat', category: 'Hat', compatibleArchetypes: ['quadruped', 'sprite', 'biped-bot'], starterOwned: true },
  { id: 'bow', name: 'Studio Bow', category: 'Hat', compatibleArchetypes: ['quadruped', 'sprite', 'biped-bot'], starterOwned: true },
  { id: 'visor-goggles', name: 'Aero Goggles', category: 'Glasses', compatibleArchetypes: ALL_ARCHETYPES, starterOwned: true },
  { id: 'cyber-shades', name: 'Cyber Shades', category: 'Glasses', compatibleArchetypes: ALL_ARCHETYPES, starterOwned: true },
  {
    id: 'crystal-wings',
    name: 'Crystal Wings',
    category: 'Wings',
    compatibleArchetypes: ['quadruped', 'sprite', 'biped-bot'],
    starterOwned: true,
  },
  { id: 'star-charm', name: 'Star Charm', category: 'Special FX', compatibleArchetypes: ALL_ARCHETYPES, starterOwned: true },
  {
    id: 'star-aura',
    name: 'Starlight Aura',
    category: 'Special FX',
    compatibleArchetypes: ALL_ARCHETYPES,
    starterOwned: false,
    unlockKey: 'pet:acc:star-aura',
    unlockHint: 'Collect 2 World Relics in Living Universe',
  },
  {
    id: 'ember-ring',
    name: 'Ember Orbit Ring',
    category: 'Special FX',
    compatibleArchetypes: ALL_ARCHETYPES,
    starterOwned: true,
  },
];

export const PET_SURFACE_PATTERNS: { id: PetSurfacePatternId; name: string; subtitle: string }[] = [
  { id: 'solid', name: 'Clean Coat', subtitle: 'Pure base finish' },
  { id: 'spotted', name: 'Starlight Spots', subtitle: 'Organic dotted markings' },
  { id: 'striped', name: 'Tiger Stripes', subtitle: 'Bold dynamic bands' },
  { id: 'celestial-runes', name: 'Celestial Runes', subtitle: 'Luminous constellation sigils' },
  { id: 'crystalline', name: 'Crystal Facets', subtitle: 'Geometric prism sheen' },
  { id: 'cyber-circuit', name: 'Cyber Circuitry', subtitle: 'Glowing micro-trace lines' },
];

export const PET_AURA_EFFECTS: { id: PetAuraEffectId; name: string; colorHex: string }[] = [
  { id: 'none', name: 'None', colorHex: '#64748B' },
  { id: 'sparkles', name: 'Starlight Sparkles', colorHex: '#FDE047' },
  { id: 'fireflies', name: 'Forest Fireflies', colorHex: '#34D399' },
  { id: 'frost-mist', name: 'Frost Crystals', colorHex: '#38BDF8' },
  { id: 'cyber-rings', name: 'Holo Data Rings', colorHex: '#22D3EE' },
  { id: 'royal-glow', name: 'Royal Gold Halo', colorHex: '#F59E0B' },
];

export const PET_STUDIO_MOTIONS: { id: PetMotionId; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'jump', label: 'Jump' },
  { id: 'happy', label: 'Happy' },
  { id: 'curious', label: 'Curious' },
  { id: 'excited', label: 'Excited' },
  { id: 'playful', label: 'Playful' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'dance', label: 'Dance' },
  { id: 'talk', label: 'Talk' },
];

export function isPetAccessoryCompatible(accessoryId: PetAccessoryId, speciesId: PetSpeciesId): boolean {
  const acc = PET_ACCESSORIES.find((a) => a.id === accessoryId);
  const spec = PET_SPECIES_MAP[speciesId];
  if (!acc || !spec) return true;
  return acc.compatibleArchetypes.includes(spec.archetype);
}

export function createStarterPetInventory(): PetCosmeticInventoryItem[] {
  return [
    ...PET_SKIN_PRESETS.map((s) => ({
      id: `inv-skin-${s.id}`,
      slot: 'skin' as const,
      itemKey: s.id,
      label: s.name,
      rarity: s.starterOwned ? (s.id === 'signature' ? ('Starter' as const) : ('Unlocked' as const)) : ('Explorer Reward' as const),
      unlocked: s.starterOwned,
      unlockRequirement: s.unlockHint,
    })),
    ...PET_OUTFITS.filter((o) => o.id !== 'none').map((o) => ({
      id: `inv-outfit-${o.id}`,
      slot: 'outfit' as const,
      itemKey: o.id,
      label: o.name,
      rarity: 'Unlocked' as const,
      unlocked: true,
    })),
    ...PET_ACCESSORIES.filter((a) => a.id !== 'none').map((a) => ({
      id: `inv-acc-${a.id}`,
      slot: 'accessory' as const,
      itemKey: a.id,
      label: a.name,
      rarity: a.starterOwned ? (a.id === 'halo' ? ('Starter' as const) : ('Unlocked' as const)) : ('Explorer Reward' as const),
      unlocked: a.starterOwned,
      unlockRequirement: a.unlockHint,
    })),
  ];
}

export function createDefaultAvatarProfile(
  userId: string,
  displayName?: string
): UserAvatarProfile {
  const now = new Date().toISOString();
  return {
    avatarId: `avt_${userId.replace(/[^a-z0-9]/gi, '').slice(0, 12) || 'user'}_01`,
    userId,
    displayName: displayName?.trim() || 'Elena Vance',
    category: 'female',
    facePreset: 'classic',
    modelId: 'classic',
    appearance: {
      skinTone: '#E8BC9B',
      hairStyle: 'layered-wave',
      hairColor: '#1B1D26',
      eyeColor: '#22D3EE',
      eyeStyle: 'classic',
      eyebrowStyle: 'natural',
      hairAccessory: 'none',
      proportionScale: 1.0,
      expression: 'happy',
      topStyle: 'hoodie',
      topColor: '#1E243B',
      jacketStyle: 'bomber',
      jacketColor: '#7C5CFF',
      bottomStyle: 'joggers',
      bottomColor: '#1E243B',
      shoeStyle: 'sneakers',
      shoeColor: '#E2E8F0',
      lipStyle: 'natural',
      lipColor: '#C4796B',
      skinFinish: 'natural',
      faceSliders: { ...DEFAULT_FACE_SLIDERS },
    },
    equippedItems: {
      hat: 'none',
      glasses: 'none',
      accessory: 'holo-watch',
      bag: 'none',
      gloves: 'none',
      mask: 'none',
      auraEffect: 'none',
    },
    equippedSkinId: null,
    ownedSkinIds: [...STARTER_OWNED_SKIN_IDS],
    favoriteSkinIds: [],
    animationPreferences: {
      defaultIdle: 'idle',
      greetingEmote: 'wave',
      showPetBesideAvatar: true,
    },
    savedOutfits: [],
    savedCharacters: [],
    ownedCosmetics: [...STARTER_AVATAR_COSMETICS],
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultAiPetProfile(userId: string): AiPetProfile {
  const now = new Date().toISOString();
  const spec = PET_SPECIES_MAP['aether-bot'];
  return {
    petId: `pet_${userId.replace(/[^a-z0-9]/gi, '').slice(0, 12) || 'user'}_01`,
    userId,
    species: 'aether-bot',
    modelId: 'procedural-aether-bot-v2',
    petName: 'Aether',
    personality: 'Intelligent',
    appearance: {
      skinPreset: 'signature',
      surfacePattern: 'solid',
      auraEffect: 'none',
      primaryColor: spec.defaultPrimary,
      secondaryColor: spec.defaultSecondary,
      accentColor: spec.defaultAccent,
      eyeColor: spec.defaultEye,
      eyeStyle: 'luminous',
    },
    equippedItems: {
      outfit: 'none',
      accessory: 'halo',
    },
    inventory: createStarterPetInventory(),
    memorySettings: {
      enabled: true,
      requireExplicitApproval: true,
    },
    animationPreferences: {
      defaultIdle: 'idle',
      greetingMotion: 'happy',
    },
    createdAt: now,
    updatedAt: now,
  };
}
