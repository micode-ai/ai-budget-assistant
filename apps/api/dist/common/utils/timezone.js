"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calendarPartsInTimezone = calendarPartsInTimezone;
exports.formatInTimezone = formatInTimezone;
exports.yearMonthIdInTimezone = yearMonthIdInTimezone;
function safeTimeZone(timezone) {
    const tz = timezone || 'UTC';
    try {
        new Intl.DateTimeFormat('en-CA', { timeZone: tz });
        return tz;
    }
    catch {
        return 'UTC';
    }
}
function calendarPartsInTimezone(date, timezone) {
    const iso = new Intl.DateTimeFormat('en-CA', {
        timeZone: safeTimeZone(timezone),
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(date);
    const [year, month, day] = iso.split('-').map(Number);
    return { year, month, day };
}
function formatInTimezone(date, timezone, locale, options) {
    return new Intl.DateTimeFormat(locale, {
        ...options,
        timeZone: safeTimeZone(timezone),
    }).format(date);
}
function yearMonthIdInTimezone(date, timezone) {
    const { year, month } = calendarPartsInTimezone(date, timezone);
    return `${year}-${String(month).padStart(2, '0')}`;
}
//# sourceMappingURL=timezone.js.map