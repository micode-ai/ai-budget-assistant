import type { NormalizedUnitPrice, PriceUnit } from '@budget/shared-types';
import { perUnitPrice } from './receipt-check.util';

/**
 * Reads a pack size out of a receipt line so prices can be compared per kg or
 * per litre. Deliberately conservative: a missing unit price costs nothing, a
 * wrong one misleads, so anything ambiguous yields null.
 */

export interface PackMeasure {
  /** Kilograms or litres in ONE priced unit (what perUnitPrice() prices). */
  amount: number;
  unit: PriceUnit;
}

export interface MeasurableItem {
  description?: string | null;
  canonicalName?: string | null;
  quantity?: number | string | null;
  unitPrice?: number | string | null;
  totalPrice?: number | string | null;
}

const UNITS: Record<string, { unit: PriceUnit; factor: number }> = {
  kg: { unit: 'kg', factor: 1 },
  dag: { unit: 'kg', factor: 0.01 },
  dkg: { unit: 'kg', factor: 0.01 },
  g: { unit: 'kg', factor: 0.001 },
  l: { unit: 'l', factor: 1 },
  ltr: { unit: 'l', factor: 1 },
  litr: { unit: 'l', factor: 1 },
  cl: { unit: 'l', factor: 0.01 },
  ml: { unit: 'l', factor: 0.001 },
};

// "4x", "4 ×" or a Cyrillic "х" before a size; "x4" after it.
const TIMES = '[x×х*]';
const SIZE_RE = new RegExp(
  `(?<![\\p{L}\\d.,])(?:(\\d{1,3})\\s*${TIMES}\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(kg|dag|dkg|g|ml|cl|litr|ltr|l)(?![\\p{L}\\d])(?:\\s*${TIMES}\\s*(\\d{1,3})(?![\\p{L}\\d.,]))?`,
  'giu',
);
/** A pack count standing apart from any size: "6SZT", "×6", "6x". */
const COUNT_RE = new RegExp(
  `(?<![\\p{L}\\d.,])(?:(\\d{1,3})\\s*(?:szt|pak|pack)(?![\\p{L}])|${TIMES}\\s*(\\d{1,3})(?![\\p{L}\\d.,%])|(\\d{1,3})\\s*${TIMES}(?![\\p{L}\\d]))`,
  'giu',
);
/** "9-15KG" on nappies or "7-18 kg" on a car seat is who it is for, not what it weighs. */
const RANGE_RE = /\d\s*[-–—]\s*\d+(?:[.,]\d+)?\s*(?:kg|dag|dkg|g|ml|cl|litr|ltr|l)(?![\p{L}\d])/iu;
const BARE_KG_RE = /(?<![\p{L}\d])(?<!\d\s)kg(?![\p{L}\d])/iu;

interface ParsedSize {
  /** Size of one item in kg or l. */
  amount: number;
  unit: PriceUnit;
  multiplier: number;
}

/** null = no size in the text; 'ambiguous' = sizes that cannot be reconciled. */
function parseSize(text: string): ParsedSize | 'ambiguous' | null {
  if (RANGE_RE.test(text)) return 'ambiguous';
  let found: ParsedSize | null = null;
  for (const m of text.matchAll(SIZE_RE)) {
    const value = Number(m[2].replace(',', '.'));
    const spec = UNITS[m[3].toLowerCase()];
    // "4G"/"5G" are mobile networks, not groceries.
    if ((m[3].toLowerCase() === 'g' || m[3].toLowerCase() === 'ml') && value < 6) continue;
    const amount = value * spec.factor;
    if (!(amount > 0) || amount > 100) continue;
    const next = { amount, unit: spec.unit, multiplier: Number(m[1] ?? m[4] ?? 1) || 1 };
    if (found && (found.unit !== next.unit || Math.abs(found.amount - next.amount) > 1e-9)) {
      return 'ambiguous';
    }
    found = found && found.multiplier > next.multiplier ? found : next;
  }
  return found;
}

function loosePackCounts(text: string): number[] {
  const rest = text.replace(SIZE_RE, ' ');
  return [...rest.matchAll(COUNT_RE)].map((m) => Number(m[1] ?? m[2] ?? m[3]));
}

export function resolvePackMeasure(item: MeasurableItem): PackMeasure | null {
  const description = item.description?.trim() ?? '';
  const name = item.canonicalName?.trim() ?? '';
  const rawQuantity = Number(item.quantity);
  const quantity = rawQuantity > 0 ? rawQuantity : 1;
  const fractional = Math.abs(quantity - Math.round(quantity)) > 1e-9;

  // The raw line first: the product name has its multiplier stripped, so
  // "4×130G" is stored as "130g" while the price is for all four.
  const size = parseSize(description) ?? parseSize(name);
  if (size === 'ambiguous') return null;

  if (size) {
    // A weighed line next to a pack size is contradictory.
    if (fractional) return null;
    if (loosePackCounts(description).some((n) => n > 1 && n !== quantity)) return null;
    // quantity == N means the multiplier IS the quantity, already divided out.
    const multiplier = size.multiplier === quantity ? 1 : size.multiplier;
    return { amount: size.amount * multiplier, unit: size.unit };
  }

  if (!BARE_KG_RE.test(description) && !BARE_KG_RE.test(name)) return null;
  // Below one unit, perUnitPrice() trusts unitPrice; make sure it really is the
  // per-kg figure and not a missing value that fell back to the line total.
  if (quantity < 1) {
    const unitPrice = Number(item.unitPrice);
    if (!(Math.abs(unitPrice * quantity - Number(item.totalPrice)) <= 0.05)) return null;
  }
  return { amount: 1, unit: 'kg' };
}

export function toPerUnit(price: number, measure: PackMeasure | null): NormalizedUnitPrice | undefined {
  if (!measure || !Number.isFinite(price) || price <= 0) return undefined;
  return { price: Math.round((price / measure.amount) * 100) / 100, unit: measure.unit };
}

export function itemPerUnit(item: MeasurableItem): NormalizedUnitPrice | undefined {
  return toPerUnit(perUnitPrice(item), resolvePackMeasure(item));
}

/** The product name without its size, for matching other pack sizes. */
export function baseProductName(name: string): string {
  return name.replace(SIZE_RE, ' ').replace(BARE_KG_RE, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
