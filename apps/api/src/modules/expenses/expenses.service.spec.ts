import { privacyStorage } from '../../common/privacy/privacy-context';
import { ExpensesService } from './expenses.service';

/**
 * Default stub for the DI-injected ReceiptSplitService (Fix 3 — receipt-split
 * review: real DI, not a standalone-function import). Most tests in this file
 * never call remove(), so expireForExpense is never invoked; the dedicated
 * "remove — receipt-split cleanup" describe block below builds its own mock and
 * asserts on it directly.
 */
function makeReceiptSplitServiceStub(): any {
  return { expireForExpense: jest.fn().mockResolvedValue(undefined) };
}

/**
 * Default stub for the DI-injected ExpenseCreatedHooksService (see
 * docs/tech-debt/expenses-service-regrowth-after-split.md — the post-create
 * fire-and-forget hook chain, and its own tests, now live in
 * expense-created-hooks.service.spec.ts). Most tests in this file only care
 * that create() hands off the right (accountId, userId, expense, learnableItems)
 * tuple — the dedicated describe blocks below assert on that call directly.
 */
function makeCreatedHooksStub(): any {
  return { onExpenseCreated: jest.fn().mockResolvedValue(undefined) };
}

// ---------------------------------------------------------------------------
// create() — trip expense shares (paidByUserId + resolveShares wiring)
// ---------------------------------------------------------------------------

/**
 * Mocks the create() $transaction end-to-end. expense.findUnique is called
 * twice inside create(): once for the existing-by-clientId lookup (must
 * resolve null so isNew=true), and once for the final `full` refetch — the
 * second mock captures whatever paidByUserId/amount/currencyCode the upsert
 * was given so the assertions below observe the real values the service
 * computed, not fixtures.
 */
function makeTripShareCreateService() {
  let paidByUserId: string | undefined;
  let amount = 0;
  let currencyCode = 'USD';

  const upsertMock = jest.fn().mockImplementation(async (args: any) => {
    paidByUserId = args.create.paidByUserId;
    amount = args.create.amount;
    currencyCode = args.create.currencyCode;
    return { id: 'e-new' };
  });

  const findUniqueMock = jest
    .fn()
    .mockImplementationOnce(async () => null) // existing-by-clientId check -> not found (isNew)
    .mockImplementationOnce(async () => ({
      id: 'e-new',
      accountId: 'trip-acc-1',
      amount,
      currencyCode,
      paidByUserId,
      category: null,
      items: [],
      expenseTags: [],
      categorySplits: [],
      projectExpenses: [],
      user: { name: 'Alice' },
    }));

  const shareDeleteMany = jest.fn().mockResolvedValue({});
  const shareCreateMany = jest.fn().mockResolvedValue({});

  const tx = {
    expense: { findUnique: findUniqueMock, upsert: upsertMock },
    expenseItem: { createMany: jest.fn().mockResolvedValue({}) },
    tag: { findMany: jest.fn().mockResolvedValue([]) },
    expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
    project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
    projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
    expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
    tripExpenseShare: { deleteMany: shareDeleteMany, createMany: shareCreateMany },
  };

  const prisma: any = {
    $transaction: jest.fn(async (cb: any) => cb(tx)),
  };
  const cacheService: any = {
    incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  };
  const gamificationService: any = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
  const anomalyService: any = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
  const merchantRulesService: any = { upsertRule: jest.fn().mockResolvedValue(undefined) };
  const service = new ExpensesService(
    prisma,
    gamificationService,
    cacheService,
    anomalyService,
    merchantRulesService,
    makeReceiptSplitServiceStub(),
    makeCreatedHooksStub(),
  );
  return { service, tx, shareCreateMany, shareDeleteMany, upsertMock };
}

