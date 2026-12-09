import * as THREE from 'three';
import {
  isPetAccessoryCompatible,
  PET_SKIN_PRESETS,
  PET_SPECIES_MAP,
} from '../../data/characterCatalogs';
import type { AiPetProfile, PetMotionId } from '../../types/characters';
import { createContactShadowTexture } from './aetherPetRig';
import {
  getPetSkinTexture,
  getPetSurfacePatternTexture,
  normalizePetSkinId,
} from './petSkinTextures';

export interface PetSpeciesRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  mouthPivot: THREE.Object3D | null;
  tailPivot: THREE.Group | null;
  leftWingPivot: THREE.Group | null;
  rightWingPivot: THREE.Group | null;
  leftFrontLeg: THREE.Group | null;
  rightFrontLeg: THREE.Group | null;
  leftBackLeg: THREE.Group | null;
  rightBackLeg: THREE.Group | null;
  leftEarPivot: THREE.Group | null;
  rightEarPivot: THREE.Group | null;
  haloMesh: THREE.Mesh | null;
  orbitRing: THREE.Mesh | null;
  skinParticles: THREE.Group | null;
  shadowPlane: THREE.Mesh;
  baseBodyY: number;
  isFloating: boolean;
  dispose: () => void;
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

/**
 * Builds an independent composite 3D AI Pet rig supporting all 15 distinct species
 * across Animals (7), Fantasy Creatures (5), and Robots (3), plus skins, outfits,
 * eye styles, and accessories. Completely separate from the User Avatar rig.
 */
