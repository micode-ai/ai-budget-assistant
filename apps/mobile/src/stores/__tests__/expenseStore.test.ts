import * as tripExpenseShareRepository from '../../db/tripExpenseShareRepository';

// Manual factory (not bare automock): automocking still `require()`s the real
// module to infer its shape, which would pull in `./client` -> expo-sqlite's
// native `openDatabaseSync` and crash outside a real app runtime.
jest.mock('../../db/tripExpenseShareRepository', () => ({
  insertShare: jest.fn().mockResolvedValue(undefined),
  bulkInsertShares: jest.fn().mockResolvedValue(undefined),
  getSharesForExpense: jest.fn().mockResolvedValue([]),
  deleteAllSharesForExpense: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../db/expenseRepository', () => ({
  insertExpense: jest.fn().mockResolvedValue(undefined),
  updateExpenseInDb: jest.fn().mockResolvedValue(undefined),
  softDeleteExpenseInDb: jest.fn().mockResolvedValue(undefined),
  saveReceiptImageLocally: jest.fn().mockResolvedValue(undefined),
  getReceiptImageFromDb: jest.fn().mockResolvedValue(null),
  deleteReceiptImageLocally: jest.fn().mockResolvedValue(undefined),
  bulkRenameMerchant: jest.fn().mockResolvedValue(undefined),
  bulkMergeMerchants: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../db/expenseItemRepository', () => ({
  loadItemsByExpenseId: jest.fn().mockResolvedValue([]),
  insertExpenseItems: jest.fn().mockResolvedValue(undefined),
  insertExpenseItem: jest.fn().mockResolvedValue(undefined),
  upsertExpenseItem: jest.fn().mockResolvedValue(undefined),
  updateExpenseItemInDb: jest.fn().mockResolvedValue(undefined),
  softDeleteExpenseItemInDb: jest.fn().mockResolvedValue(undefined),
  deduplicateItemsByExpenseId: jest.fn().mockResolvedValue(undefined),
  replaceItemsForExpense: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../db/tagRepository', () => ({ getRemovedTagIds: jest.fn().mockResolvedValue([]), getExpenseTagIndex: jest.fn().mockResolvedValue(new Map()), 
  insertExpenseTag: jest.fn().mockResolvedValue(undefined),
  getTagsForExpense: jest.fn().mockResolvedValue([]),
}));

jest.mock('../../db/projectRepository', () => ({
  addExpenseToProject: jest.fn().mockResolvedValue(undefined),
  removeExpenseFromProject: jest.fn().mockResolvedValue(undefined),
  getProjectIdForExpense: jest.fn().mockResolvedValue(null),
}));

jest.mock('../../services/api', () => ({
  api: {
    createExpense: jest.fn().mockResolvedValue({}),
    updateExpense: jest.fn().mockResolvedValue({}),
    deleteExpense: jest.fn().mockResolvedValue({}),
    bulkUpdateExpenses: jest.fn().mockResolvedValue({}),
    getExpenseItems: jest.fn().mockResolvedValue([]),
  },
}));

jest.mock('../../services/encryptionHelper', () => ({
  keyForWrite: jest.fn(async () => null),
  maybeEncrypt: jest.fn((_entityType: string, data: Record<string, unknown>) =>
    Promise.resolve({ payload: data }),
  ),
}));

jest.mock('../../utils/merchant', () => ({
  getDistinctMerchants: jest.fn(() => []),
  getMerchantCounts: jest.fn(() => []),
}));

jest.mock('../expenseSync', () => ({
  pullAndMergeExpenses: jest.fn().mockResolvedValue(undefined),
  syncPendingExpenses: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../accountStore', () => ({
  useAccountStore: {
    getState: () => ({ currentAccountId: 'acc-1', canEdit: () => true }),
  },
}));

// A healthy device: the category store has loaded, and every `cat-*` id these
// tests use resolves. The full shape matters — `getFilteredExpenses` reads
// `isInitialized` and `categories` too, so a mock exposing only
// `getCategoryById` would put the store in a state it can never really be in.
jest.mock('../categoryStore', () => ({
  useCategoryStore: {
    getState: () => ({
      isInitialized: true,
      categories: [{ id: 'cat-1', name: 'Category 1' }],
      getCategoryById: (id: string) => (id.startsWith('cat-') ? { id, name: id } : undefined),
    }),
  },
}));

jest.mock('../gamificationStore', () => ({
  useGamificationStore: {
    getState: () => ({ checkAchievements: () => {} }),
  },
}));

jest.mock('../../i18n', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));