describe('create — trip expense shares', () => {
  it('defaults paidByUserId to the creator and persists resolved shares', async () => {
    const { service, shareCreateMany, shareDeleteMany } = makeTripShareCreateService();

    const { expense } = await service.create('trip-acc-1', 'alice', {
      localId: 'client-1',
      amount: 90,
      currencyCode: 'USD',
      date: '2026-08-01',
      source: 'manual',
      splitType: 'equal',
      shares: [{ userId: 'alice', value: 0 }, { userId: 'bob', value: 0 }, { userId: 'carol', value: 0 }],
    });

    expect(expense.paidByUserId).toBe('alice');
    expect(shareDeleteMany).toHaveBeenCalledWith({ where: { expenseId: 'e-new' } });
    expect(shareCreateMany).toHaveBeenCalledTimes(1);
    const created = shareCreateMany.mock.calls[0][0].data;
    expect(created).toHaveLength(3);
    expect(created.find((s: any) => s.userId === 'carol')?.shareAmount).toBe(30);
    expect(created.every((s: any) => s.shareType === 'equal')).toBe(true);
  });

  it('uses an explicit paidByUserId when provided', async () => {
    const { service } = makeTripShareCreateService();

    const { expense } = await service.create('trip-acc-1', 'alice', {
      localId: 'client-2',
      amount: 40,
      currencyCode: 'USD',
      date: '2026-08-01',
      source: 'manual',
      paidByUserId: 'bob',
      splitType: 'exact',
      shares: [{ userId: 'bob', value: 40 }],
    });
    expect(expense.paidByUserId).toBe('bob');
  });

  it('does not touch tripExpenseShare when no shares are provided (non-trip expense, no-op)', async () => {
    const { service, shareCreateMany, shareDeleteMany } = makeTripShareCreateService();

    const { expense } = await service.create('acc-1', 'alice', {
      localId: 'client-3',
      amount: 10,
      currencyCode: 'USD',
      date: '2026-08-01',
      source: 'manual',
    });

    // Still defaults paidByUserId to the creator (harmless new column, never read elsewhere).
    expect(expense.paidByUserId).toBe('alice');
    expect(shareCreateMany).not.toHaveBeenCalled();
    expect(shareDeleteMany).not.toHaveBeenCalled();
  });

  it('preserves an edited paidByUserId on the upsert update: branch (offline retry of the same localId)', async () => {
    // Simulates the offline-first retry path: the client pushes the same `localId`
    // twice (e.g. the first push succeeded server-side but the client never got the
    // ack and retries). The second `create()` call hits Prisma's upsert `update:`
    // branch, not `create:` — this is where paidByUserId used to be silently dropped.
    const upsertMock = jest.fn().mockResolvedValue({ id: 'e-retry' });

    const existingRow = {
      id: 'e-retry',
      accountId: 'acc-1',
      amount: 10,
      currencyCode: 'USD',
      category: null,
      items: [],
      expenseTags: [],
      categorySplits: [],
      projectExpenses: [],
      user: { name: 'Alice' },
    };

    // findUnique is called twice per create(): (1) existing-by-clientId check,
    // (2) post-upsert full refetch. First create() has no existing row; the second
    // create() (the retry) finds it, then both refetch the "full" row.
    const findUniqueMock = jest
      .fn()
      .mockImplementationOnce(async () => null) // call 1: existing check (first create) -> isNew
      .mockImplementationOnce(async () => ({ ...existingRow, paidByUserId: 'alice' })) // call 2: full refetch
      .mockImplementationOnce(async () => ({ id: 'e-retry' })) // call 3: existing check (retry) -> found
      .mockImplementationOnce(async () => ({ ...existingRow, paidByUserId: 'bob' })); // call 4: full refetch

    const tx = {
      expense: { findUnique: findUniqueMock, upsert: upsertMock },
      expenseItem: { createMany: jest.fn().mockResolvedValue({}) },
      tag: { findMany: jest.fn().mockResolvedValue([]) },
      expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
      project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
      projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
      expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
      tripExpenseShare: { deleteMany: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({}) },
    };

    const prisma: any = { $transaction: jest.fn(async (cb: any) => cb(tx)) };
    const cacheService: any = {
      incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    const gamificationService: any = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
    const anomalyService: any = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
    const merchantRulesService: any = { upsertRule: jest.fn().mockResolvedValue(undefined) };
    const service = new ExpensesService(
      prisma,
      gamificationService,
      cacheService,
      anomalyService,
      merchantRulesService,
      makeReceiptSplitServiceStub(),
      makeCreatedHooksStub(),
    );

    const dto = {
      localId: 'client-retry-1',
      amount: 10,
      currencyCode: 'USD',
      date: '2026-08-01',
      source: 'manual',
    };

    // First push: creates the expense.
    await service.create('acc-1', 'alice', dto as any);

    // Retry push of the SAME localId, now with an edited paidByUserId — this is the
    // upsert's update: branch.
    const { expense } = await service.create('acc-1', 'alice', { ...dto, paidByUserId: 'bob' } as any);

    expect(upsertMock).toHaveBeenCalledTimes(2);
    const secondUpsertArgs = upsertMock.mock.calls[1][0];
    expect(secondUpsertArgs.update.paidByUserId).toBe('bob');
    expect(expense.paidByUserId).toBe('bob');
  });
});

// ---------------------------------------------------------------------------
// create() — hand-off to ExpenseCreatedHooksService
//
// The hook chain's own behavior (anomaly check, family-feed, community-prices,
// shield tracking, product-rule learning, and their error-swallowing) is
// tested in expense-created-hooks.service.spec.ts. What belongs here is
// narrower: does create() correctly resolve the expense and the learnableItems
// list, and hand them to the hooks service exactly once, only for genuinely
// new expenses, without ever letting a rejection from that call escape?
// ---------------------------------------------------------------------------

function makeCreateHooksHandoffService() {
  const findUniqueMock = jest
    .fn()
    .mockImplementationOnce(async () => null) // existing-by-clientId check -> not found (isNew)
    .mockImplementationOnce(async () => ({
      id: 'e-new-1',
      accountId: 'a1',
      amount: 15,
      currencyCode: 'PLN',
      category: null,
      merchant: null,
      source: 'manual',
      items: [],
      expenseTags: [],
      categorySplits: [],
      projectExpenses: [],
      user: { name: 'Alice' },
    }));

  const tx = {
    expense: {
      findUnique: findUniqueMock,
      upsert: jest.fn().mockResolvedValue({ id: 'e-new-1' }),
    },
    expenseItem: { createMany: jest.fn().mockResolvedValue({}) },
    tag: { findMany: jest.fn().mockResolvedValue([]) },
    expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
    project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
    projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
    expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
  };

  const prisma: any = {
    $transaction: jest.fn(async (cb: any) => cb(tx)),
  };
  const cacheService: any = {
    incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  };
  const gamificationService: any = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
  const anomalyService: any = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
  const merchantRulesService: any = { upsertRule: jest.fn().mockResolvedValue(undefined) };
  const createdHooks = makeCreatedHooksStub();

  const service = new ExpensesService(
    prisma,
    gamificationService,
    cacheService,
    anomalyService,
    merchantRulesService,
    makeReceiptSplitServiceStub(),
    createdHooks,
  );
  return { service, createdHooks, findUniqueMock, tx };
}

describe('create() hands off to ExpenseCreatedHooksService', () => {
  it('calls onExpenseCreated with the resolved expense and an empty learnableItems list for a new, item-less expense', async () => {
    const { service, createdHooks } = makeCreateHooksHandoffService();

    const { expense, isNew } = await service.create('a1', 'u1', {
      localId: 'client-hooks-1',
      amount: 15,
      currencyCode: 'PLN',
      date: '2026-06-15',
      source: 'manual',
    } as any);

    expect(isNew).toBe(true);
    // fire-and-forget — allow the microtask to run
    await new Promise((r) => setImmediate(r));

    expect(createdHooks.onExpenseCreated).toHaveBeenCalledTimes(1);
    expect(createdHooks.onExpenseCreated).toHaveBeenCalledWith(
      'a1',
      'u1',
      expect.objectContaining({ id: expense.id }),
      [],
      { mergeWithExpenseId: undefined },
    );
  });

  it('does not call onExpenseCreated when the create resolves to an existing (non-new) expense', async () => {
    // create() only fires the hook chain when `result.isNew && result.expense` —
    // an update via the upsert's update: branch must not re-fire it.
    const upsertMock = jest.fn().mockResolvedValue({ id: 'e-existing' });
    const existingRow = {
      id: 'e-existing',
      accountId: 'a1',
      amount: 10,
      currencyCode: 'USD',
      category: null,
      items: [],
      expenseTags: [],
      categorySplits: [],
      projectExpenses: [],
      user: { name: 'Alice' },
    };
    const findUniqueMock = jest
      .fn()
      .mockImplementationOnce(async () => ({ id: 'e-existing' })) // existing-by-clientId check -> found (not new)
      .mockImplementationOnce(async () => existingRow); // full refetch

    const tx = {
      expense: { findUnique: findUniqueMock, upsert: upsertMock },
      expenseItem: { createMany: jest.fn().mockResolvedValue({}) },
      tag: { findMany: jest.fn().mockResolvedValue([]) },
      expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
      project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
      projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
      expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
    };
    const prisma: any = { $transaction: jest.fn(async (cb: any) => cb(tx)) };
    const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined), del: jest.fn().mockResolvedValue(undefined) };
    const gamificationService: any = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
    const anomalyService: any = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
    const merchantRulesService: any = { upsertRule: jest.fn().mockResolvedValue(undefined) };
    const createdHooks = makeCreatedHooksStub();
    const service = new ExpensesService(
      prisma,
      gamificationService,
      cacheService,
      anomalyService,
      merchantRulesService,
      makeReceiptSplitServiceStub(),
      createdHooks,
    );

    const { isNew } = await service.create('a1', 'u1', {
      localId: 'client-existing-1',
      amount: 10,
      currencyCode: 'USD',
      date: '2026-08-01',
      source: 'manual',
    } as any);

    expect(isNew).toBe(false);
    await new Promise((r) => setImmediate(r));
    expect(createdHooks.onExpenseCreated).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// create() — categorized receipt items (persist categoryId + compute learnableItems)
// ---------------------------------------------------------------------------

/**
 * Mirrors makeCreateHooksHandoffService's end-to-end create() shape, plus a
 * top-level `category` mock. resolveCategoryId (used both for the top-level
 * dto.categoryId and each item's categoryId) always queries `this.prisma` —
 * the OUTER, non-transactional client — even when invoked from inside the
 * $transaction callback (see expense-category-resolver.util.ts), so the mock
 * for it lives on `prisma.category`, not `tx.category`.
 *
 * The item's raw categoryId ('Alcohol', a name-style client value) is
 * deliberately different from what the mocked lookup resolves it to ('c-alc'),
 * so a test asserting the write got 'c-alc' actually proves resolution ran
 * rather than merely echoing whatever was passed in.
 */
function makeCategorizedItemsCreateService(opts: { existing?: boolean; storedItemCount?: number } = {}) {
  const createManyMock = jest.fn().mockResolvedValue({});
  const itemCountMock = jest.fn().mockResolvedValue(opts.storedItemCount ?? 0);

  const findUniqueMock = jest
    .fn()
    // existing-by-clientId check -> isNew unless `existing`
    .mockImplementationOnce(async () => (opts.existing ? { id: 'e-items-1', clientId: 'client-items-1' } : null))
    .mockImplementationOnce(async () => ({
      id: 'e-items-1',
      accountId: 'a1',
      amount: 8,
      currencyCode: 'PLN',
      category: null,
      merchant: null,
      source: 'manual',
      items: [],
      expenseTags: [],
      categorySplits: [],
      projectExpenses: [],
      user: { name: 'Alice' },
    }));

  const tx = {
    expense: {
      findUnique: findUniqueMock,
      upsert: jest.fn().mockResolvedValue({ id: 'e-items-1' }),
    },
    expenseItem: { createMany: createManyMock, count: itemCountMock },
    tag: { findMany: jest.fn().mockResolvedValue([]) },
    expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
    project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
    projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
    expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
  };

  const prisma: any = {
    category: {
      findFirst: jest.fn().mockResolvedValue({ id: 'c-alc' }),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
      // resolveCategoryId auto-creates when a name-style id matches nothing.
      // Returning a name-derived id lets a test tell two resolutions apart.
      create: jest
        .fn()
        .mockImplementation(({ data }: any) => Promise.resolve({ id: `c-${String(data.name).toLowerCase()}` })),
    },
    // Alias onto the SAME mock the service actually writes through (`tx.expense`,
    // reached only inside the `$transaction` callback below) — a test asserting
    // on `prisma.expense.upsert` must observe the real call, not an empty stub.
    expense: tx.expense,
    $transaction: jest.fn(async (cb: any) => cb(tx)),
  };
  const cacheService: any = {
    incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  };
  const gamificationService: any = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
  const anomalyService: any = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
  const merchantRulesService: any = { upsertRule: jest.fn().mockResolvedValue(undefined) };
  const createdHooks = makeCreatedHooksStub();

  const service = new ExpensesService(
    prisma,
    gamificationService,
    cacheService,
    anomalyService,
    merchantRulesService,
    makeReceiptSplitServiceStub(),
    createdHooks,
  );

  return { service, prisma, createManyMock, createdHooks, itemCountMock };
}

describe('create with categorized receipt items', () => {
  const baseDto = {
    localId: 'client-items-1',
    amount: 8,
    currencyCode: 'PLN',
    date: '2026-08-01',
    source: 'manual',
    items: [
      { description: 'Piwo', canonicalName: 'Piwo Żywiec', totalPrice: 8, categoryId: 'Alcohol' },
    ],
  };

  it('persists each item categoryId', async () => {
    const { service, prisma, createManyMock } = makeCategorizedItemsCreateService();

    await service.create('a1', 'u1', baseDto as any);

    // The raw client-supplied categoryId ('Alcohol') must be resolved through
    // the account-scoped category lookup before it reaches the write.
    expect(prisma.category.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ accountId: 'a1' }) }),
    );
    const written = createManyMock.mock.calls[0][0].data;
    expect(written).toHaveLength(1);
    // Resolved id ('c-alc'), NOT the raw client-supplied value ('Alcohol') —
    // proves the write went through resolution, not a passthrough.
    expect(written[0].categoryId).toBe('c-alc');
  });

  // ABA-749: the offline retry resends a receipt's lines; the first push may have landed.
  it('does not add the lines again when a retry reaches a row that already has them', async () => {
    const { service, createManyMock } = makeCategorizedItemsCreateService({ existing: true, storedItemCount: 1 });

    await service.create('a1', 'u1', baseDto as any);

    expect(createManyMock).not.toHaveBeenCalled();
  });

  it('writes the lines on a retry that reaches a row with none', async () => {
    const { service, createManyMock } = makeCategorizedItemsCreateService({ existing: true, storedItemCount: 0 });

    await service.create('a1', 'u1', baseDto as any);

    expect(createManyMock).toHaveBeenCalledTimes(1);
  });

  it('does not count stored lines for a brand-new row', async () => {
    const { service, itemCountMock } = makeCategorizedItemsCreateService();

    await service.create('a1', 'u1', baseDto as any);

    expect(itemCountMock).not.toHaveBeenCalled();
  });

  it('computes learnableItems from every categorized item and hands them to the created-hooks service', async () => {
    const { service, createdHooks } = makeCategorizedItemsCreateService();

    await service.create('a1', 'u1', baseDto as any);
    // fire-and-forget — allow the microtask to run
    await new Promise((resolve) => setImmediate(resolve));

    expect(createdHooks.onExpenseCreated).toHaveBeenCalledWith(
      'a1',
      'u1',
      expect.objectContaining({ id: 'e-items-1' }),
      // The DESCRIPTION ('Piwo'), not the canonicalName ('Piwo Żywiec'): the
      // rule cache is keyed on what the till printed, because that is what the
      // classifier looks rules up by. Teaching under the model's invented name
      // and reading under the printed one is the mismatch this replaced.
      [{ ruleKey: 'Piwo', categoryId: 'c-alc' }],
      { mergeWithExpenseId: undefined },
    );
  });

  it('resolves a repeated item category once, so two lines cannot race into a duplicate-category P2002', async () => {
    // Receipt lines routinely repeat a category — grouping them is the whole
    // point. resolveCategoryId AUTO-CREATES a category when a name-style id
    // matches nothing, and Category carries @@unique([accountId, name, type]),
    // so resolving the raw list concurrently makes two lines both miss the
    // findFirst and both create. The loser throws P2002; the rejection escapes
    // into the $transaction callback and rolls the entire receipt save back as
    // a 500. Trigger: a local-only category picked for 2+ lines in
    // ItemCategorySheet.
    const { service, prisma, createManyMock } = makeCategorizedItemsCreateService();
    prisma.category.findFirst.mockResolvedValue(null); // account has neither category yet

    await service.create('a1', 'u1', {
      ...baseDto,
      items: [
        { description: 'Piwo', canonicalName: 'Piwo Żywiec', totalPrice: 8, categoryId: 'Alcohol' },
        { description: 'Wino', canonicalName: 'Wino Carlo Rossi', totalPrice: 20, categoryId: 'Alcohol' },
        { description: 'Chleb', canonicalName: 'Chleb', totalPrice: 5, categoryId: 'Groceries' },
      ],
    } as any);

    // One create per DISTINCT name, not one per line.
    expect(prisma.category.create).toHaveBeenCalledTimes(2);
    // Both alcohol lines still land on the same resolved id — deduplicating
    // must not drop an item's category.
    const written = createManyMock.mock.calls[0][0].data;
    expect(written.map((w: any) => w.categoryId)).toEqual(['c-alcohol', 'c-alcohol', 'c-groceries']);
  });

  it('does not fail create when the created-hooks call rejects', async () => {
    const { service, createdHooks } = makeCategorizedItemsCreateService();
    createdHooks.onExpenseCreated.mockRejectedValue(new Error('boom'));

    let unhandled: unknown;
    const onUnhandledRejection = (reason: unknown) => {
      unhandled = reason;
    };
    process.on('unhandledRejection', onUnhandledRejection);

    try {
      await expect(service.create('a1', 'u1', baseDto as any)).resolves.toEqual(
        expect.objectContaining({ isNew: true }),
      );

      // Prove the rejection was genuinely exercised (the mock was actually
      // invoked, not just skipped), then flush the microtask queue so the
      // fire-and-forget call's own .catch(() => {}) has a chance to run — if
      // that .catch were ever removed, Node would surface this rejection as
      // an unhandledRejection event, which the listener above would capture.
      expect(createdHooks.onExpenseCreated).toHaveBeenCalled();
      await new Promise((resolve) => setImmediate(resolve));
      expect(unhandled).toBeUndefined();
    } finally {
      process.off('unhandledRejection', onUnhandledRejection);
    }
  });

  it('persists the returnable-packaging deposit alongside the discount', async () => {
    const { service, prisma } = makeCategorizedItemsCreateService();

    await service.create('a1', 'u1', { ...baseDto, discountAmount: 70.34, depositAmount: 4.5 } as any);

    expect(prisma.expense.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ discountAmount: 70.34, depositAmount: 4.5 }),
      }),
    );
  });

  // create() upserts on the local clientId, so an offline-retried create of the
  // SAME expense lands on the update: branch, not create:. A field written only
  // to create: would silently vanish on retry — the exact bug class CLAUDE.md
  // documents twice already (trip-wallet paidByUserId, expense location).
  it('persists the deposit on the create-upsert\'s update: branch too (offline retry)', async () => {
    const { service, prisma } = makeCategorizedItemsCreateService();

    await service.create('a1', 'u1', { ...baseDto, discountAmount: 70.34, depositAmount: 4.5 } as any);

    expect(prisma.expense.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ discountAmount: 70.34, depositAmount: 4.5 }),
      }),
    );
  });

  // ABA-603: the fingerprint is what flags a later re-upload of the same file,
  // so it must land on both upsert branches — and an absent one must never
  // overwrite a fingerprint an earlier push already stored.
  it('stores the receipt fingerprint on both upsert branches, and never clears one', async () => {
    const fp = 'c'.repeat(64);
    const { service, prisma } = makeCategorizedItemsCreateService();
    await service.create('a1', 'u1', { ...baseDto, receiptFingerprint: fp } as any);
    const args = prisma.expense.upsert.mock.calls[0][0];
    expect(args.create.receiptFingerprint).toBe(fp);
    expect(args.update.receiptFingerprint).toBe(fp);

    const again = makeCategorizedItemsCreateService();
    await again.service.create('a1', 'u1', { ...baseDto } as any);
    const bare = again.prisma.expense.upsert.mock.calls[0][0];
    expect('receiptFingerprint' in bare.create).toBe(false);
    expect('receiptFingerprint' in bare.update).toBe(false);
  });

  // Public API (phase 1): the OAuth app that wrote the row. Create branch ONLY — a repeat of the
  // same localId must never re-attribute a row — and never read from the dto, which the sync
  // handler fills by spreading a client payload (a client could otherwise forge the attribution).
  it('stores createdByOAuthClientId on the create branch only, from the options argument', async () => {
    const { service, prisma } = makeCategorizedItemsCreateService();
    await service.create('a1', 'u1', { ...baseDto } as any, { createdByOAuthClientId: 'client-db-1' });
    const args = prisma.expense.upsert.mock.calls[0][0];
    expect(args.create.createdByOAuthClientId).toBe('client-db-1');
    expect('createdByOAuthClientId' in args.update).toBe(false);
  });

  it('ignores a createdByOAuthClientId smuggled in the dto', async () => {
    const { service, prisma } = makeCategorizedItemsCreateService();
    await service.create('a1', 'u1', { ...baseDto, createdByOAuthClientId: 'forged' } as any);
    const args = prisma.expense.upsert.mock.calls[0][0];
    expect('createdByOAuthClientId' in args.create).toBe(false);
    expect('createdByOAuthClientId' in args.update).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Expense items CRUD — clientId resolution (ABA: web receipt items missing)
//
// The mobile client addresses an expense by its LOCAL id (= `clientId` on the
// server), never the server PK. `expense_items.expense_id` is an FK to
// `expenses.id`, so every item query must run against the RESOLVED server PK.
// On native this was invisible (items are read from local SQLite first); on
// web the SQLite layer is a no-op mock, so the API is the only source and the
// receipt items silently vanished after opening the expense.
// ---------------------------------------------------------------------------

function makeItemsService(expense: { id: string; clientId: string }) {
  const prisma: any = {
    expense: {
      findFirst: jest.fn().mockResolvedValue({
        ...expense,
        // Every item write now re-derives the expense's category split against
        // the current amount (see "split invariant is defended after creation"),
        // so the resolved row carries it.
        amount: 10,
        user: { name: 'Tester' },
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn().mockResolvedValue({ discountAmount: 5, encryptedPayload: null }),
    },
    expenseItem: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue({ id: 'item-1', expenseId: expense.id }),
      create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'item-new', ...data })),
      update: jest.fn().mockResolvedValue({ id: 'item-1' }),
    },
    // No live splits on this expense, so the re-derivation cheap-exits — these
    // tests are about id resolution, not the split invariant.
    expenseCategorySplit: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({}),
      createMany: jest.fn().mockResolvedValue({}),
    },
  };
  // Item writes run in one transaction (ABA-886); the mock runs it against itself.
  prisma.$transaction = jest.fn(async (cb: any) => cb(prisma));
  const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn(), del: jest.fn() };
  const service = new ExpensesService(
    prisma,
    {} as any,
    cacheService,
    {} as any,
    {} as any,
    makeReceiptSplitServiceStub(),
    makeCreatedHooksStub(),
  );
  return { service, prisma };
}

