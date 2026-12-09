import * as THREE from 'three';
import { disposeSceneSubtree } from '../regionManager';
import type {
  LoadedRegionInstance,
  RaceCourseSpec,
  RegionLocationMarker,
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
// AETHELGARD FANTASY KINGDOM — ORIGINAL ZYNORA ARCANE REALM (7 LOCATIONS)
// ============================================================================

export const FANTASY_KINGDOM_LOCATIONS: RegionLocationMarker[] = [
  {
    id: 'fantasy-royal-courtyard',
    name: 'Aethelgard Starlight Plaza',
    subtitle: 'Heart of the Arcane Kingdom',
    description:
      'Gilded marble pathways and glowing star-runes open before the towering spired silhouette of Aethelgard Starlight Castle.',
    x: 0,
    z: 18,
    discoverRadius: 20,
    spawnX: 0,
    spawnZ: 30,
    xpReward: 45,
    category: 'settlement',
  },
  {
    id: 'fantasy-starlight-castle',
    name: 'Aethelgard Starlight Castle & Sanctum',
    subtitle: 'Enterable Royal Arcane Citadel',
    description:
      'Step beneath the twin amethyst banners into the Castle Sanctum to inspect the hovering celestial astrolabe and royal archives.',
    x: 0,
    z: -32,
    discoverRadius: 20,
    spawnX: 0,
    spawnZ: -12,
    xpReward: 65,
    category: 'landmark',
  },
  {
    id: 'fantasy-floating-island',
    name: 'Celestial Floating Observatory',
    subtitle: 'Walkable Sky-Bridge & Levitating Isle',
    description:
      'Ascend the luminous crystalline sky-bridge directly onto a floating island suspended above the kingdom with a spinning star-spire.',
    x: 42,
    z: -16,
    discoverRadius: 16,
    spawnX: 40,
    spawnZ: -16,
    xpReward: 75,
    category: 'landmark',
  },
  {
    id: 'fantasy-glowing-forest',
    name: 'Bioluminescent Grove & Lumina Lake',
    subtitle: 'Glowing Flora & Enchanted Waters',
    description:
      'Towering luminous mushrooms, silver-bark arcane trees, and floating lantern lotuses shimmer across the enchanted waters of Lumina Lake.',
    x: -48,
    z: -14,
    discoverRadius: 22,
    spawnX: -32,
    spawnZ: -6,
    xpReward: 60,
    category: 'nature',
  },
  {
    id: 'fantasy-crystal-cavern',
    name: 'Amethyst Crystal Cavern',
    subtitle: 'Resonant Geode Sanctuary',
    description:
      'A natural crystal grotto east of the courtyard brimming with colossal violet and cyan prisms humming with ancient energy.',
    x: 56,
    z: 28,
    discoverRadius: 16,
    spawnX: 44,
    spawnZ: 28,
    hidden: true,
    xpReward: 85,
    category: 'hidden',
  },
  {
    id: 'fantasy-astral-monument',
    name: 'Ancient Astral Monument Ring',
    subtitle: 'Hidden Mystery Stone Circle',
    description:
      'Seven levitating monoliths orbiting an ancient star-dial prepared for future Zynora fantasy mysteries and portal quests.',
    x: -46,
    z: 42,
    discoverRadius: 16,
    spawnX: -38,
    spawnZ: 34,
    hidden: true,
    xpReward: 90,
    category: 'hidden',
  },
];

// ============================================================================
// TERRAIN, FLOATING SKY-BRIDGE & ISLAND HEIGHT SAMPLING
// ============================================================================

function sampleFantasyGround(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let h =
    1.2 +
    Math.sin(x * 0.04) * Math.cos(z * 0.04) * 1.15 +
    Math.sin(x * 0.09 - z * 0.07) * 0.35;

  // Grand terraced courtyard around (0, 14)
  const plazaFlat = 1 - smoothstep(16, 28, Math.hypot(x, z - 14));
  h = h * (1 - plazaFlat) + 1.5 * plazaFlat;

  // Elevated Castle Highland Terrace around (0, -34)
  const castleLift = (1 - smoothstep(18, 34, Math.hypot(x, z + 34))) * 4.5;
  h += castleLift;

  // Carve Enchanted Lumina Lake (West around -50, -16)
  const dLake = Math.hypot(x + 50, z + 16);
  if (dLake < 20) {
    const carve = 1 - smoothstep(10, 20, dLake);
    h = h * (1 - carve) + -1.45 * carve;
  }

  // Dramatic outer amethyst crags
  if (r > 96) {
    const t = smoothstep(96, 150, r);
    const ang = Math.atan2(z, x);
    h += t * t * 38 * (0.65 + 0.35 * Math.sin(ang * 8));
  }

  return h;
}

export function sampleFantasyKingdomHeight(x: number, z: number): number {
  let h = sampleFantasyGround(x, z);

  // Walkable Luminous Sky-Bridge ascending from (14, -4) up to Floating Island (42, -16)
  // Parameterized along segment A(14, -4) -> B(34, -13)
  const ax = 14;
  const az = -4;
  const bx = 34;
  const bz = -13;
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
  const projX = ax + t * dx;
  const projZ = az + t * dz;
  if (Math.hypot(x - projX, z - projZ) <= 2.9 && x >= 12.5 && x <= 36) {
    const bridgeH = 1.65 + t * 7.65;
    h = Math.max(h, bridgeH);
  }

  // Walkable Floating Observatory Island Plateau centered at (42, -16), radius 11
  const distFloat = Math.hypot(x - 42, z + 16);
  if (distFloat <= 11.2) {
    h = Math.max(h, 9.35);
  }

  // Starlight Castle Arcane Sanctum floor (x in [-8.5, 8.5], z in [-42, -28])
  if (x >= -8.8 && x <= 8.8 && z >= -42.5 && z <= -27.5) {
    h = Math.max(h, 5.95);
  }

  return h;
}

function isBlockedFantasyWater(x: number, z: number): boolean {
  return sampleFantasyGround(x, z) < -0.5;
}

function isInsideSanctum(x: number, z: number): boolean {
  return x >= -8.3 && x <= 8.3 && z >= -41.8 && z <= -28.2;
}

// ============================================================================
// REGION FACTORY
// ============================================================================

export const fantasyKingdomRegionFactory: WorldRegionFactory = {
  id: 'fantasy-kingdom',
  build({ isSoftwareGl, maxAnisotropy, onProgress }): LoadedRegionInstance {
    onProgress?.('Conjuring Aethelgard Starlight Castle & sky-islands...', 24);
    const group = new THREE.Group();
    const circleColliders: WorldCircleCollider[] = [];
    const boxColliders: WorldBoxCollider[] = [];
    const interactables: WorldInteractable[] = [];
    const castShadow = !isSoftwareGl;

    // ------------------------------------------------------------------------
    // 1. ARCANE HIGHLAND TERRAIN & ENCHANTED LUMINA LAKE
    // ------------------------------------------------------------------------
    const groundTex = createOrganicGroundTexture('#D8D4EE', 20, 28, maxAnisotropy, 8808);
    const segs = isSoftwareGl ? 66 : 104;
    const geo = new THREE.PlaneGeometry(310, 310, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);

    const cArcaneGrass = new THREE.Color('#3F5B78');
    const cGroveTeal = new THREE.Color('#1E5E6E');
    const cMarblePath = new THREE.Color('#D8D2EC');
    const cAmethyst = new THREE.Color('#534482');
    const cLakeBed = new THREE.Color('#1D1B54');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = sampleFantasyGround(vx, vz);
      pos.setY(i, vy);

      if (vy < -0.4) {
        tmp.copy(cLakeBed);
      } else if (vy > 8) {
        tmp.copy(cAmethyst);
      } else if (vx < -22) {
        tmp.copy(cGroveTeal);
      } else {
        tmp.copy(cArcaneGrass);
      }

      if (Math.abs(vx) < 4.0 && vz > -28 && vz < 68) {
        tmp.lerp(cMarblePath, 0.84);
      }
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ map: groundTex, vertexColors: true, roughness: 0.85 })
    );
    terrain.receiveShadow = true;
    group.add(terrain);

    // Enchanted Lumina Lake Water (Glowing Indigo-Cyan)
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#2563EB',
      emissive: '#1D4ED8',
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.28,
      transparent: true,
      opacity: 0.85,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.35;
    group.add(water);

    // ------------------------------------------------------------------------
    // 2. AETHELGARD STARLIGHT CASTLE + ENTERABLE ARCANE SANCTUM
    // ------------------------------------------------------------------------
    const marbleTex = createStoneBrickTexture('#E5E0F5', '#8E84B5', 4, maxAnisotropy);
    const marbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.56 });
    const spireMat = new THREE.MeshStandardMaterial({
      color: '#5B21B6',
      roughness: 0.32,
      metalness: 0.45,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      roughness: 0.28,
      metalness: 0.82,
    });
    const runeGlowMat = new THREE.MeshStandardMaterial({
      color: '#22D3EE',
      emissive: '#22D3EE',
      emissiveIntensity: 1.15,
      roughness: 0.15,
    });
    const violetGlowMat = new THREE.MeshStandardMaterial({
      color: '#C084FC',
      emissive: '#A855F7',
      emissiveIntensity: 1.25,
      roughness: 0.18,
    });

    const castleBaseY = 5.95;
    // Sanctum Floor & Walkable Chamber (x in [-8.5, 8.5], z in [-42, -28])
    const sanctumFloor = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.4, 15.0), marbleMat);
    sanctumFloor.position.set(0, castleBaseY - 0.18, -35);
    sanctumFloor.receiveShadow = true;
    group.add(sanctumFloor);

    const castleWalls: [number, number, number, number, number][] = [
      [0, -42.2, 17.6, 11.5, 0.9],
      [-8.5, -35, 0.9, 11.5, 15.0],
      [8.5, -35, 0.9, 11.5, 15.0],
      [-5.6, -27.8, 6.2, 11.5, 0.9],
      [5.6, -27.8, 6.2, 11.5, 0.9],
    ];
    castleWalls.forEach(([wx, wz, ww, wh, wd], idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), marbleMat);
      m.position.set(wx, castleBaseY + wh * 0.5, wz);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      group.add(m);
      boxColliders.push({
        id: `castle-wall-${idx}`,
        minX: wx - ww * 0.5 - 0.2,
        maxX: wx + ww * 0.5 + 0.2,
        minZ: wz - wd * 0.5 - 0.2,
        maxZ: wz + wd * 0.5 + 0.2,
      });
    });

    // Four Corner Spired Citadel Towers + Tall Central Crown Keep
    for (const [tx, tz, th] of [
      [-10.2, -27.2, 19],
      [10.2, -27.2, 19],
      [-10.2, -43.0, 22],
      [10.2, -43.0, 22],
    ]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, th, 14), marbleMat);
      tower.position.set(tx, castleBaseY + th * 0.5 - 1, tz);
      tower.castShadow = castShadow;
      group.add(tower);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 7.6, 14), spireMat);
      roof.position.set(tx, castleBaseY + th + 2.6, tz);
      group.add(roof);
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), goldTrimMat);
      finial.position.set(tx, castleBaseY + th + 6.8, tz);
      group.add(finial);
      circleColliders.push({ id: `castle-twr-${tx}-${tz}`, x: tx, z: tz, radius: 2.9 });
    }
    const grandKeep = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.4, 28, 16), marbleMat);
    grandKeep.position.set(0, castleBaseY + 13, -46);
    grandKeep.castShadow = castShadow;
    group.add(grandKeep);
    const grandSpire = new THREE.Mesh(new THREE.ConeGeometry(5.6, 14, 16), spireMat);
    grandSpire.position.set(0, castleBaseY + 34, -46);
    group.add(grandSpire);

    // Floating Spinning Astrolabe inside the Arcane Sanctum
    const astrolabeGroup = new THREE.Group();
    astrolabeGroup.position.set(0, castleBaseY + 3.2, -35.5);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 10, 28), goldTrimMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.07, 10, 24), runeGlowMat);
    const coreOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), violetGlowMat);
    astrolabeGroup.add(ring1, ring2, coreOrb);
    group.add(astrolabeGroup);

    onProgress?.('Elevating Floating Sky-Islands & Luminous Sky-Bridge...', 55);

    // ------------------------------------------------------------------------
    // 3. WALKABLE LUMINOUS SKY-BRIDGE & FLOATING SKY-ISLANDS
    // ------------------------------------------------------------------------
    const bridgeLen = Math.hypot(34 - 14, -13 - -4);
    const bridgeYaw = Math.atan2(34 - 14, -13 - -4);
    const bridgePitch = Math.atan2(7.65, bridgeLen);
    const skyBridge = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.35, bridgeLen + 2.5),
      new THREE.MeshStandardMaterial({
        color: '#A5F3FC',
        emissive: '#06B6D4',
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.86,
        roughness: 0.15,
      })
    );
    skyBridge.position.set(24, 5.35, -8.5);
    skyBridge.rotation.order = 'YXZ';
    skyBridge.rotation.y = bridgeYaw;
    skyBridge.rotation.x = -bridgePitch;
    group.add(skyBridge);

    // Main Walkable Floating Observatory Island at (42, 9.35, -16)
    const rockDarkMat = new THREE.MeshStandardMaterial({ color: '#473D6B', roughness: 0.88 });
    const floatTop = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 9.4, 1.8, 20), marbleMat);
    floatTop.position.set(42, 8.45, -16);
    floatTop.receiveShadow = true;
    group.add(floatTop);
    const floatUnderside = new THREE.Mesh(new THREE.ConeGeometry(9.6, 12.5, 14), rockDarkMat);
    floatUnderside.rotation.x = Math.PI;
    floatUnderside.position.set(42, 1.4, -16);
    group.add(floatUnderside);
    const obsCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), runeGlowMat);
    obsCrystal.position.set(42, 12.6, -16);
    group.add(obsCrystal);

    // 4 Levitating Scenic Background Sky-Islands Overhead
    const floatingDecorIsles: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
    for (const [fx, fy, fz, fr, ph] of [
      [-34, 24, -48, 8.5, 0.3],
      [56, 26, -54, 9.5, 1.5],
      [-58, 22, 18, 7.2, 2.4],
      [62, 24, 14, 7.6, 3.6],
    ]) {
      const ig = new THREE.Group();
      ig.position.set(fx, fy, fz);
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(fr, fr * 0.78, 1.8, 12),
        new THREE.MeshStandardMaterial({ color: '#2DD4BF', roughness: 0.72 })
      );
      const cone = new THREE.Mesh(new THREE.ConeGeometry(fr * 0.82, fr * 1.45, 10), rockDarkMat);
      cone.rotation.x = Math.PI;
      cone.position.y = -fr * 0.75;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 7.5, 8), marbleMat);
      tower.position.y = 4.2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.4, 8), spireMat);
      tip.position.y = 9.4;
      ig.add(top, cone, tower, tip);
      group.add(ig);
      floatingDecorIsles.push({ mesh: ig, baseY: fy, phase: ph });
    }

    onProgress?.('Growing bioluminescent mushrooms, crystal caverns & runes...', 78);

    // ------------------------------------------------------------------------
    // 4. BIOLUMINESCENT FOREST, CRYSTAL CAVERN, FANTASY QUARTER & ASTRAL RING
    // ------------------------------------------------------------------------
    const rand = createSeededRandom(9292);
    const stemMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.65 });
    const shroomCapTeal = new THREE.MeshStandardMaterial({
      color: '#2DD4BF',
      emissive: '#14B8A6',
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });
    const shroomCapPink = new THREE.MeshStandardMaterial({
      color: '#E879F9',
      emissive: '#C026D3',
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });

    // Giant Glowing Mushrooms & Arcane Trees in West Bioluminescent Forest
    for (let i = 0; i < (isSoftwareGl ? 28 : 42); i++) {
      const mx = -22 - rand() * 58;
      const mz = -48 + rand() * 88;
      const my = sampleFantasyGround(mx, mz);
      if (my < 0.25) continue;
      if (Math.hypot(mx + 46, mz - 42) < 12) continue;

      const mg = new THREE.Group();
      mg.position.set(mx, my - 0.1, mz);
      const sc = 0.75 + rand() * 1.15;
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24 * sc, 0.38 * sc, 3.6 * sc, 8),
        stemMat
      );
      stem.position.y = 1.8 * sc;
      mg.add(stem);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(1.7 * sc, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        i % 2 === 0 ? shroomCapTeal : shroomCapPink
      );
      cap.position.y = 3.2 * sc;
      mg.add(cap);
      group.add(mg);
      circleColliders.push({ id: `glow-shroom-${i}`, x: mx, z: mz, radius: 0.5 });
    }

    // Amethyst Crystal Cavern Cluster (East around 56, 28)
    for (let c = 0; c < 12; c++) {
      const a = (c / 12) * Math.PI * 2;
      const rad = 5.5 + (c % 3) * 2.2;
      const cx = 56 + Math.cos(a) * rad;
      const cz = 28 + Math.sin(a) * rad;
      const cy = sampleFantasyGround(cx, cz);
      const ch = 4.2 + (c % 4) * 1.6;
      const shard = new THREE.Mesh(
        new THREE.ConeGeometry(1.15, ch, 6),
        c % 2 === 0 ? violetGlowMat : runeGlowMat
      );
      shard.position.set(cx, cy + ch * 0.45, cz);
      shard.rotation.z = (c % 2 === 0 ? 1 : -1) * 0.22;
      group.add(shard);
      circleColliders.push({ id: `crystal-${c}`, x: cx, z: cz, radius: 1.1 });
    }

    // Ancient Astral Monument Ring (SW around -46, 42)
    const ringY = sampleFantasyGround(-46, 42);
    const monumentOrbs: THREE.Mesh[] = [];
    for (let m = 0; m < 7; m++) {
      const a = (m / 7) * Math.PI * 2;
      const mx = -46 + Math.cos(a) * 8.5;
      const mz = 42 + Math.sin(a) * 8.5;
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.2, 0.9), rockDarkMat);
      monolith.position.set(mx, ringY + 3.1, mz);
      monolith.lookAt(-46, ringY + 3.1, 42);
      group.add(monolith);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), runeGlowMat);
      orb.position.set(mx, ringY + 6.9, mz);
      group.add(orb);
      monumentOrbs.push(orb);
    }

    // Fantasy Town Quarter Cottages (East & West of Main Approach)
    for (const [fx, fz, rot] of [
      [-18, 22, 0.6],
      [19, 22, -0.6],
      [22, 42, -0.8],
    ]) {
      const fy = sampleFantasyGround(fx, fz);
      const fg = new THREE.Group();
      fg.position.set(fx, fy, fz);
      fg.rotation.y = rot;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 4.4, 8), marbleMat);
      body.position.y = 2.2;
      body.castShadow = castShadow;
      fg.add(body);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(4.4, 5.2, 8), spireMat);
      spire.position.y = 6.9;
      fg.add(spire);
      group.add(fg);
      circleColliders.push({ id: `fantasy-house-${fx}`, x: fx, z: fz, radius: 4.0 });
    }

    // Arcane Benches, NPCs (Archmage & Alchemist) & Connected Region Portals
    const plazaBench = buildInteractiveBench('#4C1D95', '#F59E0B', castShadow);
    plazaBench.position.set(-7.5, sampleFantasyGround(-7.5, 18), 18);
    plazaBench.rotation.y = 0.8;
    group.add(plazaBench);

    const npcs: AnimatedWorldNpc[] = [
      buildWorldNpc({
        skinHex: '#E9D5FF',
        outfitHex: '#6D28D9',
        pantsHex: '#1E1B4B',
        hairHex: '#F8FAFC',
        hatHex: '#4C1D95',
        baseX: 3.8,
        baseY: castleBaseY,
        baseZ: -33.5,
        yaw: -0.6,
        phase: 0.4,
        castShadow,
      }),
      buildWorldNpc({
        skinHex: '#F2C9A8',
        outfitHex: '#0EA5E9',
        pantsHex: '#1E293B',
        hairHex: '#A78BFA',
        baseX: 14.5,
        baseY: sampleFantasyGround(14.5, 22),
        baseZ: 22,
        yaw: -0.9,
        phase: 1.7,
        castShadow,
      }),
    ];
    for (const n of npcs) group.add(n.root);

    const valleyPortal = buildRegionPortalGate('#22D3EE', '#473D6B', castShadow);
    valleyPortal.group.position.set(0, sampleFantasyGround(0, 68), 68);
    group.add(valleyPortal.group);

    const forestPortal = buildRegionPortalGate('#10B981', '#473D6B', castShadow);
    forestPortal.group.position.set(-64, sampleFantasyGround(-64, 16), 16);
    forestPortal.group.rotation.y = Math.PI / 2;
    group.add(forestPortal.group);

    const royalSign = buildSignpost('#A855F7', castShadow);
    royalSign.position.set(5.5, sampleFantasyGround(5.5, 24), 24);
    group.add(royalSign);

    interactables.push(
      {
        id: 'fantasy-sanctum-enter',
        title: 'Starlight Castle Grand Gate',
        subtitle: 'Aethelgard Arcane Sanctum',
        actionLabel: 'Enter Arcane Sanctum',
        kind: 'enter-interior',
        x: 0,
        y: castleBaseY + 1.2,
        z: -25.8,
        radius: 3.8,
        targetPosition: { x: 0, z: -30.8, yaw: Math.PI },
        locationId: 'fantasy-starlight-castle',
        bodyText: 'Enter the Starlight Castle Sanctum beneath its orbiting astrolabe.',
      },
      {
        id: 'fantasy-sanctum-exit',
        title: 'Sanctum Courtyard Arch',
        subtitle: 'Starlight Plaza',
        actionLabel: 'Step Out to Castle Terrace',
        kind: 'exit-interior',
        x: 0,
        y: castleBaseY + 1.2,
        z: -29.2,
        radius: 3.0,
        targetPosition: { x: 0, z: -24.2, yaw: 0 },
        bodyText: 'Return to the open highland courtyard.',
      },
      {
        id: 'fantasy-archmage-npc',
        title: 'Archmage Lyra',
        subtitle: 'Keeper of the Starlight Astrolabe',
        actionLabel: 'Speak with Archmage Lyra',
        kind: 'npc',
        x: 3.8,
        y: castleBaseY + 1.3,
        z: -33.5,
        radius: 3.8,
        bodyText:
          '"Walk up the glowing sky-bridge east of the courtyard to reach our Floating Observatory! Ancient astral resonances are stirring at the southwest Monument Ring."',
        details: [
          'Sky-Bridge: Starts just east of Starlight Plaza and climbs straight onto the Floating Island.',
          'West Portal: Descends into the Ancient Ruins of Emerald Wilds Forest.',
        ],
      },
      {
        id: 'fantasy-alchemist-shop',
        title: 'Starbrew Alchemist Apothecary',
        subtitle: 'Fantasy Town Quarter',
        actionLabel: 'Inspect Arcane Curios',
        kind: 'shop',
        x: 14.5,
        y: sampleFantasyGround(14.5, 22) + 1.3,
        z: 22,
        radius: 3.8,
        bodyText:
          'Bottled starlight, crystal prisms, and enchanted robes crafted for Aethelgard travelers. Equip Fantasy robes and wings anytime inside Avatar Studio.',
      },
      {
        id: 'fantasy-astral-mystery',
        title: 'Ancient Astral Monument',
        subtitle: 'Zynora Fantasy Mystery Anchor',
        actionLabel: 'Examine Astral Dial',
        kind: 'mystery',
        x: -46,
        y: ringY + 1.5,
        z: 42,
        radius: 4.5,
        locationId: 'fantasy-astral-monument',
        bodyText:
          'Seven crystalline monoliths point skyward toward the locked Celestial Cloud Spire. This landmark anchors upcoming Phase 4 Fantasy Kingdom mysteries.',
      },
      {
        id: 'fantasy-bench',
        title: 'Starlight Marble Bench',
        subtitle: 'Aethelgard Courtyard',
        actionLabel: 'Sit & Admire Castle',
        kind: 'bench',
        x: -7.5,
        y: sampleFantasyGround(-7.5, 18) + 0.5,
        z: 18,
        radius: 3.0,
        targetPosition: { x: -7.5, z: 18, yaw: 0.8 },
        bodyText: 'Rest beneath the floating islands and luminous starlight spires.',
      },
      {
        id: 'fantasy-sign',
        title: 'Aethelgard Realm Signpost',
        subtitle: 'Kingdom Wayfinder',
        actionLabel: 'Read Kingdom Sign',
        kind: 'read-sign',
        x: 5.5,
        y: sampleFantasyGround(5.5, 24) + 1.3,
        z: 24,
        radius: 3.2,
        bodyText: 'Directions across Aethelgard Fantasy Kingdom:',
        details: [
          'North: Aethelgard Starlight Castle & Enterable Arcane Sanctum',
          'North-East Sky-Bridge: Walk up onto the Floating Observatory Island',
          'West: Bioluminescent Mushroom Forest & Enchanted Lumina Lake',
          'East: Amethyst Crystal Cavern · South-West: Ancient Astral Monument Ring',
        ],
      },
      {
        id: 'fantasy-portal-valley',
        title: 'Central Valley Starlight Gate',
        subtitle: 'Connected World Region',
        actionLabel: 'Travel to Zynora Central Valley',
        kind: 'region-portal',
        x: 0,
        y: sampleFantasyGround(0, 68) + 1.8,
        z: 66,
        radius: 4.8,
        targetRegionId: 'central-valley',
        bodyText: 'Descend through the grand starlight gate to Zynora Central Valley.',
      },
      {
        id: 'fantasy-portal-forest',
        title: 'Emerald Wilds Mountain Portal',
        subtitle: 'Connected World Region',
        actionLabel: 'Travel to Emerald Wilds Forest',
        kind: 'region-portal',
        x: -62,
        y: sampleFantasyGround(-62, 16) + 1.8,
        z: 16,
        radius: 4.8,
        targetRegionId: 'forest-region',
        bodyText: 'Step through the woodland portal into Emerald Wilds Forest.',
      }
    );

    // ------------------------------------------------------------------------
    // 5. ARCANE CRYSTAL HARVESTING, ASTRAL TREASURE, FISHING & SKY-BRIDGE TRIAL
    // ------------------------------------------------------------------------
    const crystalNode = buildResourceNodeMesh('crystal', castShadow);
    crystalNode.position.set(56, sampleFantasyGround(56, 28), 28);
    group.add(crystalNode);

    const marbleNode = buildResourceNodeMesh('stone', castShadow);
    marbleNode.position.set(-14, sampleFantasyGround(-14, 34), 34);
    group.add(marbleNode);

    const astralChest = buildTreasureChestMesh('#A855F7', castShadow);
    astralChest.position.set(-46, ringY, 42);
    group.add(astralChest);

    const raceCourses: RaceCourseSpec[] = [
      {
        id: 'fantasy-skybridge-trial',
        name: 'Starlight Sky-Bridge Trial',
        description:
          'Race across Aethelgard Plaza, sprint up the luminous Sky-Bridge to the Floating Observatory, and ring the crystal!',
        checkpoints: [
          { x: 10, y: sampleFantasyKingdomHeight(10, 10) + 1.8, z: 10 },
          { x: 18, y: sampleFantasyKingdomHeight(18, -6) + 1.8, z: -6 },
          { x: 26, y: sampleFantasyKingdomHeight(26, -16) + 1.8, z: -16 },
          { x: 34, y: sampleFantasyKingdomHeight(34, -26) + 1.8, z: -26 },
          { x: 42, y: sampleFantasyKingdomHeight(42, -34) + 2.0, z: -34 },
        ],
      },
    ];

    interactables.push(
      {
        id: 'fantasy-harvest-crystal',
        title: 'Aethelgard Amethyst Cluster',
        subtitle: 'Rare Arcane Building Resource',
        actionLabel: 'Harvest Arcane Crystal (+5 Crystal)',
        kind: 'harvest',
        x: 56,
        y: sampleFantasyGround(56, 28) + 1.2,
        z: 28,
        radius: 3.8,
        resourceId: 'crystal',
        resourceAmount: 5,
        xpReward: 25,
        bodyText: 'Radiant violet quartz harvested from the Crystal Cavern for arcane builds.',
      },
      {
        id: 'fantasy-harvest-stone',
        title: 'Starlight Marble Quarry',
        subtitle: 'Gatherable Building Resource',
        actionLabel: 'Gather White Marble (+6 Stone)',
        kind: 'harvest',
        x: -14,
        y: sampleFantasyGround(-14, 34) + 1.1,
        z: 34,
        radius: 3.4,
        resourceId: 'stone',
        resourceAmount: 6,
        xpReward: 15,
        bodyText: 'Polished white highland stone used to construct castle towers and plazas.',
      },
      {
        id: 'fantasy-astral-treasure',
        title: 'Astral Ring Relic Chest',
        subtitle: 'Ancient Fantasy Treasure',
        actionLabel: 'Open Astral Chest',
        kind: 'treasure',
        x: -46,
        y: ringY + 0.9,
        z: 42,
        radius: 3.6,
        treasureId: 'fantasy-astral-chest',
        resourceId: 'crystal',
        resourceAmount: 6,
        xpReward: 100,
        bodyText:
          'Inside the seven-monolith Astral Ring rests an enchanted chest brimming with starlight amethyst!',
      },
      {
        id: 'fantasy-lumina-fishing',
        title: 'Enchanted Lumina Lake Shore',
        subtitle: 'Arcane Fishing Waters',
        actionLabel: 'Fish in Lumina Lake',
        kind: 'fish',
        x: -24,
        y: sampleFantasyGround(-24, -18) + 0.9,
        z: -18,
        radius: 4.2,
        locationId: 'fantasy-biolum-forest',
        xpReward: 30,
        bodyText: 'Cast into the glowing turquoise shallows to catch rare Astral Koi and Starlight Carp.',
      },
      {
        id: 'fantasy-race-start',
        title: 'Starlight Sky-Bridge Trial',
        subtitle: '5-Checkpoint Elevated Run',
        actionLabel: 'Start Sky-Bridge Trial',
        kind: 'race',
        x: 9,
        y: sampleFantasyGround(9, 16) + 1.2,
        z: 16,
        radius: 3.8,
        raceCourseId: 'fantasy-skybridge-trial',
        bodyText: 'Sprint across the suspended Sky-Bridge to the Floating Observatory in record time!',
      },
      {
        id: 'fantasy-astral-blessing',
        title: 'Ancient Astral Temple Dial',
        subtitle: 'Interactive Arcane Shrine',
        actionLabel: 'Attune Astral Star-Dial (+50 XP)',
        kind: 'museum',
        xpReward: 50,
        x: -46,
        y: ringY + 1.2,
        z: 36,
        radius: 4.5,
        locationId: 'fantasy-astral-monument',
        bodyText:
          'The seven floating monoliths chime in harmony! Luminous starlight arcs across Aethelgard as ancient astronomical star-charts illuminate above the dial.',
        details: [
          'Arcane Discovery Recorded · Astral Temple Attuned.',
          'Try switching weather to Snowy or Night to witness Aethelgard’s glowing bioluminescence.',
        ],
      }
    );

    // Mythical Gliding Sky-Mantas & Starlight Courtyard Steed
    const mythicalCreatures: AnimatedAnimalEntity[] = [
      buildFarmOrWildAnimal('sky-manta', 24, 19, -18, 22, 0.2, false),
      buildFarmOrWildAnimal('sky-manta', -34, 16, -12, 18, 2.6, false),
      buildFarmOrWildAnimal('sky-manta', 0, 24, -36, 26, 4.4, false),
      buildFarmOrWildAnimal('horse', -18, sampleFantasyGround(-18, 24), 24, 6.2, 1.3, castShadow),
    ];
    for (const mc of mythicalCreatures) group.add(mc.root);

    onProgress?.('Igniting starlight astrolabe & floating sky-isles...', 95);

    return {
      id: 'fantasy-kingdom',
      group,
      interactables,
      locations: FANTASY_KINGDOM_LOCATIONS,
      circleColliders,
      boxColliders,
      raceCourses,
      sampleHeight: sampleFantasyKingdomHeight,
      isBlockedWater: isBlockedFantasyWater,
      isInsideInterior: isInsideSanctum,
      defaultTrailName: 'Aethelgard Starlight Way',
      update(_dt, elapsed, playerPos, isNight) {
        ring1.rotation.x = elapsed * 0.7;
        ring1.rotation.y = elapsed * 0.5;
        ring2.rotation.z = -elapsed * 0.95;
        coreOrb.rotation.y = elapsed * 1.4;

        obsCrystal.position.y = 12.6 + Math.sin(elapsed * 2.0) * 0.45;
        obsCrystal.rotation.y = elapsed * 0.8;

        for (let i = 0; i < floatingDecorIsles.length; i++) {
          const fi = floatingDecorIsles[i];
          fi.mesh.position.y = fi.baseY + Math.sin(elapsed * 0.8 + fi.phase) * 0.9;
        }
        for (let i = 0; i < monumentOrbs.length; i++) {
          monumentOrbs[i].position.y = ringY + 6.9 + Math.sin(elapsed * 2.2 + i) * 0.35;
          monumentOrbs[i].rotation.y = elapsed + i;
        }

        valleyPortal.portalRing.rotation.z = elapsed * 0.7;
        forestPortal.portalRing.rotation.z = -elapsed * 0.7;

        updateWorldNpcList(npcs, elapsed, sampleFantasyKingdomHeight, playerPos, isNight);
        updateAnimatedAnimals(mythicalCreatures, elapsed, sampleFantasyKingdomHeight);
      },
      dispose() {
        disposeSceneSubtree(group);
      },
    };
  },
};
