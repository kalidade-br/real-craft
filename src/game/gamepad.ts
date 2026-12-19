export type GamepadAction =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'lookUp'
  | 'lookDown'
  | 'lookLeft'
  | 'lookRight'
  | 'jump'
  | 'descend'
  | 'sprint'
  | 'breakBlock'
  | 'placeBlock'
  | 'pickBlock'
  | 'toggleFly'
  | 'hotbarPrev'
  | 'hotbarNext'
  | 'openFurniture'
  | 'openCatalog'
  | 'rotateItem'
  | 'togglePause';

export type GamepadPresetId = 'xbox' | 'playstation' | 'southpaw' | 'dpad';

export type GamepadBinding =
  | { type: 'button'; index: number }
  | { type: 'axis'; index: number; dir: -1 | 1 };

export interface GamepadConfig {
  enabled: boolean;
  labelStyle: 'xbox' | 'playstation' | 'generic';
  moveSensitivity: number; // 0.5 .. 2.0
  lookSensitivity: number; // 0.5 .. 4.0
  deadzone: number; // 0.05 .. 0.45
  invertY: boolean;
  invertX: boolean;
  bindings: Record<GamepadAction, GamepadBinding | null>;
}

export interface GamepadActionMeta {
  action: GamepadAction;
  label: string;
  group: 'movement' | 'camera' | 'actions';
  hint?: string;
}

export const GAMEPAD_ACTION_GROUPS: Array<{
  id: 'movement' | 'camera' | 'actions';
  title: string;
  subtitle: string;
}> = [
  { id: 'movement', title: 'Movimento (Direções)', subtitle: 'Analógico esquerdo ou setas D-Pad' },
  { id: 'camera', title: 'Câmera / Olhar', subtitle: 'Analógico direito ou botões' },
  { id: 'actions', title: 'Ações & Atalhos', subtitle: 'Quebrar, colocar, voar, menus e hotbar' },
];

export const GAMEPAD_ACTIONS: GamepadActionMeta[] = [
  { action: 'moveUp', label: 'Andar para Cima / Frente', group: 'movement' },
  { action: 'moveDown', label: 'Andar para Baixo / Trás', group: 'movement' },
  { action: 'moveLeft', label: 'Andar para Esquerda', group: 'movement' },
  { action: 'moveRight', label: 'Andar para Direita', group: 'movement' },

  { action: 'lookUp', label: 'Olhar para Cima', group: 'camera' },
  { action: 'lookDown', label: 'Olhar para Baixo', group: 'camera' },
  { action: 'lookLeft', label: 'Olhar para Esquerda', group: 'camera' },
  { action: 'lookRight', label: 'Olhar para Direita', group: 'camera' },

  { action: 'jump', label: 'Pular / Subir (Voar)', group: 'actions' },
  { action: 'descend', label: 'Agachar / Descer (Voar)', group: 'actions' },
  { action: 'sprint', label: 'Correr', group: 'actions' },
  { action: 'breakBlock', label: 'Quebrar Bloco / Atacar', group: 'actions' },
  { action: 'placeBlock', label: 'Colocar Bloco / Usar', group: 'actions' },
  { action: 'pickBlock', label: 'Pegar Bloco da Mira', group: 'actions' },
  { action: 'toggleFly', label: 'Ligar / Desligar Voo', group: 'actions' },
  { action: 'hotbarPrev', label: 'Item Anterior (Hotbar)', group: 'actions' },
  { action: 'hotbarNext', label: 'Próximo Item (Hotbar)', group: 'actions' },
  { action: 'rotateItem', label: 'Girar Móvel / Formato', group: 'actions' },
  { action: 'openCatalog', label: 'Inventário de Blocos', group: 'actions' },
  { action: 'openFurniture', label: 'Catálogo de Móveis', group: 'actions' },
  { action: 'togglePause', label: 'Pausar / Menu', group: 'actions' },
];

export const GAMEPAD_STORAGE_KEY = 'blococraft_gamepad_config_v1';

