import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Compass, RotateCcw } from 'lucide-react';
import { PET_FINISHES, ZYNORA_ASSETS } from '../../data/assets';
import type { PetAnimationCommand } from '../../data/platformRegistry';
import type { PetAnimationSignal, PetFinishId, PetMoodId } from '../../types/zynora';
import {
  createAetherPetRig,
  detectSoftwareGl,
  normalizeAngleDelta,
  updateAetherPetAnimation,
} from './aetherPetRig';

interface PetViewport3DProps {
  finish: PetFinishId;
  mood: PetMoodId;
  haloEnabled?: boolean;
  interactive?: boolean;
  showDock?: boolean;
  enableMovement?: boolean;
  animationSignal?: PetAnimationSignal;
  onSelectFinish?: (finish: PetFinishId) => void;
  onSelectMood?: (mood: PetMoodId) => void;
  onTriggerAnimation?: (command: PetAnimationCommand) => void;
  className?: string;
}

type CameraPreset = 'hero' | 'closeup' | 'sanctuary';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  hero: { pos: [0, 1.85, 5.15], target: [0, 0.95, 0], label: 'Studio' },
  closeup: { pos: [0.35, 1.5, 2.85], target: [0, 1.2, 0], label: 'Visor' },
  sanctuary: { pos: [0, 4.1, 6.9], target: [0, 0.55, 0], label: 'Sanctuary' },
};

const MOOD_LIST: { id: PetMoodId; label: string }[] = [
  { id: 'calm', label: 'Calm' },
  { id: 'curious', label: 'Curious' },
  { id: 'playful', label: 'Playful' },
  { id: 'focused', label: 'Focused' },
];

const QUICK_ACTIONS: { cmd: PetAnimationCommand; label: string }[] = [
  { cmd: 'walk', label: 'Walk' },
  { cmd: 'run', label: 'Run' },
  { cmd: 'jump', label: 'Jump' },
  { cmd: 'wave', label: 'Wave' },
  { cmd: 'sit', label: 'Sit' },
  { cmd: 'sleep', label: 'Sleep' },
  { cmd: 'follow', label: 'Follow' },
  { cmd: 'stop', label: 'Stop' },
];

// Module-scope reusable math objects (zero allocations in render loop)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _hitPoint = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.14);

