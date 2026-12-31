import type { UsageProbe } from '../catalog/featureRegistry';

export type FirstWeekStepId = 'expense' | 'receipt' | 'income' | 'wallet' | 'budget' | 'goal';

/** What a row of the card opens: a step, or the partner invitation under the steps. */
export type FirstWeekOpenId = FirstWeekStepId | 'partner';

export interface FirstWeekStep {
  id: FirstWeekStepId;
  featureId: string;
  probe: UsageProbe;
  route: string;
  labelKey: string;
}

export const FIRST_WEEK_DAYS = 7;

export const FIRST_WEEK_STEPS: readonly FirstWeekStep[] = [
  { id: 'expense', featureId: 'add-expense', probe: 'expenses', route: '/expense/new', labelKey: 'firstWeek.steps.expense' },
  { id: 'receipt', featureId: 'scan-receipt', probe: 'receiptExpenses', route: '/expense/receipt', labelKey: 'firstWeek.steps.receipt' },
  { id: 'income', featureId: 'add-income', probe: 'incomes', route: '/income/new', labelKey: 'firstWeek.steps.income' },
  { id: 'wallet', featureId: 'wallet', probe: 'walletBalances', route: '/wallet/set-balance', labelKey: 'firstWeek.steps.wallet' },
  { id: 'budget', featureId: 'budgets', probe: 'budgets', route: '/budget/new', labelKey: 'firstWeek.steps.budget' },
  { id: 'goal', featureId: 'goals', probe: 'goals', route: '/goals/new', labelKey: 'firstWeek.steps.goal' },
];
