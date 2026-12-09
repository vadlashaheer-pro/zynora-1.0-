import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { AvatarBaseModelId, PetSpeciesId } from '../../types/characters';
import { AVATAR_BASE_MODELS, PET_SPECIES_CATALOG } from '../../data/characterCatalogs';

export interface ExternalAssetSlot {
  id: string;
  category: 'avatar' | 'pet';
  label: string;
  expectedPath: string;
  requiredClips: string[];
  status: 'procedural-rig-active' | 'custom-glb-loaded';
}

export interface LoadedGlbModel {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  clips: Record<string, THREE.AnimationAction>;
  dispose: () => void;
}

/**
 * Manifest of expected GLB/GLTF character and pet assets.
 * Until artist-authored GLB files are placed in /public/assets/models/ or loaded via
 * the studio's local GLB preview loader, Zynora uses articulated procedural Three.js rigs
 * and never triggers 404 requests against missing files.
 */
export const CHARACTER_ASSET_MANIFEST: ExternalAssetSlot[] = [
  ...AVATAR_BASE_MODELS.map((m) => ({
    id: `avatar-${m.id}`,
    category: 'avatar' as const,
    label: `Avatar Base: ${m.name}`,
    expectedPath: `/assets/models/avatars/${m.id}.glb`,
    requiredClips: ['idle', 'walk', 'run', 'wave', 'happy', 'sit', 'dance', 'talk'],
    status: 'procedural-rig-active' as const,
  })),
  ...PET_SPECIES_CATALOG.map((p) => ({
    id: `pet-${p.id}`,
    category: 'pet' as const,
    label: `AI Pet: ${p.name}`,
    expectedPath: p.expectedGlbPath,
    requiredClips: ['idle', 'walk', 'run', 'jump', 'wave', 'happy', 'sit', 'sleep', 'talk'],
    status: 'procedural-rig-active' as const,
  })),
];

export function getExpectedAvatarGlbPath(modelId: AvatarBaseModelId): string {
  return `/assets/models/avatars/${modelId}.glb`;
}

export function getExpectedPetGlbPath(species: PetSpeciesId): string {
  const entry = PET_SPECIES_CATALOG.find((p) => p.id === species);
  return entry?.expectedGlbPath ?? `/assets/models/pets/${species}.glb`;
}

/**
 * Loads a user-provided local GLB/GLTF File (via Blob URL) or verified GLB URL,
 * normalizes its bounding height & bottom-center ground pivot, enables shadows,
 * and binds all embedded AnimationClips to a Three.js AnimationMixer.
 */
export async function loadGlbCharacterFromFile(
  file: File,
  targetHeight = 1.75
): Promise<LoadedGlbModel> {
  const loader = new GLTFLoader();
  const objectUrl = URL.createObjectURL(file);

  try {
    const gltf = await loader.loadAsync(objectUrl);
    const root = new THREE.Group();
    const model = gltf.scene;

    // Normalize scale & ground bottom-center pivot cleanly at y = 0
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const safeHeight = Math.max(size.y, 0.01);
    const scale = targetHeight / safeHeight;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    root.add(model);

    let mixer: THREE.AnimationMixer | null = null;
    const clips: Record<string, THREE.AnimationAction> = {};
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations) {
        const key = clip.name.trim().toLowerCase();
        clips[key] = mixer.clipAction(clip);
      }
      const idleKey = Object.keys(clips).find((k) => k.includes('idle')) || Object.keys(clips)[0];
      if (idleKey) clips[idleKey].play();
    }

    const dispose = () => {
      if (mixer) mixer.stopAllAction();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) m?.dispose();
        }
      });
    };

    return { scene: root, mixer, clips, dispose };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
