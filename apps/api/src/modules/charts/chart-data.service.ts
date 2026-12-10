import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { BudgetsService } from '../budgets/budgets.service';
import { SafeToSpendService } from '../insights/safe-to-spend.service';
import { DebtsService } from '../debts/debts.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { getRatesSafe } from '../../common/utils/fx';
import { EXCLUDE_REFUND_INCOME, loadRefundsInRange } from '../../common/utils/refund-netting';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { ChartExpenseRow, ChartRefundRow, convertRows } from './chart-aggregation.util';
import { chartLabel } from './chart-labels';
import { CHART_LOADERS } from './loaders';
import {
  utcDate,
  type ChartLoader,
  type ChartLoaderContext,
  type ChartLoadInput,
  type ChartLoadResult,
  type Loaded,
} from './loaders/chart-loader';

export type { ChartLoadInput, ChartLoadResult };

@Injectable()
export class ChartDataService implements ChartLoaderContext {
  readonly logger = new Logger(ChartDataService.name);
  private readonly loaders = new Map<string, ChartLoader>(CHART_LOADERS.map((l) => [l.type, l]));

  constructor(
    readonly prisma: PrismaService,
    readonly budgets: BudgetsService,
    readonly safeToSpend: SafeToSpendService,
    readonly exchangeRates: ExchangeRateService,
    readonly debts: DebtsService
  ) {}

  /** A registry lookup: the loader declares whether its chart draws tier-1 ciphertext names. */
  async load(input: ChartLoadInput): Promise<ChartLoadResult> {
    const { req, encryptionTier } = input;
    if (encryptionTier >= 2) return { refusal: 'encrypted_full' };
    const loader = this.loaders.get(req.type);
    if (!loader) return { refusal: 'no_data' };
    if (encryptionTier === 1 && loader.namesEncrypted) return { refusal: 'encrypted_names' };
    return loader.load(this, input);
  }

  /** Rows + refunds dated in [from, to] (calendar day keys), converted to `currency`. */
  async loadRange(
    accountId: string,
    currency: string,
    from: string,
    to: string,
    withMerchant = false,
    withUser = false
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
          ...(withUser ? { userId: true, paidByUserId: true } : {}),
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
      ...(withUser ? { userId: r.paidByUserId ?? r.userId ?? null } : {}),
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
            ...(withUser
              ? { userId: f.refundOfExpense.paidByUserId ?? f.refundOfExpense.userId ?? null }
              : {}),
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

  /** The account's categories by id (name + parent), shared by the category-based charts. */
  async loadCategoryIndex(
    accountId: string
  ): Promise<Map<string, { name: string; parentId: string | null }>> {
    const cats = await this.prisma.category.findMany({
      where: { accountId },
      select: { id: true, name: true, parentId: true },
    });
    return new Map(
      (cats as any[]).map((c) => [c.id, { name: c.name, parentId: c.parentId ?? null }])
    );
  }

  categoryName(
    lang: string,
    byId: Map<string, { name: string; parentId: string | null }>,
    id: string | null
  ): string {
    return id === null
      ? chartLabel(lang, 'unnamed')
      : (byId.get(id)?.name ?? chartLabel(lang, 'unnamed'));
  }

  /**
   * Incomes dated in [from, to], converted to `currency`. Same rules as the Analytics income total:
   * not deleted, not a split receivable, and linked refunds are not income (they net spend instead).
   * Debts and transfer-opt-in incomes count, exactly as in the app's cash flow.
   */
  async loadIncomes(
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
}
