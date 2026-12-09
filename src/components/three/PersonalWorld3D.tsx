import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ZYNORA_ASSETS } from '../../data/assets';
import type { PetAnimationCommand } from '../../data/platformRegistry';
import { EXPLORE_WAYPOINTS, WORLD_CATALOG_MAP } from '../../data/worldPresets';
import type {
  PersonalWorldState,
  WorldCameraMode,
  WorldCatalogId,
  WorldInteractableTarget,
  WorldPlacedItem,
} from '../../types/world';
import type { PetAnimationSignal, PetFinishId, PetMoodId } from '../../types/zynora';
import {
  createAetherPetRig,
  detectSoftwareGl,
  normalizeAngleDelta,
  updateAetherPetAnimation,
} from './aetherPetRig';
import {
  createPersonalWorldEnvironment,
  type WorldEnvironmentHandle,
} from './worldEnvironment';
import {
  FOUNTAIN_CENTER,
  HOUSE_BOUNDS,
  PET_COLLISION_RADIUS,
  WORLD_BOUNDARY,
  buildWorldColliders,
  computeAvoidanceVelocity,
  getWorldGroundHeight,
  isPlacementValid,
  resolveWorldPosition,
} from './worldPhysics';

export interface PersonalWorld3DHandle {
  returnToHome: () => void;
  setCameraMode: (mode: WorldCameraMode) => void;
  triggerBehavior: (cmd: PetAnimationCommand | 'explore') => void;
  interactWithNearest: () => void;
  interactWithTargetId: (id: string) => void;
  toggleFrontDoor: () => void;
}

interface PersonalWorld3DProps {
  world: PersonalWorldState;
  petFinish: PetFinishId;
  petMood: PetMoodId;
  petHaloEnabled: boolean;
  petName: string;
  animationSignal?: PetAnimationSignal;
  decorateMode: boolean;
  placingCatalogId: WorldCatalogId | null;
  movingItemId: string | null;
  selectedItemId: string | null;
  cameraMode: WorldCameraMode;
  onCameraModeChange: (mode: WorldCameraMode) => void;
  onSelectPlacedItem: (id: string | null) => void;
  onPlaceNewItem: (catalogId: WorldCatalogId, x: number, z: number) => void;
  onMovePlacedItem: (itemId: string, x: number, z: number) => void;
  onStatusUpdate: (status: {
    behavior: string;
    zoneLabel: string;
    nearestTarget: WorldInteractableTarget | null;
    doorOpen: boolean;
    lampOn: boolean;
    lastInteraction: string | null;
  }) => void;
}

const CAMERA_VIEWS: Record<
  Exclude<WorldCameraMode, 'follow' | 'free'>,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  house: { pos: [-1.5, 5.4, 6.2], target: [-1.5, 1.5, -6.2] },
  garden: { pos: [-11.5, 6.2, 11.5], target: [0.5, 1.0, 1.2] },
  fountain: { pos: [3.2, 4.4, 5.2], target: [8.4, 1.0, -1.4] },
  playground: { pos: [-0.8, 4.8, 13.8], target: [6.0, 0.8, 7.2] },
  aerial: { pos: [0, 22.5, 19.5], target: [0, 0, -1.0] },
};

// Module-scope reusable vectors (zero GC allocations inside animation tick)
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _hitPoint = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _prevPetPos = new THREE.Vector3();

function getZoneName(x: number, z: number): string {
  if (
    x >= HOUSE_BOUNDS.minX &&
    x <= HOUSE_BOUNDS.maxX &&
    z >= HOUSE_BOUNDS.minZ &&
    z <= HOUSE_BOUNDS.maxZ
  ) {
    return 'Inside Modern Home';
  }
  if (
    x >= HOUSE_BOUNDS.patioMinX &&
    x <= HOUSE_BOUNDS.patioMaxX &&
    z >= HOUSE_BOUNDS.patioMinZ &&
    z <= HOUSE_BOUNDS.patioMaxZ
  ) {
    return 'Front Timber Terrace';
  }
  if (Math.hypot(x - FOUNTAIN_CENTER.x, z - FOUNTAIN_CENTER.z) < 5.6) {
    return 'Fountain Pond';
  }
  if (Math.hypot(x - 6.0, z - 7.6) < 5.2) {
    return 'Pet Playground';
  }
  if (Math.hypot(x + 7.6, z + 4.4) < 3.6) {
    return 'Pet Resting Nook';
  }
  return 'Sanctuary Garden';
}

