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
  buildWorldNpc,
  createOrganicGroundTexture,
  createPlankTexture,
  createSeededRandom,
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
// CORALHAVEN ISLAND PARADISE — TROPICAL ARCHIPELAGO (6 LOCATIONS)
// ============================================================================

export const ISLAND_PARADISE_LOCATIONS: RegionLocationMarker[] = [
  {
    id: 'island-palm-beach',
    name: 'Coralhaven Palm Beach',
    subtitle: 'Sun-Drenched Golden Cove',
    description:
      'Swaying coconut palms, striped beach umbrellas, tiki torches, and crystal-clear shallows teeming with colorful reef fish.',
    x: 0,
    z: 14,
    discoverRadius: 20,
    spawnX: 0,
    spawnZ: 18,
    xpReward: 40,
    category: 'nature',
  },
  {
    id: 'island-overwater-resort',
    name: 'Turquoise Overwater Resort',
    subtitle: 'Boardwalk Villas & Enterable Lagoon Suite',
    description:
      'Stroll along sunlit timber boardwalks floating above the coral lagoon and step inside the open-air Lagoon Resort Suite.',
    x: 42,
    z: 18,
    discoverRadius: 18,
    spawnX: 28,
    spawnZ: 18,
    xpReward: 60,
    category: 'settlement',
  },
  {
    id: 'island-marina-village',
    name: 'Seabreeze Coastal Village & Marina',
    subtitle: 'Colorful Cottages, Docks & Moored Sailboats',
    description:
      'Pastel seaside huts, tropical fruit market stalls, and a timber harbor pier lined with bobbing white-sailed boats.',
    x: -36,
    z: 16,
    discoverRadius: 20,
    spawnX: -24,
    spawnZ: 16,
    xpReward: 55,
    category: 'settlement',
  },
  {
    id: 'island-suncrest-lighthouse',
    name: 'Suncrest Cliff Lighthouse',
    subtitle: 'Rotating Beacon & Scenic Ocean Overlook',
    description:
      'A striped coastal lighthouse perched atop the volcanic jungle headland with panoramic views of the archipelago and sweeping light beam.',
    x: -10,
    z: -42,
    discoverRadius: 18,
    spawnX: -6,
    spawnZ: -28,
    xpReward: 65,
    category: 'landmark',
  },
  {
    id: 'island-coral-reef',
    name: 'Prism Underwater Coral Garden',
    subtitle: 'Crystal Lagoon & Swimming Tropical Fish',
    description:
      'Peer straight through the clear turquoise lagoon water from the boardwalk to watch vibrant coral gardens and schools of reef fish.',
    x: 24,
    z: 36,
    discoverRadius: 16,
    spawnX: 22,
    spawnZ: 24,
    hidden: true,
    xpReward: 80,
    category: 'hidden',
  },
  {
    id: 'island-smuggler-cave',
    name: 'Tidepool Sea Cave',
    subtitle: 'Hidden Volcanic Sea Grotto',
    description:
      'A secluded volcanic rock cavern tucked into the northeast headland where turquoise tide-pools illuminate ancient navigator markings.',
    x: 34,
    z: -34,
    discoverRadius: 15,
    spawnX: 22,
    spawnZ: -26,
    hidden: true,
    xpReward: 85,
    category: 'hidden',
  },
];

// ============================================================================
// ISLAND TOPOGRAPHY, BOARDWALKS & LAGOON DEPTH SAMPLING
// ============================================================================

function sampleIslandGround(x: number, z: number): number {
  const r = Math.hypot(x * 0.92, z * 1.05);

  // Main tropical island dome peaking gently in the lush north-central jungle
  let h = -2.4;
  const islandMask = 1 - smoothstep(34, 62, r);
  h += islandMask * 4.2;

  // Volcanic Lighthouse Headland (North around -10, -40)
  const headland = (1 - smoothstep(10, 30, Math.hypot(x + 10, z + 40))) * 7.8;
  h += headland;

  // Northeast Sea Cave Cliff (around 36, -34)
  const cliff = (1 - smoothstep(9, 24, Math.hypot(x - 36, z + 34))) * 6.4;
  h += cliff;

  // Gentle sandy crescent beach flattening on south shore
  const beachDist = Math.hypot(x, z - 16);
  const beachFlat = 1 - smoothstep(12, 24, beachDist);
  h = h * (1 - beachFlat * 0.65) + 1.15 * (beachFlat * 0.65);

  // Outer coral reef sandbar islands in distant ocean
  const islet1 = (1 - smoothstep(6, 18, Math.hypot(x - 74, z + 26))) * 4.5;
  const islet2 = (1 - smoothstep(6, 18, Math.hypot(x + 76, z - 28))) * 4.2;
  h += islet1 + islet2;

  return h;
}

