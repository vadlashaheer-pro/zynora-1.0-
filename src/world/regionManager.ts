import * as THREE from 'three';
import type {
  FoundationRegionId,
  FoundationRegionMetadata,
  LoadedRegionInstance,
  LockedFrontierMetadata,
  WorldRegionFactory,
} from './types';

/**
 * Modular Zynora World Region Registry — Phase 3 Open World Expansion.
 * All 6 flagship regions are fully playable and loaded on demand through
 * WorldRegionManager to keep GPU memory and draw calls fast.
 */
export const FOUNDATION_REGIONS: FoundationRegionMetadata[] = [
  {
    id: 'central-valley',
    name: 'Zynora Central Valley',
    tagline: 'Sunlit Settlement, Winding River & Alpine Rim',
    description:
      'The welcoming heartland connecting every corner of Zynora World. Stroll across Sunstone Plaza, enter Wayfarer Hall, cross stone and timber bridges over the Silverwind River, and travel through regional frontier gates.',
    status: 'playable',
    unlocked: true,
    biomeLabel: 'Temperate Valley Heartland',
    audioBiome: 'village',
    accentHex: '#22D3EE',
    mapCoords: { x: 48, y: 53 },
    connectedRegions: [
      'modern-city',
      'forest-region',
      'village-region',
      'fantasy-kingdom',
      'island-paradise',
    ],
    plannedHighlights: [
      'Sunstone Central Plaza & Tiered Fountain',
      'Enterable Valley Wayfarer Hall',
      'Silverwind River, Stone Arch Bridge & Waterfall Grotto',
      'Direct Frontier Gates to All 5 Regions',
    ],
    spawnPoint: { x: 0, z: 16, yaw: Math.PI },
    playableRadius: 94,
    atmosphere: {
      skyHex: '#8CC4EE',
      fogHex: '#A8D0EB',
      fogDensity: 0.005,
      sunColor: '#FFF2D6',
      sunIntensity: 2.35,
      hemiSky: '#9FD4FF',
      hemiGround: '#5A734C',
      nightSkyHex: '#0D1833',
      nightFogHex: '#132142',
      rainTintHex: '#5E728A',
    },
  },
  {
    id: 'modern-city',
    name: 'Zynora City',
    tagline: 'Six-District Metropolis · Skyscrapers, Airport, Stadium & Traffic',
    description:
      'A sprawling living metropolis featuring Downtown skyscrapers with rooftop elevators, Westridge villas, enterable Galleria Mall & Café Lumière, Entertainment Stadium & Ferris Wheel, Industrial Cargo Yard, Skyport Airport, Express Train, AI road traffic, and drivable vehicles.',
    status: 'playable',
    unlocked: true,
    biomeLabel: 'Six-District Metropolis',
    audioBiome: 'city',
    accentHex: '#38BDF8',
    mapCoords: { x: 74, y: 31 },
    connectedRegions: ['central-valley', 'village-region', 'island-paradise'],
    plannedHighlights: [
      'Downtown Aurora Spire (Enterable Lobby + 44m Rooftop Elevator)',
      'Shopping Galleria Mall, Café Lumière & Westridge Villas (All Enterable)',
      'Entertainment Stadium, Cinema & Rotating Ferris Wheel Park',
      'Skyport Airport, Express Bullet Train, AI Traffic & Drivable Cars',
    ],
    spawnPoint: { x: 0, z: 18, yaw: Math.PI },
    playableRadius: 146,
    atmosphere: {
      skyHex: '#7DB8E8',
      fogHex: '#9DC4E6',
      fogDensity: 0.0044,
      sunColor: '#FFF5E4',
      sunIntensity: 2.3,
      hemiSky: '#A4D4FF',
      hemiGround: '#4A5568',
      nightSkyHex: '#0B1228',
      nightFogHex: '#121D3D',
      rainTintHex: '#465B75',
    },
  },
  {
    id: 'forest-region',
    name: 'Emerald Wilds Forest',
    tagline: 'Four Woodland Subregions, Waterfall Cliffs & Ancient Ruins',
    description:
      'A vast wilderness spanning four atmospheric subregions: Green Valley Forest, Misty Mirror Lake, Ancient Redwood Ruins, and Alpine Mountain Forest with a cascading waterfall and Echo Cavern.',
    status: 'playable',
    unlocked: true,
    biomeLabel: 'Multi-Biome Wilderness',
    audioBiome: 'forest',
    accentHex: '#10B981',
    mapCoords: { x: 18, y: 45 },
    connectedRegions: ['central-valley', 'fantasy-kingdom', 'village-region'],
    plannedHighlights: [
      'Green Valley Forest & Lanternlight Ranger Campsite',
      'Misty Forest & Whispering Mirror Lake',
      'Ancient Redwood Grove & Sunken Mystery Ruins',
      'Mountain Forest, Silverveil Waterfall & Echo Cave',
    ],
    spawnPoint: { x: 0, z: 26, yaw: Math.PI },
    playableRadius: 108,
    atmosphere: {
      skyHex: '#84C4B6',
      fogHex: '#9AC9BE',
      fogDensity: 0.0056,
      sunColor: '#FFF0CC',
      sunIntensity: 2.1,
      hemiSky: '#A5DDD0',
      hemiGround: '#32523C',
      nightSkyHex: '#0A1C24',
      nightFogHex: '#102A33',
      rainTintHex: '#486666',
    },
  },
  {
    id: 'village-region',
    name: 'Hearthstone Village Network',
    tagline: 'Three Connected Villages, Windmill Hills & Harvest Market',
    description:
      'A picturesque pastoral countryside linking Millbrook Market Village, Windcrest Windmill Farmstead, and Brookside River Hamlet via stone bridges, wheat terraces, interactive shops, and lively villagers.',
    status: 'playable',
    unlocked: true,
    biomeLabel: 'Pastoral Village Network',
    audioBiome: 'village',
    accentHex: '#F59E0B',
    mapCoords: { x: 82, y: 58 },
    connectedRegions: ['central-valley', 'modern-city', 'island-paradise'],
    plannedHighlights: [
      'Millbrook Harvest Market Square & Interactive Shops',
      'Enterable Hearthstone Community Hall & Noticeboard',
      'Windcrest Rotating Stone Windmill & Golden Wheat Farms',
      'Brookside Hamlet, Waterwheel Creek & Villager NPCs',
    ],
    spawnPoint: { x: 0, z: 22, yaw: Math.PI },
    playableRadius: 104,
    atmosphere: {
      skyHex: '#9AD2F5',
      fogHex: '#C2E0F2',
      fogDensity: 0.0045,
      sunColor: '#FFE8B8',
      sunIntensity: 2.4,
      hemiSky: '#B2DCFF',
      hemiGround: '#6B7E45',
      nightSkyHex: '#101830',
      nightFogHex: '#182442',
      rainTintHex: '#637585',
    },
  },
  {
    id: 'fantasy-kingdom',
    name: 'Aethelgard Fantasy Kingdom',
    tagline: 'Starlight Castle, Floating Sky-Islands & Crystal Caverns',
    description:
      'An original Zynora arcane realm crowned by the spired Starlight Castle, walkable crystalline sky-bridges leading to levitating islands, bioluminescent mushroom groves, an enchanted lake, and ancient rune monuments.',
    status: 'playable',
    unlocked: true,
    biomeLabel: 'Arcane Fantasy Realm',
    audioBiome: 'fantasy',
    accentHex: '#A855F7',
    mapCoords: { x: 46, y: 17 },
    connectedRegions: ['central-valley', 'forest-region'],
    plannedHighlights: [
      'Aethelgard Starlight Castle & Enterable Arcane Sanctum',
      'Walkable Luminous Sky-Bridge & Floating Observatory Island',
      'Bioluminescent Forest, Enchanted Lake & Crystal Cavern',
      'Ancient Astral Monument Ring & Fantasy Quarter',
    ],
    spawnPoint: { x: 0, z: 32, yaw: Math.PI },
    playableRadius: 108,
    atmosphere: {
      skyHex: '#6E74DC',
      fogHex: '#8C8AE6',
      fogDensity: 0.0048,
      sunColor: '#F5E4FF',
      sunIntensity: 2.15,
      hemiSky: '#C4B5FD',
      hemiGround: '#43386E',
      nightSkyHex: '#120C32',
      nightFogHex: '#1F164D',
      rainTintHex: '#4E4B80',
    },
  },
  {
    id: 'island-paradise',
    name: 'Coralhaven Island Paradise',
    tagline: 'Turquoise Lagoons, Overwater Resorts & Coral Reefs',
    description:
      'A sun-drenched tropical archipelago featuring curved palm beaches, crystal-clear coral reefs with swimming fish, overwater resort bungalows, a coastal village marina with boats, a hidden sea cave, and a rotating cliff lighthouse.',
    status: 'playable',
    unlocked: true,
    biomeLabel: 'Tropical Archipelago',
    audioBiome: 'island',
    accentHex: '#06B6D4',
    mapCoords: { x: 52, y: 83 },
    connectedRegions: ['central-valley', 'modern-city', 'village-region'],
    plannedHighlights: [
      'Turquoise Coral Lagoon & Visible Underwater Reef',
      'Overwater Timber Bungalows & Enterable Resort Suite',
      'Coastal Village, Marina Docks & Moored Sailboats',
      'Suncrest Rotating Lighthouse & Smuggler Sea Cave',
    ],
    spawnPoint: { x: 0, z: 18, yaw: Math.PI },
    playableRadius: 102,
    atmosphere: {
      skyHex: '#5CCBF2',
      fogHex: '#93DFF8',
      fogDensity: 0.004,
      sunColor: '#FFF7DA',
      sunIntensity: 2.5,
      hemiSky: '#8BE2FF',
      hemiGround: '#C8B07C',
      nightSkyHex: '#091A34',
      nightFogHex: '#102848',
      rainTintHex: '#4B6F82',
    },
  },
];

