import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneCall, PhoneOff, Users } from 'lucide-react';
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
  onOpenChange?: (open: boolean) => void;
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
  onOpenChange,
}: VoiceHudBarProps) {
  const [expanded, setExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const directPeer = peers.find((p) => p.playerId === directCallTargetId);

  const setOpen = (next: boolean) => {
    setExpanded(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [expanded]);

  return (
    <div ref={rootRef} className="relative flex items-center gap-1 select-none">
      <button
        type="button"
        onClick={enabled ? onToggleMute : onToggleEnable}
        className={`h-7 sm:h-8 px-1.5 sm:px-2 rounded-md text-[10px] sm:text-xs font-medium flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 relative ${
          !enabled
            ? 'text-slate-200 hover:bg-white/10'
            : muted
            ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
            : localSpeaking
            ? 'bg-emerald-500 text-white shadow-inner'
            : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
        }`}
        title={
          enabled
            ? muted
              ? 'Ativar microfone'
              : 'Silenciar microfone'
            : 'Entrar na call de voz por proximidade'
        }
        aria-label={
          enabled ? (muted ? 'Ativar microfone' : 'Silenciar microfone') : 'Ativar voz'
        }
      >
        {!enabled || muted ? <MicOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Mic className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
        <span className="hidden xl:inline">
          {!enabled ? 'Voz' : muted ? 'Mudo' : localSpeaking ? 'Falando' : 'Voz ON'}
        </span>
        {enabled && !muted && (
          <span
            className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
              localSpeaking ? 'bg-white animate-pulse' : 'bg-emerald-400'
            }`}
          />
        )}
      </button>

      {enabled && (
        <button
          type="button"
          onClick={() => setOpen(!expanded)}
          className={`h-7 sm:h-8 px-1.5 rounded-md text-[10px] sm:text-[11px] font-bold flex items-center gap-0.5 transition-colors shrink-0 ${
            expanded
              ? 'bg-white/15 text-white'
              : directPeer
              ? 'bg-rose-600/85 text-white'
              : 'text-teal-200 hover:bg-white/10'
          }`}
          title="Gerenciar call de voz e jogadores próximos"
          aria-label="Lista de voz por proximidade"
        >
          {directPeer ? (
            <PhoneOff className="w-3.5 h-3.5" />
          ) : (
            <Users className="w-3.5 h-3.5 text-teal-300" />
          )}
          <span className="font-mono-tabular">{peers.length}</span>
        </button>
      )}

      {expanded && enabled && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-0 top-full mt-1.5 w-60 max-h-[calc(100vh-52px)] overflow-y-auto rounded-xl bg-slate-950/95 border border-white/15 p-2.5 text-white shadow-2xl z-40"
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center justify-between">
            <span>Voz por Proximidade</span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onToggleEnable();
              }}
              className="text-[10px] font-semibold text-rose-400 hover:text-rose-300 hover:underline"
            >
              Sair da call
            </button>
          </div>

          {directPeer && (
            <button
              type="button"
              onClick={onHangupDirect}
              className="w-full mb-2 h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span className="truncate">Desligar: {directPeer.displayName}</span>
            </button>
          )}

          {peers.length === 0 ? (
            <div className="text-[11px] text-slate-400 py-2 leading-relaxed">
              Aproxime-se de outros jogadores no modo online para conversar.
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto pr-0.5">
              {peers.map((p) => (
                <div
                  key={p.playerId}
                  className="p-2 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold truncate flex items-center gap-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          p.speaking
                            ? 'bg-emerald-400 animate-pulse'
                            : p.connected
                            ? 'bg-sky-400'
                            : 'bg-slate-500'
                        }`}
                      />
                      <span className="truncate">{p.displayName}</span>
                    </div>
                    <div className="text-[9.5px] text-slate-400">
                      {p.inDirectCall
                        ? 'Ligação direta • 100%'
                        : `${p.distance}m • ${p.volumePct}% vol`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => (p.inDirectCall ? onHangupDirect() : onDirectCall(p.playerId))}
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                      p.inDirectCall
                        ? 'bg-rose-500 hover:bg-rose-400 text-white'
                        : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300'
                    }`}
                    title={p.inDirectCall ? 'Desligar' : 'Ligar direto'}
                  >
                    {p.inDirectCall ? (
                      <PhoneOff className="w-3.5 h-3.5" />
                    ) : (
                      <PhoneCall className="w-3.5 h-3.5" />
                    )}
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
