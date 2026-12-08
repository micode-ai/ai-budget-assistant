import type { Category, ContextHintsResponse, Expense, Income, UnusedCategory } from '@budget/shared-types';
import { transactionsReadyFor } from '../transactionsReady';
import {
  completeUnusedCategoryMerge,
  liveUnusedCategories,
  recentCategoryUse,
  sinceMonthName,
  unusedCategoryHints,
  unusedCategoryText,
  type LiveUnusedCategory,
} from '../unusedCategoryHint';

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

const answer = (over: Partial<ContextHintsResponse> = {}): ContextHintsResponse => ({
  accountId: 'A',
  similarCategories: [],
  otherAccountsActive: false,
  recurringCandidates: [],
  unusedCategories: [],
  mirrorPairs: [],
  currentAccountHasTransactions: true,
  otherAccountsHaveTransactions: false,
  otherAccountMerchants: [],
  ...over,
});

const unused = (categoryId: string, over: Partial<UnusedCategory> = {}): UnusedCategory => ({
  categoryId,
  type: 'expense',
  lastUsedAt: null,
  ...over,
});

const t = (key: string, opts?: Record<string, unknown>) =>
  opts && opts.month ? `${key.replace('contextHints.', '')}:${String(opts.month)}` : key.replace('contextHints.', '');

const u = (lastUsedAt: string | null, type: 'expense' | 'income' = 'expense'): LiveUnusedCategory => ({
  category: cat('c1', { type }),
  lastUsedAt,
});

describe('liveUnusedCategories', () => {
  it('drops a category the store shows used within six months', () => {
    expect(
      liveUnusedCategories(
        answer({ unusedCategories: [{ categoryId: 'c1', type: 'income', lastUsedAt: null }] }),
        'A',
        [cat('c1', { type: 'income' })],
        new Set(['c1']),
      ),
    ).toEqual([]);
  }); // Review Focus 3

  it('keeps a live unused category, resolving a device row by clientId', () => {
    const local = cat('local-1', { clientId: 'srv-1' });
    expect(
      liveUnusedCategories(answer({ unusedCategories: [unused('srv-1', { lastUsedAt: '2026-01-02' })] }), 'A', [local], new Set()),
    ).toEqual([{ category: local, lastUsedAt: '2026-01-02' }]);
    // recent use recorded under the local id still drops it
    expect(
      liveUnusedCategories(answer({ unusedCategories: [unused('srv-1')] }), 'A', [local], new Set(['local-1'])),
    ).toEqual([]);
  });

  it('only from the answer stamped for this account', () => {
    const data = answer({ unusedCategories: [unused('c1')] });
    expect(liveUnusedCategories(data, 'B', [cat('c1')], new Set())).toEqual([]);
    expect(liveUnusedCategories(data, null, [cat('c1')], new Set())).toEqual([]);
    expect(liveUnusedCategories(null, 'A', [cat('c1')], new Set())).toEqual([]);
  });

  it('a missing field, a deleted or merged-away category, or a type mismatch is no hint', () => {
    const legacy = answer();
    delete (legacy as Partial<ContextHintsResponse>).unusedCategories;
    expect(liveUnusedCategories(legacy, 'A', [cat('c1')], new Set())).toEqual([]);
    const data = answer({ unusedCategories: [unused('c1'), unused('gone'), unused('c2', { type: 'income' })] });
    expect(liveUnusedCategories(data, 'A', [cat('c1', { isDeleted: true }), cat('c2')], new Set())).toEqual([]);
  });

  it('is a write hint in the categoryRow slot, subject = category id', () => {
    const [h] = unusedCategoryHints([u(null)]);
    expect(h).toEqual({ id: 'unusedCategory', slot: 'categoryRow', subject: 'c1', write: true });
  });
});

describe('recentCategoryUse', () => {
  const now = new Date(2026, 11, 5);
  it('collects categories of expenses, incomes and splits dated within 182 days', () => {
    const expenses = [
      { categoryId: 'recent', date: new Date(2026, 9, 1) },
      { categoryId: 'old', date: new Date(2026, 0, 1) },
      { categoryId: 'withSplit', date: '2026-11-30', splits: [{ categoryId: 'splitCat' }] },
      { categoryId: 'withCatSplit', date: '2026-11-30', categorySplits: [{ categoryId: 'catSplit' }] },
      { categoryId: 'deleted', date: new Date(2026, 10, 1), isDeleted: true },
    ] as unknown as Expense[];
    const incomes = [{ categoryId: 'salary', date: '2026-07-01' }] as unknown as Income[];
    const used = recentCategoryUse(expenses, incomes, now);
    expect([...used].sort()).toEqual(['catSplit', 'recent', 'salary', 'splitCat', 'withCatSplit', 'withSplit']);
  });
});