export function getPresetBindings(preset: GamepadPresetId): Record<GamepadAction, GamepadBinding | null> {
  if (preset === 'southpaw') {
    return {
      moveUp: { type: 'axis', index: 3, dir: -1 },
      moveDown: { type: 'axis', index: 3, dir: 1 },
      moveLeft: { type: 'axis', index: 2, dir: -1 },
      moveRight: { type: 'axis', index: 2, dir: 1 },
      lookUp: { type: 'axis', index: 1, dir: -1 },
      lookDown: { type: 'axis', index: 1, dir: 1 },
      lookLeft: { type: 'axis', index: 0, dir: -1 },
      lookRight: { type: 'axis', index: 0, dir: 1 },
      jump: { type: 'button', index: 0 },
      descend: { type: 'button', index: 1 },
      sprint: { type: 'button', index: 11 },
      breakBlock: { type: 'button', index: 6 },
      placeBlock: { type: 'button', index: 7 },
      pickBlock: { type: 'button', index: 10 },
      toggleFly: { type: 'button', index: 12 },
      hotbarPrev: { type: 'button', index: 4 },
      hotbarNext: { type: 'button', index: 5 },
      rotateItem: { type: 'button', index: 2 },
      openCatalog: { type: 'button', index: 3 },
      openFurniture: { type: 'button', index: 8 },
      togglePause: { type: 'button', index: 9 },
    };
  }

  if (preset === 'dpad') {
    return {
      moveUp: { type: 'button', index: 12 },
      moveDown: { type: 'button', index: 13 },
      moveLeft: { type: 'button', index: 14 },
      moveRight: { type: 'button', index: 15 },
      lookUp: { type: 'axis', index: 3, dir: -1 },
      lookDown: { type: 'axis', index: 3, dir: 1 },
      lookLeft: { type: 'axis', index: 2, dir: -1 },
      lookRight: { type: 'axis', index: 2, dir: 1 },
      jump: { type: 'button', index: 0 },
      descend: { type: 'button', index: 1 },
      sprint: { type: 'button', index: 10 },
      breakBlock: { type: 'button', index: 6 },
      placeBlock: { type: 'button', index: 7 },
      pickBlock: { type: 'button', index: 11 },
      toggleFly: { type: 'button', index: 2 },
      hotbarPrev: { type: 'button', index: 4 },
      hotbarNext: { type: 'button', index: 5 },
      rotateItem: { type: 'button', index: 3 },
      openCatalog: { type: 'button', index: 8 },
      openFurniture: null,
      togglePause: { type: 'button', index: 9 },
    };
  }

  // Standard Xbox / PlayStation / Generic USB Dual-Analog mapping
  return {
    moveUp: { type: 'axis', index: 1, dir: -1 },
    moveDown: { type: 'axis', index: 1, dir: 1 },
    moveLeft: { type: 'axis', index: 0, dir: -1 },
    moveRight: { type: 'axis', index: 0, dir: 1 },
    lookUp: { type: 'axis', index: 3, dir: -1 },
    lookDown: { type: 'axis', index: 3, dir: 1 },
    lookLeft: { type: 'axis', index: 2, dir: -1 },
    lookRight: { type: 'axis', index: 2, dir: 1 },
    jump: { type: 'button', index: 0 }, // A / Cross
    descend: { type: 'button', index: 1 }, // B / Circle
    sprint: { type: 'button', index: 10 }, // L3
    breakBlock: { type: 'button', index: 7 }, // RT / R2
    placeBlock: { type: 'button', index: 6 }, // LT / L2
    pickBlock: { type: 'button', index: 11 }, // R3
    toggleFly: { type: 'button', index: 12 }, // D-Pad Up
    hotbarPrev: { type: 'button', index: 4 }, // LB / L1
    hotbarNext: { type: 'button', index: 5 }, // RB / R1
    rotateItem: { type: 'button', index: 2 }, // X / Square
    openCatalog: { type: 'button', index: 3 }, // Y / Triangle
    openFurniture: { type: 'button', index: 8 }, // Select / Back / Share
    togglePause: { type: 'button', index: 9 }, // Start / Options
  };
}

