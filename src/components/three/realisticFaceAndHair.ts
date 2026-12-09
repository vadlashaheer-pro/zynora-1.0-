import * as THREE from 'three';
import type {
  AvatarAppearance,
  AvatarCategoryId,
  AvatarExpressionId,
  AvatarFacePresetId,
  AvatarFaceSliders,
  FantasyArchetypeId,
  UserAvatarProfile,
} from '../../types/characters';
import {
  getRealisticIrisTexture,
  getRealisticScleraTexture,
} from './realisticCharacterMaterials';

export interface SculptedFaceHandles {
  headMesh: THREE.Mesh;
  leftEyeGroup: THREE.Group;
  rightEyeGroup: THREE.Group;
  leftEyeBallPivot: THREE.Group;
  rightEyeBallPivot: THREE.Group;
  leftEyeIris: THREE.Mesh;
  rightEyeIris: THREE.Mesh;
  leftUpperLid: THREE.Group;
  rightUpperLid: THREE.Group;
  leftLowerLid: THREE.Group;
  rightLowerLid: THREE.Group;
  leftBrowPivot: THREE.Group;
  rightBrowPivot: THREE.Group;
  mouthPivot: THREE.Group;
  upperLipGroup: THREE.Group;
  lowerLipGroup: THREE.Group;
  leftMouthCorner: THREE.Group;
  rightMouthCorner: THREE.Group;
  mouthCavity: THREE.Mesh;
  teethStrip: THREE.Mesh;
  mouthMesh: THREE.Mesh;
  baseLeftBrowY: number;
  baseRightBrowY: number;
  baseLeftBrowRotZ: number;
  baseRightBrowRotZ: number;
}

export interface HairBuildResult {
  hairGroup: THREE.Group;
  hairPhysicsPivots: THREE.Group[];
}

export interface ExpressionTarget {
  upperLidL: number; // + closes downward, - opens wider
  upperLidR: number;
  lowerLidL: number; // + raises lower lid (smile squint)
  lowerLidR: number;
  browYL: number;
  browYR: number;
  browTiltL: number; // + inner down (angry/focused), - inner up (sad/curious)
  browTiltR: number;
  mouthOpen: number; // 0..1 jaw/lower lip drop
  mouthWidth: number; // scale multiplier around 1.0
  cornerLiftL: number; // + smile up, - frown down
  cornerLiftR: number;
  upperLipLift: number;
  teethReveal: number; // 0..1
}

export const EXPRESSION_TARGETS: Record<AvatarExpressionId, ExpressionTarget> = {
  neutral: {
    upperLidL: 0.0,
    upperLidR: 0.0,
    lowerLidL: 0.0,
    lowerLidR: 0.0,
    browYL: 0.0,
    browYR: 0.0,
    browTiltL: 0.0,
    browTiltR: 0.0,
    mouthOpen: 0.0,
    mouthWidth: 1.0,
    cornerLiftL: 0.002,
    cornerLiftR: 0.002,
    upperLipLift: 0.0,
    teethReveal: 0.0,
  },
  smile: {
    upperLidL: 0.06,
    upperLidR: 0.06,
    lowerLidL: 0.22,
    lowerLidR: 0.22,
    browYL: 0.003,
    browYR: 0.003,
    browTiltL: -0.04,
    browTiltR: -0.04,
    mouthOpen: 0.14,
    mouthWidth: 1.15,
    cornerLiftL: 0.011,
    cornerLiftR: 0.011,
    upperLipLift: 0.002,
    teethReveal: 0.35,
  },
  happy: {
    upperLidL: 0.12,
    upperLidR: 0.12,
    lowerLidL: 0.36,
    lowerLidR: 0.36,
    browYL: 0.006,
    browYR: 0.006,
    browTiltL: -0.07,
    browTiltR: -0.07,
    mouthOpen: 0.42,
    mouthWidth: 1.24,
    cornerLiftL: 0.016,
    cornerLiftR: 0.016,
    upperLipLift: 0.004,
    teethReveal: 0.85,
  },
  surprised: {
    upperLidL: -0.34,
    upperLidR: -0.34,
    lowerLidL: -0.14,
    lowerLidR: -0.14,
    browYL: 0.016,
    browYR: 0.016,
    browTiltL: -0.12,
    browTiltR: -0.12,
    mouthOpen: 0.68,
    mouthWidth: 0.78,
    cornerLiftL: -0.004,
    cornerLiftR: -0.004,
    upperLipLift: 0.005,
    teethReveal: 0.55,
  },
  confused: {
    upperLidL: -0.08,
    upperLidR: 0.14,
    lowerLidL: 0.04,
    lowerLidR: 0.18,
    browYL: 0.011,
    browYR: -0.006,
    browTiltL: -0.16,
    browTiltR: 0.18,
    mouthOpen: 0.12,
    mouthWidth: 0.9,
    cornerLiftL: -0.005,
    cornerLiftR: 0.003,
    upperLipLift: 0.0,
    teethReveal: 0.0,
  },
  sad: {
    upperLidL: 0.24,
    upperLidR: 0.24,
    lowerLidL: 0.08,
    lowerLidR: 0.08,
    browYL: -0.003,
    browYR: -0.003,
    browTiltL: -0.24,
    browTiltR: -0.24,
    mouthOpen: 0.06,
    mouthWidth: 0.92,
    cornerLiftL: -0.011,
    cornerLiftR: -0.011,
    upperLipLift: -0.001,
    teethReveal: 0.0,
  },
  angry: {
    upperLidL: 0.22,
    upperLidR: 0.22,
    lowerLidL: 0.24,
    lowerLidR: 0.24,
    browYL: -0.01,
    browYR: -0.01,
    browTiltL: 0.3,
    browTiltR: 0.3,
    mouthOpen: 0.22,
    mouthWidth: 1.06,
    cornerLiftL: -0.01,
    cornerLiftR: -0.01,
    upperLipLift: 0.004,
    teethReveal: 0.6,
  },
  curious: {
    upperLidL: -0.14,
    upperLidR: -0.02,
    lowerLidL: 0.0,
    lowerLidR: 0.06,
    browYL: 0.013,
    browYR: 0.002,
    browTiltL: -0.14,
    browTiltR: -0.02,
    mouthOpen: 0.14,
    mouthWidth: 0.88,
    cornerLiftL: 0.004,
    cornerLiftR: 0.006,
    upperLipLift: 0.001,
    teethReveal: 0.1,
  },
  focused: {
    upperLidL: 0.16,
    upperLidR: 0.16,
    lowerLidL: 0.16,
    lowerLidR: 0.16,
    browYL: -0.006,
    browYR: -0.006,
    browTiltL: 0.18,
    browTiltR: 0.18,
    mouthOpen: 0.0,
    mouthWidth: 0.96,
    cornerLiftL: -0.002,
    cornerLiftR: -0.002,
    upperLipLift: 0.0,
    teethReveal: 0.0,
  },
  wink: {
    upperLidL: 0.04,
    upperLidR: 0.96,
    lowerLidL: 0.18,
    lowerLidR: 0.48,
    browYL: 0.006,
    browYR: -0.006,
    browTiltL: -0.08,
    browTiltR: 0.06,
    mouthOpen: 0.16,
    mouthWidth: 1.16,
    cornerLiftL: 0.008,
    cornerLiftR: 0.015,
    upperLipLift: 0.002,
    teethReveal: 0.4,
  },
  speaking: {
    upperLidL: 0.02,
    upperLidR: 0.02,
    lowerLidL: 0.08,
    lowerLidR: 0.08,
    browYL: 0.005,
    browYR: 0.005,
    browTiltL: -0.05,
    browTiltR: -0.05,
    mouthOpen: 0.45,
    mouthWidth: 1.02,
    cornerLiftL: 0.005,
    cornerLiftR: 0.005,
    upperLipLift: 0.002,
    teethReveal: 0.65,
  },
};

