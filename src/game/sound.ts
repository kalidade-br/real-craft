import { BLOCKS, BlockIdType, SoundMaterial } from './blocks';

const UI_CLICK_SOUND_URL =
  '/assets/aistudio/Button_Plate_Click__Minecraft_Sound__-_Sound_Effect_for_editing_-_Sound_Library_dd777934.mp3';

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private uiClickBuffer: AudioBuffer | null = null;
  private uiClickLoading = false;
  private uiClickFallback: HTMLAudioElement | null = null;
  private uiClickLastMs = 0;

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

  public preloadUiClick(): void {
    if (this.uiClickBuffer || this.uiClickLoading || typeof window === 'undefined') return;
    this.uiClickLoading = true;
    try {
      if (!this.uiClickFallback) {
        this.uiClickFallback = new Audio(UI_CLICK_SOUND_URL);
        this.uiClickFallback.preload = 'auto';
        this.uiClickFallback.volume = 0.72;
      }
    } catch {
      // ignore audio init error
    }
    fetch(UI_CLICK_SOUND_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (!arr) return null;
        const ctx = this.ctx || (() => {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          return AudioCtx ? new AudioCtx() : null;
        })();
        if (!ctx) return null;
        if (!this.ctx) this.ctx = ctx;
        return ctx.decodeAudioData(arr);
      })
      .then((decoded) => {
        if (decoded) this.uiClickBuffer = decoded;
      })
      .catch(() => {
        // fallback HTMLAudioElement still works
      })
      .finally(() => {
        this.uiClickLoading = false;
      });
  }

  public playUiClick(): void {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.uiClickLastMs < 45) return;
    this.uiClickLastMs = now;

    if (!this.uiClickBuffer) {
      this.preloadUiClick();
    }

    const ctx = this.ensureContext();
    if (ctx && this.uiClickBuffer) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = this.uiClickBuffer;
        const gain = ctx.createGain();
        gain.gain.value = 0.78;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start();
        return;
      } catch {
        // fall through to HTMLAudioElement fallback
      }
    }

    try {
      const el = this.uiClickFallback
        ? (this.uiClickFallback.cloneNode(true) as HTMLAudioElement)
        : new Audio(UI_CLICK_SOUND_URL);
      el.volume = 0.72;
      void el.play().catch(() => {});
    } catch {
      // ignore playback restriction errors
    }
  }

  public playUiClickFromTarget(target: EventTarget | null): void {
    if (this.muted || !(target instanceof Element)) return;
    const hit = target.closest('button, [role="button"], select, input[type="checkbox"], input[type="radio"]');
    if (!hit) return;
    if (hit instanceof HTMLButtonElement && hit.disabled) return;
    this.playUiClick();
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

  public playMicrowaveDing(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    [0, 260, 520].forEach((delay) => {
      window.setTimeout(() => {
        this.playTone(1760, 1740, 0.16, 'sine', 0.08);
      }, delay);
    });
  }

  public playCoffeeBrew(on: boolean): void {
    if (on) {
      this.playClick();
      window.setTimeout(() => {
        this.playFilteredNoise(0.32, 1600, 750, 0.07, 'bandpass');
      }, 90);
    } else {
      this.playClick();
    }
  }

  public playCasterRoll(): void {
    this.playFilteredNoise(0.24, 520, 280, 0.085, 'lowpass');
    this.playTone(140, 105, 0.16, 'triangle', 0.045);
  }

  public playFabricSway(): void {
    this.playFilteredNoise(0.18, 1200, 600, 0.055, 'bandpass');
  }

  public playWasherStart(running: boolean): void {
    if (running) {
      this.playTone(135, 195, 0.18, 'triangle', 0.08);
      window.setTimeout(() => {
        this.playFilteredNoise(0.38, 720, 420, 0.09, 'lowpass');
      }, 100);
    } else {
      this.playTone(210, 95, 0.22, 'triangle', 0.07);
    }
  }

  public playPlasticSnap(open: boolean): void {
    this.playTone(open ? 620 : 480, open ? 880 : 320, 0.045, 'square', 0.045);
  }

  public playCarBump(intensity = 0.6, kind: 'wall' | 'car' = 'car'): void {
    const k = Math.max(0.18, Math.min(1, intensity));
    if (kind === 'car') {
      // Metallic body thud + low bumper bass
      this.playTone(135, 52, 0.16, 'triangle', 0.16 * k);
      this.playFilteredNoise(0.14, 920, 260, 0.11 * k, 'bandpass');
    } else {
      // Solid concrete/brick thump
      this.playTone(105, 42, 0.18, 'sine', 0.18 * k);
      this.playFilteredNoise(0.11, 480, 140, 0.09 * k, 'lowpass');
    }
  }

  public playToolClink(): void {
    this.playTone(2150, 1480, 0.09, 'triangle', 0.06);
    window.setTimeout(() => {
      this.playTone(2820, 2100, 0.07, 'sine', 0.04);
    }, 35);
  }

  public playCageDoor(open: boolean): void {
    this.playTone(open ? 1420 : 1080, open ? 1860 : 820, 0.045, 'triangle', 0.045);
    this.playFilteredNoise(0.04, 2800, 1800, 0.035, 'bandpass');
  }

  public playParrotSquawk(volume = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const g = Math.max(0.1, Math.min(1.2, volume));
    const now = ctx.currentTime;
    const call = (offset: number, f0: number, f1: number, dur: number) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f0, now + offset);
      osc.frequency.exponentialRampToValueAtTime(f1, now + offset + dur * 0.4);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.78, now + offset + dur);

      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vib.frequency.setValueAtTime(28, now + offset);
      vibGain.gain.setValueAtTime(42, now + offset);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650, now + offset);
      filter.frequency.exponentialRampToValueAtTime(1250, now + offset + dur);
      filter.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.075 * g, now + offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      vib.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
      vib.stop(now + offset + dur + 0.02);
    };
    call(0, 1280, 1920, 0.16);
    call(0.19, 1180, 1740, 0.18);
  }

  public playParrotWhistle(volume = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const g = Math.max(0.1, Math.min(1.2, volume));
    const notes: [number, number, number, number][] = [
      [0, 1520, 2180, 0.11],
      [0.14, 1780, 2520, 0.13],
      [0.31, 2240, 1680, 0.18],
    ];
    for (const [delay, f0, f1, dur] of notes) {
      window.setTimeout(() => {
        this.playTone(f0, f1, dur, 'sine', 0.068 * g);
      }, Math.round(delay * 1000));
    }
  }

  public playParrotTalk(volume = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const g = Math.max(0.1, Math.min(1.2, volume));
    const syllables: [number, number, number, number][] = [
      [0, 920, 1340, 0.09],
      [0.12, 1220, 940, 0.11],
      [0.27, 1080, 1620, 0.14],
    ];
    const now = ctx.currentTime;
    for (const [off, f0, f1, dur] of syllables) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0, now + off);
      osc.frequency.exponentialRampToValueAtTime(f1, now + off + dur);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450, now + off);
      filter.Q.value = 2.6;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + off);
      gain.gain.linearRampToValueAtTime(0.08 * g, now + off + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + off + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + off);
      osc.stop(now + off + dur + 0.02);
    }
  }

  public playParrotFlutter(volume = 1): void {
    const g = Math.max(0.1, Math.min(1.2, volume));
    this.playFilteredNoise(0.11, 680, 320, 0.045 * g, 'bandpass');
    window.setTimeout(() => {
      this.playFilteredNoise(0.1, 740, 340, 0.04 * g, 'bandpass');
    }, 95);
  }

  public playParrotPeck(volume = 1): void {
    const g = Math.max(0.1, Math.min(1.2, volume));
    this.playTone(1850, 980, 0.028, 'triangle', 0.032 * g);
  }

  public playPlasticCrinkle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Crisp layered high-frequency crinkle bursts mimicking thin polyethylene plastic wrap
    this.playFilteredNoise(0.085, 4200, 2600, 0.065, 'highpass');
    window.setTimeout(() => {
      this.playFilteredNoise(0.095, 5100, 3100, 0.075, 'highpass');
    }, 55);
    window.setTimeout(() => {
      this.playFilteredNoise(0.07, 3800, 2200, 0.055, 'highpass');
    }, 125);
  }

  public playHollowBottle(): void {
    // Light hollow PET plastic pop/thump
    this.playTone(340, 195, 0.085, 'triangle', 0.09);
    window.setTimeout(() => {
      this.playTone(460, 280, 0.055, 'sine', 0.045);
    }, 55);
  }

  public playSinkFaucet(on: boolean): void {
    if (on) {
      this.playTone(420, 680, 0.07, 'triangle', 0.06);
      window.setTimeout(() => {
        this.playFilteredNoise(0.45, 2200, 1200, 0.09, 'bandpass');
      }, 45);
    } else {
      this.playTone(580, 290, 0.07, 'triangle', 0.06);
      this.playFilteredNoise(0.14, 1500, 700, 0.045, 'bandpass');
    }
  }

  public playDishClatter(): void {
    // Crisp ceramic plate clink
    this.playTone(2350, 1780, 0.06, 'sine', 0.065);
    window.setTimeout(() => {
      this.playTone(2920, 2140, 0.05, 'triangle', 0.045);
    }, 45);
  }

  public playDishWash(): void {
    // Bubbly water scrub + sparkly clean chime
    this.playFilteredNoise(0.28, 2800, 1100, 0.095, 'bandpass');
    window.setTimeout(() => {
      this.playFilteredNoise(0.24, 3400, 1400, 0.08, 'highpass');
    }, 110);
    window.setTimeout(() => {
      this.playTone(880, 1175, 0.14, 'sine', 0.075);
    }, 180);
    window.setTimeout(() => {
      this.playTone(1318, 1760, 0.18, 'sine', 0.08);
    }, 280);
  }

  /**
   * Plays realistic urban gunshots with distance muffling and street echo.
   * Keeps a guaranteed audible floor so shots can be heard from inside a house.
   */
  public playGunshots(distanceMeters = 28, shots = 3): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const dist = Math.max(0, distanceMeters);
    // Floor at 0.34 so player always hears muffled shots inside their house
    const gainScale = Math.max(0.34, Math.min(1.0, 1.05 - dist / 120));
    // Further away = lower cutoff (sounds muffled through house walls)
    const crackCutoff = Math.max(780, Math.min(4800, 5000 - dist * 42));
    const totalShots = Math.max(1, Math.min(5, Math.round(shots)));

    let offsetMs = 0;
    for (let i = 0; i < totalShots; i++) {
      const fireAtMs = offsetMs;
      offsetMs += 210 + Math.round(Math.random() * 190);

      window.setTimeout(() => {
        const c = this.ensureContext();
        if (!c) return;
        const now = c.currentTime;

        // 1. Sharp crack noise burst
        const crackDur = 0.16;
        const crackSamples = Math.max(1, Math.floor(c.sampleRate * crackDur));
        const crackBuf = c.createBuffer(1, crackSamples, c.sampleRate);
        const crackData = crackBuf.getChannelData(0);
        for (let s = 0; s < crackSamples; s++) {
          const env = Math.exp(-s / (crackSamples * 0.14));
          crackData[s] = (Math.random() * 2 - 1) * env;
        }
        const crackSrc = c.createBufferSource();
        crackSrc.buffer = crackBuf;

        const crackFilter = c.createBiquadFilter();
        crackFilter.type = 'lowpass';
        crackFilter.frequency.setValueAtTime(crackCutoff, now);
        crackFilter.frequency.exponentialRampToValueAtTime(Math.max(220, crackCutoff * 0.25), now + crackDur);
        crackFilter.Q.value = 1.1;

        const crackGain = c.createGain();
        crackGain.gain.setValueAtTime(0.46 * gainScale, now);
        crackGain.gain.exponentialRampToValueAtTime(0.001, now + crackDur);

        crackSrc.connect(crackFilter);
        crackFilter.connect(crackGain);
        crackGain.connect(c.destination);
        crackSrc.start(now);

        // 2. Heavy low-end boom/thump (carries clearly through walls)
        const osc = c.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(165 + Math.random() * 20, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.15);

        const thumpGain = c.createGain();
        thumpGain.gain.setValueAtTime(0.36 * gainScale, now);
        thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

        osc.connect(thumpGain);
        thumpGain.connect(c.destination);
        osc.start(now);
        osc.stop(now + 0.17);

        // 3. Urban street echo tail
        const echoDelay = 0.11 + Math.min(0.18, dist * 0.002);
        const echoDur = 0.58;
        const echoSamples = Math.max(1, Math.floor(c.sampleRate * echoDur));
        const echoBuf = c.createBuffer(1, echoSamples, c.sampleRate);
        const echoData = echoBuf.getChannelData(0);
        for (let s = 0; s < echoSamples; s++) {
          const env = Math.pow(1 - s / echoSamples, 2.2) * (0.65 + 0.35 * Math.sin(s * 0.015));
          echoData[s] = (Math.random() * 2 - 1) * env;
        }
        const echoSrc = c.createBufferSource();
        echoSrc.buffer = echoBuf;

        const echoFilter = c.createBiquadFilter();
        echoFilter.type = 'lowpass';
        echoFilter.frequency.setValueAtTime(Math.max(420, crackCutoff * 0.45), now + echoDelay);
        echoFilter.frequency.exponentialRampToValueAtTime(160, now + echoDelay + echoDur);

        const echoGain = c.createGain();
        echoGain.gain.setValueAtTime(0.001, now + echoDelay);
        echoGain.gain.linearRampToValueAtTime(0.19 * gainScale, now + echoDelay + 0.04);
        echoGain.gain.exponentialRampToValueAtTime(0.001, now + echoDelay + echoDur);

        echoSrc.connect(echoFilter);
        echoFilter.connect(echoGain);
        echoGain.connect(c.destination);
        echoSrc.start(now + echoDelay);
      }, fireAtMs);
    }
  }

  public playWeaponShot(kind: 'pistol' | 'revolver' | 'rifle' | 'shotgun'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const cfg =
      kind === 'shotgun'
        ? { crackDur: 0.24, cutoff: 3400, crackGain: 0.62, boomFreq: 118, boomEnd: 30, boomGain: 0.56, echoDelay: 0.11 }
        : kind === 'revolver'
          ? { crackDur: 0.19, cutoff: 4200, crackGain: 0.56, boomFreq: 148, boomEnd: 34, boomGain: 0.48, echoDelay: 0.095 }
          : kind === 'rifle'
            ? { crackDur: 0.12, cutoff: 5800, crackGain: 0.52, boomFreq: 195, boomEnd: 48, boomGain: 0.36, echoDelay: 0.075 }
            : { crackDur: 0.14, cutoff: 4900, crackGain: 0.46, boomFreq: 175, boomEnd: 42, boomGain: 0.38, echoDelay: 0.08 };

    const crackSamples = Math.max(1, Math.floor(ctx.sampleRate * cfg.crackDur));
    const crackBuf = ctx.createBuffer(1, crackSamples, ctx.sampleRate);
    const data = crackBuf.getChannelData(0);
    for (let i = 0; i < crackSamples; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (crackSamples * 0.13));
    }
    const src = ctx.createBufferSource();
    src.buffer = crackBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cfg.cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + cfg.crackDur);
    filter.Q.value = 1.25;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(cfg.crackGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + cfg.crackDur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(cfg.boomFreq + Math.random() * 14, now);
    osc.frequency.exponentialRampToValueAtTime(cfg.boomEnd, now + 0.15);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(cfg.boomGain, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(bGain);
    bGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);

    const echoSamples = Math.max(1, Math.floor(ctx.sampleRate * 0.28));
    const echoBuf = ctx.createBuffer(1, echoSamples, ctx.sampleRate);
    const eData = echoBuf.getChannelData(0);
    for (let i = 0; i < echoSamples; i++) {
      eData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (echoSamples * 0.28));
    }
    const eSrc = ctx.createBufferSource();
    eSrc.buffer = echoBuf;
    const eFilter = ctx.createBiquadFilter();
    eFilter.type = 'bandpass';
    eFilter.frequency.value = 620;
    eFilter.Q.value = 0.8;
    const eGain = ctx.createGain();
    eGain.gain.setValueAtTime(0.001, now);
    eGain.gain.setValueAtTime(cfg.crackGain * 0.26, now + cfg.echoDelay);
    eGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.echoDelay + 0.26);
    eSrc.connect(eFilter);
    eFilter.connect(eGain);
    eGain.connect(ctx.destination);
    eSrc.start(now + cfg.echoDelay);
  }

  public playWeaponEmpty(): void {
    this.playTone(1600, 680, 0.035, 'square', 0.06);
  }

  public playWeaponReload(): void {
    this.playTone(320, 460, 0.06, 'triangle', 0.08);
    window.setTimeout(() => this.playTone(520, 390, 0.055, 'triangle', 0.075), 140);
    window.setTimeout(() => this.playTone(680, 880, 0.065, 'square', 0.055), 320);
  }

  public playHitMarker(headshot = false): void {
    if (headshot) {
      this.playTone(1480, 1980, 0.07, 'triangle', 0.14);
      window.setTimeout(() => this.playTone(2120, 1620, 0.06, 'sine', 0.11), 45);
    } else {
      this.playTone(980, 620, 0.045, 'triangle', 0.11);
    }
  }

  public playRobberySuccess(): void {
    this.playTone(523.25, 659.25, 0.09, 'triangle', 0.1);
    window.setTimeout(() => this.playTone(659.25, 880, 0.14, 'triangle', 0.11), 85);
  }

  private newsSuspenseActive = false;
  private newsSuspenseTimer: number | null = null;
  private newsSuspenseDrone: OscillatorNode | null = null;
  private newsSuspenseGain: GainNode | null = null;
  private newsSuspenseStep = 0;

  public playNewsPlantaoSting(volumePct = 70): void {
    if (this.muted || volumePct <= 1) return;
    const c = this.ensureContext();
    if (!c) return;
    const v = Math.max(0.06, Math.min(1, volumePct / 100));
    // Classic urgent Brazilian TV breaking news chime cadence
    const notes: Array<[number, number, number, number]> = [
      [0, 523.25, 0.14, 0.13],
      [120, 659.25, 0.14, 0.14],
      [240, 783.99, 0.16, 0.16],
      [380, 1046.5, 0.42, 0.18],
    ];
    for (const [delay, freq, dur, amp] of notes) {
      window.setTimeout(() => {
        if (this.muted) return;
        this.playTone(freq, freq * 0.996, dur, 'sawtooth', amp * v);
        this.playTone(freq * 0.5, freq * 0.5, dur, 'triangle', amp * 0.7 * v);
      }, delay);
    }
  }

  public setNewsSuspense(active: boolean, volumePct = 65): void {
    const shouldPlay = active && !this.muted && volumePct > 2;
    if (!shouldPlay) {
      this.newsSuspenseActive = false;
      if (this.newsSuspenseTimer !== null) {
        window.clearInterval(this.newsSuspenseTimer);
        this.newsSuspenseTimer = null;
      }
      if (this.newsSuspenseDrone) {
        try {
          this.newsSuspenseDrone.stop();
        } catch {
          // already stopped
        }
        this.newsSuspenseDrone.disconnect();
        this.newsSuspenseDrone = null;
      }
      if (this.newsSuspenseGain) {
        this.newsSuspenseGain.disconnect();
        this.newsSuspenseGain = null;
      }
      return;
    }

    const c = this.ensureContext();
    if (!c) return;
    const vol = Math.max(0.04, Math.min(1, volumePct / 100));

    if (!this.newsSuspenseActive) {
      this.newsSuspenseActive = true;
      this.newsSuspenseStep = 0;

      // Low tense newsroom drone
      const drone = c.createOscillator();
      drone.type = 'triangle';
      drone.frequency.setValueAtTime(55, c.currentTime);
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.032 * vol, c.currentTime);
      drone.connect(gain);
      gain.connect(c.destination);
      drone.start();
      this.newsSuspenseDrone = drone;
      this.newsSuspenseGain = gain;

      // Rhythmic suspense heartbeat + subtle urgent pulse
      this.newsSuspenseTimer = window.setInterval(() => {
        if (!this.newsSuspenseActive || this.muted) return;
        const step = this.newsSuspenseStep++;
        const level = this.newsSuspenseGain ? this.newsSuspenseGain.gain.value / 0.032 : 0.4;
        const g = Math.max(0.05, Math.min(1, level));
        // Double heartbeat kick
        this.playTone(72, 42, 0.14, 'sine', 0.08 * g);
        if (step % 2 === 0) {
          window.setTimeout(() => {
            if (this.newsSuspenseActive && !this.muted) {
              this.playTone(62, 38, 0.12, 'sine', 0.055 * g);
            }
          }, 180);
        }
        // Subtle teleprompter tension tick
        if (step % 4 === 2) {
          this.playTone(880, 740, 0.04, 'triangle', 0.022 * g);
        }
      }, 950);
    } else if (this.newsSuspenseGain) {
      this.newsSuspenseGain.gain.setTargetAtTime(0.032 * vol, c.currentTime, 0.12);
    }
  }
}

export const soundManager = new SoundManager();
