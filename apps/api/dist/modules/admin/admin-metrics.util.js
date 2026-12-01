"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MRR_MONTHLY_USD = void 0;
exports.utcDay = utcDay;
exports.utcMonday = utcMonday;
exports.subInterval = subInterval;
exports.buildActiveDays = buildActiveDays;
exports.computeEngagement = computeEngagement;
exports.computeWeeklyRetention = computeWeeklyRetention;
exports.computeActivation = computeActivation;
exports.computeGrowth = computeGrowth;
exports.toMrrRows = toMrrRows;
exports.normalizeMrr = normalizeMrr;
exports.computeTrialConversion = computeTrialConversion;
exports.computeChurn = computeChurn;
exports.MRR_MONTHLY_USD = {
    pro: { monthly: 4.99, yearly: 29.99 / 12 },
    business: { monthly: 19.99, yearly: 191.88 / 12 },
};
const DAY_MS = 24 * 60 * 60 * 1000;
function utcDay(d) {
    return d.toISOString().slice(0, 10);
}
function utcMonday(d) {
    const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dow = day.getUTCDay();
    const delta = (dow + 6) % 7;
    return new Date(day.getTime() - delta * DAY_MS);
}
function subInterval(start, end) {
    if (!start || !end)
        return 'monthly';
    return end.getTime() - start.getTime() > 45 * DAY_MS ? 'yearly' : 'monthly';
}
function buildActiveDays(events) {
    const map = new Map();
    for (const e of events) {
        let set = map.get(e.userId);
        if (!set) {
            set = new Set();
            map.set(e.userId, set);
        }
        set.add(utcDay(e.createdAt));
    }
    return map;
}
function computeEngagement(active, now) {
    const today = utcDay(now);
    const wauSince = utcDay(new Date(now.getTime() - 6 * DAY_MS));
    const mauSince = utcDay(new Date(now.getTime() - 29 * DAY_MS));
    let dau = 0, wau = 0, mau = 0;
    for (const days of active.values()) {
        let latest = '';
        for (const d of days)
            if (d > latest)
                latest = d;
        if (days.has(today))
            dau++;
        if (latest >= wauSince)
            wau++;
        if (latest >= mauSince)
            mau++;
    }
    return { dau, wau, mau, dauMauRatio: mau > 0 ? dau / mau : 0 };
}
function computeWeeklyRetention(signups, active, weeks, now) {
    const cohorts = new Map();
    for (const s of signups) {
        const start = utcMonday(s.createdAt);
        const key = utcDay(start);
        let c = cohorts.get(key);
        if (!c) {
            c = { start, users: [] };
            cohorts.set(key, c);
        }
        c.users.push(s.userId);
    }
    const ordered = [...cohorts.values()].sort((a, b) => a.start.getTime() - b.start.getTime());
    const kept = ordered.slice(Math.max(0, ordered.length - weeks));
    const poolLen = Math.max(weeks, 9);
    const pooledActive = Array(poolLen).fill(0);
    const pooledSize = Array(poolLen).fill(0);
    const rows = kept.map((c) => {
        const retention = [];
        for (let n = 0; n < poolLen; n++) {
            const winStart = new Date(c.start.getTime() + n * 7 * DAY_MS);
            const winEnd = new Date(c.start.getTime() + (n + 1) * 7 * DAY_MS);
            let rate = null;
            if (now.getTime() >= winEnd.getTime()) {
                const startStr = utcDay(winStart);
                const endStr = utcDay(winEnd);
                let count = 0;
                for (const uid of c.users) {
                    const days = active.get(uid);
                    if (!days)
                        continue;
                    for (const d of days) {
                        if (d >= startStr && d < endStr) {
                            count++;
                            break;
                        }
                    }
                }
                rate = count / c.users.length;
                pooledActive[n] += count;
                pooledSize[n] += c.users.length;
            }
            if (n < weeks)
                retention.push(rate);
        }
        return { cohortWeekStart: utcDay(c.start), cohortSize: c.users.length, retention };
    });
    const pooled = (n) => (pooledSize[n] > 0 ? pooledActive[n] / pooledSize[n] : null);
    return { weekly: rows, headline: { w1: pooled(1), w4: pooled(4), w8: pooled(8) } };
}
function computeActivation(signups, active, windowDays, now) {
    const oldestEligible = now.getTime() - 90 * DAY_MS;
    const newestEligible = now.getTime() - windowDays * DAY_MS;
    let cohortSize = 0, activatedWithinWindow = 0, everActivated = 0;
    for (const s of signups) {
        const t = s.createdAt.getTime();
        if (t < oldestEligible || t > newestEligible)
            continue;
        cohortSize++;
        const days = active.get(s.userId);
        if (!days || days.size === 0)
            continue;
        everActivated++;
        const startStr = utcDay(s.createdAt);
        const endStr = utcDay(new Date(s.createdAt.getTime() + windowDays * DAY_MS));
        for (const d of days) {
            if (d >= startStr && d < endStr) {
                activatedWithinWindow++;
                break;
            }
        }
    }
    return {
        windowDays,
        cohortSize,
        activatedWithinWindow,
        activationRate: cohortSize > 0 ? activatedWithinWindow / cohortSize : 0,
        everActivatedRate: cohortSize > 0 ? everActivated / cohortSize : 0,
    };
}
function computeGrowth(signups, months, now) {
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const keys = [];
    for (let i = months - 1; i >= 0; i--) {
        const d = new Date(Date.UTC(y, m - i, 1));
        keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
    }
    const counts = new Map(keys.map((k) => [k, 0]));
    for (const s of signups) {
        const k = `${s.createdAt.getUTCFullYear()}-${String(s.createdAt.getUTCMonth() + 1).padStart(2, '0')}`;
        if (counts.has(k))
            counts.set(k, counts.get(k) + 1);
    }
    const monthly = keys.map((period) => ({ period, newUsers: counts.get(period) }));
    const complete = monthly.slice(0, -1);
    let momGrowthRate = null;
    if (complete.length >= 2) {
        const prev = complete[complete.length - 2].newUsers;
        const latest = complete[complete.length - 1].newUsers;
        momGrowthRate = prev > 0 ? (latest - prev) / prev : null;
    }
    return { monthly, momGrowthRate };
}
function toMrrRows(subs, predicate) {
    return subs.filter(predicate).map((s) => ({
        tier: s.tier,
        currentPeriodStart: s.currentPeriodStart,
        currentPeriodEnd: s.currentPeriodEnd,
        currencyCode: s.user?.currencyCode ?? 'USD',
    }));
}
function normalizeMrr(subs) {
    let mrrUsd = 0;
    let approximate = false;
    for (const s of subs) {
        const interval = subInterval(s.currentPeriodStart, s.currentPeriodEnd);
        mrrUsd += exports.MRR_MONTHLY_USD[s.tier][interval];
        if (s.currencyCode !== 'USD')
            approximate = true;
    }
    return { mrrUsd, approximate, payingUsers: subs.length };
}
function computeTrialConversion(endedTrialPaidFlags) {
    if (endedTrialPaidFlags.length === 0)
        return null;
    const paid = endedTrialPaidFlags.filter(Boolean).length;
    return paid / endedTrialPaidFlags.length;
}
function computeChurn(params) {
    const payingAtStart = params.payingNow + params.churnedCount;
    const logoChurnMonthly = payingAtStart > 0 ? params.churnedCount / payingAtStart : null;
    const cm = params.churnedMrr ?? null;
    const revenueChurnMonthly = cm != null && params.mrrNow + cm > 0 ? cm / (params.mrrNow + cm) : null;
    return { logoChurnMonthly, revenueChurnMonthly };
}
//# sourceMappingURL=admin-metrics.util.js.map