export function createPetSpeciesRig(pet: AiPetProfile): PetSpeciesRig {
  const spec = PET_SPECIES_MAP[pet.species] ?? PET_SPECIES_MAP['aether-bot'];
  const normalizedPattern = normalizePetSkinId(pet.appearance.skinPreset);
  const skinSpec =
    PET_SKIN_PRESETS.find((s) => s.id === pet.appearance.skinPreset) ??
    PET_SKIN_PRESETS.find((s) => s.patternType === normalizedPattern) ??
    PET_SKIN_PRESETS[0];

  const root = new THREE.Group();
  root.name = `pet_${pet.petId}_${pet.species}`;

  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.012;
  root.add(shadowPlane);

  const isRobot = spec.category === 'robots';
  const skinMap =
    getPetSkinTexture(
      skinSpec.patternType,
      pet.appearance.primaryColor,
      pet.appearance.secondaryColor,
      pet.appearance.accentColor
    ) ??
    getPetSurfacePatternTexture(
      pet.appearance.surfacePattern,
      pet.appearance.primaryColor,
      pet.appearance.secondaryColor,
      pet.appearance.accentColor
    );

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: skinMap ? '#FFFFFF' : pet.appearance.primaryColor,
    map: skinMap ?? undefined,
    roughness: Math.max(0.1, skinSpec.roughness - (isRobot ? 0.1 : 0)),
    metalness: Math.min(0.95, skinSpec.metalnessBoost + (isRobot ? 0.35 : 0.04)),
    clearcoat: Math.min(1, Math.max(skinSpec.clearcoat, isRobot ? 0.85 : 0.18)),
    clearcoatRoughness: 0.14,
    iridescence: skinSpec.iridescence,
    iridescenceIOR: 1.38,
    emissive: skinSpec.emissiveColor ?? '#000000',
    emissiveIntensity: skinSpec.emissiveIntensity,
  });
  const secondaryMat = new THREE.MeshPhysicalMaterial({
    color: pet.appearance.secondaryColor,
    roughness: isRobot ? 0.25 : Math.max(0.24, skinSpec.roughness + 0.12),
    metalness: isRobot ? 0.72 : Math.min(0.85, skinSpec.metalnessBoost * 0.75 + 0.06),
    clearcoat: skinSpec.clearcoat * 0.5,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: pet.appearance.accentColor,
    emissive: pet.appearance.accentColor,
    emissiveIntensity: Math.max(0.75, skinSpec.emissiveIntensity + 0.55),
    roughness: 0.2,
    metalness: 0.25,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: pet.appearance.eyeColor,
    emissive: pet.appearance.eyeColor,
    emissiveIntensity: 1.25,
    roughness: 0.14,
    metalness: 0.1,
  });
  const darkVisorMat = new THREE.MeshPhysicalMaterial({
    color: '#0A0F1F',
    roughness: 0.1,
    metalness: 0.45,
    clearcoat: 1.0,
  });

  const isFloating = spec.archetype === 'sprite' || spec.archetype === 'drone';
  const baseBodyY =
    spec.archetype === 'quadruped'
      ? 0.42
      : spec.archetype === 'winged'
        ? 0.54
        : spec.archetype === 'biped-bot'
          ? 0.5
          : 0.78;

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, baseBodyY, 0);
  root.add(bodyPivot);

  const headPivot = new THREE.Group();
  let mouthPivot: THREE.Object3D | null = null;
  let tailPivot: THREE.Group | null = null;
  let leftWingPivot: THREE.Group | null = null;
  let rightWingPivot: THREE.Group | null = null;
  let leftFrontLeg: THREE.Group | null = null;
  let rightFrontLeg: THREE.Group | null = null;
  let leftBackLeg: THREE.Group | null = null;
  let rightBackLeg: THREE.Group | null = null;
  let leftEarPivot: THREE.Group | null = null;
  let rightEarPivot: THREE.Group | null = null;
  let haloMesh: THREE.Mesh | null = null;
  let orbitRing: THREE.Mesh | null = null;

  // Helper to attach eyes based on eyeStyle
  const addEyesToHead = (y: number, z: number, spacing: number, size: number) => {
    if (pet.appearance.eyeStyle === 'visor' || pet.species === 'aether-bot' || pet.species === 'cyber-hound') {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(spacing * 2.5, size * 2.3, 0.06),
        darkVisorMat
      );
      visor.position.set(0, y, z - 0.015);
      headPivot.add(visor);
    }

    const eyeGeo =
      pet.appearance.eyeStyle === 'star'
        ? new THREE.OctahedronGeometry(size, 0)
        : pet.appearance.eyeStyle === 'visor'
          ? new THREE.BoxGeometry(size * 1.4, size * 0.75, size * 0.6)
          : new THREE.SphereGeometry(size, 14, 12);

    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-spacing, y, z);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(spacing, y, z);
    headPivot.add(eyeL, eyeR);
  };

  // ============================================================================
  // BUILD SPECIES SILHOUETTE
  // ============================================================================
  if (spec.archetype === 'quadruped') {
    // Fox, Cat, Dog, Rabbit, Panda, Tiger, Wolf, Crystal Kitsune, Cyber Hound
    const bodyLen = pet.species === 'panda' ? 0.34 : pet.species === 'rabbit' ? 0.24 : 0.38;
    const bodyRad = pet.species === 'panda' ? 0.24 : pet.species === 'rabbit' ? 0.2 : 0.19;

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(bodyRad, bodyLen, 10, 18),
      primaryMat
    );
    torso.rotation.x = Math.PI / 2;
    bodyPivot.add(torso);

    // Belly / chest accent
    const chestPatch = new THREE.Mesh(
      new THREE.SphereGeometry(bodyRad * 0.82, 16, 14),
      secondaryMat
    );
    chestPatch.scale.set(0.85, 0.85, 1.05);
    chestPatch.position.set(0, -0.04, bodyLen * 0.45);
    bodyPivot.add(chestPatch);

    // Tiger stripes or Cyber seams
    if (pet.species === 'tiger' || pet.species === 'cyber-hound') {
      for (let i = -1; i <= 1; i++) {
        const stripe = new THREE.Mesh(
          new THREE.TorusGeometry(bodyRad + 0.005, 0.016, 8, 22),
          pet.species === 'tiger' ? secondaryMat : accentMat
        );
        stripe.position.set(0, 0.01, i * 0.14);
        bodyPivot.add(stripe);
      }
    }

    // 4 Articulated Legs
    const legH = pet.species === 'rabbit' ? 0.18 : 0.24;
    const legR = pet.species === 'panda' ? 0.072 : 0.052;
    const makeQuadLeg = (x: number, z: number, mat: THREE.Material) => {
      const p = new THREE.Group();
      p.position.set(x, -bodyRad * 0.65, z);
      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(legR, legH, 8, 10), mat);
      limb.position.y = -legH * 0.55;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(legR * 1.15, 12, 10), secondaryMat);
      paw.scale.set(1.0, 0.68, 1.25);
      paw.position.set(0, -legH - 0.02, 0.025);
      p.add(limb, paw);
      bodyPivot.add(p);
      return p;
    };
    const legMat = pet.species === 'panda' ? secondaryMat : primaryMat;
    leftFrontLeg = makeQuadLeg(-0.12, bodyLen * 0.42, legMat);
    rightFrontLeg = makeQuadLeg(0.12, bodyLen * 0.42, legMat);
    leftBackLeg = makeQuadLeg(-0.12, -bodyLen * 0.42, legMat);
    rightBackLeg = makeQuadLeg(0.12, -bodyLen * 0.42, legMat);

    // Head
    headPivot.position.set(0, 0.16, bodyLen * 0.62 + 0.06);
    bodyPivot.add(headPivot);

    const headR = pet.species === 'panda' ? 0.21 : 0.185;
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 18), primaryMat);
    headPivot.add(headMesh);

    // Snout & Jaw (animates on talk)
    const snoutLen =
      pet.species === 'fox' || pet.species === 'wolf' || pet.species === 'crystal-kitsune'
        ? 0.16
        : pet.species === 'dog' || pet.species === 'cyber-hound'
          ? 0.13
          : 0.08;
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.085, snoutLen, 14), secondaryMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.03, headR + snoutLen * 0.35 - 0.03);
    headPivot.add(snout);

    const noseTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 12, 10),
      pet.species === 'cyber-hound' ? accentMat : darkVisorMat
    );
    noseTip.position.set(0, -0.015, headR + snoutLen * 0.75 - 0.02);
    headPivot.add(noseTip);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.06), secondaryMat);
    jaw.position.set(0, -0.075, headR * 0.85);
    headPivot.add(jaw);
    mouthPivot = jaw;

    // Panda dark eye patches
    if (pet.species === 'panda') {
      const patchGeo = new THREE.SphereGeometry(0.056, 12, 10);
      const pL = new THREE.Mesh(patchGeo, secondaryMat);
      pL.scale.set(1.0, 1.2, 0.5);
      pL.position.set(-0.075, 0.04, headR - 0.02);
      const pR = pL.clone();
      pR.position.x = 0.075;
      headPivot.add(pL, pR);
    }

    addEyesToHead(0.04, headR - 0.005, 0.075, 0.032);

    // Species-specific Ears
    const makeEar = (side: -1 | 1) => {
      const ep = new THREE.Group();
      ep.position.set(side * 0.11, headR * 0.78, -0.01);
      if (pet.species === 'rabbit') {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.24, 8, 12), primaryMat);
        ear.position.y = 0.14;
        const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.18, 6, 10), secondaryMat);
        inner.position.set(0, 0.14, 0.024);
        ep.add(ear, inner);
      } else if (pet.species === 'panda') {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), secondaryMat);
        ear.position.set(side * 0.02, 0.02, 0);
        ep.add(ear);
      } else if (pet.species === 'dog') {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.12, 8, 10), secondaryMat);
        ear.position.set(side * 0.05, -0.06, 0.01);
        ear.rotation.z = side * 0.35;
        ep.add(ear);
      } else {
        // Pointed ears: Fox, Cat, Wolf, Tiger, Crystal Kitsune, Cyber Hound
        const earH = pet.species === 'fox' || pet.species === 'crystal-kitsune' ? 0.2 : 0.15;
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.062, earH, 12), primaryMat);
        ear.position.y = earH * 0.45;
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.036, earH * 0.7, 10), accentMat);
        inner.position.set(0, earH * 0.42, 0.022);
        ep.add(ear, inner);
      }
      headPivot.add(ep);
      return ep;
    };
    leftEarPivot = makeEar(-1);
    rightEarPivot = makeEar(1);

    // Species-specific Tails
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.05, -bodyLen * 0.62 - 0.04);
    bodyPivot.add(tailPivot);

    if (pet.species === 'zynora-lumifox') {
      // Signature Zynora Star-Lynx: floating crystal forehead diamond + ear-tuft orbs + twin neon wisps
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), accentMat);
      gem.position.set(0, 0.145, headR * 0.72);
      const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 10, 26), accentMat);
      collarRing.rotation.x = Math.PI / 2 - 0.18;
      collarRing.position.set(0, 0.1, bodyLen * 0.42);
      headPivot.add(gem);
      bodyPivot.add(collarRing);
      for (const s of [-1, 1] as const) {
        const wisp = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.36, 8, 12), accentMat);
        wisp.rotation.x = -0.9;
        wisp.rotation.z = s * 0.36;
        wisp.position.set(s * 0.09, 0.15, -0.15);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), eyeMat);
        orb.position.set(s * 0.16, 0.31, -0.28);
        tailPivot.add(wisp, orb);
      }
    } else if (pet.species === 'crystal-kitsune') {
      for (let t = -1; t <= 1; t++) {
        const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.32, 8, 12), primaryMat);
        plume.rotation.x = -0.85;
        plume.rotation.z = t * 0.42;
        plume.position.set(t * 0.11, 0.14, -0.14);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), accentMat);
        tip.position.set(t * 0.2, 0.26, -0.26);
        tailPivot.add(plume, tip);
      }
    } else if (pet.species === 'rabbit' || pet.species === 'panda') {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), secondaryMat);
      puff.position.set(0, 0.02, -0.05);
      tailPivot.add(puff);
    } else {
      const tailLen = pet.species === 'fox' || pet.species === 'cat' || pet.species === 'tiger' ? 0.38 : 0.26;
      const tailRad = pet.species === 'fox' || pet.species === 'wolf' ? 0.072 : 0.044;
      const tailMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(tailRad, tailLen, 8, 12),
        primaryMat
      );
      tailMesh.rotation.x = -0.78;
      tailMesh.position.set(0, 0.13, -tailLen * 0.4);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(tailRad * 0.9, 10, 10), secondaryMat);
      tip.position.set(0, 0.26, -tailLen * 0.78);
      tailPivot.add(tailMesh, tip);
    }
  } else if (spec.archetype === 'winged') {
    // Dragon & Phoenix
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 10, 18), primaryMat);
    torso.rotation.x = 0.42;
    bodyPivot.add(torso);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), secondaryMat);
    belly.position.set(0, -0.03, 0.12);
    bodyPivot.add(belly);

    // Legs
    const makeTalon = (side: -1 | 1) => {
      const p = new THREE.Group();
      p.position.set(side * 0.11, -0.2, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.28, 10), secondaryMat);
      leg.position.y = -0.14;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.13), accentMat);
      foot.position.set(0, -0.28, 0.03);
      p.add(leg, foot);
      bodyPivot.add(p);
      return p;
    };
    leftBackLeg = makeTalon(-1);
    rightBackLeg = makeTalon(1);

    // Head
    headPivot.position.set(0, 0.28, 0.18);
    bodyPivot.add(headPivot);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 16), primaryMat);
    headPivot.add(head);

    if (pet.species === 'dragon') {
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.18), primaryMat);
      snout.position.set(0, -0.02, 0.15);
      headPivot.add(snout);
      mouthPivot = snout;

      // Twin crystal horns
      const hornGeo = new THREE.ConeGeometry(0.032, 0.18, 10);
      const hL = new THREE.Mesh(hornGeo, accentMat);
      hL.position.set(-0.085, 0.16, -0.04);
      hL.rotation.set(-0.35, 0, 0.25);
      const hR = hL.clone();
      hR.position.x = 0.085;
      hR.rotation.z = -0.25;
      headPivot.add(hL, hR);
    } else if (pet.species === 'celestial-owl') {
      // Sculpted Skycrest Owl: heart-shaped facial disc, curved golden beak, tufted feathered ear plumes
      const faceDisc = new THREE.Mesh(new THREE.SphereGeometry(0.148, 18, 14), secondaryMat);
      faceDisc.scale.set(1.06, 0.92, 0.55);
      faceDisc.position.set(0, 0.01, 0.085);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 8), accentMat);
      beak.rotation.x = Math.PI / 2 + 0.32;
      beak.position.set(0, -0.03, 0.18);
      headPivot.add(faceDisc, beak);
      mouthPivot = beak;
      for (const s of [-1, 1] as const) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.15, 8), primaryMat);
        tuft.position.set(s * 0.11, 0.15, 0.02);
        tuft.rotation.z = -s * 0.42;
        headPivot.add(tuft);
      }
    } else {
      // Phoenix beak & radiant crest
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 10), secondaryMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, -0.02, 0.19);
      headPivot.add(beak);
      mouthPivot = beak;

      for (let c = -1; c <= 1; c++) {
        const crest = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.2, 8), accentMat);
        crest.position.set(c * 0.045, 0.18, -0.05);
        crest.rotation.x = -0.5;
        crest.rotation.z = -c * 0.22;
        headPivot.add(crest);
      }
    }

    addEyesToHead(0.04, 0.145, 0.07, pet.species === 'celestial-owl' ? 0.038 : 0.03);

    // Articulated Wings
    const makeWing = (side: -1 | 1) => {
      const wp = new THREE.Group();
      wp.position.set(side * 0.15, 0.08, -0.04);
      const wingSpan = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.035, 0.24),
        pet.species === 'celestial-owl' ? primaryMat : accentMat
      );
      wingSpan.position.set(side * 0.23, 0.06, -0.02);
      wingSpan.rotation.z = side * 0.2;
      const tipFeather = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 8), secondaryMat);
      tipFeather.rotation.z = -side * Math.PI / 2;
      tipFeather.position.set(side * 0.5, 0.12, -0.04);
      wp.add(wingSpan, tipFeather);
      bodyPivot.add(wp);
      return wp;
    };
    leftWingPivot = makeWing(-1);
    rightWingPivot = makeWing(1);

    // Tail
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, -0.1, -0.18);
    bodyPivot.add(tailPivot);
    if (pet.species === 'celestial-owl') {
      for (let f = -1; f <= 1; f++) {
        const feather = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.34), secondaryMat);
        feather.position.set(f * 0.07, -0.04, -0.16);
        feather.rotation.y = f * 0.24;
        feather.rotation.x = -0.15;
        tailPivot.add(feather);
      }
    } else {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 12), secondaryMat);
      tail.rotation.x = -Math.PI / 2 - 0.25;
      tail.position.set(0, -0.04, -0.22);
      tailPivot.add(tail);
    }
  } else if (spec.archetype === 'sprite') {
    // Lumina Sprite & Nebula Alien
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 18), primaryMat);
    torso.scale.set(0.92, 1.15, 0.92);
    bodyPivot.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), accentMat);
    core.position.set(0, 0.02, 0.18);
    bodyPivot.add(core);

    headPivot.position.set(0, 0.34, 0);
    bodyPivot.add(headPivot);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 18), primaryMat);
    headPivot.add(head);
    addEyesToHead(0.02, 0.165, 0.072, 0.036);

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.016, 0.02), secondaryMat);
    mouth.position.set(0, -0.06, 0.175);
    headPivot.add(mouth);
    mouthPivot = mouth;

    if (pet.species === 'nebula-alien') {
      for (const s of [-1, 1] as const) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.18, 8), secondaryMat);
        stalk.position.set(s * 0.09, 0.22, 0);
        stalk.rotation.z = -s * 0.3;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), accentMat);
        orb.position.set(s * 0.12, 0.31, 0);
        headPivot.add(stalk, orb);
      }
    } else {
      // Lumina crystal petal wings
      const makePetal = (side: -1 | 1) => {
        const wp = new THREE.Group();
        wp.position.set(side * 0.18, 0.08, -0.06);
        const petal = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), accentMat);
        petal.scale.set(1.4, 0.7, 0.25);
        petal.position.set(side * 0.15, 0.06, -0.04);
        wp.add(petal);
        bodyPivot.add(wp);
        return wp;
      };
      leftWingPivot = makePetal(-1);
      rightWingPivot = makePetal(1);
    }

    // Little floating arms
    const makeFloatArm = (side: -1 | 1) => {
      const p = new THREE.Group();
      p.position.set(side * 0.22, 0.08, 0.02);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.14, 8, 10), secondaryMat);
      arm.position.y = -0.06;
      p.add(arm);
      bodyPivot.add(p);
      return p;
    };
    leftFrontLeg = makeFloatArm(-1);
    rightFrontLeg = makeFloatArm(1);
  } else if (spec.archetype === 'drone') {
    // Prism AI Drone
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), primaryMat);
    bodyPivot.add(shell);

    orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.024, 12, 32), accentMat);
    orbitRing.rotation.x = Math.PI / 2 - 0.35;
    bodyPivot.add(orbitRing);

    headPivot.position.set(0, 0.04, 0.06);
    bodyPivot.add(headPivot);
    addEyesToHead(0.02, 0.19, 0.075, 0.034);

    const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.02), accentMat);
    speaker.position.set(0, -0.07, 0.2);
    headPivot.add(speaker);
    mouthPivot = speaker;
  } else {
    // 'biped-bot': Aether Companion Robot
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.22, 10, 20), primaryMat);
    bodyPivot.add(torso);

    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), accentMat);
    chestCore.position.set(0, 0.02, 0.19);
    bodyPivot.add(chestCore);

    headPivot.position.set(0, 0.34, 0);
    bodyPivot.add(headPivot);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 20), primaryMat);
    head.scale.set(1.06, 0.94, 0.98);
    headPivot.add(head);

    addEyesToHead(0.01, 0.2, 0.078, 0.032);

    const voiceBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, 0.02), accentMat);
    voiceBar.position.set(0, -0.07, 0.205);
    headPivot.add(voiceBar);
    mouthPivot = voiceBar;

    // Robot fox-like ear fins
    const makeFin = (side: -1 | 1) => {
      const ep = new THREE.Group();
      ep.position.set(side * 0.14, 0.16, -0.02);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 12), secondaryMat);
      fin.position.y = 0.08;
      fin.rotation.z = -side * 0.2;
      ep.add(fin);
      headPivot.add(ep);
      return ep;
    };
    leftEarPivot = makeFin(-1);
    rightEarPivot = makeFin(1);

    // Arms & Legs
    const makeBotLimb = (x: number, y: number, len: number) => {
      const p = new THREE.Group();
      p.position.set(x, y, 0);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, len, 8, 12), secondaryMat);
      m.position.y = -len * 0.55;
      p.add(m);
      bodyPivot.add(p);
      return p;
    };
    leftFrontLeg = makeBotLimb(-0.24, 0.12, 0.18);
    rightFrontLeg = makeBotLimb(0.24, 0.12, 0.18);
    leftBackLeg = makeBotLimb(-0.1, -0.22, 0.2);
    rightBackLeg = makeBotLimb(0.1, -0.22, 0.2);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, -0.1, -0.18);
    bodyPivot.add(tailPivot);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.2, 8, 10), accentMat);
    tail.rotation.x = -0.8;
    tail.position.set(0, 0.06, -0.1);
    tailPivot.add(tail);
  }

  // ============================================================================
  // EQUIPPED PET OUTFITS & COMPATIBLE ACCESSORIES (COSMETICS)
  // ============================================================================
  if (pet.equippedItems.outfit === 'collar') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.026, 10, 22), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.17, spec.archetype === 'quadruped' ? 0.2 : 0);
    bodyPivot.add(collar);
  } else if (pet.equippedItems.outfit === 'scarf') {
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.036, 10, 22), accentMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.18, spec.archetype === 'quadruped' ? 0.2 : 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.19, 0.028), accentMat);
    tail.position.set(0.09, 0.07, spec.archetype === 'quadruped' ? 0.28 : 0.16);
    tail.rotation.z = -0.18;
    bodyPivot.add(scarfRing, tail);
  } else if (pet.equippedItems.outfit === 'vest' || pet.equippedItems.outfit === 'harness') {
    const vest = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.032, 10, 24),
      pet.equippedItems.outfit === 'vest' ? secondaryMat : accentMat
    );
    vest.position.set(0, 0.02, 0);
    bodyPivot.add(vest);
  } else if (pet.equippedItems.outfit === 'cape') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.025), accentMat);
    cape.position.set(0, 0.12, -0.2);
    cape.rotation.x = 0.65;
    bodyPivot.add(cape);
  }

  const accessoryActive = isPetAccessoryCompatible(pet.equippedItems.accessory, pet.species)
    ? pet.equippedItems.accessory
    : 'none';

  if (accessoryActive === 'halo') {
    haloMesh = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 12, 32), accentMat);
    haloMesh.rotation.x = Math.PI / 2;
    haloMesh.position.set(0, 0.32, 0);
    headPivot.add(haloMesh);
  } else if (accessoryActive === 'crown') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.08, 6), accentMat);
    crown.position.set(0, 0.24, 0);
    headPivot.add(crown);
  } else if (accessoryActive === 'explorer-hat') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      secondaryMat
    );
    dome.position.set(0, 0.18, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.018, 18), accentMat);
    brim.position.set(0, 0.19, 0.02);
    headPivot.add(dome, brim);
  } else if (accessoryActive === 'star-hat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.018, 18), secondaryMat);
    brim.position.set(0, 0.19, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 14), accentMat);
    cone.position.set(0, 0.33, -0.02);
    cone.rotation.x = -0.15;
    headPivot.add(brim, cone);
  } else if (accessoryActive === 'bow') {
    const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 8), accentMat);
    bowL.rotation.z = Math.PI / 2;
    bowL.position.set(-0.055, 0.21, 0.05);
    const bowR = bowL.clone();
    bowR.rotation.z = -Math.PI / 2;
    bowR.position.x = 0.055;
    headPivot.add(bowL, bowR);
  } else if (accessoryActive === 'visor-goggles') {
    const gog = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.05), accentMat);
    gog.position.set(0, 0.14, 0.16);
    headPivot.add(gog);
  } else if (accessoryActive === 'cyber-shades') {
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.052, 0.036), darkVisorMat);
    shades.position.set(0, 0.04, 0.185);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.012, 0.042), accentMat);
    rim.position.set(0, 0.068, 0.185);
    headPivot.add(shades, rim);
  } else if (accessoryActive === 'crystal-wings') {
    const crystalWingMat = new THREE.MeshPhysicalMaterial({
      color: '#67E8F9',
      emissive: '#38BDF8',
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.85,
    });
    const makeCrystalWing = (side: -1 | 1) => {
      const wp = new THREE.Group();
      wp.position.set(side * 0.16, 0.09, -0.05);
      const blade = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crystalWingMat);
      blade.scale.set(1.5, 0.6, 0.18);
      blade.position.set(side * 0.18, 0.08, -0.04);
      blade.rotation.z = side * 0.35;
      wp.add(blade);
      bodyPivot.add(wp);
      return wp;
    };
    leftWingPivot = makeCrystalWing(-1);
    rightWingPivot = makeCrystalWing(1);
  } else if (accessoryActive === 'star-charm') {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), accentMat);
    star.position.set(0, 0.27, 0.12);
    headPivot.add(star);
  } else if (accessoryActive === 'star-aura' || accessoryActive === 'ember-ring') {
    const ringColor = accessoryActive === 'ember-ring' ? '#F97316' : '#C084FC';
    const fxMat = new THREE.MeshStandardMaterial({
      color: ringColor,
      emissive: ringColor,
      emissiveIntensity: 1.1,
      roughness: 0.15,
    });
    const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.014, 10, 36), fxMat);
    auraRing.rotation.x = Math.PI / 2 - 0.25;
    auraRing.position.set(0, 0.06, 0);
    bodyPivot.add(auraRing);
    orbitRing = auraRing;
  }

  // Orbiting particle motes for rich visual skins + user-selected Aura VFX
  const petAura = pet.appearance.auraEffect ?? 'none';
  const auraColorHex =
    petAura === 'sparkles'
      ? '#FDE047'
      : petAura === 'fireflies'
        ? '#34D399'
        : petAura === 'frost-mist'
          ? '#38BDF8'
          : petAura === 'cyber-rings'
            ? '#22D3EE'
            : petAura === 'royal-glow'
              ? '#F59E0B'
              : skinSpec.particleColor ?? null;

  let skinParticles: THREE.Group | null = null;
  if (auraColorHex) {
    skinParticles = new THREE.Group();
    const moteMat = new THREE.MeshStandardMaterial({
      color: auraColorHex,
      emissive: auraColorHex,
      emissiveIntensity: 1.2,
      roughness: 0.15,
    });
    if (petAura === 'cyber-rings' || petAura === 'royal-glow') {
      const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.012, 8, 32), moteMat);
      auraRing.rotation.x = Math.PI / 2 + 0.25;
      auraRing.position.y = 0.08;
      skinParticles.add(auraRing);
    }
    const moteGeo =
      skinSpec.patternType === 'crystal' || skinSpec.patternType === 'ice' || petAura === 'frost-mist'
        ? new THREE.OctahedronGeometry(0.032, 0)
        : new THREE.SphereGeometry(0.025, 8, 8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const mote = new THREE.Mesh(moteGeo, moteMat);
      mote.position.set(Math.cos(a) * 0.46, 0.08 + (i % 3) * 0.14, Math.sin(a) * 0.46);
      skinParticles.add(mote);
    }
    bodyPivot.add(skinParticles);
  }

  enableShadows(bodyPivot);

  const dispose = () => {
    shadowTex.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) m?.dispose();
      }
    });
  };

  return {
    root,
    bodyPivot,
    headPivot,
    mouthPivot,
    tailPivot,
    leftWingPivot,
    rightWingPivot,
    leftFrontLeg,
    rightFrontLeg,
    leftBackLeg,
    rightBackLeg,
    leftEarPivot,
    rightEarPivot,
    haloMesh,
    orbitRing,
    skinParticles,
    shadowPlane,
    baseBodyY,
    isFloating,
    dispose,
  };
}

