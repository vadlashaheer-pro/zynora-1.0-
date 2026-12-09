import * as THREE from 'three';
import {
  CONTINUOUS_BIOMES,
  sampleContinuousHeight,
  type ContinuousBiomeId,
} from './worldBiomeMath';
import { WORLD_SEASONS, type WorldSeasonId } from './livingUniverseState';

// ============================================================================
// ZYNORA WORLD 2.0 — SURVIVAL, EXPANDED INVENTORY, EQUIPMENT, CRAFTING & FARMING
// ============================================================================

export type SurvivalResourceId =
  | 'wood'
  | 'stone'
  | 'coal'
  | 'iron'
  | 'copper'
  | 'gold'
  | 'crystal'
  | 'zynoraCore'
  | 'sand'
  | 'glass'
  | 'metal'
  | 'wheat'
  | 'berries'
  | 'meat'
  | 'fish'
  | 'water'
  | 'cookedMeal'
  | 'seeds'
  | 'snow';

export type ExpandedInventory = Record<SurvivalResourceId, number>;

export const DEFAULT_EXPANDED_INVENTORY: ExpandedInventory = {
  wood: 24,
  stone: 20,
  coal: 4,
  iron: 4,
  copper: 2,
  gold: 0,
  crystal: 6,
  zynoraCore: 0,
  sand: 8,
  glass: 10,
  metal: 8,
  wheat: 6,
  berries: 6,
  meat: 2,
  fish: 1,
  water: 4,
  cookedMeal: 2,
  seeds: 6,
  snow: 4,
};

export interface SurvivalResourceMeta {
  id: SurvivalResourceId;
  label: string;
  category: 'material' | 'ore' | 'food' | 'arcane';
  colorHex: string;
  edible?: { health?: number; hunger?: number; thirst?: number; stamina?: number };
}

export const SURVIVAL_RESOURCE_META: Record<SurvivalResourceId, SurvivalResourceMeta> = {
  wood: { id: 'wood', label: 'Timber', category: 'material', colorHex: '#B47B4C' },
  stone: { id: 'stone', label: 'Stone', category: 'material', colorHex: '#94A3B8' },
  sand: { id: 'sand', label: 'Sand', category: 'material', colorHex: '#E7C88B' },
  snow: { id: 'snow', label: 'Snow', category: 'material', colorHex: '#E0F2FE' },
  glass: { id: 'glass', label: 'Glass', category: 'material', colorHex: '#7DD3FC' },
  metal: { id: 'metal', label: 'Steel', category: 'material', colorHex: '#64748B' },
  coal: { id: 'coal', label: 'Coal', category: 'ore', colorHex: '#334155' },
  iron: { id: 'iron', label: 'Iron Ore', category: 'ore', colorHex: '#CBD5E1' },
  copper: { id: 'copper', label: 'Copper', category: 'ore', colorHex: '#EA580C' },
  gold: { id: 'gold', label: 'Gold Ore', category: 'ore', colorHex: '#FACC15' },
  crystal: { id: 'crystal', label: 'Crystal', category: 'arcane', colorHex: '#A855F7' },
  zynoraCore: { id: 'zynoraCore', label: 'Zynora Core', category: 'arcane', colorHex: '#22D3EE' },
  wheat: {
    id: 'wheat',
    label: 'Wheat',
    category: 'food',
    colorHex: '#EAB308',
    edible: { hunger: 12, stamina: 10 },
  },
  berries: {
    id: 'berries',
    label: 'Wild Berries',
    category: 'food',
    colorHex: '#F43F5E',
    edible: { health: 6, hunger: 14, thirst: 10 },
  },
  meat: {
    id: 'meat',
    label: 'Raw Venison',
    category: 'food',
    colorHex: '#EF4444',
    edible: { hunger: 16, health: 4 },
  },
  fish: {
    id: 'fish',
    label: 'Fresh Fish',
    category: 'food',
    colorHex: '#38BDF8',
    edible: { hunger: 18, health: 8 },
  },
  cookedMeal: {
    id: 'cookedMeal',
    label: 'Hearty Roast',
    category: 'food',
    colorHex: '#FB923C',
    edible: { health: 28, hunger: 42, stamina: 35 },
  },
  water: {
    id: 'water',
    label: 'Pure Water',
    category: 'food',
    colorHex: '#0EA5E9',
    edible: { thirst: 45, stamina: 18 },
  },
  seeds: { id: 'seeds', label: 'Crop Seeds', category: 'food', colorHex: '#4ADE80' },
};

