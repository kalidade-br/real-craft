import { BedDouble, Moon, Sunrise, Users } from 'lucide-react';
import type { GameCalendarState } from '../game/gameClock';
import type { RoomSleepState } from '../game/multiplayerTypes';

interface SleepOverlayProps {
  calendar: GameCalendarState;
  isOnline: boolean;
  sleepState: RoomSleepState | null;
  wakingSoon: boolean;
  onStandUp: () => void;
}

const ZZZ_PARTICLES = [
  { left: '16%', bottom: '28%', delay: '0s', size: 'text-3xl', label: 'Z' },
  { left: '24%', bottom: '36%', delay: '0.9s', size: 'text-2xl', label: 'z' },
  { left: '30%', bottom: '22%', delay: '1.7s', size: 'text-4xl', label: 'Z' },
  { left: '66%', bottom: '26%', delay: '0.4s', size: 'text-4xl', label: 'Z' },
  { left: '74%', bottom: '38%', delay: '1.2s', size: 'text-2xl', label: 'z' },
  { left: '82%', bottom: '24%', delay: '2.1s', size: 'text-3xl', label: 'Z' },
  { left: '46%', bottom: '18%', delay: '1.4s', size: 'text-2xl', label: 'z' },
  { left: '54%', bottom: '24%', delay: '0.2s', size: 'text-3xl', label: 'Z' },
  { left: '12%', bottom: '50%', delay: '2.3s', size: 'text-2xl', label: 'z' },
  { left: '85%', bottom: '52%', delay: '0.7s', size: 'text-2xl', label: 'z' },
];

export function SleepOverlay({
  calendar,
  isOnline,
  sleepState,
  wakingSoon,
  onStandUp,
}: SleepOverlayProps) {
  const sleepingCount = sleepState?.sleepingIds.length ?? 1;
  const totalPlayers = Math.max(1, sleepState?.totalPlayers ?? 1);
  const sleepingNames = sleepState?.sleepingNames ?? [];
  const waitingOthers = isOnline && totalPlayers > 1 && sleepingCount < totalPlayers;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-4 transition-colors duration-700 ${
        wakingSoon
          ? 'bg-gradient-to-b from-indigo-950/92 via-slate-950/90 to-amber-950/75'
          : 'bg-gradient-to-b from-[#020617]/95 via-[#070d1f]/93 to-[#020617]/96'
      } backdrop-blur-sm text-white`}
    >
      {/* Floating Zzz particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" aria-hidden="true">
        {ZZZ_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className={`absolute font-black tracking-wider text-indigo-200/80 drop-shadow-[0_0_12px_rgba(129,140,248,0.65)] animate-sleep-zzz ${p.size}`}
            style={{
              left: p.left,
              bottom: p.bottom,
              animationDelay: p.delay,
            }}
          >
            {p.label}
          </span>
        ))}
      </div>

      {/* Central cozy sleep panel */}
      <div className="relative z-10 w-full max-w-sm rounded-3xl bg-slate-950/70 border border-indigo-400/25 shadow-2xl p-6 flex flex-col items-center text-center gap-3.5">
        <div
          className={`w-14 h-14 rounded-2xl flex items-center justify-center border shadow-lg ${
            wakingSoon
              ? 'bg-amber-400/20 border-amber-300/50 text-amber-300'
              : 'bg-indigo-500/20 border-indigo-300/40 text-indigo-200 animate-pulse'
          }`}
        >
          {wakingSoon ? <Sunrise className="w-7 h-7" /> : <Moon className="w-7 h-7" />}
        </div>

        <div>
          <h2 className="text-xl font-black tracking-tight">
            {wakingSoon ? 'Passando a noite...' : 'Dormindo... Zzz'}
          </h2>
          <p className="text-xs text-slate-300 mt-1 font-mono-tabular">
            {calendar.timeStr} · {calendar.weekdayShort}, {calendar.day} de {calendar.monthName}
          </p>
        </div>

        {isOnline && (
          <div className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-indigo-200">
              <Users className="w-4 h-4" />
              <span>
                {sleepingCount}/{totalPlayers} jogadores dormindo
              </span>
            </div>
            <div className="text-[11px] text-slate-300">
              {wakingSoon
                ? 'Todos estão dormindo! Avançando 7h a 8h...'
                : waitingOthers
                ? 'Aguardando todos os jogadores deitarem e dormirem para passar o tempo.'
                : 'Avançando o horário do mundo...'}
            </div>
            {sleepingNames.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
                {sleepingNames.slice(0, 8).map((name, i) => (
                  <span
                    key={`${name}-${i}`}
                    className="px-2 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-300/30 text-[10px] font-semibold text-indigo-100"
                  >
                    {name} 💤
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {!isOnline && (
          <p className="text-xs text-slate-300">
            Descansando... o relógio vai avançar entre <b>7 e 8 horas</b>.
          </p>
        )}

        <button
          type="button"
          onClick={onStandUp}
          className="mt-1 h-10 px-5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
        >
          <BedDouble className="w-4 h-4" />
          Levantar da cama
        </button>
      </div>
    </div>
  );
}
