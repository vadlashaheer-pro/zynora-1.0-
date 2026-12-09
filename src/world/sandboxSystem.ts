import * as THREE from 'three';
import type { FoundationRegionId, ResourceId, WorldBoxCollider } from './types';
import {
  createOrganicGroundTexture,
  createPlankTexture,
  createStoneBrickTexture,
} from './regions/sharedProps';
import { disposeSceneSubtree } from './regionManager';

// ============================================================================
// SANDBOX BLOCKS, FURNITURE & ARCHITECTURAL BLUEPRINTS CATALOG
// ============================================================================

export type SandboxBlockMaterialId =
  | 'grass-block'
  | 'rich-dirt'
  | 'raw-stone'
  | 'oak-planks'
  | 'timber-log'
  | 'cobblestone'
  | 'desert-sand'
  | 'sandstone'
  | 'marble'
  | 'terracotta'
  | 'slate-roof'
  | 'glass'
  | 'brushed-steel'
  | 'glacier-snow'
  | 'polar-ice'
  | 'glowstone'
  | 'emerald-hedge'
  | 'amethyst';

export type SandboxFurnitureId =
  | 'furn-table'
  | 'furn-chair'
  | 'furn-lantern'
  | 'furn-bookshelf'
  | 'furn-planter'
  | 'furn-workbench'
  | 'furn-campfire'
  | 'furn-garden-bed'
  | 'furn-fountain'
  | 'furn-bed'
  | 'furn-sofa'
  | 'furn-chest'
  | 'arch-window-wall'
  | 'arch-doorway'
  | 'arch-stairs'
  | 'arch-roof-ridge'
  | 'arch-railing'
  | 'arch-pillar';

export type SandboxBlueprintId =
  | 'bp-cottage'
  | 'bp-glass-pavilion'
  | 'bp-castle-tower'
  | 'bp-market-stall';

export type SandboxPlacementKind = 'block' | 'furniture' | 'blueprint';

export interface SandboxItemSpec {
  id: string;
  label: string;
  kind: SandboxPlacementKind;
  swatchHex: string;
  cost: Partial<Record<ResourceId, number>>;
  description: string;
}

export const SANDBOX_BLOCKS: SandboxItemSpec[] = [
  {
    id: 'grass-block',
    label: 'Meadow Grass',
    kind: 'block',
    swatchHex: '#4F9A48',
    cost: { wood: 1 },
    description: 'Lush turf block for terracing hills, yards, and sky-gardens.',
  },
  {
    id: 'rich-dirt',
    label: 'Earth Soil',
    kind: 'block',
    swatchHex: '#7A5438',
    cost: { stone: 1 },
    description: 'Compact natural soil for foundations, paths, and planters.',
  },
  {
    id: 'raw-stone',
    label: 'Alpine Stone',
    kind: 'block',
    swatchHex: '#64748B',
    cost: { stone: 1 },
    description: 'Solid mountain granite block for fortresses and mine tunnels.',
  },
  {
    id: 'oak-planks',
    label: 'Oak Planks',
    kind: 'block',
    swatchHex: '#A9744F',
    cost: { wood: 1 },
    description: 'Warm timber planking for cabins, floors, and bridges.',
  },
  {
    id: 'timber-log',
    label: 'Cedar Beam',
    kind: 'block',
    swatchHex: '#6E4A2E',
    cost: { wood: 1 },
    description: 'Structural dark cedar posts and half-timber frames.',
  },
  {
    id: 'cobblestone',
    label: 'Cobblestone',
    kind: 'block',
    swatchHex: '#7A8699',
    cost: { stone: 1 },
    description: 'Cut masonry blocks for castles, towers, and garden walls.',
  },
  {
    id: 'marble',
    label: 'Polished Marble',
    kind: 'block',
    swatchHex: '#E2E8F0',
    cost: { stone: 1 },
    description: 'Modern architectural limestone & civic plaza stone.',
  },
  {
    id: 'terracotta',
    label: 'Terracotta Brick',
    kind: 'block',
    swatchHex: '#B96248',
    cost: { stone: 1 },
    description: 'Fired brick for townhouses, villas, and roof trims.',
  },
  {
    id: 'glass',
    label: 'Tempered Glass',
    kind: 'block',
    swatchHex: '#7DD3FC',
    cost: { glass: 1 },
    description: 'Clear architectural glass panels for skylights and modern homes.',
  },
  {
    id: 'brushed-steel',
    label: 'Brushed Steel',
    kind: 'block',
    swatchHex: '#475569',
    cost: { metal: 1 },
    description: 'Industrial alloy plating for modern towers and garages.',
  },
  {
    id: 'glowstone',
    label: 'Starlight Lamp',
    kind: 'block',
    swatchHex: '#FDE047',
    cost: { crystal: 1 },
    description: 'Warm illuminated light block for interiors and pathways.',
  },
  {
    id: 'emerald-hedge',
    label: 'Garden Hedge',
    kind: 'block',
    swatchHex: '#2F855A',
    cost: { wood: 1 },
    description: 'Sculpted botanical greenery for courtyards and villas.',
  },
  {
    id: 'desert-sand',
    label: 'Golden Sand',
    kind: 'block',
    swatchHex: '#DFBE7E',
    cost: { sand: 1 },
    description: 'Sunspire dune sand for courtyards and beach walls.',
  },
  {
    id: 'sandstone',
    label: 'Carved Sandstone',
    kind: 'block',
    swatchHex: '#C99756',
    cost: { sand: 1 },
    description: 'Desert temple masonry for pillars, arches, and oases.',
  },
  {
    id: 'slate-roof',
    label: 'Slate Roof Tile',
    kind: 'block',
    swatchHex: '#334155',
    cost: { stone: 1 },
    description: 'Weatherproof dark alpine roofing shingles.',
  },
  {
    id: 'glacier-snow',
    label: 'Packed Snow',
    kind: 'block',
    swatchHex: '#F1F5F9',
    cost: { snow: 1 },
    description: 'Crisp Glacierheim snow block for igloos and winter lodges.',
  },
  {
    id: 'polar-ice',
    label: 'Glacier Ice',
    kind: 'block',
    swatchHex: '#7DD3FC',
    cost: { snow: 1 },
    description: 'Translucent polar glacier ice for frozen halls and bridges.',
  },
  {
    id: 'amethyst',
    label: 'Arcane Crystal',
    kind: 'block',
    swatchHex: '#A855F7',
    cost: { crystal: 1 },
    description: 'Luminous Aethelgard crystal block for fantasy builds.',
  },
];

