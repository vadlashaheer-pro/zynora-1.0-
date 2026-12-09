import * as THREE from 'three';
import { buildEnterableBuilding, type BuiltEnterableBuilding } from '../interiorSystem';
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
import { createCityTrafficSystem, type CityTrafficLaneSpec } from '../vehicleSystem';
import {
  buildBillboardMesh,
  buildInteractiveBench,
  buildRegionPortalGate,
  buildResourceNodeMesh,
  buildSignpost,
  buildStreetLamp,
  buildTreasureChestMesh,
  createBuildingFacadeTexture,
  createOrganicGroundTexture,
  createRoadAsphaltTexture,
  createSeededRandom,
  smoothstep,
} from './sharedProps';
import {
  buildFarmOrWildAnimal,
  buildLivingNpc,
  updateAnimatedAnimals,
  updateLivingNpcList,
  type AnimatedAnimalEntity,
  type LivingNpcEntity,
} from '../livingNpcSystem';

// ============================================================================
// ZYNORA CITY — 6 DISTINCT DISTRICTS & 11 DISCOVERABLE LANDMARKS
// ============================================================================

export const MODERN_CITY_LOCATIONS: RegionLocationMarker[] = [
  {
    id: 'city-aurora-plaza',
    name: 'Aurora Central Plaza',
    subtitle: 'Downtown · Civic Heart & Horizon Arch',
    description:
      'The limestone heart of Zynora City crowned by the Horizon Arch, kinetic mirror fountain, glowing billboards, and bustling pedestrian crossings.',
    x: 0,
    z: 2,
    discoverRadius: 18,
    spawnX: 0,
    spawnZ: 16,
    xpReward: 40,
    category: 'settlement',
  },
  {
    id: 'city-aurora-spire',
    name: 'Aurora Spire & Sky-Deck',
    subtitle: 'Downtown · Enterable Lobby & 44m Rooftop Elevator',
    description:
      'Enter the glass lobby of Zynora City’s tallest skyscraper and ride the express elevator straight to the 44-meter rooftop observatory overlooking all six districts.',
    x: -10,
    z: -56,
    discoverRadius: 18,
    spawnX: -10,
    spawnZ: -44,
    xpReward: 70,
    category: 'landmark',
  },
  {
    id: 'city-solstice-hotel',
    name: 'Solstice Grand Hotel',
    subtitle: 'Downtown · Enterable Luxury Hotel & Towers',
    description:
      'Step beneath the illuminated porte-cochère into the Solstice Grand Hotel lobby or admire Prism Financial Tower across Midtown Boulevard.',
    x: 0,
    z: -36,
    discoverRadius: 16,
    spawnX: 0,
    spawnZ: -25,
    xpReward: 55,
    category: 'landmark',
  },
  {
    id: 'city-galleria',
    name: 'Zynora Galleria Mall',
    subtitle: 'Shopping District · Enterable Glass Atrium',
    description:
      'Walk straight inside the vaulted skylight atrium of Zynora Galleria featuring fashion boutiques, electronics showcases, and glowing cafés.',
    x: 46,
    z: -42,
    discoverRadius: 20,
    spawnX: 46,
    spawnZ: -28,
    xpReward: 60,
    category: 'settlement',
  },
  {
    id: 'city-cafe-lumiere',
    name: 'Café Lumière & Bistro Row',
    subtitle: 'Shopping District · Enterable Artisan Café',
    description:
      'Warm espresso lighting, sidewalk bistro umbrellas, and Head Barista Elena welcoming travelers along West Avenue.',
    x: -38,
    z: 10,
    discoverRadius: 16,
    spawnX: -38,
    spawnZ: 21,
    xpReward: 55,
    category: 'settlement',
  },
  {
    id: 'city-hillside-villas',
    name: 'Westridge Residential Quarter',
    subtitle: 'Residential District · Enterable Villa & Apartments',
    description:
      'Architect-designed cedar-and-glass villas (including an enterable modern showcase home), terraced apartment towers, and courtyard pools.',
    x: -74,
    z: 14,
    discoverRadius: 22,
    spawnX: -62,
    spawnZ: 18,
    xpReward: 55,
    category: 'settlement',
  },
  {
    id: 'city-midtown-park',
    name: 'Emerald Midtown Park',
    subtitle: 'Residential District · Urban Sanctuary & Pond',
    description:
      'Blossom groves, reflective park pond, and serene benches tucked between Westridge towers and Downtown.',
    x: -58,
    z: -50,
    discoverRadius: 22,
    spawnX: -48,
    spawnZ: -38,
    xpReward: 50,
    category: 'nature',
  },
  {
    id: 'city-entertainment-park',
    name: 'Grand Arena, Cinema & Ferris Park',
    subtitle: 'Entertainment District · Stadium, Midway & Venue',
    description:
      'Home to Zynora Grand Arena Stadium, enterable Lumière Cinema, and Aurora Amusement Park with its illuminated rotating Ferris Wheel.',
    x: -64,
    z: 74,
    discoverRadius: 28,
    spawnX: -42,
    spawnZ: 64,
    xpReward: 70,
    category: 'landmark',
  },
  {
    id: 'city-industrial-yard',
    name: 'Eastgate Industrial & Cargo Yard',
    subtitle: 'Industrial District · Warehouses, Cranes & Steel',
    description:
      'Steel logistics warehouses, factory smokestacks, colorful cargo container stacks, and harvestable steel & stone depots.',
    x: 92,
    z: 72,
    discoverRadius: 26,
    spawnX: 74,
    spawnZ: 62,
    xpReward: 65,
    category: 'landmark',
  },
  {
    id: 'city-skyport-airport',
    name: 'Zynora Skyport & Express Rail',
    subtitle: 'Transport District · Airport Runway, ATC & Train',
    description:
      'Explore the illuminated airport runway, air traffic control tower, parked Zynora Airliner, and Central Railway Station with its elevated express train.',
    x: 102,
    z: -66,
    discoverRadius: 28,
    spawnX: 84,
    spawnZ: -44,
    xpReward: 80,
    category: 'landmark',
  },
  {
    id: 'city-canal-bridge',
    name: 'Skyline Arch Bridge & Harbor',
    subtitle: 'Hidden Canal Overpass, Boat Dock & Fishing Pier',
    description:
      'An illuminated steel arch bridge crossing the east canal, beside a drivable speedboat dock and urban fishing pier.',
    x: 62,
    z: 26,
    discoverRadius: 18,
    spawnX: 52,
    spawnZ: 26,
    hidden: true,
    xpReward: 85,
    category: 'hidden',
  },
  {
    id: 'city-museum-discovery',
    name: 'Zynora Museum of Discovery',
    subtitle: 'Shopping & Culture · Enterable Artifact Rotunda',
    description:
      'Step inside the illuminated marble gallery showcasing four glowing regional relics and a gilded kinetic astrolabe.',
    x: 42,
    z: 6,
    discoverRadius: 16,
    spawnX: 30,
    spawnZ: 6,
    xpReward: 65,
    category: 'landmark',
  },
];

// ============================================================================
// DRIVABLE CITY VEHICLES & STREET CIRCUIT RACE
// ============================================================================

const CITY_VEHICLE_SPAWNS: VehicleSpawnSpec[] = [
  {
    id: 'city-gt-cyan',
    name: 'Zynora GT Apex Coupe',
    type: 'sports-car',
    x: 34,
    z: 42,
    yaw: Math.PI,
    colorHex: '#0EA5E9',
    accentHex: '#22D3EE',
  },
  {
    id: 'city-gt-crimson',
    name: 'Westridge GT Strada',
    type: 'sports-car',
    x: -54,
    z: 28,
    yaw: Math.PI / 2,
    colorHex: '#F43F5E',
    accentHex: '#F59E0B',
  },
  {
    id: 'city-canal-boat',
    name: 'Harbor Wave Speedboat',
    type: 'speedboat',
    x: 64,
    z: 8,
    yaw: 0,
    colorHex: '#F8FAFC',
    accentHex: '#06B6D4',
    waterOnly: true,
  },
];

const CITY_RACE_COURSES: RaceCourseSpec[] = [
  {
    id: 'race-city-grand-circuit',
    name: 'Zynora Grand Boulevard Circuit',
    description:
      'High-speed 7-checkpoint urban sprint looping Downtown, Galleria Mall, Entertainment Blvd, and West Avenue.',
    vehicleRecommended: true,
    xpReward: 130,
    checkpoints: [
      { x: 24, z: 10 },
      { x: 24, z: -24 },
      { x: 56, z: -24 },
      { x: 24, z: -60 },
      { x: -24, z: -24 },
      { x: -24, z: 26 },
      { x: 24, z: 26 },
    ],
  },
];

