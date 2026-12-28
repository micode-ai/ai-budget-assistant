import { isWithinSeriesEnd, recurringOccurrences, seriesEndFromCount } from './cash-flow-dates';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

describe('recurring series end (ABA-1068)', () => {
  it('is inclusive, and absent means never', () => {
    expect(isWithinSeriesEnd(d(2026, 6, 30), d(2026, 6, 30))).toBe(true);
    expect(isWithinSeriesEnd(d(2026, 7, 1), d(2026, 6, 30))).toBe(false);
    expect(isWithinSeriesEnd(d(2099, 1, 1), null)).toBe(true);
  });

  it('reads a date string as a calendar day', () => {
    expect(isWithinSeriesEnd(d(2026, 6, 30), '2026-06-30')).toBe(true);
  });

  it('keeps every payment of a series that starts at a month end', () => {
    for (const count of [2, 3, 12]) {
      const end = seriesEndFromCount(d(2026, 1, 31), 'monthly', count - 1);
      // The first payment is the recorded one, so the rest are still to come.
      expect(recurringOccurrences(d(2026, 1, 31), 'monthly', d(2026, 1, 31), d(2030, 1, 1), end)).toHaveLength(count - 1);
    }
    const yearly = seriesEndFromCount(d(2028, 2, 29), 'yearly', 1);
    expect(recurringOccurrences(d(2028, 2, 29), 'yearly', d(2028, 2, 29), d(2035, 1, 1), yearly)).toHaveLength(1);
  });

  it('cuts occurrences at the end', () => {
    const out = recurringOccurrences(d(2026, 1, 5), 'monthly', d(2026, 1, 10), d(2026, 12, 31), d(2026, 3, 31));
    expect(out).toEqual([d(2026, 2, 5), d(2026, 3, 5)]);
  });

  it('turns a number of payments into an end that survives a late record', () => {
    // 12 payments from 20 January: the last is due 20 December, the series runs to the month end.
    expect(seriesEndFromCount(d(2026, 1, 20), 'monthly', 11)).toEqual(d(2026, 12, 31));
    expect(seriesEndFromCount(d(2026, 1, 5), 'weekly', 3)).toEqual(d(2026, 1, 29));
    expect(seriesEndFromCount(d(2026, 5, 2), 'yearly', 0)).toEqual(d(2026, 5, 31));
  });
});
