"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const income_handler_1 = require("./income.handler");
const incomes_service_1 = require("../../incomes/incomes.service");
function makeCtx() {
    const income = {
        upsert: jest.fn().mockResolvedValue({ id: 'inc-pk', syncVersion: 0 }),
        findUnique: jest.fn().mockResolvedValue({ id: 'inc-pk', syncVersion: 0, user: { name: 'A' } }),
        update: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue({ id: 'inc-pk', syncVersion: 1, isDeleted: false, user: { name: 'A' } }),
    };
    const child = {
        findFirst: jest.fn(async ({ where }) => where.accountId === 'acc-1' && where.OR?.[0]?.id === 'child-local' ? { id: 'child-pk' } : null),
    };
    const prisma = {
        income,
        child,
        category: { findFirst: jest.fn().mockResolvedValue(null), findUnique: jest.fn().mockResolvedValue(null), findMany: jest.fn().mockResolvedValue([]) },
        tag: { findMany: jest.fn().mockResolvedValue([]) },
        project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
    };
    prisma.$transaction = jest.fn(async (cb) => cb(prisma));
    const cache = { del: jest.fn().mockResolvedValue(undefined) };
    const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
    const incomesService = new incomes_service_1.IncomesService(prisma, cache, gamification);
    const ctx = { prisma, expensesService: {}, incomesService, logger: new common_1.Logger('test') };
    return { ctx, prisma };
}
const change = (over = {}) => ({
    entityType: 'income',
    entityId: 'inc-local',
    operation: 'create',
    clientVersion: 0,
    accountId: 'acc-1',
    payload: { amount: 800, currencyCode: 'PLN', date: '2026-11-01', description: '800+', childBenefitChildId: 'child-local' },
    ...over,
});
describe('processIncomeChange — childBenefitChildId', () => {
    it('income childBenefitChildId persists (resolved to the server PK) on create', async () => {
        const { ctx, prisma } = makeCtx();
        prisma.income.findUnique.mockResolvedValueOnce(null);
        const r = await (0, income_handler_1.processIncomeChange)(ctx, 'acc-1', 'user-1', change());
        expect(r.status).toBe('success');
        const args = prisma.income.upsert.mock.calls[0][0];
        expect(args.create.childBenefitChildId).toBe('child-pk');
        expect(args.update.childBenefitChildId).toBe('child-pk');
    });
    it('on update: a client id resolves, null clears, absent leaves', async () => {
        const { ctx, prisma } = makeCtx();
        prisma.income.findUnique.mockResolvedValue({ id: 'inc-pk', syncVersion: 1, user: { name: 'A' } });
        await (0, income_handler_1.processIncomeChange)(ctx, 'acc-1', 'user-1', change({ operation: 'update', clientVersion: 1 }));
        expect(prisma.income.update.mock.calls[0][0].data.childBenefitChildId).toBe('child-pk');
        await (0, income_handler_1.processIncomeChange)(ctx, 'acc-1', 'user-1', change({ operation: 'update', clientVersion: 1, payload: { amount: 800, childBenefitChildId: null } }));
        expect(prisma.income.update.mock.calls[1][0].data.childBenefitChildId).toBeNull();
        await (0, income_handler_1.processIncomeChange)(ctx, 'acc-1', 'user-1', change({ operation: 'update', clientVersion: 1, payload: { amount: 800 } }));
        expect(prisma.income.update.mock.calls[2][0].data.childBenefitChildId).toBeUndefined();
    });
    it("never links another account's child", async () => {
        const { ctx, prisma } = makeCtx();
        prisma.income.findUnique.mockResolvedValueOnce(null);
        await (0, income_handler_1.processIncomeChange)(ctx, 'acc-1', 'user-1', change({ payload: { amount: 800, currencyCode: 'PLN', date: '2026-11-01', childBenefitChildId: 'foreign' } }));
        expect(prisma.income.upsert.mock.calls[0][0].create.childBenefitChildId).toBeNull();
    });
});
//# sourceMappingURL=income.handler.spec.js.map