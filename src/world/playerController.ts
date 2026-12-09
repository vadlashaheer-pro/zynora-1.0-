import * as THREE from 'three';
import {
  DEFAULT_CAMERA_SETTINGS,
  type CameraControlSettings,
  type CameraModeId,
  type LoadedRegionInstance,
  type MovementDiagnosticEntry,
  type PlayerLocomotionState,
  type PlayerMovementMode,
  type PlayerTelemetry,
  type VehicleTypeId,
  type WorldBoxCollider,
} from './types';

export interface PlayerControllerConfig {
  playableRadius: number;
  walkSpeed?: number;
  runSpeed?: number;
  sprintSpeed?: number;
  jumpVelocity?: number;
  gravity?: number;
  playerRadius?: number;
  eyeHeight?: number;
}

interface SafeSpotEntry {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

// Module-scope reusable scratch vectors (zero per-frame GC)
const _tpPivot = new THREE.Vector3();
const _tpDesiredPos = new THREE.Vector3();
const _tpLookTarget = new THREE.Vector3();
const _fpEyePos = new THREE.Vector3();
const _fpLookTarget = new THREE.Vector3();
const _blendedPos = new THREE.Vector3();
const _blendedLook = new THREE.Vector3();

const MAX_PHYSICS_SUBSTEP = 1 / 60;
const MAX_SUBSTEPS = 7;
const MAX_HORIZ_SPEED = 16.5;
const MAX_VERT_SPEED = 28.0;
const STEP_UP_HEIGHT = 0.62;
const STEP_DOWN_SNAP = 0.64;
const COYOTE_TIME_SEC = 0.14;
const JUMP_BUFFER_SEC = 0.16;
const DOUBLE_TAP_SPRINT_MS = 320;

function normalizeAngle(rad: number): number {
  if (!Number.isFinite(rad)) return 0;
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * ZYNORA WORLD 3.1 — UNIFIED CHARACTER MOVEMENT, PHYSICS, COLLISION & DUAL CAMERA CONTROLLER
 *
 * Key guarantees:
 *  - Frame-rate independent fixed-substep horizontal & vertical physics (<= 1/60s substeps).
 *  - Multi-pass iterative AABB + Circle depenetration with spatial broadphase & wall-tangent sliding
 *    so characters never snag on corners, freeze on uneven slopes, or flip through thin walls.
 *  - Walkable block/stair step-up & steep-slope climbing support.
 *  - Smooth transitions across Idle, Walk, Run, Sprint, Crouch, Climb, Jump, Fall, Land, Swim & Dive.
 *  - World-Y accurate camera sweep collision (buildings + sandbox blocks + pillars + terrain)
 *    with seamless Third-Person <-> First-Person blending that never interrupts movement.
 *  - Genuine Stuck-Player Detector that NEVER mistakes standing still for being stuck, paired
 *    with a verified ring buffer of obstacle-free dry-land recovery points.
 */
export class WorldPlayerController {
  public readonly position = new THREE.Vector3(0, 2.05, 148);
  public yaw = Math.PI; // Character world facing yaw
  public vy = 0;
  public grounded = true;
  public state: PlayerLocomotionState = 'idle';
  public movementMode: PlayerMovementMode = 'grounded';
  public speed = 0;
  public acceleration = 0;
  public turnRate = 0;
  public lastBlockingColliderId: string | null = null;

  public get inWater(): boolean {
    return this.inWaterNow;
  }

  // Horizontal velocity & smooth sprint ramp (supports Shift + Double-Tap W)
  private velX = 0;
  private velZ = 0;
  private prevSpeed = 0;
  private sprintBlend = 0;
  private doubleTapSprint = false;
  private lastForwardTapMs = 0;

  // Unified camera heading & pitch (shared seamlessly between 3rd & 1st person)
  public camYaw = Math.PI;
  public lookPitch = -0.16; // radians (negative = gently looking down in 3rd-person, framed toward horizon vista)
  public cameraMode: CameraModeId = DEFAULT_CAMERA_SETTINGS.cameraMode;
  public firstPersonBlend = 0; // 0 = full third-person, 1 = full first-person

  // Live camera control settings
  private settings: CameraControlSettings = { ...DEFAULT_CAMERA_SETTINGS };
  public camDistance = DEFAULT_CAMERA_SETTINGS.cameraDistance;
  private safeCamDistance = DEFAULT_CAMERA_SETTINGS.cameraDistance;
  private readonly camCurrentPos = new THREE.Vector3(0, 5, 154);
  private readonly camCurrentLook = new THREE.Vector3(0, 3.5, 148);
  private smoothLookAheadX = 0;
  private smoothLookAheadZ = 0;

  // Locomotion state timers & posture blends
  private airTime = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private landTimer = 0;
  private justLanded = false;
  private isSitting = false;
  private isCrouching = false;
  private isClimbing = false;
  private slopeAngleDeg = 0;
  private crouchBlend = 0;
  private swimBlend = 0;
  private inWaterNow = false;
  private waterExitCooldown = 0;
  private eyeHeight: number;

  // Verified safe dry-land ring buffer for Recover Player & Respawn
  private lastSafePos = new THREE.Vector3(0, 2.05, 148);
  private lastSafeYaw = Math.PI;
  private hasSafePos = false;
  private safeHistory: SafeSpotEntry[] = [];

  // Genuine Stuck Detection & Movement Failure Diagnostic Log
  private stuckTimer = 0;
  private penetrateTimer = 0;
  private stuckCheckAcc = 0;
  private stuckRefX = 0;
  private stuckRefZ = 148;
  private stuckGraceTimer = 0;
  private isStuckFlag = false;
  private stuckReason: string | null = null;
  private diagnostics: MovementDiagnosticEntry[] = [];
  private lastDiagAt = 0;

  // Input flags
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private mobileSprint = false;
  private mobileDive = false;
  private mobileSurface = false;

  private readonly walkSpeed: number;
  private readonly runSpeed: number;
  private readonly sprintSpeed: number;
  private readonly jumpVelocity: number;
  private readonly gravity: number;
  private readonly playerRadius: number;
  private playableRadius: number;

  constructor(config: PlayerControllerConfig) {
    this.playableRadius = config.playableRadius;
    this.walkSpeed = config.walkSpeed ?? 5.6;
    this.runSpeed = config.runSpeed ?? 8.2;
    this.sprintSpeed = config.sprintSpeed ?? 11.2;
    this.jumpVelocity = config.jumpVelocity ?? 7.8;
    this.gravity = config.gravity ?? 21.5;
    this.playerRadius = config.playerRadius ?? 0.38;
    this.eyeHeight = config.eyeHeight ?? 1.58;
  }

  public setPlayableRadius(radius: number): void {
    this.playableRadius = radius;
  }

  public setEyeHeight(height: number): void {
    this.eyeHeight = THREE.MathUtils.clamp(height, 1.32, 1.92);
  }

  public setSitting(sitting: boolean): void {
    this.isSitting = sitting;
    if (sitting) {
      this.isCrouching = false;
      this.clearStuckState();
    }
  }

  public sitAt(x: number, y: number, z: number, yaw: number): void {
    this.position.set(x, y, z);
    this.yaw = normalizeAngle(yaw);
    this.velX = 0;
    this.velZ = 0;
    this.speed = 0;
    this.vy = 0;
    this.grounded = true;
    this.isCrouching = false;
    this.isSitting = true;
    this.state = 'sit';
    this.clearStuckState();
  }

  public toggleCrouch(): boolean {
    if (this.inWaterNow) return false;
    if (this.isSitting) this.isSitting = false;
    this.isCrouching = !this.isCrouching;
    return this.isCrouching;
  }

  public setMobileSwimInput(dive: boolean, surface: boolean): void {
    this.mobileDive = dive;
    this.mobileSurface = surface;
  }

  public clearStuckState(): void {
    this.stuckTimer = 0;
    this.penetrateTimer = 0;
    this.stuckCheckAcc = 0;
    this.stuckRefX = this.position.x;
    this.stuckRefZ = this.position.z;
    this.isStuckFlag = false;
    this.stuckReason = null;
  }

  public recordDiagnostic(reason: string, modeOverride?: PlayerMovementMode): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastDiagAt < 450 && this.diagnostics.length > 0 && this.diagnostics[this.diagnostics.length - 1].reason === reason) {
      return;
    }
    this.lastDiagAt = now;
    this.diagnostics.push({
      timestamp: Date.now(),
      mode: modeOverride ?? this.movementMode,
      reason,
      x: Math.round(this.position.x * 10) / 10,
      y: Math.round(this.position.y * 10) / 10,
      z: Math.round(this.position.z * 10) / 10,
      activeKeys: Array.from(this.keys),
    });
    if (this.diagnostics.length > 25) {
      this.diagnostics.shift();
    }
  }

  public getDiagnostics(): MovementDiagnosticEntry[] {
    return this.diagnostics.slice(-12);
  }

