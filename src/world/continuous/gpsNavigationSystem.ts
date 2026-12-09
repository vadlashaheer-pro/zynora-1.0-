import * as THREE from 'three';
import { sampleContinuousHeight } from './worldBiomeMath';

/**
 * ZYNORA LIVING WORLD — REAL ROAD-NETWORK GPS ROUTING & 3D WAYPOINT BEACON SYSTEM
 *
 * Calculates genuine multi-waypoint routes using Zynora's actual highway, bridge,
 * coastal, forest, mountain, and desert road graph (Dijkstra shortest path),
 * recalculates live as the player travels, renders a Fortnite/Free Fire style
 * 3D vertical sky beacon + hovering holographic diamond + animated ground route chevrons,
 * and triggers arrival detection when the player reaches the destination.
 */

export interface GpsDestination {
  id: string;
  name: string;
  subtitle?: string;
  category: 'landmark' | 'shop' | 'home' | 'cave' | 'event' | 'custom';
  x: number;
  z: number;
  accentHex?: string;
}

export interface GpsRoutePoint {
  x: number;
  z: number;
}

export interface GpsRouteSummary {
  destination: GpsDestination;
  points: GpsRoutePoint[];
  totalDistanceM: number;
  directDistanceM: number;
  walkEtaSec: number;
  driveEtaSec: number;
  bearingDeg: number; // 0 = North (-Z), 90 = East (+X), 180 = South (+Z), 270 = West (-X)
  viaRoads: boolean;
  arrived: boolean;
}

interface RoadNode {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
}

// Actual continuous-world highway, bridge, and trail network nodes
const ZYNORA_ROAD_GRAPH: RoadNode[] = [
  { id: 'polar-gate', x: 0, z: -760, neighbors: ['alpine-north'] },
  { id: 'alpine-north', x: 0, z: -480, neighbors: ['polar-gate', 'alpine-pass', 'aethelgard-north', 'volcanic-pass'] },
  { id: 'alpine-pass', x: 0, z: -240, neighbors: ['alpine-north', 'metro-north', 'aethelgard-east'] },
  { id: 'metro-north', x: 0, z: -120, neighbors: ['alpine-pass', 'metro-center', 'west-gate', 'east-gate'] },
  { id: 'metro-center', x: 0, z: 0, neighbors: ['metro-north', 'metro-south', 'west-boulevard', 'east-boulevard'] },
  { id: 'metro-south', x: 0, z: 96, neighbors: ['metro-center', 'willowbrook-ave', 'willow-east'] },
  { id: 'willowbrook-ave', x: 0, z: 148, neighbors: ['metro-south', 'willow-south', 'village-plaza'] },
  { id: 'willow-south', x: 0, z: 245, neighbors: ['willowbrook-ave', 'azure-coast', 'desert-west'] },
  { id: 'azure-coast', x: 0, z: 365, neighbors: ['willow-south', 'coral-crossing'] },
  { id: 'coral-crossing', x: -160, z: 480, neighbors: ['azure-coast', 'coral-island'] },
  { id: 'coral-island', x: -380, z: 680, neighbors: ['coral-crossing'] },

  // West Corridor (Emerald Wilds & Aethelgard Fantasy Kingdom)
  { id: 'west-gate', x: -150, z: -90, neighbors: ['metro-north', 'west-boulevard', 'aethelgard-east'] },
  { id: 'west-boulevard', x: -180, z: 0, neighbors: ['metro-center', 'west-gate', 'emerald-cross'] },
  { id: 'emerald-cross', x: -340, z: 25, neighbors: ['west-boulevard', 'emerald-deep', 'aethelgard-south'] },
  { id: 'emerald-deep', x: -560, z: 45, neighbors: ['emerald-cross', 'aethelgard-south'] },
  { id: 'aethelgard-east', x: -290, z: -240, neighbors: ['alpine-pass', 'west-gate', 'aethelgard-citadel'] },
  { id: 'aethelgard-south', x: -460, z: -150, neighbors: ['emerald-cross', 'emerald-deep', 'aethelgard-citadel'] },
  { id: 'aethelgard-citadel', x: -560, z: -360, neighbors: ['aethelgard-east', 'aethelgard-south', 'aethelgard-north'] },
  { id: 'aethelgard-north', x: -340, z: -470, neighbors: ['alpine-north', 'aethelgard-citadel'] },

  // East Corridor (Willowbrook Village, Silverwind Bridge, Hearthstone, Sunspire Desert & Obsidian Rift)
  { id: 'village-plaza', x: 32, z: 136, neighbors: ['willowbrook-ave', 'willow-east', 'waterfall-trail'] },
  { id: 'willow-east', x: 140, z: 118, neighbors: ['metro-south', 'village-plaza', 'silverwind-bridge', 'east-boulevard'] },
  { id: 'waterfall-trail', x: 128, z: 108, neighbors: ['village-plaza', 'willow-east'] },
  { id: 'silverwind-bridge', x: 278, z: 116, neighbors: ['willow-east', 'hearthstone-hub'] },
  { id: 'hearthstone-hub', x: 390, z: 116, neighbors: ['silverwind-bridge', 'east-gate', 'desert-north', 'volcanic-south'] },
  { id: 'east-boulevard', x: 185, z: 0, neighbors: ['metro-center', 'east-gate', 'willow-east'] },
  { id: 'east-gate', x: 320, z: -60, neighbors: ['metro-north', 'east-boulevard', 'hearthstone-hub', 'volcanic-south'] },
  { id: 'volcanic-south', x: 520, z: -180, neighbors: ['hearthstone-hub', 'east-gate', 'volcanic-caldera'] },
  { id: 'volcanic-pass', x: 360, z: -420, neighbors: ['alpine-north', 'volcanic-caldera'] },
  { id: 'volcanic-caldera', x: 640, z: -380, neighbors: ['volcanic-south', 'volcanic-pass'] },

  // Southeast Corridor (Sunspire Desert & Oasis)
  { id: 'desert-west', x: 240, z: 280, neighbors: ['willow-south', 'desert-north', 'sunspire-oasis'] },
  { id: 'desert-north', x: 430, z: 250, neighbors: ['hearthstone-hub', 'desert-west', 'sunspire-oasis'] },
  { id: 'sunspire-oasis', x: 540, z: 460, neighbors: ['desert-west', 'desert-north', 'sunspire-ruins'] },
  { id: 'sunspire-ruins', x: 740, z: 580, neighbors: ['sunspire-oasis'] },
];

