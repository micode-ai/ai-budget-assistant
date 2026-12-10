import type { PaymentMethod } from '@budget/shared-types';
import { inferPaymentMethodFromText } from '@budget/shared-utils';

/**
 * How an expense was paid (ABA-959). NULL means "not recorded", never "cash".
 * Mobile keeps its own list so this module has no runtime dependency on shared-types.
 */
export const PAYMENT_METHOD_OPTIONS: readonly PaymentMethod[] = ['cash', 'card', 'transfer', 'other'];

export const CARD_LABEL_MAX = 40;

export type PaymentBucketKey = PaymentMethod | 'unspecified';

export interface PaymentBucket {
  key: PaymentBucketKey;
  total: number;
  count: number;
}

/** Trimmed, length-capped card label, or undefined when empty. */
export function normalizeCard(text: string | null | undefined): string | undefined {
  const t = (text ?? '').trim().slice(0, CARD_LABEL_MAX);
  return t || undefined;
}

/**
 * What to store for the picked method: the card label survives only with `card`.
 */
export function applyPaymentMethod(
  method: PaymentMethod | null,
  cardText: string,
): { paymentMethod: PaymentMethod | undefined; paymentCard: string | undefined } {
  if (!method) return { paymentMethod: undefined, paymentCard: undefined };
  return { paymentMethod: method, paymentCard: method === 'card' ? normalizeCard(cardText) : undefined };
}

/**
 * Spend per payment method. Untagged rows are their own bucket so the parts
 * always sum to the total. Sorted by total, largest first.
 */
export function breakdownByPaymentMethod(
  expenses: ReadonlyArray<{ amount: number; currencyCode: string; paymentMethod?: PaymentMethod | null }>,
  toDisplay: (amount: number, currencyCode: string) => number,
): PaymentBucket[] {
  const map = new Map<PaymentBucketKey, PaymentBucket>();
  for (const e of expenses) {
    const key: PaymentBucketKey = e.paymentMethod ?? 'unspecified';
    const b = map.get(key) ?? { key, total: 0, count: 0 };
    b.total += toDisplay(e.amount, e.currencyCode);
    b.count += 1;
    map.set(key, b);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/**
 * "Paid by" read off a captured bank push or a shared bank SMS: card wording or a masked
 * card number → card (with its label), BLIK / transfer wording → transfer. The merchant is
 * cut out first, so a shop called "Card Factory" never decides it. Unclear → nothing.
 */
export function paymentFromCapturedText(
  text: string | null | undefined,
  merchant?: string | null,
): { paymentMethod?: PaymentMethod; paymentCard?: string } {
  let body = text ?? '';
  const m = merchant?.trim();
  if (m) body = body.replace(new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ');
  const guess = inferPaymentMethodFromText(body);
  if (!guess.method) return {};
  return {
    paymentMethod: guess.method,
    ...(guess.method === 'card' && guess.card ? { paymentCard: normalizeCard(guess.card) } : {}),
  };
}
