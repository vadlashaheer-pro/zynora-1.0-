import type {
  PersonalWorldState,
  WorldCatalogId,
  WorldCatalogItem,
  WorldEnvironmentPresetId,
  WorldPlacedItem,
} from '../types/world';

export interface EnvironmentPresetConfig {
  id: WorldEnvironmentPresetId;
  name: string;
  subtitle: string;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunHex: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  rimHex: number;
  rimIntensity: number;
  grassHex: number;
  grassAccentHex: number;
  waterHex: number;
  houseWallHex: number;
  swatch: string;
}

export const WORLD_ENVIRONMENT_PRESETS: Record<
  WorldEnvironmentPresetId,
  EnvironmentPresetConfig
> = {
  'twilight-sanctuary': {
    id: 'twilight-sanctuary',
    name: 'Twilight Sanctuary',
    subtitle: 'Midnight cosmos with luminous garden glow',
    skyHex: 0x0b1024,
    fogHex: 0x0b1024,
    fogDensity: 0.014,
    hemiSkyHex: 0x7dd3fc,
    hemiGroundHex: 0x161c36,
    hemiIntensity: 1.05,
    sunHex: 0xe9ddff,
    sunIntensity: 1.75,
    sunPos: [16, 22, 14],
    rimHex: 0x7c5cff,
    rimIntensity: 1.25,
    grassHex: 0x1c3832,
    grassAccentHex: 0x264d44,
    waterHex: 0x155e75,
    houseWallHex: 0xdbe2f0,
    swatch: 'from-[#1E1B4B] via-[#7C5CFF] to-[#22D3EE]',
  },
  'golden-dawn': {
    id: 'golden-dawn',
    name: 'Golden Dawn',
    subtitle: 'Warm sunlit estate & emerald meadow',
    skyHex: 0x8bc5e8,
    fogHex: 0xaad4eb,
    fogDensity: 0.011,
    hemiSkyHex: 0xdff4ff,
    hemiGroundHex: 0x3b5c37,
    hemiIntensity: 1.35,
    sunHex: 0xfff1d0,
    sunIntensity: 2.35,
    sunPos: [20, 26, 16],
    rimHex: 0x60a5fa,
    rimIntensity: 0.65,
    grassHex: 0x3f7d44,
    grassAccentHex: 0x529b55,
    waterHex: 0x0ea5e9,
    houseWallHex: 0xf4f1ea,
    swatch: 'from-[#FDE68A] via-[#60A5FA] to-[#34D399]',
  },
  'aurora-grove': {
    id: 'aurora-grove',
    name: 'Aurora Grove',
    subtitle: 'Northern cyan sky & crystalline pond',
    skyHex: 0x0a1c2b,
    fogHex: 0x0c2131,
    fogDensity: 0.013,
    hemiSkyHex: 0x67e8f9,
    hemiGroundHex: 0x132732,
    hemiIntensity: 1.15,
    sunHex: 0xcffafe,
    sunIntensity: 1.85,
    sunPos: [-15, 21, 16],
    rimHex: 0x22d3ee,
    rimIntensity: 1.35,
    grassHex: 0x1b4342,
    grassAccentHex: 0x245d59,
    waterHex: 0x0891b2,
    houseWallHex: 0xe2eef5,
    swatch: 'from-[#0F766E] via-[#22D3EE] to-[#818CF8]',
  },
  'sunset-terrace': {
    id: 'sunset-terrace',
    name: 'Sunset Terrace',
    subtitle: 'Amber-violet dusk & warm villa lanterns',
    skyHex: 0x2a1b36,
    fogHex: 0x35203f,
    fogDensity: 0.013,
    hemiSkyHex: 0xfdba74,
    hemiGroundHex: 0x261a2c,
    hemiIntensity: 1.1,
    sunHex: 0xffb36b,
    sunIntensity: 2.1,
    sunPos: [-22, 13, 12],
    rimHex: 0xc084fc,
    rimIntensity: 1.15,
    grassHex: 0x354b32,
    grassAccentHex: 0x4b633d,
    waterHex: 0x1d4e6b,
    houseWallHex: 0xf1e6de,
    swatch: 'from-[#F97316] via-[#EC4899] to-[#4C1D95]',
  },
};

