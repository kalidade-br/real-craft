export type VoiceRole =
  | 'anchor'
  | 'reporter'
  | 'delegado'
  | 'samu'
  | 'iml'
  | 'family'
  | 'victim'
  | 'pedestrian'
  | 'police'
  | 'elder'
  | 'child';

export interface VoiceProfile {
  role: VoiceRole;
  gender: 'm' | 'f';
  seedKey: string;
  volume?: number;
}

export interface SpeechCallbacks {
  onStart?: () => void;
  onWord?: (charIndex: number, text: string) => void;
  onEnd?: () => void;
}

let activeStopToken = 0;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getPtVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const all = window.speechSynthesis.getVoices();
    const br = all.filter((v) => v.lang.toLowerCase().startsWith('pt-br'));
    if (br.length > 0) return br;
    return all.filter((v) => v.lang.toLowerCase().startsWith('pt'));
  } catch {
    return [];
  }
}

function classifyVoiceGender(v: SpeechSynthesisVoice): 'm' | 'f' | 'u' {
  const n = v.name.toLowerCase();
  if (/maria|luciana|fernanda|francisca|camila|vitoria|vitória|helena|thais|thaís|female|mulher|woman|raquel|joana|ines|inês/.test(n)) {
    return 'f';
  }
  if (/daniel|antonio|antônio|felipe|ricardo|lucas|paulo|male|homem|man|duarte|joao|joão/.test(n)) {
    return 'm';
  }
  return 'u';
}

/**
 * Picks a distinct pt-BR voice, pitch, and rate for each character role & seed
 * so the anchor, reporter, delegado, SAMU doctor, IML expert, family members,
 * victims, and every street pedestrian all sound genuinely different.
 */
export function resolveVoiceSettings(profile: VoiceProfile): {
  voice: SpeechSynthesisVoice | null;
  pitch: number;
  rate: number;
} {
  const voices = getPtVoices();
  const h = hashStr(`${profile.role}:${profile.seedKey}:${profile.gender}`);

  const maleVoices = voices.filter((v) => classifyVoiceGender(v) !== 'f');
  const femaleVoices = voices.filter((v) => classifyVoiceGender(v) !== 'm');

  const pickFrom = (arr: SpeechSynthesisVoice[], offset: number): SpeechSynthesisVoice | null => {
    if (arr.length > 0) return arr[(h + offset) % arr.length];
    if (voices.length > 0) return voices[(h + offset) % voices.length];
    return null;
  };

  const jitter = ((h % 19) - 9) * 0.014; // [-0.126, +0.126]
  const rateJit = (((h >> 4) % 13) - 6) * 0.012; // [-0.072, +0.072]

  switch (profile.role) {
    case 'anchor':
      return { voice: pickFrom(maleVoices, 0), pitch: 0.86, rate: 1.04 };
    case 'reporter':
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 1),
        pitch: profile.gender === 'f' ? 1.12 : 0.98,
        rate: 1.09,
      };
    case 'delegado':
      // Deeper, authoritative voice
      return { voice: pickFrom(maleVoices, 2), pitch: 0.72 + jitter * 0.4, rate: 0.95 };
    case 'samu':
      // Urgent, tense medical voice
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 3),
        pitch: profile.gender === 'f' ? 1.18 + jitter * 0.5 : 1.02 + jitter * 0.5,
        rate: 1.12,
      };
    case 'iml':
      // Calm, cold, technical forensic expert voice
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 4),
        pitch: profile.gender === 'f' ? 1.0 + jitter * 0.4 : 0.8 + jitter * 0.4,
        rate: 0.91,
      };
    case 'family':
      // Emotional, slower, distinct per family member
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 5),
        pitch: Math.max(0.65, Math.min(1.55, (profile.gender === 'f' ? 1.3 : 0.95) + jitter)),
        rate: Math.max(0.82, Math.min(1.06, 0.91 + rateJit * 0.6)),
      };
    case 'victim':
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 6),
        pitch: Math.max(0.68, Math.min(1.55, (profile.gender === 'f' ? 1.24 : 1.04) + jitter)),
        rate: Math.max(0.85, Math.min(1.12, 0.98 + rateJit)),
      };
    case 'police':
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 2),
        pitch: Math.max(0.65, Math.min(1.35, (profile.gender === 'f' ? 1.08 : 0.78) + jitter * 0.6)),
        rate: 0.98 + rateJit * 0.6,
      };
    case 'elder':
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 3),
        pitch: Math.max(0.65, Math.min(1.42, (profile.gender === 'f' ? 1.12 : 0.74) + jitter)),
        rate: Math.max(0.76, Math.min(0.95, 0.84 + rateJit * 0.5)),
      };
    case 'child':
      return {
        voice: pickFrom(femaleVoices.length > 0 ? femaleVoices : voices, 0),
        pitch: Math.max(1.32, Math.min(1.85, 1.56 + jitter)),
        rate: Math.max(0.96, Math.min(1.18, 1.08 + rateJit * 0.6)),
      };
    case 'pedestrian':
    default:
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, h % 5),
        pitch: Math.max(0.68, Math.min(1.55, (profile.gender === 'f' ? 1.25 : 0.92) + jitter * 1.15)),
        rate: Math.max(0.86, Math.min(1.16, 1.0 + rateJit * 1.1)),
      };
  }
}

export function stopAllSpeech(): void {
  activeStopToken += 1;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function isSpeechActive(): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    return Boolean(window.speechSynthesis.speaking);
  } catch {
    return false;
  }
}

/**
 * Speaks Brazilian Portuguese text with a distinct voice profile.
 * Returns a cancel function.
 */
export function speakText(
  text: string,
  profile: VoiceProfile,
  callbacks?: SpeechCallbacks
): () => void {
  const vol = Math.max(0, Math.min(1, profile.volume ?? 0.9));
  if (
    !text.trim() ||
    vol <= 0.02 ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return () => {};
  }

  const token = ++activeStopToken;
  let cancelled = false;
  let watchdog: number | null = null;

  const finish = () => {
    if (cancelled) return;
    cancelled = true;
    if (watchdog) window.clearTimeout(watchdog);
    callbacks?.onEnd?.();
  };

  try {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'pt-BR';
    utt.volume = Math.min(1, Math.max(0.18, vol));

    const settings = resolveVoiceSettings(profile);
    if (settings.voice) utt.voice = settings.voice;
    utt.pitch = settings.pitch;
    utt.rate = settings.rate;

    utt.onstart = () => {
      if (cancelled || token !== activeStopToken) return;
      callbacks?.onStart?.();
    };
    utt.onboundary = (ev) => {
      if (cancelled || token !== activeStopToken) return;
      const idx = typeof ev.charIndex === 'number' ? ev.charIndex : 0;
      callbacks?.onWord?.(idx, text);
    };
    utt.onend = finish;
    utt.onerror = finish;

    const estMs = Math.max(3800, Math.min(22000, text.length * 95 + 3200));
    watchdog = window.setTimeout(finish, estMs);

    window.speechSynthesis.speak(utt);
  } catch {
    finish();
  }

  return () => {
    if (cancelled) return;
    cancelled = true;
    if (watchdog) window.clearTimeout(watchdog);
    if (token === activeStopToken) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  };
}
