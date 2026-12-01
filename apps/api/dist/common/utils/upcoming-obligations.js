"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadUpcomingObligations = loadUpcomingObligations;
const expense_filters_1 = require("./expense-filters");
async function loadUpcomingObligations(prisma, accountId, parts = {}) {
    const wantSubs = parts.subscriptions !== false;
    const wantRecurring = parts.recurring !== false;
    const [subscriptions, allRecurring] = await Promise.all([
        !wantSubs ? [] : prisma.userSubscription.findMany({
            where: { accountId, isActive: true },
            select: {
                name: true,
                amount: true,
                currencyCode: true,
                billingCycle: true,
                nextRenewalDate: true,
            },
        }),
        !wantRecurring ? [] : prisma.expense.findMany({
            where: {
                accountId,
                isRecurring: true,
                isDeleted: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                recurringId: { not: null },
                recurringPeriod: { not: null },
            },
            select: {
                recurringId: true,
                recurringPeriod: true,
                date: true,
                amount: true,
                currencyCode: true,
                description: true,
            },
            orderBy: { date: 'desc' },
        }),
    ]);
    const latest = new Map();
    for (const exp of allRecurring) {
        if (!exp.recurringId)
            continue;
        if (!latest.has(exp.recurringId))
            latest.set(exp.recurringId, exp);
    }
    return { subscriptions: subscriptions, recurring: [...latest.values()] };
}
//# sourceMappingURL=upcoming-obligations.js.map