import {
  pickFrequentCategoryIds,
  withSelectedCategory,
  topUpRow,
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

describe('withSelectedCategory (ABA-969: the frozen row is never reordered)', () => {
  const live = new Set(['a', 'b', 'c', 'new']);
  it('keeps a selected chip that is already in the row in its slot', () => {
    expect(withSelectedCategory(['a', 'b', 'c'], live, 'c')).toEqual(['a', 'b', 'c']);
  });
  it('prepends a selected chip from outside the row and trims to the limit', () => {
    expect(withSelectedCategory(['a', 'b', 'c'], live, 'new', 3)).toEqual(['new', 'a', 'b']);
  });
  it('drops ids that are no longer live', () => {
    expect(withSelectedCategory(['a', 'gone', 'b'], live, '')).toEqual(['a', 'b']);
  });
  it('re-ranking after a save would move chips — which is why the field freezes the row', () => {
    // A young category, prepended while selected, ranks elsewhere once the saved expense counts.
    const c4 = [{ id: 'a' }, { id: 'b' }, { id: 'k' }];
    const before = [{ categoryId: 'a', date: day(1) }, { categoryId: 'a', date: day(1) }, { categoryId: 'b', date: day(1) }];
    const after = [...before, { categoryId: 'k', date: day(2) }];
    const rankedBefore = pickFrequentCategoryIds(c4, before, 'k', 2);
    const rankedAfter = pickFrequentCategoryIds(c4, after, 'k', 2);
    expect(rankedBefore).toEqual(['k', 'a']);
    expect(rankedAfter).toEqual(['a', 'k']);
    // The frozen base row plus the selection does not move anything.
    const frozen = pickFrequentCategoryIds(c4, before, '', 2);
    expect(withSelectedCategory(frozen, new Set(['a', 'b', 'k']), 'k', 2)).toEqual(['k', 'a']);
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

describe('topUpRow (a frozen row whose ids the store replaced)', () => {
  it('refills a row whose every id died, instead of leaving it empty', () => {
    const live = new Set(['srv-a', 'srv-b', 'srv-c']);
    expect(topUpRow(['default-exp-a', 'default-exp-b'], live, ['srv-a', 'srv-b', 'srv-c']))
      .toEqual(['srv-a', 'srv-b', 'srv-c']);
  });

  it('keeps survivors in place and only appends', () => {
    const live = new Set(['b', 'c', 'd', 'x']);
    expect(topUpRow(['a', 'b', 'c'], live, ['x', 'b', 'd'])).toEqual(['b', 'c', 'x', 'd']);
  });

  it('respects the limit and skips dead fresh ids', () => {
    const live = new Set(['a', 'b', 'c']);
    expect(topUpRow(['a'], live, ['z', 'b', 'c'], 2)).toEqual(['a', 'b']);
  });
});
