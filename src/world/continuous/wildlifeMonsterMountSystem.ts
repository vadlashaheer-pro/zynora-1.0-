import * as THREE from 'three';
import {
  classifyBiomeAt,
  sampleContinuousHeight,
  WATER_LEVEL,
  type ContinuousBiomeId,
} from './worldBiomeMath';
import type { SurvivalResourceId } from './survivalCombatSystem';
import type { FoundationWeatherId } from '../types';
import {
  LIVING_CITIZENS,
  resolveCitizenSchedule,
  type CitizenActivityId,
  type HorseBondState,
  type LivingCitizenSpec,
  type WorldSeasonId,
} from './livingUniverseState';
import { mergeStaticGroupMeshes } from './staticMeshBatcher';

// ============================================================================
// ZYNORA WORLD 2.0 — LIVING WILDLIFE, ORIGINAL MONSTERS, MOUNTS, NPCS & SPORTS
// ============================================================================

export type WildlifeSpeciesId =
  | 'deer'
  | 'fox'
  | 'rabbit'
  | 'wolf'
  | 'bear'
  | 'cow'
  | 'sheep'
  | 'camel'
  | 'scorpion'
  | 'polar-bear'
  | 'arctic-fox'
  | 'penguin'
  | 'parrot'
  | 'turtle'
  | 'fish'
  | 'dog'
  | 'cat'
  | 'chicken';

export type MonsterSpeciesId =
  | 'forest-guardian'
  | 'shadow-stalker'
  | 'sand-wyrm'
  | 'frost-colossus'
  | 'crystal-crawler'
  | 'crystal-beast'
  | 'aether-sky-drake';

export interface CreatureDiscoveryInfo {
  species: MonsterSpeciesId;
  name: string;
  habitat: string;
  lore: string;
  xp: number;
}

export type MountSpeciesId = 'horse' | 'desert-camel' | 'astral-steed';

export interface WildlifeEntity {
  id: string;
  species: WildlifeSpeciesId;
  name: string;
  mesh: THREE.Group;
  legs: THREE.Object3D[];
  wings?: THREE.Object3D[];
  tail?: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  homeX: number;
  homeZ: number;
  state: 'graze' | 'roam' | 'flee' | 'rest' | 'greet';
  stateTimer: number;
  aquatic: boolean;
  flying: boolean;
  domestic?: boolean;
}

export interface MonsterEntity {
  id: string;
  species: MonsterSpeciesId;
  name: string;
  temperament: 'territorial' | 'hostile' | 'curious';
  mesh: THREE.Group;
  limbs: THREE.Object3D[];
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  attackDamage: number;
  attackCooldown: number;
  hitFlash: number;
  slowTimer: number;
  flying: boolean;
  fixedHabitat?: boolean;
  loot: Partial<Record<SurvivalResourceId, number>>;
  xpReward: number;
}

export interface RideableMountEntity {
  id: string;
  species: MountSpeciesId;
  name: string;
  mesh: THREE.Group;
  legs: THREE.Object3D[];
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  baseMaxSpeed: number;
  maxSpeed: number;
  stamina: number;
  staminaEfficiency: number;
  bond: number;
  seatHeight: number;
  tamed: boolean;
}

export interface RoamingNpcEntity {
  id: string;
  name: string;
  role: string;
  greeting: string;
  citizenSpec: LivingCitizenSpec;
  activity: CitizenActivityId;
  statusText: string;
  mesh: THREE.Group;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  walkRadius: number;
}

export interface ElementalDragonEntity {
  id: string;
  name: string;
  element: 'fire' | 'frost' | 'nature';
  mesh: THREE.Group;
  leftWingInner: THREE.Object3D;
  rightWingInner: THREE.Object3D;
  leftWingOuter: THREE.Object3D;
  rightWingOuter: THREE.Object3D;
  tailSegs: THREE.Object3D[];
  centerX: number;
  centerZ: number;
  orbitRadius: number;
  baseAltitude: number;
  angle: number;
  angularSpeed: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface AmbientLifeEntry {
  kind: 'butterfly' | 'bee' | 'firefly' | 'sky-bird';
  mesh: THREE.Group;
  wings?: [THREE.Object3D, THREE.Object3D];
  angle: number;
  radius: number;
  heightOffset: number;
  speed: number;
  phase: number;
}

const MONSTER_SPECS: Record<
  MonsterSpeciesId,
  {
    name: string;
    habitat: string;
    lore: string;
    discoveryXp: number;
    temperament: 'territorial' | 'hostile' | 'curious';
    maxHp: number;
    attackDamage: number;
    bodyHex: string;
    glowHex: string;
    scale: number;
    flying?: boolean;
    loot: Partial<Record<SurvivalResourceId, number>>;
    xpReward: number;
  }
> = {
  'forest-guardian': {
    name: 'Moss Guardian',
    habitat: 'Emerald Wilds Forest',
    lore: 'An ancient bark-and-moss sentinel crowned with living branches that defends old-growth groves.',
    discoveryXp: 45,
    temperament: 'territorial',
    maxHp: 90,
    attackDamage: 11,
    bodyHex: '#2F6F4E',
    glowHex: '#4ADE80',
    scale: 1.42,
    loot: { wood: 5, crystal: 2 },
    xpReward: 45,
  },
  'shadow-stalker': {
    name: 'Shadow Stalker',
    habitat: 'Deep Shadow Forest',
    lore: 'A lean obsidian prowler marked with violet arcane runes that haunts deep twilight clearings.',
    discoveryXp: 55,
    temperament: 'hostile',
    maxHp: 75,
    attackDamage: 14,
    bodyHex: '#1E1B4B',
    glowHex: '#A855F7',
    scale: 1.15,
    loot: { crystal: 3, iron: 2 },
    xpReward: 55,
  },
  'sand-wyrm': {
    name: 'Sunspire Sand Wyrm',
    habitat: 'Sunspire Desert Dunes',
    lore: 'A segmented dune serpent that glides across sunlit sandstone ridges in search of warmth.',
    discoveryXp: 55,
    temperament: 'territorial',
    maxHp: 110,
    attackDamage: 13,
    bodyHex: '#C28B4E',
    glowHex: '#FACC15',
    scale: 1.5,
    loot: { sand: 5, gold: 2 },
    xpReward: 60,
  },
  'frost-colossus': {
    name: 'Frostpeak Stone Guardian',
    habitat: 'Frostpeak Alpine Mountains',
    lore: 'A towering cracked-basalt mountain sentinel animated by a glowing amber-frost highland core.',
    discoveryXp: 65,
    temperament: 'territorial',
    maxHp: 140,
    attackDamage: 16,
    bodyHex: '#526072',
    glowHex: '#F59E0B',
    scale: 1.68,
    loot: { snow: 5, iron: 3, crystal: 3 },
    xpReward: 75,
  },
  'crystal-crawler': {
    name: 'Cavern Lumina',
    habitat: 'Underground Crystal Caves',
    lore: 'A bioluminescent subterranean creature whose translucent crystal spines pulse softly in dark caverns.',
    discoveryXp: 50,
    temperament: 'curious',
    maxHp: 65,
    attackDamage: 10,
    bodyHex: '#1E293B',
    glowHex: '#22D3EE',
    scale: 1.08,
    loot: { coal: 3, iron: 2, crystal: 2 },
    xpReward: 40,
  },
  'crystal-beast': {
    name: 'Arcane Crystal Beast',
    habitat: 'Aethelgard Arcane Highlands',
    lore: 'A faceted prismatic quadruped forged from singing aether quartz that guards the fantasy highlands.',
    discoveryXp: 70,
    temperament: 'territorial',
    maxHp: 120,
    attackDamage: 15,
    bodyHex: '#4338CA',
    glowHex: '#38BDF8',
    scale: 1.32,
    loot: { crystal: 5, gold: 2 },
    xpReward: 80,
  },
  'aether-sky-drake': {
    name: 'Aether Sky Drake',
    habitat: 'Aethelgard Floating Peaks',
    lore: 'A winged starlight drake that patrols high mountain thermals above the arcane sanctuary.',
    discoveryXp: 85,
    temperament: 'curious',
    maxHp: 160,
    attackDamage: 18,
    bodyHex: '#6366F1',
    glowHex: '#38BDF8',
    scale: 1.85,
    flying: true,
    loot: { zynoraCore: 1, gold: 3, crystal: 4 },
    xpReward: 110,
  },
};

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// PROCEDURAL 3D CREATURE, MONSTER, MOUNT & NPC BUILDERS
// ============================================================================

function buildQuadrupedMesh(
  bodyColor: string,
  accentColor: string,
  scale: number,
  options?: { antlers?: boolean; hump?: boolean; ears?: boolean; longNeck?: boolean; collarHex?: string; uprightTail?: boolean }
): { group: THREE.Group; legs: THREE.Object3D[]; tail: THREE.Object3D } {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.2 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65 * scale, 0.52 * scale, 1.25 * scale), bodyMat);
  torso.position.y = 0.85 * scale;
  g.add(torso);

  if (options?.hump) {
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.32 * scale, 8, 8), bodyMat);
    hump.position.set(0, 1.18 * scale, 0);
    g.add(hump);
  }

  const neckH = options?.longNeck ? 0.65 * scale : 0.32 * scale;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, neckH, 0.3 * scale), bodyMat);
  neck.position.set(0, 1.05 * scale + neckH * 0.3, 0.56 * scale);
  neck.rotation.x = 0.25;
  g.add(neck);

  if (options?.collarHex) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.2 * scale, 0.045 * scale, 6, 12),
      new THREE.MeshStandardMaterial({ color: options.collarHex, roughness: 0.45 })
    );
    collar.position.set(0, 1.06 * scale, 0.56 * scale);
    collar.rotation.x = Math.PI / 2 + 0.22;
    g.add(collar);
  }

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34 * scale, 0.3 * scale, 0.48 * scale), accentMat);
  head.position.set(0, 1.22 * scale + neckH * 0.55, 0.76 * scale);
  g.add(head);

  for (const sx of [-0.14 * scale, 0.14 * scale]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035 * scale, 6, 6), eyeMat);
    eye.position.set(sx, head.position.y + 0.04 * scale, head.position.z + 0.18 * scale);
    g.add(eye);
  }

  if (options?.antlers) {
    const antlerMat = new THREE.MeshStandardMaterial({ color: '#D6B892', roughness: 0.8 });
    for (const sx of [-0.14 * scale, 0.14 * scale]) {
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * scale, 0.03 * scale, 0.55 * scale, 5), antlerMat);
      a.position.set(sx * 1.4, head.position.y + 0.34 * scale, head.position.z - 0.05 * scale);
      a.rotation.z = sx > 0 ? -0.35 : 0.35;
      g.add(a);
    }
  } else if (options?.ears) {
    for (const sx of [-0.12 * scale, 0.12 * scale]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08 * scale, 0.22 * scale, 5), accentMat);
      ear.position.set(sx, head.position.y + 0.2 * scale, head.position.z - 0.08 * scale);
      g.add(ear);
    }
  }

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.94 * scale, -0.62 * scale);
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(0.11 * scale, 0.12 * scale, (options?.uprightTail ? 0.48 : 0.36) * scale),
    accentMat
  );
  tail.position.set(0, options?.uprightTail ? 0.18 * scale : 0.02 * scale, -0.18 * scale);
  tail.rotation.x = options?.uprightTail ? 0.78 : -0.42;
  tailPivot.add(tail);
  g.add(tailPivot);

  const legs: THREE.Object3D[] = [];
  const legGeo = new THREE.BoxGeometry(0.14 * scale, 0.62 * scale, 0.14 * scale);
  const legCoords: [number, number][] = [
    [-0.22 * scale, 0.42 * scale],
    [0.22 * scale, 0.42 * scale],
    [-0.22 * scale, -0.42 * scale],
    [0.22 * scale, -0.42 * scale],
  ];
  for (const [lx, lz] of legCoords) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.62 * scale, lz);
    const legMesh = new THREE.Mesh(legGeo, accentMat);
    legMesh.position.y = -0.31 * scale;
    legPivot.add(legMesh);
    g.add(legPivot);
    legs.push(legPivot);
  }

  mergeStaticGroupMeshes(g, { excludeObjects: new Set<THREE.Object3D>([...legs, tailPivot]) });
  return { group: g, legs, tail: tailPivot };
}

