import { useMemo, useRef, useState } from 'react';
import { Check, Lightbulb, PlugZap, X, Zap } from 'lucide-react';
import { soundManager } from '../game/sound';

type WireColorId = 'red' | 'black' | 'white';

interface WireSpec {
  id: WireColorId;
  label: string;
  role: string;
  stroke: string;
  highlight: string;
  terminalBg: string;
  textClass: string;
  ringClass: string;
}

const WIRES: WireSpec[] = [
  {
    id: 'red',
    label: 'Vermelho',
    role: 'Fase',
    stroke: '#ef4444',
    highlight: '#fca5a5',
    terminalBg: 'bg-red-500 border-red-300',
    textClass: 'text-red-300',
    ringClass: 'ring-red-400',
  },
  {
    id: 'black',
    label: 'Preto',
    role: 'Neutro / Retorno',
    stroke: '#1e293b',
    highlight: '#64748b',
    terminalBg: 'bg-slate-900 border-slate-500',
    textClass: 'text-slate-200',
    ringClass: 'ring-slate-400',
  },
  {
    id: 'white',
    label: 'Branco',
    role: 'Fio Terra',
    stroke: '#f8fafc',
    highlight: '#e2e8f0',
    terminalBg: 'bg-slate-100 border-slate-400',
    textClass: 'text-slate-100',
    ringClass: 'ring-white',
  },
];

const LEFT_Y: Record<number, number> = { 0: 76, 1: 164, 2: 252 };
const LEFT_X = 76;
const RIGHT_X = 324;

function shuffleDifferentOrder(ids: WireColorId[]): WireColorId[] {
  const arr = [...ids];
  for (let attempt = 0; attempt < 8; attempt++) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const hasDifference = arr.some((id, idx) => id !== ids[idx]);
    if (hasDifference) return arr;
  }
  return [ids[1], ids[2], ids[0]];
}

function wireCurve(x1: number, y1: number, x2: number, y2: number): string {
  const midX = (x1 + x2) * 0.5;
  const sag = Math.min(26, Math.abs(x2 - x1) * 0.12);
  return `M ${x1} ${y1} C ${midX} ${y1 + sag}, ${midX} ${y2 - sag * 0.35}, ${x2} ${y2}`;
}

export interface WiringGameModalProps {
  onComplete: () => void;
  onCancel: () => void;
}

