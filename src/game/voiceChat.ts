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

export interface VoiceCallbacks {
  onSendOffer: (toId: string, sdp: RTCSessionDescriptionInit, directCall?: boolean) => void;
  onSendAnswer: (toId: string, sdp: RTCSessionDescriptionInit) => void;
  onSendIce: (toId: string, candidate: RTCIceCandidateInit) => void;
  onSendState: (muted: boolean, speaking: boolean, inCallWith?: string | null) => void;
  onHudUpdate: (peers: VoicePeerHud[], localSpeaking: boolean) => void;
}

interface PeerConn {
  playerId: string;
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  sourceNode: MediaStreamAudioSourceNode | null;
  gainNode: GainNode | null;
  filterNode: BiquadFilterNode | null;
  pannerNode: StereoPannerNode | null;
  muted: boolean;
  speaking: boolean;
  inDirectCall: boolean;
  connected: boolean;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export const MAX_VOICE_DISTANCE = 42; // Beyond 42m = silent unless on direct phone call
export const FULL_VOICE_DISTANCE = 3.5;

/**
 * Spatial Proximity Voice Chat engine (WebRTC + Web Audio API).
 * - Distance-based attenuation (smooth inverse curve from 3.5m to 42m)
 * - Low-pass filter muffling so distant players genuinely sound farther away
 * - Left/right stereo panning relative to local player yaw
 * - Optional direct phone call mode that bypasses distance attenuation
 */
export class ProximityVoiceManager {
  private ctx: AudioContext | null = null;
  private localStream: MediaStream | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localFreqData: Uint8Array<ArrayBuffer> | null = null;
  private peers = new Map<string, PeerConn>();
  private enabled = false;
  private muted = false;
  private localSpeaking = false;
  private directCallTargetId: string | null = null;
  private callbacks: VoiceCallbacks;
  private updateTimer: number | null = null;
  private lastStateSent = '';
  private remotePlayers: RemotePlayerState[] = [];
  private localPos = { x: 0, y: 6, z: 0, yaw: 0 };
  private selfId = '';

  constructor(callbacks: VoiceCallbacks) {
    this.callbacks = callbacks;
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

    // Deterministic initiator: higher socket ID creates offer to avoid glare
    for (const p of players) {
      if (!this.peers.has(p.playerId) && this.selfId && this.selfId > p.playerId) {
        void this.callPeer(p.playerId, this.directCallTargetId === p.playerId);
      }
    }
    this.emitHud();
  }

  public async enable(): Promise<{ ok: boolean; error?: string }> {
    if (this.enabled) return { ok: true };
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

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume().catch(() => {});
      }

      const micSource = this.ctx.createMediaStreamSource(this.localStream);
      this.localAnalyser = this.ctx.createAnalyser();
      this.localAnalyser.fftSize = 256;
      this.localFreqData = new Uint8Array(new ArrayBuffer(this.localAnalyser.frequencyBinCount));
      micSource.connect(this.localAnalyser);

      this.enabled = true;
      this.setMuted(this.muted);
      this.startLoop();

      // Initiate connections with already-present peers
      for (const p of this.remotePlayers) {
        if (!this.peers.has(p.playerId) && this.selfId && this.selfId > p.playerId) {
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
    this.enabled = false;
    this.directCallTargetId = null;
    if (this.updateTimer !== null) {
      window.clearInterval(this.updateTimer);
      this.updateTimer = null;
    }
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
    this.localAnalyser = null;
    this.localFreqData = null;
    this.localSpeaking = false;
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
    this.directCallTargetId = targetPlayerId;
    const peer = targetPlayerId ? this.peers.get(targetPlayerId) : null;
    if (peer) peer.inDirectCall = true;
    for (const [id, p] of this.peers.entries()) {
      if (id !== targetPlayerId) p.inDirectCall = false;
    }
    if (targetPlayerId && this.enabled && !this.peers.has(targetPlayerId)) {
      void this.callPeer(targetPlayerId, true);
    }
    this.callbacks.onSendState(this.muted, this.localSpeaking, targetPlayerId);
    this.emitHud();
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

    const conn: PeerConn = {
      playerId,
      pc,
      audioEl,
      sourceNode: null,
      gainNode: null,
      filterNode: null,
      pannerNode: null,
      muted: false,
      speaking: false,
      inDirectCall: directCall,
      connected: false,
    };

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
      this.emitHud();
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0];
      if (!stream) return;
      audioEl.srcObject = stream;
      if (this.ctx) {
        try {
          if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
          // Mute raw element so spatial Web Audio graph owns output
          audioEl.volume = 0;
          const src = this.ctx.createMediaStreamSource(stream);
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 18000;
          const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
          const gain = this.ctx.createGain();
          gain.gain.value = 0.0;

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
        } catch {
          audioEl.volume = 0.7;
        }
      }
      void audioEl.play().catch(() => {});
      conn.connected = true;
      this.emitHud();
    };

    this.peers.set(playerId, conn);
    return conn;
  }

  public async callPeer(playerId: string, directCall = false): Promise<void> {
    if (!this.enabled) return;
    const conn = this.ensurePeer(playerId, directCall);
    try {
      const offer = await conn.pc.createOffer();
      await conn.pc.setLocalDescription(offer);
      this.callbacks.onSendOffer(playerId, offer, directCall);
    } catch {
      // ignore negotiation errors
    }
  }

  public async handleOffer(
    fromId: string,
    sdp: RTCSessionDescriptionInit,
    directCall?: boolean
  ): Promise<void> {
    if (!this.enabled) return;
    const conn = this.ensurePeer(fromId, Boolean(directCall));
    try {
      await conn.pc.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await conn.pc.createAnswer();
      await conn.pc.setLocalDescription(answer);
      this.callbacks.onSendAnswer(fromId, answer);
    } catch {
      // ignore negotiation errors
    }
  }

  public async handleAnswer(fromId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const conn = this.peers.get(fromId);
    if (!conn) return;
    try {
      await conn.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    } catch {
      // ignore
    }
  }

  public async handleIce(fromId: string, candidate: RTCIceCandidateInit): Promise<void> {
    const conn = this.peers.get(fromId);
    if (!conn) return;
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
    inCallWith?: string | null
  ): void {
    const conn = this.peers.get(fromId);
    if (conn) {
      conn.muted = muted;
      conn.speaking = speaking;
      conn.inDirectCall = inCallWith === this.selfId || this.directCallTargetId === fromId;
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
    const norm = Math.max(0, Math.min(1, (dist - FULL_VOICE_DISTANCE) / (MAX_VOICE_DISTANCE - FULL_VOICE_DISTANCE)));
    const gain = Math.pow(1 - norm, 2.0);
    // Low-pass filter muffles voice as player moves away (20kHz close -> 420Hz far)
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
        this.localSpeaking = avg > 16;
      } else {
        this.localSpeaking = false;
      }

      const stateKey = `${this.muted ? 1 : 0}:${this.localSpeaking ? 1 : 0}:${this.directCallTargetId ?? ''}`;
      if (stateKey !== this.lastStateSent) {
        this.lastStateSent = stateKey;
        this.callbacks.onSendState(this.muted, this.localSpeaking, this.directCallTargetId);
      }

      // Apply spatial attenuation to every connected peer
      const now = this.ctx?.currentTime ?? 0;
      for (const p of this.remotePlayers) {
        const conn = this.peers.get(p.playerId);
        if (!conn) continue;
        const sp = this.computeSpatialForPlayer(p);
        if (conn.gainNode && conn.filterNode && this.ctx) {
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