// ---------------------------------------------------------------------------
// ABA-886: a hand-edited line can move the expense total in the same transaction
//
// Adding a 1.50 line to a 141.89 bill left the total at 141.89. The app now sends
// the new total with the line; the server writes both together and rebuilds the
// split ONCE against the final amount. Two separate requests could land in either
// order, and the in-between state (lines ≠ amount) can fail the split's tolerance
// gate and delete a receipt's category split for good.
// ---------------------------------------------------------------------------

describe('item edits carry the new expense total (ABA-886)', () => {
  const expense = { id: 'server-pk-1', clientId: 'local-uuid-1' };
  const amountWrites = (prisma: any) =>
    prisma.expense.update.mock.calls.filter((c: any[]) => c[0]?.data?.amount !== undefined);

  it.each([
    ['createItem', (s: ExpensesService) => s.createItem('acc-1', 'local-uuid-1', { description: 'x', totalPrice: 1.5, expenseAmount: 11.5 } as any)],
    ['updateItem', (s: ExpensesService) => s.updateItem('acc-1', 'local-uuid-1', 'item-1', { totalPrice: 3, expenseAmount: 11.5 } as any)],
    ['removeItem', (s: ExpensesService) => s.removeItem('acc-1', 'local-uuid-1', 'item-1', 11.5)],
  ])('%s writes the amount and rebuilds the split against it, in one transaction', async (_name, run) => {
    const { service, prisma } = makeItemsService(expense);
    const rebuild = jest.spyOn(service as any, 'rebuildCategorySplits');

    await run(service);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(amountWrites(prisma)).toEqual([
      [{ where: { id: 'server-pk-1' }, select: { id: true }, data: { amount: 11.5, syncVersion: { increment: 1 } } }],
    ]);
    expect(rebuild).toHaveBeenCalledTimes(1);
    expect(rebuild.mock.calls[0][2]).toBe(11.5);
  });

  it('leaves the amount alone when no new total is sent (older apps)', async () => {
    const { service, prisma } = makeItemsService(expense);
    const rebuild = jest.spyOn(service as any, 'rebuildCategorySplits');

    await service.createItem('acc-1', 'local-uuid-1', { description: 'x', totalPrice: 1.5 } as any);

    expect(amountWrites(prisma)).toHaveLength(0);
    expect(rebuild.mock.calls[0][2]).toBe(10);
  });

  it('never moves the amount of a budget-mirror row, which follows its group', async () => {
    const { service, prisma } = makeItemsService(expense);
    prisma.expense.findFirst.mockResolvedValue({ ...expense, amount: 10, source: 'group' });

    await service.createItem('acc-1', 'local-uuid-1', { description: 'x', totalPrice: 1.5, expenseAmount: 11.5 } as any);

    expect(amountWrites(prisma)).toHaveLength(0);
  });
});