/**
 * Locked future expansion frontiers shown on the World Atlas to preview
 * upcoming Phase 4+ Zynora mysteries & worlds without blocking Phase 3 exploration.
 */
export const LOCKED_FRONTIERS: LockedFrontierMetadata[] = [
  {
    id: 'obsidian-caldera',
    name: 'Obsidian Caldera',
    tagline: 'Volcanic Forges, Basalt Bridges & Ember Sanctuaries',
    description:
      'A dramatic volcanic frontier sealed beyond the eastern rift, reserved for future high-tier mystery expeditions and world-building materials.',
    biomeLabel: 'Volcanic Rift · Locked',
    accentHex: '#FB7185',
    mapCoords: { x: 88, y: 80 },
    plannedHighlights: [
      'Molten Glass Observatory',
      'Basalt Spire Bridges',
      'Ancient Ember Vault Mystery',
    ],
    unlockHint: 'Reserved for Phase 4 Mystery & Frontier Expansion.',
  },
  {
    id: 'celestial-spire',
    name: 'Celestial Cloud Spire',
    tagline: 'Stratospheric Ruins Above Aethelgard',
    description:
      'A drifting cloud-sea sanctuary glimpsed far above the northern peaks, awaiting future aerial mounts and story quests.',
    biomeLabel: 'Sky Realm · Locked',
    accentHex: '#FDE047',
    mapCoords: { x: 22, y: 18 },
    plannedHighlights: [
      'Cloud-Sea Amphitheater',
      'Starweaver Guild Hall',
      'Astral Compass Trial',
    ],
    unlockHint: 'Reserved for Phase 4 Skyward Adventures.',
  },
];