function gaussian(x: number, mu: number, sigma: number): number {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

/**
 * Builds a single high-resolution vertex-sculpted cranial & facial mesh
 * oriented so +Z aligns cleanly to UV (0.5, 0.5) for anatomical skin PBR maps.
 */
export function buildSculptedHeadGeometry(
  category: AvatarCategoryId,
  facePreset: AvatarFacePresetId,
  fantasyType: FantasyArchetypeId | null,
  sliders: Required<AvatarFaceSliders>
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.165, 44, 34);
  // Align UV u=0.5 directly with +Z (front of face) so anatomical facial blush/pores map accurately
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const isMale = category === 'male';
  const isFemale = category === 'female';
  const isElven =
    fantasyType === 'elf' ||
    fantasyType === 'starborn' ||
    fantasyType === 'aether-kin' ||
    facePreset === 'aristocratic' ||
    facePreset === 'mystic';

  const jawMul = THREE.MathUtils.clamp(sliders.jawWidth, 0.75, 1.25);
  const cheekMul = THREE.MathUtils.clamp(sliders.cheekboneHeight, 0.75, 1.25);
  const chinLenMul = THREE.MathUtils.clamp(sliders.chinLength, 0.75, 1.25);
  const eyeSpaceMul = THREE.MathUtils.clamp(sliders.eyeSpacing, 0.84, 1.16);

  const widthMod =
    facePreset === 'rugged' || facePreset === 'chiseled'
      ? 1.03
      : isMale
        ? 0.99
        : isElven
          ? 0.91
          : facePreset === 'soft'
            ? 0.97
            : 0.94;

  const heightMod =
    isElven
      ? 1.15
      : facePreset === 'chiseled' || facePreset === 'rugged'
        ? 1.12
        : 1.09;

  const browStrength =
    (isMale || facePreset === 'rugged' || facePreset === 'chiseled' ? 0.012 : 0.0055);
  const jawSquareness =
    (isMale || facePreset === 'rugged' || facePreset === 'chiseled' ? 1.08 : isFemale || facePreset === 'soft' ? 0.84 : 0.94) *
    jawMul;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const r = Math.sqrt(x * x + y * y + z * z) || 1;
    const nx = x / r;
    const ny = y / r;
    const nz = z / r;
    const absNx = Math.abs(nx);

    // Base anatomical cranium oval proportions (taller, deeper back skull, narrower temples)
    x *= widthMod;
    y *= heightMod;
    z *= 1.04;

    // Occipital curve at back of head (-Z)
    if (nz < -0.15) {
      const backFactor = gaussian(ny, 0.14, 0.42) * Math.max(0, -nz - 0.15);
      z -= backFactor * 0.024;
      // Nape taper under skull base
      if (ny < -0.25) {
        const nape = Math.min(1, (-ny - 0.25) * 1.6) * Math.max(0, -nz);
        z += nape * 0.052;
        x *= 1 - nape * 0.22;
      }
    }

    // Subtle temple narrowing above cheekbones
    const templeMask = gaussian(ny, 0.24, 0.22) * gaussian(absNx, 0.78, 0.2) * gaussian(nz, 0.34, 0.35);
    x -= Math.sign(x) * templeMask * 0.012;

    // Forehead natural gentle slope
    if (nz > 0.2 && ny > 0.28) {
      const fSlope = Math.max(0, ny - 0.28) * Math.max(0, nz - 0.2);
      z -= fSlope * 0.024;
    }

    // Supraorbital brow ridge
    const browMask =
      gaussian(ny, 0.18, 0.085) *
      gaussian(absNx, 0.28 * eyeSpaceMul, 0.24) *
      Math.max(0, nz - 0.35);
    z += browMask * browStrength;

    // Sculpted recessed orbital eye sockets so 3D eyes nest realistically inside face
    const eyeSocketMask =
      gaussian(ny, 0.03, 0.105) *
      gaussian(absNx, 0.34 * eyeSpaceMul, 0.155) *
      Math.max(0, nz - 0.45);
    z -= eyeSocketMask * 0.023;

    // Zygomatic cheekbones (prominent lateral & sub-orbital lift)
    const cheekY = -0.11 + (cheekMul - 1.0) * 0.08;
    const cheekMask =
      gaussian(ny, cheekY, 0.14) *
      gaussian(absNx, 0.56, 0.2) *
      Math.max(0, nz - 0.1);
    x += Math.sign(x) * cheekMask * (0.011 * cheekMul);
    z += cheekMask * (0.012 * cheekMul);

    // Subtle hollow beneath cheekbones (buccal contour — stronger on sculpted/chiseled/aristocratic)
    const hollowStrength =
      facePreset === 'chiseled' || facePreset === 'aristocratic' || facePreset === 'sculpted'
        ? 0.011
        : isFemale
          ? 0.007
          : 0.008;
    const hollowMask =
      gaussian(ny, -0.34, 0.13) *
      gaussian(absNx, 0.54, 0.17) *
      Math.max(0, nz - 0.12);
    x -= Math.sign(x) * hollowMask * hollowStrength;
    z -= hollowMask * hollowStrength * 0.65;

    // Lower face taper into anatomical jawline & chin
    if (ny < -0.1) {
      const lowerT = Math.min(1, (-ny - 0.1) / 0.85);
      // Taper width smoothly toward chin, modulated by jawSquareness
      const taper = 1 - lowerT * (0.48 - (jawSquareness - 0.95) * 0.18);
      x *= Math.max(0.46, taper);

      // Mandible corner (gonial angle) subtle fullness
      const jawCorner =
        gaussian(ny, -0.44, 0.14) *
        gaussian(absNx, 0.72, 0.22) *
        gaussian(nz, 0.02, 0.36);
      x += Math.sign(x) * jawCorner * (0.014 * jawSquareness);

      // Forward projection of lower face / chin plane
      const chinMask = gaussian(ny, -0.78, 0.18) * gaussian(absNx, 0.0, 0.36) * Math.max(0, nz + 0.15);
      y -= lowerT * lowerT * 0.032 * chinLenMul;
      z += chinMask * (0.028 + (chinLenMul - 1) * 0.012);
      if (isMale || facePreset === 'chiseled' || facePreset === 'rugged') {
        // Subtle squared chin contour
        const chinEdge = gaussian(ny, -0.82, 0.14) * gaussian(absNx, 0.16, 0.12) * Math.max(0, nz);
        z += chinEdge * 0.008;
      }
    }

    // Subtle philtrum & mouth plane contour so sculpted lips sit cleanly
    const mouthPlaneMask =
      gaussian(ny, -0.44, 0.12) * gaussian(absNx, 0.0, 0.24) * Math.max(0, nz - 0.55);
    z += mouthPlaneMask * 0.009;
    const labioFold =
      gaussian(ny, -0.59, 0.065) * gaussian(absNx, 0.0, 0.22) * Math.max(0, nz - 0.5);
    z -= labioFold * 0.0095;

    // Subtle organic micro-asymmetry (~0.6%) to avoid uncanny robotic mirroring
    const asym = Math.sin(ny * 5.2 + nz * 3.1) * 0.0009;
    x += asym;

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted anatomical human ears or graceful multi-ridge fantasy ears.
 */
export function buildAnatomicalEars(
  headPivot: THREE.Group,
  skinMat: THREE.Material,
  fantasyType: FantasyArchetypeId | null
) {
  const isPointed =
    fantasyType === 'elf' ||
    fantasyType === 'fairy' ||
    fantasyType === 'sylvan' ||
    fantasyType === 'starborn' ||
    fantasyType === 'aether-kin';

  for (const s of [-1, 1] as const) {
    const earGroup = new THREE.Group();
    if (isPointed) {
      const earLen = fantasyType === 'elf' || fantasyType === 'aether-kin' ? 0.185 : 0.135;
      earGroup.position.set(s * 0.155, 0.164, -0.014);
      earGroup.rotation.set(-0.08, -s * 0.34, s * 0.24);

      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.025, earLen, 14), skinMat);
      blade.scale.set(0.45, 1.0, 1.08);
      blade.rotation.z = -s * Math.PI * 0.44;
      blade.position.set(s * earLen * 0.44, 0.022, -0.01);

      const baseRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.022, 0.0055, 8, 16, Math.PI * 1.25),
        skinMat
      );
      baseRim.rotation.y = s * Math.PI * 0.46;
      baseRim.position.set(0, -0.006, 0.004);
      earGroup.add(blade, baseRim);
    } else {
      earGroup.position.set(s * 0.152, 0.145, -0.012);
      earGroup.rotation.y = -s * 0.24;

      // Outer helix rim
      const helix = new THREE.Mesh(
        new THREE.TorusGeometry(0.026, 0.0065, 10, 18, Math.PI * 1.55),
        skinMat
      );
      helix.scale.set(0.68, 1.22, 0.85);
      helix.rotation.y = s * Math.PI * 0.42;
      helix.rotation.z = s * 0.18;

      // Inner concha backing plate
      const concha = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), skinMat);
      concha.scale.set(0.32, 1.05, 0.72);
      concha.position.set(-s * 0.003, -0.002, -0.003);

      // Soft rounded earlobe
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), skinMat);
      lobe.scale.set(0.75, 1.05, 0.88);
      lobe.position.set(-s * 0.002, -0.028, 0.005);

      // Tragus cartilage tab
      const tragus = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), skinMat);
      tragus.position.set(s * 0.004, -0.004, 0.014);

      earGroup.add(helix, concha, lobe, tragus);
    }
    headPivot.add(earGroup);
  }
}