// ============================================================================
// EQUIPMENT, TOOLS, WEAPONS & ARMOR
// ============================================================================

export type EquipmentSlot = 'tool' | 'weapon' | 'offhand' | 'armor';

export type EquipmentId =
  | 'stone-pickaxe'
  | 'iron-pickaxe'
  | 'zynora-pickaxe'
  | 'iron-sword'
  | 'starlight-blade'
  | 'hunter-bow'
  | 'arcane-staff'
  | 'guardian-shield'
  | 'explorer-armor'
  | 'thermal-parka'
  | 'desert-cloak';

export interface EquipmentSpec {
  id: EquipmentId;
  name: string;
  slot: EquipmentSlot;
  description: string;
  accentHex: string;
  miningPower?: number;
  attackDamage?: number;
  attackRange?: number;
  ranged?: boolean;
  defenseBonus?: number; // 0..0.6 damage reduction
  coldProtection?: number; // +C comfort shift in polar
  heatProtection?: number; // -C comfort shift in desert
}

export const EQUIPMENT_CATALOG: Record<EquipmentId, EquipmentSpec> = {
  'stone-pickaxe': {
    id: 'stone-pickaxe',
    name: 'Stone Pickaxe',
    slot: 'tool',
    description: 'Reliable mining tool for timber, stone, coal, and copper.',
    accentHex: '#94A3B8',
    miningPower: 1,
  },
  'iron-pickaxe': {
    id: 'iron-pickaxe',
    name: 'Forged Iron Pickaxe',
    slot: 'tool',
    description: 'Faster ore extraction capable of cracking iron, gold, and crystal veins.',
    accentHex: '#CBD5E1',
    miningPower: 2,
  },
  'zynora-pickaxe': {
    id: 'zynora-pickaxe',
    name: 'Zynora Core Pickaxe',
    slot: 'tool',
    description: 'Masterwork harmonic pickaxe that shatters every mineral node rapidly.',
    accentHex: '#22D3EE',
    miningPower: 3,
  },
  'iron-sword': {
    id: 'iron-sword',
    name: 'Tempered Iron Blade',
    slot: 'weapon',
    description: 'Balanced close-quarters blade for defending against wild beasts.',
    accentHex: '#E2E8F0',
    attackDamage: 24,
    attackRange: 3.6,
  },
  'starlight-blade': {
    id: 'starlight-blade',
    name: 'Starlight Greatsword',
    slot: 'weapon',
    description: 'Crystal-infused Zynora blade that cleaves monsters with radiant arcs.',
    accentHex: '#A855F7',
    attackDamage: 42,
    attackRange: 4.3,
  },
  'hunter-bow': {
    id: 'hunter-bow',
    name: 'Emerald Longbow',
    slot: 'weapon',
    description: 'Precision ranged bow for engaging distant monsters safely.',
    accentHex: '#10B981',
    attackDamage: 28,
    attackRange: 18.0,
    ranged: true,
  },
  'arcane-staff': {
    id: 'arcane-staff',
    name: 'Aethelgard Arcane Staff',
    slot: 'weapon',
    description: 'Fires luminous Zynora energy bolts across long distances.',
    accentHex: '#38BDF8',
    attackDamage: 38,
    attackRange: 22.0,
    ranged: true,
  },
  'guardian-shield': {
    id: 'guardian-shield',
    name: 'Guardian Buckler',
    slot: 'offhand',
    description: 'Halves incoming damage from monster attacks.',
    accentHex: '#F59E0B',
    defenseBonus: 0.35,
  },
  'explorer-armor': {
    id: 'explorer-armor',
    name: 'Ranger Plate Vest',
    slot: 'armor',
    description: 'Reinforced steel-weave vest reducing combat damage.',
    accentHex: '#64748B',
    defenseBonus: 0.25,
    coldProtection: 5,
    heatProtection: 4,
  },
  'thermal-parka': {
    id: 'thermal-parka',
    name: 'Glacierheim Thermal Parka',
    slot: 'armor',
    description: 'Insulated polar expedition suit preventing freezing in Glacierheim.',
    accentHex: '#38BDF8',
    defenseBonus: 0.15,
    coldProtection: 28,
  },
  'desert-cloak': {
    id: 'desert-cloak',
    name: 'Sunspire Desert Cloak',
    slot: 'armor',
    description: 'Breathable sun-weave mantle protecting against desert heat.',
    accentHex: '#F59E0B',
    defenseBonus: 0.12,
    heatProtection: 22,
  },
};

