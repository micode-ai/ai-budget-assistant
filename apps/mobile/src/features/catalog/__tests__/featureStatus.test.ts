import { NEW_BADGE_DAYS, resolveFeatureStatus } from '../featureStatus';
import type { FeatureEntry } from '../featureRegistry';

const today = new Date(2026, 11, 4);
const base: FeatureEntry = { id: 'x', group: 'plan', icon: 'a', route: '/x' };
const args = { visited: false, probeHit: false, isFreeTier: true, today };

function daysAgo(n: number): string {
  const d = new Date(today);
  d.setDate(d.getDate() - n);
  const p = (v: number) => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

describe('resolveFeatureStatus', () => {
  it('NEW_BADGE_DAYS is 60', () => expect(NEW_BADGE_DAYS).toBe(60));

  it('visited means used', () => {
    expect(resolveFeatureStatus(base, { ...args, visited: true }).used).toBe(true);
  });
  it('a probe hit means used', () => {
    expect(resolveFeatureStatus(base, { ...args, probeHit: true }).used).toBe(true);
  });
  it('neither means not used', () => {
    expect(resolveFeatureStatus(base, args).used).toBe(false);
  });
  it('since 59 days ago is new, 61 is not', () => {
    expect(resolveFeatureStatus({ ...base, since: daysAgo(59) }, args).isNew).toBe(true);
    expect(resolveFeatureStatus({ ...base, since: daysAgo(61) }, args).isNew).toBe(false);
  });
  it('the 60-day boundary is inclusive: exactly 60 days is new, 61 is not', () => {
    expect(resolveFeatureStatus({ ...base, since: daysAgo(60) }, args).isNew).toBe(true);
    expect(resolveFeatureStatus({ ...base, since: daysAgo(61) }, args).isNew).toBe(false);
  });
  it('no since is never new', () => {
    expect(resolveFeatureStatus(base, args).isNew).toBe(false);
  });
  it('pro badge only for a pro feature on the free tier', () => {
    const pro = { ...base, tier: 'pro' as const };
    expect(resolveFeatureStatus(pro, args).isPro).toBe(true);
    expect(resolveFeatureStatus(pro, { ...args, isFreeTier: false }).isPro).toBe(false);
    expect(resolveFeatureStatus(base, args).isPro).toBe(false);
  });
  it('returns only booleans', () => {
    const s = resolveFeatureStatus({ ...base, since: daysAgo(3), tier: 'pro' }, args);
    expect(Object.values(s).every((v) => typeof v === 'boolean')).toBe(true);
    expect(Object.keys(s).sort()).toEqual(['isNew', 'isPro', 'used']);
  });
});
