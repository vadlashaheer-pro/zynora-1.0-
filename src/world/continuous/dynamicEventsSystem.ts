import * as THREE from 'three';
import type { WorldInteractable } from '../types';
import type { SurvivalResourceId } from './survivalCombatSystem';
import { sampleContinuousTerrain } from './worldBiomeMath';
import { disposeSceneSubtree } from '../regionManager';

// ============================================================================
// ZYNORA WORLD 3.0 — SHOPS, EXPLORATION MISSIONS & DYNAMIC LIVE WORLD EVENTS
// ============================================================================

export interface ShopItemListing {
  id: string;
  label: string;
  description: string;
  resourceId: SurvivalResourceId;
  amount: number;
  buyPrice: number; // Zynora Credits (ZC)
  sellPrice: number; // ZC per unit sold
}

export interface WorldShopCatalog {
  id: string;
  name: string;
  keeperName: string;
  district: string;
  tagline: string;
  accentHex: string;
  listings: ShopItemListing[];
}

export const WORLD_SHOPS: Record<string, WorldShopCatalog> = {
  'willow-market': {
    id: 'willow-market',
    name: 'Willowbrook Fresh Market',
    keeperName: 'Mateo Rivera',
    district: 'Willowbrook Avenue',
    tagline: 'Fresh local groceries, bakery loaves, spring water, garden seeds & pantry goods.',
    accentHex: '#10B981',
    listings: [
      { id: 'wlm-berries', label: 'Orchard Berry Basket', description: 'Sweet freshly picked Willowbrook berries.', resourceId: 'berries', amount: 6, buyPrice: 20, sellPrice: 4 },
      { id: 'wlm-water', label: 'Cold Spring Water Pack', description: 'Crisp bottled valley spring water.', resourceId: 'water', amount: 5, buyPrice: 22, sellPrice: 4 },
      { id: 'wlm-wheat', label: 'Artisan Flour & Grain', description: 'Stone-milled Hearthstone valley wheat.', resourceId: 'wheat', amount: 6, buyPrice: 26, sellPrice: 5 },
      { id: 'wlm-meal', label: 'Fresh Market Deli Box', description: 'Ready-to-eat sandwich & warm soup box.', resourceId: 'cookedMeal', amount: 2, buyPrice: 32, sellPrice: 12 },
      { id: 'wlm-seeds', label: 'Home Garden Seed Kit', description: 'Plant & harvest crops right beside your house.', resourceId: 'seeds', amount: 6, buyPrice: 18, sellPrice: 3 },
      { id: 'wlm-fish', label: 'Azure Coast Fresh Catch', description: 'Delivered daily from Azure Marina Pier.', resourceId: 'fish', amount: 3, buyPrice: 38, sellPrice: 13 },
    ],
  },
  'shop-galleria': {
    id: 'shop-galleria',
    name: 'Aurora Galleria Emporium',
    keeperName: 'Clara Vance',
    district: 'Downtown Zynora City',
    tagline: 'Architectural materials, glass, refined alloys & explorer rations.',
    accentHex: '#22D3EE',
    listings: [
      { id: 'gal-glass', label: 'Tempered Glass Pack', description: 'Clear architectural glass for modern homes.', resourceId: 'glass', amount: 6, buyPrice: 45, sellPrice: 6 },
      { id: 'gal-metal', label: 'Brushed Steel Ingots', description: 'Structural city steel beams & plates.', resourceId: 'metal', amount: 5, buyPrice: 55, sellPrice: 9 },
      { id: 'gal-meal', label: 'Aurora Bistro Meal', description: 'Restores hunger & energy on long expeditions.', resourceId: 'cookedMeal', amount: 2, buyPrice: 35, sellPrice: 12 },
      { id: 'gal-water', label: 'Purified Spring Water', description: 'Crisp hydration flask for desert & alpine travel.', resourceId: 'water', amount: 4, buyPrice: 24, sellPrice: 4 },
      { id: 'gal-crystal', label: 'Starlight Crystal Shard', description: 'High-grade energy & arcane lighting crystal.', resourceId: 'crystal', amount: 2, buyPrice: 90, sellPrice: 34 },
    ],
  },
  'mall-fashion': {
    id: 'mall-fashion',
    name: 'Zynora Couture Fashion Boutique',
    keeperName: 'Elena Laurent',
    district: 'Zynora Galleria Mall · West Wing',
    tagline: 'Luxury boutique apparel, designer textiles, sparkling accents & VIP gift boxes.',
    accentHex: '#EC4899',
    listings: [
      { id: 'fash-silk', label: 'Designer Velvet & Crystal Pin', description: 'Signature boutique lapel charm crafted with starlight crystal.', resourceId: 'crystal', amount: 2, buyPrice: 75, sellPrice: 32 },
      { id: 'fash-gold', label: 'Couture Gold Bracelet Set', description: 'Hand-finished gold jewelry from Zynora designers.', resourceId: 'gold', amount: 1, buyPrice: 68, sellPrice: 44 },
      { id: 'fash-glass', label: 'Mirrored Runway Sunglasses Pack', description: 'Polished polarized glass lenses & frames.', resourceId: 'glass', amount: 4, buyPrice: 36, sellPrice: 7 },
      { id: 'fash-bistro', label: 'VIP Boutique Macaron & Espresso Box', description: 'Refreshes energy while shopping at the Galleria.', resourceId: 'cookedMeal', amount: 2, buyPrice: 34, sellPrice: 12 },
    ],
  },
  'mall-electronics': {
    id: 'mall-electronics',
    name: 'Apex Tech & Electronics Store',
    keeperName: 'Kenji Takahashi',
    district: 'Zynora Galleria Mall · East Wing',
    tagline: 'Smart displays, laptops, brushed aluminum hardware & crystalline battery cores.',
    accentHex: '#38BDF8',
    listings: [
      { id: 'tech-glass', label: 'OLED Smart Display Panels', description: 'Ultra-clear tempered glass screens for home electronics.', resourceId: 'glass', amount: 8, buyPrice: 52, sellPrice: 6 },
      { id: 'tech-metal', label: 'Anodized Alloy Chassis Kit', description: 'Precision-milled metal housings for workstations & gadgets.', resourceId: 'metal', amount: 6, buyPrice: 64, sellPrice: 9 },
      { id: 'tech-copper', label: 'High-Speed Copper Circuit Pack', description: 'Conductive wiring & micro-connectors for smart homes.', resourceId: 'copper', amount: 6, buyPrice: 48, sellPrice: 8 },
      { id: 'tech-core', label: 'Quantum Zynora Power Core', description: 'Long-life energy module powering smart home lighting & devices.', resourceId: 'zynoraCore', amount: 1, buyPrice: 210, sellPrice: 110 },
    ],
  },
  'mall-furniture': {
    id: 'mall-furniture',
    name: 'Nordic Living Furniture Showroom (2F)',
    keeperName: 'Soren Lindqvist',
    district: 'Zynora Galleria Mall · 2nd-Floor Mezzanine',
    tagline: 'Seasoned oak lumber, architectural marble, glass tables & designer home decor.',
    accentHex: '#F59E0B',
    listings: [
      { id: 'furn-wood', label: 'Kiln-Dried White Oak Planks', description: 'Premium hardwood flooring & custom furniture timber.', resourceId: 'wood', amount: 14, buyPrice: 42, sellPrice: 3 },
      { id: 'furn-stone', label: 'Honed Carrara Marble Slabs', description: 'Polished countertop & fireplace stone cladding.', resourceId: 'stone', amount: 12, buyPrice: 44, sellPrice: 3 },
      { id: 'furn-glass', label: 'Architectural Glass Tabletop Set', description: 'Low-iron clear glass panels for coffee tables & windows.', resourceId: 'glass', amount: 6, buyPrice: 46, sellPrice: 6 },
      { id: 'furn-iron', label: 'Brushed Brass & Iron Hardware', description: 'Cabinet handles, lamp stems, and designer chair legs.', resourceId: 'iron', amount: 5, buyPrice: 58, sellPrice: 11 },
    ],
  },
  'shop-toy-store': {
    id: 'shop-toy-store',
    name: 'WonderBox Toys & Hobby Emporium',
    keeperName: 'Maya Chen',
    district: 'Galleria Market Street',
    tagline: 'Colorful wooden block kits, miniature vehicles, plush companions & luminous craft toys.',
    accentHex: '#F43F5E',
    listings: [
      { id: 'toy-blocks', label: 'Master Architect Wooden Block Set', description: 'Hand-sanded colorful oak building blocks for creative builds.', resourceId: 'wood', amount: 12, buyPrice: 30, sellPrice: 3 },
      { id: 'toy-kaleidoscope', label: 'Starlight Crystal Kaleidoscope', description: 'Prismatic toy viewer packed with glowing starlight shards.', resourceId: 'crystal', amount: 2, buyPrice: 68, sellPrice: 34 },
      { id: 'toy-rc-kit', label: 'Miniature Turbo Roadster Kit', description: 'Die-cast copper & alloy model car kit for hobbyists.', resourceId: 'copper', amount: 5, buyPrice: 44, sellPrice: 9 },
      { id: 'toy-candy', label: 'WonderBox Berry Sweet Treat Box', description: 'Festive berry candies & arcade snack pack.', resourceId: 'berries', amount: 8, buyPrice: 22, sellPrice: 4 },
      { id: 'toy-glass-marbles', label: 'Aurora Glass Marble Collection', description: 'Swirled artisanal glass marbles in a collector tin.', resourceId: 'glass', amount: 6, buyPrice: 38, sellPrice: 6 },
    ],
  },
  'shop-forge': {
    id: 'shop-forge',
    name: 'Westgate Village Forge',
    keeperName: 'Bram Ironwood',
    district: 'Westgate Village',
    tagline: 'Timber, cut stone, smelting iron & farming seeds.',
    accentHex: '#F59E0B',
    listings: [
      { id: 'frg-wood', label: 'Seasoned Oak Bundle', description: 'Sturdy construction timber planks.', resourceId: 'wood', amount: 10, buyPrice: 32, sellPrice: 3 },
      { id: 'frg-stone', label: 'Quarry Stone Pack', description: 'Cut cobblestone & granite blocks.', resourceId: 'stone', amount: 10, buyPrice: 36, sellPrice: 3 },
      { id: 'frg-iron', label: 'Forged Iron Bars', description: 'Essential ore for chests, rails & upgrades.', resourceId: 'iron', amount: 4, buyPrice: 60, sellPrice: 12 },
      { id: 'frg-coal', label: 'Smelter Coal Sack', description: 'High-heat fuel for campfires and forges.', resourceId: 'coal', amount: 6, buyPrice: 34, sellPrice: 5 },
      { id: 'frg-seeds', label: 'Heirloom Crop Seeds', description: 'Plant golden wheat across village fields.', resourceId: 'seeds', amount: 6, buyPrice: 22, sellPrice: 3 },
    ],
  },
  'shop-hearthstone': {
    id: 'shop-hearthstone',
    name: 'Hearthstone Mountain Tavern',
    keeperName: 'Maren Frostpeak',
    district: 'Hearthstone Alpine Settlement',
    tagline: 'Hot alpine stews, mountain minerals & rare gold exchange.',
    accentHex: '#F97316',
    listings: [
      { id: 'hrth-meal', label: 'Hearthstone Alpine Stew', description: 'Hearty hot meal for freezing peaks.', resourceId: 'cookedMeal', amount: 3, buyPrice: 48, sellPrice: 14 },
      { id: 'hrth-berries', label: 'Wild Frost Berries', description: 'Fresh forest berries for quick snacking.', resourceId: 'berries', amount: 6, buyPrice: 24, sellPrice: 4 },
      { id: 'hrth-gold', label: 'Refined Gold Nugget', description: 'Precious mountain gold traded across Zynora.', resourceId: 'gold', amount: 2, buyPrice: 120, sellPrice: 48 },
      { id: 'hrth-core', label: 'Zynora Resonant Core', description: 'Ultra-rare crystalline power core.', resourceId: 'zynoraCore', amount: 1, buyPrice: 240, sellPrice: 110 },
    ],
  },
  'shop-caravan': {
    id: 'shop-caravan',
    name: 'Nomad Starlight Caravan',
    keeperName: 'Zara the Wayfarer',
    district: 'Live Travelling Event',
    tagline: 'Limited-time continental merchant with discounted exotic stock!',
    accentHex: '#A855F7',
    listings: [
      { id: 'car-crystal', label: 'Caravan Crystal Trio', description: 'Discounted luminous crystals from Aethelgard.', resourceId: 'crystal', amount: 3, buyPrice: 85, sellPrice: 36 },
      { id: 'car-gold', label: 'Desert Gold Bar', description: 'Sunspire dune gold at trader rates.', resourceId: 'gold', amount: 2, buyPrice: 95, sellPrice: 50 },
      { id: 'car-core', label: 'Starborn Zynora Core', description: 'Rare relic sought by master builders.', resourceId: 'zynoraCore', amount: 1, buyPrice: 180, sellPrice: 115 },
      { id: 'car-wood', label: 'Cedar Timber Shipment', description: 'Bulk building planks for instant projects.', resourceId: 'wood', amount: 16, buyPrice: 40, sellPrice: 3 },
      { id: 'car-meal', label: 'Spiced Caravan Feast', description: 'Traveler rations for long voyages.', resourceId: 'cookedMeal', amount: 4, buyPrice: 44, sellPrice: 14 },
    ],
  },
};

