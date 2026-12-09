import * as THREE from 'three';
import type {
  LoadedRegionInstance,
  VehicleSpawnSpec,
  VehicleTypeId,
  WorldInteractable,
} from './types';
import type { VehicleCategoryId, VehicleCustomizationProfile } from '../types/vehicles';
import {
  VEHICLE_INTERIOR_THEMES,
  VEHICLE_LIGHT_TINTS,
  VEHICLE_PAINT_FINISHES,
} from '../data/vehicleCatalog';
import { disposeSceneSubtree } from './regionManager';

// ============================================================================
// PROCEDURAL DETAILED 8-CLASS VEHICLE MESHES WITH FULL GARAGE CUSTOMIZATION
// (SPORTS CAR, SUPERCAR, SUV, MOTORCYCLE, TRAIL ROVER, BICYCLE, SPEEDBOAT, AIRCRAFT)
// ============================================================================

export interface VehicleMeshHandles {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  vfxGroup: THREE.Group | null;
  mainRotor?: THREE.Group;
  tailRotor?: THREE.Group;
  steeringWheel?: THREE.Object3D;
  seatHeight: number;
  halfLength: number;
  halfWidth: number;
}

export function buildVehicleMesh(
  type: VehicleTypeId,
  colorHex: string,
  accentHex = '#22D3EE',
  castShadow = true,
  customConfig?: VehicleCustomizationProfile
): VehicleMeshHandles {
  const root = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const bodyColor = customConfig?.bodyColor ?? colorHex;
  const secondaryColor = customConfig?.rimColor ?? '#1E293B';
  const accentColor = customConfig?.accentColor ?? accentHex;
  const finishSpec =
    VEHICLE_PAINT_FINISHES.find((f) => f.id === (customConfig?.paintFinish ?? 'metallic')) ??
    VEHICLE_PAINT_FINISHES[1];
  const headTintSpec =
    VEHICLE_LIGHT_TINTS.find((l) => l.id === (customConfig?.headlightTint ?? 'xenon-white')) ??
    VEHICLE_LIGHT_TINTS[0];
  const tailTintSpec =
    VEHICLE_LIGHT_TINTS.find((l) => l.id === (customConfig?.taillightTint ?? 'crimson-led')) ??
    VEHICLE_LIGHT_TINTS[4];
  const interiorSpec =
    VEHICLE_INTERIOR_THEMES.find((i) => i.id === (customConfig?.interiorTheme ?? 'obsidian-leather')) ??
    VEHICLE_INTERIOR_THEMES[0];
  const rimStyle = customConfig?.rimStyle ?? 'sport-5spoke';
  const exteriorAcc = customConfig?.exteriorAccessory ?? 'none';
  const decal = customConfig?.decal ?? 'none';
  const vfx = customConfig?.vfx ?? 'none';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: finishSpec.roughness,
    metalness: finishSpec.metalness,
    clearcoat: finishSpec.clearcoat,
    clearcoatRoughness: finishSpec.id === 'matte' ? 0.8 : 0.12,
    iridescence: finishSpec.iridescence,
    iridescenceIOR: 1.4,
  });
  const secondaryMat = new THREE.MeshPhysicalMaterial({
    color: secondaryColor,
    roughness: 0.34,
    metalness: 0.58,
    clearcoat: 0.45,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0F172A',
    roughness: 0.08,
    metalness: 0.65,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.84,
  });
  const interiorSeatMat = new THREE.MeshStandardMaterial({
    color: interiorSpec.hex,
    roughness: 0.68,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.46,
    metalness: 0.58,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88 });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color:
      rimStyle === 'gold-mesh'
        ? '#F59E0B'
        : rimStyle === 'offroad-deep'
          ? '#334155'
          : rimStyle === 'cyber-disc'
            ? '#0F172A'
            : customConfig?.rimColor ?? '#E2E8F0',
    roughness: rimStyle === 'turbine' ? 0.12 : rimStyle === 'gold-mesh' ? 0.18 : 0.24,
    metalness: rimStyle === 'offroad-deep' ? 0.52 : 0.92,
    clearcoat: 0.6,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.68,
    roughness: 0.2,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: headTintSpec.hex,
    emissive: headTintSpec.hex,
    emissiveIntensity: 0.65,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: tailTintSpec.hex,
    emissive: tailTintSpec.hex,
    emissiveIntensity: 0.68,
  });

  const addWheel = (wx: number, wy: number, wz: number, radius: number, width: number) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, wy, wz);
    tire.castShadow = castShadow;

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.025, 12),
      rimMat
    );
    tire.add(hub);

    // Rim spokes / cyber disc neon ring detail
    if (rimStyle === 'cyber-disc') {
      const neonRim = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.62, 0.02, 8, 22),
        accentMat
      );
      neonRim.rotation.x = Math.PI / 2;
      neonRim.position.y = wx >= 0 ? width * 0.52 : -width * 0.52;
      tire.add(neonRim);
    } else if (rimStyle === 'gold-mesh' || rimStyle === 'sport-5spoke' || rimStyle === 'turbine') {
      const spokeCount = rimStyle === 'turbine' ? 4 : 3;
      for (let sp = 0; sp < spokeCount; sp++) {
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(radius * 1.1, width + 0.035, 0.045),
          rimMat
        );
        spoke.rotation.y = (sp / spokeCount) * Math.PI;
        tire.add(spoke);
      }
    }

    root.add(tire);
    wheels.push(tire);
  };

  // Optional decals helper for 4-wheel / hull bodies
  const addBodyDecal = (y: number, len: number, width: number) => {
    if (decal === 'racing-stripes') {
      for (const sx of [-0.22, 0.22]) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, len), accentMat);
        s.position.set(sx, y, 0.1);
        root.add(s);
      }
    } else if (decal === 'side-chevrons') {
      for (const side of [-1, 1] as const) {
        for (let k = 0; k < 3; k++) {
          const chev = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.36), accentMat);
          chev.position.set(side * (width * 0.5 + 0.015), y - 0.26, -0.5 + k * 0.55);
          chev.rotation.x = 0.4;
          root.add(chev);
        }
      }
    } else if (decal === 'zynora-crest') {
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), accentMat);
      emblem.scale.set(1.1, 0.2, 1.5);
      emblem.position.set(0, y + 0.02, len * 0.28);
      root.add(emblem);
    } else if (decal === 'cyber-grid') {
      const grid = new THREE.Mesh(new THREE.BoxGeometry(width + 0.05, 0.04, len * 0.85), accentMat);
      grid.position.set(0, y - 0.3, 0);
      root.add(grid);
    }
  };

  // Optional VFX helper
  let vfxGroup: THREE.Group | null = null;
  const attachVfx = (halfW: number, halfL: number, rearZ: number, rearY: number) => {
    if (vfx === 'none') return;
    vfxGroup = new THREE.Group();
    if (vfx === 'underglow') {
      const under = new THREE.Mesh(
        new THREE.PlaneGeometry(halfW * 2.1, halfL * 1.9),
        new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      under.rotation.x = -Math.PI / 2;
      under.position.y = 0.05;
      vfxGroup.add(under);
    } else if (vfx === 'nitro-trails') {
      for (const s of [-0.42, 0.42]) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.13, 0.72, 10),
          new THREE.MeshStandardMaterial({
            color: accentColor,
            emissive: accentColor,
            emissiveIntensity: 1.6,
            transparent: true,
            opacity: 0.82,
          })
        );
        cone.rotation.x = -Math.PI / 2;
        cone.position.set(s, rearY, rearZ - 0.36);
        vfxGroup.add(cone);
      }
    } else if (vfx === 'holo-aura') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(halfW, halfL) * 0.95, 0.032, 8, 36),
        accentMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.14;
      vfxGroup.add(ring);
    }
    root.add(vfxGroup);
  };

  // Optional Exterior Accessory attachment helper
  const attachExteriorAccessories = (roofY: number, rearZ: number, frontZ: number, bodyW: number) => {
    if (exteriorAcc === 'gt-wing') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.06, 0.07, 0.36), secondaryMat);
      blade.position.set(0, roofY + 0.12, rearZ + 0.12);
      for (const s of [-0.6, 0.6]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.14), trimMat);
        strut.position.set(s, roofY - 0.08, rearZ + 0.16);
        root.add(strut);
      }
      root.add(blade);
    } else if (exteriorAcc === 'aero-splitter') {
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.08, 0.08, 0.42), secondaryMat);
      splitter.position.set(0, 0.24, frontZ + 0.14);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.08, 0.03, 0.06), accentMat);
      lip.position.set(0, 0.25, frontZ + 0.35);
      root.add(splitter, lip);
    } else if (exteriorAcc === 'roof-rack') {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.82, 0.12, 1.75), trimMat);
      rack.position.set(0, roofY + 0.09, -0.15);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.78, 0.08, 0.12), headlightMat);
      bar.position.set(0, roofY + 0.14, 0.72);
      root.add(rack, bar);
    } else if (exteriorAcc === 'bull-bar') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.94, 0.34, 0.24), trimMat);
      bar.position.set(0, 0.62, frontZ + 0.18);
      root.add(bar);
    } else if (exteriorAcc === 'twin-turbines') {
      for (const s of [-0.55, 0.55]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.76, 14), secondaryMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(s, roofY - 0.12, rearZ + 0.28);
        const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12), accentMat);
        glow.rotation.x = Math.PI / 2;
        glow.position.set(s, roofY - 0.12, rearZ - 0.1);
        root.add(pod, glow);
      }
    }
  };

  // ============================================================================
  // 1. SPEEDBOAT
  // ============================================================================
  if (type === 'speedboat') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 4.9), bodyMat);
    hull.position.set(0, 0.36, -0.2);
    hull.castShadow = castShadow;
    root.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.48, 2.1, 4), bodyMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.scale.set(1.0, 1.0, 0.52);
    bow.position.set(0, 0.38, 3.15);
    root.add(bow);

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(1.86, 0.14, 4.2),
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35 })
    );
    deck.position.set(0, 0.74, -0.15);
    root.add(deck);

    // Interior helm seats
    for (const sx of [-0.45, 0.45]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.54), interiorSeatMat);
      seat.position.set(sx, 0.96, -0.35);
      root.add(seat);
    }

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.52, 0.9), glassMat);
    windshield.rotation.x = -0.35;
    windshield.position.set(0, 1.05, 0.85);
    root.add(windshield);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 4.4), accentMat);
    stripe.position.set(0, 0.52, -0.1);
    root.add(stripe);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.16), headlightMat);
    lamp.position.set(0, 0.78, 2.35);
    root.add(lamp);

    addBodyDecal(0.83, 3.8, 2.15);
    attachExteriorAccessories(1.05, -2.55, 2.3, 2.1);
    attachVfx(1.2, 2.8, -2.7, 0.42);

    return {
      root,
      wheels,
      headlightMat,
      taillightMat,
      vfxGroup,
      seatHeight: 1.2,
      halfLength: 2.9,
      halfWidth: 1.25,
    };
  }

  // ============================================================================
  // 2. AIRCRAFT (VTOL SKYCRUISER)
  // ============================================================================
  if (type === 'aircraft') {
    const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.74, 3.8, 12, 20), bodyMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.scale.set(1.1, 1.0, 0.82);
    fuselage.position.set(0, 1.12, 0);
    fuselage.castShadow = castShadow;
    root.add(fuselage);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.66, 20, 14), glassMat);
    canopy.scale.set(0.95, 0.65, 1.9);
    canopy.position.set(0, 1.46, 0.45);
    root.add(canopy);

    // Swept Aero Wings + VTOL Rotor Nacelles
    for (const s of [-1, 1] as const) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 1.25), secondaryMat);
      wing.position.set(s * 1.65, 1.08, -0.2);
      wing.rotation.y = -s * 0.26;
      wing.castShadow = castShadow;

      const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.75, 16), trimMat);
      thruster.rotation.x = Math.PI / 2;
      thruster.position.set(s * 2.65, 1.08, -0.45);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 22), accentMat);
      glow.position.set(s * 2.65, 1.08, -0.84);

      const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 0.75), bodyMat);
      tailFin.position.set(s * 0.62, 1.56, -2.05);
      tailFin.rotation.z = -s * 0.25;

      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.8, 10), trimMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(s * 0.85, 0.16, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.18), trimMat);
      leg.position.set(s * 0.72, 0.54, 0.5);
      const leg2 = leg.clone();
      leg2.position.z = -0.6;

      root.add(wing, thruster, glow, tailFin, skid, leg, leg2);
    }

    const noseLamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.16), headlightMat);
    noseLamp.position.set(0, 1.04, 2.55);
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.12), taillightMat);
    tailLamp.position.set(0, 1.12, -2.45);
    root.add(noseLamp, tailLamp);

    attachVfx(2.4, 2.6, -2.4, 1.08);
    return {
      root,
      wheels,
      headlightMat,
      taillightMat,
      vfxGroup,
      seatHeight: 1.38,
      halfLength: 2.8,
      halfWidth: 2.6,
    };
  }

  // ============================================================================
  // 2B. HELICOPTER (TWIN-TURBINE AERIAL EXPLORER WITH SPINNING ROTORS)
  // ============================================================================
  if (type === 'helicopter') {
    const cabinPod = new THREE.Mesh(new THREE.CapsuleGeometry(0.92, 1.95, 12, 20), bodyMat);
    cabinPod.rotation.x = Math.PI / 2;
    cabinPod.scale.set(1.06, 1.0, 0.96);
    cabinPod.position.set(0, 1.48, 0.35);
    cabinPod.castShadow = castShadow;
    root.add(cabinPod);

    const noseGlass = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), glassMat);
    noseGlass.scale.set(1.02, 0.84, 1.18);
    noseGlass.position.set(0, 1.54, 1.25);
    root.add(noseGlass);

    // Interior cockpit seat, glowing avionics dash & cyclic stick
    const pilotSeat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.56), interiorSeatMat);
    pilotSeat.position.set(0, 1.24, 0.35);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.42), trimMat);
    dash.position.set(0, 1.28, 1.25);
    const avionics = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.06), accentMat);
    avionics.position.set(0, 1.38, 1.12);
    const cyclic = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.48, 8), trimMat);
    cyclic.position.set(0, 1.22, 0.92);
    cyclic.rotation.x = -0.18;
    root.add(pilotSeat, dash, avionics, cyclic);

    // Engine cowling & tail boom
    const engineDeck = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.52, 1.85), secondaryMat);
    engineDeck.position.set(0, 2.18, -0.05);
    engineDeck.castShadow = castShadow;
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 4.1, 12), bodyMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 1.66, -2.55);
    boom.castShadow = castShadow;
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.32, 0.72), secondaryMat);
    tailFin.position.set(0, 2.02, -4.45);
    tailFin.rotation.x = -0.22;
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.42), accentMat);
    hStab.position.set(0, 1.66, -3.7);
    root.add(engineDeck, boom, tailFin, hStab);

    // Landing skids + angled struts
    for (const s of [-1, 1] as const) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 10), trimMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(s * 1.04, 0.1, 0.25);
      const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.96, 8), trimMat);
      strutF.position.set(s * 0.84, 0.52, 1.0);
      strutF.rotation.z = s * 0.36;
      const strutR = strutF.clone();
      strutR.position.z = -0.62;
      root.add(skid, strutF, strutR);
    }

    // Main 4-blade rotor assembly
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.52, 12), trimMat);
    mast.position.set(0, 2.66, 0.12);
    root.add(mast);

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.9, 0.12);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.14, 14), trimMat);
    mainRotor.add(hub);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 4.4), secondaryMat);
      blade.rotation.y = (b * Math.PI) / 2;
      blade.position.set(
        Math.sin((b * Math.PI) / 2) * 2.2,
        0,
        Math.cos((b * Math.PI) / 2) * 2.2
      );
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.38), accentMat);
      tip.rotation.y = (b * Math.PI) / 2;
      tip.position.set(
        Math.sin((b * Math.PI) / 2) * 4.25,
        0,
        Math.cos((b * Math.PI) / 2) * 4.25
      );
      mainRotor.add(blade, tip);
    }
    root.add(mainRotor);

    // Tail rotor assembly
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.2, 2.02, -4.45);
    for (let b = 0; b < 2; b++) {
      const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, 0.12), accentMat);
      tBlade.rotation.x = (b * Math.PI) / 2;
      tailRotor.add(tBlade);
    }
    root.add(tailRotor);

    const searchLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), headlightMat);
    searchLight.position.set(0, 0.95, 2.1);
    const tailBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), taillightMat);
    tailBeacon.position.set(0, 2.7, -4.45);
    root.add(searchLight, tailBeacon);

    return {
      root,
      wheels,
      headlightMat,
      taillightMat,
      vfxGroup,
      mainRotor,
      tailRotor,
      steeringWheel: cyclic,
      seatHeight: 1.56,
      halfLength: 3.4,
      halfWidth: 1.85,
    };
  }

  // ============================================================================
  // 3. MOTORCYCLE (NEON STREET BIKE)
  // ============================================================================
  if (type === 'motorcycle') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 1.65), bodyMat);
    frame.position.set(0, 0.68, 0);
    frame.castShadow = castShadow;
    root.add(frame);

    const fairing = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.85, 8), bodyMat);
    fairing.rotation.x = Math.PI / 2 + 0.25;
    fairing.position.set(0, 0.86, 0.78);
    root.add(fairing);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.34), glassMat);
    visor.rotation.x = -0.5;
    visor.position.set(0, 1.08, 0.68);
    root.add(visor);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.72), interiorSeatMat);
    seat.position.set(0, 0.92, -0.25);
    root.add(seat);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 10), trimMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.04, 0.56);
    root.add(handlebar);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 1.35), accentMat);
    stripe.position.set(0, 0.66, 0.02);
    root.add(stripe);

    addWheel(0, 0.36, 0.92, 0.36, 0.2);
    addWheel(0, 0.36, -0.88, 0.36, 0.24);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.1), headlightMat);
    hl.position.set(0, 0.86, 1.15);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.08), taillightMat);
    tl.position.set(0, 0.88, -0.96);
    root.add(hl, tl);

    attachVfx(0.45, 1.25, -1.0, 0.45);
    return {
      root,
      wheels,
      headlightMat,
      taillightMat,
      vfxGroup,
      seatHeight: 1.02,
      halfLength: 1.3,
      halfWidth: 0.55,
    };
  }

  // ============================================================================
  // 4. BICYCLE (AERO CITY CYCLE)
  // ============================================================================
  if (type === 'bicycle') {
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.05, 10), bodyMat);
    topTube.rotation.x = Math.PI / 2;
    topTube.position.set(0, 0.86, 0.04);
    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.12, 10), bodyMat);
    downTube.rotation.x = Math.PI / 2 - 0.58;
    downTube.position.set(0, 0.58, 0.16);
    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.66, 10), secondaryMat);
    seatTube.position.set(0, 0.68, -0.32);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.3), interiorSeatMat);
    saddle.position.set(0, 1.02, -0.34);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.66, 10), secondaryMat);
    stem.rotation.x = -0.22;
    stem.position.set(0, 0.72, 0.56);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 10), trimMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.02, 0.5);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), headlightMat);
    lamp.position.set(0, 0.96, 0.64);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.05), taillightMat);
    tail.position.set(0, 0.94, -0.5);
    root.add(topTube, downTube, seatTube, saddle, stem, bar, lamp, tail);

    addWheel(0, 0.36, 0.68, 0.36, 0.09);
    addWheel(0, 0.36, -0.68, 0.36, 0.09);

    attachVfx(0.35, 1.0, -0.8, 0.42);
    return {
      root,
      wheels,
      headlightMat,
      taillightMat,
      vfxGroup,
      seatHeight: 1.04,
      halfLength: 1.05,
      halfWidth: 0.42,
    };
  }

  // ============================================================================
  // 5. TRANSIT BUS (TRAFFIC)
  // ============================================================================
  if (type === 'transit-bus') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.15, 7.6), bodyMat);
    chassis.position.set(0, 1.45, 0);
    chassis.castShadow = castShadow;
    root.add(chassis);

    const windowBand = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.92, 6.8), glassMat);
    windowBand.position.set(0, 1.85, 0.1);
    root.add(windowBand);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.26, 7.64), accentMat);
    stripe.position.set(0, 1.18, 0);
    root.add(stripe);

    for (const wx of [-1.22, 1.22]) {
      addWheel(wx, 0.46, 2.35, 0.46, 0.32);
      addWheel(wx, 0.46, -2.35, 0.46, 0.32);
    }
    for (const lx of [-0.82, 0.82]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.12), headlightMat);
      hl.position.set(lx, 0.75, 3.82);
      root.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.12), taillightMat);
      tl.position.set(lx, 0.85, -3.82);
      root.add(tl);
    }

    return {
      root,
      wheels,
      headlightMat,
      taillightMat,
      vfxGroup,
      seatHeight: 1.5,
      halfLength: 3.9,
      halfWidth: 1.35,
    };
  }

  // ============================================================================
  // 5B. CARGO TRUCK (INDUSTRIAL & METROPOLIS FREIGHT TRAFFIC)
  // ============================================================================
  if (type === 'cargo-truck') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.95, 2.2), bodyMat);
    cab.position.set(0, 1.38, 2.25);
    cab.castShadow = castShadow;
    root.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.85, 0.14), glassMat);
    windshield.position.set(0, 1.75, 3.34);
    root.add(windshield);

    const cargoMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.55 });
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.35, 4.65), cargoMat);
    trailer.position.set(0, 1.65, -1.25);
    trailer.castShadow = castShadow;
    root.add(trailer);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.24, 4.7), accentMat);
    stripe.position.set(0, 1.55, -1.25);
    root.add(stripe);

    for (const wx of [-1.18, 1.18]) {
      addWheel(wx, 0.46, 2.25, 0.46, 0.34);
      addWheel(wx, 0.46, -0.85, 0.46, 0.34);
      addWheel(wx, 0.46, -2.55, 0.46, 0.34);
    }
    for (const lx of [-0.76, 0.76]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.12), headlightMat);
      hl.position.set(lx, 0.78, 3.38);
      root.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.12), taillightMat);
      tl.position.set(lx, 0.76, -3.6);
      root.add(tl);
    }

    return {
      root,
      wheels,
      headlightMat,
      taillightMat,
      vfxGroup,
      seatHeight: 1.55,
      halfLength: 3.7,
      halfWidth: 1.32,
    };
  }

  // ============================================================================
  // 6. SUV / 7. TRAIL ROVER
  // ============================================================================
  if (type === 'trail-rover' || type === 'suv') {
    const isSuv = type === 'suv';
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.78, isSuv ? 4.65 : 4.35), bodyMat);
    lower.position.set(0, isSuv ? 0.76 : 0.82, 0);
    lower.castShadow = castShadow;
    root.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.76, isSuv ? 2.85 : 2.35), glassMat);
    cabin.position.set(0, isSuv ? 1.48 : 1.54, -0.2);
    cabin.castShadow = castShadow;
    root.add(cabin);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, isSuv ? 2.75 : 2.2), bodyMat);
    roofCap.position.set(0, isSuv ? 1.88 : 1.94, -0.2);
    root.add(roofCap);

    // Interior seats, illuminated dashboard & rotating steering wheel
    for (const sx of [-0.46, 0.46]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.54), interiorSeatMat);
      seat.position.set(sx, 1.32, 0.18);
      root.add(seat);
    }
    const dashBoard = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.24, 0.42), trimMat);
    dashBoard.position.set(0, 1.24, 0.96);
    const gaugeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.05), accentMat);
    gaugeStrip.position.set(-0.42, 1.33, 0.78);
    const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 18), trimMat);
    steeringWheel.position.set(-0.44, 1.34, 0.7);
    steeringWheel.rotation.x = 0.28;
    root.add(dashBoard, gaugeStrip, steeringWheel);

    if (!isSuv) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.32, 0.32), trimMat);
      bumper.position.set(0, 0.56, 2.22);
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 12), tireMat);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, 1.05, -2.26);
      root.add(bumper, spare);
    } else {
      const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.12, 3.9), accentMat);
      sideTrim.position.set(0, 0.46, 0);
      root.add(sideTrim);
    }

    for (const wx of [-1.08, 1.08]) {
      addWheel(wx, isSuv ? 0.44 : 0.48, 1.48, isSuv ? 0.44 : 0.48, 0.34);
      addWheel(wx, isSuv ? 0.44 : 0.48, -1.48, isSuv ? 0.44 : 0.48, 0.34);
    }
    const zFace = isSuv ? 2.34 : 2.2;
    for (const lx of [-0.7, 0.7]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.12), headlightMat);
      hl.position.set(lx, 0.94, zFace);
      root.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.12), taillightMat);
      tl.position.set(lx, 0.94, -zFace);
      root.add(tl);
    }

    addBodyDecal(1.2, 4.1, 2.12);
    attachExteriorAccessories(isSuv ? 1.92 : 1.98, -zFace, zFace, 2.12);
    attachVfx(1.2, 2.45, -zFace, 0.56);

    return {
      root,
      wheels,
      headlightMat,
      taillightMat,
      vfxGroup,
      steeringWheel,
      seatHeight: 1.45,
      halfLength: isSuv ? 2.45 : 2.35,
      halfWidth: 1.22,
    };
  }

  // ============================================================================
  // 8. HYPER-SUPERCAR & SPORTS COUPE
  // ============================================================================
  const isSuper = type === 'supercar';
  const bodyW = isSuper ? 2.2 : 2.04;
  const bodyL = isSuper ? 4.65 : 4.42;

  const lower = new THREE.Mesh(new THREE.BoxGeometry(bodyW, isSuper ? 0.48 : 0.56, bodyL), bodyMat);
  lower.position.set(0, isSuper ? 0.5 : 0.58, 0);
  lower.castShadow = castShadow;
  root.add(lower);

  const hoodSlope = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW - 0.14, 0.22, isSuper ? 1.75 : 1.55),
    bodyMat
  );
  hoodSlope.rotation.x = isSuper ? 0.18 : 0.12;
  hoodSlope.position.set(0, isSuper ? 0.76 : 0.88, 1.2);
  root.add(hoodSlope);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(isSuper ? 1.56 : 1.66, isSuper ? 0.48 : 0.56, isSuper ? 2.15 : 2.02),
    glassMat
  );
  cabin.position.set(0, isSuper ? 0.96 : 1.08, -0.2);
  cabin.castShadow = castShadow;
  root.add(cabin);

  // Sculpted bucket seats + cockpit dashboard & steering wheel visible inside cabin
  for (const sx of [-0.38, 0.38]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.52), interiorSeatMat);
    seat.position.set(sx, 0.88, -0.18);
    root.add(seat);
  }
  const sportDash = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.36), trimMat);
  sportDash.position.set(0, 0.88, 0.56);
  const sportGauge = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.04), accentMat);
  sportGauge.position.set(-0.36, 0.94, 0.4);
  const sportWheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 18), trimMat);
  sportWheel.position.set(-0.38, 0.94, 0.32);
  sportWheel.rotation.x = 0.28;
  root.add(sportDash, sportGauge, sportWheel);

  if (isSuper) {
    // Sculpted side intakes + rear diffuser + default aero louver deck
    for (const s of [-1, 1] as const) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 1.15), secondaryMat);
      intake.position.set(s * (bodyW * 0.5 + 0.04), 0.56, -0.45);
      root.add(intake);
    }
    const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 1.12), secondaryMat);
    rearDeck.position.set(0, 0.82, -1.55);
    root.add(rearDeck);
  } else if (exteriorAcc === 'none') {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.09, 0.32), trimMat);
    spoiler.position.set(0, 1.02, -2.02);
    root.add(spoiler);
  }

  const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.04, 0.075, bodyL * 0.82), accentMat);
  neonTrim.position.set(0, 0.32, 0);
  root.add(neonTrim);

  for (const wx of [-(bodyW * 0.5), bodyW * 0.5]) {
    addWheel(wx, 0.36, isSuper ? 1.48 : 1.38, 0.36, 0.3);
    addWheel(wx, 0.36, isSuper ? -1.48 : -1.38, 0.36, 0.32);
  }
  const zEnd = bodyL * 0.5 + 0.02;
  for (const lx of [-0.7, 0.7]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.1), headlightMat);
    hl.position.set(lx, isSuper ? 0.58 : 0.66, zEnd);
    root.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.1), taillightMat);
    tl.position.set(lx, isSuper ? 0.62 : 0.68, -zEnd);
    root.add(tl);
  }

  addBodyDecal(isSuper ? 0.9 : 0.98, bodyL * 0.86, bodyW);
  attachExteriorAccessories(isSuper ? 1.02 : 1.12, -zEnd, zEnd, bodyW);
  attachVfx(bodyW * 0.58, bodyL * 0.54, -zEnd, 0.44);

  return {
    root,
    wheels,
    headlightMat,
    taillightMat,
    vfxGroup,
    steeringWheel: sportWheel,
    seatHeight: isSuper ? 1.08 : 1.18,
    halfLength: bodyL * 0.52,
    halfWidth: bodyW * 0.56,
  };
}

