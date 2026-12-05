/**
 * Tests the pure half of `useFeatureCatalog`, which lives in `catalogModel.ts`. The hook itself is
 * not imported: it pulls in every store, and the stores form an import cycle that only resolves
 * when `authStore` is entered first (see `featureUsageProbes.test.ts`) — and CI renders no hooks.
 */
import { FEATURE_GROUPS, FEATURE_REGISTRY, type FeatureEntry } from '../featureRegistry';
import {
  buildCatalogSections,
  buildFeatureSearchItems,
  buildSettingsSearchItems,
  tileAccessibilityLabel,
  type CatalogTile,
} from '../catalogModel';
import { PHONE_HUB_ROWS } from '../../settings/settingsHubRows';

const TODAY = new Date(2026, 11, 4);
const e = (over: Partial<FeatureEntry> & Pick<FeatureEntry, 'id' | 'group'>): FeatureEntry => ({
  icon: 'star-outline',
  route: `/${over.id}`,
  ...over,
});

const base = {
  visited: {},
  probes: {},
  isFreeTier: false,
  today: TODAY,
  currentAccountId: 'acc-1',
};

describe('buildCatalogSections', () => {
  it('groups entries in FEATURE_GROUPS order, keeping registry order inside a group, and drops empty groups', () => {
    const sections = buildCatalogSections({
      ...base,
      visible: [
        e({ id: 'm1', group: 'money' }),
        e({ id: 'c1', group: 'capture' }),
        e({ id: 'm2', group: 'money' }),
        e({ id: 't1', group: 'together' }),
      ],
    });
    expect(sections.map((s) => s.group)).toEqual(['capture', 'money', 'together']);
    expect(sections[1].items.map((i) => i.entry.id)).toEqual(['m1', 'm2']);
  });

  it('covers the whole registry in group order when everything is visible', () => {
    const sections = buildCatalogSections({ ...base, visible: [...FEATURE_REGISTRY] });
    expect(sections.map((s) => s.group)).toEqual([...FEATURE_GROUPS]);
    expect(sections.flatMap((s) => s.items).length).toBe(FEATURE_REGISTRY.length);
  });

  it('attaches statuses: a visit or a probe hit is "used", else not', () => {
    const sections = buildCatalogSections({
      ...base,
      visited: { a: '2026-12-01' },
      probes: { budgets: true, goals: false },
      visible: [
        e({ id: 'a', group: 'plan' }),
        e({ id: 'b', group: 'plan', usedWhen: 'budgets' }),
        e({ id: 'c', group: 'plan', usedWhen: 'goals' }),
        e({ id: 'd', group: 'plan' }),
      ],
    });
    expect(sections[0].items.map((i) => i.status.used)).toEqual([true, true, false, false]);
  });

  it('marks New within the window and Pro only for free users', () => {
    const visible = [e({ id: 'p', group: 'insights', tier: 'pro', since: '2026-11-20' })];
    const free = buildCatalogSections({ ...base, isFreeTier: true, visible })[0].items[0].status;
    expect(free).toEqual({ used: false, isNew: true, isPro: true });
    const paid = buildCatalogSections({ ...base, visible })[0].items[0].status;
    expect(paid.isPro).toBe(false);
  });

  it('resolves hrefs through featureHref and hides an [id] tile without a current account', () => {
    const visible = [e({ id: 'inv', group: 'together', route: '/account/[id]' }), e({ id: 'x', group: 'together' })];
    const withAcc = buildCatalogSections({ ...base, visible });
    expect(withAcc[0].items.map((i) => i.href)).toEqual(['/account/acc-1', '/x']);
    const noAcc = buildCatalogSections({ ...base, currentAccountId: null, visible });
    expect(noAcc[0].items.map((i) => i.entry.id)).toEqual(['x']);
  });

  it('exposes booleans only, never a number', () => {
    const sections = buildCatalogSections({ ...base, visible: [...FEATURE_REGISTRY] });
    for (const item of sections.flatMap((s) => s.items)) {
      for (const v of Object.values(item.status)) expect(typeof v).toBe('boolean');
    }
  });
});

describe('buildFeatureSearchItems', () => {
  const t = (k: string) => `T:${k}`;
  it('localizes each entry and drops entries without an href', () => {
    const items = buildFeatureSearchItems(
      [e({ id: 'inv', group: 'together', route: '/account/[id]' }), e({ id: 'x', group: 'plan' })],
      t,
      null
    );
    expect(items).toEqual([
      {
        entry: expect.objectContaining({ id: 'x' }),
        title: 'T:featureCatalog.items.x.title',
        description: 'T:featureCatalog.items.x.description',
        keywords: 'T:featureCatalog.items.x.keywords',
      },
    ]);
  });
});

describe('buildSettingsSearchItems', () => {
  const t = (k: string) => `T:${k}`;
  it('maps hub rows to search items with their keywords key', () => {
    const items = buildSettingsSearchItems(PHONE_HUB_ROWS, t);
    const profile = items.find((i) => i.key === 'profile');
    expect(profile).toEqual({
      key: 'profile',
      label: 'T:settingsNav.profile',
      description: 'T:settingsNav.profileDesc',
      keywords: 'T:settingsKeywords.profile',
      route: '/settings/profile',
    });
    expect(items).toHaveLength(PHONE_HUB_ROWS.length);
  });
});

describe('tileAccessibilityLabel', () => {
  const t = (k: string) => `T:${k}`;
  const tile = (status: CatalogTile['status']): CatalogTile => ({
    entry: e({ id: 'x', group: 'plan' }),
    href: '/x',
    status,
  });

  it('reads title, description and the status', () => {
    expect(tileAccessibilityLabel(tile({ used: false, isNew: false, isPro: false }), t)).toBe(
      'T:featureCatalog.items.x.title, T:featureCatalog.items.x.description, T:featureCatalog.status.notTried'
    );
    expect(tileAccessibilityLabel(tile({ used: true, isNew: false, isPro: false }), t)).toContain(
      'T:featureCatalog.status.used'
    );
  });

  it('adds New and Pro badges when present, and no digits', () => {
    const label = tileAccessibilityLabel(tile({ used: true, isNew: true, isPro: true }), t);
    expect(label.endsWith('T:featureCatalog.badge.new, T:featureCatalog.badge.pro')).toBe(true);
    const plain = (k: string) => k.split('.').pop() ?? '';
    expect(tileAccessibilityLabel(tile({ used: true, isNew: true, isPro: true }), plain)).not.toMatch(/[0-9]/);
  });
});
