import * as THREE from 'three';
import { FANTASY_ARCHETYPES } from '../../data/characterCatalogs';
import type { AvatarAnimationId, UserAvatarProfile } from '../../types/characters';
import {
  createFabricMaterial,
  createRealisticSkinMaterial,
  resolveJacketFabric,
  resolveTopFabric,
} from './realisticCharacterMaterials';

export interface FirstPersonHandsRig {
  root: THREE.Group;
  update: (
    anim: AvatarAnimationId,
    speed: number,
    turnRate: number,
    firstPersonBlend: number,
    elapsed: number,
    dt: number
  ) => void;
  dispose: () => void;
}

/**
 * Procedural First-Person Viewmodel Arms & Sculpted Hands Rig.
 * Attaches directly to the active PerspectiveCamera so the player sees their own
 * avatar's sleeves, physical fabric weaves, gloves, watch, realistic skin, and magical accents.
 */
export function createFirstPersonHandsRig(profile: UserAvatarProfile): FirstPersonHandsRig {
  const { appearance, equippedItems } = profile;
  const category = profile.category ?? 'female';
  const fantasyType = category === 'fantasy' ? (profile.fantasyType ?? 'elf') : null;
  const fantasySpec = fantasyType
    ? FANTASY_ARCHETYPES.find((f) => f.id === fantasyType) ?? null
    : null;

  const glowHex = fantasySpec?.accentGlow ?? '#22D3EE';
  const skinMat = createRealisticSkinMaterial({
    skinTone: appearance.skinTone,
    skinFinish: appearance.skinFinish ?? 'natural',
    fantasyType,
    fantasyGlowHex: glowHex,
    ageTone: appearance.ageTone ?? 'prime',
    isHead: false,
  });

  const isShortSleeve =
    (appearance.topStyle === 'tee' ||
      appearance.topStyle === 'top' ||
      appearance.topStyle === 'sport-jersey' ||
      appearance.topStyle === 'dress') &&
    (appearance.jacketStyle === 'none' || appearance.jacketStyle === 'vest');

  const usesJacketSleeve =
    appearance.jacketStyle !== 'none' &&
    appearance.jacketStyle !== 'vest' &&
    appearance.jacketStyle !== 'royal-mantle';
  const sleeveColor = usesJacketSleeve ? appearance.jacketColor : appearance.topColor;
  const isArmored = appearance.topStyle === 'runic-armor' || fantasyType === 'warrior';

  const sleeveFabric = usesJacketSleeve
    ? resolveJacketFabric(appearance.jacketStyle, appearance.fabricMaterial, isArmored)
    : resolveTopFabric(appearance.topStyle, appearance.fabricMaterial, isArmored);
  const sleeveMat = createFabricMaterial({ color: sleeveColor, fabric: sleeveFabric });

  const metalMat = new THREE.MeshPhysicalMaterial({
    color: fantasyType === 'warrior' || fantasyType === 'elf' ? '#FCD34D' : '#CBD5E1',
    roughness: 0.18,
    metalness: 0.92,
    clearcoat: 0.5,
  });

  const leatherGloveMat = createFabricMaterial({
    color: '#1B202C',
    fabric: 'leather',
    roughnessOverride: 0.42,
  });
  const silkGloveMat = createFabricMaterial({ color: appearance.jacketColor, fabric: 'silk' });
  const gloveStyle = equippedItems.gloves ?? 'none';
  const gloveMat =
    gloveStyle === 'gauntlets'
      ? metalMat
      : gloveStyle === 'leather' || gloveStyle === 'fingerless'
        ? leatherGloveMat
        : gloveStyle === 'silk'
          ? silkGloveMat
          : skinMat;

  const accentMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  const root = new THREE.Group();
  root.name = 'first_person_hands_viewmodel';
  root.visible = false;

  const buildArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.26, -0.26, -0.34);

    // Forearm extending toward camera viewer (+Z) and hand forward (-Z)
    const forearmMat = isShortSleeve ? skinMat : sleeveMat;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.24, 8, 12), forearmMat);
    forearm.rotation.x = Math.PI / 2 - 0.14;
    forearm.rotation.z = side * 0.18;
    forearm.position.set(side * 0.04, -0.02, 0.1);
    pivot.add(forearm);

    // Sleeve cuff ring for long sleeves or gauntlets
    if (!isShortSleeve) {
      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.041, 0.043, 0.035, 14),
        isArmored ? metalMat : sleeveMat
      );
      cuff.rotation.x = Math.PI / 2 - 0.14;
      cuff.position.set(side * 0.015, -0.005, -0.02);
      pivot.add(cuff);
    }

    // Left wrist watch if equipped
    if (
      side === -1 &&
      (equippedItems.accessory === 'holo-watch' || equippedItems.accessory === 'classic-watch')
    ) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.024, 14),
        equippedItems.accessory === 'holo-watch' ? accentMat : metalMat
      );
      band.rotation.x = Math.PI / 2 - 0.14;
      band.position.set(0.0, 0.0, -0.035);
      pivot.add(band);
    }

    // Sculpted Ergonomic Palm + Opposable Thumb + 4 Articulated 2-Segment Fingers
    const handGroup = new THREE.Group();
    handGroup.position.set(-side * 0.015, 0.006, -0.09);
    handGroup.rotation.set(0.15, side * -0.22, side * -0.18);

    const palmMat = gloveStyle === 'none' ? skinMat : gloveMat;
    const fingerMat = gloveStyle === 'none' || gloveStyle === 'fingerless' ? skinMat : gloveMat;

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 12), palmMat);
    palm.scale.set(0.84, 0.34, 1.04);
    handGroup.add(palm);

    // Thumb (angled inward toward screen center)
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0086, 0.032, 6, 10), fingerMat);
    thumb.position.set(-side * 0.036, -0.003, -0.01);
    thumb.rotation.set(Math.PI / 2 - 0.2, side * 0.45, side * 0.42);
    handGroup.add(thumb);

    // 4 anatomically staggered 2-segment fingers
    const fingerOffsets = [-0.023, -0.0075, 0.0075, 0.022];
    const fingerLengths = [0.034, 0.04, 0.037, 0.029];
    for (let f = 0; f < 4; f++) {
      const prox = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0068, fingerLengths[f] * 0.56, 5, 8),
        fingerMat
      );
      prox.position.set(fingerOffsets[f], -0.005, -0.048);
      prox.rotation.x = Math.PI / 2 + 0.22;
      const dist = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0058, fingerLengths[f] * 0.44, 5, 8),
        fingerMat
      );
      dist.position.set(fingerOffsets[f], -0.013, -0.068 - fingerLengths[f] * 0.14);
      dist.rotation.x = Math.PI / 2 + 0.52;
      handGroup.add(prox, dist);
    }

    // Subtle fantasy energy ring around wrist for arcane species
    if (fantasyType === 'wizard' || fantasyType === 'aether-kin' || fantasyType === 'starborn') {
      const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.005, 8, 20), accentMat);
      auraRing.position.set(0, 0, 0.045);
      handGroup.add(auraRing);
    }

    pivot.add(handGroup);
    root.add(pivot);
    return { pivot, handGroup };
  };

  const left = buildArm(-1);
  const right = buildArm(1);

  // Prevent viewmodel arms from ever casting shadows onto the ground or clipping near plane
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = true;
      obj.frustumCulled = false;
    }
  });

  let swayX = 0;

  return {
    root,
    update(anim, speed, turnRate, firstPersonBlend, elapsed, dt) {
      const show = firstPersonBlend > 0.65;
      root.visible = show;
      if (!show) return;

      const k = Math.min(1, dt * 12);
      const slideIn = THREE.MathUtils.smoothstep(firstPersonBlend, 0.65, 1.0);
      swayX = THREE.MathUtils.damp(swayX, THREE.MathUtils.clamp(-turnRate * 0.018, -0.04, 0.04), 10, dt);

      // Base idle breathing
      let lX = -0.26 + swayX;
      let lY = -0.34 + slideIn * 0.08 + Math.sin(elapsed * 2.1) * 0.005;
      let lZ = -0.33;
      let lRotX = 0;
      let lRotZ = 0;

      let rX = 0.26 + swayX;
      let rY = -0.34 + slideIn * 0.08 + Math.sin(elapsed * 2.1 + 0.4) * 0.005;
      let rZ = -0.33;
      let rRotX = 0;
      let rRotZ = 0;

      if (anim === 'walk' || (speed > 0.4 && anim !== 'run' && anim !== 'jump')) {
        const t = elapsed * 7.2;
        lY += Math.sin(t) * 0.016;
        lZ += Math.cos(t) * 0.022;
        rY -= Math.sin(t) * 0.016;
        rZ -= Math.cos(t) * 0.022;
      } else if (anim === 'run') {
        const t = elapsed * 11.2;
        lY += 0.03 + Math.sin(t) * 0.032;
        lZ += Math.cos(t) * 0.048;
        lRotX = 0.22 + Math.cos(t) * 0.24;
        rY += 0.03 - Math.sin(t) * 0.032;
        rZ -= Math.cos(t) * 0.048;
        rRotX = 0.22 - Math.cos(t) * 0.24;
      } else if (anim === 'jump') {
        lY -= 0.04;
        rY -= 0.04;
        lRotX = -0.22;
        rRotX = -0.22;
      } else if (anim === 'land') {
        lY -= 0.075;
        rY -= 0.075;
        lRotX = 0.16;
        rRotX = 0.16;
      } else if (anim === 'wave' || anim === 'greet') {
        rX = 0.16;
        rY = -0.06;
        rZ = -0.36;
        rRotX = 0.72;
        rRotZ = Math.sin(elapsed * 9.5) * 0.28;
      } else if (anim === 'interact') {
        rX = 0.12;
        rY = -0.14;
        rZ = -0.46;
        rRotX = 0.42;
      } else if (anim === 'dance' || anim === 'celebrate' || anim === 'happy') {
        const b = elapsed * 7.2;
        lY = -0.14 + Math.sin(b) * 0.04;
        rY = -0.14 - Math.sin(b) * 0.04;
        lRotX = 0.55;
        rRotX = 0.55;
        lRotZ = Math.cos(b) * 0.2;
        rRotZ = -Math.cos(b) * 0.2;
      }

      left.pivot.position.x = THREE.MathUtils.lerp(left.pivot.position.x, lX, k);
      left.pivot.position.y = THREE.MathUtils.lerp(left.pivot.position.y, lY, k);
      left.pivot.position.z = THREE.MathUtils.lerp(left.pivot.position.z, lZ, k);
      left.pivot.rotation.x = THREE.MathUtils.lerp(left.pivot.rotation.x, lRotX, k);
      left.pivot.rotation.z = THREE.MathUtils.lerp(left.pivot.rotation.z, lRotZ, k);

      right.pivot.position.x = THREE.MathUtils.lerp(right.pivot.position.x, rX, k);
      right.pivot.position.y = THREE.MathUtils.lerp(right.pivot.position.y, rY, k);
      right.pivot.position.z = THREE.MathUtils.lerp(right.pivot.position.z, rZ, k);
      right.pivot.rotation.x = THREE.MathUtils.lerp(right.pivot.rotation.x, rRotX, k);
      right.pivot.rotation.z = THREE.MathUtils.lerp(right.pivot.rotation.z, rRotZ, k);
    },
    dispose() {
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          if (mesh.geometry) geos.add(mesh.geometry);
          const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          list.forEach((m) => m && mats.add(m));
        }
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