export function createDefaultGamepadConfig(): GamepadConfig {
  return {
    enabled: true,
    labelStyle: 'xbox',
    moveSensitivity: 1.0,
    lookSensitivity: 2.1,
    deadzone: 0.16,
    invertY: false,
    invertX: false,
    bindings: getPresetBindings('xbox'),
  };
}

function sanitizeBinding(raw: unknown): GamepadBinding | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { type?: unknown; index?: unknown; dir?: unknown };
  if (obj.type === 'button' && typeof obj.index === 'number' && Number.isInteger(obj.index) && obj.index >= 0 && obj.index < 64) {
    return { type: 'button', index: obj.index };
  }
  if (
    obj.type === 'axis' &&
    typeof obj.index === 'number' &&
    Number.isInteger(obj.index) &&
    obj.index >= 0 &&
    obj.index < 24 &&
    (obj.dir === -1 || obj.dir === 1)
  ) {
    return { type: 'axis', index: obj.index, dir: obj.dir };
  }
  return null;
}

export function loadGamepadConfig(): GamepadConfig {
  const def = createDefaultGamepadConfig();
  try {
    const raw = localStorage.getItem(GAMEPAD_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<GamepadConfig>;
    const bindings: Record<GamepadAction, GamepadBinding | null> = { ...def.bindings };
    if (parsed.bindings && typeof parsed.bindings === 'object') {
      for (const meta of GAMEPAD_ACTIONS) {
        if (meta.action in parsed.bindings) {
          const val = (parsed.bindings as Record<string, unknown>)[meta.action];
          bindings[meta.action] = val === null ? null : sanitizeBinding(val) ?? def.bindings[meta.action];
        }
      }
    }
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : def.enabled,
      labelStyle:
        parsed.labelStyle === 'playstation' || parsed.labelStyle === 'generic' || parsed.labelStyle === 'xbox'
          ? parsed.labelStyle
          : def.labelStyle,
      moveSensitivity:
        typeof parsed.moveSensitivity === 'number' && Number.isFinite(parsed.moveSensitivity)
          ? Math.max(0.5, Math.min(2.0, parsed.moveSensitivity))
          : def.moveSensitivity,
      lookSensitivity:
        typeof parsed.lookSensitivity === 'number' && Number.isFinite(parsed.lookSensitivity)
          ? Math.max(0.5, Math.min(4.0, parsed.lookSensitivity))
          : def.lookSensitivity,
      deadzone:
        typeof parsed.deadzone === 'number' && Number.isFinite(parsed.deadzone)
          ? Math.max(0.05, Math.min(0.45, parsed.deadzone))
          : def.deadzone,
      invertY: Boolean(parsed.invertY),
      invertX: Boolean(parsed.invertX),
      bindings,
    };
  } catch {
    return def;
  }
}

