import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Flame,
  Hammer,
  Package,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BLOCKS, BlockId, BlockIdType, PLACEABLE_BLOCKS } from '../game/blocks';
import {
  ChestSlot,
  CRAFTING_RECIPES,
  CraftingRecipe,
  FUEL_BURN_SECONDS,
  FurnaceState,
  matchCraftingGrid,
  SMELTING_RECIPES,
} from '../game/interactions';
import { soundManager } from '../game/sound';

export type ActiveStation =
  | { type: 'chest'; key: string; bx: number; by: number; bz: number }
  | { type: 'furnace'; key: string; bx: number; by: number; bz: number }
  | { type: 'crafting'; key: string; bx: number; by: number; bz: number };

interface InteractiveBlockModalProps {
  station: ActiveStation;
  blockPreviews: Record<number, string>;
  hotbar: BlockIdType[];
  activeSlot: number;
  chestSlots: (ChestSlot | null)[];
  furnaceState: FurnaceState;
  onClose: () => void;
  onEquipToHotbar: (blockId: BlockIdType) => void;
  onUpdateChest: (slots: (ChestSlot | null)[]) => void;
  onUpdateFurnace: (state: FurnaceState) => void;
}

export function InteractiveBlockModal({
  station,
  blockPreviews,
  hotbar,
  activeSlot,
  chestSlots,
  furnaceState,
  onClose,
  onEquipToHotbar,
  onUpdateChest,
  onUpdateFurnace,
}: InteractiveBlockModalProps) {
  const activeBlockId = hotbar[activeSlot];
  const [craftGrid, setCraftGrid] = useState<BlockIdType[]>(() => Array(9).fill(BlockId.AIR));
  const [brushBlock, setBrushBlock] = useState<BlockIdType>(activeBlockId);
  const [craftedToast, setCraftedToast] = useState<string | null>(null);
  const [inputReady, setInputReady] = useState(false);

  // Prevent browser synthetic ghost-click from firing on a modal slot right after tapping a chest/furnace in 3D
  useEffect(() => {
    setInputReady(false);
    const t = window.setTimeout(() => setInputReady(true), 380);
    return () => window.clearTimeout(t);
  }, [station.key, station.type]);

  const matchedRecipe = useMemo(() => matchCraftingGrid(craftGrid), [craftGrid]);

  const showToast = (msg: string) => {
    setCraftedToast(msg);
    window.setTimeout(() => setCraftedToast((prev) => (prev === msg ? null : prev)), 1800);
  };

  // --- CHEST ACTIONS ---
  const handleStoreInChest = (blockId: BlockIdType, amount = 16) => {
    if (blockId === BlockId.AIR) return;
    const next = chestSlots.map((s) => (s ? { ...s } : null));
    // Try stacking onto existing slot first
    for (let i = 0; i < next.length; i++) {
      const slot = next[i];
      if (slot && slot.id === blockId && slot.count < 64) {
        slot.count = Math.min(64, slot.count + amount);
        soundManager.playSelect();
        onUpdateChest(next);
        return;
      }
    }
    // Find first empty slot
    const emptyIdx = next.findIndex((s) => s === null);
    if (emptyIdx !== -1) {
      next[emptyIdx] = { id: blockId, count: amount };
      soundManager.playSelect();
      onUpdateChest(next);
    }
  };

  const handleChestSlotClick = (idx: number) => {
    const slot = chestSlots[idx];
    if (!slot) {
      handleStoreAtSlot(idx, activeBlockId, 16);
      return;
    }
    // Equip item into hotbar & take 1 (or clear if count reaches 0)
    onEquipToHotbar(slot.id);
    soundManager.playSelect();
    showToast(`Equipado: ${BLOCKS[slot.id].name}`);
  };

  const handleStoreAtSlot = (idx: number, blockId: BlockIdType, amount = 16) => {
    if (blockId === BlockId.AIR) return;
    const next = chestSlots.map((s) => (s ? { ...s } : null));
    next[idx] = { id: blockId, count: amount };
    soundManager.playSelect();
    onUpdateChest(next);
  };

  const handleClearChestSlot = (e: React.MouseEvent, idx: number) => {
    e.stopPropagation();
    const next = chestSlots.map((s) => (s ? { ...s } : null));
    next[idx] = null;
    soundManager.playClick();
    onUpdateChest(next);
  };

  const handleSortChest = () => {
    const counts = new Map<BlockIdType, number>();
    for (const s of chestSlots) {
      if (s && s.count > 0) {
        counts.set(s.id, (counts.get(s.id) ?? 0) + s.count);
      }
    }
    const next: (ChestSlot | null)[] = Array(27).fill(null);
    let i = 0;
    for (const [id, total] of counts.entries()) {
      let rem = total;
      while (rem > 0 && i < 27) {
        const take = Math.min(64, rem);
        next[i++] = { id, count: take };
        rem -= take;
      }
    }
    soundManager.playSelect();
    onUpdateChest(next);
  };

  // --- FURNACE ACTIONS ---
  const handleLoadFurnaceInput = (blockId: BlockIdType, amount = 8) => {
    const next = { ...furnaceState };
    if (next.input === blockId) {
      next.inputCount = Math.min(64, next.inputCount + amount);
    } else {
      next.input = blockId;
      next.inputCount = amount;
      next.cookProgress = 0;
    }
    soundManager.playSelect();
    onUpdateFurnace(next);
  };

  const handleLoadFurnaceFuel = (blockId: BlockIdType, amount = 8) => {
    const next = { ...furnaceState };
    if (next.fuel === blockId) {
      next.fuelCount = Math.min(64, next.fuelCount + amount);
    } else {
      next.fuel = blockId;
      next.fuelCount = amount;
    }
    soundManager.playSelect();
    onUpdateFurnace(next);
  };

  const handleQuickSmeltRecipe = (inputId: BlockIdType) => {
    const next = { ...furnaceState };
    next.input = inputId;
    next.inputCount = Math.min(64, (next.input === inputId ? next.inputCount : 0) + 8);
    if (!next.fuel || next.fuelCount <= 0) {
      next.fuel = BlockId.LOG;
      next.fuelCount = 4;
    }
    soundManager.playSelect();
    onUpdateFurnace(next);
  };

  const handleCollectFurnaceOutput = () => {
    if (!furnaceState.output || furnaceState.outputCount <= 0) return;
    const outId = furnaceState.output;
    onEquipToHotbar(outId);
    soundManager.playCraft();
    showToast(`Coletado: ${furnaceState.outputCount}× ${BLOCKS[outId].name}`);
    onUpdateFurnace({
      ...furnaceState,
      output: null,
      outputCount: 0,
    });
  };

  // --- CRAFTING ACTIONS ---
  const handleCraftCellClick = (idx: number) => {
    setCraftGrid((prev) => {
      const next = [...prev];
      next[idx] = next[idx] === brushBlock ? BlockId.AIR : brushBlock;
      return next;
    });
    soundManager.playSelect();
  };

  const handleLoadCraftingRecipe = (recipe: CraftingRecipe) => {
    setCraftGrid([...recipe.pattern]);
    soundManager.playSelect();
  };

  const handleExecuteCraft = () => {
    if (!matchedRecipe) return;
    onEquipToHotbar(matchedRecipe.output);
    soundManager.playCraft();
    showToast(`Criado: ${matchedRecipe.outputCount}× ${matchedRecipe.name}`);
  };

  const title =
    station.type === 'chest'
      ? 'Baú de Armazenamento'
      : station.type === 'furnace'
        ? 'Fornalha'
        : 'Bancada de Trabalho';

  const subtitle =
    station.type === 'chest'
      ? `Posição ${station.bx}, ${station.by}, ${station.bz} · Salvo automaticamente`
      : station.type === 'furnace'
        ? 'Funda areia, pedregulho, pedra e ouro em novos blocos'
        : 'Monte padrões 3×3 ou toque em uma receita pronta';

  const fuelBlocks = Object.keys(FUEL_BURN_SECONDS).map((k) => Number(k) as BlockIdType);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <div
        className={`w-full max-w-2xl bg-slate-900/95 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
          !inputReady ? 'pointer-events-none' : ''
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-slate-800 border border-white/15 flex items-center justify-center shrink-0">
              {station.type === 'chest' && <Package className="w-5 h-5 text-amber-300" />}
              {station.type === 'furnace' && <Flame className="w-5 h-5 text-orange-400" />}
              {station.type === 'crafting' && <Hammer className="w-5 h-5 text-emerald-400" />}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
                {title}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {craftedToast && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5" />
                {craftedToast}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {craftedToast && (
            <div className="sm:hidden flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              {craftedToast}
            </div>
          )}

          {/* ==================== CHEST UI ==================== */}
          {station.type === 'chest' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-300">
                  Toque em um espaço vazio para guardar <strong className="text-white">{BLOCKS[activeBlockId].name}</strong>, ou toque em um item para equipar.
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStoreInChest(activeBlockId, 16)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-medium hover:bg-emerald-500/30 transition-colors"
                  >
                    + Guardar Atual
                  </button>
                  <button
                    type="button"
                    onClick={handleSortChest}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 text-slate-200 text-xs font-medium hover:bg-white/15 transition-colors"
                  >
                    Organizar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      onUpdateChest(Array(27).fill(null));
                    }}
                    className="p-1.5 rounded-lg bg-white/5 text-slate-400 hover:text-red-300 hover:bg-red-500/15 transition-colors"
                    title="Esvaziar Baú"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 27 Chest Slots */}
              <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5 bg-slate-950/70 border border-white/10 rounded-xl p-2.5">
                {chestSlots.map((slot, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleChestSlotClick(idx)}
                    title={slot ? `${BLOCKS[slot.id].name} (${slot.count})` : 'Espaço vazio'}
                    className={`relative aspect-square rounded-lg border flex items-center justify-center transition-colors ${
                      slot
                        ? 'bg-slate-800/90 border-slate-500/70 hover:border-emerald-400'
                        : 'bg-slate-900/70 border-slate-700/60 hover:bg-slate-800/60'
                    }`}
                  >
                    {slot && (
                      <>
                        <img
                          src={blockPreviews[slot.id]}
                          alt={BLOCKS[slot.id].name}
                          className="w-8 h-8 object-contain pixelated pointer-events-none"
                        />
                        <span className="absolute bottom-0.5 right-1 font-mono-tabular text-[10px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                          {slot.count}
                        </span>
                        <span
                          role="button"
                          tabIndex={-1}
                          onClick={(e) => handleClearChestSlot(e, idx)}
                          className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-950 border border-white/25 text-slate-300 hover:text-red-300 text-[10px] flex items-center justify-center"
                          title="Remover do baú"
                        >
                          ×
                        </span>
                      </>
                    )}
                  </button>
                ))}
              </div>

              {/* Quick Store from Hotbar */}
              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Sua Barra Rápida (toque para guardar +16 no baú)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {hotbar.map((id, i) => (
                    <button
                      key={`${i}-${id}`}
                      type="button"
                      onClick={() => handleStoreInChest(id, 16)}
                      className="w-11 h-11 rounded-lg bg-slate-800/80 border border-white/10 hover:border-amber-400/60 flex items-center justify-center transition-colors"
                      title={`Guardar ${BLOCKS[id].name}`}
                    >
                      <img
                        src={blockPreviews[id]}
                        alt={BLOCKS[id].name}
                        className="w-7 h-7 object-contain pixelated"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ==================== FURNACE UI ==================== */}
          {station.type === 'furnace' && (
            <>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8 bg-slate-950/70 border border-white/10 rounded-xl p-4 sm:p-5">
                {/* Input + Flame + Fuel Column */}
                <div className="flex flex-col items-center gap-2.5">
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">Ingrediente</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (furnaceState.input) {
                          soundManager.playClick();
                          onUpdateFurnace({ ...furnaceState, input: null, inputCount: 0, cookProgress: 0 });
                        }
                      }}
                      className="relative w-14 h-14 rounded-xl bg-slate-800 border-2 border-slate-500/70 hover:border-amber-400 flex items-center justify-center"
                      title={furnaceState.input ? `${BLOCKS[furnaceState.input].name} (clique para remover)` : 'Slot de Ingrediente'}
                    >
                      {furnaceState.input && (
                        <>
                          <img
                            src={blockPreviews[furnaceState.input]}
                            alt={BLOCKS[furnaceState.input].name}
                            className="w-9 h-9 object-contain pixelated"
                          />
                          <span className="absolute bottom-0.5 right-1.5 font-mono-tabular text-[11px] font-bold text-white drop-shadow">
                            {furnaceState.inputCount}
                          </span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Flame Progress */}
                  <div className="relative w-8 h-8 flex items-center justify-center">
                    <Flame
                      className={`w-6 h-6 transition-colors ${
                        furnaceState.burnTime > 0
                          ? 'text-orange-400 drop-shadow-[0_0_8px_rgba(251,146,60,0.85)]'
                          : 'text-slate-600'
                      }`}
                    />
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (furnaceState.fuel) {
                          soundManager.playClick();
                          onUpdateFurnace({ ...furnaceState, fuel: null, fuelCount: 0 });
                        }
                      }}
                      className="relative w-14 h-14 rounded-xl bg-slate-800 border-2 border-slate-500/70 hover:border-orange-400 flex items-center justify-center"
                      title={furnaceState.fuel ? `${BLOCKS[furnaceState.fuel].name} (clique para remover)` : 'Slot de Combustível'}
                    >
                      {furnaceState.fuel && (
                        <>
                          <img
                            src={blockPreviews[furnaceState.fuel]}
                            alt={BLOCKS[furnaceState.fuel].name}
                            className="w-9 h-9 object-contain pixelated"
                          />
                          <span className="absolute bottom-0.5 right-1.5 font-mono-tabular text-[11px] font-bold text-white drop-shadow">
                            {furnaceState.fuelCount}
                          </span>
                        </>
                      )}
                    </button>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">Combustível</span>
                  </div>
                </div>

                {/* Progress Arrow */}
                <div className="flex flex-col items-center gap-1.5 min-w-[90px]">
                  <div className="w-24 h-2.5 bg-slate-800 rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all duration-100"
                      style={{ width: `${Math.round(furnaceState.cookProgress * 100)}%` }}
                    />
                  </div>
                  <ArrowRight className="w-6 h-6 text-slate-400" />
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    {furnaceState.burnTime > 0 ? 'Fundindo...' : 'Pronta'}
                  </span>
                </div>

                {/* Output Slot */}
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">Resultado</span>
                  <button
                    type="button"
                    onClick={handleCollectFurnaceOutput}
                    disabled={!furnaceState.output || furnaceState.outputCount <= 0}
                    className={`relative w-16 h-16 rounded-xl border-2 flex items-center justify-center transition-all ${
                      furnaceState.output
                        ? 'bg-emerald-500/15 border-emerald-400 hover:scale-105 cursor-pointer'
                        : 'bg-slate-800/70 border-slate-700 cursor-default'
                    }`}
                    title={furnaceState.output ? 'Clique para coletar e equipar' : 'Aguardando fundição'}
                  >
                    {furnaceState.output && (
                      <>
                        <img
                          src={blockPreviews[furnaceState.output]}
                          alt={BLOCKS[furnaceState.output].name}
                          className="w-10 h-10 object-contain pixelated"
                        />
                        <span className="absolute bottom-0.5 right-1.5 font-mono-tabular text-xs font-bold text-white drop-shadow">
                          {furnaceState.outputCount}
                        </span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCollectFurnaceOutput}
                    disabled={!furnaceState.output || furnaceState.outputCount <= 0}
                    className="px-3 py-1 rounded-md bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs transition-colors"
                  >
                    Coletar
                  </button>
                </div>
              </div>

              {/* Smelting Recipes + Fuel Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-950/60 border border-white/10 rounded-xl p-3">
                  <div className="text-xs font-medium text-slate-300 mb-2">
                    Receitas (toque para carregar)
                  </div>
                  <div className="space-y-1.5">
                    {SMELTING_RECIPES.map((rec) => (
                      <button
                        key={rec.input}
                        type="button"
                        onClick={() => handleQuickSmeltRecipe(rec.input)}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-800 border border-white/10 text-xs text-slate-200 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <img src={blockPreviews[rec.input]} alt="" className="w-5 h-5 pixelated" />
                          <span>{BLOCKS[rec.input].name}</span>
                        </div>
                        <div className="flex items-center gap-2 text-emerald-300 font-medium">
                          <span>→</span>
                          <img src={blockPreviews[rec.output]} alt="" className="w-5 h-5 pixelated" />
                          <span>{BLOCKS[rec.output].name}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-950/60 border border-white/10 rounded-xl p-3 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-slate-300 mb-2">
                      Adicionar Combustível
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {fuelBlocks.map((fid) => (
                        <button
                          key={fid}
                          type="button"
                          onClick={() => handleLoadFurnaceFuel(fid, 8)}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-white/10 text-xs text-slate-200"
                          title={`Usar ${BLOCKS[fid].name} como combustível`}
                        >
                          <img src={blockPreviews[fid]} alt="" className="w-5 h-5 pixelated" />
                          <span>{BLOCKS[fid].name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="border-t border-white/10 pt-2">
                    <div className="text-[11px] text-slate-400 mb-1.5">
                      Ou carregue o bloco atual como ingrediente:
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLoadFurnaceInput(activeBlockId, 8)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white"
                    >
                      <img src={blockPreviews[activeBlockId]} alt="" className="w-5 h-5 pixelated" />
                      <span>Colocar 8× {BLOCKS[activeBlockId].name}</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ==================== CRAFTING TABLE UI ==================== */}
          {station.type === 'crafting' && (
            <>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-5 bg-slate-950/70 border border-white/10 rounded-xl p-4">
                {/* 3x3 Grid */}
                <div className="grid grid-cols-3 gap-1.5">
                  {craftGrid.map((cellId, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleCraftCellClick(idx)}
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 flex items-center justify-center transition-colors ${
                        cellId !== BlockId.AIR
                          ? 'bg-slate-800 border-slate-400/70'
                          : 'bg-slate-900/80 border-slate-700 hover:border-slate-500'
                      }`}
                      title={cellId !== BlockId.AIR ? BLOCKS[cellId].name : 'Toque para colocar material'}
                    >
                      {cellId !== BlockId.AIR && (
                        <img
                          src={blockPreviews[cellId]}
                          alt={BLOCKS[cellId].name}
                          className="w-8 h-8 sm:w-9 sm:h-9 object-contain pixelated pointer-events-none"
                        />
                      )}
                    </button>
                  ))}
                </div>

                <ArrowRight className="w-6 h-6 text-slate-400 rotate-90 sm:rotate-0" />

                {/* Output Slot */}
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExecuteCraft}
                    disabled={!matchedRecipe}
                    className={`relative w-16 h-16 rounded-xl border-2 flex items-center justify-center transition-all ${
                      matchedRecipe
                        ? 'bg-emerald-500/20 border-emerald-400 hover:scale-105 cursor-pointer'
                        : 'bg-slate-800/60 border-slate-700 cursor-default'
                    }`}
                  >
                    {matchedRecipe && (
                      <>
                        <img
                          src={blockPreviews[matchedRecipe.output]}
                          alt={matchedRecipe.name}
                          className="w-10 h-10 object-contain pixelated"
                        />
                        {matchedRecipe.outputCount > 1 && (
                          <span className="absolute bottom-0.5 right-1.5 font-mono-tabular text-xs font-bold text-white drop-shadow">
                            {matchedRecipe.outputCount}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleExecuteCraft}
                      disabled={!matchedRecipe}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-xs transition-colors"
                    >
                      {matchedRecipe ? `Criar ${matchedRecipe.name}` : 'Sem Receita'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playClick();
                        setCraftGrid(Array(9).fill(BlockId.AIR));
                      }}
                      className="p-1.5 rounded-lg bg-white/10 text-slate-300 hover:text-white"
                      title="Limpar Grade"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Material Brush Picker */}
              <div>
                <div className="text-xs font-medium text-slate-300 mb-1.5">
                  Material selecionado para a grade: <strong className="text-emerald-300">{BLOCKS[brushBlock].name}</strong>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PLACEABLE_BLOCKS.slice(0, 14).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        soundManager.playSelect();
                        setBrushBlock(id);
                      }}
                      className={`w-10 h-10 rounded-lg border flex items-center justify-center transition-colors ${
                        brushBlock === id
                          ? 'bg-emerald-500/20 border-emerald-400'
                          : 'bg-slate-800/75 border-white/10 hover:border-white/30'
                      }`}
                      title={BLOCKS[id].name}
                    >
                      <img src={blockPreviews[id]} alt={BLOCKS[id].name} className="w-6 h-6 pixelated" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Ready Recipes */}
              <div>
                <div className="text-xs font-medium text-slate-300 mb-1.5">
                  Receitas Prontas (toque para preencher automaticamente)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                  {CRAFTING_RECIPES.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => handleLoadCraftingRecipe(rec)}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-800/70 hover:bg-slate-800 border border-white/10 text-left transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={blockPreviews[rec.output]} alt="" className="w-6 h-6 pixelated shrink-0" />
                        <span className="text-xs font-medium text-white truncate">
                          {rec.outputCount > 1 ? `${rec.outputCount}× ` : ''}{rec.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">{rec.summary}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
