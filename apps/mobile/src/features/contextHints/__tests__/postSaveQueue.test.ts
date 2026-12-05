import { claimPostSave, type PostSaveHint } from '../postSaveQueue';
import { useContextHintStore } from '../../../stores/contextHintStore';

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
      clearAll() { this.m.clear(); }
    },
  };
});

const a1: PostSaveHint = { id: 'secondAccountFirst', accountId: 'A', subject: 'A' };
const a2: PostSaveHint = {
  id: 'mergeAtSave',
  accountId: 'A',
  subject: 'c1|c2',
  pair: { sourceId: 'c1', targetId: 'c2' },
  merchant: 'Shop',
  otherCategoryId: 'c2',
};

describe('claimPostSave', () => {
  it('drops an item queued for another account', () => {
    expect(claimPostSave({ id: 'secondAccountFirst', accountId: 'A', subject: 'A' }, 'B', true)).toBeNull();
  });

  it('is claimed only by a focused landing screen', () => {
    const q = { id: 'secondAccountFirst', accountId: 'A', subject: 'A' } as const;
    expect(claimPostSave(q, 'A', false)).toBeNull();
    expect(claimPostSave(q, 'A', true)).toEqual(q);
  });

  it('returns null for an empty queue or no current account', () => {
    expect(claimPostSave(null, 'A', true)).toBeNull();
    expect(claimPostSave(a1, null, true)).toBeNull();
  });
});

describe('contextHintStore post-save queue', () => {
  beforeEach(() => useContextHintStore.getState().reset());

  it('store: a second queue replaces the first; take removes it; reset clears it', () => {
    const s = useContextHintStore.getState();
    s.queuePostSave(a1);
    s.queuePostSave(a2);
    expect(useContextHintStore.getState().postSave).toEqual(a2);

    // Not claimed (unfocused, other account): stays queued.
    expect(useContextHintStore.getState().takePostSave('A', false)).toBeNull();
    expect(useContextHintStore.getState().takePostSave('B', true)).toBeNull();
    expect(useContextHintStore.getState().postSave).toEqual(a2);

    expect(useContextHintStore.getState().takePostSave('A', true)).toEqual(a2);
    expect(useContextHintStore.getState().postSave).toBeNull();

    s.queuePostSave(a1);
    useContextHintStore.getState().reset();
    expect(useContextHintStore.getState().postSave).toBeNull();
  });

  it('clearPostSave empties the queue', () => {
    useContextHintStore.getState().queuePostSave(a1);
    useContextHintStore.getState().clearPostSave();
    expect(useContextHintStore.getState().postSave).toBeNull();
  });
});
