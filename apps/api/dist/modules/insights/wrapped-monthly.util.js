"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MIN_HABIT_VISITS = void 0;
exports.assembleMonthlyWrapped = assembleMonthlyWrapped;
const wrapped_util_1 = require("./wrapped.util");
exports.MIN_HABIT_VISITS = 2;
function assembleMonthlyWrapped(inputs) {
    const { year, month, baseCurrency, generatedAt, rates } = inputs;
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
    const expenses = inputs.expenses.filter((e) => e.inMonth);
    const incomes = inputs.incomes.filter((i) => i.inMonth);
    const prevExpenses = inputs.expenses.filter((e) => !e.inMonth);
    const trackedRows = expenses.length + incomes.length;
    if (trackedRows < wrapped_util_1.MIN_TRACKED_ROWS) {
        return { year, month, baseCurrency, generatedAt, hasEnoughData: false, fxApproximate: false, cards: [] };
    }
    const totalExpenses = (0, wrapped_util_1.round2)(expenses.reduce((s, e) => s + convert(e.amount, e.currencyCode), 0));
    const totalIncome = (0, wrapped_util_1.round2)(incomes.reduce((s, i) => s + convert(i.amount, i.currencyCode), 0));
    const prevTotal = (0, wrapped_util_1.round2)(prevExpenses.reduce((s, e) => s + convert(e.amount, e.currencyCode), 0));
    const { categoriesSorted, pct } = (0, wrapped_util_1.rankCategories)(expenses, convert);
    let biggest = null;
    for (const e of expenses) {
        const amount = convert(e.amount, e.currencyCode);
        if (amount > 0 && (!biggest || amount > biggest.amount))
            biggest = { row: e, amount };
    }
    const weekdayTotals = new Array(7).fill(0);
    for (const e of expenses)
        weekdayTotals[e.weekday] += convert(e.amount, e.currencyCode);
    let busiest = 0;
    for (let d = 1; d < 7; d++)
        if (weekdayTotals[d] > weekdayTotals[busiest])
            busiest = d;
    const merchantMap = new Map();
    for (const e of expenses) {
        const m = (e.merchant || '').trim();
        if (!m)
            continue;
        const cur = merchantMap.get(m) || { visits: 0, spent: 0 };
        cur.visits += 1;
        cur.spent += convert(e.amount, e.currencyCode);
        merchantMap.set(m, cur);
    }
    const topMerchant = [...merchantMap.entries()].sort((a, b) => b[1].visits - a[1].visits || b[1].spent - a[1].spent)[0];
    const receiptsScanned = expenses.filter((e) => wrapped_util_1.RECEIPT_SOURCES.includes(e.source)).length;
    const netSavings = (0, wrapped_util_1.round2)(totalIncome - totalExpenses);
    const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 1000) / 10 : null;
    const cards = [];
    cards.push({ type: 'intro', year, month, baseCurrency });
    cards.push({ type: 'total_tracked', totalExpenses, totalIncome, transactionCount: trackedRows, baseCurrency, fxApproximate });
    if (prevTotal > 0 && totalExpenses > 0) {
        cards.push({
            type: 'vs_last_month',
            totalExpenses,
            prevTotalExpenses: prevTotal,
            changePct: Math.round(((totalExpenses - prevTotal) / prevTotal) * 1000) / 10,
            baseCurrency,
            fxApproximate,
        });
    }
    if (categoriesSorted.length > 0) {
        const top = categoriesSorted[0];
        cards.push({
            type: 'top_category',
            categoryId: top.categoryId,
            name: top.name,
            amount: top.amount,
            percentage: pct(top.amount),
            color: top.color,
            baseCurrency,
        });
    }
    if (categoriesSorted.length >= 2) {
        cards.push({
            type: 'category_mix',
            categories: categoriesSorted.slice(0, wrapped_util_1.CATEGORY_MIX_LIMIT).map((c) => ({
                categoryId: c.categoryId,
                name: c.name,
                amount: c.amount,
                percentage: pct(c.amount),
                color: c.color,
            })),
            baseCurrency,
        });
    }
    if (biggest) {
        cards.push({
            type: 'biggest_purchase',
            amount: (0, wrapped_util_1.round2)(biggest.amount),
            merchant: biggest.row.merchant?.trim() || null,
            categoryName: biggest.row.categoryName,
            date: biggest.row.date,
            baseCurrency,
            fxApproximate,
        });
    }
    if (weekdayTotals[busiest] > 0) {
        cards.push({ type: 'busiest_weekday', weekday: busiest, amount: (0, wrapped_util_1.round2)(weekdayTotals[busiest]), baseCurrency, fxApproximate });
    }
    if (topMerchant && topMerchant[1].visits >= exports.MIN_HABIT_VISITS) {
        cards.push({
            type: 'top_merchant',
            name: topMerchant[0],
            visits: topMerchant[1].visits,
            totalSpent: (0, wrapped_util_1.round2)(topMerchant[1].spent),
            baseCurrency,
            fxApproximate,
        });
    }
    if (receiptsScanned > 0)
        cards.push({ type: 'receipts_scanned', count: receiptsScanned });
    if (totalIncome > 0) {
        cards.push({ type: 'savings', netSavings, savingsRate, savedVsLastYear: null, baseCurrency, fxApproximate });
    }
    if (inputs.streakLongest > 0) {
        cards.push({ type: 'streak', longestStreak: inputs.streakLongest, currentStreak: inputs.streakCurrent });
    }
    cards.push({ type: 'outro', year, month });
    return { year, month, baseCurrency, generatedAt, hasEnoughData: true, fxApproximate, cards };
}
//# sourceMappingURL=wrapped-monthly.util.js.map