export interface ElectricalCircuit {
  switchKey: string;
  lampKey: string;
  wired: boolean;
  on: boolean;
}

const ELECTRICAL_STORAGE_KEY = 'blococraft_electrical_v1';

export function makeBlockKey(x: number, y: number, z: number): string {
  return `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
}

export function parseBlockKey(key: string): [number, number, number] {
  const parts = key.split(',');
  return [Number(parts[0]) || 0, Number(parts[1]) || 0, Number(parts[2]) || 0];
}

export function loadElectricalCircuits(): Map<string, ElectricalCircuit> {
  const map = new Map<string, ElectricalCircuit>();
  if (typeof window === 'undefined') return map;
  try {
    const raw = window.localStorage.getItem(ELECTRICAL_STORAGE_KEY);
    if (!raw) return map;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return map;
    for (const item of arr) {
      if (
        item &&
        typeof item.switchKey === 'string' &&
        typeof item.lampKey === 'string'
      ) {
        map.set(item.switchKey, {
          switchKey: item.switchKey,
          lampKey: item.lampKey,
          wired: Boolean(item.wired),
          on: Boolean(item.on),
        });
      }
    }
  } catch {
    // Ignore corrupted storage
  }
  return map;
}

export function saveElectricalCircuits(map: Map<string, ElectricalCircuit>): void {
  if (typeof window === 'undefined') return;
  try {
    const arr = Array.from(map.values());
    window.localStorage.setItem(ELECTRICAL_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // Ignore quota errors
  }
}

export function clearElectricalCircuits(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ELECTRICAL_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