describe('unusedCategoryText', () => {
  it('names the month only within a year, otherwise the long variant', () => {
    expect(unusedCategoryText(u('2026-05-10'), new Date('2026-12-05'), t, () => 'May')).toBe('unusedCategoryExpense:May');
    expect(unusedCategoryText(u('2025-05-10'), new Date('2026-12-05'), t, () => 'May')).toBe('unusedCategoryLong');
    expect(unusedCategoryText(u(null), new Date('2026-12-05'), t, () => 'May')).toBe('unusedCategoryLong');
  });

  it('an income category gets the income sentence, and the month is the last-use month', () => {
    let asked: Date | null = null;
    const text = unusedCategoryText(u('2026-03-31', 'income'), new Date(2026, 11, 5), t, (d) => {
      asked = d;
      return 'March';
    });
    expect(text).toBe('unusedCategoryIncome:March');
    expect(asked!.getFullYear()).toBe(2026);
    expect(asked!.getMonth()).toBe(2);
  });
});

describe('transactionsReadyFor', () => {
  const base = { accountId: 'A', hydratedAccountId: null, expensePullAccountId: null, incomePullAccountId: null };
  it('web: not ready until BOTH stores pulled for this account', () => {
    expect(transactionsReadyFor({ web: true, ...base })).toBe(false);
    expect(transactionsReadyFor({ web: true, ...base, expensePullAccountId: 'A' })).toBe(false);
    expect(transactionsReadyFor({ web: true, ...base, incomePullAccountId: 'A' })).toBe(false);
    expect(transactionsReadyFor({ web: true, ...base, expensePullAccountId: 'A', incomePullAccountId: 'A' })).toBe(true);
  });
  it('ready for another account is not ready', () => {
    expect(transactionsReadyFor({ web: true, ...base, expensePullAccountId: 'B', incomePullAccountId: 'B' })).toBe(false);
    expect(transactionsReadyFor({ web: false, ...base, hydratedAccountId: 'B' })).toBe(false);
    expect(transactionsReadyFor({ web: true, ...base, accountId: null, expensePullAccountId: 'A', incomePullAccountId: 'A' })).toBe(false);
  });
  it('native: a hydrate cycle finished for this account', () => {
    expect(transactionsReadyFor({ web: false, ...base })).toBe(false);
    expect(transactionsReadyFor({ web: false, ...base, hydratedAccountId: 'A' })).toBe(true);
  });
});

describe('unusedCategoryText month edge cases', () => {
  it('the current calendar month (a year ago) is the long sentence, not "since December" in December', () => {
    expect(unusedCategoryText(u('2025-12-20'), new Date(2026, 11, 5), t, () => 'December')).toBe('unusedCategoryLong');
    expect(unusedCategoryText(u('2026-11-20'), new Date(2026, 11, 5), t, () => 'November')).toBe('unusedCategoryExpense:November');
  });
  it('no month name in the language → the long sentence, never an English month', () => {
    expect(unusedCategoryText(u('2026-05-10'), new Date(2026, 11, 5), t, () => null)).toBe('unusedCategoryLong');
  });
  it('sinceMonthName returns null when Intl cannot format', () => {
    expect(sinceMonthName(new Date(2026, 4, 1), 'not a locale!!')).toBeNull();
    expect(sinceMonthName(new Date(2026, 4, 1), 'en-US')).toBe('May');
  });
});

describe('completeUnusedCategoryMerge', () => {
  it('dismisses the subject and asks for the hints again', () => {
    const dismiss = jest.fn();
    const invalidate = jest.fn();
    completeUnusedCategoryMerge('c1', { dismiss, invalidate });
    expect(dismiss).toHaveBeenCalledWith('unusedCategory', 'c1');
    expect(invalidate).toHaveBeenCalled();
  });
});
