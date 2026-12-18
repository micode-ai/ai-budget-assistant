import { rollUpCategoryTotals } from './categoryRollup';

export interface Mover {
  categoryId: string | null;
  current: number;
  previous: number;
  /** current - previous; positive for an increase. */
  delta: number;
  /** |delta| as a 0..1 share of the total change in the same direction. */
  share: number;
}

export interface MonthMovers {
  increases: Mover[];
  decreases: Mover[];
  /** Total current spend minus total previous spend. */
  totalDelta: number;
}

/**
 * Which top-level categories drove the difference between this month and the
 * comparable previous window (month-over-month-what-changed). Rolled up to
 * parents with the same rule as the donut. A category present on only one side
 * counts with zero on the other. Pure; the caller supplies the converted,
 * split-attributed per-category totals.
 */
export function buildMonthMovers(
  current: Map<string | null, number>,
  previous: Map<string | null, number>,
  parentOf: (categoryId: string) => string | null,
  limit = 3,
): MonthMovers {
  const union = new Map(current);
  for (const key of previous.keys()) if (!union.has(key)) union.set(key, 0);
  const nodes = rollUpCategoryTotals(union, [previous], parentOf);

  const rows = nodes
    .map((n) => ({
      categoryId: n.categoryId,
      current: n.amount,
      previous: n.trailing[0] ?? 0,
      delta: n.amount - (n.trailing[0] ?? 0),
    }))
    .filter((r) => Math.abs(r.delta) > 0.005);

  const up = rows.filter((r) => r.delta > 0);
  const down = rows.filter((r) => r.delta < 0);
  const upSum = up.reduce((s, r) => s + r.delta, 0);
  const downSum = down.reduce((s, r) => s + Math.abs(r.delta), 0);

  const withShare = (r: (typeof rows)[number], sum: number): Mover => ({
    ...r,
    share: sum > 0 ? Math.abs(r.delta) / sum : 0,
  });

  return {
    increases: up
      .sort((a, b) => b.delta - a.delta)
      .slice(0, limit)
      .map((r) => withShare(r, upSum)),
    decreases: down
      .sort((a, b) => a.delta - b.delta)
      .slice(0, limit)
      .map((r) => withShare(r, downSum)),
    totalDelta: rows.reduce((s, r) => s + r.delta, 0),
  };
}
