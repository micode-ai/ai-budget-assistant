"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeFeasibility = computeFeasibility;
exports.computeGoalPlan = computeGoalPlan;
exports.mergeGoalPlan = mergeGoalPlan;
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_MS = 30 * DAY_MS;
const round2 = (n) => Math.round(n * 100) / 100;
const isoDate = (d) => d.toISOString().split('T')[0];
function computeFeasibility(monthlyRequired, avgMonthlyIncome, avgMonthlyExpenses) {
    if (monthlyRequired <= 0)
        return 'easy';
    const avgSavings = avgMonthlyIncome - avgMonthlyExpenses;
    if (avgSavings <= 0)
        return 'unrealistic';
    if (monthlyRequired > avgMonthlyIncome)
        return 'unrealistic';
    const ratio = monthlyRequired / avgSavings;
    if (ratio < 0.3)
        return 'easy';
    if (ratio < 0.6)
        return 'moderate';
    if (ratio <= 0.9)
        return 'challenging';
    return 'unrealistic';
}
function computeGoalPlan(input) {
    const { targetAmount, currentAmount, monthsRemaining, avgMonthlyIncome, avgMonthlyExpenses, now, deadline } = input;
    const remaining = Math.max(0, targetAmount - currentAmount);
    const monthlyRequired = remaining / Math.max(1, monthsRemaining);
    const avgSavings = avgMonthlyIncome - avgMonthlyExpenses;
    const checkpoints = [];
    if (remaining > 0) {
        const count = Math.min(5, Math.max(3, monthsRemaining));
        const span = Math.max(0, deadline.getTime() - now.getTime());
        for (let i = 1; i <= count; i++) {
            const isLast = i === count;
            checkpoints.push({
                date: isoDate(new Date(now.getTime() + (span * i) / count)),
                targetAmount: isLast ? round2(targetAmount) : round2(currentAmount + (remaining * i) / count),
                label: `${Math.round((i / count) * 100)}%`,
            });
        }
    }
    let estimated = deadline;
    if (remaining <= 0) {
        estimated = now;
    }
    else if (monthlyRequired > avgSavings && avgSavings > 0) {
        estimated = new Date(now.getTime() + (remaining / avgSavings) * MONTH_MS);
    }
    return {
        monthlyContribution: round2(monthlyRequired),
        weeklyContribution: round2((monthlyRequired * 12) / 52),
        checkpoints,
        estimatedCompletionDate: isoDate(estimated),
        feasibility: computeFeasibility(monthlyRequired, avgMonthlyIncome, avgMonthlyExpenses),
    };
}
function mergeGoalPlan(computed, categories, narrative, fallbackSummary) {
    const byName = new Map(categories.map((c) => [c.name.toLowerCase(), c]));
    const categoryLimits = [];
    const seen = new Set();
    const rawLimits = Array.isArray(narrative?.categoryLimits) ? narrative.categoryLimits : [];
    for (const raw of rawLimits) {
        if (typeof raw?.categoryName !== 'string')
            continue;
        const key = raw.categoryName.trim().toLowerCase();
        const cat = byName.get(key);
        const suggestedRaw = Number(raw.suggestedMonthly);
        if (!cat || seen.has(key) || !Number.isFinite(suggestedRaw))
            continue;
        seen.add(key);
        const suggestedMonthly = round2(Math.min(cat.monthlyAvg, Math.max(0, suggestedRaw)));
        categoryLimits.push({
            categoryName: cat.name,
            currentMonthly: cat.monthlyAvg,
            suggestedMonthly,
            savingsPerMonth: round2(cat.monthlyAvg - suggestedMonthly),
        });
    }
    const labels = Array.isArray(narrative?.checkpointLabels) ? narrative.checkpointLabels : [];
    const checkpoints = computed.checkpoints.map((c, i) => {
        const label = labels[i];
        return typeof label === 'string' && label.trim() ? { ...c, label: label.trim() } : c;
    });
    const summary = typeof narrative?.summary === 'string' && narrative.summary.trim() ? narrative.summary.trim() : fallbackSummary;
    return { ...computed, checkpoints, categoryLimits, summary };
}
//# sourceMappingURL=goal-plan.util.js.map