function buildPenguinOrBirdMesh(
  species: 'penguin' | 'parrot' | 'fish' | 'turtle' | 'scorpion' | 'chicken'
): { group: THREE.Group; legs: THREE.Object3D[]; wings?: THREE.Object3D[] } {
  const g = new THREE.Group();
  const legs: THREE.Object3D[] = [];
  const wings: THREE.Object3D[] = [];

  if (species === 'chicken') {
    const feather = new THREE.MeshStandardMaterial({ color: '#FEFCE8', roughness: 0.78 });
    const comb = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.5 });
    const beakMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.55 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), feather);
    body.scale.set(0.95, 0.9, 1.25);
    body.position.set(0, 0.34, 0);
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), feather);
    head.position.set(0, 0.54, 0.2);
    g.add(head);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.12), comb);
    crest.position.set(0, 0.66, 0.2);
    g.add(crest);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 5), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.53, 0.34);
    g.add(beak);
    for (const sx of [-0.08, 0.08]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), beakMat);
      leg.position.set(sx, 0.11, 0.02);
      g.add(leg);
      legs.push(leg);
    }
    mergeStaticGroupMeshes(g, { excludeObjects: new Set<THREE.Object3D>(legs) });
    return { group: g, legs };
  }

  if (species === 'penguin') {
    const black = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.6 });
    const white = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.7 });
    const orange = new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.45, 6, 8), black);
    body.position.y = 0.46;
    g.add(body);
    const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.38, 6, 8), white);
    belly.position.set(0, 0.44, 0.08);
    g.add(belly);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 5), orange);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.72, 0.26);
    g.add(beak);
    for (const sx of [-0.26, 0.26]) {
      const flipper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.14), black);
      flipper.position.set(sx, 0.5, 0);
      g.add(flipper);
      legs.push(flipper);
    }
  } else if (species === 'parrot') {
    const red = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.6 });
    const blue = new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.6 });
    const gold = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.32, 6, 8), red);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 5), gold);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.02, 0.28);
    g.add(beak);
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.24), blue);
      wing.position.set(sx * 0.28, 0.04, 0);
      g.add(wing);
      wings.push(wing);
    }
  } else if (species === 'fish') {
    const fishMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', metalness: 0.25, roughness: 0.3 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), fishMat);
    body.scale.set(0.65, 0.85, 1.85);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 4), fishMat);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.42;
    g.add(tail);
    legs.push(tail);
  } else if (species === 'turtle') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.72 })
    );
    shell.scale.set(1.0, 0.52, 1.25);
    shell.position.y = 0.28;
    g.add(shell);
    const skin = new THREE.MeshStandardMaterial({ color: '#4ADE80', roughness: 0.75 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), skin);
    head.position.set(0, 0.28, 0.62);
    g.add(head);
    for (const [fx, fz] of [[-0.45, 0.28], [0.45, 0.28], [-0.4, -0.32], [0.4, -0.32]]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.2), skin);
      fin.position.set(fx, 0.16, fz);
      g.add(fin);
      legs.push(fin);
    }
  } else {
    // Desert Scorpion
    const scMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.55 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.65), scMat);
    body.position.y = 0.2;
    g.add(body);
    const stinger = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.6, 6), scMat);
    stinger.position.set(0, 0.45, -0.38);
    stinger.rotation.x = 0.55;
    g.add(stinger);
    legs.push(stinger);
  }

  mergeStaticGroupMeshes(g, { excludeObjects: new Set<THREE.Object3D>([...legs, ...wings]) });
  return { group: g, legs, wings: wings.length >= 2 ? wings : undefined };
}

function buildMonsterMesh(species: MonsterSpeciesId): { group: THREE.Group; limbs: THREE.Object3D[] } {
  const spec = MONSTER_SPECS[species];
  const s = spec.scale;
  const g = new THREE.Group();
  const limbs: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.bodyHex,
    roughness: 0.66,
    metalness: 0.16,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: spec.glowHex,
    emissive: spec.glowHex,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });

  if (species === 'sand-wyrm') {
    for (let i = 0; i < 6; i++) {
      const r = (0.55 - i * 0.055) * s;
      const seg = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), i === 0 ? glowMat : bodyMat);
      seg.position.set(0, r * 0.9, -i * 0.65 * s);
      g.add(seg);
      limbs.push(seg);
    }
  } else if (species === 'aether-sky-drake') {
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42 * s, 1.35 * s, 6, 10), bodyMat);
    torso.rotation.x = Math.PI / 2;
    g.add(torso);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 * s, 0), glowMat);
    crest.position.set(0, 0.25 * s, 0.95 * s);
    g.add(crest);
    for (const sx of [-1, 1]) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(sx * 0.38 * s, 0.15 * s, 0.1 * s);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75 * s, 0.08 * s, 0.85 * s), glowMat);
      wing.position.x = sx * 0.88 * s;
      wingPivot.add(wing);
      g.add(wingPivot);
      limbs.push(wingPivot);
    }
  } else if (species === 'crystal-crawler') {
    // Cavern Lumina — bioluminescent cave creature with glowing crystal cluster & pulsing antennae
    const shellMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.42, metalness: 0.28 });
    const violetGlow = new THREE.MeshStandardMaterial({
      color: '#C084FC',
      emissive: '#A855F7',
      emissiveIntensity: 1.3,
      roughness: 0.18,
    });
    const carapace = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56 * s, 1), shellMat);
    carapace.scale.set(1.18, 0.64, 1.35);
    carapace.position.y = 0.54 * s;
    g.add(carapace);
    const mainSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 * s, 0), glowMat);
    mainSpire.scale.set(0.75, 1.9, 0.75);
    mainSpire.position.set(0, 1.05 * s, -0.04 * s);
    g.add(mainSpire);
    for (const [cx, cz, rz] of [[-0.28, -0.18, 0.35], [0.28, -0.18, -0.35], [0, -0.36, 0.12]] as const) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, 0.52 * s, 5), violetGlow);
      shard.position.set(cx * s, 0.92 * s, cz * s);
      shard.rotation.z = rz;
      g.add(shard);
    }
    for (const sx of [-0.18 * s, 0.18 * s]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08 * s, 8, 8), glowMat);
      eye.position.set(sx, 0.64 * s, 0.64 * s);
      g.add(eye);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * s, 0.03 * s, 0.52 * s, 5), violetGlow);
      antenna.position.set(sx * 1.15, 0.92 * s, 0.58 * s);
      antenna.rotation.x = 0.42;
      g.add(antenna);
    }
    for (const sx of [-1, 1]) {
      for (let k = -1; k <= 1; k++) {
        const legPivot = new THREE.Group();
        legPivot.position.set(sx * 0.46 * s, 0.44 * s, k * 0.36 * s);
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.065 * s, 0.42 * s, 4, 6), shellMat);
        leg.position.set(sx * 0.24 * s, -0.16 * s, 0);
        leg.rotation.z = sx * -0.52;
        legPivot.add(leg);
        g.add(legPivot);
        limbs.push(legPivot);
      }
    }
  } else if (species === 'crystal-beast') {
    // Arcane Crystal Beast — faceted prismatic quadruped sentinel
    const prismMat = new THREE.MeshStandardMaterial({
      color: '#4F46E5',
      roughness: 0.18,
      metalness: 0.38,
      emissive: '#312E81',
      emissiveIntensity: 0.45,
    });
    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.62 * s, 1), prismMat);
    torso.scale.set(0.95, 0.78, 1.55);
    torso.position.set(0, 1.02 * s, 0);
    g.add(torso);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * s, 0), glowMat);
    core.position.set(0, 1.12 * s, 0.52 * s);
    g.add(core);
    for (let sp = 0; sp < 4; sp++) {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, 0.48 * s, 4), glowMat);
      crest.position.set(0, (1.46 - sp * 0.06) * s, (0.36 - sp * 0.34) * s);
      crest.rotation.x = -0.28;
      g.add(crest);
    }
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 * s, 0), prismMat);
    head.scale.set(0.9, 0.85, 1.35);
    head.position.set(0, 1.34 * s, 0.96 * s);
    g.add(head);
    for (const sx of [-0.14 * s, 0.14 * s]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07 * s, 0.44 * s, 4), glowMat);
      horn.position.set(sx * 1.15, 1.62 * s, 0.84 * s);
      horn.rotation.x = -0.45;
      horn.rotation.z = sx > 0 ? -0.25 : 0.25;
      g.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06 * s, 6, 6), glowMat);
      eye.position.set(sx, 1.38 * s, 1.24 * s);
      g.add(eye);
    }
    for (const [lx, lz] of [[-0.36, 0.48], [0.36, 0.48], [-0.36, -0.48], [0.36, -0.48]] as const) {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx * s, 0.88 * s, lz * s);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.08 * s, 0.88 * s, 5), prismMat);
      leg.position.y = -0.44 * s;
      legPivot.add(leg);
      g.add(legPivot);
      limbs.push(legPivot);
    }
  } else if (species === 'forest-guardian') {
    // Moss Guardian — ancient bark-and-moss forest spirit with branching antlers & emerald rune core
    const barkMat = new THREE.MeshStandardMaterial({ color: '#4A3728', roughness: 0.9 });
    const mossMat = new THREE.MeshStandardMaterial({ color: '#2F7D4A', roughness: 0.84 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.58 * s, 0.44 * s, 1.15 * s, 8), barkMat);
    torso.position.y = 1.48 * s;
    g.add(torso);
    const mossMantle = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62 * s, 1), mossMat);
    mossMantle.scale.set(1.15, 0.58, 1.05);
    mossMantle.position.y = 1.92 * s;
    g.add(mossMantle);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24 * s, 0), glowMat);
    core.position.set(0, 1.56 * s, 0.48 * s);
    g.add(core);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 * s, 1), barkMat);
    head.position.set(0, 2.34 * s, 0.06 * s);
    g.add(head);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065 * s, 8, 8), glowMat);
      eye.position.set(sx * 0.13 * s, 2.38 * s, 0.3 * s);
      g.add(eye);
      // Living wooden antlers
      const antlerMain = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * s, 0.065 * s, 0.68 * s, 6), barkMat);
      antlerMain.position.set(sx * 0.24 * s, 2.74 * s, 0);
      antlerMain.rotation.z = sx * -0.45;
      g.add(antlerMain);
      const leafTuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 * s, 0), mossMat);
      leafTuft.position.set(sx * 0.42 * s, 3.0 * s, 0);
      g.add(leafTuft);
      // Shoulder-pivoted moss-bark arm
      const armPivot = new THREE.Group();
      armPivot.position.set(sx * 0.72 * s, 1.88 * s, 0);
      const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 * s, 0), mossMat);
      armPivot.add(shoulder);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.18 * s, 1.05 * s, 7), barkMat);
      arm.position.y = -0.52 * s;
      armPivot.add(arm);
      g.add(armPivot);
      limbs.push(armPivot);
      // Hip-pivoted root leg
      const legPivot = new THREE.Group();
      legPivot.position.set(sx * 0.3 * s, 0.92 * s, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.22 * s, 0.92 * s, 7), barkMat);
      leg.position.y = -0.46 * s;
      legPivot.add(leg);
      g.add(legPivot);
      limbs.push(legPivot);
    }
  } else if (species === 'shadow-stalker') {
    // Shadow Stalker — lean hunched obsidian predator with violet facial runes & clawed forelimbs
    const shadowMat = new THREE.MeshStandardMaterial({ color: '#14122B', roughness: 0.45, metalness: 0.35 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34 * s, 0.78 * s, 6, 8), shadowMat);
    torso.position.set(0, 1.46 * s, 0.08 * s);
    torso.rotation.x = 0.28;
    g.add(torso);
    const spineFin = new THREE.Mesh(new THREE.ConeGeometry(0.18 * s, 0.65 * s, 4), glowMat);
    spineFin.position.set(0, 1.78 * s, -0.26 * s);
    spineFin.rotation.x = -0.65;
    g.add(spineFin);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.28 * s, 0.54 * s, 6), shadowMat);
    head.rotation.x = Math.PI / 2 + 0.18;
    head.position.set(0, 2.04 * s, 0.36 * s);
    g.add(head);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.045 * s, 0.05 * s), glowMat);
      eye.position.set(sx * 0.11 * s, 2.08 * s, 0.54 * s);
      eye.rotation.z = sx * -0.25;
      g.add(eye);
      const armPivot = new THREE.Group();
      armPivot.position.set(sx * 0.48 * s, 1.72 * s, 0.12 * s);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09 * s, 0.88 * s, 5, 7), shadowMat);
      arm.position.set(0, -0.46 * s, 0.1 * s);
      arm.rotation.x = -0.22;
      armPivot.add(arm);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.32 * s, 4), glowMat);
      claw.position.set(0, -0.96 * s, 0.24 * s);
      claw.rotation.x = Math.PI + 0.3;
      armPivot.add(claw);
      g.add(armPivot);
      limbs.push(armPivot);
      const legPivot = new THREE.Group();
      legPivot.position.set(sx * 0.24 * s, 0.96 * s, -0.04 * s);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1 * s, 0.82 * s, 5, 7), shadowMat);
      leg.position.y = -0.46 * s;
      legPivot.add(leg);
      g.add(legPivot);
      limbs.push(legPivot);
    }
  } else {
    // Frostpeak Stone Guardian — massive cracked granite/basalt boulder golem with snow caps & amber core
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#4B5563', roughness: 0.88, metalness: 0.12 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.72 });
    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72 * s, 0), stoneMat);
    chest.scale.set(1.18, 1.05, 0.95);
    chest.position.y = 1.6 * s;
    g.add(chest);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * s, 0), glowMat);
    core.position.set(0, 1.62 * s, 0.58 * s);
    g.add(core);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36 * s, 0), stoneMat);
    head.position.set(0, 2.38 * s, 0.1 * s);
    g.add(head);
    const snowCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 * s, 0), snowCapMat);
    snowCrown.scale.set(1.2, 0.45, 1.1);
    snowCrown.position.set(0, 2.64 * s, 0.08 * s);
    g.add(snowCrown);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.07 * s, 0.07 * s), glowMat);
      eye.position.set(sx * 0.13 * s, 2.4 * s, 0.42 * s);
      g.add(eye);
      const armPivot = new THREE.Group();
      armPivot.position.set(sx * 0.92 * s, 1.92 * s, 0.04 * s);
      const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34 * s, 0), snowCapMat);
      armPivot.add(pauldron);
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 1.08 * s, 0.38 * s), stoneMat);
      forearm.position.y = -0.58 * s;
      armPivot.add(forearm);
      g.add(armPivot);
      limbs.push(armPivot);
      const legPivot = new THREE.Group();
      legPivot.position.set(sx * 0.38 * s, 0.96 * s, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 0.96 * s, 0.42 * s), stoneMat);
      leg.position.y = -0.48 * s;
      legPivot.add(leg);
      g.add(legPivot);
      limbs.push(legPivot);
    }
  }

  mergeStaticGroupMeshes(g, { excludeObjects: new Set<THREE.Object3D>(limbs) });
  return { group: g, limbs };
}