// expenseStore registers a `useExpenseStore.subscribe` listener at module
// load that debounces a `require('@/services/widgetData')` call via
// `setTimeout` on every `expenses` change. Mock it so that deferred timer
// (which can fire after this test file's Jest environment tears down)
// doesn't throw `refreshWidgetData is not a function`.
jest.mock('../../services/widgetData', () => ({
  refreshWidgetData: jest.fn(),
}));

import { useExpenseStore, computeExpenseTotalsByCurrency, UNCATEGORIZED_CATEGORY_FILTER } from '../expenseStore';
import type { Expense } from '@budget/shared-types';
import { api } from '../../services/api';
import { loadItemsByExpenseId, replaceItemsForExpense } from '../../db/expenseItemRepository';

describe('expenseStore — trip shares', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useExpenseStore.setState({
      expenses: [],
      isLoading: false,
      error: null,
      expenseItems: {},
    } as any);
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('persists shares locally when addExpense is called with a splitType and shares', async () => {
    const bulkInsertSpy = jest
      .spyOn(tripExpenseShareRepository, 'bulkInsertShares')
      .mockResolvedValue(undefined);
    const deleteAllSpy = jest
      .spyOn(tripExpenseShareRepository, 'deleteAllSharesForExpense')
      .mockResolvedValue(undefined);

    await useExpenseStore.getState().addExpense({
      amount: 90,
      currencyCode: 'USD',
      date: '2026-08-01',
      source: 'manual',
      splitType: 'equal',
      shares: [
        { userId: 'alice', value: 0 },
        { userId: 'bob', value: 0 },
      ],
    } as any);

    expect(deleteAllSpy).toHaveBeenCalled();
    expect(bulkInsertSpy).toHaveBeenCalled();
    const insertedShares = bulkInsertSpy.mock.calls[0][0];
    expect(insertedShares).toHaveLength(2);
    expect(insertedShares[0]).toMatchObject({ userId: 'alice', shareType: 'equal' });
    expect(insertedShares[1]).toMatchObject({ userId: 'bob', shareType: 'equal' });
  });

  it('does not touch trip share repository when shares are absent (no-op for normal expenses)', async () => {
    const bulkInsertSpy = jest
      .spyOn(tripExpenseShareRepository, 'bulkInsertShares')
      .mockResolvedValue(undefined);
    const deleteAllSpy = jest
      .spyOn(tripExpenseShareRepository, 'deleteAllSharesForExpense')
      .mockResolvedValue(undefined);

    await useExpenseStore.getState().addExpense({
      amount: 50,
      currencyCode: 'USD',
      date: '2026-08-01',
      source: 'manual',
    } as any);

    expect(deleteAllSpy).not.toHaveBeenCalled();
    expect(bulkInsertSpy).not.toHaveBeenCalled();
  });

  it('persists shares locally when updateExpense is called with a splitType and shares', async () => {
    const bulkInsertSpy = jest
      .spyOn(tripExpenseShareRepository, 'bulkInsertShares')
      .mockResolvedValue(undefined);
    const deleteAllSpy = jest
      .spyOn(tripExpenseShareRepository, 'deleteAllSharesForExpense')
      .mockResolvedValue(undefined);

    useExpenseStore.setState({
      expenses: [
        {
          id: 'exp-1',
          localId: 'exp-1',
          accountId: 'acc-1',
          userId: 'user-1',
          amount: 90,
          currencyCode: 'USD',
          date: new Date('2026-08-01'),
          source: 'manual',
          isRecurring: false,
          isDebt: false,
          isDebtRepayment: false,
          createdAt: new Date('2026-08-01'),
          updatedAt: new Date('2026-08-01'),
          isDeleted: false,
          syncStatus: 'synced',
          syncVersion: 0,
        },
      ],
    } as any);

    useExpenseStore.getState().updateExpense('exp-1', {
      splitType: 'equal',
      shares: [
        { userId: 'alice', value: 0 },
        { userId: 'bob', value: 0 },
      ],
    } as any);

    // The trip-share writes are chained off async SQLite calls (deleteAllSharesForExpense
    // .then(bulkInsertShares)); flush the microtask queue so both resolve.
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(deleteAllSpy).toHaveBeenCalledWith('exp-1');
    expect(bulkInsertSpy).toHaveBeenCalled();
    const insertedShares = bulkInsertSpy.mock.calls[0][0];
    expect(insertedShares).toHaveLength(2);
    expect(insertedShares[0]).toMatchObject({ userId: 'alice', shareType: 'equal' });
    expect(insertedShares[1]).toMatchObject({ userId: 'bob', shareType: 'equal' });
  });
});

