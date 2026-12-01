"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHIELD_DEFAULTS = void 0;
exports.forecastProductTrend = forecastProductTrend;
exports.estimateCadenceDays = estimateCadenceDays;
exports.isStockpileable = isStockpileable;
exports.recommendStockUp = recommendStockUp;
exports.assembleShield = assembleShield;
const WEEK_MS = 7 * 86_400_000;
function forecastProductTrend(points, now, opts = {}) {
    const lookbackWeeks = opts.lookbackWeeks ?? 12;
    const minSpanDays = opts.minSpanDays ?? 14;
    const flat = opts.flatThresholdPct ?? 1;
    const pts = points
        .map((p) => ({ t: new Date(p.date).getTime(), price: p.price }))
        .filter((p) => Number.isFinite(p.t) && p.price > 0)
        .sort((a, b) => a.t - b.t);
    const nowMs = now.getTime();
    const lookbackCut = nowMs - lookbackWeeks * WEEK_MS;
    const win = pts.filter((p) => p.t >= lookbackCut);
    if (win.length < 2)
        return { monthlyChangePct: 0, direction: 'flat', weeksObserved: 0, hasSignal: false };
    const spanMs = win[win.length - 1].t - win[0].t;
    const weeksObserved = Math.round((spanMs / WEEK_MS) * 10) / 10;
    const spanDays = spanMs / 86_400_000;
    if (spanDays < minSpanDays) {
        return { monthlyChangePct: 0, direction: 'flat', weeksObserved, hasSignal: false };
    }
    const x = win.map((p) => (p.t - win[0].t) / 86_400_000);
    const y = win.map((p) => p.price);
    const n = win.length;
    const xbar = x.reduce((s, v) => s + v, 0) / n;
    const ybar = y.reduce((s, v) => s + v, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
        num += (x[i] - xbar) * (y[i] - ybar);
        den += (x[i] - xbar) ** 2;
    }
    const slopePerDay = den > 0 ? num / den : 0;
    const monthlyChange = slopePerDay * 30.44;
    const pct = ybar > 0 ? (monthlyChange / ybar) * 100 : 0;
    const rounded = Math.round(pct * 10) / 10;
    const direction = rounded > flat ? 'rising' : rounded < -flat ? 'falling' : 'flat';
    return { monthlyChangePct: rounded, direction, weeksObserved, hasSignal: true };
}
function median(xs) {
    const s = [...xs].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function estimateCadenceDays(purchaseDates) {
    if (purchaseDates.length < 3)
        return null;
    const sorted = [...purchaseDates].sort((a, b) => a.getTime() - b.getTime());
    const gaps = [];
    for (let i = 1; i < sorted.length; i++) {
        gaps.push((sorted[i].getTime() - sorted[i - 1].getTime()) / 86_400_000);
    }
    const med = median(gaps);
    return med > 0 ? Math.round(med * 10) / 10 : null;
}
function isStockpileable(cadenceDays, opts = {}) {
    const minCadence = opts.minCadenceDays ?? 14;
    const maxWeeks = opts.maxStockWeeks ?? 8;
    if (cadenceDays == null)
        return { ok: false, maxStockWeeks: 0, reason: 'unknown_cadence' };
    if (cadenceDays < minCadence)
        return { ok: false, maxStockWeeks: 0, reason: 'perishable_short_cadence' };
    return { ok: true, maxStockWeeks: maxWeeks, reason: 'ok' };
}
function recommendStockUp(input) {
    const { cadenceDays, monthlyChangePct, horizonWeeks, currentBestPrice, maxStockWeeks, maxUnits } = input;
    const consumptionPerWeek = 7 / cadenceDays;
    const weeks = Math.min(horizonWeeks, maxStockWeeks);
    const quantity = Math.min(Math.max(Math.ceil(consumptionPerWeek * weeks), 1), maxUnits);
    const horizonMonths = horizonWeeks / 4.345;
    const projectedPrice = Math.round(currentBestPrice * (1 + (monthlyChangePct / 100) * horizonMonths) * 100) / 100;
    const projectedSaving = Math.round(((projectedPrice - currentBestPrice) / 2) * quantity * 100) / 100;
    return { quantity, projectedPrice, projectedSaving };
}
exports.SHIELD_DEFAULTS = {
    minMonthlyRisePct: 5,
    minCadenceDays: 14,
    maxStockWeeks: 8,
    maxUnits: 12,
    minPoints: 3,
    horizonWeeks: 4,
    forecastLookbackWeeks: 12,
    minSpanDays: 14,
};
function convertToBase(amount, from, base, rates) {
    if (from === base)
        return amount;
    if (!rates)
        return null;
    const r = rates[from];
    return r && r > 0 ? amount / r : null;
}
function assembleShield(products, baseCurrency, rates, now, opts = exports.SHIELD_DEFAULTS) {
    const items = [];
    let fxApproximate = false;
    let productsEvaluated = 0;
    let weightedSum = 0;
    let totalWeight = 0;
    for (const p of products) {
        if (p.points.length < opts.minPoints)
            continue;
        const priceBase = convertToBase(p.currentBestPrice, p.currency, baseCurrency, rates);
        if (priceBase == null) {
            fxApproximate = true;
            continue;
        }
        if (p.currency !== baseCurrency)
            fxApproximate = true;
        productsEvaluated++;
        const forecast = forecastProductTrend(p.points, now, {
            lookbackWeeks: opts.forecastLookbackWeeks,
            minSpanDays: opts.minSpanDays,
            flatThresholdPct: 1,
        });
        if (forecast.hasSignal) {
            weightedSum += priceBase * forecast.monthlyChangePct;
            totalWeight += priceBase;
        }
        if (forecast.monthlyChangePct < opts.minMonthlyRisePct)
            continue;
        const cadence = estimateCadenceDays(p.purchaseDates);
        const stock = isStockpileable(cadence, {
            minCadenceDays: opts.minCadenceDays,
            maxStockWeeks: opts.maxStockWeeks,
        });
        if (!stock.ok || cadence == null)
            continue;
        const rec = recommendStockUp({
            cadenceDays: cadence,
            monthlyChangePct: forecast.monthlyChangePct,
            horizonWeeks: opts.horizonWeeks,
            currentBestPrice: priceBase,
            maxStockWeeks: stock.maxStockWeeks,
            maxUnits: opts.maxUnits,
        });
        if (rec.projectedSaving <= 0)
            continue;
        items.push({
            canonicalName: p.canonicalName,
            monthlyChangePct: forecast.monthlyChangePct,
            currentPrice: Math.round(priceBase * 100) / 100,
            projectedPrice: rec.projectedPrice,
            quantity: rec.quantity,
            projectedSaving: rec.projectedSaving,
            store: p.store,
            currencyOriginal: p.currency,
        });
    }
    items.sort((a, b) => b.projectedSaving - a.projectedSaving);
    const totalProjectedSaving = Math.round(items.reduce((s, i) => s + i.projectedSaving, 0) * 100) / 100;
    const basketMonthlyForecastPct = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : null;
    return {
        items,
        basketMonthlyForecastPct,
        totalProjectedSaving,
        hasEnoughData: productsEvaluated > 0,
        fxApproximate,
    };
}
//# sourceMappingURL=inflation-shield.util.js.map