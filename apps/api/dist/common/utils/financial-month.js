"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeAnchorDay = normalizeAnchorDay;
exports.financialMonth = financialMonth;
exports.shiftFinancialMonth = shiftFinancialMonth;
function normalizeAnchorDay(value) {
    if (typeof value !== 'number' || !Number.isInteger(value))
        return null;
    if (value < 1 || value > 31)
        return null;
    return value;
}
function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
}
function anchorDateFor(year, monthIndex, anchorDay) {
    const y = year + Math.floor(monthIndex / 12);
    const m = ((monthIndex % 12) + 12) % 12;
    return new Date(y, m, Math.min(anchorDay, daysInMonth(y, m)), 0, 0, 0, 0);
}
function financialMonth(now, anchorDay) {
    const anchor = normalizeAnchorDay(anchorDay);
    if (anchor === null) {
        return {
            start: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0),
            end: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999),
        };
    }
    const thisAnchor = anchorDateFor(now.getFullYear(), now.getMonth(), anchor);
    const start = now.getTime() >= thisAnchor.getTime()
        ? thisAnchor
        : anchorDateFor(now.getFullYear(), now.getMonth() - 1, anchor);
    const nextAnchor = anchorDateFor(start.getFullYear(), start.getMonth() + 1, anchor);
    return { start, end: new Date(nextAnchor.getTime() - 1) };
}
function shiftFinancialMonth(ref, delta, anchorDay) {
    const anchor = normalizeAnchorDay(anchorDay);
    if (anchor === null) {
        return new Date(ref.getFullYear(), ref.getMonth() + delta, 1, 12, 0, 0, 0);
    }
    const { start } = financialMonth(ref, anchor);
    const shifted = anchorDateFor(start.getFullYear(), start.getMonth() + delta, anchor);
    return new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate(), 12, 0, 0, 0);
}
//# sourceMappingURL=financial-month.js.map