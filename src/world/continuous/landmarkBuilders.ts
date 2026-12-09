import * as THREE from 'three';
import type {
  WorldBoxCollider,
  WorldCircleCollider,
  WorldInteractable,
} from '../types';
import {
  createBuildingFacadeTexture,
  createOrganicGroundTexture,
  createPlankTexture,
  createStoneBrickTexture,
} from '../regions/sharedProps';
import { sampleContinuousHeight, UNDERGROUND_CAVES } from './worldBiomeMath';

/**
 * ZYNORA WORLD 2.0 — ARCHITECTURAL LANDMARK & PHYSICALLY ENTERABLE INTERIOR BUILDER
 *
 * ZERO teleport curtains! Every enterable building is constructed directly at its
 * true world coordinates with split-wall doorway colliders (3.0m-4.2m wide open entries)
 * so the player walks right through the doorway into furnished interiors and right back out.
 */

export interface ShelterZone {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  warmthBonusC: number;
  floorY: number;
}

export interface InteractiveDoorHandle {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  leftLeaf: THREE.Object3D;
  rightLeaf: THREE.Object3D;
  isOpen: boolean;
  openProgress: number;
}

export interface InteractiveChestHandle {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  lidPivot: THREE.Object3D;
  glowMesh?: THREE.Object3D;
  opened: boolean;
  openProgress: number;
  rewardCredits: number;
  rewardResources: Record<string, number>;
}

export interface LandmarkBuildOutput {
  group: THREE.Group;
  boxColliders: WorldBoxCollider[];
  circleColliders: WorldCircleCollider[];
  interactables: WorldInteractable[];
  shelters: ShelterZone[];
  doors: InteractiveDoorHandle[];
  chests: InteractiveChestHandle[];
  animatedSpinners: { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[];
  footballAnchor?: { x: number; y: number; z: number };
}

export interface SharedLandmarkMaterials {
  glassFacade1: THREE.MeshPhysicalMaterial;
  glassFacade2: THREE.MeshPhysicalMaterial;
  warmFacade: THREE.MeshStandardMaterial;
  stoneBrick: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  timberPlank: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  clearGlass: THREE.MeshPhysicalMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  snowRoof: THREE.MeshStandardMaterial;
  glowGold: THREE.MeshStandardMaterial;
  glowCyan: THREE.MeshStandardMaterial;
  glowPurple: THREE.MeshStandardMaterial;
  poolWater: THREE.MeshPhysicalMaterial;
  foliage: THREE.MeshStandardMaterial;
  caveRock: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createSharedLandmarkMaterials(maxAniso: number): SharedLandmarkMaterials {
  const fTex1 = createBuildingFacadeTexture('#253652', '#17253B', '#A5F3FC', 6, 14, maxAniso, 101);
  const fTex2 = createBuildingFacadeTexture('#334155', '#1E293B', '#FDE68A', 5, 12, maxAniso, 209);
  const warmTex = createBuildingFacadeTexture('#D6C7B2', '#475569', '#FDE68A', 4, 5, maxAniso, 315);
  const stoneTex = createStoneBrickTexture('#7A8698', '#475569', 2, maxAniso);
  const sandTex = createStoneBrickTexture('#D7B079', '#9F7A4D', 2, maxAniso);
  const plankTex = createPlankTexture('#9A6B45', 2, maxAniso);
  const darkPlankTex = createPlankTexture('#593B26', 2, maxAniso);
  const caveTex = createOrganicGroundTexture('#37394A', 18, 3, maxAniso, 907);

  const glassFacade1 = new THREE.MeshPhysicalMaterial({
    map: fTex1,
    roughness: 0.22,
    metalness: 0.45,
    clearcoat: 0.65,
  });
  const glassFacade2 = new THREE.MeshPhysicalMaterial({
    map: fTex2,
    roughness: 0.26,
    metalness: 0.38,
    clearcoat: 0.55,
  });
  const warmFacade = new THREE.MeshStandardMaterial({ map: warmTex, roughness: 0.68 });
  const stoneBrick = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.82 });
  const sandstone = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.85 });
  const timberPlank = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.72 });
  const darkTimber = new THREE.MeshStandardMaterial({ map: darkPlankTex, roughness: 0.8 });
  const concrete = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.78 });
  const marble = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.35, metalness: 0.08 });
  const steel = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.34, metalness: 0.82 });
  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: '#BAE6FD',
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.38,
    clearcoat: 0.9,
  });
  const roofSlate = new THREE.MeshStandardMaterial({ color: '#283548', roughness: 0.65 });
  const terracotta = new THREE.MeshStandardMaterial({ color: '#B4533C', roughness: 0.75 });
  const snowRoof = new THREE.MeshStandardMaterial({ color: '#EDF5FC', roughness: 0.82 });
  const glowGold = new THREE.MeshStandardMaterial({
    color: '#FDE68A',
    emissive: '#F59E0B',
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  const glowCyan = new THREE.MeshStandardMaterial({
    color: '#67E8F9',
    emissive: '#22D3EE',
    emissiveIntensity: 1.15,
    roughness: 0.22,
  });
  const glowPurple = new THREE.MeshStandardMaterial({
    color: '#D8B4FE',
    emissive: '#A855F7',
    emissiveIntensity: 1.2,
    roughness: 0.22,
  });
  const poolWater = new THREE.MeshPhysicalMaterial({
    color: '#22D3EE',
    roughness: 0.1,
    metalness: 0.08,
    transparent: true,
    opacity: 0.78,
    clearcoat: 0.8,
  });
  const foliage = new THREE.MeshStandardMaterial({ color: '#2F855A', roughness: 0.85 });
  const caveRock = new THREE.MeshStandardMaterial({
    map: caveTex,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  const allMats = [
    glassFacade1,
    glassFacade2,
    warmFacade,
    stoneBrick,
    sandstone,
    timberPlank,
    darkTimber,
    concrete,
    marble,
    steel,
    clearGlass,
    roofSlate,
    terracotta,
    snowRoof,
    glowGold,
    glowCyan,
    glowPurple,
    poolWater,
    foliage,
    caveRock,
  ];
  const allTex = [fTex1, fTex2, warmTex, stoneTex, sandTex, plankTex, darkPlankTex, caveTex];

  return {
    glassFacade1,
    glassFacade2,
    warmFacade,
    stoneBrick,
    sandstone,
    timberPlank,
    darkTimber,
    concrete,
    marble,
    steel,
    clearGlass,
    roofSlate,
    terracotta,
    snowRoof,
    glowGold,
    glowCyan,
    glowPurple,
    poolWater,
    foliage,
    caveRock,
    dispose() {
      allMats.forEach((m) => m.dispose());
      allTex.forEach((t) => t.dispose());
    },
  };
}

/**
 * Helper to create a physically walk-through enterable room shell with split front wall
 * doorway colliders, windows, roof, interior floor, warm lighting, and shelter registration.
 */
function addEnterableHall(
  out: LandmarkBuildOutput,
  opts: {
    id: string;
    name: string;
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
    doorWidth?: number;
    wallMat: THREE.Material;
    floorMat: THREE.Material;
    roofMat: THREE.Material;
    trimMat: THREE.Material;
    glassMat: THREE.Material;
    lightMat: THREE.Material;
    pitchedRoof?: boolean;
    warmthBonusC?: number;
    castShadow: boolean;
  }
): { y: number; g: THREE.Group } {
  const y = sampleContinuousHeight(opts.x, opts.z);
  const g = new THREE.Group();
  g.position.set(opts.x, y, opts.z);
  const w = opts.width;
  const d = opts.depth;
  const h = opts.height;
  const wallT = 0.55;
  const doorW = opts.doorWidth ?? 3.4;
  const sideSpan = Math.max(1.2, (w - doorW) * 0.5);

  // Foundation plinth + polished interior floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.35, d + 0.8), opts.floorMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  g.add(floor);

  // Back wall (-Z)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), opts.wallMat);
  backWall.position.set(0, h * 0.5, -d * 0.5 + wallT * 0.5);
  backWall.castShadow = opts.castShadow;
  backWall.receiveShadow = true;
  g.add(backWall);

  // Left & Right side walls with wide glass windows
  for (const s of [-1, 1] as const) {
    const lowerSide = new THREE.Mesh(new THREE.BoxGeometry(wallT, 1.35, d), opts.wallMat);
    lowerSide.position.set(s * (w * 0.5 - wallT * 0.5), 0.675, 0);
    lowerSide.castShadow = opts.castShadow;
    g.add(lowerSide);

    const upperSide = new THREE.Mesh(new THREE.BoxGeometry(wallT, Math.max(0.8, h - 3.35), d), opts.wallMat);
    upperSide.position.set(s * (w * 0.5 - wallT * 0.5), 3.35 + Math.max(0.8, h - 3.35) * 0.5, 0);
    g.add(upperSide);

    // Corner pilasters
    for (const cz of [-d * 0.44, 0, d * 0.44]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.14, h, 0.85), opts.trimMat);
      col.position.set(s * (w * 0.5 - wallT * 0.5), h * 0.5, cz);
      g.add(col);
    }

    const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.0, d - 1.4), opts.glassMat);
    winPane.position.set(s * (w * 0.5 - wallT * 0.5), 2.35, 0);
    g.add(winPane);
  }

  // Front wall (+Z) SPLIT around the walk-through doorway!
  const frontZ = d * 0.5 - wallT * 0.5;
  for (const s of [-1, 1] as const) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(sideSpan, h, wallT), opts.wallMat);
    seg.position.set(s * (doorW * 0.5 + sideSpan * 0.5), h * 0.5, frontZ);
    seg.castShadow = opts.castShadow;
    seg.receiveShadow = true;
    g.add(seg);
  }
  // Doorway header transom + canopy awning
  const headerH = Math.max(0.8, h - 3.3);
  const header = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.6, headerH, wallT + 0.1), opts.trimMat);
  header.position.set(0, 3.3 + headerH * 0.5, frontZ);
  g.add(header);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(doorW + 2.4, 0.24, 2.1), opts.trimMat);
  canopy.position.set(0, 3.45, d * 0.5 + 0.95);
  canopy.castShadow = opts.castShadow;
  g.add(canopy);

  // Welcoming entrance light strip
  const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.4, 0.14, 0.22), opts.lightMat);
  doorGlow.position.set(0, 3.22, d * 0.5 + 0.14);
  g.add(doorGlow);

  // Physically Hinged Double Doors (smoothly swing open/closed with E!)
  const leafW = doorW * 0.48;
  const leafH = 3.1;
  const leftPivot = new THREE.Group();
  leftPivot.position.set(-doorW * 0.49, 0.18, frontZ);
  const leftLeafMesh = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.14), opts.trimMat);
  leftLeafMesh.position.set(leafW * 0.5, leafH * 0.5, 0);
  const leftGlass = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.62, leafH * 0.55, 0.17), opts.glassMat);
  leftGlass.position.set(leafW * 0.5, leafH * 0.58, 0);
  const leftHandle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.24), opts.lightMat);
  leftHandle.position.set(leafW * 0.86, leafH * 0.46, 0);
  leftPivot.add(leftLeafMesh, leftGlass, leftHandle);

  const rightPivot = new THREE.Group();
  rightPivot.position.set(doorW * 0.49, 0.18, frontZ);
  const rightLeafMesh = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.14), opts.trimMat);
  rightLeafMesh.position.set(-leafW * 0.5, leafH * 0.5, 0);
  const rightGlass = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.62, leafH * 0.55, 0.17), opts.glassMat);
  rightGlass.position.set(-leafW * 0.5, leafH * 0.58, 0);
  const rightHandle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.24), opts.lightMat);
  rightHandle.position.set(-leafW * 0.86, leafH * 0.46, 0);
  rightPivot.add(rightLeafMesh, rightGlass, rightHandle);

  // Start ajar open (1.32 rad) so players can walk straight in OR press E to open/close!
  leftPivot.rotation.y = -1.32;
  rightPivot.rotation.y = 1.32;
  g.add(leftPivot, rightPivot);

  const doorId = `door-${opts.id}`;
  out.doors.push({
    id: doorId,
    label: `${opts.name} Entrance Doors`,
    x: opts.x,
    y: y + 1.4,
    z: opts.z + frontZ + 0.8,
    leftLeaf: leftPivot,
    rightLeaf: rightPivot,
    isOpen: true,
    openProgress: 1,
  });
  out.interactables.push({
    id: doorId,
    title: `${opts.name} Doors`,
    subtitle: 'Interactive Hinged Entry · Walk In Freely',
    actionLabel: 'Open / Close Doors',
    kind: 'door',
    doorId,
    x: opts.x + doorW * 0.45,
    y: y + 1.3,
    z: opts.z + frontZ + 1.25,
    radius: 2.6,
    bodyText: `Toggle the hinged entrance doors of ${opts.name}.`,
  });

  // Ceiling + Pitched or Flat Architectural Roof
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.36, d + 0.9), opts.roofMat);
  ceiling.position.y = h + 0.16;
  ceiling.castShadow = opts.castShadow;
  g.add(ceiling);

  if (opts.pitchedRoof) {
    const gable = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.55, 4), opts.roofMat);
    gable.rotation.y = Math.PI / 4;
    gable.position.y = h + 0.3 + h * 0.275;
    gable.castShadow = opts.castShadow;
    g.add(gable);
  } else {
    // Rooftop parapet trim
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.48, d + 1.1), opts.trimMat);
    parapet.position.y = h + 0.45;
    g.add(parapet);
  }

  // Warm interior ceiling chandelier bar
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 0.16, 0.65), opts.lightMat);
  lamp.position.set(0, h - 0.18, 0);
  g.add(lamp);

  out.group.add(g);

  // Exact Split-Wall Box Colliders (leaving front doorway COMPLETELY OPEN to walk right in!)
  const hw = w * 0.5;
  const hd = d * 0.5;
  out.boxColliders.push(
    // Back wall
    {
      id: `${opts.id}-back`,
      minX: opts.x - hw,
      maxX: opts.x + hw,
      minZ: opts.z - hd,
      maxZ: opts.z - hd + wallT + 0.25,
      height: y + h,
    },
    // Left wall
    {
      id: `${opts.id}-left`,
      minX: opts.x - hw,
      maxX: opts.x - hw + wallT + 0.25,
      minZ: opts.z - hd,
      maxZ: opts.z + hd,
      height: y + h,
    },
    // Right wall
    {
      id: `${opts.id}-right`,
      minX: opts.x + hw - wallT - 0.25,
      maxX: opts.x + hw,
      minZ: opts.z - hd,
      maxZ: opts.z + hd,
      height: y + h,
    },
    // Front-left wing (stops before doorway!)
    {
      id: `${opts.id}-front-l`,
      minX: opts.x - hw,
      maxX: opts.x - doorW * 0.5,
      minZ: opts.z + hd - wallT - 0.25,
      maxZ: opts.z + hd,
      height: y + h,
    },
    // Front-right wing (starts after doorway!)
    {
      id: `${opts.id}-front-r`,
      minX: opts.x + doorW * 0.5,
      maxX: opts.x + hw,
      minZ: opts.z + hd - wallT - 0.25,
      maxZ: opts.z + hd,
      height: y + h,
    }
  );

  out.shelters.push({
    id: opts.id,
    name: opts.name,
    minX: opts.x - hw + 0.4,
    maxX: opts.x + hw - 0.4,
    minZ: opts.z - hd + 0.4,
    maxZ: opts.z + hd - 0.4,
    warmthBonusC: opts.warmthBonusC ?? 8,
    floorY: y,
  });

  return { y, g };
}

