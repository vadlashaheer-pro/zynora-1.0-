import type { WorldPlacedItem } from '../../types/world';
import { WORLD_CATALOG_MAP } from '../../data/worldPresets';

export interface CircleCollider {
  kind: 'circle';
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface BoxCollider {
  kind: 'box';
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type WorldCollider = CircleCollider | BoxCollider;

export const WORLD_BOUNDARY = 15.8;
export const PET_COLLISION_RADIUS = 0.56;

// Modern House footprint: centered at (-1.5, -8.0), width 9.6 (x: -6.3..3.3), depth 6.6 (z: -11.3..-4.7)
// Front door opening centered at x = -1.5, width 2.2 (x: -2.6..-0.4), z = -4.7
export const HOUSE_BOUNDS = {
  centerX: -1.5,
  centerZ: -8.0,
  minX: -6.3,
  maxX: 3.3,
  minZ: -11.3,
  maxZ: -4.7,
  doorCenterX: -1.5,
  doorHalfWidth: 1.12,
  floorY: 0.24,
  patioMinX: -6.8,
  patioMaxX: 3.8,
  patioMinZ: -4.7,
  patioMaxZ: -1.8,
};

// Pond & Fountain center
export const FOUNTAIN_CENTER = { x: 8.4, z: -1.4, radius: 2.85 };

// Perimeter landmark tree trunks (collidable)
export const STATIC_TREE_POSITIONS: { x: number; z: number; scale: number; variant: 'pine' | 'blossom' | 'canopy' }[] = [
  { x: -13.2, z: -11.5, scale: 1.2, variant: 'pine' },
  { x: -11.0, z: -6.8, scale: 1.0, variant: 'blossom' },
  { x: -12.6, z: 0.5, scale: 1.15, variant: 'canopy' },
  { x: -12.0, z: 7.4, scale: 1.05, variant: 'blossom' },
  { x: -9.8, z: 12.2, scale: 1.25, variant: 'pine' },
  { x: -3.6, z: 13.4, scale: 1.1, variant: 'canopy' },
  { x: 3.2, z: 13.5, scale: 1.05, variant: 'blossom' },
  { x: 11.4, z: 11.8, scale: 1.2, variant: 'pine' },
  { x: 13.6, z: 5.0, scale: 1.15, variant: 'canopy' },
  { x: 13.2, z: -6.4, scale: 1.1, variant: 'blossom' },
  { x: 10.6, z: -12.2, scale: 1.25, variant: 'pine' },
  { x: 4.8, z: -13.0, scale: 1.05, variant: 'canopy' },
  { x: -8.2, z: -13.4, scale: 1.15, variant: 'pine' },
];

export function buildWorldColliders(
  doorOpen: boolean,
  placedItems: WorldPlacedItem[],
  excludeItemId?: string
): WorldCollider[] {
  const colliders: WorldCollider[] = [];

  // House walls (solid concrete/glass walls, with dynamic front doorway)
  const wallT = 0.28;
  // Back wall
  colliders.push({
    kind: 'box',
    id: 'house-back',
    minX: HOUSE_BOUNDS.minX - wallT,
    maxX: HOUSE_BOUNDS.maxX + wallT,
    minZ: HOUSE_BOUNDS.minZ - wallT,
    maxZ: HOUSE_BOUNDS.minZ + wallT,
  });
  // Left wall
  colliders.push({
    kind: 'box',
    id: 'house-left',
    minX: HOUSE_BOUNDS.minX - wallT,
    maxX: HOUSE_BOUNDS.minX + wallT,
    minZ: HOUSE_BOUNDS.minZ,
    maxZ: HOUSE_BOUNDS.maxZ,
  });
  // Right wall
  colliders.push({
    kind: 'box',
    id: 'house-right',
    minX: HOUSE_BOUNDS.maxX - wallT,
    maxX: HOUSE_BOUNDS.maxX + wallT,
    minZ: HOUSE_BOUNDS.minZ,
    maxZ: HOUSE_BOUNDS.maxZ,
  });
  // Front wall left of doorway
  colliders.push({
    kind: 'box',
    id: 'house-front-left',
    minX: HOUSE_BOUNDS.minX,
    maxX: HOUSE_BOUNDS.doorCenterX - HOUSE_BOUNDS.doorHalfWidth,
    minZ: HOUSE_BOUNDS.maxZ - wallT,
    maxZ: HOUSE_BOUNDS.maxZ + wallT,
  });
  // Front wall right of doorway
  colliders.push({
    kind: 'box',
    id: 'house-front-right',
    minX: HOUSE_BOUNDS.doorCenterX + HOUSE_BOUNDS.doorHalfWidth,
    maxX: HOUSE_BOUNDS.maxX,
    minZ: HOUSE_BOUNDS.maxZ - wallT,
    maxZ: HOUSE_BOUNDS.maxZ + wallT,
  });
  // Closed door blocker
  if (!doorOpen) {
    colliders.push({
      kind: 'box',
      id: 'house-door-closed',
      minX: HOUSE_BOUNDS.doorCenterX - HOUSE_BOUNDS.doorHalfWidth,
      maxX: HOUSE_BOUNDS.doorCenterX + HOUSE_BOUNDS.doorHalfWidth,
      minZ: HOUSE_BOUNDS.maxZ - wallT,
      maxZ: HOUSE_BOUNDS.maxZ + wallT,
    });
  }

  // Interior sofa collider inside house
  colliders.push({
    kind: 'box',
    id: 'house-interior-sofa',
    minX: -5.4,
    maxX: -2.6,
    minZ: -10.4,
    maxZ: -9.1,
  });
  // Interior holographic media console
  colliders.push({
    kind: 'box',
    id: 'house-interior-console',
    minX: 0.9,
    maxX: 2.7,
    minZ: -10.5,
    maxZ: -9.3,
  });

  // Pond & Fountain basin
  colliders.push({
    kind: 'circle',
    id: 'pond-fountain',
    x: FOUNTAIN_CENTER.x,
    z: FOUNTAIN_CENTER.z,
    radius: FOUNTAIN_CENTER.radius,
  });

  // Playground wooden ramp deck supports (keep open path over center)
  colliders.push({
    kind: 'circle',
    id: 'tree-trunk-playground-post',
    x: 9.6,
    z: 8.6,
    radius: 0.45,
  });

  // Tree trunks
  STATIC_TREE_POSITIONS.forEach((tree, idx) => {
    colliders.push({
      kind: 'circle',
      id: `tree-${idx}`,
      x: tree.x,
      z: tree.z,
      radius: 0.55 * tree.scale,
    });
  });

  // Placed furniture & decorations (pet beds & balls allow closer approach)
  for (const item of placedItems) {
    if (item.id === excludeItemId) continue;
    const cat = WORLD_CATALOG_MAP[item.catalogId];
    if (!cat) continue;
    // Bouncy ball is dynamic (nudged rather than hard static wall), pet bed is walkable up to rim
    if (item.catalogId === 'bouncy-ball' || item.catalogId === 'agility-hoop') continue;
    const effectiveR = item.catalogId === 'pet-bed' ? 0.42 : cat.radius * 0.78;
    colliders.push({
      kind: 'circle',
      id: item.id,
      x: item.x,
      z: item.z,
      radius: effectiveR,
    });
  }

  return colliders;
}

/**
 * Resolves 2D circle collisions against all static boxes, circles, and estate boundaries.
 */
export function resolveWorldPosition(
  x: number,
  z: number,
  actorRadius: number,
  colliders: WorldCollider[]
): { x: number; z: number; collided: boolean } {
  let rx = x;
  let rz = z;
  let collided = false;

  // Iterative push-out (2 passes handles corners cleanly)
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.kind === 'circle') {
        const dx = rx - c.x;
        const dz = rz - c.z;
        const minDist = actorRadius + c.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          collided = true;
          if (distSq < 1e-8) {
            rx = c.x - minDist;
          } else {
            const dist = Math.sqrt(distSq);
            const push = minDist - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          }
        }
      } else {
        const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < actorRadius * actorRadius) {
          collided = true;
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = actorRadius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            // Inside box — push out via shortest axis
            const leftPen = Math.abs(rx - c.minX);
            const rightPen = Math.abs(c.maxX - rx);
            const topPen = Math.abs(rz - c.minZ);
            const bottomPen = Math.abs(c.maxZ - rz);
            const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
            if (minPen === leftPen) rx = c.minX - actorRadius;
            else if (minPen === rightPen) rx = c.maxX + actorRadius;
            else if (minPen === topPen) rz = c.minZ - actorRadius;
            else rz = c.maxZ + actorRadius;
          }
        }
      }
    }
  }

  // Clamp inside estate yard boundary
  if (rx < -WORLD_BOUNDARY) {
    rx = -WORLD_BOUNDARY;
    collided = true;
  } else if (rx > WORLD_BOUNDARY) {
    rx = WORLD_BOUNDARY;
    collided = true;
  }
  if (rz < -WORLD_BOUNDARY) {
    rz = -WORLD_BOUNDARY;
    collided = true;
  } else if (rz > WORLD_BOUNDARY) {
    rz = WORLD_BOUNDARY;
    collided = true;
  }

  return { x: rx, z: rz, collided };
}

