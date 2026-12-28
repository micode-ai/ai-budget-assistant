import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { currentActorId, runWithoutActor, visibleExpenseWhere } from '../../common/privacy/privacy-context';
import { convertedRows } from '../account-transfers/converted-rows.util';
import type { ImportBatchListResponse, RollbackImportBatchResponse } from '@budget/shared-types';

const ROLLBACK_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class ImportBatchesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(accountId: string, userId?: string): Promise<ImportBatchListResponse> {
    const batches = await this.prisma.importBatch.findMany({
      where: { accountId },
      orderBy: { importedAt: 'desc' },
      take: 20,
    });

    const cutoff = new Date(Date.now() - ROLLBACK_WINDOW_MS);
    const linked = await this.findLinked(batches, userId);

    return {
      batches: batches.map((b) => ({
        id: b.id,
        source: b.source,
        importedAt: b.importedAt.toISOString(),
        rowCount: b.rowCount,
        status: b.status as 'committed' | 'rolled_back',
        canRollback: b.status === 'committed' && b.importedAt >= cutoff,
        ...(b.groupId && linked.some((l) => l.groupId === b.groupId && l.id !== b.id)
          ? {
              linkedAccountNames: linked
                .filter((l) => l.groupId === b.groupId && l.id !== b.id)
                .map((l) => l.account.name),
            }
          : {}),
      })),
    };
  }

  /**
   * The other batches of the same statements, in accounts the user can still write to. Only for the
   * person who imported them: another member undoes just the batch of the account they share.
   */
  private async findLinked(batches: Array<{ userId: string; groupId: string | null }>, userId?: string) {
    const groupIds = [
      ...new Set(batches.flatMap((b) => (b.groupId && b.userId === userId ? [b.groupId] : []))),
    ];
    if (!userId || groupIds.length === 0) return [];
    return this.prisma.importBatch.findMany({
      where: {
        groupId: { in: groupIds },
        userId,
        status: 'committed',
        importedAt: { gte: new Date(Date.now() - ROLLBACK_WINDOW_MS) },
        account: { ...LIVE_ACCOUNT, members: { some: { userId, role: { not: 'viewer' } } } },
      },
      select: { id: true, accountId: true, groupId: true, account: { select: { name: true } } },
    });
  }

  /** Undoes the batch and, for the person who imported it, the rest of the same statement. */
  async rollback(accountId: string, batchId: string, userId?: string): Promise<RollbackImportBatchResponse> {
    const batch = await this.prisma.importBatch.findFirst({
      where: { id: batchId, accountId },
    });

    if (!batch) throw new NotFoundException('Import batch not found');
    if (batch.status === 'rolled_back') throw new ForbiddenException('Already rolled back');

    const cutoff = new Date(Date.now() - ROLLBACK_WINDOW_MS);
    if (batch.importedAt < cutoff) {
      throw new ForbiddenException('Rollback window expired (30 days)');
    }

    const linked = (await this.findLinked([batch], userId)).filter((l) => l.id !== batchId);
    let rolledBack = await this.rollbackOne(accountId, batchId);
    for (const l of linked) rolledBack += await this.rollbackOne(l.accountId, l.id);
    return { rolledBack };
  }

  private async rollbackOne(accountId: string, batchId: string): Promise<number> {
    // Soft-delete all transactions and NULL out externalRef so re-import works cleanly
    // Own-account transfers paired during this import roll back with it: the
    // transfer is soft-deleted and the rows it superseded are restored.
    const transfers = await this.prisma.accountTransfer.findMany({
      where: { importBatchId: batchId, isDeleted: false },
      select: { id: true, supersededRows: true },
    });
    const restore = { expense: [] as string[], income: [] as string[] };
    for (const t of transfers) {
      for (const r of (t.supersededRows as Array<{ kind: 'expense' | 'income'; id: string }> | null) ?? []) {
        if (r.kind === 'expense' || r.kind === 'income') restore[r.kind].push(r.id);
      }
    }

    // An entry of this batch that was converted into a transfer which SURVIVES the rollback (it
    // carries another batch) keeps its bank reference, or a re-import would count the money twice.
    const surviving = await this.prisma.accountTransfer.findMany({
      where: {
        isDeleted: false,
        AND: [
          { OR: [{ fromAccountId: accountId }, { toAccountId: accountId }] },
          { OR: [{ importBatchId: null }, { importBatchId: { not: batchId } }] },
        ],
      },
      select: { supersededRows: true },
    });
    const kept = surviving.flatMap((t) => convertedRows(t).map((r) => r.id));
    const notKept = kept.length ? { id: { notIn: kept } } : {};

    // The restore must reach another member's private expense too, so the author-only write guard is
    // off here and the one write it is meant for, deleting this batch's expenses, names it itself.
    const own = currentActorId() ? visibleExpenseWhere() : {};
    const [expenses, incomes, exchanges, transferRows] = await runWithoutActor(() => this.prisma.$transaction([
      this.prisma.expense.updateMany({
        where: { importBatchId: batchId, accountId, ...notKept, ...own },
        data: { isDeleted: true, externalRef: null },
      }),
      this.prisma.income.updateMany({
        where: { importBatchId: batchId, accountId, ...notKept },
        data: { isDeleted: true, externalRef: null },
      }),
      this.prisma.currencyExchange.updateMany({
        where: { importBatchId: batchId, accountId },
        data: { isDeleted: true, externalRef: null },
      }),
      this.prisma.accountTransfer.updateMany({
        where: { importBatchId: batchId, isDeleted: false },
        data: { isDeleted: true, syncVersion: { increment: 1 } },
      }),
      this.prisma.expense.updateMany({
        where: {
          id: { in: restore.expense },
          // A converted entry of THIS batch stays deleted; a hand-entered one comes back.
          OR: [{ importBatchId: null }, { importBatchId: { not: batchId }, importBatch: { status: 'committed' } }],
        },
        data: { isDeleted: false, syncVersion: { increment: 1 } },
      }),
      this.prisma.income.updateMany({
        where: {
          id: { in: restore.income },
          // A converted entry of THIS batch stays deleted; a hand-entered one comes back.
          OR: [{ importBatchId: null }, { importBatchId: { not: batchId }, importBatch: { status: 'committed' } }],
        },
        data: { isDeleted: false, syncVersion: { increment: 1 } },
      }),
      // An entry whose own import was rolled back earlier stays deleted, but frees its bank line.
      this.prisma.expense.updateMany({
        where: { id: { in: restore.expense }, importBatch: { status: 'rolled_back' } },
        data: { externalRef: null },
      }),
      this.prisma.income.updateMany({
        where: { id: { in: restore.income }, importBatch: { status: 'rolled_back' } },
        data: { externalRef: null },
      }),
    ]));

    await this.prisma.importBatch.update({
      where: { id: batchId },
      data: { status: 'rolled_back' },
    });

    return expenses.count + incomes.count + exchanges.count + transferRows.count;
  }

  async createBatch(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    data: { accountId: string; userId: string; source: string; groupId?: string },
  ): Promise<string> {
    const batch = await tx.importBatch.create({
      data: {
        accountId: data.accountId,
        userId: data.userId,
        source: data.source,
        groupId: data.groupId ?? null,
        rowCount: 0,
        status: 'committed',
      },
    });
    return batch.id;
  }

  async finalizeBatch(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    batchId: string,
    rowCount: number,
  ): Promise<void> {
    await tx.importBatch.update({
      where: { id: batchId },
      data: { rowCount },
    });
  }
}
