import type { Logger } from '@nestjs/common';
import type { PrismaService } from '../../../database/prisma.service';
import type { BudgetsService } from '../../budgets/budgets.service';
import type { SafeToSpendService } from '../../insights/safe-to-spend.service';
import type { DebtsService } from '../../debts/debts.service';
import type { ExchangeRateService } from '../../currency-exchange/exchange-rate.service';
import type { ChartExpenseRow, ChartRefundRow } from '../chart-aggregation.util';
import type { ChartData, ChartRefusal, ChartRequest } from '../chart-types';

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

export interface Loaded {
  rows: ChartExpenseRow[];
  refunds: ChartRefundRow[];
  fxApproximate: boolean;
  /** No expense and no refund rows at all in the window (before conversion). */
  empty: boolean;
}

/** What a loader may use: the injected services plus the shared range/category helpers. */
export interface ChartLoaderContext {
  readonly prisma: PrismaService;
  readonly budgets: BudgetsService;
  readonly safeToSpend: SafeToSpendService;
  readonly exchangeRates: ExchangeRateService;
  readonly debts: DebtsService;
  readonly logger: Logger;
  loadRange(
    accountId: string,
    currency: string,
    from: string,
    to: string,
    withMerchant?: boolean,
    withUser?: boolean
  ): Promise<Loaded>;
  loadIncomes(
    accountId: string,
    currency: string,
    from: string,
    to: string
  ): Promise<{
    rows: { amount: number; currencyCode: string; date: Date }[];
    fxApproximate: boolean;
    empty: boolean;
  }>;
  loadCategoryIndex(
    accountId: string
  ): Promise<Map<string, { name: string; parentId: string | null }>>;
  categoryName(
    lang: string,
    byId: Map<string, { name: string; parentId: string | null }>,
    id: string | null
  ): string;
}

/**
 * One chart type. `namesEncrypted` MUST be declared: true means the chart draws
 * tier-1 ciphertext names (categories, merchants, descriptions, debt contacts), so
 * it is refused at `encryptionTier === 1`.
 */
export interface ChartLoader {
  readonly type: ChartRequest['type'];
  readonly namesEncrypted: boolean;
  load(ctx: ChartLoaderContext, input: ChartLoadInput): Promise<ChartLoadResult>;
}

export const round2 = (n: number): number => Math.round(n * 100) / 100;
export const utcDate = (key: string): Date => new Date(`${key}T00:00:00.000Z`);

export function sumMap(m: Map<string | null, number>): number {
  let s = 0;
  for (const v of m.values()) s += v;
  return s;
}
