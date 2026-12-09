import * as THREE from 'three';

// ============================================================================
// LIVING WORLD NPC STATE MACHINE & AMBIENT CREATURE SIMULATOR
// ============================================================================

export type NpcRoleId =
  | 'citizen'
  | 'worker'
  | 'shopkeeper'
  | 'farmer'
  | 'tourist'
  | 'guard'
  | 'fantasy-sage'
  | 'traveler';

export type NpcActivityState =
  | 'walking'
  | 'working'
  | 'shopping'
  | 'sitting'
  | 'resting'
  | 'greeting';

export interface LivingNpcSpec {
  id: string;
  name: string;
  role: NpcRoleId;
  skinHex: string;
  outfitHex: string;
  pantsHex: string;
  hairHex: string;
  hatHex?: string;
  accentHex?: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  yaw?: number;
  waypoints?: [number, number][];
  patrolRadius?: number;
  nightSpot?: [number, number];
  defaultState?: NpcActivityState;
  walkSpeed?: number;
  phase?: number;
  castShadow?: boolean;
}

export interface LivingNpcEntity {
  id: string;
  name: string;
  role: NpcRoleId;
  root: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  head: THREE.Group;
  torso: THREE.Mesh;
  baseX: number;
  baseZ: number;
  baseYaw: number;
  patrolRadius: number;
  waypoints?: [number, number][];
  nightSpot?: [number, number];
  defaultState: NpcActivityState;
  currentState: NpcActivityState;
  walkSpeed: number;
  phase: number;
}

export function buildLivingNpc(spec: LivingNpcSpec): LivingNpcEntity {
  const castShadow = spec.castShadow ?? true;
  const root = new THREE.Group();
  root.position.set(spec.baseX, spec.baseY, spec.baseZ);
  root.rotation.y = spec.yaw ?? 0;

  const skinMat = new THREE.MeshStandardMaterial({ color: spec.skinHex, roughness: 0.62 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: spec.outfitHex, roughness: 0.68 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: spec.pantsHex, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairHex, roughness: 0.62 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex ?? '#F59E0B',
    roughness: 0.4,
    metalness: spec.role === 'guard' ? 0.72 : 0.2,
  });

  // Articulated legs for realistic walk cycles
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.46, 6, 8), pantsMat);
  leftLeg.position.set(-0.13, 0.36, 0);
  leftLeg.castShadow = castShadow;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.46, 6, 8), pantsMat);
  rightLeg.position.set(0.13, 0.36, 0);
  rightLeg.castShadow = castShadow;
  root.add(rightLeg);

  // Torso with role-distinctive tailoring
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 6, 10), outfitMat);
  torso.position.y = 1.02;
  torso.castShadow = castShadow;
  root.add(torso);

  // Role accessories (apron, backpack, guard shoulder pauldrons, sage glowing sash)
  if (spec.role === 'shopkeeper' || spec.role === 'farmer') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.08), accentMat);
    apron.position.set(0, 0.88, 0.21);
    root.add(apron);
  } else if (spec.role === 'tourist' || spec.role === 'traveler') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.18), accentMat);
    pack.position.set(0, 1.06, -0.24);
    root.add(pack);
  } else if (spec.role === 'guard') {
    for (const sx of [-0.28, 0.28]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), accentMat);
      pauldron.position.set(sx, 1.24, 0);
      root.add(pauldron);
    }
  } else if (spec.role === 'fantasy-sage') {
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 10), outfitMat);
    robe.position.y = 0.42;
    root.add(robe);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#C084FC',
      emissive: '#A855F7',
      emissiveIntensity: 0.9,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), crystalMat);
    gem.position.set(0, 1.15, 0.24);
    root.add(gem);
  }

  // Arms
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.38, 6, 8), outfitMat);
  leftArm.position.set(-0.31, 1.04, 0);
  leftArm.castShadow = castShadow;
  root.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.38, 6, 8), outfitMat);
  rightArm.position.set(0.31, 1.04, 0);
  rightArm.castShadow = castShadow;
  root.add(rightArm);

  // Worker safety vest stripe or fantasy staff
  if (spec.role === 'worker') {
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.08, 0.46),
      new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: '#FACC15',
        emissiveIntensity: 0.35,
      })
    );
    vest.position.y = 0.96;
    root.add(vest);
  } else if (spec.role === 'fantasy-sage') {
    const staff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.032, 1.65, 6),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.7 })
    );
    staff.position.set(0.04, -0.1, 0.16);
    rightArm.add(staff);
  }

  // Head + Facial Eyes + Hair + Optional Hat
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), skinMat);
  skull.castShadow = castShadow;
  head.add(skull);

  const eyeMat = new THREE.MeshBasicMaterial({ color: '#111827' });
  for (const ex of [-0.07, 0.07]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
    eye.position.set(ex, 0.02, 0.19);
    head.add(eye);
  }

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.225, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.position.y = 0.03;
  head.add(hairCap);

  if (spec.hatHex) {
    const hatMat = new THREE.MeshStandardMaterial({ color: spec.hatHex, roughness: 0.62 });
    if (spec.role === 'fantasy-sage') {
      const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.44, 12), hatMat);
      hatCone.position.y = 0.36;
      head.add(hatCone);
    } else {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 14), hatMat);
      brim.position.y = 0.16;
      head.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.18, 12), hatMat);
      crown.position.y = 0.26;
      head.add(crown);
    }
  }

  root.add(head);

  return {
    id: spec.id,
    name: spec.name,
    role: spec.role,
    root,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
    torso,
    baseX: spec.baseX,
    baseZ: spec.baseZ,
    baseYaw: spec.yaw ?? 0,
    patrolRadius: spec.patrolRadius ?? 0,
    waypoints: spec.waypoints,
    nightSpot: spec.nightSpot,
    defaultState: spec.defaultState ?? (spec.waypoints ? 'walking' : 'working'),
    currentState: spec.defaultState ?? 'walking',
    walkSpeed: spec.walkSpeed ?? 1.85,
    phase: spec.phase ?? 0,
  };
}

