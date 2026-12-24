import type { ImportSkipReason } from '@budget/shared-types';

/**
 * Wording shared by the Nubank CSV and the OFX parsers.
 *
 * The statement's description is never altered: it feeds the dedup key, and it
 * is what keeps "Parcela 2/10" visible.
 */

// A CARD bill only: "fatura" alone is also the word for a phone or power bill.
// Nubank writes exactly "Pagamento de fatura"; other banks name the card.
const BILL_PAYMENT_RE =
  /^pagamento\s+de\s+fatura$|\bfatura\b.*\b(cart[aã]o|itaucard|visa|master(card)?)\b|\bfatura\s+paga\s+ita[uú]|\b(pagamento|pagto|pgto)\s+(do\s+)?cart[aã]o\s+(de\s+)?cr[eé]dito\b/i;
// Money moved into or out of the user's own savings box (Nubank "caixinha").
const SAVINGS_RE = /^(aplica[cç][aã]o|resgate)\s+(rdb|cdb)\b|dinheiro\s+(guardado|resgatado)/i;
const PAYMENT_RECEIVED_RE = /^pagamento\s+(recebido|efetuado)\b/i;

export function brazilSkipReason(
  kind: 'expense' | 'income',
  description: string,
): ImportSkipReason | undefined {
  if (kind === 'expense' && BILL_PAYMENT_RE.test(description.trim())) return 'card_bill_payment';
  if (SAVINGS_RE.test(description.trim())) return 'savings_movement';
  return undefined;
}

/** The credit a card statement shows when its bill is paid. Never income. */
export function isCardPaymentReceived(description: string): boolean {
  return PAYMENT_RECEIVED_RE.test(description.trim());
}

// "Transferência enviada pelo Pix - NAME - •••.123.456-•• - BANK (0260) Agência: 1 Conta: 2-3"
const TRANSFER_RE =
  /^(transfer[eê]ncia\s+(enviada|recebida)(\s+pelo\s+pix)?|(estorno|reembolso)\s+-\s+transfer[eê]ncia.*?pix)\s+-\s+/i;
const DEBIT_RE = /^compra\s+no\s+d[eé]bito(\s+via\s+nupay)?\s+-\s+/i;

export function isDebitPurchase(description: string): boolean {
  return DEBIT_RE.test(description);
}

export function isTransferLine(description: string): boolean {
  return TRANSFER_RE.test(description) || /\bpix\b/i.test(description.split(' - ')[0]);
}

/** The counterparty or shop name, without the statement's transaction-type wording. */
export function brazilMerchant(description: string): string | undefined {
  const text = description.trim();
  if (TRANSFER_RE.test(text)) {
    return text.replace(TRANSFER_RE, '').split(' - ')[0].trim() || undefined;
  }
  return text.replace(DEBIT_RE, '').trim() || undefined;
}
