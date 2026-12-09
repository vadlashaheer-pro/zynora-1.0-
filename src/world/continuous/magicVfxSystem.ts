import * as THREE from 'three';
import type { MagicSpellId } from './livingUniverseState';

// ============================================================================
// ZYNORA LIVING FANTASY UNIVERSE — 3D ELEMENTAL MAGIC VFX & LIGHT SYSTEM
// Real 3D spell projectiles, expanding elemental rings, and an orbiting
// Starlight Orb PointLight that genuinely illuminates dark nights & caves.
// ============================================================================

interface ActiveProjectile {
  mesh: THREE.Group;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  color: string;
}

interface ActiveWaveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

export class WorldMagicVfxManager {
  public readonly group = new THREE.Group();

  private projectiles: ActiveProjectile[] = [];
  private rings: ActiveWaveRing[] = [];
  private castFlashLight: THREE.PointLight;
  private flashDecay = 0;

  // Orbiting Starlight Orb (lights caves & dark nights!)
  private starlightGroup: THREE.Group;
  private starlightLight: THREE.PointLight;
  private starlightRemaining = 0;

  private sharedSphereGeo = new THREE.IcosahedronGeometry(0.26, 1);
  private sharedHaloGeo = new THREE.SphereGeometry(0.46, 10, 8);
  private sharedRingGeo = new THREE.RingGeometry(0.55, 1.0, 28);

  constructor() {
    this.sharedRingGeo.rotateX(-Math.PI / 2);

    this.castFlashLight = new THREE.PointLight('#F97316', 0, 22, 1.6);
    this.group.add(this.castFlashLight);

    // Persistent orbiting Starlight Orb rig (toggled visible when cast)
    this.starlightGroup = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 1),
      new THREE.MeshBasicMaterial({ color: '#FEF08A' })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 12, 10),
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      })
    );
    this.starlightLight = new THREE.PointLight('#FEF3C7', 0, 26, 1.35);
    this.starlightGroup.add(core, halo, this.starlightLight);
    this.starlightGroup.visible = false;
    this.group.add(this.starlightGroup);
  }

  public spawnSpellCast(
    spellId: MagicSpellId,
    origin: THREE.Vector3,
    yaw: number,
    pitch: number
  ): void {
    const colorHex =
      spellId === 'ember-bolt'
        ? '#F97316'
        : spellId === 'frost-nova'
          ? '#38BDF8'
          : spellId === 'verdant-bloom'
            ? '#34D399'
            : '#FDE047';

    // Real dynamic light flash at caster position
    this.castFlashLight.color.set(colorHex);
    this.castFlashLight.position.set(origin.x, origin.y + 1.5, origin.z);
    this.castFlashLight.intensity = 4.2;
    this.flashDecay = 0.45;

    if (spellId === 'ember-bolt') {
      const boltGroup = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });
      const shellMat = new THREE.MeshBasicMaterial({
        color: '#F97316',
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      const core = new THREE.Mesh(this.sharedSphereGeo, coreMat);
      const shell = new THREE.Mesh(this.sharedHaloGeo, shellMat);
      boltGroup.add(core, shell);
      boltGroup.position.set(
        origin.x + Math.sin(yaw) * 0.9,
        origin.y + 1.45,
        origin.z + Math.cos(yaw) * 0.9
      );
      this.group.add(boltGroup);
      const cosP = Math.cos(pitch);
      const speed = 28;
      this.projectiles.push({
        mesh: boltGroup,
        velocity: new THREE.Vector3(
          Math.sin(yaw) * cosP * speed,
          Math.sin(pitch) * speed * 0.65,
          Math.cos(yaw) * cosP * speed
        ),
        life: 0,
        maxLife: 1.0,
        color: colorHex,
      });
      return;
    }

    if (spellId === 'frost-nova' || spellId === 'verdant-bloom') {
      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(this.sharedRingGeo, ringMat);
      ring.position.set(origin.x, origin.y + 0.16, origin.z);
      this.group.add(ring);
      this.rings.push({
        mesh: ring,
        life: 0,
        maxLife: 0.72,
        maxScale: spellId === 'frost-nova' ? 9.5 : 12.0,
      });
      return;
    }

    if (spellId === 'starlight-orb') {
      this.starlightRemaining = 25;
      this.starlightGroup.visible = true;
      this.starlightLight.intensity = 3.2;
      this.starlightGroup.position.set(origin.x, origin.y + 2.1, origin.z);
    }
  }

  public isStarlightActive(): boolean {
    return this.starlightRemaining > 0;
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    // 1. Cast flash light fade
    if (this.flashDecay > 0) {
      this.flashDecay = Math.max(0, this.flashDecay - dt);
      this.castFlashLight.intensity = (this.flashDecay / 0.45) * 4.2;
    } else if (this.castFlashLight.intensity > 0) {
      this.castFlashLight.intensity = 0;
    }

    // 2. Orbiting Starlight Orb
    if (this.starlightRemaining > 0) {
      this.starlightRemaining = Math.max(0, this.starlightRemaining - dt);
      const orbitA = elapsed * 1.85;
      this.starlightGroup.position.set(
        playerPos.x + Math.cos(orbitA) * 1.35,
        playerPos.y + 2.25 + Math.sin(elapsed * 3.2) * 0.2,
        playerPos.z + Math.sin(orbitA) * 1.35
      );
      this.starlightGroup.rotation.y = elapsed * 2.5;
      const fade = this.starlightRemaining < 3 ? this.starlightRemaining / 3 : 1;
      this.starlightLight.intensity = 3.2 * fade;
      if (this.starlightRemaining <= 0) {
        this.starlightGroup.visible = false;
        this.starlightLight.intensity = 0;
      }
    }

    // 3. Fireball / Ember projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.rotation.y += dt * 8;
      p.mesh.rotation.x += dt * 5;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        p.mesh.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
            else o.material?.dispose();
          }
        });
        this.projectiles.splice(i, 1);
      }
    }

    // 4. Expanding Frost / Nature AoE rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      const t = Math.min(1, r.life / r.maxLife);
      const scale = 0.8 + t * r.maxScale;
      r.mesh.scale.set(scale, 1, scale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.82;
      if (r.life >= r.maxLife) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    for (const p of this.projectiles) {
      this.group.remove(p.mesh);
      p.mesh.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material?.dispose();
        }
      });
    }
    this.projectiles.length = 0;
    for (const r of this.rings) {
      this.group.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.rings.length = 0;
    this.starlightGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry?.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material?.dispose();
      }
    });
    this.sharedSphereGeo.dispose();
    this.sharedHaloGeo.dispose();
    this.sharedRingGeo.dispose();
  }
}
