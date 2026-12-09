import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { AVATAR_BASE_MODELS, FANTASY_ARCHETYPES } from '../data/characterCatalogs';
import type {
  AvatarAnimationId,
  AvatarCategoryId,
  AvatarExpressionId,
  FantasyArchetypeId,
  UserAvatarProfile,
} from '../types/characters';
import { createAvatarRig, updateAvatarAnimation, type AvatarRig } from '../components/three/avatarRig';

export interface CharacterModelManifestEntry {
  id: string;
  category: AvatarCategoryId;
  fantasyType?: FantasyArchetypeId;
  label: string;
  skeletonProfile: string;
  expectedGlbPath: string;
  requiredClips: string[];
  status: 'procedural-rig-fallback' | 'session-glb-loaded';
}

const REQUIRED_PRODUCTION_CLIPS = [
  'Idle',
  'Walk',
  'Run',
  'Jump',
  'Land',
  'TurnLeft',
  'TurnRight',
  'Sit',
  'Wave',
  'Dance',
  'Interact',
];

/**
 * Modular manifest of character model slots across Male, Female, and all 7 Fantasy species.
 * Never requests unhosted remote GLB files (zero 404s); procedural articulated rigs act as
 * high-compatibility playable rigs until studio-authored GLB assets are supplied via Avatar Studio
 * or bundled into /public/assets/models/avatars/.
 */
export const CHARACTER_MODEL_MANIFEST: CharacterModelManifestEntry[] = [
  ...AVATAR_BASE_MODELS.map((m) => ({
    id: `male-${m.id}`,
    category: 'male' as const,
    label: `Male — ${m.name}`,
    skeletonProfile: 'Standard Male Humanoid Rig (Mixamo/VRM Biped)',
    expectedGlbPath: `/assets/models/avatars/male_${m.id}.glb`,
    requiredClips: REQUIRED_PRODUCTION_CLIPS,
    status: 'procedural-rig-fallback' as const,
  })),
  ...AVATAR_BASE_MODELS.map((m) => ({
    id: `female-${m.id}`,
    category: 'female' as const,
    label: `Female — ${m.name}`,
    skeletonProfile: 'Standard Female Humanoid Rig (Mixamo/VRM Biped)',
    expectedGlbPath: `/assets/models/avatars/female_${m.id}.glb`,
    requiredClips: REQUIRED_PRODUCTION_CLIPS,
    status: 'procedural-rig-fallback' as const,
  })),
  ...FANTASY_ARCHETYPES.map((f) => ({
    id: `fantasy-${f.id}`,
    category: 'fantasy' as const,
    fantasyType: f.id,
    label: `Fantasy — ${f.name}`,
    skeletonProfile: f.skeletonProfile,
    expectedGlbPath: f.expectedGlbPath,
    requiredClips: REQUIRED_PRODUCTION_CLIPS,
    status: 'procedural-rig-fallback' as const,
  })),
];

export interface CachedGlbEntry {
  id: string;
  fileName: string;
  gltf: GLTF;
  boneCount: number;
  meshCount: number;
  clipNames: string[];
  targetHeight: number;
}

/**
 * Shared in-memory GLB/GLTF asset cache.
 * When a user loads a custom .glb/.gltf model in Avatar Studio and saves it to their profile,
 * Zynora World resolves the same cached GLB through SkeletonUtils.clone without re-parsing.
 */
class CharacterGlbAssetCache {
  private readonly entries = new Map<string, CachedGlbEntry>();
  private readonly loader = new GLTFLoader();