function buildInteractablesList(
  placedItems: WorldPlacedItem[],
  doorOpen: boolean,
  lampOn: boolean
): WorldInteractableTarget[] {
  const list: WorldInteractableTarget[] = [
    {
      id: 'house-door',
      label: doorOpen ? 'Close Front Door' : 'Open Front Door',
      kind: 'door',
      x: HOUSE_BOUNDS.doorCenterX,
      z: HOUSE_BOUNDS.maxZ + 1.05,
      approachRadius: 1.4,
      actionHint: doorOpen ? 'Close Glass Door' : 'Open Glass Door',
      petReaction: 'wave',
    },
    {
      id: 'house-lamp',
      label: lampOn ? 'Dim House Lamp' : 'Turn On House Lamp',
      kind: 'furniture',
      x: 1.5,
      z: -8.9,
      approachRadius: 1.8,
      actionHint: lampOn ? 'Switch Off Lamp' : 'Switch On Lamp',
      petReaction: 'think',
    },
    {
      id: 'garden-fountain',
      label: 'Fountain Pond',
      kind: 'fountain',
      x: FOUNTAIN_CENTER.x - 3.35,
      z: FOUNTAIN_CENTER.z + 0.6,
      approachRadius: 1.6,
      actionHint: 'Splash & Boost Fountain',
      petReaction: 'celebrate',
    },
  ];

  for (const item of placedItems) {
    const cat = WORLD_CATALOG_MAP[item.catalogId];
    if (!cat) continue;
    const hint =
      cat.interactiveKind === 'pet-bed'
        ? 'Rest & Sleep'
        : cat.interactiveKind === 'ball'
          ? 'Kick & Bounce Ball'
          : cat.interactiveKind === 'toy'
            ? 'Play & Jump'
            : cat.interactiveKind === 'bench'
              ? 'Sit on Bench'
              : cat.interactiveKind === 'plant'
                ? 'Inspect & Bloom'
                : 'Relax Nearby';

    list.push({
      id: item.id,
      label: item.label || cat.name,
      kind: cat.interactiveKind,
      x: item.x,
      z: item.z,
      approachRadius: cat.interactiveKind === 'pet-bed' ? 0.55 : cat.radius + 0.95,
      actionHint: hint,
      petReaction: cat.petReaction,
      isPlacedItem: true,
    });
  }
  return list;
}