// ============================================================================
// 8 RICH OPEN-WORLD EXPLORATION MISSIONS
// ============================================================================

export interface ExplorationMissionSpec {
  id: string;
  title: string;
  regionLabel: string;
  description: string;
  objectiveHint: string;
  targetX: number;
  targetZ: number;
  creditReward: number;
  xpReward: number;
  category: 'Exploration' | 'Discovery' | 'Craft & Build' | 'Adventure';
}

export const EXPLORATION_MISSIONS: ExplorationMissionSpec[] = [
  {
    id: 'mission-downtown-skyline',
    title: 'Heart of Zynora City',
    regionLabel: 'Downtown Zynora',
    description: 'Walk the main downtown boulevard, enter Aurora Plaza or Galleria Mall, and inspect the city transit skyline.',
    objectiveHint: 'Reach Downtown Zynora Plaza (0, 20)',
    targetX: 0,
    targetZ: 20,
    creditReward: 120,
    xpReward: 150,
    category: 'Exploration',
  },
  {
    id: 'mission-crystal-cavern',
    title: 'Echoes of the Crystal Cavern',
    regionLabel: 'Underground Cavern',
    description: 'Descend into an underground cave network to discover glowing subterranean crystal rivers and ancient columns.',
    objectiveHint: 'Explore Emerald Grotto (-450, 260) or Obsidian Mine (-260, -340)',
    targetX: -450,
    targetZ: 260,
    creditReward: 180,
    xpReward: 220,
    category: 'Adventure',
  },
  {
    id: 'mission-sunken-vault',
    title: 'Dive to the Sunken Coral Vault',
    regionLabel: 'Sapphire Ocean',
    description: 'Swim out past the coastal pier and press C to dive down to the illuminated coral arches and sunken treasure.',
    objectiveHint: 'Dive at the Sunken Coral Vault (-380, 620)',
    targetX: -380,
    targetZ: 620,
    creditReward: 240,
    xpReward: 260,
    category: 'Adventure',
  },
  {
    id: 'mission-hearthstone-peaks',
    title: 'Summit of Hearthstone Village',
    regionLabel: 'Dragonspine Mountains',
    description: 'Follow the winding northern alpine road into Hearthstone Settlement and visit the mountain tavern.',
    objectiveHint: 'Travel to Hearthstone Settlement (-210, -490)',
    targetX: -210,
    targetZ: -490,
    creditReward: 175,
    xpReward: 200,
    category: 'Exploration',
  },
  {
    id: 'mission-sunspire-oasis',
    title: 'Secrets of Sunspire Oasis',
    regionLabel: 'Sunspire Desert',
    description: 'Cross the eastern golden dunes to find the ancient Sunspire sandstone sanctuary and oasis springs.',
    objectiveHint: 'Reach Sunspire Oasis (560, 20)',
    targetX: 560,
    targetZ: 20,
    creditReward: 200,
    xpReward: 240,
    category: 'Discovery',
  },
  {
    id: 'mission-glacierheim-outpost',
    title: 'Polar Lights of Glacierheim',
    regionLabel: 'Glacierheim Polar Peaks',
    description: 'Brave the sub-zero northern tundra and reach the Glacierheim Research Station beneath the frozen peaks.',
    objectiveHint: 'Reach Glacierheim Station (-240, -640)',
    targetX: -240,
    targetZ: -640,
    creditReward: 220,
    xpReward: 260,
    category: 'Discovery',
  },
  {
    id: 'mission-coralhaven-voyage',
    title: 'Voyage to Coralhaven Island',
    regionLabel: 'Coralhaven Archipelago',
    description: 'Pilot a speedboat, helicopter, or swim across Sapphire Bay to reach the tropical lighthouse of Coralhaven.',
    objectiveHint: 'Land on Coralhaven Island (340, 650)',
    targetX: 340,
    targetZ: 650,
    creditReward: 210,
    xpReward: 250,
    category: 'Exploration',
  },
  {
    id: 'mission-master-builder',
    title: 'Architect of Zynora',
    regionLabel: 'Anywhere on Dry Land',
    description: 'Open Build Mode (B) and construct a personal homestead with at least 12 placed blocks, walls, roofs, or furniture.',
    objectiveHint: 'Place 12+ sandbox structures anywhere in the world',
    targetX: 120,
    targetZ: 140,
    creditReward: 250,
    xpReward: 300,
    category: 'Craft & Build',
  },
];

