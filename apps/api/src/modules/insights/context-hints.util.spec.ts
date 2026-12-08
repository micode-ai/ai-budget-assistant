import {
  findMirrorPairs,
  findOtherAccountMerchants,
  isPairCoveredByTransfer,
  findRecurringCandidates,
  findSimilarCategoryPairs,
  findUnusedCategories,
  normalizeCategoryName,
  parseExcludeParam,
} from './context-hints.util';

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

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const mrow = (id: string, accountId: string, date: string, amount: number, currencyCode: string) => ({
  id,
  clientId: `c-${id}`,
  accountId,
  accountName: `Acc ${accountId}`,
  date: d(date),
  amount,
  currencyCode,
  description: null,
});
const exp = mrow;
const inc = mrow;

describe('findMirrorPairs', () => {
  it('pairs an expense in A with an income in B of the same cents within three days', () => {
    const r = findMirrorPairs([exp('e1', 'A', '2026-11-10', 250.0, 'PLN')], [inc('i1', 'B', '2026-11-12', 250, 'PLN')], 'A');
    expect(r).toEqual([
      expect.objectContaining({
        amount: 250,
        currencyCode: 'PLN',
        expense: expect.objectContaining({ id: 'e1' }),
        income: expect.objectContaining({ id: 'i1' }),
      }),
    ]);
    expect(r[0].expense).toEqual({ id: 'e1', clientId: 'c-e1', accountId: 'A', accountName: 'Acc A', date: '2026-11-10', description: null });
    expect(r[0].income.date).toBe('2026-11-12');
  });

  it('does not pair four days apart, another currency, a cent off, or the same account', () => {
    const e = [exp('e1', 'A', '2026-11-10', 250, 'PLN')];
    expect(findMirrorPairs(e, [inc('i1', 'B', '2026-11-14', 250, 'PLN')], 'A')).toEqual([]);
    expect(findMirrorPairs(e, [inc('i1', 'B', '2026-11-10', 250, 'EUR')], 'A')).toEqual([]);
    expect(findMirrorPairs(e, [inc('i1', 'B', '2026-11-10', 250.01, 'PLN')], 'A')).toEqual([]);
    expect(findMirrorPairs(e, [inc('i1', 'A', '2026-11-10', 250, 'PLN')], 'A')).toEqual([]);
  });

  it('compares UTC calendar days, not rounded elapsed time', () => {
    const at = (iso: string) => ({ ...mrow('x', 'A', '2026-11-10', 100, 'PLN'), date: new Date(iso) });
    // 10th 23:00 vs 14th 01:00: 74 h elapsed (rounds to 3) but four calendar days apart.
    expect(findMirrorPairs([{ ...at('2026-11-10T23:00:00.000Z'), id: 'e1' }], [{ ...at('2026-11-14T01:00:00.000Z'), id: 'i1', accountId: 'B' }], 'A')).toEqual([]);
    // 10th 01:00 vs 13th 23:00: 94 h elapsed (rounds to 4) but three calendar days apart.
    expect(findMirrorPairs([{ ...at('2026-11-10T01:00:00.000Z'), id: 'e1' }], [{ ...at('2026-11-13T23:00:00.000Z'), id: 'i1', accountId: 'B' }], 'A')).toHaveLength(1);
  });

  it('drops a row that has two counterparts', () => {
    expect(
      findMirrorPairs(
        [exp('e1', 'A', '2026-11-10', 100, 'PLN')],
        [inc('i1', 'B', '2026-11-10', 100, 'PLN'), inc('i2', 'C', '2026-11-11', 100, 'PLN')],
        'A',
      ),
    ).toEqual([]);
  });

  it('drops the whole pair when its counterpart has another edge', () => {
    // e1(A)-i1(B) would be unique for e1, but i1 also matches e2(C): i1 is ambiguous, so no pair.
    expect(
      findMirrorPairs(
        [exp('e1', 'A', '2026-11-10', 100, 'PLN'), exp('e2', 'C', '2026-11-10', 100, 'PLN')],
        [inc('i1', 'B', '2026-11-10', 100, 'PLN')],
        'A',
      ),
    ).toEqual([]);
  });

  it('keeps only pairs touching the current account', () => {
    expect(findMirrorPairs([exp('e1', 'B', '2026-11-10', 100, 'PLN')], [inc('i1', 'C', '2026-11-10', 100, 'PLN')], 'A')).toEqual([]);
  });

  it('accepts the current account on the income side, sorts newest first and caps at ten', () => {
    const exps = Array.from({ length: 12 }, (_, i) => exp(`e${i}`, 'B', `2026-10-${String(10 + i).padStart(2, '0')}`, 10 + i, 'PLN'));
    const incs = Array.from({ length: 12 }, (_, i) => inc(`i${i}`, 'A', `2026-10-${String(10 + i).padStart(2, '0')}`, 10 + i, 'PLN'));
    const r = findMirrorPairs(exps, incs, 'A');
    expect(r).toHaveLength(10);
    expect(r[0].expense.id).toBe('e11');
    expect(r[9].expense.id).toBe('e2');
  });

  it('finds the one pair among thousands of non-matching rows (incomes bucketed by currency and cents)', () => {
    const exps = Array.from({ length: 3000 }, (_, i) => exp(`e${i}`, 'A', '2026-11-10', 1000 + i, 'PLN'));
    const incs = Array.from({ length: 3000 }, (_, i) => inc(`i${i}`, 'B', '2026-11-10', 5000 + i, 'EUR'));
    exps.push(exp('eX', 'A', '2026-11-10', 77.7, 'PLN'));
    incs.push(inc('iX', 'B', '2026-11-11', 77.7, 'PLN'));
    const started = Date.now();
    const r = findMirrorPairs(exps, incs, 'A');
    expect(Date.now() - started).toBeLessThan(1000);
    expect(r.map((p) => [p.expense.id, p.income.id])).toEqual([['eX', 'iX']]);
  });
});

