import { calendarPartsInTimezone } from '../../common/utils/timezone';
import { toIntlLocale } from '../../common/utils/app-locale';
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
    case 'last_week':
      from = addDays(mondayOf(today), -7);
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

const utcDay = (key: string): Date => new Date(`${key}T00:00:00.000Z`);

/** Short localized date ("5 Mar", optionally with the year) of a calendar day key. */
export function shortDate(lang: string, key: string, withYear = false): string {
  return new Intl.DateTimeFormat(toIntlLocale(lang), {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' as const } : {}),
    timeZone: 'UTC',
  }).format(utcDay(key));
}

/** Seven localized short weekday names, Monday first. */
export function weekdayLabels(lang: string): string[] {
  const fmt = new Intl.DateTimeFormat(toIntlLocale(lang), { weekday: 'short', timeZone: 'UTC' });
  // 2026-11-30 is a Monday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(utcDay(addDays('2026-11-30', i))));
}

/** The middle calendar day of a window. */
export function midpoint(w: { from: string; to: string }): string {
  return addDays(w.from, Math.floor(daysBetween(w.from, w.to) / 2));
}

/**
 * Chart title for a period. A (financial) month period is "March 2026"; every other period, including
 * `this_year` and `all_time`, is a range "d MMM – d MMM". The year is shown when the range is not
 * entirely inside the current year (`today`'s).
 */
export function periodTitle(
  lang: string,
  period: string | undefined,
  from: string,
  to: string,
  today: string
): string {
  if (period === 'this_month' || period === 'last_month') {
    return new Intl.DateTimeFormat(toIntlLocale(lang), {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(utcDay(midpoint({ from, to })));
  }
  const year = today.slice(0, 4);
  const withYear = from.slice(0, 4) !== year || to.slice(0, 4) !== year;
  return `${shortDate(lang, from, withYear)} – ${shortDate(lang, to, withYear)}`;
}

/**
 * Every slot of the FULL window: its start day key (day / Monday / first of month) and axis label.
 * Bars sit on these slots so an early-in-period chart keeps normal-width bars.
 */
export function slotsOf(
  lang: string,
  w: { from: string; to: string; bucket: 'day' | 'week' | 'month' }
): { start: string; label: string }[] {
  const slots: { start: string; label: string }[] = [];
  const locale = toIntlLocale(lang);
  if (w.bucket === 'day') {
    const weekdays = daysBetween(w.from, w.to) + 1 <= 7;
    for (let k = w.from; k <= w.to; k = addDays(k, 1)) {
      slots.push({
        start: k,
        label: weekdays
          ? new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(utcDay(k))
          : String(Number(k.slice(8, 10))),
      });
    }
  } else if (w.bucket === 'week') {
    for (let m = mondayOf(w.from); m <= w.to; m = addDays(m, 7)) {
      slots.push({ start: m, label: shortDate(lang, m < w.from ? w.from : m) });
    }
  } else {
    const multiYear = w.from.slice(0, 4) !== w.to.slice(0, 4);
    const fmt = new Intl.DateTimeFormat(locale, {
      month: 'short',
      ...(multiYear ? { year: '2-digit' as const } : {}),
      timeZone: 'UTC',
    });
    for (let k = `${w.from.slice(0, 7)}-01`; k <= w.to; ) {
      slots.push({ start: k, label: fmt.format(utcDay(k)) });
      const [y, m] = k.split('-').map(Number);
      k = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
    }
  }
  return slots;
}
