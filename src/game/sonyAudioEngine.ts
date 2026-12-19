export type SonyEqMode = 'MUSIC' | 'MOVIE/GAME' | 'FOOTBALL';
export type SonyDjEffect = 'NONE' | 'FLANGER' | 'ISOLATOR' | 'SOUND FLASH' | 'PHASER';
export type SonyPlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface SonyTrackItem {
  id: string;
  title: string;
  channel: string;
  duration?: string;
}

export interface SonyAudioState {
  power: boolean;
  playing: boolean;
  volume: number; // 0..100 user master volume
  bass: number; // 0..100 subwoofer bass level
  eq: SonyEqMode;
  djEffect: SonyDjEffect;
  genre: string;
  currentTrack: SonyTrackItem | null;
  queue: SonyTrackItem[];
  queueIndex: number;
  spatialVolume: number; // 0..100 computed live from camera distance & walls
  occluded: boolean;
  activeRackUid: string | null;
  beatPulse: number; // 0..1 live rhythmic energy
  rumbleDrive: number; // 0..1 effective physical shake factor (bass * vol * spatial)
  playerStatus: SonyPlayerStatus;
  statusNote: string | null;
}

type Listener = (s: SonyAudioState) => void;

const STORAGE_KEY = 'voxel_town_sony_audio_v1';

class SonyAudioEngine {
  private state: SonyAudioState = {
    power: true,
    playing: false,
    volume: 78,
    bass: 82,
    eq: 'MUSIC',
    djEffect: 'NONE',
    genre: 'Brega',
    currentTrack: null,
    queue: [],
    queueIndex: 0,
    spatialVolume: 78,
    occluded: false,
    activeRackUid: null,
    beatPulse: 0,
    rumbleDrive: 0,
    playerStatus: 'idle',
    statusNote: null,
  };

  private listeners = new Set<Listener>();
  private beatClock = 0;
  private lastKickIdx = -1;
  private ctx: AudioContext | null = null;
  private muted = false;
  private consecutiveErrors = 0;

  constructor() {
    this.loadPrefs();
  }

