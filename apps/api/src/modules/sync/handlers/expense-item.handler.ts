import { currentActorId } from '../../../common/privacy/privacy-context';
import type { SyncChange } from '@budget/shared-types';
import { resolveExpenseCategoryId } from '../../expenses/expense-category-resolver.util';
import { touchExpenses } from '../../expenses/expense-touch.util';
import { resolveChildIdForWrite } from '../../children/child-resolver.util';
import { SyncHandlerContext, SyncResult } from '../sync-types';

export async function processExpenseItemChange(
  ctx: SyncHandlerContext,
  accountId: string,
  userId: string,
  change: Extract<SyncChange, { entityType: 'expense_item' }>,
): Promise<SyncResult> {
  const { operation, payload, clientVersion, entityId } = change;

  // Verify that the parent expense belongs to this account
  if (payload.expenseId) {
    const parentExpense = await ctx.prisma.expense.findFirst({
      where: { id: payload.expenseId, accountId },
      select: { id: true },
    });
    if (!parentExpense) {
      return { entityId, status: 'error', error: 'Parent expense not found' };
    }
  }

  // The client addresses a category by its own local id — resolve it the
  // same way ExpensesService.create/update do (resolveExpenseCategoryId),
  // so an item created or edited offline doesn't lose its category on sync.
  // `undefined` when the payload omits categoryId at all (leave the column
  // untouched on update); mirrors ExpensesService.update's own
  // `dto.categoryId !== undefined ? ... : undefined` pattern.
  const resolvedCategoryId = payload.categoryId !== undefined
    ? await resolveExpenseCategoryId(ctx.prisma, payload.categoryId, accountId)
    : undefined;

  // Child costs: the device sends its own child id (clientId) or the server PK.
  // Tri-state like categoryId — `null` clears, absent leaves, and an id that does
  // not resolve in this account leaves the column alone on update (null on create).
  const resolvedChildId = await resolveChildIdForWrite(ctx.prisma, accountId, payload.childId);

  // Scoped through the parent expense: an item id from another account must read as missing, never
  // be updated, deleted, or returned as conflict serverData.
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

    const parent = await ctx.prisma.expense?.findFirst({
      where: { id: payload.expenseId, accountId },
      select: { isPrivate: true, userId: true },
    });
    if (parent?.isPrivate && parent.userId !== currentActorId()) {
      return { entityId, status: 'error', error: 'Entity not found' };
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

    // Only a child row changed; bump the parent so change feeds re-deliver it (expense-touch.util.ts).
    await touchExpenses(ctx.prisma, accountId, { id: created.expenseId });

    // ABA-642: no community-price contribution here. Only a signed scan token handed
    // back on expense create can contribute (ExpenseCreatedHooksService), so an item
    // created or edited through sync can never vote or rewrite a vote.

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
    await touchExpenses(ctx.prisma, accountId, { id: existing.expenseId });
    return { entityId, status: 'success', serverVersion: updated.syncVersion };
  }

  if (operation === 'delete') {
    await ctx.prisma.expenseItem.update({
      where: { id: entityId },
      data: { isDeleted: true, syncVersion: { increment: 1 } },
    });
    await touchExpenses(ctx.prisma, accountId, { id: existing.expenseId });
    return { entityId, status: 'success' };
  }

  return { entityId, status: 'error', error: 'Invalid operation' };
}
