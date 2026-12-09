import * as THREE from 'three';
import type {
  AvatarBottomStyleId,
  AvatarEyeStyleId,
  AvatarFabricMaterialId,
  AvatarJacketStyleId,
  AvatarSkinFinishId,
  AvatarTopStyleId,
  FantasyArchetypeId,
} from '../../types/characters';

export type ResolvedFabricType = Exclude<AvatarFabricMaterialId, 'auto'>;

export interface PBRTextureSuite {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

// Deterministic fast PRNG for reproducible skin pores, iris fibers & fabric weaves (zero external 404s)
function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Module-level texture caches (shared cleanly across all characters & studio rebuilds)
const skinSuiteCache = new Map<string, PBRTextureSuite>();
const fabricSuiteCache = new Map<ResolvedFabricType, PBRTextureSuite>();
const irisTexCache = new Map<string, THREE.CanvasTexture>();
let cachedScleraTex: THREE.CanvasTexture | null = null;
let cachedHairSuite: PBRTextureSuite | null = null;

function configureColorTex(tex: THREE.CanvasTexture, rx = 1, ry = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTex(tex: THREE.CanvasTexture, rx = 1, ry = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a 512x512 anatomical skin texture suite:
 * - Albedo variation map (natural warmth on cheeks/nose/ears, soft orbital contour, micro-melanin & subtle pores)
 * - Micro-pore dermal normal map (eliminates plastic smooth look under key/rim lights)
 * - Zone-calibrated roughness map (T-zone subtle oil sheen vs. soft matte cheeks)
 */
export function getRealisticSkinTextures(
  ageTone: 'youthful' | 'prime' | 'mature' = 'prime',
  isHead = false
): PBRTextureSuite | null {
  if (typeof document === 'undefined') return null;
  const key = `${ageTone}_${isHead ? 'head' : 'body'}`;
  const hit = skinSuiteCache.get(key);
  if (hit) return hit;

  const size = isHead ? 512 : 256;
  const rand = createRng(isHead ? 4099 : 8191);

  // 1. Albedo micro-variation & facial zone warmth map (multiplied with base skinTone color)
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d');

  // 2. Dermal micro-pore normal map
  const nrmCanvas = document.createElement('canvas');
  nrmCanvas.width = size;
  nrmCanvas.height = size;
  const nCtx = nrmCanvas.getContext('2d');

  // 3. Calibrated dermal roughness map
  const rghCanvas = document.createElement('canvas');
  rghCanvas.width = size;
  rghCanvas.height = size;
  const rCtx = rghCanvas.getContext('2d');

  if (!cCtx || !nCtx || !rCtx) return null;

  // Base neutral-warm dermal albedo
  cCtx.fillStyle = '#F7F2EE';
  cCtx.fillRect(0, 0, size, size);

  // Base normal (flat tangent +Z)
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);

  // Base roughness (~0.58 natural matte-satin skin)
  rCtx.fillStyle = 'rgb(154,154,154)';
  rCtx.fillRect(0, 0, size, size);

  if (isHead) {
    // Sphere UV mapping on our sculpted head:
    // Front of face (+Z) aligns around u = 0.25 (or u = 0.75 depending on rotation);
    // we orient the sculpted head geometry so front (+Z) sits cleanly at u = 0.5, v = 0.5.
    const cx = size * 0.5;
    const cy = size * 0.5;

    // Warm sub-dermal cheek capillary blush (left & right malar zones)
    for (const s of [-1, 1]) {
      const gCheek = cCtx.createRadialGradient(
        cx + s * size * 0.085,
        cy + size * 0.045,
        size * 0.01,
        cx + s * size * 0.085,
        cy + size * 0.045,
        size * 0.085
      );
      gCheek.addColorStop(0, 'rgba(225, 132, 118, 0.22)');
      gCheek.addColorStop(0.6, 'rgba(218, 140, 125, 0.09)');
      gCheek.addColorStop(1, 'rgba(255, 255, 255, 0)');
      cCtx.fillStyle = gCheek;
      cCtx.fillRect(0, 0, size, size);
    }

    // Subtle warm nose tip & bridge flush
    const gNose = cCtx.createRadialGradient(cx, cy + size * 0.032, 4, cx, cy + size * 0.032, size * 0.055);
    gNose.addColorStop(0, 'rgba(226, 148, 132, 0.16)');
    gNose.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cCtx.fillStyle = gNose;
    cCtx.fillRect(0, 0, size, size);

    // Soft anatomical orbital eye-socket & under-jaw ambient occlusion shading
    for (const s of [-1, 1]) {
      const gOrbit = cCtx.createRadialGradient(
        cx + s * size * 0.055,
        cy - size * 0.012,
        size * 0.008,
        cx + s * size * 0.055,
        cy - size * 0.012,
        size * 0.052
      );
      gOrbit.addColorStop(0, 'rgba(132, 92, 84, 0.2)');
      gOrbit.addColorStop(0.7, 'rgba(155, 115, 102, 0.08)');
      gOrbit.addColorStop(1, 'rgba(255, 255, 255, 0)');
      cCtx.fillStyle = gOrbit;
      cCtx.fillRect(0, 0, size, size);
    }

    // Soft forehead slight golden warmth & lower-jaw cool shadow tone
    const gJaw = cCtx.createLinearGradient(0, cy + size * 0.08, 0, size);
    gJaw.addColorStop(0, 'rgba(150, 138, 132, 0)');
    gJaw.addColorStop(0.55, 'rgba(140, 126, 122, 0.12)');
    gJaw.addColorStop(1, 'rgba(110, 96, 94, 0.22)');
    cCtx.fillStyle = gJaw;
    cCtx.fillRect(0, 0, size, size);

    // T-zone roughness calibration (forehead, nose bridge, chin slightly sleeker ~0.44)
    const gTZone = rCtx.createRadialGradient(cx, cy - size * 0.05, 8, cx, cy - size * 0.02, size * 0.15);
    gTZone.addColorStop(0, 'rgba(112, 112, 112, 0.85)');
    gTZone.addColorStop(1, 'rgba(154, 154, 154, 0)');
    rCtx.fillStyle = gTZone;
    rCtx.fillRect(0, 0, size, size);

    // Subtle age-appropriate expression lines (forehead & nasolabial) for 'mature'
    if (ageTone === 'mature') {
      nCtx.strokeStyle = 'rgba(128, 156, 245, 0.45)';
      nCtx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        nCtx.beginPath();
        nCtx.moveTo(cx - size * 0.08, cy - size * 0.11 - i * 8);
        nCtx.quadraticCurveTo(cx, cy - size * 0.12 - i * 8, cx + size * 0.08, cy - size * 0.11 - i * 8);
        nCtx.stroke();
      }
    }
  }

  // Fine dermal micro-pores, subtle freckles & organic cellular variation
  const poreCount = isHead ? 3600 : 1200;
  const poreStrength = ageTone === 'mature' ? 1.25 : ageTone === 'youthful' ? 0.72 : 1.0;
  for (let i = 0; i < poreCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.65 + rand() * 1.45;
    // Albedo micro-speckle
    const warm = rand() > 0.48;
    cCtx.fillStyle = warm
      ? `rgba(255, 232, 218, ${(0.045 * poreStrength).toFixed(3)})`
      : `rgba(165, 108, 88, ${(0.042 * poreStrength).toFixed(3)})`;
    cCtx.fillRect(x, y, r, r);

    // Micro-pore normal pit (left-top light / right-bottom shadow)
    const dx = Math.round(128 + (rand() - 0.5) * 32 * poreStrength);
    const dy = Math.round(128 + (rand() - 0.5) * 32 * poreStrength);
    nCtx.fillStyle = `rgb(${dx},${dy},248)`;
    nCtx.fillRect(x, y, r, r);

    // Roughness micro-speckle
    const rv = Math.round(138 + rand() * 44);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, r + 0.5, r + 0.5);
  }

