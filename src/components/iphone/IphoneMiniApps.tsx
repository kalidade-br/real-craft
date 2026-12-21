import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Shield,
  Sun,
  Trash2,
} from 'lucide-react';
import { soundManager } from '../../game/sound';
import { IosKeyboard } from '../IosKeyboard';
import { SafariProxyMode } from './IphoneSafariApp';
import pearlWallpaperImg from '../../assets/images/iphone_pearl_wallpaper_1797644322872.jpg';

/* ======================================================
 *  1. CALCULADORA (iOS Dark Authentic Layout)
 * ====================================================== */
export function IphoneCalculatorApp() {
  const [display, setDisplay] = useState('0');
  const [acc, setAcc] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [resetNext, setResetNext] = useState(false);

  const compute = (a: number, b: number, operator: string): number => {
    if (operator === '+') return a + b;
    if (operator === '-') return a - b;
    if (operator === '*') return a * b;
    if (operator === '/') return b === 0 ? 0 : a / b;
    return b;
  };

  const formatNum = (n: number): string => {
    if (!Number.isFinite(n)) return 'Erro';
    return String(parseFloat(n.toPrecision(10))).slice(0, 11);
  };

  const pressDigit = (d: string) => {
    soundManager.playRemoteClick();
    if (resetNext || display === '0') {
      setDisplay(d === '.' ? '0.' : d);
      setResetNext(false);
    } else if (d === '.' && display.includes('.')) {
      return;
    } else if (display.length < 11) {
      setDisplay(display + d);
    }
  };

  const pressOp = (nextOp: string) => {
    soundManager.playRemoteClick();
    const cur = parseFloat(display) || 0;
    if (acc === null) {
      setAcc(cur);
    } else if (op && !resetNext) {
      const res = compute(acc, cur, op);
      setAcc(res);
      setDisplay(formatNum(res));
    }
    setOp(nextOp);
    setResetNext(true);
  };

  const pressEqual = () => {
    soundManager.playRemoteOk();
    if (acc === null || !op) return;
    const cur = parseFloat(display) || 0;
    const res = compute(acc, cur, op);
    setDisplay(formatNum(res));
    setAcc(null);
    setOp(null);
    setResetNext(true);
  };

  const pressClear = () => {
    soundManager.playRemoteClick();
    setDisplay('0');
    setAcc(null);
    setOp(null);
    setResetNext(false);
  };

  const rows: Array<Array<{ label: string; action: () => void; kind: 'fn' | 'op' | 'num' | 'zero' }>> = [
    [
      { label: display === '0' ? 'AC' : 'C', action: pressClear, kind: 'fn' },
      { label: '±', action: () => setDisplay(formatNum(-(parseFloat(display) || 0))), kind: 'fn' },
      { label: '%', action: () => setDisplay(formatNum((parseFloat(display) || 0) / 100)), kind: 'fn' },
      { label: '÷', action: () => pressOp('/'), kind: 'op' },
    ],
    [
      { label: '7', action: () => pressDigit('7'), kind: 'num' },
      { label: '8', action: () => pressDigit('8'), kind: 'num' },
      { label: '9', action: () => pressDigit('9'), kind: 'num' },
      { label: '×', action: () => pressOp('*'), kind: 'op' },
    ],
    [
      { label: '4', action: () => pressDigit('4'), kind: 'num' },
      { label: '5', action: () => pressDigit('5'), kind: 'num' },
      { label: '6', action: () => pressDigit('6'), kind: 'num' },
      { label: '−', action: () => pressOp('-'), kind: 'op' },
    ],
    [
      { label: '1', action: () => pressDigit('1'), kind: 'num' },
      { label: '2', action: () => pressDigit('2'), kind: 'num' },
      { label: '3', action: () => pressDigit('3'), kind: 'num' },
      { label: '+', action: () => pressOp('+'), kind: 'op' },
    ],
    [
      { label: '0', action: () => pressDigit('0'), kind: 'zero' },
      { label: ',', action: () => pressDigit('.'), kind: 'num' },
      { label: '=', action: pressEqual, kind: 'op' },
    ],
  ];

  return (
    <div className="h-full w-full bg-black text-white flex flex-col justify-end p-3 pb-4 select-none">
      <div className="text-right pr-2 pb-3 font-light tracking-tight leading-none overflow-hidden">
        <div className="text-[44px] truncate">{display.replace('.', ',')}</div>
      </div>
      <div className="flex flex-col gap-2">
        {rows.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-4 gap-2">
            {row.map((btn) => {
              const isSelectedOp =
                btn.kind === 'op' &&
                ((btn.label === '÷' && op === '/') ||
                  (btn.label === '×' && op === '*') ||
                  (btn.label === '−' && op === '-') ||
                  (btn.label === '+' && op === '+'));
              const colorClass =
                btn.kind === 'fn'
                  ? 'bg-[#a5a5a5] text-black active:bg-white'
                  : btn.kind === 'op'
                  ? isSelectedOp
                    ? 'bg-white text-[#ff9f0a]'
                    : 'bg-[#ff9f0a] text-white active:bg-[#ffc163]'
                  : 'bg-[#333333] text-white active:bg-[#5c5c5e]';
              return (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.action}
                  className={`${
                    btn.kind === 'zero' ? 'col-span-2 justify-start pl-6' : 'justify-center'
                  } h-[52px] rounded-full text-[22px] font-medium flex items-center transition-colors ${colorClass}`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ======================================================
 *  2. NOTAS (Persisted + Full iOS Emoji Keyboard)
 * ====================================================== */
interface NoteItem {
  id: number;
  text: string;
  updatedAt: string;
}

const NOTES_KEY = 'blococraft_ios_notes_v1';

function loadNotes(): NoteItem[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 1,
      text: 'Ideias da casa 🏡\n- Sofá grande na sala\n- Smart TV com YouTube\n- Piscina nos fundos ✨',
      updatedAt: 'Agora',
    },
  ];
}

export function IphoneNotesApp({
  dark,
  onKeyboardVisibleChange,
}: {
  dark: boolean;
  onKeyboardVisibleChange?: (v: boolean) => void;
}) {
  const [notes, setNotes] = useState<NoteItem[]>(() => loadNotes());
  const [activeId, setActiveId] = useState<number | null>(null);
  const [kbOpen, setKbOpen] = useState(false);

  const activeNote = notes.find((n) => n.id === activeId) ?? null;

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  useEffect(() => {
    onKeyboardVisibleChange?.(kbOpen);
    return () => onKeyboardVisibleChange?.(false);
  }, [kbOpen, onKeyboardVisibleChange]);

  const addNote = () => {
    soundManager.playRemoteClick();
    const id = Date.now();
    const next: NoteItem = { id, text: '', updatedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) };
    setNotes((prev) => [next, ...prev]);
    setActiveId(id);
    setKbOpen(true);
  };

  const updateText = (deltaFn: (cur: string) => string) => {
    if (activeId === null) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeId
          ? {
              ...n,
              text: deltaFn(n.text).slice(0, 1000),
              updatedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
            }
          : n
      )
    );
  };

  const deleteNote = (id: number) => {
    soundManager.playRemoteClick();
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setKbOpen(false);
    }
  };

  const bg = dark ? 'bg-[#000000] text-white' : 'bg-[#f2f2f7] text-slate-900';
  const card = dark ? 'bg-[#1c1c1e]' : 'bg-white';

  return (
    <div className={`h-full w-full flex flex-col ${bg}`}>
      <div className="shrink-0 h-10 px-3 flex items-center justify-between border-b border-white/10">
        {activeNote ? (
          <button
            type="button"
            onClick={() => {
              setActiveId(null);
              setKbOpen(false);
            }}
            className="flex items-center gap-0.5 text-[#ffd60a] text-[11px] font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Notas
          </button>
        ) : (
          <span className="text-[14px] font-bold">Notas</span>
        )}
        {activeNote ? (
          <button
            type="button"
            onClick={() => deleteNote(activeNote.id)}
            className="text-red-400 p-1"
            title="Excluir nota"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={addNote}
            className="w-6 h-6 rounded-full bg-[#ffd60a] text-black flex items-center justify-center"
            title="Nova nota"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {activeNote ? (
        <div
          onClick={() => setKbOpen(true)}
          className="flex-1 p-3 overflow-y-auto text-[12px] leading-relaxed whitespace-pre-wrap cursor-text"
        >
          {activeNote.text || <span className="opacity-40">Toque para escrever com emojis...</span>}
          {kbOpen && <span className="inline-block w-[1.5px] h-3.5 bg-[#ffd60a] ml-0.5 align-middle animate-pulse" />}
        </div>
      ) : (
        <div className="flex-1 p-2.5 overflow-y-auto flex flex-col gap-2">
          {notes.map((n) => {
            const firstLine = n.text.split('\n')[0] || 'Nova nota';
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  soundManager.playRemoteClick();
                  setActiveId(n.id);
                  setKbOpen(true);
                }}
                className={`w-full text-left p-2.5 rounded-xl ${card} border border-white/10`}
              >
                <div className="text-[11.5px] font-bold truncate">{firstLine}</div>
                <div className="text-[9.5px] opacity-55 mt-0.5">{n.updatedAt}</div>
              </button>
            );
          })}
          {notes.length === 0 && (
            <div className="text-center py-10 text-xs opacity-50">Toque em + para criar uma nota.</div>
          )}
        </div>
      )}

      <IosKeyboard
        visible={Boolean(activeNote && kbOpen)}
        dark={dark}
        returnLabel="↵"
        onInsert={(t) => updateText((cur) => cur + t)}
        onBackspace={() => updateText((cur) => cur.slice(0, -1))}
        onSubmit={() => updateText((cur) => cur + '\n')}
        onClose={() => setKbOpen(false)}
      />
    </div>
  );
}

