import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Camera,
  Check,
  Copy,
  Eye,
  EyeOff,
  Landmark,
  QrCode,
  Send,
  Wallet,
} from 'lucide-react';
import {
  BANK_BY_ID,
  type BankAccountState,
  type BankId,
  BRAZILIAN_BANKS,
  buildPixBrCode,
  formatBRL,
  normalizeNick,
  type PendingPixPayment,
  type PixTransactionRecord,
} from '../../game/economyTypes';
import type { RemotePlayerState } from '../../game/multiplayerTypes';
import { soundManager } from '../../game/sound';
import { PixQrCanvas } from '../PixQrCanvas';

type BankTab = 'home' | 'transfer' | 'scan' | 'receive' | 'banks' | 'history';

interface IphoneBankAppProps {
  account: BankAccountState;
  transactions: PixTransactionRecord[];
  remotePlayers: RemotePlayerState[];
  pendingPayment: PendingPixPayment | null;
  initialTab?: BankTab;
  onSwitchBank: (bankId: BankId) => void;
  onSendPix: (toNick: string, toBank: BankId, amount: number, desc: string) => Promise<{ ok: boolean; error?: string }>;
  onPayPendingPix: (bankId: BankId) => Promise<{ ok: boolean; error?: string }>;
  onDismissPending: () => void;
  onOpenAtmHint: () => void;
}