export const FOUNDATION_REGION_MAP: Record<FoundationRegionId, FoundationRegionMetadata> =
  FOUNDATION_REGIONS.reduce(
    (acc, region) => {
      acc[region.id] = region;
      return acc;
    },
    {} as Record<FoundationRegionId, FoundationRegionMetadata>
  );

export function disposeSceneSubtree(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat || disposedMats.has(mat)) continue;
        disposedMats.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        const textures = [
          std.map,
          std.normalMap,
          std.roughnessMap,
          std.bumpMap,
          std.emissiveMap,
          std.alphaMap,
        ];
        for (const tex of textures) {
          if (tex && !disposedTex.has(tex)) {
            disposedTex.add(tex);
            tex.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

/**
 * Manages registering, loading, unloading, and transitioning between modular
 * Zynora World 3D regions cleanly without GPU memory leaks.
 */
export class WorldRegionManager {
  private factories = new Map<FoundationRegionId, WorldRegionFactory>();
  private activeRegion: LoadedRegionInstance | null = null;
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  registerFactory(factory: WorldRegionFactory): void {
    this.factories.set(factory.id, factory);
  }

  getActiveRegion(): LoadedRegionInstance | null {
    return this.activeRegion;
  }

  canLoadRegion(id: FoundationRegionId): boolean {
    const meta = FOUNDATION_REGION_MAP[id];
    return Boolean(meta && meta.status === 'playable' && meta.unlocked && this.factories.has(id));
  }

  unloadCurrent(): void {
    if (!this.activeRegion) return;
    this.scene.remove(this.activeRegion.group);
    this.activeRegion.dispose();
    this.activeRegion = null;
  }

  loadRegion(
    id: FoundationRegionId,
    options: {
      isSoftwareGl: boolean;
      maxAnisotropy: number;
      onProgress?: (stage: string, pct: number) => void;
    }
  ): LoadedRegionInstance {
    const factory = this.factories.get(id);
    if (!factory) {
      throw new Error(`Region "${id}" is not registered as a playable module yet.`);
    }
    this.unloadCurrent();
    const instance = factory.build(options);
    this.scene.add(instance.group);
    this.activeRegion = instance;
    return instance;
  }
}
