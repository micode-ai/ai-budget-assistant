"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RESEND_GUARD_MS = void 0;
exports.localParts = localParts;
exports.isoWeekKey = isoWeekKey;
exports.isDue = isDue;
exports.RESEND_GUARD_MS = 6 * 24 * 60 * 60 * 1000;
const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
function safeZone(timeZone) {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone }).format(0);
        return timeZone;
    }
    catch {
        return 'UTC';
    }
}
function localParts(now, timeZone) {
    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: safeZone(timeZone), weekday: 'short', hour: 'numeric', hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit',
    });
    const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
    return {
        weekday: WEEKDAYS[parts.weekday],
        hour: Number(parts.hour) % 24,
        date: `${parts.year}-${parts.month}-${parts.day}`,
    };
}
function isoWeekKey(now, timeZone) {
    const [y, m, d] = localParts(now, timeZone).date.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    const dayNum = (date.getUTCDay() + 6) % 7;
    date.setUTCDate(date.getUTCDate() - dayNum + 3);
    const isoYear = date.getUTCFullYear();
    const firstThursday = new Date(Date.UTC(isoYear, 0, 4));
    const week = 1 + Math.round(((date.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
    return `${isoYear}-W${String(week).padStart(2, '0')}`;
}
function isDue(input) {
    if (input.lastSentAt && input.now.getTime() - input.lastSentAt.getTime() < exports.RESEND_GUARD_MS)
        return false;
    const p = localParts(input.now, input.timeZone);
    return p.weekday === input.day && p.hour === input.hour;
}
//# sourceMappingURL=digest-schedule.util.js.map