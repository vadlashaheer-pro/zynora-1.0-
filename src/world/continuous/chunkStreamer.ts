import * as THREE from 'three';
import type {
  WorldBoxCollider,
  WorldCircleCollider,
  WorldInteractable,
} from '../types';
import { createSeededRandom } from '../regions/sharedProps';
import { disposeSceneSubtree } from '../regionManager';
import {
  buildChunkLandmarks,
  createSharedLandmarkMaterials,
  type InteractiveChestHandle,
  type InteractiveDoorHandle,
  type SharedLandmarkMaterials,
  type ShelterZone,
} from './landmarkBuilders';
import {
  CHUNK_SIZE,
  CONTINUOUS_WORLD_HALF_SIZE,
  WATER_LEVEL,
  sampleContinuousTerrain,
  sampleTerrainVertexColor,
  type ContinuousBiomeId,
} from './worldBiomeMath';
import { WORLD_SEASONS, type WorldSeasonId } from './livingUniverseState';
import { mergeStaticGroupMeshes } from './staticMeshBatcher';

const _tintColor = new THREE.Color();
const _seasonTarget = new THREE.Color();
const _snowTint = new THREE.Color('#DCEBF5');

/**
 * Builds a crossed 3-blade grass tuft geometry pivoted cleanly at Y = 0
 * so GPU wind sway bends the upper blades while roots stay grounded.
 */
function createGrassClumpGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const blades = 3;
  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const hw = 0.24;
    const h = 0.72;
    const lean = 0.08 * (b === 1 ? -1 : 1);
    // Lower quad (2 tris) + tapered tip triangle
    const x0 = -hw * ca;
    const z0 = -hw * sa;
    const x1 = hw * ca;
    const z1 = hw * sa;
    const xm = lean * sa;
    const zm = -lean * ca;
    // Left base, right base, tip
    positions.push(x0, 0, z0, x1, 0, z1, xm, h, zm);
    normals.push(-sa, 0.55, ca, -sa, 0.55, ca, -sa, 0.85, ca);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Injects traveling GPU wind sway into any PBR MeshStandardMaterial used with InstancedMesh.
 * Keeps full shadows, lighting, fog, and per-instance colors with zero JS per-frame loops.
 */
function applyWindSwayToMaterial(
  mat: THREE.MeshStandardMaterial,
  timeUniform: { value: number },
  windUniform: { value: number },
  swayAmp: number,
  isGrass = false
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uWindStrength = windUniform;
    shader.vertexShader = `uniform float uWindTime;\nuniform float uWindStrength;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
       #else
         vec3 instOrigin = vec3(0.0);
       #endif
       float windPhase = instOrigin.x * 0.14 + instOrigin.z * 0.11 + uWindTime * (1.55 + uWindStrength * 1.4);
       float swayWeight = ${isGrass ? 'clamp(position.y * 1.35, 0.0, 1.0)' : 'clamp((position.y + 2.4) * 0.22, 0.0, 1.0)'};
       float gust = (sin(windPhase) * 0.65 + cos(windPhase * 1.9 + instOrigin.z * 0.25) * 0.35);
       float amp = ${swayAmp.toFixed(3)} * (0.28 + uWindStrength * 0.95) * swayWeight;
       transformed.x += gust * amp;
       transformed.z += sin(windPhase * 0.85 + 1.2) * amp * 0.55;`
    );
  };
}

function createTerrainDetailTextures(maxAniso: number): {
  detailMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cctx = colCanvas.getContext('2d')!;
  cctx.fillStyle = '#EAEAEA';
  cctx.fillRect(0, 0, size, size);

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bctx = bmpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  let s = 13379;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3.5;
    const v = Math.floor(210 + (rand() - 0.5) * 52);
    cctx.fillStyle = `rgb(${v},${v},${v})`;
    cctx.fillRect(x, y, r, r);
    const bv = Math.floor(128 + (rand() - 0.5) * 110);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, r * 1.15, r * 1.15);
  }

  const detailMap = new THREE.CanvasTexture(colCanvas);
  detailMap.wrapS = detailMap.wrapT = THREE.RepeatWrapping;
  detailMap.repeat.set(8, 8);
  detailMap.colorSpace = THREE.SRGBColorSpace;
  detailMap.anisotropy = Math.min(8, maxAniso);

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 8);
  bumpMap.anisotropy = Math.min(8, maxAniso);

  return { detailMap, bumpMap };
}

function createWaterRippleTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const wave =
        Math.sin((x / size) * Math.PI * 6) * 0.5 +
        Math.cos((y / size) * Math.PI * 8 + Math.sin((x / size) * Math.PI * 4)) * 0.5;
      const g = Math.floor(128 + wave * 68);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * ZYNORA WORLD 2.0 — SEAMLESS BACKGROUND CHUNK STREAMING ENGINE
 *
 * Streams 96m x 96m terrain, water, instanced biome vegetation, mineable 3D ore deposits,
 * and enterable landmark buildings smoothly around the player as they walk, ride, or drive
 * across the entire 2.4km x 2.4km continuous continent — ZERO loading screens, ZERO teleports.
 */

export type MineableNodeResource =
  | 'wood'
  | 'stone'
  | 'coal'
  | 'iron'
  | 'copper'
  | 'gold'
  | 'crystal'
  | 'zynoraCore'
  | 'sand'
  | 'snow'
  | 'berries';

export interface MineableWorldNode {
  id: string;
  chunkKey: string;
  resource: MineableNodeResource;
  label: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  amount: number;
  minPickaxeTier: number; // 0 = hand/any, 1 = stone pick, 2 = iron pick
  mesh: THREE.Object3D;
  mined: boolean;
}

interface StreamedChunk {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  boxColliders: WorldBoxCollider[];
  circleColliders: WorldCircleCollider[];
  interactables: WorldInteractable[];
  shelters: ShelterZone[];
  doors: InteractiveDoorHandle[];
  chests: InteractiveChestHandle[];
  mineNodes: MineableWorldNode[];
  animatedSpinners: { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[];
  footballAnchor?: { x: number; y: number; z: number };
}

function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

const _dummy = new THREE.Object3D();

export class ContinuousChunkStreamer {
  public readonly root = new THREE.Group();
  public readonly activeBoxColliders: WorldBoxCollider[] = [];
  public readonly activeCircleColliders: WorldCircleCollider[] = [];
  public readonly activeInteractables: WorldInteractable[] = [];
  public readonly activeShelters: ShelterZone[] = [];
  public readonly activeMineNodes: MineableWorldNode[] = [];
  public footballAnchor: { x: number; y: number; z: number } | null = null;

