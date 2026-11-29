import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { BudgetsService } from '../budgets/budgets.service';
import { SafeToSpendService } from '../insights/safe-to-spend.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { getRatesSafe, unitRate, applyUnitRate } from '../../common/utils/fx';
import { EXCLUDE_REFUND_INCOME, loadRefundsInRange } from '../../common/utils/refund-netting';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { toIntlLocale } from '../../common/utils/app-locale';
import {
  bucketByDay,
  ChartExpenseRow,
  ChartRefundRow,
  convertRows,
  groupMerchantTotals,
  monthlyIncomeExpense,
  topWithOther,
  totalsByParentCategory,
} from './chart-aggregation.util';
import { chartLabel } from './chart-labels';
import {
  addDays,
  daysBetween,
  mondayOf,
  monthWindowFor,
  resolveWindow,
  todayKey,
} from './chart-period.util';
import type { ChartData, ChartRefusal, ChartRequest } from './chart-types';

export interface ChartLoadInput {
  accountId: string;
  userId: string;
  currency: string;
  lang: string;
  timezone: string;
  encryptionTier: number;
  req: ChartRequest;
}

export type ChartLoadResult =
  | { data: ChartData; fxApproximate: boolean }
  | { refusal: ChartRefusal };

/** The budgets template collides with its footer after ~6 rows. */
const MAX_BUDGET_ROWS = 6;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const utcDate = (key: string): Date => new Date(`${key}T00:00:00.000Z`);

interface Loaded {
  rows: ChartExpenseRow[];
  refunds: ChartRefundRow[];
  fxApproximate: boolean;
  /** No expense and no refund rows at all in the window (before conversion). */
  empty: boolean;
}

type BudgetRow = {
  name: string;
  spent: number;
  limit: number;
  projected: number;
  elapsedFraction: number;
};

function sumMap(m: Map<string, number>): number {
  let s = 0;
  for (const v of m.values()) s += v;
  return s;
}

@Injectable()
export class ChartDataService {
  private readonly logger = new Logger(ChartDataService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly budgets: BudgetsService,
    private readonly safeToSpend: SafeToSpendService,
    private readonly exchangeRates: ExchangeRateService
  ) {}

  async load(input: ChartLoadInput): Promise<ChartLoadResult> {
    const { req, encryptionTier } = input;
    if (encryptionTier >= 2) return { refusal: 'encrypted_full' };
    if (
      encryptionTier === 1 &&
      (req.type === 'by_category' || req.type === 'budgets' || req.type === 'top_merchants')
    ) {
      return { refusal: 'encrypted_names' };
    }
    switch (req.type) {
      case 'spending_period':
        return this.spendingPeriod(input);
      case 'month_vs_month':
        return this.monthVsMonth(input);
      case 'by_category':
        return this.byCategory(input);
      case 'budgets':
        return this.budgetsChart(input);
      case 'safe_to_spend':
        return this.safeToSpendChart(input);
      case 'income_vs_expense':
        return this.incomeVsExpense(input);
      case 'top_merchants':
        return this.topMerchants(input);
      default:
        return { refusal: 'no_data' };
    }
  }

  /** Rows + refunds dated in [from, to] (calendar day keys), converted to `currency`. */
  private async loadRange(
    accountId: string,
    currency: string,
    from: string,
    to: string,
    withMerchant = false
  ): Promise<Loaded> {
    const range = { gte: utcDate(from), lte: utcDate(to) };
    const [rawRows, rawRefunds] = await Promise.all([
      this.prisma.expense.findMany({
        where: {
          accountId,
          isDeleted: false,
          isPlanned: false,
          ...EXCLUDE_SPLIT_RECEIVABLE,
          date: range,
        },
        select: {
          id: true,
          amount: true,
          currencyCode: true,
          date: true,
          categoryId: true,
          ...(withMerchant ? { merchant: true } : {}),
          categorySplits: {
            where: { isDeleted: false },
            select: { categoryId: true, amount: true },
          },
        },
      }),
      loadRefundsInRange(this.prisma as any, accountId, range),
    ]);

    const rows: ChartExpenseRow[] = (rawRows as any[]).map((r) => ({
      id: r.id,
      amount: Number(r.amount),
      currencyCode: r.currencyCode,
      date: r.date,
      categoryId: r.categoryId ?? null,
      ...(withMerchant ? { merchant: r.merchant ?? null } : {}),
      categorySplits: (r.categorySplits ?? []).map((s: any) => ({
        categoryId: s.categoryId,
        amount: Number(s.amount),
      })),
    }));
    const refunds: ChartRefundRow[] = (rawRefunds as any[]).map((f) => ({
      amount: Number(f.amount),
      currencyCode: f.currencyCode,
      date: f.date,
      refundOfExpense: f.refundOfExpense
        ? {
            id: '',
            amount: Number(f.refundOfExpense.amount),
            currencyCode: f.currencyCode,
            date: f.date,
            categoryId: f.refundOfExpense.categoryId ?? null,
            categorySplits: (f.refundOfExpense.categorySplits ?? []).map((s: any) => ({
              categoryId: s.categoryId,
              amount: Number(s.amount),
            })),
          }
        : null,
    }));
    const empty = rows.length === 0 && refunds.length === 0;
    if (empty) return { rows, refunds, fxApproximate: false, empty };

    const needsRates = [...rows, ...refunds].some((r) => r.currencyCode !== currency);
    const rates = needsRates ? await getRatesSafe(this.exchangeRates, currency) : null;
    const cr = convertRows(rows, currency, rates);
    const cf = convertRows(refunds, currency, rates);
    return {
      rows: cr.rows,
      refunds: cf.rows,
      fxApproximate: cr.fxApproximate || cf.fxApproximate,
      empty,
    };
  }

