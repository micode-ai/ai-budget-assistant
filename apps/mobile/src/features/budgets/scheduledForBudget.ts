import type { InstallmentPlan } from '@budget/shared-types';
import { toDateInputValue } from '@/utils/dateInput';

/**
 * Unpaid instalment and advance payments that will land in a budget by the end of its period. In the
 * running period an overdue one counts too: it is still to be paid. Mirrors
 * `BudgetsService.scheduledPayments`.
 */
export function scheduledForBudget(
  plans: readonly InstallmentPlan[],
  budget: { currencyCode: string; categories: ReadonlySet<string> | null },
  period: { start: Date; end: Date },
  today: Date,
): number {
  if (period.end < today) return 0;
  const from = period.start > today ? toDateInputValue(period.start) : '';
  const to = toDateInputValue(period.end);
  let cents = 0;
  for (const plan of plans) {
    if (plan.status !== 'active' || plan.currencyCode !== budget.currencyCode) continue;
    if (budget.categories && !(plan.categoryId && budget.categories.has(plan.categoryId))) continue;
    for (const p of plan.payments) {
      if (p.status === 'pending' && p.dueDate >= from && p.dueDate <= to) cents += Math.round(p.amount * 100);
    }
  }
  return cents / 100;
}