// ============================================================================
// DYNAMIC LIVE WORLD EVENT MANAGER (3D IN-WORLD BEACONS + INTERACTIVE PROPS)
// ============================================================================

export interface ActiveWorldEventInfo {
  id: string;
  kind: 'caravan' | 'meteor' | 'festival' | 'aurora-shrine';
  title: string;
  subtitle: string;
  locationLabel: string;
  x: number;
  z: number;
  remainingSec: number;
  rewardCredits: number;
  claimed: boolean;
}

interface DynamicEventTemplate {
  id: string;
  kind: ActiveWorldEventInfo['kind'];
  title: string;
  subtitle: string;
  locationLabel: string;
  x: number;
  z: number;
  accentHex: string;
  rewardCredits: number;
}

const EVENT_TEMPLATES: DynamicEventTemplate[] = [
  {
    id: 'evt-caravan',
    kind: 'caravan',
    title: 'Travelling Starlight Caravan',
    subtitle: 'Zara the Wayfarer has camped with rare discounted goods!',
    locationLabel: 'Willowbrook Crossroads',
    x: 92,
    z: 188,
    accentHex: '#A855F7',
    rewardCredits: 90,
  },
  {
    id: 'evt-meteor',
    kind: 'meteor',
    title: 'Starfall Crystal Meteor',
    subtitle: 'A luminous crystal meteorite landed in the meadow — harvest it!',
    locationLabel: 'Sunlit East Meadow',
    x: 245,
    z: 65,
    accentHex: '#22D3EE',
    rewardCredits: 140,
  },
  {
    id: 'evt-festival',
    kind: 'festival',
    title: 'Westgate Lantern Gathering',
    subtitle: 'Warm lanterns glow over Westgate square — join the celebration!',
    locationLabel: 'Westgate Village Square',
    x: -295,
    z: 65,
    accentHex: '#F59E0B',
    rewardCredits: 110,
  },
  {
    id: 'evt-aurora-shrine',
    kind: 'aurora-shrine',
    title: 'Aethelgard Resonance Surge',
    subtitle: 'Ancient ley lines shimmer — attune to the crystal obelisk for ZC & crystals!',
    locationLabel: 'Aethelgard Glade',
    x: 340,
    z: -310,
    accentHex: '#34D399',
    rewardCredits: 165,
  },
];