/**
 * Builds an anatomically contoured nose (nasal bridge, sculpted tip, alar wings, subtle nostril shadows).
 */
export function buildSculptedNose(
  headPivot: THREE.Group,
  skinMat: THREE.Material,
  appearance: AvatarAppearance,
  sliders: Required<AvatarFaceSliders>
) {
  const noseStyle = appearance.noseStyle ?? 'balanced';
  const noseLenMul = THREE.MathUtils.clamp(sliders.noseLength, 0.75, 1.25);
  const noseWidthMul = THREE.MathUtils.clamp(sliders.noseWidth, 0.75, 1.25);

  const baseW = (noseStyle === 'broad' ? 0.022 : noseStyle === 'refined' ? 0.0145 : 0.0175) * noseWidthMul;
  const baseL = (noseStyle === 'aquiline' ? 0.056 : noseStyle === 'refined' ? 0.042 : 0.049) * noseLenMul;

  const noseGroup = new THREE.Group();
  noseGroup.position.set(0, 0.146, 0.148);

  // Dorsal nasal bridge (tapered cylinder for natural ridge instead of uniform pill)
  const bridge = new THREE.Mesh(
    new THREE.CylinderGeometry(baseW * 0.42, baseW * 0.62, baseL, 12),
    skinMat
  );
  bridge.scale.set(0.95, 1.0, 1.15);
  bridge.position.set(0, 0.004, 0.008 + (noseLenMul - 1) * 0.008);
  bridge.rotation.x = noseStyle === 'aquiline' ? -0.34 : -0.25;

  // Aquiline subtle dorsal arch if selected
  if (noseStyle === 'aquiline') {
    const arch = new THREE.Mesh(new THREE.SphereGeometry(baseW * 0.56, 10, 8), skinMat);
    arch.scale.set(0.85, 1.15, 0.95);
    arch.position.set(0, 0.01, 0.015);
    noseGroup.add(arch);
  }

  // Sculpted nasal tip
  const tipY = -0.02 - (noseLenMul - 1) * 0.011;
  const tipZ = 0.02 + (noseLenMul - 1) * 0.012;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(baseW * 0.72, 14, 12), skinMat);
  tip.scale.set(1.04, 0.84, 0.96);
  tip.position.set(0, tipY, tipZ);

  // Bilateral alar nostril wings + subtle shadowed openings
  const nostrilShadowMat = new THREE.MeshStandardMaterial({
    color: '#2A1815',
    roughness: 0.95,
    metalness: 0.0,
  });

  for (const s of [-1, 1] as const) {
    const ala = new THREE.Mesh(new THREE.SphereGeometry(baseW * 0.54, 12, 10), skinMat);
    ala.scale.set(0.88, 0.78, 0.95);
    ala.position.set(s * baseW * 0.86, tipY - 0.0045, tipZ - 0.009);

    const aperture = new THREE.Mesh(new THREE.SphereGeometry(baseW * 0.25, 8, 6), nostrilShadowMat);
    aperture.scale.set(1.15, 0.45, 0.85);
    aperture.position.set(s * baseW * 0.52, tipY - 0.0095, tipZ - 0.005);
    noseGroup.add(ala, aperture);
  }

  // Columella septum
  const septum = new THREE.Mesh(new THREE.CapsuleGeometry(baseW * 0.22, 0.008, 4, 8), skinMat);
  septum.rotation.x = Math.PI / 2 - 0.2;
  septum.position.set(0, tipY - 0.008, tipZ - 0.005);

  noseGroup.add(bridge, tip, septum);
  headPivot.add(noseGroup);
}

/**
 * Builds ultra-realistic layered eyes (sclera, radially striated iris texture, glossy wet cornea,
 * dual specular catchlights, independent upper/lower sculpted eyelids, and curved lash fringes)
 * plus expressive sculpted eyebrows and articulated Cupid's bow lips with subtle inner teeth.
 */