  const repeat = isHead ? 1 : 2;
  const suite: PBRTextureSuite = {
    map: configureColorTex(new THREE.CanvasTexture(colCanvas), repeat, repeat),
    normalMap: configureDataTex(new THREE.CanvasTexture(nrmCanvas), repeat, repeat),
    roughnessMap: configureDataTex(new THREE.CanvasTexture(rghCanvas), repeat, repeat),
  };
  skinSuiteCache.set(key, suite);
  return suite;
}

/**
 * Injects lightweight, physically plausible Subsurface Scattering (SSS) wrap-lighting &
 * backlit dermal warmth into MeshPhysicalMaterial without multi-pass render overhead.
 */
function attachSubsurfaceScatterShader(
  mat: THREE.MeshPhysicalMaterial,
  scatterHex: string,
  strength: number
) {
  const sssColor = new THREE.Color(scatterHex);
  mat.customProgramCacheKey = () => `zynora_sss_v1_${scatterHex}_${strength.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSssColor = { value: sssColor };
    shader.uniforms.uSssStrength = { value: strength };
    shader.fragmentShader =
      `uniform vec3 uSssColor;\nuniform float uSssStrength;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      vec3 sssViewDir = normalize(vViewPosition);
      float sssFresnel = pow(1.0 - max(dot(normalize(normal), sssViewDir), 0.0), 2.4);
      float sssLum = clamp(dot(reflectedLight.directDiffuse, vec3(0.3, 0.59, 0.11)), 0.0, 1.4);
      reflectedLight.directDiffuse += uSssColor * (uSssStrength * (0.14 + 0.42 * sssFresnel) * (0.45 + 0.55 * sssLum));
      `
    );
  };
}

export function createRealisticSkinMaterial(options: {
  skinTone: string;
  skinFinish: AvatarSkinFinishId;
  fantasyType: FantasyArchetypeId | null;
  fantasyGlowHex?: string;
  ageTone?: 'youthful' | 'prime' | 'mature';
  isHead?: boolean;
}): THREE.MeshPhysicalMaterial {
  const { skinTone, skinFinish, fantasyType, fantasyGlowHex, ageTone = 'prime', isHead = false } = options;
  const isStarborn = fantasyType === 'starborn';
  const isAetherKin = fantasyType === 'aether-kin';
  const isCrystalBeing = fantasyType === 'crystal-being';
  const isAncientGuardian = fantasyType === 'ancient-guardian';
  const skinSuite = getRealisticSkinTextures(ageTone, isHead);

  if (
    isStarborn ||
    isAetherKin ||
    isCrystalBeing ||
    skinFinish === 'crystalline' ||
    skinFinish === 'celestial'
  ) {
    const mat = new THREE.MeshPhysicalMaterial({
      color: skinTone,
      map: skinSuite?.map ?? null,
      normalMap: skinSuite?.normalMap ?? null,
      normalScale: new THREE.Vector2(0.18, 0.18),
      emissive: fantasyGlowHex ?? '#7C5CFF',
      emissiveIntensity:
        isCrystalBeing || skinFinish === 'crystalline' ? 0.24 : isAetherKin ? 0.18 : 0.2,
      roughness: isCrystalBeing || skinFinish === 'crystalline' ? 0.14 : 0.26,
      metalness: isCrystalBeing || skinFinish === 'crystalline' ? 0.16 : 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      iridescence: 0.88,
      transparent: isCrystalBeing,
      opacity: isCrystalBeing ? 0.92 : 1.0,
    });
    attachSubsurfaceScatterShader(mat, fantasyGlowHex ?? '#67E8F9', 0.34);
    return mat;
  }

  if (isAncientGuardian) {
    const armorSuite = getFabricPBRTextures('armor');
    return new THREE.MeshPhysicalMaterial({
      color: skinTone,
      map: armorSuite?.map ?? null,
      normalMap: armorSuite?.normalMap ?? null,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.44,
      metalness: 0.36,
      clearcoat: 0.45,
    });
  }

  // Lifelike Human & Organic Fantasy Skin (warm dermal SSS + micro-pore normal + calibrated roughness)
  const baseRoughness =
    skinFinish === 'bronze-glow'
      ? 0.44
      : skinFinish === 'porcelain'
        ? 0.5
        : fantasyType === 'sylvan'
          ? 0.68
          : 0.56;

  const mat = new THREE.MeshPhysicalMaterial({
    color: skinTone,
    map: skinSuite?.map ?? null,
    normalMap: skinSuite?.normalMap ?? null,
    normalScale: new THREE.Vector2(isHead ? 0.22 : 0.16, isHead ? 0.22 : 0.16),
    roughnessMap: skinSuite?.roughnessMap ?? null,
    roughness: baseRoughness,
    metalness: 0.0,
    specularIntensity: skinFinish === 'bronze-glow' ? 0.68 : 0.48,
    specularColor: new THREE.Color('#FFF2E6'),
    clearcoat: skinFinish === 'bronze-glow' ? 0.22 : skinFinish === 'porcelain' ? 0.1 : 0.04,
    clearcoatRoughness: 0.46,
    sheen: 0.34,
    sheenColor: new THREE.Color(fantasyType === 'sylvan' ? '#B9E8A8' : '#FFD6BE'),
    sheenRoughness: 0.58,
  });

  // Warm crimson-amber hemoglobin subsurface scatter (so ears, nose bridge, cheeks & fingers look genuinely alive)
  const sssTint =
    fantasyType === 'sylvan'
      ? '#74B86E'
      : fantasyType === 'shadow-walker'
        ? '#7C5CFF'
        : '#D95D42';
  attachSubsurfaceScatterShader(mat, sssTint, isHead ? 0.36 : 0.24);
  return mat;
}

/**
 * Generates a 256x256 high-detail striated radial iris texture with limbal ring,
 * collagen fibers, central heterochromia gold flecks, deep pupil, and upper lid shadow.
 */
export function getRealisticIrisTexture(
  eyeColorHex: string,
  eyeStyle: AvatarEyeStyleId = 'classic'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `${eyeColorHex.toLowerCase()}_${eyeStyle}`;
  const hit = irisTexCache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.48;
  const base = new THREE.Color(eyeColorHex);
  const darkLimbal = base.clone().multiplyScalar(0.24);
  const midFiber = base.clone().offsetHSL(0.015, 0.08, 0.04);
  const brightFiber = base.clone().offsetHSL(-0.02, 0.1, 0.22);
  const innerGold = base.clone().lerp(new THREE.Color('#D49B4B'), 0.45);
  const rand = createRng(9203);

  // Outer limbal dark ring + iris gradient
  const grad = ctx.createRadialGradient(cx, cy, maxR * 0.22, cx, cy, maxR);
  grad.addColorStop(0, `#${innerGold.getHexString()}`);
  grad.addColorStop(0.42, `#${base.getHexString()}`);
  grad.addColorStop(0.8, `#${midFiber.getHexString()}`);
  grad.addColorStop(0.92, `#${darkLimbal.getHexString()}`);
  grad.addColorStop(1, '#090D14');
  ctx.fillStyle = '#0B0F17';
  ctx.fillRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // 110 radial iris collagen fibers & crypt striations
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * Math.PI * 2 + (rand() - 0.5) * 0.03;
    const r0 = maxR * (0.28 + rand() * 0.1);
    const r1 = maxR * (0.76 + rand() * 0.16);
    ctx.strokeStyle =
      i % 3 === 0
        ? `rgba(${Math.round(brightFiber.r * 255)},${Math.round(brightFiber.g * 255)},${Math.round(brightFiber.b * 255)},0.48)`
        : i % 2 === 0
          ? `rgba(${Math.round(darkLimbal.r * 255)},${Math.round(darkLimbal.g * 255)},${Math.round(darkLimbal.b * 255)},0.44)`
          : `rgba(${Math.round(innerGold.r * 255)},${Math.round(innerGold.g * 255)},${Math.round(innerGold.b * 255)},0.34)`;
    ctx.lineWidth = 1.2 + rand() * 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a + (rand() - 0.5) * 0.06) * r1, cy + Math.sin(a + (rand() - 0.5) * 0.06) * r1);
    ctx.stroke();
  }

  // Collarette wavy ring around inner third
  ctx.strokeStyle = `rgba(${Math.round(innerGold.r * 255)},${Math.round(innerGold.g * 255)},${Math.round(innerGold.b * 255)},0.58)`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = maxR * (0.44 + Math.sin(a * 7) * 0.035);
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Fantasy / Cyber iris special motifs
  if (eyeStyle === 'luminous-rune' || eyeStyle === 'cyber') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.68, 0, Math.PI * 2);
    ctx.stroke();
  } else if (eyeStyle === 'starlight') {
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * maxR * 0.56, cy + Math.sin(a) * maxR * 0.56, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Deep realistic pupil with soft feathered edge
  const pupilGrad = ctx.createRadialGradient(cx, cy, maxR * 0.24, cx, cy, maxR * 0.34);
  pupilGrad.addColorStop(0, '#040508');
  pupilGrad.addColorStop(0.82, '#070A10');
  pupilGrad.addColorStop(1, 'rgba(7, 10, 16, 0)');
  ctx.fillStyle = pupilGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Soft natural upper-eyelid ambient shadow gradient on top of iris
  const lidShadow = ctx.createLinearGradient(0, cy - maxR, 0, cy + maxR * 0.25);
  lidShadow.addColorStop(0, 'rgba(8, 10, 18, 0.52)');
  lidShadow.addColorStop(0.42, 'rgba(8, 10, 18, 0.14)');
  lidShadow.addColorStop(1, 'rgba(8, 10, 18, 0)');
  ctx.fillStyle = lidShadow;
  ctx.fillRect(0, 0, size, size);

  const tex = configureColorTex(new THREE.CanvasTexture(c), 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  irisTexCache.set(key, tex);
  return tex;
}

/**
 * Generates an organic ivory sclera texture with soft corner warmth & subtle edge shadow.
 */
export function getRealisticScleraTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedScleraTex) return cachedScleraTex;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.52);
  grad.addColorStop(0, '#FAF8F5');
  grad.addColorStop(0.72, '#F0EAE4');
  grad.addColorStop(0.92, '#E2C9C2');
  grad.addColorStop(1, '#CFA49D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle top eyelid occlusion band
  const topOccl = ctx.createLinearGradient(0, 0, 0, size * 0.34);
  topOccl.addColorStop(0, 'rgba(60, 45, 48, 0.32)');
  topOccl.addColorStop(1, 'rgba(60, 45, 48, 0)');
  ctx.fillStyle = topOccl;
  ctx.fillRect(0, 0, size, size * 0.36);

  const tex = configureColorTex(new THREE.CanvasTexture(c), 1, 1);
  cachedScleraTex = tex;
  return tex;
}

