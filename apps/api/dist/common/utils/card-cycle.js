"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clampDay = clampDay;
exports.currentCycle = currentCycle;
exports.lastClosedCycle = lastClosedCycle;
exports.nextDueDate = nextDueDate;
exports.daysUntil = daysUntil;
const DAY_MS = 24 * 60 * 60 * 1000;
function dateOnly(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function clampDay(year, monthIndex, day) {
    const last = new Date(year, monthIndex + 1, 0).getDate();
    return Math.min(Math.max(day, 1), last);
}
function statementIn(year, monthIndex, day) {
    return new Date(year, monthIndex, clampDay(year, monthIndex, day));
}
function currentCycle(today, statementDay) {
    const t = dateOnly(today);
    let end = statementIn(t.getFullYear(), t.getMonth(), statementDay);
    if (end < t)
        end = statementIn(t.getFullYear(), t.getMonth() + 1, statementDay);
    const prev = statementIn(end.getFullYear(), end.getMonth() - 1, statementDay);
    return { start: new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1), end };
}
function lastClosedCycle(today, statementDay) {
    const cur = currentCycle(today, statementDay);
    const prevEnd = new Date(cur.start.getFullYear(), cur.start.getMonth(), cur.start.getDate() - 1);
    const prevPrev = statementIn(prevEnd.getFullYear(), prevEnd.getMonth() - 1, statementDay);
    return {
        start: new Date(prevPrev.getFullYear(), prevPrev.getMonth(), prevPrev.getDate() + 1),
        end: prevEnd,
    };
}
function nextDueDate(statementDate, dueDay) {
    const s = dateOnly(statementDate);
    let due = statementIn(s.getFullYear(), s.getMonth(), dueDay);
    if (due <= s)
        due = statementIn(s.getFullYear(), s.getMonth() + 1, dueDay);
    return due;
}
function daysUntil(from, to) {
    const a = dateOnly(from);
    const b = dateOnly(to);
    return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}
//# sourceMappingURL=card-cycle.js.map