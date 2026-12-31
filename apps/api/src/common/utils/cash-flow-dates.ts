/**
 * When known future money movements fall: subscription renewals, recurring
 * expense due dates, and the expected dates of a monthly income. Pure.
 *
 * MIRROR: packages/shared-utils/src/formatting/cash-flow-dates.ts holds an
 * identical copy (everything after this comment) for the app's offline
 * Safe-to-Spend. The API cannot import shared-utils at runtime (ABA-252/253),
 * so the duplication is deliberate; `cashFlowDatesParity.test.ts` in the app
 * fails if the two bodies drift. Change both together.
 */

export type BillingCycle = 'monthly' | 'yearly' | 'quarterly' | 'weekly';

const DAY_MS = 24 * 60 * 60 * 1000;

const CYCLE_MONTHS: Record<string, number> = { monthly: 1, quarterly: 3, yearly: 12 };

/**
 * `date` moved by whole months onto `day`, or onto the last day of a shorter month. A bare
 * `setMonth` overflows: 31 January + 1 month is 3 March. `day` is the day the payment belongs to;
 * whoever steps repeatedly passes it every time, or a 31st stays on the 28th after February.
 */
export function addMonths(date: Date, months: number, day: number = date.getDate()): Date {
  const next = new Date(date);
  next.setDate(1);
  next.setMonth(next.getMonth() + months);
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(day, lastDay));
  return next;
}

function step(date: Date, cycle: string, direction: 1 | -1, day?: number): Date {
  if (CYCLE_MONTHS[cycle]) return addMonths(date, direction * CYCLE_MONTHS[cycle], day);
  const next = new Date(date);
  if (cycle === 'weekly') next.setDate(next.getDate() + 7 * direction);
  return next;
}

export function addCycle(date: Date, cycle: BillingCycle, day?: number): Date {
  return step(date, cycle, 1, day);
}

export function subtractCycle(date: Date, cycle: BillingCycle, day?: number): Date {
  return step(date, cycle, -1, day);
}

/** Recurring-expense period step (weekly, monthly or yearly). */
export function addPeriod(date: Date, period: string, day?: number): Date {
  return step(date, period, 1, day);
}

/**
 * The day of month a recurring-expense series belongs to, from the dates of its rows. The latest
 * row alone cannot tell: a payment made on 28 February may belong to the 28th or to the 31st. So
 * while a row sits on the last day of its month, the one before it is asked too.
 */
