import type { FurnitureSaveData } from './furniture';
import type {
  ChatMessageItem,
  ClientWsMessage,
  LocalPlayerMotion,
  RemotePlayerState,
  RoomSleepState,
  ServerWsMessage,
} from './multiplayerTypes';
import type { PlayerSkinConfig } from './skins';
import type { VoxelSnapshot } from './world';
import type { VehicleNetState } from './vehicles3D';

export interface MultiplayerClientCallbacks {
  onJoined?: (info: {
    selfId: string;
    worldId: string;
    worldCode: string;
    worldName: string;
    timeOfDay: 'day' | 'sunset' | 'night';
    clockMinutes?: number;
    clockServerMs?: number;
    sleepState?: RoomSleepState;
    vehicles?: VehicleNetState[];
    messages: ChatMessageItem[];
  }) => void;
  onPlayersChange?: (players: RemotePlayerState[]) => void;
  onPlayerLeave?: (playerId: string) => void;
  onWorldDelta?: (voxels: VoxelSnapshot[], furniture?: FurnitureSaveData) => void;
  onTimeChange?: (timeOfDay: 'day' | 'sunset' | 'night') => void;
  onClockSync?: (clockMinutes: number, clockServerMs: number, timeOfDay: 'day' | 'sunset' | 'night') => void;
  onSleepState?: (state: RoomSleepState) => void;
  onSleepWake?: (ev: {
    clockMinutes: number;
    clockServerMs: number;
    timeOfDay: 'day' | 'sunset' | 'night';
    skippedMinutes: number;
  }) => void;
  onVehicleUpdate?: (fromId: string, vehicle: VehicleNetState) => void;
  onChatMessage?: (msg: ChatMessageItem) => void;
  onVoiceOffer?: (fromId: string, sdp: RTCSessionDescriptionInit, directCall?: boolean) => void;
  onVoiceAnswer?: (fromId: string, sdp: RTCSessionDescriptionInit) => void;
  onVoiceIce?: (fromId: string, candidate: RTCIceCandidateInit) => void;
  onVoiceState?: (
    fromId: string,
    muted: boolean,
    speaking: boolean,
    inCallWith?: string | null,
    callAction?: 'ready' | 'ring' | 'decline' | 'hangup'
  ) => void;
  onPixReceived?: (ev: {
    fromNick: string;
    fromBank: string;
    toNick: string;
    toBank: string;
    amount: number;
    description: string;
    txId: string;
  }) => void;
  onWhatsAppMessage?: (msg: {
    id: string;
    roomId: string;
    senderUid: string;
    senderName: string;
    senderNick: string;
    text: string;
    msgType: 'text' | 'pix' | 'video' | 'call';
    metaLabel?: string;
    createdAt: string;
  }) => void;
  onPingChange?: (ms: number) => void;
  onStatusChange?: (status: 'connecting' | 'connected' | 'disconnected') => void;
  onError?: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private worldId = '';
  private worldCode = '';
  private token: string | undefined;
  private guestName = 'Jogador';
  private skin: PlayerSkinConfig;
  private selfId = '';
  private callbacks: MultiplayerClientCallbacks;
  private players = new Map<string, RemotePlayerState>();
  private closedManually = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private moveTimer: number | null = null;
  private lastMotionKey = '';
  private lastMotionSendMs = 0;
  private motionGetter: (() => LocalPlayerMotion) | null = null;
  private pendingDeltas: Array<{ voxels: VoxelSnapshot[]; furniture?: FurnitureSaveData }> = [];

  constructor(skin: PlayerSkinConfig, callbacks: MultiplayerClientCallbacks) {
    this.skin = skin;
    this.callbacks = callbacks;
  }

  public setMotionGetter(getter: () => LocalPlayerMotion): void {
    this.motionGetter = getter;
  }

  public getPlayersSnapshot(): RemotePlayerState[] {
    return Array.from(this.players.values());
  }

  public getSelfId(): string {
    return this.selfId;
  }

  public connect(
    worldId: string,
    opts: { worldCode?: string; token?: string; guestName?: string; skin: PlayerSkinConfig }
  ): void {
    this.disconnect();
    this.closedManually = false;
    this.worldId = worldId;
    this.worldCode = opts.worldCode ?? '';
    this.token = opts.token;
    this.guestName = opts.guestName || 'Jogador';
    this.skin = opts.skin;
    this.openSocket();
  }

