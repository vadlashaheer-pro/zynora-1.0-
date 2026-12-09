import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { VehicleCustomizationProfile } from '../../types/vehicles';
import { buildVehicleMesh, type VehicleMeshHandles } from '../../world/vehicleSystem';
import { detectSoftwareGl } from './aetherPetRig';

export type GarageLightingPreset = 'showroom' | 'neon-bay' | 'sunset-coast' | 'alpine-day';
export type GarageCameraAngle = 'hero' | 'front' | 'side' | 'rear' | 'top';

export interface VehicleGarageViewportHandle {
  setCameraAngle: (angle: GarageCameraAngle) => void;
  zoomBy: (delta: number) => void;
  resetCamera: () => void;
}

interface VehicleGarageViewport3DProps {
  config: VehicleCustomizationProfile;
  lightingPreset?: GarageLightingPreset;
  graphicsQuality?: 'low' | 'medium' | 'high' | 'ultra';
  shadowsEnabled?: boolean;
  reflectionsEnabled?: boolean;
  particlesEnabled?: boolean;
  autoRotate?: boolean;
  spinWheels?: boolean;
  className?: string;
}

const GARAGE_LIGHTING: Record<
  GarageLightingPreset,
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
    ringColor: string;
  }
> = {
  showroom: {
    bg: '#090D1C',
    floor: '#0B1122',
    hemiSky: '#CBD5E1',
    hemiGround: '#1E293B',
    hemiInt: 1.35,
    keyColor: '#FFF7ED',
    keyInt: 2.35,
    rimColor: '#38BDF8',
    rimInt: 1.5,
    ringColor: '#22D3EE',
  },
  'neon-bay': {
    bg: '#060916',
    floor: '#070B1A',
    hemiSky: '#67E8F9',
    hemiGround: '#1E1B4B',
    hemiInt: 1.15,
    keyColor: '#E0F2FE',
    keyInt: 2.1,
    rimColor: '#EC4899',
    rimInt: 1.9,
    ringColor: '#EC4899',
  },
  'sunset-coast': {
    bg: '#1E162B',
    floor: '#1A1726',
    hemiSky: '#FDBA74',
    hemiGround: '#312E81',
    hemiInt: 1.38,
    keyColor: '#FED7AA',
    keyInt: 2.55,
    rimColor: '#F472B6',
    rimInt: 1.35,
    ringColor: '#F59E0B',
  },
  'alpine-day': {
    bg: '#1C2B3D',
    floor: '#1D2939',
    hemiSky: '#E0F2FE',
    hemiGround: '#334155',
    hemiInt: 1.55,
    keyColor: '#FFFFFF',
    keyInt: 2.5,
    rimColor: '#93C5FD',
    rimInt: 1.1,
    ringColor: '#38BDF8',
  },
};

const _offset = new THREE.Vector3();
const _sph = new THREE.Spherical();

export const VehicleGarageViewport3D = React.forwardRef<
  VehicleGarageViewportHandle,
  VehicleGarageViewport3DProps