export function updateLivingNpcList(
  npcs: LivingNpcEntity[],
  elapsed: number,
  sampleHeight: (x: number, z: number) => number,
  playerPos: THREE.Vector3,
  isNight: boolean
): void {
  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const t = elapsed + npc.phase;

    // 1. Night Schedule Shift: Citizens gather near illuminated cafés/inns/plazas
    if (isNight && npc.nightSpot) {
      const [nx, nz] = npc.nightSpot;
      const distPlayer = Math.hypot(playerPos.x - nx, playerPos.z - nz);
      npc.root.position.set(nx, sampleHeight(nx, nz), nz);
      npc.leftLeg.rotation.x = 0;
      npc.rightLeg.rotation.x = 0;

      if (distPlayer < 5.8) {
        npc.currentState = 'greeting';
        npc.root.rotation.y = Math.atan2(playerPos.x - nx, playerPos.z - nz);
        npc.rightArm.rotation.z = -2.15 + Math.sin(t * 6.4) * 0.26;
        npc.rightArm.rotation.x = 0.2;
      } else {
        npc.currentState = 'resting';
        npc.root.rotation.y = npc.baseYaw + Math.sin(t * 0.55) * 0.24;
        npc.rightArm.rotation.z = -0.12;
        npc.rightArm.rotation.x = Math.sin(t * 1.4) * 0.1;
      }
      npc.leftArm.rotation.x = -Math.sin(t * 1.4) * 0.1;
      npc.head.rotation.y = Math.sin(t * 1.1) * 0.16;
      continue;
    }

    // 2. Waypoint Route Walking with Periodic Pause (shopping/observing) & Player Greeting
    if (npc.waypoints && npc.waypoints.length >= 2) {
      const pts = npc.waypoints;
      const segDuration = 7.2;
      const total = pts.length * segDuration;
      const u = (((t * npc.walkSpeed * 0.52) % total) + total) % total;
      const idx = Math.floor(u / segDuration);
      const rawFrac = (u - idx * segDuration) / segDuration;
      // Smooth brief pause at each waypoint corner (0..0.14 = resting/looking around)
      const isPaused = rawFrac < 0.14;
      const frac = isPaused ? 0 : (rawFrac - 0.14) / 0.86;

      const a = pts[idx];
      const b = pts[(idx + 1) % pts.length];
      const nx = a[0] + (b[0] - a[0]) * frac;
      const nz = a[1] + (b[1] - a[1]) * frac;
      const distPlayer = Math.hypot(playerPos.x - nx, playerPos.z - nz);
      npc.root.position.set(nx, sampleHeight(nx, nz), nz);

      if (distPlayer < 4.4) {
        npc.currentState = 'greeting';
        npc.root.rotation.y = Math.atan2(playerPos.x - nx, playerPos.z - nz);
        npc.rightArm.rotation.z = -2.1 + Math.sin(t * 6.2) * 0.26;
        npc.rightArm.rotation.x = 0.18;
        npc.leftArm.rotation.x = 0;
        npc.leftLeg.rotation.x = 0;
        npc.rightLeg.rotation.x = 0;
      } else if (isPaused) {
        npc.currentState = npc.role === 'tourist' ? 'shopping' : 'resting';
        npc.root.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.sin(t * 1.8) * 0.35;
        npc.rightArm.rotation.z = -0.1;
        npc.rightArm.rotation.x = Math.sin(t * 2.1) * 0.12;
        npc.leftArm.rotation.x = -Math.sin(t * 2.1) * 0.12;
        npc.leftLeg.rotation.x = 0;
        npc.rightLeg.rotation.x = 0;
      } else {
        npc.currentState = 'walking';
        npc.root.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
        const stride = Math.sin(t * 5.6);
        npc.rightArm.rotation.z = -0.08;
        npc.leftArm.rotation.x = stride * 0.44;
        npc.rightArm.rotation.x = -stride * 0.44;
        npc.leftLeg.rotation.x = -stride * 0.46;
        npc.rightLeg.rotation.x = stride * 0.46;
      }
    } else if (npc.patrolRadius > 0.2) {
      const ang = t * 0.36;
      const nx = npc.baseX + Math.cos(ang) * npc.patrolRadius;
      const nz = npc.baseZ + Math.sin(ang) * npc.patrolRadius;
      const distPlayer = Math.hypot(playerPos.x - nx, playerPos.z - nz);
      npc.root.position.set(nx, sampleHeight(nx, nz), nz);
      if (distPlayer < 4.5) {
        npc.currentState = 'greeting';
        npc.root.rotation.y = Math.atan2(playerPos.x - nx, playerPos.z - nz);
        npc.rightArm.rotation.z = -2.1 + Math.sin(t * 6.0) * 0.25;
        npc.leftLeg.rotation.x = 0;
        npc.rightLeg.rotation.x = 0;
      } else {
        npc.currentState = 'walking';
        npc.root.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
        const stride = Math.sin(t * 4.8);
        npc.rightArm.rotation.z = -0.08;
        npc.leftArm.rotation.x = stride * 0.38;
        npc.rightArm.rotation.x = -stride * 0.38;
        npc.leftLeg.rotation.x = -stride * 0.4;
        npc.rightLeg.rotation.x = stride * 0.4;
      }
    } else if (npc.defaultState === 'sitting') {
      // Seated citizen / café guest
      npc.currentState = 'sitting';
      npc.root.position.set(npc.baseX, sampleHeight(npc.baseX, npc.baseZ) - 0.16, npc.baseZ);
      npc.leftLeg.rotation.x = -1.15;
      npc.rightLeg.rotation.x = -1.15;
      npc.rightArm.rotation.z = -0.15;
      npc.rightArm.rotation.x = -0.4 + Math.sin(t * 1.5) * 0.15;
      npc.leftArm.rotation.x = -0.35;
      npc.root.rotation.y = npc.baseYaw;
    } else {
      // Stationary worker / shopkeeper / guard / sage with proximity reaction
      const dist = Math.hypot(playerPos.x - npc.baseX, playerPos.z - npc.baseZ);
      npc.leftLeg.rotation.x = 0;
      npc.rightLeg.rotation.x = 0;
      if (dist < 6.4) {
        npc.currentState = 'greeting';
        npc.root.rotation.y = Math.atan2(playerPos.x - npc.baseX, playerPos.z - npc.baseZ);
        npc.rightArm.rotation.z = -2.18 + Math.sin(t * 6.4) * 0.28;
        npc.rightArm.rotation.x = 0.22;
      } else {
        npc.currentState = npc.defaultState;
        npc.root.rotation.y = npc.baseYaw + Math.sin(t * 0.72) * 0.18;
        npc.rightArm.rotation.z = -0.12;
        npc.rightArm.rotation.x =
          npc.defaultState === 'working' ? -0.45 + Math.sin(t * 3.4) * 0.25 : Math.sin(t * 1.4) * 0.08;
      }
      npc.leftArm.rotation.x = -Math.sin(t * 1.4) * 0.08;
    }

    npc.head.rotation.y = Math.sin(t * 1.15) * 0.18;
  }
}

