import { financialMonth } from '../../common/utils/financial-month';

export const CLOSE_OUT_PUSH_DAYS_LEFT = 2;

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The account's current financial period and the whole days from `now` to its last day. */
export function closeOutPeriod(now: Date, anchorDay: number | null): { start: Date; end: Date; daysLeft: number } {
  const { start, end } = financialMonth(now, anchorDay);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const lastDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  return { start, end, daysLeft: Math.round((lastDay.getTime() - today.getTime()) / 86_400_000) };
}

/** Same calendar day one month later, clamped to the end of a shorter month. */
export function addOneMonth(d: Date): Date {
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(d.getDate(), last));
}

export interface RecurringRow {
  recurringId: string;
  date: Date;
}

/**
 * Monthly series that should have an instance in [start, end] but have none yet.
 * `latestByRecurringId` is the latest-dated row per series (the template).
 */
export function countMissingRecurring(latestByRecurringId: RecurringRow[], start: Date, end: Date): number {
  let n = 0;
  for (const r of latestByRecurringId) {
    if (r.date.getTime() >= start.getTime()) continue; // already has an instance this period
    const next = addOneMonth(r.date);
    if (next.getTime() >= start.getTime() && next.getTime() <= end.getTime()) n++;
  }
  return n;
}
