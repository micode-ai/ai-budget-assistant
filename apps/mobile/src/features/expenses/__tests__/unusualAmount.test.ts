import { detectUnusualAmount, type UnusualAmountSample } from '../unusualAmount';

const h = (amount: number, over: Partial<UnusualAmountSample> = {}): UnusualAmountSample => ({
  amount,
  categoryId: 'c1',
  currencyCode: 'EUR',
  ...over,
});
const hist = [10, 12, 15, 11, 14, 13].map((a) => h(a));
const base = { categoryId: 'c1', currencyCode: 'EUR', history: hist };

describe('detectUnusualAmount', () => {
  it('suggests a decimal shift for 1250', () => {
    expect(detectUnusualAmount({ ...base, amount: 1250 })?.suggestion).toBe(12.5);
  });
  it('suggests dropping one zero for 125', () => {
    expect(detectUnusualAmount({ ...base, amount: 125 })?.suggestion).toBe(12.5);
  });
  it('ignores normal amounts and amounts under the floor', () => {
    expect(detectUnusualAmount({ ...base, amount: 40 })).toBeNull();
    expect(detectUnusualAmount({ ...base, amount: 120 })).toBeNull();
    expect(detectUnusualAmount({ ...base, history: [1, 1, 1, 1, 1].map((a) => h(a)), amount: 30 })).toBeNull();
  });
  it('needs enough history in the same category and currency', () => {
    expect(detectUnusualAmount({ ...base, history: hist.slice(0, 4), amount: 1250 })).toBeNull();
    expect(detectUnusualAmount({ ...base, currencyCode: 'USD', amount: 1250 })).toBeNull();
    expect(detectUnusualAmount({ ...base, categoryId: undefined, amount: 1250 })).toBeNull();
  });
  it('skips debts and splits, and excludes debt/deleted/planned history', () => {
    expect(detectUnusualAmount({ ...base, amount: 1250, isDebt: true })).toBeNull();
    expect(detectUnusualAmount({ ...base, amount: 1250, isSplit: true })).toBeNull();
    const poisoned = hist.map((x) => ({ ...x, isDeleted: true }));
    expect(detectUnusualAmount({ ...base, history: poisoned, amount: 1250 })).toBeNull();
  });
});
