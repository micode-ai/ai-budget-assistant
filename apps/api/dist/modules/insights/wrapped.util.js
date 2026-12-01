"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECEIPT_SOURCES = exports.CATEGORY_MIX_LIMIT = exports.MIN_TRACKED_ROWS = void 0;
exports.round2 = round2;
exports.rankCategories = rankCategories;
exports.assembleWrapped = assembleWrapped;
exports.MIN_TRACKED_ROWS = 5;
exports.CATEGORY_MIX_LIMIT = 6;
exports.RECEIPT_SOURCES = ['ocr', 'notification'];
function round2(n) {
    return Math.round(n * 100) / 100;
}
function rankCategories(rows, convert) {
    const catMap = new Map();
    for (const e of rows) {
        const id = e.categoryId || 'uncategorized';
        const cur = catMap.get(id) || {
            categoryId: e.categoryId ?? null,
            name: e.categoryName || 'Uncategorized',
            color: e.categoryColor ?? null,
            amount: 0,
        };
        cur.amount += convert(e.amount, e.currencyCode);
        catMap.set(id, cur);
    }
    const categoriesSorted = [...catMap.values()]
        .map((c) => ({ ...c, amount: round2(c.amount) }))
        .filter((c) => c.amount > 0)
        .sort((a, b) => b.amount - a.amount);
    const catTotal = categoriesSorted.reduce((sum, c) => sum + c.amount, 0);
    const pct = (amt) => (catTotal > 0 ? Math.round((amt / catTotal) * 1000) / 10 : 0);
    return { categoriesSorted, pct };
}
function assembleWrapped(inputs) {
    const { year, baseCurrency, generatedAt, expenses, incomes, rates } = inputs;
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
    const yearExpenses = expenses.filter((e) => e.year === year);
    const yearIncomes = incomes.filter((i) => i.year === year);
    const trackedRows = yearExpenses.length + yearIncomes.length;
    const empty = () => ({
        year,
        baseCurrency,
        generatedAt,
        hasEnoughData: false,
        fxApproximate: false,
        cards: [],
    });
    if (trackedRows < exports.MIN_TRACKED_ROWS)
        return empty();
    const totalExpenses = round2(yearExpenses.reduce((s, e) => s + convert(e.amount, e.currencyCode), 0));
    const totalIncome = round2(yearIncomes.reduce((s, i) => s + convert(i.amount, i.currencyCode), 0));
    const merchantMap = new Map();
    for (const e of yearExpenses) {
        const m = (e.merchant || '').trim();
        if (!m)
            continue;
        const cur = merchantMap.get(m) || { visits: 0, spent: 0 };
        cur.visits += 1;
        cur.spent += convert(e.amount, e.currencyCode);
        merchantMap.set(m, cur);
    }
    const topMerchant = [...merchantMap.entries()].sort((a, b) => b[1].visits - a[1].visits || b[1].spent - a[1].spent)[0];
    const monthTotals = new Array(12).fill(0);
    for (const e of yearExpenses)
        monthTotals[e.month] += convert(e.amount, e.currencyCode);
    let biggestMonthIdx = 0;
    for (let i = 1; i < 12; i++) {
        if (monthTotals[i] > monthTotals[biggestMonthIdx])
            biggestMonthIdx = i;
    }
    const hasMonthSpend = monthTotals[biggestMonthIdx] > 0;
    const { categoriesSorted, pct } = rankCategories(yearExpenses, convert);
    const receiptsScanned = yearExpenses.filter((e) => exports.RECEIPT_SOURCES.includes(e.source)).length;
    const prevExpenses = expenses.filter((e) => e.year === year - 1);
    const prevIncomes = incomes.filter((i) => i.year === year - 1);
    const prevHasData = prevExpenses.length + prevIncomes.length > 0;
    const netSavings = round2(totalIncome - totalExpenses);
    const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 1000) / 10 : null;
    let savedVsLastYear = null;
    if (prevHasData) {
        const prevExp = prevExpenses.reduce((s, e) => s + convert(e.amount, e.currencyCode), 0);
        const prevInc = prevIncomes.reduce((s, i) => s + convert(i.amount, i.currencyCode), 0);
        savedVsLastYear = round2(netSavings - (prevInc - prevExp));
    }
    const cards = [];
    cards.push({ type: 'intro', year, baseCurrency });
    cards.push({
        type: 'total_tracked',
        totalExpenses,
        totalIncome,
        transactionCount: trackedRows,
        baseCurrency,
        fxApproximate,
    });
    if (topMerchant) {
        cards.push({
            type: 'top_merchant',
            name: topMerchant[0],
            visits: topMerchant[1].visits,
            totalSpent: round2(topMerchant[1].spent),
            baseCurrency,
            fxApproximate,
        });
    }
    if (hasMonthSpend) {
        cards.push({
            type: 'biggest_month',
            month: `${year}-${String(biggestMonthIdx + 1).padStart(2, '0')}`,
            monthIndex: biggestMonthIdx,
            amount: round2(monthTotals[biggestMonthIdx]),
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
            categories: categoriesSorted.slice(0, exports.CATEGORY_MIX_LIMIT).map((c) => ({
                categoryId: c.categoryId,
                name: c.name,
                amount: c.amount,
                percentage: pct(c.amount),
                color: c.color,
            })),
            baseCurrency,
        });
    }
    if (receiptsScanned > 0) {
        cards.push({ type: 'receipts_scanned', count: receiptsScanned });
    }
    cards.push({
        type: 'savings',
        netSavings,
        savingsRate,
        savedVsLastYear,
        baseCurrency,
        fxApproximate,
    });
    if (inputs.inflationPct != null) {
        cards.push({ type: 'personal_inflation', indexPct: inputs.inflationPct });
    }
    if (inputs.streakLongest > 0) {
        cards.push({
            type: 'streak',
            longestStreak: inputs.streakLongest,
            currentStreak: inputs.streakCurrent,
        });
    }
    cards.push({ type: 'outro', year });
    return {
        year,
        baseCurrency,
        generatedAt,
        hasEnoughData: true,
        fxApproximate,
        cards,
    };
}
//# sourceMappingURL=wrapped.util.js.map