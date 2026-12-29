import { Injectable } from '@nestjs/common';
import { EXPENSE_NO_BLOB } from '../../common/utils/expense-select';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { EXCLUDE_REFUND_INCOME, attributeRefund, loadRefundsInRange, sumRefunds } from '../../common/utils/refund-netting';
import type { DrillDownLevel, ChartConfig, ChartDataPoint, SavingsSummaryResponse } from '@budget/shared-types';
import { formatInTimezone, yearMonthIdInTimezone, calendarPartsInTimezone } from '../../common/utils/timezone';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { toIntlLocale } from '../../common/utils/app-locale';
import { getRatesSafe, convertAmount, createFxConverter } from '../../common/utils/fx';
import { summariseDeposits, type DepositConverter } from '../ai/utils/deposit-summary';
import { summariseDiscounts, type DiscountConverter } from '../ai/utils/discount-summary';

/**
 * Ceiling on the receipts one deposit question reads. Deposits are a small
 * slice of any account's receipts, so this is generous — it exists because a
 * date window bounds the range and never the row count, and an all-time
 * question on a long-lived account must not pull an unbounded row set into
 * memory (the shape of failure that OOM-killed this API once already).
 */
const DEPOSIT_ROW_LIMIT = 5000;

/** Same reasoning as `DEPOSIT_ROW_LIMIT`, one row per receipt that carried a discount. */
const DISCOUNT_ROW_LIMIT = 5000;

/** What counts as spend: a planned expense is not money out yet, a split receivable is counted elsewhere. */
const SPEND = { isPlanned: false, ...EXCLUDE_SPLIT_RECEIVABLE } as const;

const formatIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * The placeholder `SavingsSummaryResponse` for a fully-encrypted (tier-2)
 * account — every numeric/list field is a zero/empty placeholder, never a
 * real (but wrong) figure. Callers must check `encryptionRestricted` first,
 * the same rule the AI tool's own narration follows for
 * `get_deposit_total`/`get_discount_total`.
 */
function emptySavingsResponse(
  kind: SavingsSummaryResponse['kind'],
  baseCurrency: string,
  period: SavingsSummaryResponse['period'],
  encryptionRestricted: boolean,
): SavingsSummaryResponse {
  return {
    kind,
    encryptionRestricted,
    total: 0,
    receiptCount: 0,
    byMerchant: [],
    recent: [],
    totalsByCurrency: {},
    baseCurrency,
    fxConverted: false,
    fxApproximate: false,
    unconvertedCount: 0,
    truncated: false,
    period,
  };
}

/**
 * Signed percentage difference between the period and the rolling average; 0 with no history.
 * Exported for unit testing without mocking the DB/cache stack.
 */
export function computeVsAverageFromTotals(currentTotal: number, monthlyTotals: number[]): number {
  const hasData = monthlyTotals.some((t) => t > 0);
  if (!hasData) return 0;

  const rollingAverage = monthlyTotals.reduce((s, t) => s + t, 0) / monthlyTotals.length;

  if (rollingAverage === 0) return currentTotal > 0 ? 100 : 0;

  return Math.round(((currentTotal - rollingAverage) / rollingAverage) * 10000) / 100;
}

/**
 * Spend aggregations in this file all spread `EXCLUDE_SPLIT_RECEIVABLE` (see
 * common/utils/expense-filters.ts for the full accounting rationale — the
 * short version: a receipt split's debt rows are a receivable, not new spend,
 * and are excluded everywhere a total is computed, including WalletService's
 * cash-flow surfaces).
 */
