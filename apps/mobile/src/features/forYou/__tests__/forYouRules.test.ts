import { FEATURE_REGISTRY } from '../../catalog/featureRegistry';
import { FOR_YOU_RULES, isInMonthEndWindow } from '../forYouRules';

describe('FOR_YOU_RULES', () => {
  it('points every rule at a registry feature', () => {
    const ids = new Set(FEATURE_REGISTRY.map((e) => e.id));
    for (const r of FOR_YOU_RULES) expect(ids.has(r.featureId)).toBe(true);
  });

  // useForYouSuggestion passes `probeFlags: false`: a rule on a flag-gated feature would never be
  // available. If this fails, flip that to `probeFlags: active` (and drop this test).
  it('targets no flag-gated feature', () => {
    for (const r of FOR_YOU_RULES) {
      const entry = FEATURE_REGISTRY.find((e) => e.id === r.featureId);
      const flagged = (entry?.when ?? []).some((c) => typeof c === 'object' && 'flag' in c);
      expect({ rule: r.id, flagged }).toEqual({ rule: r.id, flagged: false });
    }
  });

  it('has unique ids in the agreed priority order', () => {
    const ids = FOR_YOU_RULES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      'price-check', 'inflation', 'installments', 'all-accounts', 'rate-alerts',
      'subscriptions', 'purchase-requests', 'basket-compare', 'real-salary', 'close-out',
    ]);
  });
});

describe('isInMonthEndWindow', () => {
  const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);
  it('calendar month (null anchor)', () => {
    expect(isInMonthEndWindow(d(2026, 12, 29), null)).toBe(true);
    expect(isInMonthEndWindow(d(2026, 12, 30), null)).toBe(true);
    expect(isInMonthEndWindow(d(2026, 12, 31), null)).toBe(true);
    expect(isInMonthEndWindow(d(2026, 12, 28), null)).toBe(false);
    expect(isInMonthEndWindow(d(2027, 2, 26), null)).toBe(true);
    expect(isInMonthEndWindow(d(2027, 2, 25), null)).toBe(false);
  });
  it('anchored month (anchor 10)', () => {
    expect(isInMonthEndWindow(d(2026, 12, 7), 10)).toBe(true);
    expect(isInMonthEndWindow(d(2026, 12, 8), 10)).toBe(true);
    expect(isInMonthEndWindow(d(2026, 12, 9), 10)).toBe(true);
    expect(isInMonthEndWindow(d(2026, 12, 10), 10)).toBe(false);
    expect(isInMonthEndWindow(d(2026, 12, 6), 10)).toBe(false);
  });
  it('anchor 31 in February clamps to the month end', () => {
    for (const day of [25, 26, 27]) expect(isInMonthEndWindow(d(2027, 2, day), 31)).toBe(true);
    expect(isInMonthEndWindow(d(2027, 2, 24), 31)).toBe(false);
    expect(isInMonthEndWindow(d(2027, 2, 28), 31)).toBe(false);
  });
});
