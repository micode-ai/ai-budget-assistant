"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processExpenseChildChange = processExpenseChildChange;
const expense_touch_util_1 = require("../../expenses/expense-touch.util");
async function processExpenseChildChange(ctx, accountId, _userId, change) {
    const { payload, entityId } = change;
    const [expense, child] = await Promise.all([
        payload?.expenseId
            ? ctx.prisma.expense.findFirst({
                where: { accountId, OR: [{ id: payload.expenseId }, { clientId: payload.expenseId }] },
                select: { id: true },
            })
            : null,
        payload?.childId
            ? ctx.prisma.child.findFirst({
                where: { accountId, OR: [{ id: payload.childId }, { clientId: payload.childId }] },
                select: { id: true },
            })
            : null,
    ]);
    if (change.operation === 'delete') {
        if (expense && child) {
            await ctx.prisma.expenseChild.updateMany({
                where: { expenseId: expense.id, childId: child.id, isDeleted: false },
                data: { isDeleted: true, source: null, syncVersion: { increment: 1 } },
            });
            await (0, expense_touch_util_1.touchExpenses)(ctx.prisma, accountId, { id: expense.id });
        }
        return { entityId, status: 'success' };
    }
    if (change.operation !== 'create' && change.operation !== 'update') {
        return { entityId, status: 'error', error: 'Unknown operation' };
    }
    if (!expense || !child)
        return { entityId, status: 'error', error: 'Entity not found' };
    const share = Number(payload.share);
    if (!Number.isFinite(share) || share <= 0 || share > 1) {
        return { entityId, status: 'error', error: 'Invalid share' };
    }
    const link = await ctx.prisma.expenseChild.upsert({
        where: { expenseId_childId: { expenseId: expense.id, childId: child.id } },
        create: { expenseId: expense.id, childId: child.id, share, source: null },
        update: { share, isDeleted: false, source: null, syncVersion: { increment: 1 } },
    });
    await (0, expense_touch_util_1.touchExpenses)(ctx.prisma, accountId, { id: expense.id });
    return { entityId, status: 'success', serverId: link.id, serverVersion: link.syncVersion };
}
//# sourceMappingURL=expense-child.handler.js.map