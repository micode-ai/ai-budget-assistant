import type { Currency, BudgetPeriod, SyncStatus } from './primitives';

export interface BudgetCategoryAllocation {
  id: string;
  budgetId: string;
  categoryId: string;
  amount: number;
  createdAt: Date;
  updatedAt: Date;
  isDeleted: boolean;
  syncVersion: number;
}

export interface BudgetSubcategorySpend {
  categoryId: string;
  categoryName: string;
  categoryColor?: string;
  spent: number;
}

export interface BudgetCategoryProgress {
  categoryId: string;
  categoryName: string;
  categoryColor?: string;
  allocated: number;
  spent: number;
  remaining: number;
  percentageUsed: number;
  isOverBudget: boolean;
  /** The category's own spend, excluding subcategories. */
  ownSpent?: number;
  /** Subcategories with spend, largest first; `spent` already includes them. */
  subcategories?: BudgetSubcategorySpend[];
}

/** A limit that replaces `Budget.amount` for one period window only. */
export interface BudgetPeriodOverride {
  id: string;
  /** First day of the window it was set for, `YYYY-MM-DD` (an ISO datetime from the API). */
  periodStart: string;
  /** The budget's period type when it was set; ignored after the type changes. */
  period: BudgetPeriod;
  /** Number on the device; the API sends a decimal string. */
  amount: number;
  note?: string | null;
}

export interface Budget {
  id: string;
  localId: string;
  serverId?: string;
  /** Server-side copy of the mobile device's local ID. Present on API responses. */
  clientId?: string | null;
  userId: string;
  accountId: string;
  name: string;
  amount: number;
  currencyCode: Currency;
  period: BudgetPeriod;
  startDate: Date;
  endDate?: Date;
  categoryAllocations?: BudgetCategoryAllocation[];
  periodOverrides?: BudgetPeriodOverride[];
  alertThreshold: number | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  isDeleted: boolean;
  syncStatus: SyncStatus;
  syncVersion: number;
}

export interface BudgetProgress {
  budget: Budget;
  /** The limit of the measured window: its override, else `budget.amount`. */
  limit: number;
  periodOverride?: BudgetPeriodOverride;
  spent: number;
  remaining: number;
  percentageUsed: number;
  isOverBudget: boolean;
  daysRemaining: number;
  /** Includes `scheduledPayments`. */
  projectedTotal: number;
  /** Unpaid instalment and advance payments that fall into this budget by the end of the period. */
  scheduledPayments?: number;
  dailyBurnRate: number;
  estimatedExhaustionDate?: Date;
  categoryBreakdown?: BudgetCategoryProgress[];
}

export interface SpendingAnomaly {
  categoryId: string;
  categoryName: string;
  currentAmount: number;
  averageAmount: number;
  percentageChange: number;
  period: string;
}

export interface BudgetPrediction {
  budgetId: string;
  budgetName: string;
  estimatedExhaustionDate?: Date;
  dailyBurnRate: number;
  daysRemaining: number;
  projectedTotal: number;
  currencyCode: string;
}
