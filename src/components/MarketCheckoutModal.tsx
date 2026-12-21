import { useMemo, useState } from 'react';
import {
  Minus,
  Plus,
  QrCode,
  ShoppingCart,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  BANK_BY_ID,
  type BankAccountState,
  buildPixBrCode,
  formatBRL,
  type MarketCartItem,
} from '../game/economyTypes';
import { PRODUCT_BY_ID } from '../game/marketCatalog';
import { getProductImageDataUrl } from '../game/productImageRenderer';
import { computeCartTotal } from '../game/realLifeStore';
import { soundManager } from '../game/sound';
import { PixQrCanvas } from './PixQrCanvas';

interface MarketCheckoutModalProps {
  mode: 'cart' | 'checkout';
  cashierName: string;
  cart: MarketCartItem[];
  account: BankAccountState;
  onClose: () => void;
  onChangeQty: (productId: string, delta: number) => void;
  onClearCart: () => void;
  onPayWithCash: (cashierName: string) => { ok: boolean; error?: string };
  onStartPixQrScan: (opts: { cashierName: string; amount: number; brCode: string }) => void;
  onBrowseShelves?: () => void;
}

export function MarketCheckoutModal({
  mode,
  cashierName,
  cart,
  account,
  onClose,
  onChangeQty,
  onClearCart,
  onPayWithCash,
  onStartPixQrScan,
  onBrowseShelves,
}: MarketCheckoutModalProps) {
  const [step, setStep] = useState<'review' | 'pix_qr'>('review');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const total = useMemo(() => computeCartTotal(cart), [cart]);
  const itemCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart]);

  const brCode = useMemo(
    () =>
      buildPixBrCode({
        merchantName: 'SUPERMERCADO HORIZONTE',
        merchantCity: 'NOVA SERRA',
        pixKey: 'caixa@horizonte.pix',
        amount: total,
        txId: `MKT${Date.now().toString().slice(-8)}`,
      }),
    [total]
  );

  const handleCash = () => {
    const res = onPayWithCash(cashierName);
    if (!res.ok) {
      soundManager.playRemoteBack();
      setErrorMsg(res.error || 'Dinheiro em espécie insuficiente!');
      return;
    }
    soundManager.playRemoteOk();
    onClose();
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden text-white max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 bg-gradient-to-r from-[#1e3a8a] to-[#0f172a] border-b border-yellow-400/40 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-yellow-400 text-slate-950 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-yellow-300">
                {mode === 'checkout' ? `Caixa • Atendente ${cashierName}` : 'Carrinho de Compras'}
              </h2>
              <p className="text-[11px] text-slate-300">
                Supermercado Horizonte • {itemCount} {itemCount === 1 ? 'item' : 'itens'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {cart.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm flex flex-col items-center gap-3">
              <span>
                Seu carrinho está vazio! Explore as prateleiras do <b>Supermercado Horizonte</b> e escolha os produtos pela imagem.
              </span>
              {onBrowseShelves && (
                <button
                  type="button"
                  onClick={onBrowseShelves}
                  className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-black shadow cursor-pointer"
                >
                  Abrir Prateleiras
                </button>
              )}
            </div>
          ) : step === 'pix_qr' ? (
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              <div className="text-xs font-bold text-teal-300 uppercase tracking-wider">
                {cashierName}: &ldquo;Escaneie o QR Code com o seu celular!&rdquo;
              </div>
              <div className="p-3 rounded-2xl bg-white shadow-xl">
                <PixQrCanvas value={brCode} size={200} />
              </div>
              <div className="text-2xl font-black text-emerald-400 tabular-nums">{formatBRL(total)}</div>
              <div className="text-[11px] text-slate-400">
                Saldo no seu {BANK_BY_ID[account.bankId].name}: <b>{formatBRL(account.bankBalance)}</b>
              </div>
              <div className="flex gap-2 w-full mt-1">
                <button
                  type="button"
                  onClick={() => setStep('review')}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 border border-slate-600 text-xs font-bold"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartPixQrScan({ cashierName, amount: total, brCode });
                    onClose();
                  }}
                  className="flex-[1.7] py-2.5 rounded-xl bg-[#32bcad] hover:bg-[#28a698] text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg"
                >
                  <Smartphone className="w-4 h-4" /> Escanear com iPhone (PIX)
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                {cart.map((item) => {
                  const prod = PRODUCT_BY_ID[item.productId];
                  if (!prod) return null;
                  return (
                    <div
                      key={item.productId}
                      className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={getProductImageDataUrl(prod)}
                          alt={prod.name}
                          className="w-11 h-11 rounded-lg bg-slate-100 p-0.5 object-contain shrink-0 border border-white/20"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{prod.name}</div>
                          <div className="text-[11px] text-yellow-300 font-semibold">
                            {formatBRL(prod.price)} un.
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onChangeQty(item.productId, -1)}
                          className="w-7 h-7 rounded-lg bg-slate-700 hover:bg-slate-600 flex items-center justify-center"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-black tabular-nums">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => onChangeQty(item.productId, 1)}
                          className="w-7 h-7 rounded-lg bg-slate-700 hover:bg-slate-600 flex items-center justify-center"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-red-500/20 border border-red-400/40 text-red-200 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}

              <div className="pt-2 border-t border-slate-700 flex items-end justify-between">
                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Esvaziar
                </button>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Total da compra</div>
                  <div className="text-2xl font-black text-emerald-400 tabular-nums">{formatBRL(total)}</div>
                </div>
              </div>

              {mode === 'checkout' ? (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playRemoteClick();
                      setErrorMsg(null);
                      setStep('pix_qr');
                    }}
                    className="py-3 rounded-xl bg-[#32bcad] hover:bg-[#2aa598] text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg"
                  >
                    <QrCode className="w-4 h-4" /> Pagar c/ PIX QR
                  </button>
                  <button
                    type="button"
                    onClick={handleCash}
                    className="py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg"
                  >
                    <Wallet className="w-4 h-4" /> Espécie ({formatBRL(account.cashBalance)})
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {onBrowseShelves && (
                    <button
                      type="button"
                      onClick={onBrowseShelves}
                      className="w-full py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-black shadow cursor-pointer"
                    >
                      Explorar mais produtos nas prateleiras
                    </button>
                  )}
                  <div className="text-[11px] text-center text-slate-300 bg-blue-950/50 border border-blue-400/30 rounded-xl p-2.5">
                    Vá até um dos 3 caixas (<b>Carla</b>, <b>Marcos</b> ou <b>Bia</b>) e aperte <b>[E]</b> para escanear o QR Code PIX ou pagar em espécie!
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
