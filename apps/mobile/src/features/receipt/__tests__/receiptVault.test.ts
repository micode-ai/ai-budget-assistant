import {
  buildReceiptExportQuery,
  incomeVaultFilters,
  buildVaultQuery,
  categoryFilter,
  periodRange,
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
      buildVaultQuery(
        { ...EMPTY_VAULT_FILTERS, search: ' lidl ', period: 'custom', startDate: '2026-01-01', endDate: 'bad', minAmount: '10,5' },
        2,
      ),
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

  it('turns a period preset into calendar-day bounds on the device calendar', () => {
    const now = new Date(2026, 10, 30, 23, 30); // 30 Nov 2026, late evening local time
    const f = (period: any) => periodRange({ ...EMPTY_VAULT_FILTERS, period }, now);
    expect(f('all')).toEqual({});
    expect(f('thisMonth')).toEqual({ start: '2026-11-01', end: '2026-11-30' });
    expect(f('lastMonth')).toEqual({ start: '2026-10-01', end: '2026-10-31' });
    expect(f('last3Months')).toEqual({ start: '2026-08-30', end: '2026-11-30' });
    expect(f('thisYear')).toEqual({ start: '2026-01-01', end: '2026-11-30' });
    // Custom dates are ignored by any preset, used only under `custom`.
    expect(periodRange({ ...EMPTY_VAULT_FILTERS, period: 'thisYear', startDate: '2020-01-01' }, now).start).toBe('2026-01-01');
  });

  it('sends merchant and category, a seeded category by name', () => {
    const q = (f: any) => new URLSearchParams(buildVaultQuery({ ...EMPTY_VAULT_FILTERS, ...f }, 1));
    expect(q({ merchant: ' Lidl ' }).get('merchant')).toBe('Lidl');
    const uuid = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';
    expect(q(categoryFilter({ id: uuid, name: 'Food' })).get('categoryId')).toBe(uuid);
    const seeded = q(categoryFilter({ id: 'default-food', name: 'Food' }));
    expect(seeded.has('categoryId')).toBe(false);
    expect(seeded.get('categoryName')).toBe('Food');
    expect(categoryFilter(null)).toEqual({ categoryId: '', categoryName: '' });
  });

  it('counts a period preset as an active filter', () => {
    expect(hasActiveFilters({ ...EMPTY_VAULT_FILTERS, period: 'thisMonth' })).toBe(true);
  });

  it('merges pages without duplicates', () => {
    expect(mergeVaultPages([item('a'), item('b')], [item('b'), item('c')]).map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('receiptVault income side', () => {
  const now = new Date(2026, 0, 10);

  it('last year is the whole previous calendar year', () => {
    expect(periodRange({ ...EMPTY_VAULT_FILTERS, period: 'lastYear' }, now)).toEqual({
      start: '2025-01-01',
      end: '2025-12-31',
    });
  });

  it('drops the expense-only filters for income files', () => {
    const filters = { ...EMPTY_VAULT_FILTERS, merchant: 'Lidl', categoryName: 'Food' };
    expect(hasActiveFilters(incomeVaultFilters(filters))).toBe(false);
  });

  it('asks for income files in the receipts export only when wanted', () => {
    expect(buildReceiptExportQuery(EMPTY_VAULT_FILTERS, false, now)).not.toContain('includeIncome');
    expect(buildReceiptExportQuery(EMPTY_VAULT_FILTERS, true, now)).toContain('includeIncome=true');
  });
});
