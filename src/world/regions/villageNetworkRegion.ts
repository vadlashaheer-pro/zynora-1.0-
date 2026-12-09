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
import { buildEnterableBuilding } from '../interiorSystem';
import {
  buildInteractiveBench,
  buildRegionPortalGate,
  buildResourceNodeMesh,
  buildSignpost,
  buildStreetLamp,
  buildTreasureChestMesh,
  buildWorldNpc,
  createOrganicGroundTexture,
  createPlankTexture,
  createSeededRandom,
  createStoneBrickTexture,
  smoothstep,
  updateWorldNpcList,
  type AnimatedWorldNpc,
} from './sharedProps';
import {
  buildFarmOrWildAnimal,
  updateAnimatedAnimals,
  type AnimatedAnimalEntity,
} from '../livingNpcSystem';

// ============================================================================
// HEARTHSTONE VILLAGE NETWORK — 3 CONNECTED VILLAGES & 6 LOCATIONS
// ============================================================================

export const VILLAGE_REGION_LOCATIONS: RegionLocationMarker[] = [
  {
    id: 'village-millbrook-square',
    name: 'Millbrook Harvest Market Square',
    subtitle: 'Village 1 · Central Cobblestone Market',
    description:
      'The bustling heart of the Hearthstone Village Network, filled with striped bakery, florist, and artisan market stalls surrounding an ancient stone wishing well.',
    x: 0,
    z: 4,
    discoverRadius: 18,
    spawnX: 0,
    spawnZ: 20,
    xpReward: 40,
    category: 'settlement',
  },
  {
    id: 'village-community-hall',
    name: 'Hearthstone Community Hall',
    subtitle: 'Enterable Village Gathering Hall',
    description:
      'Step inside the warm oak-beamed community hall for regional harvest notices, glowing hearthlight, and village chronicles.',
    x: 0,
    z: -24,
    discoverRadius: 14,
    spawnX: 0,
    spawnZ: -12,
    xpReward: 50,
    category: 'settlement',
  },
  {
    id: 'village-windcrest-farms',
    name: 'Windcrest Windmill & Wheat Farms',
    subtitle: 'Village 2 · Pastoral Farming Hamlet',
    description:
      'Golden terraced wheat fields, timber barns, orchard rows, and the iconic rotating stone Windcrest Windmill crowning the eastern rise.',
    x: 52,
    z: -12,
    discoverRadius: 22,
    spawnX: 38,
    spawnZ: -4,
    xpReward: 55,
    category: 'landmark',
  },
  {
    id: 'village-brookside-hamlet',
    name: 'Brookside River Hamlet',
    subtitle: 'Village 3 · Creekside Cottages & Waterwheel',
    description:
      'Peaceful half-timbered cottages tucked beside Meadowbrook Creek, linked by an arched stone footbridge and a turning wooden waterwheel.',
    x: -48,
    z: 6,
    discoverRadius: 20,
    spawnX: -34,
    spawnZ: 6,
    xpReward: 55,
    category: 'settlement',
  },
  {
    id: 'village-sunflower-orchard',
    name: 'Golden Orchard & Beehives',
    subtitle: 'Hidden Countryside Meadow',
    description:
      'Sun-drenched apple trees and terraced wildflowers tucked behind Windcrest Farmstead with sweeping views across all three villages.',
    x: 54,
    z: 42,
    discoverRadius: 16,
    spawnX: 46,
    spawnZ: 36,
    hidden: true,
    xpReward: 80,
    category: 'hidden',
  },
  {
    id: 'village-old-bridge-pond',
    name: 'Willow Creek Picnic Cove',
    subtitle: 'Hidden Riverside Sanctuary',
    description:
      'A quiet bend in Meadowbrook Creek framed by mossy stones, lantern posts, and wooden picnic benches.',
    x: -42,
    z: -48,
    discoverRadius: 16,
    spawnX: -36,
    spawnZ: -40,
    hidden: true,
    xpReward: 80,
    category: 'hidden',
  },
];

// ============================================================================
// TOPOGRAPHY & CREEK SAMPLING
// ============================================================================

function brookCenterX(z: number): number {
  return -30 + Math.sin(z * 0.042) * 7.5;
}

function sampleVillageGround(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let h =
    1.1 +
    Math.sin(x * 0.036) * Math.cos(z * 0.036) * 0.95 +
    Math.sin(x * 0.075 + z * 0.05) * 0.25;

  // Flatten Millbrook Market Square & Community Hall around (0, -6)
  const sqFlat = 1 - smoothstep(18, 30, Math.hypot(x, z + 6));
  h = h * (1 - sqFlat) + 1.35 * sqFlat;

  // Lift Windcrest Windmill Hill (East around 54, -14)
  const millLift = (1 - smoothstep(10, 34, Math.hypot(x - 54, z + 14))) * 6.2;
  h += millLift;

  // Gently terrace Brookside Hamlet (West around -52, 6)
  const brookFlat = 1 - smoothstep(12, 22, Math.hypot(x + 52, z - 6));
  h = h * (1 - brookFlat) + 1.55 * brookFlat;

  // Carve Meadowbrook Creek running N-S around x = -30
  const bcx = brookCenterX(z);
  const dBrook = Math.abs(x - bcx);
  if (dBrook < 8.5) {
    const carve = 1 - smoothstep(3.2, 8.5, dBrook);
    h = h * (1 - carve) + -1.25 * carve;
  }

  // Rolling pastoral hills perimeter
  if (r > 94) {
    const t = smoothstep(94, 144, r);
    const ang = Math.atan2(z, x);
    h += t * t * 24 * (0.72 + 0.28 * Math.cos(ang * 6));
  }

  return h;
}

