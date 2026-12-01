"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toSettlement = exports.toExpense = exports.toMember = void 0;
const toMember = (m) => {
    return {
        id: m.id,
        groupId: m.groupId,
        displayName: m.displayName,
        isAppUser: !!m.userId,
        isClaimed: !!m.claimTokenHash,
        paymentMethod: m.paymentMethod ?? null,
        paymentHandle: m.paymentHandle ?? null,
        removedAt: m.removedAt ? new Date(m.removedAt).toISOString() : null,
        createdAt: new Date(m.createdAt).toISOString(),
    };
};
exports.toMember = toMember;
const toExpense = (e) => {
    return {
        id: e.id,
        groupId: e.groupId,
        description: e.description,
        amount: Number(e.amount),
        date: new Date(e.date).toISOString().slice(0, 10),
        paidByMemberId: e.paidByMemberId,
        splitType: e.splitType,
        createdByMemberId: e.createdByMemberId,
        shares: (e.shares ?? []).map((s) => ({
            memberId: s.memberId,
            shareValue: s.shareValue == null ? null : Number(s.shareValue),
            shareAmount: Number(s.shareAmount),
        })),
        originalAmount: e.originalAmount == null ? null : Number(e.originalAmount),
        originalCurrency: e.originalCurrency ?? null,
        fxRate: e.fxRate == null ? null : Number(e.fxRate),
        fxRateSource: e.fxRateSource ?? null,
        fxRateAt: e.fxRateAt ? new Date(e.fxRateAt).toISOString() : null,
        itemized: e.itemized === true,
        discountAmount: e.discountAmount == null ? null : Number(e.discountAmount),
        claimsOpenUntil: e.claimsOpenUntil ? new Date(e.claimsOpenUntil).toISOString() : null,
        deletedAt: e.deletedAt ? new Date(e.deletedAt).toISOString() : null,
        deletedByMemberId: e.deletedByMemberId ?? null,
        createdAt: new Date(e.createdAt).toISOString(),
        updatedAt: new Date(e.updatedAt).toISOString(),
    };
};
exports.toExpense = toExpense;
const toSettlement = (s) => {
    return {
        id: s.id,
        groupId: s.groupId,
        fromMemberId: s.fromMemberId,
        toMemberId: s.toMemberId,
        amount: Number(s.amount),
        method: s.method ?? null,
        recordedByMemberId: s.recordedByMemberId,
        voidedAt: s.voidedAt ? new Date(s.voidedAt).toISOString() : null,
        voidedByMemberId: s.voidedByMemberId ?? null,
        createdAt: new Date(s.createdAt).toISOString(),
    };
};
exports.toSettlement = toSettlement;
//# sourceMappingURL=group-mappers.js.map