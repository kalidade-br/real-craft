import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Gauge, Layers, Sparkles } from 'lucide-react';
import {
  ChunkRuntimeStats,
  detectMatchingPreset,
  FPS_CAP_OPTIONS,
  GRAPHICS_PRESETS,
  GraphicsPreset,
  GraphicsSettings,
  RESOLUTION_SCALE_OPTIONS,
  ResolutionScale,
  TargetFpsCap,
} from '../game/graphicsSettings';

interface GraphicsSettingsPanelProps {
  settings: GraphicsSettings;
  onChange: (next: GraphicsSettings) => void;
  getStats?: () => ChunkRuntimeStats | null;
}

const PRESET_BUTTONS: { id: Exclude<GraphicsPreset, 'custom'>; label: string; hint: string }[] = [
  { id: 'eco', label: 'Eco', hint: 'Anti-lag' },
  { id: 'balanced', label: 'Equilibrado', hint: 'Padrão' },
  { id: 'high', label: 'Alto', hint: 'Bonito' },
  { id: 'ultra', label: 'Máximo', hint: 'Distante' },
];

export function GraphicsSettingsPanel({ settings, onChange, getStats }: GraphicsSettingsPanelProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [stats, setStats] = useState<ChunkRuntimeStats | null>(() => getStats?.() ?? null);

  useEffect(() => {
    if (!getStats) return;
    setStats(getStats());
    const id = window.setInterval(() => {
      setStats(getStats());
    }, 600);
    return () => window.clearInterval(id);
  }, [getStats]);

  const activePreset = detectMatchingPreset(settings);
  const chunkGridSide = settings.renderRadius * 2 + 1;
  const maxActiveChunks = chunkGridSide * chunkGridSide;
  const viewMeters = settings.renderRadius * 16;

  const updateField = <K extends keyof GraphicsSettings>(key: K, value: GraphicsSettings[K]) => {
    const draft: GraphicsSettings = { ...settings, [key]: value };
    draft.preset = detectMatchingPreset(draft);
    onChange(draft);
  };

  const applyPreset = (presetId: Exclude<GraphicsPreset, 'custom'>) => {
    onChange({ ...GRAPHICS_PRESETS[presetId] });
  };

  return (
    <div className="bg-slate-950/60 border border-white/10 rounded-xl p-3.5 mb-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
          <div>
            <div className="text-xs font-semibold text-white">Chunks e Desempenho</div>
            <div className="text-[11px] text-slate-400">
              Ajuste o carregamento para reduzir travamentos
            </div>
          </div>
        </div>
        {stats && (
          <div className="text-right font-mono-tabular shrink-0">
            <div className="text-xs font-semibold text-emerald-300">{stats.fps} FPS</div>
            <div className="text-[10px] text-slate-400">
              {stats.visibleChunks}/{maxActiveChunks} chunks
            </div>
          </div>
        )}
      </div>

      {/* Presets */}
      <div className="grid grid-cols-4 gap-1.5 mb-3.5">
        {PRESET_BUTTONS.map((p) => {
          const active = activePreset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`py-1.5 px-1 rounded-lg border text-center transition-colors ${
                active
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-semibold'
                  : 'bg-slate-900/90 text-slate-300 border-white/10 hover:text-white hover:bg-white/10'
              }`}
            >
              <div className="text-[11px] leading-tight">{p.label}</div>
              <div className={`text-[9px] leading-tight ${active ? 'text-slate-900/80' : 'text-slate-500'}`}>
                {p.hint}
              </div>
            </button>
          );
        })}
      </div>

      {/* Chunk Render Distance Slider */}
      <div className="mb-3">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-slate-300 font-medium">Distância de Chunks</span>
          <span className="font-mono-tabular text-emerald-300 text-[11px]">
            {settings.renderRadius} chunks · {chunkGridSide}×{chunkGridSide} ({viewMeters}m)
          </span>
        </div>
        <input
          type="range"
          min={2}
          max={8}
          step={1}
          value={settings.renderRadius}
          onChange={(e) => updateField('renderRadius', Number(e.target.value))}
          className="w-full accent-emerald-400 cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
          <span>2 (Ultra leve)</span>
          <span>5 (Padrão)</span>
          <span>8 (Longe)</span>
        </div>
      </div>

      {/* Resolution Scale + FPS Cap */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
        <div>
          <div className="text-[11px] font-medium text-slate-400 mb-1.5">Resolução 3D</div>
          <div className="flex items-center gap-1 p-0.5 bg-slate-900 rounded-lg border border-white/10">
            {RESOLUTION_SCALE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateField('resolutionScale', opt.value as ResolutionScale)}
                className={`flex-1 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  settings.resolutionScale === opt.value
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-slate-400 mb-1.5 flex items-center gap-1">
            <Gauge className="w-3 h-3 text-slate-400" />
            <span>Limite de FPS</span>
          </div>
          <div className="flex items-center gap-1 p-0.5 bg-slate-900 rounded-lg border border-white/10">
            {FPS_CAP_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateField('targetFpsCap', opt.value as TargetFpsCap)}
                className={`flex-1 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                  settings.targetFpsCap === opt.value
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Visual Toggles */}
      <div className="grid grid-cols-2 gap-1.5 mb-2.5">
        <ToggleChip
          label="Grama 3D"
          active={settings.grassTufts}
          onClick={() => updateField('grassTufts', !settings.grassTufts)}
        />
        <ToggleChip
          label="Sombras lâmpadas"
          active={settings.lampShadows}
          onClick={() => updateField('lampShadows', !settings.lampShadows)}
        />
        <ToggleChip
          label="Ocultar móveis longe"
          active={settings.furnitureCulling}
          onClick={() => updateField('furnitureCulling', !settings.furnitureCulling)}
        />
        <ToggleChip
          label="Neblina horizonte"
          active={settings.fogEnabled}
          onClick={() => updateField('fogEnabled', !settings.fogEnabled)}
        />
      </div>

      {/* Collapsible Advanced Chunk Streaming Controls */}
      <button
        type="button"
        onClick={() => setAdvancedOpen((v) => !v)}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-300 transition-colors"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          <span>Ajuste fino de streaming ({activePreset === 'custom' ? 'Personalizado' : PRESET_BUTTONS.find((p) => p.id === activePreset)?.label})</span>
        </span>
        {advancedOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {advancedOpen && (
        <div className="mt-2.5 pt-2.5 border-t border-white/10 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Geração / quadro</span>
                <span className="font-mono-tabular text-slate-200">{settings.maxGenPerFrame}</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={settings.maxGenPerFrame}
                onChange={(e) => updateField('maxGenPerFrame', Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Malhas / quadro</span>
                <span className="font-mono-tabular text-slate-200">{settings.maxMeshPerFrame}</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={settings.maxMeshPerFrame}
                onChange={(e) => updateField('maxMeshPerFrame', Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Orçamento / quadro</span>
                <span className="font-mono-tabular text-slate-200">{settings.chunkBuildBudgetMs} ms</span>
              </div>
              <input
                type="range"
                min={2}
                max={16}
                step={1}
                value={settings.chunkBuildBudgetMs}
                onChange={(e) => updateField('chunkBuildBudgetMs', Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Luzes dinâmicas</span>
                <span className="font-mono-tabular text-slate-200">{settings.maxActiveLamps}</span>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                step={1}
                value={settings.maxActiveLamps}
                onChange={(e) => updateField('maxActiveLamps', Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <ToggleChip
              label="Nuvens no céu"
              active={settings.cloudsEnabled}
              onClick={() => updateField('cloudsEnabled', !settings.cloudsEnabled)}
            />
            {stats && (
              <div className="text-[10px] font-mono-tabular text-slate-400 text-right">
                Memória: {stats.loadedChunks} · Fila: {stats.dirtyChunks + stats.pendingGen}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
        active
          ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
          : 'bg-slate-900/70 border-white/10 text-slate-400 hover:text-slate-200'
      }`}
    >
      <span className="truncate">{label}</span>
      <span
        className={`w-2 h-2 rounded-full shrink-0 ${active ? 'bg-emerald-400' : 'bg-slate-600'}`}
      />
    </button>
  );
}
