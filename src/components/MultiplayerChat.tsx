import { FormEvent, useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Users, Wifi, X } from 'lucide-react';
import { ChatMessageItem, RemotePlayerState } from '../game/multiplayerTypes';

interface MultiplayerChatProps {
  worldName: string;
  worldCode: string;
  wsStatus: 'connecting' | 'connected' | 'disconnected';
  pingMs: number | null;
  remotePlayers: RemotePlayerState[];
  selfName: string;
  messages: ChatMessageItem[];
  onSendMessage: (text: string) => void;
  onOpenLobby: () => void;
}

export function MultiplayerChat({
  worldName,
  worldCode,
  wsStatus,
  pingMs,
  remotePlayers,
  selfName,
  messages,
  onSendMessage,
  onOpenLobby,
}: MultiplayerChatProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [playersOpen, setPlayersOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setChatOpen(true);
      } else if (e.key === 'Escape' && chatOpen) {
        setChatOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chatOpen]);

  useEffect(() => {
    if (chatOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, chatOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSendMessage(clean);
    setDraft('');
  };

  const recentMessages = messages.slice(-4);
  const totalOnline = remotePlayers.length + 1;

  return (
    <>
      {/* Top-Left Compact Online World Strip (positioned cleanly below the main HUD row) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className="fixed top-10 sm:top-[50px] left-1.5 sm:left-2.5 md:left-3 z-10 flex items-center gap-1"
      >
        <button
          type="button"
          onClick={onOpenLobby}
          className="h-7 px-2 bg-slate-950/75 hover:bg-slate-900/90 border border-white/15 rounded-lg text-[10px] sm:text-[11px] font-display font-bold text-white flex items-center gap-1.5 shadow transition-colors"
        >
          <Wifi
            className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
              wsStatus === 'connected'
                ? 'text-lime-400'
                : wsStatus === 'connecting'
                ? 'text-amber-300 animate-pulse'
                : 'text-red-400'
            }`}
          />
          <span className="truncate max-w-[100px] sm:max-w-[120px]">{worldName}</span>
          <span className="font-mono-tabular text-amber-300 text-[9px] sm:text-[10px]">#{worldCode}</span>
        </button>

        <button
          type="button"
          onClick={() => setPlayersOpen((v) => !v)}
          className="h-7 px-2 bg-slate-950/75 hover:bg-slate-900/90 border border-white/15 rounded-lg text-[10px] sm:text-[11px] font-mono-tabular text-lime-300 flex items-center gap-1 shadow transition-colors"
          title="Jogadores online"
        >
          <Users className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span>{totalOnline}</span>
          {pingMs !== null && <span className="hidden sm:inline text-slate-300 text-[10px]">{pingMs}ms</span>}
        </button>

        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          className="h-7 w-7 bg-slate-950/75 hover:bg-slate-900/90 border border-white/15 rounded-lg text-white flex items-center justify-center shadow transition-colors"
          title="Chat (T)"
        >
          <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
        </button>
      </div>

      {/* Players Dropdown */}
      {playersOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed top-[74px] sm:top-[84px] left-1.5 sm:left-2.5 md:left-3 z-20 w-52 bg-slate-950/95 border border-white/15 rounded-xl p-2 shadow-2xl text-xs"
        >
          <div className="flex items-center justify-between text-[10px] uppercase font-display font-bold text-lime-300 pb-1.5 mb-1.5 border-b border-white/10">
            <span>Online ({totalOnline})</span>
            <button type="button" onClick={() => setPlayersOpen(false)}>
              <X className="w-3.5 h-3.5 text-slate-300" />
            </button>
          </div>
          <ul className="space-y-1 max-h-40 overflow-y-auto">
            <li className="flex items-center justify-between text-white font-semibold">
              <span className="truncate">{selfName} (você)</span>
              <span className="w-2 h-2 bg-lime-400 shrink-0" />
            </li>
            {remotePlayers.map((p) => (
              <li key={p.playerId} className="flex items-center justify-between text-slate-200">
                <span className="truncate">{p.displayName}</span>
                <span className="w-2 h-2 bg-cyan-400 shrink-0" />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Minecraft-style Bottom-Left Chat Overlay */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className={`fixed left-2.5 bottom-24 z-10 w-[min(320px,82vw)] flex flex-col gap-1 ${
          chatOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {chatOpen ? (
          <div className="bg-black/75 border-2 border-white/20 p-2 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[10px] font-display uppercase text-slate-300">
              <span>Chat do Mundo</span>
              <button type="button" onClick={() => setChatOpen(false)} className="text-slate-300 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1 text-xs leading-snug">
              {messages.length === 0 ? (
                <div className="text-slate-400 italic text-[11px]">Nenhuma mensagem ainda.</div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="break-words">
                    <span className="font-bold text-lime-300">&lt;{m.senderName}&gt;</span>{' '}
                    <span className="text-white">{m.message}</span>
                  </div>
                ))
              )}
              <div ref={listEndRef} />
            </div>
            <form onSubmit={handleSubmit} className="flex gap-1">
              <input
                type="text"
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, 220))}
                placeholder="Digite mensagem..."
                className="flex-1 bg-black/70 border border-white/25 px-2 py-1 text-xs text-white outline-none focus:border-lime-400"
              />
              <button
                type="submit"
                className="px-2.5 bg-[#3c8527] hover:bg-[#49a031] text-white border border-lime-400/50"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        ) : (
          recentMessages.length > 0 && (
            <div className="space-y-0.5 text-[11px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              {recentMessages.map((m) => (
                <div key={m.id} className="bg-black/45 px-2 py-0.5 inline-block max-w-full break-words">
                  <span className="font-bold text-lime-300">&lt;{m.senderName}&gt;</span>{' '}
                  <span className="text-white">{m.message}</span>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </>
  );
}
