import { privacyStorage } from '../../common/privacy/privacy-context';
import { ExpenseCrossAccountService } from './expense-cross-account.service';
import { NotFoundException, BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';

// ---------------------------------------------------------------------------
// mergeExpenses (Tier 2 merge action)
// ---------------------------------------------------------------------------

function makeMergeService(overrides: {
  keepRow?: Record<string, any>;
  mergeRow?: Record<string, any>;
} = {}) {
  const keepRow = overrides.keepRow ?? {
    id: 'keep-1',
    accountId: 'acc-1',
    merchant: null,
    notes: null,
    categoryId: null,
    receiptImage: null,
    receiptMimeType: null,
    items: [],
    expenseTags: [],
    projectExpenses: [],
  };
  const mergeRow = overrides.mergeRow ?? {
    id: 'merge-1',
    accountId: 'acc-1',
    merchant: 'Żabka',
    notes: 'lunch',
    categoryId: 'cat-food',
    receiptImage: null,
    receiptMimeType: null,
    items: [],
    expenseTags: [{ tagId: 'tag-1' }],
    projectExpenses: [{ projectId: 'proj-1' }],
  };

  const expenseUpdateMock = jest.fn().mockResolvedValue({});
  const expenseTagUpsertMock = jest.fn().mockResolvedValue({});
  const projectExpenseUpsertMock = jest.fn().mockResolvedValue({});
  const expenseItemUpdateManyMock = jest.fn().mockResolvedValue({});

  const tx: any = {
    installmentPayment: { updateMany: jest.fn() },
    expense: {
      findFirst: jest.fn()
        .mockResolvedValueOnce(keepRow)
        .mockResolvedValueOnce(mergeRow),
      update: expenseUpdateMock,
    },
    expenseTag: { upsert: expenseTagUpsertMock },
    projectExpense: { upsert: projectExpenseUpsertMock, updateMany: jest.fn().mockResolvedValue({}) },
    expenseDocument: { updateMany: jest.fn().mockResolvedValue({}) },
    expenseItem: { updateMany: expenseItemUpdateManyMock },
    expenseReceiptPart: {
      deleteMany: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({}),
    },
  };

  const prisma: any = {
    $transaction: jest.fn(async (cb: any) => cb(tx)),
  };

  const cacheService: any = {
    incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  };
  const anomalyService: any = { dismissForExpense: jest.fn().mockResolvedValue(undefined) };
  const service = new ExpenseCrossAccountService(prisma, anomalyService, cacheService);
  return { service, prisma, tx, anomalyService, expenseUpdateMock, expenseTagUpsertMock, projectExpenseUpsertMock, expenseItemUpdateManyMock };
}

describe('mergeExpenses (Tier 2)', () => {
  it('soft-deletes the secondary and bumps syncVersion, returns keptId/mergedId', async () => {
    const { service, anomalyService, expenseUpdateMock } = makeMergeService();
    const result = await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    expect(result).toEqual({ keptId: 'keep-1', mergedId: 'merge-1' });
    // merge-1 should be soft-deleted
    const deleteCall = expenseUpdateMock.mock.calls.find((c: any) => c[0].where.id === 'merge-1');
    expect(deleteCall[0].data.isDeleted).toBe(true);
    expect(deleteCall[0].data.syncVersion).toEqual({ increment: 1 });
    // keep-1 should have syncVersion bumped
    const keepCall = expenseUpdateMock.mock.calls.find((c: any) => c[0].where.id === 'keep-1');
    expect(keepCall[0].data.syncVersion).toEqual({ increment: 1 });
    // the soft-deleted (merged) row's stale anomaly alert must be dismissed
    expect(anomalyService.dismissForExpense).toHaveBeenCalledWith('acc-1', 'merge-1');
  });

  it('gap-fills merchant, notes, categoryId from the merged row into the survivor when survivor lacks them', async () => {
    const { service, expenseUpdateMock } = makeMergeService();
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    const keepCall = expenseUpdateMock.mock.calls.find((c: any) => c[0].where.id === 'keep-1');
    expect(keepCall[0].data.merchant).toBe('Żabka');
    expect(keepCall[0].data.notes).toBe('lunch');
    expect(keepCall[0].data.categoryId).toBe('cat-food');
  });

  it('does NOT overwrite survivor fields that already have values (gap-fill only)', async () => {
    const { service, expenseUpdateMock } = makeMergeService({
      keepRow: {
        id: 'keep-1', accountId: 'acc-1',
        merchant: 'Existing', notes: 'existing note', categoryId: 'cat-existing',
        receiptImage: null, receiptMimeType: null, items: [], expenseTags: [], projectExpenses: [],
      },
    });
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    const keepCall = expenseUpdateMock.mock.calls.find((c: any) => c[0].where.id === 'keep-1');
    // These fields were NOT in carriedFields because the survivor already had them.
    expect(keepCall[0].data.merchant).toBeUndefined();
    expect(keepCall[0].data.notes).toBeUndefined();
    expect(keepCall[0].data.categoryId).toBeUndefined();
  });

  it('unions tags from the merged row onto the survivor', async () => {
    const { service, expenseTagUpsertMock } = makeMergeService();
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    expect(expenseTagUpsertMock).toHaveBeenCalledWith(
      expect.objectContaining({ create: { expenseId: 'keep-1', tagId: 'tag-1' } }),
    );
  });

  it('carries over project association from merged row to survivor', async () => {
    const { service, projectExpenseUpsertMock } = makeMergeService();
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    expect(projectExpenseUpsertMock).toHaveBeenCalledWith(
      expect.objectContaining({ create: { projectId: 'proj-1', expenseId: 'keep-1' } }),
    );
  });

  describe('project choice', () => {
    const keepWithProject = {
      id: 'keep-1', accountId: 'acc-1', merchant: 'x', notes: 'n', categoryId: 'c',
      receiptImage: null, receiptMimeType: null, items: [], expenseTags: [],
      projectExpenses: [{ projectId: 'proj-keep' }],
    };

    it('a forced project replaces the survivor\'s, so the expense stays in one', async () => {
      const { service, tx, projectExpenseUpsertMock } = makeMergeService({ keepRow: keepWithProject });
      await service.mergeExpenses('acc-1', 'user-1', {
        keepId: 'keep-1', mergeId: 'merge-1', fieldChoices: { projectId: true },
      });
      expect(tx.projectExpense.updateMany).toHaveBeenCalledWith({
        where: { expenseId: 'keep-1', isDeleted: false, projectId: { notIn: ['proj-1'] } },
        data: { isDeleted: true },
      });
      expect(projectExpenseUpsertMock).toHaveBeenCalledTimes(1);
    });

    it('without the choice the survivor keeps its own project', async () => {
      const { service, tx, projectExpenseUpsertMock } = makeMergeService({ keepRow: keepWithProject });
      await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
      expect(tx.projectExpense.updateMany).not.toHaveBeenCalled();
      expect(projectExpenseUpsertMock).not.toHaveBeenCalled();
    });
  });

  it('moves attached documents to the survivor', async () => {
    const { service, tx } = makeMergeService();
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    expect(tx.expenseDocument.updateMany).toHaveBeenCalledWith({
      where: { expenseId: 'merge-1' },
      data: { expenseId: 'keep-1' },
    });
  });

  it('carries over receipt line items from the merged row when the survivor has none', async () => {
    const { service, expenseItemUpdateManyMock } = makeMergeService({
      mergeRow: {
        id: 'merge-1', accountId: 'acc-1',
        merchant: null, notes: null, categoryId: null,
        receiptImage: null, receiptMimeType: null,
        items: [{ id: 'item-1' }, { id: 'item-2' }],
        expenseTags: [], projectExpenses: [],
      },
    });
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    expect(expenseItemUpdateManyMock).toHaveBeenCalledWith({
      where: { id: { in: ['item-1', 'item-2'] } },
      data: { expenseId: 'keep-1', syncVersion: { increment: 1 } },
    });
  });

  // Long receipt: when the merged row's receipt image (part 1) replaces the
  // survivor's, its parts 2..N come with it and the survivor's old parts go.
  it('carries the receipt parts with the receipt image, replacing the survivor parts', async () => {
    const { service, tx } = makeMergeService({
      mergeRow: {
        id: 'merge-1', accountId: 'acc-1', merchant: null, notes: null, categoryId: null,
        receiptImage: Buffer.from('p1'), receiptMimeType: 'image/jpeg',
        items: [], expenseTags: [], projectExpenses: [],
      },
    });
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    expect(tx.expenseReceiptPart.deleteMany).toHaveBeenCalledWith({ where: { expenseId: 'keep-1' } });
    expect(tx.expenseReceiptPart.updateMany).toHaveBeenCalledWith({
      where: { expenseId: 'merge-1' },
      data: { expenseId: 'keep-1' },
    });
    const del = tx.expenseReceiptPart.deleteMany.mock.invocationCallOrder[0];
    const move = tx.expenseReceiptPart.updateMany.mock.invocationCallOrder[0];
    expect(del).toBeLessThan(move);
  });

  it('leaves receipt parts alone when the survivor keeps its own receipt image', async () => {
    const { service, tx } = makeMergeService({
      keepRow: {
        id: 'keep-1', accountId: 'acc-1', merchant: 'x', notes: null, categoryId: null,
        receiptImage: Buffer.from('k1'), receiptMimeType: 'image/jpeg',
        items: [], expenseTags: [], projectExpenses: [],
      },
      mergeRow: {
        id: 'merge-1', accountId: 'acc-1', merchant: null, notes: null, categoryId: null,
        receiptImage: Buffer.from('m1'), receiptMimeType: 'image/jpeg',
        items: [], expenseTags: [], projectExpenses: [],
      },
    });
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    expect(tx.expenseReceiptPart.deleteMany).not.toHaveBeenCalled();
    expect(tx.expenseReceiptPart.updateMany).not.toHaveBeenCalled();
  });

  it('does NOT move line items when the survivor already has its own', async () => {
    const { service, expenseItemUpdateManyMock } = makeMergeService({
      keepRow: {
        id: 'keep-1', accountId: 'acc-1',
        merchant: 'Existing', notes: null, categoryId: null,
        receiptImage: null, receiptMimeType: null,
        items: [{ id: 'item-keep' }],
        expenseTags: [], projectExpenses: [],
      },
      mergeRow: {
        id: 'merge-1', accountId: 'acc-1',
        merchant: null, notes: null, categoryId: null,
        receiptImage: null, receiptMimeType: null,
        items: [{ id: 'item-merge' }],
        expenseTags: [], projectExpenses: [],
      },
    });
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'keep-1', mergeId: 'merge-1' });
    expect(expenseItemUpdateManyMock).not.toHaveBeenCalled();
  });

  it('resolves keepId and mergeId by clientId (the OR:[{id},{clientId}] pattern)', async () => {
    const { service, tx } = makeMergeService();
    await service.mergeExpenses('acc-1', 'user-1', { keepId: 'client-keep', mergeId: 'client-merge' });
    const [keepCall, mergeCall] = (tx.expense.findFirst as jest.Mock).mock.calls;
    expect(keepCall[0].where.OR).toEqual([{ id: 'client-keep' }, { clientId: 'client-keep' }]);
    expect(mergeCall[0].where.OR).toEqual([{ id: 'client-merge' }, { clientId: 'client-merge' }]);
  });

  it('throws BadRequestException when keepId === mergeId', async () => {
    const { service } = makeMergeService();
    await expect(service.mergeExpenses('acc-1', 'user-1', { keepId: 'same', mergeId: 'same' }))
      .rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when the keep expense is not found (cross-account safety)', async () => {
    const tx: any = {
      expense: {
        findFirst: jest.fn().mockResolvedValue(null), // nothing found
        update: jest.fn(),
      },
      expenseTag: { upsert: jest.fn() },
      projectExpense: { upsert: jest.fn() },
    };
    const prisma: any = { $transaction: jest.fn(async (cb: any) => cb(tx)) };
    const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn(), del: jest.fn() };
    const service = new ExpenseCrossAccountService(prisma, {} as any, cacheService);
    await expect(service.mergeExpenses('acc-1', 'user-1', { keepId: 'other-acc-expense', mergeId: 'merge-1' }))
      .rejects.toThrow(NotFoundException);
    // The update must never have been called — nothing should be mutated.
    expect(tx.expense.update).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// moveToAccount
// ---------------------------------------------------------------------------

// Move an expense to another account. The caller is already a non-viewer member of the
// SOURCE account (AccountContextGuard + ViewerBlockGuard); the service validates the
// TARGET membership/role, remaps the category by name, and drops account-scoped links.
describe('ExpenseCrossAccountService.moveToAccount', () => {
  function makeService(opts: {
    expense?: any;
    targetMember?: { role: string } | null;
    sourceCategoryName?: string | null;
    targetCategoryMatch?: { id: string } | null;
    clientIdClash?: { id: string } | null;
    externalRefTwin?: { id: string; isDeleted: boolean } | null;
    items?: any[];
    productRules?: any;
  }) {
    const tx = {
      expenseTag: { updateMany: jest.fn().mockResolvedValue({}) },
      projectExpense: { updateMany: jest.fn().mockResolvedValue({}) },
      expenseCategorySplit: { updateMany: jest.fn().mockResolvedValue({}) },
      tripExpenseShare: { deleteMany: jest.fn().mockResolvedValue({}) },
      expenseChild: { updateMany: jest.fn().mockResolvedValue({}) },
      expense: { update: jest.fn().mockResolvedValue({}) },
      expenseItem: { updateMany: jest.fn().mockResolvedValue({}) },
      expenseReceiptPart: { deleteMany: jest.fn(), updateMany: jest.fn() },
    };
    const expense =
      opts.expense === undefined
        ? { id: 'srv-1', clientId: 'cli-1', categoryId: 'cat-src', encryptedPayload: null }
        : opts.expense;
    const prisma: any = {
      expense: {
        findFirst: jest
          .fn()
          // first call resolves the source expense; later ones are the target-account
          // externalRef twin check and the clientId clash check, told apart by their where.
          .mockImplementation(async ({ where }: any) => {
            if (where.accountId === 'acc-src') return expense;
            if ('externalRef' in where) return opts.externalRefTwin ?? null;
            return opts.clientIdClash ?? null;
          }),
        update: jest.fn().mockResolvedValue({}),
      },
      expenseItem: { findMany: jest.fn().mockResolvedValue(opts.items ?? []) },
      accountMember: {
        findUnique: jest.fn().mockResolvedValue(
          opts.targetMember === undefined ? { role: 'editor' } : opts.targetMember,
        ),
      },
      category: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            opts.sourceCategoryName === undefined ? { name: 'Food' } : { name: opts.sourceCategoryName },
          ),
        findFirst: jest
          .fn()
          .mockResolvedValue(opts.targetCategoryMatch === undefined ? { id: 'cat-dst' } : opts.targetCategoryMatch),
      },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };
    const cacheService: any = {
      incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    const anomalyService: any = { dismissForExpense: jest.fn().mockResolvedValue(undefined) };
    const service = new ExpenseCrossAccountService(prisma, anomalyService, cacheService, opts.productRules);
    return { service, prisma, tx };
  }

  it('refuses to move another member\'s private expense with a 403', async () => {
    const { service, prisma } = makeService({
      expense: { id: 'srv-1', clientId: 'cli-1', categoryId: null, encryptedPayload: null, isPrivate: true, userId: 'author' },
    });
    await privacyStorage.run({ viewerId: 'partner', actorId: 'partner' }, async () => {
      await expect(
        service.moveToAccount('acc-src', 'partner', 'cli-1', { targetAccountId: 'acc-dst' }),
      ).rejects.toThrow(ForbiddenException);
    });
    expect(prisma.expense.findFirst.mock.calls[0][0].select).toMatchObject({ isPrivate: true, userId: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('reassigns accountId, remaps category by name, and drops account-scoped links', async () => {
    const { service, tx } = makeService({});

    const res = await service.moveToAccount('acc-src', 'user-1', 'cli-1', {
      targetAccountId: 'acc-dst',
    });

    expect(res).toEqual({ id: 'srv-1', accountId: 'acc-dst', categoryId: 'cat-dst' });

    const upd = tx.expense.update.mock.calls[0][0];
    expect(upd.where).toEqual({ id: 'srv-1' });
    expect(upd.data.accountId).toBe('acc-dst');
    expect(upd.data.categoryId).toBe('cat-dst');
    expect(upd.data.syncVersion).toEqual({ increment: 1 });

    // Account-scoped associations are severed.
    expect(tx.expenseTag.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.projectExpense.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.expenseCategorySplit.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.tripExpenseShare.deleteMany).toHaveBeenCalledTimes(1);
  });

  // Long receipt: parts hang off the expense row (FK expenseId), and the move
  // updates that same row in place — so they travel with it untouched.
  it('cross-account move keeps receipt parts: same row id, parts never deleted or re-pointed', async () => {
    const { service, tx } = makeService({});
    const res = await service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' });
    expect(res.id).toBe('srv-1');
    expect(tx.expense.update.mock.calls[0][0].where).toEqual({ id: 'srv-1' });
    expect(tx.expenseReceiptPart.deleteMany).not.toHaveBeenCalled();
    expect(tx.expenseReceiptPart.updateMany).not.toHaveBeenCalled();
  });

  it("drops child attribution — whole-expense links and line childIds point at the source account's children", async () => {
    const { service, tx } = makeService({});

    await service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' });

    expect(tx.expenseChild.updateMany).toHaveBeenCalledWith({
      where: { expenseId: 'srv-1', isDeleted: false },
      data: { isDeleted: true, syncVersion: { increment: 1 } },
    });
    expect(tx.expenseItem.updateMany).toHaveBeenCalledWith({
      where: { expenseId: 'srv-1', childId: { not: null } },
      data: { childId: null, syncVersion: { increment: 1 } },
    });
  });

  it('unlearns the product rules this expense taught the source account', async () => {
    const productRules = { forgetRules: jest.fn().mockResolvedValue(undefined) };
    const { service } = makeService({
      productRules,
      items: [
        { description: 'Chleb 450g', canonicalName: 'Chleb', categoryId: 'cat-build' },
        { description: '  ', canonicalName: 'Marchew', categoryId: 'cat-build' },
      ],
    });

    await service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' });
    await new Promise((r) => setImmediate(r));

    expect(productRules.forgetRules).toHaveBeenCalledWith('acc-src', [
      { ruleKey: 'Chleb 450g', categoryId: 'cat-build' },
      { ruleKey: 'Marchew', categoryId: 'cat-build' },
    ]);
  });

  it('remaps line-item categories by name into the target account, else nulls them', async () => {
    const { service, prisma, tx } = makeService({
      items: [
        { description: 'Chleb', canonicalName: 'Chleb', categoryId: 'item-cat-a' },
        { description: 'Mleko', canonicalName: 'Mleko', categoryId: 'item-cat-a' },
        { description: 'Szampon', canonicalName: 'Szampon', categoryId: 'item-cat-b' },
      ],
    });
    prisma.category.findUnique.mockImplementation(async ({ where }: any) => ({
      name: where.id === 'item-cat-a' ? 'Bread' : where.id === 'item-cat-b' ? 'Gone' : 'Food',
    }));
    prisma.category.findFirst.mockImplementation(async ({ where }: any) =>
      where.name.equals === 'Bread' ? { id: 'dst-bread' } : where.name.equals === 'Food' ? { id: 'cat-dst' } : null,
    );

    await service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' });

    // Only the category remaps; the child-attribution clear is pinned by its own test.
    const calls = tx.expenseItem.updateMany.mock.calls
      .map((c: any) => c[0])
      .filter((c: any) => 'categoryId' in c.data);
    expect(calls).toHaveLength(2);
    expect(calls.find((c: any) => c.where.categoryId === 'item-cat-a').data.categoryId).toBe('dst-bread');
    expect(calls.find((c: any) => c.where.categoryId === 'item-cat-b').data.categoryId).toBeNull();
    expect(calls.every((c: any) => c.where.expenseId === 'srv-1')).toBe(true);
  });

  it('clears the category when the target account has no same-named category', async () => {
    const { service, tx } = makeService({ targetCategoryMatch: null });

    const res = await service.moveToAccount('acc-src', 'user-1', 'cli-1', {
      targetAccountId: 'acc-dst',
    });

    expect(res.categoryId).toBeNull();
    expect(tx.expense.update.mock.calls[0][0].data.categoryId).toBeNull();
  });

  it('assigns a fresh non-null clientId when the target account already holds that clientId', async () => {
    // clientId is a required (non-nullable) column, so it must NOT be set to null on a
    // collision — that throws PrismaClientValidationError. A fresh unique id avoids both
    // the @@unique([accountId, clientId]) collision and the schema violation.
    const { service, tx } = makeService({ clientIdClash: { id: 'other' } });

    await service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' });

    const newClientId = tx.expense.update.mock.calls[0][0].data.clientId;
    expect(newClientId).toEqual(expect.any(String));
    expect(newClientId).not.toBeNull();
    expect(newClientId).not.toBe('cli-1');
    // UUID v4 shape
    expect(newClientId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  });

  it('refuses with 409 EXPENSE_ALREADY_IN_TARGET when the target already books the same bank transaction', async () => {
    // Production 2026-12-08: one bank push captured into two accounts; moving one copy onto
    // the other hit @@unique([accountId, externalRef]) and surfaced as an unhandled 500.
    const { service, tx } = makeService({
      expense: { id: 'srv-1', clientId: 'cli-1', externalRef: 'notif:abc', categoryId: null, encryptedPayload: null },
      externalRefTwin: { id: 'twin', isDeleted: false },
    });
    const err = await service
      .moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' })
      .catch((e) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect(err.getResponse()).toMatchObject({ code: 'EXPENSE_ALREADY_IN_TARGET' });
    expect(tx.expense.update).not.toHaveBeenCalled();
  });

  it('moves past a soft-deleted twin and drops its own externalRef', async () => {
    const { service, tx } = makeService({
      expense: { id: 'srv-1', clientId: 'cli-1', externalRef: 'notif:abc', categoryId: null, encryptedPayload: null },
      externalRefTwin: { id: 'twin', isDeleted: true },
    });
    await service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' });
    const data = tx.expense.update.mock.calls[0][0].data;
    expect(data.accountId).toBe('acc-dst');
    expect(data.externalRef).toBeNull();
  });

  it('keeps externalRef when the target has no row with it', async () => {
    const { service, tx } = makeService({
      expense: { id: 'srv-1', clientId: 'cli-1', externalRef: 'notif:abc', categoryId: null, encryptedPayload: null },
    });
    await service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' });
    expect(tx.expense.update.mock.calls[0][0].data).not.toHaveProperty('externalRef');
  });

  it('rejects moving to the same account', async () => {
    const { service, tx } = makeService({});
    await expect(
      service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-src' }),
    ).rejects.toThrow(BadRequestException);
    expect(tx.expense.update).not.toHaveBeenCalled();
  });

  it('rejects an encrypted expense (payload cannot decrypt under the target key)', async () => {
    const { service, tx } = makeService({
      expense: { id: 'srv-1', clientId: 'cli-1', categoryId: null, encryptedPayload: 'enc' },
    });
    await expect(
      service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' }),
    ).rejects.toThrow(BadRequestException);
    expect(tx.expense.update).not.toHaveBeenCalled();
  });

  it('rejects a budget-mirror share row and a linked group cash leg (ABA-660)', async () => {
    for (const expense of [
      { id: 'srv-1', clientId: 'cli-1', categoryId: null, encryptedPayload: null, source: 'group', groupCashLink: null },
      { id: 'srv-1', clientId: 'cli-1', categoryId: null, encryptedPayload: null, source: 'notification', groupCashLink: { id: 'l-1' } },
    ]) {
      const { service, tx } = makeService({ expense });
      await expect(
        service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' }),
      ).rejects.toMatchObject({ response: { code: 'EXPENSE_LINKED' } });
      expect(tx.expense.update).not.toHaveBeenCalled();
    }
  });

  it('rejects when the caller is not a member of the target account', async () => {
    const { service, tx } = makeService({ targetMember: null });
    await expect(
      service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' }),
    ).rejects.toThrow(ForbiddenException);
    expect(tx.expense.update).not.toHaveBeenCalled();
  });

  it('rejects when the caller is only a viewer of the target account', async () => {
    const { service, tx } = makeService({ targetMember: { role: 'viewer' } });
    await expect(
      service.moveToAccount('acc-src', 'user-1', 'cli-1', { targetAccountId: 'acc-dst' }),
    ).rejects.toThrow(ForbiddenException);
    expect(tx.expense.update).not.toHaveBeenCalled();
  });

  it('throws NotFound when the expense is missing from the source account', async () => {
    const { service, tx } = makeService({ expense: null });
    await expect(
      service.moveToAccount('acc-src', 'user-1', 'nope', { targetAccountId: 'acc-dst' }),
    ).rejects.toThrow(NotFoundException);
    expect(tx.expense.update).not.toHaveBeenCalled();
  });
});
