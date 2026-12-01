"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requirePublicBudgetId = requirePublicBudgetId;
exports.listPublicBudgets = listPublicBudgets;
exports.getPublicBudget = getPublicBudget;
const public_api_error_1 = require("./public-api-error");
function toRow(budget, p) {
    return {
        id: budget.id,
        name: budget.name,
        amount: budget.amount,
        currencyCode: budget.currencyCode,
        period: budget.period,
        startDate: budget.startDate,
        endDate: budget.endDate,
        alertThreshold: budget.alertThreshold,
        isActive: budget.isActive,
        createdAt: budget.createdAt,
        updatedAt: budget.updatedAt,
        categoryAllocations: budget.categoryAllocations,
        progress: {
            periodStart: p.periodStart,
            periodEnd: p.periodEnd,
            spent: p.spent,
            remaining: p.remaining,
            percentageUsed: p.percentageUsed,
            projectedTotal: p.projectedTotal,
        },
    };
}
async function requirePublicBudgetId(prisma, accountId, id) {
    const row = await prisma.budget.findFirst({
        where: { id, accountId, isDeleted: false },
        select: { id: true },
    });
    if (!row)
        throw new public_api_error_1.PublicApiError(404, 'not_found', 'Budget not found.');
    return row.id;
}
async function listPublicBudgets(budgets, accountId) {
    const [rows, anchorDay] = await Promise.all([
        budgets.findAll(accountId),
        budgets.getAccountAnchorDay(accountId),
    ]);
    return Promise.all(rows.map(async (b) => toRow(b, await budgets.getProgress(accountId, b.id, anchorDay))));
}
async function getPublicBudget(prisma, budgets, accountId, id) {
    const budgetId = await requirePublicBudgetId(prisma, accountId, id);
    const anchorDay = await budgets.getAccountAnchorDay(accountId);
    const progress = await budgets.getProgress(accountId, budgetId, anchorDay);
    return toRow(progress.budget, progress);
}
//# sourceMappingURL=public-budgets.query.js.map