export function buildRealisticFaceFeatures(
  headPivot: THREE.Group,
  headMesh: THREE.Mesh,
  skinMat: THREE.Material,
  hairMat: THREE.Material,
  mouthMat: THREE.Material,
  appearance: AvatarAppearance,
  category: AvatarCategoryId,
  fantasyType: FantasyArchetypeId | null,
  sliders: Required<AvatarFaceSliders>
): SculptedFaceHandles {
  const isStarborn = fantasyType === 'starborn';
  const isShadowWalker = fantasyType === 'shadow-walker';
  const eyeStyle = appearance.eyeStyle ?? 'classic';
  const eyeSizeMul = THREE.MathUtils.clamp(sliders.eyeSize, 0.75, 1.25);
  const eyeSpaceMul = THREE.MathUtils.clamp(sliders.eyeSpacing, 0.84, 1.16);
  const browHeightMul = THREE.MathUtils.clamp(sliders.browHeight, 0.75, 1.25);
  const mouthWidthMul = THREE.MathUtils.clamp(sliders.mouthWidth, 0.75, 1.25);

  const scleraTex = getRealisticScleraTexture();
  const irisTex = getRealisticIrisTexture(appearance.eyeColor, eyeStyle);

  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({
    color: isStarborn || isShadowWalker ? '#141B2D' : '#FFFFFF',
    map: isStarborn || isShadowWalker ? null : scleraTex,
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
  });

  const isGlowingEye =
    Boolean(fantasyType) || eyeStyle === 'starlight' || eyeStyle === 'luminous-rune' || eyeStyle === 'cyber';
  const eyeIrisMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    map: irisTex,
    emissive: appearance.eyeColor,
    emissiveMap: irisTex,
    emissiveIntensity: isGlowingEye ? 0.72 : 0.14,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.6,
  });

  const wetCorneaMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    roughness: 0.03,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  const catchlightMat = new THREE.MeshBasicMaterial({
    color: '#FFFFFF',
    transparent: true,
    opacity: 0.92,
  });

  const lashColor =
    new THREE.Color(appearance.hairColor).getHSL({ h: 0, s: 0, l: 0 }).l < 0.25
      ? '#111015'
      : '#1D181C';
  const lashMat = new THREE.MeshStandardMaterial({
    color: lashColor,
    roughness: 0.55,
    metalness: 0.04,
  });

  const buildEye = (side: -1 | 1) => {
    const group = new THREE.Group();
    group.position.set(side * 0.055 * eyeSpaceMul, 0.167, 0.132);
    group.rotation.y = side * 0.12;
    group.scale.set(eyeSizeMul, eyeSizeMul, 1.0);

    // Inner eyeball pivot for smooth live gaze + micro-saccades
    const eyeBallPivot = new THREE.Group();
    group.add(eyeBallPivot);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0245, 22, 16), eyeWhiteMat);
    if (eyeStyle === 'almond' || eyeStyle === 'sharp') {
      sclera.scale.set(1.16, 0.8, 0.78);
    } else if (eyeStyle === 'bright' || eyeStyle === 'starlight') {
      sclera.scale.set(1.06, 1.06, 0.82);
    } else if (eyeStyle === 'winged') {
      sclera.scale.set(1.14, 0.9, 0.8);
    } else {
      sclera.scale.set(1.06, 0.94, 0.82);
    }
    eyeBallPivot.add(sclera);

    // Striated textured iris disc slightly curved over sclera front
    const irisRadius = eyeStyle === 'bright' || eyeStyle === 'starlight' ? 0.0135 : 0.0124;
    const iris = new THREE.Mesh(new THREE.CircleGeometry(irisRadius, 24), eyeIrisMat);
    iris.position.set(0, 0, 0.0205);
    eyeBallPivot.add(iris);

    // Glossy wet corneal dome catching studio key light
    const cornea = new THREE.Mesh(
      new THREE.SphereGeometry(0.0252, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.44),
      wetCorneaMat
    );
    cornea.rotation.x = Math.PI / 2;
    cornea.scale.set(1.02, 0.94, 0.88);
    cornea.position.z = 0.001;
    eyeBallPivot.add(cornea);

    // Crisp dual corneal catchlights (key highlight + secondary fill reflection)
    const catchPrimary = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 6), catchlightMat);
    catchPrimary.position.set(0.0048, 0.0052, 0.0226);
    const catchSecondary = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 6, 6), catchlightMat);
    catchSecondary.position.set(-0.0046, -0.0042, 0.0224);
    eyeBallPivot.add(catchPrimary, catchSecondary);

    // Sculpted articulated UPPER EYELID shell (rotates around eyeball center for lifelike blinks & emotion)
    const upperLid = new THREE.Group();
    const upperShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.0272, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      skinMat
    );
    upperShell.scale.set(1.14, 0.98, 0.86);
    // Start rotated back cleanly above the iris
    upperLid.rotation.x = -0.58;
    upperLid.add(upperShell);

    // Upper curved lash rim + fine outer lash flick (more pronounced on female/winged)
    const lashRadius = category === 'female' || eyeStyle === 'winged' ? 0.0038 : 0.0026;
    const upperLash = new THREE.Mesh(
      new THREE.TorusGeometry(0.025, lashRadius, 6, 18, Math.PI * 0.82),
      lashMat
    );
    upperLash.position.set(0, 0.0015, 0.005);
    upperLash.rotation.x = Math.PI * 0.44;
    upperLash.rotation.z = 0.28;
    upperLid.add(upperLash);

    if (eyeStyle === 'winged' || category === 'female') {
      const wingLen = eyeStyle === 'winged' ? 0.017 : 0.011;
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.0032, wingLen, 6), lashMat);
      wing.position.set(side * 0.025, 0.003, 0.013);
      wing.rotation.z = -side * 1.15;
      upperLid.add(wing);
    }
    group.add(upperLid);

    // Sculpted articulated LOWER EYELID shell (lifts slightly during authentic Duchenne smiles & squints)
    const lowerLid = new THREE.Group();
    const lowerShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.0268, 16, 10, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.44),
      skinMat
    );
    lowerShell.scale.set(1.12, 0.96, 0.84);
    lowerLid.rotation.x = 0.56;
    lowerLid.add(lowerShell);

    const lowerLash = new THREE.Mesh(
      new THREE.TorusGeometry(0.0245, 0.0017, 5, 14, Math.PI * 0.72),
      lashMat
    );
    lowerLash.position.set(0, -0.002, 0.006);
    lowerLash.rotation.x = -Math.PI * 0.42;
    lowerLash.rotation.z = -Math.PI + 0.42;
    lowerLid.add(lowerLash);
    group.add(lowerLid);

    headPivot.add(group);
    return { group, eyeBallPivot, iris, upperLid, lowerLid };
  };

  const leftEyeObj = buildEye(-1);
  const rightEyeObj = buildEye(1);

  // ============================================================================
  // MULTI-SEGMENT SCULPTED EYEBROWS (INNER HEAD + ARCH + TAPERED OUTER TAIL)
  // ============================================================================
  const browStyle = appearance.eyebrowStyle ?? 'natural';
  const browThickness =
    browStyle === 'bold'
      ? 0.0072
      : browStyle === 'soft-arch'
        ? 0.0044
        : category === 'male'
          ? 0.0062
          : 0.0048;

  const baseBrowY = 0.205 + (browHeightMul - 1.0) * 0.016 + (browStyle === 'expressive' ? 0.004 : 0);
  const baseArchAngle =
    browStyle === 'arched' || browStyle === 'soft-arch'
      ? 0.14
      : browStyle === 'expressive'
        ? 0.1
        : 0.06;

  const buildBrow = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.055 * eyeSpaceMul, baseBrowY, 0.144);
    pivot.rotation.y = side * 0.18;
    pivot.rotation.z = -side * baseArchAngle;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.028, -0.002, 0.006),
      new THREE.Vector3(0, browStyle === 'arched' ? 0.0065 : 0.0038, 0.004),
      new THREE.Vector3(side * 0.018, 0.004, -0.001),
      new THREE.Vector3(side * 0.032, -0.0035, -0.009),
    ]);
    const browGeo = createTaperedTubeGeometry(curve, 14, browThickness, 7, 0.85, 0.28);
    const browMesh = new THREE.Mesh(browGeo, hairMat);
    pivot.add(browMesh);
    headPivot.add(pivot);
    return pivot;
  };

  const leftBrowPivot = buildBrow(-1);
  const rightBrowPivot = buildBrow(1);

  // ============================================================================
  // SCULPTED CUPID'S BOW LIPS, INNER ORAL CAVITY & SUBTLE TEETH GLINT
  // ============================================================================
  const lipStyle = appearance.lipStyle ?? 'natural';
  const lipFullMul =
    THREE.MathUtils.clamp(sliders.lipFullness, 0.7, 1.4) *
    (lipStyle === 'full' || lipStyle === 'glossy' ? 1.15 : lipStyle === 'sculpted' ? 0.88 : 1.0);
  const halfW = 0.028 * mouthWidthMul;

  const mouthPivot = new THREE.Group();
  mouthPivot.position.set(0, 0.088, 0.142);
  headPivot.add(mouthPivot);

  // Inner oral cavity (darkened interior visible only when smiling wide / speaking / surprised)
  const cavityMat = new THREE.MeshStandardMaterial({
    color: '#2B1014',
    roughness: 0.92,
    metalness: 0.0,
  });
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(halfW * 0.82, 14, 10), cavityMat);
  mouthCavity.scale.set(1.0, 0.22, 0.35);
  mouthCavity.position.set(0, 0.0, -0.004);
  mouthPivot.add(mouthCavity);

  // Subtle realistic ivory teeth arc (slightly recessed inside mouth)
  const teethMat = new THREE.MeshPhysicalMaterial({
    color: '#F6F3EC',
    roughness: 0.22,
    metalness: 0.0,
    clearcoat: 0.65,
  });
  const teethStrip = new THREE.Mesh(
    new THREE.CylinderGeometry(halfW * 0.76, halfW * 0.72, 0.0095, 14, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
    teethMat
  );
  teethStrip.position.set(0, 0.0025, -0.008);
  teethStrip.visible = false;
  mouthPivot.add(teethStrip);

  // Upper Lip (sculpted Cupid's bow curve)
  const upperLipGroup = new THREE.Group();
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-halfW, -0.001, -0.005),
    new THREE.Vector3(-halfW * 0.45, 0.0048 * lipFullMul, 0.004),
    new THREE.Vector3(0, 0.0024 * lipFullMul, 0.0068),
    new THREE.Vector3(halfW * 0.45, 0.0048 * lipFullMul, 0.004),
    new THREE.Vector3(halfW, -0.001, -0.005),
  ]);
  const upperLipGeo = createTaperedTubeGeometry(upperCurve, 18, 0.0056 * lipFullMul, 8, 0.36, 0.36);
  const upperLipMesh = new THREE.Mesh(upperLipGeo, mouthMat);
  upperLipMesh.position.y = 0.0028;
  upperLipGroup.add(upperLipMesh);
  mouthPivot.add(upperLipGroup);

  // Lower Lip (fuller anatomical pillow curve)
  const lowerLipGroup = new THREE.Group();
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-halfW * 0.96, 0.0005, -0.005),
    new THREE.Vector3(-halfW * 0.42, -0.0046 * lipFullMul, 0.0038),
    new THREE.Vector3(0, -0.0062 * lipFullMul, 0.0062),
    new THREE.Vector3(halfW * 0.42, -0.0046 * lipFullMul, 0.0038),
    new THREE.Vector3(halfW * 0.96, 0.0005, -0.005),
  ]);
  const lowerLipGeo = createTaperedTubeGeometry(lowerCurve, 18, 0.0066 * lipFullMul, 8, 0.34, 0.34);
  const mouthMesh = new THREE.Mesh(lowerLipGeo, mouthMat);
  mouthMesh.position.y = -0.0024;
  lowerLipGroup.add(mouthMesh);
  mouthPivot.add(lowerLipGroup);

  // Subtle sculpted mouth-corner dimple pivots (lift on smile, dip on frown)
  const leftMouthCorner = new THREE.Group();
  leftMouthCorner.position.set(-halfW, 0, -0.004);
  const rightMouthCorner = new THREE.Group();
  rightMouthCorner.position.set(halfW, 0, -0.004);
  const cornerMeshL = new THREE.Mesh(new THREE.SphereGeometry(0.0036 * lipFullMul, 8, 6), mouthMat);
  const cornerMeshR = cornerMeshL.clone();
  leftMouthCorner.add(cornerMeshL);
  rightMouthCorner.add(cornerMeshR);
  mouthPivot.add(leftMouthCorner, rightMouthCorner);

  return {
    headMesh,
    leftEyeGroup: leftEyeObj.group,
    rightEyeGroup: rightEyeObj.group,
    leftEyeBallPivot: leftEyeObj.eyeBallPivot,
    rightEyeBallPivot: rightEyeObj.eyeBallPivot,
    leftEyeIris: leftEyeObj.iris,
    rightEyeIris: rightEyeObj.iris,
    leftUpperLid: leftEyeObj.upperLid,
    rightUpperLid: rightEyeObj.upperLid,
    leftLowerLid: leftEyeObj.lowerLid,
    rightLowerLid: rightEyeObj.lowerLid,
    leftBrowPivot,
    rightBrowPivot,
    mouthPivot,
    upperLipGroup,
    lowerLipGroup,
    leftMouthCorner,
    rightMouthCorner,
    mouthCavity,
    teethStrip,
    mouthMesh,
    baseLeftBrowY: baseBrowY,
    baseRightBrowY: baseBrowY,
    baseLeftBrowRotZ: baseArchAngle,
    baseRightBrowRotZ: -baseArchAngle,
  };
}

