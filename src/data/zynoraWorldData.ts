import type {
  BuildCatalogId,
  BuildItemSpec,
  InteriorStyleConfig,
  MysteryCase,
  UserBuildingProject,
  UserMysteryProgress,
  WorldNpcSpec,
  WorldRegionId,
  ZynoraRegionSpec,
} from '../types/zynoraWorld';

// ============================================================================
// 5 INTERCONNECTED OPEN-WORLD REGIONS (260x260 SEAMLESS WORLD)
// ============================================================================

export const ZYNORA_REGIONS: ZynoraRegionSpec[] = [
  {
    id: 'modern-city',
    name: 'Modern City',
    subtitle: 'Skyline Towers, Neon Plaza & Waterfront Café',
    description:
      'Glass skyscrapers, illuminated crosswalks, urban parks, boutique cafés, residential lofts, and a sweeping pedestrian bridge linking every district.',
    center: [0, -10],
    spawnPoint: [0, 8],
    radius: 44,
    accentHex: '#22D3EE',
    skyHex: '#7FB2E5',
    fogHex: '#93B9DF',
    groundHex: '#3A4458',
    mapCoords: { x: 50, y: 50 },
    landmarks: ['Skyline Spire', 'Aurora Café Plaza', 'Creator Loft (Enterable)', 'Metro Bridge'],
    audioBiome: 'city',
    xpReward: 75,
  },
  {
    id: 'forest-region',
    name: 'Forest Region',
    subtitle: 'Whispering Pines, Waterfall & Sunken Shrine',
    description:
      'Layered evergreen canopies, a cascading mountain waterfall, winding river with timber bridges, natural limestone cavern, campsite, and moss-covered ruins.',
    center: [-72, -30],
    spawnPoint: [-58, -18],
    radius: 46,
    accentHex: '#10B981',
    skyHex: '#84C5B4',
    fogHex: '#8DBEA9',
    groundHex: '#2F6847',
    mapCoords: { x: 18, y: 42 },
    landmarks: ['Cascade Waterfall', 'Ancient Shrine Ruins', 'Echo Cavern', 'Pinewood Campsite'],
    audioBiome: 'forest',
    xpReward: 95,
  },
  {
    id: 'village-region',
    name: 'Village Region',
    subtitle: 'Sunlit Cottages, Windmill & Harvest Market',
    description:
      'Warm timber cottages, turning windmill sails, golden wheat and pumpkin farm plots, colorful market stalls, a stone wishing well, and blooming gardens.',
    center: [72, -26],
    spawnPoint: [56, -18],
    radius: 44,
    accentHex: '#F59E0B',
    skyHex: '#93C5FD',
    fogHex: '#B6D3EE',
    groundHex: '#5D8A44',
    mapCoords: { x: 82, y: 44 },
    landmarks: ['Hilltop Windmill', 'Harvest Market Square', 'Stone Wishing Well', 'Cottage Lane'],
    audioBiome: 'village',
    xpReward: 95,
  },
  {
    id: 'fantasy-kingdom',
    name: 'Fantasy Kingdom',
    subtitle: 'Crystal Citadel, Floating Isles & Arcane Spire',
    description:
      'A soaring spired castle perched above glowing mushroom groves, levitating rune islands, an ancient arcane observatory, and a shimmering starlight river.',
    center: [0, -86],
    spawnPoint: [0, -64],
    radius: 48,
    accentHex: '#A855F7',
    skyHex: '#6366F1',
    fogHex: '#7B74D6',
    groundHex: '#3B3569',
    mapCoords: { x: 50, y: 15 },
    landmarks: ['Starlight Citadel', 'Floating Crystal Isles', 'Arcane Observatory', 'Luminous Grove'],
    audioBiome: 'fantasy',
    xpReward: 120,
  },
  {
    id: 'island-paradise',
    name: 'Island Paradise',
    subtitle: 'Turquoise Lagoon, Palms & Coastal Lighthouse',
    description:
      'Sun-warmed golden sand beaches, gentle turquoise waves, swaying coconut palms, overwater resort bungalows, wooden boat piers, and a hidden sea cove.',
    center: [0, 68],
    spawnPoint: [0, 48],
    radius: 46,
    accentHex: '#06B6D4',
    skyHex: '#5EC8F2',
    fogHex: '#8EDCF5',
    groundHex: '#E5C687',
    mapCoords: { x: 50, y: 84 },
    landmarks: ['Lagoon Resort Pier', 'Tide-Locked Lighthouse', 'Palm Cove', 'Sailboat Marina'],
    audioBiome: 'island',
    xpReward: 110,
  },
];

