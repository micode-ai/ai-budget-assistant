"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.r2 = void 0;
exports.withNet = withNet;
exports.monthKey = monthKey;
exports.monthEnds = monthEnds;
exports.debtRemainingAt = debtRemainingAt;
exports.quantityAt = quantityAt;
exports.closeOnOrBefore = closeOnOrBefore;
exports.convertViaEur = convertViaEur;
const r2 = (n) => Math.round(n * 100) / 100;
exports.r2 = r2;
function withNet(p) {
    return {
        cash: (0, exports.r2)(p.cash),
        investments: (0, exports.r2)(p.investments),
        owedToMe: (0, exports.r2)(p.owedToMe),
        debts: (0, exports.r2)(p.debts),
        net: (0, exports.r2)(p.cash + p.investments + p.owedToMe - p.debts),
    };
}
function monthKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function monthEnds(now, count = 12) {
    const out = [];
    for (let i = count - 1; i >= 0; i--) {
        if (i === 0) {
            out.push({ month: monthKey(now), at: now, current: true });
        }
        else {
            const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
            out.push({ month: monthKey(end), at: end, current: false });
        }
    }
    return out;
}
function debtRemainingAt(debts, repayments, at) {
    const repaid = new Map();
    for (const r of repayments) {
        if (r.date <= at)
            repaid.set(r.debtId, (repaid.get(r.debtId) ?? 0) + r.amount);
    }
    const out = new Map();
    for (const d of debts) {
        if (d.date > at)
            continue;
        const left = Math.max(0, d.amount - (repaid.get(d.id) ?? 0));
        if (left > 0)
            out.set(d.currencyCode, (out.get(d.currencyCode) ?? 0) + left);
    }
    return out;
}
function quantityAt(holding, trades, at) {
    if (trades.length === 0)
        return holding.createdAt <= at ? holding.quantity : 0;
    let q = 0;
    for (const t of trades) {
        if (t.date > at)
            continue;
        q += t.type === 'sell' ? -t.quantity : t.quantity;
    }
    return Math.max(0, q);
}
function closeOnOrBefore(prices, at) {
    let found = null;
    for (const p of prices) {
        if (p.date > at)
            break;
        found = p.close;
    }
    return found;
}
function convertViaEur(amount, from, to, eurRates) {
    if (from === to)
        return amount;
    const f = from === 'EUR' ? 1 : eurRates[from];
    const t = to === 'EUR' ? 1 : eurRates[to];
    if (!f || !t)
        return null;
    return (amount / f) * t;
}
//# sourceMappingURL=net-worth.util.js.map