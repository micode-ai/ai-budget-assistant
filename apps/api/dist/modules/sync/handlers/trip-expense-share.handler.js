"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processTripExpenseShareChange = processTripExpenseShareChange;
async function processTripExpenseShareChange(ctx, accountId, _userId, change) {
    try {
        const expense = await ctx.prisma.expense.findFirst({
            where: { id: change.payload.expenseId, accountId },
        });
        if (!expense) {
            return { entityId: change.entityId, status: 'error', error: 'Expense not found' };
        }
        const member = await ctx.prisma.accountMember.findFirst({
            where: { accountId, userId: change.payload.userId },
        });
        if (!member) {
            return { entityId: change.entityId, status: 'error', error: 'User is not a member of this account' };
        }
        if (change.operation === 'delete') {
            await ctx.prisma.tripExpenseShare.deleteMany({
                where: { expenseId: change.payload.expenseId, userId: change.payload.userId },
            });
            return { entityId: change.entityId, status: 'success' };
        }
        const row = await ctx.prisma.tripExpenseShare.upsert({
            where: { expenseId_userId: { expenseId: change.payload.expenseId, userId: change.payload.userId } },
            create: {
                expenseId: change.payload.expenseId,
                userId: change.payload.userId,
                shareType: change.payload.shareType,
                shareAmount: change.payload.shareAmount,
            },
            update: {
                shareType: change.payload.shareType,
                shareAmount: change.payload.shareAmount,
            },
        });
        return { entityId: change.entityId, status: 'success', serverId: row.id };
    }
    catch (error) {
        return { entityId: change.entityId, status: 'error', error: error.message };
    }
}
//# sourceMappingURL=trip-expense-share.handler.js.map