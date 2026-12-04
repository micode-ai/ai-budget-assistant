import { openForYou } from '../openForYou';
import { FEATURE_REGISTRY } from '../../catalog/featureRegistry';
import { FOR_YOU_RULES } from '../forYouRules';

describe('openForYou', () => {
  it('marks the feature visited before navigating', () => {
    const calls: string[] = [];
    openForYou('installments', '/debts', {
      markVisited: (ids) => calls.push(`visit:${ids.join(',')}`),
      push: (href) => calls.push(`push:${href}`),
    });
    expect(calls).toEqual(['visit:installments', 'push:/debts']);
  });

  // The reason the card marks the visit itself: some rule targets reach a route their
  // `visitRoutes` deliberately do not claim, so landing there never records the visit.
  it('is needed: at least the installments target is not recorded by its own route', () => {
    const entry = FEATURE_REGISTRY.find((e) => e.id === 'installments');
    expect(entry).toBeDefined();
    expect(FOR_YOU_RULES.some((r) => r.featureId === 'installments')).toBe(true);
    expect(entry!.route).toBe('/debts');
    expect((entry!.visitRoutes ?? []).some((r) => r.startsWith('debts'))).toBe(false);
  });
});
