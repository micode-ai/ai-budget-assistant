"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const financial_month_args_1 = require("./financial-month-args");
describe('withFinancialMonthDefault (ABA-795)', () => {
    it('starts an undated get_expenses at the financial month', () => {
        expect((0, financial_month_args_1.withFinancialMonthDefault)('get_expenses', { endDate: '2026-11-16' }, '2026-11-10')).toEqual({
            endDate: '2026-11-16',
            startDate: '2026-11-10',
        });
    });
    it('leaves the call alone without an anchor, with dates, a keyword or a category, and for other tools', () => {
        const args = { descriptionKeyword: 'beer' };
        expect((0, financial_month_args_1.withFinancialMonthDefault)('get_expenses', {}, undefined)).toEqual({});
        expect((0, financial_month_args_1.withFinancialMonthDefault)('get_expenses', { startDate: '2026-11-01' }, '2026-11-10')).toEqual({ startDate: '2026-11-01' });
        expect((0, financial_month_args_1.withFinancialMonthDefault)('get_expenses', args, '2026-11-10')).toBe(args);
        expect((0, financial_month_args_1.withFinancialMonthDefault)('get_expenses', { categoryName: 'Food' }, '2026-11-10')).toEqual({ categoryName: 'Food' });
        expect((0, financial_month_args_1.withFinancialMonthDefault)('get_budget_status', {}, '2026-11-10')).toEqual({});
    });
});
//# sourceMappingURL=financial-month-args.spec.js.map