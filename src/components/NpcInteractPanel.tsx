import React, { useState } from 'react';
import {
  Briefcase,
  MessageCircle,
  Send,
  Shield,
  Sparkles,
  UserRound,
  UserX,
  Wallet,
  X,
} from 'lucide-react';
import type {
  NpcActionId,
  NpcActionOption,
  NpcDialogSnapshot,
  NpcReplyOption,
} from '../game/npcCatalog';

interface NpcInteractPanelProps {
  dialog: NpcDialogSnapshot;
  onAction: (npcId: string, actionId: NpcActionId) => void;
  onReply: (npcId: string, replyId: string) => void;
  onPoliceExplain?: (text: string) => void;
  onPoliceAccuse?: (suspectNpcId: string) => void;
  onClose: () => void;
}

function getActionClasses(tone: NpcActionOption['tone']): string {
  switch (tone) {
    case 'friendly':
      return 'bg-emerald-500/20 hover:bg-emerald-500/35 border-emerald-400/50 text-emerald-100';
    case 'funny':
      return 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/50 text-amber-100';
    case 'danger':
      return 'bg-rose-500/20 hover:bg-rose-500/35 border-rose-400/50 text-rose-100';
    case 'neutral':
    default:
      return 'bg-sky-500/20 hover:bg-sky-500/35 border-sky-400/50 text-sky-100';
  }
}

function getReplyClasses(tone: NpcReplyOption['tone']): string {
  switch (tone) {
    case 'friendly':
      return 'border-emerald-400/45 bg-emerald-950/60 hover:bg-emerald-900/75 text-emerald-100';
    case 'funny':
      return 'border-amber-400/45 bg-amber-950/60 hover:bg-amber-900/75 text-amber-100';
    case 'cheeky':
      return 'border-rose-400/45 bg-rose-950/60 hover:bg-rose-900/75 text-rose-100';
    case 'neutral':
    default:
      return 'border-cyan-400/40 bg-slate-900/80 hover:bg-slate-800/90 text-slate-100';
  }
}

