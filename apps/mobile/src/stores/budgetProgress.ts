/**
 * budgetProgress.ts — budget progress/projection computation extracted from
 * budgetStore.ts. Pure functions over a `budgets` array (no `set`/`get`
 * needed, unlike the CRUD/sync modules) so they can be unit-tested without
 * mocking Zustand — the store's `getBudgetProgress`/`getMonthlyBudgetSummary`
 * are now thin wrappers that pass `get().budgets` through.
 *
 * The projection arithmetic itself (`projectBudgetSpend`) is NOT
 * reimplemented here — it is imported from `@budget/shared-utils`, the
 * canonical mirror of `apps/api/src/common/utils/budget-projection.ts`
 * (ABA-523's "mean of daily totals excluding the largest day" fix). This
 * module only assembles the period/attribution/category-breakdown context
 * around that shared formula so the mobile UI can render offline.
 */
import type { Budget, BudgetProgress, BudgetCategoryProgress } from '@budget/shared-types';
import {
  projectBudgetSpend,
  computeBudgetPeriod,
  expandAllocatedCategoryIds,
  rollUpAllocationSpend,
  findPeriodOverride,
  resolvePeriodLimit,
  resolveAllocationLimit,
} from '@budget/shared-utils';
import { useExpenseStore } from './expenseStore';
import { useCategoryStore } from './categoryStore';
import { useInstallmentStore } from './installmentStore';
import { scheduledForBudget } from '@/features/budgets/scheduledForBudget';
import { useExchangeRateStore } from './exchangeRateStore';
import { readAnchorDay } from '@/hooks/useFinancialMonth';
import { filterConsumption } from '@/utils/consumption';
import { categoryLabel } from '@/utils/entityLabel';
import { attributeBudgetSpend } from '@/features/budgets/budgetAttribution';

export function computeBudgetProgress(
  budgets: Budget[],
  budgetId: string,
  referenceDate?: Date,
): BudgetProgress | null {
  const budget = budgets.find((b) => b.id === budgetId);
  if (!budget || budget.isDeleted) return null;

  const expenses = filterConsumption(useExpenseStore.getState().expenses).filter(
    // `isPlanned` is filtered in SQL by loadAllExpenses on native, but the
    // web build has no SQLite and takes this list from the server pull.
    (e) => !e.isDeleted && !e.isPlanned,
  );

  const now = referenceDate ?? new Date();
  // Store, not a component — reads the anchor via the shared, unit-tested
  // readAnchorDay() helper rather than useFinancialMonth (which is a hook).
  const anchorDay = readAnchorDay();
  const { periodStart, periodEnd } = computeBudgetPeriod(budget, now, anchorDay);

  // Filter expenses for this budget period and matching currency
  let periodExpenses = expenses.filter((e) => {
    const expenseDate = new Date(e.date);
    return expenseDate >= periodStart && expenseDate <= periodEnd;
  });

  // Filter by currency to match budget currency
  periodExpenses = periodExpenses.filter((e) => e.currencyCode === budget.currencyCode);

  // Multi-category support
  const allocations = budget.categoryAllocations || [];
  const hasMultiCategory = allocations.length > 0;

  const allocIds = allocations.map((a) => a.categoryId);
  const categories = useCategoryStore.getState().categories;
  // Expanded set: an allocated parent also counts its subcategories. Each
  // expense part is still summed once, so the overall `spent` never doubles.
  const categorySet = hasMultiCategory
    ? expandAllocatedCategoryIds(allocIds, categories)
    : null;

  const attribution = attributeBudgetSpend(periodExpenses, categorySet);
  const spent = attribution.spent;
  const periodOverride = findPeriodOverride(budget, periodStart, periodEnd);
  const limit = resolvePeriodLimit(budget, periodStart, periodEnd);
  const remaining = Math.max(0, limit - spent);
  const percentageUsed = limit > 0 ? (spent / limit) * 100 : 0;
  const isOverBudget = spent > limit;

  // Calculate days remaining
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysRemaining = Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / msPerDay));

  // Project total spending
  const daysPassed = Math.max(1, Math.ceil((now.getTime() - periodStart.getTime()) / msPerDay));
  const totalDays = Math.ceil((periodEnd.getTime() - periodStart.getTime()) / msPerDay);

  const estimate = projectBudgetSpend({
    spent,
    dailyTotals: [...attribution.byDay.values()],
    daysElapsed: daysPassed,
    totalDays,
  });

  // `spent` when it declines to project (too little of the period behind
  // us). Deliberately not a nullable field: every consumer gates its
  // sentence on `projectedTotal > budget.amount`, so the money already
  // spent is both the honest floor and the value that makes them all fall
  // silent. Mirrors `budgets.service.ts`.
  // Payments already promised to a plan are known, not estimated, so they are added on top.
  const { plans, loadedAccountId } = useInstallmentStore.getState();
  const scheduledPayments =
    loadedAccountId === budget.accountId
      ? scheduledForBudget(
          plans,
          { currencyCode: budget.currencyCode, categories: categorySet },
          { start: periodStart, end: periodEnd },
          new Date(),
        )
      : 0;
  const projectedTotal = (estimate.projectedTotal ?? spent) + scheduledPayments;
  const dailyBurnRate = estimate.dailyRate ?? 0;

  // Estimate exhaustion date
  let estimatedExhaustionDate: Date | undefined;
  const free = remaining - scheduledPayments;
  if (dailyBurnRate > 0 && free > 0) {
    const daysUntilExhaustion = free / dailyBurnRate;
    const exhaustionDate = new Date(now.getTime() + daysUntilExhaustion * msPerDay);
    if (exhaustionDate <= periodEnd) {
      estimatedExhaustionDate = exhaustionDate;
    }
  }

  // Per-category breakdown for multi-category budgets
  let categoryBreakdown: BudgetCategoryProgress[] | undefined;
  if (hasMultiCategory) {
    const rolled = rollUpAllocationSpend(attribution.byCategory, allocIds, categories);
    const catById = new Map(categories.map((c) => [c.id, c]));
    categoryBreakdown = allocations.map((alloc) => {
      const roll = rolled.get(alloc.categoryId);
      const catSpent = roll?.spent ?? 0;
      const cat = catById.get(alloc.categoryId);
      const allocated = resolveAllocationLimit(alloc.amount, allocations.length, budget.amount, limit);
      const subcategories = (roll?.children ?? []).map((ch) => {
        const child = catById.get(ch.categoryId);
        return {
          categoryId: ch.categoryId,
          categoryName: categoryLabel(child),
          categoryColor: child?.color,
          spent: ch.spent,
        };
      });
      return {
        categoryId: alloc.categoryId,
        categoryName: categoryLabel(cat),
        categoryColor: cat?.color,
        allocated,
        spent: catSpent,
        remaining: Math.max(0, allocated - catSpent),
        percentageUsed: allocated > 0 ? (catSpent / allocated) * 100 : 0,
        isOverBudget: catSpent > allocated,
        ownSpent: roll?.ownSpent ?? catSpent,
        subcategories,
      };
    });
  }

  return {
    budget,
    limit,
    periodOverride,
    spent,
    remaining,
    percentageUsed,
    isOverBudget,
    daysRemaining,
    projectedTotal,
    scheduledPayments,
    dailyBurnRate,
    estimatedExhaustionDate,
    categoryBreakdown,
  };
}

