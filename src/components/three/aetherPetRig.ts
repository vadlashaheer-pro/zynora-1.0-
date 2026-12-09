import * as THREE from 'three';
import { PET_FINISHES } from '../../data/assets';
import type { PetAnimationCommand } from '../../data/platformRegistry';
import type { PetFinishId, PetMoodId } from '../../types/zynora';

export function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function normalizeAngleDelta(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.05,
      size / 2,
      size / 2,
      size * 0.48
    );
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.36)');
    grad.addColorStop(0.38, 'rgba(124, 92, 255, 0.24)');
    grad.addColorStop(0.72, 'rgba(6, 7, 13, 0.5)');
    grad.addColorStop(1, 'rgba(6, 7, 13, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface AetherPetRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftEarPivot: THREE.Group;
  rightEarPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  tailPivot: THREE.Group;
  haloMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  shadowPlane: THREE.Mesh;
  materials: {
    ceramicMat: THREE.MeshPhysicalMaterial;
    titaniumMat: THREE.MeshPhysicalMaterial;
    visorMat: THREE.MeshPhysicalMaterial;
    eyeMat: THREE.MeshStandardMaterial;
    accentGlowMat: THREE.MeshStandardMaterial;
    shadowPlaneMat: THREE.MeshBasicMaterial;
  };
  applyFinish: (finish: PetFinishId) => { accentHex: number; eyeHex: number };
  dispose: () => void;
}

export interface AetherAnimationInput {
  behavior: PetAnimationCommand;
  mood: PetMoodId;
  haloEnabled: boolean;
  posX: number;
  posZ: number;
  groundY: number;
  facingYaw: number;
  jumpHeight: number;
  moveSpeed: number;
  isRunning: boolean;
  walkPhase: number;
  autoOrbit?: boolean;
  presetActive?: boolean;
  enableMovement?: boolean;
  cameraPosition?: THREE.Vector3;
}

/**
 * Creates the exact articulated hierarchical 3D Aether companion rig.
 * Reused across the Pet Sanctuary viewport, Home preview, and Personal 3D World.
 */
