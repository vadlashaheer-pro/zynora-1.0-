import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BUILD_CATALOG_MAP, ZYNORA_REGION_MAP, detectRegionAt } from '../../data/zynoraWorldData';
import type { AiPetProfile, AvatarAnimationId, PetMotionId, UserAvatarProfile } from '../../types/characters';
import type {
  BuildCatalogId,
  InteriorStyleConfig,
  MysteryCase,
  PlacedBuildObject,
  WorldNpcSpec,
  WorldQualityId,
  WorldRegionId,
  WorldTimePresetId,
  WorldWeatherId,
} from '../../types/zynoraWorld';
import { createAvatarRig, updateAvatarAnimation, type AvatarRig } from './avatarRig';
import { createBuildObjectMesh, disposeObjectTree } from './buildObjectMeshes';
import { createPetSpeciesRig, updateSpeciesPetAnimation, type PetSpeciesRig } from './petSpeciesRig';
import { ZynoraWorldAudio } from './worldAudio';
import {
  WORLD_PLAYABLE_LIMIT,
  buildZynoraOpenWorld,
  groundHeightAt,
  type OpenWorldBuildResult,
  type WorldInteractiveSpot,
} from './zynoraOpenWorldBuilder';

export type PetCompanionMode = 'follow' | 'stay' | 'come' | 'interact' | 'sit' | 'sleep' | 'explore';

export interface ZynoraOpenWorldHandle {
  teleportToRegion: (regionId: WorldRegionId) => void;
  enterCreatorLoft: () => void;
  triggerAvatarEmote: (emote: AvatarAnimationId) => void;
  setPetMode: (mode: PetCompanionMode) => void;
  setJoystick: (x: number, y: number) => void;
  triggerJump: () => void;
  interactNearest: () => void;
}

interface ZynoraOpenWorld3DProps {
  avatar: UserAvatarProfile;
  pet: AiPetProfile;
  showPet: boolean;
  petMode: PetCompanionMode;
  weather: WorldWeatherId;
  timePreset: WorldTimePresetId;
  quality: WorldQualityId;
  audioMuted: boolean;
  audioVolume: number;
  // Build Mode props
  buildMode: boolean;
  activeBuildTool: 'place' | 'select';
  activeBuildCatalogId: BuildCatalogId;
  activeBuildColor: string;
  gridSnap: boolean;
  placedObjects: PlacedBuildObject[];
  selectedBuildId: string | null;
  interiorStyle: InteriorStyleConfig;
  onPlaceBuildObject: (obj: Omit<PlacedBuildObject, 'id'>) => void;
  onSelectBuildObject: (id: string | null) => void;
  // Exploration, NPC & Mystery props
  mysteries: MysteryCase[];
  discoveredClueIds: string[];
  solvedMysteryIds: string[];
  onRegionChange: (regionId: WorldRegionId) => void;
  onPlayerPositionChange: (pos: { x: number; z: number; yaw: number }) => void;
  onNearbyPromptChange: (spot: WorldInteractiveSpot | null) => void;
  onInteractNpc: (npc: WorldNpcSpec) => void;
  onDiscoverClue: (mysteryId: string, clueId: string) => void;
  onLandmarkInteract: (spot: WorldInteractiveSpot) => void;
  className?: string;
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Mesa|Microsoft Basic/i.test(renderer);
  } catch {
    return false;
  }
}

