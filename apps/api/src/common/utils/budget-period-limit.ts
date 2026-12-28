/**
 * The limit of one budget window when an override exists for it.
 * Twin of packages/shared-utils/src/formatting/budget-period-limit.ts - change both together.
 */

interface OverrideLike {
  periodStart: Date | string;
  period: string;
  amount: unknown;
}

interface BudgetLike {
  amount: unknown;
  period: string;
  periodOverrides?: readonly OverrideLike[] | null;
}

/** `YYYY-MM-DD` of a window edge (local time, the way `computeBudgetPeriod` builds it). */
export function periodDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The day an override is stored for. A `@db.Date` column is UTC midnight. */
function overrideDateKey(value: Date | string): string {
  return (typeof value === 'string' ? value : value.toISOString()).slice(0, 10);
}

/**
 * The override of this window: same period type, its day inside the window (so moving the
 * financial month does not lose it). The latest one when the window holds two.
 */
export function findPeriodOverride<B extends BudgetLike>(
  budget: B,
  periodStart: Date,
  periodEnd: Date,
): NonNullable<B['periodOverrides']>[number] | undefined {
  const from = periodDateKey(periodStart);
  const to = periodDateKey(periodEnd);
  let found: OverrideLike | undefined;
  for (const override of budget.periodOverrides ?? []) {
    if (override.period !== budget.period) continue;
    const day = overrideDateKey(override.periodStart);
    if (day < from || day > to) continue;
    if (!found || day > overrideDateKey(found.periodStart)) found = override;
  }
  return found as NonNullable<B['periodOverrides']>[number] | undefined;
}

export function resolvePeriodLimit(budget: BudgetLike, periodStart: Date, periodEnd: Date): number {
  const override = findPeriodOverride(budget, periodStart, periodEnd);
  return Number(override ? override.amount : budget.amount);
}

/**
 * A single-category budget stores its limit twice (budget and its one allocation), so that
 * allocation follows the period limit. Several allocations are left as they are.
 */
export function resolveAllocationLimit(
  allocationAmount: unknown,
  allocationCount: number,
  budgetAmount: unknown,
  periodLimit: number,
): number {
  const allocated = Number(allocationAmount);
  return allocationCount === 1 && allocated === Number(budgetAmount) ? periodLimit : allocated;
}
