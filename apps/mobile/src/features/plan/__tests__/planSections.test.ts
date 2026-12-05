import { FEATURE_REGISTRY, type FeatureEntry } from '@/features/catalog/featureRegistry';
import { buildPlan, debtsSectionState, sectionState, storeOutcome, PLAN_SECTION_OF, SECTION_ORDER } from '../planSections';

const byIds = (ids: string[]): FeatureEntry[] => FEATURE_REGISTRY.filter((e) => ids.includes(e.id));
const allPlan = FEATURE_REGISTRY.filter((e) => e.group === 'plan');

describe('buildPlan', () => {
  it('maps every section and sends the rest to tools in registry order', () => {
    const { sections, tools } = buildPlan(allPlan);
    expect(sections).toEqual(['budgets', 'goals', 'debts', 'subscriptions', 'wishlist', 'close-out']);
    expect(tools.map((t) => t.id)).toEqual(
      allPlan.filter((e) => !(e.id in PLAN_SECTION_OF)).map((e) => e.id),
    );
    for (const id of ['scenario-simulator', 'spending-calendar', 'safe-to-spend', 'utilities']) {
      expect(tools.map((t) => t.id)).toContain(id);
    }
  });

  it('instalments alone still yield a debts section', () => {
    expect(buildPlan(byIds(['installments'])).sections).toEqual(['debts']);
  });

  it('a hidden goals entry drops the section', () => {
    const visible = allPlan.filter((e) => e.id !== 'goals');
    expect(buildPlan(visible).sections).not.toContain('goals');
  });

  it('keeps the section order fixed', () => {
    expect(SECTION_ORDER).toEqual([
      'budgets', 'goals', 'debts', 'groups', 'subscriptions', 'wishlist', 'shopping', 'purchase-requests', 'close-out',
    ]);
  });

  // Catches: the three tools that left Settings missing from Plan because they are not `plan` entries.
  it('shopping list, purchase requests and groups make sections from their own catalog groups', () => {
    const extra = byIds(['shopping-list', 'purchase-requests', 'shared-groups']);
    expect(extra.map((e) => e.group).sort()).toEqual(['prices', 'together', 'together']);
    const { sections, tools } = buildPlan([...allPlan, ...extra]);
    expect(sections).toEqual([...SECTION_ORDER]);
    const toolIds = tools.map((t) => t.id);
    for (const id of ['shopping-list', 'purchase-requests', 'shared-groups']) expect(toolIds).not.toContain(id);
  });

  // Catches: a purchase-requests section on a personal account, where the catalog hides the entry.
  it('no purchase-requests entry, no purchase-requests section', () => {
    const { sections } = buildPlan([...allPlan, ...byIds(['shopping-list', 'shared-groups'])]);
    expect(sections).not.toContain('purchase-requests');
    expect(sections).toContain('shopping');
    expect(sections).toContain('groups');
  });

  it('ignores entries of other groups that feed no section', () => {
    const other = FEATURE_REGISTRY.find((e) => e.group !== 'plan' && !(e.id in PLAN_SECTION_OF))!;
    const { sections, tools } = buildPlan([other]);
    expect(sections).toEqual([]);
    expect(tools).toEqual([]);
  });
});

describe('sectionState', () => {
  it('not loaded, no error -> loading', () => {
    expect(sectionState({ loaded: false, error: false, count: 0 })).toBe('loading');
  });
  it('not loaded with error -> error', () => {
    expect(sectionState({ loaded: false, error: true, count: 2 })).toBe('error');
  });
  it('error but loaded -> rows or empty', () => {
    expect(sectionState({ loaded: true, error: true, count: 2 })).toBe('rows');
    expect(sectionState({ loaded: true, error: true, count: 0 })).toBe('empty');
  });
  it('loaded -> empty / rows', () => {
    expect(sectionState({ loaded: true, error: false, count: 0 })).toBe('empty');
    expect(sectionState({ loaded: true, error: false, count: 1 })).toBe('rows');
  });
});

describe('storeOutcome', () => {
  const base = { loaded: false, loading: false, failed: false, attempted: false };

  // Catches: a section drawing "Couldn't load" before its load even started.
  it('is neither loaded nor failed before any attempt', () => {
    expect(storeOutcome(base)).toEqual({ loaded: false, error: false });
  });

  // Catches: a retry row flashing while the load is still in flight.
  it('is not an error while loading', () => {
    expect(storeOutcome({ ...base, attempted: true, loading: true, failed: true })).toEqual({ loaded: false, error: false });
  });

  // Catches: a store that swallows its failure (web budgets pull) leaving a skeleton for ever.
  it('is an error once attempted, settled and still not loaded, even without an error flag', () => {
    expect(storeOutcome({ ...base, attempted: true })).toEqual({ loaded: false, error: true });
    expect(storeOutcome({ ...base, failed: true })).toEqual({ loaded: false, error: true });
  });

  // Catches: a hung load (isLoading stuck true) leaving desktop with no way out but a reload.
  it('is an error once the load timed out, even while the store still reports loading', () => {
    expect(storeOutcome({ ...base, attempted: true, loading: true, timedOut: true })).toEqual({ loaded: false, error: true });
  });

  // Catches: a late answer after a timeout staying on retry.
  it('a timed-out load that then answered is loaded, not an error', () => {
    expect(storeOutcome({ ...base, loaded: true, loading: true, attempted: true, timedOut: true })).toEqual({ loaded: true, error: false });
  });

  // Catches: a failed refetch replacing rows already on screen.
  it('never reports an error once loaded', () => {
    expect(storeOutcome({ loaded: true, loading: false, failed: true, attempted: true })).toEqual({ loaded: true, error: false });
  });
});

describe('debtsSectionState', () => {
  const ok = { loaded: true, error: false, loading: false };
  const failed = { loaded: false, error: true, loading: false };
  const pending = { loaded: false, error: false, loading: true };

  // Catches: debts and plans loaded but the rows not drawn.
  it('shows rows when both stores loaded and there is something owed', () => {
    expect(debtsSectionState({ debts: ok, plans: ok, rowCount: 2 })).toBe('rows');
  });

  // Catches: the empty invitation missing for an account with no debts or plans.
  it('is empty when both loaded with nothing owed', () => {
    expect(debtsSectionState({ debts: ok, plans: ok, rowCount: 0 })).toBe('empty');
  });

  // Catches: an offline instalments load hiding debts that are already known.
  it('keeps the debt rows when only the instalments load failed', () => {
    expect(debtsSectionState({ debts: ok, plans: failed, rowCount: 1 })).toBe('rows');
  });

  // Catches: a failed instalments load read as "nothing owed".
  it('is an error when the instalments load failed and there are no debt rows', () => {
    expect(debtsSectionState({ debts: ok, plans: failed, rowCount: 0 })).toBe('error');
  });

  // Catches: "empty" drawn before the stores answered.
  it('is loading until both stores answered', () => {
    expect(debtsSectionState({ debts: pending, plans: ok, rowCount: 0 })).toBe('loading');
    expect(debtsSectionState({ debts: ok, plans: pending, rowCount: 0 })).toBe('loading');
  });

  // Catches: a retry row while the other store is still loading.
  it('is not an error while either store is still loading', () => {
    expect(debtsSectionState({ debts: failed, plans: pending, rowCount: 0 })).toBe('loading');
  });
});
