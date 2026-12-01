"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLOSED_STATE = exports.REMINDER_MAX_PER_EPISODE = exports.REMINDER_INTERVAL_DAYS = exports.REMINDER_MIN_BALANCE = void 0;
exports.utcDay = utcDay;
exports.sameUtcDay = sameUtcDay;
exports.reminderSign = reminderSign;
exports.nextReminderState = nextReminderState;
exports.reminderStateChanged = reminderStateChanged;
exports.pickPerUser = pickPerUser;
exports.REMINDER_MIN_BALANCE = 1;
exports.REMINDER_INTERVAL_DAYS = 7;
exports.REMINDER_MAX_PER_EPISODE = 4;
const DAY_MS = 86_400_000;
exports.CLOSED_STATE = {
    balanceOpenSince: null,
    balanceOpenSign: null,
    lastReminderAt: null,
    reminderCount: 0,
};
function utcDay(d) {
    return Math.floor(d.getTime() / DAY_MS);
}
function sameUtcDay(a, b) {
    return !!a && utcDay(a) === utcDay(b);
}
function reminderSign(net) {
    if (Math.abs(net) < exports.REMINDER_MIN_BALANCE)
        return 0;
    return net < 0 ? -1 : 1;
}
function nextReminderState(prev, net, now) {
    const sign = reminderSign(net);
    if (sign === 0)
        return { next: exports.CLOSED_STATE, due: false };
    if (!prev.balanceOpenSince || prev.balanceOpenSign !== sign) {
        return {
            next: { balanceOpenSince: now, balanceOpenSign: sign, lastReminderAt: null, reminderCount: 0 },
            due: false,
        };
    }
    const anchor = prev.lastReminderAt ?? prev.balanceOpenSince;
    const due = prev.reminderCount < exports.REMINDER_MAX_PER_EPISODE &&
        utcDay(now) - utcDay(anchor) >= exports.REMINDER_INTERVAL_DAYS &&
        !sameUtcDay(prev.lastReminderAt, now);
    return { next: prev, due };
}
function reminderStateChanged(a, b) {
    const t = (d) => (d ? d.getTime() : null);
    return (t(a.balanceOpenSince) !== t(b.balanceOpenSince) ||
        (a.balanceOpenSign ?? null) !== (b.balanceOpenSign ?? null) ||
        t(a.lastReminderAt) !== t(b.lastReminderAt) ||
        a.reminderCount !== b.reminderCount);
}
function pickPerUser(best, c) {
    const cur = best.get(c.userId);
    if (!cur ||
        Math.abs(c.net) > Math.abs(cur.net) ||
        (Math.abs(c.net) === Math.abs(cur.net) && c.groupId < cur.groupId)) {
        best.set(c.userId, c);
    }
}
//# sourceMappingURL=group-reminder.js.map