export class DynamicWorldEventManager {
  public readonly group = new THREE.Group();
  private activeIndex = 0;
  private timerSec = 110;
  private claimed = false;
  private eventGroup: THREE.Group | null = null;
  private beaconBeam: THREE.Mesh | null = null;
  private crystalSpinner: THREE.Object3D | null = null;

  constructor() {
    this.spawnTemplate(0);
  }

  private spawnTemplate(index: number) {
    if (this.eventGroup) {
      this.group.remove(this.eventGroup);
      disposeSceneSubtree(this.eventGroup);
      this.eventGroup = null;
      this.beaconBeam = null;
      this.crystalSpinner = null;
    }

    this.activeIndex = index % EVENT_TEMPLATES.length;
    const tpl = EVENT_TEMPLATES[this.activeIndex];
    this.timerSec = 110;
    this.claimed = false;

    const g = new THREE.Group();
    const y = Math.max(0.25, sampleContinuousTerrain(tpl.x, tpl.z).height);
    g.position.set(tpl.x, y, tpl.z);

    // Tall translucent skyward event beacon beam so players can spot live events organically!
    const beamMat = new THREE.MeshBasicMaterial({
      color: tpl.accentHex,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.35, 38, 12, 1, true), beamMat);
    beam.position.y = 19;
    g.add(beam);
    this.beaconBeam = beam;

    // Ground glow ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.3, 28),
      new THREE.MeshBasicMaterial({
        color: tpl.accentHex,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);

    const accentMat = new THREE.MeshStandardMaterial({
      color: tpl.accentHex,
      emissive: tpl.accentHex,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.3,
    });
    const timberMat = new THREE.MeshStandardMaterial({ color: '#784D2C', roughness: 0.85 });

    if (tpl.kind === 'caravan') {
      const wagon = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 2.1), timberMat);
      wagon.position.set(0, 1.15, 0);
      const canopy = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 3.45, 14, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#7C3AED', roughness: 0.72 })
      );
      canopy.rotation.z = Math.PI / 2;
      canopy.position.set(0, 1.95, 0);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), accentMat);
      lantern.position.set(1.9, 2.1, 0);
      g.add(wagon, canopy, lantern);
      this.crystalSpinner = lantern;
    } else if (tpl.kind === 'meteor') {
      const crater = new THREE.Mesh(
        new THREE.TorusGeometry(2.2, 0.38, 8, 18),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.92 })
      );
      crater.rotation.x = Math.PI / 2;
      crater.position.y = 0.16;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), accentMat);
      core.position.y = 1.35;
      g.add(crater, core);
      this.crystalSpinner = core;
    } else {
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 1.6, 0.6, 8),
        new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.65 })
      );
      plinth.position.y = 0.3;
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), accentMat);
      spire.scale.set(0.8, 1.8, 0.8);
      spire.position.y = 2.0;
      g.add(plinth, spire);
      this.crystalSpinner = spire;
    }

    this.group.add(g);
    this.eventGroup = g;
  }

  public update(dt: number, elapsed: number): void {
    this.timerSec -= dt;
    if (this.timerSec <= 0) {
      this.spawnTemplate(this.activeIndex + 1);
    }
    if (this.crystalSpinner) {
      this.crystalSpinner.rotation.y = elapsed * 1.4;
      this.crystalSpinner.position.y += Math.sin(elapsed * 2.8) * 0.002;
    }
    if (this.beaconBeam) {
      this.beaconBeam.visible = !this.claimed;
      this.beaconBeam.rotation.y = elapsed * 0.4;
    }
  }

  public getActiveInfo(): ActiveWorldEventInfo {
    const tpl = EVENT_TEMPLATES[this.activeIndex];
    return {
      id: tpl.id,
      kind: tpl.kind,
      title: tpl.title,
      subtitle: tpl.subtitle,
      locationLabel: tpl.locationLabel,
      x: tpl.x,
      z: tpl.z,
      remainingSec: Math.max(0, Math.ceil(this.timerSec)),
      rewardCredits: tpl.rewardCredits,
      claimed: this.claimed,
    };
  }

  public getInteractable(): WorldInteractable | null {
    const tpl = EVENT_TEMPLATES[this.activeIndex];
    const y = Math.max(0.25, sampleContinuousTerrain(tpl.x, tpl.z).height);
    if (tpl.kind === 'caravan') {
      return {
        id: 'live-event-caravan',
        title: tpl.title,
        subtitle: tpl.locationLabel,
        actionLabel: 'Trade with Nomad Caravan',
        kind: 'shop',
        shopId: 'shop-caravan',
        x: tpl.x,
        y: y + 1.4,
        z: tpl.z,
        radius: 5.5,
        bodyText: tpl.subtitle,
      };
    }
    if (this.claimed) return null;
    return {
      id: `live-event-${tpl.id}`,
      title: tpl.title,
      subtitle: `${tpl.locationLabel} · +${tpl.rewardCredits} ZC`,
      actionLabel: tpl.kind === 'meteor' ? 'Harvest Starfall Crystal' : 'Claim Event Reward',
      kind: 'event',
      x: tpl.x,
      y: y + 1.4,
      z: tpl.z,
      radius: 5.2,
      bodyText: tpl.subtitle,
      xpReward: 120,
    };
  }

  public claimCurrentEvent(): { credits: number; crystal: number; title: string } | null {
    if (this.claimed) return null;
    const tpl = EVENT_TEMPLATES[this.activeIndex];
    this.claimed = true;
    return {
      credits: tpl.rewardCredits,
      crystal: tpl.kind === 'meteor' || tpl.kind === 'aurora-shrine' ? 3 : 1,
      title: tpl.title,
    };
  }

  public dispose(): void {
    if (this.eventGroup) {
      this.group.remove(this.eventGroup);
      disposeSceneSubtree(this.eventGroup);
      this.eventGroup = null;
    }
  }
}
