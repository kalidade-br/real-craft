import { AlignCenterHorizontal, RotateCw, SquarePlus, Wrench } from 'lucide-react';
import {
  BlockRotation,
  BlockShape,
  BlockShapeType,
  NIB_SIZE_OPTIONS,
  NibSide,
  NibSizeIndex,
  SHAPE_LIST,
  SHAPE_MAP,
} from '../game/shapes';
import { soundManager } from '../game/sound';

export type RotationMode = 'auto' | BlockRotation;
export type NibSideMode = 'auto' | NibSide;

interface ShapeBarProps {
  selectedShape: BlockShapeType;
  onSelectShape: (shape: BlockShapeType) => void;
  slabThin: boolean;
  onSelectSlabThin: (thin: boolean) => void;
  slabCenter: boolean;
  onSelectSlabCenter: (center: boolean) => void;
  rotationMode: RotationMode;
  onCycleRotation: () => void;
  adjustMode: boolean;
  onToggleAdjustMode: () => void;
  fillSpaceMode: boolean;
  onToggleFillSpaceMode: () => void;
  onAlignFillPieces?: () => void;
  nibSideMode: NibSideMode;
  onSelectNibSideMode: (mode: NibSideMode) => void;
  nibSize: NibSizeIndex;
  onSelectNibSize: (size: NibSizeIndex) => void;
  orientationOnly?: boolean;
}

function ShapeSilhouette({ shape, active }: { shape: BlockShapeType; active: boolean }) {
  const fillPrimary = active ? '#0f172a' : '#e2e8f0';
  const fillShade = active ? '#1e293b' : '#94a3b8';
  const fillLight = active ? '#334155' : '#f8fafc';
  const woodAccent = active ? '#78350f' : '#d97706';

  switch (shape) {
    case BlockShape.FULL:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="4" y="5" width="16" height="14" rx="1" fill={fillPrimary} />
          <path d="M4 9h16" stroke={fillShade} strokeWidth="1.5" />
        </svg>
      );
    case BlockShape.ROOF_TIMBER:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <polygon points="2,16 21,5 21,9 5,18" fill={fillPrimary} />
          <polygon points="4,18 20,9 20,13 6,20" fill={woodAccent} />
          <rect x="3" y="18" width="18" height="2.2" rx="0.5" fill={woodAccent} />
        </svg>
      );
    case BlockShape.ROOF_RIDGE:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <polygon points="2,17 12,7 22,17 19,17 12,10 5,17" fill={fillPrimary} />
          <rect x="6" y="15.5" width="12" height="3" rx="0.5" fill={woodAccent} />
        </svg>
      );
    case BlockShape.RAMP:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <polygon points="3,19 21,19 21,5" fill={fillPrimary} />
          <line x1="3" y1="19" x2="21" y2="5" stroke={fillLight} strokeWidth="1.5" />
        </svg>
      );
    case BlockShape.THIN_RAMP:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <polygon points="3,18 20,5 20,9.5 6.5,19.5" fill={fillPrimary} />
          <line x1="3" y1="18" x2="20" y2="5" stroke={fillLight} strokeWidth="1.4" />
        </svg>
      );
    case BlockShape.CORNER_RAMP:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <polygon points="12,4 21,18 12,20" fill={fillPrimary} />
          <polygon points="12,4 3,18 12,20" fill={fillShade} />
        </svg>
      );
    case BlockShape.STAIRS:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <polygon points="3,19 3,12 12,12 12,5 21,5 21,19" fill={fillPrimary} />
        </svg>
      );
    case BlockShape.WALL_EDGE:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="14" y="3" width="6" height="18" rx="1" fill={fillPrimary} />
          <rect x="4" y="18" width="16" height="2" fill={fillShade} opacity="0.5" />
        </svg>
      );
    case BlockShape.WALL_CENTER:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="9" y="3" width="6" height="18" rx="1" fill={fillPrimary} />
          <rect x="4" y="18" width="16" height="2" fill={fillShade} opacity="0.45" />
        </svg>
      );
    case BlockShape.BONECA:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="3" y="4" width="9" height="16" rx="1" fill={fillPrimary} />
          <rect
            x="13"
            y="4"
            width="8"
            height="16"
            rx="1"
            fill="none"
            stroke={fillShade}
            strokeWidth="1.4"
            strokeDasharray="2 2"
          />
          <rect x="3" y="18" width="18" height="2" fill={fillShade} opacity="0.45" />
        </svg>
      );
    case BlockShape.SLAB_BOTTOM:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="3" y="15" width="18" height="5" rx="1" fill={fillPrimary} />
        </svg>
      );
    case BlockShape.SLAB_TOP:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="3" y="4" width="18" height="5" rx="1" fill={fillPrimary} />
          <line x1="3" y1="20" x2="21" y2="20" stroke={fillShade} strokeWidth="1.5" strokeDasharray="2 2" />
        </svg>
      );
    case BlockShape.PILLAR:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="8" y="3" width="8" height="18" rx="1" fill={fillPrimary} />
          <rect x="6" y="3" width="12" height="2.5" rx="0.5" fill={fillShade} />
          <rect x="6" y="18.5" width="12" height="2.5" rx="0.5" fill={fillShade} />
        </svg>
      );
    case BlockShape.BEAM:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="3" y="4" width="18" height="7" rx="1" fill={fillPrimary} />
          <rect x="5" y="11" width="3" height="9" fill={fillShade} opacity="0.55" />
          <rect x="16" y="11" width="3" height="9" fill={fillShade} opacity="0.55" />
        </svg>
      );
  }
}

