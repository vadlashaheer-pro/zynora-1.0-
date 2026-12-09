import * as THREE from 'three';
import { AVATAR_BASE_MODELS, FANTASY_ARCHETYPES } from '../../data/characterCatalogs';
import { PREMIUM_AVATAR_SKIN_MAP } from '../../data/skinCollections';
import {
  DEFAULT_FACE_SLIDERS,
  type AvatarAnimationId,
  type AvatarExpressionId,
  type AvatarFaceSliders,
  type UserAvatarProfile,
} from '../../types/characters';
import { createContactShadowTexture } from './aetherPetRig';
import {
  createFabricMaterial,
  createRealisticSkinMaterial,
  getFabricPBRTextures,
  getRealisticHairTextures,
  resolveBottomFabric,
  resolveJacketFabric,
  resolveTopFabric,
} from './realisticCharacterMaterials';
import {
  buildAnatomicalEars,
  buildArticulatedHand,
  buildContouredFootwear,
  buildContouredTorsoGeometry,
  buildLayeredStrandHair,
  buildRealisticFaceFeatures,
  buildRealisticFacialHair,
  buildSculptedHeadGeometry,
  buildSculptedNose,
  EXPRESSION_TARGETS,
  type SculptedFaceHandles,
} from './realisticFaceAndHair';

export interface AvatarPhysicsState {
  hairPitch: number;
  hairPitchVel: number;
  hairRoll: number;
  hairRollVel: number;
  clothPitch: number;
  clothPitchVel: number;
  prevHipsY: number;
}

export interface AvatarRig {
  root: THREE.Group;
  hipsPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headPivot: THREE.Group;
  mouthMesh: THREE.Mesh;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftEyeGroup: THREE.Group;
  rightEyeGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftFingerCurlPivot: THREE.Group;
  rightFingerCurlPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftShinPivot: THREE.Group;
  rightShinPivot: THREE.Group;
  leftFootPivot: THREE.Group;
  rightFootPivot: THREE.Group;
  capePivot: THREE.Group | null;
  skirtPivot: THREE.Group | null;
  scarfTailPivot: THREE.Group | null;
  hairPhysicsPivots: THREE.Group[];
  leftWingPivot: THREE.Group | null;
  rightWingPivot: THREE.Group | null;
  fantasyOrbitGroup: THREE.Group | null;
  auraOrbitGroup: THREE.Group | null;
  face: SculptedFaceHandles;
  targetExpression: AvatarExpressionId;
  setExpression: (expr: AvatarExpressionId) => void;
  physics: AvatarPhysicsState;
  isHoveringFantasy: boolean;
  eyeHeight: number;
  shadowPlane: THREE.Mesh;
  baseHipsY: number;
  dispose: () => void;
}

