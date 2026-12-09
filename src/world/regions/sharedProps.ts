import * as THREE from 'three';

/**
 * Shared procedural PBR textures, architectural props, animated NPC builders,
 * region travel portals, interactive benches, and sky/weather builders for
 * Zynora World Phase 3 regions. Zero external network fetches (zero 404s).
 */

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function createSeededRandom(seedInit: number): () => number {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// ============================================================================
// PROCEDURAL CANVAS PBR TEXTURES
// ============================================================================

export function createOrganicGroundTexture(
  baseHex: string,
  grainDelta: number,
  repeat: number,
  maxAnisotropy: number,
  seed = 1337
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const c = new THREE.Color(baseHex);
  const r0 = Math.round(c.r * 255);
  const g0 = Math.round(c.g * 255);
  const b0 = Math.round(c.b * 255);
  const rand = createSeededRandom(seed);

  for (let i = 0; i < 3200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const s = 1 + rand() * 3.8;
    const d = Math.round((rand() - 0.5) * 2 * grainDelta);
    const rr = Math.max(0, Math.min(255, r0 + d));
    const gg = Math.max(0, Math.min(255, g0 + d));
    const bb = Math.max(0, Math.min(255, b0 + d));
    ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
    ctx.fillRect(x, y, s, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createBuildingFacadeTexture(
  wallHex: string,
  windowHex: string,
  litWindowHex: string,
  cols: number,
  rows: number,
  maxAnisotropy: number,
  seed = 42
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle architectural spandrel bands
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  const rh = 512 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    ctx.fillRect(0, r * rh, 256, 4);
  }

  const rand = createSeededRandom(seed);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rand() > 0.52;
      ctx.fillStyle = lit ? litWindowHex : windowHex;
      ctx.fillRect(c * cw + 5, r * rh + 7, cw - 10, rh - 14);
      // Sky highlight streak on glass
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(c * cw + 6, r * rh + 8, Math.max(3, (cw - 12) * 0.35), rh - 16);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createRoadAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2B3242';
  ctx.fillRect(0, 0, 256, 256);

  const rand = createSeededRandom(808);
  for (let i = 0; i < 2400; i++) {
    const v = 38 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 12})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  // Crisp edge lines & dashed center lane
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(10, 0, 5, 256);
  ctx.fillRect(241, 0, 5, 256);
  ctx.fillStyle = '#FACC15';
  for (let y = 12; y < 256; y += 52) {
    ctx.fillRect(125, y, 6, 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createStoneBrickTexture(
  baseHex: string,
  mortarHex: string,
  repeat: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);

  const c = new THREE.Color(baseHex);
  const r0 = Math.round(c.r * 255);
  const g0 = Math.round(c.g * 255);
  const b0 = Math.round(c.b * 255);
  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const off = (r % 2) * (cw * 0.5);
      const x = (col * cw + off) % 256;
      const y = r * rh;
      const delta = ((r * 19 + col * 37) % 24) - 12;
      ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r0 + delta))},${Math.max(
        0,
        Math.min(255, g0 + delta)
      )},${Math.max(0, Math.min(255, b0 + delta))})`;
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createPlankTexture(
  woodHex: string,
  repeat: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const c = new THREE.Color(woodHex);
  const r0 = Math.round(c.r * 255);
  const g0 = Math.round(c.g * 255);
  const b0 = Math.round(c.b * 255);

  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const d = (i % 2 === 0 ? 10 : -8) + ((i * 7) % 9);
    ctx.fillStyle = `rgb(${Math.min(255, Math.max(0, r0 + d))},${Math.min(
      255,
      Math.max(0, g0 + d)
    )},${Math.min(255, Math.max(0, b0 + d))})`;
    ctx.fillRect(0, y + 1, 256, 30);
    ctx.fillStyle = 'rgba(20,10,4,0.45)';
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

// ============================================================================
// INTERACTIVE PROPS: BENCHES, LAMPPOSTS, SIGNPOSTS, REGION PORTAL GATES
// ============================================================================

export function buildInteractiveBench(
  woodHex = '#8C5B35',
  metalHex = '#2D3748',
  castShadow = true
): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: woodHex, roughness: 0.72 });
  const ironMat = new THREE.MeshStandardMaterial({
    color: metalHex,
    roughness: 0.42,
    metalness: 0.72,
  });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.56), woodMat);
  seat.position.set(0, 0.52, 0);
  seat.castShadow = castShadow;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 0.1), woodMat);
  back.position.set(0, 0.88, -0.24);
  back.rotation.x = -0.16;
  back.castShadow = castShadow;
  g.add(back);

  for (const sx of [-0.82, 0.82]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.52), ironMat);
    leg.position.set(sx, 0.26, 0);
    leg.castShadow = castShadow;
    g.add(leg);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.5), ironMat);
    arm.position.set(sx, 0.64, 0);
    g.add(arm);
  }
  return g;
}

export function buildSignpost(accentHex = '#22D3EE', castShadow = true): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: '#6E4A2E', roughness: 0.82 });
  const boardMat = new THREE.MeshStandardMaterial({ color: '#D7C19A', roughness: 0.74 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.35, 8), postMat);
  post.position.y = 1.175;
  post.castShadow = castShadow;
  g.add(post);

  const board = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.1), boardMat);
  board.position.set(0, 1.92, 0.08);
  board.castShadow = castShadow;
  g.add(board);

  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), trimMat);
  gem.position.set(0, 2.52, 0);
  g.add(gem);
  return g;
}

export function buildStreetLamp(
  height = 4.6,
  poleHex = '#263042',
  bulbHex = '#FFE7A3',
  castShadow = true
): { group: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: poleHex,
    roughness: 0.42,
    metalness: 0.76,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: bulbHex,
    emissive: bulbHex,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 8), poleMat);
  base.position.y = 0.25;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, height, 8), poleMat);
  pole.position.y = height * 0.5;
  pole.castShadow = castShadow;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.09), poleMat);
  arm.position.set(0.42, height - 0.1, 0);
  g.add(arm);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bulbMat);
  lantern.position.set(0.82, height - 0.28, 0);
  g.add(lantern);

  return { group: g, bulbMat };
}

export function buildRegionPortalGate(
  accentHex: string,
  stoneHex = '#46526A',
  castShadow = true
): { group: THREE.Group; portalRing: THREE.Mesh; portalCore: THREE.Mesh } {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: stoneHex, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.5,
  });

  for (const sx of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 5.2, 1.05), stoneMat);
    pillar.position.set(sx, 2.6, 0);
    pillar.castShadow = castShadow;
    pillar.receiveShadow = true;
    g.add(pillar);

    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 1.12), trimMat);
    rune.position.set(sx, 2.6, 0);
    g.add(rune);
  }

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.9, 1.25), stoneMat);
  lintel.position.set(0, 5.4, 0);
  lintel.castShadow = castShadow;
  g.add(lintel);

  const portalRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.12, 12, 28), trimMat);
  portalRing.position.set(0, 2.65, 0);
  g.add(portalRing);

  const coreMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.32,
    roughness: 0.15,
    side: THREE.DoubleSide,
  });
  const portalCore = new THREE.Mesh(new THREE.CircleGeometry(1.62, 24), coreMat);
  portalCore.position.set(0, 2.65, 0);
  g.add(portalCore);

  return { group: g, portalRing, portalCore };
}

// ============================================================================
// ANIMATED WORLD NPC CITIZEN / VILLAGER BUILDER
// ============================================================================

export interface AnimatedWorldNpc {
  root: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  head: THREE.Group;
  baseX: number;
  baseZ: number;
  baseYaw: number;
  patrolRadius: number;
  waypoints?: [number, number][];
  nightSpot?: [number, number];
  walkSpeed?: number;
  phase: number;
}

export function buildWorldNpc(options: {
  skinHex: string;
  outfitHex: string;
  pantsHex: string;
  hairHex: string;
  hatHex?: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  yaw?: number;
  patrolRadius?: number;
  waypoints?: [number, number][];
  nightSpot?: [number, number];
  walkSpeed?: number;
  phase?: number;
  castShadow?: boolean;
}): AnimatedWorldNpc {
  const castShadow = options.castShadow ?? true;
  const root = new THREE.Group();
  root.position.set(options.baseX, options.baseY, options.baseZ);
  root.rotation.y = options.yaw ?? 0;

  const skinMat = new THREE.MeshStandardMaterial({ color: options.skinHex, roughness: 0.65 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: options.outfitHex, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: options.pantsHex, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: options.hairHex, roughness: 0.65 });

  // Legs
  for (const sx of [-0.13, 0.13]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.48, 6, 8), pantsMat);
    leg.position.set(sx, 0.36, 0);
    leg.castShadow = castShadow;
    root.add(leg);
  }

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.44, 6, 10), outfitMat);
  torso.position.y = 1.02;
  torso.castShadow = castShadow;
  root.add(torso);

  // Arms
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.38, 6, 8), outfitMat);
  leftArm.position.set(-0.31, 1.04, 0);
  leftArm.castShadow = castShadow;
  root.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.38, 6, 8), outfitMat);
  rightArm.position.set(0.31, 1.04, 0);
  rightArm.castShadow = castShadow;
  root.add(rightArm);

  // Head + Eyes + Hair/Hat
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

  if (options.hatHex) {
    const hatMat = new THREE.MeshStandardMaterial({ color: options.hatHex, roughness: 0.65 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 14), hatMat);
    brim.position.y = 0.16;
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.18, 12), hatMat);
    crown.position.y = 0.26;
    head.add(crown);
  }

  root.add(head);

  return {
    root,
    leftArm,
    rightArm,
    head,
    baseX: options.baseX,
    baseZ: options.baseZ,
    baseYaw: options.yaw ?? 0,
    patrolRadius: options.patrolRadius ?? 0,
    waypoints: options.waypoints,
    nightSpot: options.nightSpot,
    walkSpeed: options.walkSpeed ?? 1.85,
    phase: options.phase ?? 0,
  };
}

export function updateWorldNpcList(
  npcs: AnimatedWorldNpc[],
  elapsed: number,
  sampleHeight: (x: number, z: number) => number,
  playerPos: THREE.Vector3,
  isNight = false
): void {
  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const t = elapsed + npc.phase;

    // Day/Night Schedule: if nightSpot is set and it's night, citizen gathers near warm lit venues
    if (isNight && npc.nightSpot) {
      const [nx, nz] = npc.nightSpot;
      const distPlayer = Math.hypot(playerPos.x - nx, playerPos.z - nz);
      npc.root.position.set(nx, sampleHeight(nx, nz), nz);
      if (distPlayer < 6.0) {
        npc.root.rotation.y = Math.atan2(playerPos.x - nx, playerPos.z - nz);
        npc.rightArm.rotation.z = -2.2 + Math.sin(t * 6.5) * 0.28;
        npc.rightArm.rotation.x = 0.2;
      } else {
        npc.root.rotation.y = npc.baseYaw + Math.sin(t * 0.6) * 0.25;
        npc.rightArm.rotation.z = -0.12;
        npc.rightArm.rotation.x = Math.sin(t * 1.4) * 0.08;
      }
      npc.leftArm.rotation.x = -Math.sin(t * 1.4) * 0.08;
      npc.head.rotation.y = Math.sin(t * 1.1) * 0.16;
      continue;
    }

    // Waypoint sidewalk / village path routine
    if (npc.waypoints && npc.waypoints.length >= 2) {
      const pts = npc.waypoints;
      const segDuration = 7.5;
      const total = pts.length * segDuration;
      const u = ((t * (npc.walkSpeed ?? 1.85) * 0.55) % total + total) % total;
      const idx = Math.floor(u / segDuration);
      const frac = (u - idx * segDuration) / segDuration;
      const a = pts[idx];
      const b = pts[(idx + 1) % pts.length];
      const nx = a[0] + (b[0] - a[0]) * frac;
      const nz = a[1] + (b[1] - a[1]) * frac;
      const distPlayer = Math.hypot(playerPos.x - nx, playerPos.z - nz);
      npc.root.position.set(nx, sampleHeight(nx, nz), nz);
      if (distPlayer < 4.2) {
        // Politely turn toward player & wave briefly
        npc.root.rotation.y = Math.atan2(playerPos.x - nx, playerPos.z - nz);
        npc.rightArm.rotation.z = -2.1 + Math.sin(t * 6.0) * 0.25;
        npc.leftArm.rotation.x = 0;
      } else {
        npc.root.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
        npc.rightArm.rotation.z = -0.08;
        npc.leftArm.rotation.x = Math.sin(t * 4.8) * 0.42;
        npc.rightArm.rotation.x = -Math.sin(t * 4.8) * 0.42;
      }
    } else if (npc.patrolRadius > 0.2) {
      const ang = t * 0.38;
      const nx = npc.baseX + Math.cos(ang) * npc.patrolRadius;
      const nz = npc.baseZ + Math.sin(ang) * npc.patrolRadius;
      npc.root.position.set(nx, sampleHeight(nx, nz), nz);
      npc.root.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
      npc.leftArm.rotation.x = Math.sin(t * 4.2) * 0.35;
      npc.rightArm.rotation.x = -Math.sin(t * 4.2) * 0.35;
    } else {
      // Friendly idle & wave when player approaches
      const dist = Math.hypot(playerPos.x - npc.baseX, playerPos.z - npc.baseZ);
      if (dist < 6.5) {
        npc.root.rotation.y = Math.atan2(playerPos.x - npc.baseX, playerPos.z - npc.baseZ);
        npc.rightArm.rotation.z = -2.2 + Math.sin(t * 6.5) * 0.3;
        npc.rightArm.rotation.x = 0.2;
      } else {
        npc.root.rotation.y = npc.baseYaw + Math.sin(t * 0.7) * 0.18;
        npc.rightArm.rotation.z = -0.12;
        npc.rightArm.rotation.x = Math.sin(t * 1.4) * 0.08;
      }
      npc.leftArm.rotation.x = -Math.sin(t * 1.4) * 0.08;
    }
    npc.head.rotation.y = Math.sin(t * 1.1) * 0.16;
  }
}

// ============================================================================
// RESOURCE NODES, TREASURE CHESTS, BILLBOARDS & WOODLAND WILDLIFE
// ============================================================================

export function buildResourceNodeMesh(
  kind: 'wood' | 'stone' | 'crystal' | 'wheat' | 'metal',
  castShadow = true
): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'wood') {
    const logMat = new THREE.MeshStandardMaterial({ color: '#784E2D', roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.85, 10), logMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.24 + (i === 2 ? 0.38 : 0), i === 2 ? 0 : (i - 0.5) * 0.52);
      log.castShadow = castShadow;
      g.add(log);
    }
  } else if (kind === 'stone') {
    const rockMat = new THREE.MeshStandardMaterial({ color: '#7E8899', roughness: 0.86 });
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), rockMat);
    main.position.y = 0.65;
    main.scale.set(1.2, 0.85, 1.0);
    main.castShadow = castShadow;
    g.add(main);
    const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), rockMat);
    sub.position.set(0.75, 0.35, 0.35);
    g.add(sub);
  } else if (kind === 'metal') {
    const crateMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.34,
      metalness: 0.78,
    });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.2), crateMat);
    crate.position.y = 0.5;
    crate.castShadow = castShadow;
    g.add(crate);
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(1.46, 0.14, 1.26),
      new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.4 })
    );
    strap.position.y = 0.75;
    g.add(strap);
  } else if (kind === 'wheat') {
    const wheatMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.78 });
    const tieMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.8 });
    for (const ox of [-0.45, 0.45]) {
      const sheaf = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.26, 1.25, 9), wheatMat);
      sheaf.position.set(ox, 0.62, 0);
      sheaf.castShadow = castShadow;
      g.add(sheaf);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.12, 9), tieMat);
      band.position.set(ox, 0.55, 0);
      g.add(band);
    }
  } else {
    const crysMat = new THREE.MeshPhysicalMaterial({
      color: '#A855F7',
      emissive: '#7C3AED',
      emissiveIntensity: 0.85,
      roughness: 0.15,
      clearcoat: 0.9,
    });
    for (let i = 0; i < 4; i++) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.2 + i * 0.22, 6), crysMat);
      shard.position.set((i - 1.5) * 0.28, 0.65, ((i % 2) - 0.5) * 0.25);
      shard.rotation.z = (i - 1.5) * 0.24;
      g.add(shard);
    }
  }

  // Subtle floating diamond harvest marker
  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshStandardMaterial({
      color: '#22D3EE',
      emissive: '#22D3EE',
      emissiveIntensity: 0.85,
    })
  );
  marker.position.y = 1.85;
  g.add(marker);
  return g;
}

export function buildTreasureChestMesh(accentHex = '#F59E0B', castShadow = true): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#7C4A22', roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.85,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.68, 0.82), woodMat);
  base.position.y = 0.34;
  base.castShadow = castShadow;
  g.add(base);
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.41, 1.25, 10, 1, false, 0, Math.PI),
    woodMat
  );
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.68;
  g.add(lid);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.14), goldMat);
  lock.position.set(0, 0.62, 0.42);
  g.add(lock);
  for (const bx of [-0.45, 0.45]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.86), goldMat);
    band.position.set(bx, 0.36, 0);
    g.add(band);
  }
  return g;
}

export function buildBillboardMesh(
  headline: string,
  subline: string,
  accentHex: string,
  width = 8.4,
  height = 3.8
): THREE.Group {
  const g = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#0B1228');
  grad.addColorStop(1, '#182852');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZYNORA METROPOLIS', 256, 68);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(headline, 256, 138);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 26px sans-serif';
  ctx.fillText(subline, 256, 195);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const boardMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: '#FFFFFF',
    emissiveMap: tex,
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.45,
    metalness: 0.65,
  });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 6.2, 8), frameMat);
  post.position.y = 3.1;
  g.add(post);

  const backing = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, height + 0.35, 0.42), frameMat);
  backing.position.y = 7.2;
  g.add(backing);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), boardMat);
  face.position.set(0, 7.2, 0.23);
  g.add(face);

  return g;
}

export interface AnimatedWildlifeDeer {
  root: THREE.Group;
  head: THREE.Group;
  baseX: number;
  baseZ: number;
  radius: number;
  phase: number;
}

export function buildWildlifeDeerMesh(
  baseX: number,
  baseY: number,
  baseZ: number,
  radius: number,
  phase: number,
  castShadow = true
): AnimatedWildlifeDeer {
  const root = new THREE.Group();
  root.position.set(baseX, baseY, baseZ);

  const coatMat = new THREE.MeshStandardMaterial({ color: '#9C6B43', roughness: 0.82 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: '#D6C4A3', roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.78, 6, 10), coatMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.92, 0);
  body.castShadow = castShadow;
  root.add(body);

  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.85, 6), coatMat);
      leg.position.set(lx, 0.42, lz);
      root.add(leg);
    }
  }

  const head = new THREE.Group();
  head.position.set(0, 1.32, 0.56);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.42, 8), coatMat);
  neck.rotation.x = 0.35;
  neck.position.set(0, -0.1, -0.1);
  head.add(neck);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.36), coatMat);
  snout.position.set(0, 0.08, 0.1);
  head.add(snout);
  for (const ax of [-0.1, 0.1]) {
    const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.36, 5), antlerMat);
    antler.position.set(ax, 0.28, -0.02);
    antler.rotation.z = ax > 0 ? -0.35 : 0.35;
    head.add(antler);
  }
  root.add(head);

  return { root, head, baseX, baseZ, radius, phase };
}

// ============================================================================
// PROCEDURAL SKY DOME + TWINKLING NIGHT STARS + WEATHER PARTICLES
// ============================================================================

export interface CelestialSkyInput {
  sunDir: [number, number, number];
  moonDir: [number, number, number];
  moonPhaseIndex: number; // 0..7
  starOpacity: number; // 0..1
  auroraIntensity: number; // 0..1 (polar/mountain/fantasy/winter nights)
}

export interface DynamicAtmosphereSystem {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    skyHex: string,
    horizonHex: string,
    isNight: boolean,
    weather: 'sunny' | 'cloudy' | 'rainy' | 'stormy' | 'foggy' | 'windy' | 'snowy',
    particleTint?: string,
    celestial?: CelestialSkyInput
  ) => void;
  dispose: () => void;
}

export function createDynamicAtmosphereSystem(isSoftwareGl: boolean): DynamicAtmosphereSystem {
  const group = new THREE.Group();

  // Gradient Sky Dome
  const skyUniforms = {
    uTopColor: { value: new THREE.Color('#5CA8E6') },
    uHorizonColor: { value: new THREE.Color('#C4E2F8') },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(vWorldPos.y * 1.25 + 0.12, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.65));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 14), skyMat);
  group.add(skyDome);

  // Night Stars & Constellations Field
  const starCount = isSoftwareGl ? 220 : 520;
  const starPos = new Float32Array(starCount * 3);
  const rand = createSeededRandom(9901);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = rand() * Math.PI * 0.45;
    const r = 242;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 15;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: '#E0F2FE',
    size: 1.85,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // Periodic Shooting Star Streak across Clear Night Skies
  const shootingStarMat = new THREE.MeshBasicMaterial({
    color: '#FEF9C3',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const shootingStar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.02, 18, 5), shootingStarMat);
  shootingStar.rotation.z = Math.PI * 0.34;
  group.add(shootingStar);

  // Northern Lights (Aurora Borealis) Animated Curtain Ribbon
  const auroraUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: auroraUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(uv.x * 9.0 + uTime * 0.65) * 10.0;
        p.y += cos(uv.x * 5.0 - uTime * 0.45) * 4.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;
      void main() {
        float wave = 0.5 + 0.5 * sin(vUv.x * 16.0 + uTime * 0.9 + sin(vUv.x * 5.0) * 2.0);
        float verticalFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        vec3 emerald = vec3(0.15, 0.92, 0.62);
        vec3 cyan = vec3(0.14, 0.82, 0.95);
        vec3 violet = vec3(0.62, 0.34, 0.96);
        vec3 col = mix(emerald, cyan, wave);
        col = mix(col, violet, smoothstep(0.42, 0.92, vUv.y));
        float alpha = verticalFade * edgeFade * (0.35 + 0.65 * wave) * uIntensity * 0.68;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const auroraGeo = new THREE.PlaneGeometry(240, 48, 28, 6);
  const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
  auroraMesh.position.set(0, 118, -165);
  group.add(auroraMesh);

  // Orbital Sun Orb + Warm Corona Glow
  const sunGroup = new THREE.Group();
  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(9.5, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#FFF4C4', fog: false })
  );
  const sunCorona = new THREE.Mesh(
    new THREE.SphereGeometry(16.5, 14, 10),
    new THREE.MeshBasicMaterial({
      color: '#FDE68A',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      fog: false,
    })
  );
  sunGroup.add(sunOrb, sunCorona);
  sunGroup.position.set(110, 130, 80);
  group.add(sunGroup);

  // Dedicated Moon Orb with Dynamic Moon Phase Shader (New -> Full -> Waning)
  const moonUniforms = {
    uPhaseAngle: { value: Math.PI }, // PI = Full Moon
  };
  const moonMat = new THREE.ShaderMaterial({
    uniforms: moonUniforms,
    fog: false,
    vertexShader: `
      varying vec3 vNorm;
      void main() {
        vNorm = normalize(normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uPhaseAngle;
      varying vec3 vNorm;
      void main() {
        vec3 lightDir = normalize(vec3(sin(uPhaseAngle), 0.12, -cos(uPhaseAngle)));
        float lit = smoothstep(-0.08, 0.16, dot(vNorm, lightDir));
        vec3 darkSide = vec3(0.08, 0.12, 0.22);
        vec3 brightSide = vec3(0.88, 0.94, 1.0);
        gl_FragColor = vec4(mix(darkSide, brightSide, lit), 1.0);
      }
    `,
  });
  const moonOrb = new THREE.Mesh(new THREE.SphereGeometry(7.8, 16, 12), moonMat);
  moonOrb.position.set(-105, 118, -75);
  group.add(moonOrb);

  // Weather Particles (Rain / Storm / Snow / Wind Streaks / Ambient Fireflies)
  const dropCount = isSoftwareGl ? 260 : 680;
  const dropPositions = new Float32Array(dropCount * 3);
  for (let i = 0; i < dropCount; i++) {
    dropPositions[i * 3] = (rand() - 0.5) * 76;
    dropPositions[i * 3 + 1] = rand() * 34;
    dropPositions[i * 3 + 2] = (rand() - 0.5) * 76;
  }
  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPositions, 3));
  const dropMat = new THREE.PointsMaterial({
    color: '#BAE6FD',
    size: 0.24,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const weatherPoints = new THREE.Points(dropGeo, dropMat);
  group.add(weatherPoints);

  // Storm Lightning Bolt Flash Light
  const lightningLight = new THREE.DirectionalLight('#E0F2FE', 0);
  lightningLight.position.set(40, 120, -30);
  group.add(lightningLight);

  // Soft Drifting Sky Clouds
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.95,
    transparent: true,
    opacity: 0.72,
  });
  const clouds: { mesh: THREE.Group; speed: number; radius: number; angle: number; y: number }[] = [];
  const cloudTotal = isSoftwareGl ? 7 : 12;
  for (let i = 0; i < cloudTotal; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(5 + (p % 2) * 2.5, 10, 8),
        cloudMat
      );
      puff.scale.set(1.5, 0.55, 1.1);
      puff.position.set((p - 1) * 5.2, (p % 2) * 1.2, (p % 3) * 1.4);
      cg.add(puff);
    }
    const angle = (i / cloudTotal) * Math.PI * 2;
    const radius = 58 + (i % 4) * 24;
    const y = 44 + (i % 3) * 9;
    cg.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    cloudGroup.add(cg);
    clouds.push({ mesh: cg, speed: 0.012 + (i % 3) * 0.005, radius, angle, y });
  }
  group.add(cloudGroup);

  const _lightningTint = new THREE.Color('#E0F2FE');

  return {
    group,
    update(dt, elapsed, playerPos, skyHex, horizonHex, isNight, weather, particleTint, celestial) {
      skyDome.position.set(playerPos.x, 0, playerPos.z);
      stars.position.set(playerPos.x, 0, playerPos.z);
      skyUniforms.uTopColor.value.set(skyHex);
      skyUniforms.uHorizonColor.value.set(horizonHex);

      const overcast =
        weather === 'cloudy' || weather === 'rainy' || weather === 'stormy' || weather === 'snowy';
      const baseStarVis = celestial ? celestial.starOpacity : isNight ? 1 : 0;
      starMat.opacity = baseStarVis * (overcast ? 0.18 : 0.92);
      stars.rotation.y = elapsed * 0.004;

      // Continuous Orbital Sun & Moon positioning
      const skyR = 205;
      const clearSky = weather !== 'rainy' && weather !== 'stormy' && weather !== 'foggy';
      if (celestial) {
        const [sx, sy, sz] = celestial.sunDir;
        sunGroup.position.set(playerPos.x + sx * skyR, sy * skyR, playerPos.z + sz * skyR);
        sunGroup.visible = clearSky && sy > -0.08;
        const lowSun = Math.max(0, 1 - Math.abs(sy) * 3.5);
        (sunOrb.material as THREE.MeshBasicMaterial).color.set(lowSun > 0.35 ? '#FDBA74' : '#FFF4C4');

        const [mx, my, mz] = celestial.moonDir;
        moonOrb.position.set(playerPos.x + mx * skyR, my * skyR, playerPos.z + mz * skyR);
        moonOrb.visible = weather !== 'stormy' && weather !== 'foggy' && my > -0.05;
        moonUniforms.uPhaseAngle.value = (celestial.moonPhaseIndex / 8) * Math.PI * 2;
      } else {
        sunGroup.visible = clearSky && !isNight;
        sunGroup.position.set(playerPos.x + 105, 132, playerPos.z + 75);
        moonOrb.visible = clearSky && isNight;
        moonOrb.position.set(playerPos.x - 95, 118, playerPos.z - 70);
      }

      // Northern Lights Aurora Borealis
      auroraUniforms.uTime.value = elapsed;
      const targetAurora =
        celestial && !overcast ? celestial.auroraIntensity * baseStarVis : 0;
      auroraUniforms.uIntensity.value = THREE.MathUtils.damp(
        auroraUniforms.uIntensity.value,
        targetAurora,
        1.8,
        dt
      );
      auroraMesh.visible = auroraUniforms.uIntensity.value > 0.02;
      auroraMesh.position.set(playerPos.x, 118, playerPos.z - 165);

      // Periodic Shooting Star across Clear Night Skies
      const shootCycle = elapsed % 14;
      if (baseStarVis > 0.55 && !overcast && shootCycle < 0.95) {
        const st = shootCycle / 0.95;
        shootingStar.visible = true;
        shootingStar.position.set(
          playerPos.x - 90 + st * 145,
          165 - st * 48,
          playerPos.z - 130 + st * 35
        );
        shootingStarMat.opacity = Math.sin(st * Math.PI) * 0.88;
      } else {
        shootingStar.visible = false;
      }

      // Dramatic periodic lightning flash during Storm weather
      if (weather === 'stormy') {
        const pulse = Math.sin(elapsed * 1.9) * Math.sin(elapsed * 7.3);
        const flash = pulse > 0.94 ? 3.4 : 0;
        lightningLight.intensity += (flash - lightningLight.intensity) * Math.min(1, dt * 18);
        if (flash > 0) {
          skyUniforms.uHorizonColor.value.lerp(_lightningTint, 0.45);
        }
      } else {
        lightningLight.intensity = 0;
      }

      // Clouds tint & speed respond to weather & wind
      cloudMat.color.set(
        weather === 'stormy'
          ? '#334155'
          : isNight
            ? '#334155'
            : weather === 'rainy'
              ? '#64748B'
              : weather === 'cloudy' || weather === 'snowy'
                ? '#CBD5E1'
                : '#FFFFFF'
      );
      cloudMat.opacity =
        weather === 'stormy'
          ? 0.95
          : weather === 'cloudy' || weather === 'rainy' || weather === 'snowy'
            ? 0.88
            : weather === 'foggy'
              ? 0.55
              : 0.68;

      const windMul = weather === 'windy' ? 4.4 : weather === 'stormy' ? 3.2 : 1.0;
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        c.angle += c.speed * windMul * dt;
        c.mesh.position.set(
          playerPos.x + Math.cos(c.angle) * c.radius,
          c.y,
          playerPos.z + Math.sin(c.angle) * c.radius
        );
      }

      // Weather particles centered smoothly around player
      weatherPoints.position.set(playerPos.x, playerPos.y, playerPos.z);
      const posAttr = dropGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;

      if (weather === 'rainy' || weather === 'stormy') {
        const isStorm = weather === 'stormy';
        dropMat.color.set(isStorm ? '#E0F2FE' : '#BAE6FD');
        dropMat.size = isStorm ? 0.34 : 0.28;
        dropMat.opacity = isStorm ? 0.86 : 0.72;
        const fallSpeed = isStorm ? 36 : 26;
        const slant = isStorm ? 7.5 : 2.4;
        for (let i = 0; i < dropCount; i++) {
          arr[i * 3 + 1] -= fallSpeed * dt;
          arr[i * 3] -= slant * dt;
          if (arr[i * 3 + 1] < -2) {
            arr[i * 3 + 1] = 28 + (i % 7);
            arr[i * 3] = ((i * 37) % 76) - 38;
          }
        }
        posAttr.needsUpdate = true;
      } else if (weather === 'snowy') {
        dropMat.color.set('#F8FAFC');
        dropMat.size = 0.42;
        dropMat.opacity = 0.88;
        for (let i = 0; i < dropCount; i++) {
          arr[i * 3 + 1] -= (3.2 + (i % 4) * 0.45) * dt;
          arr[i * 3] += Math.sin(elapsed * 1.4 + i) * 1.3 * dt;
          arr[i * 3 + 2] += Math.cos(elapsed * 1.1 + i * 0.7) * 0.9 * dt;
          if (arr[i * 3 + 1] < -1.5) {
            arr[i * 3 + 1] = 26 + (i % 8);
            arr[i * 3] = ((i * 37) % 76) - 38;
          }
        }
        posAttr.needsUpdate = true;
      } else if (weather === 'windy') {
        dropMat.color.set(particleTint || '#D9F99D');
        dropMat.size = 0.32;
        dropMat.opacity = 0.62;
        for (let i = 0; i < dropCount; i++) {
          arr[i * 3] += (16 + (i % 5) * 2.2) * dt;
          arr[i * 3 + 1] += Math.sin(elapsed * 3.5 + i) * 1.6 * dt;
          if (arr[i * 3] > 38) {
            arr[i * 3] = -38;
            arr[i * 3 + 1] = 1.2 + (i % 18);
          }
        }
        posAttr.needsUpdate = true;
      } else if (weather === 'foggy') {
        dropMat.color.set('#E2E8F0');
        dropMat.size = 0.9;
        dropMat.opacity = 0.24;
        for (let i = 0; i < dropCount; i++) {
          arr[i * 3] += Math.sin(elapsed * 0.4 + i) * 0.6 * dt;
          arr[i * 3 + 1] = 1.5 + ((i * 13) % 14) + Math.sin(elapsed * 0.5 + i) * 0.4;
        }
        posAttr.needsUpdate = true;
      } else {
        // Gentle floating sunlight dust / night fireflies / autumn petals
        dropMat.color.set(particleTint || (isNight ? '#FDE047' : '#FFFBEB'));
        dropMat.size = isNight ? 0.38 : 0.22;
        dropMat.opacity = isNight ? 0.82 : 0.42;
        for (let i = 0; i < dropCount; i++) {
          arr[i * 3 + 1] += Math.sin(elapsed * 1.1 + i * 0.7) * 0.45 * dt;
          arr[i * 3] += Math.cos(elapsed * 0.6 + i * 0.5) * 0.35 * dt;
          if (arr[i * 3 + 1] > 22) arr[i * 3 + 1] = 1.5;
          if (arr[i * 3 + 1] < 0.8) arr[i * 3 + 1] = 12;
        }
        posAttr.needsUpdate = true;
      }
    },
    dispose() {
      skyDome.geometry.dispose();
      skyMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      shootingStar.geometry.dispose();
      shootingStarMat.dispose();
      auroraGeo.dispose();
      auroraMat.dispose();
      sunOrb.geometry.dispose();
      (sunOrb.material as THREE.Material).dispose();
      sunCorona.geometry.dispose();
      (sunCorona.material as THREE.Material).dispose();
      moonOrb.geometry.dispose();
      moonMat.dispose();
      dropGeo.dispose();
      dropMat.dispose();
      cloudGroup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      cloudMat.dispose();
    },
  };
}
