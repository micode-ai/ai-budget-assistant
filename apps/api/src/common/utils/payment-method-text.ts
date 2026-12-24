/**
 * Infers how an expense was paid (cash / card / transfer) from free text: a bank-statement
 * transaction type, a bank push, or a receipt's payment line. Twin of
 * packages/shared-utils/src/formatting/payment-method-text.ts (the app's bank-notification
 * capture) — everything below this comment must stay byte-identical, pinned by
 * apps/mobile/src/i18n/__tests__/paymentMethodTextParity.test.ts.
 */

export type InferredPaymentMethod = 'cash' | 'card' | 'transfer' | 'other';

export interface PaymentMethodGuess {
  method: InferredPaymentMethod | null;
  /** Card label built from what the text prints ("Visa •8000", "•8000"); only with method 'card'. */
  card: string | null;
}

const NONE: PaymentMethodGuess = { method: null, card: null };

/**
 * A whole-word matcher. `\b` is ASCII-only in JS, so it never sees the edge of
 * "kartą", "gotówka" or any Cyrillic word; letters and digits are the word characters here.
 */
function words(alternatives: string[]): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
}

// A cash withdrawal is not a purchase: never tag it, whatever card wording it carries.
const ATM_RE = words([
  'atm', 'bankomat\\p{L}*', 'geldautomat\\p{L}*', 'bargeldauszahlung', 'bargeldabhebung',
  'cash\\s*withdrawal', 'wyp[łl]ata\\s+(?:z\\s+bankomatu|got[óo]wki)', 'cajero', 'retrait', 'geldopname',
  'банкомат\\p{L}*', 'снятие\\s+наличн\\p{L}*', 'зняття\\s+готівк\\p{L}*',
]);

// Order matters: card is checked before transfer, because a card line often also says
// "payment"/"płatność", and a masked card number is the strongest signal of all.
const CARD_RE = words([
  'cards?', 'card\\s+payment', 'debit\\s*card', 'credit\\s*card',
  'kart[aąyęeo]', 'kartą', 'kartowa', 'kartenzahlung', 'kartenumsatz', 'girocard', 'ec-karte',
  'visa', 'mastercard', 'maestro', 'amex', 'american\\s+express', 'apple\\s*pay', 'google\\s*pay',
  'contactless', 'zbli[żz]eniow\\p{L}*', 'tarjeta', 'carte', 'cb', 'kaart', 'pinbetaling', 'betaalpas',
  'cart[ãa]o', 'карт(?:ой|а|у|ы|очк\\p{L}*)', 'картк(?:ою|а|у|и)', 'картою',
]);

const TRANSFER_RE = words([
  'przelew\\p{L}*', 'blik', 'kod\\s+mobilny', 'polecenie\\s+zap[łl]aty', 'zlecenie\\s+sta[łl]e',
  'transfer', 'bank\\s+transfer', 'wire', 'sepa', 'standing\\s+order', 'direct\\s+debit',
  '[üu]berweisung', 'lastschrift', 'dauerauftrag', 'transferencia', 'virement', 'pr[ée]l[èe]vement',
  'overboeking', 'incasso', 'transfer[êe]ncia', 'pix', 'перевод\\p{L}*', 'переказ\\p{L}*',
]);

const CASH_RE = words([
  'cash', 'got[óo]wk\\p{L}*', 'barzahlung', 'bargeld', 'efectivo', 'esp[èe]ces', 'contant',
  'numer[áa]rio', 'dinheiro', 'наличн\\p{L}*', 'готівк\\p{L}*', 'наяўн\\p{L}*',
]);

const BRAND_RE = words(['visa', 'mastercard', 'maestro', 'amex', 'american\\s+express']);

// "425125******8000", "**** 8000", "xxxx8000", "*8000" — a single star needs no digit before it,
// so a receipt quantity line ("3*1299") is not read as a card.
const MASKED_CARD_RE = /(?:\d{0,6}[*xX•]{2,}\s?|(?<!\d)[*•]\s?)(\d{4})(?!\d)/;

function brandOf(text: string): string | null {
  const m = BRAND_RE.exec(text);
  if (!m) return null;
  const b = m[0].toLowerCase();
  if (b === 'visa') return 'Visa';
  if (b === 'mastercard') return 'Mastercard';
  if (b === 'maestro') return 'Maestro';
  return 'Amex';
}

/** Card label from a masked number and a brand, or null when the text prints neither. */
export function cardLabelFromText(text: string): string | null {
  const masked = MASKED_CARD_RE.exec(text);
  const brand = brandOf(text);
  if (masked) return brand ? `${brand} •${masked[1]}` : `•${masked[1]}`;
  return brand;
}

/**
 * Best guess from one piece of text. Returns `{ method: null }` when nothing is clear —
 * a blank is better than a wrong tag the user then has to notice and fix.
 */
export function inferPaymentMethodFromText(text: string | null | undefined): PaymentMethodGuess {
  if (!text) return NONE;
  const t = text.replace(/_/g, ' ').trim();
  if (!t) return NONE;
  if (ATM_RE.test(t)) return NONE;
  const masked = MASKED_CARD_RE.test(t);
  if (CARD_RE.test(t) || masked) {
    return { method: 'card', card: cardLabelFromText(t) };
  }
  if (TRANSFER_RE.test(t)) return { method: 'transfer', card: null };
  if (CASH_RE.test(t)) return { method: 'cash', card: null };
  return NONE;
}

/**
 * Normalizes a value that should already be one of the four methods (a model's answer),
 * falling back to the text rules for a free-form one. Unknown → null, never 'other':
 * 'other' is a choice the user makes, not a bucket for what we failed to read.
 */
export function normalizePaymentMethod(raw: string | null | undefined): InferredPaymentMethod | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'cash' || v === 'card' || v === 'transfer' || v === 'other') return v;
  return inferPaymentMethodFromText(raw).method;
}

/**
 * What identifies one card across differently written labels ("Visa 1234", "**** 1234"): the last
 * four-digit group, else the label itself. Null for an empty label.
 */
export function paymentCardKey(label: string | null | undefined): string | null {
  const t = (label ?? '').trim().toLowerCase();
  if (!t) return null;
  const groups = t.match(/\d{4}/g);
  return groups ? groups[groups.length - 1] : t;
}
