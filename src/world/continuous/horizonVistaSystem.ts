import * as THREE from 'three';
import { sampleContinuousHeight, WATER_LEVEL } from './worldBiomeMath';
import type { WorldBoxCollider, WorldCircleCollider, WorldInteractable } from '../types';
import { createPremiumInteriorMaterials, type PremiumInteriorMaterialSet } from './premiumMaterials';
import { mergeStaticGroupMeshes } from './staticMeshBatcher';

// ============================================================================
// ZYNORA WORLD 5.0 — ALWAYS-VISIBLE 3D FANTASY HORIZON VISTA, HILLTOP CASTLE,
// CASCADING WATERFALL, MEDIEVAL VILLAGE SQUARE, VOLUMETRIC CLOUDS & MOVE VFX
// ============================================================================

interface CloudCluster {
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  altitude: number;
  driftSpeed: number;
  phase: number;
}

interface FloatingCrystal {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
  spinSpeed: number;
}

interface ChimneySmokePuff {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  age: number;
  life: number;
  driftX: number;
  driftZ: number;
}

interface WaterfallMistPuff {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
}

interface MoveVfxParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  kind: 'dust' | 'ring' | 'splash';
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
}

export class ZynoraHorizonVistaSystem {
  public readonly group = new THREE.Group();
  public readonly boxColliders: WorldBoxCollider[] = [];
  public readonly circleColliders: WorldCircleCollider[] = [];
  public readonly interactables: WorldInteractable[] = [];
  private readonly interiorZones: Array<{ name: string; minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  private premiumMats: PremiumInteriorMaterialSet | null = null;

  private readonly clouds: CloudCluster[] = [];
  private readonly cloudMats: THREE.MeshStandardMaterial[] = [];
  private readonly crystals: FloatingCrystal[] = [];
  private readonly flags: THREE.Mesh[] = [];
  private readonly smokePuffs: ChimneySmokePuff[] = [];
  private readonly mistPuffs: WaterfallMistPuff[] = [];
  private readonly sunbeamMats: THREE.MeshBasicMaterial[] = [];
  private readonly lanternMats: THREE.MeshStandardMaterial[] = [];
  private readonly windowMats: THREE.MeshStandardMaterial[] = [];
  private readonly rainPuddleMats: THREE.MeshStandardMaterial[] = [];
  private readonly swayProps: Array<{ obj: THREE.Object3D; baseRotZ: number; phase: number }> = [];
  private waterfallShaderMat: THREE.ShaderMaterial | null = null;
  private fountainWaterMat: THREE.MeshStandardMaterial | null = null;
  private fountainSplashRing: THREE.Mesh | null = null;
  private rainRippleCooldown = 0;

  // Pooled GTA5/Fortnite-grade Movement & Water VFX
  private readonly vfxPool: MoveVfxParticle[] = [];
  private dustCooldown = 0;
  private wakeCooldown = 0;

  constructor(isSoftwareGl: boolean) {
    this.group.name = 'zynora_horizon_vista_5_0';
    const castShadow = !isSoftwareGl;

    // 1. Grand Distant Hilltop Royal Castle (always visible on the scenic skyline!)
    this.buildHilltopRoyalCastle(168, 76, castShadow);

    // 2. Animated Cascading Mountain Waterfall + Plunge Pool + Mist
    this.buildCascadingWaterfall(134, 102, isSoftwareGl);

    // 3. Scenic Medieval-Fantasy Village Overlook beside (0, 148) — strictly clear of spawn & roads!
    this.buildScenicFantasyVillageOverlook(castShadow, isSoftwareGl);

    // 3B. GTA-Grade Living Neighborhood: Enterable Player Home, Enterable Café Lumière & Avenue Streetscape
    this.buildWillowbrookLivingNeighborhood(castShadow);

    // 4. Floating Arcane Crystal Ruins flanking the castle cliff
    this.buildFloatingArcaneCrystals(146, 86);

    // 5. Volumetric Sunbeams (God Rays) & Sculptural 3D Sky Cloud Layer
    this.buildVolumetricSunbeams(isSoftwareGl);
    this.buildLayered3DClouds(isSoftwareGl);

    // 6. Lightweight Pooled Ground Dust / Landing / Water Splash & Wake VFX
    this.initMovementVfxPool(isSoftwareGl ? 24 : 44);

    // 7. Batch all static skyline, village, neighborhood & downtown meshes to slash draw calls ~90%
    const excludeObjects = new Set<THREE.Object3D>();
    for (let i = 0; i < this.clouds.length; i++) excludeObjects.add(this.clouds[i].group);
    for (let i = 0; i < this.crystals.length; i++) excludeObjects.add(this.crystals[i].mesh);
    for (let i = 0; i < this.flags.length; i++) excludeObjects.add(this.flags[i]);
    for (let i = 0; i < this.smokePuffs.length; i++) excludeObjects.add(this.smokePuffs[i].mesh);
    for (let i = 0; i < this.mistPuffs.length; i++) excludeObjects.add(this.mistPuffs[i].mesh);
    for (let i = 0; i < this.swayProps.length; i++) excludeObjects.add(this.swayProps[i].obj);
    if (this.fountainSplashRing) excludeObjects.add(this.fountainSplashRing);
    for (let i = 0; i < this.vfxPool.length; i++) excludeObjects.add(this.vfxPool[i].mesh);

    const preserveMaterials = new Set<THREE.Material>();
    for (let i = 0; i < this.lanternMats.length; i++) preserveMaterials.add(this.lanternMats[i]);
    for (let i = 0; i < this.windowMats.length; i++) preserveMaterials.add(this.windowMats[i]);
    for (let i = 0; i < this.rainPuddleMats.length; i++) preserveMaterials.add(this.rainPuddleMats[i]);
    for (let i = 0; i < this.cloudMats.length; i++) preserveMaterials.add(this.cloudMats[i]);
    for (let i = 0; i < this.sunbeamMats.length; i++) preserveMaterials.add(this.sunbeamMats[i]);
    if (this.fountainWaterMat) preserveMaterials.add(this.fountainWaterMat);
    if (this.waterfallShaderMat) preserveMaterials.add(this.waterfallShaderMat);

    mergeStaticGroupMeshes(this.group, {
      excludeObjects,
      preserveMaterials,
      shadowDistanceCenter: new THREE.Vector3(0, 0, 148),
      maxShadowDistance: 120,
    });
  }

  // --------------------------------------------------------------------------
  // 1. GRAND HILLTOP ROYAL CASTLE (AETHELGARD CROWN CITADEL)
  // --------------------------------------------------------------------------
  private buildHilltopRoyalCastle(cx: number, cz: number, castShadow: boolean): void {
    const castleGroup = new THREE.Group();
    const groundY = Math.max(12, sampleContinuousHeight(cx, cz));
    // Elevate dramatically on a sculpted rocky cliff mesa so it commands the skyline
    const cliffTopY = groundY + 18;
    castleGroup.position.set(cx, 0, cz);

    const cliffMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.92, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: '#4D7C46', roughness: 0.88 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#D6D3CE', roughness: 0.82 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.86 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#1E3A5F', roughness: 0.55, metalness: 0.16 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.3, metalness: 0.78 });
    const bannerMat = new THREE.MeshStandardMaterial({
      color: '#B91C1C',
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const warmWinMat = new THREE.MeshStandardMaterial({
      color: '#FEF08A',
      emissive: '#F59E0B',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    this.windowMats.push(warmWinMat);

    // Sculpted stepped rocky promontory / cliff mesa
    const cliffBase = new THREE.Mesh(new THREE.CylinderGeometry(28, 42, cliffTopY + 8, 9), cliffMat);
    cliffBase.position.y = (cliffTopY - 8) * 0.5;
    cliffBase.receiveShadow = true;
    castleGroup.add(cliffBase);

    const cliffCap = new THREE.Mesh(new THREE.CylinderGeometry(27, 29, 2.2, 9), mossMat);
    cliffCap.position.y = cliffTopY - 0.6;
    cliffCap.receiveShadow = true;
    castleGroup.add(cliffCap);

    // Secondary craggy outcrop rocks around the cliff base
    const outcropCoords: [number, number, number, number][] = [
      [-24, 14, 11, 14],
      [22, 16, 10, 12],
      [-26, -12, 12, 16],
      [24, -14, 9, 13],
    ];
    for (const [ox, oz, rad, h] of outcropCoords) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), cliffMat);
      rock.scale.set(1.1, h / rad, 0.95);
      rock.position.set(ox, cliffTopY - h * 0.55, oz);
      castleGroup.add(rock);
    }

    // Outer Curtain Wall Ring (octagonal fortress walls)
    const wallY = cliffTopY + 4.5;
    const wallLen = 30;
    const walls: [number, number, number, number][] = [
      [0, 15, wallLen, 0],
      [0, -15, wallLen, 0],
      [15, 0, wallLen, Math.PI / 2],
      [-15, 0, wallLen, Math.PI / 2],
    ];
    for (const [wx, wz, len, rot] of walls) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(len, 9, 2.8), stoneMat);
      w.position.set(wx, wallY, wz);
      w.rotation.y = rot;
      w.castShadow = castShadow;
      castleGroup.add(w);
      // Crenellations along parapet
      for (let b = -12; b <= 12; b += 4) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.5, 3.0), darkStoneMat);
        merlon.position.set(
          rot === 0 ? wx + b : wx,
          wallY + 5.1,
          rot === 0 ? wz : wz + b
        );
        merlon.rotation.y = rot;
        castleGroup.add(merlon);
      }
    }

    // Grand Central Keep & Cathedral Hall
    const keepBase = new THREE.Mesh(new THREE.BoxGeometry(17, 19, 17), stoneMat);
    keepBase.position.set(0, cliffTopY + 9.5, -1.5);
    keepBase.castShadow = castShadow;
    castleGroup.add(keepBase);

    // Warm arched cathedral windows on Keep facades
    for (const side of [-1, 1] as const) {
      for (const wx of [-4.2, 0, 4.2]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.6, 0.35), warmWinMat);
        win.position.set(wx, cliffTopY + 13, -1.5 + side * 8.6);
        castleGroup.add(win);
      }
    }

    // Helper for Gothic Fantasy Spires & Towers
    const addTower = (tx: number, tz: number, radius: number, height: number, spireHeight: number) => {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius * 1.06, height, 10), stoneMat);
      cyl.position.set(tx, cliffTopY + height * 0.5, tz);
      cyl.castShadow = castShadow;
      castleGroup.add(cyl);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.15, radius * 1.02, 1.4, 10), darkStoneMat);
      collar.position.set(tx, cliffTopY + height, tz);
      castleGroup.add(collar);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.24, spireHeight, 10), roofMat);
      roof.position.set(tx, cliffTopY + height + spireHeight * 0.5 + 0.4, tz);
      roof.castShadow = castShadow;
      castleGroup.add(roof);

      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.28, 0), goldMat);
      finial.position.set(tx, cliffTopY + height + spireHeight + 0.9, tz);
      castleGroup.add(finial);

      // Fluttering Royal Banner Flag
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.5, 6), goldMat);
      pole.position.set(tx, cliffTopY + height + spireHeight + 2.8, tz);
      castleGroup.add(pole);

      const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.35, 3, 1), bannerMat);
      flag.position.set(tx + 1.9, cliffTopY + height + spireHeight + 4.1, tz);
      castleGroup.add(flag);
      this.flags.push(flag);

      // Glowing turret window
      const tw = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, radius * 2.08), warmWinMat);
      tw.position.set(tx, cliffTopY + height * 0.72, tz);
      castleGroup.add(tw);
    };

    // 4 Corner Bastion Towers + 2 Tall Inner Royal Spires + 1 Grand Crown Spire
    addTower(-15, 15, 3.6, 16, 10);
    addTower(15, 15, 3.6, 16, 10);
    addTower(-15, -15, 3.8, 18, 11);
    addTower(15, -15, 3.8, 18, 11);
    addTower(-7.5, -2.5, 3.4, 24, 13);
    addTower(7.5, -2.5, 3.4, 24, 13);
    addTower(0, -3.5, 4.5, 31, 18); // Iconic central sovereign spire!

    // Grand Arched Gatehouse facing West-Southwest toward the village
    const gateArch = new THREE.Mesh(new THREE.BoxGeometry(8.5, 11, 5), darkStoneMat);
    gateArch.position.set(-15.5, cliffTopY + 5.5, 2.5);
    castleGroup.add(gateArch);
    const gateGlow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6.2, 3.8), warmWinMat);
    gateGlow.position.set(-19.5, cliffTopY + 3.2, 2.5);
    castleGroup.add(gateGlow);

    this.group.add(castleGroup);
    this.circleColliders.push({
      id: 'horizon-royal-castle-cliff',
      x: cx,
      z: cz,
      radius: 34,
    });
  }

  // --------------------------------------------------------------------------
  // 2. ANIMATED CASCADING 3D WATERFALL + PLUNGE POOL + RISING MIST
  // --------------------------------------------------------------------------
  private buildCascadingWaterfall(wx: number, wz: number, isSoftwareGl: boolean): void {
    const wfGroup = new THREE.Group();
    const baseGround = Math.max(WATER_LEVEL, sampleContinuousHeight(wx, wz));
    const fallHeight = 25;
    wfGroup.position.set(wx, baseGround, wz);

    // Rocky twin cliff cheeks flanking the waterfall
    const cliffMat = new THREE.MeshStandardMaterial({ color: '#5A6778', roughness: 0.9, flatShading: true });
    const leftCliff = new THREE.Mesh(new THREE.DodecahedronGeometry(9.5, 0), cliffMat);
    leftCliff.scale.set(1.1, 2.4, 1.0);
    leftCliff.position.set(-8.5, fallHeight * 0.48, -3.5);
    wfGroup.add(leftCliff);

    const rightCliff = new THREE.Mesh(new THREE.DodecahedronGeometry(10.5, 0), cliffMat);
    rightCliff.scale.set(1.2, 2.55, 1.05);
    rightCliff.position.set(9.5, fallHeight * 0.5, -2.5);
    wfGroup.add(rightCliff);

    const backCliff = new THREE.Mesh(new THREE.BoxGeometry(20, fallHeight + 4, 8), cliffMat);
    backCliff.position.set(0.5, fallHeight * 0.5, -6.5);
    wfGroup.add(backCliff);

    // Animated GLSL Cascading Waterfall Ribbon Shader
    this.waterfallShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWaterColor: { value: new THREE.Color('#38BDF8') },
        uFoamColor: { value: new THREE.Color('#F0F9FF') },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          pos.z += sin(uv.y * 12.0) * 0.35;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uWaterColor;
        uniform vec3 uFoamColor;
        varying vec2 vUv;
        void main() {
          float flow1 = sin((vUv.y * 16.0 + uTime * 4.2) + sin(vUv.x * 14.0) * 0.7);
          float flow2 = cos((vUv.y * 28.0 + uTime * 6.5) - vUv.x * 18.0);
          float streak = smoothstep(0.15, 0.85, (flow1 * 0.55 + flow2 * 0.45) * 0.5 + 0.5);
          float topFoam = smoothstep(0.86, 1.0, vUv.y);
          float botFoam = smoothstep(0.22, 0.0, vUv.y);
          float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          vec3 col = mix(uWaterColor, uFoamColor, clamp(streak * 0.65 + topFoam * 0.8 + botFoam * 0.9, 0.0, 1.0));
          float alpha = (0.78 + botFoam * 0.2) * edgeFade;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const waterfallRibbon = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, fallHeight, 8, 18),
      this.waterfallShaderMat
    );
    waterfallRibbon.position.set(0, fallHeight * 0.5, -1.6);
    waterfallRibbon.rotation.y = -0.52; // Angle cleanly toward spawn vista
    wfGroup.add(waterfallRibbon);

    // Sparkling Plunge Pool & Foam Ring at the waterfall base
    const poolMat = new THREE.MeshPhysicalMaterial({
      color: '#0EA5E9',
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.88,
    });
    const plungePool = new THREE.Mesh(new THREE.CircleGeometry(14, 24), poolMat);
    plungePool.rotation.x = -Math.PI / 2;
    plungePool.position.set(-2.5, 0.22, 3.5);
    wfGroup.add(plungePool);

    const foamMat = new THREE.MeshBasicMaterial({
      color: '#E0F2FE',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const foamRing = new THREE.Mesh(new THREE.RingGeometry(2.5, 6.2, 20), foamMat);
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.set(-0.6, 0.28, 0.6);
    wfGroup.add(foamRing);

    // Rising Waterfall Mist Particles
    const mistCount = isSoftwareGl ? 6 : 12;
    const mistGeo = new THREE.SphereGeometry(1.4, 7, 6);
    for (let i = 0; i < mistCount; i++) {
      const mMat = new THREE.MeshBasicMaterial({
        color: '#F0F9FF',
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(mistGeo, mMat);
      const origin = new THREE.Vector3(wx - 1.5 + (i % 4) * 1.4, baseGround + 0.8, wz + 0.5 + ((i * 7) % 3));
      mesh.position.copy(origin);
      this.group.add(mesh);
      this.mistPuffs.push({
        mesh,
        origin,
        age: (i / mistCount) * 2.8,
        life: 2.8 + (i % 3) * 0.5,
        vx: -0.45 + (i % 3) * 0.42,
        vy: 1.8 + (i % 3) * 0.45,
        vz: 0.5 + (i % 2) * 0.35,
      });
    }

    this.group.add(wfGroup);
    this.circleColliders.push({
      id: 'horizon-waterfall-cliff',
      x: wx,
      z: wz - 4,
      radius: 11.5,
    });
  }

  // --------------------------------------------------------------------------
  // 3. SCENIC MEDIEVAL-FANTASY VILLAGE SQUARE & COTTAGES OVERLOOK
  //    Positioned right beside (0, 148) so spawn & respawn immediately open onto
  //    a living medieval fantasy village plaza, cottages, market stalls, fountain,
  //    lanterns, carts, flowers & winding cobblestone promenade!
  // --------------------------------------------------------------------------
  private buildScenicFantasyVillageOverlook(castShadow: boolean, isSoftwareGl: boolean): void {
    const village = new THREE.Group();

    const plasterMat = new THREE.MeshStandardMaterial({ color: '#F5EFE2', roughness: 0.84 });
    const timberMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.86 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#9CA3AF', roughness: 0.88 });
    const cobbleMat = new THREE.MeshStandardMaterial({ color: '#A8A29E', roughness: 0.92 });
    const roofTerracotta = new THREE.MeshStandardMaterial({ color: '#B4532A', roughness: 0.72 });
    const roofSlate = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.68 });
    const roofEmerald = new THREE.MeshStandardMaterial({ color: '#1F5E4B', roughness: 0.72 });
    const winGlowMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      emissive: '#F59E0B',
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#FEF08A',
      emissive: '#FBBF24',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    this.windowMats.push(winGlowMat);
    this.lanternMats.push(lanternMat);

    // Cobblestone Village Plaza Deck centered at (26, 134) — completely open walkway from spawn (0, 148)
    const plazaY = sampleContinuousHeight(26, 134);
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 17.5, 0.22, 24), cobbleMat);
    plaza.position.set(26, plazaY + 0.05, 134);
    plaza.receiveShadow = true;
    village.add(plaza);

    // Stepping cobblestone path connecting spawn (0, 148) seamlessly into the village square (26, 134)
    for (let s = 1; s <= 7; s++) {
      const t = s / 8;
      const sx = THREE.MathUtils.lerp(4, 22, t);
      const sz = THREE.MathUtils.lerp(146, 137, t);
      const sy = sampleContinuousHeight(sx, sz);
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.14, 7), cobbleMat);
      stone.position.set(sx, sy + 0.05, sz);
      stone.receiveShadow = true;
      village.add(stone);
    }

    // Carved Multi-Tier Stone Water Fountain in center of plaza (26, 134)
    const fountain = new THREE.Group();
    fountain.position.set(26, plazaY + 0.1, 134);
    const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.9, 0.85, 16), stoneMat);
    basinOuter.position.y = 0.42;
    basinOuter.castShadow = castShadow;
    fountain.add(basinOuter);

    this.fountainWaterMat = new THREE.MeshPhysicalMaterial({
      color: '#38BDF8',
      roughness: 0.1,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.14, 16), this.fountainWaterMat);
    waterPool.position.y = 0.78;
    fountain.add(waterPool);

    const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 2.1, 10), stoneMat);
    spireBase.position.y = 1.4;
    fountain.add(spireBase);
    const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.5, 0.42, 12), stoneMat);
    upperBowl.position.y = 2.35;
    fountain.add(upperBowl);
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({ color: '#F59E0B', metalness: 0.7, roughness: 0.3 }));
    finial.position.y = 3.15;
    fountain.add(finial);

    this.fountainSplashRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.35, 16),
      new THREE.MeshBasicMaterial({ color: '#E0F2FE', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    this.fountainSplashRing.rotation.x = -Math.PI / 2;
    this.fountainSplashRing.position.y = 0.88;
    fountain.add(this.fountainSplashRing);

    village.add(fountain);
    this.circleColliders.push({ id: 'vista-village-fountain', x: 26, z: 134, radius: 2.9 });

    // Helper: Detailed Half-Timbered Medieval Fantasy Cottage with Chimney Smoke
    const addMedievalCottage = (
      id: string,
      cx: number,
      cz: number,
      rotY: number,
      w: number,
      d: number,
      h: number,
      roofMaterial: THREE.Material
    ) => {
      const cy = sampleContinuousHeight(cx, cz);
      const house = new THREE.Group();
      house.position.set(cx, cy, cz);
      house.rotation.y = rotY;

      // Stone foundation plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 1.1, d + 0.5), stoneMat);
      plinth.position.y = 0.55;
      plinth.castShadow = castShadow;
      plinth.receiveShadow = true;
      house.add(plinth);

      // Plaster upper walls
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plasterMat);
      body.position.y = 1.0 + h * 0.5;
      body.castShadow = castShadow;
      body.receiveShadow = true;
      house.add(body);

      // Half-timbered vertical & horizontal oak beams
      for (const sx of [-w * 0.5, 0, w * 0.5]) {
        for (const sz of [-d * 0.5, d * 0.5]) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.1, 0.24), timberMat);
          beam.position.set(sx, 1.0 + h * 0.5, sz);
          house.add(beam);
        }
      }
      const midBeamF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.24, d + 0.25), timberMat);
      midBeamF.position.y = 1.0 + h * 0.52;
      house.add(midBeamF);

      // Steep pitched fantasy gable roof (4-sided pyramid stretched cleanly)
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.92, 4), roofMaterial);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(w / Math.max(w, d) * 1.12, 1, d / Math.max(w, d) * 1.12);
      roof.position.y = 1.0 + h + h * 0.44;
      roof.castShadow = castShadow;
      house.add(roof);

      // Warm glowing windows on front & sides + wooden arched door
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.3, 0.22), timberMat);
      door.position.set(0, 1.25, d * 0.5 + 0.05);
      house.add(door);

      for (const wx of [-w * 0.3, w * 0.3]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 0.2), winGlowMat);
        win.position.set(wx, 1.0 + h * 0.58, d * 0.5 + 0.04);
        house.add(win);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.16, 0.28), timberMat);
        frame.position.set(wx, 1.0 + h * 0.58 - 0.62, d * 0.5 + 0.08);
        house.add(frame);
      }

      // Stone chimney + gentle drifting smoke puffs
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.05, h * 0.72, 1.05), stoneMat);
      chimney.position.set(w * 0.28, 1.0 + h + h * 0.55, -d * 0.15);
      house.add(chimney);

      if (!isSoftwareGl) {
        const smokeWorld = new THREE.Vector3(w * 0.28, 1.0 + h + h * 0.95, -d * 0.15);
        smokeWorld.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        smokeWorld.add(new THREE.Vector3(cx, cy, cz));
        for (let p = 0; p < 3; p++) {
          const puff = new THREE.Mesh(
            new THREE.SphereGeometry(0.45, 6, 6),
            new THREE.MeshBasicMaterial({ color: '#E2E8F0', transparent: true, opacity: 0.32, depthWrite: false })
          );
          puff.position.copy(smokeWorld);
          this.group.add(puff);
          this.smokePuffs.push({
            mesh: puff,
            origin: smokeWorld.clone(),
            age: p * 1.4,
            life: 4.2,
            driftX: 0.32,
            driftZ: -0.18,
          });
        }
      }

      village.add(house);
      const rad = Math.max(w, d) * 0.52;
      this.boxColliders.push({
        id,
        minX: cx - rad,
        maxX: cx + rad,
        minZ: cz - rad,
        maxZ: cz + rad,
        minY: cy,
        height: h + 4,
      });
    };

    // Frame the scenic village square cleanly south and north of the Z=125 East-West Highway!
    addMedievalCottage('vista-cottage-bakery', 46, 108, -0.45, 8.2, 6.6, 4.4, roofTerracotta);
    addMedievalCottage('vista-cottage-apothecary', 46, 144, -1.85, 7.6, 6.2, 4.2, roofEmerald);
    addMedievalCottage('vista-cottage-guildhall', 26, 106, 0.08, 10.2, 7.4, 5.2, roofSlate);
    addMedievalCottage('vista-cottage-weaver', 16, 107, 0.45, 7.2, 6.0, 4.1, roofTerracotta);
    addMedievalCottage('vista-cottage-inn', 34, 158, -2.55, 8.8, 6.8, 4.8, roofSlate);

    // Colorful Medieval Market Stalls with Striped Canopies + Crates
    const addMarketStall = (id: string, mx: number, mz: number, rotY: number, awningHex: string) => {
      const my = sampleContinuousHeight(mx, mz);
      const stall = new THREE.Group();
      stall.position.set(mx, my, mz);
      stall.rotation.y = rotY;

      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 1.3), timberMat);
      counter.position.y = 0.5;
      stall.add(counter);

      for (const px of [-1.48, 1.48]) {
        for (const pz of [-0.55, 0.55]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.7, 6), timberMat);
          post.position.set(px, 1.35, pz);
          stall.add(post);
        }
      }

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(3.55, 0.14, 1.95),
        new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.78 })
      );
      awning.position.set(0, 2.72, 0.08);
      awning.rotation.x = 0.18;
      stall.add(awning);

      // Produce baskets on counter
      const produceColors = ['#EF4444', '#F59E0B', '#22C55E'];
      for (let i = 0; i < 3; i++) {
        const basket = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 7, 6),
          new THREE.MeshStandardMaterial({ color: produceColors[i], roughness: 0.7 })
        );
        basket.scale.set(1.1, 0.65, 1.0);
        basket.position.set(-0.9 + i * 0.9, 1.12, 0);
        stall.add(basket);
      }

      village.add(stall);
      this.circleColliders.push({ id, x: mx, z: mz, radius: 1.65 });
    };

    addMarketStall('vista-stall-1', 21, 138, 0.45, '#DC2626');
    addMarketStall('vista-stall-2', 35, 138, -1.25, '#2563EB');
    addMarketStall('vista-stall-3', 28, 148, 2.8, '#D97706');

    // Wooden Merchant Cart / Wagon near the square entrance
    const cartY = sampleContinuousHeight(15, 144);
    const cart = new THREE.Group();
    cart.position.set(15, cartY, 144);
    cart.rotation.y = 0.55;
    const cartBed = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.72, 1.55), timberMat);
    cartBed.position.y = 0.92;
    cart.add(cartBed);
    const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 10);
    for (const wx of [-0.95, 0.95]) {
      for (const wz of [-0.84, 0.84]) {
        const wheel = new THREE.Mesh(wheelGeo, timberMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.55, wz);
        cart.add(wheel);
      }
    }
    const hayBale = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.68, 1.1),
      new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.9 })
    );
    hayBale.position.set(-0.4, 1.48, 0);
    cart.add(hayBale);
    village.add(cart);
    this.circleColliders.push({ id: 'vista-merchant-cart', x: 15, z: 144, radius: 1.65 });

    // Medieval Roofed Stone Well on the Village Square Plaza at (25, 139) (clear of Z=125 highway!)
    const wellY = sampleContinuousHeight(25, 139);
    const well = new THREE.Group();
    well.position.set(25, wellY, 139);
    const wellBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 1.05, 12), stoneMat);
    wellBase.position.y = 0.52;
    well.add(wellBase);
    for (const sx of [-0.92, 0.92]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), timberMat);
      post.position.set(sx, 1.6, 0);
      well.add(post);
    }
    const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.15, 4), roofTerracotta);
    wellRoof.rotation.y = Math.PI / 4;
    wellRoof.position.y = 3.15;
    well.add(wellRoof);
    village.add(well);
    this.circleColliders.push({ id: 'vista-village-well', x: 25, z: 139, radius: 1.3 });

    // Warm Lantern Posts & Wildflower Clusters lining the scenic approach (clear of road lanes)
    const lanternCoords: [number, number][] = [
      [13, 141],
      [21, 143],
      [33, 135],
      [22, 114],
      [37, 141],
    ];
    for (const [lx, lz] of lanternCoords) {
      const ly = sampleContinuousHeight(lx, lz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.6, 6), timberMat);
      post.position.set(lx, ly + 1.8, lz);
      village.add(post);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.1), timberMat);
      arm.position.set(lx + 0.3, ly + 3.45, lz);
      village.add(arm);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), lanternMat);
      orb.position.set(lx + 0.62, ly + 3.18, lz);
      village.add(orb);
    }

    // Lush Wildflower Meadow Blooms around the spawn overlook & plaza rim
    const flowerPalette = ['#F472B6', '#FACC15', '#A78BFA', '#FB7185', '#38BDF8', '#FFFFFF'];
    const flowerGeo = new THREE.DodecahedronGeometry(0.2, 0);
    const stemMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.85 });
    for (let f = 0; f < (isSoftwareGl ? 22 : 46); f++) {
      const ang = (f / (isSoftwareGl ? 22 : 46)) * Math.PI * 2;
      const rad = 11.5 + (f % 5) * 3.8;
      const fx = 18 + Math.cos(ang) * rad;
      const fz = 138 + Math.sin(ang) * rad;
      // Keep direct spawn center clear
      if (Math.hypot(fx - 0, fz - 148) < 6.5) continue;
      const fy = sampleContinuousHeight(fx, fz);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.32, 5, 5), stemMat);
      bush.scale.set(1.2, 0.55, 1.2);
      bush.position.set(fx, fy + 0.14, fz);
      village.add(bush);
      const bloom = new THREE.Mesh(
        flowerGeo,
        new THREE.MeshStandardMaterial({
          color: flowerPalette[f % flowerPalette.length],
          roughness: 0.6,
        })
      );
      bloom.position.set(fx, fy + 0.34, fz);
      village.add(bloom);
    }

    this.group.add(village);
  }

  // --------------------------------------------------------------------------
  // 4. FLOATING ARCANE CRYSTAL RUINS NEAR CASTLE CLIFF
  // --------------------------------------------------------------------------
  private buildFloatingArcaneCrystals(cx: number, cz: number): void {
    const crysMat = new THREE.MeshStandardMaterial({
      color: '#67E8F9',
      emissive: '#0EA5E9',
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.35,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.78,
    });

    const offsets: [number, number, number, number][] = [
      [-18, 22, -6, 2.2],
      [26, 26, 12, 1.9],
      [-6, 30, 18, 1.6],
      [12, 34, -18, 2.5],
    ];

    for (let i = 0; i < offsets.length; i++) {
      const [ox, alt, oz, scale] = offsets[i];
      const px = cx + ox;
      const pz = cz + oz;
      const py = Math.max(8, sampleContinuousHeight(px, pz)) + alt;
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(scale, 0), crysMat);
      mesh.scale.set(0.75, 1.85, 0.75);
      mesh.position.set(px, py, pz);

      const halo = new THREE.Mesh(new THREE.TorusGeometry(scale * 1.15, 0.14, 6, 18), ringMat);
      halo.rotation.x = Math.PI / 2.2;
      mesh.add(halo);

      this.group.add(mesh);
      this.crystals.push({
        mesh,
        baseY: py,
        phase: i * 1.7,
        spinSpeed: 0.45 + i * 0.12,
      });
    }
  }

  // --------------------------------------------------------------------------
  // 5. VOLUMETRIC SUNBEAMS (GOD RAYS) & DRIFTING 3D LAYERED SKY CLOUDS
  // --------------------------------------------------------------------------
  private buildVolumetricSunbeams(isSoftwareGl: boolean): void {
    const beamCount = isSoftwareGl ? 3 : 5;
    const beamGeo = new THREE.ConeGeometry(16, 110, 10, 1, true);
    const spots: [number, number][] = [
      [85, 110],
      [148, 88],
      [35, 128],
      [120, 62],
      [62, 152],
    ];
    for (let i = 0; i < beamCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#FEF3C7',
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const beam = new THREE.Mesh(beamGeo, mat);
      beam.position.set(spots[i][0], 58, spots[i][1]);
      beam.rotation.z = -0.34;
      beam.rotation.x = 0.18;
      this.group.add(beam);
      this.sunbeamMats.push(mat);
    }
  }

  private buildLayered3DClouds(isSoftwareGl: boolean): void {
    const cloudCount = isSoftwareGl ? 10 : 18;
    const puffGeo = new THREE.SphereGeometry(1, 8, 6);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#E0F2FE',
      emissiveIntensity: 0.22,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
    });
    this.cloudMats.push(cloudMat);

    for (let i = 0; i < cloudCount; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        const rx = (p - (puffs - 1) * 0.5) * 9.5;
        const ry = p === Math.floor(puffs / 2) ? 2.8 : 0.4;
        const rz = ((p * 7) % 3 - 1) * 3.5;
        const sx = 9 + (p % 2) * 5;
        const sy = 4.2 + (p === 1 ? 2.4 : 0);
        const sz = 7.5 + (p % 2) * 3;
        m.position.set(rx, ry, rz);
        m.scale.set(sx, sy, sz);
        cg.add(m);
      }

      const angle = (i / cloudCount) * Math.PI * 2;
      const dist = 70 + (i % 5) * 58;
      const bx = Math.cos(angle) * dist;
      const bz = Math.sin(angle) * dist + 60;
      const alt = 98 + (i % 4) * 14;
      cg.position.set(bx, alt, bz);
      this.group.add(cg);
      this.clouds.push({
        group: cg,
        baseX: bx,
        baseZ: bz,
        altitude: alt,
        driftSpeed: 1.4 + (i % 4) * 0.45,
        phase: i * 1.13,
      });
    }
  }

  // --------------------------------------------------------------------------
  // 6. POOLED MOVEMENT & WATER VFX (SPRINT DUST, LANDING RING, SWIM WAKE)
  // --------------------------------------------------------------------------
  private initMovementVfxPool(poolSize: number): void {
    const dustGeo = new THREE.SphereGeometry(0.24, 6, 5);
    const ringGeo = new THREE.RingGeometry(0.22, 0.42, 16);
    ringGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < poolSize; i++) {
      const isRing = i % 3 === 0;
      const mat = new THREE.MeshBasicMaterial({
        color: isRing ? '#E0F2FE' : '#E7DFCF',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(isRing ? ringGeo : dustGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.vfxPool.push({
        mesh,
        mat,
        active: false,
        kind: isRing ? 'ring' : 'dust',
        age: 0,
        life: 0.6,
        vx: 0,
        vy: 0,
        vz: 0,
        startScale: 0.4,
        endScale: 1.6,
      });
    }
  }

  public spawnMoveDust(x: number, y: number, z: number, count = 2, tintHex = '#E5DEC9'): void {
    let spawned = 0;
    for (let i = 0; i < this.vfxPool.length && spawned < count; i++) {
      const p = this.vfxPool[i];
      if (p.active || p.kind === 'ring') continue;
      p.active = true;
      p.kind = 'dust';
      p.age = 0;
      p.life = 0.48 + Math.random() * 0.24;
      p.vx = (Math.random() - 0.5) * 1.2;
      p.vy = 0.65 + Math.random() * 0.65;
      p.vz = (Math.random() - 0.5) * 1.2;
      p.startScale = 0.45;
      p.endScale = 1.65;
      p.mat.color.set(tintHex);
      p.mat.opacity = 0.5;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.35, y + 0.14, z + (Math.random() - 0.5) * 0.35);
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
      spawned += 1;
    }
  }

  public spawnWaterRipple(x: number, z: number, strong = false): void {
    for (let i = 0; i < this.vfxPool.length; i++) {
      const p = this.vfxPool[i];
      if (p.active || p.kind !== 'ring') continue;
      p.active = true;
      p.age = 0;
      p.life = strong ? 0.95 : 0.72;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.startScale = strong ? 0.7 : 0.45;
      p.endScale = strong ? 3.8 : 2.35;
      p.mat.color.set('#E0F2FE');
      p.mat.opacity = strong ? 0.72 : 0.48;
      p.mesh.position.set(x, WATER_LEVEL + 0.06, z);
      p.mesh.scale.setScalar(p.startScale);
      p.mesh.visible = true;
      break;
    }
    if (strong) {
      this.spawnMoveDust(x, WATER_LEVEL + 0.05, z, 4, '#E0F2FE');
    }
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerSpeed: number,
    inWater: boolean,
    grounded: boolean,
    isNight: boolean,
    isGoldenHour: boolean,
    weather: string
  ): void {
    // 1. Animate waterfall shader
    if (this.waterfallShaderMat) {
      this.waterfallShaderMat.uniforms.uTime.value = elapsed;
    }

    // 2. Animate fountain splash ripple
    if (this.fountainSplashRing) {
      const s = 0.75 + ((elapsed * 0.9) % 1) * 0.9;
      this.fountainSplashRing.scale.setScalar(s);
    }

    // 3. Flutter royal castle banners & wind-reactive outdoor props (parasols, canopies)
    const windMul =
      weather === 'stormy' ? 2.45 : weather === 'windy' ? 1.9 : weather === 'rainy' ? 1.35 : 1.0;
    for (let i = 0; i < this.flags.length; i++) {
      this.flags[i].rotation.y = Math.sin(elapsed * (3.4 * windMul) + i * 0.8) * (0.24 * Math.min(1.85, windMul));
    }
    for (let i = 0; i < this.swayProps.length; i++) {
      const sp = this.swayProps[i];
      sp.obj.rotation.z = sp.baseRotZ + Math.sin(elapsed * (1.8 * windMul) + sp.phase) * (0.045 * windMul);
    }

    // 3B. Weather-reactive Rain Puddles & Street Raindrop Ripples
    const isWet = weather === 'rainy' || weather === 'stormy';
    const targetPuddleOpacity = weather === 'stormy' ? 0.68 : weather === 'rainy' ? 0.52 : 0.0;
    for (let i = 0; i < this.rainPuddleMats.length; i++) {
      const mat = this.rainPuddleMats[i];
      mat.opacity = THREE.MathUtils.damp(mat.opacity, targetPuddleOpacity, 1.8, dt);
      mat.roughness = isWet ? 0.06 : 0.45;
    }
    this.rainRippleCooldown = Math.max(0, this.rainRippleCooldown - dt);
    if (isWet && this.rainRippleCooldown <= 0) {
      this.rainRippleCooldown = weather === 'stormy' ? 0.16 : 0.3;
      const rx = playerPos.x + (Math.random() - 0.5) * 14;
      const rz = playerPos.z + (Math.random() - 0.5) * 14;
      const ry = sampleContinuousHeight(rx, rz);
      if (ry > 0.25) {
        this.spawnMoveDust(rx, ry + 0.02, rz, 1, '#BAE6FD');
      }
    }

    // 4. Bob & spin floating arcane crystals
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 1.4 + c.phase) * 1.35;
      c.mesh.rotation.y += c.spinSpeed * dt;
    }

    // 5. Drift 3D sky clouds centered softly around the player's broad hemisphere
    const cloudTint = isNight
      ? '#334155'
      : isGoldenHour
        ? '#FDE6C4'
        : weather === 'stormy' || weather === 'rainy'
          ? '#94A3B8'
          : '#FFFFFF';
    for (let i = 0; i < this.cloudMats.length; i++) {
      this.cloudMats[i].color.set(cloudTint);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const cl = this.clouds[i];
      const offsetX = ((cl.baseX + elapsed * cl.driftSpeed - playerPos.x + 360) % 720) - 360;
      const offsetZ = ((cl.baseZ - playerPos.z + 360) % 720) - 360;
      cl.group.position.set(
        playerPos.x + offsetX,
        cl.altitude + Math.sin(elapsed * 0.35 + cl.phase) * 1.6,
        playerPos.z + offsetZ
      );
    }

    // 6. Modulate volumetric sunbeams, cottage windows & street lanterns by time of day
    const sunbeamOpacity =
      isNight || weather === 'stormy' || weather === 'rainy'
        ? 0.0
        : isGoldenHour
          ? 0.082
          : 0.048;
    const sunbeamTint = isGoldenHour ? '#FDBA74' : '#FEF9C3';
    for (let i = 0; i < this.sunbeamMats.length; i++) {
      this.sunbeamMats[i].opacity = sunbeamOpacity * (0.85 + 0.15 * Math.sin(elapsed * 0.6 + i));
      this.sunbeamMats[i].color.set(sunbeamTint);
    }

    const warmIntensity = isNight ? 1.85 : isGoldenHour ? 1.25 : 0.42;
    for (let i = 0; i < this.windowMats.length; i++) {
      this.windowMats[i].emissiveIntensity = warmIntensity;
    }
    for (let i = 0; i < this.lanternMats.length; i++) {
      this.lanternMats[i].emissiveIntensity = isNight ? 2.4 : isGoldenHour ? 1.5 : 0.55;
    }

    // 7. Rise chimney smoke & waterfall mist puffs
    for (let i = 0; i < this.smokePuffs.length; i++) {
      const sp = this.smokePuffs[i];
      sp.age += dt;
      if (sp.age >= sp.life) sp.age -= sp.life;
      const t = sp.age / sp.life;
      sp.mesh.position.set(
        sp.origin.x + sp.driftX * sp.age + Math.sin(elapsed + i) * 0.18,
        sp.origin.y + sp.age * 1.15,
        sp.origin.z + sp.driftZ * sp.age
      );
      sp.mesh.scale.setScalar(0.6 + t * 1.6);
      const mat = sp.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(t * Math.PI) * 0.32;
    }

    for (let i = 0; i < this.mistPuffs.length; i++) {
      const mp = this.mistPuffs[i];
      mp.age += dt;
      if (mp.age >= mp.life) mp.age -= mp.life;
      const t = mp.age / mp.life;
      mp.mesh.position.set(
        mp.origin.x + mp.vx * mp.age,
        mp.origin.y + mp.vy * mp.age,
        mp.origin.z + mp.vz * mp.age
      );
      mp.mesh.scale.setScalar(0.8 + t * 2.2);
      const mat = mp.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(t * Math.PI) * 0.34;
    }

    // 8. Spawn live footstep sprint dust & swimming water wake ripples
    this.dustCooldown = Math.max(0, this.dustCooldown - dt);
    this.wakeCooldown = Math.max(0, this.wakeCooldown - dt);

    if (inWater && this.wakeCooldown <= 0) {
      this.spawnWaterRipple(playerPos.x, playerPos.z, playerSpeed > 3.5);
      this.wakeCooldown = playerSpeed > 2.5 ? 0.24 : 0.55;
    } else if (!inWater && grounded && playerSpeed > 6.2 && this.dustCooldown <= 0) {
      this.spawnMoveDust(playerPos.x, playerPos.y, playerPos.z, playerSpeed > 9.0 ? 2 : 1);
      this.dustCooldown = playerSpeed > 9.0 ? 0.14 : 0.24;
    }

    // Update active pooled movement VFX particles
    for (let i = 0; i < this.vfxPool.length; i++) {
      const p = this.vfxPool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.setScalar(sc);
      p.mat.opacity = (1 - t) * (p.kind === 'ring' ? 0.62 : 0.48);
    }
  }

  // --------------------------------------------------------------------------
  // 3B. ENTERABLE WILLOWBROOK HOME, CAFÉ LUMIÈRE & GTA-GRADE STREETSCAPE
  // --------------------------------------------------------------------------
  private buildWillowbrookLivingNeighborhood(castShadow: boolean): void {
    const hood = new THREE.Group();
    const baseRoadY = sampleContinuousHeight(0, 148);

    const concreteMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.85 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.78 });
    const whitePaintMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.78 });
    const yellowLineMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.72 });
    const warmWoodMat = new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 0.72 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#4A2F1D', roughness: 0.78 });
    const creamWallMat = new THREE.MeshStandardMaterial({ color: '#F4EDE1', roughness: 0.8 });
    const slateRoofMat = new THREE.MeshStandardMaterial({ color: '#2B394F', roughness: 0.62, metalness: 0.16 });
    const bistroWallMat = new THREE.MeshStandardMaterial({ color: '#E8DAC6', roughness: 0.78 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#BAE6FD',
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.42,
    });

    this.premiumMats = createPremiumInteriorMaterials(4);
    const pm = this.premiumMats;

    const addBoxWallCollider = (id: string, wx: number, wz: number, ww: number, wh: number, wd: number, baseY: number) => {
      this.boxColliders.push({
        id,
        minX: wx - ww * 0.5 - 0.08,
        maxX: wx + ww * 0.5 + 0.08,
        minZ: wz - wd * 0.5 - 0.08,
        maxZ: wz + wd * 0.5 + 0.08,
        minY: baseY,
        height: baseY + wh + 0.25,
      });
    };

    const registerInteriorZone = (name: string, cx: number, cz: number, w: number, d: number) => {
      this.interiorZones.push({
        name,
        minX: cx - w * 0.5 + 0.35,
        maxX: cx + w * 0.5 - 0.35,
        minZ: cz - d * 0.5 + 0.35,
        maxZ: cz + d * 0.5 - 0.35,
      });
    };

    // --- A. GTA-STYLE AVENUE MARKINGS, CROSSWALK, SIDEWALKS, BUS SHELTER & STREETLAMPS ---
    for (let z = 114; z <= 174; z += 6) {
      const y = sampleContinuousHeight(0, z) + 0.04;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 3.2), yellowLineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, y, z);
      hood.add(dash);
    }

    // Crisp Zebra Crosswalk at z = 144 connecting Home/Café (west) to Village Plaza (east)
    const cwY = sampleContinuousHeight(0, 144) + 0.05;
    for (let x = -5.6; x <= 5.6; x += 1.4) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 3.0), whitePaintMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(x, cwY, 144);
      hood.add(stripe);
    }

    // Raised Sidewalk Curbs along the entire West Neighborhood Block (Supermarket -> Café -> Bus Stop -> Home -> Garage)
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 82), concreteMat);
    sidewalk.position.set(-9.4, baseRoadY + 0.09, 145);
    sidewalk.receiveShadow = true;
    hood.add(sidewalk);

    // Modern Streetlamp Poles set back cleanly on sidewalks (clear of X=0 & Z=125 road intersections!)
    const lampSpots: [number, number][] = [
      [-9.6, 108],
      [-9.6, 115],
      [-9.6, 141],
      [-9.6, 158],
      [-9.6, 174],
      [9.6, 112],
      [9.6, 137],
      [9.6, 156],
      [9.6, 174],
    ];
    for (let i = 0; i < lampSpots.length; i++) {
      const [lx, lz] = lampSpots[i];
      const ly = sampleContinuousHeight(lx, lz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 8), darkSteelMat);
      pole.position.set(lx, ly + 2.7, lz);
      pole.castShadow = castShadow;
      hood.add(pole);

      const armDir = lx < 0 ? 1 : -1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), darkSteelMat);
      arm.position.set(lx + armDir * 0.65, ly + 5.25, lz);
      hood.add(arm);

      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#FEF3C7',
        emissive: '#F59E0B',
        emissiveIntensity: 0.7,
        roughness: 0.2,
      });
      this.lanternMats.push(bulbMat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), bulbMat);
      bulb.position.set(lx + armDir * 1.25, ly + 5.1, lz);
      hood.add(bulb);
      this.circleColliders.push({ id: `willow-lamp-${i}`, x: lx, z: lz, radius: 0.28 });
    }

    // Glass Willowbrook Transit Bus Stop Shelter at (-9.6, 144.5)
    const busY = sampleContinuousHeight(-9.6, 144.5);
    const busShelter = new THREE.Group();
    busShelter.position.set(-9.6, busY + 0.18, 144.5);
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 4.2), darkSteelMat);
    shelterRoof.position.set(0, 2.55, 0);
    busShelter.add(shelterRoof);
    const shelterBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 3.9), glassMat);
    shelterBack.position.set(-0.85, 1.25, 0);
    busShelter.add(shelterBack);
    for (const pz of [-1.85, 1.85]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.55, 0.1), darkSteelMat);
      p.position.set(-0.85, 1.27, pz);
      busShelter.add(p);
    }
    const busBench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 2.6), warmWoodMat);
    busBench.position.set(-0.42, 0.5, 0);
    busShelter.add(busBench);
    const routeBoardMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    this.lanternMats.push(routeBoardMat);
    const routeBoard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.85), routeBoardMat);
    routeBoard.position.set(0, 1.35, -1.95);
    busShelter.add(routeBoard);
    hood.add(busShelter);
    addBoxWallCollider('willow-bus-shelter', -10.35, 144.5, 0.65, 2.8, 4.1, busY);

    // Functional Zynora Express Public Transit Bus Stop Interactable
    this.interactables.push({
      id: 'willow-bus-stop',
      title: 'Willowbrook Express Transit Stop',
      subtitle: 'Public Bus Line · Live Continental Service',
      actionLabel: 'Board Express Bus (10 ZC)',
      kind: 'transit',
      x: -8.6,
      y: busY + 1.1,
      z: 144.5,
      radius: 3.6,
      bodyText: 'Board the Zynora Express Bus to commute to Downtown Zynora Plaza, Azure Coast Marina, or Hearthstone Village.',
      details: ['10 Zynora Credits per ticket', 'Direct stops at Downtown, Marina Pier & Hearthstone'],
    });

    // --- B. PREMIUM ENTERABLE MULTI-ROOM STARTER HOME — WILLOWBROOK RESIDENCE #14 ---
    // Centered at (-20.2, 155.5), 14.0m × 11.6m × 4.5m with a wide 3.6m sunlit East doorway!
    const homeX = -20.2;
    const homeZ = 155.5;
    const homeY = sampleContinuousHeight(homeX, homeZ);
    const homeW = 14.0;
    const homeD = 11.6;
    const homeH = 4.5;
    const doorW = 3.6;
    const wallT = 0.36;
    registerInteriorZone('Willowbrook Residence #14', homeX, homeZ, homeW, homeD);

    // Main Oak Hardwood Floor + Dedicated Marble Kitchen Zone & Tiled Bathroom Floor
    const homeFloor = new THREE.Mesh(new THREE.BoxGeometry(homeW, 0.22, homeD), pm.oakFloor);
    homeFloor.position.set(homeX, homeY + 0.11, homeZ);
    homeFloor.receiveShadow = true;
    hood.add(homeFloor);

    const kitchenFloor = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.03, 5.2), pm.marbleTile);
    kitchenFloor.position.set(homeX - 3.6, homeY + 0.23, homeZ + 3.0);
    kitchenFloor.receiveShadow = true;
    hood.add(kitchenFloor);

    const bathFloor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.03, 4.4), pm.bathroomTile);
    bathFloor.position.set(homeX + 4.4, homeY + 0.23, homeZ + 3.4);
    bathFloor.receiveShadow = true;
    hood.add(bathFloor);

    // Paved Front Driveway Strip & Covered Timber Welcome Porch facing Willowbrook Ave (+X)
    const driveway = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.05, 5.2), concreteMat);
    driveway.position.set(homeX + homeW * 0.5 + 2.3, homeY + 0.03, homeZ);
    driveway.receiveShadow = true;
    hood.add(driveway);

    const porch = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.18, homeD * 0.78), pm.lightOakWood);
    porch.position.set(homeX + homeW * 0.5 + 1.2, homeY + 0.09, homeZ);
    porch.receiveShadow = true;
    hood.add(porch);

    // Porch Roof Overhang + Sculpted Timber Columns + Warm Exterior Sconces
    const porchCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, homeD * 0.82), slateRoofMat);
    porchCanopy.position.set(homeX + homeW * 0.5 + 1.35, homeY + homeH - 0.18, homeZ);
    porchCanopy.castShadow = castShadow;
    hood.add(porchCanopy);

    for (const pz of [-homeD * 0.36, -doorW * 0.58, doorW * 0.58, homeD * 0.36]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, homeH - 0.38, 0.22), pm.walnutWood);
      col.position.set(homeX + homeW * 0.5 + 2.32, homeY + 0.18 + (homeH - 0.38) * 0.5, homeZ + pz);
      col.castShadow = castShadow;
      hood.add(col);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.65, 0.38), pm.stoneCladding);
      base.position.set(homeX + homeW * 0.5 + 2.32, homeY + 0.5, homeZ + pz);
      hood.add(base);
    }

    const addHomeWall = (id: string, wx: number, wz: number, ww: number, wh: number, wd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), pm.stuccoCream);
      m.position.set(wx, homeY + 0.22 + wh * 0.5, wz);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      hood.add(m);
      // Stone wainscoting trim along lower exterior band
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.06, 0.95, wd + 0.06), pm.stoneCladding);
      skirt.position.set(wx, homeY + 0.22 + 0.475, wz);
      hood.add(skirt);
      addBoxWallCollider(id, wx, wz, ww, wh, wd, homeY);
    };

    // North, South, West solid walls + Split East doorway wall
    addHomeWall('home-w-north', homeX, homeZ - homeD * 0.5 + wallT * 0.5, homeW, homeH, wallT);
    addHomeWall('home-w-south', homeX, homeZ + homeD * 0.5 - wallT * 0.5, homeW, homeH, wallT);
    addHomeWall('home-w-west', homeX - homeW * 0.5 + wallT * 0.5, homeZ, wallT, homeH, homeD);
    const eastWing = (homeD - doorW) * 0.5;
    addHomeWall('home-w-east-n', homeX + homeW * 0.5 - wallT * 0.5, homeZ - homeD * 0.5 + eastWing * 0.5, wallT, homeH, eastWing);
    addHomeWall('home-w-east-s', homeX + homeW * 0.5 - wallT * 0.5, homeZ + homeD * 0.5 - eastWing * 0.5, wallT, homeH, eastWing);

    // Framed Glass Architectural Windows on East, North & South walls
    const addWindowFrame = (wx: number, wy: number, wz: number, ww: number, wh: number, wd: number) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), pm.walnutWood);
      frame.position.set(wx, wy, wz);
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(ww > wd ? ww - 0.16 : ww + 0.04, wh - 0.16, wd > ww ? wd - 0.16 : wd + 0.04),
        pm.glassPanel
      );
      pane.position.set(wx, wy, wz);
      hood.add(frame, pane);
    };
    addWindowFrame(homeX + homeW * 0.5 - wallT * 0.5, homeY + 2.35, homeZ - 3.65, wallT + 0.08, 1.85, 2.25);
    addWindowFrame(homeX + homeW * 0.5 - wallT * 0.5, homeY + 2.35, homeZ + 3.65, wallT + 0.08, 1.85, 2.25);
    addWindowFrame(homeX + 2.4, homeY + 2.35, homeZ - homeD * 0.5 + wallT * 0.5, 2.6, 1.85, wallT + 0.08);
    addWindowFrame(homeX - 3.2, homeY + 2.35, homeZ - homeD * 0.5 + wallT * 0.5, 2.4, 1.85, wallT + 0.08);
    addWindowFrame(homeX - 2.6, homeY + 2.35, homeZ + homeD * 0.5 - wallT * 0.5, 2.4, 1.85, wallT + 0.08);

    // Pleated Window Curtains + Brushed-Steel Curtain Rods on Interior Window Alcoves
    const curtainMat = new THREE.MeshStandardMaterial({ color: '#EAE0D2', roughness: 0.92 });
    const addPleatedCurtains = (cx: number, cy: number, cz: number, span: number, alongZ: boolean) => {
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, span + 0.48, 8),
        pm.brushedSteel
      );
      if (alongZ) rod.rotation.x = Math.PI / 2;
      else rod.rotation.z = Math.PI / 2;
      rod.position.set(cx, cy + 1.05, cz);
      hood.add(rod);
      for (const side of [-1, 1] as const) {
        const panelCenter = side * (span * 0.5 + 0.04);
        for (let p = -1; p <= 1; p++) {
          const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 2.28, 7), curtainMat);
          if (alongZ) {
            pleat.position.set(cx, cy - 0.08, cz + panelCenter + p * 0.09);
          } else {
            pleat.position.set(cx + panelCenter + p * 0.09, cy - 0.08, cz);
          }
          hood.add(pleat);
        }
      }
    };
    addPleatedCurtains(homeX + homeW * 0.5 - wallT - 0.12, homeY + 2.35, homeZ - 3.65, 2.25, true);
    addPleatedCurtains(homeX + 2.4, homeY + 2.35, homeZ - homeD * 0.5 + wallT + 0.12, 2.6, false);
    addPleatedCurtains(homeX - 3.2, homeY + 2.35, homeZ - homeD * 0.5 + wallT + 0.12, 2.4, false);

    // Door transom, brass house number plaque (#14), and glowing porch sconces
    const homeTransom = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.14, 0.95, doorW + 0.34), pm.walnutWood);
    homeTransom.position.set(homeX + homeW * 0.5 - wallT * 0.5, homeY + 0.22 + homeH - 0.47, homeZ);
    hood.add(homeTransom);

    const plaqueMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.3, metalness: 0.5 });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.62), plaqueMat);
    plaque.position.set(homeX + homeW * 0.5 + 0.06, homeY + 2.45, homeZ - 2.2);
    const plaqueTrim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.42), pm.brassAccent);
    plaqueTrim.position.set(homeX + homeW * 0.5 + 0.07, homeY + 2.45, homeZ - 2.2);
    hood.add(plaque, plaqueTrim);

    const homeLampMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      emissive: '#FBBF24',
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });
    this.windowMats.push(homeLampMat);

    for (const sz of [-doorW * 0.5 - 0.35, doorW * 0.5 + 0.35]) {
      const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.32, 8), homeLampMat);
      sconce.position.set(homeX + homeW * 0.5 + 0.12, homeY + 2.65, homeZ + sz);
      hood.add(sconce);
    }

    // Architectural Craftsman Pitched Roof + Stone Chimney + Warm Recessed Ceiling Fixtures
    const homeRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(homeW, homeD) * 0.74, 3.3, 4), slateRoofMat);
    homeRoof.rotation.y = Math.PI / 4;
    homeRoof.position.set(homeX, homeY + 0.22 + homeH + 1.62, homeZ);
    homeRoof.castShadow = castShadow;
    hood.add(homeRoof);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.8, 1.35), pm.stoneCladding);
    chimney.position.set(homeX - 3.6, homeY + homeH + 1.9, homeZ - 3.4);
    chimney.castShadow = castShadow;
    hood.add(chimney);

    for (const [lx, lz] of [
      [homeX + 2.8, homeZ - 2.4],
      [homeX - 3.4, homeZ - 2.4],
      [homeX - 3.2, homeZ + 2.6],
      [homeX + 4.2, homeZ + 3.2],
    ]) {
      const fixture = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.14, 12), homeLampMat);
      fixture.position.set(lx, homeY + homeH - 0.04, lz);
      hood.add(fixture);
    }

    // Half-Height Open Architectural Room Dividers (non-blocking visual zoning)
    const bedDivider = new THREE.Mesh(new THREE.BoxGeometry(0.18, homeH - 0.2, 3.4), pm.stuccoCream);
    bedDivider.position.set(homeX - 0.5, homeY + 0.22 + (homeH - 0.2) * 0.5, homeZ - 3.9);
    hood.add(bedDivider);

    // ---------------- 1. LIVING ROOM (EAST-NORTH) ----------------
    const livX = homeX + 2.8;
    const livZ = homeZ - 2.5;

    // Textured Woven Rug
    const rug = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.035, 3.1), pm.wovenRug);
    rug.position.set(livX, homeY + 0.24, livZ + 0.25);
    rug.receiveShadow = true;
    hood.add(rug);

    // Composite 10-Part Designer Sofa (walnut base, armrests, 3 seat cushions, 3 back cushions, 2 throw pillows)
    const sofaG = new THREE.Group();
    sofaG.position.set(livX, homeY + 0.22, homeZ - 4.75);
    const sofaPlinth = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 1.08), pm.walnutWood);
    sofaPlinth.position.set(0, 0.18, 0);
    sofaG.add(sofaPlinth);
    for (const lx of [-1.42, 1.42]) {
      for (const lz of [-0.42, 0.42]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.16, 6), pm.brassAccent);
        leg.position.set(lx, 0.08, lz);
        sofaG.add(leg);
      }
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 1.06), pm.sofaFabric);
      arm.position.set(lx, 0.52, 0);
      sofaG.add(arm);
    }
    const sofaBackFrame = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.72, 0.2), pm.sofaFabric);
    sofaBackFrame.position.set(0, 0.64, -0.44);
    sofaG.add(sofaBackFrame);
    for (let c = -1; c <= 1; c++) {
      const seatC = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 0.88), pm.sofaFabric);
      seatC.position.set(c * 0.91, 0.39, 0.08);
      const backC = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.44, 0.2), pm.sofaFabric);
      backC.position.set(c * 0.91, 0.72, -0.28);
      backC.rotation.x = -0.14;
      sofaG.add(seatC, backC);
    }
    for (const px of [-1.05, 1.05]) {
      const throwP = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.14), pm.pillowFabric);
      throwP.position.set(px, 0.66, -0.12);
      throwP.rotation.set(-0.22, px < 0 ? 0.32 : -0.32, 0.1);
      sofaG.add(throwP);
    }
    hood.add(sofaG);

    // Walnut & Glass Coffee Table with Decorative Book + Ceramic Cup
    const coffeeG = new THREE.Group();
    coffeeG.position.set(livX, homeY + 0.22, livZ - 0.15);
    const cGlass = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 0.82), pm.glassPanel);
    cGlass.position.y = 0.44;
    const cShelf = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.68), pm.walnutWood);
    cShelf.position.y = 0.2;
    for (const lx of [-0.68, 0.68]) {
      for (const lz of [-0.34, 0.34]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.06), pm.walnutWood);
        leg.position.set(lx, 0.22, lz);
        coffeeG.add(leg);
      }
    }
    const artBook = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.24), pm.duvetFabric);
    artBook.position.set(-0.32, 0.49, 0.06);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.1, 10), whitePaintMat);
    mug.position.set(0.34, 0.52, -0.08);
    coffeeG.add(cGlass, cShelf, artBook, mug);
    hood.add(coffeeG);

    // Media Console + Thin-Bezel Smart TV mounted on living room side wall
    const tvConsole = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 2.3), pm.walnutWood);
    tvConsole.position.set(homeX - 0.1, homeY + 0.5, livZ - 0.8);
    const tvBezel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 1.85), darkSteelMat);
    tvBezel.position.set(homeX - 0.36, homeY + 1.65, livZ - 0.8);
    const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.94, 1.74), pm.screenGloss);
    tvScreen.position.set(homeX - 0.34, homeY + 1.65, livZ - 0.8);
    hood.add(tvConsole, tvBezel, tvScreen);

    // Standing Brass Floor Lamp + Indoor Potted Ficus Plant + Framed Wall Art
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.72, 8), pm.brassAccent);
    lampStem.position.set(livX + 2.1, homeY + 1.08, homeZ - 4.8);
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 12), pm.brassAccent);
    lampBase.position.set(livX + 2.1, homeY + 0.25, homeZ - 4.8);
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.36, 12), homeLampMat);
    lampShade.position.set(livX + 2.1, homeY + 1.98, homeZ - 4.8);
    hood.add(lampStem, lampBase, lampShade);

    const plantPot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.44, 10), pm.stuccoCream);
    plantPot.position.set(livX + 2.9, homeY + 0.44, homeZ - 4.7);
    const plantTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.72, 6), pm.walnutWood);
    plantTrunk.position.set(livX + 2.9, homeY + 0.94, homeZ - 4.7);
    const plantLeafMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.78 });
    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), plantLeafMat);
      leaf.position.set(livX + 2.9 + Math.cos(a) * 0.2, homeY + 1.38 + (f % 2) * 0.18, homeZ - 4.7 + Math.sin(a) * 0.2);
      hood.add(leaf);
    }
    hood.add(plantPot, plantTrunk);

    // Framed Landscape Painting above Sofa
    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.2, 0.08), pm.walnutWood);
    artFrame.position.set(livX, homeY + 2.3, homeZ - homeD * 0.5 + wallT + 0.05);
    const artCanvas = new THREE.Mesh(new THREE.BoxGeometry(1.74, 1.04, 0.09), pm.artCanvasA);
    artCanvas.position.set(livX, homeY + 2.3, homeZ - homeD * 0.5 + wallT + 0.06);
    hood.add(artFrame, artCanvas);

    // Floating Oak Bookshelf + Hardcover Books & Ceramic Decor (East Living Wall)
    const shelfX = homeX + homeW * 0.5 - wallT - 0.18;
    const homeBookShelfColors = ['#B91C1C', '#1D4ED8', '#047857', '#D97706', '#6D28D9'];
    for (let tier = 0; tier < 2; tier++) {
      const sy = homeY + 1.55 + tier * 0.52;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 1.55), pm.lightOakWood);
      plank.position.set(shelfX, sy, homeZ - 3.65);
      hood.add(plank);
      for (let b = 0; b < 5; b++) {
        const bk = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.24 + (b % 2) * 0.06, 0.075),
          new THREE.MeshStandardMaterial({ color: homeBookShelfColors[(tier * 2 + b) % homeBookShelfColors.length], roughness: 0.72 })
        );
        bk.position.set(shelfX, sy + 0.16, homeZ - 4.18 + b * 0.11);
        hood.add(bk);
      }
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 0.24, 10), pm.counterMarble);
      vase.position.set(shelfX, sy + 0.15, homeZ - 3.12 + tier * 0.14);
      hood.add(vase);
    }

    // ---------------- 2. BEDROOM SUITE (WEST-NORTH) ----------------
    const bedX = homeX - 4.4;
    const bedZ = homeZ - 3.0;
    const bedG = new THREE.Group();
    bedG.position.set(bedX, homeY + 0.22, bedZ);
    // Slatted Oak Headboard + Solid Base + Plush Mattress + Folded Duvet + Twin Pillows
    const bedBase = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.34, 2.25), pm.lightOakWood);
    bedBase.position.set(0, 0.24, 0);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.38, 2.38), pm.walnutWood);
    headboard.position.set(-1.3, 0.72, 0);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.28, 2.08), whitePaintMat);
    mattress.position.set(0.05, 0.54, 0);
    const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.31, 2.14), pm.duvetFabric);
    duvet.position.set(0.38, 0.58, 0);
    const duvetFold = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.33, 2.15), pm.stuccoCream);
    duvetFold.position.set(-0.46, 0.58, 0);
    for (const pz of [-0.52, 0.52]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.84), whitePaintMat);
      pil.position.set(-0.92, 0.75, pz);
      pil.rotation.z = -0.18;
      bedG.add(pil);
    }
    // Twin Nightstands + Warm Bedside Lamps
    for (const nz of [-1.52, 1.52]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.56), pm.walnutWood);
      stand.position.set(-0.95, 0.29, nz);
      const bLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.28, 10), homeLampMat);
      bLamp.position.set(-0.95, 0.78, nz);
      bedG.add(stand, bLamp);
    }
    bedG.add(bedBase, headboard, mattress, duvet, duvetFold);
    hood.add(bedG);

    // Interactive Designer Wardrobe + Full-Length Mirror (North Bedroom Wall)
    const wardX = homeX - 2.3;
    const wardZ = homeZ - homeD * 0.5 + wallT + 0.45;
    const wardG = new THREE.Group();
    wardG.position.set(wardX, homeY + 0.22, wardZ);
    const wardBody = new THREE.Mesh(new THREE.BoxGeometry(2.05, 2.35, 0.72), pm.walnutWood);
    wardBody.position.y = 1.18;
    const wardMirror = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.85, 0.05), pm.mirrorGlass);
    wardMirror.position.set(-0.48, 1.22, 0.37);
    const wardDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.08, 0.05), pm.lightOakWood);
    wardDoorR.position.set(0.48, 1.18, 0.37);
    for (const hx of [-0.04, 0.12]) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6), pm.brassAccent);
      handle.position.set(hx, 1.15, 0.42);
      wardG.add(handle);
    }
    wardG.add(wardBody, wardMirror, wardDoorR);
    hood.add(wardG);

    // ---------------- 3. MODERN KITCHEN (WEST-SOUTH) ----------------
    const kitX = homeX - 3.8;
    const kitZ = homeZ + 4.45;
    // Lower Cabinets + Marble Countertop + Tiled Backsplash + Upper Cabinets
    const lowerCab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.92, 0.95), pm.walnutWood);
    lowerCab.position.set(kitX, homeY + 0.68, kitZ);
    const marbleCounter = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.09, 1.04), pm.counterMarble);
    marbleCounter.position.set(kitX, homeY + 1.18, kitZ);
    const backsplash = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.85, 0.08), pm.bathroomTile);
    backsplash.position.set(kitX, homeY + 1.62, kitZ + 0.44);
    const upperCab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.82, 0.48), pm.lightOakWood);
    upperCab.position.set(kitX - 0.4, homeY + 2.55, kitZ + 0.24);
    hood.add(lowerCab, marbleCounter, backsplash, upperCab);

    // Induction Stove + Glowing Burners + Steel Stockpot + Inset Sink & Chrome Faucet
    const stovePlate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.72), darkSteelMat);
    stovePlate.position.set(kitX + 0.85, homeY + 1.24, kitZ);
    const stoveGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: '#FB923C', emissive: '#F97316', emissiveIntensity: 1.35 })
    );
    stoveGlow.position.set(kitX + 0.65, homeY + 1.27, kitZ - 0.12);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.18, 12), pm.brushedSteel);
    pot.position.set(kitX + 1.04, homeY + 1.35, kitZ + 0.1);
    const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.52), pm.brushedSteel);
    sinkBasin.position.set(kitX - 1.1, homeY + 1.22, kitZ);
    const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.34, 8), pm.brushedSteel);
    faucetStem.position.set(kitX - 1.1, homeY + 1.4, kitZ + 0.28);
    const faucetSpout = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.22), pm.brushedSteel);
    faucetSpout.position.set(kitX - 1.1, homeY + 1.56, kitZ + 0.18);
    hood.add(stovePlate, stoveGlow, pot, sinkBasin, faucetStem, faucetSpout);

    // Fitted Kitchen Cabinet Doors + Brass Handles + Built-In Stainless Oven + Extractor Range Hood
    for (let c = 0; c < 4; c++) {
      const cx = kitX - 1.65 + c * 1.1;
      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.78, 0.04), pm.lightOakWood);
      doorPanel.position.set(cx, homeY + 0.68, kitZ - 0.49);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.03), pm.brassAccent);
      handle.position.set(cx, homeY + 0.96, kitZ - 0.52);
      hood.add(doorPanel, handle);
    }
    const ovenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.78, 0.06), pm.brushedSteel);
    ovenFrame.position.set(kitX + 0.85, homeY + 0.68, kitZ - 0.49);
    const ovenGlass = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.48, 0.07), pm.screenGloss);
    ovenGlass.position.set(kitX + 0.85, homeY + 0.65, kitZ - 0.5);
    const ovenBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.68, 6), pm.brushedSteel);
    ovenBar.rotation.z = Math.PI / 2;
    ovenBar.position.set(kitX + 0.85, homeY + 0.96, kitZ - 0.55);
    // Stainless Extractor Range Hood above Induction Stove
    const hoodCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.2, 0.74), pm.brushedSteel);
    hoodCanopy.position.set(kitX + 0.85, homeY + 2.35, kitZ + 0.12);
    const hoodChimney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.36), pm.brushedSteel);
    hoodChimney.position.set(kitX + 0.85, homeY + 3.12, kitZ + 0.26);
    // Open Spice Rack Shelf with Colorful Spice Jars
    const spiceRack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.22), pm.lightOakWood);
    spiceRack.position.set(kitX - 1.55, homeY + 1.88, kitZ + 0.34);
    hood.add(ovenFrame, ovenGlass, ovenBar, hoodCanopy, hoodChimney, spiceRack);
    const spiceColors = ['#DC2626', '#EAB308', '#16A34A', '#F97316'];
    for (let s = 0; s < 4; s++) {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: spiceColors[s], roughness: 0.45 })
      );
      jar.position.set(kitX - 1.9 + s * 0.22, homeY + 1.97, kitZ + 0.34);
      hood.add(jar);
    }

    // Tall Brushed-Steel Double-Door Refrigerator (SW corner)
    const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.25, 0.92), pm.brushedSteel);
    fridge.position.set(homeX - 6.05, homeY + 1.35, homeZ + 4.35);
    const fridgeSplit = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.15, 0.03), darkSteelMat);
    fridgeSplit.position.set(homeX - 6.05, homeY + 1.35, homeZ + 3.88);
    hood.add(fridge, fridgeSplit);

    // Covered Rear Cedar Patio Terrace & Pergola behind West Wall (purely scenic outdoor lounge, non-blocking)
    const patX = homeX - homeW * 0.5 - 2.6;
    const patZ = homeZ;
    const patDeck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.18, 8.2), pm.lightOakWood);
    patDeck.position.set(patX, homeY + 0.09, patZ);
    patDeck.receiveShadow = true;
    hood.add(patDeck);
    for (const pz of [-3.7, 3.7]) {
      const pCol = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.1, 0.2), pm.walnutWood);
      pCol.position.set(patX - 2.15, homeY + 1.65, patZ + pz);
      pCol.castShadow = castShadow;
      hood.add(pCol);
    }
    const pergBeamOuter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 8.0), pm.walnutWood);
    pergBeamOuter.position.set(patX - 2.15, homeY + 3.22, patZ);
    hood.add(pergBeamOuter);
    for (let r = -3.4; r <= 3.4; r += 0.85) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 0.12), pm.walnutWood);
      rafter.position.set(patX, homeY + 3.36, patZ + r);
      hood.add(rafter);
    }
    // 2 Outdoor Lounge Chairs + Teak Side Table on Rear Patio
    for (const lz of [-2.1, 2.1]) {
      const lBase = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 0.82), pm.walnutWood);
      lBase.position.set(patX - 0.35, homeY + 0.35, patZ + lz);
      const lCush = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.74), pm.pillowFabric);
      lCush.position.set(patX - 0.35, homeY + 0.52, patZ + lz);
      const lBack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.74), pm.pillowFabric);
      lBack.position.set(patX + 0.42, homeY + 0.74, patZ + lz);
      lBack.rotation.z = 0.65;
      hood.add(lBase, lCush, lBack);
    }
    const patTable = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.52, 12), pm.walnutWood);
    patTable.position.set(patX - 0.4, homeY + 0.44, patZ);
    hood.add(patTable);

    // ---------------- 4. TILED BATHROOM ALCOVE (SOUTH-EAST) ----------------
    const bathX = homeX + 4.4;
    const bathZ = homeZ + 3.6;
    const bathWallL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 3.4), pm.bathroomTile);
    bathWallL.position.set(homeX + 2.2, homeY + 1.62, homeZ + 3.8);
    // Glass Walk-In Shower Enclosure + Chrome Showerhead
    const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 1.55), pm.glassPanel);
    showerGlass.position.set(bathX + 0.3, homeY + 1.38, bathZ + 0.85);
    const showerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 8), pm.brushedSteel);
    showerPipe.position.set(bathX + 1.9, homeY + 1.45, bathZ + 0.95);
    const showerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.06, 0.08, 10), pm.brushedSteel);
    showerHead.position.set(bathX + 1.72, homeY + 2.32, bathZ + 0.95);
    // Marble Vanity Sink & Mirror + Ceramic Toilet
    const vanity = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.84, 0.56), pm.walnutWood);
    vanity.position.set(bathX - 0.8, homeY + 0.64, homeZ + homeD * 0.5 - wallT - 0.34);
    const vanityTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.07, 0.6), pm.counterMarble);
    vanityTop.position.set(bathX - 0.8, homeY + 1.09, homeZ + homeD * 0.5 - wallT - 0.34);
    const bathMirror = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.88, 0.05), pm.mirrorGlass);
    bathMirror.position.set(bathX - 0.8, homeY + 1.95, homeZ + homeD * 0.5 - wallT - 0.06);
    const toiletBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.44, 10), whitePaintMat);
    toiletBase.position.set(bathX - 1.75, homeY + 0.44, homeZ + homeD * 0.5 - wallT - 0.48);
    const toiletTank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.22), whitePaintMat);
    toiletTank.position.set(bathX - 1.75, homeY + 0.72, homeZ + homeD * 0.5 - wallT - 0.22);
    hood.add(bathWallL, showerGlass, showerPipe, showerHead, vanity, vanityTop, bathMirror, toiletBase, toiletTank);

    // Home Exterior: Raised Cedar Garden Planter beside Porch
    const planterX = homeX + homeW * 0.5 + 1.35;
    const planterZ = homeZ + homeD * 0.5 - 1.1;
    const planterBox = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.52, 2.1), pm.walnutWood);
    planterBox.position.set(planterX, homeY + 0.36, planterZ);
    hood.add(planterBox);
    const planterSoil = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.14, 1.85),
      new THREE.MeshStandardMaterial({ color: '#4A3423', roughness: 0.96 })
    );
    planterSoil.position.set(planterX, homeY + 0.62, planterZ);
    hood.add(planterSoil);
    for (let p = 0; p < 4; p++) {
      const sprout = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.42, 6),
        new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.8 })
      );
      sprout.position.set(planterX + (p % 2 === 0 ? -0.32 : 0.32), homeY + 0.85, planterZ + (p < 2 ? -0.42 : 0.42));
      hood.add(sprout);
    }

    // Home Interior: Oak Storage Chest beside Living Room Entrance
    const chestX = homeX + 5.2;
    const chestZ = homeZ - 3.6;
    const homeChestMesh = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.68, 0.72), pm.walnutWood);
    homeChestMesh.position.set(chestX, homeY + 0.56, chestZ);
    hood.add(homeChestMesh);
    const chestLatch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.76), pm.brassAccent);
    chestLatch.position.set(chestX, homeY + 0.68, chestZ);
    hood.add(chestLatch);

    // Functional Home Interactables (Sleep, Wardrobe, Kitchen, Garden & Supply Chest!)
    this.interactables.push(
      {
        id: 'willow-home-bed',
        title: 'Willowbrook Master Bed',
        subtitle: 'Personal Residence · Rest & Sleep',
        actionLabel: 'Sleep & Restore Vitals',
        kind: 'rest',
        x: bedX + 1.2,
        y: homeY + 1.0,
        z: bedZ,
        radius: 3.4,
        bodyText: 'Rest in your Willowbrook Residence bedroom to fully restore Health, Hunger, Stamina, and Energy.',
        details: ['Full Health & Energy restoration', 'Saves your personal home checkpoint'],
      },
      {
        id: 'willow-home-wardrobe',
        title: 'Master Bedroom Wardrobe & Mirror',
        subtitle: 'Personal Residence · Change Outfits & Style',
        actionLabel: 'Open Wardrobe Customizer',
        kind: 'wardrobe',
        x: wardX,
        y: homeY + 1.2,
        z: wardZ + 0.9,
        radius: 3.2,
        bodyText: 'Try on jackets, hairstyles, colors, and outfits right in front of your bedroom mirror.',
        details: ['Customize your live 3D character appearance', 'Saves immediately to your Zynora profile'],
      },
      {
        id: 'willow-home-kitchen',
        title: 'Modern Kitchen Induction Stove',
        subtitle: 'Personal Residence · Cooking Station',
        actionLabel: 'Cook Fresh Meal',
        kind: 'cook',
        x: kitX + 0.4,
        y: homeY + 1.1,
        z: kitZ - 1.1,
        radius: 3.4,
        bodyText: 'Prepare warm home-cooked meals using berries, meat, or harvested crops from your backpack.',
        details: ['Uses 1 Meat or 2 Berries to cook a Gourmet Meal', 'Restores +45 Hunger & +30 Health'],
      },
      {
        id: 'willow-home-garden',
        title: 'Willowbrook Home Garden Bed',
        subtitle: 'Personal Residence · Grow Fresh Crops',
        actionLabel: 'Plant / Tend Garden',
        kind: 'farm',
        x: planterX + 0.8,
        y: homeY + 0.9,
        z: planterZ,
        radius: 3.0,
        bodyText: 'Tend your personal cedar garden planter to plant seeds, water sprouts, and harvest homegrown produce.',
        details: ['Grows golden wheat & fresh herbs right outside your door'],
      },
      {
        id: 'willow-home-chest',
        title: 'Personal Residence Supply Chest',
        subtitle: 'Personal Residence · Home Supplies',
        actionLabel: 'Open Home Supply Chest',
        kind: 'chest',
        chestId: 'willow-home-starter-chest',
        x: chestX,
        y: homeY + 0.9,
        z: chestZ + 0.6,
        radius: 2.9,
        bodyText: 'Collect your personal starter homestead kit with extra building timber, spring water, and seeds.',
        details: ['One-time welcome supply cache inside your Willowbrook Residence'],
      }
    );

    // --- C. ENTERABLE CAFÉ LUMIÈRE & ARTISAN BAKERY at (-19.5, 134.5) ---
    const cafeX = -19.5;
    const cafeZ = 134.5;
    const cafeY = sampleContinuousHeight(cafeX, cafeZ);
    const cafeW = 11.4;
    const cafeD = 9.4;
    const cafeH = 4.3;
    const cafeWing = (cafeD - 3.4) * 0.5;
    registerInteriorZone('Café Lumière & Bistro', cafeX, cafeZ, cafeW, cafeD);

    const cafeFloor = new THREE.Mesh(
      new THREE.BoxGeometry(cafeW, 0.22, cafeD),
      new THREE.MeshStandardMaterial({ color: '#D6C4AD', roughness: 0.55 })
    );
    cafeFloor.position.set(cafeX, cafeY + 0.11, cafeZ);
    cafeFloor.receiveShadow = true;
    hood.add(cafeFloor);

    const addCafeWall = (id: string, wx: number, wz: number, ww: number, wh: number, wd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), bistroWallMat);
      m.position.set(wx, cafeY + 0.22 + wh * 0.5, wz);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      hood.add(m);
      addBoxWallCollider(id, wx, wz, ww, wh, wd, cafeY);
    };

    addCafeWall('cafe-w-north', cafeX, cafeZ - cafeD * 0.5 + wallT * 0.5, cafeW, cafeH, wallT);
    addCafeWall('cafe-w-south', cafeX, cafeZ + cafeD * 0.5 - wallT * 0.5, cafeW, cafeH, wallT);
    addCafeWall('cafe-w-west', cafeX - cafeW * 0.5 + wallT * 0.5, cafeZ, wallT, cafeH, cafeD);
    addCafeWall('cafe-w-east-n', cafeX + cafeW * 0.5 - wallT * 0.5, cafeZ - cafeD * 0.5 + cafeWing * 0.5, wallT, cafeH, cafeWing);
    addCafeWall('cafe-w-east-s', cafeX + cafeW * 0.5 - wallT * 0.5, cafeZ + cafeD * 0.5 - cafeWing * 0.5, wallT, cafeH, cafeWing);

    // Striped Parisian Bistro Awning & Glowing Café Signboard facing Willowbrook Ave (+X)
    const awningMat = new THREE.MeshStandardMaterial({ color: '#9F1239', roughness: 0.72 });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, cafeD * 0.88), awningMat);
    awning.position.set(cafeX + cafeW * 0.5 + 1.0, cafeY + cafeH - 0.55, cafeZ);
    awning.rotation.z = -0.26;
    hood.add(awning);

    const cafeSignMat = new THREE.MeshStandardMaterial({
      color: '#FDE68A',
      emissive: '#F59E0B',
      emissiveIntensity: 1.25,
      roughness: 0.22,
    });
    this.lanternMats.push(cafeSignMat);
    const cafeSign = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 4.4), cafeSignMat);
    cafeSign.position.set(cafeX + cafeW * 0.5 + 0.18, cafeY + cafeH + 0.18, cafeZ);
    hood.add(cafeSign);

    // Café Roof Slab + Parapet Trim
    const cafeRoof = new THREE.Mesh(new THREE.BoxGeometry(cafeW + 0.5, 0.42, cafeD + 0.5), slateRoofMat);
    cafeRoof.position.set(cafeX, cafeY + 0.22 + cafeH + 0.2, cafeZ);
    cafeRoof.castShadow = castShadow;
    hood.add(cafeRoof);

    // Café Interior: Espresso Bar Counter, Chrome Espresso Machine & Bistro Tables
    const barX = cafeX - 2.9;
    const barZ = cafeZ;
    const espressoBar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.08, 5.2), darkWoodMat);
    espressoBar.position.set(barX, cafeY + 0.76, barZ);
    hood.add(espressoBar);
    const marbleTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 5.35), whitePaintMat);
    marbleTop.position.set(barX, cafeY + 1.34, barZ);
    hood.add(marbleTop);
    const espressoMachine = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.62, 0.95),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.18, metalness: 0.88 })
    );
    espressoMachine.position.set(barX - 0.1, cafeY + 1.7, barZ - 0.9);
    hood.add(espressoMachine);
    const pastryCase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.58, 1.45), glassMat);
    pastryCase.position.set(barX + 0.12, cafeY + 1.66, barZ + 1.15);
    hood.add(pastryCase);

    // 3 Café Bistro Tables inside the sunlit hall
    const tableSpots: [number, number][] = [
      [cafeX + 1.8, cafeZ - 2.5],
      [cafeX + 1.8, cafeZ + 2.5],
      [cafeX + 0.1, cafeZ + 2.5],
    ];
    for (const [tx, tz] of tableSpots) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, 0.82, 8), darkSteelMat);
      leg.position.set(tx, cafeY + 0.62, tz);
      hood.add(leg);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 14), whitePaintMat);
      top.position.set(tx, cafeY + 1.05, tz);
      hood.add(top);
    }

    // Functional Café Lumière Dining & Coffee Interactable
    this.interactables.push({
      id: 'willow-cafe-lumiere',
      title: 'Café Lumière & Artisan Bistro',
      subtitle: 'Enterable Café · Espresso, Pastries & Meals',
      actionLabel: 'Order Espresso & Meal (25 ZC)',
      kind: 'cafe',
      x: barX + 1.5,
      y: cafeY + 1.1,
      z: barZ,
      radius: 3.8,
      bodyText: 'Enjoy a freshly brewed espresso, warm croissant, and hearty bistro meal inside Café Lumière.',
      details: ['Costs 25 Zynora Credits', 'Restores +55 Hunger, +45 Thirst & +35 Stamina', 'Adds a Cooked Meal to your backpack'],
    });

    // --- D. ENTERABLE WILLOWBROOK FRESH MARKET (SUPERMARKET) at (-19.5, 114.0) ---
    const mktX = -19.5;
    const mktZ = 114.0;
    const mktY = sampleContinuousHeight(mktX, mktZ);
    const mktW = 11.4;
    const mktD = 10.4;
    const mktH = 4.4;
    const mktDoorW = 3.6;
    const mktWing = (mktD - mktDoorW) * 0.5;
    registerInteriorZone('Willowbrook Fresh Market', mktX, mktZ, mktW, mktD);

    const mktWallMat = new THREE.MeshStandardMaterial({ color: '#ECFDF5', roughness: 0.72 });
    const mktGreenMat = new THREE.MeshStandardMaterial({ color: '#047857', roughness: 0.52 });
    const mktFloorMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.42 });

    const mktFloor = new THREE.Mesh(new THREE.BoxGeometry(mktW, 0.22, mktD), mktFloorMat);
    mktFloor.position.set(mktX, mktY + 0.11, mktZ);
    mktFloor.receiveShadow = true;
    hood.add(mktFloor);

    const addMktWall = (id: string, wx: number, wz: number, ww: number, wh: number, wd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), mktWallMat);
      m.position.set(wx, mktY + 0.22 + wh * 0.5, wz);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      hood.add(m);
      addBoxWallCollider(id, wx, wz, ww, wh, wd, mktY);
    };

    addMktWall('mkt-w-north', mktX, mktZ - mktD * 0.5 + wallT * 0.5, mktW, mktH, wallT);
    addMktWall('mkt-w-south', mktX, mktZ + mktD * 0.5 - wallT * 0.5, mktW, mktH, wallT);
    addMktWall('mkt-w-west', mktX - mktW * 0.5 + wallT * 0.5, mktZ, wallT, mktH, mktD);
    addMktWall('mkt-w-east-n', mktX + mktW * 0.5 - wallT * 0.5, mktZ - mktD * 0.5 + mktWing * 0.5, wallT, mktH, mktWing);
    addMktWall('mkt-w-east-s', mktX + mktW * 0.5 - wallT * 0.5, mktZ + mktD * 0.5 - mktWing * 0.5, wallT, mktH, mktWing);

    // Emerald Market Fascia, Roof & Illuminated "FRESH MARKET" Sign
    const mktRoof = new THREE.Mesh(new THREE.BoxGeometry(mktW + 0.5, 0.48, mktD + 0.5), mktGreenMat);
    mktRoof.position.set(mktX, mktY + 0.22 + mktH + 0.22, mktZ);
    mktRoof.castShadow = castShadow;
    hood.add(mktRoof);

    const mktSignMat = new THREE.MeshStandardMaterial({
      color: '#A7F3D0',
      emissive: '#10B981',
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    this.lanternMats.push(mktSignMat);
    const mktSign = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 5.4), mktSignMat);
    mktSign.position.set(mktX + mktW * 0.5 + 0.2, mktY + mktH + 0.28, mktZ);
    hood.add(mktSign);

    const mktCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, mktDoorW + 1.6), mktGreenMat);
    mktCanopy.position.set(mktX + mktW * 0.5 + 1.0, mktY + mktH - 0.5, mktZ);
    hood.add(mktCanopy);

    // Supermarket Interior: Stocked Grocery Gondola Shelving & Colorful Produce Crates
    const shelfColors = ['#EF4444', '#F59E0B', '#22C55E', '#38BDF8', '#A855F7'];
    const gondolaPositions: [number, number][] = [
      [mktX - 2.6, mktZ - 2.6],
      [mktX - 2.6, mktZ + 2.6],
      [mktX + 1.2, mktZ - 2.8],
    ];
    for (let g = 0; g < gondolaPositions.length; g++) {
      const [gx, gz] = gondolaPositions[g];
      const rack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.85, 0.85), darkSteelMat);
      rack.position.set(gx, mktY + 1.12, gz);
      hood.add(rack);
      for (let b = 0; b < 4; b++) {
        const goods = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.36, 0.72),
          new THREE.MeshStandardMaterial({ color: shelfColors[(g + b) % shelfColors.length], roughness: 0.65 })
        );
        goods.position.set(gx - 1.15 + b * 0.76, mktY + 1.65, gz);
        hood.add(goods);
      }
    }

    // Checkout Counter & Scanner near the Southeast interior corner
    const chkX = mktX + 2.0;
    const chkZ = mktZ + 2.8;
    const checkoutDesk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.02, 1.1), mktGreenMat);
    checkoutDesk.position.set(chkX, mktY + 0.72, chkZ);
    hood.add(checkoutDesk);
    const registerScreen = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.12), mktSignMat);
    registerScreen.position.set(chkX + 0.4, mktY + 1.42, chkZ);
    hood.add(registerScreen);

    this.interactables.push(
      {
        id: 'willow-supermarket',
        title: 'Willowbrook Fresh Market',
        subtitle: 'Enterable Supermarket · Groceries & Daily Goods',
        actionLabel: 'Shop Fresh Market',
        kind: 'shop',
        shopId: 'willow-market',
        x: chkX - 0.8,
        y: mktY + 1.1,
        z: chkZ - 1.1,
        radius: 4.0,
        bodyText: 'Browse stocked aisles and purchase fresh berries, spring water, valley flour, deli boxes, seeds, or sell harvested crops.',
        details: ['Server-validated live Zynora Credits economy', 'Restocks fresh valley produce every cycle'],
      },
      {
        id: 'willow-delivery-dispatch',
        title: 'Zynora Express Delivery Dispatch',
        subtitle: 'Willowbrook Market · Playable Courier Job (+85 ZC)',
        actionLabel: 'Start Express Delivery (+85 ZC)',
        kind: 'delivery-job',
        x: mktX + mktW * 0.5 + 1.6,
        y: mktY + 1.1,
        z: mktZ + 3.2,
        radius: 3.4,
        bodyText: 'Pick up an urgent fresh-market parcel and follow the live 3D GPS route to deliver it across Zynora for instant credits and XP.',
        details: ['Earns +85 Zynora Credits & +45 XP on arrival', 'Automatically activates live 3D GPS route guidance'],
      }
    );

    // Express Delivery Dispatch Kiosk Box outside Willowbrook Fresh Market
    const delivBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.38, 0.88), darkSteelMat);
    delivBox.position.set(mktX + mktW * 0.5 + 1.25, mktY + 0.82, mktZ + 3.2);
    const delivScreen = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.58), mktSignMat);
    delivScreen.position.set(mktX + mktW * 0.5 + 1.65, mktY + 1.05, mktZ + 3.2);
    hood.add(delivBox, delivScreen);

    // --- E. ENTERABLE WILLOWBROOK AUTO GARAGE & WORKSHOP at (-19.5, 176.0) ---
    const garX = -19.5;
    const garZ = 176.0;
    const garY = sampleContinuousHeight(garX, garZ);
    const garW = 11.4;
    const garD = 10.4;
    const garH = 4.6;
    const garDoorW = 4.4;
    const garWing = (garD - garDoorW) * 0.5;
    registerInteriorZone('Willowbrook Auto Garage', garX, garZ, garW, garD);

    const garWallMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.78, metalness: 0.12 });
    const garAccentMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.55 });
    const epoxyFloorMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.36, metalness: 0.2 });

    const garFloor = new THREE.Mesh(new THREE.BoxGeometry(garW, 0.22, garD), epoxyFloorMat);
    garFloor.position.set(garX, garY + 0.11, garZ);
    garFloor.receiveShadow = true;
    hood.add(garFloor);

    const addGarWall = (id: string, wx: number, wz: number, ww: number, wh: number, wd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), garWallMat);
      m.position.set(wx, garY + 0.22 + wh * 0.5, wz);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      hood.add(m);
      addBoxWallCollider(id, wx, wz, ww, wh, wd, garY);
    };

    addGarWall('gar-w-north', garX, garZ - garD * 0.5 + wallT * 0.5, garW, garH, wallT);
    addGarWall('gar-w-south', garX, garZ + garD * 0.5 - wallT * 0.5, garW, garH, wallT);
    addGarWall('gar-w-west', garX - garW * 0.5 + wallT * 0.5, garZ, wallT, garH, garD);
    addGarWall('gar-w-east-n', garX + garW * 0.5 - wallT * 0.5, garZ - garD * 0.5 + garWing * 0.5, wallT, garH, garWing);
    addGarWall('gar-w-east-s', garX + garW * 0.5 - wallT * 0.5, garZ + garD * 0.5 - garWing * 0.5, wallT, garH, garWing);

    // Roll-up Door Header, Industrial Roof & Amber Garage Sign
    const garRoof = new THREE.Mesh(new THREE.BoxGeometry(garW + 0.5, 0.45, garD + 0.5), darkSteelMat);
    garRoof.position.set(garX, garY + 0.22 + garH + 0.22, garZ);
    garRoof.castShadow = castShadow;
    hood.add(garRoof);

    const garHeader = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.14, 0.9, garDoorW + 0.4), garAccentMat);
    garHeader.position.set(garX + garW * 0.5 - wallT * 0.5, garY + 0.22 + garH - 0.45, garZ);
    hood.add(garHeader);

    // Hydraulic Two-Post Vehicle Lift & Spare Tire Rack inside Garage
    for (const lz of [-1.7, 1.7]) {
      const liftPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 0.28), garAccentMat);
      liftPost.position.set(garX - 0.4, garY + 1.82, garZ + lz);
      hood.add(liftPost);
    }
    const workbenchMesh = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.96, 3.6), warmWoodMat);
    workbenchMesh.position.set(garX - 4.1, garY + 0.7, garZ - 2.2);
    hood.add(workbenchMesh);
    const toolCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.35, 1.6),
      new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.42, metalness: 0.35 })
    );
    toolCabinet.position.set(garX - 4.1, garY + 0.9, garZ + 2.4);
    hood.add(toolCabinet);

    // Stacked Rubber Tires
    const tireMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.88 });
    for (let t = 0; t < 3; t++) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 8, 16), tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(garX + 2.6, garY + 0.38 + t * 0.32, garZ + 3.6);
      hood.add(tire);
    }

    this.interactables.push(
      {
        id: 'willow-garage-workbench',
        title: 'Willowbrook Workshop Workbench',
        subtitle: 'Enterable Auto Garage · Tools & Crafting',
        actionLabel: 'Open Crafting Workbench',
        kind: 'workbench',
        x: garX - 2.6,
        y: garY + 1.1,
        z: garZ - 2.2,
        radius: 3.4,
        bodyText: 'Use Mechanic Viktor’s heavy-duty workshop bench to craft tools, equipment, lamps, and building components.',
        details: ['Opens full Zynora Crafting Station'],
      },
      {
        id: 'willow-garage-service',
        title: 'Auto Tune-Up & Repair Bay',
        subtitle: 'Enterable Auto Garage · Mechanic Viktor',
        actionLabel: 'Tune Vehicle & Refuel (20 ZC)',
        kind: 'garage-service',
        x: garX + 0.8,
        y: garY + 1.1,
        z: garZ + 1.8,
        radius: 3.8,
        bodyText: 'Have Mechanic Viktor tune your nearby vehicle, top up stamina/energy, and restore peak driving handling.',
        details: ['Costs 20 Zynora Credits', 'Restores Stamina & refreshes nearby vehicles', 'Awards +25 XP'],
      }
    );

    // --- F. HOME PROPERTY DEED MAILBOX, OUTDOOR CAFÉ TERRACE, STREET VENDOR & BENCHES ---
    const mailX = homeX + homeW * 0.5 + 1.4;
    const mailZ = homeZ - homeD * 0.5 + 1.1;
    const mailPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), darkSteelMat);
    mailPost.position.set(mailX, homeY + 0.58, mailZ);
    const mailBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.28, 0.54),
      new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.42, metalness: 0.3 })
    );
    mailBox.position.set(mailX, homeY + 1.24, mailZ);
    hood.add(mailPost, mailBox);
    this.interactables.push({
      id: 'willow-home-deed',
      title: 'Willowbrook Property Deed & Guestbook',
      subtitle: 'Personal Property Ownership · Shared Homes Registry',
      actionLabel: 'Manage Property & Visits',
      kind: 'property-deed',
      x: mailX + 0.4,
      y: homeY + 1.1,
      z: mailZ,
      radius: 3.0,
      bodyText: 'Name your Willowbrook Residence, set Private/Friends/Public visiting permissions, and read or sign public Zynora property guestbooks.',
      details: ['Server-validated property ownership deed', 'Control visitor access & explore public saved properties'],
    });

    // Outdoor Café Lumière Parasol Terrace Tables (wind-reactive umbrellas!)
    const parasolMat = new THREE.MeshStandardMaterial({ color: '#9F1239', roughness: 0.72, side: THREE.DoubleSide });
    for (const [px, pz, phase] of [
      [-12.1, 130.6, 0.4],
      [-12.1, 138.4, 2.1],
    ] as [number, number, number][]) {
      const py = sampleContinuousHeight(px, pz);
      const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 0.8, 8), darkSteelMat);
      tLeg.position.set(px, py + 0.55, pz);
      const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.07, 12), whitePaintMat);
      tTop.position.set(px, py + 0.96, pz);
      const pPivot = new THREE.Group();
      pPivot.position.set(px, py + 0.98, pz);
      const pPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.65, 6), darkSteelMat);
      pPole.position.y = 0.82;
      const pCanopy = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.42, 8), parasolMat);
      pCanopy.position.y = 1.68;
      pPivot.add(pPole, pCanopy);
      hood.add(tLeg, tTop, pPivot);
      this.swayProps.push({ obj: pPivot, baseRotZ: 0, phase });
    }

    // Avenue Wooden Park Benches
    for (const bz of [122.0, 165.5]) {
      const by = sampleContinuousHeight(-11.2, bz);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 1.9), warmWoodMat);
      seat.position.set(-11.2, by + 0.62, bz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 1.9), warmWoodMat);
      back.position.set(-11.45, by + 0.88, bz);
      hood.add(seat, back);
    }

    // Lively Willowbrook Street Food & Snack Cart near Village Plaza (13.5, 139.0)
    const cartX = 13.5;
    const cartZ = 139.0;
    const cartY = sampleContinuousHeight(cartX, cartZ);
    const cartBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.05, 2.4),
      new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.55 })
    );
    cartBody.position.set(cartX, cartY + 0.72, cartZ);
    const cartCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.14, 2.7),
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.65 })
    );
    cartCanopy.position.set(cartX, cartY + 2.35, cartZ);
    hood.add(cartBody, cartCanopy);
    for (const [cx, cz] of [
      [-0.65, -1.05],
      [0.65, -1.05],
      [-0.65, 1.05],
      [0.65, 1.05],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), darkSteelMat);
      post.position.set(cartX + cx, cartY + 1.78, cartZ + cz);
      hood.add(post);
    }
    this.interactables.push({
      id: 'willow-street-vendor',
      title: 'Plaza Artisan Street Food Cart',
      subtitle: 'Outdoor Street Vendor · Hot Skewers & Lemonade',
      actionLabel: 'Order Street Meal (25 ZC)',
      kind: 'cafe',
      x: cartX - 1.4,
      y: cartY + 1.1,
      z: cartZ,
      radius: 3.4,
      bodyText: 'Grab freshly grilled valley skewers and chilled citrus lemonade right beside Willowbrook Fountain Plaza.',
      details: ['Costs 25 Zynora Credits', 'Restores Hunger, Thirst & Stamina + adds 1 Cooked Meal'],
    });

    // --- G. ENTERABLE WILLOWBROOK READING LOUNGE & COMMUNITY LIBRARY at (20.5, 162.0) ---
    const libX = 20.5;
    const libZ = 162.0;
    const libY = sampleContinuousHeight(libX, libZ);
    const libW = 10.8;
    const libD = 9.2;
    const libH = 4.3;
    const libDoorW = 3.4;
    const libWing = (libD - libDoorW) * 0.5;
    registerInteriorZone('Willowbrook Reading Lounge & Library', libX, libZ, libW, libD);

    const libWallMat = new THREE.MeshStandardMaterial({ color: '#EDE9FE', roughness: 0.78 });
    const libTrimMat = new THREE.MeshStandardMaterial({ color: '#5B21B6', roughness: 0.55 });
    const libFloor = new THREE.Mesh(new THREE.BoxGeometry(libW, 0.22, libD), warmWoodMat);
    libFloor.position.set(libX, libY + 0.11, libZ);
    libFloor.receiveShadow = true;
    hood.add(libFloor);

    const addLibWall = (id: string, wx: number, wz: number, ww: number, wh: number, wd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), libWallMat);
      m.position.set(wx, libY + 0.22 + wh * 0.5, wz);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      hood.add(m);
      addBoxWallCollider(id, wx, wz, ww, wh, wd, libY);
    };

    // Open West-facing doorway (facing Willowbrook Ave) + solid North, South, East walls
    addLibWall('lib-w-north', libX, libZ - libD * 0.5 + wallT * 0.5, libW, libH, wallT);
    addLibWall('lib-w-south', libX, libZ + libD * 0.5 - wallT * 0.5, libW, libH, wallT);
    addLibWall('lib-w-east', libX + libW * 0.5 - wallT * 0.5, libZ, wallT, libH, libD);
    addLibWall('lib-w-west-n', libX - libW * 0.5 + wallT * 0.5, libZ - libD * 0.5 + libWing * 0.5, wallT, libH, libWing);
    addLibWall('lib-w-west-s', libX - libW * 0.5 + wallT * 0.5, libZ + libD * 0.5 - libWing * 0.5, wallT, libH, libWing);

    const libRoof = new THREE.Mesh(new THREE.BoxGeometry(libW + 0.5, 0.44, libD + 0.5), libTrimMat);
    libRoof.position.set(libX, libY + 0.22 + libH + 0.22, libZ);
    libRoof.castShadow = castShadow;
    hood.add(libRoof);

    // Library Interior: Oak Bookshelves with Colorful Books & Study Table
    const bookColors = ['#DC2626', '#2563EB', '#059669', '#D97706', '#7C3AED'];
    for (let s = 0; s < 3; s++) {
      const sz = libZ - 2.6 + s * 2.6;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.35, 2.1), darkWoodMat);
      shelf.position.set(libX + 3.9, libY + 1.38, sz);
      hood.add(shelf);
      for (let b = 0; b < 4; b++) {
        const bookRow = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.34, 0.38),
          new THREE.MeshStandardMaterial({ color: bookColors[(s + b) % bookColors.length], roughness: 0.72 })
        );
        bookRow.position.set(libX + 3.72, libY + 1.15 + (b % 2) * 0.65, sz - 0.6 + b * 0.4);
        hood.add(bookRow);
      }
    }
    const studyTable = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.84, 1.4), warmWoodMat);
    studyTable.position.set(libX - 0.4, libY + 0.62, libZ);
    hood.add(studyTable);

    this.interactables.push({
      id: 'willow-library-read',
      title: 'Zynora World Chronicles & Reading Lounge',
      subtitle: 'Enterable Library · Lore, History & Quiet Rest',
      actionLabel: 'Read World Chronicles',
      kind: 'read-book',
      x: libX + 1.6,
      y: libY + 1.1,
      z: libZ,
      radius: 3.8,
      bodyText: 'Read archival chronicles covering Aethelgard Citadel, Sunspire Oasis, Glacierheim Station, and the origins of Zynora.',
      details: ['Restores +25 Stamina & grants +20 Discovery XP', 'Cycles through 5 illustrated Zynora world chapters'],
    });

    // --- H. ENTERABLE DOWNTOWN ZYNORA CIVIC OFFICE & CO-WORKING HUB at (-18.5, 24.0) ---
    const offX = -18.5;
    const offZ = 24.0;
    const offY = sampleContinuousHeight(offX, offZ);
    const offW = 12.0;
    const offD = 10.6;
    const offH = 4.8;
    const offDoorW = 3.8;
    const offWing = (offD - offDoorW) * 0.5;
    registerInteriorZone('Downtown Zynora Civic Office', offX, offZ, offW, offD);

    const offWallMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.42, metalness: 0.25 });
    const offFloorMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.35, metalness: 0.1 });
    const offScreenMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    this.lanternMats.push(offScreenMat);

    const offFloor = new THREE.Mesh(new THREE.BoxGeometry(offW, 0.22, offD), offFloorMat);
    offFloor.position.set(offX, offY + 0.11, offZ);
    offFloor.receiveShadow = true;
    hood.add(offFloor);

    const addOffWall = (id: string, wx: number, wz: number, ww: number, wh: number, wd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), offWallMat);
      m.position.set(wx, offY + 0.22 + wh * 0.5, wz);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      hood.add(m);
      addBoxWallCollider(id, wx, wz, ww, wh, wd, offY);
    };

    addOffWall('off-w-north', offX, offZ - offD * 0.5 + wallT * 0.5, offW, offH, wallT);
    addOffWall('off-w-south', offX, offZ + offD * 0.5 - wallT * 0.5, offW, offH, wallT);
    addOffWall('off-w-west', offX - offW * 0.5 + wallT * 0.5, offZ, wallT, offH, offD);
    addOffWall('off-w-east-n', offX + offW * 0.5 - wallT * 0.5, offZ - offD * 0.5 + offWing * 0.5, wallT, offH, offWing);
    addOffWall('off-w-east-s', offX + offW * 0.5 - wallT * 0.5, offZ + offD * 0.5 - offWing * 0.5, wallT, offH, offWing);

    const offRoof = new THREE.Mesh(new THREE.BoxGeometry(offW + 0.5, 0.45, offD + 0.5), darkSteelMat);
    offRoof.position.set(offX, offY + 0.22 + offH + 0.22, offZ);
    offRoof.castShadow = castShadow;
    hood.add(offRoof);
    const offSign = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 5.6), offScreenMat);
    offSign.position.set(offX + offW * 0.5 + 0.18, offY + offH + 0.26, offZ);
    hood.add(offSign);

    // Office Interior: 3 Workstations with Glowing Monitors & Conference Table
    for (let d = 0; d < 3; d++) {
      const dz = offZ - 3.0 + d * 3.0;
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.78, 1.8), whitePaintMat);
      desk.position.set(offX - 3.5, offY + 0.6, dz);
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.86), offScreenMat);
      monitor.position.set(offX - 3.85, offY + 1.26, dz);
      hood.add(desk, monitor);
    }
    const confTable = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.78, 4.0), darkWoodMat);
    confTable.position.set(offX + 1.4, offY + 0.6, offZ - 2.2);
    hood.add(confTable);

    this.interactables.push({
      id: 'downtown-office-work',
      title: 'Zynora Civic Operations Workstation',
      subtitle: 'Enterable Downtown Office · Urban Logistics Shift',
      actionLabel: 'Complete Office Shift (+45 ZC)',
      kind: 'office-work',
      x: offX - 1.8,
      y: offY + 1.1,
      z: offZ,
      radius: 4.0,
      bodyText: 'Assist Metropolis Chief Architect Marcus Vance by coordinating transit routes, market logistics, and civic power grids.',
      details: ['Earns +45 Zynora Credits & +30 XP per completed shift', 'Uses 15 Stamina · Optional everyday career activity'],
    });

    // Downtown Express Transit Bus Stop at (-9.5, 30.8) — offset North so Civic Office doorway (z=24) stays wide open!
    const dtBusZ = 30.8;
    const dtBusY = sampleContinuousHeight(-9.5, dtBusZ);
    const dtShelter = new THREE.Group();
    dtShelter.position.set(-9.5, dtBusY + 0.1, dtBusZ);
    const dtRoof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 4.2), darkSteelMat);
    dtRoof.position.set(0, 2.55, 0);
    const dtBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 3.9), glassMat);
    dtBack.position.set(-0.85, 1.25, 0);
    const dtBoard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.85), offScreenMat);
    dtBoard.position.set(0, 1.35, -1.95);
    dtShelter.add(dtRoof, dtBack, dtBoard);
    hood.add(dtShelter);
    addBoxWallCollider('downtown-bus-shelter', -10.3, dtBusZ, 0.65, 2.8, 4.1, dtBusY);
    this.interactables.push({
      id: 'downtown-bus-stop',
      title: 'Downtown Plaza Express Transit Stop',
      subtitle: 'Public Bus Line · Live Continental Service',
      actionLabel: 'Board Express Bus (10 ZC)',
      kind: 'transit',
      x: -8.5,
      y: dtBusY + 1.1,
      z: dtBusZ,
      radius: 3.6,
      bodyText: 'Board the Zynora Express Bus back to Willowbrook Avenue, Azure Coast Marina, or Hearthstone Village.',
      details: ['10 Zynora Credits per ticket', 'Direct two-way service across Zynora'],
    });

    // --- H2. DOWNTOWN ZYNORA CENTRAL CITY PLAZA STREET REALISM (TRAFFIC SIGNALS, BOLLARDS, DRAIN GRATES & PLAZA TOTEM) ---
    const signalRedMat = new THREE.MeshStandardMaterial({ color: '#EF4444', emissive: '#EF4444', emissiveIntensity: 1.6 });
    const signalAmberMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', emissive: '#F59E0B', emissiveIntensity: 1.2 });
    const signalGreenMat = new THREE.MeshStandardMaterial({ color: '#22C55E', emissive: '#22C55E', emissiveIntensity: 1.8 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65, metalness: 0.72 });

    // 2 Cantilevered Multi-Lamp Traffic Signal Masts at Downtown Central Intersection
    const signalSpots: [number, number, number][] = [
      [-8.4, 16.0, 1],
      [8.4, 30.0, -1],
    ];
    for (let s = 0; s < signalSpots.length; s++) {
      const [sx, sz, armDir] = signalSpots[s];
      const sy = sampleContinuousHeight(sx, sz);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6.2, 10), darkSteelMat);
      mast.position.set(sx, sy + 3.1, sz);
      mast.castShadow = castShadow;
      const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 8), darkSteelMat);
      boom.rotation.z = Math.PI / 2;
      boom.position.set(sx + armDir * 2.3, sy + 5.95, sz);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.35, 0.42), darkSteelMat);
      housing.position.set(sx + armDir * 3.8, sy + 5.42, sz);
      const redLamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), signalRedMat);
      redLamp.position.set(sx + armDir * 3.8, sy + 5.82, sz + 0.18);
      const amberLamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), signalAmberMat);
      amberLamp.position.set(sx + armDir * 3.8, sy + 5.42, sz + 0.18);
      const greenLamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), signalGreenMat);
      greenLamp.position.set(sx + armDir * 3.8, sy + 5.02, sz + 0.18);
      hood.add(mast, boom, housing, redLamp, amberLamp, greenLamp);
      this.circleColliders.push({ id: `downtown-traffic-mast-${s}`, x: sx, z: sz, radius: 0.28 });
    }

    // Concrete Sidewalk Safety Bollards along Downtown Boulevard & Crosswalk
    for (let bz = 14; bz <= 32; bz += 3.6) {
      for (const bx of [-7.6, 7.6]) {
        const by = sampleContinuousHeight(bx, bz);
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.88, 10), concreteMat);
        bollard.position.set(bx, by + 0.44, bz);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.1, 10), offScreenMat);
        cap.position.set(bx, by + 0.84, bz);
        hood.add(bollard, cap);
      }
    }

    // Cast-Iron Manhole Covers & Roadside Storm Drainage Grates (flush on Downtown & Willowbrook asphalt)
    for (const [mx, mz] of [
      [0.0, 22.0],
      [-4.2, 28.5],
      [4.2, 18.0],
      [0.0, 149.0],
      [-4.8, 134.5],
    ]) {
      const my = sampleContinuousHeight(mx, mz) + 0.035;
      const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 14), ironMat);
      manhole.position.set(mx, my, mz);
      const grate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.92), ironMat);
      grate.position.set(mx + (mx < 0 ? -1.9 : 1.9), my, mz + 1.4);
      hood.add(manhole, grate);
    }

    // Illuminated Architectural Zynora Central Plaza Identity Totem at (9.4, 24.0)
    const totY = sampleContinuousHeight(9.4, 24.0);
    const totemBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.8), pm.stoneCladding);
    totemBase.position.set(9.4, totY + 0.275, 24.0);
    const totemPillar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 4.4, 1.35), darkSteelMat);
    totemPillar.position.set(9.4, totY + 2.75, 24.0);
    totemPillar.castShadow = castShadow;
    const totemPanel = new THREE.Mesh(new THREE.BoxGeometry(0.74, 2.8, 0.96), offScreenMat);
    totemPanel.position.set(9.4, totY + 3.05, 24.0);
    hood.add(totemBase, totemPillar, totemPanel);
    addBoxWallCollider('downtown-plaza-totem', 9.4, 24.0, 1.0, 4.8, 1.6, totY);

    // --- I. WEATHER-REACTIVE RAIN PUDDLES (VISIBLE & REFLECTIVE DURING RAIN / STORMS) ---
    const puddleSpots: [number, number, number][] = [
      [-3.5, 136.0, 2.1],
      [3.8, 152.0, 1.9],
      [-5.2, 118.0, 1.8],
      [2.6, 166.0, 2.0],
      [-3.2, 26.0, 2.4],
      [4.5, 20.0, 2.1],
    ];
    for (const [px, pz, rad] of puddleSpots) {
      const py = sampleContinuousHeight(px, pz) + 0.045;
      const pMat = new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        roughness: 0.08,
        metalness: 0.72,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      this.rainPuddleMats.push(pMat);
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(rad, 16), pMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(px, py, pz);
      hood.add(puddle);
    }

    this.group.add(hood);
  }

  public isInsideHorizonInterior(x: number, z: number): string | null {
    for (let i = 0; i < this.interiorZones.length; i++) {
      const zZone = this.interiorZones[i];
      if (x >= zZone.minX && x <= zZone.maxX && z >= zZone.minZ && z <= zZone.maxZ) {
        return zZone.name;
      }
    }
    return null;
  }

  public dispose(): void {
    this.premiumMats?.dispose();
    this.premiumMats = null;
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (!disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        } else if (obj.material && !disposedMats.has(obj.material)) {
          disposedMats.add(obj.material);
          obj.material.dispose();
        }
      }
    });
    this.group.clear();
  }
}
