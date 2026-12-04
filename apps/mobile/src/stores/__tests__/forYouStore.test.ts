import { MMKV } from 'react-native-mmkv';
import { resolveForYouState, useForYouStore } from '../forYouStore';
import { EMPTY_FOR_YOU_STATE } from '../../features/forYou/selectForYou';

// Instances of the same id share one backing map, as the real library does.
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


beforeEach(() => useForYouStore.getState().reset());

describe('resolveForYouState', () => {
  it('returns empty for missing, garbage and array JSON', () => {
    expect(resolveForYouState(() => undefined)).toEqual(EMPTY_FOR_YOU_STATE);
    expect(resolveForYouState(() => '{nope')).toEqual(EMPTY_FOR_YOU_STATE);
    expect(resolveForYouState(() => '[1]')).toEqual(EMPTY_FOR_YOU_STATE);
  });
  it('drops non-string dates', () => {
    const raw = JSON.stringify({ currentRuleId: 5, snoozedUntil: { a: '2026-12-01', b: 3 }, lastEndedOn: 7 });
    expect(resolveForYouState(() => raw)).toEqual({ currentRuleId: null, snoozedUntil: { a: '2026-12-01' }, lastEndedOn: null });
  });
  it('keeps a valid state', () => {
    const s = { currentRuleId: 'a', snoozedUntil: { b: '2026-12-01' }, lastEndedOn: '2026-12-02' };
    expect(resolveForYouState(() => JSON.stringify(s))).toEqual(s);
  });
});

describe('useForYouStore', () => {
  it('setState persists and reset clears', () => {
    const s = { currentRuleId: 'a', snoozedUntil: {}, lastEndedOn: null };
    useForYouStore.getState().setState(s);
    expect(useForYouStore.getState().state).toEqual(s);
    expect(resolveForYouState((k) => new MMKV({ id: 'for-you' }).getString(k))).toEqual(s);
    useForYouStore.getState().reset();
    expect(useForYouStore.getState().state).toEqual(EMPTY_FOR_YOU_STATE);
    expect(new MMKV({ id: 'for-you' }).getString('state')).toBeUndefined();
  });
  it('drops malformed dates', () => {
    const raw = JSON.stringify({ currentRuleId: 'a', snoozedUntil: { a: 'soon', b: '2026-12-01' }, lastEndedOn: 'yesterday' });
    expect(resolveForYouState(() => raw)).toEqual({ currentRuleId: 'a', snoozedUntil: { b: '2026-12-01' }, lastEndedOn: null });
  });
  it('is a no-op when deep-equal', () => {
    const s = { currentRuleId: 'a', snoozedUntil: {}, lastEndedOn: null };
    useForYouStore.getState().setState(s);
    const ref = useForYouStore.getState().state;
    useForYouStore.getState().setState({ ...s });
    expect(useForYouStore.getState().state).toBe(ref);
  });
});
