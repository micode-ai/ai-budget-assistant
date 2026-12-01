"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRatesSafe = getRatesSafe;
exports.convertAmount = convertAmount;
exports.unitRate = unitRate;
exports.applyUnitRate = applyUnitRate;
async function getRatesSafe(provider, base) {
    try {
        const { rates } = await provider.getRates(base);
        return rates || null;
    }
    catch {
        return null;
    }
}
function convertAmount(amount, from, base, rates) {
    if (from === base)
        return amount;
    if (!rates)
        return null;
    const r = rates[from];
    if (!r || r <= 0)
        return null;
    return Math.round((amount / r) * 100) / 100;
}
function unitRate(from, base, rates) {
    if (from === base)
        return 1;
    if (!rates)
        return null;
    const r = rates[from];
    if (!r || r <= 0 || !Number.isFinite(r))
        return null;
    return Math.round((1 / r) * 1e8) / 1e8;
}
function applyUnitRate(amount, rate) {
    return Math.round(amount * rate * 100) / 100;
}
//# sourceMappingURL=fx.js.map