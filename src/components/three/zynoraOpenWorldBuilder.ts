import * as THREE from 'three';
import { ZYNORA_NPCS, ZYNORA_REGIONS } from '../../data/zynoraWorldData';
import type {
  InteriorStyleConfig,
  MysteryCase,
  WorldNpcSpec,
  WorldRegionId,
} from '../../types/zynoraWorld';

export interface WorldObstacleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface WorldInteractiveSpot {
  id: string;
  label: string;
  kind: 'landmark' | 'door' | 'npc' | 'clue';
  regionId: WorldRegionId;
  x: number;
  z: number;
  radius: number;
  description: string;
  npc?: WorldNpcSpec;
  mysteryId?: string;
  clueId?: string;
}

export interface WorldNpcRuntime {
  spec: WorldNpcSpec;
  group: THREE.Group;
  head: THREE.Object3D;
  phase: number;
}

export interface OpenWorldBuildResult {
  worldGroup: THREE.Group;
  groundMesh: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  waterfallMeshes: THREE.Mesh[];
  windmillBlades: THREE.Group;
  floatingIslands: THREE.Group[];
  lighthouseBeam: THREE.Group;
  cloudsGroup: THREE.Group;
  boats: THREE.Group[];
  nightGlowLights: THREE.Mesh[];
  rainPoints: THREE.Points;
  npcs: WorldNpcRuntime[];
  clueBeacons: Map<string, THREE.Group>;
  obstacles: WorldObstacleCollider[];
  interactables: WorldInteractiveSpot[];
  interiorRefs: {
    walls: THREE.Mesh[];
    floor: THREE.Mesh;
    ceilingLight: THREE.PointLight;
  };
  applyInteriorStyle: (style: InteriorStyleConfig) => void;
  updateClueVisibility: (discoveredClueIds: Set<string>, solvedMysteryIds: Set<string>) => void;
  dispose: () => void;
}

export const WORLD_PLAYABLE_LIMIT = 118;

/**
 * Deterministic sculpted terrain height for Zynora Open World (260x260 walkable + perimeter).
 * Keeps Modern City & Village paths smooth while sculpting Forest hills, Fantasy elevation,
 * and Island Paradise sandy beaches sloping gently into the turquoise ocean.
 */
export function groundHeightAt(x: number, z: number): number {
  // Island Paradise south beach slopes gently toward the lagoon
  if (z > 42) {
    const t = Math.min(1, (z - 42) / 55);
    const islandCenterDist = Math.hypot(x, z - 68);
    if (islandCenterDist < 34) {
      return Math.max(0.08, 0.48 - (islandCenterDist / 34) * 0.42);
    }
    return Math.max(-0.45, 0.25 - t * 0.72);
  }

  // Fantasy Kingdom north raised plateau
  const dFantasy = Math.hypot(x, z + 86);
  if (dFantasy < 40) {
    const blend = Math.max(0, 1 - dFantasy / 40);
    return 1.35 * blend * blend;
  }

  // Forest Region west gentle woodland undulations & waterfall bluff
  const dForest = Math.hypot(x + 72, z + 30);
  if (dForest < 46) {
    const hill = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.65;
    const bluff = Math.hypot(x + 88, z + 46) < 16 ? 2.4 * (1 - Math.hypot(x + 88, z + 46) / 16) : 0;
    return Math.max(0, 0.3 + hill * 0.4 + bluff);
  }

  // Village Region east rolling green hillside
  const dVillage = Math.hypot(x - 72, z + 26);
  if (dVillage < 44) {
    const millHill = Math.max(0, 1 - Math.hypot(x - 84, z + 36) / 18) * 1.5;
    return 0.18 + Math.sin(x * 0.06) * 0.22 + millHill;
  }

  // Modern City central flat architectural plaza
  return 0;
}

function setShadowFlags(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = cast;
      c.receiveShadow = receive;
    }
  });
}

function createProceduralGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#536A58';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 1 + Math.random() * 2.5;
      ctx.fillStyle =
        Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.045)';
      ctx.fillRect(x, y, r, r);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the entire 5-region Zynora Open World with composite landmarks, natural perimeter
 * mountains & ocean horizon, connected paths, enterable house, animated water/windmill/islands,
 * 8 articulated NPCs, rain system, and mystery clue beacons.
 */
