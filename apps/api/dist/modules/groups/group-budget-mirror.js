"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isNearMatch = exports.isExactMatch = exports.pairKeyOf = exports.candidateKeyOf = exports.legSide = exports.legKeyOf = exports.MAX_SUGGESTIONS_PER_LEG = exports.MIRROR_SUGGEST_AMOUNT_RATIO = exports.MIRROR_SUGGEST_DAYS = exports.MIRROR_EXACT_DAYS = void 0;
exports.mirrorStartFor = mirrorStartFor;
exports.dayDistance = dayDistance;
exports.planShareRows = planShareRows;
exports.planCashLinks = planCashLinks;
exports.countedOutflow = countedOutflow;
exports.MIRROR_EXACT_DAYS = 3;
exports.MIRROR_SUGGEST_DAYS = 7;
exports.MIRROR_SUGGEST_AMOUNT_RATIO = 0.1;
exports.MAX_SUGGESTIONS_PER_LEG = 5;
const DAY_MS = 86_400_000;
const cents = (n) => Math.round(n * 100);
function mirrorStartFor(now) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
function dayDistance(a, b) {
    const da = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate());
    const db = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
    return Math.abs(Math.round((da - db) / DAY_MS));
}
const legKeyOf = (kind, refId) => `${kind}:${refId}`;
exports.legKeyOf = legKeyOf;
const legSide = (kind) => (kind === 'settlement_in' ? 'income' : 'expense');
exports.legSide = legSide;
const candidateKeyOf = (side, id) => `${side === 'expense' ? 'e' : 'i'}:${id}`;
exports.candidateKeyOf = candidateKeyOf;
const pairKeyOf = (legKey, candidateKey) => `${legKey}|${candidateKey}`;
exports.pairKeyOf = pairKeyOf;
function planShareRows(desired, existing) {
    const want = new Map(desired.filter((d) => cents(d.share) > 0).map((d) => [d.groupExpenseId, d]));
    const plan = { create: [], update: [], remove: [], detach: [] };
    const seen = new Set();
    for (const row of existing) {
        seen.add(row.groupExpenseId);
        const d = want.get(row.groupExpenseId);
        if (!d) {
            if (row.isDeleted)
                plan.detach.push(row.id);
            else
                plan.remove.push(row.id);
            continue;
        }
        if (row.isDeleted)
            continue;
        const reprice = row.groupShareAmount == null || cents(row.groupShareAmount) !== cents(d.share);
        const redate = dayDistance(row.date, d.date) !== 0;
        if (reprice || redate)
            plan.update.push({ id: row.id, desired: d, reprice });
    }
    for (const d of want.values())
        if (!seen.has(d.groupExpenseId))
            plan.create.push(d);
    return plan;
}
const isExactMatch = (leg, c) => (0, exports.legSide)(leg.kind) === c.side &&
    leg.currencyCode === c.currencyCode &&
    cents(leg.amount) === cents(c.amount) &&
    dayDistance(leg.date, c.date) <= exports.MIRROR_EXACT_DAYS;
exports.isExactMatch = isExactMatch;
const isNearMatch = (leg, c) => (0, exports.legSide)(leg.kind) === c.side &&
    leg.currencyCode === c.currencyCode &&
    Math.abs(cents(leg.amount) - cents(c.amount)) <= Math.round(cents(leg.amount) * exports.MIRROR_SUGGEST_AMOUNT_RATIO) &&
    dayDistance(leg.date, c.date) <= exports.MIRROR_SUGGEST_DAYS;
exports.isNearMatch = isNearMatch;
function planCashLinks(legs, candidates, rejected) {
    const allowed = (leg, c) => !rejected.has((0, exports.pairKeyOf)(leg.key, c.key));
    const exactOf = new Map();
    const exactLegsOf = new Map();
    for (const leg of legs) {
        const hits = candidates.filter((c) => allowed(leg, c) && (0, exports.isExactMatch)(leg, c));
        exactOf.set(leg.key, hits);
        for (const c of hits)
            exactLegsOf.set(c.key, (exactLegsOf.get(c.key) ?? 0) + 1);
    }
    const plan = { auto: [], suggestions: [] };
    const taken = new Set();
    for (const leg of legs) {
        const hits = exactOf.get(leg.key) ?? [];
        if (leg.authoredByMe && hits.length === 1 && exactLegsOf.get(hits[0].key) === 1) {
            plan.auto.push({ leg, candidate: hits[0] });
            taken.add(hits[0].key);
        }
    }
    const autoLegs = new Set(plan.auto.map((a) => a.leg.key));
    for (const leg of legs) {
        if (autoLegs.has(leg.key))
            continue;
        const near = candidates
            .filter((c) => !taken.has(c.key) && allowed(leg, c) && ((0, exports.isExactMatch)(leg, c) || (0, exports.isNearMatch)(leg, c)))
            .sort((a, b) => Math.abs(cents(a.amount) - cents(leg.amount)) - Math.abs(cents(b.amount) - cents(leg.amount)) ||
            dayDistance(a.date, leg.date) - dayDistance(b.date, leg.date) ||
            a.id.localeCompare(b.id))
            .slice(0, exports.MAX_SUGGESTIONS_PER_LEG);
        for (const c of near)
            plan.suggestions.push({ leg, candidate: c });
    }
    return plan;
}
function countedOutflow(rows) {
    return cents(rows.filter((r) => !r.isDeleted && !r.isSplitReceivable).reduce((s, r) => s + r.amount, 0)) / 100;
}
//# sourceMappingURL=group-budget-mirror.js.map