describe('findMirrorPairs with recorded transfers', () => {
  const e = [exp('e1', 'A', '2026-11-10', 250, 'PLN')];
  const i = [inc('i1', 'B', '2026-11-12', 250, 'PLN')];
  const t = (over: Partial<Parameters<typeof isPairCoveredByTransfer>[2]> = {}) => ({
    fromAccountId: 'A',
    fromCurrency: 'PLN',
    fromAmount: 250,
    toAccountId: 'B',
    toCurrency: 'PLN',
    toAmount: 250,
    date: d('2026-11-10'),
    ...over,
  });

  it('drops a pair a transfer already covers, in either direction', () => {
    expect(findMirrorPairs(e, i, 'A', [t()])).toEqual([]);
    expect(findMirrorPairs(e, i, 'A', [t({ fromAccountId: 'B', toAccountId: 'A' })])).toEqual([]);
    // dated within three days of the income only
    expect(findMirrorPairs(e, i, 'A', [t({ date: d('2026-11-15') })])).toEqual([]);
  });

  it('matches each row against the transfer side of its own account', () => {
    const eur = [inc('i1', 'B', '2026-11-12', 58.4, 'EUR')];
    const pln = [exp('e1', 'A', '2026-11-10', 58.4, 'EUR')];
    // a cross-currency transfer: A sent PLN, B received EUR — the EUR/EUR rows do not match A's side
    expect(findMirrorPairs(pln, eur, 'A', [t({ toCurrency: 'EUR', toAmount: 58.4 })])).toHaveLength(1);
    // both sides EUR 58.40 but recorded with A as the receiver
    expect(
      findMirrorPairs(pln, eur, 'A', [t({ fromAccountId: 'B', fromCurrency: 'EUR', fromAmount: 58.4, toAccountId: 'A', toCurrency: 'EUR', toAmount: 58.4 })]),
    ).toEqual([]);
  });

  it('keeps the pair for a different amount, currency, accounts or date', () => {
    expect(findMirrorPairs(e, i, 'A', [t({ fromAmount: 250.01, toAmount: 250.01 })])).toHaveLength(1);
    expect(findMirrorPairs(e, i, 'A', [t({ toAmount: 249 })])).toHaveLength(1);
    expect(findMirrorPairs(e, i, 'A', [t({ fromCurrency: 'EUR', toCurrency: 'EUR' })])).toHaveLength(1);
    expect(findMirrorPairs(e, i, 'A', [t({ toAccountId: 'C' })])).toHaveLength(1);
    expect(findMirrorPairs(e, i, 'A', [t({ date: d('2026-11-06') })])).toHaveLength(1); // 4 days before e, 6 before i
    expect(findMirrorPairs(e, i, 'A', [t({ date: d('2026-11-16') })])).toHaveLength(1); // 6 after e, 4 after i
  });

  it('uses UTC calendar days for the transfer window', () => {
    const late = [{ ...exp('e1', 'A', '2026-11-10', 250, 'PLN'), date: new Date('2026-11-10T23:00:00.000Z') }];
    const same = [{ ...inc('i1', 'B', '2026-11-10', 250, 'PLN'), date: new Date('2026-11-10T23:00:00.000Z') }];
    expect(findMirrorPairs(late, same, 'A', [t({ date: new Date('2026-11-14T01:00:00.000Z') })])).toHaveLength(1);
    expect(findMirrorPairs(late, same, 'A', [t({ date: new Date('2026-11-13T23:59:00.000Z') })])).toEqual([]);
  });
});