export const ZynoraOpenWorld3D = forwardRef<ZynoraOpenWorldHandle, ZynoraOpenWorld3DProps>(
  function ZynoraOpenWorld3D(props, ref) {
    const {
      avatar,
      pet,
      showPet,
      petMode,
      weather,
      timePreset,
      quality,
      audioMuted,
      audioVolume,
      buildMode,
      activeBuildTool,
      activeBuildCatalogId,
      activeBuildColor,
      gridSnap,
      placedObjects,
      selectedBuildId,
      interiorStyle,
      onPlaceBuildObject,
      onSelectBuildObject,
      mysteries,
      discoveredClueIds,
      solvedMysteryIds,
      onRegionChange,
      onPlayerPositionChange,
      onNearbyPromptChange,
      onInteractNpc,
      onDiscoverClue,
      onLandmarkInteract,
      className = 'w-full h-full',
    } = props;

    const mountRef = useRef<HTMLDivElement | null>(null);
    const [webglUnavailable, setWebglUnavailable] = useState(false);

    // Live mutable refs so the render loop reads fresh props without recreating WebGL context
    const propsRef = useRef(props);
    propsRef.current = props;

    const sceneRef = useRef<THREE.Scene | null>(null);
    const worldRef = useRef<OpenWorldBuildResult | null>(null);
    const avatarRigRef = useRef<AvatarRig | null>(null);
    const petRigRef = useRef<PetSpeciesRig | null>(null);
    const buildLayerRef = useRef<THREE.Group | null>(null);
    const placedMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
    const ghostRef = useRef<THREE.Group | null>(null);
    const selectRingRef = useRef<THREE.Mesh | null>(null);
    const audioRef = useRef<ZynoraWorldAudio | null>(null);

    // Player & Pet simulation state
    const playerStateRef = useRef({
      x: 0,
      y: 0,
      z: 8,
      vy: 0,
      yaw: Math.PI,
      grounded: true,
      emote: null as AvatarAnimationId | null,
      emoteUntil: 0,
      regionId: 'modern-city' as WorldRegionId,
    });
    const petStateRef = useRef({
      x: 2.2,
      y: 0,
      z: 9.2,
      yaw: Math.PI,
      mode: petMode as PetCompanionMode,
      exploreTargetX: 4,
      exploreTargetZ: 10,
      nextExploreAt: 0,
    });
    const camStateRef = useRef({
      yaw: 0,
      pitch: 0.36,
      distance: 10.5,
      targetX: 0,
      targetY: 1.5,
      targetZ: 8,
    });
    const keysRef = useRef<Record<string, boolean>>({});
    const joystickRef = useRef({ x: 0, y: 0 });
    const nearbySpotRef = useRef<WorldInteractiveSpot | null>(null);

    useEffect(() => {
      petStateRef.current.mode = petMode;
    }, [petMode]);

    // Sync audio mute & volume
    useEffect(() => {
      if (!audioRef.current) return;
      audioRef.current.setMuted(audioMuted);
      audioRef.current.setVolume(audioVolume);
    }, [audioMuted, audioVolume]);

    // Imperative controls exposed to WorldPage HUD
    useImperativeHandle(
      ref,
      () => ({
        teleportToRegion: (regionId: WorldRegionId) => {
          const reg = ZYNORA_REGION_MAP[regionId];
          if (!reg) return;
          const [sx, sz] = reg.spawnPoint;
          const sy = Math.max(0, groundHeightAt(sx, sz));
          playerStateRef.current.x = sx;
          playerStateRef.current.z = sz;
          playerStateRef.current.y = sy;
          playerStateRef.current.vy = 0;
          playerStateRef.current.regionId = regionId;
          petStateRef.current.x = sx + 2.2;
          petStateRef.current.z = sz + 1.8;
          petStateRef.current.y = Math.max(0, groundHeightAt(sx + 2.2, sz + 1.8));
          audioRef.current?.playTravelWhoosh();
          propsRef.current.onRegionChange(regionId);
          propsRef.current.onPlayerPositionChange({ x: sx, z: sz, yaw: playerStateRef.current.yaw });
        },
        enterCreatorLoft: () => {
          playerStateRef.current.x = -15;
          playerStateRef.current.z = 10.2;
          playerStateRef.current.y = 0.2;
          playerStateRef.current.yaw = Math.PI;
          petStateRef.current.x = -13.4;
          petStateRef.current.z = 10.8;
          audioRef.current?.playInteract();
        },
        triggerAvatarEmote: (emote: AvatarAnimationId) => {
          playerStateRef.current.emote = emote;
          playerStateRef.current.emoteUntil = performance.now() + 3400;
        },
        setPetMode: (mode: PetCompanionMode) => {
          petStateRef.current.mode = mode;
        },
        setJoystick: (x: number, y: number) => {
          joystickRef.current.x = x;
          joystickRef.current.y = y;
        },
        triggerJump: () => {
          if (playerStateRef.current.grounded) {
            playerStateRef.current.vy = 7.4;
            playerStateRef.current.grounded = false;
          }
        },
        interactNearest: () => {
          const spot = nearbySpotRef.current;
          if (!spot) return;
          audioRef.current?.playInteract();
          if (spot.kind === 'npc' && spot.npc) {
            propsRef.current.onInteractNpc(spot.npc);
          } else if (spot.kind === 'clue' && spot.mysteryId && spot.clueId) {
            audioRef.current?.playClueFound();
            propsRef.current.onDiscoverClue(spot.mysteryId, spot.clueId);
          } else if (spot.kind === 'door') {
            playerStateRef.current.x = -15;
            playerStateRef.current.z = 10.2;
            playerStateRef.current.y = 0.2;
            propsRef.current.onLandmarkInteract(spot);
          } else {
            propsRef.current.onLandmarkInteract(spot);
          }
        },
      }),
      []
    );

    // Rebuild Avatar rig cleanly when userAvatar changes
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (avatarRigRef.current) {
        scene.remove(avatarRigRef.current.root);
        avatarRigRef.current.dispose();
        avatarRigRef.current = null;
      }
      const rig = createAvatarRig(avatar);
      rig.root.position.set(
        playerStateRef.current.x,
        playerStateRef.current.y,
        playerStateRef.current.z
      );
      scene.add(rig.root);
      avatarRigRef.current = rig;
    }, [avatar]);

    // Rebuild AI Pet rig cleanly when pet profile or showPet changes
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (petRigRef.current) {
        scene.remove(petRigRef.current.root);
        petRigRef.current.dispose();
        petRigRef.current = null;
      }
      if (!showPet) return;
      const rig = createPetSpeciesRig(pet);
      rig.root.position.set(petStateRef.current.x, petStateRef.current.y, petStateRef.current.z);
      scene.add(rig.root);
      petRigRef.current = rig;
    }, [pet, showPet]);

    // Sync Build Mode ghost preview mesh when catalog/color/buildMode changes
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (ghostRef.current) {
        scene.remove(ghostRef.current);
        disposeObjectTree(ghostRef.current);
        ghostRef.current = null;
      }
      if (buildMode && activeBuildTool === 'place') {
        const ghost = createBuildObjectMesh(activeBuildCatalogId, activeBuildColor, true);
        ghost.visible = false;
        scene.add(ghost);
        ghostRef.current = ghost;
      }
    }, [buildMode, activeBuildTool, activeBuildCatalogId, activeBuildColor]);

    // Sync Placed Build Objects cleanly in 3D scene
    useEffect(() => {
      const layer = buildLayerRef.current;
      if (!layer) return;

      // Clear previous placed meshes and rebuild cleanly (fast for <= 120 objects)
      for (const [, grp] of placedMeshesRef.current.entries()) {
        layer.remove(grp);
        disposeObjectTree(grp);
      }
      placedMeshesRef.current.clear();

      for (const item of placedObjects) {
        const meshGroup = createBuildObjectMesh(item.catalogId, item.colorHex, false);
        meshGroup.position.set(item.x, item.y, item.z);
        meshGroup.rotation.y = item.rotationY;
        meshGroup.scale.setScalar(item.scale);
        meshGroup.userData.buildObjectId = item.id;
        meshGroup.traverse((child) => {
          child.userData.buildObjectId = item.id;
        });
        layer.add(meshGroup);
        placedMeshesRef.current.set(item.id, meshGroup);
      }
    }, [placedObjects]);

    // Sync Selection Highlight Ring around selected build object
    useEffect(() => {
      const ring = selectRingRef.current;
      if (!ring) return;
      if (!buildMode || !selectedBuildId) {
        ring.visible = false;
        return;
      }
      const target = placedMeshesRef.current.get(selectedBuildId);
      if (!target) {
        ring.visible = false;
        return;
      }
      ring.visible = true;
      ring.position.set(target.position.x, target.position.y + 0.12, target.position.z);
    }, [buildMode, selectedBuildId, placedObjects]);

    // Sync Interior Room Style
    useEffect(() => {
      worldRef.current?.applyInteriorStyle(interiorStyle);
    }, [interiorStyle]);

    // Sync Mystery Clue Beacon Visibility
    useEffect(() => {
      worldRef.current?.updateClueVisibility(
        new Set(discoveredClueIds),
        new Set(solvedMysteryIds)
      );
    }, [discoveredClueIds, solvedMysteryIds]);

    // Main Three.js Scene & Loop Initialization (runs once per mount / quality change)
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl && quality !== 'low',
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const dprCap = isSoftwareGl ? 1 : quality === 'high' ? 2 : quality === 'balanced' ? 1.5 : 1;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      renderer.setSize(container.clientWidth || 960, container.clientHeight || 600);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = !isSoftwareGl && quality !== 'low';
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#7FB2E5');
      scene.fog = new THREE.FogExp2('#93B9DF', 0.0055);
      sceneRef.current = scene;

      // Subtle PMREM environment reflections
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;

      const camera = new THREE.PerspectiveCamera(
        56,
        (container.clientWidth || 960) / (container.clientHeight || 600),
        0.15,
        420
      );

      // Calibrated 3-point outdoor lighting rig
      const hemiLight = new THREE.HemisphereLight('#DCEEFF', '#425949', 0.85);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight('#FFF5E1', 1.65);
      sunLight.position.set(45, 70, 35);
      sunLight.castShadow = !isSoftwareGl && quality !== 'low';
      sunLight.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 220;
      const sc = 85;
      sunLight.shadow.camera.left = -sc;
      sunLight.shadow.camera.right = sc;
      sunLight.shadow.camera.top = sc;
      sunLight.shadow.camera.bottom = -sc;
      sunLight.shadow.bias = -0.0005;
      scene.add(sunLight);

      // Build expansive 5-Region Open World
      const openWorld = buildZynoraOpenWorld(propsRef.current.mysteries);
      scene.add(openWorld.worldGroup);
      worldRef.current = openWorld;
      openWorld.applyInteriorStyle(propsRef.current.interiorStyle);
      openWorld.updateClueVisibility(
        new Set(propsRef.current.discoveredClueIds),
        new Set(propsRef.current.solvedMysteryIds)
      );

      // User Build Mode Layer & Selection Ring
      const buildLayer = new THREE.Group();
      scene.add(buildLayer);
      buildLayerRef.current = buildLayer;

      const selectRing = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 1.9, 32),
        new THREE.MeshBasicMaterial({
          color: '#22D3EE',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      selectRing.rotation.x = -Math.PI / 2;
      selectRing.visible = false;
      scene.add(selectRing);
      selectRingRef.current = selectRing;

      // Populate initial placed build objects
      for (const item of propsRef.current.placedObjects) {
        const mg = createBuildObjectMesh(item.catalogId, item.colorHex, false);
        mg.position.set(item.x, item.y, item.z);
        mg.rotation.y = item.rotationY;
        mg.scale.setScalar(item.scale);
        mg.userData.buildObjectId = item.id;
        mg.traverse((ch) => {
          ch.userData.buildObjectId = item.id;
        });
        buildLayer.add(mg);
        placedMeshesRef.current.set(item.id, mg);
      }

      // Mount Initial Avatar & AI Pet
      const avRig = createAvatarRig(propsRef.current.avatar);
      avRig.root.position.set(
        playerStateRef.current.x,
        playerStateRef.current.y,
        playerStateRef.current.z
      );
      scene.add(avRig.root);
      avatarRigRef.current = avRig;

      if (propsRef.current.showPet) {
        const pRig = createPetSpeciesRig(propsRef.current.pet);
        pRig.root.position.set(petStateRef.current.x, petStateRef.current.y, petStateRef.current.z);
        scene.add(pRig.root);
        petRigRef.current = pRig;
      }

      // Procedural Web Audio Engine
      const worldAudio = new ZynoraWorldAudio();
      worldAudio.setMuted(propsRef.current.audioMuted);
      worldAudio.setVolume(propsRef.current.audioVolume);
      audioRef.current = worldAudio;

      // Input Handlers (Keyboard, Orbit Drag, Zoom Wheel, Build Mode Raycast)
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      let isDragging = false;
      let dragMoved = false;
      let prevPointerX = 0;
      let prevPointerY = 0;
      let lastGhostValid = true;
      let lastGhostPos = new THREE.Vector3();

      const updatePointerNdc = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        keysRef.current[e.code] = true;
        if (e.code === 'Space' && playerStateRef.current.grounded) {
          e.preventDefault();
          playerStateRef.current.vy = 7.4;
          playerStateRef.current.grounded = false;
        }
        if (e.code === 'KeyE') {
          const spot = nearbySpotRef.current;
          if (spot) {
            worldAudio.playInteract();
            if (spot.kind === 'npc' && spot.npc) {
              propsRef.current.onInteractNpc(spot.npc);
            } else if (spot.kind === 'clue' && spot.mysteryId && spot.clueId) {
              worldAudio.playClueFound();
              propsRef.current.onDiscoverClue(spot.mysteryId, spot.clueId);
            } else if (spot.kind === 'door') {
              playerStateRef.current.x = -15;
              playerStateRef.current.z = 10.2;
              playerStateRef.current.y = 0.2;
              propsRef.current.onLandmarkInteract(spot);
            } else {
              propsRef.current.onLandmarkInteract(spot);
            }
          }
        }
      };

      const onKeyUp = (e: KeyboardEvent) => {
        keysRef.current[e.code] = false;
      };

      const onPointerDown = (e: PointerEvent) => {
        isDragging = true;
        dragMoved = false;
        prevPointerX = e.clientX;
        prevPointerY = e.clientY;
        renderer.domElement.setPointerCapture(e.pointerId);
      };

      const onPointerMove = (e: PointerEvent) => {
        updatePointerNdc(e);

        if (isDragging) {
          const dx = e.clientX - prevPointerX;
          const dy = e.clientY - prevPointerY;
          if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true;
          prevPointerX = e.clientX;
          prevPointerY = e.clientY;
          camStateRef.current.yaw -= dx * 0.0058;
          camStateRef.current.pitch = Math.max(
            0.12,
            Math.min(1.18, camStateRef.current.pitch + dy * 0.0046)
          );
          return;
        }

        // Update Build Mode Ghost Placement Preview
        if (propsRef.current.buildMode && propsRef.current.activeBuildTool === 'place' && ghostRef.current) {
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObject(openWorld.groundMesh, false);
          if (hits.length > 0) {
            const p = hits[0].point;
            const gx = propsRef.current.gridSnap ? Math.round(p.x) : Math.round(p.x * 10) / 10;
            const gz = propsRef.current.gridSnap ? Math.round(p.z) : Math.round(p.z * 10) / 10;
            const gy = Math.max(0, groundHeightAt(gx, gz));
            lastGhostPos.set(gx, gy, gz);
            ghostRef.current.position.copy(lastGhostPos);
            ghostRef.current.visible = true;

            const inBounds =
              Math.abs(gx) <= WORLD_PLAYABLE_LIMIT - 4 && Math.abs(gz) <= WORLD_PLAYABLE_LIMIT - 4;
            const spec = BUILD_CATALOG_MAP[propsRef.current.activeBuildCatalogId];
            const minR = spec?.footprintRadius ?? 1.4;
            const hitsObstacle = openWorld.obstacles.some(
              (o) => Math.hypot(o.x - gx, o.z - gz) < o.radius + minR * 0.55
            );
            lastGhostValid = inBounds && !hitsObstacle;
            ghostRef.current.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
                if (mat && mat.emissive) {
                  mat.emissive.set(lastGhostValid ? '#10B981' : '#EF4444');
                  mat.emissiveIntensity = 0.45;
                }
              }
            });
          } else {
            ghostRef.current.visible = false;
          }
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        isDragging = false;
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        if (dragMoved || !propsRef.current.buildMode) return;

        updatePointerNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);

        if (propsRef.current.activeBuildTool === 'select') {
          const hitObjs = raycaster.intersectObjects(buildLayer.children, true);
          if (hitObjs.length > 0) {
            const buildId = hitObjs[0].object.userData.buildObjectId as string | undefined;
            if (buildId) {
              propsRef.current.onSelectBuildObject(buildId);
              worldAudio.playInteract();
              return;
            }
          }
          propsRef.current.onSelectBuildObject(null);
        } else if (propsRef.current.activeBuildTool === 'place' && lastGhostValid && ghostRef.current?.visible) {
          const reg = detectRegionAt(lastGhostPos.x, lastGhostPos.z);
          propsRef.current.onPlaceBuildObject({
            catalogId: propsRef.current.activeBuildCatalogId,
            regionId: reg.id,
            x: lastGhostPos.x,
            y: lastGhostPos.y,
            z: lastGhostPos.z,
            rotationY: 0,
            scale: 1,
            colorHex: propsRef.current.activeBuildColor,
          });
          worldAudio.playBuildPlace();
        }
      };

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        camStateRef.current.distance = Math.max(
          4.5,
          Math.min(26, camStateRef.current.distance + e.deltaY * 0.01)
        );
      };

      const onContextLost = (e: Event) => {
        e.preventDefault();
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);

      const resizeObserver = new ResizeObserver(() => {
        if (!container) return;
        const w = Math.max(320, container.clientWidth);
        const h = Math.max(240, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      // Render Loop with Software WebGL Pacing
      let rafId = 0;
      let timerId = 0;
      let disposed = false;
      let lastTime = performance.now();
      let elapsed = 0;
      let lastHudReport = 0;
      const targetSky = new THREE.Color();
      const targetFog = new THREE.Color();
      const currentSky = new THREE.Color('#7FB2E5');
      const currentFog = new THREE.Color('#93B9DF');

      const scheduleNext = (fn: () => void) => {
        if (disposed) return;
        if (isSoftwareGl) {
          timerId = window.setTimeout(() => {
            rafId = window.requestAnimationFrame(fn);
          }, 55);
        } else {
          rafId = window.requestAnimationFrame(fn);
        }
      };

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        const curProps = propsRef.current;
        const pState = playerStateRef.current;
        const keys = keysRef.current;

        // 1. Avatar Movement Input (Keyboard + Mobile Joystick)
        let moveForward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
        let moveRight = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
        if (Math.abs(joystickRef.current.x) > 0.08 || Math.abs(joystickRef.current.y) > 0.08) {
          moveRight += joystickRef.current.x;
          moveForward += -joystickRef.current.y;
        }
        const moveMag = Math.hypot(moveForward, moveRight);
        const isRunning = Boolean(keys.ShiftLeft || keys.ShiftRight);
        const speed = isRunning ? 13.5 : 7.6;

        let avatarAnim: AvatarAnimationId = 'idle';

        if (moveMag > 0.05) {
          const normF = moveForward / moveMag;
          const normR = moveRight / moveMag;
          const camYaw = camStateRef.current.yaw;
          const sinY = Math.sin(camYaw);
          const cosY = Math.cos(camYaw);
          const worldDx = -sinY * normF + cosY * normR;
          const worldDz = -cosY * normF - sinY * normR;

          let nextX = Math.max(-WORLD_PLAYABLE_LIMIT, Math.min(WORLD_PLAYABLE_LIMIT, pState.x + worldDx * speed * dt));
          let nextZ = Math.max(-WORLD_PLAYABLE_LIMIT, Math.min(WORLD_PLAYABLE_LIMIT, pState.z + worldDz * speed * dt));

          // Obstacle & Placed-Building Collision Pushback
          for (const obs of openWorld.obstacles) {
            const dx = nextX - obs.x;
            const dz = nextZ - obs.z;
            const d = Math.hypot(dx, dz);
            const minDist = obs.radius + 0.55;
            if (d < minDist && d > 0.001) {
              nextX = obs.x + (dx / d) * minDist;
              nextZ = obs.z + (dz / d) * minDist;
            }
          }
          for (const bObj of curProps.placedObjects) {
            if (bObj.catalogId === 'floor-tile' || bObj.catalogId === 'timber-bridge' || bObj.catalogId === 'doorway-frame') {
              continue;
            }
            const spec = BUILD_CATALOG_MAP[bObj.catalogId];
            const minDist = (spec?.footprintRadius ?? 1.2) * bObj.scale * 0.65 + 0.45;
            const dx = nextX - bObj.x;
            const dz = nextZ - bObj.z;
            const d = Math.hypot(dx, dz);
            if (d < minDist && d > 0.001) {
              nextX = bObj.x + (dx / d) * minDist;
              nextZ = bObj.z + (dz / d) * minDist;
            }
          }

          pState.x = nextX;
          pState.z = nextZ;

          const desiredYaw = Math.atan2(worldDx, worldDz);
          let diff = desiredYaw - pState.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          pState.yaw += diff * Math.min(1, dt * 12);

          pState.emote = null;
          avatarAnim = isRunning ? 'run' : 'walk';
          if (pState.grounded) {
            worldAudio.playFootstep(isRunning);
          }
        } else if (pState.emote && now < pState.emoteUntil) {
          avatarAnim = pState.emote;
        }

        // Vertical jump physics + ground snap
        const groundY = Math.max(-0.08, groundHeightAt(pState.x, pState.z));
        if (!pState.grounded) {
          pState.vy -= 21 * dt;
          pState.y += pState.vy * dt;
          if (pState.y <= groundY) {
            pState.y = groundY;
            pState.vy = 0;
            pState.grounded = true;
          } else {
            avatarAnim = 'jump';
          }
        } else {
          pState.y = THREE.MathUtils.damp(pState.y, groundY, 14, dt);
        }

        if (avatarRigRef.current) {
          avatarRigRef.current.root.position.set(pState.x, pState.y, pState.z);
          avatarRigRef.current.root.rotation.y = pState.yaw;
          updateAvatarAnimation(avatarRigRef.current, avatarAnim, elapsed, dt);
        }

        // 2. Independent AI Pet Companion Behavior
        const petS = petStateRef.current;
        if (petRigRef.current && curProps.showPet) {
          let petAnim: PetMotionId = 'idle';
          let goalX = petS.x;
          let goalZ = petS.z;
          let shouldMove = false;

          if (petS.mode === 'follow' || petS.mode === 'come') {
            const offsetDist = petS.mode === 'come' ? 1.6 : 2.6;
            goalX = pState.x - Math.sin(pState.yaw) * offsetDist + Math.cos(pState.yaw) * 1.1;
            goalZ = pState.z - Math.cos(pState.yaw) * offsetDist - Math.sin(pState.yaw) * 1.1;
            const distToGoal = Math.hypot(goalX - petS.x, goalZ - petS.z);
            if (distToGoal > 14) {
              // Teleport catch-up if player ran far away
              petS.x = goalX;
              petS.z = goalZ;
            } else if (distToGoal > 0.65) {
              shouldMove = true;
              petAnim = distToGoal > 4.2 ? 'run' : 'walk';
            }
          } else if (petS.mode === 'explore') {
            if (now > petS.nextExploreAt) {
              const ang = Math.random() * Math.PI * 2;
              const rad = 3.5 + Math.random() * 5.5;
              petS.exploreTargetX = Math.max(-WORLD_PLAYABLE_LIMIT + 4, Math.min(WORLD_PLAYABLE_LIMIT - 4, pState.x + Math.cos(ang) * rad));
              petS.exploreTargetZ = Math.max(-WORLD_PLAYABLE_LIMIT + 4, Math.min(WORLD_PLAYABLE_LIMIT - 4, pState.z + Math.sin(ang) * rad));
              petS.nextExploreAt = now + 4500 + Math.random() * 2500;
            }
            goalX = petS.exploreTargetX;
            goalZ = petS.exploreTargetZ;
            if (Math.hypot(goalX - petS.x, goalZ - petS.z) > 0.6) {
              shouldMove = true;
              petAnim = 'walk';
            } else {
              petAnim = 'curious';
            }
          } else if (petS.mode === 'sit') {
            petAnim = 'sit';
          } else if (petS.mode === 'sleep') {
            petAnim = 'sleep';
          } else if (petS.mode === 'interact') {
            petAnim = 'happy';
          }

          if (shouldMove) {
            const dx = goalX - petS.x;
            const dz = goalZ - petS.z;
            const d = Math.hypot(dx, dz);
            const pSpeed = petAnim === 'run' ? 11.5 : 5.8;
            petS.x += (dx / d) * Math.min(d, pSpeed * dt);
            petS.z += (dz / d) * Math.min(d, pSpeed * dt);
            const desiredYaw = Math.atan2(dx, dz);
            let diff = desiredYaw - petS.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            petS.yaw += diff * Math.min(1, dt * 10);
          }

          petS.y = Math.max(0, groundHeightAt(petS.x, petS.z));
          petRigRef.current.root.position.set(petS.x, petS.y, petS.z);
          petRigRef.current.root.rotation.y = petS.yaw;
          updateSpeciesPetAnimation(petRigRef.current, petAnim, elapsed, dt);
        }

        // 3. Collision-Aware Third-Person Camera with Smooth Damping
        const cam = camStateRef.current;
        cam.targetX = THREE.MathUtils.damp(cam.targetX, pState.x, 9, dt);
        cam.targetY = THREE.MathUtils.damp(cam.targetY, pState.y + 1.55, 9, dt);
        cam.targetZ = THREE.MathUtils.damp(cam.targetZ, pState.z, 9, dt);

        const horizDist = Math.cos(cam.pitch) * cam.distance;
        const desiredCamX = cam.targetX + Math.sin(cam.yaw) * horizDist;
        const desiredCamZ = cam.targetZ + Math.cos(cam.yaw) * horizDist;
        let desiredCamY = cam.targetY + Math.sin(cam.pitch) * cam.distance;
        // Prevent camera clipping below sculpted terrain hills!
        const camGround = groundHeightAt(desiredCamX, desiredCamZ) + 1.15;
        if (desiredCamY < camGround) desiredCamY = camGround;

        camera.position.set(desiredCamX, desiredCamY, desiredCamZ);
        camera.lookAt(cam.targetX, cam.targetY, cam.targetZ);

        // 4. Region Detection, Atmosphere, Weather & Day/Night Blending
        const region = detectRegionAt(pState.x, pState.z);
        if (region.id !== pState.regionId) {
          pState.regionId = region.id;
          curProps.onRegionChange(region.id);
        }
        worldAudio.setAmbience(region.audioBiome, curProps.weather);

        // Compute sky/fog/sun palette from Time of Day + Weather + Region
        targetSky.set(region.skyHex);
        targetFog.set(region.fogHex);
        let sunInt = 1.65;
        let hemiInt = 0.85;
        let fogDensity = 0.005;

        if (curProps.timePreset === 'sunrise') {
          targetSky.lerp(new THREE.Color('#F59E7B'), 0.55);
          targetFog.lerp(new THREE.Color('#FBC8A4'), 0.55);
          sunLight.position.set(-60, 26, 40);
          sunInt = 1.35;
        } else if (curProps.timePreset === 'sunset') {
          targetSky.lerp(new THREE.Color('#C0587A'), 0.6);
          targetFog.lerp(new THREE.Color('#E88C74'), 0.55);
          sunLight.position.set(60, 20, -30);
          sunInt = 1.25;
        } else if (curProps.timePreset === 'night') {
          targetSky.set('#0B1126');
          targetFog.set('#121B38');
          sunLight.position.set(-25, 55, -25);
          sunInt = 0.42;
          hemiInt = 0.45;
        } else {
          sunLight.position.set(45, 70, 35);
        }

        if (curProps.weather === 'cloudy') {
          targetSky.lerp(new THREE.Color('#7C8FA6'), 0.45);
          targetFog.lerp(new THREE.Color('#8FA0B5'), 0.45);
          sunInt *= 0.72;
          fogDensity = 0.0075;
        } else if (curProps.weather === 'rain') {
          targetSky.lerp(new THREE.Color('#475569'), 0.65);
          targetFog.lerp(new THREE.Color('#4B5E78'), 0.65);
          sunInt *= 0.55;
          fogDensity = 0.0095;
        } else if (curProps.weather === 'fog') {
          targetSky.lerp(new THREE.Color('#CBD5E1'), 0.65);
          targetFog.lerp(new THREE.Color('#CBD5E1'), 0.75);
          fogDensity = 0.0175;
        }

        currentSky.lerp(targetSky, Math.min(1, dt * 2.5));
        currentFog.lerp(targetFog, Math.min(1, dt * 2.5));
        (scene.background as THREE.Color).copy(currentSky);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(currentFog);
          scene.fog.density = THREE.MathUtils.damp(scene.fog.density, fogDensity, 3, dt);
        }
        sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, sunInt, 3, dt);
        hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, hemiInt, 3, dt);

        // 5. Living World Environmental Animations
        openWorld.windmillBlades.rotation.z -= dt * 0.95;
        openWorld.lighthouseBeam.rotation.y += dt * 0.65;
        openWorld.oceanMesh.position.y = -0.18 + Math.sin(elapsed * 1.4) * 0.06;

        openWorld.floatingIslands.forEach((isl, idx) => {
          isl.position.y += Math.sin(elapsed * 1.2 + idx * 1.7) * 0.008;
          isl.rotation.y += dt * 0.08;
        });

        openWorld.boats.forEach((boat, idx) => {
          boat.position.y = -0.05 + Math.sin(elapsed * 1.7 + idx * 2) * 0.09;
          boat.rotation.z = Math.sin(elapsed * 1.3 + idx) * 0.04;
        });

        openWorld.cloudsGroup.children.forEach((cloud, idx) => {
          cloud.position.x += dt * (0.45 + (idx % 3) * 0.18);
          if (cloud.position.x > 135) cloud.position.x = -135;
        });

        // Rain particles follow player
        openWorld.rainPoints.visible = curProps.weather === 'rain';
        if (curProps.weather === 'rain') {
          openWorld.rainPoints.position.set(pState.x, 0, pState.z);
          const arr = (openWorld.rainPoints.geometry.attributes.position as THREE.BufferAttribute)
            .array as Float32Array;
          for (let i = 1; i < arr.length; i += 3) {
            arr[i] -= dt * 24;
            if (arr[i] < 0) arr[i] = 28;
          }
          openWorld.rainPoints.geometry.attributes.position.needsUpdate = true;
        }

        // NPC gentle patrol & head look
        for (const npc of openWorld.npcs) {
          const t = elapsed * 0.45 + npc.phase;
          const nx = npc.spec.x + Math.cos(t) * npc.spec.patrolRadius * 0.45;
          const nz = npc.spec.z + Math.sin(t * 0.8) * npc.spec.patrolRadius * 0.45;
          npc.group.position.set(nx, Math.max(0, groundHeightAt(nx, nz)), nz);
          npc.head.rotation.y = Math.sin(elapsed * 1.1 + npc.phase) * 0.25;
        }

        // Mystery Clue Beacons gently spin & bob
        for (const [, beacon] of openWorld.clueBeacons.entries()) {
          if (!beacon.visible) continue;
          beacon.rotation.y = elapsed * 1.4;
          const gem = beacon.children[1];
          if (gem) gem.position.y = 1.15 + Math.sin(elapsed * 3.0) * 0.16;
        }

        // 6. Nearby Interaction & Position HUD Updates (throttled ~5Hz)
        if (now - lastHudReport > 180) {
          lastHudReport = now;
          curProps.onPlayerPositionChange({ x: pState.x, z: pState.z, yaw: pState.yaw });

          let bestSpot: WorldInteractiveSpot | null = null;
          let bestDist = Infinity;
          const discoveredSet = new Set(curProps.discoveredClueIds);
          const solvedSet = new Set(curProps.solvedMysteryIds);

          for (const spot of openWorld.interactables) {
            if (
              spot.kind === 'clue' &&
              ((spot.clueId && discoveredSet.has(spot.clueId)) ||
                (spot.mysteryId && solvedSet.has(spot.mysteryId)))
            ) {
              continue;
            }
            const d = Math.hypot(pState.x - spot.x, pState.z - spot.z);
            if (d <= spot.radius && d < bestDist) {
              bestDist = d;
              bestSpot = spot;
            }
          }
          if (nearbySpotRef.current?.id !== bestSpot?.id) {
            nearbySpotRef.current = bestSpot;
            curProps.onNearbyPromptChange(bestSpot);
          }
        }

        renderer.render(scene, camera);
        scheduleNext(tick);
      };

      scheduleNext(tick);

      return () => {
        disposed = true;
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(timerId);
        resizeObserver.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('wheel', onWheel);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

        avatarRigRef.current?.dispose();
        petRigRef.current?.dispose();
        openWorld.dispose();
        worldAudio.dispose();
        envTex.dispose();
        pmrem.dispose();
        renderer.dispose();
        sceneRef.current = null;
        worldRef.current = null;
      };
    }, [quality]);

    if (webglUnavailable) {
      return (
        <div
          className={`${className} flex items-center justify-center bg-[#0B1024] text-center p-8`}
        >
          <div className="max-w-md space-y-2">
            <p className="font-display text-lg font-semibold text-white">
              3D World Renderer Unavailable
            </p>
            <p className="text-sm text-[#95A0BF]">
              WebGL could not initialize in this browser view. Enable hardware acceleration and reload to explore Zynora World in 3D.
            </p>
          </div>
        </div>
      );
    }

    return <div ref={mountRef} className={`${className} touch-none select-none cursor-grab active:cursor-grabbing`} />;
  }
);
