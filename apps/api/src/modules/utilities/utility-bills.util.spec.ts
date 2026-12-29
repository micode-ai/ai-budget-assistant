import { compareUtilityBills, toUtilityBill } from './utility-bills.util';

const day = (s: string) => new Date(`${s}T00:00:00Z`);
const charge = (name: string, gross: number, unitPrice: number | null = null) => ({
  name, group: 'energy', basis: 'usage', quantity: null, unitPrice, net: null, vatPercent: null, gross,
});
const row = (o: { from: string; to: string; use: number; amount: number; fixed: number | null; charges?: unknown[]; unit?: string }) =>
  toUtilityBill({
    kind: 'electricity', unit: o.unit ?? 'kwh', consumption: o.use, unitPrice: 0, propertyLabel: null,
    periodStart: day(o.from), periodEnd: day(o.to), meterFrom: null, meterTo: null, fixedCost: o.fixed,
    bill: o.charges ? { charges: o.charges } : null,
    expense: { id: 'e', amount: o.amount, currencyCode: 'PLN', date: day(o.to) },
  });
const before = row({ from: '2026-10-12', to: '2026-11-11', use: 100, amount: 140, fixed: 40, charges: [charge('Energy', 100, 0.8), charge('Fee', 40)] });

describe('toUtilityBill', () => {
  it('prices a unit from the current amount and counts the days inclusively', () => {
    expect(row({ from: '2026-11-12', to: '2026-12-12', use: 85, amount: 133.1, fixed: 39.66 })).toMatchObject({
      days: 31, unitPrice: 1.0993, allInUnitPrice: 1.5659, consumptionPerDay: 2.742,
    });
  });

  it('ignores a fixed part the amount has since dropped below', () => {
    expect(row({ from: '2026-11-12', to: '2026-12-12', use: 10, amount: 30, fixed: 39 })).toMatchObject({ fixedCost: null, unitPrice: 3 });
  });
});

describe('compareUtilityBills', () => {
  it('splits a change into use, price and fixed charges that add up', () => {
    const now = row({ from: '2026-11-12', to: '2026-12-12', use: 120, amount: 189, fixed: 45, charges: [charge('ENERGY', 144, 0.96), charge('Fee', 45)] });
    const c = compareUtilityBills(now, before)!;
    expect(c).toMatchObject({ amountChange: 49, dueToConsumption: 20, dueToUnitPrice: 24, dueToFixedCharges: 5, samePeriodLength: true });
    expect(c.chargeChanges[0]).toEqual({ name: 'ENERGY', from: 100, to: 144, unitPriceFrom: 0.8, unitPriceTo: 0.96 });
  });

  it('prices both bills whole when one has no known fixed part', () => {
    const now = row({ from: '2026-11-12', to: '2026-12-12', use: 100, amount: 140, fixed: null });
    expect(compareUtilityBills(now, before)).toMatchObject({ amountChange: 0, dueToUnitPrice: 0, dueToFixedCharges: 0 });
  });

  it('flags periods of a different length and refuses different units', () => {
    const long = row({ from: '2026-11-12', to: '2027-01-12', use: 200, amount: 240, fixed: 40 });
    expect(compareUtilityBills(long, before)!.samePeriodLength).toBe(false);
    expect(compareUtilityBills(row({ from: '2026-11-12', to: '2026-12-12', use: 1, amount: 9, fixed: null, unit: 'gj' }), before)).toBeNull();
  });
});
