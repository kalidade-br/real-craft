import { Armchair, Box, RotateCw } from 'lucide-react';
import { FURNITURE_BY_ID } from '../game/furniture';
import { soundManager } from '../game/sound';

interface FurnitureBarProps {
  furnitureId: string;
  previewUrl?: string;
  yawRad: number;
  onRotate: (stepRad: number) => void;
  onOpenCatalog: () => void;
  onExitFurnitureMode: () => void;
}

export function FurnitureBar({
  furnitureId,
  previewUrl,
  yawRad,
  onRotate,
  onOpenCatalog,
  onExitFurnitureMode,
}: FurnitureBarProps) {
  const def = FURNITURE_BY_ID[furnitureId];
  const deg = Math.round((((yawRad * 180) / Math.PI) % 360 + 360) % 360);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="pointer-events-auto flex items-center justify-center gap-1 bg-slate-950/82 border border-amber-400/35 rounded-lg px-2 py-0.5 text-[10px] sm:text-[11px] text-slate-200 shadow-lg max-w-full overflow-x-auto"
    >
      <div className="flex items-center gap-1.5 pr-0.5 shrink-0">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={def?.name ?? 'Móvel'}
            className="w-5 h-5 object-contain rounded bg-slate-900/90 border border-white/10 shrink-0"
          />
        ) : (
          <Armchair className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        )}
        <span className="font-semibold text-amber-300 truncate max-w-[90px] sm:max-w-[140px]">
          {def?.name ?? 'Móvel 3D'}
        </span>
        <span className="font-mono-tabular text-[9px] text-slate-400 hidden sm:inline">
          {deg}°
        </span>
      </div>

      <span className="text-slate-600 shrink-0" aria-hidden="true">|</span>

      <button
        type="button"
        onClick={() => {
          soundManager.playSelect();
          onRotate(Math.PI / 4);
        }}
        title="Girar móvel em 45° (Tecla R)"
        className="h-6 sm:h-7 flex items-center gap-1 px-1.5 sm:px-2 rounded bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-slate-100 font-medium transition-colors whitespace-nowrap shrink-0"
      >
        <RotateCw className="w-3 h-3 text-amber-300" />
        <span>45°</span>
      </button>

      <button
        type="button"
        onClick={() => {
          soundManager.playSelect();
          onRotate(Math.PI / 2);
        }}
        title="Girar móvel em 90°"
        className="h-6 sm:h-7 flex items-center gap-1 px-1.5 sm:px-2 rounded bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-slate-100 font-medium transition-colors whitespace-nowrap shrink-0"
      >
        <RotateCw className="w-3 h-3 text-sky-300" />
        <span>90°</span>
      </button>

      <button
        type="button"
        onClick={() => {
          soundManager.playSelect();
          onOpenCatalog();
        }}
        title="Escolher outro móvel (Tecla M)"
        className="h-6 sm:h-7 flex items-center gap-1 px-1.5 sm:px-2 rounded bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 text-amber-200 font-semibold transition-colors whitespace-nowrap shrink-0"
      >
        <Armchair className="w-3 h-3" />
        <span className="hidden sm:inline">Trocar</span>
      </button>

      <button
        type="button"
        onClick={() => {
          soundManager.playSelect();
          onExitFurnitureMode();
        }}
        title="Voltar a segurar blocos"
        className="h-6 sm:h-7 flex items-center gap-1 px-1.5 sm:px-2 rounded bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-slate-200 font-medium transition-colors whitespace-nowrap shrink-0"
      >
        <Box className="w-3 h-3 text-emerald-400" />
        <span className="hidden sm:inline">Blocos</span>
      </button>
    </div>
  );
}
