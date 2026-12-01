"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_period_util_1 = require("./chart-period.util");
describe('resolveWindow', () => {
    it('this_week in Warsaw on Sunday 23:30 local includes that Sunday', () => {
        const w = (0, chart_period_util_1.resolveWindow)({ type: 'spending_period', period: 'this_week' }, new Date('2026-11-29T22:30:00Z'), 'Europe/Warsaw', null);
        expect(w.from).toBe('2026-11-23');
        expect(w.to).toBe('2026-11-29');
        expect(w.prevFrom).toBe('2026-11-16');
        expect(w.prevTo).toBe('2026-11-22');
        expect(w.bucket).toBe('day');
    });
    it('this_week just after local midnight moves to the next week', () => {
        const w = (0, chart_period_util_1.resolveWindow)({ type: 'spending_period', period: 'this_week' }, new Date('2026-11-29T23:30:00Z'), 'Europe/Warsaw', null);
        expect(w.from).toBe('2026-11-30');
    });
    it('this_month with anchorDay 25 uses the financial month', () => {
        const w = (0, chart_period_util_1.resolveWindow)({ type: 'spending_period', period: 'this_month' }, new Date('2026-11-29T12:00:00Z'), 'UTC', 25);
        expect(w.from).toBe('2026-11-25');
        expect(w.to).toBe('2026-12-24');
        expect(w.prevFrom).toBe('2026-10-25');
        expect(w.prevTo).toBe('2026-11-24');
    });
    it('this_month without an anchor is the calendar month; last_month the one before', () => {
        const now = new Date('2026-11-29T12:00:00Z');
        expect((0, chart_period_util_1.resolveWindow)({ type: 'by_category', period: 'this_month' }, now, 'UTC', null)).toMatchObject({ from: '2026-11-01', to: '2026-11-30', bucket: 'day' });
        expect((0, chart_period_util_1.resolveWindow)({ type: 'by_category', period: 'last_month' }, now, 'UTC', null)).toMatchObject({
            from: '2026-10-01',
            to: '2026-10-31',
            prevFrom: '2026-09-01',
            prevTo: '2026-09-30',
        });
    });
    it('last_3_months uses week buckets', () => {
        const w = (0, chart_period_util_1.resolveWindow)({ type: 'spending_period', period: 'last_3_months' }, new Date('2026-11-29T12:00:00Z'), 'UTC', null);
        expect(w.from).toBe('2026-09-01');
        expect(w.to).toBe('2026-11-30');
        expect(w.bucket).toBe('week');
        expect(w.prevTo).toBe('2026-08-31');
    });
    it('custom passes dates through with an equal previous window', () => {
        const w = (0, chart_period_util_1.resolveWindow)({ type: 'spending_period', period: 'custom', startDate: '2026-11-10', endDate: '2026-11-19' }, new Date('2026-11-29T12:00:00Z'), 'UTC', null);
        expect(w).toEqual({
            from: '2026-11-10',
            to: '2026-11-19',
            prevFrom: '2026-10-31',
            prevTo: '2026-11-09',
            bucket: 'day',
        });
    });
    it('custom ranges above 180 days are bucketed by month, up to 180 by week', () => {
        const now = new Date('2026-11-29T12:00:00Z');
        const long = (0, chart_period_util_1.resolveWindow)({ type: 'spending_period', period: 'custom', startDate: '2025-10-01', endDate: '2026-11-04' }, now, 'UTC', null);
        expect(long.bucket).toBe('month');
        const mid = (0, chart_period_util_1.resolveWindow)({ type: 'spending_period', period: 'custom', startDate: '2026-06-01', endDate: '2026-11-04' }, now, 'UTC', null);
        expect(mid.bucket).toBe('week');
    });
});
//# sourceMappingURL=chart-period.util.spec.js.map