>(function VehicleGarageViewport3D(
  {
    config,
    lightingPreset = 'showroom',
    graphicsQuality = 'high',
    shadowsEnabled = true,
    reflectionsEnabled = true,
    particlesEnabled = true,
    autoRotate = false,
    spinWheels = false,
    className = 'h-[480px] w-full',
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const autoRotateRef = useRef(autoRotate);
  const spinWheelsRef = useRef(spinWheels);
  autoRotateRef.current = autoRotate;
  spinWheelsRef.current = spinWheels;

  const sceneRef = useRef<THREE.Scene | null>(null);
  const envTexRef = useRef<THREE.Texture | null>(null);
  const holderRef = useRef<THREE.Group | null>(null);
  const vehicleRef = useRef<VehicleMeshHandles | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const isSoftGlRef = useRef(false);

  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const keyRef = useRef<THREE.DirectionalLight | null>(null);
  const rimRef = useRef<THREE.DirectionalLight | null>(null);
  const floorMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const targetAzimuthRef = useRef(0.68);
  const targetPolarRef = useRef(1.18);
  const targetDistRef = useRef(7.2);
  const transitionActiveRef = useRef(false);

  const syncFromCamera = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    _offset.copy(cam.position).sub(ctrl.target);
    _sph.setFromVector3(_offset);
    targetAzimuthRef.current = _sph.theta;
    targetPolarRef.current = _sph.phi;
    targetDistRef.current = _sph.radius;
  };

  useImperativeHandle(ref, () => ({
    setCameraAngle(angle: GarageCameraAngle) {
      syncFromCamera();
      if (angle === 'front') {
        targetAzimuthRef.current = 0;
        targetPolarRef.current = 1.32;
        targetDistRef.current = 6.6;
      } else if (angle === 'side') {
        targetAzimuthRef.current = Math.PI * 0.5;
        targetPolarRef.current = 1.34;
        targetDistRef.current = 7.4;
      } else if (angle === 'rear') {
        targetAzimuthRef.current = Math.PI;
        targetPolarRef.current = 1.28;
        targetDistRef.current = 6.8;
      } else if (angle === 'top') {
        targetAzimuthRef.current = 0.55;
        targetPolarRef.current = 0.58;
        targetDistRef.current = 8.4;
      } else {
        targetAzimuthRef.current = 0.68;
        targetPolarRef.current = 1.18;
        targetDistRef.current = 7.2;
      }
      transitionActiveRef.current = true;
    },
    zoomBy(delta: number) {
      if (!transitionActiveRef.current) syncFromCamera();
      targetDistRef.current = Math.max(3.6, Math.min(12, targetDistRef.current + delta));
      transitionActiveRef.current = true;
    },
    resetCamera() {
      targetAzimuthRef.current = 0.68;
      targetPolarRef.current = 1.18;
      targetDistRef.current = 7.2;
      transitionActiveRef.current = true;
    },
  }));

  const rebuildVehicle = () => {
    const holder = holderRef.current;
    if (!holder) return;
    if (vehicleRef.current) {
      holder.remove(vehicleRef.current.root);
      vehicleRef.current.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) mat?.dispose();
        }
      });
      vehicleRef.current = null;
    }
    const built = buildVehicleMesh(
      config.category,
      config.bodyColor,
      config.accentColor,
      !isSoftGlRef.current,
      config
    );
    built.headlightMat.emissiveIntensity = 1.85;
    built.taillightMat.emissiveIntensity = 1.45;
    if (built.vfxGroup) built.vfxGroup.visible = particlesEnabled;
    vehicleRef.current = built;
    holder.add(built.root);
  };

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
    renderer.toneMappingExposure = 1.15;
    const prCap =
      graphicsQuality === 'low' ? 1 : graphicsQuality === 'medium' ? 1.25 : graphicsQuality === 'ultra' ? 2 : 1.5;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, prCap));
    renderer.shadowMap.enabled = !isSoftwareGl && shadowsEnabled && graphicsQuality !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 680, container.clientHeight || 480);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const lp = GARAGE_LIGHTING[lightingPreset];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(lp.bg);
    scene.fog = new THREE.FogExp2(lp.bg, 0.032);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    envTexRef.current = envTex;
    scene.environment = reflectionsEnabled ? envTex : null;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      38,
      (container.clientWidth || 680) / (container.clientHeight || 480),
      0.1,
      80
    );
    _sph.set(7.2, 1.18, 0.68);
    camera.position.setFromSpherical(_sph);
    camera.position.y += 0.9;
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, 0);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.autoRotateSpeed = 1.65;
    controls.minDistance = 3.4;
    controls.maxDistance = 12.5;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.update();
    controlsRef.current = controls;

    const hemi = new THREE.HemisphereLight(lp.hemiSky, lp.hemiGround, lp.hemiInt);
    scene.add(hemi);
    hemiRef.current = hemi;

    const keyLight = new THREE.DirectionalLight(lp.keyColor, lp.keyInt);
    keyLight.position.set(5.5, 8.5, 6.5);
    if (!isSoftwareGl) {
      const sRes = graphicsQuality === 'ultra' ? 2048 : graphicsQuality === 'high' ? 1024 : 512;
      keyLight.castShadow = graphicsQuality !== 'low';
      keyLight.shadow.mapSize.set(sRes, sRes);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 25;
      keyLight.shadow.camera.left = -5.5;
      keyLight.shadow.camera.right = 5.5;
      keyLight.shadow.camera.top = 5.5;
      keyLight.shadow.camera.bottom = -5.5;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);
    keyRef.current = keyLight;

    const rimLight = new THREE.DirectionalLight(lp.rimColor, lp.rimInt);
    rimLight.position.set(-6.0, 4.2, -5.5);
    scene.add(rimLight);
    rimRef.current = rimLight;

    // Architectural Garage Showroom Plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.65, 0.22, 64),
      new THREE.MeshPhysicalMaterial({
        color: '#11182C',
        roughness: 0.26,
        metalness: 0.72,
        clearcoat: 0.55,
      })
    );
    plinth.position.y = -0.11;
    plinth.receiveShadow = true;

    const ringMat = new THREE.MeshStandardMaterial({
      color: lp.ringColor,
      emissive: lp.ringColor,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    ringMatRef.current = ringMat;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.42, 0.032, 12, 72), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;

    const floorMat = new THREE.MeshStandardMaterial({
      color: lp.floor,
      roughness: 0.62,
      metalness: 0.25,
    });
    floorMatRef.current = floorMat;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(24, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.22;
    floor.receiveShadow = true;

    // Overhead showroom light strip + real RectAreaLight softbox on GPU
    const overhead = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.06, 0.55),
      new THREE.MeshBasicMaterial({ color: '#F8FAFC' })
    );
    overhead.position.set(0, 4.6, 0);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight('#FFFFFF', 3.4, 5.2, 1.4);
      softbox.position.set(0, 4.45, 0);
      softbox.lookAt(0, 0.6, 0);
      scene.add(softbox);
    }

    // Soft radial contact shadow under vehicle chassis
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(64, 64, 10, 64, 64, 60);
      grad.addColorStop(0, 'rgba(0,0,0,0.58)');
      grad.addColorStop(0.6, 'rgba(0,0,0,0.26)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 128, 128);
    }
    const contactTex = new THREE.CanvasTexture(shadowCanvas);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 5.2),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.015;

    scene.add(plinth, ring, floor, overhead, contactPlane);

    const holder = new THREE.Group();
    holderRef.current = holder;
    scene.add(holder);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const onStart = () => {
      transitionActiveRef.current = false;
    };
    const onEnd = () => {
      syncFromCamera();
    };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);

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
        if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const shortestAngle = (from: number, to: number) => {
      let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (d < -Math.PI) d += Math.PI * 2;
      return d;
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      controls.autoRotate = autoRotateRef.current && !transitionActiveRef.current;

      if (transitionActiveRef.current) {
        _offset.copy(camera.position).sub(controls.target);
        _sph.setFromVector3(_offset);
        const dTheta = shortestAngle(_sph.theta, targetAzimuthRef.current);
        _sph.theta += dTheta * (1 - Math.exp(-7 * dt));
        _sph.phi = THREE.MathUtils.damp(_sph.phi, targetPolarRef.current, 7, dt);
        _sph.radius = THREE.MathUtils.damp(_sph.radius, targetDistRef.current, 7, dt);
        _offset.setFromSpherical(_sph);
        camera.position.copy(controls.target).add(_offset);
        if (
          Math.abs(dTheta) < 0.01 &&
          Math.abs(_sph.phi - targetPolarRef.current) < 0.01 &&
          Math.abs(_sph.radius - targetDistRef.current) < 0.02
        ) {
          transitionActiveRef.current = false;
        }
      }

      if (vehicleRef.current) {
        if (spinWheelsRef.current) {
          for (const w of vehicleRef.current.wheels) {
            w.rotation.x += dt * 7.5;
          }
        }
        if (vehicleRef.current.vfxGroup) {
          vehicleRef.current.vfxGroup.position.y = Math.sin(elapsed * 3.0) * 0.03;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      resizeObserver.disconnect();
      controls.dispose();
      envTex.dispose();
      contactTex.dispose();
      envTexRef.current = null;
      if (vehicleRef.current) {
        vehicleRef.current.root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) mat?.dispose();
          }
        });
      }
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      holderRef.current = null;
      vehicleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    rebuildVehicle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  useEffect(() => {
    const scene = sceneRef.current;
    const lp = GARAGE_LIGHTING[lightingPreset];
    if (!scene) return;
    scene.background = new THREE.Color(lp.bg);
    scene.fog = new THREE.FogExp2(lp.bg, 0.032);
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
    if (floorMatRef.current) floorMatRef.current.color.set(lp.floor);
    if (ringMatRef.current) {
      ringMatRef.current.color.set(lp.ringColor);
      ringMatRef.current.emissive.set(lp.ringColor);
    }
  }, [lightingPreset]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    if (scene) {
      scene.environment = reflectionsEnabled ? envTexRef.current : null;
    }
    if (vehicleRef.current?.vfxGroup) {
      vehicleRef.current.vfxGroup.visible = particlesEnabled;
    }
    if (!renderer || isSoftGlRef.current) return;
    const prCap =
      graphicsQuality === 'low' ? 1 : graphicsQuality === 'medium' ? 1.25 : graphicsQuality === 'ultra' ? 2 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, prCap));
    const allowShadows = shadowsEnabled && graphicsQuality !== 'low';
    renderer.shadowMap.enabled = allowShadows;
    if (keyRef.current) keyRef.current.castShadow = allowShadows;
  }, [graphicsQuality, shadowsEnabled, reflectionsEnabled, particlesEnabled]);

  if (webglError) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl bg-[#0B0F20] border border-white/[0.1] p-6 text-center ${className}`}
      >
        <p className="text-xs text-[#9BA6C5]">
          3D Garage preview is unavailable in this browser session. Your vehicle builds still save normally.
        </p>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={containerRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing" />
    </div>
  );
});
