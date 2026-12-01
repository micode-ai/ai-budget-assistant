"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ODOMETER_NUDGE_KM = exports.REMINDER_DAYS = exports.RENEWAL_KINDS = void 0;
exports.daysUntil = daysUntil;
exports.dueRenewals = dueRenewals;
exports.odometerNudgeDue = odometerNudgeDue;
exports.rollForwardYear = rollForwardYear;
exports.RENEWAL_KINDS = ['insurance', 'inspection', 'service'];
exports.REMINDER_DAYS = [14, 2];
exports.ODOMETER_NUDGE_KM = 500;
const DAY_MS = 86_400_000;
function utcDay(d) {
    return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / DAY_MS);
}
function daysUntil(date, today) {
    return utcDay(date) - utcDay(today);
}
function dueRenewals(v, today) {
    const dates = {
        insurance: v.nextInsuranceDate,
        inspection: v.nextInspectionDate,
        service: v.nextServiceDate,
    };
    const out = [];
    for (const kind of exports.RENEWAL_KINDS) {
        const d = dates[kind];
        if (!d)
            continue;
        const days = daysUntil(d, today);
        if (exports.REMINDER_DAYS.includes(days))
            out.push({ kind, days });
    }
    return out;
}
function odometerNudgeDue(target, latestKm, nudgedFor) {
    if (target == null || latestKm == null || nudgedFor === target)
        return false;
    return target - latestKm <= exports.ODOMETER_NUDGE_KM;
}
function rollForwardYear(date) {
    const y = date.getUTCFullYear() + 1;
    const m = date.getUTCMonth();
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(date.getUTCDate(), last)));
}
//# sourceMappingURL=vehicle-renewal.util.js.map