  private loadPrefs(): void {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return;
      const p = JSON.parse(raw) as Partial<SonyAudioState>;
      if (typeof p.volume === 'number') this.state.volume = Math.max(0, Math.min(100, Math.round(p.volume)));
      if (typeof p.bass === 'number') this.state.bass = Math.max(0, Math.min(100, Math.round(p.bass)));
      if (p.eq === 'MUSIC' || p.eq === 'MOVIE/GAME' || p.eq === 'FOOTBALL') this.state.eq = p.eq;
      if (typeof p.genre === 'string' && p.genre.trim()) this.state.genre = p.genre.slice(0, 40);
    } catch {
      // ignore storage errors
    }
  }

  private savePrefs(): void {
    try {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          volume: this.state.volume,
          bass: this.state.bass,
          eq: this.state.eq,
          genre: this.state.genre,
        })
      );
    } catch {
      // ignore
    }
  }

  public getState(): SonyAudioState {
    return this.state;
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.state);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public setPower(on: boolean): void {
    this.unlockAudio();
    this.state = {
      ...this.state,
      power: on,
      playing: on ? this.state.playing : false,
      playerStatus: on ? (this.state.playing ? 'loading' : 'idle') : 'idle',
      statusNote: null,
    };
    this.emit();
  }

  public togglePower(): void {
    this.setPower(!this.state.power);
  }

  public setPlaying(playing: boolean): void {
    this.unlockAudio();
    if (playing && !this.state.power) {
      this.state = {
        ...this.state,
        power: true,
        playing: true,
        playerStatus: this.state.currentTrack ? 'loading' : 'idle',
        statusNote: null,
      };
    } else {
      this.state = {
        ...this.state,
        playing,
        playerStatus: playing ? (this.state.currentTrack ? 'loading' : 'idle') : 'paused',
        statusNote: null,
      };
    }
    this.emit();
  }

  public setVolume(vol: number): void {
    this.state = { ...this.state, volume: Math.max(0, Math.min(100, Math.round(vol))) };
    this.savePrefs();
    this.emit();
  }

  public adjustVolume(delta: number): void {
    this.setVolume(this.state.volume + delta);
  }

  public setBass(bass: number): void {
    this.state = { ...this.state, bass: Math.max(0, Math.min(100, Math.round(bass))) };
    this.savePrefs();
    this.emit();
  }

  public adjustBass(delta: number): void {
    this.setBass(this.state.bass + delta);
  }

  public setEq(eq: SonyEqMode): void {
    this.state = { ...this.state, eq };
    this.savePrefs();
    this.emit();
  }

  public setDjEffect(djEffect: SonyDjEffect): void {
    this.state = {
      ...this.state,
      djEffect: this.state.djEffect === djEffect ? 'NONE' : djEffect,
    };
    this.emit();
  }

  public setGenre(genre: string): void {
    this.state = { ...this.state, genre };
    this.savePrefs();
    this.emit();
  }

  public setActiveRack(uid: string | null): void {
    if (this.state.activeRackUid === uid) return;
    this.state = { ...this.state, activeRackUid: uid };
    this.emit();
  }

  public setQueueAndPlay(queue: SonyTrackItem[], startIndex = 0, genre?: string): void {
    this.unlockAudio();
    this.consecutiveErrors = 0;
    const safeIdx = Math.max(0, Math.min(queue.length - 1, startIndex));
    const track = queue[safeIdx] ?? null;
    this.state = {
      ...this.state,
      power: Boolean(track) ? true : this.state.power,
      playing: Boolean(track),
      queue,
      queueIndex: safeIdx,
      currentTrack: track,
      genre: genre ?? this.state.genre,
      playerStatus: track ? 'loading' : 'idle',
      statusNote: null,
    };
    if (genre) this.savePrefs();
    this.emit();
  }

  public playTrackAt(index: number): void {
    this.unlockAudio();
    if (this.state.queue.length === 0) return;
    const idx = ((index % this.state.queue.length) + this.state.queue.length) % this.state.queue.length;
    this.state = {
      ...this.state,
      power: true,
      playing: true,
      queueIndex: idx,
      currentTrack: this.state.queue[idx],
      playerStatus: 'loading',
      statusNote: null,
    };
    this.emit();
  }

  public nextTrack(): void {
    this.consecutiveErrors = 0;
    this.playTrackAt(this.state.queueIndex + 1);
  }

  public prevTrack(): void {
    this.consecutiveErrors = 0;
    this.playTrackAt(this.state.queueIndex - 1);
  }

  public stop(): void {
    this.state = { ...this.state, playing: false, playerStatus: 'idle', statusNote: null };
    this.emit();
  }

  public setPlayerStatus(status: SonyPlayerStatus, note: string | null = null): void {
    if (status === 'playing') this.consecutiveErrors = 0;
    if (this.state.playerStatus === status && this.state.statusNote === note) return;
    this.state = { ...this.state, playerStatus: status, statusNote: note };
    this.emit();
  }

  public handlePlaybackError(): void {
    if (!this.state.power || this.state.queue.length === 0) return;
    this.consecutiveErrors += 1;
    if (this.consecutiveErrors <= 5 && this.state.queue.length > 1) {
      const idx = (this.state.queueIndex + 1) % this.state.queue.length;
      this.state = {
        ...this.state,
        queueIndex: idx,
        currentTrack: this.state.queue[idx],
        playerStatus: 'loading',
        statusNote: 'Faixa bloqueada, pulando...',
      };
      this.emit();
    } else {
      this.state = {
        ...this.state,
        playing: false,
        playerStatus: 'error',
        statusNote: 'Tente outra música ou busca.',
      };
      this.emit();
    }
  }

  public unlockAudio(): void {
    this.ensureAudioCtx();
  }

  /** Called from VoxelEngine every frame with live distance/wall-muffled volume */
  public updateSpatialAudio(spatialVolume: number, occluded: boolean, dt: number): void {
    const clampedVol = Math.max(0, Math.min(100, Math.round(spatialVolume)));
    this.state.spatialVolume = clampedVol;
    this.state.occluded = occluded;

    const safeDt = Math.min(0.05, Math.max(0, dt));
    const active = this.state.power && this.state.playing && this.state.volume > 0;

    if (!active) {
      this.state.beatPulse *= Math.exp(-safeDt * 10);
      this.state.rumbleDrive *= Math.exp(-safeDt * 8);
      if (this.state.beatPulse < 0.005) this.state.beatPulse = 0;
      if (this.state.rumbleDrive < 0.005) this.state.rumbleDrive = 0;
      return;
    }

    // Rhythmic sub-bass pulse tempo tailored to genre!
    const g = this.state.genre.toLowerCase();
    const bpm =
      g.includes('funk') || g.includes('piseiro') ? 132 :
      g.includes('eletr') ? 128 :
      g.includes('forr') ? 126 :
      g.includes('brega') ? 116 :
      g.includes('rock') ? 122 :
      g.includes('rap') || g.includes('trap') ? 96 :
      g.includes('lo-fi') || g.includes('gospel') || g.includes('mpb') ? 82 :
      118;

    this.beatClock += safeDt * (bpm / 60);
    const beatFrac = this.beatClock % 1;
    const kickIdx = Math.floor(this.beatClock);

    // Sharp punchy kick envelope (fast attack, smooth sub decay)
    const kickEnv = beatFrac < 0.08 ? beatFrac / 0.08 : Math.exp(-(beatFrac - 0.08) * 6.5);
    // Subtle secondary off-beat bounce
    const subPulse = Math.max(0, Math.sin(beatFrac * Math.PI * 2)) * 0.25;
    const eqBoost = this.state.eq === 'MUSIC' ? 1.0 : this.state.eq === 'MOVIE/GAME' ? 1.15 : 0.92;
    const djBoost = this.state.djEffect === 'SOUND FLASH' ? 1.25 : 1.0;

    this.state.beatPulse = Math.min(1, (kickEnv + subPulse) * eqBoost * djBoost);

    const bassNorm = this.state.bass / 100;
    const spatialNorm = clampedVol / 100;
    const volNorm = this.state.volume / 100;
    // Physical vibration intensity felt by nearby clutter, furniture & camera
    this.state.rumbleDrive = Math.min(
      1.35,
      this.state.beatPulse * Math.pow(bassNorm, 0.85) * (0.28 + 0.72 * volNorm) * Math.max(0.18, spatialNorm)
    );

    // Real subtle Web Audio sub-bass thump (low-frequency chest punch, never harsh!)
    if (kickIdx !== this.lastKickIdx) {
      this.lastKickIdx = kickIdx;
      const effBass = bassNorm * spatialNorm;
      if (!this.muted && effBass > 0.24 && this.state.currentTrack) {
        this.triggerSubBassThump(effBass, occluded);
      }
    }
  }

  private ensureAudioCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      // Only resume silently if user has already interacted with page
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Synthesizes a deep tactile subwoofer low-end thump (< 90Hz) scaled by bass + distance + wall muffling */
  private triggerSubBassThump(intensity: number, occluded: boolean): void {
    const ctx = this.ensureAudioCtx();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const startHz = occluded ? 62 : 78;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = occluded ? 74 : 112;

    const gain = ctx.createGain();
    const peak = Math.min(0.19, intensity * 0.14 * (occluded ? 0.55 : 1.0));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }
}

export const sonyAudioEngine = new SonyAudioEngine();