/**
 * Generates 256x256 anisotropic fibrous hair strand albedo, normal, and roughness maps.
 */
export function getRealisticHairTextures(): PBRTextureSuite | null {
  if (typeof document === 'undefined') return null;
  if (cachedHairSuite) return cachedHairSuite;

  const size = 256;
  const rand = createRng(5521);
  const cCan = document.createElement('canvas');
  const nCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  cCan.width = nCan.width = rCan.width = size;
  cCan.height = nCan.height = rCan.height = size;
  const cCtx = cCan.getContext('2d');
  const nCtx = nCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  if (!cCtx || !nCtx || !rCtx) return null;

  cCtx.fillStyle = '#D4D4D4';
  cCtx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(106,106,106)';
  rCtx.fillRect(0, 0, size, size);

  // Fine layered longitudinal hair strands with subtle waviness
  for (let x = 0; x < size; x += 2) {
    const tone = Math.round(168 + rand() * 74);
    const nx = Math.round(104 + rand() * 48);
    const rv = Math.round(78 + rand() * 68);
    cCtx.strokeStyle = `rgb(${tone},${tone},${tone})`;
    cCtx.lineWidth = 1.1 + rand() * 1.2;
    nCtx.strokeStyle = `rgb(${nx},128,248)`;
    nCtx.lineWidth = 1.2;
    rCtx.strokeStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.lineWidth = 1.4;

    const amp = 1.2 + rand() * 2.2;
    const freq = 0.04 + rand() * 0.03;
    const phase = rand() * Math.PI * 2;

    cCtx.beginPath();
    nCtx.beginPath();
    rCtx.beginPath();
    for (let y = 0; y <= size; y += 16) {
      const ox = x + Math.sin(y * freq + phase) * amp;
      if (y === 0) {
        cCtx.moveTo(ox, y);
        nCtx.moveTo(ox, y);
        rCtx.moveTo(ox, y);
      } else {
        cCtx.lineTo(ox, y);
        nCtx.lineTo(ox, y);
        rCtx.lineTo(ox, y);
      }
    }
    cCtx.stroke();
    nCtx.stroke();
    rCtx.stroke();
  }

  // Root-to-tip depth + realistic dual Kajiya-Kay specular sheen band
  const depthGrad = cCtx.createLinearGradient(0, 0, 0, size);
  depthGrad.addColorStop(0, 'rgba(0,0,0,0.22)');
  depthGrad.addColorStop(0.28, 'rgba(255,255,255,0.22)');
  depthGrad.addColorStop(0.46, 'rgba(0,0,0,0.06)');
  depthGrad.addColorStop(0.68, 'rgba(255,255,255,0.12)');
  depthGrad.addColorStop(1, 'rgba(0,0,0,0.24)');
  cCtx.fillStyle = depthGrad;
  cCtx.fillRect(0, 0, size, size);

  cachedHairSuite = {
    map: configureColorTex(new THREE.CanvasTexture(cCan), 3, 2),
    normalMap: configureDataTex(new THREE.CanvasTexture(nCan), 3, 2),
    roughnessMap: configureDataTex(new THREE.CanvasTexture(rCan), 3, 2),
  };
  return cachedHairSuite;
}

