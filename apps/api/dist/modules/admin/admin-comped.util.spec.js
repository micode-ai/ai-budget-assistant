"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const admin_comped_util_1 = require("./admin-comped.util");
describe('admin-comped util', () => {
    const paidPro = { tier: 'pro', status: 'active', stripeSubscriptionId: 'sub_123' };
    const compedBusiness = { tier: 'business', status: 'active', stripeSubscriptionId: null };
    const compedPro = { tier: 'pro', status: 'active', stripeSubscriptionId: null };
    const free = { tier: 'free', status: 'active', stripeSubscriptionId: null };
    const trialing = { tier: 'pro', status: 'trialing', stripeSubscriptionId: 'sub_456' };
    const canceled = { tier: 'pro', status: 'canceled', stripeSubscriptionId: null };
    it('flags an active paid tier with no Stripe subscription as complimentary', () => {
        expect((0, admin_comped_util_1.isComplimentarySub)(compedBusiness)).toBe(true);
        expect((0, admin_comped_util_1.isComplimentarySub)(compedPro)).toBe(true);
    });
    it('does not flag a Stripe-backed subscription', () => {
        expect((0, admin_comped_util_1.isComplimentarySub)(paidPro)).toBe(false);
    });
    it('does not flag free, trialing or canceled rows', () => {
        expect((0, admin_comped_util_1.isComplimentarySub)(free)).toBe(false);
        expect((0, admin_comped_util_1.isComplimentarySub)(trialing)).toBe(false);
        expect((0, admin_comped_util_1.isComplimentarySub)(canceled)).toBe(false);
    });
    it('treats a missing subscription as neither comped nor paying', () => {
        expect((0, admin_comped_util_1.isComplimentarySub)(null)).toBe(false);
        expect((0, admin_comped_util_1.isComplimentarySub)(undefined)).toBe(false);
        expect((0, admin_comped_util_1.isStripePaidSub)(null)).toBe(false);
    });
    it('isStripePaidSub is the exact complement of isComplimentarySub over paid active rows', () => {
        for (const sub of [paidPro, compedBusiness, compedPro]) {
            expect((0, admin_comped_util_1.isStripePaidSub)(sub)).toBe(!(0, admin_comped_util_1.isComplimentarySub)(sub));
        }
    });
    it('isStripePaidSub excludes trials from revenue', () => {
        expect((0, admin_comped_util_1.isStripePaidSub)(trialing)).toBe(false);
    });
    it('treats an absent or empty stripeSubscriptionId as unpaid, not as paying', () => {
        expect((0, admin_comped_util_1.isComplimentarySub)({ tier: 'business', status: 'active' })).toBe(true);
        expect((0, admin_comped_util_1.isStripePaidSub)({ tier: 'business', status: 'active' })).toBe(false);
        expect((0, admin_comped_util_1.isComplimentarySub)({ tier: 'pro', status: 'active', stripeSubscriptionId: '' })).toBe(true);
        expect((0, admin_comped_util_1.isStripePaidSub)({ tier: 'pro', status: 'active', stripeSubscriptionId: '' })).toBe(false);
    });
    it('the Prisma where literals mirror the JS predicates', () => {
        expect(admin_comped_util_1.PAID_SUB_WHERE).toEqual({
            tier: { in: ['pro', 'business'] },
            status: 'active',
            stripeSubscriptionId: { not: null },
        });
        expect(admin_comped_util_1.COMPED_SUB_WHERE).toEqual({
            tier: { in: ['pro', 'business'] },
            status: 'active',
            stripeSubscriptionId: null,
        });
    });
});
//# sourceMappingURL=admin-comped.util.spec.js.map