import * as THREE from 'three';
import { disposeSceneSubtree } from '../regionManager';
import type {
  LoadedRegionInstance,
  RaceCourseSpec,
  RegionLocationMarker,
  VehicleSpawnSpec,
  WorldBoxCollider,
  WorldCircleCollider,
  WorldInteractable,
  WorldRegionFactory,
} from '../types';
import {
  buildInteractiveBench,
  buildRegionPortalGate,
  buildResourceNodeMesh,
  buildSignpost,
  buildTreasureChestMesh,
  buildWildlifeDeerMesh,
  buildWorldNpc,
  createOrganicGroundTexture,
  createPlankTexture,
  createSeededRandom,
  createStoneBrickTexture,
  smoothstep,
  updateWorldNpcList,
  type AnimatedWildlifeDeer,
  type AnimatedWorldNpc,
} from './sharedProps';
import {
  buildFarmOrWildAnimal,
  updateAnimatedAnimals,
  type AnimatedAnimalEntity,
} from '../livingNpcSystem';

// ============================================================================
// EMERALD WILDS FOREST — 4 ATMOSPHERIC SUBREGIONS & 7 LOCATIONS
// ============================================================================

export const FOREST_REGION_LOCATIONS: RegionLocationMarker[] = [
  {
    id: 'forest-green-valley',
    name: 'Green Valley Forest & Campsite',
    subtitle: 'Subregion 1 · Sunlit Woodland Clearing',
    description:
      'A warm emerald clearing framed by oak and silver birch groves, timber footbridges, and the Lanternlight Ranger Campsite with a crackling fire.',
    x: 0,
    z: 18,
    discoverRadius: 20,
    spawnX: 0,
    spawnZ: 24,
    xpReward: 40,
    category: 'settlement',
  },
  {
    id: 'forest-misty-lake',
    name: 'Misty Forest & Mirror Lake',
    subtitle: 'Subregion 2 · Drift-Mist Woodland & Lake',
    description:
      'Low translucent mist drifts between tall cypress trees surrounding Whispering Mirror Lake, complete with lily pads and a timber jetty.',
    x: -50,
    z: 8,
    discoverRadius: 22,
    spawnX: -32,
    spawnZ: 12,
    xpReward: 55,
    category: 'nature',
  },
  {
    id: 'forest-ancient-ruins',
    name: 'Ancient Forest & Sunken Ruins',
    subtitle: 'Subregion 3 · Giant Redwoods & Stone Sanctuary',
    description:
      'Colossal ancient redwoods shelter a moss-draped stone temple ring and humming emerald rune obelisk waiting for future Zynora mysteries.',
    x: -10,
    z: -48,
    discoverRadius: 22,
    spawnX: -10,
    spawnZ: -32,
    xpReward: 65,
    category: 'landmark',
  },
  {
    id: 'forest-mountain-falls',
    name: 'Mountain Forest & Silverveil Falls',
    subtitle: 'Subregion 4 · Alpine Pine Ridges & Waterfall',
    description:
      'Steep pine-clad ridges drop into the foaming basin of Silverveil Waterfall, feeding the winding woodland river.',
    x: 48,
    z: -36,
    discoverRadius: 20,
    spawnX: 34,
    spawnZ: -26,
    xpReward: 60,
    category: 'nature',
  },
  {
    id: 'forest-echo-cave',
    name: 'Echo Mineral Cavern',
    subtitle: 'Explorable Natural Forest Cave',
    description:
      'A deep carved limestone cave nestled into the eastern mountain wall, lit by glowing turquoise quartz clusters and subterranean drips.',
    x: 62,
    z: 10,
    discoverRadius: 15,
    spawnX: 48,
    spawnZ: 10,
    hidden: true,
    xpReward: 85,
    category: 'hidden',
  },
  {
    id: 'forest-eagle-viewpoint',
    name: 'Eagle Crest Scenic Overlook',
    subtitle: 'High Ridge Canopy Viewpoint',
    description:
      'A wooden timber observation platform perched atop the south-east rocky outcrop with sweeping vistas over all four forest subregions.',
    x: 46,
    z: 48,
    discoverRadius: 16,
    spawnX: 42,
    spawnZ: 42,
    hidden: true,
    xpReward: 80,
    category: 'hidden',
  },
  {
    id: 'forest-ancient-tree-valley',
    name: 'Ancient Tree Valley & Stone Arch',
    subtitle: 'Subregion 5 · Giant Canopy & Natural Bridge',
    description:
      'A sheltered glen of towering thousand-year-old redwoods spanned by a mossy natural stone arch where wild horses graze beside wildflowers.',
    x: -46,
    z: -42,
    discoverRadius: 20,
    spawnX: -36,
    spawnZ: -36,
    xpReward: 70,
    category: 'nature',
  },
];

// ============================================================================
// TERRAIN, RIVER, LAKE & BRIDGE HEIGHT SAMPLING
// ============================================================================

function forestRiverX(z: number): number {
  return 18 + Math.sin(z * 0.045) * 9.5;
}

