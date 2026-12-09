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
import { buildResourceNodeMesh, buildTreasureChestMesh } from './sharedProps';

// ============================================================================
// ZYNORA CENTRAL VALLEY — TOPOGRAPHY & RIVER SPLINE
// ============================================================================

export function riverCenterX(z: number): number {
  return 24 + Math.sin(z * 0.044) * 11.5 + Math.cos(z * 0.022) * 3.5;
}

export function riverHalfWidth(z: number): number {
  return 5.4 + Math.sin(z * 0.07 + 0.8) * 1.1;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Pure terrain ground elevation (before bridges / interior floors).
 */
export function sampleValleyTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);

  // Base undulating meadow floor
  let h =
    1.15 +
    Math.sin(x * 0.045) * Math.cos(z * 0.042) * 0.75 +
    Math.sin(x * 0.095 + z * 0.065) * 0.32;

  // Flatten Central Settlement & Sunstone Plaza plateau around (0, -4)
  const plazaDist = Math.hypot(x, z + 4);
  const plazaFlat = 1 - smoothstep(18, 30, plazaDist);
  h = h * (1 - plazaFlat) + 1.45 * plazaFlat;

  // Gently terrace East Botanical Gardens around (48, 8)
  const gardenDist = Math.hypot(x - 48, z - 8);
  const gardenFlat = 1 - smoothstep(10, 22, gardenDist);
  h = h * (1 - gardenFlat) + 2.15 * gardenFlat;

  // Highridge Starlight Overlook Hill (SW around -50, 40)
  const overlookDist = Math.hypot(x + 50, z - 40);
  const overlookLift = (1 - smoothstep(8, 34, overlookDist)) * 6.8;
  h += overlookLift;

  // Northern Waterfall Gorge & Grotto Cliff (-28, -62)
  const gorgeDist = Math.hypot(x + 24, z + 64);
  const gorgeLift = (1 - smoothstep(9, 26, gorgeDist)) * 9.5;
  h += gorgeLift;

  // Eastern scenic hillocks
  const eastHill = (1 - smoothstep(8, 28, Math.hypot(x - 68, z + 38))) * 5.6;
  h += eastHill;

  // Carve Silverwind River channel running N->S through eastern valley
  const rcx = riverCenterX(z);
  const rhw = riverHalfWidth(z);
  const distToRiver = Math.abs(x - rcx);
  if (distToRiver < rhw + 5.5) {
    const carve = 1 - smoothstep(rhw * 0.65, rhw + 5.5, distToRiver);
    h = h * (1 - carve) + -1.55 * carve;
  }

  // Carve Northern Waterfall plunge pool around (-14, -52) merging into river
  const poolDist = Math.hypot(x + 12, z + 52);
  if (poolDist < 13) {
    const poolCarve = 1 - smoothstep(4.5, 13, poolDist);
    h = h * (1 - poolCarve) + -1.2 * poolCarve;
  }

  // Dramatic 360-degree Alpine Mountain Perimeter Ring (r > 88)
  if (r > 82) {
    const rimT = smoothstep(82, 136, r);
    const angle = Math.atan2(z, x);
    const ridges =
      0.65 +
      0.35 * Math.sin(angle * 7 + 0.4) +
      0.24 * Math.cos(angle * 13 - 1.1) +
      0.16 * Math.sin(angle * 19 + r * 0.09);
    h += rimT * rimT * 38 * Math.max(0.45, ridges);
  }

  return h;
}

/**
 * Walkable height including Stone Arch Bridge deck, Timber Footbridge deck,
 * and Wayfarer Hall interior oak floor.
 */
export function sampleCentralValleyHeight(x: number, z: number): number {
  let h = sampleValleyTerrainHeight(x, z);

  // Grand Stone Arch Bridge at z in [-1.5, 5.5], x spanning across riverCenterX(2)
  const mainBridgeCx = riverCenterX(2);
  if (z >= -1.6 && z <= 5.6 && Math.abs(x - mainBridgeCx) <= 10.2) {
    const u = (x - mainBridgeCx) / 10.2; // -1..1
    const archDeck = 1.55 + Math.cos(u * Math.PI * 0.5) * 1.35;
    h = Math.max(h, archDeck);
  }

  // Northern Timber Footbridge at z in [-34.6, -29.4], x spanning across riverCenterX(-32)
  const northBridgeCx = riverCenterX(-32);
  if (z >= -34.6 && z <= -29.4 && Math.abs(x - northBridgeCx) <= 9.4) {
    const u = (x - northBridgeCx) / 9.4;
    const deck = 1.4 + Math.cos(u * Math.PI * 0.5) * 0.85;
    h = Math.max(h, deck);
  }

  // Riverside Boathouse Wooden Pier
  const pierCx = riverCenterX(24) - 6.8;
  if (z >= 21.5 && z <= 26.5 && x >= pierCx - 5.2 && x <= pierCx + 3.2) {
    h = Math.max(h, 0.55);
  }

  // Wayfarer Hall stone threshold + warm oak interior floor (x in [-7.5, 7.5], z in [-31.5, -19.5])
  if (x >= -7.8 && x <= 7.8 && z >= -31.8 && z <= -18.5) {
    h = Math.max(h, 1.62);
  }

  return h;
}

export function isDeepRiverWater(x: number, z: number): boolean {
  // Bridges & pier are always walkable
  const mainBridgeCx = riverCenterX(2);
  if (z >= -1.6 && z <= 5.6 && Math.abs(x - mainBridgeCx) <= 10.2) return false;
  const northBridgeCx = riverCenterX(-32);
  if (z >= -34.6 && z <= -29.4 && Math.abs(x - northBridgeCx) <= 9.4) return false;
  const pierCx = riverCenterX(24) - 6.8;
  if (z >= 21.5 && z <= 26.5 && x >= pierCx - 5.2 && x <= pierCx + 3.2) return false;

  const terrainH = sampleValleyTerrainHeight(x, z);
  return terrainH < -0.52;
}

// ============================================================================
// PROCEDURAL CANVAS PBR TEXTURES (ZERO EXTERNAL 404s)
// ============================================================================

function createTerrainGrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#DEDEDE';
  ctx.fillRect(0, 0, 256, 256);

  // Deterministic pseudo-random organic meadow/soil grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const s = 1 + rand() * 3.5;
    const v = Math.floor(206 + rand() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, s, s);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createCobbleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7D8594';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 8;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offset = (r % 2) * (cw * 0.5);
      const x = (c * cw + offset) % 256;
      const y = r * rh;
      const shade = 152 + ((r * 17 + c * 31) % 34);
      ctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 10})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, cw - 4, rh - 4, 5);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createTimberFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8F623B';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const tone = i % 2 === 0 ? '#9B6B42' : '#855934';
    ctx.fillStyle = tone;
    ctx.fillRect(0, y + 1, 256, 30);
    ctx.fillStyle = '#5E3D22';
    ctx.fillRect(0, y, 256, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

// ============================================================================
// DISCOVERABLE LOCATIONS (6 — INCLUDING 2 HIDDEN EXPLORATION LOCATIONS)
// ============================================================================

export const CENTRAL_VALLEY_LOCATIONS: RegionLocationMarker[] = [
  {
    id: 'loc-sunstone-plaza',
    name: 'Sunstone Central Plaza',
    subtitle: 'Heart of Zynora Central Valley',
    description:
      'A sunlit stone courtyard centered around the cascading Sunstone Fountain, flanked by lantern-lit pathways and the central wayfinder post.',
    x: 0,
    z: 2,
    discoverRadius: 15,
    spawnX: 0,
    spawnZ: 13,
    xpReward: 40,
    category: 'settlement',
  },
  {
    id: 'loc-wayfarer-hall',
    name: 'Valley Wayfarer Hall',
    subtitle: 'Enterable Civic Lodge & Cartographer Hearth',
    description:
      'A warm timber-and-limestone hall open to all travelers. Step inside to warm by the stone hearth and inspect the Valley Chronicle.',
    x: 0,
    z: -24,
    discoverRadius: 12,
    spawnX: 0,
    spawnZ: -15,
    xpReward: 60,
    category: 'settlement',
  },
  {
    id: 'loc-botanical-gardens',
    name: 'Botanical Conservatory Gardens',
    subtitle: 'Terraced Flowerbeds, Pergola & Glasshouse',
    description:
      'Across the Grand Stone Arch Bridge lie manicured wildflower terraces, a blossom pergola, a brass sundial, and the valley botanist’s glass conservatory.',
    x: 48,
    z: 8,
    discoverRadius: 16,
    spawnX: 40,
    spawnZ: 6,
    xpReward: 65,
    category: 'nature',
  },
  {
    id: 'loc-archbridge-crossing',
    name: 'Silverwind Archbridge & Pier',
    subtitle: 'Stone River Crossing & Boathouse',
    description:
      'A carved stone arch bridge spanning the shimmering Silverwind River, overlooking the timber boathouse and moored rowboat downstream.',
    x: 22,
    z: 4,
    discoverRadius: 14,
    spawnX: 14,
    spawnZ: 3,
    xpReward: 55,
    category: 'landmark',
  },
  {
    id: 'loc-whispering-grotto',
    name: 'Whispering Falls Grotto',
    subtitle: 'Hidden Waterfall Crystal Hollow',
    description:
      'A secluded crystal-lit alcove tucked beside the cascading northern falls where azure lumina quartz hums softly beneath the cliffs.',
    x: -17,
    z: -51,
    discoverRadius: 13,
    spawnX: -8,
    spawnZ: -44,
    hidden: true,
    xpReward: 110,
    category: 'hidden',
  },
  {
    id: 'loc-highridge-overlook',
    name: 'Highridge Starlight Overlook',
    subtitle: 'Hidden Hilltop Obelisk & Panorama Point',
    description:
      'A winding hilltop sanctuary crowned by an ancient sunstone obelisk and brass observatory telescope offering sweeping views across the entire valley.',
    x: -50,
    z: 40,
    discoverRadius: 14,
    spawnX: -41,
    spawnZ: 35,
    hidden: true,
    xpReward: 110,
    category: 'hidden',
  },
];

// ============================================================================
// REGION BUILDER FACTORY
// ============================================================================

export const centralValleyRegionFactory: WorldRegionFactory = {
  id: 'central-valley',
  build({ isSoftwareGl, maxAnisotropy, onProgress }) {
    onProgress?.('Sculpting Central Valley hills & alpine ring...', 18);

    const group = new THREE.Group();
    group.name = 'Region_CentralValley';

    const circleColliders: WorldCircleCollider[] = [];
    const boxColliders: WorldBoxCollider[] = [];
    const interactables: WorldInteractable[] = [];
    const lanternGlowMeshes: THREE.Mesh[] = [];
    const animatedProps: {
      fountainJets: THREE.Mesh[];
      fountainRipples: THREE.Mesh[];
      waterfallSheet: THREE.Mesh | null;
      waterfallSpray: THREE.Points | null;
      rowboat: THREE.Group | null;
      doorLeft: THREE.Group | null;
      doorRight: THREE.Group | null;
      hearthLight: THREE.PointLight | null;
      hearthFlame: THREE.Mesh | null;
      grottoCrystalGroup: THREE.Group | null;
      clouds: THREE.Group;
      dustMotes: THREE.Points;
      riverMesh: THREE.Mesh;
    } = {
      fountainJets: [],
      fountainRipples: [],
      waterfallSheet: null,
      waterfallSpray: null,
      rowboat: null,
      doorLeft: null,
      doorRight: null,
      hearthLight: null,
      hearthFlame: null,
      grottoCrystalGroup: null,
      clouds: new THREE.Group(),
      dustMotes: new THREE.Points(),
      riverMesh: new THREE.Mesh(),
    };

    const setShadow = (obj: THREE.Object3D, cast = true, receive = true) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = !isSoftwareGl && cast;
          child.receiveShadow = !isSoftwareGl && receive;
        }
      });
    };

    // Shared procedural textures
    const grainTex = createTerrainGrainTexture(maxAnisotropy);
    const cobbleTex = createCobbleTexture(maxAnisotropy);
    const woodFloorTex = createTimberFloorTexture(maxAnisotropy);

    // ------------------------------------------------------------------------
    // 1. SCULPTED TERRAIN MESH (290x290 WITH VERTEX-COLORED BIOMES & SNOW PEAKS)
    // ------------------------------------------------------------------------
    const terrainSize = 290;
    const terrainSegs = isSoftwareGl ? 96 : 144;
    const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const cTmp = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = sampleValleyTerrainHeight(vx, vz);
      posAttr.setY(i, vy);

      const distToRiver = Math.abs(vx - riverCenterX(vz));
      const rhw = riverHalfWidth(vz);
      const distCenter = Math.hypot(vx, vz);

      if (vy > 21) {
        // Snow-dusted alpine peaks
        cTmp.set('#E6EFF8');
      } else if (vy > 11.5) {
        // Rocky mountain granite slopes
        cTmp.set('#6A7485').lerp(new THREE.Color('#8692A3'), smoothstep(11.5, 21, vy));
      } else if (distToRiver < rhw + 2.4 && vy < 0.7) {
        // Sandy pebble riverbanks
        cTmp.set('#C4B38A');
      } else if (Math.hypot(vx - 48, vz - 8) < 18) {
        // Lush botanical meadow grass
        cTmp.set('#4D8C4A');
      } else if (distCenter < 26) {
        // Sunlit settlement greens
        cTmp.set('#5C944E');
      } else {
        // Rolling emerald & warm olive valley hills
        const n = 0.5 + 0.5 * Math.sin(vx * 0.08 + vz * 0.06);
        cTmp.set('#4A8247').lerp(new THREE.Color('#6C9B4E'), n * 0.75);
      }
      colors[i * 3] = cTmp.r;
      colors[i * 3 + 1] = cTmp.g;
      colors[i * 3 + 2] = cTmp.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: grainTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = !isSoftwareGl;
    group.add(terrainMesh);

    // ------------------------------------------------------------------------
    // 2. SILVERWIND RIVER WATER SURFACE & CASCADE WATERFALL
    // ------------------------------------------------------------------------
    onProgress?.('Carving Silverwind River & stone bridges...', 36);

    const riverGeo = new THREE.PlaneGeometry(170, 260, 24, 60);
    riverGeo.rotateX(-Math.PI / 2);
    const riverMat = new THREE.MeshPhysicalMaterial({
      color: '#2B9AC4',
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.84,
    });
    const riverMesh = new THREE.Mesh(riverGeo, riverMat);
    riverMesh.position.set(16, -0.34, 0);
    riverMesh.receiveShadow = !isSoftwareGl;
    group.add(riverMesh);
    animatedProps.riverMesh = riverMesh;

    // ------------------------------------------------------------------------
    // 3. CENTRAL PUBLIC PLAZA (SUNSTONE PLAZA) & RADIATING COBBLE ROADS
    // ------------------------------------------------------------------------
    const plazaGroup = new THREE.Group();
    const plazaBaseY = 1.46;

    const cobbleMat = new THREE.MeshStandardMaterial({
      map: cobbleTex,
      color: '#D9DDE6',
      roughness: 0.84,
      metalness: 0.06,
    });
    const trimStoneMat = new THREE.MeshStandardMaterial({
      color: '#C7C0B3',
      roughness: 0.76,
      metalness: 0.08,
    });
    const goldInlayMat = new THREE.MeshStandardMaterial({
      color: '#D4A84F',
      roughness: 0.32,
      metalness: 0.72,
    });

    // Main circular plaza deck
    const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 15.2, 0.24, 36), cobbleMat);
    plazaDisc.position.set(0, plazaBaseY - 0.06, 2);
    plazaGroup.add(plazaDisc);

    // Decorative golden compass ring inlay
    const compassRing = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.1, 36), goldInlayMat);
    compassRing.rotation.x = -Math.PI / 2;
    compassRing.position.set(0, plazaBaseY + 0.08, 2);
    plazaGroup.add(compassRing);

    // Tiered Sunstone Central Fountain (Composite 9-part centerpiece)
    const fountainGroup = new THREE.Group();
    fountainGroup.position.set(0, plazaBaseY + 0.06, 2);

    const outerBasin = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.65, 24), trimStoneMat);
    outerBasin.position.y = 0.32;
    fountainGroup.add(outerBasin);

    const waterBasinMat = new THREE.MeshPhysicalMaterial({
      color: '#38BDF8',
      roughness: 0.1,
      metalness: 0.08,
      clearcoat: 1,
      transparent: true,
      opacity: 0.86,
    });
    const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.15, 0.14, 24), waterBasinMat);
    basinWater.position.y = 0.56;
    fountainGroup.add(basinWater);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 1.9, 16), trimStoneMat);
    pedestal.position.y = 1.25;
    fountainGroup.add(pedestal);

    const midBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 0.85, 0.45, 20), trimStoneMat);
    midBowl.position.y = 2.15;
    fountainGroup.add(midBowl);

    const topSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 1.1, 14), trimStoneMat);
    topSpire.position.y = 2.85;
    fountainGroup.add(topSpire);

    const sunOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({
        color: '#F5C451',
        emissive: '#B87914',
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.85,
      })
    );
    sunOrb.position.y = 3.62;
    fountainGroup.add(sunOrb);

    // Animated water arcs & ripples
    const jetMat = new THREE.MeshStandardMaterial({
      color: '#BAE6FD',
      emissive: '#38BDF8',
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
    });
    for (let j = 0; j < 4; j++) {
      const ang = (j * Math.PI) / 2;
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.55, 8), jetMat);
      jet.position.set(Math.cos(ang) * 1.15, 1.35, Math.sin(ang) * 1.15);
      jet.rotation.z = -Math.cos(ang) * 0.34;
      jet.rotation.x = Math.sin(ang) * 0.34;
      fountainGroup.add(jet);
      animatedProps.fountainJets.push(jet);
    }
    for (let r = 0; r < 2; r++) {
      const rip = new THREE.Mesh(
        new THREE.RingGeometry(0.8 + r * 0.9, 0.96 + r * 0.9, 28),
        new THREE.MeshBasicMaterial({
          color: '#E0F2FE',
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
        })
      );
      rip.rotation.x = -Math.PI / 2;
      rip.position.y = 0.65;
      fountainGroup.add(rip);
      animatedProps.fountainRipples.push(rip);
    }

    setShadow(fountainGroup);
    plazaGroup.add(fountainGroup);
    circleColliders.push({ id: 'col-fountain', x: 0, z: 2, radius: 4.0 });

    // Interactable: Sunstone Fountain Landmark
    interactables.push({
      id: 'int-sunstone-fountain',
      title: 'Sunstone Fountain',
      subtitle: 'Central Valley Landmark',
      actionLabel: 'Make a Wish at Fountain',
      kind: 'landmark',
      x: 0,
      y: plazaBaseY + 1,
      z: 6.2,
      radius: 4.5,
      bodyText:
        'Clear alpine water fed by the Silverwind springs cascades over carved limestone bowls. Travelers toss sun-etched tokens here before setting out toward distant frontiers.',
      details: [
        'Water source: Northern Whispering Falls Aquifer',
        'Plaza compass bearings align with all 5 future world frontiers',
      ],
      locationId: 'loc-sunstone-plaza',
      xpReward: 25,
    });

    // Plaza Benches, Flower Planters & Lanterns
    const benchWoodMat = new THREE.MeshStandardMaterial({ color: '#7D4E2A', roughness: 0.78 });
    const darkIronMat = new THREE.MeshStandardMaterial({
      color: '#252D3D',
      roughness: 0.35,
      metalness: 0.8,
    });
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: '#FFF3C4',
      emissive: '#FBBF24',
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });

    const addStreetLantern = (lx: number, lz: number) => {
      const ly = sampleCentralValleyHeight(lx, lz);
      const lamp = new THREE.Group();
      lamp.position.set(lx, ly, lz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.5, 8), darkIronMat);
      base.position.y = 0.25;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.1, 8), darkIronMat);
      pole.position.y = 1.9;
      const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lanternGlassMat);
      head.position.y = 3.55;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 6), darkIronMat);
      cap.position.y = 3.84;
      lamp.add(base, pole, head, cap);
      setShadow(lamp);
      group.add(lamp);
      lanternGlowMeshes.push(head);
    };

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const bx = Math.cos(a) * 10.6;
      const bz = 2 + Math.sin(a) * 10.6;
      if (i % 2 === 0) {
        // Composite park bench
        const bench = new THREE.Group();
        bench.position.set(bx, plazaBaseY + 0.06, bz);
        bench.rotation.y = -a + Math.PI / 2;
        const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.65), benchWoodMat);
        seat.position.y = 0.5;
        const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.1), benchWoodMat);
        back.position.set(0, 0.85, -0.27);
        back.rotation.x = -0.15;
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.58), darkIronMat);
        legL.position.set(-0.92, 0.25, 0);
        const legR = legL.clone();
        legR.position.x = 0.92;
        bench.add(seat, back, legL, legR);
        setShadow(bench);
        plazaGroup.add(bench);
      } else {
        addStreetLantern(bx * 1.12, 2 + Math.sin(a) * 11.8);
      }
    }

    // Wayfinder Signpost (Readable Sign Interactable!)
    const signGroup = new THREE.Group();
    signGroup.position.set(6.8, plazaBaseY + 0.06, 8.6);
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 2.7, 8), benchWoodMat);
    signPost.position.y = 1.35;
    const signBoard1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.09), benchWoodMat);
    signBoard1.position.set(0.45, 2.2, 0);
    signBoard1.rotation.y = -0.2;
    const signBoard2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 0.09), benchWoodMat);
    signBoard2.position.set(-0.4, 1.75, 0);
    signBoard2.rotation.y = 0.35;
    const signCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.25, 6), goldInlayMat);
    signCap.position.y = 2.82;
    signGroup.add(signPost, signBoard1, signBoard2, signCap);
    setShadow(signGroup);
    plazaGroup.add(signGroup);
    circleColliders.push({ id: 'col-signpost', x: 6.8, z: 8.6, radius: 0.65 });

    interactables.push({
      id: 'int-wayfinder-sign',
      title: 'Central Valley Wayfinder Post',
      subtitle: 'Readable Trail Signpost',
      actionLabel: 'Read Wayfinder Signpost',
      kind: 'read-sign',
      x: 6.8,
      y: plazaBaseY + 1.2,
      z: 8.6,
      radius: 3.6,
      bodyText:
        'Carved oak direction boards guide explorers across Zynora Central Valley and toward the outer continental gates.',
      details: [
        'NORTH: Valley Wayfarer Hall (Open Interior) & Whispering Falls Trail',
        'EAST: Grand Stone Arch Bridge → Botanical Conservatory Gardens',
        'SOUTH-WEST: Winding Ridge Path → Highridge Starlight Overlook',
        'OUTER FRONTIER GATES: Modern City, Forest, Village, Fantasy Kingdom & Island Paradise (Coming Soon)',
      ],
      xpReward: 15,
    });

    group.add(plazaGroup);

    // Stepping-stone / cobblestone roads connecting settlement landmarks
    const addCobblePath = (points: [number, number][], width = 3.2) => {
      const pathMat = new THREE.MeshStandardMaterial({
        map: cobbleTex,
        color: '#CFC8B8',
        roughness: 0.88,
      });
      for (let i = 0; i < points.length - 1; i++) {
        const [x1, z1] = points[i];
        const [x2, z2] = points[i + 1];
        const dist = Math.hypot(x2 - x1, z2 - z1);
        const steps = Math.max(2, Math.ceil(dist / 2.2));
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps;
          const px = x1 + (x2 - x1) * t;
          const pz = z1 + (z2 - z1) * t;
          if (isDeepRiverWater(px, pz)) continue;
          const py = sampleValleyTerrainHeight(px, pz);
          if (py < 0.1) continue;
          const slab = new THREE.Mesh(
            new THREE.CylinderGeometry(width * 0.52, width * 0.58, 0.12, 10),
            pathMat
          );
          slab.position.set(px, py + 0.03, pz);
          slab.receiveShadow = !isSoftwareGl;
          group.add(slab);
        }
      }
    };

    addCobblePath(
      [
        [0, -18],
        [0, 14],
        [0, 32],
      ],
      3.5
    );
    addCobblePath(
      [
        [10, 2],
        [16, 2],
        [36, 4],
        [48, 8],
      ],
      3.2
    );
    addCobblePath(
      [
        [-10, 6],
        [-22, 14],
        [-34, 26],
        [-46, 38],
      ],
      2.6
    );
    addCobblePath(
      [
        [-6, -18],
        [-12, -32],
        [-14, -44],
      ],
      2.4
    );

    // ------------------------------------------------------------------------
    // 4. ENTERABLE BUILDING: VALLEY WAYFARER HALL (WITH FURNISHED INTERIOR!)
    // ------------------------------------------------------------------------
    onProgress?.('Constructing Wayfarer Hall & settlement cottages...', 54);

    const hallGroup = new THREE.Group();
    const hallY = 1.46;
    hallGroup.position.set(0, hallY, -25.5);

    const plasterMat = new THREE.MeshStandardMaterial({ color: '#EDE6D8', roughness: 0.85 });
    const slateRoofMat = new THREE.MeshStandardMaterial({
      color: '#34425B',
      roughness: 0.65,
      metalness: 0.18,
    });
    const timberBeamMat = new THREE.MeshStandardMaterial({ color: '#5A3B24', roughness: 0.82 });
    const warmWoodFloorMat = new THREE.MeshStandardMaterial({
      map: woodFloorTex,
      roughness: 0.72,
    });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: '#FFEBB5',
      emissive: '#F59E0B',
      emissiveIntensity: 0.42,
      roughness: 0.25,
    });

    // Raised stone foundation & oak interior floor
    const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.34, 12.6), trimStoneMat);
    hallFloor.position.y = 0.08;
    const oakDeck = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.08, 11.8), warmWoodFloorMat);
    oakDeck.position.y = 0.26;
    hallGroup.add(hallFloor, oakDeck);

    // Back, Left, Right, and Front-split walls (leaving central 3.6m doorway open!)
    const wallH = 5.0;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(15.2, wallH, 0.45), plasterMat);
    backWall.position.set(0, wallH / 2 + 0.2, -6.0);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, wallH, 12.2), plasterMat);
    leftWall.position.set(-7.4, wallH / 2 + 0.2, 0);
    const rightWall = leftWall.clone();
    rightWall.position.x = 7.4;
    const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(5.8, wallH, 0.45), plasterMat);
    frontLeft.position.set(-4.7, wallH / 2 + 0.2, 6.0);
    const frontRight = frontLeft.clone();
    frontRight.position.x = 4.7;
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 0.5), timberBeamMat);
    frontHeader.position.set(0, 4.45, 6.0);
    hallGroup.add(backWall, leftWall, rightWall, frontLeft, frontRight, frontHeader);

    // Timber corner columns & entrance porch awning
    for (const cx of [-7.4, -2.0, 2.0, 7.4]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, wallH + 0.2, 0.48), timberBeamMat);
      col.position.set(cx, wallH / 2 + 0.2, 6.05);
      hallGroup.add(col);
    }
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 2.6), slateRoofMat);
    porchRoof.position.set(0, 4.4, 7.3);
    porchRoof.rotation.x = 0.16;
    hallGroup.add(porchRoof);

    // Twin animated carved oak doors
    const doorLeft = new THREE.Group();
    doorLeft.position.set(-1.75, 0.26, 6.0);
    const doorLMesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.4, 0.14), timberBeamMat);
    doorLMesh.position.set(0.85, 1.7, 0);
    const handleL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), goldInlayMat);
    handleL.position.set(1.45, 1.6, 0.12);
    doorLeft.add(doorLMesh, handleL);

    const doorRight = new THREE.Group();
    doorRight.position.set(1.75, 0.26, 6.0);
    const doorRMesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.4, 0.14), timberBeamMat);
    doorRMesh.position.set(-0.85, 1.7, 0);
    const handleR = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), goldInlayMat);
    handleR.position.set(-1.45, 1.6, 0.12);
    doorRight.add(doorRMesh, handleR);

    hallGroup.add(doorLeft, doorRight);
    animatedProps.doorLeft = doorLeft;
    animatedProps.doorRight = doorRight;

    // Pitched roof (2 angled roof slopes + gables + stone chimney)
    const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.35, 8.0), slateRoofMat);
    roofSlopeL.position.set(0, 6.75, -3.2);
    roofSlopeL.rotation.x = -0.46;
    const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.35, 8.0), slateRoofMat);
    roofSlopeR.position.set(0, 6.75, 3.2);
    roofSlopeR.rotation.x = 0.46;
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(16.9, 0.4, 0.45), timberBeamMat);
    ridgeBeam.position.set(0, 8.5, 0);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.6, 4.2, 1.6), trimStoneMat);
    chimney.position.set(0, 8.2, -5.2);
    hallGroup.add(roofSlopeL, roofSlopeR, ridgeBeam, chimney);

    // Warm windows on exterior front & sides
    for (const wx of [-4.8, 4.8]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.6, 0.54), windowGlowMat);
      win.position.set(wx, 2.7, 6.0);
      hallGroup.add(win);
      lanternGlowMeshes.push(win);
    }

    // FURNISHED INTERIOR OF WAYFARER HALL:
    // 1. Stone Hearth Fireplace at back wall with warm point light & flame
    const hearthBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 1.4), trimStoneMat);
    hearthBase.position.set(0, 1.6, -5.2);
    const hearthOpening = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.5, 0.6),
      new THREE.MeshStandardMaterial({ color: '#1B1410', roughness: 0.95 })
    );
    hearthOpening.position.set(0, 1.0, -4.65);
    const hearthFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.9, 8),
      new THREE.MeshStandardMaterial({
        color: '#FB923C',
        emissive: '#F97316',
        emissiveIntensity: 1.6,
        roughness: 0.3,
      })
    );
    hearthFlame.position.set(0, 0.85, -4.6);
    const hearthLight = new THREE.PointLight('#FFA94D', 5.2, 18, 1.6);
    hearthLight.position.set(0, 2.8, -2.5);
    hallGroup.add(hearthBase, hearthOpening, hearthFlame, hearthLight);
    animatedProps.hearthLight = hearthLight;
    animatedProps.hearthFlame = hearthFlame;

    // 2. Central Cartographer's Valley Map Table
    const mapTable = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 2.0), timberBeamMat);
    mapTable.position.set(0, 0.72, 0);
    const mapScroll = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.06, 1.4),
      new THREE.MeshStandardMaterial({ color: '#F2E5C6', roughness: 0.8 })
    );
    mapScroll.position.set(0, 1.23, 0);
    hallGroup.add(mapTable, mapScroll);

    // 3. Bookshelves flanking left & right interior walls
    for (const bx of [-6.7, 6.7]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.2, 4.4), timberBeamMat);
      shelf.position.set(bx, 1.85, -1.2);
      hallGroup.add(shelf);
    }

    setShadow(hallGroup);
    group.add(hallGroup);

    // Wayfarer Hall wall colliders (leaving the doorway open so you can literally walk inside!)
    boxColliders.push(
      { id: 'col-hall-back', minX: -7.9, maxX: 7.9, minZ: -32.0, maxZ: -31.1 },
      { id: 'col-hall-left', minX: -7.9, maxX: -7.0, minZ: -32.0, maxZ: -19.2 },
      { id: 'col-hall-right', minX: 7.0, maxX: 7.9, minZ: -32.0, maxZ: -19.2 },
      { id: 'col-hall-front-l', minX: -7.9, maxX: -1.9, minZ: -19.9, maxZ: -19.1 },
      { id: 'col-hall-front-r', minX: 1.9, maxX: 7.9, minZ: -19.9, maxZ: -19.1 },
      { id: 'col-hall-table', minX: -1.8, maxX: 1.8, minZ: -26.7, maxZ: -24.3 }
    );

    // Interactables: Enter Wayfarer Hall, Exit Hall, Examine Cartographer Map Table
    interactables.push(
      {
        id: 'int-enter-hall',
        title: 'Valley Wayfarer Hall',
        subtitle: 'Enterable Interior',
        actionLabel: 'Enter Wayfarer Hall',
        kind: 'enter-interior',
        x: 0,
        y: hallY + 1.2,
        z: -18.0,
        radius: 3.4,
        bodyText: 'Step inside Valley Wayfarer Hall to explore the cartographer hearth.',
        targetPosition: { x: 0, z: -21.8, yaw: Math.PI },
        locationId: 'loc-wayfarer-hall',
      },
      {
        id: 'int-exit-hall',
        title: 'Sunstone Plaza Doors',
        subtitle: 'Step Outside',
        actionLabel: 'Exit to Central Valley',
        kind: 'exit-interior',
        x: 0,
        y: hallY + 1.2,
        z: -20.8,
        radius: 2.5,
        bodyText: 'Return outside to Sunstone Central Plaza.',
        targetPosition: { x: 0, z: -16.8, yaw: 0 },
      },
      {
        id: 'int-hall-chronicle',
        title: 'Cartographer’s Valley Chronicle',
        subtitle: 'Examinable Interior Artifact',
        actionLabel: 'Examine Valley Chronicle',
        kind: 'examine',
        x: 0,
        y: hallY + 1.2,
        z: -25.5,
        radius: 3.4,
        bodyText:
          'Hand-inked parchment charts trace Silverwind River from the northern crystal falls down to the valley basin, alongside expedition notes mapping five frontier lands beyond the mountain passes.',
        details: [
          'Entry I: "A hidden quartz grotto glows behind the northern waterfall cliffs."',
          'Entry II: "From Highridge Overlook on the south-western crest, the entire valley unfolds."',
          'Entry III: "Future expedition roads will open into Modern City, Forest, Village, Fantasy Kingdom, and Island Paradise."',
        ],
        locationId: 'loc-wayfarer-hall',
        xpReward: 35,
      }
    );

    // ------------------------------------------------------------------------
    // 5. FOUR DISTINCT SETTLEMENT BUILDINGS (COMPOSITE ARCHITECTURE)
    // ------------------------------------------------------------------------
    const buildCottage = (opts: {
      id: string;
      x: number;
      z: number;
      rotY: number;
      wallColor: string;
      roofColor: string;
      width: number;
      depth: number;
      height: number;
      hasAwning?: boolean;
      hasDome?: boolean;
    }) => {
      const cy = sampleValleyTerrainHeight(opts.x, opts.z);
      const house = new THREE.Group();
      house.position.set(opts.x, cy - 0.15, opts.z);
      house.rotation.y = opts.rotY;

      const wMat = new THREE.MeshStandardMaterial({ color: opts.wallColor, roughness: 0.86 });
      const rMat = new THREE.MeshStandardMaterial({
        color: opts.roofColor,
        roughness: 0.68,
        metalness: 0.12,
      });

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(opts.width + 0.4, 0.5, opts.depth + 0.4),
        trimStoneMat
      );
      base.position.y = 0.25;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(opts.width, opts.height, opts.depth),
        wMat
      );
      body.position.y = opts.height / 2 + 0.4;

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(opts.width, opts.depth) * 0.78, 2.7, 4),
        rMat
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = opts.height + 1.65;

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.15), timberBeamMat);
      door.position.set(0, 1.5, opts.depth / 2 + 0.04);

      const win1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.14), windowGlowMat);
      win1.position.set(-opts.width * 0.28, 2.3, opts.depth / 2 + 0.04);
      const win2 = win1.clone();
      win2.position.x = opts.width * 0.28;
      lanternGlowMeshes.push(win1, win2);

      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.2, 0.85), trimStoneMat);
      chim.position.set(opts.width * 0.26, opts.height + 1.8, -opts.depth * 0.18);

      house.add(base, body, roof, door, win1, win2, chim);

      if (opts.hasAwning) {
        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(opts.width * 0.86, 0.16, 1.9),
          new THREE.MeshStandardMaterial({ color: '#D95D39', roughness: 0.75 })
        );
        awning.position.set(0, 2.95, opts.depth / 2 + 0.9);
        awning.rotation.x = 0.24;
        house.add(awning);
      }

      if (opts.hasDome) {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(1.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
          new THREE.MeshStandardMaterial({ color: '#38B2AC', roughness: 0.3, metalness: 0.65 })
        );
        dome.position.set(0, opts.height + 2.4, 0);
        house.add(dome);
      }

      setShadow(house);
      group.add(house);
      circleColliders.push({
        id: `col-${opts.id}`,
        x: opts.x,
        z: opts.z,
        radius: Math.max(opts.width, opts.depth) * 0.62,
      });
    };

    // Hearthstone Bakery & Café
    buildCottage({
      id: 'bakery',
      x: -20,
      z: -6,
      rotY: Math.PI * 0.42,
      wallColor: '#F3E5D0',
      roofColor: '#A84B31',
      width: 7.2,
      depth: 6.2,
      height: 3.8,
      hasAwning: true,
    });

    // Starlight Archive Cottage
    buildCottage({
      id: 'archive',
      x: -18,
      z: 14,
      rotY: Math.PI * 0.68,
      wallColor: '#DCE2EC',
      roofColor: '#3B4C6B',
      width: 6.4,
      depth: 6.0,
      height: 3.9,
      hasDome: true,
    });

    // Artisan Weaver Cottage
    buildCottage({
      id: 'weaver',
      x: 11,
      z: -14,
      rotY: -Math.PI * 0.28,
      wallColor: '#EFE4C8',
      roofColor: '#7C5338',
      width: 6.2,
      depth: 5.4,
      height: 3.6,
    });

    // Riverside Boathouse & Wooden Pier + Bobbing Rowboat
    const pierX = riverCenterX(24) - 6.8;
    const boathouse = new THREE.Group();
    boathouse.position.set(pierX - 3.4, 0.52, 24);
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.24, 4.6), benchWoodMat);
    pierDeck.position.set(2.4, 0, 0);
    const shedBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.0, 4.2), timberBeamMat);
    shedBody.position.set(-1.0, 1.5, 0);
    const shedRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.8, 4), slateRoofMat);
    shedRoof.rotation.y = Math.PI / 4;
    shedRoof.position.set(-1.0, 3.9, 0);
    for (const px of [-2.4, 0.5, 3.5, 6.2]) {
      for (const pz of [-2.0, 2.0]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 8), timberBeamMat);
        post.position.set(px, -0.9, pz);
        boathouse.add(post);
      }
    }
    boathouse.add(pierDeck, shedBody, shedRoof);
    setShadow(boathouse);
    group.add(boathouse);
    circleColliders.push({ id: 'col-boathouse', x: pierX - 4.4, z: 24, radius: 2.8 });

    // Bobbing wooden rowboat moored beside the pier
    const rowboat = new THREE.Group();
    rowboat.position.set(pierX + 6.4, -0.22, 26.2);
    rowboat.rotation.y = 0.4;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 3.4), benchWoodMat);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.2, 4), benchWoodMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.z = 2.1;
    const seatPlank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.4), timberBeamMat);
    seatPlank.position.y = 0.2;
    rowboat.add(hull, bow, seatPlank);
    setShadow(rowboat);
    group.add(rowboat);
    animatedProps.rowboat = rowboat;

    // ------------------------------------------------------------------------
    // 6. TWO HANDCRAFTED BRIDGES OVER SILVERWIND RIVER
    // ------------------------------------------------------------------------
    const buildStoneArchBridge = (zPos: number) => {
      const cx = riverCenterX(zPos);
      const bridge = new THREE.Group();
      bridge.position.set(cx, 0, zPos);

      const segs = 13;
      const span = 20.4;
      for (let i = 0; i < segs; i++) {
        const u = ((i + 0.5) / segs) * 2 - 1; // -1..1
        const bx = u * (span * 0.5);
        const by = 1.55 + Math.cos(u * Math.PI * 0.5) * 1.35;
        const slope = -Math.sin(u * Math.PI * 0.5) * 0.21;

        const deck = new THREE.Mesh(new THREE.BoxGeometry(span / segs + 0.25, 0.48, 6.8), cobbleMat);
        deck.position.set(bx, by - 0.24, 0);
        deck.rotation.z = slope;
        bridge.add(deck);

        // Low carved stone parapets on north & south edges
        for (const side of [-3.25, 3.25]) {
          const wall = new THREE.Mesh(
            new THREE.BoxGeometry(span / segs + 0.2, 0.92, 0.42),
            trimStoneMat
          );
          wall.position.set(bx, by + 0.42, side);
          wall.rotation.z = slope;
          bridge.add(wall);
        }
      }

      // Stone river piers anchored into the riverbed
      for (const px of [-6.2, 6.2]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.6, 7.2), trimStoneMat);
        pier.position.set(px, 0.2, 0);
        bridge.add(pier);
      }

      // Corner bridge lanterns
      for (const lx of [-8.8, 8.8]) {
        for (const lz of [-3.25, 3.25]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 0.45), trimStoneMat);
          post.position.set(lx, 2.25, lz);
          const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lanternGlassMat);
          orb.position.set(lx, 3.15, lz);
          bridge.add(post, orb);
          lanternGlowMeshes.push(orb);
        }
      }

      setShadow(bridge);
      group.add(bridge);
    };

    buildStoneArchBridge(2);

    // Northern Timber Footbridge
    const northBridge = new THREE.Group();
    const northCx = riverCenterX(-32);
    northBridge.position.set(northCx, 0, -32);
    for (let i = 0; i < 11; i++) {
      const u = ((i + 0.5) / 11) * 2 - 1;
      const bx = u * 9.4;
      const by = 1.4 + Math.cos(u * Math.PI * 0.5) * 0.85;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 4.8), benchWoodMat);
      plank.position.set(bx, by - 0.12, 0);
      northBridge.add(plank);
      if (i % 2 === 0) {
        for (const sz of [-2.25, 2.25]) {
          const railPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), timberBeamMat);
          railPost.position.set(bx, by + 0.55, sz);
          northBridge.add(railPost);
        }
      }
    }
    setShadow(northBridge);
    group.add(northBridge);

    // ------------------------------------------------------------------------
    // 7. BOTANICAL CONSERVATORY GARDENS (EAST MEADOW)
    // ------------------------------------------------------------------------
    onProgress?.('Planting Botanical Gardens & valley woodlands...', 72);

    const gardenGroup = new THREE.Group();
    const gardenY = sampleValleyTerrainHeight(48, 8);
    gardenGroup.position.set(48, gardenY, 8);

    // Glass Botanical Conservatory Greenhouse
    const greenhouse = new THREE.Group();
    greenhouse.position.set(5, 0, -11);
    const ghBase = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.9, 6.4), trimStoneMat);
    ghBase.position.y = 0.45;
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#D8F3FF',
      roughness: 0.1,
      metalness: 0.08,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const ghWalls = new THREE.Mesh(new THREE.BoxGeometry(8.0, 2.8, 6.0), glassMat);
    ghWalls.position.y = 2.25;
    const ghRoof = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 8.1, 14, 1, false, 0, Math.PI), glassMat);
    ghRoof.rotation.z = Math.PI / 2;
    ghRoof.position.y = 3.6;
    const ghPlants = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 0.7, 3.8),
      new THREE.MeshStandardMaterial({ color: '#2F855A', roughness: 0.85 })
    );
    ghPlants.position.y = 1.15;
    greenhouse.add(ghBase, ghWalls, ghRoof, ghPlants);
    setShadow(greenhouse, true, true);
    gardenGroup.add(greenhouse);
    circleColliders.push({ id: 'col-greenhouse', x: 53, z: -3, radius: 5.0 });

    // Timber Pergola & Brass Sundial Centerpiece
    const pergola = new THREE.Group();
    for (const px of [-3.2, 3.2]) {
      for (const pz of [-3.2, 3.2]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 0.28), timberBeamMat);
        p.position.set(px, 1.6, pz);
        pergola.add(p);
      }
    }
    for (let r = -3; r <= 3; r += 1.2) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.18, 0.2), timberBeamMat);
      rafter.position.set(0, 3.25, r);
      pergola.add(rafter);
    }
    const sundialPed = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1.35, 12), trimStoneMat);
    sundialPed.position.y = 0.68;
    const sundialPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 16), goldInlayMat);
    sundialPlate.position.y = 1.4;
    const sundialGnomon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.45), goldInlayMat);
    sundialGnomon.position.set(0, 1.65, 0);
    sundialGnomon.rotation.x = 0.4;
    pergola.add(sundialPed, sundialPlate, sundialGnomon);
    setShadow(pergola);
    gardenGroup.add(pergola);
    circleColliders.push({ id: 'col-sundial', x: 48, z: 8, radius: 1.0 });

    // Trimmed flowerbeds around the pergola
    const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2F6F44', roughness: 0.9 });
    for (const [hx, hz] of [
      [-7, 0],
      [7, 0],
      [0, 7],
    ]) {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 1.8), hedgeMat);
      hedge.position.set(hx, 0.42, hz);
      gardenGroup.add(hedge);
    }
    group.add(gardenGroup);

    interactables.push({
      id: 'int-garden-plaque',
      title: 'Botanical Conservatory Sundial',
      subtitle: 'Garden Landmark & Plaque',
      actionLabel: 'Examine Brass Sundial',
      kind: 'examine',
      x: 48,
      y: gardenY + 1.2,
      z: 8,
      radius: 3.6,
      bodyText:
        'An engraved brass sundial measuring valley sunlight across four seasons. Around its base bloom terraced lavender, golden marigold, and silverleaf beds.',
      details: [
        'Inscription: "Every thriving world begins with a single planted valley."',
        'Future botanical crafting & garden gathering systems will connect here.',
      ],
      locationId: 'loc-botanical-gardens',
      xpReward: 25,
    });

    // ------------------------------------------------------------------------
    // 8. HIDDEN LOCATION 1: WHISPERING FALLS GROTTO & CASCADE WATERFALL
    // ------------------------------------------------------------------------
    const waterfallGroup = new THREE.Group();
    waterfallGroup.position.set(-16, 0, -54);

    // Cliff rock boulders framing the cascade
    const cliffRockMat = new THREE.MeshStandardMaterial({ color: '#5A6577', roughness: 0.9 });
    for (const [rx, ry, rz, sx, sy, sz] of [
      [-6, 4.5, -5, 5.2, 8.5, 4.8],
      [5.5, 4.2, -5.5, 4.8, 7.8, 4.4],
      [-1, 6.2, -8, 6.5, 9.5, 5.0],
      [-8.5, 2.2, 1.5, 3.6, 4.2, 3.4],
    ]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), cliffRockMat);
      rock.position.set(rx, ry, rz);
      rock.scale.set(sx, sy, sz);
      waterfallGroup.add(rock);
    }

    // Animated cascading waterfall sheet
    const wfSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 11.5, 6, 12),
      new THREE.MeshStandardMaterial({
        color: '#9BE7FF',
        emissive: '#38BDF8',
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.78,
        roughness: 0.15,
        side: THREE.DoubleSide,
      })
    );
    wfSheet.position.set(0, 4.4, -4.6);
    wfSheet.rotation.x = 0.16;
    waterfallGroup.add(wfSheet);
    animatedProps.waterfallSheet = wfSheet;

    // Rising waterfall mist spray particles
    const sprayCount = 64;
    const sprayPos = new Float32Array(sprayCount * 3);
    for (let i = 0; i < sprayCount; i++) {
      sprayPos[i * 3] = (Math.random() - 0.5) * 6.5;
      sprayPos[i * 3 + 1] = Math.random() * 2.4;
      sprayPos[i * 3 + 2] = -2.2 + (Math.random() - 0.5) * 3.0;
    }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
    const sprayPts = new THREE.Points(
      sprayGeo,
      new THREE.PointsMaterial({
        color: '#E0F7FF',
        size: 0.45,
        transparent: true,
        opacity: 0.65,
      })
    );
    waterfallGroup.add(sprayPts);
    animatedProps.waterfallSpray = sprayPts;

    // Hidden Azure Lumina Crystal Cluster inside Grotto alcove
    const grottoCrystals = new THREE.Group();
    const grottoGroundY = sampleValleyTerrainHeight(-20, -49);
    grottoCrystals.position.set(-4.2, Math.max(0.4, grottoGroundY), 4.6);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.75,
      roughness: 0.12,
      metalness: 0.25,
      clearcoat: 1,
    });
    for (const [cx, cy, cz, h, tilt] of [
      [0, 1.1, 0, 2.2, 0.08],
      [-0.7, 0.75, 0.4, 1.5, -0.35],
      [0.65, 0.85, -0.3, 1.7, 0.28],
    ]) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat);
      shard.scale.set(0.7, h, 0.7);
      shard.position.set(cx, cy, cz);
      shard.rotation.z = tilt;
      grottoCrystals.add(shard);
    }
    const grottoLight = new THREE.PointLight('#38BDF8', 4.5, 16, 1.8);
    grottoLight.position.set(0, 1.8, 0);
    grottoCrystals.add(grottoLight);
    waterfallGroup.add(grottoCrystals);
    animatedProps.grottoCrystalGroup = grottoCrystals;

    setShadow(waterfallGroup, true, true);
    group.add(waterfallGroup);

    interactables.push({
      id: 'int-grotto-crystal',
      title: 'Whispering Lumina Crystal',
      subtitle: 'Hidden Exploration Discovery',
      actionLabel: 'Examine Lumina Crystal',
      kind: 'discover-location',
      x: -20.2,
      y: Math.max(1, grottoGroundY + 1),
      z: -49.4,
      radius: 4.4,
      bodyText:
        'You uncovered the hidden Whispering Falls Grotto! Warm resonant vibrations pulse through these rare azure quartz spires—believed to power Zynora’s ancient regional portals.',
      details: [
        'Hidden Discovery: Whispering Falls Grotto (1 of 2)',
        'Future Mystery & Fantasy Kingdom quests will reference this crystal formation.',
      ],
      locationId: 'loc-whispering-grotto',
      xpReward: 75,
    });

    // ------------------------------------------------------------------------
    // 9. HIDDEN LOCATION 2: HIGHRIDGE STARLIGHT OVERLOOK (SW HILL CREST)
    // ------------------------------------------------------------------------
    const overlookY = sampleValleyTerrainHeight(-50, 40);
    const overlookGroup = new THREE.Group();
    overlookGroup.position.set(-50, overlookY, 40);

    const overlookFloor = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.8, 0.35, 24), cobbleMat);
    overlookFloor.position.y = 0.05;
    const obeliskBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 1.8), trimStoneMat);
    obeliskBase.position.set(0, 0.65, -2.4);
    const obeliskShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.68, 4.6, 4), trimStoneMat);
    obeliskShaft.rotation.y = Math.PI / 4;
    obeliskShaft.position.set(0, 3.2, -2.4);
    const obeliskTip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: '#67E8F9',
        emissive: '#22D3EE',
        emissiveIntensity: 0.7,
        roughness: 0.15,
        metalness: 0.6,
      })
    );
    obeliskTip.position.set(0, 5.85, -2.4);

    // Brass Observatory Telescope on Tripod facing the valley
    const telescope = new THREE.Group();
    telescope.position.set(2.4, 0.25, 1.2);
    telescope.rotation.y = -Math.PI * 0.72;
    const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.45, 1.35, 6), darkIronMat);
    tripod.position.y = 0.68;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 1.35, 12), goldInlayMat);
    tube.rotation.x = Math.PI / 2 - 0.18;
    tube.position.set(0, 1.45, 0);
    telescope.add(tripod, tube);

    overlookGroup.add(overlookFloor, obeliskBase, obeliskShaft, obeliskTip, telescope);
    setShadow(overlookGroup);
    group.add(overlookGroup);
    circleColliders.push({ id: 'col-obelisk', x: -50, z: 37.6, radius: 1.3 });

    interactables.push({
      id: 'int-overlook-telescope',
      title: 'Highridge Starlight Obelisk & Telescope',
      subtitle: 'Hidden Hilltop Panorama',
      actionLabel: 'Look Through Valley Telescope',
      kind: 'discover-location',
      x: -47.6,
      y: overlookY + 1.2,
      z: 41.2,
      radius: 4.5,
      bodyText:
        'Through the brass lenses of Highridge Overlook, the entire tapestry of Zynora Central Valley stretches below—from Sunstone Fountain and the Silverwind River bridges to the snow-crowned passes leading into distant lands.',
      details: [
        'Hidden Discovery: Highridge Starlight Overlook (2 of 2)',
        'Elevation: +8.2m above valley river basin',
      ],
      locationId: 'loc-highridge-overlook',
      xpReward: 75,
    });

    // ------------------------------------------------------------------------
    // 10. FRONTIER ARCHWAYS PREVIEWING FUTURE REGIONS (COMING SOON)
    // ------------------------------------------------------------------------
    const buildFrontierGate = (
      id: string,
      x: number,
      z: number,
      rotY: number,
      futureName: string,
      futureId:
        | 'modern-city'
        | 'forest-region'
        | 'village-region'
        | 'fantasy-kingdom'
        | 'island-paradise',
      accentHex: string
    ) => {
      const gy = sampleValleyTerrainHeight(x, z);
      const gate = new THREE.Group();
      gate.position.set(x, gy, z);
      gate.rotation.y = rotY;
      const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.4, 1.2), trimStoneMat);
      pillarL.position.set(-2.6, 2.7, 0);
      const pillarR = pillarL.clone();
      pillarR.position.x = 2.6;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.1, 1.4), trimStoneMat);
      lintel.position.set(0, 5.6, 0);
      const crest = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.55,
          roughness: 0.2,
          metalness: 0.7,
        })
      );
      crest.position.set(0, 6.7, 0);
      gate.add(pillarL, pillarR, lintel, crest);
      setShadow(gate);
      group.add(gate);
      circleColliders.push(
        { id: `col-${id}-l`, x: x - Math.cos(rotY) * 2.6, z: z + Math.sin(rotY) * 2.6, radius: 0.9 },
        { id: `col-${id}-r`, x: x + Math.cos(rotY) * 2.6, z: z - Math.sin(rotY) * 2.6, radius: 0.9 }
      );

      interactables.push({
        id: `int-gate-${id}`,
        title: `${futureName} Region Portal`,
        subtitle: 'Active Inter-Region Waygate',
        actionLabel: `Travel to ${futureName}`,
        kind: 'region-portal',
        x,
        y: gy + 1.5,
        z,
        radius: 4.8,
        targetRegionId: futureId,
        futureRegionId: futureId,
        bodyText: `This glowing stone portal connects Zynora Central Valley directly to ${futureName}. Step through to load ${futureName} seamlessly with your avatar and AI companion.`,
        details: [
          `Destination: ${futureName} (Unlocked & Playable)`,
          'You can also travel between all 6 regions anytime from the World Atlas (M).',
        ],
      });
    };

    buildFrontierGate('modern-city', 66, -34, -0.5, 'Zynora City', 'modern-city', '#38BDF8');
    buildFrontierGate('fantasy', 2, -66, 0, 'Aethelgard Fantasy Kingdom', 'fantasy-kingdom', '#A855F7');
    buildFrontierGate('forest', -64, -18, 1.35, 'Emerald Wilds Forest', 'forest-region', '#22C55E');
    buildFrontierGate('village', 64, 34, -1.9, 'Hearthstone Village Network', 'village-region', '#F59E0B');
    buildFrontierGate('island', -6, 68, Math.PI, 'Coralhaven Island Paradise', 'island-paradise', '#06B6D4');

    // ------------------------------------------------------------------------
    // 11. INSTANCED VALLEY VEGETATION (OAKS, ALPINE PINES, ROCKS & WILDFLOWERS)
    // ------------------------------------------------------------------------
    onProgress?.('Populating forests, wildflowers & drifting clouds...', 88);

    const oakPositions: { x: number; y: number; z: number; s: number }[] = [];
    const pinePositions: { x: number; y: number; z: number; s: number }[] = [];
    const rockPositions: { x: number; y: number; z: number; s: number }[] = [];
    const flowerPositions: { x: number; y: number; z: number; color: string }[] = [];

    let rngSeed = 42091;
    const rng = () => {
      rngSeed = (rngSeed * 16807) % 2147483647;
      return (rngSeed - 1) / 2147483646;
    };

    const isClearOfSettlement = (tx: number, tz: number) => {
      if (Math.hypot(tx, tz - 2) < 17.5) return false; // Sunstone plaza
      if (tx > -11 && tx < 11 && tz > -34 && tz < -15) return false; // Wayfarer hall
      if (Math.hypot(tx + 20, tz + 6) < 7.5) return false; // Bakery
      if (Math.hypot(tx + 18, tz - 14) < 7.5) return false; // Archive
      if (Math.hypot(tx - 11, tz + 14) < 7.2) return false; // Weaver
      if (Math.hypot(tx - 48, tz - 8) < 10.5) return false; // Pergola
      if (Math.hypot(tx - 53, tz + 3) < 8.0) return false; // Greenhouse
      if (Math.hypot(tx + 50, tz - 40) < 9.5) return false; // Overlook
      if (Math.abs(tx - riverCenterX(tz)) < riverHalfWidth(tz) + 2.8) return false; // River
      if (Math.abs(tz - 2) < 4.5 && tx > 8 && tx < 42) return false; // Main bridge road
      return true;
    };

    for (let i = 0; i < 240; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 19 + rng() * 68;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      if (!isClearOfSettlement(tx, tz)) continue;
      const ty = sampleValleyTerrainHeight(tx, tz);
      if (ty < 0.2 || ty > 12) continue;

      const scale = 0.85 + rng() * 0.45;
      if (tz < -14 || dist > 56) {
        pinePositions.push({ x: tx, y: ty, z: tz, s: scale });
      } else {
        oakPositions.push({ x: tx, y: ty, z: tz, s: scale });
      }
      if (dist < 76) {
        circleColliders.push({ id: `col-tree-${i}`, x: tx, z: tz, radius: 0.72 * scale });
      }
    }

    // Instanced Broadleaf Oaks (Trunk + Lower Crown + Upper Crown)
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#64442C', roughness: 0.92 });
    const oakLeafMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.84 });

    if (oakPositions.length > 0) {
      const oakTrunks = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.24, 0.42, 3.4, 7),
        trunkMat,
        oakPositions.length
      );
      const oakCrownsA = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(2.1, 1),
        oakLeafMat,
        oakPositions.length
      );
      const oakCrownsB = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(1.55, 1),
        oakLeafMat,
        oakPositions.length
      );

      oakPositions.forEach((p, idx) => {
        dummy.position.set(p.x, p.y + 1.6 * p.s, p.z);
        dummy.scale.set(p.s, p.s, p.s);
        dummy.rotation.set(0, idx * 1.1, 0);
        dummy.updateMatrix();
        oakTrunks.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, p.y + 3.9 * p.s, p.z);
        dummy.scale.set(p.s * 1.05, p.s * 0.88, p.s * 1.05);
        dummy.updateMatrix();
        oakCrownsA.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x + 0.75 * p.s, p.y + 4.7 * p.s, p.z - 0.45 * p.s);
        dummy.scale.set(p.s, p.s * 0.9, p.s);
        dummy.updateMatrix();
        oakCrownsB.setMatrixAt(idx, dummy.matrix);

        const palette = ['#3C7A46', '#4E8F4B', '#60994B', '#3E703E'];
        tint.set(palette[idx % palette.length]);
        oakCrownsA.setColorAt(idx, tint);
        oakCrownsB.setColorAt(idx, tint.clone().offsetHSL(0.02, 0.04, 0.06));
      });
      oakTrunks.computeBoundingSphere();
      oakCrownsA.computeBoundingSphere();
      oakCrownsB.computeBoundingSphere();
      setShadow(oakTrunks);
      setShadow(oakCrownsA);
      setShadow(oakCrownsB);
      group.add(oakTrunks, oakCrownsA, oakCrownsB);
    }

    // Instanced Alpine Pines (Trunk + 2 Tiered Cones)
    const pineLeafMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.86 });
    if (pinePositions.length > 0) {
      const pineTrunks = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.18, 0.34, 3.2, 6),
        trunkMat,
        pinePositions.length
      );
      const pineTier1 = new THREE.InstancedMesh(
        new THREE.ConeGeometry(2.0, 3.8, 7),
        pineLeafMat,
        pinePositions.length
      );
      const pineTier2 = new THREE.InstancedMesh(
        new THREE.ConeGeometry(1.4, 3.1, 7),
        pineLeafMat,
        pinePositions.length
      );
      pinePositions.forEach((p, idx) => {
        dummy.position.set(p.x, p.y + 1.5 * p.s, p.z);
        dummy.scale.set(p.s, p.s, p.s);
        dummy.rotation.set(0, idx * 0.8, 0);
        dummy.updateMatrix();
        pineTrunks.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, p.y + 3.6 * p.s, p.z);
        dummy.updateMatrix();
        pineTier1.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, p.y + 5.5 * p.s, p.z);
        dummy.updateMatrix();
        pineTier2.setMatrixAt(idx, dummy.matrix);

        const palette = ['#255742', '#2E6A4E', '#1F4B3B', '#336E4E'];
        tint.set(palette[idx % palette.length]);
        pineTier1.setColorAt(idx, tint);
        pineTier2.setColorAt(idx, tint.clone().offsetHSL(0, 0.03, 0.05));
      });
      pineTrunks.computeBoundingSphere();
      pineTier1.computeBoundingSphere();
      pineTier2.computeBoundingSphere();
      setShadow(pineTrunks);
      setShadow(pineTier1);
      setShadow(pineTier2);
      group.add(pineTrunks, pineTier1, pineTier2);
    }

    // Riverside & Hillside Mossy Rocks
    for (let i = 0; i < 65; i++) {
      const rz = -74 + rng() * 148;
      const side = rng() > 0.5 ? 1 : -1;
      const rx = riverCenterX(rz) + side * (riverHalfWidth(rz) + 1.2 + rng() * 3.5);
      const ry = sampleValleyTerrainHeight(rx, rz);
      if (ry < -0.5) continue;
      rockPositions.push({ x: rx, y: ry, z: rz, s: 0.5 + rng() * 1.1 });
    }
    if (rockPositions.length > 0) {
      const rockInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.9, 1),
        cliffRockMat,
        rockPositions.length
      );
      rockPositions.forEach((p, idx) => {
        dummy.position.set(p.x, p.y + 0.25 * p.s, p.z);
        dummy.scale.set(p.s * 1.2, p.s * 0.72, p.s);
        dummy.rotation.set(idx * 0.4, idx * 1.2, 0);
        dummy.updateMatrix();
        rockInst.setMatrixAt(idx, dummy.matrix);
      });
      rockInst.computeBoundingSphere();
      setShadow(rockInst);
      group.add(rockInst);
    }

    // Meadow & Garden Wildflower Clusters
    const flowerPalette = ['#FDE047', '#F472B6', '#A78BFA', '#FB923C', '#FFFFFF', '#67E8F9'];
    for (let i = 0; i < 190; i++) {
      const fx = (rng() - 0.5) * 140;
      const fz = (rng() - 0.5) * 130;
      if (Math.hypot(fx, fz - 2) < 15.5) continue;
      if (Math.abs(fx - riverCenterX(fz)) < riverHalfWidth(fz) + 2) continue;
      const fy = sampleValleyTerrainHeight(fx, fz);
      if (fy < 0.6 || fy > 9.5) continue;
      flowerPositions.push({
        x: fx,
        y: fy,
        z: fz,
        color: flowerPalette[i % flowerPalette.length],
      });
    }
    if (flowerPositions.length > 0) {
      const flowerInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.19, 0),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.6 }),
        flowerPositions.length
      );
      flowerPositions.forEach((f, idx) => {
        dummy.position.set(f.x, f.y + 0.16, f.z);
        dummy.scale.set(1.2, 0.75, 1.2);
        dummy.rotation.set(0, idx, 0);
        dummy.updateMatrix();
        flowerInst.setMatrixAt(idx, dummy.matrix);
        tint.set(f.color);
        flowerInst.setColorAt(idx, tint);
      });
      flowerInst.computeBoundingSphere();
      group.add(flowerInst);
    }

    // ------------------------------------------------------------------------
    // 12. DRIFTING SKY CLOUDS & SUNLIT ATMOSPHERIC POLLEN MOTES
    // ------------------------------------------------------------------------
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.88,
    });
    for (let c = 0; c < 14; c++) {
      const cloud = new THREE.Group();
      const angle = (c / 14) * Math.PI * 2;
      const dist = 36 + (c % 4) * 26;
      cloud.position.set(Math.cos(angle) * dist, 42 + (c % 3) * 7, Math.sin(angle) * dist);
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(4.5 + p * 1.1, 10, 8), cloudMat);
        puff.scale.set(1.5, 0.52, 1.0);
        puff.position.set((p - 1) * 4.2, (p % 2) * 0.9, (p % 2) * 1.2);
        cloud.add(puff);
      }
      animatedProps.clouds.add(cloud);
    }
    group.add(animatedProps.clouds);

    const moteCount = isSoftwareGl ? 60 : 140;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (rng() - 0.5) * 120;
      motePositions[i * 3 + 1] = 2.0 + rng() * 14;
      motePositions[i * 3 + 2] = (rng() - 0.5) * 120;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const motePoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: '#FFF6CC',
        size: 0.24,
        transparent: true,
        opacity: 0.55,
      })
    );
    group.add(motePoints);
    animatedProps.dustMotes = motePoints;

    // ------------------------------------------------------------------------
    // 13. SANDBOX HARVEST NODES, FISHING PIER, DRIVABLE ROVER & VALLEY TIME TRIAL
    // ------------------------------------------------------------------------
    const valleyWoodNode = buildResourceNodeMesh('wood', !isSoftwareGl);
    valleyWoodNode.position.set(-14, sampleValleyTerrainHeight(-14, 24), 24);
    group.add(valleyWoodNode);

    const valleyStoneNode = buildResourceNodeMesh('stone', !isSoftwareGl);
    valleyStoneNode.position.set(14, sampleValleyTerrainHeight(14, -22), -22);
    group.add(valleyStoneNode);

    const overlookChest = buildTreasureChestMesh('#F59E0B', !isSoftwareGl);
    overlookChest.position.set(-53.2, sampleValleyTerrainHeight(-53.2, 41.5), 41.5);
    overlookChest.rotation.y = 0.8;
    group.add(overlookChest);

    const vehicleSpawns: VehicleSpawnSpec[] = [
      {
        id: 'valley-explorer-rover',
        name: 'Zynora Valley Rover',
        type: 'trail-rover',
        x: -11,
        z: 18,
        yaw: 0.45,
        bodyHex: '#0EA5E9',
        accentHex: '#F8FAFC',
      },
    ];

    const raceCourses: RaceCourseSpec[] = [
      {
        id: 'valley-horizon-trial',
        name: 'Valley Horizon Time Trial',
        description:
          'Cruise from Sunstone Plaza across the Grand Stone Arch Bridge, past the Botanical Gardens, and back!',
        checkpoints: [
          { x: 14, y: sampleCentralValleyHeight(14, 2) + 1.8, z: 2 },
          { x: 42, y: sampleCentralValleyHeight(42, 6) + 1.8, z: 6 },
          { x: 46, y: sampleCentralValleyHeight(46, -24) + 1.8, z: -24 },
          { x: 14, y: sampleCentralValleyHeight(14, -32) + 1.8, z: -32 },
          { x: -16, y: sampleCentralValleyHeight(-16, -20) + 1.8, z: -20 },
          { x: 0, y: sampleCentralValleyHeight(0, 14) + 1.8, z: 14 },
        ],
      },
    ];

    interactables.push(
      {
        id: 'valley-harvest-wood',
        title: 'Central Valley Oak Stack',
        subtitle: 'Gatherable Building Resource',
        actionLabel: 'Collect Oak Wood (+6 Wood)',
        kind: 'harvest',
        x: -14,
        y: sampleValleyTerrainHeight(-14, 24) + 1.1,
        z: 24,
        radius: 3.4,
        resourceId: 'wood',
        resourceAmount: 6,
        xpReward: 15,
        bodyText: 'Fresh oak planks ready for Sandbox Build Mode (press B anywhere in Zynora World).',
      },
      {
        id: 'valley-harvest-stone',
        title: 'Silverwind Limestone Vein',
        subtitle: 'Gatherable Building Resource',
        actionLabel: 'Mine Limestone (+6 Stone)',
        kind: 'harvest',
        x: 14,
        y: sampleValleyTerrainHeight(14, -22) + 1.1,
        z: -22,
        radius: 3.4,
        resourceId: 'stone',
        resourceAmount: 6,
        xpReward: 15,
        bodyText: 'Smooth valley limestone for crafting Marble, Glass, and Castle Towers.',
      },
      {
        id: 'valley-river-fishing',
        title: 'Silverwind Boathouse Pier',
        subtitle: 'Peaceful River Fishing',
        actionLabel: 'Fish in Silverwind River',
        kind: 'fish',
        x: pierX + 2.8,
        y: 1.2,
        z: 24,
        radius: 4.2,
        locationId: 'loc-silverwind-river',
        xpReward: 25,
        bodyText: 'Cast a line off the wooden boathouse dock to catch Silverwind Trout and River Carp.',
      },
      {
        id: 'valley-overlook-treasure',
        title: 'Cartographer’s Summit Chest',
        subtitle: 'Hidden Hilltop Treasure',
        actionLabel: 'Open Summit Treasure',
        kind: 'treasure',
        x: -53.2,
        y: sampleValleyTerrainHeight(-53.2, 41.5) + 0.9,
        z: 41.5,
        radius: 3.6,
        treasureId: 'valley-overlook-chest',
        resourceId: 'crystal',
        resourceAmount: 4,
        xpReward: 85,
        bodyText:
          'You discovered the Cartographer’s brass-bound chest perched atop Highridge Starlight Overlook!',
      },
      {
        id: 'valley-race-start',
        title: 'Valley Horizon Time Trial',
        subtitle: '6-Checkpoint Valley Circuit',
        actionLabel: 'Start Valley Time Trial',
        kind: 'race',
        x: -7.5,
        y: sampleValleyTerrainHeight(-7.5, 16) + 1.2,
        z: 16,
        radius: 3.8,
        raceCourseId: 'valley-horizon-trial',
        bodyText:
          'Hop in the Zynora Valley Rover (F) or sprint across the river bridges through 6 glowing gates!',
      }
    );

    onProgress?.('Central Valley ready!', 100);

    // ------------------------------------------------------------------------
    // PER-FRAME ANIMATION UPDATE & CLEAN DISPOSAL
    // ------------------------------------------------------------------------
    let doorOpenAngle = 0;

    return {
      id: 'central-valley',
      group,
      interactables,
      locations: CENTRAL_VALLEY_LOCATIONS,
      circleColliders,
      boxColliders,
      vehicleSpawns,
      raceCourses,
      sampleHeight: sampleCentralValleyHeight,
      isBlockedWater: isDeepRiverWater,
      defaultTrailName: 'Central Valley Trail',
      update(dt, elapsed, playerPos, isNight) {
        // 1. Fountain jets & ripples
        animatedProps.fountainJets.forEach((jet, i) => {
          const pulse = 0.88 + Math.sin(elapsed * 5.2 + i * 1.4) * 0.14;
          jet.scale.set(1, pulse, 1);
        });
        animatedProps.fountainRipples.forEach((rip, i) => {
          const cycle = ((elapsed * 0.65 + i * 0.5) % 1);
          const s = 0.75 + cycle * 1.35;
          rip.scale.set(s, s, 1);
          (rip.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.5;
        });

        // 2. River shimmer & rowboat gentle bobbing
        animatedProps.riverMesh.position.y = -0.34 + Math.sin(elapsed * 1.4) * 0.035;
        if (animatedProps.rowboat) {
          animatedProps.rowboat.position.y = -0.22 + Math.sin(elapsed * 1.9) * 0.06;
          animatedProps.rowboat.rotation.z = Math.sin(elapsed * 1.4) * 0.045;
        }

        // 3. Waterfall mist spray drift
        if (animatedProps.waterfallSpray) {
          const attr = animatedProps.waterfallSpray.geometry.attributes
            .position as THREE.BufferAttribute;
          for (let i = 0; i < attr.count; i++) {
            let y = attr.getY(i) + dt * 1.25;
            if (y > 2.8) y = 0.1;
            attr.setY(i, y);
          }
          attr.needsUpdate = true;
        }

        // 4. Wayfarer Hall automatic proximity doors & cozy flickering hearth
        const distToDoor = Math.hypot(playerPos.x - 0, playerPos.z - -19.5);
        const targetAngle = distToDoor < 5.2 ? 1.32 : 0;
        doorOpenAngle = THREE.MathUtils.damp(doorOpenAngle, targetAngle, 5.5, dt);
        if (animatedProps.doorLeft && animatedProps.doorRight) {
          animatedProps.doorLeft.rotation.y = -doorOpenAngle;
          animatedProps.doorRight.rotation.y = doorOpenAngle;
        }
        if (animatedProps.hearthLight && animatedProps.hearthFlame) {
          const flicker = 0.92 + Math.sin(elapsed * 11.3) * 0.08 + Math.cos(elapsed * 17.1) * 0.05;
          animatedProps.hearthLight.intensity = 5.0 * flicker;
          animatedProps.hearthFlame.scale.set(1, flicker, 1);
        }

        // 5. Grotto crystal gentle pulse
        if (animatedProps.grottoCrystalGroup) {
          animatedProps.grottoCrystalGroup.rotation.y = Math.sin(elapsed * 0.5) * 0.06;
        }

        // 6. Clouds & golden sun motes drift
        animatedProps.clouds.rotation.y = elapsed * 0.008;
        animatedProps.dustMotes.rotation.y = elapsed * 0.015;

        // 7. Lanterns & cottage windows brighten warmly at dusk/night
        const targetGlow = isNight ? 1.55 : 0.35;
        for (let i = 0; i < lanternGlowMeshes.length; i++) {
          const mat = lanternGlowMeshes[i].material as THREE.MeshStandardMaterial;
          if (mat.emissiveIntensity !== targetGlow) {
            mat.emissiveIntensity = targetGlow;
          }
        }
      },
      dispose() {
        disposeSceneSubtree(group);
      },
    };
  },
};
