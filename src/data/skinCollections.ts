import type {
  AvatarAuraEffectId,
  AvatarCategoryId,
  AvatarSkinCollectionId,
  PetCollectionId,
  PetSkinPresetId,
  SkinRarity,
} from '../types/characters';

export type SkinSilhouetteStyle =
  | 'royal-sovereign'
  | 'royal-duchess'
  | 'cyber-ronin'
  | 'cyber-netrunner'
  | 'fantasy-archmage'
  | 'fantasy-sylvan-lord'
  | 'warrior-vanguard'
  | 'warrior-valkyrie'
  | 'streetwear-apex'
  | 'streetwear-metro'
  | 'space-astronaut'
  | 'space-nova-pilot'
  | 'adventure-ranger'
  | 'adventure-expedition'
  | 'ancient-pharaoh'
  | 'ancient-templar'
  | 'crystal-prism'
  | 'crystal-aegis'
  | 'legendary-zynora-prime'
  | 'legendary-zynora-celestial';

export interface PremiumSkinCollectionMeta {
  id: AvatarSkinCollectionId;
  name: string;
  tagline: string;
  accentHex: string;
}

export interface PremiumAvatarSkinSpec {
  id: string;
  name: string;
  collectionId: AvatarSkinCollectionId;
  rarity: SkinRarity;
  silhouette: SkinSilhouetteStyle;
  categories: AvatarCategoryId[];
  description: string;
  details: string[];
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  metalHex: string;
  emissiveHex: string;
  roughness: number;
  metalness: number;
  auraEffect: AvatarAuraEffectId;
  starterOwned: boolean;
  unlockXpRequired: number;
  unlockRequirementLabel: string;
}

export const SKIN_RARITY_STYLES: Record<
  SkinRarity,
  { text: string; border: string; accentHex: string }
> = {
  Common: { text: 'text-[#CBD5E1]', border: 'border-white/[0.14]', accentHex: '#94A3B8' },
  Rare: { text: 'text-[#38BDF8]', border: 'border-[#38BDF8]/45', accentHex: '#38BDF8' },
  Epic: { text: 'text-[#C084FC]', border: 'border-[#A855F7]/50', accentHex: '#A855F7' },
  Legendary: { text: 'text-[#FBBF24]', border: 'border-[#F59E0B]/55', accentHex: '#F59E0B' },
  Mythic: { text: 'text-[#F472B6]', border: 'border-[#EC4899]/60', accentHex: '#EC4899' },
};

export const PREMIUM_SKIN_COLLECTIONS: PremiumSkinCollectionMeta[] = [
  {
    id: 'royal',
    name: 'Royal Collection',
    tagline: 'Gilded sovereign mantles, filigree crowns, velvet tailoring & regalia armor.',
    accentHex: '#F59E0B',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk Collection',
    tagline: 'Holographic visors, kinetic exo-plates, emissive circuit seams & plasma fins.',
    accentHex: '#22D3EE',
  },
  {
    id: 'fantasy',
    name: 'Fantasy Collection',
    tagline: 'Starwoven arcane vestments, floating spell grimoires & living crystal laurels.',
    accentHex: '#A78BFA',
  },
  {
    id: 'warrior',
    name: 'Warrior Collection',
    tagline: 'Layered forged pauldrons, articulated chest cuirasses & battle-etched greaves.',
    accentHex: '#EF4444',
  },
  {
    id: 'streetwear',
    name: 'Streetwear Collection',
    tagline: 'Sculpted tech-parkas, layered urban utility vests & high-top studio silhouettes.',
    accentHex: '#38BDF8',
  },
  {
    id: 'space',
    name: 'Space Collection',
    tagline: 'Orbital EVA pressure harnesses, gold-reflective visors & dual thruster packs.',
    accentHex: '#60A5FA',
  },
  {
    id: 'adventure',
    name: 'Adventure Collection',
    tagline: 'Frontier ranger cloaks, brass compass bandoliers & expedition field gear.',
    accentHex: '#10B981',
  },
  {
    id: 'ancient-kingdom',
    name: 'Ancient Kingdom Collection',
    tagline: 'Sun-forged relics, obsidian temple collars & ceremonial guardian crests.',
    accentHex: '#D97706',
  },
  {
    id: 'crystal',
    name: 'Crystal Collection',
    tagline: 'Faceted prism shoulder spires, iridescent quartz plating & orbiting shards.',
    accentHex: '#C084FC',
  },
  {
    id: 'legendary-zynora',
    name: 'Legendary Zynora Collection',
    tagline: 'Signature Zynora mythic regalia with radiant wings, dual halos & energy rings.',
    accentHex: '#EC4899',
  },
];

