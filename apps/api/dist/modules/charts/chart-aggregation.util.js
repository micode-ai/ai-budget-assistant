"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dayKeyOf = dayKeyOf;
exports.convertRows = convertRows;
exports.bucketByDay = bucketByDay;
exports.totalsByParentCategory = totalsByParentCategory;
exports.totalsByMember = totalsByMember;
exports.topWithOther = topWithOther;
exports.monthlyIncomeExpense = monthlyIncomeExpense;
exports.groupMerchantTotals = groupMerchantTotals;
const category_attribution_1 = require("../../common/utils/category-attribution");
const refund_netting_1 = require("../../common/utils/refund-netting");
const fx_1 = require("../../common/utils/fx");
const round2 = (n) => Math.round(n * 100) / 100;
function dayKeyOf(date) {
    return date.toISOString().slice(0, 10);
}
function convertRows(rows, base, rates) {
    const out = [];
    let fxApproximate = false;
    const convertSplits = (list, rate) => Array.isArray(list)
        ? list.map((s) => ({ ...s, amount: (0, fx_1.applyUnitRate)(Number(s.amount) || 0, rate) }))
        : list;
    for (const row of rows) {
        const rate = (0, fx_1.unitRate)(row.currencyCode, base, rates);
        if (rate === null) {
            fxApproximate = true;
            continue;
        }
        if (row.currencyCode === base) {
            out.push(row);
            continue;
        }
        const next = { ...row, amount: (0, fx_1.applyUnitRate)(row.amount, rate), currencyCode: base };
        if ('categorySplits' in row)
            next.categorySplits = convertSplits(row.categorySplits, rate);
        if ('splits' in row)
            next.splits = convertSplits(row.splits, rate);
        out.push(next);
    }
    return { rows: out, fxApproximate };
}
function bucketByDay(rows, refunds, from, to) {
    const out = new Map();
    const cursor = new Date(`${from}T00:00:00.000Z`);
    const end = new Date(`${to}T00:00:00.000Z`);
    for (; cursor.getTime() <= end.getTime(); cursor.setUTCDate(cursor.getUTCDate() + 1)) {
        out.set(dayKeyOf(cursor), 0);
    }
    for (const r of rows) {
        const k = dayKeyOf(r.date);
        if (out.has(k))
            out.set(k, (out.get(k) ?? 0) + (Number(r.amount) || 0));
    }
    for (const f of refunds) {
        const k = dayKeyOf(f.date);
        if (out.has(k))
            out.set(k, (out.get(k) ?? 0) - (Number(f.amount) || 0));
    }
    for (const [k, v] of out)
        out.set(k, round2(v));
    return out;
}
function totalsByParentCategory(rows, refunds, parentOf) {
    const totals = new Map();
    const isTop = (id) => {
        const p = parentOf(id);
        return p === null || p === id;
    };
    const rollKey = (id) => {
        const p = parentOf(id);
        return p === null || p === id || !isTop(p) ? id : p;
    };
    const add = (categoryId, amount) => {
        const id = categoryId ?? null;
        const key = id === null ? null : rollKey(id);
        totals.set(key, (totals.get(key) ?? 0) + amount);
    };
    for (const r of rows)
        for (const p of (0, category_attribution_1.attributeToCategories)(r))
            add(p.categoryId, p.amount);
    for (const f of refunds)
        for (const p of (0, refund_netting_1.attributeRefund)(f))
            add(p.categoryId, -p.amount);
    const out = new Map();
    for (const [k, v] of totals)
        out.set(k, round2(v));
    return out;
}
function totalsByMember(rows, refunds) {
    const totals = new Map();
    const add = (id, amount) => {
        const key = id ?? null;
        totals.set(key, (totals.get(key) ?? 0) + amount);
    };
    for (const r of rows)
        add(r.userId, Number(r.amount) || 0);
    for (const f of refunds)
        add(f.refundOfExpense?.userId, -(Number(f.amount) || 0));
    const out = new Map();
    for (const [k, v] of totals)
        out.set(k, round2(v));
    return out;
}
function topWithOther(totals, names, otherLabel, max = 6) {
    const sorted = [...totals.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const slices = sorted
        .slice(0, max)
        .map(([id, amount]) => ({ name: names(id), amount }));
    if (sorted.length > max) {
        slices.push({
            name: otherLabel,
            amount: round2(sorted.slice(max).reduce((s, [, v]) => s + v, 0)),
        });
    }
    const total = slices.reduce((s, x) => s + x.amount, 0);
    if (total <= 0)
        return [];
    const raw = slices.map((s) => (s.amount / total) * 100);
    const pct = raw.map(Math.floor);
    let left = 100 - pct.reduce((s, x) => s + x, 0);
    raw
        .map((v, i) => ({ i, rem: v - Math.floor(v) }))
        .sort((a, b) => b.rem - a.rem || a.i - b.i)
        .forEach(({ i }) => {
        if (left > 0) {
            pct[i] += 1;
            left -= 1;
        }
    });
    return slices.map((s, i) => ({ ...s, pct: pct[i] }));
}
function monthlyIncomeExpense(expenses, refunds, incomes, windows) {
    const within = (d, w) => {
        const k = dayKeyOf(d);
        return k >= w.from && k <= w.to;
    };
    return windows.map((w) => {
        const spent = expenses.filter((e) => within(e.date, w)).reduce((s, e) => s + (Number(e.amount) || 0), 0);
        const refunded = refunds.filter((f) => within(f.date, w)).reduce((s, f) => s + (Number(f.amount) || 0), 0);
        const income = incomes.filter((i) => within(i.date, w)).reduce((s, i) => s + (Number(i.amount) || 0), 0);
        return { income: round2(income), expense: round2(spent - refunded) };
    });
}
function groupMerchantTotals(rows) {
    const groups = new Map();
    let noMerchant = 0;
    for (const r of rows) {
        const amount = Number(r.amount) || 0;
        const raw = r.merchant?.trim();
        if (!raw) {
            noMerchant += amount;
            continue;
        }
        const key = raw.toLowerCase();
        const g = groups.get(key) ?? { amount: 0, spellings: new Map() };
        g.amount += amount;
        g.spellings.set(raw, (g.spellings.get(raw) ?? 0) + 1);
        groups.set(key, g);
    }
    const out = [...groups.entries()].map(([key, g]) => {
        let best = '';
        let bestCount = 0;
        for (const [spelling, count] of g.spellings) {
            if (count > bestCount) {
                best = spelling;
                bestCount = count;
            }
        }
        return { key, merchant: best, amount: round2(g.amount) };
    });
    out.sort((a, b) => b.amount - a.amount);
    return { groups: out, noMerchantAmount: round2(noMerchant) };
}
//# sourceMappingURL=chart-aggregation.util.js.map