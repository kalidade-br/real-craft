import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowBigUp,
  Clock,
  Delete,
  Flag,
  Flame,
  Gamepad2,
  Globe,
  Heart,
  PawPrint,
  Pizza,
  Smile,
  X,
} from 'lucide-react';
import { soundManager } from '../game/sound';

type KbMode = 'abc' | '123' | 'sym' | 'emoji';

interface EmojiCategory {
  id: string;
  label: string;
  emojis: string[];
}

const RECENT_EMOJIS_KEY = 'blococraft_ios_recent_emojis_v1';

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'smileys',
    label: 'Rostos',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃',
      '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😋',
      '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐',
      '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '😌', '😔',
      '😪', '😴', '😷', '🤒', '🤕', '🤢', '🥵', '🥶', '🥴', '😵',
      '🤯', '🤠', '🥳', '😎', '🤓', '🧐', '😕', '😟', '😮', '😲',
      '😳', '🥺', '😦', '😨', '😰', '😢', '😭', '😱', '😖', '😞',
      '😤', '😡', '😠', '🤬', '😈', '💀', '👻', '👽', '🤖', '💩',
    ],
  },
  {
    id: 'gestures',
    label: 'Gestos',
    emojis: [
      '👍', '👎', '👊', '✊', '🤛', '🤜', '🤞', '✌️', '🤟', '🤘',
      '👌', '🤌', '🤏', '👈', '👉', '👆', '👇', '☝️', '✋', '🤚',
      '🖐️', '🖖', '👋', '🤙', '💪', '🦾', '🙏', '🤝', '👏', '🙌',
      '👐', '🤲', '🫶', '💅', '🤳', '👀', '👁️', '🧠', '👑', '🎉',
      '🎊', '🔥', '💥', '✨', '💫', '⭐', '🌟', '⚡', '💯', '✅',
    ],
  },
  {
    id: 'hearts',
    label: 'Amor',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '🩷',
      '🩵', '💔', '❤️‍🔥', '❣️', '💕', '💞', '💓', '💗', '💖', '💘',
      '💝', '💟', '💋', '💌', '💐', '🌹', '🥀', '🌺', '🌸', '🌼',
      '♾️', '🎵', '🎶', '🔔', '🔕', '⚠️', '❌', '⭕', '❓', '❗',
    ],
  },
  {
    id: 'nature',
    label: 'Natureza',
    emojis: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯',
      '🦁', '🐮', '🐷', '🐸', '🐵', '🙈', '🙉', '🙊', '🐔', '🐧',
      '🐦', '🦅', '🦉', '🐺', '🐴', '🦄', '🐝', '🦋', '🐢', '🐍',
      '🦖', '🐙', '🐬', '🐳', '🦈', '🌲', '🌳', '🌴', '🌵', '🍀',
      '🌞', '🌙', '🌈', '☁️', '🌧️', '❄️', '🌊', '🌍', '🌎', '🌏',
    ],
  },
  {
    id: 'food',
    label: 'Comida',
    emojis: [
      '🍕', '🍔', '🍟', '🌭', '🍿', '🧂', '🥓', '🥚', '🍳', '🥞',
      '🥐', '🍞', '🥖', '🧀', '🥗', '🌮', '🌯', '🍜', '🍝', '🍣',
      '🍱', '🍤', '🍦', '🍨', '🍩', '🍪', '🎂', '🍰', '🧁', '🍫',
      '🍬', '🍭', '🍯', '☕', '🍵', '🧋', '🥤', '🍺', '🍹', '🍷',
      '🍎', '🍌', '🍉', '🍇', '🍓', '🍒', '🍑', '🍍', '🥭', '🥑',
    ],
  },
  {
    id: 'activities',
    label: 'Jogos',
    emojis: [
      '🎮', '🕹️', '🎲', '♟️', '🧩', '⚽', '🏀', '🏈', '⚾', '🎾',
      '🏐', '🎱', '🏓', '🥊', '🏆', '🥇', '🥈', '🥉', '🎯', '🎳',
      '🎬', '🎤', '🎧', '🎸', '🎹', '🥁', '🎨', '📸', '📹', '📺',
      '🚗', '🚕', '🏎️', '🏍️', '🚲', '✈️', '🚀', '🛸', '🚢', '🏖️',
      '🏠', '🏡', '🏙️', '🏰', '🎡', '⛺', '🌋', '🗽', '⛽', '🚦',
    ],
  },
  {
    id: 'objects',
    label: 'Objetos',
    emojis: [
      '📱', '📲', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '📷', '🔋', '🔌',
      '💡', '🔦', '💎', '💰', '💵', '💳', '🎁', '🎈', '🎉', '📚',
      '📖', '✏️', '📝', '📌', '📍', '🔒', '🔓', '🔑', '🛠️', '⚙️',
      '⏰', '⏳', '🧭', '🗺️', '💊', '🩹', '🛒', '🛍️', '🕶️', '👟',
      '🇧🇷', '🇺🇸', '🇵🇹', '🇦🇷', '🇪🇸', '🇫🇷', '🇯🇵', '🇬🇧', '🇮🇹', '🇩🇪',
    ],
  },
];

