import { inFirstWeek, resolveFirstWeekCard, stepsToRecord } from '../firstWeekCard';
import { FIRST_WEEK_STEPS } from '../firstWeekSteps';
import type { FirstWeekProgress } from '../../../stores/firstWeekStore';

const EMPTY: FirstWeekProgress = { done: [], dismissed: false, allSetShown: false, endedOn: null };
const ALL = new Set(FIRST_WEEK_STEPS.map((s) => s.featureId));
const now = new Date('2026-12-05T12:00:00Z');
const created = '2026-12-03T12:00:00Z';

const base = {
  registeredAt: created as string | undefined,
  isDemoAccount: false,
  now,
  canEdit: true,
  visibleFeatureIds: ALL as ReadonlySet<string>,
  probes: {},
  settled: {},
  progress: EMPTY,
};

describe('inFirstWeek', () => {
  const c = new Date('2026-12-01T00:00:00Z');
  it('is true on day 0 and at day 6 23:59', () => {
    expect(inFirstWeek(c, c)).toBe(true);
    expect(inFirstWeek(c, new Date('2026-12-07T23:59:00Z'))).toBe(true);
  });
  it('is false at day 7', () => {
    expect(inFirstWeek(c, new Date('2026-12-08T00:00:00Z'))).toBe(false);
  });
  it('is false for missing or unparseable', () => {
    expect(inFirstWeek(null, now)).toBe(false);
    expect(inFirstWeek(undefined, now)).toBe(false);
    expect(inFirstWeek('garbage', now)).toBe(false);
  });
  it('tolerates a day of clock skew but not more', () => {
    expect(inFirstWeek(new Date('2026-12-06T00:00:00Z'), now)).toBe(true);
    expect(inFirstWeek(new Date('2026-12-08T00:00:00Z'), now)).toBe(false);
  });
});

