import type { FoundationTimeOfDay, FoundationWeatherId } from '../types';
import type { SurvivalResourceId } from './survivalCombatSystem';
import { CONTINUOUS_BIOMES, CONTINUOUS_LANDMARKS, type ContinuousBiomeId } from './worldBiomeMath';

// ============================================================================
// ZYNORA LIVING FANTASY UNIVERSE — STAGE A, B & C SIMULATION CORE
// Continuous 24h Celestial Clock, 4 Seasons, Smooth Dynamic Weather,
// 13 Scheduled Citizens, Interconnected Supply-Chain Economy, Horse Bonding & Magic
// ============================================================================

export type WorldSeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SeasonDefinition {
  id: WorldSeasonId;
  label: string;
  tagline: string;
  ambientTempOffsetC: number;
  cropGrowthMultiplier: number;
  grassTintHex: string;
  oakTintHex: string;
  birchTintHex: string;
  blossomVisibility: number; // 0..1 (peak in spring)
  snowBaseCover: number; // 0..1 (peak in winter)
  dayLengthHours: number;
  weatherWeights: Partial<Record<FoundationWeatherId, number>>;
}

export const WORLD_SEASONS: Record<WorldSeasonId, SeasonDefinition> = {
  spring: {
    id: 'spring',
    label: 'Spring',
    tagline: 'Blossoming cherry canopies, fertile soil & gentle rain showers.',
    ambientTempOffsetC: 1,
    cropGrowthMultiplier: 1.35,
    grassTintHex: '#74C358',
    oakTintHex: '#48A84C',
    birchTintHex: '#84CC5C',
    blossomVisibility: 1.0,
    snowBaseCover: 0.0,
    dayLengthHours: 13.5,
    weatherWeights: { sunny: 0.42, cloudy: 0.22, rainy: 0.24, stormy: 0.06, foggy: 0.06 },
  },
  summer: {
    id: 'summer',
    label: 'Summer',
    tagline: 'Bright high sun, warm breezes, fireflies & lush golden meadows.',
    ambientTempOffsetC: 6,
    cropGrowthMultiplier: 1.25,
    grassTintHex: '#5EA846',
    oakTintHex: '#2F8542',
    birchTintHex: '#56A34A',
    blossomVisibility: 0.35,
    snowBaseCover: 0.0,
    dayLengthHours: 15.0,
    weatherWeights: { sunny: 0.56, cloudy: 0.16, rainy: 0.12, stormy: 0.1, windy: 0.06 },
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn',
    tagline: 'Amber and crimson canopies, crisp air & abundant harvest markets.',
    ambientTempOffsetC: -2,
    cropGrowthMultiplier: 0.95,
    grassTintHex: '#9E9347',
    oakTintHex: '#C96A2B',
    birchTintHex: '#E0A82E',
    blossomVisibility: 0.15,
    snowBaseCover: 0.04,
    dayLengthHours: 11.5,
    weatherWeights: { sunny: 0.3, cloudy: 0.28, windy: 0.18, rainy: 0.14, foggy: 0.1 },
  },
  winter: {
    id: 'winter',
    label: 'Winter',
    tagline: 'Snow-dusted pines, frozen mornings, northern lights & cozy hearths.',
    ambientTempOffsetC: -11,
    cropGrowthMultiplier: 0.45,
    grassTintHex: '#9FB8C4',
    oakTintHex: '#9EB7C9',
    birchTintHex: '#CBDCE6',
    blossomVisibility: 0.0,
    snowBaseCover: 0.72,
    dayLengthHours: 9.5,
    weatherWeights: { snowy: 0.46, cloudy: 0.22, sunny: 0.16, foggy: 0.1, windy: 0.06 },
  },
};

export const SEASON_ORDER: WorldSeasonId[] = ['spring', 'summer', 'autumn', 'winter'];

export interface MoonPhaseInfo {
  index: number; // 0..7
  label: string;
  illumination: number; // 0..1
}

const MOON_PHASE_NAMES = [
  'New Moon',
  'Waxing Crescent',
  'First Quarter',
  'Waxing Gibbous',
  'Full Moon',
  'Waning Gibbous',
  'Last Quarter',
  'Waning Crescent',
];

export function getMoonPhaseInfo(dayCount: number): MoonPhaseInfo {
  const index = ((Math.floor(dayCount) - 1) % 8 + 8) % 8;
  const distFromFull = Math.abs(index - 4);
  const illumination = Math.max(0.08, 1 - distFromFull * 0.23);
  return {
    index,
    label: MOON_PHASE_NAMES[index],
    illumination,
  };
}

export function getTimeOfDayBucket(hour: number): FoundationTimeOfDay {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5.5 && h < 9.5) return 'morning';
  if (h >= 9.5 && h < 17.0) return 'day';
  if (h >= 17.0 && h < 20.0) return 'golden-hour';
  return 'night';
}

export function timePresetToHour(preset: FoundationTimeOfDay): number {
  if (preset === 'morning') return 7.5;
  if (preset === 'day') return 13.0;
  if (preset === 'golden-hour') return 18.25;
  return 22.5;
}

