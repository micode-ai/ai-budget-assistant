"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ai_expense_tools_service_1 = require("./ai-expense-tools.service");
function makeService(expenses, categories) {
    const expensesService = { findAll: jest.fn().mockResolvedValue({ data: expenses, pagination: { total: expenses.length } }) };
    const categoriesService = { findAll: jest.fn().mockResolvedValue(categories) };
    const svc = new ai_expense_tools_service_1.AiExpenseToolsService(expensesService, undefined, categoriesService, undefined, undefined);
    return { svc, expensesService };
}
const CATEGORIES = [
    { id: 'c-food', name: 'Groceries' },
    { id: 'c-dep', name: 'Kaucja' },
    { id: 'c-beer', name: 'Piwo' },
];
const receipt = {
    id: 'e-1',
    amount: 233.98,
    currencyCode: 'PLN',
    date: '2026-08-27',
    merchant: 'Biedronka',
    category: { id: 'c-food', name: 'Groceries' },
    categorySplits: [
        { categoryId: 'c-food', amount: 179.14, category: { id: 'c-food', name: 'Groceries' } },
        { categoryId: 'c-beer', amount: 50.34, category: { id: 'c-beer', name: 'Piwo' } },
        { categoryId: 'c-dep', amount: 4.5, category: { id: 'c-dep', name: 'Kaucja' } },
    ],
};
const plainDeposit = {
    id: 'e-2',
    amount: 2,
    currencyCode: 'PLN',
    date: '2026-08-20',
    category: { id: 'c-dep', name: 'Kaucja' },
};
const otherReceipt = {
    id: 'e-3',
    amount: 90,
    currencyCode: 'PLN',
    date: '2026-08-15',
    category: { id: 'c-food', name: 'Groceries' },
    categorySplits: [
        { categoryId: 'c-food', amount: 70, category: { id: 'c-food', name: 'Groceries' } },
        { categoryId: 'c-beer', amount: 20, category: { id: 'c-beer', name: 'Piwo' } },
    ],
};
const run = (svc, args) => svc.executeGetExpenses({ startDate: '2026-08-01', endDate: '2026-08-31', ...args }, 'a1');
describe('AiExpenseToolsService.executeGetExpenses with a categoryName that only exists as a receipt split', () => {
    it('finds the receipt whose deposit lives in a split', async () => {
        const { svc } = makeService([receipt, otherReceipt], CATEGORIES);
        const res = await run(svc, { categoryName: 'Kaucja' });
        expect(res.data.recentExpenses.map((e) => e.id)).toEqual(['e-1']);
    });
    it('reports the split amount, not the whole receipt', async () => {
        const { svc } = makeService([receipt], CATEGORIES);
        const res = await run(svc, { categoryName: 'Kaucja' });
        expect(res.data.recentExpenses[0].amount).toBe(4.5);
        expect(res.data.totalsByCurrency.PLN).toBe(4.5);
    });
    it('counts only the matching expenses, not the whole period', async () => {
        const { svc } = makeService([receipt, otherReceipt, plainDeposit], CATEGORIES);
        const res = await run(svc, { categoryName: 'Kaucja' });
        expect(res.data.count).toBe(2);
        expect(res.data.totalsByCurrency.PLN).toBe(6.5);
    });
    it('still matches an expense that carries the category itself, with no splits', async () => {
        const { svc } = makeService([plainDeposit], CATEGORIES);
        const res = await run(svc, { categoryName: 'Kaucja' });
        expect(res.data.recentExpenses[0].amount).toBe(2);
    });
    it('excludes a split receipt when none of its splits is the asked-for category', async () => {
        const { svc } = makeService([otherReceipt], CATEGORIES);
        const res = await run(svc, { categoryName: 'Kaucja' });
        expect(res.data.recentExpenses).toEqual([]);
        expect(res.data.count).toBe(0);
    });
    it('leaves the period untouched when the name matches no category at all', async () => {
        const { svc } = makeService([receipt, otherReceipt], CATEGORIES);
        const res = await run(svc, { categoryName: 'Nonexistent' });
        expect(res.data.recentExpenses).toHaveLength(2);
        expect(res.data.totalsByCurrency.PLN).toBe(323.98);
    });
    it('breaks an unfiltered period down per split, so chat and the Analytics tab agree', async () => {
        const { svc } = makeService([receipt], CATEGORIES);
        const res = await run(svc, {});
        const byName = Object.fromEntries(res.data.categoryTotals.map((c) => [c.category, c.amount]));
        expect(byName).toEqual({ Groceries: 179.14, Piwo: 50.34, Kaucja: 4.5 });
        expect(res.data.totalsByCurrency.PLN).toBe(233.98);
    });
});
//# sourceMappingURL=ai-expense-tools.get-expenses-category.spec.js.map