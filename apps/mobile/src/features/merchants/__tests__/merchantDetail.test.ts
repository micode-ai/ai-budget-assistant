import { buildMerchantDetail, type MerchantDetailRow } from '../merchantDetail';

const row = (id: string, merchant: string | null, amount: number, date: string, extra: Partial<MerchantDetailRow> = {}): MerchantDetailRow => ({
  id, merchant, amount, currencyCode: 'PLN', date, ...extra,
});
const identity = (r: MerchantDetailRow) => r.amount;
const NOW = new Date(2026, 11, 10, 12);

describe('buildMerchantDetail', () => {
  const rows = [
    row('1', 'Lidl', 100, '2026-12-01'),
    row('2', 'LIDL ', 50, '2026-03-15'),
    row('3', 'lidl', 30, '2025-06-20'),
    row('4', 'Lidl', 999, '2026-12-02', { isDeleted: true }),
    row('5', 'Biedronka', 70, '2026-12-03'),
    row('6', null, 10, '2026-12-04'),
  ];

  it('groups case- and edge-space-insensitively and skips deleted rows', () => {
    const d = buildMerchantDetail(rows, 'lidl', identity, NOW);
    expect(d.visits).toBe(3);
    expect(d.lifetimeTotal).toBe(180);
    expect(d.averageBasket).toBe(60);
  });

  it('splits this calendar year from lifetime', () => {
    const d = buildMerchantDetail(rows, 'Lidl', identity, NOW);
    expect(d.yearTotal).toBe(150);
  });

  it('returns first/last date and newest-first rows', () => {
    const d = buildMerchantDetail(rows, 'Lidl', identity, NOW);
    expect(d.firstDate).toBe('2025-06-20');
    expect(d.lastDate).toBe('2026-12-01');
    expect(d.rows.map((r) => r.id)).toEqual(['1', '2', '3']);
  });

  it('buckets exactly 12 months ending at the current month', () => {
    const d = buildMerchantDetail(rows, 'Lidl', identity, NOW);
    expect(d.months).toHaveLength(12);
    expect(d.months[0].key).toBe('2026-01');
    expect(d.months[11].key).toBe('2026-12');
    expect(d.months[11].total).toBe(100);
    expect(d.months[2].total).toBe(50);
    // 2025-06 falls outside the window: counted lifetime only.
    expect(d.months.reduce((s, m) => s + m.total, 0)).toBe(150);
  });

  it('uses the most common spelling as label', () => {
    expect(buildMerchantDetail(rows, 'lidl', identity, NOW).label).toBe('Lidl');
  });

  it('returns zeros for an unknown merchant', () => {
    const d = buildMerchantDetail(rows, 'Nowhere', identity, NOW);
    expect(d).toMatchObject({ label: 'Nowhere', visits: 0, lifetimeTotal: 0, averageBasket: 0, firstDate: null, lastDate: null });
    expect(d.rows).toEqual([]);
  });

  it('applies the converter', () => {
    const d = buildMerchantDetail(rows, 'Lidl', (r) => r.amount * 2, NOW);
    expect(d.lifetimeTotal).toBe(360);
  });
});
