import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  AiPetProfile,
  AvatarAnimationId,
  PetMotionId,
  UserAvatarProfile,
} from '../../types/characters';
import { detectSoftwareGl, normalizeAngleDelta } from './aetherPetRig';
import { createAvatarRig, updateAvatarAnimation, type AvatarRig } from './avatarRig';
import {
  createPetSpeciesRig,
  updateSpeciesPetAnimation,
  type PetSpeciesRig,
} from './petSpeciesRig';

export interface DuoSanctuary3DHandle {
  triggerAvatarAnimation: (anim: AvatarAnimationId) => void;
  triggerPetMotion: (motion: PetMotionId) => void;
  triggerApproachGreet: () => void;
  triggerSyncedDance: () => void;
  triggerPetAffection: () => void;
  resetCamera: () => void;
}

interface DuoSanctuary3DProps {
  avatar: UserAvatarProfile;
  pet: AiPetProfile;
  showPetBesideAvatar: boolean;
  avatarAnimation: AvatarAnimationId;
  petMotion: PetMotionId;
  petFollowing: boolean;
  className?: string;
  onAvatarAnimChange?: (anim: AvatarAnimationId) => void;
  onPetMotionChange?: (motion: PetMotionId) => void;
  onDuoEvent?: (message: string) => void;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export const DuoSanctuary3D = React.forwardRef<DuoSanctuary3DHandle, DuoSanctuary3DProps>(
  function DuoSanctuary3D(
    {
      avatar,
      pet,
      showPetBesideAvatar,
      avatarAnimation,
      petMotion,
      petFollowing,
      className = 'h-[480px] sm:h-[540px] w-full',
      onAvatarAnimChange,
      onPetMotionChange,
      onDuoEvent,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [webglError, setWebglError] = useState(false);

    const avatarAnimRef = useRef<AvatarAnimationId>(avatarAnimation);
    const petMotionRef = useRef<PetMotionId>(petMotion);
    const petFollowingRef = useRef<boolean>(petFollowing);
    const showPetRef = useRef<boolean>(showPetBesideAvatar);

    avatarAnimRef.current = avatarAnimation;
    petMotionRef.current = petMotion;
    petFollowingRef.current = petFollowing;
    showPetRef.current = showPetBesideAvatar;

    const sceneRef = useRef<THREE.Scene | null>(null);
    const avatarRigRef = useRef<AvatarRig | null>(null);
    const petRigRef = useRef<PetSpeciesRig | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

    // Independent character spatial state (kept completely separate!)
    const avatarPosRef = useRef({ x: -0.78, z: 0.15, yaw: 0.25, targetX: -0.78, targetZ: 0.15 });
    const petPosRef = useRef({ x: 0.85, z: 0.28, yaw: -0.3 });
    const sparkleBurstRef = useRef(0);

    const rebuildAvatarMesh = () => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (avatarRigRef.current) {
        scene.remove(avatarRigRef.current.root);
        avatarRigRef.current.dispose();
      }
      const rig = createAvatarRig(avatar);
      rig.root.position.set(avatarPosRef.current.x, 0, avatarPosRef.current.z);
      rig.root.rotation.y = avatarPosRef.current.yaw;
      avatarRigRef.current = rig;
      scene.add(rig.root);
    };

    const rebuildPetMesh = () => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (petRigRef.current) {
        scene.remove(petRigRef.current.root);
        petRigRef.current.dispose();
      }
      const rig = createPetSpeciesRig(pet);
      rig.root.position.set(petPosRef.current.x, 0, petPosRef.current.z);
      rig.root.rotation.y = petPosRef.current.yaw;
      rig.root.visible = showPetRef.current;
      petRigRef.current = rig;
      scene.add(rig.root);
    };

    useImperativeHandle(ref, () => ({
      triggerAvatarAnimation(anim: AvatarAnimationId) {
        avatarAnimRef.current = anim;
        onAvatarAnimChange?.(anim);
      },
      triggerPetMotion(motion: PetMotionId) {
        petMotionRef.current = motion;
        onPetMotionChange?.(motion);
      },
      triggerApproachGreet() {
        const petPos = petPosRef.current;
        avatarPosRef.current.targetX = petPos.x - 1.05;
        avatarPosRef.current.targetZ = petPos.z + 0.15;
        avatarAnimRef.current = 'wave';
        petMotionRef.current = 'happy';
        sparkleBurstRef.current = 1.0;
        onAvatarAnimChange?.('wave');
        onPetMotionChange?.('happy');
        onDuoEvent?.(`${avatar.displayName} greeted ${pet.petName} — ${pet.petName} reacted happily.`);
      },
      triggerSyncedDance() {
        avatarAnimRef.current = 'dance';
        petMotionRef.current = 'dance';
        sparkleBurstRef.current = 1.0;
        onAvatarAnimChange?.('dance');
        onPetMotionChange?.('dance');
        onDuoEvent?.(`${avatar.displayName} and ${pet.petName} started a synchronized duo dance.`);
      },
      triggerPetAffection() {
        avatarAnimRef.current = 'happy';
        petMotionRef.current = 'celebrate';
        sparkleBurstRef.current = 1.0;
        onAvatarAnimChange?.('happy');
        onPetMotionChange?.('celebrate');
        onDuoEvent?.(`${pet.petName} celebrated beside ${avatar.displayName}!`);
      },
      resetCamera() {
        const cam = cameraRef.current;
        const ctrl = controlsRef.current;
        if (cam && ctrl) {
          cam.position.set(0.2, 2.05, 4.9);
          ctrl.target.set(0, 0.92, 0);
          ctrl.update();
        }
      },
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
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

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth || 720, container.clientHeight || 500);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#070A16');
      scene.fog = new THREE.FogExp2('#070A16', 0.045);
      sceneRef.current = scene;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(
        38,
        (container.clientWidth || 720) / (container.clientHeight || 500),
        0.1,
        50
      );
      camera.position.set(0.2, 2.05, 4.9);
      cameraRef.current = camera;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 0.92, 0);
      controls.enablePan = false;
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minDistance = 2.6;
      controls.maxDistance = 8.0;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI / 2 - 0.05;
      controls.update();
      controlsRef.current = controls;

      // Balanced 3-point futuristic sanctuary lighting
      const hemi = new THREE.HemisphereLight('#93C5FD', '#12172B', 1.15);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#FFF1DB', 2.05);
      keyLight.position.set(4.0, 6.8, 4.5);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 18;
        keyLight.shadow.camera.left = -4.5;
        keyLight.shadow.camera.right = 4.5;
        keyLight.shadow.camera.top = 4.5;
        keyLight.shadow.camera.bottom = -4.5;
        keyLight.shadow.bias = -0.0005;
        keyLight.shadow.normalBias = 0.02;
      }
      scene.add(keyLight);

      const violetRim = new THREE.DirectionalLight('#7C5CFF', 1.45);
      violetRim.position.set(-4.5, 3.2, -4.0);
      scene.add(violetRim);

      const cyanAccent = new THREE.PointLight('#22D3EE', 1.35, 14);
      cyanAccent.position.set(3.2, 2.2, -2.5);
      scene.add(cyanAccent);

      // Futuristic Digital Sanctuary Room
      const roomGroup = new THREE.Group();
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(9.5, 64),
        new THREE.MeshStandardMaterial({
          color: '#0B1022',
          roughness: 0.72,
          metalness: 0.22,
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      roomGroup.add(floor);

      const innerDais = new THREE.Mesh(
        new THREE.CylinderGeometry(3.25, 3.45, 0.06, 64),
        new THREE.MeshPhysicalMaterial({
          color: '#111831',
          roughness: 0.34,
          metalness: 0.55,
          clearcoat: 0.3,
        })
      );
      innerDais.position.y = -0.028;
      innerDais.receiveShadow = true;
      roomGroup.add(innerDais);

      const daisRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.26, 0.02, 12, 72),
        new THREE.MeshStandardMaterial({
          color: '#22D3EE',
          emissive: '#22D3EE',
          emissiveIntensity: 1.0,
        })
      );
      daisRing.rotation.x = Math.PI / 2;
      daisRing.position.y = 0.008;
      roomGroup.add(daisRing);

      // Curved futuristic architectural light arches
      for (let i = 0; i < 3; i++) {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(4.6 + i * 0.75, 0.032, 12, 72, Math.PI),
          new THREE.MeshStandardMaterial({
            color: i === 1 ? '#22D3EE' : '#7C5CFF',
            emissive: i === 1 ? '#22D3EE' : '#7C5CFF',
            emissiveIntensity: 0.65,
            roughness: 0.25,
          })
        );
        arch.position.set(0, 0, -2.4 - i * 1.1);
        roomGroup.add(arch);
      }

