import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  DollarSign,
  Phone,
  Plus,
  Send,
  Users,
} from 'lucide-react';
import { buildDmRoomId } from '../../game/realLifeStore';
import { type BankAccountState, normalizeNick, type WhatsAppMsg } from '../../game/economyTypes';
import type { RemotePlayerState } from '../../game/multiplayerTypes';
import { soundManager } from '../../game/sound';
import { IosKeyboard } from '../IosKeyboard';

interface IphoneWhatsAppAppProps {
  dark: boolean;
  account: BankAccountState;
  messages: WhatsAppMsg[];
  remotePlayers: RemotePlayerState[];
  onSendMessage: (msg: {
    roomId: string;
    text: string;
    msgType?: WhatsAppMsg['msgType'];
    metaLabel?: string;
  }) => void;
  onStartDirectCall?: (playerId: string, name: string) => void;
  onOpenPixToNick?: (nick: string) => void;
  onKeyboardVisibleChange?: (visible: boolean) => void;
}

export function IphoneWhatsAppApp({
  dark,
  account,
  messages,
  remotePlayers,
  onSendMessage,
  onStartDirectCall,
  onOpenPixToNick,
  onKeyboardVisibleChange,
}: IphoneWhatsAppAppProps) {
  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [activeTitle, setActiveTitle] = useState('Grupo do Mundo 🌍');
  const [activePeerNick, setActivePeerNick] = useState<string | null>(null);
  const [activePeerPlayerId, setActivePeerPlayerId] = useState<string | null>(null);
  const [newDmNick, setNewDmNick] = useState('');
  const [showNewDm, setShowNewDm] = useState(false);
  const [draft, setDraft] = useState('');
  const [kbOpen, setKbOpen] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onKeyboardVisibleChange?.(kbOpen);
    return () => onKeyboardVisibleChange?.(false);
  }, [kbOpen, onKeyboardVisibleChange]);

  const roomMessages = useMemo(
    () => messages.filter((m) => m.roomId === activeRoom),
    [messages, activeRoom]
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roomMessages.length, activeRoom]);

  const dmRooms = useMemo(() => {
    const map = new Map<string, { roomId: string; label: string; nick: string; lastMsg: string; time: string; playerId?: string }>();
    for (const p of remotePlayers) {
      const rid = buildDmRoomId(account.nick, normalizeNick(p.username));
      map.set(rid, {
        roomId: rid,
        label: p.displayName,
        nick: normalizeNick(p.username),
        lastMsg: 'Online agora • toque para conversar',
        time: 'agora',
        playerId: p.playerId,
      });
    }
    for (const m of messages) {
      if (m.roomId === 'global') continue;
      const otherNick = m.senderNick === account.nick ? m.roomId.split('_').find((x) => x !== account.nick) || 'amigo' : m.senderNick;
      const prev = map.get(m.roomId);
      map.set(m.roomId, {
        roomId: m.roomId,
        label: prev?.label || `@${otherNick}`,
        nick: prev?.nick || otherNick,
        lastMsg: m.text,
        time: new Date(m.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        playerId: prev?.playerId,
      });
    }
    return Array.from(map.values());
  }, [messages, remotePlayers, account.nick]);

  const globalLast = messages.filter((m) => m.roomId === 'global').slice(-1)[0];

  const openRoom = (roomId: string, title: string, peerNick?: string, peerPlayerId?: string) => {
    soundManager.playRemoteClick();
    setActiveRoom(roomId);
    setActiveTitle(title);
    setActivePeerNick(peerNick ?? null);
    setActivePeerPlayerId(peerPlayerId ?? null);
    setKbOpen(false);
  };

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean || !activeRoom) return;
    soundManager.playRemoteOk();
    onSendMessage({ roomId: activeRoom, text: clean, msgType: 'text' });
    setDraft('');
  };

  const bg = dark ? 'bg-[#0b141a] text-white' : 'bg-[#efeae2] text-slate-900';
  const hdrBg = dark ? 'bg-[#1f2c34] text-white' : 'bg-[#008069] text-white';
  const listBg = dark ? 'bg-[#111b21]' : 'bg-white';

  // Chat list screen
  if (!activeRoom) {
    return (
      <div className={`flex flex-col h-full w-full ${listBg} ${dark ? 'text-white' : 'text-slate-900'}`}>
        <div className={`shrink-0 h-11 px-3 flex items-center justify-between ${hdrBg}`}>
          <div>
            <div className="text-[13.5px] font-black tracking-tight">WhatsApp</div>
            <div className="text-[8px] opacity-80">@{account.nick} • {account.source === 'firestore' ? 'Firestore' : 'Sync ao vivo'}</div>
          </div>
          <button
            type="button"
            onClick={() => setShowNewDm((v) => !v)}
            className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center"
            title="Nova conversa privada"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {showNewDm && (
          <div className="p-2 border-b border-white/10 flex gap-1.5 bg-emerald-950/30">
            <input
              type="text"
              value={newDmNick}
              onChange={(e) => setNewDmNick(e.target.value)}
              placeholder="@nick do amigo..."
              className="flex-1 h-7 rounded-lg bg-black/30 border border-white/15 px-2 text-[10.5px] text-white outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const n = normalizeNick(newDmNick);
                if (!n || n === account.nick) return;
                const rid = buildDmRoomId(account.nick, n);
                setShowNewDm(false);
                setNewDmNick('');
                openRoom(rid, `@${n}`, n);
              }}
              className="px-2.5 h-7 rounded-lg bg-[#25d366] text-slate-950 text-[10px] font-black"
            >
              Abrir
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-white/10">
          {/* Global World Group */}
          <button
            type="button"
            onClick={() => openRoom('global', 'Grupo do Mundo 🌍')}
            className="w-full px-3 py-2.5 flex items-center gap-2.5 hover:bg-white/5 text-left"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold truncate">Grupo do Mundo 🌍</span>
                <span className="text-[8px] text-emerald-400 font-semibold">
                  {globalLast ? new Date(globalLast.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'agora'}
                </span>
              </div>
              <div className="text-[9.5px] opacity-65 truncate">
                {globalLast ? `${globalLast.senderName}: ${globalLast.text}` : 'Converse com todos os jogadores'}
              </div>
            </div>
          </button>

          {/* Private DM Chats */}
          {dmRooms.map((r) => (
            <button
              key={r.roomId}
              type="button"
              onClick={() => openRoom(r.roomId, r.label, r.nick, r.playerId)}
              className="w-full px-3 py-2.5 flex items-center gap-2.5 hover:bg-white/5 text-left"
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white text-[12px] font-black shrink-0">
                {r.label.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold truncate">{r.label}</span>
                  <span className="text-[8px] opacity-55">{r.time}</span>
                </div>
                <div className="text-[9.5px] opacity-65 truncate">{r.lastMsg}</div>
              </div>
            </button>
          ))}

          {dmRooms.length === 0 && (
            <div className="px-4 py-6 text-center text-[9.5px] opacity-55">
              Toque em <b>+</b> acima para iniciar uma conversa privada com qualquer @nick!
            </div>
          )}
        </div>
      </div>
    );
  }

  // Active Chat Screen
  return (
    <div className={`flex flex-col h-full w-full ${bg}`}>
      {/* Chat Header */}
      <div className={`shrink-0 h-11 px-2 flex items-center gap-1.5 ${hdrBg}`}>
        <button
          type="button"
          onClick={() => {
            setActiveRoom(null);
            setKbOpen(false);
          }}
          className="p-1"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0 leading-tight">
          <div className="text-[11px] font-bold truncate">{activeTitle}</div>
          <div className="text-[8px] opacity-80">
            {activeRoom === 'global' ? `${remotePlayers.length + 1} no mundo` : 'conversa privada'}
          </div>
        </div>
        {activePeerNick && onOpenPixToNick && (
          <button
            type="button"
            onClick={() => onOpenPixToNick(activePeerNick)}
            className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center"
            title="Enviar PIX"
          >
            <DollarSign className="w-3.5 h-3.5" />
          </button>
        )}
        {activePeerPlayerId && onStartDirectCall && (
          <button
            type="button"
            onClick={() => onStartDirectCall(activePeerPlayerId, activeTitle)}
            className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center"
            title="Ligar (Call)"
          >
            <Phone className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-2 py-2 flex flex-col gap-1.5">
        {roomMessages.map((m) => {
          const isMe = m.senderNick === account.nick || m.senderUid === account.uid;
          return (
            <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[84%] px-2.5 py-1.5 rounded-xl text-[10px] leading-snug shadow-sm ${
                  isMe
                    ? dark
                      ? 'bg-[#005c4b] text-white rounded-tr-none'
                      : 'bg-[#d9fdd3] text-slate-900 rounded-tr-none'
                    : dark
                    ? 'bg-[#202c33] text-white rounded-tl-none'
                    : 'bg-white text-slate-900 rounded-tl-none'
                }`}
              >
                {!isMe && activeRoom === 'global' && (
                  <div className="text-[8px] font-black text-emerald-400 mb-0.5">{m.senderName}</div>
                )}
                {m.msgType === 'pix' && (
                  <div className="text-[8.5px] font-black text-teal-300 mb-0.5">💸 COMPROVANTE PIX</div>
                )}
                {m.msgType === 'video' && (
                  <div className="text-[8.5px] font-black text-pink-300 mb-0.5">🎬 VÍDEO COMPARTILHADO</div>
                )}
                <div className="break-words">{m.text}</div>
                <div className="flex items-center justify-end gap-0.5 text-[7px] opacity-60 mt-0.5">
                  <span>{new Date(m.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                  {isMe && <CheckCheck className="w-2.5 h-2.5 text-sky-400" />}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className={`shrink-0 px-1.5 py-1.5 flex items-center gap-1 ${dark ? 'bg-[#1f2c34]' : 'bg-[#f0f2f5]'}`}>
        <button
          type="button"
          onClick={() => setKbOpen(true)}
          className={`flex-1 h-8 rounded-full px-3 text-left text-[10.5px] truncate ${
            dark ? 'bg-[#2a3942] text-white' : 'bg-white text-slate-900'
          }`}
        >
          {draft || <span className="opacity-50">Mensagem</span>}
        </button>
        <button
          type="button"
          onClick={handleSend}
          className="w-8 h-8 rounded-full bg-[#00a884] text-white flex items-center justify-center shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>

      <IosKeyboard
        visible={kbOpen}
        dark={dark}
        returnLabel="Enviar"
        onInsert={(t) => setDraft((d) => (d + t).slice(0, 480))}
        onBackspace={() => setDraft((d) => d.slice(0, -1))}
        onSubmit={handleSend}
        onClose={() => setKbOpen(false)}
      />
    </div>
  );
}
