/**
 * ZYNORA WORLD 2.0 — CONTINUOUS PLANET BIOME, TERRAIN, ROAD & CLIMATE ENGINE
 *
 * Pure deterministic world math shared identically across:
 *  - Seamless 96m x 96m 3D Chunk Terrain Generation
 *  - Continuous Highway, Bridge & River Networks
 *  - Player Movement, Swimming & Vehicle Physics
 *  - Wildlife, Monsters, NPCs & Underground Cave Entrances
 *  - Continuous World Map & Biome Atmosphere Blending
 *
 * World Coordinates: X in [-1200, 1200], Z in [-1200, 1200] (2.4km x 2.4km continuous continent)
 *   - North = -Z (Alpine Mountains -> Frozen Polar Continent & Glaciers)
 *   - South = +Z (Suburbs -> Beaches -> Southern Ocean & Tropical Islands)
 *   - Center = (0, 0) (Zynora Metropolis Downtown, Suburbs, Shopping, Industrial)
 *   - West = -X (Emerald Wilds Dense Forest -> Aethelgard Fantasy Kingdom)
 *   - East = +X (Hearthstone Villages & Grasslands -> Sunspire Desert & Canyons -> Volcanic Rift)
 */

export type ContinuousBiomeId =
  | 'downtown-city'
  | 'suburbs'
  | 'grasslands'
  | 'village'
  | 'dense-forest'
  | 'mountains'
  | 'desert'
  | 'polar'
  | 'fantasy-kingdom'
  | 'volcanic'
  | 'ocean-coast'
  | 'tropical-island'
  | 'underground-cave';

export interface BiomeDefinition {
  id: ContinuousBiomeId;
  name: string;
  subtitle: string;
  accentHex: string;
  audioBiome: 'city' | 'forest' | 'village' | 'fantasy' | 'island' | 'desert' | 'polar' | 'cave';
  baseTempC: number;
  skyHex: string;
  fogHex: string;
  fogDensity: number;
  sunColor: string;
  hemiSky: string;
  hemiGround: string;
  defaultWeather: 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'sandstorm' | 'foggy' | 'windy';
}

export const CONTINUOUS_WORLD_HALF_SIZE = 1160;
export const CHUNK_SIZE = 96;
export const WATER_LEVEL = 0.0;