/* ======================================================
 *  3. MENSAGENS (iMessage-style chat pad + Emoji Keyboard)
 * ====================================================== */
interface ChatMsg {
  id: number;
  text: string;
  time: string;
  fromMe: boolean;
}

const MSGS_KEY = 'blococraft_ios_msgs_v1';

function loadMsgs(): ChatMsg[] {
  try {
    const raw = localStorage.getItem(MSGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    { id: 1, text: 'Oi! Bem-vindo ao iPhone do REAL CRAFT 😎📱', time: '12:00', fromMe: false },
    { id: 2, text: 'Você pode escrever aqui usando emojis completos! 🔥🎉', time: '12:01', fromMe: false },
  ];
}

export function IphoneMessagesApp({
  dark,
  onKeyboardVisibleChange,
}: {
  dark: boolean;
  onKeyboardVisibleChange?: (v: boolean) => void;
}) {
  const [messages, setMessages] = useState<ChatMsg[]>(() => loadMsgs());
  const [draft, setDraft] = useState('');
  const [kbOpen, setKbOpen] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(MSGS_KEY, JSON.stringify(messages));
    } catch {
      // ignore
    }
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    onKeyboardVisibleChange?.(kbOpen);
    return () => onKeyboardVisibleChange?.(false);
  }, [kbOpen, onKeyboardVisibleChange]);

  const sendMsg = () => {
    const clean = draft.trim();
    if (!clean) return;
    soundManager.playRemoteOk();
    const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, { id: Date.now(), text: clean, time: now, fromMe: true }].slice(-60));
    setDraft('');
  };

  const bg = dark ? 'bg-black text-white' : 'bg-white text-slate-900';

  return (
    <div className={`h-full w-full flex flex-col ${bg}`}>
      <div className="shrink-0 h-10 px-3 flex items-center gap-2 border-b border-white/10">
        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white text-[10px] font-bold flex items-center justify-center">
          BC
        </div>
        <div className="leading-tight">
          <div className="text-[11px] font-bold">REAL CRAFT Chat</div>
          <div className="text-[8.5px] opacity-55">Anotações rápidas & emojis</div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-2 flex flex-col gap-1.5">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.fromMe ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[82%] px-2.5 py-1.5 rounded-2xl text-[11px] leading-snug break-words ${
                m.fromMe
                  ? 'bg-[#0a84ff] text-white rounded-br-sm'
                  : dark
                  ? 'bg-[#262629] text-white rounded-bl-sm'
                  : 'bg-[#e5e5ea] text-slate-900 rounded-bl-sm'
              }`}
            >
              <div>{m.text}</div>
              <div className={`text-[7.5px] mt-0.5 text-right ${m.fromMe ? 'text-white/70' : 'opacity-45'}`}>
                {m.time}
              </div>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="shrink-0 px-2 py-1.5 border-t border-white/10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setKbOpen(true)}
          className={`flex-1 h-7 rounded-full px-3 text-left text-[11px] truncate border ${
            dark ? 'bg-[#1c1c1e] border-white/15 text-white' : 'bg-slate-100 border-slate-300 text-slate-900'
          }`}
        >
          {draft || <span className="opacity-45">iMessage</span>}
          {kbOpen && <span className="inline-block w-[1.5px] h-3 bg-[#0a84ff] ml-0.5 align-middle animate-pulse" />}
        </button>
        <button
          type="button"
          onClick={sendMsg}
          className={`w-7 h-7 rounded-full flex items-center justify-center ${
            draft.trim() ? 'bg-[#0a84ff] text-white' : 'bg-white/15 text-white/40'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>

      <IosKeyboard
        visible={kbOpen}
        dark={dark}
        returnLabel="Enviar"
        onInsert={(t) => setDraft((d) => (d + t).slice(0, 300))}
        onBackspace={() => setDraft((d) => d.slice(0, -1))}
        onSubmit={sendMsg}
        onClose={() => setKbOpen(false)}
      />
    </div>
  );
}

