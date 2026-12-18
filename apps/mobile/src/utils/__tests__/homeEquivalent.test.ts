import { homeEquivalent, formatHomeEquivalent } from '../homeEquivalent';

const rates = { PLN: 1, EUR: 0.23, USD: 0.25 };

describe('homeEquivalent', () => {
  it('converts a foreign amount to home currency', () => {
    expect(homeEquivalent(11.5, 'EUR', 'PLN', rates)).toBeCloseTo(50, 5);
  });
  it('returns null for the same currency', () => {
    expect(homeEquivalent(10, 'PLN', 'PLN', rates)).toBeNull();
  });
  it('returns null (not the raw amount) for an unknown rate', () => {
    expect(homeEquivalent(10, 'CZK', 'PLN', rates)).toBeNull();
  });
  it('returns null when rates are not loaded or home is empty', () => {
    expect(homeEquivalent(10, 'EUR', 'PLN', {})).toBeNull();
    expect(homeEquivalent(10, 'EUR', '', rates)).toBeNull();
  });
  it('formats with a tilde prefix', () => {
    expect(formatHomeEquivalent(11.5, 'EUR', 'PLN', rates)).toMatch(/^≈ /);
    expect(formatHomeEquivalent(11.5, 'PLN', 'PLN', rates)).toBeNull();
  });
});
