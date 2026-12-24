import { cardOptions, countUntagged, matchesPaymentFilter, parsePaymentFilter } from '../paymentFilter';

const card = (paymentCard?: string) => ({ paymentMethod: 'card' as const, paymentCard });

describe('paymentFilter', () => {
  it('matches a method, and untagged rows only as "unspecified"', () => {
    expect(matchesPaymentFilter({ paymentMethod: 'cash' }, 'cash')).toBe(true);
    expect(matchesPaymentFilter({}, 'cash')).toBe(false);
    expect(matchesPaymentFilter({}, 'unspecified')).toBe(true);
    expect(matchesPaymentFilter({ paymentMethod: 'cash' }, 'unspecified')).toBe(false);
  });

  it('never matches a planned row', () => {
    expect(matchesPaymentFilter({ paymentMethod: 'cash', isPlanned: true }, 'cash')).toBe(false);
  });

  it('identifies a card by its last four digits', () => {
    expect(matchesPaymentFilter(card('Visa 1234'), 'card:1234')).toBe(true);
    expect(matchesPaymentFilter(card('**** 1234'), 'card:1234')).toBe(true);
    expect(matchesPaymentFilter(card('Visa 9999'), 'card:1234')).toBe(false);
    expect(matchesPaymentFilter(card('Revolut'), 'card:revolut')).toBe(true);
    expect(matchesPaymentFilter(card(), 'card:1234')).toBe(false);
  });

  it('lists each card once', () => {
    expect(cardOptions([card('Visa 1234'), card('•1234'), card('Revolut'), card(), { paymentMethod: 'cash' }])).toEqual([
      { value: 'card:revolut', label: 'Revolut' },
      { value: 'card:1234', label: 'Visa 1234' },
    ]);
  });

  it('counts untagged spend rows only', () => {
    expect(countUntagged([{}, { isPlanned: true }, { isSplitReceivable: true }, { paymentMethod: 'cash' }])).toBe(1);
  });

  it('rejects unknown stored values', () => {
    expect(parsePaymentFilter('card:1234')).toBe('card:1234');
    expect(parsePaymentFilter('cash')).toBe('cash');
    expect(parsePaymentFilter('card:')).toBeNull();
    expect(parsePaymentFilter('gold')).toBeNull();
    expect(parsePaymentFilter(3)).toBeNull();
  });
});
