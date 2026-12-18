import { formatCurrency } from '@budget/shared-utils';

/**
 * Home-currency equivalent of a foreign-currency amount (idea
 * home-currency-equivalent-on-foreign-expenses). `rates` is the exchange-rate store's map
 * (`1 home = rates[X] X`, home = 1). Unlike the store's `convertAmount`, an unknown rate yields
 * `null` (never the raw amount mislabelled as home currency). Same currency yields `null` too —
 * there is nothing to add.
 */
export function homeEquivalent(
  amount: number,
  from: string | undefined,
  home: string | undefined,
  rates: Record<string, number>,
): number | null {
  if (!from || !home || from === home) return null;
  if (!Number.isFinite(amount)) return null;
  const fromRate = rates[from];
  const homeRate = rates[home];
  if (!fromRate || !homeRate) return null;
  return (amount / fromRate) * homeRate;
}

/** "≈ 54.10 PLN", or null when no line should be drawn. Masked by privacy mode via formatCurrency. */
export function formatHomeEquivalent(
  amount: number,
  from: string | undefined,
  home: string | undefined,
  rates: Record<string, number>,
): string | null {
  const value = homeEquivalent(amount, from, home, rates);
  if (value === null || !home) return null;
  return `≈ ${formatCurrency(value, home)}`;
}
