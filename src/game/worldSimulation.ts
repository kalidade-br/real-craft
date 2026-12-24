/**
 * Shared World Simulation State (single source of truth).
 * Connects NPCs, Police, Vehicles, Civilian Traffic, SAMU, Hospital, IML, and Canal 14 MNC
 * so every event ripples consistently across all systems with zero duplication or memory bloat.
 */

export type WorldIncidentKind = 'homicidio' | 'tiroteio' | 'assalto' | 'disparos' | 'acidente';

export type VictimMedicalStatus =
  | 'wounded'
  | 'treating'
  | 'hospitalized'
  | 'dead'
  | 'iml_collected';

export interface VictimRecord {
  npcId: string;
  name: string;
  gender: 'm' | 'f';
  status: VictimMedicalStatus;
  x: number;
  z: number;
  caseCode: string; // e.g. HOSP-0142 or IML-2026-0083
  updatedAtSec: number;
}

export interface RealWitnessRecord {
  npcId: string;
  name: string;
  gender: 'm' | 'f';
  ageGroup: 'adult' | 'elder' | 'child' | 'police';
  x: number;
  z: number;
  sawSuspect: boolean;
  statement: string;
}

export interface WorldIncident {
  id: string;
  kind: WorldIncidentKind;
  x: number;
  z: number;
  streetName: string;
  createdAtSec: number;
  updatedAtSec: number;
  witnessed: boolean;
  wantedClothesDesc?: string;
  victims: VictimRecord[];
  witnesses: RealWitnessRecord[];
  policeStatus: 'unreported' | 'dispatched' | 'on_scene' | 'cleared';
  samuStatus: 'idle' | 'dispatched' | 'treating' | 'transporting' | 'hospital_admitted' | 'pronounced_dead';
  imlStatus: 'idle' | 'called' | 'on_scene' | 'collected';
}

export interface NpcMemoryEntry {
  incidentId: string;
  kind: WorldIncidentKind;
  streetName: string;
  role: 'witness' | 'heard' | 'victim_friend' | 'responder' | 'driver';
  atSec: number;
  victimName?: string;
  sawShooter?: boolean;
}

export interface RadioDispatchEntry {
  id: number;
  channel: 'PM' | 'SAMU' | 'IML';
  code: string;
  message: string;
  atSec: number;
}

export type WorldEventListener = (incident: WorldIncident) => void;

const MAX_INCIDENTS = 10;
const MAX_MEMORIES_PER_NPC = 4;
const MAX_RADIO_LOG = 16;

function makeCaseCode(prefix: 'HOSP' | 'IML', seq: number): string {
  const num = String(seq).padStart(4, '0');
  return prefix === 'IML' ? `IML-2026-${num}` : `HOSP-${num}`;
}

export class WorldSimulation {
  private simTimeSec = 0;
  private incidentSeq = 1;
  private radioSeq = 1;
  private hospitalSeq = 101;
  private imlSeq = 41;

  private incidents: WorldIncident[] = [];
  private npcMemories = new Map<string, NpcMemoryEntry[]>();
  private radioLog: RadioDispatchEntry[] = [];
  private listeners = new Set<WorldEventListener>();
  private lastRadioByKey = new Map<string, number>();

  public tick(dt: number): void {
    this.simTimeSec += dt;
  }

  public getTimeSec(): number {
    return this.simTimeSec;
  }

