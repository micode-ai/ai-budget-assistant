import { BadRequestException, Injectable } from '@nestjs/common';
import type { CloseOutChecklist, CloseOutDuplicateGroup } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { BillsChecklistService } from '../insights/bills-checklist.service';
import { InsightNotificationLedger } from '../insights/insight-notification-ledger.service';
import { closeOutPeriod, duplicateGroupKey, ymd } from './close-out.util';

/** `InsightNotificationLog.type` of a group the user said is not a duplicate. */
const NOT_DUPLICATE = 'closeout_not_duplicate';

@Injectable()
export class CloseOutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bills: BillsChecklistService,
    private readonly ledger: InsightNotificationLedger,
  ) {}

  async getChecklist(accountId: string, currency: string, now: Date = new Date()): Promise<CloseOutChecklist> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { monthAnchorDay: true },
    });
    const { start, end, daysLeft } = closeOutPeriod(now, account?.monthAnchorDay ?? null);

    // Rows that count as the user's own spend: planned, split-receivable, debt and E2EE rows are not.
    const base = {
      accountId,
      isDeleted: false,
      isPlanned: false,
      isSplitReceivable: false,
      isDebt: false,
      encryptedPayload: null,
    };

    const [uncategorized, duplicateGroups, bills] = await Promise.all([
      this.prisma.expense.count({ where: { ...base, categoryId: null, date: { gte: start, lte: end } } }),
      this.findDuplicates(base, start, end),
      // The bills checklist owns the "is this bill paid" rule: a payment typed by hand or captured
      // from the bank settles a series although it does not carry its id.
      this.bills.getChecklist(accountId, currency, now),
    ]);
    const missingRecurring = (bills.items ?? []).filter((b) => b.source === 'recurring' && b.status !== 'paid');

    const steps = [
      { key: 'uncategorized' as const, count: uncategorized },
      { key: 'duplicates' as const, count: duplicateGroups.length },
      { key: 'recurring_missing' as const, count: missingRecurring.length },
    ];
    return {
      periodStart: ymd(start),
      periodEnd: ymd(end),
      daysLeft,
      steps,
      duplicateGroups,
      missingRecurring,
      hasWork: steps.some((s) => s.count > 0),
    };
  }

  /** Remembers, for the whole account, that these identical records are separate purchases. */
  async keepDuplicates(accountId: string, expenseIds: string[]): Promise<void> {
    const ids = [...new Set(expenseIds)];
    const found = await this.prisma.expense.count({ where: { id: { in: ids }, accountId, isDeleted: false } });
    if (ids.length < 2 || found !== ids.length) throw new BadRequestException('Unknown expenses');
    await this.ledger.tryRecord(accountId, NOT_DUPLICATE, duplicateGroupKey(ids));
  }

  private async findDuplicates(
    base: { accountId: string; isDeleted: boolean },
    start: Date,
    end: Date,
  ): Promise<CloseOutDuplicateGroup[]> {
    const where = { ...base, date: { gte: start, lte: end } };
    // Grouped in the database, so another member's private rows never take part (the privacy
    // middleware narrows a query that groups or filters by a hidden column).
    const groups = await this.prisma.expense.groupBy({
      by: ['date', 'amount', 'currencyCode', 'merchant', 'description'],
      where,
      _count: { _all: true },
      having: { id: { _count: { gt: 1 } } },
    });
    if (groups.length === 0) return [];

    const rows = await this.prisma.expense.findMany({
      where: {
        ...where,
        OR: groups.map(({ date, amount, currencyCode, merchant, description }) => ({
          date, amount, currencyCode, merchant, description,
        })),
      },
      select: {
        id: true, date: true, amount: true, currencyCode: true, merchant: true, description: true,
        createdAt: true, user: { select: { name: true } },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'asc' }],
    });
    const byIdentity = new Map<string, typeof rows>();
    for (const r of rows) {
      const identity = JSON.stringify([ymd(r.date), Number(r.amount), r.currencyCode, r.merchant, r.description]);
      byIdentity.set(identity, [...(byIdentity.get(identity) ?? []), r]);
    }
    const found = [...byIdentity.values()]
      .filter((g) => g.length > 1)
      .map((g) => ({
        key: duplicateGroupKey(g.map((r) => r.id)),
        label: g[0].merchant || g[0].description || '',
        date: ymd(g[0].date),
        amount: Number(g[0].amount),
        currencyCode: g[0].currencyCode,
        items: g.map((r) => ({ expenseId: r.id, authorName: r.user.name, createdAt: r.createdAt.toISOString() })),
      }));

    const kept = await this.prisma.insightNotificationLog.findMany({
      where: { accountId: base.accountId, type: NOT_DUPLICATE, dedupKey: { in: found.map((g) => g.key) } },
      select: { dedupKey: true },
    });
    const keptKeys = new Set(kept.map((k) => k.dedupKey));
    return found.filter((g) => !keptKeys.has(g.key));
  }
}
