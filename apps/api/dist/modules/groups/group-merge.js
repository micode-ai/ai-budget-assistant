"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MERGE_BALANCE_EPSILON = void 0;
exports.normaliseMergePair = normaliseMergePair;
exports.mergeConsent = mergeConsent;
exports.apportionBp = apportionBp;
exports.planMemberMerge = planMemberMerge;
exports.checkMergeBalances = checkMergeBalances;
const group_items_1 = require("./group-items");
function normaliseMergePair(a, b) {
    if (a.id === b.id)
        return { ok: false, reason: 'same_member' };
    if (a.userId && b.userId)
        return { ok: false, reason: 'both_app_users' };
    if (a.userId && !b.userId)
        return { ok: true, from: b, into: a };
    return { ok: true, from: a, into: b };
}
function mergeConsent(actor, from, into) {
    if (from.userId)
        return false;
    if (actor.isOwner && ((!into.userId && into.claimTokenHash === null) || into.id === actor.id))
        return true;
    return into.id === actor.id && from.claimTokenHash === null;
}
function apportionBp(weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0)
        return weights.map(() => 0);
    const raw = weights.map((w) => (group_items_1.BP_FULL * w) / total);
    const out = raw.map((r) => Math.floor(r));
    let left = group_items_1.BP_FULL - out.reduce((a, b) => a + b, 0);
    const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
    for (const o of order) {
        if (left <= 0)
            break;
        out[o.i] += 1;
        left -= 1;
    }
    return out;
}
const cents = (n) => Math.round(n * 100);
function planMemberMerge(input) {
    const { fromId, intoId } = input;
    const removed = new Set(input.removedMemberIds ?? []);
    const plan = {
        shareRepoints: [],
        shareCombines: [],
        splitTypeChanges: [],
        claimRepoints: [],
        claimUpdates: [],
        claimDeletes: [],
        settlementVoids: [],
    };
    for (const e of input.expenses) {
        const f = e.shares.find((s) => s.memberId === fromId);
        if (!f)
            continue;
        const i = e.shares.find((s) => s.memberId === intoId);
        if (!i) {
            plan.shareRepoints.push(f.id);
            continue;
        }
        const shareAmount = (cents(f.shareAmount) + cents(i.shareAmount)) / 100;
        if (e.splitType === 'equal') {
            plan.shareCombines.push({ expenseId: e.id, keepId: i.id, deleteId: f.id, shareAmount, shareValue: 2 });
            plan.splitTypeChanges.push({
                expenseId: e.id,
                splitType: 'shares',
                values: e.shares.filter((s) => s.id !== f.id && s.id !== i.id).map((s) => ({ shareId: s.id, value: 1 })),
            });
        }
        else {
            const shareValue = f.shareValue === null && i.shareValue === null ? null : round4((f.shareValue ?? 0) + (i.shareValue ?? 0));
            plan.shareCombines.push({ expenseId: e.id, keepId: i.id, deleteId: f.id, shareAmount, shareValue });
        }
    }
    const byItem = new Map();
    for (const c of input.claims) {
        if (removed.has(c.memberId) && c.memberId !== fromId && c.memberId !== intoId)
            continue;
        const list = byItem.get(c.itemId) ?? [];
        list.push(c);
        byItem.set(c.itemId, list);
    }
    for (const [, list] of byItem) {
        const f = list.find((c) => c.memberId === fromId);
        if (!f)
            continue;
        const i = list.find((c) => c.memberId === intoId);
        if (!i) {
            plan.claimRepoints.push(f.id);
            continue;
        }
        plan.claimDeletes.push(f.id);
        const handSplit = list.some((c) => c.shareBp !== null && c.shareBp !== undefined);
        if (handSplit) {
            plan.claimUpdates.push({ id: i.id, shareBp: Math.min(group_items_1.BP_FULL, (f.shareBp ?? 0) + (i.shareBp ?? 0)) });
            continue;
        }
        if (list.length === 2)
            continue;
        const rest = list.filter((c) => c.id !== f.id && c.id !== i.id);
        const bp = apportionBp([2, ...rest.map(() => 1)]);
        plan.claimUpdates.push({ id: i.id, shareBp: bp[0] });
        rest.forEach((c, k) => plan.claimUpdates.push({ id: c.id, shareBp: bp[k + 1] }));
    }
    for (const s of input.settlements) {
        if (s.voidedAt)
            continue;
        const pair = (s.fromMemberId === fromId && s.toMemberId === intoId) || (s.fromMemberId === intoId && s.toMemberId === fromId);
        if (pair)
            plan.settlementVoids.push(s.id);
    }
    return plan;
}
function round4(n) {
    return Math.round(n * 10000) / 10000;
}
exports.MERGE_BALANCE_EPSILON = 0.005;
function checkMergeBalances(before, after, fromId, intoId) {
    const bad = [];
    const get = (m, id) => m.get(id) ?? 0;
    const pair = get(before, fromId) + get(before, intoId);
    if (Math.abs(get(after, intoId) - pair) >= exports.MERGE_BALANCE_EPSILON)
        bad.push(intoId);
    if (Math.abs(get(after, fromId)) >= exports.MERGE_BALANCE_EPSILON)
        bad.push(fromId);
    const ids = new Set([...before.keys(), ...after.keys()]);
    for (const id of ids) {
        if (id === fromId || id === intoId)
            continue;
        if (Math.abs(get(after, id) - get(before, id)) >= exports.MERGE_BALANCE_EPSILON)
            bad.push(id);
    }
    return bad;
}
//# sourceMappingURL=group-merge.js.map