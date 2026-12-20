import type { RemotePlayerState } from './multiplayerTypes';

export interface VoicePeerHud {
  playerId: string;
  displayName: string;
  distance: number;
  volumePct: number;
  muted: boolean;
  speaking: boolean;
  connected: boolean;
  inDirectCall: boolean;
}

export interface IncomingCallInfo {
  fromId: string;
  displayName: string;
}

export type VoiceCallAction = 'ready' | 'ring' | 'decline' | 'hangup';

export interface VoiceCallbacks {
  onSendOffer: (toId: string, sdp: RTCSessionDescriptionInit, directCall?: boolean) => void;
  onSendAnswer: (toId: string, sdp: RTCSessionDescriptionInit) => void;
  onSendIce: (toId: string, candidate: RTCIceCandidateInit) => void;
  onSendState: (
    muted: boolean,
    speaking: boolean,
    inCallWith?: string | null,
    callAction?: VoiceCallAction,
    targetId?: string
  ) => void;
  onHudUpdate: (peers: VoicePeerHud[], localSpeaking: boolean) => void;
  onIncomingCall?: (call: IncomingCallInfo | null) => void;
  onDirectCallChange?: (targetPlayerId: string | null, peerName?: string) => void;
}

interface PeerConn {
  playerId: string;
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  sourceNode: MediaStreamAudioSourceNode | null;
  gainNode: GainNode | null;
  filterNode: BiquadFilterNode | null;
  pannerNode: StereoPannerNode | null;
  pendingIce: RTCIceCandidateInit[];
  makingOffer: boolean;
  ignoreOffer: boolean;
  muted: boolean;
  speaking: boolean;
  inDirectCall: boolean;
  connected: boolean;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export const MAX_VOICE_DISTANCE = 42; // Beyond 42m = silent unless on direct phone call
export const FULL_VOICE_DISTANCE = 3.5;

/**
 * Spatial Proximity Voice Chat + Direct Phone Call engine (WebRTC + Web Audio API).
 * - Perfect Negotiation glare handling so simultaneous offers never collide
 * - ICE candidate buffering until remoteDescription is set
 * - Pending incoming direct call banner when mic is not enabled yet
 * - Hidden DOM <audio> attachment + safe AudioContext resume for Android/Safari
 * - Ready handshake so late-joining mic enables automatically renegotiate
 */
export class ProximityVoiceManager {
  private ctx: AudioContext | null = null;
  private localStream: MediaStream | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localFreqData: Uint8Array<ArrayBuffer> | null = null;
  private audioContainer: HTMLDivElement | null = null;
  private peers = new Map<string, PeerConn>();
  private pendingOffers = new Map<string, { sdp: RTCSessionDescriptionInit; directCall: boolean }>();
  private pendingIceByPeer = new Map<string, RTCIceCandidateInit[]>();
  private enabled = false;
  private muted = false;
  private localSpeaking = false;
  private directCallTargetId: string | null = null;
  private incomingCallId: string | null = null;
  private callbacks: VoiceCallbacks;
  private updateTimer: number | null = null;
  private lastStateSent = '';
  private remotePlayers: RemotePlayerState[] = [];
  private localPos = { x: 0, y: 6, z: 0, yaw: 0 };
  private selfId = '';

  constructor(callbacks: VoiceCallbacks) {
    this.callbacks = callbacks;
  }

  private getAudioContainer(): HTMLDivElement {
    if (!this.audioContainer || !this.audioContainer.isConnected) {
      const div = document.createElement('div');
      div.setAttribute('data-blococraft-voice-audio', 'true');
      div.style.display = 'none';
      document.body.appendChild(div);
      this.audioContainer = div;
    }
    return this.audioContainer;
  }