export function formatWorldClock(hour: number): string {
  const wrapped = ((hour % 24) + 24) % 24;
  const h24 = Math.floor(wrapped);
  const mins = Math.floor((wrapped - h24) * 60);
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins.toString().padStart(2, '0')} ${suffix}`;
}

export function computeCelestialState(hour: number, dayCount: number): {
  sunElevation: number; // -1..1
  sunAzimuth: number;
  sunDir: [number, number, number];
  moonDir: [number, number, number];
  isNight: boolean;
  twilightFactor: number; // 0..1 peak at dawn/dusk
  starOpacity: number; // 0..1
  moonPhase: MoonPhaseInfo;
} {
  const h = ((hour % 24) + 24) % 24;
  // 6:00 sunrise (0 rad), 12:00 zenith (PI/2), 18:00 sunset (PI), 24:00 nadir (3PI/2)
  const angle = ((h - 6) / 24) * Math.PI * 2;
  const sunElevation = Math.sin(angle);
  const horiz = Math.cos(angle);
  const sunAzimuth = 0.52;
  const sunX = horiz * Math.cos(sunAzimuth);
  const sunY = sunElevation;
  const sunZ = horiz * Math.sin(sunAzimuth) + 0.24;
  const len = Math.hypot(sunX, sunY, sunZ) || 1;

  const moonX = -sunX;
  const moonY = -sunY;
  const moonZ = -sunZ;

  const isNight = sunElevation < -0.06;
  const twilightFactor = Math.max(0, 1 - Math.abs(sunElevation - 0.04) / 0.28);
  const starOpacity = Math.max(0, Math.min(1, (-sunElevation - 0.02) / 0.34));

  return {
    sunElevation,
    sunAzimuth,
    sunDir: [sunX / len, sunY / len, sunZ / len],
    moonDir: [moonX / len, moonY / len, moonZ / len],
    isNight,
    twilightFactor,
    starOpacity,
    moonPhase: getMoonPhaseInfo(dayCount),
  };
}

export function pickNextWeatherForSeason(
  season: WorldSeasonId,
  biomeId: ContinuousBiomeId,
  seed: number
): FoundationWeatherId {
  if (biomeId === 'polar' && seed > 0.35) return 'snowy';
  if (biomeId === 'desert' && seed > 0.72) return 'sandstorm';
  const weights = WORLD_SEASONS[season].weatherWeights;
  const entries = Object.entries(weights) as [FoundationWeatherId, number][];
  const total = entries.reduce((sum, [, w]) => sum + w, 0) || 1;
  let acc = 0;
  const target = (seed % 1 + 1) % 1;
  for (const [w, weight] of entries) {
    acc += weight / total;
    if (target <= acc) return w;
  }
  return 'sunny';
}

// ============================================================================
// STAGE C — 13 LIVING PROFESSION CITIZENS, SCHEDULES & WEATHER REACTIONS
// ============================================================================

export type CitizenProfessionId =
  | 'innkeeper'
  | 'carpenter'
  | 'architect'
  | 'baker'
  | 'merchant'
  | 'guard'
  | 'farmer'
  | 'blacksmith'
  | 'fisherman'
  | 'stablemaster'
  | 'explorer'
  | 'miner'
  | 'wizard'
  | 'barista'
  | 'grocer'
  | 'mechanic'
  | 'musician'
  | 'courier'
  | 'doctor';

export type CitizenActivityId = 'working' | 'market' | 'socializing' | 'sheltering' | 'resting';

export interface LivingCitizenSpec {
  id: string;
  name: string;
  profession: CitizenProfessionId;
  roleTitle: string;
  settlement: string;
  personality: string;
  greeting: string;
  directionsHint: string;
  creatureLore: string;
  questTip: string;
  shirtHex: string;
  pantsHex: string;
  skinHex: string;
  hairHex: string;
  hatHex?: string;
  accentHex: string;
  workSpot: [number, number];
  marketSpot: [number, number];
  homeSpot: [number, number];
  walkRadius: number;
  favoriteGift: SurvivalResourceId;
  sells: SurvivalResourceId[];
  buys: SurvivalResourceId[];
}

export const LIVING_CITIZENS: LivingCitizenSpec[] = [
  {
    id: 'npc-willow-maya',
    name: 'Maya Lin',
    profession: 'innkeeper',
    roleTitle: 'Willowbrook Innkeeper',
    settlement: 'Willowbrook Suburbs',
    personality: 'Warm, hospitable, and always watching the sky for travelers.',
    greeting:
      'Welcome back to Willowbrook! Your home lane is right here, and the grand boulevard heads straight north into Downtown Zynora.',
    directionsHint:
      'Follow the main avenue North to reach Downtown Zynora Plaza (0, 20), East past Silverwind River to Hearthstone Village, or South to Azure Marina Pier.',
    creatureLore:
      'Meadow deer and rabbits graze peacefully near the eastern brook, and wild horses often trot along the southern ridge.',
    questTip:
      'Try chatting with Rowan at the Willowbrook Meadow Stables or visiting Clara Vance in Aurora Galleria for rare building glass.',
    shirtHex: '#0EA5E9',
    pantsHex: '#1E293B',
    skinHex: '#E6B89C',
    hairHex: '#1F2937',
    accentHex: '#F59E0B',
    workSpot: [10, 142],
    marketSpot: [22, 132],
    homeSpot: [16, 152],
    walkRadius: 6,
    favoriteGift: 'berries',
    sells: ['cookedMeal', 'water', 'berries'],
    buys: ['wheat', 'fish', 'meat'],
  },
  {
    id: 'npc-willow-theo',
    name: 'Theo Mercer',
    profession: 'carpenter',
    roleTitle: 'Master Carpenter',
    settlement: 'Willowbrook Suburbs',
    personality: 'Practical, proud of seasoned oak joinery, speaks concisely.',
    greeting:
      'Good timber makes a lasting home. I mill oak and birch logs right here for anyone expanding Willowbrook.',
    directionsHint:
      'The Dense Emerald Forest lies to the Northwest (-310, 120) if you want tall pine and fallen timber.',
    creatureLore:
      'Beware the Forest Guardians deep under the ancient canopy — bring an iron blade or Ember Bolt magic.',
    questTip:
      'Press B anytime on dry land to place walls, roofs, and lanterns. Building 12 pieces completes the Architect of Zynora mission!',
    shirtHex: '#B45309',
    pantsHex: '#334155',
    skinHex: '#D8A47F',
    hairHex: '#451A03',
    hatHex: '#78350F',
    accentHex: '#D97706',
    workSpot: [-12.0, 166.0],
    marketSpot: [14, 136],
    homeSpot: [-11.5, 162.0],
    walkRadius: 4.5,
    favoriteGift: 'wood',
    sells: ['wood', 'stone'],
    buys: ['wood', 'iron'],
  },
  {
    id: 'npc-stable-rowan',
    name: 'Rowan Bridle',
    profession: 'stablemaster',
    roleTitle: 'Stablemaster & Breeder',
    settlement: 'Willowbrook Meadow',
    personality: 'Gentle with animals, perceptive, loves fast horses.',
    greeting:
      'A well-fed horse will carry you across half the continent without tiring. Bring berries or wheat to bond with your steed!',
    directionsHint:
      'Ride straight East across the stone bridge to Hearthstone Village, or follow the northern highway past Downtown.',
    creatureLore:
      'Four iconic mounts roam Zynora: Chestnut Horses here and at Hearthstone, Desert Camels near Sunspire, and the Astral Steed in Aethelgard.',
    questTip:
      'Stand beside a horse and press F to ride, or talk to me for riding oats and wheat.',
    shirtHex: '#15803D',
    pantsHex: '#422006',
    skinHex: '#E0AC88',
    hairHex: '#5C3A21',
    hatHex: '#92400E',
    accentHex: '#84CC16',
    workSpot: [64, 132],
    marketSpot: [36, 136],
    homeSpot: [58, 144],
    walkRadius: 6,
    favoriteGift: 'wheat',
    sells: ['wheat', 'seeds', 'water'],
    buys: ['berries', 'wheat'],
  },
  {
    id: 'npc-downtown-marcus',
    name: 'Marcus Vance',
    profession: 'architect',
    roleTitle: 'Metropolis Chief Architect',
    settlement: 'Downtown Zynora',
    personality: 'Visionary urban planner who knows every highway and landmark.',
    greeting:
      'Every avenue connects seamlessly across Zynora—walk or drive north to Glacierheim, east to Sunspire Desert, or west to Aethelgard!',
    directionsHint:
      'Downtown Plaza is at (0, 20). The Skyhawk Helicopter waits at (34, 48) and the Galleria Emporium sits just East at (146, 36).',
    creatureLore:
      'Even from the plaza rooftop you can occasionally spot elemental dragons circling the distant northern peaks.',
    questTip:
      'Look for tall colored light beams in the sky — those mark live Travelling Caravans and Starfall Meteors.',
    shirtHex: '#4F46E5',
    pantsHex: '#0F172A',
    skinHex: '#8D5524',
    hairHex: '#111827',
    accentHex: '#38BDF8',
    workSpot: [12, -16],
    marketSpot: [26, 12],
    homeSpot: [18, 6],
    walkRadius: 8,
    favoriteGift: 'glass',
    sells: ['glass', 'metal', 'stone'],
    buys: ['sand', 'stone', 'crystal'],
  },
  {
    id: 'npc-downtown-darius',
    name: 'Captain Darius',
    profession: 'guard',
    roleTitle: 'City Watch Commander',
    settlement: 'Downtown Zynora',
    personality: 'Steadfast, observant, protective of travelers and merchants.',
    greeting:
      'Streets are peaceful inside Downtown and Willowbrook, traveler. Keep your weapon ready if you venture into the deep woods or volcanic ridge.',
    directionsHint:
      'Head West along the avenue to Westgate Forge (-140, 48) for armor and iron pickaxes, or South back to Willowbrook.',
    creatureLore:
      'Shadow Stalkers and Forest Guardians stay out of settled plazas, while Ember Dragons nest high above the volcanic peaks.',
    questTip:
      'Equip a Guardian Buckler or Ranger Plate from the Forge before challenging Crystal Crawlers underground.',
    shirtHex: '#1D4ED8',
    pantsHex: '#1E293B',
    skinHex: '#B97A57',
    hairHex: '#1F2937',
    accentHex: '#CBD5E1',
    workSpot: [-16, 18],
    marketSpot: [8, 22],
    homeSpot: [-12, 6],
    walkRadius: 9,
    favoriteGift: 'iron',
    sells: ['iron', 'metal'],
    buys: ['coal', 'iron'],
  },
  {
    id: 'npc-galleria-elena',
    name: 'Elena Costa',
    profession: 'baker',
    roleTitle: 'Galleria Artisan Baker',
    settlement: 'Aurora Galleria',
    personality: 'Cheerful, energetic, always smelling of warm hearth bread.',
    greeting:
      'Fresh loaves just came out of the oven! Farmer Bram brings us golden wheat from Hearthstone every cycle.',
    directionsHint:
      'You are right outside Aurora Galleria (146, 36). The Downtown Stadium is just North at (166, -54).',
    creatureLore:
      'Honeybees love the spring blossoms around our courtyard — watch them hover near the flower beds!',
    questTip:
      'Keep Hearty Roasts and Pure Water in your pack before trekking into Glacierheim or Sunspire Desert.',
    shirtHex: '#EC4899',
    pantsHex: '#334155',
    skinHex: '#F1C27D',
    hairHex: '#4A2C2A',
    accentHex: '#FDE68A',
    workSpot: [146, 36],
    marketSpot: [134, 28],
    homeSpot: [152, 42],
    walkRadius: 5,
    favoriteGift: 'wheat',
    sells: ['cookedMeal', 'berries', 'water'],
    buys: ['wheat', 'berries', 'fish'],
  },
  {
    id: 'npc-downtown-clara',
    name: 'Clara Vance',
    profession: 'merchant',
    roleTitle: 'Galleria Grand Merchant',
    settlement: 'Aurora Galleria',
    personality: 'Sharp trader who tracks supply, scarcity, and seasonal caravans.',
    greeting:
      'Prices move with real supply across Zynora! When our farmers and miners deliver surplus stock, I pass the savings straight to you.',
    directionsHint:
      'Trade here for refined glass, steel, and crystals, or ride West to Torin at Westgate Forge for raw ore.',
    creatureLore:
      'Caravan scouts report Frost Drakes soaring north of Hearthstone during winter storms.',
    questTip:
      'Building friendship with citizens raises your continental reputation and unlocks permanent trade discounts!',
    shirtHex: '#0F766E',
    pantsHex: '#1E293B',
    skinHex: '#E5B293',
    hairHex: '#3B2314',
    accentHex: '#22D3EE',
    workSpot: [132, 24],
    marketSpot: [142, 32],
    homeSpot: [138, 18],
    walkRadius: 6,
    favoriteGift: 'gold',
    sells: ['glass', 'metal', 'crystal', 'cookedMeal', 'water'],
    buys: ['gold', 'crystal', 'zynoraCore', 'fish', 'wood'],
  },
  {
    id: 'npc-forge-torin',
    name: 'Torin Ironwood',
    profession: 'blacksmith',
    roleTitle: 'Westgate Master Blacksmith',
    settlement: 'Westgate Village Forge',
    personality: 'Deep-voiced, steady, passionate about fine iron and steel.',
    greeting:
      'Hear the anvil ring! I smelt Alpine Iron and Coal into steel plates for every builder and defender in Zynora.',
    directionsHint:
      'Westgate Forge sits West of Downtown (-135, 50). Continue West to reach Emerald Grotto Cave (-450, 260).',
    creatureLore:
      'Crystal Crawlers lurk inside Emerald Grotto and Obsidian Mine — cast Starlight Orb to light up dark tunnels!',
    questTip:
      'Sell me spare Iron Ore or Coal, or open Crafting (Q) to forge an Iron Pickaxe and Guardian Buckler.',
    shirtHex: '#9A3412',
    pantsHex: '#1C1917',
    skinHex: '#C98A63',
    hairHex: '#292524',
    accentHex: '#F97316',
    workSpot: [-136, 50],
    marketSpot: [-122, 46],
    homeSpot: [-142, 58],
    walkRadius: 5,
    favoriteGift: 'coal',
    sells: ['iron', 'metal', 'coal', 'stone'],
    buys: ['iron', 'coal', 'copper', 'gold'],
  },
  {
    id: 'npc-village-bram',
    name: 'Farmer Bram',
    profession: 'farmer',
    roleTitle: 'Hearthstone Grain Farmer',
    settlement: 'Hearthstone Village',
    personality: 'Earthy, patient, deeply tuned to the four seasons and rainfall.',
    greeting:
      'Spring and Summer rain make crops shoot right up! In Winter the frost slows fields, unless you cast Verdant Bloom magic.',
    directionsHint:
      'Cross Silverwind Stone Bridge to the West for Willowbrook, or ride Southeast toward Sunspire Desert.',
    creatureLore:
      'Cows, sheep, and butterflies fill our meadows by day, and fireflies dance above the wheat fields after dusk.',
    questTip:
      'Press G on open soil to plant, water, and harvest your own 3D crops — rain waters them automatically!',
    shirtHex: '#D97706',
    pantsHex: '#422006',
    skinHex: '#D9A077',
    hairHex: '#78350F',
    hatHex: '#B45309',
    accentHex: '#EAB308',
    workSpot: [356, 105],
    marketSpot: [340, 114],
    homeSpot: [364, 96],
    walkRadius: 8,
    favoriteGift: 'seeds',
    sells: ['wheat', 'berries', 'seeds'],
    buys: ['water', 'wood'],
  },
  {
    id: 'npc-marina-kai',
    name: 'Kai Saltwind',
    profession: 'fisherman',
    roleTitle: 'Azure Coast Fisherman',
    settlement: 'Azure Marina Pier',
    personality: 'Relaxed sailor who reads tides, wind, and tropical horizons.',
    greeting:
      'Calm waters bring the best catch! Take the speedboat docked at the pier if you want to explore Coralhaven Tropical Island.',
    directionsHint:
      'Coralhaven Island lies Southeast across Sapphire Bay (340, 650), and the Sunken Coral Vault is underwater at (-380, 620).',
    creatureLore:
      'Sea turtles, reef fish, and bright coastal parrots thrive around the bay — press C underwater to dive down to the coral arches!',
    questTip:
      'Use the pier fishing spot or trade with me for fresh fish to grill Seaside Feasts.',
    shirtHex: '#0284C7',
    pantsHex: '#1E3A5F',
    skinHex: '#C68B59',
    hairHex: '#1E293B',
    hatHex: '#0369A1',
    accentHex: '#38BDF8',
    workSpot: [12, 362],
    marketSpot: [2, 348],
    homeSpot: [18, 344],
    walkRadius: 6,
    favoriteGift: 'wood',
    sells: ['fish', 'water', 'sand'],
    buys: ['wood', 'cookedMeal'],
  },
  {
    id: 'npc-desert-zara',
    name: 'Nomad Zara',
    profession: 'explorer',
    roleTitle: 'Sunspire Pathfinder',
    settlement: 'Sunspire Oasis',
    personality: 'Bold, poetic desert navigator who tracks rare relics and storms.',
    greeting:
      'The golden dunes shift with every wind, friend. Drink plenty of water and watch the horizon for sandstorms.',
    directionsHint:
      'Sunspire Sanctuary lies right here around (525, 530). Head Northwest across the grasslands to return to Downtown.',
    creatureLore:
      'Camels and desert foxes roam the oasis, while Sand Wyrms guard ancient gold veins deep in the eastern dunes.',
    questTip:
      'Craft a Sunspire Desert Cloak at the Workbench (Q) to prevent overheating under the desert sun.',
    shirtHex: '#F59E0B',
    pantsHex: '#78350F',
    skinHex: '#C68642',
    hairHex: '#1C1917',
    hatHex: '#D97706',
    accentHex: '#FDE047',
    workSpot: [525, 530],
    marketSpot: [538, 518],
    homeSpot: [516, 542],
    walkRadius: 8,
    favoriteGift: 'water',
    sells: ['sand', 'gold', 'crystal', 'water'],
    buys: ['water', 'cookedMeal', 'berries'],
  },
  {
    id: 'npc-polar-soren',
    name: 'Dr. Soren Lindqvist',
    profession: 'miner',
    roleTitle: 'Glacierheim Geologist & Miner',
    settlement: 'Glacierheim Polar Outpost',
    personality: 'Thoughtful scientist fascinated by aurora lights and alpine veins.',
    greeting:
      'Step inside the heated outpost if the wind bites! Tonight the Northern Lights shimmer brilliantly across the polar sky.',
    directionsHint:
      'Follow the northern highway South to descend from Glacierheim (-14, -720) back toward Dragonspine Mountains and Downtown.',
    creatureLore:
      'Polar bears, penguins, and Arctic foxes live on the ice shelf, while an ancient Frost Dragon glides over the glacial peaks.',
    questTip:
      'Mine alpine Iron and Coal here, and wear a Glacierheim Thermal Parka so freezing temperatures never drain your health.',
    shirtHex: '#F97316',
    pantsHex: '#1E293B',
    skinHex: '#F3D2C1',
    hairHex: '#CBD5E1',
    accentHex: '#38BDF8',
    workSpot: [-14, -720],
    marketSpot: [-4, -708],
    homeSpot: [-20, -728],
    walkRadius: 6,
    favoriteGift: 'cookedMeal',
    sells: ['iron', 'coal', 'copper', 'snow'],
    buys: ['cookedMeal', 'wood', 'berries'],
  },
  {
    id: 'npc-aethel-lyra',
    name: 'Archmage Lyra',
    profession: 'wizard',
    roleTitle: 'Aethelgard Keeper of Magic',
    settlement: 'Aethelgard Citadel',
    personality: 'Serene, enigmatic scholar of elemental ley lines and dragons.',
    greeting:
      'Welcome to Aethelgard, where glowing ancient trees drink starlight. Channel your elemental spells wisely — magic answers nature itself.',
    directionsHint:
      'The Astral Steed grazes just east of our courtyard (-645, -495). Southeast leads back toward Westgate and Downtown.',
    creatureLore:
      'Sylvan Emerald Dragons soar over Aethelgard while Ember Wyrms circle the volcanic peaks. Observe their grace from afar or prepare Frost magic.',
    questTip:
      'Press T to cast your active spell and Y to cycle between Ember Bolt, Frost Nova, Verdant Bloom, and Starlight Orb!',
    shirtHex: '#7C3AED',
    pantsHex: '#1E1B4B',
    skinHex: '#F5CBA7',
    hairHex: '#E2E8F0',
    hatHex: '#5B21B6',
    accentHex: '#C084FC',
    workSpot: [-718, -535],
    marketSpot: [-706, -522],
    homeSpot: [-724, -542],
    walkRadius: 7,
    favoriteGift: 'crystal',
    sells: ['crystal', 'zynoraCore', 'seeds'],
    buys: ['crystal', 'gold', 'berries'],
  },
  {
    id: 'npc-willow-barista',
    name: 'Clara Beaumont',
    profession: 'barista',
    roleTitle: 'Café Lumière Head Barista',
    settlement: 'Willowbrook Avenue',
    personality: 'Warm, upbeat artisan who knows every neighbor’s morning espresso order.',
    greeting:
      'Bonjour! Step right through the open doors of Café Lumière for a hot espresso, fresh croissant, or hearty bistro plate.',
    directionsHint:
      'Willowbrook Fresh Market is just north down the sidewalk (-19.5, 114) and your home is right next door to the south (-19.5, 155.5).',
    creatureLore:
      'In the early morning, friendly neighborhood cats curl up near the café porch hoping for a bit of cream!',
    questTip:
      'Stop by the Espresso Bar inside Café Lumière whenever your hunger, thirst, or stamina runs low.',
    shirtHex: '#7F1D1D',
    pantsHex: '#1E293B',
    skinHex: '#F0C4A8',
    hairHex: '#3B2314',
    accentHex: '#FDE68A',
    workSpot: [-12.2, 134.5],
    marketSpot: [-11.2, 128.0],
    homeSpot: [-12.4, 137.2],
    walkRadius: 3.2,
    favoriteGift: 'berries',
    sells: ['cookedMeal', 'water', 'berries'],
    buys: ['wheat', 'berries'],
  },
  {
    id: 'npc-willow-grocer',
    name: 'Mateo Rivera',
    profession: 'grocer',
    roleTitle: 'Fresh Market Grocer',
    settlement: 'Willowbrook Avenue',
    personality: 'Friendly neighborhood market manager proud of locally harvested valley produce.',
    greeting:
      'Welcome to Willowbrook Fresh Market! Walk right in to browse stocked aisles for orchard berries, valley flour, garden seeds, and fresh fish.',
    directionsHint:
      'Cross the zebra crosswalk by the Bus Stop (-9.6, 144.5) to reach the Village Fountain Plaza or catch the Express Bus downtown.',
    creatureLore:
      'Farmer Bram delivers crates of Hearthstone grain here every morning while Kai brings fresh coastal fish up from Azure Marina.',
    questTip:
      'Buy Home Garden Seed Kits here and plant them in the cedar planter outside your Willowbrook Residence!',
    shirtHex: '#047857',
    pantsHex: '#1E293B',
    skinHex: '#C68B59',
    hairHex: '#111827',
    accentHex: '#A7F3D0',
    workSpot: [-12.2, 114.0],
    marketSpot: [-10.8, 118.5],
    homeSpot: [-12.4, 110.5],
    walkRadius: 3.4,
    favoriteGift: 'wheat',
    sells: ['berries', 'water', 'wheat', 'seeds', 'fish'],
    buys: ['wheat', 'berries', 'fish', 'meat'],
  },
  {
    id: 'npc-willow-mechanic',
    name: 'Viktor Novak',
    profession: 'mechanic',
    roleTitle: 'Auto Garage Chief Mechanic',
    settlement: 'Willowbrook Avenue',
    personality: 'Dependable gearhead who keeps Willowbrook’s cars, bikes, and buses humming.',
    greeting:
      'Pull right into the bay! My hydraulic lift and crafting workbench are always open if your car needs a tune-up or you need forged tools.',
    directionsHint:
      'The GT Coupe is parked along Willowbrook Avenue out front, and the highway straight north connects directly to Downtown Zynora.',
    creatureLore:
      'Keep your headlights on at dusk—deer sometimes wander across the forest road west of town.',
    questTip:
      'Step inside the Auto Garage to use the Crafting Workbench or order a 20 ZC Tune-Up & Refuel!',
    shirtHex: '#334155',
    pantsHex: '#0F172A',
    skinHex: '#E0AC88',
    hairHex: '#475569',
    hatHex: '#D97706',
    accentHex: '#F59E0B',
    workSpot: [-12.2, 176.0],
    marketSpot: [-11.0, 169.5],
    homeSpot: [-12.5, 179.2],
    walkRadius: 3.4,
    favoriteGift: 'metal',
    sells: ['metal', 'iron', 'coal'],
    buys: ['iron', 'copper', 'coal'],
  },
  {
    id: 'npc-willow-musician',
    name: 'Leo Solis',
    profession: 'musician',
    roleTitle: 'Plaza Acoustic Musician',
    settlement: 'Willowbrook Plaza',
    personality: 'Free-spirited guitarist who fills the village fountain square with warm melodies.',
    greeting:
      'Nothing beats playing by the fountain while the afternoon breeze rolls off the hills. Pull up a bench and enjoy the view of the Citadel!',
    directionsHint:
      'Look east up the ridge to spot the cascading waterfall and Aethelgard Crown Citadel, or walk west across the crosswalk to Café Lumière.',
    creatureLore:
      'Even the neighborhood dogs and meadow birds gather near the plaza whenever the evening chords drift across the square.',
    questTip:
      'Open the World Map (M) to pin any landmark or custom coordinate and follow the 3D GPS sky beacon there!',
    shirtHex: '#6D28D9',
    pantsHex: '#1E293B',
    skinHex: '#D19A72',
    hairHex: '#1C1917',
    accentHex: '#F59E0B',
    workSpot: [23.5, 138.0],
    marketSpot: [18.5, 145.5],
    homeSpot: [26.5, 149.0],
    walkRadius: 5.0,
    favoriteGift: 'berries',
    sells: ['berries', 'water'],
    buys: ['wood', 'berries'],
  },
  {
    id: 'npc-avenue-courier',
    name: 'Kenji Sato',
    profession: 'courier',
    roleTitle: 'Zynora Express Courier',
    settlement: 'Willowbrook–Downtown Corridor',
    personality: 'Swift, punctual runner delivering mail and parcels between Willowbrook and Downtown.',
    greeting:
      'Express delivery coming through! I run parcels up and down Willowbrook Avenue between the Fresh Market, Bus Stop, and Downtown Plaza.',
    directionsHint:
      'Need a quick ride downtown without driving? Interact with the Glass Bus Stop right at (-9.6, 144.5) to board the Express Bus!',
    creatureLore:
      'I pass the Downtown traffic cruisers every morning—the avenue stays busy from sunrise well into the evening.',
    questTip:
      'Double-tap W or hold Shift to sprint with full speed FOV, or hop on the bicycle parked near your home porch.',
    shirtHex: '#0284C7',
    pantsHex: '#1E293B',
    skinHex: '#ECC19C',
    hairHex: '#111827',
    hatHex: '#0369A1',
    accentHex: '#38BDF8',
    workSpot: [-7.2, 122.0],
    marketSpot: [-7.2, 88.0],
    homeSpot: [-7.4, 144.5],
    walkRadius: 4.5,
    favoriteGift: 'water',
    sells: ['water', 'wood', 'seeds'],
    buys: ['cookedMeal', 'water'],
  },
  {
    id: 'npc-downtown-doctor',
    name: 'Dr. Amara Patel',
    profession: 'doctor',
    roleTitle: 'Zynora City Clinic Physician',
    settlement: 'Downtown Zynora',
    personality: 'Calm, caring physician ensuring explorers stay hydrated and healthy across every biome.',
    greeting:
      'Good to see you healthy and active! Remember to dress warmly for Glacierheim and keep clean water packed for the Sunspire Dunes.',
    directionsHint:
      'Downtown Plaza is right beside us at (0, 20), and Aurora Galleria Emporium sits just east at (146, 36).',
    creatureLore:
      'Wilderness bears and Frost Colossi keep their distance from city districts, so Downtown is always a safe place to recover.',
    questTip:
      'Sleeping in your Willowbrook Residence bed restores 100% Health, Hunger, Thirst, and Stamina for free.',
    shirtHex: '#F8FAFC',
    pantsHex: '#0F766E',
    skinHex: '#A5694F',
    hairHex: '#111827',
    accentHex: '#10B981',
    workSpot: [24.0, 34.0],
    marketSpot: [14.0, 24.0],
    homeSpot: [28.0, 28.0],
    walkRadius: 6.0,
    favoriteGift: 'berries',
    sells: ['water', 'berries', 'cookedMeal'],
    buys: ['berries', 'water', 'crystal'],
  },
];

export function resolveCitizenSchedule(
  spec: LivingCitizenSpec,
  worldHour: number,
  weather: FoundationWeatherId
): {
  targetX: number;
  targetZ: number;
  activity: CitizenActivityId;
  statusText: string;
} {
  const h = ((worldHour % 24) + 24) % 24;
  const harshWeather =
    weather === 'stormy' || weather === 'sandstorm' || (weather === 'rainy' && spec.profession !== 'fisherman');

  if (harshWeather && spec.profession !== 'guard') {
    return {
      targetX: spec.homeSpot[0],
      targetZ: spec.homeSpot[1],
      activity: 'sheltering',
      statusText: `Sheltering indoors from ${weather} weather`,
    };
  }

  if (h >= 21.5 || h < 5.5) {
    if (spec.profession === 'guard' || spec.profession === 'doctor') {
      return {
        targetX: spec.workSpot[0],
        targetZ: spec.workSpot[1],
        activity: 'working',
        statusText: spec.profession === 'guard' ? 'Night watch patrol' : 'On-call night clinic shift',
      };
    }
    return {
      targetX: spec.homeSpot[0],
      targetZ: spec.homeSpot[1],
      activity: 'resting',
      statusText: 'Resting near home hearth',
    };
  }

  if (h >= 12.5 && h < 15.5) {
    return {
      targetX: spec.marketSpot[0],
      targetZ: spec.marketSpot[1],
      activity: 'market',
      statusText:
        spec.profession === 'courier'
          ? 'Delivering midday parcels along Willowbrook Ave'
          : spec.profession === 'musician'
            ? 'Performing midday plaza acoustic set'
            : 'Trading & exchanging goods at local market',
    };
  }

  if (h >= 18.0 && h < 21.5) {
    return {
      targetX: (spec.marketSpot[0] + spec.homeSpot[0]) * 0.5,
      targetZ: (spec.marketSpot[1] + spec.homeSpot[1]) * 0.5,
      activity: 'socializing',
      statusText:
        spec.profession === 'barista'
          ? 'Serving evening espresso & pastries'
          : spec.profession === 'musician'
            ? 'Playing sunset melodies at the fountain'
            : 'Evening gathering & conversation',
    };
  }

  return {
    targetX: spec.workSpot[0],
    targetZ: spec.workSpot[1],
    activity: 'working',
    statusText: `Working as ${spec.roleTitle}`,
  };
}

// ============================================================================
// INTERCONNECTED SUPPLY-CHAIN ECONOMY, RELATIONSHIPS & HORSE BONDS
// ============================================================================

export interface CivilizationLogEntry {
  id: string;
  timeLabel: string;
  text: string;
  kind: 'supply' | 'trade' | 'weather' | 'social';
}

export interface NpcRelationState {
  friendship: number; // 0..100
  timesSpoken: number;
  giftedCount: number;
  lastTopic: string;
}

export interface HorseBondState {
  bond: number; // 0..100
  staminaBonus: number; // 0..35
  speedBonus: number; // 0..3.5 m/s
  lastFedDay: number;
}

export interface WorldEconomyState {
  marketStock: Record<SurvivalResourceId, number>;
  reputation: number; // 0..100 settlement trust
  npcRelations: Record<string, NpcRelationState>;
  horseBonds: Record<string, HorseBondState>;
  recentEvents: CivilizationLogEntry[];
  supplyTicksCompleted: number;
}

export const BASE_RESOURCE_PRICES: Record<SurvivalResourceId, number> = {
  wood: 4,
  stone: 5,
  sand: 4,
  snow: 3,
  glass: 9,
  metal: 14,
  coal: 7,
  iron: 15,
  copper: 12,
  gold: 55,
  crystal: 42,
  zynoraCore: 140,
  wheat: 6,
  berries: 5,
  meat: 11,
  fish: 16,
  cookedMeal: 18,
  water: 6,
  seeds: 5,
};

export const DEFAULT_MARKET_STOCK: Record<SurvivalResourceId, number> = {
  wood: 36,
  stone: 32,
  sand: 26,
  snow: 24,
  glass: 18,
  metal: 16,
  coal: 22,
  iron: 16,
  copper: 18,
  gold: 6,
  crystal: 9,
  zynoraCore: 2,
  wheat: 28,
  berries: 24,
  meat: 14,
  fish: 14,
  cookedMeal: 16,
  water: 30,
  seeds: 24,
};

export function createDefaultEconomyState(): WorldEconomyState {
  return {
    marketStock: { ...DEFAULT_MARKET_STOCK },
    reputation: 15,
    npcRelations: {},
    horseBonds: {
      'mount-willow-horse': { bond: 20, staminaBonus: 5, speedBonus: 0.5, lastFedDay: 0 },
    },
    recentEvents: [
      {
        id: 'init-1',
        timeLabel: '08:00 AM',
        text: 'Farmer Bram delivered golden wheat to Aurora Galleria Bakery.',
        kind: 'supply',
      },
      {
        id: 'init-2',
        timeLabel: '08:30 AM',
        text: 'Torin Ironwood lit the Westgate Forge with Alpine Iron & Coal.',
        kind: 'supply',
      },
    ],
    supplyTicksCompleted: 0,
  };
}

export function getSupplyDemandMultiplier(stock: number, resourceId: SurvivalResourceId): number {
  const baseline = DEFAULT_MARKET_STOCK[resourceId] || 18;
  const ratio = Math.max(0.15, stock) / baseline;
  // Scarce stock (< baseline) raises price up to 1.45x; surplus drops price down to 0.72x
  const raw = 1 + (1 - ratio) * 0.42;
  return Math.max(0.72, Math.min(1.45, Math.round(raw * 100) / 100));
}

export function getDynamicResourcePrice(
  economy: WorldEconomyState,
  resourceId: SurvivalResourceId,
  mode: 'buy' | 'sell',
  npcId?: string
): { price: number; multiplier: number; stock: number; discountPct: number } {
  const base = BASE_RESOURCE_PRICES[resourceId] ?? 10;
  const stock = economy.marketStock[resourceId] ?? 10;
  const multiplier = getSupplyDemandMultiplier(stock, resourceId);
  const friendBonus = npcId ? (economy.npcRelations[npcId]?.friendship ?? 0) * 0.0008 : 0;
  const repBonus = (economy.reputation / 100) * 0.12;
  const totalBenefit = Math.min(0.18, repBonus + friendBonus);

  if (mode === 'buy') {
    const price = Math.max(2, Math.round(base * multiplier * (1 - totalBenefit)));
    return { price, multiplier, stock, discountPct: Math.round(totalBenefit * 100) };
  }
  const sellPrice = Math.max(1, Math.round(base * 0.68 * multiplier * (1 + totalBenefit * 0.5)));
  return { price: sellPrice, multiplier, stock, discountPct: Math.round(totalBenefit * 50) };
}

export function tickCivilizationEconomy(
  prev: WorldEconomyState,
  season: WorldSeasonId,
  weather: FoundationWeatherId,
  worldHour: number
): WorldEconomyState {
  const nextStock = { ...prev.marketStock };
  const events: CivilizationLogEntry[] = [...prev.recentEvents];
  const timeLabel = formatWorldClock(worldHour);
  const tickNum = prev.supplyTicksCompleted + 1;
  const seasonDef = WORLD_SEASONS[season];
  const isStorm = weather === 'stormy' || weather === 'sandstorm';
  const isNight = worldHour < 6 || worldHour >= 21.5;

  const pushLog = (text: string, kind: CivilizationLogEntry['kind'] = 'supply') => {
    events.unshift({ id: `civ-${tickNum}-${events.length}`, timeLabel, text, kind });
  };

  if (isNight) {
    // Evening tavern & inn consumption
    if (nextStock.cookedMeal > 4) {
      nextStock.cookedMeal = Math.max(2, nextStock.cookedMeal - 1);
    }
    return {
      ...prev,
      marketStock: nextStock,
      recentEvents: events.slice(0, 14),
      supplyTicksCompleted: tickNum,
    };
  }

  // Real rotating supply-chain production steps across Zynora settlements
  const phase = tickNum % 5;
  if (phase === 0) {
    // Farmer -> Harvests Wheat & Berries (scaled by season)
    const wheatGain = Math.max(1, Math.round(3 * seasonDef.cropGrowthMultiplier * (isStorm ? 0.5 : 1)));
    const berryGain = season === 'winter' ? 0 : Math.max(1, Math.round(2 * seasonDef.cropGrowthMultiplier));
    nextStock.wheat = Math.min(60, (nextStock.wheat ?? 0) + wheatGain);
    nextStock.berries = Math.min(50, (nextStock.berries ?? 0) + berryGain);
    pushLog(
      `Farmer Bram harvested +${wheatGain} Wheat${berryGain > 0 ? ` & +${berryGain} Berries` : ''} in ${seasonDef.label} fields.`
    );
  } else if (phase === 1) {
    // Baker -> Consumes Wheat to bake Hearty Meals for Aurora Galleria & Inns
    if ((nextStock.wheat ?? 0) >= 2) {
      nextStock.wheat -= 2;
      nextStock.cookedMeal = Math.min(45, (nextStock.cookedMeal ?? 0) + 2);
      pushLog('Elena Costa milled 2 Wheat into +2 fresh Hearty Meals at Galleria Bakery.');
    }
  } else if (phase === 2) {
    // Miner -> Extracts Iron & Coal at Glacierheim & Mountain Veins
    const oreGain = isStorm ? 1 : 2;
    nextStock.iron = Math.min(45, (nextStock.iron ?? 0) + oreGain);
    nextStock.coal = Math.min(50, (nextStock.coal ?? 0) + oreGain);
    pushLog(`Dr. Soren shipped +${oreGain} Iron Ore & +${oreGain} Coal south to Westgate Forge.`);
  } else if (phase === 3) {
    // Blacksmith -> Consumes Iron + Coal to forge Steel Plates
    if ((nextStock.iron ?? 0) >= 2 && (nextStock.coal ?? 0) >= 1) {
      nextStock.iron -= 2;
      nextStock.coal -= 1;
      nextStock.metal = Math.min(45, (nextStock.metal ?? 0) + 3);
      pushLog('Torin Ironwood forged +3 Refined Steel from Iron & Coal at Westgate Forge.');
    }
  } else {
    // Fisherman & Carpenter -> Fish + Timber
    if (!isStorm) {
      nextStock.fish = Math.min(40, (nextStock.fish ?? 0) + 2);
      nextStock.wood = Math.min(65, (nextStock.wood ?? 0) + 3);
      pushLog('Kai Saltwind landed +2 Fresh Fish & Theo Mercer milled +3 Seasoned Timber.');
    } else {
      pushLog(`Harsh ${weather} paused coastal fishing; citizens sheltered across settlements.`, 'weather');
    }
  }

  return {
    ...prev,
    marketStock: nextStock,
    recentEvents: events.slice(0, 14),
    supplyTicksCompleted: tickNum,
  };
}

export function applyMarketTradeToEconomy(
  prev: WorldEconomyState,
  resourceId: SurvivalResourceId,
  deltaStock: number, // negative when player buys, positive when player sells
  npcId?: string,
  logSummary?: string,
  worldHour = 12
): WorldEconomyState {
  const nextStock = {
    ...prev.marketStock,
    [resourceId]: Math.max(0, Math.min(80, (prev.marketStock[resourceId] ?? 10) + deltaStock)),
  };
  const nextRelations = { ...prev.npcRelations };
  if (npcId) {
    const cur = nextRelations[npcId] ?? {
      friendship: 10,
      timesSpoken: 1,
      giftedCount: 0,
      lastTopic: 'trade',
    };
    nextRelations[npcId] = {
      ...cur,
      friendship: Math.min(100, cur.friendship + 3),
      lastTopic: 'trade',
    };
  }
  const events = logSummary
    ? [
        {
          id: `tr-${Date.now()}`,
          timeLabel: formatWorldClock(worldHour),
          text: logSummary,
          kind: 'trade' as const,
        },
        ...prev.recentEvents,
      ].slice(0, 14)
    : prev.recentEvents;

  return {
    ...prev,
    marketStock: nextStock,
    reputation: Math.min(100, prev.reputation + 1),
    npcRelations: nextRelations,
    recentEvents: events,
  };
}

export function buildLocalNpcReply(params: {
  citizen: LivingCitizenSpec;
  topic: 'greeting' | 'directions' | 'profession' | 'settlement' | 'economy' | 'creatures' | 'quests' | 'custom';
  playerMessage?: string;
  worldHour: number;
  season: WorldSeasonId;
  weather: FoundationWeatherId;
  economy: WorldEconomyState;
}): string {
  const { citizen, topic, playerMessage, worldHour, season, weather, economy } = params;
  const schedule = resolveCitizenSchedule(citizen, worldHour, weather);
  const seasonDef = WORLD_SEASONS[season];
  const relation = economy.npcRelations[citizen.id];
  const friendLvl = relation?.friendship ?? 10;
  const clockStr = formatWorldClock(worldHour);

  if (topic === 'directions') {
    return `${citizen.directionsHint} Right now it is ${clockStr} (${seasonDef.label}), and you can always press M to orient on the continent map.`;
  }
  if (topic === 'profession') {
    return `I work as ${citizen.roleTitle} in ${citizen.settlement}. Right now I'm ${schedule.statusText.toLowerCase()}. ${
      citizen.sells.length > 0
        ? `I supply ${citizen.sells.join(', ')} to travelers and local markets.`
        : ''
    }`;
  }
  if (topic === 'settlement') {
    const latest = economy.recentEvents[0]?.text ?? 'Trade carts have been busy along the main roads.';
    return `${citizen.settlement} is thriving in ${seasonDef.label} (${weather}). Latest local news: "${latest}" Your settlement trust is ${economy.reputation}/100.`;
  }
  if (topic === 'economy') {
    const sampleRes = citizen.sells[0] ?? 'wheat';
    const quote = getDynamicResourcePrice(economy, sampleRes, 'buy', citizen.id);
    const status =
      quote.multiplier > 1.12 ? 'scarce (higher prices)' : quote.multiplier < 0.9 ? 'abundant (great bargains!)' : 'steady';
    return `Market stock of ${sampleRes} is currently ${quote.stock} units — prices are ${status} at ${quote.price} ZC${
      quote.discountPct > 0 ? ` including your ${quote.discountPct}% reputation discount` : ''
    }. Switch to the Trade tab to buy or sell directly!`;
  }
  if (topic === 'creatures') {
    return citizen.creatureLore;
  }
  if (topic === 'quests') {
    return citizen.questTip;
  }
  if (topic === 'custom' && playerMessage) {
    const q = playerMessage.toLowerCase();
    if (/where|way|road|north|south|east|west|city|village|desert|polar|castle|island|cave/.test(q)) {
      const lm = CONTINUOUS_LANDMARKS.find((l) => q.includes(l.name.toLowerCase().split(' ')[0]));
      if (lm) {
        return `${lm.name} sits around (${lm.x}m, ${lm.z}m) in ${CONTINUOUS_BIOMES[lm.biome].name}. ${lm.description}`;
      }
      return citizen.directionsHint;
    }
    if (/dragon|magic|spell|monster|animal|horse|bird|wolf|bear/.test(q)) {
      return `${citizen.creatureLore} If you practice magic, press T to cast spells or visit Archmage Lyra in Aethelgard.`;
    }
    if (/price|shop|buy|sell|trade|market|stock|economy|coin|credit/.test(q)) {
      const sampleRes = citizen.sells[0] ?? 'wheat';
      const quote = getDynamicResourcePrice(economy, sampleRes, 'buy', citizen.id);
      return `Today in ${citizen.settlement}, ${sampleRes} trades around ${quote.price} ZC (${quote.stock} in continental stock). Open my Trade tab to exchange goods right away!`;
    }
    if (/weather|rain|snow|storm|season|spring|summer|autumn|winter|night|time/.test(q)) {
      return `It is ${clockStr} during ${seasonDef.label}, and the skies are ${weather}. ${seasonDef.tagline} Right now I'm ${schedule.statusText.toLowerCase()}.`;
    }
    if (/job|work|profession|do you do|who are you/.test(q)) {
      return `I'm ${citizen.name}, ${citizen.roleTitle} here in ${citizen.settlement}. ${citizen.personality} Currently: ${schedule.statusText}.`;
    }
    return friendLvl >= 40
      ? `Always glad to hear from a trusted friend! Here in ${citizen.settlement} (${clockStr}, ${seasonDef.label}), ${citizen.questTip}`
      : `Good question, traveler. As ${citizen.roleTitle} in ${citizen.settlement}, I keep close watch on local trade and roads. ${citizen.greeting}`;
  }
  return `${citizen.greeting} (${schedule.statusText} · ${clockStr})`;
}

