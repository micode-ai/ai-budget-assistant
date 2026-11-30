import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { buildWorthItSummary, WorthItSummary } from './expense-worth-it.util';

const CHECK_IN_WINDOW_DAYS = 14;

/**
 * "Worth it?" reflection reads. The rating itself is written through the
 * normal expense create/update path (`Expense.worthIt`).
 */
@Injectable()
export class ExpenseWorthItService {
  constructor(private readonly prisma: PrismaService) {}

  /** Spend that counts as a purchase: not planned, not a debt, not a split receivable. */
  private baseWhere(accountId: string) {
    return {
      accountId,
      isDeleted: false,
      isPlanned: false,
      isDebt: false,
      isSplitReceivable: false,
    };
  }

  async getSummary(accountId: string, from?: string, to?: string): Promise<WorthItSummary> {
    const date: { gte?: Date; lte?: Date } = {};
    if (from) date.gte = new Date(from);
    if (to) date.lte = new Date(to);
    const rows = await this.prisma.expense.findMany({
      where: {
        ...this.baseWhere(accountId),
        worthIt: { not: null },
        ...(from || to ? { date } : {}),
      },
      select: {
        amount: true,
        currencyCode: true,
        worthIt: true,
        merchant: true,
        categoryId: true,
        category: { select: { name: true } },
      },
    });
    return buildWorthItSummary(
      rows.map((r) => ({
        amount: Number(r.amount),
        currencyCode: r.currencyCode,
        worthIt: r.worthIt === true,
        categoryId: r.categoryId,
        categoryName: r.category?.name ?? null,
        merchant: r.merchant,
      })),
    );
  }

  async getCheckIn(accountId: string, minAmount = 10, limit = 3) {
    const since = new Date(Date.now() - CHECK_IN_WINDOW_DAYS * 86_400_000);
    const rows = await this.prisma.expense.findMany({
      where: {
        ...this.baseWhere(accountId),
        worthIt: null,
        amount: { gte: minAmount },
        date: { gte: since },
      },
      orderBy: { amount: 'desc' },
      take: Math.min(Math.max(limit, 1), 10),
      select: {
        id: true,
        clientId: true,
        amount: true,
        currencyCode: true,
        merchant: true,
        description: true,
        date: true,
        categoryId: true,
      },
    });
    return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
  }
}