describe('a line discount keeps the receipt discount at least Σ line discounts (ABA-986)', () => {
  const expense = { id: 'server-pk-1', clientId: 'local-uuid-1' };
  const discountWrites = (prisma: any) =>
    prisma.expense.update.mock.calls
      .filter((c: any[]) => c[0]?.data && 'discountAmount' in c[0].data)
      .map((c: any[]) => c[0].data.discountAmount);

  it('moves a discount the receipt already holds onto the line without changing it', async () => {
    const { service, prisma } = makeItemsService(expense);
    prisma.expenseItem.findFirst.mockResolvedValue({ id: 'item-1', expenseId: expense.id, lineDiscount: 0 });
    prisma.expenseItem.findMany.mockResolvedValue([{ lineDiscount: 2 }, { lineDiscount: 1 }]);
    await service.updateItem('acc-1', 'local-uuid-1', 'item-1', { lineDiscount: 2 } as any);
    expect(discountWrites(prisma)).toEqual([]); // 5 already covers 3
  });

  it('raises the receipt discount to the line sum when the lines exceed it', async () => {
    const { service, prisma } = makeItemsService(expense);
    prisma.expenseItem.findMany.mockResolvedValue([{ lineDiscount: 4 }, { lineDiscount: 3 }]);
    await service.createItem('acc-1', 'local-uuid-1', { description: 'x', totalPrice: 10, lineDiscount: 3 } as any);
    expect(discountWrites(prisma)).toEqual([7]);
  });

  it('does nothing when the discount is not sent', async () => {
    const { service, prisma } = makeItemsService(expense);
    prisma.expenseItem.findMany.mockResolvedValue([{ lineDiscount: 9 }]);
    await service.updateItem('acc-1', 'local-uuid-1', 'item-1', { totalPrice: 4 } as any);
    expect(discountWrites(prisma)).toEqual([]);
  });

  it('never lowers the receipt discount when a line is deleted', async () => {
    const { service, prisma } = makeItemsService(expense);
    prisma.expenseItem.findFirst.mockResolvedValue({ id: 'item-1', expenseId: expense.id, lineDiscount: 8 });
    await service.removeItem('acc-1', 'local-uuid-1', 'item-1');
    expect(discountWrites(prisma)).toEqual([]);
  });

  it('leaves an encrypted row\'s discount alone', async () => {
    const { service, prisma } = makeItemsService(expense);
    prisma.expense.findUnique.mockResolvedValue({ discountAmount: 0, encryptedPayload: 'x' });
    prisma.expenseItem.findMany.mockResolvedValue([{ lineDiscount: 2 }]);
    await service.createItem('acc-1', 'local-uuid-1', { description: 'x', totalPrice: 10, lineDiscount: 2 } as any);
    expect(discountWrites(prisma)).toEqual([]);
  });
});