export function IphoneBankApp({
  account,
  transactions,
  remotePlayers,
  pendingPayment,
  initialTab,
  onSwitchBank,
  onSendPix,
  onPayPendingPix,
  onDismissPending,
  onOpenAtmHint,
}: IphoneBankAppProps) {
  const [tab, setTab] = useState<BankTab>(initialTab ?? (pendingPayment ? 'scan' : 'home'));
  const [hideBalance, setHideBalance] = useState(false);
  const [toNick, setToNick] = useState('');
  const [toBank, setToBank] = useState<BankId>('nubank');
  const [amountStr, setAmountStr] = useState('');
  const [desc, setDesc] = useState('');
  const [receiveAmount, setReceiveAmount] = useState('50');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const bank = BANK_BY_ID[account.bankId] ?? BRAZILIAN_BANKS[0];

  const myBrCode = useMemo(
    () =>
      buildPixBrCode({
        merchantName: account.displayName,
        pixKey: account.pixKey,
        amount: parseFloat(receiveAmount.replace(',', '.')) || 0,
        txId: `PX${account.nick}`,
      }),
    [account.displayName, account.pixKey, account.nick, receiveAmount]
  );

  const handleCopy = (val: string) => {
    void navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(true);
    soundManager.playRemoteClick();
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleTransferSubmit = async () => {
    const cleanAmount = parseFloat(amountStr.replace(',', '.'));
    if (!toNick.trim()) {
      setStatusMsg({ ok: false, text: 'Digite o @nick do amigo.' });
      return;
    }
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      setStatusMsg({ ok: false, text: 'Informe um valor válido.' });
      return;
    }
    setBusy(true);
    const res = await onSendPix(normalizeNick(toNick), toBank, cleanAmount, desc || 'Transferência PIX');
    setBusy(false);
    if (!res.ok) {
      soundManager.playRemoteBack();
      setStatusMsg({ ok: false, text: res.error || 'Erro ao enviar PIX.' });
      return;
    }
    soundManager.playRemoteOk();
    setStatusMsg({
      ok: true,
      text: `PIX de ${formatBRL(cleanAmount)} enviado para @${normalizeNick(toNick)} (${BANK_BY_ID[toBank].shortName})!`,
    });
    setAmountStr('');
    setDesc('');
  };

  const handleConfirmPendingScan = async () => {
    if (!pendingPayment) return;
    setBusy(true);
    const res = await onPayPendingPix(account.bankId);
    setBusy(false);
    if (!res.ok) {
      soundManager.playRemoteBack();
      setStatusMsg({ ok: false, text: res.error || 'Saldo PIX insuficiente!' });
      return;
    }
    soundManager.playRemoteOk();
    setStatusMsg({
      ok: true,
      text: `Pago ${formatBRL(pendingPayment.amount)} para ${pendingPayment.merchantName}! ✅`,
    });
    setTab('home');
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#0a0c12] text-white overflow-hidden">
      {/* Bank Branded Header */}
      <div
        className="shrink-0 px-3 pt-2.5 pb-3 transition-colors"
        style={{ background: `linear-gradient(135deg, ${bank.primary}, ${bank.secondary})` }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center">
              <Landmark className="w-3.5 h-3.5" style={{ color: bank.textOnPrimary }} />
            </div>
            <div className="leading-tight" style={{ color: bank.textOnPrimary }}>
              <div className="text-[11px] font-black">{bank.name}</div>
              <div className="text-[8.5px] opacity-85">@{account.nick} • {account.source === 'firestore' ? 'Nuvem' : 'Ao vivo'}</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setHideBalance((v) => !v)}
              className="w-6 h-6 rounded-full bg-black/20 flex items-center justify-center"
              style={{ color: bank.textOnPrimary }}
            >
              {hideBalance ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => setTab('banks')}
              className="px-2 py-0.5 rounded-full bg-black/25 text-[8.5px] font-bold"
              style={{ color: bank.textOnPrimary }}
            >
              Trocar
            </button>
          </div>
        </div>

        {/* Account Balance */}
        <div className="mt-2.5 flex items-end justify-between" style={{ color: bank.textOnPrimary }}>
          <div>
            <div className="text-[8.5px] uppercase tracking-wider opacity-80">Saldo em conta (PIX)</div>
            <div className="text-[20px] font-black leading-tight tabular-nums">
              {hideBalance ? 'R$ •••••' : formatBRL(account.bankBalance)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[8px] uppercase opacity-80 flex items-center justify-end gap-0.5">
              <Wallet className="w-2.5 h-2.5" /> Espécie
            </div>
            <div className="text-[12px] font-bold tabular-nums">
              {hideBalance ? 'R$ •••' : formatBRL(account.cashBalance)}
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Toast */}
      {statusMsg && (
        <div
          className={`mx-2.5 mt-2 px-2.5 py-1.5 rounded-lg text-[9.5px] font-semibold flex items-center justify-between gap-2 ${
            statusMsg.ok ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30' : 'bg-red-500/20 text-red-300 border border-red-400/30'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-[10px] opacity-75">×</button>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2.5">
        {tab === 'home' && (
          <div className="flex flex-col gap-2.5">
            {/* Pending QR Checkout banner */}
            {pendingPayment && (
              <button
                type="button"
                onClick={() => setTab('scan')}
                className="w-full p-2.5 rounded-xl bg-teal-500/20 border border-teal-400/50 text-left animate-pulse"
              >
                <div className="text-[9.5px] font-bold text-teal-300 flex items-center gap-1">
                  <QrCode className="w-3.5 h-3.5" /> QR Code PIX pendente no Caixa!
                </div>
                <div className="text-[11px] font-black text-white mt-0.5">
                  {pendingPayment.merchantName} • {formatBRL(pendingPayment.amount)}
                </div>
                <div className="text-[8.5px] text-teal-200 mt-0.5">Toque para escanear e pagar agora</div>
              </button>
            )}

            {/* Quick zero-balance tip */}
            {account.bankBalance <= 0 && (
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[9.5px] text-amber-200 leading-snug">
                Seu saldo bancário começou zerado! Você tem <b>{formatBRL(account.cashBalance)} em espécie</b>. Vá até um <b>Banco 24h</b> (Praça Central ou Supermercado) e aperte <b>[E]</b> para depositar!
              </div>
            )}

            {/* PIX Action Grid */}
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'transfer' as BankTab, icon: Send, label: 'Transferir' },
                { id: 'scan' as BankTab, icon: Camera, label: 'Ler QR' },
                { id: 'receive' as BankTab, icon: QrCode, label: 'Cobrar' },
                { id: 'history' as BankTab, icon: ArrowUpRight, label: 'Extrato' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => {
                    soundManager.playRemoteClick();
                    setTab(btn.id);
                  }}
                  className="flex flex-col items-center gap-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10"
                >
                  <btn.icon className="w-4 h-4 text-teal-400" />
                  <span className="text-[8.5px] font-semibold">{btn.label}</span>
                </button>
              ))}
            </div>

            {/* PIX Key Pill */}
            <div className="p-2 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-[8px] uppercase text-slate-400">Sua chave PIX</div>
                <div className="text-[10px] font-mono font-bold truncate">{account.pixKey}</div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(account.pixKey)}
                className="px-2 py-1 rounded-lg bg-white/10 text-[8.5px] font-bold flex items-center gap-1 shrink-0"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>

            {/* Bank ATM hint button */}
            <button
              type="button"
              onClick={onOpenAtmHint}
              className="w-full py-2 px-2.5 rounded-xl bg-blue-600/20 border border-blue-400/30 text-blue-200 text-[9.5px] font-bold flex items-center justify-center gap-1.5"
            >
              <Building2 className="w-3.5 h-3.5" /> Depositar dinheiro no Banco 24h
            </button>

            {/* Recent statement preview */}
            <div>
              <div className="text-[9px] uppercase font-bold text-slate-400 mb-1.5">Últimas movimentações</div>
              {transactions.length === 0 ? (
                <div className="text-[9.5px] text-slate-500 text-center py-3 bg-white/[0.03] rounded-xl">
                  Nenhuma transação ainda.
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {transactions.slice(0, 4).map((tx) => {
                    const isOut = tx.fromNick === account.nick && tx.kind !== 'deposit';
                    const isDep = tx.kind === 'deposit' && tx.toNick === account.nick;
                    return (
                      <div key={tx.id} className="p-2 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                              isDep || !isOut ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {isDep || !isOut ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[9.5px] font-bold truncate">{tx.description}</div>
                            <div className="text-[8px] text-slate-400 truncate">
                              {tx.fromBank} → {tx.toBank}
                            </div>
                          </div>
                        </div>
                        <div className={`text-[10px] font-bold tabular-nums shrink-0 ${isDep || !isOut ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isDep || !isOut ? '+' : '-'}{formatBRL(tx.amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'transfer' && (
          <div className="flex flex-col gap-2">
            <div className="text-[11px] font-black">Transferir PIX entre Bancos</div>

            {remotePlayers.length > 0 && (
              <div>
                <div className="text-[8px] uppercase text-slate-400 mb-1">Amigos online</div>
                <div className="flex flex-wrap gap-1">
                  {remotePlayers.map((p) => (
                    <button
                      key={p.playerId}
                      type="button"
                      onClick={() => setToNick(p.username)}
                      className="px-2 py-0.5 rounded-full bg-teal-500/20 border border-teal-400/40 text-[9px] font-semibold text-teal-200"
                    >
                      @{p.username}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="flex flex-col gap-0.5">
              <span className="text-[8.5px] text-slate-400">Nick / Chave PIX de destino</span>
              <input
                type="text"
                value={toNick}
                onChange={(e) => setToNick(e.target.value)}
                placeholder="ex: maria, joao_123"
                className="w-full h-8 rounded-lg bg-white/10 border border-white/15 px-2.5 text-[11px] text-white outline-none focus:border-teal-400"
              />
            </label>

            <div>
              <div className="text-[8.5px] text-slate-400 mb-1">Banco de destino</div>
              <div className="grid grid-cols-3 gap-1">
                {BRAZILIAN_BANKS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setToBank(b.id)}
                    className={`py-1 px-1 rounded-lg text-[8.5px] font-bold border transition ${
                      toBank === b.id ? 'border-white scale-[1.02]' : 'border-white/10 opacity-70'
                    }`}
                    style={{ background: b.primary, color: b.textOnPrimary }}
                  >
                    {b.shortName}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-0.5">
              <span className="text-[8.5px] text-slate-400">Valor (R$)</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0,00"
                className="w-full h-8 rounded-lg bg-white/10 border border-white/15 px-2.5 text-[12px] font-bold text-white outline-none focus:border-teal-400"
              />
              <div className="flex gap-1 mt-1">
                {[10, 50, 100, 250].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAmountStr(String(v))}
                    className="flex-1 py-0.5 rounded bg-white/10 text-[8.5px] font-bold"
                  >
                    R${v}
                  </button>
                ))}
              </div>
            </label>

            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Mensagem opcional..."
              className="w-full h-7 rounded-lg bg-white/5 border border-white/10 px-2.5 text-[10px] text-white outline-none"
            />

            <button
              type="button"
              disabled={busy}
              onClick={handleTransferSubmit}
              className="w-full py-2.5 rounded-xl bg-[#32bcad] hover:bg-[#2aa598] text-slate-950 font-black text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> Enviar PIX agora
            </button>
          </div>
        )}

        {tab === 'scan' && (
          <div className="flex flex-col items-center gap-2.5">
            <div className="text-[11px] font-black self-start flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-teal-400" /> Scanner QR Code PIX
            </div>

            {pendingPayment ? (
              <div className="w-full flex flex-col items-center gap-2 p-2.5 rounded-2xl bg-slate-900 border border-teal-400/50 relative overflow-hidden">
                <div className="relative p-2 rounded-xl bg-white">
                  <PixQrCanvas value={pendingPayment.brCode} size={132} />
                  {/* Animated scanning laser line */}
                  <div className="absolute left-1 right-1 h-[2.5px] bg-teal-400 shadow-[0_0_12px_#2dd4bf] animate-bounce top-1/2" />
                </div>
                <div className="text-center">
                  <div className="text-[9px] font-bold text-teal-300 uppercase">QR Code lido com sucesso!</div>
                  <div className="text-[11.5px] font-black text-white mt-0.5">{pendingPayment.merchantName}</div>
                  {pendingPayment.cashierName && (
                    <div className="text-[8.5px] text-slate-400">Caixa: {pendingPayment.cashierName}</div>
                  )}
                  <div className="text-[18px] font-black text-emerald-400 mt-1 tabular-nums">
                    {formatBRL(pendingPayment.amount)}
                  </div>
                  <div className="text-[8.5px] text-slate-400">
                    Seu saldo {bank.shortName}: {formatBRL(account.bankBalance)}
                  </div>
                </div>
                <div className="flex gap-1.5 w-full mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onDismissPending();
                      setTab('home');
                    }}
                    className="flex-1 py-2 rounded-xl bg-white/10 text-[10px] font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleConfirmPendingScan}
                    className="flex-[1.5] py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10.5px] font-black"
                  >
                    Pagar PIX ✓
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full py-6 px-3 rounded-2xl border-2 border-dashed border-teal-400/50 bg-teal-950/20 flex flex-col items-center text-center gap-2">
                <Camera className="w-10 h-10 text-teal-400 animate-pulse" />
                <div className="text-[10.5px] font-bold">Aponte para o QR Code no Caixa</div>
                <div className="text-[9px] text-slate-400 leading-snug">
                  No <b>Supermercado Horizonte</b>, pegue seus produtos e fale com Carla, Marcos ou Bia no caixa para gerar o QR Code PIX!
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'receive' && (
          <div className="flex flex-col items-center gap-2">
            <div className="text-[11px] font-black self-start">Receber via PIX QR</div>
            <input
              type="number"
              value={receiveAmount}
              onChange={(e) => setReceiveAmount(e.target.value)}
              placeholder="Valor (0 = livre)"
              className="w-full h-8 rounded-lg bg-white/10 border border-white/15 px-2.5 text-[11px] text-white outline-none"
            />
            <PixQrCanvas value={myBrCode} size={156} accent={bank.primary} />
            <div className="text-[9.5px] font-mono text-slate-300 text-center break-all">{account.pixKey}</div>
            <button
              type="button"
              onClick={() => handleCopy(myBrCode)}
              className="w-full py-2 rounded-xl bg-[#32bcad] text-slate-950 text-[10.5px] font-black flex items-center justify-center gap-1"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copia e Cola copiado!' : 'Copiar código PIX'}
            </button>
          </div>
        )}

        {tab === 'banks' && (
          <div className="flex flex-col gap-2">
            <div className="text-[11px] font-black">Escolha seu Banco Digital</div>
            <div className="text-[8.5px] text-slate-400">
              Você pode transferir PIX instantâneo entre qualquer um destes bancos!
            </div>
            {BRAZILIAN_BANKS.map((b) => {
              const active = b.id === account.bankId;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    soundManager.playRemoteOk();
                    onSwitchBank(b.id);
                    setTab('home');
                  }}
                  className={`p-2.5 rounded-xl flex items-center justify-between text-left border transition ${
                    active ? 'border-white shadow-lg' : 'border-white/10 opacity-85 hover:opacity-100'
                  }`}
                  style={{ background: `linear-gradient(120deg, ${b.primary}, ${b.secondary})` }}
                >
                  <div style={{ color: b.textOnPrimary }}>
                    <div className="text-[11.5px] font-black">{b.name}</div>
                    <div className="text-[8.5px] opacity-85">Cód. {b.code} • {b.tagline}</div>
                  </div>
                  {active && (
                    <span className="px-2 py-0.5 rounded-full bg-black/30 text-[8.5px] font-black text-white">ATIVO</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {tab === 'history' && (
          <div className="flex flex-col gap-1.5">
            <div className="text-[11px] font-black mb-0.5">Extrato Completo</div>
            {transactions.length === 0 ? (
              <div className="text-[10px] text-slate-500 text-center py-6">Sem movimentações registradas.</div>
            ) : (
              transactions.map((tx) => {
                const isDep = tx.kind === 'deposit' && tx.toNick === account.nick;
                const isIn = isDep || (tx.toNick === account.nick && tx.kind === 'pix');
                return (
                  <div key={tx.id} className="p-2 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-bold truncate">{tx.description}</div>
                      <div className="text-[8px] text-slate-400">
                        @{tx.fromNick} ({tx.fromBank}) → @{tx.toNick} ({tx.toBank})
                      </div>
                      <div className="text-[7.5px] text-slate-500">
                        {new Date(tx.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <div className={`text-[10px] font-black tabular-nums shrink-0 ${isIn ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isIn ? '+' : '-'}{formatBRL(tx.amount)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Bottom Tab Bar */}
      <div className="shrink-0 h-11 bg-[#111520] border-t border-white/10 grid grid-cols-5 items-center px-1">
        {[
          { id: 'home' as BankTab, icon: Landmark, label: 'Início' },
          { id: 'transfer' as BankTab, icon: Send, label: 'PIX' },
          { id: 'scan' as BankTab, icon: Camera, label: 'QR' },
          { id: 'banks' as BankTab, icon: Building2, label: 'Bancos' },
          { id: 'history' as BankTab, icon: ArrowUpRight, label: 'Extrato' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              soundManager.playRemoteClick();
              setTab(t.id);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 ${tab === t.id ? 'text-teal-400' : 'text-slate-400'}`}
          >
            <t.icon className="w-3.5 h-3.5" />
            <span className="text-[7.5px] font-semibold">{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
