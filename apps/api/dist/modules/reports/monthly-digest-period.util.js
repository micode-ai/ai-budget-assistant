"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.digestPeriodsEndingYesterday = digestPeriodsEndingYesterday;
const financial_month_1 = require("../../common/utils/financial-month");
const dayOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
function digestPeriodsEndingYesterday(now, anchorDay) {
    const today = dayOf(now);
    const { start: currentStart } = (0, financial_month_1.financialMonth)(now, anchorDay);
    if (currentStart.getTime() !== today.getTime())
        return null;
    const prev = (0, financial_month_1.financialMonth)((0, financial_month_1.shiftFinancialMonth)(currentStart, -1, anchorDay), anchorDay);
    const prevPrev = (0, financial_month_1.financialMonth)((0, financial_month_1.shiftFinancialMonth)(currentStart, -2, anchorDay), anchorDay);
    const monthName = prev.start.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
    const dayMonth = (d) => d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
    const label = anchorDay ? `${monthName} (${dayMonth(prev.start)} – ${dayMonth(prev.end)})` : monthName;
    return {
        start: prev.start,
        end: dayOf(prev.end),
        prevStart: prevPrev.start,
        prevEnd: dayOf(prevPrev.end),
        label,
    };
}
//# sourceMappingURL=monthly-digest-period.util.js.map