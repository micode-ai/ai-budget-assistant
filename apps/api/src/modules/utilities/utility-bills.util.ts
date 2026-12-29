import type { UtilityBillDetails, UtilityKind, UtilityUnit } from '@budget/shared-types';

const DAY_MS = 86_400_000;
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

interface ReadingRow {
  kind: string;
  unit: string;
  consumption: unknown;
  unitPrice: unknown;
  propertyLabel: string | null;
  periodStart: Date | null;
  periodEnd: Date | null;
  meterFrom: unknown;
  meterTo: unknown;
  fixedCost: unknown;
  bill: unknown;
  expense: { id: string; amount: unknown; currencyCode: string; date: Date };
}

export interface UtilityBill {
  /** Newest bill first: by the end of its period, or by the expense date. */
  sortKey: string;
  expenseId: string;
  kind: UtilityKind;
  property: string | null;
  paidOn: string;
  periodStart: string | null;
  periodEnd: string | null;
  days: number | null;
  consumption: number;
  unit: UtilityUnit;
  consumptionPerDay: number | null;
  meterFrom: number | null;
  meterTo: number | null;
  amount: number;
  currencyCode: string;
  fixedCost: number | null;
  /** Per unit without the fixed part when `fixedCost` is known, otherwise the whole bill per unit. */
  unitPrice: number;
  /** The whole bill divided by the consumption. */
  allInUnitPrice: number;
  details: UtilityBillDetails | null;
}

const maybe = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Prices are recomputed from the CURRENT expense amount: it can be edited after the reading. */
export function toUtilityBill(r: ReadingRow): UtilityBill {
  const amount = Number(r.expense.amount);
  const consumption = Number(r.consumption);
  const stored = maybe(r.fixedCost);
  const fixedCost = stored !== null && stored < amount ? stored : null;
  const days =
    r.periodStart && r.periodEnd ? Math.round((r.periodEnd.getTime() - r.periodStart.getTime()) / DAY_MS) + 1 : null;
  return {
    sortKey: iso(r.periodEnd) ?? (iso(r.expense.date) as string),
    expenseId: r.expense.id,
    kind: r.kind as UtilityKind,
    property: r.propertyLabel,
    paidOn: iso(r.expense.date) as string,
    periodStart: iso(r.periodStart),
    periodEnd: iso(r.periodEnd),
    days,
    consumption,
    unit: r.unit as UtilityUnit,
    consumptionPerDay: days ? round(consumption / days, 3) : null,
    meterFrom: maybe(r.meterFrom),
    meterTo: maybe(r.meterTo),
    amount,
    currencyCode: r.expense.currencyCode,
    fixedCost,
    unitPrice: round((amount - (fixedCost ?? 0)) / consumption, 4),
    allInUnitPrice: round(amount / consumption, 4),
    details: (r.bill as UtilityBillDetails | null) ?? null,
  };
}

export interface UtilityBillComparison {
  kind: UtilityKind;
  property: string | null;
  currencyCode: string;
  latest: string;
  previous: string;
  amountChange: number;
  /** The three parts add up to `amountChange`. */
  dueToConsumption: number;
  dueToUnitPrice: number;
  dueToFixedCharges: number;
  consumptionChange: number;
  /** False when the periods differ in length: compare the use per day, not the totals. */
  samePeriodLength: boolean | null;
  /** Lines present on both bills whose cost changed, largest change first. */
  chargeChanges: { name: string; from: number; to: number; unitPriceFrom: number | null; unitPriceTo: number | null }[];
}

/** Gross cost and net unit price per printed line name; a line split in parts has no single price. */
function byName(d: UtilityBillDetails | null) {
  const out = new Map<string, { name: string; gross: number; unitPrice: number | null }>();
  for (const c of d?.charges ?? []) {
    if (c.gross === null) continue;
    const key = c.name.toLowerCase();
    const seen = out.get(key);
    out.set(key, { name: c.name, gross: (seen?.gross ?? 0) + c.gross, unitPrice: seen ? null : c.unitPrice });
  }
  return out;
}

/** Why two bills differ, split into use, price and fixed charges. Null when they cannot be compared. */
export function compareUtilityBills(now: UtilityBill, before: UtilityBill): UtilityBillComparison | null {
  if (now.currencyCode !== before.currencyCode || now.unit !== before.unit) return null;
  // With the fixed part unknown on one side both are priced whole, or its absence reads as a price rise.
  const split = now.fixedCost !== null && before.fixedCost !== null;
  const priceBefore = (before.amount - (split ? (before.fixedCost as number) : 0)) / before.consumption;
  const amountChange = round(now.amount - before.amount);
  const dueToConsumption = round((now.consumption - before.consumption) * priceBefore);
  const dueToFixedCharges = split ? round((now.fixedCost as number) - (before.fixedCost as number)) : 0;
  const old = byName(before.details);
  return {
    kind: now.kind,
    property: now.property,
    currencyCode: now.currencyCode,
    latest: now.sortKey,
    previous: before.sortKey,
    amountChange,
    dueToConsumption,
    // The remainder, so the parts always add up.
    dueToUnitPrice: round(amountChange - dueToConsumption - dueToFixedCharges),
    dueToFixedCharges,
    consumptionChange: round(now.consumption - before.consumption, 3),
    samePeriodLength: now.days && before.days ? Math.abs(now.days - before.days) <= 3 : null,
    chargeChanges: [...byName(now.details)]
      .flatMap(([key, c]) => {
        const o = old.get(key);
        return o && Math.abs(c.gross - o.gross) >= 0.01
          ? [{ name: c.name, from: round(o.gross), to: round(c.gross), unitPriceFrom: o.unitPrice, unitPriceTo: c.unitPrice }]
          : [];
      })
      .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))
      .slice(0, 8),
  };
}