  private chunks = new Map<string, StreamedChunk>();
  private minedNodeIds = new Set<string>();
  private openedChestIds = new Set<string>();
  private doorStates = new Map<string, boolean>();
  private landmarkMats: SharedLandmarkMaterials;
  private terrainDetailTex: THREE.CanvasTexture;
  private terrainBumpTex: THREE.CanvasTexture;
  private waterRippleTex: THREE.CanvasTexture;
  private waterTimeUniform = { value: 0 };
  private foliageWindUniform = { value: 0.35 };
  private currentSeason: WorldSeasonId = 'spring';
  private terrainMat: THREE.MeshStandardMaterial;
  private waterMat: THREE.MeshPhysicalMaterial;
  private iceWaterMat: THREE.MeshPhysicalMaterial;
  private trunkMat: THREE.MeshStandardMaterial;
  private birchTrunkMat: THREE.MeshStandardMaterial;
  private palmTrunkMat: THREE.MeshStandardMaterial;
  private pineMat: THREE.MeshStandardMaterial;
  private oakMat: THREE.MeshStandardMaterial;
  private birchLeafMat: THREE.MeshStandardMaterial;
  private blossomLeafMat: THREE.MeshStandardMaterial;
  private palmLeafMat: THREE.MeshStandardMaterial;
  private fruitOrbMat: THREE.MeshStandardMaterial;
  private snowPineMat: THREE.MeshStandardMaterial;
  private cactusMat: THREE.MeshStandardMaterial;
  private fantasyLeafMat: THREE.MeshStandardMaterial;
  private grassMat: THREE.MeshStandardMaterial;
  private wildflowerMat: THREE.MeshStandardMaterial;
  private coralMat: THREE.MeshStandardMaterial;
  private rockMat: THREE.MeshStandardMaterial;
  private oreMats: Record<string, THREE.MeshStandardMaterial>;
  private sharedGeos: THREE.BufferGeometry[] = [];
  private trunkGeo: THREE.CylinderGeometry;
  private pineCrownGeo: THREE.ConeGeometry;
  private oakCrownGeo: THREE.DodecahedronGeometry;
  private palmFrondGeo: THREE.ConeGeometry;
  private fruitOrbGeo: THREE.SphereGeometry;
  private grassGeo: THREE.BufferGeometry;
  private wildflowerGeo: THREE.OctahedronGeometry;
  private rockGeo: THREE.DodecahedronGeometry;
  private oreGeo: THREE.OctahedronGeometry;
  private lampPoleGeo: THREE.CylinderGeometry;
  private coralGeo: THREE.DodecahedronGeometry;

  private streamRadius: number;
  private castShadow: boolean;
  private dirtyRegistry = true;
  private lastCenterCx = 99999;
  private lastCenterCz = 99999;
  private buildCooldown = 0;

  constructor(options: {
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    initialMinedIds?: string[];
  }) {
    this.streamRadius = options.isSoftwareGl ? 1 : 2;
    this.castShadow = !options.isSoftwareGl;
    if (options.initialMinedIds) {
      options.initialMinedIds.forEach((id) => this.minedNodeIds.add(id));
    }

    this.landmarkMats = createSharedLandmarkMaterials(options.maxAnisotropy);
    const { detailMap, bumpMap } = createTerrainDetailTextures(options.maxAnisotropy);
    this.terrainDetailTex = detailMap;
    this.terrainBumpTex = bumpMap;
    this.waterRippleTex = createWaterRippleTexture(options.maxAnisotropy);

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.terrainDetailTex,
      bumpMap: this.terrainBumpTex,
      bumpScale: 0.24,
      roughness: 0.86,
      metalness: 0.04,
      envMapIntensity: 0.55,
    });