// ============================================================================
// HEIGHT, ROOFTOP DECKS & CANAL WATER SAMPLING
// ============================================================================

function canalCenterX(z: number): number {
  return 64 + Math.sin(z * 0.024) * 3.5;
}

function sampleCityGround(x: number, z: number): number {
  let h = 0.0;

  // Gentle Westridge residential terrace rise
  const westLift = (1 - smoothstep(18, 42, Math.hypot(x + 88, z - 16))) * 1.4;
  h += westLift;

  // Carve East Urban Canal (running N-S around x = 64)
  const cx = canalCenterX(z);
  const dCanal = Math.abs(x - cx);
  if (dCanal < 8.6) {
    const carve = 1 - smoothstep(4.4, 8.6, dCanal);
    h = h * (1 - carve) + -2.2 * carve;
  }

  // Carve Midtown Park Pond around (-60, -54)
  const dPond = Math.hypot(x + 60, z + 54);
  if (dPond < 11.5) {
    const carve = 1 - smoothstep(5.0, 11.5, dPond);
    h = h * (1 - carve) + -1.1 * carve;
  }

  return h;
}

// ============================================================================
// REGION FACTORY — COMPLETE 6-DISTRICT LIVING METROPOLIS
// ============================================================================

export const modernCityRegionFactory: WorldRegionFactory = {
  id: 'modern-city',
  build({ isSoftwareGl, maxAnisotropy, onProgress }): LoadedRegionInstance {
    onProgress?.('Paving 6-district boulevards, airport runway & canal...', 18);
    const group = new THREE.Group();
    const circleColliders: WorldCircleCollider[] = [];
    const boxColliders: WorldBoxCollider[] = [];
    const interactables: WorldInteractable[] = [];
    const enterables: BuiltEnterableBuilding[] = [];
    const nightEmissiveMats: THREE.MeshStandardMaterial[] = [];
    const castShadow = !isSoftwareGl;

    // ------------------------------------------------------------------------
    // 1. EXPANSIVE 380m URBAN TERRAIN + WATER CANAL + ROAD NETWORK
    // ------------------------------------------------------------------------
    const groundTex = createOrganicGroundTexture('#CBD5E1', 15, 34, maxAnisotropy, 2026);
    const segs = isSoftwareGl ? 68 : 112;
    const terrainGeo = new THREE.PlaneGeometry(380, 380, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cConcrete = new THREE.Color('#94A3B8');
    const cPark = new THREE.Color('#3F8C58');
    const cCanalBed = new THREE.Color('#274C5E');
    const cPlaza = new THREE.Color('#DCE3EC');
    const cInd = new THREE.Color('#64748B');
    const cTarmac = new THREE.Color('#475569');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = sampleCityGround(vx, vz);
      pos.setY(i, vy);

      if (vy < -0.5) {
        tmp.copy(cCanalBed);
      } else if (Math.hypot(vx + 58, vz + 50) < 28 || Math.hypot(vx + 86, vz - 16) < 28) {
        tmp.copy(cPark);
      } else if (Math.hypot(vx, vz - 2) < 20) {
        tmp.copy(cPlaza);
      } else if (vx > 74 && vz < -26) {
        tmp.copy(cTarmac);
      } else if (vx > 72 && vz > 36) {
        tmp.copy(cInd);
      } else {
        tmp.copy(cConcrete);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({
        map: groundTex,
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.04,
      })
    );
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    const waterMat = new THREE.MeshStandardMaterial({
      color: '#1994C2',
      roughness: 0.14,
      metalness: 0.28,
      transparent: true,
      opacity: 0.86,
    });
    const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), waterMat);
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.y = -0.32;
    group.add(waterPlane);

    // Multi-Lane Asphalt Boulevards, Sidewalks & Crosswalks (Designed for Driving!)
    const roadTexNS = createRoadAsphaltTexture(maxAnisotropy);
    roadTexNS.repeat.set(1, 22);
    const roadTexEW = createRoadAsphaltTexture(maxAnisotropy);
    roadTexEW.rotation = Math.PI / 2;
    roadTexEW.center.set(0.5, 0.5);
    roadTexEW.repeat.set(1, 22);

    const roadMatNS = new THREE.MeshStandardMaterial({ map: roadTexNS, roughness: 0.82 });
    const roadMatEW = new THREE.MeshStandardMaterial({ map: roadTexEW, roughness: 0.82 });
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.78 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: '#F8FAFC' });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.42,
      metalness: 0.65,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      roughness: 0.22,
      metalness: 0.85,
    });

    // North-South Grand Avenues (x = -24, x = 24, x = 82 Industrial/Airport Ave)
    for (const [rx, len] of [
      [-24, 260],
      [24, 260],
      [82, 220],
    ] as [number, number][]) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(11.0, len), roadMatNS);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.05, 0);
      road.receiveShadow = true;
      group.add(road);
    }

    // East-West Grand Boulevards (z = -24 Midtown Blvd, z = 26 Entertainment Blvd, z = 74 Arena/Cargo Blvd)
    for (const [rz, len] of [
      [-24, 260],
      [26, 260],
      [74, 220],
    ] as [number, number][]) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(len, 11.0), roadMatEW);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.06, rz);
      road.receiveShadow = true;
      group.add(road);
    }

    // Pedestrian Zebra Crosswalks at Core 4 Intersections
    const crosswalks: [number, number, boolean][] = [
      [-24, -17, false],
      [-24, 19, false],
      [24, -17, false],
      [24, 19, false],
      [-17, -24, true],
      [17, -24, true],
      [-17, 26, true],
      [17, 26, true],
    ];
    for (const [cx, cz, isVertical] of crosswalks) {
      for (let s = -3; s <= 3; s++) {
        const bar = new THREE.Mesh(
          new THREE.PlaneGeometry(isVertical ? 2.6 : 0.78, isVertical ? 0.78 : 2.6),
          stripeMat
        );
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(cx + (isVertical ? 0 : s * 1.25), 0.085, cz + (isVertical ? s * 1.25 : 0));
        group.add(bar);
      }
    }

    // Aurora Central Plaza + Horizon Arch + Kinetic Fountain
    const plazaDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(16.5, 17.4, 0.16, 40),
      sidewalkMat
    );
    plazaDisc.position.set(0, 0.08, 2);
    plazaDisc.receiveShadow = true;
    group.add(plazaDisc);

    const fountainMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.42 });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.65, 24), fountainMat);
    basin.position.set(0, 0.4, 2);
    basin.castShadow = castShadow;
    basin.receiveShadow = true;
    group.add(basin);
    circleColliders.push({ id: 'city-fountain', x: 0, z: 2, radius: 4.5 });

    const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.85, 0.14, 24), waterMat);
    fountainWater.position.set(0, 0.65, 2);
    group.add(fountainWater);

    const fountainJet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.65, 3.4, 14),
      new THREE.MeshStandardMaterial({
        color: '#7DD3FC',
        emissive: '#38BDF8',
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.72,
      })
    );
    fountainJet.position.set(0, 2.3, 2);
    group.add(fountainJet);

    const archAccentMat = new THREE.MeshStandardMaterial({
      color: '#22D3EE',
      emissive: '#22D3EE',
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    nightEmissiveMats.push(archAccentMat);
    const horizonArch = new THREE.Mesh(
      new THREE.TorusGeometry(9.2, 0.44, 12, 36, Math.PI),
      chromeMat
    );
    horizonArch.position.set(0, 0.2, -6.5);
    horizonArch.castShadow = castShadow;
    group.add(horizonArch);

    const archGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(8.75, 0.11, 8, 36, Math.PI),
      archAccentMat
    );
    archGlowRing.position.set(0, 0.2, -6.5);
    group.add(archGlowRing);

    // Illuminated Metropolitan Billboards
    const bb1 = buildBillboardMesh('AURORA SPIRE', 'SKY-DECK ELEVATOR OPEN · 44M', '#22D3EE');
    bb1.position.set(-16, 0, -14);
    bb1.rotation.y = 0.55;
    group.add(bb1);

    const bb2 = buildBillboardMesh('ZYNORA GRAND PRIX', 'STREET CIRCUIT · DRIVE GT COUPE', '#F59E0B');
    bb2.position.set(16, 0, 18);
    bb2.rotation.y = -2.55;
    group.add(bb2);

    const bb3 = buildBillboardMesh('GALLERIA MALL', 'ENTERABLE ATRIUM · TECH & FASHION', '#EC4899');
    bb3.position.set(34, 0, -17);
    bb3.rotation.y = -0.35;
    group.add(bb3);

    // ------------------------------------------------------------------------
    // 2. PROCEDURAL FACADE MATERIALS & REUSABLE ENTERABLE BUILDINGS (6 INTERIORS!)
    // ------------------------------------------------------------------------
    onProgress?.('Constructing Downtown towers, enterable mall & villas...', 44);

    const facadeBlue = createBuildingFacadeTexture('#1E3A5F', '#2B537F', '#7DD3FC', 6, 14, maxAnisotropy, 11);
    const facadeWarm = createBuildingFacadeTexture('#C8B8A2', '#3B4A5E', '#FDE68A', 5, 10, maxAnisotropy, 29);
    const facadeSlate = createBuildingFacadeTexture('#2D3748', '#1F2937', '#A5F3FC', 7, 16, maxAnisotropy, 53);
    const facadeTerra = createBuildingFacadeTexture('#B46E52', '#293548', '#FEF3C7', 4, 8, maxAnisotropy, 71);

    const glassTowerMat = new THREE.MeshStandardMaterial({ map: facadeBlue, roughness: 0.24, metalness: 0.55 });
    const slateTowerMat = new THREE.MeshStandardMaterial({ map: facadeSlate, roughness: 0.32, metalness: 0.45 });
    const sandstoneMat = new THREE.MeshStandardMaterial({ map: facadeWarm, roughness: 0.65, metalness: 0.12 });
    const terraMat = new THREE.MeshStandardMaterial({ map: facadeTerra, roughness: 0.7, metalness: 0.08 });

    const registerEnterable = (b: BuiltEnterableBuilding) => {
      enterables.push(b);
      group.add(b.group);
      boxColliders.push(...b.boxColliders);
      interactables.push(...b.interactables);
      nightEmissiveMats.push(...b.nightEmissiveMats);
    };

    // (1) DISTRICT A — AURORA SPIRE (Enterable Lobby + 44m Walkable Rooftop Sky-Deck!)
    registerEnterable(
      buildEnterableBuilding({
        id: 'aurora-spire',
        name: 'Aurora Spire Lobby',
        subtitle: 'Downtown Flagship Skyscraper',
        theme: 'hotel-lobby',
        x: -10,
        z: -60,
        baseY: 0,
        width: 16,
        depth: 15,
        height: 5.0,
        doorSide: 'south',
        wallHex: '#1E293B',
        trimHex: '#0F172A',
        accentHex: '#22D3EE',
        floorHex: '#334155',
        locationId: 'city-aurora-spire',
        hasRooftopElevator: true,
        rooftopHeight: 44,
        rooftopLabel: 'Aurora Spire 44m Sky-Deck',
        upperFloors: 9,
        upperFacadeMat: glassTowerMat,
        castShadow,
        maxAnisotropy,
      })
    );
    // Decorative spire antenna beside the Sky-Deck
    const spireNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.5, 14, 8), chromeMat);
    spireNeedle.position.set(-16.5, 51, -66);
    group.add(spireNeedle);

    // Rooftop Hidden Treasure Chest atop Aurora Spire Sky-Deck!
    const roofChest = buildTreasureChestMesh('#F59E0B', castShadow);
    roofChest.position.set(-4.5, 44.0, -56);
    group.add(roofChest);
    interactables.push({
      id: 'city-rooftop-treasure',
      title: 'Sky-Deck Architect’s Chest',
      subtitle: 'Hidden Rooftop Treasure',
      actionLabel: 'Open Rooftop Treasure',
      kind: 'treasure',
      treasureId: 'treasure-city-skydeck',
      x: -4.5,
      y: 45.0,
      z: -56,
      radius: 3.2,
      xpReward: 95,
      bodyText: 'You unlocked the Aurora Spire Sky-Deck Architect’s Chest! Bonus glass, brushed steel, and arcane crystal added to your Sandbox inventory.',
    });

    // (2) DISTRICT A — SOLSTICE GRAND HOTEL (Enterable Lobby + Upper Tower)
    registerEnterable(
      buildEnterableBuilding({
        id: 'solstice-hotel',
        name: 'Solstice Grand Hotel',
        subtitle: 'Downtown Luxury Hospitality',
        theme: 'hotel-lobby',
        x: 0,
        z: -39,
        baseY: 0,
        width: 17,
        depth: 12,
        height: 4.8,
        doorSide: 'south',
        wallHex: '#E7DFD3',
        trimHex: '#1E293B',
        accentHex: '#F59E0B',
        floorHex: '#B6895B',
        locationId: 'city-solstice-hotel',
        upperFloors: 5,
        upperFacadeMat: sandstoneMat,
        castShadow,
        maxAnisotropy,
      })
    );

    // (3) DISTRICT C — ZYNORA GALLERIA SHOPPING MALL (Enterable Atrium + Skylight + 4 Boutiques!)
    registerEnterable(
      buildEnterableBuilding({
        id: 'galleria-mall',
        name: 'Zynora Galleria Mall',
        subtitle: 'Shopping District · Clothing, Tech & Dining',
        theme: 'mall-arcade',
        x: 46,
        z: -44,
        baseY: 0,
        width: 22,
        depth: 16,
        height: 5.4,
        doorSide: 'south',
        doorWidth: 4.8,
        wallHex: '#E5DDD0',
        trimHex: '#1E293B',
        accentHex: '#EC4899',
        floorHex: '#CBD5E1',
        locationId: 'city-galleria',
        castShadow,
        maxAnisotropy,
      })
    );
    const mallSkylight = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 6.8, 21.4, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({
        color: '#93C5FD',
        roughness: 0.14,
        metalness: 0.4,
        transparent: true,
        opacity: 0.65,
      })
    );
    mallSkylight.rotation.z = Math.PI / 2;
    mallSkylight.position.set(46, 5.9, -44);
    group.add(mallSkylight);

    // (4) DISTRICT C — CAFÉ LUMIÈRE (Enterable Artisan Café + Patio Umbrellas)
    registerEnterable(
      buildEnterableBuilding({
        id: 'cafe-lumiere',
        name: 'Café Lumière',
        subtitle: 'Shopping District · Espresso & Bistro',
        theme: 'cafe',
        x: -38,
        z: 10,
        baseY: 0,
        width: 14,
        depth: 12,
        height: 4.5,
        doorSide: 'south',
        wallHex: '#EFE8DC',
        trimHex: '#1E293B',
        accentHex: '#F59E0B',
        floorHex: '#A9744F',
        locationId: 'city-cafe-lumiere',
        castShadow,
        maxAnisotropy,
      })
    );
    for (const ux of [-42, -34]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), darkMetalMat);
      pole.position.set(ux, 1.25, 18.2);
      group.add(pole);
      const canopyCone = new THREE.Mesh(
        new THREE.ConeGeometry(1.75, 0.7, 10),
        new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.6 })
      );
      canopyCone.position.set(ux, 2.55, 18.2);
      group.add(canopyCone);
    }

    // (5) DISTRICT B — WESTRIDGE SHOWCASE MODERN VILLA (Enterable Interior!)
    const villaY = sampleCityGround(-74, 14);
    registerEnterable(
      buildEnterableBuilding({
        id: 'westridge-villa',
        name: 'Westridge Glass Villa',
        subtitle: 'Residential District · Modern Showcase Home',
        theme: 'modern-villa',
        x: -74,
        z: 14,
        baseY: villaY,
        width: 14,
        depth: 11,
        height: 4.2,
        doorSide: 'east',
        wallHex: '#F1F5F9',
        trimHex: '#7C4A27',
        accentHex: '#38BDF8',
        floorHex: '#C2956B',
        locationId: 'city-hillside-villas',
        castShadow,
        maxAnisotropy,
      })
    );
    const villaPool = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 3.4), waterMat);
    villaPool.position.set(-74, villaY + 0.12, 22.2);
    group.add(villaPool);

    // (6) DISTRICT D — LUMIÈRE CINEMA & MUSIC VENUE (Enterable Art-Deco Lobby!)
    registerEnterable(
      buildEnterableBuilding({
        id: 'lumiere-cinema',
        name: 'Lumière Cinema & Stage',
        subtitle: 'Entertainment District · Films & Live Music',
        theme: 'cinema-lobby',
        x: -42,
        z: 50,
        baseY: 0,
        width: 16,
        depth: 13,
        height: 5.2,
        doorSide: 'north',
        doorWidth: 4.4,
        wallHex: '#2A1D3D',
        trimHex: '#0F172A',
        accentHex: '#F43F5E',
        floorHex: '#4C1D3D',
        locationId: 'city-entertainment-park',
        castShadow,
        maxAnisotropy,
      })
    );

    // (7) DISTRICT C — ZYNORA MUSEUM OF DISCOVERY (Enterable Rotunda & Artifact Cases!)
    registerEnterable(
      buildEnterableBuilding({
        id: 'zynora-museum',
        name: 'Zynora Museum of Discovery',
        subtitle: 'Cultural Quarter · Enterable Exhibit Hall',
        theme: 'museum',
        x: 42,
        z: 6,
        baseY: 0,
        width: 15,
        depth: 13,
        height: 5.4,
        doorSide: 'west',
        doorWidth: 4.2,
        wallHex: '#F1F5F9',
        trimHex: '#1E293B',
        accentHex: '#22D3EE',
        floorHex: '#CBD5E1',
        locationId: 'city-museum-discovery',
        castShadow,
        maxAnisotropy,
      })
    );

    // (8) DISTRICT C — HORIZON FASHION BOUTIQUE (Enterable Runway & Styling Store!)
    registerEnterable(
      buildEnterableBuilding({
        id: 'horizon-fashion',
        name: 'Horizon Fashion Boutique',
        subtitle: 'Shopping Avenue · Streetwear & Couture',
        theme: 'fashion-boutique',
        x: 42,
        z: -10,
        baseY: 0,
        width: 13,
        depth: 11,
        height: 4.6,
        doorSide: 'west',
        doorWidth: 3.6,
        wallHex: '#FCE7F3',
        trimHex: '#1E293B',
        accentHex: '#EC4899',
        floorHex: '#E2E8F0',
        locationId: 'city-galleria',
        castShadow,
        maxAnisotropy,
      })
    );

    // Helper for crisp non-enterable skyline towers, apartments, and warehouses
    const addTower = (
      id: string,
      cx: number,
      cz: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      roofTrimHex?: string,
      withBalconies = false
    ) => {
      const by = Math.max(0, sampleCityGround(cx, cz));
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(cx, by + h * 0.5, cz);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      group.add(m);
      boxColliders.push({
        id,
        minX: cx - w * 0.5 - 0.2,
        maxX: cx + w * 0.5 + 0.2,
        minZ: cz - d * 0.5 - 0.2,
        maxZ: cz + d * 0.5 + 0.2,
        height: by + h,
      });
      if (roofTrimHex) {
        const trimMat = new THREE.MeshStandardMaterial({
          color: roofTrimHex,
          emissive: roofTrimHex,
          emissiveIntensity: 0.45,
          roughness: 0.28,
        });
        nightEmissiveMats.push(trimMat);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.32, 0.38, d + 0.32), trimMat);
        trim.position.set(cx, by + h - 0.32, cz);
        group.add(trim);
      }
      if (withBalconies) {
        const balMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.45 });
        const floors = Math.min(4, Math.floor(h / 5.5));
        for (let f = 1; f <= floors; f++) {
          const bal = new THREE.Mesh(new THREE.BoxGeometry(w + 0.85, 0.28, d + 0.85), balMat);
          bal.position.set(cx, by + f * 4.8, cz);
          group.add(bal);
        }
      }
    };

    // Downtown Skyscrapers & Shopping Strip Buildings
    addTower('prism-tower', 12, -64, 15, 52, 15, slateTowerMat, '#22D3EE');
    const prismCap = new THREE.Mesh(new THREE.ConeGeometry(8.8, 10, 4), glassTowerMat);
    prismCap.rotation.y = Math.PI / 4;
    prismCap.position.set(12, 57, -64);
    group.add(prismCap);

    addTower('nexus-office-nw', -38, -68, 15, 36, 14, glassTowerMat, '#38BDF8');
    addTower('horizon-office-ne', 44, -72, 16, 40, 14, slateTowerMat, '#22D3EE');
    addTower('tech-shop-east', 42, -6, 13, 12, 13, glassTowerMat, '#38BDF8', true);
    addTower('fashion-boutique-e', 42, 10, 12, 10, 11, terraMat, '#F472B6');
    addTower('bistro-lofts', -38, -6, 12, 16, 11, terraMat, '#F59E0B', true);

    // Residential District Apartment Towers & Cedar Villas
    addTower('res-apt-1', -88, -14, 14, 28, 14, sandstoneMat, '#67E8F9', true);
    addTower('res-apt-2', -92, 34, 14, 24, 13, glassTowerMat, '#38BDF8', true);
    addTower('res-villa-2', -74, 38, 10, 6.5, 9, sandstoneMat, '#F59E0B');
    addTower('res-villa-3', -96, 12, 10, 6.5, 9, terraMat, '#F59E0B');

    // ------------------------------------------------------------------------
    // 3. DISTRICT D — ENTERTAINMENT: STADIUM + ROTATING FERRIS WHEEL PARK
    // ------------------------------------------------------------------------
    onProgress?.('Building Stadium, Ferris Wheel, Industrial Yard & Airport...', 68);

    // Zynora Grand Arena Stadium (-84, 78)
    const stadiumGroup = new THREE.Group();
    stadiumGroup.position.set(-84, 0, 78);
    const bowlOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(23, 20, 12.5, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.45, metalness: 0.3, side: THREE.DoubleSide })
    );
    bowlOuter.position.y = 6.25;
    bowlOuter.castShadow = castShadow;
    stadiumGroup.add(bowlOuter);

    const stadiumRimMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 0.85,
    });
    nightEmissiveMats.push(stadiumRimMat);
    const stadiumRoof = new THREE.Mesh(new THREE.TorusGeometry(21.5, 1.35, 10, 32), stadiumRimMat);
    stadiumRoof.rotation.x = Math.PI / 2;
    stadiumRoof.position.y = 12.6;
    stadiumGroup.add(stadiumRoof);

    const pitch = new THREE.Mesh(
      new THREE.CircleGeometry(18.5, 28),
      new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.9 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.25;
    stadiumGroup.add(pitch);

    for (let fl = 0; fl < 4; fl++) {
      const a = (fl / 4) * Math.PI * 2 + Math.PI / 4;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 20, 8), darkMetalMat);
      mast.position.set(Math.cos(a) * 22.5, 10, Math.sin(a) * 22.5);
      stadiumGroup.add(mast);
      const bank = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 1.4, 0.6),
        new THREE.MeshStandardMaterial({ color: '#FFFBEB', emissive: '#FEF3C7', emissiveIntensity: 1.5 })
      );
      bank.position.set(Math.cos(a) * 21.5, 20, Math.sin(a) * 21.5);
      bank.lookAt(0, 2, 0);
      stadiumGroup.add(bank);
    }
    group.add(stadiumGroup);
    circleColliders.push({ id: 'city-stadium', x: -84, z: 78, radius: 22.5 });

    // Aurora Amusement Park — Animated Rotating Ferris Wheel (-42, 92)
    const ferrisGroup = new THREE.Group();
    ferrisGroup.position.set(-42, 0, 92);
    for (const sx of [-4.2, 4.2]) {
      const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 19, 8), chromeMat);
      legA.position.set(sx, 9.0, 2.2);
      legA.rotation.x = -0.18;
      ferrisGroup.add(legA);
      const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 19, 8), chromeMat);
      legB.position.set(sx, 9.0, -2.2);
      legB.rotation.x = 0.18;
      ferrisGroup.add(legB);
    }
    const ferrisWheel = new THREE.Group();
    ferrisWheel.position.set(0, 17.5, 0);
    const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.34, 10, 32), archAccentMat);
    ferrisWheel.add(wheelRing);
    const gondolaColors = ['#EC4899', '#22D3EE', '#F59E0B', '#A855F7', '#10B981', '#F43F5E'];
    for (let gIdx = 0; gIdx < 12; gIdx++) {
      const ang = (gIdx / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 27, 6), chromeMat);
      spoke.rotation.z = ang;
      ferrisWheel.add(spoke);
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 1.8, 1.6),
        new THREE.MeshStandardMaterial({
          color: gondolaColors[gIdx % gondolaColors.length],
          roughness: 0.35,
          metalness: 0.25,
        })
      );
      cab.position.set(Math.cos(ang) * 13.5, Math.sin(ang) * 13.5, 0);
      ferrisWheel.add(cab);
    }
    ferrisGroup.add(ferrisWheel);
    group.add(ferrisGroup);
    boxColliders.push({ id: 'city-ferris', minX: -48, maxX: -36, minZ: 88, maxZ: 96, height: 28 });

    // ------------------------------------------------------------------------
    // 4. DISTRICT E — INDUSTRIAL WAREHOUSES, FACTORY & CARGO CONTAINERS
    // ------------------------------------------------------------------------
    const steelWarehouseMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.52,
      metalness: 0.58,
    });
    addTower('ind-warehouse-1', 102, 54, 22, 10, 16, steelWarehouseMat, '#F59E0B');
    addTower('ind-factory-2', 104, 86, 20, 12, 15, steelWarehouseMat, '#EF4444');
    // Factory Twin Smokestacks
    for (const sx of [97, 103]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.45, 24, 12), darkMetalMat);
      stack.position.set(sx, 12, 95);
      stack.castShadow = castShadow;
      group.add(stack);
    }
    // Colorful Shipping Cargo Containers
    const containerSpecs: [number, number, number, string][] = [
      [82, 56, 1.4, '#DC2626'],
      [82, 60, 1.4, '#2563EB'],
      [82, 58, 4.2, '#D97706'],
      [88, 92, 1.4, '#059669'],
    ];
    containerSpecs.forEach(([cx, cz, cy, hex], i) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 2.7, 2.6),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.35 })
      );
      box.position.set(cx, cy, cz);
      box.castShadow = castShadow;
      group.add(box);
      if (cy < 2) {
        boxColliders.push({
          id: `cargo-${i}`,
          minX: cx - 3.3,
          maxX: cx + 3.3,
          minZ: cz - 1.5,
          maxZ: cz + 1.5,
        });
      }
    });

    // Harvestable Industrial Steel Depot Node
    const steelNode = buildResourceNodeMesh('metal', castShadow);
    steelNode.position.set(76, 0, 64);
    group.add(steelNode);
    interactables.push({
      id: 'city-harvest-steel',
      title: 'Eastgate Steel Supply Crate',
      subtitle: 'Industrial Resource Node',
      actionLabel: 'Collect Brushed Steel (+3)',
      kind: 'harvest',
      resourceId: 'metal',
      resourceAmount: 3,
      x: 76,
      y: 1.0,
      z: 64,
      radius: 3.4,
      bodyText: 'Collected brushed steel plates from the Eastgate Cargo Yard for Sandbox construction.',
    });

    // ------------------------------------------------------------------------
    // 5. DISTRICT F — TRANSPORT: SKYPORT AIRPORT + CENTRAL RAILWAY + EXPRESS TRAIN
    // ------------------------------------------------------------------------
    // Skyport Airport Runway (x in [88..136], z in [-112..-34])
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 86),
      new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.84 })
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(112, 0.07, -72);
    runway.receiveShadow = true;
    group.add(runway);
    for (let rz = -108; rz <= -36; rz += 9) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 4.2), stripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(112, 0.09, rz);
      group.add(dash);
    }

    // Air Traffic Control Tower (92, -62) + Rotating Radar Dish
    addTower('skyport-terminal', 92, -44, 16, 7.5, 11, glassTowerMat, '#38BDF8');
    const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 18, 12), chromeMat);
    atcShaft.position.set(92, 9, -62);
    group.add(atcShaft);
    const atcCab = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 3.0, 3.6, 12),
      new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.14, metalness: 0.55 })
    );
    atcCab.position.set(92, 19.6, -62);
    group.add(atcCab);
    const atcRadar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.55, 0.25), archAccentMat);
    atcRadar.position.set(92, 22.3, -62);
    group.add(atcRadar);
    circleColliders.push({ id: 'skyport-atc', x: 92, z: -62, radius: 3.2 });

    // Parked Zynora Airliner Jet on Apron (112, -56)
    const jet = new THREE.Group();
    jet.position.set(112, 2.1, -56);
    const fuseMat = new THREE.MeshPhysicalMaterial({ color: '#F8FAFC', roughness: 0.2, metalness: 0.45, clearcoat: 0.8 });
    const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(1.65, 14.5, 8, 14), fuseMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.castShadow = castShadow;
    jet.add(fuselage);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.35, 3.4), fuseMat);
    wings.position.set(0, -0.35, -0.5);
    jet.add(wings);
    const tailFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 4.4, 3.2),
      new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.3 })
    );
    tailFin.position.set(0, 2.3, -7.2);
    jet.add(tailFin);
    for (const ex of [-4.2, 4.2]) {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.8, 12), darkMetalMat);
      eng.rotation.x = Math.PI / 2;
      eng.position.set(ex, -1.0, 0.6);
      jet.add(eng);
    }
    group.add(jet);
    boxColliders.push({ id: 'parked-airliner', minX: 103, maxX: 121, minZ: -66, maxZ: -46 });

    // Central Railway Station & Elevated Viaduct carrying Animated Express Bullet Train (z = 56)
    const viaduct = new THREE.Mesh(new THREE.BoxGeometry(260, 0.9, 5.2), darkMetalMat);
    viaduct.position.set(0, 6.2, 56);
    group.add(viaduct);
    for (let px = -110; px <= 110; px += 22) {
      if (Math.abs(px - 24) < 8 || Math.abs(px + 24) < 8) continue;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 1.4), chromeMat);
      pillar.position.set(px, 3.1, 56);
      group.add(pillar);
    }
    // Vaulted Station Canopy at (0, 56)
    const stationCanopy = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 24, 16, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({
        color: '#93C5FD',
        roughness: 0.2,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    stationCanopy.rotation.z = Math.PI / 2;
    stationCanopy.position.set(0, 6.4, 56);
    group.add(stationCanopy);

    // Animated Elevated Express Bullet Train (3 coupled sleek cars)
    const expressTrain = new THREE.Group();
    expressTrain.position.set(-80, 7.7, 56);
    for (let c = -1; c <= 1; c++) {
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(8.8, 2.2, 2.6),
        new THREE.MeshPhysicalMaterial({ color: '#F8FAFC', roughness: 0.2, metalness: 0.45 })
      );
      car.position.x = c * 9.4;
      expressTrain.add(car);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.38, 2.66), archAccentMat);
      stripe.position.set(c * 9.4, 0.1, 0);
      expressTrain.add(stripe);
    }
    group.add(expressTrain);

    // Canal Bridges (Road Bridge at z=-24 + Skyline Pedestrian Arch Bridge at z=26)
    const bridgeCx = canalCenterX(26);
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(21, 0.4, 8.2), sidewalkMat);
    bridgeDeck.position.set(bridgeCx, 1.35, 26);
    bridgeDeck.receiveShadow = true;
    group.add(bridgeDeck);
    for (const bz of [22.2, 29.8]) {
      const bridgeArch = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.34, 10, 28, Math.PI), chromeMat);
      bridgeArch.position.set(bridgeCx, 0.8, bz);
      group.add(bridgeArch);
    }

    // Urban Fishing Pier on East Canal Bank (56, 14)
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 0.32, 3.2),
      new THREE.MeshStandardMaterial({ color: '#8C5B35', roughness: 0.78 })
    );
    pier.position.set(57.5, 0.25, 14);
    group.add(pier);
    interactables.push({
      id: 'city-canal-fishing',
      title: 'Skyline Canal Fishing Pier',
      subtitle: 'Urban Fishing Activity',
      actionLabel: 'Cast Fishing Line',
      kind: 'fish',
      x: 56.5,
      y: 1.0,
      z: 14,
      radius: 3.6,
      bodyText: 'Cast a line into the shimmering Zynora Canal to catch Chrome Perch, Striped Bass, or a rare Neon Koi.',
    });

    // ------------------------------------------------------------------------
    // 6. LIVING AI ROAD TRAFFIC, TRAFFIC SIGNALS, STREETLIGHTS & PARK TREES
    // ------------------------------------------------------------------------
    onProgress?.('Spawning live traffic, streetlights & city residents...', 84);

    // Synchronized Traffic Signals at all 4 Downtown Intersections
    const ewRedMats: THREE.MeshBasicMaterial[] = [];
    const ewGreenMats: THREE.MeshBasicMaterial[] = [];
    const sigCoords: [number, number][] = [
      [-17.5, -17.5],
      [17.5, -17.5],
      [-17.5, 19.5],
      [17.5, 19.5],
    ];
    for (const [sx, sz] of sigCoords) {
      const sg = new THREE.Group();
      sg.position.set(sx, 0, sz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8), darkMetalMat);
      pole.position.y = 2.7;
      sg.add(pole);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.3, 0.44), darkMetalMat);
      box.position.set(0, 4.7, 0);
      sg.add(box);
      const rMat = new THREE.MeshBasicMaterial({ color: '#EF4444' });
      const gMat = new THREE.MeshBasicMaterial({ color: '#22C55E' });
      ewRedMats.push(rMat);
      ewGreenMats.push(gMat);
      const rLens = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), rMat);
      rLens.position.set(0, 5.0, 0.23);
      sg.add(rLens);
      const gLens = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), gMat);
      gLens.position.set(0, 4.4, 0.23);
      sg.add(gLens);
      group.add(sg);
    }

    // Zebra Pedestrian Crosswalks at all 4 Downtown Signal Intersections
    const crosswalkMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.72 });
    const cwCenters: [number, number][] = [
      [-24, -24],
      [24, -24],
      [-24, 26],
      [24, 26],
    ];
    for (const [cx, cz] of cwCenters) {
      for (let st = -3; st <= 3; st++) {
        const stripeNS = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.03, 2.4), crosswalkMat);
        stripeNS.position.set(cx + st * 1.35, 0.06, cz + 6.4);
        const stripeEW = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.03, 0.65), crosswalkMat);
        stripeEW.position.set(cx - 6.4, 0.06, cz + st * 1.35);
        group.add(stripeNS, stripeEW);
      }
    }

    // 12 Live Multi-Class AI Traffic Vehicles (Cars, Taxis, Motorcycles, Buses & Cargo Trucks)
    // Obeys red/green signals AND yields smoothly to players and vehicles ahead!
    const trafficLanes: CityTrafficLaneSpec[] = [
      { axis: 'x', fixedCoord: -26.4, dir: 1, minRange: -115, maxRange: 115, speed: 12.5, stopLines: [-33, 15], colorHex: '#38BDF8', vehicleType: 'sports-car', startCoord: -70 },
      { axis: 'x', fixedCoord: -26.4, dir: 1, minRange: -115, maxRange: 115, speed: 14.5, stopLines: [-33, 15], colorHex: '#FACC15', vehicleType: 'motorcycle', startCoord: 12 },
      { axis: 'x', fixedCoord: -21.6, dir: -1, minRange: -115, maxRange: 115, speed: 10.2, stopLines: [33, -15], colorHex: '#F8FAFC', vehicleType: 'transit-bus', startCoord: 45 },
      { axis: 'x', fixedCoord: -21.6, dir: -1, minRange: -115, maxRange: 115, speed: 9.2, stopLines: [33, -15], colorHex: '#F97316', vehicleType: 'cargo-truck', startCoord: -40 },
      { axis: 'x', fixedCoord: 23.6, dir: 1, minRange: -115, maxRange: 115, speed: 11.8, stopLines: [-33, 15], colorHex: '#F43F5E', vehicleType: 'sports-car', startCoord: -42 },
      { axis: 'x', fixedCoord: 23.6, dir: 1, minRange: -115, maxRange: 115, speed: 10.8, stopLines: [-33, 15], colorHex: '#FACC15', vehicleType: 'suv', startCoord: 42 },
      { axis: 'x', fixedCoord: 28.4, dir: -1, minRange: -115, maxRange: 115, speed: 9.8, stopLines: [33, -15], colorHex: '#F59E0B', vehicleType: 'transit-bus', startCoord: 78 },
      { axis: 'z', fixedCoord: -26.4, dir: 1, minRange: -110, maxRange: 110, speed: 12.0, stopLines: [-33, 17], colorHex: '#10B981', vehicleType: 'suv', startCoord: -68 },
      { axis: 'z', fixedCoord: -21.6, dir: -1, minRange: -110, maxRange: 110, speed: 13.6, stopLines: [35, -15], colorHex: '#A78BFA', vehicleType: 'motorcycle', startCoord: 48 },
      { axis: 'z', fixedCoord: 21.6, dir: 1, minRange: -110, maxRange: 110, speed: 11.2, stopLines: [-33, 17], colorHex: '#FACC15', vehicleType: 'sports-car', startCoord: -12 },
      { axis: 'z', fixedCoord: 26.4, dir: -1, minRange: -110, maxRange: 110, speed: 12.4, stopLines: [35, -15], colorHex: '#E2E8F0', vehicleType: 'sports-car', startCoord: 66 },
      { axis: 'z', fixedCoord: 26.4, dir: -1, minRange: -110, maxRange: 110, speed: 8.8, stopLines: [35, -15], colorHex: '#0EA5E9', vehicleType: 'cargo-truck', startCoord: -42 },
    ];
    const trafficSys = createCityTrafficSystem(trafficLanes, castShadow);
    group.add(trafficSys.group);

    // Streetlights along Boulevards & Plaza
    const lampCoords: [number, number, number][] = [
      [-17, 10, 0],
      [17, 10, Math.PI],
      [-17, -14, 0],
      [17, -14, Math.PI],
      [34, -18, Math.PI / 2],
      [-34, -18, Math.PI / 2],
      [-48, -36, 0],
      [36, 33, -Math.PI / 2],
      [-36, 36, -Math.PI / 2],
      [75, -20, Math.PI],
    ];
    for (const [lx, lz, rotY] of lampCoords) {
      const lamp = buildStreetLamp(5.0, '#263042', '#FFE8A3', castShadow);
      lamp.group.position.set(lx, sampleCityGround(lx, lz), lz);
      lamp.group.rotation.y = rotY;
      nightEmissiveMats.push(lamp.bulbMat);
      group.add(lamp.group);
    }

    // Instanced Urban Trees (Midtown Park, Boulevards & Westridge — Single Draw Call Per Species!)
    const treeSpots: [number, number, boolean][] = [
      [-44, -38, false],
      [-50, -34, true],
      [-62, -38, false],
      [-68, -48, true],
      [-64, -62, false],
      [-48, -60, true],
      [-40, -48, false],
      [-13, 8, true],
      [13, 8, true],
      [32, 16, false],
      [32, 34, false],
      [-60, 8, false],
      [-82, 26, true],
      [-62, 46, false],
      [-28, 62, true],
      [14, 42, false],
      [-14, 42, true],
      [74, 40, false],
    ];
    const rand = createSeededRandom(3031);
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 2.8, 8);
    const crownGeo = new THREE.DodecahedronGeometry(1.9, 1);
    const trunkInst = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: '#6E4C32', roughness: 0.86 }),
      treeSpots.length
    );
    const greenSpots = treeSpots.filter((t) => !t[2]);
    const cherrySpots = treeSpots.filter((t) => t[2]);
    const greenInst = new THREE.InstancedMesh(
      crownGeo,
      new THREE.MeshStandardMaterial({ color: '#2F855A', roughness: 0.78 }),
      greenSpots.length
    );
    const cherryInst = new THREE.InstancedMesh(
      crownGeo,
      new THREE.MeshStandardMaterial({ color: '#F472B6', roughness: 0.72 }),
      cherrySpots.length
    );
    trunkInst.castShadow = castShadow;
    greenInst.castShadow = castShadow;
    cherryInst.castShadow = castShadow;

    const dummy = new THREE.Object3D();
    let gIdx = 0;
    let cIdx = 0;
    treeSpots.forEach(([tx, tz, isCherry], idx) => {
      const ty = sampleCityGround(tx, tz);
      const s = 0.88 + rand() * 0.36;
      dummy.position.set(tx, ty + 1.4 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tx, ty + 3.4 * s, tz);
      dummy.updateMatrix();
      if (isCherry) {
        cherryInst.setMatrixAt(cIdx++, dummy.matrix);
      } else {
        greenInst.setMatrixAt(gIdx++, dummy.matrix);
      }
      circleColliders.push({ id: `city-tree-${idx}`, x: tx, z: tz, radius: 0.65 });
    });
    group.add(trunkInst, greenInst, cherryInst);

    // Interactive Plaza & Park Benches
    const benchSpecs: [string, number, number, number, string][] = [
      ['city-bench-plaza', -9.5, 9.5, 0.6, 'Aurora Plaza Fountain Bench'],
      ['city-bench-park', -50, -44, -0.8, 'Emerald Midtown Park Bench'],
      ['city-bench-ferris', -32, 82, 2.2, 'Amusement Park Midway Bench'],
    ];
    for (const [id, bx, bz, rotY, label] of benchSpecs) {
      const b = buildInteractiveBench('#9A633C', '#1E293B', castShadow);
      const by = sampleCityGround(bx, bz);
      b.position.set(bx, by, bz);
      b.rotation.y = rotY;
      group.add(b);
      interactables.push({
        id,
        title: label,
        subtitle: 'Zynora City Seating',
        actionLabel: 'Sit on Bench',
        kind: 'bench',
        x: bx,
        y: by + 0.5,
        z: bz,
        radius: 3.0,
        targetPosition: { x: bx, z: bz, yaw: rotY },
        bodyText: 'Relax and watch city pedestrians, traffic, and the express train glide past.',
      });
    }

    // ------------------------------------------------------------------------
    // 7. 14 LIVING CITIZENS WITH ROLE STATE MACHINES, DAY/NIGHT SCHEDULES & BIRDS
    // ------------------------------------------------------------------------
    const npcs: LivingNpcEntity[] = [
      buildLivingNpc({
        id: 'npc-barista-elena',
        name: 'Elena',
        role: 'shopkeeper',
        skinHex: '#E8B896',
        outfitHex: '#0284C7',
        pantsHex: '#1E293B',
        hairHex: '#1F2937',
        accentHex: '#F59E0B',
        baseX: -38,
        baseY: 0.24,
        baseZ: 7.5,
        yaw: 0,
        defaultState: 'working',
        phase: 0.2,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-commuter-1',
        name: 'Marcus',
        role: 'citizen',
        skinHex: '#C6865B',
        outfitHex: '#7C3AED',
        pantsHex: '#0F172A',
        hairHex: '#2D1B12',
        baseX: 10,
        baseY: 0.16,
        baseZ: 12,
        waypoints: [
          [11, 14],
          [11, -15],
          [-12, -15],
          [-12, 14],
        ],
        nightSpot: [7, 8],
        phase: 1.1,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-tourist-aria',
        name: 'Aria',
        role: 'tourist',
        skinHex: '#F3D1BA',
        outfitHex: '#EC4899',
        pantsHex: '#334155',
        hairHex: '#B45309',
        accentHex: '#22D3EE',
        baseX: -12,
        baseY: 0.16,
        baseZ: -12,
        waypoints: [
          [-14, -14],
          [-14, 16],
          [14, 16],
          [14, -14],
        ],
        nightSpot: [-8, 12],
        phase: 3.4,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-galleria-shopper',
        name: 'Sora',
        role: 'tourist',
        skinHex: '#D9A077',
        outfitHex: '#F59E0B',
        pantsHex: '#1E293B',
        hairHex: '#111827',
        baseX: 46,
        baseY: 0.24,
        baseZ: -44,
        patrolRadius: 3.8,
        phase: 2.1,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-park-jogger',
        name: 'Devon',
        role: 'citizen',
        skinHex: '#8D5524',
        outfitHex: '#10B981',
        pantsHex: '#1E293B',
        hairHex: '#111827',
        baseX: -52,
        baseY: 0,
        baseZ: -42,
        waypoints: [
          [-44, -40],
          [-54, -36],
          [-64, -46],
          [-52, -56],
        ],
        nightSpot: [-36, 19],
        walkSpeed: 2.6,
        phase: 0.8,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-midway-guest',
        name: 'Chloe',
        role: 'tourist',
        skinHex: '#F1C7A8',
        outfitHex: '#E11D48',
        pantsHex: '#0F172A',
        hairHex: '#3B2314',
        baseX: -42,
        baseY: 0,
        baseZ: 66,
        waypoints: [
          [-34, 58],
          [-48, 60],
          [-48, 78],
          [-34, 78],
        ],
        phase: 4.0,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-skyport-worker',
        name: 'Kenji',
        role: 'worker',
        skinHex: '#C6865B',
        outfitHex: '#F97316',
        pantsHex: '#1E293B',
        hairHex: '#111827',
        hatHex: '#FACC15',
        baseX: 98,
        baseY: 0,
        baseZ: -48,
        patrolRadius: 4.0,
        phase: 1.9,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-race-marshall',
        name: 'Liam',
        role: 'worker',
        skinHex: '#E8B896',
        outfitHex: '#0EA5E9',
        pantsHex: '#0F172A',
        hairHex: '#1F2937',
        hatHex: '#EF4444',
        baseX: 29,
        baseY: 0,
        baseZ: 36,
        yaw: -0.6,
        defaultState: 'working',
        phase: 2.6,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-museum-curator',
        name: 'Dr. Helena',
        role: 'shopkeeper',
        skinHex: '#E9C2A6',
        outfitHex: '#1E3A8A',
        pantsHex: '#0F172A',
        hairHex: '#4B5563',
        accentHex: '#22D3EE',
        baseX: 43,
        baseY: 0.24,
        baseZ: 4,
        yaw: -1.4,
        defaultState: 'working',
        phase: 1.4,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-fashion-stylist',
        name: 'Camille',
        role: 'shopkeeper',
        skinHex: '#C48A62',
        outfitHex: '#DB2777',
        pantsHex: '#111827',
        hairHex: '#1F2937',
        accentHex: '#F472B6',
        baseX: 43,
        baseY: 0.24,
        baseZ: -10,
        yaw: -1.5,
        defaultState: 'working',
        phase: 0.9,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-plaza-guard',
        name: 'Officer Vance',
        role: 'guard',
        skinHex: '#D19A72',
        outfitHex: '#1E293B',
        pantsHex: '#0F172A',
        hairHex: '#111827',
        hatHex: '#1E3A8A',
        accentHex: '#38BDF8',
        baseX: -8,
        baseY: 0.16,
        baseZ: 15,
        yaw: 0.2,
        defaultState: 'working',
        phase: 3.1,
        castShadow,
      }),
      buildLivingNpc({
        id: 'npc-cafe-patron',
        name: 'Nadia',
        role: 'citizen',
        skinHex: '#F0C7AC',
        outfitHex: '#14B8A6',
        pantsHex: '#334155',
        hairHex: '#3B2314',
        baseX: -41.2,
        baseY: 0.24,
        baseZ: 11.4,
        yaw: 0.2,
        defaultState: 'sitting',
        phase: 2.2,
        castShadow,
      }),
    ];
    for (const n of npcs) group.add(n.root);

    // Soaring city skyline birds gliding over Downtown Plaza & Park
    const cityBirds: AnimatedAnimalEntity[] = [
      buildFarmOrWildAnimal('bird', 0, 26, -12, 24, 0.3, false),
      buildFarmOrWildAnimal('bird', -46, 22, -40, 18, 2.2, false),
      buildFarmOrWildAnimal('bird', 40, 24, 14, 20, 4.1, false),
    ];
    for (const b of cityBirds) group.add(b.root);

    // Physical Region Portals (Central Valley & Coralhaven Island)
    const valleyPortal = buildRegionPortalGate('#22D3EE', '#334155', castShadow);
    valleyPortal.group.position.set(0, 0, 118);
    group.add(valleyPortal.group);

    const islandPortal = buildRegionPortalGate('#06B6D4', '#334155', castShadow);
    islandPortal.group.position.set(118, 0, 26);
    islandPortal.group.rotation.y = Math.PI / 2;
    group.add(islandPortal.group);

    const sign = buildSignpost('#38BDF8', castShadow);
    sign.position.set(8.5, 0.15, 16);
    sign.rotation.y = -0.35;
    group.add(sign);

    // ------------------------------------------------------------------------
    // 8. CONTEXTUAL CITY INTERACTABLES (RACE, NPCS, SHOPS, PORTALS)
    // ------------------------------------------------------------------------
    interactables.push(
      {
        id: 'city-race-start',
        title: 'Zynora Grand Boulevard Circuit',
        subtitle: 'Timed Street Race · 7 Checkpoints',
        actionLabel: 'Start Street Circuit Race',
        kind: 'race',
        raceCourseId: 'race-city-grand-circuit',
        x: 29,
        y: 1.2,
        z: 36,
        radius: 4.5,
        bodyText: 'Hop into the Zynora GT Apex Coupe right beside you (or sprint on foot) and race through 7 illuminated boulevard checkpoints!',
      },
      {
        id: 'city-barista-npc',
        title: 'Café Lumière Espresso & Bistro',
        subtitle: 'Interactive Dining · Head Barista Elena',
        actionLabel: 'Order Artisan Latte & Pastry',
        kind: 'dine',
        xpReward: 35,
        x: -38,
        y: 1.3,
        z: 7.5,
        radius: 4.0,
        bodyText:
          'You ordered a signature Sunstone Espresso and Warm Croissant from Head Barista Elena! Refreshed and ready to explore Zynora Metropolis.',
        details: [
          'Tip: Ride the Aurora Spire glass elevator up to the 44m Rooftop Sky-Garden.',
          'New: Visit the enterable Zynora Museum of Discovery & Horizon Fashion Boutique on East Avenue.',
          'Entertainment District: Board the rotating Aurora Ferris Wheel or visit Lumière Cinema.',
        ],
      },
      {
        id: 'city-museum-exhibit',
        title: 'Zynora Museum Artifact Rotunda',
        subtitle: 'Interactive Cultural Exhibit · Dr. Helena',
        actionLabel: 'Tour Museum Exhibits (+45 XP)',
        kind: 'museum',
        xpReward: 45,
        x: 42,
        y: 1.3,
        z: 6,
        radius: 4.6,
        locationId: 'city-museum-discovery',
        bodyText:
          'Curator Dr. Helena guides you through the four luminous Zynora Regional Relics: the Sapphire Coral Core, Emerald Redwood Heart, Harvest Sun Dial, and Aethelgard Prism.',
        details: [
          'Artifact 1: Sapphire Coral Core — recovered from Coralhaven’s volcanic sea cave.',
          'Artifact 2: Aethelgard Starlight Prism — resonates with the floating observatory.',
          'Artifact 3: Sunstone Compass — oldest relic from Central Valley.',
        ],
      },
      {
        id: 'city-fashion-boutique-shop',
        title: 'Horizon Fashion Boutique',
        subtitle: 'Enterable Couture & Streetwear Store',
        actionLabel: 'Browse New Season Outfits',
        kind: 'shop',
        xpReward: 30,
        x: 42,
        y: 1.3,
        z: -10,
        radius: 4.2,
        bodyText:
          'Stylist Camille welcomes you to Horizon Fashion Boutique! Try on custom jackets, streetwear, and legendary outfits anytime in Avatar Studio.',
        details: [
          'Collection: Zynora Cyber Streetwear & Lumière Evening Wear',
          'Customize hair, accessories, outfits, and Legendary Skins via the Avatar Studio HUD button.',
        ],
      },
      {
        id: 'city-ferris-ride',
        title: 'Aurora Giant Ferris Wheel',
        subtitle: 'Amusement Park Attraction',
        actionLabel: 'Ride the Ferris Wheel (+40 XP)',
        kind: 'ride',
        xpReward: 40,
        x: -36,
        y: 1.4,
        z: 76,
        radius: 5.5,
        locationId: 'city-entertainment-park',
        bodyText:
          'You rode a panoramic glass gondola atop the illuminated Aurora Ferris Wheel, taking in sweeping 360° views of Grand Arena Stadium, Downtown skyscrapers, and the East Canal!',
        details: [
          'Attraction Completed · Amusement Midway Stamp earned!',
          'Try Photo Mode (C) at Sunset or Night for glowing skyline photography.',
        ],
      },
      {
        id: 'city-galleria-shop',
        title: 'Zynora Galleria Boutique Atrium',
        subtitle: 'Shopping District Directory',
        actionLabel: 'Browse Galleria Shops',
        kind: 'shop',
        x: 46,
        y: 1.2,
        z: -44,
        radius: 4.8,
        locationId: 'city-galleria',
        bodyText:
          'Welcome inside the Zynora Galleria Mall! Browse Horizon Streetwear, Prism Electronics, and Creator Boutiques — all character outfits unlock freely in Avatar Studio.',
        details: [
          'Boutique 1: Horizon Streetwear & Urban Jackets',
          'Boutique 2: Prism Tech & Cyber Accessories',
          'Boutique 3: Lumière Espresso Kiosk',
        ],
      },
      {
        id: 'city-wayfinder-sign',
        title: 'Zynora City 6-District Directory',
        subtitle: 'Metropolitan Wayfinder',
        actionLabel: 'Read City Directory',
        kind: 'read-sign',
        x: 8.5,
        y: 1.4,
        z: 16,
        radius: 3.4,
        bodyText: 'Welcome to Zynora City — six interconnected districts with drivable roads, enterable buildings, and live transit.',
        details: [
          'Downtown (North): Aurora Spire (44m Rooftop Elevator) & Solstice Hotel',
          'Shopping (East/West): Enterable Galleria Mall & Café Lumière',
          'Residential (West): Enterable Westridge Glass Villa & Midtown Park',
          'Entertainment (South-West): Stadium, Cinema & Rotating Ferris Wheel',
          'Industrial (South-East): Cargo Yard, Warehouses & Steel Supply',
          'Transport (North-East & South): Skyport Airport, Express Train & Garage',
        ],
      },
      {
        id: 'city-portal-valley',
        title: 'Central Valley Expressway Gate',
        subtitle: 'Connected World Region',
        actionLabel: 'Travel to Zynora Central Valley',
        kind: 'region-portal',
        x: 0,
        y: 1.8,
        z: 116,
        radius: 5.2,
        targetRegionId: 'central-valley',
        bodyText: 'Return to Zynora Central Valley.',
      },
      {
        id: 'city-portal-island',
        title: 'Coralhaven Ferry Terminal',
        subtitle: 'Connected World Region',
        actionLabel: 'Sail to Coralhaven Island Paradise',
        kind: 'region-portal',
        x: 116,
        y: 1.8,
        z: 26,
        radius: 5.2,
        targetRegionId: 'island-paradise',
        bodyText: 'Sail directly to Coralhaven Island Paradise.',
      }
    );

    const sampleHeight = (x: number, z: number, currentY?: number): number => {
      let h = sampleCityGround(x, z);

      // Pedestrian Arch Bridge across East Canal at z in [21.5, 30.5]
      const bcx = canalCenterX(26);
      if (z >= 21.5 && z <= 30.5 && Math.abs(x - bcx) <= 10.8) {
        const u = (x - bcx) / 10.8;
        h = Math.max(h, 0.35 + Math.cos(u * Math.PI * 0.5) * 1.85);
      }

      // Northern Road Bridge across East Canal at z in [-30, -18]
      const ncx = canalCenterX(-24);
      if (z >= -30 && z <= -18 && Math.abs(x - ncx) <= 10.8) {
        h = Math.max(h, 0.14);
      }

      // Southern Industrial Bridge across East Canal at z in [68, 80]
      const scx = canalCenterX(74);
      if (z >= 68 && z <= 80 && Math.abs(x - scx) <= 10.8) {
        h = Math.max(h, 0.14);
      }

      // Fishing pier deck
      if (x >= 54 && x <= 61 && z >= 12.2 && z <= 15.8) {
        h = Math.max(h, 0.42);
      }

      // Enterable building floors & elevated rooftop observation decks
      for (let i = 0; i < enterables.length; i++) {
        const eh = enterables[i].sampleFloorHeight(x, z, currentY);
        if (eh !== null) h = Math.max(h, eh);
      }

      return h;
    };

    const isBlockedWater = (x: number, z: number): boolean => {
      const bcx = canalCenterX(26);
      if (z >= 21.5 && z <= 30.5 && Math.abs(x - bcx) <= 10.8) return false;
      const ncx = canalCenterX(-24);
      if (z >= -30 && z <= -18 && Math.abs(x - ncx) <= 10.8) return false;
      const scx = canalCenterX(74);
      if (z >= 68 && z <= 80 && Math.abs(x - scx) <= 10.8) return false;
      if (x >= 54 && x <= 61 && z >= 12.2 && z <= 15.8) return false;
      return sampleCityGround(x, z) < -0.55;
    };

    const isInsideInterior = (x: number, z: number): boolean => {
      for (let i = 0; i < enterables.length; i++) {
        if (enterables[i].containsPoint(x, z)) return true;
      }
      return false;
    };

    onProgress?.('Finalizing Zynora City skyline, traffic & transit...', 96);

    return {
      id: 'modern-city',
      group,
      interactables,
      locations: MODERN_CITY_LOCATIONS,
      circleColliders,
      boxColliders,
      vehicleSpawns: CITY_VEHICLE_SPAWNS,
      raceCourses: CITY_RACE_COURSES,
      sampleHeight,
      isBlockedWater,
      isInsideInterior,
      defaultTrailName: 'Zynora City Boulevard',
      update(dt, elapsed, playerPos, isNight) {
        // 1. Kinetic Fountain, Rotating Ferris Wheel, Airport Radar & Express Bullet Train
        fountainJet.scale.y = 0.88 + Math.sin(elapsed * 4.5) * 0.14;
        fountainJet.rotation.y = elapsed * 0.8;
        ferrisWheel.rotation.z = elapsed * 0.22;
        atcRadar.rotation.y = elapsed * 1.4;

        expressTrain.position.x += 28 * dt;
        if (expressTrain.position.x > 135) expressTrain.position.x = -135;

        // 2. Synchronized Traffic Signals (6.5s E-W Green / N-S Red cycles) + Live AI Traffic with Player Yielding!
        const isEwGreen = Math.floor(elapsed / 6.5) % 2 === 0;
        for (let i = 0; i < ewRedMats.length; i++) {
          ewRedMats[i].color.set(isEwGreen ? '#451212' : '#EF4444');
          ewGreenMats[i].color.set(isEwGreen ? '#22C55E' : '#123820');
        }
        trafficSys.update(dt, isEwGreen, isNight, playerPos);

        // 3. Night Emissive Boost for Skyline, Interiors & Streetlamps
        const glow = isNight ? 1.65 : 0.42;
        for (let i = 0; i < nightEmissiveMats.length; i++) {
          nightEmissiveMats[i].emissiveIntensity = glow;
        }

        // 4. Spin Portal Rings
        valleyPortal.portalRing.rotation.z = elapsed * 0.65;
        islandPortal.portalRing.rotation.z = -elapsed * 0.65;

        // 5. Living Citizens with Role State Machines + City Birds
        updateLivingNpcList(npcs, elapsed, sampleHeight, playerPos, isNight);
        updateAnimatedAnimals(cityBirds, elapsed, sampleHeight);
      },
      dispose() {
        disposeSceneSubtree(group);
      },
    };
  },
};
