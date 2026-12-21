import { useState } from 'react';
import { Banknote, Calendar, Clock, Moon, Sun, Sunset, X } from 'lucide-react';
import { formatBRL } from '../game/economyTypes';
import {
  DAYS_PER_MONTH,
  formatRealCountdown,
  MONTHLY_SALARY_BRL,
  type GameCalendarState,
} from '../game/gameClock';

interface GameCalendarHudProps {
  calendar: GameCalendarState;
  lastPaydayMonthKey: string;
  onOpenBank?: () => void;
}

export function GameCalendarHud({
  calendar,
  lastPaydayMonthKey,
  onOpenBank,
}: GameCalendarHudProps) {
  const [open, setOpen] = useState(false);
  const paidThisMonth = lastPaydayMonthKey === calendar.monthKey;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="pointer-events-auto relative shrink-0"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Abrir calendário e próximo pagamento (Dia 30)"
        className={`h-7 sm:h-8 px-1.5 sm:px-2 rounded-lg border flex items-center gap-1 text-[10px] sm:text-xs font-semibold shadow transition-colors cursor-pointer whitespace-nowrap ${
          calendar.isPayday
            ? 'bg-amber-500/25 border-amber-300/60 text-amber-100 hover:bg-amber-500/35'
            : 'bg-slate-950/75 border-white/15 text-slate-100 hover:bg-slate-900/90'
        }`}
      >
        {calendar.timeOfDay === 'day' && <Sun className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 shrink-0" />}
        {calendar.timeOfDay === 'sunset' && <Sunset className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-orange-300 shrink-0" />}
        {calendar.timeOfDay === 'night' && <Moon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-300 shrink-0" />}
        <span className="font-mono-tabular">{calendar.timeStr}</span>
        <span className="text-slate-400 hidden md:inline">·</span>
        <span className="hidden md:inline text-emerald-300">D{calendar.day}</span>
        {calendar.isPayday && (
          <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse shrink-0" />
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-30"
            onPointerDown={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          />
          <div className="fixed left-1/2 -translate-x-1/2 top-10 sm:absolute sm:left-0 sm:translate-x-0 sm:top-full sm:mt-1.5 w-[min(94vw,304px)] max-h-[calc(100vh-52px)] overflow-y-auto rounded-2xl bg-slate-950/95 border border-white/15 p-3 text-white shadow-2xl z-40 flex flex-col gap-2.5">
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-black font-mono-tabular tracking-tight leading-none">
                    {calendar.timeStr}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-bold text-slate-200">
                    {calendar.periodLabel}
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>
                    {calendar.weekdayShort}, {calendar.day} de {calendar.monthName} de {calendar.year}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar calendário"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Day progress */}
            <div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" /> 15 min reais = 12h no jogo
                </span>
                <span>{Math.round(calendar.dayProgress * 100)}% do dia</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    calendar.timeOfDay === 'day'
                      ? 'bg-amber-300'
                      : calendar.timeOfDay === 'sunset'
                      ? 'bg-orange-400'
                      : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.round(calendar.dayProgress * 100)}%` }}
                />
              </div>
            </div>

            {/* 30-day calendar grid */}
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2">
              <div className="flex items-center justify-between px-1 pb-1.5 text-[11px] font-bold text-slate-200">
                <span>{calendar.monthName}</span>
                <span className="text-[10px] text-amber-300 font-semibold">Dia 30 = Salário</span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {Array.from({ length: DAYS_PER_MONTH }, (_, i) => {
                  const d = i + 1;
                  const isToday = d === calendar.day;
                  const isPaydayCell = d === DAYS_PER_MONTH;
                  const isPast = d < calendar.day;
                  return (
                    <div
                      key={d}
                      title={isPaydayCell ? `Dia 30 — Pagamento de ${formatBRL(MONTHLY_SALARY_BRL)}` : `Dia ${d}`}
                      className={`h-7 rounded-lg flex flex-col items-center justify-center text-[11px] font-bold font-mono-tabular leading-none border ${
                        isToday && isPaydayCell
                          ? 'bg-amber-400 text-slate-950 border-amber-200 shadow'
                          : isToday
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow'
                          : isPaydayCell
                          ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                          : isPast
                          ? 'bg-slate-800/40 text-slate-500 border-transparent'
                          : 'bg-slate-800/80 text-slate-200 border-slate-700/50'
                      }`}
                    >
                      <span>{d}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Payday card */}
            <div className="rounded-xl bg-gradient-to-r from-emerald-950/90 to-slate-900 border border-emerald-400/30 p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                  <Banknote className="w-4 h-4" />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-black text-emerald-300">
                    Salário: {formatBRL(MONTHLY_SALARY_BRL)}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">
                    {paidThisMonth && calendar.isPayday
                      ? 'Crédito do Dia 30 já recebido!'
                      : calendar.isPayday
                      ? 'Dia de pagamento!'
                      : `Em ${calendar.daysUntilPayday} ${calendar.daysUntilPayday === 1 ? 'dia' : 'dias'} (~${formatRealCountdown(calendar.realSecondsUntilPayday)})`}
                  </div>
                </div>
              </div>
              {onOpenBank && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenBank();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black shrink-0 cursor-pointer"
                >
                  Banco
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
