"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NOT_A_LIVE_RECEIPT_SPLIT = exports.LINKABLE_INCOME = exports.LINKABLE_EXPENSE = exports.SUGGESTION_PUSH_COALESCE_SECONDS = exports.CANDIDATE_ORDER = exports.MAX_CANDIDATES = exports.iso = exports.isP2002 = exports.DAY_MS = void 0;
exports.DAY_MS = 86_400_000;
const isP2002 = (e) => e?.code === 'P2002';
exports.isP2002 = isP2002;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
exports.iso = iso;
exports.MAX_CANDIDATES = 1000;
exports.CANDIDATE_ORDER = [{ date: 'desc' }, { id: 'asc' }];
exports.SUGGESTION_PUSH_COALESCE_SECONDS = 600;
exports.LINKABLE_EXPENSE = {
    isDeleted: false,
    isDebt: false,
    isDebtRepayment: false,
    isSplitReceivable: false,
    isPlanned: false,
    source: { not: 'group' },
    groupCashLink: { is: null },
    splitParticipants: { none: { cancelledAt: null } },
};
exports.LINKABLE_INCOME = {
    isDeleted: false,
    isDebt: false,
    isDebtRepayment: false,
    isSplitReceivable: false,
    groupCashLink: { is: null },
};
exports.NOT_A_LIVE_RECEIPT_SPLIT = { splitParticipants: { none: { cancelledAt: null } } };
//# sourceMappingURL=group-budget-mirror.shared.js.map