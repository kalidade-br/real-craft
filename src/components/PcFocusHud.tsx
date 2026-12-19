import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Maximize2,
  MousePointer2,
  Power,
  ZoomIn,
} from 'lucide-react';

interface PcFocusHudProps {
  zoomLevel: 0 | 1 | 2;
  touchpadOpen: boolean;
  isIframeAppActive: boolean;
  onToggleTouchpad: () => void;
  onCycleZoom: () => void;
  onExitFocus: () => void;
  onShutdown: () => void;
  onMoveCursor: (dx: number, dy: number) => void;
  onClickCursor: (button: 'left' | 'right') => void;
}

export function PcFocusHud({
  zoomLevel,
  touchpadOpen,
  isIframeAppActive,
  onToggleTouchpad,
  onCycleZoom,
  onExitFocus,
  onShutdown,
  onMoveCursor,
  onClickCursor,
}: PcFocusHudProps) {
  const dragRef = useRef<{ id: number; lastX: number; lastY: number; moved: number } | null>(null);
  const [padActive, setPadActive] = useState(false);

  const zoomLabel = zoomLevel === 0 ? 'Mesa 3D' : zoomLevel === 1 ? 'Perto' : 'Tela Cheia';

  return (
    <>
      {/* Minimal top-right floating PC HUD strip (stays clear of the monitor & RGB speakers!) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className="fixed top-2.5 right-2.5 z-[60] flex items-center gap-1.5 bg-slate-950/75 backdrop-blur-md border border-white/15 rounded-full px-2 py-1 text-white shadow-xl"
      >
        {!isIframeAppActive && (
          <button
            type="button"
            onClick={onToggleTouchpad}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
              touchpadOpen ? 'bg-sky-500 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
            title="Abrir/fechar Trackpad para mover o mouse com o dedo"
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mouse</span>
          </button>
        )}
        <button
          type="button"
          onClick={onCycleZoom}
          className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold"
          title="Alternar Zoom: Mesa 3D / Perto / Tela Cheia"
        >
          <ZoomIn className="w-3.5 h-3.5 text-sky-300" />
          <span>{zoomLabel}</span>
        </button>
        <button
          type="button"
          onClick={onExitFocus}
          className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold"
          title="Voltar ao jogo (deixar PC ligado)"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Voltar</span>
        </button>
        <button
          type="button"
          onClick={onShutdown}
          className="flex items-center justify-center w-7 h-7 rounded-full bg-red-500/20 hover:bg-red-500/40 text-red-300"
          title="Desligar PC"
        >
          <Power className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Subtle corner hint */}
      {zoomLevel === 0 && (
        <div className="pointer-events-none fixed top-2.5 left-2.5 z-[55] hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/65 border border-white/10 text-[10.5px] text-slate-200 backdrop-blur-sm">
          <Maximize2 className="w-3 h-3 text-sky-300" />
          <span>Arraste o dedo na tela ou use o Mouse para controlar o Windows 10</span>
        </div>
      )}

      {/* Sleek Translucent Mobile Finger Trackpad tucked neatly at bottom-right */}
      {touchpadOpen && !isIframeAppActive && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className="fixed bottom-3 right-3 z-[60] w-[196px] sm:w-[224px] rounded-2xl bg-slate-950/80 backdrop-blur-md border border-sky-400/35 p-2 shadow-[0_14px_38px_rgba(0,0,0,0.65)] select-none"
        >
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
              dragRef.current = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY, moved: 0 };
              setPadActive(true);
            }}
            onPointerMove={(e) => {
              const d = dragRef.current;
              if (!d || d.id !== e.pointerId) return;
              const dx = e.clientX - d.lastX;
              const dy = e.clientY - d.lastY;
              d.lastX = e.clientX;
              d.lastY = e.clientY;
              d.moved += Math.hypot(dx, dy);
              onMoveCursor(dx * 3.1, dy * 3.1);
            }}
            onPointerUp={(e) => {
              const d = dragRef.current;
              if (!d || d.id !== e.pointerId) return;
              dragRef.current = null;
              setPadActive(false);
              if (d.moved < 6) {
                onClickCursor('left');
              }
            }}
            onPointerCancel={() => {
              dragRef.current = null;
              setPadActive(false);
            }}
            className={`h-[96px] rounded-xl border flex flex-col items-center justify-center gap-1 touch-none transition-colors ${
              padActive
                ? 'bg-sky-500/25 border-sky-400/70'
                : 'bg-slate-900/80 border-white/15'
            }`}
          >
            <MousePointer2 className="w-5 h-5 text-sky-300/80" />
            <span className="text-[10px] font-medium text-slate-300">
              Arraste com o dedo
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mt-1.5">
            <button
              type="button"
              onClick={() => onClickCursor('left')}
              className="h-8 rounded-lg bg-white/10 hover:bg-white/20 active:bg-sky-500/40 text-white text-[11px] font-semibold border border-white/10"
            >
              ESQ
            </button>
            <button
              type="button"
              onClick={() => onClickCursor('right')}
              className="h-8 rounded-lg bg-white/10 hover:bg-white/20 active:bg-sky-500/40 text-white text-[11px] font-semibold border border-white/10"
            >
              DIR
            </button>
          </div>
        </div>
      )}
    </>
  );
}
