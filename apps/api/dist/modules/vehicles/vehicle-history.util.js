"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COST_KINDS = exports.HISTORY_PERIODS = void 0;
exports.windowStart = windowStart;
exports.computeVehicleHistory = computeVehicleHistory;
const fuel_stats_util_1 = require("./fuel-stats.util");
exports.HISTORY_PERIODS = [3, 6, 12, 24, 0];
exports.COST_KINDS = ['fuel', 'service', 'insurance', 'parking', 'tax', 'other'];
const r2 = (n) => Math.round(n * 100) / 100;
const monthKey = (d) => d.toISOString().slice(0, 7);
function windowStart(now, months) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
}
function emptyKinds() {
    return Object.fromEntries(exports.COST_KINDS.map((k) => [k, 0]));
}
function computeVehicleHistory(fuel, costs, months, now = new Date()) {
    const all = [...fuel.map((f) => f.date), ...costs.map((c) => c.date)];
    let from;
    if (months > 0)
        from = windowStart(now, months);
    else if (all.length > 0) {
        const first = new Date(Math.min(...all.map((d) => d.getTime())));
        from = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1));
    }
    else
        from = null;
    const inWindow = (d) => from !== null && d.getTime() >= from.getTime();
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
    const add = (date, kind, amountBase) => {
        if (amountBase === null)
            return;
        byKind[kind] = (byKind[kind] ?? 0) + amountBase;
        total += amountBase;
        const m = byMonth.get(monthKey(date));
        if (m) {
            m.byKind[kind] = (m.byKind[kind] ?? 0) + amountBase;
            m.total += amountBase;
        }
    };
    const windowFuel = fuel.filter((f) => inWindow(f.date));
    for (const f of windowFuel) {
        add(f.date, 'fuel', f.amountBase);
        items.push({
            expenseId: f.expenseId,
            clientId: f.clientId,
            date: f.date.toISOString().slice(0, 10),
            kind: 'fuel',
            amount: f.amount,
            currencyCode: f.currencyCode,
            amountBase: f.amountBase,
            merchant: f.merchant,
            description: f.description,
            liters: f.liters,
            odometerKm: f.odometerKm,
            isFullTank: f.isFullTank,
        });
    }
    for (const c of costs.filter((x) => inWindow(x.date))) {
        add(c.date, c.kind, c.amountBase);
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
    const stats = (0, fuel_stats_util_1.computeFuelStats)(fuel.map((f) => ({
        date: f.date,
        odometerKm: f.odometerKm,
        liters: f.liters,
        amount: f.amountBase ?? 0,
        isFullTank: f.isFullTank,
    })));
    const fromDay = from ? from.toISOString().slice(0, 10) : null;
    const segments = stats.series.filter((s) => fromDay !== null && s.date >= fromDay);
    const segKm = segments.reduce((s, p) => s + (p.km ?? 0), 0);
    const segLiters = segments.reduce((s, p) => s + (p.liters ?? 0), 0);
    const odo = windowFuel.map((f) => f.odometerKm);
    const km = odo.length >= 2 ? Math.max(...odo) - Math.min(...odo) : 0;
    return {
        months,
        from: fromDay,
        total: r2(total),
        perMonth: monthly.length > 0 ? r2(total / monthly.length) : 0,
        byKind: Object.fromEntries(Object.entries(byKind).map(([k, v]) => [k, r2(v)])),
        km,
        costPerKm: km > 0 ? Math.round((total / km) * 1000) / 1000 : null,
        consumptionLPer100Km: segKm > 0 ? r2((segLiters / segKm) * 100) : null,
        monthly: monthly.map((m) => ({
            month: m.month,
            total: r2(m.total),
            byKind: Object.fromEntries(Object.entries(m.byKind).map(([k, v]) => [k, r2(v)])),
        })),
        consumption: segments.map(({ date, lPer100Km, costPer100Km }) => ({ date, lPer100Km, costPer100Km })),
        items,
    };
}
//# sourceMappingURL=vehicle-history.util.js.map