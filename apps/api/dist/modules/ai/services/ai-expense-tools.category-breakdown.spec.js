"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ai_expense_tools_service_1 = require("./ai-expense-tools.service");
function makeService(expenses, rates) {
    const expensesService = {
        findAll: jest.fn().mockResolvedValue({ data: expenses }),
    };
    const exchangeRateService = rates
        ? { getRates: jest.fn().mockResolvedValue({ rates }) }
        : undefined;
    const svc = new ai_expense_tools_service_1.AiExpenseToolsService(expensesService, undefined, undefined, undefined, exchangeRateService);
    return { svc, expensesService };
}
const run = (svc, baseCurrency) => svc.executeGetCategoryBreakdown({ startDate: '2026-08-01', endDate: '2026-08-31' }, 'a1', baseCurrency);
const splitReceipt = {
    id: 'e-1',
    amount: 240,
    currencyCode: 'PLN',
    category: { id: 'c-food', name: 'Groceries' },
    categorySplits: [
        { categoryId: 'c-food', amount: 180, category: { id: 'c-food', name: 'Groceries' } },
        { categoryId: 'c-home', amount: 35, category: { id: 'c-home', name: 'Household' } },
        { categoryId: 'c-alc', amount: 25, category: { id: 'c-alc', name: 'Alcohol' } },
    ],
};
const plainExpense = {
    id: 'e-2',
    amount: 60,
    currencyCode: 'PLN',
    category: { id: 'c-transport', name: 'Transport' },
    categorySplits: [],
};
describe('AiExpenseToolsService.executeGetCategoryBreakdown honours category splits', () => {
    it('attributes each split to its own category instead of the expense category', async () => {
        const { svc } = makeService([splitReceipt]);
        const res = await run(svc);
        const categories = res.data.categories;
        expect(res.success).toBe(true);
        expect(categories.map((c) => [c.categoryName, c.amount])).toEqual([
            ['Groceries', 180],
            ['Household', 35],
            ['Alcohol', 25],
        ]);
        expect(categories.find((c) => c.categoryName === 'Alcohol').categoryId).toBe('c-alc');
    });
    it('still reports the period total from the expense amounts, not the split rows', async () => {
        const { svc } = makeService([splitReceipt, plainExpense]);
        const res = await run(svc);
        expect(res.data.totalExpenses).toBe(300);
        expect(res.data.expensesByCurrency).toEqual({ PLN: 300 });
    });
    it('falls back to the expense category when an expense has no splits', async () => {
        const { svc } = makeService([plainExpense]);
        const res = await run(svc);
        const categories = res.data.categories;
        expect(categories).toEqual([
            expect.objectContaining({ categoryName: 'Transport', amount: 60, count: 1 }),
        ]);
    });
    it('percentages of a split receipt still add up to 100', async () => {
        const { svc } = makeService([splitReceipt]);
        const res = await run(svc);
        const categories = res.data.categories;
        expect(categories.reduce((sum, c) => sum + c.percentage, 0)).toBeCloseTo(100, 5);
    });
    it('converts split amounts into the display currency exactly like expense amounts', async () => {
        const { svc } = makeService([splitReceipt], { PLN: 4, USD: 1 });
        const res = await run(svc, 'USD');
        const data = res.data;
        const categories = data.categories;
        expect(data.fxConverted).toBe(true);
        expect(data.fxApproximate).toBe(true);
        expect(data.baseCurrency).toBe('USD');
        expect(categories.map((c) => [c.categoryName, c.amount])).toEqual([
            ['Groceries', 45],
            ['Household', 8.75],
            ['Alcohol', 6.25],
        ]);
        expect(categories.every((c) => c.currencyCode === 'USD')).toBe(true);
        expect(data.totalExpenses).toBe(60);
        expect(data.expensesByCurrency).toEqual({ PLN: 240 });
    });
    it('leaves amounts native and unflagged when no rate is available', async () => {
        const { svc } = makeService([splitReceipt]);
        const res = await run(svc, 'USD');
        const data = res.data;
        expect(data.fxConverted).toBeUndefined();
        expect(data.categories.map((c) => c.amount)).toEqual([180, 35, 25]);
        expect(data.categories.every((c) => c.currencyCode === undefined)).toBe(true);
    });
});
//# sourceMappingURL=ai-expense-tools.category-breakdown.spec.js.map