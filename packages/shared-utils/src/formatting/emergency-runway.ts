/**
 * Emergency-fund runway (ABA-880): how many months of typical spending the
 * user's liquid money would cover. Pure and deterministic — no model, no I/O.
 * The app computes it on the device from the stores; the API has no consumer.
 */

export const RUNWAY_WINDOW_MONTHS = 3;
export const RUNWAY_TARGET_MONTHS = [3, 6] as const;

export type RunwayStatus = 'insufficient_data' | 'low' | 'building' | 'solid' | 'strong';

export interface RunwaySpend {
  /** Amount already converted to the base currency, positive. */
  amount: number;
  date: Date | string;
}

export interface EmergencyRunway {
  /** Months of runway, rounded to 1 decimal; null when it cannot be estimated. */
  runwayMonths: number | null;
  avgMonthlySpend: number;
  liquidBalance: number;
  /** Months actually averaged (1..3) — fewer than 3 for a young account. */
  monthsObserved: number;
  /** Money needed for a 3- and a 6-month cushion. */
  target3: number;
  target6: number;
  status: RunwayStatus;
}

function monthIndex(d: Date): number {
  return d.getFullYear() * 12 + d.getMonth();
}

/**
 * Average spend over the up-to-3 COMPLETE calendar months before `now`.
 * The current month is partial and would understate spending. A month before
 * the first recorded spend is not averaged in, so a young account is not
 * divided by months it did not exist. Needs at least one full month.
 */
export function computeEmergencyRunway(input: {
  liquidBalance: number;
  spends: RunwaySpend[];
  now: Date;
}): EmergencyRunway {
  const { liquidBalance, spends, now } = input;
  const current = monthIndex(now);
  const first = current - RUNWAY_WINDOW_MONTHS;
  const totals = new Map<number, number>();
  for (const s of spends) {
    const d = s.date instanceof Date ? s.date : new Date(s.date);
    if (Number.isNaN(d.getTime()) || !Number.isFinite(s.amount) || s.amount <= 0) continue;
    const m = monthIndex(d);
    if (m < first || m >= current) continue;
    totals.set(m, (totals.get(m) ?? 0) + s.amount);
  }
  // Months from the earliest month with spend up to last month inclusive.
  const earliest = totals.size > 0 ? Math.min(...totals.keys()) : current;
  const monthsObserved = Math.min(RUNWAY_WINDOW_MONTHS, current - earliest);
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  const avgMonthlySpend = monthsObserved > 0 ? Math.round((sum / monthsObserved) * 100) / 100 : 0;
  const base = {
    avgMonthlySpend,
    liquidBalance,
    monthsObserved,
    target3: Math.round(avgMonthlySpend * 3 * 100) / 100,
    target6: Math.round(avgMonthlySpend * 6 * 100) / 100,
  };
  if (monthsObserved < 1 || avgMonthlySpend <= 0) {
    return { ...base, runwayMonths: null, status: 'insufficient_data' };
  }
  const runwayMonths = Math.round((Math.max(0, liquidBalance) / avgMonthlySpend) * 10) / 10;
  const status: RunwayStatus =
    runwayMonths < 1 ? 'low' : runwayMonths < 3 ? 'building' : runwayMonths < 6 ? 'solid' : 'strong';
  return { ...base, runwayMonths, status };
}
