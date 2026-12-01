"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MIN_OCCURRENCES = exports.MONTHLY_GAP_MAX = exports.MONTHLY_GAP_MIN = void 0;
exports.addCycle = addCycle;
exports.addPeriod = addPeriod;
exports.startOfDay = startOfDay;
exports.isoDay = isoDay;
exports.subscriptionOccurrences = subscriptionOccurrences;
exports.recurringOccurrences = recurringOccurrences;
exports.detectMonthlyIncomeSeries = detectMonthlyIncomeSeries;
exports.incomeOccurrences = incomeOccurrences;
const DAY_MS = 24 * 60 * 60 * 1000;
function addCycle(date, cycle) {
    const next = new Date(date);
    switch (cycle) {
        case 'weekly':
            next.setDate(next.getDate() + 7);
            break;
        case 'monthly':
            next.setMonth(next.getMonth() + 1);
            break;
        case 'quarterly':
            next.setMonth(next.getMonth() + 3);
            break;
        case 'yearly':
            next.setFullYear(next.getFullYear() + 1);
            break;
    }
    return next;
}
function addPeriod(date, period) {
    const next = new Date(date);
    if (period === 'weekly')
        next.setDate(next.getDate() + 7);
    else if (period === 'monthly')
        next.setMonth(next.getMonth() + 1);
    else if (period === 'yearly')
        next.setFullYear(next.getFullYear() + 1);
    return next;
}
function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function isoDay(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function subscriptionOccurrences(nextRenewalDate, cycle, today, until) {
    let current = new Date(nextRenewalDate);
    while (current < today)
        current = addCycle(current, cycle);
    const out = [];
    while (current <= until) {
        out.push(current);
        current = addCycle(current, cycle);
    }
    return out;
}
function recurringOccurrences(latestDate, period, today, until) {
    let current = addPeriod(new Date(latestDate), period);
    while (current <= today)
        current = addPeriod(current, period);
    const out = [];
    while (current <= until) {
        out.push(current);
        current = addPeriod(current, period);
    }
    return out;
}
exports.MONTHLY_GAP_MIN = 25;
exports.MONTHLY_GAP_MAX = 35;
exports.MIN_OCCURRENCES = 2;
function detectMonthlyIncomeSeries(incomes) {
    const groups = new Map();
    for (const inc of incomes) {
        const amt = Number(inc.amount);
        const bucket = Math.round(amt / 10) * 10;
        const label = (inc.description || '').trim().toLowerCase();
        const key = `${label}|${bucket}|${inc.currencyCode}`;
        if (!groups.has(key))
            groups.set(key, { label: (inc.description || '').trim(), dates: [], amount: amt, currencyCode: inc.currencyCode });
        groups.get(key).dates.push(new Date(inc.date));
    }
    const series = [];
    for (const g of groups.values()) {
        if (g.dates.length < exports.MIN_OCCURRENCES)
            continue;
        let monthly = true;
        for (let i = 1; i < g.dates.length; i++) {
            const gap = (g.dates[i].getTime() - g.dates[i - 1].getTime()) / DAY_MS;
            if (gap < exports.MONTHLY_GAP_MIN || gap > exports.MONTHLY_GAP_MAX) {
                monthly = false;
                break;
            }
        }
        if (!monthly)
            continue;
        const last = g.dates[g.dates.length - 1];
        series.push({
            label: g.label,
            amount: g.amount,
            currencyCode: g.currencyCode,
            lastDate: last,
            avgGapMs: (last.getTime() - g.dates[0].getTime()) / (g.dates.length - 1),
        });
    }
    return series;
}
function incomeOccurrences(series, today, until) {
    const out = [];
    let current = new Date(series.lastDate.getTime() + series.avgGapMs);
    while (current < today)
        current = new Date(current.getTime() + series.avgGapMs);
    while (current <= until) {
        out.push(current);
        current = new Date(current.getTime() + series.avgGapMs);
    }
    return out;
}
//# sourceMappingURL=cash-flow-dates.js.map