export const CONTINUOUS_BIOMES: Record<ContinuousBiomeId, BiomeDefinition> = {
  'downtown-city': {
    id: 'downtown-city',
    name: 'Zynora Metropolis',
    subtitle: 'Skyscrapers, Shopping Galleria, Stadium & Industrial Port',
    accentHex: '#38BDF8',
    audioBiome: 'city',
    baseTempC: 22,
    skyHex: '#7CB8E8',
    fogHex: '#9EC5E6',
    fogDensity: 0.0026,
    sunColor: '#FFF5E4',
    hemiSky: '#A8D8FF',
    hemiGround: '#4A5568',
    defaultWeather: 'sunny',
  },
  suburbs: {
    id: 'suburbs',
    name: 'Willowbrook Suburbs',
    subtitle: 'Tree-Lined Residential Streets, Villas & Community Parks',
    accentHex: '#22D3EE',
    audioBiome: 'village',
    baseTempC: 21,
    skyHex: '#89C5EE',
    fogHex: '#AED4EE',
    fogDensity: 0.0025,
    sunColor: '#FFF3D8',
    hemiSky: '#AEDDFF',
    hemiGround: '#55754A',
    defaultWeather: 'sunny',
  },
  grasslands: {
    id: 'grasslands',
    name: 'Sunmeadow Grasslands',
    subtitle: 'Rolling Pastures, Wildflowers, Rivers & Grazing Herds',
    accentHex: '#4ADE80',
    audioBiome: 'village',
    baseTempC: 20,
    skyHex: '#8ECAF0',
    fogHex: '#B6DCF2',
    fogDensity: 0.0024,
    sunColor: '#FFF1CE',
    hemiSky: '#B2E0FF',
    hemiGround: '#5F7E44',
    defaultWeather: 'sunny',
  },
  village: {
    id: 'village',
    name: 'Hearthstone Villages',
    subtitle: 'Millbrook Market, Windcrest Windmills & Golden Wheat Farms',
    accentHex: '#F59E0B',
    audioBiome: 'village',
    baseTempC: 20,
    skyHex: '#95CEF2',
    fogHex: '#BEDEF2',
    fogDensity: 0.0025,
    sunColor: '#FFEAB8',
    hemiSky: '#B6DFFF',
    hemiGround: '#6B7E45',
    defaultWeather: 'sunny',
  },
  'dense-forest': {
    id: 'dense-forest',
    name: 'Emerald Wilds Forest',
    subtitle: 'Ancient Pines, Redwoods, Mirror Lake, Ruins & Cave Mines',
    accentHex: '#10B981',
    audioBiome: 'forest',
    baseTempC: 15,
    skyHex: '#7DC0B2',
    fogHex: '#94C4B9',
    fogDensity: 0.0034,
    sunColor: '#FFEFCA',
    hemiSky: '#A3DBD0',
    hemiGround: '#2E4F38',
    defaultWeather: 'foggy',
  },
  mountains: {
    id: 'mountains',
    name: 'Frostpeak Mountain Range',
    subtitle: 'Alpine Switchbacks, Pine Ridges, Snow Caps & Ore Veins',
    accentHex: '#94A3B8',
    audioBiome: 'polar',
    baseTempC: 3,
    skyHex: '#89B8DF',
    fogHex: '#B8D0E4',
    fogDensity: 0.0031,
    sunColor: '#F4F8FF',
    hemiSky: '#C4DEFA',
    hemiGround: '#546170',
    defaultWeather: 'windy',
  },
  desert: {
    id: 'desert',
    name: 'Sunspire Desert & Canyons',
    subtitle: 'Golden Sand Dunes, Red Rock Canyons, Oases & Sun Temple',
    accentHex: '#F97316',
    audioBiome: 'desert',
    baseTempC: 41,
    skyHex: '#E8B87D',
    fogHex: '#E8C594',
    fogDensity: 0.003,
    sunColor: '#FFE0A3',
    hemiSky: '#FFE2B5',
    hemiGround: '#A97745',
    defaultWeather: 'sunny',
  },
  polar: {
    id: 'polar',
    name: 'Glacierheim Polar Continent',
    subtitle: 'Frozen Sea, Icebergs, Snow Forests, Ice Caves & Outpost',
    accentHex: '#BAE6FD',
    audioBiome: 'polar',
    baseTempC: -18,
    skyHex: '#A7CCE8',
    fogHex: '#CEE3F4',
    fogDensity: 0.0034,
    sunColor: '#EBF5FF',
    hemiSky: '#D5EBFF',
    hemiGround: '#8CA6BF',
    defaultWeather: 'snowy',
  },
  'fantasy-kingdom': {
    id: 'fantasy-kingdom',
    name: 'Aethelgard Fantasy Kingdom',
    subtitle: 'Starlight Castle, Bioluminescent Groves & Crystal Spires',
    accentHex: '#A855F7',
    audioBiome: 'fantasy',
    baseTempC: 17,
    skyHex: '#6F76DB',
    fogHex: '#8B89E4',
    fogDensity: 0.0032,
    sunColor: '#F5E4FF',
    hemiSky: '#C4B5FD',
    hemiGround: '#43386E',
    defaultWeather: 'cloudy',
  },
  volcanic: {
    id: 'volcanic',
    name: 'Obsidian Volcanic Highlands',
    subtitle: 'Basalt Ridges, Magma Fissures & Rare Zynora Core Veins',
    accentHex: '#FB7185',
    audioBiome: 'cave',
    baseTempC: 38,
    skyHex: '#6B4249',
    fogHex: '#7D4E52',
    fogDensity: 0.0038,
    sunColor: '#FFB699',
    hemiSky: '#D48A82',
    hemiGround: '#2C1E22',
    defaultWeather: 'windy',
  },
  'ocean-coast': {
    id: 'ocean-coast',
    name: 'Azure Coast & Deep Ocean',
    subtitle: 'Sandy Beaches, Marina Piers, Coral Reefs & Underwater Ruins',
    accentHex: '#06B6D4',
    audioBiome: 'island',
    baseTempC: 25,
    skyHex: '#5EC9F0',
    fogHex: '#92DEF7',
    fogDensity: 0.0022,
    sunColor: '#FFF7DA',
    hemiSky: '#8BE2FF',
    hemiGround: '#C8B07C',
    defaultWeather: 'sunny',
  },
  'tropical-island': {
    id: 'tropical-island',
    name: 'Coralhaven Tropical Islands',
    subtitle: 'Palm Atolls, Lagoon Reefs, Beach Bungalows & Shipwrecks',
    accentHex: '#14B8A6',
    audioBiome: 'island',
    baseTempC: 28,
    skyHex: '#54C8F2',
    fogHex: '#8FE0F8',
    fogDensity: 0.0021,
    sunColor: '#FFF7D6',
    hemiSky: '#90E5FF',
    hemiGround: '#CBAF74',
    defaultWeather: 'sunny',
  },
  'underground-cave': {
    id: 'underground-cave',
    name: 'Subterranean Crystal Caverns',
    subtitle: 'Deep Mine Tunnels, Ore Deposits, Glowing Crystals & Ruins',
    accentHex: '#C084FC',
    audioBiome: 'cave',
    baseTempC: 11,
    skyHex: '#121526',
    fogHex: '#181D36',
    fogDensity: 0.011,
    sunColor: '#99A8FF',
    hemiSky: '#4A568C',
    hemiGround: '#232036',
    defaultWeather: 'foggy',
  },
};

