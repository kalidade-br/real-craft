import { useState } from 'react';
import { Mic, MicOff, PhoneCall, PhoneOff, Volume2 } from 'lucide-react';
import type { VoicePeerHud } from '../game/voiceChat';

interface VoiceHudBarProps {
  enabled: boolean;
  muted: boolean;
  localSpeaking: boolean;
  peers: VoicePeerHud[];
  directCallTargetId: string | null;
  onToggleEnable: () => void;
  onToggleMute: () => void;
  onHangupDirect: () => void;
  onDirectCall: (playerId: string) => void;
}

export function VoiceHudBar({
  enabled,
  muted,
  localSpeaking,
  peers,
  directCallTargetId,
  onToggleEnable,
  onToggleMute,
  onHangupDirect,
  onDirectCall,
}: VoiceHudBarProps) {
  const [expanded, setExpanded] = useState(false);

  const directPeer = peers.find((p) => p.playerId === directCallTargetId);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed left-3 top-14 sm:top-16 z-20 flex flex-col gap-1.5 select-none pointer-events-auto"
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={enabled ? onToggleMute : onToggleEnable}
          className={`h-8 px-2.5 rounded-full border backdrop-blur-md text-[11px] font-bold flex items-center gap-1.5 shadow-lg transition ${
            !enabled
              ? 'bg-slate-900/75 border-white/20 text-slate-200 hover:bg-slate-800/90'
              : muted
              ? 'bg-rose-950/85 border-rose-400/50 text-rose-200'
              : localSpeaking
              ? 'bg-emerald-600/90 border-emerald-300 text-white shadow-emerald-500/40'
              : 'bg-emerald-950/85 border-emerald-400/45 text-emerald-200'
          }`}
          title={enabled ? (muted ? 'Ativar microfone' : 'Silenciar microfone') : 'Entrar na call de voz por proximidade'}
        >
          {!enabled || muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          <span>{!enabled ? 'Call' : muted ? 'Mudo' : localSpeaking ? 'Falando' : 'Voz ON'}</span>
        </button>

        {enabled && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="h-8 px-2.5 rounded-full bg-slate-900/80 border border-white/20 text-white text-[10.5px] font-bold flex items-center gap-1 shadow-lg"
          >
            <Volume2 className="w-3.5 h-3.5 text-teal-300" />
            <span>{peers.length}</span>
          </button>
        )}

        {directPeer && (
          <button
            type="button"
            onClick={onHangupDirect}
            className="h-8 px-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-[10.5px] font-black flex items-center gap-1 shadow-lg"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span className="max-w-[72px] truncate">{directPeer.displayName}</span>
          </button>
        )}
      </div>

      {expanded && enabled && (
        <div className="w-56 rounded-2xl bg-slate-950/90 border border-white/15 backdrop-blur-md p-2.5 text-white shadow-2xl">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
            <span>Proximidade (Voz)</span>
            <button
              type="button"
              onClick={onToggleEnable}
              className="text-[9.5px] text-rose-400 hover:underline"
            >
              Sair
            </button>
          </div>
          {peers.length === 0 ? (
            <div className="text-[10px] text-slate-400 py-2">
              Aproxime-se de outros jogadores no mundo online para conversar!
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
              {peers.map((p) => (
                <div
                  key={p.playerId}
                  className="p-1.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-bold truncate flex items-center gap-1">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          p.speaking ? 'bg-emerald-400 animate-pulse' : p.connected ? 'bg-sky-400' : 'bg-slate-500'
                        }`}
                      />
                      {p.displayName}
                    </div>
                    <div className="text-[8.5px] text-slate-400">
                      {p.inDirectCall ? 'Em ligação direta • 100%' : `${p.distance}m • ${p.volumePct}% vol`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => (p.inDirectCall ? onHangupDirect() : onDirectCall(p.playerId))}
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      p.inDirectCall ? 'bg-rose-500 text-white' : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                    title={p.inDirectCall ? 'Desligar' : 'Ligar direto (ignora distância)'}
                  >
                    {p.inDirectCall ? <PhoneOff className="w-3 h-3" /> : <PhoneCall className="w-3 h-3" />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
