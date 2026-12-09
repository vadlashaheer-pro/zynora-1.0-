import * as THREE from 'three';
import type { FoundationRegionId, RaceCourseSpec } from './types';
import { disposeSceneSubtree } from './regionManager';

// ============================================================================
// REUSABLE GAMEPLAY ACTIVITY FRAMEWORK (RACING, FISHING, QUESTS, PHOTOGRAPHY)
// ============================================================================

export interface ActiveRaceState {
  courseId: string;
  courseName: string;
  checkpointIndex: number;
  totalCheckpoints: number;
  elapsedSec: number;
  bestTimeSec: number | null;
  active: boolean;
}

export interface FishCatchSpec {
  name: string;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Mythic';
  weightKg: number;
  xpReward: number;
}

export const REGION_FISH_TABLES: Record<FoundationRegionId, FishCatchSpec[]> = {
  'central-valley': [
    { name: 'Silverwind Brook Trout', rarity: 'Common', weightKg: 1.4, xpReward: 25 },
    { name: 'Sunstone Golden Carp', rarity: 'Uncommon', weightKg: 2.8, xpReward: 40 },
    { name: 'Sapphire River Salmon', rarity: 'Rare', weightKg: 4.9, xpReward: 65 },
  ],
  'modern-city': [
    { name: 'Canal Chrome Perch', rarity: 'Common', weightKg: 1.2, xpReward: 25 },
    { name: 'Aurora Striped Bass', rarity: 'Uncommon', weightKg: 3.1, xpReward: 45 },
    { name: 'Neon Koi Emperor', rarity: 'Rare', weightKg: 5.2, xpReward: 75 },
  ],
  'forest-region': [
    { name: 'Mirror Lake Emerald Pike', rarity: 'Common', weightKg: 2.1, xpReward: 30 },
    { name: 'Misty Silver Grayling', rarity: 'Uncommon', weightKg: 3.0, xpReward: 45 },
    { name: 'Ancient Waterfall Sturgeon', rarity: 'Mythic', weightKg: 8.6, xpReward: 95 },
  ],
  'village-region': [
    { name: 'Meadowbrook Chub', rarity: 'Common', weightKg: 1.1, xpReward: 25 },
    { name: 'Millpond Spotted Bream', rarity: 'Uncommon', weightKg: 2.5, xpReward: 40 },
    { name: 'Harvest King Catfish', rarity: 'Rare', weightKg: 6.4, xpReward: 70 },
  ],
  'fantasy-kingdom': [
    { name: 'Lumina Starfin', rarity: 'Uncommon', weightKg: 1.9, xpReward: 45 },
    { name: 'Amethyst Moonfish', rarity: 'Rare', weightKg: 3.7, xpReward: 75 },
    { name: 'Celestial Astral Koi', rarity: 'Mythic', weightKg: 6.1, xpReward: 110 },
  ],
  'island-paradise': [
    { name: 'Coralhaven Reef Snapper', rarity: 'Common', weightKg: 2.2, xpReward: 30 },
    { name: 'Turquoise Lagoon Dorado', rarity: 'Uncommon', weightKg: 4.5, xpReward: 50 },
    { name: 'Suncrest Marlin', rarity: 'Mythic', weightKg: 12.4, xpReward: 110 },
  ],
};

export function rollRegionFish(regionId: FoundationRegionId): FishCatchSpec {
  const table = REGION_FISH_TABLES[regionId] ?? REGION_FISH_TABLES['central-valley'];
  const r = Math.random();
  if (r > 0.84 && table[2]) return table[2];
  if (r > 0.48 && table[1]) return table[1];
  return table[0];
}

// Trackable World Quests driven by real player actions
export interface WorldQuestDefinition {
  id: string;
  title: string;
  regionLabel: string;
  description: string;
  metric: 'harvest' | 'fish' | 'build' | 'race' | 'photo' | 'treasure' | 'lifestyle';
  target: number;
  xpReward: number;
}

export const WORLD_QUESTS: WorldQuestDefinition[] = [
  {
    id: 'quest-architect',
    title: 'Sandbox Architect',
    regionLabel: 'Any Region',
    description: 'Place 8 blocks, furniture pieces, or blueprints in Sandbox Build Mode.',
    metric: 'build',
    target: 8,
    xpReward: 100,
  },
  {
    id: 'quest-forager',
    title: 'Resource Forager',
    regionLabel: 'Forest · Villages · Fantasy',
    description: 'Harvest 4 timber, quarry stone, wheat, or crystal nodes.',
    metric: 'harvest',
    target: 4,
    xpReward: 90,
  },
  {
    id: 'quest-angler',
    title: 'Master Angler',
    regionLabel: 'Lakes · Creeks · Coral Lagoon',
    description: 'Catch 3 fish from any fishing pier across Zynora World.',
    metric: 'fish',
    target: 3,
    xpReward: 95,
  },
  {
    id: 'quest-racer',
    title: 'Circuit Champion',
    regionLabel: 'City · Forest · Island',
    description: 'Complete 1 timed checkpoint race on foot, by car, rover, or speedboat.',
    metric: 'race',
    target: 1,
    xpReward: 120,
  },
  {
    id: 'quest-photographer',
    title: 'World Photojournalist',
    regionLabel: 'Any Landmark',
    description: 'Capture 2 live 3D travel photos using Photo Mode.',
    metric: 'photo',
    target: 2,
    xpReward: 80,
  },
  {
    id: 'quest-treasure',
    title: 'Hidden Treasure Seeker',
    regionLabel: 'Caves · Ruins · Rooftops',
    description: 'Discover and open 2 hidden treasure chests across Zynora World.',
    metric: 'treasure',
    target: 2,
    xpReward: 130,
  },
  {
    id: 'quest-living-world',
    title: 'Living World Connoisseur',
    regionLabel: 'Cafés · Farms · Camps · Attractions',
    description:
      'Experience 3 local world activities: dine at a café/inn, camp by a bonfire, tend farm beds, tour a museum, or ride an attraction.',
    metric: 'lifestyle',
    target: 3,
    xpReward: 125,
  },
];

