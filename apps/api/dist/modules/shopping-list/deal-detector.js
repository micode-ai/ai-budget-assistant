"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.detectDeals = detectDeals;
const DAY_MS = 86_400_000;
const DROP = 0.15;
const RECENT_DAYS = 14;
const BASELINE_DAYS = 90;
const MIN_POINTS = 3;
function round2(n) {
    return Math.round(n * 100) / 100;
}
function majorityCurrency(rows) {
    const counts = new Map();
    for (const r of rows)
        counts.set(r.currency, (counts.get(r.currency) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}
function detectDeals(rows, now = new Date()) {
    const baselineStart = new Date(now.getTime() - BASELINE_DAYS * DAY_MS);
    const recentStart = new Date(now.getTime() - RECENT_DAYS * DAY_MS);
    const byProduct = new Map();
    for (const row of rows) {
        if (row.date < baselineStart)
            continue;
        const arr = byProduct.get(row.resolvedName) ?? [];
        arr.push(row);
        byProduct.set(row.resolvedName, arr);
    }
    const deals = [];
    for (const [name, prs] of byProduct.entries()) {
        const currency = majorityCurrency(prs);
        const pts = prs.filter((p) => p.currency === currency);
        if (pts.length < MIN_POINTS)
            continue;
        const avg = pts.reduce((s, p) => s + p.unitPrice, 0) / pts.length;
        if (avg <= 0)
            continue;
        const latestByStore = new Map();
        for (const p of pts) {
            if (p.date < recentStart)
                continue;
            const cur = latestByStore.get(p.merchant);
            if (!cur || p.date > cur.date)
                latestByStore.set(p.merchant, { price: p.unitPrice, date: p.date });
        }
        for (const [merchant, l] of latestByStore.entries()) {
            if (l.price <= avg * (1 - DROP)) {
                deals.push({
                    canonicalName: name,
                    merchant,
                    price: round2(l.price),
                    avgPrice: round2(avg),
                    dropPct: Math.round((1 - l.price / avg) * 100),
                    currency,
                });
            }
        }
    }
    return deals.sort((a, b) => b.dropPct - a.dropPct);
}
//# sourceMappingURL=deal-detector.js.map