import * as THREE from 'three';
import {
  WORLD_CATALOG_MAP,
  WORLD_ENVIRONMENT_PRESETS,
  type EnvironmentPresetConfig,
} from '../../data/worldPresets';
import type {
  WorldCatalogId,
  WorldEnvironmentPresetId,
  WorldLightingMood,
  WorldPlacedItem,
} from '../../types/world';
import {
  FOUNTAIN_CENTER,
  HOUSE_BOUNDS,
  STATIC_TREE_POSITIONS,
  getWorldGroundHeight,
} from './worldPhysics';

function createMeadowTexture(baseHex: number, accentHex: number, maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const base = new THREE.Color(baseHex);
    const accent = new THREE.Color(accentHex);
    ctx.fillStyle = `#${base.getHexString()}`;
    ctx.fillRect(0, 0, size, size);

    // Soft organic mottling
    for (let i = 0; i < 420; i++) {
      const x = ((i * 73) % size);
      const y = ((i * 137) % size);
      const r = 10 + (i % 24);
      const t = (i % 10) / 10;
      const col = base.clone().lerp(accent, t * 0.65);
      ctx.fillStyle = `rgba(${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(col.b * 255)}, 0.28)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine grass grain strokes
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 550; i++) {
      const x = (i * 59) % size;
      const y = (i * 97) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ((i % 3) - 1) * 3, y - 5 - (i % 5));
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAniso;
  return tex;
}

function createWoodDeckTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c4130';
    ctx.fillRect(0, 0, size, size);
    const planks = 8;
    const h = size / planks;
    for (let i = 0; i < planks; i++) {
      const shade = i % 2 === 0 ? '#694a36' : '#583e2d';
      ctx.fillStyle = shade;
      ctx.fillRect(0, i * h + 1, size, h - 2);
      ctx.fillStyle = 'rgba(20,12,8,0.45)';
      ctx.fillRect(0, i * h, size, 2);
      // subtle grain lines
      ctx.fillStyle = 'rgba(255,235,215,0.05)';
      ctx.fillRect(0, i * h + h * 0.35, size, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

function createStonePathTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#333b4d';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = (i * 41) % size;
      const y = (i * 83) % size;
      const v = 58 + (i % 24);
      ctx.fillStyle = `rgb(${v}, ${v + 6}, ${v + 16})`;
      ctx.fillRect(x, y, 16, 12);
    }
    ctx.strokeStyle = 'rgba(15,20,32,0.5)';
    ctx.lineWidth = 3;
    for (let row = 0; row < 4; row++) {
      const y = row * 64;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.anisotropy = maxAniso;
  return tex;
}

export interface WorldEnvironmentHandle {
  root: THREE.Group;
  doorPivot: THREE.Group;
  doorHitMesh: THREE.Mesh;
  fountainHitMesh: THREE.Mesh;
  interiorLampHitMesh: THREE.Mesh;
  interiorLight: THREE.PointLight;
  accentMats: THREE.MeshStandardMaterial[];
  interactiveMeshes: THREE.Object3D[];
  placedGroup: THREE.Group;
  placedMeshes: Map<string, THREE.Group>;
  ballRuntime: Map<string, { vx: number; vz: number; y: number; vy: number }>;
  applyPreset: (
    presetId: WorldEnvironmentPresetId,
    houseAccentHex: string,
    lightingMood: WorldLightingMood,
    lightIntensity: number
  ) => void;
  syncPlacedItems: (items: WorldPlacedItem[], selectedItemId: string | null) => void;
  triggerPlantSparkle: (x: number, z: number) => void;
  setFountainBoost: (boosted: boolean) => void;
  update: (delta: number, elapsed: number, doorOpen: boolean, lampOn: boolean) => void;
  dispose: () => void;
}

function tagInteractive(obj: THREE.Object3D, interactId: string) {
  obj.userData.interactId = interactId;
  obj.traverse((child) => {
    child.userData.interactId = interactId;
  });
}

/**
 * Builds a multi-part composite 3D mesh for any approved catalog decoration/furniture item.
 * Pivoted cleanly at bottom-center (y = 0).
 */
export function createPlaceableObjectMesh(
  catalogId: WorldCatalogId,
  colorHex: string,
  isSelected = false
): THREE.Group {
  const group = new THREE.Group();
  const accentCol = new THREE.Color(colorHex || '#7C5CFF');

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentCol,
    roughness: 0.42,
    metalness: 0.12,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentCol,
    emissive: accentCol,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.1,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c563c,
    roughness: 0.72,
    metalness: 0.05,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x2a3145,
    roughness: 0.28,
    metalness: 0.85,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7e6,
    roughness: 0.78,
    metalness: 0.05,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x229968,
    roughness: 0.65,
    metalness: 0.04,
  });

  switch (catalogId) {
    case 'pet-bed': {
      // Sculpted pet nest: dark outer base, plush bolster torus, soft cushion, glowing trim ring
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 0.12, 32), metalMat);
      base.position.y = 0.06;
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      const bolster = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.2, 16, 36), accentMat);
      bolster.rotation.x = Math.PI / 2;
      bolster.position.y = 0.24;
      bolster.castShadow = true;
      group.add(bolster);

      const cushionMat = new THREE.MeshStandardMaterial({
        color: 0xe8edf8,
        roughness: 0.88,
        metalness: 0.0,
      });
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.14, 28), cushionMat);
      cushion.position.y = 0.17;
      cushion.receiveShadow = true;
      group.add(cushion);

      const haloRim = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.025, 12, 40), glowMat);
      haloRim.rotation.x = Math.PI / 2;
      haloRim.position.y = 0.12;
      group.add(haloRim);
      break;
    }

    case 'bouncy-ball': {
      // Multi-band luminous playground ball
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.38, 28, 24), accentMat);
      sphere.position.y = 0.38;
      sphere.castShadow = true;
      group.add(sphere);

      const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.382, 0.024, 10, 32), glowMat);
      band1.position.y = 0.38;
      group.add(band1);

      const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.382, 0.024, 10, 32), glowMat);
      band2.position.y = 0.38;
      band2.rotation.y = Math.PI / 2;
      group.add(band2);
      break;
    }

    case 'star-toy': {
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.18, 24), metalMat);
      pedestal.position.y = 0.09;
      pedestal.castShadow = true;
      group.add(pedestal);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 10, 32), glowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.19;
      group.add(ring);

      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glowMat);
      star.position.y = 0.82;
      star.name = 'spin-part';
      star.castShadow = true;
      group.add(star);

      const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.022, 10, 32), accentMat);
      orbit.position.y = 0.82;
      orbit.rotation.x = 0.7;
      orbit.name = 'orbit-part';
      group.add(orbit);
      break;
    }

    case 'agility-hoop': {
      // Playground jump hoop with dual base feet & luminous ring
      for (const side of [-0.62, 0.62]) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.55), metalMat);
        foot.position.set(side, 0.06, 0);
        foot.castShadow = true;
        group.add(foot);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.82, 12), metalMat);
        post.position.set(side, 0.45, 0);
        post.castShadow = true;
        group.add(post);
      }
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.07, 16, 40), accentMat);
      hoop.position.y = 1.25;
      hoop.castShadow = true;
      group.add(hoop);

      const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.022, 10, 40), glowMat);
      innerGlow.position.y = 1.25;
      group.add(innerGlow);
      break;
    }

    case 'lounge-chair': {
      // Sculpted designer patio lounge chair (frame legs, angled seat, backrest, side armrests)
      for (const lx of [-0.46, 0.46]) {
        for (const lz of [-0.4, 0.4]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.36, 10), metalMat);
          leg.position.set(lx, 0.18, lz);
          leg.castShadow = true;
          group.add(leg);
        }
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 0.92), accentMat);
      seat.position.set(0, 0.42, 0.02);
      seat.castShadow = true;
      seat.receiveShadow = true;
      group.add(seat);

      const back = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.62, 0.18), accentMat);
      back.position.set(0, 0.78, -0.36);
      back.rotation.x = -0.18;
      back.castShadow = true;
      group.add(back);

      for (const ax of [-0.52, 0.52]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.88), woodMat);
        arm.position.set(ax, 0.58, 0);
        arm.castShadow = true;
        group.add(arm);
      }
      break;
    }

    case 'coffee-table': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.44, 24), metalMat);
      base.position.y = 0.22;
      base.castShadow = true;
      group.add(base);

      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.74, 0.74, 0.06, 32),
        new THREE.MeshPhysicalMaterial({
          color: 0xbad6f5,
          roughness: 0.12,
          metalness: 0.15,
          transparent: true,
          opacity: 0.72,
        })
      );
      top.position.y = 0.47;
      top.castShadow = true;
      top.receiveShadow = true;
      group.add(top);

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.022, 10, 40), glowMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.47;
      group.add(trim);
      break;
    }

    case 'garden-bench': {
      // Cedar slats + dark architectural steel supports
      for (const sx of [-0.78, 0.78]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.56), metalMat);
        leg.position.set(sx, 0.22, 0);
        leg.castShadow = true;
        group.add(leg);
        const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.08), metalMat);
        backPost.position.set(sx, 0.64, -0.24);
        backPost.rotation.x = -0.14;
        backPost.castShadow = true;
        group.add(backPost);
      }
      for (const sz of [-0.16, 0, 0.16]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.06, 0.13), woodMat);
        slat.position.set(0, 0.46, sz);
        slat.castShadow = true;
        slat.receiveShadow = true;
        group.add(slat);
      }
      for (const by of [0.66, 0.82]) {
        const backSlat = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.11, 0.05), woodMat);
        backSlat.position.set(0, by, -0.25);
        backSlat.rotation.x = -0.14;
        backSlat.castShadow = true;
        group.add(backSlat);
      }
      const accentBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.03), glowMat);
      accentBar.position.set(0, 0.42, 0.24);
      group.add(accentBar);
      break;
    }

    case 'neon-plant': {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.52, 20), stoneMat);
      pot.position.y = 0.26;
      pot.castShadow = true;
      group.add(pot);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.04, 18),
        new THREE.MeshStandardMaterial({ color: 0x2e231c, roughness: 0.95 })
      );
      soil.position.y = 0.51;
      group.add(soil);

      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.72, 6), leafMat);
        frond.position.set(Math.cos(angle) * 0.2, 0.78, Math.sin(angle) * 0.2);
        frond.rotation.z = -Math.cos(angle) * 0.55;
        frond.rotation.x = Math.sin(angle) * 0.55;
        frond.castShadow = true;
        group.add(frond);
      }
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
      bulb.position.y = 0.86;
      group.add(bulb);
      break;
    }

    case 'blossom-planter': {
      const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.5, 22), stoneMat);
      urn.position.y = 0.25;
      urn.castShadow = true;
      group.add(urn);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.72, 10), woodMat);
      trunk.position.set(0, 0.72, 0);
      trunk.rotation.z = 0.14;
      trunk.castShadow = true;
      group.add(trunk);

      const crownCoords: [number, number, number, number][] = [
        [0.14, 1.18, 0.05, 0.36],
        [-0.18, 1.05, -0.1, 0.28],
        [0.02, 1.32, -0.12, 0.26],
      ];
      for (const [cx, cy, cz, cr] of crownCoords) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), accentMat);
        puff.position.set(cx, cy, cz);
        puff.castShadow = true;
        group.add(puff);
      }
      break;
    }

    case 'glow-lantern': {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.14, 16), metalMat);
      plinth.position.y = 0.07;
      plinth.castShadow = true;
      group.add(plinth);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.75, 16), metalMat);
      stem.position.y = 0.5;
      stem.castShadow = true;
      group.add(stem);

      const lampCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 16), glowMat);
      lampCore.position.y = 0.96;
      group.add(lampCore);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.12, 16), metalMat);
      cap.position.y = 1.15;
      cap.castShadow = true;
      group.add(cap);
      break;
    }
  }

  // Subtle selection highlight ring when selected in Decorate Mode
  if (isSelected) {
    const cat = WORLD_CATALOG_MAP[catalogId];
    const selRing = new THREE.Mesh(
      new THREE.TorusGeometry((cat?.radius ?? 0.8) + 0.18, 0.032, 12, 42),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.92 })
    );
    selRing.rotation.x = Math.PI / 2;
    selRing.position.y = 0.06;
    group.add(selRing);
  }

  return group;
}

function disposeGroupResources(group: THREE.Object3D) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else if (obj.material) {
        obj.material.dispose();
      }
    }
  });
}

/**
 * Builds the complete Personal 3D Home estate:
 * modern virtual house with opening glass door, outdoor garden, stone paths,
 * trees & plants, animated tiered fountain pond, playground, and pet resting nook.
 */
export function createPersonalWorldEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  initialPreset: WorldEnvironmentPresetId,
  initialAccentHex: string
): WorldEnvironmentHandle {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const root = new THREE.Group();
  scene.add(root);

  const preset = WORLD_ENVIRONMENT_PRESETS[initialPreset];
  const accentColor = new THREE.Color(initialAccentHex);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const accentMats: THREE.MeshStandardMaterial[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTexs.push(t);
    return t;
  };

  // --- LIGHTING RIG (<= 2 Shadow Casters, Warm/Cool Separation) ---
  const hemiLight = new THREE.HemisphereLight(
    preset.hemiSkyHex,
    preset.hemiGroundHex,
    preset.hemiIntensity
  );
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(preset.sunHex, preset.sunIntensity);
  sunLight.position.set(...preset.sunPos);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -22;
  sunLight.shadow.camera.right = 22;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -22;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 65;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(preset.rimHex, preset.rimIntensity);
  rimLight.position.set(-16, 12, -16);
  scene.add(rimLight);

  // Warm interior home light
  const interiorLight = new THREE.PointLight(0xffe1b8, 5.5, 16, 1.5);
  interiorLight.position.set(HOUSE_BOUNDS.centerX, 3.1, HOUSE_BOUNDS.centerZ);
  scene.add(interiorLight);

  // Fountain ambient glow
  const fountainLight = new THREE.PointLight(0x22d3ee, 4.0, 12, 1.6);
  fountainLight.position.set(FOUNTAIN_CENTER.x, 1.4, FOUNTAIN_CENTER.z);
  scene.add(fountainLight);

  // --- SHARED ARCHITECTURAL MATERIALS ---
  const meadowTex = trackTex(createMeadowTexture(preset.grassHex, preset.grassAccentHex, maxAniso));
  const meadowMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: meadowTex,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const woodTex = trackTex(createWoodDeckTexture(maxAniso));
  const woodDeckMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.64,
      metalness: 0.05,
    })
  );

  const pathTex = trackTex(createStonePathTexture(maxAniso));
  const stonePathMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: pathTex,
      roughness: 0.82,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const houseWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: preset.houseWallHex,
      roughness: 0.72,
      metalness: 0.04,
    })
  );

  const slateRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a2033,
      roughness: 0.46,
      metalness: 0.36,
    })
  );

  const brushedSteelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.25,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbde6ff,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 0.38,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );

  const houseAccentGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 1.75,
      roughness: 0.2,
      metalness: 0.15,
    })
  );
  accentMats.push(houseAccentGlowMat);

  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: preset.waterHex,
      roughness: 0.12,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.86,
    })
  );

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa4b8,
      roughness: 0.84,
      metalness: 0.06,
    })
  );

  // --- 1. EXTENDED NATURAL TERRAIN & ROLLING PERIMETER ---
  const terrainGeo = trackGeo(new THREE.CircleGeometry(56, 64));
  const terrainMesh = new THREE.Mesh(terrainGeo, meadowMat);
  terrainMesh.rotation.x = -Math.PI / 2;
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // Gentle distant rolling hills beyond the estate fence so the world feels continuous
  const hillMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: preset.grassHex,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const hillGeo = trackGeo(new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.18;
    const dist = 28 + (i % 3) * 6;
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(Math.cos(a) * dist, -0.4, Math.sin(a) * dist);
    hill.scale.set(9 + (i % 4) * 3, 2.2 + (i % 3) * 1.3, 8 + ((i + 1) % 3) * 3);
    hill.receiveShadow = true;
    root.add(hill);
  }

  // Natural perimeter low garden wall + timber rails framing the 33m x 33m estate
  const fenceHalf = 16.6;
  const fenceRailMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4259, roughness: 0.58, metalness: 0.32 })
  );
  const fencePostGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.95, 0.32));
  const fenceRailGeo = trackGeo(new THREE.BoxGeometry(1, 0.1, 0.12));
  const fenceCapGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.06, 0.38));

  for (let side = 0; side < 4; side++) {
    const count = 8;
    for (let i = 0; i <= count; i++) {
      const t = -fenceHalf + (i / count) * (fenceHalf * 2);
      const px = side === 0 ? t : side === 1 ? t : side === 2 ? -fenceHalf : fenceHalf;
      const pz = side === 0 ? -fenceHalf : side === 1 ? fenceHalf : t;
      const post = new THREE.Mesh(fencePostGeo, stoneMat);
      post.position.set(px, 0.47, pz);
      post.castShadow = true;
      root.add(post);

      if (i % 2 === 0) {
        const cap = new THREE.Mesh(fenceCapGeo, houseAccentGlowMat);
        cap.position.set(px, 0.96, pz);
        root.add(cap);
      }
    }
    const rail = new THREE.Mesh(fenceRailGeo, fenceRailMat);
    if (side < 2) {
      rail.scale.set(fenceHalf * 2, 1, 1);
      rail.position.set(0, 0.68, side === 0 ? -fenceHalf : fenceHalf);
    } else {
      rail.scale.set(fenceHalf * 2, 1, 1);
      rail.rotation.y = Math.PI / 2;
      rail.position.set(side === 2 ? -fenceHalf : fenceHalf, 0.68, 0);
    }
    root.add(rail);
  }

  // --- 2. WALKING PATHS & PLAZA ---
  const addPathSegment = (x: number, z: number, w: number, d: number, rotY = 0) => {
    const geo = trackGeo(new THREE.BoxGeometry(w, 0.04, d));
    const mesh = new THREE.Mesh(geo, stonePathMat);
    mesh.position.set(x, 0.022, z);
    mesh.rotation.y = rotY;
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  // Central courtyard stone circle
  const plazaGeo = trackGeo(new THREE.CylinderGeometry(2.6, 2.75, 0.05, 36));
  const plaza = new THREE.Mesh(plazaGeo, stonePathMat);
  plaza.position.set(0.2, 0.025, 2.2);
  plaza.receiveShadow = true;
  root.add(plaza);

  const plazaTrim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.62, 0.035, 10, 48)),
    houseAccentGlowMat
  );
  plazaTrim.rotation.x = Math.PI / 2;
  plazaTrim.position.set(0.2, 0.055, 2.2);
  root.add(plazaTrim);

  // Path from house terrace steps to courtyard
  addPathSegment(-1.2, 0.2, 2.3, 4.4, -0.22);
  // Path from courtyard to fountain pond
  addPathSegment(3.6, 0.6, 5.2, 1.9, -0.4);
  // Path from courtyard to playground
  addPathSegment(2.9, 5.1, 2.0, 5.2, -0.58);
  // Path from courtyard to pet resting nook
  addPathSegment(-4.2, -1.2, 2.0, 5.6, 0.88);
  // Path from courtyard to south garden
  addPathSegment(-2.6, 5.2, 1.8, 5.0, 0.56);

  // --- 3. PREMIUM MODERN VIRTUAL HOUSE ---
  const houseGroup = new THREE.Group();
  root.add(houseGroup);

  const hW = HOUSE_BOUNDS.maxX - HOUSE_BOUNDS.minX; // 9.6
  const hD = HOUSE_BOUNDS.maxZ - HOUSE_BOUNDS.minZ; // 6.6
  const hCX = HOUSE_BOUNDS.centerX;
  const hCZ = HOUSE_BOUNDS.centerZ;
  const hH = 3.65;

  // Raised timber terrace deck extending in front of house
  const deckGeo = trackGeo(new THREE.BoxGeometry(10.8, 0.24, 9.7));
  const deckMesh = new THREE.Mesh(deckGeo, woodDeckMat);
  deckMesh.position.set(hCX, 0.12, -6.55);
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  houseGroup.add(deckMesh);

  // Front stone step leading down to garden path
  const stepMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.12, 0.85)), stonePathMat);
  stepMesh.position.set(HOUSE_BOUNDS.doorCenterX, 0.06, HOUSE_BOUNDS.patioMaxZ + 0.35);
  stepMesh.receiveShadow = true;
  houseGroup.add(stepMesh);

  // Interior plush lounge rug
  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262d47, roughness: 0.94, metalness: 0.0 })
  );
  const rug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.03, 3.2)), rugMat);
  rug.position.set(hCX - 0.6, HOUSE_BOUNDS.floorY + 0.018, hCZ - 0.3);
  rug.receiveShadow = true;
  houseGroup.add(rug);

  // Solid architectural walls (back, left, right, front pillars)
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hW + 0.2, hH, 0.28)), houseWallMat);
  backWall.position.set(hCX, HOUSE_BOUNDS.floorY + hH / 2, HOUSE_BOUNDS.minZ);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  houseGroup.add(backWall);

  // Left wall with panoramic window cutout (top/bottom sills + glass)
  const leftSolidBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, hH, 2.2)), houseWallMat);
  leftSolidBack.position.set(HOUSE_BOUNDS.minX, HOUSE_BOUNDS.floorY + hH / 2, HOUSE_BOUNDS.minZ + 1.1);
  leftSolidBack.castShadow = true;
  houseGroup.add(leftSolidBack);

  const leftGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, hH - 0.7, 3.8)), glassMat);
  leftGlass.position.set(HOUSE_BOUNDS.minX, HOUSE_BOUNDS.floorY + hH / 2, hCZ + 0.9);
  houseGroup.add(leftGlass);

  const leftPillarFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, hH, 0.6)), houseWallMat);
  leftPillarFront.position.set(HOUSE_BOUNDS.minX, HOUSE_BOUNDS.floorY + hH / 2, HOUSE_BOUNDS.maxZ - 0.2);
  leftPillarFront.castShadow = true;
  houseGroup.add(leftPillarFront);

  // Right wall with panoramic window overlooking the fountain pond
  const rightSolidBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, hH, 2.0)), houseWallMat);
  rightSolidBack.position.set(HOUSE_BOUNDS.maxX, HOUSE_BOUNDS.floorY + hH / 2, HOUSE_BOUNDS.minZ + 1.0);
  rightSolidBack.castShadow = true;
  houseGroup.add(rightSolidBack);

  const rightGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, hH - 0.7, 4.0)), glassMat);
  rightGlass.position.set(HOUSE_BOUNDS.maxX, HOUSE_BOUNDS.floorY + hH / 2, hCZ + 0.9);
  houseGroup.add(rightGlass);

  const rightPillarFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, hH, 0.6)), houseWallMat);
  rightPillarFront.position.set(HOUSE_BOUNDS.maxX, HOUSE_BOUNDS.floorY + hH / 2, HOUSE_BOUNDS.maxZ - 0.2);
  rightPillarFront.castShadow = true;
  houseGroup.add(rightPillarFront);

  // Front facade left & right glass wings flanking the doorway
  const frontLeftGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, hH - 0.4, 0.1)), glassMat);
  frontLeftGlass.position.set(-4.45, HOUSE_BOUNDS.floorY + hH / 2, HOUSE_BOUNDS.maxZ);
  houseGroup.add(frontLeftGlass);

  const frontRightGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, hH - 0.4, 0.1)), glassMat);
  frontRightGlass.position.set(1.45, HOUSE_BOUNDS.floorY + hH / 2, HOUSE_BOUNDS.maxZ);
  houseGroup.add(frontRightGlass);

  // Front architectural mullions & doorway frame
  for (const fx of [-2.68, -0.32]) {
    const jamb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, hH, 0.26)), slateRoofMat);
    jamb.position.set(fx, HOUSE_BOUNDS.floorY + hH / 2, HOUSE_BOUNDS.maxZ);
    jamb.castShadow = true;
    houseGroup.add(jamb);
  }
  const transom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.52, 0.55, 0.26)), slateRoofMat);
  transom.position.set(HOUSE_BOUNDS.doorCenterX, HOUSE_BOUNDS.floorY + hH - 0.28, HOUSE_BOUNDS.maxZ);
  houseGroup.add(transom);

  // Interactive Pivoting Front Glass Door (hinged on left jamb x = -2.6)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-2.58, HOUSE_BOUNDS.floorY, HOUSE_BOUNDS.maxZ);
  houseGroup.add(doorPivot);

  const doorW = 2.16;
  const doorH = hH - 0.58;
  const doorFrameTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, 0.1, 0.12)), brushedSteelMat);
  doorFrameTop.position.set(doorW / 2, doorH - 0.05, 0);
  doorPivot.add(doorFrameTop);

  const doorFrameBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, 0.12, 0.12)), brushedSteelMat);
  doorFrameBot.position.set(doorW / 2, 0.06, 0);
  doorPivot.add(doorFrameBot);

  const doorPane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW - 0.12, doorH - 0.2, 0.07)), glassMat);
  doorPane.position.set(doorW / 2, doorH / 2, 0);
  doorPivot.add(doorPane);

  const doorHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.65, 12)), houseAccentGlowMat);
  doorHandle.position.set(doorW - 0.22, 1.25, 0.09);
  doorPivot.add(doorHandle);

  // Invisible crisp raycast proxy for door interaction
  const doorHitMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(doorW, doorH, 0.36)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  doorHitMesh.position.set(doorW / 2, doorH / 2, 0);
  doorPivot.add(doorHitMesh);
  tagInteractive(doorPivot, 'house-door');
  interactiveMeshes.push(doorHitMesh);

  // Cantilevered Modern Floating Roof + Skylight + Glowing Accent Soffit Strip
  const roofMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.4, 0.38, 8.8)), slateRoofMat);
  roofMain.position.set(hCX, HOUSE_BOUNDS.floorY + hH + 0.19, hCZ + 0.6);
  roofMain.castShadow = true;
  roofMain.receiveShadow = true;
  houseGroup.add(roofMain);

  const roofCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.22, 5.8)), houseWallMat);
  roofCap.position.set(hCX, HOUSE_BOUNDS.floorY + hH + 0.48, hCZ);
  houseGroup.add(roofCap);

  const skylight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.12, 2.2)), glassMat);
  skylight.position.set(hCX, HOUSE_BOUNDS.floorY + hH + 0.62, hCZ);
  houseGroup.add(skylight);

  const roofAccentFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.42, 0.07, 0.09)),
    houseAccentGlowMat
  );
  roofAccentFront.position.set(hCX, HOUSE_BOUNDS.floorY + hH + 0.06, hCZ + 5.0);
  houseGroup.add(roofAccentFront);

  // Interior Furnishing: Modern Sectional Sofa, Holographic Wall Frame & Interactive Floor Lamp
  const sofaMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4564, roughness: 0.85, metalness: 0.04 })
  );
  const sofaBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.42, 1.1)), sofaMat);
  sofaBase.position.set(-4.0, HOUSE_BOUNDS.floorY + 0.21, -9.8);
  sofaBase.castShadow = true;
  houseGroup.add(sofaBase);

  const sofaBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.56, 0.26)), sofaMat);
  sofaBack.position.set(-4.0, HOUSE_BOUNDS.floorY + 0.65, -10.22);
  sofaBack.castShadow = true;
  houseGroup.add(sofaBack);

  const holoFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.25, 0.08)), slateRoofMat);
  holoFrame.position.set(hCX + 0.2, HOUSE_BOUNDS.floorY + 2.1, HOUSE_BOUNDS.minZ + 0.2);
  houseGroup.add(holoFrame);
  const holoCanvas = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.0, 1.05)), houseAccentGlowMat);
  holoCanvas.position.set(hCX + 0.2, HOUSE_BOUNDS.floorY + 2.1, HOUSE_BOUNDS.minZ + 0.25);
  houseGroup.add(holoCanvas);

  // Interactive Interior Floor Lamp (toggles house lighting)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(1.9, HOUSE_BOUNDS.floorY, -9.9);
  houseGroup.add(lampGroup);
  const lampBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 18)), brushedSteelMat);
  lampBase.position.y = 0.04;
  lampGroup.add(lampBase);
  const lampPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.04, 1.85, 12)), brushedSteelMat);
  lampPole.position.y = 0.96;
  lampGroup.add(lampPole);
  const lampShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xffd28a,
      emissiveIntensity: 1.6,
      roughness: 0.4,
    })
  );
  const lampShade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 0.42, 20)), lampShadeMat);
  lampShade.position.y = 1.95;
  lampGroup.add(lampShade);
  const interiorLampHitMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 2.2, 12)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  interiorLampHitMesh.position.y = 1.1;
  lampGroup.add(interiorLampHitMesh);
  tagInteractive(lampGroup, 'house-lamp');
  interactiveMeshes.push(interiorLampHitMesh);

  // --- 4. DESIGNATED PET RESTING NOOK (West Terrace Pergola & Bowls) ---
  const petNookGroup = new THREE.Group();
  petNookGroup.position.set(-7.6, 0, -4.4);
  root.add(petNookGroup);

  const nookPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.15, 2.28, 0.08, 32)), woodDeckMat);
  nookPad.position.y = 0.04;
  nookPad.receiveShadow = true;
  petNookGroup.add(nookPad);

  const nookRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.12, 0.03, 10, 44)), houseAccentGlowMat);
  nookRing.rotation.x = Math.PI / 2;
  nookRing.position.y = 0.09;
  petNookGroup.add(nookRing);

  // Pet food & water bowl stand
  const bowlTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.08, 0.44)), slateRoofMat);
  bowlTray.position.set(1.25, 0.08, 0.72);
  bowlTray.rotation.y = -0.5;
  petNookGroup.add(bowlTray);
  for (const bx of [-0.22, 0.22]) {
    const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.13, 0.1, 16)), brushedSteelMat);
    bowl.position.set(bx, 0.08, 0);
    bowlTray.add(bowl);
  }

  // --- 5. INTERACTIVE POND & TIERED FOUNTAIN ---
  const pondGroup = new THREE.Group();
  pondGroup.position.set(FOUNTAIN_CENTER.x, 0, FOUNTAIN_CENTER.z);
  root.add(pondGroup);

  const pondRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(FOUNTAIN_CENTER.radius, 0.28, 14, 48)),
    stoneMat
  );
  pondRim.rotation.x = Math.PI / 2;
  pondRim.position.y = 0.22;
  pondRim.castShadow = true;
  pondRim.receiveShadow = true;
  pondGroup.add(pondRim);

  const pondWater = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(FOUNTAIN_CENTER.radius - 0.08, 42)),
    waterMat
  );
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.y = 0.24;
  pondWater.receiveShadow = true;
  pondGroup.add(pondWater);

  // Animated water ripple rings
  const rippleGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.02, 8, 40));
  const rippleMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.45 })
  );
  const rippleRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(rippleGeo, rippleMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.255;
    pondGroup.add(ring);
    rippleRings.push(ring);
  }

  // Sculpted 2-tier center fountain
  const fBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.56, 0.72, 0.5, 24)), stoneMat);
  fBase.position.y = 0.35;
  fBase.castShadow = true;
  pondGroup.add(fBase);

  const fBowl1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.05, 0.52, 0.28, 28)), stoneMat);
  fBowl1.position.y = 0.72;
  fBowl1.castShadow = true;
  pondGroup.add(fBowl1);

  const fPillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 0.72, 18)), stoneMat);
  fPillar.position.y = 1.15;
  fPillar.castShadow = true;
  pondGroup.add(fPillar);

  const fBowl2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.56, 0.26, 0.22, 24)), stoneMat);
  fBowl2.position.y = 1.54;
  fBowl2.castShadow = true;
  pondGroup.add(fBowl2);

  const fNozzle = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 0)), houseAccentGlowMat);
  fNozzle.position.y = 1.78;
  pondGroup.add(fNozzle);

  // Lily pads & lotus blooms
  const lilyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }));
  const lotusMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 }));
  const lilyCoords: [number, number, number][] = [
    [-1.65, 0.9, 0.38],
    [1.55, 1.15, 0.32],
    [-1.35, -1.45, 0.34],
    [1.7, -1.1, 0.29],
  ];
  for (const [lx, lz, lr] of lilyCoords) {
    const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(lr, lr, 0.03, 18, 1, false, 0, Math.PI * 1.85)), lilyMat);
    pad.position.set(lx, 0.26, lz);
    pad.rotation.y = lx;
    pondGroup.add(pad);
    const flower = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.1, 0.14, 7)), lotusMat);
    flower.position.set(lx, 0.32, lz);
    pondGroup.add(flower);
  }

  // Instanced parabolic fountain droplets
  const dropletCount = 48;
  const dropletGeo = trackGeo(new THREE.SphereGeometry(0.048, 8, 8));
  const dropletMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.82 })
  );
  const droplets = new THREE.InstancedMesh(dropletGeo, dropletMat, dropletCount);
  droplets.frustumCulled = false;
  pondGroup.add(droplets);

  const fountainHitMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(FOUNTAIN_CENTER.radius, FOUNTAIN_CENTER.radius, 2.2, 20)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  fountainHitMesh.position.y = 1.1;
  pondGroup.add(fountainHitMesh);
  tagInteractive(pondGroup, 'garden-fountain');
  interactiveMeshes.push(fountainHitMesh);

  // --- 6. PET PLAYGROUND ZONE (South-East) ---
  const playGroup = new THREE.Group();
  playGroup.position.set(6.0, 0, 7.6);
  root.add(playGroup);

  const playPadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2c44,
      roughness: 0.85,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const playPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.2, 4.35, 0.05, 40)), playPadMat);
  playPad.position.y = 0.025;
  playPad.receiveShadow = true;
  playGroup.add(playPad);

  const playRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(4.22, 0.035, 10, 56)), houseAccentGlowMat);
  playRing.rotation.x = Math.PI / 2;
  playRing.position.y = 0.058;
  playGroup.add(playRing);

  // Sculpted playground bridge/platform
  const bridgeTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.14, 1.4)), woodDeckMat);
  bridgeTop.position.set(1.6, 0.56, 1.5);
  bridgeTop.rotation.y = -0.35;
  bridgeTop.castShadow = true;
  bridgeTop.receiveShadow = true;
  playGroup.add(bridgeTop);

  for (const bx of [-1.05, 1.05]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.08, 0.56, 10)), slateRoofMat);
    leg.position.set(bx, -0.28, 0);
    bridgeTop.add(leg);
  }
  // Ramp slopes on both ends of bridge
  const rampGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.1, 1.28));
  const rampL = new THREE.Mesh(rampGeo, woodDeckMat);
  rampL.position.set(-1.85, -0.26, 0);
  rampL.rotation.z = 0.4;
  bridgeTop.add(rampL);
  const rampR = new THREE.Mesh(rampGeo, woodDeckMat);
  rampR.position.set(1.85, -0.26, 0);
  rampR.rotation.z = -0.4;
  bridgeTop.add(rampR);

  // --- 7. SCULPTURAL TREES, SHRUBS & INSTANCED WILDFLOWERS ---
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.88 }));
  const pineLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e5642, roughness: 0.76 }));
  const canopyLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d7a4f, roughness: 0.72 }));
  const blossomLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd977a6, roughness: 0.64 }));

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 2.2, 10));
  const pineConeGeo = trackGeo(new THREE.ConeGeometry(1.35, 2.4, 9));
  const canopyBlobGeo = trackGeo(new THREE.DodecahedronGeometry(1.25, 1));

  for (const tree of STATIC_TREE_POSITIONS) {
    const tg = new THREE.Group();
    tg.position.set(tree.x, 0, tree.z);
    tg.scale.setScalar(tree.scale);
    root.add(tg);

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tg.add(trunk);

    if (tree.variant === 'pine') {
      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(pineConeGeo, pineLeafMat);
        cone.position.y = 2.2 + tier * 1.15;
        cone.scale.setScalar(1 - tier * 0.22);
        cone.castShadow = true;
        tg.add(cone);
      }
    } else {
      const mat = tree.variant === 'blossom' ? blossomLeafMat : canopyLeafMat;
      const puffs: [number, number, number, number][] = [
        [0, 2.95, 0, 1.05],
        [0.75, 2.55, 0.3, 0.78],
        [-0.72, 2.6, -0.25, 0.82],
        [0.15, 3.6, -0.2, 0.72],
      ];
      for (const [px, py, pz, ps] of puffs) {
        const puff = new THREE.Mesh(canopyBlobGeo, mat);
        puff.position.set(px, py, pz);
        puff.scale.setScalar(ps);
        puff.castShadow = true;
        tg.add(puff);
      }
    }
  }

  // Instanced Garden Flowers & Ambient Fireflies
  const flowerCount = 64;
  const flowerGeo = trackGeo(new THREE.DodecahedronGeometry(0.11, 0));
  const flowerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }));
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const dummy = new THREE.Object3D();
  const palette = [0xf472b6, 0x38bdf8, 0xfbbf24, 0xa78bfa, 0x34d399];
  const tmpCol = new THREE.Color();
  for (let i = 0; i < flowerCount; i++) {
    const a = (i / flowerCount) * Math.PI * 2 + (i % 5) * 0.21;
    const r = 10.6 + (i % 5) * 1.1;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    dummy.position.set(fx, 0.14 + (i % 3) * 0.04, fz);
    dummy.scale.setScalar(0.8 + (i % 4) * 0.16);
    dummy.rotation.set(0, i, 0);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    tmpCol.setHex(palette[i % palette.length]);
    flowers.setColorAt(i, tmpCol);
  }
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  flowers.computeBoundingSphere();
  root.add(flowers);

  // Ambient floating garden fireflies / light motes
  const fireflyCount = 44;
  const fireflyGeo = trackGeo(new THREE.OctahedronGeometry(0.045, 0));
  const fireflyMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.72 })
  );
  const fireflies = new THREE.InstancedMesh(fireflyGeo, fireflyMat, fireflyCount);
  fireflies.frustumCulled = false;
  const fireflySeeds = Array.from({ length: fireflyCount }, (_, i) => ({
    angle: (i / fireflyCount) * Math.PI * 2,
    radius: 4.5 + (i % 8) * 1.65,
    y: 0.8 + (i % 6) * 0.55,
    speed: 0.12 + (i % 5) * 0.04,
  }));
  root.add(fireflies);

  // Botanical interaction sparkle burst pool
  const sparkleCount = 18;
  const sparkleGeo = trackGeo(new THREE.OctahedronGeometry(0.07, 0));
  const sparkleMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.9 })
  );
  const sparkles = new THREE.InstancedMesh(sparkleGeo, sparkleMat, sparkleCount);
  sparkles.frustumCulled = false;
  sparkles.visible = false;
  root.add(sparkles);
  const sparkleState = { active: false, timer: 0, originX: 0, originZ: 0 };

  // --- 8. DYNAMIC PLACED ITEMS CONTAINER ---
  const placedGroup = new THREE.Group();
  root.add(placedGroup);
  const placedMeshes = new Map<string, THREE.Group>();
  const ballRuntime = new Map<string, { vx: number; vz: number; y: number; vy: number }>();

  let fountainBoostTimer = 0;

  const syncPlacedItems = (items: WorldPlacedItem[], selectedItemId: string | null) => {
    // Clear existing dynamic meshes
    for (const mesh of placedMeshes.values()) {
      placedGroup.remove(mesh);
      disposeGroupResources(mesh);
    }
    placedMeshes.clear();

    // Remove previous placed interactables from interactiveMeshes
    for (let i = interactiveMeshes.length - 1; i >= 0; i--) {
      const id = interactiveMeshes[i].userData.interactId;
      if (id !== 'house-door' && id !== 'garden-fountain' && id !== 'house-lamp') {
        interactiveMeshes.splice(i, 1);
      }
    }

    const activeBallIds = new Set<string>();

    for (const item of items) {
      const group = createPlaceableObjectMesh(
        item.catalogId,
        item.colorHex,
        item.id === selectedItemId
      );
      const gy = getWorldGroundHeight(item.x, item.z);
      group.position.set(item.x, gy, item.z);
      group.rotation.y = item.rotationY;
      tagInteractive(group, item.id);
      placedGroup.add(group);
      placedMeshes.set(item.id, group);
      interactiveMeshes.push(group);

      if (item.catalogId === 'bouncy-ball') {
        activeBallIds.add(item.id);
        if (!ballRuntime.has(item.id)) {
          ballRuntime.set(item.id, { vx: 0, vz: 0, y: 0, vy: 0 });
        }
      }
    }

    for (const existingBallId of Array.from(ballRuntime.keys())) {
      if (!activeBallIds.has(existingBallId)) {
        ballRuntime.delete(existingBallId);
      }
    }
  };

  const applyPreset = (
    presetId: WorldEnvironmentPresetId,
    houseAccentHex: string,
    lightingMood: WorldLightingMood,
    lightIntensity: number
  ) => {
    const cfg: EnvironmentPresetConfig =
      WORLD_ENVIRONMENT_PRESETS[presetId] ?? WORLD_ENVIRONMENT_PRESETS['twilight-sanctuary'];

    scene.background = new THREE.Color(cfg.skyHex);
    scene.fog = new THREE.FogExp2(cfg.fogHex, cfg.fogDensity);

    const moodMul =
      lightingMood === 'bright'
        ? 1.25
        : lightingMood === 'cozy'
          ? 0.82
          : lightingMood === 'neon'
            ? 0.72
            : 1.0;
    const totalMul = Math.max(0.5, Math.min(1.5, lightIntensity)) * moodMul;

    hemiLight.color.setHex(cfg.hemiSkyHex);
    hemiLight.groundColor.setHex(cfg.hemiGroundHex);
    hemiLight.intensity = cfg.hemiIntensity * totalMul;

    sunLight.color.setHex(cfg.sunHex);
    sunLight.intensity = cfg.sunIntensity * totalMul;
    sunLight.position.set(...cfg.sunPos);

    rimLight.color.setHex(cfg.rimHex);
    rimLight.intensity = cfg.rimIntensity * (lightingMood === 'neon' ? 1.55 : totalMul);

    houseWallMat.color.setHex(cfg.houseWallHex);
    waterMat.color.setHex(cfg.waterHex);
    hillMat.color.setHex(cfg.grassHex);

    const newMeadowTex = createMeadowTexture(cfg.grassHex, cfg.grassAccentHex, maxAniso);
    const oldMap = meadowMat.map;
    meadowMat.map = newMeadowTex;
    meadowMat.needsUpdate = true;
    if (oldMap) {
      oldMap.dispose();
    }
    disposableTexs.push(newMeadowTex);

    const acc = new THREE.Color(houseAccentHex || '#7C5CFF');
    for (const mat of accentMats) {
      mat.color.copy(acc);
      mat.emissive.copy(acc);
      mat.emissiveIntensity = lightingMood === 'neon' ? 2.4 : 1.75;
    }
    fountainLight.color.copy(acc);
  };

  const triggerPlantSparkle = (x: number, z: number) => {
    sparkleState.active = true;
    sparkleState.timer = 0;
    sparkleState.originX = x;
    sparkleState.originZ = z;
    sparkles.visible = true;
  };

  const setFountainBoost = (boosted: boolean) => {
    fountainBoostTimer = boosted ? 4.5 : 0;
  };

  let doorAngle = 0;

  const update = (delta: number, elapsed: number, doorOpen: boolean, lampOn: boolean) => {
    // Smooth glass front door swing
    const targetDoor = doorOpen ? -1.48 : 0;
    doorAngle = THREE.MathUtils.damp(doorAngle, targetDoor, 7, delta);
    doorPivot.rotation.y = doorAngle;

    // Interior lamp toggle
    const targetLamp = lampOn ? 5.8 : 0.4;
    interiorLight.intensity = THREE.MathUtils.damp(interiorLight.intensity, targetLamp, 8, delta);
    lampShadeMat.emissiveIntensity = THREE.MathUtils.damp(
      lampShadeMat.emissiveIntensity,
      lampOn ? 1.8 : 0.12,
      8,
      delta
    );

    // Fountain boost decay & animated droplets
    if (fountainBoostTimer > 0) {
      fountainBoostTimer = Math.max(0, fountainBoostTimer - delta);
    }
    const boost = fountainBoostTimer > 0 ? 1.55 : 1.0;
    fountainLight.intensity = THREE.MathUtils.damp(
      fountainLight.intensity,
      fountainBoostTimer > 0 ? 7.5 : 3.8,
      6,
      delta
    );
    fNozzle.rotation.y += delta * (1.2 * boost);

    for (let i = 0; i < dropletCount; i++) {
      const phase = ((elapsed * (0.95 * boost) + i / dropletCount) % 1);
      const angle = (i * 2.39996) + elapsed * 0.25;
      const spread = (0.35 + phase * 1.45) * (fountainBoostTimer > 0 ? 1.2 : 1.0);
      const y = 1.78 + phase * 1.25 * boost - phase * phase * 2.75 * boost;
      dummy.position.set(
        Math.cos(angle) * spread,
        Math.max(0.28, y),
        Math.sin(angle) * spread
      );
      const s = Math.max(0.35, 1 - Math.abs(phase - 0.5) * 1.1);
      dummy.scale.setScalar(s);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      droplets.setMatrixAt(i, dummy.matrix);
    }
    droplets.instanceMatrix.needsUpdate = true;

    // Fountain pond concentric ripples
    for (let i = 0; i < rippleRings.length; i++) {
      const p = (elapsed * 0.45 * boost + i / rippleRings.length) % 1;
      const scale = 0.45 + p * 1.95;
      rippleRings[i].scale.set(scale, scale, 1);
    }

    // Spin hologram star toys
    for (const mesh of placedMeshes.values()) {
      const spinPart = mesh.getObjectByName('spin-part');
      if (spinPart) {
        spinPart.rotation.y += delta * 1.8;
        spinPart.position.y = 0.82 + Math.sin(elapsed * 2.4) * 0.08;
      }
      const orbitPart = mesh.getObjectByName('orbit-part');
      if (orbitPart) {
        orbitPart.rotation.z += delta * 1.2;
      }
    }

    // Ambient fireflies
    for (let i = 0; i < fireflyCount; i++) {
      const seed = fireflySeeds[i];
      const a = seed.angle + elapsed * seed.speed;
      dummy.position.set(
        Math.cos(a) * seed.radius,
        seed.y + Math.sin(elapsed * 1.4 + i) * 0.28,
        Math.sin(a) * seed.radius
      );
      dummy.scale.setScalar(0.75 + Math.sin(elapsed * 3.1 + i) * 0.25);
      dummy.rotation.set(elapsed, a, 0);
      dummy.updateMatrix();
      fireflies.setMatrixAt(i, dummy.matrix);
    }
    fireflies.instanceMatrix.needsUpdate = true;

    // Botanical sparkle burst animation
    if (sparkleState.active) {
      sparkleState.timer += delta;
      const t = sparkleState.timer / 2.2;
      if (t >= 1) {
        sparkleState.active = false;
        sparkles.visible = false;
      } else {
        for (let i = 0; i < sparkleCount; i++) {
          const a = (i / sparkleCount) * Math.PI * 2 + t * 2.5;
          const r = 0.25 + t * 1.35;
          dummy.position.set(
            sparkleState.originX + Math.cos(a) * r,
            0.5 + t * 1.9 + Math.sin(i + t * 5) * 0.15,
            sparkleState.originZ + Math.sin(a) * r
          );
          dummy.scale.setScalar(Math.max(0.01, (1 - t) * 1.2));
          dummy.rotation.set(t * 4, a, 0);
          dummy.updateMatrix();
          sparkles.setMatrixAt(i, dummy.matrix);
        }
        sparkles.instanceMatrix.needsUpdate = true;
      }
    }
  };

  // Apply initial preset right away
  applyPreset(initialPreset, initialAccentHex, 'balanced', 1.0);

  const dispose = () => {
    for (const mesh of placedMeshes.values()) {
      disposeGroupResources(mesh);
    }
    placedMeshes.clear();
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    disposableTexs.forEach((t) => t.dispose());
  };

  return {
    root,
    doorPivot,
    doorHitMesh,
    fountainHitMesh,
    interiorLampHitMesh,
    interiorLight,
    accentMats,
    interactiveMeshes,
    placedGroup,
    placedMeshes,
    ballRuntime,
    applyPreset,
    syncPlacedItems,
    triggerPlantSparkle,
    setFountainBoost,
    update,
    dispose,
  };
}
