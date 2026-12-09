import type { FoundationRegionId, PlayerLocomotionState, VehicleTypeId } from './types';

/**
 * Zynora World — Multiplayer-Ready Client Architecture Contracts.
 *
 * IMPORTANT DESIGN HONESTY:
 * This module provides clean, strongly-typed data contracts and a local-only
 * transport boundary so Zynora World can later connect to a real authoritative
 * WebSocket or Realtime backend without refactoring the 3D engine.
 * It intentionally NEVER spawns fake local bots pretending to be online players.
 */

export type MultiplayerConnectionMode = 'offline-local' | 'connecting' | 'connected';

export type WorldPermissionRole = 'owner' | 'co-builder' | 'visitor' | 'public-read';

export interface PlayerIdentityManifest {
  playerId: string;
  displayName: string;
  avatarPresetId: string;
  equippedSkinId?: string;
  petSpeciesId?: string;
}

export interface RemotePlayerTransformSnapshot {
  playerId: string;
  regionId: FoundationRegionId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  locomotion: PlayerLocomotionState;
  vehicleType?: VehicleTypeId | null;
  emoteId?: string | null;
  timestampMs: number;
}

export interface SharedPlotAccessRule {
  plotId: string;
  regionId: FoundationRegionId;
  ownerPlayerId: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  defaultRole: WorldPermissionRole;
  allowedBuilderIds: string[];
}

export interface WorldOwnershipManifest {
  worldInstanceId: string;
  ownerPlayerId: string;
  visibility: 'private' | 'friends' | 'public-shard';
  maxConcurrentPlayers: number;
  plots: SharedPlotAccessRule[];
  schemaVersion: number;
}

export type WorldDeltaEvent =
  | {
      type: 'player-transform';
      payload: RemotePlayerTransformSnapshot;
    }
  | {
      type: 'sandbox-place';
      payload: {
        actorId: string;
        regionId: FoundationRegionId;
        key: string;
        x: number;
        y: number;
        z: number;
        kind: 'block' | 'furniture';
        itemId: string;
        rotQuarter: number;
      };
    }
  | {
      type: 'sandbox-remove';
      payload: {
        actorId: string;
        regionId: FoundationRegionId;
        key: string;
      };
    }
  | {
      type: 'activity-completed';
      payload: {
        actorId: string;
        regionId: FoundationRegionId;
        activityKind: string;
        rewardXp: number;
        timestampMs: number;
      };
    };

export interface WorldSyncTransport {
  readonly mode: MultiplayerConnectionMode;
  readonly isAuthoritativeServerAttached: boolean;
  getLocalManifest(): WorldOwnershipManifest;
  publishDelta(event: WorldDeltaEvent): void;
  subscribeRemoteSnapshots(
    listener: (snapshots: RemotePlayerTransformSnapshot[]) => void
  ): () => void;
}

/**
 * Default local single-player transport. Records outgoing deltas cleanly in-memory
 * (capped ring buffer) for diagnostics and future backend handoff while keeping
 * remote player list honestly empty when offline.
 */
export class LocalSinglePlayerTransport implements WorldSyncTransport {
  public readonly mode: MultiplayerConnectionMode = 'offline-local';
  public readonly isAuthoritativeServerAttached = false;
  private manifest: WorldOwnershipManifest;
  private deltaLog: WorldDeltaEvent[] = [];

  constructor(ownerPlayerId: string) {
    this.manifest = {
      worldInstanceId: `local-zynora-${ownerPlayerId}`,
      ownerPlayerId,
      visibility: 'private',
      maxConcurrentPlayers: 32,
      plots: [],
      schemaVersion: 1,
    };
  }

  public getLocalManifest(): WorldOwnershipManifest {
    return this.manifest;
  }

  public publishDelta(event: WorldDeltaEvent): void {
    this.deltaLog.push(event);
    if (this.deltaLog.length > 64) {
      this.deltaLog.shift();
    }
  }

  public subscribeRemoteSnapshots(
    listener: (snapshots: RemotePlayerTransformSnapshot[]) => void
  ): () => void {
    // Offline local mode honestly emits 0 remote players — no fake online bots.
    listener([]);
    return () => {};
  }

  public getPendingDeltaCount(): number {
    return this.deltaLog.length;
  }
}
