import * as THREE from 'three';
import type { WorldBoxCollider, WorldInteractable } from './types';
import { createPlankTexture } from './regions/sharedProps';

export type InteriorThemeId =
  | 'cafe'
  | 'mall-arcade'
  | 'hotel-lobby'
  | 'modern-villa'
  | 'workshop'
  | 'cinema-lobby'
  | 'arcane-sanctum'
  | 'boathouse'
  | 'museum'
  | 'fashion-boutique'
  | 'village-inn';

export interface EnterableBuildingSpec {
  id: string;
  name: string;
  subtitle: string;
  theme: InteriorThemeId;
  x: number;
  z: number;
  baseY: number;
  width: number; // X span
  depth: number; // Z span
  height: number; // single floor wall height
  doorSide: 'south' | 'north' | 'east' | 'west';
  doorWidth?: number;
  wallHex: string;
  trimHex: string;
  accentHex: string;
  floorHex?: string;
  locationId?: string;
  hasRooftopElevator?: boolean;
  rooftopHeight?: number; // total height if tower sits above lobby
  rooftopLabel?: string;
  upperFloors?: number; // extra exterior tower floors above enterable lobby
  upperFacadeMat?: THREE.Material;
  castShadow?: boolean;
  maxAnisotropy?: number;
}

export interface BuiltEnterableBuilding {
  group: THREE.Group;
  boxColliders: WorldBoxCollider[];
  interactables: WorldInteractable[];
  nightEmissiveMats: THREE.MeshStandardMaterial[];
  rooftopBounds?: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    deckY: number;
  };
  containsPoint: (x: number, z: number) => boolean;
  sampleFloorHeight: (x: number, z: number, currentY?: number) => number | null;
}

/**
 * Reusable Modular Enterable Building Generator.
 * Produces genuinely walkable interior spaces with framed doorways, perimeter wall colliders,
 * interior furniture, glowing signage, lighting, and optional Rooftop Observatory Elevators.
 */