export function sampleVillageRegionHeight(x: number, z: number): number {
  let h = sampleVillageGround(x, z);

  // Stone Bridge connecting Millbrook <-> Brookside at z in [3.2, 8.8]
  const brX = brookCenterX(6);
  if (z >= 3.0 && z <= 9.0 && Math.abs(x - brX) <= 8.2) {
    const u = (x - brX) / 8.2;
    h = Math.max(h, 1.35 + Math.cos(u * Math.PI * 0.5) * 1.15);
  }

  // Northern Wooden Footbridge at z in [-38.5, -33.5]
  const nBrX = brookCenterX(-36);
  if (z >= -38.8 && z <= -33.2 && Math.abs(x - nBrX) <= 7.8) {
    const u = (x - nBrX) / 7.8;
    h = Math.max(h, 1.25 + Math.cos(u * Math.PI * 0.5) * 0.85);
  }

  // Hearthstone Community Hall interior floor (x in [-7.6, 7.6], z in [-30.4, -18.2])
  if (x >= -7.8 && x <= 7.8 && z >= -30.6 && z <= -18.0) {
    h = Math.max(h, 1.58);
  }

  return h;
}

function isBlockedVillageWater(x: number, z: number): boolean {
  const brX = brookCenterX(6);
  if (z >= 3.0 && z <= 9.0 && Math.abs(x - brX) <= 8.2) return false;
  const nBrX = brookCenterX(-36);
  if (z >= -38.8 && z <= -33.2 && Math.abs(x - nBrX) <= 7.8) return false;
  return sampleVillageGround(x, z) < -0.45;
}

function isInsideCommunityHall(x: number, z: number): boolean {
  return x >= -7.3 && x <= 7.3 && z >= -30.1 && z <= -18.6;
}

// ============================================================================
// REGION FACTORY
// ============================================================================