function sampleForestGround(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let h =
    1.1 +
    Math.sin(x * 0.04) * Math.cos(z * 0.045) * 1.2 +
    Math.sin(x * 0.085 - z * 0.06) * 0.45;

  // Flatten Green Valley Campsite clearing around (0, 18)
  const campFlat = 1 - smoothstep(12, 24, Math.hypot(x, z - 18));
  h = h * (1 - campFlat) + 1.35 * campFlat;

  // Flatten Ancient Ruins sanctuary around (-10, -48)
  const ruinFlat = 1 - smoothstep(14, 24, Math.hypot(x + 10, z + 48));
  h = h * (1 - ruinFlat) + 2.1 * ruinFlat;

  // Lift Mountain Forest alpine ridges (East & NE)
  const mtnLift = (1 - smoothstep(16, 48, Math.hypot(x - 66, z + 42))) * 14.5;
  h += mtnLift;

  // Lift Eagle Crest Scenic Overlook (SE around 46, 48)
  const crestLift = (1 - smoothstep(9, 28, Math.hypot(x - 46, z - 48))) * 8.2;
  h += crestLift;

  // Lift Echo Cave rock bluff (68, 10)
  const caveBluff = (1 - smoothstep(10, 22, Math.hypot(x - 74, z - 10))) * 10.5;
  h += caveBluff;

  // Carve Winding Woodland River
  const rx = forestRiverX(z);
  const dRiver = Math.abs(x - rx);
  if (dRiver < 9.5 && z > -46) {
    const carve = 1 - smoothstep(3.4, 9.5, dRiver);
    h = h * (1 - carve) + -1.4 * carve;
  }

  // Carve Whispering Mirror Lake (Misty Forest around -52, 8)
  const dLake = Math.hypot(x + 52, z - 8);
  if (dLake < 20) {
    const carve = 1 - smoothstep(11, 20, dLake);
    h = h * (1 - carve) + -1.55 * carve;
  }

  // Carve Silverveil Waterfall Plunge Pool around (42, -32)
  const dPool = Math.hypot(x - 42, z + 32);
  if (dPool < 13) {
    const carve = 1 - smoothstep(5, 13, dPool);
    h = h * (1 - carve) + -1.35 * carve;
  }

  // Outer forested alpine mountain ring
  if (r > 96) {
    const t = smoothstep(96, 148, r);
    const ang = Math.atan2(z, x);
    h += t * t * 34 * (0.7 + 0.3 * Math.sin(ang * 9));
  }

  return h;
}

export function sampleForestRegionHeight(x: number, z: number): number {
  let h = sampleForestGround(x, z);

  // Southern Wooden Bridge over Forest River at z in [14.5, 20.5]
  const sbx = forestRiverX(17.5);
  if (z >= 14.4 && z <= 20.6 && Math.abs(x - sbx) <= 8.5) {
    const u = (x - sbx) / 8.5;
    h = Math.max(h, 1.15 + Math.cos(u * Math.PI * 0.5) * 0.95);
  }

  // Northern Wooden Trail Bridge over River at z in [-24.5, -19.5]
  const nbx = forestRiverX(-22);
  if (z >= -24.6 && z <= -19.4 && Math.abs(x - nbx) <= 8.2) {
    const u = (x - nbx) / 8.2;
    h = Math.max(h, 1.3 + Math.cos(u * Math.PI * 0.5) * 0.85);
  }

  // Misty Lake Wooden Jetty Pier (x in [-44, -32], z in [6, 10])
  if (x >= -44 && x <= -32 && z >= 6.0 && z <= 10.0) {
    h = Math.max(h, 0.45);
  }

  // Echo Cave walkable interior floor (x in [52, 66], z in [6.5, 13.5])
  if (x >= 52 && x <= 66 && z >= 6.5 && z <= 13.5) {
    h = Math.max(h, 1.45);
  }

  return h;
}

function isBlockedForestWater(x: number, z: number): boolean {
  const sbx = forestRiverX(17.5);
  if (z >= 14.4 && z <= 20.6 && Math.abs(x - sbx) <= 8.5) return false;
  const nbx = forestRiverX(-22);
  if (z >= -24.6 && z <= -19.4 && Math.abs(x - nbx) <= 8.2) return false;
  if (x >= -44 && x <= -32 && z >= 6.0 && z <= 10.0) return false;
  return sampleForestGround(x, z) < -0.52;
}

// ============================================================================
// REGION FACTORY
// ============================================================================