export interface MonthlyBudgetSummary {
  totalAmount: number;
  totalSpent: number;
  // Count of active monthly budgets. When isOverall=true the card shows
  // only the overall; this count still reflects all active monthlies and
  // is used to decide whether the card is rendered at all.
  budgetCount: number;
  isOverall: boolean;
}

export function computeMonthlyBudgetSummary(budgets: Budget[]): MonthlyBudgetSummary {
  const activeMonthly = budgets.filter(
    (b) => b.isActive && !b.isDeleted && b.period === 'monthly',
  );

  const { rates, baseCurrency } = useExchangeRateStore.getState();
  const convertToBase = (amount: number, fromCurrency: string) => {
    if (!baseCurrency || fromCurrency === baseCurrency) return amount;
    const rate = rates[fromCurrency];
    if (!rate || rate === 0) return amount;
    return amount / rate;
  };

  if (activeMonthly.length === 0) {
    return { totalAmount: 0, totalSpent: 0, budgetCount: 0, isOverall: false };
  }

  const overall = activeMonthly.find(
    (b) => !b.categoryAllocations || b.categoryAllocations.length === 0,
  );

  // progress.spent is always in the budget's own currency —
  // computeBudgetProgress filters expenses by budget.currencyCode and does
  // not convert. Both amount and spent are converted to base here in
  // parallel.
  if (overall) {
    const progress = computeBudgetProgress(budgets, overall.id);
    const spent = progress ? progress.spent : 0;
    return {
      totalAmount: convertToBase(progress?.limit ?? overall.amount, overall.currencyCode),
      totalSpent: convertToBase(spent, overall.currencyCode),
      budgetCount: activeMonthly.length,
      isOverall: true,
    };
  }

  let totalAmount = 0;
  let totalSpent = 0;
  for (const b of activeMonthly) {
    const progress = computeBudgetProgress(budgets, b.id);
    totalAmount += convertToBase(progress?.limit ?? b.amount, b.currencyCode);
    if (progress) {
      totalSpent += convertToBase(progress.spent, b.currencyCode);
    }
  }

  return {
    totalAmount,
    totalSpent,
    budgetCount: activeMonthly.length,
    isOverall: false,
  };
}
