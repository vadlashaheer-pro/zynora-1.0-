import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type {
  AiPetProfile,
  AvatarAnimationId,
  AvatarExpressionId,
  PetMotionId,
  UserAvatarProfile,
} from '../../types/characters';
import {
  characterGlbCache,
  createPlayableCharacterAdapter,
  type CachedGlbEntry,
  type PlayableCharacterAdapter,
} from '../../world/characterAdapter';
import { detectSoftwareGl } from './aetherPetRig';
import { loadGlbCharacterFromFile, type LoadedGlbModel } from './modelAssetLoader';
import {
  createPetSpeciesRig,
  updateSpeciesPetAnimation,
  type PetSpeciesRig,
} from './petSpeciesRig';

export type StudioCameraFocus =
  | 'full'
  | 'portrait'
  | 'outfit'
  | 'footwear'
  | 'front'
  | 'side-left'
  | 'side-right'
  | 'back';

export type StudioLightingPreset =
  | 'studio'
  | 'portrait'
  | 'golden'
  | 'noir'
  | 'gallery'
  | 'valley'
  | 'arcane'
  | 'cyber';
export type StudioGraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export interface CharacterStudioViewportHandle {
  rotateBy: (radians: number) => void;
  zoomBy: (deltaDistance: number) => void;
  setCameraFocus: (focus: StudioCameraFocus) => void;
  resetCamera: () => void;
  loadCustomGlb: (file: File) => Promise<CachedGlbEntry | null>;
  clearCustomGlb: () => void;
}

interface CharacterStudioViewport3DProps {
  mode: 'avatar' | 'pet';
  avatar?: UserAvatarProfile;
  pet?: AiPetProfile;
  avatarAnimation?: AvatarAnimationId;
  avatarExpression?: AvatarExpressionId;
  petMotion?: PetMotionId;
  lightingPreset?: StudioLightingPreset;
  graphicsQuality?: StudioGraphicsQuality;
  shadowsEnabled?: boolean;
  reflectionsEnabled?: boolean;
  particlesEnabled?: boolean;
  autoTurntable?: boolean;
  className?: string;
  onGlbStatusChange?: (status: string | null) => void;
  onRigInfoChange?: (info: {
    sourceType: 'procedural' | 'glb';
    summary: string;
    boneCount: number;
    clipNames: string[];
  }) => void;
}

const LIGHTING_CONFIGS: Record<
  StudioLightingPreset,
  {
    bg: string;
    floor: string;
    hemiSky: string;
    hemiGround: string;
    hemiInt: number;
    keyColor: string;
    keyInt: number;
    rimColor: string;
    rimInt: number;
    fillColor: string;
    ringColor: string;
    archColor: string;
  }
