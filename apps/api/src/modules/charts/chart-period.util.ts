import { calendarPartsInTimezone } from '../../common/utils/timezone';
import { financialMonth, shiftFinancialMonth } from '../../common/utils/financial-month';
import type { ChartRequest } from './chart-types';

export interface ChartWindow {
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  bucket: 'day' | 'week' | 'month';
}

const DAY_MS = 86_400_000;

/** `YYYY-MM-DD` -> UTC-midnight epoch ms (pure calendar arithmetic, no timezone involved). */
export function dayMs(key: string): number {
  return Date.parse(`${key}T00:00:00.000Z`);
}

export function keyOfMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(key: string, n: number): string {
  return keyOfMs(dayMs(key) + n * DAY_MS);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((dayMs(to) - dayMs(from)) / DAY_MS);
}

const localKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The user's calendar "today" (`YYYY-MM-DD`) in their timezone. */
export function todayKey(now: Date, timezone: string): string {
  const { year, month, day } = calendarPartsInTimezone(now, timezone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Monday of the week containing `key`. */
export function mondayOf(key: string): string {
  const dow = new Date(dayMs(key)).getUTCDay(); // 0 = Sunday
  return addDays(key, -((dow + 6) % 7));
}

/** Financial month `delta` steps from the one containing the calendar day `ref`. */
function monthWindow(
  ref: string,
  delta: number,
  anchorDay: number | null
): { from: string; to: string } {
  const [y, m, d] = ref.split('-').map(Number);
  const local = new Date(y, m - 1, d, 12, 0, 0, 0);
  const shifted = delta === 0 ? local : shiftFinancialMonth(local, delta, anchorDay);
  const w = financialMonth(shifted, anchorDay);
  return { from: localKey(w.start), to: localKey(w.end) };
}

export function monthWindowFor(
  now: Date,
  timezone: string,
  anchorDay: number | null,
  delta: number
) {
  return monthWindow(todayKey(now, timezone), delta, anchorDay);
}

/**
 * Resolves a request's period to calendar-day boundaries (`YYYY-MM-DD`) in the user's timezone.
 * Windows are the FULL period (week Mon-Sun, whole financial month). The previous window is the
 * previous financial month for month periods, otherwise the equal number of days right before.
 * Buckets are weeks when the window is longer than 45 days, months above 180 days.
 */
export function resolveWindow(
  req: ChartRequest,
  now: Date,
  timezone: string,
  anchorDay: number | null
): ChartWindow {
  const today = todayKey(now, timezone);
  let from: string;
  let to: string;
  let prev: { from: string; to: string } | null = null;

  switch (req.period) {
    case 'this_week':
      from = mondayOf(today);
      to = addDays(from, 6);
      break;
    case 'last_month': {
      ({ from, to } = monthWindow(today, -1, anchorDay));
      prev = monthWindow(today, -2, anchorDay);
      break;
    }
    case 'last_3_months': {
      from = monthWindow(today, -2, anchorDay).from;
      to = monthWindow(today, 0, anchorDay).to;
      break;
    }
    case 'custom': {
      const ok = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}/.test(s);
      if (ok(req.startDate) && ok(req.endDate)) {
        from = req.startDate!.slice(0, 10);
        to = req.endDate!.slice(0, 10);
        if (to < from) [from, to] = [to, from];
        break;
      }
      ({ from, to } = monthWindow(today, 0, anchorDay));
      prev = monthWindow(today, -1, anchorDay);
      break;
    }
    case 'this_month':
    default: {
      ({ from, to } = monthWindow(today, 0, anchorDay));
      prev = monthWindow(today, -1, anchorDay);
    }
  }

  const len = daysBetween(from, to) + 1;
  if (!prev) {
    const prevTo = addDays(from, -1);
    prev = { from: addDays(prevTo, -(len - 1)), to: prevTo };
  }
  return {
    from,
    to,
    prevFrom: prev.from,
    prevTo: prev.to,
    bucket: len > 180 ? 'month' : len > 45 ? 'week' : 'day',
  };
}