/**
 * Generates 256x256 material-specific clothing PBR suites:
 * cotton, denim, leather, wool, silk, sportswear, armor — with realistic weave, folds & seam stitching.
 */
export function getFabricPBRTextures(fabric: ResolvedFabricType): PBRTextureSuite | null {
  if (typeof document === 'undefined') return null;
  const hit = fabricSuiteCache.get(fabric);
  if (hit) return hit;

  const size = 256;
  const rand = createRng(fabric.length * 1973 + fabric.charCodeAt(0) * 31);
  const cCan = document.createElement('canvas');
  const nCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  cCan.width = nCan.width = rCan.width = size;
  cCan.height = nCan.height = rCan.height = size;
  const cCtx = cCan.getContext('2d');
  const nCtx = nCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  if (!cCtx || !nCtx || !rCtx) return null;

  cCtx.fillStyle = '#E4E4E4';
  cCtx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(185,185,185)';
  rCtx.fillRect(0, 0, size, size);

  if (fabric === 'denim') {
    // 3x1 diagonal twill weave + double contrast topstitch seam
    for (let y = 0; y < size; y += 3) {
      for (let x = 0; x < size; x += 3) {
        const diag = ((x + y) / 3) % 4;
        const lum = diag === 0 ? 236 : diag === 1 ? 216 : diag === 2 ? 196 : 210;
        cCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
        cCtx.fillRect(x, y, 3, 3);
        nCtx.fillStyle = diag < 2 ? 'rgb(148,136,246)' : 'rgb(108,120,246)';
        nCtx.fillRect(x, y, 3, 3);
      }
    }
    // Tailored double stitch seam
    cCtx.fillStyle = 'rgba(255,235,190,0.45)';
    for (let x = 0; x < size; x += 10) {
      cCtx.fillRect(x, 124, 6, 2);
      cCtx.fillRect(x, 130, 6, 2);
    }
    nCtx.fillStyle = 'rgb(128,170,240)';
    nCtx.fillRect(0, 127, size, 2);
  } else if (fabric === 'leather') {
    // Organic pebbled leather grain + subtle fold shading
    cCtx.fillStyle = '#DEDEDE';
    cCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = 'rgb(96,96,96)';
    rCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.6 + rand() * 3.0;
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      nCtx.fillStyle = rand() > 0.5 ? 'rgb(152,146,242)' : 'rgb(104,112,242)';
      nCtx.beginPath();
      nCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      nCtx.fill();

      const rv = Math.round(74 + rand() * 44);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, r, r);
    }
    // Panel seam crease
    nCtx.fillStyle = 'rgb(128,84,238)';
    nCtx.fillRect(0, 126, size, 3);
  } else if (fabric === 'wool') {
    // Warm heather knit loops + soft fuzzy fibers
    rCtx.fillStyle = 'rgb(225,225,225)';
    rCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 6) {
      for (let x = 0; x < size; x += 6) {
        const lum = Math.round(196 + rand() * 46);
        cCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
        cCtx.fillRect(x, y, 5, 5);
        nCtx.fillStyle = (x + y) % 12 === 0 ? 'rgb(158,148,240)' : 'rgb(98,112,240)';
        nCtx.fillRect(x, y, 5, 5);
      }
    }
  } else if (fabric === 'silk') {
    // Ultra-fine luminous bias weave with soft specular fold ribbons
    const grad = cCtx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#EBEBEB');
    grad.addColorStop(0.35, '#DCDCDC');
    grad.addColorStop(0.65, '#F4F4F4');
    grad.addColorStop(1, '#E2E2E2');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = 'rgb(76,76,76)';
    rCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      nCtx.fillStyle = y % 4 === 0 ? 'rgb(134,132,252)' : 'rgb(122,124,252)';
      nCtx.fillRect(0, y, size, 1);
    }
  } else if (fabric === 'sportswear') {
    // Breathable hexagonal athletic micro-mesh
    rCtx.fillStyle = 'rgb(126,126,126)';
    rCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 6) {
      const offset = (y / 6) % 2 === 0 ? 0 : 3;
      for (let x = 0; x < size; x += 6) {
        cCtx.fillStyle = '#C9C9C9';
        cCtx.fillRect(x + offset, y, 2, 2);
        nCtx.fillStyle = 'rgb(142,142,244)';
        nCtx.fillRect(x + offset, y, 3, 3);
      }
    }
  } else if (fabric === 'armor') {
    // Directional brushed metal + forged bevel seam & rivets
    const grad = cCtx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#EFEFEF');
    grad.addColorStop(0.5, '#CFCFCF');
    grad.addColorStop(1, '#EAEAEA');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = 'rgb(62,62,62)';
    rCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      cCtx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.06)';
      cCtx.fillRect(0, y, size, 1);
      nCtx.fillStyle = y % 4 === 0 ? 'rgb(128,144,248)' : 'rgb(128,112,248)';
      nCtx.fillRect(0, y, size, 1);
    }
    nCtx.fillStyle = 'rgb(128,184,236)';
    nCtx.fillRect(0, 126, size, 2);
    nCtx.fillStyle = 'rgb(128,74,236)';
    nCtx.fillRect(0, 128, size, 2);
  } else {
    // Fine woven cotton twill + subtle tailoring fold
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const alt = ((x + y) / 4) % 2 === 0;
        cCtx.fillStyle = alt ? '#ECECEC' : '#DBDBDB';
        cCtx.fillRect(x, y, 4, 4);
        nCtx.fillStyle = alt ? 'rgb(140,134,248)' : 'rgb(116,122,248)';
        nCtx.fillRect(x, y, 4, 4);
      }
    }
    // Natural soft cloth fold highlight
    const fold = cCtx.createLinearGradient(0, 0, size, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0.04)');
    fold.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    fold.addColorStop(1, 'rgba(0,0,0,0.04)');
    cCtx.fillStyle = fold;
    cCtx.fillRect(0, 0, size, size);
  }

  const rep = fabric === 'armor' || fabric === 'silk' ? 2 : 4;
  const suite: PBRTextureSuite = {
    map: configureColorTex(new THREE.CanvasTexture(cCan), rep, rep),
    normalMap: configureDataTex(new THREE.CanvasTexture(nCan), rep, rep),
    roughnessMap: configureDataTex(new THREE.CanvasTexture(rCan), rep, rep),
  };
  fabricSuiteCache.set(fabric, suite);
  return suite;
}