export interface PlayerEquipmentState {
  owned: EquipmentId[];
  equipped: {
    tool: EquipmentId;
    weapon: EquipmentId;
    offhand: EquipmentId | null;
    armor: EquipmentId | null;
  };
}

export const DEFAULT_PLAYER_EQUIPMENT: PlayerEquipmentState = {
  owned: ['stone-pickaxe', 'iron-sword'],
  equipped: {
    tool: 'stone-pickaxe',
    weapon: 'iron-sword',
    offhand: null,
    armor: null,
  },
};

// ============================================================================
// MULTI-STATION SURVIVAL CRAFTING RECIPES
// ============================================================================

export type CraftingStationKind = 'hand' | 'workbench' | 'furnace' | 'forge' | 'arcane';

export interface SurvivalCraftRecipe {
  id: string;
  label: string;
  station: CraftingStationKind;
  description: string;
  inputs: Partial<ExpandedInventory>;
  outputs?: Partial<ExpandedInventory>;
  unlockEquipment?: EquipmentId;
}

export const SURVIVAL_CRAFTING_RECIPES: SurvivalCraftRecipe[] = [
  // Hand & Campfire
  {
    id: 'rcp-cook-meal',
    label: 'Cook Hearty Roast (x2)',
    station: 'hand',
    description: 'Roast raw venison or wheat over timber for high health & hunger recovery.',
    inputs: { meat: 1, wood: 1 },
    outputs: { cookedMeal: 2 },
  },
  {
    id: 'rcp-cook-fish',
    label: 'Grill Seaside Feast (x2)',
    station: 'hand',
    description: 'Grill fresh fish into nourishing survival meals.',
    inputs: { fish: 1, wood: 1 },
    outputs: { cookedMeal: 2 },
  },
  {
    id: 'rcp-bake-bread',
    label: 'Bake Hearthstone Loaf (x2)',
    station: 'hand',
    description: 'Mill golden wheat into traveling rations.',
    inputs: { wheat: 2 },
    outputs: { cookedMeal: 2 },
  },
  {
    id: 'rcp-purify-water',
    label: 'Purify Fresh Water (x3)',
    station: 'hand',
    description: 'Melt clean snow or press berries into drinkable flasks.',
    inputs: { snow: 2 },
    outputs: { water: 3 },
  },
  {
    id: 'rcp-extract-seeds',
    label: 'Prepare Crop Seeds (x4)',
    station: 'hand',
    description: 'Separate viable planting seeds from wild berries and wheat.',
    inputs: { berries: 2 },
    outputs: { seeds: 4 },
  },
  // Workbench
  {
    id: 'rcp-hunter-bow',
    label: 'Craft Emerald Longbow',
    station: 'workbench',
    description: 'Carve flexible timber and copper tips into a long-range hunting bow.',
    inputs: { wood: 8, copper: 2 },
    unlockEquipment: 'hunter-bow',
  },
  {
    id: 'rcp-thermal-parka',
    label: 'Tailor Glacierheim Thermal Parka',
    station: 'workbench',
    description: 'Essential cold-weather expedition gear for exploring polar glaciers.',
    inputs: { wood: 4, wheat: 4, coal: 2 },
    unlockEquipment: 'thermal-parka',
  },
  {
    id: 'rcp-desert-cloak',
    label: 'Weave Sunspire Desert Cloak',
    station: 'workbench',
    description: 'Light reflective cloak that shields against scorching desert sun.',
    inputs: { wheat: 4, sand: 4, copper: 1 },
    unlockEquipment: 'desert-cloak',
  },
  // Furnace
  {
    id: 'rcp-smelt-glass',
    label: 'Smelt Tempered Glass (x5)',
    station: 'furnace',
    description: 'Melt desert or coastal sand into clear architectural glass.',
    inputs: { sand: 3, coal: 1 },
    outputs: { glass: 5 },
  },
  {
    id: 'rcp-smelt-steel',
    label: 'Smelt Refined Steel (x4)',
    station: 'furnace',
    description: 'Smelt iron ore with coal into strong structural steel.',
    inputs: { iron: 2, coal: 1 },
    outputs: { metal: 4 },
  },
  // Forge
  {
    id: 'rcp-iron-pickaxe',
    label: 'Forge Iron Pickaxe',
    station: 'forge',
    description: 'Upgrades mining speed & unlocks high-tier crystal/gold veins.',
    inputs: { iron: 4, wood: 3 },
    unlockEquipment: 'iron-pickaxe',
  },
  {
    id: 'rcp-guardian-shield',
    label: 'Forge Guardian Buckler',
    station: 'forge',
    description: 'Off-hand shield that significantly reduces monster damage.',
    inputs: { metal: 4, wood: 3, copper: 2 },
    unlockEquipment: 'guardian-shield',
  },
  {
    id: 'rcp-explorer-armor',
    label: 'Forge Ranger Plate Vest',
    station: 'forge',
    description: 'Sturdy all-biome armor plating.',
    inputs: { metal: 6, iron: 3 },
    unlockEquipment: 'explorer-armor',
  },
  // Arcane Altar
  {
    id: 'rcp-starlight-blade',
    label: 'Infuse Starlight Greatsword',
    station: 'arcane',
    description: 'Radiant high-damage greatsword forged from steel, gold, and crystal.',
    inputs: { metal: 4, gold: 2, crystal: 4 },
    unlockEquipment: 'starlight-blade',
  },
  {
    id: 'rcp-arcane-staff',
    label: 'Attune Aethelgard Arcane Staff',
    station: 'arcane',
    description: 'Long-range luminous energy staff powered by a Zynora Core.',
    inputs: { wood: 4, crystal: 5, zynoraCore: 1 },
    unlockEquipment: 'arcane-staff',
  },
  {
    id: 'rcp-zynora-pickaxe',
    label: 'Attune Zynora Core Pickaxe',
    station: 'arcane',
    description: 'Ultimate harmonic mining tool.',
    inputs: { metal: 4, crystal: 4, zynoraCore: 1 },
    unlockEquipment: 'zynora-pickaxe',
  },
  {
    id: 'rcp-condense-core',
    label: 'Synthesize Zynora Core (x1)',
    station: 'arcane',
    description: 'Fuse pure gold and arcane crystals into a resonant Zynora Core.',
    inputs: { crystal: 6, gold: 3 },
    outputs: { zynoraCore: 1 },
  },
];

