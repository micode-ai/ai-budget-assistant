import { EXCLUDE_REFUND_INCOME } from '../../../common/utils/refund-netting';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../../common/utils/expense-filters';
import { toIntlLocale } from '../../../common/utils/app-locale';
import { monthlyIncomeExpense } from '../chart-aggregation.util';
import { midpoint, monthWindowFor, todayKey } from '../chart-period.util';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2, utcDate } from './chart-loader';

export const incomeVsExpenseLoader: ChartLoader = {
  type: 'income_vs_expense',
  namesEncrypted: false,
  /** The last 6 financial months ending with the current one; the period is ignored. */
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const anchor = await ctx.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const today = todayKey(now, i.timezone);
    const wins = [-5, -4, -3, -2, -1, 0].map((d) => monthWindowFor(now, i.timezone, anchor, d));
    // Only elapsed days of the running month: nothing dated after today is read.
    const to = wins[5].to < today ? wins[5].to : today;

    const [exp, incomes, firstExpense, firstIncome] = await Promise.all([
      ctx.loadRange(i.accountId, i.currency, wins[0].from, to),
      ctx.loadIncomes(i.accountId, i.currency, wins[0].from, to),
      ctx.prisma.expense.findFirst({
        where: {
          accountId: i.accountId,
          isDeleted: false,
          isPlanned: false,
          ...EXCLUDE_SPLIT_RECEIVABLE,
        },
        orderBy: { date: 'asc' },
        select: { date: true },
      }),
      ctx.prisma.income.findFirst({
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
        label: fmt.format(utcDate(midpoint(w))),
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
    if (months.every((m) => m.income === 0 && m.expense === 0 && m.net === 0))
      return { refusal: 'no_data' };

    return {
      data: {
        kind: 'income_vs_expense',
        months,
        net: round2(months.reduce((s, m) => s + m.net, 0)),
      },
      fxApproximate: exp.fxApproximate || incomes.fxApproximate,
    };
  },
};