function buildMountMesh(species: MountSpeciesId): { group: THREE.Group; legs: THREE.Object3D[]; seatHeight: number } {
  if (species === 'desert-camel') {
    const built = buildQuadrupedMesh('#C99D66', '#9C7141', 1.48, { hump: true, longNeck: true });
    // Saddle blanket
    const saddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.16, 0.72),
      new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.75 })
    );
    saddle.position.set(0, 1.68, -0.05);
    built.group.add(saddle);
    return { ...built, seatHeight: 1.92 };
  }
  if (species === 'astral-steed') {
    const built = buildQuadrupedMesh('#E2E8F0', '#38BDF8', 1.42, { ears: true, longNeck: true });
    const crest = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.55, 6),
      new THREE.MeshStandardMaterial({ color: '#A855F7', emissive: '#A855F7', emissiveIntensity: 1.2 })
    );
    crest.position.set(0, 2.38, 1.28);
    crest.rotation.x = 0.45;
    built.group.add(crest);
    const saddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.14, 0.72),
      new THREE.MeshStandardMaterial({ color: '#6366F1', roughness: 0.5 })
    );
    saddle.position.set(0, 1.56, 0);
    built.group.add(saddle);
    return { ...built, seatHeight: 1.72 };
  }
  // Classic Warm Chestnut Horse
  const built = buildQuadrupedMesh('#7C4728', '#3B2314', 1.38, { ears: true, longNeck: true });
  const saddle = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.14, 0.68),
    new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.7 })
  );
  saddle.position.set(0, 1.52, 0);
  built.group.add(saddle);
  return { ...built, seatHeight: 1.66 };
}

function buildCitizenNpcMesh(spec: LivingCitizenSpec): {
  group: THREE.Group;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
} {
  const g = new THREE.Group();
  let hash = 0;
  for (let c = 0; c < spec.id.length; c++) hash = (hash * 31 + spec.id.charCodeAt(c)) | 0;
  const hairStyle = Math.abs(hash) % 4;
  const shoeHex = Math.abs(hash >> 3) % 2 === 0 ? '#1E293B' : '#5C3A21';

  const shirtMat = new THREE.MeshStandardMaterial({ color: spec.shirtHex, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: spec.pantsHex, roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: spec.skinHex, roughness: 0.54 });
  const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairHex, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: shoeHex, roughness: 0.65 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.15 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    roughness: spec.profession === 'guard' || spec.profession === 'blacksmith' ? 0.34 : 0.65,
    metalness: spec.profession === 'guard' || spec.profession === 'blacksmith' ? 0.55 : 0.08,
  });

  // Sculpted human upper torso & waist (tapered cylinder + rounded shoulders + pelvis)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.175, 0.54, 10), shirtMat);
  chest.scale.set(1.12, 1.0, 0.72);
  chest.position.y = 1.15;
  chest.castShadow = true;
  g.add(chest);

  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 5, 8), shirtMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 1.38;
  g.add(shoulders);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.18, 10), pantsMat);
  pelvis.scale.set(1.08, 1.0, 0.74);
  pelvis.position.y = 0.82;
  g.add(pelvis);

  // Waist belt & subtle collar
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.065, 10), accentMat);
  belt.scale.set(1.1, 1.0, 0.76);
  belt.position.y = 0.89;
  g.add(belt);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 6, 12), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.43;
  g.add(collar);

  // Profession clothing details
  if (
    spec.profession === 'baker' ||
    spec.profession === 'blacksmith' ||
    spec.profession === 'innkeeper' ||
    spec.profession === 'barista' ||
    spec.profession === 'grocer'
  ) {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.03), accentMat);
    apron.position.set(0, 0.96, 0.145);
    g.add(apron);
  } else if (spec.profession === 'guard') {
    for (const sx of [-0.27, 0.27]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), accentMat);
      pauldron.position.set(sx, 1.39, 0);
      g.add(pauldron);
    }
  } else if (spec.profession === 'merchant' || spec.profession === 'explorer' || spec.profession === 'courier') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), accentMat);
    pack.position.set(0, 1.16, -0.19);
    g.add(pack);
  } else if (spec.profession === 'doctor') {
    const badgeH = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.025), accentMat);
    badgeH.position.set(0.1, 1.24, 0.14);
    const badgeV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.025), accentMat);
    badgeV.position.set(0.1, 1.24, 0.14);
    g.add(badgeH, badgeV);
  }

  // Neck + Sculpted Human Head with facial features (eyes, eyebrows, nose, ears)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.12, 8), skinMat);
  neck.position.y = 1.47;
  g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 12), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 1.64;
  g.add(head);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 5), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.62, 0.165);
  g.add(nose);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), skinMat);
    ear.scale.set(0.55, 1.0, 0.85);
    ear.position.set(sx * 0.15, 1.63, 0.0);
    g.add(ear);

    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), scleraMat);
    eyeWhite.position.set(sx * 0.056, 1.655, 0.142);
    g.add(eyeWhite);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), pupilMat);
    pupil.position.set(sx * 0.056, 1.655, 0.159);
    g.add(pupil);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.014), hairMat);
    brow.position.set(sx * 0.056, 1.692, 0.146);
    g.add(brow);
  }

  // Varied Realistic Hairstyles (short crop, long flowing, neat bob, ponytail)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.scale.set(0.95, 1.05, 1.0);
  hairCap.position.set(0, 1.66, -0.01);
  g.add(hairCap);

  if (hairStyle === 1) {
    // Long flowing back hair
    const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.24, 5, 8), hairMat);
    backHair.scale.set(1.05, 1.0, 0.58);
    backHair.position.set(0, 1.5, -0.11);
    g.add(backHair);
  } else if (hairStyle === 2) {
    // Neat side-framed bob
    for (const sx of [-0.145, 0.145]) {
      const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 4, 6), hairMat);
      sideLock.position.set(sx, 1.58, -0.02);
      g.add(sideLock);
    }
  } else if (hairStyle === 3) {
    // Athletic ponytail
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 7), hairMat);
    tail.position.set(0, 1.56, -0.19);
    tail.rotation.x = 0.52;
    g.add(tail);
  }

  // Profession headwear
  if (spec.profession === 'wizard') {
    const hatMat = new THREE.MeshStandardMaterial({ color: spec.hatHex || '#5B21B6', roughness: 0.65 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 12), hatMat);
    brim.position.y = 1.78;
    g.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.5, 10), hatMat);
    cone.position.y = 2.04;
    g.add(cone);
  } else if (spec.profession === 'baker') {
    const toque = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.14, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.85 })
    );
    toque.position.y = 1.87;
    g.add(toque);
  } else if (spec.hatHex) {
    const hatMat = new THREE.MeshStandardMaterial({ color: spec.hatHex, roughness: 0.78 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.035, 10), hatMat);
    brim.position.y = 1.79;
    g.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.13, 10), hatMat);
    crown.position.y = 1.86;
    g.add(crown);
  }

  // Hip-pivoted articulated legs with sculpted shoes
  const legs: THREE.Object3D[] = [];
  for (const sx of [-0.1, 0.1]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(sx, 0.78, 0);
    const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.72, 8), pantsMat);
    legMesh.position.y = -0.36;
    legPivot.add(legMesh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.2), shoeMat);
    shoe.position.set(0, -0.73, 0.035);
    legPivot.add(shoe);
    g.add(legPivot);
    legs.push(legPivot);
  }

  // Shoulder-pivoted articulated arms with sleeve + forearm + skin-toned hands
  const arms: THREE.Object3D[] = [];
  for (const sx of [-0.26, 0.26]) {
    const armPivot = new THREE.Group();
    armPivot.position.set(sx, 1.37, 0);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.32, 8), shirtMat);
    upperArm.position.y = -0.16;
    armPivot.add(upperArm);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.24, 8), skinMat);
    forearm.position.y = -0.42;
    armPivot.add(forearm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 7, 7), skinMat);
    hand.position.y = -0.55;
    armPivot.add(hand);
    g.add(armPivot);
    arms.push(armPivot);
  }

  // Profession handheld items attached cleanly
  if (spec.profession === 'wizard') {
    const staff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.034, 1.75, 6),
      new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.8 })
    );
    staff.position.set(0.35, 1.05, 0.15);
    g.add(staff);
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({
        color: '#E879F9',
        emissive: '#A855F7',
        emissiveIntensity: 1.6,
        roughness: 0.2,
      })
    );
    crystal.position.set(0.35, 1.98, 0.15);
    g.add(crystal);
  } else if (spec.profession === 'blacksmith' || spec.profession === 'mechanic') {
    const toolMat = new THREE.MeshStandardMaterial({ color: '#64748B', metalness: 0.75, roughness: 0.35 });
    const tool = new THREE.Mesh(
      spec.profession === 'mechanic' ? new THREE.BoxGeometry(0.06, 0.34, 0.06) : new THREE.BoxGeometry(0.18, 0.12, 0.12),
      toolMat
    );
    tool.position.set(0.31, 0.85, 0.22);
    g.add(tool);
  } else if (spec.profession === 'musician') {
    const guitarWood = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.55 });
    const guitarBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.09), guitarWood);
    guitarBody.position.set(0.06, 1.02, 0.19);
    guitarBody.rotation.z = -0.35;
    const guitarNeck = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.045), darkWoodGuitarMat());
    guitarNeck.position.set(-0.14, 1.24, 0.2);
    guitarNeck.rotation.z = -0.35;
    g.add(guitarBody, guitarNeck);
  }

  mergeStaticGroupMeshes(g, { excludeObjects: new Set<THREE.Object3D>([...legs, ...arms]) });
  return { group: g, legs, arms };
}

function darkWoodGuitarMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.7 });
}

