import type { Category, ContextHintsResponse, SimilarCategoryPair } from '@budget/shared-types';
import {
  completeSimilarCategoriesMerge,
  liveSimilarPairs,
  similarCategoriesHints,
  similarCategoriesHintText,
  similarPairAnchor,
  similarPairSubject,
  similarPairsFor,
} from '../similarCategoriesHint';

const cat = (id: string, over: Partial<Category> = {}): Category =>
  ({
    id,
    name: id,
    type: 'expense',
    isSystem: false,
    isDeleted: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    syncVersion: 0,
    ...over,
  }) as Category;

const pair = (sourceId: string, targetId: string, over: Partial<SimilarCategoryPair> = {}): SimilarCategoryPair => ({
  sourceId,
  targetId,
  reason: 'sharedMerchants',
  sharedMerchants: ['Lidl', 'Biedronka'],
  ...over,
});

const live = [cat('food'), cat('groceries'), cat('cafe'), cat('salary', { type: 'income' })];

describe('similarCategoriesHints', () => {
  it('drops a pair whose category is no longer live', () => {
    const pairs = [
      pair('groceries', 'food'),
      // merged away after the response: gone from the store
      pair('vanished', 'food'),
      // deleted after the response
      pair('cafe', 'food'),
    ];
    const withDeleted = [cat('food'), cat('groceries'), cat('cafe', { isDeleted: true })];
    const hints = similarCategoriesHints(pairs, withDeleted);
    expect(hints.map((h) => h.subject)).toEqual([similarPairSubject('groceries', 'food')]);
    // a pair whose two ends no longer share a type is not offered either
    expect(similarCategoriesHints([pair('salary', 'food')], live)).toEqual([]);
  });

  it('subject is order-independent', () => {
    expect(similarPairSubject('food', 'groceries')).toBe(similarPairSubject('groceries', 'food'));
    const [a] = similarCategoriesHints([pair('groceries', 'food')], live);
    const [b] = similarCategoriesHints([pair('food', 'groceries')], live);
    expect(a.subject).toBe(b.subject);
    expect(a.subject).toBe('food|groceries');
  });

  it('is a write hint in the requested slot', () => {
    const [h] = similarCategoriesHints([pair('groceries', 'food')], live, 'categoryBreakdown');
    expect(h).toEqual({ id: 'similarCategories', slot: 'categoryBreakdown', subject: 'food|groceries', write: true });
    expect(similarCategoriesHints([pair('groceries', 'food')], live)[0].slot).toBe('categoriesList');
  });

  it('resolves a server id through the local clientId', () => {
    const local = [cat('local-1', { clientId: 'server-1' }), cat('food')];
    const [p] = liveSimilarPairs([pair('server-1', 'food')], local);
    expect(p.source.id).toBe('local-1');
    expect(p.target.id).toBe('food');
  });
});

describe('similarPairsFor', () => {
  const data: ContextHintsResponse = { accountId: 'acc-a', similarCategories: [pair('groceries', 'food')], otherAccountsActive: false,
    recurringCandidates: [], unusedCategories: [], mirrorPairs: [],
    currentAccountHasTransactions: false, otherAccountsHaveTransactions: false, otherAccountMerchants: [],
  };
  it('answers only for the current account', () => {
    expect(similarPairsFor(data, 'acc-a')).toHaveLength(1);
    expect(similarPairsFor(data, 'acc-b')).toEqual([]);
    expect(similarPairsFor(null, 'acc-a')).toEqual([]);
    expect(similarPairsFor(data, null)).toEqual([]);
  });
});

describe('similarPairAnchor', () => {
  const [p] = liveSimilarPairs([pair('groceries', 'food')], live);
  it('is the later of the two rows when both are on screen', () => {
    expect(similarPairAnchor(p, ['food', 'cafe', 'groceries'])).toBe('groceries');
    expect(similarPairAnchor(p, ['groceries', 'food', 'cafe'])).toBe('food');
  });
  it('is null when either category is not on screen', () => {
    expect(similarPairAnchor(p, ['food', 'cafe'])).toBeNull();
    expect(similarPairAnchor(p, [null, 'groceries'])).toBeNull();
  });
});

describe('similarCategoriesHintText', () => {
  const t = (key: string, opts?: Record<string, unknown>) => `${key}:${JSON.stringify(opts ?? {})}`;
  const label = (c: Category) => c.name.toUpperCase();

  it('names both categories and up to two merchants', () => {
    const [p] = liveSimilarPairs([pair('groceries', 'food', { sharedMerchants: ['Lidl', 'Biedronka', 'Aldi'] })], live);
    const text = similarCategoriesHintText(p, t, label);
    expect(text).toContain('contextHints.similarCategories');
    expect(text).toContain('"a":"GROCERIES"');
    expect(text).toContain('"b":"FOOD"');
    expect(text).toContain('contextHints.merchantPair');
    expect(text).not.toContain('Aldi');
  });

  it('uses the same-name sentence when there are no merchants', () => {
    const [p] = liveSimilarPairs([pair('groceries', 'food', { reason: 'sameName', sharedMerchants: [] })], live);
    expect(similarCategoriesHintText(p, t, label)).toMatch(/^contextHints\.sameName/);
  });
});

describe('completeSimilarCategoriesMerge', () => {
  it('dismisses the subject and asks for the hints again', () => {
    const dismiss = jest.fn();
    const invalidate = jest.fn();
    completeSimilarCategoriesMerge('food|groceries', { dismiss, invalidate });
    expect(dismiss).toHaveBeenCalledWith('similarCategories', 'food|groceries');
    expect(invalidate).toHaveBeenCalledTimes(1);
  });
});