// ============================================================================
// SURVIVAL VITALS & TEMPERATURE SIMULATION
// ============================================================================

export interface SurvivalState {
  health: number; // 0..100
  maxHealth: number;
  hunger: number; // 0..100
  thirst: number; // 0..100
  stamina: number; // 0..100
  ambientTempC: number; // live climate temp
  bodyTempC: number; // ideal 37C; <34 freezing, >40 overheating
  inShelter: boolean;
  shelterName: string | null;
  statusTag: 'Healthy' | 'Warm' | 'Cold' | 'Freezing' | 'Overheating' | 'Hungry' | 'Thirsty' | 'Sheltered';
}

export const DEFAULT_SURVIVAL_STATE: SurvivalState = {
  health: 100,
  maxHealth: 100,
  hunger: 94,
  thirst: 92,
  stamina: 100,
  ambientTempC: 21,
  bodyTempC: 37.0,
  inShelter: false,
  shelterName: null,
  statusTag: 'Healthy',
};

export function stepSurvivalState(
  prev: SurvivalState,
  dt: number,
  params: {
    biomeId: ContinuousBiomeId;
    isNight: boolean;
    weather: string;
    sprinting: boolean;
    swimming: boolean;
    inShelter: boolean;
    shelterName: string | null;
    nearCampfire: boolean;
    equipment: PlayerEquipmentState;
    season?: WorldSeasonId;
  }
): SurvivalState {
  const biome = CONTINUOUS_BIOMES[params.biomeId];
  let ambient = biome.baseTempC + (params.season ? WORLD_SEASONS[params.season].ambientTempOffsetC : 0);
  if (params.isNight) ambient -= 7;
  if (params.weather === 'snowy') ambient -= 6;
  if (params.weather === 'rainy' || params.weather === 'stormy') ambient -= 3;
  if (params.weather === 'sandstorm') ambient += 5;
  if (params.inShelter) ambient = ambient * 0.3 + 21 * 0.7;
  if (params.nearCampfire) ambient = Math.max(ambient, 26);

  // Armor thermal protection
  const armorSpec = params.equipment.equipped.armor
    ? EQUIPMENT_CATALOG[params.equipment.equipped.armor]
    : null;
  let effectiveAmbient = ambient;
  if (effectiveAmbient < 14 && armorSpec?.coldProtection) {
    effectiveAmbient = Math.min(21, effectiveAmbient + armorSpec.coldProtection);
  }
  if (effectiveAmbient > 28 && armorSpec?.heatProtection) {
    effectiveAmbient = Math.max(22, effectiveAmbient - armorSpec.heatProtection);
  }

  // Body temperature drifts gently toward comfort zone unless exposed to extremes
  let targetBody = 37.0;
  if (effectiveAmbient < 2) {
    targetBody = 33.2 - (2 - effectiveAmbient) * 0.08;
  } else if (effectiveAmbient < 10) {
    targetBody = 35.4;
  } else if (effectiveAmbient > 35) {
    targetBody = 40.6 + (effectiveAmbient - 35) * 0.08;
  } else if (effectiveAmbient > 29) {
    targetBody = 38.4;
  }

  const bodyTempC = THREE.MathUtils.clamp(
    THREE.MathUtils.damp(prev.bodyTempC, targetBody, 0.06, dt),
    31.5,
    42.0
  );

  // Stamina drain & regen
  let stamina = prev.stamina;
  if (params.sprinting || params.swimming) {
    stamina = Math.max(0, stamina - (params.swimming ? 6.5 : 8.5) * dt);
  } else {
    const regenRate = prev.hunger > 30 && prev.thirst > 30 ? 15.0 : 6.0;
    stamina = Math.min(100, stamina + regenRate * dt);
  }

  // Gentle, fair survival drain (takes ~25+ minutes to deplete, never annoying)
  const effortMul = params.sprinting || params.swimming ? 1.8 : 1.0;
  const heatThirstMul = effectiveAmbient > 31 ? 2.1 : 1.0;
  const hunger = Math.max(0, prev.hunger - 0.085 * effortMul * dt);
  const thirst = Math.max(0, prev.thirst - 0.115 * effortMul * heatThirstMul * dt);

  // Health natural regen when well-fed & comfortable, or gentle hazard tick at extremes
  let health = prev.health;
  const freezing = bodyTempC < 34.0;
  const overheating = bodyTempC > 40.2;
  if (freezing || overheating) {
    health = Math.max(10, health - 0.85 * dt);
  } else if (hunger < 6 || thirst < 6) {
    health = Math.max(12, health - 0.55 * dt);
  } else if (hunger > 55 && thirst > 50 && health < prev.maxHealth) {
    health = Math.min(prev.maxHealth, health + (params.inShelter ? 2.4 : 0.9) * dt);
  }

  let statusTag: SurvivalState['statusTag'] = 'Healthy';
  if (params.inShelter) statusTag = 'Sheltered';
  else if (freezing) statusTag = 'Freezing';
  else if (overheating) statusTag = 'Overheating';
  else if (thirst < 25) statusTag = 'Thirsty';
  else if (hunger < 25) statusTag = 'Hungry';
  else if (bodyTempC < 35.8) statusTag = 'Cold';
  else if (bodyTempC > 38.2) statusTag = 'Warm';

  return {
    ...prev,
    health,
    hunger,
    thirst,
    stamina,
    ambientTempC: Math.round(ambient),
    bodyTempC: Number(bodyTempC.toFixed(1)),
    inShelter: params.inShelter,
    shelterName: params.shelterName,
    statusTag,
  };
}

