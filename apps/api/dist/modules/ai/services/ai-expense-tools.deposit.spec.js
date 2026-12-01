"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ai_expense_tools_service_1 = require("./ai-expense-tools.service");
function makeService(depositResult, rates) {
    const analyticsService = {
        getDepositRows: jest.fn().mockResolvedValue(depositResult),
    };
    const exchangeRateService = rates
        ? { getRates: jest.fn().mockResolvedValue({ rates }) }
        : undefined;
    const svc = new ai_expense_tools_service_1.AiExpenseToolsService(undefined, undefined, undefined, analyticsService, exchangeRateService);
    return { svc, analyticsService };
}
const run = (svc, args, baseCurrency) => svc.executeGetDepositTotal(args, 'a1', baseCurrency);
const rows = (extra = []) => ({
    rows: [
        { date: '2026-08-14', merchant: 'Biedronka', depositAmount: '4.50', currencyCode: 'PLN' },
        { date: '2026-08-02', merchant: 'Lidl', depositAmount: '2.00', currencyCode: 'PLN' },
        ...extra,
    ],
    truncated: false,
});
describe('AiExpenseToolsService.executeGetDepositTotal', () => {
    it('totals the deposits and says where they came from', async () => {
        const { svc } = makeService(rows());
        const res = await run(svc, { startDate: '2026-08-01', endDate: '2026-08-31' }, 'PLN');
        expect(res.success).toBe(true);
        expect(res.data.total).toBe(6.5);
        expect(res.data.receiptCount).toBe(2);
        expect(res.data.byMerchant).toEqual([
            { merchant: 'Biedronka', amount: 4.5, receiptCount: 1 },
            { merchant: 'Lidl', amount: 2, receiptCount: 1 },
        ]);
        expect(res.data.baseCurrency).toBe('PLN');
    });
    it('searches the whole history when the model names no period', async () => {
        const { svc, analyticsService } = makeService(rows());
        const res = await run(svc, {}, 'PLN');
        const [, start, end] = analyticsService.getDepositRows.mock.calls[0];
        expect(start.toISOString().slice(0, 10)).toBe('2000-01-01');
        expect(end.toISOString().slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));
        expect(res.data.period.startDate).toBe('2000-01-01');
    });
    it('honours the period the model asked for', async () => {
        const { svc, analyticsService } = makeService(rows());
        await run(svc, { startDate: '2026-08-01', endDate: '2026-08-31' }, 'PLN');
        const [accountId, start, end] = analyticsService.getDepositRows.mock.calls[0];
        expect(accountId).toBe('a1');
        expect(start.toISOString().slice(0, 10)).toBe('2026-08-01');
        expect(end.toISOString().slice(0, 10)).toBe('2026-08-31');
    });
    it('converts a foreign deposit into the display currency', async () => {
        const { svc } = makeService(rows([{ date: '2026-08-20', merchant: 'Rewe', depositAmount: '5.00', currencyCode: 'EUR' }]), { PLN: 1, EUR: 0.25 });
        const res = await run(svc, {}, 'PLN');
        expect(res.data.total).toBe(26.5);
        expect(res.data.fxConverted).toBe(true);
        expect(res.data.depositsByCurrency).toEqual({ PLN: 6.5, EUR: 5 });
    });
    it('drops a deposit it cannot convert and flags the total as approximate', async () => {
        const { svc } = makeService(rows([{ date: '2026-08-20', merchant: 'Rewe', depositAmount: '5.00', currencyCode: 'EUR' }]));
        const res = await run(svc, {}, 'PLN');
        expect(res.data.total).toBe(6.5);
        expect(res.data.fxApproximate).toBe(true);
        expect(res.data.depositsByCurrency.EUR).toBe(5);
    });
    it('says it cannot read a fully encrypted account instead of answering zero', async () => {
        const { svc } = makeService({ encryptionRestricted: true, rows: [], truncated: false });
        const res = await run(svc, {}, 'PLN');
        expect(res.success).toBe(true);
        expect(res.data.encryptionRestricted).toBe(true);
        expect(res.data.total).toBeUndefined();
    });
    it('passes on the row ceiling rather than presenting a partial total as complete', async () => {
        const { svc } = makeService({ ...rows(), truncated: true });
        const res = await run(svc, {}, 'PLN');
        expect(res.data.truncated).toBe(true);
    });
    it('answers zero, not an error, when nothing recorded a deposit', async () => {
        const { svc } = makeService({ rows: [], truncated: false });
        const res = await run(svc, {}, 'PLN');
        expect(res.success).toBe(true);
        expect(res.data.total).toBe(0);
        expect(res.data.receiptCount).toBe(0);
    });
});
//# sourceMappingURL=ai-expense-tools.deposit.spec.js.map