/**
 * Generates a tapered TubeGeometry along a 3D spline — essential for natural tapered hair locks,
 * eyebrows, sculpted lips, and facial hair strands without blunt cylinder ends.
 */
export function createTaperedTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radius: number,
  radialSegments: number,
  startScale = 0.72,
  endScale = 0.16,
  flattenZ = 1.0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertices: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);

    // Smooth arch profile from root (startScale) to full mid-body (1.0) to tapered tip (endScale)
    let scale = 1.0;
    if (t < 0.22) {
      scale = THREE.MathUtils.lerp(startScale, 1.0, t / 0.22);
    } else if (t > 0.55) {
      const k = (t - 0.55) / 0.45;
      scale = THREE.MathUtils.lerp(1.0, endScale, k * k);
    }

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);

      const rx = radius * scale;
      const ry = radius * scale * flattenZ;

      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();

      v.x = P.x + rx * cos * normal.x + ry * sin * binormal.x;
      v.y = P.y + rx * cos * normal.y + ry * sin * binormal.y;
      v.z = P.z + rx * cos * normal.z + ry * sin * binormal.z;

      vertices.push(v.x, v.y, v.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(j / radialSegments, t * 2.5);
    }
  }

  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds realistic multi-layered sculpted strand hairstyles across all 14 styles,
 * replacing boxy/cylindrical hair shapes with tapered locks, natural volume, hairline wisps,
 * and articulated hair-physics pivots for live secondary motion!
 */