export const ZYNORA_REGION_MAP: Record<WorldRegionId, ZynoraRegionSpec> = ZYNORA_REGIONS.reduce(
  (acc, r) => {
    acc[r.id] = r;
    return acc;
  },
  {} as Record<WorldRegionId, ZynoraRegionSpec>
);

export function detectRegionAt(x: number, z: number): ZynoraRegionSpec {
  let nearest = ZYNORA_REGIONS[0];
  let bestDist = Infinity;
  for (const r of ZYNORA_REGIONS) {
    const dx = x - r.center[0];
    const dz = z - r.center[1];
    const d = Math.hypot(dx, dz);
    if (d < bestDist) {
      bestDist = d;
      nearest = r;
    }
  }
  return nearest;
}

// ============================================================================
// BUILD MODE LIBRARY (28 COMPOSITE 3D ITEMS ACROSS 4 CATEGORIES)
// ============================================================================

export const BUILD_CATALOG: BuildItemSpec[] = [
  // STRUCTURES (8)
  {
    id: 'wall-modern',
    name: 'Architectural Wall',
    category: 'structures',
    description: 'Clean stone-and-trim modular wall panel with baseboard.',
    defaultColor: '#E2E8F0',
    footprintRadius: 1.6,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'floor-tile',
    name: 'Timber & Stone Floor',
    category: 'structures',
    description: '4×4m foundation platform for custom houses and patios.',
    defaultColor: '#B08968',
    footprintRadius: 2.0,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'pitched-roof',
    name: 'Gabled Roof Section',
    category: 'structures',
    description: 'Sloped tiled roof cap with ridge beam.',
    defaultColor: '#7F4F3B',
    footprintRadius: 2.0,
    defaultScale: 1,
  },
  {
    id: 'doorway-frame',
    name: 'Entry Doorway',
    category: 'structures',
    description: 'Framed architectural door with brass handle and transom.',
    defaultColor: '#8B5E3C',
    footprintRadius: 1.5,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'window-wall',
    name: 'Panoramic Window Wall',
    category: 'structures',
    description: 'Framed wall segment with sunlit glazed window panes.',
    defaultColor: '#CBD5E1',
    footprintRadius: 1.6,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'timber-stairs',
    name: 'Staircase',
    category: 'structures',
    description: 'Multi-step wooden staircase with side handrails.',
    defaultColor: '#A47148',
    footprintRadius: 1.5,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'garden-fence',
    name: 'Picket Fence',
    category: 'structures',
    description: 'Charming wooden boundary fence with vertical posts.',
    defaultColor: '#D6C7B2',
    footprintRadius: 1.4,
    defaultScale: 1,
  },
  {
    id: 'arch-gate',
    name: 'Stone Arch Gate',
    category: 'structures',
    description: 'Ornamental archway with twin lantern pillars.',
    defaultColor: '#94A3B8',
    footprintRadius: 1.9,
    defaultScale: 1,
  },

  // FURNITURE (7)
  {
    id: 'cozy-bed',
    name: 'Studio Canopy Bed',
    category: 'furniture',
    description: 'Plush quilted bed with headboard and pillows.',
    defaultColor: '#6366F1',
    footprintRadius: 1.35,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'lounge-sofa',
    name: 'Modern Lounge Sofa',
    category: 'furniture',
    description: 'Three-seat cushioned sofa with wooden legs.',
    defaultColor: '#3B82F6',
    footprintRadius: 1.3,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'dining-table',
    name: 'Oak Dining Table',
    category: 'furniture',
    description: 'Crafted timber table with centerpiece vase.',
    defaultColor: '#9C6644',
    footprintRadius: 1.2,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'accent-chair',
    name: 'Accent Lounge Chair',
    category: 'furniture',
    description: 'Curved reading chair with soft upholstery.',
    defaultColor: '#10B981',
    footprintRadius: 0.75,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'bookshelf-unit',
    name: 'Library Bookshelf',
    category: 'furniture',
    description: 'Tall wooden bookcase stocked with colorful volumes.',
    defaultColor: '#7F5539',
    footprintRadius: 1.0,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'storage-cabinet',
    name: 'Sideboard Cabinet',
    category: 'furniture',
    description: 'Low credenza cabinet with metallic pulls and decor.',
    defaultColor: '#475569',
    footprintRadius: 1.0,
    defaultScale: 1,
    supportsInterior: true,
  },
  {
    id: 'floor-lamp',
    name: 'Warm Studio Lamp',
    category: 'furniture',
    description: 'Glowing designer standing lamp for cozy interiors.',
    defaultColor: '#F59E0B',
    footprintRadius: 0.65,
    defaultScale: 1,
    supportsInterior: true,
  },

  // OUTDOOR (7)
  {
    id: 'oak-tree',
    name: 'Broadleaf Oak Tree',
    category: 'outdoor',
    description: 'Lush multi-cluster shade tree for gardens and plazas.',
    defaultColor: '#2E8B57',
    footprintRadius: 1.6,
    defaultScale: 1,
  },
  {
    id: 'pine-tree',
    name: 'Alpine Pine Tree',
    category: 'outdoor',
    description: 'Tiered evergreen conifer suited to forests and hills.',
    defaultColor: '#1F6F50',
    footprintRadius: 1.4,
    defaultScale: 1,
  },
  {
    id: 'flower-bed',
    name: 'Blooming Flower Bed',
    category: 'outdoor',
    description: 'Stone-bordered planter filled with bright blossoms.',
    defaultColor: '#EC4899',
    footprintRadius: 1.1,
    defaultScale: 1,
  },
  {
    id: 'stone-fountain',
    name: 'Tiered Water Fountain',
    category: 'outdoor',
    description: 'Carved stone basin with shimmering turquoise water.',
    defaultColor: '#22D3EE',
    footprintRadius: 1.7,
    defaultScale: 1,
  },
  {
    id: 'park-bench',
    name: 'Slatted Park Bench',
    category: 'outdoor',
    description: 'Wrought-iron and timber bench for scenic overlooks.',
    defaultColor: '#8B5E3C',
    footprintRadius: 1.1,
    defaultScale: 1,
  },
  {
    id: 'street-lamp',
    name: 'Lantern Street Lamp',
    category: 'outdoor',
    description: 'Tall illuminated street lamp with warm glowing globe.',
    defaultColor: '#FDE047',
    footprintRadius: 0.7,
    defaultScale: 1,
  },
  {
    id: 'garden-pergola',
    name: 'Timber Garden Pergola',
    category: 'outdoor',
    description: 'Four-post shaded pergola draped with greenery.',
    defaultColor: '#9C6644',
    footprintRadius: 2.1,
    defaultScale: 1,
  },

  // SPECIAL STRUCTURES (6)
  {
    id: 'castle-tower',
    name: 'Citadel Keep Tower',
    category: 'special',
    description: 'Stone fantasy turret with peaked spire and banner.',
    defaultColor: '#6D5BD0',
    footprintRadius: 2.4,
    defaultScale: 1,
  },
  {
    id: 'arcane-spire',
    name: 'Arcane Crystal Spire',
    category: 'special',
    description: 'Levitating crystal obelisk surrounded by rune rings.',
    defaultColor: '#A855F7',
    footprintRadius: 1.9,
    defaultScale: 1,
  },
  {
    id: 'timber-bridge',
    name: 'Arched Footbridge',
    category: 'special',
    description: 'Curved timber bridge with rope posts for crossing streams.',
    defaultColor: '#A47148',
    footprintRadius: 2.6,
    defaultScale: 1,
  },
  {
    id: 'market-stall',
    name: 'Artisan Shop Stall',
    category: 'special',
    description: 'Striped-awning market booth with display counter and crates.',
    defaultColor: '#EF4444',
    footprintRadius: 2.0,
    defaultScale: 1,
  },
  {
    id: 'windmill-plot',
    name: 'Farm Garden Plot',
    category: 'special',
    description: 'Raised fertile crop rows with golden wheat & pumpkins.',
    defaultColor: '#EAB308',
    footprintRadius: 2.2,
    defaultScale: 1,
  },
  {
    id: 'community-gazebo',
    name: 'Lakeside Gazebo',
    category: 'special',
    description: 'Hexagonal pavilion with domed roof and lantern core.',
    defaultColor: '#38BDF8',
    footprintRadius: 2.4,
    defaultScale: 1,
  },
];

