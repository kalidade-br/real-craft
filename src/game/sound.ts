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

  public playSwitchToggle(on: boolean): void {
    // Crisp tactile Brazilian rocker switch snap
    if (on) {
      this.playFilteredNoise(0.028, 3600, 1900, 0.14, 'highpass');
      this.playTone(1380, 620, 0.028, 'square', 0.065);
    } else {
      this.playFilteredNoise(0.028, 2900, 1400, 0.13, 'highpass');
      this.playTone(980, 440, 0.028, 'square', 0.06);
    }
  }

  public playWireConnect(): void {
    this.playFilteredNoise(0.045, 2200, 1200, 0.08, 'bandpass');
    this.playTone(540, 820, 0.085, 'triangle', 0.09);
  }

  public playWireError(): void {
    this.playFilteredNoise(0.09, 1800, 600, 0.12, 'bandpass');
    this.playTone(190, 120, 0.16, 'sawtooth', 0.09);
  }

  public playCircuitComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playSwitchToggle(true);
    window.setTimeout(() => {
      this.playTone(523.25, 659.25, 0.11, 'triangle', 0.09);
    }, 55);
    window.setTimeout(() => {
      this.playTone(783.99, 1046.5, 0.18, 'sine', 0.11);
    }, 135);
  }

  public playSitDown(): void {
    this.playFilteredNoise(0.09, 460, 180, 0.09, 'lowpass');
    this.playTone(170, 105, 0.08, 'triangle', 0.07);
  }

  public playToiletFlush(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Initial lever clack
    this.playTone(680, 290, 0.05, 'triangle', 0.08);
    // Swirling rushing water
    this.playFilteredNoise(1.45, 920, 320, 0.20, 'bandpass');
    window.setTimeout(() => {
      this.playFilteredNoise(0.85, 1650, 520, 0.13, 'lowpass');
    }, 320);
    window.setTimeout(() => {
      // Tank refill trickle
      this.playFilteredNoise(0.65, 2200, 1400, 0.05, 'bandpass');
    }, 1150);
  }

  public playWaterPour(): void {
    this.playFilteredNoise(0.45, 1800, 950, 0.10, 'bandpass');
    this.playTone(420, 620, 0.16, 'sine', 0.04);
  }

  public playApplianceBeep(): void {
    this.playTone(1960, 1960, 0.09, 'sine', 0.07);
  }

  public playTvPower(on: boolean): void {
    if (on) {
      this.playTone(392, 523.25, 0.11, 'sine', 0.08);
      window.setTimeout(() => {
        this.playTone(659.25, 783.99, 0.15, 'sine', 0.06);
      }, 85);
    } else {
      this.playTone(523.25, 220, 0.14, 'sine', 0.07);
    }
  }

  public playTvChannel(): void {
    this.playTone(1240, 980, 0.045, 'triangle', 0.06);
  }

  public playLedToggle(): void {
    this.playTone(880, 1320, 0.06, 'sine', 0.05);
  }

  public playRemoteClick(): void {
    this.playTone(1040, 820, 0.032, 'triangle', 0.045);
  }

  public playRemoteOk(): void {
    this.playTone(760, 1120, 0.055, 'sine', 0.06);
  }

  public playRemoteBack(): void {
    this.playTone(620, 420, 0.045, 'triangle', 0.05);
  }

  public playGasSpark(ignited: boolean): void {
    // Crisp piezo igniter click + soft gas whoosh if ignited
    this.playTone(1900, 900, 0.025, 'square', 0.035);
    window.setTimeout(() => {
      if (ignited) {
        this.playTone(220, 120, 0.16, 'sawtooth', 0.035);
      }
    }, 45);
  }

  public playGasValve(open: boolean): void {
    this.playTone(open ? 320 : 520, open ? 580 : 280, 0.09, 'triangle', 0.06);
  }
}

export const soundManager = new SoundManager();