// ============================================================================
// 3D FARMING SYSTEM (PLANT, WATER, GROW IN REAL TIME, HARVEST)
// ============================================================================

export type CropKind = 'wheat' | 'berries' | 'melon' | 'frost-herb';

export interface FarmPlotRecord {
  id: string;
  x: number;
  y: number;
  z: number;
  crop: CropKind;
  growth: number; // 0..1 (1 = ready to harvest)
  watered: boolean;
}

const CROP_COLORS: Record<CropKind, string> = {
  wheat: '#EAB308',
  berries: '#F43F5E',
  melon: '#22C55E',
  'frost-herb': '#38BDF8',
};

export class WorldFarmManager {
  public readonly group = new THREE.Group();
  private plots = new Map<string, FarmPlotRecord>();
  private meshes = new Map<string, { root: THREE.Group; stalks: THREE.Mesh[]; soil: THREE.Mesh }>();

  private readonly soilGeo = new THREE.BoxGeometry(1.5, 0.16, 1.5);
  private readonly stalkGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.85, 6);
  private readonly drySoilMat = new THREE.MeshStandardMaterial({ color: '#6E4F32', roughness: 0.95 });
  private readonly wetSoilMat = new THREE.MeshStandardMaterial({ color: '#3E2918', roughness: 0.72 });
  private readonly cropMats: Record<CropKind, THREE.MeshStandardMaterial>;

  constructor() {
    this.cropMats = {
      wheat: new THREE.MeshStandardMaterial({ color: CROP_COLORS.wheat, roughness: 0.8 }),
      berries: new THREE.MeshStandardMaterial({ color: CROP_COLORS.berries, roughness: 0.65 }),
      melon: new THREE.MeshStandardMaterial({ color: CROP_COLORS.melon, roughness: 0.7 }),
      'frost-herb': new THREE.MeshStandardMaterial({
        color: CROP_COLORS['frost-herb'],
        emissive: '#0284C7',
        emissiveIntensity: 0.35,
        roughness: 0.5,
      }),
    };
  }

  public plantCrop(x: number, z: number, crop: CropKind): FarmPlotRecord | null {
    const gx = Math.round(x / 1.8) * 1.8;
    const gz = Math.round(z / 1.8) * 1.8;
    const y = sampleContinuousHeight(gx, gz);
    if (y < 0.35) return null; // cannot farm underwater
    const id = `farm:${gx.toFixed(1)},${gz.toFixed(1)}`;
    if (this.plots.has(id)) return null;

    const rec: FarmPlotRecord = {
      id,
      x: gx,
      y,
      z: gz,
      crop,
      growth: 0.12,
      watered: false,
    };
    this.spawnPlot(rec);
    return rec;
  }

  public waterNearest(x: number, z: number, maxDist = 4.5): boolean {
    let best: FarmPlotRecord | null = null;
    let bestD = maxDist;
    this.plots.forEach((p) => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD && !p.watered) {
        bestD = d;
        best = p;
      }
    });
    if (!best) return false;
    (best as FarmPlotRecord).watered = true;
    const entry = this.meshes.get((best as FarmPlotRecord).id);
    if (entry) {
      entry.soil.material = this.wetSoilMat;
    }
    return true;
  }

  public harvestNearest(x: number, z: number, maxDist = 4.5): { crop: CropKind; yieldItem: SurvivalResourceId; amount: number } | null {
    let best: FarmPlotRecord | null = null;
    let bestD = maxDist;
    this.plots.forEach((p) => {
      if (p.growth < 0.98) return;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    });
    if (!best) return null;
    const target = best as FarmPlotRecord;
    target.growth = 0.15;
    target.watered = false;
    const entry = this.meshes.get(target.id);
    if (entry) {
      entry.soil.material = this.drySoilMat;
    }
    const yieldItem: SurvivalResourceId =
      target.crop === 'wheat' ? 'wheat' : target.crop === 'frost-herb' ? 'crystal' : 'berries';
    return {
      crop: target.crop,
      yieldItem,
      amount: target.crop === 'frost-herb' ? 2 : 3,
    };
  }

  public boostNearbyCrops(x: number, z: number, radius = 14): number {
    let boosted = 0;
    this.plots.forEach((p) => {
      if (Math.hypot(p.x - x, p.z - z) <= radius) {
        p.watered = true;
        p.growth = Math.min(1, p.growth + 0.55);
        const entry = this.meshes.get(p.id);
        if (entry) {
          entry.soil.material = this.wetSoilMat;
          const s = 0.22 + p.growth * 0.95;
          for (let i = 0; i < entry.stalks.length; i++) {
            entry.stalks[i].scale.set(0.6 + p.growth * 0.55, s, 0.6 + p.growth * 0.55);
            entry.stalks[i].position.y = 0.12 + s * 0.4;
          }
        }
        boosted += 1;
      }
    });
    return boosted;
  }

  public update(dt: number, isRaining: boolean, seasonGrowthMul = 1.0): void {
    this.plots.forEach((p) => {
      if (isRaining && !p.watered) {
        p.watered = true;
        const e = this.meshes.get(p.id);
        if (e) e.soil.material = this.wetSoilMat;
      }
      const rate = (p.watered ? 0.042 : 0.015) * Math.max(0.25, seasonGrowthMul);
      p.growth = Math.min(1, p.growth + rate * dt);
      const entry = this.meshes.get(p.id);
      if (entry) {
        const s = 0.22 + p.growth * 0.95;
        for (let i = 0; i < entry.stalks.length; i++) {
          entry.stalks[i].scale.set(0.6 + p.growth * 0.55, s, 0.6 + p.growth * 0.55);
          entry.stalks[i].position.y = 0.12 + s * 0.4;
        }
      }
    });
  }

  public getNearestPlot(x: number, z: number, maxDist = 4.2): FarmPlotRecord | null {
    let best: FarmPlotRecord | null = null;
    let bestD = maxDist;
    this.plots.forEach((p) => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    });
    return best;
  }

  public getPlotCount(): number {
    return this.plots.size;
  }

  public exportPlots(): FarmPlotRecord[] {
    return Array.from(this.plots.values());
  }

  public importPlots(records: FarmPlotRecord[]): void {
    this.clearAll();
    for (const r of records) {
      if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.z)) continue;
      this.spawnPlot({
        id: r.id || `farm:${r.x.toFixed(1)},${r.z.toFixed(1)}`,
        x: r.x,
        y: Number.isFinite(r.y) ? r.y : sampleContinuousHeight(r.x, r.z),
        z: r.z,
        crop: r.crop in CROP_COLORS ? r.crop : 'wheat',
        growth: THREE.MathUtils.clamp(Number(r.growth) || 0.2, 0.1, 1),
        watered: Boolean(r.watered),
      });
    }
  }

  private spawnPlot(rec: FarmPlotRecord): void {
    this.plots.set(rec.id, rec);
    const root = new THREE.Group();
    root.position.set(rec.x, rec.y, rec.z);

    const soil = new THREE.Mesh(this.soilGeo, rec.watered ? this.wetSoilMat : this.drySoilMat);
    soil.position.y = 0.08;
    soil.receiveShadow = true;
    root.add(soil);

    const stalks: THREE.Mesh[] = [];
    const offsets = [
      [-0.42, -0.42],
      [0.42, -0.42],
      [0, 0],
      [-0.42, 0.42],
      [0.42, 0.42],
    ];
    for (const [ox, oz] of offsets) {
      const m = new THREE.Mesh(this.stalkGeo, this.cropMats[rec.crop]);
      m.position.set(ox, 0.35, oz);
      root.add(m);
      stalks.push(m);
    }

    this.group.add(root);
    this.meshes.set(rec.id, { root, stalks, soil });
  }

  private clearAll(): void {
    this.plots.clear();
    this.meshes.forEach((m) => this.group.remove(m.root));
    this.meshes.clear();
  }

  public dispose(): void {
    this.clearAll();
    this.soilGeo.dispose();
    this.stalkGeo.dispose();
    this.drySoilMat.dispose();
    this.wetSoilMat.dispose();
    Object.values(this.cropMats).forEach((m) => m.dispose());
  }
}

