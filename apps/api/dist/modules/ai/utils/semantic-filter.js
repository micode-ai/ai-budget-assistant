"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSearchUnits = buildSearchUnits;
exports.buildCandidateLines = buildCandidateLines;
exports.parseMatchedIndices = parseMatchedIndices;
exports.deterministicMatchIndices = deterministicMatchIndices;
exports.selectByIndices = selectByIndices;
exports.computeTotalsByCurrency = computeTotalsByCurrency;
exports.computeCategoryTotals = computeCategoryTotals;
function buildSearchUnits(expenses, convert) {
    const units = [];
    for (const e of expenses) {
        const items = (e.items ?? []).filter((it) => it != null);
        if (items.length > 0) {
            for (const it of items) {
                const c = convert(Number(it.totalPrice) || 0, e.currencyCode);
                units.push({
                    id: it.id,
                    expenseId: e.id,
                    isItem: true,
                    description: (it.canonicalName && it.canonicalName.trim()) || it.description || null,
                    merchant: e.merchant ?? null,
                    category: e.category ?? null,
                    amount: c.amount,
                    currencyCode: c.currencyCode,
                    date: e.date,
                });
            }
        }
        else {
            const c = convert(Number(e.amount) || 0, e.currencyCode);
            units.push({
                id: e.id,
                expenseId: e.id,
                isItem: false,
                description: e.description ?? null,
                merchant: e.merchant ?? null,
                category: e.category ?? null,
                amount: c.amount,
                currencyCode: c.currencyCode,
                date: e.date,
            });
        }
    }
    return units;
}
function buildCandidateLines(expenses) {
    return expenses
        .map((e, i) => {
        const desc = (e.description ?? '').trim() || '(no description)';
        const parts = [`${i + 1}. ${desc}`];
        if (e.merchant && e.merchant.trim())
            parts.push(`[${e.merchant.trim()}]`);
        if (e.category && e.category.trim())
            parts.push(`(${e.category.trim()})`);
        return parts.join(' ');
    })
        .join('\n');
}
function parseMatchedIndices(raw, count) {
    const valid = new Set();
    if (!raw || count <= 0)
        return valid;
    const add = (n) => {
        const idx = typeof n === 'number' ? n : parseInt(String(n), 10);
        if (Number.isInteger(idx) && idx >= 1 && idx <= count)
            valid.add(idx);
    };
    let parsedFromJson = false;
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            parsed.forEach(add);
            parsedFromJson = true;
        }
        else if (parsed && typeof parsed === 'object') {
            const arr = (Array.isArray(parsed.indices) && parsed.indices) ||
                (Array.isArray(parsed.ids) && parsed.ids) ||
                (Array.isArray(parsed.matches) && parsed.matches) ||
                null;
            if (arr) {
                arr.forEach(add);
                parsedFromJson = true;
            }
        }
    }
    catch {
    }
    if (!parsedFromJson && valid.size === 0) {
        const nums = raw.match(/\d+/g);
        if (nums)
            nums.forEach(add);
    }
    return valid;
}
function deterministicMatchIndices(expenses, keyword) {
    const matched = new Set();
    const needle = keyword.trim().toLocaleLowerCase();
    if (!needle)
        return matched;
    expenses.forEach((e, i) => {
        const haystack = [e.description, e.merchant, e.category]
            .filter(Boolean)
            .join(' ')
            .toLocaleLowerCase();
        if (haystack.includes(needle))
            matched.add(i + 1);
    });
    return matched;
}
function selectByIndices(expenses, indices) {
    return expenses.filter((_, i) => indices.has(i + 1));
}
function computeTotalsByCurrency(expenses) {
    const totals = {};
    for (const e of expenses) {
        const cur = e.currencyCode || 'USD';
        totals[cur] = Math.round(((totals[cur] || 0) + e.amount) * 100) / 100;
    }
    return totals;
}
function computeCategoryTotals(expenses) {
    const breakdown = {};
    for (const e of expenses) {
        const cur = e.currencyCode || 'USD';
        const key = `${e.category || 'Uncategorized'}|${cur}`;
        if (!breakdown[key])
            breakdown[key] = { amount: 0, count: 0, currency: cur };
        breakdown[key].amount += e.amount;
        breakdown[key].count += 1;
    }
    return Object.entries(breakdown)
        .map(([key, val]) => ({
        category: key.split('|')[0],
        amount: Math.round(val.amount * 100) / 100,
        count: val.count,
        currencyCode: val.currency,
    }))
        .sort((a, b) => b.amount - a.amount);
}
//# sourceMappingURL=semantic-filter.js.map