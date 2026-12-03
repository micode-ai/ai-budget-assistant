import { estimateTripBudget, median } from './trip-budget-estimate.util';

const d = (s: string) => new Date(s + 'T00:00:00Z');
const trip = (total: number, members: number, days: number, cat = 'Food') => ({
  rows: [{ date: d('2026-01-01'), amount: total, categoryName: cat }],
  memberCount: members,
  tripStartDate: d('2026-01-01'),
  tripEndDate: d(`2026-01-${String(days).padStart(2, '0')}`),
});

describe('estimateTripBudget', () => {
  it('median handles odd, even, empty', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBe(0);
  });

  it('is unavailable with no trips or only empty trips', () => {
    expect(estimateTripBudget({ trips: [], days: 5, travellers: 2, currencyCode: 'EUR' })).toEqual({ available: false });
    expect(estimateTripBudget({ trips: [{ rows: [], memberCount: 2 }], days: 5, travellers: 2, currencyCode: 'EUR' })).toEqual({ available: false });
  });

  it('scales a single trip and flags low confidence', () => {
    // 1000 / 2 people / 10 days = 50 pp/day
    const r = estimateTripBudget({ trips: [trip(1000, 2, 10)], days: 4, travellers: 3, currencyCode: 'EUR' });
    expect(r).toMatchObject({ available: true, confidence: 'low', perPersonPerDay: 50, total: 600, basedOnTrips: 1 });
  });

  it('uses the median so one outlier trip does not dominate', () => {
    const r = estimateTripBudget({
      trips: [trip(1000, 2, 10), trip(1200, 2, 10), trip(20000, 2, 10)],
      days: 10, travellers: 1, currencyCode: 'EUR',
    });
    expect(r).toMatchObject({ available: true, confidence: 'ok', perPersonPerDay: 60, total: 600 });
  });

  it('category percents sum to 100 and amounts to the total', () => {
    const t = {
      rows: [
        { date: d('2026-01-01'), amount: 300, categoryName: 'Food' },
        { date: d('2026-01-01'), amount: 100, categoryName: 'Transport' },
        { date: d('2026-01-02'), amount: 100, categoryName: null },
      ],
      memberCount: 1, tripStartDate: d('2026-01-01'), tripEndDate: d('2026-01-05'),
    };
    const r = estimateTripBudget({ trips: [t], days: 5, travellers: 1, currencyCode: 'USD' });
    if (!r.available) throw new Error('expected available');
    expect(r.categories.map((c) => c.name)).toEqual(['Food', 'Transport']);
    expect(r.categories.reduce((s, c) => s + c.percent, 0)).toBe(100);
    expect(r.categories.reduce((s, c) => s + c.amount, 0)).toBeCloseTo(r.total, 1);
  });
});