// ============================================================================
// SETTLEMENT PROGRESSION HELPER
// ============================================================================

export interface SettlementSummary {
  tier: 'Camp' | 'Outpost' | 'Homestead' | 'Village' | 'Stronghold';
  placedBlocks: number;
  farmPlots: number;
  nextTierHint: string;
}

export function computeSettlementSummary(placedBlocks: number, farmPlots: number): SettlementSummary {
  const score = placedBlocks + farmPlots * 4;
  if (score >= 70) {
    return { tier: 'Stronghold', placedBlocks, farmPlots, nextTierHint: 'Master Zynora Settlement established!' };
  }
  if (score >= 40) {
    return { tier: 'Village', placedBlocks, farmPlots, nextTierHint: `${70 - score} more build/farm points for Stronghold` };
  }
  if (score >= 18) {
    return { tier: 'Homestead', placedBlocks, farmPlots, nextTierHint: `${40 - score} more build/farm points for Village` };
  }
  if (score >= 6) {
    return { tier: 'Outpost', placedBlocks, farmPlots, nextTierHint: `${18 - score} more build/farm points for Homestead` };
  }
  return { tier: 'Camp', placedBlocks, farmPlots, nextTierHint: 'Place 6 blocks or plant 2 farm plots to establish an Outpost' };
}