/**
 * Independent AI Pet animation controller supporting all species archetypes.
 */
export function updateSpeciesPetAnimation(
  rig: PetSpeciesRig,
  motion: PetMotionId,
  elapsed: number,
  delta: number
) {
  const k = Math.min(1, delta * 10);
  const lerp = THREE.MathUtils.lerp;

  const hoverWave = rig.isFloating ? Math.sin(elapsed * 2.8) * 0.08 : Math.sin(elapsed * 2.3) * 0.015;
  let bodyY = rig.baseBodyY + hoverWave;
  let bodyRotX = 0;
  let bodyRotZ = 0;
  let headRotX = 0;
  let headRotY = 0;
  let headRotZ = 0;

  let lfX = 0;
  let rfX = 0;
  let rfZ = 0;
  let lbX = 0;
  let rbX = 0;
  let tailY = Math.sin(elapsed * 3.2) * 0.24;
  let wingFlap = Math.sin(elapsed * 3.5) * 0.18;
  let mouthScaleY = 1;

  switch (motion) {
    case 'idle':
    case 'stop': {
      headRotY = Math.sin(elapsed * 0.9) * 0.16;
      break;
    }
    case 'walk':
    case 'follow': {
      const t = elapsed * 7.8;
      const s = Math.sin(t);
      bodyY = rig.baseBodyY + Math.abs(Math.cos(t)) * 0.045 + (rig.isFloating ? 0.05 : 0);
      bodyRotX = 0.07;
      lfX = s * 0.65;
      rfX = -s * 0.65;
      lbX = -s * 0.65;
      rbX = s * 0.65;
      tailY = Math.sin(elapsed * 8.0) * 0.45;
      wingFlap = Math.sin(elapsed * 8.0) * 0.45;
      break;
    }
    case 'run': {
      const t = elapsed * 12.0;
      const s = Math.sin(t);
      bodyY = rig.baseBodyY + Math.abs(Math.cos(t)) * 0.09;
      bodyRotX = 0.14;
      lfX = s * 0.95;
      rfX = -s * 0.95;
      lbX = -s * 0.95;
      rbX = s * 0.95;
      tailY = Math.sin(elapsed * 12.0) * 0.55;
      wingFlap = Math.sin(elapsed * 12.0) * 0.65;
      break;
    }
    case 'jump':
    case 'happy':
    case 'celebrate': {
      const hop = Math.abs(Math.sin(elapsed * 6.8));
      bodyY = rig.baseBodyY + hop * 0.34;
      bodyRotZ = Math.sin(elapsed * 6.8) * 0.12;
      headRotZ = Math.sin(elapsed * 6.8) * 0.15;
      tailY = Math.sin(elapsed * 14.0) * 0.7;
      wingFlap = Math.sin(elapsed * 11.0) * 0.72;
      break;
    }
    case 'wave': {
      headRotZ = -0.14;
      rfX = -1.1;
      rfZ = -0.5 + Math.sin(elapsed * 10.0) * 0.32;
      tailY = Math.sin(elapsed * 9.0) * 0.5;
      break;
    }
    case 'sit': {
      bodyY = rig.baseBodyY - (rig.isFloating ? 0.18 : 0.12);
      bodyRotX = -0.18;
      lbX = -0.7;
      rbX = -0.7;
      headRotX = 0.12;
      tailY = Math.sin(elapsed * 2.5) * 0.18;
      break;
    }
    case 'sleep': {
      bodyY = rig.baseBodyY - (rig.isFloating ? 0.24 : 0.18);
      bodyRotZ = 0.14;
      headRotX = 0.32;
      tailY = Math.sin(elapsed * 1.1) * 0.08;
      wingFlap = -0.25;
      break;
    }
    case 'think': {
      headRotZ = 0.22;
      headRotX = -0.12;
      bodyY = rig.baseBodyY + Math.sin(elapsed * 3.0) * 0.03;
      break;
    }
    case 'listen': {
      headRotZ = -0.18;
      headRotY = Math.sin(elapsed * 1.8) * 0.08;
      break;
    }
    case 'talk': {
      headRotY = Math.sin(elapsed * 3.2) * 0.14;
      headRotX = Math.sin(elapsed * 5.2) * 0.08;
      mouthScaleY = 0.8 + Math.abs(Math.sin(elapsed * 15.0)) * 2.2;
      tailY = Math.sin(elapsed * 7.0) * 0.4;
      break;
    }
    case 'curious': {
      headRotZ = 0.28 * Math.sin(elapsed * 2.2);
      headRotY = Math.sin(elapsed * 1.9) * 0.32;
      bodyY = rig.baseBodyY + Math.sin(elapsed * 3.4) * 0.03;
      tailY = Math.sin(elapsed * 5.0) * 0.35;
      break;
    }
    case 'excited': {
      const hop = Math.abs(Math.sin(elapsed * 9.2));
      bodyY = rig.baseBodyY + hop * 0.38;
      bodyRotZ = Math.sin(elapsed * 9.2) * 0.16;
      tailY = Math.sin(elapsed * 16.0) * 0.85;
      wingFlap = Math.sin(elapsed * 14.0) * 0.85;
      break;
    }
    case 'playful': {
      const pounce = Math.sin(elapsed * 5.5);
      bodyY = rig.baseBodyY + Math.max(0, pounce) * 0.16;
      bodyRotX = pounce > 0 ? -0.18 : 0.24;
      lfX = pounce * 0.65;
      rfX = -pounce * 0.65;
      tailY = Math.sin(elapsed * 13.0) * 0.78;
      break;
    }
    case 'dance': {
      const beat = elapsed * 7.2;
      bodyY = rig.baseBodyY + Math.abs(Math.sin(beat)) * 0.18;
      bodyRotZ = Math.sin(beat) * 0.22;
      headRotZ = -Math.sin(beat) * 0.22;
      lfX = Math.sin(beat) * 0.6;
      rfX = -Math.sin(beat) * 0.6;
      tailY = Math.sin(beat * 2) * 0.7;
      wingFlap = Math.sin(beat * 2) * 0.6;
      break;
    }
  }

  rig.bodyPivot.position.y = lerp(rig.bodyPivot.position.y, bodyY, k);
  rig.bodyPivot.rotation.x = lerp(rig.bodyPivot.rotation.x, bodyRotX, k);
  rig.bodyPivot.rotation.z = lerp(rig.bodyPivot.rotation.z, bodyRotZ, k);

  rig.headPivot.rotation.x = lerp(rig.headPivot.rotation.x, headRotX, k);
  rig.headPivot.rotation.y = lerp(rig.headPivot.rotation.y, headRotY, k);
  rig.headPivot.rotation.z = lerp(rig.headPivot.rotation.z, headRotZ, k);

  if (rig.mouthPivot) {
    rig.mouthPivot.scale.y = lerp(rig.mouthPivot.scale.y, mouthScaleY, Math.min(1, delta * 20));
  }
  if (rig.leftFrontLeg) rig.leftFrontLeg.rotation.x = lerp(rig.leftFrontLeg.rotation.x, lfX, k);
  if (rig.rightFrontLeg) {
    rig.rightFrontLeg.rotation.x = lerp(rig.rightFrontLeg.rotation.x, rfX, k);
    rig.rightFrontLeg.rotation.z = lerp(rig.rightFrontLeg.rotation.z, rfZ, k);
  }
  if (rig.leftBackLeg) rig.leftBackLeg.rotation.x = lerp(rig.leftBackLeg.rotation.x, lbX, k);
  if (rig.rightBackLeg) rig.rightBackLeg.rotation.x = lerp(rig.rightBackLeg.rotation.x, rbX, k);
  if (rig.tailPivot) rig.tailPivot.rotation.y = lerp(rig.tailPivot.rotation.y, tailY, k);
  if (rig.leftWingPivot) rig.leftWingPivot.rotation.z = lerp(rig.leftWingPivot.rotation.z, wingFlap, k);
  if (rig.rightWingPivot) rig.rightWingPivot.rotation.z = lerp(rig.rightWingPivot.rotation.z, -wingFlap, k);

  if (rig.leftEarPivot && rig.rightEarPivot) {
    const perk = motion === 'listen' || motion === 'curious' ? 0.22 : Math.sin(elapsed * 2.5) * 0.06;
    rig.leftEarPivot.rotation.z = lerp(rig.leftEarPivot.rotation.z, perk, k);
    rig.rightEarPivot.rotation.z = lerp(rig.rightEarPivot.rotation.z, -perk, k);
  }

  if (rig.haloMesh) {
    rig.haloMesh.rotation.z = elapsed * 1.1;
  }
  if (rig.orbitRing) {
    rig.orbitRing.rotation.z = elapsed * 1.6;
  }
  if (rig.skinParticles) {
    rig.skinParticles.rotation.y = elapsed * 0.9;
    rig.skinParticles.position.y = Math.sin(elapsed * 2.2) * 0.04;
  }
}
