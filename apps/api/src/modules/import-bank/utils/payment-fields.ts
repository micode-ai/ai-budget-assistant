import type { PaymentMethod } from '@budget/shared-types';
import { inferPaymentMethodFromText } from '../../../common/utils/payment-method-text';

export interface PaymentFields {
  paymentMethod?: PaymentMethod;
  paymentCard?: string;
}

/**
 * Payment method for an imported EXPENSE row, read from the statement's own
 * transaction-type wording (plus a card-number cell). Pass type/card text only,
 * never the merchant or title: "Card Factory" is a shop, not a card payment.
 * Unclear text, income rows and cash withdrawals yield `{}` (left blank). The
 * fields are never part of `buildExternalRef`, so dedup keys are unaffected.
 */
export function paymentFieldsFor(kind: string, ...texts: Array<string | null | undefined>): PaymentFields {
  if (kind !== 'expense') return {};
  const guess = inferPaymentMethodFromText(texts.filter(Boolean).join(' | '));
  if (!guess.method) return {};
  return {
    paymentMethod: guess.method,
    ...(guess.method === 'card' && guess.card ? { paymentCard: guess.card } : {}),
  };
}
