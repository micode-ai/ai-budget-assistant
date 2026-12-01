"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dayMs = dayMs;
exports.keyOfMs = keyOfMs;
exports.addDays = addDays;
exports.daysBetween = daysBetween;
exports.todayKey = todayKey;
exports.mondayOf = mondayOf;
exports.monthWindowFor = monthWindowFor;
exports.resolveWindow = resolveWindow;
const timezone_1 = require("../../common/utils/timezone");
const financial_month_1 = require("../../common/utils/financial-month");
const DAY_MS = 86_400_000;
function dayMs(key) {
    return Date.parse(`${key}T00:00:00.000Z`);
}
function keyOfMs(ms) {
    return new Date(ms).toISOString().slice(0, 10);
}
function addDays(key, n) {
    return keyOfMs(dayMs(key) + n * DAY_MS);
}
function daysBetween(from, to) {
    return Math.round((dayMs(to) - dayMs(from)) / DAY_MS);
}
const localKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function todayKey(now, timezone) {
    const { year, month, day } = (0, timezone_1.calendarPartsInTimezone)(now, timezone);
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
function mondayOf(key) {
    const dow = new Date(dayMs(key)).getUTCDay();
    return addDays(key, -((dow + 6) % 7));
}
function monthWindow(ref, delta, anchorDay) {
    const [y, m, d] = ref.split('-').map(Number);
    const local = new Date(y, m - 1, d, 12, 0, 0, 0);
    const shifted = delta === 0 ? local : (0, financial_month_1.shiftFinancialMonth)(local, delta, anchorDay);
    const w = (0, financial_month_1.financialMonth)(shifted, anchorDay);
    return { from: localKey(w.start), to: localKey(w.end) };
}
function monthWindowFor(now, timezone, anchorDay, delta) {
    return monthWindow(todayKey(now, timezone), delta, anchorDay);
}
function resolveWindow(req, now, timezone, anchorDay) {
    const today = todayKey(now, timezone);
    let from;
    let to;
    let prev = null;
    switch (req.period) {
        case 'this_week':
            from = mondayOf(today);
            to = addDays(from, 6);
            break;
        case 'last_month': {
            ({ from, to } = monthWindow(today, -1, anchorDay));
            prev = monthWindow(today, -2, anchorDay);
            break;
        }
        case 'last_3_months': {
            from = monthWindow(today, -2, anchorDay).from;
            to = monthWindow(today, 0, anchorDay).to;
            break;
        }
        case 'custom': {
            const ok = (s) => !!s && /^\d{4}-\d{2}-\d{2}/.test(s);
            if (ok(req.startDate) && ok(req.endDate)) {
                from = req.startDate.slice(0, 10);
                to = req.endDate.slice(0, 10);
                if (to < from)
                    [from, to] = [to, from];
                break;
            }
            ({ from, to } = monthWindow(today, 0, anchorDay));
            prev = monthWindow(today, -1, anchorDay);
            break;
        }
        case 'this_month':
        default: {
            ({ from, to } = monthWindow(today, 0, anchorDay));
            prev = monthWindow(today, -1, anchorDay);
        }
    }
    const len = daysBetween(from, to) + 1;
    if (!prev) {
        const prevTo = addDays(from, -1);
        prev = { from: addDays(prevTo, -(len - 1)), to: prevTo };
    }
    return {
        from,
        to,
        prevFrom: prev.from,
        prevTo: prev.to,
        bucket: len > 180 ? 'month' : len > 45 ? 'week' : 'day',
    };
}
//# sourceMappingURL=chart-period.util.js.map