export interface CaveEntranceSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  chamberX: number;
  chamberZ: number;
  floorY: number;
  radius: number;
  biome: ContinuousBiomeId;
}

/**
 * Physical walk-in underground cave chambers recessed smoothly beneath mountain/hill slopes.
 * Players walk straight down a stone-framed ramp into deep ore-rich crystal caverns!
 */
export const UNDERGROUND_CAVES: CaveEntranceSpec[] = [
  {
    id: 'cave-quarry',
    name: 'Willowbrook Quarry Mine',
    x: -175,
    z: 185,
    chamberX: -195,
    chamberZ: 198,
    floorY: -7.5,
    radius: 26,
    biome: 'suburbs',
  },
  {
    id: 'cave-emerald',
    name: 'Emerald Echo Crystal Cavern',
    x: -430,
    z: -115,
    chamberX: -455,
    chamberZ: -130,
    floorY: -9.0,
    radius: 30,
    biome: 'dense-forest',
  },
  {
    id: 'cave-frost',
    name: 'Glacierheim Deep Ice Vault',
    x: 42,
    z: -620,
    chamberX: 64,
    chamberZ: -642,
    floorY: -8.5,
    radius: 28,
    biome: 'polar',
  },
  {
    id: 'cave-desert',
    name: 'Sunspire Sunken Catacombs',
    x: 505,
    z: 495,
    chamberX: 525,
    chamberZ: 515,
    floorY: -8.0,
    radius: 28,
    biome: 'desert',
  },
];

export interface WorldLandmarkPoint {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  x: number;
  z: number;
  discoverRadius: number;
  biome: ContinuousBiomeId;
  category: 'city' | 'settlement' | 'nature' | 'dungeon' | 'ocean';
  xpReward: number;
  hidden?: boolean;
  enterable?: boolean;
}

