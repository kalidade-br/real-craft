import type { TimeOfDay } from './VoxelEngine';

/**
 * Accelerated Game Clock & Monthly Calendar:
 * - Every 5 real minutes (300 s), 12 in-game hours (720 min) pass.
 * - Therefore 1 real second = 2.4 in-game minutes (144 in-game seconds).
 * - 1 full in-game day (24h) = 10 real minutes (600 s).
 * - Every month has 30 days. On Day 30, every player receives R$ 1.742,00.
 */
export const REAL_SECONDS_PER_12_HOURS = 300;
export const IN_GAME_MINUTES_PER_REAL_SECOND = (12 * 60) / REAL_SECONDS_PER_12_HOURS; // 2.4
export const MINUTES_PER_DAY = 24 * 60; // 1440
export const DAYS_PER_MONTH = 30;
export const MONTHS_PER_YEAR = 12;
export const MONTHLY_SALARY_BRL = 1742;
export const START_YEAR = 2026;
// Start on Day 1, 08:00 AM
export const DEFAULT_START_GAME_MINUTES = 8 * 60;

const CLOCK_STORAGE_KEY = 'blococraft_game_clock_v1';

export const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const WEEKDAY_LONG_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

export interface GameClockPersisted {
  totalGameMinutes: number;
  lastRealMs: number;
  lastPaydayMonthKey: string;
}

export interface GameCalendarState {
  totalGameMinutes: number;
  hour: number;
  minute: number;
  timeStr: string;
  day: number; // 1..30
  month: number; // 1..12
  monthName: string;
  year: number;
  weekdayIndex: number; // 0..6
  weekdayShort: string;
  weekdayLong: string;
  monthKey: string; // e.g. "2026-01"
  isPayday: boolean;
  daysUntilPayday: number;
  realSecondsUntilPayday: number;
  dayProgress: number; // 0..1
  timeOfDay: TimeOfDay;
  periodLabel: string;
}

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getTimeOfDayFromHour(hour: number): {
  timeOfDay: TimeOfDay;
  periodLabel: string;
} {
  if (hour >= 6 && hour < 17) {
    return {
      timeOfDay: 'day',
      periodLabel: hour < 12 ? 'Manhã' : 'Tarde',
    };
  }
  if (hour >= 17 && hour < 19) {
    return {
      timeOfDay: 'sunset',
      periodLabel: 'Entardecer',
    };
  }
  if (hour >= 5 && hour < 6) {
    return {
      timeOfDay: 'sunset',
      periodLabel: 'Amanhecer',
    };
  }
  return {
    timeOfDay: 'night',
    periodLabel: 'Noite',
  };
}

export function getGameCalendarState(totalGameMinutes: number): GameCalendarState {
  const safeMinutes = Math.max(0, Number.isFinite(totalGameMinutes) ? totalGameMinutes : DEFAULT_START_GAME_MINUTES);
  const wholeMinutes = Math.floor(safeMinutes);

  const minuteOfDay = wholeMinutes % MINUTES_PER_DAY;
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  const totalDays = Math.floor(wholeMinutes / MINUTES_PER_DAY);

  const day = (totalDays % DAYS_PER_MONTH) + 1; // 1..30
  const totalMonths = Math.floor(totalDays / DAYS_PER_MONTH);
  const monthIndex = totalMonths % MONTHS_PER_YEAR; // 0..11
  const month = monthIndex + 1;
  const year = START_YEAR + Math.floor(totalMonths / MONTHS_PER_YEAR);
  const weekdayIndex = (totalDays + 4) % 7; // Day 1 starts on Thursday

  const monthKey = getMonthKey(year, month);
  const isPayday = day === DAYS_PER_MONTH;
  const daysUntilPayday = isPayday ? 0 : DAYS_PER_MONTH - day;

  const targetDayStartMinutes = (totalMonths * DAYS_PER_MONTH + (DAYS_PER_MONTH - 1)) * MINUTES_PER_DAY;
  const gameMinutesUntilPayday = isPayday ? 0 : Math.max(0, targetDayStartMinutes - safeMinutes);
  const realSecondsUntilPayday = Math.ceil(gameMinutesUntilPayday / IN_GAME_MINUTES_PER_REAL_SECOND);

  const { timeOfDay, periodLabel } = getTimeOfDayFromHour(hour);

  return {
    totalGameMinutes: safeMinutes,
    hour,
    minute,
    timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    day,
    month,
    monthName: MONTH_NAMES_PT[monthIndex],
    year,
    weekdayIndex,
    weekdayShort: WEEKDAY_SHORT_PT[weekdayIndex],
    weekdayLong: WEEKDAY_LONG_PT[weekdayIndex],
    monthKey,
    isPayday,
    daysUntilPayday,
    realSecondsUntilPayday,
    dayProgress: minuteOfDay / MINUTES_PER_DAY,
    timeOfDay,
    periodLabel,
  };
}