/* ======================================================
 *  4. RELÓGIO (Hora ao vivo + Cronômetro)
 * ====================================================== */
export function IphoneClockApp() {
  const [now, setNow] = useState(() => new Date());
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!running) return;
    const start = Date.now() - elapsedMs;
    const id = window.setInterval(() => setElapsedMs(Date.now() - start), 50);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = Math.floor(elapsedMs / 60000);
  const secs = Math.floor((elapsedMs % 60000) / 1000);
  const cs = Math.floor((elapsedMs % 1000) / 10);

  return (
    <div className="h-full w-full bg-black text-white flex flex-col p-4 justify-between">
      <div className="text-center pt-4">
        <div className="text-[10px] uppercase tracking-widest text-[#ff9f0a] font-semibold">Horário Local</div>
        <div className="text-[40px] font-light tracking-tight mt-1 font-mono">
          {now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </div>
        <div className="text-[11px] text-white/55 mt-1 capitalize">
          {now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
      </div>

      <div className="bg-[#1c1c1e] rounded-2xl p-4 border border-white/10 text-center">
        <div className="text-[9.5px] uppercase tracking-wider text-white/50 mb-1">Cronômetro</div>
        <div className="text-[28px] font-mono font-light tabular-nums">
          {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          <span className="text-white/55 text-[18px]">.{String(cs).padStart(2, '0')}</span>
        </div>
        <div className="flex items-center justify-center gap-3 mt-3">
          <button
            type="button"
            onClick={() => {
              soundManager.playRemoteClick();
              setRunning(false);
              setElapsedMs(0);
            }}
            className="w-11 h-11 rounded-full bg-[#333336] text-white flex items-center justify-center"
            title="Zerar"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.playRemoteOk();
              setRunning((r) => !r);
            }}
            className={`w-11 h-11 rounded-full flex items-center justify-center ${
              running ? 'bg-red-500/25 text-red-400' : 'bg-emerald-500/25 text-emerald-400'
            }`}
            title={running ? 'Pausar' : 'Iniciar'}
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ======================================================
 *  5. AJUSTES (Wallpaper, Modo Escuro/Claro, Proxy, Reboot)
 * ====================================================== */
export interface WallpaperOption {
  id: string;
  label: string;
  style: string;
  image?: string;
}

export const IPHONE_WALLPAPERS: WallpaperOption[] = [
  {
    id: 'pearl',
    label: 'Pérola',
    style: 'bg-[#e8edf3]',
    image: pearlWallpaperImg,
  },
  {
    id: 'titanium',
    label: 'Titânio',
    style: 'bg-gradient-to-br from-slate-800 via-zinc-900 to-black',
  },
  {
    id: 'ocean',
    label: 'Oceano',
    style: 'bg-gradient-to-br from-sky-500 via-blue-700 to-indigo-950',
  },
  {
    id: 'sunset',
    label: 'Pôr do Sol',
    style: 'bg-gradient-to-br from-amber-400 via-rose-500 to-purple-800',
  },
];

export function IphoneSettingsApp({
  dark,
  onToggleDark,
  wallpaperId,
  onChangeWallpaper,
  defaultProxyMode,
  onChangeProxyMode,
  onReboot,
}: {
  dark: boolean;
  onToggleDark: () => void;
  wallpaperId: string;
  onChangeWallpaper: (id: string) => void;
  defaultProxyMode: SafariProxyMode;
  onChangeProxyMode: (mode: SafariProxyMode) => void;
  onReboot: () => void;
}) {
  const bg = dark ? 'bg-black text-white' : 'bg-[#f2f2f7] text-slate-900';
  const card = dark ? 'bg-[#1c1c1e] border-white/10' : 'bg-white border-slate-200';
  const sub = dark ? 'text-white/55' : 'text-slate-500';

  return (
    <div className={`h-full w-full overflow-y-auto p-3 flex flex-col gap-3 ${bg}`}>
      <div className="text-[16px] font-bold px-0.5">Ajustes</div>

      {/* Theme */}
      <div className={`rounded-xl border p-2.5 flex items-center justify-between ${card}`}>
        <div className="flex items-center gap-2 text-[11.5px] font-medium">
          {dark ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
          <span>Aparência</span>
        </div>
        <button
          type="button"
          onClick={() => {
            soundManager.playRemoteClick();
            onToggleDark();
          }}
          className="px-2.5 py-1 rounded-full bg-[#0a84ff] text-white text-[10px] font-semibold"
        >
          {dark ? 'Escuro' : 'Claro'}
        </button>
      </div>

      {/* Wallpaper Picker */}
      <div className={`rounded-xl border p-2.5 ${card}`}>
        <div className="text-[11px] font-semibold mb-2">Papel de Parede</div>
        <div className="grid grid-cols-4 gap-1.5">
          {IPHONE_WALLPAPERS.map((wp) => (
            <button
              key={wp.id}
              type="button"
              onClick={() => {
                soundManager.playRemoteClick();
                onChangeWallpaper(wp.id);
              }}
              className={`flex flex-col items-center gap-1`}
            >
              <div
                className={`w-full aspect-[9/16] rounded-lg overflow-hidden border-2 ${wp.style} ${
                  wallpaperId === wp.id ? 'border-[#0a84ff]' : 'border-transparent'
                }`}
              >
                {wp.image && <img src={wp.image} alt={wp.label} className="w-full h-full object-cover" />}
              </div>
              <span className={`text-[8.5px] ${sub}`}>{wp.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Default Safari Proxy */}
      <div className={`rounded-xl border p-2.5 ${card}`}>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold mb-1.5">
          <Shield className="w-3.5 h-3.5 text-[#0a84ff]" />
          <span>Proxy padrão do Safari</span>
        </div>
        <div className="flex flex-col gap-1">
          {[
            { id: 'kalidade' as SafariProxyMode, label: 'Proxy Kalidade (Vercel)' },
            { id: 'local' as SafariProxyMode, label: 'Proxy Local (Sandbox)' },
            { id: 'direct' as SafariProxyMode, label: 'Direto (Sem Proxy)' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                soundManager.playRemoteClick();
                onChangeProxyMode(m.id);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-left text-[10.5px] flex items-center justify-between ${
                defaultProxyMode === m.id ? 'bg-[#0a84ff]/20 text-[#0a84ff] font-bold' : 'hover:bg-white/5'
              }`}
            >
              <span>{m.label}</span>
              <ChevronRight className="w-3 h-3 opacity-60" />
            </button>
          ))}
        </div>
      </div>

      {/* Reboot iPhone */}
      <button
        type="button"
        onClick={onReboot}
        className="w-full py-2.5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-400 text-[11px] font-semibold"
      >
        Reiniciar iPhone (logo Apple)
      </button>
    </div>
  );
}
