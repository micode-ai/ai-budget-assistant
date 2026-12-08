import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { convertAmount, getRatesSafe } from '../../common/utils/fx';
import { attributeToCategories } from '../../common/utils/category-attribution';
import type { NeedsWantsResponse, NeedsWantsMonth, NeedsWantsCategory } from '@budget/shared-types';
import { resolveSpendingNature, essentialPct, type NatureCategory } from './spending-nature.util';

const MAX_EXPENSES = 20000;

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Essential vs flexible spend per calendar month. Computed per request, no
 * table of its own. See docs/contracts/needs-vs-wants-split.md.
 */
@Injectable()
export class NeedsWantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  async getSplit(accountId: string, base: string, monthsBack = 6, now: Date = new Date()): Promise<NeedsWantsResponse> {
    const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { encryptionTier: true } });
    if ((account?.encryptionTier ?? 0) >= 2) {
      return { encryptionRestricted: true, baseCurrency: base } as NeedsWantsResponse;
    }
    const n = Math.min(12, Math.max(1, Math.floor(monthsBack) || 6));
    const start = new Date(now.getFullYear(), now.getMonth() - (n - 1), 1);
    const rates = await getRatesSafe(this.exchangeRateService, base);
    let fxApproximate = false;

    const [cats, expenses] = await Promise.all([
      this.prisma.category.findMany({
        where: { OR: [{ isSystem: true }, { accountId }], type: 'expense' },
        select: { id: true, name: true, icon: true, parentId: true, systemKey: true, spendingNature: true },
      }),
      this.prisma.expense.findMany({
        where: {
          accountId, isDeleted: false, isPlanned: false, isDebtRepayment: false, ...EXCLUDE_SPLIT_RECEIVABLE,
          date: { gte: start },
        },
        select: {
          date: true, amount: true, currencyCode: true, categoryId: true,
          category: { select: { id: true, name: true } },
          categorySplits: { select: { amount: true, categoryId: true, isDeleted: true, category: { select: { id: true, name: true } } } },
        },
        take: MAX_EXPENSES,
      }),
    ]);

    const byId = new Map<string, NatureCategory & { name: string; icon: string | null }>(
      cats.map((c) => [c.id, { ...c, parentId: c.parentId, systemKey: c.systemKey, spendingNature: c.spendingNature }]),
    );
    const months = new Map<string, NeedsWantsMonth>();
    for (let i = 0; i < n; i++) {
      const m = monthKey(new Date(start.getFullYear(), start.getMonth() + i, 1));
      months.set(m, { month: m, essential: 0, flexible: 0, unsorted: 0 });
    }
    const currentKey = monthKey(now);
    const perCategory = new Map<string, NeedsWantsCategory>();

    for (const e of expenses) {
      const bucket = months.get(monthKey(new Date(e.date)));
      if (!bucket) continue;
      for (const part of attributeToCategories(e as never)) {
        const converted = convertAmount(part.amount, e.currencyCode, base, rates);
        if (e.currencyCode !== base) fxApproximate = true;
        if (converted === null) { fxApproximate = true; continue; }
        const cat = part.categoryId ? byId.get(part.categoryId) : undefined;
        const { nature, source } = resolveSpendingNature(cat, byId);
        bucket[nature ?? 'unsorted'] += converted;
        if (bucket.month === currentKey) {
          const key = part.categoryId ?? 'none';
          const row = perCategory.get(key) ?? {
            categoryId: part.categoryId ?? null, name: cat?.name ?? part.categoryName, icon: cat?.icon ?? null,
            nature, source, amount: 0,
          };
          row.amount += converted;
          perCategory.set(key, row);
        }
      }
    }

    const r2 = (v: number) => Math.round(v * 100) / 100;
    const list = [...months.values()].map((m) => ({ ...m, essential: r2(m.essential), flexible: r2(m.flexible), unsorted: r2(m.unsorted) }));
    const cur = list.find((m) => m.month === currentKey) ?? { essential: 0, flexible: 0, unsorted: 0 };
    return {
      baseCurrency: base,
      months: list,
      current: { essential: cur.essential, flexible: cur.flexible, unsorted: cur.unsorted, essentialPct: essentialPct(cur.essential, cur.flexible) },
      categories: [...perCategory.values()].map((c) => ({ ...c, amount: r2(c.amount) })).sort((a, b) => b.amount - a.amount),
      fxApproximate,
    };
  }
}
