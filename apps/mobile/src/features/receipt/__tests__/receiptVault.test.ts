import {
  buildVaultQuery,
  EMPTY_VAULT_FILTERS,
  hasActiveFilters,
  mergeVaultPages,
  parseAmountInput,
  type ReceiptVaultItem,
} from '../receiptVault';

const item = (id: string): ReceiptVaultItem => ({
  id, clientId: null, merchant: 'Lidl', description: null, amount: 1, currencyCode: 'PLN', date: '2026-01-01', encrypted: false,
});

describe('receiptVault', () => {
  it('parses comma and dot decimals, rejects junk', () => {
    expect(parseAmountInput('12,5')).toBe(12.5);
    expect(parseAmountInput('12.50')).toBe(12.5);
    expect(parseAmountInput('')).toBeNull();
    expect(parseAmountInput('abc')).toBeNull();
    expect(parseAmountInput('-3')).toBeNull();
  });

  it('builds a query with only valid filters', () => {
    const q = new URLSearchParams(
      buildVaultQuery({ search: ' lidl ', startDate: '2026-01-01', endDate: 'bad', minAmount: '10,5', maxAmount: '' }, 2),
    );
    expect(q.get('page')).toBe('2');
    expect(q.get('search')).toBe('lidl');
    expect(q.get('startDate')).toBe('2026-01-01');
    expect(q.has('endDate')).toBe(false);
    expect(q.get('minAmount')).toBe('10.5');
    expect(q.has('maxAmount')).toBe(false);
  });

  it('detects active filters', () => {
    expect(hasActiveFilters(EMPTY_VAULT_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_VAULT_FILTERS, search: '  ' })).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_VAULT_FILTERS, minAmount: '5' })).toBe(true);
  });

  it('merges pages without duplicates', () => {
    expect(mergeVaultPages([item('a'), item('b')], [item('b'), item('c')]).map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });
});