/**
 * Adds a physically interactive 3D chair/bench the player can sit on (restores stamina!).
 */
function addInteractiveSeat(
  out: LandmarkBuildOutput,
  parent: THREE.Group,
  mats: SharedLandmarkMaterials,
  opts: {
    id: string;
    label: string;
    worldX: number;
    worldY: number;
    worldZ: number;
    localX: number;
    localY: number;
    localZ: number;
    yaw: number;
    isBench?: boolean;
  }
) {
  const seatG = new THREE.Group();
  seatG.position.set(opts.localX, opts.localY, opts.localZ);
  seatG.rotation.y = opts.yaw;
  const w = opts.isBench ? 2.2 : 0.9;
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.66), mats.timberPlank);
  cushion.position.y = 0.54;
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, 0.1), mats.darkTimber);
  back.position.set(0, 0.88, -0.28);
  seatG.add(cushion, back);
  for (const lx of [-w * 0.42, w * 0.42]) {
    for (const lz of [-0.25, 0.25]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.08), mats.steel);
      leg.position.set(lx, 0.26, lz);
      seatG.add(leg);
    }
  }
  parent.add(seatG);

  out.interactables.push({
    id: opts.id,
    title: opts.label,
    subtitle: 'Sit & Rest · Restores Stamina & Health',
    actionLabel: 'Sit Down',
    kind: 'sit',
    x: opts.worldX,
    y: opts.worldY + 0.9,
    z: opts.worldZ,
    radius: 2.5,
    seatPosition: { x: opts.worldX, y: opts.worldY + 0.2, z: opts.worldZ, yaw: opts.yaw },
    bodyText: `Take a seat on ${opts.label} to rest and recover energy.`,
  });
}

/**
 * Adds a physically animated 3D storage chest with hinged lid that opens when looted!
 */
function addInteractiveChest(
  out: LandmarkBuildOutput,
  parent: THREE.Group,
  mats: SharedLandmarkMaterials,
  opts: {
    id: string;
    label: string;
    worldX: number;
    worldY: number;
    worldZ: number;
    localX: number;
    localY: number;
    localZ: number;
    yaw?: number;
    rewardCredits: number;
    rewardResources: Record<string, number>;
  }
) {
  const chestG = new THREE.Group();
  chestG.position.set(opts.localX, opts.localY, opts.localZ);
  chestG.rotation.y = opts.yaw ?? 0;

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.72), mats.darkTimber);
  base.position.y = 0.28;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.76), mats.steel);
  band.position.y = 0.34;
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.08), mats.glowGold);
  clasp.position.set(0, 0.5, 0.37);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.56, -0.35);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.74), mats.timberPlank);
  lid.position.set(0, 0.11, 0.35);
  const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(1.23, 0.08, 0.77), mats.steel);
  lidTrim.position.set(0, 0.18, 0.35);
  lidPivot.add(lid, lidTrim);

  const innerGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mats.glowGold);
  innerGlow.position.set(0, 0.55, 0);
  chestG.add(base, band, clasp, lidPivot, innerGlow);
  parent.add(chestG);

  out.chests.push({
    id: opts.id,
    label: opts.label,
    x: opts.worldX,
    y: opts.worldY + 0.8,
    z: opts.worldZ,
    lidPivot,
    glowMesh: innerGlow,
    opened: false,
    openProgress: 0,
    rewardCredits: opts.rewardCredits,
    rewardResources: opts.rewardResources,
  });

  out.interactables.push({
    id: `chest-inter-${opts.id}`,
    title: opts.label,
    subtitle: 'Interactive Storage Chest · Real Loot & Credits',
    actionLabel: 'Open Storage Chest',
    kind: 'chest',
    chestId: opts.id,
    x: opts.worldX,
    y: opts.worldY + 0.9,
    z: opts.worldZ,
    radius: 2.9,
    xpReward: 45,
    bodyText: `Open ${opts.label} to collect supplies and Zynora Credits.`,
  });
}

/**
 * Builds a distinctive sculpted multi-tier modern skyscraper (NO plain boring boxes!).
 */
function addSculptedSkyscraper(
  out: LandmarkBuildOutput,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  style: 'aurora' | 'stepped' | 'cantilever' | 'hotel',
  mats: SharedLandmarkMaterials,
  castShadow: boolean
) {
  const y = sampleContinuousHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Ground lobby podium with recessed glass & stone colonnade
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 2.2, 5.2, d + 2.2), mats.marble);
  podium.position.y = 2.6;
  podium.castShadow = castShadow;
  podium.receiveShadow = true;
  g.add(podium);

  const podiumGlass = new THREE.Mesh(new THREE.BoxGeometry(w + 2.35, 3.4, d + 2.35), mats.clearGlass);
  podiumGlass.position.y = 2.2;
  g.add(podiumGlass);

  const mainMat = style === 'hotel' ? mats.warmFacade : style === 'stepped' ? mats.glassFacade2 : mats.glassFacade1;
  const accentMat = style === 'hotel' ? mats.glowGold : mats.glowCyan;

  // Tier 1 main shaft
  const t1H = h * 0.6;
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(w, t1H, d), mainMat);
  t1.position.y = 5.2 + t1H * 0.5;
  t1.castShadow = castShadow;
  t1.receiveShadow = true;
  g.add(t1);

  // Architectural exterior vertical fins / balconies
  const balconyCount = Math.min(6, Math.max(2, Math.floor(t1H / 6)));
  for (let b = 0; b < balconyCount; b++) {
    const by = 8 + b * (t1H / balconyCount);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.34, d + 1.1), mats.concrete);
    slab.position.y = by;
    g.add(slab);
  }

  // Tier 2 setback crown + rooftop garden terrace
  const t2H = h * 0.32;
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, t2H, d * 0.74), mainMat);
  t2.position.y = 5.2 + t1H + t2H * 0.5;
  t2.castShadow = castShadow;
  g.add(t2);

  // Rooftop garden shrubs on setback deck
  for (const gx of [-w * 0.42, w * 0.42]) {
    const shrub = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, d * 0.5), mats.foliage);
    shrub.position.set(gx, 5.6 + t1H, 0);
    g.add(shrub);
  }

  // Glowing crown band + spire
  const crownY = 5.2 + t1H + t2H;
  const crownBand = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.75, d * 0.78), accentMat);
  crownBand.position.y = crownY - 0.4;
  g.add(crownBand);

  // Rooftop Helipad & Architectural Penthouse Equipment (distinctive AAA skyline detail!)
  const hvac = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, 1.4, d * 0.26), mats.steel);
  hvac.position.set(-w * 0.16, crownY + 0.7, -d * 0.12);
  g.add(hvac);

  if (style === 'cantilever') {
    // Diagonal exoskeletal steel cross-bracing + rooftop helipad deck
    for (const s of [-1, 1] as const) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.42, t1H * 1.05, 0.42), mats.steel);
      brace.position.set(s * (w * 0.51), 5.2 + t1H * 0.5, 0);
      brace.rotation.x = 0.24;
      g.add(brace);
    }
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, d) * 0.34, Math.min(w, d) * 0.34, 0.25, 16), mats.concrete);
    pad.position.set(0, crownY + 0.18, 0);
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(Math.min(w, d) * 0.28, 0.12, 8, 24), mats.glowCyan);
    padRing.rotation.x = Math.PI / 2;
    padRing.position.set(0, crownY + 0.34, 0);
    g.add(pad, padRing);
  }

  if (style === 'aurora' || style === 'stepped') {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.95, 11.5, 8), mats.steel);
    spire.position.y = crownY + 5.75;
    g.add(spire);
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), accentMat);
    beacon.position.y = crownY + 11.8;
    g.add(beacon);
  }

  out.group.add(g);
  out.boxColliders.push({
    id: `sky-${Math.round(x)}-${Math.round(z)}`,
    minX: x - w * 0.5 - 1.1,
    maxX: x + w * 0.5 + 1.1,
    minZ: z - d * 0.5 - 1.1,
    maxZ: z + d * 0.5 + 1.1,
    height: y + crownY,
  });
}

/**
 * Builds a detailed suburban family house / luxury villa with pitched roof, porch,
 * garage, and optional swimming pool.
 */
