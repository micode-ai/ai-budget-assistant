import { policyReminderDays, policyRenewalDate } from './policy-renewal.util';

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (x: Date | null) => x?.toISOString().split('T')[0] ?? null;
const base = { policyType: 'home', policyRenewalDate: null, billingCycle: 'monthly', nextRenewalDate: d('2027-01-05') };

describe('policyRenewalDate', () => {
  it('is null for a plain subscription and for a monthly policy without a renewal date', () => {
    expect(policyRenewalDate({ ...base, policyType: null, billingCycle: 'yearly' }, d('2026-12-22'))).toBeNull();
    expect(policyRenewalDate(base, d('2026-12-22'))).toBeNull();
  });

  it('uses the next payment of a yearly policy', () => {
    expect(iso(policyRenewalDate({ ...base, billingCycle: 'yearly' }, d('2026-12-22')))).toBe('2027-01-05');
  });

  it('rolls an entered date forward to today or later', () => {
    const p = { ...base, policyRenewalDate: d('2024-03-10') };
    expect(iso(policyRenewalDate(p, d('2026-12-22')))).toBe('2027-03-10');
    expect(iso(policyRenewalDate(p, d('2026-03-10')))).toBe('2026-03-10');
  });

  it('keeps a future date and clamps 29 February', () => {
    expect(iso(policyRenewalDate({ ...base, policyRenewalDate: d('2028-06-01') }, d('2026-12-22')))).toBe('2028-06-01');
    const leap = { ...base, policyRenewalDate: d('2024-02-29') };
    expect(iso(policyRenewalDate(leap, d('2026-12-22')))).toBe('2027-02-28');
    expect(iso(policyRenewalDate(leap, d('2027-03-01')))).toBe('2028-02-29');
  });
});

describe('policyReminderDays', () => {
  const p = { ...base, policyRenewalDate: d('2027-01-21') };
  it('fires 30 and 7 days ahead only', () => {
    expect(policyReminderDays(p, d('2026-12-22'))).toBe(30);
    expect(policyReminderDays(p, d('2027-01-14'))).toBe(7);
    expect(policyReminderDays(p, d('2027-01-13'))).toBeNull();
  });
});
