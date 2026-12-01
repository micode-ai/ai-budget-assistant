"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localMinutes = localMinutes;
exports.isInQuietHours = isInQuietHours;
exports.quietHoursReleaseAt = quietHoursReleaseAt;
exports.isValidMinuteOfDay = isValidMinuteOfDay;
function safeTz(tz) {
    const t = tz || 'UTC';
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: t });
        return t;
    }
    catch {
        return 'UTC';
    }
}
function localMinutes(now, tz) {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: safeTz(tz),
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return (h % 24) * 60 + m;
}
function isInQuietHours(now, tz, start, end) {
    if (start === end)
        return false;
    const cur = localMinutes(now, tz);
    return start < end ? cur >= start && cur < end : cur >= start || cur < end;
}
function quietHoursReleaseAt(now, tz, end) {
    const cur = localMinutes(now, tz);
    let delta = end - cur;
    if (delta <= 0)
        delta += 24 * 60;
    const base = Math.floor(now.getTime() / 60000) * 60000;
    return new Date(base + delta * 60000);
}
function isValidMinuteOfDay(v) {
    return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1439;
}
//# sourceMappingURL=quiet-hours.util.js.map