export const CONTINUOUS_LANDMARKS: WorldLandmarkPoint[] = [
  {
    id: 'lm-suburbs-home',
    name: 'Willowbrook Residential Quarter',
    subtitle: 'Starting Neighbourhood · Enterable Starter Home',
    description:
      'A tree-lined suburban neighbourhood with modern family homes, pools, driveways, and your enterable Willowbrook home. Walk north to reach Downtown or south to the Azure Coast.',
    x: 0,
    z: 155,
    discoverRadius: 48,
    biome: 'suburbs',
    category: 'city',
    xpReward: 50,
    enterable: true,
  },
  {
    id: 'lm-downtown-aurora',
    name: 'Downtown Aurora Plaza',
    subtitle: 'Skyscraper Core · Enterable Aurora Tower Lobby',
    description:
      'The architectural heart of Zynora Metropolis featuring glass towers, landscaped boulevards, fountain plaza, rooftop gardens, and the enterable Aurora Spire atrium.',
    x: 0,
    z: -15,
    discoverRadius: 58,
    biome: 'downtown-city',
    category: 'city',
    xpReward: 75,
    enterable: true,
  },
  {
    id: 'lm-galleria-mall',
    name: 'Galleria Mall & Entertainment Plaza',
    subtitle: 'Enterable Shopping Mall, Café, Stadium & Ferris Wheel',
    description:
      'East Metropolis shopping and entertainment hub with walk-in fashion boutiques, café bar, Ferris Wheel park, and a live playable football pitch.',
    x: 155,
    z: 22,
    discoverRadius: 54,
    biome: 'downtown-city',
    category: 'city',
    xpReward: 80,
    enterable: true,
  },
  {
    id: 'lm-industrial-forge',
    name: 'Westgate Industrial Forge & Cargo Yard',
    subtitle: 'Enterable Workshop · Workbench, Furnace & Blacksmith Forge',
    description:
      'Cargo cranes, warehouses, and a full walk-in industrial workshop outfitted with smelting furnaces, anvil forges, and heavy vehicle bays.',
    x: -155,
    z: 42,
    discoverRadius: 52,
    biome: 'downtown-city',
    category: 'city',
    xpReward: 80,
    enterable: true,
  },
  {
    id: 'lm-quarry-mine',
    name: 'Willowbrook Quarry Mine',
    subtitle: 'Underground Ore Shaft · Coal, Iron & Copper Veins',
    description:
      'A timber-braced mine descending directly into stone caverns rich with starter iron, copper, and coal deposits right outside the suburbs.',
    x: -175,
    z: 185,
    discoverRadius: 40,
    biome: 'underground-cave',
    category: 'dungeon',
    xpReward: 95,
    enterable: true,
  },
  {
    id: 'lm-millbrook-village',
    name: 'Millbrook & Windcrest Villages',
    subtitle: 'Enterable Village Tavern, Windmills & Farmland',
    description:
      'Follow the East Highway out of the city into golden wheat hills, rotating stone windmills, livestock pastures, and the warm walk-in Hearthstone Tavern.',
    x: 370,
    z: 95,
    discoverRadius: 65,
    biome: 'village',
    category: 'settlement',
    xpReward: 100,
    enterable: true,
  },
  {
    id: 'lm-emerald-forest',
    name: 'Emerald Wilds & Ancient Ruins',
    subtitle: 'Dense Pine & Redwood Wilderness · Forest Wildlife',
    description:
      'Towering old-growth conifers, wandering deer, foxes, wolves, mossy stone arches, and the path down into the Echo Crystal Cavern.',
    x: -410,
    z: -40,
    discoverRadius: 72,
    biome: 'dense-forest',
    category: 'nature',
    xpReward: 110,
  },
  {
    id: 'lm-echo-cavern',
    name: 'Emerald Echo Crystal Cavern',
    subtitle: 'Deep Underground Crystal & Gold Mine',
    description:
      'A luminous subterranean vault beneath the Emerald Wilds glittering with amethyst geodes, gold ore veins, and subterranean pools.',
    x: -430,
    z: -115,
    discoverRadius: 42,
    biome: 'underground-cave',
    category: 'dungeon',
    xpReward: 140,
    hidden: true,
    enterable: true,
  },
  {
    id: 'lm-sunspire-desert',
    name: 'Sunspire Oasis & Ancient Sun Temple',
    subtitle: 'Enterable Sandstone Temple, Dunes & Red Canyons',
    description:
      'Vast wind-carved sand dunes, desert caravan palms, camels, scorpions, and the grand walk-in Sunspire Temple hiding rare treasures.',
    x: 545,
    z: 555,
    discoverRadius: 75,
    biome: 'desert',
    category: 'nature',
    xpReward: 140,
    enterable: true,
  },
  {
    id: 'lm-frostpeak-pass',
    name: 'Frostpeak Alpine Pass',
    subtitle: 'High Mountain Highway & Snowy Conifer Ridges',
    description:
      'A dramatic mountain ascent north of Metropolis where pine forests give way to alpine snows and winding vistas.',
    x: 0,
    z: -415,
    discoverRadius: 68,
    biome: 'mountains',
    category: 'nature',
    xpReward: 115,
  },
  {
    id: 'lm-polar-outpost',
    name: 'Glacierheim Polar Outpost',
    subtitle: 'Enterable Heated Shelter · Frozen Sea & Icebergs',
    description:
      'A frost-rimed research lodge with a roaring hearth beside the frozen ocean, home to polar bears, arctic foxes, penguins, and ice caves.',
    x: -18,
    z: -740,
    discoverRadius: 70,
    biome: 'polar',
    category: 'settlement',
    xpReward: 160,
    enterable: true,
  },
  {
    id: 'lm-aethelgard-castle',
    name: 'Aethelgard Starlight Castle',
    subtitle: 'Enterable Fantasy Great Hall · Arcane Highlands',
    description:
      'Beyond the western forest rises an original arcane citadel surrounded by bioluminescent crystal groves, Astral Steeds, and Sky Drakes.',
    x: -740,
    z: -560,
    discoverRadius: 80,
    biome: 'fantasy-kingdom',
    category: 'settlement',
    xpReward: 180,
    enterable: true,
  },
  {
    id: 'lm-volcanic-rift',
    name: 'Obsidian Volcanic Highlands',
    subtitle: 'Basalt Caldera & Zynora Core Deposits',
    description:
      'A blazing basalt highland in the far northeast where molten fissures illuminate the rarest Zynora mineral veins.',
    x: 760,
    z: -480,
    discoverRadius: 75,
    biome: 'volcanic',
    category: 'nature',
    xpReward: 175,
    hidden: true,
  },
  {
    id: 'lm-azure-marina',
    name: 'Azure Coast Beach & Marina',
    subtitle: 'Enterable Beach Pavilion · Boats, Swimming & Coral Reef',
    description:
      'Golden coastal sands south of Willowbrook with wooden docks, drivable speedboats, swimming beaches, and clear coral reefs.',
    x: -15,
    z: 355,
    discoverRadius: 65,
    biome: 'ocean-coast',
    category: 'ocean',
    xpReward: 95,
    enterable: true,
  },
  {
    id: 'lm-coralhaven-island',
    name: 'Coralhaven Tropical Atoll',
    subtitle: 'Offshore Tropical Island · Palms, Turtles & Sunken Ruins',
    description:
      'Sail or swim across the turquoise southern ocean to reach a tropical paradise island ringed with reefs and underwater ruins.',
    x: -240,
    z: 690,
    discoverRadius: 85,
    biome: 'tropical-island',
    category: 'ocean',
    xpReward: 155,
    hidden: true,
  },
];

// ============================================================================
// FAST DETERMINISTIC 2D VALUE NOISE & FBM (ZERO ALLOCATION)
// ============================================================================

function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += (noise2D(x * freq, z * freq) * 2 - 1) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// ============================================================================
// CONTINUOUS ROAD & RIVER NETWORK GEOMETRY
// ============================================================================

