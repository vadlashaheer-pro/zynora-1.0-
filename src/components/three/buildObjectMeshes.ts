import * as THREE from 'three';
import type { BuildCatalogId } from '../../types/zynoraWorld';

function setShadows(group: THREE.Object3D) {
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/**
 * Creates a composite 3–12 part procedural 3D model for any of the 28 Zynora World
 * Build Mode catalog items, grounded cleanly at y = 0.
 */
export function createBuildObjectMesh(
  catalogId: BuildCatalogId,
  colorHex: string,
  isGhost = false
): THREE.Group {
  const group = new THREE.Group();
  group.userData.catalogId = catalogId;

  const mainMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.62,
    metalness: 0.08,
    transparent: isGhost,
    opacity: isGhost ? 0.52 : 1,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#8D5B3C',
    roughness: 0.78,
    metalness: 0.04,
    transparent: isGhost,
    opacity: isGhost ? 0.52 : 1,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8',
    roughness: 0.82,
    metalness: 0.06,
    transparent: isGhost,
    opacity: isGhost ? 0.52 : 1,
  });
  const metalMat = new THREE.MeshPhysicalMaterial({
    color: '#CBD5E1',
    roughness: 0.25,
    metalness: 0.85,
    transparent: isGhost,
    opacity: isGhost ? 0.52 : 1,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#BAE6FD',
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: isGhost ? 0.35 : 0.62,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#FDE68A',
    emissive: '#F59E0B',
    emissiveIntensity: isGhost ? 0.25 : 0.9,
    roughness: 0.2,
    transparent: isGhost,
    opacity: isGhost ? 0.5 : 1,
  });

  switch (catalogId) {
    // ================= STRUCTURES =================
    case 'wall-modern': {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.0, 0.34), mainMat);
      panel.position.y = 1.5;
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.26, 0.42), stoneMat);
      base.position.y = 0.13;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.16, 0.42), stoneMat);
      cap.position.y = 3.04;
      group.add(panel, base, cap);
      break;
    }
    case 'floor-tile': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 4.0), mainMat);
      deck.position.y = 0.11;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(4.12, 0.12, 4.12), stoneMat);
      trim.position.y = 0.06;
      group.add(trim, deck);
      break;
    }
    case 'pitched-roof': {
      const prism = new THREE.Mesh(new THREE.ConeGeometry(3.0, 1.85, 4), mainMat);
      prism.rotation.y = Math.PI / 4;
      prism.position.y = 0.92;
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 4.2), woodMat);
      ridge.position.y = 0.08;
      group.add(ridge, prism);
      break;
    }
    case 'doorway-frame': {
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.0, 0.36), stoneMat);
      postL.position.set(-1.35, 1.5, 0);
      const postR = postL.clone();
      postR.position.x = 1.35;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.65, 0.38), stoneMat);
      lintel.position.set(0, 2.7, 0);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.68, 2.35, 0.16), mainMat);
      door.position.set(0, 1.18, 0);
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), metalMat);
      handle.position.set(0.62, 1.12, 0.12);
      group.add(postL, postR, lintel, door, handle);
      break;
    }
    case 'window-wall': {
      const sill = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 0.34), mainMat);
      sill.position.y = 0.5;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.55, 0.34), mainMat);
      topBar.position.y = 2.75;
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.5, 0.34), mainMat);
      sideL.position.set(-1.52, 1.75, 0);
      const sideR = sideL.clone();
      sideR.position.x = 1.52;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.48, 0.08), glassMat);
      pane.position.y = 1.75;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.14), metalMat);
      mullion.position.y = 1.75;
      group.add(sill, topBar, sideL, sideR, pane, mullion);
      break;
    }
    case 'timber-stairs': {
      for (let i = 0; i < 6; i++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.32, 0.44), mainMat);
        step.position.set(0, 0.16 + i * 0.32, 1.1 - i * 0.42);
        group.add(step);
      }
      for (const s of [-0.95, 0.95]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.75), woodMat);
        rail.position.set(s, 1.65, 0.05);
        rail.rotation.x = -0.62;
        group.add(rail);
      }
      break;
    }
    case 'garden-fence': {
      for (let i = -2; i <= 2; i++) {
        const picket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.12), mainMat);
        picket.position.set(i * 0.58, 0.58, 0);
        group.add(picket);
      }
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.1), woodMat);
      railTop.position.y = 0.88;
      const railBot = railTop.clone();
      railBot.position.y = 0.36;
      group.add(railTop, railBot);
      break;
    }
    case 'arch-gate': {
      for (const s of [-1.45, 1.45]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.1, 0.55), mainMat);
        pillar.position.set(s, 1.55, 0);
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), glowMat);
        lantern.position.set(s, 3.3, 0);
        group.add(pillar, lantern);
      }
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.24, 10, 24, Math.PI),
        mainMat
      );
      arch.position.y = 2.6;
      group.add(arch);
      break;
    }

    // ================= FURNITURE =================
    case 'cozy-bed': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 2.5), woodMat);
      frame.position.y = 0.22;
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.28, 2.34), stoneMat);
      mattress.position.y = 0.5;
      const quilt = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.16, 1.65), mainMat);
      quilt.position.set(0, 0.6, 0.3);
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.15, 0.16), woodMat);
      headboard.position.set(0, 0.72, -1.2);
      for (const sx of [-0.46, 0.46]) {
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.42), glassMat);
        pillow.position.set(sx, 0.72, -0.82);
        group.add(pillow);
      }
      group.add(frame, mattress, quilt, headboard);
      break;
    }
    case 'lounge-sofa': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 1.0), mainMat);
      base.position.y = 0.36;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.64, 0.24), mainMat);
      back.position.set(0, 0.78, -0.38);
      for (const sx of [-1.1, 1.1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 1.0), mainMat);
        arm.position.set(sx, 0.56, 0);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.18, 8), woodMat);
        leg.position.set(sx * 0.9, 0.09, 0.35);
        const legB = leg.clone();
        legB.position.z = -0.35;
        group.add(arm, leg, legB);
      }
      group.add(base, back);
      break;
    }
    case 'dining-table': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.35), mainMat);
      top.position.y = 0.88;
      for (const [lx, lz] of [
        [-0.95, -0.52],
        [0.95, -0.52],
        [-0.95, 0.52],
        [0.95, 0.52],
      ]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.11), woodMat);
        leg.position.set(lx, 0.42, lz);
        group.add(leg);
      }
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.28, 12), glassMat);
      vase.position.y = 1.08;
      group.add(top, vase);
      break;
    }
    case 'accent-chair': {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.18, 16), mainMat);
      seat.position.y = 0.48;
      const back = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.52, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7),
        mainMat
      );
      back.position.y = 0.76;
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, 0.42, 12), metalMat);
      pedestal.position.y = 0.21;
      group.add(seat, back, pedestal);
      break;
    }
    case 'bookshelf-unit': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.25, 0.48), mainMat);
      frame.position.y = 1.12;
      const bookColors = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#A855F7'];
      for (let row = 0; row < 4; row++) {
        for (let b = 0; b < 5; b++) {
          const bMat = new THREE.MeshStandardMaterial({
            color: bookColors[(row + b) % bookColors.length],
            roughness: 0.7,
            transparent: isGhost,
            opacity: isGhost ? 0.5 : 1,
          });
          const book = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.32), bMat);
          book.position.set(-0.48 + b * 0.24, 0.35 + row * 0.5, 0.12);
          group.add(book);
        }
      }
      group.add(frame);
      break;
    }
    case 'storage-cabinet': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.92, 0.58), mainMat);
      body.position.y = 0.52;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.08, 0.64), woodMat);
      top.position.y = 1.0;
      for (const sx of [-0.45, 0.45]) {
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.06), metalMat);
        pull.position.set(sx, 0.72, 0.31);
        group.add(pull);
      }
      group.add(body, top);
      break;
    }
    case 'floor-lamp': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 16), metalMat);
      base.position.y = 0.04;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.85, 10), metalMat);
      pole.position.y = 0.96;
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 0.42, 16), mainMat);
      shade.position.y = 1.9;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), glowMat);
      bulb.position.y = 1.82;
      group.add(base, pole, shade, bulb);
      break;
    }

    // ================= OUTDOOR =================
    case 'oak-tree': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.3, 10), woodMat);
      trunk.position.y = 1.15;
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), mainMat);
      crown1.position.set(0, 3.05, 0);
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), mainMat);
      crown2.position.set(0.8, 2.6, 0.4);
      const crown3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), mainMat);
      crown3.position.set(-0.75, 2.7, -0.35);
      group.add(trunk, crown1, crown2, crown3);
      break;
    }
    case 'pine-tree': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.6, 8), woodMat);
      trunk.position.y = 0.8;
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(1.45 - i * 0.34, 1.75 - i * 0.2, 8),
          mainMat
        );
        cone.position.y = 1.9 + i * 1.05;
        group.add(cone);
      }
      group.add(trunk);
      break;
    }
    case 'flower-bed': {
      const planter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 1.25), stoneMat);
      planter.position.y = 0.18;
      const soil = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 1.08), woodMat);
      soil.position.y = 0.36;
      const leafMat = new THREE.MeshStandardMaterial({
        color: '#22C55E',
        roughness: 0.75,
        transparent: isGhost,
        opacity: isGhost ? 0.5 : 1,
      });
      for (let i = 0; i < 8; i++) {
        const fx = -0.72 + (i % 4) * 0.48;
        const fz = i < 4 ? -0.25 : 0.25;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 6), leafMat);
        stem.position.set(fx, 0.56, fz);
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mainMat);
        bloom.position.set(fx, 0.74, fz);
        group.add(stem, bloom);
      }
      group.add(planter, soil);
      break;
    }
    case 'stone-fountain': {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.8, 0.55, 20), stoneMat);
      basin.position.y = 0.28;
      const water = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.1, 20), mainMat);
      water.position.y = 0.52;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.6, 14), stoneMat);
      col.position.y = 1.1;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.35, 0.32, 18), stoneMat);
      bowl.position.y = 1.85;
      const spire = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mainMat);
      spire.position.y = 2.15;
      group.add(basin, water, col, bowl, spire);
      break;
    }
    case 'park-bench': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.6), mainMat);
      seat.position.y = 0.52;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.46, 0.1), mainMat);
      back.position.set(0, 0.86, -0.25);
      back.rotation.x = -0.14;
      for (const sx of [-0.85, 0.85]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.54), metalMat);
        leg.position.set(sx, 0.26, 0);
        group.add(leg);
      }
      group.add(seat, back);
      break;
    }
    case 'street-lamp': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.42, 12), metalMat);
      base.position.y = 0.21;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.6, 12), metalMat);
      post.position.y = 2.0;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.1), metalMat);
      arm.position.set(0.32, 3.7, 0);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), glowMat);
      globe.position.set(0.62, 3.55, 0);
      group.add(base, post, arm, globe);
      break;
    }
    case 'garden-pergola': {
      for (const [px, pz] of [
        [-1.7, -1.7],
        [1.7, -1.7],
        [-1.7, 1.7],
        [1.7, 1.7],
      ]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 0.22), mainMat);
        post.position.set(px, 1.45, pz);
        group.add(post);
      }
      for (let i = -2; i <= 2; i++) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.16, 0.16), mainMat);
        beam.position.set(0, 2.96, i * 0.78);
        group.add(beam);
      }
      const vineMat = new THREE.MeshStandardMaterial({
        color: '#16A34A',
        roughness: 0.8,
        transparent: isGhost,
        opacity: isGhost ? 0.5 : 1,
      });
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.12, 3.5), vineMat);
      canopy.position.y = 3.1;
      group.add(canopy);
      break;
    }

    // ================= SPECIAL STRUCTURES =================
    case 'castle-tower': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.95, 5.2, 16), stoneMat);
      base.position.y = 2.6;
      const parapet = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 1.78, 0.65, 16), stoneMat);
      parapet.position.y = 5.4;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.05, 3.2, 16), mainMat);
      spire.position.y = 7.3;
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.06), glowMat);
      flag.position.set(0.45, 9.1, 0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), metalMat);
      pole.position.y = 9.0;
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.3), woodMat);
      door.position.set(0, 0.95, 1.78);
      group.add(base, parapet, spire, pole, flag, door);
      break;
    }
    case 'arcane-spire': {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.65, 0.7, 8), stoneMat);
      plinth.position.y = 0.35;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), mainMat);
      crystal.scale.set(0.7, 2.3, 0.7);
      crystal.position.y = 3.2;
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.07, 10, 28), glowMat);
      ring1.position.y = 3.1;
      ring1.rotation.x = Math.PI / 2 - 0.3;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 10, 28), glowMat);
      ring2.position.y = 4.3;
      ring2.rotation.x = Math.PI / 2 + 0.35;
      group.add(plinth, crystal, ring1, ring2);
      break;
    }
    case 'timber-bridge': {
      for (let i = -3; i <= 3; i++) {
        const yArc = Math.cos((i / 3.5) * (Math.PI / 2)) * 0.65;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.64), mainMat);
        plank.position.set(0, 0.2 + yArc, i * 0.7);
        group.add(plank);
      }
      for (const sx of [-1.05, 1.05]) {
        for (const sz of [-2.0, 0, 2.0]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), woodMat);
          post.position.set(sx, 0.8 + (sz === 0 ? 0.55 : 0.1), sz);
          group.add(post);
        }
      }
      break;
    }
    case 'market-stall': {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.05, 1.2), woodMat);
      counter.position.y = 0.52;
      for (const sx of [-1.38, 1.38]) {
        for (const sz of [-0.52, 0.52]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 8), woodMat);
          post.position.set(sx, 1.3, sz);
          group.add(post);
        }
      }
      const awning = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 1.85), mainMat);
      awning.position.set(0, 2.65, 0.08);
      awning.rotation.x = 0.18;
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.65), glowMat);
      crate.position.set(-0.7, 1.28, 0);
      group.add(counter, awning, crate);
      break;
    }
    case 'windmill-plot': {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.34, 3.6), woodMat);
      bed.position.y = 0.17;
      const soil = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.14, 3.3), stoneMat);
      soil.position.y = 0.34;
      for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
          const crop = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 6), mainMat);
          crop.position.set(r * 0.95, 0.78, c * 0.95);
          group.add(crop);
        }
      }
      group.add(bed, soil);
      break;
    }
    case 'community-gazebo': {
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.45, 0.32, 6), stoneMat);
      floor.position.y = 0.16;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.8, 10), woodMat);
        post.position.set(Math.cos(a) * 2.0, 1.65, Math.sin(a) * 2.0);
        group.add(post);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 1.55, 6), mainMat);
      roof.position.y = 3.78;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), glowMat);
      orb.position.y = 2.85;
      group.add(floor, roof, orb);
      break;
    }
  }

  if (!isGhost) {
    setShadows(group);
  }
  return group;
}

export function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) m?.dispose();
    }
  });
}