// ============================================================================
// LIVING AI CITY ROAD TRAFFIC SYSTEM (OBEYS TRAFFIC SIGNALS!)
// ============================================================================

export interface CityTrafficLaneSpec {
  axis: 'x' | 'z';
  fixedCoord: number;
  dir: 1 | -1;
  minRange: number;
  maxRange: number;
  speed: number;
  stopLines: number[];
  colorHex: string;
  isBus?: boolean;
  vehicleType?: 'sports-car' | 'suv' | 'motorcycle' | 'transit-bus' | 'cargo-truck';
  startCoord: number;
}

export interface CityTrafficController {
  group: THREE.Group;
  update: (
    dt: number,
    isEwGreen: boolean,
    isNight: boolean,
    playerPos?: THREE.Vector3
  ) => void;
}

export function createCityTrafficSystem(
  lanes: CityTrafficLaneSpec[],
  castShadow: boolean
): CityTrafficController {
  const group = new THREE.Group();

  const vehicles = lanes.map((lane) => {
    const resolvedType =
      lane.vehicleType ?? (lane.isBus ? 'transit-bus' : 'sports-car');
    const built = buildVehicleMesh(
      resolvedType,
      lane.colorHex,
      resolvedType === 'transit-bus' || resolvedType === 'cargo-truck' ? '#22D3EE' : '#F8FAFC',
      castShadow
    );
    if (lane.axis === 'x') {
      built.root.position.set(lane.startCoord, 0.06, lane.fixedCoord);
      built.root.rotation.y = lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      built.root.position.set(lane.fixedCoord, 0.06, lane.startCoord);
      built.root.rotation.y = lane.dir > 0 ? 0 : Math.PI;
    }
    group.add(built.root);
    return {
      lane,
      built,
      coord: lane.startCoord,
      currentSpeed: lane.speed,
    };
  });

  return {
    group,
    update(dt, isEwGreen, isNight, playerPos) {
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const laneGreen = v.lane.axis === 'x' ? isEwGreen : !isEwGreen;

        let mustStop = false;

        // 1. Synchronized intersection red lights
        if (!laneGreen) {
          for (let s = 0; s < v.lane.stopLines.length; s++) {
            const stopC = v.lane.stopLines[s];
            const distAhead = (stopC - v.coord) * v.lane.dir;
            if (distAhead > 0.5 && distAhead < 9.2) {
              mustStop = true;
              break;
            }
          }
        }

        // 2. Yield smoothly for player crossing the road or driving nearby
        if (!mustStop && playerPos) {
          const vx = v.lane.axis === 'x' ? v.coord : v.lane.fixedCoord;
          const vz = v.lane.axis === 'x' ? v.lane.fixedCoord : v.coord;
          const dx = playerPos.x - vx;
          const dz = playerPos.z - vz;
          const along = v.lane.axis === 'x' ? dx * v.lane.dir : dz * v.lane.dir;
          const lateral = v.lane.axis === 'x' ? Math.abs(dz) : Math.abs(dx);
          if (along > -1.0 && along < v.built.halfLength + 6.8 && lateral < 3.4) {
            mustStop = true;
          }
        }

        // 3. Yield for another traffic vehicle ahead in the same lane (safe following distance)
        if (!mustStop) {
          for (let j = 0; j < vehicles.length; j++) {
            if (i === j) continue;
            const other = vehicles[j];
            if (
              other.lane.axis === v.lane.axis &&
              other.lane.dir === v.lane.dir &&
              Math.abs(other.lane.fixedCoord - v.lane.fixedCoord) < 2.2
            ) {
              const gap = (other.coord - v.coord) * v.lane.dir;
              const safeGap = v.built.halfLength + other.built.halfLength + 4.2;
              if (gap > 0 && gap < safeGap) {
                mustStop = true;
                break;
              }
            }
          }
        }

        const targetSpeed = mustStop ? 0 : v.lane.speed;
        v.currentSpeed += (targetSpeed - v.currentSpeed) * (1 - Math.exp(-6.2 * dt));
        v.coord += v.lane.dir * v.currentSpeed * dt;

        if (v.lane.dir > 0 && v.coord > v.lane.maxRange) v.coord = v.lane.minRange;
        if (v.lane.dir < 0 && v.coord < v.lane.minRange) v.coord = v.lane.maxRange;

        if (v.lane.axis === 'x') {
          v.built.root.position.x = v.coord;
        } else {
          v.built.root.position.z = v.coord;
        }

        for (let w = 0; w < v.built.wheels.length; w++) {
          v.built.wheels[w].rotation.x += v.currentSpeed * dt * 2.2;
        }
        v.built.headlightMat.emissiveIntensity = isNight ? 2.4 : 0.45;
        v.built.taillightMat.emissiveIntensity = mustStop ? 2.8 : isNight ? 1.4 : 0.55;
      }
    },
  };
}

