import type { Prisma } from '@prisma/client';
import { runWithoutActor } from '../../common/privacy/privacy-context';

export interface ConvertedRow {
  kind: 'expense' | 'income';
  id: string;
  converted?: boolean;
}

/** The entries `convert` hid behind this transfer (import pairing's superseded rows are not these). */
export function convertedRows(transfer: { supersededRows?: unknown }): ConvertedRow[] {
  return ((transfer.supersededRows as ConvertedRow[] | null | undefined) ?? []).filter((r) => r.converted);
}

/**
 * Brings the converted entries back, in the same transaction that removes their transfer.
 * Returns the accounts they live in: not always the transfer's two, whose accounts can be edited
 * after the conversion. The ids are the server's own, so no account filter is needed.
 */
export async function restoreConvertedRows(
  tx: Prisma.TransactionClient,
  transfer: { supersededRows?: unknown },
): Promise<string[]> {
  const accountIds = new Set<string>();
  for (const r of convertedRows(transfer)) {
    const args = {
      where: {
        id: r.id,
        // A row of a rolled-back import stays deleted.
        OR: [{ importBatchId: null }, { importBatch: { status: 'committed' } }],
      },
      data: { isDeleted: false, syncVersion: { increment: 1 } },
    };
    // The entry of a rolled-back import must not block importing that line again.
    const release = {
      where: { id: r.id, importBatch: { status: 'rolled_back' } },
      data: { externalRef: null },
    };
    const row = await runWithoutActor(async () => {
      if (r.kind === 'expense') {
        await tx.expense.updateMany(args);
        await tx.expense.updateMany(release);
        return tx.expense.findUnique({ where: { id: r.id }, select: { accountId: true } });
      }
      await tx.income.updateMany(args);
      await tx.income.updateMany(release);
      return tx.income.findUnique({ where: { id: r.id }, select: { accountId: true } });
    });
    if (row) accountIds.add(row.accountId);
  }
  return [...accountIds];
}
