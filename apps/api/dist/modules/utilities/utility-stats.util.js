"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRICE_NUDGE_THRESHOLD_PCT = void 0;
exports.computeUtilityStats = computeUtilityStats;
exports.PRICE_NUDGE_THRESHOLD_PCT = 10;
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
const monthKey = (d) => d.toISOString().slice(0, 7);
const shiftYear = (m) => `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`;
const pct = (now, before) => now === null || before === null || before <= 0 ? null : round(((now - before) / before) * 100, 1);
function computeUtilityStats(entries) {
    const byKind = new Map();
    for (const e of entries) {
        if (!(e.consumption > 0))
            continue;
        byKind.set(e.kind, [...(byKind.get(e.kind) ?? []), e]);
    }
    const result = [];
    for (const [kind, list] of byKind) {
        const buckets = new Map();
        for (const e of list) {
            const b = buckets.get(monthKey(e.date)) ?? { consumption: 0, priced: 0, cost: 0 };
            b.consumption += e.consumption;
            if (e.cost !== null) {
                b.priced += e.consumption;
                b.cost += e.cost;
            }
            buckets.set(monthKey(e.date), b);
        }
        const months = [...buckets.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([month, b]) => ({
            month,
            consumption: round(b.consumption, 3),
            cost: round(b.cost, 2),
            unitPrice: b.priced > 0 ? round(b.cost / b.priced, 4) : null,
        }));
        const latest = months[months.length - 1];
        let yearOverYear = null;
        if (months.length >= 12) {
            const prev = months.find((m) => m.month === shiftYear(latest.month));
            if (prev) {
                yearOverYear = {
                    month: latest.month,
                    previousMonth: prev.month,
                    unitPriceChangePct: pct(latest.unitPrice, prev.unitPrice),
                    consumptionChangePct: pct(latest.consumption, prev.consumption),
                };
            }
        }
        let priceNudge = null;
        const before = months
            .slice(0, -1)
            .slice(-3)
            .map((m) => m.unitPrice)
            .filter((p) => p !== null);
        if (latest.unitPrice !== null && before.length >= 2) {
            const baseline = before.reduce((s, p) => s + p, 0) / before.length;
            const risePct = pct(latest.unitPrice, baseline);
            if (risePct !== null && risePct > exports.PRICE_NUDGE_THRESHOLD_PCT) {
                priceNudge = { month: latest.month, unitPrice: latest.unitPrice, baseline: round(baseline, 4), risePct };
            }
        }
        result.push({ kind, unit: list[list.length - 1].unit, months, yearOverYear, priceNudge });
    }
    return result.sort((a, b) => a.kind.localeCompare(b.kind));
}
//# sourceMappingURL=utility-stats.util.js.map