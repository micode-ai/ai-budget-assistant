import type { Expense } from '@budget/shared-types';
import { addPeriod, recurringOccurrences, seriesDay } from '@budget/shared-utils';
import { transactionDay } from '@/features/analytics/localDayKey';

type SeriesRow = Pick<Expense, 'id' | 'recurringId' | 'recurringPeriod' | 'recurringEndsOn' | 'date' | 'isDeleted'>;

/**
 * The series of `expense` as far as the loaded rows show it: the latest row (the template the
 * server steps from), its end, and the due dates still ahead up to that end. Due dates are counted
 * from today, not from a row count, so an older anchor on a partly loaded list gives the same ones.
 */
export function seriesStatus(expense: SeriesRow, loaded: SeriesRow[], now: Date) {
  let latest: SeriesRow = expense;
  const dates = [transactionDay(expense.date)];
  for (const e of loaded) {
    if (e.recurringId !== expense.recurringId || e.isDeleted) continue;
    dates.push(transactionDay(e.date));
    if (new Date(e.date).getTime() > new Date(latest.date).getTime()) latest = e;
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // The last due date on or before today, so "N payments still to come" counts from now even when
  // nothing was recorded for months.
  let anchor = transactionDay(latest.date);
  const day = seriesDay(dates);
  while (latest.recurringPeriod && addPeriod(anchor, latest.recurringPeriod, day) <= today) {
    anchor = addPeriod(anchor, latest.recurringPeriod, day);
  }
  const endsOn = latest.recurringEndsOn ?? null;
  const left =
    endsOn && latest.recurringPeriod
      ? recurringOccurrences(anchor, latest.recurringPeriod, today, new Date(8640000000000000), endsOn, day).length
      : null;
  return { anchor, endsOn, left };
}
