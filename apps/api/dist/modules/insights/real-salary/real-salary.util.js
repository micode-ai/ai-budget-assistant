"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECEIPT_MAX_ABS_PCT = exports.RECEIPT_MAX_GAP_PP = exports.RECEIPT_MIN_PRODUCTS = void 0;
exports.round1 = round1;
exports.computePersonalInflation = computePersonalInflation;
exports.annualiseHalfYearPct = annualiseHalfYearPct;
exports.realChange = realChange;
exports.RECEIPT_MIN_PRODUCTS = 10;
exports.RECEIPT_MAX_GAP_PP = 10;
exports.RECEIPT_MAX_ABS_PCT = 30;
function round1(x) {
    const r = Math.round(x * 10) / 10;
    return r === 0 ? 0 : r;
}
function computePersonalInflation(i) {
    const hasOfficial = i.officialRates.TOTAL !== undefined && Number.isFinite(i.officialRates.TOTAL);
    const officialFood = Number.isFinite(i.officialRates.CP01) ? i.officialRates.CP01 : i.officialRates.TOTAL;
    const receipt = i.receiptIndexPct;
    const receiptsOk = receipt !== null && Number.isFinite(receipt) && i.receiptProductCount >= exports.RECEIPT_MIN_PRODUCTS &&
        (hasOfficial ? Math.abs(receipt - officialFood) <= exports.RECEIPT_MAX_GAP_PP : Math.abs(receipt) <= exports.RECEIPT_MAX_ABS_PCT);
    const totals = new Map();
    for (const row of i.spend) {
        if (!(row.amount > 0))
            continue;
        totals.set(row.division, (totals.get(row.division) ?? 0) + row.amount);
    }
    const rows = [];
    for (const [division, amount] of totals) {
        if (division === 'CP01' && receiptsOk) {
            rows.push({ division, amount, ratePct: i.receiptIndexPct, source: 'receipts' });
        }
        else if (hasOfficial) {
            const divisionRate = i.officialRates[division];
            const rate = Number.isFinite(divisionRate) ? divisionRate : i.officialRates.TOTAL;
            rows.push({ division, amount, ratePct: rate, source: 'official' });
        }
    }
    if (rows.length === 0)
        return null;
    const sum = rows.reduce((s, r) => s + r.amount, 0);
    const inflation = rows.reduce((s, r) => s + r.amount * r.ratePct, 0) / sum;
    const ordered = [...rows].sort((a, b) => (a.division < b.division ? -1 : a.division > b.division ? 1 : 0));
    const breakdown = ordered.map((r) => ({
        division: r.division,
        weight: Math.round((r.amount / sum) * 1000) / 1000,
        ratePct: round1(r.ratePct),
        source: r.source,
    }));
    const topDrivers = rows
        .filter((r) => r.division !== 'TOTAL' && r.ratePct > 0)
        .sort((a, b) => b.amount * b.ratePct - a.amount * a.ratePct)
        .slice(0, 3)
        .map((r) => r.division);
    return { inflationPct: round1(inflation), breakdown, topDrivers };
}
function annualiseHalfYearPct(pct) {
    return pct === null ? null : ((1 + pct / 100) ** 2 - 1) * 100;
}
function realChange(nominalPct, inflationPct) {
    const n = 1 + nominalPct / 100;
    const p = 1 + inflationPct / 100;
    return {
        realChangePct: round1((n / p - 1) * 100),
        requiredRaisePct: round1((p / n - 1) * 100),
    };
}
//# sourceMappingURL=real-salary.util.js.map