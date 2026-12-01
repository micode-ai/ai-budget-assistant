"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.descriptionKey = descriptionKey;
exports.salaryKeyOf = salaryKeyOf;
exports.isSalaryEligible = isSalaryEligible;
exports.findSalaryCandidates = findSalaryCandidates;
exports.nominalChange = nominalChange;
const real_salary_util_1 = require("./real-salary.util");
const DAY_MS = 24 * 60 * 60 * 1000;
const LOOKBACK_DAYS = 90;
const GAP_MIN = 20;
const GAP_MAX = 40;
const MIN_OCCURRENCES = 2;
const MIN_PERIODS_PER_WINDOW = 3;
const PERIOD_JOIN_DAYS = 15;
function descriptionKey(description) {
    return (description ?? '')
        .toLowerCase()
        .replace(/[0-9]+/g, ' ')
        .replace(/[^\p{L}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
function salaryKeyOf(r) {
    return `${r.categoryId ?? ''}|${descriptionKey(r.description)}|${r.currencyCode}`;
}
function isSalaryEligible(r) {
    return r.amount > 0 && !r.isDebt && !r.isDebtRepayment && !r.clientId.startsWith('transfer-income-');
}
function removeDuplicates(rows) {
    const seen = new Set();
    return rows.filter((r) => {
        const key = `${salaryKeyOf(r)}|${r.date.toISOString().split('T')[0]}|${r.amount}`;
        if (seen.has(key))
            return false;
        seen.add(key);
        return true;
    });
}
function findSalaryCandidates(rows, now) {
    const since = now.getTime() - LOOKBACK_DAYS * DAY_MS;
    const eligible = rows.filter((r) => isSalaryEligible(r) && r.date.getTime() >= since && r.date.getTime() <= now.getTime());
    const deduped = removeDuplicates(eligible);
    const groups = new Map();
    for (const r of deduped) {
        const k = salaryKeyOf(r);
        const g = groups.get(k);
        if (g)
            g.push(r);
        else
            groups.set(k, [r]);
    }
    const out = [];
    for (const [key, g] of groups) {
        if (g.length < MIN_OCCURRENCES)
            continue;
        g.sort((a, b) => a.date.getTime() - b.date.getTime());
        let monthly = true;
        for (let i = 1; i < g.length; i++) {
            const gap = (g[i].date.getTime() - g[i - 1].date.getTime()) / DAY_MS;
            if (gap < GAP_MIN || gap > GAP_MAX) {
                monthly = false;
                break;
            }
        }
        if (!monthly)
            continue;
        const mean = g.reduce((s, r) => s + r.amount, 0) / g.length;
        out.push({
            key,
            categoryId: g[0].categoryId,
            categoryName: g[0].categoryName,
            descriptionKey: descriptionKey(g[0].description),
            currencyCode: g[0].currencyCode,
            typicalAmount: Math.round(mean * 100) / 100,
            occurrences: g.length,
        });
    }
    return out.sort((a, b) => b.typicalAmount - a.typicalAmount);
}
function windowMean(rows, from, to) {
    const inWindow = [];
    for (const r of rows) {
        const t = r.date.getTime();
        if (t < from || t >= to)
            continue;
        inWindow.push({ t, v: r.amount });
    }
    inWindow.sort((a, b) => a.t - b.t);
    let periods = 0;
    let periodStart = -Infinity;
    let sum = 0;
    for (const { t, v } of inWindow) {
        if (t - periodStart >= PERIOD_JOIN_DAYS * DAY_MS) {
            periods++;
            periodStart = t;
        }
        sum += v;
    }
    if (periods < MIN_PERIODS_PER_WINDOW)
        return null;
    return sum / periods;
}
function nominalChange(input) {
    const eligible = input.rows.filter((r) => isSalaryEligible(r) && salaryKeyOf(r) === input.salaryKey);
    const mine = removeDuplicates(eligible);
    const end = input.now.getTime() + DAY_MS;
    const mid = end - 365 * DAY_MS;
    const start = mid - 365 * DAY_MS;
    const cur = windowMean(mine, mid, end);
    const prev = windowMean(mine, start, mid);
    const previous = prev ?? (input.manualPreviousMonthly && input.manualPreviousMonthly > 0 ? input.manualPreviousMonthly : null);
    if (cur === null || previous === null)
        return { nominalChangePct: null };
    return { nominalChangePct: (0, real_salary_util_1.round1)((cur / previous - 1) * 100) };
}
//# sourceMappingURL=salary-detect.util.js.map