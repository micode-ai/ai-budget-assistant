import {
  pickFrequentCategoryIds,
  filterCategoryTree,
  normalizeForSearch,
} from '../frequentCategories';

const cats = [
  { id: 'a' }, { id: 'a1', parentId: 'a' }, { id: 'b' }, { id: 'c' },
  { id: 'd' }, { id: 'e', isDeleted: true },
];
const day = (n: number) => new Date(2026, 0, n);

describe('pickFrequentCategoryIds', () => {
  it('ranks by count then recency', () => {
    const tx = [
      { categoryId: 'b', date: day(1) },
      { categoryId: 'b', date: day(2) },
      { categoryId: 'c', date: day(5) },
      { categoryId: 'd', date: day(3) },
    ];
    expect(pickFrequentCategoryIds(cats, tx, '', 3)).toEqual(['b', 'c', 'd']);
  });

  it('puts the selected category first even when not frequent', () => {
    const tx = [{ categoryId: 'b', date: day(1) }];
    expect(pickFrequentCategoryIds(cats, tx, 'a1', 3)).toEqual(['a1', 'b', 'a']);
  });

  it('keeps a selected category that is already in the row in its slot', () => {
    const tx = [
      { categoryId: 'b', date: day(1) },
      { categoryId: 'b', date: day(2) },
      { categoryId: 'c', date: day(5) },
    ];
    expect(pickFrequentCategoryIds(cats, tx, 'c', 3)).toEqual(['b', 'c', 'a']);
  });

  it('falls back to top-level tree order with no history', () => {
    expect(pickFrequentCategoryIds(cats, [], '', 8)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('ignores deleted and unknown categories and uncategorized rows', () => {
    const tx = [
      { categoryId: 'e', date: day(1) },
      { categoryId: 'zzz', date: day(1) },
      { categoryId: null, date: day(1) },
    ];
    expect(pickFrequentCategoryIds(cats, tx, 'e', 2)).toEqual(['a', 'b']);
  });

  it('only looks at the 200 most recent rows', () => {
    const tx = [
      ...Array.from({ length: 5 }, () => ({ categoryId: 'old', date: day(1) })),
      ...Array.from({ length: 200 }, () => ({ categoryId: 'c', date: day(9) })),
    ];
    const withOld = [...cats, { id: 'old' }];
    expect(pickFrequentCategoryIds(withOld, tx, '', 1)).toEqual(['c']);
    expect(pickFrequentCategoryIds(withOld, tx, '', 3)).not.toContain('old');
  });
});

describe('filterCategoryTree', () => {
  const rows = [
    { category: { id: 'a', n: 'Café' }, depth: 0 as const },
    { category: { id: 'a1', n: 'Tea' }, depth: 1 as const },
    { category: { id: 'b', n: 'Food' }, depth: 0 as const },
  ];
  it('matches diacritics-insensitively', () => {
    expect(filterCategoryTree(rows, 'cafe', (c) => c.n).map((r) => r.category.id)).toEqual(['a']);
  });
  it('keeps the parent heading of a matching child', () => {
    expect(filterCategoryTree(rows, 'tea', (c) => c.n).map((r) => r.category.id)).toEqual(['a', 'a1']);
  });
  it('returns everything for an empty query', () => {
    expect(filterCategoryTree(rows, '  ', (c) => c.n)).toHaveLength(3);
  });
});

describe('normalizeForSearch', () => {
  it('strips accents and case', () => {
    expect(normalizeForSearch('  Żółć É ')).toBe('zołc e');
  });
});