/**
 * Returns 0..1 indicating road pavement strength (1 = center of highway/street).
 * Every major region connects via continuous physical roads & highways!
 */
export function sampleRoadMask(x: number, z: number): number {
  let mask = 0;

  // 1. North-South Grand Continental Highway (X ≈ 0, from Marina Z=+350 through Downtown to Polar Outpost Z=-740)
  if (z >= -750 && z <= 355) {
    const curveX =
      z < -240
        ? Math.sin((z + 240) * 0.011) * 28
        : 0;
    const dist = Math.abs(x - curveX);
    const halfW = z > -200 && z < 230 ? 7.2 : 5.4;
    mask = Math.max(mask, 1 - smooth(halfW - 1.2, halfW + 1.8, dist));
  }

  // 2. East-West Continental Highway (Z ≈ 125 from Emerald Forest X=-480 through Suburbs to Millbrook X=+520)
  if (x >= -480 && x <= 540) {
    const curveZ =
      x > 240
        ? 125 - Math.sin((x - 240) * 0.012) * 30
        : x < -220
          ? 125 - Math.sin((-220 - x) * 0.01) * 42
          : 125;
    const dist = Math.abs(z - curveZ);
    const halfW = Math.abs(x) < 220 ? 6.5 : 4.8;
    mask = Math.max(mask, 1 - smooth(halfW - 1.2, halfW + 1.8, dist));
  }

  // 3. Downtown & Suburban Urban Street Grid (X in [-210, 210], Z in [-150, 220])
  if (x >= -215 && x <= 215 && z >= -155 && z <= 225) {
    for (const sx of [-120, -60, 60, 120]) {
      if (z >= -130 && z <= 210) {
        const d = Math.abs(x - sx);
        mask = Math.max(mask, 1 - smooth(4.0, 6.2, d));
      }
    }
    for (const sz of [-95, -20, 22, 50, 195]) {
      if (x >= -195 && x <= 195) {
        const d = Math.abs(z - sz);
        mask = Math.max(mask, 1 - smooth(4.0, 6.2, d));
      }
    }
  }

  // 4. Desert Caravan Highway (branches SE from Millbrook (420, 100) to Sunspire Oasis (545, 555))
  if (z >= 100 && z <= 565 && x >= 360 && x <= 610) {
    const t = clamp01((z - 100) / 455);
    const roadX = 410 + t * 135 + Math.sin(t * Math.PI * 2) * 26;
    const d = Math.abs(x - roadX);
    mask = Math.max(mask, 1 - smooth(3.6, 5.8, d));
  }

  // 5. Arcane Forest Trail (branches NW from Emerald Wilds (-410, -40) to Aethelgard Castle (-740, -560))
  if (x <= -380 && x >= -760 && z <= 20 && z >= -570) {
    const t = clamp01((-380 - x) / 360);
    const roadZ = -10 - t * 550 + Math.sin(t * Math.PI * 2) * 24;
    const d = Math.abs(z - roadZ);
    mask = Math.max(mask, 1 - smooth(3.2, 5.4, d));
  }

  return clamp01(mask);
}

/**
 * Winding Silverwind River flowing from the northern glaciers (X≈245, Z=-560)
 * through the grasslands/villages into the southern ocean (Z=+360).
 */
export function sampleRiverDistance(x: number, z: number): number {
  if (z < -620 || z > 420) return 999;
  const riverCenterX = 278 + Math.sin(z * 0.011) * 34 + Math.cos(z * 0.023) * 14;
  return Math.abs(x - riverCenterX);
}

// ============================================================================
// PRIMARY CONTINUOUS BIOME & TERRAIN SAMPLER
// ============================================================================

export interface ContinuousTerrainSample {
  height: number;
  biome: ContinuousBiomeId;
  roadMask: number;
  riverMask: number;
  isWater: boolean;
  waterDepth: number;
  inCave: CaveEntranceSpec | null;
  temperatureC: number;
}