export const HOUSE_ACCENT_SWATCHES = [
  { hex: '#7C5CFF', label: 'Electric Violet' },
  { hex: '#22D3EE', label: 'Glacier Cyan' },
  { hex: '#3B82F6', label: 'Orbital Blue' },
  { hex: '#F59E0B', label: 'Warm Amber' },
  { hex: '#10B981', label: 'Emerald Mint' },
  { hex: '#EC4899', label: 'Solar Rose' },
];

export const WORLD_CATALOG: WorldCatalogItem[] = [
  {
    id: 'pet-bed',
    name: 'Cozy Pet Bed',
    category: 'Pet',
    interactiveKind: 'pet-bed',
    radius: 1.05,
    defaultColor: '#7C5CFF',
    description: 'Cushioned resting nest where Aether can curl up and sleep.',
    petReaction: 'sleep',
  },
  {
    id: 'bouncy-ball',
    name: 'Playground Ball',
    category: 'Play',
    interactiveKind: 'ball',
    radius: 0.45,
    defaultColor: '#22D3EE',
    description: 'Interactive glowing ball that rolls and bounces when Aether nudges it.',
    petReaction: 'celebrate',
  },
  {
    id: 'star-toy',
    name: 'Hologram Star Toy',
    category: 'Play',
    interactiveKind: 'toy',
    radius: 0.65,
    defaultColor: '#F59E0B',
    description: 'Spinning star prism toy that makes Aether leap and play.',
    petReaction: 'jump',
  },
  {
    id: 'agility-hoop',
    name: 'Agility Jump Hoop',
    category: 'Play',
    interactiveKind: 'toy',
    radius: 0.72,
    defaultColor: '#EC4899',
    description: 'Luminous playground ring for Aether jump tricks.',
    petReaction: 'jump',
  },
  {
    id: 'lounge-chair',
    name: 'Modern Lounge Chair',
    category: 'Furniture',
    interactiveKind: 'furniture',
    radius: 0.9,
    defaultColor: '#3B82F6',
    description: 'Sculpted terrace chair where Aether relaxes beside you.',
    petReaction: 'sit',
  },
  {
    id: 'coffee-table',
    name: 'Terrace Side Table',
    category: 'Furniture',
    interactiveKind: 'furniture',
    radius: 0.8,
    defaultColor: '#22D3EE',
    description: 'Low architectural glass-top table with soft ambient base light.',
    petReaction: 'think',
  },
  {
    id: 'garden-bench',
    name: 'Garden Timber Bench',
    category: 'Garden',
    interactiveKind: 'bench',
    radius: 1.1,
    defaultColor: '#D97706',
    description: 'Warm cedar-and-steel bench overlooking the paths and fountain.',
    petReaction: 'sit',
  },
  {
    id: 'neon-plant',
    name: 'Luminous Fern Planter',
    category: 'Garden',
    interactiveKind: 'plant',
    radius: 0.65,
    defaultColor: '#10B981',
    description: 'Botanical planter that shimmers with pollen motes when inspected.',
    petReaction: 'listen',
  },
  {
    id: 'blossom-planter',
    name: 'Blossom Bonsai Urn',
    category: 'Garden',
    interactiveKind: 'plant',
    radius: 0.7,
    defaultColor: '#EC4899',
    description: 'Sculpted flowering garden planter with drifting petal accents.',
    petReaction: 'wave',
  },
  {
    id: 'glow-lantern',
    name: 'Pathway Light Bollard',
    category: 'Garden',
    interactiveKind: 'furniture',
    radius: 0.42,
    defaultColor: '#22D3EE',
    description: 'Architectural garden lantern that casts a warm accent glow.',
    petReaction: 'think',
  },
];

export const WORLD_CATALOG_MAP: Record<WorldCatalogId, WorldCatalogItem> = WORLD_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<WorldCatalogId, WorldCatalogItem>
);

