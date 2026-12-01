"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.incomeOccurrences = exports.detectMonthlyIncomeSeries = exports.MIN_OCCURRENCES = exports.MONTHLY_GAP_MAX = exports.MONTHLY_GAP_MIN = exports.recurringOccurrences = exports.subscriptionOccurrences = exports.isoDay = exports.startOfDay = exports.addPeriod = exports.addCycle = void 0;
exports.irregularIncomeRows = irregularIncomeRows;
exports.buildForecastSeries = buildForecastSeries;
exports.paysSubscription = paysSubscription;
var cash_flow_dates_1 = require("../../common/utils/cash-flow-dates");
Object.defineProperty(exports, "addCycle", { enumerable: true, get: function () { return cash_flow_dates_1.addCycle; } });
Object.defineProperty(exports, "addPeriod", { enumerable: true, get: function () { return cash_flow_dates_1.addPeriod; } });
Object.defineProperty(exports, "startOfDay", { enumerable: true, get: function () { return cash_flow_dates_1.startOfDay; } });
Object.defineProperty(exports, "isoDay", { enumerable: true, get: function () { return cash_flow_dates_1.isoDay; } });
Object.defineProperty(exports, "subscriptionOccurrences", { enumerable: true, get: function () { return cash_flow_dates_1.subscriptionOccurrences; } });
Object.defineProperty(exports, "recurringOccurrences", { enumerable: true, get: function () { return cash_flow_dates_1.recurringOccurrences; } });
Object.defineProperty(exports, "MONTHLY_GAP_MIN", { enumerable: true, get: function () { return cash_flow_dates_1.MONTHLY_GAP_MIN; } });
Object.defineProperty(exports, "MONTHLY_GAP_MAX", { enumerable: true, get: function () { return cash_flow_dates_1.MONTHLY_GAP_MAX; } });
Object.defineProperty(exports, "MIN_OCCURRENCES", { enumerable: true, get: function () { return cash_flow_dates_1.MIN_OCCURRENCES; } });
Object.defineProperty(exports, "detectMonthlyIncomeSeries", { enumerable: true, get: function () { return cash_flow_dates_1.detectMonthlyIncomeSeries; } });
Object.defineProperty(exports, "incomeOccurrences", { enumerable: true, get: function () { return cash_flow_dates_1.incomeOccurrences; } });
const cash_flow_dates_2 = require("../../common/utils/cash-flow-dates");
function irregularIncomeRows(incomes, series) {
    const key = (description, amount, currency) => `${(description || '').trim().toLowerCase()}|${Math.round(amount / 10) * 10}|${currency}`;
    const regular = new Set(series.map((s) => key(s.label, s.amount, s.currencyCode)));
    return incomes.filter((i) => !regular.has(key(i.description, Number(i.amount), i.currencyCode)));
}
const r2 = (n) => Math.round(n * 100) / 100;
function buildForecastSeries(today, horizonDays, startBalance, events, typicalDailySpend) {
    const byDay = new Map();
    for (const e of events) {
        const key = (0, cash_flow_dates_2.isoDay)(e.date);
        byDay.set(key, (byDay.get(key) ?? 0) + e.amount);
    }
    const days = [];
    let balance = startBalance;
    for (let i = 0; i <= horizonDays; i++) {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
        const key = (0, cash_flow_dates_2.isoDay)(d);
        const scheduled = byDay.get(key) ?? 0;
        balance += scheduled - (i === 0 ? 0 : typicalDailySpend);
        days.push({ date: key, balance: r2(balance), scheduled: r2(scheduled) });
    }
    let lowest = days[0];
    for (const d of days)
        if (d.balance < lowest.balance)
            lowest = d;
    return {
        days,
        lowest: { date: lowest.date, balance: lowest.balance },
        endBalance: days[days.length - 1].balance,
    };
}
function paysSubscription(e, subs) {
    const norm = (s) => (s ?? '').trim().toLowerCase();
    const names = [norm(e.description), norm(e.merchant)].filter(Boolean);
    const amount = Number(e.amount);
    return subs.some((s) => {
        if (names.includes(norm(s.name)))
            return true;
        const subAmount = Number(s.amount);
        return (!!s.categoryId &&
            s.categoryId === e.categoryId &&
            s.currencyCode === e.currencyCode &&
            subAmount > 0 &&
            Math.abs(amount - subAmount) <= subAmount * 0.01);
    });
}
//# sourceMappingURL=cash-flow-forecast.util.js.map