// ============================================================================
// AMBIENT FARM ANIMALS, SOARING BIRDS & MYTHICAL CREATURES
// ============================================================================

export interface AnimatedAnimalEntity {
  root: THREE.Group;
  kind: 'sheep' | 'cow' | 'horse' | 'bird' | 'sky-manta';
  baseX: number;
  baseY: number;
  baseZ: number;
  radius: number;
  speed: number;
  phase: number;
  wings?: [THREE.Mesh, THREE.Mesh];
  head?: THREE.Group;
}

export function buildFarmOrWildAnimal(
  kind: AnimatedAnimalEntity['kind'],
  baseX: number,
  baseY: number,
  baseZ: number,
  radius: number,
  phase: number,
  castShadow = true
): AnimatedAnimalEntity {
  const root = new THREE.Group();
  root.position.set(baseX, baseY, baseZ);

  if (kind === 'bird' || kind === 'sky-manta') {
    const isManta = kind === 'sky-manta';
    const bodyMat = isManta
      ? new THREE.MeshStandardMaterial({
          color: '#38BDF8',
          emissive: '#818CF8',
          emissiveIntensity: 0.75,
          roughness: 0.25,
        })
      : new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.6 });
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(isManta ? 0.55 : 0.14, isManta ? 2.4 : 0.62, 6),
      bodyMat
    );
    body.rotation.x = Math.PI / 2;
    root.add(body);

    const wingGeo = new THREE.BoxGeometry(isManta ? 1.85 : 0.52, 0.05, isManta ? 0.95 : 0.22);
    const leftWing = new THREE.Mesh(wingGeo, bodyMat);
    leftWing.position.set(isManta ? -0.95 : -0.28, 0, 0);
    const rightWing = new THREE.Mesh(wingGeo, bodyMat);
    rightWing.position.set(isManta ? 0.95 : 0.28, 0, 0);
    root.add(leftWing, rightWing);

    return {
      root,
      kind,
      baseX,
      baseY,
      baseZ,
      radius,
      speed: isManta ? 0.28 : 0.52,
      phase,
      wings: [leftWing, rightWing],
    };
  }

  // Quadrupeds: Sheep, Cow, Horse
  const coatHex = kind === 'sheep' ? '#F1F5F9' : kind === 'cow' ? '#E2E8F0' : '#8B5A2B';
  const darkHex = kind === 'sheep' ? '#334155' : kind === 'cow' ? '#1E293B' : '#3E2723';
  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: darkHex, roughness: 0.78 });

  const scale = kind === 'sheep' ? 0.72 : kind === 'cow' ? 1.05 : 1.18;
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.38 * scale, 0.72 * scale, 6, 10),
    coatMat
  );
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.78 * scale, 0);
  body.castShadow = castShadow;
  root.add(body);

  if (kind === 'cow') {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 0.52), darkMat);
    patch.position.set(0.05, 0.88, -0.05);
    root.add(patch);
  }

  const legH = 0.68 * scale;
  for (const lx of [-0.2 * scale, 0.2 * scale]) {
    for (const lz of [-0.34 * scale, 0.34 * scale]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, legH, 6), darkMat);
      leg.position.set(lx, legH * 0.5, lz);
      root.add(leg);
    }
  }

  const head = new THREE.Group();
  head.position.set(0, 0.96 * scale, 0.52 * scale);
  const skull = new THREE.Mesh(
    new THREE.BoxGeometry(0.28 * scale, 0.28 * scale, 0.38 * scale),
    kind === 'sheep' ? darkMat : coatMat
  );
  head.add(skull);
  if (kind === 'horse') {
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.32), darkMat);
    mane.position.set(0, 0.16, -0.18);
    head.add(mane);
  }
  root.add(head);

  return {
    root,
    kind,
    baseX,
    baseY,
    baseZ,
    radius,
    speed: kind === 'horse' ? 0.36 : 0.22,
    phase,
    head,
  };
}

export function updateAnimatedAnimals(
  animals: AnimatedAnimalEntity[],
  elapsed: number,
  sampleHeight: (x: number, z: number) => number
): void {
  for (let i = 0; i < animals.length; i++) {
    const a = animals[i];
    const t = elapsed * a.speed + a.phase;
    const x = a.baseX + Math.cos(t) * a.radius;
    const z = a.baseZ + Math.sin(t) * a.radius;

    if (a.kind === 'bird' || a.kind === 'sky-manta') {
      const y = a.baseY + Math.sin(elapsed * 1.4 + a.phase) * (a.kind === 'sky-manta' ? 2.2 : 1.1);
      a.root.position.set(x, y, z);
      a.root.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t));
      if (a.wings) {
        const flap = Math.sin(elapsed * (a.kind === 'sky-manta' ? 2.8 : 7.5) + a.phase) * 0.48;
        a.wings[0].rotation.z = flap;
        a.wings[1].rotation.z = -flap;
      }
    } else {
      a.root.position.set(x, sampleHeight(x, z), z);
      a.root.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t));
      if (a.head) {
        // Gentle grazing nod
        a.head.rotation.x = 0.22 + Math.sin(elapsed * 1.6 + a.phase) * 0.26;
      }
    }
  }
}