  public async loadFromFile(
    file: File,
    targetHeight = 1.76
  ): Promise<CachedGlbEntry> {
    const buffer = await file.arrayBuffer();
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      this.loader.parse(buffer, '', resolve, reject);
    });

    let boneCount = 0;
    let meshCount = 0;
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) boneCount += 1;
      if ((obj as THREE.Mesh).isMesh) meshCount += 1;
    });

    const id = `glb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const entry: CachedGlbEntry = {
      id,
      fileName: file.name,
      gltf,
      boneCount,
      meshCount,
      clipNames: (gltf.animations ?? []).map((c) => c.name || 'Unnamed Clip'),
      targetHeight,
    };

    if (this.entries.size >= 6) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey) this.entries.delete(oldestKey);
    }
    this.entries.set(id, entry);
    return entry;
  }

  public get(id?: string): CachedGlbEntry | undefined {
    if (!id) return undefined;
    return this.entries.get(id);
  }

  public list(): CachedGlbEntry[] {
    return Array.from(this.entries.values());
  }
}

export const characterGlbCache = new CharacterGlbAssetCache();

/**
 * Unified Character Rig Adapter Interface.
 * Decouples Zynora World's PlayerController, Dual Camera System, and Avatar Studio from whether
 * a character is a Male humanoid, Female humanoid, Fantasy species rig, or an imported GLB SkinnedMesh.
 */
export interface PlayableCharacterAdapter {
  readonly root: THREE.Group;
  readonly sourceType: 'procedural' | 'glb';
  readonly rigSummary: string;
  readonly clipNames: string[];
  readonly boneCount: number;
  readonly eyeHeight: number;
  setFirstPersonHidden: (hidden: boolean) => void;
  setExpression?: (expr: AvatarExpressionId) => void;
  updateAnimation: (
    anim: AvatarAnimationId,
    elapsed: number,
    delta: number,
    turnRate?: number,
    moveSpeed?: number,
    acceleration?: number
  ) => void;
  dispose: () => void;
}

const CLIP_MATCH_SYNONYMS: Record<AvatarAnimationId, string[]> = {
  idle: ['idle', 'stand', 'breath', 'rest'],
  stand: ['stand', 'hero', 'idle', 'pose'],
  walk: ['walk', 'stroll', 'move'],
  run: ['run', 'jog', 'dash', 'sprint'],
  sprint: ['sprint', 'dash', 'run', 'fast'],
  jump: ['jump', 'hop', 'leap', 'air'],
  fall: ['fall', 'falling', 'air', 'jump'],
  land: ['land', 'impact', 'fall', 'idle'],
  climb: ['climb', 'scramble', 'ladder', 'run', 'walk'],
  turn: ['turn', 'pivot', 'spin', 'walk'],
  'turn-left': ['turn_left', 'turnleft', 'left_turn', 'turn', 'walk'],
  'turn-right': ['turn_right', 'turnright', 'right_turn', 'turn', 'walk'],
  crouch: ['crouch', 'sneak', 'stealth', 'sit', 'idle'],
  swim: ['swim', 'tread', 'water', 'float', 'walk'],
  float: ['float', 'tread', 'swim', 'idle'],
  dive: ['dive', 'swim', 'underwater', 'float'],
  ride: ['ride', 'sit', 'mount', 'drive', 'idle'],
  sit: ['sit', 'seat', 'crouch'],
  sleep: ['sleep', 'rest', 'sit', 'idle'],
  mine: ['mine', 'swing', 'attack', 'chop', 'interact'],
  gather: ['gather', 'pick', 'forage', 'interact', 'crouch'],
  build: ['build', 'craft', 'hammer', 'interact'],
  farm: ['farm', 'sow', 'till', 'interact'],
  'look-around': ['look', 'scan', 'inspect', 'idle'],
  wave: ['wave', 'hello', 'salute', 'greet'],
  greet: ['greet', 'bow', 'wave', 'hello'],
  dance: ['dance', 'groove', 'party'],
  celebrate: ['celebrate', 'cheer', 'victory', 'happy', 'jump'],
  happy: ['happy', 'cheer', 'clap', 'celebrate'],
  talk: ['talk', 'speak', 'chat', 'idle'],
  interact: ['interact', 'pick', 'reach', 'use', 'grab', 'wave'],
  'fantasy-cast': ['cast', 'spell', 'magic', 'attack', 'wave'],
  'fantasy-levitate': ['levitate', 'hover', 'fly', 'float', 'idle'],
};

function createGlbAdapter(entry: CachedGlbEntry): PlayableCharacterAdapter {
  const root = new THREE.Group();
  root.name = `glb_avatar_${entry.id}`;

  const cloned = SkeletonUtils.clone(entry.gltf.scene);

  // Normalize height & ground bottom-center pivot cleanly at y = 0
  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeH = Math.max(size.y, 0.01);
  const scale = entry.targetHeight / safeH;
  cloned.scale.setScalar(scale);
  cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  cloned.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  root.add(cloned);

  const mixer = entry.gltf.animations.length > 0 ? new THREE.AnimationMixer(cloned) : null;
  const actionsByLowerName = new Map<string, THREE.AnimationAction>();

  if (mixer) {
    for (const clip of entry.gltf.animations) {
      actionsByLowerName.set(clip.name.trim().toLowerCase(), mixer.clipAction(clip));
    }
  }

  const resolveAction = (anim: AvatarAnimationId): THREE.AnimationAction | null => {
    if (actionsByLowerName.size === 0) return null;
    const keys = Array.from(actionsByLowerName.keys());
    const synonyms = CLIP_MATCH_SYNONYMS[anim] ?? [anim];
    for (const syn of synonyms) {
      const hit = keys.find((k) => k.includes(syn));
      if (hit) return actionsByLowerName.get(hit) ?? null;
    }
    return actionsByLowerName.get(keys[0]) ?? null;
  };

  let activeAnim: AvatarAnimationId | null = null;
  let activeAction: THREE.AnimationAction | null = null;
  let isFpHidden = false;
  const baseClonedY = cloned.position.y;

  const setFirstPersonHidden = (hidden: boolean) => {
    if (isFpHidden === hidden) return;
    isFpHidden = hidden;
    cloned.visible = !hidden;
  };

  const updateAnimation = (
    anim: AvatarAnimationId,
    elapsed: number,
    delta: number,
    turnRate = 0,
    moveSpeed?: number
  ) => {
    if (mixer) {
      if (anim !== activeAnim) {
        activeAnim = anim;
        const next = resolveAction(anim);
        if (next && next !== activeAction) {
          const timeScale =
            anim === 'sprint'
              ? 1.38
              : anim === 'run'
                ? 1.2
                : anim === 'land'
                  ? 1.3
                  : anim === 'climb'
                    ? 1.1
                    : 1.0;
          next
            .reset()
            .setEffectiveTimeScale(timeScale)
            .setEffectiveWeight(1)
            .play();
          if (activeAction) {
            activeAction.crossFadeTo(next, 0.2, true);
          }
          activeAction = next;
        }
      }
      mixer.update(delta);
    }

    // Subtle procedural root banking / locomotion cues when clip set is partial
    const bankTarget =
      anim === 'sprint' || anim === 'run'
        ? THREE.MathUtils.clamp(-turnRate * 0.04, -0.1, 0.1)
        : 0;
    cloned.rotation.z = THREE.MathUtils.damp(cloned.rotation.z, bankTarget, 10, delta);

    const speedRatio = typeof moveSpeed === 'number' ? THREE.MathUtils.clamp(moveSpeed / 5.5, 0.2, 1.5) : 1.0;

    if (!mixer || actionsByLowerName.size <= 1) {
      if (anim === 'walk') {
        cloned.position.y = baseClonedY + Math.abs(Math.sin(elapsed * 6.8)) * 0.04 * Math.min(1.2, speedRatio);
      } else if (anim === 'run' || anim === 'sprint') {
        const freq = anim === 'sprint' ? 13.6 : 10.8;
        cloned.position.y = baseClonedY + Math.abs(Math.sin(elapsed * freq)) * (anim === 'sprint' ? 0.09 : 0.075);
      } else if (anim === 'climb') {
        cloned.position.y = baseClonedY + Math.abs(Math.sin(elapsed * 8.2)) * 0.045;
      } else if (anim === 'jump') {
        cloned.position.y = THREE.MathUtils.lerp(cloned.position.y, baseClonedY + 0.08, Math.min(1, delta * 14));
      } else if (anim === 'fall') {
        cloned.position.y = THREE.MathUtils.lerp(cloned.position.y, baseClonedY + 0.03, Math.min(1, delta * 12));
      } else if (anim === 'land') {
        cloned.position.y = THREE.MathUtils.lerp(cloned.position.y, baseClonedY - 0.08, Math.min(1, delta * 14));
      } else if (anim === 'crouch') {
        cloned.position.y = THREE.MathUtils.lerp(cloned.position.y, baseClonedY - 0.24, Math.min(1, delta * 12));
      } else if (anim === 'dance') {
        cloned.position.y = baseClonedY + Math.abs(Math.sin(elapsed * 7.0)) * 0.07;
        cloned.rotation.y = Math.sin(elapsed * 3.5) * 0.28;
      } else {
        cloned.position.y = THREE.MathUtils.lerp(cloned.position.y, baseClonedY, Math.min(1, delta * 10));
        cloned.rotation.y = THREE.MathUtils.lerp(cloned.rotation.y, 0, Math.min(1, delta * 10));
      }
    }
  };

  const dispose = () => {
    if (mixer) mixer.stopAllAction();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && m.userData?.disposableClone) m.dispose();
        }
      }
    });
  };

  return {
    root,
    sourceType: 'glb',
    rigSummary: `Custom GLB: ${entry.fileName} (${entry.boneCount} bones · ${entry.clipNames.length} clips)`,
    clipNames: entry.clipNames,
    boneCount: entry.boneCount,
    eyeHeight: entry.targetHeight * 0.89,
    setFirstPersonHidden,
    updateAnimation,
    dispose,
  };
}

function createProceduralAdapter(profile: UserAvatarProfile): PlayableCharacterAdapter {
  const rig: AvatarRig = createAvatarRig(profile);
  const category = profile.category ?? 'female';
  const fantasySpec =
    category === 'fantasy'
      ? FANTASY_ARCHETYPES.find((f) => f.id === (profile.fantasyType ?? 'elf'))
      : null;

  const rigSummary = fantasySpec
    ? `Upgraded Procedural Fantasy Rig (${fantasySpec.name} — ${fantasySpec.skeletonProfile})`
    : `Upgraded Procedural ${category === 'male' ? 'Male' : 'Female'} Humanoid Rig (${profile.modelId})`;

  let isFpHidden = false;
  const setFirstPersonHidden = (hidden: boolean) => {
    if (isFpHidden === hidden) return;
    isFpHidden = hidden;
    // Hide avatar body in First-Person so head/hair/collar never block the camera,
    // while keeping the grounded contact shadow plane subtly visible beneath the player.
    rig.hipsPivot.visible = !hidden;
  };

  return {
    root: rig.root,
    sourceType: 'procedural',
    rigSummary,
    clipNames: [
      'idle',
      'stand',
      'walk',
      'run',
      'sprint',
      'jump',
      'fall',
      'land',
      'climb',
      'crouch',
      'swim',
      'float',
      'dive',
      'ride',
      'turn-left',
      'turn-right',
      'sit',
      'sleep',
      'mine',
      'gather',
      'build',
      'farm',
      'look-around',
      'wave',
      'greet',
      'dance',
      'celebrate',
      'happy',
      'talk',
      'interact',
      'fantasy-cast',
      'fantasy-levitate',
    ],
    boneCount: rig.leftWingPivot ? 22 : 20,
    eyeHeight: rig.eyeHeight,
    setFirstPersonHidden,
    setExpression: (expr: AvatarExpressionId) => {
      rig.setExpression(expr);
    },
    updateAnimation: (anim, elapsed, delta, turnRate, moveSpeed, acceleration) => {
      updateAvatarAnimation(rig, anim, elapsed, delta, turnRate ?? 0, moveSpeed, acceleration ?? 0);
    },
    dispose: () => {
      rig.dispose();
    },
  };
}

/**
 * Factory used by BOTH Avatar Studio and Zynora World.
 * Resolves a session-loaded GLB model when bound to the avatar profile, or constructs
 * the tailored Male / Female / Fantasy procedural articulated rig cleanly.
 */
export function createPlayableCharacterAdapter(
  profile: UserAvatarProfile
): PlayableCharacterAdapter {
  if (profile.customGlbId) {
    const cached = characterGlbCache.get(profile.customGlbId);
    if (cached) {
      return createGlbAdapter(cached);
    }
  }
  return createProceduralAdapter(profile);
}
