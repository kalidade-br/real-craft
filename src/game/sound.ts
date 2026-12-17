import { BLOCKS, BlockIdType, SoundMaterial } from './blocks';

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playFilteredNoise(duration: number, freqStart: number, freqEnd: number, gainPeak: number, filterType: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.45));
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), ctx.currentTime + duration);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  private playTone(freqStart: number, freqEnd: number, duration: number, type: OscillatorType, gainPeak: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), ctx.currentTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  private materialProfile(material: SoundMaterial): { freq: number; tone: number; type: OscillatorType } {
    switch (material) {
      case 'grass':
        return { freq: 750, tone: 150, type: 'triangle' };
      case 'dirt':
        return { freq: 520, tone: 120, type: 'triangle' };
      case 'stone':
        return { freq: 1300, tone: 230, type: 'square' };
      case 'wood':
        return { freq: 680, tone: 195, type: 'triangle' };
      case 'glass':
        return { freq: 2600, tone: 980, type: 'sine' };
      case 'leaves':
        return { freq: 1500, tone: 260, type: 'sine' };
    }
  }

  public playBreak(blockId: BlockIdType): void {
    const def = BLOCKS[blockId];
    if (!def) return;
    const p = this.materialProfile(def.soundMaterial);
    if (def.soundMaterial === 'glass') {
      this.playFilteredNoise(0.14, 3400, 1200, 0.14, 'highpass');
      this.playTone(1450, 720, 0.1, 'sine', 0.08);
      return;
    }
    this.playFilteredNoise(0.11, p.freq * 1.1, p.freq * 0.45, 0.15);
    this.playTone(p.tone, p.tone * 0.55, 0.08, p.type, 0.08);
  }

  public playPlace(blockId: BlockIdType): void {
    const def = BLOCKS[blockId];
    if (!def) return;
    const p = this.materialProfile(def.soundMaterial);
    this.playFilteredNoise(0.07, p.freq * 0.9, p.freq * 0.6, 0.1);
    this.playTone(p.tone * 1.15, p.tone * 0.8, 0.065, p.type, 0.09);
  }

  public playStep(blockId: BlockIdType): void {
    const def = BLOCKS[blockId];
    if (!def) return;
    const p = this.materialProfile(def.soundMaterial);
    this.playFilteredNoise(0.045, p.freq * 0.7, p.freq * 0.35, 0.035);
  }

  public playSelect(): void {
    this.playTone(540, 620, 0.035, 'sine', 0.035);
  }

  public playChestOpen(opening = true): void {
    if (opening) {
      this.playTone(185, 310, 0.14, 'triangle', 0.09);
      this.playFilteredNoise(0.11, 700, 420, 0.07);
    } else {
      this.playTone(290, 145, 0.12, 'triangle', 0.08);
      this.playFilteredNoise(0.08, 520, 260, 0.07);
    }
  }

  public playClick(): void {
    this.playTone(760, 420, 0.045, 'square', 0.06);
  }

  public playCraft(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(523.25, 659.25, 0.09, 'triangle', 0.08);
    window.setTimeout(() => {
      this.playTone(783.99, 1046.5, 0.12, 'triangle', 0.08);
    }, 65);
  }

  public playFuse(): void {
    this.playFilteredNoise(0.55, 3200, 1600, 0.11, 'highpass');
  }

  public playExplosion(): void {
    this.playFilteredNoise(0.62, 420, 65, 0.34, 'lowpass');
    this.playTone(115, 32, 0.45, 'sawtooth', 0.22);
  }

  public playNote(step: number): void {
    // 12-note C major / chromatic scale starting at C4 (261.63 Hz)
    const freqs = [
      261.63, 293.66, 329.63, 349.23, 392.0, 440.0,
      493.88, 523.25, 587.33, 659.25, 783.99, 880.0,
    ];
    const freq = freqs[((step % freqs.length) + freqs.length) % freqs.length];
    this.playTone(freq, freq * 0.995, 0.24, 'triangle', 0.14);
    this.playTone(freq * 2, freq * 1.99, 0.12, 'sine', 0.05);
  }

  public playChisel(): void {
    this.playFilteredNoise(0.06, 1800, 900, 0.11, 'bandpass');
    this.playTone(620, 390, 0.055, 'triangle', 0.09);
  }

  public playDoor(opening: boolean): void {
    if (opening) {
      this.playTone(170, 260, 0.12, 'triangle', 0.09);
      this.playFilteredNoise(0.08, 650, 340, 0.07);
    } else {
      this.playTone(230, 120, 0.1, 'triangle', 0.11);
      this.playFilteredNoise(0.09, 480, 180, 0.09);
    }
  }

  public playPlaster(): void {
    this.playFilteredNoise(0.11, 1450, 620, 0.13, 'bandpass');
    this.playTone(240, 175, 0.06, 'triangle', 0.06);
  }

  public playPaint(): void {
    this.playFilteredNoise(0.09, 2100, 1150, 0.09, 'bandpass');
    this.playTone(480, 560, 0.045, 'sine', 0.04);
  }
}

export const soundManager = new SoundManager();
