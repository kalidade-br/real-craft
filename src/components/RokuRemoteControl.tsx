import { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FastForward,
  Hand,
  Home,
  Minimize2,
  Play,
  Power,
  Rewind,
  RotateCcw,
  Star,
  Tv,
  Volume1,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import { RokuCommand } from '../game/rokuTypes';

interface RokuRemoteControlProps {
  tvOn: boolean;
  zoomLevel: 0 | 1 | 2;
  interactWithTv: boolean;
  onCommand: (cmd: RokuCommand) => void;
  onCycleZoom: () => void;
  onToggleInteractTv: () => void;
  onClose: () => void;
}

export function RokuRemoteControl({
  tvOn,
  zoomLevel,
  interactWithTv,
  onCommand,
  onCycleZoom,
  onToggleInteractTv,
  onClose,
}: RokuRemoteControlProps) {
  const [minimized, setMinimized] = useState(false);

  const send = (cmd: RokuCommand) => onCommand(cmd);

  if (minimized) {
    return (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-zinc-950/90 backdrop-blur-md border border-white/20 p-1.5 shadow-2xl"
      >
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="flex items-center gap-1.5 rounded-full bg-purple-600 hover:bg-purple-500 active:scale-95 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
        >
          <Tv className="w-3.5 h-3.5" />
          <span>Controle Roku</span>
        </button>
        <button
          type="button"
          onClick={onCycleZoom}
          title="Zoom na tela da TV (Z)"
          className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
            zoomLevel > 0 ? 'bg-amber-400 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-white'
          }`}
        >
          <ZoomIn className="w-3.5 h-3.5" />
          <span>{zoomLevel === 0 ? 'Zoom' : zoomLevel === 1 ? '1.6x' : '2.4x'}</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar controle"
          className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="pointer-events-auto flex flex-col items-end gap-1.5 select-none"
    >
      {/* Compact quick toolbar above the remote */}
      <div className="flex items-center gap-1 rounded-full bg-zinc-950/88 backdrop-blur-md border border-white/15 px-2 py-1 shadow-lg">
        <button
          type="button"
          onClick={onCycleZoom}
          title="Dar zoom na tela da TV (Tecla Z)"
          className={`flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
            zoomLevel > 0 ? 'bg-amber-400 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-white'
          }`}
        >
          <ZoomIn className="w-3 h-3" />
          <span>{zoomLevel === 0 ? 'Zoom' : zoomLevel === 1 ? '1.6x' : '2.4x'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleInteractTv}
          title="Tocar diretamente na tela da TV"
          className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            interactWithTv ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-white'
          }`}
        >
          <Hand className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => setMinimized(true)}
          title="Recolher controle"
          className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center cursor-pointer"
        >
          <Minimize2 className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onClose}
          title="Fechar controle"
          className="w-6 h-6 rounded-full bg-white/10 hover:bg-rose-500/80 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {/* Physical Roku TV Remote Shell (faithful to reference photo!) */}
      <div
        className="w-[152px] sm:w-[164px] rounded-[34px] px-3 py-3.5 flex flex-col gap-2 shadow-[0_20px_50px_rgba(0,0,0,0.75)] border border-white/12 max-h-[76vh] overflow-y-auto"
        style={{
          background: 'linear-gradient(145deg, #3a3d42 0%, #242629 38%, #181a1d 100%)',
          boxShadow: 'inset 0 2px 3px rgba(255,255,255,0.12), inset 0 -4px 10px rgba(0,0,0,0.55), 0 18px 40px rgba(0,0,0,0.7)',
        }}
      >
        {/* Status IR LED dot */}
        <div className="flex justify-center -mt-1.5 mb-0.5">
          <span
            className={`w-1.5 h-1.5 rounded-full transition-colors ${
              tvOn ? 'bg-purple-400 shadow-[0_0_6px_#c084fc]' : 'bg-rose-600/80'
            }`}
          />
        </div>

        {/* Row 1: Power & GUIDE */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => send({ type: 'power' })}
            title={tvOn ? 'Desligar TV' : 'Ligar TV'}
            className="h-7 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 shadow-[inset_0_1px_1px_rgba(255,255,255,0.15),0_2px_3px_rgba(0,0,0,0.6)] flex items-center justify-center cursor-pointer"
          >
            <Power className="w-3.5 h-3.5 text-rose-500" />
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'guide' })}
            title="Guia de TV"
            className="h-7 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 shadow-[inset_0_1px_1px_rgba(255,255,255,0.15),0_2px_3px_rgba(0,0,0,0.6)] text-[9px] font-bold tracking-wider text-white/95 flex items-center justify-center cursor-pointer"
          >
            GUIDE
          </button>
        </div>

        {/* Row 2: NETFLIX & Disney+ */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => send({ type: 'app', appId: 'netflix' })}
            title="Abrir Netflix"
            className="h-7 rounded-full bg-white hover:bg-zinc-100 active:scale-95 shadow-[0_2px_4px_rgba(0,0,0,0.55)] text-[9px] font-black tracking-tight text-[#e50914] flex items-center justify-center cursor-pointer"
          >
            NETFLIX
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'app', appId: 'disney' })}
            title="Abrir Disney+"
            className="h-7 rounded-full bg-gradient-to-br from-[#5b21b6] to-[#3b0764] hover:brightness-110 active:scale-95 border border-purple-300/20 shadow-[0_2px_4px_rgba(0,0,0,0.55)] text-[10px] font-extrabold italic text-white flex items-center justify-center cursor-pointer"
          >
            Disney+
          </button>
        </div>

        {/* Row 3: Apple tv+ & globoplay */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => send({ type: 'app', appId: 'appletv' })}
            title="Abrir Apple TV+"
            className="h-7 rounded-full bg-[#181a1d] hover:bg-[#23262b] active:scale-95 border border-white/10 shadow-[0_2px_4px_rgba(0,0,0,0.55)] text-[10px] font-bold text-white flex items-center justify-center cursor-pointer"
          >
            tv+
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'app', appId: 'globoplay' })}
            title="Abrir Globoplay"
            className="h-7 rounded-full bg-gradient-to-br from-[#c2410c] to-[#7c2d12] hover:brightness-110 active:scale-95 border border-orange-300/20 shadow-[0_2px_4px_rgba(0,0,0,0.55)] text-[9px] font-extrabold text-white lowercase flex items-center justify-center cursor-pointer"
          >
            globoplay
          </button>
        </div>

        {/* Row 4: Back & Home */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => send({ type: 'back' })}
            title="Voltar"
            className="h-7 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 shadow-[inset_0_1px_1px_rgba(255,255,255,0.15),0_2px_3px_rgba(0,0,0,0.6)] text-white flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'home' })}
            title="Tela inicial Roku"
            className="h-7 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 shadow-[inset_0_1px_1px_rgba(255,255,255,0.15),0_2px_3px_rgba(0,0,0,0.6)] text-white flex items-center justify-center cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Main Cluster: Volume Rocker | Signature Purple D-Pad | Channel Rocker */}
        <div className="flex items-center justify-between gap-1 py-1">
          {/* Volume Rocker (Left) */}
          <div className="flex flex-col w-7 h-[86px] rounded-full bg-[#2a2d32] border border-white/8 shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_2px_4px_rgba(0,0,0,0.6)] overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => send({ type: 'vol', delta: 8 })}
              title="Aumentar volume"
              className="flex-1 hover:bg-white/10 active:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
            <div className="h-px bg-white/10" />
            <button
              type="button"
              onClick={() => send({ type: 'vol', delta: -8 })}
              title="Diminuir volume"
              className="flex-1 hover:bg-white/10 active:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <Volume1 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Signature Purple Roku D-Pad */}
          <div className="relative w-[78px] h-[78px] shrink-0">
            {/* Vertical bar */}
            <div className="absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-[28px] rounded-[9px] bg-gradient-to-b from-[#8b5cf6] via-[#7c3aed] to-[#6d28d9] shadow-[0_3px_8px_rgba(0,0,0,0.55),inset_0_1px_2px_rgba(255,255,255,0.3)]" />
            {/* Horizontal bar */}
            <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-[28px] rounded-[9px] bg-gradient-to-r from-[#8b5cf6] via-[#7c3aed] to-[#6d28d9] shadow-[0_3px_8px_rgba(0,0,0,0.55),inset_0_1px_2px_rgba(255,255,255,0.3)]" />
            {/* Up */}
            <button
              type="button"
              onClick={() => send({ type: 'up' })}
              aria-label="Cima"
              className="absolute top-0 left-1/2 -translate-x-1/2 w-[28px] h-[25px] flex items-center justify-center text-white/95 hover:text-white active:scale-90 cursor-pointer rounded-t-[9px]"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            {/* Down */}
            <button
              type="button"
              onClick={() => send({ type: 'down' })}
              aria-label="Baixo"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[28px] h-[25px] flex items-center justify-center text-white/95 hover:text-white active:scale-90 cursor-pointer rounded-b-[9px]"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            {/* Left */}
            <button
              type="button"
              onClick={() => send({ type: 'left' })}
              aria-label="Esquerda"
              className="absolute left-0 top-1/2 -translate-y-1/2 w-[25px] h-[28px] flex items-center justify-center text-white/95 hover:text-white active:scale-90 cursor-pointer rounded-l-[9px]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {/* Right */}
            <button
              type="button"
              onClick={() => send({ type: 'right' })}
              aria-label="Direita"
              className="absolute right-0 top-1/2 -translate-y-1/2 w-[25px] h-[28px] flex items-center justify-center text-white/95 hover:text-white active:scale-90 cursor-pointer rounded-r-[9px]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {/* Center OK */}
            <button
              type="button"
              onClick={() => send({ type: 'ok' })}
              title="OK / Selecionar"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[28px] h-[28px] rounded-full bg-[#6d28d9] hover:bg-[#7c3aed] active:scale-90 border border-white/25 text-[9px] font-black text-white flex items-center justify-center shadow-inner cursor-pointer"
            >
              OK
            </button>
          </div>

          {/* Channel Rocker (Right) */}
          <div className="flex flex-col w-7 h-[86px] rounded-full bg-[#2a2d32] border border-white/8 shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_2px_4px_rgba(0,0,0,0.6)] overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => send({ type: 'ch', delta: 1 })}
              title="Próximo canal"
              className="flex-1 hover:bg-white/10 active:bg-white/20 flex items-center justify-center text-white text-sm font-bold cursor-pointer"
            >
              +
            </button>
            <div className="h-px bg-white/10" />
            <button
              type="button"
              onClick={() => send({ type: 'ch', delta: -1 })}
              title="Canal anterior"
              className="flex-1 hover:bg-white/10 active:bg-white/20 flex items-center justify-center text-white text-base font-bold cursor-pointer"
            >
              −
            </button>
          </div>
        </div>

        {/* Utility Row: Replay | Mute | Options (*) */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => send({ type: 'replay' })}
            title="Voltar 10s / Canal anterior"
            className="h-6 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'mute' })}
            title="Mudo"
            className="h-6 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-white flex items-center justify-center cursor-pointer"
          >
            <VolumeX className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'options' })}
            title="Opções (*)"
            className="h-6 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-white flex items-center justify-center cursor-pointer"
          >
            <Star className="w-3 h-3 fill-white" />
          </button>
        </div>

        {/* Transport Row: Rewind | Play/Pause | Fast Forward */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => send({ type: 'rewind' })}
            title="Retroceder 15s"
            className="h-7 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-white flex items-center justify-center cursor-pointer"
          >
            <Rewind className="w-3 h-3 fill-white" />
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'playpause' })}
            title="Reproduzir / Pausar"
            className="h-7 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-white flex items-center justify-center cursor-pointer"
          >
            <Play className="w-3 h-3 fill-white" />
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'ffwd' })}
            title="Avançar 15s"
            className="h-7 rounded-full bg-[#2e3136] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-white flex items-center justify-center cursor-pointer"
          >
            <FastForward className="w-3 h-3 fill-white" />
          </button>
        </div>

        {/* Color Dots Row (Red=YouTube, Green=Zoom, Yellow=LED, Blue=Pesquisar) */}
        <div className="grid grid-cols-4 gap-2 px-1 py-0.5">
          <button
            type="button"
            onClick={() => send({ type: 'color', color: 'red' })}
            title="YouTube"
            className="h-4 rounded-full bg-[#dc2626] hover:brightness-110 active:scale-90 shadow cursor-pointer"
          />
          <button
            type="button"
            onClick={() => send({ type: 'color', color: 'green' })}
            title="Zoom da Tela"
            className="h-4 rounded-full bg-[#16a34a] hover:brightness-110 active:scale-90 shadow cursor-pointer"
          />
          <button
            type="button"
            onClick={() => send({ type: 'color', color: 'yellow' })}
            title="LED do Painel / Modo de Imagem"
            className="h-4 rounded-full bg-[#eab308] hover:brightness-110 active:scale-90 shadow cursor-pointer"
          />
          <button
            type="button"
            onClick={() => send({ type: 'color', color: 'blue' })}
            title="Pesquisar (Teclado na TV)"
            className="h-4 rounded-full bg-[#2563eb] hover:brightness-110 active:scale-90 shadow cursor-pointer"
          />
        </div>

        {/* Numeric Keypad 1-9, EXIT, 0, • */}
        <div className="grid grid-cols-3 gap-1.5 pt-0.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => send({ type: 'digit', value: digit })}
              className="h-6 rounded-full bg-[#2c2f34] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-[11px] font-semibold text-white flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_1px_2px_rgba(0,0,0,0.6)] cursor-pointer"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => send({ type: 'exit' })}
            title="Sair"
            className="h-6 rounded-full bg-[#2c2f34] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-[8px] font-bold tracking-tight text-white flex items-center justify-center cursor-pointer"
          >
            EXIT
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'digit', value: '0' })}
            className="h-6 rounded-full bg-[#2c2f34] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-[11px] font-semibold text-white flex items-center justify-center cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => send({ type: 'dot' })}
            title="Info / Ponto"
            className="h-6 rounded-full bg-[#2c2f34] hover:bg-[#3a3e44] active:scale-95 border border-white/8 text-sm font-black text-white flex items-center justify-center leading-none cursor-pointer"
          >
            •
          </button>
        </div>
      </div>
    </div>
  );
}
