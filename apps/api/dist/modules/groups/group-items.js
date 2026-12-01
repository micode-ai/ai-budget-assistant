"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BP_FULL = exports.MAX_ITEMS = exports.CLAIM_WINDOW_MS = exports.CLAIM_WINDOW_DAYS = void 0;
exports.claimsToAssignments = claimsToAssignments;
exports.resolveItemizedSplit = resolveItemizedSplit;
exports.toGroupCurrencyShares = toGroupCurrencyShares;
exports.computeItemizedShares = computeItemizedShares;
exports.sameShares = sameShares;
exports.membersWithMovedShares = membersWithMovedShares;
exports.isClaimsOpen = isClaimsOpen;
exports.canManageClaims = canManageClaims;
exports.claimWindowEnd = claimWindowEnd;
exports.validateItemLines = validateItemLines;
exports.validateClaimShares = validateClaimShares;
exports.applyOwnClaims = applyOwnClaims;
exports.applyManagedClaims = applyManagedClaims;
exports.myLineParts = myLineParts;
const split_calculator_1 = require("../receipt-split/split-calculator");
const group_ledger_1 = require("./group-ledger");
exports.CLAIM_WINDOW_DAYS = 7;
exports.CLAIM_WINDOW_MS = exports.CLAIM_WINDOW_DAYS * 24 * 3600 * 1000;
exports.MAX_ITEMS = 100;
exports.BP_FULL = 10000;
const cents = (n) => Math.round(n * 100);
function toSplitItems(items) {
    return items.map((i) => ({
        id: i.id,
        totalPrice: i.totalPrice,
        ...(i.lineDiscount ? { lineDiscount: i.lineDiscount } : {}),
    }));
}
function claimsToAssignments(claims) {
    const byMember = new Map();
    for (const c of claims) {
        let a = byMember.get(c.memberId);
        if (!a) {
            a = { participantId: c.memberId, itemIds: [] };
            byMember.set(c.memberId, a);
        }
        a.itemIds.push(c.itemId);
        if (c.shareBp !== null && c.shareBp !== undefined) {
            a.itemShareBp = { ...(a.itemShareBp ?? {}), [c.itemId]: c.shareBp };
        }
    }
    return [...byMember.values()];
}
function resolveItemizedSplit(input) {
    const result = (0, split_calculator_1.resolveItemSplit)(toSplitItems(input.items), claimsToAssignments(input.claims), input.billTotal, input.discountAmount ?? 0);
    const out = [];
    let payerOwnClaimsCents = 0;
    for (const s of result.shares) {
        if (s.participantId === input.payerMemberId) {
            payerOwnClaimsCents = cents(s.amount);
            continue;
        }
        if (cents(s.amount) > 0)
            out.push({ memberId: s.participantId, amount: s.amount });
    }
    out.push({ memberId: input.payerMemberId, amount: (payerOwnClaimsCents + cents(result.ownShare)) / 100 });
    return out;
}
function toGroupCurrencyShares(lineShares, groupAmount, converted) {
    if (!converted) {
        return lineShares.map((s) => ({ memberId: s.memberId, shareValue: s.amount, shareAmount: s.amount }));
    }
    return (0, group_ledger_1.resolveGroupShares)(groupAmount, 'shares', lineShares.map((s) => ({ memberId: s.memberId, value: s.amount }))).map((r, i) => ({ ...r, shareValue: lineShares[i].amount }));
}
function computeItemizedShares(expense, items, claims) {
    const converted = expense.originalAmount !== null;
    const billTotal = converted ? expense.originalAmount : expense.amount;
    const line = resolveItemizedSplit({
        items,
        claims,
        billTotal,
        discountAmount: expense.discountAmount,
        payerMemberId: expense.paidByMemberId,
    });
    return toGroupCurrencyShares(line, expense.amount, converted);
}
function sameShares(a, b) {
    if (a.length !== b.length)
        return false;
    const m = new Map(a.map((s) => [s.memberId, cents(s.shareAmount)]));
    return b.every((s) => m.get(s.memberId) === cents(s.shareAmount));
}
function membersWithMovedShares(before, after) {
    const b = new Map(before.map((s) => [s.memberId, cents(s.shareAmount)]));
    const a = new Map(after.map((s) => [s.memberId, cents(s.shareAmount)]));
    const ids = new Set([...b.keys(), ...a.keys()]);
    return [...ids].filter((id) => (b.get(id) ?? 0) !== (a.get(id) ?? 0));
}
function isClaimsOpen(e, now = new Date()) {
    if (!e.itemized || !e.claimsOpenUntil)
        return false;
    const until = e.claimsOpenUntil instanceof Date ? e.claimsOpenUntil : new Date(e.claimsOpenUntil);
    return until.getTime() > now.getTime();
}
function canManageClaims(actor, e) {
    return actor.isOwner || e.paidByMemberId === actor.id || e.createdByMemberId === actor.id;
}
function claimWindowEnd(from) {
    return new Date(from.getTime() + exports.CLAIM_WINDOW_MS);
}
function validateItemLines(items, billTotal, discountAmount) {
    if (items.length === 0)
        return 'no_items';
    if (items.length > exports.MAX_ITEMS)
        return 'too_many_items';
    let net = 0;
    for (const i of items) {
        if (!Number.isFinite(i.totalPrice) || i.totalPrice < 0)
            return 'bad_price';
        const d = i.lineDiscount ?? 0;
        if (!Number.isFinite(d) || d < 0 || cents(d) > cents(i.totalPrice))
            return 'bad_line_discount';
        net += cents(i.totalPrice) - cents(d);
    }
    const disc = cents(discountAmount ?? 0);
    if (disc < 0 || (disc > 0 && disc >= net))
        return 'bad_discount';
    if (net - disc > cents(billTotal))
        return 'lines_exceed_total';
    return null;
}
function validateClaimShares(claims) {
    const perLine = new Map();
    for (const c of claims) {
        if (c.shareBp === null || c.shareBp === undefined)
            continue;
        if (!Number.isInteger(c.shareBp) || c.shareBp < 0 || c.shareBp > exports.BP_FULL)
            return 'bad_share';
        const running = (perLine.get(c.itemId) ?? 0) + c.shareBp;
        if (running > exports.BP_FULL)
            return 'line_over_full';
        perLine.set(c.itemId, running);
    }
    return null;
}
function applyOwnClaims(existing, memberId, scope, checked) {
    const inScope = new Set(scope);
    const want = new Set(checked.filter((id) => inScope.has(id)));
    const out = [];
    const kept = new Set();
    for (const c of existing) {
        if (c.memberId !== memberId || !inScope.has(c.itemId)) {
            out.push(c);
            continue;
        }
        if (want.has(c.itemId)) {
            out.push(c);
            kept.add(c.itemId);
        }
    }
    for (const id of scope) {
        if (want.has(id) && !kept.has(id)) {
            out.push({ itemId: id, memberId, shareBp: null });
            kept.add(id);
        }
    }
    return out;
}
function applyManagedClaims(existing, entries) {
    const listed = new Map(entries.map((e) => [e.memberId, e]));
    const stored = new Map(existing.map((c) => [`${c.memberId}|${c.itemId}`, c.shareBp]));
    const out = existing.filter((c) => !listed.has(c.memberId));
    for (const e of entries) {
        const ids = [...new Set(e.itemIds)];
        if (e.shareBp) {
            for (const key of Object.keys(e.shareBp)) {
                if (!ids.includes(key))
                    throw new Error('bad_share_target');
            }
        }
        for (const itemId of ids) {
            const bp = e.shareBp
                ? (Object.prototype.hasOwnProperty.call(e.shareBp, itemId) ? e.shareBp[itemId] : null)
                : (stored.get(`${e.memberId}|${itemId}`) ?? null);
            out.push({ itemId, memberId: e.memberId, shareBp: bp });
        }
    }
    return out;
}
function myLineParts(items, claims, memberId, billTotal, discountAmount) {
    const mine = claims.filter((c) => c.memberId === memberId);
    if (mine.length === 0)
        return { parts: new Map(), total: 0 };
    const result = (0, split_calculator_1.resolveItemSplit)(toSplitItems(items), claimsToAssignments(claims), billTotal, discountAmount ?? 0);
    const total = result.shares.find((s) => s.participantId === memberId)?.amount ?? 0;
    const claimants = new Map();
    for (const c of claims)
        claimants.set(c.itemId, (claimants.get(c.itemId) ?? 0) + 1);
    const handSplit = new Set(claims.filter((c) => c.shareBp !== null && c.shareBp !== undefined).map((c) => c.itemId));
    const byId = new Map(items.map((i) => [i.id, i]));
    const lines = mine
        .filter((c) => byId.has(c.itemId))
        .map((c) => {
        const item = byId.get(c.itemId);
        return {
            id: c.itemId,
            totalPrice: item.totalPrice,
            ...(item.lineDiscount ? { lineDiscount: item.lineDiscount } : {}),
            claimantCount: claimants.get(c.itemId) ?? 1,
            ...(handSplit.has(c.itemId) ? { shareBp: c.shareBp ?? 0 } : {}),
        };
    });
    const parts = new Map();
    for (const l of (0, split_calculator_1.allocateItemShares)(lines, total))
        parts.set(l.id, l.amount);
    return { parts, total };
}
//# sourceMappingURL=group-items.js.map