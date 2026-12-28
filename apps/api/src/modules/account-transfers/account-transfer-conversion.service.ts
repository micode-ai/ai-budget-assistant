import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  ConvertBlocker,
  ConvertCandidate,
  ConvertLoss,
  ConvertRowKind,
  ConvertToTransferPreview,
} from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { currentViewerId } from '../../common/privacy/privacy-context';
import { invalidateExpenseChatCache } from '../expenses/expense-cache.util';
import { AnomalyService } from '../anomaly/anomaly.service';
import { convertedRows, restoreConvertedRows } from './converted-rows.util';
import { ConvertPreviewQueryDto, ConvertToTransferDto } from './dto';

const WINDOW_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

interface Row {
  id: string;
  kind: ConvertRowKind;
  accountId: string;
  date: Date;
  amount: number;
  currencyCode: string;
  description: string | null;
  isPrivate: boolean;
  importBatchId: string | null;
  blocker: ConvertBlocker | null;
  losses: ConvertLoss[];
}

/**
 * Turns an already saved expense or income into an `AccountTransfer`. The original row is only
 * soft-deleted: it keeps its `externalRef` (so a repeat import does not recreate it), its receipt
 * and tags, and undo brings it back.
 */
@Injectable()
export class AccountTransferConversionService {
  private readonly logger = new Logger(AccountTransferConversionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly anomaly: AnomalyService,
  ) {}

  async preview(
    accountId: string,
    userId: string,
    query: ConvertPreviewQueryDto,
  ): Promise<ConvertToTransferPreview> {
    await this.assertAccounts(userId, accountId, query.otherAccountId);
    const row = await this.loadRow(accountId, query.kind, query.rowId);
    if (!row) throw new NotFoundException('Transaction not found');
    return {
      blocker: row.blocker,
      losses: row.losses,
      direction: row.kind === 'expense' ? 'out' : 'in',
      amount: row.amount,
      currencyCode: row.currencyCode,
      date: isoDay(row.date),
      candidates: row.blocker ? [] : await this.findCandidates(row, query.otherAccountId),
    };
  }

  async convert(accountId: string, userId: string, dto: ConvertToTransferDto) {
    await this.assertAccounts(userId, accountId, dto.otherAccountId);

    // A retry of a lost response: same localId, the row is already gone.
    const key = { userId_clientId: { userId, clientId: dto.localId } };
    const already = await this.prisma.accountTransfer.findUnique({ where: key });
    if (already) return already;

    const row = await this.loadRow(accountId, dto.kind, dto.rowId);
    if (!row) throw new NotFoundException('Transaction not found');
    if (row.blocker) throw blocked(row.blocker);

    let counterpart: Row | null = null;
    if (dto.counterpartId) {
      counterpart = await this.loadRow(dto.otherAccountId, opposite(row.kind), dto.counterpartId);
      if (!counterpart || counterpart.blocker || counterpart.isPrivate || !pairs(row, counterpart)) {
        throw new BadRequestException({ code: 'CONVERT_BAD_COUNTERPART', message: 'That entry cannot be merged' });
      }
    }

    const otherCurrency = counterpart?.currencyCode ?? dto.otherCurrency ?? row.currencyCode;
    const otherAmount =
      counterpart?.amount ??
      (otherCurrency === row.currencyCode ? (dto.otherAmount ?? row.amount) : dto.otherAmount);
    if (!otherAmount || otherAmount <= 0) {
      throw new BadRequestException({ code: 'CONVERT_AMOUNT_REQUIRED', message: 'Enter the received amount' });
    }

    const out = row.kind === 'expense';
    const from = out
      ? { accountId, currency: row.currencyCode, amount: row.amount }
      : { accountId: dto.otherAccountId, currency: otherCurrency, amount: otherAmount };
    const to = out
      ? { accountId: dto.otherAccountId, currency: otherCurrency, amount: otherAmount }
      : { accountId, currency: row.currencyCode, amount: row.amount };
    // The money left on the outgoing entry's day.
    const date = !out && counterpart ? counterpart.date : row.date;
    const rows = counterpart ? [row, counterpart] : [row];
    // A private entry's text must not reach the other account's members.
    const notes = row.isPrivate ? undefined : row.description?.slice(0, 500) || undefined;

    const transfer = await this.prisma.$transaction(async (tx) => {
      for (const r of rows) {
        const args = {
          where: { id: r.id, accountId: r.accountId, isDeleted: false },
          data: { isDeleted: true, syncVersion: { increment: 1 } },
        };
        const { count } =
          r.kind === 'expense' ? await tx.expense.updateMany(args) : await tx.income.updateMany(args);
        if (count !== 1) {
          throw new ConflictException({ code: 'CONVERT_ROW_GONE', message: 'The entry was changed, reload it' });
        }
      }
      return tx.accountTransfer.create({
        data: {
          userId,
          clientId: dto.localId,
          fromAccountId: from.accountId,
          fromCurrency: from.currency,
          fromAmount: from.amount,
          toAccountId: to.accountId,
          toCurrency: to.currency,
          toAmount: to.amount,
          exchangeRate: Math.round((to.amount / from.amount) * 1e6) / 1e6,
          date,
          notes,
          countAsIncome: false,
          importBatchId: row.importBatchId ?? counterpart?.importBatchId ?? null,
          supersededRows: rows.map((r) => ({ kind: r.kind, id: r.id, converted: true })),
        },
      });
    });

    this.afterChange(rows.map((r) => r.accountId));
    for (const r of rows) {
      if (r.kind === 'expense') void this.anomaly.dismissForExpense(r.accountId, r.id);
    }
    return transfer;
  }

