import type { Currency, BudgetPeriod } from '../entities';

export interface BudgetCategoryAllocationDto {
  categoryId: string;
  amount: number;
}

export interface CreateBudgetDto {
  localId: string;
  name: string;
  amount: number;
  currencyCode: Currency;
  period: BudgetPeriod;
  startDate: string;
  endDate?: string;
  categories?: BudgetCategoryAllocationDto[];
  alertThreshold?: number | null;
}

export interface UpdateBudgetDto {
  name?: string;
  amount?: number;
  currencyCode?: Currency;
  period?: BudgetPeriod;
  endDate?: string | null;
  categories?: BudgetCategoryAllocationDto[];
  alertThreshold?: number | null;
  isActive?: boolean;
}

export interface BudgetHistoryEntry {
  periodStart: string;
  periodEnd: string;
  /** The limit that window is measured against. */
  limit: number;
  /** `Budget.amount`; differs from `limit` for an adjusted window. */
  baseLimit?: number;
  isAdjusted?: boolean;
  note?: string | null;
  actual: number;
  isOverBudget: boolean;
}

export interface BudgetSuggestion {
  categoryId: string;
  categoryName: string;
  /** Median monthly spend of the last 3 complete financial months, rounded to a friendly number. */
  amount: number;
  monthsWithSpend: number;
  /** The category already sits in an active monthly budget; shown disabled, never overwritten. */
  alreadyBudgeted: boolean;
}

export interface BudgetSuggestionsResponse {
  eligible: boolean;
  currencyCode: string;
  monthsWithData: number;
  suggestions: BudgetSuggestion[];
}
