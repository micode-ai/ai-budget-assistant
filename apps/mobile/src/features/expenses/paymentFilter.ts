import type { PaymentMethod } from '@budget/shared-types';
import { paymentCardKey } from '@budget/shared-utils';
import { PAYMENT_METHOD_OPTIONS } from './paymentMethod';

/** A method, "no method recorded", or one card (`card:<paymentCardKey>`). */
export type PaymentFilterValue = PaymentMethod | 'unspecified' | `card:${string}`;

interface PaymentRow {
  paymentMethod?: PaymentMethod | null;
  paymentCard?: string | null;
  isPlanned?: boolean;
  isSplitReceivable?: boolean;
}

/** A planned row never matches: nothing has been paid yet. */
export function matchesPaymentFilter(row: PaymentRow, value: PaymentFilterValue): boolean {
  if (row.isPlanned) return false;
  if (value === 'unspecified') return !row.paymentMethod;
  if (value.startsWith('card:')) {
    return row.paymentMethod === 'card' && paymentCardKey(row.paymentCard) === value.slice('card:'.length);
  }
  return row.paymentMethod === value;
}

/** One option per card that was ever written on a card expense, labelled as first seen. */
export function cardOptions(rows: readonly PaymentRow[]): { value: PaymentFilterValue; label: string }[] {
  const byKey = new Map<string, string>();
  for (const r of rows) {
    if (r.paymentMethod !== 'card') continue;
    const key = paymentCardKey(r.paymentCard);
    if (key && !byKey.has(key)) byKey.set(key, (r.paymentCard as string).trim());
  }
  return [...byKey.entries()]
    .map(([key, label]) => ({ value: `card:${key}` as const, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Spend rows a method filter cannot speak for, because no method was recorded on them. */
export function countUntagged(rows: readonly PaymentRow[]): number {
  return rows.filter((r) => !r.paymentMethod && !r.isPlanned && !r.isSplitReceivable).length;
}

/** Validates a persisted or routed value. */
export function parsePaymentFilter(x: unknown): PaymentFilterValue | null {
  if (typeof x !== 'string') return null;
  if (x === 'unspecified' || (PAYMENT_METHOD_OPTIONS as readonly string[]).includes(x)) {
    return x as PaymentFilterValue;
  }
  return x.startsWith('card:') && x.length > 'card:'.length ? (x as PaymentFilterValue) : null;
}