export function sampleIslandParadiseHeight(x: number, z: number): number {
  let h = sampleIslandGround(x, z);

  // Eastern Overwater Resort Boardwalk (x in [16, 52], z in [15.5, 20.5]) + Bungalow Deck (x in [36, 50], z in [11, 25])
  if (x >= 16 && x <= 52 && z >= 15.2 && z <= 20.8) {
    h = Math.max(h, 0.92);
  }
  if (x >= 36 && x <= 50 && z >= 10.5 && z <= 25.5) {
    h = Math.max(h, 0.96);
  }
  // Coral Viewing Spur Pier (x in [20, 26], z in [20, 38])
  if (x >= 20 && x <= 26 && z >= 20 && z <= 38) {
    h = Math.max(h, 0.92);
  }

  // Western Coastal Marina Boat Dock (x in [-64, -26], z in [13.5, 18.5])
  if (x >= -64 && x <= -26 && z >= 13.5 && z <= 18.8) {
    h = Math.max(h, 0.82);
  }

  // Southern Harbor Ferry Pier (x in [-4.5, 4.5], z in [24, 52])
  if (x >= -4.8 && x <= 4.8 && z >= 24 && z <= 52) {
    h = Math.max(h, 0.85);
  }

  return h;
}

function isBlockedOceanWater(x: number, z: number): boolean {
  // All timber piers, boardwalks, and resort decks are safely walkable over the turquoise lagoon
  if (x >= 16 && x <= 52 && z >= 15.2 && z <= 20.8) return false;
  if (x >= 36 && x <= 50 && z >= 10.5 && z <= 25.5) return false;
  if (x >= 20 && x <= 26 && z >= 20 && z <= 38) return false;
  if (x >= -64 && x <= -26 && z >= 13.5 && z <= 18.8) return false;
  if (x >= -4.8 && x <= 4.8 && z >= 24 && z <= 52) return false;
  return sampleIslandGround(x, z) < -0.22;
}

function isInsideResortSuite(x: number, z: number): boolean {
  return x >= 37.5 && x <= 48.5 && z >= 12.0 && z <= 24.0;
}

// ============================================================================
// REGION FACTORY
// ============================================================================