// ============================================================================
// DRIVABLE PLAYER VEHICLE MANAGER (USES USER GARAGE CUSTOMIZATIONS IN-WORLD!)
// ============================================================================

interface ActiveVehicleEntity {
  spec: VehicleSpawnSpec;
  mesh: VehicleMeshHandles;
  beaconRing: THREE.Mesh;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  steerAngle: number;
  altitudeOffset: number;
  rotorSpin: number;
}

export class WorldVehicleManager {
  public readonly group = new THREE.Group();
  private entities: ActiveVehicleEntity[] = [];
  private activeVehicle: ActiveVehicleEntity | null = null;
  private playableRadius = 100;

  public loadRegionVehicles(
    spawns: VehicleSpawnSpec[],
    region: LoadedRegionInstance,
    playableRadius: number,
    castShadow: boolean,
    garageConfigs?: Partial<Record<VehicleCategoryId, VehicleCustomizationProfile>>
  ): WorldInteractable[] {
    this.clear();
    this.playableRadius = playableRadius;
    const interactables: WorldInteractable[] = [];

    for (const spec of spawns) {
      const customConfig = garageConfigs?.[spec.type as VehicleCategoryId];
      const built = buildVehicleMesh(
        spec.type,
        spec.colorHex ?? spec.bodyHex ?? '#38BDF8',
        spec.accentHex,
        castShadow,
        customConfig
      );
      const y = spec.waterOnly
        ? -0.32
        : Math.max(region.sampleHeight(spec.x, spec.z), 0.04);
      built.root.position.set(spec.x, y, spec.z);
      built.root.rotation.y = spec.yaw;
      this.group.add(built.root);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.2, 2.55, 28),
        new THREE.MeshBasicMaterial({
          color: customConfig?.accentColor || spec.accentHex || '#22D3EE',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.45,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.08, 0);
      built.root.add(ring);

      const entity: ActiveVehicleEntity = {
        spec,
        mesh: built,
        beaconRing: ring,
        position: new THREE.Vector3(spec.x, y, spec.z),
        yaw: spec.yaw,
        speed: 0,
        steerAngle: 0,
        altitudeOffset: 0,
        rotorSpin: 0,
      };
      this.entities.push(entity);

      const displayName = customConfig?.customName?.trim() || spec.name;
      interactables.push({
        id: `drive-${spec.id}`,
        title: displayName,
        subtitle:
          spec.type === 'speedboat'
            ? 'Drivable Watercraft · WASD Steer · F Exit'
            : spec.type === 'helicopter'
              ? 'Twin-Turbine Helicopter · Space Climb · C Descend · WASD Fly · F Exit'
              : spec.type === 'aircraft'
                ? 'Hover Skycruiser · Space Climb · C Descend · WASD Fly · F Exit'
                : 'Drivable Vehicle · WASD Drive · Shift Boost · H Horn · F Exit',
        actionLabel:
          spec.type === 'speedboat'
            ? `Board ${displayName}`
            : spec.type === 'helicopter' || spec.type === 'aircraft'
              ? `Pilot ${displayName}`
              : `Drive ${displayName}`,
        kind: 'vehicle',
        vehicleId: spec.id,
        x: spec.x,
        y: y + 1.0,
        z: spec.z,
        radius: 4.8,
        bodyText: `Take control of the ${displayName}. Use WASD/Arrows to drive, Shift for boost, H for horn, Space to brake (or climb in aerial craft), and F to exit.`,
      });
    }

    return interactables;
  }

