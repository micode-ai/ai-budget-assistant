"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const admin_metrics_util_1 = require("./admin-metrics.util");
describe('admin-metrics util helpers', () => {
    it('utcDay formats YYYY-MM-DD in UTC', () => {
        expect((0, admin_metrics_util_1.utcDay)(new Date('2026-07-12T23:30:00Z'))).toBe('2026-07-12');
    });
    it('utcMonday returns Monday 00:00 UTC of the week', () => {
        expect((0, admin_metrics_util_1.utcMonday)(new Date('2026-07-12T10:00:00Z')).toISOString()).toBe('2026-07-06T00:00:00.000Z');
        expect((0, admin_metrics_util_1.utcMonday)(new Date('2026-07-06T10:00:00Z')).toISOString()).toBe('2026-07-06T00:00:00.000Z');
    });
    it('subInterval flags yearly when the period is longer than 45 days', () => {
        expect((0, admin_metrics_util_1.subInterval)(new Date('2026-01-01Z'), new Date('2027-01-01Z'))).toBe('yearly');
        expect((0, admin_metrics_util_1.subInterval)(new Date('2026-01-01Z'), new Date('2026-02-01Z'))).toBe('monthly');
        expect((0, admin_metrics_util_1.subInterval)(null, null)).toBe('monthly');
    });
    it('buildActiveDays maps userId to a set of UTC day strings, deduped', () => {
        const map = (0, admin_metrics_util_1.buildActiveDays)([
            { userId: 'a', createdAt: new Date('2026-07-01T08:00:00Z') },
            { userId: 'a', createdAt: new Date('2026-07-01T20:00:00Z') },
            { userId: 'a', createdAt: new Date('2026-07-02T01:00:00Z') },
            { userId: 'b', createdAt: new Date('2026-07-02T01:00:00Z') },
        ]);
        expect([...map.get('a')].sort()).toEqual(['2026-07-01', '2026-07-02']);
        expect([...map.get('b')]).toEqual(['2026-07-02']);
    });
});
describe('computeEngagement', () => {
    const now = new Date('2026-07-12T12:00:00Z');
    it('counts DAU (today), WAU (7d), MAU (30d) and the ratio', () => {
        const active = new Map([
            ['a', new Set(['2026-07-12'])],
            ['b', new Set(['2026-07-08'])],
            ['c', new Set(['2026-06-20'])],
            ['d', new Set(['2026-05-01'])],
        ]);
        const r = (0, admin_metrics_util_1.computeEngagement)(active, now);
        expect(r.dau).toBe(1);
        expect(r.wau).toBe(2);
        expect(r.mau).toBe(3);
        expect(r.dauMauRatio).toBeCloseTo(1 / 3, 5);
    });
    it('ratio is 0 when there is no MAU', () => {
        expect((0, admin_metrics_util_1.computeEngagement)(new Map(), now).dauMauRatio).toBe(0);
    });
});
describe('computeWeeklyRetention', () => {
    const now = new Date('2026-07-13T00:00:00Z');
    it('computes calendar-week cohort retention with immature weeks as null', () => {
        const signups = [
            { userId: 'a', createdAt: new Date('2026-06-01T10:00:00Z') },
            { userId: 'b', createdAt: new Date('2026-06-03T10:00:00Z') },
        ];
        const active = new Map([
            ['a', new Set(['2026-06-02', '2026-06-10'])],
            ['b', new Set(['2026-06-04'])],
        ]);
        const r = (0, admin_metrics_util_1.computeWeeklyRetention)(signups, active, 8, now);
        const row = r.weekly.find((c) => c.cohortWeekStart === '2026-06-01');
        expect(row.cohortSize).toBe(2);
        expect(row.retention[0]).toBe(1);
        expect(row.retention[1]).toBeCloseTo(0.5, 5);
        expect(row.retention[5]).toBe(0);
        expect(row.retention[7]).toBeNull();
    });
    it('headline pools across qualifying cohorts', () => {
        const signups = [
            { userId: 'a', createdAt: new Date('2026-06-01T10:00:00Z') },
            { userId: 'b', createdAt: new Date('2026-06-01T10:00:00Z') },
            { userId: 'c', createdAt: new Date('2026-06-08T10:00:00Z') },
        ];
        const active = new Map([
            ['a', new Set(['2026-06-09'])],
            ['c', new Set(['2026-06-16'])],
        ]);
        const r = (0, admin_metrics_util_1.computeWeeklyRetention)(signups, active, 8, now);
        expect(r.headline.w1).toBeCloseTo(2 / 3, 5);
    });
    it('headline w4/w8 are computed even when weeks <= 8', () => {
        const start = new Date('2026-04-06T10:00:00Z');
        const signups = [
            { userId: 'a', createdAt: start },
            { userId: 'b', createdAt: start },
        ];
        const active = new Map([
            ['a', new Set(['2026-06-02'])],
        ]);
        const r = (0, admin_metrics_util_1.computeWeeklyRetention)(signups, active, 8, now);
        expect(r.headline.w8).toBeCloseTo(0.5, 5);
    });
});
describe('computeActivation', () => {
    const now = new Date('2026-07-13T00:00:00Z');
    it('counts activation within the window and ever-activated', () => {
        const signups = [
            { userId: 'a', createdAt: new Date('2026-07-01T00:00:00Z') },
            { userId: 'b', createdAt: new Date('2026-07-01T00:00:00Z') },
            { userId: 'c', createdAt: new Date('2026-07-12T00:00:00Z') },
        ];
        const active = new Map([
            ['a', new Set(['2026-07-02'])],
            ['b', new Set(['2026-07-09'])],
        ]);
        const r = (0, admin_metrics_util_1.computeActivation)(signups, active, 3, now);
        expect(r.windowDays).toBe(3);
        expect(r.cohortSize).toBe(2);
        expect(r.activatedWithinWindow).toBe(1);
        expect(r.activationRate).toBeCloseTo(0.5, 5);
        expect(r.everActivatedRate).toBeCloseTo(1, 5);
    });
    it('returns zero rates when the eligible cohort is empty', () => {
        const r = (0, admin_metrics_util_1.computeActivation)([], new Map(), 3, now);
        expect(r.cohortSize).toBe(0);
        expect(r.activationRate).toBe(0);
        expect(r.everActivatedRate).toBe(0);
    });
});
const admin_metrics_util_2 = require("./admin-metrics.util");
const admin_comped_util_1 = require("./admin-comped.util");
describe('computeGrowth', () => {
    const now = new Date('2026-07-12T00:00:00Z');
    it('buckets signups per month and computes MoM over complete months', () => {
        const signups = [
            { userId: '1', createdAt: new Date('2026-05-10Z') },
            { userId: '2', createdAt: new Date('2026-05-20Z') },
            { userId: '3', createdAt: new Date('2026-06-05Z') },
            { userId: '4', createdAt: new Date('2026-07-01Z') },
        ];
        const r = (0, admin_metrics_util_2.computeGrowth)(signups, 3, now);
        expect(r.monthly).toEqual([
            { period: '2026-05', newUsers: 2 },
            { period: '2026-06', newUsers: 1 },
            { period: '2026-07', newUsers: 1 },
        ]);
        expect(r.momGrowthRate).toBeCloseTo(-0.5, 5);
    });
    it('mom is null when the previous complete month is zero', () => {
        const signups = [{ userId: '1', createdAt: new Date('2026-06-05Z') }];
        const r = (0, admin_metrics_util_2.computeGrowth)(signups, 3, now);
        expect(r.momGrowthRate).toBeNull();
    });
});
describe('normalizeMrr', () => {
    it('normalizes monthly and yearly subs to monthly USD and flags non-USD', () => {
        const subs = [
            { tier: 'pro', currentPeriodStart: new Date('2026-07-01Z'), currentPeriodEnd: new Date('2026-08-01Z'), currencyCode: 'USD' },
            { tier: 'pro', currentPeriodStart: new Date('2026-01-01Z'), currentPeriodEnd: new Date('2027-01-01Z'), currencyCode: 'PLN' },
            { tier: 'business', currentPeriodStart: new Date('2026-07-01Z'), currentPeriodEnd: new Date('2026-08-01Z'), currencyCode: 'USD' },
        ];
        const r = (0, admin_metrics_util_2.normalizeMrr)(subs);
        expect(r.payingUsers).toBe(3);
        expect(r.approximate).toBe(true);
        expect(r.mrrUsd).toBeCloseTo(4.99 + 29.99 / 12 + 19.99, 5);
    });
    it('is all-USD -> not approximate, empty -> 0', () => {
        expect((0, admin_metrics_util_2.normalizeMrr)([]).mrrUsd).toBe(0);
        expect((0, admin_metrics_util_2.normalizeMrr)([]).approximate).toBe(false);
    });
});
describe('computeTrialConversion', () => {
    it('is paid/total of ended trials, null when none ended', () => {
        expect((0, admin_metrics_util_2.computeTrialConversion)([true, false, true, false])).toBeCloseTo(0.5, 5);
        expect((0, admin_metrics_util_2.computeTrialConversion)([])).toBeNull();
    });
});
describe('computeChurn', () => {
    it('computes logo churn from count and revenue churn when churnedMrr is supplied', () => {
        const r = (0, admin_metrics_util_2.computeChurn)({ payingNow: 9, churnedCount: 1, mrrNow: 95.05, churnedMrr: 4.99 });
        expect(r.logoChurnMonthly).toBeCloseTo(0.1, 5);
        expect(r.revenueChurnMonthly).toBeCloseTo(4.99 / (95.05 + 4.99), 5);
    });
    it('revenue churn is null when churnedMrr is omitted (v1)', () => {
        const r = (0, admin_metrics_util_2.computeChurn)({ payingNow: 9, churnedCount: 1, mrrNow: 95.05 });
        expect(r.logoChurnMonthly).toBeCloseTo(0.1, 5);
        expect(r.revenueChurnMonthly).toBeNull();
    });
    it('returns null when denominators are zero', () => {
        const r = (0, admin_metrics_util_2.computeChurn)({ payingNow: 0, churnedCount: 0, mrrNow: 0 });
        expect(r.logoChurnMonthly).toBeNull();
        expect(r.revenueChurnMonthly).toBeNull();
    });
});
describe('toMrrRows', () => {
    const subs = [
        { tier: 'pro', status: 'active', stripeSubscriptionId: 'sub_1', currentPeriodStart: new Date('2026-07-01Z'), currentPeriodEnd: new Date('2026-08-01Z'), user: { currencyCode: 'PLN' } },
        { tier: 'business', status: 'active', stripeSubscriptionId: null, currentPeriodStart: null, currentPeriodEnd: null, user: { currencyCode: 'USD' } },
        { tier: 'free', status: 'active', stripeSubscriptionId: null, currentPeriodStart: null, currentPeriodEnd: null, user: { currencyCode: 'USD' } },
        { tier: 'pro', status: 'trialing', stripeSubscriptionId: 'sub_2', currentPeriodStart: null, currentPeriodEnd: null, user: { currencyCode: 'USD' } },
    ];
    it('keeps only rows the predicate accepts and carries the user currency through', () => {
        const paid = (0, admin_metrics_util_2.toMrrRows)(subs, admin_comped_util_1.isStripePaidSub);
        expect(paid).toEqual([
            { tier: 'pro', currentPeriodStart: new Date('2026-07-01Z'), currentPeriodEnd: new Date('2026-08-01Z'), currencyCode: 'PLN' },
        ]);
    });
    it('builds the comped set from the same rows, so both sides share interval handling', () => {
        const comped = (0, admin_metrics_util_2.toMrrRows)(subs, admin_comped_util_1.isComplimentarySub);
        expect(comped.map((r) => r.tier)).toEqual(['business']);
        expect((0, admin_metrics_util_2.normalizeMrr)(comped)).toEqual({ mrrUsd: 19.99, approximate: false, payingUsers: 1 });
    });
    it('paid and comped sets are disjoint and never double-count a subscription', () => {
        const paid = (0, admin_metrics_util_2.toMrrRows)(subs, admin_comped_util_1.isStripePaidSub);
        const comped = (0, admin_metrics_util_2.toMrrRows)(subs, admin_comped_util_1.isComplimentarySub);
        expect(paid.length + comped.length).toBe(2);
    });
    it('falls back to USD when the user row carries no currency', () => {
        const rows = (0, admin_metrics_util_2.toMrrRows)([{ tier: 'pro', status: 'active', stripeSubscriptionId: 'sub_3', currentPeriodStart: null, currentPeriodEnd: null, user: null }], admin_comped_util_1.isStripePaidSub);
        expect(rows[0].currencyCode).toBe('USD');
    });
});
//# sourceMappingURL=admin-metrics.util.spec.js.map