  private openSocket(): void {
    if (this.closedManually || !this.worldId) return;
    this.callbacks.onStatusChange?.('connecting');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/multiplayer`;

    let socket: WebSocket;
    try {
      socket = new WebSocket(wsUrl);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      const motion = this.motionGetter?.() ?? {
        x: 0,
        y: 6,
        z: 0,
        yaw: 0,
        pitch: 0,
        flying: false,
        heldBlockId: 0,
        swingSeq: 0,
      };
      this.sendRaw({
        type: 'room:join',
        worldId: this.worldId,
        worldCode: this.worldCode || undefined,
        token: this.token,
        guestName: this.guestName,
        skin: this.skin,
        motion,
      });

      this.startLoops();
    };

    socket.onmessage = (ev) => {
      if (this.ws !== socket) return;
      let msg: ServerWsMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerWsMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
    };

    socket.onclose = () => {
      if (this.ws !== socket) return;
      this.stopLoops();
      this.ws = null;
      if (!this.closedManually) {
        this.callbacks.onStatusChange?.('disconnected');
        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      // handled cleanly by onclose
    };
  }

  private handleServerMessage(msg: ServerWsMessage): void {
    if (msg.type === 'room:joined') {
      this.players.clear();
      for (const p of msg.players) {
        this.players.set(p.playerId, p);
      }
      this.selfId = msg.selfId;
      this.callbacks.onStatusChange?.('connected');
      this.callbacks.onJoined?.({
        selfId: msg.selfId,
        worldId: msg.worldId,
        worldCode: msg.worldCode,
        worldName: msg.worldName,
        timeOfDay: msg.timeOfDay,
        clockMinutes: msg.clockMinutes,
        clockServerMs: msg.clockServerMs,
        sleepState: msg.sleepState,
        vehicles: msg.vehicles,
        messages: msg.messages,
      });
      this.callbacks.onPlayersChange?.(this.getPlayersSnapshot());

      // Flush any buffered block changes made during temporary reconnect
      if (this.pendingDeltas.length > 0) {
        const queue = this.pendingDeltas.splice(0, this.pendingDeltas.length);
        for (const item of queue) {
          this.sendWorldDelta(item.voxels, item.furniture);
        }
      }
      return;
    }

    if (msg.type === 'player:join') {
      this.players.set(msg.player.playerId, msg.player);
      this.callbacks.onPlayersChange?.(this.getPlayersSnapshot());
      return;
    }

    if (msg.type === 'player:leave') {
      if (this.players.delete(msg.playerId)) {
        this.callbacks.onPlayerLeave?.(msg.playerId);
        this.callbacks.onPlayersChange?.(this.getPlayersSnapshot());
      } else {
        this.callbacks.onPlayerLeave?.(msg.playerId);
      }
      return;
    }

    if (msg.type === 'player:move') {
      const existing = this.players.get(msg.playerId);
      if (existing) {
        existing.x = msg.x;
        existing.y = msg.y;
        existing.z = msg.z;
        existing.yaw = msg.yaw;
        existing.pitch = msg.pitch;
        existing.flying = msg.flying;
        existing.heldBlockId = msg.heldBlockId;
        existing.swingSeq = msg.swingSeq;
        existing.updatedAt = msg.t;
      }
      return;
    }

    if (msg.type === 'player:skin') {
      const existing = this.players.get(msg.playerId);
      if (existing) {
        existing.displayName = msg.displayName;
        existing.skin = msg.skin;
        this.callbacks.onPlayersChange?.(this.getPlayersSnapshot());
      }
      return;
    }

    if (msg.type === 'world:delta') {
      this.callbacks.onWorldDelta?.(msg.voxels, msg.furniture);
      return;
    }

    if (msg.type === 'world:time') {
      this.callbacks.onTimeChange?.(msg.timeOfDay);
      return;
    }

    if (msg.type === 'clock:sync') {
      this.callbacks.onClockSync?.(msg.clockMinutes, msg.clockServerMs, msg.timeOfDay);
      return;
    }

    if (msg.type === 'sleep:state') {
      this.callbacks.onSleepState?.(msg.state);
      return;
    }

    if (msg.type === 'sleep:wake') {
      this.callbacks.onSleepWake?.({
        clockMinutes: msg.clockMinutes,
        clockServerMs: msg.clockServerMs,
        timeOfDay: msg.timeOfDay,
        skippedMinutes: msg.skippedMinutes,
      });
      return;
    }

    if (msg.type === 'vehicle:update') {
      this.callbacks.onVehicleUpdate?.(msg.fromId, msg.vehicle);
      return;
    }

    if (msg.type === 'chat:message') {
      this.callbacks.onChatMessage?.(msg.msg);
      return;
    }

    if (msg.type === 'voice:offer') {
      this.callbacks.onVoiceOffer?.(msg.fromId, msg.sdp, msg.directCall);
      return;
    }

    if (msg.type === 'voice:answer') {
      this.callbacks.onVoiceAnswer?.(msg.fromId, msg.sdp);
      return;
    }

    if (msg.type === 'voice:ice') {
      this.callbacks.onVoiceIce?.(msg.fromId, msg.candidate);
      return;
    }

    if (msg.type === 'voice:state') {
      this.callbacks.onVoiceState?.(
        msg.fromId,
        msg.muted,
        msg.speaking,
        msg.inCallWith,
        msg.callAction
      );
      return;
    }

    if (msg.type === 'economy:pix_received') {
      this.callbacks.onPixReceived?.({
        fromNick: msg.fromNick,
        fromBank: msg.fromBank,
        toNick: msg.toNick,
        toBank: msg.toBank,
        amount: msg.amount,
        description: msg.description,
        txId: msg.txId,
      });
      return;
    }

    if (msg.type === 'whatsapp:message') {
      this.callbacks.onWhatsAppMessage?.(msg.msg);
      return;
    }

    if (msg.type === 'pong') {
      const rtt = Math.max(1, Date.now() - msg.clientTs);
      this.callbacks.onPingChange?.(rtt);
      return;
    }

    if (msg.type === 'error') {
      this.callbacks.onError?.(msg.message);
    }
  }

  private startLoops(): void {
    this.stopLoops();
    // Balanced real-time movement sync (~15Hz when moving, heartbeat every 1.5s)
    // Client interpolation in RemotePlayersManager keeps remote players silky smooth
    this.moveTimer = window.setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.motionGetter) return;
      const m = this.motionGetter();
      const key = `${m.x.toFixed(2)},${m.y.toFixed(2)},${m.z.toFixed(2)},${m.yaw.toFixed(2)},${m.pitch.toFixed(2)},${m.flying ? 1 : 0},${m.heldBlockId},${m.swingSeq}`;
      const now = Date.now();
      if (key === this.lastMotionKey && now - this.lastMotionSendMs < 1500) return;
      this.lastMotionKey = key;
      this.lastMotionSendMs = now;
      this.sendRaw({
        type: 'player:move',
        x: Math.round(m.x * 100) / 100,
        y: Math.round(m.y * 100) / 100,
        z: Math.round(m.z * 100) / 100,
        yaw: Math.round(m.yaw * 100) / 100,
        pitch: Math.round(m.pitch * 100) / 100,
        flying: m.flying,
        heldBlockId: m.heldBlockId,
        swingSeq: m.swingSeq,
        t: now,
      });
    }, 66);

    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendRaw({ type: 'ping', clientTs: Date.now() });
      }
    }, 3000);
    this.sendRaw({ type: 'ping', clientTs: Date.now() });
  }

  private stopLoops(): void {
    if (this.moveTimer !== null) {
      window.clearInterval(this.moveTimer);
      this.moveTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.closedManually || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, 1500);
  }

  private sendRaw(payload: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public sendWorldDelta(voxels: VoxelSnapshot[], furniture?: FurnitureSaveData): void {
    if (voxels.length === 0 && !furniture) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendRaw({ type: 'world:delta', voxels, furniture });
    } else if (!this.closedManually && this.worldId) {
      this.pendingDeltas.push({ voxels, furniture });
      if (this.pendingDeltas.length > 80) this.pendingDeltas.shift();
    }
  }

  public sendTimeOfDay(timeOfDay: 'day' | 'sunset' | 'night'): void {
    this.sendRaw({ type: 'world:time', timeOfDay });
  }

  public sendSleepToggle(sleeping: boolean): void {
    this.sendRaw({ type: 'sleep:toggle', sleeping });
  }

  public sendVehicleUpdate(vehicle: VehicleNetState): void {
    this.sendRaw({ type: 'vehicle:update', vehicle });
  }

  public sendSkinUpdate(displayName: string, skin: PlayerSkinConfig): void {
    this.skin = skin;
    this.guestName = displayName;
    this.sendRaw({ type: 'player:skin', displayName, skin });
  }

  public sendChat(message: string): void {
    const clean = message.trim();
    if (!clean) return;
    this.sendRaw({ type: 'chat:send', message: clean });
  }

  public sendVoiceOffer(toId: string, sdp: RTCSessionDescriptionInit, directCall?: boolean): void {
    this.sendRaw({ type: 'voice:offer', toId, sdp, directCall });
  }

  public sendVoiceAnswer(toId: string, sdp: RTCSessionDescriptionInit): void {
    this.sendRaw({ type: 'voice:answer', toId, sdp });
  }

  public sendVoiceIce(toId: string, candidate: RTCIceCandidateInit): void {
    this.sendRaw({ type: 'voice:ice', toId, candidate });
  }

  public sendVoiceState(
    muted: boolean,
    speaking: boolean,
    inCallWith?: string | null,
    callAction?: 'ready' | 'ring' | 'decline' | 'hangup',
    targetId?: string
  ): void {
    this.sendRaw({
      type: 'voice:state',
      muted,
      speaking,
      inCallWith,
      ...(callAction ? { callAction } : {}),
      ...(targetId ? { targetId } : {}),
    });
  }

  public sendPixNotify(payload: {
    fromNick: string;
    fromBank: string;
    toNick: string;
    toBank: string;
    amount: number;
    description: string;
    txId: string;
  }): void {
    this.sendRaw({ type: 'economy:pix_notify', ...payload });
  }

  public sendWhatsAppRelay(msg: {
    id: string;
    roomId: string;
    senderUid: string;
    senderName: string;
    senderNick: string;
    text: string;
    msgType: 'text' | 'pix' | 'video' | 'call';
    metaLabel?: string;
    createdAt: string;
  }): void {
    this.sendRaw({ type: 'whatsapp:send', msg });
  }

  public disconnect(): void {
    this.closedManually = true;
    this.stopLoops();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // ignore
      }
    }
    this.players.clear();
    this.pendingDeltas = [];
    this.lastMotionKey = '';
    this.callbacks.onPlayersChange?.([]);
    this.callbacks.onStatusChange?.('disconnected');
  }
}
