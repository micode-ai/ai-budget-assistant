import { Prisma } from '@prisma/client';

/**
 * `Expense.receiptImage` is a 0.1-1.5 MB `Bytes` blob. A Prisma query with no
 * top-level `select` loads it for every row, and prod runs a 768 MB heap, so
 * only the dedicated receipt paths may read it (see
 * `expense-receipt-select-guard.spec.ts`).
 *
 * `EXPENSE_NO_BLOB` is every scalar column EXCEPT the blob, derived from the
 * generated enum so a new column is picked up without editing this file.
 * Spread it into a `select` next to the relations you need:
 *
 *   select: { ...EXPENSE_NO_BLOB, category: true }
 *
 * `receiptMimeType` and `receiptFingerprint` stay in: they are cheap and are
 * the "has a receipt" signal.
 */
export type ExpenseNoBlobFields = Exclude<Prisma.ExpenseScalarFieldEnum, 'receiptImage'>;

export const EXPENSE_NO_BLOB = Object.fromEntries(
  Object.values(Prisma.ExpenseScalarFieldEnum)
    .filter((k) => k !== 'receiptImage')
    .map((k) => [k, true]),
) as { [K in ExpenseNoBlobFields]: true };