export const NpcInteractPanel: React.FC<NpcInteractPanelProps> = ({
  dialog,
  onAction,
  onReply,
  onPoliceExplain,
  onPoliceAccuse,
  onClose,
}) => {
  const [reportText, setReportText] = useState('');
  const { profile } = dialog;
  const moodColor =
    profile.mood >= 70
      ? 'bg-emerald-400'
      : profile.mood >= 40
      ? 'bg-amber-400'
      : 'bg-rose-500';
  const moodText =
    profile.mood >= 70 ? 'De bom humor' : profile.mood >= 40 ? 'Tranquilo' : 'Irritado';

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed right-2.5 bottom-16 z-40 w-[min(92vw,336px)] max-h-[calc(100vh-88px)] overflow-y-auto rounded-xl border border-cyan-400/50 bg-[#070d1b]/92 text-slate-100 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-md"
    >
      {/* Watch Dogs 2–style ctOS header strip */}
      <div
        className="flex items-center justify-between px-3 py-1.5 border-b border-white/10"
        style={{ backgroundColor: `${profile.badgeColor}28` }}
      >
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-200">
          {profile.ageGroup === 'police' ? (
            <Shield className="w-3.5 h-3.5 text-red-400" />
          ) : (
            <UserRound className="w-3.5 h-3.5 text-cyan-300" />
          )}
          <span>{profile.ageGroup === 'police' ? 'Viatura PM • 190' : 'Perfil do Cidadão'}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          aria-label="Fechar conversa"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-2.5 space-y-2.5">
        {/* Portrait + identity stats */}
        <div className="flex gap-2.5">
          <div
            className="relative shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 shadow-inner"
            style={{ borderColor: profile.badgeColor }}
          >
            <img
              src={profile.faceUrl}
              alt={profile.name}
              className="w-full h-full object-cover [image-rendering:pixelated]"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start justify-between gap-1.5">
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold leading-tight text-white">
                  {profile.name}
                </div>
                <div className="text-[10px] text-slate-300 flex items-center gap-1">
                  <span>{profile.age} anos</span>
                  <span>•</span>
                  <span
                    className="font-bold"
                    style={{ color: profile.badgeColor }}
                  >
                    {profile.personalityLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-0.5 text-[10px] text-slate-200/90">
              <div className="flex items-center gap-1 truncate">
                <Briefcase className="w-3 h-3 shrink-0 text-cyan-300" />
                <span className="truncate">{profile.occupation}</span>
              </div>
              <div className="flex items-center gap-1 truncate">
                <Wallet className="w-3 h-3 shrink-0 text-emerald-300" />
                <span className="truncate">Renda: {profile.monthlyIncome}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Secret + live thought + mood bar */}
        <div className="rounded-lg border border-white/10 bg-slate-900/75 px-2.5 py-1.5 space-y-1">
          <div className="flex items-center gap-1 text-[10px] text-amber-200/95 leading-snug">
            <Sparkles className="w-3 h-3 shrink-0 text-amber-400" />
            <span className="truncate">Pensando: {profile.thought}</span>
          </div>
          <div className="text-[10px] text-slate-300 leading-snug">
            <span className="font-semibold text-cyan-300">Segredo:</span> {profile.secret}
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <span className="text-[9px] uppercase tracking-wider text-slate-400">Humor</span>
            <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${moodColor}`}
                style={{ width: `${profile.mood}%` }}
              />
            </div>
            <span className="text-[9px] font-semibold text-slate-200">{moodText}</span>
          </div>
        </div>

        {/* Current speech line */}
        <div className="rounded-lg border border-cyan-400/35 bg-cyan-950/35 px-2.5 py-2 flex items-start gap-2">
          <MessageCircle className="w-4 h-4 shrink-0 text-cyan-300 mt-0.5" />
          <p className="text-xs leading-snug text-white font-medium">
            “{dialog.spokenText}”
          </p>
        </div>

        {/* Actions (Watch Dogs 2–style: do anything!) */}
        <div>
          <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-1">
            Ações
          </div>
          <div className="grid grid-cols-3 gap-1">
            {dialog.actionOptions.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onAction(dialog.npcId, act.id)}
                className={`rounded-md border px-1.5 py-1.5 text-[10px] font-bold leading-none text-center active:scale-95 transition-all cursor-pointer ${getActionClasses(
                  act.tone
                )}`}
              >
                {act.label}
              </button>
            ))}
          </div>
        </div>

        {/* 190 Police Report Explanation & Direct Citizen Accusation */}
        {dialog.isPoliceReportDialog && (
          <div className="space-y-2 rounded-lg border border-red-400/45 bg-red-950/35 p-2">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-red-200">
              Explicar Denúncia (190)
            </div>
            <div className="flex gap-1">
              <input
                type="text"
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter' && reportText.trim()) {
                    onPoliceExplain?.(reportText.trim());
                    setReportText('');
                  }
                }}
                placeholder="Diga o que aconteceu..."
                className="flex-1 min-w-0 rounded-md border border-white/15 bg-slate-950/90 px-2 py-1 text-[11px] text-white placeholder:text-slate-500 outline-none focus:border-red-400"
              />
              <button
                type="button"
                onClick={() => {
                  if (!reportText.trim()) return;
                  onPoliceExplain?.(reportText.trim());
                  setReportText('');
                }}
                className="rounded-md bg-red-600 hover:bg-red-500 px-2 py-1 text-white cursor-pointer"
                aria-label="Enviar explicação"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
            {dialog.nearbySuspects && dialog.nearbySuspects.length > 0 && (
              <div className="space-y-1">
                <div className="text-[9px] font-bold uppercase tracking-wider text-amber-200">
                  Acusar alguém para prender:
                </div>
                <div className="max-h-24 overflow-y-auto space-y-1">
                  {dialog.nearbySuspects.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onPoliceAccuse?.(s.id)}
                      className="w-full rounded-md border border-rose-400/50 bg-rose-950/60 hover:bg-rose-800/70 px-2 py-1 flex items-center justify-between text-[10px] font-bold text-rose-100 cursor-pointer"
                    >
                      <span className="truncate">
                        {s.name} ({s.dist}m)
                      </span>
                      <span className="flex items-center gap-0.5 text-[9px] text-amber-200 shrink-0 ml-1">
                        <UserX className="w-3 h-3" /> Prender
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Ready-made replies */}
        <div>
          <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-1">
            Respostas Rápidas
          </div>
          <div className="flex flex-col gap-1">
            {dialog.replyOptions.map((rep) => (
              <button
                key={rep.id}
                type="button"
                onClick={() => onReply(dialog.npcId, rep.id)}
                className={`w-full text-left rounded-md border px-2.5 py-1.5 text-[11px] font-medium leading-tight active:scale-[0.99] transition-all cursor-pointer ${getReplyClasses(
                  rep.tone
                )}`}
              >
                › “{rep.label}”
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
