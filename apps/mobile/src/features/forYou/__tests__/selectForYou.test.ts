import { addDays, EMPTY_FOR_YOU_STATE, resolveForYou, snoozeForYou, type ForYouCandidate } from '../selectForYou';

const c = (ruleId: string, o: Partial<ForYouCandidate> = {}): ForYouCandidate => ({
  ruleId, triggered: true, available: true, used: false, ...o,
});
const T = '2026-12-04';

describe('resolveForYou', () => {
  it('picks the first eligible and stores it', () => {
    const r = resolveForYou(EMPTY_FOR_YOU_STATE, [c('a'), c('b')], T);
    expect(r.showRuleId).toBe('a');
    expect(r.next.currentRuleId).toBe('a');
  });

  it('keeps an eligible current instead of reshuffling', () => {
    const state = { ...EMPTY_FOR_YOU_STATE, currentRuleId: 'b' };
    expect(resolveForYou(state, [c('a'), c('b')], T).showRuleId).toBe('b');
  });

  it('a used current ends with a gap', () => {
    const state = { ...EMPTY_FOR_YOU_STATE, currentRuleId: 'a' };
    const cands = [c('a', { used: true }), c('b')];
    const r = resolveForYou(state, cands, T);
    expect(r.showRuleId).toBeNull();
    expect(r.next).toEqual({ currentRuleId: null, snoozedUntil: {}, lastEndedOn: T });
    expect(resolveForYou(r.next, cands, '2026-12-06').showRuleId).toBeNull();
    expect(resolveForYou(r.next, cands, '2026-12-07').showRuleId).toBe('b');
  });

  it.each([{ available: false }, { triggered: false }])('ineligible current (%o) falls through without a gap', (o) => {
    const state = { ...EMPTY_FOR_YOU_STATE, currentRuleId: 'a' };
    const r = resolveForYou(state, [c('a', o), c('b')], T);
    expect(r.showRuleId).toBe('b');
    expect(r.next.lastEndedOn).toBeNull();
    expect(r.next.currentRuleId).toBe('b');
  });

  it('skips a snoozed rule through its last day, eligible after', () => {
    const state = { ...EMPTY_FOR_YOU_STATE, snoozedUntil: { a: '2027-01-03' } };
    expect(resolveForYou(state, [c('a'), c('b')], T).showRuleId).toBe('b');
    expect(resolveForYou(state, [c('a')], '2027-01-03').showRuleId).toBeNull();
    expect(resolveForYou(state, [c('a')], '2027-01-04').showRuleId).toBe('a');
  });

  it('never selects used or unavailable candidates', () => {
    const r = resolveForYou(EMPTY_FOR_YOU_STATE, [c('a', { used: true }), c('b', { available: false })], T);
    expect(r.showRuleId).toBeNull();
    expect(r.next).toEqual(EMPTY_FOR_YOU_STATE);
  });
});

describe('resolveForYou edge cases', () => {
  it('used wins over unavailable on the current rule', () => {
    const state = { ...EMPTY_FOR_YOU_STATE, currentRuleId: 'a' };
    const r = resolveForYou(state, [c('a', { used: true, available: false }), c('b')], T);
    expect(r.showRuleId).toBeNull();
    expect(r.next.lastEndedOn).toBe(T);
  });
  it('a current rule with no candidate is cleared without a gap', () => {
    const state = { ...EMPTY_FOR_YOU_STATE, currentRuleId: 'gone' };
    const r = resolveForYou(state, [c('b')], T);
    expect(r.showRuleId).toBe('b');
    expect(r.next.lastEndedOn).toBeNull();
  });
});

describe('snoozeForYou', () => {
  it('snoozes 30 days, clears current, starts the gap', () => {
    const state = { ...EMPTY_FOR_YOU_STATE, currentRuleId: 'a' };
    const n = snoozeForYou(state, 'a', T);
    expect(n.snoozedUntil.a).toBe('2027-01-03');
    expect(n.currentRuleId).toBeNull();
    expect(n.lastEndedOn).toBe(T);
  });
});

describe('addDays', () => {
  it('does local calendar arithmetic', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-27', 3)).toBe('2027-03-30');
  });
});