  private getPlayerName(playerId: string): string {
    return this.remotePlayers.find((p) => p.playerId === playerId)?.displayName || 'Jogador';
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getDirectCallTargetId(): string | null {
    return this.directCallTargetId;
  }

  public setSelfId(id: string): void {
    this.selfId = id;
  }

  public setLocalPose(x: number, y: number, z: number, yaw: number): void {
    this.localPos.x = x;
    this.localPos.y = y;
    this.localPos.z = z;
    this.localPos.yaw = yaw;
  }

  public resumeAudio(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    for (const conn of this.peers.values()) {
      if (conn.audioEl.paused && conn.audioEl.srcObject) {
        void conn.audioEl.play().catch(() => {});
      }
    }
  }

  public setRemotePlayers(players: RemotePlayerState[]): void {
    this.remotePlayers = players;
    if (!this.enabled) {
      this.emitHud();
      return;
    }

    const activeIds = new Set(players.map((p) => p.playerId));
    for (const pid of Array.from(this.peers.keys())) {
      if (!activeIds.has(pid)) {
        this.closePeer(pid);
      }
    }
    for (const pid of Array.from(this.pendingOffers.keys())) {
      if (!activeIds.has(pid)) {
        this.pendingOffers.delete(pid);
      }
    }
    if (this.incomingCallId && !activeIds.has(this.incomingCallId)) {
      this.incomingCallId = null;
      this.callbacks.onIncomingCall?.(null);
    }
    if (this.directCallTargetId && !activeIds.has(this.directCallTargetId)) {
      this.directCallTargetId = null;
      this.callbacks.onDirectCallChange?.(null);
    }

    // Deterministic initiator: higher socket ID creates offer to avoid glare
    for (const p of players) {
      if (!this.peers.has(p.playerId) && this.selfId && this.selfId > p.playerId) {
        void this.callPeer(p.playerId, this.directCallTargetId === p.playerId);
      }
    }
    this.emitHud();
  }

  public async enable(): Promise<{ ok: boolean; error?: string }> {
    if (this.enabled) {
      this.resumeAudio();
      return { ok: true };
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { ok: false, error: 'Seu navegador não suporta microfone/WebRTC.' };
    }
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        if (this.ctx.state === 'suspended') {
          await this.ctx.resume().catch(() => {});
        }
        const micSource = this.ctx.createMediaStreamSource(this.localStream);
        this.localAnalyser = this.ctx.createAnalyser();
        this.localAnalyser.fftSize = 256;
        this.localFreqData = new Uint8Array(new ArrayBuffer(this.localAnalyser.frequencyBinCount));
        micSource.connect(this.localAnalyser);
      }

      this.enabled = true;
      this.muted = false;
      this.setMuted(false);
      this.startLoop();

      // Tell peers our mic is live so anyone who missed earlier negotiation re-offers immediately
      this.callbacks.onSendState(this.muted, false, this.directCallTargetId, 'ready');

      // Process any pending direct offers received before mic was turned on
      for (const [fromId, pending] of Array.from(this.pendingOffers.entries())) {
        if (fromId !== this.incomingCallId) {
          this.pendingOffers.delete(fromId);
          void this.handleOffer(fromId, pending.sdp, pending.directCall);
        }
      }

      // Initiate connections with already-present peers (higher ID initiates)
      for (const p of this.remotePlayers) {
        if (!this.peers.has(p.playerId) && !this.pendingOffers.has(p.playerId) && this.selfId && this.selfId > p.playerId) {
          void this.callPeer(p.playerId, this.directCallTargetId === p.playerId);
        }
      }
      this.emitHud();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Permissão de microfone negada ou dispositivo indisponível.' };
    }
  }