describe('expense items CRUD resolves clientId to the server PK', () => {
  const expense = { id: 'server-pk-1', clientId: 'local-uuid-1' };

  it('getItems queries expense_items by the server PK when addressed by clientId', async () => {
    const { service, prisma } = makeItemsService(expense);

    await service.getItems('acc-1', 'local-uuid-1');

    expect(prisma.expenseItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ expenseId: 'server-pk-1', isDeleted: false }),
      }),
    );
  });

  it('createItem writes the server PK into expense_items.expenseId', async () => {
    const { service, prisma } = makeItemsService(expense);

    await service.createItem('acc-1', 'local-uuid-1', {
      description: 'Piwo',
      totalPrice: 9.99,
    } as any);

    expect(prisma.expenseItem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ expenseId: 'server-pk-1' }),
      }),
    );
  });

  it('updateItem looks the item up by the server PK', async () => {
    const { service, prisma } = makeItemsService(expense);

    await service.updateItem('acc-1', 'local-uuid-1', 'item-1', { totalPrice: 5 } as any);

    expect(prisma.expenseItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'item-1', expenseId: 'server-pk-1' }),
      }),
    );
  });

  it('removeItem looks the item up by the server PK', async () => {
    const { service, prisma } = makeItemsService(expense);

    await service.removeItem('acc-1', 'local-uuid-1', 'item-1');

    expect(prisma.expenseItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'item-1', expenseId: 'server-pk-1' }),
      }),
    );
  });

  it('still works when addressed by the server PK directly', async () => {
    const { service, prisma } = makeItemsService(expense);

    await service.getItems('acc-1', 'server-pk-1');

    expect(prisma.expenseItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ expenseId: 'server-pk-1' }),
      }),
    );
  });
});

// ---------------------------------------------------------------------------
// Child-row edits bump the parent expense's updatedAt
//
// GET /public/v1/expenses/changes (and /sync/pull) find changed expenses by
// expenses.updated_at. A line-item / split edit writes only the child table, so
// without a bump the integrator's feed never re-delivers the expense.
// ---------------------------------------------------------------------------

describe('child-row edits touch the parent expense updatedAt', () => {
  const expense = { id: 'server-pk-1', clientId: 'local-uuid-1' };
  const touched = (prisma: any) =>
    prisma.expense.updateMany.mock.calls.filter((c: any[]) => c[0]?.data?.updatedAt instanceof Date);

  function withTouch() {
    const made = makeItemsService(expense);
    // removeSplits runs its two writes in one transaction; run it against the same mock.
    made.prisma.$transaction = jest.fn(async (cb: any) => cb(made.prisma));
    return made;
  }

  it.each([
    ['createItem', (s: ExpensesService) => s.createItem('acc-1', 'local-uuid-1', { description: 'x', totalPrice: 1 } as any)],
    ['updateItem', (s: ExpensesService) => s.updateItem('acc-1', 'local-uuid-1', 'item-1', { totalPrice: 2 } as any)],
    ['removeItem', (s: ExpensesService) => s.removeItem('acc-1', 'local-uuid-1', 'item-1')],
  ])('%s bumps the resolved server PK, scoped to the account', async (_name, run) => {
    const { service, prisma } = withTouch();
    await run(service);
    const calls = touched(prisma);
    expect(calls).toHaveLength(1);
    expect(calls[0][0].where).toEqual({ id: 'server-pk-1', accountId: 'acc-1' });
  });

  it('setSplits bumps the expense inside its transaction', async () => {
    const { service, prisma } = withTouch();
    const tx: any = {
      expense: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUnique: jest.fn().mockResolvedValue(null) },
      expenseCategorySplit: { updateMany: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({}) },
    };
    prisma.$transaction = jest.fn(async (cb: any) => cb(tx));
    jest.spyOn(service as any, 'resolveCategoryId').mockResolvedValue('cat-pk-1');
    await service.setSplits('acc-1', 'server-pk-1', [{ categoryId: 'c1', amount: 10, percentage: 100 }]);
    expect(tx.expense.updateMany).toHaveBeenCalledWith({
      where: { id: 'server-pk-1', accountId: 'acc-1' },
      data: { updatedAt: expect.any(Date) },
    });
    // The RESOLVED category of this account is written, never the raw id (ABA-809).
    expect(tx.expenseCategorySplit.createMany.mock.calls[0][0].data[0].categoryId).toBe('cat-pk-1');
  });

  it('setSplits refuses a category that is not in this account (ABA-809)', async () => {
    const { service, prisma } = withTouch();
    prisma.$transaction = jest.fn();
    const resolve = jest.spyOn(service as any, 'resolveCategoryId').mockResolvedValue(null);
    await expect(
      service.setSplits('acc-1', 'server-pk-1', [{ categoryId: 'foreign-cat', amount: 10, percentage: 100 }]),
    ).rejects.toThrow('Unknown category');
    expect(resolve).toHaveBeenCalledWith('foreign-cat', 'acc-1');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses to split another member\'s private expense (ABA-1003)', async () => {
    const { service, prisma } = withTouch();
    prisma.expense.findFirst = jest.fn().mockResolvedValue({ id: 'server-pk-1', isPrivate: true, userId: 'author' });
    prisma.$transaction = jest.fn();
    await privacyStorage.run({ viewerId: 'partner', actorId: 'partner' }, async () => {
      await expect(
        service.setSplits('acc-1', 'server-pk-1', [{ categoryId: 'c1', amount: 10, percentage: 100 }]),
      ).rejects.toThrow('private');
      await expect(service.removeSplits('acc-1', 'server-pk-1')).rejects.toThrow('private');
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('removeSplits bumps the expense', async () => {
    const { service, prisma } = withTouch();
    await service.removeSplits('acc-1', 'server-pk-1');
    const calls = touched(prisma);
    expect(calls).toHaveLength(1);
    expect(calls[0][0].where).toEqual({ id: 'server-pk-1', accountId: 'acc-1' });
  });
});

// ---------------------------------------------------------------------------
// Split invariant defence — Σ splits === amount after an amount or item edit
//
// The receipt category auto-split rests on one invariant: the split amounts sum
// to the expense amount exactly. It was enforced at creation only, so correcting
// a scanned receipt's total (240 -> 200) or moving a line's price out from under
// the split left the stored rows summing to the OLD figure. analytics.service.ts
// computes the period total from expense.amount but groups by splits, so the
// breakdown silently stopped adding up and every percentage went wrong.
//
// The rule: any change to an expense's amount, or to its items, re-derives the
// split from the persisted expense_items.category_id values (no LLM call). If
// re-derivation yields nothing — the tolerance gate refuses, or fewer than two
// categories survive — the split is removed. Refusing to show a split beats
// showing a wrong one.
// ---------------------------------------------------------------------------

/** Groceries 180 + Household 35 + Alcohol 25 = 240, the spec's worked example. */
const SPLIT_ITEMS = [
  { totalPrice: 180, categoryId: 'c-food', category: { name: 'Groceries' } },
  { totalPrice: 35, categoryId: 'c-home', category: { name: 'Household' } },
  { totalPrice: 25, categoryId: 'c-alc', category: { name: 'Alcohol' } },
];

function makeSplitDefenceService(opts: {
  /** Amount stored BEFORE the edit under test. */
  amount?: number;
  items?: Array<{ totalPrice: number; categoryId: string | null; category?: { name: string } | null }>;
  /** Live split rows on the expense; [] models an expense that was never split. */
  splits?: Array<{ id: string; categoryId?: string; amount?: number }>;
  /** Receipt-level discount stored on the expense, as a basket coupon leaves it. */
  discount?: number | null;
} = {}) {
  const amount = opts.amount ?? 240;
  const items = opts.items ?? SPLIT_ITEMS;
  const splits = opts.splits ?? [{ id: 'sp-1' }, { id: 'sp-2' }, { id: 'sp-3' }];

  const splitFindMany = jest.fn().mockResolvedValue(splits);
  const splitUpdateMany = jest.fn().mockResolvedValue({});
  const splitCreateMany = jest.fn().mockResolvedValue({});
  const itemFindMany = jest.fn().mockResolvedValue(items);

  const expenseRow = {
    id: 'e-split-1',
    clientId: 'local-split-1',
    accountId: 'acc-1',
    amount,
    // Read by rebuildCategorySplits through whichever client it was handed —
    // the transaction on an amount edit, the plain client on an item edit.
    discountAmount: opts.discount ?? null,
    currencyCode: 'PLN',
    category: null,
    items: [],
    expenseTags: [],
    categorySplits: [],
    projectExpenses: [],
    user: { name: 'Alice' },
  };

  const tx: any = {
    expense: {
      update: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn().mockResolvedValue(expenseRow),
    },
    // Item writes run inside the transaction since ABA-886 (line + amount + split together).
    expenseItem: {
      findMany: itemFindMany,
      create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'item-new', ...data })),
      update: jest.fn().mockResolvedValue({ id: 'item-1' }),
    },
    expenseCategorySplit: {
      findMany: splitFindMany,
      updateMany: splitUpdateMany,
      createMany: splitCreateMany,
    },
    tag: { findMany: jest.fn().mockResolvedValue([]) },
    expenseTag: { updateMany: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({}) },
    project: { findUnique: jest.fn().mockResolvedValue(null) },
    projectExpense: { updateMany: jest.fn().mockResolvedValue({}), upsert: jest.fn().mockResolvedValue({}) },
    tripExpenseShare: { deleteMany: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({}) },
  };

  const expenseFindUnique = jest.fn().mockResolvedValue({ discountAmount: opts.discount ?? null });

  const prisma: any = {
    // Nothing resolves: `findUnique` is the server-PK lookup and `findFirst`
    // serves both the clientId and the name lookups, so a categoryId patched in
    // by a test is unresolvable unless the test overrides these.
    category: {
      findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'c-created' }),
    },
    expense: {
      findFirst: jest.fn().mockResolvedValue(expenseRow),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      // rebuildCategorySplits reads the receipt-level discount: the stored line
      // items are priced before it and the amount after it.
      findUnique: expenseFindUnique,
    },
    expenseItem: {
      findMany: itemFindMany,
      findFirst: jest.fn().mockResolvedValue({ id: 'item-1', expenseId: 'e-split-1' }),
      create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'item-new', ...data })),
      update: jest.fn().mockResolvedValue({ id: 'item-1' }),
    },
    expenseCategorySplit: {
      findMany: splitFindMany,
      updateMany: splitUpdateMany,
      createMany: splitCreateMany,
    },
    $transaction: jest.fn(async (cb: any) => cb(tx)),
  };

  const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn(), del: jest.fn().mockResolvedValue(undefined) };
  const merchantRulesService: any = { upsertRule: jest.fn().mockResolvedValue(undefined) };
  const service = new ExpensesService(
    prisma,
    {} as any,
    cacheService,
    { dismissForExpense: jest.fn().mockResolvedValue(undefined) } as any,
    merchantRulesService,
    makeReceiptSplitServiceStub(),
    makeCreatedHooksStub(),
  );

  // `tx` is what update()'s actual `tx.expense.update(...)` call lands on
  // (the plain `prisma.expense.update` mock above is never invoked by that
  // code path) — returned so a test can assert on the real write, mirroring
  // how `makeTripShareCreateService` above exposes its own `tx`.
  return { service, prisma, tx, splitFindMany, splitUpdateMany, splitCreateMany, itemFindMany };
}