function buildElementalDragonMesh(element: 'fire' | 'frost' | 'nature'): {
  group: THREE.Group;
  leftWingInner: THREE.Object3D;
  rightWingInner: THREE.Object3D;
  leftWingOuter: THREE.Object3D;
  rightWingOuter: THREE.Object3D;
  tailSegs: THREE.Object3D[];
} {
  const palette =
    element === 'fire'
      ? { scale: '#7F1D1D', belly: '#B45309', glow: '#F97316', wing: '#991B1B' }
      : element === 'frost'
        ? { scale: '#1E3A8A', belly: '#BAE6FD', glow: '#38BDF8', wing: '#0284C7' }
        : { scale: '#065F46', belly: '#A7F3D0', glow: '#34D399', wing: '#047857' };

  const g = new THREE.Group();
  const scaleMat = new THREE.MeshStandardMaterial({ color: palette.scale, roughness: 0.48, metalness: 0.28 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: palette.belly, roughness: 0.62 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: palette.glow,
    emissive: palette.glow,
    emissiveIntensity: 1.75,
    roughness: 0.22,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: palette.wing,
    emissive: palette.glow,
    emissiveIntensity: 0.22,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });

  // Sculpted dragon torso
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 4.2, 8, 12), scaleMat);
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 1), glowMat);
  chestCore.position.set(0, -0.35, 1.3);
  g.add(chestCore);

  // Arched neck & horned head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.82, 2.7, 8), scaleMat);
  neck.position.set(0, 0.95, 2.95);
  neck.rotation.x = 0.62;
  g.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.95), scaleMat);
  head.position.set(0, 1.75, 4.35);
  g.add(head);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 1.45), bellyMat);
  jaw.position.set(0, 1.25, 4.5);
  g.add(jaw);

  // Glowing dragon eyes & swept horns
  for (const sx of [-0.46, 0.46]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), glowMat);
    eye.position.set(sx, 1.92, 4.95);
    g.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 6), bellyMat);
    horn.position.set(sx * 0.95, 2.45, 3.65);
    horn.rotation.x = -0.82;
    horn.rotation.z = sx > 0 ? -0.22 : 0.22;
    g.add(horn);
  }

  // Articulated 2-segment wings (inner + outer membrane for graceful flapping)
  const buildWing = (side: -1 | 1) => {
    const innerPivot = new THREE.Group();
    innerPivot.position.set(side * 1.05, 0.45, 0.55);
    const innerSpar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 0.38), scaleMat);
    innerSpar.position.set(side * 2.1, 0, 0.2);
    innerPivot.add(innerSpar);
    const innerMem = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 2.9), wingMat);
    innerMem.position.set(side * 2.1, -0.04, -1.1);
    innerPivot.add(innerMem);

    const outerPivot = new THREE.Group();
    outerPivot.position.set(side * 4.15, 0, 0.15);
    const outerMem = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.06, 2.35), wingMat);
    outerMem.position.set(side * 2.3, 0, -0.85);
    outerPivot.add(outerMem);
    innerPivot.add(outerPivot);

    g.add(innerPivot);
    return { innerPivot, outerPivot };
  };

  const left = buildWing(-1);
  const right = buildWing(1);

  // Articulated trailing tail
  const tailSegs: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const r = Math.max(0.22, 0.78 - i * 0.15);
    const seg = new THREE.Mesh(new THREE.ConeGeometry(r, 1.85, 7), i === 3 ? glowMat : scaleMat);
    seg.rotation.x = -Math.PI / 2;
    seg.position.set(0, 0.1 - i * 0.12, -2.9 - i * 1.45);
    g.add(seg);
    tailSegs.push(seg);
  }

  mergeStaticGroupMeshes(g, {
    excludeObjects: new Set<THREE.Object3D>([
      left.innerPivot,
      right.innerPivot,
      left.outerPivot,
      right.outerPivot,
      ...tailSegs,
    ]),
  });

  return {
    group: g,
    leftWingInner: left.innerPivot,
    rightWingInner: right.innerPivot,
    leftWingOuter: left.outerPivot,
    rightWingOuter: right.outerPivot,
    tailSegs,
  };
}

// ============================================================================
// UNIFIED CONTINUOUS WORLD ECOSYSTEM MANAGER
// ============================================================================

export class WorldEcosystemManager {
  public readonly group = new THREE.Group();

  public readonly wildlife: WildlifeEntity[] = [];
  public readonly monsters: MonsterEntity[] = [];
  public readonly mounts: RideableMountEntity[] = [];
  public readonly npcs: RoamingNpcEntity[] = [];
  public readonly dragons: ElementalDragonEntity[] = [];
  private readonly ambientLife: AmbientLifeEntry[] = [];

  // Live kickable Stadium Football at Downtown Sports Complex (166, -54)
  public readonly footballMesh: THREE.Mesh;
  private footballPos = new THREE.Vector3(166, 0.4, -54);
  private footballVel = new THREE.Vector3(0, 0, 0);
  public footballScore = 0;

  private activeMount: RideableMountEntity | null = null;
  private spawnCooldown = 0;
  private uidCounter = 1;
  private readonly maxWildlife: number;
  private readonly maxMonsters: number;
  private readonly discoveredMonsterSpecies = new Set<MonsterSpeciesId>();

