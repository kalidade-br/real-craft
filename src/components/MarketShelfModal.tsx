import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Store,
  X,
} from 'lucide-react';
import { formatBRL, type MarketCartItem } from '../game/economyTypes';
import {
  MARKET_CATEGORIES,
  MARKET_PRODUCTS,
  type ProductCategory,
} from '../game/marketCatalog';
import { getProductImageDataUrl } from '../game/productImageRenderer';
import { computeCartTotal } from '../game/realLifeStore';
import { soundManager } from '../game/sound';

const ITEMS_PER_PAGE = 30;

interface MarketShelfModalProps {
  initialCategory?: ProductCategory | 'Todos';
  shelfTitle?: string;
  cart: MarketCartItem[];
  onClose: () => void;
  onChangeQty: (productId: string, delta: number) => void;
  onOpenCart: () => void;
}

export function MarketShelfModal({
  initialCategory = 'Todos',
  shelfTitle = 'Gôndola do Supermercado Horizonte',
  cart,
  onClose,
  onChangeQty,
  onOpenCart,
}: MarketShelfModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'Todos'>(
    initialCategory
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const qtyById = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) map.set(item.productId, item.qty);
    return map;
  }, [cart]);

  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart]);
  const cartTotal = useMemo(() => computeCartTotal(cart), [cart]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    return MARKET_PRODUCTS.filter((p) => {
      if (selectedCategory !== 'Todos' && p.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${p.name} ${p.brand} ${p.category} ${p.weight}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return hay.includes(q);
    });
  }, [selectedCategory, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageProducts = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, safePage]);

  const handleCategoryChange = (cat: ProductCategory | 'Todos') => {
    soundManager.playSelect();
    setSelectedCategory(cat);
    setPage(1);
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
    >
      <div className="w-full max-w-6xl h-[92vh] rounded-2xl bg-slate-900 border border-slate-700/90 shadow-2xl overflow-hidden text-white flex flex-col">
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3 bg-gradient-to-r from-[#1e3a8a] via-[#172554] to-[#0f172a] border-b border-yellow-400/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-yellow-400 text-slate-950 flex items-center justify-center shrink-0 shadow">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black text-yellow-300 truncate">
                  {shelfTitle}
                </h2>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold text-slate-200 whitespace-nowrap">
                  {MARKET_PRODUCTS.length.toLocaleString('pt-BR')} produtos
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                Escolha os produtos pela imagem e adicione ao seu carrinho
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundManager.playRemoteClick();
                onOpenCart();
              }}
              className="h-9 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Carrinho</span>
              <span className="px-1.5 py-0.5 rounded-full bg-slate-950/20 font-mono-tabular text-[11px]">
                {cartCount}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar prateleira"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Category Shelf Tabs */}
        <div className="shrink-0 px-3 sm:px-5 pt-3 pb-2 bg-slate-950/55 border-b border-slate-800 flex flex-col gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar produto, marca ou peso (ex: arroz, coca, queijo, sabão...)"
                className="w-full h-9 pl-9 pr-8 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-yellow-400/70"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPage(1);
                  }}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 text-[11px] text-slate-300 shrink-0">
              <span className="font-semibold">
                {filteredProducts.length.toLocaleString('pt-BR')} encontrados
              </span>
              <span className="text-slate-600">•</span>
              <span className="font-mono-tabular text-yellow-300 font-bold">
                Pág. {safePage}/{totalPages}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => handleCategoryChange('Todos')}
              className={`h-8 px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'Todos'
                  ? 'bg-yellow-400 text-slate-950 shadow'
                  : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700 border border-slate-700/70'
              }`}
            >
              Todos ({MARKET_PRODUCTS.length})
            </button>
            {MARKET_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`h-8 px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-yellow-400 text-slate-950 shadow'
                    : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700 border border-slate-700/70'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Product Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 bg-gradient-to-b from-slate-900 to-slate-950">
          {pageProducts.length === 0 ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center text-slate-400 gap-2">
              <Store className="w-10 h-10 opacity-40" />
              <div className="text-sm font-bold text-slate-300">Nenhum produto encontrado</div>
              <div className="text-xs">Tente outro nome, marca ou selecione &ldquo;Todos&rdquo;.</div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
              {pageProducts.map((prod) => {
                const qty = qtyById.get(prod.id) || 0;
                const imgUrl = getProductImageDataUrl(prod);
                return (
                  <div
                    key={prod.id}
                    className={`group rounded-xl overflow-hidden flex flex-col transition-all border ${
                      qty > 0
                        ? 'bg-slate-800/95 border-emerald-400/70 shadow-lg shadow-emerald-950/50'
                        : 'bg-slate-800/70 border-slate-700/70 hover:border-yellow-400/60 hover:bg-slate-800'
                    }`}
                  >
                    {/* Image Stage */}
                    <div className="relative aspect-square bg-slate-100 p-2 flex items-center justify-center overflow-hidden">
                      <img
                        src={imgUrl}
                        alt={prod.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-150 select-none"
                      />
                      {prod.badgeText && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/85 text-yellow-300 text-[9px] font-black tracking-wide uppercase">
                          {prod.badgeText}
                        </span>
                      )}
                      {qty > 0 && (
                        <span className="absolute top-1.5 right-1.5 min-w-[22px] h-[22px] px-1.5 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-black flex items-center justify-center shadow">
                          {qty}
                        </span>
                      )}
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[9px] font-bold">
                        {prod.weight}
                      </span>
                    </div>

                    {/* Product Info */}
                    <div className="p-2 flex-1 flex flex-col justify-between gap-1.5">
                      <div>
                        <div className="text-[9px] font-black uppercase tracking-wider text-sky-300 truncate">
                          {prod.brand}
                        </div>
                        <div className="text-[11px] font-bold text-white leading-snug line-clamp-2 min-h-[30px]">
                          {prod.name}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="text-sm font-black text-yellow-300 tabular-nums leading-none">
                          {formatBRL(prod.price)}
                        </div>

                        {qty > 0 ? (
                          <div className="grid grid-cols-3 h-8 rounded-lg overflow-hidden border border-emerald-400/50 bg-slate-900">
                            <button
                              type="button"
                              onClick={() => onChangeQty(prod.id, -1)}
                              aria-label={`Remover 1 ${prod.name}`}
                              className="flex items-center justify-center hover:bg-slate-700 text-white transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="flex items-center justify-center text-xs font-black text-emerald-300 tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onChangeQty(prod.id, 1)}
                              aria-label={`Adicionar mais 1 ${prod.name}`}
                              className="flex items-center justify-center hover:bg-slate-700 text-white transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onChangeQty(prod.id, 1)}
                            className="h-8 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 text-xs font-black flex items-center justify-center gap-1 transition-all cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Pegar
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer: Pagination + Cart Total */}
        <div className="shrink-0 px-3 sm:px-5 py-2.5 bg-slate-950/90 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => {
                soundManager.playSelect();
                setPage((p) => Math.max(1, p - 1));
              }}
              className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Anterior</span>
            </button>
            <span className="px-2 text-xs font-mono-tabular font-bold text-slate-200">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => {
                soundManager.playSelect();
                setPage((p) => Math.min(totalPages, p + 1));
              }}
              className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <span className="hidden sm:inline">Próxima</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <div className="text-right leading-tight">
              <div className="text-[10px] text-slate-400">
                {cartCount} {cartCount === 1 ? 'item' : 'itens'} no carrinho
              </div>
              <div className="text-sm font-black text-emerald-400 tabular-nums">
                {formatBRL(cartTotal)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundManager.playRemoteClick();
                onOpenCart();
              }}
              className="h-9 px-3.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              Ver Carrinho
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