export interface ActivityProgressState {
  counts: Record<WorldQuestDefinition['metric'], number>;
  completedQuestIds: string[];
  openedTreasureIds: string[];
  bestRaceTimes: Record<string, number>;
  caughtFishNames: string[];
}

export const DEFAULT_ACTIVITY_PROGRESS: ActivityProgressState = {
  counts: { harvest: 0, fish: 0, build: 0, race: 0, photo: 0, treasure: 0, lifestyle: 0 },
  completedQuestIds: [],
  openedTreasureIds: [],
  bestRaceTimes: {},
  caughtFishNames: [],
};

// ============================================================================
// 3D CHECKPOINT TIME-TRIAL RACE CONTROLLER
// ============================================================================

export class WorldRaceManager {
  public readonly group = new THREE.Group();
  private activeCourse: RaceCourseSpec | null = null;
  private checkpointIndex = 0;
  private elapsedSec = 0;
  private bestTimeSec: number | null = null;
  private ringGroup: THREE.Group | null = null;
  private ringMesh: THREE.Mesh | null = null;
  private beamMesh: THREE.Mesh | null = null;

  public startRace(
    course: RaceCourseSpec,
    bestTimeSec: number | null,
    sampleHeight: (x: number, z: number) => number
  ): ActiveRaceState {
    this.stopRace();
    this.activeCourse = course;
    this.checkpointIndex = 0;
    this.elapsedSec = 0;
    this.bestTimeSec = bestTimeSec;
    this.spawnCurrentGate(sampleHeight);
    return this.getState()!;
  }

  public stopRace(): void {
    this.activeCourse = null;
    this.checkpointIndex = 0;
    this.elapsedSec = 0;
    if (this.ringGroup) {
      this.group.remove(this.ringGroup);
      disposeSceneSubtree(this.ringGroup);
      this.ringGroup = null;
      this.ringMesh = null;
      this.beamMesh = null;
    }
  }

  public isRunning(): boolean {
    return this.activeCourse !== null;
  }

  public getState(): ActiveRaceState | null {
    if (!this.activeCourse) return null;
    return {
      courseId: this.activeCourse.id,
      courseName: this.activeCourse.name,
      checkpointIndex: this.checkpointIndex,
      totalCheckpoints: this.activeCourse.checkpoints.length,
      elapsedSec: this.elapsedSec,
      bestTimeSec: this.bestTimeSec,
      active: true,
    };
  }

  private spawnCurrentGate(sampleHeight: (x: number, z: number) => number): void {
    if (this.ringGroup) {
      this.group.remove(this.ringGroup);
      disposeSceneSubtree(this.ringGroup);
      this.ringGroup = null;
    }
    if (!this.activeCourse) return;
    const cp = this.activeCourse.checkpoints[this.checkpointIndex];
    if (!cp) return;

    const g = new THREE.Group();
    const isFinal = this.checkpointIndex === this.activeCourse.checkpoints.length - 1;
    const color = isFinal ? '#F59E0B' : '#22D3EE';
    const y =
      typeof cp.y === 'number'
        ? cp.y
        : this.activeCourse.waterCourse
          ? 1.8
          : Math.max(sampleHeight(cp.x, cp.z), 0.1) + (cp.yOffset ?? 2.4);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(cp.radius ?? 3.4, 0.24, 12, 32),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      })
    );
    g.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 1.4, 24, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 11;
    g.add(beam);

    g.position.set(cp.x, y, cp.z);
    this.group.add(g);
    this.ringGroup = g;
    this.ringMesh = ring;
    this.beamMesh = beam;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    sampleHeight: (x: number, z: number) => number
  ): {
    checkpointHit?: boolean;
    finished?: { course: RaceCourseSpec; timeSec: number };
    state: ActiveRaceState | null;
  } {
    if (!this.activeCourse) return { state: null };

    this.elapsedSec += dt;
    if (this.ringMesh) {
      this.ringMesh.rotation.y = elapsed * 1.4;
    }
    if (this.beamMesh) {
      this.beamMesh.rotation.y = -elapsed * 0.6;
    }

    const cp = this.activeCourse.checkpoints[this.checkpointIndex];
    const hitRadius = (cp.radius ?? 3.4) + 2.4;
    const dist = Math.hypot(playerPos.x - cp.x, playerPos.z - cp.z);

    if (dist <= hitRadius) {
      this.checkpointIndex++;
      if (this.checkpointIndex >= this.activeCourse.checkpoints.length) {
        const finishedCourse = this.activeCourse;
        const finishTime = Math.round(this.elapsedSec * 100) / 100;
        this.stopRace();
        return {
          checkpointHit: true,
          finished: { course: finishedCourse, timeSec: finishTime },
          state: null,
        };
      }
      this.spawnCurrentGate(sampleHeight);
      return { checkpointHit: true, state: this.getState() };
    }

    return { state: this.getState() };
  }
}
