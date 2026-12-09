export type UniverseZoneId =
  | 'social-plaza'
  | 'central-city'
  | 'nature-valley'
  | 'fantasy-island'
  | 'adventure-zone';

export interface UniverseZoneMeta {
  id: UniverseZoneId;
  name: string;
  shortName: string;
  subtitle: string;
  accentHex: string;
  center: [number, number];
  spawn: [number, number];
  radius: number;
  landmarks: string[];
  rewardHint?: string;
}

export interface WorldRelicSpec {
  id: string;
  zoneId: UniverseZoneId;
  name: string;
  position: [number, number];
  xpReward: number;
}

export interface WorldProgressionState {
  userId: string;
  xp: number;
  rank: string;
  discoveredZones: UniverseZoneId[];
  collectedRelics: string[];
  completedChallenges: string[];
  unlockedCosmetics: string[];
  dailyChallengeDate: string | null;
  updatedAt: string;
}

/**
 * Multiplayer-ready presence architecture.
 * Ready to connect to a real-time WebSocket / room server in Phase 3.
 * Never populated with fake/simulated online users.
 */
export interface RemoteAvatarPresence {
  sessionId: string;
  userId: string;
  displayName: string;
  zoneId: UniverseZoneId;
  position: [number, number, number];
  rotationY: number;
  animation: string;
}

export interface WorldPresenceRoomState {
  mode: 'solo-local' | 'multiplayer-connected';
  roomId: string;
  activeZone: UniverseZoneId;
  remotePlayers: RemoteAvatarPresence[];
  statusNote: string;
}

export type PetCompanionMode = 'follow' | 'stay' | 'explore' | 'sit' | 'sleep';

export type WorldCameraMode = 'third-person' | 'free-orbit' | 'aerial';

export interface WorldInteractablePrompt {
  id: string;
  label: string;
  actionLabel: string;
  kind: 'door' | 'kiosk' | 'sign' | 'relic' | 'rune' | 'chest' | 'stage' | 'portal';
  zoneId: UniverseZoneId;
  description: string;
}
