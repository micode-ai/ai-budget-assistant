import {
  LEGACY_WIDGET_ORDER,
  WIDGET_KEYS,
  keepOrderOfEstablishedUser,
  resolveVisibility,
  resolveOrder,
} from '../widgetVisibilityStore';

describe('widgetVisibilityStore', () => {
  it('defaults every widget to visible when nothing is stored', () => {
    const vis = resolveVisibility(() => undefined);
    for (const k of WIDGET_KEYS) {
      expect(vis[k]).toBe(true);
    }
  });

  it('order defaults to WIDGET_KEYS when unset', () => {
    expect(resolveOrder(undefined)).toEqual([...WIDGET_KEYS]);
  });

  it('inserts a newly-added widget at its intended position, not the end', () => {
    // familyFeed is WIDGET_KEYS[1]; simulate a persisted order from before it
    // existed by omitting it.
    const withoutFamilyFeed = WIDGET_KEYS.filter((k) => k !== 'familyFeed');
    const out = resolveOrder(JSON.stringify(withoutFamilyFeed));
    expect(out[1]).toBe('familyFeed');
    expect(out).toEqual([...WIDGET_KEYS]);
  });

  it('puts forYou first for an existing user whose stored order predates it', () => {
    expect(WIDGET_KEYS[0]).toBe('forYou');
    const before = WIDGET_KEYS.filter((k) => k !== 'forYou');
    const out = resolveOrder(JSON.stringify(before));
    expect(out[0]).toBe('forYou');
    expect(out).toEqual([...WIDGET_KEYS]);
  });
});

describe('default order (ABA-1128)', () => {
  const fake = (init: Record<string, string> = {}) => {
    const data = new Map(Object.entries(init));
    return { data, getString: (k: string) => data.get(k), set: (k: string, v: unknown) => void data.set(k, String(v)) };
  };

  it('puts the budget and income/expenses above the analytical cards', () => {
    const at = (k: (typeof WIDGET_KEYS)[number]) => WIDGET_KEYS.indexOf(k);
    for (const k of ['inflationShield', 'financialHealth', 'gamification'] as const) {
      expect(at('monthlyBudget')).toBeLessThan(at(k));
      expect(at('incomeExpenses')).toBeLessThan(at(k));
    }
  });

  it('drops no widget of the old default', () => {
    expect([...LEGACY_WIDGET_ORDER].filter((k) => !WIDGET_KEYS.includes(k))).toEqual([]);
  });

  it('keeps the old default for a user who never reordered', () => {
    const s = fake();
    keepOrderOfEstablishedUser(s, true);
    expect(resolveOrder(s.getString('widget-order'))).toEqual([...LEGACY_WIDGET_ORDER]);
  });

  it('leaves a saved order alone', () => {
    const saved = JSON.stringify([...WIDGET_KEYS].reverse());
    const s = fake({ 'widget-order': saved });
    keepOrderOfEstablishedUser(s, true);
    expect(s.getString('widget-order')).toBe(saved);
  });

  it('gives a new user the new default, also after they stop being new', () => {
    const s = fake();
    keepOrderOfEstablishedUser(s, false);
    keepOrderOfEstablishedUser(s, true);
    expect(s.getString('widget-order')).toBeUndefined();
    expect(resolveOrder(s.getString('widget-order'))).toEqual([...WIDGET_KEYS]);
  });
});
