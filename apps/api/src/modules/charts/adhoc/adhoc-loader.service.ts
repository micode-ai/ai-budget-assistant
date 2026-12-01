import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { ExchangeRateService } from '../../currency-exchange/exchange-rate.service';
import { SemanticExpenseFilterService } from '../../ai/semantic-filter/semantic-expense-filter.service';
import { buildSearchUnits, type FilterExpense } from '../../ai/utils/semantic-filter';
import { attributeToCategories } from '../../../common/utils/category-attribution';
import { applyUnitRate, getRatesSafe, unitRate } from '../../../common/utils/fx';
import {
  categoryOrSplitFilter,
  EXCLUDE_SPLIT_RECEIVABLE,
} from '../../../common/utils/expense-filters';
import {
  attributeRefund,
  EXCLUDE_REFUND_INCOME,
  loadRefundsInRange,
} from '../../../common/utils/refund-netting';
import { ChartExpenseRow, ChartRefundRow, convertRows, dayKeyOf } from '../chart-aggregation.util';
import type {
  AdhocGroupBy,
  AdhocLoaded,
  AdhocMeasure,
  AdhocUnit,
  ResolvedSubject,
} from './adhoc-chart.types';
import { ADHOC_ROW_CAP, ADHOC_UNIT_CAP } from './adhoc-chart.types';

export interface AdhocLoadInput {
  accountId: string;
  currency: string;
  measure: AdhocMeasure;
  subject: ResolvedSubject;
  /** Decides the extra columns read: receipt lines for `item`, payers for `member`, nothing else. */
  groupBy: AdhocGroupBy;
  /** Calendar day keys, inclusive. */
  from: string;
  to: string;
}

const utcDate = (key: string): Date => new Date(`${key}T00:00:00.000Z`);
const round2 = (n: number): number => Math.round(n * 100) / 100;

type Part = AdhocUnit['parts'][number];
type Line = NonNullable<AdhocUnit['lines']>[number];

const ITEMS_SELECT = {
  where: { isDeleted: false },
  select: { description: true, canonicalName: true, totalPrice: true, categoryId: true },
} as const;
const PAYER_SELECT = { userId: true, paidByUserId: true } as const;

const nonBlank = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;

/** A receipt line's label: `canonicalName` (trimmed, non-empty), else its `description`. */
const lineLabel = (it: { canonicalName?: unknown; description?: unknown }): string | null =>
  nonBlank(it.canonicalName) ?? nonBlank(it.description);

/** The one line of an expense without receipt lines: description, else merchant, else null. */
const expenseLabel = (e: { description?: unknown; merchant?: unknown }): string | null =>
  nonBlank(e.description) ?? nonBlank(e.merchant);

/** Who paid an expense: `paidByUserId ?? userId` (as `ChartDataService.loadRange(withUser)`). */
const expensePayer = (e: { paidByUserId?: string | null; userId?: string | null }) =>
  e.paidByUserId ?? e.userId ?? null;

function earliestOf(units: AdhocUnit[]): string | null {
  let min: string | null = null;
  for (const u of units) {
    const k = dayKeyOf(u.date);
    if (min === null || k < min) min = k;
  }
  return min;
}

/** Which cap bounded the read ("based on the latest N"): the unit cap is the tighter one when both hit. */
function limitOf(rowsHit: boolean, unitsHit = false): number | null {
  return unitsHit ? ADHOC_UNIT_CAP : rowsHit ? ADHOC_ROW_CAP : null;
}

function capped<T>(rows: T[], cap: number): { rows: T[]; truncated: boolean } {
  return rows.length > cap
    ? { rows: rows.slice(0, cap), truncated: true }
    : { rows, truncated: false };
}

/**
 * Reads the money behind an ad-hoc chart with exactly the bot charts' spend rules
 * (`ChartDataService.loadRange` / `loadIncomes`): not deleted, not planned, not a split receivable,
 * split attribution, refunds netted, FX through `common/utils/fx.ts` (unknown rate → row dropped and
 * `fxApproximate`). Every query is scoped to `accountId`; `isDebt` is never filtered.
 */
