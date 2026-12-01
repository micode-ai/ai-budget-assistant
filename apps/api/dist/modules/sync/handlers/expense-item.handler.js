"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processExpenseItemChange = processExpenseItemChange;
const expense_category_resolver_util_1 = require("../../expenses/expense-category-resolver.util");
const expense_touch_util_1 = require("../../expenses/expense-touch.util");
const child_resolver_util_1 = require("../../children/child-resolver.util");
async function processExpenseItemChange(ctx, accountId, userId, change) {
    const { operation, payload, clientVersion, entityId } = change;
    if (payload.expenseId) {
        const parentExpense = await ctx.prisma.expense.findFirst({
            where: { id: payload.expenseId, accountId },
        });
        if (!parentExpense) {
            return { entityId, status: 'error', error: 'Parent expense not found' };
        }
    }
    const resolvedCategoryId = payload.categoryId !== undefined
        ? await (0, expense_category_resolver_util_1.resolveExpenseCategoryId)(ctx.prisma, payload.categoryId, accountId)
        : undefined;
    const resolvedChildId = await (0, child_resolver_util_1.resolveChildIdForWrite)(ctx.prisma, accountId, payload.childId);
    const existing = await ctx.prisma.expenseItem.findFirst({
        where: { id: entityId, expense: { accountId } },
    });
    if (operation === 'create') {
        if (existing) {
            if (existing.syncVersion !== clientVersion) {
                return { entityId, status: 'conflict', serverVersion: existing.syncVersion, serverData: existing };
            }
            return { entityId, status: 'success', serverId: existing.id, serverVersion: existing.syncVersion };
        }
        const created = await ctx.prisma.expenseItem.create({
            data: {
                id: entityId,
                expenseId: payload.expenseId,
                description: payload.description,
                canonicalName: payload.canonicalName ?? null,
                categoryId: resolvedCategoryId ?? null,
                childId: resolvedChildId ?? null,
                quantity: payload.quantity ?? 1,
                unitPrice: payload.unitPrice ?? 0,
                totalPrice: payload.totalPrice,
                sortOrder: payload.sortOrder ?? 0,
                encryptedPayload: change.encryptedPayload,
                encryptionKeyVersion: change.encryptionKeyVersion,
            },
        });
        await (0, expense_touch_util_1.touchExpenses)(ctx.prisma, accountId, { id: created.expenseId });
        return { entityId, status: 'success', serverId: created.id, serverVersion: created.syncVersion };
    }
    if (!existing) {
        return { entityId, status: 'error', error: 'Entity not found' };
    }
    if (existing.syncVersion !== clientVersion) {
        return { entityId, status: 'conflict', serverVersion: existing.syncVersion, serverData: existing };
    }
    if (operation === 'update') {
        const updated = await ctx.prisma.expenseItem.update({
            where: { id: entityId },
            data: {
                description: payload.description,
                canonicalName: payload.canonicalName ?? null,
                categoryId: resolvedCategoryId,
                childId: resolvedChildId,
                quantity: payload.quantity,
                unitPrice: payload.unitPrice,
                totalPrice: payload.totalPrice,
                sortOrder: payload.sortOrder,
                encryptedPayload: change.encryptedPayload,
                encryptionKeyVersion: change.encryptionKeyVersion,
                syncVersion: { increment: 1 },
            },
        });
        await (0, expense_touch_util_1.touchExpenses)(ctx.prisma, accountId, { id: existing.expenseId });
        return { entityId, status: 'success', serverVersion: updated.syncVersion };
    }
    if (operation === 'delete') {
        await ctx.prisma.expenseItem.update({
            where: { id: entityId },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
        await (0, expense_touch_util_1.touchExpenses)(ctx.prisma, accountId, { id: existing.expenseId });
        return { entityId, status: 'success' };
    }
    return { entityId, status: 'error', error: 'Invalid operation' };
}
//# sourceMappingURL=expense-item.handler.js.map