"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MIN_DAYS_FOR_BUDGET_PROJECTION = void 0;
exports.projectBudgetSpend = projectBudgetSpend;
exports.MIN_DAYS_FOR_BUDGET_PROJECTION = 5;
function projectBudgetSpend({ spent, dailyTotals, daysElapsed, totalDays, }) {
    const elapsed = Math.max(0, Math.floor(daysElapsed));
    if (elapsed < exports.MIN_DAYS_FOR_BUDGET_PROJECTION) {
        return { projectedTotal: null, dailyRate: null };
    }
    const days = dailyTotals.filter((n) => Number.isFinite(n) && n > 0).slice(0, elapsed);
    const padded = [...days, ...Array(Math.max(0, elapsed - days.length)).fill(0)];
    const largest = padded.reduce((max, n) => (n > max ? n : max), 0);
    const withoutLargest = padded.length > 1 ? sum(padded) - largest : sum(padded);
    const rateDays = padded.length > 1 ? padded.length - 1 : 1;
    const dailyRate = rateDays > 0 ? withoutLargest / rateDays : 0;
    const daysRemaining = Math.max(0, Math.floor(totalDays) - elapsed);
    return {
        projectedTotal: spent + dailyRate * daysRemaining,
        dailyRate,
    };
}
function sum(values) {
    return values.reduce((total, n) => total + n, 0);
}
//# sourceMappingURL=budget-projection.js.map