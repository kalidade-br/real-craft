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
      return { voice: pickFrom(maleVoices, 0), pitch: 0.94, rate: 1.03 };
    case 'reporter':
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 1),
        pitch: profile.gender === 'f' ? 1.06 : 0.98,
        rate: 1.05,
      };
    case 'delegado':
      // Calm, grounded, authoritative Polícia Civil delegado/delegada (natural pitch, never robotic)
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 2),
        pitch: profile.gender === 'f' ? 1.0 + jitter * 0.3 : 0.88 + jitter * 0.3,
        rate: 0.96,
      };
    case 'samu':
      // Focused, clear emergency physician voice
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 3),
        pitch: profile.gender === 'f' ? 1.08 + jitter * 0.3 : 0.98 + jitter * 0.3,
        rate: 1.06,
      };
    case 'iml':
      // Measured, objective forensic expert voice
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 4),
        pitch: profile.gender === 'f' ? 1.02 + jitter * 0.25 : 0.91 + jitter * 0.25,
        rate: 0.94,
      };
    case 'family':
      // Emotional, slightly slower, distinct per family member
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 5),
        pitch: Math.max(0.82, Math.min(1.32, (profile.gender === 'f' ? 1.16 : 0.95) + jitter * 0.65)),
        rate: Math.max(0.86, Math.min(1.02, 0.93 + rateJit * 0.5)),
      };
    case 'victim':
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 6),
        pitch: Math.max(0.82, Math.min(1.32, (profile.gender === 'f' ? 1.14 : 1.0) + jitter * 0.65)),
        rate: Math.max(0.88, Math.min(1.08, 0.98 + rateJit * 0.6)),
      };
    case 'police':
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 2),
        pitch: Math.max(0.8, Math.min(1.22, (profile.gender === 'f' ? 1.04 : 0.89) + jitter * 0.4)),
        rate: 0.99 + rateJit * 0.5,
      };
    case 'elder':
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, 3),
        pitch: Math.max(0.78, Math.min(1.26, (profile.gender === 'f' ? 1.08 : 0.84) + jitter * 0.5)),
        rate: Math.max(0.8, Math.min(0.95, 0.87 + rateJit * 0.4)),
      };
    case 'child':
      return {
        voice: pickFrom(femaleVoices.length > 0 ? femaleVoices : voices, 0),
        pitch: Math.max(1.24, Math.min(1.55, 1.38 + jitter * 0.6)),
        rate: Math.max(0.96, Math.min(1.14, 1.05 + rateJit * 0.5)),
      };
    case 'pedestrian':
    default:
      return {
        voice: pickFrom(profile.gender === 'f' ? femaleVoices : maleVoices, h % 5),
        pitch: Math.max(0.82, Math.min(1.32, (profile.gender === 'f' ? 1.14 : 0.94) + jitter * 0.8)),
        rate: Math.max(0.88, Math.min(1.12, 1.0 + rateJit * 0.8)),
      };
  }
}

export function stopAllSpeech(): void {
  activeStopToken += 1;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

export function isSpeechActive(): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    return Boolean(window.speechSynthesis.speaking || window.speechSynthesis.pending);
  } catch {
    return false;
  }
}

/**
 * Speaks Brazilian Portuguese text with a distinct, natural voice profile.
 * Never truncates slow utterances prematurely and avoids Chrome/Android cancel-then-speak glitches.
 * Returns a cancel function scoped strictly to this utterance token.
 */
export function speakText(
  text: string,
  profile: VoiceProfile,
  callbacks?: SpeechCallbacks
): () => void {
  const cleanText = text.replace(/\s+/g, ' ').trim();
  const vol = Math.max(0, Math.min(1, profile.volume ?? 0.9));
  if (
    !cleanText ||
    vol <= 0.02 ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return () => {};
  }

  const token = ++activeStopToken;
  let cancelled = false;
  let started = false;
  let watchdog: number | null = null;
  let kickTimer: number | null = null;

  const finish = () => {
    if (cancelled) return;
    cancelled = true;
    if (watchdog) window.clearTimeout(watchdog);
    if (kickTimer) window.clearTimeout(kickTimer);
    if (token === activeStopToken) {
      callbacks?.onEnd?.();
    }
  };

  const startUtterance = () => {
    if (cancelled || token !== activeStopToken) return;
    try {
      const utt = new SpeechSynthesisUtterance(cleanText);
      utt.lang = 'pt-BR';
      utt.volume = Math.min(1, Math.max(0.18, vol));

      const settings = resolveVoiceSettings(profile);
      if (settings.voice) utt.voice = settings.voice;
      utt.pitch = settings.pitch;
      utt.rate = settings.rate;

      utt.onstart = () => {
        if (cancelled || token !== activeStopToken) return;
        started = true;
        callbacks?.onStart?.();
      };
      utt.onboundary = (ev) => {
        if (cancelled || token !== activeStopToken) return;
        started = true;
        const idx = typeof ev.charIndex === 'number' ? ev.charIndex : 0;
        callbacks?.onWord?.(idx, cleanText);
      };
      utt.onend = () => {
        if (token !== activeStopToken) return;
        finish();
      };
      utt.onerror = (ev) => {
        if (token !== activeStopToken) return;
        // Ignore expected abort errors triggered by switching speakers
        const err = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
        if (err === 'canceled' || err === 'interrupted') {
          cancelled = true;
          if (watchdog) window.clearTimeout(watchdog);
          return;
        }
        finish();
      };

      // Generous watchdog scaled by speech rate so slow voices NEVER get chopped mid-sentence!
      const effectiveRate = Math.max(0.75, settings.rate);
      const estMs = Math.max(5500, Math.min(48000, Math.round((cleanText.length * 140) / effectiveRate) + 6500));
      watchdog = window.setTimeout(() => {
        // Only force-finish if utterance never started OR exceeded generous duration
        if (!started || !isSpeechActive()) {
          finish();
        } else {
          // One extra safety grace period if still genuinely speaking
          watchdog = window.setTimeout(finish, 8000);
        }
      }, estMs);

      window.speechSynthesis.speak(utt);
    } catch {
      finish();
    }
  };

  try {
    const busy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
    if (busy) {
      window.speechSynthesis.cancel();
      // Tiny delay prevents Chrome/Android from silently dropping the next utterance
      kickTimer = window.setTimeout(startUtterance, 55);
    } else {
      startUtterance();
    }
  } catch {
    finish();
  }

  return () => {
    if (cancelled) return;
    cancelled = true;
    if (watchdog) window.clearTimeout(watchdog);
    if (kickTimer) window.clearTimeout(kickTimer);
    if (token === activeStopToken) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // ignore
      }
    }
  };
}
