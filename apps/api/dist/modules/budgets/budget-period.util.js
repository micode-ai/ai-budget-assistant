"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeBudgetPeriod = computeBudgetPeriod;
const financial_month_1 = require("../../common/utils/financial-month");
function startOfWeek(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    d.setHours(0, 0, 0, 0);
    return d;
}
function endOfWeek(date) {
    const d = startOfWeek(date);
    d.setDate(d.getDate() + 6);
    d.setHours(23, 59, 59, 999);
    return d;
}
function computeBudgetPeriod(budget, now = new Date(), anchorDay = null) {
    switch (budget.period) {
        case 'daily': {
            const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
            return { periodStart: start, periodEnd: end };
        }
        case 'weekly':
            return { periodStart: startOfWeek(now), periodEnd: endOfWeek(now) };
        case 'yearly': {
            const start = new Date(now.getFullYear(), 0, 1);
            const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
            return { periodStart: start, periodEnd: end };
        }
        case 'custom':
            return {
                periodStart: budget.startDate,
                periodEnd: budget.endDate ?? now,
            };
        case 'monthly':
        default: {
            const { start, end } = (0, financial_month_1.financialMonth)(now, anchorDay);
            return { periodStart: start, periodEnd: end };
        }
    }
}
//# sourceMappingURL=budget-period.util.js.map