export function saveGamepadConfig(cfg: GamepadConfig): void {
  try {
    localStorage.setItem(GAMEPAD_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

const XBOX_BTN_NAMES: Record<number, string> = {
  0: 'A',
  1: 'B',
  2: 'X',
  3: 'Y',
  4: 'LB',
  5: 'RB',
  6: 'LT',
  7: 'RT',
  8: 'View / Select',
  9: 'Menu / Start',
  10: 'L3 (Clique Esq)',
  11: 'R3 (Clique Dir)',
  12: 'D-Pad ↑ (Cima)',
  13: 'D-Pad ↓ (Baixo)',
  14: 'D-Pad ← (Esq)',
  15: 'D-Pad → (Dir)',
  16: 'Botão Xbox',
};

const PS_BTN_NAMES: Record<number, string> = {
  0: '× (Cruz)',
  1: '○ (Bola)',
  2: '□ (Quadrado)',
  3: '△ (Triângulo)',
  4: 'L1',
  5: 'R1',
  6: 'L2',
  7: 'R2',
  8: 'Share / Select',
  9: 'Options / Start',
  10: 'L3 (Clique Esq)',
  11: 'R3 (Clique Dir)',
  12: 'D-Pad ↑ (Cima)',
  13: 'D-Pad ↓ (Baixo)',
  14: 'D-Pad ← (Esq)',
  15: 'D-Pad → (Dir)',
  16: 'Botão PS',
};

export function getBindingLabel(
  binding: GamepadBinding | null,
  style: GamepadConfig['labelStyle'] = 'xbox'
): string {
  if (!binding) return 'Não definido';
  if (binding.type === 'button') {
    if (style === 'xbox' && binding.index in XBOX_BTN_NAMES) {
      return `${XBOX_BTN_NAMES[binding.index]} (B${binding.index})`;
    }
    if (style === 'playstation' && binding.index in PS_BTN_NAMES) {
      return `${PS_BTN_NAMES[binding.index]} (B${binding.index})`;
    }
    return `Botão ${binding.index}`;
  }
  const dirArrow = binding.dir < 0 ? '−' : '+';
  if (binding.index === 0) return `Eixo 0 (${binding.dir < 0 ? 'Esq ←' : 'Dir →'})`;
  if (binding.index === 1) return `Eixo 1 (${binding.dir < 0 ? 'Cima ↑' : 'Baixo ↓'})`;
  if (binding.index === 2) return `Eixo 2 (${binding.dir < 0 ? 'Esq ←' : 'Dir →'})`;
  if (binding.index === 3) return `Eixo 3 (${binding.dir < 0 ? 'Cima ↑' : 'Baixo ↓'})`;
  return `Eixo ${binding.index}${dirArrow}`;
}

export function getConnectedGamepads(): Gamepad[] {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return [];
  }
  const raw = navigator.getGamepads();
  const list: Gamepad[] = [];
  for (let i = 0; i < raw.length; i++) {
    const gp = raw[i];
    if (gp && gp.connected) {
      list.push(gp);
    }
  }
  return list;
}

export function detectLabelStyleFromName(id: string): GamepadConfig['labelStyle'] {
  const lower = id.toLowerCase();
  if (lower.includes('playstation') || lower.includes('dualshock') || lower.includes('dualsense') || lower.includes('054c')) {
    return 'playstation';
  }
  if (lower.includes('xbox') || lower.includes('xinput') || lower.includes('045e')) {
    return 'xbox';
  }
  return 'xbox';
}

export function readBindingValue(
  gp: Gamepad,
  binding: GamepadBinding | null,
  deadzone: number
): number {
  if (!binding) return 0;
  if (binding.type === 'button') {
    const btn = gp.buttons[binding.index];
    if (!btn) return 0;
    const val = btn.pressed ? Math.max(btn.value, 1) : btn.value;
    return val > 0.35 ? val : 0;
  }
  const raw = gp.axes[binding.index] ?? 0;
  const directed = raw * binding.dir;
  if (directed <= deadzone) return 0;
  const norm = (directed - deadzone) / Math.max(0.01, 1 - deadzone);
  return Math.max(0, Math.min(1, norm));
}

export interface GamepadSample {
  connected: boolean;
  name: string;
  fwd: number;
  strafe: number;
  lookYaw: number;
  lookPitch: number;
  jump: boolean;
  descend: boolean;
  sprint: boolean;
  breakHeld: boolean;
  placeHeld: boolean;
  justPressed: Partial<Record<GamepadAction, boolean>>;
  activeInput: boolean;
}

export function sampleGamepad(
  gp: Gamepad | null,
  cfg: GamepadConfig,
  dt: number,
  prevPressed: Map<GamepadAction, boolean>
): GamepadSample {
  if (!gp || !gp.connected || !cfg.enabled) {
    prevPressed.clear();
    return {
      connected: Boolean(gp && gp.connected),
      name: gp?.id ?? '',
      fwd: 0,
      strafe: 0,
      lookYaw: 0,
      lookPitch: 0,
      jump: false,
      descend: false,
      sprint: false,
      breakHeld: false,
      placeHeld: false,
      justPressed: {},
      activeInput: false,
    };
  }

  const dz = cfg.deadzone;
  const b = cfg.bindings;

  const val = (action: GamepadAction) => readBindingValue(gp, b[action], dz);
  const held = (action: GamepadAction) => val(action) > 0.45;

  let fwd = (val('moveUp') - val('moveDown')) * cfg.moveSensitivity;
  let strafe = (val('moveRight') - val('moveLeft')) * cfg.moveSensitivity;
  const moveLen = Math.hypot(fwd, strafe);
  if (moveLen > 1) {
    fwd /= moveLen;
    strafe /= moveLen;
  }

  // Camera smooth non-linear response curve for comfortable USB aim
  const rawLookX = val('lookRight') - val('lookLeft');
  const rawLookY = val('lookUp') - val('lookDown');
  const curve = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 1.45);
  const lookSpeed = cfg.lookSensitivity * 1.15;
  const lookYaw = curve(rawLookX) * lookSpeed * dt * (cfg.invertX ? -1 : 1);
  const lookPitch = curve(rawLookY) * lookSpeed * dt * (cfg.invertY ? -1 : 1);

  const justPressed: Partial<Record<GamepadAction, boolean>> = {};
  let anyJustPressed = false;
  for (const meta of GAMEPAD_ACTIONS) {
    const isNow = held(meta.action);
    const was = prevPressed.get(meta.action) ?? false;
    if (isNow && !was) {
      justPressed[meta.action] = true;
      anyJustPressed = true;
    }
    prevPressed.set(meta.action, isNow);
  }

  const jump = held('jump');
  const descend = held('descend');
  const sprint = held('sprint');
  const breakHeld = held('breakBlock');
  const placeHeld = held('placeBlock');

  const activeInput =
    moveLen > 0.05 ||
    Math.abs(rawLookX) > 0.05 ||
    Math.abs(rawLookY) > 0.05 ||
    jump ||
    descend ||
    sprint ||
    breakHeld ||
    placeHeld ||
    anyJustPressed;

  return {
    connected: true,
    name: gp.id,
    fwd,
    strafe,
    lookYaw,
    lookPitch,
    jump,
    descend,
    sprint,
    breakHeld,
    placeHeld,
    justPressed,
    activeInput,
  };
}

export function triggerGamepadRumble(durationMs = 160, strong = 0.55, weak = 0.35): void {
  const gps = getConnectedGamepads();
  for (const gp of gps) {
    const actuator = (gp as Gamepad & {
      vibrationActuator?: {
        playEffect?: (
          type: string,
          params: { startDelay?: number; duration: number; weakMagnitude: number; strongMagnitude: number }
        ) => Promise<unknown>;
      };
    }).vibrationActuator;
    if (actuator?.playEffect) {
      void actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: weak,
          strongMagnitude: strong,
        })
        .catch(() => {});
    }
  }
}

export interface GamepadBaseline {
  buttons: boolean[];
  axes: number[];
}

export function captureGamepadBaseline(gp: Gamepad): GamepadBaseline {
  return {
    buttons: gp.buttons.map((b) => b.pressed || b.value > 0.5),
    axes: gp.axes.map((a) => a),
  };
}

/**
 * Detects the first newly pressed button or pushed axis direction relative to baseline.
 */
export function detectNewGamepadBinding(
  gp: Gamepad,
  baseline: GamepadBaseline
): GamepadBinding | null {
  for (let i = 0; i < gp.buttons.length; i++) {
    const pressed = gp.buttons[i].pressed || gp.buttons[i].value > 0.55;
    if (pressed && !baseline.buttons[i]) {
      return { type: 'button', index: i };
    }
  }
  for (let i = 0; i < gp.axes.length; i++) {
    const cur = gp.axes[i];
    const base = baseline.axes[i] ?? 0;
    const delta = cur - base;
    if (Math.abs(delta) > 0.55 && Math.abs(cur) > 0.55) {
      return { type: 'axis', index: i, dir: cur > 0 ? 1 : -1 };
    }
  }
  return null;
}
