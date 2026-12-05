import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { getRatesSafe } from '../../common/utils/fx';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { convertRowsToBase, needsConversion } from './report-currency.util';

/** A closed month cannot change, so its digest may be cached for a week. */
const CLOSED_MONTH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** A month still in progress gains rows all the time: never serve it older than this (ABA-930). */
const OPEN_MONTH_TTL_MS = 10 * 60 * 1000;
/**
 * Bumped whenever the cached `data` shape or its arithmetic changes. Rows written by an older
 * version (pre-ABA-930: no currency conversion, a week-long cache of the open month) are a miss.
 */
const DIGEST_CACHE_VERSION = 2;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface DigestData {
  cacheVersion: number;
  periodLabel: string;
  currencyCode: string;
  totalIncome: number;
  totalExpenses: number;
  savingsRate: number;
  topCategories: Array<{ categoryId: string | null; name: string; amount: number; percentage: number }>;
  incomeChange: number;
  expenseChange: number;
  /** At least one amount was left out because its exchange rate was unknown. */
  fxApproximate: boolean;
}

@Injectable()
export class DigestService {
  private readonly logger = new Logger(DigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  /**
   * The in-app monthly digest card, in the CALLER's display currency (`baseCurrency` comes from
   * the controller's `req.user.currencyCode`, never from a row or the account).
   */
  async getDigest(accountId: string, month: string, baseCurrency: string) {
    // month format: "2025-01"
    const match = /^(\d{4})-(\d{2})$/.exec(month ?? '');
    if (!match) throw new BadRequestException('month must be YYYY-MM');
    const year = parseInt(match[1], 10);
    const mon = parseInt(match[2], 10);
    if (mon < 1 || mon > 12) throw new BadRequestException('month must be YYYY-MM');

    // `date` is a Postgres DATE and Prisma sends a JS Date as its UTC calendar day, so the
    // boundaries are UTC midnights (a server-local midnight on a positive offset is the
    // PREVIOUS UTC day). The end bound is exclusive: the first day of the next month.
    const periodStart = new Date(Date.UTC(year, mon - 1, 1));
    const periodEnd = new Date(Date.UTC(year, mon, 0)); // last day — the cache key only
    const nextStart = new Date(Date.UTC(year, mon, 1));
    const prevStart = new Date(Date.UTC(year, mon - 2, 1));

    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true, currencyCode: true },
    });
    if (!account) throw new NotFoundException('Account not found');
    if (account.encryptionTier >= 2) {
      throw new ForbiddenException('Digests unavailable for fully encrypted accounts');
    }

    const currencyCode = baseCurrency || account.currencyCode;
    const now = new Date();
    // Still open until a full day after it ends in UTC, so no time zone sees a closed month
    // that is, for its users, still today.
    const isOpenMonth = now.getTime() < nextStart.getTime() + DAY_MS;

    const cached = await this.prisma.monthlyDigestCache.findUnique({
      where: { accountId_periodStart_periodEnd: { accountId, periodStart, periodEnd } },
    });
    if (cached && this.isCacheUsable(cached, currencyCode, isOpenMonth, now)) {
      return { digest: cached.data as unknown as DigestData, generatedAt: cached.createdAt.toISOString() };
    }

    // Same exclusions as the home/wallet totals: deleted rows, split receivables (accounted for
    // by another row), and planned expenses (a purchase request's plan is not spend). Debt rows
    // stay in — a standalone cash loan IS the outflow.
    const expenseWhere = (gte: Date, lt: Date) => ({
      accountId,
      isDeleted: false,
      isPlanned: false,
      ...EXCLUDE_SPLIT_RECEIVABLE,
      date: { gte, lt },
    });
    const incomeWhere = (gte: Date, lt: Date) => ({
      accountId,
      isDeleted: false,
      ...EXCLUDE_SPLIT_RECEIVABLE,
      date: { gte, lt },
    });
    const expenseSelect = { amount: true, currencyCode: true, categoryId: true } as const;
    const incomeSelect = { amount: true, currencyCode: true } as const;

    const [expenses, incomes, prevExpenses, prevIncomes] = await Promise.all([
      this.prisma.expense.findMany({ where: expenseWhere(periodStart, nextStart), select: expenseSelect }),
      this.prisma.income.findMany({ where: incomeWhere(periodStart, nextStart), select: incomeSelect }),
      this.prisma.expense.findMany({ where: expenseWhere(prevStart, periodStart), select: expenseSelect }),
      this.prisma.income.findMany({ where: incomeWhere(prevStart, periodStart), select: incomeSelect }),
    ]);

    const all = [...expenses, ...incomes, ...prevExpenses, ...prevIncomes];
    const rates = needsConversion(all, currencyCode)
      ? await getRatesSafe(this.exchangeRateService, currencyCode)
      : null;

    const curExp = convertRowsToBase(expenses, currencyCode, rates);
    const curInc = convertRowsToBase(incomes, currencyCode, rates);
    const prvExp = convertRowsToBase(prevExpenses, currencyCode, rates);
    const prvInc = convertRowsToBase(prevIncomes, currencyCode, rates);
    const fxApproximate = curExp.fxApproximate || curInc.fxApproximate || prvExp.fxApproximate || prvInc.fxApproximate;

    const totalExpenses = curExp.total;
    const totalIncome = curInc.total;
    const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;

    // Top categories, over the converted amounts.
    const byCategory = new Map<string | null, number>();
    for (const { row, baseAmount } of curExp.rows) {
      const key = row.categoryId || null;
      byCategory.set(key, (byCategory.get(key) || 0) + baseAmount);
    }
    const top = Array.from(byCategory.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const categoryIds = top.map(([id]) => id).filter(Boolean) as string[];
    const categoryNames = categoryIds.length
      ? await this.prisma.category.findMany({
          where: { id: { in: categoryIds } },
          select: { id: true, name: true },
        })
      : [];
    const nameMap = new Map(categoryNames.map((c) => [c.id, c.name]));

    const topCategories = top.map(([categoryId, amount]) => ({
      categoryId,
      name: nameMap.get(categoryId || '') || 'Uncategorized',
      amount: Math.round(amount * 100) / 100,
      percentage: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
    }));

    const prevTotalExpenses = prvExp.total;
    const prevTotalIncome = prvInc.total;
    const incomeChange = prevTotalIncome > 0 ? ((totalIncome - prevTotalIncome) / prevTotalIncome) * 100 : 0;
    const expenseChange = prevTotalExpenses > 0 ? ((totalExpenses - prevTotalExpenses) / prevTotalExpenses) * 100 : 0;

    const digestData: DigestData = {
      cacheVersion: DIGEST_CACHE_VERSION,
      periodLabel: month,
      currencyCode,
      totalIncome,
      totalExpenses,
      savingsRate: Math.round(savingsRate * 10) / 10,
      topCategories,
      incomeChange: Math.round(incomeChange * 10) / 10,
      expenseChange: Math.round(expenseChange * 10) / 10,
      fxApproximate,
    };

    // A result with a missing rate is only cached briefly, so it heals once rates come back.
    const ttl = isOpenMonth || fxApproximate ? OPEN_MONTH_TTL_MS : CLOSED_MONTH_TTL_MS;
    const expiresAt = new Date(now.getTime() + ttl);
    const data = digestData as unknown as object;
    await this.prisma.monthlyDigestCache.upsert({
      where: { accountId_periodStart_periodEnd: { accountId, periodStart, periodEnd } },
      update: { data, expiresAt, createdAt: now },
      create: { accountId, periodStart, periodEnd, data, expiresAt },
    });

    return { digest: digestData, generatedAt: now.toISOString() };
  }

  /**
   * A cached digest is served only when it was computed by this version, in the requested
   * currency, has not expired, and — for a month still in progress — is at most
   * `OPEN_MONTH_TTL_MS` old regardless of its stored expiry (rows written before ABA-930
   * carry a week-long expiry for the open month).
   */
  private isCacheUsable(
    cached: { data: unknown; createdAt: Date; expiresAt: Date },
    currencyCode: string,
    isOpenMonth: boolean,
    now: Date,
  ): boolean {
    if (cached.expiresAt <= now) return false;
    const data = cached.data as Partial<DigestData> | null;
    if (!data || data.cacheVersion !== DIGEST_CACHE_VERSION) return false;
    if (data.currencyCode !== currencyCode) return false;
    if (isOpenMonth && now.getTime() - cached.createdAt.getTime() > OPEN_MONTH_TTL_MS) return false;
    return true;
  }
}
