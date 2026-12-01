"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PET_SPECIES = exports.PET_COST_KINDS = exports.PET_HISTORY_PERIODS = void 0;
exports.petWindowStart = petWindowStart;
exports.computePetHistory = computePetHistory;
exports.PET_HISTORY_PERIODS = [3, 6, 12, 24, 0];
exports.PET_COST_KINDS = ['food', 'vet', 'grooming', 'supplies', 'insurance', 'other'];
exports.PET_SPECIES = ['dog', 'cat', 'other'];
const r2 = (n) => Math.round(n * 100) / 100;
const monthKey = (d) => d.toISOString().slice(0, 7);
const emptyKinds = () => Object.fromEntries(exports.PET_COST_KINDS.map((k) => [k, 0]));
function petWindowStart(now, months) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
}
function computePetHistory(costs, months, now = new Date()) {
    let from;
    if (months > 0)
        from = petWindowStart(now, months);
    else if (costs.length > 0) {
        const first = new Date(Math.min(...costs.map((c) => c.date.getTime())));
        from = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1));
    }
    else
        from = null;
    const monthly = [];
    if (from) {
        const end = monthKey(now);
        const cursor = new Date(from.getTime());
        while (monthKey(cursor) <= end) {
            monthly.push({ month: monthKey(cursor), total: 0, byKind: emptyKinds() });
            cursor.setUTCMonth(cursor.getUTCMonth() + 1);
        }
    }
    const byMonth = new Map(monthly.map((m) => [m.month, m]));
    const byKind = emptyKinds();
    let total = 0;
    const items = [];
    for (const c of costs) {
        if (from === null || c.date.getTime() < from.getTime())
            continue;
        if (c.amountBase !== null) {
            byKind[c.kind] = (byKind[c.kind] ?? 0) + c.amountBase;
            total += c.amountBase;
            const m = byMonth.get(monthKey(c.date));
            if (m) {
                m.byKind[c.kind] = (m.byKind[c.kind] ?? 0) + c.amountBase;
                m.total += c.amountBase;
            }
        }
        items.push({
            expenseId: c.expenseId,
            clientId: c.clientId,
            date: c.date.toISOString().slice(0, 10),
            kind: c.kind,
            amount: c.amount,
            currencyCode: c.currencyCode,
            amountBase: c.amountBase,
            merchant: c.merchant,
            description: c.description,
        });
    }
    items.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r2(v)]));
    return {
        months,
        from: from ? from.toISOString().slice(0, 10) : null,
        total: r2(total),
        perMonth: monthly.length > 0 ? r2(total / monthly.length) : 0,
        byKind: round(byKind),
        monthly: monthly.map((m) => ({ month: m.month, total: r2(m.total), byKind: round(m.byKind) })),
        items,
    };
}
//# sourceMappingURL=pet-history.util.js.map