describe('computeExpenseTotalsByCurrency — split-receivable exclusion', () => {
  // Dated "now" so every row falls inside the function's this-month window —
  // computeExpenseTotalsByCurrency always aggregates the current calendar month.
  const now = new Date().toISOString();

  function expense(over: Record<string, unknown> = {}): Expense {
    return {
      id: 'e',
      localId: 'e',
      userId: 'u1',
      accountId: 'acc-1',
      amount: 0,
      currencyCode: 'PLN',
      date: new Date(now),
      isRecurring: false,
      source: 'manual',
      isDebt: false,
      isDebtRepayment: false,
      createdAt: new Date(now),
      updatedAt: new Date(now),
      isDeleted: false,
      syncStatus: 'synced',
      syncVersion: 0,
      ...over,
    } as Expense;
  }

  it('counts a 200 bill split three ways once, not 350', () => {
    const totals = computeExpenseTotalsByCurrency([
      expense({ id: 'receipt', amount: 200 }),
      expense({ id: 'd1', amount: 50, isDebt: true, isSplitReceivable: true }),
      expense({ id: 'd2', amount: 50, isDebt: true, isSplitReceivable: true }),
      expense({ id: 'd3', amount: 50, isDebt: true, isSplitReceivable: true }),
    ]);

    expect(totals.PLN).toBe(200);
  });

  it('still counts a standalone cash loan — that debt row is the real outflow', () => {
    // Only `isSplitReceivable` may be excluded. Filtering on `isDebt` would erase
    // the spending of every user who lends money without splitting a receipt.
    const totals = computeExpenseTotalsByCurrency([
      expense({ amount: 500, isDebt: true, debtContactName: 'Anna' }),
    ]);
    expect(totals.PLN).toBe(500);
  });

  it('treats an absent isSplitReceivable as false (nullable column on pre-existing rows)', () => {
    const totals = computeExpenseTotalsByCurrency([
      expense({ amount: 40, isSplitReceivable: undefined }),
    ]);
    expect(totals.PLN).toBe(40);
  });
});

describe('computeExpenseTotalsByCurrency — financial month (ABA-778)', () => {
  const row = (id: string, amount: number, date: Date) =>
    ({
      id, localId: id, userId: 'u1', accountId: 'acc-1', amount, currencyCode: 'PLN', date,
      isRecurring: false, source: 'manual', isDebt: false, isDebtRepayment: false,
      createdAt: date, updatedAt: date, isDeleted: false, syncStatus: 'synced', syncVersion: 0,
    }) as Expense;

  it('sums the anchored period, not the calendar month', () => {
    // Salary on the 10th; on 5 November the current period is 10 Oct – 9 Nov.
    const now = new Date(2026, 10, 5, 12);
    const totals = computeExpenseTotalsByCurrency(
      [
        row('in-oct', 10, new Date(2026, 9, 12, 9)),
        row('in-nov', 20, new Date(2026, 10, 3, 9)),
        row('before', 400, new Date(2026, 9, 9, 9)),
        // a server date-only row on the period's first day
        row('first-day', 5, new Date(Date.UTC(2026, 9, 10))),
      ],
      10,
      now,
    );
    expect(totals.PLN).toBe(35);
  });

  it('is the calendar month without an anchor', () => {
    const now = new Date(2026, 10, 5, 12);
    const totals = computeExpenseTotalsByCurrency(
      [row('oct', 10, new Date(2026, 9, 12, 9)), row('nov', 20, new Date(2026, 10, 3, 9))],
      null,
      now,
    );
    expect(totals.PLN).toBe(20);
  });
});

describe('expenseStore — addExpense carries the OCR canonicalName to the server', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useExpenseStore.setState({
      expenses: [],
      isLoading: false,
      error: null,
      expenseItems: {},
    } as any);
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  // addExpense awaits the local SQLite writes but fires the encrypt+createExpense
  // call as a detached promise chain ("Fire-and-forget server sync" in
  // expenseStore.ts) — flush the microtask queue so it has actually run by the
  // time we inspect the mock, same pattern as the updateExpense trip-share test
  // above.
  async function flushMicrotasks() {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  }

  it('includes canonicalName in the wire payload when the scanned item had one', async () => {
    await useExpenseStore.getState().addExpense({
      amount: 12.5,
      currencyCode: 'PLN',
      date: '2026-07-24',
      source: 'ocr',
      items: [
        { description: 'MLEKO ŁACIATE 1L', canonicalName: 'Mleko Łaciate 3,2% 1L', quantity: 1, unitPrice: 4.5, totalPrice: 4.5 },
      ],
    } as any);

    await flushMicrotasks();

    expect(api.createExpense).toHaveBeenCalled();
    const sentPayload = (api.createExpense as jest.Mock).mock.calls[0][0];
    expect(sentPayload.items).toHaveLength(1);
    expect(sentPayload.items[0]).toMatchObject({
      description: 'MLEKO ŁACIATE 1L',
      canonicalName: 'Mleko Łaciate 3,2% 1L',
    });
  });

  it('omits canonicalName cleanly when the item had none (manually-added item)', async () => {
    await useExpenseStore.getState().addExpense({
      amount: 9,
      currencyCode: 'PLN',
      date: '2026-07-24',
      source: 'manual',
      items: [
        { description: 'Hand-typed item', quantity: 1, unitPrice: 9, totalPrice: 9 },
      ],
    } as any);

    await flushMicrotasks();

    expect(api.createExpense).toHaveBeenCalled();
    const sentPayload = (api.createExpense as jest.Mock).mock.calls[0][0];
    expect(sentPayload.items).toHaveLength(1);
    expect(sentPayload.items[0].canonicalName).toBeUndefined();
    expect(sentPayload.items[0].description).toBe('Hand-typed item');
  });
});

