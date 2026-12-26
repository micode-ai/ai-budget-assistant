/**
 * Pure side of "attach a shared file to a transaction I already have"
 * (docs/contracts/attach-shared-file-to-existing-transaction.md).
 */
import type { Expense, Income } from '@budget/shared-types';
import { isHiddenExpense } from '@/features/expenses/privateExpense';
import { transactionDay } from '@/features/analytics/localDayKey';
import { EXPENSE_DOCUMENTS_MAX } from '@/features/receipt/expenseDocuments';

export interface AttachTarget {
  kind: 'expense' | 'income';
  id: string;
  /** Merchant, description or category name; empty when the row has none. */
  title: string;
  amount: number;
  currencyCode: string;
  date: Date;
  /** Kept for the income paperclip mark. */
  income?: Income;
}

export const ATTACH_LIST_LIMIT = 30;

/** Rows of this account that can take a file, newest first. */
export function buildAttachTargets(input: {
  expenses: Expense[];
  incomes: Income[];
  viewerId: string | undefined;
  accountId: string | null;
}): AttachTarget[] {
  const { viewerId, accountId } = input;
  const out: AttachTarget[] = [];
  for (const e of input.expenses) {
    if (e.accountId !== accountId || e.isDeleted || isHiddenExpense(e, viewerId)) continue;
    out.push({
      kind: 'expense',
      id: e.id,
      title: e.merchant || e.description || e.category?.name || '',
      amount: e.amount,
      currencyCode: e.currencyCode,
      date: transactionDay(e.date),
    });
  }
  for (const i of input.incomes) {
    // Only the member who added an income may attach to it (the server refuses anyone else).
    if (i.accountId !== accountId || i.isDeleted || i.userId !== viewerId) continue;
    out.push({
      kind: 'income',
      id: i.id,
      title: i.description || i.category?.name || '',
      amount: i.amount,
      currencyCode: i.currencyCode,
      date: transactionDay(i.date),
      income: i,
    });
  }
  return out.sort((a, b) => b.date.getTime() - a.date.getTime());
}

/** Matches the title or the amount ("123,4" finds 123.40). The search covers every row, not the shown page. */
export function filterAttachTargets(
  targets: AttachTarget[],
  query: string,
  limit = ATTACH_LIST_LIMIT,
): AttachTarget[] {
  const q = query.trim().toLowerCase();
  if (!q) return targets.slice(0, limit);
  const number = q.replace(/\s/g, '').replace(',', '.');
  const isNumber = /^\d+(\.\d*)?$/.test(number);
  return targets
    .filter((t) => t.title.toLowerCase().includes(q) || (isNumber && t.amount.toFixed(2).includes(number)))
    .slice(0, limit);
}

/** How many of the shared files fit next to what the transaction already holds. */
export function planAttach(
  fileCount: number,
  existingCount: number,
  max = EXPENSE_DOCUMENTS_MAX,
): { attach: number; skipped: number } {
  const attach = Math.max(0, Math.min(fileCount, max - existingCount));
  return { attach, skipped: fileCount - attach };
}
