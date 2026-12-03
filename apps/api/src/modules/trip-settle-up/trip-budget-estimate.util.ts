import type { Currency, TripBudgetEstimate } from '@budget/shared-types';
import { buildTripRecap, type RecapRow } from './trip-recap.util';

export interface PastTripInput {
  rows: RecapRow[];
  memberCount: number;
  tripStartDate?: Date | null;
  tripEndDate?: Date | null;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Pure: median per-person-per-day cost over past trips, scaled to a new trip.
 * Rows must already be converted to `currencyCode`.
 */
export function estimateTripBudget(input: {
  trips: PastTripInput[];
  days: number;
  travellers: number;
  currencyCode: Currency;
}): TripBudgetEstimate {
  const days = Math.max(1, Math.floor(input.days));
  const travellers = Math.max(1, Math.floor(input.travellers));

  const usable = input.trips
    .map((t) => ({
      recap: buildTripRecap({ ...t, currencyCode: input.currencyCode, fxApproximate: false }),
      rows: t.rows,
    }))
    .filter((t) => t.recap.total > 0);
  if (usable.length === 0) return { available: false };

  const perPersonPerDay = median(usable.map((t) => t.recap.perPersonPerDay));
  const total = r2(perPersonPerDay * days * travellers);

  // Mean of per-trip category shares (of each trip's categorised spend), renormalised.
  const shareSums = new Map<string, number>();
  let tripsWithCats = 0;
  for (const { rows } of usable) {
    const byCat = new Map<string, number>();
    let catTotal = 0;
    for (const r of rows) {
      const name = r.categoryName?.trim();
      if (r.amount === null || !name) continue;
      byCat.set(name, (byCat.get(name) ?? 0) + r.amount);
      catTotal += r.amount;
    }
    if (catTotal <= 0) continue;
    tripsWithCats++;
    for (const [name, amt] of byCat) shareSums.set(name, (shareSums.get(name) ?? 0) + amt / catTotal);
  }
  const categories = tripsWithCats
    ? [...shareSums.entries()]
        .map(([name, sum]) => ({ name, share: sum / tripsWithCats }))
        .sort((a, b) => b.share - a.share)
        .slice(0, 6)
    : [];
  const shareTotal = categories.reduce((s, c) => s + c.share, 0) || 1;

  return {
    available: true,
    currencyCode: input.currencyCode,
    basedOnTrips: usable.length,
    confidence: usable.length >= 2 ? 'ok' : 'low',
    perPersonPerDay: r2(perPersonPerDay),
    total,
    days,
    travellers,
    fxApproximate: false,
    categories: categories.map((c) => ({
      name: c.name,
      amount: r2((total * c.share) / shareTotal),
      percent: Math.round((c.share / shareTotal) * 100),
    })),
  };
}
