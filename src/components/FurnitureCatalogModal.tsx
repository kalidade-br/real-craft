import { useMemo, useState } from 'react';
import { Armchair, Search, X } from 'lucide-react';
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

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4"
    >
      <div className="w-full max-w-3xl bg-slate-900/95 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
              <Armchair className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">
                Móveis & Decoração 3D
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 truncate">
                Acervo separado dos blocos · {FURNITURE_CATALOG.length} peças prontas para posicionar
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
        <div className="px-5 pt-3.5 pb-2 flex flex-col gap-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar TV smart, painel, rack, sofá, cama, soundbar..."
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

        {/* Furniture Grid */}
        <div className="px-5 py-3 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 overflow-y-auto flex-1">
          {filteredItems.map((item) => {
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
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-colors text-center ${
                  isSelected
                    ? 'bg-amber-400/20 border-amber-400 text-white shadow-lg'
                    : 'bg-slate-800/60 border-white/10 text-slate-200 hover:bg-slate-800 hover:border-white/25'
                }`}
              >
                <div className="w-16 h-16 flex items-center justify-center rounded-lg bg-slate-950/55 border border-white/5 overflow-hidden shrink-0">
                  {preview ? (
                    <img
                      src={preview}
                      alt={item.name}
                      className="w-14 h-14 object-contain pointer-events-none"
                    />
                  ) : (
                    <div
                      className="w-8 h-8 rounded-md opacity-80"
                      style={{ backgroundColor: item.accentColor }}
                    />
                  )}
                </div>

                <span className="text-[11px] font-semibold leading-tight line-clamp-2 text-white">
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

          {filteredItems.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-slate-400">
              Nenhum móvel encontrado para "{query}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