  async undo(accountId: string, userId: string, id: string) {
    const transfer = await this.prisma.accountTransfer.findFirst({
      where: {
        isDeleted: false,
        AND: [
          { OR: [{ id }, { clientId: id }] },
          { OR: [{ fromAccountId: accountId }, { toAccountId: accountId }] },
        ],
      },
    });
    if (!transfer) throw new NotFoundException('Transfer not found');
    // Import-paired transfers also keep superseded rows, but their other side was never saved:
    // "undoing" one here would lose it. Those are undone by rolling the import back.
    if (convertedRows(transfer).length === 0) {
      throw new BadRequestException({ code: 'NOT_A_CONVERSION', message: 'This transfer was not made from an entry' });
    }
    await this.assertAccounts(userId, transfer.fromAccountId, transfer.toAccountId);

    const restoredIn = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.accountTransfer.updateMany({
        where: { id: transfer.id, isDeleted: false },
        data: { isDeleted: true, syncVersion: { increment: 1 } },
      });
      return count === 1 ? restoreConvertedRows(tx, transfer) : [];
    });

    this.afterChange([transfer.fromAccountId, transfer.toAccountId, ...restoredIn]);
    return { success: true };
  }

  private afterChange(accountIds: string[]) {
    for (const accountId of new Set(accountIds)) {
      // Covers the chat, user-context and chart caches.
      invalidateExpenseChatCache(this.cache, accountId).catch(
        logFireAndForget(this.logger, 'AccountTransferConversionService.invalidateCache'),
      );
    }
  }

  /** Both accounts: a live, unarchived account the caller may write to. */
  private async assertAccounts(userId: string, accountId: string, otherAccountId: string) {
    if (accountId === otherAccountId) {
      throw new BadRequestException('Cannot transfer to the same account');
    }
    for (const id of [accountId, otherAccountId]) {
      const m = await this.prisma.accountMember.findUnique({
        where: { accountId_userId: { accountId: id, userId } },
        select: { role: true, account: { select: { deletedAt: true, archivedAt: true } } },
      });
      if (!m || m.account?.deletedAt) throw new ForbiddenException('You must be a member of both accounts');
      if (m.account?.archivedAt) {
        throw new ForbiddenException({ code: 'ACCOUNT_ARCHIVED', message: 'This account is archived' });
      }
      if (m.role === 'viewer') throw new ForbiddenException('You have view-only access');
    }
  }

  private async loadRow(accountId: string, kind: ConvertRowKind, rowId: string): Promise<Row | null> {
    const where = { accountId, isDeleted: false, OR: [{ id: rowId }, { clientId: rowId }] };
    return kind === 'expense' ? this.loadExpense(where) : this.loadIncome(where);
  }

  private async loadExpense(where: object): Promise<Row | null> {
    const e = await this.prisma.expense.findFirst({
      where,
      select: {
        id: true, accountId: true, userId: true, date: true, amount: true, currencyCode: true,
        description: true, merchant: true, importBatchId: true, isPrivate: true, isPlanned: true,
        isDebt: true, isDebtRepayment: true, relatedDebtIncomeId: true, isSplitReceivable: true,
        isRecurring: true, encryptedPayload: true, source: true, groupExpenseId: true,
        receiptUrl: true, receiptMimeType: true,
        fuelLog: { select: { id: true } },
        utilityReading: { select: { id: true } },
        vehicleCost: { select: { id: true } },
        petCost: { select: { id: true } },
        purchaseRequest: { select: { id: true } },
        groupCashLink: { select: { id: true } },
        _count: {
          select: {
            shares: true,
            splitParticipants: true,
            refunds: { where: { isDeleted: false } },
            items: { where: { isDeleted: false } },
            documents: true,
            expenseTags: { where: { isDeleted: false } },
            projectExpenses: { where: { isDeleted: false } },
          },
        },
      },
    });
    if (!e) return null;
    const installment = await this.prisma.installmentPayment.findFirst({
      where: { expenseId: e.id },
      select: { id: true },
    });
    const amount = Number(e.amount);
    const blocker: ConvertBlocker | null =
      e.isPrivate && e.userId !== currentViewerId() ? 'private'
      : e.encryptedPayload != null ? 'encrypted'
      : e.isPlanned ? 'planned'
      : e.isDebt || e.isDebtRepayment || e.relatedDebtIncomeId ? 'debt'
      : e.isSplitReceivable || e._count.splitParticipants > 0 || e._count.shares > 0 ? 'split'
      : e.source === 'group' || e.groupExpenseId || e.groupCashLink ? 'group'
      : e.isRecurring ? 'recurring'
      : installment || e._count.refunds > 0 || e.purchaseRequest || e.fuelLog || e.utilityReading ||
        e.vehicleCost || e.petCost ? 'linked'
      : !(amount > 0) ? 'amount'
      : null;
    const losses: ConvertLoss[] = [];
    // `receiptMimeType` is set with the stored file; the bytes are not loaded.
    if (e.receiptUrl || e.receiptMimeType) losses.push('receipt');
    if (e._count.documents > 0) losses.push('documents');
    if (e._count.items > 0) losses.push('items');
    if (e._count.expenseTags > 0) losses.push('tags');
    if (e._count.projectExpenses > 0) losses.push('project');
    return {
      id: e.id, kind: 'expense', accountId: e.accountId, date: e.date, amount,
      currencyCode: e.currencyCode, description: e.description || e.merchant,
      isPrivate: e.isPrivate, importBatchId: e.importBatchId, blocker, losses,
    };
  }

  private async loadIncome(where: object): Promise<Row | null> {
    const i = await this.prisma.income.findFirst({
      where,
      select: {
        id: true, accountId: true, date: true, amount: true, currencyCode: true, description: true,
        importBatchId: true, isDebt: true, isDebtRepayment: true, relatedDebtExpenseId: true,
        isSplitReceivable: true, encryptedPayload: true, refundOfExpenseId: true,
        childBenefitChildId: true,
        linkedTransfer: { select: { id: true } },
        insuranceClaim: { select: { id: true } },
        groupCashLink: { select: { id: true } },
        _count: {
          select: {
            documents: true,
            incomeTags: { where: { isDeleted: false } },
            projectIncomes: { where: { isDeleted: false } },
          },
        },
      },
    });
    if (!i) return null;
    const amount = Number(i.amount);
    const blocker: ConvertBlocker | null =
      i.encryptedPayload != null ? 'encrypted'
      : i.isDebt || i.isDebtRepayment || i.relatedDebtExpenseId ? 'debt'
      : i.isSplitReceivable ? 'split'
      : i.groupCashLink ? 'group'
      : i.refundOfExpenseId || i.childBenefitChildId || i.linkedTransfer || i.insuranceClaim ? 'linked'
      : !(amount > 0) ? 'amount'
      : null;
    const losses: ConvertLoss[] = [];
    if (i._count.documents > 0) losses.push('documents');
    if (i._count.incomeTags > 0) losses.push('tags');
    if (i._count.projectIncomes > 0) losses.push('project');
    return {
      id: i.id, kind: 'income', accountId: i.accountId, date: i.date, amount,
      currencyCode: i.currencyCode, description: i.description,
      isPrivate: false, importBatchId: i.importBatchId, blocker, losses,
    };
  }

  private async findCandidates(row: Row, otherAccountId: string): Promise<ConvertCandidate[]> {
    const kind = opposite(row.kind);
    const where = {
      accountId: otherAccountId,
      isDeleted: false,
      amount: row.amount,
      currencyCode: row.currencyCode,
      date: {
        gte: new Date(row.date.getTime() - WINDOW_DAYS * DAY_MS),
        lte: new Date(row.date.getTime() + WINDOW_DAYS * DAY_MS),
      },
    };
    const ids =
      kind === 'expense'
        ? await this.prisma.expense.findMany({ where, select: { id: true }, take: 10 })
        : await this.prisma.income.findMany({ where, select: { id: true }, take: 10 });
    const loaded = await Promise.all(ids.map(({ id }) => this.loadRow(otherAccountId, kind, id)));
    return loaded
      .filter((c): c is Row => !!c && !c.blocker && !c.isPrivate)
      .sort((a, b) => distance(row, a) - distance(row, b))
      .map((c) => ({
        id: c.id,
        kind: c.kind,
        date: isoDay(c.date),
        amount: c.amount,
        currencyCode: c.currencyCode,
        description: c.description,
        losses: c.losses,
      }));
  }
}

const opposite = (kind: ConvertRowKind): ConvertRowKind => (kind === 'expense' ? 'income' : 'expense');
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const distance = (a: Row, b: Row) => Math.abs(a.date.getTime() - b.date.getTime());
const pairs = (row: Row, other: Row) =>
  row.currencyCode === other.currencyCode &&
  Math.round(row.amount * 100) === Math.round(other.amount * 100) &&
  distance(row, other) <= WINDOW_DAYS * DAY_MS;

const blocked = (blocker: ConvertBlocker) =>
  new BadRequestException({ code: 'CONVERT_BLOCKED', blocker, message: 'This entry cannot become a transfer' });
