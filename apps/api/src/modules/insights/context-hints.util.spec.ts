import { findSimilarCategoryPairs, normalizeCategoryName, parseExcludeParam } from './context-hints.util';

const cat = (id: string, name: string, type = 'expense') => ({ id, name, type });
const rows = (categoryId: string, merchants: (string | null)[]) => merchants.map((merchant) => ({ categoryId, merchant }));

describe('findSimilarCategoryPairs', () => {
  it('pairs two expense categories sharing three merchants that cover most of the smaller one', () => {
    const r = [
      ...rows('a', ['Lidl', 'Aldi', 'Biedronka', 'Lidl']),
      ...rows('b', ['lidl', 'ALDI', 'biedronka', 'Zabka', 'Lidl', 'Aldi']),
    ];
    const out = findSimilarCategoryPairs([cat('a', 'Food'), cat('b', 'Groceries')], r);
    expect(out).toHaveLength(1);
    expect(out[0].sourceId).toBe('a');
    expect(out[0].targetId).toBe('b');
    expect(out[0].reason).toBe('sharedMerchants');
    expect(out[0].sharedMerchants).toHaveLength(2);
  });

  it('does not pair on two shared merchants', () => {
    const r = [...rows('a', ['Lidl', 'Aldi']), ...rows('b', ['Lidl', 'Aldi', 'X'])];
    expect(findSimilarCategoryPairs([cat('a', 'Food'), cat('b', 'Groceries')], r)).toEqual([]);
  });

  it('does not pair when shared merchants are under 60% of the smaller category', () => {
    const r = [
      ...rows('a', ['Lidl', 'Aldi', 'Biedronka', 'p', 'q', 'r', 's']),
      ...rows('b', ['Lidl', 'Aldi', 'Biedronka', 'x', 'y', 'z', 'w', 'v']),
    ];
    expect(findSimilarCategoryPairs([cat('a', 'Food'), cat('b', 'Groceries')], r)).toEqual([]);
  });

  it('pairs equal names after normalisation ("Café 🍔" / "cafe")', () => {
    const out = findSimilarCategoryPairs([cat('a', 'Café 🍔'), cat('b', 'cafe')], []);
    expect(out).toHaveLength(1);
    expect(out[0].reason).toBe('sameName');
    expect(out[0].sharedMerchants).toEqual([]);
  });

  it('never pairs an expense with an income category', () => {
    expect(findSimilarCategoryPairs([cat('a', 'Salary'), cat('b', 'salary', 'income')], [])).toEqual([]);
  });

  it('a category is in at most one pair', () => {
    const out = findSimilarCategoryPairs([cat('a', 'Food'), cat('b', 'food'), cat('c', 'FOOD')], []);
    expect(out).toHaveLength(1);
    const ids = out.flatMap((p) => [p.sourceId, p.targetId]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('findSimilarCategoryPairs ordering', () => {
  it('breaks an equal row-count tie by the smaller id as source', () => {
    const out = findSimilarCategoryPairs([cat('z', 'Food'), cat('b', 'food')], []);
    expect(out[0].sourceId).toBe('b');
    expect(out[0].targetId).toBe('z');
  });

  it('ranks competing sharedMerchants pairs by shared merchant count', () => {
    const m3 = ['m1', 'm2', 'm3'];
    const m4 = ['m1', 'm2', 'm3', 'm4'];
    // a is small and overlaps b (3 shared) and c (4 shared); c is the stronger partner.
    const r = [
      ...rows('a', m4),
      ...rows('b', [...m3, 'x']),
      ...rows('c', [...m4, 'y', 'w']),
    ];
    const out = findSimilarCategoryPairs([cat('a', 'A1'), cat('b', 'B1'), cat('c', 'C1')], r);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ sourceId: 'a', targetId: 'c' });
  });
});

describe('normalizeCategoryName', () => {
  it('strips diacritics, emoji, punctuation and collapses whitespace', () => {
    expect(normalizeCategoryName('  Café  🍔 & Bar! ')).toBe('cafe bar');
    expect(normalizeCategoryName('🍔')).toBe('');
  });
});

describe('parseExcludeParam', () => {
  it('reads a comma-separated string', () => {
    expect(parseExcludeParam('a, b,,c ')).toEqual(['a', 'b', 'c']);
  });
  it('reads a repeated param (array) without throwing', () => {
    expect(parseExcludeParam(['a', 'b,c', ' ', ''])).toEqual(['a', 'b', 'c']);
  });
  it('is empty for undefined or non-string values', () => {
    expect(parseExcludeParam(undefined)).toEqual([]);
    expect(parseExcludeParam({ x: 1 } as unknown)).toEqual([]);
  });
});
