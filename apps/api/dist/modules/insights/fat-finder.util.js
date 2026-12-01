"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FAT_FINDER_FINDING_TYPES = void 0;
exports.computeSeverity = computeSeverity;
exports.normalizeFatFinderFindings = normalizeFatFinderFindings;
exports.FAT_FINDER_FINDING_TYPES = [
    'subscription',
    'recurring_splurge',
    'large_one_off',
    'category_excess',
    'service_overuse',
];
const round2 = (n) => Math.round(n * 100) / 100;
function computeSeverity(potentialSavings, totalSpent) {
    const pct = totalSpent > 0 ? (potentialSavings / totalSpent) * 100 : 0;
    if (pct < 5)
        return 'low';
    if (pct <= 10)
        return 'medium';
    return 'high';
}
function normalizeFatFinderFindings(rawFindings, totalSpent, maxFindings = 7) {
    const list = Array.isArray(rawFindings) ? rawFindings : [];
    const findings = [];
    for (const f of list) {
        if (findings.length >= maxFindings)
            break;
        if (!f || typeof f !== 'object')
            continue;
        const currentRaw = Number(f.currentMonthly);
        if (!Number.isFinite(currentRaw) || typeof f.title !== 'string')
            continue;
        const currentMonthly = round2(Math.max(0, currentRaw));
        const suggestedRaw = Number(f.suggestedMonthly);
        const suggestedMonthly = round2(Math.min(currentMonthly, Math.max(0, Number.isFinite(suggestedRaw) ? suggestedRaw : currentMonthly)));
        const potentialSavings = round2(currentMonthly - suggestedMonthly);
        const related = (Array.isArray(f.relatedExpenses) ? f.relatedExpenses : [])
            .filter((r) => r && typeof r === 'object')
            .slice(0, 5)
            .map((r) => ({
            description: String(r.description ?? ''),
            amount: Number.isFinite(Number(r.amount)) ? Number(r.amount) : 0,
            date: String(r.date ?? ''),
        }));
        findings.push({
            type: exports.FAT_FINDER_FINDING_TYPES.includes(f.type) ? f.type : 'category_excess',
            title: f.title,
            description: typeof f.description === 'string' ? f.description : '',
            currentMonthly,
            suggestedMonthly,
            potentialSavings,
            severity: computeSeverity(potentialSavings, totalSpent),
            actionSuggestion: typeof f.actionSuggestion === 'string' ? f.actionSuggestion : '',
            relatedExpenses: related,
        });
    }
    const totalPotentialSavings = round2(findings.reduce((s, f) => s + f.potentialSavings, 0));
    return { findings, totalPotentialSavings };
}
//# sourceMappingURL=fat-finder.util.js.map