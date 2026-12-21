import { FurnitureSaveData } from './furniture';
import { PlayerSkinConfig } from './skins';
import { VoxelSnapshot, WorldSaveData } from './world';
import type { VehicleNetState } from './vehicles3D';

export interface AccountProfile {
  id: number;
  username: string;
  displayName: string;
  hasGoogleLink: boolean;
  skin: PlayerSkinConfig;
}

export interface WorldSummary {
  id: string;
  code: string;
  ownerAccountId: number;
  ownerUsername: string;
  name: string;
  description: string;
  isPublic: boolean;
  timeOfDay: 'day' | 'sunset' | 'night';
  previewImage: string;
  modifiedCount: number;
  furnitureCount: number;
  onlineCount: number;
  updatedAt: string;
}

export interface WorldDetail extends WorldSummary {
  worldData: {
    world: WorldSaveData;
    furniture: FurnitureSaveData;
  };
  messages: ChatMessageItem[];
}

export interface ChatMessageItem {
  id: string | number;
  senderName: string;
  senderSkinId: string;
  message: string;
  createdAt: string;
}

export interface RemotePlayerState {
  playerId: string;
  username: string;
  displayName: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  flying: boolean;
  heldBlockId: number;
  swingSeq: number;
  skin: PlayerSkinConfig;
  updatedAt: number;
}

export interface LocalPlayerMotion {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  flying: boolean;
  heldBlockId: number;
  swingSeq: number;
}

export interface WorldDeltaPayload {
  voxels: VoxelSnapshot[];
  furniture?: FurnitureSaveData;
}

export interface RoomSleepState {
  sleepingIds: string[];
  sleepingNames: string[];
  totalPlayers: number;
  resolveAtMs: number | null;
}

export type ServerWsMessage =
  | {
      type: 'room:joined';
      selfId: string;
      worldId: string;
      worldCode: string;
      worldName: string;
      timeOfDay: 'day' | 'sunset' | 'night';
      clockMinutes?: number;
      clockServerMs?: number;
      sleepState?: RoomSleepState;
      vehicles?: VehicleNetState[];
      players: RemotePlayerState[];
      messages: ChatMessageItem[];
      worldData?: { world: WorldSaveData; furniture: FurnitureSaveData };
    }
  | { type: 'player:join'; player: RemotePlayerState }
  | { type: 'player:leave'; playerId: string }
  | {
      type: 'player:move';
      playerId: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      flying: boolean;
      heldBlockId: number;
      swingSeq: number;
      t: number;
    }
  | { type: 'player:skin'; playerId: string; displayName: string; skin: PlayerSkinConfig }
  | {
      type: 'world:delta';
      fromId: string;
      voxels: VoxelSnapshot[];
      furniture?: FurnitureSaveData;
    }
  | { type: 'world:time'; fromId: string; timeOfDay: 'day' | 'sunset' | 'night' }
  | { type: 'clock:sync'; clockMinutes: number; clockServerMs: number; timeOfDay: 'day' | 'sunset' | 'night' }
  | { type: 'sleep:state'; state: RoomSleepState }
  | {
      type: 'sleep:wake';
      clockMinutes: number;
      clockServerMs: number;
      timeOfDay: 'day' | 'sunset' | 'night';
      skippedMinutes: number;
    }
  | { type: 'vehicle:update'; fromId: string; vehicle: VehicleNetState }
  | { type: 'chat:message'; msg: ChatMessageItem }
  | { type: 'voice:offer'; fromId: string; sdp: RTCSessionDescriptionInit; directCall?: boolean }
  | { type: 'voice:answer'; fromId: string; sdp: RTCSessionDescriptionInit }
  | { type: 'voice:ice'; fromId: string; candidate: RTCIceCandidateInit }
  | {
      type: 'voice:state';
      fromId: string;
      muted: boolean;
      speaking: boolean;
      inCallWith?: string | null;
      callAction?: 'ready' | 'ring' | 'decline' | 'hangup';
    }
  | {
      type: 'economy:pix_received';
      fromNick: string;
      fromBank: string;
      toNick: string;
      toBank: string;
      amount: number;
      description: string;
      txId: string;
    }
  | {
      type: 'whatsapp:message';
      msg: {
        id: string;
        roomId: string;
        senderUid: string;
        senderName: string;
        senderNick: string;
        text: string;
        msgType: 'text' | 'pix' | 'video' | 'call';
        metaLabel?: string;
        createdAt: string;
      };
    }
  | { type: 'pong'; clientTs: number; serverTs: number }
  | { type: 'error'; message: string };

export type ClientWsMessage =
  | {
      type: 'room:join';
      worldId: string;
      worldCode?: string;
      token?: string;
      guestName?: string;
      skin: PlayerSkinConfig;
      motion: LocalPlayerMotion;
    }
  | {
      type: 'player:move';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      flying: boolean;
      heldBlockId: number;
      swingSeq: number;
      t: number;
    }
  | { type: 'player:skin'; displayName: string; skin: PlayerSkinConfig }
  | { type: 'world:delta'; voxels: VoxelSnapshot[]; furniture?: FurnitureSaveData }
  | { type: 'world:time'; timeOfDay: 'day' | 'sunset' | 'night' }
  | { type: 'sleep:toggle'; sleeping: boolean }
  | { type: 'vehicle:update'; vehicle: VehicleNetState }
  | { type: 'chat:send'; message: string }
  | { type: 'voice:offer'; toId: string; sdp: RTCSessionDescriptionInit; directCall?: boolean }
  | { type: 'voice:answer'; toId: string; sdp: RTCSessionDescriptionInit }
  | { type: 'voice:ice'; toId: string; candidate: RTCIceCandidateInit }
  | {
      type: 'voice:state';
      muted: boolean;
      speaking: boolean;
      inCallWith?: string | null;
      callAction?: 'ready' | 'ring' | 'decline' | 'hangup';
      targetId?: string;
    }
  | {
      type: 'economy:pix_notify';
      fromNick: string;
      fromBank: string;
      toNick: string;
      toBank: string;
      amount: number;
      description: string;
      txId: string;
    }
  | {
      type: 'whatsapp:send';
      msg: {
        id: string;
        roomId: string;
        senderUid: string;
        senderName: string;
        senderNick: string;
        text: string;
        msgType: 'text' | 'pix' | 'video' | 'call';
        metaLabel?: string;
        createdAt: string;
      };
    }
  | { type: 'ping'; clientTs: number };