export const PREMIUM_AVATAR_SKINS: PremiumAvatarSkinSpec[] = [
  // 1. ROYAL COLLECTION
  {
    id: 'skin-royal-sovereign',
    name: 'Aurelia Sovereign',
    collectionId: 'royal',
    rarity: 'Legendary',
    silhouette: 'royal-sovereign',
    categories: ['male', 'female', 'fantasy'],
    description: 'Crimson velvet sovereign tunic with sculpted gold-filigree pauldrons, royal mantle, and jeweled crown.',
    details: ['Gilded shoulder pauldrons', 'Velvet sovereign cape', 'Filigree crown crest'],
    primaryHex: '#5C1124',
    secondaryHex: '#171928',
    accentHex: '#F59E0B',
    metalHex: '#FBBF24',
    emissiveHex: '#F59E0B',
    roughness: 0.42,
    metalness: 0.35,
    auraEffect: 'royal-gold',
    starterOwned: false,
    unlockXpRequired: 350,
    unlockRequirementLabel: 'Reach 350 Explorer XP in Zynora World',
  },
  {
    id: 'skin-royal-courtier',
    name: 'Ivory Court Regalia',
    collectionId: 'royal',
    rarity: 'Rare',
    silhouette: 'royal-duchess',
    categories: ['male', 'female', 'fantasy'],
    description: 'Tailored ivory silk double-breasted coat with satin sash, pearl epaulettes, and gold trim.',
    details: ['Ivory silk sheen', 'Gold braided epaulettes', 'Ceremonial sash'],
    primaryHex: '#EDE9E1',
    secondaryHex: '#1E293B',
    accentHex: '#D97706',
    metalHex: '#F59E0B',
    emissiveHex: '#FDE68A',
    roughness: 0.36,
    metalness: 0.18,
    auraEffect: 'none',
    starterOwned: true,
    unlockXpRequired: 0,
    unlockRequirementLabel: 'Included in Starter Wardrobe',
  },

  // 2. CYBERPUNK COLLECTION
  {
    id: 'skin-cyber-ronin',
    name: 'Neo-Zynora Cyber Ronin',
    collectionId: 'cyberpunk',
    rarity: 'Epic',
    silhouette: 'cyber-ronin',
    categories: ['male', 'female', 'fantasy'],
    description: 'Matte carbon exo-jacket with glowing cyan spine conduits, holo-collar, and angled cyber visor.',
    details: ['Carbon exo-plates', 'Cyan holo-visor', 'Back kinetic fins'],
    primaryHex: '#111827',
    secondaryHex: '#0F172A',
    accentHex: '#22D3EE',
    metalHex: '#334155',
    emissiveHex: '#22D3EE',
    roughness: 0.28,
    metalness: 0.72,
    auraEffect: 'cyber-pulse',
    starterOwned: false,
    unlockXpRequired: 200,
    unlockRequirementLabel: 'Reach 200 Explorer XP in Zynora City',
  },
  {
    id: 'skin-cyber-netrunner',
    name: 'Pulse Netrunner',
    collectionId: 'cyberpunk',
    rarity: 'Rare',
    silhouette: 'cyber-netrunner',
    categories: ['male', 'female', 'fantasy'],
    description: 'Sleek tactical cyber-weave suit with magenta circuit piping and illuminated forearm decks.',
    details: ['Circuit-weave fabric', 'Forearm holo-deck', 'High tech collar'],
    primaryHex: '#181E34',
    secondaryHex: '#0B1020',
    accentHex: '#EC4899',
    metalHex: '#64748B',
    emissiveHex: '#F472B6',
    roughness: 0.32,
    metalness: 0.55,
    auraEffect: 'none',
    starterOwned: true,
    unlockXpRequired: 0,
    unlockRequirementLabel: 'Included in Starter Wardrobe',
  },

  // 3. FANTASY COLLECTION
  {
    id: 'skin-fantasy-archmage',
    name: 'Aethelgard Starweaver',
    collectionId: 'fantasy',
    rarity: 'Epic',
    silhouette: 'fantasy-archmage',
    categories: ['male', 'female', 'fantasy'],
    description: 'Deep indigo astral vestments embroidered with constellation filigree and orbiting rune rings.',
    details: ['Starlit arcane cloak', 'Orbiting rune sigils', 'Luminous chest core'],
    primaryHex: '#1E1B4B',
    secondaryHex: '#312E81',
    accentHex: '#A78BFA',
    metalHex: '#C4B5FD',
    emissiveHex: '#8B5CF6',
    roughness: 0.45,
    metalness: 0.3,
    auraEffect: 'arcane-runes',
    starterOwned: false,
    unlockXpRequired: 220,
    unlockRequirementLabel: 'Reach 220 Explorer XP',
  },
  {
    id: 'skin-fantasy-sylvan',
    name: 'Verdant Grove Warden',
    collectionId: 'fantasy',
    rarity: 'Common',
    silhouette: 'fantasy-sylvan-lord',
    categories: ['male', 'female', 'fantasy'],
    description: 'Leaf-layered emerald ranger vestment with carved wood shoulder guards and lantern belt.',
    details: ['Layered leaf cloak', 'Carved wood pauldrons', 'Forest glow clasp'],
    primaryHex: '#14532D',
    secondaryHex: '#3F2E21',
    accentHex: '#34D399',
    metalHex: '#A16207',
    emissiveHex: '#10B981',
    roughness: 0.62,
    metalness: 0.14,
    auraEffect: 'none',
    starterOwned: true,
    unlockXpRequired: 0,
    unlockRequirementLabel: 'Included in Starter Wardrobe',
  },

  // 4. WARRIOR COLLECTION
  {
    id: 'skin-warrior-vanguard',
    name: 'Obsidian Vanguard Plate',
    collectionId: 'warrior',
    rarity: 'Legendary',
    silhouette: 'warrior-vanguard',
    categories: ['male', 'female', 'fantasy'],
    description: 'Heavy forged gunmetal plate armor with crimson war-cape, spiked pauldrons, and ember core.',
    details: ['Forged layered pauldrons', 'Chest plate cuirass', 'Ember blade scabbard'],
    primaryHex: '#273043',
    secondaryHex: '#111622',
    accentHex: '#EF4444',
    metalHex: '#94A3B8',
    emissiveHex: '#F97316',
    roughness: 0.24,
    metalness: 0.88,
    auraEffect: 'royal-gold',
    starterOwned: false,
    unlockXpRequired: 400,
    unlockRequirementLabel: 'Reach 400 Explorer XP',
  },
  {
    id: 'skin-warrior-valkyrie',
    name: 'Silverwing Sentinel',
    collectionId: 'warrior',
    rarity: 'Epic',
    silhouette: 'warrior-valkyrie',
    categories: ['male', 'female', 'fantasy'],
    description: 'Polished titanium sentinel cuirass with winged shoulder blades and azure cloth tabard.',
    details: ['Winged titanium shoulders', 'Azure war tabard', 'Polished greaves'],
    primaryHex: '#CBD5E1',
    secondaryHex: '#1D4ED8',
    accentHex: '#38BDF8',
    metalHex: '#E2E8F0',
    emissiveHex: '#38BDF8',
    roughness: 0.2,
    metalness: 0.85,
    auraEffect: 'starlight',
    starterOwned: false,
    unlockXpRequired: 250,
    unlockRequirementLabel: 'Reach 250 Explorer XP',
  },

  // 5. STREETWEAR COLLECTION
  {
    id: 'skin-streetwear-apex',
    name: 'Zynora Studio Tech-Parka',
    collectionId: 'streetwear',
    rarity: 'Common',
    silhouette: 'streetwear-apex',
    categories: ['male', 'female', 'fantasy'],
    description: 'Oversized structured urban shell parka with contrast tactical straps, cargo pants, and studio sneakers.',
    details: ['Structured parka collar', 'Utility chest harness', 'Reflective piping'],
    primaryHex: '#1E293B',
    secondaryHex: '#0F172A',
    accentHex: '#38BDF8',
    metalHex: '#94A3B8',
    emissiveHex: '#38BDF8',
    roughness: 0.56,
    metalness: 0.12,
    auraEffect: 'none',
    starterOwned: true,
    unlockXpRequired: 0,
    unlockRequirementLabel: 'Included in Starter Wardrobe',
  },
  {
    id: 'skin-streetwear-metro',
    name: 'District 7 Varsity Luxe',
    collectionId: 'streetwear',
    rarity: 'Rare',
    silhouette: 'streetwear-metro',
    categories: ['male', 'female', 'fantasy'],
    description: 'Two-tone varsity bomber with embroidered sleeves, layered chain, and sculpted street boots.',
    details: ['Contrast varsity sleeves', 'Layered street chain', 'Studio headphone collar'],
    primaryHex: '#18181B',
    secondaryHex: '#E2E8F0',
    accentHex: '#F43F5E',
    metalHex: '#E2E8F0',
    emissiveHex: '#FB7185',
    roughness: 0.52,
    metalness: 0.16,
    auraEffect: 'none',
    starterOwned: true,
    unlockXpRequired: 0,
    unlockRequirementLabel: 'Included in Starter Wardrobe',
  },

  // 6. SPACE COLLECTION
  {
    id: 'skin-space-astronaut',
    name: 'Orbital Vanguard EVA',
    collectionId: 'space',
    rarity: 'Epic',
    silhouette: 'space-astronaut',
    categories: ['male', 'female', 'fantasy'],
    description: 'Ceramic-white planetary EVA pressure suit with gold-reflective collar ring and dual ion jetpack.',
    details: ['Dual ion thruster pack', 'Chest life-support HUD', 'Pressurized shoulder rings'],
    primaryHex: '#F1F5F9',
    secondaryHex: '#1E293B',
    accentHex: '#38BDF8',
    metalHex: '#F59E0B',
    emissiveHex: '#22D3EE',
    roughness: 0.25,
    metalness: 0.58,
    auraEffect: 'starlight',
    starterOwned: false,
    unlockXpRequired: 280,
    unlockRequirementLabel: 'Reach 280 Explorer XP',
  },
  {
    id: 'skin-space-nova',
    name: 'Nova Star-Pilot',
    collectionId: 'space',
    rarity: 'Rare',
    silhouette: 'space-nova-pilot',
    categories: ['male', 'female', 'fantasy'],
    description: 'Deep cobalt flight suit with titanium harness, telemetry shoulder fins, and glowing flight boots.',
    details: ['Flight harness straps', 'Aero shoulder fins', 'Telemetry wrist pad'],
    primaryHex: '#0F294A',
    secondaryHex: '#1E3A5F',
    accentHex: '#F59E0B',
    metalHex: '#CBD5E1',
    emissiveHex: '#FBBF24',
    roughness: 0.34,
    metalness: 0.45,
    auraEffect: 'none',
    starterOwned: false,
    unlockXpRequired: 150,
    unlockRequirementLabel: 'Reach 150 Explorer XP',
  },

  // 7. ADVENTURE COLLECTION
  {
    id: 'skin-adventure-ranger',
    name: 'Horizon Trailblazer',
    collectionId: 'adventure',
    rarity: 'Common',
    silhouette: 'adventure-ranger',
    categories: ['male', 'female', 'fantasy'],
    description: 'Weathered leather expedition coat with brass buckle bandolier, field scarf, and reinforced boots.',
    details: ['Cross-chest bandolier', 'Field explorer scarf', 'Reinforced trail pack'],
    primaryHex: '#5C3A21',
    secondaryHex: '#2A3B2E',
    accentHex: '#10B981',
    metalHex: '#D97706',
    emissiveHex: '#34D399',
    roughness: 0.68,
    metalness: 0.18,
    auraEffect: 'none',
    starterOwned: true,
    unlockXpRequired: 0,
    unlockRequirementLabel: 'Included in Starter Wardrobe',
  },
  {
    id: 'skin-adventure-expedition',
    name: 'Summit Alpine Scout',
    collectionId: 'adventure',
    rarity: 'Rare',
    silhouette: 'adventure-expedition',
    categories: ['male', 'female', 'fantasy'],
    description: 'Insulated terracotta alpine shell with climbing harness, thermal hood trim, and glacier boots.',
    details: ['Alpine climbing harness', 'Thermal shoulder pads', 'Expedition beacon'],
    primaryHex: '#C2410C',
    secondaryHex: '#1E293B',
    accentHex: '#FACC15',
    metalHex: '#94A3B8',
    emissiveHex: '#FDE047',
    roughness: 0.55,
    metalness: 0.2,
    auraEffect: 'none',
    starterOwned: false,
    unlockXpRequired: 120,
    unlockRequirementLabel: 'Reach 120 Explorer XP',
  },

  // 8. ANCIENT KINGDOM COLLECTION
  {
    id: 'skin-ancient-pharaoh',
    name: 'Solstice Sun-Keeper',
    collectionId: 'ancient-kingdom',
    rarity: 'Legendary',
    silhouette: 'ancient-pharaoh',
    categories: ['male', 'female', 'fantasy'],
    description: 'Burnished obsidian and beaten gold ceremonial collar armor with radiant sun-disc back crest.',
    details: ['Beaten gold broad collar', 'Floating sun-disc halo', 'Lapis gemstone inlay'],
    primaryHex: '#18181B',
    secondaryHex: '#1E3A8A',
    accentHex: '#F59E0B',
    metalHex: '#FBBF24',
    emissiveHex: '#F59E0B',
    roughness: 0.26,
    metalness: 0.82,
    auraEffect: 'royal-gold',
    starterOwned: false,
    unlockXpRequired: 380,
    unlockRequirementLabel: 'Reach 380 Explorer XP',
  },
  {
    id: 'skin-ancient-templar',
    name: 'Relic Citadel Guardian',
    collectionId: 'ancient-kingdom',
    rarity: 'Epic',
    silhouette: 'ancient-templar',
    categories: ['male', 'female', 'fantasy'],
    description: 'Engraved bronze-and-marble relic armor with carved stone shoulder crests and temple sash.',
    details: ['Bronze relic chestplate', 'Carved marble pauldrons', 'Temple mantle'],
    primaryHex: '#92400E',
    secondaryHex: '#E7E5E4',
    accentHex: '#22D3EE',
    metalHex: '#D97706',
    emissiveHex: '#38BDF8',
    roughness: 0.34,
    metalness: 0.72,
    auraEffect: 'arcane-runes',
    starterOwned: false,
    unlockXpRequired: 240,
    unlockRequirementLabel: 'Reach 240 Explorer XP',
  },

  // 9. CRYSTAL COLLECTION
  {
    id: 'skin-crystal-prism',
    name: 'Amethyst Prism Sovereign',
    collectionId: 'crystal',
    rarity: 'Legendary',
    silhouette: 'crystal-prism',
    categories: ['male', 'female', 'fantasy'],
    description: 'Iridescent crystalline armor with faceted amethyst shoulder spires and orbiting refractive shards.',
    details: ['Faceted crystal spires', 'Iridescent quartz coat', 'Orbiting prism shards'],
    primaryHex: '#581C87',
    secondaryHex: '#1E1B4B',
    accentHex: '#C084FC',
    metalHex: '#E9D5FF',
    emissiveHex: '#A855F7',
    roughness: 0.14,
    metalness: 0.42,
    auraEffect: 'crystal-shards',
    starterOwned: false,
    unlockXpRequired: 420,
    unlockRequirementLabel: 'Reach 420 Explorer XP',
  },
  {
    id: 'skin-crystal-aegis',
    name: 'Glacier Quartz Aegis',
    collectionId: 'crystal',
    rarity: 'Epic',
    silhouette: 'crystal-aegis',
    categories: ['male', 'female', 'fantasy'],
    description: 'Translucent glacier-blue mineral plating with frosted silver trim and floating ice crystals.',
    details: ['Glacier quartz plates', 'Frosted silver trim', 'Floating crystal crown'],
    primaryHex: '#0E7490',
    secondaryHex: '#0F172A',
    accentHex: '#67E8F9',
    metalHex: '#E2E8F0',
    emissiveHex: '#22D3EE',
    roughness: 0.16,
    metalness: 0.48,
    auraEffect: 'crystal-shards',
    starterOwned: false,
    unlockXpRequired: 260,
    unlockRequirementLabel: 'Reach 260 Explorer XP',
  },

  // 10. LEGENDARY ZYNORA COLLECTION
  {
    id: 'skin-zynora-prime',
    name: 'Zynora Aether Prime',
    collectionId: 'legendary-zynora',
    rarity: 'Mythic',
    silhouette: 'legendary-zynora-prime',
    categories: ['male', 'female', 'fantasy'],
    description: 'Flagship Mythic Zynora regalia featuring dual sculpted energy wings, floating twin celestial rings, and obsidian-platinum armor.',
    details: ['Articulated energy wings', 'Dual floating Zynora rings', 'Platinum-obsidian armor'],
    primaryHex: '#0F152B',
    secondaryHex: '#1D1147',
    accentHex: '#22D3EE',
    metalHex: '#E2E8F0',
    emissiveHex: '#7C5CFF',
    roughness: 0.18,
    metalness: 0.85,
    auraEffect: 'starlight',
    starterOwned: false,
    unlockXpRequired: 600,
    unlockRequirementLabel: 'Reach 600 Explorer XP — Mythic Rank',
  },
  {
    id: 'skin-zynora-celestial',
    name: 'Zynora Eclipse Paragon',
    collectionId: 'legendary-zynora',
    rarity: 'Mythic',
    silhouette: 'legendary-zynora-celestial',
    categories: ['male', 'female', 'fantasy'],
    description: 'Radiant rose-gold and void-indigo mythic armor crowned by a revolving starlight astrolabe and crystalline wings.',
    details: ['Revolving astrolabe halo', 'Rose-gold filigree armor', 'Mythic prism wings'],
    primaryHex: '#1B1033',
    secondaryHex: '#3B0764',
    accentHex: '#F472B6',
    metalHex: '#FBBF24',
    emissiveHex: '#EC4899',
    roughness: 0.16,
    metalness: 0.82,
    auraEffect: 'crystal-shards',
    starterOwned: false,
    unlockXpRequired: 750,
    unlockRequirementLabel: 'Reach 750 Explorer XP — Eclipse Legend',
  },
];