export function resolveTopFabric(
  style: AvatarTopStyleId,
  override?: AvatarFabricMaterialId,
  isArmored = false
): ResolvedFabricType {
  if (override && override !== 'auto') return override;
  if (isArmored || style === 'runic-armor') return 'armor';
  if (style === 'dress' || style === 'arcane-robe') return 'silk';
  if (style === 'sport-jersey') return 'sportswear';
  if (style === 'blazer') return 'wool';
  return 'cotton';
}

export function resolveJacketFabric(
  style: AvatarJacketStyleId,
  override?: AvatarFabricMaterialId,
  isArmored = false
): ResolvedFabricType {
  if (override && override !== 'auto') return override;
  if (isArmored) return 'armor';
  if (style === 'bomber' || style === 'tech-coat') return 'leather';
  if (style === 'winter-coat') return 'wool';
  if (style === 'royal-mantle') return 'silk';
  if (style === 'vest') return 'sportswear';
  return 'cotton';
}

export function resolveBottomFabric(
  style: AvatarBottomStyleId,
  override?: AvatarFabricMaterialId,
  isArmored = false
): ResolvedFabricType {
  if (override && override !== 'auto') return override;
  if (isArmored || style === 'greaves') return 'armor';
  if (style === 'trousers') return 'denim';
  if (style === 'joggers' || style === 'shorts') return 'sportswear';
  if (style === 'skirt' || style === 'robe-hem') return 'silk';
  return 'cotton';
}