export function buildZynoraOpenWorld(mysteries: MysteryCase[]): OpenWorldBuildResult {
  const worldGroup = new THREE.Group();
  const obstacles: WorldObstacleCollider[] = [];
  const interactables: WorldInteractiveSpot[] = [];
  const waterfallMeshes: THREE.Mesh[] = [];
  const floatingIslands: THREE.Group[] = [];
  const boats: THREE.Group[] = [];
  const nightGlowLights: THREE.Mesh[] = [];
  const npcs: WorldNpcRuntime[] = [];
  const clueBeacons = new Map<string, THREE.Group>();

  const groundTex = createProceduralGroundTexture();

  // ============================================================================
  // 1. SCULPTED VERTEX-COLORED TERRAIN (260x260) + EXTENDED HORIZON OCEAN
  // ============================================================================
  const terrainGeo = new THREE.PlaneGeometry(260, 260, 96, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cCity = new THREE.Color('#475569');
  const cForest = new THREE.Color('#2E6B47');
  const cVillage = new THREE.Color('#659B49');
  const cFantasy = new THREE.Color('#4C3F86');
  const cSand = new THREE.Color('#E8C889');
  const cGrass = new THREE.Color('#4E8354');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = groundHeightAt(vx, vz);
    posAttr.setY(i, vy);

    // Biome ground vertex tinting
    const dCity = Math.hypot(vx, vz + 10);
    const dForest = Math.hypot(vx + 72, vz + 30);
    const dVillage = Math.hypot(vx - 72, vz + 26);
    const dFantasy = Math.hypot(vx, vz + 86);
    const dIsland = Math.hypot(vx, vz - 68);

    tmpColor.copy(cGrass);
    if (dCity < 34) tmpColor.lerp(cCity, Math.max(0, 1 - dCity / 34));
    if (dForest < 46) tmpColor.lerp(cForest, Math.max(0, 1 - dForest / 46));
    if (dVillage < 44) tmpColor.lerp(cVillage, Math.max(0, 1 - dVillage / 44));
    if (dFantasy < 46) tmpColor.lerp(cFantasy, Math.max(0, 1 - dFantasy / 46));
    if (dIsland < 44 || vz > 50) {
      const sandWeight = Math.min(1, Math.max(0, 1 - dIsland / 44) + (vz > 52 ? 0.65 : 0));
      tmpColor.lerp(cSand, sandWeight);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });
  const groundMesh = new THREE.Mesh(terrainGeo, groundMat);
  groundMesh.receiveShadow = true;
  groundMesh.name = 'zynora_terrain_ground';
  worldGroup.add(groundMesh);

  // Endless turquoise ocean horizon plane (eliminates floating-edge void!)
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: '#0EA5E9',
    roughness: 0.14,
    metalness: 0.12,
    transmission: 0.25,
    transparent: true,
    opacity: 0.88,
    clearcoat: 0.85,
  });
  const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(780, 780, 24, 24), oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = -0.18;
  oceanMesh.receiveShadow = true;
  worldGroup.add(oceanMesh);

  // Shared materials
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.8 });
  const roadMat = new THREE.MeshStandardMaterial({ color: '#273144', roughness: 0.85 });
  const timberMat = new THREE.MeshStandardMaterial({ color: '#8B5E3C', roughness: 0.82 });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: '#FEF08A',
    emissive: '#F59E0B',
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#67E8F9',
    emissive: '#22D3EE',
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const purpleGlowMat = new THREE.MeshStandardMaterial({
    color: '#D8B4FE',
    emissive: '#A855F7',
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  // Natural Distant Mountain Ring Perimeter (North / West / East scenic horizon)
  const mountainMat = new THREE.MeshStandardMaterial({ color: '#47596F', roughness: 0.92 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.72 });
  for (let i = 0; i < 24; i++) {
    const angle = Math.PI + (i / 23) * Math.PI * 1.15 - 0.1; // Wrap W -> N -> E, leave South open ocean!
    const dist = 148 + (i % 3) * 14;
    const mx = Math.cos(angle) * dist;
    const mz = Math.sin(angle) * dist;
    const h = 28 + (i % 4) * 10;
    const r = 20 + (i % 3) * 7;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mountainMat);
    peak.position.set(mx, h * 0.45 - 2, mz);
    worldGroup.add(peak);
    if (h > 34) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.32, 7), snowCapMat);
      cap.position.set(mx, h * 0.79 - 2, mz);
      worldGroup.add(cap);
    }
  }

  // ============================================================================
  // 2. INTERCONNECTED ROADS, PATHS & TRAVEL PORTAL GATES
  // ============================================================================
  const addRoadSegment = (x1: number, z1: number, x2: number, z2: number, width: number, mat: THREE.Material) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const road = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, len), mat);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    road.position.set(cx, Math.max(0.05, groundHeightAt(cx, cz) + 0.05), cz);
    road.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    road.receiveShadow = true;
    worldGroup.add(road);
  };

  addRoadSegment(0, -10, -56, -26, 4.4, timberMat); // City -> Forest
  addRoadSegment(0, -10, 56, -22, 4.4, stoneMat); // City -> Village
  addRoadSegment(0, -10, 0, -68, 5.2, stoneMat); // City -> Fantasy Kingdom
  addRoadSegment(0, 10, 0, 50, 4.8, timberMat); // City -> Island Paradise Pier Road

  // ============================================================================
  // 3. REGION 1: MODERN CITY (Skyscrapers, Café, Enterable Creator Loft, Plaza)
  // ============================================================================
  const cityGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#1E3A5F',
    roughness: 0.14,
    metalness: 0.72,
    clearcoat: 0.9,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.72 });

  const buildSkyscraper = (x: number, z: number, w: number, h: number, d: number, accent: string) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cityGlassMat);
    body.position.y = h / 2;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.8, d * 0.72), concreteMat);
    crown.position.y = h + 0.9;
    const beacon = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.14, 0.28, d + 0.14),
      new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.9 })
    );
    beacon.position.y = h - 0.6;
    nightGlowLights.push(beacon);
    // Illuminated window bands
    for (let fy = 2.4; fy < h - 1.5; fy += 2.6) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.65, d + 0.06), warmGlowMat);
      band.position.y = fy;
      nightGlowLights.push(band);
      g.add(band);
    }
    g.add(body, crown, beacon);
    setShadowFlags(g);
    worldGroup.add(g);
    obstacles.push({ id: `tower_${x}_${z}`, x, z, radius: Math.max(w, d) * 0.56 });
  };

  buildSkyscraper(-20, -24, 8.5, 22, 8.5, '#22D3EE');
  buildSkyscraper(22, -26, 9, 27, 9, '#7C5CFF');
  buildSkyscraper(-24, -4, 7.5, 16, 7.5, '#38BDF8');
  buildSkyscraper(26, -6, 8, 19, 8, '#EC4899');

  // Modern City Central Fountain Plaza
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.8, 0.14, 32), concreteMat);
  plazaDisc.position.set(0, 0.07, -10);
  plazaDisc.receiveShadow = true;
  worldGroup.add(plazaDisc);

  const cityFountain = new THREE.Group();
  cityFountain.position.set(0, 0.14, -10);
  const fRing = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.65, 24), stoneMat);
  fRing.position.y = 0.32;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 0.12, 24), oceanMat);
  fWater.position.y = 0.62;
  const fSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), cyanGlowMat);
  fSpire.position.y = 2.2;
  cityFountain.add(fRing, fWater, fSpire);
  setShadowFlags(cityFountain);
  worldGroup.add(cityFountain);
  obstacles.push({ id: 'city-fountain', x: 0, z: -10, radius: 3.4 });

  // Aurora Café Terrace (Interactive Landmark)
  const cafeGroup = new THREE.Group();
  cafeGroup.position.set(13, 0, -10);
  const cafeBody = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.2, 5.2), concreteMat);
  cafeBody.position.y = 2.1;
  const cafeAwning = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.25, 2.2),
    new THREE.MeshStandardMaterial({ color: '#7C5CFF', roughness: 0.65 })
  );
  cafeAwning.position.set(0, 3.1, 3.2);
  cafeAwning.rotation.x = 0.2;
  const cafeSign = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 0.18), cyanGlowMat);
  cafeSign.position.set(0, 3.8, 2.65);
  cafeGroup.add(cafeBody, cafeAwning, cafeSign);
  setShadowFlags(cafeGroup);
  worldGroup.add(cafeGroup);
  obstacles.push({ id: 'aurora-cafe', x: 13, z: -10, radius: 3.6 });
  interactables.push({
    id: 'spot-aurora-cafe',
    label: 'Aurora Café Terrace',
    kind: 'landmark',
    regionId: 'modern-city',
    x: 13,
    z: -4.8,
    radius: 3.6,
    description: 'Sip virtual espresso overlooking Modern City Plaza.',
  });

  // ENTERABLE CREATOR LOFT (Customizable Interior Room in Modern City!)
  const loftX = -15;
  const loftZ = 10;
  const interiorWallMat = new THREE.MeshStandardMaterial({ color: '#E6EAF2', roughness: 0.75 });
  const interiorFloorMat = new THREE.MeshStandardMaterial({ color: '#9C714D', roughness: 0.68 });
  const loftGroup = new THREE.Group();
  loftGroup.position.set(loftX, 0, loftZ);

  const loftFloor = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.2, 7.4), interiorFloorMat);
  loftFloor.position.y = 0.1;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 4.0, 0.3), interiorWallMat);
  backWall.position.set(0, 2.0, -3.55);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.0, 7.4), interiorWallMat);
  leftWall.position.set(-4.05, 2.0, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.0, 7.4), interiorWallMat);
  rightWall.position.set(4.05, 2.0, 0);
  const frontWallL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.0, 0.3), interiorWallMat);
  frontWallL.position.set(-2.8, 2.0, 3.55);
  const frontWallR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.0, 0.3), interiorWallMat);
  frontWallR.position.set(2.8, 2.0, 3.55);
  const loftRoof = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.3, 8.0), roadMat);
  loftRoof.position.y = 4.15;
  const ceilingLight = new THREE.PointLight('#FFE4B5', 1.4, 14);
  ceilingLight.position.set(0, 3.5, 0);
  const ceilingFixture = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 16), warmGlowMat);
  ceilingFixture.position.set(0, 3.92, 0);

  const interiorWalls = [backWall, leftWall, rightWall, frontWallL, frontWallR];
  loftGroup.add(loftFloor, ...interiorWalls, loftRoof, ceilingLight, ceilingFixture);
  setShadowFlags(loftGroup);
  worldGroup.add(loftGroup);
  interactables.push({
    id: 'spot-creator-loft',
    label: 'Enter Creator Loft (Interior)',
    kind: 'door',
    regionId: 'modern-city',
    x: loftX,
    z: loftZ + 4.4,
    radius: 3.0,
    description: 'Walk inside to customize walls, flooring, lighting, and place furniture!',
  });

  // Street Lamps lining Modern City avenues
  for (const [lx, lz] of [
    [-7, -2],
    [7, -2],
    [-7, -18],
    [7, -18],
    [-7, 6],
    [7, 6],
  ]) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.2, 8), roadMat);
    pole.position.y = 2.1;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), warmGlowMat);
    bulb.position.y = 4.25;
    nightGlowLights.push(bulb);
    lamp.add(pole, bulb);
    worldGroup.add(lamp);
  }

  // ============================================================================
  // 4. REGION 2: FOREST REGION (Pine/Oak Groves, Waterfall, Cave, Ruins, Camp)
  // ============================================================================
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: '#1B5E3F', roughness: 0.85 });
  const oakLeafMat = new THREE.MeshStandardMaterial({ color: '#2F855A', roughness: 0.82 });

  const addTree = (x: number, z: number, style: 'pine' | 'oak', scale = 1) => {
    const y = groundHeightAt(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 8), timberMat);
    trunk.position.y = 1.1;
    g.add(trunk);
    if (style === 'pine') {
      for (let t = 0; t < 3; t++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(1.65 - t * 0.38, 2.0, 8),
          pineLeafMat
        );
        cone.position.y = 2.2 + t * 1.15;
        g.add(cone);
      }
    } else {
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 1), oakLeafMat);
      c1.position.y = 3.1;
      const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), oakLeafMat);
      c2.position.set(0.8, 2.6, 0.4);
      g.add(c1, c2);
    }
    setShadowFlags(g, true, false);
    worldGroup.add(g);
    obstacles.push({ id: `tree_${x}_${z}`, x, z, radius: 0.7 * scale });
  };

  // Forest ring of trees keeping trails & landmarks clear
  const forestTreeCoords: [number, number, 'pine' | 'oak', number][] = [
    [-52, -38, 'pine', 1.2],
    [-64, -48, 'pine', 1.35],
    [-76, -54, 'pine', 1.3],
    [-92, -34, 'pine', 1.4],
    [-94, -18, 'oak', 1.25],
    [-74, -6, 'oak', 1.2],
    [-62, -6, 'pine', 1.15],
    [-48, -14, 'oak', 1.1],
    [-66, -34, 'pine', 1.15],
    [-86, -24, 'pine', 1.3],
    [-56, -46, 'oak', 1.15],
    [-70, -18, 'oak', 1.05],
  ];
  for (const [tx, tz, st, sc] of forestTreeCoords) {
    addTree(tx, tz, st, sc);
  }

  // Forest Waterfall Cliff + Animated Cascade + Pond
  const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(9.5, 1), mountainMat);
  cliff.scale.set(1.3, 1.25, 0.9);
  cliff.position.set(-88, 5.5, -48);
  setShadowFlags(cliff);
  worldGroup.add(cliff);
  obstacles.push({ id: 'forest-cliff', x: -88, z: -48, radius: 8.5 });

  const waterfallMat = new THREE.MeshPhysicalMaterial({
    color: '#67E8F9',
    emissive: '#0284C7',
    emissiveIntensity: 0.25,
    roughness: 0.12,
    transparent: true,
    opacity: 0.82,
  });
  const wf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 10.5, 0.5), waterfallMat);
  wf.position.set(-84.5, 5.1, -42.5);
  wf.rotation.y = 0.45;
  worldGroup.add(wf);
  waterfallMeshes.push(wf);

  const forestLake = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 0.12, 24), oceanMat);
  forestLake.position.set(-80, groundHeightAt(-80, -38) + 0.08, -38);
  worldGroup.add(forestLake);

  // Forest Limestone Cave Arch
  const caveGroup = new THREE.Group();
  caveGroup.position.set(-84, groundHeightAt(-84, -14), -14);
  const caveArch = new THREE.Mesh(new THREE.TorusGeometry(3.8, 1.4, 8, 14, Math.PI), mountainMat);
  caveArch.position.y = 1.6;
  const caveDark = new THREE.Mesh(
    new THREE.CircleGeometry(3.1, 14, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: '#0B1020' })
  );
  caveDark.position.set(0, 1.4, -0.4);
  caveGroup.add(caveArch, caveDark);
  worldGroup.add(caveGroup);
  obstacles.push({ id: 'forest-cave', x: -84, z: -14, radius: 3.4 });

  // Ancient Shrine Ruins & Warm Campsite
  const ruinsGroup = new THREE.Group();
  ruinsGroup.position.set(-70, groundHeightAt(-70, -30), -30);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 3.6 + (i % 2), 10), stoneMat);
    col.position.set(Math.cos(a) * 4.2, 1.8, Math.sin(a) * 4.2);
    ruinsGroup.add(col);
  }
  const shrineAltar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 1.8), stoneMat);
  shrineAltar.position.y = 0.55;
  const shrineRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), cyanGlowMat);
  shrineRune.position.y = 1.6;
  ruinsGroup.add(shrineAltar, shrineRune);
  setShadowFlags(ruinsGroup);
  worldGroup.add(ruinsGroup);

  // Campsite tent + crackling fire
  const campGroup = new THREE.Group();
  campGroup.position.set(-56, groundHeightAt(-56, -15), -15);
  const tent = new THREE.Mesh(
    new THREE.ConeGeometry(2.1, 2.3, 4),
    new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.75 })
  );
  tent.position.set(-2.2, 1.15, 0);
  const fireFlame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 6), warmGlowMat);
  fireFlame.position.set(1.2, 0.45, 0.6);
  campGroup.add(tent, fireFlame);
  worldGroup.add(campGroup);

  // ============================================================================
  // 5. REGION 3: VILLAGE REGION (Cottages, Spinning Windmill, Farms, Market, Well)
  // ============================================================================
  const plasterMat = new THREE.MeshStandardMaterial({ color: '#F5EFE6', roughness: 0.85 });
  const roofTerracotta = new THREE.MeshStandardMaterial({ color: '#B4533C', roughness: 0.78 });

  const buildCottage = (x: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, groundHeightAt(x, z), z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 4.6), plasterMat);
    base.position.y = 1.6;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.6, 4), roofTerracotta);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.5;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.0, 0.16), timberMat);
    door.position.set(0, 1.0, 2.32);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 0.16), warmGlowMat);
    win.position.set(1.65, 1.8, 2.32);
    nightGlowLights.push(win);
    g.add(base, roof, door, win);
    setShadowFlags(g);
    worldGroup.add(g);
    obstacles.push({ id: `cottage_${x}_${z}`, x, z, radius: 3.3 });
  };

  buildCottage(60, -10, 0.4);
  buildCottage(78, -12, -0.5);
  buildCottage(64, -40, 0.2);

  // Hilltop Windmill with Animated Rotating Sails!
  const millX = 84;
  const millZ = -36;
  const millGroup = new THREE.Group();
  millGroup.position.set(millX, groundHeightAt(millX, millZ), millZ);
  const millTower = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.8, 9.2, 12), plasterMat);
  millTower.position.y = 4.6;
  const millRoof = new THREE.Mesh(new THREE.ConeGeometry(2.25, 2.3, 12), roofTerracotta);
  millRoof.position.y = 10.3;
  const windmillBlades = new THREE.Group();
  windmillBlades.position.set(0, 8.2, 2.1);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 10), timberMat);
  hub.rotation.x = Math.PI / 2;
  windmillBlades.add(hub);
  for (let b = 0; b < 4; b++) {
    const bladeGroup = new THREE.Group();
    bladeGroup.rotation.z = (b / 4) * Math.PI * 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, 0.12), timberMat);
    spar.position.y = 2.2;
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.4, 0.06), plasterMat);
    sail.position.set(0.42, 2.4, 0.04);
    bladeGroup.add(spar, sail);
    windmillBlades.add(bladeGroup);
  }
  millGroup.add(millTower, millRoof, windmillBlades);
  setShadowFlags(millGroup);
  worldGroup.add(millGroup);
  obstacles.push({ id: 'village-windmill', x: millX, z: millZ, radius: 3.2 });

  // Village Stone Wishing Well + Farm Plots + Market Stalls
  const wellGroup = new THREE.Group();
  wellGroup.position.set(60, groundHeightAt(60, -32), -32);
  const wellBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 1.1, 14), stoneMat);
  wellBase.position.y = 0.55;
  const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.1, 4), roofTerracotta);
  wellRoof.position.y = 2.65;
  wellGroup.add(wellBase, wellRoof);
  setShadowFlags(wellGroup);
  worldGroup.add(wellGroup);

  // Golden Wheat Farm Plot
  const wheatMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.82 });
  const farmBase = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 7), timberMat);
  farmBase.position.set(82, groundHeightAt(82, -24) + 0.1, -24);
  worldGroup.add(farmBase);
  for (let r = 0; r < 4; r++) {
    const row = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.72, 0.9), wheatMat);
    row.position.set(82, groundHeightAt(82, -24) + 0.52, -26.4 + r * 1.6);
    worldGroup.add(row);
  }

  // Harvest Market Stalls
  for (const [mx, mz, col] of [
    [68, -20, '#EF4444'],
    [73, -20, '#3B82F6'],
  ] as const) {
    const stall = new THREE.Group();
    stall.position.set(mx, groundHeightAt(mx, mz), mz);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 1.3), timberMat);
    desk.position.y = 0.5;
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.25, 1.9),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 })
    );
    top.position.y = 2.6;
    top.rotation.x = 0.16;
    stall.add(desk, top);
    setShadowFlags(stall);
    worldGroup.add(stall);
    obstacles.push({ id: `stall_${mx}_${mz}`, x: mx, z: mz, radius: 1.7 });
  }

  // ============================================================================
  // 6. REGION 4: FANTASY KINGDOM (Castle, Floating Crystal Isles, Glow Mushrooms)
  // ============================================================================
  const castleStone = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.65 });
  const castleSpireMat = new THREE.MeshPhysicalMaterial({
    color: '#6D28D9',
    roughness: 0.24,
    metalness: 0.45,
    clearcoat: 0.65,
  });

  const castleGroup = new THREE.Group();
  const cBaseY = groundHeightAt(0, -96);
  castleGroup.position.set(0, cBaseY, -96);
  const keep = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 12), castleStone);
  keep.position.y = 6;
  const mainSpireBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 18, 16), castleStone);
  mainSpireBase.position.y = 9;
  const mainSpireRoof = new THREE.Mesh(new THREE.ConeGeometry(3.9, 8.5, 16), castleSpireMat);
  mainSpireRoof.position.y = 22.2;
  const castleGem = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), purpleGlowMat);
  castleGem.position.y = 27.6;
  castleGroup.add(keep, mainSpireBase, mainSpireRoof, castleGem);

  for (const [tx, tz] of [
    [-8, 6],
    [8, 6],
    [-8, -6],
    [8, -6],
  ]) {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 13, 12), castleStone);
    turret.position.set(tx, 6.5, tz);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 5.2, 12), castleSpireMat);
    roof.position.set(tx, 15.6, tz);
    castleGroup.add(turret, roof);
  }
  setShadowFlags(castleGroup);
  worldGroup.add(castleGroup);
  obstacles.push({ id: 'fantasy-castle', x: 0, z: -96, radius: 9.8 });

  // 3 Levitating Floating Crystal Islands overhead
  const islandSpecs: [number, number, number, number][] = [
    [-24, 15, -88, 1.1],
    [24, 18, -90, 1.25],
    [0, 23, -110, 1.35],
  ];
  for (const [fx, fy, fz, sc] of islandSpecs) {
    const fl = new THREE.Group();
    fl.position.set(fx, fy, fz);
    fl.scale.setScalar(sc);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(4.2, 6.2, 7), mountainMat);
    rock.rotation.x = Math.PI;
    rock.position.y = -2.2;
    const turf = new THREE.Mesh(
      new THREE.CylinderGeometry(4.3, 4.0, 0.75, 10),
      new THREE.MeshStandardMaterial({ color: '#4C1D95', roughness: 0.75 })
    );
    turf.position.y = 1.0;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), purpleGlowMat);
    crystal.scale.set(0.65, 2.1, 0.65);
    crystal.position.y = 3.2;
    const rune = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.08, 8, 28), cyanGlowMat);
    rune.rotation.x = Math.PI / 2;
    rune.position.y = -0.4;
    fl.add(rock, turf, crystal, rune);
    worldGroup.add(fl);
    floatingIslands.push(fl);
  }

  // Giant Bioluminescent Mushroom Grove
  for (const [mx, mz, sc] of [
    [-16, -86, 1.3],
    [-21, -92, 1.05],
    [-12, -93, 0.9],
    [18, -84, 1.2],
  ]) {
    const mush = new THREE.Group();
    mush.position.set(mx, groundHeightAt(mx, mz), mz);
    mush.scale.setScalar(sc);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 2.4, 10), plasterMat);
    stem.position.y = 1.2;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      purpleGlowMat
    );
    cap.position.y = 2.2;
    mush.add(stem, cap);
    worldGroup.add(mush);
    obstacles.push({ id: `mush_${mx}_${mz}`, x: mx, z: mz, radius: 1.0 });
  }

  // Arcane Spire Tower (east of Citadel)
  const spireGroup = new THREE.Group();
  spireGroup.position.set(22, groundHeightAt(22, -92), -92);
  const spireShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 12, 10), castleStone);
  spireShaft.position.y = 6;
  const spireOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), cyanGlowMat);
  spireOrb.position.y = 14.2;
  spireGroup.add(spireShaft, spireOrb);
  setShadowFlags(spireGroup);
  worldGroup.add(spireGroup);
  obstacles.push({ id: 'arcane-spire', x: 22, z: -92, radius: 2.3 });

  // ============================================================================
  // 7. REGION 5: ISLAND PARADISE (Beaches, Palms, Pier, Boats, Bungalows, Lighthouse)
  // ============================================================================
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.72 });
  const addPalmTree = (x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, Math.max(0, groundHeightAt(x, z)), z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 5.2, 8), timberMat);
    trunk.position.y = 2.6;
    trunk.rotation.z = 0.14;
    g.add(trunk);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 5), palmLeafMat);
      frond.position.set(0.35 + Math.cos(a) * 1.1, 5.1, Math.sin(a) * 1.1);
      frond.rotation.z = -Math.PI / 2.3;
      frond.rotation.y = -a;
      g.add(frond);
    }
    setShadowFlags(g, true, false);
    worldGroup.add(g);
    obstacles.push({ id: `palm_${x}_${z}`, x, z, radius: 0.6 });
  };

  for (const [px, pz] of [
    [-16, 56],
    [-22, 66],
    [16, 56],
    [22, 68],
    [12, 78],
    [-12, 80],
  ]) {
    addPalmTree(px, pz);
  }

  // Wooden Harbor Dock + 2 Bobbing Sailboats
  const pier = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 15), timberMat);
  pier.position.set(-14, 0.38, 70);
  pier.receiveShadow = true;
  worldGroup.add(pier);

  const buildSailboat = (x: number, z: number, rotY: number) => {
    const boat = new THREE.Group();
    boat.position.set(x, -0.05, z);
    boat.rotation.y = rotY;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 4.2), plasterMat);
    hull.position.y = 0.2;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 8), timberMat);
    mast.position.y = 2.2;
    const sail = new THREE.Mesh(
      new THREE.ConeGeometry(1.5, 3.4, 3),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.6 })
    );
    sail.position.set(0, 2.4, 0.3);
    boat.add(hull, mast, sail);
    worldGroup.add(boat);
    boats.push(boat);
  };
  buildSailboat(-19, 76, 0.4);
  buildSailboat(24, 86, -0.7);

  // Overwater Resort Bungalow
  const bungalow = new THREE.Group();
  bungalow.position.set(16, 0.25, 64);
  const bDeck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.3, 5.4), timberMat);
  bDeck.position.y = 0.6;
  const bCabin = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.8, 4.0), plasterMat);
  bCabin.position.y = 2.1;
  const bThatch = new THREE.Mesh(
    new THREE.ConeGeometry(4.0, 2.2, 4),
    new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.9 })
  );
  bThatch.rotation.y = Math.PI / 4;
  bThatch.position.y = 4.6;
  bungalow.add(bDeck, bCabin, bThatch);
  setShadowFlags(bungalow);
  worldGroup.add(bungalow);
  obstacles.push({ id: 'island-bungalow', x: 16, z: 64, radius: 3.1 });

  // Tide-Locked Coastal Lighthouse with Rotating Beam!
  const lhGroup = new THREE.Group();
  lhGroup.position.set(0, Math.max(0.1, groundHeightAt(0, 86)), 86);
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 11.5, 16), plasterMat);
  lhBase.position.y = 5.75;
  const lhStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(1.88, 2.08, 2.6, 16),
    new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.65 })
  );
  lhStripe.position.y = 6.2;
  const lhLantern = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.7, 14), warmGlowMat);
  lhLantern.position.y = 12.2;
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.6, 14), roadMat);
  lhCap.position.y = 13.8;
  const lighthouseBeam = new THREE.Group();
  lighthouseBeam.position.y = 12.2;
  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(3.2, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#FEF08A',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beamCone.rotation.z = -Math.PI / 2;
  beamCone.position.x = 11.5;
  lighthouseBeam.add(beamCone);
  lhGroup.add(lhBase, lhStripe, lhLantern, lhCap, lighthouseBeam);
  setShadowFlags(lhGroup);
  worldGroup.add(lhGroup);
  obstacles.push({ id: 'island-lighthouse', x: 0, z: 86, radius: 2.6 });

  // ============================================================================
  // 8. DRIFTING 3D CLOUDS + RAIN WEATHER PARTICLE SYSTEM
  // ============================================================================
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    roughness: 0.95,
    transparent: true,
    opacity: 0.88,
  });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    cg.position.set(
      -120 + (i * 37) % 240,
      36 + (i % 4) * 5,
      -110 + ((i * 53) % 220)
    );
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(4.5, 10, 8), cloudMat);
    p1.scale.set(1.8, 0.65, 1.1);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 8), cloudMat);
    p2.position.set(4.2, -0.4, 0.8);
    p2.scale.set(1.4, 0.55, 1.0);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(3.0, 10, 8), cloudMat);
    p3.position.set(-4.0, -0.5, -0.6);
    p3.scale.set(1.3, 0.55, 0.9);
    cg.add(p1, p2, p3);
    cloudsGroup.add(cg);
  }
  worldGroup.add(cloudsGroup);

  // Rain streaks (toggled visible when weather === 'rain')
  const rainCount = 900;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 90;
    rainPositions[i * 3 + 1] = Math.random() * 28;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: '#BAE6FD',
    size: 0.24,
    transparent: true,
    opacity: 0.72,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  worldGroup.add(rainPoints);

  // ============================================================================
  // 9. 8 ARTICULATED WORLD NPCS
  // ============================================================================
  for (let i = 0; i < ZYNORA_NPCS.length; i++) {
    const npc = ZYNORA_NPCS[i];
    const g = new THREE.Group();
    const y = Math.max(0, groundHeightAt(npc.x, npc.z));
    g.position.set(npc.x, y, npc.z);

    const coatMat = new THREE.MeshStandardMaterial({ color: npc.primaryColor, roughness: 0.7 });
    const accMat = new THREE.MeshStandardMaterial({
      color: npc.accentColor,
      emissive: npc.accentColor,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const npcSkin = new THREE.MeshStandardMaterial({ color: npc.skinTone, roughness: 0.65 });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.82, 12), roadMat);
    legs.position.y = 0.41;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.62, 14), coatMat);
    torso.position.y = 1.12;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 18), accMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.44;
    const head = new THREE.Group();
    head.position.y = 1.62;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), npcSkin);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 6, 20), accMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.32;
    head.add(skull, halo);
    g.add(legs, torso, scarf, head);
    setShadowFlags(g);
    worldGroup.add(g);

    npcs.push({ spec: npc, group: g, head, phase: i * 1.1 });
    interactables.push({
      id: `interact_${npc.id}`,
      label: `Talk to ${npc.name} (${npc.role})`,
      kind: 'npc',
      regionId: npc.regionId,
      x: npc.x,
      z: npc.z,
      radius: 3.6,
      description: npc.greeting,
      npc,
    });
  }

  // ============================================================================
  // 10. MYSTERY CLUE BEACONS ACROSS ALL 5 REGIONS
  // ============================================================================
  for (const mystery of mysteries) {
    for (const clue of mystery.clues) {
      const cg = new THREE.Group();
      const cy = Math.max(0.1, groundHeightAt(clue.x, clue.z));
      cg.position.set(clue.x, cy, clue.z);

      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.35, 10), stoneMat);
      ped.position.y = 0.18;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), cyanGlowMat);
      gem.position.y = 1.15;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 22), warmGlowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.6;
      cg.add(ped, gem, ring);
      worldGroup.add(cg);

      clueBeacons.set(clue.id, cg);
      interactables.push({
        id: `clue_${clue.id}`,
        label: `Inspect Clue: ${clue.title}`,
        kind: 'clue',
        regionId: clue.regionId,
        x: clue.x,
        z: clue.z,
        radius: 3.8,
        description: clue.evidenceText,
        mysteryId: mystery.id,
        clueId: clue.id,
      });
    }
  }

  // Subtle Region Waypoint Pylons at each region spawn point
  for (const region of ZYNORA_REGIONS) {
    const px = region.spawnPoint[0] + 4.5;
    const pz = region.spawnPoint[1] - 3.5;
    const py = Math.max(0, groundHeightAt(px, pz));
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.12, 8, 20, Math.PI),
      new THREE.MeshStandardMaterial({
        color: region.accentHex,
        emissive: region.accentHex,
        emissiveIntensity: 0.55,
      })
    );
    arch.position.set(px, py + 0.2, pz);
    worldGroup.add(arch);
  }

  const applyInteriorStyle = (style: InteriorStyleConfig) => {
    interiorWallMat.color.set(style.wallColor);
    interiorFloorMat.color.set(style.floorColor);
    if (style.lightingTone === 'aurora') {
      ceilingLight.color.set('#A78BFA');
      ceilingLight.intensity = 1.8;
    } else if (style.lightingTone === 'daylight') {
      ceilingLight.color.set('#F8FAFC');
      ceilingLight.intensity = 1.65;
    } else {
      ceilingLight.color.set('#FFE4B5');
      ceilingLight.intensity = 1.45;
    }
  };

  const updateClueVisibility = (
    discoveredClueIds: Set<string>,
    solvedMysteryIds: Set<string>
  ) => {
    for (const mystery of mysteries) {
      const isSolved = solvedMysteryIds.has(mystery.id);
      for (const clue of mystery.clues) {
        const beacon = clueBeacons.get(clue.id);
        if (!beacon) continue;
        beacon.visible = !isSolved && !discoveredClueIds.has(clue.id);
      }
    }
  };

  const dispose = () => {
    groundTex.dispose();
    worldGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) mat?.dispose();
      }
    });
  };

  return {
    worldGroup,
    groundMesh,
    oceanMesh,
    waterfallMeshes,
    windmillBlades,
    floatingIslands,
    lighthouseBeam,
    cloudsGroup,
    boats,
    nightGlowLights,
    rainPoints,
    npcs,
    clueBeacons,
    obstacles,
    interactables,
    interiorRefs: {
      walls: interiorWalls,
      floor: loftFloor,
      ceilingLight,
    },
    applyInteriorStyle,
    updateClueVisibility,
    dispose,
  };
}