@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    // Optional (not just DI-optional) so the ~13 existing
    // `new AnalyticsService(prisma, cache)` call sites in
    // `analytics.service.spec.ts` keep compiling unchanged — only the new
    // `getDepositSummary`/`getDiscountSummary` methods (added for the
    // `/analytics/savings-detail` endpoint) need it.
    private readonly exchangeRateService?: ExchangeRateService,
  ) {}

  /**
   * One calendar month's spend per currency, using Redis cache. Stored unconverted, so members of
   * one account with different display currencies share the entry.
   */
  private async getMonthlyTotals(accountId: string, year: number, month: number): Promise<Record<string, number>> {
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    const cacheKey = `analytics:monthly-spend:${accountId}:${monthKey}`;

    const cached = await this.cache.get<Record<string, number>>(cacheKey);
    if (cached !== null) return cached;

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 1); // exclusive upper bound
    const totals = await this.spendByCurrency(accountId, { gte: start, lt: end });
    await this.cache.set(cacheKey, totals, 3600);
    return totals;
  }

  private async spendByCurrency(accountId: string, date: { gte: Date; lt: Date }): Promise<Record<string, number>> {
    const groups = await this.prisma.expense.groupBy({
      by: ['currencyCode'],
      where: { accountId, date, isDeleted: false, ...SPEND },
      _sum: { amount: true },
    });
    return Object.fromEntries(groups.map((g) => [g.currencyCode, Number(g._sum?.amount || 0)]));
  }

  /** Spend per currency of the `months` full calendar months before startDate, nearest first. */
  private async getTrailingMonths(accountId: string, startDate: Date, months = 3): Promise<Record<string, number>[]> {
    const totals: Record<string, number>[] = [];
    for (let i = 1; i <= months; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth() - i, 1);
      totals.push(await this.getMonthlyTotals(accountId, d.getFullYear(), d.getMonth() + 1));
    }
    return totals;
  }

  /**
   * Check if the account has Tier 2 (full) encryption, meaning amounts are
   * encrypted and server-side analytics cannot compute totals.
   */
  private async isFullEncryption(accountId: string): Promise<boolean> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true },
    });
    return (account?.encryptionTier ?? 0) >= 2;
  }

  private encryptionRestrictedSummary(startDate: Date, endDate: Date) {
    return {
      encryptionRestricted: true,
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
      },
      totalIncome: 0,
      totalExpenses: 0,
      totalDiscountSavings: 0,
      netSavings: 0,
      expensesByCategory: [],
      expensesByCurrency: [],
      topExpenses: [],
      trends: { vsLastPeriod: 0, vsAverage: 0 },
    };
  }

  /** Every amount is in `baseCurrency`; only `expensesByCurrency` keeps the amounts as recorded. */
  async getSummary(accountId: string, startDate: Date, endDate: Date, baseCurrency = 'USD') {
    if (await this.isFullEncryption(accountId)) {
      return this.encryptionRestrictedSummary(startDate, endDate);
    }

    // Get incomes in date range
    const incomeGroups = await this.prisma.income.groupBy({
      by: ['currencyCode'],
      where: {
        accountId,
        date: { gte: startDate, lte: endDate },
        isDeleted: false,
        ...EXCLUDE_SPLIT_RECEIVABLE,
        // A refund is money back, not earnings — it nets the spend below instead.
        ...EXCLUDE_REFUND_INCOME,
      },
      _sum: { amount: true },
    });

    // Get expenses in date range
    const expenses = await this.prisma.expense.findMany({
      where: {
        accountId,
        date: { gte: startDate, lte: endDate },
        isDeleted: false,
        ...SPEND,
      },
      select: {
        ...EXPENSE_NO_BLOB,
        category: true,
        categorySplits: { where: { isDeleted: false }, include: { category: true } },
      },
      orderBy: { amount: 'desc' },
    });

    // Refunds dated in this period reduce spend (the refund's month, not the original's).
    const refunds = await loadRefundsInRange(this.prisma as any, accountId, { gte: startDate, lte: endDate });

    const periodLength = endDate.getTime() - startDate.getTime();
    const previousTotals = await this.spendByCurrency(accountId, {
      gte: new Date(startDate.getTime() - periodLength),
      lt: startDate,
    });
    const trailingMonths = await this.getTrailingMonths(accountId, startDate);

    const fx = await createFxConverter(this.exchangeRateService, baseCurrency, [
      ...incomeGroups.map((g) => g.currencyCode),
      ...expenses.map((e) => e.currencyCode),
      ...refunds.map((r) => r.currencyCode),
      ...[previousTotals, ...trailingMonths].flatMap((totals) => Object.keys(totals)),
    ]);
    const sumInBase = (totals: Record<string, number>) =>
      Object.entries(totals).reduce((sum, [currency, amount]) => sum + (fx.toBase(amount, currency) ?? 0), 0);

    const totalIncome = incomeGroups.reduce((sum, g) => sum + (fx.toBase(g._sum?.amount, g.currencyCode) ?? 0), 0);
    // An expense with no known rate is left out whole, its splits and discount with it.
    const spend = expenses
      .flatMap((expense) => {
        const amount = fx.toBase(expense.amount, expense.currencyCode);
        return amount === null ? [] : [{ expense, amount }];
      })
      .sort((a, b) => b.amount - a.amount);
    const refundsInBase = refunds.flatMap((r) => {
      const amount = fx.toBase(r.amount, r.currencyCode);
      return amount === null ? [] : [{ ...r, amount }];
    });

    const grossExpenses = spend.reduce((sum, s) => sum + s.amount, 0);
    const totalDiscountSavings = spend.reduce(
      (sum, { expense }) => sum + (fx.toBase(expense.discountAmount, expense.currencyCode) ?? 0),
      0,
    );

    // Group expenses by currency
    const currencyTotals = new Map<string, { total: number; count: number }>();
    for (const expense of expenses) {
      const currency = expense.currencyCode || 'USD';
      const current = currencyTotals.get(currency) || { total: 0, count: 0 };
      currencyTotals.set(currency, {
        total: current.total + Number(expense.amount),
        count: current.count + 1,
      });
    }

    // Refunds net per currency (never across currencies), clamped at zero.
    const refundsByCurrency = new Map<string, number>();
    for (const r of refunds) {
      const cur = r.currencyCode || 'USD';
      refundsByCurrency.set(cur, (refundsByCurrency.get(cur) || 0) + sumRefunds([r]));
    }

    const expensesByCurrency = Array.from(currencyTotals.entries()).map(([currencyCode, data]) => ({
      currencyCode,
      totalExpenses: Math.max(0, data.total - (refundsByCurrency.get(currencyCode) || 0)),
      transactionCount: data.count,
    }));

    // Group by category
    const categoryMap = new Map<string, { amount: number; count: number; name: string }>();
    for (const { expense, amount: expenseAmount } of spend) {
      // If expense has splits, use those instead of single category
      if (expense.categorySplits && expense.categorySplits.length > 0) {
        for (const split of expense.categorySplits) {
          const catId = split.categoryId;
          const catName = split.category?.name || 'Uncategorized';
          const current = categoryMap.get(catId) || { amount: 0, count: 0, name: catName };
          categoryMap.set(catId, {
            amount: current.amount + (fx.toBase(split.amount, expense.currencyCode) ?? 0),
            count: current.count + 1,
            name: catName,
          });
        }
      } else {
        const categoryId = expense.categoryId || 'uncategorized';
        const categoryName = expense.category?.name || 'Uncategorized';
        const current = categoryMap.get(categoryId) || { amount: 0, count: 0, name: categoryName };
        categoryMap.set(categoryId, {
          amount: current.amount + expenseAmount,
          count: current.count + 1,
          name: categoryName,
        });
      }
    }

    // The total drops by exactly what the category rows dropped (same clamp), so rows sum to it.
    let appliedRefund = 0;
    for (const refund of refundsInBase) {
      for (const part of attributeRefund(refund)) {
        const key = part.categoryId || 'uncategorized';
        const cur = categoryMap.get(key);
        if (!cur) continue;
        const reduced = Math.min(cur.amount, part.amount);
        cur.amount -= reduced;
        appliedRefund += reduced;
      }
    }
    const totalExpenses = Math.max(0, grossExpenses - appliedRefund);

    const expensesByCategory = Array.from(categoryMap.entries())
      .map(([categoryId, data]) => ({
        categoryId,
        categoryName: data.name,
        amount: data.amount,
        percentage: totalExpenses > 0 ? (data.amount / totalExpenses) * 100 : 0,
        count: data.count,
      }))
      .sort((a, b) => b.amount - a.amount);

    const topExpenses = spend.slice(0, 10).map(({ expense: e, amount }) => ({
      id: e.id,
      description: e.description,
      amount,
      date: e.date.toISOString(),
      categoryName: e.category?.name || 'Uncategorized',
    }));

    const previousTotal = sumInBase(previousTotals);
    const vsLastPeriod = previousTotal > 0 ? ((totalExpenses - previousTotal) / previousTotal) * 100 : 0;

    const vsAverage = computeVsAverageFromTotals(totalExpenses, trailingMonths.map(sumInBase));

    return {
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
      },
      totalIncome,
      totalExpenses,
      totalDiscountSavings,
      netSavings: totalIncome - totalExpenses,
      expensesByCategory,
      expensesByCurrency,
      topExpenses,
      trends: {
        vsLastPeriod,
        vsAverage,
      },
      currencyCode: baseCurrency,
      fxApproximate: fx.approximate,
    };
  }

  async getItemBreakdown(accountId: string, startDate: Date, endDate: Date, baseCurrency = 'USD') {
    if (await this.isFullEncryption(accountId)) {
      return { encryptionRestricted: true, data: [] };
    }

    const expenses = await this.prisma.expense.findMany({
      where: {
        accountId,
        date: { gte: startDate, lte: endDate },
        isDeleted: false,
        ...SPEND,
        source: 'ocr',
      },
      select: {
        currencyCode: true,
        items: { where: { isDeleted: false } },
      },
    });

    const fx = await createFxConverter(this.exchangeRateService, baseCurrency, expenses.map((e) => e.currencyCode));
    const itemMap = new Map<string, { totalSpent: number; count: number }>();

    for (const expense of expenses) {
      for (const item of expense.items) {
        if (!item.description) continue;
        const itemTotal = fx.toBase(item.totalPrice, expense.currencyCode);
        if (itemTotal === null) continue;
        const key = item.description.toLowerCase().trim();
        const existing = itemMap.get(key) || { totalSpent: 0, count: 0 };
        itemMap.set(key, {
          totalSpent: existing.totalSpent + itemTotal,
          count: existing.count + Number(item.quantity || 1),
        });
      }
    }

    return Array.from(itemMap.entries())
      .map(([description, data]) => ({
        description,
        totalSpent: data.totalSpent,
        count: data.count,
        avgPrice: data.count > 0 ? data.totalSpent / data.count : 0,
      }))
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, 50);
  }

  async getTrends(accountId: string, startDate: Date, endDate: Date, baseCurrency = 'USD') {
    if (await this.isFullEncryption(accountId)) {
      return { encryptionRestricted: true, data: [] };
    }

    // Get daily totals
    const expenses = await this.prisma.expense.findMany({
      where: {
        accountId,
        date: { gte: startDate, lte: endDate },
        isDeleted: false,
        ...SPEND,
      },
      select: { date: true, amount: true, currencyCode: true },
      orderBy: { date: 'asc' },
    });

    // Group by date
    const fx = await createFxConverter(this.exchangeRateService, baseCurrency, expenses.map((e) => e.currencyCode));
    const dailyTotals = new Map<string, number>();
    for (const expense of expenses) {
      const amount = fx.toBase(expense.amount, expense.currencyCode);
      if (amount === null) continue;
      const dateKey = expense.date.toISOString().split('T')[0];
      dailyTotals.set(dateKey, (dailyTotals.get(dateKey) || 0) + amount);
    }

    return Array.from(dailyTotals.entries()).map(([date, amount]) => ({
      date,
      amount,
    }));
  }

  async getDrillDown(
    accountId: string,
    level: DrillDownLevel,
    startDate: Date,
    endDate: Date,
    parentId?: string,
    currencyCode?: string,
    locale?: string,
    /** The requester's IANA zone. Every label below is derived from an instant
     *  the CLIENT sent (a local midnight serialised with toISOString()), and
     *  this process runs in UTC — so without it September reads as August for
     *  anyone east of UTC. See ABA-503. */
    timezone?: string,
  ) {
    // App codes ('br', 'ua') are not valid Intl tags; real BCP-47 tags pass through.
    const effectiveLocale = locale && /^[a-z]{2}$/i.test(locale) ? toIntlLocale(locale.toLowerCase()) : locale || 'en-US';
    if (await this.isFullEncryption(accountId)) {
      return {
        encryptionRestricted: true,
        chart: { chartType: 'bar' as const, title: 'Encryption restricted', data: [], drillDown: { enabled: false, currentLevel: level } },
        breadcrumb: [],
      };
    }

    const currencyFilter = currencyCode ? { currencyCode } : {};

    if (level === 'year') {
      // Monthly totals
      const expenses = await this.prisma.expense.findMany({
        where: {
          accountId,
          isDeleted: false,
          ...SPEND,
          date: { gte: startDate, lte: endDate },
          ...currencyFilter,
        },
        select: { date: true, amount: true },
        orderBy: { date: 'asc' },
      });

      const monthlyTotals = new Map<string, number>();
      for (const expense of expenses) {
        const monthKey = `${expense.date.getFullYear()}-${String(expense.date.getMonth() + 1).padStart(2, '0')}`;
        monthlyTotals.set(monthKey, (monthlyTotals.get(monthKey) || 0) + Number(expense.amount));
      }

      const data: ChartDataPoint[] = Array.from(monthlyTotals.entries()).map(([key, value]) => {
        const month = parseInt(key.split('-')[1]) - 1;
        const label = new Intl.DateTimeFormat(effectiveLocale, { month: 'short' }).format(new Date(2000, month));
        return { label, value, id: key };
      });

      const chart: ChartConfig = {
        chartType: 'bar',
        title: 'Monthly Spending',
        data,
        drillDown: { enabled: true, currentLevel: 'year', nextLevel: 'month' },
        formatting: { currencyCode, showValues: true },
      };

      const breadcrumb = [{ level: 'year' as DrillDownLevel, label: `${calendarPartsInTimezone(startDate, timezone).year}` }];
      return { chart, breadcrumb };
    }

    if (level === 'month') {
      // Weekly totals within a month
      const expenses = await this.prisma.expense.findMany({
        where: {
          accountId,
          isDeleted: false,
          ...SPEND,
          date: { gte: startDate, lte: endDate },
          ...currencyFilter,
        },
        select: { date: true, amount: true },
        orderBy: { date: 'asc' },
      });

      const weeklyTotals = new Map<number, number>();
      for (const expense of expenses) {
        const dayOfMonth = expense.date.getDate();
        const weekNum = Math.ceil(dayOfMonth / 7);
        weeklyTotals.set(weekNum, (weeklyTotals.get(weekNum) || 0) + Number(expense.amount));
      }

      const data: ChartDataPoint[] = Array.from(weeklyTotals.entries())
        .sort(([a], [b]) => a - b)
        .map(([week, value]) => ({
          label: `Week ${week}`,
          value,
          id: String(week),
        }));

      const monthLabel = formatInTimezone(startDate, timezone, effectiveLocale, { month: 'long' });

      const chart: ChartConfig = {
        chartType: 'bar',
        title: `${monthLabel} Spending`,
        data,
        drillDown: { enabled: true, currentLevel: 'month', nextLevel: 'week', parentId },
        formatting: { currencyCode, showValues: true },
      };

      const breadcrumb = [
        { level: 'year' as DrillDownLevel, label: `${calendarPartsInTimezone(startDate, timezone).year}` },
        // A month opened directly (the month calendar's day tap) has no parentId; the client
        // localizes the title from this id, so derive it rather than leave it empty.
        { level: 'month' as DrillDownLevel, label: monthLabel, id: parentId ?? yearMonthIdInTimezone(startDate, timezone) },
      ];
      return { chart, breadcrumb };
    }

    if (level === 'week') {
      // Daily totals within a week
      const expenses = await this.prisma.expense.findMany({
        where: {
          accountId,
          isDeleted: false,
          ...SPEND,
          date: { gte: startDate, lte: endDate },
          ...currencyFilter,
        },
        select: { date: true, amount: true },
        orderBy: { date: 'asc' },
      });

      const dailyTotals = new Map<string, number>();
      for (const expense of expenses) {
        const dateKey = expense.date.toISOString().split('T')[0];
        dailyTotals.set(dateKey, (dailyTotals.get(dateKey) || 0) + Number(expense.amount));
      }

      const dayFormatter = new Intl.DateTimeFormat(effectiveLocale, { weekday: 'short', timeZone: timezone || 'UTC' });
      const data: ChartDataPoint[] = Array.from(dailyTotals.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([dateKey, value]) => {
          const d = new Date(dateKey + 'T12:00:00Z');
          return { label: dayFormatter.format(d), value, id: dateKey };
        });

      const chart: ChartConfig = {
        chartType: 'bar',
        title: 'Daily Spending',
        data,
        drillDown: { enabled: true, currentLevel: 'week', nextLevel: 'day', parentId },
        formatting: { currencyCode, showValues: true },
      };

      const breadcrumb = [
        { level: 'year' as DrillDownLevel, label: `${calendarPartsInTimezone(startDate, timezone).year}` },
        { level: 'month' as DrillDownLevel, label: formatInTimezone(startDate, timezone, effectiveLocale, { month: 'long' }), id: yearMonthIdInTimezone(startDate, timezone) },
        { level: 'week' as DrillDownLevel, label: `Week ${parentId || ''}`, id: parentId },
      ];
      return { chart, breadcrumb };
    }

    if (level === 'day' || level === 'transactions') {
      // Individual transactions for a specific day
      const expenses = await this.prisma.expense.findMany({
        where: {
          accountId,
          isDeleted: false,
          ...SPEND,
          date: { gte: startDate, lte: endDate },
          ...currencyFilter,
        },
        select: {
          id: true,
          amount: true,
          description: true,
          date: true,
          currencyCode: true,
          category: true,
        },
        orderBy: { amount: 'desc' },
      });

      const transactions = expenses.map((e: { id: string; amount: unknown; description: string | null; date: Date; category?: { name: string } | null; currencyCode: string }) => ({
        id: e.id,
        description: e.description || 'No description',
        amount: Number(e.amount),
        date: e.date.toISOString(),
        categoryName: e.category?.name || 'Uncategorized',
        currencyCode: e.currencyCode,
      }));

      const data: ChartDataPoint[] = transactions.slice(0, 10).map((t: { id: string; description: string; amount: number }) => ({
        label: t.description.substring(0, 15),
        value: t.amount,
        id: t.id,
      }));

      const chart: ChartConfig = {
        chartType: 'bar',
        title: `Transactions`,
        data,
        drillDown: { enabled: false, currentLevel: 'day' },
        formatting: { currencyCode, showValues: true },
      };

      const dateLabel = formatInTimezone(startDate, timezone, effectiveLocale, { month: 'short', day: 'numeric' });
      const breadcrumb = [
        { level: 'year' as DrillDownLevel, label: `${calendarPartsInTimezone(startDate, timezone).year}` },
        { level: 'month' as DrillDownLevel, label: formatInTimezone(startDate, timezone, effectiveLocale, { month: 'long' }), id: yearMonthIdInTimezone(startDate, timezone) },
        { level: 'day' as DrillDownLevel, label: dateLabel, id: parentId },
      ];
      return { chart, transactions, breadcrumb };
    }

    // Fallback
    return {
      chart: { chartType: 'bar' as const, title: 'No data', data: [], drillDown: { enabled: false, currentLevel: level } },
      breadcrumb: [],
    };
  }

  async getTagBreakdown(accountId: string, startDate: Date, endDate: Date, baseCurrency = 'USD') {
    if (await this.isFullEncryption(accountId)) {
      return { encryptionRestricted: true, data: [] };
    }

    const expenseTags = await this.prisma.expenseTag.findMany({
      where: {
        isDeleted: false,
        expense: {
          accountId,
          date: { gte: startDate, lte: endDate },
          isDeleted: false,
          ...SPEND,
        },
      },
      include: {
        tag: true,
        expense: { select: { amount: true, currencyCode: true } },
      },
    });

    const fx = await createFxConverter(
      this.exchangeRateService,
      baseCurrency,
      expenseTags.map((et) => et.expense.currencyCode),
    );
    const tagMap = new Map<string, { tagId: string; tagName: string; color: string | null; amount: number; count: number }>();
    for (const et of expenseTags) {
      if (!et.tag) continue;
      const amount = fx.toBase(et.expense.amount, et.expense.currencyCode);
      if (amount === null) continue;
      const current = tagMap.get(et.tag.id) || {
        tagId: et.tag.id,
        tagName: et.tag.name,
        color: et.tag.color,
        amount: 0,
        count: 0,
      };
      current.amount += amount;
      current.count++;
      tagMap.set(et.tag.id, current);
    }

    const total = Array.from(tagMap.values()).reduce((sum, t) => sum + t.amount, 0);
    return Array.from(tagMap.values())
      .map(t => ({ ...t, percentage: total > 0 ? (t.amount / total) * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount);
  }

  /**
   * The receipts in a period that printed a returnable-packaging deposit
   * ("kaucja", "Pfand", "statiegeld", "залог за тару"), newest first.
   *
   * Returns ROWS, not a total: the aggregation needs the caller's display
   * currency and its exchange rates, both of which live in the AI-tools layer,
   * so the arithmetic sits in the pure `summariseDeposits` util instead.
   *
   * `depositAmount: { gt: 0 }` excludes NULL by SQL semantics, which is what
   * makes this "the receipts that carried a deposit" rather than every receipt.
   * `take` asks for one row past the ceiling so truncation is detectable —
   * a capped total presented as complete would be a false statement about the
   * user's money.
   *
   * A fully-encrypted (tier-2) account is refused even though `depositAmount`
   * itself happens to be stored in clear today: that is a known privacy gap to
   * close, not a data source to build on, and such an account's `merchant` and
   * `description` are ciphertext anyway.
   */
  async getDepositRows(accountId: string, startDate: Date, endDate: Date) {
    if (await this.isFullEncryption(accountId)) {
      return { encryptionRestricted: true as const, rows: [], truncated: false };
    }

    const rows = await this.prisma.expense.findMany({
      where: {
        accountId,
        isDeleted: false,
        isPlanned: false,
        ...EXCLUDE_SPLIT_RECEIVABLE,
        date: { gte: startDate, lte: endDate },
        depositAmount: { gt: 0 },
      },
      select: {
        id: true,
        date: true,
        merchant: true,
        description: true,
        depositAmount: true,
        currencyCode: true,
      },
      orderBy: { date: 'desc' },
      take: DEPOSIT_ROW_LIMIT + 1,
    });

    return {
      rows: rows.slice(0, DEPOSIT_ROW_LIMIT),
      truncated: rows.length > DEPOSIT_ROW_LIMIT,
    };
  }

  /**
   * The `getDepositRows` summary, ready to render — same rows, FX-converted
   * into `baseCurrency` (`common/utils/fx.ts`, the shared helper, not a new
   * copy) and reduced through the same pure `summariseDeposits` the AI tool's
   * `get_deposit_total` reads from. This is the "expose what the chat tool
   * already computes as a plain REST read" surface for
   * `GET /analytics/savings-detail?kind=deposit`.
   *
   * `baseCurrency` is optional only in the type sense that a caller could
   * theoretically omit it; in practice the controller always passes the
   * requester's own `currencyCode`, since a display total with no display
   * currency is meaningless.
   */
  async getDepositSummary(
    accountId: string,
    baseCurrency: string,
    startDate: Date,
    endDate: Date,
  ): Promise<SavingsSummaryResponse> {
    const result = await this.getDepositRows(accountId, startDate, endDate);
    const period = { startDate: formatIsoDate(startDate), endDate: formatIsoDate(endDate) };

    if ('encryptionRestricted' in result && result.encryptionRestricted) {
      return emptySavingsResponse('deposit', baseCurrency, period, true);
    }

    const rates = this.exchangeRateService
      ? await getRatesSafe(this.exchangeRateService, baseCurrency)
      : null;
    let fxConverted = false;
    const convert: DepositConverter = (amount, from) => {
      if (!from || from === baseCurrency) return amount;
      if (!rates) return null;
      const converted = convertAmount(amount, from, baseCurrency, rates);
      if (converted == null) return null;
      fxConverted = true;
      return converted;
    };

    const summary = summariseDeposits(result.rows, convert);

    return {
      kind: 'deposit',
      encryptionRestricted: false,
      total: summary.total,
      receiptCount: summary.receiptCount,
      byMerchant: summary.byMerchant,
      recent: summary.recent,
      totalsByCurrency: summary.totalsByCurrency,
      baseCurrency,
      fxConverted,
      fxApproximate: summary.unconvertedCount > 0,
      unconvertedCount: summary.unconvertedCount,
      truncated: result.truncated,
      period,
    };
  }

  /**
   * The receipts in a period that carried a discount ("rabat"/"zniżka",
   * "Rabatt", "скидка"...), newest first.
   *
   * Returns ROWS, not a total — same division of labour as `getDepositRows`:
   * the aggregation needs the caller's display currency and its exchange
   * rates, both of which live in the AI-tools layer, so the arithmetic sits
   * in the pure `summariseDiscounts` util instead.
   *
   * `discountAmount: { gt: 0 }` excludes NULL by SQL semantics, which is what
   * makes this "the receipts that carried a discount" rather than every
   * receipt. `take` asks for one row past the ceiling so truncation is
   * detectable — a capped total presented as complete would be a false
   * statement about the user's money.
   *
   * Unlike `depositAmount`, `discountAmount` genuinely IS zeroed client-side
   * for a fully-encrypted (tier-2) account (it rides `maybeEncrypt`'s tier-2
   * field list) — so refusing tier-2 here isn't only policy, the plaintext
   * column is not readable at all for such an account.
   */
  async getDiscountRows(accountId: string, startDate: Date, endDate: Date) {
    if (await this.isFullEncryption(accountId)) {
      return { encryptionRestricted: true as const, rows: [], truncated: false };
    }

    const rows = await this.prisma.expense.findMany({
      where: {
        accountId,
        isDeleted: false,
        isPlanned: false,
        ...EXCLUDE_SPLIT_RECEIVABLE,
        date: { gte: startDate, lte: endDate },
        discountAmount: { gt: 0 },
      },
      select: {
        id: true,
        date: true,
        merchant: true,
        description: true,
        discountAmount: true,
        currencyCode: true,
      },
      orderBy: { date: 'desc' },
      take: DISCOUNT_ROW_LIMIT + 1,
    });

    return {
      rows: rows.slice(0, DISCOUNT_ROW_LIMIT),
      truncated: rows.length > DISCOUNT_ROW_LIMIT,
    };
  }

  /**
   * The `getDiscountRows` summary, ready to render — mirrors
   * `getDepositSummary` deliberately (same reasoning, same shape, the
   * discount half of `GET /analytics/savings-detail?kind=discount`).
   */
  async getDiscountSummary(
    accountId: string,
    baseCurrency: string,
    startDate: Date,
    endDate: Date,
  ): Promise<SavingsSummaryResponse> {
    const result = await this.getDiscountRows(accountId, startDate, endDate);
    const period = { startDate: formatIsoDate(startDate), endDate: formatIsoDate(endDate) };

    if ('encryptionRestricted' in result && result.encryptionRestricted) {
      return emptySavingsResponse('discount', baseCurrency, period, true);
    }

    const rates = this.exchangeRateService
      ? await getRatesSafe(this.exchangeRateService, baseCurrency)
      : null;
    let fxConverted = false;
    const convert: DiscountConverter = (amount, from) => {
      if (!from || from === baseCurrency) return amount;
      if (!rates) return null;
      const converted = convertAmount(amount, from, baseCurrency, rates);
      if (converted == null) return null;
      fxConverted = true;
      return converted;
    };

    const summary = summariseDiscounts(result.rows, convert);

    return {
      kind: 'discount',
      encryptionRestricted: false,
      total: summary.total,
      receiptCount: summary.receiptCount,
      byMerchant: summary.byMerchant,
      recent: summary.recent,
      totalsByCurrency: summary.totalsByCurrency,
      baseCurrency,
      fxConverted,
      fxApproximate: summary.unconvertedCount > 0,
      unconvertedCount: summary.unconvertedCount,
      truncated: result.truncated,
      period,
    };
  }

  /** Each project's totals are in its own currency (the one its budget is set in), else in `baseCurrency`. */
  async getProjectBreakdown(accountId: string, baseCurrency = 'USD') {
    if (await this.isFullEncryption(accountId)) {
      return { encryptionRestricted: true, data: [] };
    }

    const projects = await this.prisma.project.findMany({
      where: { accountId, isDeleted: false },
      include: {
        projectExpenses: {
          where: { isDeleted: false, expense: { isDeleted: false, ...SPEND } },
          include: { expense: { select: { amount: true, currencyCode: true } } },
        },
        projectIncomes: {
          where: { isDeleted: false, income: { isDeleted: false, ...EXCLUDE_SPLIT_RECEIVABLE } },
          include: { income: { select: { amount: true, currencyCode: true } } },
        },
      },
    });

    return Promise.all(
      projects.map(async (p) => {
        const currencyCode = p.currencyCode || baseCurrency;
        const expenses = p.projectExpenses.map((pe) => pe.expense);
        const incomes = p.projectIncomes.map((pi) => pi.income);
        const fx = await createFxConverter(
          this.exchangeRateService,
          currencyCode,
          [...expenses, ...incomes].map((row) => row.currencyCode),
        );
        const total = (rows: typeof incomes) =>
          rows.reduce((sum, row) => sum + (fx.toBase(row.amount, row.currencyCode) ?? 0), 0);
        return {
          projectId: p.id,
          projectName: p.name,
          color: p.color,
          totalExpenses: total(expenses),
          totalIncome: total(incomes),
          expenseCount: p.projectExpenses.length,
          budget: p.budget ? Number(p.budget) : null,
          isArchived: p.isArchived,
          currencyCode,
          fxApproximate: fx.approximate,
        };
      }),
    );
  }
}