export function classifyBiomeAt(x: number, z: number): ContinuousBiomeId {
  // Check underground cave chambers first when deep inside cave mouth
  for (let i = 0; i < UNDERGROUND_CAVES.length; i++) {
    const c = UNDERGROUND_CAVES[i];
    if (Math.hypot(x - c.chamberX, z - c.chamberZ) < c.radius * 0.85) {
      return 'underground-cave';
    }
  }

  // Tropical Coralhaven Island & Smaller Atolls in the Southern Ocean
  const distCoral = Math.hypot(x + 240, z - 690);
  if (distCoral < 145) return 'tropical-island';
  const distAtoll2 = Math.hypot(x - 165, z - 790);
  if (distAtoll2 < 95) return 'tropical-island';

  // Southern Ocean & Coastal Belt
  const coastZ = 335 + Math.sin(x * 0.008) * 38 + (x > 250 ? (x - 250) * 0.85 : 0);
  if (z > coastZ && x < 340) return 'ocean-coast';

  // Polar Frozen Continent (Far North)
  const polarEdge = -545 + Math.sin(x * 0.007) * 48;
  if (z < polarEdge) return 'polar';

  // Fantasy Kingdom (Northwest Arcane Highlands)
  if (x < -510 && z < -210) return 'fantasy-kingdom';

  // Volcanic Rift (Far Northeast)
  if (x > 550 && z < -210) return 'volcanic';

  // Alpine Mountain Belt (North transition between City/Forest and Polar)
  if (z < -265) return 'mountains';

  // Sunspire Desert & Red Canyons (Southeast)
  const desertDiag = (x - 260) * 0.72 + (z - 220) * 0.92;
  if (desertDiag > 95 && x > 220 && z > 180) return 'desert';

  // Zynora Metropolis (Downtown + Shopping + Industrial)
  if (x >= -235 && x <= 235 && z >= -180 && z <= 100) return 'downtown-city';

  // Willowbrook Residential Suburbs (South of Downtown down to Coast)
  if (x >= -220 && x <= 230 && z > 100 && z <= 315) return 'suburbs';

  // Emerald Wilds Dense Forest (West)
  if (x < -235) return 'dense-forest';

  // Hearthstone Villages (East of Suburbs/City)
  if (x >= 280 && x <= 560 && z >= -60 && z <= 235) return 'village';

  // Default: Rolling Sunmeadow Grasslands
  return 'grasslands';
}

