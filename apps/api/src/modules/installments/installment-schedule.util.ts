export type IntervalUnit = 'week' | 'month';

export interface SchedulePayment {
  seq: number;
  dueDate: Date; // UTC midnight
  amount: number;
  /** Paid before the plan was entered. */
  paid?: boolean;
}

const DAY_MS = 86_400_000;

/** `YYYY-MM-DD` -> UTC-midnight Date. */
export function parseDateOnly(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

export function formatDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * The n-th due date (0-based) counted from the FIRST date, never from the previous one, so a
 * Jan 31 start gives Feb 28, Mar 31 (not Mar 28). Months clamp to the last day of the month.
 */
export function nthDueDate(first: Date, unit: IntervalUnit, every: number, n: number): Date {
  if (unit === 'week') return new Date(first.getTime() + n * every * 7 * DAY_MS);
  const total = first.getUTCMonth() + n * every;
  const year = first.getUTCFullYear() + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(first.getUTCDate(), lastDay)));
}

/** Splits the total in cents; the last payment takes the rounding remainder. */
export function buildSchedule(
  totalAmount: number,
  count: number,
  unit: IntervalUnit,
  every: number,
  firstDueDate: Date,
): SchedulePayment[] {
  const totalCents = Math.round(totalAmount * 100);
  const base = Math.floor(totalCents / count);
  const out: SchedulePayment[] = [];
  let allocated = 0;
  for (let i = 0; i < count; i++) {
    const cents = i === count - 1 ? totalCents - allocated : base;
    allocated += cents;
    out.push({ seq: i + 1, dueDate: nthDueDate(firstDueDate, unit, every, i), amount: cents / 100 });
  }
  return out;
}

/** A schedule given row by row (a supplier's table), put in date order. Null when a date does not exist. */
export function scheduleFromRows(rows: { amount: number; dueDate: string; paid?: boolean }[]): SchedulePayment[] | null {
  const out = rows.map((r) => ({ dueDate: parseDateOnly(r.dueDate), amount: r.amount, paid: !!r.paid }));
  if (out.some((r, i) => Number.isNaN(r.dueDate.getTime()) || formatDateOnly(r.dueDate) !== rows[i].dueDate)) return null;
  return out.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()).map((r, i) => ({ seq: i + 1, ...r }));
}