describe('expenseStore — loadExpenseItems server-fetch mapper preserves canonicalName', () => {
  beforeEach(() => {
    // setState triggers the store's `expenses` subscribe listener, which
    // debounces a refreshWidgetData() call via a real setTimeout — fake timers
    // + the afterEach flush below keep that from firing after Jest tears down
    // the environment (same reasoning as the "trip shares" describe above).
    jest.useFakeTimers();
    useExpenseStore.setState({
      expenses: [],
      isLoading: false,
      error: null,
      expenseItems: {},
    } as any);
    jest.clearAllMocks();
    // Falls through to the server fetch only when there is nothing local yet.
    (loadItemsByExpenseId as jest.Mock).mockResolvedValue([]);
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('carries canonicalName from the API response into the returned items and the local cache', async () => {
    (api.getExpenseItems as jest.Mock).mockResolvedValue([
      {
        id: 'server-item-1',
        description: 'MLEKO ŁACIATE 1L',
        canonicalName: 'Mleko Łaciate 3,2% 1L',
        quantity: 1,
        unitPrice: 4.5,
        totalPrice: 4.5,
        sortOrder: 0,
        isDeleted: false,
        syncVersion: 0,
      },
    ]);

    const items = await useExpenseStore.getState().loadExpenseItems('exp-1');

    expect(items).toHaveLength(1);
    expect(items[0].canonicalName).toBe('Mleko Łaciate 3,2% 1L');

    // It must also be what gets persisted back into local SQLite, or the value
    // is lost again the next time this expense is opened offline. The write
    // goes through replaceItemsForExpense rather than a per-item upsert: the
    // server's rows carry different ids than the local ones, so they replace
    // them instead of landing beside them (see that function's docstring).
    expect(replaceItemsForExpense).toHaveBeenCalled();
    const [, persistedItems] = (replaceItemsForExpense as jest.Mock).mock.calls[0];
    expect(persistedItems[0].canonicalName).toBe('Mleko Łaciate 3,2% 1L');
  });

  it('leaves canonicalName undefined when the server item has none', async () => {
    (api.getExpenseItems as jest.Mock).mockResolvedValue([
      {
        id: 'server-item-2',
        description: 'Hand-typed item',
        quantity: 1,
        unitPrice: 9,
        totalPrice: 9,
        sortOrder: 0,
        isDeleted: false,
        syncVersion: 0,
      },
    ]);

    const items = await useExpenseStore.getState().loadExpenseItems('exp-1');

    expect(items).toHaveLength(1);
    expect(items[0].canonicalName).toBeUndefined();
  });
});

describe('expenseStore — bulkUpdateExpenses awaitServer option', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useExpenseStore.setState({
      expenses: [],
      isLoading: false,
      error: null,
      expenseItems: {},
    } as any);
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('stays fire-and-forget when the option is omitted — existing callers (useExpenseMultiSelect) must see no change', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (api.bulkUpdateExpenses as jest.Mock).mockRejectedValue(new Error('network down'));

    await expect(
      useExpenseStore.getState().bulkUpdateExpenses(['e1'], { categoryId: 'cat-1' }),
    ).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledWith('[expenseStore] bulkUpdate server error:', 'network down');
  });

  it('rejects when awaitServer is true and the server write fails, so a caller can catch it', async () => {
    (api.bulkUpdateExpenses as jest.Mock).mockRejectedValue(new Error('network down'));

    await expect(
      useExpenseStore.getState().bulkUpdateExpenses(['e1'], { categoryId: 'cat-1' }, { awaitServer: true }),
    ).rejects.toThrow('network down');
  });
});

