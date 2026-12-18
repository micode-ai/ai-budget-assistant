import { useEffect } from 'react';
import type { PaymentBucket } from '@/features/expenses/paymentMethod';
import { useCategoryStore } from '@/stores/categoryStore';
import { useTagStore } from '@/stores/tagStore';
import { useProjectStore } from '@/stores/projectStore';
import { useFilteredTransactions } from './useFilteredTransactions';
import { useDailySpending } from './useDailySpending';
import { useCategoryAnalytics } from './useCategoryAnalytics';
import { useMerchantAnalytics } from './useMerchantAnalytics';
import { useMemberAnalytics } from './useMemberAnalytics';
import { useIncomeAnalytics } from './useIncomeAnalytics';
import { useSummaryAnalytics } from './useSummaryAnalytics';
import { useBudgetComparison } from './useBudgetComparison';
import { useDayOfWeekAnalytics } from './useDayOfWeekAnalytics';
import { usePeriodComparison } from './usePeriodComparison';
import { useSpendingAnomalies } from './useSpendingAnomalies';
import { useCashFlowAnalytics } from './useCashFlowAnalytics';
import { useItemBreakdown } from './useItemBreakdown';
import { useTagSpending } from './useTagSpending';
import { useProjectSpending } from './useProjectSpending';
import { useYearOverYear } from './useYearOverYear';
import { useMonthMovers } from './useMonthMovers';
import { useSpendingCalendar } from './useSpendingCalendar';

// ─── Types (public API, re-exported for consumers) ───────────────────────────

export type TimeRange = 'week' | 'month' | 'year';

export interface DailySpending {
  date: string;
  amount: number;
  dayLabel: string;
}

export interface CategorySpending {
  categoryId: string | null;
  name: string;
  amount: number;
  percentage: number;
  color: string;
  vsAverage: number | null;
  /** Subcategories rolled into this row; non-empty means drillable. */
  children?: CategorySpending[];
  /** Synthetic "(no subcategory)" slice carrying a parent's own spend. */
  isParentSelf?: boolean;
}

export interface AnalyticsSummary {
  totalSpent: number;
  totalDiscountSavings: number;
  /**
   * Sum of `Expense.depositAmount` over the filtered period, in the display
   * currency. Local, single-pass, no cross-currency conversion (same caveat
   * `totalDiscountSavings` already carries) — only used to gate whether the
   * "Deposits paid" Quick Insights row shows at all; the tapped-through
   * breakdown always comes from `GET /analytics/savings-detail`, which does
   * real FX conversion.
   */
  totalDepositsPaid: number;
  /** Sum of `Expense.tipAmount` (part of `totalSpent`, not extra), display currency, local single pass. */
  totalTipsPaid: number;
  /** Spend per payment method, display currency (ABA-959). Untagged rows are the `unspecified` bucket. */
  paymentBreakdown: PaymentBucket[];
  averagePerDay: number;
  transactionCount: number;
  trend: number;
  vsAverage: number;
  highestSpendingDay: string | null;
  mostExpensiveCategory: string | null;
}

export interface ItemBreakdown {
  description: string;
  totalSpent: number;
  count: number;
  avgPrice: number;
}

export interface BudgetComparison {
  budgetId: string;
  name: string;
  budgetAmount: number;
  spent: number;
  percentageUsed: number;
  isOverBudget: boolean;
  currencyCode: import('@budget/shared-types').Currency;
}

export interface DayOfWeekSpending {
  dayIndex: number;
  dayLabel: string;
  totalAmount: number;
  transactionCount: number;
  /** Average per occurrence of this weekday in the period (up to today). */
  averageAmount?: number;
  /** Share of total spending, 0..1. */
  share?: number;
}

export interface PeriodComparison {
  currentTotal: number;
  previousTotal: number;
  changePercent: number;
  /**
   * The current period is still in progress, so both comparisons (this one and
   * `AnalyticsSummary.vsAverage`) are against the SAME days of the earlier
   * periods, and the copy must say "at this point last month", not "last month".
   */
  isPartial: boolean;
}

export interface SpendingAnomalyItem {
  categoryId: string;
  categoryName: string;
  currentAmount: number;
  averageAmount: number;
  percentageChange: number;
  period: string;
}