export function WiringGameModal({ onComplete, onCancel }: WiringGameModalProps) {
  const [phase, setPhase] = useState<'prompt' | 'game'>('prompt');
  const [connected, setConnected] = useState<Set<WireColorId>>(() => new Set());
  const [selectedLeft, setSelectedLeft] = useState<WireColorId | null>(null);
  const [dragWire, setDragWire] = useState<WireColorId | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [errorFlash, setErrorFlash] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const rightOrder = useMemo<WireColorId[]>(
    () => shuffleDifferentOrder(['red', 'black', 'white']),
    []
  );

  const wireById = useMemo(() => {
    const map = {} as Record<WireColorId, WireSpec>;
    for (const w of WIRES) map[w.id] = w;
    return map;
  }, []);

  const triggerError = (message: string) => {
    soundManager.playWireError();
    setErrorFlash(message);
    window.setTimeout(() => {
      setErrorFlash((curr) => (curr === message ? null : curr));
    }, 850);
  };

  const toSvgCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 400,
      y: ((clientY - rect.top) / rect.height) * 328,
    };
  };

  const tryConnect = (leftId: WireColorId, rightId: WireColorId) => {
    if (completed || connected.has(leftId) || connected.has(rightId)) return;
    if (leftId !== rightId) {
      setSelectedLeft(null);
      triggerError('Cor errada! Conecte cores iguais.');
      return;
    }

    const next = new Set(connected);
    next.add(leftId);
    setConnected(next);
    setSelectedLeft(null);

    if (next.size === 3) {
      setCompleted(true);
      soundManager.playCircuitComplete();
      window.setTimeout(() => {
        onComplete();
      }, 650);
    } else {
      soundManager.playWireConnect();
    }
  };

  const handleLeftPointerDown = (id: WireColorId, e: React.PointerEvent) => {
    if (completed || connected.has(id)) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedLeft(id);
    setDragWire(id);
    const pt = toSvgCoords(e.clientX, e.clientY);
    if (pt) setDragPos(pt);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handleBoardPointerMove = (e: React.PointerEvent) => {
    if (!dragWire) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    if (pt) setDragPos(pt);
  };

  const handleBoardPointerUp = (e: React.PointerEvent) => {
    if (!dragWire) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    if (pt) {
      let matchedRight: WireColorId | null = null;
      for (let i = 0; i < rightOrder.length; i++) {
        const rx = RIGHT_X;
        const ry = LEFT_Y[i];
        if (Math.hypot(pt.x - rx, pt.y - ry) <= 38) {
          matchedRight = rightOrder[i];
          break;
        }
      }
      if (matchedRight) {
        tryConnect(dragWire, matchedRight);
      }
    }
    setDragWire(null);
    setDragPos(null);
  };

  if (phase === 'prompt') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm">
        <div className="w-full max-w-sm rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl p-6 text-slate-100">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
                <PlugZap className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white leading-tight">
                  Deseja fazer a fiação elétrica?
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Interruptor com tomada 3 pinos
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Fechar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed mb-5">
            Ligue os 3 fios da caixinha (<span className="text-red-300 font-medium">vermelho</span>,{' '}
            <span className="text-slate-200 font-medium">preto</span> e{' '}
            <span className="text-white font-medium">branco</span>) para energizar a lâmpada do teto.
          </p>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2.5 px-4 rounded-xl text-sm font-medium text-slate-300 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
            >
              Agora não
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                setPhase('game');
              }}
              className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20"
            >
              <Zap className="w-4 h-4" />
              <span>Sim, fazer fiação</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm select-none touch-none"
      onPointerMove={handleBoardPointerMove}
      onPointerUp={handleBoardPointerUp}
      onPointerCancel={handleBoardPointerUp}
    >
      <div className="w-full max-w-md rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors ${
                completed
                  ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg shadow-amber-400/40'
                  : 'bg-slate-800 text-amber-300 border-white/10'
              }`}
            >
              <Lightbulb className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Ligação Elétrica</h2>
              <p className="text-[11px] text-slate-400">
                {completed
                  ? 'Circuito ligado! Acendendo lâmpada...'
                  : 'Arraste ou toque para ligar cada fio à mesma cor'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Electrical 4x2 Box Interior */}
        <div className="relative p-4">
          <div className="relative rounded-xl border-2 border-slate-700 bg-slate-950 shadow-inner overflow-hidden">
            {/* Subtle recessed mounting plate screws */}
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-slate-700 border border-slate-500 flex items-center justify-center">
              <div className="w-2 h-0.5 bg-slate-950 rotate-45" />
            </div>
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-slate-700 border border-slate-500 flex items-center justify-center">
              <div className="w-2 h-0.5 bg-slate-950 -rotate-12" />
            </div>

            {/* Interactive SVG wiring canvas */}
            <svg
              ref={svgRef}
              viewBox="0 0 400 328"
              className="w-full h-auto block"
              aria-label="Painel de fios elétricos"
            >
              {/* Background conduit lines */}
              <rect x="0" y="0" width="54" height="328" fill="#0f172a" />
              <rect x="346" y="0" width="54" height="328" fill="#0f172a" />
              <line x1="54" y1="0" x2="54" y2="328" stroke="#334155" strokeWidth="2" />
              <line x1="346" y1="0" x2="346" y2="328" stroke="#334155" strokeWidth="2" />

              {/* Corrugated yellow conduit openings */}
              {[76, 164, 252].map((y) => (
                <g key={`cond-${y}`}>
                  <rect x="0" y={y - 16} width="54" height="32" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1" />
                  <rect x="346" y={y - 16} width="54" height="32" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1" />
                </g>
              ))}

              {/* Already connected wires */}
              {WIRES.map((wire, lIdx) => {
                if (!connected.has(wire.id)) return null;
                const rIdx = rightOrder.indexOf(wire.id);
                const y1 = LEFT_Y[lIdx];
                const y2 = LEFT_Y[rIdx];
                const d = wireCurve(LEFT_X, y1, RIGHT_X, y2);
                return (
                  <g key={`conn-${wire.id}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke={wire.stroke}
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={wire.highlight}
                      strokeWidth="3"
                      strokeLinecap="round"
                      opacity="0.65"
                    />
                  </g>
                );
              })}

              {/* Live dragging wire */}
              {dragWire && dragPos && (
                <g>
                  <path
                    d={wireCurve(
                      LEFT_X,
                      LEFT_Y[WIRES.findIndex((w) => w.id === dragWire)],
                      dragPos.x,
                      dragPos.y
                    )}
                    fill="none"
                    stroke={wireById[dragWire].stroke}
                    strokeWidth="11"
                    strokeLinecap="round"
                    opacity="0.92"
                  />
                  <path
                    d={wireCurve(
                      LEFT_X,
                      LEFT_Y[WIRES.findIndex((w) => w.id === dragWire)],
                      dragPos.x,
                      dragPos.y
                    )}
                    fill="none"
                    stroke={wireById[dragWire].highlight}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    opacity="0.6"
                  />
                </g>
              )}

              {/* Left copper terminals + wire stubs */}
              {WIRES.map((wire, idx) => {
                const y = LEFT_Y[idx];
                const isSelected = selectedLeft === wire.id;
                const isDone = connected.has(wire.id);
                return (
                  <g
                    key={`left-${wire.id}`}
                    className={isDone ? 'opacity-95' : 'cursor-grab active:cursor-grabbing'}
                    onPointerDown={(e) => handleLeftPointerDown(wire.id, e)}
                    onClick={() => {
                      if (!isDone) {
                        soundManager.playSelect();
                        setSelectedLeft((curr) => (curr === wire.id ? null : wire.id));
                      }
                    }}
                  >
                    <line
                      x1="10"
                      y1={y}
                      x2={LEFT_X - 6}
                      y2={y}
                      stroke={wire.stroke}
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <line
                      x1="10"
                      y1={y - 2}
                      x2={LEFT_X - 8}
                      y2={y - 2}
                      stroke={wire.highlight}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      opacity="0.6"
                    />
                    <circle
                      cx={LEFT_X}
                      cy={y}
                      r={isSelected ? 21 : 17}
                      fill="#0f172a"
                      stroke={isDone ? '#34d399' : isSelected ? '#fbbf24' : wire.highlight}
                      strokeWidth={isSelected || isDone ? '3.5' : '2'}
                    />
                    <circle cx={LEFT_X} cy={y} r="9" fill={wire.stroke} stroke="#94a3b8" strokeWidth="1.5" />
                    <text
                      x={LEFT_X + 26}
                      y={y - 6}
                      fill="#e2e8f0"
                      fontSize="11"
                      fontWeight="600"
                      pointerEvents="none"
                    >
                      {wire.label}
                    </text>
                    <text
                      x={LEFT_X + 26}
                      y={y + 10}
                      fill="#94a3b8"
                      fontSize="10"
                      pointerEvents="none"
                    >
                      {wire.role}
                    </text>
                  </g>
                );
              })}

              {/* Right copper terminals + shuffled wire stubs */}
              {rightOrder.map((id, idx) => {
                const wire = wireById[id];
                const y = LEFT_Y[idx];
                const isDone = connected.has(id);
                return (
                  <g
                    key={`right-${id}`}
                    className={isDone ? 'opacity-95' : 'cursor-pointer'}
                    onClick={() => {
                      if (selectedLeft && !isDone) {
                        tryConnect(selectedLeft, id);
                      }
                    }}
                  >
                    <line
                      x1={RIGHT_X + 6}
                      y1={y}
                      x2="390"
                      y2={y}
                      stroke={wire.stroke}
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <line
                      x1={RIGHT_X + 8}
                      y1={y - 2}
                      x2="390"
                      y2={y - 2}
                      stroke={wire.highlight}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      opacity="0.6"
                    />
                    <circle
                      cx={RIGHT_X}
                      cy={y}
                      r="17"
                      fill="#0f172a"
                      stroke={isDone ? '#34d399' : wire.highlight}
                      strokeWidth={isDone ? '3.5' : '2'}
                    />
                    <circle cx={RIGHT_X} cy={y} r="9" fill={wire.stroke} stroke="#94a3b8" strokeWidth="1.5" />
                    <text
                      x={RIGHT_X - 26}
                      y={y + 4}
                      textAnchor="end"
                      fill="#cbd5e1"
                      fontSize="11"
                      fontWeight="600"
                      pointerEvents="none"
                    >
                      {wire.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Completion overlay */}
            {completed && (
              <div className="absolute inset-0 bg-amber-400/15 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
                <div className="px-4 py-2 rounded-xl bg-slate-900/90 border border-amber-300/60 text-amber-300 flex items-center gap-2 shadow-xl">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-sm font-semibold">Fiação concluída!</span>
                </div>
              </div>
            )}
          </div>

          {/* Error toast or progress */}
          <div className="mt-3 flex items-center justify-between text-xs min-h-[24px]">
            {errorFlash ? (
              <span className="text-red-300 font-medium">{errorFlash}</span>
            ) : (
              <div className="flex items-center gap-2 text-slate-400">
                <span>Fios ligados:</span>
                <span className="font-mono-tabular text-white font-semibold">{connected.size} / 3</span>
              </div>
            )}

            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