describe('expenseStore — getFilteredExpenses "uncategorized" filter', () => {
  const catExpense = (id: string, categoryId: string | null): Expense =>
    ({
      id,
      amount: 10,
      categoryId,
      date: new Date('2026-09-15T12:00:00Z'),
      isDeleted: false,
      merchant: null,
      description: null,
      notes: null,
    }) as unknown as Expense;

  beforeEach(() => {
    useExpenseStore.setState({
      expenses: [
        catExpense('e1', 'cat-1'),
        catExpense('e2', null),
        catExpense('e3', ''),
      ],
      filters: {
        dateRange: 'all',
        categoryId: null,
        merchants: [],
        searchQuery: '',
      },
    } as any);
  });

  it('returns everything when no category filter is set', () => {
    expect(useExpenseStore.getState().getFilteredExpenses().map((e) => e.id)).toEqual(['e1', 'e2', 'e3']);
  });

  it('returns only expenses WITHOUT a category when the uncategorized sentinel is set', () => {
    useExpenseStore.setState({
      filters: { dateRange: 'all', categoryId: UNCATEGORIZED_CATEGORY_FILTER, merchants: [], searchQuery: '' },
    } as any);
    expect(useExpenseStore.getState().getFilteredExpenses().map((e) => e.id)).toEqual(['e2', 'e3']);
  });

  it('still filters by a real category id normally', () => {
    useExpenseStore.setState({
      filters: { dateRange: 'all', categoryId: 'cat-1', merchants: [], searchQuery: '' },
    } as any);
    expect(useExpenseStore.getState().getFilteredExpenses().map((e) => e.id)).toEqual(['e1']);
  });
});


describe('expenseStore — getFilteredExpenses "recurringOnly" filter (ABA-946)', () => {
  const rec = (id: string, isRecurring?: boolean): Expense =>
    ({
      id,
      amount: 10,
      categoryId: null,
      date: new Date('2026-09-15T12:00:00Z'),
      isDeleted: false,
      isRecurring,
      merchant: null,
      description: null,
      notes: null,
    }) as unknown as Expense;
  const base = { dateRange: 'all', categoryId: null, merchants: [], searchQuery: '' };
  const ids = () => useExpenseStore.getState().getFilteredExpenses().map((e) => e.id);

  beforeEach(() => {
    useExpenseStore.setState({
      expenses: [rec('a', true), rec('b', false), rec('c')],
      filters: base,
    } as any);
  });

  it('keeps every row when the flag is off', () => {
    expect(ids()).toEqual(['a', 'b', 'c']);
  });

  it('keeps only recurring rows when the flag is on', () => {
    useExpenseStore.setState({ filters: { ...base, recurringOnly: true } } as any);
    expect(ids()).toEqual(['a']);
  });
});

describe('expenseStore — getFilteredExpenses payment filter and Analytics day window', () => {
  const row = (id: string, day: number, extra: Partial<Expense> = {}): Expense =>
    ({
      id,
      amount: 10,
      categoryId: null,
      date: new Date(2026, 8, day, 12),
      isDeleted: false,
      merchant: null,
      description: null,
      notes: null,
      ...extra,
    }) as unknown as Expense;
  const base = { dateRange: 'all', categoryId: null, merchants: [], searchQuery: '' };
  const ids = (opts?: { ignorePayment?: boolean }) =>
    useExpenseStore.getState().getFilteredExpenses(opts).map((e) => e.id).sort();

  beforeEach(() => {
    useExpenseStore.setState({
      expenses: [
        row('cash', 10, { paymentMethod: 'cash' }),
        row('untagged', 11),
        row('planned', 12, { paymentMethod: 'cash', isPlanned: true }),
        row('late', 30, { paymentMethod: 'cash' }),
      ],
      filters: base,
    } as any);
  });

  it('keeps only paid rows of the method, and can be skipped for the untagged count', () => {
    useExpenseStore.getState().setFilters({ payment: 'cash' });
    expect(ids()).toEqual(['cash', 'late']);
    expect(ids({ ignorePayment: true })).toEqual(['cash', 'late', 'planned', 'untagged']);
  });

  it('limits to the day window, inclusive, until a period is chosen', () => {
    useExpenseStore.getState().setFilters({ dateRange: 'all', dayRange: { from: '2026-09-10', to: '2026-09-11' } });
    expect(ids()).toEqual(['cash', 'untagged']);
    useExpenseStore.getState().setFilters({ dateRange: 'all' });
    expect(useExpenseStore.getState().filters.dayRange).toBeUndefined();
  });
});