export interface BudgetPredictionItem {
  budgetId: string;
  budgetName: string;
  estimatedExhaustionDate?: string;
  dailyBurnRate: number;
  daysRemaining: number;
  projectedTotal: number;
  currencyCode: string;
}

export interface TagSpending {
  tagId: string;
  name: string;
  amount: number;
  percentage: number;
  color: string;
}

export interface ProjectSpending {
  projectId: string;
  name: string;
  amount: number;
  percentage: number;
  color: string;
  budget?: number;
}

export interface MerchantSpending {
  merchant: string;
  amount: number;
  percentage: number;
  color: string;
  /** Expenses at this merchant in the period (case-insensitive group). */
  visits: number;
  averageTicket: number;
  /** The "Other" remainder slice: no per-merchant stats line. */
  isOther?: boolean;
}

export interface MemberSpending {
  userId: string | null;
  name: string;
  amount: number;
  percentage: number;
  color: string;
}

export interface IncomeCategorySpending {
  categoryId: string | null;
  name: string;
  amount: number;
  percentage: number;
  color: string;
  children?: IncomeCategorySpending[];
  isParentSelf?: boolean;
}

// ─── Composition hook ────────────────────────────────────────────────────────

export function useAnalytics(
  timeRange: TimeRange = 'month',
  currencyCode?: string,
  selectedMonth?: number,
  selectedYear?: number,
) {
  const { categories, loadCategories } = useCategoryStore();
  const { tags, loadTags } = useTagStore();
  const { projects, loadProjects } = useProjectStore();

  useEffect(() => {
    if (categories.length === 0) loadCategories();
    if (tags.length === 0) loadTags();
    if (projects.length === 0) loadProjects();
  }, [categories.length, tags.length, projects.length, loadCategories, loadTags, loadProjects]);

  const { dateRange } = useFilteredTransactions(timeRange, currencyCode, selectedMonth, selectedYear);
  const { dailySpending } = useDailySpending(timeRange, currencyCode, selectedMonth, selectedYear);
  const { categorySpending } = useCategoryAnalytics(timeRange, currencyCode, selectedMonth, selectedYear);
  const { merchantSpending } = useMerchantAnalytics(timeRange, currencyCode, selectedMonth, selectedYear);
  const { memberSpending } = useMemberAnalytics(timeRange, currencyCode, selectedMonth, selectedYear);
  const { incomeByCategory } = useIncomeAnalytics(timeRange, currencyCode, selectedMonth, selectedYear);
  const { summary } = useSummaryAnalytics(timeRange, currencyCode, selectedMonth, selectedYear);
  const { budgetComparison } = useBudgetComparison(timeRange, currencyCode, selectedMonth, selectedYear);
  const { dayOfWeekSpending } = useDayOfWeekAnalytics(timeRange, currencyCode, selectedMonth, selectedYear);
  const { periodComparison } = usePeriodComparison(timeRange, currencyCode, selectedMonth, selectedYear);
  const { anomalies, predictions } = useSpendingAnomalies(categorySpending, timeRange, dateRange.startDate);
  const cashFlowAnalytics = useCashFlowAnalytics(timeRange, currencyCode, selectedMonth, selectedYear);
  const { itemBreakdown } = useItemBreakdown(timeRange, currencyCode, selectedMonth, selectedYear);
  const { tagSpending } = useTagSpending(timeRange, currencyCode, selectedMonth, selectedYear);
  const { projectSpending } = useProjectSpending(timeRange, currencyCode, selectedMonth, selectedYear);
  const yearOverYear = useYearOverYear(timeRange, currencyCode, selectedMonth, selectedYear);
  const monthMovers = useMonthMovers(timeRange, currencyCode, selectedMonth, selectedYear);
  const spendingCalendar = useSpendingCalendar(currencyCode);

  return {
    isLoading: false,
    dailySpending,
    categorySpending,
    merchantSpending,
    memberSpending,
    incomeByCategory,
    summary,
    dateRange,
    itemBreakdown,
    budgetComparison,
    dayOfWeekSpending,
    periodComparison,
    anomalies,
    predictions,
    cashFlowAnalytics,
    tagSpending,
    projectSpending,
    yearOverYear,
    monthMovers,
    spendingCalendar,
  };
}
