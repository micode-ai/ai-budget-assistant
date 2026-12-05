import { buildForYouCandidates, forYouProbes } from '../buildForYouCandidates';
import { FOR_YOU_RULES, type ForYouRule } from '../forYouRules';
import type { FeatureContext } from '../../catalog/featureConditions';

const ctx = (o: Partial<FeatureContext> = {}): FeatureContext => ({
  canEdit: true,
  accountType: 'personal',
  accountCount: 1,
  platform: 'android',
  flags: {},
  ...o,
});

const rule = (id: string): ForYouRule => {
  const r = FOR_YOU_RULES.find((x) => x.id === id);
  if (!r) throw new Error(`no rule ${id}`);
  return r;
};

type Input = Parameters<typeof buildForYouCandidates>[0];
const build = (rules: readonly ForYouRule[], o: Partial<Input> = {}) =>
  buildForYouCandidates({
    rules,
    ctx: ctx(),
    isFreeTier: false,
    visited: {},
    probes: {},
    now: new Date(2026, 11, 4, 12),
    anchorDay: null,
    ...o,
  });
const one = (id: string, o: Partial<Input> = {}) => build([rule(id)], o)[0];

describe('buildForYouCandidates', () => {
  it('returns one candidate per rule, in rule order', () => {
    expect(build(FOR_YOU_RULES).map((c) => c.ruleId)).toEqual(FOR_YOU_RULES.map((r) => r.id));
  });

  it('a probe trigger mirrors the probe answer (missing = false)', () => {
    expect(one('price-check', { probes: { receiptExpenses: true } }).triggered).toBe(true);
    expect(one('price-check', { probes: { receiptExpenses: false } }).triggered).toBe(false);
    expect(one('price-check').triggered).toBe(false);
  });

  it('the sharedAccount condition holds for a shared account, not a personal one', () => {
    expect(one('purchase-requests', { ctx: ctx({ accountType: 'shared' }) }).triggered).toBe(true);
    expect(one('purchase-requests', { ctx: ctx({ accountType: 'personal' }) }).triggered).toBe(false);
  });

  it('the multipleAccounts condition holds from two accounts', () => {
    expect(one('all-accounts', { ctx: ctx({ accountCount: 2 }) }).triggered).toBe(true);
    expect(one('all-accounts', { ctx: ctx({ accountCount: 1 }) }).triggered).toBe(false);
  });

  it('For you skips the all-accounts rule when it is suppressed', () => {
    const multi = { ctx: ctx({ accountCount: 2 }) };
    expect(one('all-accounts', multi).available).toBe(true);
    expect(one('all-accounts', { ...multi, suppressedFeatureIds: ['all-accounts'] }).available).toBe(false);
    // Only the named feature is suppressed.
    expect(one('purchase-requests', { ctx: ctx({ accountType: 'shared' }), suppressedFeatureIds: ['all-accounts'] }).available).toBe(true);
  });

  it('the month-end trigger follows the financial-month window', () => {
    expect(one('close-out', { now: new Date(2026, 11, 30, 12), anchorDay: null }).triggered).toBe(true);
    expect(one('close-out', { now: new Date(2026, 11, 15, 12), anchorDay: null }).triggered).toBe(false);
  });

  it('a Pro feature is unavailable to a free user and available to a paid one', () => {
    const probes = { shoppingItems: true };
    expect(one('basket-compare', { probes, isFreeTier: true }).available).toBe(false);
    expect(one('basket-compare', { probes, isFreeTier: false }).available).toBe(true);
  });

  it('a feature hidden by its visibility conditions is unavailable', () => {
    expect(one('purchase-requests', { ctx: ctx({ accountType: 'personal' }) }).available).toBe(false);
    expect(one('purchase-requests', { ctx: ctx({ accountType: 'shared' }) }).available).toBe(true);
    expect(one('all-accounts', { ctx: ctx({ accountCount: 1 }) }).available).toBe(false);
  });

  it('used = visited, or the entry usedWhen probe answered true', () => {
    expect(one('installments').used).toBe(false);
    expect(one('installments', { visited: { installments: '2026-12-01' } }).used).toBe(true);
    expect(one('installments', { probes: { installments: true } }).used).toBe(true);
    expect(one('installments', { probes: { installments: false } }).used).toBe(false);
  });

  it('an unknown feature id is never available', () => {
    const c = build([{ id: 'x', featureId: 'no-such-feature', trigger: { probe: 'expenses' } }], {
      probes: { expenses: true },
    })[0];
    expect(c).toEqual({ ruleId: 'x', triggered: true, available: false, used: false });
  });
});

describe('forYouProbes', () => {
  it('lists trigger probes and the suggested features usedWhen probes, once each', () => {
    const probes = forYouProbes(FOR_YOU_RULES);
    expect(new Set(probes).size).toBe(probes.length);
    expect(probes).toEqual(
      expect.arrayContaining([
        'receiptExpenses',
        'debts',
        'multiCurrencyExpenses',
        'recurringExpenses',
        'shoppingItems',
        'incomes',
        'installments',
        'trackedSubscriptions',
      ])
    );
  });
});