/**
 * Computes steering direction with lightweight lookahead obstacle avoidance
 * so Aether curves cleanly around the fountain, trees, walls, and furniture.
 */
export function computeAvoidanceVelocity(
  curX: number,
  curZ: number,
  targetX: number,
  targetZ: number,
  colliders: WorldCollider[]
): { dirX: number; dirZ: number; dist: number } {
  const dx = targetX - curX;
  const dz = targetZ - curZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.001) return { dirX: 0, dirZ: 0, dist: 0 };

  let dirX = dx / dist;
  let dirZ = dz / dist;

  // Repulsive feeler against nearby circular/box obstacles
  const lookAhead = Math.min(2.1, dist);
  const probeX = curX + dirX * lookAhead * 0.65;
  const probeZ = curZ + dirZ * lookAhead * 0.65;

  let steerX = 0;
  let steerZ = 0;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.kind === 'circle') {
      const ox = probeX - c.x;
      const oz = probeZ - c.z;
      const d = Math.hypot(ox, oz);
      const safe = c.radius + PET_COLLISION_RADIUS + 0.65;
      if (d < safe && d > 0.001) {
        const weight = (safe - d) / safe;
        steerX += (ox / d) * weight * 1.35;
        steerZ += (oz / d) * weight * 1.35;
      }
    } else {
      const closestX = Math.max(c.minX, Math.min(probeX, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(probeZ, c.maxZ));
      const ox = probeX - closestX;
      const oz = probeZ - closestZ;
      const d = Math.hypot(ox, oz);
      const safe = PET_COLLISION_RADIUS + 0.45;
      if (d < safe && d > 0.001) {
        const weight = (safe - d) / safe;
        steerX += (ox / d) * weight * 1.25;
        steerZ += (oz / d) * weight * 1.25;
      }
    }
  }

  dirX += steerX;
  dirZ += steerZ;
  const finalLen = Math.hypot(dirX, dirZ) || 1;
  return { dirX: dirX / finalLen, dirZ: dirZ / finalLen, dist };
}

