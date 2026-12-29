import * as categoryResolver from './expense-category-resolver.util';
import * as categorySplitsUtil from './expense-category-splits.util';
import { ExpenseItemsService } from './expense-items.service';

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
  const service = new ExpenseItemsService(prisma, cacheService);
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

  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['createItem', (s: ExpenseItemsService) => s.createItem('acc-1', 'local-uuid-1', { description: 'x', totalPrice: 1.5, expenseAmount: 11.5 } as any)],
    ['updateItem', (s: ExpenseItemsService) => s.updateItem('acc-1', 'local-uuid-1', 'item-1', { totalPrice: 3, expenseAmount: 11.5 } as any)],
    ['removeItem', (s: ExpenseItemsService) => s.removeItem('acc-1', 'local-uuid-1', 'item-1', 11.5)],
  ])('%s writes the amount and rebuilds the split against it, in one transaction', async (_name, run) => {
    const { service, prisma } = makeItemsService(expense);
    const rebuild = jest.spyOn(categorySplitsUtil, 'rebuildCategorySplits');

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
    const rebuild = jest.spyOn(categorySplitsUtil, 'rebuildCategorySplits');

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

describe('line-item edits touch the parent expense updatedAt', () => {
  const expense = { id: 'server-pk-1', clientId: 'local-uuid-1' };
  const touched = (prisma: any) =>
    prisma.expense.updateMany.mock.calls.filter((c: any[]) => c[0]?.data?.updatedAt instanceof Date);

  it.each([
    ['createItem', (s: ExpenseItemsService) => s.createItem('acc-1', 'local-uuid-1', { description: 'x', totalPrice: 1 } as any)],
    ['updateItem', (s: ExpenseItemsService) => s.updateItem('acc-1', 'local-uuid-1', 'item-1', { totalPrice: 2 } as any)],
    ['removeItem', (s: ExpenseItemsService) => s.removeItem('acc-1', 'local-uuid-1', 'item-1')],
  ])('%s bumps the resolved server PK, scoped to the account', async (_name, run) => {
    const { service, prisma } = makeItemsService(expense);
    await run(service);
    const calls = touched(prisma);
    expect(calls).toHaveLength(1);
    expect(calls[0][0].where).toEqual({ id: 'server-pk-1', accountId: 'acc-1' });
  });

});

// Σ splits === amount after an item edit; the amount-edit side is in expenses.service.spec.ts.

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
    amount,
    // Read by rebuildCategorySplits inside the item write's transaction.
    discountAmount: opts.discount ?? null,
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
  };


  const prisma: any = {
    expense: {
      findFirst: jest.fn().mockResolvedValue(expenseRow),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    expenseItem: { findFirst: jest.fn().mockResolvedValue({ id: 'item-1', expenseId: 'e-split-1' }) },
    $transaction: jest.fn(async (cb: any) => cb(tx)),
  };

  const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn(), del: jest.fn().mockResolvedValue(undefined) };
  const service = new ExpenseItemsService(prisma, cacheService);

  return { service, splitUpdateMany, splitCreateMany, itemFindMany };
}

/** Every created row's amount, summed in cents so the assertion is exact. */
function createdSplitTotal(createMany: jest.Mock): number {
  const rows = createMany.mock.calls[0][0].data as Array<{ amount: number }>;
  return rows.reduce((cents, r) => cents + Math.round(r.amount * 100), 0) / 100;
}

describe('item edits defend the split invariant', () => {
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

describe('createItem keeps the category and canonical name', () => {
  const run = async (dto: any, resolved: string | null) => {
    const { service, prisma } = makeItemsService({ id: 'server-pk-1', clientId: 'local-uuid-1' });
    const resolve = jest.spyOn(categoryResolver, 'resolveExpenseCategoryId').mockResolvedValue(resolved);
    await service.createItem('acc-1', 'local-uuid-1', dto);
    return { data: prisma.expenseItem.create.mock.calls[0][0].data, resolve };
  };
  afterEach(() => jest.restoreAllMocks());

  it('writes the category resolved inside the account, never the raw id', async () => {
    const { data, resolve } = await run(
      { description: 'MLEKO 2%', totalPrice: 4, categoryId: 'local-cat', canonicalName: 'Milk' },
      'cat-pk',
    );
    expect(resolve.mock.calls[0].slice(1)).toEqual(['local-cat', 'acc-1']);
    expect(data).toMatchObject({ categoryId: 'cat-pk', canonicalName: 'Milk' });
  });

  it('stores nulls when they are not sent', async () => {
    const { data } = await run({ description: 'x', totalPrice: 4 }, null);
    expect(data).toMatchObject({ categoryId: null, canonicalName: null });
  });
});
