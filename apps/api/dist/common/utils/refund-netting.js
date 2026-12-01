"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NETTING_REFUND_WHERE = exports.EXCLUDE_REFUND_INCOME = void 0;
exports.attributeRefund = attributeRefund;
exports.sumRefunds = sumRefunds;
exports.netOfRefunds = netOfRefunds;
exports.loadRefundsInRange = loadRefundsInRange;
exports.sumRefundsForExpenses = sumRefundsForExpenses;
const category_attribution_1 = require("./category-attribution");
const expense_filters_1 = require("./expense-filters");
exports.EXCLUDE_REFUND_INCOME = {
    AND: [{ OR: [{ refundOfExpenseId: null }, { refundOfExpense: { isDeleted: true } }] }],
};
exports.NETTING_REFUND_WHERE = {
    refundOfExpenseId: { not: null },
    refundOfExpense: { isDeleted: false },
};
function attributeRefund(refund) {
    const amount = Number(refund.amount) || 0;
    const original = refund.refundOfExpense;
    if (!original || amount <= 0)
        return [];
    const parts = (0, category_attribution_1.attributeToCategories)(original);
    const total = parts.reduce((s, p) => s + p.amount, 0);
    if (parts.length === 1 || total <= 0) {
        return [{ categoryId: parts[0].categoryId, categoryName: parts[0].categoryName, amount }];
    }
    return parts.map((p) => ({
        categoryId: p.categoryId,
        categoryName: p.categoryName,
        amount: (amount * p.amount) / total,
    }));
}
function sumRefunds(refunds, categorySet) {
    let sum = 0;
    for (const r of refunds) {
        for (const part of attributeRefund(r)) {
            if (categorySet && (!part.categoryId || !categorySet.has(part.categoryId)))
                continue;
            sum += part.amount;
        }
    }
    return sum;
}
function netOfRefunds(spent, refunded) {
    return Math.max(0, Math.round((spent - refunded) * 100) / 100);
}
async function loadRefundsInRange(db, accountId, range, currencyCode) {
    return db.income.findMany({
        where: {
            accountId,
            isDeleted: false,
            ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
            ...exports.NETTING_REFUND_WHERE,
            date: range,
            ...(currencyCode ? { currencyCode } : {}),
        },
        select: {
            amount: true,
            date: true,
            currencyCode: true,
            refundOfExpense: {
                select: {
                    amount: true,
                    userId: true,
                    paidByUserId: true,
                    categoryId: true,
                    category: { select: { id: true, name: true } },
                    categorySplits: {
                        where: { isDeleted: false },
                        select: { categoryId: true, amount: true, category: { select: { id: true, name: true } } },
                    },
                },
            },
        },
    });
}
async function sumRefundsForExpenses(db, accountId, expenseWhere, range, currencyCode) {
    const agg = await db.income.aggregate({
        where: {
            accountId,
            isDeleted: false,
            ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
            currencyCode,
            date: range,
            refundOfExpenseId: { not: null },
            refundOfExpense: { ...expenseWhere, isDeleted: false },
        },
        _sum: { amount: true },
    });
    return Number(agg?._sum?.amount ?? 0);
}
//# sourceMappingURL=refund-netting.js.map