"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PIN_AGREEMENT_RADIUS_M = void 0;
exports.distanceMeters = distanceMeters;
exports.resolveStorePin = resolveStorePin;
exports.PIN_AGREEMENT_RADIUS_M = 150;
const EARTH_RADIUS_M = 6_371_000;
function distanceMeters(aLat, aLng, bLat, bLng) {
    const rad = (d) => (d * Math.PI) / 180;
    const dLat = rad(bLat - aLat);
    const dLng = rad(bLng - aLng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}
function medianOf(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;
    if (n === 0)
        return 0;
    const mid = Math.floor(n / 2);
    return n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}
function resolveStorePin(candidates, k, radiusM = exports.PIN_AGREEMENT_RADIUS_M) {
    const valid = candidates.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng) && !(c.lat === 0 && c.lng === 0));
    let best = [];
    let bestKey = '';
    for (const centre of valid) {
        const group = valid.filter((c) => distanceMeters(centre.lat, centre.lng, c.lat, c.lng) <= radiusM);
        const distinct = new Set(group.map((g) => g.contributorKey)).size;
        const bestDistinct = new Set(best.map((g) => g.contributorKey)).size;
        const key = `${centre.lat.toFixed(7)}|${centre.lng.toFixed(7)}`;
        if (distinct > bestDistinct || (distinct === bestDistinct && distinct > 0 && key < bestKey)) {
            best = group;
            bestKey = key;
        }
    }
    const agreeing = new Set(best.map((g) => g.contributorKey)).size;
    if (agreeing < Math.max(k, 1))
        return null;
    return {
        lat: Math.round(medianOf(best.map((b) => b.lat)) * 1e7) / 1e7,
        lng: Math.round(medianOf(best.map((b) => b.lng)) * 1e7) / 1e7,
        agreeing,
    };
}
//# sourceMappingURL=community-store-pin.js.map