const NODE_MAP = new Map<string, RoadNode>(ZYNORA_ROAD_GRAPH.map((n) => [n.id, n]));

function dist2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

/**
 * Computes a real road-network shortest path (Dijkstra) from (startX, startZ) to destination.
 * If the destination is close (< 95m) or direct travel is shorter than detouring to roads,
 * uses a clean direct terrain path; otherwise follows Zynora's highway & bridge graph.
 */
export function computeGpsRoute(
  startX: number,
  startZ: number,
  destination: GpsDestination
): GpsRouteSummary {
  const directDist = dist2D(startX, startZ, destination.x, destination.z);
  const arrived = directDist <= 14;

  // Bearing in compass degrees: 0° = North (-Z), 90° = East (+X), 180° = South (+Z), 270° = West (-X)
  const dx = destination.x - startX;
  const dz = destination.z - startZ;
  const rawBearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const bearingDeg = ((rawBearing % 360) + 360) % 360;

  let points: GpsRoutePoint[] = [
    { x: startX, z: startZ },
    { x: destination.x, z: destination.z },
  ];
  let viaRoads = false;

  if (directDist >= 85) {
    // Find nearest start & goal road nodes
    let startNode = ZYNORA_ROAD_GRAPH[0];
    let goalNode = ZYNORA_ROAD_GRAPH[0];
    let bestStartD = Infinity;
    let bestGoalD = Infinity;

    for (const node of ZYNORA_ROAD_GRAPH) {
      const ds = dist2D(startX, startZ, node.x, node.z);
      if (ds < bestStartD) {
        bestStartD = ds;
        startNode = node;
      }
      const dg = dist2D(destination.x, destination.z, node.x, node.z);
      if (dg < bestGoalD) {
        bestGoalD = dg;
        goalNode = node;
      }
    }

    // Dijkstra on the road graph
    const distMap = new Map<string, number>();
    const prevMap = new Map<string, string | null>();
    const unvisited = new Set<string>();

    for (const node of ZYNORA_ROAD_GRAPH) {
      distMap.set(node.id, Infinity);
      prevMap.set(node.id, null);
      unvisited.add(node.id);
    }
    distMap.set(startNode.id, 0);

    while (unvisited.size > 0) {
      let currentId: string | null = null;
      let minD = Infinity;
      for (const id of unvisited) {
        const d = distMap.get(id) ?? Infinity;
        if (d < minD) {
          minD = d;
          currentId = id;
        }
      }
      if (!currentId || currentId === goalNode.id || minD === Infinity) break;
      unvisited.delete(currentId);

      const curNode = NODE_MAP.get(currentId);
      if (!curNode) continue;

      for (const nbId of curNode.neighbors) {
        if (!unvisited.has(nbId)) continue;
        const nb = NODE_MAP.get(nbId);
        if (!nb) continue;
        // Slight preference (0.88x cost) for staying on paved highways & bridges
        const alt = minD + dist2D(curNode.x, curNode.z, nb.x, nb.z) * 0.88;
        if (alt < (distMap.get(nbId) ?? Infinity)) {
          distMap.set(nbId, alt);
          prevMap.set(nbId, currentId);
        }
      }
    }

    const nodePath: RoadNode[] = [];
    let walkId: string | null = goalNode.id;
    while (walkId) {
      const n = NODE_MAP.get(walkId);
      if (n) nodePath.unshift(n);
      walkId = prevMap.get(walkId) ?? null;
    }

    if (nodePath.length >= 2) {
      // Remove redundant backtracking to first/last node if already past it
      const candidate: GpsRoutePoint[] = [{ x: startX, z: startZ }];
      for (const n of nodePath) {
        if (dist2D(startX, startZ, n.x, n.z) > 18 && dist2D(destination.x, destination.z, n.x, n.z) > 18) {
          candidate.push({ x: n.x, z: n.z });
        }
      }
      candidate.push({ x: destination.x, z: destination.z });

      let roadLen = 0;
      for (let i = 1; i < candidate.length; i++) {
        roadLen += dist2D(candidate[i - 1].x, candidate[i - 1].z, candidate[i].x, candidate[i].z);
      }

      // Use road route if it doesn't detour absurdly (> 1.65x straight line)
      if (candidate.length > 2 && roadLen <= directDist * 1.65) {
        points = candidate;
        viaRoads = true;
      }
    }
  }

  let totalDistanceM = 0;
  for (let i = 1; i < points.length; i++) {
    totalDistanceM += dist2D(points[i - 1].x, points[i - 1].z, points[i].x, points[i].z);
  }

  return {
    destination,
    points,
    totalDistanceM: Math.round(totalDistanceM),
    directDistanceM: Math.round(directDist),
    walkEtaSec: Math.max(1, Math.round(totalDistanceM / 6.2)),
    driveEtaSec: Math.max(1, Math.round(totalDistanceM / 22.0)),
    bearingDeg,
    viaRoads,
    arrived,
  };
}

