"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FUEL_MIN_LITRES = exports.FUEL_MAX_LITRES = exports.FUEL_TOLERANCE_ABS = exports.FUEL_TOLERANCE_PCT = void 0;
exports.extractReceiptFuel = extractReceiptFuel;
exports.FUEL_TOLERANCE_PCT = 2;
exports.FUEL_TOLERANCE_ABS = 0.05;
exports.FUEL_MAX_LITRES = 300;
exports.FUEL_MIN_LITRES = 1;
const FUEL_TYPES = ['petrol', 'diesel', 'lpg', 'other'];
function positive(n) {
    return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
}
function extractReceiptFuel(raw, items) {
    if (!raw || typeof raw !== 'object')
        return null;
    const r = raw;
    const litres = positive(r.litres);
    const pricePerLitre = positive(r.pricePerLitre);
    if (litres === null || pricePerLitre === null)
        return null;
    if (litres < exports.FUEL_MIN_LITRES || litres > exports.FUEL_MAX_LITRES)
        return null;
    const expected = litres * pricePerLitre;
    const agrees = items.some((item) => {
        const value = Math.abs(item.totalPrice);
        if (!(value > 0))
            return false;
        return Math.abs(expected - value) <= Math.max(exports.FUEL_TOLERANCE_ABS, (value * exports.FUEL_TOLERANCE_PCT) / 100);
    });
    if (!agrees)
        return null;
    const fuelType = FUEL_TYPES.includes(r.fuelType) ? r.fuelType : 'other';
    return {
        litres: Math.round(litres * 1000) / 1000,
        pricePerLitre: Math.round(pricePerLitre * 1000) / 1000,
        fuelType,
    };
}
//# sourceMappingURL=receipt-fuel.js.map