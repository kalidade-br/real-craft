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
      className="pointer-events-auto fixed top-14 left-1/2 -translate-x-1/2 z-20 sm:static sm:translate-x-0 flex flex-wrap items-center justify-center gap-1.5 bg-slate-950/85 backdrop-blur-sm border border-amber-400/35 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-200 shadow-xl max-w-[95vw]"
    >
      <div className="flex items-center gap-2 pr-1">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={def?.name ?? 'Móvel'}
            className="w-7 h-7 object-contain rounded bg-slate-900/90 border border-white/10 shrink-0"
          />
        ) : (
          <Armchair className="w-4 h-4 text-amber-300 shrink-0" />
        )}
        <div className="flex flex-col leading-tight">
          <span className="font-semibold text-amber-300 truncate max-w-[130px] sm:max-w-none">
            {def?.name ?? 'Móvel 3D'}
          </span>
          <span className="font-mono-tabular text-[10px] text-slate-400">
            Ângulo: {deg}°
          </span>
        </div>
      </div>

      <span className="text-slate-600" aria-hidden="true">|</span>

      <button
        type="button"
        onClick={() => {
          soundManager.playSelect();
          onRotate(Math.PI / 4);
        }}
        title="Girar móvel em 45° (Tecla R)"
        className="min-h-[36px] flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-slate-100 font-medium transition-colors whitespace-nowrap shrink-0"
      >
        <RotateCw className="w-3.5 h-3.5 text-amber-300" />
        <span>+45°</span>
      </button>

      <button
        type="button"
        onClick={() => {
          soundManager.playSelect();
          onRotate(Math.PI / 2);
        }}
        title="Girar móvel em 90°"
        className="min-h-[36px] flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-slate-100 font-medium transition-colors whitespace-nowrap shrink-0"
      >
        <RotateCw className="w-3.5 h-3.5 text-sky-300" />
        <span>+90°</span>
      </button>

      <button
        type="button"
        onClick={() => {
          soundManager.playSelect();
          onOpenCatalog();
        }}
        title="Escolher outro móvel (Tecla M)"
        className="min-h-[36px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 text-amber-200 font-semibold transition-colors whitespace-nowrap shrink-0"
      >
        <Armchair className="w-3.5 h-3.5" />
        <span>Trocar</span>
      </button>

      <button
        type="button"
        onClick={() => {
          soundManager.playSelect();
          onExitFurnitureMode();
        }}
        title="Voltar a segurar blocos"
        className="min-h-[36px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-slate-200 font-medium transition-colors whitespace-nowrap shrink-0"
      >
        <Box className="w-3.5 h-3.5 text-emerald-400" />
        <span>Blocos</span>
      </button>
    </div>
  );
}