export function sampleContinuousTerrain(x: number, z: number): ContinuousTerrainSample {
  const nBroad = fbm2D(x * 0.0032, z * 0.0032, 3);
  const nMed = fbm2D(x * 0.011 + 17.3, z * 0.011 - 9.1, 2);
  const nFine = noise2D(x * 0.045, z * 0.045) * 2 - 1;

  // Smooth urban flatness factor for Downtown + Suburbs
  const cityDistX = Math.max(0, Math.abs(x) - 215);
  const cityDistZ = z < -165 ? -165 - z : z > 275 ? z - 275 : 0;
  const cityDist = Math.hypot(cityDistX, cityDistZ);
  const urbanFlat = 1 - smooth(0, 85, cityDist); // 1 inside city/suburbs, 0 outside

  // Base continental rolling height
  let h = 2.4 + nBroad * 6.5 + nMed * 2.1 + nFine * 0.35;

  // Blend city & suburban core cleanly to a flat buildable plateau at Y = 2.0m
  h = h * (1 - urbanFlat) + 2.0 * urbanFlat;

  // Village plateau around Millbrook (370, 95) for tidy farms & cottages
  const villageFlat = 1 - smooth(55, 115, Math.hypot(x - 370, z - 95));
  h = h * (1 - villageFlat) + 3.2 * villageFlat;

  // Desert sculpted rolling dunes & red rock mesas in SE
  const desertWeight = smooth(60, 210, (x - 240) * 0.72 + (z - 210) * 0.92) * smooth(150, 260, x);
  if (desertWeight > 0.001) {
    const duneWave = Math.sin(x * 0.032 + z * 0.019 + nBroad * 2.4) * 4.2 + Math.cos(z * 0.025) * 2.2;
    const mesaNoise = fbm2D(x * 0.006 + 40, z * 0.006 - 20, 2);
    const mesa = mesaNoise > 0.36 ? Math.min(18, (mesaNoise - 0.36) * 52) : 0;
    // Oasis depression around (545, 555)
    const oasisDist = Math.hypot(x - 545, z - 555);
    const oasisFlat = 1 - smooth(28, 72, oasisDist);
    const desertH = (4.8 + duneWave + mesa) * (1 - oasisFlat) + 2.4 * oasisFlat;
    h = h * (1 - desertWeight) + desertH * desertWeight;
  }

  // Northern Alpine Mountains (Z in [-580, -240])
  const mtnWeight = smooth(-235, -340, z) * (1 - smooth(-520, -640, z));
  if (mtnWeight > 0.001) {
    const ridge = Math.abs(fbm2D(x * 0.0055 - 11, z * 0.0055 + 7, 3));
    const alpineH = 9.0 + (1 - ridge) * 28.0 + Math.max(0, nBroad) * 14.0;
    h = h * (1 - mtnWeight) + alpineH * mtnWeight;
  }

  // Polar Frozen Continent (Z < -540) + Frozen Sea (Z < -840)
  const polarWeight = smooth(-500, -610, z);
  if (polarWeight > 0.001) {
    const frozenSea = smooth(-815, -900, z);
    const outpostFlat = 1 - smooth(32, 78, Math.hypot(x + 18, z + 740));
    const polarLandH = (5.2 + nBroad * 7.5 + nMed * 2.6) * (1 - outpostFlat) + 3.2 * outpostFlat;
    const polarSeaH = -2.4 + (nMed > 0.45 ? 5.5 : 0); // Icebergs rising out of frozen ocean!
    const polarH = polarLandH * (1 - frozenSea) + polarSeaH * frozenSea;
    h = h * (1 - polarWeight) + polarH * polarWeight;
  }

  // Aethelgard Fantasy Kingdom (NW plateau & crystal spires)
  const fantasyWeight = smooth(-460, -590, x) * smooth(-170, -300, z);
  if (fantasyWeight > 0.001) {
    const castleFlat = 1 - smooth(44, 96, Math.hypot(x + 740, z + 560));
    const fantH = (10.5 + nBroad * 8.5 + nMed * 2.4) * (1 - castleFlat) + 12.0 * castleFlat;
    h = h * (1 - fantasyWeight) + fantH * fantasyWeight;
  }

  // Volcanic Highlands (NE basalt caldera)
  const volcanicWeight = smooth(510, 650, x) * smooth(-180, -310, z);
  if (volcanicWeight > 0.001) {
    const calderaDist = Math.hypot(x - 760, z + 480);
    const rim = Math.exp(-Math.pow((calderaDist - 95) / 48, 2)) * 22;
    const bowl = calderaDist < 65 ? -4.5 : 0;
    const volcH = 10 + rim + bowl + nMed * 3.5;
    h = h * (1 - volcanicWeight) + volcH * volcanicWeight;
  }

  // Southern Ocean & Sandy Coastline
  const coastZ = 335 + Math.sin(x * 0.008) * 38 + (x > 250 ? (x - 250) * 0.85 : 0);
  if (z > coastZ - 55 && x < 390) {
    const seaT = smooth(coastZ - 50, coastZ + 95, z);
    const seabed = -6.8 + nBroad * 2.4 + nMed * 1.1;
    h = h * (1 - seaT) + seabed * seaT;

    // Tropical Coralhaven Island rising out of the turquoise ocean
    const dCoral = Math.hypot(x + 240, z - 690);
    if (dCoral < 155) {
      const islT = 1 - smooth(55, 148, dCoral);
      const peak = (1 - smooth(0, 68, dCoral)) * 9.5;
      h = Math.max(h, -4.0 + islT * (6.2 + peak + nMed * 1.8));
    }
    const dAtoll2 = Math.hypot(x - 165, z - 790);
    if (dAtoll2 < 105) {
      const islT = 1 - smooth(32, 98, dAtoll2);
      h = Math.max(h, -3.5 + islT * (5.4 + nMed * 1.4));
    }
  }

  // Silverwind River Carve (smooth valley channel from mountains to ocean)
  const riverDist = sampleRiverDistance(x, z);
  let riverMask = 0;
  if (riverDist < 22 && z > -580 && z < 380) {
    riverMask = 1 - smooth(6.5, 17.5, riverDist);
    const riverBedY = -2.2;
    h = h * (1 - riverMask) + riverBedY * riverMask;
  }

  // Carve smooth gentle road grade along the continental highway network
  const roadMask = sampleRoadMask(x, z);
  if (roadMask > 0.01) {
    // Keep road smoothly elevated above water (bridges over Silverwind River!)
    const targetRoadH =
      riverMask > 0.2
        ? 3.2
        : z < -240 && z > -580
          ? Math.min(h, 12.5 + Math.sin((z + 240) * 0.008) * 3.5)
          : Math.max(2.0, h * 0.35 + 2.0 * 0.65);
    h = h * (1 - roadMask * 0.88) + targetRoadH * (roadMask * 0.88);
  }

  // Underground Cave Entrance & Descending Walk-In Cavern Carve
  let inCave: CaveEntranceSpec | null = null;
  let nearCaveMouth = false;
  for (let i = 0; i < UNDERGROUND_CAVES.length; i++) {
    const cave = UNDERGROUND_CAVES[i];
    const dMouth = Math.hypot(x - cave.x, z - cave.z);
    const dChamber = Math.hypot(x - cave.chamberX, z - cave.chamberZ);
    if (dChamber < cave.radius + 10) {
      const chamberT = 1 - smooth(cave.radius * 0.55, cave.radius + 8, dChamber);
      h = h * (1 - chamberT) + cave.floorY * chamberT;
      if (dChamber < cave.radius * 0.82) {
        inCave = cave;
      }
      if (dChamber < cave.radius + 4) {
        nearCaveMouth = true;
      }
    } else if (dMouth < 18) {
      // Smooth entry ramp from surface into chamber
      const rampT = 1 - smooth(4, 18, dMouth);
      const midY = (h + cave.floorY) * 0.5;
      h = h * (1 - rampT * 0.7) + midY * (rampT * 0.7);
      nearCaveMouth = true;
    }
  }

  // Mirror Lake in Emerald Wilds Forest
  const dMirror = Math.hypot(x + 355, z - 60);
  if (dMirror < 34) {
    const lakeT = 1 - smooth(18, 34, dMirror);
    h = h * (1 - lakeT) + -2.4 * lakeT;
  }

  // Desert Oasis Pool beside Sun Temple
  const dOasis = Math.hypot(x - 512, z - 545);
  if (dOasis < 22) {
    const oT = 1 - smooth(10, 22, dOasis);
    h = h * (1 - oT) + -1.8 * oT;
  }

  const biome = inCave ? 'underground-cave' : classifyBiomeAt(x, z);
  const isWater = !inCave && !nearCaveMouth && h < WATER_LEVEL - 0.15;
  const waterDepth = isWater ? WATER_LEVEL - h : 0;

  // Dynamic ambient temperature (°C) by biome + altitude
  const altitudeDrop = Math.max(0, h - 6) * 0.35;
  const temperatureC = CONTINUOUS_BIOMES[biome].baseTempC - altitudeDrop;

  return {
    height: h,
    biome,
    roadMask,
    riverMask,
    isWater,
    waterDepth,
    inCave,
    temperatureC,
  };
}