function setShadow(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/**
 * Builds an independent, high-detail composite articulated 3D Personal Avatar rig across
 * Male, Female, and all 10 Fantasy species with realistic PBR skin/eyes/hair/fabrics,
 * sculpted facial anatomy, 5-finger hands, ankle-pivoted footwear, and secondary physics.
 * Grounded cleanly at y = 0 with bottom-center pivot and contact shadow.
 */
export function createAvatarRig(profile: UserAvatarProfile): AvatarRig {
  const modelSpec =
    AVATAR_BASE_MODELS.find((m) => m.id === profile.modelId) ?? AVATAR_BASE_MODELS[0];
  const { appearance, equippedItems } = profile;

  const root = new THREE.Group();
  root.name = `avatar_${profile.avatarId}`;

  // Contact shadow disc
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.012;
  root.add(shadowPlane);

  const category = profile.category ?? 'female';
  const fantasyType = category === 'fantasy' ? (profile.fantasyType ?? 'elf') : null;
  const fantasySpec = fantasyType
    ? FANTASY_ARCHETYPES.find((f) => f.id === fantasyType) ?? FANTASY_ARCHETYPES[0]
    : null;
  const facePreset = profile.facePreset ?? 'classic';

  // Equipped Legendary Skin (overrides/enriches outfit PBR materials + adds bespoke 3D armor/regalia silhouette)
  const equippedSkin = profile.equippedSkinId
    ? PREMIUM_AVATAR_SKIN_MAP[profile.equippedSkinId] ?? null
    : null;
  const sliders: Required<AvatarFaceSliders> = {
    jawWidth: appearance.faceSliders?.jawWidth ?? DEFAULT_FACE_SLIDERS.jawWidth,
    eyeSize: appearance.faceSliders?.eyeSize ?? DEFAULT_FACE_SLIDERS.eyeSize,
    eyeSpacing: appearance.faceSliders?.eyeSpacing ?? DEFAULT_FACE_SLIDERS.eyeSpacing,
    noseLength: appearance.faceSliders?.noseLength ?? DEFAULT_FACE_SLIDERS.noseLength,
    noseWidth: appearance.faceSliders?.noseWidth ?? DEFAULT_FACE_SLIDERS.noseWidth ?? 1.0,
    lipFullness: appearance.faceSliders?.lipFullness ?? DEFAULT_FACE_SLIDERS.lipFullness,
    mouthWidth: appearance.faceSliders?.mouthWidth ?? DEFAULT_FACE_SLIDERS.mouthWidth ?? 1.0,
    cheekboneHeight:
      appearance.faceSliders?.cheekboneHeight ?? DEFAULT_FACE_SLIDERS.cheekboneHeight ?? 1.0,
    chinLength: appearance.faceSliders?.chinLength ?? DEFAULT_FACE_SLIDERS.chinLength ?? 1.0,
    browHeight: appearance.faceSliders?.browHeight ?? DEFAULT_FACE_SLIDERS.browHeight ?? 1.0,
    shoulderWidth: appearance.faceSliders?.shoulderWidth ?? DEFAULT_FACE_SLIDERS.shoulderWidth,
    heightScale: appearance.faceSliders?.heightScale ?? DEFAULT_FACE_SLIDERS.heightScale,
  };
  const skinFinish = appearance.skinFinish ?? 'natural';
  const ageTone = appearance.ageTone ?? 'prime';

  const isStarborn = fantasyType === 'starborn';
  const isAetherKin = fantasyType === 'aether-kin';
  const isCrystalBeing = fantasyType === 'crystal-being';
  const isAncientGuardian = fantasyType === 'ancient-guardian';
  const isShadowWalker = fantasyType === 'shadow-walker';
  const isArmoredTop =
    appearance.topStyle === 'runic-armor' ||
    fantasyType === 'warrior' ||
    isAncientGuardian ||
    (equippedSkin ? equippedSkin.metalness >= 0.55 : false);
  const isArcaneRobe = appearance.topStyle === 'arcane-robe';
  const isDress = appearance.topStyle === 'dress';

  const effectiveTopColor = equippedSkin ? equippedSkin.primaryHex : appearance.topColor;
  const effectiveJacketColor = equippedSkin ? equippedSkin.secondaryHex : appearance.jacketColor;
  const effectiveBottomColor = equippedSkin ? equippedSkin.primaryHex : appearance.bottomColor;
  const effectiveShoeColor = equippedSkin ? equippedSkin.secondaryHex : appearance.shoeColor;
  const effectiveTrimColor = equippedSkin
    ? equippedSkin.metalHex
    : fantasyType === 'warrior' || fantasyType === 'elf' || isAncientGuardian || equippedItems.accessory === 'classic-watch'
      ? '#FCD34D'
      : '#CBD5E1';
  const skinClearcoat = equippedSkin
    ? equippedSkin.metalness >= 0.55
      ? 0.82
      : 0.35
    : 0.05;
  const skinIridescence = equippedSkin
    ? equippedSkin.rarity === 'Mythic' || equippedSkin.collectionId === 'crystal'
      ? 0.85
      : equippedSkin.rarity === 'Legendary'
        ? 0.55
        : 0.12
    : 0.0;

  // Photorealistic PBR Skin Materials (dedicated anatomical facial micro-pore/blush/SSS + matching body skin)
  const headSkinMat = createRealisticSkinMaterial({
    skinTone: appearance.skinTone,
    skinFinish,
    fantasyType,
    fantasyGlowHex: fantasySpec?.accentGlow,
    ageTone,
    isHead: true,
  });

  const skinMat = createRealisticSkinMaterial({
    skinTone: appearance.skinTone,
    skinFinish,
    fantasyType,
    fantasyGlowHex: fantasySpec?.accentGlow,
    ageTone,
    isHead: false,
  });

  // Realistic fibrous Hair PBR Material (strand albedo, anisotropic normal & roughness, dual sheen)
  const hairTex = getRealisticHairTextures();
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: appearance.hairColor,
    map: hairTex?.map ?? null,
    normalMap: hairTex?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.45, 0.25),
    roughnessMap: hairTex?.roughnessMap ?? null,
    roughness: 0.42,
    metalness: 0.08,
    sheen: 0.62,
    sheenColor: new THREE.Color(appearance.hairColor).offsetHSL(0.01, 0.06, 0.28),
    sheenRoughness: 0.36,
    clearcoat: 0.18,
    clearcoatRoughness: 0.38,
  });

  // Physical Fabric PBR Materials (cotton, denim, leather, wool, silk, sportswear, armor)
  const topFabric = resolveTopFabric(appearance.topStyle, appearance.fabricMaterial, isArmoredTop);
  const jacketFabric = resolveJacketFabric(appearance.jacketStyle, appearance.fabricMaterial, isArmoredTop);
  const bottomFabric = resolveBottomFabric(appearance.bottomStyle, appearance.fabricMaterial, isArmoredTop);

  const topMat = createFabricMaterial({
    color: effectiveTopColor,
    fabric: topFabric,
    roughnessOverride: equippedSkin ? equippedSkin.roughness : isArcaneRobe ? 0.48 : undefined,
    metalnessOverride: equippedSkin ? equippedSkin.metalness : undefined,
    clearcoatOverride: equippedSkin ? skinClearcoat : undefined,
    iridescence: skinIridescence,
  });

  const jacketMat = createFabricMaterial({
    color: effectiveJacketColor,
    fabric: jacketFabric,
    roughnessOverride: equippedSkin ? Math.max(0.14, equippedSkin.roughness - 0.04) : undefined,
    metalnessOverride: equippedSkin ? Math.min(0.95, equippedSkin.metalness + 0.12) : undefined,
    clearcoatOverride: equippedSkin ? skinClearcoat : undefined,
    iridescence: skinIridescence,
  });

  const bottomMat = createFabricMaterial({
    color: effectiveBottomColor,
    fabric: bottomFabric,
    roughnessOverride: equippedSkin ? equippedSkin.roughness : undefined,
    metalnessOverride: equippedSkin ? equippedSkin.metalness * 0.85 : undefined,
    clearcoatOverride: equippedSkin ? skinClearcoat * 0.7 : undefined,
  });

  const shoeFabric =
    appearance.shoeStyle === 'armored-boots'
      ? 'armor'
      : appearance.shoeStyle === 'sneakers'
        ? 'sportswear'
        : 'leather';
  const shoeTextures = getFabricPBRTextures(shoeFabric);
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: effectiveShoeColor,
    map: shoeTextures?.map ?? null,
    normalMap: shoeTextures?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness:
      equippedSkin
        ? Math.max(0.16, equippedSkin.roughness)
        : appearance.shoeStyle === 'armored-boots'
          ? 0.24
          : appearance.shoeStyle === 'loafers' || appearance.shoeStyle === 'heels'
            ? 0.26
            : 0.4,
    metalness: equippedSkin
      ? Math.min(0.9, equippedSkin.metalness + 0.1)
      : appearance.shoeStyle === 'armored-boots'
        ? 0.82
        : 0.1,
    clearcoat: appearance.shoeStyle === 'sneakers' ? 0.18 : 0.42,
    clearcoatRoughness: 0.26,
  });

  const trimMetalMat = new THREE.MeshPhysicalMaterial({
    color: effectiveTrimColor,
    roughness: 0.16,
    metalness: 0.94,
    clearcoat: 0.6,
  });

  const glowHex = equippedSkin?.emissiveHex ?? fantasySpec?.accentGlow ?? '#22D3EE';
  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: equippedSkin ? 1.18 : 0.95,
    roughness: 0.16,
    metalness: 0.25,
  });

  const lipStyle = appearance.lipStyle ?? 'natural';
  const lipColorHex =
    appearance.lipColor ??
    (isStarborn ? '#93C5FD' : category === 'female' ? '#B95C6B' : '#9B5753');
  const mouthMat = new THREE.MeshPhysicalMaterial({
    color: lipColorHex,
    roughness: lipStyle === 'glossy' ? 0.14 : lipStyle === 'sculpted' ? 0.58 : 0.4,
    metalness: 0.0,
    clearcoat: lipStyle === 'glossy' ? 0.92 : 0.24,
    clearcoatRoughness: lipStyle === 'glossy' ? 0.08 : 0.28,
    sheen: 0.25,
    sheenColor: new THREE.Color('#FFD6D0'),
    sheenRoughness: 0.45,
  });

  const darkTrimMat = createFabricMaterial({
    color: '#171D28',
    fabric: 'leather',
    roughnessOverride: 0.42,
    metalnessOverride: 0.14,
  });

  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: '#F8FAFC',
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.85,
    iridescence: 0.4,
  });

  // Character rig scale calibrated by Category + Base Model + Custom Proportion + Live Height Slider
  const propScale = Math.max(0.88, Math.min(1.12, appearance.proportionScale ?? 1.0));
  const sliderHeight = Math.max(0.88, Math.min(1.14, sliders.heightScale ?? 1.0));
  const sliderShoulder = Math.max(0.84, Math.min(1.18, sliders.shoulderWidth ?? 1.0));
  const categoryHeightMul =
    category === 'male'
      ? 1.05
      : fantasyType === 'elf' || fantasyType === 'starborn' || fantasyType === 'aether-kin' || isCrystalBeing
        ? 1.07
        : isAncientGuardian
          ? 1.12
          : fantasyType === 'fairy'
            ? 0.94
            : fantasyType === 'warrior'
              ? 1.07
              : 0.99;
  const categoryWidthMul =
    category === 'male'
      ? 1.08
      : fantasyType === 'warrior' || isAncientGuardian
        ? 1.15
        : category === 'female' || fantasyType === 'fairy' || fantasyType === 'elf'
          ? 0.92
          : 1.0;

  const charScaleGroup = new THREE.Group();
  charScaleGroup.scale.set(
    modelSpec.torsoScale * propScale * categoryWidthMul,
    modelSpec.heightScale * propScale * categoryHeightMul * sliderHeight,
    modelSpec.torsoScale * propScale
  );
  root.add(charScaleGroup);

  const baseHipsY = 0.88;
  const hipsPivot = new THREE.Group();
  hipsPivot.position.set(0, baseHipsY, 0);
  charScaleGroup.add(hipsPivot);

  // Pelvis / Waist / Belt
  const pelvisTopR = category === 'female' || fantasyType === 'fairy' ? 0.142 : 0.162;
  const pelvisBotR = category === 'female' || fantasyType === 'fairy' ? 0.184 : 0.158;
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(pelvisTopR, pelvisBotR, 0.16, 20),
    isDress ? topMat : bottomMat
  );
  pelvis.position.y = -0.02;
  hipsPivot.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(pelvisTopR + 0.012, pelvisTopR + 0.012, 0.042, 20),
    trimMetalMat
  );
  belt.position.y = 0.05;
  hipsPivot.add(belt);

  // Skirts, Dresses, and Layered Arcane Robe Hems (mounted on skirtPivot for cloth sway physics)
  let skirtPivot: THREE.Group | null = null;
  if (
    isDress ||
    appearance.bottomStyle === 'pleated' ||
    appearance.bottomStyle === 'skirt' ||
    appearance.bottomStyle === 'robe-hem' ||
    isArcaneRobe
  ) {
    const isLongRobe = appearance.bottomStyle === 'robe-hem' || isArcaneRobe;
    const skirtH = isLongRobe ? 0.72 : isDress ? 0.56 : appearance.bottomStyle === 'skirt' ? 0.48 : 0.34;
    const skirtFlare = isLongRobe ? 0.32 : isDress ? 0.34 : appearance.bottomStyle === 'skirt' ? 0.31 : 0.27;
    const skirtMat = isDress ? topMat : bottomMat;
    skirtPivot = new THREE.Group();
    skirtPivot.position.set(0, 0.01, 0);
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(pelvisBotR, skirtFlare, skirtH, 28),
      skirtMat
    );
    skirt.position.y = -skirtH * 0.5;
    skirtPivot.add(skirt);

    if (isLongRobe || isDress) {
      const hemTrim = new THREE.Mesh(
        new THREE.TorusGeometry(skirtFlare - 0.006, 0.011, 8, 28),
        isLongRobe ? accentGlowMat : trimMetalMat
      );
      hemTrim.rotation.x = Math.PI / 2;
      hemTrim.position.y = -skirtH + 0.01;
      skirtPivot.add(hemTrim);
    }
    hipsPivot.add(skirtPivot);
  }

  // Anatomically Contoured Torso (ribcage, natural pectoral/bust contour, waist taper, clavicle slope)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.06, 0);
  hipsPivot.add(torsoGroup);

  const shoulderMod =
    category === 'male'
      ? 1.15
      : fantasyType === 'warrior'
        ? 1.18
        : category === 'female' || fantasyType === 'fairy'
          ? 0.9
          : 1.0;
  const waistRadius =
    category === 'female' || fantasyType === 'fairy' || fantasyType === 'elf' ? 0.124 : 0.154;
  const chestWidth = 0.2 * modelSpec.shoulderScale * shoulderMod * sliderShoulder;
  const chest = new THREE.Mesh(
    buildContouredTorsoGeometry(category, chestWidth, waistRadius),
    topMat
  );
  torsoGroup.add(chest);

  // Sculpted shoulder deltoid caps for natural humanoid silhouette
  const shoulderCapMat =
    appearance.jacketStyle !== 'none' && appearance.jacketStyle !== 'vest' ? jacketMat : topMat;
  for (const s of [-1, 1] as const) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), shoulderCapMat);
    cap.scale.set(1.06, 0.95, 0.88);
    cap.position.set(s * (chestWidth + 0.014), 0.388, 0);
    torsoGroup.add(cap);
  }

  // Top-specific 3D tailoring
  if (appearance.topStyle === 'hoodie') {
    const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.036, 12, 24), topMat);
    hoodRim.rotation.x = Math.PI / 2 + 0.18;
    hoodRim.position.set(0, 0.43, -0.02);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.04), topMat);
    pocket.position.set(0, 0.1, 0.145);
    torsoGroup.add(hoodRim, pocket);
  } else if (appearance.topStyle === 'shirt') {
    // Crisp button collar & placket
    const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.03), topMat);
    collarL.position.set(-0.045, 0.435, 0.1);
    collarL.rotation.z = 0.35;
    const collarR = collarL.clone();
    collarR.position.x = 0.045;
    collarR.rotation.z = -0.35;
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), trimMetalMat);
      btn.position.set(0, 0.34 - b * 0.09, 0.175);
      torsoGroup.add(btn);
    }
    torsoGroup.add(collarL, collarR);
  } else if (appearance.topStyle === 'blazer') {
    const shirtInner = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.03), pearlMat);
    shirtInner.position.set(0, 0.31, 0.145);
    const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.035), trimMetalMat);
    lapelL.position.set(-0.062, 0.31, 0.155);
    lapelL.rotation.z = 0.22;
    const lapelR = lapelL.clone();
    lapelR.position.x = 0.062;
    lapelR.rotation.z = -0.22;
    torsoGroup.add(shirtInner, lapelL, lapelR);
  } else if (appearance.topStyle === 'sport-jersey') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(chestWidth * 1.65, 0.045, 0.02), accentGlowMat);
    stripe.position.set(0, 0.28, 0.16);
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.015, 8, 20), accentGlowMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.set(0, 0.43, 0);
    torsoGroup.add(stripe, collarRing);
  } else if (appearance.topStyle === 'tunic' || appearance.topStyle === 'arcane-robe') {
    const tunicHem = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.2, 0.18, 20), topMat);
    tunicHem.position.y = -0.05;
    const stole = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.48, 0.03), accentGlowMat);
    stole.position.set(0, 0.18, 0.16);
    torsoGroup.add(tunicHem, stole);
  } else if (appearance.topStyle === 'runic-armor') {
    const breastplate = new THREE.Mesh(new THREE.BoxGeometry(chestWidth * 1.55, 0.28, 0.1), trimMetalMat);
    breastplate.position.set(0, 0.28, 0.115);
    const runeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), accentGlowMat);
    runeCore.position.set(0, 0.3, 0.178);
    torsoGroup.add(breastplate, runeCore);
  }

  // Outerwear / Jacket Layer
  if (appearance.jacketStyle !== 'none') {
    const isLongCoat = appearance.jacketStyle === 'tech-coat' || appearance.jacketStyle === 'winter-coat';
    const isMantle = appearance.jacketStyle === 'royal-mantle';
    if (isMantle) {
      const mantle = new THREE.Mesh(
        new THREE.CylinderGeometry(chestWidth + 0.08, chestWidth + 0.14, 0.22, 22, 1, true),
        jacketMat
      );
      mantle.position.y = 0.36;
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), trimMetalMat);
      clasp.position.set(0, 0.4, 0.19);
      torsoGroup.add(mantle, clasp);
    } else {
      const jacketHeight = isLongCoat ? 0.64 : 0.43;
      const jacketY = isLongCoat ? 0.12 : 0.22;
      const jacketBack = new THREE.Mesh(
        new THREE.CylinderGeometry(
          chestWidth + 0.02,
          isLongCoat ? 0.195 : 0.17,
          jacketHeight,
          22,
          1,
          false,
          Math.PI * 0.2,
          Math.PI * 1.6
        ),
        jacketMat
      );
      jacketBack.position.y = jacketY;
      torsoGroup.add(jacketBack);

      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.125, appearance.jacketStyle === 'winter-coat' ? 0.04 : 0.024, 10, 22),
        appearance.jacketStyle === 'winter-coat' ? pearlMat : jacketMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.44;
      torsoGroup.add(collar);
    }
  }

  // Anatomical Neck & Trapezius Base
  const neckTopR = category === 'male' ? 0.06 : 0.052;
  const neckBotR = category === 'male' ? 0.074 : 0.065;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(neckTopR, neckBotR, 0.12, 18), skinMat);
  neck.position.set(0, 0.476, -0.004);
  torsoGroup.add(neck);

  // ============================================================================
  // ULTRA-REALISTIC SCULPTED HEAD, ANATOMICAL EARS/NOSE, LAYERED EYES, LASHES & LIPS
  // ============================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.53, 0);
  torsoGroup.add(headPivot);

  const headGeo = buildSculptedHeadGeometry(category, facePreset, fantasyType, sliders);
  const headMesh = new THREE.Mesh(headGeo, headSkinMat);
  headMesh.position.set(0, 0.168, -0.004);
  headPivot.add(headMesh);

  buildAnatomicalEars(headPivot, headSkinMat, fantasyType);
  buildSculptedNose(headPivot, headSkinMat, appearance, sliders);
  buildRealisticFacialHair(headPivot, appearance, hairMat);

  const face = buildRealisticFaceFeatures(
    headPivot,
    headMesh,
    headSkinMat,
    hairMat,
    mouthMat,
    appearance,
    category,
    fantasyType,
    sliders
  );
  const leftEye = face.leftEyeIris;
  const rightEye = face.rightEyeIris;
  const mouthMesh = face.mouthMesh;

  // ============================================================================
  // EQUIPPED FACE MASKS (4 DISTINCT 3D STYLES)
  // ============================================================================
  const maskStyle = equippedItems.mask ?? 'none';
  if (maskStyle === 'cyber-half') {
    const resp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.095, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9), darkTrimMat);
    resp.position.set(0, 0.09, 0.075);
    const ventL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 10), accentGlowMat);
    ventL.rotation.x = Math.PI / 2;
    ventL.position.set(-0.06, 0.085, 0.165);
    const ventR = ventL.clone();
    ventR.position.x = 0.06;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.015), accentGlowMat);
    bar.position.set(0, 0.085, 0.174);
    headPivot.add(resp, ventL, ventR, bar);
  } else if (maskStyle === 'masquerade') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.04), trimMetalMat);
    plate.position.set(0, 0.172, 0.155);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), accentGlowMat);
    crest.position.set(0, 0.21, 0.174);
    headPivot.add(plate, crest);
  } else if (maskStyle === 'kitsune') {
    const foxPlate = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.2, 6), pearlMat);
    foxPlate.rotation.x = Math.PI / 2;
    foxPlate.scale.set(1.05, 0.35, 1.15);
    foxPlate.position.set(0, 0.14, 0.162);
    for (const s of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 6), pearlMat);
      ear.position.set(s * 0.085, 0.255, 0.152);
      ear.rotation.z = -s * 0.18;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.012), new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.3 }));
      stripe.position.set(s * 0.065, 0.13, 0.182);
      stripe.rotation.z = s * 0.28;
      headPivot.add(ear, stripe);
    }
    headPivot.add(foxPlate);
  } else if (maskStyle === 'obsidian-visor') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.176, 22, 16, -Math.PI * 0.45, Math.PI * 0.9, Math.PI * 0.22, Math.PI * 0.48),
      new THREE.MeshPhysicalMaterial({ color: '#090D16', roughness: 0.08, metalness: 0.92, clearcoat: 1.0 })
    );
    dome.position.set(0, 0.165, 0.012);
    const scanLine = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.006, 6, 24, Math.PI * 0.8), accentGlowMat);
    scanLine.rotation.x = Math.PI / 2;
    scanLine.rotation.z = Math.PI * 0.1;
    scanLine.position.set(0, 0.17, 0.018);
    headPivot.add(dome, scanLine);
  }

  // ============================================================================
  // 14 LAYERED STRAND-BASED HAIRSTYLES WITH LIVE HAIR-PHYSICS PIVOTS
  // ============================================================================
  const { hairPhysicsPivots } = buildLayeredStrandHair(
    headPivot,
    appearance,
    hairMat,
    trimMetalMat,
    accentGlowMat
  );

  // ============================================================================
  // EQUIPPED HATS (10 OPTIONS)
  // ============================================================================
  if (equippedItems.hat === 'beanie') {
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      jacketMat
    );
    beanie.position.set(0, 0.19, -0.005);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.026, 10, 24), jacketMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.215;
    headPivot.add(beanie, cuff);
  } else if (equippedItems.hat === 'cap') {
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      jacketMat
    );
    capDome.position.set(0, 0.2, 0);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.14), jacketMat);
    brim.position.set(0, 0.22, 0.17);
    brim.rotation.x = 0.08;
    headPivot.add(capDome, brim);
  } else if (equippedItems.hat === 'fedora') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.018, 24), darkTrimMat);
    brim.position.set(0, 0.285, 0);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.175, 0.14, 20), darkTrimMat);
    crown.position.set(0, 0.35, 0);
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.012, 8, 24), trimMetalMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.set(0, 0.3, 0);
    headPivot.add(brim, crown, ribbon);
  } else if (equippedItems.hat === 'beret') {
    const beret = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), jacketMat);
    beret.scale.set(1.12, 0.42, 1.08);
    beret.position.set(-0.04, 0.32, -0.01);
    beret.rotation.z = 0.24;
    headPivot.add(beret);
  } else if (equippedItems.hat === 'sun-hat') {
    const strawMat = new THREE.MeshStandardMaterial({ color: '#E8C991', roughness: 0.85 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.016, 26), strawMat);
    brim.position.set(0, 0.28, 0);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.175, 0.12, 20), strawMat);
    dome.position.set(0, 0.34, 0);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.014, 8, 22), jacketMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.295, 0);
    headPivot.add(brim, dome, band);
  } else if (equippedItems.hat === 'headset') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.018, 10, 24, Math.PI),
      trimMetalMat
    );
    band.position.set(0, 0.17, 0);
    const cupGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.042, 16);
    const cupL = new THREE.Mesh(cupGeo, accentGlowMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.19, 0.15, 0);
    const cupR = cupL.clone();
    cupR.position.x = 0.19;
    headPivot.add(band, cupL, cupR);
  } else if (equippedItems.hat === 'circlet') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.012, 8, 24), trimMetalMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.245, 0);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), accentGlowMat);
    gem.position.set(0, 0.25, 0.184);
    headPivot.add(ring, gem);
  } else if (equippedItems.hat === 'wizard-spire' && fantasyType !== 'wizard') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.33, 0.022, 22), jacketMat);
    brim.position.set(0, 0.31, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.44, 18), jacketMat);
    cone.position.set(0, 0.53, -0.02);
    cone.rotation.x = -0.14;
    headPivot.add(brim, cone);
  } else if (equippedItems.hat === 'crown') {
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.016, 10, 24), accentGlowMat);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.set(0, 0.34, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.075, 6), accentGlowMat);
      spire.position.set(Math.cos(a) * 0.135, 0.375, Math.sin(a) * 0.135);
      headPivot.add(spire);
    }
    headPivot.add(crownRing);
  }

  // ============================================================================
  // EQUIPPED GLASSES (6 OPTIONS)
  // ============================================================================
  if (equippedItems.glasses === 'visor') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.056, 0.05),
      new THREE.MeshPhysicalMaterial({
        color: '#22D3EE',
        emissive: '#22D3EE',
        emissiveIntensity: 0.45,
        roughness: 0.12,
        metalness: 0.4,
        transparent: true,
        opacity: 0.78,
      })
    );
    visor.position.set(0, 0.168, 0.165);
    headPivot.add(visor);
  } else if (equippedItems.glasses === 'round') {
    const lensL = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 8, 20), trimMetalMat);
    lensL.position.set(-0.062, 0.165, 0.17);
    const lensR = lensL.clone();
    lensR.position.x = 0.062;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.008, 0.008), trimMetalMat);
    bridge.position.set(0, 0.168, 0.17);
    headPivot.add(lensL, lensR, bridge);
  } else if (equippedItems.glasses === 'shades' || equippedItems.glasses === 'aviator') {
    const shadeMat = new THREE.MeshPhysicalMaterial({
      color: equippedItems.glasses === 'aviator' ? '#1E293B' : '#0F172A',
      roughness: 0.08,
      metalness: 0.82,
      clearcoat: 1.0,
    });
    const lensGeo =
      equippedItems.glasses === 'aviator'
        ? new THREE.CircleGeometry(0.042, 16)
        : new THREE.BoxGeometry(0.072, 0.044, 0.016);
    const lensL = new THREE.Mesh(lensGeo, shadeMat);
    lensL.position.set(-0.062, 0.162, 0.174);
    const lensR = lensL.clone();
    lensR.position.x = 0.062;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.01, 0.01), trimMetalMat);
    bridge.position.set(0, 0.175, 0.174);
    headPivot.add(lensL, lensR, bridge);
  } else if (equippedItems.glasses === 'monocle') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 8, 20), trimMetalMat);
    rim.position.set(0.062, 0.165, 0.174);
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(0.034, 16),
      new THREE.MeshPhysicalMaterial({
        color: '#93C5FD',
        transparent: true,
        opacity: 0.35,
        roughness: 0.08,
      })
    );
    glass.position.set(0.062, 0.165, 0.175);
    headPivot.add(rim, glass);
  }

  // ============================================================================
  // EQUIPPED ACCESSORIES (CHAINS, NECKLACES, SCARF, BACKPACK, CAPE, STAFF, WINGS)
  // ============================================================================
  let capePivot: THREE.Group | null = null;
  let scarfTailPivot: THREE.Group | null = null;
  let leftWingPivot: THREE.Group | null = null;
  let rightWingPivot: THREE.Group | null = null;
  let fantasyOrbitGroup: THREE.Group | null = null;

  if (equippedItems.accessory === 'backpack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.13), jacketMat);
    pack.position.set(0, 0.24, -0.18);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.02), accentGlowMat);
    strip.position.set(0, 0.3, -0.25);
    torsoGroup.add(pack, strip);
  } else if (equippedItems.accessory === 'scarf') {
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.036, 12, 22), accentGlowMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.y = 0.44;
    scarfTailPivot = new THREE.Group();
    scarfTailPivot.position.set(0.078, 0.43, 0.145);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.26, 0.022), accentGlowMat);
    tail.position.set(0, -0.12, 0.005);
    tail.rotation.z = -0.1;
    scarfTailPivot.add(tail);
    torsoGroup.add(scarfRing, scarfTailPivot);
  } else if (equippedItems.accessory === 'silver-chain' || equippedItems.accessory === 'pendant-chain') {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.011, 8, 24), trimMetalMat);
    chain.rotation.x = Math.PI / 2 + 0.35;
    chain.position.set(0, 0.4, 0.07);
    torsoGroup.add(chain);
    if (equippedItems.accessory === 'pendant-chain') {
      const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), accentGlowMat);
      pendant.position.set(0, 0.34, 0.168);
      torsoGroup.add(pendant);
    }
  } else if (equippedItems.accessory === 'pearl-necklace') {
    for (let i = 0; i < 9; i++) {
      const t = (i / 8) * Math.PI - Math.PI * 0.5;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), pearlMat);
      bead.position.set(Math.sin(t) * 0.11, 0.405 - Math.cos(t) * 0.03, Math.cos(t) * 0.115 + 0.04);
      torsoGroup.add(bead);
    }
  } else if (equippedItems.accessory === 'cape') {
    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.42, -0.14);
    const capeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.76, 0.025), jacketMat);
    capeMesh.position.set(0, -0.38, -0.02);
    capePivot.add(capeMesh);
    torsoGroup.add(capePivot);
  } else if (equippedItems.accessory === 'arcane-staff') {
    const staffGroup = new THREE.Group();
    staffGroup.position.set(0.14, 0.25, -0.19);
    staffGroup.rotation.z = 0.42;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.35, 10), trimMetalMat);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), accentGlowMat);
    orb.position.y = 0.72;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.01, 8, 20), trimMetalMat);
    halo.position.y = 0.72;
    staffGroup.add(shaft, orb, halo);
    torsoGroup.add(staffGroup);
  }

  // ============================================================================
  // EQUIPPED BAGS (7 OPTIONS)
  // ============================================================================
  const bag = equippedItems.bag ?? 'none';
  if (bag === 'sling-bag') {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.52, 0.36), trimMetalMat);
    strap.position.set(0, 0.22, 0);
    strap.rotation.z = 0.62;
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.09), jacketMat);
    pouch.position.set(-0.14, 0.06, -0.14);
    torsoGroup.add(strap, pouch);
  } else if (bag === 'tech-satchel' || bag === 'tote-bag') {
    const satchel = new THREE.Mesh(
      new THREE.BoxGeometry(bag === 'tote-bag' ? 0.22 : 0.24, bag === 'tote-bag' ? 0.24 : 0.19, 0.1),
      bag === 'tote-bag' ? jacketMat : trimMetalMat
    );
    satchel.position.set(0.19, 0.02, -0.04);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.02), accentGlowMat);
    accent.position.set(0.19, 0.08, 0.015);
    torsoGroup.add(satchel, accent);
  } else if (bag === 'adventurer-pack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.15), bottomMat);
    pack.position.set(0, 0.24, -0.2);
    const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.32, 12), jacketMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.44, -0.2);
    torsoGroup.add(pack, bedroll);
  } else if (bag === 'grimoire-pouch') {
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.05), jacketMat);
    book.position.set(-0.2, 0.03, 0.04);
    book.rotation.y = 0.35;
    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), accentGlowMat);
    rune.position.set(-0.24, 0.03, 0.07);
    torsoGroup.add(book, rune);
  } else if (bag === 'jet-pack') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.12), trimMetalMat);
    housing.position.set(0, 0.24, -0.19);
    for (const s of [-1, 1] as const) {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.062, 0.14, 14), jacketMat);
      nozzle.position.set(s * 0.09, 0.09, -0.2);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.12, 10), accentGlowMat);
      flame.rotation.x = Math.PI;
      flame.position.set(s * 0.09, -0.02, -0.2);
      torsoGroup.add(nozzle, flame);
    }
    torsoGroup.add(housing);
  }

  // ============================================================================
  // 7 GENUINELY DISTINCT FANTASY ANATOMIES, WINGS, ARMOR & MAGICAL VFX
  // ============================================================================
  const attachPrismWings = (colorHex: string, shardMode: boolean) => {
    const wingMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.48,
      roughness: 0.12,
      metalness: shardMode ? 0.45 : 0.15,
      transparent: true,
      opacity: 0.8,
      iridescence: 1.0,
      side: THREE.DoubleSide,
    });
    const buildWing = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.08, 0.34, -0.14);
      if (shardMode) {
        for (let k = 0; k < 3; k++) {
          const feather = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 - k * 0.025, 0), wingMat);
          feather.scale.set(1.6, 0.35, 0.18);
          feather.position.set(side * (0.28 + k * 0.1), 0.2 - k * 0.13, -0.06);
          feather.rotation.z = side * (0.45 - k * 0.26);
          pivot.add(feather);
        }
      } else {
        const upperLobe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), wingMat);
        upperLobe.scale.set(1.25, 0.85, 0.08);
        upperLobe.position.set(side * 0.32, 0.18, -0.08);
        upperLobe.rotation.z = side * 0.32;
        const lowerLobe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), wingMat);
        lowerLobe.scale.set(1.05, 0.78, 0.07);
        lowerLobe.position.set(side * 0.24, -0.1, -0.06);
        lowerLobe.rotation.z = -side * 0.26;
        const vein = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.008, 6, 16), accentGlowMat);
        vein.position.set(side * 0.3, 0.16, -0.07);
        pivot.add(upperLobe, lowerLobe, vein);
      }
      torsoGroup.add(pivot);
      return pivot;
    };
    leftWingPivot = buildWing(-1);
    rightWingPivot = buildWing(1);
  };

  if (equippedItems.accessory === 'crystal-wings' && fantasyType !== 'fairy' && fantasyType !== 'aether-kin') {
    attachPrismWings(glowHex, true);
  }

  if (fantasyType === 'fairy') {
    attachPrismWings(glowHex, false);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.016, 8, 24), accentGlowMat);
    wreath.rotation.x = Math.PI / 2;
    wreath.position.set(0, 0.28, 0);
    headPivot.add(wreath);

    fantasyOrbitGroup = new THREE.Group();
    fantasyOrbitGroup.position.set(0, 0.28, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const mote = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), accentGlowMat);
      mote.position.set(Math.cos(a) * 0.56, Math.sin(i * 1.4) * 0.22, Math.sin(a) * 0.56);
      fantasyOrbitGroup.add(mote);
    }
    torsoGroup.add(fantasyOrbitGroup);
  } else if (fantasyType === 'elf') {
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.012, 8, 24), trimMetalMat);
    circlet.rotation.x = Math.PI / 2;
    circlet.position.set(0, 0.24, 0);
    const browGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), accentGlowMat);
    browGem.position.set(0, 0.245, 0.18);
    headPivot.add(circlet, browGem);

    for (const s of [-1, 1] as const) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.2, 6), trimMetalMat);
      leaf.position.set(s * (chestWidth + 0.05), 0.43, 0);
      leaf.rotation.z = -s * 1.15;
      torsoGroup.add(leaf);
    }
    const chestSigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), accentGlowMat);
    chestSigil.position.set(0, 0.3, 0.175);
    torsoGroup.add(chestSigil);
  } else if (fantasyType === 'wizard') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.026, 22), jacketMat);
    brim.position.set(0, 0.31, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.46, 18), jacketMat);
    cone.position.set(0, 0.54, -0.02);
    cone.rotation.x = -0.14;
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.018, 8, 24), accentGlowMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.set(0, 0.33, 0);
    headPivot.add(brim, cone, hatBand);

    fantasyOrbitGroup = new THREE.Group();
    fantasyOrbitGroup.position.set(0, 0.3, 0);
    const runeRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.012, 8, 32), accentGlowMat);
    runeRing.rotation.x = Math.PI / 2 - 0.22;
    const focusOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), accentGlowMat);
    focusOrb.position.set(0.48, 0.14, 0.12);
    fantasyOrbitGroup.add(runeRing, focusOrb);
    torsoGroup.add(fantasyOrbitGroup);
  } else if (fantasyType === 'warrior') {
    for (const s of [-1, 1] as const) {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
        trimMetalMat
      );
      pauldron.position.set(s * (chestWidth + 0.055), 0.42, 0);
      pauldron.rotation.z = -s * 0.35;
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.18, 8), trimMetalMat);
      horn.position.set(s * 0.14, 0.33, 0.02);
      horn.rotation.z = -s * 0.52;
      torsoGroup.add(pauldron);
      headPivot.add(horn);
    }
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0, 0.28, -0.21);
    swordGroup.rotation.z = -0.58;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.94, 0.02), trimMetalMat);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.86, 0.025), accentGlowMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.04), jacketMat);
    guard.position.y = 0.34;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 10), bottomMat);
    grip.position.y = 0.46;
    swordGroup.add(blade, edge, guard, grip);
    torsoGroup.add(swordGroup);
  } else if (fantasyType === 'starborn') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 8, 28), accentGlowMat);
    halo.position.set(0, 0.39, -0.06);
    halo.rotation.x = Math.PI / 2 - 0.35;
    headPivot.add(halo);

    fantasyOrbitGroup = new THREE.Group();
    fantasyOrbitGroup.position.set(0, 0.26, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), accentGlowMat);
      shard.scale.set(0.6, 1.8, 0.6);
      shard.position.set(Math.cos(a) * 0.52, Math.sin(i * 1.2) * 0.18, Math.sin(a) * 0.52);
      fantasyOrbitGroup.add(shard);
    }
    torsoGroup.add(fantasyOrbitGroup);
  } else if (fantasyType === 'sylvan') {
    const barkMat = new THREE.MeshStandardMaterial({
      color: '#5C3D2E',
      roughness: 0.88,
      metalness: 0.05,
    });
    for (const s of [-1, 1] as const) {
      const mainAntler = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.28, 8), barkMat);
      mainAntler.position.set(s * 0.13, 0.38, 0.01);
      mainAntler.rotation.z = -s * 0.45;
      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.015, 0.14, 6), barkMat);
      tine.position.set(s * 0.21, 0.46, 0.03);
      tine.rotation.z = -s * 0.15;
      headPivot.add(mainAntler, tine);

      const barkPad = new THREE.Mesh(new THREE.DodecahedronGeometry(0.105, 0), barkMat);
      barkPad.position.set(s * (chestWidth + 0.045), 0.41, 0);
      torsoGroup.add(barkPad);
    }
    fantasyOrbitGroup = new THREE.Group();
    fantasyOrbitGroup.position.set(0, 0.25, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const firefly = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), accentGlowMat);
      firefly.position.set(Math.cos(a) * 0.54, Math.cos(i * 1.5) * 0.2, Math.sin(a) * 0.54);
      fantasyOrbitGroup.add(firefly);
    }
    torsoGroup.add(fantasyOrbitGroup);
  } else if (fantasyType === 'aether-kin') {
    // Original Zynora Species: floating prism shard wings + twin energy crest + orbiting diamond ring
    attachPrismWings(glowHex, true);
    for (const s of [-1, 1] as const) {
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), accentGlowMat);
      crest.scale.set(0.55, 2.2, 0.55);
      crest.position.set(s * 0.125, 0.37, 0.02);
      crest.rotation.z = -s * 0.32;
      headPivot.add(crest);
    }
    fantasyOrbitGroup = new THREE.Group();
    fantasyOrbitGroup.position.set(0, 0.28, 0);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.01, 8, 32), accentGlowMat);
    outerRing.rotation.x = Math.PI / 2 + 0.28;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.008, 8, 28), trimMetalMat);
    innerRing.rotation.x = Math.PI / 2 - 0.35;
    fantasyOrbitGroup.add(outerRing, innerRing);
    torsoGroup.add(fantasyOrbitGroup);
  } else if (fantasyType === 'ancient-guardian') {
    // Stone-and-gold temple monolith sentinel
    for (const s of [-1, 1] as const) {
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), topMat);
      monolith.position.set(s * (chestWidth + 0.07), 0.43, 0);
      monolith.rotation.z = -s * 0.22;
      const goldRim = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.03, 0.175), trimMetalMat);
      goldRim.position.set(s * (chestWidth + 0.07), 0.51, 0);
      goldRim.rotation.z = -s * 0.22;
      torsoGroup.add(monolith, goldRim);
    }
    const sunDisc = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 8, 28), trimMetalMat);
    sunDisc.position.set(0, 0.5, -0.18);
    const relicCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), accentGlowMat);
    relicCore.position.set(0, 0.28, 0.195);
    torsoGroup.add(sunDisc, relicCore);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), trimMetalMat);
    crest.position.set(0, 0.36, 0.1);
    headPivot.add(crest);
  } else if (fantasyType === 'crystal-being') {
    // Faceted translucent quartz crown & shoulder spire clusters
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: glowHex,
      emissive: glowHex,
      emissiveIntensity: 0.42,
      roughness: 0.08,
      metalness: 0.12,
      transmission: 0.45,
      thickness: 0.5,
      iridescence: 1.0,
      clearcoat: 1.0,
    });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), crystalMat);
      spire.scale.set(0.55, 2.2, 0.55);
      spire.position.set(Math.cos(a) * 0.13, 0.34, Math.sin(a) * 0.13);
      spire.rotation.z = -Math.cos(a) * 0.35;
      headPivot.add(spire);
    }
    for (const s of [-1, 1] as const) {
      const cluster = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), crystalMat);
      cluster.scale.set(0.65, 1.5, 0.65);
      cluster.position.set(s * (chestWidth + 0.065), 0.45, -0.02);
      cluster.rotation.z = -s * 0.48;
      torsoGroup.add(cluster);
    }
    fantasyOrbitGroup = new THREE.Group();
    fantasyOrbitGroup.position.set(0, 0.28, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), crystalMat);
      shard.scale.set(0.5, 1.8, 0.5);
      shard.position.set(Math.cos(a) * 0.5, Math.sin(i * 1.1) * 0.18, Math.sin(a) * 0.5);
      fantasyOrbitGroup.add(shard);
    }
    torsoGroup.add(fantasyOrbitGroup);
  } else if (fantasyType === 'shadow-walker') {
    // Swept obsidian horns + shadow mantle + umbral rift orbit
    const voidMat = new THREE.MeshPhysicalMaterial({
      color: '#0D0A1A',
      emissive: '#6D28D9',
      emissiveIntensity: 0.35,
      roughness: 0.24,
      metalness: 0.72,
    });
    for (const s of [-1, 1] as const) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.24, 8), voidMat);
      horn.position.set(s * 0.12, 0.35, -0.03);
      horn.rotation.z = -s * 0.52;
      horn.rotation.x = -0.35;
      headPivot.add(horn);
      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.04), voidMat);
      drape.position.set(s * (chestWidth + 0.06), 0.32, -0.04);
      drape.rotation.z = -s * 0.22;
      torsoGroup.add(drape);
    }
    fantasyOrbitGroup = new THREE.Group();
    fantasyOrbitGroup.position.set(0, 0.26, 0);
    const riftRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.015, 8, 32), accentGlowMat);
    riftRing.rotation.x = Math.PI / 2 + 0.42;
    fantasyOrbitGroup.add(riftRing);
    torsoGroup.add(fantasyOrbitGroup);
  }

  // ============================================================================
  // BESPOKE 3D LEGENDARY SKIN SILHOUETTES (10 COLLECTIONS — DISTINCT GEOMETRY)
  // ============================================================================
  if (equippedSkin) {
    switch (equippedSkin.silhouette) {
      case 'royal-sovereign':
      case 'royal-duchess': {
        // Sovereign diadem + gilded shoulder epaulets + royal cape
        const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.016, 10, 26), trimMetalMat);
        crownBand.rotation.x = Math.PI / 2;
        crownBand.position.set(0, 0.34, 0);
        headPivot.add(crownBand);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.072, 6), trimMetalMat);
          tip.position.set(Math.cos(a) * 0.142, 0.38, Math.sin(a) * 0.142);
          headPivot.add(tip);
        }
        for (const s of [-1, 1] as const) {
          const epaulet = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.05, 14), trimMetalMat);
          epaulet.position.set(s * (chestWidth + 0.055), 0.44, 0);
          epaulet.rotation.z = -s * 0.28;
          torsoGroup.add(epaulet);
        }
        if (!capePivot) {
          capePivot = new THREE.Group();
          capePivot.position.set(0, 0.43, -0.14);
          const cape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.88, 0.028), jacketMat);
          cape.position.set(0, -0.44, -0.02);
          const trim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.034), trimMetalMat);
          trim.position.set(0, -0.86, -0.02);
          capePivot.add(cape, trim);
          torsoGroup.add(capePivot);
        }
        break;
      }
      case 'cyber-ronin':
      case 'cyber-netrunner': {
        // Neon spine fins + holographic collar + chest reactor core
        const holoCollar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 8, 24, Math.PI * 1.4), accentGlowMat);
        holoCollar.rotation.x = Math.PI / 2 + 0.25;
        holoCollar.rotation.z = -0.7;
        holoCollar.position.set(0, 0.44, -0.02);
        torsoGroup.add(holoCollar);
        for (const s of [-1, 1] as const) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.32, 0.14), trimMetalMat);
          fin.position.set(s * 0.09, 0.34, -0.18);
          fin.rotation.x = 0.25;
          fin.rotation.z = -s * 0.22;
          const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.28, 0.02), accentGlowMat);
          neonStrip.position.set(s * 0.09, 0.34, -0.25);
          neonStrip.rotation.x = 0.25;
          neonStrip.rotation.z = -s * 0.22;
          torsoGroup.add(fin, neonStrip);
        }
        const core = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 20), accentGlowMat);
        core.position.set(0, 0.3, 0.182);
        torsoGroup.add(core);
        break;
      }
      case 'fantasy-archmage':
      case 'fantasy-sylvan-lord': {
        // High spell-mantle + twin astrolabe back rings
        const astrolabe = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 8, 30), accentGlowMat);
        astrolabe.position.set(0, 0.44, -0.2);
        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.009, 8, 24), trimMetalMat);
        innerRing.position.set(0, 0.44, -0.2);
        innerRing.rotation.y = 0.45;
        torsoGroup.add(astrolabe, innerRing);
        break;
      }
      case 'warrior-vanguard':
      case 'warrior-valkyrie': {
        // Layered heavy shoulder pauldrons + chest cuirass + back ceremonial blade
        for (const s of [-1, 1] as const) {
          const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), trimMetalMat);
          pauldron.position.set(s * (chestWidth + 0.06), 0.43, 0);
          pauldron.rotation.z = -s * 0.38;
          torsoGroup.add(pauldron);
        }
        const cuirass = new THREE.Mesh(new THREE.BoxGeometry(chestWidth * 1.65, 0.32, 0.11), jacketMat);
        cuirass.position.set(0, 0.28, 0.12);
        const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), accentGlowMat);
        crest.position.set(0, 0.31, 0.185);
        torsoGroup.add(cuirass, crest);
        break;
      }
      case 'streetwear-apex':
      case 'streetwear-metro': {
        // High bomber tech collar + layered chrome chains + chest utility rig
        const highCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.148, 0.11, 20, 1, true), jacketMat);
        highCollar.position.set(0, 0.46, -0.01);
        const chain1 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 22), trimMetalMat);
        chain1.rotation.x = Math.PI / 2 + 0.4;
        chain1.position.set(0, 0.39, 0.08);
        const chestRig = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.055), darkTrimMat);
        chestRig.position.set(0, 0.28, 0.16);
        const rigGlow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.015), accentGlowMat);
        rigGlow.position.set(0, 0.29, 0.192);
        torsoGroup.add(highCollar, chain1, chestRig, rigGlow);
        break;
      }
      case 'space-astronaut':
      case 'space-nova-pilot': {
        // Orbital EVA dual-thruster pack + glowing pressure collar + chest telemetry HUD
        const evaPack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.15), topMat);
        evaPack.position.set(0, 0.26, -0.2);
        const evaCollar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 10, 24), trimMetalMat);
        evaCollar.rotation.x = Math.PI / 2;
        evaCollar.position.set(0, 0.44, 0);
        const chestHud = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.04), darkTrimMat);
        chestHud.position.set(0, 0.29, 0.175);
        const hudScreen = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.01), accentGlowMat);
        hudScreen.position.set(0, 0.29, 0.198);
        torsoGroup.add(evaPack, evaCollar, chestHud, hudScreen);
        for (const s of [-1, 1] as const) {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.34, 14), trimMetalMat);
          tank.position.set(s * 0.11, 0.27, -0.26);
          const ion = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 10), accentGlowMat);
          ion.rotation.x = Math.PI;
          ion.position.set(s * 0.11, 0.05, -0.26);
          torsoGroup.add(tank, ion);
        }
        break;
      }
      case 'adventure-ranger':
      case 'adventure-expedition': {
        // Expedition harness + brass compass relic + field satchel
        const harness = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.48, 0.35), jacketMat);
        harness.position.set(0, 0.24, 0);
        harness.rotation.z = -0.58;
        const compass = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 14), trimMetalMat);
        compass.rotation.x = Math.PI / 2;
        compass.position.set(-0.08, 0.32, 0.175);
        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10), accentGlowMat);
        lantern.position.set(0.18, 0.05, 0.08);
        torsoGroup.add(harness, compass, lantern);
        break;
      }
      case 'ancient-pharaoh':
      case 'ancient-templar': {
        // Golden sun-disc crown + broad gilded pectoral collar
        const pectoral = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.245, 0.14, 22), trimMetalMat);
        pectoral.position.set(0, 0.39, 0.01);
        const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 14), accentGlowMat);
        sunOrb.position.set(0, 0.45, 0.0);
        const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 20, Math.PI), trimMetalMat);
        crescent.rotation.z = Math.PI;
        crescent.position.set(0, 0.43, 0.0);
        torsoGroup.add(pectoral);
        headPivot.add(sunOrb, crescent);
        break;
      }
      case 'crystal-prism':
      case 'crystal-aegis': {
        // Refractive crystal shoulder spires + prism crown
        for (const s of [-1, 1] as const) {
          const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.125, 0), accentGlowMat);
          spire.scale.set(0.58, 1.7, 0.58);
          spire.position.set(s * (chestWidth + 0.07), 0.46, -0.02);
          spire.rotation.z = -s * 0.45;
          torsoGroup.add(spire);
        }
        const diadem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), accentGlowMat);
        diadem.scale.set(0.7, 1.4, 0.5);
        diadem.position.set(0, 0.35, 0.145);
        headPivot.add(diadem);
        break;
      }
      case 'legendary-zynora-prime':
      case 'legendary-zynora-celestial': {
        // Signature Zynora Mythic silhouette: radiant prism wings + twin celestial halos + sovereign chest star
        if (!leftWingPivot && !rightWingPivot) {
          attachPrismWings(glowHex, true);
        }
        const backHalo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.015, 10, 32), trimMetalMat);
        backHalo.position.set(0, 0.46, -0.18);
        const headHalo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 28), accentGlowMat);
        headHalo.rotation.x = Math.PI / 2 - 0.28;
        headHalo.position.set(0, 0.41, -0.04);
        const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), accentGlowMat);
        starCore.position.set(0, 0.3, 0.185);
        torsoGroup.add(backHalo, starCore);
        headPivot.add(headHalo);
        break;
      }
    }
  }

  // ============================================================================
  // EQUIPPED AURA VFX (6 DISTINCT ANIMATED 3D AURA ORBITS)
  // ============================================================================
  let auraOrbitGroup: THREE.Group | null = null;
  const auraEffect = equippedItems.auraEffect ?? 'none';
  if (auraEffect !== 'none') {
    const auraColorMap: Record<string, string> = {
      starlight: '#60A5FA',
      'cyber-pulse': '#22D3EE',
      'arcane-runes': '#A855F7',
      'crystal-shards': '#38BDF8',
      'royal-gold': '#F59E0B',
      'shadow-mist': '#7C3AED',
    };
    const auraHex = auraColorMap[auraEffect] ?? '#22D3EE';
    const auraMat = new THREE.MeshStandardMaterial({
      color: auraHex,
      emissive: auraHex,
      emissiveIntensity: 1.25,
      roughness: 0.15,
      transparent: true,
      opacity: 0.85,
    });
    auraOrbitGroup = new THREE.Group();
    auraOrbitGroup.name = 'zynora-aura-vfx';
    auraOrbitGroup.position.set(0, 0.18, 0);
    if (auraEffect === 'cyber-pulse' || auraEffect === 'arcane-runes') {
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.011, 8, 36), auraMat);
      ringA.rotation.x = Math.PI / 2 + (auraEffect === 'arcane-runes' ? 0.25 : 0);
      ringA.position.y = auraEffect === 'cyber-pulse' ? -0.9 : 0.12;
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.008, 8, 30), auraMat);
      ringB.rotation.x = Math.PI / 2 - 0.3;
      ringB.position.y = 0.22;
      auraOrbitGroup.add(ringA, ringB);
    } else {
      const count = auraEffect === 'crystal-shards' ? 6 : 8;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const geo =
          auraEffect === 'crystal-shards'
            ? new THREE.OctahedronGeometry(0.042, 0)
            : new THREE.SphereGeometry(0.025, 8, 8);
        const node = new THREE.Mesh(geo, auraMat);
        if (auraEffect === 'crystal-shards') node.scale.set(0.6, 1.9, 0.6);
        node.position.set(Math.cos(a) * 0.56, Math.sin(i * 1.3) * 0.32, Math.sin(a) * 0.56);
        auraOrbitGroup.add(node);
      }
    }
    torsoGroup.add(auraOrbitGroup);
  }

  // ============================================================================
  // ARTICULATED ARMS, WATCHES & HANDS
  // ============================================================================
  const sleeveMat =
    appearance.jacketStyle !== 'none' &&
    appearance.jacketStyle !== 'vest' &&
    appearance.jacketStyle !== 'royal-mantle'
      ? jacketMat
      : topMat;

  const isShortSleeve =
    (appearance.topStyle === 'tee' ||
      appearance.topStyle === 'top' ||
      appearance.topStyle === 'sport-jersey' ||
      appearance.topStyle === 'dress') &&
    (appearance.jacketStyle === 'none' || appearance.jacketStyle === 'vest');

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (chestWidth + 0.048), 0.39, 0);
    torsoGroup.add(shoulder);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.2, 8, 12), sleeveMat);
    upperArm.position.y = -0.12;
    shoulder.add(upperArm);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.25, 0);
    shoulder.add(forearmPivot);

    const lowerMat = isShortSleeve ? skinMat : sleeveMat;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.19, 8, 12), lowerMat);
    forearm.position.y = -0.11;
    forearmPivot.add(forearm);

    if (side === -1 && (equippedItems.accessory === 'holo-watch' || equippedItems.accessory === 'classic-watch')) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.046, 0.032, 16),
        equippedItems.accessory === 'holo-watch' ? accentGlowMat : trimMetalMat
      );
      band.position.y = -0.18;
      forearmPivot.add(band);
      if (equippedItems.accessory === 'classic-watch') {
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 14), darkTrimMat);
        dial.rotation.x = Math.PI / 2;
        dial.position.set(0, -0.18, 0.045);
        forearmPivot.add(dial);
      }
    }

    // Sculpted Hand + Equipped Gloves (bare, fingerless, leather, gauntlets, silk)
    const gloveStyle = equippedItems.gloves ?? 'none';
    const gloveMat =
      gloveStyle === 'gauntlets'
        ? trimMetalMat
        : gloveStyle === 'leather' || gloveStyle === 'fingerless'
          ? darkTrimMat
          : gloveStyle === 'silk'
            ? jacketMat
            : skinMat;

    if (gloveStyle === 'gauntlets' || gloveStyle === 'silk') {
      const bracer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.047, 0.043, gloveStyle === 'silk' ? 0.2 : 0.14, 14),
        gloveMat
      );
      bracer.position.y = -0.14;
      forearmPivot.add(bracer);
    }

    const { handGroup, fingerCurlPivot } = buildArticulatedHand(side, gloveStyle, skinMat, gloveMat);
    forearmPivot.add(handGroup);

    return { shoulder, forearmPivot, fingerCurlPivot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // ============================================================================
  // ARTICULATED LEGS & CONTOURED ANKLE-PIVOTED FOOTWEAR (Grounded cleanly at y = 0)
  // ============================================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.09, -0.06, 0);
    hipsPivot.add(hip);

    const hasFlowingLower =
      isDress ||
      appearance.topStyle === 'arcane-robe' ||
      appearance.bottomStyle === 'skirt' ||
      appearance.bottomStyle === 'pleated' ||
      appearance.bottomStyle === 'robe-hem';
    const thighRadius = hasFlowingLower ? 0.052 : 0.061;
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(thighRadius, 0.3, 10, 14), bottomMat);
    thigh.position.y = -0.18;
    hip.add(thigh);

    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.37, 0);
    hip.add(shinPivot);

    const shinMat =
      appearance.bottomStyle === 'shorts' ||
      appearance.bottomStyle === 'pleated' ||
      appearance.bottomStyle === 'skirt' ||
      isDress
        ? skinMat
        : bottomMat;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.047, 0.285, 10, 14), shinMat);
    shin.position.y = -0.175;
    shinPivot.add(shin);

    // Armored knee guard for greaves (suppressed under full dresses to prevent clipping)
    if (appearance.bottomStyle === 'greaves' && !isDress) {
      const kneePlate = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), trimMetalMat);
      kneePlate.scale.set(0.95, 1.05, 0.72);
      kneePlate.position.set(0, -0.015, 0.036);
      shinPivot.add(kneePlate);
    }

    const footPivot = buildContouredFootwear(appearance.shoeStyle, shoeMat, pearlMat, trimMetalMat);
    shinPivot.add(footPivot);

    return { hip, shinPivot, footPivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  setShadow(charScaleGroup);

  const computedEyeHeight =
    (baseHipsY + 0.06 + 0.53 + 0.168) * modelSpec.heightScale * propScale * categoryHeightMul * sliderHeight;

  const dispose = () => {
    shadowTex.dispose();
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) geos.add(mesh.geometry);
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of list) if (m) mats.add(m);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  };

  const rig: AvatarRig = {
    root,
    hipsPivot,
    torsoGroup,
    headPivot,
    mouthMesh,
    leftEye,
    rightEye,
    leftEyeGroup: face.leftEyeGroup,
    rightEyeGroup: face.rightEyeGroup,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftForearmPivot: leftArm.forearmPivot,
    rightForearmPivot: rightArm.forearmPivot,
    leftFingerCurlPivot: leftArm.fingerCurlPivot,
    rightFingerCurlPivot: rightArm.fingerCurlPivot,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftShinPivot: leftLeg.shinPivot,
    rightShinPivot: rightLeg.shinPivot,
    leftFootPivot: leftLeg.footPivot,
    rightFootPivot: rightLeg.footPivot,
    capePivot,
    skirtPivot,
    scarfTailPivot,
    hairPhysicsPivots,
    leftWingPivot,
    rightWingPivot,
    fantasyOrbitGroup,
    auraOrbitGroup,
    face,
    targetExpression: appearance.expression ?? 'neutral',
    setExpression: (expr: AvatarExpressionId) => {
      rig.targetExpression = expr;
    },
    physics: {
      hairPitch: 0,
      hairPitchVel: 0,
      hairRoll: 0,
      hairRollVel: 0,
      clothPitch: 0,
      clothPitchVel: 0,
      prevHipsY: baseHipsY,
    },
    isHoveringFantasy:
      fantasyType === 'starborn' || fantasyType === 'aether-kin' || fantasyType === 'crystal-being',
    eyeHeight: computedEyeHeight,
    shadowPlane,
    baseHipsY,
    dispose,
  };

  // Snap initial facial expression pose on first frame so thumbnails/renders start expressive immediately
  updateAvatarAnimation(rig, 'idle', 0.25, 0.5, 0);

  return rig;
}

