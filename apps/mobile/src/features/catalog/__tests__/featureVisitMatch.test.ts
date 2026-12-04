import { featuresForRouteName } from '../featureStatus';
import { FEATURE_REGISTRY, type FeatureEntry } from '../featureRegistry';

describe('featuresForRouteName', () => {
  it('matches a visitRoutes name', () => {
    expect(featuresForRouteName('installments/[id]')).toContain('installments');
  });

  it('matches an entry route without the leading slash', () => {
    expect(featuresForRouteName('expense/new')).toContain('add-expense');
  });

  it('matches tab names, which expo-router reports without the (tabs) group', () => {
    expect(featuresForRouteName('budgets')).toContain('budgets');
    expect(featuresForRouteName('analytics')).toContain('analytics');
    expect(featuresForRouteName('chat')).toContain('ai-chat');
    expect(featuresForRouteName('index')).toContain('health-score');
  });

  it('matches a directory index name', () => {
    expect(featuresForRouteName('goals/index')).toContain('goals');
  });

  it('returns [] for an unrelated name', () => {
    expect(featuresForRouteName('definitely/not-a-route')).toEqual([]);
  });

  it('accepts a custom registry', () => {
    const reg: FeatureEntry[] = [{ id: 'x', group: 'plan', icon: 'a', route: '/foo/bar' }];
    expect(featuresForRouteName('foo/bar', undefined, reg)).toEqual(['x']);
  });

  it('visitRoutes replace route: debts does not mark instalments, but its own screens do', () => {
    expect(featuresForRouteName('debts')).not.toContain('installments');
    expect(featuresForRouteName('debts')).toContain('debts');
    expect(featuresForRouteName('installments/[id]')).toContain('installments');
    expect(featuresForRouteName('installments/new')).toContain('installments');
  });

  it('every entry with visitRoutes still matches its own route unless it shares it', () => {
    const shared = new Set(['installments']);
    for (const e of FEATURE_REGISTRY) {
      if (!e.visitRoutes || shared.has(e.id)) continue;
      const own = e.route.replace(/^\//, '');
      expect({ id: e.id, hit: featuresForRouteName(own).includes(e.id) }).toEqual({ id: e.id, hit: true });
    }
  });

  describe('dynamic routes with params', () => {
    it('help/[id] marks only the feature whose help article is open', () => {
      expect(featuresForRouteName('help/[id]', { id: '32-safe-to-spend' })).toEqual(['safe-to-spend']);
      expect(featuresForRouteName('help/[id]', { id: '36-personal-inflation-index' })).toEqual(['inflation-index']);
      expect(featuresForRouteName('help/[id]', { id: '41-receipt-price-check' })).toEqual(['receipt-price-check']);
      expect(featuresForRouteName('help/[id]', { id: '42-receipt-split' })).toEqual(['receipt-split']);
    });

    it('a help visit without params, or to another article, marks nothing', () => {
      expect(featuresForRouteName('help/[id]')).toEqual([]);
      expect(featuresForRouteName('help/[id]', {})).toEqual([]);
      expect(featuresForRouteName('help/[id]', { id: '01-getting-started' })).toEqual([]);
      expect(featuresForRouteName('help/[id]', { id: 32 })).toEqual([]);
    });

    it('a registry pattern that is itself dynamic matches the same name whatever the params', () => {
      expect(featuresForRouteName('installments/[id]', { id: 'abc' })).toContain('installments');
      expect(featuresForRouteName('account/[id]', { id: 'acc-1' })).toContain('invite-members');
    });

    it('a dynamic registry segment never matches a different concrete live segment', () => {
      const reg: FeatureEntry[] = [{ id: 'x', group: 'plan', icon: 'a', route: '/foo/[id]' }];
      expect(featuresForRouteName('foo/bar', { id: 'bar' }, reg)).toEqual([]);
    });

    it('receipt-split also counts the split screen', () => {
      expect(featuresForRouteName('expense/split', { expenseId: 'e1' })).toContain('receipt-split');
    });
  });

  it('is exercised against the real registry', () => {
    expect(FEATURE_REGISTRY.length).toBeGreaterThan(0);
  });
});
