import type { ParsedReceipt } from '../services/ocr.service';
import { buildCanonicalNameFallback, normalizeDate, validateAndNormalizeReceipt } from './receipt-normalize.util';

const BASE_PARSED_RECEIPT: ParsedReceipt & { suggestedCategory?: string } = {
  merchantName: 'Test Store',
  merchantAddress: null,
  merchantStreet: null,
  merchantCity: null,
  merchantPostalCode: null,
  merchantCountry: null,
  date: '2026-01-15',
  time: '12:00',
  items: [{ description: 'Item', totalPrice: 10 }],
  subtotal: 10,
  discount: null,
  deposit: null,
  tax: 0,
  total: 10,
  currency: 'USD',
  paymentMethod: 'card',
  confidence: 0.9,
  suggestedCategory: undefined,
};

describe('buildCanonicalNameFallback', () => {
  it('preserves size discriminators: fat% and volume (original token order)', () => {
    expect(buildCanonicalNameFallback('MLEKO 3,2% ŁACIATE 1L')).toBe('MLEKO 3,2% ŁACIATE 1L');
  });

  it('preserves weight and skips purely numeric prefix', () => {
    expect(buildCanonicalNameFallback('123 CHLEB 500G')).toBe('CHLEB 500G');
  });

  it('skips tokens shorter than 3 chars (unless size token)', () => {
    expect(buildCanonicalNameFallback('AB MLEKO')).toBe('MLEKO');
  });

  it('returns null when no suitable token exists', () => {
    expect(buildCanonicalNameFallback('12 AB')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(buildCanonicalNameFallback('')).toBeNull();
  });

  it('strips pack quantity (6SZT) but keeps per-unit volume (1L)', () => {
    expect(buildCanonicalNameFallback('MLEKO ŁACIATE 1L 6SZT')).toBe('MLEKO ŁACIATE 1L');
  });

  it('extracts per-unit size from multiplier+size token (4X130G → 130G)', () => {
    expect(buildCanonicalNameFallback('SERK DANIO TRUSKAWKOWY 4X130G')).toBe('SERK DANIO TRUSKAWKOWY 130G');
  });

  it('extracts per-unit size from × multiplier (6x0,5L)', () => {
    expect(buildCanonicalNameFallback('PIWO TYSKIE 6x0,5L')).toBe('PIWO TYSKIE 0,5L');
  });

  it('keeps alcohol and volume for beer/wine', () => {
    expect(buildCanonicalNameFallback('PIWO TYSKIE 0,5L 4,7%')).toBe('PIWO TYSKIE 0,5L 4,7%');
  });

  it('caps at 3 text tokens but includes all size tokens', () => {
    expect(buildCanonicalNameFallback('JOGURT ACTIVIA TRUSKAWKOWY BRZOSKWINIA 150G')).toBe('JOGURT ACTIVIA TRUSKAWKOWY 150G');
  });

  it('handles 1L (2-char) size token that was previously filtered by length check', () => {
    expect(buildCanonicalNameFallback('SOK JABŁKOWY 1L')).toBe('SOK JABŁKOWY 1L');
  });

  it('filters bare multiplier without unit (4X alone)', () => {
    expect(buildCanonicalNameFallback('BATONIK SNICKERS 4X')).toBe('BATONIK SNICKERS');
  });
});

/**
 * Production, 2026-08-27. Four of one user's eleven scans stored a discount
 * the line values had already had taken off, and every one of them produced
 * no category split as a result. The earlier reconciliation in this function
 * cannot catch it: `subtotal - discount + tax = total` holds identically when
 * the model reports the VAT as a discount, because the two cancel.
 */
describe('validateAndNormalizeReceipt — a discount the lines already reflect', () => {
  const CONTEXT = { language: 'pl', todayIso: '2026-08-28' };
  const logger = { log: jest.fn(), warn: jest.fn() };
  const normalize = (over: Partial<ParsedReceipt>) =>
    validateAndNormalizeReceipt({ ...BASE_PARSED_RECEIPT, ...over } as ParsedReceipt, CONTEXT, logger);

  it('keeps coupons larger than the amount due when the lines confirm them', () => {
    // 1746.10 of goods, coupons 1660, 86.10 to pay; no subtotal printed.
    const result = normalize({
      items: [
        { description: 'Item A', totalPrice: 1000 },
        { description: 'Item B', totalPrice: 746.1 },
      ],
      subtotal: undefined,
      tax: 0,
      discount: 1660,
      total: 86.1,
    });

    expect(result.discount).toBe(1660);
  });

  it('still drops a discount larger than the amount due that the lines contradict', () => {
    // Lines sum to the total: the "discount" is the total misread, not a coupon.
    const result = normalize({
      items: [
        { description: 'Item A', totalPrice: 50 },
        { description: 'Item B', totalPrice: 36.1 },
      ],
      subtotal: undefined,
      tax: 0,
      discount: 86.1,
      total: 86.1,
    });

    expect(result.discount).toBeNull();
  });

  it('clears the VAT a Sinsay receipt reported as a discount', () => {
    // Lines 2,09 + 13,99 = 16,08 = SUMA PLN. `Podatek PTU 3,01` is the VAT.
    const result = normalize({
      items: [
        { description: 'Kapcie Dziewczęce', totalPrice: 2.09 },
        { description: 'Baleriny Dziewczęce', totalPrice: 13.99 },
      ],
      subtotal: 16.08,
      tax: 3.01,
      discount: 3.01,
      total: 16.08,
    });

    expect(result.discount).toBeNull();
  });

  it('clears an already-applied per-item opust a Rossmann receipt reported', () => {
    // Two `Uwzgl. opust: -5,00` lines against lines summing to the total.
    const result = normalize({
      items: [10.99, 10.99, 14.49, 5.59, 4.79].map((totalPrice, i) => ({ description: `Item ${i}`, totalPrice })),
      subtotal: 46.85,
      tax: 8.76,
      discount: 10,
      total: 46.85,
    });

    expect(result.discount).toBeNull();
  });

  it('keeps a correct discount when a large deposit is part of the total', () => {
    // Biedronka-style: lines gross, OPUSTY ŁĄCZNIE subtracted to reach
    // "Suma PLN", then a can deposit added to reach "DO ZAPŁATY". A deposit
    // above the 3% tolerance used to fail the check, and the discount was
    // overwritten by `subtotal − total` — short by exactly the deposit.
    const result = normalize({
      items: [{ description: 'Goods', totalPrice: 100 }],
      subtotal: 100,
      // VAT-inclusive: tax is informational, and large enough that the
      // tax-exclusive form cannot accidentally pass either.
      tax: 8,
      discount: 40,
      deposit: 5,
      total: 65,
    });

    expect(result.discount).toBe(40);
    expect(result.deposit).toBe(5);
  });

  it('derives a missing discount net of the deposit', () => {
    const result = normalize({
      items: [{ description: 'Goods', totalPrice: 100 }],
      subtotal: 100,
      tax: 4,
      discount: null,
      deposit: 5,
      total: 65,
    });

    expect(result.discount).toBe(40);
  });

  it('keeps a real discount that gross lines actually need', () => {
    // Biedronka: 152,20 of goods, OPUSTY ŁĄCZNIE -55,05, 1,00 kaucja, 98,15 due.
    const result = normalize({
      items: [{ description: 'Goods', totalPrice: 152.2 }],
      subtotal: 152.2,
      tax: 9.23,
      discount: 55.05,
      deposit: 1,
      total: 98.15,
    });

    expect(result.discount).toBe(55.05);
    expect(result.deposit).toBe(1);
  });

  it('keeps the discount when the lines reconcile neither way, leaving it to the re-read', () => {
    // Yesterday's under-read of that same Biedronka: lines 137.91, so the
    // receipt adds up with neither the discount nor without it. Dropping the
    // discount here would swap a 15% gap for a 41% one.
    const result = normalize({
      items: [{ description: 'Goods', totalPrice: 137.91 }],
      subtotal: 152.2,
      tax: 9.23,
      discount: 55.05,
      deposit: 1,
      total: 98.15,
    });

    expect(result.discount).toBe(55.05);
  });
});

describe('normalizeDate', () => {
  const logger = { log: jest.fn(), warn: jest.fn() };
  const parse = (raw: string | null, language = 'pl') => normalizeDate(raw, { language, todayIso: '2026-08-28' }, logger);

  it('keeps ISO dates and accepts dot or slash separators', () => {
    expect(parse('2026-08-20')).toBe('2026-08-20');
    expect(parse('2026.8.2')).toBe('2026-08-02');
    expect(parse('2026/08/20 14:05')).toBe('2026-08-20');
  });

  it('reads an ambiguous slash date day-first, except in US English', () => {
    expect(parse('03/04/2026', 'pl')).toBe('2026-04-03');
    expect(parse('03/04/2026', 'en')).toBe('2026-03-04');
  });

  it('lets a part above 12 decide which one is the day, and expands a two-digit year', () => {
    expect(parse('20.08.26', 'en')).toBe('2026-08-20');
    expect(parse('08/20/2026', 'pl')).toBe('2026-08-20');
  });

  it('rejects empty, unknown and out-of-range values', () => {
    expect(parse(null)).toBeNull();
    expect(parse('   ')).toBeNull();
    expect(parse('yesterday')).toBeNull();
    expect(parse('2026-13-01')).toBeNull();
  });

  it('allows up to 7 days ahead and 10 years back', () => {
    expect(parse('2026-09-04')).toBe('2026-09-04');
    expect(parse('2026-09-05')).toBeNull();
    expect(parse('2016-01-01')).toBeNull();
  });
});