export function seriesDay(dates: Date[]): number {
  let day = 0;
  for (const d of [...dates].sort((a, b) => b.getTime() - a.getTime())) {
    day = Math.max(day, d.getDate());
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    if (d.getDate() !== lastDay) break;
  }
  return day;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Renewal dates of a subscription in [today, until]: an overdue
 * `nextRenewalDate` is walked forward to today first (a renewal due today counts).
 * `renewalDay` is the stored original day, when a short month has moved the date off it.
 */
export function subscriptionOccurrences(
  nextRenewalDate: Date,
  cycle: BillingCycle,
  today: Date,
  until: Date,
  renewalDay?: number | null,
): Date[] {
  let current = new Date(nextRenewalDate);
  const day = renewalDay ?? current.getDate();
  while (current < today) current = addCycle(current, cycle, day);
  const out: Date[] = [];
  while (current <= until) {
    out.push(current);
    current = addCycle(current, cycle, day);
  }
  return out;
}

/**
 * A series' end (`recurringEndsOn`) is inclusive and compared by calendar day; no end = never ends.
 */
export function isWithinSeriesEnd(due: Date, endsOn?: Date | string | null): boolean {
  if (!endsOn) return true;
  // A string is already a calendar day; parsing it would shift it back a day west of UTC.
  return isoDay(due) <= (typeof endsOn === 'string' ? endsOn.slice(0, 10) : isoDay(endsOn));
}

/**
 * The end of a series whose last payment is `steps` periods after `first`. A late "Record" shifts
 * the series by some days, so monthly and yearly series run to the end of that month and weekly
 * ones get three days of slack; without it the last payment would fall off.
 */
export function seriesEndFromCount(first: Date, period: string, steps: number): Date {
  if (period === 'weekly') return new Date(first.getFullYear(), first.getMonth(), first.getDate() + 7 * steps + 3);
  const last = addMonths(startOfDay(first), steps * (CYCLE_MONTHS[period] ?? 0));
  return new Date(last.getFullYear(), last.getMonth() + 1, 0);
}

/**
 * Due dates of a recurring-expense series in (today, until], from its latest
 * instance. Today's and any already-due occurrence are left out: since ABA-945
 * the cron only reminds, so an unpaid one is the bills checklist's "due" row,
 * and once paid it is an expense already counted as spent. `day` is `seriesDay` of its rows.
 */
export function recurringOccurrences(
  latestDate: Date,
  period: string,
  today: Date,
  until: Date,
  endsOn?: Date | string | null,
  day: number = new Date(latestDate).getDate(),
): Date[] {
  let current = addPeriod(new Date(latestDate), period, day);
  while (current <= today) current = addPeriod(current, period, day);
  const out: Date[] = [];
  while (current <= until && isWithinSeriesEnd(current, endsOn)) {
    out.push(current);
    current = addPeriod(current, period, day);
  }
  return out;
}

// Gap range that signals a monthly cadence (matches anomaly's recurring_suggestion).
export const MONTHLY_GAP_MIN = 25;
export const MONTHLY_GAP_MAX = 35;
export const MIN_OCCURRENCES = 2;

export interface IncomeRow {
  amount: unknown;
  currencyCode: string;
  description?: string | null;
  date: Date;
}

export interface MonthlyIncomeSeries {
  /** Normalised description, for labelling. */
  label: string;
  amount: number;
  currencyCode: string;
  lastDate: Date;
  avgGapMs: number;
}

/**
 * Income series with a monthly cadence: grouped by normalised description +
 * amount rounded to 10 + currency, at least two occurrences, every gap 25–35
 * days. `incomes` must be sorted by date ascending.
 */
export function detectMonthlyIncomeSeries(incomes: IncomeRow[]): MonthlyIncomeSeries[] {
  const groups = new Map<string, { label: string; dates: Date[]; amount: number; currencyCode: string }>();
  for (const inc of incomes) {
    const amt = Number(inc.amount);
    const bucket = Math.round(amt / 10) * 10;
    const label = (inc.description || '').trim().toLowerCase();
    const key = `${label}|${bucket}|${inc.currencyCode}`;
    if (!groups.has(key)) groups.set(key, { label: (inc.description || '').trim(), dates: [], amount: amt, currencyCode: inc.currencyCode });
    groups.get(key)!.dates.push(new Date(inc.date));
  }

  const series: MonthlyIncomeSeries[] = [];
  for (const g of groups.values()) {
    if (g.dates.length < MIN_OCCURRENCES) continue;
    let monthly = true;
    for (let i = 1; i < g.dates.length; i++) {
      const gap = (g.dates[i].getTime() - g.dates[i - 1].getTime()) / DAY_MS;
      if (gap < MONTHLY_GAP_MIN || gap > MONTHLY_GAP_MAX) {
        monthly = false;
        break;
      }
    }
    if (!monthly) continue;
    const last = g.dates[g.dates.length - 1];
    series.push({
      label: g.label,
      amount: g.amount,
      currencyCode: g.currencyCode,
      lastDate: last,
      avgGapMs: (last.getTime() - g.dates[0].getTime()) / (g.dates.length - 1),
    });
  }
  return series;
}

/** Expected dates of a monthly income series in [today, until]. */
export function incomeOccurrences(series: MonthlyIncomeSeries, today: Date, until: Date): Date[] {
  const out: Date[] = [];
  let current = new Date(series.lastDate.getTime() + series.avgGapMs);
  // An expected payment that is already overdue is not assumed to still come.
  while (current < today) current = new Date(current.getTime() + series.avgGapMs);
  while (current <= until) {
    out.push(current);
    current = new Date(current.getTime() + series.avgGapMs);
  }
  return out;
}
