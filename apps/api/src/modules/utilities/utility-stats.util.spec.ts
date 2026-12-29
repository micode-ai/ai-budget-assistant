import { billMonthDate, computeUtilityStats, UtilityEntry } from './utility-stats.util';

const e = (month: string, consumption: number, cost: number | null, kind: UtilityEntry['kind'] = 'electricity'): UtilityEntry => ({
  date: new Date(`${month}-10T00:00:00Z`),
  kind,
  unit: 'kwh',
  consumption,
  cost,
});

describe('computeUtilityStats', () => {
  it('buckets by month and derives the unit price', () => {
    const [s] = computeUtilityStats([e('2026-01', 100, 50), e('2026-01', 100, 70), e('2026-02', 100, 60)]);
    expect(s.months).toEqual([
      { month: '2026-01', consumption: 200, cost: 120, unitPrice: 0.6, excludesFixed: false },
      { month: '2026-02', consumption: 100, cost: 60, unitPrice: 0.6, excludesFixed: false },
    ]);
  });

  it('ignores non-positive consumption and keeps kinds apart', () => {
    const out = computeUtilityStats([e('2026-01', 0, 10), e('2026-01', 10, 5, 'water')]);
    expect(out.map((s) => s.kind)).toEqual(['water']);
  });

  it('excludes an unknown-rate cost from the unit price', () => {
    const [s] = computeUtilityStats([e('2026-01', 100, 50), e('2026-01', 100, null)]);
    expect(s.months[0]).toMatchObject({ consumption: 200, cost: 50, unitPrice: 0.5 });
  });

  it('nudges only above 10% over the 3-month mean', () => {
    const base = [e('2026-01', 100, 50), e('2026-02', 100, 50), e('2026-03', 100, 50)];
    expect(computeUtilityStats([...base, e('2026-04', 100, 55)])[0].priceNudge).toBeNull();
    const nudge = computeUtilityStats([...base, e('2026-04', 100, 60)])[0].priceNudge;
    expect(nudge).toMatchObject({ month: '2026-04', risePct: 20 });
  });

  it('needs two earlier priced months for a nudge', () => {
    expect(computeUtilityStats([e('2026-01', 100, 50), e('2026-02', 100, 90)])[0].priceNudge).toBeNull();
  });

  it('gives year-over-year only with 12+ months', () => {
    const months = Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}`);
    const entries = months.map((m) => e(m, 100, 50));
    expect(computeUtilityStats(entries)[0].yearOverYear).toBeNull();
    const out = computeUtilityStats([...entries, e('2026-01', 50, 30)])[0];
    expect(out.yearOverYear).toEqual({
      month: '2026-01',
      previousMonth: '2025-01',
      unitPriceChangePct: 20,
      consumptionChangePct: -50,
    });
  });

  it('prices a unit without the fixed charges when they are known', () => {
    const [s] = computeUtilityStats([{ ...e('2026-11', 85, 133.1), fixedCost: 39.66 }]);
    expect(s.months[0]).toMatchObject({ cost: 133.1, unitPrice: 1.0993, excludesFixed: true });
  });

  it('never compares a price with fixed charges to one without them', () => {
    const lean = (m: string) => ({ ...e(m, 100, 60), fixedCost: 30 });
    const s = computeUtilityStats([lean('2026-01'), lean('2026-02'), lean('2026-03'), e('2026-04', 100, 60)])[0];
    expect(s.priceNudge).toBeNull();
  });

  it('puts a bill in the month its period is centred on', () => {
    const d = (x: string) => new Date(`${x}T00:00:00Z`);
    expect(billMonthDate(d('2026-11-12'), d('2026-12-12'), d('2027-01-04')).toISOString().slice(0, 7)).toBe('2026-11');
    expect(billMonthDate(null, null, d('2027-01-04'))).toEqual(d('2027-01-04'));
  });

  it('never adds m³ to kWh: a supplier that changed its unit gets its own card', () => {
    const s = computeUtilityStats([
      { ...e('2026-10', 100, 60, 'gas'), unit: 'm3' },
      e('2026-11', 1100, 70, 'gas'),
    ]);
    expect(s.map((k) => [k.unit, k.months.map((m) => m.consumption)])).toEqual([['kwh', [1100]], ['m3', [100]]]);
  });
});
