import { useEffect, useMemo, useState } from 'react';
import { Armchair, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import {
  FURNITURE_CATALOG,
  FurnitureCategory,
  FurnitureDefinition,
} from '../game/furniture';
import { soundManager } from '../game/sound';

const FURNITURE_CATEGORIES: FurnitureCategory[] = [
  'Todos',
  'TV & Painéis',
  'Sala & Sofás',
  'Cozinha & Banho',
  'Quartos',
  'Mesas & Cadeiras',
  'Decoração & Lazer',
];

const ITEMS_PER_PAGE = 10;

interface FurnitureCatalogModalProps {
  activeFurnitureId: string | null;
  previews: Record<string, string>;
  sizes: Record<string, [number, number, number]>;
  onSelectFurniture: (item: FurnitureDefinition) => void;
  onClearFurniture: () => void;
  onClose: () => void;
}

export function FurnitureCatalogModal({
  activeFurnitureId,
  previews,
  sizes,
  onSelectFurniture,
  onClearFurniture,
  onClose,
}: FurnitureCatalogModalProps) {
  const [category, setCategory] = useState<FurnitureCategory>('Todos');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FURNITURE_CATALOG.filter((item) => {
      if (category !== 'Todos' && item.category !== category) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [category, query]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));

  useEffect(() => {
    setPage(1);
  }, [category, query]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredItems.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredItems, safePage]);

  // Smart compact page buttons (max 7 pills shown)
  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const nums: (number | 'ellipsis')[] = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) nums.push('ellipsis');
    for (let i = start; i <= end; i++) nums.push(i);
    if (end < totalPages - 1) nums.push('ellipsis');
    nums.push(totalPages);
    return nums;
  }, [safePage, totalPages]);

  return (
    <div
      onClickCapture={(e) => soundManager.playUiClickFromTarget(e.target)}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4"
    >
      <div className="w-full max-w-3xl bg-slate-900/95 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
              <Armchair className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">
                Móveis & Decoração 3D
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 truncate">
                {FURNITURE_CATALOG.length} peças prontas · Página {safePage} de {totalPages}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeFurnitureId && (
              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onClearFurniture();
                }}
                className="min-h-[40px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Voltar aos Blocos
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar catálogo de móveis"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search & Categories */}
        <div className="px-5 pt-3 pb-2 flex flex-col gap-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar TV, cama, sofá, pia, cortina, wifi, prateleira..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950/75 border border-white/15 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />
          </div>

          <div className="overflow-x-auto">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-950/70 rounded-lg border border-white/10">
              {FURNITURE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    setCategory(cat);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    category === cat
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Paginated Furniture Grid (2 rows × 5 columns on desktop) */}
        <div className="px-5 py-3 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 overflow-y-auto flex-1 content-start">
          {pageItems.map((item) => {
            const isSelected = item.id === activeFurnitureId;
            const preview = previews[item.id];
            const dims = sizes[item.id];

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onSelectFurniture(item);
                }}
                className={`flex flex-col items-center gap-2 p-2.5 rounded-xl border transition-colors text-center ${
                  isSelected
                    ? 'bg-amber-400/20 border-amber-400 text-white shadow-lg'
                    : 'bg-slate-800/60 border-white/10 text-slate-200 hover:bg-slate-800 hover:border-white/25'
                }`}
              >
                <div className="w-20 h-20 flex items-center justify-center rounded-lg bg-gradient-to-b from-slate-700/70 to-slate-950/90 border border-white/10 overflow-hidden shrink-0">
                  {preview ? (
                    <img
                      src={preview}
                      alt={item.name}
                      className="w-[74px] h-[74px] object-contain pointer-events-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
                    />
                  ) : (
                    <div
                      className="w-9 h-9 rounded-md opacity-80"
                      style={{ backgroundColor: item.accentColor }}
                    />
                  )}
                </div>

                <span className="text-[11px] font-semibold leading-tight line-clamp-2 text-white min-h-[28px] flex items-center justify-center">
                  {item.name}
                </span>

                {dims && (
                  <span className="font-mono-tabular text-[10px] text-slate-400 leading-none">
                    {dims[0].toFixed(1)}×{dims[1].toFixed(1)}×{dims[2].toFixed(1)}m
                  </span>
                )}
              </button>
            );
          })}

          {pageItems.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-slate-400">
              Nenhum móvel encontrado para "{query}".
            </div>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3 border-t border-white/10 bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-400 font-mono-tabular hidden sm:inline">
            {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'itens'} · Pág. {safePage}/{totalPages}
          </span>

          <div className="flex items-center justify-center sm:justify-end gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => {
                soundManager.playSelect();
                setPage((p) => Math.max(1, p - 1));
              }}
              aria-label="Página anterior"
              className="min-h-[36px] px-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none border border-white/15 text-xs font-medium text-slate-100 flex items-center gap-1 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Anterior</span>
            </button>

            <div className="flex items-center gap-1">
              {visiblePageNumbers.map((num, idx) =>
                num === 'ellipsis' ? (
                  <span key={`e-${idx}`} className="px-1 text-xs text-slate-500">
                    …
                  </span>
                ) : (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      soundManager.playSelect();
                      setPage(num);
                    }}
                    className={`min-w-[32px] h-[32px] px-1.5 rounded-lg text-xs font-semibold font-mono-tabular transition-colors border ${
                      num === safePage
                        ? 'bg-amber-400 border-amber-300 text-slate-950'
                        : 'bg-slate-800/70 border-white/10 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    {num}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => {
                soundManager.playSelect();
                setPage((p) => Math.min(totalPages, p + 1));
              }}
              aria-label="Próxima página"
              className="min-h-[36px] px-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none border border-white/15 text-xs font-medium text-slate-100 flex items-center gap-1 transition-colors"
            >
              <span className="hidden sm:inline">Próxima</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