> = {
  studio: {
    bg: '#080C1B',
    floor: '#080C1B',
    hemiSky: '#B8DAFF',
    hemiGround: '#18203B',
    hemiInt: 1.28,
    keyColor: '#FFF5E6',
    keyInt: 2.3,
    rimColor: '#7C5CFF',
    rimInt: 1.55,
    fillColor: '#22D3EE',
    ringColor: '#22D3EE',
    archColor: '#7C5CFF',
  },
  portrait: {
    bg: '#14151D',
    floor: '#171923',
    hemiSky: '#FFF6EC',
    hemiGround: '#2C282B',
    hemiInt: 1.42,
    keyColor: '#FFEAD2',
    keyInt: 2.45,
    rimColor: '#C7DCFF',
    rimInt: 1.4,
    fillColor: '#FFDCC2',
    ringColor: '#E5B88B',
    archColor: '#94A3B8',
  },
  golden: {
    bg: '#1E1721',
    floor: '#201822',
    hemiSky: '#FFD4A6',
    hemiGround: '#302334',
    hemiInt: 1.35,
    keyColor: '#FFC480',
    keyInt: 2.65,
    rimColor: '#8FB8FF',
    rimInt: 1.35,
    fillColor: '#FFA866',
    ringColor: '#F59E0B',
    archColor: '#FB923C',
  },
  noir: {
    bg: '#06070B',
    floor: '#08090F',
    hemiSky: '#7D92B8',
    hemiGround: '#0B0D14',
    hemiInt: 0.78,
    keyColor: '#F1F5FF',
    keyInt: 2.55,
    rimColor: '#38BDF8',
    rimInt: 2.2,
    fillColor: '#64748B',
    ringColor: '#94A3B8',
    archColor: '#475569',
  },
  gallery: {
    bg: '#171C2A',
    floor: '#1B2233',
    hemiSky: '#F8FAFC',
    hemiGround: '#334155',
    hemiInt: 1.5,
    keyColor: '#FFFFFF',
    keyInt: 2.4,
    rimColor: '#FCD34D',
    rimInt: 1.25,
    fillColor: '#E2E8F0',
    ringColor: '#F59E0B',
    archColor: '#94A3B8',
  },
  valley: {
    bg: '#16273B',
    floor: '#172A32',
    hemiSky: '#CBE6FF',
    hemiGround: '#3E5338',
    hemiInt: 1.4,
    keyColor: '#FFF2CC',
    keyInt: 2.5,
    rimColor: '#60A5FA',
    rimInt: 1.15,
    fillColor: '#FDE68A',
    ringColor: '#34D399',
    archColor: '#38BDF8',
  },
  arcane: {
    bg: '#100824',
    floor: '#0D071D',
    hemiSky: '#C4B5FD',
    hemiGround: '#1B103A',
    hemiInt: 1.12,
    keyColor: '#F0E7FF',
    keyInt: 2.0,
    rimColor: '#EC4899',
    rimInt: 1.85,
    fillColor: '#A78BFA',
    ringColor: '#A78BFA',
    archColor: '#EC4899',
  },
  cyber: {
    bg: '#050B16',
    floor: '#060D1A',
    hemiSky: '#67E8F9',
    hemiGround: '#1E1B4B',
    hemiInt: 1.15,
    keyColor: '#E0F2FE',
    keyInt: 2.1,
    rimColor: '#F43F5E',
    rimInt: 1.9,
    fillColor: '#22D3EE',
    ringColor: '#06B6D4',
    archColor: '#F43F5E',
  },
};

// Reusable scratch objects (zero per-frame allocations)
const _offsetVec = new THREE.Vector3();
const _spherical = new THREE.Spherical();

export const CharacterStudioViewport3D = React.forwardRef<
  CharacterStudioViewportHandle,
  CharacterStudioViewport3DProps
