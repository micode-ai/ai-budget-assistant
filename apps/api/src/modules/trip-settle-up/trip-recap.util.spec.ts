import { buildTripRecap } from './trip-recap.util';

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe('buildTripRecap', () => {
  const base = { memberCount: 2, currencyCode: 'EUR' as const, fxApproximate: false };

  it('totals, per person, per day, biggest day and top categories', () => {
    const r = buildTripRecap({
      ...base,
      tripStartDate: d('2026-07-01'),
      tripEndDate: d('2026-07-04'),
      rows: [
        { date: d('2026-07-01'), amount: 100, categoryName: 'Food' },
        { date: d('2026-07-02'), amount: 300, categoryName: 'Hotel' },
        { date: d('2026-07-02'), amount: 100, categoryName: 'Food' },
      ],
    });
    expect(r.total).toBe(500);
    expect(r.dayCount).toBe(4);
    expect(r.perPerson).toBe(250);
    expect(r.perPersonPerDay).toBe(62.5);
    expect(r.biggestDay).toEqual({ date: '2026-07-02', amount: 400 });
    expect(r.topCategories[0]).toEqual({ name: 'Hotel', amount: 300, percent: 60 });
    expect(r.topCategories).toHaveLength(2);
  });

  it('excludes unknown-rate rows and flags fxApproximate', () => {
    const r = buildTripRecap({
      ...base,
      rows: [
        { date: d('2026-07-01'), amount: 50, categoryName: null },
        { date: d('2026-07-01'), amount: null, categoryName: 'X' },
      ],
    });
    expect(r.total).toBe(50);
    expect(r.fxApproximate).toBe(true);
    expect(r.expenseCount).toBe(1);
    expect(r.topCategories).toEqual([]);
  });

  it('falls back to the expense date span and never divides by zero', () => {
    const r = buildTripRecap({
      ...base,
      memberCount: 0,
      rows: [
        { date: d('2026-07-01'), amount: 10, categoryName: 'A' },
        { date: d('2026-07-03'), amount: 20, categoryName: 'A' },
      ],
    });
    expect(r.dayCount).toBe(3);
    expect(r.memberCount).toBe(1);
    const empty = buildTripRecap({ ...base, rows: [] });
    expect(empty.total).toBe(0);
    expect(empty.dayCount).toBe(1);
    expect(empty.biggestDay).toBeNull();
  });
});
