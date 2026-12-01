"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const public_api_error_1 = require("./public-api-error");
const public_budgets_query_1 = require("./public-budgets.query");
const D = (v) => new client_1.Prisma.Decimal(v);
function budgetRow(id) {
    return {
        id,
        name: 'n',
        amount: D('10'),
        currencyCode: 'PLN',
        period: 'monthly',
        startDate: new Date('2026-09-01T00:00:00.000Z'),
        endDate: null,
        alertThreshold: 80,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        categoryAllocations: [],
    };
}
const progress = (id) => ({
    budget: budgetRow(id),
    periodStart: new Date(2026, 10, 1),
    periodEnd: new Date(2026, 10, 30),
    spent: 1,
    remaining: 9,
    percentageUsed: 10,
    projectedTotal: 5,
});
function make(found = { id: 'b-1' }) {
    const prisma = { budget: { findFirst: jest.fn(async () => found) } };
    const budgets = {
        findAll: jest.fn(async () => [budgetRow('b-1'), budgetRow('b-2')]),
        getAccountAnchorDay: jest.fn(async () => 15),
        getProgress: jest.fn(async (_a, id) => progress(id)),
    };
    return { prisma: prisma, budgets: budgets };
}
describe('public budgets query', () => {
    it('list: every budget with progress computed with the account anchor day', async () => {
        const { budgets } = make();
        const rows = await (0, public_budgets_query_1.listPublicBudgets)(budgets, 'acc-1');
        expect(rows.map((r) => r.id)).toEqual(['b-1', 'b-2']);
        expect(rows[0].progress).toEqual({
            periodStart: expect.any(Date),
            periodEnd: expect.any(Date),
            spent: 1,
            remaining: 9,
            percentageUsed: 10,
            projectedTotal: 5,
        });
        expect(budgets.getAccountAnchorDay).toHaveBeenCalledWith('acc-1');
        expect(budgets.getProgress).toHaveBeenCalledWith('acc-1', 'b-1', 15);
        expect(budgets.getProgress).toHaveBeenCalledWith('acc-1', 'b-2', 15);
    });
    it('detail: by SERVER id of this account only, progress with the anchor day', async () => {
        const { prisma, budgets } = make();
        const row = await (0, public_budgets_query_1.getPublicBudget)(prisma, budgets, 'acc-1', 'b-1');
        expect(row.id).toBe('b-1');
        expect(prisma.budget.findFirst).toHaveBeenCalledWith({
            where: { id: 'b-1', accountId: 'acc-1', isDeleted: false },
            select: { id: true },
        });
        expect(budgets.getProgress).toHaveBeenCalledWith('acc-1', 'b-1', 15);
    });
    it('a missing, deleted or foreign budget is 404 not_found', async () => {
        const { prisma } = make(null);
        await expect((0, public_budgets_query_1.requirePublicBudgetId)(prisma, 'acc-1', 'x')).rejects.toMatchObject({
            status: 404,
        });
        await expect((0, public_budgets_query_1.requirePublicBudgetId)(prisma, 'acc-1', 'x')).rejects.toBeInstanceOf(public_api_error_1.PublicApiError);
    });
});
//# sourceMappingURL=public-budgets.query.spec.js.map