/**
 * Returns the exact ground elevation at (x, z) so Aether smoothly steps onto
 * the front timber terrace and inside the raised modern villa floor.
 */
export function getWorldGroundHeight(x: number, z: number): number {
  // Inside house or front terrace deck
  if (
    x >= HOUSE_BOUNDS.minX - 0.15 &&
    x <= HOUSE_BOUNDS.maxX + 0.15 &&
    z >= HOUSE_BOUNDS.minZ - 0.15 &&
    z <= HOUSE_BOUNDS.maxZ + 0.15
  ) {
    return HOUSE_BOUNDS.floorY;
  }
  // Front patio deck with smooth ramp near south edge
  if (
    x >= HOUSE_BOUNDS.patioMinX &&
    x <= HOUSE_BOUNDS.patioMaxX &&
    z >= HOUSE_BOUNDS.patioMinZ &&
    z <= HOUSE_BOUNDS.patioMaxZ
  ) {
    if (z > HOUSE_BOUNDS.patioMaxZ - 0.85) {
      const t = (HOUSE_BOUNDS.patioMaxZ - z) / 0.85;
      return Math.max(0, Math.min(1, t)) * HOUSE_BOUNDS.floorY;
    }
    return HOUSE_BOUNDS.floorY;
  }
  return 0;
}

/**
 * Checks if a candidate furniture placement spot is free of major collisions.
 */
export function isPlacementValid(
  x: number,
  z: number,
  itemRadius: number,
  placedItems: WorldPlacedItem[],
  excludeItemId?: string
): boolean {
  if (Math.abs(x) > WORLD_BOUNDARY - itemRadius || Math.abs(z) > WORLD_BOUNDARY - itemRadius) {
    return false;
  }
  // Keep clear of pond basin
  if (Math.hypot(x - FOUNTAIN_CENTER.x, z - FOUNTAIN_CENTER.z) < FOUNTAIN_CENTER.radius + itemRadius + 0.2) {
    return false;
  }
  // Keep doorway corridor clear
  if (
    Math.abs(x - HOUSE_BOUNDS.doorCenterX) < 1.5 &&
    z > HOUSE_BOUNDS.maxZ - 1.2 &&
    z < HOUSE_BOUNDS.maxZ + 1.5
  ) {
    return false;
  }
  const colliders = buildWorldColliders(true, placedItems, excludeItemId);
  const resolved = resolveWorldPosition(x, z, itemRadius, colliders);
  return !resolved.collided;
}
