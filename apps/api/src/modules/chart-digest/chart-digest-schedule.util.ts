import { isoWeekKey, localParts } from '../voice-digest/digest-schedule.util';

export type ChartDigestCadence = 'weekly' | 'monthly';

const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEKLY_GUARD_MS = 6 * DAY_MS;
export const MONTHLY_GUARD_MS = 25 * DAY_MS;

export interface ChartDigestDueInput {
  now: Date;
  timeZone: string;
  cadence: ChartDigestCadence;
  /** weekly: 0=Sun..6=Sat; monthly: 1..28 */
  day: number;
  hour: number;
  lastSentAt: Date | null;
}

export function isChartDigestDue(i: ChartDigestDueInput): boolean {
  const guard = i.cadence === 'weekly' ? WEEKLY_GUARD_MS : MONTHLY_GUARD_MS;
  if (i.lastSentAt && i.now.getTime() - i.lastSentAt.getTime() < guard) return false;
  const p = localParts(i.now, i.timeZone);
  if (p.hour !== i.hour) return false;
  if (i.cadence === 'weekly') return p.weekday === i.day;
  return Number(p.date.slice(8, 10)) === i.day;
}

/** Lock-key suffix: one send per local ISO week (weekly) or local month (monthly). */
export function chartDigestPeriodKey(now: Date, timeZone: string, cadence: ChartDigestCadence): string {
  return cadence === 'weekly' ? isoWeekKey(now, timeZone) : localParts(now, timeZone).date.slice(0, 7);
}
