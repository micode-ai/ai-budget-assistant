import { Injectable } from '@nestjs/common';
import type { CloseOutChecklist } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { closeOutPeriod, countMissingRecurring, ymd } from './close-out.util';

@Injectable()
export class CloseOutService {
  constructor(private readonly prisma: PrismaService) {}

  async getChecklist(accountId: string, now: Date = new Date()): Promise<CloseOutChecklist> {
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

    const [uncategorized, dupGroups, templates] = await Promise.all([
      this.prisma.expense.count({ where: { ...base, categoryId: null, date: { gte: start, lte: end } } }),
      this.prisma.expense.groupBy({
        by: ['date', 'amount', 'currencyCode', 'merchant', 'description'],
        where: { ...base, date: { gte: start, lte: end } },
        _count: { _all: true },
        having: { id: { _count: { gt: 1 } } },
      }),
      this.prisma.expense.groupBy({
        by: ['recurringId'],
        where: { ...base, isRecurring: true, recurringPeriod: 'monthly', recurringId: { not: null }, date: { lte: end } },
        _max: { date: true },
      }),
    ]);

    const latest: { recurringId: string; date: Date }[] = [];
    for (const t of templates) {
      if (t.recurringId && t._max.date) latest.push({ recurringId: t.recurringId, date: t._max.date });
    }

    const steps = [
      { key: 'uncategorized' as const, count: uncategorized },
      { key: 'duplicates' as const, count: dupGroups.length },
      { key: 'recurring_missing' as const, count: countMissingRecurring(latest, start, end) },
    ];
    return {
      periodStart: ymd(start),
      periodEnd: ymd(end),
      daysLeft,
      steps,
      hasWork: steps.some((s) => s.count > 0),
    };
  }
}