  public subscribe(fn: WorldEventListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(incident: WorldIncident): void {
    incident.updatedAtSec = this.simTimeSec;
    for (const fn of this.listeners) {
      fn(incident);
    }
  }

  /**
   * Registers or merges into a nearby active incident (prevents duplicate scenes during multi-victim shootings).
   */
  public recordIncident(opts: {
    kind: WorldIncidentKind;
    x: number;
    z: number;
    streetName: string;
    witnessed: boolean;
    wantedClothesDesc?: string;
    victim?: {
      npcId: string;
      name: string;
      gender: 'm' | 'f';
      wounded: boolean;
      x: number;
      z: number;
    };
    witnesses?: RealWitnessRecord[];
  }): WorldIncident {
    const existing = this.incidents.find(
      (inc) =>
        inc.policeStatus !== 'cleared' &&
        (inc.kind === 'homicidio' || inc.kind === 'tiroteio' || inc.kind === opts.kind) &&
        Math.hypot(inc.x - opts.x, inc.z - opts.z) < 55 &&
        this.simTimeSec - inc.updatedAtSec < 180
    );

    if (existing) {
      if (opts.kind === 'homicidio' || opts.kind === 'tiroteio') {
        existing.kind = existing.victims.length >= 1 ? 'tiroteio' : opts.kind;
      }
      if (opts.witnessed) existing.witnessed = true;
      if (opts.wantedClothesDesc && !existing.wantedClothesDesc) {
        existing.wantedClothesDesc = opts.wantedClothesDesc;
      }
      if (opts.victim) {
        const prev = existing.victims.find((v) => v.npcId === opts.victim!.npcId || v.name === opts.victim!.name);
        if (prev) {
          prev.status = opts.victim.wounded ? 'wounded' : 'dead';
          prev.updatedAtSec = this.simTimeSec;
        } else {
          existing.victims.push({
            npcId: opts.victim.npcId,
            name: opts.victim.name,
            gender: opts.victim.gender,
            status: opts.victim.wounded ? 'wounded' : 'dead',
            x: opts.victim.x,
            z: opts.victim.z,
            caseCode: makeCaseCode(opts.victim.wounded ? 'HOSP' : 'IML', opts.victim.wounded ? this.hospitalSeq++ : this.imlSeq++),
            updatedAtSec: this.simTimeSec,
          });
        }
      }
      if (opts.witnesses?.length) {
        for (const w of opts.witnesses) {
          if (!existing.witnesses.some((e) => e.npcId === w.npcId)) {
            existing.witnesses.push(w);
          }
        }
        // Keep only the 5 closest real witnesses to avoid bloat
        if (existing.witnesses.length > 5) existing.witnesses.length = 5;
      }
      this.emit(existing);
      return existing;
    }

    const inc: WorldIncident = {
      id: `inc_${this.incidentSeq++}`,
      kind: opts.kind,
      x: opts.x,
      z: opts.z,
      streetName: opts.streetName,
      createdAtSec: this.simTimeSec,
      updatedAtSec: this.simTimeSec,
      witnessed: opts.witnessed,
      wantedClothesDesc: opts.wantedClothesDesc,
      victims: opts.victim
        ? [
            {
              npcId: opts.victim.npcId,
              name: opts.victim.name,
              gender: opts.victim.gender,
              status: opts.victim.wounded ? 'wounded' : 'dead',
              x: opts.victim.x,
              z: opts.victim.z,
              caseCode: makeCaseCode(
                opts.victim.wounded ? 'HOSP' : 'IML',
                opts.victim.wounded ? this.hospitalSeq++ : this.imlSeq++
              ),
              updatedAtSec: this.simTimeSec,
            },
          ]
        : [],
      witnesses: opts.witnesses ? opts.witnesses.slice(0, 5) : [],
      policeStatus: opts.witnessed ? 'dispatched' : 'unreported',
      samuStatus: 'idle',
      imlStatus: 'idle',
    };

    this.incidents.unshift(inc);
    if (this.incidents.length > MAX_INCIDENTS) {
      this.incidents.length = MAX_INCIDENTS;
    }
    this.emit(inc);
    return inc;
  }

  public getLatestIncidentNear(x: number, z: number, maxDist = 70): WorldIncident | null {
    for (let i = 0; i < this.incidents.length; i++) {
      const inc = this.incidents[i];
      if (Math.hypot(inc.x - x, inc.z - z) <= maxDist) return inc;
    }
    return null;
  }

  public getActiveIncident(): WorldIncident | null {
    return this.incidents.find((i) => i.policeStatus !== 'cleared') ?? this.incidents[0] ?? null;
  }

  public updateVictimStatus(
    incidentId: string | null,
    victimName: string,
    status: VictimMedicalStatus
  ): VictimRecord | null {
    const inc = incidentId
      ? this.incidents.find((i) => i.id === incidentId)
      : this.incidents[0];
    if (!inc) return null;
    const v = inc.victims.find((rec) => rec.name === victimName) ?? inc.victims[0];
    if (!v) return null;
    v.status = status;
    v.updatedAtSec = this.simTimeSec;
    if (status === 'hospitalized' && !v.caseCode.startsWith('HOSP')) {
      v.caseCode = makeCaseCode('HOSP', this.hospitalSeq++);
    } else if ((status === 'dead' || status === 'iml_collected') && !v.caseCode.startsWith('IML')) {
      v.caseCode = makeCaseCode('IML', this.imlSeq++);
    }
    this.emit(inc);
    return v;
  }

  public updateIncidentStages(
    incidentId: string | null,
    patch: Partial<Pick<WorldIncident, 'policeStatus' | 'samuStatus' | 'imlStatus'>>
  ): void {
    const inc = incidentId
      ? this.incidents.find((i) => i.id === incidentId)
      : this.incidents[0];
    if (!inc) return;
    if (patch.policeStatus) inc.policeStatus = patch.policeStatus;
    if (patch.samuStatus) inc.samuStatus = patch.samuStatus;
    if (patch.imlStatus) inc.imlStatus = patch.imlStatus;
    this.emit(inc);
  }

  public addNpcMemory(npcId: string, entry: NpcMemoryEntry): void {
    let list = this.npcMemories.get(npcId);
    if (!list) {
      list = [];
      this.npcMemories.set(npcId, list);
    }
    // Deduplicate same incidentId for this NPC
    const idx = list.findIndex((m) => m.incidentId === entry.incidentId);
    if (idx >= 0) list.splice(idx, 1);
    list.unshift(entry);
    if (list.length > MAX_MEMORIES_PER_NPC) {
      list.length = MAX_MEMORIES_PER_NPC;
    }
  }

  public getNpcLatestMemory(npcId: string, maxAgeSec = 240): NpcMemoryEntry | null {
    const list = this.npcMemories.get(npcId);
    if (!list || list.length === 0) return null;
    const m = list[0];
    if (this.simTimeSec - m.atSec > maxAgeSec) return null;
    return m;
  }

  public pushRadio(channel: 'PM' | 'SAMU' | 'IML', code: string, message: string, throttleKey?: string): RadioDispatchEntry | null {
    if (throttleKey) {
      const last = this.lastRadioByKey.get(throttleKey) ?? -999;
      if (this.simTimeSec - last < 9) return null;
      this.lastRadioByKey.set(throttleKey, this.simTimeSec);
    }
    const entry: RadioDispatchEntry = {
      id: this.radioSeq++,
      channel,
      code,
      message,
      atSec: this.simTimeSec,
    };
    this.radioLog.unshift(entry);
    if (this.radioLog.length > MAX_RADIO_LOG) {
      this.radioLog.length = MAX_RADIO_LOG;
    }
    return entry;
  }

  public getRecentRadio(): RadioDispatchEntry[] {
    return this.radioLog;
  }

  public reset(): void {
    this.incidents = [];
    this.npcMemories.clear();
    this.radioLog = [];
    this.lastRadioByKey.clear();
  }
}

export interface VehicleRayHit {
  hit: boolean;
  dist: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  isCabin: boolean;
}

/**
 * Fast oriented bounding box (yaw-rotated around +Y) ray intersection for vehicles.
 * Matches Babylon.js left-handed forward = (sin yaw, cos yaw), right = (cos yaw, -sin yaw).
 */
export function rayIntersectVehicleObb(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  cx: number,
  baseY: number,
  cz: number,
  yaw: number,
  halfW: number,
  halfL: number,
  height: number
): VehicleRayHit | null {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  // Local space of vehicle (x = right, y = up from baseY, z = forward)
  const relX = ox - cx;
  const relY = oy - (baseY + height * 0.5);
  const relZ = oz - cz;

  const lox = relX * cos - relZ * sin;
  const loy = relY;
  const loz = relX * sin + relZ * cos;

  const ldx = dx * cos - dz * sin;
  const ldy = dy;
  const ldz = dx * sin + dz * cos;

  const halfH = height * 0.5;
  let tMin = 0.05;
  let tMax = maxDist;
  let hitAxis = -1;
  let hitSign = 0;

  // X slab
  if (Math.abs(ldx) < 1e-6) {
    if (lox < -halfW || lox > halfW) return null;
  } else {
    const inv = 1 / ldx;
    let t1 = (-halfW - lox) * inv;
    let t2 = (halfW - lox) * inv;
    let s = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      s = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitAxis = 0;
      hitSign = s;
    }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  // Y slab
  if (Math.abs(ldy) < 1e-6) {
    if (loy < -halfH || loy > halfH) return null;
  } else {
    const inv = 1 / ldy;
    let t1 = (-halfH - loy) * inv;
    let t2 = (halfH - loy) * inv;
    let s = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      s = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitAxis = 1;
      hitSign = s;
    }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  // Z slab
  if (Math.abs(ldz) < 1e-6) {
    if (loz < -halfL || loz > halfL) return null;
  } else {
    const inv = 1 / ldz;
    let t1 = (-halfL - loz) * inv;
    let t2 = (halfL - loz) * inv;
    let s = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      s = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitAxis = 2;
      hitSign = s;
    }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (tMin <= 0.05 || tMin > maxDist) return null;

  const hx = ox + dx * tMin;
  const hy = oy + dy * tMin;
  const hz = oz + dz * tMin;

  let lnx = 0;
  let lny = 0;
  let lnz = 0;
  if (hitAxis === 0) lnx = hitSign;
  else if (hitAxis === 1) lny = hitSign;
  else lnz = hitSign;

  const nx = lnx * cos + lnz * sin;
  const ny = lny;
  const nz = -lnx * sin + lnz * cos;

  return {
    hit: true,
    dist: tMin,
    x: hx,
    y: hy,
    z: hz,
    nx,
    ny,
    nz,
    isCabin: hy >= baseY + height * 0.52,
  };
}

export const worldSim = new WorldSimulation();