/**
 * Real-time 3D GPS Waypoint Sky Beam + Rotating Diamond + Animated Route Chevrons.
 * Zero per-frame allocations (all meshes pooled up front).
 */
export class ZynoraGps3DBeacon {
  public readonly group = new THREE.Group();

  private readonly beaconRoot = new THREE.Group();
  private readonly beamMat: THREE.MeshBasicMaterial;
  private readonly ringMesh: THREE.Mesh;
  private readonly diamondMesh: THREE.Mesh;
  private readonly chevrons: THREE.Mesh[] = [];
  private readonly chevronMat: THREE.MeshBasicMaterial;

  private activeRoute: GpsRouteSummary | null = null;
  private lastRouteX = NaN;
  private lastRouteZ = NaN;

  constructor(scene: THREE.Scene) {
    this.group.name = 'ZynoraGps3DBeacon';

    // 1. Towering Fortnite/Free Fire translucent waypoint sky beam
    this.beamMat = new THREE.MeshBasicMaterial({
      color: '#22D3EE',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 130, 14, 1, true), this.beamMat);
    beam.position.y = 65;
    this.beaconRoot.add(beam);

    // Inner bright core needle
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.26, 130, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#E0F2FE',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    core.position.y = 65;
    this.beaconRoot.add(core);

    // Pulsing ground target ring
    this.ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.35, 28),
      new THREE.MeshBasicMaterial({
        color: '#22D3EE',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.18;
    this.beaconRoot.add(this.ringMesh);

    // Floating rotating diamond marker
    this.diamondMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#22D3EE',
        emissiveIntensity: 1.4,
        roughness: 0.15,
        metalness: 0.5,
      })
    );
    this.diamondMesh.position.y = 4.2;
    this.beaconRoot.add(this.diamondMesh);

    this.beaconRoot.visible = false;
    this.group.add(this.beaconRoot);

    // 2. Pooled glowing ground guide chevrons along the first ~65m of the GPS route
    this.chevronMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.85);
    chevShape.lineTo(0.75, -0.35);
    chevShape.lineTo(0.35, -0.35);
    chevShape.lineTo(0, 0.25);
    chevShape.lineTo(-0.35, -0.35);
    chevShape.lineTo(-0.75, -0.35);
    chevShape.closePath();
    const chevGeo = new THREE.ShapeGeometry(chevShape);
    chevGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(chevGeo, this.chevronMat);
      m.visible = false;
      this.group.add(m);
      this.chevrons.push(m);
    }

    scene.add(this.group);
  }

  public setRoute(route: GpsRouteSummary | null): void {
    this.activeRoute = route;
    if (!route) {
      this.beaconRoot.visible = false;
      for (const c of this.chevrons) c.visible = false;
      return;
    }

    const accent = route.destination.accentHex || '#22D3EE';
    this.beamMat.color.set(accent);
    (this.ringMesh.material as THREE.MeshBasicMaterial).color.set(accent);
    this.chevronMat.color.set(accent);

    const destH = Math.max(0.2, sampleContinuousHeight(route.destination.x, route.destination.z));
    this.beaconRoot.position.set(route.destination.x, destH, route.destination.z);
    this.beaconRoot.visible = true;
    this.placeChevrons(route);
  }

  private placeChevrons(route: GpsRouteSummary): void {
    const pts = route.points;
    if (pts.length < 2) {
      for (const c of this.chevrons) c.visible = false;
      return;
    }

    const spacings = [7, 15, 23, 32, 41, 50, 60, 70];
    let segIdx = 0;
    let segAccum = 0;

    for (let i = 0; i < this.chevrons.length; i++) {
      const targetD = spacings[i];
      const chev = this.chevrons[i];
      let placed = false;

      while (segIdx < pts.length - 1) {
        const a = pts[segIdx];
        const b = pts[segIdx + 1];
        const segLen = dist2D(a.x, a.z, b.x, b.z);
        if (segLen < 0.1) {
          segIdx++;
          continue;
        }
        if (segAccum + segLen >= targetD) {
          const t = (targetD - segAccum) / segLen;
          const cx = a.x + (b.x - a.x) * t;
          const cz = a.z + (b.z - a.z) * t;
          if (dist2D(cx, cz, route.destination.x, route.destination.z) < 6) {
            chev.visible = false;
          } else {
            const cy = Math.max(0.25, sampleContinuousHeight(cx, cz)) + 0.24;
            chev.position.set(cx, cy, cz);
            // Point chevron tip (+Z after rotateX(-PI/2) points to -Z; atan2 aligns smoothly)
            chev.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI;
            chev.visible = true;
          }
          placed = true;
          break;
        }
        segAccum += segLen;
        segIdx++;
      }

      if (!placed) chev.visible = false;
    }
  }

  public update(elapsed: number, playerX: number, playerZ: number): GpsRouteSummary | null {
    if (!this.activeRoute) return null;

    // Recalculate route chevrons smoothly whenever player moves > 5m
    if (!Number.isFinite(this.lastRouteX) || dist2D(playerX, playerZ, this.lastRouteX, this.lastRouteZ) > 5.0) {
      this.lastRouteX = playerX;
      this.lastRouteZ = playerZ;
      this.activeRoute = computeGpsRoute(playerX, playerZ, this.activeRoute.destination);
      this.placeChevrons(this.activeRoute);
    }

    // Animate beacon diamond & pulsing target ring
    this.diamondMesh.rotation.y = elapsed * 1.8;
    this.diamondMesh.position.y = 4.2 + Math.sin(elapsed * 2.6) * 0.45;
    const pulse = 1 + Math.sin(elapsed * 3.4) * 0.14;
    this.ringMesh.scale.set(pulse, pulse, 1);
    this.beamMat.opacity = 0.2 + Math.sin(elapsed * 2.2) * 0.05;

    // Gentle forward wave pulse across ground chevrons
    for (let i = 0; i < this.chevrons.length; i++) {
      const c = this.chevrons[i];
      if (!c.visible) continue;
      const wave = 0.85 + Math.sin(elapsed * 4.5 - i * 0.65) * 0.22;
      c.scale.set(wave, 1, wave);
    }

    return this.activeRoute;
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material?.dispose();
      }
    });
  }
}
