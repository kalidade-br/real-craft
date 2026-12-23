import React from 'react';
import { ShieldAlert, Footprints, Hand, MessageSquareWarning, Moon, Users, Siren } from 'lucide-react';
import type { PlayerEncounterSnapshot } from '../game/npcCity3D';
import { getGameCalendarState } from '../game/gameClock';

function fmtDateTime(totalMinutes?: number): string {
  if (totalMinutes === undefined || !Number.isFinite(totalMinutes)) return '--/-- --:--';
  const cal = getGameCalendarState(totalMinutes);
  const dd = String(cal.day).padStart(2, '0');
  const mm = String(cal.month).padStart(2, '0');
  return `${dd}/${mm} às ${cal.timeStr}`;
}

interface PoliceEncounterOverlayProps {
  encounter: PlayerEncounterSnapshot;
  onRespond: (action: 'cooperate' | 'argue' | 'resist' | 'flee' | 'surrender') => void;
  onServeJailEarly: () => void;
}

export const PoliceEncounterOverlay: React.FC<PoliceEncounterOverlayProps> = ({
  encounter,
  onRespond,
  onServeJailEarly,
}) => {
  if (encounter.phase === 'idle') return null;

  if (encounter.phase === 'approaching') {
    return (
      <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-40 px-3 w-full max-w-md">
        <div className="rounded-xl border border-red-500/50 bg-slate-950/85 backdrop-blur-md px-4 py-2.5 shadow-2xl flex items-center gap-3">
          <Siren className="w-5 h-5 text-red-400 animate-pulse shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-red-300">
              Abordagem PM • Viatura {encounter.unitNumber}
            </div>
            <div className="text-xs text-slate-100 truncate">{encounter.message}</div>
          </div>
        </div>
      </div>
    );
  }

  if (encounter.phase === 'stopped') {
    return (
      <div className="fixed inset-x-0 bottom-20 sm:bottom-24 z-40 flex justify-center px-3 pointer-events-auto">
        <div className="w-full max-w-md rounded-2xl border border-red-500/55 bg-slate-950/92 backdrop-blur-md p-4 shadow-2xl">
          <div className="flex items-start gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-400/40 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-red-400" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-red-300">
                Abordagem da PM • Viatura {encounter.unitNumber}
              </div>
              <div className="text-sm font-semibold text-white leading-snug">
                {encounter.officerName} mandou você parar!
              </div>
              <div className="text-xs text-slate-300 mt-0.5">{encounter.message}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onRespond('cooperate')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-semibold py-2.5 px-3 transition"
            >
              <Hand className="w-3.5 h-3.5" />
              Cooperar
            </button>
            <button
              type="button"
              onClick={() => onRespond('argue')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-600/90 hover:bg-amber-500 active:scale-[0.98] text-white text-xs font-semibold py-2.5 px-3 transition"
            >
              <MessageSquareWarning className="w-3.5 h-3.5" />
              Discutir
            </button>
            <button
              type="button"
              onClick={() => onRespond('resist')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-orange-600/90 hover:bg-orange-500 active:scale-[0.98] text-white text-xs font-semibold py-2.5 px-3 transition"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Reagir
            </button>
            <button
              type="button"
              onClick={() => onRespond('flee')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-red-600/95 hover:bg-red-500 active:scale-[0.98] text-white text-xs font-semibold py-2.5 px-3 transition"
            >
              <Footprints className="w-3.5 h-3.5" />
              Correr / Fugir
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (encounter.phase === 'searching') {
    return (
      <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-40 px-3 w-full max-w-md">
        <div className="rounded-xl border border-amber-400/60 bg-slate-950/90 backdrop-blur-md px-4 py-2.5 shadow-2xl flex items-center gap-3">
          <Siren className="w-5 h-5 text-amber-400 animate-pulse shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Polícia Procurando ({encounter.escapeTimerLeft ?? 0}s)
            </div>
            <div className="text-xs text-slate-100 truncate">{encounter.message}</div>
          </div>
        </div>
      </div>
    );
  }

  if (encounter.phase === 'chasing') {
    const dist = encounter.escapeDistance ?? 0;
    const losing = encounter.escapeTimerLeft !== undefined;
    return (
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 px-3 w-full max-w-sm pointer-events-auto">
        <div
          className={`rounded-xl border backdrop-blur-md px-3.5 py-2.5 shadow-2xl ${
            losing
              ? 'border-amber-400/60 bg-slate-950/88'
              : 'border-red-500/65 bg-red-950/80'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-red-200">
                <Siren className="w-3.5 h-3.5 text-red-400 animate-pulse shrink-0" />
                {losing ? `Despistando (${encounter.escapeTimerLeft}s)` : 'Fuga da Polícia'}
              </div>
              <div className="text-xs text-white/95 truncate mt-0.5">
                {losing
                  ? 'Continue longe dos policiais!'
                  : `Policiais a ${dist}m • Afaste-se 36m`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onRespond('surrender')}
              className="shrink-0 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-semibold text-white px-2.5 py-1.5 transition"
            >
              Se entregar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (encounter.phase === 'arrested_ride') {
    return (
      <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-40 px-3 w-full max-w-md">
        <div className="rounded-xl border border-red-500/60 bg-slate-950/90 backdrop-blur-md px-4 py-3 shadow-2xl flex items-center gap-3">
          <Siren className="w-5 h-5 text-red-400 animate-pulse shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-red-300">
              Preso na Viatura {encounter.unitNumber}
            </div>
            <div className="text-xs text-slate-100 mt-0.5">{encounter.message}</div>
          </div>
        </div>
      </div>
    );
  }

  // jailed — exact 24h in-game calendar sentence!
  const remaining = Math.max(0, encounter.remainingGameMinutes ?? 1440);
  const total = Math.max(1, encounter.jailTotalGameMinutes ?? 1440);
  const remH = Math.floor(remaining / 60);
  const remM = remaining % 60;
  const pct = Math.max(0, Math.min(100, ((total - remaining) / total) * 100));
  const releaseStr = fmtDateTime(encounter.releaseGameMinutes);
  const arrestStr = fmtDateTime(encounter.arrestGameMinutes);
  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 px-3 w-full max-w-sm pointer-events-auto">
      <div className="rounded-2xl border border-amber-500/50 bg-slate-950/92 backdrop-blur-md p-3.5 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Xadrez • Delegacia {encounter.escapePenaltyDays ? `(+${encounter.escapePenaltyDays}d fuga)` : '(Pena: 1 dia)'}
            </div>
            <div className="text-sm font-bold text-white mt-0.5">
              Faltam {remH}h {String(remM).padStart(2, '0')}m no jogo
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-400/30 px-2 py-1 text-[10px] font-medium text-amber-200 shrink-0">
            <Users className="w-3 h-3" />
            {encounter.cellmates?.length ?? 6} detentos
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-300">
          <span>Preso: {arrestStr}</span>
          <span className="text-amber-300 font-semibold">Solto: {releaseStr}</span>
        </div>

        <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-amber-400 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="text-[11px] text-slate-300 mt-2">
          3 celas com {encounter.cellmates?.join(', ') || 'Marcos, Biel, Rato, Thiago, Gordo e Nego'}. Não quebre a grade!
        </div>

        <button
          type="button"
          onClick={onServeJailEarly}
          className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-xl bg-amber-500/90 hover:bg-amber-400 active:scale-[0.98] text-slate-950 text-xs font-bold py-2 px-3 transition"
        >
          <Moon className="w-3.5 h-3.5" />
          Dormir até {releaseStr}
        </button>
      </div>
    </div>
  );
};