      // Stylized floating studio lounge bench in background
      const benchBase = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.28, 0.65),
        new THREE.MeshStandardMaterial({ color: '#1A2240', roughness: 0.55, metalness: 0.25 })
      );
      benchBase.position.set(-2.3, 0.22, -2.1);
      benchBase.rotation.y = 0.42;
      benchBase.castShadow = true;
      benchBase.receiveShadow = true;
      roomGroup.add(benchBase);

      // Ambient floating holographic motes (InstancedMesh for zero draw-call bloat)
      const moteCount = 36;
      const moteGeo = new THREE.OctahedronGeometry(0.032, 0);
      const moteMat = new THREE.MeshStandardMaterial({
        color: '#22D3EE',
        emissive: '#22D3EE',
        emissiveIntensity: 1.2,
      });
      const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
      motes.frustumCulled = false;
      const moteSeeds = Array.from({ length: moteCount }, (_, idx) => ({
        angle: (idx / moteCount) * Math.PI * 2,
        radius: 1.8 + (idx % 5) * 0.72,
        baseY: 0.45 + (idx % 6) * 0.45,
        speed: 0.25 + (idx % 4) * 0.12,
      }));
      roomGroup.add(motes);

      // Interaction marker ring when user clicks to walk Avatar
      const clickRing = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.26, 28),
        new THREE.MeshBasicMaterial({
          color: '#22D3EE',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      clickRing.rotation.x = -Math.PI / 2;
      clickRing.position.y = 0.02;
      roomGroup.add(clickRing);

      scene.add(roomGroup);

      // Click-to-move Avatar inside the 3D Duo Sanctuary
      let pointerDownX = 0;
      let pointerDownY = 0;
      const onPointerDown = (e: PointerEvent) => {
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
      };
      const onPointerUp = (e: PointerEvent) => {
        if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 6) return;
        const rect = renderer.domElement.getBoundingClientRect();
        _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_ndc, camera);
        if (_raycaster.ray.intersectPlane(_groundPlane, _hit)) {
          const distFromOrigin = Math.hypot(_hit.x, _hit.z);
          if (distFromOrigin <= 2.95) {
            avatarPosRef.current.targetX = _hit.x;
            avatarPosRef.current.targetZ = _hit.z;
            clickRing.position.set(_hit.x, 0.02, _hit.z);
            (clickRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
          }
        }
      };
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const resizeObserver = new ResizeObserver(() => {
        if (!container) return;
        const w = Math.max(200, container.clientWidth);
        const h = Math.max(200, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      const onContextLost = (e: Event) => e.preventDefault();
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);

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

      const tick = () => {
        if (disposed) return;
        const delta = Math.min(0.05, clock.getDelta());
        const elapsed = clock.getElapsedTime();

        // Fade click marker
        const clickMat = clickRing.material as THREE.MeshBasicMaterial;
        if (clickMat.opacity > 0.01) {
          clickMat.opacity = Math.max(0, clickMat.opacity - delta * 1.6);
        }

        // 1. Update Personal Avatar spatial position & independent animation
        const avPos = avatarPosRef.current;
        const dxAv = avPos.targetX - avPos.x;
        const dzAv = avPos.targetZ - avPos.z;
        const distAv = Math.hypot(dxAv, dzAv);
        let activeAvatarAnim = avatarAnimRef.current;

        if (distAv > 0.06) {
          const speed = distAv > 1.3 ? 2.1 : 1.35;
          const step = Math.min(distAv, speed * delta);
          avPos.x += (dxAv / distAv) * step;
          avPos.z += (dzAv / distAv) * step;
          const desiredYaw = Math.atan2(dxAv, dzAv);
          avPos.yaw += normalizeAngleDelta(avPos.yaw, desiredYaw) * Math.min(1, delta * 9);
          activeAvatarAnim = distAv > 1.3 ? 'run' : 'walk';
        }

        if (avatarRigRef.current) {
          avatarRigRef.current.root.position.set(avPos.x, 0, avPos.z);
          avatarRigRef.current.root.rotation.y = avPos.yaw;
          updateAvatarAnimation(avatarRigRef.current, activeAvatarAnim, elapsed, delta);
        }

        // 2. Update AI Pet spatial following & independent animation
        const pPos = petPosRef.current;
        let activePetMotion = petMotionRef.current;

        if (petRigRef.current) {
          petRigRef.current.root.visible = showPetRef.current;
          if (showPetRef.current) {
            const dxToAv = avPos.x - pPos.x;
            const dzToAv = avPos.z - pPos.z;
            const distToAv = Math.hypot(dxToAv, dzToAv);

            if (petFollowingRef.current && distToAv > 1.32) {
              const followSpeed = distToAv > 2.2 ? 2.25 : 1.45;
              const step = Math.min(distToAv - 1.15, followSpeed * delta);
              pPos.x += (dxToAv / distToAv) * step;
              pPos.z += (dzToAv / distToAv) * step;
              const desiredPetYaw = Math.atan2(dxToAv, dzToAv);
              pPos.yaw += normalizeAngleDelta(pPos.yaw, desiredPetYaw) * Math.min(1, delta * 8);
              activePetMotion = distToAv > 2.2 ? 'run' : 'walk';
            } else if (distToAv < 1.35 && activePetMotion === 'idle') {
              // Subtle attentive turn toward avatar when standing close
              const lookYaw = Math.atan2(dxToAv, dzToAv);
              pPos.yaw += normalizeAngleDelta(pPos.yaw, lookYaw) * Math.min(1, delta * 2.5);
            }

            petRigRef.current.root.position.set(pPos.x, 0, pPos.z);
            petRigRef.current.root.rotation.y = pPos.yaw;
            updateSpeciesPetAnimation(petRigRef.current, activePetMotion, elapsed, delta);
          }
        }

        // 3. Animate ambient motes (boosted during duo celebrations!)
        const burst = sparkleBurstRef.current;
        if (sparkleBurstRef.current > 0) {
          sparkleBurstRef.current = Math.max(0, sparkleBurstRef.current - delta * 0.5);
        }
        for (let i = 0; i < moteCount; i++) {
          const s = moteSeeds[i];
          const a = s.angle + elapsed * (s.speed + burst * 0.9);
          const rad = s.radius * (1 - burst * 0.25);
          _dummy.position.set(
            Math.cos(a) * rad,
            s.baseY + Math.sin(elapsed * 1.6 + i) * 0.25 + burst * 0.3,
            Math.sin(a) * rad
          );
          const sc = 0.75 + burst * 0.75 + Math.sin(elapsed * 3 + i) * 0.2;
          _dummy.scale.setScalar(sc);
          _dummy.rotation.set(elapsed + i, elapsed * 0.8, 0);
          _dummy.updateMatrix();
          motes.setMatrixAt(i, _dummy.matrix);
        }
        motes.instanceMatrix.needsUpdate = true;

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
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        resizeObserver.disconnect();
        controls.dispose();
        envTex.dispose();
        moteGeo.dispose();
        moteMat.dispose();
        if (avatarRigRef.current) avatarRigRef.current.dispose();
        if (petRigRef.current) petRigRef.current.dispose();
        renderer.dispose();
        sceneRef.current = null;
        avatarRigRef.current = null;
        petRigRef.current = null;
      };
    }, []);

    useEffect(() => {
      rebuildAvatarMesh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [avatar]);

    useEffect(() => {
      rebuildPetMesh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pet, showPetBesideAvatar]);

    if (webglError) {
      return (
        <div
          className={`flex items-center justify-center rounded-2xl bg-[#0B0F20] border border-white/[0.1] p-6 text-center ${className}`}
        >
          <p className="text-xs text-[#9BA6C5]">
            3D WebGL viewport is unavailable in this environment. Chat, customization, and memory controls remain active.
          </p>
        </div>
      );
    }

    return <div ref={containerRef} className={`relative overflow-hidden ${className}`} />;
  }
);
