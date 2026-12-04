import { decideForYou, forYouActive, forYouSettled, markUnopenable, type ForYouLoadState } from '../forYouGate';
import { forYouProbes } from '../buildForYouCandidates';
import { FOR_YOU_RULES } from '../forYouRules';
import { EMPTY_FOR_YOU_STATE, type ForYouCandidate } from '../selectForYou';

const c = (ruleId: string, o: Partial<ForYouCandidate> = {}): ForYouCandidate => ({
  ruleId, triggered: true, available: true, used: false, ...o,
});
const T = '2026-12-04';
const PROBES = forYouProbes(FOR_YOU_RULES);
const loaded: ForYouLoadState = {
  accountId: 'acc-1',
  transactionsHydratedFor: 'acc-1',
  debtsLoadedFor: 'acc-1',
  seedsSettled: { installments: true, trackedSubscriptions: true, shoppingItems: true, groups: true },
  installmentsReadyFor: 'acc-1',
};

describe('forYouActive', () => {
  it('is active only when enabled, ready and What’s New was not shown this session', () => {
    expect(forYouActive({ enabled: true, ready: true, whatsNewShown: false })).toBe(true);
    expect(forYouActive({ enabled: false, ready: true, whatsNewShown: false })).toBe(false);
    expect(forYouActive({ enabled: true, ready: false, whatsNewShown: false })).toBe(false);
    expect(forYouActive({ enabled: true, ready: true, whatsNewShown: true })).toBe(false);
  });

  it('is inactive while the first-week card does not allow it, and defaults to allowed', () => {
    expect(forYouActive({ enabled: true, ready: true, whatsNewShown: false, firstWeekAllows: false })).toBe(false);
    expect(forYouActive({ enabled: true, ready: true, whatsNewShown: false, firstWeekAllows: true })).toBe(true);
    expect(forYouActive({ enabled: true, ready: true, whatsNewShown: false })).toBe(true);
  });
});

describe('forYouSettled', () => {
  it('is settled once every rule probe has answered for the current account', () => {
    expect(forYouSettled(PROBES, loaded)).toBe(true);
  });

  it('waits for transactions hydrated for THIS account', () => {
    expect(forYouSettled(PROBES, { ...loaded, transactionsHydratedFor: null })).toBe(false);
    expect(forYouSettled(PROBES, { ...loaded, transactionsHydratedFor: 'acc-0' })).toBe(false);
    expect(forYouSettled([], { ...loaded, transactionsHydratedFor: null })).toBe(false);
    expect(forYouSettled(PROBES, { ...loaded, accountId: null })).toBe(false);
  });

  it('waits for debts loaded for this account', () => {
    expect(forYouSettled(PROBES, { ...loaded, debtsLoadedFor: 'acc-0' })).toBe(false);
  });

  it('waits for every seeded probe it reads', () => {
    expect(forYouSettled(PROBES, { ...loaded, seedsSettled: { ...loaded.seedsSettled, installments: false } })).toBe(false);
    expect(forYouSettled(PROBES, { ...loaded, seedsSettled: { ...loaded.seedsSettled, shoppingItems: undefined } })).toBe(false);
  });

  it('waits for the installment plans to have actually LOADED for this account, not merely started', () => {
    // installmentStore stamps loadedAccountId at load start, so the seed reads done mid-flight.
    expect(PROBES).toContain('installments');
    expect(forYouSettled(PROBES, { ...loaded, installmentsReadyFor: null })).toBe(false);
    expect(forYouSettled(PROBES, { ...loaded, installmentsReadyFor: 'acc-0' })).toBe(false);
    expect(forYouSettled(['installments'], { ...loaded, installmentsReadyFor: 'acc-1' })).toBe(true);
    expect(
      forYouSettled(['installments'], { ...loaded, seedsSettled: { installments: false }, installmentsReadyFor: 'acc-1' }),
    ).toBe(false);
  });

  it('a probe with no readiness signal never counts as settled', () => {
    expect(forYouSettled(['budgets'], loaded)).toBe(false);
  });
});

describe('markUnopenable', () => {
  it('a rule whose feature has no href is unavailable; the others are untouched', () => {
    const out = markUnopenable([c('a'), c('b')], (id) => id !== 'a');
    expect(out).toEqual([c('a', { available: false }), c('b')]);
  });
});

describe('decideForYou', () => {
  const base = { active: true, settled: true, candidates: [c('a'), c('b')], stored: EMPTY_FOR_YOU_STATE, today: T };

  it('disabled / What’s New shown (inactive) → no pick, no write', () => {
    expect(decideForYou({ ...base, active: false })).toEqual({ showRuleId: null, next: null });
    expect(decideForYou({ ...base, candidates: null })).toEqual({ showRuleId: null, next: null });
  });

  it('not settled → no pick, no write', () => {
    expect(decideForYou({ ...base, settled: false })).toEqual({ showRuleId: null, next: null });
  });

  it('not settled → keeps showing the stored current while it is available and not used, still no write', () => {
    const stored = { ...EMPTY_FOR_YOU_STATE, currentRuleId: 'b' };
    expect(decideForYou({ ...base, settled: false, stored })).toEqual({ showRuleId: 'b', next: null });
    // Trigger not yet known (store not loaded) does not hide it.
    expect(decideForYou({ ...base, settled: false, stored, candidates: [c('a'), c('b', { triggered: false })] }).showRuleId).toBe('b');
    expect(decideForYou({ ...base, settled: false, stored, candidates: [c('a'), c('b', { used: true })] }).showRuleId).toBeNull();
    expect(decideForYou({ ...base, settled: false, stored, candidates: [c('a'), c('b', { available: false })] }).showRuleId).toBeNull();
  });

  it('settled → picks and persists', () => {
    expect(decideForYou(base)).toEqual({ showRuleId: 'a', next: { ...EMPTY_FOR_YOU_STATE, currentRuleId: 'a' } });
  });

  it('an unopenable rule is skipped for the next one', () => {
    const candidates = markUnopenable([c('a'), c('b')], (id) => id !== 'a');
    expect(decideForYou({ ...base, candidates }).showRuleId).toBe('b');
  });
});