export const SANDBOX_FURNITURE: SandboxItemSpec[] = [
  {
    id: 'furn-table',
    label: 'Oak Table',
    kind: 'furniture',
    swatchHex: '#9A633C',
    cost: { wood: 2 },
    description: 'Handcrafted timber dining & café table.',
  },
  {
    id: 'furn-chair',
    label: 'Lounge Chair',
    kind: 'furniture',
    swatchHex: '#0EA5E9',
    cost: { wood: 1 },
    description: 'Cushioned modern seating for interiors or patios.',
  },
  {
    id: 'furn-lantern',
    label: 'Street Lantern',
    kind: 'furniture',
    swatchHex: '#FBBF24',
    cost: { metal: 1, crystal: 1 },
    description: 'Glowing courtyard post lantern.',
  },
  {
    id: 'furn-bookshelf',
    label: 'Bookshelf',
    kind: 'furniture',
    swatchHex: '#7C4A27',
    cost: { wood: 3 },
    description: 'Tall library case stocked with colorful volumes.',
  },
  {
    id: 'furn-planter',
    label: 'Courtyard Tree',
    kind: 'furniture',
    swatchHex: '#10B981',
    cost: { wood: 2 },
    description: 'Decorative potted olive & blossom tree.',
  },
  {
    id: 'furn-workbench',
    label: 'Workbench',
    kind: 'furniture',
    swatchHex: '#D97706',
    cost: { wood: 3, stone: 1 },
    description: 'Placeable crafting bench for custom settlements.',
  },
  {
    id: 'furn-campfire',
    label: 'Stone Campfire',
    kind: 'furniture',
    swatchHex: '#F97316',
    cost: { wood: 2, stone: 2 },
    description: 'Warm glowing campsite fire ring for woodland & beach camps.',
  },
  {
    id: 'furn-garden-bed',
    label: 'Garden Flowerbed',
    kind: 'furniture',
    swatchHex: '#4ADE80',
    cost: { wood: 2, wheat: 1 },
    description: 'Raised timber planter bursting with lush greenery & blossoms.',
  },
  {
    id: 'furn-fountain',
    label: 'Plaza Fountain',
    kind: 'furniture',
    swatchHex: '#38BDF8',
    cost: { stone: 4, crystal: 1 },
    description: 'Sculpted marble courtyard fountain with shimmering water basin.',
  },
  {
    id: 'furn-bed',
    label: 'Cozy Timber Bed',
    kind: 'furniture',
    swatchHex: '#EC4899',
    cost: { wood: 3 },
    description: 'Plush home bedroom frame for custom villas and cottages.',
  },
  {
    id: 'furn-sofa',
    label: 'Plush Sofa',
    kind: 'furniture',
    swatchHex: '#6366F1',
    cost: { wood: 3 },
    description: 'Two-seat upholstered modern lounge sofa for villas.',
  },
  {
    id: 'furn-chest',
    label: 'Storage Chest',
    kind: 'furniture',
    swatchHex: '#D97706',
    cost: { wood: 3, iron: 1 },
    description: 'Reinforced timber-and-brass explorer storage chest.',
  },
  {
    id: 'arch-window-wall',
    label: 'Window Wall',
    kind: 'furniture',
    swatchHex: '#38BDF8',
    cost: { wood: 2, glass: 2 },
    description: 'Architectural timber-framed panoramic window panel.',
  },
  {
    id: 'arch-doorway',
    label: 'Arch Doorway',
    kind: 'furniture',
    swatchHex: '#9A633C',
    cost: { wood: 3 },
    description: 'Walkable timber archway entrance frame with threshold.',
  },
  {
    id: 'arch-stairs',
    label: 'Timber Stairs',
    kind: 'furniture',
    swatchHex: '#B47B52',
    cost: { wood: 3 },
    description: 'Four-step architectural staircase for multi-story builds.',
  },
  {
    id: 'arch-roof-ridge',
    label: 'Pitched Roof',
    kind: 'furniture',
    swatchHex: '#475569',
    cost: { wood: 2, stone: 2 },
    description: 'Angled slate gable roof section for cottages and lodges.',
  },
  {
    id: 'arch-railing',
    label: 'Glass Railing',
    kind: 'furniture',
    swatchHex: '#94A3B8',
    cost: { metal: 1, glass: 1 },
    description: 'Sleek steel-and-glass terrace or rooftop safety railing.',
  },
  {
    id: 'arch-pillar',
    label: 'Marble Pillar',
    kind: 'furniture',
    swatchHex: '#E2E8F0',
    cost: { stone: 3 },
    description: 'Tall classical fluted marble column with base and capital.',
  },
];

