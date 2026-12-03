import type { Currency, TripRecap } from '@budget/shared-types';

export interface RecapRow {
  date: Date;
  /** Already converted to the trip currency; null = unknown rate (excluded, flags fxApproximate). */
  amount: number | null;
  categoryName: string | null;
}

export interface RecapInput {
  rows: RecapRow[];
  memberCount: number;
  currencyCode: Currency;
  fxApproximate: boolean;
  tripStartDate?: Date | null;
  tripEndDate?: Date | null;
}

const DAY_MS = 86_400_000;
const r2 = (n: number) => Math.round(n * 100) / 100;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const dayNum = (d: Date) => Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / DAY_MS);

/** Pure: builds the group-level trip recap. Never exposes per-member amounts. */
export function buildTripRecap(input: RecapInput): TripRecap {
  let fxApproximate = input.fxApproximate;
  const known: { date: Date; amount: number; categoryName: string | null }[] = [];
  for (const r of input.rows) {
    if (r.amount === null) fxApproximate = true;
    else known.push({ date: r.date, amount: r.amount, categoryName: r.categoryName });
  }

  const total = r2(known.reduce((s, r) => s + r.amount, 0));
  const memberCount = Math.max(1, input.memberCount);

  let dayCount = 1;
  if (input.tripStartDate && input.tripEndDate) {
    dayCount = dayNum(input.tripEndDate) - dayNum(input.tripStartDate) + 1;
  } else if (known.length > 0) {
    const nums = known.map((r) => dayNum(r.date));
    dayCount = Math.max(...nums) - Math.min(...nums) + 1;
  }
  dayCount = Math.max(1, dayCount);

  const byDay = new Map<string, number>();
  const byCat = new Map<string, number>();
  for (const r of known) {
    byDay.set(dayKey(r.date), (byDay.get(dayKey(r.date)) ?? 0) + r.amount);
    const name = r.categoryName?.trim() || '';
    byCat.set(name, (byCat.get(name) ?? 0) + r.amount);
  }

  let biggestDay: TripRecap['biggestDay'] = null;
  for (const [date, amount] of byDay) {
    if (!biggestDay || amount > biggestDay.amount) biggestDay = { date, amount: r2(amount) };
  }

  const topCategories = [...byCat.entries()]
    .filter(([name]) => name !== '')
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, amount]) => ({
      name,
      amount: r2(amount),
      percent: total > 0 ? Math.round((amount / total) * 100) : 0,
    }));

  return {
    currencyCode: input.currencyCode,
    fxApproximate,
    total,
    memberCount,
    dayCount,
    perPerson: r2(total / memberCount),
    perPersonPerDay: r2(total / memberCount / dayCount),
    biggestDay,
    topCategories,
    expenseCount: known.length,
  };
}
