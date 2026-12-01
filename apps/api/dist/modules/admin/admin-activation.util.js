"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CURVE_WEEKS = void 0;
exports.inReportWindow = inReportWindow;
exports.computeActivationReport = computeActivationReport;
const admin_metrics_util_1 = require("./admin-metrics.util");
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
exports.CURVE_WEEKS = 13;
function inReportWindow(createdAt, weeks, now) {
    const firstMonday = (0, admin_metrics_util_1.utcMonday)(now).getTime() - (weeks - 1) * 7 * DAY_MS;
    return createdAt.getTime() >= firstMonday && createdAt.getTime() <= now.getTime();
}
function median(values) {
    if (values.length === 0)
        return null;
    const s = [...values].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function computeActivationReport(signups, activeDays, firstTx, now) {
    const nowMs = now.getTime();
    const summary = {
        signups: signups.length,
        activated: 0,
        activatedD1: 0,
        d1Eligible: 0,
        activatedD7: 0,
        d7Eligible: 0,
        medianHoursToFirst: null,
        neverActivated: 0,
        neverReturned: 0,
    };
    const hoursToFirst = [];
    const cohorts = new Map();
    const channels = new Map();
    for (const s of signups) {
        const reg = s.createdAt.getTime();
        const age = nowMs - reg;
        const first = firstTx.get(s.userId);
        const delay = first ? Math.max(0, first.at.getTime() - reg) : null;
        const d1 = delay != null && delay < DAY_MS;
        const d7 = delay != null && delay < 7 * DAY_MS;
        const cohortKey = (0, admin_metrics_util_1.utcDay)((0, admin_metrics_util_1.utcMonday)(s.createdAt));
        let row = cohorts.get(cohortKey);
        if (!row) {
            row = { cohortWeekStart: cohortKey, size: 0, activatedD1: 0, activatedD7: 0, d7Eligible: 0, activated: 0 };
            cohorts.set(cohortKey, row);
        }
        row.size++;
        if (age >= DAY_MS) {
            summary.d1Eligible++;
            if (d1)
                summary.activatedD1++;
        }
        if (age >= 7 * DAY_MS) {
            summary.d7Eligible++;
            row.d7Eligible++;
            if (d7) {
                summary.activatedD7++;
                row.activatedD7++;
            }
        }
        if (d1 && age >= DAY_MS)
            row.activatedD1++;
        if (!first) {
            summary.neverActivated++;
            const seenLater = s.lastSyncAt != null && s.lastSyncAt.getTime() - reg >= DAY_MS;
            if (age >= DAY_MS && !seenLater)
                summary.neverReturned++;
            continue;
        }
        summary.activated++;
        row.activated++;
        hoursToFirst.push(delay / HOUR_MS);
        const ch = channels.get(first.source) ?? { users: 0, d1: 0, weeks: 0, w4: 0, w4Eligible: 0 };
        ch.users++;
        if (d1)
            ch.d1++;
        const days = activeDays.get(s.userId) ?? new Set();
        const weeksSeen = new Set();
        for (const d of days)
            weeksSeen.add((0, admin_metrics_util_1.utcDay)((0, admin_metrics_util_1.utcMonday)(new Date(`${d}T00:00:00Z`))));
        ch.weeks += weeksSeen.size;
        const start = (0, admin_metrics_util_1.utcMonday)(s.createdAt).getTime();
        const w4Start = start + 28 * DAY_MS;
        const w4End = start + 35 * DAY_MS;
        if (nowMs >= w4End) {
            ch.w4Eligible++;
            const a = (0, admin_metrics_util_1.utcDay)(new Date(w4Start));
            const b = (0, admin_metrics_util_1.utcDay)(new Date(w4End));
            for (const d of days)
                if (d >= a && d < b) {
                    ch.w4++;
                    break;
                }
        }
        channels.set(first.source, ch);
    }
    const med = median(hoursToFirst);
    summary.medianHoursToFirst = med == null ? null : Math.round(med * 10) / 10;
    const retention = (0, admin_metrics_util_1.computeWeeklyRetention)(signups.map((s) => ({ userId: s.userId, createdAt: s.createdAt })), activeDays, Math.max(exports.CURVE_WEEKS, cohorts.size), now);
    const curve = [];
    for (let n = 0; n < exports.CURVE_WEEKS; n++) {
        let active = 0;
        let users = 0;
        for (const r of retention.weekly) {
            const rate = r.retention[n];
            if (rate == null)
                continue;
            active += Math.round(rate * r.cohortSize);
            users += r.cohortSize;
        }
        curve.push({ week: n, rate: users > 0 ? active / users : null, users });
    }
    return {
        summary,
        cohorts: [...cohorts.values()].sort((a, b) => a.cohortWeekStart.localeCompare(b.cohortWeekStart)),
        channels: [...channels.entries()]
            .map(([source, c]) => ({
            source,
            users: c.users,
            activatedD1: c.d1,
            avgActiveWeeks: Math.round((c.weeks / c.users) * 10) / 10,
            w4Retained: c.w4,
            w4Eligible: c.w4Eligible,
        }))
            .sort((a, b) => b.users - a.users || a.source.localeCompare(b.source)),
        curve,
    };
}
//# sourceMappingURL=admin-activation.util.js.map