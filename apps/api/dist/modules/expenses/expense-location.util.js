"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildLocationColumns = buildLocationColumns;
function buildLocationColumns(location) {
    if (location === undefined) {
        return { locationLat: undefined, locationLng: undefined, locationName: undefined };
    }
    if (location === null) {
        return { locationLat: null, locationLng: null, locationName: null };
    }
    return { locationLat: location.lat, locationLng: location.lng, locationName: location.name ?? null };
}
//# sourceMappingURL=expense-location.util.js.map