export const islandParadiseRegionFactory: WorldRegionFactory = {
  id: 'island-paradise',
  build({ isSoftwareGl, maxAnisotropy, onProgress }): LoadedRegionInstance {
    onProgress?.('Sculpting Coralhaven golden beaches & turquoise lagoon...', 22);
    const group = new THREE.Group();
    const circleColliders: WorldCircleCollider[] = [];
    const boxColliders: WorldBoxCollider[] = [];
    const interactables: WorldInteractable[] = [];
    const castShadow = !isSoftwareGl;

    // ------------------------------------------------------------------------
    // 1. TROPICAL ISLAND TERRAIN & TRANSLUCENT TURQUOISE OCEAN
    // ------------------------------------------------------------------------
    const sandTex = createOrganicGroundTexture('#F2DFB6', 16, 26, maxAnisotropy, 7373);
    const segs = isSoftwareGl ? 68 : 108;
    const geo = new THREE.PlaneGeometry(340, 340, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);

    const cDeepReef = new THREE.Color('#0E7490');
    const cShallowSand = new THREE.Color('#E8D3A2');
    const cGoldenBeach = new THREE.Color('#F5DFB0');
    const cJungle = new THREE.Color('#3D944F');
    const cVolcanicRock = new THREE.Color('#646B73');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = sampleIslandGround(vx, vz);
      pos.setY(i, vy);

      if (vy < -1.1) {
        tmp.copy(cDeepReef);
      } else if (vy < 0.25) {
        tmp.copy(cShallowSand);
      } else if (vy < 1.55) {
        tmp.copy(cGoldenBeach);
      } else if (vy < 5.2) {
        tmp.copy(cJungle);
      } else {
        tmp.copy(cVolcanicRock);
      }
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ map: sandTex, vertexColors: true, roughness: 0.88 })
    );
    terrain.receiveShadow = true;
    group.add(terrain);

    // Translucent Tropical Ocean Surface (so coral reefs & fish glow visibly underneath!)
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#06B6D4',
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.66,
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = 0.02;
    group.add(ocean);

    // ------------------------------------------------------------------------
    // 2. VISIBLE UNDERWATER CORAL REEF & ANIMATED TROPICAL FISH SCHOOLS
    // ------------------------------------------------------------------------
    const rand = createSeededRandom(5599);
    const coralPalette = ['#FB7185', '#F97316', '#A855F7', '#FACC15', '#2DD4BF'];
    for (let c = 0; c < (isSoftwareGl ? 24 : 40); c++) {
      const cx = 14 + rand() * 34;
      const cz = 22 + rand() * 24;
      const cy = sampleIslandGround(cx, cz);
      if (cy > -0.25) continue;
      const coral = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65 + rand() * 0.75, 0),
        new THREE.MeshStandardMaterial({
          color: coralPalette[c % coralPalette.length],
          roughness: 0.72,
        })
      );
      coral.position.set(cx, cy + 0.45, cz);
      group.add(coral);
    }

    const fishList: { mesh: THREE.Mesh; cx: number; cz: number; r: number; speed: number; phase: number }[] = [];
    const fishColors = ['#FACC15', '#FB923C', '#38BDF8', '#F472B6'];
    for (let f = 0; f < 14; f++) {
      const fish = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.62, 6),
        new THREE.MeshStandardMaterial({
          color: fishColors[f % fishColors.length],
          emissive: fishColors[f % fishColors.length],
          emissiveIntensity: 0.35,
        })
      );
      fish.rotation.x = Math.PI / 2;
      const cx = 24 + (f % 3) * 6;
      const cz = 29 + Math.floor(f / 3) * 2.5;
      fish.position.set(cx, -0.55, cz);
      group.add(fish);
      fishList.push({
        mesh: fish,
        cx,
        cz,
        r: 2.2 + (f % 4) * 0.9,
        speed: 0.9 + (f % 3) * 0.35,
        phase: f * 0.9,
      });
    }

    onProgress?.('Growing swaying palm trees, overwater resort & marina boats...', 52);

    // ------------------------------------------------------------------------
    // 3. SWAYING COCONUT PALM TREES & TROPICAL JUNGLE FOLIAGE
    // ------------------------------------------------------------------------
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#8C6239', roughness: 0.88 });
    const palmFrondMat = new THREE.MeshStandardMaterial({
      color: '#22A055',
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const palmCrowns: { crown: THREE.Group; phase: number }[] = [];

    const addPalmTree = (px: number, pz: number, sc: number, idx: number) => {
      const py = sampleIslandGround(px, pz);
      if (py < 0.35) return;
      const pg = new THREE.Group();
      pg.position.set(px, py - 0.1, pz);
      const lean = 0.12 + (idx % 3) * 0.05;
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry((0.28 - s * 0.03) * sc, (0.33 - s * 0.03) * sc, 1.3 * sc, 7),
          palmTrunkMat
        );
        seg.position.set(Math.sin(lean * s) * s * 0.25 * sc, (0.65 + s * 1.15) * sc, 0);
        seg.rotation.z = -lean * s * 0.45;
        seg.castShadow = castShadow;
        pg.add(seg);
      }
      const crown = new THREE.Group();
      crown.position.set(Math.sin(lean * 4.5) * 1.15 * sc, 6.2 * sc, 0);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.55 * sc, 0.08, 3.1 * sc), palmFrondMat);
        const a = (f / 6) * Math.PI * 2;
        frond.position.set(Math.sin(a) * 1.3 * sc, 0.15, Math.cos(a) * 1.3 * sc);
        frond.rotation.y = a;
        frond.rotation.x = 0.38;
        crown.add(frond);
      }
      pg.add(crown);
      pg.rotation.y = idx * 1.3;
      group.add(pg);
      palmCrowns.push({ crown, phase: idx * 0.7 });
      circleColliders.push({ id: `palm-${idx}`, x: px, z: pz, radius: 0.48 });
    };

    for (let i = 0; i < (isSoftwareGl ? 36 : 56); i++) {
      const a = rand() * Math.PI * 2;
      const d = 14 + rand() * 34;
      const px = Math.cos(a) * d;
      const pz = Math.sin(a) * d;
      if (Math.hypot(px, pz - 16) < 10) continue;
      if (Math.hypot(px + 34, pz - 14) < 12) continue;
      if (Math.hypot(px + 10, pz + 40) < 12) continue;
      addPalmTree(px, pz, 0.85 + rand() * 0.4, i);
    }

    // ------------------------------------------------------------------------
    // 4. OVERWATER RESORT BOARDWALKS, ENTERABLE LAGOON SUITE & MARINA BOATS
    // ------------------------------------------------------------------------
    const plankTex = createPlankTexture('#A87544', 5, maxAnisotropy);
    const deckMat = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.76 });
    const thatchMat = new THREE.MeshStandardMaterial({ color: '#D6B16A', roughness: 0.9 });
    const resortWallMat = new THREE.MeshStandardMaterial({ color: '#FFF7ED', roughness: 0.72 });

    // Timber Boardwalk Piers + Stilts
    const addBoardwalk = (cx: number, cz: number, w: number, d: number, y: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), deckMat);
      m.position.set(cx, y, cz);
      m.receiveShadow = true;
      group.add(m);
      const stiltMat = new THREE.MeshStandardMaterial({ color: '#5C3D24', roughness: 0.85 });
      for (const sx of [-w * 0.44, w * 0.44]) {
        for (const sz of [-d * 0.44, d * 0.44]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 7), stiltMat);
          post.position.set(cx + sx, y - 1.35, cz + sz);
          group.add(post);
        }
      }
    };

    addBoardwalk(34, 18, 36, 5.4, 0.82); // Resort main pier
    addBoardwalk(43, 18, 14, 15, 0.86); // Lagoon Resort Suite deck
    addBoardwalk(23, 29, 5.4, 18, 0.82); // Coral Reef viewing spur pier
    addBoardwalk(-45, 16, 38, 5.2, 0.72); // Marina boat dock
    addBoardwalk(0, 38, 9.2, 28, 0.75); // South Ferry Portal pier

    // Enterable Overwater Lagoon Resort Suite at (43, 0.96, 18)
    const suiteWalls: [number, number, number, number, number][] = [
      [43, 11.4, 11.4, 3.8, 0.35],
      [48.6, 18, 0.35, 3.8, 13.4],
      [43, 24.6, 11.4, 3.8, 0.35],
      [37.4, 13.4, 0.35, 3.8, 4.2],
      [37.4, 22.6, 0.35, 3.8, 4.2],
    ];
    suiteWalls.forEach(([wx, wz, ww, wh, wd], idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), resortWallMat);
      m.position.set(wx, 0.96 + wh * 0.5, wz);
      m.castShadow = castShadow;
      group.add(m);
      boxColliders.push({
        id: `suite-wall-${idx}`,
        minX: wx - ww * 0.5 - 0.15,
        maxX: wx + ww * 0.5 + 0.15,
        minZ: wz - wd * 0.5 - 0.15,
        maxZ: wz + wd * 0.5 + 0.15,
      });
    });
    const suiteRoof = new THREE.Mesh(new THREE.ConeGeometry(10.2, 3.6, 4), thatchMat);
    suiteRoof.rotation.y = Math.PI / 4;
    suiteRoof.position.set(43, 6.5, 18);
    group.add(suiteRoof);

    // Coastal Village Pastel Cottages (West Beach)
    const hutColors = ['#FDA4AF', '#67E8F9', '#FDE047'];
    [
      [-32, 4, 0.4],
      [-40, -6, 0.7],
      [-26, -8, 0.2],
    ].forEach(([hx, hz, rot], idx) => {
      const hy = sampleIslandGround(hx, hz);
      const hg = new THREE.Group();
      hg.position.set(hx, hy, hz);
      hg.rotation.y = rot;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 3.2, 5.2),
        new THREE.MeshStandardMaterial({ color: hutColors[idx], roughness: 0.74 })
      );
      body.position.y = 1.6;
      body.castShadow = castShadow;
      hg.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.4, 4), thatchMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 4.4;
      hg.add(roof);
      group.add(hg);
      circleColliders.push({ id: `coastal-hut-${idx}`, x: hx, z: hz, radius: 3.4 });
    });

    // Moored Sailboats gently bobbing beside Marina Dock
    const boats: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
    const sailMat = new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    for (const [bx, bz, hullHex, ph] of [
      [-48, 23.5, '#0284C7', 0.2],
      [-58, 9.5, '#F43F5E', 1.4],
      [-34, 24.5, '#F59E0B', 2.5],
    ] as [number, number, string, number][]) {
      const bg = new THREE.Group();
      bg.position.set(bx, 0.15, bz);
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.85, 6.2),
        new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.35 })
      );
      hull.position.y = 0.25;
      bg.add(hull);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.2, 8), deckMat);
      mast.position.y = 3.2;
      bg.add(mast);
      const sail = new THREE.Mesh(new THREE.ConeGeometry(2.1, 5.0, 3), sailMat);
      sail.position.set(0, 3.6, 0.4);
      bg.add(sail);
      group.add(bg);
      boats.push({ mesh: bg, baseY: 0.15, phase: ph });
    }

    onProgress?.('Raising Suncrest Lighthouse, sea cave & tiki torches...', 78);

    // ------------------------------------------------------------------------
    // 5. SUNCREST CLIFF LIGHTHOUSE, SMUGGLER SEA CAVE, TIKI TORCHES & PORTALS
    // ------------------------------------------------------------------------
    const lhY = sampleIslandGround(-10, -40);
    const lhWhite = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.55 });
    const lhRed = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.55 });
    for (let band = 0; band < 4; band++) {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2 - band * 0.22, 2.45 - band * 0.22, 3.4, 16),
        band % 2 === 0 ? lhWhite : lhRed
      );
      cyl.position.set(-10, lhY + 1.6 + band * 3.3, -40);
      cyl.castShadow = castShadow;
      group.add(cyl);
    }
    circleColliders.push({ id: 'suncrest-lighthouse', x: -10, z: -40, radius: 2.8 });
    const beaconPivot = new THREE.Group();
    beaconPivot.position.set(-10, lhY + 14.5, -40);
    const lanternCore = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 12, 10),
      new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#FACC15',
        emissiveIntensity: 1.8,
      })
    );
    const lightBeam = new THREE.Mesh(
      new THREE.ConeGeometry(5.5, 36, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#FEF08A',
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    lightBeam.rotation.z = Math.PI / 2;
    lightBeam.position.x = 18;
    beaconPivot.add(lanternCore, lightBeam);
    group.add(beaconPivot);

    // Smuggler's Sea Cave Arch (NE Headland around 34, -34)
    const caveRockMat = new THREE.MeshStandardMaterial({
      color: '#4B5563',
      roughness: 0.92,
      side: THREE.DoubleSide,
    });
    const seaCave = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 6.0, 12, 12, 1, true, 0, Math.PI),
      caveRockMat
    );
    seaCave.position.set(34, sampleIslandGround(34, -34), -34);
    seaCave.rotation.y = 0.6;
    group.add(seaCave);

    // Beach Umbrellas, Tiki Torches & Driftwood Bench
    const tikiFlames: THREE.Mesh[] = [];
    for (const [ux, uz, hex] of [
      [-6, 14, '#FB7185'],
      [7, 13, '#38BDF8'],
      [12, 10, '#FACC15'],
    ] as [number, number, string][]) {
      const uy = sampleIslandGround(ux, uz);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6), deckMat);
      p.position.set(ux, uy + 1.25, uz);
      group.add(p);
      const top = new THREE.Mesh(
        new THREE.ConeGeometry(2.1, 0.75, 10),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6 })
      );
      top.position.set(ux, uy + 2.55, uz);
      group.add(top);
    }

    for (const [tx, tz] of [
      [-4, 24],
      [4, 24],
      [18, 15.5],
      [18, 20.5],
      [-26, 13.5],
    ]) {
      const ty = sampleIslandParadiseHeight(tx, tz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), palmTrunkMat);
      pole.position.set(tx, ty + 1.1, tz);
      group.add(pole);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.55, 7),
        new THREE.MeshStandardMaterial({
          color: '#FDBA74',
          emissive: '#F97316',
          emissiveIntensity: 1.5,
        })
      );
      flame.position.set(tx, ty + 2.35, tz);
      group.add(flame);
      tikiFlames.push(flame);
    }

    const beachBench = buildInteractiveBench('#A87544', '#5C3D24', castShadow);
    beachBench.position.set(22, 0.92, 34.5);
    group.add(beachBench);

    // Island Host & Harbor Captain NPCs
    const npcs: AnimatedWorldNpc[] = [
      buildWorldNpc({
        skinHex: '#C6865B',
        outfitHex: '#06B6D4',
        pantsHex: '#FEF3C7',
        hairHex: '#18181B',
        hatHex: '#EAB308',
        baseX: -27,
        baseY: sampleIslandParadiseHeight(-27, 15.5),
        baseZ: 15.5,
        yaw: 1.3,
        phase: 0.3,
        castShadow,
      }),
      buildWorldNpc({
        skinHex: '#E8B896',
        outfitHex: '#FB7185',
        pantsHex: '#F8FAFC',
        hairHex: '#713F12',
        baseX: 33,
        baseY: 0.92,
        baseZ: 17.6,
        yaw: -1.4,
        phase: 1.9,
        castShadow,
      }),
    ];
    for (const n of npcs) group.add(n.root);

    // Harbor Ferry Portals back to Central Valley & Zynora City
    const valleyPortal = buildRegionPortalGate('#22D3EE', '#64748B', castShadow);
    valleyPortal.group.position.set(0, 0.85, 50);
    group.add(valleyPortal.group);

    const cityPortal = buildRegionPortalGate('#38BDF8', '#64748B', castShadow);
    cityPortal.group.position.set(-60, 0.82, 16);
    cityPortal.group.rotation.y = Math.PI / 2;
    group.add(cityPortal.group);

    const beachSign = buildSignpost('#06B6D4', castShadow);
    beachSign.position.set(4.5, sampleIslandGround(4.5, 19), 19);
    group.add(beachSign);

    interactables.push(
      {
        id: 'island-suite-enter',
        title: 'Lagoon Overwater Suite',
        subtitle: 'Coralhaven Resort Villa',
        actionLabel: 'Enter Resort Suite',
        kind: 'enter-interior',
        x: 35.8,
        y: 1.8,
        z: 18,
        radius: 3.4,
        targetPosition: { x: 41.2, z: 18, yaw: Math.PI / 2 },
        locationId: 'island-overwater-resort',
        bodyText: 'Step inside the breezy thatched-roof overwater bungalow.',
      },
      {
        id: 'island-suite-exit',
        title: 'Resort Suite Deck Door',
        subtitle: 'Lagoon Boardwalk',
        actionLabel: 'Step Out to Boardwalk',
        kind: 'exit-interior',
        x: 38.6,
        y: 1.8,
        z: 18,
        radius: 2.8,
        targetPosition: { x: 34.0, z: 18, yaw: -Math.PI / 2 },
        bodyText: 'Return outside onto the sunlit overwater boardwalk.',
      },
      {
        id: 'island-captain-npc',
        title: 'Captain Kai',
        subtitle: 'Coralhaven Marina Skipper',
        actionLabel: 'Talk to Captain Kai',
        kind: 'npc',
        x: -27,
        y: 2.0,
        z: 15.5,
        radius: 3.8,
        bodyText:
          '"Welcome to Coralhaven! Walk down the coral reef spur pier to watch our tropical fish, climb up to Suncrest Lighthouse for sunset, or board the dock portals back to Zynora City and Central Valley."',
      },
      {
        id: 'island-reef-bench',
        title: 'Coral Reef Viewing Bench',
        subtitle: 'Crystal Lagoon Pier',
        actionLabel: 'Sit & Watch Coral Reef',
        kind: 'bench',
        x: 22,
        y: 1.4,
        z: 34.5,
        radius: 3.2,
        targetPosition: { x: 22, z: 34.5, yaw: 0 },
        locationId: 'island-coral-reef',
        bodyText: 'Watch colorful schools of fish weave between the glowing coral reefs below.',
      },
      {
        id: 'island-cave-inspect',
        title: 'Tidepool Sea Cave Engraving',
        subtitle: 'Hidden Coastal Mystery',
        actionLabel: 'Inspect Sea Cave Relic',
        kind: 'mystery',
        x: 34,
        y: sampleIslandGround(34, -34) + 1.4,
        z: -34,
        radius: 4.5,
        locationId: 'island-smuggler-cave',
        bodyText:
          'Old sea-charts etched into the basalt cave wall point east toward the locked Obsidian Caldera volcanic rift.',
      },
      {
        id: 'island-sign',
        title: 'Coralhaven Island Map Post',
        subtitle: 'Archipelago Guide',
        actionLabel: 'Read Island Guide',
        kind: 'read-sign',
        x: 4.5,
        y: sampleIslandGround(4.5, 19) + 1.3,
        z: 19,
        radius: 3.2,
        bodyText: 'Explore every cove of Coralhaven Island Paradise:',
        details: [
          'East Boardwalk: Overwater Resort, Enterable Suite & Underwater Coral Reef Pier',
          'West Dock: Seabreeze Coastal Village, Moored Sailboats & Zynora City Ferry',
          'North Ridge: Suncrest Cliff Lighthouse & Hidden Tidepool Sea Cave',
          'South Pier: Ferry Gate back to Zynora Central Valley',
        ],
      },
      {
        id: 'island-portal-valley',
        title: 'Central Valley Ferry Pier',
        subtitle: 'Connected World Region',
        actionLabel: 'Travel to Zynora Central Valley',
        kind: 'region-portal',
        x: 0,
        y: 2.2,
        z: 48,
        radius: 4.8,
        targetRegionId: 'central-valley',
        bodyText: 'Board the southern ferry back to Zynora Central Valley.',
      },
      {
        id: 'island-portal-city',
        title: 'Zynora City Express Marina',
        subtitle: 'Connected World Region',
        actionLabel: 'Sail to Zynora City',
        kind: 'region-portal',
        x: -58,
        y: 2.2,
        z: 16,
        radius: 4.8,
        targetRegionId: 'modern-city',
        bodyText: 'Take the high-speed coastal ferry directly into Zynora City.',
      }
    );

    // ------------------------------------------------------------------------
    // 6. DRIVABLE LAGOON SPEEDBOAT, BOAT REGATTA, FISHING PIER & SEA CAVE CHEST
    // ------------------------------------------------------------------------
    const driftwoodNode = buildResourceNodeMesh('wood', castShadow);
    driftwoodNode.position.set(-14, sampleIslandGround(-14, 15), 15);
    group.add(driftwoodNode);

    const seaCaveChest = buildTreasureChestMesh('#06B6D4', castShadow);
    seaCaveChest.position.set(36, sampleIslandGround(36, -34), -34);
    seaCaveChest.rotation.y = -0.8;
    group.add(seaCaveChest);

    const vehicleSpawns: VehicleSpawnSpec[] = [
      {
        id: 'island-coral-speedboat',
        name: 'Coralhaven Wave Speedboat',
        type: 'speedboat',
        x: -22,
        z: 22.5,
        yaw: Math.PI * 0.72,
        bodyHex: '#F8FAFC',
        accentHex: '#06B6D4',
        waterOnly: true,
      },
    ];

    const raceCourses: RaceCourseSpec[] = [
      {
        id: 'island-lagoon-regatta',
        name: 'Coral Lagoon Boat Regatta',
        description:
          'Pilot the Coralhaven Wave Speedboat through 6 offshore ocean gates around the tropical island!',
        waterCourse: true,
        checkpoints: [
          { x: -34, y: 1.8, z: 38 },
          { x: -64, y: 1.8, z: 34 },
          { x: -68, y: 1.8, z: -18 },
          { x: -24, y: 1.8, z: -66 },
          { x: 46, y: 1.8, z: -56 },
          { x: 64, y: 1.8, z: 12 },
        ],
      },
    ];

    interactables.push(
      {
        id: 'island-harvest-driftwood',
        title: 'Sun-Bleached Driftwood Stack',
        subtitle: 'Coastal Building Resource',
        actionLabel: 'Gather Coastal Timber (+6 Wood)',
        kind: 'harvest',
        x: -14,
        y: sampleIslandGround(-14, 15) + 1.0,
        z: 15,
        radius: 3.4,
        resourceId: 'wood',
        resourceAmount: 6,
        xpReward: 15,
        bodyText: 'Smooth tropical driftwood perfect for beach pavilions and pier furniture.',
      },
      {
        id: 'island-sea-cave-treasure',
        title: 'Smuggler’s Sunken Chest',
        subtitle: 'Hidden Archipelago Treasure',
        actionLabel: 'Open Sea Cave Chest',
        kind: 'treasure',
        x: 36,
        y: sampleIslandGround(36, -34) + 1.0,
        z: -34,
        radius: 3.6,
        treasureId: 'island-smuggler-chest',
        resourceId: 'crystal',
        resourceAmount: 5,
        xpReward: 95,
        bodyText:
          'Tucked inside the basalt sea cave sits a salt-crusted navigator chest brimming with ocean pearls and sea-quartz!',
      },
      {
        id: 'island-lagoon-fishing',
        title: 'Coral Reef Fishing Pier',
        subtitle: 'Tropical Reef Angling',
        actionLabel: 'Cast Line Over Coral Reef',
        kind: 'fish',
        x: 24,
        y: 1.5,
        z: 36.5,
        radius: 4.2,
        locationId: 'island-coral-reef',
        xpReward: 30,
        bodyText: 'Cast into the crystal-clear turquoise reef to hook reef snapper, golden mahi, or pearl marlin.',
      },
      {
        id: 'island-regatta-start',
        title: 'Coral Lagoon Boat Regatta',
        subtitle: '6-Gate Ocean Speedboat Course',
        actionLabel: 'Start Boat Regatta',
        kind: 'race',
        x: -24,
        y: 1.6,
        z: 17.5,
        radius: 4.2,
        raceCourseId: 'island-lagoon-regatta',
        bodyText:
          'Board the Coralhaven Wave Speedboat moored right beside the dock (F) and blast through 6 turquoise sea gates!',
      },
      {
        id: 'island-beach-luau',
        title: 'Coralhaven Palm Beach Bonfire',
        subtitle: 'Coastal Camping & Sunset Lounge',
        actionLabel: 'Relax by Beach Bonfire (+35 XP)',
        kind: 'camp',
        xpReward: 35,
        x: 6,
        y: sampleIslandGround(6, 16) + 1.0,
        z: 16,
        radius: 4.4,
        locationId: 'island-palm-beach',
        bodyText:
          'You kicked back beside the golden beach bonfire watching turquoise waves roll across the coral reef under swaying coconut palms!',
      },
      {
        id: 'island-tiki-cafe',
        title: 'Seabreeze Tropical Juice Bar',
        subtitle: 'Coastal Village Café Activity',
        actionLabel: 'Order Island Coconut Smoothie (+30 XP)',
        kind: 'dine',
        xpReward: 30,
        x: -34,
        y: sampleIslandGround(-34, 14) + 1.1,
        z: 14,
        radius: 4.2,
        locationId: 'island-marina-village',
        bodyText:
          'Chilled pineapple-coconut smoothie served fresh at Seabreeze Marina! Perfect fuel before climbing to Suncrest Lighthouse or sailing the lagoon.',
      }
    );

    // Soaring Tropical Seabirds circling Lighthouse & Lagoon
    const islandBirds: AnimatedAnimalEntity[] = [
      buildFarmOrWildAnimal('bird', -10, 22, -32, 24, 0.2, false),
      buildFarmOrWildAnimal('bird', 26, 17, 22, 18, 2.4, false),
      buildFarmOrWildAnimal('bird', -28, 19, 16, 20, 4.1, false),
    ];
    for (const ib of islandBirds) group.add(ib.root);

    onProgress?.('Animating tropical waves, palm fronds & reef fish...', 95);

    return {
      id: 'island-paradise',
      group,
      interactables,
      locations: ISLAND_PARADISE_LOCATIONS,
      circleColliders,
      boxColliders,
      vehicleSpawns,
      raceCourses,
      sampleHeight: sampleIslandParadiseHeight,
      isBlockedWater: isBlockedOceanWater,
      isInsideInterior: isInsideResortSuite,
      defaultTrailName: 'Coralhaven Palm Shore',
      update(dt, elapsed, playerPos, isNight, weather) {
        // Weather-reactive tropical ocean swell & palm wind sway
        const waveAmp = weather === 'stormy' ? 0.22 : weather === 'windy' ? 0.14 : 0.07;
        const waveFreq = weather === 'stormy' ? 2.6 : weather === 'windy' ? 2.0 : 1.4;
        ocean.position.y = 0.02 + Math.sin(elapsed * waveFreq) * waveAmp;
        ocean.rotation.z = Math.sin(elapsed * 0.7) * (waveAmp * 0.04);

        const swayAmp = weather === 'stormy' ? 0.16 : weather === 'windy' ? 0.13 : 0.06;
        for (let i = 0; i < palmCrowns.length; i++) {
          const pc = palmCrowns[i];
          pc.crown.rotation.z = Math.sin(elapsed * (waveFreq * 1.05) + pc.phase) * swayAmp;
        }

        // Bob moored sailboats gently with wave state
        for (let i = 0; i < boats.length; i++) {
          const b = boats[i];
          b.mesh.position.y = b.baseY + Math.sin(elapsed * (waveFreq + 0.3) + b.phase) * (waveAmp * 2.1);
          b.mesh.rotation.z = Math.sin(elapsed * 1.2 + b.phase) * (swayAmp * 0.9);
        }

        // Swim tropical coral reef fish smoothly in loops
        for (let i = 0; i < fishList.length; i++) {
          const f = fishList[i];
          const ang = elapsed * f.speed + f.phase;
          f.mesh.position.x = f.cx + Math.cos(ang) * f.r;
          f.mesh.position.z = f.cz + Math.sin(ang) * f.r;
          f.mesh.rotation.z = -ang;
        }

        // Rotate Suncrest Lighthouse Beacon
        beaconPivot.rotation.y += dt * 0.75;
        (lightBeam.material as THREE.MeshBasicMaterial).opacity = isNight ? 0.34 : 0.12;

        // Flicker tiki flames
        for (let i = 0; i < tikiFlames.length; i++) {
          tikiFlames[i].scale.y = 0.9 + Math.sin(elapsed * 11 + i) * 0.18;
        }

        valleyPortal.portalRing.rotation.z = elapsed * 0.65;
        cityPortal.portalRing.rotation.z = -elapsed * 0.65;

        updateWorldNpcList(npcs, elapsed, sampleIslandParadiseHeight, playerPos, isNight);
        updateAnimatedAnimals(islandBirds, elapsed, sampleIslandParadiseHeight);
      },
      dispose() {
        disposeSceneSubtree(group);
      },
    };
  },
};
