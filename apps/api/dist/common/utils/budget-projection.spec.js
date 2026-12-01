"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const budget_projection_1 = require("./budget-projection");
describe('projectBudgetSpend', () => {
    it('does not re-spend a one-off lump for the rest of the month', () => {
        const dailyTotals = [119.47, 125.09, 893.87, 222.58, 4350, 96.6, 131.12];
        const spent = 5938.73;
        const { projectedTotal, dailyRate } = (0, budget_projection_1.projectBudgetSpend)({
            spent,
            dailyTotals,
            daysElapsed: 9,
            totalDays: 30,
        });
        const oldFormula = (spent / 9) * 30;
        expect(oldFormula).toBeGreaterThan(19_000);
        expect(dailyRate).toBeCloseTo((spent - 4350) / 8, 2);
        expect(projectedTotal).toBeCloseTo(spent + ((spent - 4350) / 8) * 21, 2);
        expect(projectedTotal).toBeGreaterThan(8000);
        expect(projectedTotal - 8000).toBeLessThan(3000);
    });
    it('says nothing before there is enough of the period behind us', () => {
        for (let d = 1; d < budget_projection_1.MIN_DAYS_FOR_BUDGET_PROJECTION; d++) {
            const r = (0, budget_projection_1.projectBudgetSpend)({ spent: 4350, dailyTotals: [4350], daysElapsed: d, totalDays: 30 });
            expect(r.projectedTotal).toBeNull();
            expect(r.dailyRate).toBeNull();
        }
        expect((0, budget_projection_1.projectBudgetSpend)({
            spent: 4350,
            dailyTotals: [4350],
            daysElapsed: budget_projection_1.MIN_DAYS_FOR_BUDGET_PROJECTION,
            totalDays: 30,
        }).projectedTotal).not.toBeNull();
    });
    it('counts days with no spending, rather than averaging spending days only', () => {
        const { dailyRate } = (0, budget_projection_1.projectBudgetSpend)({
            spent: 300,
            dailyTotals: [150, 150],
            daysElapsed: 10,
            totalDays: 30,
        });
        expect(dailyRate).toBeCloseTo(150 / 9, 4);
    });
    it('never projects below what is already spent', () => {
        const { projectedTotal } = (0, budget_projection_1.projectBudgetSpend)({
            spent: 4350,
            dailyTotals: [4350],
            daysElapsed: 9,
            totalDays: 30,
        });
        expect(projectedTotal).toBe(4350);
    });
    it('adds nothing once the period is over', () => {
        const { projectedTotal } = (0, budget_projection_1.projectBudgetSpend)({
            spent: 1000,
            dailyTotals: [500, 500],
            daysElapsed: 30,
            totalDays: 30,
        });
        expect(projectedTotal).toBe(1000);
    });
    it('handles a period with no spending at all', () => {
        const { projectedTotal, dailyRate } = (0, budget_projection_1.projectBudgetSpend)({
            spent: 0,
            dailyTotals: [],
            daysElapsed: 15,
            totalDays: 30,
        });
        expect(dailyRate).toBe(0);
        expect(projectedTotal).toBe(0);
    });
    it('ignores junk in the daily totals rather than poisoning the rate', () => {
        const { dailyRate, projectedTotal } = (0, budget_projection_1.projectBudgetSpend)({
            spent: 300,
            dailyTotals: [100, Number.NaN, 200, -50, 0],
            daysElapsed: 10,
            totalDays: 30,
        });
        expect(Number.isFinite(dailyRate)).toBe(true);
        expect(Number.isFinite(projectedTotal)).toBe(true);
        expect(dailyRate).toBeCloseTo(100 / 9, 4);
    });
    it('is unmoved by which order the days arrive in', () => {
        const a = (0, budget_projection_1.projectBudgetSpend)({ spent: 900, dailyTotals: [700, 100, 100], daysElapsed: 8, totalDays: 30 });
        const b = (0, budget_projection_1.projectBudgetSpend)({ spent: 900, dailyTotals: [100, 700, 100], daysElapsed: 8, totalDays: 30 });
        expect(a).toEqual(b);
    });
});
//# sourceMappingURL=budget-projection.spec.js.map