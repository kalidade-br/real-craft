import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  PhoneCall,
  Radio,
  ShieldAlert,
  UserX,
} from 'lucide-react';
import type { NearbyCitizenOption, PoliceCallSnapshot } from '../../game/npcCity3D';

interface IphonePolice190AppProps {
  callStatus: PoliceCallSnapshot;
  nearbyCitizens: NearbyCitizenOption[];
  onRefreshCitizens: () => void;
  onDispatch: (opts: {
    reason: string;
    customText: string;
    suspectNpcId?: string | null;
  }) => void;
}

const REPORT_REASONS = [
  'Pessoa Suspeita',
  'Ameaça / Briga',
  'Furto / Roubo',
  'Barulho / Perturbação',
  'Acusar Morador',
  'Outro Motivo',
];

export function IphonePolice190App({
  callStatus,
  nearbyCitizens,
  onRefreshCitizens,
  onDispatch,
}: IphonePolice190AppProps) {
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [customText, setCustomText] = useState('');
  const [selectedSuspectId, setSelectedSuspectId] = useState<string | null>(null);

  const isActive = callStatus.status !== 'idle' && callStatus.status !== 'jailed';

  const handleCall = () => {
    onDispatch({
      reason,
      customText: customText.trim(),
      suspectNpcId: selectedSuspectId,
    });
  };

  return (
    <div className="h-full flex flex-col bg-[#070d1b] text-slate-100 select-none">
      {/* Tactical 190 Header */}
      <div className="px-3.5 pt-11 pb-3 bg-gradient-to-r from-[#991b1b] via-[#111827] to-[#1e3a8a] border-b border-red-500/40 shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-red-600/90 border border-white/25 flex items-center justify-center shadow">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-[13px] font-black tracking-wide leading-tight text-white">
                POLÍCIA • 190
              </div>
              <div className="text-[10px] text-amber-200 font-semibold leading-tight">
                7º BPM • Nova Serra • 24h
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 border border-white/15 text-[9px] font-bold text-emerald-300">
            <Radio className="w-3 h-3 animate-pulse" />
            <span>ONLINE</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2.5">
        {/* Live Dispatch Status Card */}
        {callStatus.status !== 'idle' && (
          <div
            className={`rounded-xl border p-2.5 space-y-1 ${
              callStatus.status === 'jailed'
                ? 'border-emerald-400/50 bg-emerald-950/50'
                : 'border-red-400/60 bg-red-950/45'
            }`}
          >
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider">
              {callStatus.status === 'jailed' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 animate-pulse" />
              )}
              <span className="text-white">
                {callStatus.status === 'en_route' && `Viatura ${callStatus.unitNumber} a caminho`}
                {callStatus.status === 'questioning' && 'Policial no local!'}
                {callStatus.status === 'arresting' && 'Efetuando prisão!'}
                {callStatus.status === 'transporting' && 'Levando para a Delegacia'}
                {callStatus.status === 'jailed' && 'Ocorrência concluída'}
              </span>
            </div>
            <p className="text-[11px] leading-snug text-slate-200">{callStatus.message}</p>
            {callStatus.status === 'en_route' && (
              <div className="flex items-center gap-1 text-[10px] text-amber-300 font-semibold">
                <MapPin className="w-3 h-3" />
                <span>Distância: {callStatus.distance}m</span>
              </div>
            )}
          </div>
        )}

        {/* Report Reason */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Motivo da Denúncia
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {REPORT_REASONS.map((item) => {
              const active = reason === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setReason(item)}
                  className={`rounded-lg border px-2 py-1.5 text-[10px] font-bold text-left leading-tight transition-all cursor-pointer ${
                    active
                      ? 'border-red-400 bg-red-600/35 text-white shadow'
                      : 'border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Explanation Input */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Explique o que aconteceu
          </div>
          <textarea
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Ex.: Ele quebrou o carro, tá ameaçando a rua..."
            rows={2}
            className="w-full rounded-lg border border-white/15 bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 outline-none focus:border-red-400 resize-none"
          />
        </div>

        {/* Optional Accuse Nearby Citizen */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Acusar alguém próximo (opcional)
            </span>
            <button
              type="button"
              onClick={onRefreshCitizens}
              className="text-[9px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              Atualizar
            </button>
          </div>
          <div className="space-y-1 max-h-[126px] overflow-y-auto pr-0.5">
            <button
              type="button"
              onClick={() => setSelectedSuspectId(null)}
              className={`w-full rounded-lg border px-2 py-1.5 text-[10px] font-semibold text-left cursor-pointer ${
                selectedSuspectId === null
                  ? 'border-cyan-400/70 bg-cyan-950/50 text-cyan-100'
                  : 'border-white/10 bg-slate-900/60 text-slate-400'
              }`}
            >
              Não acusar ninguém ainda (explicar ao policial)
            </button>
            {nearbyCitizens.length === 0 ? (
              <div className="rounded-lg border border-white/10 bg-slate-900/50 px-2.5 py-2 text-[10px] text-slate-400">
                Nenhum morador próximo detectado agora.
              </div>
            ) : (
              nearbyCitizens.map((c) => {
                const picked = selectedSuspectId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedSuspectId(picked ? null : c.id)}
                    className={`w-full rounded-lg border px-2 py-1.5 flex items-center gap-2 text-left transition-all cursor-pointer ${
                      picked
                        ? 'border-rose-400 bg-rose-950/60 text-white'
                        : 'border-white/10 bg-slate-900/75 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <img
                      src={c.faceUrl}
                      alt={c.name}
                      className="w-7 h-7 rounded-md object-cover border border-white/20 shrink-0 [image-rendering:pixelated]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold truncate leading-tight">{c.name}</div>
                      <div className="text-[9px] text-slate-400 truncate">
                        {c.personalityLabel} • {c.dist}m
                      </div>
                    </div>
                    {picked && <UserX className="w-4 h-4 text-rose-400 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Call 190 Button */}
      <div className="p-3 border-t border-white/10 bg-[#050914]">
        <button
          type="button"
          onClick={handleCall}
          className={`w-full py-2.5 rounded-xl font-extrabold text-xs tracking-wide flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all cursor-pointer ${
            isActive
              ? 'bg-gradient-to-r from-amber-600 to-red-600 text-white'
              : 'bg-gradient-to-r from-red-600 via-red-500 to-blue-700 text-white'
          }`}
        >
          <PhoneCall className="w-4 h-4" />
          <span>{isActive ? 'ATUALIZAR CHAMADO 190' : 'CHAMAR POLÍCIA 190'}</span>
        </button>
      </div>
    </div>
  );
}
