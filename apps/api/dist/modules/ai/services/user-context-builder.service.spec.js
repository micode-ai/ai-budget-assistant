"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const user_context_builder_service_1 = require("./user-context-builder.service");
const financial_month_1 = require("../../../common/utils/financial-month");
function makeBuilder(monthAnchorDay) {
    const prisma = {
        account: { findUnique: jest.fn().mockResolvedValue({ monthAnchorDay }) },
        expense: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue(null) },
        income: { findFirst: jest.fn().mockResolvedValue(null) },
        budget: { findMany: jest.fn().mockResolvedValue([]) },
        tag: { findMany: jest.fn().mockResolvedValue([]) },
        project: { findMany: jest.fn().mockResolvedValue([]) },
        savingsGoal: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const cache = { get: jest.fn().mockResolvedValue(null), set: jest.fn() };
    const categories = { findAll: jest.fn().mockResolvedValue([]) };
    const debts = { getDebtSummary: jest.fn().mockResolvedValue({ lent: [], borrowed: [] }) };
    return { builder: new user_context_builder_service_1.UserContextBuilder(prisma, cache, categories, debts), prisma };
}
describe('UserContextBuilder — this month (ABA-792)', () => {
    it('counts the calendar month for an account without an anchor day', async () => {
        const { builder, prisma } = makeBuilder(null);
        const ctx = await builder.build('u1', 'a1');
        const gte = prisma.expense.findMany.mock.calls[0][0].where.date.gte;
        expect(gte).toEqual((0, financial_month_1.financialMonth)(new Date(), null).start);
        expect(gte.getDate()).toBe(1);
        expect(ctx.monthStart).toBeUndefined();
    });
    it("counts the account's financial month and says when it began", async () => {
        const { builder, prisma } = makeBuilder(10);
        const ctx = await builder.build('u1', 'a1');
        const start = (0, financial_month_1.financialMonth)(new Date(), 10).start;
        expect(prisma.expense.findMany.mock.calls[0][0].where.date.gte).toEqual(start);
        expect(ctx.monthStart).toBe(`${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`);
    });
    it('gives the previous financial month for "last month" when anchored (ABA-795)', async () => {
        const { builder } = makeBuilder(10);
        const ctx = await builder.build('u1', 'a1');
        const prev = (0, financial_month_1.financialMonth)((0, financial_month_1.shiftFinancialMonth)((0, financial_month_1.financialMonth)(new Date(), 10).start, -1, 10), 10);
        const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        expect(ctx.previousMonthStart).toBe(iso(prev.start));
        expect(ctx.previousMonthEnd).toBe(iso(prev.end));
        expect(Number(ctx.previousMonthStart.slice(8))).toBe(10);
    });
    it('gives no previous-month dates for a calendar account', async () => {
        const { builder } = makeBuilder(null);
        const ctx = await builder.build('u1', 'a1');
        expect(ctx.previousMonthStart).toBeUndefined();
    });
});
//# sourceMappingURL=user-context-builder.service.spec.js.map