export const PersonalWorld3D = React.forwardRef<PersonalWorld3DHandle, PersonalWorld3DProps>(
  function PersonalWorld3D(
    {
      world,
      petFinish,
      petMood,
      petHaloEnabled,
      petName,
      animationSignal,
      decorateMode,
      placingCatalogId,
      movingItemId,
      selectedItemId,
      cameraMode,
      onCameraModeChange,
      onSelectPlacedItem,
      onPlaceNewItem,
      onMovePlacedItem,
      onStatusUpdate,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);
    const [hoverLabel, setHoverLabel] = useState<string | null>(null);
    const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
    const joyPointerId = useRef<number | null>(null);
    const joyOrigin = useRef({ x: 0, y: 0 });

    const callbacksRef = useRef({
      onCameraModeChange,
      onSelectPlacedItem,
      onPlaceNewItem,
      onMovePlacedItem,
      onStatusUpdate,
    });
    callbacksRef.current = {
      onCameraModeChange,
      onSelectPlacedItem,
      onPlaceNewItem,
      onMovePlacedItem,
      onStatusUpdate,
    };

    const envRef = useRef<WorldEnvironmentHandle | null>(null);

    const stateRef = useRef({
      world,
      petFinish,
      petMood,
      petHaloEnabled,
      petName,
      decorateMode,
      placingCatalogId,
      movingItemId,
      selectedItemId,
      cameraMode,
      cameraPresetActive: false,
      doorOpen: true,
      lampOn: true,
      posX: -1.5,
      posZ: -0.6,
      facingYaw: 0,
      jumpHeight: 0,
      jumpVelocity: 0,
      behavior: 'idle' as PetAnimationCommand,
      behaviorTimer: 0,
      exploreActive: false,
      exploreWaypointIdx: 0,
      explorePauseTimer: 0,
      clickTarget: null as { x: number; z: number } | null,
      pendingInteract: null as WorldInteractableTarget | null,
      lastInteraction: null as string | null,
      joyVec: { x: 0, z: 0 },
      keys: { w: false, a: false, s: false, d: false, shift: false },
    });

    // Keep latest React props synced to ref without recreating WebGL
    useEffect(() => {
      const s = stateRef.current;
      s.world = world;
      s.petFinish = petFinish;
      s.petMood = petMood;
      s.petHaloEnabled = petHaloEnabled;
      s.petName = petName;
      s.decorateMode = decorateMode;
      s.placingCatalogId = placingCatalogId;
      s.movingItemId = movingItemId;
      s.selectedItemId = selectedItemId;

      if (envRef.current) {
        envRef.current.applyPreset(
          world.presetId,
          world.houseAccentColor,
          world.lightingMood,
          world.lightIntensity
        );
        envRef.current.syncPlacedItems(
          world.placedItems,
          decorateMode ? selectedItemId : null
        );
      }
    }, [
      world,
      petFinish,
      petMood,
      petHaloEnabled,
      petName,
      decorateMode,
      placingCatalogId,
      movingItemId,
      selectedItemId,
    ]);

    useEffect(() => {
      stateRef.current.cameraMode = cameraMode;
      stateRef.current.cameraPresetActive = cameraMode !== 'follow' && cameraMode !== 'free';
    }, [cameraMode]);

    const executeInteractionOnArrival = (target: WorldInteractableTarget) => {
      const s = stateRef.current;
      const env = envRef.current;
      s.pendingInteract = null;
      s.clickTarget = null;
      s.exploreActive = false;

      if (target.kind === 'door') {
        s.doorOpen = !s.doorOpen;
        s.behavior = 'wave';
        s.behaviorTimer = 0;
        s.lastInteraction = s.doorOpen ? 'Opened the front glass door' : 'Closed the front glass door';
        return;
      }

      if (target.id === 'house-lamp') {
        s.lampOn = !s.lampOn;
        s.behavior = 'think';
        s.behaviorTimer = 0;
        s.lastInteraction = s.lampOn ? 'Turned on the living room lamp' : 'Dimmed the living room lamp';
        return;
      }

      if (target.kind === 'fountain') {
        env?.setFountainBoost(true);
        s.behavior = 'celebrate';
        s.behaviorTimer = 0;
        s.jumpVelocity = 4.2;
        s.lastInteraction = `${s.petName} splashed by the Fountain Pond!`;
        return;
      }

      if (target.kind === 'pet-bed') {
        s.posX = target.x;
        s.posZ = target.z;
        s.behavior = 'sleep';
        s.behaviorTimer = 0;
        s.lastInteraction = `${s.petName} curled up in ${target.label}`;
        return;
      }

      if (target.kind === 'ball') {
        const runtime = env?.ballRuntime.get(target.id);
        const mesh = env?.placedMeshes.get(target.id);
        if (runtime && mesh) {
          const dx = mesh.position.x - s.posX;
          const dz = mesh.position.z - s.posZ;
          const d = Math.hypot(dx, dz) || 1;
          runtime.vx = (dx / d) * 6.5 + (Math.random() - 0.5) * 1.4;
          runtime.vz = (dz / d) * 6.5 + (Math.random() - 0.5) * 1.4;
          runtime.vy = 4.6;
        }
        s.behavior = 'celebrate';
        s.behaviorTimer = 0;
        s.jumpVelocity = 4.4;
        s.lastInteraction = `${s.petName} kicked the ${target.label}!`;
        return;
      }

      if (target.kind === 'toy') {
        s.behavior = 'jump';
        s.behaviorTimer = 0;
        s.jumpVelocity = 5.4;
        s.lastInteraction = `${s.petName} jumped through ${target.label}!`;
        return;
      }

      if (target.kind === 'plant') {
        env?.triggerPlantSparkle(target.x, target.z);
        s.behavior = 'listen';
        s.behaviorTimer = 0;
        s.lastInteraction = `${s.petName} inspected ${target.label} — luminous pollen shimmered!`;
        return;
      }

      if (target.kind === 'bench' || target.kind === 'furniture') {
        s.behavior = 'sit';
        s.behaviorTimer = 0;
        s.lastInteraction = `${s.petName} sat down by ${target.label}`;
        return;
      }
    };

    const startApproachToTarget = (target: WorldInteractableTarget) => {
      const s = stateRef.current;
      // If user clicks an object inside the house while door is closed, auto-open door when heading inside
      if (target.id === 'house-lamp' && !s.doorOpen) {
        s.doorOpen = true;
      }
      s.pendingInteract = target;
      s.clickTarget = null;
      s.exploreActive = false;
      const dist = Math.hypot(target.x - s.posX, target.z - s.posZ);
      if (dist <= target.approachRadius + 0.35) {
        executeInteractionOnArrival(target);
      } else {
        s.behavior = dist > 5 ? 'run' : 'walk';
        s.behaviorTimer = 0;
      }
    };

    const triggerCommand = (cmd: PetAnimationCommand | 'explore') => {
      const s = stateRef.current;
      if (cmd === 'explore') {
        s.exploreActive = true;
        s.pendingInteract = null;
        s.clickTarget = null;
        s.explorePauseTimer = 0;
        s.exploreWaypointIdx = (s.exploreWaypointIdx + 1) % EXPLORE_WAYPOINTS.length;
        s.behavior = 'walk';
        s.behaviorTimer = 0;
        s.lastInteraction = `${s.petName} is exploring the estate`;
        return;
      }

      s.exploreActive = false;
      s.pendingInteract = null;
      s.clickTarget = null;

      if (cmd === 'stop') {
        s.behavior = 'idle';
        s.behaviorTimer = 0;
        return;
      }

      s.behavior = cmd;
      s.behaviorTimer = 0;

      if (cmd === 'jump') {
        s.jumpVelocity = 5.0;
      } else if (cmd === 'celebrate') {
        s.jumpVelocity = 4.4;
      } else if (cmd === 'walk' || cmd === 'run') {
        s.exploreActive = true;
        s.exploreWaypointIdx = (s.exploreWaypointIdx + 1) % EXPLORE_WAYPOINTS.length;
      }
    };

    // React to external Aether AI Agent animation commands seamlessly!
    useEffect(() => {
      if (!animationSignal || animationSignal.seq === 0) return;
      triggerCommand(animationSignal.command);
    }, [animationSignal]);

    useImperativeHandle(ref, () => ({
      returnToHome: () => {
        const s = stateRef.current;
        s.posX = -1.5;
        s.posZ = -0.8;
        s.facingYaw = 0;
        s.jumpHeight = 0;
        s.jumpVelocity = 0;
        s.clickTarget = null;
        s.pendingInteract = null;
        s.exploreActive = false;
        s.behavior = 'wave';
        s.behaviorTimer = 0;
        s.cameraMode = 'house';
        s.cameraPresetActive = true;
        callbacksRef.current.onCameraModeChange('house');
      },
      setCameraMode: (mode: WorldCameraMode) => {
        stateRef.current.cameraMode = mode;
        stateRef.current.cameraPresetActive = mode !== 'follow' && mode !== 'free';
        callbacksRef.current.onCameraModeChange(mode);
      },
      triggerBehavior: (cmd) => {
        triggerCommand(cmd);
      },
      interactWithNearest: () => {
        const s = stateRef.current;
        const list = buildInteractablesList(s.world.placedItems, s.doorOpen, s.lampOn);
        let closest: WorldInteractableTarget | null = null;
        let bestDist = 5.2;
        for (const t of list) {
          const d = Math.hypot(t.x - s.posX, t.z - s.posZ);
          if (d < bestDist) {
            bestDist = d;
            closest = t;
          }
        }
        if (closest) {
          startApproachToTarget(closest);
        }
      },
      interactWithTargetId: (id: string) => {
        const s = stateRef.current;
        const list = buildInteractablesList(s.world.placedItems, s.doorOpen, s.lampOn);
        const found = list.find((t) => t.id === id);
        if (found) startApproachToTarget(found);
      },
      toggleFrontDoor: () => {
        const s = stateRef.current;
        s.doorOpen = !s.doorOpen;
        s.lastInteraction = s.doorOpen ? 'Opened front glass door' : 'Closed front glass door';
      },
    }));

    // Desktop keyboard controls (never fire when typing in forms/inputs)
    useEffect(() => {
      const isTypingTarget = (el: EventTarget | null) => {
        if (!(el instanceof HTMLElement)) return false;
        const tag = el.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (isTypingTarget(e.target)) return;
        const k = e.key.toLowerCase();
        const s = stateRef.current;
        if (k === 'w' || k === 'arrowup') {
          s.keys.w = true;
          s.clickTarget = null;
          s.pendingInteract = null;
          s.exploreActive = false;
        } else if (k === 's' || k === 'arrowdown') {
          s.keys.s = true;
          s.clickTarget = null;
          s.pendingInteract = null;
          s.exploreActive = false;
        } else if (k === 'a' || k === 'arrowleft') {
          s.keys.a = true;
          s.clickTarget = null;
          s.pendingInteract = null;
          s.exploreActive = false;
        } else if (k === 'd' || k === 'arrowright') {
          s.keys.d = true;
          s.clickTarget = null;
          s.pendingInteract = null;
          s.exploreActive = false;
        } else if (k === 'shift') {
          s.keys.shift = true;
        } else if (e.code === 'Space') {
          e.preventDefault();
          if (s.jumpHeight <= 0.02) {
            triggerCommand('jump');
          }
        } else if (k === 'e') {
          const list = buildInteractablesList(s.world.placedItems, s.doorOpen, s.lampOn);
          let closest: WorldInteractableTarget | null = null;
          let bestDist = 4.5;
          for (const t of list) {
            const d = Math.hypot(t.x - s.posX, t.z - s.posZ);
            if (d < bestDist) {
              bestDist = d;
              closest = t;
            }
          }
          if (closest) startApproachToTarget(closest);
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
    }, []);

    // Virtual Joystick pointer handlers
    const updateJoyPosition = (clientX: number, clientY: number) => {
      const maxR = 36;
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
        stateRef.current.pendingInteract = null;
        stateRef.current.exploreActive = false;
      }
    };

    const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      joyPointerId.current = e.pointerId;
      const rect = e.currentTarget.getBoundingClientRect();
      joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      updateJoyPosition(e.clientX, e.clientY);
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
          powerPreference: 'high-performance',
        });
      } catch {
        setContextLost(true);
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onContextRestored = () => setContextLost(false);
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      const scene = new THREE.Scene();
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();

      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      const camera = new THREE.PerspectiveCamera(44, w / h, 0.15, 140);
      camera.position.set(-1.5, 6.2, 8.2);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.enablePan = true;
      controls.minDistance = 3.2;
      controls.maxDistance = 32;
      controls.minPolarAngle = Math.PI * 0.12;
      controls.maxPolarAngle = Math.PI * 0.46;
      controls.target.set(-1.5, 1.0, -0.6);

      controls.addEventListener('start', () => {
        stateRef.current.cameraPresetActive = false;
      });

      // Build the Personal 3D Home Environment
      const env = createPersonalWorldEnvironment(
        scene,
        renderer,
        isSoftwareGl,
        stateRef.current.world.presetId,
        stateRef.current.world.houseAccentColor
      );
      env.applyPreset(
        stateRef.current.world.presetId,
        stateRef.current.world.houseAccentColor,
        stateRef.current.world.lightingMood,
        stateRef.current.world.lightIntensity
      );
      env.syncPlacedItems(stateRef.current.world.placedItems, null);
      envRef.current = env;

      // Reuse the EXACT existing articulated Aether 3D rig
      const petRig = createAetherPetRig(stateRef.current.petFinish);
      scene.add(petRig.root);
      scene.add(petRig.shadowPlane);

      // Click-to-move beacon ring
      const beaconGeo = new THREE.TorusGeometry(0.38, 0.028, 12, 40);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.9,
      });
      const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
      beaconMesh.rotation.x = Math.PI / 2;
      beaconMesh.visible = false;
      scene.add(beaconMesh);

      // Decorate-mode placement ghost ring
      const ghostGeo = new THREE.CylinderGeometry(0.75, 0.85, 0.08, 28);
      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.55,
      });
      const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
      ghostMesh.visible = false;
      scene.add(ghostMesh);

      // Pointer raycasting for click-to-move, object interactions, and Decorate Mode placement
      let pointerDown = { x: 0, y: 0 };
      let lastHoverCheck = 0;

      const updateNdc = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        pointerDown = { x: e.clientX, y: e.clientY };
      };

      const onPointerMove = (e: PointerEvent) => {
        const now = performance.now();
        if (now - lastHoverCheck < 55) return;
        lastHoverCheck = now;

        const s = stateRef.current;
        updateNdc(e.clientX, e.clientY);
        _raycaster.setFromCamera(_ndc, camera);

        // Placement / move ghost preview in Decorate Mode
        if (s.decorateMode && (s.placingCatalogId || s.movingItemId)) {
          if (_raycaster.ray.intersectPlane(_groundPlane, _hitPoint)) {
            const catId =
              s.placingCatalogId ||
              s.world.placedItems.find((i) => i.id === s.movingItemId)?.catalogId;
            const radius = catId ? WORLD_CATALOG_MAP[catId]?.radius ?? 0.75 : 0.75;
            const valid = isPlacementValid(
              _hitPoint.x,
              _hitPoint.z,
              radius,
              s.world.placedItems,
              s.movingItemId ?? undefined
            );
            const gy = getWorldGroundHeight(_hitPoint.x, _hitPoint.z);
            ghostMesh.visible = true;
            ghostMesh.position.set(_hitPoint.x, gy + 0.06, _hitPoint.z);
            ghostMesh.scale.set(radius / 0.75, 1, radius / 0.75);
            ghostMat.color.setHex(valid ? 0x10b981 : 0xf43f5e);
            renderer.domElement.style.cursor = valid ? 'crosshair' : 'not-allowed';
          }
          setHoverLabel(null);
          return;
        }

        ghostMesh.visible = false;
        const hits = _raycaster.intersectObjects(env.interactiveMeshes, true);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData.interactId as string | undefined;
          if (hitId) {
            const list = buildInteractablesList(s.world.placedItems, s.doorOpen, s.lampOn);
            const found = list.find((t) => t.id === hitId);
            if (found) {
              renderer.domElement.style.cursor = 'pointer';
              setHoverLabel(
                s.decorateMode
                  ? found.isPlacedItem
                    ? `Select ${found.label}`
                    : null
                  : `${found.label} · ${found.actionHint}`
              );
              return;
            }
          }
        }
        renderer.domElement.style.cursor = 'grab';
        setHoverLabel(null);
      };

      const onPointerUp = (e: PointerEvent) => {
        const moveDist = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
        if (moveDist > 7) return; // Orbit drag, not click

        const s = stateRef.current;
        updateNdc(e.clientX, e.clientY);
        _raycaster.setFromCamera(_ndc, camera);

        // 1. Decorate Mode: place new object or relocate selected object
        if (s.decorateMode && (s.placingCatalogId || s.movingItemId)) {
          if (_raycaster.ray.intersectPlane(_groundPlane, _hitPoint)) {
            const catId =
              s.placingCatalogId ||
              s.world.placedItems.find((i) => i.id === s.movingItemId)?.catalogId;
            const radius = catId ? WORLD_CATALOG_MAP[catId]?.radius ?? 0.75 : 0.75;
            const valid = isPlacementValid(
              _hitPoint.x,
              _hitPoint.z,
              radius,
              s.world.placedItems,
              s.movingItemId ?? undefined
            );
            if (valid) {
              const rx = Number(_hitPoint.x.toFixed(2));
              const rz = Number(_hitPoint.z.toFixed(2));
              if (s.placingCatalogId) {
                callbacksRef.current.onPlaceNewItem(s.placingCatalogId, rx, rz);
              } else if (s.movingItemId) {
                callbacksRef.current.onMovePlacedItem(s.movingItemId, rx, rz);
              }
              ghostMesh.visible = false;
            }
          }
          return;
        }

        // 2. Raycast interactive objects
        const hits = _raycaster.intersectObjects(env.interactiveMeshes, true);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData.interactId as string | undefined;
          if (hitId) {
            if (s.decorateMode) {
              const isPlaced = s.world.placedItems.some((p) => p.id === hitId);
              if (isPlaced) {
                callbacksRef.current.onSelectPlacedItem(hitId);
                return;
              }
            } else {
              const list = buildInteractablesList(s.world.placedItems, s.doorOpen, s.lampOn);
              const target = list.find((t) => t.id === hitId);
              if (target) {
                startApproachToTarget(target);
                return;
              }
            }
          }
        }

        // 3. Click ground to walk Aether there (in normal explore mode)
        if (!s.decorateMode && _raycaster.ray.intersectPlane(_groundPlane, _hitPoint)) {
          const cx = Math.max(-WORLD_BOUNDARY + 0.5, Math.min(WORLD_BOUNDARY - 0.5, _hitPoint.x));
          const cz = Math.max(-WORLD_BOUNDARY + 0.5, Math.min(WORLD_BOUNDARY - 0.5, _hitPoint.z));
          s.clickTarget = { x: cx, z: cz };
          s.pendingInteract = null;
          s.exploreActive = false;
          const dist = Math.hypot(cx - s.posX, cz - s.posZ);
          s.behavior = dist > 5.5 ? 'run' : 'walk';
          s.behaviorTimer = 0;
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const clock = new THREE.Clock();
      let frameId = 0;
      let disposed = false;
      let lastFinish = stateRef.current.petFinish;
      let walkPhase = 0;
      let statusSyncTimer = 0;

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

        if (s.petFinish !== lastFinish) {
          lastFinish = s.petFinish;
          petRig.applyFinish(s.petFinish);
        }

        s.behaviorTimer += delta;
        const colliders = buildWorldColliders(s.doorOpen, s.world.placedItems);

        let moveSpeed = 0;
        let isRunning = false;
        _prevPetPos.set(s.posX, 0, s.posZ);

        if (!prefersReducedMotion) {
          // 1. Resolve Pet Movement: Manual WASD/Joystick > Pending Interaction > Click Target > Follow > Explore
          const inputForward = (s.keys.w ? 1 : 0) - (s.keys.s ? 1 : 0) - s.joyVec.z;
          const inputRight = (s.keys.d ? 1 : 0) - (s.keys.a ? 1 : 0) + s.joyVec.x;

          if (Math.abs(inputForward) > 0.05 || Math.abs(inputRight) > 0.05) {
            camera.getWorldDirection(_camForward);
            _camForward.y = 0;
            if (_camForward.lengthSq() > 0.0001) _camForward.normalize();
            _camRight.crossVectors(_camForward, _upAxis).normalize();

            _moveVec
              .set(0, 0, 0)
              .addScaledVector(_camForward, inputForward)
              .addScaledVector(_camRight, inputRight);

            const mag = Math.min(1, _moveVec.length());
            if (mag > 0.05) {
              _moveVec.normalize();
              isRunning = s.keys.shift || mag > 0.84;
              moveSpeed = (isRunning ? 5.2 : 3.0) * mag;
              s.posX += _moveVec.x * moveSpeed * delta;
              s.posZ += _moveVec.z * moveSpeed * delta;
              const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
              s.facingYaw +=
                normalizeAngleDelta(s.facingYaw, targetYaw) * (1 - Math.exp(-10 * delta));
              if (
                s.behavior === 'sit' ||
                s.behavior === 'sleep' ||
                s.behavior === 'wave' ||
                s.behavior === 'idle'
              ) {
                s.behavior = isRunning ? 'run' : 'walk';
              }
            }
          } else if (s.pendingInteract) {
            const target = s.pendingInteract;
            // Live position for moving bouncy balls
            const liveMesh = target.isPlacedItem ? env.placedMeshes.get(target.id) : null;
            const tx = liveMesh ? liveMesh.position.x : target.x;
            const tz = liveMesh ? liveMesh.position.z : target.z;
            const steer = computeAvoidanceVelocity(s.posX, s.posZ, tx, tz, colliders);
            if (steer.dist <= target.approachRadius) {
              executeInteractionOnArrival({ ...target, x: tx, z: tz });
            } else {
              isRunning = steer.dist > 4.8;
              moveSpeed = isRunning ? 4.8 : 2.9;
              s.posX += steer.dirX * moveSpeed * delta;
              s.posZ += steer.dirZ * moveSpeed * delta;
              const yaw = Math.atan2(steer.dirX, steer.dirZ);
              s.facingYaw += normalizeAngleDelta(s.facingYaw, yaw) * (1 - Math.exp(-9 * delta));
            }
          } else if (s.clickTarget) {
            const steer = computeAvoidanceVelocity(
              s.posX,
              s.posZ,
              s.clickTarget.x,
              s.clickTarget.z,
              colliders
            );
            if (steer.dist < 0.25) {
              s.clickTarget = null;
              s.behavior = 'idle';
            } else {
              isRunning = steer.dist > 4.8;
              moveSpeed = isRunning ? 4.6 : 2.8;
              s.posX += steer.dirX * moveSpeed * delta;
              s.posZ += steer.dirZ * moveSpeed * delta;
              const yaw = Math.atan2(steer.dirX, steer.dirZ);
              s.facingYaw += normalizeAngleDelta(s.facingYaw, yaw) * (1 - Math.exp(-9 * delta));
            }
          } else if (s.behavior === 'follow') {
            // Walk smoothly toward a cozy distance in front of the user's camera
            const toCamX = camera.position.x - s.posX;
            const toCamZ = camera.position.z - s.posZ;
            const camDist = Math.hypot(toCamX, toCamZ);
            if (camDist > 4.2) {
              const goalX = camera.position.x - (toCamX / camDist) * 3.4;
              const goalZ = camera.position.z - (toCamZ / camDist) * 3.4;
              const steer = computeAvoidanceVelocity(s.posX, s.posZ, goalX, goalZ, colliders);
              isRunning = camDist > 9;
              moveSpeed = isRunning ? 4.6 : 2.8;
              s.posX += steer.dirX * moveSpeed * delta;
              s.posZ += steer.dirZ * moveSpeed * delta;
              const yaw = Math.atan2(steer.dirX, steer.dirZ);
              s.facingYaw += normalizeAngleDelta(s.facingYaw, yaw) * (1 - Math.exp(-9 * delta));
            } else {
              const yaw = Math.atan2(toCamX, toCamZ);
              s.facingYaw += normalizeAngleDelta(s.facingYaw, yaw) * (1 - Math.exp(-8 * delta));
            }
          } else if (s.exploreActive) {
            if (s.explorePauseTimer > 0) {
              s.explorePauseTimer -= delta;
            } else {
              let wp = EXPLORE_WAYPOINTS[s.exploreWaypointIdx % EXPLORE_WAYPOINTS.length];
              // Skip indoor waypoint if front door is closed
              if (wp.id === 'living-room' && !s.doorOpen) {
                s.exploreWaypointIdx = (s.exploreWaypointIdx + 1) % EXPLORE_WAYPOINTS.length;
                wp = EXPLORE_WAYPOINTS[s.exploreWaypointIdx];
              }
              const steer = computeAvoidanceVelocity(s.posX, s.posZ, wp.x, wp.z, colliders);
              if (steer.dist < 0.75) {
                s.explorePauseTimer = 2.4;
                s.exploreWaypointIdx = (s.exploreWaypointIdx + 1) % EXPLORE_WAYPOINTS.length;
                s.behavior = Math.random() > 0.5 ? 'idle' : 'listen';
              } else {
                isRunning = s.behavior === 'run';
                moveSpeed = isRunning ? 4.4 : 2.45;
                s.posX += steer.dirX * moveSpeed * delta;
                s.posZ += steer.dirZ * moveSpeed * delta;
                const yaw = Math.atan2(steer.dirX, steer.dirZ);
                s.facingYaw += normalizeAngleDelta(s.facingYaw, yaw) * (1 - Math.exp(-8 * delta));
              }
            }
          }

          // 2. Enforce solid collisions + estate boundary
          const resolved = resolveWorldPosition(s.posX, s.posZ, PET_COLLISION_RADIUS, colliders);
          s.posX = resolved.x;
          s.posZ = resolved.z;

          // If user was walking via keyboard and released keys, return smoothly to idle
          if (
            moveSpeed < 0.05 &&
            !s.exploreActive &&
            !s.clickTarget &&
            !s.pendingInteract &&
            (s.behavior === 'walk' || s.behavior === 'run')
          ) {
            s.behavior = 'idle';
          }

          // 3. Dynamic Playground Ball Physics (Aether proximity nudge + rolling bounce)
          for (const [ballId, runtime] of env.ballRuntime.entries()) {
            const mesh = env.placedMeshes.get(ballId);
            if (!mesh) continue;

            // Proximity nudge if Aether runs into the ball
            const bdx = mesh.position.x - s.posX;
            const bdz = mesh.position.z - s.posZ;
            const bDist = Math.hypot(bdx, bdz);
            if (bDist < 0.92 && moveSpeed > 0.2) {
              const nx = bdx / (bDist || 1);
              const nz = bdz / (bDist || 1);
              runtime.vx = nx * (moveSpeed + 2.8);
              runtime.vz = nz * (moveSpeed + 2.8);
              runtime.vy = Math.max(runtime.vy, 2.8);
            }

            if (Math.hypot(runtime.vx, runtime.vz) > 0.04 || runtime.y > 0.01 || runtime.vy > 0.01) {
              const nextX = mesh.position.x + runtime.vx * delta;
              const nextZ = mesh.position.z + runtime.vz * delta;
              const ballRes = resolveWorldPosition(nextX, nextZ, 0.42, colliders);
              if (ballRes.collided) {
                runtime.vx *= -0.68;
                runtime.vz *= -0.68;
              }
              mesh.position.x = ballRes.x;
              mesh.position.z = ballRes.z;

              // Spin ball proportionally to velocity
              mesh.rotation.x += runtime.vz * delta * 2.2;
              mesh.rotation.z -= runtime.vx * delta * 2.2;

              // Friction decay
              const drag = Math.exp(-1.6 * delta);
              runtime.vx *= drag;
              runtime.vz *= drag;

              // Vertical bounce
              runtime.y += runtime.vy * delta;
              runtime.vy -= 14.5 * delta;
              if (runtime.y <= 0) {
                runtime.y = 0;
                runtime.vy = Math.abs(runtime.vy) > 1.2 ? -runtime.vy * 0.52 : 0;
              }
              const gy = getWorldGroundHeight(mesh.position.x, mesh.position.z);
              mesh.position.y = gy + runtime.y;
            }
          }

          // 4. Click-to-move beacon visual
          if (s.clickTarget) {
            const gy = getWorldGroundHeight(s.clickTarget.x, s.clickTarget.z);
            beaconMesh.visible = true;
            beaconMesh.position.set(s.clickTarget.x, gy + 0.06, s.clickTarget.z);
            const pulse = 0.86 + Math.sin(elapsed * 7) * 0.16;
            beaconMesh.scale.set(pulse, pulse, 1);
          } else {
            beaconMesh.visible = false;
          }

          // 5. Jump physics
          if (s.jumpHeight > 0 || s.jumpVelocity > 0) {
            s.jumpHeight += s.jumpVelocity * delta;
            s.jumpVelocity -= 14.0 * delta;
            if (s.jumpHeight <= 0) {
              s.jumpHeight = 0;
              s.jumpVelocity = 0;
              if (s.behavior === 'jump') {
                s.behavior = 'idle';
              }
            }
          }

          // Auto-finish timed gestures
          if (s.behavior === 'wave' && s.behaviorTimer > 3.0) {
            s.behavior = 'idle';
          }
          if (s.behavior === 'celebrate' && s.behaviorTimer > 2.8) {
            s.behavior = 'idle';
          }

          // 6. Drive the EXACT shared Aether articulated rig animation controller
          walkPhase += delta * (isRunning ? 12.5 : moveSpeed > 0.1 ? 7.8 : 0);
          const groundY = getWorldGroundHeight(s.posX, s.posZ);

          s.facingYaw = updateAetherPetAnimation(
            petRig,
            {
              behavior: s.behavior,
              mood: s.petMood,
              haloEnabled: s.petHaloEnabled,
              posX: s.posX,
              posZ: s.posZ,
              groundY,
              facingYaw: s.facingYaw,
              jumpHeight: s.jumpHeight,
              moveSpeed,
              isRunning,
              walkPhase,
              enableMovement: true,
              cameraPosition: camera.position,
            },
            delta,
            elapsed
          );

          // 7. Update animated environment (door swing, fountain droplets, ripples, fireflies, sparkles)
          env.update(delta, elapsed, s.doorOpen, s.lampOn);
        }

        // 8. Smooth Camera Following / Camera View Presets
        if (s.cameraPresetActive && s.cameraMode !== 'follow' && s.cameraMode !== 'free') {
          const preset = CAMERA_VIEWS[s.cameraMode];
          _targetPos.set(...preset.pos);
          _targetLook.set(...preset.target);
          camera.position.lerp(_targetPos, 1 - Math.exp(-4.5 * delta));
          controls.target.lerp(_targetLook, 1 - Math.exp(-5.0 * delta));
          if (camera.position.distanceTo(_targetPos) < 0.08) {
            s.cameraPresetActive = false;
          }
        } else if (s.cameraMode === 'follow' && !s.decorateMode) {
          const groundY = getWorldGroundHeight(s.posX, s.posZ);
          const dxPet = s.posX - _prevPetPos.x;
          const dzPet = s.posZ - _prevPetPos.z;
          // Gently translate camera along with pet motion so user can still freely orbit around Aether!
          camera.position.x += dxPet * 0.85;
          camera.position.z += dzPet * 0.85;
          _targetLook.set(s.posX, groundY + 1.0 + s.jumpHeight * 0.35, s.posZ);
          controls.target.lerp(_targetLook, 1 - Math.exp(-6 * delta));
        }

        controls.update();
        renderer.render(scene, camera);

        // Throttled HUD status sync (~5 times/sec) so React never re-renders at 60fps
        statusSyncTimer += delta;
        if (statusSyncTimer >= 0.2) {
          statusSyncTimer = 0;
          const list = buildInteractablesList(s.world.placedItems, s.doorOpen, s.lampOn);
          let nearest: WorldInteractableTarget | null = null;
          let bestDist = 4.2;
          for (const t of list) {
            const d = Math.hypot(t.x - s.posX, t.z - s.posZ);
            if (d < bestDist) {
              bestDist = d;
              nearest = t;
            }
          }
          callbacksRef.current.onStatusUpdate({
            behavior: s.exploreActive && s.behavior === 'walk' ? 'exploring' : s.behavior,
            zoneLabel: getZoneName(s.posX, s.posZ),
            nearestTarget: nearest,
            doorOpen: s.doorOpen,
            lampOn: s.lampOn,
            lastInteraction: s.lastInteraction,
          });
        }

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
          const nw = Math.max(1, Math.floor(entry.contentRect.width));
          const nh = Math.max(1, Math.floor(entry.contentRect.height));
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh);
          if (prefersReducedMotion) renderer.render(scene, camera);
        }
      });
      resizeObserver.observe(container);

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        controls.dispose();
        envTexture.dispose();
        env.dispose();
        envRef.current = null;
        petRig.dispose();
        beaconGeo.dispose();
        beaconMat.dispose();
        ghostGeo.dispose();
        ghostMat.dispose();
        renderer.dispose();
      };
    }, []);

    return (
      <div className="relative w-full h-full overflow-hidden select-none bg-[#070B18]">
        {contextLost ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
            <img
              src={ZYNORA_ASSETS.heroCompanion}
              alt="Zynora 3D Home fallback"
              referrerPolicy="no-referrer"
              className="w-48 h-48 rounded-2xl object-cover opacity-80"
            />
            <p className="text-sm text-[#D8DFF2]">
              WebGL context was paused by your browser. Reload or switch tabs to restore your 3D Home.
            </p>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="w-full h-full touch-none"
            aria-label="Zynora Personal 3D Home interactive world. Drag to orbit camera, click ground to walk, click objects to interact, or use WASD and Space."
          />
        )}

        {/* Crisp object hover hint at bottom-above-dock (no backdrop-filter over WebGL) */}
        {hoverLabel && !contextLost && (
          <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded-lg bg-[#0A0E1F]/95 border border-[#22D3EE]/35 text-xs font-medium text-[#E6EEFF] whitespace-nowrap">
            {hoverLabel}
          </div>
        )}

        {/* Mobile / Touch Virtual Joystick (bottom-left) */}
        {!decorateMode && !contextLost && (
          <div
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            aria-label="Virtual movement joystick"
            title="Drag to move Aether around your 3D home"
            className="absolute bottom-5 left-4 z-10 w-24 h-24 rounded-full bg-[#090D1D]/88 border border-white/[0.15] flex items-center justify-center touch-none cursor-pointer"
          >
            <div className="w-10 h-10 rounded-full border border-dashed border-white/[0.18]" />
            <div
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              className="absolute w-9 h-9 rounded-full bg-gradient-to-tr from-[#7C5CFF] to-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.45)] pointer-events-none"
            />
          </div>
        )}
      </div>
    );
  }
);