export const SANDBOX_BLUEPRINTS: SandboxItemSpec[] = [
  {
    id: 'bp-cottage',
    label: 'Timber Cottage',
    kind: 'blueprint',
    swatchHex: '#C28554',
    cost: { wood: 12, stone: 6 },
    description: 'Prefab 5x4x5 oak & stone village cottage with doorway and lantern.',
  },
  {
    id: 'bp-glass-pavilion',
    label: 'Glass Pavilion',
    kind: 'blueprint',
    swatchHex: '#38BDF8',
    cost: { stone: 8, glass: 8, metal: 4 },
    description: 'Modern cantilevered marble-and-glass villa studio.',
  },
  {
    id: 'bp-castle-tower',
    label: 'Castle Watchtower',
    kind: 'blueprint',
    swatchHex: '#64748B',
    cost: { stone: 16, crystal: 2 },
    description: 'Crenellated cobblestone fantasy watchtower with glowing beacon.',
  },
  {
    id: 'bp-market-stall',
    label: 'Market Stall',
    kind: 'blueprint',
    swatchHex: '#F59E0B',
    cost: { wood: 6 },
    description: 'Canopied merchant booth with wooden counter.',
  },
];

export interface CraftingRecipe {
  id: string;
  label: string;
  description: string;
  inputs: Partial<Record<ResourceId, number>>;
  outputs: Partial<Record<ResourceId, number>>;
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft-glass',
    label: 'Smelt Architectural Glass (x4)',
    description: 'Refine quarry stone & sand into clear glass blocks.',
    inputs: { stone: 2 },
    outputs: { glass: 4 },
  },
  {
    id: 'craft-steel',
    label: 'Forge Brushed Steel (x3)',
    description: 'Smelt raw stone ore with timber charcoal into steel.',
    inputs: { stone: 2, wood: 1 },
    outputs: { metal: 3 },
  },
  {
    id: 'craft-crystal',
    label: 'Condense Arcane Crystal (x2)',
    description: 'Focus glass & stone into luminous Starlight crystal.',
    inputs: { glass: 2, stone: 2 },
    outputs: { crystal: 2 },
  },
  {
    id: 'craft-wood-bundle',
    label: 'Mill Harvest Timber (x4)',
    description: 'Trade village wheat bundles for seasoned building planks.',
    inputs: { wheat: 2 },
    outputs: { wood: 4 },
  },
];

export type ResourceInventory = Record<ResourceId, number>;

export const DEFAULT_RESOURCE_INVENTORY: ResourceInventory = {
  wood: 24,
  stone: 20,
  glass: 10,
  metal: 8,
  crystal: 6,
  wheat: 4,
  fish: 0,
  coal: 4,
  iron: 4,
  copper: 2,
  gold: 0,
  zynoraCore: 0,
  sand: 6,
  snow: 0,
  berries: 5,
  meat: 2,
  water: 4,
  cookedMeal: 2,
  seeds: 6,
};

export interface PlacedSandboxRecord {
  key: string;
  x: number;
  y: number;
  z: number;
  kind: 'block' | 'furniture';
  itemId: string;
  rotQuarter: number; // 0..3 (90 deg increments)
}

const SANDBOX_STORAGE_PREFIX = 'zynora_sandbox_v1::';

function posKey(x: number, y: number, z: number): string {
  return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;
}

// ============================================================================
// THREE.JS SANDBOX WORLD MANAGER (GHOST PREVIEW, BLOCKS, FURNITURE, BLUEPRINTS)
// ============================================================================

export class WorldSandboxManager {
  public readonly group = new THREE.Group();
  public readonly previewGroup = new THREE.Group();
  public readonly blockColliders: WorldBoxCollider[] = [];

  private regionId: string = 'continuous-world';
  private records = new Map<string, PlacedSandboxRecord>();
  private meshes = new Map<string, THREE.Object3D>();
  private undoStack: Array<{ action: 'add' | 'remove'; records: PlacedSandboxRecord[] }> = [];
  private redoStack: Array<{ action: 'add' | 'remove'; records: PlacedSandboxRecord[] }> = [];
  private blockMaterials = new Map<SandboxBlockMaterialId, THREE.Material>();
  private unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private ghostBoxMesh: THREE.Mesh;
  private previewTarget = new THREE.Vector3();
  private previewValid = false;
  private castShadow = true;