export function ShapeBar({
  selectedShape,
  onSelectShape,
  slabThin,
  onSelectSlabThin,
  slabCenter,
  onSelectSlabCenter,
  rotationMode,
  onCycleRotation,
  adjustMode,
  onToggleAdjustMode,
  fillSpaceMode,
  onToggleFillSpaceMode,
  onAlignFillPieces,
  nibSideMode,
  onSelectNibSideMode,
  nibSize,
  onSelectNibSize,
  orientationOnly = false,
}: ShapeBarProps) {
  const activeDef = SHAPE_MAP[selectedShape];
  const rotLabel = rotationMode === 'auto' ? 'Auto' : `${rotationMode * 90}°`;
  const isWallMode =
    selectedShape === BlockShape.WALL_CENTER || selectedShape === BlockShape.WALL_EDGE;
  const isSlabMode =
    selectedShape === BlockShape.SLAB_BOTTOM || selectedShape === BlockShape.SLAB_TOP;
  const isPillarMode = selectedShape === BlockShape.PILLAR;
  const isNormalMode = selectedShape === BlockShape.FULL;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed top-14 left-1/2 -translate-x-1/2 z-20 sm:static sm:translate-x-0 flex flex-col items-center gap-1 max-w-[95vw]"
    >
      {/* Top Info & Quick Normal / Parede / Deitada / Orientation / Adjust / Fill Controls */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 bg-slate-950/85 backdrop-blur-sm border border-white/15 rounded-lg px-2 py-1 text-[10px] sm:text-[11px] text-slate-200 shadow max-w-[95vw]">
        {!orientationOnly && (
          <div
            role="group"
            aria-label="Formato do bloco"
            className="inline-flex items-center p-0.5 rounded-md bg-slate-900 border border-white/15 shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                soundManager.playSelect();
                onSelectShape(BlockShape.FULL);
              }}
              title="Colocar bloco inteiro normal (1×1×1)"
              className={`px-2 py-0.5 rounded text-[10px] sm:text-[11px] transition-colors whitespace-nowrap ${
                isNormalMode
                  ? 'bg-emerald-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playSelect();
                onSelectShape(isWallMode ? selectedShape : BlockShape.WALL_CENTER);
              }}
              title="Colocar bloco fino em pé (formato parede)"
              className={`px-2 py-0.5 rounded text-[10px] sm:text-[11px] transition-colors whitespace-nowrap ${
                isWallMode
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Parede
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playSelect();
                onSelectSlabThin(true);
                if (!isSlabMode) {
                  onSelectShape(BlockShape.SLAB_BOTTOM);
                }
              }}
              title="Colocar bloco fino deitado (laje na espessura da parede: 24cm)"
              className={`px-2 py-0.5 rounded text-[10px] sm:text-[11px] transition-colors whitespace-nowrap ${
                isSlabMode
                  ? 'bg-sky-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Deitada
            </button>
          </div>
        )}

        {!orientationOnly && isWallMode && (
          <div
            role="group"
            aria-label="Alinhamento da parede"
            className="inline-flex items-center p-0.5 rounded-md bg-slate-900 border border-amber-400/35 shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                soundManager.playSelect();
                onSelectShape(BlockShape.WALL_CENTER);
              }}
              title="Parede fina no centro do bloco"
              className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                selectedShape === BlockShape.WALL_CENTER
                  ? 'bg-amber-400/90 text-slate-950 font-semibold'
                  : 'text-amber-200 hover:bg-white/10'
              }`}
            >
              Centro
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playSelect();
                onSelectShape(BlockShape.WALL_EDGE);
              }}
              title="Parede fina encostada na borda do bloco"
              className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                selectedShape === BlockShape.WALL_EDGE
                  ? 'bg-amber-400/90 text-slate-950 font-semibold'
                  : 'text-amber-200 hover:bg-white/10'
              }`}
            >
              Borda
            </button>
          </div>
        )}

        {!orientationOnly && isSlabMode && (
          <div className="inline-flex flex-wrap items-center justify-center gap-1 shrink-0">
            <div
              role="group"
              aria-label="Altura da laje"
              className="inline-flex items-center p-0.5 rounded-md bg-slate-900 border border-sky-400/35"
            >
              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onSelectSlabCenter(false);
                  onSelectShape(BlockShape.SLAB_BOTTOM);
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                  selectedShape === BlockShape.SLAB_BOTTOM && !(slabThin && slabCenter)
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'text-sky-200 hover:bg-white/10'
                }`}
              >
                Baixo
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onSelectSlabThin(true);
                  onSelectSlabCenter(true);
                  onSelectShape(BlockShape.SLAB_BOTTOM);
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                  selectedShape === BlockShape.SLAB_BOTTOM && slabThin && slabCenter
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'text-sky-200 hover:bg-white/10'
                }`}
              >
                Meio
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onSelectSlabCenter(false);
                  onSelectShape(BlockShape.SLAB_TOP);
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                  selectedShape === BlockShape.SLAB_TOP
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'text-sky-200 hover:bg-white/10'
                }`}
              >
                Cima
              </button>
            </div>
            <div
              role="group"
              aria-label="Espessura da laje"
              className="inline-flex items-center p-0.5 rounded-md bg-slate-900 border border-white/15"
            >
              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onSelectSlabThin(true);
                }}
                title="Espessura fina igual parede (24cm)"
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                  slabThin
                    ? 'bg-emerald-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                Fina 24cm
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onSelectSlabCenter(false);
                  onSelectSlabThin(false);
                }}
                title="Meia altura tradicional (50cm)"
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                  !slabThin
                    ? 'bg-emerald-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                Meia ½
              </button>
            </div>
          </div>
        )}

        {!orientationOnly && isPillarMode && (
          <div className="inline-flex flex-wrap items-center justify-center gap-1 shrink-0">
            <div
              role="group"
              aria-label="Orientação do pilar"
              className="inline-flex items-center p-0.5 rounded-md bg-slate-900 border border-sky-400/35"
            >
              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onSelectSlabThin(false);
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                  !slabThin
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'text-sky-200 hover:bg-white/10'
                }`}
              >
                Em pé
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onSelectSlabThin(true);
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                  slabThin
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'text-sky-200 hover:bg-white/10'
                }`}
              >
                Deitado
              </button>
            </div>
            {slabThin && (
              <div
                role="group"
                aria-label="Altura do pilar deitado"
                className="inline-flex items-center p-0.5 rounded-md bg-slate-900 border border-white/15"
              >
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    onSelectSlabCenter(false);
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                    !slabCenter
                      ? 'bg-emerald-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Chão
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    onSelectSlabCenter(true);
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] transition-colors whitespace-nowrap ${
                    slabCenter
                      ? 'bg-emerald-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Teto
                </button>
              </div>
            )}
          </div>
        )}

        {!orientationOnly && !isNormalMode && !isWallMode && !isSlabMode && !isPillarMode && (
          <span className="text-emerald-300 font-semibold truncate max-w-[110px] sm:max-w-none">
            {activeDef.name}
          </span>
        )}
        {orientationOnly && (
          <span className="text-emerald-300 font-semibold">Encaixe / Posição</span>
        )}

        <span className="text-slate-600 hidden sm:inline" aria-hidden="true">|</span>

        <button
          type="button"
          onClick={() => {
            soundManager.playSelect();
            onCycleRotation();
          }}
          title="Escolher direção/ângulo fixo ou automático ao colocar"
          className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-colors whitespace-nowrap ${
            rotationMode === 'auto'
              ? 'bg-slate-800/90 border-white/15 text-slate-200 hover:bg-slate-700'
              : 'bg-sky-500/25 border-sky-400/50 text-sky-200 font-semibold'
          }`}
        >
          <RotateCw className="w-3 h-3" />
          <span>Dir: {rotLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundManager.playSelect();
            onToggleAdjustMode();
          }}
          title="Ativar modo Ajustar para girar ou remodelar blocos já colocados"
          className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-colors whitespace-nowrap ${
            adjustMode
              ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
              : 'bg-slate-800/90 border-white/15 text-slate-200 hover:bg-slate-700'
          }`}
        >
          <Wrench className="w-3 h-3" />
          <span>{adjustMode ? 'Girando Blocos' : 'Girar Bloco'}</span>
        </button>

        {!orientationOnly && (
          <button
            type="button"
            onClick={() => {
              soundManager.playSelect();
              onToggleFillSpaceMode();
            }}
            title="Ativar modo Preencher Espaço para encaixar blocos nos vãos pequenos de outro bloco"
            className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-colors whitespace-nowrap ${
              fillSpaceMode
                ? 'bg-teal-400 text-slate-950 border-teal-300 font-semibold'
                : 'bg-slate-800/90 border-white/15 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <SquarePlus className="w-3 h-3" />
            <span>{fillSpaceMode ? 'Preenchendo Espaço' : 'Preencher Espaço'}</span>
          </button>
        )}

        {!orientationOnly && fillSpaceMode && onAlignFillPieces && (
          <button
            type="button"
            onClick={() => {
              soundManager.playChisel();
              onAlignFillPieces();
            }}
            title="Alinhar e organizar todos os preenchimentos com as paredes e a grade do bloco"
            className="flex items-center gap-1 px-2 py-0.5 rounded border bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30 transition-colors whitespace-nowrap"
          >
            <AlignCenterHorizontal className="w-3 h-3" />
            <span>Organizar</span>
          </button>
        )}
      </div>

      {/* Format Strip when holding any sculptable block */}
      {!orientationOnly && (
        <div className="flex items-center gap-1 bg-slate-900/90 backdrop-blur-sm border border-white/15 rounded-xl p-1 shadow-xl overflow-x-auto max-w-[95vw]">
          {SHAPE_LIST.map((item) => {
            const isSelected = item.id === selectedShape;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundManager.playSelect();
                  onSelectShape(item.id);
                }}
                title={`${item.name}: ${item.description}`}
                className={`min-h-[40px] px-2 py-1 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-emerald-400 text-slate-950 font-semibold'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <ShapeSilhouette shape={item.id} active={isSelected} />
                <span className="text-[9px] leading-none whitespace-nowrap">{item.shortName}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Boneca de Alvenaria options: Side (Lado) & Width Size (Tam) */}
      {!orientationOnly && selectedShape === BlockShape.BONECA && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 bg-slate-950/85 backdrop-blur-sm border border-white/15 rounded-lg px-2 py-1 text-[10px] sm:text-[11px] text-slate-200 shadow max-w-[95vw]">
          <div className="flex items-center gap-1">
            <span className="text-slate-400 font-medium">Lado:</span>
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'left', label: 'Esq' },
                { id: 'right', label: 'Dir' },
                { id: 'both', label: 'Ambos' },
              ] as { id: NibSideMode; label: string }[]
            ).map((opt) => {
              const isSelected = nibSideMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    onSelectNibSideMode(opt.id);
                  }}
                  className={`px-1.5 py-0.5 rounded border transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300 font-semibold'
                      : 'bg-slate-800/90 border-white/15 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">|</span>

          <div className="flex items-center gap-1">
            <span className="text-slate-400 font-medium">Tam:</span>
            {NIB_SIZE_OPTIONS.map((opt) => {
              const isSelected = nibSize === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundManager.playSelect();
                    onSelectNibSize(opt.id);
                  }}
                  className={`px-1.5 py-0.5 rounded border transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-sky-400 text-slate-950 border-sky-300 font-semibold'
                      : 'bg-slate-800/90 border-white/15 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
