import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Landmark,
  Wallet,
  X,
} from 'lucide-react';
import {
  BANK_BY_ID,
  type BankAccountState,
  type BankId,
  BRAZILIAN_BANKS,
  formatBRL,
  normalizeNick,
} from '../game/economyTypes';
import type { RemotePlayerState } from '../game/multiplayerTypes';
import { soundManager } from '../game/sound';

interface BankTerminalModalProps {
  bankLabel: string;
  account: BankAccountState;
  remotePlayers: RemotePlayerState[];
  onClose: () => void;
  onDeposit: (opts: { amount: number; targetNick: string; targetBank: BankId }) => Promise<{ ok: boolean; error?: string; isSelf?: boolean }>;
  onWithdraw: (amount: number) => Promise<{ ok: boolean; error?: string }>;
}

export function BankTerminalModal({
  bankLabel,
  account,
  remotePlayers,
  onClose,
  onDeposit,
  onWithdraw,
}: BankTerminalModalProps) {
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [targetNick, setTargetNick] = useState(account.nick);
  const [targetBank, setTargetBank] = useState<BankId>(account.bankId);
  const [amountStr, setAmountStr] = useState('250');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedBank = BANK_BY_ID[targetBank];

  const handleConfirm = async () => {
    const val = parseFloat(amountStr.replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0) {
      setFeedback({ ok: false, text: 'Informe um valor maior que zero.' });
      return;
    }
    setBusy(true);
    if (mode === 'deposit') {
      const cleanNick = normalizeNick(targetNick || account.nick);
      const res = await onDeposit({ amount: val, targetNick: cleanNick, targetBank });
      setBusy(false);
      if (!res.ok) {
        soundManager.playRemoteBack();
        setFeedback({ ok: false, text: res.error || 'Erro ao depositar.' });
        return;
      }
      soundManager.playRemoteOk();
      setFeedback({
        ok: true,
        text: res.isSelf
          ? `Depósito de ${formatBRL(val)} confirmado no seu ${selectedBank.name}! Verifique no app PIX do iPhone.`
          : `Depósito de ${formatBRL(val)} enviado para @${cleanNick} (${selectedBank.name})!`,
      });
    } else {
      const res = await onWithdraw(val);
      setBusy(false);
      if (!res.ok) {
        soundManager.playRemoteBack();
        setFeedback({ ok: false, text: res.error || 'Erro ao sacar.' });
        return;
      }
      soundManager.playRemoteOk();
      setFeedback({
        ok: true,
        text: `Saque de ${formatBRL(val)} entregue em espécie!`,
      });
    }
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden text-white">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0f2d6b] to-[#b91c1c] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Landmark className="w-5 h-5 text-yellow-300" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight">{bankLabel}</h2>
              <p className="text-xs text-white/80">Caixa Eletrônico • Depósito em espécie & Saque</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {/* Balances */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/35">
              <div className="text-[11px] uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                <Wallet className="w-3.5 h-3.5" /> Em espécie (mão)
              </div>
              <div className="text-xl font-black tabular-nums mt-0.5">{formatBRL(account.cashBalance)}</div>
            </div>
            <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-400/35">
              <div className="text-[11px] uppercase tracking-wider text-indigo-300 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> Conta ({BANK_BY_ID[account.bankId].shortName})
              </div>
              <div className="text-xl font-black tabular-nums mt-0.5">{formatBRL(account.bankBalance)}</div>
            </div>
          </div>

          {/* Mode tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('deposit');
                setFeedback(null);
              }}
              className={`py-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition ${
                mode === 'deposit' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" /> Depositar espécie
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('withdraw');
                setFeedback(null);
              }}
              className={`py-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition ${
                mode === 'withdraw' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" /> Sacar espécie
            </button>
          </div>

          {mode === 'deposit' && (
            <>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Conta de destino (seu @nick ou de um amigo)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={targetNick}
                    onChange={(e) => setTargetNick(e.target.value)}
                    placeholder="ex: jogador"
                    className="flex-1 h-10 rounded-xl bg-slate-800 border border-slate-600 px-3 text-sm text-white outline-none focus:border-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={() => setTargetNick(account.nick)}
                    className="px-3 h-10 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-bold whitespace-nowrap"
                  >
                    Minha conta
                  </button>
                </div>
                {remotePlayers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {remotePlayers.map((p) => (
                      <button
                        key={p.playerId}
                        type="button"
                        onClick={() => setTargetNick(p.username)}
                        className="px-2.5 py-1 rounded-full bg-slate-800 border border-slate-600 text-[11px] font-semibold hover:border-emerald-400"
                      >
                        @{p.username}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-1.5">Banco de destino</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {BRAZILIAN_BANKS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setTargetBank(b.id)}
                      className={`py-2 px-1 rounded-xl text-[10.5px] font-black border-2 transition ${
                        targetBank === b.id ? 'border-white scale-[1.03]' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                      style={{ background: b.primary, color: b.textOnPrimary }}
                    >
                      {b.shortName}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Amount picker */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Valor do {mode === 'deposit' ? 'depósito' : 'saque'} (R$)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full h-12 rounded-xl bg-slate-800 border border-slate-600 px-3.5 text-xl font-black text-white outline-none focus:border-emerald-400 tabular-nums"
            />
            <div className="grid grid-cols-5 gap-1.5 mt-2">
              {[50, 100, 250, 500, 1000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountStr(String(val))}
                  className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold"
                >
                  R$ {val}
                </button>
              ))}
            </div>
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold flex items-start gap-2 ${
                feedback.ok
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                  : 'bg-red-500/20 text-red-200 border border-red-400/40'
              }`}
            >
              {feedback.ok && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleConfirm}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shadow-lg transition disabled:opacity-50"
          >
            {mode === 'deposit'
              ? `Depositar ${formatBRL(parseFloat(amountStr) || 0)} no ${selectedBank.shortName}`
              : `Sacar ${formatBRL(parseFloat(amountStr) || 0)} em espécie`}
          </button>
        </div>
      </div>
    </div>
  );
}
