"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupBudgetMirrorTeardown = void 0;
const group_budget_mirror_shared_1 = require("./group-budget-mirror.shared");
class GroupBudgetMirrorTeardown {
    constructor(prisma, support) {
        this.prisma = prisma;
        this.support = support;
    }
    async teardownGroup(tx, groupId) {
        const members = await tx.expenseGroupMember.findMany({
            where: { groupId, userId: { not: null }, budgetAccountId: { not: null } },
            select: { id: true, userId: true, budgetAccountId: true },
        });
        for (const m of members)
            await this.teardown(tx, m.id, m.userId, m.budgetAccountId);
    }
    async teardownMember(tx, memberId) {
        const m = await tx.expenseGroupMember.findFirst({
            where: { id: memberId },
            select: { id: true, userId: true, budgetAccountId: true, budgetMirrorFrom: true },
        });
        if (!m || !m.userId || !m.budgetAccountId)
            return;
        await this.teardown(tx, m.id, m.userId, m.budgetAccountId);
        await tx.expenseGroupMember.update({
            where: { id: m.id },
            data: { budgetMirrorFrom: null, budgetAccountId: null, budgetCategoryId: null },
        });
    }
    async teardown(tx, memberId, userId, accountId) {
        const acct = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { id: true, members: { where: { userId }, select: { role: true } } },
        });
        const stillMember = !!acct?.members?.length;
        if (stillMember) {
            await tx.expense.updateMany({
                where: { groupMemberId: memberId, accountId, isDeleted: false },
                data: { isDeleted: true, groupExpenseId: null, groupMemberId: null, groupShareAmount: null, syncVersion: { increment: 1 } },
            });
            await tx.expense.updateMany({
                where: { groupMemberId: memberId, accountId },
                data: { groupExpenseId: null, groupMemberId: null, groupShareAmount: null },
            });
        }
        const links = await tx.groupCashLink.findMany({ where: { memberId }, select: { expenseId: true, incomeId: true } });
        const expenseIds = links.map((l) => l.expenseId).filter(Boolean);
        const incomeIds = links.map((l) => l.incomeId).filter(Boolean);
        if (expenseIds.length) {
            await tx.expense.updateMany({
                where: { id: { in: expenseIds }, userId, isSplitReceivable: true, ...group_budget_mirror_shared_1.NOT_A_LIVE_RECEIPT_SPLIT },
                data: { isSplitReceivable: false, syncVersion: { increment: 1 } },
            });
        }
        if (incomeIds.length) {
            await tx.income.updateMany({
                where: { id: { in: incomeIds }, userId, isSplitReceivable: true },
                data: { isSplitReceivable: false, syncVersion: { increment: 1 } },
            });
        }
        await tx.groupCashLink.deleteMany({ where: { memberId } });
        await tx.groupCashSuggestion.deleteMany({ where: { memberId } });
        this.support.bustCaches(accountId);
    }
}
exports.GroupBudgetMirrorTeardown = GroupBudgetMirrorTeardown;
//# sourceMappingURL=group-budget-mirror.teardown.js.map