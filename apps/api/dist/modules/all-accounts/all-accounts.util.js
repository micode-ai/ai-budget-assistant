"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mergedCategory = mergedCategory;
exports.monthsBetween = monthsBetween;
exports.previousPeriod = previousPeriod;
exports.aggregateLedger = aggregateLedger;
const category_catalog_1 = require("../../common/utils/category-catalog");
const category_key_util_1 = require("../../common/utils/category-key.util");
function mergedCategory(cat, opts, fallbackType = 'expense') {
    const other = (t) => ({ key: `${t}:__other`, name: '', systemKey: null });
    if (!cat)
        return other(fallbackType);
    const c = cat.parent ?? cat;
    if (!c.nameCustomized && c.systemKey) {
        const name = (0, category_catalog_1.catalogName)(c.systemKey, c.type, opts.language) ?? c.name;
        return { key: `${c.type}:${(0, category_key_util_1.normalizeCategoryName)(name)}`, name, systemKey: c.systemKey };
    }
    if (!opts.namesReadable)
        return other(c.type);
    const norm = (0, category_key_util_1.normalizeCategoryName)(c.name);
    if (!norm)
        return other(c.type);
    return { key: `${c.type}:${norm}`, name: c.name.trim(), systemKey: c.systemKey };
}
const DAY = 86400000;
const toMs = (d) => {
    const [y, m, day] = d.split('-').map(Number);
    return Date.UTC(y, m - 1, day);
};
const fmt = (ms) => new Date(ms).toISOString().slice(0, 10);
function monthsBetween(start, end) {
    let y = Number(start.slice(0, 4));
    let m = Number(start.slice(5, 7));
    const ey = Number(end.slice(0, 4));
    const em = Number(end.slice(5, 7));
    const out = [];
    while (y < ey || (y === ey && m <= em)) {
        out.push(`${y}-${String(m).padStart(2, '0')}`);
        m += 1;
        if (m > 12) {
            m = 1;
            y += 1;
        }
    }
    return out;
}
function previousPeriod(start, end) {
    const s = toMs(start);
    const days = Math.round((toMs(end) - s) / DAY) + 1;
    return { start: fmt(s - days * DAY), end: fmt(s - DAY) };
}
const r2 = (n) => Math.round(n * 100) / 100;
function aggregateLedger(rows, accountIds, start, end) {
    const perAccount = {};
    for (const id of accountIds)
        perAccount[id] = { spent: 0, income: 0, net: 0 };
    const monthMap = new Map();
    for (const m of monthsBetween(start, end)) {
        const pa = {};
        for (const id of accountIds)
            pa[id] = { spent: 0, income: 0 };
        monthMap.set(m, { month: m, perAccount: pa });
    }
    const cats = {
        expense: new Map(),
        income: new Map(),
    };
    let spent = 0;
    let income = 0;
    let fxApproximate = false;
    for (const r of rows) {
        if (r.note !== null)
            continue;
        if (r.amountBase === null) {
            fxApproximate = true;
            continue;
        }
        const acc = perAccount[r.accountId];
        if (!acc)
            continue;
        const v = r.amountBase;
        const field = r.kind === 'expense' ? 'spent' : 'income';
        acc[field] += v;
        if (field === 'spent')
            spent += v;
        else
            income += v;
        const mo = monthMap.get(r.date.slice(0, 7));
        if (mo)
            mo.perAccount[r.accountId][field] += v;
        const map = cats[r.kind];
        let row = map.get(r.category.key);
        if (!row) {
            row = { key: r.category.key, name: r.category.name, systemKey: r.category.systemKey, total: 0, perAccount: {} };
            map.set(r.category.key, row);
        }
        row.total += v;
        row.perAccount[r.accountId] = (row.perAccount[r.accountId] ?? 0) + v;
    }
    for (const a of Object.values(perAccount)) {
        a.spent = r2(a.spent);
        a.income = r2(a.income);
        a.net = r2(a.income - a.spent);
    }
    const months = [...monthMap.values()];
    for (const m of months) {
        for (const a of Object.values(m.perAccount)) {
            a.spent = r2(a.spent);
            a.income = r2(a.income);
        }
    }
    const finish = (map) => [...map.values()]
        .map((c) => ({
        ...c,
        total: r2(c.total),
        perAccount: Object.fromEntries(Object.entries(c.perAccount).map(([k, v]) => [k, r2(v)])),
    }))
        .sort((a, b) => b.total - a.total);
    return {
        totals: { spent: r2(spent), income: r2(income), net: r2(income - spent) },
        perAccount,
        months,
        expenseCategories: finish(cats.expense),
        incomeCategories: finish(cats.income),
        fxApproximate,
    };
}
//# sourceMappingURL=all-accounts.util.js.map