export const villageNetworkRegionFactory: WorldRegionFactory = {
  id: 'village-region',
  build({ isSoftwareGl, maxAnisotropy, onProgress }): LoadedRegionInstance {
    onProgress?.('Shaping Hearthstone Village meadows & farmland...', 22);
    const group = new THREE.Group();
    const circleColliders: WorldCircleCollider[] = [];
    const boxColliders: WorldBoxCollider[] = [];
    const interactables: WorldInteractable[] = [];
    const castShadow = !isSoftwareGl;

    // ------------------------------------------------------------------------
    // 1. PASTORAL TERRAIN, CREEK & CONNECTING COUNTRY PATHWAYS
    // ------------------------------------------------------------------------
    const groundTex = createOrganicGroundTexture('#E6E2CC', 18, 28, maxAnisotropy, 5151);
    const segs = isSoftwareGl ? 64 : 104;
    const geo = new THREE.PlaneGeometry(300, 300, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);

    const cMeadow = new THREE.Color('#6AA24F');
    const cWheatSoil = new THREE.Color('#B59150');
    const cRoad = new THREE.Color('#CFC1A3');
    const cBed = new THREE.Color('#3B6D78');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = sampleVillageGround(vx, vz);
      pos.setY(i, vy);

      if (vy < -0.35) {
        tmp.copy(cBed);
      } else if (vx > 24 && vx < 76 && vz > -38 && vz < 24) {
        tmp.copy(cWheatSoil).lerp(cMeadow, 0.35);
      } else {
        tmp.copy(cMeadow);
      }

      // Village Network Connecting Roads (Millbrook <-> Windcrest <-> Brookside)
      const onMainEW = Math.abs(vz - 6) < 2.8 && vx > -58 && vx < 54;
      const onNorthSouth = Math.abs(vx) < 3.0 && vz > -22 && vz < 66;
      const onSquare = Math.hypot(vx, vz - 4) < 13.5;
      if ((onMainEW || onNorthSouth || onSquare) && vy > -0.1) {
        tmp.lerp(cRoad, 0.85);
      }

      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ map: groundTex, vertexColors: true, roughness: 0.9 })
    );
    terrain.receiveShadow = true;
    group.add(terrain);

    // Meadowbrook Creek Water
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#2DA6C8',
      roughness: 0.15,
      metalness: 0.18,
      transparent: true,
      opacity: 0.84,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.32;
    group.add(water);

    onProgress?.('Building Millbrook Market, Windcrest Windmill & cottages...', 52);

    // ------------------------------------------------------------------------
    // 2. HALF-TIMBERED COTTAGE BUILDER + 3 DISTINCT VILLAGES
    // ------------------------------------------------------------------------
    const stoneTex = createStoneBrickTexture('#C5BEB0', '#7D766B', 3, maxAnisotropy);
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.86 });
    const plankTex = createPlankTexture('#8E5D36', 4, maxAnisotropy);
    const woodMat = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.78 });
    const plasterMat = new THREE.MeshStandardMaterial({ color: '#F5EFE2', roughness: 0.78 });
    const nightEmissiveMats: THREE.MeshStandardMaterial[] = [];

    const addCottage = (
      id: string,
      cx: number,
      cz: number,
      rotY: number,
      roofHex: string,
      scale = 1
    ) => {
      const cy = sampleVillageGround(cx, cz);
      const cg = new THREE.Group();
      cg.position.set(cx, cy - 0.08, cz);
      cg.rotation.y = rotY;

      const w = 6.8 * scale;
      const h = 3.9 * scale;
      const d = 5.6 * scale;

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plasterMat);
      body.position.y = h * 0.5;
      body.castShadow = castShadow;
      body.receiveShadow = true;
      cg.add(body);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, d) * 0.76, 3.1 * scale, 4),
        new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.76 })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = h + 1.45 * scale;
      roof.castShadow = castShadow;
      cg.add(roof);

      // Glowing cottage windows
      const winMat = new THREE.MeshStandardMaterial({
        color: '#FDE68A',
        emissive: '#F59E0B',
        emissiveIntensity: 0.35,
      });
      nightEmissiveMats.push(winMat);
      for (const wx of [-1.7 * scale, 1.7 * scale]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.0 * scale, 1.1 * scale, 0.14), winMat);
        win.position.set(wx, 2.2 * scale, d * 0.5 + 0.04);
        cg.add(win);
      }

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.25 * scale, 2.2 * scale, 0.16), woodMat);
      door.position.set(0, 1.1 * scale, d * 0.5 + 0.05);
      cg.add(door);

      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.8 * scale, 0.85), stoneMat);
      chimney.position.set(w * 0.28, h + 1.4 * scale, -d * 0.18);
      cg.add(chimney);

      group.add(cg);
      circleColliders.push({ id, x: cx, z: cz, radius: Math.max(w, d) * 0.55 });
    };

    // VILLAGE 1: MILLBROOK VILLAGE (Cottages + Market Square + Enterable Community Hall)
    addCottage('millbrook-cot-1', -17, -6, 0.4, '#B45309', 1.0);
    addCottage('millbrook-cot-2', 18, -6, -0.5, '#9A3412', 1.05);
    addCottage('millbrook-cot-3', -16, 20, 0.8, '#1E40AF', 0.95);
    addCottage('millbrook-cot-4', 18, 22, -0.7, '#991B1B', 0.98);

    // Stone Wishing Well at Center of Millbrook Square (0, 4)
    const sqY = sampleVillageGround(0, 4);
    const wellBase = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 1.15, 16), stoneMat);
    wellBase.position.set(0, sqY + 0.55, 4);
    wellBase.castShadow = castShadow;
    group.add(wellBase);
    circleColliders.push({ id: 'village-well', x: 0, z: 4, radius: 1.9 });
    const wellRoof = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 1.4, 4),
      new THREE.MeshStandardMaterial({ color: '#9A3412', roughness: 0.78 })
    );
    wellRoof.rotation.y = Math.PI / 4;
    wellRoof.position.set(0, sqY + 3.2, 4);
    group.add(wellRoof);
    for (const wx of [-1.2, 1.2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8), woodMat);
      p.position.set(wx, sqY + 1.8, 4);
      group.add(p);
    }

    // Colorful Harvest Market Stalls (Bakery, Florist, Artisan Craft)
    const stallSpecs: [string, number, number, number, string, string][] = [
      ['stall-bakery', -8.8, 2, 1.2, '#D97706', 'Millbrook Hearth Bakery'],
      ['stall-florist', 8.8, 2, -1.2, '#EC4899', 'Sunpetal Village Florist'],
      ['stall-artisan', 7.5, 11.5, -2.2, '#0D9488', 'Hearthstone Artisan Goods'],
    ];
    for (const [id, sx, sz, rotY, canopyHex, title] of stallSpecs) {
      const sy = sampleVillageGround(sx, sz);
      const sg = new THREE.Group();
      sg.position.set(sx, sy, sz);
      sg.rotation.y = rotY;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 1.5), woodMat);
      counter.position.y = 0.55;
      counter.castShadow = castShadow;
      sg.add(counter);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.28, 2.3),
        new THREE.MeshStandardMaterial({ color: canopyHex, roughness: 0.65 })
      );
      canopy.position.set(0, 2.75, 0);
      canopy.rotation.x = 0.14;
      sg.add(canopy);
      for (const px of [-1.75, 1.75]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.7, 6), woodMat);
        post.position.set(px, 1.35, -0.65);
        sg.add(post);
      }
      group.add(sg);
      circleColliders.push({ id, x: sx, z: sz, radius: 1.9 });
      interactables.push({
        id,
        title,
        subtitle: 'Millbrook Harvest Market Stall',
        actionLabel: `Browse ${title.split(' ').slice(-1)[0]}`,
        kind: 'shop',
        x: sx,
        y: sy + 1.2,
        z: sz,
        radius: 3.6,
        bodyText: `${title} supplies travelers across the village network with freshly crafted country wares and regional travel tips.`,
        details: [
          'Harvest Fresh Inventory · Friendly Village Barter',
          'Road East: Windcrest Windmill Farmstead',
          'Bridge West: Brookside River Hamlet',
        ],
      });
    }

    // ENTERABLE HEARTHSTONE COMMUNITY HALL (x in [-7.5, 7.5], z in [-30.2, -18.4])
    const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.24, 12.2), woodMat);
    hallFloor.position.set(0, 1.46, -24.3);
    hallFloor.receiveShadow = true;
    group.add(hallFloor);
    const hallWalls: [number, number, number, number, number][] = [
      [0, -30.2, 15.2, 4.6, 0.45],
      [-7.4, -24.3, 0.45, 4.6, 12.2],
      [7.4, -24.3, 0.45, 4.6, 12.2],
      [-4.7, -18.4, 5.8, 4.6, 0.45],
      [4.7, -18.4, 5.8, 4.6, 0.45],
    ];
    hallWalls.forEach(([wx, wz, ww, wh, wd], idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), plasterMat);
      m.position.set(wx, 1.46 + wh * 0.5, wz);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      group.add(m);
      boxColliders.push({
        id: `hall-wall-${idx}`,
        minX: wx - ww * 0.5 - 0.15,
        maxX: wx + ww * 0.5 + 0.15,
        minZ: wz - wd * 0.5 - 0.15,
        maxZ: wz + wd * 0.5 + 0.15,
      });
    });
    const hallRoof = new THREE.Mesh(
      new THREE.ConeGeometry(12.2, 4.2, 4),
      new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.78 })
    );
    hallRoof.rotation.y = Math.PI / 4;
    hallRoof.position.set(0, 8.15, -24.3);
    group.add(hallRoof);
    // Warm glowing indoor hearth fire
    const hearthFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 1.3, 8),
      new THREE.MeshStandardMaterial({
        color: '#FB923C',
        emissive: '#F97316',
        emissiveIntensity: 1.5,
      })
    );
    hearthFlame.position.set(0, 2.35, -29.1);
    group.add(hearthFlame);

    // VILLAGE 2: WINDCREST WINDMILL FARMSTEAD (East Hilltop)
    const millY = sampleVillageGround(54, -14);
    const millTower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.2, 13.5, 16), stoneMat);
    millTower.position.set(54, millY + 6.5, -14);
    millTower.castShadow = castShadow;
    group.add(millTower);
    circleColliders.push({ id: 'windcrest-windmill', x: 54, z: -14, radius: 4.5 });

    const millCap = new THREE.Mesh(
      new THREE.ConeGeometry(3.5, 3.2, 16),
      new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.72 })
    );
    millCap.position.set(54, millY + 14.8, -14);
    group.add(millCap);

    // Rotating Windmill Sails Group
    const sailsPivot = new THREE.Group();
    sailsPivot.position.set(54, millY + 11.4, -10.8);
    const sailCanvasMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 7.2, 0.18), woodMat);
      spar.position.y = 3.6;
      arm.add(spar);
      const canvas = new THREE.Mesh(new THREE.BoxGeometry(1.45, 5.6, 0.06), sailCanvasMat);
      canvas.position.set(0.76, 4.2, 0);
      arm.add(canvas);
      sailsPivot.add(arm);
    }
    group.add(sailsPivot);

    // Red Timber Barn + Golden Terraced Wheat Fields + Hay Bales
    const barnY = sampleVillageGround(42, 10);
    const barnBody = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 5.6, 7.6),
      new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.78 })
    );
    barnBody.position.set(42, barnY + 2.8, 10);
    barnBody.castShadow = castShadow;
    group.add(barnBody);
    boxColliders.push({ id: 'windcrest-barn', minX: 36.4, maxX: 47.6, minZ: 5.9, maxZ: 14.1 });
    const barnRoof = new THREE.Mesh(
      new THREE.ConeGeometry(8.5, 3.4, 4),
      new THREE.MeshStandardMaterial({ color: '#57534E', roughness: 0.85 })
    );
    barnRoof.rotation.y = Math.PI / 4;
    barnRoof.position.set(42, barnY + 7.2, 10);
    group.add(barnRoof);

    // Instanced Golden Wheat Rows
    const wheatMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.82 });
    const hayMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.88 });
    for (let row = 0; row < 5; row++) {
      const wx = 34 + row * 4.5;
      const wz = -24;
      const wy = sampleVillageGround(wx, wz);
      const crop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 12.5), wheatMat);
      crop.position.set(wx, wy + 0.5, wz);
      group.add(crop);
    }
    for (const [hx, hz] of [
      [34, 4],
      [36.2, 5.4],
      [48, 2],
    ]) {
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.6, 12), hayMat);
      bale.rotation.z = Math.PI / 2;
      bale.position.set(hx, sampleVillageGround(hx, hz) + 0.9, hz);
      group.add(bale);
    }
    addCottage('windcrest-farmhouse', 64, 4, -1.3, '#B45309', 1.05);

    // VILLAGE 3: BROOKSIDE RIVER HAMLET (West Bank + Waterwheel + Arched Bridge)
    addCottage('brookside-cot-1', -48, -4, 0.9, '#0F766E', 1.0);
    addCottage('brookside-cot-2', -56, 14, 1.4, '#4338CA', 0.96);
    addCottage('brookside-cot-3', -44, 24, 1.9, '#B45309', 0.92);

    // Arched Stone Footbridge over Meadowbrook Creek at z=6
    const mainBrX = brookCenterX(6);
    const stoneBridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.55, 5.8), stoneMat);
    stoneBridgeDeck.position.set(mainBrX, 1.85, 6);
    stoneBridgeDeck.castShadow = castShadow;
    stoneBridgeDeck.receiveShadow = true;
    group.add(stoneBridgeDeck);

    // Rotating Creek Waterwheel beside Brookside
    const waterwheel = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.34, 8, 18), woodMat);
    waterwheel.position.set(brookCenterX(-8) - 4.2, 1.6, -8);
    waterwheel.rotation.y = Math.PI / 2;
    group.add(waterwheel);

    onProgress?.('Populating Hearthstone villagers, orchards & pathways...', 78);

    // ------------------------------------------------------------------------
    // 3. ORCHARD TREES, LANTERNS, BENCHES, 6 VILLAGER NPCS & PORTALS
    // ------------------------------------------------------------------------
    const rand = createSeededRandom(6161);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6E4C32', roughness: 0.88 });
    const leafGreen = new THREE.MeshStandardMaterial({ color: '#3F8E47', roughness: 0.8 });
    const leafGold = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.78 });

    for (let i = 0; i < (isSoftwareGl ? 48 : 74); i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 26 + rand() * 64;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      if (Math.abs(tz - 6) < 6) continue;
      if (Math.abs(tx) < 8 && tz > -32 && tz < 66) continue;
      if (Math.hypot(tx - 50, tz + 14) < 18) continue;
      if (Math.hypot(tx + 50, tz - 8) < 15) continue;
      const ty = sampleVillageGround(tx, tz);
      if (ty < 0.3) continue;

      const tg = new THREE.Group();
      tg.position.set(tx, ty - 0.1, tz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 3.2, 7), trunkMat);
      tr.position.y = 1.6;
      tg.add(tr);
      const cr = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.0, 1),
        i % 4 === 0 ? leafGold : leafGreen
      );
      cr.position.y = 4.0;
      cr.castShadow = castShadow;
      tg.add(cr);
      group.add(tg);
      circleColliders.push({ id: `v-tree-${i}`, x: tx, z: tz, radius: 0.55 });
    }

    // Village Street Lanterns
    for (const [lx, lz] of [
      [-6, 14],
      [6, 14],
      [-18, 9],
      [22, 9],
      [44, -6],
      [-42, 10],
    ]) {
      const lamp = buildStreetLamp(4.2, '#3F3F46', '#FDE68A', castShadow);
      lamp.group.position.set(lx, sampleVillageGround(lx, lz), lz);
      nightEmissiveMats.push(lamp.bulbMat);
      group.add(lamp.group);
    }

    // Interactive Village Benches
    const sqBench = buildInteractiveBench('#8E5D36', '#334155', castShadow);
    sqBench.position.set(-5.2, sampleVillageGround(-5.2, 9.5), 9.5);
    sqBench.rotation.y = 0.7;
    group.add(sqBench);

    // 6 Animated Villager NPCs across all 3 villages!
    const npcs: AnimatedWorldNpc[] = [
      buildWorldNpc({
        skinHex: '#F2C9A8',
        outfitHex: '#D97706',
        pantsHex: '#451A03',
        hairHex: '#78350F',
        hatHex: '#F8FAFC',
        baseX: -6.8,
        baseY: sampleVillageGround(-6.8, 3.2),
        baseZ: 3.2,
        yaw: 1.2,
        phase: 0.1,
        castShadow,
      }),
      buildWorldNpc({
        skinHex: '#E0AC82',
        outfitHex: '#EC4899',
        pantsHex: '#334155',
        hairHex: '#27272A',
        baseX: 6.8,
        baseY: sampleVillageGround(6.8, 3.2),
        baseZ: 3.2,
        yaw: -1.2,
        phase: 1.1,
        castShadow,
      }),
      buildWorldNpc({
        skinHex: '#C6865B',
        outfitHex: '#15803D',
        pantsHex: '#3F2E21',
        hairHex: '#CBD5E1',
        hatHex: '#92400E',
        baseX: 46,
        baseY: sampleVillageGround(46, -8),
        baseZ: -8,
        yaw: -0.7,
        patrolRadius: 3.2,
        phase: 2.0,
        castShadow,
      }),
      buildWorldNpc({
        skinHex: '#F3D1BA',
        outfitHex: '#0284C7',
        pantsHex: '#1E293B',
        hairHex: '#92400E',
        baseX: -43,
        baseY: sampleVillageGround(-43, 8),
        baseZ: 8,
        yaw: 1.1,
        patrolRadius: 3.0,
        phase: 2.9,
        castShadow,
      }),
      buildWorldNpc({
        skinHex: '#A67252',
        outfitHex: '#7C3AED',
        pantsHex: '#1E293B',
        hairHex: '#18181B',
        baseX: 2.4,
        baseY: 1.58,
        baseZ: -22.5,
        yaw: 0,
        phase: 3.7,
        castShadow,
      }),
      buildWorldNpc({
        skinHex: '#E8B896',
        outfitHex: '#0D9488',
        pantsHex: '#374151',
        hairHex: '#451A03',
        baseX: 2.5,
        baseY: sampleVillageGround(2.5, 13.5),
        baseZ: 13.5,
        patrolRadius: 4.0,
        phase: 4.5,
        castShadow,
      }),
    ];
    for (const n of npcs) group.add(n.root);

    // Region Portals connecting Hearthstone Villages -> Central Valley & Zynora City
    const valleyPortal = buildRegionPortalGate('#22D3EE', '#78716C', castShadow);
    valleyPortal.group.position.set(0, sampleVillageGround(0, 62), 62);
    group.add(valleyPortal.group);

    const cityPortal = buildRegionPortalGate('#38BDF8', '#78716C', castShadow);
    cityPortal.group.position.set(0, sampleVillageGround(0, -64), -64);
    group.add(cityPortal.group);

    const villageSign = buildSignpost('#F59E0B', castShadow);
    villageSign.position.set(4.5, sampleVillageGround(4.5, 17), 17);
    group.add(villageSign);

    interactables.push(
      {
        id: 'village-hall-enter',
        title: 'Hearthstone Community Hall',
        subtitle: 'Millbrook Village Gathering Hall',
        actionLabel: 'Enter Community Hall',
        kind: 'enter-interior',
        x: 0,
        y: 2.5,
        z: -16.8,
        radius: 3.4,
        targetPosition: { x: 0, z: -21.2, yaw: Math.PI },
        locationId: 'village-community-hall',
        bodyText: 'Step inside Hearthstone Community Hall beside the warm fireplace.',
      },
      {
        id: 'village-hall-exit',
        title: 'Community Hall Exit',
        subtitle: 'Millbrook Market Square',
        actionLabel: 'Step Out to Market Square',
        kind: 'exit-interior',
        x: 0,
        y: 2.5,
        z: -19.8,
        radius: 2.8,
        targetPosition: { x: 0, z: -15.0, yaw: 0 },
        bodyText: 'Return outdoors to the cobblestone market square.',
      },
      {
        id: 'village-elder-npc',
        title: 'Elder Clara',
        subtitle: 'Hearthstone Village Keeper',
        actionLabel: 'Speak with Elder Clara',
        kind: 'npc',
        x: 2.4,
        y: 2.8,
        z: -22.5,
        radius: 3.8,
        bodyText:
          '"Welcome traveler! Three neighborly villages share this valley: Millbrook Market right outside, Windcrest Windmill east over the wheat hills, and quiet Brookside Hamlet across the western stone bridge."',
        details: [
          'North Country Road connects straight into Zynora City.',
          'South Road returns to Zynora Central Valley.',
        ],
      },
      {
        id: 'village-bench-square',
        title: 'Market Square Bench',
        subtitle: 'Millbrook Village',
        actionLabel: 'Sit on Bench',
        kind: 'bench',
        x: -5.2,
        y: sampleVillageGround(-5.2, 9.5) + 0.5,
        z: 9.5,
        radius: 3.0,
        targetPosition: { x: -5.2, z: 9.5, yaw: 0.7 },
        bodyText: 'Rest beside the wishing well and watch villagers cross the market square.',
      },
      {
        id: 'village-network-sign',
        title: 'Hearthstone Crossroads Sign',
        subtitle: 'Three-Village Directory',
        actionLabel: 'Read Village Sign',
        kind: 'read-sign',
        x: 4.5,
        y: sampleVillageGround(4.5, 17) + 1.3,
        z: 17,
        radius: 3.2,
        bodyText: 'Pathways connecting the Hearthstone Village Network:',
        details: [
          'Center: Millbrook Harvest Market & Hearthstone Community Hall',
          'East Path: Windcrest Stone Windmill, Barn & Golden Wheat Farms',
          'West Bridge: Brookside River Hamlet & Turning Waterwheel',
          'North Gate: Highway to Zynora City · South Gate: Zynora Central Valley',
        ],
      },
      {
        id: 'village-portal-valley',
        title: 'Central Valley Country Gate',
        subtitle: 'Connected World Region',
        actionLabel: 'Travel to Zynora Central Valley',
        kind: 'region-portal',
        x: 0,
        y: sampleVillageGround(0, 62) + 1.8,
        z: 60,
        radius: 4.8,
        targetRegionId: 'central-valley',
        bodyText: 'Follow the country road back to Zynora Central Valley.',
      },
      {
        id: 'village-portal-city',
        title: 'Zynora City Northbound Gate',
        subtitle: 'Connected World Region',
        actionLabel: 'Travel to Zynora City',
        kind: 'region-portal',
        x: 0,
        y: sampleVillageGround(0, -64) + 1.8,
        z: -62,
        radius: 4.8,
        targetRegionId: 'modern-city',
        bodyText: 'Take the regional transit road straight to Zynora City.',
      }
    );

    // ------------------------------------------------------------------------
    // 4. ENTERABLE VILLAGE CRAFTER WORKSHOP, HARVEST NODES, FISHING & VEHICLE
    // ------------------------------------------------------------------------
    const workshopBuilding = buildEnterableBuilding({
      id: 'village-crafter-workshop',
      name: 'Millbrook Crafter’s Workshop',
      subtitle: 'Enterable Artisan Workbench & Tools',
      theme: 'workshop',
      x: 19,
      z: -14,
      baseY: sampleVillageGround(19, -14),
      width: 11,
      depth: 9,
      height: 4.4,
      doorSide: 'south',
      wallHex: '#F3E5D0',
      trimHex: '#784E2D',
      accentHex: '#F59E0B',
      floorHex: '#6E4C32',
      castShadow,
      maxAnisotropy,
    });
    group.add(workshopBuilding.group);
    boxColliders.push(...workshopBuilding.boxColliders);
    interactables.push(...workshopBuilding.interactables);
    nightEmissiveMats.push(...workshopBuilding.nightEmissiveMats);

    // Harvestable Golden Wheat Sheaves at Windcrest Farms & Millbrook Timber Stack
    const wheatNode = buildResourceNodeMesh('wheat', castShadow);
    wheatNode.position.set(36, sampleVillageGround(36, -15), -15);
    group.add(wheatNode);

    const timberNode = buildResourceNodeMesh('wood', castShadow);
    timberNode.position.set(-18, sampleVillageGround(-18, 16), 16);
    group.add(timberNode);

    const windmillChest = buildTreasureChestMesh('#F59E0B', castShadow);
    windmillChest.position.set(58.5, sampleVillageGround(58.5, -18), -18);
    windmillChest.rotation.y = -0.6;
    group.add(windmillChest);

    const vehicleSpawns: VehicleSpawnSpec[] = [
      {
        id: 'village-country-rover',
        name: 'Hearthstone Country Rover',
        type: 'trail-rover',
        x: 10.5,
        z: 24,
        yaw: 0.15,
        bodyHex: '#B45309',
        accentHex: '#FDE68A',
      },
    ];

    const raceCourses: RaceCourseSpec[] = [
      {
        id: 'village-harvest-sprint',
        name: 'Three-Village Harvest Sprint',
        description:
          'Dash from Millbrook Square across Windcrest Windmill Hill and over Brookside Creek Bridge!',
        checkpoints: [
          { x: 24, y: sampleVillageRegionHeight(24, 6) + 1.8, z: 6 },
          { x: 48, y: sampleVillageRegionHeight(48, -4) + 1.8, z: -4 },
          { x: 32, y: sampleVillageRegionHeight(32, -22) + 1.8, z: -22 },
          { x: -12, y: sampleVillageRegionHeight(-12, 6) + 1.8, z: 6 },
          { x: -42, y: sampleVillageRegionHeight(-42, 6) + 1.8, z: 6 },
          { x: 0, y: sampleVillageRegionHeight(0, 14) + 1.8, z: 14 },
        ],
      },
    ];

    interactables.push(
      {
        id: 'village-harvest-wheat',
        title: 'Windcrest Golden Wheat',
        subtitle: 'Farm Harvest Activity',
        actionLabel: 'Harvest Golden Wheat (+6 Wheat)',
        kind: 'harvest',
        x: 36,
        y: sampleVillageGround(36, -15) + 1.1,
        z: -15,
        radius: 3.6,
        resourceId: 'wheat',
        resourceAmount: 6,
        xpReward: 15,
        bodyText: 'Sun-ripened golden grain harvested right beside Windcrest Stone Windmill.',
      },
      {
        id: 'village-harvest-wood',
        title: 'Millbrook Firewood Stack',
        subtitle: 'Gatherable Building Resource',
        actionLabel: 'Collect Timber (+5 Wood)',
        kind: 'harvest',
        x: -18,
        y: sampleVillageGround(-18, 16) + 1.1,
        z: 16,
        radius: 3.4,
        resourceId: 'wood',
        resourceAmount: 5,
        xpReward: 15,
        bodyText: 'Neatly split oak beams ready for cottages and furniture crafting.',
      },
      {
        id: 'village-windmill-treasure',
        title: 'Miller’s Golden Keepsake Chest',
        subtitle: 'Hidden Hilltop Treasure',
        actionLabel: 'Open Windcrest Treasure',
        kind: 'treasure',
        x: 58.5,
        y: sampleVillageGround(58.5, -18) + 0.9,
        z: -18,
        radius: 3.4,
        treasureId: 'village-windmill-chest',
        resourceId: 'wheat',
        resourceAmount: 8,
        xpReward: 85,
        bodyText:
          'Hidden behind the stone windmill sails, this oak chest holds golden harvest tokens and artisan drafting notes!',
      },
      {
        id: 'village-creek-fishing',
        title: 'Brookside Creek Fishing Bank',
        subtitle: 'Riverside Angling Spot',
        actionLabel: 'Fish in Meadowbrook Creek',
        kind: 'fish',
        x: brookCenterX(14) + 6.5,
        y: sampleVillageGround(brookCenterX(14) + 6.5, 14) + 0.9,
        z: 14,
        radius: 4.0,
        locationId: 'village-brookside-hamlet',
        xpReward: 25,
        bodyText: 'Cast into the clear babbling waters beside Brookside’s turning waterwheel.',
      },
      {
        id: 'village-race-start',
        title: 'Three-Village Harvest Sprint',
        subtitle: '6-Checkpoint Countryside Time Trial',
        actionLabel: 'Start Harvest Sprint',
        kind: 'race',
        x: 7,
        y: sampleVillageGround(7, 20) + 1.2,
        z: 20,
        radius: 3.8,
        raceCourseId: 'village-harvest-sprint',
        bodyText:
          'Drive the Hearthstone Country Rover or sprint across Millbrook, Windcrest, and Brookside!',
      }
    );

    // Enterable Millbrook Hearth Bakery & Village Inn (West of Square at -18, -14)
    const innBuilding = buildEnterableBuilding({
      id: 'village-hearth-inn',
      name: 'Millbrook Hearth Bakery & Inn',
      subtitle: 'Enterable Village Inn · Fresh Bread & Cider',
      theme: 'village-inn',
      x: -18,
      z: -14,
      baseY: sampleVillageGround(-18, -14),
      width: 12,
      depth: 10,
      height: 4.4,
      doorSide: 'south',
      wallHex: '#F6E8D2',
      trimHex: '#6E4A2E',
      accentHex: '#F59E0B',
      floorHex: '#7C4D2B',
      castShadow,
      maxAnisotropy,
    });
    group.add(innBuilding.group);
    boxColliders.push(...innBuilding.boxColliders);
    interactables.push(...innBuilding.interactables);
    nightEmissiveMats.push(...innBuilding.nightEmissiveMats);

    // Raised Garden & Farming Beds at Windcrest Farmstead (44, -8)
    const farmY = sampleVillageGround(44, -8);
    const soilMat = new THREE.MeshStandardMaterial({ color: '#5C3D28', roughness: 0.94 });
    const sproutMat = new THREE.MeshStandardMaterial({ color: '#4ADE80', roughness: 0.72 });
    const bedFrameMat = new THREE.MeshStandardMaterial({ color: '#8C5B35', roughness: 0.82 });
    for (const bxOff of [-2.4, 0, 2.4]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 4.4), bedFrameMat);
      frame.position.set(44 + bxOff, farmY + 0.17, -8);
      group.add(frame);
      const soil = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.38, 4.1), soilMat);
      soil.position.set(44 + bxOff, farmY + 0.19, -8);
      group.add(soil);
      for (let r = -1.4; r <= 1.4; r += 0.95) {
        const crop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), sproutMat);
        crop.position.set(44 + bxOff, farmY + 0.48, -8 + r);
        group.add(crop);
      }
    }

    // Living Pasture Animals (Sheep, Dairy Cows, Farm Horse & Village Swallows)
    const farmAnimals: AnimatedAnimalEntity[] = [
      buildFarmOrWildAnimal('sheep', 42, sampleVillageGround(42, 10), 10, 4.6, 0.2, castShadow),
      buildFarmOrWildAnimal('sheep', 48, sampleVillageGround(48, 14), 14, 3.8, 1.9, castShadow),
      buildFarmOrWildAnimal('cow', 58, sampleVillageGround(58, 6), 6, 5.2, 0.9, castShadow),
      buildFarmOrWildAnimal('horse', -46, sampleVillageGround(-46, -12), -12, 5.8, 2.5, castShadow),
      buildFarmOrWildAnimal('bird', 0, 20, 0, 24, 0.7, false),
      buildFarmOrWildAnimal('bird', 44, 23, -10, 18, 3.4, false),
    ];
    for (const a of farmAnimals) group.add(a.root);

    interactables.push(
      {
        id: 'village-bakery-dine',
        title: 'Millbrook Hearth Bakery Counter',
        subtitle: 'Interactive Village Dining',
        actionLabel: 'Order Honey Loaf & Apple Cider (+35 XP)',
        kind: 'dine',
        xpReward: 35,
        x: -18,
        y: sampleVillageGround(-18, -14) + 1.2,
        z: -16.2,
        radius: 3.8,
        bodyText:
          'Fresh from the stone hearth! You enjoyed warm Millbrook honey bread and orchard apple cider beside the crackling inn fireplace.',
      },
      {
        id: 'village-garden-farm',
        title: 'Windcrest Organic Farm Beds',
        subtitle: 'Playable Gardening & Farming Activity',
        actionLabel: 'Tend & Harvest Garden Beds (+40 XP · +4 Wheat)',
        kind: 'farm',
        resourceId: 'wheat',
        resourceAmount: 4,
        xpReward: 40,
        x: 44,
        y: farmY + 1.0,
        z: -8,
        radius: 4.5,
        locationId: 'village-windcrest-farms',
        bodyText:
          'You watered the terraced soil beds, planted fresh golden sprouts, and gathered ripe heirloom wheat for crafting and village trade!',
      }
    );

    const sampleWithWorkshop = (x: number, z: number, currentY?: number) => {
      const wf = workshopBuilding.sampleFloorHeight(x, z, currentY);
      if (wf !== null) return wf;
      const inf = innBuilding.sampleFloorHeight(x, z, currentY);
      if (inf !== null) return inf;
      return sampleVillageRegionHeight(x, z);
    };

    onProgress?.('Spinning Windcrest sails & Brookside waterwheel...', 95);

    return {
      id: 'village-region',
      group,
      interactables,
      locations: VILLAGE_REGION_LOCATIONS,
      circleColliders,
      boxColliders,
      vehicleSpawns,
      raceCourses,
      sampleHeight: sampleWithWorkshop,
      isBlockedWater: isBlockedVillageWater,
      isInsideInterior: (x, z) =>
        isInsideCommunityHall(x, z) ||
        workshopBuilding.containsPoint(x, z) ||
        innBuilding.containsPoint(x, z),
      defaultTrailName: 'Hearthstone Country Lane',
      update(dt, elapsed, playerPos, isNight) {
        sailsPivot.rotation.z -= dt * 0.55;
        waterwheel.rotation.x += dt * 1.15;
        hearthFlame.scale.set(
          1 + Math.sin(elapsed * 10) * 0.08,
          1 + Math.cos(elapsed * 13) * 0.14,
          1
        );
        const glow = isNight ? 1.55 : 0.3;
        for (let i = 0; i < nightEmissiveMats.length; i++) {
          nightEmissiveMats[i].emissiveIntensity = glow;
        }
        valleyPortal.portalRing.rotation.z = elapsed * 0.6;
        cityPortal.portalRing.rotation.z = -elapsed * 0.6;

        updateWorldNpcList(npcs, elapsed, sampleVillageRegionHeight, playerPos, isNight);
        updateAnimatedAnimals(farmAnimals, elapsed, sampleVillageRegionHeight);
      },
      dispose() {
        disposeSceneSubtree(group);
      },
    };
  },
};
