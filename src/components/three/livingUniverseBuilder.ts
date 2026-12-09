import * as THREE from 'three';
import { WORLD_RELICS } from '../../data/livingUniverseZones';
import type { UniverseZoneId, WorldInteractablePrompt } from '../../types/universe';

export interface WorldCollider {
  x: number;
  z: number;
  radius: number;
}

export interface WorldInteractableNode extends WorldInteractablePrompt {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface LivingUniverseSceneHandles {
  root: THREE.Group;
  colliders: WorldCollider[];
  interactables: WorldInteractableNode[];
  relicMeshes: Map<string, THREE.Group>;
  runeMeshes: Map<string, { crystal: THREE.Mesh; ring: THREE.Mesh }>;
  doorPanels: { left: THREE.Mesh; right: THREE.Mesh };
  chestLid: THREE.Group;
  floatingRings: THREE.Mesh[];
  waterfallTex: THREE.CanvasTexture;
  riverTex: THREE.CanvasTexture;
  motes: THREE.InstancedMesh;
  moteBase: { x: number; y: number; z: number; phase: number }[];
  groundHeightAt: (x: number, z: number) => number;
  dispose: () => void;
}

/**
 * Smooth terrain elevation + Fantasy Island sky-bridge ramp + Adventure ledges.
 * Guarantees characters and landmarks stay cleanly grounded everywhere.
 */
export function groundHeightAt(x: number, z: number): number {
  // Fantasy Island elevated plateau (South, z > 36) & glowing sky-bridge ramp (z 24..40, |x| < 5)
  if (z >= 24 && z <= 40 && Math.abs(x) <= 5.2) {
    const t = THREE.MathUtils.clamp((z - 24) / 16, 0, 1);
    return t * 3.2;
  }
  const distFantasy = Math.hypot(x, z - 52);
  if (distFantasy <= 17.5) {
    return 3.2;
  }

  // Social Plaza central showcase stage slight elevation
  const distStage = Math.hypot(x, z + 5);
  if (distStage <= 5.2) {
    return 0.42;
  }

  // Nature Valley gentle rolling hills (East, x > 32)
  if (x > 30) {
    const valleyFade = THREE.MathUtils.clamp((x - 30) / 14, 0, 1);
    const hill =
      Math.sin(x * 0.08) * Math.cos(z * 0.09) * 0.55 +
      Math.max(0, (x - 56) * 0.14);
    return Math.max(0, hill * valleyFade);
  }

  // Adventure Zone gentle canyon undulations (West, x < -32)
  if (x < -30) {
    const fade = THREE.MathUtils.clamp((-30 - x) / 14, 0, 1);
    const ridge = Math.abs(Math.sin(x * 0.09) * Math.cos(z * 0.09)) * 0.48;
    return ridge * fade;
  }

  return 0;
}

function createWaterCanvasTexture(vertical: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, vertical ? 0 : 128, vertical ? 128 : 0);
  grad.addColorStop(0, '#0EA5E9');
  grad.addColorStop(0.5, '#38BDF8');
  grad.addColorStop(1, '#22D3EE');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 24; i++) {
    const x = (i * 29) % 120;
    const y = (i * 19) % 120;
    ctx.fillRect(x, y, vertical ? 5 : 22, vertical ? 24 : 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

function createGroundGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#182436';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(148,163,184,0.09)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  return tex;
}

export function buildLivingUniverseScene(): LivingUniverseSceneHandles {
  const root = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const interactables: WorldInteractableNode[] = [];
  const relicMeshes = new Map<string, THREE.Group>();
  const runeMeshes = new Map<string, { crystal: THREE.Mesh; ring: THREE.Mesh }>();
  const floatingRings: THREE.Mesh[] = [];

  const groundTex = createGroundGridTexture();
  const waterfallTex = createWaterCanvasTexture(true);
  const riverTex = createWaterCanvasTexture(false);

  // Shared calibrated PBR materials
  const plazaStoneMat = new THREE.MeshStandardMaterial({
    color: '#222B45',
    roughness: 0.45,
    metalness: 0.2,
  });
  const pathMat = new THREE.MeshStandardMaterial({
    color: '#2B3657',
    roughness: 0.52,
    metalness: 0.14,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#22D3EE',
    emissive: '#22D3EE',
    emissiveIntensity: 1.0,
    roughness: 0.18,
  });
  const violetGlowMat = new THREE.MeshStandardMaterial({
    color: '#8B5CF6',
    emissive: '#7C5CFF',
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    emissive: '#F59E0B',
    emissiveIntensity: 0.9,
    roughness: 0.22,
  });
  const emeraldGlowMat = new THREE.MeshStandardMaterial({
    color: '#34D399',
    emissive: '#10B981',
    emissiveIntensity: 0.85,
    roughness: 0.22,
  });
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: '#334155',
    roughness: 0.28,
    metalness: 0.78,
    clearcoat: 0.5,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#38BDF8',
    roughness: 0.1,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.58,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#784A2A',
    roughness: 0.85,
    metalness: 0.02,
  });
  const canyonRockMat = new THREE.MeshStandardMaterial({
    color: '#7C4D3A',
    roughness: 0.9,
    metalness: 0.04,
  });
  const valleyGrassMat = new THREE.MeshStandardMaterial({
    color: '#1E5641',
    roughness: 0.88,
    metalness: 0.02,
  });

  // ============================================================================
  // BASE TERRAIN (170x170 displaced subtly by zone)
  // ============================================================================
  const terrainGeo = new THREE.PlaneGeometry(176, 176, 68, 68);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    // Keep Fantasy Island pit slightly lowered under floating islands
    const distF = Math.hypot(vx, vz - 52);
    if (distF < 24) {
      posAttr.setY(i, -1.6);
    } else if (vx > 30) {
      const fade = THREE.MathUtils.clamp((vx - 30) / 14, 0, 1);
      const h = Math.sin(vx * 0.08) * Math.cos(vz * 0.09) * 0.55 + Math.max(0, (vx - 56) * 0.14);
      posAttr.setY(i, Math.max(0, h * fade));
    } else if (vx < -30) {
      const fade = THREE.MathUtils.clamp((-30 - vx) / 14, 0, 1);
      posAttr.setY(i, Math.abs(Math.sin(vx * 0.09) * Math.cos(vz * 0.09)) * 0.48 * fade);
    }
  }
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.82,
      metalness: 0.08,
    })
  );
  terrain.receiveShadow = true;
  root.add(terrain);

  // Connecting luminous walkways from Social Plaza to all 4 outer zones
  const makeRoad = (w: number, l: number, x: number, z: number) => {
    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, l), pathMat);
    road.position.set(x, 0.04, z);
    road.receiveShadow = true;
    root.add(road);
  };
  makeRoad(5.5, 36, 0, -24); // North -> Central City
  makeRoad(34, 5.5, 24, 0); // East -> Nature Valley
  makeRoad(34, 5.5, -24, 0); // West -> Adventure Zone
  makeRoad(5.5, 16, 0, 17); // South -> Fantasy Skybridge

  // ============================================================================
  // AREA E — SOCIAL PLAZA (CENTER: 0, 0)
  // ============================================================================
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 18.2, 0.18, 48), plazaStoneMat);
  plazaDisc.position.set(0, 0.09, 0);
  plazaDisc.receiveShadow = true;
  root.add(plazaDisc);

  const plazaRim = new THREE.Mesh(new THREE.TorusGeometry(17.2, 0.12, 10, 64), cyanGlowMat);
  plazaRim.rotation.x = Math.PI / 2;
  plazaRim.position.set(0, 0.2, 0);
  root.add(plazaRim);

  // Avatar & Pet Showcase Stage
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.6, 0.42, 32), steelMat);
  stage.position.set(0, 0.21, -5);
  stage.receiveShadow = true;
  stage.castShadow = true;
  root.add(stage);

  const stageRing = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.08, 10, 48), violetGlowMat);
  stageRing.rotation.x = Math.PI / 2;
  stageRing.position.set(0, 0.44, -5);
  root.add(stageRing);

  // Showcase arch behind stage
  const stageArch = new THREE.Mesh(
    new THREE.TorusGeometry(4.6, 0.2, 12, 36, Math.PI),
    steelMat
  );
  stageArch.position.set(0, 0.42, -9.2);
  stageArch.castShadow = true;
  root.add(stageArch);

  interactables.push({
    id: 'plaza-stage',
    label: 'Avatar & Pet Showcase Stage',
    actionLabel: 'Strike a Celebration Pose',
    kind: 'stage',
    zoneId: 'social-plaza',
    description: 'Celebrate with your AI Pet on the Social Plaza center stage!',
    x: 0,
    y: 0.42,
    z: -5,
    radius: 5.8,
  });

  // Activity Kiosk & Multiplayer Presence Beacon
  const kioskBase = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.4, 16), steelMat);
  kioskBase.position.set(-9, 0.7, 4);
  kioskBase.castShadow = true;
  const kioskScreen = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 0.14), cyanGlowMat);
  kioskScreen.position.set(-9, 2.0, 4);
  kioskScreen.rotation.y = 0.45;
  root.add(kioskBase, kioskScreen);
  colliders.push({ x: -9, z: 4, radius: 1.3 });
  interactables.push({
    id: 'plaza-kiosk',
    label: 'Zynora Activity Kiosk',
    actionLabel: 'Open Universe Challenges',
    kind: 'kiosk',
    zoneId: 'social-plaza',
    description: 'View all 5 zones, Relic progress, and unlockable rewards.',
    x: -9,
    y: 1.2,
    z: 4,
    radius: 3.4,
  });

  // Multiplayer-Ready Presence Beacon (East Plaza)
  const beaconPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, 1.2, 12), steelMat);
  beaconPedestal.position.set(9, 0.6, 4);
  const beaconCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), violetGlowMat);
  beaconCore.position.set(9, 2.1, 4);
  root.add(beaconPedestal, beaconCore);
  colliders.push({ x: 9, z: 4, radius: 1.2 });
  interactables.push({
    id: 'multiplayer-beacon',
    label: 'Social Presence Beacon',
    actionLabel: 'Inspect Room Status',
    kind: 'sign',
    zoneId: 'social-plaza',
    description:
      'Multiplayer presence hooks are installed (local solo exploration is active until multiplayer servers connect).',
    x: 9,
    y: 1.4,
    z: 4,
    radius: 3.2,
  });

  // ============================================================================
  // AREA A — ZYNORA CENTRAL CITY (NORTH: 0, -48)
  // ============================================================================
  const cityPlaza = new THREE.Mesh(new THREE.BoxGeometry(36, 0.16, 32), plazaStoneMat);
  cityPlaza.position.set(0, 0.08, -48);
  cityPlaza.receiveShadow = true;
  root.add(cityPlaza);

  // Futuristic Glass & Steel Skyscrapers
  const towerSpecs: [number, number, number, number, number][] = [
    [-13, -58, 7, 22, 7],
    [13, -58, 7, 26, 7],
    [-16, -42, 6, 15, 6],
    [16, -42, 6, 17, 6],
    [0, -64, 11, 30, 8],
  ];
  for (const [tx, tz, tw, th, td] of towerSpecs) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), steelMat);
    body.position.set(tx, th / 2, tz);
    body.castShadow = true;
    body.receiveShadow = true;
    const glassBand = new THREE.Mesh(
      new THREE.BoxGeometry(tw + 0.14, th * 0.72, td + 0.14),
      glassMat
    );
    glassBand.position.set(tx, th * 0.54, tz);
    const roofNeon = new THREE.Mesh(
      new THREE.BoxGeometry(tw + 0.24, 0.32, td + 0.24),
      tz < -60 ? cyanGlowMat : violetGlowMat
    );
    roofNeon.position.set(tx, th + 0.16, tz);
    root.add(body, glassBand, roofNeon);
    colliders.push({ x: tx, z: tz, radius: Math.max(tw, td) * 0.58 });
  }

  // Interactive Creator Hub Sliding Glass Door at (0, -57.5)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.4, 0.5), steelMat);
  doorFrame.position.set(0, 2.2, -59.5);
  const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.6, 0.18), glassMat);
  doorLeft.position.set(-0.98, 1.85, -59.35);
  const doorRight = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.6, 0.18), glassMat);
  doorRight.position.set(0.98, 1.85, -59.35);
  root.add(doorFrame, doorLeft, doorRight);
  interactables.push({
    id: 'door-city-hub',
    label: 'Zynora Creator Hub Doors',
    actionLabel: 'Slide Glass Doors',
    kind: 'door',
    zoneId: 'central-city',
    description: 'Automated futuristic glass entrance to the Central City Spire.',
    x: 0,
    y: 1.6,
    z: -57.8,
    radius: 4.2,
  });

  // Hover-Tram Neon Archway over North entrance
  const tramArch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.28, 10, 32, Math.PI), cyanGlowMat);
  tramArch.position.set(0, 0.2, -32);
  root.add(tramArch);

  // ============================================================================
  // AREA B — NATURE VALLEY (EAST: 52, 0)
  // ============================================================================
  const valleyPad = new THREE.Mesh(new THREE.CircleGeometry(24, 36), valleyGrassMat);
  valleyPad.rotation.x = -Math.PI / 2;
  valleyPad.position.set(52, 0.05, 0);
  valleyPad.receiveShadow = true;
  root.add(valleyPad);

  // Mountain Ridge Backdrop
  const mountainMat = new THREE.MeshStandardMaterial({
    color: '#2F4649',
    roughness: 0.92,
    metalness: 0.04,
  });
  const peaks: [number, number, number, number][] = [
    [70, -14, 12, 18],
    [72, 2, 14, 22],
    [68, 16, 11, 16],
  ];
  for (const [mx, mz, mr, mh] of peaks) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), mountainMat);
    peak.position.set(mx, mh / 2 - 0.5, mz);
    peak.castShadow = true;
    root.add(peak);
    colliders.push({ x: mx, z: mz, radius: mr * 0.72 });
  }

  // Animated Waterfall & River
  const waterfallMat = new THREE.MeshStandardMaterial({
    map: waterfallTex,
    emissive: '#0EA5E9',
    emissiveIntensity: 0.45,
    roughness: 0.15,
    transparent: true,
    opacity: 0.88,
  });
  const waterfall = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 13), waterfallMat);
  waterfall.position.set(63.2, 6.2, -3);
  waterfall.rotation.y = -Math.PI / 2;
  root.add(waterfall);

  const riverMat = new THREE.MeshStandardMaterial({
    map: riverTex,
    emissive: '#0284C7',
    emissiveIntensity: 0.35,
    roughness: 0.14,
  });
  const river = new THREE.Mesh(new THREE.BoxGeometry(24, 0.12, 5.2), riverMat);
  river.position.set(52, 0.12, -3);
  root.add(river);

  // Wooden Valley Bridge across river
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 6.8), woodMat);
  bridgeDeck.position.set(46, 0.32, -3);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  root.add(bridgeDeck);

  // Instanced Pine & Sakura Forest Groves
  const treeCoords: [number, number, boolean][] = [
    [40, -14, false],
    [45, -18, true],
    [54, -17, false],
    [42, 12, true],
    [49, 16, false],
    [58, 13, true],
    [38, 17, false],
    [60, 7, false],
    [47, 9, true],
    [55, 18, false],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.4, 8);
  const canopyGeo = new THREE.ConeGeometry(1.75, 4.2, 8);
  const trunks = new THREE.InstancedMesh(trunkGeo, woodMat, treeCoords.length);
  const canopies = new THREE.InstancedMesh(
    canopyGeo,
    new THREE.MeshStandardMaterial({ color: '#10B981', roughness: 0.78 }),
    treeCoords.length
  );
  const dummy = new THREE.Object3D();
  treeCoords.forEach(([tx, tz, isSakura], idx) => {
    const gy = groundHeightAt(tx, tz);
    dummy.position.set(tx, gy + 1.2, tz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, gy + 3.8, tz);
    dummy.scale.set(isSakura ? 1.15 : 1, isSakura ? 0.88 : 1.05, isSakura ? 1.15 : 1);
    dummy.updateMatrix();
    canopies.setMatrixAt(idx, dummy.matrix);
    canopies.setColorAt(idx, new THREE.Color(isSakura ? '#F472B6' : '#10B981'));
    colliders.push({ x: tx, z: tz, radius: 0.85 });
  });
  trunks.castShadow = true;
  canopies.castShadow = true;
  root.add(trunks, canopies);

  // Nature Discovery Sign
  const naturePost = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.8, 0.25), woodMat);
  naturePost.position.set(42, 0.9, 5);
  const natureBoard = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 0.14), emeraldGlowMat);
  natureBoard.position.set(42, 1.9, 5);
  root.add(naturePost, natureBoard);
  interactables.push({
    id: 'sign-nature-valley',
    label: 'Nature Valley Trail Marker',
    actionLabel: 'Read Valley Lore',
    kind: 'sign',
    zoneId: 'nature-valley',
    description:
      'Follow the glowing cascade north-east to discover the Waterfall Dew Relic.',
    x: 42,
    y: 1.2,
    z: 5,
    radius: 3.4,
  });

  // ============================================================================
  // AREA C — FANTASY ISLAND (SOUTH: 0, 50)
  // ============================================================================
  // Mist glow basin beneath floating islands
  const mistPool = new THREE.Mesh(
    new THREE.CircleGeometry(24, 36),
    new THREE.MeshBasicMaterial({
      color: '#4C1D95',
      transparent: true,
      opacity: 0.45,
    })
  );
  mistPool.rotation.x = -Math.PI / 2;
  mistPool.position.set(0, -1.2, 52);
  root.add(mistPool);

  // Glowing Light-Bridge Ramp (z = 24 -> 40, rising y = 0 -> 3.2)
  const bridgeRamp = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.26, 16.8), violetGlowMat);
  bridgeRamp.position.set(0, 1.55, 32);
  bridgeRamp.rotation.x = -Math.atan2(3.2, 16);
  bridgeRamp.receiveShadow = true;
  root.add(bridgeRamp);

  // Main Floating Crystal Island at (0, 3.2, 52)
  const islandTop = new THREE.Mesh(
    new THREE.CylinderGeometry(16.5, 14.2, 1.2, 10),
    new THREE.MeshStandardMaterial({ color: '#2E1A59', roughness: 0.42, metalness: 0.22 })
  );
  islandTop.position.set(0, 2.6, 52);
  islandTop.receiveShadow = true;
  islandTop.castShadow = true;
  const islandUnderside = new THREE.Mesh(
    new THREE.ConeGeometry(14.2, 7.5, 9),
    new THREE.MeshStandardMaterial({ color: '#1B113B', roughness: 0.65 })
  );
  islandUnderside.rotation.x = Math.PI;
  islandUnderside.position.set(0, -1.6, 52);
  root.add(islandTop, islandUnderside);

  // Satellite Floating Crystal Spires
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: '#A855F7',
    emissive: '#7C5CFF',
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const cx = Math.cos(a) * 13.5;
    const cz = 52 + Math.sin(a) * 13.5;
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), crystalMat);
    spire.scale.set(0.65, 2.2, 0.65);
    spire.position.set(cx, 5.2, cz);
    spire.castShadow = true;
    root.add(spire);
    colliders.push({ x: cx, z: cz, radius: 1.3 });
  }

  // Rotating Floating Rune Rings above Fantasy Sanctuary
  for (let r = 0; r < 2; r++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.6 + r * 1.6, 0.14, 10, 44),
      r === 0 ? cyanGlowMat : violetGlowMat
    );
    ring.position.set(0, 9.2 + r * 0.8, 52);
    ring.rotation.x = Math.PI / 2 + (r === 0 ? 0.25 : -0.25);
    root.add(ring);
    floatingRings.push(ring);
  }

  // ============================================================================
  // AREA D — ADVENTURE ZONE (WEST: -52, 0)
  // ============================================================================
  // Canyon Boulders / Cliffs
  const rockCoords: [number, number, number][] = [
    [-66, -15, 5.2],
    [-68, 4, 6.0],
    [-64, 18, 4.8],
    [-46, -19, 3.8],
    [-44, 18, 3.5],
  ];
  for (const [rx, rz, rr] of rockCoords) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 0), canyonRockMat);
    rock.position.set(rx, rr * 0.6, rz);
    rock.castShadow = true;
    rock.receiveShadow = true;
    root.add(rock);
    colliders.push({ x: rx, z: rz, radius: rr * 0.85 });
  }

  // 3 Interactive Rune Monoliths (Sequence Puzzle 1 -> 2 -> 3)
  const runeSpecs: { id: string; num: number; x: number; z: number }[] = [
    { id: 'rune-1', num: 1, x: -45, z: -9 },
    { id: 'rune-2', num: 2, x: -57, z: -7 },
    { id: 'rune-3', num: 3, x: -53, z: 9 },
  ];
  for (const rs of runeSpecs) {
    const gy = groundHeightAt(rs.x, rs.z);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 1.4), canyonRockMat);
    pillar.position.set(rs.x, gy + 1.6, rs.z);
    pillar.castShadow = true;
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshStandardMaterial({
        color: '#64748B',
        emissive: '#F59E0B',
        emissiveIntensity: 0.2,
        roughness: 0.2,
      })
    );
    crystal.position.set(rs.x, gy + 3.9, rs.z);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.08, 8, 28),
      new THREE.MeshStandardMaterial({
        color: '#475569',
        emissive: '#F59E0B',
        emissiveIntensity: 0.15,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(rs.x, gy + 0.15, rs.z);
    root.add(pillar, crystal, ring);
    colliders.push({ x: rs.x, z: rs.z, radius: 1.0 });
    runeMeshes.set(rs.id, { crystal, ring });
    interactables.push({
      id: rs.id,
      label: `Ancient Rune Monolith #${rs.num}`,
      actionLabel: `Activate Rune #${rs.num}`,
      kind: 'rune',
      zoneId: 'adventure-zone',
      description: 'Activate all 3 Rune Monoliths to unseal the Adventure Treasure Chest.',
      x: rs.x,
      y: gy + 1.6,
      z: rs.z,
      radius: 3.6,
    });
  }

  // Adventure Treasure Chest at (-60, 0)
  const chestY = groundHeightAt(-60, 0);
  const chestGroup = new THREE.Group();
  chestGroup.position.set(-60, chestY, 0);
  const chestBase = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 1.3), woodMat);
  chestBase.position.y = 0.5;
  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.18, 1.38), amberGlowMat);
  chestTrim.position.y = 0.92;
  const chestLid = new THREE.Group();
  chestLid.position.set(0, 1.0, -0.65);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.45, 1.32), woodMat);
  lidMesh.position.set(0, 0.22, 0.65);
  chestLid.add(lidMesh);
  chestGroup.add(chestBase, chestTrim, chestLid);
  root.add(chestGroup);
  colliders.push({ x: -60, z: 0, radius: 1.3 });
  interactables.push({
    id: 'adventure-chest',
    label: 'Ancient Adventure Chest',
    actionLabel: 'Inspect Treasure Chest',
    kind: 'chest',
    zoneId: 'adventure-zone',
    description: 'Activate all 3 Rune Monoliths nearby to unlock the Nebula Mantle reward!',
    x: -60,
    y: chestY + 1.0,
    z: 0,
    radius: 3.6,
  });

  // ============================================================================
  // WORLD COLLECTIBLE RELIC SHARDS (Across all 5 zones)
  // ============================================================================
  for (const relic of WORLD_RELICS) {
    const [rx, rz] = relic.position;
    const gy = groundHeightAt(rx, rz);
    const group = new THREE.Group();
    group.position.set(rx, gy + 1.35, rz);

    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), cyanGlowMat);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.055, 8, 24), amberGlowMat);
    halo.rotation.x = Math.PI / 2;
    group.add(shard, halo);
    root.add(group);
    relicMeshes.set(relic.id, group);

    interactables.push({
      id: relic.id,
      label: relic.name,
      actionLabel: `Collect Relic (+${relic.xpReward} XP)`,
      kind: 'relic',
      zoneId: relic.zoneId,
      description: 'Glowing Zynora Relic Shard that grants Explorer XP and unlocks cosmetics.',
      x: rx,
      y: gy + 1.35,
      z: rz,
      radius: 3.2,
    });
  }

  // ============================================================================
  // FLOATING ATMOSPHERIC MOTES (InstancedMesh)
  // ============================================================================
  const moteCount = 90;
  const motes = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: '#67E8F9' }),
    moteCount
  );
  const moteBase: { x: number; y: number; z: number; phase: number }[] = [];
  for (let i = 0; i < moteCount; i++) {
    const angle = (i / moteCount) * Math.PI * 2 * 5;
    const dist = 8 + (i % 15) * 4.5;
    const mx = Math.cos(angle) * dist;
    const mz = Math.sin(angle) * dist;
    const my = groundHeightAt(mx, mz) + 1.8 + (i % 6) * 1.1;
    moteBase.push({ x: mx, y: my, z: mz, phase: i * 0.45 });
    dummy.position.set(mx, my, mz);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    motes.setMatrixAt(i, dummy.matrix);
  }
  root.add(motes);

  const dispose = () => {
    groundTex.dispose();
    waterfallTex.dispose();
    riverTex.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) mat?.dispose();
      }
    });
  };

  return {
    root,
    colliders,
    interactables,
    relicMeshes,
    runeMeshes,
    doorPanels: { left: doorLeft, right: doorRight },
    chestLid,
    floatingRings,
    waterfallTex,
    riverTex,
    motes,
    moteBase,
    groundHeightAt,
    dispose,
  };
}