  public disable(): void {
    const prevDirect = this.directCallTargetId;
    this.enabled = false;
    this.directCallTargetId = null;
    this.incomingCallId = null;
    this.callbacks.onIncomingCall?.(null);
    this.callbacks.onDirectCallChange?.(null);
    if (this.updateTimer !== null) {
      window.clearInterval(this.updateTimer);
      this.updateTimer = null;
    }
    this.pendingOffers.clear();
    this.pendingIceByPeer.clear();
    for (const pid of Array.from(this.peers.keys())) {
      this.closePeer(pid);
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) track.stop();
      this.localStream = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    if (this.audioContainer) {
      this.audioContainer.remove();
      this.audioContainer = null;
    }
    this.localAnalyser = null;
    this.localFreqData = null;
    this.localSpeaking = false;
    this.lastStateSent = '';
    if (prevDirect) {
      this.callbacks.onSendState(true, false, null, 'hangup', prevDirect);
    }
    this.callbacks.onSendState(true, false, null);
    this.emitHud();
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.localStream) {
      for (const t of this.localStream.getAudioTracks()) {
        t.enabled = !mute;
      }
    }
    if (mute) this.localSpeaking = false;
    this.callbacks.onSendState(this.muted, this.localSpeaking, this.directCallTargetId);
    this.emitHud();
  }

  public setDirectCall(targetPlayerId: string | null): void {
    const prevTarget = this.directCallTargetId;
    this.directCallTargetId = targetPlayerId;

    for (const [id, p] of this.peers.entries()) {
      p.inDirectCall = id === targetPlayerId;
    }

    if (!targetPlayerId) {
      if (prevTarget) {
        this.callbacks.onSendState(this.muted, this.localSpeaking, null, 'hangup', prevTarget);
      }
      this.callbacks.onDirectCallChange?.(null);
      this.emitHud();
      return;
    }

    this.incomingCallId = null;
    this.callbacks.onIncomingCall?.(null);
    this.callbacks.onDirectCallChange?.(targetPlayerId, this.getPlayerName(targetPlayerId));
    this.callbacks.onSendState(this.muted, this.localSpeaking, targetPlayerId, 'ring', targetPlayerId);

    if (this.enabled) {
      this.resumeAudio();
      void this.callPeer(targetPlayerId, true);
    }
    this.emitHud();
  }

  public async acceptIncomingCall(fromId: string): Promise<{ ok: boolean; error?: string }> {
    const pending = this.pendingOffers.get(fromId);
    this.incomingCallId = null;
    this.callbacks.onIncomingCall?.(null);

    if (!this.enabled) {
      const res = await this.enable();
      if (!res.ok) {
        this.callbacks.onSendState(true, false, null, 'decline', fromId);
        return res;
      }
    }

    this.resumeAudio();
    this.directCallTargetId = fromId;
    this.callbacks.onDirectCallChange?.(fromId, this.getPlayerName(fromId));

    const existing = this.peers.get(fromId);
    if (existing) existing.inDirectCall = true;

    if (pending) {
      this.pendingOffers.delete(fromId);
      await this.handleOffer(fromId, pending.sdp, true);
    } else if (!existing || existing.pc.connectionState !== 'connected') {
      await this.callPeer(fromId, true);
    }

    this.callbacks.onSendState(this.muted, this.localSpeaking, fromId);
    this.emitHud();
    return { ok: true };
  }

  public declineIncomingCall(fromId: string): void {
    this.pendingOffers.delete(fromId);
    this.pendingIceByPeer.delete(fromId);
    if (this.incomingCallId === fromId) {
      this.incomingCallId = null;
      this.callbacks.onIncomingCall?.(null);
    }
    this.callbacks.onSendState(this.muted, this.localSpeaking, null, 'decline', fromId);
  }

  private ensurePeer(playerId: string, directCall = false): PeerConn {
    const existing = this.peers.get(playerId);
    if (existing) {
      if (directCall) existing.inDirectCall = true;
      return existing;
    }

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', '');
    audioEl.muted = false;
    audioEl.volume = 0;
    this.getAudioContainer().appendChild(audioEl);

    const conn: PeerConn = {
      playerId,
      pc,
      audioEl,
      sourceNode: null,
      gainNode: null,
      filterNode: null,
      pannerNode: null,
      pendingIce: this.pendingIceByPeer.get(playerId)?.splice(0) ?? [],
      makingOffer: false,
      ignoreOffer: false,
      muted: false,
      speaking: false,
      inDirectCall: directCall || this.directCallTargetId === playerId,
      connected: false,
    };
    this.pendingIceByPeer.delete(playerId);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.callbacks.onSendIce(playerId, ev.candidate.toJSON());
      }
    };

    pc.onconnectionstatechange = () => {
      conn.connected = pc.connectionState === 'connected';
      if (pc.connectionState === 'failed') {
        if (this.selfId > playerId || conn.inDirectCall) {
          pc.restartIce();
          void this.callPeer(playerId, conn.inDirectCall);
        }
      }
      this.emitHud();
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        conn.connected = true;
        this.emitHud();
      } else if (pc.iceConnectionState === 'failed' && (this.selfId > playerId || conn.inDirectCall)) {
        pc.restartIce();
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0] ?? new MediaStream([ev.track]);
      audioEl.srcObject = stream;
      if (this.ctx) {
        try {
          if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
          // Disconnect old nodes if renegotiated
          conn.sourceNode?.disconnect();
          conn.filterNode?.disconnect();
          conn.pannerNode?.disconnect();
          conn.gainNode?.disconnect();

          const src = this.ctx.createMediaStreamSource(stream);
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 18000;
          const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
          const gain = this.ctx.createGain();
          gain.gain.value = conn.inDirectCall ? 1.0 : 0.0;

          src.connect(filter);
          if (panner) {
            filter.connect(panner);
            panner.connect(gain);
          } else {
            filter.connect(gain);
          }
          gain.connect(this.ctx.destination);

          conn.sourceNode = src;
          conn.filterNode = filter;
          conn.pannerNode = panner;
          conn.gainNode = gain;
          // Mute raw element only when Web Audio context is actively running
          audioEl.volume = this.ctx.state === 'running' ? 0 : 0.85;
        } catch {
          audioEl.volume = 0.85;
        }
      } else {
        audioEl.volume = 0.85;
      }
      void audioEl.play().catch(() => {});
      conn.connected = true;
      this.emitHud();
    };

    this.peers.set(playerId, conn);
    return conn;
  }

  private async flushPendingIce(conn: PeerConn): Promise<void> {
    if (!conn.pc.remoteDescription || conn.pendingIce.length === 0) return;
    const queued = conn.pendingIce.splice(0, conn.pendingIce.length);
    for (const cand of queued) {
      try {
        await conn.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale ICE candidate
      }
    }
  }

  public async callPeer(playerId: string, directCall = false): Promise<void> {
    if (!this.enabled) return;
    const conn = this.ensurePeer(playerId, directCall);
    if (conn.makingOffer) return;
    try {
      conn.makingOffer = true;
      const offer = await conn.pc.createOffer({ offerToReceiveAudio: true });
      await conn.pc.setLocalDescription(offer);
      if (conn.pc.localDescription) {
        this.callbacks.onSendOffer(playerId, conn.pc.localDescription.toJSON(), directCall);
      }
    } catch {
      // ignore negotiation errors
    } finally {
      conn.makingOffer = false;
    }
  }

  public async handleOffer(
    fromId: string,
    sdp: RTCSessionDescriptionInit,
    directCall?: boolean
  ): Promise<void> {
    const isDirect = Boolean(directCall);

    // If receiver hasn't enabled mic yet: queue offer and ring UI for direct calls!
    if (!this.enabled) {
      this.pendingOffers.set(fromId, { sdp, directCall: isDirect });
      if (isDirect) {
        this.incomingCallId = fromId;
        this.callbacks.onIncomingCall?.({
          fromId,
          displayName: this.getPlayerName(fromId),
        });
      }
      return;
    }

    // If already in proximity voice and receiving a fresh direct call, alert user & switch to direct mode
    if (isDirect && this.directCallTargetId !== fromId) {
      this.directCallTargetId = fromId;
      this.callbacks.onDirectCallChange?.(fromId, this.getPlayerName(fromId));
    }

    const conn = this.ensurePeer(fromId, isDirect);
    const polite = this.selfId ? this.selfId < fromId : true;
    const offerCollision = conn.makingOffer || conn.pc.signalingState !== 'stable';
    conn.ignoreOffer = !polite && offerCollision;
    if (conn.ignoreOffer) return;

    try {
      if (offerCollision && conn.pc.signalingState !== 'stable') {
        await conn.pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
      }
      await conn.pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await this.flushPendingIce(conn);
      const answer = await conn.pc.createAnswer();
      await conn.pc.setLocalDescription(answer);
      if (conn.pc.localDescription) {
        this.callbacks.onSendAnswer(fromId, conn.pc.localDescription.toJSON());
      }
    } catch {
      // ignore negotiation errors
    }
    this.emitHud();
  }

  public async handleAnswer(fromId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const conn = this.peers.get(fromId);
    if (!conn) return;
    try {
      await conn.pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await this.flushPendingIce(conn);
    } catch {
      // ignore
    }
  }

  public async handleIce(fromId: string, candidate: RTCIceCandidateInit): Promise<void> {
    const conn = this.peers.get(fromId);
    if (!conn) {
      const buf = this.pendingIceByPeer.get(fromId) ?? [];
      buf.push(candidate);
      if (buf.length > 40) buf.shift();
      this.pendingIceByPeer.set(fromId, buf);
      return;
    }
    if (!conn.pc.remoteDescription) {
      conn.pendingIce.push(candidate);
      if (conn.pendingIce.length > 40) conn.pendingIce.shift();
      return;
    }
    try {
      await conn.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // ignore
    }
  }

  public handlePeerState(
    fromId: string,
    muted: boolean,
    speaking: boolean,
    inCallWith?: string | null,
    callAction?: VoiceCallAction
  ): void {
    const conn = this.peers.get(fromId);
    if (conn) {
      conn.muted = muted;
      conn.speaking = speaking;
      conn.inDirectCall = inCallWith === this.selfId || this.directCallTargetId === fromId;
    }

    if (callAction === 'ring' && inCallWith === this.selfId && !this.enabled) {
      this.incomingCallId = fromId;
      this.callbacks.onIncomingCall?.({
        fromId,
        displayName: this.getPlayerName(fromId),
      });
    } else if (callAction === 'decline' || callAction === 'hangup') {
      if (this.directCallTargetId === fromId) {
        this.directCallTargetId = null;
        if (conn) conn.inDirectCall = false;
        this.callbacks.onDirectCallChange?.(null);
      }
      if (this.incomingCallId === fromId) {
        this.incomingCallId = null;
        this.callbacks.onIncomingCall?.(null);
      }
    } else if (callAction === 'ready' && this.enabled) {
      // Peer just enabled microphone — renegotiate cleanly if not already connected
      const shouldOffer = this.directCallTargetId === fromId || (this.selfId && this.selfId > fromId);
      if (shouldOffer && (!conn || !conn.connected || conn.pc.connectionState !== 'connected')) {
        void this.callPeer(fromId, this.directCallTargetId === fromId);
      }
    }

    this.emitHud();
  }

  private closePeer(playerId: string): void {
    const conn = this.peers.get(playerId);
    if (!conn) return;
    try {
      conn.sourceNode?.disconnect();
      conn.filterNode?.disconnect();
      conn.pannerNode?.disconnect();
      conn.gainNode?.disconnect();
      conn.pc.close();
      conn.audioEl.srcObject = null;
      conn.audioEl.remove();
    } catch {
      // ignore
    }
    this.peers.delete(playerId);
  }

  private computeSpatialForPlayer(p: RemotePlayerState): {
    dist: number;
    gain: number;
    cutoffHz: number;
    pan: number;
    isDirect: boolean;
  } {
    const dx = p.x - this.localPos.x;
    const dy = p.y - this.localPos.y;
    const dz = p.z - this.localPos.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const isDirect = this.directCallTargetId === p.playerId;

    if (isDirect) {
      return { dist, gain: 1.0, cutoffHz: 20000, pan: 0, isDirect: true };
    }

    if (dist >= MAX_VOICE_DISTANCE) {
      return { dist, gain: 0, cutoffHz: 320, pan: 0, isDirect: false };
    }

    // Smooth inverse-distance falloff
    const norm = Math.max(
      0,
      Math.min(1, (dist - FULL_VOICE_DISTANCE) / (MAX_VOICE_DISTANCE - FULL_VOICE_DISTANCE))
    );
    const gain = Math.pow(1 - norm, 2.0);
    // Low-pass filter muffles voice as player moves away (19kHz close -> 420Hz far)
    const cutoffHz = Math.round(420 + (1 - norm) * (1 - norm) * 18580);

    // Stereo panning based on local yaw
    const rightX = Math.cos(this.localPos.yaw);
    const rightZ = -Math.sin(this.localPos.yaw);
    const horiz = Math.max(0.001, Math.hypot(dx, dz));
    const pan = Math.max(-0.9, Math.min(0.9, (dx * rightX + dz * rightZ) / horiz));

    return { dist, gain, cutoffHz, pan, isDirect: false };
  }

  private startLoop(): void {
    if (this.updateTimer !== null) return;
    this.updateTimer = window.setInterval(() => {
      // Measure local mic energy for speaking badge
      if (this.localAnalyser && this.localFreqData && !this.muted) {
        this.localAnalyser.getByteFrequencyData(this.localFreqData);
        let sum = 0;
        for (let i = 0; i < this.localFreqData.length; i++) sum += this.localFreqData[i];
        const avg = sum / this.localFreqData.length;
        this.localSpeaking = avg > 14;
      } else {
        this.localSpeaking = false;
      }

      const stateKey = `${this.muted ? 1 : 0}:${this.localSpeaking ? 1 : 0}:${this.directCallTargetId ?? ''}`;
      if (stateKey !== this.lastStateSent) {
        this.lastStateSent = stateKey;
        this.callbacks.onSendState(this.muted, this.localSpeaking, this.directCallTargetId);
      }

      const ctxRunning = this.ctx?.state === 'running';
      const now = this.ctx?.currentTime ?? 0;
      for (const p of this.remotePlayers) {
        const conn = this.peers.get(p.playerId);
        if (!conn) continue;
        const sp = this.computeSpatialForPlayer(p);
        if (conn.gainNode && conn.filterNode && this.ctx && ctxRunning) {
          conn.audioEl.volume = 0;
          conn.gainNode.gain.setTargetAtTime(sp.gain, now, 0.08);
          conn.filterNode.frequency.setTargetAtTime(sp.cutoffHz, now, 0.1);
          if (conn.pannerNode) conn.pannerNode.pan.setTargetAtTime(sp.pan, now, 0.08);
        } else {
          conn.audioEl.volume = Math.max(0, Math.min(1, sp.gain));
        }
      }

      this.emitHud();
    }, 100);
  }

  private emitHud(): void {
    const hud: VoicePeerHud[] = this.remotePlayers.map((p) => {
      const conn = this.peers.get(p.playerId);
      const sp = this.computeSpatialForPlayer(p);
      return {
        playerId: p.playerId,
        displayName: p.displayName,
        distance: Math.round(sp.dist),
        volumePct: Math.round(sp.gain * 100),
        muted: conn?.muted ?? false,
        speaking: conn?.speaking ?? false,
        connected: conn?.connected ?? false,
        inDirectCall: sp.isDirect,
      };
    });
    this.callbacks.onHudUpdate(hud, this.localSpeaking);
  }
}