export const DEFAULT_PLACED_ITEMS: WorldPlacedItem[] = [
  {
    id: 'item-pet-bed-main',
    catalogId: 'pet-bed',
    label: 'Aether Resting Nest',
    x: -7.4,
    z: -4.2,
    rotationY: 0.4,
    colorHex: '#7C5CFF',
  },
  {
    id: 'item-ball-main',
    catalogId: 'bouncy-ball',
    label: 'Playground Ball',
    x: 4.8,
    z: 6.4,
    rotationY: 0,
    colorHex: '#22D3EE',
  },
  {
    id: 'item-hoop-main',
    catalogId: 'agility-hoop',
    label: 'Agility Jump Hoop',
    x: 7.4,
    z: 6.8,
    rotationY: -0.55,
    colorHex: '#EC4899',
  },
  {
    id: 'item-star-toy',
    catalogId: 'star-toy',
    label: 'Hologram Star Toy',
    x: 2.6,
    z: 8.6,
    rotationY: 0.2,
    colorHex: '#F59E0B',
  },
  {
    id: 'item-bench-fountain',
    catalogId: 'garden-bench',
    label: 'Fountain View Bench',
    x: 4.6,
    z: -5.4,
    rotationY: -0.55,
    colorHex: '#D97706',
  },
  {
    id: 'item-bench-garden',
    catalogId: 'garden-bench',
    label: 'South Garden Bench',
    x: -5.6,
    z: 6.6,
    rotationY: 0.72,
    colorHex: '#D97706',
  },
  {
    id: 'item-lounge-patio',
    catalogId: 'lounge-chair',
    label: 'Terrace Lounge Chair',
    x: -5.0,
    z: -1.1,
    rotationY: 0.5,
    colorHex: '#3B82F6',
  },
  {
    id: 'item-plant-entry',
    catalogId: 'neon-plant',
    label: 'Entry Luminous Fern',
    x: 2.7,
    z: -2.4,
    rotationY: 0,
    colorHex: '#10B981',
  },
  {
    id: 'item-blossom-west',
    catalogId: 'blossom-planter',
    label: 'Blossom Bonsai Urn',
    x: -8.6,
    z: 2.2,
    rotationY: 0.4,
    colorHex: '#EC4899',
  },
  {
    id: 'item-lantern-east',
    catalogId: 'glow-lantern',
    label: 'Fountain Path Lantern',
    x: 3.4,
    z: 1.8,
    rotationY: 0,
    colorHex: '#22D3EE',
  },
];

export const EXPLORE_WAYPOINTS: { id: string; label: string; x: number; z: number }[] = [
  { id: 'terrace', label: 'House Terrace', x: -1.5, z: -1.0 },
  { id: 'living-room', label: 'Inside Modern Home', x: -1.5, z: -7.5 },
  { id: 'pet-nook', label: 'Pet Resting Area', x: -6.4, z: -3.2 },
  { id: 'courtyard', label: 'Central Garden Path', x: 0.4, z: 2.6 },
  { id: 'fountain-plaza', label: 'Fountain Pond', x: 5.1, z: -1.2 },
  { id: 'playground', label: 'Pet Playground', x: 5.5, z: 7.4 },
  { id: 'west-garden', label: 'Blossom Grove', x: -6.8, z: 4.4 },
];

export function normalizeOwnerKey(emailOrHandle?: string): string {
  const cleaned = (emailOrHandle || 'guest')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@._-]/g, '');
  return cleaned || 'guest';
}

export function createDefaultPersonalWorld(
  ownerKey: string,
  displayName?: string
): PersonalWorldState {
  const cleanFirst = (displayName || 'My').trim().split(/\s+/)[0] || 'My';
  const worldName =
    cleanFirst.toLowerCase() === 'my' ? 'Zynora Personal Villa' : `${cleanFirst}'s Sanctuary Home`;

  return {
    ownerKey: normalizeOwnerKey(ownerKey),
    worldName,
    presetId: 'twilight-sanctuary',
    houseAccentColor: '#7C5CFF',
    lightingMood: 'balanced',
    lightIntensity: 1.0,
    placedItems: DEFAULT_PLACED_ITEMS.map((item) => ({ ...item })),
    savedLayouts: [],
    updatedAt: new Date().toISOString(),
  };
}
