import type {
  UniverseZoneId,
  UniverseZoneMeta,
  WorldProgressionState,
  WorldRelicSpec,
} from '../types/universe';

export const LIVING_UNIVERSE_ZONES: UniverseZoneMeta[] = [
  {
    id: 'social-plaza',
    name: 'Social Plaza',
    shortName: 'Plaza',
    subtitle: 'Central public meeting amphitheater, Avatar & Pet showcase stage, and Activity Kiosk.',
    accentHex: '#22D3EE',
    center: [0, 0],
    spawn: [0, 5.5],
    radius: 22,
    landmarks: ['Avatar Showcase Stage', 'Universe Map Kiosk', 'Multiplayer Presence Beacon'],
  },
  {
    id: 'central-city',
    name: 'Zynora Central City',
    shortName: 'Central City',
    subtitle: 'Futuristic neon towers, interactive glass Creator Hub doors, and luminous avenues.',
    accentHex: '#7C5CFF',
    center: [0, -48],
    spawn: [0, -34],
    radius: 26,
    landmarks: ['Zynora Spire', 'Creator Hub Glass Doors', 'Hover-Tram Arch'],
  },
  {
    id: 'nature-valley',
    name: 'Nature Valley',
    shortName: 'Nature Valley',
    subtitle: 'Sculpted mountain ridge, animated glowing waterfall, forest groves, and timber bridge.',
    accentHex: '#10B981',
    center: [52, 0],
    spawn: [36, 0],
    radius: 26,
    landmarks: ['Cascading Waterfall', 'Sakura & Pine Groves', 'Valley Overlook Bridge'],
  },
  {
    id: 'fantasy-island',
    name: 'Fantasy Island',
    shortName: 'Fantasy Island',
    subtitle: 'Floating crystal islands, light-bridge skywalk, rotating rune rings, and prism sanctuary.',
    accentHex: '#C084FC',
    center: [0, 50],
    spawn: [0, 32],
    radius: 26,
    landmarks: ['Crystal Light-Bridge', 'Floating Rune Rings', 'Starlight Sanctuary'],
    rewardHint: 'Discover to unlock Starlight Crown (Avatar)',
  },
  {
    id: 'adventure-zone',
    name: 'Adventure Zone',
    shortName: 'Adventure Zone',
    subtitle: 'Ancient canyon trails, 3-monolith Rune Light Puzzle, jump pads, and hidden Treasure Chest.',
    accentHex: '#F59E0B',
    center: [-52, 0],
    spawn: [-36, 0],
    radius: 26,
    landmarks: ['3 Ancient Rune Monoliths', 'Jump Challenge Ledges', 'Sealed Treasure Chest'],
    rewardHint: 'Solve Rune Puzzle to unlock Nebula Mantle (Avatar)',
  },
];

export const UNIVERSE_ZONE_MAP: Record<UniverseZoneId, UniverseZoneMeta> =
  LIVING_UNIVERSE_ZONES.reduce(
    (acc, z) => {
      acc[z.id] = z;
      return acc;
    },
    {} as Record<UniverseZoneId, UniverseZoneMeta>
  );

export const WORLD_RELICS: WorldRelicSpec[] = [
  {
    id: 'relic-plaza-spark',
    zoneId: 'social-plaza',
    name: 'Plaza Harmony Shard',
    position: [11, -8],
    xpReward: 75,
  },
  {
    id: 'relic-city-prism',
    zoneId: 'central-city',
    name: 'Neon Spire Data Crystal',
    position: [12, -52],
    xpReward: 100,
  },
  {
    id: 'relic-valley-dew',
    zoneId: 'nature-valley',
    name: 'Waterfall Dew Relic',
    position: [58, -11],
    xpReward: 100,
  },
  {
    id: 'relic-island-star',
    zoneId: 'fantasy-island',
    name: 'Aether Floating Prism',
    position: [0, 56],
    xpReward: 120,
  },
  {
    id: 'relic-canyon-core',
    zoneId: 'adventure-zone',
    name: 'Ancient Canyon Relic',
    position: [-56, 12],
    xpReward: 120,
  },
];

export const WORLD_COSMETIC_REWARDS: {
  key: string;
  target: 'avatar' | 'pet';
  label: string;
  requirementText: string;
  check: (p: WorldProgressionState) => boolean;
}[] = [
  {
    key: 'avatar:hat:crown',
    target: 'avatar',
    label: 'Starlight Crown (Avatar Hat)',
    requirementText: 'Discover Fantasy Island',
    check: (p) => p.discoveredZones.includes('fantasy-island'),
  },
  {
    key: 'avatar:acc:cape',
    target: 'avatar',
    label: 'Nebula Mantle (Avatar Cape)',
    requirementText: 'Complete the Adventure Zone Rune Puzzle',
    check: (p) => p.completedChallenges.includes('adventure-rune-puzzle'),
  },
  {
    key: 'pet:acc:star-aura',
    target: 'pet',
    label: 'Starlight Aura (Pet Special FX)',
    requirementText: 'Collect at least 2 World Relics',
    check: (p) => p.collectedRelics.length >= 2,
  },
  {
    key: 'avatar:bag:jet-pack',
    target: 'avatar',
    label: 'Glider Jet-Pack (Avatar Bag)',
    requirementText: 'Collect at least 3 World Relics',
    check: (p) => p.collectedRelics.length >= 3,
  },
  {
    key: 'pet:skin:golden',
    target: 'pet',
    label: 'Royal Golden Skin (AI Pet)',
    requirementText: 'Discover all 5 Living Universe zones',
    check: (p) => p.discoveredZones.length >= 5,
  },
];

export function computeExplorerRank(xp: number): string {
  if (xp >= 700) return 'Universe Luminary';
  if (xp >= 450) return 'Starlight Pathfinder';
  if (xp >= 250) return 'Horizon Voyager';
  if (xp >= 100) return 'Realm Scout';
  return 'Zynora Newcomer';
}

export function createDefaultWorldProgression(userId: string): WorldProgressionState {
  return {
    userId,
    xp: 40,
    rank: computeExplorerRank(40),
    discoveredZones: ['social-plaza'],
    collectedRelics: [],
    completedChallenges: [],
    unlockedCosmetics: [],
    dailyChallengeDate: null,
    updatedAt: new Date().toISOString(),
  };
}

export function detectZoneAtPosition(x: number, z: number): UniverseZoneId {
  let nearest: UniverseZoneId = 'social-plaza';
  let bestDist = Infinity;
  for (const zone of LIVING_UNIVERSE_ZONES) {
    const dx = x - zone.center[0];
    const dz = z - zone.center[1];
    const d = Math.hypot(dx, dz);
    if (d < bestDist) {
      bestDist = d;
      nearest = zone.id;
    }
  }
  return nearest;
}

export function evaluateUnlockedCosmetics(progress: WorldProgressionState): string[] {
  const unlocked = new Set(progress.unlockedCosmetics);
  for (const reward of WORLD_COSMETIC_REWARDS) {
    if (reward.check(progress)) {
      unlocked.add(reward.key);
    }
  }
  return Array.from(unlocked);
}
