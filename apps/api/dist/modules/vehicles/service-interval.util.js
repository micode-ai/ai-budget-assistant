"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MIN_RATE_SPAN_DAYS = exports.RATE_WINDOW_DAYS = void 0;
exports.serviceTargetKm = serviceTargetKm;
exports.kmPerDay = kmPerDay;
exports.serviceForecast = serviceForecast;
exports.RATE_WINDOW_DAYS = 60;
exports.MIN_RATE_SPAN_DAYS = 7;
const DAY_MS = 86_400_000;
function serviceTargetKm(i) {
    if (i.intervalKm != null && i.intervalKm > 0 && i.lastServiceKm != null)
        return i.lastServiceKm + i.intervalKm;
    return i.legacyTargetKm;
}
function kmPerDay(readings, today) {
    const since = today.getTime() - exports.RATE_WINDOW_DAYS * DAY_MS;
    const recent = readings
        .filter((r) => r.date.getTime() >= since)
        .sort((a, b) => a.date.getTime() - b.date.getTime());
    if (recent.length < 2)
        return null;
    const span = (recent[recent.length - 1].date.getTime() - recent[0].date.getTime()) / DAY_MS;
    const km = Math.max(...recent.map((r) => r.odometerKm)) - Math.min(...recent.map((r) => r.odometerKm));
    if (span < exports.MIN_RATE_SPAN_DAYS || km <= 0)
        return null;
    return km / span;
}
function serviceForecast(input) {
    const targetKm = serviceTargetKm(input);
    if (targetKm == null || input.readings.length === 0)
        return null;
    const latest = input.readings.reduce((a, b) => (b.odometerKm > a.odometerKm ? b : a));
    const rate = kmPerDay(input.readings, input.today);
    const sinceLatest = Math.max(0, (input.today.getTime() - latest.date.getTime()) / DAY_MS);
    const estimatedKm = Math.round(latest.odometerKm + (rate ?? 0) * sinceLatest);
    const remainingKm = targetKm - estimatedKm;
    return {
        targetKm,
        latestKm: latest.odometerKm,
        estimatedKm,
        remainingKm,
        daysLeft: rate != null && remainingKm > 0 ? Math.ceil(remainingKm / rate) : null,
        kmPerDay: rate != null ? Math.round(rate * 10) / 10 : null,
    };
}
//# sourceMappingURL=service-interval.util.js.map