export function createFabricMaterial(options: {
  color: string;
  fabric: ResolvedFabricType;
  roughnessOverride?: number;
  metalnessOverride?: number;
  clearcoatOverride?: number;
  iridescence?: number;
}): THREE.MeshPhysicalMaterial {
  const { color, fabric, roughnessOverride, metalnessOverride, clearcoatOverride, iridescence = 0 } = options;
  const suite = getFabricPBRTextures(fabric);

  const presets: Record<
    ResolvedFabricType,
    { roughness: number; metalness: number; clearcoat: number; sheen: number; sheenRoughness: number; normalScale: number }
  > = {
    cotton: { roughness: 0.82, metalness: 0.02, clearcoat: 0.0, sheen: 0.36, sheenRoughness: 0.72, normalScale: 0.3 },
    denim: { roughness: 0.8, metalness: 0.03, clearcoat: 0.02, sheen: 0.25, sheenRoughness: 0.78, normalScale: 0.42 },
    leather: { roughness: 0.36, metalness: 0.08, clearcoat: 0.34, sheen: 0.14, sheenRoughness: 0.5, normalScale: 0.38 },
    wool: { roughness: 0.92, metalness: 0.0, clearcoat: 0.0, sheen: 0.68, sheenRoughness: 0.82, normalScale: 0.45 },
    silk: { roughness: 0.3, metalness: 0.08, clearcoat: 0.24, sheen: 0.82, sheenRoughness: 0.36, normalScale: 0.18 },
    sportswear: { roughness: 0.52, metalness: 0.08, clearcoat: 0.06, sheen: 0.28, sheenRoughness: 0.58, normalScale: 0.34 },
    armor: { roughness: 0.24, metalness: 0.86, clearcoat: 0.56, sheen: 0.08, sheenRoughness: 0.4, normalScale: 0.38 },
  };

  const p = presets[fabric];
  return new THREE.MeshPhysicalMaterial({
    color,
    map: suite?.map ?? null,
    normalMap: suite?.normalMap ?? null,
    normalScale: new THREE.Vector2(p.normalScale, p.normalScale),
    roughnessMap: suite?.roughnessMap ?? null,
    roughness: roughnessOverride ?? p.roughness,
    metalness: metalnessOverride ?? p.metalness,
    clearcoat: clearcoatOverride ?? p.clearcoat,
    clearcoatRoughness: fabric === 'armor' ? 0.18 : 0.38,
    sheen: p.sheen,
    sheenColor: new THREE.Color(color).offsetHSL(0, -0.05, 0.28),
    sheenRoughness: p.sheenRoughness,
    iridescence,
  });
}