export function createAetherPetRig(initialFinish: PetFinishId): AetherPetRig {
  const presetConfig = PET_FINISHES[initialFinish];

  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: presetConfig.bodyHex,
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: presetConfig.metalHex,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.3,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x060a16,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.92,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: presetConfig.eyeHex,
    emissive: presetConfig.eyeHex,
    emissiveIntensity: 2.3,
    roughness: 0.1,
    metalness: 0.0,
  });

  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: presetConfig.accentHex,
    emissive: presetConfig.accentHex,
    emissiveIntensity: 1.85,
    roughness: 0.18,
    metalness: 0.2,
  });

  const shadowTex = createContactShadowTexture();
  const shadowPlaneGeo = new THREE.PlaneGeometry(2.2, 2.2);
  const shadowPlaneMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;

  const root = new THREE.Group();
  root.position.set(0, 0.82, 0);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Head Pivot
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.34;
  bodyPivot.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.56, 36, 32);
  headGeo.scale(1.06, 0.92, 0.96);
  const headMesh = new THREE.Mesh(headGeo, ceramicMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const visorGeo = new THREE.SphereGeometry(
    0.51,
    32,
    24,
    -Math.PI * 0.35,
    Math.PI * 0.7,
    Math.PI * 0.25,
    Math.PI * 0.48
  );
  visorGeo.scale(1.06, 0.91, 1.02);
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.position.set(0, -0.02, 0.08);
  visorMesh.rotation.y = Math.PI / 2;
  headGroup.add(visorMesh);

  const eyeGeo = new THREE.CapsuleGeometry(0.068, 0.075, 10, 16);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.18, 0.01, 0.51);
  leftEye.rotation.z = 0.08;
  headGroup.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.18, 0.01, 0.51);
  rightEye.rotation.z = -0.08;
  headGroup.add(rightEye);

  // Articulated Ears
  const earShape = new THREE.Shape();
  earShape.moveTo(0, 0);
  earShape.quadraticCurveTo(0.14, 0.42, 0.44, 0.68);
  earShape.quadraticCurveTo(0.24, 0.16, 0.16, -0.06);
  earShape.closePath();

  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  earGeo.center();

  const inlayGeo = new THREE.CapsuleGeometry(0.014, 0.26, 6, 10);

  const leftEarPivot = new THREE.Group();
  leftEarPivot.position.set(-0.46, 0.34, -0.04);
  headGroup.add(leftEarPivot);
  const leftEar = new THREE.Mesh(earGeo, titaniumMat);
  leftEar.position.set(-0.1, 0.04, 0);
  leftEar.rotation.set(0.18, -0.25, 0.78);
  leftEar.scale.set(-1, 1, 1);
  leftEar.castShadow = true;
  leftEarPivot.add(leftEar);
  const leftInlay = new THREE.Mesh(inlayGeo, eyeMat);
  leftInlay.position.set(-0.13, 0.08, 0.06);
  leftInlay.rotation.z = 0.72;
  leftEarPivot.add(leftInlay);

  const rightEarPivot = new THREE.Group();
  rightEarPivot.position.set(0.46, 0.34, -0.04);
  headGroup.add(rightEarPivot);
  const rightEar = new THREE.Mesh(earGeo, titaniumMat);
  rightEar.position.set(0.1, 0.04, 0);
  rightEar.rotation.set(0.18, 0.25, -0.78);
  rightEar.castShadow = true;
  rightEarPivot.add(rightEar);
  const rightInlay = new THREE.Mesh(inlayGeo, eyeMat);
  rightInlay.position.set(0.13, 0.08, 0.06);
  rightInlay.rotation.z = -0.72;
  rightEarPivot.add(rightInlay);

  // Torso Hull
  const torsoPoints = [
    new THREE.Vector2(0.01, -0.44),
    new THREE.Vector2(0.16, -0.38),
    new THREE.Vector2(0.32, -0.18),
    new THREE.Vector2(0.37, 0.05),
    new THREE.Vector2(0.28, 0.22),
    new THREE.Vector2(0.01, 0.26),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPoints, 36);
  const torsoMesh = new THREE.Mesh(torsoGeo, ceramicMat);
  torsoMesh.position.y = -0.34;
  torsoMesh.castShadow = true;
  bodyPivot.add(torsoMesh);

  const collarGeo = new THREE.TorusGeometry(0.31, 0.032, 14, 40);
  const collarMesh = new THREE.Mesh(collarGeo, titaniumMat);
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.y = -0.14;
  bodyPivot.add(collarMesh);

  const coreGeo = new THREE.OctahedronGeometry(0.1, 0);
  const coreMesh = new THREE.Mesh(coreGeo, eyeMat);
  coreMesh.position.set(0, -0.28, 0.34);
  bodyPivot.add(coreMesh);

  // Articulated Wing-Arms
  const armGeo = new THREE.CapsuleGeometry(0.065, 0.24, 10, 16);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.42, -0.22, -0.02);
  bodyPivot.add(leftArmPivot);
  const leftWing = new THREE.Mesh(armGeo, titaniumMat);
  leftWing.position.set(-0.06, -0.12, 0);
  leftWing.rotation.z = 0.38;
  leftWing.castShadow = true;
  leftArmPivot.add(leftWing);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.42, -0.22, -0.02);
  bodyPivot.add(rightArmPivot);
  const rightWing = new THREE.Mesh(armGeo, titaniumMat);
  rightWing.position.set(0.06, -0.12, 0);
  rightWing.rotation.z = -0.38;
  rightWing.castShadow = true;
  rightArmPivot.add(rightWing);

  // Articulated Stride Legs/Foot Pods
  const legGeo = new THREE.CapsuleGeometry(0.062, 0.14, 8, 14);
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.16, -0.66, 0.02);
  bodyPivot.add(leftLegPivot);
  const leftLeg = new THREE.Mesh(legGeo, titaniumMat);
  leftLeg.position.set(0, -0.08, 0);
  leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.16, -0.66, 0.02);
  bodyPivot.add(rightLegPivot);
  const rightLeg = new THREE.Mesh(legGeo, titaniumMat);
  rightLeg.position.set(0, -0.08, 0);
  rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);

  // Articulated Luminous Tail Fin
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.52, -0.28);
  bodyPivot.add(tailPivot);
  const tailGeo = new THREE.ConeGeometry(0.085, 0.36, 12);
  const tailMesh = new THREE.Mesh(tailGeo, accentGlowMat);
  tailMesh.rotation.x = -Math.PI * 0.62;
  tailMesh.position.set(0, -0.04, -0.16);
  tailPivot.add(tailMesh);

  // Orbiting Electric Halo
  const haloGeo = new THREE.TorusGeometry(0.42, 0.022, 16, 64);
  const haloMesh = new THREE.Mesh(haloGeo, accentGlowMat);
  haloMesh.rotation.x = Math.PI / 2 + 0.14;
  haloMesh.position.y = 1.06;
  bodyPivot.add(haloMesh);

  const thrusterGeo = new THREE.TorusGeometry(0.18, 0.016, 12, 40);
  const thrusterMesh = new THREE.Mesh(thrusterGeo, eyeMat);
  thrusterMesh.rotation.x = Math.PI / 2;
  thrusterMesh.position.y = -0.78;
  bodyPivot.add(thrusterMesh);

  const geometries: THREE.BufferGeometry[] = [
    shadowPlaneGeo,
    headGeo,
    visorGeo,
    eyeGeo,
    earGeo,
    inlayGeo,
    torsoGeo,
    collarGeo,
    coreGeo,
    armGeo,
    legGeo,
    tailGeo,
    haloGeo,
    thrusterGeo,
  ];

  const applyFinish = (finish: PetFinishId) => {
    const cfg = PET_FINISHES[finish];
    ceramicMat.color.setHex(cfg.bodyHex);
    titaniumMat.color.setHex(cfg.metalHex);
    accentGlowMat.color.setHex(cfg.accentHex);
    accentGlowMat.emissive.setHex(cfg.accentHex);
    eyeMat.color.setHex(cfg.eyeHex);
    eyeMat.emissive.setHex(cfg.eyeHex);
    return { accentHex: cfg.accentHex, eyeHex: cfg.eyeHex };
  };

  const dispose = () => {
    shadowTex.dispose();
    geometries.forEach((g) => g.dispose());
    ceramicMat.dispose();
    titaniumMat.dispose();
    visorMat.dispose();
    eyeMat.dispose();
    accentGlowMat.dispose();
    shadowPlaneMat.dispose();
  };

  return {
    root,
    bodyPivot,
    headGroup,
    leftEye,
    rightEye,
    leftEarPivot,
    rightEarPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    tailPivot,
    haloMesh,
    coreMesh,
    shadowPlane,
    materials: {
      ceramicMat,
      titaniumMat,
      visorMat,
      eyeMat,
      accentGlowMat,
      shadowPlaneMat,
    },
    applyFinish,
    dispose,
  };
}