const charges = (merchant: string, list: [string, number][], currencyCode = 'PLN') =>
  list.map(([date, amount], i) => ({ id: `x${i}`, merchant, amount, currencyCode, date: d(date) }));

describe('findRecurringCandidates', () => {
  it('suggests a merchant charged three months running within five percent', () => {
    const r = findRecurringCandidates(
      charges('Netflix', [
        ['2026-09-03', 43],
        ['2026-10-03', 43],
        ['2026-11-03', 44.5],
      ]),
      [],
      new Date('2026-11-20'),
    );
    expect(r).toEqual([{ merchant: 'Netflix', merchantKey: 'netflix', amount: 44.5, currencyCode: 'PLN', expenseIds: ['x0', 'x1', 'x2'] }]);
  });

  it('rejects a six percent swing, a 40-day gap, a stale series and a tracked name', () => {
    const now = new Date('2026-11-20');
    expect(
      findRecurringCandidates(charges('Netflix', [['2026-09-03', 43], ['2026-10-03', 43], ['2026-11-03', 45.6]]), [], now),
    ).toEqual([]);
    expect(
      findRecurringCandidates(charges('Netflix', [['2026-08-25', 43], ['2026-10-04', 43], ['2026-11-03', 43]]), [], now),
    ).toEqual([]);
    expect(
      findRecurringCandidates(charges('Netflix', [['2026-08-01', 43], ['2026-09-01', 43], ['2026-10-01', 43]]), [], now),
    ).toEqual([]);
    expect(
      findRecurringCandidates(charges('Netflix', [['2026-09-03', 43], ['2026-10-03', 43], ['2026-11-03', 43]]), ['  NETFLIX '], now),
    ).toEqual([]);
  });

  it('measures charge gaps in UTC calendar days', () => {
    const rows = [
      { id: 'x0', merchant: 'Gym', amount: 99, currencyCode: 'PLN', date: new Date('2026-09-01T23:00:00.000Z') },
      { id: 'x1', merchant: 'Gym', amount: 99, currencyCode: 'PLN', date: new Date('2026-10-06T01:00:00.000Z') }, // 35 calendar days
      { id: 'x2', merchant: 'Gym', amount: 99, currencyCode: 'PLN', date: new Date('2026-11-05T00:00:00.000Z') },
    ];
    expect(findRecurringCandidates(rows, [], new Date('2026-11-20'))).toHaveLength(1);
    rows[1].date = new Date('2026-10-07T01:00:00.000Z'); // 36 calendar days, 34.08 days elapsed
    expect(findRecurringCandidates(rows, [], new Date('2026-11-20'))).toEqual([]);
  });

  it('groups by merchant key and currency and uses the last three charges', () => {
    const rows = [
      ...charges(' netflix ', [['2026-07-01', 99], ['2026-09-03', 43], ['2026-10-03', 43]]),
      { id: 'y', merchant: 'NETFLIX', amount: 43, currencyCode: 'PLN', date: d('2026-11-03') },
      { id: 'z', merchant: 'Netflix', amount: 43, currencyCode: 'EUR', date: d('2026-11-03') },
    ];
    const r = findRecurringCandidates(rows, [], new Date('2026-11-20'));
    expect(r).toEqual([{ merchant: 'NETFLIX', merchantKey: 'netflix', amount: 43, currencyCode: 'PLN', expenseIds: ['x1', 'x2', 'y'] }]);
  });
});

const cat2 = (id: string, over: Partial<{ type: string; isSystem: boolean; systemKey: string | null; parentId: string | null; createdAt: Date }> = {}) => ({
  id,
  type: 'expense',
  isSystem: false,
  systemKey: null as string | null,
  parentId: null as string | null,
  createdAt: d('2025-01-01'),
  ...over,
});