  public clear(): void {
    this.activeVehicle = null;
    this.entities = [];
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
      disposeSceneSubtree(child);
    }
  }

  public isDriving(): boolean {
    return this.activeVehicle !== null;
  }

  public getActiveVehicleInfo(): {
    id: string;
    name: string;
    type: VehicleTypeId;
    speedKmh: number;
    position: THREE.Vector3;
    yaw: number;
    seatHeight: number;
    altitude: number;
  } | null {
    if (!this.activeVehicle) return null;
    return {
      id: this.activeVehicle.spec.id,
      name: this.activeVehicle.spec.name,
      type: this.activeVehicle.spec.type,
      speedKmh: Math.round(Math.abs(this.activeVehicle.speed) * 3.6),
      position: this.activeVehicle.position,
      yaw: this.activeVehicle.yaw,
      seatHeight: this.activeVehicle.mesh.seatHeight,
      altitude: Math.round(this.activeVehicle.altitudeOffset * 10) / 10,
    };
  }

  public enterVehicleById(vehicleId: string): boolean {
    const found = this.entities.find((e) => e.spec.id === vehicleId);
    if (!found) return false;
    this.activeVehicle = found;
    found.beaconRing.visible = false;
    return true;
  }

  public enterNearest(playerPos: THREE.Vector3): boolean {
    let best: ActiveVehicleEntity | null = null;
    let bestDist = 5.8;
    for (const e of this.entities) {
      const d = Math.hypot(e.position.x - playerPos.x, e.position.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    if (!best) return false;
    this.activeVehicle = best;
    best.beaconRing.visible = false;
    return true;
  }

  public exitVehicle(
    region: LoadedRegionInstance
  ): { x: number; y: number; z: number; yaw: number } | null {
    const v = this.activeVehicle;
    if (!v) return null;
    v.speed = 0;
    v.beaconRing.visible = true;
    // Gently ground aircraft/helicopter on exit so it doesn't float out of reach
    if (v.spec.type === 'helicopter' || v.spec.type === 'aircraft') {
      v.altitudeOffset = 0;
      const gy = Math.max(region.sampleHeight(v.position.x, v.position.z), 0.15);
      v.position.y = gy;
      v.mesh.root.position.y = gy;
      v.mesh.root.rotation.x = 0;
      v.mesh.root.rotation.z = 0;
    }
    this.activeVehicle = null;

    const isClearExit = (tx: number, tz: number): boolean => {
      const margin = 0.85;
      for (let i = 0; i < region.boxColliders.length; i++) {
        const b = region.boxColliders[i];
        if (tx + margin > b.minX && tx - margin < b.maxX && tz + margin > b.minZ && tz - margin < b.maxZ) {
          return false;
        }
      }
      for (let i = 0; i < region.circleColliders.length; i++) {
        const c = region.circleColliders[i];
        if (Math.hypot(tx - c.x, tz - c.z) < c.radius + margin) {
          return false;
        }
      }
      return true;
    };

    const candidates: [number, number][] = v.spec.waterOnly
      ? [
          [v.spec.x + 2.6, v.spec.z],
          [v.position.x + Math.cos(v.yaw) * 2.8, v.position.z - Math.sin(v.yaw) * 2.8],
          [v.position.x - Math.cos(v.yaw) * 2.8, v.position.z + Math.sin(v.yaw) * 2.8],
        ]
      : [
          [v.position.x + Math.cos(v.yaw) * 2.8, v.position.z - Math.sin(v.yaw) * 2.8],
          [v.position.x - Math.cos(v.yaw) * 2.8, v.position.z + Math.sin(v.yaw) * 2.8],
          [v.position.x - Math.sin(v.yaw) * 3.4, v.position.z - Math.cos(v.yaw) * 3.4],
          [v.position.x + Math.sin(v.yaw) * 3.4, v.position.z + Math.cos(v.yaw) * 3.4],
          [v.position.x + Math.cos(v.yaw) * 4.5, v.position.z - Math.sin(v.yaw) * 4.5],
          [v.position.x - Math.cos(v.yaw) * 4.5, v.position.z + Math.sin(v.yaw) * 4.5],
        ];

    let safeX = candidates[0][0];
    let safeZ = candidates[0][1];
    for (let i = 0; i < candidates.length; i++) {
      const [cx, cz] = candidates[i];
      if (isClearExit(cx, cz)) {
        safeX = cx;
        safeZ = cz;
        break;
      }
    }
    return {
      x: safeX,
      y: Math.max(region.sampleHeight(safeX, safeZ), 0.12),
      z: safeZ,
      yaw: v.yaw,
    };
  }

  public update(
    dt: number,
    elapsed: number,
    keys: Set<string>,
    joyX: number,
    joyY: number,
    mobileSprint: boolean,
    region: LoadedRegionInstance,
    interactables: WorldInteractable[],
    isNight: boolean
  ): void {
    for (const e of this.entities) {
      e.mesh.headlightMat.emissiveIntensity = isNight ? 2.5 : 0.55;
      if (e !== this.activeVehicle) {
        e.beaconRing.rotation.z = elapsed * 0.9;
        if (e.spec.waterOnly) {
          e.mesh.root.position.y = e.position.y + Math.sin(elapsed * 2.1 + e.spec.x) * 0.08;
        }
        // Wind down helicopter rotors gently when parked
        if (e.mesh.mainRotor && e.rotorSpin > 0.05) {
          e.rotorSpin *= Math.exp(-1.5 * dt);
          e.mesh.mainRotor.rotation.y += e.rotorSpin * dt;
          if (e.mesh.tailRotor) e.mesh.tailRotor.rotation.x += e.rotorSpin * 1.8 * dt;
        }
      }
    }

    const v = this.activeVehicle;
    if (!v) return;

    const fwdInput =
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
      joyY;
    const steerInput =
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) -
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
      joyX;
    const boosting = keys.has('ShiftLeft') || keys.has('ShiftRight') || mobileSprint;
    const isBoat = v.spec.type === 'speedboat';
    const isHeli = v.spec.type === 'helicopter';
    const isAircraft = v.spec.type === 'aircraft';
    const isAerial = isHeli || isAircraft;
    const braking = !isAerial && keys.has('Space');

    const maxFwd =
      v.spec.type === 'supercar' || isAerial
        ? boosting
          ? 36
          : 25
        : v.spec.type === 'sports-car' || v.spec.type === 'motorcycle'
          ? boosting
            ? 28
            : 20
          : v.spec.type === 'speedboat'
            ? boosting
              ? 24
              : 17
            : v.spec.type === 'bicycle'
              ? boosting
                ? 14
                : 10
              : v.spec.type === 'transit-bus' || v.spec.type === 'cargo-truck'
                ? boosting
                  ? 19
                  : 13.5
                : boosting
                  ? 22
                  : 15.5;
    const maxRev = isAerial ? -12 : -8.5;
    const accel = boosting ? 24 : 15;
    const drag = isBoat || isAerial ? 2.2 : 3.8;

    if (braking) {
      v.speed *= Math.exp(-9.5 * dt);
      v.mesh.taillightMat.emissiveIntensity = 3.0;
    } else {
      v.mesh.taillightMat.emissiveIntensity = fwdInput < 0 ? 2.4 : isNight ? 1.4 : 0.55;
      if (Math.abs(fwdInput) > 0.05) {
        v.speed = THREE.MathUtils.clamp(v.speed + fwdInput * accel * dt, maxRev, maxFwd);
      } else {
        v.speed *= Math.exp(-drag * dt);
        if (Math.abs(v.speed) < 0.08) v.speed = 0;
      }
    }

    // Helicopters & VTOL aircraft can yaw smoothly even while hovering in place!
    const speedRatio = isAerial ? 1.0 : Math.min(1, Math.abs(v.speed) / 4.2);
    const turnSign = isAerial || v.speed >= -0.05 ? 1 : -1;
    const turnRate = (isAerial ? 1.75 : isBoat ? 1.9 : 2.35) * steerInput * speedRatio * turnSign;
    v.yaw += turnRate * dt;
    v.steerAngle += (steerInput * 0.45 - v.steerAngle) * (1 - Math.exp(-10 * dt));

    if (v.mesh.steeringWheel) {
      v.mesh.steeringWheel.rotation.z = v.steerAngle * 2.2;
    }

    const nextX = v.position.x + Math.sin(v.yaw) * v.speed * dt;
    const nextZ = v.position.z + Math.cos(v.yaw) * v.speed * dt;

    let blocked = false;
    if (Math.hypot(nextX, nextZ) > this.playableRadius - 2.5) {
      blocked = true;
    }
    if (!blocked && v.spec.waterOnly) {
      if (region.sampleHeight(nextX, nextZ) > 0.25) {
        blocked = true;
      }
    } else if (!blocked && !isAerial) {
      if (region.isBlockedWater && region.isBlockedWater(nextX, nextZ)) {
        blocked = true;
      }
      const r = v.mesh.halfWidth;
      for (let i = 0; i < region.boxColliders.length && !blocked; i++) {
        const b = region.boxColliders[i];
        if (
          nextX + r > b.minX &&
          nextX - r < b.maxX &&
          nextZ + r > b.minZ &&
          nextZ - r < b.maxZ
        ) {
          blocked = true;
        }
      }
      for (let i = 0; i < region.circleColliders.length && !blocked; i++) {
        const c = region.circleColliders[i];
        if (Math.hypot(nextX - c.x, nextZ - c.z) < c.radius + r) {
          blocked = true;
        }
      }
    }

    if (blocked) {
      v.speed *= -0.25;
    } else {
      v.position.x = nextX;
      v.position.z = nextZ;
    }

    if (isBoat) {
      v.position.y = -0.28 + Math.sin(elapsed * 3.8) * 0.06;
    } else if (isAerial) {
      // Real vertical altitude flight controls: Space ascends, C/Ctrl descends!
      const climbing = keys.has('Space');
      const descending = keys.has('KeyC') || keys.has('ControlLeft');
      const climbSpeed = isHeli ? 11.5 : 10.0;
      if (climbing) {
        v.altitudeOffset = Math.min(44, v.altitudeOffset + climbSpeed * dt);
      } else if (descending) {
        v.altitudeOffset = Math.max(0, v.altitudeOffset - climbSpeed * dt);
      } else if (isAircraft && v.altitudeOffset < 1.8) {
        v.altitudeOffset = THREE.MathUtils.damp(v.altitudeOffset, 1.8, 4, dt);
      }

      const groundBelow = Math.max(region.sampleHeight(v.position.x, v.position.z), 0.1);
      const bob = v.altitudeOffset > 0.35 ? Math.sin(elapsed * 2.5) * 0.14 : 0;
      const targetY = groundBelow + v.altitudeOffset + bob;
      v.position.y += (targetY - v.position.y) * (1 - Math.exp(-7 * dt));

      // Spin main & tail rotors energetically when piloted
      if (v.mesh.mainRotor) {
        v.rotorSpin = THREE.MathUtils.damp(v.rotorSpin, 22, 4.5, dt);
        v.mesh.mainRotor.rotation.y += v.rotorSpin * dt;
      }
      if (v.mesh.tailRotor) {
        v.mesh.tailRotor.rotation.x += v.rotorSpin * 1.9 * dt;
      }
    } else {
      const groundY = region.sampleHeight(v.position.x, v.position.z);
      v.position.y += (groundY - v.position.y) * (1 - Math.exp(-14 * dt));
    }

    v.mesh.root.position.copy(v.position);
    v.mesh.root.rotation.y = v.yaw;
    v.mesh.root.rotation.x = isAerial ? THREE.MathUtils.clamp((v.speed / maxFwd) * 0.16, -0.14, 0.18) : 0;
    v.mesh.root.rotation.z = isAerial
      ? -v.steerAngle * 0.24
      : -v.steerAngle * Math.min(1, Math.abs(v.speed) / 14) * (v.spec.type === 'motorcycle' ? 0.34 : 0.08);

    for (let w = 0; w < v.mesh.wheels.length; w++) {
      v.mesh.wheels[w].rotation.x += v.speed * dt * 2.4;
    }

    const inter = interactables.find((it) => it.vehicleId === v.spec.id);
    if (inter) {
      inter.x = v.position.x;
      inter.y = v.position.y + 1.0;
      inter.z = v.position.z;
    }
  }
}
