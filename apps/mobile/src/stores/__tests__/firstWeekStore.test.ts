import { claimFirstWeekGoalLoad, releaseFirstWeekGoalLoad, resolveFirstWeekProgress, useFirstWeekStore } from '../firstWeekStore';

jest.mock('react-native-mmkv', () => {
  const stores = new Map<string, Map<string, string>>();
  return {
    MMKV: class {
      private m: Map<string, string>;
      constructor({ id }: { id: string }) {
        if (!stores.has(id)) stores.set(id, new Map());
        this.m = stores.get(id)!;
      }
      getString(k: string) { return this.m.get(k); }
      set(k: string, v: string) { this.m.set(k, v); }
      delete(k: string) { this.m.delete(k); }
    },
  };
});

const EMPTY = { done: [], dismissed: false, allSetShown: false, endedOn: null };
beforeEach(() => useFirstWeekStore.getState().reset());

describe('resolveFirstWeekProgress', () => {
  it('returns empty for missing, garbage and array JSON', () => {
    expect(resolveFirstWeekProgress(() => undefined)).toEqual(EMPTY);
    expect(resolveFirstWeekProgress(() => '{nope')).toEqual(EMPTY);
    expect(resolveFirstWeekProgress(() => '[1]')).toEqual(EMPTY);
  });
  it('drops unknown step ids and bad dates', () => {
    const raw = JSON.stringify({ done: ['expense', 'bogus', 3], dismissed: 'yes', endedOn: 'tomorrow' });
    expect(resolveFirstWeekProgress(() => raw)).toEqual({ ...EMPTY, done: ['expense'] });
  });
});

describe('useFirstWeekStore', () => {
  it('records done ids without duplicates, in step order', () => {
    useFirstWeekStore.getState().recordDone(['goal', 'expense']);
    useFirstWeekStore.getState().recordDone(['expense', 'wallet']);
    expect(useFirstWeekStore.getState().progress.done).toEqual(['expense', 'wallet', 'goal']);
  });
  it('persists across re-creation from MMKV', () => {
    useFirstWeekStore.getState().recordDone(['income']);
    useFirstWeekStore.getState().dismiss('2026-12-05');
    const { MMKV } = require('react-native-mmkv');
    const raw = new MMKV({ id: 'first-week' }).getString('progress');
    const p = resolveFirstWeekProgress(() => raw);
    expect(p.done).toEqual(['income']);
    expect(p.dismissed).toBe(true);
    expect(p.endedOn).toBe('2026-12-05');
  });
  it('markEnded keeps the first date', () => {
    useFirstWeekStore.getState().markEnded('2026-12-05');
    useFirstWeekStore.getState().markEnded('2026-12-09');
    expect(useFirstWeekStore.getState().progress.endedOn).toBe('2026-12-05');
  });
  it('markAllSetShown sets the flag and endedOn', () => {
    useFirstWeekStore.getState().markAllSetShown('2026-12-05');
    const p = useFirstWeekStore.getState().progress;
    expect(p.allSetShown).toBe(true);
    expect(p.endedOn).toBe('2026-12-05');
  });
  it('reset clears', () => {
    useFirstWeekStore.getState().recordDone(['income']);
    useFirstWeekStore.getState().reset();
    expect(useFirstWeekStore.getState().progress).toEqual(EMPTY);
  });
});

describe('claimFirstWeekGoalLoad', () => {
  it('claims once per account per session, and reset (sign-out) clears the claims', () => {
    expect(claimFirstWeekGoalLoad('a')).toBe(true);
    expect(claimFirstWeekGoalLoad('a')).toBe(false);
    expect(claimFirstWeekGoalLoad('b')).toBe(true);
    useFirstWeekStore.getState().reset();
    expect(claimFirstWeekGoalLoad('a')).toBe(true);
  });

  it('a released claim (failed load) can be claimed again', () => {
    expect(claimFirstWeekGoalLoad('a')).toBe(true);
    releaseFirstWeekGoalLoad('a');
    expect(claimFirstWeekGoalLoad('a')).toBe(true);
    expect(claimFirstWeekGoalLoad('a')).toBe(false);
  });
});