describe('findUnusedCategories', () => {
  const now = d('2026-12-05');
  const used = new Map([
    ['old', d('2026-03-01')],
    ['live', d('2026-11-01')],
  ]);

  it('flags a user category unused for six months while a sibling is used', () => {
    expect(findUnusedCategories([cat2('old'), cat2('live')], used, new Set(), now)).toEqual([
      { categoryId: 'old', type: 'expense', lastUsedAt: '2026-03-01' },
    ]);
  });

  it('reports a never-used category with lastUsedAt null', () => {
    expect(findUnusedCategories([cat2('never'), cat2('live')], used, new Set(), now)).toEqual([
      { categoryId: 'never', type: 'expense', lastUsedAt: null },
    ]);
  });

  it('never flags a system, pinned, parent, young or only-of-its-type category', () => {
    expect(findUnusedCategories([cat2('old', { isSystem: true }), cat2('live')], used, new Set(), now)).toEqual([]);
    expect(findUnusedCategories([cat2('old', { systemKey: 'food' }), cat2('live')], used, new Set(), now)).toEqual([]);
    expect(findUnusedCategories([cat2('old'), cat2('live')], used, new Set(['old']), now)).toEqual([]);
    expect(findUnusedCategories([cat2('old'), cat2('kid', { parentId: 'old', createdAt: d('2026-11-01') }), cat2('live')], used, new Set(), now)).toEqual([]);
    expect(findUnusedCategories([cat2('old', { createdAt: d('2026-08-01') }), cat2('live')], used, new Set(), now)).toEqual([]);
    expect(findUnusedCategories([cat2('old'), cat2('live', { type: 'income' })], used, new Set(), now)).toEqual([]);
  });

  it('keeps the input order and caps at twenty', () => {
    const cats = [...Array.from({ length: 25 }, (_, i) => cat2(`c${String(i).padStart(2, '0')}`)), cat2('live')];
    const r = findUnusedCategories(cats, used, new Set(), now);
    expect(r).toHaveLength(20);
    expect(r[0].categoryId).toBe('c00');
  });
});

describe('findOtherAccountMerchants', () => {
  const names = new Map([
    ['cur', 'Personal'],
    ['fam', 'Family'],
    ['biz', 'Business'],
  ]);
  const r = (accountId: string, merchant: string, count: number, day = 1) => ({
    accountId,
    merchant,
    count,
    latest: new Date(Date.UTC(2026, 10, day)),
  });

  it('offers a merchant booked on another account, with the latest spelling there', () => {
    const out = findOtherAccountMerchants(
      [r('fam', 'BIEDRONKA', 2, 1), r('fam', 'Biedronka ', 2, 9)],
      'cur',
      names,
    );
    expect(out).toEqual([{ merchantKey: 'biedronka', merchant: 'Biedronka', accountId: 'fam', accountName: 'Family' }]);
  });

  it('needs three rows on the other account', () => {
    expect(findOtherAccountMerchants([r('fam', 'Lidl', 2)], 'cur', names)).toEqual([]);
    expect(findOtherAccountMerchants([r('fam', 'Lidl', 3)], 'cur', names)).toHaveLength(1);
  });

  it('survives one stray row on the current account, not a real split', () => {
    expect(findOtherAccountMerchants([r('fam', 'Lidl', 3), r('cur', 'Lidl', 1)], 'cur', names)).toHaveLength(1);
    expect(findOtherAccountMerchants([r('fam', 'Lidl', 5), r('cur', 'Lidl', 2)], 'cur', names)).toEqual([]);
  });

  it('needs the other account to hold most of the merchant across all accounts', () => {
    // fam 4 of 7 rows: a merchant the user spreads over accounts.
    expect(findOtherAccountMerchants([r('fam', 'Orlen', 4), r('biz', 'Orlen', 3)], 'cur', names)).toEqual([]);
  });

  it('gives no answer on a tie between two other accounts', () => {
    expect(findOtherAccountMerchants([r('fam', 'Orlen', 3), r('biz', 'Orlen', 3)], 'cur', names)).toEqual([]);
  });

  it('ignores accounts outside the eligible set and blank merchants', () => {
    expect(findOtherAccountMerchants([r('viewer', 'Lidl', 9), r('fam', '  ', 9)], 'cur', names)).toEqual([]);
  });

  it('orders by count, most booked first', () => {
    const out = findOtherAccountMerchants([r('fam', 'A', 3), r('biz', 'B', 8)], 'cur', names);
    expect(out.map((m) => m.merchantKey)).toEqual(['b', 'a']);
  });
});