export function buildLayeredStrandHair(
  headPivot: THREE.Group,
  appearance: AvatarAppearance,
  hairMat: THREE.Material,
  trimMetalMat: THREE.Material,
  accentGlowMat: THREE.Material
): HairBuildResult {
  const hairGroup = new THREE.Group();
  headPivot.add(hairGroup);
  const hairPhysicsPivots: THREE.Group[] = [];

  // Contoured anatomical scalp base (slightly elongated to match sculpted cranium cleanly)
  const scalpGeo = new THREE.SphereGeometry(0.176, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const scalp = new THREE.Mesh(scalpGeo, hairMat);
  scalp.scale.set(0.98, 1.09, 1.05);
  scalp.position.set(0, 0.172, -0.014);
  scalp.rotation.x = -0.14;
  hairGroup.add(scalp);

  const addLock = (
    parent: THREE.Object3D,
    pts: Array<[number, number, number]>,
    radius: number,
    flatten = 0.65,
    startScale = 0.78,
    endScale = 0.14
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const geo = createTaperedTubeGeometry(curve, 12, radius, 7, startScale, endScale, flatten);
    const mesh = new THREE.Mesh(geo, hairMat);
    parent.add(mesh);
    return mesh;
  };

  // Back flowing hair physics pivot helper
  const makePhysicsPivot = (x: number, y: number, z: number) => {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    hairGroup.add(p);
    hairPhysicsPivots.push(p);
    return p;
  };

  switch (appearance.hairStyle) {
    case 'side-part': {
      // Sculpted layered side-part sweep across forehead + tapered temple locks
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const zOff = 0.135 - t * 0.24;
        addLock(
          hairGroup,
          [
            [-0.085, 0.335 - t * 0.025, zOff],
            [-0.01, 0.362 - t * 0.02, zOff + 0.028],
            [0.095, 0.342 - t * 0.025, zOff + 0.024],
            [0.165, 0.245 - t * 0.02, zOff - 0.01],
          ],
          0.028,
          0.62
        );
      }
      for (const s of [-1, 1] as const) {
        addLock(
          hairGroup,
          [
            [s * 0.145, 0.25, 0.03],
            [s * 0.162, 0.19, 0.015],
            [s * 0.155, 0.135, 0.0],
          ],
          0.02,
          0.55
        );
      }
      break;
    }

    case 'curly-crop': {
      // Layered organic tight curl clusters along crown + tapered nape
      for (let i = 0; i < 22; i++) {
        const ring = i < 12 ? 0 : 1;
        const idx = ring === 0 ? i : i - 12;
        const total = ring === 0 ? 12 : 10;
        const a = (idx / total) * Math.PI * 2 + ring * 0.32;
        const rad = ring === 0 ? 0.115 : 0.062;
        const yBase = ring === 0 ? 0.315 : 0.352;
        const curl = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.038 + (i % 3) * 0.005, 1),
          hairMat
        );
        curl.scale.set(1.08, 0.86, 1.05);
        curl.position.set(
          Math.cos(a) * rad,
          yBase + Math.sin(i * 2.1) * 0.014,
          Math.sin(a) * rad + 0.018
        );
        hairGroup.add(curl);
      }
      break;
    }

    case 'curly-volume': {
      // Lush volumetric natural curl halo with shoulder-framing physics clusters
      const backPivot = makePhysicsPivot(0, 0.24, -0.08);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const tier = i % 3;
        const r = 0.175 + tier * 0.024;
        const y = 0.19 + tier * 0.065;
        const z = Math.sin(a) * r - 0.03;
        // Keep face clear in front
        if (z > 0.12 && y < 0.27) continue;
        const curl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.052, 1), hairMat);
        curl.scale.set(1.12, 0.96, 1.08);
        if (z < -0.05) {
          curl.position.set(Math.cos(a) * r, y - 0.24, z + 0.08);
          backPivot.add(curl);
        } else {
          curl.position.set(Math.cos(a) * r, y, z);
          hairGroup.add(curl);
        }
      }
      break;
    }

    case 'wavy-mid':
    case 'layered-wave': {
      const isLayered = appearance.hairStyle === 'layered-wave';
      // Face-framing front layered curtain wisps
      for (const s of [-1, 1] as const) {
        const frontPivot = makePhysicsPivot(s * 0.12, 0.26, 0.075);
        addLock(
          frontPivot,
          [
            [0, 0.04, 0],
            [s * 0.038, -0.05, 0.032],
            [s * 0.026, -0.14, 0.015],
            [s * 0.04, -0.22, 0.028],
          ],
          0.026,
          0.55
        );
        addLock(
          frontPivot,
          [
            [-s * 0.012, 0.05, -0.025],
            [s * 0.045, -0.04, -0.02],
            [s * 0.052, -0.15, -0.035],
            [s * 0.035, -0.25, -0.015],
          ],
          0.029,
          0.58
        );
      }
      if (isLayered) {
        // Side-swept feathered bangs
        for (let k = 0; k < 4; k++) {
          addLock(
            hairGroup,
            [
              [-0.08 + k * 0.032, 0.34, 0.09],
              [-0.01 + k * 0.034, 0.315 - k * 0.008, 0.145],
              [0.075 + k * 0.024, 0.255 - k * 0.012, 0.142 - k * 0.012],
            ],
            0.02,
            0.5
          );
        }
      }
      // Flowing wavy back curtain with live physics sway
      const backPivot = makePhysicsPivot(0, 0.26, -0.11);
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.046;
        const zArc = -Math.abs(i) * 0.012;
        const wave = i % 2 === 0 ? 0.02 : -0.018;
        addLock(
          backPivot,
          [
            [x * 0.85, 0.05, zArc],
            [x, -0.07, zArc - 0.035 + wave],
            [x * 1.08, -0.18, zArc - 0.02 - wave],
            [x * 1.12, -0.29, zArc - 0.04 + wave],
          ],
          0.034,
          0.58
        );
      }
      break;
    }

    case 'long-swept': {
      // Swept-back crown locks feeding into a flowing ponytail with live bounce physics
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.038;
        addLock(
          hairGroup,
          [
            [x * 0.72, 0.29, 0.125 - Math.abs(i) * 0.018],
            [x * 0.92, 0.355 - Math.abs(i) * 0.01, 0.02],
            [x * 0.55, 0.31, -0.135],
            [x * 0.2, 0.23, -0.185],
          ],
          0.024,
          0.58
        );
      }
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 8, 18), trimMetalMat);
      tie.position.set(0, 0.225, -0.185);
      tie.rotation.x = Math.PI / 2 + 0.35;
      hairGroup.add(tie);

      const tailPivot = makePhysicsPivot(0, 0.22, -0.19);
      for (let k = -2; k <= 2; k++) {
        addLock(
          tailPivot,
          [
            [k * 0.014, 0, 0],
            [k * 0.03, -0.1, -0.055],
            [k * 0.042, -0.24, -0.075],
            [k * 0.025, -0.37, -0.04],
          ],
          0.032,
          0.66
        );
      }
      break;
    }

    case 'spiky-crest': {
      // Sculpted dynamic swept spikes (tapered organic locks instead of sharp geometric cones)
      for (let i = 0; i < 9; i++) {
        const col = (i % 3) - 1;
        const row = Math.floor(i / 3);
        const x = col * 0.052;
        const z = 0.08 - row * 0.078;
        addLock(
          hairGroup,
          [
            [x, 0.29, z],
            [x * 1.15, 0.365 - row * 0.014, z + 0.018],
            [x * 1.32, 0.415 - row * 0.018, z - 0.025],
          ],
          0.027,
          0.62,
          0.92,
          0.08
        );
      }
      break;
    }

    case 'twin-buns': {
      // Sculpted coiled twin buns + playful face-framing wisps
      for (const s of [-1, 1] as const) {
        const bunGroup = new THREE.Group();
        bunGroup.position.set(s * 0.158, 0.295, -0.025);
        for (let r = 0; r < 3; r++) {
          const coil = new THREE.Mesh(
            new THREE.TorusGeometry(0.048 - r * 0.011, 0.019 - r * 0.002, 10, 18),
            hairMat
          );
          coil.position.set(s * r * 0.016, r * 0.01, 0);
          coil.rotation.y = s * Math.PI * 0.42;
          bunGroup.add(coil);
        }
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.007, 8, 18), trimMetalMat);
        band.rotation.y = s * Math.PI * 0.42;
        bunGroup.add(band);
        hairGroup.add(bunGroup);

        const wispPivot = makePhysicsPivot(s * 0.115, 0.24, 0.09);
        addLock(
          wispPivot,
          [
            [0, 0.03, 0],
            [s * 0.025, -0.045, 0.02],
            [s * 0.015, -0.125, 0.008],
          ],
          0.018,
          0.52
        );
      }
      break;
    }

    case 'braided':
    case 'elf-braids': {
      const isElf = appearance.hairStyle === 'elf-braids';
      for (const s of [-1, 1] as const) {
        const braidPivot = makePhysicsPivot(s * 0.135, 0.21, 0.045);
        for (let seg = 0; seg < 6; seg++) {
          const plaitL = new THREE.Mesh(
            new THREE.SphereGeometry(0.025 - seg * 0.0022, 10, 8),
            hairMat
          );
          plaitL.scale.set(0.82, 1.15, 0.78);
          plaitL.position.set(s * 0.008 + (seg % 2 === 0 ? -0.008 : 0.008), -seg * 0.048, -seg * 0.006);
          braidPivot.add(plaitL);
        }
        if (isElf) {
          const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 6, 16), trimMetalMat);
          cuff.rotation.x = Math.PI / 2;
          cuff.position.set(s * 0.008, -0.25, -0.03);
          braidPivot.add(cuff);
        }
      }
      const backPivot = makePhysicsPivot(0, 0.25, -0.11);
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.044;
        addLock(
          backPivot,
          [
            [x * 0.85, 0.05, -0.01],
            [x, -0.1, -0.04],
            [x * 1.1, -0.24, -0.055],
            [x * 1.05, -0.39, -0.04],
          ],
          0.033,
          0.56
        );
      }
      break;
    }

    case 'long-flow':
    case 'arcane-long': {
      const isArcane = appearance.hairStyle === 'arcane-long';
      const drop = isArcane ? 0.56 : 0.44;
      // Front face-framing temple locks
      for (const s of [-1, 1] as const) {
        const sidePivot = makePhysicsPivot(s * 0.125, 0.26, 0.072);
        addLock(
          sidePivot,
          [
            [0, 0.04, 0],
            [s * 0.036, -0.07, 0.025],
            [s * 0.032, -0.19, 0.018],
            [s * 0.022, -0.31, 0.035],
          ],
          0.025,
          0.52
        );
      }
      // Lush multi-strand flowing back cape of hair with spring physics
      const backPivot = makePhysicsPivot(0, 0.27, -0.115);
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.038;
        const zOff = -Math.abs(i) * 0.009;
        const ripple = Math.sin(i * 1.3) * 0.022;
        addLock(
          backPivot,
          [
            [x * 0.82, 0.05, zOff],
            [x, -drop * 0.32, zOff - 0.045 + ripple],
            [x * 1.12, -drop * 0.68, zOff - 0.065 - ripple],
            [x * 1.18, -drop, zOff - 0.05 + ripple],
          ],
          0.032,
          0.55
        );
      }
      break;
    }

    case 'bob-cut': {
      // Chic contoured chin-length layered bob with natural inward curve
      const backPivot = makePhysicsPivot(0, 0.25, -0.05);
      for (let i = -4; i <= 4; i++) {
        const angle = (i / 4) * Math.PI * 0.72;
        const r = 0.168;
        const x = Math.sin(angle) * r;
        const z = -Math.cos(angle) * r + 0.045;
        addLock(
          backPivot,
          [
            [x * 0.88, 0.06, z * 0.88],
            [x * 1.04, -0.05, z * 1.04],
            [x * 1.02, -0.145, z * 1.02],
            [x * 0.9, -0.215, z * 0.9],
          ],
          0.032,
          0.58
        );
      }
      // Subtle feathered side-bangs
      for (let k = -2; k <= 2; k++) {
        addLock(
          hairGroup,
          [
            [k * 0.036, 0.34, 0.08],
            [k * 0.042, 0.3, 0.146],
            [k * 0.045 + 0.015, 0.248, 0.148],
          ],
          0.02,
          0.48
        );
      }
      break;
    }

    default: {
      // 'short-fade' — realistic textured modern tapered crop (not a box!)
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.034;
        const lift = 0.024 - Math.abs(i) * 0.005;
        addLock(
          hairGroup,
          [
            [x * 0.85, 0.315, -0.09],
            [x * 0.92, 0.348 + lift, 0.0],
            [x * 0.86, 0.344 + lift * 1.25, 0.095],
            [x * 0.78, 0.308 + lift * 0.5, 0.148],
          ],
          0.024,
          0.62,
          0.85,
          0.25
        );
      }
      break;
    }
  }

  // Hair Accessories preserved cleanly
  const hairAcc = appearance.hairAccessory ?? 'none';
  if (hairAcc === 'headband') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.184, 0.012, 8, 28, Math.PI * 1.15),
      accentGlowMat
    );
    band.position.set(0, 0.195, 0.01);
    band.rotation.z = -0.22;
    hairGroup.add(band);
  } else if (hairAcc === 'star-clip') {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), accentGlowMat);
    star.position.set(0.135, 0.26, 0.11);
    hairGroup.add(star);
  } else if (hairAcc === 'cyber-pins') {
    for (let p = 0; p < 2; p++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.01, 0.012), accentGlowMat);
      pin.position.set(-0.125, 0.255 - p * 0.022, 0.12);
      pin.rotation.z = 0.3;
      hairGroup.add(pin);
    }
  }

  return { hairGroup, hairPhysicsPivots };
}