  public getLastSafePosition(): { x: number; y: number; z: number; yaw: number } | null {
    if (!this.hasSafePos) return null;
    return {
      x: this.lastSafePos.x,
      y: this.lastSafePos.y,
      z: this.lastSafePos.z,
      yaw: this.lastSafeYaw,
    };
  }

  /**
   * Picks the best verified obstacle-free dry-land recovery spot from recent travel history
   * (preferring a spot clearly clear of the current stuck location when available).
   */
  public getSafePositionForRecovery(): { x: number; y: number; z: number; yaw: number } | null {
    for (let i = this.safeHistory.length - 1; i >= 0; i--) {
      const spot = this.safeHistory[i];
      if (Math.hypot(spot.x - this.position.x, spot.z - this.position.z) >= 2.2) {
        return { ...spot };
      }
    }
    return this.getLastSafePosition();
  }

  public isOutOfBoundsOrFallen(): boolean {
    if (
      !Number.isFinite(this.position.x) ||
      !Number.isFinite(this.position.y) ||
      !Number.isFinite(this.position.z)
    ) {
      return true;
    }
    if (this.position.y < -28) return true;
    if (Math.hypot(this.position.x, this.position.z) > this.playableRadius + 40) return true;
    return false;
  }

  public resetPhysicsAt(x: number, y: number, z: number, yaw?: number): void {
    const safeX = Number.isFinite(x) ? x : 0;
    const safeY = Number.isFinite(y) ? y : 2.08;
    const safeZ = Number.isFinite(z) ? z : 148;

    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.mobileSprint = false;
    this.mobileDive = false;
    this.mobileSurface = false;
    this.jumpBufferTimer = 0;
    this.coyoteTimer = COYOTE_TIME_SEC;

    this.position.set(safeX, safeY, safeZ);
    if (typeof yaw === 'number' && Number.isFinite(yaw)) {
      this.yaw = normalizeAngle(yaw);
      this.camYaw = this.yaw;
    }
    this.lookPitch = this.cameraMode === 'first-person' ? 0 : -0.14;
    this.velX = 0;
    this.velZ = 0;
    this.prevSpeed = 0;
    this.acceleration = 0;
    this.sprintBlend = 0;
    this.doubleTapSprint = false;
    this.speed = 0;
    this.turnRate = 0;
    this.vy = 0;
    this.grounded = true;
    this.airTime = 0;
    this.landTimer = 0;
    this.justLanded = false;
    this.isSitting = false;
    this.isCrouching = false;
    this.isClimbing = false;
    this.slopeAngleDeg = 0;
    this.crouchBlend = 0;
    this.swimBlend = 0;
    this.inWaterNow = false;
    this.waterExitCooldown = 0.35;
    this.state = 'idle';
    this.movementMode = 'grounded';
    this.smoothLookAheadX = 0;
    this.smoothLookAheadZ = 0;
    this.stuckGraceTimer = 1.0;
    this.clearStuckState();

    this.lastSafePos.set(safeX, safeY, safeZ);
    this.lastSafeYaw = this.yaw;
    this.hasSafePos = true;
    this.pushSafeHistory(safeX, safeY, safeZ, this.yaw);

    const dist = this.settings.cameraDistance;
    this.camDistance = dist;
    this.safeCamDistance = dist;
    if (this.cameraMode === 'first-person') {
      this.camCurrentPos.set(safeX, safeY + this.eyeHeight, safeZ);
      this.camCurrentLook.set(
        safeX + Math.sin(this.camYaw) * 10,
        safeY + this.eyeHeight,
        safeZ + Math.cos(this.camYaw) * 10
      );
    } else {
      const tpPitch = -this.lookPitch;
      const horiz = Math.cos(tpPitch) * dist;
      const sinC = Math.sin(this.camYaw);
      const cosC = Math.cos(this.camYaw);
      const shoulderOffset = 0.42;
      this.camCurrentPos.set(
        safeX - cosC * shoulderOffset - sinC * horiz,
        safeY + Math.sin(tpPitch) * dist + 1.62,
        safeZ + sinC * shoulderOffset - cosC * horiz
      );
      this.camCurrentLook.set(safeX + sinC * 6.5, safeY + 1.85, safeZ + cosC * 6.5);
    }
  }

  private pushSafeHistory(x: number, y: number, z: number, yaw: number): void {
    const last = this.safeHistory[this.safeHistory.length - 1];
    if (!last || Math.hypot(x - last.x, z - last.z) >= 2.6) {
      this.safeHistory.push({ x, y, z, yaw });
      if (this.safeHistory.length > 10) {
        this.safeHistory.shift();
      }
    }
  }

  public consumeJustLanded(): boolean {
    if (this.justLanded) {
      this.justLanded = false;
      return true;
    }
    return false;
  }

  public applyCameraSettings(next: CameraControlSettings): void {
    const modeChanged = this.settings.cameraMode !== next.cameraMode;
    this.settings = { ...next };
    this.cameraMode = next.cameraMode;

    if (modeChanged) {
      if (this.cameraMode === 'first-person') {
        this.lookPitch = THREE.MathUtils.clamp(this.lookPitch, -1.22, 1.22);
      } else {
        this.lookPitch = THREE.MathUtils.clamp(this.lookPitch, -1.02, 0.35);
      }
    }
  }

  public getCameraSettings(): CameraControlSettings {
    return { ...this.settings };
  }

  public setCameraMode(mode: CameraModeId): void {
    this.applyCameraSettings({ ...this.settings, cameraMode: mode });
  }

  public setSpawn(x: number, z: number, yaw: number, region: LoadedRegionInstance): void {
    const y = region.sampleHeight(x, z);
    this.resetPhysicsAt(x, y, z, yaw);
  }

  public teleportToPosition(x: number, y: number, z: number, yaw?: number): void {
    this.resetPhysicsAt(x, y, z, yaw);
  }

  public getKeys(): Set<string> {
    return this.keys;
  }

  public getJoystick(): { x: number; y: number } {
    return { x: this.joyX, y: this.joyY };
  }

  public getMobileSprint(): boolean {
    return this.mobileSprint;
  }