// ============================================================================
// STAGE E TIE-IN — PLAYABLE ELEMENTAL MAGIC SPELLS
// ============================================================================

export type MagicSpellId = 'ember-bolt' | 'frost-nova' | 'verdant-bloom' | 'starlight-orb';

export interface MagicSpellSpec {
  id: MagicSpellId;
  name: string;
  element: 'Fire' | 'Ice' | 'Nature' | 'Light';
  description: string;
  accentHex: string;
  staminaCost: number;
  cooldownSec: number;
  damage: number;
  range: number;
}

export const MAGIC_SPELLS: MagicSpellSpec[] = [
  {
    id: 'ember-bolt',
    name: 'Ember Bolt',
    element: 'Fire',
    description: 'Launches a blazing fire orb that scorches monsters and illuminates the night.',
    accentHex: '#F97316',
    staminaCost: 14,
    cooldownSec: 1.1,
    damage: 36,
    range: 26,
  },
  {
    id: 'frost-nova',
    name: 'Frost Nova',
    element: 'Ice',
    description: 'Unleashes a crystalline freezing wave damaging all nearby hostile creatures.',
    accentHex: '#38BDF8',
    staminaCost: 18,
    cooldownSec: 2.2,
    damage: 30,
    range: 10,
  },
  {
    id: 'verdant-bloom',
    name: 'Verdant Bloom',
    element: 'Nature',
    description: 'Restores +18 Health and accelerates growth of all nearby 3D farm crops!',
    accentHex: '#34D399',
    staminaCost: 16,
    cooldownSec: 3.0,
    damage: 0,
    range: 14,
  },
  {
    id: 'starlight-orb',
    name: 'Starlight Orb',
    element: 'Light',
    description: 'Summons a floating arcane lantern orb that orbits you for 25s, lighting caves & nights.',
    accentHex: '#FDE047',
    staminaCost: 12,
    cooldownSec: 2.0,
    damage: 0,
    range: 12,
  },
];