/**
 * Builds sculpted realistic facial hair (feathered stubble, contoured mustache, goatee,
 * trimmed beard, or layered full beard) conforming tightly to the sculpted jawline.
 */
export function buildRealisticFacialHair(
  headPivot: THREE.Group,
  appearance: AvatarAppearance,
  hairMat: THREE.Material
) {
  const facialHair = appearance.facialHair ?? 'none';
  if (facialHair === 'none') return;

  const beardMat =
    facialHair === 'stubble'
      ? new THREE.MeshStandardMaterial({
          color: appearance.hairColor,
          roughness: 0.92,
          transparent: true,
          opacity: 0.34,
        })
      : hairMat;

  if (
    facialHair === 'mustache' ||
    facialHair === 'trimmed-beard' ||
    facialHair === 'full-beard' ||
    facialHair === 'goatee'
  ) {
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.095, 0.132),
      new THREE.Vector3(-0.018, 0.104, 0.148),
      new THREE.Vector3(0, 0.105, 0.152),
      new THREE.Vector3(0.018, 0.104, 0.148),
      new THREE.Vector3(0.04, 0.095, 0.132),
    ]);
    const stacheGeo = createTaperedTubeGeometry(
      stacheCurve,
      14,
      facialHair === 'full-beard' ? 0.0095 : 0.0075,
      7,
      0.35,
      0.35,
      0.65
    );
    headPivot.add(new THREE.Mesh(stacheGeo, beardMat));
  }

  if (facialHair === 'goatee') {
    const goateeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.032, 0.082, 0.136),
      new THREE.Vector3(-0.024, 0.045, 0.138),
      new THREE.Vector3(0, 0.028, 0.144),
      new THREE.Vector3(0.024, 0.045, 0.138),
      new THREE.Vector3(0.032, 0.082, 0.136),
    ]);
    headPivot.add(new THREE.Mesh(createTaperedTubeGeometry(goateeCurve, 14, 0.012, 7, 0.4, 0.4, 0.72), beardMat));
  } else if (facialHair === 'stubble' || facialHair === 'trimmed-beard' || facialHair === 'full-beard') {
    const fullness = facialHair === 'full-beard' ? 1.08 : facialHair === 'trimmed-beard' ? 1.01 : 0.96;
    const chinDrop = facialHair === 'full-beard' ? -0.028 : facialHair === 'trimmed-beard' ? -0.008 : 0.0;
    const jawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.125, 0.132, 0.035),
      new THREE.Vector3(-0.102, 0.072, 0.088),
      new THREE.Vector3(-0.055, 0.034 + chinDrop, 0.126),
      new THREE.Vector3(0, 0.02 + chinDrop * 1.4, 0.142),
      new THREE.Vector3(0.055, 0.034 + chinDrop, 0.126),
      new THREE.Vector3(0.102, 0.072, 0.088),
      new THREE.Vector3(0.125, 0.132, 0.035),
    ]);
    const thickness = facialHair === 'full-beard' ? 0.032 : facialHair === 'trimmed-beard' ? 0.021 : 0.013;
    const beardMesh = new THREE.Mesh(
      createTaperedTubeGeometry(jawCurve, 22, thickness * fullness, 9, 0.32, 0.32, 0.75),
      beardMat
    );
    headPivot.add(beardMesh);

    if (facialHair === 'full-beard') {
      const chinLock = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), beardMat);
      chinLock.scale.set(1.12, 1.18, 0.74);
      chinLock.position.set(0, 0.012, 0.118);
      headPivot.add(chinLock);
    }
  }
}

/**
 * Anatomically contoured torso lathe geometry replacing basic straight cylinders.
 * Distinct silhouettes for Male (V-taper athletic chest), Female (natural waist/bust/ribcage),
 * and Fantasy proportions.
 */