export function loadGameClock(): GameClockPersisted {
  const now = Date.now();
  try {
    const raw = localStorage.getItem(CLOCK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameClockPersisted>;
      if (
        typeof parsed.totalGameMinutes === 'number' &&
        Number.isFinite(parsed.totalGameMinutes)
      ) {
        // Cap offline catch-up so reopening after days doesn't skip multiple months
        const lastMs =
          typeof parsed.lastRealMs === 'number' && Number.isFinite(parsed.lastRealMs)
            ? parsed.lastRealMs
            : now;
        const elapsedSec = Math.min(120, Math.max(0, (now - lastMs) / 1000));
        return {
          totalGameMinutes: parsed.totalGameMinutes + elapsedSec * IN_GAME_MINUTES_PER_REAL_SECOND,
          lastRealMs: now,
          lastPaydayMonthKey:
            typeof parsed.lastPaydayMonthKey === 'string' ? parsed.lastPaydayMonthKey : '',
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    totalGameMinutes: DEFAULT_START_GAME_MINUTES,
    lastRealMs: now,
    lastPaydayMonthKey: '',
  };
}

export function saveGameClock(state: GameClockPersisted): void {
  try {
    localStorage.setItem(CLOCK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

/**
 * Returns the list of newly reached month keys (e.g. ["2026-01"]) whose Day 30 payday
 * should be credited since `lastPaydayMonthKey`.
 */
export function getPendingPaydayMonthKeys(
  prevMinutes: number,
  nextMinutes: number,
  lastPaydayMonthKey: string
): Array<{ monthKey: string; label: string }> {
  const prevState = getGameCalendarState(prevMinutes);
  const nextState = getGameCalendarState(nextMinutes);
  const results: Array<{ monthKey: string; label: string }> = [];

  // Check if we crossed into Day 30 of prevState's month or any month in between
  const prevTotalMonths = prevState.year * 12 + (prevState.month - 1);
  const nextTotalMonths = nextState.year * 12 + (nextState.month - 1);

  for (let tm = prevTotalMonths; tm <= nextTotalMonths; tm++) {
    const year = Math.floor(tm / 12);
    const monthIndex = tm % 12;
    const month = monthIndex + 1;
    const key = getMonthKey(year, month);
    if (key === lastPaydayMonthKey || (lastPaydayMonthKey && key <= lastPaydayMonthKey)) {
      continue;
    }
    const isCurrentMonthAtOrAfter30 = tm === nextTotalMonths && nextState.day >= DAYS_PER_MONTH;
    const isCompletedEarlierMonth = tm < nextTotalMonths;
    if (isCurrentMonthAtOrAfter30 || isCompletedEarlierMonth) {
      results.push({
        monthKey: key,
        label: `Dia 30/${String(month).padStart(2, '0')}/${year}`,
      });
    }
  }

  return results;
}

/**
 * Advance the clock forward to the target lighting period while preserving the calendar progression.
 */
export function advanceClockToTimeOfDay(currentMinutes: number, tod: TimeOfDay): number {
  const targetHour = tod === 'day' ? 9 : tod === 'sunset' ? 17 : 21;
  const targetMinOfDay = tod === 'sunset' ? targetHour * 60 + 30 : targetHour * 60;
  const curMinOfDay = Math.floor(currentMinutes) % MINUTES_PER_DAY;
  let diff = targetMinOfDay - curMinOfDay;
  if (diff <= 0) diff += MINUTES_PER_DAY;
  return currentMinutes + diff;
}

export function formatRealCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s === 0) return 'Agora!';
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  return `${secs}s`;
}

/**
 * Compute shared room calendar minutes based on an epoch timestamp (UTC ms)
 * so every player in the same multiplayer room shares the exact same clock & payday!
 */
export function computeRoomClockMinutes(roomEpochMs: number, offsetMinutes = 0, nowMs = Date.now()): number {
  const elapsedSec = Math.max(0, (nowMs - roomEpochMs) / 1000);
  return DEFAULT_START_GAME_MINUTES + offsetMinutes + elapsedSec * IN_GAME_MINUTES_PER_REAL_SECOND;
}