/**
 * Smoothly blended Personal Avatar animation & realism controller:
 * - All 20 body animation states with natural breathing & postural weight-shift
 * - Ankle ground-contact pitch compensation & heel-to-toe roll
 * - 5-finger hand curl expressiveness
 * - Live smooth 11-expression facial animation, double-blink cadence, eye saccades & lip-sync
 * - Spring-damper secondary physics for hair locks, capes, skirts, and scarf tails
 */
export function updateAvatarAnimation(
  rig: AvatarRig,
  anim: AvatarAnimationId,
  elapsed: number,
  delta: number,
  turnRate = 0,
  moveSpeed?: number,
  acceleration = 0
) {
  const safeDt = Math.min(Math.max(delta, 0.001), 0.1);
  const blendRate =
    anim === 'land' || anim === 'jump' || anim === 'fall'
      ? 16.5
      : anim === 'sprint' || anim === 'climb' || anim === 'mine'
        ? 14.0
        : 12.0;
  const k = 1 - Math.exp(-blendRate * safeDt);
  const faceK = 1 - Math.exp(-12.5 * safeDt);
  const lerp = THREE.MathUtils.lerp;

  const hasLiveSpeed = typeof moveSpeed === 'number' && Number.isFinite(moveSpeed);
  const liveSpeed = hasLiveSpeed ? Math.max(0, moveSpeed) : -1;
  const accelLean = THREE.MathUtils.clamp((Number.isFinite(acceleration) ? acceleration : 0) * 0.012, -0.14, 0.16);

  let hipsY = rig.baseHipsY;
  let hipsRotX = 0;
  let torsoRotX = 0;
  let torsoRotY = 0;
  let torsoRotZ = 0;
  let headRotX = 0;
  let headRotY = 0;
  let headRotZ = 0;

  let lArmX = 0;
  let lArmZ = 0.09;
  let rArmX = 0;
  let rArmZ = -0.09;
  let lForeX = -0.1;
  let rForeX = -0.1;

  let lLegX = 0;
  let rLegX = 0;
  let lShinX = 0;
  let rShinX = 0;
  let lFootOffset = 0;
  let rFootOffset = 0;
  let lFingerCurl = -0.16;
  let rFingerCurl = -0.16;
  let forwardAirflow = 0;

  // Banking & head lead into turns during locomotion
  const turnBank = THREE.MathUtils.clamp(-turnRate * 0.068, -0.18, 0.18);
  const headLead = THREE.MathUtils.clamp(turnRate * 0.11, -0.34, 0.34);

  switch (anim) {
    case 'idle': {
      // Natural breathing rhythm + subtle weight shift
      const breath = Math.sin(elapsed * 1.9);
      const sway = Math.sin(elapsed * 0.72);
      hipsY = rig.baseHipsY + breath * 0.009;
      torsoRotZ = sway * 0.016;
      torsoRotX = breath * 0.012;
      headRotY = Math.sin(elapsed * 0.58) * 0.11 + headLead * 0.6;
      headRotX = Math.sin(elapsed * 1.05) * 0.028;
      headRotZ = -sway * 0.018;
      lArmZ = 0.09 + breath * 0.018;
      rArmZ = -0.09 - breath * 0.018;
      lForeX = -0.14;
      rForeX = -0.14;
      lFingerCurl = -0.22;
      rFingerCurl = -0.22;
      break;
    }
    case 'walk': {
      const speedFactor = hasLiveSpeed ? THREE.MathUtils.clamp(liveSpeed / 5.4, 0.45, 1.32) : 1.0;
      const t = elapsed * (6.6 * THREE.MathUtils.lerp(0.78, 1.15, (speedFactor - 0.45) / 0.87));
      const s = Math.sin(t);
      const c = Math.cos(t);
      const stride = THREE.MathUtils.clamp(0.65 + speedFactor * 0.35, 0.55, 1.18);
      hipsY = rig.baseHipsY + Math.abs(c) * 0.036 * stride;
      torsoRotY = s * 0.09 * stride;
      torsoRotX = 0.055 * stride + accelLean * 0.65;
      torsoRotZ = turnBank * 0.65;
      headRotY = -s * 0.05 + headLead;
      lLegX = s * 0.56 * stride;
      rLegX = -s * 0.56 * stride;
      lShinX = Math.max(0.04, (-s * 0.68 + Math.max(0, c) * 0.14) * stride);
      rShinX = Math.max(0.04, (s * 0.68 + Math.max(0, -c) * 0.14) * stride);
      // Heel-strike / toe-off roll
      lFootOffset = c * 0.14 * stride;
      rFootOffset = -c * 0.14 * stride;
      lArmX = -s * 0.48 * stride;
      rArmX = s * 0.48 * stride;
      lForeX = -0.28 - Math.max(0, s) * 0.18 * stride;
      rForeX = -0.28 - Math.max(0, -s) * 0.18 * stride;
      lFingerCurl = -0.32;
      rFingerCurl = -0.32;
      forwardAirflow = 0.22 * speedFactor;
      break;
    }
    case 'run': {
      const speedFactor = hasLiveSpeed ? THREE.MathUtils.clamp(liveSpeed / 8.2, 0.68, 1.25) : 1.0;
      const t = elapsed * (10.6 * THREE.MathUtils.lerp(0.86, 1.12, (speedFactor - 0.68) / 0.57));
      const s = Math.sin(t);
      const c = Math.cos(t);
      const stride = THREE.MathUtils.clamp(0.75 + speedFactor * 0.25, 0.72, 1.12);
      hipsY = rig.baseHipsY + Math.abs(c) * 0.08 * stride;
      torsoRotX = 0.2 * stride + accelLean * 0.85;
      torsoRotY = s * 0.15 * stride;
      torsoRotZ = turnBank;
      headRotX = -0.09;
      headRotY = headLead;
      lLegX = s * 0.94 * stride;
      rLegX = -s * 0.94 * stride;
      lShinX = Math.max(0.16, -s * 1.15 * stride);
      rShinX = Math.max(0.16, s * 1.15 * stride);
      lFootOffset = c * 0.22 * stride;
      rFootOffset = -c * 0.22 * stride;
      lArmX = -s * 0.88 * stride;
      rArmX = s * 0.88 * stride;
      lForeX = -1.0;
      rForeX = -1.0;
      lFingerCurl = -0.76;
      rFingerCurl = -0.76;
      forwardAirflow = 0.52 * speedFactor;
      break;
    }
    case 'jump': {
      // Crisp athletic upward launch pose (no oscillating midair bob)
      const poise = Math.sin(elapsed * 3.1) * 0.04;
      hipsY = rig.baseHipsY + 0.08;
      torsoRotX = -0.08;
      torsoRotZ = turnBank * 0.5;
      headRotX = -0.06;
      headRotY = headLead * 0.55;
      lArmZ = 0.82 + poise;
      rArmZ = -0.82 - poise;
      lArmX = -0.78;
      rArmX = -0.42;
      lForeX = -0.62;
      rForeX = -0.52;
      lLegX = -0.58;
      rLegX = 0.24;
      lShinX = 0.98;
      rShinX = 0.32;
      lFootOffset = 0.24;
      rFootOffset = 0.28;
      lFingerCurl = -0.22;
      rFingerCurl = -0.22;
      forwardAirflow = 0.42;
      break;
    }
    case 'fall': {
      // Airborne descent pose with stabilizing arms, braced knees & upward wind flow
      const flutter = Math.sin(elapsed * 7.4) * 0.07;
      hipsY = rig.baseHipsY + 0.04;
      torsoRotX = 0.1;
      torsoRotZ = turnBank * 0.7;
      headRotX = 0.14;
      headRotY = headLead * 0.45;
      lArmZ = 1.32 + flutter;
      rArmZ = -1.32 - flutter;
      lArmX = -0.45 - flutter * 0.5;
      rArmX = -0.45 + flutter * 0.5;
      lForeX = -0.42;
      rForeX = -0.42;
      lLegX = -0.32 + flutter * 0.35;
      rLegX = -0.18 - flutter * 0.35;
      lShinX = 0.68;
      rShinX = 0.56;
      lFootOffset = 0.18;
      rFootOffset = 0.18;
      lFingerCurl = -0.06;
      rFingerCurl = -0.06;
      forwardAirflow = 0.68;
      break;
    }
    case 'land': {
      hipsY = rig.baseHipsY - 0.14;
      torsoRotX = 0.22;
      headRotX = -0.12;
      lLegX = -0.58;
      rLegX = -0.58;
      lShinX = 0.95;
      rShinX = 0.95;
      lArmZ = 0.48;
      rArmZ = -0.48;
      lArmX = 0.28;
      rArmX = 0.28;
      lForeX = -0.45;
      rForeX = -0.45;
      lFingerCurl = -0.4;
      rFingerCurl = -0.4;
      break;
    }
    case 'climb': {
      // Steep slope / rock-face scramble with alternating arm reach & high knee drive
      const climbMove = hasLiveSpeed ? THREE.MathUtils.clamp(liveSpeed / 3.4, 0, 1.25) : 1.0;
      const t = elapsed * 8.2;
      const s = Math.sin(t) * climbMove;
      const c = Math.cos(t) * climbMove;
      hipsY = rig.baseHipsY - 0.1 + Math.abs(c) * 0.045;
      torsoRotX = 0.36;
      torsoRotY = s * 0.16;
      torsoRotZ = turnBank * 0.55;
      headRotX = -0.26;
      headRotY = headLead * 0.5;
      lLegX = -0.46 + s * 0.62;
      rLegX = -0.46 - s * 0.62;
      lShinX = Math.max(0.28, 0.88 - s * 0.45);
      rShinX = Math.max(0.28, 0.88 + s * 0.45);
      lArmX = -1.18 - s * 0.58;
      rArmX = -1.18 + s * 0.58;
      lArmZ = 0.28;
      rArmZ = -0.28;
      lForeX = -0.78 + Math.max(0, s) * 0.25;
      rForeX = -0.78 + Math.max(0, -s) * 0.25;
      lFingerCurl = -0.68;
      rFingerCurl = -0.68;
      forwardAirflow = 0.28 * climbMove;
      break;
    }
    case 'turn-left':
    case 'turn-right':
    case 'turn': {
      const dir = anim === 'turn-left' ? 1 : anim === 'turn-right' ? -1 : Math.sign(Math.sin(elapsed * 2.2)) || 1;
      const step = Math.sin(elapsed * 7.5);
      hipsY = rig.baseHipsY + Math.abs(step) * 0.022;
      torsoRotY = dir * 0.32;
      torsoRotZ = -dir * 0.05;
      headRotY = dir * 0.36;
      lLegX = step * 0.28;
      rLegX = -step * 0.28;
      lShinX = Math.max(0.05, -step * 0.38);
      rShinX = Math.max(0.05, step * 0.38);
      lArmZ = 0.22;
      rArmZ = -0.22;
      lArmX = -step * 0.22;
      rArmX = step * 0.22;
      forwardAirflow = 0.14;
      break;
    }
    case 'interact': {
      hipsY = rig.baseHipsY - 0.02;
      torsoRotX = 0.14;
      torsoRotY = -0.18;
      headRotX = 0.08;
      headRotY = 0.12;
      rArmX = -1.15;
      rArmZ = -0.15;
      rForeX = -0.35;
      lArmX = 0.14;
      lArmZ = 0.16;
      lForeX = -0.22;
      rFingerCurl = -0.05;
      break;
    }
    case 'wave': {
      hipsY = rig.baseHipsY + Math.sin(elapsed * 2.4) * 0.014;
      torsoRotZ = 0.06;
      headRotZ = -0.08;
      headRotY = -0.1;
      rArmZ = -2.45 + Math.sin(elapsed * 8.5) * 0.25;
      rArmX = -0.25;
      rForeX = -0.45;
      lArmZ = 0.14;
      rFingerCurl = 0.06;
      break;
    }
    case 'greet': {
      const bow = (Math.sin(elapsed * 2.6) + 1) * 0.5;
      hipsY = rig.baseHipsY - bow * 0.04;
      torsoRotX = 0.14 + bow * 0.26;
      headRotX = 0.12 + bow * 0.16;
      rArmX = -0.65 - bow * 0.25;
      rArmZ = -0.35;
      rForeX = -0.95;
      lArmZ = 0.22;
      lArmX = 0.18;
      rFingerCurl = -0.08;
      break;
    }
    case 'happy':
    case 'celebrate': {
      const bounce = Math.abs(Math.sin(elapsed * 6.8));
      hipsY = rig.baseHipsY + bounce * 0.18;
      headRotX = -0.1;
      headRotZ = Math.sin(elapsed * 6.8) * 0.12;
      torsoRotY = anim === 'celebrate' ? Math.sin(elapsed * 3.4) * 0.35 : 0;
      lArmZ = 2.55 + Math.sin(elapsed * 6.8) * 0.22;
      rArmZ = -2.55 - Math.sin(elapsed * 6.8) * 0.22;
      lForeX = -0.25;
      rForeX = -0.25;
      lLegX = -bounce * 0.18;
      rLegX = -bounce * 0.18;
      lShinX = bounce * 0.34;
      rShinX = bounce * 0.34;
      lFingerCurl = 0.05;
      rFingerCurl = 0.05;
      break;
    }
    case 'crouch': {
      // Stationary stealth crouch when speed ≈ 0; smooth crouched sneak stride when moving
      const moveWeight = hasLiveSpeed ? THREE.MathUtils.clamp(liveSpeed / 2.6, 0, 1.1) : 0.65;
      const t = elapsed * 5.6;
      const s = Math.sin(t) * 0.38 * moveWeight;
      const breath = Math.sin(elapsed * 2.1) * 0.008;
      hipsY = rig.baseHipsY - 0.31 + Math.abs(Math.cos(t)) * 0.022 * moveWeight + breath;
      torsoRotX = 0.32 + moveWeight * 0.04;
      torsoRotY = s * 0.16;
      torsoRotZ = turnBank * 0.5;
      headRotX = -0.24;
      headRotY = headLead * 0.6;
      lLegX = -0.78 + s;
      rLegX = -0.78 - s;
      lShinX = 1.24 + Math.max(0, -s) * 0.22;
      rShinX = 1.24 + Math.max(0, s) * 0.22;
      lArmX = 0.2 - s * 0.72;
      rArmX = 0.2 + s * 0.72;
      lArmZ = 0.22;
      rArmZ = -0.22;
      lForeX = -0.78;
      rForeX = -0.78;
      lFingerCurl = -0.35;
      rFingerCurl = -0.35;
      forwardAirflow = 0.12 * moveWeight;
      break;
    }
    case 'float':
    case 'swim':
    case 'dive': {
      const isDiving = anim === 'dive';
      const swimMove = hasLiveSpeed ? THREE.MathUtils.clamp(liveSpeed / 3.8, 0, 1.25) : 1.0;
      const isTreading = anim === 'float' || (!isDiving && hasLiveSpeed && liveSpeed < 0.35);

      if (isTreading) {
        // Calm upright water-treading / floating pose when stationary in water
        const bob = Math.sin(elapsed * 2.4);
        const scull = Math.sin(elapsed * 3.2);
        const kick = Math.sin(elapsed * 4.0);
        hipsY = rig.baseHipsY - 0.05 + bob * 0.036;
        hipsRotX = 0.16;
        torsoRotX = 0.07;
        torsoRotZ = turnBank * 0.45;
        headRotX = -0.12;
        headRotY = headLead * 0.55;
        lArmX = -0.36 + scull * 0.24;
        rArmX = -0.36 - scull * 0.24;
        lArmZ = 0.66 + Math.cos(elapsed * 3.2) * 0.24;
        rArmZ = -0.66 - Math.cos(elapsed * 3.2) * 0.24;
        lForeX = -0.58;
        rForeX = -0.58;
        lLegX = -0.22 + kick * 0.26;
        rLegX = -0.22 - kick * 0.26;
        lShinX = 0.52 + Math.max(0, -kick) * 0.24;
        rShinX = 0.52 + Math.max(0, kick) * 0.24;
        lFootOffset = 0.34;
        rFootOffset = 0.34;
        lFingerCurl = -0.1;
        rFingerCurl = -0.1;
        forwardAirflow = 0.12;
      } else {
        const strokeRate = (isDiving ? 5.8 : 4.9) * THREE.MathUtils.lerp(0.75, 1.18, Math.min(1, swimMove));
        const stroke = elapsed * strokeRate;
        const s = Math.sin(stroke);
        const c = Math.cos(stroke);
        const strokeAmp = THREE.MathUtils.clamp(0.45 + swimMove * 0.55, 0.45, 1.12);
        // Horizontal streamlined swim body pitch (tilted deeper when diving)
        hipsY = rig.baseHipsY - (isDiving ? 0.16 : 0.08) + Math.sin(elapsed * 2.6) * 0.032;
        hipsRotX = isDiving ? 1.24 : THREE.MathUtils.lerp(0.45, 0.96, Math.min(1, swimMove + 0.2));
        torsoRotX = 0.12;
        torsoRotY = s * 0.18 * strokeAmp;
        torsoRotZ = turnBank * 1.1;
        headRotX = isDiving ? -0.52 : -0.74;
        headRotY = headLead * 0.55;
        // Rhythmic freestyle/breaststroke arm sweeps
        lArmX = -1.62 + s * 0.82 * strokeAmp;
        rArmX = -1.62 - s * 0.82 * strokeAmp;
        lArmZ = 0.38 + Math.max(0, c) * 0.35 * strokeAmp;
        rArmZ = -0.38 - Math.max(0, -c) * 0.35 * strokeAmp;
        lForeX = -0.52 - Math.max(0, s) * 0.52 * strokeAmp;
        rForeX = -0.52 - Math.max(0, -s) * 0.52 * strokeAmp;
        // Flutter kick legs
        const kick = Math.sin(elapsed * 8.4) * strokeAmp;
        lLegX = 0.16 + kick * 0.34;
        rLegX = 0.16 - kick * 0.34;
        lShinX = Math.max(0.08, 0.28 - kick * 0.28);
        rShinX = Math.max(0.08, 0.28 + kick * 0.28);
        lFootOffset = 0.45;
        rFootOffset = 0.45;
        lFingerCurl = -0.08;
        rFingerCurl = -0.08;
        forwardAirflow = 0.48 * strokeAmp;
      }
      break;
    }
    case 'ride': {
      // Athletic seated mount/vehicle riding pose with subtle gallop/road bounce & rein/wheel grip
      const rideSpeed = hasLiveSpeed ? THREE.MathUtils.clamp(liveSpeed / 12, 0, 1.3) : 0.5;
      const bounce = Math.sin(elapsed * (6.5 + rideSpeed * 6.5)) * (0.015 + rideSpeed * 0.045);
      hipsY = rig.baseHipsY - 0.3 + bounce;
      torsoRotX = 0.12 + rideSpeed * 0.16;
      torsoRotZ = turnBank * 0.85;
      headRotX = -0.08 - rideSpeed * 0.08;
      headRotY = headLead * 0.8;
      lLegX = -1.15;
      rLegX = -1.15;
      lShinX = 1.05;
      rShinX = 1.05;
      lArmX = -0.82 - rideSpeed * 0.12;
      rArmX = -0.82 - rideSpeed * 0.12;
      lArmZ = 0.22;
      rArmZ = -0.22;
      lForeX = -0.62;
      rForeX = -0.62;
      lFingerCurl = -0.78;
      rFingerCurl = -0.78;
      forwardAirflow = 0.25 + rideSpeed * 0.65;
      break;
    }
    case 'mine': {
      // Dynamic overhead mining/chopping/attack swing
      const swing = Math.sin(elapsed * 11.5);
      const power = Math.max(0, swing);
      hipsY = rig.baseHipsY - 0.05 + power * 0.04;
      torsoRotX = 0.12 + (1 - power) * 0.22;
      torsoRotY = -0.24 + swing * 0.34;
      headRotX = 0.08;
      rArmX = -1.85 + (1 - power) * 1.45;
      rArmZ = -0.18;
      rForeX = -0.45 - power * 0.35;
      lArmX = -1.25 + (1 - power) * 0.9;
      lArmZ = 0.28;
      lForeX = -0.58;
      lLegX = -0.24;
      rLegX = 0.22;
      lShinX = 0.36;
      rShinX = 0.28;
      lFingerCurl = -0.88;
      rFingerCurl = -0.88;
      break;
    }
    case 'gather': {
      const reach = (Math.sin(elapsed * 6.2) + 1) * 0.5;
      hipsY = rig.baseHipsY - 0.22 - reach * 0.08;
      torsoRotX = 0.44 + reach * 0.14;
      headRotX = 0.22;
      lLegX = -0.58;
      rLegX = -0.42;
      lShinX = 0.92;
      rShinX = 0.78;
      rArmX = -0.95 - reach * 0.38;
      lArmX = -0.72 - reach * 0.24;
      rForeX = -0.45;
      lForeX = -0.45;
      rFingerCurl = -0.35 - reach * 0.45;
      break;
    }
    case 'build': {
      const tap = Math.sin(elapsed * 9.8);
      hipsY = rig.baseHipsY - 0.04;
      torsoRotX = 0.16;
      torsoRotY = -0.14 + tap * 0.12;
      rArmX = -1.1 + tap * 0.55;
      rArmZ = -0.15;
      rForeX = -0.82 + tap * 0.28;
      lArmX = -0.78;
      lArmZ = 0.22;
      lForeX = -0.74;
      rFingerCurl = -0.82;
      lFingerCurl = -0.55;
      break;
    }
    case 'farm': {
      const sow = Math.sin(elapsed * 7.2);
      hipsY = rig.baseHipsY - 0.12;
      torsoRotX = 0.28;
      torsoRotY = sow * 0.28;
      rArmX = -0.88 + sow * 0.36;
      rArmZ = -0.35 + sow * 0.25;
      rForeX = -0.42;
      lArmX = -0.68;
      lArmZ = 0.24;
      lForeX = -0.76;
      lLegX = -0.25;
      rLegX = 0.22;
      lShinX = 0.35;
      rShinX = 0.25;
      break;
    }
    case 'sleep': {
      const breath = Math.sin(elapsed * 1.1);
      hipsY = rig.baseHipsY - 0.36 + breath * 0.01;
      torsoRotX = 0.22 + breath * 0.02;
      headRotX = 0.32;
      headRotZ = 0.18;
      lLegX = -1.38;
      rLegX = -1.38;
      lShinX = 1.42;
      rShinX = 1.42;
      lArmX = -0.36;
      rArmX = -0.36;
      lForeX = -0.78;
      rForeX = -0.78;
      break;
    }
    case 'sit': {
      hipsY = rig.baseHipsY - 0.34;
      torsoRotX = -0.06;
      lLegX = -1.35;
      rLegX = -1.35;
      lShinX = 1.35;
      rShinX = 1.35;
      lArmX = -0.45;
      rArmX = -0.45;
      lForeX = -0.45;
      rForeX = -0.45;
      headRotY = Math.sin(elapsed * 0.9) * 0.12;
      break;
    }
    case 'dance': {
      const beat = elapsed * 7.2;
      const sway = Math.sin(beat);
      hipsY = rig.baseHipsY + Math.abs(Math.sin(beat)) * 0.08;
      torsoRotZ = sway * 0.16;
      torsoRotY = Math.cos(beat * 0.5) * 0.28;
      headRotZ = -sway * 0.14;
      lArmZ = 1.4 + sway * 0.75;
      rArmZ = -1.4 + sway * 0.75;
      lArmX = Math.cos(beat) * 0.55;
      rArmX = -Math.cos(beat) * 0.55;
      lForeX = -0.7;
      rForeX = -0.7;
      lLegX = sway * 0.25;
      rLegX = -sway * 0.25;
      lShinX = Math.max(0, -sway * 0.45);
      rShinX = Math.max(0, sway * 0.45);
      lFingerCurl = -0.1;
      rFingerCurl = -0.1;
      break;
    }
    case 'talk': {
      hipsY = rig.baseHipsY + Math.sin(elapsed * 2.6) * 0.014;
      headRotY = Math.sin(elapsed * 2.2) * 0.12;
      headRotX = Math.sin(elapsed * 3.8) * 0.05;
      lArmX = -0.55 + Math.sin(elapsed * 4.2) * 0.18;
      rArmX = -0.62 + Math.cos(elapsed * 4.7) * 0.2;
      lArmZ = 0.25;
      rArmZ = -0.25;
      lForeX = -0.95 + Math.sin(elapsed * 5.0) * 0.25;
      rForeX = -0.95 + Math.cos(elapsed * 5.4) * 0.25;
      lFingerCurl = -0.05;
      rFingerCurl = -0.05;
      break;
    }
    case 'stand': {
      hipsY = rig.baseHipsY + Math.sin(elapsed * 1.8) * 0.008;
      torsoRotX = -0.04;
      torsoRotY = 0.08;
      headRotY = -0.08 + Math.sin(elapsed * 0.8) * 0.04;
      lArmZ = 0.2;
      rArmZ = -0.2;
      lArmX = 0.08;
      rArmX = -0.14;
      lForeX = -0.32;
      rForeX = -0.38;
      lLegX = -0.08;
      rLegX = 0.08;
      break;
    }
    case 'sprint': {
      const speedFactor = hasLiveSpeed ? THREE.MathUtils.clamp(liveSpeed / 11.2, 0.78, 1.2) : 1.0;
      const t = elapsed * (14.0 * THREE.MathUtils.lerp(0.9, 1.1, (speedFactor - 0.78) / 0.42));
      const s = Math.sin(t);
      const c = Math.cos(t);
      const stride = THREE.MathUtils.clamp(0.84 + speedFactor * 0.18, 0.82, 1.08);
      hipsY = rig.baseHipsY + Math.abs(c) * 0.1 * stride;
      torsoRotX = 0.33 * stride + accelLean;
      torsoRotY = s * 0.2 * stride;
      torsoRotZ = turnBank * 1.18;
      headRotX = -0.16;
      headRotY = headLead;
      lLegX = s * 1.16 * stride;
      rLegX = -s * 1.16 * stride;
      lShinX = Math.max(0.22, -s * 1.36 * stride);
      rShinX = Math.max(0.22, s * 1.36 * stride);
      lFootOffset = c * 0.26 * stride;
      rFootOffset = -c * 0.26 * stride;
      lArmX = -s * 1.14 * stride;
      rArmX = s * 1.14 * stride;
      lForeX = -1.28;
      rForeX = -1.28;
      lFingerCurl = -0.92;
      rFingerCurl = -0.92;
      forwardAirflow = 0.74 * speedFactor;
      break;
    }
    case 'look-around': {
      const scan = Math.sin(elapsed * 1.35);
      hipsY = rig.baseHipsY + Math.sin(elapsed * 2.1) * 0.01;
      torsoRotY = scan * 0.24;
      headRotY = scan * 0.56;
      headRotX = Math.sin(elapsed * 2.1) * 0.1;
      lArmZ = 0.14;
      rArmZ = -0.14;
      rArmX = -0.32;
      rForeX = -0.6;
      break;
    }
    case 'fantasy-cast': {
      const pulse = Math.sin(elapsed * 6.4);
      hipsY = rig.baseHipsY + 0.06 + Math.sin(elapsed * 3.2) * 0.028;
      torsoRotX = -0.08;
      headRotX = -0.06;
      lArmX = -1.35 + pulse * 0.14;
      rArmX = -1.35 - pulse * 0.14;
      lArmZ = 0.55;
      rArmZ = -0.55;
      lForeX = -0.45;
      rForeX = -0.45;
      lLegX = -0.14;
      rLegX = 0.18;
      lFingerCurl = 0.12;
      rFingerCurl = 0.12;
      forwardAirflow = 0.28;
      break;
    }
    case 'fantasy-levitate': {
      hipsY = rig.baseHipsY + 0.26 + Math.sin(elapsed * 2.6) * 0.07;
      torsoRotX = -0.12;
      headRotX = -0.05;
      headRotY = Math.sin(elapsed * 0.9) * 0.14;
      lArmZ = 0.72 + Math.sin(elapsed * 2.6) * 0.12;
      rArmZ = -0.72 - Math.sin(elapsed * 2.6) * 0.12;
      lArmX = -0.25;
      rArmX = -0.25;
      lForeX = -0.35;
      rForeX = -0.35;
      lLegX = -0.22;
      rLegX = 0.16;
      lShinX = 0.55;
      rShinX = 0.35;
      lFootOffset = 0.28;
      rFootOffset = 0.26;
      lFingerCurl = 0.04;
      rFingerCurl = 0.04;
      forwardAirflow = 0.3;
      break;
    }
  }

  // Body transforms + subtle breathing chest expansion
  const breathExpand = 1.0 + Math.sin(elapsed * 1.9) * 0.009;
  rig.torsoGroup.scale.set(breathExpand, 1.0, breathExpand);

  rig.hipsPivot.position.y = lerp(rig.hipsPivot.position.y, hipsY, k);
  rig.hipsPivot.rotation.x = lerp(rig.hipsPivot.rotation.x, hipsRotX, k);
  rig.torsoGroup.rotation.x = lerp(rig.torsoGroup.rotation.x, torsoRotX, k);
  rig.torsoGroup.rotation.y = lerp(rig.torsoGroup.rotation.y, torsoRotY, k);
  rig.torsoGroup.rotation.z = lerp(rig.torsoGroup.rotation.z, torsoRotZ, k);

  rig.headPivot.rotation.x = lerp(rig.headPivot.rotation.x, headRotX, k);
  rig.headPivot.rotation.y = lerp(rig.headPivot.rotation.y, headRotY, k);
  rig.headPivot.rotation.z = lerp(rig.headPivot.rotation.z, headRotZ, k);

  rig.leftArmPivot.rotation.x = lerp(rig.leftArmPivot.rotation.x, lArmX, k);
  rig.leftArmPivot.rotation.z = lerp(rig.leftArmPivot.rotation.z, lArmZ, k);
  rig.rightArmPivot.rotation.x = lerp(rig.rightArmPivot.rotation.x, rArmX, k);
  rig.rightArmPivot.rotation.z = lerp(rig.rightArmPivot.rotation.z, rArmZ, k);
  rig.leftForearmPivot.rotation.x = lerp(rig.leftForearmPivot.rotation.x, lForeX, k);
  rig.rightForearmPivot.rotation.x = lerp(rig.rightForearmPivot.rotation.x, rForeX, k);
  rig.leftFingerCurlPivot.rotation.x = lerp(rig.leftFingerCurlPivot.rotation.x, lFingerCurl, k);
  rig.rightFingerCurlPivot.rotation.x = lerp(rig.rightFingerCurlPivot.rotation.x, rFingerCurl, k);

  rig.leftLegPivot.rotation.x = lerp(rig.leftLegPivot.rotation.x, lLegX, k);
  rig.rightLegPivot.rotation.x = lerp(rig.rightLegPivot.rotation.x, rLegX, k);
  rig.leftShinPivot.rotation.x = lerp(rig.leftShinPivot.rotation.x, lShinX, k);
  rig.rightShinPivot.rotation.x = lerp(rig.rightShinPivot.rotation.x, rShinX, k);

  // Ground-contact ankle compensation so feet stay level and roll heel-to-toe naturally
  const targetLFootX = THREE.MathUtils.clamp(-(rig.leftLegPivot.rotation.x + rig.leftShinPivot.rotation.x) * 0.78 + lFootOffset, -0.58, 0.58);
  const targetRFootX = THREE.MathUtils.clamp(-(rig.rightLegPivot.rotation.x + rig.rightShinPivot.rotation.x) * 0.78 + rFootOffset, -0.58, 0.58);
  rig.leftFootPivot.rotation.x = lerp(rig.leftFootPivot.rotation.x, targetLFootX, k);
  rig.rightFootPivot.rotation.x = lerp(rig.rightFootPivot.rotation.x, targetRFootX, k);

  if (rig.isHoveringFantasy && anim !== 'sit' && anim !== 'fantasy-levitate') {
    const hoverLift = 0.14 + Math.sin(elapsed * 2.8) * 0.045;
    rig.hipsPivot.position.y = lerp(rig.hipsPivot.position.y, hipsY + hoverLift, k);
  }

  // ============================================================================
  // LIVE FACIAL EXPRESSIONS (11 MODES), BLINKING, EYE SACCADES & SYLLABLE LIP-SYNC
  // ============================================================================
  const effectiveExpr: AvatarExpressionId =
    anim === 'talk'
      ? 'speaking'
      : rig.targetExpression;
  const target = EXPRESSION_TARGETS[effectiveExpr] ?? EXPRESSION_TARGETS.neutral;
  const f = rig.face;

  // Naturalistic double-blink cadence (~every 4.1s, occasional soft second blink)
  const blinkPhase = elapsed % 4.15;
  let blinkAmt = 0;
  if (blinkPhase > 3.98) {
    blinkAmt = Math.sin(((blinkPhase - 3.98) / 0.17) * Math.PI);
  } else if (elapsed % 12.45 > 11.9 && elapsed % 12.45 < 12.06) {
    blinkAmt = Math.sin((((elapsed % 12.45) - 11.9) / 0.16) * Math.PI);
  }

  // Independent sculpted Upper & Lower Eyelid articulation
  const upperLTarget = -0.58 + THREE.MathUtils.clamp(target.upperLidL + blinkAmt * 0.92, -0.4, 1.0) * 0.64;
  const upperRTarget = -0.58 + THREE.MathUtils.clamp(target.upperLidR + blinkAmt * 0.92, -0.4, 1.0) * 0.64;
  const lowerLTarget = 0.56 - THREE.MathUtils.clamp(target.lowerLidL + blinkAmt * 0.18, -0.2, 0.7) * 0.36;
  const lowerRTarget = 0.56 - THREE.MathUtils.clamp(target.lowerLidR + blinkAmt * 0.18, -0.2, 0.7) * 0.36;

  f.leftUpperLid.rotation.x = lerp(f.leftUpperLid.rotation.x, upperLTarget, Math.min(1, safeDt * 24));
  f.rightUpperLid.rotation.x = lerp(f.rightUpperLid.rotation.x, upperRTarget, Math.min(1, safeDt * 24));
  f.leftLowerLid.rotation.x = lerp(f.leftLowerLid.rotation.x, lowerLTarget, faceK);
  f.rightLowerLid.rotation.x = lerp(f.rightLowerLid.rotation.x, lowerRTarget, faceK);

  // Subtle organic eye gaze + micro-saccades (tracking turns or scanning thoughtfully)
  const saccadeStep = Math.floor(elapsed * 0.55);
  const saccadeX = Math.sin(saccadeStep * 2.17) * 0.085 + THREE.MathUtils.clamp(turnRate * 0.08, -0.18, 0.18);
  const saccadeY = Math.cos(saccadeStep * 1.43) * 0.045;
  const gazeX = anim === 'look-around' ? Math.sin(elapsed * 1.35) * 0.18 : saccadeX;
  const gazeY = anim === 'look-around' ? Math.cos(elapsed * 1.8) * 0.07 : saccadeY;
  f.leftEyeBallPivot.rotation.y = lerp(f.leftEyeBallPivot.rotation.y, gazeX, Math.min(1, safeDt * 16));
  f.rightEyeBallPivot.rotation.y = lerp(f.rightEyeBallPivot.rotation.y, gazeX, Math.min(1, safeDt * 16));
  f.leftEyeBallPivot.rotation.x = lerp(f.leftEyeBallPivot.rotation.x, gazeY, Math.min(1, safeDt * 16));
  f.rightEyeBallPivot.rotation.x = lerp(f.rightEyeBallPivot.rotation.x, gazeY, Math.min(1, safeDt * 16));

  // Eyebrow lift & emotional arch/furrow
  const talkBrowPulse = effectiveExpr === 'speaking' ? Math.sin(elapsed * 5.2) * 0.0025 : 0;
  f.leftBrowPivot.position.y = lerp(f.leftBrowPivot.position.y, f.baseLeftBrowY + target.browYL + talkBrowPulse, faceK);
  f.rightBrowPivot.position.y = lerp(f.rightBrowPivot.position.y, f.baseRightBrowY + target.browYR + talkBrowPulse, faceK);
  f.leftBrowPivot.rotation.z = lerp(f.leftBrowPivot.rotation.z, f.baseLeftBrowRotZ - target.browTiltL, faceK);
  f.rightBrowPivot.rotation.z = lerp(f.rightBrowPivot.rotation.z, f.baseRightBrowRotZ + target.browTiltR, faceK);

  // Mouth opening, Cupid's bow corner lift/frown, and natural speaking syllable modulation
  const speechSyllable =
    effectiveExpr === 'speaking'
      ? Math.max(0, Math.sin(elapsed * 13.5) * 0.5 + Math.sin(elapsed * 7.8) * 0.35 + 0.35)
      : 0;
  const mouthOpen =
    effectiveExpr === 'speaking'
      ? THREE.MathUtils.clamp(speechSyllable * 0.65, 0.04, 0.72)
      : target.mouthOpen;

  f.mouthPivot.scale.x = lerp(f.mouthPivot.scale.x, target.mouthWidth, faceK);
  f.upperLipGroup.position.y = lerp(f.upperLipGroup.position.y, target.upperLipLift + mouthOpen * 0.002, faceK);
  f.lowerLipGroup.position.y = lerp(f.lowerLipGroup.position.y, -mouthOpen * 0.015, Math.min(1, safeDt * 20));
  f.leftMouthCorner.position.y = lerp(f.leftMouthCorner.position.y, target.cornerLiftL, faceK);
  f.rightMouthCorner.position.y = lerp(f.rightMouthCorner.position.y, target.cornerLiftR, faceK);
  f.upperLipGroup.rotation.z = lerp(f.upperLipGroup.rotation.z, (target.cornerLiftR - target.cornerLiftL) * 4.5, faceK);

  // Reveal oral cavity & ivory teeth strip smoothly on open smiles/speaking/surprised
  const cavityOpen = THREE.MathUtils.clamp(mouthOpen * 1.45, 0.05, 1.0);
  f.mouthCavity.scale.y = lerp(f.mouthCavity.scale.y, cavityOpen * 0.52, Math.min(1, safeDt * 20));
  f.mouthCavity.position.y = lerp(f.mouthCavity.position.y, -mouthOpen * 0.006, Math.min(1, safeDt * 20));
  f.mouthCavity.visible = mouthOpen > 0.06;
  f.teethStrip.visible = mouthOpen > 0.1 && target.teethReveal > 0.15;

  // ============================================================================
  // SPRING-DAMPER SECONDARY PHYSICS (HAIR LOCKS, CAPE, SKIRT & SCARF TAIL)
  // ============================================================================
  const phys = rig.physics;
  const hipsVelY = (rig.hipsPivot.position.y - phys.prevHipsY) / safeDt;
  phys.prevHipsY = rig.hipsPivot.position.y;

  const breeze = Math.sin(elapsed * 2.3) * 0.035 + Math.cos(elapsed * 3.7) * 0.015;
  const hairTargetPitch = THREE.MathUtils.clamp(
    forwardAirflow * 0.45 - hipsVelY * 0.14 + breeze,
    -0.24,
    0.58
  );
  const hairTargetRoll = THREE.MathUtils.clamp(-turnRate * 0.09 + Math.sin(elapsed * 1.7) * 0.02, -0.28, 0.28);

  // Semi-implicit Euler damped spring integration (zero per-frame allocations)
  const springK = 52;
  const damping = 9.5;
  phys.hairPitchVel += ((hairTargetPitch - phys.hairPitch) * springK - phys.hairPitchVel * damping) * safeDt;
  phys.hairPitch += phys.hairPitchVel * safeDt;
  phys.hairRollVel += ((hairTargetRoll - phys.hairRoll) * springK - phys.hairRollVel * damping) * safeDt;
  phys.hairRoll += phys.hairRollVel * safeDt;

  for (let i = 0; i < rig.hairPhysicsPivots.length; i++) {
    const p = rig.hairPhysicsPivots[i];
    const phaseLag = 1.0 + (i % 3) * 0.08;
    p.rotation.x = phys.hairPitch * phaseLag;
    p.rotation.z = phys.hairRoll * phaseLag;
  }

  const clothTargetPitch = THREE.MathUtils.clamp(
    forwardAirflow * 0.85 - hipsVelY * 0.16 + 0.06 + breeze * 1.4,
    -0.15,
    0.85
  );
  phys.clothPitchVel += ((clothTargetPitch - phys.clothPitch) * 38 - phys.clothPitchVel * 7.5) * safeDt;
  phys.clothPitch += phys.clothPitchVel * safeDt;

  if (rig.capePivot) {
    rig.capePivot.rotation.x = phys.clothPitch;
    rig.capePivot.rotation.z = phys.hairRoll * 0.7;
  }
  if (rig.skirtPivot) {
    rig.skirtPivot.rotation.x = Math.max(-0.08, phys.clothPitch * 0.22);
    rig.skirtPivot.rotation.z = phys.hairRoll * 0.28;
  }
  if (rig.scarfTailPivot) {
    rig.scarfTailPivot.rotation.x = -Math.abs(phys.clothPitch) * 0.42;
    rig.scarfTailPivot.rotation.z = phys.hairRoll * 0.85;
  }

  if (rig.leftWingPivot && rig.rightWingPivot) {
    const flapSpeed =
      anim === 'sprint' || anim === 'run' || anim === 'jump'
        ? 14
        : anim === 'fantasy-cast' || anim === 'fantasy-levitate'
          ? 8.5
          : anim === 'walk'
            ? 9
            : 4.8;
    const flapAmp = anim === 'sprint' || anim === 'run' || anim === 'jump' ? 0.55 : 0.3;
    const flap = Math.sin(elapsed * flapSpeed) * flapAmp;
    rig.leftWingPivot.rotation.y = 0.35 + flap;
    rig.rightWingPivot.rotation.y = -0.35 - flap;
  }

  if (rig.fantasyOrbitGroup) {
    const speed = anim === 'fantasy-cast' || anim === 'fantasy-levitate' ? 2.1 : 0.85;
    rig.fantasyOrbitGroup.rotation.y = elapsed * speed;
    rig.fantasyOrbitGroup.position.y = 0.28 + Math.sin(elapsed * 2.2) * 0.04;
  }

  if (rig.auraOrbitGroup) {
    const auraSpeed = anim === 'fantasy-cast' ? 2.4 : anim === 'sprint' || anim === 'run' ? 1.5 : 0.95;
    rig.auraOrbitGroup.rotation.y = -elapsed * auraSpeed;
    rig.auraOrbitGroup.position.y = 0.18 + Math.cos(elapsed * 2.4) * 0.045;
  }
}
