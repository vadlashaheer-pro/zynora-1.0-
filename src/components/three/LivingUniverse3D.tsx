import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createAvatarRig, updateAvatarAnimation, type AvatarRig } from './avatarRig';
import {
  buildLivingUniverseScene,
  groundHeightAt,
  type LivingUniverseSceneHandles,
  type WorldInteractableNode,
} from './livingUniverseBuilder';
import {
  createPetSpeciesRig,
  updateSpeciesPetAnimation,
  type PetSpeciesRig,
} from './petSpeciesRig';
import { detectSoftwareGl } from './threeCapabilities';
import {
  detectZoneAtPosition,
  UNIVERSE_ZONE_MAP,
} from '../../data/livingUniverseZones';
import type { AiPetProfile, AvatarAnimationId, PetMotionId, UserAvatarProfile } from '../../types/characters';
import type {
  PetCompanionMode,
  UniverseZoneId,
  WorldCameraMode,
  WorldInteractablePrompt,
} from '../../types/universe';
import type { WorldTimeOfDay } from '../../types/world';

export interface LivingUniverse3DHandle {
  teleportToZone: (zoneId: UniverseZoneId) => void;
  triggerAvatarEmote: (anim: AvatarAnimationId) => void;
  triggerJump: () => void;
  setJoystickVector: (dx: number, dz: number) => void;
  setMobileSprint: (sprinting: boolean) => void;
  triggerPetCelebration: () => void;
  recallPetToAvatar: () => void;
  interactWithNearest: () => WorldInteractablePrompt | null;
}

interface LivingUniverse3DProps {
  avatar: UserAvatarProfile;
  pet: AiPetProfile;
  initialZone: UniverseZoneId;
  timeOfDay: WorldTimeOfDay;
  cameraMode: WorldCameraMode;
  petMode: PetCompanionMode;
  collectedRelics: string[];
  activatedRunes: string[];
  chestOpened: boolean;
  cityDoorOpen: boolean;
  onZoneChange: (zoneId: UniverseZoneId) => void;
  onNearbyInteractableChange: (prompt: WorldInteractablePrompt | null) => void;
  onInteract: (prompt: WorldInteractablePrompt) => void;
  className?: string;
}

const LIGHTING_PRESETS: Record<
  WorldTimeOfDay,
  { sky: number; fog: number; sunColor: number; sunInt: number; hemiSky: number; hemiGround: number }
> = {
  sunrise: {
    sky: 0x262044,
    fog: 0x231d3d,
    sunColor: 0xffb878,
    sunInt: 2.3,
    hemiSky: 0xf9a8d4,
    hemiGround: 0x1e1b33,
  },
  day: {
    sky: 0x132346,
    fog: 0x132242,
    sunColor: 0xfff8e7,
    sunInt: 2.6,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x1c273b,
  },
  sunset: {
    sky: 0x2a183b,
    fog: 0x241534,
    sunColor: 0xff8a5b,
    sunInt: 2.2,
    hemiSky: 0xf472b6,
    hemiGround: 0x1c1429,
  },
  night: {
    sky: 0x070b1a,
    fog: 0x080d1e,
    sunColor: 0x93c5fd,
    sunInt: 1.55,
    hemiSky: 0x6366f1,
    hemiGround: 0x0c1224,
  },
};