    this.waterMat = new THREE.MeshPhysicalMaterial({
      color: '#179AC8',
      roughness: 0.09,
      metalness: 0.14,
      bumpMap: this.waterRippleTex,
      bumpScale: 0.18,
      transparent: true,
      opacity: 0.8,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.35,
      side: THREE.DoubleSide,
    });
    const waterTimeRef = this.waterTimeUniform;
    this.waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = waterTimeRef;
      shader.vertexShader = `uniform float uWaterTime;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 worldPosW = modelMatrix * vec4(transformed, 1.0);
         transformed.y += sin(worldPosW.x * 0.14 + uWaterTime * 1.8) * 0.11 + cos(worldPosW.z * 0.16 + uWaterTime * 1.45) * 0.09;`
      );
    };

    this.iceWaterMat = new THREE.MeshPhysicalMaterial({
      color: '#CBE7F8',
      roughness: 0.2,
      metalness: 0.14,
      clearcoat: 0.92,
      envMapIntensity: 1.15,
    });

    this.trunkMat = new THREE.MeshStandardMaterial({ color: '#63432B', roughness: 0.9 });
    this.birchTrunkMat = new THREE.MeshStandardMaterial({ color: '#E2E0D8', roughness: 0.82 });
    this.palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#8A623B', roughness: 0.88 });
    this.pineMat = new THREE.MeshStandardMaterial({ color: '#1F5C3B', roughness: 0.85 });
    this.oakMat = new THREE.MeshStandardMaterial({ color: '#398C47', roughness: 0.84 });
    this.birchLeafMat = new THREE.MeshStandardMaterial({ color: '#78BA4E', roughness: 0.82 });
    this.blossomLeafMat = new THREE.MeshStandardMaterial({ color: '#F7A8C4', roughness: 0.76 });
    this.palmLeafMat = new THREE.MeshStandardMaterial({ color: '#2F9447', roughness: 0.78 });
    this.fruitOrbMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      emissive: '#7F1D1D',
      emissiveIntensity: 0.16,
      roughness: 0.42,
    });
    this.snowPineMat = new THREE.MeshStandardMaterial({ color: '#BFD8E6', roughness: 0.86 });
    this.cactusMat = new THREE.MeshStandardMaterial({ color: '#3F8448', roughness: 0.82 });
    this.fantasyLeafMat = new THREE.MeshStandardMaterial({
      color: '#8B5CF6',
      emissive: '#6D28D9',
      emissiveIntensity: 0.58,
      roughness: 0.55,
    });
    this.grassMat = new THREE.MeshStandardMaterial({
      color: '#6BB852',
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    this.wildflowerMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.65,
      emissive: '#1E293B',
      emissiveIntensity: 0.08,
    });

    // Attach shared GPU wind-sway vertex shader to living grass & tree canopies
    applyWindSwayToMaterial(this.grassMat, this.waterTimeUniform, this.foliageWindUniform, 0.22, true);
    applyWindSwayToMaterial(this.wildflowerMat, this.waterTimeUniform, this.foliageWindUniform, 0.18, true);
    applyWindSwayToMaterial(this.oakMat, this.waterTimeUniform, this.foliageWindUniform, 0.24, false);
    applyWindSwayToMaterial(this.pineMat, this.waterTimeUniform, this.foliageWindUniform, 0.16, false);
    applyWindSwayToMaterial(this.birchLeafMat, this.waterTimeUniform, this.foliageWindUniform, 0.28, false);
    applyWindSwayToMaterial(this.blossomLeafMat, this.waterTimeUniform, this.foliageWindUniform, 0.26, false);
    applyWindSwayToMaterial(this.palmLeafMat, this.waterTimeUniform, this.foliageWindUniform, 0.34, false);
    applyWindSwayToMaterial(this.fantasyLeafMat, this.waterTimeUniform, this.foliageWindUniform, 0.22, false);
    applyWindSwayToMaterial(this.snowPineMat, this.waterTimeUniform, this.foliageWindUniform, 0.14, false);

    this.coralMat = new THREE.MeshStandardMaterial({
      color: '#F472B6',
      emissive: '#BE185D',
      emissiveIntensity: 0.22,
      roughness: 0.65,
    });
    this.rockMat = new THREE.MeshStandardMaterial({ color: '#6B7280', roughness: 0.9 });

    this.oreMats = {
      coal: new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.65, metalness: 0.25 }),
      iron: new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.42, metalness: 0.72 }),
      copper: new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.36, metalness: 0.78 }),
      gold: new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: '#CA8A04',
        emissiveIntensity: 0.32,
        roughness: 0.22,
        metalness: 0.92,
      }),
      crystal: new THREE.MeshStandardMaterial({
        color: '#C084FC',
        emissive: '#9333EA',
        emissiveIntensity: 0.85,
        roughness: 0.18,
      }),
      zynoraCore: new THREE.MeshStandardMaterial({
        color: '#22D3EE',
        emissive: '#06B6D4',
        emissiveIntensity: 1.25,
        roughness: 0.14,
      }),
      berries: new THREE.MeshStandardMaterial({ color: '#E11D48', roughness: 0.65 }),
    };

    this.trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 4.4, 7);
    this.pineCrownGeo = new THREE.ConeGeometry(2.4, 6.8, 7);
    this.oakCrownGeo = new THREE.DodecahedronGeometry(2.6, 1);
    this.palmFrondGeo = new THREE.ConeGeometry(3.1, 1.5, 6);
    this.fruitOrbGeo = new THREE.SphereGeometry(0.24, 6, 5);
    this.grassGeo = createGrassClumpGeometry();
    this.wildflowerGeo = new THREE.OctahedronGeometry(0.18, 0);
    this.rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
    this.oreGeo = new THREE.OctahedronGeometry(0.75, 0);
    this.lampPoleGeo = new THREE.CylinderGeometry(0.08, 0.12, 4.8, 6);
    this.coralGeo = new THREE.DodecahedronGeometry(0.78, 0);
    this.sharedGeos.push(
      this.trunkGeo,
      this.pineCrownGeo,
      this.oakCrownGeo,
      this.palmFrondGeo,
      this.fruitOrbGeo,
      this.grassGeo,
      this.wildflowerGeo,
      this.rockGeo,
      this.oreGeo,
      this.lampPoleGeo,
      this.coralGeo
    );
  }

  /**
   * Smoothly updates global terrain wetness, snow dusting, wind strength, and seasonal foliage hues.
   */
  public setEnvironmentState(
    season: WorldSeasonId,
    windStrength: number,
    wetness: number,
    snowCover: number,
    dt = 0.05
  ): void {
    this.currentSeason = season;
    const def = WORLD_SEASONS[season];
    const blend = Math.min(1, dt * 1.8);

    this.foliageWindUniform.value = THREE.MathUtils.damp(
      this.foliageWindUniform.value,
      Math.max(0.12, Math.min(1.8, windStrength)),
      2.6,
      dt
    );

    // Rain wetness makes terrain & rock subtly glossier with realistic reflection response
    const targetRoughness = THREE.MathUtils.lerp(0.86, 0.38, wetness);
    this.terrainMat.roughness = THREE.MathUtils.damp(this.terrainMat.roughness, targetRoughness, 2.5, dt);
    this.terrainMat.envMapIntensity = THREE.MathUtils.damp(
      this.terrainMat.envMapIntensity,
      THREE.MathUtils.lerp(0.55, 1.15, wetness),
      2.5,
      dt
    );
    this.rockMat.roughness = THREE.MathUtils.damp(
      this.rockMat.roughness,
      THREE.MathUtils.lerp(0.9, 0.44, wetness),
      2.5,
      dt
    );

    // Seasonal + Winter Snow foliage color adaptation
    const snowMix = Math.max(0, Math.min(0.78, snowCover));
    _seasonTarget.set(def.grassTintHex).lerp(_snowTint, snowMix * 0.85);
    this.grassMat.color.lerp(_seasonTarget, blend);
    this.grassMat.roughness = THREE.MathUtils.lerp(0.88, 0.45, wetness);

    _seasonTarget.set(def.oakTintHex).lerp(_snowTint, snowMix * 0.72);
    this.oakMat.color.lerp(_seasonTarget, blend);

    _seasonTarget.set(def.birchTintHex).lerp(_snowTint, snowMix * 0.75);
    this.birchLeafMat.color.lerp(_seasonTarget, blend);

    _seasonTarget.set('#1F5C3B').lerp(_snowTint, snowMix * 0.58);
    this.pineMat.color.lerp(_seasonTarget, blend);

    // Cherry blossoms shine soft pink in spring, shift pastel/green in summer, amber in autumn, frost in winter
    const blossomHex =
      season === 'spring'
        ? '#F9A8D4'
        : season === 'summer'
          ? '#86C97D'
          : season === 'autumn'
            ? '#E8915E'
            : '#D8E8F4';
    _seasonTarget.set(blossomHex);
    this.blossomLeafMat.color.lerp(_seasonTarget, blend);

    // Fruit visibility & ripening color
    this.fruitOrbMat.color.lerp(
      _seasonTarget.set(season === 'winter' ? '#CBD5E1' : season === 'spring' ? '#FDE047' : '#EF4444'),
      blend
    );
  }

  public setStreamRadius(radius: number): void {
    this.streamRadius = Math.max(1, Math.min(3, radius));
  }

  public getLoadedChunkCount(): number {
    return this.chunks.size;
  }

  /**
   * Returns every biome & landmark material so renderer.compile() pre-compiles all GLSL shaders
   * (including custom water waves, clearcoat ice, palm/snow/cactus/fantasy foliage) once at load
   * rather than stalling WebGL mid-journey when leaving the main city.
   */
  public getAllMaterialsForWarmup(): THREE.Material[] {
    const mats: THREE.Material[] = [
      this.terrainMat,
      this.waterMat,
      this.iceWaterMat,
      this.trunkMat,
      this.birchTrunkMat,
      this.palmTrunkMat,
      this.pineMat,
      this.oakMat,
      this.birchLeafMat,
      this.blossomLeafMat,
      this.palmLeafMat,
      this.fruitOrbMat,
      this.snowPineMat,
      this.cactusMat,
      this.fantasyLeafMat,
      this.grassMat,
      this.wildflowerMat,
      this.coralMat,
      this.rockMat,
      ...Object.values(this.oreMats),
    ];
    Object.values(this.landmarkMats).forEach((v) => {
      if (v instanceof THREE.Material) mats.push(v);
    });
    return mats;
  }

  public getMinedNodeIds(): string[] {
    return Array.from(this.minedNodeIds);
  }

  public getOpenedChestIds(): string[] {
    return Array.from(this.openedChestIds);
  }

  public setOpenedChestIds(ids: string[]): void {
    ids.forEach((id) => this.openedChestIds.add(id));
    this.chunks.forEach((ch) => {
      ch.chests.forEach((c) => {
        if (this.openedChestIds.has(c.id)) {
          c.opened = true;
          c.openProgress = 1;
          c.lidPivot.rotation.x = -1.42;
          if (c.glowMesh) c.glowMesh.visible = false;
        }
      });
    });
  }

  public toggleDoor(doorId: string): { toggled: boolean; isOpen: boolean; label?: string } {
    let found: InteractiveDoorHandle | null = null;
    this.chunks.forEach((ch) => {
      for (const d of ch.doors) {
        if (d.id === doorId) found = d;
      }
    });
    if (!found) return { toggled: false, isOpen: true };
    const door = found as InteractiveDoorHandle;
    door.isOpen = !door.isOpen;
    this.doorStates.set(doorId, door.isOpen);
    return { toggled: true, isOpen: door.isOpen, label: door.label };
  }

  public openChest(chestId: string): {
    opened: boolean;
    alreadyOpen?: boolean;
    label?: string;
    rewardCredits?: number;
    rewardResources?: Record<string, number>;
  } {
    let found: InteractiveChestHandle | null = null;
    this.chunks.forEach((ch) => {
      for (const c of ch.chests) {
        if (c.id === chestId) found = c;
      }
    });
    if (!found) return { opened: false };
    const chest = found as InteractiveChestHandle;
    if (chest.opened || this.openedChestIds.has(chest.id)) {
      return { opened: false, alreadyOpen: true, label: chest.label };
    }
    chest.opened = true;
    this.openedChestIds.add(chest.id);
    if (chest.glowMesh) chest.glowMesh.visible = false;
    return {
      opened: true,
      label: chest.label,
      rewardCredits: chest.rewardCredits,
      rewardResources: chest.rewardResources,
    };
  }

  public consumeRegistryChanged(): boolean {
    if (this.dirtyRegistry) {
      this.dirtyRegistry = false;
      return true;
    }
    return false;
  }

  /**
   * Synchronously warm-loads the immediate chunks around spawn so the player stands
   * on solid ground immediately on frame 1 (then streams smoothly in the background).
   */
  public warmLoadAround(worldX: number, worldZ: number): void {
    const cx = Math.floor(worldX / CHUNK_SIZE);
    const cz = Math.floor(worldZ / CHUNK_SIZE);
    this.lastCenterCx = cx;
    this.lastCenterCz = cz;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const key = chunkKey(cx + dx, cz + dz);
        if (!this.chunks.has(key)) {
          this.buildAndMountChunk(cx + dx, cz + dz);
        }
      }
    }
    this.rebuildAggregates();
  }

  /**
   * Incremental time-budgeted background chunk streaming (runs every frame, <= 2 chunks/frame).
   */
  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    const cx = Math.floor(playerPos.x / CHUNK_SIZE);
    const cz = Math.floor(playerPos.z / CHUNK_SIZE);

    const maxCoord = Math.ceil(CONTINUOUS_WORLD_HALF_SIZE / CHUNK_SIZE);
    const r = this.streamRadius;

    // 1. Unload distant chunks beyond r + 1 cleanly (and tighten to r if chunk count grows during fast travel)
    let changed = false;
    const maxAllowedChunks = (2 * r + 1) * (2 * r + 1) + 4;
    const unloadMargin = this.chunks.size > maxAllowedChunks ? r : r + 1;
    for (const [key, ch] of this.chunks.entries()) {
      if (Math.abs(ch.cx - cx) > unloadMargin || Math.abs(ch.cz - cz) > unloadMargin) {
        this.root.remove(ch.group);
        this.disposeChunkGeometry(ch);
        this.chunks.delete(key);
        changed = true;
      }
    }

    // 2. Load closest missing chunk (immediate neighbors load right away; outer ring paces gently to avoid multi-frame hitches!)
    this.buildCooldown = Math.max(0, this.buildCooldown - dt);
    let builtThisFrame = 0;
    const missing: { x: number; z: number; d: number }[] = [];
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (Math.abs(tx) > maxCoord || Math.abs(tz) > maxCoord) continue;
        if (!this.chunks.has(chunkKey(tx, tz))) {
          missing.push({ x: tx, z: tz, d: dx * dx + dz * dz });
        }
      }
    }
    missing.sort((a, b) => a.d - b.d);

    if (missing.length > 0 && (missing[0].d <= 2 || this.buildCooldown <= 0)) {
      this.buildAndMountChunk(missing[0].x, missing[0].z);
      builtThisFrame++;
      changed = true;
      this.buildCooldown = missing[0].d <= 2 ? 0.02 : 0.075;
    }

    if (changed || cx !== this.lastCenterCx || cz !== this.lastCenterCz) {
      this.lastCenterCx = cx;
      this.lastCenterCz = cz;
      if (changed) {
        this.rebuildAggregates();
      }
    }

    // 3. Animate animated water ripples, landmark spinners, hinged doors & chest lids!
    this.waterTimeUniform.value = elapsed;
    this.waterRippleTex.offset.set(elapsed * 0.035, elapsed * 0.022);
    const doorLerp = 1 - Math.exp(-7.5 * dt);
    this.chunks.forEach((ch) => {
      for (let i = 0; i < ch.animatedSpinners.length; i++) {
        const sp = ch.animatedSpinners[i];
        sp.obj.rotation[sp.axis] = elapsed * sp.speed;
      }
      for (let i = 0; i < ch.doors.length; i++) {
        const d = ch.doors[i];
        const target = d.isOpen ? 1 : 0;
        if (Math.abs(d.openProgress - target) > 0.002) {
          d.openProgress += (target - d.openProgress) * doorLerp;
          d.leftLeaf.rotation.y = -1.32 * d.openProgress;
          d.rightLeaf.rotation.y = 1.32 * d.openProgress;
        }
      }
      for (let i = 0; i < ch.chests.length; i++) {
        const c = ch.chests[i];
        const target = c.opened ? 1 : 0;
        if (Math.abs(c.openProgress - target) > 0.002) {
          c.openProgress += (target - c.openProgress) * doorLerp;
          c.lidPivot.rotation.x = -1.42 * c.openProgress;
        }
      }
    });
  }

  /**
   * Hit a nearby mineable ore/resource node. Returns loot when broken!
   */
  public damageMineNode(
    nodeId: string,
    damage: number,
    pickaxeTier: number
  ): {
    hit: boolean;
    broken: boolean;
    tooHard?: boolean;
    resource?: MineableNodeResource;
    amount?: number;
    label?: string;
  } {
    const node = this.activeMineNodes.find((n) => n.id === nodeId && !n.mined);
    if (!node) return { hit: false, broken: false };

    if (pickaxeTier < node.minPickaxeTier) {
      return { hit: true, broken: false, tooHard: true, label: node.label };
    }

    node.hp = Math.max(0, node.hp - damage);
    // Visual recoil shrink
    const pct = 0.55 + (node.hp / node.maxHp) * 0.45;
    node.mesh.scale.setScalar(pct);

    if (node.hp <= 0) {
      node.mined = true;
      node.mesh.visible = false;
      this.minedNodeIds.add(node.id);
      this.dirtyRegistry = true;
      return {
        hit: true,
        broken: true,
        resource: node.resource,
        amount: node.amount,
        label: node.label,
      };
    }

    return { hit: true, broken: false, label: node.label };
  }

  public isInsideShelter(x: number, z: number): ShelterZone | null {
    for (let i = 0; i < this.activeShelters.length; i++) {
      const s = this.activeShelters[i];
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        return s;
      }
    }
    return null;
  }

  private buildAndMountChunk(cx: number, cz: number): void {
    const key = chunkKey(cx, cz);
    const group = new THREE.Group();
    group.name = `chunk_${key}`;

    const originX = cx * CHUNK_SIZE;
    const originZ = cz * CHUNK_SIZE;
    const segs = 20; // 4.8m vertex spacing -> smooth rolling dunes/hills & fast build

    // 1. Continuous Vertex-Colored Terrain Mesh
    const planeGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segs, segs);
    planeGeo.rotateX(-Math.PI / 2);
    const pos = planeGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    let hasWater = false;
    let isPolarWater = false;

    for (let i = 0; i < pos.count; i++) {
      const wx = originX + CHUNK_SIZE * 0.5 + pos.getX(i);
      const wz = originZ + CHUNK_SIZE * 0.5 + pos.getZ(i);
      const sample = sampleContinuousTerrain(wx, wz);
      pos.setY(i, sample.height);
      const [r, g, b] = sampleTerrainVertexColor(wx, wz, sample);
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
      if (sample.height < WATER_LEVEL + 0.15) {
        hasWater = true;
        if (sample.biome === 'polar') isPolarWater = true;
      }
    }
    planeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    planeGeo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(planeGeo, this.terrainMat);
    terrainMesh.position.set(originX + CHUNK_SIZE * 0.5, 0, originZ + CHUNK_SIZE * 0.5);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    // 2. Seamless Animated Wave Ocean / River / Polar Ice Surface Sheet
    if (hasWater) {
      const waterSegs = isPolarWater ? 1 : 10;
      const waterGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, waterSegs, waterSegs);
      waterGeo.rotateX(-Math.PI / 2);
      const waterMesh = new THREE.Mesh(waterGeo, isPolarWater ? this.iceWaterMat : this.waterMat);
      waterMesh.position.set(
        originX + CHUNK_SIZE * 0.5,
        isPolarWater ? WATER_LEVEL + 0.04 : WATER_LEVEL,
        originZ + CHUNK_SIZE * 0.5
      );
      waterMesh.receiveShadow = true;
      group.add(waterMesh);
    }

    // 3. Landmark Districts, Enterable Buildings & Underground Caverns owned by this chunk
    const lm = buildChunkLandmarks(cx, cz, this.landmarkMats, this.castShadow);
    const lmExclude = new Set<THREE.Object3D>();
    for (let i = 0; i < lm.doors.length; i++) {
      lmExclude.add(lm.doors[i].leftLeaf);
      lmExclude.add(lm.doors[i].rightLeaf);
    }
    for (let i = 0; i < lm.chests.length; i++) {
      lmExclude.add(lm.chests[i].lidPivot);
      if (lm.chests[i].glowMesh) lmExclude.add(lm.chests[i].glowMesh!);
    }
    for (let i = 0; i < lm.animatedSpinners.length; i++) {
      lmExclude.add(lm.animatedSpinners[i].obj);
    }
    const sharedLandmarkMatSet = new Set<THREE.Material>();
    Object.values(this.landmarkMats).forEach((v) => {
      if (v instanceof THREE.Material) sharedLandmarkMatSet.add(v);
    });
    mergeStaticGroupMeshes(lm.group, {
      excludeObjects: lmExclude,
      preserveMaterials: sharedLandmarkMatSet,
    });
    group.add(lm.group);

    const circleColliders: WorldCircleCollider[] = [...lm.circleColliders];
    const interactables: WorldInteractable[] = [...lm.interactables];
    const mineNodes: MineableWorldNode[] = [];

    // Reserved urban/neighborhood footprints (Willowbrook buildings, doorways, sidewalks, Downtown Civic Office, Grand Mall Plaza)
    // Guarantees zero random trees, rocks, or ore nodes EVER spawn inside buildings, doorways, or main walkways!
    const RESERVED_ZONES: [number, number, number, number][] = [
      [-34, -6, 106, 185],  // Willowbrook West Corridor (Market, Café, Bus Stop, Residence #14 + rear patio, Garage)
      [-12, 16, 108, 184],  // Willowbrook Avenue roadway, crosswalk & Plaza apron
      [13, 29, 154, 170],   // Willowbrook Reading Lounge & Library + entry walkway
      [62, 104, 134, 178],  // Zynora Crest Luxury Mansion, Pool Deck & Landscaped Estate Gardens
      [-40, 28, -58, 38],   // Downtown Aurora Spire, Civic Office, Central City Plaza & Express Transit Hub
      [126, 186, -4, 62],   // Zynora Galleria Grand Shopping Mall, Market Street & Parking Lot
      [325, 412, 62, 136],  // Hearthstone Village Square, Tavern, Windmill & Market Stalls
      [-35, 35, 318, 372],  // Azure Coast Beach & Marina Spawn Promenade
      [-232, -186, 20, 66], // Emerald Wilds Forest Trailhead & Cabin Spawn Clearing
    ];

    // Helper to avoid spawning trees/rocks inside roads, plazas, or buildings
    const isBlockedByBuilding = (wx: number, wz: number, pad = 2.6) => {
      for (let i = 0; i < RESERVED_ZONES.length; i++) {
        const [rx0, rx1, rz0, rz1] = RESERVED_ZONES[i];
        if (wx >= rx0 - pad && wx <= rx1 + pad && wz >= rz0 - pad && wz <= rz1 + pad) {
          return true;
        }
      }
      for (let i = 0; i < lm.boxColliders.length; i++) {
        const b = lm.boxColliders[i];
        if (wx >= b.minX - pad && wx <= b.maxX + pad && wz >= b.minZ - pad && wz <= b.maxZ + pad) {
          return true;
        }
      }
      for (let i = 0; i < lm.shelters.length; i++) {
        const s = lm.shelters[i];
        if (wx >= s.minX - pad && wx <= s.maxX + pad && wz >= s.minZ - pad && wz <= s.maxZ + pad) {
          return true;
        }
      }
      return false;
    };

    // 4. Instanced Biome Flora — 7 Diverse Seasonal Tree Species + Living Wind-Swaying Grass & Wildflowers
    const rand = createSeededRandom(Math.abs((cx + 500) * 73856093 ^ (cz + 500) * 19349663) % 2147483000 + 7);
    const centerSample = sampleContinuousTerrain(originX + CHUNK_SIZE * 0.5, originZ + CHUNK_SIZE * 0.5);
    const primaryBiome: ContinuousBiomeId = centerSample.biome;

    type TreeKind = 'oak' | 'pine' | 'birch' | 'blossom' | 'palm' | 'fruit' | 'ancient-magic' | 'snow-pine' | 'cactus';
    interface TreePlacement {
      x: number;
      y: number;
      z: number;
      scale: number;
      rot: number;
      kind: TreeKind;
    }

    const treesByKind = new Map<TreeKind, TreePlacement[]>();
    const addTree = (t: TreePlacement) => {
      const list = treesByKind.get(t.kind);
      if (list) list.push(t);
      else treesByKind.set(t.kind, [t]);
    };

    const rockPositions: { x: number; y: number; z: number; scale: number; rot: number }[] = [];

    const treeTarget =
      primaryBiome === 'dense-forest'
        ? 28
        : primaryBiome === 'fantasy-kingdom' || primaryBiome === 'tropical-island'
          ? 18
          : primaryBiome === 'polar' || primaryBiome === 'mountains'
            ? 14
            : primaryBiome === 'desert'
              ? 8
              : primaryBiome === 'suburbs' || primaryBiome === 'village' || primaryBiome === 'grasslands'
                ? 14
                : primaryBiome === 'ocean-coast'
                  ? 10
                  : primaryBiome === 'downtown-city'
                    ? 6
                    : 0;

    for (let i = 0; i < treeTarget; i++) {
      const wx = originX + 5 + rand() * (CHUNK_SIZE - 10);
      const wz = originZ + 5 + rand() * (CHUNK_SIZE - 10);
      const s = sampleContinuousTerrain(wx, wz);
      if (s.isWater || s.roadMask > 0.03 || s.inCave || isBlockedByBuilding(wx, wz, 4.8)) continue;

      const r = rand();
      let kind: TreeKind = 'oak';
      let scale = 0.78 + rand() * 0.75;
      if (primaryBiome === 'polar') {
        kind = 'snow-pine';
      } else if (primaryBiome === 'desert') {
        kind = 'cactus';
      } else if (primaryBiome === 'tropical-island' || primaryBiome === 'ocean-coast') {
        kind = r < 0.76 ? 'palm' : 'oak';
      } else if (primaryBiome === 'fantasy-kingdom') {
        kind = r < 0.56 ? 'ancient-magic' : r < 0.82 ? 'blossom' : 'birch';
        if (kind === 'ancient-magic') scale *= 1.32;
      } else if (primaryBiome === 'dense-forest') {
        kind = r < 0.52 ? 'pine' : r < 0.78 ? 'oak' : 'birch';
        if (r > 0.92) scale *= 1.48; // Giant ancient forest oak/birch
      } else if (primaryBiome === 'mountains') {
        kind = r < 0.78 ? 'pine' : 'birch';
      } else if (primaryBiome === 'suburbs' || primaryBiome === 'village') {
        kind = r < 0.34 ? 'oak' : r < 0.58 ? 'blossom' : r < 0.78 ? 'fruit' : 'birch';
      } else if (primaryBiome === 'grasslands') {
        kind = r < 0.42 ? 'oak' : r < 0.72 ? 'birch' : r < 0.88 ? 'fruit' : 'blossom';
      } else if (primaryBiome === 'downtown-city') {
        kind = r < 0.5 ? 'blossom' : 'oak';
        scale *= 0.88;
      }

      addTree({ x: wx, y: s.height, z: wz, scale, rot: rand() * Math.PI * 2, kind });
      circleColliders.push({ id: `tr-${key}-${i}`, x: wx, z: wz, radius: 0.45 * scale });
    }

    // Build efficient InstancedMeshes per tree species in this chunk
    treesByKind.forEach((list, kind) => {
      if (list.length === 0) return;
      const isConifer = kind === 'pine' || kind === 'snow-pine';
      const isDesert = kind === 'cactus';
      const isPalm = kind === 'palm';
      const isFruit = kind === 'fruit';

      const tMat = isDesert
        ? this.cactusMat
        : kind === 'birch'
          ? this.birchTrunkMat
          : isPalm
            ? this.palmTrunkMat
            : this.trunkMat;

      const cMat =
        kind === 'snow-pine'
          ? this.snowPineMat
          : kind === 'pine'
            ? this.pineMat
            : kind === 'birch'
              ? this.birchLeafMat
              : kind === 'blossom'
                ? this.blossomLeafMat
                : kind === 'palm'
                  ? this.palmLeafMat
                  : kind === 'ancient-magic'
                    ? this.fantasyLeafMat
                    : isDesert
                      ? this.cactusMat
                      : this.oakMat;

      const crownGeo = isConifer ? this.pineCrownGeo : isPalm ? this.palmFrondGeo : this.oakCrownGeo;
      const trunks = new THREE.InstancedMesh(this.trunkGeo, tMat, list.length);
      const crowns = new THREE.InstancedMesh(crownGeo, cMat, list.length);
      const upperCrowns = !isDesert
        ? new THREE.InstancedMesh(crownGeo, cMat, list.length)
        : null;
      const fruitOrbs = isFruit
        ? new THREE.InstancedMesh(this.fruitOrbGeo, this.fruitOrbMat, list.length * 3)
        : null;

      trunks.castShadow = this.castShadow;
      crowns.castShadow = this.castShadow;
      if (upperCrowns) upperCrowns.castShadow = false;

      list.forEach((p, idx) => {
        _dummy.position.set(p.x, p.y + (isPalm ? 2.6 : 2.1) * p.scale, p.z);
        _dummy.rotation.set(isPalm ? 0.14 : 0, p.rot, isPalm ? 0.08 : 0);
        _dummy.scale.set(
          p.scale * (kind === 'birch' ? 0.72 : isPalm ? 0.68 : 1.0),
          p.scale * (isPalm ? 1.32 : 1.0),
          p.scale * (kind === 'birch' ? 0.72 : isPalm ? 0.68 : 1.0)
        );
        _dummy.updateMatrix();
        trunks.setMatrixAt(idx, _dummy.matrix);

        if (isDesert) {
          _dummy.position.set(p.x + Math.cos(p.rot) * 0.65, p.y + 2.5 * p.scale, p.z + Math.sin(p.rot) * 0.65);
          _dummy.rotation.set(0, p.rot, 0);
          _dummy.scale.set(0.32 * p.scale, 0.55 * p.scale, 0.32 * p.scale);
        } else if (isPalm) {
          _dummy.position.set(p.x + Math.sin(p.rot) * 0.45 * p.scale, p.y + 5.5 * p.scale, p.z + Math.cos(p.rot) * 0.45 * p.scale);
          _dummy.rotation.set(0, p.rot, 0);
          _dummy.scale.set(p.scale * 1.15, p.scale * 0.85, p.scale * 1.15);
        } else {
          _dummy.position.set(p.x, p.y + (isConifer ? 5.2 : 4.5) * p.scale, p.z);
          _dummy.rotation.set(0, p.rot, 0);
          _dummy.scale.set(p.scale * 1.08, p.scale * 0.94, p.scale * 1.08);
        }
        _dummy.updateMatrix();
        crowns.setMatrixAt(idx, _dummy.matrix);

        const shade = 0.86 + ((idx * 37) % 100) * 0.0028;
        _tintColor.setRGB(shade, Math.min(1.12, shade * 1.04), shade * 0.97);
        crowns.setColorAt(idx, _tintColor);

        if (upperCrowns) {
          if (isPalm) {
            _dummy.position.set(p.x + Math.sin(p.rot) * 0.48 * p.scale, p.y + 6.1 * p.scale, p.z + Math.cos(p.rot) * 0.48 * p.scale);
            _dummy.rotation.set(0, p.rot + 0.55, 0);
            _dummy.scale.set(p.scale * 0.88, p.scale * 0.65, p.scale * 0.88);
          } else {
            _dummy.position.set(
              p.x + Math.sin(p.rot) * 0.35 * p.scale,
              p.y + (isConifer ? 7.6 : 6.1) * p.scale,
              p.z + Math.cos(p.rot) * 0.35 * p.scale
            );
            _dummy.rotation.set(0, p.rot + 0.7, 0);
            _dummy.scale.set(p.scale * 0.72, p.scale * 0.76, p.scale * 0.72);
          }
          _dummy.updateMatrix();
          upperCrowns.setMatrixAt(idx, _dummy.matrix);
          upperCrowns.setColorAt(idx, _tintColor);
        }

        if (fruitOrbs) {
          for (let f = 0; f < 3; f++) {
            const fa = p.rot + f * 2.1;
            _dummy.position.set(
              p.x + Math.cos(fa) * 1.65 * p.scale,
              p.y + (3.85 + (f % 2) * 0.75) * p.scale,
              p.z + Math.sin(fa) * 1.65 * p.scale
            );
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(p.scale);
            _dummy.updateMatrix();
            fruitOrbs.setMatrixAt(idx * 3 + f, _dummy.matrix);
          }
        }
      });

      trunks.instanceMatrix.needsUpdate = true;
      crowns.instanceMatrix.needsUpdate = true;
      if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
      trunks.computeBoundingSphere();
      crowns.computeBoundingSphere();
      group.add(trunks, crowns);
      if (upperCrowns) {
        upperCrowns.instanceMatrix.needsUpdate = true;
        if (upperCrowns.instanceColor) upperCrowns.instanceColor.needsUpdate = true;
        upperCrowns.computeBoundingSphere();
        group.add(upperCrowns);
      }
      if (fruitOrbs) {
        fruitOrbs.instanceMatrix.needsUpdate = true;
        fruitOrbs.computeBoundingSphere();
        group.add(fruitOrbs);
      }
    });

    // 4B. Instanced Living Wind-Swaying Grass Blades & Wildflowers (Zero per-frame JS overhead!)
    const grassTarget =
      primaryBiome === 'grasslands' || primaryBiome === 'village'
        ? 190
        : primaryBiome === 'suburbs' || primaryBiome === 'dense-forest' || primaryBiome === 'fantasy-kingdom'
          ? 140
          : primaryBiome === 'tropical-island'
            ? 100
            : primaryBiome === 'mountains' || primaryBiome === 'downtown-city'
              ? 42
              : 0;

    if (grassTarget > 0) {
      const grassPts: { x: number; y: number; z: number; scale: number; rot: number; tint: number }[] = [];
      const flowerPts: { x: number; y: number; z: number; scale: number; tint: number }[] = [];
      for (let i = 0; i < grassTarget; i++) {
        const wx = originX + 2 + rand() * (CHUNK_SIZE - 4);
        const wz = originZ + 2 + rand() * (CHUNK_SIZE - 4);
        const s = sampleContinuousTerrain(wx, wz);
        if (s.isWater || s.height < 0.25 || s.roadMask > 0.1 || s.inCave || isBlockedByBuilding(wx, wz, 1.4)) {
          continue;
        }
        const gScale = 0.65 + rand() * 0.9;
        grassPts.push({ x: wx, y: s.height, z: wz, scale: gScale, rot: rand() * Math.PI * 2, tint: rand() });
        if (rand() < 0.18 && primaryBiome !== 'downtown-city') {
          flowerPts.push({ x: wx + 0.16, y: s.height + 0.34 * gScale, z: wz - 0.12, scale: 0.75 + rand() * 0.65, tint: rand() });
        }
      }

      if (grassPts.length > 0) {
        const grassMesh = new THREE.InstancedMesh(this.grassGeo, this.grassMat, grassPts.length);
        grassMesh.receiveShadow = true;
        grassPts.forEach((gp, idx) => {
          _dummy.position.set(gp.x, gp.y - 0.04, gp.z);
          _dummy.rotation.set(0, gp.rot, 0);
          _dummy.scale.set(gp.scale * 1.15, gp.scale * (0.7 + gp.tint * 0.75), gp.scale * 1.15);
          _dummy.updateMatrix();
          grassMesh.setMatrixAt(idx, _dummy.matrix);
          const v = 0.8 + gp.tint * 0.35;
          _tintColor.setRGB(v * 0.94, Math.min(1.18, v * 1.06), v * 0.85);
          grassMesh.setColorAt(idx, _tintColor);
        });
        grassMesh.instanceMatrix.needsUpdate = true;
        if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
        grassMesh.computeBoundingSphere();
        group.add(grassMesh);
      }

      if (flowerPts.length > 0) {
        const flowerMesh = new THREE.InstancedMesh(this.wildflowerGeo, this.wildflowerMat, flowerPts.length);
        const palette =
          primaryBiome === 'fantasy-kingdom'
            ? ['#E879F9', '#38BDF8', '#C084FC', '#FDE047']
            : ['#FDE047', '#FB7185', '#F472B6', '#FFFFFF', '#60A5FA'];
        flowerPts.forEach((fp, idx) => {
          _dummy.position.set(fp.x, fp.y, fp.z);
          _dummy.rotation.set(fp.tint, fp.tint * 4, 0);
          _dummy.scale.setScalar(fp.scale);
          _dummy.updateMatrix();
          flowerMesh.setMatrixAt(idx, _dummy.matrix);
          _tintColor.set(palette[Math.floor(fp.tint * palette.length) % palette.length]);
          flowerMesh.setColorAt(idx, _tintColor);
        });
        flowerMesh.instanceMatrix.needsUpdate = true;
        if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
        flowerMesh.computeBoundingSphere();
        group.add(flowerMesh);
      }
    }

    // Underwater Seabed Coral Reef Clusters (in ocean & tropical lagoon chunks!)
    if (hasWater && !isPolarWater && (primaryBiome === 'ocean-coast' || primaryBiome === 'tropical-island')) {
      const coralPts: { x: number; y: number; z: number; scale: number; tint: number }[] = [];
      for (let i = 0; i < 18; i++) {
        const wx = originX + 6 + rand() * (CHUNK_SIZE - 12);
        const wz = originZ + 6 + rand() * (CHUNK_SIZE - 12);
        const s = sampleContinuousTerrain(wx, wz);
        if (s.height < -1.2 && s.height > -9.5) {
          coralPts.push({ x: wx, y: s.height, z: wz, scale: 0.65 + rand() * 1.2, tint: rand() });
        }
      }
      if (coralPts.length > 0) {
        const corals = new THREE.InstancedMesh(this.coralGeo, this.coralMat, coralPts.length);
        coralPts.forEach((cp, idx) => {
          _dummy.position.set(cp.x, cp.y + 0.45 * cp.scale, cp.z);
          _dummy.rotation.set(cp.tint * 2, cp.tint * 6, 0);
          _dummy.scale.set(cp.scale * 1.15, cp.scale * 0.85, cp.scale);
          _dummy.updateMatrix();
          corals.setMatrixAt(idx, _dummy.matrix);
          if (cp.tint < 0.33) _tintColor.set('#FB7185');
          else if (cp.tint < 0.66) _tintColor.set('#22D3EE');
          else _tintColor.set('#F59E0B');
          corals.setColorAt(idx, _tintColor);
        });
        corals.instanceMatrix.needsUpdate = true;
        if (corals.instanceColor) corals.instanceColor.needsUpdate = true;
        corals.computeBoundingSphere();
        group.add(corals);
      }
    }

    // Scattered Boulders & Rock Outcrops
    const rockTarget =
      primaryBiome === 'mountains' || primaryBiome === 'volcanic' || primaryBiome === 'desert' ? 10 : 5;
    for (let i = 0; i < rockTarget; i++) {
      const wx = originX + 6 + rand() * (CHUNK_SIZE - 12);
      const wz = originZ + 6 + rand() * (CHUNK_SIZE - 12);
      const s = sampleContinuousTerrain(wx, wz);
      if (s.roadMask > 0.03 || isBlockedByBuilding(wx, wz, 3.2)) continue;
      const scale = 0.6 + rand() * 1.1;
      rockPositions.push({ x: wx, y: s.height, z: wz, scale, rot: rand() * Math.PI * 2 });
    }
    if (rockPositions.length > 0) {
      const rocks = new THREE.InstancedMesh(this.rockGeo, this.rockMat, rockPositions.length);
      rocks.receiveShadow = true;
      rockPositions.forEach((p, idx) => {
        _dummy.position.set(p.x, p.y + 0.45 * p.scale, p.z);
        _dummy.rotation.set(p.rot * 0.4, p.rot, 0);
        _dummy.scale.set(p.scale * 1.2, p.scale * 0.72, p.scale);
        _dummy.updateMatrix();
        rocks.setMatrixAt(idx, _dummy.matrix);
      });
      rocks.instanceMatrix.needsUpdate = true;
      group.add(rocks);
    }

    // 5. Real 3D Mineable Resource & Ore Nodes (persisted when mined!)
    const oreCount = primaryBiome === 'downtown-city' ? 2 : 6;
    for (let i = 0; i < oreCount; i++) {
      const wx = originX + 10 + rand() * (CHUNK_SIZE - 20);
      const wz = originZ + 10 + rand() * (CHUNK_SIZE - 20);
      const s = sampleContinuousTerrain(wx, wz);
      if (s.isWater || s.roadMask > 0.04 || isBlockedByBuilding(wx, wz, 3.8)) continue;

      const nodeId = `ore:${cx}:${cz}:${i}`;
      if (this.minedNodeIds.has(nodeId)) continue;

      let resource: MineableNodeResource = 'stone';
      let label = 'Quarry Stone Deposit';
      let hp = 30;
      let minPickaxeTier = 0;
      let mat: THREE.Material = this.rockMat;

      const roll = rand();
      if (s.inCave || primaryBiome === 'underground-cave') {
        if (roll > 0.74) {
          resource = 'crystal';
          label = 'Cavern Amethyst Geode';
          hp = 55;
          minPickaxeTier = 1;
          mat = this.oreMats.crystal;
        } else if (roll > 0.48) {
          resource = 'gold';
          label = 'Deep Gold Ore Vein';
          hp = 50;
          minPickaxeTier = 1;
          mat = this.oreMats.gold;
        } else if (roll > 0.22) {
          resource = 'iron';
          label = 'Rich Iron Ore Vein';
          hp = 40;
          mat = this.oreMats.iron;
        } else {
          resource = 'coal';
          label = 'Coal Fuel Seam';
          hp = 30;
          mat = this.oreMats.coal;
        }
      } else if (primaryBiome === 'volcanic') {
        resource = roll > 0.55 ? 'zynoraCore' : 'gold';
        label = resource === 'zynoraCore' ? 'Zynora Core Crystal Vein' : 'Volcanic Gold Vein';
        hp = 65;
        minPickaxeTier = 1;
        mat = this.oreMats[resource];
      } else if (primaryBiome === 'fantasy-kingdom') {
        resource = roll > 0.4 ? 'crystal' : 'zynoraCore';
        label = resource === 'zynoraCore' ? 'Astral Zynora Core' : 'Starlight Crystal Cluster';
        hp = 55;
        mat = this.oreMats[resource];
      } else if (primaryBiome === 'mountains' || primaryBiome === 'polar') {
        if (roll > 0.65) {
          resource = 'iron';
          label = 'Alpine Iron Deposit';
          hp = 40;
          mat = this.oreMats.iron;
        } else if (roll > 0.35) {
          resource = 'copper';
          label = 'Mountain Copper Vein';
          hp = 35;
          mat = this.oreMats.copper;
        } else {
          resource = 'coal';
          label = 'Mountain Coal Seam';
          hp = 30;
          mat = this.oreMats.coal;
        }
      } else if (primaryBiome === 'dense-forest') {
        if (roll > 0.65) {
          resource = 'berries';
          label = 'Wild Woodland Berry Bush';
          hp = 15;
          mat = this.oreMats.berries;
        } else if (roll > 0.25) {
          resource = 'wood';
          label = 'Fallen Timber Log';
          hp = 25;
          mat = this.trunkMat;
        } else {
          resource = 'copper';
          label = 'Mossy Copper Outcrop';
          hp = 35;
          mat = this.oreMats.copper;
        }
      } else if (primaryBiome === 'desert') {
        resource = roll > 0.65 ? 'gold' : roll > 0.3 ? 'copper' : 'sand';
        label =
          resource === 'gold'
            ? 'Desert Gold Outcrop'
            : resource === 'copper'
              ? 'Canyon Copper Vein'
              : 'Silica Sandstone Deposit';
        hp = resource === 'gold' ? 45 : 28;
        mat = resource === 'sand' ? this.landmarkMats.sandstone : this.oreMats[resource];
      } else {
        // Suburbs / Grasslands / Village starter materials
        if (roll > 0.72) {
          resource = 'iron';
          label = 'Surface Iron Deposit';
          hp = 35;
          mat = this.oreMats.iron;
        } else if (roll > 0.45) {
          resource = 'coal';
          label = 'Coal Boulder';
          hp = 25;
          mat = this.oreMats.coal;
        } else if (roll > 0.22) {
          resource = 'wood';
          label = 'Seasoned Timber Pile';
          hp = 20;
          mat = this.trunkMat;
        } else {
          resource = 'berries';
          label = 'Wild Berry Bush';
          hp = 15;
          mat = this.oreMats.berries;
        }
      }

      const nodeGroup = new THREE.Group();
      nodeGroup.position.set(wx, s.height + 0.55, wz);
      const coreMesh = new THREE.Mesh(this.oreGeo, mat);
      coreMesh.scale.set(1.15, 0.95, 1.15);
      coreMesh.castShadow = this.castShadow;
      const baseRock = new THREE.Mesh(this.rockGeo, this.rockMat);
      baseRock.scale.set(0.75, 0.42, 0.75);
      baseRock.position.y = -0.28;
      nodeGroup.add(baseRock, coreMesh);
      group.add(nodeGroup);

      mineNodes.push({
        id: nodeId,
        chunkKey: key,
        resource,
        label,
        x: wx,
        y: s.height + 0.55,
        z: wz,
        hp,
        maxHp: hp,
        amount: resource === 'zynoraCore' || resource === 'gold' ? 2 : 4,
        minPickaxeTier,
        mesh: nodeGroup,
        mined: false,
      });
    }

    // Sync persisted door & opened chest states for newly streamed chunk
    for (const d of lm.doors) {
      const savedOpen = this.doorStates.get(d.id);
      if (typeof savedOpen === 'boolean') {
        d.isOpen = savedOpen;
        d.openProgress = savedOpen ? 1 : 0;
        d.leftLeaf.rotation.y = -1.32 * d.openProgress;
        d.rightLeaf.rotation.y = 1.32 * d.openProgress;
      }
    }
    for (const c of lm.chests) {
      if (this.openedChestIds.has(c.id)) {
        c.opened = true;
        c.openProgress = 1;
        c.lidPivot.rotation.x = -1.42;
        if (c.glowMesh) c.glowMesh.visible = false;
      }
    }

    const chunk: StreamedChunk = {
      key,
      cx,
      cz,
      group,
      boxColliders: lm.boxColliders,
      circleColliders,
      interactables,
      shelters: lm.shelters,
      doors: lm.doors,
      chests: lm.chests,
      mineNodes,
      animatedSpinners: lm.animatedSpinners,
      footballAnchor: lm.footballAnchor,
    };

    this.chunks.set(key, chunk);
    this.root.add(group);
  }

  private disposeChunkGeometry(chunk: StreamedChunk): void {
    // Dispose chunk-owned geometries (terrain/water/landmarks) without touching shared materials or instanced geos
    const sharedGeoSet = new Set(this.sharedGeos);
    chunk.group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry && !sharedGeoSet.has(m.geometry)) {
        m.geometry.dispose();
      }
    });
  }

  private rebuildAggregates(): void {
    this.activeBoxColliders.length = 0;
    this.activeCircleColliders.length = 0;
    this.activeInteractables.length = 0;
    this.activeShelters.length = 0;
    this.activeMineNodes.length = 0;
    this.footballAnchor = null;

    this.chunks.forEach((ch) => {
      for (let i = 0; i < ch.boxColliders.length; i++) {
        this.activeBoxColliders.push(ch.boxColliders[i]);
      }
      for (let i = 0; i < ch.circleColliders.length; i++) {
        this.activeCircleColliders.push(ch.circleColliders[i]);
      }
      for (let i = 0; i < ch.interactables.length; i++) {
        this.activeInteractables.push(ch.interactables[i]);
      }
      for (let i = 0; i < ch.shelters.length; i++) {
        this.activeShelters.push(ch.shelters[i]);
      }
      for (let i = 0; i < ch.mineNodes.length; i++) {
        if (!ch.mineNodes[i].mined) {
          this.activeMineNodes.push(ch.mineNodes[i]);
        }
      }
      if (ch.footballAnchor) {
        this.footballAnchor = ch.footballAnchor;
      }
    });
    this.dirtyRegistry = true;
  }

  public dispose(): void {
    this.chunks.forEach((ch) => {
      this.root.remove(ch.group);
      this.disposeChunkGeometry(ch);
    });
    this.chunks.clear();
    disposeSceneSubtree(this.root);
    this.landmarkMats.dispose();
    this.terrainDetailTex.dispose();
    this.terrainBumpTex.dispose();
    this.waterRippleTex.dispose();
    this.terrainMat.dispose();
    this.waterMat.dispose();
    this.iceWaterMat.dispose();
    this.trunkMat.dispose();
    this.birchTrunkMat.dispose();
    this.palmTrunkMat.dispose();
    this.pineMat.dispose();
    this.oakMat.dispose();
    this.birchLeafMat.dispose();
    this.blossomLeafMat.dispose();
    this.palmLeafMat.dispose();
    this.fruitOrbMat.dispose();
    this.snowPineMat.dispose();
    this.cactusMat.dispose();
    this.fantasyLeafMat.dispose();
    this.grassMat.dispose();
    this.wildflowerMat.dispose();
    this.coralMat.dispose();
    this.rockMat.dispose();
    Object.values(this.oreMats).forEach((m) => m.dispose());
    this.sharedGeos.forEach((g) => g.dispose());
  }
}