  constructor(maxAnisotropy: number, castShadow: boolean) {
    this.castShadow = castShadow;
    this.initMaterials(maxAnisotropy);

    // Translucent cyan wireframe + fill placement ghost preview
    const ghostMat = new THREE.MeshBasicMaterial({
      color: '#22D3EE',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.ghostBoxMesh = new THREE.Mesh(new THREE.BoxGeometry(1.03, 1.03, 1.03), ghostMat);
    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04)),
      new THREE.LineBasicMaterial({ color: '#67E8F9' })
    );
    this.ghostBoxMesh.add(wire);
    this.previewGroup.add(this.ghostBoxMesh);
    this.previewGroup.visible = false;
  }

  private initMaterials(maxAniso: number): void {
    const plankTex = createPlankTexture('#A9744F', 1, maxAniso);
    const timberTex = createPlankTexture('#6E4A2E', 1, maxAniso);
    const stoneTex = createStoneBrickTexture('#8490A3', '#4B5563', 1, maxAniso);
    const marbleTex = createOrganicGroundTexture('#E2E8F0', 10, 1, maxAniso, 511);
    const brickTex = createStoneBrickTexture('#B96248', '#7C3E2D', 1, maxAniso);
    const hedgeTex = createOrganicGroundTexture('#2F855A', 22, 1, maxAniso, 619);

    this.blockMaterials.set(
      'oak-planks',
      new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.72 })
    );
    this.blockMaterials.set(
      'timber-log',
      new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.82 })
    );
    this.blockMaterials.set(
      'cobblestone',
      new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.84 })
    );
    this.blockMaterials.set(
      'marble',
      new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.36, metalness: 0.08 })
    );
    this.blockMaterials.set(
      'terracotta',
      new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.74 })
    );
    this.blockMaterials.set(
      'glass',
      new THREE.MeshPhysicalMaterial({
        color: '#93C5FD',
        roughness: 0.08,
        metalness: 0.15,
        transparent: true,
        opacity: 0.52,
        clearcoat: 0.9,
      })
    );
    this.blockMaterials.set(
      'brushed-steel',
      new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.28, metalness: 0.82 })
    );
    this.blockMaterials.set(
      'glowstone',
      new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#FBBF24',
        emissiveIntensity: 1.05,
        roughness: 0.25,
      })
    );
    this.blockMaterials.set(
      'emerald-hedge',
      new THREE.MeshStandardMaterial({ map: hedgeTex, roughness: 0.88 })
    );
    const grassTex = createOrganicGroundTexture('#4F9A48', 18, 1, maxAniso, 101);
    const dirtTex = createOrganicGroundTexture('#7A5438', 16, 1, maxAniso, 202);
    const sandTex = createOrganicGroundTexture('#DFBE7E', 14, 1, maxAniso, 303);
    const sandstoneTex = createStoneBrickTexture('#C99756', '#8E6230', 1, maxAniso);
    const snowTex = createOrganicGroundTexture('#F1F5F9', 8, 1, maxAniso, 404);

    this.blockMaterials.set('grass-block', new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 }));
    this.blockMaterials.set('rich-dirt', new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.94 }));
    this.blockMaterials.set('raw-stone', new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.86 }));
    this.blockMaterials.set('desert-sand', new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.92 }));
    this.blockMaterials.set('sandstone', new THREE.MeshStandardMaterial({ map: sandstoneTex, roughness: 0.8 }));
    this.blockMaterials.set('slate-roof', new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72 }));
    this.blockMaterials.set('glacier-snow', new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.82 }));
    this.blockMaterials.set(
      'polar-ice',
      new THREE.MeshPhysicalMaterial({
        color: '#93C5FD',
        roughness: 0.14,
        metalness: 0.08,
        transparent: true,
        opacity: 0.72,
        clearcoat: 0.85,
      })
    );
    this.blockMaterials.set(
      'amethyst',
      new THREE.MeshPhysicalMaterial({
        color: '#A855F7',
        emissive: '#7C3AED',
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.25,
        clearcoat: 0.8,
      })
    );
  }

  private buildFurnitureMesh(id: SandboxFurnitureId): THREE.Group {
    const g = new THREE.Group();
    const woodMat = this.blockMaterials.get('oak-planks')!;
    const darkWood = this.blockMaterials.get('timber-log')!;
    const steelMat = this.blockMaterials.get('brushed-steel')!;
    const glowMat = this.blockMaterials.get('glowstone')!;
    const hedgeMat = this.blockMaterials.get('emerald-hedge')!;

    if (id === 'furn-table') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.95), woodMat);
      top.position.y = 0.76;
      top.castShadow = this.castShadow;
      g.add(top);
      for (const lx of [-0.58, 0.58]) {
        for (const lz of [-0.36, 0.36]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.76, 0.1), darkWood);
          leg.position.set(lx, 0.38, lz);
          g.add(leg);
        }
      }
    } else if (id === 'furn-chair') {
      const cushionMat = new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.65 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.72), cushionMat);
      seat.position.y = 0.45;
      g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.14), cushionMat);
      back.position.set(0, 0.82, -0.3);
      g.add(back);
      for (const lx of [-0.3, 0.3]) {
        for (const lz of [-0.28, 0.28]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.08), steelMat);
          leg.position.set(lx, 0.225, lz);
          g.add(leg);
        }
      }
    } else if (id === 'furn-lantern') {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.4, 8), steelMat);
      post.position.y = 1.2;
      g.add(post);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.36), glowMat);
      lamp.position.y = 2.45;
      g.add(lamp);
    } else if (id === 'furn-bookshelf') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 0.46), darkWood);
      frame.position.y = 0.925;
      frame.castShadow = this.castShadow;
      g.add(frame);
      const colors = ['#EF4444', '#38BDF8', '#F59E0B', '#10B981'];
      for (let r = 0; r < 3; r++) {
        const shelf = new THREE.Mesh(
          new THREE.BoxGeometry(0.92, 0.34, 0.5),
          new THREE.MeshStandardMaterial({ color: colors[r % colors.length], roughness: 0.7 })
        );
        shelf.position.set(0, 0.42 + r * 0.52, 0.02);
        g.add(shelf);
      }
    } else if (id === 'furn-planter') {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.34, 0.56, 10),
        this.blockMaterials.get('terracotta')!
      );
      pot.position.y = 0.28;
      g.add(pot);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.2, 8), darkWood);
      trunk.position.y = 0.98;
      g.add(trunk);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), hedgeMat);
      crown.position.y = 1.85;
      crown.castShadow = this.castShadow;
      g.add(crown);
    } else if (id === 'furn-campfire') {
      const stoneMat = this.blockMaterials.get('cobblestone')!;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMat);
        rock.position.set(Math.cos(a) * 0.45, 0.14, Math.sin(a) * 0.45);
        g.add(rock);
      }
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.65, 8),
        new THREE.MeshStandardMaterial({
          color: '#F97316',
          emissive: '#F59E0B',
          emissiveIntensity: 1.5,
        })
      );
      flame.position.y = 0.38;
      g.add(flame);
    } else if (id === 'furn-garden-bed') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.36, 1.0), woodMat);
      box.position.y = 0.18;
      g.add(box);
      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.38, 0.84),
        new THREE.MeshStandardMaterial({ color: '#5C3D28', roughness: 0.92 })
      );
      soil.position.y = 0.2;
      g.add(soil);
      for (const fx of [-0.42, 0, 0.42]) {
        const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), hedgeMat);
        bloom.position.set(fx, 0.48, 0);
        g.add(bloom);
      }
    } else if (id === 'furn-fountain') {
      const marbleMat = this.blockMaterials.get('marble')!;
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.46, 14), marbleMat);
      basin.position.y = 0.23;
      g.add(basin);
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(0.92, 0.92, 0.08, 14),
        this.blockMaterials.get('glass')!
      );
      water.position.y = 0.45;
      g.add(water);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 1.25, 10), marbleMat);
      spire.position.y = 0.72;
      g.add(spire);
    } else if (id === 'furn-bed') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.34, 2.05), darkWood);
      frame.position.y = 0.17;
      g.add(frame);
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 0.26, 1.92),
        new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.8 })
      );
      mattress.position.y = 0.44;
      g.add(mattress);
      const blanket = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.12, 1.25),
        new THREE.MeshStandardMaterial({ color: '#EC4899', roughness: 0.75 })
      );
      blanket.position.set(0, 0.56, 0.28);
      g.add(blanket);
    } else if (id === 'furn-sofa') {
      const sofaMat = new THREE.MeshStandardMaterial({ color: '#4F46E5', roughness: 0.78 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.38, 0.86), sofaMat);
      base.position.y = 0.26;
      base.castShadow = this.castShadow;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.56, 0.2), sofaMat);
      back.position.set(0, 0.66, -0.34);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.52, 0.86), sofaMat);
      armL.position.set(-0.88, 0.42, 0);
      const armR = armL.clone();
      armR.position.x = 0.88;
      g.add(base, back, armL, armR);
    } else if (id === 'furn-chest') {
      const brassMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', metalness: 0.82, roughness: 0.26 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.54, 0.68), darkWood);
      box.position.y = 0.27;
      box.castShadow = this.castShadow;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.09, 0.16, 0.72), woodMat);
      lid.position.y = 0.62;
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.08), brassMat);
      clasp.position.set(0, 0.54, 0.36);
      g.add(box, lid, clasp);
    } else if (id === 'arch-window-wall') {
      const glassMat = this.blockMaterials.get('glass')!;
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.68, 0.28), woodMat);
      sill.position.y = 0.34;
      const header = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.44, 0.28), woodMat);
      header.position.y = 2.48;
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.7, 0.3), darkWood);
      postL.position.set(-0.88, 1.35, 0);
      const postR = postL.clone();
      postR.position.x = 0.88;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.58, 0.08), glassMat);
      pane.position.set(0, 1.48, 0);
      g.add(sill, header, postL, postR, pane);
    } else if (id === 'arch-doorway') {
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.7, 0.34), darkWood);
      postL.position.set(-0.86, 1.35, 0);
      postL.castShadow = this.castShadow;
      const postR = postL.clone();
      postR.position.x = 0.86;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.36, 0.38), woodMat);
      lintel.position.set(0, 2.54, 0);
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.52), this.blockMaterials.get('cobblestone')!);
      step.position.set(0, 0.05, 0);
      g.add(postL, postR, lintel, step);
    } else if (id === 'arch-stairs') {
      for (let s = 0; s < 4; s++) {
        const tread = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.35), woodMat);
        tread.position.set(0, 0.125 + s * 0.25, -0.45 + s * 0.3);
        tread.castShadow = this.castShadow;
        tread.receiveShadow = true;
        g.add(tread);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.48), darkWood);
      rail.position.set(0.68, 1.05, 0);
      rail.rotation.x = -0.64;
      g.add(rail);
    } else if (id === 'arch-roof-ridge') {
      const slateMat = this.blockMaterials.get('slate-roof')!;
      const slopeL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.48), slateMat);
      slopeL.position.set(0, 0.54, -0.52);
      slopeL.rotation.x = 0.54;
      slopeL.castShadow = this.castShadow;
      const slopeR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.48), slateMat);
      slopeR.position.set(0, 0.54, 0.52);
      slopeR.rotation.x = -0.54;
      slopeR.castShadow = this.castShadow;
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.16, 0.2), darkWood);
      ridge.position.set(0, 0.96, 0);
      g.add(slopeL, slopeR, ridge);
    } else if (id === 'arch-railing') {
      const glassMat = this.blockMaterials.get('glass')!;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.07, 0.09), steelMat);
      topRail.position.y = 0.98;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.82, 0.04), glassMat);
      panel.position.y = 0.52;
      for (const px of [-0.94, 0.94]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.09), steelMat);
        post.position.set(px, 0.5, 0);
        g.add(post);
      }
      g.add(topRail, panel);
    } else if (id === 'arch-pillar') {
      const marbleMat = this.blockMaterials.get('marble')!;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.76), marbleMat);
      plinth.position.y = 0.13;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.55, 14), marbleMat);
      shaft.position.y = 1.52;
      shaft.castShadow = this.castShadow;
      const capital = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.24, 0.78), marbleMat);
      capital.position.y = 2.88;
      g.add(plinth, shaft, capital);
    } else {
      // Crafting Workbench
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.92, 0.9), woodMat);
      base.position.y = 0.46;
      base.castShadow = this.castShadow;
      g.add(base);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 0.96), darkWood);
      top.position.y = 0.96;
      g.add(top);
    }

    return g;
  }

  public loadForRegion(regionId: FoundationRegionId | 'continuous-world'): number {
    this.regionId = regionId;
    this.clearMeshesOnly();

    try {
      const raw = window.localStorage.getItem(`${SANDBOX_STORAGE_PREFIX}${regionId}`);
      if (raw) {
        const list = JSON.parse(raw) as PlacedSandboxRecord[];
        if (Array.isArray(list)) {
          for (const rec of list) {
            this.spawnRecordMesh(rec);
          }
        }
      }
    } catch {
      // ignore corrupted storage
    }
    this.rebuildColliders();
    return this.records.size;
  }

  public exportRecords(): PlacedSandboxRecord[] {
    return Array.from(this.records.values());
  }

  public importRecords(list: PlacedSandboxRecord[]): number {
    this.clearMeshesOnly();
    for (const rec of list) {
      if (!rec || !rec.key) continue;
      this.spawnRecordMesh(rec);
    }
    this.rebuildColliders();
    this.persist();
    return this.records.size;
  }

  public hasCampfireNear(x: number, z: number, maxDist = 7.5): boolean {
    let found = false;
    this.records.forEach((r) => {
      if (r.itemId === 'furn-campfire' && Math.hypot(r.x - x, r.z - z) <= maxDist) {
        found = true;
      }
    });
    return found;
  }

  private persist(): void {
    try {
      const list = Array.from(this.records.values());
      window.localStorage.setItem(`${SANDBOX_STORAGE_PREFIX}${this.regionId}`, JSON.stringify(list));
    } catch {
      // ignore storage quota errors
    }
  }

  private clearMeshesOnly(): void {
    this.records.clear();
    this.meshes.clear();
    this.blockColliders.length = 0;
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
      // Do not dispose shared unitBoxGeo or cached blockMaterials
      if (child instanceof THREE.Group) {
        disposeSceneSubtree(child);
      }
    }
  }

  private spawnRecordMesh(rec: PlacedSandboxRecord): void {
    if (this.records.has(rec.key)) return;
    this.records.set(rec.key, rec);

    if (rec.kind === 'block') {
      const mat =
        this.blockMaterials.get(rec.itemId as SandboxBlockMaterialId) ??
        this.blockMaterials.get('oak-planks')!;
      const mesh = new THREE.Mesh(this.unitBoxGeo, mat);
      mesh.position.set(rec.x, rec.y + 0.5, rec.z);
      mesh.castShadow = this.castShadow;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.meshes.set(rec.key, mesh);
    } else {
      const furn = this.buildFurnitureMesh(rec.itemId as SandboxFurnitureId);
      furn.position.set(rec.x, rec.y, rec.z);
      furn.rotation.y = (rec.rotQuarter % 4) * (Math.PI / 2);
      this.group.add(furn);
      this.meshes.set(rec.key, furn);
    }
  }

  private rebuildColliders(): void {
    this.blockColliders.length = 0;
    this.records.forEach((rec) => {
      if (rec.kind === 'block') {
        this.blockColliders.push({
          id: `sb-${rec.key}`,
          minX: rec.x - 0.5,
          maxX: rec.x + 0.5,
          minZ: rec.z - 0.5,
          maxZ: rec.z + 0.5,
          minY: rec.y,
          height: rec.y + 1.0,
        });
      }
    });
  }

  /**
   * Computes live 1m grid-snapped build cursor right in front of the player's gaze.
   * Automatically stacks onto existing placed blocks if one occupies that footprint!
   */
  public updatePreview(
    enabled: boolean,
    playerPos: THREE.Vector3,
    cameraYaw: number,
    cameraPitch: number,
    sampleGroundHeight: (x: number, z: number) => number,
    selectedItem: SandboxItemSpec,
    rotQuarter: number
  ): void {
    this.previewGroup.visible = enabled;
    if (!enabled) {
      this.previewValid = false;
      return;
    }

    const reach = selectedItem.kind === 'blueprint' ? 6.5 : 4.2;
    const rawX = playerPos.x + Math.sin(cameraYaw) * reach;
    const rawZ = playerPos.z + Math.cos(cameraYaw) * reach;
    const gx = Math.round(rawX);
    const gz = Math.round(rawZ);

    const groundY = Math.round(sampleGroundHeight(gx, gz));
    // Allow building upward based on vertical look pitch or stacking atop existing column
    let gy = groundY;
    if (selectedItem.kind === 'block') {
      // Stack cleanly on top of highest existing block at (gx, gz) up to 12 blocks high
      for (let testY = groundY; testY < groundY + 12; testY++) {
        if (this.records.has(posKey(gx, testY, gz))) {
          gy = testY + 1;
        } else {
          break;
        }
      }
      // Or let upward gaze lift by 1 block when bridging
      if (cameraPitch > 0.35 && gy === groundY) {
        gy = groundY + 1;
      }
    }

    this.previewTarget.set(gx, gy, gz);
    this.previewValid = true;

    const scaleX = selectedItem.kind === 'blueprint' ? 5 : 1;
    const scaleY = selectedItem.kind === 'blueprint' ? 3.5 : 1;
    const scaleZ = selectedItem.kind === 'blueprint' ? 5 : 1;
    this.ghostBoxMesh.scale.set(scaleX, scaleY, scaleZ);
    this.ghostBoxMesh.position.set(gx, gy + scaleY * 0.5, gz);
    this.ghostBoxMesh.rotation.y = (rotQuarter % 4) * (Math.PI / 2);
  }

  public placeSelected(selectedItem: SandboxItemSpec, rotQuarter: number): number {
    if (!this.previewValid) return 0;
    const bx = Math.round(this.previewTarget.x);
    const by = Math.round(this.previewTarget.y);
    const bz = Math.round(this.previewTarget.z);
    let placedCount = 0;

    const addedRecords: PlacedSandboxRecord[] = [];
    const addBlock = (x: number, y: number, z: number, matId: SandboxBlockMaterialId) => {
      const k = posKey(x, y, z);
      if (this.records.has(k)) return;
      const rec: PlacedSandboxRecord = {
        key: k,
        x,
        y,
        z,
        kind: 'block',
        itemId: matId,
        rotQuarter: 0,
      };
      this.spawnRecordMesh(rec);
      addedRecords.push(rec);
      placedCount++;
    };

    const addFurn = (x: number, y: number, z: number, fId: SandboxFurnitureId, rot: number) => {
      const k = posKey(x, y, z);
      if (this.records.has(k)) return;
      const rec: PlacedSandboxRecord = {
        key: k,
        x,
        y,
        z,
        kind: 'furniture',
        itemId: fId,
        rotQuarter: rot,
      };
      this.spawnRecordMesh(rec);
      addedRecords.push(rec);
      placedCount++;
    };

    if (selectedItem.kind === 'block') {
      addBlock(bx, by, bz, selectedItem.id as SandboxBlockMaterialId);
    } else if (selectedItem.kind === 'furniture') {
      addFurn(bx, by, bz, selectedItem.id as SandboxFurnitureId, rotQuarter);
    } else if (selectedItem.kind === 'blueprint') {
      const bp = selectedItem.id as SandboxBlueprintId;
      if (bp === 'bp-cottage') {
        // 5x4x5 Timber & Stone Cozy Cottage with Open South Doorway & Interior Table + Lantern
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            addBlock(bx + dx, by, bz + dz, 'cobblestone');
            const isEdge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
            const isCorner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
            const isDoor = dz === 2 && dx === 0;
            if (isEdge) {
              for (let dy = 1; dy <= 3; dy++) {
                if (isDoor && dy <= 2) continue;
                const isWindow = dy === 2 && !isCorner && !isDoor && (dx === 0 || dz === 0);
                addBlock(
                  bx + dx,
                  by + dy,
                  bz + dz,
                  isCorner ? 'timber-log' : isWindow ? 'glass' : 'oak-planks'
                );
              }
            }
            addBlock(bx + dx, by + 4, bz + dz, 'terracotta');
          }
        }
        addBlock(bx, by + 3, bz, 'glowstone');
        addFurn(bx, by + 1, bz - 1, 'furn-table', 0);
      } else if (bp === 'bp-glass-pavilion') {
        // Sleek Modern Marble & Glass Villa Pavilion
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            addBlock(bx + dx, by, bz + dz, 'marble');
            const isEdge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
            const isCorner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
            const isDoor = dz === 2 && Math.abs(dx) <= 1;
            if (isEdge) {
              for (let dy = 1; dy <= 3; dy++) {
                if (isDoor && dy <= 2) continue;
                addBlock(bx + dx, by + dy, bz + dz, isCorner ? 'brushed-steel' : 'glass');
              }
            }
            addBlock(bx + dx, by + 4, bz + dz, 'marble');
          }
        }
        addBlock(bx, by + 4, bz, 'glowstone');
        addFurn(bx, by + 1, bz - 1, 'furn-chair', 0);
      } else if (bp === 'bp-castle-tower') {
        // Crenellated 3x6x3 Fantasy Stone Watchtower
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const isEdge = Math.abs(dx) === 1 || Math.abs(dz) === 1;
            const isCorner = Math.abs(dx) === 1 && Math.abs(dz) === 1;
            const isDoor = dz === 1 && dx === 0;
            for (let dy = 0; dy <= 5; dy++) {
              if (!isEdge && dy > 0 && dy < 5) continue;
              if (isDoor && dy >= 1 && dy <= 2) continue;
              addBlock(bx + dx, by + dy, bz + dz, 'cobblestone');
            }
            if (isCorner) {
              addBlock(bx + dx, by + 6, bz + dz, 'cobblestone');
            }
          }
        }
        addBlock(bx, by + 6, bz, 'amethyst');
        addBlock(bx, by + 7, bz, 'glowstone');
      } else if (bp === 'bp-market-stall') {
        // 3x3x3 Village Market Canopy Stall
        for (let dx = -1; dx <= 1; dx++) {
          addBlock(bx + dx, by, bz, 'oak-planks');
          for (let dz = -1; dz <= 1; dz++) {
            addBlock(bx + dx, by + 3, bz + dz, (dx + dz) % 2 === 0 ? 'terracotta' : 'marble');
          }
        }
        for (const px of [-1, 1]) {
          for (const pz of [-1, 1]) {
            addBlock(bx + px, by + 1, bz + pz, 'timber-log');
            addBlock(bx + px, by + 2, bz + pz, 'timber-log');
          }
        }
        addBlock(bx, by + 2, bz, 'glowstone');
      }
    }

    if (placedCount > 0) {
      this.undoStack.push({ action: 'add', records: addedRecords });
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack.length = 0;
      this.rebuildColliders();
      this.persist();
    }
    return placedCount;
  }

  public removeNearestToPreview(): boolean {
    if (!this.previewValid) return false;
    const tx = this.previewTarget.x;
    const ty = this.previewTarget.y;
    const tz = this.previewTarget.z;

    let bestKey: string | null = null;
    let bestDist = 3.2;
    this.records.forEach((rec, k) => {
      const d = Math.hypot(rec.x - tx, rec.y - ty, rec.z - tz);
      if (d < bestDist) {
        bestDist = d;
        bestKey = k;
      }
    });

    if (!bestKey) return false;
    const removedRec = this.records.get(bestKey);
    this.removeByKey(bestKey);
    if (removedRec) {
      this.undoStack.push({ action: 'remove', records: [removedRec] });
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack.length = 0;
    }
    this.rebuildColliders();
    this.persist();
    return true;
  }

  private removeByKey(key: string): void {
    const obj = this.meshes.get(key);
    if (obj) {
      this.group.remove(obj);
      if (obj instanceof THREE.Group) {
        disposeSceneSubtree(obj);
      }
      this.meshes.delete(key);
    }
    this.records.delete(key);
  }

  public undo(): boolean {
    const step = this.undoStack.pop();
    if (!step) return false;
    if (step.action === 'add') {
      for (const rec of step.records) this.removeByKey(rec.key);
    } else {
      for (const rec of step.records) this.spawnRecordMesh(rec);
    }
    this.redoStack.push(step);
    this.rebuildColliders();
    this.persist();
    return true;
  }

  public redo(): boolean {
    const step = this.redoStack.pop();
    if (!step) return false;
    if (step.action === 'add') {
      for (const rec of step.records) this.spawnRecordMesh(rec);
    } else {
      for (const rec of step.records) this.removeByKey(rec.key);
    }
    this.undoStack.push(step);
    this.rebuildColliders();
    this.persist();
    return true;
  }

  public clearCurrentRegion(): void {
    this.clearMeshesOnly();
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.persist();
  }

  public getPlacedCount(): number {
    return this.records.size;
  }

  public dispose(): void {
    this.clearMeshesOnly();
    this.unitBoxGeo.dispose();
    this.blockMaterials.forEach((m) => m.dispose());
    this.blockMaterials.clear();
    disposeSceneSubtree(this.previewGroup);
  }
}