export const forestRegionFactory: WorldRegionFactory = {
  id: 'forest-region',
  build({ isSoftwareGl, maxAnisotropy, onProgress }): LoadedRegionInstance {
    onProgress?.('Sculpting Emerald Wilds terrain & four forest subregions...', 24);
    const group = new THREE.Group();
    const circleColliders: WorldCircleCollider[] = [];
    const boxColliders: WorldBoxCollider[] = [];
    const interactables: WorldInteractable[] = [];
    const castShadow = !isSoftwareGl;

    // ------------------------------------------------------------------------
    // 1. MULTI-SUBREGION VERTEX-BLENDED TERRAIN & WATER
    // ------------------------------------------------------------------------
    const groundTex = createOrganicGroundTexture('#DCE4D8', 22, 30, maxAnisotropy, 4409);
    const segs = isSoftwareGl ? 68 : 108;
    const geo = new THREE.PlaneGeometry(310, 310, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);

    const cGreenValley = new THREE.Color('#4B8548');
    const cMistyMoss = new THREE.Color('#2E6658');
    const cAncientFloor = new THREE.Color('#3B5436');
    const cAlpineRock = new THREE.Color('#68737D');
    const cTrailDirt = new THREE.Color('#9E815B');
    const cBed = new THREE.Color('#2A4A4F');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = sampleForestGround(vx, vz);
      pos.setY(i, vy);

      if (vy < -0.45) {
        tmp.copy(cBed);
      } else if (vy > 7.5) {
        tmp.copy(cAlpineRock);
      } else if (vx < -22 && vz > -20) {
        tmp.copy(cMistyMoss); // Misty Forest subregion
      } else if (vz < -22 && vx < 20) {
        tmp.copy(cAncientFloor); // Ancient Forest subregion
      } else {
        tmp.copy(cGreenValley); // Green Valley Forest subregion
      }

      // Forest dirt footpath corridors
      const nearNorthPath = Math.abs(vx + 4) < 2.6 && vz > -44 && vz < 52;
      const nearEastPath = Math.abs(vz - 17.5) < 2.4 && vx > -34 && vx < 52;
      if ((nearNorthPath || nearEastPath) && vy > -0.1) {
        tmp.lerp(cTrailDirt, 0.72);
      }

      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ map: groundTex, vertexColors: true, roughness: 0.92 })
    );
    terrain.receiveShadow = true;
    group.add(terrain);

    // River, Mirror Lake & Waterfall Water Plane
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#2090A6',
      roughness: 0.14,
      metalness: 0.22,
      transparent: true,
      opacity: 0.84,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(250, 250), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.35;
    group.add(water);

    // Silverveil Cascading Waterfall Ribbon at (48, -36)
    const fallsMat = new THREE.MeshStandardMaterial({
      color: '#BAE6FD',
      emissive: '#38BDF8',
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.82,
      roughness: 0.2,
    });
    const waterfallMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 14.5), fallsMat);
    waterfallMesh.position.set(48, 6.2, -37);
    waterfallMesh.rotation.y = -0.6;
    group.add(waterfallMesh);

    const mistFoam = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 6.2, 0.6, 18),
      new THREE.MeshBasicMaterial({ color: '#E0F2FE', transparent: true, opacity: 0.45 })
    );
    mistFoam.position.set(44, -0.1, -33);
    group.add(mistFoam);

    onProgress?.('Growing oak, birch, cypress, pine & giant redwood varieties...', 50);

    // ------------------------------------------------------------------------
    // 2. FOUR DISTINCT TREE VARIETIES ACROSS THE 4 SUBREGIONS
    // ------------------------------------------------------------------------
    const rand = createSeededRandom(7719);
    const darkBark = new THREE.MeshStandardMaterial({ color: '#5A3D28', roughness: 0.9 });
    const birchBark = new THREE.MeshStandardMaterial({ color: '#E5E7EB', roughness: 0.82 });
    const redwoodBark = new THREE.MeshStandardMaterial({ color: '#6E3524', roughness: 0.88 });
    const oakLeaf = new THREE.MeshStandardMaterial({ color: '#2F855A', roughness: 0.8 });
    const birchLeaf = new THREE.MeshStandardMaterial({ color: '#65A30D', roughness: 0.78 });
    const pineLeaf = new THREE.MeshStandardMaterial({ color: '#1E4D3B', roughness: 0.82 });
    const mistyLeaf = new THREE.MeshStandardMaterial({ color: '#1F6E66', roughness: 0.8 });

    const treeCount = isSoftwareGl ? 92 : 145;
    let placed = 0;
    let attempts = 0;
    while (placed < treeCount && attempts < 600) {
      attempts++;
      const tx = (rand() - 0.5) * 188;
      const tz = (rand() - 0.5) * 188;
      if (Math.hypot(tx, tz) > 96) continue;
      if (Math.hypot(tx, tz - 18) < 13) continue; // Keep campsite clear
      if (Math.hypot(tx + 10, tz + 48) < 15) continue; // Keep ancient ruins clear
      if (Math.hypot(tx - 46, tz - 48) < 10) continue; // Keep overlook clear
      if (Math.hypot(tx - 58, tz - 10) < 13) continue; // Keep cave entrance clear
      if (Math.abs(tx + 4) < 4.2 && tz > -45 && tz < 56) continue; // Keep main path clear
      if (Math.abs(tz - 17.5) < 4.2 && tx > -36 && tx < 56) continue;
      const ty = sampleForestGround(tx, tz);
      if (ty < 0.25) continue;

      const tg = new THREE.Group();
      tg.position.set(tx, ty - 0.15, tz);

      if (vzIsAncient(tx, tz)) {
        // Giant Redwood Tree (Ancient Forest)
        const sc = 1.25 + rand() * 0.75;
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.62 * sc, 1.05 * sc, 13.5 * sc, 9),
          redwoodBark
        );
        trunk.position.y = 6.75 * sc;
        trunk.castShadow = castShadow;
        tg.add(trunk);
        for (let k = 0; k < 3; k++) {
          const tier = new THREE.Mesh(
            new THREE.ConeGeometry((3.8 - k * 0.85) * sc, 4.6 * sc, 8),
            pineLeaf
          );
          tier.position.y = (9.5 + k * 2.8) * sc;
          tier.castShadow = castShadow;
          tg.add(tier);
        }
        circleColliders.push({ id: `redwood-${placed}`, x: tx, z: tz, radius: 1.05 * sc });
      } else if (tx > 22) {
        // Alpine Mountain Pine (Mountain Forest)
        const sc = 0.9 + rand() * 0.55;
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2 * sc, 0.34 * sc, 4.2 * sc, 7),
          darkBark
        );
        trunk.position.y = 2.1 * sc;
        tg.add(trunk);
        for (let k = 0; k < 3; k++) {
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry((2.3 - k * 0.52) * sc, 3.2 * sc, 7),
            pineLeaf
          );
          cone.position.y = (3.4 + k * 1.9) * sc;
          cone.castShadow = castShadow;
          tg.add(cone);
        }
        circleColliders.push({ id: `pine-${placed}`, x: tx, z: tz, radius: 0.55 });
      } else if (tx < -22) {
        // Misty Forest Cypress / Willow
        const sc = 0.95 + rand() * 0.45;
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24 * sc, 0.42 * sc, 6.4 * sc, 7),
          darkBark
        );
        trunk.position.y = 3.2 * sc;
        tg.add(trunk);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(2.4 * sc, 6.2 * sc, 8), mistyLeaf);
        crown.position.y = 6.8 * sc;
        crown.castShadow = castShadow;
        tg.add(crown);
        circleColliders.push({ id: `cypress-${placed}`, x: tx, z: tz, radius: 0.6 });
      } else {
        // Green Valley Forest Oak or Silver Birch
        const isBirch = placed % 3 === 0;
        const sc = 0.85 + rand() * 0.45;
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2 * sc, 0.32 * sc, 3.8 * sc, 7),
          isBirch ? birchBark : darkBark
        );
        trunk.position.y = 1.9 * sc;
        trunk.castShadow = castShadow;
        tg.add(trunk);
        const foliage = new THREE.Mesh(
          new THREE.DodecahedronGeometry(2.2 * sc, 1),
          isBirch ? birchLeaf : oakLeaf
        );
        foliage.position.y = 4.6 * sc;
        foliage.castShadow = castShadow;
        tg.add(foliage);
        circleColliders.push({ id: `oak-${placed}`, x: tx, z: tz, radius: 0.55 });
      }

      group.add(tg);
      placed++;
    }

    function vzIsAncient(x: number, z: number): boolean {
      return z < -24 && x < 24;
    }

    // Drifting Ground-Mist Planes inside Misty Forest Subregion
    const mistSheets: THREE.Mesh[] = [];
    const mistMat = new THREE.MeshBasicMaterial({
      color: '#CCFBF1',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let m = 0; m < 6; m++) {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), mistMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.set(-48 + (m % 3) * 14, 0.85 + (m % 2) * 0.55, -10 + Math.floor(m / 3) * 22);
      group.add(sheet);
      mistSheets.push(sheet);
    }

    onProgress?.('Building Ranger Campsite, Ancient Ruins & Echo Cavern...', 74);

    // ------------------------------------------------------------------------
    // 3. SUBREGION LANDMARKS: CAMPSITE, BRIDGES, RUINS, ECHO CAVE & VIEWPOINT
    // ------------------------------------------------------------------------
    const plankTex = createPlankTexture('#8C5D38', 4, maxAnisotropy);
    const woodMat = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.8 });
    const ruinTex = createStoneBrickTexture('#7B847E', '#3F4B43', 3, maxAnisotropy);
    const ruinMat = new THREE.MeshStandardMaterial({ map: ruinTex, roughness: 0.88 });

    // A) Green Valley Lanternlight Ranger Campsite (0, 18)
    const fireGlow = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 1.35, 8),
      new THREE.MeshStandardMaterial({
        color: '#FB923C',
        emissive: '#F97316',
        emissiveIntensity: 1.5,
      })
    );
    fireGlow.position.set(0, sampleForestGround(0, 18) + 0.65, 18);
    group.add(fireGlow);

    // Ring of campfire stones
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), ruinMat);
      st.position.set(Math.cos(a) * 1.0, sampleForestGround(0, 18) + 0.2, 18 + Math.sin(a) * 1.0);
      group.add(st);
    }
    // Canvas A-Frame Tents
    const tentMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.82 });
    const tentMat2 = new THREE.MeshStandardMaterial({ color: '#0D9488', roughness: 0.82 });
    for (const [tx, tz, rot, tm] of [
      [-6.5, 15, 0.5, tentMat],
      [6.2, 14, -0.6, tentMat2],
    ] as [number, number, number, THREE.Material][]) {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.8, 4), tm);
      tent.position.set(tx, sampleForestGround(tx, tz) + 1.35, tz);
      tent.rotation.y = rot;
      tent.castShadow = castShadow;
      group.add(tent);
      circleColliders.push({ id: `tent-${tx}`, x: tx, z: tz, radius: 2.2 });
    }
    const campBench = buildInteractiveBench('#7C5233', '#3F3F46', castShadow);
    campBench.position.set(0, sampleForestGround(0, 22), 22.2);
    campBench.rotation.y = Math.PI;
    group.add(campBench);

    // B) Wooden Bridges over Forest River & Mirror Lake Jetty
    for (const bz of [17.5, -22]) {
      const bcx = forestRiverX(bz);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.35, 5.2), woodMat);
      deck.position.set(bcx, 1.85, bz);
      deck.castShadow = castShadow;
      deck.receiveShadow = true;
      group.add(deck);
      for (const rz of [-2.4, 2.4]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.16, 0.16), woodMat);
        rail.position.set(bcx, 2.85, bz + rz);
        group.add(rail);
      }
    }
    const jetty = new THREE.Mesh(new THREE.BoxGeometry(12, 0.28, 3.8), woodMat);
    jetty.position.set(-38, 0.32, 8);
    group.add(jetty);

    // C) Ancient Forest Sunken Temple Ruins & Glowing Mystery Obelisk (-10, -48)
    const ruinsY = sampleForestGround(-10, -48);
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.4, 0.6, 24), ruinMat);
    dais.position.set(-10, ruinsY + 0.25, -48);
    dais.receiveShadow = true;
    group.add(dais);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ch = i % 2 === 0 ? 5.6 : 3.2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.66, ch, 10), ruinMat);
      col.position.set(-10 + Math.cos(a) * 7.2, ruinsY + ch * 0.5 + 0.4, -48 + Math.sin(a) * 7.2);
      col.castShadow = castShadow;
      group.add(col);
      circleColliders.push({
        id: `ruin-col-${i}`,
        x: -10 + Math.cos(a) * 7.2,
        z: -48 + Math.sin(a) * 7.2,
        radius: 0.75,
      });
    }
    const runeCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({
        color: '#34D399',
        emissive: '#10B981',
        emissiveIntensity: 1.2,
        roughness: 0.15,
      })
    );
    runeCrystal.position.set(-10, ruinsY + 3.2, -48);
    group.add(runeCrystal);

    // D) Explorable Echo Natural Cave (Eastern Mountain Bluff around x=60, z=10)
    const rockMat = new THREE.MeshStandardMaterial({ color: '#4B5563', roughness: 0.92 });
    const caveGroup = new THREE.Group();
    caveGroup.position.set(60, 1.45, 10);
    // Sculpted cave tunnel arch & back chamber wall
    const archShell = new THREE.Mesh(
      new THREE.CylinderGeometry(5.8, 6.5, 14, 14, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.94, side: THREE.DoubleSide })
    );
    archShell.rotation.z = Math.PI / 2;
    archShell.position.set(0, 0, 0);
    caveGroup.add(archShell);
    const caveBack = new THREE.Mesh(new THREE.DodecahedronGeometry(6.2, 1), rockMat);
    caveBack.position.set(7.5, 2.6, 0);
    caveGroup.add(caveBack);
    // Glowing Quartz Mineral Clusters inside Echo Cave
    const quartzMat = new THREE.MeshStandardMaterial({
      color: '#5EEAD4',
      emissive: '#14B8A6',
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    for (const [qx, qz, qh] of [
      [2.5, -2.8, 1.9],
      [4.2, 2.2, 2.3],
      [5.0, -0.5, 1.6],
    ]) {
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.55, qh, 6), quartzMat);
      crystal.position.set(qx, qh * 0.5, qz);
      crystal.rotation.z = 0.18;
      caveGroup.add(crystal);
    }
    group.add(caveGroup);

    // E) Eagle Crest Scenic Viewpoint Deck (46, 48)
    const crestY = sampleForestGround(46, 48);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 8.2), woodMat);
    deck.position.set(46, crestY + 0.18, 48);
    group.add(deck);

    // Ranger NPC & Regional Connection Portals
    const npcs: AnimatedWorldNpc[] = [
      buildWorldNpc({
        skinHex: '#D8A47F',
        outfitHex: '#15803D',
        pantsHex: '#3F2E21',
        hairHex: '#27272A',
        hatHex: '#713F12',
        baseX: 3.4,
        baseY: sampleForestGround(3.4, 20.5),
        baseZ: 20.5,
        yaw: -0.6,
        phase: 0.4,
        castShadow,
      }),
    ];
    for (const n of npcs) group.add(n.root);

    // Portal Back to Central Valley (South Trailhead) & Mountain Pass to Fantasy Kingdom (North)
    const valleyPortal = buildRegionPortalGate('#22D3EE', '#4B5563', castShadow);
    valleyPortal.group.position.set(0, sampleForestGround(0, 66), 66);
    group.add(valleyPortal.group);

    const fantasyPortal = buildRegionPortalGate('#A855F7', '#4B5563', castShadow);
    fantasyPortal.group.position.set(-10, sampleForestGround(-10, -78), -78);
    group.add(fantasyPortal.group);

    const trailSign = buildSignpost('#10B981', castShadow);
    trailSign.position.set(-4.5, sampleForestGround(-4.5, 25), 25);
    group.add(trailSign);

    interactables.push(
      {
        id: 'forest-camp-bench',
        title: 'Campfire Timber Bench',
        subtitle: 'Green Valley Forest',
        actionLabel: 'Sit by Campfire',
        kind: 'bench',
        x: 0,
        y: sampleForestGround(0, 22) + 0.5,
        z: 22.2,
        radius: 3.0,
        targetPosition: { x: 0, z: 22.2, yaw: Math.PI },
        bodyText: 'Warm yourself beside the Lanternlight Ranger campfire.',
      },
      {
        id: 'forest-ranger-npc',
        title: 'Ranger Rowan',
        subtitle: 'Emerald Wilds Warden',
        actionLabel: 'Talk to Ranger Rowan',
        kind: 'npc',
        x: 3.4,
        y: sampleForestGround(3.4, 20.5) + 1.3,
        z: 20.5,
        radius: 3.6,
        bodyText:
          '"Four distinct forests meet here: Green Valley around camp, the Misty Mirror Lake west, Ancient Redwoods north, and Mountain Falls east. Watch for the glowing Echo Cavern in the eastern cliff!"',
        details: [
          'North Pass: Leads through the Ancient Ruins toward Aethelgard Fantasy Kingdom.',
          'South Trail: Returns directly to Zynora Central Valley.',
        ],
      },
      {
        id: 'forest-trail-sign',
        title: 'Emerald Wilds Trailpost',
        subtitle: 'Four Subregion Directions',
        actionLabel: 'Read Trail Sign',
        kind: 'read-sign',
        x: -4.5,
        y: sampleForestGround(-4.5, 25) + 1.3,
        z: 25,
        radius: 3.2,
        bodyText: 'Wooden trail markers pointing into the four distinct atmospheres of Emerald Wilds.',
        details: [
          'West: Misty Forest & Whispering Mirror Lake',
          'North: Ancient Redwood Forest, Sunken Ruins & Fantasy Pass',
          'East: Mountain Forest, Silverveil Waterfall & Echo Mineral Cave',
          'South-East Ridge: Eagle Crest Scenic Overlook',
        ],
      },
      {
        id: 'forest-ruins-obelisk',
        title: 'Emerald Sunken Temple Obelisk',
        subtitle: 'Ancient Mystery Monument',
        actionLabel: 'Examine Ancient Rune',
        kind: 'mystery',
        x: -10,
        y: ruinsY + 1.5,
        z: -48,
        radius: 4.5,
        locationId: 'forest-ancient-ruins',
        bodyText:
          'Carved spiral glyphs pulse softly beneath the redwood canopy. An inscription hints that three sister obelisks link Emerald Wilds, Aethelgard Kingdom, and Coralhaven Sea Cave.',
        details: ['Mystery Archive Ready: Logged for upcoming Zynora Adventure quests.'],
      },
      {
        id: 'forest-cave-crystals',
        title: 'Echo Cavern Quartz Vein',
        subtitle: 'Natural Subterranean Formation',
        actionLabel: 'Inspect Glowing Crystals',
        kind: 'examine',
        x: 62,
        y: 2.2,
        z: 10,
        radius: 4.5,
        locationId: 'forest-echo-cave',
        bodyText:
          'Translucent turquoise quartz resonates faintly whenever wind sweeps across the cavern mouth.',
      },
      {
        id: 'forest-portal-valley',
        title: 'Central Valley Woodland Gate',
        subtitle: 'Connected World Region',
        actionLabel: 'Travel to Zynora Central Valley',
        kind: 'region-portal',
        x: 0,
        y: sampleForestGround(0, 66) + 1.8,
        z: 64,
        radius: 4.8,
        targetRegionId: 'central-valley',
        bodyText: 'Follow the sunlit woodland road back to Zynora Central Valley.',
      },
      {
        id: 'forest-portal-fantasy',
        title: 'Starlight Mountain Pass',
        subtitle: 'Connected World Region',
        actionLabel: 'Ascend to Aethelgard Fantasy Kingdom',
        kind: 'region-portal',
        x: -10,
        y: sampleForestGround(-10, -78) + 1.8,
        z: -76,
        radius: 4.8,
        targetRegionId: 'fantasy-kingdom',
        bodyText: 'Step through the high arcane archway into Aethelgard Fantasy Kingdom.',
      }
    );

    // ------------------------------------------------------------------------
    // 4. LIVING WOODLAND WILDLIFE (DEER), RESOURCE NODES, TREASURE, FISHING & RALLY
    // ------------------------------------------------------------------------
    const deerList: AnimatedWildlifeDeer[] = [
      buildWildlifeDeerMesh(-18, sampleForestGround(-18, 28), 28, 7.5, 0.2, castShadow),
      buildWildlifeDeerMesh(-26, sampleForestGround(-26, -16), -16, 8.5, 1.8, castShadow),
      buildWildlifeDeerMesh(24, sampleForestGround(24, -18), -18, 7.0, 3.1, castShadow),
      buildWildlifeDeerMesh(20, sampleForestGround(20, 36), 36, 6.5, 4.4, castShadow),
    ];
    for (const d of deerList) group.add(d.root);

    // Harvestable Timber, Quarry Stone & Echo Cavern Quartz Nodes
    const woodNode = buildResourceNodeMesh('wood', castShadow);
    woodNode.position.set(11, sampleForestGround(11, 22), 22);
    group.add(woodNode);

    const stoneNode = buildResourceNodeMesh('stone', castShadow);
    stoneNode.position.set(42, sampleForestGround(42, 18), 18);
    group.add(stoneNode);

    const caveCrystalNode = buildResourceNodeMesh('crystal', castShadow);
    caveCrystalNode.position.set(61, 1.5, 8.2);
    group.add(caveCrystalNode);

    // Hidden Explorer Treasure Chest deep inside Echo Cavern
    const caveChest = buildTreasureChestMesh('#2DD4BF', castShadow);
    caveChest.position.set(63.5, 1.5, 11.4);
    caveChest.rotation.y = -Math.PI / 2;
    group.add(caveChest);

    // Drivable Trail Rover & Emerald Wilds Trail Rally Race
    const vehicleSpawns: VehicleSpawnSpec[] = [
      {
        id: 'forest-trail-rover',
        name: 'Emerald Ridge 4x4 Rover',
        type: 'trail-rover',
        x: 11.5,
        z: 30,
        yaw: -0.35,
        bodyHex: '#15803D',
        accentHex: '#FACC15',
      },
    ];

    const raceCourses: RaceCourseSpec[] = [
      {
        id: 'forest-trail-rally',
        name: 'Emerald Wilds Trail Rally',
        description:
          'Weave through Green Valley, across the Forest River bridge, past Mirror Lake, and up toward Eagle Crest!',
        checkpoints: [
          { x: 12, y: sampleForestRegionHeight(12, 18) + 1.8, z: 18 },
          { x: 26, y: sampleForestRegionHeight(26, 2) + 1.8, z: 2 },
          { x: 4, y: sampleForestRegionHeight(4, -22) + 1.8, z: -22 },
          { x: -24, y: sampleForestRegionHeight(-24, -18) + 1.8, z: -18 },
          { x: -24, y: sampleForestRegionHeight(-24, 24) + 1.8, z: 24 },
          { x: 0, y: sampleForestRegionHeight(0, 34) + 1.8, z: 34 },
        ],
      },
    ];

    interactables.push(
      {
        id: 'forest-harvest-wood',
        title: 'Seasoned Woodland Timber',
        subtitle: 'Gatherable Building Resource',
        actionLabel: 'Gather Oak Timber (+6 Wood)',
        kind: 'harvest',
        x: 11,
        y: sampleForestGround(11, 22) + 1.1,
        z: 22,
        radius: 3.4,
        resourceId: 'wood',
        resourceAmount: 6,
        xpReward: 15,
        bodyText: 'Freshly felled woodland logs ready for sandbox cottages, decks, and bridges.',
      },
      {
        id: 'forest-harvest-stone',
        title: 'Highland Granite Outcrop',
        subtitle: 'Gatherable Building Resource',
        actionLabel: 'Mine Granite (+5 Stone)',
        kind: 'harvest',
        x: 42,
        y: sampleForestGround(42, 18) + 1.1,
        z: 18,
        radius: 3.4,
        resourceId: 'stone',
        resourceAmount: 5,
        xpReward: 15,
        bodyText: 'Dense mountain granite ideal for cobblestone walls, towers, and hearthstones.',
      },
      {
        id: 'forest-harvest-quartz',
        title: 'Echo Cavern Crystal Vein',
        subtitle: 'Rare Gatherable Resource',
        actionLabel: 'Harvest Resonant Crystal (+3 Crystal)',
        kind: 'harvest',
        x: 61,
        y: 2.3,
        z: 8.2,
        radius: 3.4,
        resourceId: 'crystal',
        resourceAmount: 3,
        xpReward: 25,
        bodyText: 'Luminous mineral shards used to craft Glowstone Lamps and Amethyst Blocks.',
      },
      {
        id: 'forest-echo-treasure',
        title: 'Ranger’s Hidden Cache',
        subtitle: 'Secret Cave Treasure Chest',
        actionLabel: 'Open Echo Cave Treasure',
        kind: 'treasure',
        x: 63.5,
        y: 2.2,
        z: 11.4,
        radius: 3.4,
        treasureId: 'forest-echo-cache',
        resourceId: 'crystal',
        resourceAmount: 4,
        xpReward: 90,
        bodyText:
          'You discovered a weathered ranger lockbox tucked inside Echo Cavern! Packed with rare resonant crystals and exploration notes.',
      },
      {
        id: 'forest-mirror-fishing',
        title: 'Mirror Lake Timber Jetty',
        subtitle: 'Peaceful Woodland Fishing',
        actionLabel: 'Cast Line in Mirror Lake',
        kind: 'fish',
        x: -36,
        y: 1.2,
        z: 8,
        radius: 4.2,
        locationId: 'forest-misty-lake',
        xpReward: 25,
        bodyText: 'Cast a fishing line off the misty wooden pier to reel in emerald trout and koi.',
      },
      {
        id: 'forest-race-start',
        title: 'Emerald Wilds Trail Rally',
        subtitle: '6-Checkpoint Forest Time Trial',
        actionLabel: 'Start Trail Rally Race',
        kind: 'race',
        x: 8,
        y: sampleForestGround(8, 28) + 1.2,
        z: 28,
        radius: 4.0,
        raceCourseId: 'forest-trail-rally',
        bodyText:
          'Hop in the nearby 4x4 Trail Rover (F) or sprint on foot through 6 glowing woodland checkpoints!',
      },
      {
        id: 'forest-camping-fire',
        title: 'Lanternlight Ranger Campfire',
        subtitle: 'Playable Woodland Camping Activity',
        actionLabel: 'Set Up Camp & Rest (+35 XP)',
        kind: 'camp',
        xpReward: 35,
        x: 0,
        y: sampleForestGround(0, 15) + 1.0,
        z: 15,
        radius: 4.2,
        locationId: 'forest-green-valley',
        bodyText:
          'You stoked the crackling cedar campfire, brewed wild pine tea, and rested beneath the whispering emerald canopy!',
        details: [
          'Camping Activity Completed · Woodland Rest bonus earned.',
          'Listen closely at Night or Rain with ambient audio enabled for serene forest acoustics.',
        ],
      },
      {
        id: 'forest-horse-trail',
        title: 'Ancient Tree Valley Wild Stables',
        subtitle: 'Scenic Horseback Trail Excursion',
        actionLabel: 'Ride Woodland Trail (+45 XP)',
        kind: 'ride',
        xpReward: 45,
        x: -44,
        y: sampleForestGround(-44, -38) + 1.2,
        z: -38,
        radius: 5.0,
        locationId: 'forest-ancient-tree-valley',
        bodyText:
          'You rode along the sunlit redwood trails beneath the natural stone arch of Ancient Tree Valley alongside grazing woodland horses!',
      }
    );

    // Subregion 5 Visual Anchor: Natural Mossy Stone Arch + Wild Grazing Horses & Soaring Birds
    const archY = sampleForestGround(-46, -42);
    const stoneArch = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 1.35, 10, 22, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#5F6F65', roughness: 0.92 })
    );
    stoneArch.position.set(-46, archY + 0.4, -42);
    stoneArch.rotation.y = 0.55;
    stoneArch.castShadow = castShadow;
    stoneArch.receiveShadow = true;
    group.add(stoneArch);

    const forestCreatures: AnimatedAnimalEntity[] = [
      buildFarmOrWildAnimal('horse', -42, archY, -38, 6.5, 0.4, castShadow),
      buildFarmOrWildAnimal('horse', -50, archY, -46, 5.2, 2.7, castShadow),
      buildFarmOrWildAnimal('bird', 0, 22, 6, 26, 0.5, false),
      buildFarmOrWildAnimal('bird', -32, 25, -24, 22, 3.1, false),
    ];
    for (const c of forestCreatures) group.add(c.root);

    onProgress?.('Awakening woodland ambience & waterfalls...', 95);

    return {
      id: 'forest-region',
      group,
      interactables,
      locations: FOREST_REGION_LOCATIONS,
      circleColliders,
      boxColliders,
      vehicleSpawns,
      raceCourses,
      sampleHeight: sampleForestRegionHeight,
      isBlockedWater: isBlockedForestWater,
      defaultTrailName: 'Emerald Wilds Trail',
      update(_dt, elapsed, playerPos, isNight, weather) {
        // Flicker campfire & float ancient rune obelisk
        fireGlow.scale.set(
          1 + Math.sin(elapsed * 9) * 0.08,
          1 + Math.cos(elapsed * 12) * 0.14,
          1 + Math.sin(elapsed * 8) * 0.08
        );
        runeCrystal.position.y = ruinsY + 3.2 + Math.sin(elapsed * 2.1) * 0.35;
        runeCrystal.rotation.y = elapsed * 0.85;

        // Drift Misty Forest ground ribbons softly
        mistMat.opacity = weather === 'foggy' ? 0.34 : isNight ? 0.22 : 0.15;
        for (let i = 0; i < mistSheets.length; i++) {
          mistSheets[i].position.x += Math.sin(elapsed * 0.35 + i) * 0.015;
        }

        // Waterfall shimmer
        mistFoam.scale.setScalar(0.95 + Math.sin(elapsed * 5) * 0.06);

        // Animate grazing woodland deer loops
        for (let i = 0; i < deerList.length; i++) {
          const d = deerList[i];
          const a = elapsed * 0.22 + d.phase;
          const dx = d.baseX + Math.cos(a) * d.radius;
          const dz = d.baseZ + Math.sin(a) * d.radius;
          d.root.position.set(dx, sampleForestRegionHeight(dx, dz), dz);
          d.root.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
          d.head.rotation.x = Math.sin(elapsed * 1.4 + d.phase) * 0.24;
        }

        // Animate Ancient Tree Valley horses & soaring forest birds
        updateAnimatedAnimals(forestCreatures, elapsed, sampleForestRegionHeight);

        valleyPortal.portalRing.rotation.z = elapsed * 0.6;
        fantasyPortal.portalRing.rotation.z = -elapsed * 0.7;

        updateWorldNpcList(npcs, elapsed, sampleForestRegionHeight, playerPos, isNight);
      },
      dispose() {
        disposeSceneSubtree(group);
      },
    };
  },
};
