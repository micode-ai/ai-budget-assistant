import { applyPaymentMethod, breakdownByPaymentMethod, normalizeCard, paymentFromCapturedText } from '../paymentMethod';

describe('paymentMethod', () => {
  it('normalizes a card label', () => {
    expect(normalizeCard('  Visa 1234 ')).toBe('Visa 1234');
    expect(normalizeCard('   ')).toBeUndefined();
    expect(normalizeCard('x'.repeat(60))).toHaveLength(40);
  });

  it('keeps the card label only for card', () => {
    expect(applyPaymentMethod('card', ' Visa ')).toEqual({ paymentMethod: 'card', paymentCard: 'Visa' });
    expect(applyPaymentMethod('cash', 'Visa')).toEqual({ paymentMethod: 'cash', paymentCard: undefined });
    expect(applyPaymentMethod(null, 'Visa')).toEqual({ paymentMethod: undefined, paymentCard: undefined });
  });

  it('breaks spend down by method with untagged as its own bucket', () => {
    const rows = [
      { amount: 10, currencyCode: 'EUR', paymentMethod: 'card' as const },
      { amount: 5, currencyCode: 'EUR', paymentMethod: 'cash' as const },
      { amount: 20, currencyCode: 'EUR', paymentMethod: 'card' as const },
      { amount: 1, currencyCode: 'EUR' },
    ];
    const out = breakdownByPaymentMethod(rows, (a) => a);
    expect(out).toEqual([
      { key: 'card', total: 30, count: 2 },
      { key: 'cash', total: 5, count: 1 },
      { key: 'unspecified', total: 1, count: 1 },
    ]);
    expect(out.reduce((s, b) => s + b.total, 0)).toBe(36);
  });
});

describe('paymentFromCapturedText', () => {
  it('reads a card push with its masked number', () => {
    expect(paymentFromCapturedText('Transakcja kartą *8000: 12,99 PLN ZABKA', 'ZABKA')).toEqual({
      paymentMethod: 'card',
      paymentCard: '•8000',
    });
  });

  it('reads a BLIK push as a transfer', () => {
    expect(paymentFromCapturedText('BLIK: płatność 25,00 PLN w Allegro', 'Allegro')).toEqual({ paymentMethod: 'transfer' });
  });

  it('never lets the merchant name decide', () => {
    expect(paymentFromCapturedText('Wydano 40,00 PLN w CARD FACTORY', 'CARD FACTORY')).toEqual({});
  });

  it('leaves an unclear push blank', () => {
    expect(paymentFromCapturedText('Wydano 40,00 PLN w Biedronka', 'Biedronka')).toEqual({});
    expect(paymentFromCapturedText(null)).toEqual({});
  });
});