@Injectable()
export class AdhocLoaderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exchangeRates: ExchangeRateService,
    private readonly semanticFilter: SemanticExpenseFilterService
  ) {}

  async load(input: AdhocLoadInput): Promise<AdhocLoaded> {
    const { subject } = input;
    if (subject.kind === 'ambiguous') return this.empty(input.measure);
    if (input.measure === 'income') {
      // Income has no merchant.
      if (subject.kind === 'merchant') return this.empty('income');
      return subject.kind === 'text'
        ? this.loadIncomeText(input, subject.text)
        : this.loadIncomes(input);
    }
    return subject.kind === 'text'
      ? this.loadExpenseText(input, subject.text)
      : this.loadExpenses(input);
  }

  private empty(measure: AdhocMeasure): AdhocLoaded {
    return {
      measure,
      units: [],
      refunds: [],
      fxApproximate: false,
      truncated: false,
      truncatedLimit: null,
      earliest: null,
      matchedCount: null,
    };
  }

  private range(input: AdhocLoadInput) {
    return { gte: utcDate(input.from), lte: utcDate(input.to) };
  }

  private expenseBaseWhere(input: AdhocLoadInput) {
    return {
      accountId: input.accountId,
      isDeleted: false,
      isPlanned: false,
      ...EXCLUDE_SPLIT_RECEIVABLE,
      date: this.range(input),
    };
  }

  private async rates(currency: string, rows: { currencyCode: string }[]) {
    return rows.some((r) => r.currencyCode !== currency)
      ? getRatesSafe(this.exchangeRates, currency)
      : null;
  }

  private async loadExpenses(input: AdhocLoadInput): Promise<AdhocLoaded> {
    const { subject } = input;
    const subjectWhere =
      subject.kind === 'project'
        ? { projectExpenses: { some: { projectId: subject.id, isDeleted: false } } }
        : subject.kind === 'tag'
          ? { expenseTags: { some: { tagId: subject.id, isDeleted: false } } }
          : subject.kind === 'category'
            ? categoryOrSplitFilter(subject.ids)
            : subject.kind === 'merchant'
              ? { merchant: { in: subject.spellings } }
              : {};
    // Merchant subjects are gross (the by-merchant rule); none/project/tag/category net refunds.
    const netsRefunds = subject.kind !== 'merchant';
    const withLines = input.groupBy === 'item';
    const withPayer = input.groupBy === 'member';

    const [raw, rawRefunds] = await Promise.all([
      this.prisma.expense.findMany({
        where: { ...this.expenseBaseWhere(input), ...subjectWhere },
        select: {
          id: true,
          amount: true,
          currencyCode: true,
          date: true,
          categoryId: true,
          merchant: true,
          categorySplits: {
            where: { isDeleted: false },
            select: { categoryId: true, amount: true },
          },
          ...(withLines ? { description: true, items: ITEMS_SELECT } : {}),
          ...(withPayer ? PAYER_SELECT : {}),
        },
        orderBy: { date: 'desc' },
        take: ADHOC_ROW_CAP + 1,
      }),
      netsRefunds
        ? loadRefundsInRange(this.prisma as any, input.accountId, this.range(input))
        : Promise.resolve([]),
    ]);
    const { rows: kept, truncated } = capped(raw as any[], ADHOC_ROW_CAP);

    const rows: ChartExpenseRow[] = kept.map((r) => ({
      id: r.id,
      amount: Number(r.amount),
      currencyCode: r.currencyCode,
      date: r.date,
      categoryId: r.categoryId ?? null,
      merchant: r.merchant ?? null,
      categorySplits: (r.categorySplits ?? []).map((s: any) => ({
        categoryId: s.categoryId,
        amount: Number(s.amount),
      })),
    }));
    const rawById = new Map<string, any>(kept.map((r) => [r.id as string, r]));
    const loadedIds = new Set(rows.map((r) => r.id));
    // Every refund in the window nets, as in the bot charts (a category subject scopes it to its own
    // categories below, whatever month the original is in). A project/tag link cannot be read off a
    // refund, so there a refund counts only when its original is one of the loaded rows.
    const byLink = subject.kind === 'project' || subject.kind === 'tag';
    const refunds: ChartRefundRow[] = (rawRefunds as any[])
      .filter((f) => f.refundOfExpense && (!byLink || loadedIds.has(f.refundOfExpense.id)))
      .map((f) => ({
        amount: Number(f.amount),
        currencyCode: f.currencyCode,
        date: f.date,
        refundOfExpense: {
          id: f.refundOfExpense.id,
          amount: Number(f.refundOfExpense.amount),
          currencyCode: f.currencyCode,
          date: f.date,
          categoryId: f.refundOfExpense.categoryId ?? null,
          categorySplits: (f.refundOfExpense.categorySplits ?? []).map((s: any) => ({
            categoryId: s.categoryId,
            amount: Number(s.amount),
          })),
          // The member chart's payer on a refund original (`ChartExpenseRow.userId`, as loadRange).
          ...(withPayer ? { userId: expensePayer(f.refundOfExpense) } : {}),
        },
      }));

    const rates = await this.rates(input.currency, [...rows, ...refunds]);
    const cr = convertRows(rows, input.currency, rates);
    const cf = convertRows(refunds, input.currency, rates);

    const inSubject = subject.kind === 'category' ? new Set(subject.ids) : null;
    const keepPart = (p: { categoryId?: string | null }) =>
      !inSubject || (!!p.categoryId && inSubject.has(p.categoryId));

    const units: AdhocUnit[] = [];
    for (const r of cr.rows) {
      const parts: Part[] = attributeToCategories(r)
        .filter(keepPart)
        .map((p) => ({ categoryId: p.categoryId ?? null, amount: p.amount }));
      if (parts.length === 0) continue;
      const share = parts.reduce((s, p) => s + p.amount, 0);
      const src = rawById.get(r.id);
      units.push({
        expenseId: r.id,
        amount: round2(share),
        date: r.date,
        categoryId: r.categoryId,
        merchant: r.merchant ?? null,
        parts,
        ...(withLines
          ? {
              lines: this.expenseLines(src, {
                // Rows without a rate were dropped by convertRows, so this is always known.
                rate: unitRate(src.currencyCode, input.currency, rates) ?? 1,
                inSubject,
                share,
                expenseAmount: r.amount,
              }),
            }
          : {}),
        ...(withPayer ? { payerId: expensePayer(src) } : {}),
      });
    }

    // A category subject nets only the refund's share in its categories: re-express that share as a
    // refund whose original has exactly those parts, so `attributeRefund` downstream returns them as is.
    const subjectRefunds: ChartRefundRow[] = [];
    for (const f of cf.rows) {
      if (!inSubject) {
        subjectRefunds.push(f);
        continue;
      }
      const parts = attributeRefund(f).filter(keepPart);
      const amount = parts.reduce((s, p) => s + p.amount, 0);
      if (amount <= 0) continue;
      subjectRefunds.push({
        ...f,
        amount,
        refundOfExpense: {
          ...f.refundOfExpense!,
          amount,
          categoryId: parts[0].categoryId ?? null,
          categorySplits: parts.map((p) => ({
            categoryId: p.categoryId ?? null,
            amount: p.amount,
          })),
        },
      });
    }

    return {
      measure: 'expense',
      units,
      refunds: subjectRefunds,
      fxApproximate: cr.fxApproximate || cf.fxApproximate,
      truncated,
      truncatedLimit: limitOf(truncated),
      earliest: earliestOf(units),
      matchedCount: null,
    };
  }

  /**
   * The receipt lines behind one expense unit, each converted with the expense's own rate. Not
   * rounded here (the aggregator rounds its sums). No lines -> one line of `share`, labelled by the
   * expense.
   *
   * The lines are scaled so an expense's lines add up to what it counts for elsewhere in the chart
   * (lines rarely sum to the paid amount: discounts, deposits, OCR misses):
   * - without a category subject (none / project / tag / merchant): to what was paid, every line
   *   scaled by `paid / Σlines`;
   * - with one, never more than the in-subject share: when every line has its own `categoryId`
   *   (the receipt auto-split, ABA-398) only the lines in the subject's categories, scaled so they
   *   sum to the share — a food line on a renovation receipt is never drawn as a renovation
   *   purchase; otherwise (or when those lines sum to 0 or less) every line, scaled by
   *   `share / Σlines`.
   * When the lines sum to 0 or less there is nothing to scale against: without a subject they are
   * kept as they are, with one they are scaled by `share / expenseAmount`.
   */
  private expenseLines(
    e: { items?: any[] | null; description?: unknown; merchant?: unknown },
    o: { rate: number; inSubject: Set<string> | null; share: number; expenseAmount: number }
  ): Line[] {
    const items = (e.items ?? []).filter((it) => it != null);
    if (items.length === 0) return [{ label: expenseLabel(e), amount: o.share }];
    const all = items.map((it) => ({
      label: lineLabel(it),
      amount: applyUnitRate(Number(it.totalPrice) || 0, o.rate),
      categoryId: (it.categoryId ?? null) as string | null,
    }));
    const scaled = (list: typeof all, scale: number): Line[] =>
      list.map((l) => ({ label: l.label, amount: l.amount * scale }));
    const allSum = all.reduce((s, l) => s + l.amount, 0);
    if (!o.inSubject) return scaled(all, allSum > 0 ? o.expenseAmount / allSum : 1);
    const subjectIds = o.inSubject;
    if (all.every((l) => l.categoryId !== null)) {
      const kept = all.filter((l) => subjectIds.has(l.categoryId as string));
      const keptSum = kept.reduce((s, l) => s + l.amount, 0);
      if (keptSum > 0) return scaled(kept, o.share / keptSum);
    }
    if (allSum > 0) return scaled(all, o.share / allSum);
    return scaled(all, o.expenseAmount !== 0 ? o.share / o.expenseAmount : 0);
  }

  /**
   * Text subject: every expense in the window flattened into search units (an itemised receipt
   * becomes one unit per line), searched semantically. A matched line counts only its own price and
   * takes its expense's category. No refunds: a refund cannot be traced to a line.
   */
  private async loadExpenseText(input: AdhocLoadInput, text: string): Promise<AdhocLoaded> {
    const withLines = input.groupBy === 'item';
    const withPayer = input.groupBy === 'member';
    const raw: any[] = await this.prisma.expense.findMany({
      where: this.expenseBaseWhere(input),
      select: {
        id: true,
        amount: true,
        currencyCode: true,
        date: true,
        categoryId: true,
        description: true,
        merchant: true,
        category: { select: { name: true } },
        categorySplits: {
          where: { isDeleted: false },
          select: { categoryId: true, amount: true },
        },
        items: {
          where: { isDeleted: false },
          select: { id: true, description: true, canonicalName: true, totalPrice: true },
        },
        ...(withPayer ? PAYER_SELECT : {}),
      },
      orderBy: { date: 'desc' },
      take: ADHOC_ROW_CAP + 1,
    });
    const capRows = capped(raw, ADHOC_ROW_CAP);

    const rates = await this.rates(input.currency, capRows.rows);
    let fxApproximate = false;
    const rateOf = new Map<string, number>();
    const priced = capRows.rows.filter((r) => {
      const rate = unitRate(r.currencyCode, input.currency, rates);
      if (rate === null) {
        fxApproximate = true;
        return false;
      }
      rateOf.set(r.id, rate);
      return true;
    });
    const byId = new Map(priced.map((r) => [r.id as string, r]));
    const itemById = new Map<string, any>(
      priced.flatMap((r) => (r.items ?? []).map((it: any) => [it.id as string, it] as const))
    );

    const units = buildSearchUnits(
      priced.map((r) => ({
        id: r.id,
        amount: Number(r.amount),
        currencyCode: r.currencyCode,
        description: r.description,
        merchant: r.merchant,
        category: r.category?.name ?? null,
        items: (r.items ?? []).map((it: any) => ({
          id: it.id,
          description: it.description,
          canonicalName: it.canonicalName,
          totalPrice: Number(it.totalPrice),
        })),
      })),
      // Every row here has a known rate (unpriced rows were dropped above).
      (amount, from) => ({
        amount: applyUnitRate(amount, unitRate(from ?? input.currency, input.currency, rates) ?? 1),
        currencyCode: input.currency,
      })
    );
    const capUnits = capped(units, ADHOC_UNIT_CAP);
    const matched = await this.semanticFilter.filter(capUnits.rows, text);

    const out: AdhocUnit[] = [];
    for (const u of capUnits.rows) {
      if (!matched.has(u.id)) continue;
      const e = byId.get(u.expenseId);
      if (!e) continue;
      const categoryId: string | null = e.categoryId ?? null;
      let parts: Part[];
      if (u.isItem) {
        parts = [{ categoryId, amount: u.amount }];
      } else {
        const rate = rateOf.get(e.id) ?? 1;
        const conv = (n: unknown) => applyUnitRate(Number(n) || 0, rate);
        parts = attributeToCategories({
          amount: conv(e.amount),
          categoryId,
          categorySplits: (e.categorySplits ?? []).map((s: any) => ({
            categoryId: s.categoryId,
            amount: conv(s.amount),
          })),
        }).map((p) => ({ categoryId: p.categoryId ?? null, amount: p.amount }));
      }
      out.push({
        expenseId: e.id,
        amount: round2(u.amount),
        date: e.date,
        categoryId,
        merchant: e.merchant ?? null,
        parts,
        // A unit here is already one line (a matched receipt line, or an expense without lines).
        ...(withLines
          ? {
              lines: [
                {
                  label: u.isItem ? lineLabel(itemById.get(u.id) ?? {}) : expenseLabel(e),
                  amount: u.amount,
                },
              ],
            }
          : {}),
        ...(withPayer ? { payerId: expensePayer(e) } : {}),
      });
    }

    return {
      measure: 'expense',
      units: out,
      refunds: [],
      fxApproximate,
      truncated: capRows.truncated || capUnits.truncated,
      truncatedLimit: limitOf(capRows.truncated, capUnits.truncated),
      earliest: earliestOf(out),
      matchedCount: out.length,
    };
  }

  private incomeBaseWhere(input: AdhocLoadInput) {
    return {
      accountId: input.accountId,
      isDeleted: false,
      ...EXCLUDE_SPLIT_RECEIVABLE,
      ...EXCLUDE_REFUND_INCOME,
      date: this.range(input),
    };
  }

  private async readIncomes(input: AdhocLoadInput, subjectWhere: Record<string, unknown>) {
    const raw: any[] = await this.prisma.income.findMany({
      where: { ...this.incomeBaseWhere(input), ...subjectWhere },
      select: {
        id: true,
        amount: true,
        currencyCode: true,
        date: true,
        categoryId: true,
        description: true,
        ...(input.groupBy === 'member' ? { userId: true } : {}),
      },
      orderBy: { date: 'desc' },
      take: ADHOC_ROW_CAP + 1,
    });
    const { rows, truncated } = capped(raw, ADHOC_ROW_CAP);
    const mapped = rows.map((r) => ({
      id: r.id as string,
      amount: Number(r.amount),
      currencyCode: r.currencyCode as string,
      date: r.date as Date,
      categoryId: (r.categoryId ?? null) as string | null,
      description: (r.description ?? null) as string | null,
      ...(input.groupBy === 'member' ? { payerId: (r.userId ?? null) as string | null } : {}),
    }));
    const rates = await this.rates(input.currency, mapped);
    const c = convertRows(mapped, input.currency, rates);
    return { rows: c.rows, fxApproximate: c.fxApproximate, truncated };
  }

  private toIncomeUnit(r: {
    id: string;
    amount: number;
    date: Date;
    categoryId: string | null;
    payerId?: string | null;
  }): AdhocUnit {
    return {
      expenseId: r.id,
      amount: round2(r.amount),
      date: r.date,
      categoryId: r.categoryId,
      merchant: null,
      parts: [{ categoryId: r.categoryId, amount: r.amount }],
      // Read only for `member`: an income's payer is the user who logged it.
      ...('payerId' in r ? { payerId: r.payerId ?? null } : {}),
    };
  }

  /** Same rules as `ChartDataService.loadIncomes`; linked refunds are not income. */
  private async loadIncomes(input: AdhocLoadInput): Promise<AdhocLoaded> {
    const { subject } = input;
    const subjectWhere =
      subject.kind === 'project'
        ? { projectIncomes: { some: { projectId: subject.id, isDeleted: false } } }
        : subject.kind === 'tag'
          ? { incomeTags: { some: { tagId: subject.id, isDeleted: false } } }
          : subject.kind === 'category'
            ? { categoryId: { in: subject.ids } }
            : {};
    const r = await this.readIncomes(input, subjectWhere);
    const units = r.rows.map((row) => this.toIncomeUnit(row));
    return {
      measure: 'income',
      units,
      refunds: [],
      fxApproximate: r.fxApproximate,
      truncated: r.truncated,
      truncatedLimit: limitOf(r.truncated),
      earliest: earliestOf(units),
      matchedCount: null,
    };
  }

  /** Text subject for income: incomes have no line items, so each income is one unit (description). */
  private async loadIncomeText(input: AdhocLoadInput, text: string): Promise<AdhocLoaded> {
    const r = await this.readIncomes(input, {});
    const capUnits = capped(r.rows, ADHOC_UNIT_CAP);
    const units: FilterExpense[] = capUnits.rows.map((row) => ({
      id: row.id,
      description: row.description,
      amount: row.amount,
      currencyCode: input.currency,
    }));
    const matched = await this.semanticFilter.filter(units, text);
    const out = capUnits.rows
      .filter((row) => matched.has(row.id))
      .map((row) => this.toIncomeUnit(row));
    return {
      measure: 'income',
      units: out,
      refunds: [],
      fxApproximate: r.fxApproximate,
      truncated: r.truncated || capUnits.truncated,
      truncatedLimit: limitOf(r.truncated, capUnits.truncated),
      earliest: earliestOf(out),
      matchedCount: out.length,
    };
  }
}