export const PREMIUM_AVATAR_SKIN_MAP: Record<string, PremiumAvatarSkinSpec> =
  PREMIUM_AVATAR_SKINS.reduce(
    (acc, skin) => {
      acc[skin.id] = skin;
      return acc;
    },
    {} as Record<string, PremiumAvatarSkinSpec>
  );

export const STARTER_OWNED_SKIN_IDS: string[] = PREMIUM_AVATAR_SKINS.filter(
  (s) => s.starterOwned
).map((s) => s.id);

// ============================================================================
// 6 PREMIUM AI PET COLLECTIONS
// ============================================================================

export interface PetCollectionSpec {
  id: PetCollectionId;
  name: string;
  tagline: string;
  accentHex: string;
  skinIds: PetSkinPresetId[];
  recommendedAccessory: string;
  recommendedOutfit: string;
}

export const PREMIUM_PET_COLLECTIONS: PetCollectionSpec[] = [
  {
    id: 'royal-pets',
    name: 'Royal Pets',
    tagline: 'Gilded sovereign coats, velvet capes & ceremonial crowns.',
    accentHex: '#F59E0B',
    skinIds: ['golden', 'solar-amber'],
    recommendedAccessory: 'crown',
    recommendedOutfit: 'cape',
  },
  {
    id: 'fantasy-pets',
    name: 'Fantasy Pets',
    tagline: 'Starlit prismatic fur, crystal wings & enchanted firefly trails.',
    accentHex: '#A78BFA',
    skinIds: ['crystal', 'galaxy', 'sakura-bloom'],
    recommendedAccessory: 'crystal-wings',
    recommendedOutfit: 'scarf',
  },
  {
    id: 'cyber-pets',
    name: 'Cyber Pets',
    tagline: 'Titanium-carbon shells, neon circuit seams & holo-visor optics.',
    accentHex: '#22D3EE',
    skinIds: ['neon', 'robotic', 'obsidian-chrome'],
    recommendedAccessory: 'cyber-shades',
    recommendedOutfit: 'harness',
  },
  {
    id: 'legendary-pets',
    name: 'Legendary Pets',
    tagline: 'Elemental inferno, glacier frost & shadow eclipse finishes.',
    accentHex: '#EC4899',
    skinIds: ['fire', 'ice', 'shadow'],
    recommendedAccessory: 'ember-ring',
    recommendedOutfit: 'cape',
  },
  {
    id: 'magical-pets',
    name: 'Magical Pets',
    tagline: 'Pastel starlight palettes, floating halos & arcane star hats.',
    accentHex: '#F472B6',
    skinIds: ['pastel', 'midnight-velvet', 'glacier-frost'],
    recommendedAccessory: 'star-aura',
    recommendedOutfit: 'collar',
  },
  {
    id: 'adventure-pets',
    name: 'Adventure Pets',
    tagline: 'Forest-ready natural coats, explorer hats & expedition vests.',
    accentHex: '#10B981',
    skinIds: ['signature', 'nature'],
    recommendedAccessory: 'explorer-hat',
    recommendedOutfit: 'vest',
  },
];