export function sampleContinuousHeight(x: number, z: number): number {
  return sampleContinuousTerrain(x, z).height;
}

/**
 * Returns RGB color [0..1] for seamless vertex-colored continuous terrain splatting
 * (asphalt roads, sandy beaches, lush grass, snow peaks, desert dunes, volcanic basalt, etc.).
 */
export function sampleTerrainVertexColor(
  x: number,
  z: number,
  sample: ContinuousTerrainSample
): [number, number, number] {
  const { height: h, biome, roadMask } = sample;
  const micro = (noise2D(x * 0.08, z * 0.08) - 0.5) * 0.06;

  let r = 0.3;
  let g = 0.52;
  let b = 0.26;

  if (biome === 'underground-cave') {
    r = 0.24;
    g = 0.23;
    b = 0.3;
  } else if (biome === 'desert') {
    r = h > 11 ? 0.68 : 0.84;
    g = h > 11 ? 0.38 : 0.7;
    b = h > 11 ? 0.24 : 0.45;
  } else if (biome === 'polar') {
    r = h < 0 ? 0.64 : 0.88;
    g = h < 0 ? 0.8 : 0.93;
    b = h < 0 ? 0.92 : 0.97;
  } else if (biome === 'mountains') {
    const snowT = smooth(15, 23, h);
    r = 0.42 * (1 - snowT) + 0.9 * snowT;
    g = 0.45 * (1 - snowT) + 0.93 * snowT;
    b = 0.48 * (1 - snowT) + 0.97 * snowT;
  } else if (biome === 'volcanic') {
    const ember = noise2D(x * 0.07, z * 0.07) > 0.78 && h < 8 ? 1 : 0;
    r = ember ? 0.85 : 0.2;
    g = ember ? 0.26 : 0.18;
    b = ember ? 0.1 : 0.21;
  } else if (biome === 'fantasy-kingdom') {
    r = 0.28;
    g = 0.36;
    b = 0.56;
  } else if (biome === 'dense-forest') {
    r = 0.18;
    g = 0.4;
    b = 0.22;
  } else if (biome === 'downtown-city') {
    r = 0.4;
    g = 0.44;
    b = 0.48;
  } else if (biome === 'suburbs') {
    r = 0.32;
    g = 0.55;
    b = 0.3;
  } else if (biome === 'village') {
    r = 0.42;
    g = 0.56;
    b = 0.26;
  } else if (biome === 'ocean-coast' || biome === 'tropical-island') {
    if (h < 1.3) {
      // Warm coastal beach sand & seabed
      r = 0.82;
      g = 0.74;
      b = 0.52;
    } else {
      r = 0.24;
      g = 0.58;
      b = 0.3;
    }
  } else {
    // Grasslands
    r = 0.34;
    g = 0.57;
    b = 0.28;
  }

  // Sandy shoreline & riverbank transitions everywhere
  if (h < 1.25 && biome !== 'polar' && biome !== 'volcanic' && biome !== 'underground-cave') {
    const sandT = 1 - smooth(-0.6, 1.25, h);
    r = r * (1 - sandT) + 0.78 * sandT;
    g = g * (1 - sandT) + 0.7 * sandT;
    b = b * (1 - sandT) + 0.49 * sandT;
  }

  // Paved highway / dirt trail blending
  if (roadMask > 0.05) {
    const isAsphalt =
      biome === 'downtown-city' ||
      biome === 'suburbs' ||
      biome === 'mountains' ||
      biome === 'polar' ||
      Math.abs(x) < 35;
    const rr = isAsphalt ? 0.21 : 0.62;
    const rg = isAsphalt ? 0.24 : 0.52;
    const rb = isAsphalt ? 0.3 : 0.38;
    const t = smooth(0.05, 0.55, roadMask);
    r = r * (1 - t) + rr * t;
    g = g * (1 - t) + rg * t;
    b = b * (1 - t) + rb * t;
  }

  return [
    clamp01(r + micro),
    clamp01(g + micro),
    clamp01(b + micro),
  ];
}