export const BUILD_CATALOG_MAP: Record<BuildCatalogId, BuildItemSpec> = BUILD_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BuildCatalogId, BuildItemSpec>
);

export const BUILD_SWATCH_COLORS = [
  '#E2E8F0',
  '#9C6644',
  '#3B82F6',
  '#7C5CFF',
  '#22D3EE',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#EF4444',
  '#334155',
];

export const DEFAULT_INTERIOR_STYLE: InteriorStyleConfig = {
  wallColor: '#E6EAF2',
  floorColor: '#9C714D',
  lightingTone: 'warm',
};

export function createDefaultBuildingProject(userId: string): UserBuildingProject {
  const now = new Date().toISOString();
  return {
    id: `bld_${userId.replace(/[^a-z0-9]/gi, '').slice(0, 10) || 'user'}_starter`,
    userId,
    name: 'Lakeside Creator Cottage',
    regionId: 'modern-city',
    objects: [
      {
        id: 'obj_starter_1',
        catalogId: 'garden-pergola',
        regionId: 'modern-city',
        x: 14,
        y: 0,
        z: 10,
        rotationY: 0,
        scale: 1,
        colorHex: '#9C6644',
      },
      {
        id: 'obj_starter_2',
        catalogId: 'park-bench',
        regionId: 'modern-city',
        x: 14,
        y: 0,
        z: 12.2,
        rotationY: Math.PI,
        scale: 1,
        colorHex: '#8B5E3C',
      },
      {
        id: 'obj_starter_3',
        catalogId: 'flower-bed',
        regionId: 'modern-city',
        x: 11.4,
        y: 0,
        z: 10.6,
        rotationY: 0,
        scale: 1,
        colorHex: '#EC4899',
      },
    ],
    interiorStyle: { ...DEFAULT_INTERIOR_STYLE },
    visibility: 'private',
    createdAt: now,
    updatedAt: now,
  };
}