/**
 * Shared frame-rate independent animation controller for the articulated Aether rig.
 * Handles all 12 animation states (idle, walk, run, jump, wave, think, listen,
 * celebrate, sit, sleep, follow, stop), stride kinematics, facial blinking, and halo spin.
 */
export function updateAetherPetAnimation(
  rig: AetherPetRig,
  input: AetherAnimationInput,
  delta: number,
  elapsed: number
): number {
  rig.haloMesh.visible = input.haloEnabled;

  const baseOffset =
    input.behavior === 'sleep' ? 0.48 : input.behavior === 'sit' ? 0.58 : 0.82;
  const baseY = input.groundY + baseOffset;

  const bobSpeed =
    input.moveSpeed > 0.1
      ? input.isRunning
        ? 12
        : 7.5
      : input.behavior === 'sleep'
        ? 0.9
        : input.mood === 'playful'
          ? 2.5
          : 1.65;
  const bobAmp =
    input.moveSpeed > 0.1
      ? input.isRunning
        ? 0.08
        : 0.045
      : input.behavior === 'sleep'
        ? 0.02
        : input.behavior === 'sit'
          ? 0.025
          : 0.06;

  rig.root.position.x = input.posX;
  rig.root.position.z = input.posZ;
  rig.root.position.y = THREE.MathUtils.damp(
    rig.root.position.y,
    baseY + input.jumpHeight + Math.sin(elapsed * bobSpeed) * bobAmp,
    14,
    delta
  );

  let nextYaw = input.facingYaw;
  if (input.enableMovement) {
    if ((input.behavior === 'wave' || input.behavior === 'listen') && input.cameraPosition) {
      const lookCamYaw = Math.atan2(
        input.cameraPosition.x - input.posX,
        input.cameraPosition.z - input.posZ
      );
      nextYaw += normalizeAngleDelta(nextYaw, lookCamYaw) * (1 - Math.exp(-8 * delta));
    } else if (input.behavior === 'celebrate') {
      nextYaw += delta * 5.2;
    }
    rig.root.rotation.y = nextYaw;
  } else if (input.autoOrbit && !input.presetActive) {
    rig.root.rotation.y += delta * 0.28;
    nextYaw = rig.root.rotation.y;
  }

  // Contact shadow tracking
  rig.shadowPlane.position.x = input.posX;
  rig.shadowPlane.position.z = input.posZ;
  rig.shadowPlane.position.y = input.groundY + 0.03;
  const shadowScale = Math.max(0.55, 1 - input.jumpHeight * 0.28);
  rig.shadowPlane.scale.set(shadowScale, shadowScale, 1);

  // Body lean
  const targetBodyLean =
    input.moveSpeed > 0.1
      ? input.isRunning
        ? 0.24
        : 0.11
      : input.behavior === 'sleep'
        ? 0.35
        : input.behavior === 'listen'
          ? 0.1
          : 0;
  rig.bodyPivot.rotation.x = THREE.MathUtils.damp(
    rig.bodyPivot.rotation.x,
    targetBodyLean,
    8,
    delta
  );

  // Head animation
  const targetHeadZ =
    input.behavior === 'think'
      ? 0.22
      : input.behavior === 'listen'
        ? -0.14
        : input.behavior === 'wave'
          ? -0.12
          : input.behavior === 'sleep'
            ? 0.18
            : input.mood === 'curious'
              ? Math.sin(elapsed * 0.9) * 0.14
              : 0;
  const targetHeadX =
    input.behavior === 'sleep' ? 0.32 : input.behavior === 'think' ? -0.1 : 0;
  const targetHeadY =
    input.moveSpeed > 0.1
      ? 0
      : input.behavior === 'sleep'
        ? 0
        : Math.sin(elapsed * 0.7) * 0.15;
  rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, targetHeadZ, 7, delta);
  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targetHeadX, 7, delta);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targetHeadY, 6, delta);

  // Ear expressiveness
  const earLift =
    input.behavior === 'listen'
      ? 0.24
      : input.behavior === 'sleep'
        ? -0.35
        : Math.sin(elapsed * 2.1) * 0.05;
  rig.leftEarPivot.rotation.z = THREE.MathUtils.damp(
    rig.leftEarPivot.rotation.z,
    -earLift,
    8,
    delta
  );
  rig.rightEarPivot.rotation.z = THREE.MathUtils.damp(
    rig.rightEarPivot.rotation.z,
    earLift,
    8,
    delta
  );

  // Arm articulation
  let targetLeftArmX = 0;
  let targetLeftArmZ = 0;
  let targetRightArmX = 0;
  let targetRightArmZ = 0;

  if (input.behavior === 'wave') {
    targetRightArmZ = 2.15 + Math.sin(elapsed * 11) * 0.32;
    targetRightArmX = -0.35;
    targetLeftArmZ = -0.15;
  } else if (input.behavior === 'celebrate') {
    targetLeftArmZ = -2.1 + Math.sin(elapsed * 10) * 0.2;
    targetRightArmZ = 2.1 - Math.sin(elapsed * 10) * 0.2;
  } else if (input.behavior === 'think') {
    targetRightArmX = -0.95;
    targetRightArmZ = 0.55;
  } else if (input.moveSpeed > 0.1) {
    const swing = Math.sin(input.walkPhase) * (input.isRunning ? 0.72 : 0.45);
    targetLeftArmX = swing;
    targetRightArmX = -swing;
  } else if (input.behavior === 'sleep') {
    targetLeftArmZ = 0.22;
    targetRightArmZ = -0.22;
  } else {
    targetLeftArmZ = Math.sin(elapsed * 1.8) * 0.06;
    targetRightArmZ = -Math.sin(elapsed * 1.8) * 0.06;
  }

  rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(
    rig.leftArmPivot.rotation.x,
    targetLeftArmX,
    11,
    delta
  );
  rig.leftArmPivot.rotation.z = THREE.MathUtils.damp(
    rig.leftArmPivot.rotation.z,
    targetLeftArmZ,
    11,
    delta
  );
  rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
    rig.rightArmPivot.rotation.x,
    targetRightArmX,
    11,
    delta
  );
  rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(
    rig.rightArmPivot.rotation.z,
    targetRightArmZ,
    11,
    delta
  );

  // Leg stride articulation
  const legSwing =
    input.jumpHeight > 0.08
      ? 0.55
      : input.behavior === 'sit' || input.behavior === 'sleep'
        ? -1.1
        : input.moveSpeed > 0.1
          ? Math.sin(input.walkPhase) * (input.isRunning ? 0.85 : 0.55)
          : 0;
  const leftLegTarget =
    input.behavior === 'sit' || input.behavior === 'sleep' || input.jumpHeight > 0.08
      ? legSwing
      : -legSwing;
  const rightLegTarget = legSwing;
  rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(
    rig.leftLegPivot.rotation.x,
    leftLegTarget,
    12,
    delta
  );
  rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(
    rig.rightLegPivot.rotation.x,
    rightLegTarget,
    12,
    delta
  );

  // Tail wag
  const wagFreq =
    input.behavior === 'celebrate' || input.behavior === 'follow'
      ? 11
      : input.moveSpeed > 0.1
        ? 6
        : 2;
  const wagAmp =
    input.behavior === 'sleep' ? 0.04 : input.behavior === 'celebrate' ? 0.55 : 0.22;
  rig.tailPivot.rotation.y = Math.sin(elapsed * wagFreq) * wagAmp;

  // Expressive eyes & blink cycle
  const blinkPhase = elapsed % 4.2;
  const eyeScaleY =
    input.behavior === 'sleep'
      ? 0.1
      : blinkPhase > 4.02 && blinkPhase < 4.16
        ? 0.12
        : input.behavior === 'celebrate' || input.mood === 'playful'
          ? 1.18
          : input.behavior === 'think' || input.mood === 'focused'
            ? 0.7
            : 1.0;
  rig.leftEye.scale.y = THREE.MathUtils.damp(rig.leftEye.scale.y, eyeScaleY, 16, delta);
  rig.rightEye.scale.y = THREE.MathUtils.damp(rig.rightEye.scale.y, eyeScaleY, 16, delta);
  rig.materials.eyeMat.emissiveIntensity = THREE.MathUtils.damp(
    rig.materials.eyeMat.emissiveIntensity,
    input.behavior === 'sleep' ? 0.45 : input.behavior === 'listen' ? 3.2 : 2.3,
    8,
    delta
  );

  // Halo & core crystal
  const haloSpeed =
    input.behavior === 'think' ? 3.2 : input.behavior === 'celebrate' ? 4.0 : 0.65;
  rig.haloMesh.rotation.z += delta * haloSpeed;
  rig.haloMesh.position.y = 1.06 + Math.sin(elapsed * 2.1) * 0.025;
  rig.coreMesh.rotation.y += delta * (input.behavior === 'think' ? 3.5 : 1.1);

  return nextYaw;
}
