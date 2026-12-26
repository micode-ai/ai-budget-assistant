import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { digestPeriodsEndingYesterday } from './monthly-digest-period.util';
import { DEFAULT_PAGINATE_BATCH_SIZE, paginateById } from '../../common/utils/paginate';

@Injectable()
export class ReportSchedulerService {
  private readonly logger = new Logger(ReportSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  /**
   * Convert an amount from one currency to a target currency using rates.
   * If currencies match, returns original amount. If no rate found, returns original (best effort).
   */
  private convertAmount(
    amount: number,
    fromCurrency: string,
    targetCurrency: string,
    rates: Record<string, number>,
  ): number {
    if (fromCurrency === targetCurrency || amount === 0) return amount;
    // rates are based on targetCurrency as base, so rate = how many units of fromCurrency per 1 targetCurrency
    // To convert fromCurrency → targetCurrency: amount / rates[fromCurrency]
    const rate = rates[fromCurrency];
    if (!rate || rate === 0) {
      this.logger.warn(`No exchange rate for ${fromCurrency} → ${targetCurrency}, using raw amount`);
      return amount;
    }
    return amount / rate;
  }

  /**
   * Sum grouped amounts (by currency) converting each to the target currency.
   */
  private async sumWithConversion(
    groups: Array<{ currencyCode: string; _sum: { amount: any } }>,
    targetCurrency: string,
    rates: Record<string, number>,
  ): Promise<number> {
    let total = 0;
    for (const group of groups) {
      const raw = Number(group._sum.amount || 0);
      total += this.convertAmount(raw, group.currencyCode, targetCurrency, rates);
    }
    return total;
  }


  /** Rates for the account currency; an FX outage degrades to raw amounts, with a warning. */
  private async loadRates(currencyCode: string): Promise<Record<string, number>> {
    try {
      const rateData = await this.exchangeRateService.getRates(currencyCode);
      return rateData.rates;
    } catch (error) {
      this.logger.warn(
        `Could not fetch exchange rates for ${currencyCode}, sums may be inaccurate: ${error instanceof Error ? error.message : error}`,
      );
      return {};
    }
  }

  private async sumFor(model: 'expense' | 'income', accountId: string, currencyCode: string, rates: Record<string, number>, from: Date, to: Date): Promise<number> {
    const args = {
      by: ['currencyCode' as const],
      where: { accountId, isDeleted: false, ...EXCLUDE_SPLIT_RECEIVABLE, date: { gte: from, lte: to } },
      _sum: { amount: true as const },
    };
    const groups = model === 'expense' ? await this.prisma.expense.groupBy(args) : await this.prisma.income.groupBy(args);
    return this.sumWithConversion(groups, currencyCode, rates);
  }

  /**
   * Totals, savings rate and top-5 categories for one account and period. Shared by the weekly and
   * monthly paths. `prev` (optional) adds the previous period's totals for the monthly change figures.
   */
  private async buildAccountStats(
    account: { id: string; currencyCode: string },
    period: { start: Date; end: Date },
    prev?: { start: Date; end: Date },
  ) {
    const rates = await this.loadRates(account.currencyCode);
    const cur = account.currencyCode;
    const [totalExpenses, totalIncome] = await Promise.all([
      this.sumFor('expense', account.id, cur, rates, period.start, period.end),
      this.sumFor('income', account.id, cur, rates, period.start, period.end),
    ]);
    const [prevTotalExpenses, prevTotalIncome] = prev
      ? await Promise.all([
          this.sumFor('expense', account.id, cur, rates, prev.start, prev.end),
          this.sumFor('income', account.id, cur, rates, prev.start, prev.end),
        ])
      : [0, 0];

    const savingsRate = totalIncome > 0
      ? Math.max(-100, ((totalIncome - totalExpenses) / totalIncome) * 100)
      : (totalExpenses > 0 ? -100 : 0);

    // Top categories — group by category AND currency, then convert and re-aggregate
    const categoryBreakdownRaw = await this.prisma.expense.groupBy({
      by: ['categoryId', 'currencyCode'],
      where: { accountId: account.id, isDeleted: false, ...EXCLUDE_SPLIT_RECEIVABLE, date: { gte: period.start, lte: period.end } },
      _sum: { amount: true },
    });
    const categoryTotals = new Map<string, number>();
    for (const row of categoryBreakdownRaw) {
      const catId = row.categoryId || '';
      const converted = this.convertAmount(Number(row._sum.amount || 0), row.currencyCode, cur, rates);
      categoryTotals.set(catId, (categoryTotals.get(catId) || 0) + converted);
    }
    const sortedCategories = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const categoryIds = sortedCategories.map(([id]) => id).filter(Boolean);
    const categoryNames = await this.prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true },
    });
    const nameMap = new Map(categoryNames.map(c => [c.id, c.name]));
    const topCategories = sortedCategories.map(([catId, amount]) => ({
      name: nameMap.get(catId) || 'Uncategorized',
      amount,
      percentage: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
    }));

    return { totalExpenses, totalIncome, prevTotalExpenses, prevTotalIncome, savingsRate, topCategories };
  }

  private readonly userInclude = {
    subscription: true,
    accountMembers: {
      where: { account: LIVE_ACCOUNT },
      include: {
        account: { select: { id: true, name: true, currencyCode: true, encryptionTier: true, monthAnchorDay: true } },
      },
    },
  } as const;

  // Runs every day at 08:00 UTC — process weekly emails
  @Cron('0 8 * * *')
  async processWeeklyEmails() {
    const today = new Date().getDay(); // 0=Sun, 1=Mon, ...
    let processed = 0;

    // The sweep sends mail but mutates nothing the where-clause reads, so id-cursor paging is stable.
    const pages = paginateById((cursor) =>
      this.prisma.user.findMany({
        where: {
          weeklyEmailEnabled: true,
          weeklyEmailDay: today,
          isActive: true,
          ...(cursor ? { id: { gt: cursor } } : {}),
        },
        include: this.userInclude,
        take: DEFAULT_PAGINATE_BATCH_SIZE,
        orderBy: { id: 'asc' },
      }),
    );
    for await (const page of pages) {
      for (const user of page) {
        processed += 1;
        // Business tier only
        if (user.subscription?.tier !== 'business') continue;
        try {
          await this.sendWeeklyEmailsForUser(user);
        } catch (error) {
          this.logger.warn(`Weekly email failed for user ${user.id}: ${error}`);
        }
      }
    }
    this.logger.log(`Processed weekly emails for ${processed} users`);
  }

  async processWeeklyEmailsForUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: this.userInclude,
    });

    if (!user || !user.weeklyEmailEnabled) {
      this.logger.warn(`trigger-weekly: user ${userId} not found or weekly email disabled`);
      return;
    }
    if (user.subscription?.tier !== 'business') {
      this.logger.warn(`trigger-weekly: user ${userId} is not on business tier`);
      return;
    }
    await this.sendWeeklyEmailsForUser(user);
  }

  private async sendWeeklyEmailsForUser(user: {
    id: string;
    email: string;
    name: string;
    accountMembers: Array<{ account: { id: string; name: string; currencyCode: string; encryptionTier: number } }>;
  }) {
    for (const membership of user.accountMembers) {
      const account = membership.account;
      // Skip fully encrypted accounts
      if (account.encryptionTier >= 2) continue;

      try {
        const now = new Date();
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - 7);

        const stats = await this.buildAccountStats(account, { start: weekStart, end: now });
        const periodLabel = `${weekStart.toISOString().split('T')[0]} — ${now.toISOString().split('T')[0]}`;

        await this.mailService.sendWeeklyReport({
          to: user.email,
          userName: user.name,
          accountName: account.name,
          periodLabel,
          totalIncome: stats.totalIncome,
          totalExpenses: stats.totalExpenses,
          savingsRate: Math.round(stats.savingsRate * 10) / 10,
          topCategories: stats.topCategories,
          currencyCode: account.currencyCode,
        });
      } catch (error) {
        this.logger.error(`Weekly email failed for user ${user.id}, account ${account.id}: ${error}`);
      }
    }
  }

  // Runs daily at 09:00 UTC; an account's digest goes out on the day its month
  // turns over — the 1st, or the anchor day of a financial month (ABA-791).
  @Cron('0 9 * * *')
  async processMonthlyDigests(now: Date = new Date()) {
    const TIER_HIERARCHY: Record<string, number> = { free: 0, pro: 1, business: 2 };
    let processed = 0;

    const pages = paginateById((cursor) =>
      this.prisma.user.findMany({
        where: {
          monthlyDigestEnabled: true,
          isActive: true,
          ...(cursor ? { id: { gt: cursor } } : {}),
        },
        include: this.userInclude,
        take: DEFAULT_PAGINATE_BATCH_SIZE,
        orderBy: { id: 'asc' },
      }),
    );
    for await (const page of pages) {
      for (const user of page) {
        processed += 1;
        const tier = user.subscription?.tier || 'free';
        if (TIER_HIERARCHY[tier] < TIER_HIERARCHY['pro']) continue;

        for (const membership of user.accountMembers) {
          const account = membership.account;
          if (account.encryptionTier >= 2) continue;
          const periods = digestPeriodsEndingYesterday(now, account.monthAnchorDay ?? null);
          if (!periods) continue;

          try {
            const stats = await this.buildAccountStats(
              account,
              { start: periods.start, end: periods.end },
              { start: periods.prevStart, end: periods.prevEnd },
            );
            const incomeChange = stats.prevTotalIncome > 0 ? ((stats.totalIncome - stats.prevTotalIncome) / stats.prevTotalIncome) * 100 : 0;
            const expenseChange = stats.prevTotalExpenses > 0 ? ((stats.totalExpenses - stats.prevTotalExpenses) / stats.prevTotalExpenses) * 100 : 0;

            await this.mailService.sendMonthlyDigest({
              to: user.email,
              userName: user.name,
              accountName: account.name,
              periodLabel: periods.label,
              totalIncome: stats.totalIncome,
              totalExpenses: stats.totalExpenses,
              savingsRate: Math.round(stats.savingsRate * 10) / 10,
              topCategories: stats.topCategories,
              incomeChange: Math.round(incomeChange * 10) / 10,
              expenseChange: Math.round(expenseChange * 10) / 10,
              currencyCode: account.currencyCode,
            });
          } catch (error) {
            this.logger.error(`Monthly digest failed for user ${user.id}, account ${account.id}: ${error}`);
          }
        }
      }
    }
    this.logger.log(`Processed monthly digests for ${processed} users`);
  }

  // Cleanup expired reports — runs daily at 03:00 UTC
  @Cron('0 3 * * *')
  async cleanupExpiredReports() {
    const result = await this.prisma.generatedReport.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    if (result.count > 0) {
      this.logger.log(`Cleaned up ${result.count} expired reports`);
    }
  }
}