  constructor(isSoftwareGl: boolean) {
    this.maxWildlife = isSoftwareGl ? 14 : 24;
    this.maxMonsters = isSoftwareGl ? 9 : 14;

    // Seed iconic Rideable Mounts across the continent
    this.spawnFixedMount('mount-willow-horse', 'horse', 'Willowbrook Chestnut Horse', 68, 134, true);
    this.spawnFixedMount('mount-hearth-horse', 'horse', 'Hearthstone Meadow Stallion', 325, 118, false);
    this.spawnFixedMount('mount-sunspire-camel', 'desert-camel', 'Sunspire Caravan Camel', 475, 445, false);
    this.spawnFixedMount('mount-aethel-steed', 'astral-steed', 'Aethelgard Astral Steed', -645, -495, false);

    // Seed 19 Living Profession Citizens + 8 Urban/Village Sidewalk Pedestrians
    this.seedLivingNpcs();
    this.seedUrbanAndVillagePedestrians();

    // Seed 5 Signature Original Zynora Creatures strictly in natural wilderness habitats
    this.seedHabitatCreatures();

    // Seed 4 Iconic Elemental Dragons + Solaris Royal Citadel Sky Dragon visible from spawn!
    this.seedElementalDragons();

    // Seed welcoming Valley Wildlife near the Scenic Village Overlook so world feels alive immediately
    this.seedStartingValleyWildlife();

    // Seed ambient butterflies, bees, glowing night fireflies & soaring sky birds
    this.seedAmbientLife(isSoftwareGl);

    // Stadium Football
    this.footballMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28, 1),
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.45 })
    );
    const pitchY = sampleContinuousHeight(166, -54);
    this.footballPos.set(166, pitchY + 0.28, -54);
    this.footballMesh.position.copy(this.footballPos);
    this.group.add(this.footballMesh);
  }

  private seedStartingValleyWildlife(): void {
    const starterCritters: Array<{ species: WildlifeSpeciesId; x: number; z: number }> = [
      // Friendly Willowbrook Neighborhood Domestic Pets
      { species: 'dog', x: -11.2, z: 151.0 },
      { species: 'cat', x: -11.4, z: 131.5 },
      // Willowbrook Farm Meadow Livestock & Poultry
      { species: 'chicken', x: 46, z: 146 },
      { species: 'chicken', x: 50, z: 149 },
      { species: 'chicken', x: 53, z: 143 },
      { species: 'sheep', x: 56, z: 136 },
      { species: 'sheep', x: 61, z: 141 },
      { species: 'cow', x: 66, z: 152 },
      // Woodland & Valley Wildlife outside building footprints
      { species: 'deer', x: -38, z: 124 },
      { species: 'rabbit', x: 18, z: 155 },
      { species: 'parrot', x: 34, z: 128 },
    ];
    for (const c of starterCritters) {
      const sy = sampleContinuousHeight(c.x, c.z);
      if (sy > 0.15) {
        this.spawnWildlife(c.species, c.x, sy, c.z);
      }
    }
  }

  private spawnFixedMount(
    id: string,
    species: MountSpeciesId,
    name: string,
    x: number,
    z: number,
    tamed: boolean
  ): void {
    const built = buildMountMesh(species);
    const y = Math.max(0.2, sampleContinuousHeight(x, z));
    built.group.position.set(x, y, z);
    this.group.add(built.group);
    const baseMaxSpeed = species === 'astral-steed' ? 21 : species === 'horse' ? 17.5 : 15;
    this.mounts.push({
      id,
      species,
      name,
      mesh: built.group,
      legs: built.legs,
      x,
      y,
      z,
      yaw: 0,
      speed: 0,
      baseMaxSpeed,
      maxSpeed: baseMaxSpeed,
      stamina: 100,
      staminaEfficiency: 1,
      bond: tamed ? 20 : 0,
      seatHeight: built.seatHeight,
      tamed,
    });
  }

  private seedLivingNpcs(): void {
    for (const spec of LIVING_CITIZENS) {
      const built = buildCitizenNpcMesh(spec);
      const sx = spec.workSpot[0];
      const sz = spec.workSpot[1];
      const y = Math.max(0.2, sampleContinuousHeight(sx, sz));
      built.group.position.set(sx, y, sz);
      this.group.add(built.group);
      this.npcs.push({
        id: spec.id,
        name: spec.name,
        role: spec.roleTitle,
        greeting: spec.greeting,
        citizenSpec: spec,
        activity: 'working',
        statusText: `Working as ${spec.roleTitle}`,
        mesh: built.group,
        legs: built.legs,
        arms: built.arms,
        homeX: sx,
        homeZ: sz,
        x: sx,
        y,
        z: sz,
        yaw: 0,
        phase: Math.random() * Math.PI * 2,
        walkRadius: spec.walkRadius,
      });
    }
  }

  private seedUrbanAndVillagePedestrians(): void {
    const pedestrians: LivingCitizenSpec[] = [
      {
        id: 'ped-willow-stroller',
        name: 'Hannah Park',
        profession: 'merchant',
        roleTitle: 'Willowbrook Resident',
        settlement: 'Willowbrook Suburbs',
        personality: 'Cheerful morning walker',
        greeting: 'Good day! Willowbrook Boulevard is so peaceful since the new flower gardens went in.',
        directionsHint: 'Head north along the boulevard to reach Downtown Zynora Plaza, or east to Galleria Mall.',
        creatureLore: 'I heard hikers spotted a Moss Guardian deep inside Emerald Wilds west of town.',
        questTip: 'Stop by Café Lumière or WonderBox Toys inside Galleria Mall!',
        shirtHex: '#0EA5E9',
        pantsHex: '#1E293B',
        skinHex: '#F3D0B5',
        hairHex: '#2B1B17',
        accentHex: '#F8FAFC',
        workSpot: [-11.5, 165],
        marketSpot: [11.5, 146],
        homeSpot: [-12.5, 158],
        walkRadius: 5.5,
        favoriteGift: 'berries',
        sells: ['berries'],
        buys: ['wheat'],
      },
      {
        id: 'ped-willow-jogger',
        name: 'Devon Brooks',
        profession: 'courier',
        roleTitle: 'City Commuter',
        settlement: 'Willowbrook Suburbs',
        personality: 'Energetic urban runner',
        greeting: 'Hey there! The new wide sidewalks make jogging from Willowbrook to Downtown a breeze.',
        directionsHint: 'The highway north leads straight past Aurora Spire and into Frostpeak Pass.',
        creatureLore: 'Wild monsters stay out in the forests and mountains—never on city streets.',
        questTip: 'Try grabbing a bicycle or sports car parked along the boulevard.',
        shirtHex: '#10B981',
        pantsHex: '#0F172A',
        skinHex: '#8D5524',
        hairHex: '#111827',
        accentHex: '#FACC15',
        workSpot: [11.5, 142],
        marketSpot: [11.5, 166],
        homeSpot: [12.5, 154],
        walkRadius: 6.0,
        favoriteGift: 'wheat',
        sells: ['wood'],
        buys: ['berries'],
      },
      {
        id: 'ped-downtown-exec',
        name: 'Claire Vance',
        profession: 'architect',
        roleTitle: 'Downtown Urban Planner',
        settlement: 'Downtown Zynora',
        personality: 'Poised and proud of the skyline',
        greeting: 'Welcome to Downtown Zynora! Aurora Spire and the Fountain Plaza are the heart of our city.',
        directionsHint: 'Walk east along Market Boulevard to browse Galleria Grand Mall and WonderBox Toys.',
        creatureLore: 'Surveyors in the northern alpine peaks reported sighting a massive Frostpeak Stone Guardian.',
        questTip: 'Visit the Downtown Civic Office nearby if you want to earn extra Z-Coins.',
        shirtHex: '#334155',
        pantsHex: '#0F172A',
        skinHex: '#E8BEAC',
        hairHex: '#78350F',
        accentHex: '#38BDF8',
        workSpot: [-14, 14],
        marketSpot: [-15, -18],
        homeSpot: [-16, 4],
        walkRadius: 6.5,
        favoriteGift: 'crystal',
        sells: ['stone'],
        buys: ['iron'],
      },
      {
        id: 'ped-downtown-artist',
        name: 'Mateo Rivera',
        profession: 'musician',
        roleTitle: 'Plaza Street Artist',
        settlement: 'Downtown Zynora',
        personality: 'Warm creative spirit',
        greeting: 'Love the skyline light today! Folks gather around the Downtown Fountain all afternoon.',
        directionsHint: 'The Sports Stadium is just northeast of the Galleria Mall plaza.',
        creatureLore: 'Travelers from Aethelgard describe shimmering Arcane Crystal Beasts in the western highlands.',
        questTip: 'Take a photo from the Fountain Plaza at golden hour—the reflections look amazing.',
        shirtHex: '#F97316',
        pantsHex: '#1E3A8A',
        skinHex: '#C68642',
        hairHex: '#1C1917',
        accentHex: '#FDE047',
        workSpot: [14, 10],
        marketSpot: [16, -12],
        homeSpot: [14, 16],
        walkRadius: 5.5,
        favoriteGift: 'berries',
        sells: ['berries'],
        buys: ['wood'],
      },
      {
        id: 'ped-mall-shopper',
        name: 'Sofia Alverez',
        profession: 'merchant',
        roleTitle: 'Galleria Mall Shopper',
        settlement: 'Zynora Galleria',
        personality: 'Enthusiastic trend-hunter',
        greeting: 'Have you seen the new WonderBox Toys shop upstairs in Galleria Mall? The display shelves are adorable!',
        directionsHint: 'Take the golden staircase inside the Galleria atrium to reach the second-floor mezzanine.',
        creatureLore: 'Spelunkers say glowing Cavern Luminas light up the underground quarry caves to the southwest.',
        questTip: 'Every storefront on the Galleria promenade has unique goods and gear.',
        shirtHex: '#EC4899',
        pantsHex: '#312E81',
        skinHex: '#D8A47F',
        hairHex: '#3B2314',
        accentHex: '#F9A8D4',
        workSpot: [128, 36],
        marketSpot: [132, 16],
        homeSpot: [126, 28],
        walkRadius: 5.5,
        favoriteGift: 'gold',
        sells: ['cookedMeal'],
        buys: ['crystal'],
      },
      {
        id: 'ped-mall-toykeeper',
        name: 'Maya Chen',
        profession: 'grocer',
        roleTitle: 'WonderBox Toys Manager',
        settlement: 'Zynora Galleria',
        personality: 'Playful and welcoming',
        greeting: 'Welcome to WonderBox Toys! Step upstairs to our 2nd-floor mezzanine for plush companions and tabletop kits.',
        directionsHint: 'Galleria Mall is right across the plaza—head through the grand glass entrance.',
        creatureLore: 'Our best-selling wooden figurine is modeled after the Moss Guardian of Emerald Wilds!',
        questTip: 'Interact with the WonderBox Toys counter inside Galleria Mall to browse our catalog.',
        shirtHex: '#F59E0B',
        pantsHex: '#1E40AF',
        skinHex: '#F1C7A3',
        hairHex: '#111827',
        accentHex: '#EF4444',
        workSpot: [138, 42],
        marketSpot: [134, 34],
        homeSpot: [140, 46],
        walkRadius: 4.5,
        favoriteGift: 'wood',
        sells: ['berries'],
        buys: ['wood'],
      },
      {
        id: 'ped-hearth-villager-1',
        name: 'Nora Greenfield',
        profession: 'farmer',
        roleTitle: 'Hearthstone Herbalist',
        settlement: 'Hearthstone Village',
        personality: 'Kindhearted countryside neighbor',
        greeting: 'Welcome to Hearthstone Village Square! Fresh berries and herbs are laid out at the market stalls.',
        directionsHint: 'Follow the warm lantern road west to return to Willowbrook or Downtown Zynora.',
        creatureLore: 'Wild creatures never cross our village lanterns—they prefer the quiet deep woods and caves.',
        questTip: 'You can switch between City and Village starting locations anytime from the Pause Menu!',
        shirtHex: '#16A34A',
        pantsHex: '#78350F',
        skinHex: '#F3D0B5',
        hairHex: '#92400E',
        accentHex: '#FDE68A',
        workSpot: [358, 92],
        marketSpot: [364, 96],
        homeSpot: [352, 98],
        walkRadius: 5.5,
        favoriteGift: 'berries',
        sells: ['berries', 'wheat'],
        buys: ['wood'],
      },
      {
        id: 'ped-hearth-villager-2',
        name: 'Owen Miller',
        profession: 'carpenter',
        roleTitle: 'Hearthstone Timberwright',
        settlement: 'Hearthstone Village',
        personality: 'Steady village craftsman',
        greeting: 'Fine day in Hearthstone! Our tavern hearth is always lit and the produce square is thriving.',
        directionsHint: 'The meadow stallion grazes just west of the village square if you want a scenic ride.',
        creatureLore: 'Out past the western timberline, old Moss Guardians watch over the giant pines.',
        questTip: 'Step inside Hearthstone Tavern just north of the square to warm up and rest.',
        shirtHex: '#B45309',
        pantsHex: '#334155',
        skinHex: '#E0AC69',
        hairHex: '#451A03',
        accentHex: '#D97706',
        workSpot: [380, 94],
        marketSpot: [374, 102],
        homeSpot: [384, 98],
        walkRadius: 5.5,
        favoriteGift: 'wood',
        sells: ['wood', 'stone'],
        buys: ['iron'],
      },
    ];

    for (const spec of pedestrians) {
      const built = buildCitizenNpcMesh(spec);
      const sx = spec.workSpot[0];
      const sz = spec.workSpot[1];
      const y = Math.max(0.2, sampleContinuousHeight(sx, sz));
      built.group.position.set(sx, y, sz);
      this.group.add(built.group);
      this.npcs.push({
        id: spec.id,
        name: spec.name,
        role: spec.roleTitle,
        greeting: spec.greeting,
        citizenSpec: spec,
        activity: 'socializing',
        statusText: `Strolling in ${spec.settlement}`,
        mesh: built.group,
        legs: built.legs,
        arms: built.arms,
        homeX: sx,
        homeZ: sz,
        x: sx,
        y,
        z: sz,
        yaw: 0,
        phase: Math.random() * Math.PI * 2,
        walkRadius: spec.walkRadius,
      });
    }
  }

  private seedHabitatCreatures(): void {
    // 5 Original Zynora Monsters seeded strictly in natural wilderness habitats (NEVER inside cities or malls!)
    const habitatSpawns: Array<{ species: MonsterSpeciesId; x: number; z: number }> = [
      { species: 'forest-guardian', x: -355, z: -24 }, // Emerald Wilds Forest
      { species: 'shadow-stalker', x: -435, z: 36 }, // Deep Forest Clearing
      { species: 'frost-colossus', x: 34, z: -392 }, // Frostpeak Alpine Mountains
      { species: 'crystal-beast', x: -658, z: -486 }, // Aethelgard Arcane Kingdom
      { species: 'crystal-crawler', x: -190, z: 196 }, // Willowbrook Quarry Cave
    ];

    for (const h of habitatSpawns) {
      const biome = classifyBiomeAt(h.x, h.z);
      if (biome === 'downtown-city' || biome === 'suburbs' || biome === 'village') continue;
      const sy = Math.max(0.2, sampleContinuousHeight(h.x, h.z));
      this.spawnMonster(h.species, h.x, sy, h.z, true);
    }
  }

  public setDiscoveredCreatureSpecies(ids: string[]): void {
    for (const id of ids) {
      if (id in MONSTER_SPECS) {
        this.discoveredMonsterSpecies.add(id as MonsterSpeciesId);
      }
    }
  }

  public checkCreatureDiscovery(playerPos: THREE.Vector3): CreatureDiscoveryInfo | null {
    for (let i = 0; i < this.monsters.length; i++) {
      const m = this.monsters[i];
      if (this.discoveredMonsterSpecies.has(m.species)) continue;
      const dist = Math.hypot(m.x - playerPos.x, m.z - playerPos.z);
      if (dist <= 26) {
        this.discoveredMonsterSpecies.add(m.species);
        const spec = MONSTER_SPECS[m.species];
        return {
          species: m.species,
          name: spec.name,
          habitat: spec.habitat,
          lore: spec.lore,
          xp: spec.discoveryXp,
        };
      }
    }
    return null;
  }

  private seedElementalDragons(): void {
    const specs: Array<{
      id: string;
      name: string;
      element: 'fire' | 'frost' | 'nature';
      cx: number;
      cz: number;
      radius: number;
      alt: number;
      speed: number;
    }> = [
      {
        id: 'dragon-ember',
        name: 'Ignis — Volcanic Ember Dragon',
        element: 'fire',
        cx: -460,
        cz: -460,
        radius: 82,
        alt: 58,
        speed: 0.19,
      },
      {
        id: 'dragon-frost',
        name: 'Glaciera — Polar Frost Dragon',
        element: 'frost',
        cx: -70,
        cz: -680,
        radius: 88,
        alt: 54,
        speed: 0.16,
      },
      {
        id: 'dragon-sylvan',
        name: 'Aurelia — Sylvan Emerald Dragon',
        element: 'nature',
        cx: -660,
        cz: -470,
        radius: 76,
        alt: 46,
        speed: 0.21,
      },
      {
        id: 'dragon-solaris',
        name: 'Solaris — Royal Citadel Sky Dragon',
        element: 'fire',
        cx: 164,
        cz: 78,
        radius: 56,
        alt: 54,
        speed: 0.22,
      },
    ];

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const built = buildElementalDragonMesh(s.element);
      const x = s.cx + Math.cos(i * 2.1) * s.radius;
      const z = s.cz + Math.sin(i * 2.1) * s.radius;
      const y = Math.max(24, sampleContinuousHeight(x, z) + s.alt);
      built.group.position.set(x, y, z);
      this.group.add(built.group);
      this.dragons.push({
        id: s.id,
        name: s.name,
        element: s.element,
        mesh: built.group,
        leftWingInner: built.leftWingInner,
        rightWingInner: built.rightWingInner,
        leftWingOuter: built.leftWingOuter,
        rightWingOuter: built.rightWingOuter,
        tailSegs: built.tailSegs,
        centerX: s.cx,
        centerZ: s.cz,
        orbitRadius: s.radius,
        baseAltitude: s.alt,
        angle: i * 2.1,
        angularSpeed: s.speed,
        x,
        y,
        z,
        yaw: 0,
      });
    }
  }

  private seedAmbientLife(isSoftwareGl: boolean): void {
    const butterflyColors = ['#F472B6', '#FACC15', '#38BDF8', '#FB923C', '#C084FC'];
    const butterflyCount = isSoftwareGl ? 6 : 12;
    const beeCount = isSoftwareGl ? 4 : 7;
    const fireflyCount = isSoftwareGl ? 8 : 16;
    const birdCount = isSoftwareGl ? 4 : 8;

    const wingGeo = new THREE.PlaneGeometry(0.18, 0.14);
    const beeGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const beeMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.45 });
    const fireflyGeo = new THREE.SphereGeometry(0.06, 6, 6);
    const fireflyMat = new THREE.MeshBasicMaterial({ color: '#D9F99D' });
    const birdWingGeo = new THREE.BoxGeometry(0.62, 0.03, 0.22);
    const birdMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 });

    for (let i = 0; i < butterflyCount; i++) {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: butterflyColors[i % butterflyColors.length],
        side: THREE.DoubleSide,
      });
      const lw = new THREE.Mesh(wingGeo, mat);
      lw.position.x = -0.09;
      const rw = new THREE.Mesh(wingGeo, mat);
      rw.position.x = 0.09;
      g.add(lw, rw);
      this.group.add(g);
      this.ambientLife.push({
        kind: 'butterfly',
        mesh: g,
        wings: [lw, rw],
        angle: (i / butterflyCount) * Math.PI * 2,
        radius: 6 + (i % 5) * 4.5,
        heightOffset: 1.1 + (i % 4) * 0.55,
        speed: 0.45 + (i % 3) * 0.18,
        phase: i * 1.37,
      });
    }

    for (let i = 0; i < beeCount; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(beeGeo, beeMat);
      body.scale.set(0.8, 0.8, 1.4);
      g.add(body);
      this.group.add(g);
      this.ambientLife.push({
        kind: 'bee',
        mesh: g,
        angle: (i / beeCount) * Math.PI * 2,
        radius: 5 + (i % 4) * 3.5,
        heightOffset: 0.9 + (i % 3) * 0.45,
        speed: 0.95 + (i % 3) * 0.25,
        phase: i * 2.1,
      });
    }

    for (let i = 0; i < fireflyCount; i++) {
      const g = new THREE.Group();
      const orb = new THREE.Mesh(fireflyGeo, fireflyMat);
      g.add(orb);
      g.visible = false;
      this.group.add(g);
      this.ambientLife.push({
        kind: 'firefly',
        mesh: g,
        angle: (i / fireflyCount) * Math.PI * 2,
        radius: 4.5 + (i % 6) * 4.8,
        heightOffset: 1.0 + (i % 5) * 0.65,
        speed: 0.28 + (i % 4) * 0.11,
        phase: i * 1.9,
      });
    }

    for (let i = 0; i < birdCount; i++) {
      const g = new THREE.Group();
      const lw = new THREE.Mesh(birdWingGeo, birdMat);
      lw.position.x = -0.32;
      const rw = new THREE.Mesh(birdWingGeo, birdMat);
      rw.position.x = 0.32;
      g.add(lw, rw);
      this.group.add(g);
      this.ambientLife.push({
        kind: 'sky-bird',
        mesh: g,
        wings: [lw, rw],
        angle: (i / birdCount) * Math.PI * 2,
        radius: 26 + (i % 4) * 14,
        heightOffset: 24 + (i % 4) * 7,
        speed: 0.24 + (i % 3) * 0.06,
        phase: i * 1.6,
      });
    }
  }

  public getActiveMount(): RideableMountEntity | null {
    return this.activeMount;
  }

  public findNearestMount(x: number, z: number, maxDist = 4.6): RideableMountEntity | null {
    let best: RideableMountEntity | null = null;
    let bestD = maxDist;
    for (const m of this.mounts) {
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  public mountEntity(mount: RideableMountEntity): void {
    mount.tamed = true;
    this.activeMount = mount;
  }

  public dismount(): { x: number; y: number; z: number } | null {
    if (!this.activeMount) return null;
    const m = this.activeMount;
    m.speed = 0;
    const candidates: [number, number][] = [
      [m.x - Math.cos(m.yaw) * 1.9, m.z + Math.sin(m.yaw) * 1.9],
      [m.x + Math.cos(m.yaw) * 1.9, m.z - Math.sin(m.yaw) * 1.9],
      [m.x - Math.sin(m.yaw) * 2.2, m.z - Math.cos(m.yaw) * 2.2],
      [m.x, m.z],
    ];
    let dx = candidates[0][0];
    let dz = candidates[0][1];
    let dy = sampleContinuousHeight(dx, dz);
    for (let i = 0; i < candidates.length; i++) {
      const h = sampleContinuousHeight(candidates[i][0], candidates[i][1]);
      if (h >= 0.25) {
        dx = candidates[i][0];
        dz = candidates[i][1];
        dy = h;
        break;
      }
    }
    this.activeMount = null;
    return { x: dx, y: Math.max(0.1, dy), z: dz };
  }

  public getOwnedMountIds(): string[] {
    return this.mounts.filter((m) => m.tamed).map((m) => m.id);
  }

  public setOwnedMountIds(ids: string[]): void {
    const set = new Set(ids);
    for (const m of this.mounts) {
      if (set.has(m.id)) m.tamed = true;
    }
  }

  public syncHorseBonds(bonds: Record<string, HorseBondState>): void {
    for (const m of this.mounts) {
      const b = bonds[m.id];
      if (!b) continue;
      m.bond = b.bond;
      m.maxSpeed = m.baseMaxSpeed + b.speedBonus;
      m.staminaEfficiency = Math.max(0.58, 1 - b.staminaBonus * 0.011);
    }
  }

  public applyHorseCare(mountId: string, bondState: HorseBondState): void {
    const m = this.mounts.find((entry) => entry.id === mountId);
    if (!m) return;
    m.tamed = true;
    m.bond = bondState.bond;
    m.maxSpeed = m.baseMaxSpeed + bondState.speedBonus;
    m.staminaEfficiency = Math.max(0.58, 1 - bondState.staminaBonus * 0.011);
    m.stamina = 100;
  }

  public updateActiveMount(
    dt: number,
    elapsed: number,
    keys: Set<string>,
    joy: { x: number; y: number },
    mobileSprint: boolean
  ): { pos: THREE.Vector3; yaw: number; speedKmh: number; seatHeight: number; name: string; bond: number } | null {
    const m = this.activeMount;
    if (!m) return null;

    let fwd = 0;
    let turn = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 0.55;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) turn += 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) turn -= 1;
    fwd -= joy.y;
    turn -= joy.x;

    const sprinting = (keys.has('ShiftLeft') || keys.has('ShiftRight') || mobileSprint) && m.stamina > 8;
    if (sprinting && Math.abs(fwd) > 0.1) {
      m.stamina = Math.max(0, m.stamina - 14 * m.staminaEfficiency * dt);
    } else {
      m.stamina = Math.min(100, m.stamina + 18 * dt);
    }

    const targetSpd = fwd * (sprinting ? m.maxSpeed : m.maxSpeed * 0.62);
    m.speed = THREE.MathUtils.damp(m.speed, targetSpd, 7.5, dt);
    m.yaw += turn * 2.15 * dt;

    const nextX = THREE.MathUtils.clamp(m.x + Math.sin(m.yaw) * m.speed * dt, -1140, 1140);
    const nextZ = THREE.MathUtils.clamp(m.z + Math.cos(m.yaw) * m.speed * dt, -1140, 1140);
    const nextY = sampleContinuousHeight(nextX, nextZ);

    // Mounts don't swim into deep ocean (except Astral Steed skims above water!)
    if (nextY > -0.6 || m.species === 'astral-steed') {
      m.x = nextX;
      m.z = nextZ;
      m.y = Math.max(WATER_LEVEL + 0.05, nextY);
    } else {
      m.speed *= 0.4;
    }

    const gallop = Math.abs(m.speed) > 0.6 ? Math.sin(elapsed * (sprinting ? 14 : 9)) : 0;
    m.mesh.position.set(m.x, m.y + Math.abs(gallop) * 0.14, m.z);
    m.mesh.rotation.y = m.yaw;
    for (let i = 0; i < m.legs.length; i++) {
      m.legs[i].rotation.x = gallop * (i % 2 === 0 ? 0.68 : -0.68);
    }

    return {
      pos: m.mesh.position,
      yaw: m.yaw,
      speedKmh: Math.round(Math.abs(m.speed) * 3.6),
      seatHeight: m.seatHeight,
      name: m.name,
      bond: m.bond,
    };
  }

  public findNearestNpc(x: number, z: number, maxDist = 4.2): RoamingNpcEntity | null {
    let best: RoamingNpcEntity | null = null;
    let bestD = maxDist;
    for (const n of this.npcs) {
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  /**
   * Player melee/ranged attack against nearest monster within weapon reach & forward cone.
   */
  public attackNearestMonster(
    playerPos: THREE.Vector3,
    yaw: number,
    damage: number,
    range: number
  ): {
    hit: boolean;
    monsterName?: string;
    defeated?: boolean;
    targetPos?: THREE.Vector3;
    loot?: Partial<Record<SurvivalResourceId, number>>;
    xpReward?: number;
  } {
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);
    let bestIdx = -1;
    let bestScore = range + 1;

    for (let i = 0; i < this.monsters.length; i++) {
      const m = this.monsters[i];
      const dx = m.x - playerPos.x;
      const dz = m.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      const dot = dist > 0.1 ? (dx * dirX + dz * dirZ) / dist : 1;
      if (dot < 0.15 && dist > 2.2) continue;
      if (dist < bestScore) {
        bestScore = dist;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) return { hit: false };
    const m = this.monsters[bestIdx];
    m.hp -= damage;
    m.hitFlash = 0.22;
    const targetPos = new THREE.Vector3(m.x, m.y + 1.2, m.z);

    if (m.hp <= 0) {
      this.group.remove(m.mesh);
      this.monsters.splice(bestIdx, 1);
      return {
        hit: true,
        monsterName: m.name,
        defeated: true,
        targetPos,
        loot: m.loot,
        xpReward: m.xpReward,
      };
    }

    return {
      hit: true,
      monsterName: m.name,
      defeated: false,
      targetPos,
    };
  }

  /**
   * Area-of-effect elemental magic hit (Ember Bolt splash / Frost Nova wave).
   */
  public applyMagicAreaDamage(
    center: THREE.Vector3,
    radius: number,
    damage: number,
    slowSec = 0
  ): {
    hitCount: number;
    defeatedNames: string[];
    loot: Partial<Record<SurvivalResourceId, number>>;
    xpReward: number;
  } {
    let hitCount = 0;
    const defeatedNames: string[] = [];
    const loot: Partial<Record<SurvivalResourceId, number>> = {};
    let xpReward = 0;

    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      const dist = Math.hypot(m.x - center.x, m.z - center.z);
      if (dist > radius) continue;
      hitCount += 1;
      m.hp -= damage;
      m.hitFlash = 0.28;
      if (slowSec > 0) {
        m.slowTimer = Math.max(m.slowTimer, slowSec);
      }
      if (m.hp <= 0) {
        defeatedNames.push(m.name);
        xpReward += m.xpReward;
        for (const [k, v] of Object.entries(m.loot)) {
          const rk = k as SurvivalResourceId;
          loot[rk] = (loot[rk] ?? 0) + (v ?? 0);
        }
        this.group.remove(m.mesh);
        this.monsters.splice(i, 1);
      }
    }

    return { hitCount, defeatedNames, loot, xpReward };
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerSpeed: number,
    isNight: boolean,
    inShelter: boolean,
    worldHour = 12,
    weather: FoundationWeatherId = 'sunny',
    season: WorldSeasonId = 'spring',
    avoidBoxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = []
  ): { playerDamageTaken: number; attackerName: string | null; footballGoal: boolean } {
    let playerDamageTaken = 0;
    let attackerName: string | null = null;
    const isHarshWeather = weather === 'stormy' || weather === 'sandstorm' || weather === 'rainy';

    const hitsAvoidBox = (x: number, z: number, pad = 0.55): boolean => {
      for (let b = 0; b < avoidBoxes.length; b++) {
        const box = avoidBoxes[b];
        if (x >= box.minX - pad && x <= box.maxX + pad && z >= box.minZ - pad && z <= box.maxZ + pad) {
          return true;
        }
      }
      return false;
    };

    // 1. Dynamic Biome Wildlife & Monster Population Maintenance
    this.spawnCooldown -= dt;
    if (this.spawnCooldown <= 0) {
      this.spawnCooldown = 1.6;
      this.maintainLocalEcosystem(playerPos);
    }

    // 2. Update Wildlife & Domestic Neighborhood Pets
    for (let i = this.wildlife.length - 1; i >= 0; i--) {
      const w = this.wildlife[i];
      const dxP = w.x - playerPos.x;
      const dzP = w.z - playerPos.z;
      const distP = Math.hypot(dxP, dzP);

      if (distP > 145 && !w.domestic) {
        this.group.remove(w.mesh);
        this.wildlife.splice(i, 1);
        continue;
      }
      if (distP > 85) {
        w.mesh.visible = false;
        continue;
      }
      w.mesh.visible = true;

      w.stateTimer -= dt;
      if (w.domestic && (w.species === 'dog' || w.species === 'cat')) {
        // Domestic neighborhood pets greet the player warmly instead of fleeing
        if (distP < 8.5 && distP > 2.1 && w.species === 'dog' && !isHarshWeather) {
          w.state = 'greet';
          w.yaw = Math.atan2(playerPos.x - w.x, playerPos.z - w.z);
        } else if (distP <= 2.3) {
          w.state = 'rest';
          w.yaw = Math.atan2(playerPos.x - w.x, playerPos.z - w.z);
        } else if (w.stateTimer <= 0) {
          if (isNight || isHarshWeather || Math.random() < 0.45) {
            w.state = 'rest';
            w.stateTimer = 4 + Math.random() * 4;
          } else {
            w.state = 'roam';
            w.stateTimer = 2.5 + Math.random() * 3.5;
            w.yaw = Math.atan2(w.homeX - w.x, w.homeZ - w.z) + (Math.random() - 0.5) * 1.9;
          }
        }
      } else if (!w.aquatic && !w.flying && !w.domestic && distP < 11 && playerSpeed > 5.5 && w.species !== 'bear' && w.species !== 'polar-bear') {
        w.state = 'flee';
        w.stateTimer = 3.2;
        w.yaw = Math.atan2(dxP, dzP);
      } else if (w.stateTimer <= 0) {
        if ((isNight || isHarshWeather) && !w.aquatic && !w.flying && Math.random() < (isHarshWeather ? 0.68 : 0.48)) {
          w.state = 'rest';
          w.stateTimer = 5 + Math.random() * 5;
        } else if (Math.random() < 0.55) {
          w.state = 'roam';
          w.stateTimer = 3 + Math.random() * 4;
          w.yaw = Math.atan2(w.homeX - w.x, w.homeZ - w.z) + (Math.random() - 0.5) * 2.2;
        } else {
          w.state = 'graze';
          w.stateTimer = 2.5 + Math.random() * 3.5;
        }
      }

      const spd =
        w.state === 'flee'
          ? 6.8
          : w.state === 'greet'
            ? 3.1
            : w.state === 'roam'
              ? w.flying
                ? 5.5
                : w.species === 'chicken'
                  ? 1.35
                  : 2.1
              : 0;
      if (spd > 0.05) {
        const nx = w.x + Math.sin(w.yaw) * spd * dt;
        const nz = w.z + Math.cos(w.yaw) * spd * dt;
        const ny = sampleContinuousHeight(nx, nz);
        if (w.aquatic) {
          if (ny < -1.1) {
            w.x = nx;
            w.z = nz;
            w.y = Math.max(ny + 0.6, WATER_LEVEL - 1.4);
          } else {
            w.yaw += 1.6;
          }
        } else if (w.flying) {
          w.x = nx;
          w.z = nz;
          const stormAltOffset = isHarshWeather ? 2.4 : 5.5;
          w.y = Math.max(WATER_LEVEL + 3.2, ny + stormAltOffset + Math.sin(elapsed * 2 + i) * 1.4);
        } else if (ny > 0.15 && !hitsAvoidBox(nx, nz, 0.45)) {
          w.x = nx;
          w.z = nz;
          w.y = ny;
        } else {
          w.yaw += 1.8;
        }
      }

      w.mesh.position.set(w.x, w.y, w.z);
      w.mesh.rotation.y = w.yaw;
      w.mesh.scale.y = w.state === 'rest' && !w.aquatic && !w.flying ? 0.84 : 1.0;
      const stride = spd > 0.1 ? Math.sin(elapsed * (w.state === 'flee' ? 13 : 6.5) + i) * 0.55 : 0;
      for (let l = 0; l < w.legs.length; l++) {
        w.legs[l].rotation.x = l % 2 === 0 ? stride : -stride;
      }
      if (w.tail) {
        const wagFreq = w.species === 'dog' && (w.state === 'greet' || distP < 6) ? 14 : 3.2;
        const wagAmp = w.species === 'dog' && (w.state === 'greet' || distP < 6) ? 0.52 : 0.16;
        w.tail.rotation.y = Math.sin(elapsed * wagFreq + i) * wagAmp;
      }
      if (w.wings && w.wings.length >= 2) {
        const flap = Math.sin(elapsed * 12 + i) * 0.65;
        w.wings[0].rotation.z = flap;
        w.wings[1].rotation.z = -flap;
      }
    }

    // 3. Update Original Zynora Monsters
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      const dxP = playerPos.x - m.x;
      const dzP = playerPos.z - m.z;
      const distP = Math.hypot(dxP, dzP);

      if (distP > 165 && !m.fixedHabitat) {
        this.group.remove(m.mesh);
        this.monsters.splice(i, 1);
        continue;
      }
      if (distP > 115 && m.fixedHabitat) {
        m.mesh.visible = false;
        continue;
      }
      if (distP > 115) {
        m.mesh.visible = false;
        continue;
      }
      m.mesh.visible = true;

      if (m.attackCooldown > 0) m.attackCooldown -= dt;
      if (m.slowTimer > 0) m.slowTimer = Math.max(0, m.slowTimer - dt);
      if (m.hitFlash > 0) {
        m.hitFlash -= dt;
        const pulse = 1 + m.hitFlash * 0.6;
        m.mesh.scale.setScalar(pulse);
      } else {
        m.mesh.scale.setScalar(1);
      }

      const slowMul = m.slowTimer > 0 ? 0.35 : 1.0;
      const aggroRange = m.temperament === 'hostile' ? 22 : m.temperament === 'territorial' ? 14 : 9;
      const chasing = !inShelter && distP < aggroRange && distP > 2.2;

      if (chasing) {
        m.yaw = Math.atan2(dxP, dzP);
        const moveSpd = (m.flying ? 6.2 : 4.2) * slowMul;
        const nx = m.x + Math.sin(m.yaw) * moveSpd * dt;
        const nz = m.z + Math.cos(m.yaw) * moveSpd * dt;
        const ny = sampleContinuousHeight(nx, nz);
        if (m.flying || ny > 0.0) {
          m.x = nx;
          m.z = nz;
          m.y = m.flying ? Math.max(ny + 3.2, WATER_LEVEL + 3.5) : ny;
        }
      } else if (!inShelter && distP <= 2.4 && m.attackCooldown <= 0 && !this.activeMount) {
        // Monster melee strike
        m.attackCooldown = m.slowTimer > 0 ? 2.7 : 1.9;
        playerDamageTaken += m.attackDamage;
        attackerName = m.name;
      } else {
        // Patrol near territory
        const patrolAngle = elapsed * 0.45 + i * 1.7;
        const tx = m.homeX + Math.cos(patrolAngle) * 10;
        const tz = m.homeZ + Math.sin(patrolAngle) * 10;
        const dx = tx - m.x;
        const dz = tz - m.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.6) {
          m.yaw = Math.atan2(dx, dz);
          m.x += (dx / d) * 2.2 * slowMul * dt;
          m.z += (dz / d) * 2.2 * slowMul * dt;
          const ny = sampleContinuousHeight(m.x, m.z);
          m.y = m.flying ? Math.max(ny + 4.5 + Math.sin(elapsed * 2 + i) * 0.8, 5) : Math.max(0.1, ny);
        }
      }

      m.mesh.position.set(m.x, m.y, m.z);
      m.mesh.rotation.y = m.yaw;
      for (let l = 0; l < m.limbs.length; l++) {
        if (m.species === 'aether-sky-drake') {
          m.limbs[l].rotation.z = (l === 0 ? 1 : -1) * Math.sin(elapsed * 5.5 + i) * 0.45;
        } else if (m.species === 'sand-wyrm') {
          m.limbs[l].position.x = Math.sin(elapsed * 5 - l * 0.8) * 0.45;
        } else {
          m.limbs[l].rotation.x = Math.sin(elapsed * 5.2 + l * 1.5) * 0.35;
        }
      }
    }

    // 4. Update 19 Schedule- & Weather-Driven Living Citizens (wall avoidance + personal-space separation + profession gestures)
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      const sched = resolveCitizenSchedule(n.citizenSpec, worldHour, weather);
      n.activity = sched.activity;
      n.statusText = sched.statusText;

      const distP = Math.hypot(playerPos.x - n.x, playerPos.z - n.z);
      if (distP > 95) {
        n.mesh.visible = false;
        continue;
      }
      n.mesh.visible = true;
      if (distP < 4.6) {
        // Pause, face player politely & give subtle friendly greeting gesture
        n.yaw = Math.atan2(playerPos.x - n.x, playerPos.z - n.z);
        n.legs[0].rotation.x = 0;
        n.legs[1].rotation.x = 0;
        if (n.arms[0]) n.arms[0].rotation.x = -0.15;
        if (n.arms[1]) n.arms[1].rotation.x = -0.55 + Math.sin(elapsed * 4.5 + i) * 0.28;
      } else {
        const wanderScale = sched.activity === 'sheltering' || sched.activity === 'resting' ? 0.16 : 0.52;
        const t = elapsed * 0.24 + n.phase;
        let tx = sched.targetX + Math.cos(t) * n.walkRadius * wanderScale;
        let tz = sched.targetZ + Math.sin(t * 0.72) * n.walkRadius * wanderScale;

        // Soft personal-space repulsion from nearby NPCs so crowds feel natural
        for (let j = 0; j < this.npcs.length; j++) {
          if (i === j) continue;
          const o = this.npcs[j];
          const sdx = n.x - o.x;
          const sdz = n.z - o.z;
          const sd = Math.hypot(sdx, sdz);
          if (sd > 0.01 && sd < 1.55) {
            const push = (1.55 - sd) * 1.4;
            tx += (sdx / sd) * push;
            tz += (sdz / sd) * push;
          }
        }

        const dx = tx - n.x;
        const dz = tz - n.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.35) {
          const walkSpeed =
            sched.activity === 'sheltering'
              ? 2.45
              : n.citizenSpec.profession === 'courier'
                ? 2.25
                : 1.55;
          const candX = n.x + (dx / d) * walkSpeed * dt;
          const candZ = n.z + (dz / d) * walkSpeed * dt;
          const candY = sampleContinuousHeight(candX, candZ);
          // Avoid walking into water, steep cliffs, or building walls
          if (candY > 0.25 && Math.abs(candY - n.y) < 1.2 && !hitsAvoidBox(candX, candZ, 0.55)) {
            n.yaw = Math.atan2(dx, dz);
            n.x = candX;
            n.z = candZ;
            n.y = candY;
            const step = Math.sin(elapsed * 5.6 + i) * 0.45;
            n.legs[0].rotation.x = step;
            n.legs[1].rotation.x = -step;
            if (n.arms[0]) n.arms[0].rotation.x = -step * 0.6;
            if (n.arms[1]) n.arms[1].rotation.x = step * 0.6;
          } else {
            n.phase += 0.9;
            n.legs[0].rotation.x = 0;
            n.legs[1].rotation.x = 0;
          }
        } else {
          n.legs[0].rotation.x = 0;
          n.legs[1].rotation.x = 0;
          // Expressive idle profession animations (hammering, strumming guitar, farming, serving)
          if (n.citizenSpec.profession === 'blacksmith' || n.citizenSpec.profession === 'mechanic') {
            if (n.arms[1]) n.arms[1].rotation.x = -0.85 + Math.sin(elapsed * 7.5 + i) * 0.55;
          } else if (n.citizenSpec.profession === 'musician') {
            if (n.arms[0]) n.arms[0].rotation.x = -0.75;
            if (n.arms[1]) n.arms[1].rotation.x = -0.62 + Math.sin(elapsed * 8.2 + i) * 0.26;
          } else if (
            n.citizenSpec.profession === 'farmer' ||
            n.citizenSpec.profession === 'baker' ||
            n.citizenSpec.profession === 'barista' ||
            n.citizenSpec.profession === 'grocer'
          ) {
            if (n.arms[0]) n.arms[0].rotation.x = -0.45 + Math.sin(elapsed * 3.2 + i) * 0.25;
            if (n.arms[1]) n.arms[1].rotation.x = -0.45 + Math.cos(elapsed * 3.2 + i) * 0.25;
          } else {
            if (n.arms[0]) n.arms[0].rotation.x = Math.sin(elapsed * 1.8 + i) * 0.08;
            if (n.arms[1]) n.arms[1].rotation.x = -Math.sin(elapsed * 1.8 + i) * 0.08;
          }
        }
      }
      n.mesh.position.set(n.x, n.y, n.z);
      n.mesh.rotation.y = n.yaw;
    }

    // 4A. Distance-cull idle mounts outside nearby sightline
    for (let i = 0; i < this.mounts.length; i++) {
      const mt = this.mounts[i];
      mt.mesh.visible =
        mt === this.activeMount ||
        Math.hypot(playerPos.x - mt.x, playerPos.z - mt.z) <= 105;
    }

    // 4B. Update 3 Living Elemental Dragons (Soaring, Wing Flapping, Banking & Tail Undulation)
    for (let i = 0; i < this.dragons.length; i++) {
      const dr = this.dragons[i];
      const drDist = Math.hypot(playerPos.x - dr.centerX, playerPos.z - dr.centerZ);
      dr.mesh.visible = drDist <= 340;
      if (!dr.mesh.visible) continue;
      dr.angle += dr.angularSpeed * dt;
      const nx = dr.centerX + Math.cos(dr.angle) * dr.orbitRadius;
      const nz = dr.centerZ + Math.sin(dr.angle * 1.15) * dr.orbitRadius * 0.82;
      const groundH = Math.max(0, sampleContinuousHeight(nx, nz));
      // Occasional swoop lower over peaks, then soar high
      const swoop = Math.sin(elapsed * 0.22 + i * 2.1) * 12;
      const ny = groundH + dr.baseAltitude + swoop;
      const vx = nx - dr.x;
      const vz = nz - dr.z;
      dr.x = nx;
      dr.y = ny;
      dr.z = nz;
      dr.yaw = Math.atan2(vx, vz);
      dr.mesh.position.set(dr.x, dr.y, dr.z);
      dr.mesh.rotation.set(-swoop * 0.012, dr.yaw, Math.sin(dr.angle) * 0.24);

      const flap = Math.sin(elapsed * 2.8 + i * 1.4);
      dr.leftWingInner.rotation.z = flap * 0.42;
      dr.rightWingInner.rotation.z = -flap * 0.42;
      dr.leftWingOuter.rotation.z = Math.sin(elapsed * 2.8 + i * 1.4 - 0.55) * 0.35;
      dr.rightWingOuter.rotation.z = -Math.sin(elapsed * 2.8 + i * 1.4 - 0.55) * 0.35;
      for (let t = 0; t < dr.tailSegs.length; t++) {
        dr.tailSegs[t].position.x = Math.sin(elapsed * 3.4 - t * 0.75 + i) * (0.28 + t * 0.18);
      }
    }

    // 4C. Update Ambient Insects (Butterflies, Bees, Night Fireflies) & Soaring Sky Birds
    const playerBiome = classifyBiomeAt(playerPos.x, playerPos.z);
    const allowButterflies =
      !isNight && !isHarshWeather && season !== 'winter' && playerBiome !== 'polar' && playerBiome !== 'underground-cave';
    const allowFireflies =
      (isNight || worldHour >= 18.5 || worldHour < 5.5) &&
      weather !== 'stormy' &&
      playerBiome !== 'polar' &&
      playerBiome !== 'desert';
    const allowBirds = !isHarshWeather && playerBiome !== 'underground-cave';

    for (let i = 0; i < this.ambientLife.length; i++) {
      const a = this.ambientLife[i];
      if (a.kind === 'butterfly' || a.kind === 'bee') {
        a.mesh.visible = allowButterflies;
        if (!allowButterflies) continue;
        a.angle += a.speed * dt;
        const ax = playerPos.x + Math.cos(a.angle) * a.radius;
        const az = playerPos.z + Math.sin(a.angle * 1.3 + a.phase) * a.radius;
        const ground = Math.max(0.2, sampleContinuousHeight(ax, az));
        const ay = ground + a.heightOffset + Math.sin(elapsed * 3.8 + a.phase) * 0.45;
        a.mesh.position.set(ax, ay, az);
        a.mesh.rotation.y = a.angle + Math.PI * 0.5;
        if (a.wings) {
          const flutter = Math.sin(elapsed * 18 + a.phase) * 0.85;
          a.wings[0].rotation.y = flutter;
          a.wings[1].rotation.y = -flutter;
        }
      } else if (a.kind === 'firefly') {
        a.mesh.visible = allowFireflies;
        if (!allowFireflies) continue;
        a.angle += a.speed * dt;
        const ax = playerPos.x + Math.cos(a.angle + a.phase) * a.radius;
        const az = playerPos.z + Math.sin(a.angle * 0.9 + a.phase) * a.radius;
        const ground = Math.max(0.2, sampleContinuousHeight(ax, az));
        const ay = ground + a.heightOffset + Math.sin(elapsed * 2.1 + a.phase) * 0.55;
        a.mesh.position.set(ax, ay, az);
        const pulse = 0.65 + 0.55 * Math.sin(elapsed * 4.5 + a.phase);
        a.mesh.scale.setScalar(pulse);
      } else {
        a.mesh.visible = allowBirds;
        if (!allowBirds) continue;
        a.angle += a.speed * dt;
        const ax = playerPos.x + Math.cos(a.angle) * a.radius;
        const az = playerPos.z + Math.sin(a.angle) * a.radius;
        const ay = Math.max(18, playerPos.y + a.heightOffset + Math.sin(elapsed * 0.9 + a.phase) * 2.8);
        a.mesh.position.set(ax, ay, az);
        a.mesh.rotation.y = -a.angle;
        if (a.wings) {
          const flap = Math.sin(elapsed * 6.5 + a.phase) * 0.42;
          a.wings[0].rotation.z = flap;
          a.wings[1].rotation.z = -flap;
        }
      }
    }

    // 5. Kickable Stadium Football Physics at (166, -54)
    let footballGoal = false;
    const fDist = Math.hypot(playerPos.x - this.footballPos.x, playerPos.z - this.footballPos.z);
    this.footballMesh.visible = fDist <= 115;
    if (fDist < 1.25 && playerSpeed > 0.6) {
      const kx = (this.footballPos.x - playerPos.x) / Math.max(0.1, fDist);
      const kz = (this.footballPos.z - playerPos.z) / Math.max(0.1, fDist);
      const kickPower = Math.max(7, playerSpeed * 1.65);
      this.footballVel.set(kx * kickPower, 2.2, kz * kickPower);
    }
    if (this.footballVel.lengthSq() > 0.002) {
      this.footballPos.addScaledVector(this.footballVel, dt);
      const gy = sampleContinuousHeight(this.footballPos.x, this.footballPos.z) + 0.28;
      if (this.footballPos.y > gy) {
        this.footballVel.y -= 16 * dt;
      } else {
        this.footballPos.y = gy;
        this.footballVel.y = Math.abs(this.footballVel.y) > 1.2 ? -this.footballVel.y * 0.45 : 0;
        this.footballVel.x *= Math.exp(-2.4 * dt);
        this.footballVel.z *= Math.exp(-2.4 * dt);
      }
      // Keep inside stadium pitch bounds & check goals (Z = -54 +- 17)
      if (Math.abs(this.footballPos.x - 166) < 4.5 && Math.abs(this.footballPos.z - -54) > 16.5) {
        this.footballScore += 1;
        footballGoal = true;
        this.footballPos.set(166, sampleContinuousHeight(166, -54) + 0.28, -54);
        this.footballVel.set(0, 0, 0);
      } else {
        this.footballPos.x = THREE.MathUtils.clamp(this.footballPos.x, 152, 180);
        this.footballPos.z = THREE.MathUtils.clamp(this.footballPos.z, -72, -36);
      }
      this.footballMesh.position.copy(this.footballPos);
      this.footballMesh.rotation.x += this.footballVel.z * dt * 2.5;
      this.footballMesh.rotation.z -= this.footballVel.x * dt * 2.5;
    }

    return { playerDamageTaken, attackerName, footballGoal };
  }

  private maintainLocalEcosystem(playerPos: THREE.Vector3): void {
    const rand = seededRand(Math.floor(playerPos.x * 7 + playerPos.z * 13 + this.uidCounter * 31));

    // Spawn wildlife appropriate for surrounding biome
    if (this.wildlife.length < this.maxWildlife) {
      const angle = rand() * Math.PI * 2;
      const dist = 28 + rand() * 58;
      const sx = THREE.MathUtils.clamp(playerPos.x + Math.cos(angle) * dist, -1120, 1120);
      const sz = THREE.MathUtils.clamp(playerPos.z + Math.sin(angle) * dist, -1120, 1120);
      const sy = sampleContinuousHeight(sx, sz);
      const biome = classifyBiomeAt(sx, sz);

      if (biome !== 'downtown-city') {
        const species = this.pickWildlifeForBiome(biome, sy, rand);
        if (species) {
          this.spawnWildlife(species, sx, sy, sz);
        }
      }
    }

    // Spawn original Zynora monsters outside safe city/suburb/village zones
    if (this.monsters.length < this.maxMonsters) {
      const angle = rand() * Math.PI * 2;
      const dist = 42 + rand() * 62;
      const sx = THREE.MathUtils.clamp(playerPos.x + Math.cos(angle) * dist, -1120, 1120);
      const sz = THREE.MathUtils.clamp(playerPos.z + Math.sin(angle) * dist, -1120, 1120);
      const biome = classifyBiomeAt(sx, sz);
      const sy = sampleContinuousHeight(sx, sz);
      if (sy > 0.25) {
        const mSpecies = this.pickMonsterForBiome(biome, rand);
        if (mSpecies) {
          this.spawnMonster(mSpecies, sx, sy, sz);
        }
      }
    }
  }

  private pickWildlifeForBiome(biome: ContinuousBiomeId, y: number, rand: () => number): WildlifeSpeciesId | null {
    if (y < -1.1) return rand() < 0.72 ? 'fish' : 'turtle';
    if (biome === 'dense-forest') {
      const pool: WildlifeSpeciesId[] = ['deer', 'fox', 'rabbit', 'wolf', 'bear'];
      return pool[Math.floor(rand() * pool.length)];
    }
    if (biome === 'grasslands' || biome === 'village' || biome === 'suburbs') {
      const pool: WildlifeSpeciesId[] = ['deer', 'cow', 'sheep', 'rabbit'];
      return pool[Math.floor(rand() * pool.length)];
    }
    if (biome === 'desert') {
      const pool: WildlifeSpeciesId[] = ['camel', 'fox', 'scorpion'];
      return pool[Math.floor(rand() * pool.length)];
    }
    if (biome === 'polar' || biome === 'mountains') {
      const pool: WildlifeSpeciesId[] = ['polar-bear', 'arctic-fox', 'penguin'];
      return pool[Math.floor(rand() * pool.length)];
    }
    if (biome === 'tropical-island' || biome === 'ocean-coast') {
      return rand() < 0.55 ? 'parrot' : 'turtle';
    }
    if (biome === 'fantasy-kingdom') {
      return rand() < 0.6 ? 'deer' : 'fox';
    }
    return null;
  }

  private pickMonsterForBiome(biome: ContinuousBiomeId, rand: () => number): MonsterSpeciesId | null {
    // Monsters strictly belong in natural wilderness habitats — NEVER in cities, suburbs, or villages!
    if (biome === 'downtown-city' || biome === 'suburbs' || biome === 'village') return null;
    if (biome === 'dense-forest') return rand() < 0.6 ? 'forest-guardian' : 'shadow-stalker';
    if (biome === 'desert') return 'sand-wyrm';
    if (biome === 'polar' || biome === 'mountains') return 'frost-colossus';
    if (biome === 'underground-cave') return 'crystal-crawler';
    if (biome === 'fantasy-kingdom') return rand() < 0.55 ? 'crystal-beast' : 'aether-sky-drake';
    if (biome === 'volcanic') return rand() < 0.5 ? 'shadow-stalker' : 'aether-sky-drake';
    return null;
  }

  private spawnWildlife(species: WildlifeSpeciesId, x: number, y: number, z: number): void {
    let built: { group: THREE.Group; legs: THREE.Object3D[]; wings?: THREE.Object3D[]; tail?: THREE.Object3D };
    let aquatic = false;
    let flying = false;
    let domestic = false;
    let name = species.replace('-', ' ');

    if (
      species === 'penguin' ||
      species === 'parrot' ||
      species === 'fish' ||
      species === 'turtle' ||
      species === 'scorpion' ||
      species === 'chicken'
    ) {
      built = buildPenguinOrBirdMesh(species);
      aquatic = species === 'fish' || (species === 'turtle' && y < -0.5);
      flying = species === 'parrot';
      if (species === 'chicken') {
        domestic = true;
        name = 'Willowbrook Hen';
      }
    } else if (species === 'dog') {
      built = buildQuadrupedMesh('#D99B52', '#B4692C', 0.62, { ears: true, collarHex: '#EF4444' });
      domestic = true;
      name = 'Willowbrook Golden Dog';
    } else if (species === 'cat') {
      built = buildQuadrupedMesh('#F5F5F4', '#D97706', 0.44, { ears: true, collarHex: '#38BDF8', uprightTail: true });
      domestic = true;
      name = 'Café Lumière Cat';
    } else if (species === 'deer') {
      built = buildQuadrupedMesh('#9C6B43', '#6B4423', 1.05, { antlers: true, longNeck: true });
      name = 'Woodland Deer';
    } else if (species === 'fox') {
      built = buildQuadrupedMesh('#EA580C', '#FFF7ED', 0.68, { ears: true });
      name = 'Red Fox';
    } else if (species === 'arctic-fox') {
      built = buildQuadrupedMesh('#F8FAFC', '#CBD5E1', 0.65, { ears: true });
      name = 'Arctic Fox';
    } else if (species === 'rabbit') {
      built = buildQuadrupedMesh('#D6D3D1', '#A8A29E', 0.42, { ears: true });
      name = 'Wild Rabbit';
    } else if (species === 'wolf') {
      built = buildQuadrupedMesh('#64748B', '#334155', 0.88, { ears: true });
      name = 'Timber Wolf';
    } else if (species === 'bear') {
      built = buildQuadrupedMesh('#5C3A21', '#3B2314', 1.38);
      name = 'Grizzly Bear';
    } else if (species === 'polar-bear') {
      built = buildQuadrupedMesh('#F1F5F9', '#CBD5E1', 1.48);
      name = 'Polar Bear';
    } else if (species === 'cow') {
      built = buildQuadrupedMesh('#F8FAFC', '#1E293B', 1.18);
      name = 'Meadow Cow';
    } else if (species === 'sheep') {
      built = buildQuadrupedMesh('#F1F5F9', '#475569', 0.78);
      name = 'Hearthstone Sheep';
    } else {
      built = buildQuadrupedMesh('#C99D66', '#9C7141', 1.32, { hump: true, longNeck: true });
      name = 'Desert Camel';
    }

    const startY = aquatic ? WATER_LEVEL - 1.3 : flying ? Math.max(5, y + 6) : Math.max(0.1, y);
    built.group.position.set(x, startY, z);
    this.group.add(built.group);
    this.wildlife.push({
      id: `wl-${this.uidCounter++}`,
      species,
      name,
      mesh: built.group,
      legs: built.legs,
      wings: built.wings,
      tail: built.tail,
      x,
      y: startY,
      z,
      yaw: Math.random() * Math.PI * 2,
      speed: 0,
      homeX: x,
      homeZ: z,
      state: 'roam',
      stateTimer: 3,
      aquatic,
      flying,
      domestic,
    });
  }

  private spawnMonster(
    species: MonsterSpeciesId,
    x: number,
    y: number,
    z: number,
    fixedHabitat = false
  ): void {
    const spec = MONSTER_SPECS[species];
    const built = buildMonsterMesh(species);
    const startY = spec.flying ? Math.max(6, y + 4.5) : y;
    built.group.position.set(x, startY, z);
    this.group.add(built.group);
    this.monsters.push({
      id: `mon-${this.uidCounter++}`,
      species,
      name: spec.name,
      temperament: spec.temperament,
      mesh: built.group,
      limbs: built.limbs,
      x,
      y: startY,
      z,
      yaw: Math.random() * Math.PI * 2,
      homeX: x,
      homeZ: z,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      attackDamage: spec.attackDamage,
      attackCooldown: 1.5,
      hitFlash: 0,
      slowTimer: 0,
      flying: Boolean(spec.flying),
      fixedHabitat,
      loot: spec.loot,
      xpReward: spec.xpReward,
    });
  }

  public dispose(): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (!disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        } else if (obj.material && !disposedMats.has(obj.material)) {
          disposedMats.add(obj.material);
          obj.material.dispose();
        }
      }
    });
    this.group.clear();
    this.wildlife.length = 0;
    this.monsters.length = 0;
    this.mounts.length = 0;
    this.npcs.length = 0;
    this.dragons.length = 0;
    this.ambientLife.length = 0;
  }
}
