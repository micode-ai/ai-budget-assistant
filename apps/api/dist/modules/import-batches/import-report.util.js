"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BUDGET_SUGGESTION_LIMIT = exports.REPORT_DUPLICATE_LIMIT = exports.REPORT_MERCHANT_LIMIT = exports.REPORT_CATEGORY_LIMIT = exports.MIN_REPORT_EXPENSES = void 0;
exports.niceBudget = niceBudget;
exports.seriesCycle = seriesCycle;
exports.buildImportReport = buildImportReport;
const anomaly_helpers_util_1 = require("../anomaly/anomaly-helpers.util");
const wrapped_util_1 = require("../insights/wrapped.util");
exports.MIN_REPORT_EXPENSES = 10;
exports.REPORT_CATEGORY_LIMIT = 6;
exports.REPORT_MERCHANT_LIMIT = 5;
exports.REPORT_DUPLICATE_LIMIT = 5;
exports.BUDGET_SUGGESTION_LIMIT = 5;
const AVG_MONTH_DAYS = 30.4;
function displayPayee(e) {
    return e.merchant?.trim() || e.description?.trim() || '';
}
function dateKey(d) {
    return d.toISOString().slice(0, 10);
}
function niceBudget(amount) {
    if (amount <= 0)
        return 0;
    const step = amount < 100 ? 10 : amount < 1000 ? 50 : 100;
    return Math.ceil(amount / step) * step;
}
function seriesCycle(dates) {
    if (dates.length < 2)
        return null;
    const gaps = [];
    for (let i = 1; i < dates.length; i++)
        gaps.push((dates[i].getTime() - dates[i - 1].getTime()) / anomaly_helpers_util_1.DAY_MS);
    if (gaps.every((g) => g >= 25 && g <= 35))
        return 'monthly';
    if (dates.length >= 3 && gaps.every((g) => g >= 6 && g <= 8))
        return 'weekly';
    return null;
}
function buildImportReport(inputs) {
    const { batchId, baseCurrency, rates } = inputs;
    let fxApproximate = false;
    const convert = (amount, from) => {
        const cur = from || baseCurrency;
        if (cur === baseCurrency)
            return amount;
        fxApproximate = true;
        const r = rates ? rates[cur] : undefined;
        if (!r || r <= 0)
            return 0;
        return amount / r;
    };
    const expenses = [...inputs.expenses].sort((a, b) => a.date.getTime() - b.date.getTime());
    const base = {
        batchId,
        baseCurrency,
        fxApproximate: false,
        hasEnoughData: false,
        periodStart: null,
        periodEnd: null,
        monthsCovered: 0,
        expenseCount: expenses.length,
        totalSpent: 0,
        totalIncome: 0,
        monthlyAverageSpend: 0,
        categories: [],
        topMerchants: [],
        subscriptions: [],
        duplicates: [],
        budgetSuggestions: [],
    };
    if (expenses.length < exports.MIN_REPORT_EXPENSES)
        return base;
    const first = expenses[0].date;
    const last = expenses[expenses.length - 1].date;
    const spanDays = (last.getTime() - first.getTime()) / anomaly_helpers_util_1.DAY_MS + 1;
    const monthsCovered = Math.max(1, Math.round(spanDays / AVG_MONTH_DAYS));
    const totalSpent = (0, wrapped_util_1.round2)(expenses.reduce((s, e) => s + convert(e.amount, e.currencyCode), 0));
    const totalIncome = (0, wrapped_util_1.round2)(inputs.incomes.reduce((s, i) => s + convert(i.amount, i.currencyCode), 0));
    const { categoriesSorted, pct } = (0, wrapped_util_1.rankCategories)(expenses, convert);
    const merchantMap = new Map();
    for (const e of expenses) {
        const payee = (0, anomaly_helpers_util_1.expensePayee)(e);
        if (!payee)
            continue;
        const key = (0, anomaly_helpers_util_1.normalizeMerchant)(payee);
        const cur = merchantMap.get(key) || { name: displayPayee(e), visits: 0, amount: 0 };
        cur.visits += 1;
        cur.amount += convert(e.amount, e.currencyCode);
        merchantMap.set(key, cur);
    }
    const topMerchants = [...merchantMap.values()]
        .map((m) => ({ ...m, amount: (0, wrapped_util_1.round2)(m.amount) }))
        .filter((m) => m.amount > 0)
        .sort((a, b) => b.amount - a.amount)
        .slice(0, exports.REPORT_MERCHANT_LIMIT);
    const series = new Map();
    for (const e of expenses) {
        const payee = (0, anomaly_helpers_util_1.expensePayee)(e);
        if (!payee)
            continue;
        const key = `${(0, anomaly_helpers_util_1.normalizeMerchant)(payee)}|${e.amount}|${e.currencyCode}`;
        const list = series.get(key) || [];
        list.push(e);
        series.set(key, list);
    }
    const subscriptions = [];
    for (const rows of series.values()) {
        if (inputs.trackedSubscriptionNames.has((0, anomaly_helpers_util_1.normalizeMerchant)((0, anomaly_helpers_util_1.expensePayee)(rows[0]))))
            continue;
        const cycle = seriesCycle(rows.map((r) => r.date));
        if (!cycle)
            continue;
        const lastRow = rows[rows.length - 1];
        const next = new Date(lastRow.date);
        if (cycle === 'monthly')
            next.setUTCMonth(next.getUTCMonth() + 1);
        else
            next.setUTCDate(next.getUTCDate() + 7);
        subscriptions.push({
            name: displayPayee(lastRow),
            amount: lastRow.amount,
            currencyCode: lastRow.currencyCode,
            billingCycle: cycle,
            charges: rows.length,
            lastDate: dateKey(lastRow.date),
            nextRenewalDate: dateKey(next),
            categoryId: lastRow.categoryId,
        });
    }
    subscriptions.sort((a, b) => b.amount - a.amount);
    const duplicates = [];
    const used = new Set();
    for (let i = 0; i < expenses.length && duplicates.length < exports.REPORT_DUPLICATE_LIMIT; i++) {
        const a = expenses[i];
        const payee = (0, anomaly_helpers_util_1.expensePayee)(a);
        if (!payee || used.has(a.id))
            continue;
        for (let j = i + 1; j < expenses.length; j++) {
            const b = expenses[j];
            if (b.date.getTime() - a.date.getTime() > anomaly_helpers_util_1.DAY_MS)
                break;
            if (used.has(b.id) || b.amount !== a.amount || b.currencyCode !== a.currencyCode)
                continue;
            if ((0, anomaly_helpers_util_1.normalizeMerchant)((0, anomaly_helpers_util_1.expensePayee)(b)) !== (0, anomaly_helpers_util_1.normalizeMerchant)(payee))
                continue;
            used.add(a.id);
            used.add(b.id);
            duplicates.push({ payee: displayPayee(a), amount: a.amount, currencyCode: a.currencyCode, date: dateKey(a.date), expenseIds: [a.id, b.id] });
            break;
        }
    }
    const budgetSuggestions = categoriesSorted
        .filter((c) => !!c.categoryId && !inputs.budgetedCategoryIds.has(c.categoryId))
        .slice(0, exports.BUDGET_SUGGESTION_LIMIT)
        .map((c) => ({ categoryId: c.categoryId, name: c.name, monthlyAmount: niceBudget(c.amount / monthsCovered) }))
        .filter((s) => s.monthlyAmount > 0);
    return {
        ...base,
        fxApproximate,
        hasEnoughData: true,
        periodStart: dateKey(first),
        periodEnd: dateKey(last),
        monthsCovered,
        totalSpent,
        totalIncome,
        monthlyAverageSpend: (0, wrapped_util_1.round2)(totalSpent / monthsCovered),
        categories: categoriesSorted.slice(0, exports.REPORT_CATEGORY_LIMIT).map((c) => ({
            categoryId: c.categoryId,
            name: c.name,
            color: c.color,
            amount: c.amount,
            percentage: pct(c.amount),
        })),
        topMerchants,
        subscriptions,
        duplicates,
        budgetSuggestions,
    };
}
//# sourceMappingURL=import-report.util.js.map