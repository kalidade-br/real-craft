import { Paintbrush, Palette } from 'lucide-react';
import { soundManager } from '../game/sound';

export interface PaintColorPreset {
  name: string;
  hex: string;
}

export const PAINT_PRESETS: PaintColorPreset[] = [
  { name: 'Branco Gelo', hex: '#f8fafc' },
  { name: 'Creme Areia', hex: '#efe6d5' },
  { name: 'Cru Mineral', hex: '#d6cfc2' },
  { name: 'Cinza Claro', hex: '#cbd5e1' },
  { name: 'Grafite', hex: '#475569' },
  { name: 'Preto Fosco', hex: '#1e293b' },
  { name: 'Amarelo Ocre', hex: '#eab308' },
  { name: 'Laranja Terracota', hex: '#ea580c' },
  { name: 'Pêssego', hex: '#fab99b' },
  { name: 'Vermelho Tijolo', hex: '#dc2626' },
  { name: 'Rosa Antigo', hex: '#ec4899' },
  { name: 'Verde Sálvia', hex: '#22c55e' },
  { name: 'Azul Sereno', hex: '#0ea5e9' },
  { name: 'Azul Royal', hex: '#2563eb' },
];

interface PaintBarProps {
  selectedColor: string;
  onSelectColor: (hex: string) => void;
}

export function PaintBar({ selectedColor, onSelectColor }: PaintBarProps) {
  const activePreset = PAINT_PRESETS.find((p) => p.hex.toLowerCase() === selectedColor.toLowerCase());

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="pointer-events-auto flex items-center gap-1 bg-slate-950/82 border border-white/15 rounded-lg px-1.5 py-1 shadow-lg overflow-x-auto max-w-full"
    >
      <Paintbrush className="w-3 h-3 text-amber-300 shrink-0" />
      <span className="text-[10px] font-semibold text-white whitespace-nowrap hidden md:inline pr-0.5">
        {activePreset ? activePreset.name : selectedColor.toUpperCase()}
      </span>
      {PAINT_PRESETS.map((preset) => {
        const isSelected = preset.hex.toLowerCase() === selectedColor.toLowerCase();
        return (
          <button
            key={preset.hex}
            type="button"
            onClick={() => {
              soundManager.playSelect();
              onSelectColor(preset.hex);
            }}
            title={preset.name}
            aria-label={`Selecionar cor ${preset.name}`}
            className={`w-5 h-5 sm:w-6 sm:h-6 rounded shrink-0 overflow-hidden border transition-transform ${
              isSelected
                ? 'border-white scale-110 ring-1 ring-emerald-400'
                : 'border-white/25 hover:scale-105 hover:border-white/60'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-full h-full block" aria-hidden="true">
              <rect width="24" height="24" fill={preset.hex} />
            </svg>
          </button>
        );
      })}

      <label
        title="Escolher qualquer cor personalizada"
        className="relative flex items-center gap-1 px-1.5 h-5 sm:h-6 rounded bg-slate-800 hover:bg-slate-700 border border-white/20 text-slate-100 text-[10px] font-medium cursor-pointer shrink-0 transition-colors"
      >
        <Palette className="w-3 h-3 text-emerald-300" />
        <span className="whitespace-nowrap hidden sm:inline">Cor</span>
        <input
          type="color"
          value={selectedColor}
          onChange={(e) => onSelectColor(e.target.value)}
          aria-label="Cor personalizada de tinta"
          className="sr-only"
        />
      </label>
    </div>
  );
}
