"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const merchant_caps_service_1 = require("./merchant-caps.service");
describe('merchant cap helpers', () => {
    it('keys like the category rules', () => {
        expect((0, merchant_caps_service_1.merchantKey)('  Wolt ')).toBe('wolt');
    });
    it('reaches the highest threshold only', () => {
        expect((0, merchant_caps_service_1.reachedThreshold)(79.9)).toBeNull();
        expect((0, merchant_caps_service_1.reachedThreshold)(80)).toBe(80);
        expect((0, merchant_caps_service_1.reachedThreshold)(250)).toBe(100);
    });
    it('builds calendar month bounds', () => {
        const p = (0, merchant_caps_service_1.monthPeriod)(new Date(2026, 10, 26));
        expect(p.period).toBe('2026-11');
        expect(p.start.getDate()).toBe(1);
        expect(p.end.getDate()).toBe(30);
    });
});
describe('MerchantCapsService.checkAccount', () => {
    const today = new Date(2026, 10, 26);
    function make(cap, spent, claimCount = 1, sendOk = true, refunded = 0) {
        const prisma = {
            merchantSpendingCap: {
                findMany: jest.fn().mockResolvedValue([cap]),
                updateMany: jest.fn().mockResolvedValue({ count: claimCount }),
            },
            expense: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: spent } }) },
            income: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: refunded } }) },
        };
        const notifications = { sendToUser: jest.fn().mockResolvedValue(sendOk) };
        return { svc: new merchant_caps_service_1.MerchantCapsService(prisma, notifications), prisma, notifications };
    }
    const base = {
        id: 'c1', userId: 'u1', accountId: 'a1', merchantNormalized: 'wolt', merchantLabel: 'Wolt',
        amount: 100, currencyCode: 'PLN', lastAlertPeriod: null, lastAlertThreshold: null,
    };
    it('nets same-currency linked refunds from merchant spend', async () => {
        const { svc, prisma, notifications } = make(base, 100, 1, true, 30);
        await svc.checkAccount('a1', 'PLN', today);
        expect(notifications.sendToUser).not.toHaveBeenCalled();
        const where = prisma.income.aggregate.mock.calls[0][0].where;
        expect(where.currencyCode).toBe('PLN');
        expect(where.refundOfExpense.isDeleted).toBe(false);
        expect(where.refundOfExpense.merchant).toEqual({ equals: 'wolt', mode: 'insensitive' });
    });
    it('pushes once at 80%', async () => {
        const { svc, notifications } = make(base, 85);
        await svc.checkAccount('a1', 'PLN', today);
        expect(notifications.sendToUser).toHaveBeenCalledTimes(1);
    });
    it('does not repeat a threshold already sent this month', async () => {
        const { svc, notifications } = make({ ...base, lastAlertPeriod: '2026-11', lastAlertThreshold: 80 }, 90);
        await svc.checkAccount('a1', 'PLN', today);
        expect(notifications.sendToUser).not.toHaveBeenCalled();
    });
    it('pushes 100% after 80% in the same month', async () => {
        const { svc, notifications } = make({ ...base, lastAlertPeriod: '2026-11', lastAlertThreshold: 80 }, 120);
        await svc.checkAccount('a1', 'PLN', today);
        expect(notifications.sendToUser).toHaveBeenCalledTimes(1);
    });
    it('re-arms in a new month', async () => {
        const { svc, notifications } = make({ ...base, lastAlertPeriod: '2026-10', lastAlertThreshold: 100 }, 85);
        await svc.checkAccount('a1', 'PLN', today);
        expect(notifications.sendToUser).toHaveBeenCalledTimes(1);
    });
    it('skips when another request claimed the row', async () => {
        const { svc, notifications } = make(base, 85, 0);
        await svc.checkAccount('a1', 'PLN', today);
        expect(notifications.sendToUser).not.toHaveBeenCalled();
    });
    it('rolls the claim back when the push fails', async () => {
        const { svc, prisma } = make(base, 85, 1, false);
        await svc.checkAccount('a1', 'PLN', today);
        expect(prisma.merchantSpendingCap.updateMany).toHaveBeenCalledTimes(2);
    });
    it('never throws', async () => {
        const { svc, prisma } = make(base, 85);
        prisma.merchantSpendingCap.findMany.mockRejectedValue(new Error('db'));
        await expect(svc.checkAccount('a1', 'PLN', today)).resolves.toBeUndefined();
    });
});
//# sourceMappingURL=merchant-caps.service.spec.js.map