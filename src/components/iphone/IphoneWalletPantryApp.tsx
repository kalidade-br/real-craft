import { useState } from 'react';
import { Package, Receipt, ShoppingBag } from 'lucide-react';
import { formatBRL, type MarketOrderReceipt, type PantryItem } from '../../game/economyTypes';
import { PRODUCT_BY_ID } from '../../game/marketCatalog';
import { soundManager } from '../../game/sound';

interface IphoneWalletPantryAppProps {
  pantry: PantryItem[];
  orders: MarketOrderReceipt[];
  onConsumeItem: (productId: string) => void;
}

export function IphoneWalletPantryApp({
  pantry,
  orders,
  onConsumeItem,
}: IphoneWalletPantryAppProps) {
  const [tab, setTab] = useState<'pantry' | 'receipts'>('pantry');

  return (
    <div className="flex flex-col h-full w-full bg-[#0f172a] text-white">
      <div className="shrink-0 px-3 pt-2.5 pb-2 bg-gradient-to-r from-blue-900 to-indigo-900 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <ShoppingBag className="w-4 h-4 text-yellow-300" />
          <span className="text-[12px] font-black">Minhas Compras</span>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setTab('pantry')}
            className={`px-2 py-0.5 rounded-full text-[8.5px] font-bold ${tab === 'pantry' ? 'bg-yellow-400 text-slate-950' : 'bg-white/15'}`}
          >
            Despensa
          </button>
          <button
            type="button"
            onClick={() => setTab('receipts')}
            className={`px-2 py-0.5 rounded-full text-[8.5px] font-bold ${tab === 'receipts' ? 'bg-yellow-400 text-slate-950' : 'bg-white/15'}`}
          >
            Notas
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-2">
        {tab === 'pantry' && (
          <>
            {pantry.length === 0 ? (
              <div className="py-8 text-center text-[10px] text-slate-400 flex flex-col items-center gap-2">
                <Package className="w-8 h-8 opacity-50" />
                <span>Sua despensa está vazia! Vá ao <b>Supermercado Andreazza</b>, encha o carrinho e pague no caixa.</span>
              </div>
            ) : (
              pantry.map((item) => {
                const prod = PRODUCT_BY_ID[item.productId];
                if (!prod) return null;
                return (
                  <div
                    key={item.productId}
                    className="p-2 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[8px] font-black shrink-0 border border-white/20"
                        style={{ background: prod.bgColor, color: prod.textColor }}
                      >
                        {prod.brand.slice(0, 3)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold truncate">{prod.name}</div>
                        <div className="text-[8.5px] text-slate-400">
                          {prod.weight} • x{item.qty} na mochila
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playRemoteOk();
                        onConsumeItem(item.productId);
                      }}
                      className="px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[8.5px] font-black shrink-0"
                    >
                      Usar
                    </button>
                  </div>
                );
              })
            )}
          </>
        )}

        {tab === 'receipts' && (
          <>
            {orders.length === 0 ? (
              <div className="py-8 text-center text-[10px] text-slate-400 flex flex-col items-center gap-2">
                <Receipt className="w-8 h-8 opacity-50" />
                <span>Nenhuma Nota Fiscal emitida ainda.</span>
              </div>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="p-2.5 rounded-xl bg-amber-50 text-slate-900 font-mono text-[8.5px] border border-amber-300 shadow">
                  <div className="font-black text-center border-b border-dashed border-slate-400 pb-1">
                    SUPERMERCADO ANDREAZZA • NFC-e
                  </div>
                  <div className="flex justify-between mt-1">
                    <span>Caixa: {ord.cashierName}</span>
                    <span>{ord.paymentMethod === 'pix' ? 'PIX QR' : 'ESPÉCIE'}</span>
                  </div>
                  <div className="border-t border-b border-dashed border-slate-400 my-1 py-1 flex flex-col gap-0.5">
                    {ord.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span className="truncate pr-1">{it.qty}x {it.name}</span>
                        <span>{formatBRL(it.unitPrice * it.qty)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between font-black text-[10px]">
                    <span>TOTAL</span>
                    <span>{formatBRL(ord.total)}</span>
                  </div>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}
