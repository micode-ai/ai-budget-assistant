import { NotFoundException } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { assertNotOthersPrivate } from './expense-privacy.util';

/**
 * Resolve an expense addressed by either its server PK or its `clientId`
 * (mobile addresses every row by its LOCAL id) down to the server PK, while
 * enforcing account ownership. `expense_items.expenseId` is an FK to
 * `expenses.id`, so item queries MUST use the resolved PK — passing the raw
 * route param silently returns nothing for every app-created expense.
 * Mirrors the `OR:[{id},{clientId}]` lookup in `ExpenseReceiptsService.getReceiptImage`.
 *
 * Also returns `amount`, which every item write needs afterwards as the total
 * to re-derive the category split against (see `rebuildCategorySplits`).
 */
export async function resolveExpenseRow(
  prisma: Pick<PrismaClient, 'expense'>,
  accountId: string,
  id: string,
): Promise<{ id: string; amount: unknown; source: string | null }> {
  const expense = await prisma.expense.findFirst({
    where: {
      accountId,
      isDeleted: false,
      OR: [{ id }, { clientId: id }],
    },
    select: { id: true, amount: true, source: true, isPrivate: true, userId: true },
  });
  if (!expense) throw new NotFoundException('Expense not found');
  assertNotOthersPrivate(expense);
  return expense;
}
