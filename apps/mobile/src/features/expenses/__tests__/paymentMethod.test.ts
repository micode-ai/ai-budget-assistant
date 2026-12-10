import { applyPaymentMethod, breakdownByPaymentMethod, normalizeCard } from '../paymentMethod';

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
