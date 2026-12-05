import { MMKV } from 'react-native-mmkv';
import { resolveDismissedHints, useContextHintStore } from '../../../stores/contextHintStore';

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
      clearAll() { this.m.clear(); }
    },
  };
});

const persisted = () => resolveDismissedHints((k) => new MMKV({ id: 'context-hints' }).getString(k));

beforeEach(() => useContextHintStore.getState().reset());

describe('resolveDismissedHints', () => {
  it('returns empty for missing, garbage and non-array JSON, and drops non-strings', () => {
    expect(resolveDismissedHints(() => undefined).size).toBe(0);
    expect(resolveDismissedHints(() => '{nope').size).toBe(0);
    expect(resolveDismissedHints(() => '{"a":1}').size).toBe(0);
    expect([...resolveDismissedHints(() => '["a:x", 3, ""]')]).toEqual(['a:x']);
  });
});

describe('useContextHintStore', () => {
  it('persists dismissals per id:subject', () => {
    useContextHintStore.getState().dismiss('similarCategories', 'a|b');
    const s = useContextHintStore.getState().dismissed;
    expect(s.has('similarCategories:a|b')).toBe(true);
    expect(s.has('similarCategories:c|d')).toBe(false);
    expect(persisted().has('similarCategories:a|b')).toBe(true);
    // A new Set on change, so selectors re-render; a repeat is a no-op.
    useContextHintStore.getState().dismiss('similarCategories', 'a|b');
    expect(useContextHintStore.getState().dismissed).toBe(s);
  });

  it('reset clears them', () => {
    useContextHintStore.getState().dismiss('moveTheRest', 'x');
    useContextHintStore.getState().reset();
    expect(useContextHintStore.getState().dismissed.size).toBe(0);
    expect(new MMKV({ id: 'context-hints' }).getString('dismissed')).toBeUndefined();
  });
});