export function PetViewport3D({
  finish,
  mood,
  haloEnabled = true,
  interactive = true,
  showDock = false,
  enableMovement = false,
  animationSignal,
  onSelectFinish,
  onSelectMood,
  onTriggerAnimation,
  className = '',
}: PetViewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [autoOrbit, setAutoOrbit] = useState(!enableMovement);
  const [activeBehavior, setActiveBehavior] = useState<PetAnimationCommand>('idle');

  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });

  const stateRef = useRef({
    finish,
    mood,
    haloEnabled,
    autoOrbit: !enableMovement,
    enableMovement,
    presetActive: false,
    presetKey: 'hero' as CameraPreset,
    behavior: 'idle' as PetAnimationCommand,
    behaviorTimer: 0,
    jumpVelocity: 0,
    jumpHeight: 0,
    posX: 0,
    posZ: 0,
    facingYaw: 0,
    clickTarget: null as { x: number; z: number } | null,
    wanderTarget: null as { x: number; z: number } | null,
    joyVec: { x: 0, z: 0 },
    keys: { w: false, a: false, s: false, d: false, shift: false },
  });

  useEffect(() => {
    stateRef.current.finish = finish;
    stateRef.current.mood = mood;
    stateRef.current.haloEnabled = haloEnabled;
    stateRef.current.autoOrbit = autoOrbit;
    stateRef.current.enableMovement = enableMovement;
  }, [finish, mood, haloEnabled, autoOrbit, enableMovement]);

  const applyBehaviorCommand = (cmd: PetAnimationCommand) => {
    const s = stateRef.current;
    if (cmd === 'stop') {
      s.behavior = 'idle';
      s.clickTarget = null;
      s.wanderTarget = null;
      s.behaviorTimer = 0;
      setActiveBehavior('idle');
      return;
    }

    s.behavior = cmd;
    s.behaviorTimer = 0;
    s.clickTarget = null;
    setActiveBehavior(cmd);

    if (cmd === 'jump') {
      s.jumpVelocity = 4.6;
    } else if (cmd === 'celebrate') {
      s.jumpVelocity = 4.2;
    } else if (cmd === 'walk' || cmd === 'run') {
      const angle = Math.random() * Math.PI * 2;
      const dist = 1.6 + Math.random() * 2.1;
      s.wanderTarget = { x: Math.cos(angle) * dist, z: Math.sin(angle) * dist };
    }
  };

  useEffect(() => {
    if (!animationSignal || animationSignal.seq === 0) return;
    applyBehaviorCommand(animationSignal.command);
  }, [animationSignal]);

  const applyCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    stateRef.current.presetKey = preset;
    stateRef.current.presetActive = true;
  };

  const resetPetPosition = () => {
    const s = stateRef.current;
    s.posX = 0;
    s.posZ = 0;
    s.facingYaw = 0;
    s.jumpHeight = 0;
    s.jumpVelocity = 0;
    s.clickTarget = null;
    s.wanderTarget = null;
    s.behavior = 'idle';
    setActiveBehavior('idle');
    applyCameraPreset('hero');
  };

  useEffect(() => {
    if (!enableMovement) return;
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const k = e.key.toLowerCase();
      const keys = stateRef.current.keys;
      if (k === 'w' || k === 'arrowup') {
        keys.w = true;
        stateRef.current.clickTarget = null;
        stateRef.current.wanderTarget = null;
      } else if (k === 's' || k === 'arrowdown') {
        keys.s = true;
        stateRef.current.clickTarget = null;
        stateRef.current.wanderTarget = null;
      } else if (k === 'a' || k === 'arrowleft') {
        keys.a = true;
        stateRef.current.clickTarget = null;
        stateRef.current.wanderTarget = null;
      } else if (k === 'd' || k === 'arrowright') {
        keys.d = true;
        stateRef.current.clickTarget = null;
        stateRef.current.wanderTarget = null;
      } else if (k === 'shift') {
        keys.shift = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (stateRef.current.jumpHeight <= 0.02) {
          applyBehaviorCommand('jump');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const keys = stateRef.current.keys;
      if (k === 'w' || k === 'arrowup') keys.w = false;
      else if (k === 's' || k === 'arrowdown') keys.s = false;
      else if (k === 'a' || k === 'arrowleft') keys.a = false;
      else if (k === 'd' || k === 'arrowright') keys.d = false;
      else if (k === 'shift') keys.shift = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [enableMovement]);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoyPosition(e.clientX, e.clientY);
  };

  const updateJoyPosition = (clientX: number, clientY: number) => {
    const maxR = 34;
    let dx = clientX - joyOrigin.current.x;
    let dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    stateRef.current.joyVec = { x: dx / maxR, z: dy / maxR };
    if (dist > 6) {
      stateRef.current.clickTarget = null;
      stateRef.current.wanderTarget = null;
    }
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoyPosition(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    stateRef.current.joyVec = { x: 0, z: 0 };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 400, container.clientHeight || 400);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x070912, 0.048);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 400;
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    const initialPos = enableMovement ? CAMERA_PRESETS.hero.pos : [0, 1.35, 4.35];
    camera.position.set(initialPos[0], initialPos[1], initialPos[2]);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = interactive;
    controls.enablePan = false;
    controls.enableZoom = interactive;
    controls.minDistance = 2.2;
    controls.maxDistance = enableMovement ? 9.5 : 6.2;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.target.set(0, 0.95, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;

    controls.addEventListener('start', () => {
      stateRef.current.presetActive = false;
    });

    let pointerDownPos = { x: 0, y: 0 };
    const onCanvasPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onCanvasPointerUp = (e: PointerEvent) => {
      if (!stateRef.current.enableMovement) return;
      const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moveDist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      if (_raycaster.ray.intersectPlane(_groundPlane, _hitPoint)) {
        const radius = Math.hypot(_hitPoint.x, _hitPoint.z);
        const maxR = 4.3;
        const clampedX = radius > maxR ? (_hitPoint.x / radius) * maxR : _hitPoint.x;
        const clampedZ = radius > maxR ? (_hitPoint.z / radius) * maxR : _hitPoint.z;
        stateRef.current.clickTarget = { x: clampedX, z: clampedZ };
        stateRef.current.wanderTarget = null;
        stateRef.current.behavior = 'walk';
        setActiveBehavior('walk');
      }
    };
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    renderer.domElement.addEventListener('pointerup', onCanvasPointerUp);

    // 3-point lighting with warm/cool separation
    const hemiLight = new THREE.HemisphereLight(0x88c9ff, 0x101324, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e8, 2.25);
    keyLight.position.set(4.2, 6.2, 4.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const violetRim = new THREE.DirectionalLight(0x7c5cff, 2.5);
    violetRim.position.set(-4.6, 3.2, -3.5);
    scene.add(violetRim);

    const cyanRim = new THREE.PointLight(0x22d3ee, 4.2, 14);
    cyanRim.position.set(2.8, 1.8, -2.4);
    scene.add(cyanRim);

    // Reuse shared Aether articulated rig
    const petRig = createAetherPetRig(stateRef.current.finish);
    scene.add(petRig.root);
    scene.add(petRig.shadowPlane);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x0c1020,
      roughness: 0.62,
      metalness: 0.32,
    });
    const floorRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.22,
    });

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const deckRadius = enableMovement ? 5.2 : 1.48;
    const plinthGeo = new THREE.CylinderGeometry(deckRadius, deckRadius + 0.18, 0.14, 64);
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.y = 0.07;
    plinthMesh.receiveShadow = true;
    stageGroup.add(plinthMesh);

    const plinthRingGeo = new THREE.TorusGeometry(deckRadius - 0.04, 0.018, 16, 80);
    const plinthRing = new THREE.Mesh(plinthRingGeo, petRig.materials.accentGlowMat);
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.145;
    stageGroup.add(plinthRing);

    const innerRingGeo = new THREE.TorusGeometry(enableMovement ? 2.4 : 0.95, 0.01, 12, 64);
    const innerRing = new THREE.Mesh(innerRingGeo, floorRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.148;
    stageGroup.add(innerRing);

    const pylonGeo = new THREE.OctahedronGeometry(0.14, 0);
    const pylons: THREE.Mesh[] = [];
    if (enableMovement) {
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const pylon = new THREE.Mesh(pylonGeo, petRig.materials.titaniumMat);
        pylon.scale.set(0.8, 2.3, 0.8);
        pylon.position.set(Math.cos(angle) * 4.85, 0.65, Math.sin(angle) * 4.85);
        pylon.castShadow = true;
        stageGroup.add(pylon);
        pylons.push(pylon);
      }
    }

    const beaconGeo = new THREE.TorusGeometry(0.28, 0.018, 12, 40);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
    });
    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconMesh.rotation.x = Math.PI / 2;
    beaconMesh.position.y = 0.16;
    beaconMesh.visible = false;
    scene.add(beaconMesh);

    const moteCount = 36;
    const moteGeo = new THREE.OctahedronGeometry(0.022, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.55,
    });
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    motes.frustumCulled = false;
    const dummy = new THREE.Object3D();
    const moteSeeds = Array.from({ length: moteCount }, (_, i) => ({
      angle: (i / moteCount) * Math.PI * 2,
      radius: (enableMovement ? 1.8 : 1.05) + (i % 5) * 0.45,
      height: 0.35 + ((i * 7) % 10) * 0.2,
      speed: 0.2 + (i % 4) * 0.07,
    }));
    scene.add(motes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let lastFinish = stateRef.current.finish;
    let walkPhase = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const s = stateRef.current;

      if (s.finish !== lastFinish) {
        lastFinish = s.finish;
        const colors = petRig.applyFinish(s.finish);
        violetRim.color.setHex(colors.accentHex);
        cyanRim.color.setHex(colors.eyeHex);
      }

      s.behaviorTimer += delta;
      let moveSpeed = 0;
      let isRunning = false;

      if (!prefersReducedMotion) {
        _moveVec.set(0, 0, 0);
        if (s.enableMovement) {
          const inputForward = (s.keys.w ? 1 : 0) - (s.keys.s ? 1 : 0) - s.joyVec.z;
          const inputRight = (s.keys.d ? 1 : 0) - (s.keys.a ? 1 : 0) + s.joyVec.x;

          if (Math.abs(inputForward) > 0.05 || Math.abs(inputRight) > 0.05) {
            camera.getWorldDirection(_camForward);
            _camForward.y = 0;
            if (_camForward.lengthSq() > 0.0001) _camForward.normalize();
            _camRight.crossVectors(_camForward, _upAxis).normalize();

            _moveVec
              .addScaledVector(_camForward, inputForward)
              .addScaledVector(_camRight, inputRight);

            const mag = Math.min(1, _moveVec.length());
            if (mag > 0.05) {
              _moveVec.normalize();
              isRunning = s.keys.shift || mag > 0.82;
              moveSpeed = (isRunning ? 3.2 : 1.9) * mag;
              s.posX += _moveVec.x * moveSpeed * delta;
              s.posZ += _moveVec.z * moveSpeed * delta;
              const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
              s.facingYaw += normalizeAngleDelta(s.facingYaw, targetYaw) * (1 - Math.exp(-10 * delta));
              if (s.behavior === 'sit' || s.behavior === 'sleep' || s.behavior === 'wave') {
                s.behavior = isRunning ? 'run' : 'walk';
                setActiveBehavior(s.behavior);
              }
            }
          } else if (s.clickTarget) {
            const dx = s.clickTarget.x - s.posX;
            const dz = s.clickTarget.z - s.posZ;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.14) {
              s.clickTarget = null;
              s.behavior = 'idle';
              setActiveBehavior('idle');
            } else {
              moveSpeed = dist > 1.8 ? 2.6 : 1.7;
              isRunning = dist > 2.2;
              s.posX += (dx / dist) * moveSpeed * delta;
              s.posZ += (dz / dist) * moveSpeed * delta;
              const targetYaw = Math.atan2(dx, dz);
              s.facingYaw += normalizeAngleDelta(s.facingYaw, targetYaw) * (1 - Math.exp(-9 * delta));
            }
          } else if (s.behavior === 'follow') {
            const desiredDistFromCenter = 2.0;
            const camDist = Math.hypot(camera.position.x, camera.position.z) || 1;
            const tx = (camera.position.x / camDist) * desiredDistFromCenter;
            const tz = (camera.position.z / camDist) * desiredDistFromCenter;
            const dx = tx - s.posX;
            const dz = tz - s.posZ;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.25) {
              moveSpeed = 2.2;
              s.posX += (dx / dist) * moveSpeed * delta;
              s.posZ += (dz / dist) * moveSpeed * delta;
              const targetYaw = Math.atan2(dx, dz);
              s.facingYaw += normalizeAngleDelta(s.facingYaw, targetYaw) * (1 - Math.exp(-9 * delta));
            } else {
              const lookYaw = Math.atan2(camera.position.x - s.posX, camera.position.z - s.posZ);
              s.facingYaw += normalizeAngleDelta(s.facingYaw, lookYaw) * (1 - Math.exp(-8 * delta));
            }
          } else if ((s.behavior === 'walk' || s.behavior === 'run') && s.wanderTarget) {
            const dx = s.wanderTarget.x - s.posX;
            const dz = s.wanderTarget.z - s.posZ;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.25) {
              const nextAngle = Math.random() * Math.PI * 2;
              const nextR = 1.5 + Math.random() * 2.2;
              s.wanderTarget = { x: Math.cos(nextAngle) * nextR, z: Math.sin(nextAngle) * nextR };
            } else {
              isRunning = s.behavior === 'run';
              moveSpeed = isRunning ? 3.1 : 1.75;
              s.posX += (dx / dist) * moveSpeed * delta;
              s.posZ += (dz / dist) * moveSpeed * delta;
              const targetYaw = Math.atan2(dx, dz);
              s.facingYaw += normalizeAngleDelta(s.facingYaw, targetYaw) * (1 - Math.exp(-8 * delta));
            }
          }

          const r = Math.hypot(s.posX, s.posZ);
          const maxBound = 4.35;
          if (r > maxBound) {
            s.posX = (s.posX / r) * maxBound;
            s.posZ = (s.posZ / r) * maxBound;
          }
        }

        if (s.clickTarget) {
          beaconMesh.visible = true;
          beaconMesh.position.set(s.clickTarget.x, 0.16, s.clickTarget.z);
          const pulse = 0.85 + Math.sin(elapsed * 7) * 0.18;
          beaconMesh.scale.set(pulse, pulse, 1);
        } else {
          beaconMesh.visible = false;
        }

        if (s.jumpHeight > 0 || s.jumpVelocity > 0) {
          s.jumpHeight += s.jumpVelocity * delta;
          s.jumpVelocity -= 13.5 * delta;
          if (s.jumpHeight <= 0) {
            s.jumpHeight = 0;
            s.jumpVelocity = 0;
            if (s.behavior === 'jump') {
              s.behavior = 'idle';
              setActiveBehavior('idle');
            }
          }
        }

        if (s.behavior === 'wave' && s.behaviorTimer > 3.2) {
          s.behavior = 'idle';
          setActiveBehavior('idle');
        }
        if (s.behavior === 'celebrate' && s.behaviorTimer > 3.0) {
          s.behavior = 'idle';
          setActiveBehavior('idle');
        }

        walkPhase += delta * (isRunning ? 12 : moveSpeed > 0.1 ? 7.5 : 0);

        s.facingYaw = updateAetherPetAnimation(
          petRig,
          {
            behavior: s.behavior,
            mood: s.mood,
            haloEnabled: s.haloEnabled,
            posX: s.posX,
            posZ: s.posZ,
            groundY: 0.14,
            facingYaw: s.facingYaw,
            jumpHeight: s.jumpHeight,
            moveSpeed,
            isRunning,
            walkPhase,
            autoOrbit: s.autoOrbit,
            presetActive: s.presetActive,
            enableMovement: s.enableMovement,
            cameraPosition: camera.position,
          },
          delta,
          elapsed
        );

        for (let i = 0; i < pylons.length; i++) {
          pylons[i].position.y = 0.65 + Math.sin(elapsed * 1.1 + i * 1.1) * 0.07;
          pylons[i].rotation.y = elapsed * 0.25 + i;
        }

        for (let i = 0; i < moteCount; i++) {
          const seed = moteSeeds[i];
          const a = seed.angle + elapsed * seed.speed;
          dummy.position.set(
            Math.cos(a) * seed.radius,
            seed.height + Math.sin(elapsed * 1.1 + i) * 0.08,
            Math.sin(a) * seed.radius
          );
          dummy.rotation.set(elapsed * 0.5, a, 0);
          dummy.updateMatrix();
          motes.setMatrixAt(i, dummy.matrix);
        }
        motes.instanceMatrix.needsUpdate = true;
      }

      if (s.presetActive) {
        const preset = CAMERA_PRESETS[s.presetKey];
        _targetPos.set(...preset.pos);
        _targetLook.set(s.posX, preset.target[1], s.posZ);
        camera.position.lerp(_targetPos, 1 - Math.exp(-5 * delta));
        controls.target.lerp(_targetLook, 1 - Math.exp(-5 * delta));
        if (camera.position.distanceTo(_targetPos) < 0.03) {
          s.presetActive = false;
        }
      } else if (s.enableMovement) {
        _targetLook.set(s.posX, 0.9 + s.jumpHeight * 0.35, s.posZ);
        controls.target.lerp(_targetLook, 1 - Math.exp(-5 * delta));
      }

      controls.update();
      renderer.render(scene, camera);

      if (prefersReducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (prefersReducedMotion) {
          renderer.render(scene, camera);
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      renderer.domElement.removeEventListener('pointerup', onCanvasPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      envTexture.dispose();
      petRig.dispose();
      [plinthGeo, plinthRingGeo, innerRingGeo, pylonGeo, beaconGeo, moteGeo].forEach((geo) =>
        geo.dispose()
      );
      [plinthMat, floorRingMat, beaconMat, moteMat].forEach((mat) => mat.dispose());
      renderer.dispose();
    };
  }, [interactive, enableMovement]);

  return (
    <div
      className={`relative overflow-hidden select-none bg-[radial-gradient(ellipse_at_50%_38%,rgba(124,92,255,0.16),rgba(10,13,26,0.96)_72%)] ${className}`}
    >
      {contextLost ? (
        <img
          src={ZYNORA_ASSETS.heroCompanion}
          alt="Zynora 3D AI companion visual"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
          aria-label="Interactive 3D AI companion viewport. Drag to orbit, click floor to move, or use WASD."
        />
      )}

      {enableMovement && !contextLost && (
        <div className="absolute top-3 left-3 z-10 flex items-center gap-2 pointer-events-none">
          <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B0E1E]/90 border border-white/[0.1] text-xs font-mono text-[#C8D0E8]">
            <Compass className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
            <span className="capitalize">{activeBehavior}</span>
          </div>
          <button
            type="button"
            onClick={resetPetPosition}
            title="Reset position"
            className="pointer-events-auto px-2.5 py-1.5 rounded-lg bg-[#0B0E1E]/90 border border-white/[0.1] text-xs text-[#9AA5C4] hover:text-white transition-colors cursor-pointer"
          >
            Reset
          </button>
        </div>
      )}

      {enableMovement && !contextLost && (
        <div
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          aria-label="Virtual movement joystick"
          title="Drag to move Aether"
          className="absolute bottom-4 left-4 z-10 w-24 h-24 rounded-full bg-[#0B0E1E]/85 border border-white/[0.14] flex items-center justify-center touch-none cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full border border-dashed border-white/[0.14]" />
          <div
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            className="absolute w-9 h-9 rounded-full bg-gradient-to-tr from-[#7C5CFF] to-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.45)] pointer-events-none"
          />
        </div>
      )}

      {showDock && !contextLost && (
        <div
          className={`absolute bottom-4 z-10 flex flex-col items-center pointer-events-none ${
            enableMovement
              ? 'right-4 left-32 sm:left-32 max-w-[600px] ml-auto'
              : 'left-1/2 -translate-x-1/2 w-[min(94%,640px)]'
          }`}
        >
          <button
            type="button"
            onClick={() => setDockExpanded((v) => !v)}
            className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0C1021]/95 border border-white/[0.12] text-xs font-medium text-[#C8D0E8] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockExpanded ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hide Controls</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Show Controls</span>
              </>
            )}
          </button>

          {dockExpanded && (
            <div className="pointer-events-auto w-full rounded-2xl bg-[#0B0E1E]/95 border border-white/[0.12] px-3.5 py-2.5 space-y-2 shadow-[0_14px_40px_rgba(0,0,0,0.55)]">
              {enableMovement && (
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {QUICK_ACTIONS.map((item) => (
                    <button
                      key={item.cmd}
                      type="button"
                      onClick={() => {
                        applyBehaviorCommand(item.cmd);
                        onTriggerAnimation?.(item.cmd);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeBehavior === item.cmd
                          ? 'bg-[#22D3EE]/20 text-[#22D3EE] border border-[#22D3EE]/35'
                          : 'text-[#A6B0CE] hover:text-white hover:bg-white/[0.06] border border-transparent'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {(['hero', 'closeup', 'sanctuary'] as CameraPreset[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyCameraPreset(key)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        cameraPreset === key
                          ? 'bg-[#7C5CFF] text-white'
                          : 'text-[#A6B0CE] hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {CAMERA_PRESETS[key].label}
                    </button>
                  ))}
                </div>

                {onSelectMood && (
                  <div className="flex items-center gap-1">
                    {MOOD_LIST.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMood(m.id)}
                        className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          mood === m.id
                            ? 'bg-white/[0.12] text-[#22D3EE]'
                            : 'text-[#96A1C0] hover:text-white hover:bg-white/[0.05]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {onSelectFinish && (
                    <div className="flex items-center gap-1.5">
                      {(Object.keys(PET_FINISHES) as PetFinishId[]).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => onSelectFinish(key)}
                          aria-label={`Select ${PET_FINISHES[key].label} finish`}
                          title={PET_FINISHES[key].label}
                          className={`w-4 h-4 rounded-full bg-gradient-to-tr ${PET_FINISHES[key].swatch} transition-transform cursor-pointer ${
                            finish === key
                              ? 'ring-2 ring-[#22D3EE] ring-offset-2 ring-offset-[#0B0E1E] scale-110'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  {!enableMovement && (
                    <button
                      type="button"
                      onClick={() => setAutoOrbit((v) => !v)}
                      aria-label={autoOrbit ? 'Pause orbit rotation' : 'Resume orbit rotation'}
                      title={autoOrbit ? 'Pause rotation' : 'Resume rotation'}
                      className={`min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-lg border text-xs transition-colors cursor-pointer ${
                        autoOrbit
                          ? 'border-[#22D3EE]/40 text-[#22D3EE] bg-[#22D3EE]/10'
                          : 'border-white/[0.1] text-[#8E99B8] hover:text-white'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
