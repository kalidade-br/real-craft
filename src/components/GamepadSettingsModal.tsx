import { useEffect, useRef, useState } from 'react';
import { Gamepad2, RotateCcw, Vibrate, X } from 'lucide-react';
import { soundManager } from '../game/sound';
import {
  captureGamepadBaseline,
  createDefaultGamepadConfig,
  detectLabelStyleFromName,
  detectNewGamepadBinding,
  GAMEPAD_ACTION_GROUPS,
  GAMEPAD_ACTIONS,
  GamepadAction,
  GamepadBaseline,
  GamepadConfig,
  GamepadPresetId,
  getBindingLabel,
  getConnectedGamepads,
  getPresetBindings,
  triggerGamepadRumble,
} from '../game/gamepad';

interface GamepadSettingsPanelProps {
  config: GamepadConfig;
  onChange: (next: GamepadConfig) => void;
  compact?: boolean;
}

export function GamepadSettingsPanel({ config, onChange, compact = false }: GamepadSettingsPanelProps) {
  const [connectedName, setConnectedName] = useState<string>('');
  const [buttonCount, setButtonCount] = useState(0);
  const [axisCount, setAxisCount] = useState(0);
  const [pressedButtons, setPressedButtons] = useState<number[]>([]);
  const [axes, setAxes] = useState<number[]>([]);
  const [listeningAction, setListeningAction] = useState<GamepadAction | null>(null);
  const [activePreset, setActivePreset] = useState<GamepadPresetId | null>(
    config.labelStyle === 'playstation' ? 'playstation' : 'xbox'
  );
  const baselineRef = useRef<GamepadBaseline | null>(null);
  const configRef = useRef(config);
  configRef.current = config;

  // Poll connected gamepad live state for visualizer & click-to-remap capture
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const gps = getConnectedGamepads();
      const gp = gps[0] ?? null;

      if (gp) {
        setConnectedName((cur) => (cur === gp.id ? cur : gp.id));
        setButtonCount(gp.buttons.length);
        setAxisCount(gp.axes.length);

        const activeBtns: number[] = [];
        for (let i = 0; i < gp.buttons.length; i++) {
          if (gp.buttons[i].pressed || gp.buttons[i].value > 0.45) {
            activeBtns.push(i);
          }
        }
        setPressedButtons(activeBtns);
        setAxes(gp.axes.slice(0, 6).map((a) => (Math.abs(a) < 0.05 ? 0 : Number(a.toFixed(2)))));

        if (listeningAction) {
          if (!baselineRef.current) {
            baselineRef.current = captureGamepadBaseline(gp);
          } else {
            const detected = detectNewGamepadBinding(gp, baselineRef.current);
            if (detected) {
              const next: GamepadConfig = {
                ...configRef.current,
                labelStyle: detectLabelStyleFromName(gp.id),
                bindings: {
                  ...configRef.current.bindings,
                  [listeningAction]: detected,
                },
              };
              onChange(next);
              setActivePreset(null);
              setListeningAction(null);
              baselineRef.current = null;
              triggerGamepadRumble(90, 0.35, 0.25);
            }
          }
        }
      } else {
        setConnectedName('');
        setButtonCount(0);
        setAxisCount(0);
        setPressedButtons([]);
        setAxes([]);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [listeningAction, onChange]);

  const startListening = (action: GamepadAction) => {
    if (listeningAction === action) {
      setListeningAction(null);
      baselineRef.current = null;
      return;
    }
    const gp = getConnectedGamepads()[0];
    baselineRef.current = gp ? captureGamepadBaseline(gp) : null;
    setListeningAction(action);
  };

  const clearBinding = (action: GamepadAction) => {
    onChange({
      ...config,
      bindings: { ...config.bindings, [action]: null },
    });
  };

  const applyPreset = (preset: GamepadPresetId) => {
    const labelStyle: GamepadConfig['labelStyle'] =
      preset === 'playstation' ? 'playstation' : 'xbox';
    setActivePreset(preset);
    onChange({
      ...config,
      labelStyle,
      bindings: getPresetBindings(preset),
    });
    triggerGamepadRumble(70, 0.3, 0.2);
  };

  const resetAll = () => {
    setListeningAction(null);
    setActivePreset('xbox');
    baselineRef.current = null;
    onChange(createDefaultGamepadConfig());
  };

  const lx = axes[0] ?? 0;
  const ly = axes[1] ?? 0;
  const rx = axes[2] ?? 0;
  const ry = axes[3] ?? 0;

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      {/* Connection Status Card */}
      <div
        className={`rounded-xl border-2 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          connectedName
            ? 'bg-emerald-950/45 border-emerald-500/60'
            : 'bg-[#232833] border-[#3a4252]'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-lg border-2 flex items-center justify-center shrink-0 ${
              connectedName
                ? 'bg-emerald-500/20 border-emerald-400/70 text-lime-300'
                : 'bg-slate-800 border-slate-600 text-slate-400'
            }`}
          >
            <Gamepad2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  connectedName ? 'bg-lime-400 animate-pulse' : 'bg-slate-500'
                }`}
              />
              <span className="font-display text-sm font-bold text-white truncate">
                {connectedName ? 'Controle USB / Bluetooth Conectado' : 'Nenhum controle detectado'}
              </span>
            </div>
            <p className="text-[11px] text-slate-300/90 mt-0.5 truncate">
              {connectedName
                ? `${connectedName} · ${buttonCount} botões · ${axisCount} eixos`
                : 'Plugue seu controle USB (ou Bluetooth) e aperte qualquer botão para ativar.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => onChange({ ...config, enabled: !config.enabled })}
            className={`min-h-[40px] px-3 rounded-lg border-2 text-xs font-bold uppercase transition-colors ${
              config.enabled
                ? 'bg-[#3c8527] border-[#63c142] text-white'
                : 'bg-[#3b404c] border-[#5f6778] text-slate-300'
            }`}
          >
            {config.enabled ? 'Ativo' : 'Desativado'}
          </button>
          {connectedName && (
            <button
              type="button"
              onClick={() => triggerGamepadRumble(260, 0.7, 0.5)}
              className="min-h-[40px] px-3 rounded-lg bg-[#3b404c] hover:bg-[#4b5263] border-2 border-[#5f6778] text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <Vibrate className="w-3.5 h-3.5 text-amber-300" />
              <span>Vibrar</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Analog Sticks & Buttons Visualizer */}
      {connectedName && (
        <div className="bg-[#161920] border-2 border-[#303746] rounded-xl p-3 flex flex-col sm:flex-row items-center gap-4">
          <div className="flex items-center gap-4 shrink-0">
            {[
              { title: 'Esq (Mover)', x: lx, y: ly },
              { title: 'Dir (Olhar)', x: rx, y: ry },
            ].map((stick) => (
              <div key={stick.title} className="flex flex-col items-center gap-1">
                <div className="relative w-14 h-14 rounded-full bg-[#232833] border-2 border-[#475063]">
                  <div className="absolute left-1/2 top-0 h-full w-px bg-white/10" />
                  <div className="absolute top-1/2 left-0 w-full h-px bg-white/10" />
                  <div
                    className="absolute w-4 h-4 rounded-full bg-lime-400 border border-emerald-950 shadow -translate-x-1/2 -translate-y-1/2 transition-none"
                    style={{
                      left: `${50 + Math.max(-1, Math.min(1, stick.x)) * 38}%`,
                      top: `${50 + Math.max(-1, Math.min(1, stick.y)) * 38}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] font-mono-tabular text-slate-400">{stick.title}</span>
              </div>
            ))}
          </div>

          <div className="flex-1 w-full min-w-0">
            <div className="text-[10px] uppercase font-semibold text-slate-400 mb-1.5">
              Botões pressionados agora
            </div>
            <div className="flex flex-wrap gap-1.5 min-h-[28px] items-center">
              {pressedButtons.length === 0 ? (
                <span className="text-[11px] text-slate-500">
                  Aperte qualquer botão ou mova as setas/analógicos para testar...
                </span>
              ) : (
                pressedButtons.map((idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded bg-lime-400 text-slate-950 font-mono-tabular text-[11px] font-bold"
                  >
                    B{idx}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Presets */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-display font-bold uppercase text-slate-200">
            Perfis Prontos
          </span>
          <button
            type="button"
            onClick={resetAll}
            className="text-[11px] text-amber-300 hover:text-amber-200 flex items-center gap-1 font-semibold"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Restaurar Padrão</span>
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              { id: 'xbox', label: 'Xbox / USB' },
              { id: 'playstation', label: 'PlayStation' },
              { id: 'southpaw', label: 'Canhoto' },
              { id: 'dpad', label: 'Setas D-Pad' },
            ] as Array<{ id: GamepadPresetId; label: string }>
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`min-h-[42px] px-2.5 py-2 rounded-lg border-2 text-xs font-bold transition-colors ${
                activePreset === preset.id
                  ? 'bg-[#2a3b23] border-lime-400 text-lime-200'
                  : 'bg-[#232833] border-[#3a4252] hover:border-slate-400 text-slate-200'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sliders: Sensitivity, Deadzone, Invert */}
      <div className="bg-[#232833] border-2 border-[#363d4d] rounded-xl p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300 font-semibold">Velocidade Movimento</span>
              <span className="font-mono-tabular text-lime-300">{config.moveSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={config.moveSensitivity}
              onChange={(e) => onChange({ ...config, moveSensitivity: Number(e.target.value) })}
              className="w-full accent-lime-500 h-2 cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300 font-semibold">Sensibilidade Câmera</span>
              <span className="font-mono-tabular text-lime-300">{config.lookSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={4.0}
              step={0.1}
              value={config.lookSensitivity}
              onChange={(e) => onChange({ ...config, lookSensitivity: Number(e.target.value) })}
              className="w-full accent-lime-500 h-2 cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300 font-semibold">Zona Morta (Deadzone)</span>
              <span className="font-mono-tabular text-lime-300">{Math.round(config.deadzone * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.45}
              step={0.01}
              value={config.deadzone}
              onChange={(e) => onChange({ ...config, deadzone: Number(e.target.value) })}
              className="w-full accent-lime-500 h-2 cursor-pointer"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none min-h-[36px]">
            <input
              type="checkbox"
              checked={config.invertY}
              onChange={(e) => onChange({ ...config, invertY: e.target.checked })}
              className="w-4 h-4 accent-lime-500"
            />
            <span>Inverter olhar Cima/Baixo (Y)</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none min-h-[36px]">
            <input
              type="checkbox"
              checked={config.invertX}
              onChange={(e) => onChange({ ...config, invertX: e.target.checked })}
              className="w-4 h-4 accent-lime-500"
            />
            <span>Inverter olhar Esquerda/Direita (X)</span>
          </label>
        </div>
      </div>

      {/* Listening Banner */}
      {listeningAction && (
        <div className="bg-amber-500/20 border-2 border-amber-400 rounded-xl px-4 py-3 flex items-center justify-between gap-2 animate-pulse">
          <span className="text-xs sm:text-sm font-bold text-amber-200">
            Aperte qualquer botão ou empurre a direção desejada no controle USB...
          </span>
          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              baselineRef.current = null;
            }}
            className="min-h-[36px] px-3 rounded-lg bg-slate-900 text-slate-200 text-xs font-semibold shrink-0"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Full Action & Direction Mapping Groups */}
      <div className="space-y-4">
        {GAMEPAD_ACTION_GROUPS.map((group) => {
          const items = GAMEPAD_ACTIONS.filter((a) => a.group === group.id);
          return (
            <div key={group.id} className="bg-[#1b1f27] border-2 border-[#303746] rounded-xl overflow-hidden">
              <div className="px-3.5 py-2.5 bg-[#252a35] border-b border-[#343c4c]">
                <div className="font-display text-xs sm:text-sm font-bold text-lime-300 uppercase">
                  {group.title}
                </div>
                <div className="text-[11px] text-slate-400">{group.subtitle}</div>
              </div>
              <div className="divide-y divide-[#2a303d]">
                {items.map((item) => {
                  const isListening = listeningAction === item.action;
                  const binding = config.bindings[item.action];
                  return (
                    <div
                      key={item.action}
                      className="px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs sm:text-[13px] font-medium text-slate-100 min-w-0">
                        {item.label}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startListening(item.action)}
                          className={`min-h-[38px] px-3 rounded-lg border-2 text-[11px] sm:text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap ${
                            isListening
                              ? 'bg-amber-400 text-slate-950 border-amber-200'
                              : binding
                                ? 'bg-[#2a3140] hover:bg-[#353e52] text-white border-[#4b556b]'
                                : 'bg-[#1f232c] hover:bg-[#2a3140] text-slate-400 border-[#384050]'
                          }`}
                        >
                          {isListening ? 'Aperte...' : getBindingLabel(binding, config.labelStyle)}
                        </button>
                        {binding && !isListening && (
                          <button
                            type="button"
                            onClick={() => clearBinding(item.action)}
                            title="Limpar botão"
                            aria-label={`Limpar ${item.label}`}
                            className="min-w-[36px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#2a2f3a] hover:bg-red-900/70 border border-[#3f4757] text-slate-400 hover:text-red-200"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface GamepadSettingsModalProps {
  open: boolean;
  config: GamepadConfig;
  onChange: (next: GamepadConfig) => void;
  onClose: () => void;
}

export function GamepadSettingsModal({ open, config, onChange, onClose }: GamepadSettingsModalProps) {
  if (!open) return null;

  return (
    <div
      onClickCapture={(e) => soundManager.playUiClickFromTarget(e.target)}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4 select-none"
    >
      <div className="w-full max-w-2xl max-h-[94dvh] flex flex-col bg-[#1a1d24] border-2 border-t-[#5c6475] border-l-[#4f5666] border-r-[#0d0f13] border-b-[#0b0d11] shadow-2xl overflow-hidden rounded-xl">
        <div className="px-4 py-3 bg-[#3a7c27] border-b-4 border-[#254d19] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Gamepad2 className="w-5 h-5 text-lime-200 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white uppercase truncate">
                Configurações de Controle USB
              </h2>
              <p className="text-[11px] text-emerald-100/90 truncate">
                Configure cima, baixo, esquerda, direita e todos os botões
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações de controle"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-black/30 hover:bg-black/50 border-2 border-black/40 text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4">
          <GamepadSettingsPanel config={config} onChange={onChange} />
        </div>

        <div className="px-4 py-3 bg-[#14171d] border-t-2 border-[#2a303d] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 bg-[#3c8527] hover:bg-[#49a031] text-white border-2 border-t-[#63c142] border-l-[#5ab53d] border-r-[#2a621b] border-b-[#1f4a14] font-display font-bold uppercase text-sm rounded"
          >
            Pronto
          </button>
        </div>
      </div>
    </div>
  );
}