/** Every created row's amount, summed in cents so the assertion is exact. */
function createdSplitTotal(createMany: jest.Mock): number {
  const rows = createMany.mock.calls[0][0].data as Array<{ amount: number }>;
  return rows.reduce((cents, r) => cents + Math.round(r.amount * 100), 0) / 100;
}

describe('split invariant is defended after creation', () => {
  describe('update() — amount edit', () => {
    // ABA-566. An id the server could not resolve was mapped to `null` and
    // written straight into `data.categoryId`, ERASING the stored category. On
    // one production account that silently stripped the category from 31
    // imported expenses (7 182,13 zl) while the phone kept showing them
    // categorised, so every server-side number disagreed with the app.
    it('leaves the stored category alone when the patched categoryId cannot be resolved', async () => {
      const { service, tx } = makeSplitDefenceService({ amount: 240 });

      await service.update('acc-1', 'e-split-1', {
        categoryId: '11111111-1111-4111-8111-111111111111',
      } as any);

      const data = tx.expense.update.mock.calls[0][0].data;
      expect(data.categoryId).toBeUndefined();
    });

    it('still clears the category when the caller explicitly asks for it', async () => {
      const { service, tx } = makeSplitDefenceService({ amount: 240 });

      await service.update('acc-1', 'e-split-1', { categoryId: null } as any);

      const data = tx.expense.update.mock.calls[0][0].data;
      expect(data.categoryId).toBeNull();
    });

    it('removes the split when the corrected amount no longer reconciles with the items', async () => {
      // OCR read 240; the user corrects it to 200. The items still say 240, a 20%
      // gap — far outside the 5% tolerance — so there is no honest split to show.
      const { service, splitUpdateMany, splitCreateMany } = makeSplitDefenceService({ amount: 240 });

      await service.update('acc-1', 'e-split-1', { amount: 200 } as any);

      expect(splitUpdateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ expenseId: 'e-split-1', isDeleted: false }),
          data: { isDeleted: true },
        }),
      );
      expect(splitCreateMany).not.toHaveBeenCalled();
    });

    it('rewrites a split that sums to the new amount exactly when the items still reconcile', async () => {
      // 240 -> 238: a 0.84% gap, inside tolerance. The residual (-2) lands on the
      // largest group, so the set still sums to the cent.
      const { service, splitCreateMany } = makeSplitDefenceService({ amount: 240 });

      await service.update('acc-1', 'e-split-1', { amount: 238 } as any);

      expect(splitCreateMany).toHaveBeenCalledTimes(1);
      expect(createdSplitTotal(splitCreateMany)).toBe(238);
      const rows = splitCreateMany.mock.calls[0][0].data;
      expect(rows).toHaveLength(3);
      expect(rows.find((r: any) => r.categoryId === 'c-food').amount).toBe(178);
      expect(rows.every((r: any) => r.expenseId === 'e-split-1')).toBe(true);
    });

    it('keeps the split of a receipt whose basket coupon explains the gap', async () => {
      // Lines priced before a 20 coupon (100 + 60 + 40) against a 180 total: a
      // 10% gap on its face, fully explained once the coupon is counted. Before
      // the rebuild read the discount, an ordinary amount edit deleted the split
      // of every such receipt.
      const { service, splitCreateMany } = makeSplitDefenceService({
        amount: 200,
        discount: 20,
        items: [
          { totalPrice: 100, categoryId: 'c-food', category: { name: 'Groceries' } },
          { totalPrice: 60, categoryId: 'c-home', category: { name: 'Household' } },
          { totalPrice: 40, categoryId: 'c-alc', category: { name: 'Alcohol' } },
        ],
      });

      await service.update('acc-1', 'e-split-1', { amount: 180 } as any);

      expect(splitCreateMany).toHaveBeenCalledTimes(1);
      expect(createdSplitTotal(splitCreateMany)).toBe(180);
      // The coupon is spread in proportion, not dropped on the largest group.
      const rows = splitCreateMany.mock.calls[0][0].data;
      expect(rows.find((r: any) => r.categoryId === 'c-food').amount).toBe(90);
      expect(rows.find((r: any) => r.categoryId === 'c-home').amount).toBe(54);
      expect(rows.find((r: any) => r.categoryId === 'c-alc').amount).toBe(36);
    });

    it('removes that same split when no discount was recorded to explain the gap', async () => {
      const { service, splitCreateMany } = makeSplitDefenceService({
        amount: 200,
        discount: null,
        items: [
          { totalPrice: 100, categoryId: 'c-food', category: { name: 'Groceries' } },
          { totalPrice: 60, categoryId: 'c-home', category: { name: 'Household' } },
          { totalPrice: 40, categoryId: 'c-alc', category: { name: 'Alcohol' } },
        ],
      });

      await service.update('acc-1', 'e-split-1', { amount: 180 } as any);

      expect(splitCreateMany).not.toHaveBeenCalled();
    });

    it('leaves an expense that has no splits completely untouched', async () => {
      const { service, splitUpdateMany, splitCreateMany, itemFindMany } = makeSplitDefenceService({
        splits: [],
      });

      await service.update('acc-1', 'e-split-1', { amount: 200 } as any);

      expect(splitUpdateMany).not.toHaveBeenCalled();
      expect(splitCreateMany).not.toHaveBeenCalled();
      // Cheap-exits before reading the items at all.
      expect(itemFindMany).not.toHaveBeenCalled();
    });

    it('does not re-derive when the update leaves the amount alone', async () => {
      const { service, splitUpdateMany, splitCreateMany } = makeSplitDefenceService({ amount: 240 });

      await service.update('acc-1', 'e-split-1', { description: 'Biedronka' } as any);

      expect(splitUpdateMany).not.toHaveBeenCalled();
      expect(splitCreateMany).not.toHaveBeenCalled();
    });

    it('does not re-derive when the amount is resubmitted unchanged', async () => {
      const { service, splitUpdateMany, splitCreateMany } = makeSplitDefenceService({ amount: 240 });

      await service.update('acc-1', 'e-split-1', { amount: 240, notes: 'x' } as any);

      expect(splitUpdateMany).not.toHaveBeenCalled();
      expect(splitCreateMany).not.toHaveBeenCalled();
    });

    it('persists depositAmount', async () => {
      const { service, tx } = makeSplitDefenceService({ amount: 240 });

      await service.update('acc-1', 'e-split-1', { depositAmount: 2.5 } as any);

      expect(tx.expense.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ depositAmount: 2.5 }),
        }),
      );
    });

    // ABA-615: starting a recurring series from the EDIT screen (previously
    // only possible on the create form) goes through this same PATCH, so
    // UpdateExpenseDto's isRecurring/recurringId/recurringPeriod must actually
    // reach the write — pinning the current (correct) behavior against a
    // regression, since nothing else in this file exercised it.
    it('persists isRecurring/recurringId/recurringPeriod', async () => {
      const { service, tx } = makeSplitDefenceService({ amount: 240 });

      await service.update('acc-1', 'e-split-1', {
        isRecurring: true,
        recurringId: 'r-1234',
        recurringPeriod: 'monthly',
      } as any);

      expect(tx.expense.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isRecurring: true,
            recurringId: 'r-1234',
            recurringPeriod: 'monthly',
          }),
        }),
      );
    });
  });

  describe('tag re-send', () => {
    it('revives a re-sent tag link that the soft-delete pass and skipDuplicates would otherwise leave deleted', async () => {
      const { service, tx } = makeSplitDefenceService({ amount: 240 });
      tx.tag.findMany.mockResolvedValue([{ id: 'tag-A' }, { id: 'tag-B' }]);
      (tx.tag as any).updateMany = jest.fn().mockResolvedValue({});

      await service.update('acc-1', 'e-split-1', { tagIds: ['tag-A', 'tag-B'] } as any);

      expect(tx.expenseTag.updateMany).toHaveBeenCalledWith({
        where: { expenseId: 'e-split-1', tagId: { in: ['tag-A', 'tag-B'] } },
        data: { isDeleted: false },
      });
    });
  });

  describe('item edits', () => {
    it('removeItem re-derives and drops a split the surviving lines no longer support', async () => {
      // The alcohol line is gone, so the items now sum to 215 against a 240 total —
      // a 10.4% gap, outside tolerance.
      const { service, splitUpdateMany, splitCreateMany, itemFindMany } = makeSplitDefenceService({
        amount: 240,
      });
      itemFindMany.mockResolvedValue(SPLIT_ITEMS.slice(0, 2));

      await service.removeItem('acc-1', 'local-split-1', 'item-1');

      expect(splitUpdateMany).toHaveBeenCalled();
      expect(splitCreateMany).not.toHaveBeenCalled();
    });

    it('updateItem re-derives a split that still sums to the amount exactly', async () => {
      const { service, splitCreateMany, itemFindMany } = makeSplitDefenceService({ amount: 240 });
      // The household line was mis-read; corrected 35 -> 40 (items 245 vs 240, 2% gap).
      itemFindMany.mockResolvedValue([
        SPLIT_ITEMS[0],
        { totalPrice: 40, categoryId: 'c-home', category: { name: 'Household' } },
        SPLIT_ITEMS[2],
      ]);

      await service.updateItem('acc-1', 'local-split-1', 'item-1', { totalPrice: 40 } as any);

      expect(splitCreateMany).toHaveBeenCalledTimes(1);
      expect(createdSplitTotal(splitCreateMany)).toBe(240);
    });

    it('createItem re-derives the split, since a new line moves the reconciliation', async () => {
      const { service, splitCreateMany, itemFindMany } = makeSplitDefenceService({ amount: 240 });
      itemFindMany.mockResolvedValue([
        { totalPrice: 175, categoryId: 'c-food', category: { name: 'Groceries' } },
        SPLIT_ITEMS[1],
        SPLIT_ITEMS[2],
        { totalPrice: 5, categoryId: 'c-home', category: { name: 'Household' } },
      ]);

      await service.createItem('acc-1', 'local-split-1', { description: 'Gąbki', totalPrice: 5 } as any);

      expect(splitCreateMany).toHaveBeenCalledTimes(1);
      expect(createdSplitTotal(splitCreateMany)).toBe(240);
    });

    it('keeps the split when a large added line arrives with the new total (ABA-886)', async () => {
      // A 30 line on a 240 receipt: against the OLD total the lines are 12.5% over and
      // the split would be refused and deleted. Sent together, they reconcile exactly.
      const { service, splitCreateMany, itemFindMany } = makeSplitDefenceService({ amount: 240 });
      itemFindMany.mockResolvedValue([
        ...SPLIT_ITEMS,
        { totalPrice: 30, categoryId: 'c-home', category: { name: 'Household' } },
      ]);

      await service.createItem('acc-1', 'local-split-1', {
        description: 'Mop',
        totalPrice: 30,
        expenseAmount: 270,
      } as any);

      expect(splitCreateMany).toHaveBeenCalledTimes(1);
      expect(createdSplitTotal(splitCreateMany)).toBe(270);
    });

    it('leaves an expense with no splits untouched on every item path', async () => {
      const { service, splitUpdateMany, splitCreateMany } = makeSplitDefenceService({ splits: [] });

      await service.createItem('acc-1', 'local-split-1', { description: 'x', totalPrice: 1 } as any);
      await service.updateItem('acc-1', 'local-split-1', 'item-1', { totalPrice: 2 } as any);
      await service.removeItem('acc-1', 'local-split-1', 'item-1');

      expect(splitUpdateMany).not.toHaveBeenCalled();
      expect(splitCreateMany).not.toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------
// remove() — receipt-split cleanup (a deleted receipt's guest links must die)
//
// ExpensesService.remove soft-deletes by setting isDeleted, which does NOT fire
// the Prisma onDelete:Cascade on ReceiptSplitParticipant.expense (that only fires
// on a genuine hard delete). So remove() must explicitly fire the split cleanup —
// this test proves the wiring, not the cleanup's own internals (those are covered
// by receipt-split.service.spec.ts's cancelSplit tests, which the cleanup function
// shares its implementation with).
// ---------------------------------------------------------------------------

describe('remove — receipt-split cleanup', () => {
  it('fires receiptSplitService.expireForExpense (real DI) with the resolved expense id when a receipt is deleted', async () => {
    const prisma: any = {
      expense: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'e-1',
          accountId: 'acc-1',
          category: null,
          items: [],
          expenseTags: [],
          categorySplits: [],
          projectExpenses: [],
          user: { name: 'Alice' },
        }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn(), del: jest.fn().mockResolvedValue(undefined) };
    const gamificationService: any = {};
    const anomalyService: any = { dismissForExpense: jest.fn().mockResolvedValue(undefined) };
    const merchantRulesService: any = {};
    const receiptSplitService: any = { expireForExpense: jest.fn().mockResolvedValue(undefined) };

    const service = new ExpensesService(
      prisma,
      gamificationService,
      cacheService,
      anomalyService,
      merchantRulesService,
      receiptSplitService,
      makeCreatedHooksStub(),
    );

    await service.remove('acc-1', 'e-1');

    expect(receiptSplitService.expireForExpense).toHaveBeenCalledWith('e-1');
  });
});

// ---------------------------------------------------------------------------
// Hand-made splits must survive an amount edit
//
// Two kinds of split share one table. A split derived from a receipt's line
// items is rebuilt from those items. A split the user made by hand has no item
// categories behind it at all — a manual split is created on an expense with no
// line items — so re-deriving it would find nothing and delete the user's own
// work on every amount edit. It is redistributed proportionally instead.
// ---------------------------------------------------------------------------

describe('a hand-made split survives an amount edit', () => {
  const MANUAL_SPLITS = [
    { id: 'sp-1', categoryId: 'c-a', amount: 150 },
    { id: 'sp-2', categoryId: 'c-b', amount: 50 },
  ];

  it('rescales proportionally instead of deleting, when the expense has no line items', async () => {
    const { service, splitCreateMany } = makeSplitDefenceService({
      amount: 200,
      items: [],
      splits: MANUAL_SPLITS,
    });

    await service.update('acc-1', 'e-split-1', { amount: 250 } as any);

    expect(splitCreateMany).toHaveBeenCalled();
    const rows = splitCreateMany.mock.calls[0][0].data as Array<{ categoryId: string; amount: number }>;
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.categoryId === 'c-a')!.amount).toBe(187.5);
    expect(rows.find((r) => r.categoryId === 'c-b')!.amount).toBe(62.5);
    expect(createdSplitTotal(splitCreateMany)).toBe(250);
  });

  it('rescales when the expense has items but none of them carry a category', async () => {
    const { service, splitCreateMany } = makeSplitDefenceService({
      amount: 200,
      items: [
        { totalPrice: 120, categoryId: null },
        { totalPrice: 80, categoryId: null },
      ],
      splits: MANUAL_SPLITS,
    });

    await service.update('acc-1', 'e-split-1', { amount: 250 } as any);

    expect(splitCreateMany).toHaveBeenCalled();
    expect(createdSplitTotal(splitCreateMany)).toBe(250);
  });

  it('still re-derives from the items when they DO carry categories', async () => {
    // Guard against the fix over-reaching: a receipt split must keep being
    // rebuilt from its items, not proportionally rescaled.
    const { service, splitCreateMany } = makeSplitDefenceService({
      amount: 240,
      splits: MANUAL_SPLITS,
    });

    await service.update('acc-1', 'e-split-1', { amount: 238 } as any);

    const rows = splitCreateMany.mock.calls[0][0].data as Array<{ categoryId: string }>;
    expect(rows.map((r) => r.categoryId).sort()).toEqual(['c-alc', 'c-food', 'c-home']);
    expect(createdSplitTotal(splitCreateMany)).toBe(238);
  });
});

// ABA-660: a budget-mirror share row (`source: 'group'`) follows the group for amount, currency
// and date; the user still owns its category, notes and the rest.
describe('update() — a budget-mirror share row', () => {
  it('ignores amount, currency and date, keeps the category edit', async () => {
    const { service, prisma, tx } = makeSplitDefenceService({ amount: 50 });
    const row = await prisma.expense.findFirst();
    prisma.expense.findFirst.mockResolvedValue({ ...row, source: 'group' });
    prisma.category.findFirst.mockResolvedValue({ id: 'c-mine' });

    await service.update('acc-1', 'e-split-1', {
      amount: 999,
      currencyCode: 'EUR',
      date: '2026-01-01',
      categoryId: 'c-mine',
      notes: 'shared flat',
    } as any);

    const data = tx.expense.update.mock.calls[0][0].data;
    expect(data.amount).toBeUndefined();
    expect(data.currencyCode).toBeUndefined();
    expect(data.date).toBeUndefined();
    expect(data.notes).toBe('shared flat');
  });

  it('an ordinary row still takes all three', async () => {
    const { service, tx } = makeSplitDefenceService({ amount: 50 });
    await service.update('acc-1', 'e-split-1', { amount: 60, currencyCode: 'EUR', date: '2026-01-01' } as any);
    const data = tx.expense.update.mock.calls[0][0].data;
    expect(data).toEqual(expect.objectContaining({ amount: 60, currencyCode: 'EUR', date: new Date('2026-01-01') }));
  });
});

// ---------------------------------------------------------------------------
// createdByApp — "Added via <app>" for expenses created through the public API
// ---------------------------------------------------------------------------

describe('ExpensesService — createdByApp attribution', () => {
  function makeService(row: any) {
    const prisma: any = {
      expense: {
        findMany: jest.fn().mockResolvedValue([row]),
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest.fn().mockResolvedValue(row),
      },
    };
    const service = new ExpensesService(
      prisma,
      {} as any,
      { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn(), del: jest.fn() } as any,
      {} as any,
      {} as any,
      makeReceiptSplitServiceStub(),
      makeCreatedHooksStub(),
    );
    return { service, prisma };
  }

  const appRow = {
    id: 'e-1',
    amount: 10,
    user: { name: 'Alice' },
    createdByOAuthClient: { id: 'db-uuid-1', clientId: 'aba_ci_public', name: 'AI Accounting' },
  };

  it('findAll selects the creating app and maps it to {id: public clientId, name}', async () => {
    const { service, prisma } = makeService(appRow);
    const result = await service.findAll('acc-1', {} as any);

    const select = prisma.expense.findMany.mock.calls[0][0].select;
    expect(select.createdByOAuthClient).toEqual({ select: { clientId: true, name: true } });
    expect(result.data[0]).toEqual(
      expect.objectContaining({
        createdByUserName: 'Alice',
        createdByApp: { id: 'aba_ci_public', name: 'AI Accounting' },
      }),
    );
    expect(result.data[0]).not.toHaveProperty('createdByOAuthClient');
  });

  it('findOne includes the creating app and maps it', async () => {
    const { service, prisma } = makeService(appRow);
    const result: any = await service.findOne('acc-1', 'e-1');

    const select = prisma.expense.findFirst.mock.calls[0][0].select;
    expect(select.createdByOAuthClient).toEqual({ select: { clientId: true, name: true } });
    expect(select).not.toHaveProperty('receiptImage');
    expect(result.createdByApp).toEqual({ id: 'aba_ci_public', name: 'AI Accounting' });
  });

  it('maps createdByApp to null for an expense created in the app', async () => {
    const { service } = makeService({ id: 'e-2', user: { name: 'Bob' }, createdByOAuthClient: null });
    const result: any = await service.findOne('acc-1', 'e-2');
    expect(result.createdByApp).toBeNull();
    expect(result).not.toHaveProperty('createdByOAuthClient');
  });

  it('never returns the scalar createdByOAuthClientId (the OAuthClient db id) (I2)', async () => {
    const { service } = makeService({ ...appRow, createdByOAuthClientId: 'db-uuid-1' });
    const one: any = await service.findOne('acc-1', 'e-1');
    expect(one).not.toHaveProperty('createdByOAuthClientId');
    expect(JSON.stringify(one)).not.toContain('db-uuid-1');
    const all = await service.findAll('acc-1', {} as any);
    expect(all.data[0]).not.toHaveProperty('createdByOAuthClientId');
  });
});

// ---------------------------------------------------------------------------
// The three Expense write sites: upsert create:, upsert update:, update()
// (tech-debt expense-upsert-write-sites-drift)
// ---------------------------------------------------------------------------

describe('Expense write sites stay in step', () => {
  const fullDto = {
    localId: 'client-items-1',
    amount: 10,
    currencyCode: 'PLN',
    date: '2026-08-01',
    time: '09:15',
    source: 'manual',
    externalRef: 'ref-1',
    receiptImageBase64: Buffer.from('img').toString('base64'),
    receiptFingerprint: 'f'.repeat(64),
    encryptedPayload: 'cipher',
    encryptionKeyVersion: 1,
  };

  async function upsertArgs(dto: any, opts: { existing?: boolean } = {}) {
    const { service, prisma } = makeCategorizedItemsCreateService(opts);
    (service as any).writeReceiptParts = jest.fn().mockResolvedValue(undefined);
    await service.create('a1', 'u1', dto, { createdByOAuthClientId: 'client-db-1' });
    return prisma.expense.upsert.mock.calls[0][0];
  }

  const keysOnlyIn = (a: object, b: object) => Object.keys(a).filter((k) => !(k in b)).sort();

  it('a repeat push of the same localId with another time stores the new time', async () => {
    const first = await upsertArgs({ ...fullDto, time: '09:15' });
    const second = await upsertArgs({ ...fullDto, time: '18:40' }, { existing: true });
    expect(first.create.time).toBe('09:15');
    expect(second.update.time).toBe('18:40');
  });

  it('upsert create: and update: write the same columns, bar the deliberate differences', async () => {
    const { create, update } = await upsertArgs(fullDto);
    expect(keysOnlyIn(create, update)).toEqual(
      ['accountId', 'clientId', 'createdByOAuthClientId', 'externalRef', 'userId'],
    );
    expect(keysOnlyIn(update, create)).toEqual(['isDeleted']);
  });

  it('update() writes the same columns as the upsert, bar the deliberate differences', async () => {
    const { update: upsertUpdate } = await upsertArgs(fullDto);
    const { service, tx } = makeSplitDefenceService({ amount: 50 });
    await service.update('acc-1', 'e-split-1', { encryptedPayload: 'cipher', encryptionKeyVersion: 1 } as any);
    const data = tx.expense.update.mock.calls[0][0].data;

    // The receipt has its own endpoints and `source` never changes after creation.
    expect(keysOnlyIn(upsertUpdate, data)).toEqual(
      ['isDeleted', 'receiptFingerprint', 'receiptImage', 'receiptMimeType', 'source'],
    );
    expect(keysOnlyIn(data, upsertUpdate)).toEqual(['syncVersion']);
  });
});
