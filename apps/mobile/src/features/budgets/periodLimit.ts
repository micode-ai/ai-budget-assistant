/** Which period windows the budget detail offers a limit for. */
import type { Budget, BudgetPeriodOverride } from '@budget/shared-types';
import { computeBudgetPeriod, findPeriodOverride, periodDateKey } from '@budget/shared-utils';
import { isCurrentBudgetPeriod, stepBudgetPeriod } from './periodNav';

export interface PeriodLimitSlot {
  kind: 'viewed' | 'next';
  /** The window's first day, `YYYY-MM-DD`: what a new limit is stored under. */
  periodStart: string;
  override?: BudgetPeriodOverride;
  /** A finished window is shown, not changed. */
  editable: boolean;
}

function slot(
  budget: Budget,
  date: Date,
  anchorDay: number | null,
  kind: PeriodLimitSlot['kind'],
  editable: boolean,
): PeriodLimitSlot {
  const { periodStart, periodEnd } = computeBudgetPeriod(budget, date, anchorDay);
  const override = findPeriodOverride(budget, periodStart, periodEnd);
  return { kind, periodStart: periodDateKey(periodStart), override, editable };
}

/**
 * The window on screen, plus the next one while the screen is on the current window.
 * A custom budget has a single window, so its amount is simply edited.
 */
export function periodLimitSlots(
  budget: Budget,
  referenceDate: Date,
  anchorDay: number | null,
): PeriodLimitSlot[] {
  if (budget.period === 'custom') return [];
  const isCurrent = isCurrentBudgetPeriod(budget.period, referenceDate, anchorDay);
  const viewed = slot(budget, referenceDate, anchorDay, 'viewed', isCurrent);
  if (!isCurrent) return [viewed];
  const next = stepBudgetPeriod(budget.period, referenceDate, 1, anchorDay);
  return [viewed, slot(budget, next, anchorDay, 'next', true)];
}