export function buildContouredTorsoGeometry(
  category: AvatarCategoryId,
  chestWidth: number,
  waistRadius: number
): THREE.BufferGeometry {
  const isFemale = category === 'female';
  const pts: THREE.Vector2[] = isFemale
    ? [
        new THREE.Vector2(waistRadius * 1.06, 0.0),
        new THREE.Vector2(waistRadius * 0.92, 0.09),
        new THREE.Vector2(waistRadius * 1.02, 0.18),
        new THREE.Vector2(chestWidth * 0.98, 0.29),
        new THREE.Vector2(chestWidth * 1.01, 0.38),
        new THREE.Vector2(chestWidth * 0.72, 0.435),
        new THREE.Vector2(0.068, 0.455),
      ]
    : [
        new THREE.Vector2(waistRadius * 1.02, 0.0),
        new THREE.Vector2(waistRadius * 0.96, 0.1),
        new THREE.Vector2(waistRadius * 1.08, 0.2),
        new THREE.Vector2(chestWidth * 0.98, 0.31),
        new THREE.Vector2(chestWidth * 1.03, 0.39),
        new THREE.Vector2(chestWidth * 0.76, 0.438),
        new THREE.Vector2(0.074, 0.455),
      ];

  const geo = new THREE.LatheGeometry(pts, 26);
  // Subtle front-to-back anatomical ribcage compression (oval cross-section rather than round tube)
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i) * 0.76;

    // Gentle chest/bust anterior contour on +Z side
    if (z > 0.01) {
      const chestFactor = gaussian(y, isFemale ? 0.295 : 0.325, 0.075);
      const sideFactor = gaussian(Math.abs(x), chestWidth * 0.38, chestWidth * 0.45);
      z += chestFactor * sideFactor * (isFemale ? 0.036 : 0.018);
    }
    // Natural lumbar curve on back (-Z side)
    if (z < -0.01) {
      const lumbar = gaussian(y, 0.11, 0.08);
      z += lumbar * 0.015;
    }
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic sculpted hand with anatomical palm + 5 individual articulated fingers
 * (opposable thumb + staggered index, middle, ring, pinky) and a curl pivot for live animation.
 */
export function buildArticulatedHand(
  side: -1 | 1,
  gloveStyle: NonNullable<UserAvatarProfile['equippedItems']['gloves']>,
  skinMat: THREE.Material,
  gloveMat: THREE.Material
): { handGroup: THREE.Group; fingerCurlPivot: THREE.Group } {
  const handGroup = new THREE.Group();
  handGroup.position.set(0, -0.228, 0.004);

  const palmMat = gloveStyle === 'none' ? skinMat : gloveMat;
  const fingerMat = gloveStyle === 'none' || gloveStyle === 'fingerless' ? skinMat : gloveMat;

  // Sculpted anatomical palm (tapered rounded metacarpal profile instead of sharp box)
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), palmMat);
  palm.scale.set(0.86, 1.08, 0.44);
  palm.position.set(0, -0.022, 0.002);
  handGroup.add(palm);

  // Subtle wrist taper cuff
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.024, 12), palmMat);
  wrist.scale.set(1.05, 1.0, 0.74);
  wrist.position.set(0, 0.008, 0.0);
  handGroup.add(wrist);

  // Articulated 4-finger knuckle pivot (curls smoothly when running/clenching, opens when waving)
  const fingerCurlPivot = new THREE.Group();
  fingerCurlPivot.position.set(0, -0.048, 0.004);
  handGroup.add(fingerCurlPivot);

  // Index, Middle, Ring, Pinky — anatomically staggered lengths and widths
  const fingerSpecs = [
    { x: -side * 0.021, len: 0.034, r: 0.0062, splay: -side * 0.06 }, // Index
    { x: -side * 0.007, len: 0.038, r: 0.0064, splay: -side * 0.01 }, // Middle
    { x: side * 0.0075, len: 0.035, r: 0.006, splay: side * 0.03 }, // Ring
    { x: side * 0.021, len: 0.027, r: 0.0052, splay: side * 0.08 }, // Pinky
  ];

  for (const spec of fingerSpecs) {
    const fGroup = new THREE.Group();
    fGroup.position.set(spec.x, 0, 0);
    fGroup.rotation.z = spec.splay;

    // Proximal phalanx
    const prox = new THREE.Mesh(
      new THREE.CapsuleGeometry(spec.r, spec.len * 0.56, 4, 8),
      fingerMat
    );
    prox.position.set(0, -spec.len * 0.3, 0.002);
    prox.rotation.x = -0.14;

    // Distal phalanx slightly curved inward naturally
    const dist = new THREE.Mesh(
      new THREE.CapsuleGeometry(spec.r * 0.84, spec.len * 0.44, 4, 8),
      fingerMat
    );
    dist.position.set(0, -spec.len * 0.76, 0.007);
    dist.rotation.x = -0.34;

    fGroup.add(prox, dist);
    fingerCurlPivot.add(fGroup);
  }

  // Opposable anatomically angled Thumb
  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-side * 0.027, -0.018, 0.01);
  thumbGroup.rotation.set(-0.28, -side * 0.35, side * 0.48);

  const thumbBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.0074, 0.018, 4, 8), fingerMat);
  thumbBase.position.y = -0.012;
  const thumbTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0064, 0.015, 4, 8), fingerMat);
  thumbTip.position.set(0, -0.028, 0.003);
  thumbTip.rotation.x = -0.24;
  thumbGroup.add(thumbBase, thumbTip);
  handGroup.add(thumbGroup);

  return { handGroup, fingerCurlPivot };
}

/**
 * Builds sculpted realistic footwear mounted on an ankle pivot (`footPivot`) so feet
 * plant flat against the ground and roll heel-to-toe during locomotion.
 */
export function buildContouredFootwear(
  shoeStyle: AvatarAppearance['shoeStyle'],
  shoeMat: THREE.Material,
  pearlMat: THREE.Material,
  trimMetalMat: THREE.Material
): THREE.Group {
  const footPivot = new THREE.Group();
  footPivot.position.set(0, -0.355, 0);

  const isTallBoot = shoeStyle === 'boots' || shoeStyle === 'armored-boots';
  const isHeel = shoeStyle === 'heels';

  // Boot shaft / ankle collar
  if (isTallBoot) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.14, 14), shoeMat);
    shaft.position.set(0, 0.05, -0.004);
    footPivot.add(shaft);
  } else {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.054, 0.048, 14), shoeMat);
    collar.position.set(0, -0.004, -0.004);
    footPivot.add(collar);
  }

  // Contoured foot upper (rounded forefoot + arch + heel counter — no boxy bricks)
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.105, 8, 14), shoeMat);
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(1.06, 1.0, isHeel ? 0.68 : 0.78);
  upper.position.set(0, -0.036, 0.042);
  footPivot.add(upper);

  // Sole / midsole styling
  if (shoeStyle === 'sneakers') {
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.112, 6, 14), pearlMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.08, 1.02, 0.34);
    sole.position.set(0, -0.06, 0.042);
    footPivot.add(sole);

    // Subtle shoelace bridge
    for (let l = 0; l < 3; l++) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.006, 0.01), pearlMat);
      lace.position.set(0, -0.005 - l * 0.008, 0.038 + l * 0.022);
      footPivot.add(lace);
    }
  } else if (isHeel) {
    const stiletto = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.009, 0.068, 10), shoeMat);
    stiletto.position.set(0, -0.046, -0.032);
    const frontSole = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.016, 12), trimMetalMat);
    frontSole.position.set(0, -0.064, 0.072);
    footPivot.add(stiletto, frontSole);
  } else if (shoeStyle === 'armored-boots') {
    const sabaton = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), trimMetalMat);
    sabaton.scale.set(1.04, 0.64, 1.15);
    sabaton.position.set(0, -0.04, 0.095);
    const shinGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.052, 0.13, 12, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
      trimMetalMat
    );
    shinGuard.position.set(0, 0.055, 0.012);
    footPivot.add(sabaton, shinGuard);
  } else {
    // Classic loafers / leather boots contoured outsole
    const outsole = new THREE.Mesh(new THREE.CapsuleGeometry(0.049, 0.108, 6, 12), trimMetalMat);
    outsole.rotation.x = Math.PI / 2;
    outsole.scale.set(1.05, 1.0, 0.28);
    outsole.position.set(0, -0.062, 0.042);
    footPivot.add(outsole);
  }

  return footPivot;
}
