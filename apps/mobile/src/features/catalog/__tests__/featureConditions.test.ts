import { FEATURE_REGISTRY, type FeatureEntry } from '../featureRegistry';
import { isFeatureVisible, visibleFeatures, type FeatureContext } from '../featureConditions';

const full: FeatureContext = {
  canEdit: true,
  accountType: 'investment',
  accountCount: 3,
  platform: 'android',
  flags: { inboundMail: true, publicApi: true },
};

const has = (cond: string) => (e: FeatureEntry) =>
  (e.when ?? []).some((c) => (typeof c === 'string' ? c === cond : `flag:${c.flag}` === cond));

function hiddenIds(ctx: FeatureContext): string[] {
  const shown = new Set(visibleFeatures(ctx).map((e) => e.id));
  return FEATURE_REGISTRY.filter((e) => !shown.has(e.id)).map((e) => e.id);
}

describe('feature conditions', () => {
  it('shows every entry when every condition holds', () => {
    expect(hiddenIds(full)).toEqual([]);
  });

  it('hides every canEdit entry from a viewer, and only those', () => {
    const expected = FEATURE_REGISTRY.filter(has('canEdit')).map((e) => e.id);
    expect(expected.length).toBeGreaterThan(0);
    expect(hiddenIds({ ...full, canEdit: false })).toEqual(expected);
  });

  it('hides sharedAccount entries on a personal account, not on other types', () => {
    const expected = FEATURE_REGISTRY.filter(has('sharedAccount')).map((e) => e.id);
    expect(expected.length).toBeGreaterThan(0);
    const personal = hiddenIds({ ...full, accountType: 'personal' });
    for (const id of expected) expect(personal).toContain(id);
    for (const type of ['business', 'shared', 'trip'] as const) {
      const hidden = hiddenIds({ ...full, accountType: type });
      for (const id of expected) expect(hidden).not.toContain(id);
    }
  });

  it('hides investmentAccount entries on any non-investment account', () => {
    const expected = FEATURE_REGISTRY.filter(has('investmentAccount')).map((e) => e.id);
    expect(expected.length).toBeGreaterThan(0);
    for (const type of ['personal', 'business', 'shared', 'trip'] as const) {
      const hidden = hiddenIds({ ...full, accountType: type });
      for (const id of expected) expect(hidden).toContain(id);
    }
  });

  it('hides multipleAccounts entries with a single account', () => {
    const expected = FEATURE_REGISTRY.filter(has('multipleAccounts')).map((e) => e.id);
    expect(expected.length).toBeGreaterThan(0);
    expect(hiddenIds({ ...full, accountCount: 1 })).toEqual(expected);
    expect(hiddenIds({ ...full, accountCount: 2 })).toEqual([]);
  });

  it('hides android entries on iOS and web', () => {
    const expected = FEATURE_REGISTRY.filter(has('android')).map((e) => e.id);
    expect(expected.length).toBeGreaterThan(0);
    expect(hiddenIds({ ...full, platform: 'ios' })).toEqual(expected);
    expect(hiddenIds({ ...full, platform: 'web' })).toEqual(expected);
  });

  it('hides flagged entries while the flag is not on', () => {
    const flagged = FEATURE_REGISTRY.filter((e) => (e.when ?? []).some((c) => typeof c !== 'string'));
    expect(flagged.length).toBeGreaterThan(0);
    const hidden = hiddenIds({ ...full, flags: {} });
    expect(hidden).toEqual(flagged.map((e) => e.id));
    const mail = FEATURE_REGISTRY.filter(has('flag:inboundMail')).map((e) => e.id);
    expect(mail).toEqual(['email-receipts']);
    const onlyMail = hiddenIds({ ...full, flags: { inboundMail: true } });
    expect(onlyMail).not.toContain('email-receipts');
  });

  it('evaluates a publicApi flag on any entry', () => {
    const entry: FeatureEntry = {
      id: 'x', group: 'money', icon: 'link-outline', route: '/', when: [{ flag: 'publicApi' }],
    };
    expect(isFeatureVisible(entry, { ...full, flags: {} })).toBe(false);
    expect(isFeatureVisible(entry, { ...full, flags: { publicApi: false } })).toBe(false);
    expect(isFeatureVisible(entry, { ...full, flags: { publicApi: true } })).toBe(true);
  });

  it('requires every condition of an entry to hold', () => {
    const entry: FeatureEntry = {
      id: 'y', group: 'together', icon: 'people-outline', route: '/', when: ['canEdit', 'sharedAccount'],
    };
    expect(isFeatureVisible(entry, { ...full, accountType: 'shared' })).toBe(true);
    expect(isFeatureVisible(entry, { ...full, accountType: 'shared', canEdit: false })).toBe(false);
    expect(isFeatureVisible(entry, { ...full, accountType: 'personal' })).toBe(false);
  });

  it('shows an entry with no conditions to anyone', () => {
    const entry: FeatureEntry = { id: 'z', group: 'insights', icon: 'bar-chart-outline', route: '/' };
    expect(
      isFeatureVisible(entry, { canEdit: false, accountType: 'personal', accountCount: 1, platform: 'web', flags: {} }),
    ).toBe(true);
  });

  it('keeps registry order', () => {
    const ids = visibleFeatures(full).map((e) => e.id);
    expect(ids).toEqual(FEATURE_REGISTRY.map((e) => e.id));
  });
});