// ============================================================================
// 5 HANDCRAFTED SOLVABLE MYSTERIES (1 PER REGION · 5 DISTINCT PUZZLE MECHANICS)
// ============================================================================

export const HANDCRAFTED_MYSTERIES: MysteryCase[] = [
  {
    id: 'mystery-neon-grid',
    title: 'The Silent Neon Grid',
    regionId: 'modern-city',
    difficulty: 'Explorer',
    summary:
      'Every night at midnight, three skyline relays in Modern City dim in an unusual cadence. Architect Mira believes someone hid an old blueprint signal in the streetlamp grid.',
    setting: 'Modern City Plaza, Café Terrace & Metro Overpass',
    clues: [
      {
        id: 'clue-city-1',
        title: 'Café Receipt Sequence',
        locationHint: 'Inspect the glowing datapad beside Aurora Café terrace in Modern City.',
        regionId: 'modern-city',
        x: 11,
        z: -6,
        evidenceText:
          'A napkin sketch from the original grid engineer reads: "Relay Alpha starts at 2, each tower doubles the frequency, except the third adds 2 more."',
        npcWitnessId: 'npc-mira',
      },
      {
        id: 'clue-city-2',
        title: 'Metro Relay Plaque',
        locationHint: 'Examine the signal pedestal near the northern Modern City crosswalk.',
        regionId: 'modern-city',
        x: -10,
        z: -24,
        evidenceText:
          'Stamped on the brass conduit: "Four pulses wake the spire: 2, 4, 6, then the sum of the previous two."',
      },
      {
        id: 'clue-city-3',
        title: 'Rooftop Telemetry Chip',
        locationHint: 'Find the cyan beacon near the western skyline fountain.',
        regionId: 'modern-city',
        x: -16,
        z: 2,
        evidenceText:
          'Telemetry confirms the relay code is a 4-number ascending pulse sequence ending on 10.',
      },
    ],
    puzzle: {
      type: 'sequence',
      prompt:
        'Restore the Skyline Relay by entering the 4-number harmonic pulse sequence from the clues (click the 4 numbers in exact order).',
      hint: 'Check the Metro Relay Plaque: start with 2, 4, 6, then add 4 + 6.',
      options: ['2', '4', '6', '8', '10', '12'],
      correctAnswer: '2-4-6-10',
    },
    resolutionStory:
      'The skyline relays flare into synchronized aurora cyan! The hidden signal turns out to be the original city architect’s tribute message welcoming new creators to Zynora World.',
    rewardXp: 160,
    rewardTitle: 'Grid Decoder',
    rewardUnlockKey: 'avatar:hat:crown',
  },
  {
    id: 'mystery-sunken-shrine',
    title: 'Echoes of the Sunken Shrine',
    regionId: 'forest-region',
    difficulty: 'Detective',
    summary:
      'Ancient moss stones near the Forest waterfall hum softly whenever mist rises from the river. Ranger Kael found three carved totems pointing toward a sealed woodland vault.',
    setting: 'Whispering Pinewood, Waterfall Basin & Ancient Ruins',
    clues: [
      {
        id: 'clue-forest-1',
        title: 'Waterfall Stone Rubbing',
        locationHint: 'Check the luminous stone beside the Forest waterfall basin.',
        regionId: 'forest-region',
        x: -82,
        z: -42,
        evidenceText:
          'Moss-carved verse: "First falls the Raindrop from the peak, then blooms the Leaf along the creek."',
        npcWitnessId: 'npc-kael',
      },
      {
        id: 'clue-forest-2',
        title: 'Campfire Journal Page',
        locationHint: 'Inspect the explorer log near the Forest Region campsite.',
        regionId: 'forest-region',
        x: -56,
        z: -16,
        evidenceText:
          'Kael’s sketch shows three shrine reliefs: Water comes first, Flora comes second, and Starlight crowns the third.',
      },
      {
        id: 'clue-forest-3',
        title: 'Cavern Entry Sigil',
        locationHint: 'Examine the glowing marker outside the Forest limestone cave.',
        regionId: 'forest-region',
        x: -80,
        z: -16,
        evidenceText:
          'Only three nature emblems unlock the shrine seal: DROP, LEAF, STAR.',
      },
    ],
    puzzle: {
      type: 'symbol-match',
      prompt:
        'Match the 3 Ancient Shrine Symbols in the exact ritual order discovered across the Forest Region.',
      hint: 'Raindrop falls first, Leaf blooms second, Starlight crowns the third.',
      symbols: [
        { id: 'drop', label: 'Raindrop', glyph: '💧' },
        { id: 'leaf', label: 'Forest Leaf', glyph: '🌿' },
        { id: 'flame', label: 'Ember', glyph: '🔥' },
        { id: 'star', label: 'Starlight', glyph: '✦' },
        { id: 'moon', label: 'Crescent', glyph: '🌙' },
      ],
      correctAnswer: 'drop-leaf-star',
    },
    resolutionStory:
      'A chime echoes off the pine canopy as the Sunken Shrine illuminates with emerald light, revealing a centuries-old naturalist map charting every hidden glade in Zynora.',
    rewardXp: 190,
    rewardTitle: 'Shrine Archivist',
    rewardUnlockKey: 'avatar:acc:cape',
  },
  {
    id: 'mystery-harvest-bell',
    title: 'The Missing Harvest Bell',
    regionId: 'village-region',
    difficulty: 'Explorer',
    summary:
      'The golden bell that opens the Village Harvest Market vanished overnight—leaving only playful rhyming chalk notes tucked between the windmill and flower gardens.',
    setting: 'Village Market Square, Hilltop Windmill & Stone Well',
    clues: [
      {
        id: 'clue-village-1',
        title: 'Baker’s Flour Note',
        locationHint: 'Look near the colorful Village Market stalls.',
        regionId: 'village-region',
        x: 68,
        z: -18,
        evidenceText:
          'Baker Pippa says: "I saw no thief—only a riddle chalked on the bread counter: I have four wings yet never fly, I turn the wind beneath the sky."',
        npcWitnessId: 'npc-pippa',
      },
      {
        id: 'clue-village-2',
        title: 'Wishing Well Ribbon',
        locationHint: 'Examine the blue ribbon tied to the Village stone well.',
        regionId: 'village-region',
        x: 60,
        z: -32,
        evidenceText:
          'Attached tag: "Not in the water, not in the barn—look where the wooden sails grind the golden grain."',
      },
      {
        id: 'clue-village-3',
        title: 'Cottage Chalk Arrow',
        locationHint: 'Inspect the lantern post near the northern Village windmill hill.',
        regionId: 'village-region',
        x: 82,
        z: -36,
        evidenceText:
          'The chalk arrow points straight up toward the spinning timber sails of the hillside structure.',
      },
    ],
    puzzle: {
      type: 'riddle',
      prompt:
        'Solve the Village Riddle: "I have four wings yet never fly, I turn the wind beneath the sky, and hide the Harvest Bell up high." Where is the bell?',
      hint: 'Which tall village landmark has four rotating sails?',
      options: ['Stone Wishing Well', 'Hilltop Windmill', 'Market Bakery', 'Timber Footbridge'],
      correctAnswer: 'Hilltop Windmill',
    },
    resolutionStory:
      'Tucked safely inside the Windmill loft sits the polished Harvest Bell—placed there by village kids to surprise everyone with a chime echoed on the autumn breeze!',
    rewardXp: 175,
    rewardTitle: 'Village Sleuth',
    rewardUnlockKey: 'pet:acc:star-aura',
  },
  {
    id: 'mystery-fractured-star',
    title: 'Crown of the Fractured Star',
    regionId: 'fantasy-kingdom',
    difficulty: 'Master',
    summary:
      'The floating crystal islands above Fantasy Kingdom have drifted slightly out of harmonic alignment. Archivist Lyra needs a detective to reconstruct the ancient constellation lock.',
    setting: 'Starlight Citadel, Luminous Mushroom Grove & Arcane Spire',
    clues: [
      {
        id: 'clue-fantasy-1',
        title: 'Citadel Tapestry Fragment',
        locationHint: 'Inspect the glowing prism outside the Fantasy Kingdom castle gate.',
        regionId: 'fantasy-kingdom',
        x: 0,
        z: -74,
        evidenceText:
          'Woven in silver thread: "Light the four corners of the North Star—skip the center tile, ignite Top, Right, Bottom, Left."',
        npcWitnessId: 'npc-lyra',
      },
      {
        id: 'clue-fantasy-2',
        title: 'Glowing Mushroom Spore Chart',
        locationHint: 'Check the iridescent beacon inside the glowing mushroom grove.',
        regionId: 'fantasy-kingdom',
        x: -18,
        z: -90,
        evidenceText:
          'A 3×3 constellation diagram highlights cells 2, 4, 6, and 8 (the cardinal diamond around the center).',
      },
      {
        id: 'clue-fantasy-3',
        title: 'Arcane Spire Astrolabe',
        locationHint: 'Examine the crystal pedestal beside the eastern Arcane Spire.',
        regionId: 'fantasy-kingdom',
        x: 20,
        z: -92,
        evidenceText:
          'Astrolabe inscription: "A hollow diamond of four stars restores the Floating Isles."',
      },
    ],
    puzzle: {
      type: 'pattern',
      prompt:
        'Toggle the 3×3 Starlight Constellation Grid to form the exact 4-star hollow diamond pattern (cells 2, 4, 6, 8).',
      hint: 'Click Top-Center (2), Middle-Left (4), Middle-Right (6), and Bottom-Center (8).',
      correctAnswer: '2,4,6,8',
    },
    resolutionStory:
      'A harmonic chord sweeps across Fantasy Kingdom! The floating crystal islands glide back into luminous orbit and crown your Explorer title with Starlight Sovereignty.',
    rewardXp: 240,
    rewardTitle: 'Starlight Sovereign',
    rewardUnlockKey: 'pet:skin:golden',
  },
  {
    id: 'mystery-tide-lighthouse',
    title: 'The Tide-Locked Lighthouse',
    regionId: 'island-paradise',
    difficulty: 'Detective',
    summary:
      'Captain Solis noticed the Island Paradise lighthouse prism casts a golden reflection across the lagoon only when aimed along an old navigator’s 3-leg compass route.',
    setting: 'Lagoon Resort Pier, Palm Cove & Tide-Locked Lighthouse',
    clues: [
      {
        id: 'clue-island-1',
        title: 'Harbor Pier Logbook',
        locationHint: 'Examine the weathered logbook along the wooden boat dock.',
        regionId: 'island-paradise',
        x: -14,
        z: 66,
        evidenceText:
          'Captain’s log: "First bearing faces the rising sun (East), where the twin palms lean over the cove."',
        npcWitnessId: 'npc-solis',
      },
      {
        id: 'clue-island-2',
        title: 'Sea Cove Driftwood Compass',
        locationHint: 'Inspect the glowing shell marker near the rocky sea cove.',
        regionId: 'island-paradise',
        x: 18,
        z: 74,
        evidenceText:
          'Carved into sun-bleached cedar: "Turn toward the open ocean horizon (South), then glance back toward the City skyline (North)."',
      },
      {
        id: 'clue-island-3',
        title: 'Lighthouse Lens Etching',
        locationHint: 'Check the beacon at the base of the coastal lighthouse.',
        regionId: 'island-paradise',
        x: 0,
        z: 84,
        evidenceText:
          'Brass dial requires three bearings in sequence: EAST → SOUTH → NORTH.',
      },
    ],
    puzzle: {
      type: 'compass',
      prompt:
        'Align the Lighthouse Mirror Prism by selecting the 3 compass headings in exact navigator order.',
      hint: 'Rising sun first (East), open ocean second (South), city skyline third (North).',
      options: ['N', 'E', 'S', 'W'],
      correctAnswer: 'E-S-N',
    },
    resolutionStory:
      'The coastal prism sweeps a warm golden beam over the turquoise lagoon, unlocking the Island Navigator’s Sea-Glass Vault and illuminating the bay for every traveler.',
    rewardXp: 210,
    rewardTitle: 'Lagoon Navigator',
    rewardUnlockKey: 'avatar:bag:jet-pack',
  },
];

