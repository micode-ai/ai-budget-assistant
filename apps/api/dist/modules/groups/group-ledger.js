"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SETTLE_TOLERANCE = void 0;
exports.resolveGroupShares = resolveGroupShares;
exports.computeGroupLedger = computeGroupLedger;
exports.maxSettlementAmount = maxSettlementAmount;
exports.validateSettlement = validateSettlement;
exports.myShareThisMonth = myShareThisMonth;
const trip_share_calculator_1 = require("../expenses/trip-share-calculator");
const settle_up_calculator_1 = require("../trip-settle-up/settle-up-calculator");
exports.SETTLE_TOLERANCE = 0.01;
function resolveGroupShares(amount, splitType, raw) {
    const resolved = (0, trip_share_calculator_1.resolveShares)(amount, splitType, raw.map((s) => ({ userId: s.memberId, value: s.value ?? 0 })));
    return resolved.map((r, i) => ({
        memberId: r.userId,
        shareValue: splitType === 'equal' ? null : (raw[i].value ?? null),
        shareAmount: r.shareAmount,
    }));
}
function computeGroupLedger(members, expenses, settlements) {
    const entries = [];
    for (const e of expenses) {
        if (e.deletedAt)
            continue;
        entries.push({
            expenseId: e.id,
            paidByUserId: e.paidByMemberId,
            amountInAccountCurrency: e.amount,
            shares: e.shares.map((s) => ({ userId: s.memberId, shareAmount: s.shareAmount })),
        });
    }
    for (const s of settlements) {
        if (s.voidedAt)
            continue;
        entries.push({
            expenseId: `settlement:${s.id}`,
            paidByUserId: s.fromMemberId,
            amountInAccountCurrency: s.amount,
            shares: [{ userId: s.toMemberId, shareAmount: s.amount }],
        });
    }
    const net = new Map();
    for (const b of (0, settle_up_calculator_1.computeBalances)(entries))
        net.set(b.userId, b.netAmount);
    const liveIds = new Set(members.map((m) => m.id));
    const padded = members.map((m) => ({ userId: m.id, netAmount: net.get(m.id) ?? 0 }));
    for (const [id, amount] of net) {
        if (!liveIds.has(id) && Math.abs(amount) > 0.005)
            padded.push({ userId: id, netAmount: amount });
    }
    return {
        balances: padded.map((b) => ({ memberId: b.userId, netAmount: (0, settle_up_calculator_1.round2)(b.netAmount) })),
        suggestedTransfers: (0, settle_up_calculator_1.simplifyDebts)(padded).map((t) => ({
            fromMemberId: t.fromUserId,
            toMemberId: t.toUserId,
            amount: t.amount,
        })),
    };
}
const BALANCE_EPSILON = 0.005;
function maxSettlementAmount(fromMemberId, toMemberId, balances) {
    if (fromMemberId === toMemberId)
        return null;
    const net = (id) => balances.find((b) => b.memberId === id)?.netAmount ?? 0;
    const from = net(fromMemberId);
    const to = net(toMemberId);
    if (from > -BALANCE_EPSILON || to < BALANCE_EPSILON)
        return null;
    return (0, settle_up_calculator_1.round2)(Math.min(-from, to));
}
function validateSettlement(proposed, balances) {
    if (proposed.fromMemberId === proposed.toMemberId)
        return { ok: false, reason: 'same_member' };
    if (!Number.isFinite(proposed.amount) || (0, settle_up_calculator_1.round2)(proposed.amount) < 0.01)
        return { ok: false, reason: 'too_small' };
    const net = (id) => balances.find((b) => b.memberId === id)?.netAmount ?? 0;
    if (net(proposed.fromMemberId) > -BALANCE_EPSILON)
        return { ok: false, reason: 'not_debtor' };
    if (net(proposed.toMemberId) < BALANCE_EPSILON)
        return { ok: false, reason: 'not_creditor' };
    const cap = maxSettlementAmount(proposed.fromMemberId, proposed.toMemberId, balances);
    const amount = (0, settle_up_calculator_1.round2)(proposed.amount);
    if ((0, settle_up_calculator_1.round2)(amount - cap) > exports.SETTLE_TOLERANCE)
        return { ok: false, reason: 'exceeds_balance' };
    return { ok: true, amount: Math.min(amount, cap) };
}
function toDate(d) {
    return d instanceof Date ? d : new Date(d);
}
function myShareThisMonth(memberId, expenses, now = new Date()) {
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    let total = 0;
    for (const e of expenses) {
        if (e.deletedAt)
            continue;
        const d = toDate(e.date);
        if (d.getUTCFullYear() !== y || d.getUTCMonth() !== m)
            continue;
        for (const s of e.shares)
            if (s.memberId === memberId)
                total += s.shareAmount;
    }
    return (0, settle_up_calculator_1.round2)(total);
}
//# sourceMappingURL=group-ledger.js.map