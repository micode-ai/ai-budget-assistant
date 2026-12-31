import {
  addCycle,
  addPeriod,
  isoDay,
  recurringOccurrences,
  seriesDay,
  seriesEndFromCount,
  subscriptionOccurrences,
  subtractCycle,
} from './cash-flow-dates';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

describe('payments due on the 29th to 31st (ABA-1129)', () => {
  it.each([
    [29, ['2027-02-28', '2027-03-29', '2027-04-29']],
    [30, ['2027-02-28', '2027-03-30', '2027-04-30']],
    [31, ['2027-02-28', '2027-03-31', '2027-04-30']],
  ])('a series from January %i uses the last day of a shorter month and comes back', (day, expected) => {
    const start = d(2027, 1, day);
    expect(recurringOccurrences(start, 'monthly', start, d(2027, 4, 30)).map(isoDay)).toEqual(expected);
    expect(subscriptionOccurrences(start, 'monthly', d(2027, 2, 1), d(2027, 4, 30)).map(isoDay)).toEqual(expected);
  });

  it('uses 29 February in a leap year', () => {
    expect(isoDay(addPeriod(d(2028, 1, 31), 'monthly'))).toBe('2028-02-29');
  });

  it('returns a yearly series to 29 February', () => {
    const start = d(2028, 2, 29);
    expect(recurringOccurrences(start, 'yearly', start, d(2032, 12, 31)).map(isoDay)).toEqual([
      '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29',
    ]);
  });

  it('steps back the same way', () => {
    expect(isoDay(subtractCycle(d(2027, 3, 31), 'monthly'))).toBe('2027-02-28');
    expect(isoDay(subtractCycle(d(2027, 2, 28), 'monthly', 31))).toBe('2027-01-31');
    expect(isoDay(subtractCycle(d(2027, 5, 31), 'quarterly'))).toBe('2027-02-28');
  });

  it('continues a subscription from February on its stored day', () => {
    expect(isoDay(addCycle(d(2027, 2, 28), 'monthly', 31))).toBe('2027-03-31');
    expect(subscriptionOccurrences(d(2027, 2, 28), 'monthly', d(2027, 2, 1), d(2027, 4, 30), 31).map(isoDay)).toEqual([
      '2027-02-28', '2027-03-31', '2027-04-30',
    ]);
  });

  it('ignores the day for a weekly cycle and keeps the time', () => {
    expect(isoDay(addCycle(d(2027, 1, 31), 'weekly', 31))).toBe('2027-02-07');
    expect(addCycle(new Date(2027, 0, 31, 9, 30), 'monthly')).toEqual(new Date(2027, 1, 28, 9, 30));
  });

  it('ends a counted series in the month of its last payment', () => {
    expect(isoDay(seriesEndFromCount(d(2027, 1, 31), 'monthly', 1))).toBe('2027-02-28');
  });
});

describe('seriesDay', () => {
  it('is the day of the latest row when that row is not at a month end', () => {
    expect(seriesDay([d(2027, 1, 31), d(2027, 2, 15)])).toBe(15);
    expect(seriesDay([d(2027, 5, 30), d(2027, 4, 30), d(2027, 3, 31)])).toBe(30);
  });

  it('looks past a short month for the day it stands for, in any order', () => {
    expect(seriesDay([d(2027, 1, 31), d(2027, 2, 28)])).toBe(31);
    expect(seriesDay([d(2027, 2, 28), d(2027, 1, 30)])).toBe(30);
    expect(seriesDay([d(2027, 4, 30), d(2027, 3, 31), d(2027, 2, 28)])).toBe(31);
  });

  it('leaves a real 28th alone', () => {
    expect(seriesDay([d(2027, 2, 28), d(2027, 1, 28)])).toBe(28);
    expect(seriesDay([d(2027, 2, 28)])).toBe(28);
  });
});