const ABC_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ç'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const NUM_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['-', '/', ':', ';', '(', ')', '$', '&', '@', '"'],
  ['.', ',', '?', '!', "'"],
];

const SYM_ROWS = [
  ['[', ']', '{', '}', '#', '%', '^', '*', '+', '='],
  ['_', '\\', '|', '~', '<', '>', '€', '£', '¥', '•'],
  ['.', ',', '?', '!', "'"],
];

function loadRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_EMOJIS_KEY);
    if (!raw) return ['😀', '😂', '❤️', '🔥', '👍', '😎', '🎮', '🇧🇷', '✨', '🥰', '😭', '🙏', '💯', '🚀', '🎵', '🍕'];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((e): e is string => typeof e === 'string').slice(0, 28);
    }
  } catch {
    // ignore storage errors
  }
  return ['😀', '😂', '❤️', '🔥', '👍', '😎', '🎮', '🇧🇷'];
}

function saveRecentEmoji(list: string[], emoji: string): string[] {
  const next = [emoji, ...list.filter((e) => e !== emoji)].slice(0, 28);
  try {
    localStorage.setItem(RECENT_EMOJIS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export interface IosKeyboardProps {
  visible: boolean;
  dark?: boolean;
  returnLabel?: string;
  onInsert: (text: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  onClose?: () => void;
}

export function IosKeyboard({
  visible,
  dark = true,
  returnLabel = 'Ir',
  onInsert,
  onBackspace,
  onSubmit,
  onClose,
}: IosKeyboardProps) {
  const [mode, setMode] = useState<KbMode>('abc');
  const [shift, setShift] = useState(false);
  const [caps, setCaps] = useState(false);
  const [emojiCat, setEmojiCat] = useState<string>('recent');
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => loadRecentEmojis());
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const backspaceTimerRef = useRef<number | null>(null);
  const backspaceIntervalRef = useRef<number | null>(null);
  const lastShiftTapRef = useRef(0);

  const clearBackspaceRepeat = useCallback(() => {
    if (backspaceTimerRef.current !== null) {
      window.clearTimeout(backspaceTimerRef.current);
      backspaceTimerRef.current = null;
    }
    if (backspaceIntervalRef.current !== null) {
      window.clearInterval(backspaceIntervalRef.current);
      backspaceIntervalRef.current = null;
    }
  }, []);

  useEffect(() => clearBackspaceRepeat, [clearBackspaceRepeat]);

  // Capture-phase physical keyboard forwarding so typing doesn't move the player!
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Allow native inputs inside the phone to receive their own keystrokes cleanly
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        e.stopPropagation();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        soundManager.playRemoteClick();
        onBackspace();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        soundManager.playRemoteOk();
        onSubmit();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        e.stopPropagation();
        soundManager.playRemoteClick();
        onInsert(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [visible, onInsert, onBackspace, onSubmit, onClose]);

  if (!visible) return null;

  const isUpper = shift || caps;

  const handleKeyPress = (raw: string) => {
    soundManager.playRemoteClick();
    const out = mode === 'abc' && isUpper ? raw.toUpperCase() : raw;
    onInsert(out);
    if (shift && !caps) setShift(false);
    setActiveKey(out);
    window.setTimeout(() => setActiveKey((k) => (k === out ? null : k)), 120);
  };

  const handleShiftTap = () => {
    soundManager.playRemoteClick();
    const now = Date.now();
    if (now - lastShiftTapRef.current < 320) {
      setCaps((c) => !c);
      setShift(false);
    } else {
      if (caps) {
        setCaps(false);
        setShift(false);
      } else {
        setShift((s) => !s);
      }
    }
    lastShiftTapRef.current = now;
  };

  const handleEmojiTap = (emoji: string) => {
    soundManager.playRemoteClick();
    onInsert(emoji);
    setRecentEmojis((prev) => saveRecentEmoji(prev, emoji));
  };

  const startBackspaceHold = () => {
    soundManager.playRemoteClick();
    onBackspace();
    clearBackspaceRepeat();
    backspaceTimerRef.current = window.setTimeout(() => {
      backspaceIntervalRef.current = window.setInterval(() => {
        onBackspace();
      }, 65);
    }, 380);
  };

  const bgClass = dark ? 'bg-[#1c1c1e]/98 border-white/10 text-white' : 'bg-[#d1d5db]/98 border-black/10 text-slate-900';
  const keyClass = dark
    ? 'bg-[#48484a] text-white active:bg-[#6e6e73] shadow-[0_1px_0_rgba(0,0,0,0.45)]'
    : 'bg-white text-slate-900 active:bg-slate-200 shadow-[0_1px_0_rgba(0,0,0,0.28)]';
  const fnKeyClass = dark
    ? 'bg-[#2c2c2e] text-white active:bg-[#48484a] shadow-[0_1px_0_rgba(0,0,0,0.45)]'
    : 'bg-[#adb5bd] text-slate-900 active:bg-slate-300 shadow-[0_1px_0_rgba(0,0,0,0.25)]';

  const activeCategoryEmojis =
    emojiCat === 'recent'
      ? recentEmojis
      : EMOJI_CATEGORIES.find((c) => c.id === emojiCat)?.emojis ?? EMOJI_CATEGORIES[0].emojis;

  const renderCharRow = (keys: string[], padX = '') => (
    <div className={`flex justify-center gap-[3.5px] ${padX}`}>
      {keys.map((k) => {
        const display = mode === 'abc' && isUpper ? k.toUpperCase() : k;
        const isPop = activeKey === display;
        return (
          <button
            key={k}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleKeyPress(k);
            }}
            className={`relative flex-1 min-w-0 h-[31px] rounded-[5px] text-[13.5px] font-medium flex items-center justify-center transition-transform active:scale-95 ${keyClass}`}
          >
            {isPop && (
              <span
                className={`pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 w-7 h-8 rounded-lg flex items-center justify-center text-[17px] font-semibold shadow-xl z-20 ${
                  dark ? 'bg-[#636366] text-white' : 'bg-white text-slate-900 border border-black/10'
                }`}
              >
                {display}
              </span>
            )}
            {display}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={`shrink-0 border-t px-1 pt-1.5 pb-1 select-none z-30 ${bgClass}`}
    >
      {mode === 'emoji' ? (
        <div className="flex flex-col gap-1">
          {/* Emoji Header */}
          <div className="flex items-center justify-between px-1.5">
            <span className={`text-[9px] font-semibold uppercase tracking-wider ${dark ? 'text-white/55' : 'text-slate-600'}`}>
              {emojiCat === 'recent'
                ? 'Recentes'
                : EMOJI_CATEGORIES.find((c) => c.id === emojiCat)?.label}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  startBackspaceHold();
                }}
                onPointerUp={clearBackspaceRepeat}
                onPointerLeave={clearBackspaceRepeat}
                onPointerCancel={clearBackspaceRepeat}
                className={`h-5 px-2 rounded text-[10px] flex items-center gap-1 ${fnKeyClass}`}
                title="Apagar"
              >
                <Delete className="w-3 h-3" />
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className={`h-5 w-5 rounded flex items-center justify-center ${fnKeyClass}`}
                  title="Fechar teclado"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Emoji Grid */}
          <div className="grid grid-cols-8 gap-0.5 h-[112px] overflow-y-auto px-0.5 content-start">
            {activeCategoryEmojis.map((emoji, idx) => (
              <button
                key={`${emojiCat}-${idx}-${emoji}`}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleEmojiTap(emoji);
                }}
                className="h-[27px] rounded flex items-center justify-center text-[17px] hover:bg-white/15 active:scale-125 transition-transform"
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Bottom Emoji Category Strip */}
          <div className="flex items-center justify-between gap-0.5 pt-0.5 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                soundManager.playRemoteClick();
                setMode('abc');
              }}
              className={`h-[25px] px-2 rounded-[5px] text-[10px] font-semibold ${fnKeyClass}`}
            >
              ABC
            </button>
            <div className="flex items-center flex-1 justify-around">
              {[
                { id: 'recent', icon: Clock },
                { id: 'smileys', icon: Smile },
                { id: 'gestures', icon: Flame },
                { id: 'hearts', icon: Heart },
                { id: 'nature', icon: PawPrint },
                { id: 'food', icon: Pizza },
                { id: 'activities', icon: Gamepad2 },
                { id: 'objects', icon: Flag },
              ].map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    soundManager.playRemoteClick();
                    setEmojiCat(id);
                  }}
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                    emojiCat === id
                      ? dark
                        ? 'bg-white/20 text-white'
                        : 'bg-black/15 text-slate-900'
                      : dark
                      ? 'text-white/50 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                soundManager.playRemoteOk();
                onSubmit();
              }}
              className="h-[25px] px-2 rounded-[5px] text-[10px] font-semibold bg-[#0a84ff] text-white active:bg-[#0070e0]"
            >
              {returnLabel}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-[4.5px]">
          {/* Row 1 */}
          {mode === 'abc' && renderCharRow(ABC_ROWS[0])}
          {mode === '123' && renderCharRow(NUM_ROWS[0])}
          {mode === 'sym' && renderCharRow(SYM_ROWS[0])}

          {/* Row 2 */}
          {mode === 'abc' && renderCharRow(ABC_ROWS[1], 'px-0.5')}
          {mode === '123' && renderCharRow(NUM_ROWS[1])}
          {mode === 'sym' && renderCharRow(SYM_ROWS[1])}

          {/* Row 3 with Shift/Mode + Backspace */}
          <div className="flex items-center gap-[3.5px]">
            {mode === 'abc' ? (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleShiftTap();
                }}
                className={`w-[30px] h-[31px] rounded-[5px] flex items-center justify-center shrink-0 transition-colors ${
                  caps
                    ? 'bg-[#0a84ff] text-white'
                    : shift
                    ? dark
                      ? 'bg-white text-slate-900'
                      : 'bg-slate-800 text-white'
                    : fnKeyClass
                }`}
                title="Maiúsculas (toque duplo fixa Caps Lock)"
              >
                <ArrowBigUp className={`w-4 h-4 ${isUpper ? 'fill-current' : ''}`} />
              </button>
            ) : (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  soundManager.playRemoteClick();
                  setMode(mode === '123' ? 'sym' : '123');
                }}
                className={`w-[34px] h-[31px] rounded-[5px] text-[10px] font-semibold flex items-center justify-center shrink-0 ${fnKeyClass}`}
              >
                {mode === '123' ? '#+=' : '123'}
              </button>
            )}

            <div className="flex-1 flex gap-[3.5px] min-w-0">
              {(mode === 'abc' ? ABC_ROWS[2] : mode === '123' ? NUM_ROWS[2] : SYM_ROWS[2]).map((k) => {
                const display = mode === 'abc' && isUpper ? k.toUpperCase() : k;
                const isPop = activeKey === display;
                return (
                  <button
                    key={k}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleKeyPress(k);
                    }}
                    className={`relative flex-1 min-w-0 h-[31px] rounded-[5px] text-[13.5px] font-medium flex items-center justify-center active:scale-95 ${keyClass}`}
                  >
                    {isPop && (
                      <span
                        className={`pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 w-7 h-8 rounded-lg flex items-center justify-center text-[17px] font-semibold shadow-xl z-20 ${
                          dark ? 'bg-[#636366] text-white' : 'bg-white text-slate-900 border border-black/10'
                        }`}
                      >
                        {display}
                      </span>
                    )}
                    {display}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                startBackspaceHold();
              }}
              onPointerUp={clearBackspaceRepeat}
              onPointerLeave={clearBackspaceRepeat}
              onPointerCancel={clearBackspaceRepeat}
              className={`w-[32px] h-[31px] rounded-[5px] flex items-center justify-center shrink-0 ${fnKeyClass}`}
              title="Apagar"
            >
              <Delete className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Row 4: 123 / Emoji / Space / Return */}
          <div className="flex items-center gap-[3.5px]">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                soundManager.playRemoteClick();
                setMode(mode === 'abc' ? '123' : 'abc');
              }}
              className={`w-[34px] h-[30px] rounded-[5px] text-[10.5px] font-semibold flex items-center justify-center shrink-0 ${fnKeyClass}`}
            >
              {mode === 'abc' ? '123' : 'ABC'}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                soundManager.playRemoteClick();
                setMode('emoji');
              }}
              className={`w-[28px] h-[30px] rounded-[5px] flex items-center justify-center shrink-0 ${fnKeyClass}`}
              title="Emojis"
            >
              <Smile className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                soundManager.playRemoteClick();
                onInsert(' ');
              }}
              className={`flex-1 h-[30px] rounded-[5px] text-[11px] font-medium flex items-center justify-center gap-1 ${keyClass}`}
            >
              <Globe className="w-2.5 h-2.5 opacity-40" />
              <span>espaço</span>
            </button>
            {onClose && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onClose();
                }}
                className={`w-[24px] h-[30px] rounded-[5px] flex items-center justify-center shrink-0 ${fnKeyClass}`}
                title="Ocultar teclado"
              >
                <X className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                soundManager.playRemoteOk();
                onSubmit();
              }}
              className="min-w-[44px] px-2 h-[30px] rounded-[5px] text-[10.5px] font-semibold flex items-center justify-center shrink-0 bg-[#0a84ff] text-white active:bg-[#0070e0]"
            >
              {returnLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