// ============================================================================
// LIGHTWEIGHT COMBAT SLASH & RANGED BOLT VFX (ZERO PER-FRAME ALLOCATIONS)
// ============================================================================

interface ActiveVfxPulse {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
}

export class CombatVfxManager {
  public readonly group = new THREE.Group();
  private readonly pulses: ActiveVfxPulse[] = [];
  private readonly slashGeo = new THREE.TorusGeometry(1.15, 0.08, 6, 18, Math.PI * 0.85);
  private readonly boltGeo = new THREE.OctahedronGeometry(0.24, 0);
  private readonly matSlash = new THREE.MeshBasicMaterial({
    color: '#67E8F9',
    transparent: true,
    opacity: 0.9,
  });
  private readonly matBolt = new THREE.MeshBasicMaterial({
    color: '#A855F7',
    transparent: true,
    opacity: 0.95,
  });
  private readonly matHit = new THREE.MeshBasicMaterial({
    color: '#FDE047',
    transparent: true,
    opacity: 0.92,
  });

  public spawnSlash(pos: THREE.Vector3, yaw: number, colorHex?: string): void {
    const mat = colorHex ? this.matSlash.clone() : this.matSlash;
    if (colorHex) mat.color.set(colorHex);
    const mesh = new THREE.Mesh(this.slashGeo, mat);
    mesh.position.set(pos.x + Math.sin(yaw) * 1.15, pos.y + 1.15, pos.z + Math.cos(yaw) * 1.15);
    mesh.rotation.set(Math.PI / 2, 0, -yaw);
    this.group.add(mesh);
    this.pulses.push({ mesh, age: 0, maxAge: 0.24, vx: Math.sin(yaw) * 2.5, vy: 0.2, vz: Math.cos(yaw) * 2.5, spin: 7 });
  }