  private shortDate(lang: string, key: string, withYear = false): string {
    return new Intl.DateTimeFormat(toIntlLocale(lang), {
      day: 'numeric',
      month: 'short',
      ...(withYear ? { year: 'numeric' as const } : {}),
      timeZone: 'UTC',
    }).format(utcDate(key));
  }

  private midpoint(w: { from: string; to: string }): string {
    return addDays(w.from, Math.floor(daysBetween(w.from, w.to) / 2));
  }

  /** The year is shown when the range is not entirely inside the current year (`today`'s). */
  private periodTitle(
    lang: string,
    req: ChartRequest,
    from: string,
    to: string,
    today: string
  ): string {
    if (req.period === 'this_month' || req.period === 'last_month') {
      return new Intl.DateTimeFormat(toIntlLocale(lang), {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(utcDate(this.midpoint({ from, to })));
    }
    const year = today.slice(0, 4);
    const withYear = from.slice(0, 4) !== year || to.slice(0, 4) !== year;
    return `${this.shortDate(lang, from, withYear)} – ${this.shortDate(lang, to, withYear)}`;
  }

  /**
   * Every slot of the FULL window: its start day key (day / Monday / first of month) and axis label.
   * Bars sit on these slots so an early-in-period chart keeps normal-width bars.
   */
  private slotsOf(
    lang: string,
    w: { from: string; to: string; bucket: 'day' | 'week' | 'month' }
  ): { start: string; label: string }[] {
    const slots: { start: string; label: string }[] = [];
    const locale = toIntlLocale(lang);
    if (w.bucket === 'day') {
      const weekdays = daysBetween(w.from, w.to) + 1 <= 7;
      for (let k = w.from; k <= w.to; k = addDays(k, 1)) {
        slots.push({
          start: k,
          label: weekdays
            ? new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(
                utcDate(k)
              )
            : String(Number(k.slice(8, 10))),
        });
      }
    } else if (w.bucket === 'week') {
      for (let m = mondayOf(w.from); m <= w.to; m = addDays(m, 7)) {
        slots.push({ start: m, label: this.shortDate(lang, m < w.from ? w.from : m) });
      }
    } else {
      const multiYear = w.from.slice(0, 4) !== w.to.slice(0, 4);
      const fmt = new Intl.DateTimeFormat(locale, {
        month: 'short',
        ...(multiYear ? { year: '2-digit' as const } : {}),
        timeZone: 'UTC',
      });
      for (let k = `${w.from.slice(0, 7)}-01`; k <= w.to; ) {
        slots.push({ start: k, label: fmt.format(utcDate(k)) });
        const [y, m] = k.split('-').map(Number);
        k = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
      }
    }
    return slots;
  }

  private async spendingPeriod(i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const w = resolveWindow(i.req, now, i.timezone, anchor);
    const today = todayKey(now, i.timezone);

    const cur = await this.loadRange(i.accountId, i.currency, w.from, w.to);
    if (cur.empty) return { refusal: 'no_data' };

    // A window still running is compared with the same number of elapsed days of the previous one.
    const elapsedEnd = today >= w.from && today < w.to ? today : w.to;
    const elapsedDays = Math.max(1, daysBetween(w.from, elapsedEnd) + 1);
    const sameLenEnd = addDays(w.prevFrom, elapsedDays - 1);
    const prevEnd = sameLenEnd < w.prevTo ? sameLenEnd : w.prevTo;
    const prev = await this.loadRange(i.accountId, i.currency, w.prevFrom, prevEnd);
    const prevTotal = sumMap(bucketByDay(prev.rows, prev.refunds, w.prevFrom, prevEnd));

    // Only days that have happened are drawn; w.to is the title's end only.
    const daily = bucketByDay(cur.rows, cur.refunds, w.from, elapsedEnd);
    const total = Math.max(0, round2(sumMap(daily)));
    if (total <= 0) return { refusal: 'no_data' };
    const curToDate = Math.max(
      0,
      round2(sumMap(bucketByDay(cur.rows, cur.refunds, w.from, elapsedEnd)))
    );
    const changePct =
      prevTotal > 0 ? Math.round(((curToDate - prevTotal) / prevTotal) * 100) : null;

    // Slots cover the whole window; buckets (the drawn bars) only the elapsed ones.
    const slots = this.slotsOf(i.lang, w);
    const slotKey = (k: string): string =>
      w.bucket === 'day' ? k : w.bucket === 'week' ? mondayOf(k) : `${k.slice(0, 7)}-01`;
    const sums = new Map<string, number>();
    for (const [k, v] of daily) sums.set(slotKey(k), (sums.get(slotKey(k)) ?? 0) + v);
    const todaySlot = slotKey(today);
    const buckets = slots
      .filter((s) => s.start <= elapsedEnd)
      .map((s) => ({
        label: s.label,
        amount: round2(sums.get(s.start) ?? 0),
        isToday: s.start === todaySlot,
      }));
    const average = round2(
      total / (w.bucket === 'day' ? elapsedDays : Math.max(1, buckets.length))
    );

    return {
      data: {
        kind: 'spending_period',
        title: this.periodTitle(i.lang, i.req, w.from, w.to, today),
        total,
        changePct,
        buckets,
        average,
        bucket: w.bucket,
        slotCount: slots.length,
        slotLabels: slots.map((s) => s.label),
      },
      fxApproximate: cur.fxApproximate || prev.fxApproximate,
    };
  }

  private async monthVsMonth(i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const today = todayKey(now, i.timezone);
    const cur = monthWindowFor(now, i.timezone, anchor, 0);
    const prev = monthWindowFor(now, i.timezone, anchor, -1);

    const all = await this.loadRange(i.accountId, i.currency, prev.from, cur.to);
    if (all.empty) return { refusal: 'no_data' };

    const curLen = daysBetween(cur.from, cur.to) + 1;
    const prevLen = daysBetween(prev.from, prev.to) + 1;
    const dayOfMonth = Math.min(curLen, Math.max(1, daysBetween(cur.from, today) + 1));

    const cumulative = (from: string, to: string, upTo: number): number[] => {
      let run = 0;
      return [...bucketByDay(all.rows, all.refunds, from, to).values()]
        .slice(0, upTo)
        .map((v) => (run = round2(run + v)));
    };
    const currentCumulative = cumulative(cur.from, cur.to, dayOfMonth);
    const previousCumulative = cumulative(prev.from, prev.to, prevLen);
    // Every row may have been dropped for lack of a rate: never draw two flat zero lines.
    if (currentCumulative.every((v) => v === 0) && previousCumulative.every((v) => v === 0)) {
      return { refusal: 'no_data' };
    }
    const monthLabel = (w: { from: string; to: string }) =>
      new Intl.DateTimeFormat(toIntlLocale(i.lang), { month: 'long', timeZone: 'UTC' }).format(
        utcDate(this.midpoint(w))
      );

    return {
      data: {
        kind: 'month_vs_month',
        currentLabel: monthLabel(cur),
        previousLabel: monthLabel(prev),
        currentCumulative,
        previousCumulative,
        dayOfMonth,
        currentTotal: currentCumulative[currentCumulative.length - 1] ?? 0,
        previousToSameDay: previousCumulative[Math.min(dayOfMonth, prevLen) - 1] ?? 0,
      },
      fxApproximate: all.fxApproximate,
    };
  }

  private async byCategory(i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
    const w = resolveWindow(i.req, new Date(), i.timezone, anchor);
    const cur = await this.loadRange(i.accountId, i.currency, w.from, w.to);
    if (cur.empty) return { refusal: 'no_data' };

    const cats = await this.prisma.category.findMany({
      where: { accountId: i.accountId },
      select: { id: true, name: true, parentId: true },
    });
    const byId = new Map<string, { name: string; parentId: string | null }>(
      (cats as any[]).map((c) => [c.id, { name: c.name, parentId: c.parentId ?? null }])
    );
    const totals = totalsByParentCategory(
      cur.rows,
      cur.refunds,
      (id) => byId.get(id)?.parentId ?? null
    );
    const total = Math.max(0, round2([...totals.values()].reduce((s, v) => s + v, 0)));
    if (total <= 0) return { refusal: 'no_data' };
    const rows = topWithOther(
      totals,
      (id) =>
        id === null
          ? chartLabel(i.lang, 'unnamed')
          : (byId.get(id)?.name ?? chartLabel(i.lang, 'unnamed')),
      chartLabel(i.lang, 'other'),
      6
    );
    if (rows.length === 0) return { refusal: 'no_data' };

    return {
      data: {
        kind: 'by_category',
        title: this.periodTitle(i.lang, i.req, w.from, w.to, todayKey(new Date(), i.timezone)),
        total,
        rows,
      },
      fxApproximate: cur.fxApproximate,
    };
  }

  /**
   * Incomes dated in [from, to], converted to `currency`. Same rules as the Analytics income total:
   * not deleted, not a split receivable, and linked refunds are not income (they net spend instead).
   * Debts and transfer-opt-in incomes count, exactly as in the app's cash flow.
   */
  private async loadIncomes(
    accountId: string,
    currency: string,
    from: string,
    to: string
  ): Promise<{
    rows: { amount: number; currencyCode: string; date: Date }[];
    fxApproximate: boolean;
    empty: boolean;
  }> {
    const raw: any[] = await this.prisma.income.findMany({
      where: {
        accountId,
        isDeleted: false,
        ...EXCLUDE_SPLIT_RECEIVABLE,
        ...EXCLUDE_REFUND_INCOME,
        date: { gte: utcDate(from), lte: utcDate(to) },
      },
      select: { amount: true, currencyCode: true, date: true },
    });
    const rows = raw.map((r) => ({
      amount: Number(r.amount),
      currencyCode: r.currencyCode as string,
      date: r.date as Date,
    }));
    if (rows.length === 0) return { rows, fxApproximate: false, empty: true };
    const rates = rows.some((r) => r.currencyCode !== currency)
      ? await getRatesSafe(this.exchangeRates, currency)
      : null;
    const c = convertRows(rows, currency, rates);
    return { rows: c.rows, fxApproximate: c.fxApproximate, empty: false };
  }

  /** The last 6 financial months ending with the current one; the period is ignored. */
  private async incomeVsExpense(i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const today = todayKey(now, i.timezone);
    const wins = [-5, -4, -3, -2, -1, 0].map((d) => monthWindowFor(now, i.timezone, anchor, d));
    // Only elapsed days of the running month: nothing dated after today is read.
    const to = wins[5].to < today ? wins[5].to : today;

    const [exp, incomes, firstExpense, firstIncome] = await Promise.all([
      this.loadRange(i.accountId, i.currency, wins[0].from, to),
      this.loadIncomes(i.accountId, i.currency, wins[0].from, to),
      this.prisma.expense.findFirst({
        where: {
          accountId: i.accountId,
          isDeleted: false,
          isPlanned: false,
          ...EXCLUDE_SPLIT_RECEIVABLE,
        },
        orderBy: { date: 'asc' },
        select: { date: true },
      }),
      this.prisma.income.findFirst({
        where: {
          accountId: i.accountId,
          isDeleted: false,
          ...EXCLUDE_SPLIT_RECEIVABLE,
          ...EXCLUDE_REFUND_INCOME,
        },
        orderBy: { date: 'asc' },
        select: { date: true },
      }),
    ]);
    if (exp.empty && incomes.empty) return { refusal: 'no_data' };

    const firstDates = [firstExpense?.date, firstIncome?.date]
      .filter((d): d is Date => !!d)
      .map((d) => d.toISOString().slice(0, 10))
      .sort();
    const history = firstDates[0] ?? wins[0].from;
    const totals = monthlyIncomeExpense(exp.rows, exp.refunds, incomes.rows, wins);

    const fmt = new Intl.DateTimeFormat(toIntlLocale(i.lang), { month: 'short', timeZone: 'UTC' });
    const months = wins
      .map((w, idx) => ({
        label: fmt.format(utcDate(this.midpoint(w))),
        income: totals[idx].income,
        // The bar never goes below 0, but the net keeps an excess refund.
        expense: Math.max(0, totals[idx].expense),
        net: round2(totals[idx].income - totals[idx].expense),
        end: w.to,
      }))
      // A month that ended before the account's first transaction is outside its history.
      .filter((m) => m.end >= history)
      .map(({ end: _end, ...m }) => m);
    // Every row may have been dropped for lack of a rate: never draw a chart of zeros.
    if (months.every((m) => m.income === 0 && m.expense === 0 && m.net === 0)) return { refusal: 'no_data' };

    return {
      data: {
        kind: 'income_vs_expense',
        months,
        net: round2(months.reduce((s, m) => s + m.net, 0)),
      },
      fxApproximate: exp.fxApproximate || incomes.fxApproximate,
    };
  }

  private async topMerchants(i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const w = resolveWindow(i.req, now, i.timezone, anchor);
    const cur = await this.loadRange(i.accountId, i.currency, w.from, w.to, true);
    if (cur.empty) return { refusal: 'no_data' };

    // Like the app's by-merchant donut: gross spend per merchant, no refund netting.
    const { groups, noMerchantAmount } = groupMerchantTotals(cur.rows);
    const totals = new Map<string | null, number>(groups.map((g) => [g.key, g.amount]));
    const label = new Map(groups.map((g) => [g.key, g.merchant]));
    const rows = topWithOther(
      totals,
      (key) => label.get(key as string) ?? chartLabel(i.lang, 'unnamed'),
      chartLabel(i.lang, 'other'),
      6
    );
    const total = round2(rows.reduce((s, r) => s + r.amount, 0));
    if (rows.length === 0 || total <= 0) return { refusal: 'no_data' };

    return {
      data: {
        kind: 'top_merchants',
        title: this.periodTitle(i.lang, i.req, w.from, w.to, todayKey(now, i.timezone)),
        total,
        rows,
        noMerchantAmount,
      },
      fxApproximate: cur.fxApproximate,
    };
  }

  private async budgetsChart(i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const list: any[] = await this.budgets.findAll(i.accountId, { isActive: true });
    if (list.length === 0) return { refusal: 'no_data' };
    const settled = await Promise.allSettled(
      list.map((b) => this.budgets.getProgress(i.accountId, b.id, anchor, now))
    );
    const warn = logFireAndForget(this.logger, 'ChartDataService.budgetProgress');
    const progress: any[] = settled.map((r) => {
      if (r.status === 'fulfilled') return r.value;
      warn(r.reason);
      return null;
    });

    const rates = list.some((b) => b.currencyCode !== i.currency)
      ? await getRatesSafe(this.exchangeRates, i.currency)
      : null;
    let fxApproximate = false;
    const rows: BudgetRow[] = [];
    list.forEach((b, idx) => {
      const p = progress[idx];
      if (!p) return;
      const rate = b.currencyCode === i.currency ? 1 : unitRate(b.currencyCode, i.currency, rates);
      if (rate === null) {
        fxApproximate = true;
        return;
      }
      const conv = (n: unknown) => (rate === 1 ? Number(n) : applyUnitRate(Number(n), rate));
      const start = new Date(p.periodStart).getTime();
      const end = new Date(p.periodEnd).getTime();
      const frac = end > start ? (now.getTime() - start) / (end - start) : 1;
      rows.push({
        name: b.name,
        spent: conv(p.spent),
        limit: conv(b.amount),
        projected: conv(p.projectedTotal ?? p.spent),
        elapsedFraction: Math.min(1, Math.max(0, frac)),
      });
    });
    if (rows.length === 0) return { refusal: 'no_data' };
    const used = (r: BudgetRow) => (r.limit > 0 ? r.spent / r.limit : 0);
    rows.sort((a, b) => used(b) - used(a));
    return { data: { kind: 'budgets', rows: rows.slice(0, MAX_BUDGET_ROWS) }, fxApproximate };
  }

  private async safeToSpendChart(i: ChartLoadInput): Promise<ChartLoadResult> {
    const s = await this.safeToSpend.compute(i.accountId, i.userId, i.currency);
    if (s.walletBalanceUnset) return { refusal: 'balance_unset' };
    const b = s.breakdown;
    return {
      data: {
        kind: 'safe_to_spend',
        wallet: b.walletBalance,
        // Same terms as computeSafeToSpend's projectedObligations (the buffer is NOT part of it), so wallet - obligations + income = spendable.
        obligations: round2(
          Math.max(0, b.upcomingSubscriptions) +
            Math.max(0, b.upcomingRecurring) +
            Math.max(0, b.goalContributions)
        ),
        expectedIncome: b.expectedIncome,
        spendable: s.projectedAvailable,
        perDay: s.safeToSpendToday,
        daysLeft: s.daysRemaining,
      },
      fxApproximate: !!s.fxApproximate,
    };
  }
}
