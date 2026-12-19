import {
  ChevronLeft,
  ChevronRight,
  Hand,
  Maximize2,
  Play,
  Power,
  Sparkles,
  Tv,
  Volume1,
  Volume2,
  X,
} from 'lucide-react';
import { LED_MODES, TV_CHANNELS } from '../game/furniture';
import { TvRemoteInfo } from '../game/VoxelEngine';

interface TvRemoteBarProps {
  remote: TvRemoteInfo;
  interactWithTv: boolean;
  onToggleInteractTv: () => void;
  onTogglePower: () => void;
  onSelectChannel: (channel: number) => void;
  onCycleChannel: (dir: 1 | -1) => void;
  onAdjustVolume: (delta: number) => void;
  onCycleLed: () => void;
  onOpenYouTube: () => void;
  onOpenYouTubeFullscreen: () => void;
  onClose: () => void;
}

export function TvRemoteBar({
  remote,
  interactWithTv,
  onToggleInteractTv,
  onTogglePower,
  onSelectChannel,
  onCycleChannel,
  onAdjustVolume,
  onCycleLed,
  onOpenYouTube,
  onOpenYouTubeFullscreen,
  onClose,
}: TvRemoteBarProps) {
  const activeChannel = TV_CHANNELS[remote.channel] ?? TV_CHANNELS[0];
  const ledInfo = LED_MODES.find((m) => m.id === remote.ledMode) ?? LED_MODES[0];

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="pointer-events-auto flex flex-col gap-1.5 rounded-xl bg-slate-950/90 backdrop-blur-md border border-white/20 px-3 py-2 shadow-2xl max-w-[94vw]"
    >
      {/* Top row: TV name, power, volume, LED (if panel), close */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <Tv className={`w-4 h-4 shrink-0 ${remote.tvOn ? 'text-sky-400' : 'text-slate-500'}`} />
          <span className="text-xs font-semibold text-white truncate max-w-[140px] sm:max-w-[220px]">
            {remote.tvOn
              ? remote.youtubeTitle || activeChannel.name
              : 'TV Desligada'}
          </span>
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={onOpenYouTube}
            title="Buscar milhares de vídeos no YouTube"
            className="flex items-center gap-1 rounded-lg bg-red-600 hover:bg-red-500 active:scale-95 px-2.5 py-1 text-[11px] font-bold text-white transition-all cursor-pointer"
          >
            <Play className="w-3 h-3 fill-white" />
            <span>YouTube</span>
          </button>

          {remote.tvOn && remote.youtubeId && (
            <>
              <button
                type="button"
                onClick={onToggleInteractTv}
                title="Clicar direto no player da TV 3D"
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  interactWithTv
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <Hand className="w-3 h-3" />
                <span className="hidden sm:inline">{interactWithTv ? 'Mover Câmera' : 'Tocar Tela'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenYouTubeFullscreen}
                title="Abrir vídeo em Tela Cheia"
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onTogglePower}
            title={remote.tvOn ? 'Desligar TV' : 'Ligar TV'}
            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              remote.tvOn
                ? 'bg-emerald-500/90 hover:bg-emerald-400 text-slate-950'
                : 'bg-rose-500/90 hover:bg-rose-400 text-white'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{remote.tvOn ? 'Ligada' : 'Ligar'}</span>
          </button>

          <button
            type="button"
            onClick={() => onCycleChannel(-1)}
            aria-label="Canal anterior"
            className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onCycleChannel(1)}
            aria-label="Próximo canal"
            className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-0.5 rounded-lg bg-white/5 border border-white/10 px-1 py-0.5">
            <button
              type="button"
              onClick={() => onAdjustVolume(-10)}
              aria-label="Diminuir volume"
              className="w-6 h-6 rounded hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <Volume1 className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-tabular text-[10px] font-semibold text-slate-200 w-7 text-center">
              {remote.volume}
            </span>
            <button
              type="button"
              onClick={() => onAdjustVolume(10)}
              aria-label="Aumentar volume"
              className="w-6 h-6 rounded hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {remote.hasLed && (
            <button
              type="button"
              onClick={onCycleLed}
              title={`Alterar LED (${ledInfo.label})`}
              className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-[11px] font-medium text-white transition-colors cursor-pointer"
            >
              <Sparkles className="w-3 h-3" style={{ color: remote.ledMode === 'off' ? '#94a3b8' : ledInfo.hex }} />
              <span className="hidden sm:inline">LED</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar controle"
            className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick channel / app buttons */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
        {TV_CHANNELS.map((ch) => {
          const isActive = remote.tvOn && remote.channel === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => onSelectChannel(ch.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/8 hover:bg-white/18 text-slate-200'
              }`}
            >
              {ch.short}
            </button>
          );
        })}
      </div>
    </div>
  );
}