>(function CharacterStudioViewport3D(
  {
    mode,
    avatar,
    pet,
    avatarAnimation = 'idle',
    avatarExpression,
    petMotion = 'idle',
    lightingPreset = 'studio',
    graphicsQuality = 'high',
    shadowsEnabled = true,
    reflectionsEnabled = true,
    particlesEnabled = true,
    autoTurntable = false,
    className = 'h-[520px] w-full',
    onGlbStatusChange,
    onRigInfoChange,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [loadingGlb, setLoadingGlb] = useState(false);

  const avatarAnimRef = useRef<AvatarAnimationId>(avatarAnimation);
  const avatarExprRef = useRef<AvatarExpressionId | undefined>(
    avatarExpression ?? avatar?.appearance.expression
  );
  const petMotionRef = useRef<PetMotionId>(petMotion);
  const autoTurnRef = useRef<boolean>(autoTurntable);
  const onRigInfoRef = useRef(onRigInfoChange);
  avatarAnimRef.current = avatarAnimation;
  avatarExprRef.current = avatarExpression ?? avatar?.appearance.expression;
  petMotionRef.current = petMotion;
  autoTurnRef.current = autoTurntable;
  onRigInfoRef.current = onRigInfoChange;

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const isSoftGlRef = useRef<boolean>(false);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const envTexRef = useRef<THREE.Texture | null>(null);
  const holderRef = useRef<THREE.Group | null>(null);
  const avatarAdapterRef = useRef<PlayableCharacterAdapter | null>(null);
  const petRigRef = useRef<PetSpeciesRig | null>(null);
  const customPetGlbRef = useRef<LoadedGlbModel | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // Dynamic lighting refs
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const keyRef = useRef<THREE.DirectionalLight | null>(null);
  const rimRef = useRef<THREE.DirectionalLight | null>(null);
  const fillRef = useRef<THREE.PointLight | null>(null);
  const beautyLightRef = useRef<THREE.PointLight | null>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const archMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const floorMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  // Unified spherical camera transition targets (eliminates OrbitControls vs holder rotation conflicts)
  const defaultDist = mode === 'avatar' ? 3.35 : 2.55;
  const defaultTargetY = mode === 'avatar' ? 0.96 : 0.56;
  const defaultPolar = Math.PI * 0.44;

  const targetAzimuthRef = useRef<number>(0);
  const targetPolarRef = useRef<number>(defaultPolar);
  const targetDistRef = useRef<number>(defaultDist);
  const targetLookYRef = useRef<number>(defaultTargetY);
  const transitionActiveRef = useRef<boolean>(false);

  const syncTargetsFromCurrentCamera = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    _offsetVec.copy(cam.position).sub(ctrl.target);
    _spherical.setFromVector3(_offsetVec);
    targetAzimuthRef.current = _spherical.theta;
    targetPolarRef.current = _spherical.phi;
    targetDistRef.current = _spherical.radius;
    targetLookYRef.current = ctrl.target.y;
  };

  const rebuildCharacter = () => {
    const holder = holderRef.current;
    if (!holder) return;

    if (mode === 'avatar') {
      if (avatarAdapterRef.current) {
        holder.remove(avatarAdapterRef.current.root);
        avatarAdapterRef.current.dispose();
        avatarAdapterRef.current = null;
      }
      if (avatar) {
        const adapter = createPlayableCharacterAdapter(avatar);
        adapter.root.traverse((obj) => {
          if (obj.name === 'zynora-aura-vfx') obj.visible = particlesEnabled;
        });
        avatarAdapterRef.current = adapter;
        holder.add(adapter.root);
        onRigInfoRef.current?.({
          sourceType: adapter.sourceType,
          summary: adapter.rigSummary,
          boneCount: adapter.boneCount,
          clipNames: adapter.clipNames,
        });
      }
      return;
    }

    if (customPetGlbRef.current) return;
    if (petRigRef.current) {
      holder.remove(petRigRef.current.root);
      petRigRef.current.dispose();
      petRigRef.current = null;
    }
    if (pet) {
      const rig = createPetSpeciesRig(pet);
      if (rig.skinParticles) rig.skinParticles.visible = particlesEnabled;
      petRigRef.current = rig;
      holder.add(rig.root);
    }
  };

  useImperativeHandle(ref, () => ({
    rotateBy(radians: number) {
      if (!transitionActiveRef.current) {
        syncTargetsFromCurrentCamera();
      }
      // Rotating the character clockwise moves the camera counter-clockwise around the character
      targetAzimuthRef.current -= radians;
      transitionActiveRef.current = true;
    },
    zoomBy(deltaDistance: number) {
      if (!transitionActiveRef.current) {
        syncTargetsFromCurrentCamera();
      }
      const minD = mode === 'avatar' ? 0.92 : 1.3;
      const maxD = mode === 'avatar' ? 5.6 : 4.4;
      targetDistRef.current = Math.max(minD, Math.min(maxD, targetDistRef.current + deltaDistance));
      transitionActiveRef.current = true;
    },
    setCameraFocus(focus: StudioCameraFocus) {
      syncTargetsFromCurrentCamera();
      if (focus === 'front') {
        targetAzimuthRef.current = 0;
        targetPolarRef.current = defaultPolar;
      } else if (focus === 'side-right') {
        targetAzimuthRef.current = Math.PI * 0.5;
        targetPolarRef.current = defaultPolar;
      } else if (focus === 'side-left') {
        targetAzimuthRef.current = -Math.PI * 0.5;
        targetPolarRef.current = defaultPolar;
      } else if (focus === 'back') {
        targetAzimuthRef.current = Math.PI;
        targetPolarRef.current = defaultPolar;
      } else if (mode === 'avatar' && focus === 'portrait') {
        targetAzimuthRef.current = 0.08;
        targetPolarRef.current = Math.PI * 0.485;
        targetDistRef.current = 1.18;
        targetLookYRef.current = 1.56;
      } else if (mode === 'avatar' && focus === 'outfit') {
        targetAzimuthRef.current = 0.22;
        targetPolarRef.current = Math.PI * 0.45;
        targetDistRef.current = 2.42;
        targetLookYRef.current = 1.1;
      } else if (mode === 'avatar' && focus === 'footwear') {
        targetAzimuthRef.current = 0.35;
        targetPolarRef.current = Math.PI * 0.46;
        targetDistRef.current = 2.1;
        targetLookYRef.current = 0.42;
      } else {
        targetAzimuthRef.current = 0;
        targetPolarRef.current = defaultPolar;
        targetDistRef.current = defaultDist;
        targetLookYRef.current = defaultTargetY;
      }
      transitionActiveRef.current = true;
    },
    resetCamera() {
      targetAzimuthRef.current = 0;
      targetPolarRef.current = defaultPolar;
      targetDistRef.current = defaultDist;
      targetLookYRef.current = defaultTargetY;
      transitionActiveRef.current = true;
    },
    async loadCustomGlb(file: File) {
      const holder = holderRef.current;
      if (!holder) return null;
      setLoadingGlb(true);
      try {
        if (mode === 'avatar') {
          const cached = await characterGlbCache.loadFromFile(file, 1.76);
          onGlbStatusChange?.(
            `Loaded GLB: ${cached.fileName} (${cached.boneCount} bones, ${cached.clipNames.length} clips)`
          );
          return cached;
        } else {
          const loaded = await loadGlbCharacterFromFile(file, 1.05);
          if (petRigRef.current) {
            holder.remove(petRigRef.current.root);
            petRigRef.current.dispose();
            petRigRef.current = null;
          }
          if (customPetGlbRef.current) {
            holder.remove(customPetGlbRef.current.scene);
            customPetGlbRef.current.dispose();
          }
          customPetGlbRef.current = loaded;
          holder.add(loaded.scene);
          onGlbStatusChange?.(`Loaded local GLB: ${file.name}`);
          return null;
        }
      } finally {
        setLoadingGlb(false);
      }
    },
    clearCustomGlb() {
      if (mode === 'pet') {
        const holder = holderRef.current;
        if (holder && customPetGlbRef.current) {
          holder.remove(customPetGlbRef.current.scene);
          customPetGlbRef.current.dispose();
          customPetGlbRef.current = null;
          onGlbStatusChange?.(null);
          rebuildCharacter();
        }
      } else {
        onGlbStatusChange?.(null);
      }
    },
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    isSoftGlRef.current = isSoftwareGl;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }
    rendererRef.current = renderer;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    const prCap =
      graphicsQuality === 'low'
        ? 1
        : graphicsQuality === 'medium'
          ? 1.25
          : graphicsQuality === 'ultra'
            ? 2
            : 1.5;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, prCap));
    renderer.shadowMap.enabled = !isSoftwareGl && shadowsEnabled && graphicsQuality !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 520);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const lp = LIGHTING_CONFIGS[lightingPreset];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(lp.bg);
    scene.fog = new THREE.FogExp2(lp.bg, 0.052);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    envTexRef.current = envTex;
    scene.environment = reflectionsEnabled ? envTex : null;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 640) / (container.clientHeight || 520),
      0.1,
      40
    );
    _spherical.set(defaultDist, defaultPolar, 0);
    camera.position.setFromSpherical(_spherical);
    camera.position.y += defaultTargetY;
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, defaultTargetY, 0);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.9;
    controls.autoRotateSpeed = 2.2;
    controls.minDistance = mode === 'avatar' ? 0.92 : 1.3;
    controls.maxDistance = mode === 'avatar' ? 5.6 : 4.4;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.update();
    controlsRef.current = controls;

    // 3-point studio lighting rig
    const hemi = new THREE.HemisphereLight(lp.hemiSky, lp.hemiGround, lp.hemiInt);
    scene.add(hemi);
    hemiRef.current = hemi;

    const keyLight = new THREE.DirectionalLight(lp.keyColor, lp.keyInt);
    keyLight.position.set(3.2, 5.2, 3.8);
    if (!isSoftwareGl) {
      const shadowRes = graphicsQuality === 'ultra' ? 2048 : graphicsQuality === 'high' ? 1024 : 512;
      keyLight.castShadow = graphicsQuality !== 'low';
      keyLight.shadow.mapSize.set(shadowRes, shadowRes);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2.8;
      keyLight.shadow.camera.right = 2.8;
      keyLight.shadow.camera.top = 2.8;
      keyLight.shadow.camera.bottom = -2.8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);
    keyRef.current = keyLight;

    const rimLight = new THREE.DirectionalLight(lp.rimColor, lp.rimInt);
    rimLight.position.set(-3.4, 2.8, -3.6);
    scene.add(rimLight);
    rimRef.current = rimLight;

    const fillLight = new THREE.PointLight(lp.fillColor, 1.25, 10);
    fillLight.position.set(2.4, 1.4, -2.0);
    scene.add(fillLight);
    fillRef.current = fillLight;

    // Photographic Face Catchlight / Portrait Beauty Fill (softly boosts corneal highlights & SSS in close-ups)
    const beautyLight = new THREE.PointLight('#FFF5EA', 0.65, 4.5);
    beautyLight.position.set(0.55, 1.78, 1.35);
    scene.add(beautyLight);
    beautyLightRef.current = beautyLight;

    // Studio Softbox Panels (skipped on software WebGL for performance)
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topSoftbox = new THREE.RectAreaLight('#FFFFFF', 2.2, 2.8, 1.4);
      topSoftbox.position.set(0, 3.6, 1.2);
      topSoftbox.lookAt(0, 1.0, 0);
      const sideSoftbox = new THREE.RectAreaLight('#E0F2FE', 1.45, 1.4, 2.4);
      sideSoftbox.position.set(-2.6, 1.7, 1.4);
      sideSoftbox.lookAt(0, 1.1, 0);
      scene.add(topSoftbox, sideSoftbox);
    }

    // Soft radial contact shadow grounding plane beneath the character/pet
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 128;
    contactCanvas.height = 128;
    const cctx = contactCanvas.getContext('2d');
    if (cctx) {
      const grad = cctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      grad.addColorStop(0, 'rgba(0,0,0,0.52)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      cctx.fillStyle = grad;
      cctx.fillRect(0, 0, 128, 128);
    }
    const contactTex = new THREE.CanvasTexture(contactCanvas);
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(mode === 'avatar' ? 1.15 : 0.95, mode === 'avatar' ? 1.15 : 0.95),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.022;
    scene.add(contactShadow);

    // Architectural Studio Turntable Plinth
    const plinthGroup = new THREE.Group();
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.32, 0.14, 48),
      new THREE.MeshPhysicalMaterial({
        color: '#10162B',
        roughness: 0.34,
        metalness: 0.68,
        clearcoat: 0.45,
      })
    );
    baseDisc.position.y = -0.07;
    baseDisc.receiveShadow = true;

    const innerStep = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.98, 0.03, 40),
      new THREE.MeshStandardMaterial({
        color: '#171F3A',
        roughness: 0.42,
        metalness: 0.55,
      })
    );
    innerStep.position.y = 0.005;
    innerStep.receiveShadow = true;

    const ringMat = new THREE.MeshStandardMaterial({
      color: lp.ringColor,
      emissive: lp.ringColor,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    ringMatRef.current = ringMat;
    const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.018, 12, 64), ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.008;

    const floorMat = new THREE.MeshStandardMaterial({
      color: lp.floor,
      roughness: 0.85,
      metalness: 0.12,
    });
    floorMatRef.current = floorMat;
    const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(12, 48), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.14;
    floorMesh.receiveShadow = true;

    const archMat = new THREE.MeshStandardMaterial({
      color: lp.archColor,
      emissive: lp.archColor,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    archMatRef.current = archMat;
    const archMesh = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.022, 12, 64, Math.PI),
      archMat
    );
    archMesh.position.set(0, 0.0, -1.75);

    plinthGroup.add(baseDisc, innerStep, ringMesh, floorMesh, archMesh);
    scene.add(plinthGroup);

    const holder = new THREE.Group();
    holderRef.current = holder;
    scene.add(holder);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Cancel any scripted camera transition immediately when user grabs mouse/touch
    const onControlStart = () => {
      transitionActiveRef.current = false;
    };
    const onControlEnd = () => {
      syncTargetsFromCurrentCamera();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const shortestAngleDelta = (from: number, to: number) => {
      let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return diff;
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Smooth turntable via OrbitControls.autoRotate (zero conflict with user drag)
      controls.autoRotate = autoTurnRef.current && !transitionActiveRef.current;

      if (transitionActiveRef.current) {
        controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLookYRef.current, 7.5, delta);
        _offsetVec.copy(camera.position).sub(controls.target);
        _spherical.setFromVector3(_offsetVec);

        const dTheta = shortestAngleDelta(_spherical.theta, targetAzimuthRef.current);
        _spherical.theta += dTheta * (1 - Math.exp(-7.5 * delta));
        _spherical.phi = THREE.MathUtils.damp(_spherical.phi, targetPolarRef.current, 7.5, delta);
        _spherical.radius = THREE.MathUtils.damp(_spherical.radius, targetDistRef.current, 7.5, delta);

        _offsetVec.setFromSpherical(_spherical);
        camera.position.copy(controls.target).add(_offsetVec);

        if (
          Math.abs(dTheta) < 0.01 &&
          Math.abs(_spherical.phi - targetPolarRef.current) < 0.01 &&
          Math.abs(_spherical.radius - targetDistRef.current) < 0.015 &&
          Math.abs(controls.target.y - targetLookYRef.current) < 0.01
        ) {
          transitionActiveRef.current = false;
        }
      }

      if (beautyLightRef.current) {
        const camDist = camera.position.distanceTo(controls.target);
        const closeBoost = THREE.MathUtils.clamp((2.1 - camDist) / 0.9, 0, 1);
        beautyLightRef.current.intensity = THREE.MathUtils.damp(
          beautyLightRef.current.intensity,
          0.45 + closeBoost * 0.72,
          6,
          delta
        );
      }

      if (avatarAdapterRef.current) {
        avatarAdapterRef.current.updateAnimation(avatarAnimRef.current, elapsed, delta);
      } else if (customPetGlbRef.current?.mixer) {
        customPetGlbRef.current.mixer.update(delta);
      } else if (petRigRef.current) {
        updateSpeciesPetAnimation(petRigRef.current, petMotionRef.current, elapsed, delta);
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      resizeObserver.disconnect();
      controls.dispose();
      envTex.dispose();
      contactTex.dispose();
      envTexRef.current = null;
      avatarAdapterRef.current?.dispose();
      petRigRef.current?.dispose();
      customPetGlbRef.current?.dispose();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      holderRef.current = null;
      avatarAdapterRef.current = null;
      petRigRef.current = null;
      customPetGlbRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Dynamic graphics quality, shadows, reflections & particle VFX updates without tearing down WebGL
  useEffect(() => {
    const renderer = rendererRef.current;
    const keyLight = keyRef.current;
    const scene = sceneRef.current;
    if (scene) {
      scene.environment = reflectionsEnabled ? envTexRef.current : null;
    }
    if (avatarAdapterRef.current) {
      avatarAdapterRef.current.root.traverse((obj) => {
        if (obj.name === 'zynora-aura-vfx') obj.visible = particlesEnabled;
      });
    }
    if (petRigRef.current?.skinParticles) {
      petRigRef.current.skinParticles.visible = particlesEnabled;
    }
    if (!renderer || isSoftGlRef.current) return;
    const prCap =
      graphicsQuality === 'low'
        ? 1
        : graphicsQuality === 'medium'
          ? 1.25
          : graphicsQuality === 'ultra'
            ? 2
            : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, prCap));
    const allowShadows = shadowsEnabled && graphicsQuality !== 'low';
    renderer.shadowMap.enabled = allowShadows;
    if (keyLight) {
      keyLight.castShadow = allowShadows;
    }
  }, [graphicsQuality, shadowsEnabled, reflectionsEnabled, particlesEnabled]);

  // Update studio lighting smoothly without rebuilding scene
  useEffect(() => {
    const scene = sceneRef.current;
    const lp = LIGHTING_CONFIGS[lightingPreset];
    if (!scene) return;
    scene.background = new THREE.Color(lp.bg);
    scene.fog = new THREE.FogExp2(lp.bg, 0.052);
    if (hemiRef.current) {
      hemiRef.current.color.set(lp.hemiSky);
      hemiRef.current.groundColor.set(lp.hemiGround);
      hemiRef.current.intensity = lp.hemiInt;
    }
    if (keyRef.current) {
      keyRef.current.color.set(lp.keyColor);
      keyRef.current.intensity = lp.keyInt;
    }
    if (rimRef.current) {
      rimRef.current.color.set(lp.rimColor);
      rimRef.current.intensity = lp.rimInt;
    }
    if (fillRef.current) {
      fillRef.current.color.set(lp.fillColor);
    }
    if (ringMatRef.current) {
      ringMatRef.current.color.set(lp.ringColor);
      ringMatRef.current.emissive.set(lp.ringColor);
    }
    if (archMatRef.current) {
      archMatRef.current.color.set(lp.archColor);
      archMatRef.current.emissive.set(lp.archColor);
    }
    if (floorMatRef.current) {
      floorMatRef.current.color.set(lp.floor);
    }
  }, [lightingPreset]);

  // Smooth live facial expression transitions WITHOUT tearing down/rebuilding the 3D character mesh
  const effectiveExpr = avatarExpression ?? avatar?.appearance.expression;
  useEffect(() => {
    if (mode === 'avatar' && effectiveExpr && avatarAdapterRef.current?.setExpression) {
      avatarAdapterRef.current.setExpression(effectiveExpr);
    }
  }, [mode, effectiveExpr]);

  // Build stable geometry signature excluding expression so expression toggles animate smoothly
  const avatarMeshSignature = avatar
    ? JSON.stringify({
        category: avatar.category,
        fantasyType: avatar.fantasyType,
        modelId: avatar.modelId,
        facePreset: avatar.facePreset,
        equippedSkinId: avatar.equippedSkinId,
        customGlbId: avatar.customGlbId,
        equippedItems: avatar.equippedItems,
        appearance: { ...avatar.appearance, expression: '__live__' },
      })
    : '';

  // Rebuild character whenever non-expression customization or bound GLB changes
  useEffect(() => {
    rebuildCharacter();
    if (mode === 'avatar' && avatarExprRef.current && avatarAdapterRef.current?.setExpression) {
      avatarAdapterRef.current.setExpression(avatarExprRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, avatarMeshSignature, pet]);

  if (webglError) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl bg-[#0B0F20] border border-white/[0.1] p-6 text-center ${className}`}
      >
        <p className="text-xs text-[#9BA6C5]">
          WebGL preview is unavailable in this browser session. Your customizations still save normally.
        </p>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={containerRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing" />
      {loadingGlb && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060916]/85">
          <div className="rounded-xl bg-[#0E142B] border border-[#22D3EE]/40 px-4 py-3 text-center">
            <p className="text-xs font-semibold text-white">Parsing 3D GLB Skeleton & Clips…</p>
            <p className="mt-0.5 text-[11px] text-[#9BA6C5]">Normalizing scale & ground pivot</p>
          </div>
        </div>
      )}
    </div>
  );
});