  public onKeyDown(code: string): void {
    const wasDown = this.keys.has(code);
    this.keys.add(code);
    if (code === 'Space') {
      this.jumpBufferTimer = JUMP_BUFFER_SEC;
    }
    // Double-tap W / Up Arrow triggers natural Fortnite/GTA5-style sprint!
    if ((code === 'KeyW' || code === 'ArrowUp') && !wasDown) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - this.lastForwardTapMs <= DOUBLE_TAP_SPRINT_MS) {
        this.doubleTapSprint = true;
      }
      this.lastForwardTapMs = now;
    }
    // Only toggle crouch on land — while in water, C / Ctrl is exclusively Dive Down!
    if (code === 'KeyC' && !wasDown && !this.inWaterNow) {
      this.isCrouching = !this.isCrouching;
      if (this.isCrouching) {
        this.isSitting = false;
        this.doubleTapSprint = false;
      }
    }
  }

  public onKeyUp(code: string): void {
    this.keys.delete(code);
    if (code === 'KeyW' || code === 'ArrowUp') {
      if (!this.keys.has('KeyW') && !this.keys.has('ArrowUp')) {
        this.doubleTapSprint = false;
      }
    }
  }

  public clearKeys(): void {
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.mobileSprint = false;
    this.doubleTapSprint = false;
    this.mobileDive = false;
    this.mobileSurface = false;
    this.jumpBufferTimer = 0;
  }

  public setJoystick(x: number, y: number): void {
    this.joyX = THREE.MathUtils.clamp(x, -1, 1);
    this.joyY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setMobileSprint(active: boolean): void {
    this.mobileSprint = active;
  }

  public triggerJump(): void {
    this.jumpBufferTimer = JUMP_BUFFER_SEC;
  }

  /**
   * Unified camera look input for Mouse Drag, Pointer Lock, and Touch Drag.
   * Respects cameraSensitivity, mouseSensitivity, and invertVertical.
   */
  public applyLookInput(deltaX: number, deltaY: number, source: 'mouse' | 'touch' = 'mouse'): void {
    if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) return;
    // Clamp extreme browser pointer-lock jump spikes so camera never whips wildly
    const safeDx = THREE.MathUtils.clamp(deltaX, -180, 180);
    const safeDy = THREE.MathUtils.clamp(deltaY, -180, 180);

    const baseSens = source === 'mouse'
      ? 0.0036 * this.settings.cameraSensitivity * this.settings.mouseSensitivity
      : 0.0052 * this.settings.cameraSensitivity;

    // Moving right (deltaX > 0) turns camera right (decreases yaw in Y-up RH coords)
    this.camYaw = normalizeAngle(this.camYaw - safeDx * baseSens);

    // Moving down (deltaY > 0) looks down (decreases lookPitch) unless invertVertical is on
    const vertSign = this.settings.invertVertical ? 1 : -1;
    const minPitch = this.cameraMode === 'first-person' ? -1.28 : -1.04;
    const maxPitch = this.cameraMode === 'first-person' ? 1.28 : 0.36;
    this.lookPitch = THREE.MathUtils.clamp(
      this.lookPitch + safeDy * baseSens * vertSign,
      minPitch,
      maxPitch
    );
  }

  /** Backward-compatible alias */
  public orbitCamera(deltaX: number, deltaY: number): void {
    this.applyLookInput(deltaX, deltaY, 'mouse');
  }

  public zoomCamera(wheelDeltaY: number): number {
    const nextDist = THREE.MathUtils.clamp(
      this.settings.cameraDistance + wheelDeltaY * 0.0065,
      3.5,
      14.0
    );
    this.settings.cameraDistance = nextDist;
    return nextDist;
  }

  public stepZoom(deltaMeters: number): number {
    const nextDist = THREE.MathUtils.clamp(
      this.settings.cameraDistance + deltaMeters,
      3.5,
      14.0
    );
    this.settings.cameraDistance = nextDist;
    return nextDist;
  }

  /**
   * Computes walkable ground height including placed sandbox blocks/stairs beneath the player's feet.
   */
  private sampleWalkableHeight(
    x: number,
    z: number,
    footY: number,
    region: LoadedRegionInstance,
    extraBoxColliders?: WorldBoxCollider[]
  ): number {
    let supportY = region.sampleHeight(x, z, footY);
    const footPad = this.playerRadius * 0.65;
    const scanWalkable = (boxes: WorldBoxCollider[] | undefined, requireWalkableTag: boolean) => {
      if (!boxes || boxes.length === 0) return;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.height === undefined) continue;
        if (requireWalkableTag && !b.id.startsWith('walkable-')) continue;
        if (
          x + footPad >= b.minX &&
          x - footPad <= b.maxX &&
          z + footPad >= b.minZ &&
          z - footPad <= b.maxZ &&
          b.height <= footY + STEP_UP_HEIGHT + 0.08
        ) {
          if (b.height > supportY) {
            supportY = b.height;
          }
        }
      }
    };
    scanWalkable(region.boxColliders, true);
    scanWalkable(extraBoxColliders, false);
    return supportY;
  }

  /**
   * Checks whether a point is comfortably clear of all active colliders (used before recording safe points).
   */
  private isPointClearOfColliders(
    x: number,
    z: number,
    y: number,
    region: LoadedRegionInstance,
    extraBoxColliders: WorldBoxCollider[] | undefined,
    margin: number
  ): boolean {
    const boxes = region.boxColliders;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.height !== undefined && y >= b.height - 0.15) continue;
      if (b.minY !== undefined && y + 1.65 < b.minY) continue;
      if (x + margin > b.minX && x - margin < b.maxX && z + margin > b.minZ && z - margin < b.maxZ) {
        return false;
      }
    }
    if (extraBoxColliders) {
      for (let i = 0; i < extraBoxColliders.length; i++) {
        const b = extraBoxColliders[i];
        if (b.height !== undefined && y >= b.height - 0.15) continue;
        if (x + margin > b.minX && x - margin < b.maxX && z + margin > b.minZ && z - margin < b.maxZ) {
          return false;
        }
      }
    }
    const circles = region.circleColliders;
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const rad = c.radius + margin;
      if (dx * dx + dz * dz < rad * rad) return false;
    }
    return true;
  }

  /**
   * Accurate world-Y sweep test for third-person camera arm against buildings, sandbox blocks,
   * pillars, and terrain so the camera never clips inside walls or gets trapped behind obstacles.
   */
  private resolveCameraCollisionDistance(
    pivot: THREE.Vector3,
    dirX: number,
    dirY: number,
    dirZ: number,
    maxDist: number,
    region: LoadedRegionInstance,
    extraBoxColliders?: WorldBoxCollider[]
  ): number {
    const samples = 20;
    const pad = 0.34;
    const minDist = 1.25;

    // Broadphase bounding box for the camera ray segment
    const endX = pivot.x + dirX * maxDist;
    const endZ = pivot.z + dirZ * maxDist;
    const rayMinX = Math.min(pivot.x, endX) - pad - 1.0;
    const rayMaxX = Math.max(pivot.x, endX) + pad + 1.0;
    const rayMinZ = Math.min(pivot.z, endZ) - pad - 1.0;
    const rayMaxZ = Math.max(pivot.z, endZ) + pad + 1.0;

    const isObstructed = (t: number): boolean => {
      const sx = pivot.x + dirX * t;
      const sy = pivot.y + dirY * t;
      const sz = pivot.z + dirZ * t;

      // 1. Building / wall AABB colliders (true world-Y bounds!)
      const boxes = region.boxColliders;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.maxX < rayMinX || b.minX > rayMaxX || b.maxZ < rayMinZ || b.minZ > rayMaxZ) continue;
        const maxH = b.height !== undefined ? b.height + 0.35 : 42;
        const minH = b.minY !== undefined ? b.minY - 0.25 : -40;
        if (
          sy >= minH &&
          sy <= maxH &&
          sx >= b.minX - pad &&
          sx <= b.maxX + pad &&
          sz >= b.minZ - pad &&
          sz <= b.maxZ + pad
        ) {
          return true;
        }
      }

      // 2. Placed sandbox blocks
      if (extraBoxColliders && extraBoxColliders.length > 0) {
        for (let i = 0; i < extraBoxColliders.length; i++) {
          const b = extraBoxColliders[i];
          if (b.maxX < rayMinX || b.minX > rayMaxX || b.maxZ < rayMinZ || b.minZ > rayMaxZ) continue;
          const maxH = b.height !== undefined ? b.height + 0.2 : 4;
          const minH = b.minY !== undefined ? b.minY - 0.15 : -2;
          if (
            sy >= minH &&
            sy <= maxH &&
            sx >= b.minX - pad &&
            sx <= b.maxX + pad &&
            sz >= b.minZ - pad &&
            sz <= b.maxZ + pad
          ) {
            return true;
          }
        }
      }

      // 3. Large solid pillar / tree / fountain circle colliders
      const circles = region.circleColliders;
      for (let i = 0; i < circles.length; i++) {
        const c = circles[i];
        if (c.radius < 0.72) continue;
        if (c.x + c.radius < rayMinX || c.x - c.radius > rayMaxX) continue;
        if (c.z + c.radius < rayMinZ || c.z - c.radius > rayMaxZ) continue;
        const dx = sx - c.x;
        const dz = sz - c.z;
        const rad = c.radius + pad;
        if (dx * dx + dz * dz < rad * rad) {
          return true;
        }
      }

      // 4. Steep hillside terrain obstruction along ray
      const ground = region.sampleHeight(sx, sz);
      if (sy < ground + 0.38) {
        return true;
      }

      return false;
    };

    for (let s = 1; s <= samples; s++) {
      const t = (s / samples) * maxDist;
      if (isObstructed(t)) {
        // Binary refine between previous clear sample and hit sample for smooth wall pull-in
        let lo = ((s - 1) / samples) * maxDist;
        let hi = t;
        for (let b = 0; b < 4; b++) {
          const mid = (lo + hi) * 0.5;
          if (isObstructed(mid)) hi = mid;
          else lo = mid;
        }
        return Math.max(minDist, lo);
      }
    }

    return maxDist;
  }

  /**
   * Multi-pass iterative horizontal collision resolution with broadphase culling,
   * wall-tangent velocity sliding, and safe thin-wall ejection.
   */
  private resolveHorizontalCollisions(
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    footY: number,
    region: LoadedRegionInstance,
    extraBoxColliders?: WorldBoxCollider[]
  ): { x: number; z: number; steppedUpY: number | null; deepPenetration: boolean; blockingId: string | null } {
    const r = this.playerRadius;
    let x = nextX;
    let z = nextZ;
    let steppedUpY: number | null = null;
    let deepPenetration = false;
    let blockingId: string | null = null;

    const broadPad = r + 2.2;
    const minBX = Math.min(prevX, nextX) - broadPad;
    const maxBX = Math.max(prevX, nextX) + broadPad;
    const minBZ = Math.min(prevZ, nextZ) - broadPad;
    const maxBZ = Math.max(prevZ, nextZ) + broadPad;

    const projectVelocityOut = (nx: number, nz: number) => {
      const dot = this.velX * nx + this.velZ * nz;
      if (dot < 0) {
        this.velX -= dot * nx;
        this.velZ -= dot * nz;
      }
    };

    const solveBoxArray = (boxes: WorldBoxCollider[], allowStepUp: boolean) => {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        // Fast O(1) broadphase reject
        if (b.maxX < minBX || b.minX > maxBX || b.maxZ < minBZ || b.minZ > maxBZ) continue;
        // Vertical clearance: standing above or walking under
        if (b.height !== undefined) {
          if (footY >= b.height - 0.14) continue;
          // Smooth ledge/stair step-up for climbable blocks, curbs, porch steps, and mall staircases!
          const canStep = allowStepUp || b.id.startsWith('walkable-');
          if (canStep && b.height <= footY + STEP_UP_HEIGHT + 0.05 && !this.inWaterNow) {
            const closestX0 = Math.max(b.minX, Math.min(x, b.maxX));
            const closestZ0 = Math.max(b.minZ, Math.min(z, b.maxZ));
            const dx0 = x - closestX0;
            const dz0 = z - closestZ0;
            if (dx0 * dx0 + dz0 * dz0 < r * r) {
              steppedUpY = steppedUpY === null ? b.height : Math.max(steppedUpY, b.height);
              continue;
            }
          }
        }
        if (b.minY !== undefined && footY + 1.72 < b.minY) continue;

        const closestX = Math.max(b.minX, Math.min(x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
        const dx = x - closestX;
        const dz = z - closestZ;
        const dSq = dx * dx + dz * dz;

        if (dSq < r * r) {
          blockingId = b.id;
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const nx = dx / d;
            const nz = dz / d;
            const push = r - d;
            x += nx * push;
            z += nz * push;
            // Corner-edge anti-snag: if brushing within 0.42m of a wall/doorway corner, smoothly glide around the edge!
            const nearEdgeX = Math.min(Math.abs(closestX - b.minX), Math.abs(b.maxX - closestX));
            const nearEdgeZ = Math.min(Math.abs(closestZ - b.minZ), Math.abs(b.maxZ - closestZ));
            if (Math.abs(nx) > 0.7 && nearEdgeZ < 0.42) {
              const slideDirZ = closestZ - (b.minZ + b.maxZ) * 0.5 >= 0 ? 1 : -1;
              z += slideDirZ * Math.min(0.06, push * 0.65);
            } else if (Math.abs(nz) > 0.7 && nearEdgeX < 0.42) {
              const slideDirX = closestX - (b.minX + b.maxX) * 0.5 >= 0 ? 1 : -1;
              x += slideDirX * Math.min(0.06, push * 0.65);
            }
            projectVelocityOut(nx, nz);
          } else {
            // Center strictly inside box: push back along approach direction first (prevents wrong-side wall flip!)
            deepPenetration = true;
            const backX = prevX - x;
            const backZ = prevZ - z;
            const penL = Math.abs(x - b.minX);
            const penR = Math.abs(b.maxX - x);
            const penT = Math.abs(z - b.minZ);
            const penB = Math.abs(b.maxZ - z);

            // Pick minimum penetration face, biased toward the side we came from
            let nx = 0;
            let nz = 0;
            const biasL = backX < -0.001 ? 0.65 : 1.0;
            const biasR = backX > 0.001 ? 0.65 : 1.0;
            const biasT = backZ < -0.001 ? 0.65 : 1.0;
            const biasB = backZ > 0.001 ? 0.65 : 1.0;
            const sL = penL * biasL;
            const sR = penR * biasR;
            const sT = penT * biasT;
            const sB = penB * biasB;
            const minS = Math.min(sL, sR, sT, sB);

            if (minS === sL) {
              x = b.minX - r;
              nx = -1;
            } else if (minS === sR) {
              x = b.maxX + r;
              nx = 1;
            } else if (minS === sT) {
              z = b.minZ - r;
              nz = -1;
            } else {
              z = b.maxZ + r;
              nz = 1;
            }
            projectVelocityOut(nx, nz);
          }
        }
      }
    };

    const circles = region.circleColliders;
    // 3 iterative passes guarantee clean resolution in wall corners and wall+pillar intersections!
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      const startX = x;
      const startZ = z;

      for (let i = 0; i < circles.length; i++) {
        const col = circles[i];
        if (col.x + col.radius < minBX || col.x - col.radius > maxBX) continue;
        if (col.z + col.radius < minBZ || col.z - col.radius > maxBZ) continue;
        const dx = x - col.x;
        const dz = z - col.z;
        const minDist = col.radius + r;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          blockingId = col.id;
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const nx = dx / d;
            const nz = dz / d;
            const push = minDist - d;
            x += nx * push;
            z += nz * push;
            // Smooth GTA5/Fortnite curve-gliding: if walking head-on into a tree/lamp/fountain,
            // steer gently around its tangent instead of dead-stopping!
            const velSpd = Math.hypot(this.velX, this.velZ);
            const dot = this.velX * nx + this.velZ * nz;
            if (velSpd > 0.5 && dot < -0.55 * velSpd) {
              const tx = -nz;
              const tz = nx;
              const tSign = this.velX * tx + this.velZ * tz >= 0 ? 1 : -1;
              const glide = Math.min(0.11, push * 0.85 + 0.045);
              x += tx * tSign * glide;
              z += tz * tSign * glide;
            }
            projectVelocityOut(nx, nz);
            if (d < col.radius * 0.45) deepPenetration = true;
          } else {
            // Exactly centered on pillar — eject along backward vector or +X
            deepPenetration = true;
            const bx = prevX - col.x;
            const bz = prevZ - col.z;
            const bl = Math.hypot(bx, bz);
            const nx = bl > 1e-4 ? bx / bl : 1;
            const nz = bl > 1e-4 ? bz / bl : 0;
            x = col.x + nx * minDist;
            z = col.z + nz * minDist;
            projectVelocityOut(nx, nz);
          }
        }
      }

      solveBoxArray(region.boxColliders, false);
      if (extraBoxColliders && extraBoxColliders.length > 0) {
        solveBoxArray(extraBoxColliders, true);
      }

      if (Math.abs(x - startX) > 1e-4 || Math.abs(z - startZ) > 1e-4) {
        moved = true;
      }
      if (!moved) break;
    }

    return { x, z, steppedUpY, deepPenetration, blockingId };
  }

  public update(
    dt: number,
    region: LoadedRegionInstance,
    camera: THREE.PerspectiveCamera,
    extraBoxColliders?: WorldBoxCollider[]
  ): PlayerTelemetry {
    // Allow up to 0.11s frame delta (handled by fixed 1/60s substeps below) so Software WebGL stays 100% real-time speed!
    const clampedDt = Math.min(Math.max(dt, 0.0001), 0.11);
    const prevYaw = this.yaw;

    // Sanitize NaN state immediately if anything external corrupted coordinates
    if (
      !Number.isFinite(this.position.x) ||
      !Number.isFinite(this.position.y) ||
      !Number.isFinite(this.position.z)
    ) {
      this.recordDiagnostic('Recovered from non-finite player coordinates', 'respawning');
      this.resetPhysicsAt(this.lastSafePos.x, this.lastSafePos.y, this.lastSafePos.z, this.lastSafeYaw);
    }
    if (!Number.isFinite(this.velX)) this.velX = 0;
    if (!Number.isFinite(this.velZ)) this.velZ = 0;
    if (!Number.isFinite(this.vy)) this.vy = 0;

    if (this.stuckGraceTimer > 0) {
      this.stuckGraceTimer = Math.max(0, this.stuckGraceTimer - clampedDt);
    }

    // 1. Read unified keyboard + mobile joystick inputs
    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    moveForward -= this.joyY;
    moveRight += this.joyX;

    const inputLen = Math.hypot(moveForward, moveRight);
    const hasMoveInput = inputLen > 0.06;
    if (!hasMoveInput) {
      this.doubleTapSprint = false;
    }
    const sprintHeld =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.mobileSprint ||
      (this.doubleTapSprint && moveForward > 0.1);

    if (hasMoveInput || this.jumpBufferTimer > 0) {
      this.isSitting = false;
    }
    if (sprintHeld || this.jumpBufferTimer > 0 || this.inWaterNow) {
      this.isCrouching = false;
    }
    const crouchingNow = !this.inWaterNow && (this.isCrouching || this.keys.has('ControlLeft'));
    this.crouchBlend = THREE.MathUtils.damp(this.crouchBlend, crouchingNow ? 1 : 0, 12, clampedDt);
    this.sprintBlend = THREE.MathUtils.damp(
      this.sprintBlend,
      sprintHeld && hasMoveInput && !crouchingNow ? 1 : 0,
      7.2,
      clampedDt
    );

    // Unified camera basis vectors in XZ plane:
    // forward = (sin(camYaw), cos(camYaw)), right = (-cos(camYaw), sin(camYaw))
    const sinC = Math.sin(this.camYaw);
    const cosC = Math.cos(this.camYaw);

    let worldDirX = 0;
    let worldDirZ = 0;
    let normF = 0;
    if (hasMoveInput) {
      normF = moveForward / Math.max(1, inputLen);
      const normR = moveRight / Math.max(1, inputLen);
      worldDirX = sinC * normF - cosC * normR;
      worldDirZ = cosC * normF + sinC * normR;
      const wLen = Math.hypot(worldDirX, worldDirZ) || 1;
      worldDirX /= wLen;
      worldDirZ /= wLen;
    }

    // 2. Fixed-Timestep Substepped Physics Loop (100% Frame-Rate Independent!)
    const steps = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(clampedDt / MAX_PHYSICS_SUBSTEP)));
    const subDt = clampedDt / steps;

    let underwater = false;
    let divingNow = false;
    let waterDepth = 0;
    let anyDeepPenetration = false;
    let climbedThisFrame = false;

    for (let step = 0; step < steps; step++) {
      if (this.waterExitCooldown > 0) {
        this.waterExitCooldown = Math.max(0, this.waterExitCooldown - subDt);
      }
      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - subDt);
      }

      // Sample terrain slope gradient at current location for uphill/downhill & cliff handling
      const slopeEps = 0.45;
      const hL = region.sampleHeight(this.position.x - slopeEps, this.position.z, this.position.y);
      const hR = region.sampleHeight(this.position.x + slopeEps, this.position.z, this.position.y);
      const hB = region.sampleHeight(this.position.x, this.position.z - slopeEps, this.position.y);
      const hF = region.sampleHeight(this.position.x, this.position.z + slopeEps, this.position.y);
      const gradX = (hR - hL) / (slopeEps * 2);
      const gradZ = (hF - hB) / (slopeEps * 2);
      const slopeGrad = Math.hypot(gradX, gradZ);
      const slopeRad = Math.atan(slopeGrad);
      this.slopeAngleDeg = (slopeRad * 180) / Math.PI;

      // Compute desired horizontal velocity with smooth Walk -> Run -> Sprint & Slope speed scaling
      let targetVelX = 0;
      let targetVelZ = 0;
      let slopeClimbing = false;

      if (hasMoveInput) {
        const fpBackMul =
          this.cameraMode === 'first-person' && normF < -0.25 ? 0.8 : 1.0;

        // Smooth speed curve: Walk (5.6) -> Run (8.2) -> Sprint (11.2)
        const landSpeed = crouchingNow
          ? 3.15
          : THREE.MathUtils.lerp(this.walkSpeed, this.sprintSpeed, this.sprintBlend);

        let baseSpeed = this.inWaterNow
          ? sprintHeld
            ? 8.8
            : 5.9
          : landSpeed;

        // Uphill slope modulation & steep cliff contour sliding
        let moveX = worldDirX;
        let moveZ = worldDirZ;
        if (!this.inWaterNow && this.grounded && slopeGrad > 0.25) {
          const uphillDot = (moveX * gradX + moveZ * gradZ) / (slopeGrad || 1);
          if (uphillDot > 0.15) {
            if (this.slopeAngleDeg > 54) {
              // Steep cliff face: redirect smoothly along the cliff contour instead of freezing!
              const gnx = gradX / slopeGrad;
              const gnz = gradZ / slopeGrad;
              moveX -= uphillDot * gnx * 0.88;
              moveZ -= uphillDot * gnz * 0.88;
              const ml = Math.hypot(moveX, moveZ);
              if (ml > 0.05) {
                moveX /= ml;
                moveZ /= ml;
              }
              baseSpeed *= 0.55;
            } else if (this.slopeAngleDeg >= 25) {
              // Climbable mountain/hill slope!
              const tSlope = THREE.MathUtils.clamp((this.slopeAngleDeg - 25) / 29, 0, 1);
              baseSpeed *= THREE.MathUtils.lerp(0.92, 0.6, tSlope);
              slopeClimbing = true;
            }
          }
        }

        const maxSpd = Math.min(MAX_HORIZ_SPEED, baseSpeed * Math.min(1, inputLen) * fpBackMul);
        targetVelX = moveX * maxSpd;
        targetVelZ = moveZ * maxSpd;
      }

      // Snappy ground control, gentle air control, fluid water inertia
      const accelLambda = this.inWaterNow
        ? hasMoveInput
          ? 7.8
          : 5.5
        : !this.grounded
          ? hasMoveInput
            ? 5.5
            : 2.2
          : hasMoveInput
            ? 14.0
            : 16.5;

      this.velX = THREE.MathUtils.damp(this.velX, targetVelX, accelLambda, subDt);
      this.velZ = THREE.MathUtils.damp(this.velZ, targetVelZ, accelLambda, subDt);

      // Clamp velocity strictly to prevent physics explosion
      const spdNow = Math.hypot(this.velX, this.velZ);
      if (spdNow > MAX_HORIZ_SPEED) {
        const s = MAX_HORIZ_SPEED / spdNow;
        this.velX *= s;
        this.velZ *= s;
      } else if (!hasMoveInput && spdNow < 0.03) {
        this.velX = 0;
        this.velZ = 0;
      }

      // Propose horizontal displacement
      const stepPrevX = this.position.x;
      const stepPrevZ = this.position.z;
      let nextX = stepPrevX + this.velX * subDt;
      let nextZ = stepPrevZ + this.velZ * subDt;

      // Legacy non-swimmable water check (never blocks continuous swimmable water)
      if (!this.inWaterNow && !region.sampleWater && region.isBlockedWater && region.isBlockedWater(nextX, nextZ)) {
        if (!region.isBlockedWater(nextX, stepPrevZ)) {
          nextZ = stepPrevZ;
          this.velZ = 0;
        } else if (!region.isBlockedWater(stepPrevX, nextZ)) {
          nextX = stepPrevX;
          this.velX = 0;
        } else {
          nextX = stepPrevX;
          nextZ = stepPrevZ;
          this.velX = 0;
          this.velZ = 0;
        }
      }

      // Multi-pass iterative collision resolution + step-up + tangent wall slide
      const colRes = this.resolveHorizontalCollisions(
        stepPrevX,
        stepPrevZ,
        nextX,
        nextZ,
        this.position.y,
        region,
        extraBoxColliders
      );
      nextX = colRes.x;
      nextZ = colRes.z;
      this.lastBlockingColliderId = colRes.blockingId;
      if (colRes.deepPenetration) anyDeepPenetration = true;
      if (colRes.steppedUpY !== null || slopeClimbing) {
        climbedThisFrame = true;
      }

      // Soft natural world perimeter clamp
      const radialDist = Math.hypot(nextX, nextZ);
      if (radialDist > this.playableRadius) {
        const factor = this.playableRadius / radialDist;
        nextX *= factor;
        nextZ *= factor;
      }

      this.position.x = nextX;
      this.position.z = nextZ;

      // Vertical physics: Walkable surface + Swimming/Diving + Gravity/Jump/Fall/Land
      let supportY = this.sampleWalkableHeight(
        this.position.x,
        this.position.z,
        this.position.y,
        region,
        extraBoxColliders
      );
      if (colRes.steppedUpY !== null && colRes.steppedUpY > supportY) {
        supportY = colRes.steppedUpY;
      }

      const terrainGroundY = region.sampleHeight(this.position.x, this.position.z, this.position.y);
      const waterInfo = region.sampleWater
        ? region.sampleWater(this.position.x, this.position.z)
        : {
            isWater: terrainGroundY < -0.55,
            waterLevel: 0,
            depth: Math.max(0, -terrainGroundY),
            inCave: false,
          };

      const waterLevel = waterInfo.waterLevel;
      waterDepth = waterInfo.depth;

      // Hysteresis prevents shoreline oscillation: enter at depth > 0.48, exit cleanly onto shore at depth <= 0.36
      const depthThreshold = this.inWaterNow ? 0.36 : 0.48;
      // If standing on a bridge/pier/block above water, stay dry!
      const standingOnDryStructure = supportY >= waterLevel + 0.12 && this.position.y >= waterLevel - 0.1;
      const inWater =
        this.waterExitCooldown <= 0 &&
        !standingOnDryStructure &&
        waterInfo.isWater &&
        !waterInfo.inCave &&
        waterDepth > depthThreshold &&
        this.position.y < waterLevel + 0.16;

      this.inWaterNow = inWater;

      if (inWater) {
        const diving =
          this.keys.has('KeyC') ||
          this.keys.has('ControlLeft') ||
          this.keys.has('ControlRight') ||
          this.mobileDive;
        const ascending = this.keys.has('Space') || this.mobileSurface;
        divingNow = diving;

        const surfaceSwimY = waterLevel - 0.85;
        const seabedY = Math.max(terrainGroundY + 0.22, waterLevel - 20);

        let swimVy = 0;
        if (diving) {
          swimVy = -4.6;
        } else if (ascending) {
          swimVy = 5.4;
        } else if (hasMoveInput && this.lookPitch < -0.35) {
          swimVy = Math.sin(this.lookPitch) * 3.8;
        } else if (hasMoveInput && this.lookPitch > 0.35 && this.position.y < surfaceSwimY) {
          swimVy = Math.sin(this.lookPitch) * 3.8;
        } else if (this.position.y < surfaceSwimY - 0.12) {
          // Gentle natural buoyancy back toward the surface when C/Ctrl is released
          swimVy = 1.65;
        } else if (this.position.y > surfaceSwimY + 0.05) {
          swimVy = (surfaceSwimY - this.position.y) * 5.2;
        }

        this.vy = THREE.MathUtils.clamp(
          THREE.MathUtils.damp(this.vy, swimVy, 8.8, subDt),
          -MAX_VERT_SPEED,
          MAX_VERT_SPEED
        );
        this.position.y += this.vy * subDt;

        // Smart Shore / Bank / Pier Exit Vault: detects shallow bank nearby and propels UP + TOWARD dry shore!
        const shoreSampleDist = 2.4;
        const aheadX = this.position.x + (hasMoveInput ? worldDirX : Math.sin(this.yaw)) * shoreSampleDist;
        const aheadZ = this.position.z + (hasMoveInput ? worldDirZ : Math.cos(this.yaw)) * shoreSampleDist;
        const aheadGroundY = region.sampleHeight(aheadX, aheadZ, this.position.y);
        const nearShore =
          terrainGroundY > waterLevel - 1.25 ||
          supportY > waterLevel + 0.05 ||
          aheadGroundY > waterLevel - 0.15;

        const autoShoreWadeOut =
          hasMoveInput &&
          !diving &&
          this.position.y >= surfaceSwimY - 0.42 &&
          aheadGroundY > waterLevel - 0.35 &&
          terrainGroundY > waterLevel - 1.35;

        if (
          (ascending && this.position.y >= surfaceSwimY - 0.35 && (nearShore || this.jumpBufferTimer > 0)) ||
          autoShoreWadeOut
        ) {
          this.position.y = Math.max(this.position.y, waterLevel + 0.16);
          this.vy = ascending && nearShore ? 7.2 : autoShoreWadeOut ? 4.4 : 5.6;
          if (nearShore || autoShoreWadeOut) {
            // Propel horizontally toward the dry shore so player lands cleanly on land instead of falling back in!
            let shoreDirX = hasMoveInput ? worldDirX : Math.sin(this.yaw);
            let shoreDirZ = hasMoveInput ? worldDirZ : Math.cos(this.yaw);
            if (aheadGroundY <= waterLevel - 0.15) {
              // Find steepest uphill bank direction around player
              let bestH = terrainGroundY;
              for (let a = 0; a < 8; a++) {
                const ang = (a / 8) * Math.PI * 2;
                const sx = Math.sin(ang);
                const sz = Math.cos(ang);
                const sh = region.sampleHeight(this.position.x + sx * 2.6, this.position.z + sz * 2.6);
                if (sh > bestH) {
                  bestH = sh;
                  shoreDirX = sx;
                  shoreDirZ = sz;
                }
              }
            }
            const exitSpd = Math.max(4.8, Math.hypot(this.velX, this.velZ));
            this.velX = shoreDirX * exitSpd;
            this.velZ = shoreDirZ * exitSpd;
          }
          this.grounded = false;
          this.inWaterNow = false;
          this.isCrouching = false;
          this.waterExitCooldown = 0.55;
          this.jumpBufferTimer = 0;
        } else {
          if (this.position.y > surfaceSwimY + 0.22 && !ascending) {
            this.position.y = surfaceSwimY + 0.22;
          }
          if (this.position.y > waterLevel - 0.16 && ascending && !nearShore) {
            this.position.y = waterLevel - 0.16;
          }
          if (this.position.y < seabedY) {
            this.position.y = seabedY;
            if (this.vy < 0) this.vy = 0;
          }
          // Properly mark grounded = false while swimming/floating so locomotion state never conflicts!
          this.grounded = false;
        }

        this.airTime = 0;
        this.coyoteTimer = 0;
        this.isCrouching = false;

        const effectiveSwimEyeY = this.position.y + this.eyeHeight - 0.62 - (diving ? 0.26 : 0);
        underwater = effectiveSwimEyeY < waterLevel - 0.04;
      } else {
        divingNow = false;
        underwater = false;

        if (this.grounded) {
          this.coyoteTimer = COYOTE_TIME_SEC;
        } else {
          this.coyoteTimer = Math.max(0, this.coyoteTimer - subDt);
        }

        // Crisp Jump execution with coyote time + input buffering
        if (this.jumpBufferTimer > 0 && (this.grounded || this.coyoteTimer > 0)) {
          this.vy = this.jumpVelocity;
          this.grounded = false;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.airTime = 0;
          this.landTimer = 0;
        }

        if (!this.grounded) {
          this.airTime += subDt;
          this.vy = Math.max(-MAX_VERT_SPEED, this.vy - this.gravity * subDt);
          this.position.y += this.vy * subDt;
          if (this.position.y <= supportY) {
            this.position.y = supportY;
            this.vy = 0;
            this.grounded = true;
            if (this.airTime >= 0.14) {
              this.landTimer = 0.24;
              this.justLanded = true;
            }
            this.airTime = 0;
            this.coyoteTimer = COYOTE_TIME_SEC;
          }
        } else {
          // Grounded: step smoothly up/down slopes & ledges, OR detach cleanly to falling if walking off a cliff/roof!
          const drop = this.position.y - supportY;
          if (drop > STEP_DOWN_SNAP) {
            this.grounded = false;
            this.airTime = 0;
            this.vy = Math.min(0, this.vy);
          } else {
            const snapLambda = colRes.steppedUpY !== null ? 26 : 22;
            this.position.y = THREE.MathUtils.damp(this.position.y, supportY, snapLambda, subDt);
            if (Math.abs(this.position.y - supportY) < 0.008) {
              this.position.y = supportY;
            }
            this.vy = 0;
          }
          if (this.landTimer > 0) {
            this.landTimer = Math.max(0, this.landTimer - subDt);
          }
        }

        // Record verified safe dry-land recovery points (only when clearly clear of colliders & water!)
        if (
          this.grounded &&
          !waterInfo.isWater &&
          !anyDeepPenetration &&
          supportY >= 1.0 &&
          Number.isFinite(this.position.x) &&
          Number.isFinite(this.position.y) &&
          Number.isFinite(this.position.z) &&
          this.isPointClearOfColliders(this.position.x, this.position.z, supportY, region, extraBoxColliders, 1.05)
        ) {
          this.lastSafePos.set(this.position.x, supportY, this.position.z);
          this.lastSafeYaw = this.yaw;
          this.hasSafePos = true;
          this.pushSafeHistory(this.position.x, supportY, this.position.z, this.yaw);
        }
      }
    }

    const newSpeed = Math.hypot(this.velX, this.velZ);
    const rawAccel = clampedDt > 0.0001 ? (newSpeed - this.prevSpeed) / clampedDt : 0;
    this.acceleration = THREE.MathUtils.damp(this.acceleration, THREE.MathUtils.clamp(rawAccel, -24, 24), 10, clampedDt);
    this.prevSpeed = newSpeed;
    this.speed = newSpeed;
    this.isClimbing = climbedThisFrame && this.grounded && !this.inWaterNow && this.speed > 0.35;
    this.swimBlend = THREE.MathUtils.damp(this.swimBlend, this.inWaterNow ? 1 : 0, 9.5, clampedDt);

    // 3. Character Rotation Synchronization (GTA5/Fortnite-grade crisp turning)
    if (this.cameraMode === 'first-person') {
      const diff = normalizeAngle(this.camYaw - this.yaw);
      this.yaw = normalizeAngle(this.yaw + diff * (1 - Math.exp(-22 * clampedDt)));
    } else if (hasMoveInput) {
      const moveHeading =
        this.speed > 0.45
          ? Math.atan2(this.velX, this.velZ)
          : Math.atan2(worldDirX, worldDirZ);
      const diff = normalizeAngle(moveHeading - this.yaw);
      const turnLambda = this.inWaterNow ? 10.5 : sprintHeld ? 16.5 : 14.0;
      this.yaw = normalizeAngle(this.yaw + diff * (1 - Math.exp(-turnLambda * clampedDt)));
    }

    const rawTurnRate =
      clampedDt > 0.0001 ? normalizeAngle(this.yaw - prevYaw) / clampedDt : 0;
    this.turnRate = THREE.MathUtils.damp(this.turnRate, rawTurnRate, 12, clampedDt);

    // 4. Genuine Stuck-Player Detection & Automatic Diagnostic Logging (NEVER mistakes standing still for stuck!)
    if (this.stuckGraceTimer <= 0 && !this.isSitting) {
      if (anyDeepPenetration) {
        this.penetrateTimer += clampedDt;
      } else {
        this.penetrateTimer = Math.max(0, this.penetrateTimer - clampedDt * 2.5);
      }

      if (hasMoveInput && inputLen > 0.32) {
        this.stuckCheckAcc += clampedDt;
        if (this.stuckCheckAcc >= 0.45) {
          const disp = Math.hypot(this.position.x - this.stuckRefX, this.position.z - this.stuckRefZ);
          if (disp < 0.18) {
            this.stuckTimer += this.stuckCheckAcc;
          } else {
            this.stuckTimer = Math.max(0, this.stuckTimer - this.stuckCheckAcc * 2.2);
            if (disp > 0.22 && this.penetrateTimer <= 0.05) {
              this.isStuckFlag = false;
              this.stuckReason = null;
            }
          }
          this.stuckRefX = this.position.x;
          this.stuckRefZ = this.position.z;
          this.stuckCheckAcc = 0;
        }
      } else {
        // Player is standing still intentionally — reset motion-stuck timer immediately!
        this.stuckTimer = 0;
        this.stuckCheckAcc = 0;
        this.stuckRefX = this.position.x;
        this.stuckRefZ = this.position.z;
        if (this.penetrateTimer <= 0.05) {
          this.isStuckFlag = false;
          this.stuckReason = null;
        }
      }

      if (this.penetrateTimer >= 0.28) {
        // Automatic gentle local depenetration nudge: probes 16 directions (0.65m -> 2.1m) so geometry snags self-resolve immediately!
        let freed = false;
        for (const dist of [0.65, 1.3, 2.05]) {
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            const cx = this.position.x + Math.sin(ang) * dist;
            const cz = this.position.z + Math.cos(ang) * dist;
            const cy = this.sampleWalkableHeight(cx, cz, this.position.y, region, extraBoxColliders);
            if (
              Math.abs(cy - this.position.y) <= 1.35 &&
              this.isPointClearOfColliders(cx, cz, cy, region, extraBoxColliders, this.playerRadius + 0.16)
            ) {
              this.position.set(cx, cy, cz);
              this.velX *= 0.25;
              this.velZ *= 0.25;
              this.penetrateTimer = 0;
              this.stuckTimer = 0;
              this.isStuckFlag = false;
              this.stuckReason = null;
              this.recordDiagnostic('Auto-resolved minor geometry snag safely');
              freed = true;
              break;
            }
          }
          if (freed) break;
        }
        if (!freed) {
          this.isStuckFlag = true;
          this.stuckReason = 'Character wedged inside geometry or building wall';
          this.recordDiagnostic(this.stuckReason);
        }
      } else if (this.stuckTimer >= 1.85) {
        this.isStuckFlag = true;
        this.stuckReason = this.lastBlockingColliderId
          ? `Movement blocked by ${this.lastBlockingColliderId}`
          : 'Movement blocked against obstacle or steep terrain';
        this.recordDiagnostic(this.stuckReason);
      }
    }

    // 5. Explicit Movement Mode + Expressive Locomotion State Machine
    if (this.inWaterNow) {
      if (divingNow) {
        this.state = 'dive';
        this.movementMode = 'diving';
      } else if (this.speed > 0.55 || hasMoveInput) {
        this.state = 'swim';
        this.movementMode = 'swimming';
      } else {
        this.state = 'float';
        this.movementMode = 'floating';
      }
      this.isCrouching = false;
    } else if (this.isSitting) {
      this.state = 'sit';
      this.movementMode = 'interacting';
    } else if (!this.grounded) {
      if (this.vy > 0.45) {
        this.state = 'jump';
        this.movementMode = 'jumping';
      } else {
        this.state = 'fall';
        this.movementMode = 'falling';
      }
    } else if (crouchingNow) {
      this.state = 'crouch';
      this.movementMode = 'grounded';
    } else if (this.isClimbing) {
      this.state = 'climb';
      this.movementMode = 'climbing';
    } else if (this.landTimer > 0 && this.speed < 2.2) {
      this.state = 'land';
      this.movementMode = 'grounded';
    } else if (this.speed > 9.15) {
      this.state = 'sprint';
      this.movementMode = 'grounded';
    } else if (this.speed > 6.45) {
      this.state = 'run';
      this.movementMode = 'grounded';
    } else if (this.speed > 0.3) {
      this.state = 'walk';
      this.movementMode = 'grounded';
    } else if (this.turnRate > 0.55) {
      this.state = 'turn-left';
      this.movementMode = 'grounded';
    } else if (this.turnRate < -0.55) {
      this.state = 'turn-right';
      this.movementMode = 'grounded';
    } else {
      this.state = 'idle';
      this.movementMode = 'grounded';
    }

    // 6. Dual Camera System (Third-Person with Accurate Collision + First-Person Eye-Level + Smooth Blend)
    const insideInterior = region.isInsideInterior
      ? region.isInsideInterior(this.position.x, this.position.z)
      : region.id === 'central-valley' &&
        this.position.x >= -7.5 &&
        this.position.x <= 7.5 &&
        this.position.z >= -31.5 &&
        this.position.z <= -19.5;

    const targetBlend = this.cameraMode === 'first-person' ? 1 : 0;
    this.firstPersonBlend = THREE.MathUtils.damp(this.firstPersonBlend, targetBlend, 12.5, clampedDt);
    if (Math.abs(this.firstPersonBlend - targetBlend) < 0.002) {
      this.firstPersonBlend = targetBlend;
    }

    // --- Third-Person GTA5/Fortnite Over-The-Shoulder Follow Camera ---
    const desiredDist = insideInterior
      ? Math.min(this.settings.cameraDistance, 4.2)
      : this.inWaterNow
        ? Math.max(this.settings.cameraDistance, 6.2)
        : this.settings.cameraDistance;
    this.camDistance = THREE.MathUtils.damp(this.camDistance, desiredDist, 9.5, clampedDt);

    const shoulderOffset = 0.42 * (1 - this.firstPersonBlend);
    const swimPostureDrop = this.swimBlend * (divingNow ? 0.68 : 0.42);
    const postureDrop = Math.max(
      swimPostureDrop,
      this.isSitting ? 0.36 : this.crouchBlend * 0.44
    );

    // Subtle velocity look-ahead gives smooth GTA5/Fortnite cinematic tracking during sprint & turns
    const targetAheadX = THREE.MathUtils.clamp(this.velX * 0.085, -0.85, 0.85) * (1 - this.firstPersonBlend);
    const targetAheadZ = THREE.MathUtils.clamp(this.velZ * 0.085, -0.85, 0.85) * (1 - this.firstPersonBlend);
    this.smoothLookAheadX = THREE.MathUtils.damp(this.smoothLookAheadX, targetAheadX, 5.5, clampedDt);
    this.smoothLookAheadZ = THREE.MathUtils.damp(this.smoothLookAheadZ, targetAheadZ, 5.5, clampedDt);

    // Subtle landing impact dip gives GTA5/Fortnite weight without jitter
    const landingDip = this.landTimer > 0 ? Math.sin(Math.min(1, this.landTimer / 0.16) * Math.PI) * 0.11 : 0;

    _tpPivot.set(
      this.position.x - cosC * shoulderOffset + this.smoothLookAheadX * 0.45,
      this.position.y + 1.58 - postureDrop - landingDip,
      this.position.z + sinC * shoulderOffset + this.smoothLookAheadZ * 0.45
    );

    const tpPitch = THREE.MathUtils.clamp(-this.lookPitch, -0.45, 1.04);
    const cosP = Math.cos(tpPitch);
    const sinP = Math.sin(tpPitch);
    const rayDirX = -sinC * cosP;
    const rayDirY = sinP;
    const rayDirZ = -cosC * cosP;

    const unobstructedDist = this.resolveCameraCollisionDistance(
      _tpPivot,
      rayDirX,
      rayDirY,
      rayDirZ,
      this.camDistance,
      region,
      extraBoxColliders
    );

    const colLambda = unobstructedDist < this.safeCamDistance ? 24 : 8.0;
    this.safeCamDistance = THREE.MathUtils.damp(
      this.safeCamDistance,
      unobstructedDist,
      colLambda,
      clampedDt
    );

    _tpDesiredPos.set(
      _tpPivot.x + rayDirX * this.safeCamDistance,
      _tpPivot.y + rayDirY * this.safeCamDistance,
      _tpPivot.z + rayDirZ * this.safeCamDistance
    );

    const tpCamGround = region.sampleHeight(_tpDesiredPos.x, _tpDesiredPos.z);
    const minCamClearance = this.inWaterNow ? 0.32 : 0.58;
    if (_tpDesiredPos.y < tpCamGround + minCamClearance) {
      _tpDesiredPos.y = tpCamGround + minCamClearance;
    }

    _tpLookTarget.set(
      _tpPivot.x + sinC * 4.2 + this.smoothLookAheadX,
      _tpPivot.y + Math.sin(this.lookPitch) * 2.8 + 0.12,
      _tpPivot.z + cosC * 4.2 + this.smoothLookAheadZ
    );

    // --- First-Person Eye-Level Camera Candidate ---
    const activeEyeHeight = this.eyeHeight - postureDrop;
    const bobPhase = performance.now() * 0.001 * (this.state === 'sprint' ? 13.0 : this.state === 'run' ? 10.6 : 7.0);
    const bobAmp =
      this.inWaterNow
        ? 0.03
        : this.grounded && this.speed > 0.4
          ? this.state === 'sprint'
            ? 0.056
            : this.state === 'run'
              ? 0.042
              : 0.022
          : 0;
    const bobY = Math.abs(Math.sin(bobPhase)) * bobAmp;
    const bobSway = Math.cos(bobPhase) * bobAmp * 0.52;

    _fpEyePos.set(
      this.position.x + sinC * 0.06 - cosC * bobSway,
      this.position.y + activeEyeHeight + bobY,
      this.position.z + cosC * 0.06 + sinC * bobSway
    );
    const fpGround = region.sampleHeight(_fpEyePos.x, _fpEyePos.z);
    if (_fpEyePos.y < fpGround + 0.35) {
      _fpEyePos.y = fpGround + 0.35;
    }

    const fpCosP = Math.cos(this.lookPitch);
    const fpSinP = Math.sin(this.lookPitch);
    _fpLookTarget.set(
      _fpEyePos.x + sinC * fpCosP * 10,
      _fpEyePos.y + fpSinP * 10,
      _fpEyePos.z + cosC * fpCosP * 10
    );

    // --- Smoothly Blend Between Third-Person and First-Person ---
    _blendedPos.lerpVectors(_tpDesiredPos, _fpEyePos, this.firstPersonBlend);
    _blendedLook.lerpVectors(_tpLookTarget, _fpLookTarget, this.firstPersonBlend);

    if (this.firstPersonBlend > 0.94) {
      this.camCurrentPos.copy(_blendedPos);
      this.camCurrentLook.copy(_blendedLook);
    } else {
      const posAlpha = 1 - Math.exp(-16 * clampedDt);
      const lookAlpha = 1 - Math.exp(-19 * clampedDt);
      this.camCurrentPos.lerp(_blendedPos, posAlpha);
      this.camCurrentLook.lerp(_blendedLook, lookAlpha);
    }

    camera.position.copy(this.camCurrentPos);
    camera.lookAt(this.camCurrentLook);

    const waterLevelNow = region.sampleWater ? region.sampleWater(this.position.x, this.position.z).waterLevel : 0;
    if (this.inWaterNow && camera.position.y < waterLevelNow - 0.03) {
      underwater = true;
    }

    const modeFovOffset = this.firstPersonBlend * 8;
    const sprintFovOffset = this.state === 'sprint' ? 7.5 : this.state === 'run' ? 4.0 : 0;
    const targetFov = THREE.MathUtils.clamp(
      this.settings.fov + modeFovOffset + sprintFovOffset,
      48,
      104
    );
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 8, clampedDt);
      camera.updateProjectionMatrix();
    }

    // 7. Detect current named region location
    let currentLocationName = insideInterior
      ? `${region.defaultTrailName ? region.defaultTrailName.split(' ')[0] : 'Region'} Interior`
      : region.defaultTrailName || 'Central Valley Trail';
    for (let i = 0; i < region.locations.length; i++) {
      const loc = region.locations[i];
      if (Math.hypot(this.position.x - loc.x, this.position.z - loc.z) <= loc.discoverRadius) {
        currentLocationName = loc.name;
        break;
      }
    }

    return {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      yaw: this.yaw,
      cameraYaw: this.camYaw,
      cameraPitch: this.lookPitch,
      cameraMode: this.cameraMode,
      firstPersonBlend: this.firstPersonBlend,
      speed: this.speed,
      acceleration: Math.round(this.acceleration * 10) / 10,
      turnRate: this.turnRate,
      state: this.state,
      movementMode: this.movementMode,
      grounded: this.grounded,
      insideInterior,
      currentLocationName,
      drivingVehicleName: null,
      drivingVehicleType: null,
      speedKmh: 0,
      inWater: this.inWaterNow,
      underwater,
      diving: divingNow,
      waterDepth: Math.round(waterDepth * 10) / 10,
      crouching: crouchingNow && !this.inWaterNow,
      sitting: this.isSitting,
      climbing: this.isClimbing,
      slopeAngleDeg: Math.round(this.slopeAngleDeg),
      verticalVelocity: Math.round(this.vy * 10) / 10,
      isStuck: this.isStuckFlag,
      stuckReason: this.stuckReason,
      lastBlockingColliderId: this.lastBlockingColliderId,
    };
  }

  /**
   * Unified Dual Camera Update while Driving a Vehicle or Speedboat.
   */
  public updateDrivingCamera(
    dt: number,
    region: LoadedRegionInstance,
    camera: THREE.PerspectiveCamera,
    vehiclePos: THREE.Vector3,
    vehicleYaw: number,
    speedKmh: number,
    seatHeight: number,
    vehicleName: string,
    vehicleType: VehicleTypeId
  ): PlayerTelemetry {
    const clampedDt = Math.min(Math.max(dt, 0.0001), 0.11);
    this.position.copy(vehiclePos);
    this.yaw = normalizeAngle(vehicleYaw);
    this.speed = speedKmh / 3.6;
    this.grounded = true;
    this.state = 'ride';
    this.movementMode = 'riding';
    this.clearStuckState();

    // Gently follow vehicle heading when moving (still allows mouse look)
    if (speedKmh > 4) {
      const diff = normalizeAngle(vehicleYaw - this.camYaw);
      this.camYaw = normalizeAngle(this.camYaw + diff * (1 - Math.exp(-3.4 * clampedDt)));
    }

    const targetBlend = this.cameraMode === 'first-person' ? 1 : 0;
    this.firstPersonBlend = THREE.MathUtils.damp(this.firstPersonBlend, targetBlend, 11, clampedDt);

    const sinC = Math.sin(this.camYaw);
    const cosC = Math.cos(this.camYaw);
    const chaseDist = Math.max(7.6, this.settings.cameraDistance + 2.0);

    _tpPivot.set(vehiclePos.x, vehiclePos.y + seatHeight + 0.9, vehiclePos.z);
    const tpPitch = THREE.MathUtils.clamp(-this.lookPitch, 0.08, 0.92);
    const cosP = Math.cos(tpPitch);
    const sinP = Math.sin(tpPitch);

    _tpDesiredPos.set(
      _tpPivot.x - sinC * cosP * chaseDist,
      _tpPivot.y + sinP * chaseDist,
      _tpPivot.z - cosC * cosP * chaseDist
    );
    const camGround = region.sampleHeight(_tpDesiredPos.x, _tpDesiredPos.z);
    if (_tpDesiredPos.y < camGround + 0.85) {
      _tpDesiredPos.y = camGround + 0.85;
    }
    _tpLookTarget.set(
      _tpPivot.x + sinC * 5.0,
      _tpPivot.y + Math.sin(this.lookPitch) * 2.0,
      _tpPivot.z + cosC * 5.0
    );

    // First-person cockpit / windshield view
    _fpEyePos.set(
      vehiclePos.x + Math.sin(vehicleYaw) * 0.4,
      vehiclePos.y + seatHeight + 0.62,
      vehiclePos.z + Math.cos(vehicleYaw) * 0.4
    );
    const fpCosP = Math.cos(this.lookPitch);
    const fpSinP = Math.sin(this.lookPitch);
    _fpLookTarget.set(
      _fpEyePos.x + sinC * fpCosP * 14,
      _fpEyePos.y + fpSinP * 14,
      _fpEyePos.z + cosC * fpCosP * 14
    );

    _blendedPos.lerpVectors(_tpDesiredPos, _fpEyePos, this.firstPersonBlend);
    _blendedLook.lerpVectors(_tpLookTarget, _fpLookTarget, this.firstPersonBlend);

    if (this.firstPersonBlend > 0.94) {
      this.camCurrentPos.copy(_blendedPos);
      this.camCurrentLook.copy(_blendedLook);
    } else {
      this.camCurrentPos.lerp(_blendedPos, 1 - Math.exp(-12 * clampedDt));
      this.camCurrentLook.lerp(_blendedLook, 1 - Math.exp(-15 * clampedDt));
    }

    camera.position.copy(this.camCurrentPos);
    camera.lookAt(this.camCurrentLook);

    const speedFovBoost = Math.min(11, (speedKmh / 90) * 11);
    const targetFov = THREE.MathUtils.clamp(
      this.settings.fov + this.firstPersonBlend * 7 + speedFovBoost,
      50,
      104
    );
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, clampedDt);
      camera.updateProjectionMatrix();
    }

    let currentLocationName = region.defaultTrailName || 'Open World Road';
    for (let i = 0; i < region.locations.length; i++) {
      const loc = region.locations[i];
      if (Math.hypot(this.position.x - loc.x, this.position.z - loc.z) <= loc.discoverRadius) {
        currentLocationName = loc.name;
        break;
      }
    }

    return {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      yaw: this.yaw,
      cameraYaw: this.camYaw,
      cameraPitch: this.lookPitch,
      cameraMode: this.cameraMode,
      firstPersonBlend: this.firstPersonBlend,
      speed: this.speed,
      acceleration: 0,
      turnRate: 0,
      state: 'ride',
      movementMode: 'riding',
      grounded: true,
      insideInterior: false,
      currentLocationName,
      drivingVehicleName: vehicleName,
      drivingVehicleType: vehicleType,
      speedKmh,
      vehicleAltitude: Math.max(0, Math.round((vehiclePos.y - region.sampleHeight(vehiclePos.x, vehiclePos.z)) * 10) / 10),
      isStuck: false,
      stuckReason: null,
    };
  }
}