export function createDefaultMysteryProgress(userId: string): UserMysteryProgress {
  return {
    userId,
    discoveredClues: {},
    solvedMysteries: [],
    earnedTitles: [],
    activeMysteryId: HANDCRAFTED_MYSTERIES[0].id,
    customMysteries: [],
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================================
// 8 ARTICULATED WORLD NPCS ACROSS ALL 5 REGIONS
// ============================================================================

export const ZYNORA_NPCS: WorldNpcSpec[] = [
  {
    id: 'npc-mira',
    name: 'Mira Chen',
    role: 'City Lead Architect',
    regionId: 'modern-city',
    x: 7,
    z: -4,
    patrolRadius: 3.5,
    primaryColor: '#1E293B',
    accentColor: '#22D3EE',
    skinTone: '#F1C7A8',
    greeting:
      'Welcome to Modern City! Try switching to Build Mode anytime—you can place structures right beside the plaza or step inside the Creator Loft.',
    dialogueLines: [
      'Every major road in Modern City connects outward: North leads to Fantasy Kingdom, West winds into the Forest, East enters the Village, and South opens onto Island Paradise.',
      'Press M anytime to open the Zynora World Map for instant travel between regions.',
    ],
    mysteryId: 'mystery-neon-grid',
    mysteryClueTip:
      'Have you noticed the plaza lamps dimming at midnight? Check the Café Receipt near Aurora Café terrace—there is a 4-number relay sequence hidden there.',
  },
  {
    id: 'npc-theo',
    name: 'Theo Barista',
    role: 'Aurora Café Host',
    regionId: 'modern-city',
    x: 13.5,
    z: -8.5,
    patrolRadius: 2.0,
    primaryColor: '#7C5CFF',
    accentColor: '#F59E0B',
    skinTone: '#B4744F',
    greeting:
      'Fresh espresso and neon skies! Your AI companion looks right at home beside the terrace.',
    dialogueLines: [
      'Try changing the Weather or Time of Day from the World Controls—Modern City glows beautifully in rainy sunset or midnight mode!',
    ],
  },
  {
    id: 'npc-kael',
    name: 'Ranger Kael',
    role: 'Forest Warden',
    regionId: 'forest-region',
    x: -58,
    z: -22,
    patrolRadius: 4.5,
    primaryColor: '#166534',
    accentColor: '#34D399',
    skinTone: '#D49A74',
    greeting:
      'Tread softly beneath the whispering pines, traveler. The waterfall canyon is alive with ancient stories.',
    dialogueLines: [
      'Follow the timber footbridge upstream to see the cascade waterfall and the moss-covered shrine.',
      'If you bring your AI Pet here, tell them to Explore—they love sniffing around the campsite.',
    ],
    mysteryId: 'mystery-sunken-shrine',
    mysteryClueTip:
      'Three glowing shrine clues lie near the waterfall, my campsite log, and the limestone cave. Combine their 3 nature emblems in your Mystery Journal!',
  },
  {
    id: 'npc-pippa',
    name: 'Baker Pippa',
    role: 'Village Market Artisan',
    regionId: 'village-region',
    x: 64,
    z: -20,
    patrolRadius: 3.5,
    primaryColor: '#B45309',
    accentColor: '#FDE047',
    skinTone: '#F6D8C3',
    greeting:
      'Warm sourdough straight from the stone hearth! Welcome to our hillside village.',
    dialogueLines: [
      'The old hilltop windmill still turns every afternoon, overlooking our wheat and pumpkin fields.',
      'You can even place your own market stalls, cottages, and flower beds in Build Mode!',
    ],
    mysteryId: 'mystery-harvest-bell',
    mysteryClueTip:
      'Our golden Harvest Bell vanished! Check the note near the market stalls and the ribbon on the wishing well—it is a classic riddle.',
  },
  {
    id: 'npc-rowan',
    name: 'Miller Rowan',
    role: 'Windmill Keeper',
    regionId: 'village-region',
    x: 78,
    z: -32,
    patrolRadius: 3.0,
    primaryColor: '#3F6212',
    accentColor: '#F59E0B',
    skinTone: '#885134',
    greeting:
      'Nothing beats the breeze up on Windmill Ridge! You can see all the way to the castle spires from here.',
    dialogueLines: [
      'Keep an eye on the clouds drifting overhead—when rain rolls in, the whole valley smells like fresh pine.',
    ],
  },
  {
    id: 'npc-lyra',
    name: 'Archivist Lyra',
    role: 'Royal Starlight Scholar',
    regionId: 'fantasy-kingdom',
    x: 5,
    z: -70,
    patrolRadius: 4.0,
    primaryColor: '#4C1D95',
    accentColor: '#C084FC',
    skinTone: '#E8BC9B',
    greeting:
      'Greetings, voyager. You stand before the Starlight Citadel of Fantasy Kingdom.',
    dialogueLines: [
      'Our floating crystal islands stay aloft through harmonic star-runes carved centuries ago.',
      'Have you tried creating a Fantasy Avatar in the Avatar Studio? Fairies, Elves, Wizards, and Starborn look extraordinary in these halls!',
    ],
    mysteryId: 'mystery-fractured-star',
    mysteryClueTip:
      'The floating isles are drifting slightly. Gather the three constellation clues around the Citadel gate, Mushroom Grove, and Arcane Spire to form the hollow diamond.',
  },
  {
    id: 'npc-solis',
    name: 'Captain Solis',
    role: 'Island Harbor Master',
    regionId: 'island-paradise',
    x: -10,
    z: 60,
    patrolRadius: 4.0,
    primaryColor: '#0369A1',
    accentColor: '#38BDF8',
    skinTone: '#B4744F',
    greeting:
      'Ahoy, explorer! Gentle swells and turquoise tides welcome you to Island Paradise.',
    dialogueLines: [
      'Stroll out onto the timber marina pier to watch the sailboats bobbing on the lagoon.',
      'Turn on World Audio to hear the coastal surf and gulls while you relax by the beach bungalows.',
    ],
    mysteryId: 'mystery-tide-lighthouse',
    mysteryClueTip:
      'The Tide-Locked Lighthouse prism needs three exact compass bearings. Search the Harbor Pier, Sea Cove, and Lighthouse base!',
  },
  {
    id: 'npc-coral',
    name: 'Coral Lin',
    role: 'Resort Designer',
    regionId: 'island-paradise',
    x: 12,
    z: 62,
    patrolRadius: 3.0,
    primaryColor: '#0F766E',
    accentColor: '#F472B6',
    skinTone: '#D49A74',
    greeting:
      'Welcome to Lagoon Resort! Build a lakeside gazebo or flower-lined pergola right on the golden sand.',
    dialogueLines: [
      'Every creation you save in Build Mode is stored safely to your account so you can switch between multiple architectural projects anytime.',
    ],
  },
];
