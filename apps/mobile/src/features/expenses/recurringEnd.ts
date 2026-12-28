import type { RecurringPeriod } from '@budget/shared-types';
import { seriesEndFromCount } from '@budget/shared-utils';
import { transactionDay } from '@/features/analytics/localDayKey';
import { toDateInputValue } from '@/utils/dateInput';

export type SeriesEndMode = 'never' | 'date' | 'count';

export interface SeriesEndChoice {
  endsMode: SeriesEndMode;
  endsDate: Date;
  /** Typed number of payments. */
  endsCount: string;
}

const MAX_COUNT = 600;

/**
 * The `recurringEndsOn` a choice stands for. `anchor` is the date the count starts from and
 * `offset` what turns the typed number into periods after it: -1 when the anchor is itself
 * payment 1, 0 when the number counts payments still to come. `undefined` = not a usable number.
 */
export function resolveSeriesEnd(
  choice: SeriesEndChoice,
  anchor: Date,
  period: RecurringPeriod,
  offset: -1 | 0,
): string | null | undefined {
  if (choice.endsMode === 'never') return null;
  if (choice.endsMode === 'date') return toDateInputValue(choice.endsDate);
  const count = Number(choice.endsCount.trim());
  if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) return undefined;
  return toDateInputValue(seriesEndFromCount(transactionDay(anchor), period, count + offset));
}