describe('resolveFirstWeekCard', () => {
  it('hides for viewer, dismissed, allSetShown, missing registeredAt, outside window', () => {
    expect(resolveFirstWeekCard({ ...base, canEdit: false })).toEqual({ kind: 'hidden' });
    expect(resolveFirstWeekCard({ ...base, progress: { ...EMPTY, dismissed: true } })).toEqual({ kind: 'hidden' });
    expect(resolveFirstWeekCard({ ...base, progress: { ...EMPTY, allSetShown: true } })).toEqual({ kind: 'hidden' });
    expect(resolveFirstWeekCard({ ...base, registeredAt: undefined })).toEqual({ kind: 'hidden' });
    expect(resolveFirstWeekCard({ ...base, registeredAt: '2026-11-01T00:00:00Z' })).toEqual({ kind: 'hidden' });
  });
  it('reads the server registration date, never the device-built createdAt', () => {
    // A user object as every sign-in path builds it: createdAt = the moment of sign-in, and no
    // registeredAt until GET /users/me answers. An old account signing in today must stay hidden.
    const clientBuilt = { createdAt: now, registeredAt: undefined as string | undefined };
    expect(resolveFirstWeekCard({ ...base, registeredAt: clientBuilt.registeredAt })).toEqual({ kind: 'hidden' });
    // The server says the account is two days old: shown.
    expect(resolveFirstWeekCard({ ...base, registeredAt: '2026-12-03T12:00:00.000Z' }).kind).toBe('steps');
    // The server says it is a year old, though the device signed in just now: hidden.
    expect(resolveFirstWeekCard({ ...base, registeredAt: '2025-12-03T12:00:00.000Z' })).toEqual({ kind: 'hidden' });
  });
  it('hides on the sample-data (demo) account, whose seeded rows would tick steps', () => {
    const r = resolveFirstWeekCard({
      ...base,
      isDemoAccount: true,
      probes: { expenses: true, incomes: true },
      settled: { expenses: true, incomes: true },
    });
    expect(r).toEqual({ kind: 'hidden' });
    expect(stepsToRecord(r, EMPTY)).toEqual([]);
  });
  it('keeps an unsettled step undecided even when the probe reads false', () => {
    const r = resolveFirstWeekCard({ ...base, probes: { expenses: false }, settled: {} });
    expect(r.kind === 'steps' && r.steps[0]).toEqual({ id: 'expense', status: 'undecided' });
  });
  it('marks a settled false probe open and a settled true probe done', () => {
    const r = resolveFirstWeekCard({
      ...base,
      probes: { expenses: false, incomes: true },
      settled: { expenses: true, incomes: true },
    });
    if (r.kind !== 'steps') throw new Error('expected steps');
    expect(r.steps.find((s) => s.id === 'expense')?.status).toBe('open');
    expect(r.steps.find((s) => s.id === 'income')?.status).toBe('done');
  });
  it('keeps a recorded step done though its probe now reads false', () => {
    const r = resolveFirstWeekCard({
      ...base,
      probes: { expenses: false },
      settled: { expenses: true },
      progress: { ...EMPTY, done: ['expense'] },
    });
    expect(r.kind === 'steps' && r.steps[0].status).toBe('done');
  });
  it('drops steps whose feature is not visible; none visible hides', () => {
    const r = resolveFirstWeekCard({ ...base, visibleFeatureIds: new Set(['add-expense']) });
    expect(r.kind === 'steps' && r.steps.map((s) => s.id)).toEqual(['expense']);
    expect(resolveFirstWeekCard({ ...base, visibleFeatureIds: new Set() })).toEqual({ kind: 'hidden' });
  });
  it('is allSet when every visible step is done', () => {
    const r = resolveFirstWeekCard({
      ...base,
      visibleFeatureIds: new Set(['add-expense', 'wallet']),
      progress: { ...EMPTY, done: ['expense', 'wallet'] },
    });
    expect(r.kind).toBe('allSet');
  });
  it('stays steps when one visible step is unsettled', () => {
    const r = resolveFirstWeekCard({
      ...base,
      visibleFeatureIds: new Set(['add-expense', 'wallet']),
      probes: { expenses: true },
      settled: { expenses: true },
      progress: { ...EMPTY, done: [] },
    });
    expect(r.kind).toBe('steps');
  });
});

describe('stepsToRecord', () => {
  it('records settled-true steps not yet recorded, in step order, never undecided', () => {
    const state = resolveFirstWeekCard({
      ...base,
      probes: { goals: true, expenses: true, incomes: true },
      settled: { goals: true, expenses: true },
      progress: { ...EMPTY, done: ['expense'] },
    });
    expect(stepsToRecord(state, { ...EMPTY, done: ['expense'] })).toEqual(['goal']);
    const fresh = resolveFirstWeekCard({
      ...base,
      probes: { goals: true, expenses: true },
      settled: { goals: true, expenses: true },
    });
    expect(stepsToRecord(fresh, EMPTY)).toEqual(['expense', 'goal']);
  });
  it('records nothing for hidden', () => {
    expect(stepsToRecord({ kind: 'hidden' }, EMPTY)).toEqual([]);
  });
  it('records the last step when allSet is reached only via probes', () => {
    const progress = { ...EMPTY, done: ['expense' as const] };
    const state = resolveFirstWeekCard({
      ...base,
      visibleFeatureIds: new Set(['add-expense', 'wallet']),
      probes: { walletBalances: true },
      settled: { walletBalances: true },
      progress,
    });
    expect(state.kind).toBe('allSet');
    expect(stepsToRecord(state, progress)).toEqual(['wallet']);
  });
  it('records nothing for allSet when everything is already recorded', () => {
    const progress = { ...EMPTY, done: ['expense' as const] };
    const state = resolveFirstWeekCard({ ...base, visibleFeatureIds: new Set(['add-expense']), progress });
    expect(stepsToRecord(state, progress)).toEqual([]);
  });
});
