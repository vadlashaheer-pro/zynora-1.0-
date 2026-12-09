import type { WorldInteractable, WorldInteractionKind } from './types';

export interface ActiveInteractionTarget {
  interactable: WorldInteractable;
  distance: number;
}

/**
 * Reusable spatial interaction registry for Zynora World.
 * Phase 1 uses this for doors/interiors, readable signs, examinable relics,
 * landmarks, and frontier gates; later phases register NPCs, mysteries, and shops
 * through the exact same interface without changing the player or HUD layer.
 */
export class WorldInteractionRegistry {
  private items: Map<string, WorldInteractable> = new Map();

  register(item: WorldInteractable): void {
    this.items.set(item.id, item);
  }

  registerMany(list: WorldInteractable[]): void {
    for (const item of list) {
      this.items.set(item.id, item);
    }
  }

  unregister(id: string): void {
    this.items.delete(id);
  }

  clear(): void {
    this.items.clear();
  }

  getById(id: string): WorldInteractable | undefined {
    return this.items.get(id);
  }

  listByKind(kind: WorldInteractionKind): WorldInteractable[] {
    const out: WorldInteractable[] = [];
    for (const item of this.items.values()) {
      if (item.kind === kind) out.push(item);
    }
    return out;
  }

  getAll(): WorldInteractable[] {
    return Array.from(this.items.values());
  }

  /**
   * Finds the closest interactable within its activation radius of the player.
   */
  findNearest(
    px: number,
    py: number,
    pz: number,
    filter?: (item: WorldInteractable) => boolean
  ): ActiveInteractionTarget | null {
    let best: ActiveInteractionTarget | null = null;
    for (const item of this.items.values()) {
      if (filter && !filter(item)) continue;
      const dx = px - item.x;
      const dy = (py - item.y) * 0.65;
      const dz = pz - item.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist <= item.radius && (!best || dist < best.distance)) {
        best = { interactable: item, distance: dist };
      }
    }
    return best;
  }

  /**
   * Returns the closest discoverable activities, shops, vehicles, or interiors
   * for the Nearby Activity Radar HUD.
   */
  findClosestActivities(
    px: number,
    pz: number,
    limit = 3
  ): { id: string; title: string; kind: WorldInteractionKind; distance: number; x: number; z: number }[] {
    const interestingKinds = new Set<WorldInteractionKind>([
      'fish',
      'race',
      'camp',
      'farm',
      'dine',
      'ride',
      'museum',
      'shop',
      'treasure',
      'harvest',
      'vehicle',
      'enter-interior',
    ]);
    const list: {
      id: string;
      title: string;
      kind: WorldInteractionKind;
      distance: number;
      x: number;
      z: number;
    }[] = [];
    for (const item of this.items.values()) {
      if (!interestingKinds.has(item.kind)) continue;
      const dist = Math.hypot(px - item.x, pz - item.z);
      list.push({
        id: item.id,
        title: item.title,
        kind: item.kind,
        distance: Math.round(dist),
        x: item.x,
        z: item.z,
      });
    }
    list.sort((a, b) => a.distance - b.distance);
    return list.slice(0, limit);
  }
}