export const LivingUniverse3D = forwardRef<LivingUniverse3DHandle, LivingUniverse3DProps>(
  function LivingUniverse3D(
    {
      avatar,
      pet,
      initialZone,
      timeOfDay,
      cameraMode,
      petMode,
      collectedRelics,
      activatedRunes,
      chestOpened,
      cityDoorOpen,
      onZoneChange,
      onNearbyInteractableChange,
      onInteract,
      className = 'w-full h-full',
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);

    // Live mutable refs so the Three.js loop stays butter-smooth without tearing down the WebGL context
    const stateRef = useRef({
      timeOfDay,
      cameraMode,
      petMode,
      collectedRelics,
      activatedRunes,
      chestOpened,
      cityDoorOpen,
      onZoneChange,
      onNearbyInteractableChange,
      onInteract,
    });
    stateRef.current = {
      timeOfDay,
      cameraMode,
      petMode,
      collectedRelics,
      activatedRunes,
      chestOpened,
      cityDoorOpen,
      onZoneChange,
      onNearbyInteractableChange,
      onInteract,
    };

    const avatarRigRef = useRef<AvatarRig | null>(null);
    const petRigRef = useRef<PetSpeciesRig | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);

    const avatarPos = useRef(new THREE.Vector3(...UNIVERSE_ZONE_MAP[initialZone].spawn, 0));
    const avatarVelY = useRef(0);
    const avatarGrounded = useRef(true);
    const avatarYaw = useRef(0);
    const avatarEmote = useRef<{ anim: AvatarAnimationId; until: number } | null>(null);

    const petPos = useRef(
      new THREE.Vector3(
        UNIVERSE_ZONE_MAP[initialZone].spawn[0] + 1.9,
        0,
        UNIVERSE_ZONE_MAP[initialZone].spawn[1] + 1.2
      )
    );
    const petYaw = useRef(0);
    const petExploreTarget = useRef(new THREE.Vector3(0, 0, 0));
    const petCelebrateUntil = useRef(0);

    const camYaw = useRef(0);
    const camPitch = useRef(0.36);
    const camDist = useRef(9.5);

    const keys = useRef<Record<string, boolean>>({});
    const joystick = useRef({ dx: 0, dz: 0, sprint: false });
    const nearestRef = useRef<WorldInteractableNode | null>(null);
    const lastZoneRef = useRef<UniverseZoneId>(initialZone);

    // Normalize initial spawn (spawn is [x, z])
    useEffect(() => {
      const [sx, sz] = UNIVERSE_ZONE_MAP[initialZone].spawn;
      avatarPos.current.set(sx, groundHeightAt(sx, sz), sz);
      petPos.current.set(sx + 2.0, groundHeightAt(sx + 2.0, sz + 1.2), sz + 1.2);
      lastZoneRef.current = initialZone;
    }, [initialZone]);

    useImperativeHandle(ref, () => ({
      teleportToZone: (zoneId: UniverseZoneId) => {
        const meta = UNIVERSE_ZONE_MAP[zoneId];
        if (!meta) return;
        const [sx, sz] = meta.spawn;
        const sy = groundHeightAt(sx, sz);
        avatarPos.current.set(sx, sy, sz);
        avatarVelY.current = 0;
        avatarGrounded.current = true;
        petPos.current.set(sx + 2.0, groundHeightAt(sx + 2.0, sz + 1.4), sz + 1.4);
        lastZoneRef.current = zoneId;
        stateRef.current.onZoneChange(zoneId);
      },
      triggerAvatarEmote: (anim: AvatarAnimationId) => {
        avatarEmote.current = { anim, until: performance.now() + 2600 };
      },
      triggerJump: () => {
        if (avatarGrounded.current) {
          avatarVelY.current = 9.4;
          avatarGrounded.current = false;
        }
      },
      setJoystickVector: (dx: number, dz: number) => {
        joystick.current.dx = dx;
        joystick.current.dz = dz;
      },
      setMobileSprint: (sprinting: boolean) => {
        joystick.current.sprint = sprinting;
      },
      triggerPetCelebration: () => {
        petCelebrateUntil.current = performance.now() + 3000;
      },
      recallPetToAvatar: () => {
        const tx = avatarPos.current.x + Math.cos(avatarYaw.current) * 1.8;
        const tz = avatarPos.current.z + Math.sin(avatarYaw.current) * 1.8;
        petPos.current.set(tx, groundHeightAt(tx, tz), tz);
        petCelebrateUntil.current = performance.now() + 1800;
      },
      interactWithNearest: () => {
        const node = nearestRef.current;
        if (node) {
          stateRef.current.onInteract(node);
          return node;
        }
        return null;
      },
    }));

    // Rebuild Avatar rig cleanly whenever appearance/gear changes
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (avatarRigRef.current) {
        scene.remove(avatarRigRef.current.root);
        avatarRigRef.current.dispose();
      }
      const nextRig = createAvatarRig(avatar);
      nextRig.root.position.copy(avatarPos.current);
      nextRig.root.rotation.y = avatarYaw.current;
      scene.add(nextRig.root);
      avatarRigRef.current = nextRig;
    }, [avatar]);

    // Rebuild AI Pet rig cleanly whenever species/skin/accessories change
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (petRigRef.current) {
        scene.remove(petRigRef.current.root);
        petRigRef.current.dispose();
      }
      const nextPet = createPetSpeciesRig(pet);
      nextPet.root.position.copy(petPos.current);
      nextPet.root.rotation.y = petYaw.current;
      scene.add(nextPet.root);
      petRigRef.current = nextPet;
    }, [pet]);

    // Core Three.js scene lifecycle
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const isSoftware = detectSoftwareGl();
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftware,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2));
      renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.shadowMap.enabled = !isSoftware;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      sceneRef.current = scene;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;

      const camera = new THREE.PerspectiveCamera(
        52,
        (container.clientWidth || 800) / Math.max(1, container.clientHeight || 560),
        0.1,
        240
      );

      // Lights
      const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x1c273b, 0.95);
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xfff8e7, 2.4);
      sun.position.set(28, 46, 24);
      sun.castShadow = !isSoftware;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 4;
      sun.shadow.camera.far = 140;
      const d = 52;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      scene.add(sun);

      const world: LivingUniverseSceneHandles = buildLivingUniverseScene();
      scene.add(world.root);

      // Mount initial Avatar & AI Pet rigs
      const initialAvatar = createAvatarRig(avatar);
      initialAvatar.root.position.copy(avatarPos.current);
      scene.add(initialAvatar.root);
      avatarRigRef.current = initialAvatar;

      const initialPet = createPetSpeciesRig(pet);
      initialPet.root.position.copy(petPos.current);
      scene.add(initialPet.root);
      petRigRef.current = initialPet;

      // Keyboard controls (ignoring when typing inside an input/textarea)
      const isTyping = (target: EventTarget | null) => {
        if (!(target instanceof HTMLElement)) return false;
        const tag = target.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (isTyping(e.target)) return;
        const k = e.key.toLowerCase();
        keys.current[k] = true;
        if (k === ' ' && avatarGrounded.current) {
          e.preventDefault();
          avatarVelY.current = 9.4;
          avatarGrounded.current = false;
        } else if (k === 'e' && nearestRef.current) {
          stateRef.current.onInteract(nearestRef.current);
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        keys.current[e.key.toLowerCase()] = false;
      };

      // Mouse / Pointer camera drag & zoom
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        camYaw.current -= dx * 0.0065;
        camPitch.current = THREE.MathUtils.clamp(camPitch.current + dy * 0.005, 0.14, 1.15);
      };
      const onPointerUp = () => {
        dragging = false;
      };
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        camDist.current = THREE.MathUtils.clamp(camDist.current + e.deltaY * 0.008, 4.5, 22);
      };

      const dom = renderer.domElement;
      dom.style.touchAction = 'none';
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      dom.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('wheel', onWheel, { passive: false });

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || 800;
        const h = Math.max(1, container.clientHeight || 560);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      // Animation loop
      const clock = new THREE.Clock();
      const dummy = new THREE.Object3D();
      const camTarget = new THREE.Vector3();
      const desiredCam = new THREE.Vector3();
      let rafId = 0;
      let lastNearbyId: string | null = null;
      let lastAppliedTod: WorldTimeOfDay | null = null;

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const delta = Math.min(0.05, clock.getDelta());
        const elapsed = clock.elapsedTime;
        const cur = stateRef.current;

        // Apply lighting preset dynamically
        if (lastAppliedTod !== cur.timeOfDay) {
          const lp = LIGHTING_PRESETS[cur.timeOfDay];
          scene.background = new THREE.Color(lp.sky);
          scene.fog = new THREE.FogExp2(lp.fog, 0.0085);
          sun.color.setHex(lp.sunColor);
          sun.intensity = lp.sunInt;
          hemi.color.setHex(lp.hemiSky);
          hemi.groundColor.setHex(lp.hemiGround);
          lastAppliedTod = cur.timeOfDay;
        }

        // 1. AVATAR MOVEMENT & PHYSICS (Primary Playable Character)
        let moveRight = joystick.current.dx;
        let moveForward = -joystick.current.dz;
        if (keys.current['w'] || keys.current['arrowup']) moveForward += 1;
        if (keys.current['s'] || keys.current['arrowdown']) moveForward -= 1;
        if (keys.current['d'] || keys.current['arrowright']) moveRight += 1;
        if (keys.current['a'] || keys.current['arrowleft']) moveRight -= 1;

        const inputLen = Math.hypot(moveRight, moveForward);
        const sprinting = Boolean(keys.current['shift'] || joystick.current.sprint);
        let avatarAnim: AvatarAnimationId = 'idle';

        if (inputLen > 0.05) {
          const nr = moveRight / Math.max(1, inputLen);
          const nf = moveForward / Math.max(1, inputLen);
          // Move relative to camera yaw
          const sinY = Math.sin(camYaw.current);
          const cosY = Math.cos(camYaw.current);
          const wx = -sinY * nf + cosY * nr;
          const wz = -cosY * nf - sinY * nr;

          const speed = sprinting ? 11.4 : 6.4;
          let nextX = THREE.MathUtils.clamp(avatarPos.current.x + wx * speed * delta, -73, 73);
          let nextZ = THREE.MathUtils.clamp(avatarPos.current.z + wz * speed * delta, -73, 73);

          // Obstacle collision push-out
          for (const col of world.colliders) {
            const dx = nextX - col.x;
            const dz = nextZ - col.z;
            const minR = col.radius + 0.55;
            const distSq = dx * dx + dz * dz;
            if (distSq < minR * minR && distSq > 0.0001) {
              const dist = Math.sqrt(distSq);
              nextX = col.x + (dx / dist) * minR;
              nextZ = col.z + (dz / dist) * minR;
            }
          }

          avatarPos.current.x = nextX;
          avatarPos.current.z = nextZ;

          const targetYaw = Math.atan2(wx, wz);
          let diff = targetYaw - avatarYaw.current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          avatarYaw.current += diff * Math.min(1, delta * 12);

          avatarAnim = sprinting ? 'run' : 'walk';
          avatarEmote.current = null;
        } else if (avatarEmote.current && performance.now() < avatarEmote.current.until) {
          avatarAnim = avatarEmote.current.anim;
        }

        // Gravity & Ground Elevation
        const floorY = groundHeightAt(avatarPos.current.x, avatarPos.current.z);
        if (!avatarGrounded.current || avatarPos.current.y > floorY + 0.02) {
          avatarVelY.current -= 24 * delta;
          avatarPos.current.y += avatarVelY.current * delta;
          if (avatarPos.current.y <= floorY) {
            avatarPos.current.y = floorY;
            avatarVelY.current = 0;
            avatarGrounded.current = true;
          } else {
            avatarAnim = 'jump';
          }
        } else {
          avatarPos.current.y = THREE.MathUtils.lerp(avatarPos.current.y, floorY, Math.min(1, delta * 15));
        }

        if (avatarRigRef.current) {
          avatarRigRef.current.root.position.copy(avatarPos.current);
          avatarRigRef.current.root.rotation.y = avatarYaw.current;
          updateAvatarAnimation(avatarRigRef.current, avatarAnim, elapsed, delta);
        }

        // 2. ZONE DISCOVERY CHECK
        const currentZone = detectZoneAtPosition(avatarPos.current.x, avatarPos.current.z);
        if (currentZone !== lastZoneRef.current) {
          lastZoneRef.current = currentZone;
          cur.onZoneChange(currentZone);
          petCelebrateUntil.current = performance.now() + 2000;
        }

        // 3. INDEPENDENT AI PET COMPANION CONTROLLER
        let petMotion: PetMotionId = 'idle';
        if (performance.now() < petCelebrateUntil.current) {
          petMotion = 'celebrate';
        } else if (cur.petMode === 'sit') {
          petMotion = 'sit';
        } else if (cur.petMode === 'sleep') {
          petMotion = 'sleep';
        } else if (cur.petMode === 'stay') {
          petMotion = 'idle';
        } else {
          // Follow or Explore Nearby
          let targetX = avatarPos.current.x - Math.sin(avatarYaw.current) * 1.9 + Math.cos(avatarYaw.current) * 1.4;
          let targetZ = avatarPos.current.z - Math.cos(avatarYaw.current) * 1.9 - Math.sin(avatarYaw.current) * 1.4;

          if (cur.petMode === 'explore') {
            const distToExplore = Math.hypot(
              petExploreTarget.current.x - petPos.current.x,
              petExploreTarget.current.z - petPos.current.z
            );
            const distExploreFromAvatar = Math.hypot(
              petExploreTarget.current.x - avatarPos.current.x,
              petExploreTarget.current.z - avatarPos.current.z
            );
            if (distToExplore < 1.2 || distExploreFromAvatar > 14) {
              const a = elapsed * 0.7 + Math.random() * Math.PI * 2;
              const r = 4.5 + Math.random() * 5.5;
              petExploreTarget.current.set(
                THREE.MathUtils.clamp(avatarPos.current.x + Math.cos(a) * r, -70, 70),
                0,
                THREE.MathUtils.clamp(avatarPos.current.z + Math.sin(a) * r, -70, 70)
              );
            }
            targetX = petExploreTarget.current.x;
            targetZ = petExploreTarget.current.z;
          }

          const pdx = targetX - petPos.current.x;
          const pdz = targetZ - petPos.current.z;
          const pDist = Math.hypot(pdx, pdz);

          if (pDist > 18) {
            // Instant catch-up if player teleported or jumped far ahead
            petPos.current.set(targetX, groundHeightAt(targetX, targetZ), targetZ);
          } else if (pDist > 0.65) {
            const pSpeed = pDist > 4.2 ? 9.5 : 5.2;
            petPos.current.x += (pdx / pDist) * Math.min(pDist, pSpeed * delta);
            petPos.current.z += (pdz / pDist) * Math.min(pDist, pSpeed * delta);
            const pTargetYaw = Math.atan2(pdx, pdz);
            let pdiff = pTargetYaw - petYaw.current;
            while (pdiff > Math.PI) pdiff -= Math.PI * 2;
            while (pdiff < -Math.PI) pdiff += Math.PI * 2;
            petYaw.current += pdiff * Math.min(1, delta * 10);
            petMotion = pDist > 4.2 ? 'run' : 'walk';
          } else {
            petMotion = cur.petMode === 'explore' ? 'curious' : 'idle';
          }
        }

        const petFloor = groundHeightAt(petPos.current.x, petPos.current.z);
        petPos.current.y = THREE.MathUtils.lerp(petPos.current.y, petFloor, Math.min(1, delta * 12));
        if (petRigRef.current) {
          petRigRef.current.root.position.copy(petPos.current);
          petRigRef.current.root.rotation.y = petYaw.current;
          updateSpeciesPetAnimation(petRigRef.current, petMotion, elapsed, delta);
        }

        // 4. WORLD ANIMATIONS (Waterfalls, Floating Rings, Doors, Runes, Relics, Chest, Motes)
        world.waterfallTex.offset.y = (elapsed * 0.65) % 1;
        world.riverTex.offset.x = (elapsed * 0.25) % 1;

        world.floatingRings.forEach((ring, i) => {
          ring.rotation.z = elapsed * (i === 0 ? 0.55 : -0.4);
        });

        // Sliding Creator Hub glass doors
        const doorOffset = cur.cityDoorOpen ? 2.15 : 0.98;
        world.doorPanels.left.position.x = THREE.MathUtils.lerp(
          world.doorPanels.left.position.x,
          -doorOffset,
          Math.min(1, delta * 6)
        );
        world.doorPanels.right.position.x = THREE.MathUtils.lerp(
          world.doorPanels.right.position.x,
          doorOffset,
          Math.min(1, delta * 6)
        );

        // Adventure Chest lid
        world.chestLid.rotation.x = THREE.MathUtils.lerp(
          world.chestLid.rotation.x,
          cur.chestOpened ? -1.45 : 0,
          Math.min(1, delta * 6)
        );

        // Rune Monoliths visual activation glow
        world.runeMeshes.forEach((meshes, id) => {
          const active = cur.activatedRunes.includes(id);
          meshes.crystal.rotation.y = elapsed * (active ? 2.4 : 0.6);
          const cm = meshes.crystal.material as THREE.MeshStandardMaterial;
          cm.color.set(active ? '#34D399' : '#64748B');
          cm.emissive.set(active ? '#10B981' : '#F59E0B');
          cm.emissiveIntensity = active ? 1.4 : 0.2;
          const rm = meshes.ring.material as THREE.MeshStandardMaterial;
          rm.color.set(active ? '#34D399' : '#475569');
          rm.emissiveIntensity = active ? 1.2 : 0.15;
        });

        // Collectible Relic Shards (hide if already collected)
        world.relicMeshes.forEach((grp, id) => {
          const collected = cur.collectedRelics.includes(id);
          grp.visible = !collected;
          if (!collected) {
            grp.rotation.y = elapsed * 1.8;
            grp.children[0].position.y = Math.sin(elapsed * 3.0) * 0.22;
          }
        });

        // Floating atmospheric motes
        for (let i = 0; i < world.moteBase.length; i++) {
          const b = world.moteBase[i];
          dummy.position.set(b.x, b.y + Math.sin(elapsed * 1.4 + b.phase) * 0.45, b.z);
          dummy.rotation.set(elapsed * 0.7, elapsed * 0.9 + b.phase, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          world.motes.setMatrixAt(i, dummy.matrix);
        }
        world.motes.instanceMatrix.needsUpdate = true;

        // 5. NEAREST INTERACTABLE PROXIMITY DETECTION
        let bestNode: WorldInteractableNode | null = null;
        let bestDist = Infinity;
        for (const node of world.interactables) {
          if (node.kind === 'relic' && cur.collectedRelics.includes(node.id)) continue;
          const dist = Math.hypot(avatarPos.current.x - node.x, avatarPos.current.z - node.z);
          if (dist <= node.radius && dist < bestDist) {
            bestDist = dist;
            bestNode = node;
          }
        }
        nearestRef.current = bestNode;
        const nextId = bestNode?.id ?? null;
        if (nextId !== lastNearbyId) {
          lastNearbyId = nextId;
          cur.onNearbyInteractableChange(bestNode);
        }

        // 6. CAMERA CONTROLLER (Third-Person Follow / Free Orbit / Aerial)
        const dist = cur.cameraMode === 'aerial' ? 22 : camDist.current;
        const pitch = cur.cameraMode === 'aerial' ? 0.92 : camPitch.current;
        camTarget.set(avatarPos.current.x, avatarPos.current.y + 1.45, avatarPos.current.z);
        desiredCam.set(
          camTarget.x + Math.sin(camYaw.current) * Math.cos(pitch) * dist,
          camTarget.y + Math.sin(pitch) * dist,
          camTarget.z + Math.cos(camYaw.current) * Math.cos(pitch) * dist
        );
        camera.position.lerp(desiredCam, Math.min(1, delta * 9));
        camera.lookAt(camTarget);

        renderer.render(scene, camera);
      };

      animate();

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        dom.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('wheel', onWheel);
        window.removeEventListener('resize', onResize);

        if (avatarRigRef.current) {
          avatarRigRef.current.dispose();
          avatarRigRef.current = null;
        }
        if (petRigRef.current) {
          petRigRef.current.dispose();
          petRigRef.current = null;
        }
        world.dispose();
        envTex.dispose();
        pmrem.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        sceneRef.current = null;
      };
    }, []);

    return <div ref={containerRef} className={className} />;
  }
);