function addSuburbanVilla(
  out: LandmarkBuildOutput,
  x: number,
  z: number,
  mats: SharedLandmarkMaterials,
  hasPool: boolean,
  castShadow: boolean
) {
  const y = sampleContinuousHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const body = new THREE.Mesh(new THREE.BoxGeometry(11.5, 6.2, 9.2), mats.warmFacade);
  body.position.y = 3.1;
  body.castShadow = castShadow;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.6, 4), mats.terracotta);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 7.9;
  roof.castShadow = castShadow;
  g.add(roof);

  // Attached modern garage wing
  const garage = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.6, 6.4), mats.marble);
  garage.position.set(8.2, 1.8, 0.5);
  garage.castShadow = castShadow;
  g.add(garage);
  const gDoor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 0.18), mats.steel);
  gDoor.position.set(8.2, 1.35, 3.72);
  g.add(gDoor);

  // Porch & balcony
  const porch = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.3, 2.4), mats.timberPlank);
  porch.position.set(0, 0.16, 5.6);
  g.add(porch);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.2), mats.darkTimber);
  door.position.set(0, 1.4, 4.65);
  g.add(door);

  if (hasPool) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 4.6), mats.marble);
    rim.position.set(-2.0, 0.11, -7.8);
    g.add(rim);
    const water = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.25, 3.6), mats.poolWater);
    water.position.set(-2.0, 0.14, -7.8);
    g.add(water);
  }

  out.group.add(g);
  out.boxColliders.push({
    id: `villa-${Math.round(x)}-${Math.round(z)}`,
    minX: x - 6.0,
    maxX: x + 10.9,
    minZ: z - 4.8,
    maxZ: z + 4.8,
    height: y + 8,
  });
}

/**
 * Builds landmark districts & enterable buildings belonging to a specific 96m x 96m chunk (cx, cz).
 * Called dynamically by the ContinuousChunkStreamer as chunks stream into view!
 */