  public spawnRangedBolt(origin: THREE.Vector3, target: THREE.Vector3): void {
    const mesh = new THREE.Mesh(this.boltGeo, this.matBolt);
    mesh.position.copy(origin);
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    const dz = target.z - origin.z;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const speed = 28;
    const maxAge = Math.min(0.65, dist / speed);
    this.group.add(mesh);
    this.pulses.push({
      mesh,
      age: 0,
      maxAge,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      vz: (dz / dist) * speed,
      spin: 12,
    });
  }

  public spawnImpactSpark(pos: THREE.Vector3): void {
    const mesh = new THREE.Mesh(this.boltGeo, this.matHit);
    mesh.position.copy(pos);
    mesh.scale.setScalar(1.3);
    this.group.add(mesh);
    this.pulses.push({ mesh, age: 0, maxAge: 0.22, vx: 0, vy: 1.8, vz: 0, spin: 10 });
  }

  public update(dt: number): void {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.age += dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.y += p.spin * dt;
      const t = 1 - p.age / p.maxAge;
      p.mesh.scale.setScalar(Math.max(0.05, t * 1.2));
      if (p.age >= p.maxAge) {
        this.group.remove(p.mesh);
        if (p.mesh.material !== this.matSlash && p.mesh.material !== this.matBolt && p.mesh.material !== this.matHit) {
          (p.mesh.material as THREE.Material).dispose();
        }
        this.pulses.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    for (const p of this.pulses) {
      this.group.remove(p.mesh);
    }
    this.pulses.length = 0;
    this.slashGeo.dispose();
    this.boltGeo.dispose();
    this.matSlash.dispose();
    this.matBolt.dispose();
    this.matHit.dispose();
  }
}