export function buildEnterableBuilding(spec: EnterableBuildingSpec): BuiltEnterableBuilding {
  const group = new THREE.Group();
  const boxColliders: WorldBoxCollider[] = [];
  const interactables: WorldInteractable[] = [];
  const nightEmissiveMats: THREE.MeshStandardMaterial[] = [];

  const castShadow = spec.castShadow ?? true;
  const maxAniso = spec.maxAnisotropy ?? 4;
  const w = spec.width;
  const d = spec.depth;
  const h = spec.height;
  const hw = w * 0.5;
  const hd = d * 0.5;
  const wallT = 0.42;
  const doorW = Math.min(spec.doorWidth ?? 3.4, Math.min(w, d) * 0.45);
  const floorY = spec.baseY + 0.24;

  const wallMat = new THREE.MeshStandardMaterial({
    color: spec.wallHex,
    roughness: 0.68,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.trimHex,
    roughness: 0.42,
    metalness: 0.48,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    emissive: spec.accentHex,
    emissiveIntensity: 0.65,
    roughness: 0.22,
  });
  nightEmissiveMats.push(accentMat);

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#93C5FD',
    emissive: '#38BDF8',
    emissiveIntensity: 0.14,
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.44,
  });

  const floorTex = createPlankTexture(spec.floorHex || '#A67B5B', 4, maxAniso);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.58,
    metalness: 0.06,
  });

  // 1. Raised Walkable Interior Floor Slab
  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.26, d), floorMat);
  floorSlab.position.set(spec.x, spec.baseY + 0.13, spec.z);
  floorSlab.receiveShadow = true;
  group.add(floorSlab);

  // Helper to add a wall segment + exact collider
  let wallIdx = 0;
  const addWallSegment = (wx: number, wz: number, ww: number, wh: number, wd: number, mat = wallMat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), mat);
    mesh.position.set(wx, floorY + wh * 0.5, wz);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    boxColliders.push({
      id: `${spec.id}-wall-${wallIdx++}`,
      minX: wx - ww * 0.5 - 0.12,
      maxX: wx + ww * 0.5 + 0.12,
      minZ: wz - wd * 0.5 - 0.12,
      maxZ: wz + wd * 0.5 + 0.12,
      height: wh,
    });
  };

  // Helper to build a side wall with either a doorway opening or a panoramic window
  const buildSide = (side: 'south' | 'north' | 'east' | 'west') => {
    const isDoor = side === spec.doorSide;
    const isNS = side === 'south' || side === 'north';
    const span = isNS ? w : d;

    if (isDoor) {
      const wing = (span - doorW) * 0.5;
      if (isNS) {
        const wz = side === 'south' ? spec.z + hd - wallT * 0.5 : spec.z - hd + wallT * 0.5;
        addWallSegment(spec.x - hw + wing * 0.5, wz, wing, h, wallT);
        addWallSegment(spec.x + hw - wing * 0.5, wz, wing, h, wallT);
        // Doorway transom header + illuminated signage bar
        const transom = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.4, 0.9, wallT + 0.12), trimMat);
        transom.position.set(spec.x, floorY + h - 0.45, wz);
        group.add(transom);
        const signStrip = new THREE.Mesh(new THREE.BoxGeometry(doorW + 1.4, 0.28, 0.18), accentMat);
        signStrip.position.set(spec.x, floorY + h - 0.15, wz + (side === 'south' ? 0.34 : -0.34));
        group.add(signStrip);
      } else {
        const wx = side === 'east' ? spec.x + hw - wallT * 0.5 : spec.x - hw + wallT * 0.5;
        addWallSegment(wx, spec.z - hd + wing * 0.5, wallT, h, wing);
        addWallSegment(wx, spec.z + hd - wing * 0.5, wallT, h, wing);
        const transom = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.12, 0.9, doorW + 0.4), trimMat);
        transom.position.set(wx, floorY + h - 0.45, spec.z);
        group.add(transom);
        const signStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, doorW + 1.4), accentMat);
        signStrip.position.set(wx + (side === 'east' ? 0.34 : -0.34), floorY + h - 0.15, spec.z);
        group.add(signStrip);
      }
    } else {
      // Solid wall with panoramic glazed display window inset
      if (isNS) {
        const wz = side === 'south' ? spec.z + hd - wallT * 0.5 : spec.z - hd + wallT * 0.5;
        addWallSegment(spec.x, wz, w, h, wallT);
        const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, h * 0.48, wallT + 0.08), glassMat);
        win.position.set(spec.x, floorY + h * 0.52, wz);
        group.add(win);
      } else {
        const wx = side === 'east' ? spec.x + hw - wallT * 0.5 : spec.x - hw + wallT * 0.5;
        addWallSegment(wx, spec.z, wallT, h, d);
        const win = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.08, h * 0.48, d * 0.62), glassMat);
        win.position.set(wx, floorY + h * 0.52, spec.z);
        group.add(win);
      }
    }
  };

  buildSide('north');
  buildSide('south');
  buildSide('east');
  buildSide('west');

  // 2. Ceiling / Roof + Optional Upper Tower Floors + Walkable Rooftop Deck
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.45, d + 0.6), trimMat);
  ceiling.position.set(spec.x, floorY + h + 0.22, spec.z);
  ceiling.castShadow = castShadow;
  ceiling.receiveShadow = true;
  group.add(ceiling);

  let rooftopBounds: BuiltEnterableBuilding['rooftopBounds'];
  const totalRoofY =
    spec.hasRooftopElevator
      ? spec.baseY + (spec.rooftopHeight ?? h + 0.5)
      : floorY + h + 0.46;

  if (spec.upperFloors && spec.upperFloors > 0) {
    const upperH = spec.rooftopHeight ? Math.max(4, spec.rooftopHeight - h - 0.5) : spec.upperFloors * 4.2;
    const upperMat = spec.upperFacadeMat ?? wallMat;
    const upperTower = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, upperH, d - 0.2), upperMat);
    upperTower.position.set(spec.x, floorY + h + 0.45 + upperH * 0.5, spec.z);
    upperTower.castShadow = castShadow;
    upperTower.receiveShadow = true;
    group.add(upperTower);
  }

  if (spec.hasRooftopElevator) {
    const deckY = totalRoofY;
    rooftopBounds = {
      minX: spec.x - hw + 0.4,
      maxX: spec.x + hw - 0.4,
      minZ: spec.z - hd + 0.4,
      maxZ: spec.z + hd - 0.4,
      deckY,
    };

    // Rooftop terrace floor & glass safety railings
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.62 })
    );
    deck.position.set(spec.x, deckY - 0.17, spec.z);
    deck.receiveShadow = true;
    group.add(deck);

    const railH = 1.15;
    const railSpecs: [number, number, number, number][] = [
      [spec.x, spec.z - hd + 0.1, w, 0.14],
      [spec.x, spec.z + hd - 0.1, w, 0.14],
      [spec.x - hw + 0.1, spec.z, 0.14, d],
      [spec.x + hw - 0.1, spec.z, 0.14, d],
    ];
    for (const [rx, rz, rw, rd] of railSpecs) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, railH, rd), glassMat);
      rail.position.set(rx, deckY + railH * 0.5, rz);
      group.add(rail);
    }

    // Rooftop elevator penthouse kiosk & glowing lounge planters
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 2.8), trimMat);
    kiosk.position.set(spec.x - hw + 2.2, deckY + 1.5, spec.z - hd + 2.2);
    group.add(kiosk);
    const kioskGlow = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.18), accentMat);
    kioskGlow.position.set(spec.x - hw + 2.2, deckY + 1.15, spec.z - hd + 3.65);
    group.add(kioskGlow);

    // Rooftop Sky-Garden planters & manicured shrubs on every skyscraper roof deck
    const planterMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.65 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.8 });
    for (const [gx, gz] of [
      [hw - 2.2, -hd + 2.2],
      [hw - 2.2, hd - 2.2],
      [-hw + 2.2, hd - 2.2],
    ]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 2.1), planterMat);
      box.position.set(spec.x + gx, deckY + 0.32, spec.z + gz);
      group.add(box);
      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), leafMat);
      shrub.position.set(spec.x + gx, deckY + 1.25, spec.z + gz);
      group.add(shrub);
    }

    // Lobby elevator door (ground floor) -> Rooftop Deck
    const elevX = spec.x - hw + 2.2;
    const elevZ = spec.z - hd + 2.2;
    const lobbyElev = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.25), trimMat);
    lobbyElev.position.set(elevX, floorY + 1.4, elevZ + 0.15);
    group.add(lobbyElev);
    const lobbyElevStrip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.3), accentMat);
    lobbyElevStrip.position.set(elevX, floorY + 2.6, elevZ + 0.2);
    group.add(lobbyElevStrip);

    interactables.push(
      {
        id: `${spec.id}-elev-up`,
        title: spec.rooftopLabel || `${spec.name} Rooftop Terrace`,
        subtitle: 'Express Glass Elevator',
        actionLabel: 'Take Elevator to Rooftop',
        kind: 'elevator',
        x: elevX,
        y: floorY + 1.2,
        z: elevZ + 1.4,
        radius: 3.0,
        targetPosition: { x: spec.x, y: deckY, z: spec.z + 1.2, yaw: 0 },
        bodyText: `Ride the glass express elevator up to the ${spec.rooftopLabel || 'Rooftop Observatory'} for panoramic skyline views.`,
      },
      {
        id: `${spec.id}-elev-down`,
        title: `${spec.name} Main Lobby`,
        subtitle: 'Return Elevator',
        actionLabel: 'Return to Ground Lobby',
        kind: 'elevator',
        x: elevX,
        y: deckY + 1.2,
        z: elevZ + 2.2,
        radius: 3.4,
        targetPosition: { x: spec.x, y: floorY, z: spec.z, yaw: 0 },
        bodyText: 'Descend back to the street-level lobby.',
      }
    );
  }

  // 3. Theme-Specific Furnished Interiors (Counters, Seating, Displays, Lighting!)
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 0.65 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: spec.accentHex, roughness: 0.72 });
  const lightBulbMat = new THREE.MeshStandardMaterial({
    color: '#FEF3C7',
    emissive: '#FBBF24',
    emissiveIntensity: 0.95,
  });
  nightEmissiveMats.push(lightBulbMat);

  // Hanging ceiling pendant lights inside every enterable building
  for (const lx of [-hw * 0.45, 0, hw * 0.45]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 6), trimMat);
    cord.position.set(spec.x + lx, floorY + h - 0.55, spec.z);
    group.add(cord);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lightBulbMat);
    bulb.position.set(spec.x + lx, floorY + h - 1.05, spec.z);
    group.add(bulb);
  }

  if (spec.theme === 'cafe' || spec.theme === 'hotel-lobby' || spec.theme === 'cinema-lobby') {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, 1.15, 1.25), woodMat);
    counter.position.set(spec.x, floorY + 0.58, spec.z - hd + 2.2);
    counter.castShadow = castShadow;
    group.add(counter);
    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.54, 0.14, 1.38),
      new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.25 })
    );
    counterTop.position.set(spec.x, floorY + 1.18, spec.z - hd + 2.2);
    group.add(counterTop);

    // Lounge tables & chairs
    for (const tx of [-hw * 0.48, hw * 0.48]) {
      const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 14), woodMat);
      tbl.position.set(spec.x + tx, floorY + 0.76, spec.z + 1.2);
      group.add(tbl);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.76, 8), trimMat);
      leg.position.set(spec.x + tx, floorY + 0.38, spec.z + 1.2);
      group.add(leg);
      for (const cz of [-1.05, 1.05]) {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.55), cushionMat);
        chair.position.set(spec.x + tx, floorY + 0.26, spec.z + 1.2 + cz);
        group.add(chair);
      }
    }
  } else if (spec.theme === 'mall-arcade') {
    // 4 Colorful Boutique Kiosks & Tech Display Pedestals inside the Galleria
    const kioskColors = ['#EC4899', '#06B6D4', '#F59E0B', '#8B5CF6'];
    const kioskOffsets: [number, number][] = [
      [-hw * 0.52, -hd * 0.35],
      [hw * 0.52, -hd * 0.35],
      [-hw * 0.52, hd * 0.28],
      [hw * 0.52, hd * 0.28],
    ];
    kioskOffsets.forEach(([kx, kz], idx) => {
      const mat = new THREE.MeshStandardMaterial({ color: kioskColors[idx], roughness: 0.42 });
      const booth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 1.8), mat);
      booth.position.set(spec.x + kx, floorY + 0.55, spec.z + kz);
      group.add(booth);
      const display = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.1), glassMat);
      display.position.set(spec.x + kx, floorY + 1.52, spec.z + kz);
      group.add(display);
    });
    // Central Galleria Atrium Fountain Planter
    const planter = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.9, 0.62, 16),
      new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.45 })
    );
    planter.position.set(spec.x, floorY + 0.31, spec.z);
    group.add(planter);
  } else if (spec.theme === 'modern-villa') {
    // Modern L-Shaped Lounge Sofa, Rug, Coffee Table & Kitchen Island
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.46, d * 0.38),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.92 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(spec.x - 1.2, floorY + 0.02, spec.z);
    group.add(rug);
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.82, 1.15), cushionMat);
    sofa.position.set(spec.x - 1.2, floorY + 0.41, spec.z - 1.5);
    group.add(sofa);
    const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, 1.0), woodMat);
    coffeeTbl.position.set(spec.x - 1.2, floorY + 0.21, spec.z + 0.2);
    group.add(coffeeTbl);
    const island = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.02, 1.2),
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.25 })
    );
    island.position.set(spec.x + hw * 0.44, floorY + 0.51, spec.z - 0.8);
    group.add(island);
  } else if (spec.theme === 'museum') {
    // Museum of Discovery: Central Illuminated Artifact Rotunda + 4 Glass Exhibit Pedestals
    const pedMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.3 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#F59E0B',
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });
    const centerBase = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.9, 0.95, 16), pedMat);
    centerBase.position.set(spec.x, floorY + 0.48, spec.z);
    group.add(centerBase);
    const centerpiece = new THREE.Mesh(new THREE.TorusKnotGeometry(0.58, 0.16, 48, 12), goldMat);
    centerpiece.position.set(spec.x, floorY + 1.85, spec.z);
    group.add(centerpiece);

    const exhibitColors = ['#22D3EE', '#A855F7', '#10B981', '#F43F5E'];
    const exCoords: [number, number][] = [
      [-hw * 0.55, -hd * 0.36],
      [hw * 0.55, -hd * 0.36],
      [-hw * 0.55, hd * 0.34],
      [hw * 0.55, hd * 0.34],
    ];
    exCoords.forEach(([ex, ez], idx) => {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 1.35), pedMat);
      stand.position.set(spec.x + ex, floorY + 0.52, spec.z + ez);
      group.add(stand);
      const caseBox = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.25, 1.2), glassMat);
      caseBox.position.set(spec.x + ex, floorY + 1.65, spec.z + ez);
      group.add(caseBox);
      const relic = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({
          color: exhibitColors[idx],
          emissive: exhibitColors[idx],
          emissiveIntensity: 0.75,
        })
      );
      relic.position.set(spec.x + ex, floorY + 1.65, spec.z + ez);
      group.add(relic);
    });
  } else if (spec.theme === 'fashion-boutique') {
    // Fashion Boutique: Runway Carpet, Clothing Racks, and Illuminated Mannequin Pedestals
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, d * 0.72),
      new THREE.MeshStandardMaterial({ color: '#BE185D', roughness: 0.85 })
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(spec.x, floorY + 0.02, spec.z);
    group.add(runway);
    for (const side of [-1, 1] as const) {
      for (const rz of [-2.4, 1.6]) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.65, 0.55), trimMat);
        rack.position.set(spec.x + side * (hw - 2.0), floorY + 0.82, spec.z + rz);
        group.add(rack);
        const garment = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 0.95, 0.62),
          new THREE.MeshStandardMaterial({ color: rz < 0 ? '#38BDF8' : '#F472B6', roughness: 0.6 })
        );
        garment.position.set(spec.x + side * (hw - 2.0), floorY + 1.05, spec.z + rz);
        group.add(garment);
      }
    }
  } else if (spec.theme === 'village-inn') {
    // Cozy Village Bakery & Inn: Warm Stone Hearth, Long Timber Feast Tables & Pastry Counter
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.86 });
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 1.15), stoneMat);
    hearth.position.set(spec.x, floorY + 1.3, spec.z - hd + 1.1);
    group.add(hearth);
    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 10, 8),
      new THREE.MeshStandardMaterial({
        color: '#F97316',
        emissive: '#F59E0B',
        emissiveIntensity: 1.5,
      })
    );
    ember.position.set(spec.x, floorY + 0.52, spec.z - hd + 1.5);
    group.add(ember);
    for (const tx of [-hw * 0.45, hw * 0.45]) {
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 1.2), woodMat);
      tbl.position.set(spec.x + tx, floorY + 0.78, spec.z + 1.0);
      group.add(tbl);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.46, 0.44), woodMat);
      bench.position.set(spec.x + tx, floorY + 0.24, spec.z + 2.0);
      group.add(bench);
    }
  } else {
    // Workshop / Boathouse / Sanctum: Crafting Workbench + Shelves + Decorative Pedestal
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.05, 1.2), woodMat);
    bench.position.set(spec.x, floorY + 0.52, spec.z - hd + 2.0);
    group.add(bench);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), accentMat);
    orb.position.set(spec.x, floorY + 1.55, spec.z - hd + 2.0);
    group.add(orb);
  }

  // 4. Contextual Enter / Exit Doorway Interactables (Players can ALSO walk straight through the open door!)
  let outX = spec.x;
  let outZ = spec.z;
  let inX = spec.x;
  let inZ = spec.z;
  let enterYaw = Math.PI;
  let exitYaw = 0;

  if (spec.doorSide === 'south') {
    outZ = spec.z + hd + 1.7;
    inZ = spec.z + hd - 2.0;
    enterYaw = Math.PI;
    exitYaw = 0;
  } else if (spec.doorSide === 'north') {
    outZ = spec.z - hd - 1.7;
    inZ = spec.z - hd + 2.0;
    enterYaw = 0;
    exitYaw = Math.PI;
  } else if (spec.doorSide === 'east') {
    outX = spec.x + hw + 1.7;
    inX = spec.x + hw - 2.0;
    enterYaw = -Math.PI / 2;
    exitYaw = Math.PI / 2;
  } else {
    outX = spec.x - hw - 1.7;
    inX = spec.x - hw + 2.0;
    enterYaw = Math.PI / 2;
    exitYaw = -Math.PI / 2;
  }

  interactables.push(
    {
      id: `${spec.id}-enter`,
      title: spec.name,
      subtitle: spec.subtitle,
      actionLabel: `Enter ${spec.name}`,
      kind: 'enter-interior',
      x: outX,
      y: floorY + 1.0,
      z: outZ,
      radius: 3.4,
      targetPosition: { x: inX, y: floorY, z: inZ, yaw: enterYaw },
      locationId: spec.locationId,
      bodyText: `Step inside ${spec.name} to explore its furnished interior.`,
    },
    {
      id: `${spec.id}-exit`,
      title: `${spec.name} Exit`,
      subtitle: 'Step Outside',
      actionLabel: `Exit ${spec.name}`,
      kind: 'exit-interior',
      x: inX,
      y: floorY + 1.0,
      z: inZ,
      radius: 2.5,
      targetPosition: { x: outX, y: spec.baseY, z: outZ, yaw: exitYaw },
      bodyText: 'Return outdoors.',
    }
  );

  const containsPoint = (px: number, pz: number) =>
    px >= spec.x - hw + 0.2 &&
    px <= spec.x + hw - 0.2 &&
    pz >= spec.z - hd + 0.2 &&
    pz <= spec.z + hd - 0.2;

  const sampleFloorHeight = (px: number, pz: number, currentY?: number): number | null => {
    if (
      rooftopBounds &&
      typeof currentY === 'number' &&
      currentY >= rooftopBounds.deckY - 2.0 &&
      px >= rooftopBounds.minX &&
      px <= rooftopBounds.maxX &&
      pz >= rooftopBounds.minZ &&
      pz <= rooftopBounds.maxZ
    ) {
      return rooftopBounds.deckY;
    }
    if (
      px >= spec.x - hw - 0.2 &&
      px <= spec.x + hw + 0.2 &&
      pz >= spec.z - hd - 0.2 &&
      pz <= spec.z + hd + 0.2
    ) {
      return floorY;
    }
    return null;
  };

  return {
    group,
    boxColliders,
    interactables,
    nightEmissiveMats,
    rooftopBounds,
    containsPoint,
    sampleFloorHeight,
  };
}