export function buildChunkLandmarks(
  cx: number,
  cz: number,
  mats: SharedLandmarkMaterials,
  castShadow: boolean
): LandmarkBuildOutput {
  const out: LandmarkBuildOutput = {
    group: new THREE.Group(),
    boxColliders: [],
    circleColliders: [],
    interactables: [],
    shelters: [],
    doors: [],
    chests: [],
    animatedSpinners: [],
  };

  const minX = cx * 96;
  const maxX = minX + 96;
  const minZ = cz * 96;
  const maxZ = minZ + 96;
  const owns = (x: number, z: number) => x >= minX && x < maxX && z >= minZ && z < maxZ;

  // ==========================================================================
  // 1. WILLOWBROOK SUBURBS — ENTERABLE GUEST VILLA & NEIGHBOURHOOD VILLAS
  // ==========================================================================
  if (owns(44, 148)) {
    const { y, g } = addEnterableHall(out, {
      id: 'home-starter',
      name: 'Willowbrook Guest Villa',
      x: 44,
      z: 148,
      width: 14,
      depth: 12,
      height: 5.2,
      doorWidth: 3.4,
      wallMat: mats.marble,
      floorMat: mats.timberPlank,
      roofMat: mats.terracotta,
      trimMat: mats.darkTimber,
      glassMat: mats.clearGlass,
      lightMat: mats.glowGold,
      pitchedRoof: true,
      warmthBonusC: 10,
      castShadow,
    });

    // Interior furniture: Cozy Bed (Rest & Heal), Kitchen Counter (Cook), Living Table
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 3.2), mats.terracotta);
    bed.position.set(-4.2, 0.46, -3.2);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.26, 0.75), mats.marble);
    pillow.position.set(-4.2, 0.88, -4.3);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.05, 1.4), mats.darkTimber);
    counter.position.set(3.2, 0.62, -4.4);
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.82, 1.8), mats.timberPlank);
    table.position.set(1.5, 0.5, 0.6);
    g.add(bed, pillow, counter, table);

    // Backyard swimming pool
    const pool = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.24, 4.2), mats.poolWater);
    pool.position.set(0, 0.12, -9.2);
    g.add(pool);

    // Interactive Sittable Dining Chair & Starter Supply Chest inside Guest Villa
    addInteractiveSeat(out, g, mats, {
      id: 'seat-willow-chair',
      label: 'Willowbrook Guest Lounge Chair',
      worldX: 44 + 3.4,
      worldY: y,
      worldZ: 148 + 0.6,
      localX: 3.4,
      localY: 0.18,
      localZ: 0.6,
      yaw: -Math.PI / 2,
    });
    addInteractiveChest(out, g, mats, {
      id: 'chest-willow-starter',
      label: 'Guest Villa Expedition Chest',
      worldX: 44 - 4.4,
      worldY: y,
      worldZ: 148 + 2.6,
      localX: -4.4,
      localY: 0.2,
      localZ: 2.6,
      yaw: Math.PI / 2,
      rewardCredits: 150,
      rewardResources: { wood: 12, iron: 4, seeds: 6, water: 4, cookedMeal: 2 },
    });

    out.interactables.push(
      {
        id: 'home-bed-rest',
        title: 'Willowbrook Guest Villa Bed',
        subtitle: 'Rest to restore Health, Stamina & Warmth',
        actionLabel: 'Rest & Recover',
        kind: 'camp',
        x: 44 - 4.2,
        y: y + 1.0,
        z: 148 - 3.2,
        radius: 3.5,
        xpReward: 20,
        bodyText: 'You rested in Willowbrook Guest Villa, restoring full stamina, health, and body warmth.',
      },
      {
        id: 'home-kitchen-craft',
        title: 'Guest Villa Kitchen & Crafting Desk',
        subtitle: 'Cook meals & craft survival gear',
        actionLabel: 'Open Crafting & Cooking',
        kind: 'workbench',
        x: 44 + 3.2,
        y: y + 1.2,
        z: 148 - 4.4,
        radius: 3.6,
        bodyText: 'Prepare hearty meals, purify water, and craft survival tools.',
      }
    );
  }

  // ==========================================================================
  // 1B. ENTERABLE 2-STOREY LUXURY MANSION & POOL ESTATE — ZYNORA CREST (82, 158)
  // ==========================================================================
  if (owns(82, 158)) {
    const manX = 82;
    const manZ = 158;
    const manW = 26;
    const manD = 20;
    const manH = 9.6;
    const mezzY = 4.4;

    const { y, g } = addEnterableHall(out, {
      id: 'zynora-crest-mansion',
      name: 'Zynora Crest Luxury Mansion',
      x: manX,
      z: manZ,
      width: manW,
      depth: manD,
      height: manH,
      doorWidth: 4.6,
      wallMat: mats.marble,
      floorMat: mats.timberPlank,
      roofMat: mats.roofSlate,
      trimMat: mats.steel,
      glassMat: mats.clearGlass,
      lightMat: mats.glowGold,
      warmthBonusC: 12,
      castShadow,
    });

    // Architectural Cantilevered Roof Overhang, Entry Portico Pillars & Panoramic Upper Glass Facade
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(manW + 2.4, 0.48, manD + 2.4), mats.darkTimber);
    roofCap.position.set(0, manH + 0.42, 0);
    roofCap.castShadow = castShadow;
    g.add(roofCap);

    const porticoDeck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.22, 3.6), mats.marble);
    porticoDeck.position.set(0, 0.11, manD * 0.5 + 1.8);
    porticoDeck.receiveShadow = true;
    const porticoCanopy = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.34, 3.8), mats.steel);
    porticoCanopy.position.set(0, mezzY + 0.15, manD * 0.5 + 1.8);
    g.add(porticoDeck, porticoCanopy);
    for (const px of [-3.9, 3.9]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, mezzY, 10), mats.marble);
      col.position.set(px, mezzY * 0.5, manD * 0.5 + 3.2);
      col.castShadow = castShadow;
      g.add(col);
    }

    // Walkable 2nd-Floor Panoramic Balcony & Master Suite Mezzanine (at y + 4.4m)
    const addMansionWalkable = (id: string, lx: number, lz: number, sw: number, sd: number, topRelY: number, thick = 0.32) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, thick, sd), mats.timberPlank);
      slab.position.set(lx, topRelY - thick * 0.5, lz);
      slab.receiveShadow = true;
      slab.castShadow = castShadow;
      g.add(slab);
      out.boxColliders.push({
        id: `walkable-${id}`,
        minX: manX + lx - sw * 0.5,
        maxX: manX + lx + sw * 0.5,
        minZ: manZ + lz - sd * 0.5,
        maxZ: manZ + lz + sd * 0.5,
        minY: y + topRelY - thick - 0.1,
        height: y + topRelY,
      });
    };

    // North Master Suite Deck (24.8m x 7.4m), West Lounge Gallery (5.6m x 12m), East Terrace Gallery (5.6m x 12m)
    addMansionWalkable('mansion-mezz-north', 0, -6.0, 24.8, 7.4, mezzY);
    addMansionWalkable('mansion-mezz-west', -9.6, 3.6, 5.6, 12.0, mezzY);
    addMansionWalkable('mansion-mezz-east', 9.6, 3.6, 5.6, 12.0, mezzY);

    // Glass Safety Balustrades around 2F Atrium Opening
    const addMansionRail = (lx: number, lz: number, rw: number, rd: number) => {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.05, rd), mats.clearGlass);
      glass.position.set(lx, mezzY + 0.53, lz);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.04, 0.07, rd + 0.04), mats.steel);
      topBar.position.set(lx, mezzY + 1.07, lz);
      g.add(glass, topBar);
    };
    addMansionRail(-4.6, -2.35, 4.4, 0.1);
    addMansionRail(4.6, -2.35, 4.4, 0.1);
    addMansionRail(-6.85, 3.6, 0.1, 11.8);
    addMansionRail(6.85, 3.6, 0.1, 11.8);

    // Walkable Grand Interior Staircase (10 smooth 0.44m risers from Ground Atrium up to 2F Master Deck!)
    const mSteps = 10;
    const mStairW = 4.6;
    const mStepD = 0.72;
    const mStartZ = 4.4;
    for (let s = 0; s < mSteps; s++) {
      const stepTopY = ((s + 1) / mSteps) * mezzY;
      const stepZ = mStartZ - s * mStepD;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(mStairW, 0.22, mStepD + 0.08), mats.marble);
      tread.position.set(0, stepTopY - 0.11, stepZ);
      tread.receiveShadow = true;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(mStairW - 0.14, stepTopY, 0.1), mats.darkTimber);
      riser.position.set(0, stepTopY * 0.5, stepZ - mStepD * 0.44);
      g.add(tread, riser);
      out.boxColliders.push({
        id: `walkable-mansion-stair-${s}`,
        minX: manX - mStairW * 0.5,
        maxX: manX + mStairW * 0.5,
        minZ: manZ + stepZ - mStepD * 0.55,
        maxZ: manZ + stepZ + mStepD * 0.55,
        minY: y,
        height: y + stepTopY,
      });
    }
    for (const sx of [-mStairW * 0.5 - 0.07, mStairW * 0.5 + 0.07]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, mSteps * mStepD + 1.0), mats.steel);
      rail.position.set(sx, mezzY * 0.5 + 0.3, mStartZ - (mSteps * mStepD) * 0.44);
      rail.rotation.x = Math.atan2(mezzY, mSteps * mStepD);
      g.add(rail);
    }

    // 1F Grand Living Salon (West Wing): L-Shaped Designer Sofa, Marble Coffee Table & Glowing Fireplace Hearth
    const salonSofaA = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.78, 1.15), mats.warmFacade);
    salonSofaA.position.set(-8.6, 0.5, 4.6);
    const salonSofaB = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 3.6), mats.warmFacade);
    salonSofaB.position.set(-10.1, 0.5, 2.3);
    const salonTable = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 1.15), mats.marble);
    salonTable.position.set(-7.6, 0.32, 2.2);
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.8, 3.4), mats.marble);
    hearth.position.set(-12.2, 2.0, 2.2);
    const hearthEmbers = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 1.8), mats.glowGold);
    hearthEmbers.position.set(-11.75, 0.72, 2.2);
    g.add(salonSofaA, salonSofaB, salonTable, hearth, hearthEmbers);

    // 1F Formal Dining Room & Gourmet Marble Island Kitchen (East Wing)
    const diningTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.82, 4.8), mats.darkTimber);
    diningTable.position.set(8.6, 0.52, 3.4);
    const chandelierRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.08, 8, 20), mats.glowGold);
    chandelierRing.rotation.x = Math.PI / 2;
    chandelierRing.position.set(8.6, mezzY - 0.85, 3.4);
    const islandBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 1.35), mats.darkTimber);
    islandBase.position.set(8.2, 0.62, -5.6);
    const islandTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 1.5), mats.marble);
    islandTop.position.set(8.2, 1.16, -5.6);
    const backKitchen = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.4, 0.9), mats.steel);
    backKitchen.position.set(8.2, 1.32, -9.1);
    g.add(diningTable, chandelierRing, islandBase, islandTop, backKitchen);

    // 2F Master Suite (North Mezzanine): King Canopy Bed, Twin Nightstands & Panoramic Lounge
    const mBedBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.56, 3.2), mats.darkTimber);
    mBedBase.position.set(-6.8, mezzY + 0.3, -7.4);
    const mBedMatt = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.3, 2.95), mats.marble);
    mBedMatt.position.set(-6.8, mezzY + 0.72, -7.4);
    const mBedDuvet = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 2.0), mats.terracotta);
    mBedDuvet.position.set(-6.8, mezzY + 0.82, -6.8);
    const mHeadboard = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.65, 0.22), mats.darkTimber);
    mHeadboard.position.set(-6.8, mezzY + 0.9, -9.05);
    const mLoungeTable = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.75, 0.68, 14), mats.marble);
    mLoungeTable.position.set(6.8, mezzY + 0.36, -6.8);
    g.add(mBedBase, mBedMatt, mBedDuvet, mHeadboard, mLoungeTable);

    // Designer Tiled Swimming Pool & Landscaped Pool Deck behind North Facade (localZ = -15.4)
    const poolDeck = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.22, 9.6), mats.marble);
    poolDeck.position.set(0, 0.11, -15.4);
    poolDeck.receiveShadow = true;
    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.26, 5.4), mats.poolWater);
    poolWater.position.set(0, 0.14, -15.4);
    const poolSteps = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 1.4), mats.marble);
    poolSteps.position.set(-4.3, 0.18, -13.4);
    const poolGlowL = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.06, 0.16), mats.glowCyan);
    poolGlowL.position.set(0, 0.28, -12.75);
    const poolGlowR = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.06, 0.16), mats.glowCyan);
    poolGlowR.position.set(0, 0.28, -18.05);
    g.add(poolDeck, poolWater, poolSteps, poolGlowL, poolGlowR);

    // Poolside Loungers, Sun Umbrella & Manicured Estate Hedges
    for (const lx of [-6.8, 6.8]) {
      const lounger = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, 2.2), mats.timberPlank);
      lounger.position.set(lx, 0.38, -15.4);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 2.05), mats.marble);
      cushion.position.set(lx, 0.62, -15.4);
      g.add(lounger, cushion);
    }
    const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 6), mats.steel);
    umbPole.position.set(6.8, 1.45, -13.5);
    const umbTop = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.55, 8), mats.terracotta);
    umbTop.position.set(6.8, 2.85, -13.5);
    g.add(umbPole, umbTop);
    for (const hx of [-9.4, 9.4]) {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.35, 10.2), mats.foliage);
      hedge.position.set(hx, 0.72, -15.4);
      g.add(hedge);
    }

    // Mansion Interactables: 1F Salon Lounge Seat, 2F Master Suite Bed, 2F Private Vault Chest
    addInteractiveSeat(out, g, mats, {
      id: 'seat-mansion-salon',
      label: 'Zynora Crest Salon Lounge',
      worldX: manX - 7.4,
      worldY: y,
      worldZ: manZ + 4.4,
      localX: -7.4,
      localY: 0.18,
      localZ: 4.4,
      yaw: Math.PI,
      isBench: true,
    });
    addInteractiveChest(out, g, mats, {
      id: 'chest-mansion-vault',
      label: 'Zynora Crest Mansion Vault',
      worldX: manX + 9.2,
      worldY: y + mezzY,
      worldZ: manZ - 7.6,
      localX: 9.2,
      localY: mezzY + 0.12,
      localZ: -7.6,
      yaw: 0,
      rewardCredits: 350,
      rewardResources: { gold: 4, crystal: 4, glass: 8 },
    });
    out.interactables.push({
      id: 'mansion-master-rest',
      title: 'Zynora Crest 2F Master Suite',
      subtitle: 'Luxury 2-Storey Mansion · Rest & Restore Vitals',
      actionLabel: 'Rest in Master Suite',
      kind: 'rest',
      x: manX - 6.8,
      y: y + mezzY + 1.1,
      z: manZ - 5.4,
      radius: 4.0,
      xpReward: 35,
      bodyText: 'Relax on the 2nd-floor panoramic Master Suite overlooking the pool to restore full Health, Stamina, and Energy.',
    });
  }

  // Surrounding Suburban Neighbourhood Villas (with pools, garages, driveways — cleanly spaced!)
  const suburbanVillas: [number, number, boolean][] = [
    [-46, 154, true],
    [-86, 158, false],
    [-38, 224, false],
    [36, 224, true],
    [92, 226, false],
    [-90, 224, true],
  ];
  for (const [vx, vz, pool] of suburbanVillas) {
    if (owns(vx, vz)) {
      addSuburbanVilla(out, vx, vz, mats, pool, castShadow);
    }
  }

  // ==========================================================================
  // 2. DOWNTOWN ZYNORA METROPOLIS — ENTERABLE AURORA TOWER & SKYLINE
  // ==========================================================================
  if (owns(-24, -46)) {
    // Enterable Grand Aurora Spire Atrium facing Downtown Boulevard (keeps X=0 North-South Highway 100% open!)
    const { y, g } = addEnterableHall(out, {
      id: 'aurora-spire-lobby',
      name: 'Aurora Spire Grand Lobby',
      x: -24,
      z: -46,
      width: 22,
      depth: 18,
      height: 8.5,
      doorWidth: 5.2,
      wallMat: mats.marble,
      floorMat: mats.marble,
      roofMat: mats.steel,
      trimMat: mats.steel,
      glassMat: mats.clearGlass,
      lightMat: mats.glowCyan,
      warmthBonusC: 10,
      castShadow,
    });

    // Towering 54m sculpted glass skyscraper rising right above the enterable ground lobby!
    const upperShaft = new THREE.Mesh(new THREE.BoxGeometry(18, 36, 14), mats.glassFacade1);
    upperShaft.position.y = 8.8 + 18;
    upperShaft.castShadow = castShadow;
    const crownTier = new THREE.Mesh(new THREE.BoxGeometry(12.5, 18, 10.5), mats.glassFacade2);
    crownTier.position.y = 8.8 + 36 + 9;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.1, 14, 10), mats.steel);
    spire.position.y = 8.8 + 54 + 7;
    const crownLight = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.9, 11.2), mats.glowCyan);
    crownLight.position.y = 8.8 + 53.4;

    // Lobby interior reception desk & crystal sculpture
    const reception = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.15, 1.6), mats.darkTimber);
    reception.position.set(0, 0.65, -4.5);
    const centerpiece = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), mats.glowCyan);
    centerpiece.position.set(0, 3.2, 1.2);
    out.animatedSpinners.push({ obj: centerpiece, axis: 'y', speed: 0.7 });

    g.add(upperShaft, crownTier, spire, crownLight, reception, centerpiece);

    // Grand Fountain Plaza on the West Downtown Forecourt (-22, 4) — scenic landmark clear of X=0 highway!
    const plazaY = sampleContinuousHeight(-22, 4);
    const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.1, 0.7, 20), mats.marble);
    fountainBase.position.set(2, plazaY + 0.35 - y, 50);
    const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 0.14, 20), mats.poolWater);
    fountainWater.position.set(2, plazaY + 0.72 - y, 50);
    const fountainSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.8, 3.8, 12), mats.marble);
    fountainSpire.position.set(2, plazaY + 1.95 - y, 50);
    g.add(fountainBase, fountainWater, fountainSpire);
    out.circleColliders.push({ id: 'downtown-fountain', x: -22, z: 4, radius: 5.0 });

    // Plaza Benches, Modern Transit Bus Shelter, and Underground Parking Garage Portal!
    addInteractiveSeat(out, g, mats, {
      id: 'seat-plaza-bench-e',
      label: 'Aurora Plaza Marble Bench',
      worldX: -14.5,
      worldY: plazaY,
      worldZ: 4,
      localX: 9.5,
      localY: plazaY - y,
      localZ: 50,
      yaw: -Math.PI / 2,
      isBench: true,
    });

    // Illuminated Metro Transit Shelter on Downtown Boulevard
    const busStop = new THREE.Group();
    busStop.position.set(12, plazaY - y, 48);
    const stopRoof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 6.2), mats.steel);
    stopRoof.position.y = 2.9;
    const stopBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 5.8), mats.clearGlass);
    stopBack.position.set(-1.1, 1.45, 0);
    const stopSign = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 2.2), mats.glowCyan);
    stopSign.position.set(0.8, 2.95, 0);
    busStop.add(stopRoof, stopBack, stopSign);
    g.add(busStop);

    // Underground Parking Garage Entry Portal
    const parkG = new THREE.Group();
    parkG.position.set(-22, 0, -24);
    const parkArch = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.4, 7.5), mats.concrete);
    parkArch.position.y = 2.2;
    const parkOpening = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.2, 7.8), mats.roofSlate);
    parkOpening.position.y = 1.65;
    const parkLight = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.24, 0.3), mats.glowGold);
    parkLight.position.set(0, 3.6, 3.85);
    parkG.add(parkArch, parkOpening, parkLight);
    g.add(parkG);

    // Glass Skybridge spanning cleanly 24m ABOVE the boulevard to the East Tower
    const skyBridge = new THREE.Mesh(new THREE.BoxGeometry(36, 3.4, 4.2), mats.clearGlass);
    skyBridge.position.set(28, 26, 4);
    const bridgeFloor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.45, 4.4), mats.steel);
    bridgeFloor.position.set(28, 24.1, 4);
    const bridgeGlow = new THREE.Mesh(new THREE.BoxGeometry(36, 0.18, 4.5), mats.glowCyan);
    bridgeGlow.position.set(28, 27.8, 4);
    g.add(skyBridge, bridgeFloor, bridgeGlow);

    out.interactables.push({
      id: 'aurora-concierge',
      title: 'Aurora Spire Concierge Desk',
      subtitle: 'Downtown Information & City Rest Lounge',
      actionLabel: 'Inspect City Guide',
      kind: 'landmark',
      x: -24,
      y: y + 1.4,
      z: -46 - 4.5,
      radius: 4.5,
      xpReward: 40,
      bodyText:
        'Welcome to Aurora Spire, centerpiece of Zynora Metropolis. Follow the North Highway past Frostpeak Pass to reach Glacierheim Polar Outpost, East Highway to Hearthstone Village & Sunspire Desert, West Road to Emerald Wilds & Aethelgard Castle, or South Boulevard to the Azure Marina!',
    });
  }

  // Surrounding Sculpted Downtown Skyscrapers & Hotels (all cleanly set back from X=0 & Z=22 boulevards!)
  const skylineSpecs: [number, number, number, number, number, 'aurora' | 'stepped' | 'cantilever' | 'hotel'][] = [
    [-56, -46, 16, 16, 44, 'stepped'],
    [32, -46, 18, 16, 48, 'aurora'],
    [-38, 0, 16, 14, 34, 'hotel'],
    [34, 0, 16, 14, 38, 'cantilever'],
    [-86, -46, 18, 18, 42, 'cantilever'],
    [88, -46, 18, 16, 40, 'stepped'],
    [-86, 2, 16, 16, 28, 'hotel'],
    [88, 2, 16, 16, 32, 'aurora'],
    [-36, -124, 18, 16, 36, 'stepped'],
    [36, -124, 18, 16, 34, 'hotel'],
  ];
  for (const [sx, sz, sw, sd, sh, st] of skylineSpecs) {
    if (owns(sx, sz)) {
      addSculptedSkyscraper(out, sx, sz, sw, sd, sh, st, mats, castShadow);
    }
  }

  // ==========================================================================
  // 3. SHOPPING & ENTERTAINMENT DISTRICT — GRAND MULTI-STOREY GALLERIA MALL
  // ==========================================================================
  if (owns(156, 22)) {
    const mallX = 156;
    const mallZ = 22;
    const mallW = 38;
    const mallD = 28;
    const mallH = 12.6;
    const mezzY = 5.2;

    const { y, g } = addEnterableHall(out, {
      id: 'galleria-mall',
      name: 'Zynora Galleria Grand Shopping Mall',
      x: mallX,
      z: mallZ,
      width: mallW,
      depth: mallD,
      height: mallH,
      doorWidth: 6.4,
      wallMat: mats.marble,
      floorMat: mats.marble,
      roofMat: mats.clearGlass,
      trimMat: mats.steel,
      glassMat: mats.clearGlass,
      lightMat: mats.glowGold,
      warmthBonusC: 10,
      castShadow,
    });

    // Architectural Skylight Glass Atrium Dome & Glowing Mall Facade Sign
    const skylightArch = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 24, 12, 1, false, 0, Math.PI),
      mats.clearGlass
    );
    skylightArch.rotation.z = Math.PI / 2;
    skylightArch.position.set(0, mallH + 0.35, 0);
    g.add(skylightArch);

    const facadeSign = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.35, 0.32), mats.glowCyan);
    facadeSign.position.set(0, mallH - 1.35, mallD * 0.5 + 0.25);
    g.add(facadeSign);

    // Grand Entrance Fountain Plaza outside the South Doorway (z = +20.2 local)
    const plazaPad = new THREE.Mesh(new THREE.BoxGeometry(22, 0.16, 10), mats.marble);
    plazaPad.position.set(0, 0.08, mallD * 0.5 + 5.2);
    plazaPad.receiveShadow = true;
    const plazaRim = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.52, 18), mats.marble);
    plazaRim.position.set(-7.2, 0.34, mallD * 0.5 + 5.6);
    const plazaWater = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.14, 18), mats.poolWater);
    plazaWater.position.set(-7.2, 0.58, mallD * 0.5 + 5.6);
    const plazaSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 1.9, 10), mats.glowCyan);
    plazaSpire.position.set(-7.2, 1.4, mallD * 0.5 + 5.6);
    g.add(plazaPad, plazaRim, plazaWater, plazaSpire);
    out.circleColliders.push({ id: 'mall-plaza-fountain', x: mallX - 7.2, z: mallZ + mallD * 0.5 + 5.6, radius: 2.85 });

    // Outdoor Paved Mall Parking Area (South of Entrance Plaza, localZ = +23.5) with Bay Markings & Curbs
    const parkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.88 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.72 });
    const mallParking = new THREE.Mesh(new THREE.BoxGeometry(34, 0.1, 13.5), parkMat);
    mallParking.position.set(0, 0.04, mallD * 0.5 + 17.6);
    mallParking.receiveShadow = true;
    g.add(mallParking);
    for (let b = -4; b <= 4; b++) {
      const bx = b * 3.6;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 5.4), stripeMat);
      stripe.position.set(bx, 0.11, mallD * 0.5 + 21.2);
      g.add(stripe);
      if (b < 4) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.28), mats.concrete);
        curb.position.set(bx + 1.8, 0.16, mallD * 0.5 + 23.4);
        g.add(curb);
      }
    }

    // Central Atrium Information Desk & Illuminated Floor Directory Board (offset to -4.6 so entrance stays wide open!)
    const infoDesk = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 1.08, 16), mats.darkTimber);
    infoDesk.position.set(-4.6, 0.62, 10.0);
    const infoTop = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.66, 0.1, 16), mats.marble);
    infoTop.position.set(-4.6, 1.2, 10.0);
    const dirFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.35, 1.45), mats.steel);
    dirFrame.position.set(-6.8, 1.28, 10.0);
    const dirScreen = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.75, 1.22), mats.glowCyan);
    dirScreen.position.set(-6.8, 1.42, 10.0);
    g.add(infoDesk, infoTop, dirFrame, dirScreen);

    // --- WALKABLE 2ND-FLOOR MEZZANINE BALCONY (U-SHAPED UPPER GALLERY AT y + 5.2m) ---
    const addWalkableSlab = (id: string, lx: number, lz: number, sw: number, sd: number, topRelY: number, thick = 0.36) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, thick, sd), mats.marble);
      slab.position.set(lx, topRelY - thick * 0.5, lz);
      slab.receiveShadow = true;
      slab.castShadow = castShadow;
      g.add(slab);
      out.boxColliders.push({
        id: `walkable-${id}`,
        minX: mallX + lx - sw * 0.5,
        maxX: mallX + lx + sw * 0.5,
        minZ: mallZ + lz - sd * 0.5,
        maxZ: mallZ + lz + sd * 0.5,
        minY: y + topRelY - thick - 0.1,
        height: y + topRelY,
      });
    };

    // North Showroom Balcony (full width 36.8m × 9.2m), West Gallery (6.8m × 18m), East Gallery (6.8m × 18m)
    addWalkableSlab('mall-mezz-north', 0, -9.0, 36.8, 9.2, mezzY);
    addWalkableSlab('mall-mezz-west', -15.0, 4.4, 6.8, 17.8, mezzY);
    addWalkableSlab('mall-mezz-east', 15.0, 4.4, 6.8, 17.8, mezzY);

    // Mezzanine Steel Support Columns + Glass Safety Balustrades
    for (const cx of [-11.5, 11.5]) {
      for (const cz of [-4.4, 4.2, 11.2]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, mezzY, 10), mats.steel);
        pillar.position.set(cx, mezzY * 0.5, cz);
        pillar.castShadow = castShadow;
        g.add(pillar);
      }
    }
    const addRail = (lx: number, lz: number, rw: number, rd: number) => {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.08, rd), mats.clearGlass);
      glass.position.set(lx, mezzY + 0.54, lz);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.04, 0.08, rd + 0.04), mats.steel);
      topBar.position.set(lx, mezzY + 1.1, lz);
      g.add(glass, topBar);
    };
    // North balcony railings split around the Grand Staircase landing (-2.8 .. +2.8)
    addRail(-7.2, -4.45, 8.6, 0.12);
    addRail(7.2, -4.45, 8.6, 0.12);
    addRail(-11.65, 4.4, 0.12, 17.6);
    addRail(11.65, 4.4, 0.12, 17.6);

    // --- GRAND CLIMBABLE CENTRAL STAIRCASE (12 smooth 0.433m risers from ground up to 2nd Floor!) ---
    const stairSteps = 12;
    const stairW = 5.4;
    const stepDepth = 0.78;
    const stairStartZ = 4.55; // Bottom step facing the South atrium entrance
    for (let s = 0; s < stairSteps; s++) {
      const stepTopY = ((s + 1) / stairSteps) * mezzY;
      const stepZ = stairStartZ - s * stepDepth;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stairW, 0.24, stepDepth + 0.08), mats.timberPlank);
      tread.position.set(0, stepTopY - 0.12, stepZ);
      tread.receiveShadow = true;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(stairW - 0.12, stepTopY, 0.12), mats.steel);
      riser.position.set(0, stepTopY * 0.5, stepZ - stepDepth * 0.44);
      g.add(tread, riser);
      out.boxColliders.push({
        id: `walkable-mall-stair-${s}`,
        minX: mallX - stairW * 0.5,
        maxX: mallX + stairW * 0.5,
        minZ: mallZ + stepZ - stepDepth * 0.55,
        maxZ: mallZ + stepZ + stepDepth * 0.55,
        minY: y,
        height: y + stepTopY,
      });
    }
    // Sleek Angled Glass Stair Balustrades flanking the Grand Staircase
    for (const sx of [-stairW * 0.5 - 0.08, stairW * 0.5 + 0.08]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, stairSteps * stepDepth + 1.2), mats.steel);
      stringer.position.set(sx, mezzY * 0.5 + 0.35, stairStartZ - (stairSteps * stepDepth) * 0.45);
      stringer.rotation.x = Math.atan2(mezzY, stairSteps * stepDepth);
      g.add(stringer);
    }

    // --- STORE 1: FASHION BOUTIQUE (GROUND WEST WING, x ≈ -14.2, z ≈ 1.0) ---
    const fashionHeader = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 10.5), mats.glowPurple);
    fashionHeader.position.set(-18.2, 3.8, 0.5);
    g.add(fashionHeader);
    // 3 Sculpted Stylized Mannequins on Illuminated Pedestals
    const outfitColors = ['#EC4899', '#3B82F6', '#F59E0B'];
    for (let m = 0; m < 3; m++) {
      const mz = -3.2 + m * 3.4;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.34, 12), mats.marble);
      ped.position.set(-14.6, 0.35, mz);
      const torsoMat = new THREE.MeshStandardMaterial({ color: outfitColors[m], roughness: 0.58 });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.95, 10), torsoMat);
      torso.position.set(-14.6, 1.32, mz);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mats.marble);
      head.position.set(-14.6, 2.02, mz);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.55, 6), mats.steel);
      stand.position.set(-14.6, 0.68, mz);
      g.add(ped, stand, torso, head);
    }
    // Clothing Racks with Colorful Hanging Garments + Boutique Counter
    for (const rz of [-4.6, 5.2]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.2, 8), mats.steel);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(-15.5, 1.55, rz);
      g.add(rail);
      for (let h = 0; h < 5; h++) {
        const coat = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.85, 0.42),
          new THREE.MeshStandardMaterial({ color: outfitColors[h % outfitColors.length], roughness: 0.72 })
        );
        coat.position.set(-16.6 + h * 0.55, 1.1, rz);
        g.add(coat);
      }
    }
    const fashionCounter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.05, 3.6), mats.darkTimber);
    fashionCounter.position.set(-16.8, 0.7, 0.2);
    g.add(fashionCounter);
    // Fashion Boutique Changing Room Booths + Folded-Garment Shelving Towers
    const curtainBoothMat = new THREE.MeshStandardMaterial({ color: '#9D174D', roughness: 0.82 });
    for (const cz of [-6.8, 7.6]) {
      const boothL = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.45, 0.12), mats.marble);
      boothL.position.set(-17.8, 1.32, cz - 0.85);
      const boothR = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.45, 0.12), mats.marble);
      boothR.position.set(-17.8, 1.32, cz + 0.85);
      const boothCurtain = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.15, 1.56), curtainBoothMat);
      boothCurtain.position.set(-16.95, 1.22, cz);
      g.add(boothL, boothR, boothCurtain);
    }

    // --- STORE 2: ELECTRONICS & TECH STORE (GROUND EAST WING, x ≈ +14.2, z ≈ 1.0) ---
    const techHeader = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 10.5), mats.glowCyan);
    techHeader.position.set(18.2, 3.8, 0.5);
    g.add(techHeader);
    // Illuminated Oak & Steel Display Tables with Laptops, Smartphones, Headphones, Cameras & Consoles
    for (let t = 0; t < 3; t++) {
      const tz = -3.4 + t * 3.5;
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.92, 1.25), mats.timberPlank);
      tbl.position.set(14.8, 0.62, tz);
      g.add(tbl);
      // Sculpted Laptops / Smart Displays + Smartphones + Headphone Stands
      for (const dx of [-0.65, 0.55]) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.3), mats.steel);
        base.position.set(14.8 + dx, 1.1, tz);
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.04), mats.glowCyan);
        screen.position.set(14.8 + dx, 1.25, tz - 0.14);
        screen.rotation.x = -0.22;
        g.add(base, screen);
      }
      const phoneStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.05), mats.glowCyan);
      phoneStand.position.set(14.8, 1.2, tz + 0.34);
      phoneStand.rotation.x = -0.3;
      const hpStand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.28, 8), mats.steel);
      hpStand.position.set(14.8 - 0.1, 1.22, tz - 0.34);
      const hpArc = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12, Math.PI), mats.terracotta);
      hpArc.position.set(14.8 - 0.1, 1.36, tz - 0.34);
      g.add(phoneStand, hpStand, hpArc);
    }
    // Giant Wall Display TVs + Studio Tower Speakers inside Electronics Store
    for (const tz of [-2.4, 2.4]) {
      const wallTv = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 2.8), mats.glowCyan);
      wallTv.position.set(18.1, 2.1, tz);
      const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.42), mats.steel);
      speaker.position.set(17.9, 0.8, tz + 1.85);
      g.add(wallTv, speaker);
    }

    // --- STORE 3: FURNITURE & HOME SHOWROOM (2ND FLOOR MEZZANINE NORTH, y = mezzY) ---
    const furnHeader = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.72, 0.24), mats.glowGold);
    furnHeader.position.set(0, mezzY + 4.4, -13.3);
    g.add(furnHeader);
    // Staged Designer Living Set (Sofa + Table + Lamp) on West Mezzanine North
    const showSofa = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.82, 1.15), mats.terracotta);
    showSofa.position.set(-6.5, mezzY + 0.42, -10.8);
    const showSofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.58, 0.26), mats.terracotta);
    showSofaBack.position.set(-6.5, mezzY + 0.96, -11.25);
    const showTable = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 0.95), mats.timberPlank);
    showTable.position.set(-6.5, mezzY + 0.24, -8.8);
    // Staged Oak Bed Vignette on East Mezzanine North
    const showBed = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.58, 2.3), mats.darkTimber);
    showBed.position.set(6.8, mezzY + 0.3, -10.2);
    const showMatt = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.28, 2.05), mats.marble);
    showMatt.position.set(6.8, mezzY + 0.72, -10.2);
    const showDesk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.02, 1.1), mats.darkTimber);
    showDesk.position.set(0, mezzY + 0.52, -11.4);
    g.add(showSofa, showSofaBack, showTable, showBed, showMatt, showDesk);

    // --- STORE 3B: WONDERBOX TOY & HOBBY EMPORIUM (2ND FLOOR MEZZANINE WEST, Colorful Shelves, Plushies, Toy Cars & Blocks) ---
    const toySignMat = new THREE.MeshStandardMaterial({ color: '#F43F5E', emissive: '#E11D48', emissiveIntensity: 0.7, roughness: 0.3 });
    const toyBlueMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.45 });
    const toyYellowMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.45 });
    const toyMintMat = new THREE.MeshStandardMaterial({ color: '#34D399', roughness: 0.45 });
    const toyPlushMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.85 });
    const toyHeader = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 8.2), toySignMat);
    toyHeader.position.set(-18.1, mezzY + 3.7, 2.5);
    g.add(toyHeader);
    // Colorful Toy Display Shelves & Play Table on 2F West Mezzanine
    for (let ts = 0; ts < 3; ts++) {
      const sz = -0.5 + ts * 3.0;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 2.2), mats.marble);
      shelf.position.set(-17.4, mezzY + 1.1, sz);
      g.add(shelf);
      // Colorful stacking blocks, miniature red/blue toy cars & teddy plushies on shelves
      const blockA = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), toyYellowMat);
      blockA.position.set(-16.95, mezzY + 1.55, sz - 0.55);
      const blockB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), toyBlueMat);
      blockB.position.set(-16.95, mezzY + 1.9, sz - 0.52);
      const toyCar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.58), toySignMat);
      toyCar.position.set(-16.95, mezzY + 1.48, sz + 0.15);
      const plushBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), toyPlushMat);
      plushBody.position.set(-16.95, mezzY + 1.54, sz + 0.72);
      const plushHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), toyPlushMat);
      plushHead.position.set(-16.95, mezzY + 1.84, sz + 0.72);
      const robotBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.26), toyMintMat);
      robotBox.position.set(-16.95, mezzY + 0.92, sz);
      g.add(blockA, blockB, toyCar, plushBody, plushHead, robotBox);
    }
    const toyTable = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.75, 14), toyYellowMat);
    toyTable.position.set(-13.8, mezzY + 0.38, 2.5);
    const toyTrain = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.85), toyBlueMat);
    toyTrain.position.set(-13.8, mezzY + 0.9, 2.5);
    g.add(toyTable, toyTrain);
    out.interactables.push({
      id: 'mall-toy-store-shop',
      title: 'WonderBox Toys & Hobby Emporium (2F)',
      subtitle: 'Colorful Toy Blocks, Plushies, Model Cars & Kaleidoscopes',
      actionLabel: 'Browse Toy Store',
      kind: 'shop',
      shopId: 'shop-toy-store',
      x: mallX - 14.2,
      y: y + mezzY + 1.1,
      z: mallZ + 2.5,
      radius: 4.5,
      bodyText: 'Explore colorful wooden building sets, miniature vehicles, plush companions, and starlight kaleidoscopes at WonderBox Toys!',
    });

    // --- STORE 4: GRAND FOOD COURT & SUPERMARKET GROCERY AISLES (GROUND NORTH & SOUTH-EAST ATRIUM) ---
    // 3 Illuminated Food Court Counters (Tokyo Ramen Bar, Artisan Burger Co., Gelato & Espresso)
    const fcColors = [mats.glowGold, mats.glowPurple, mats.glowCyan];
    for (let fc = 0; fc < 3; fc++) {
      const fcx = -11.2 + fc * 3.6;
      const fcCounter = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.12, 1.45), mats.darkTimber);
      fcCounter.position.set(fcx, 0.65, -10.8);
      const fcSign = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.46, 0.18), fcColors[fc]);
      fcSign.position.set(fcx, 3.05, -11.35);
      g.add(fcCounter, fcSign);
    }
    // 6 Grand Food Court Dining Table Sets with Chairs (Ground North-West & South-East Atrium)
    const fcTables: [number, number][] = [
      [-10.4, -7.2],
      [-7.2, -7.2],
      [-4.2, -7.2],
      [6.2, 8.2],
      [9.4, 8.2],
      [7.8, 10.8],
    ];
    for (const [tx, tz] of fcTables) {
      const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.28, 0.78, 8), mats.steel);
      tLeg.position.set(tx, 0.5, tz);
      const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 14), mats.marble);
      tTop.position.set(tx, 0.9, tz);
      g.add(tLeg, tTop);
      for (const dir of [-1, 1] as const) {
        const ch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.42), mats.terracotta);
        ch.position.set(tx + dir * 0.92, 0.34, tz);
        g.add(ch);
      }
    }

    // Stocked Supermarket Aisles + Glass-Door Refrigerated Cooler + Checkout Belt (Ground North-East)
    const prodColors = ['#EF4444', '#F59E0B', '#22C55E', '#38BDF8', '#A855F7'];
    for (let a = 0; a < 2; a++) {
      const az = -10.8 + a * 2.4;
      const aisle = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.85, 0.92), mats.steel);
      aisle.position.set(8.2, 1.05, az);
      g.add(aisle);
      for (let b = 0; b < 5; b++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, 0.34, 0.98),
          new THREE.MeshStandardMaterial({ color: prodColors[(a + b) % prodColors.length], roughness: 0.62 })
        );
        box.position.set(5.8 + b * 1.15, 1.52, az);
        g.add(box);
      }
    }
    const coolerCase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 0.85), mats.clearGlass);
    coolerCase.position.set(8.2, 1.2, -13.2);
    const checkoutBelt = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.96, 0.95), mats.darkTimber);
    checkoutBelt.position.set(5.6, 0.58, -6.2);
    g.add(coolerCase, checkoutBelt);

    // Indoor Atrium Palm Planters framing the Grand Entrance Promenade
    for (const [px, pz] of [
      [-6.8, 9.2],
      [6.8, 9.2],
      [-6.8, -1.5],
      [6.8, -1.5],
    ]) {
      const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 0.72, 12), mats.marble);
      planter.position.set(px, 0.46, pz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.8, 8), mats.darkTimber);
      trunk.position.set(px, 2.1, pz);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), mats.foliage);
      crown.position.set(px, 3.65, pz);
      g.add(planter, trunk, crown);
    }

    // Interactive Atrium Lounge Bench & VIP Gift Crate
    addInteractiveSeat(out, g, mats, {
      id: 'seat-galleria-cafe',
      label: 'Café Lumière Atrium Lounge',
      worldX: mallX - 6.8,
      worldY: y,
      worldZ: mallZ - 6.0,
      localX: -6.8,
      localY: 0.18,
      localZ: -6.0,
      yaw: 0,
      isBench: true,
    });
    addInteractiveChest(out, g, mats, {
      id: 'chest-galleria-vip',
      label: 'Galleria VIP Gift Crate',
      worldX: mallX + 14.5,
      worldY: y + mezzY,
      worldZ: mallZ + 8.5,
      localX: 14.5,
      localY: mezzY + 0.12,
      localZ: 8.5,
      yaw: -Math.PI / 2,
      rewardCredits: 220,
      rewardResources: { glass: 8, crystal: 3, cookedMeal: 3 },
    });

    out.interactables.push(
      {
        id: 'mall-fashion-shop',
        title: 'Zynora Couture Fashion Boutique',
        subtitle: 'Ground West Wing · Clothing, Outfits & Accessories',
        actionLabel: 'Browse Fashion Boutique',
        kind: 'shop',
        shopId: 'mall-fashion',
        x: mallX - 13.8,
        y: y + 1.2,
        z: mallZ + 0.4,
        radius: 4.4,
        xpReward: 25,
        bodyText: 'Shop designer apparel bundles, fine textiles, and luxury Zynora boutique editions.',
      },
      {
        id: 'mall-electronics-shop',
        title: 'Apex Tech & Electronics Store',
        subtitle: 'Ground East Wing · Laptops, Phones, Smart TVs & Gear',
        actionLabel: 'Shop Electronics & Tech',
        kind: 'shop',
        shopId: 'mall-electronics',
        x: mallX + 13.8,
        y: y + 1.2,
        z: mallZ + 0.4,
        radius: 4.4,
        xpReward: 25,
        bodyText: 'Purchase precision glass displays, smart tech hardware, and crystalline power cores.',
      },
      {
        id: 'mall-furniture-shop',
        title: 'Nordic Living Furniture Showroom (2F)',
        subtitle: '2nd-Floor Mezzanine · Home Furniture, Timber & Decor',
        actionLabel: 'Shop Furniture Showroom',
        kind: 'shop',
        shopId: 'mall-furniture',
        x: mallX,
        y: y + mezzY + 1.2,
        z: mallZ - 9.8,
        radius: 4.8,
        xpReward: 30,
        bodyText: 'Climb the grand mall staircase to explore premium home furniture materials, oak planks, marble stone, and glass.',
      },
      {
        id: 'galleria-cafe-dine',
        title: 'Café Lumière Atrium Bar',
        subtitle: 'Fresh Espresso & Pastry · Restores Hunger & Thirst',
        actionLabel: 'Dine at Café Lumière',
        kind: 'dine',
        x: mallX - 7.6,
        y: y + 1.2,
        z: mallZ - 7.8,
        radius: 4.2,
        xpReward: 35,
        bodyText: 'You enjoyed a warm artisanal meal and cold spring water at Café Lumière inside the Grand Mall!',
      },
      {
        id: 'galleria-fashion-shop',
        title: 'Galleria Supermarket & Emporium',
        subtitle: 'Ground North-East · Groceries, Provisions & City Supplies',
        actionLabel: 'Open Galleria Supermarket',
        kind: 'shop',
        shopId: 'shop-galleria',
        x: mallX + 7.6,
        y: y + 1.2,
        z: mallZ - 7.8,
        radius: 4.4,
        xpReward: 25,
        bodyText: 'Trade gathered ores, fish, and crops for Zynora Credits or purchase fresh groceries and city building supplies.',
      },
      {
        id: 'mall-delivery-dispatch',
        title: 'Galleria Express Courier Desk',
        subtitle: 'Central Atrium Info Desk · Playable Delivery Job (+85 ZC)',
        actionLabel: 'Start Express Delivery (+85 ZC)',
        kind: 'delivery-job',
        x: mallX - 4.6,
        y: y + 1.2,
        z: mallZ + 10.0,
        radius: 3.8,
        bodyText: 'Accept a priority boutique or tech parcel from the Galleria Atrium Desk and follow the live 3D GPS route to earn +85 ZC & +45 XP.',
        details: ['Earns +85 Zynora Credits & +45 XP on delivery', 'Activates live 3D GPS route guidance immediately'],
      }
    );
  }

  // Live Playable Football Pitch & Ferris Wheel (Entertainment District)
  if (owns(166, -54)) {
    const py = sampleContinuousHeight(166, -54);
    const pitchGroup = new THREE.Group();
    pitchGroup.position.set(166, py + 0.08, -54);
    const turf = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 22),
      new THREE.MeshStandardMaterial({ color: '#1F7A3E', roughness: 0.9 })
    );
    turf.rotation.x = -Math.PI / 2;
    turf.receiveShadow = true;
    pitchGroup.add(turf);

    // Goal frames at East & West ends
    for (const side of [-16, 16]) {
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8), mats.marble);
      postL.position.set(side, 1.4, -3.2);
      const postR = postL.clone();
      postR.position.z = 3.2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.5, 8), mats.marble);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(side, 2.8, 0);
      pitchGroup.add(postL, postR, bar);
    }

    // Ferris Wheel beside the Stadium
    const wheelTower = new THREE.Group();
    wheelTower.position.set(0, 0, -24);
    for (const lx of [-3.5, 3.5]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 16, 8), mats.steel);
      leg.position.set(lx, 7.6, 0);
      leg.rotation.z = lx < 0 ? -0.18 : 0.18;
      wheelTower.add(leg);
    }
    const wheelRing = new THREE.Group();
    wheelRing.position.set(0, 14.5, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.35, 10, 28), mats.glowCyan);
    wheelRing.add(rim);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.2, 21, 0.2), mats.steel);
      spoke.rotation.z = a;
      wheelRing.add(spoke);
      const pod = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 1.5), mats.glowGold);
      pod.position.set(Math.cos(a) * 10.5, Math.sin(a) * 10.5, 0);
      wheelRing.add(pod);
    }
    out.animatedSpinners.push({ obj: wheelRing, axis: 'z', speed: 0.28 });
    wheelTower.add(wheelRing);
    pitchGroup.add(wheelTower);

    out.group.add(pitchGroup);
    out.footballAnchor = { x: 166, y: py + 0.45, z: -54 };
  }

  // ==========================================================================
  // 4. WESTGATE INDUSTRIAL DISTRICT — ENTERABLE WORKSHOP, FURNACE & FORGE
  // ==========================================================================
  if (owns(-155, 42)) {
    const { y, g } = addEnterableHall(out, {
      id: 'industrial-forge',
      name: 'Westgate Forge & Smelting Workshop',
      x: -155,
      z: 42,
      width: 20,
      depth: 16,
      height: 6.8,
      doorWidth: 4.6,
      wallMat: mats.stoneBrick,
      floorMat: mats.concrete,
      roofMat: mats.steel,
      trimMat: mats.steel,
      glassMat: mats.clearGlass,
      lightMat: mats.glowGold,
      warmthBonusC: 14,
      castShadow,
    });

    // Physical Workbench, Glowing Smelting Furnace, and Blacksmith Anvil Forge!
    const furnace = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 2.2), mats.stoneBrick);
    furnace.position.set(-6.0, 1.6, -5.0);
    const furnaceGlow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.25), mats.glowGold);
    furnaceGlow.position.set(-6.0, 1.1, -3.85);
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.2), mats.steel);
    anvil.position.set(0, 0.58, -4.6);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 1.4), mats.timberPlank);
    bench.position.set(5.8, 0.54, -4.8);
    g.add(furnace, furnaceGlow, anvil, bench);

    addInteractiveChest(out, g, mats, {
      id: 'chest-westgate-ore',
      label: 'Westgate Smelter Ore Crate',
      worldX: -155 + 6.5,
      worldY: y,
      worldZ: 42 + 2.5,
      localX: 6.5,
      localY: 0.2,
      localZ: 2.5,
      yaw: Math.PI,
      rewardCredits: 180,
      rewardResources: { iron: 8, coal: 8, copper: 6, metal: 6 },
    });

    out.interactables.push(
      {
        id: 'industrial-forge-station',
        title: 'Westgate Furnace & Blacksmith Forge',
        subtitle: 'Smelt Iron/Copper/Gold · Forge Weapons, Armor & Pickaxes',
        actionLabel: 'Use Forge & Furnace',
        kind: 'workbench',
        x: -155,
        y: y + 1.2,
        z: 42 - 4.6,
        radius: 5.8,
        bodyText: 'Smelt raw ores mined from Zynora caverns and forge superior pickaxes, blades, shields, and thermal gear.',
      },
      {
        id: 'industrial-metal-shop',
        title: 'Westgate Metals & Supply Trader',
        subtitle: 'Sell Mined Ores · Buy Steel, Coal & Tools',
        actionLabel: 'Trade with Blacksmith',
        kind: 'shop',
        shopId: 'shop-forge',
        x: -155 - 5.2,
        y: y + 1.2,
        z: 42 + 1.8,
        radius: 4.2,
        bodyText: 'Sell your mined ores for Zynora Credits or purchase forged ingots and construction steel.',
      }
    );
  }

  // ==========================================================================
  // 5. HEARTHSTONE VILLAGES — ENTERABLE TAVERN, WINDMILLS & RIVER BRIDGES
  // ==========================================================================
  if (owns(370, 78)) {
    const { y, g } = addEnterableHall(out, {
      id: 'hearthstone-tavern',
      name: 'Hearthstone Village Tavern & Market Hall',
      x: 370,
      z: 78,
      width: 16,
      depth: 13,
      height: 5.5,
      doorWidth: 3.6,
      wallMat: mats.timberPlank,
      floorMat: mats.timberPlank,
      roofMat: mats.terracotta,
      trimMat: mats.darkTimber,
      glassMat: mats.clearGlass,
      lightMat: mats.glowGold,
      pitchedRoof: true,
      warmthBonusC: 12,
      castShadow,
    });

    const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 1.4), mats.stoneBrick);
    hearth.position.set(0, 1.3, -5.2);
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.1, 7), mats.glowGold);
    fire.position.set(0, 0.75, -4.4);
    g.add(hearth, fire);

    // Rotating Windcrest Stone Windmill right beside the village!
    const millY = sampleContinuousHeight(398, 72) - y;
    const mill = new THREE.Group();
    mill.position.set(28, millY, -6);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.9, 13.5, 10), mats.stoneBrick);
    tower.position.y = 6.75;
    tower.castShadow = castShadow;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.2, 10), mats.terracotta);
    cap.position.y = 15.1;
    const blades = new THREE.Group();
    blades.position.set(0, 11.8, 2.9);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 11.8, 0.14), mats.timberPlank);
      arm.rotation.z = (i * Math.PI) / 2;
      blades.add(arm);
    }
    out.animatedSpinners.push({ obj: blades, axis: 'z', speed: 0.65 });
    mill.add(tower, cap, blades);
    g.add(mill);
    out.circleColliders.push({ id: 'windcrest-mill', x: 398, z: 72, radius: 4.1 });

    addInteractiveSeat(out, g, mats, {
      id: 'seat-hearthstone-bench',
      label: 'Hearthstone Tavern Bench',
      worldX: 370 - 4.2,
      worldY: y,
      worldZ: 78 + 0.5,
      localX: -4.2,
      localY: 0.18,
      localZ: 0.5,
      yaw: Math.PI / 2,
      isBench: true,
    });
    addInteractiveChest(out, g, mats, {
      id: 'chest-hearthstone-harvest',
      label: 'Millbrook Granary Chest',
      worldX: 370 + 5.2,
      worldY: y,
      worldZ: 78 - 3.6,
      localX: 5.2,
      localY: 0.2,
      localZ: -3.6,
      yaw: 0,
      rewardCredits: 160,
      rewardResources: { wheat: 10, seeds: 10, cookedMeal: 3, wood: 10 },
    });

    // Welcoming Hearthstone Village Square Plaza Props (South of Tavern at Z ≈ 90..112, clear of road)
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.4, 8), mats.darkTimber);
    signPost.position.set(-14, 1.7, 27);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.68, 0.14), mats.timberPlank);
    signBoard.position.set(-14, 3.05, 27);
    const signLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.glowGold);
    signLantern.position.set(-12.8, 2.8, 27);
    g.add(signPost, signBoard, signLantern);

    // Two colorful village harvest stalls framing the square (at world X=354,Z=84 and X=386,Z=84)
    const stallAwningColors = ['#DC2626', '#059669'];
    for (let st = 0; st < 2; st++) {
      const sx = st === 0 ? -16 : 16;
      const stall = new THREE.Group();
      stall.position.set(sx, 0, 6);
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 1.4), mats.timberPlank);
      tbl.position.y = 0.48;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 0.15, 1.9),
        new THREE.MeshStandardMaterial({ color: stallAwningColors[st], roughness: 0.78 })
      );
      canopy.position.set(0, 2.55, 0.1);
      canopy.rotation.x = 0.16;
      for (const px of [-1.45, 1.45]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.55, 6), mats.darkTimber);
        post.position.set(px, 1.28, -0.55);
        stall.add(post);
      }
      stall.add(tbl, canopy);
      g.add(stall);
      out.circleColliders.push({
        id: `hearthstone-square-stall-${st}`,
        x: 370 + sx,
        z: 78 + 6,
        radius: 1.55,
      });
    }

    out.interactables.push(
      {
        id: 'village-tavern-meal',
        title: 'Hearthstone Tavern Hearth',
        subtitle: 'Hearty Harvest Stew · Restores Health & Hunger',
        actionLabel: 'Eat Harvest Stew',
        kind: 'dine',
        x: 370,
        y: y + 1.2,
        z: 78 - 3.6,
        radius: 4.2,
        xpReward: 35,
        bodyText: 'You warmed by the village hearth and shared fresh bread and golden wheat stew.',
      },
      {
        id: 'village-market-shop',
        title: 'Hearthstone Village Market Trader',
        subtitle: 'Buy Seeds, Food & Timber · Sell Farm Harvest',
        actionLabel: 'Open Village Market',
        kind: 'shop',
        shopId: 'shop-hearthstone',
        x: 370 + 4.4,
        y: y + 1.2,
        z: 78 + 1.8,
        radius: 4.2,
        bodyText: 'Trade fresh farm produce and timber with Hearthstone Village merchants.',
      },
      {
        id: 'village-farm-plot',
        title: 'Millbrook Community Farmland',
        subtitle: 'Harvest Golden Wheat & Plant Crops',
        actionLabel: 'Harvest Wheat',
        kind: 'farm',
        resourceId: 'wheat',
        resourceAmount: 5,
        x: 350,
        y: sampleContinuousHeight(350, 112) + 0.8,
        z: 112,
        radius: 5.5,
        xpReward: 30,
        bodyText: 'Gathered fresh golden wheat sheaves from the Millbrook terrace.',
      }
    );
  }

  // Stone Arch Highway Bridge over Silverwind River (X ≈ 278, Z ≈ 116)
  if (owns(278, 116)) {
    const bridgeG = new THREE.Group();
    bridgeG.position.set(278, 3.1, 116);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(42, 0.7, 11.5), mats.stoneBrick);
    deck.receiveShadow = true;
    deck.castShadow = castShadow;
    bridgeG.add(deck);
    for (const rz of [-5.4, 5.4]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(42, 1.15, 0.55), mats.stoneBrick);
      rail.position.set(0, 0.85, rz);
      bridgeG.add(rail);
    }
    out.group.add(bridgeG);
  }

  // ==========================================================================
  // 6. SUNSPIRE DESERT — ENTERABLE ANCIENT SUN TEMPLE & OASIS
  // ==========================================================================
  if (owns(545, 555)) {
    const { y, g } = addEnterableHall(out, {
      id: 'sunspire-temple',
      name: 'Sunspire Ancient Temple',
      x: 545,
      z: 555,
      width: 22,
      depth: 22,
      height: 8.2,
      doorWidth: 4.8,
      wallMat: mats.sandstone,
      floorMat: mats.sandstone,
      roofMat: mats.sandstone,
      trimMat: mats.glowGold,
      glassMat: mats.clearGlass,
      lightMat: mats.glowGold,
      warmthBonusC: -12, // Cool shaded stone temple protects from desert heat!
      castShadow,
    });

    // Stepped pyramid crown atop the enterable sandstone temple
    const pyr1 = new THREE.Mesh(new THREE.BoxGeometry(17, 4.2, 17), mats.sandstone);
    pyr1.position.y = 10.6;
    const pyr2 = new THREE.Mesh(new THREE.BoxGeometry(11, 4.0, 11), mats.sandstone);
    pyr2.position.y = 14.7;
    const sunOrb = new THREE.Mesh(new THREE.OctahedronGeometry(2.0, 0), mats.glowGold);
    sunOrb.position.y = 18.8;
    out.animatedSpinners.push({ obj: sunOrb, axis: 'y', speed: 0.9 });

    // Interior Sun Altar + Treasure Chest
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.2, 1.3, 8), mats.sandstone);
    altar.position.set(0, 0.7, -5.5);
    const altarGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), mats.glowGold);
    altarGem.position.set(0, 2.1, -5.5);
    out.animatedSpinners.push({ obj: altarGem, axis: 'y', speed: 1.4 });
    g.add(pyr1, pyr2, sunOrb, altar, altarGem);

    out.interactables.push({
      id: 'treasure-sunspire-altar',
      title: 'Sunspire Relic Chest',
      subtitle: 'Ancient Desert Treasure Vault',
      actionLabel: 'Open Sunspire Vault',
      kind: 'treasure',
      treasureId: 'sunspire-vault',
      x: 545,
      y: y + 1.4,
      z: 555 - 5.5,
      radius: 4.5,
      xpReward: 120,
      bodyText: 'You unlocked the Sunspire Relic Chest filled with gold ore, crystals, and ancient desert supplies!',
    });
  }

  // ==========================================================================
  // 7. GLACIERHEIM POLAR CONTINENT — ENTERABLE HEATED RESEARCH OUTPOST
  // ==========================================================================
  if (owns(-18, -740)) {
    const { y, g } = addEnterableHall(out, {
      id: 'polar-outpost',
      name: 'Glacierheim Polar Research Outpost',
      x: -18,
      z: -740,
      width: 16,
      depth: 14,
      height: 5.8,
      doorWidth: 3.4,
      wallMat: mats.darkTimber,
      floorMat: mats.timberPlank,
      roofMat: mats.snowRoof,
      trimMat: mats.steel,
      glassMat: mats.clearGlass,
      lightMat: mats.glowGold,
      pitchedRoof: true,
      warmthBonusC: 36, // Heated polar lodge brings -18°C straight to cozy +18°C!
      castShadow,
    });

    const heater = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 2.4, 10), mats.steel);
    heater.position.set(0, 1.2, -3.5);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 10), mats.glowGold);
    flame.position.set(0, 1.3, -2.6);
    g.add(heater, flame);

    out.interactables.push(
      {
        id: 'polar-outpost-hearth',
        title: 'Polar Thermal Stove & Bunk',
        subtitle: 'Warm up from Arctic Cold · Restore Health & Warmth',
        actionLabel: 'Warm By Thermal Stove',
        kind: 'camp',
        x: -18,
        y: y + 1.2,
        z: -740 - 3.2,
        radius: 4.5,
        xpReward: 35,
        bodyText: 'The thermal woodstove quickly warms your core temperature and restores your stamina.',
      },
      {
        id: 'polar-outpost-bench',
        title: 'Arctic Expedition Workbench',
        subtitle: 'Craft Thermal Parka & Polar Tools',
        actionLabel: 'Open Crafting Table',
        kind: 'workbench',
        x: -18 + 5.2,
        y: y + 1.2,
        z: -740 - 4.0,
        radius: 3.8,
        bodyText: 'Craft insulated polar parkas, tools, and survival supplies.',
      }
    );
  }

  // ==========================================================================
  // 8. AETHELGARD FANTASY KINGDOM — ENTERABLE STARLIGHT CASTLE GREAT HALL
  // ==========================================================================
  if (owns(-740, -560)) {
    const { y, g } = addEnterableHall(out, {
      id: 'aethelgard-castle',
      name: 'Aethelgard Starlight Castle',
      x: -740,
      z: -560,
      width: 26,
      depth: 22,
      height: 10.5,
      doorWidth: 5.4,
      wallMat: mats.stoneBrick,
      floorMat: mats.marble,
      roofMat: mats.roofSlate,
      trimMat: mats.glowPurple,
      glassMat: mats.clearGlass,
      lightMat: mats.glowPurple,
      warmthBonusC: 10,
      castShadow,
    });

    // Four Corner Castle Spires!
    for (const sx of [-13.2, 13.2]) {
      for (const sz of [-11.2, 11.2]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 22, 12), mats.stoneBrick);
        turret.position.set(sx, 11, sz);
        turret.castShadow = castShadow;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 9.5, 12), mats.roofSlate);
        spire.position.set(sx, 26.7, sz);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), mats.glowPurple);
        orb.position.set(sx, 32.0, sz);
        g.add(turret, spire, orb);
      }
    }

    // Arcane Enchanting Table inside Castle Great Hall
    const arcaneTable = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 1.15, 8), mats.steel);
    arcaneTable.position.set(0, 0.65, -5.5);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), mats.glowPurple);
    crystal.position.set(0, 2.2, -5.5);
    out.animatedSpinners.push({ obj: crystal, axis: 'y', speed: 1.5 });
    g.add(arcaneTable, crystal);

    out.interactables.push({
      id: 'aethelgard-arcane-forge',
      title: 'Starlight Arcane Crafting Altar',
      subtitle: 'Forge Starlight Blade, Arcane Staff & Crystal Gear',
      actionLabel: 'Use Arcane Altar',
      kind: 'workbench',
      x: -740,
      y: y + 1.4,
      z: -560 - 5.5,
      radius: 5.0,
      bodyText: 'Channel Aethelgard crystal energy to forge legendary fantasy blades, shields, and staffs.',
    });
  }

  // ==========================================================================
  // 9. AZURE COAST BEACH PAVILION & MARINA PIER
  // ==========================================================================
  if (owns(-15, 342)) {
    const { y } = addEnterableHall(out, {
      id: 'coastal-pavilion',
      name: 'Azure Coast Beach Pavilion & Dive Shop',
      x: -15,
      z: 342,
      width: 14,
      depth: 10,
      height: 4.8,
      doorWidth: 4.2,
      wallMat: mats.timberPlank,
      floorMat: mats.timberPlank,
      roofMat: mats.terracotta,
      trimMat: mats.marble,
      glassMat: mats.clearGlass,
      lightMat: mats.glowCyan,
      pitchedRoof: true,
      warmthBonusC: 4,
      castShadow,
    });

    // Wooden Marina Pier extending directly into the ocean for speedboats & fishing
    const pier = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.4, 38), mats.timberPlank);
    pier.position.set(6, 0.95, 370);
    pier.receiveShadow = true;
    out.group.add(pier);

    out.interactables.push({
      id: 'azure-marina-fishing',
      title: 'Azure Marina Fishing Pier',
      subtitle: 'Catch Fresh Ocean Fish for Survival Food',
      actionLabel: 'Cast Fishing Line',
      kind: 'fish',
      x: 6,
      y: 1.3,
      z: 384,
      radius: 5.2,
      bodyText: 'Cast your line off the timber marina pier into the clear turquoise coastal waters.',
    });
    void y;
  }

  // ==========================================================================
  // 10. SEAMLESS WALK-IN UNDERGROUND CAVE ARCHES & VAULTED CRYSTAL CAVERNS
  // ==========================================================================
  for (const cave of UNDERGROUND_CAVES) {
    if (owns(cave.chamberX, cave.chamberZ) || owns(cave.x, cave.z)) {
      // Build vaulted stone cavern dome roof & glowing crystal clusters over chamber
      const caveG = new THREE.Group();
      const surfY = sampleContinuousHeight(cave.x, cave.z);
      caveG.position.set(cave.chamberX, cave.floorY, cave.chamberZ);

      // Rocky cavern dome with open side facing the entry ramp!
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(cave.radius * 0.96, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
        mats.caveRock
      );
      dome.scale.set(1.0, 0.62, 1.0);
      dome.position.y = -0.5;
      caveG.add(dome);

      // Entrance timber mine portal frame at mouth
      const dx = cave.x - cave.chamberX;
      const dz = cave.z - cave.chamberZ;
      const frame = new THREE.Group();
      frame.position.set(dx, surfY - cave.floorY, dz);
      const beamL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.2, 0.65), mats.darkTimber);
      beamL.position.set(-2.8, 2.2, 0);
      const beamR = beamL.clone();
      beamR.position.x = 2.8;
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.7, 0.85), mats.darkTimber);
      topBeam.position.set(0, 4.6, 0);
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.45), mats.glowGold);
      lantern.position.set(0, 4.1, 0.5);
      frame.add(beamL, beamR, topBeam, lantern);
      caveG.add(frame);

      // Glowing subterranean crystal river & ancient stone columns inside cavern!
      const subRiver = new THREE.Mesh(new THREE.PlaneGeometry(cave.radius * 1.4, 3.8), mats.poolWater);
      subRiver.rotation.x = -Math.PI / 2;
      subRiver.position.set(0, 0.08, 0);
      caveG.add(subRiver);

      // Luminous crystal spires & carved ancient pillars illuminating the underground mine
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        const dist = cave.radius * 0.55;
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(0.85, 3.6 + (i % 3) * 1.1, 6),
          cave.biome === 'polar' ? mats.glowCyan : mats.glowPurple
        );
        spire.position.set(Math.cos(a) * dist, 1.6, Math.sin(a) * dist);
        spire.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.16;
        caveG.add(spire);

        if (i % 2 === 0) {
          const ruinCol = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 5.2, 8), mats.stoneBrick);
          ruinCol.position.set(Math.cos(a + 0.5) * (dist * 0.72), 2.5, Math.sin(a + 0.5) * (dist * 0.72));
          caveG.add(ruinCol);
        }
      }

      // Interactive 3D Hinged Cavern Relic Chest
      addInteractiveChest(out, caveG, mats, {
        id: `chest-${cave.id}`,
        label: `${cave.name} Ancient Relic Chest`,
        worldX: cave.chamberX,
        worldY: cave.floorY,
        worldZ: cave.chamberZ,
        localX: 0,
        localY: 0.12,
        localZ: 0,
        rewardCredits: 320,
        rewardResources: { crystal: 5, gold: 4, iron: 6, zynoraCore: 1 },
      });

      out.group.add(caveG);
      out.shelters.push({
        id: cave.id,
        name: cave.name,
        minX: cave.chamberX - cave.radius * 0.85,
        maxX: cave.chamberX + cave.radius * 0.85,
        minZ: cave.chamberZ - cave.radius * 0.85,
        maxZ: cave.chamberZ + cave.radius * 0.85,
        warmthBonusC: 6,
        floorY: cave.floorY,
      });
    }
  }

  // ==========================================================================
  // 11. UNDERWATER CORAL REEF, KELP FOREST & SUNKEN RUINS (SOUTHERN OCEAN)
  // ==========================================================================
  if (owns(-125, 495)) {
    const seaY = sampleContinuousHeight(-125, 495);
    const ruinG = new THREE.Group();
    ruinG.position.set(-125, seaY, 495);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 4.4, 10), mats.marble);
      pillar.position.set(Math.cos(a) * 6.5, 2.2, Math.sin(a) * 6.5);
      ruinG.add(pillar);
      // Submerged arch lintels & glowing coral clusters around temple perimeter
      const coral = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.85, 0),
        i % 2 === 0 ? mats.glowCyan : mats.glowPurple
      );
      coral.position.set(Math.cos(a + 0.3) * 8.4, 0.7, Math.sin(a + 0.3) * 8.4);
      ruinG.add(coral);
      // Tall swaying sea-kelp stalks
      const kelp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 4.5, 6), mats.foliage);
      kelp.position.set(Math.cos(a - 0.25) * 10.5, 2.25, Math.sin(a - 0.25) * 10.5);
      ruinG.add(kelp);
    }
    const archTop = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.42, 8, 24), mats.sandstone);
    archTop.rotation.x = Math.PI / 2;
    archTop.position.y = 4.4;
    const pearl = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mats.glowCyan);
    pearl.position.set(0, 2.2, 0);
    out.animatedSpinners.push({ obj: pearl, axis: 'y', speed: 1.2 });
    ruinG.add(archTop, pearl);

    addInteractiveChest(out, ruinG, mats, {
      id: 'chest-sunken-coral-vault',
      label: 'Sunken Coral Relic Vault',
      worldX: -125,
      worldY: seaY,
      worldZ: 495,
      localX: 0,
      localY: 0.12,
      localZ: 0,
      rewardCredits: 400,
      rewardResources: { crystal: 6, gold: 5, zynoraCore: 2 },
    });
    out.group.add(ruinG);
  }

  return out;
}
