import { ExpenseBulkService } from './expense-bulk.service';

// Regression for the bulk-delete bug: the mobile client uses local `clientId`s as
// its expense ids (offline-first), so bulkUpdate must resolve `ids` against BOTH the
// server PK `id` AND `clientId`. Matching only on `id` silently no-ops bulk
// delete/recategorize/tag for every synced (device-created) expense.
describe('ExpenseBulkService.bulkUpdate id resolution', () => {
  function makeService(
    findManyResult: Array<{ id: string }>,
    tagFindManyResult: Array<{ id: string }> = [],
    existingLinks: Array<{ expenseId: string; tagId: string; isDeleted: boolean }> = [],
  ) {
    const tx = {
      expense: { updateMany: jest.fn().mockResolvedValue({ count: findManyResult.length }) },
      tag: { findMany: jest.fn().mockResolvedValue(tagFindManyResult), update: jest.fn().mockResolvedValue({}) },
      expenseTag: {
        upsert: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue(existingLinks),
      },
    };
    const prisma: any = {
      expense: { findMany: jest.fn().mockResolvedValue(findManyResult) },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };
    const cacheService: any = {
      incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    const service = new ExpenseBulkService(prisma, cacheService);
    return { service, prisma, tx };
  }

  it('resolves ids by clientId as well as server id when soft-deleting', async () => {
    // Client sends local clientIds; the matching server PKs are different.
    const { service, prisma, tx } = makeService([{ id: 'server-1' }, { id: 'server-2' }]);

    const res = await service.bulkUpdate('acc-1', {
      ids: ['client-1', 'client-2'],
      isDeleted: true,
    });

    // Lookup must match BOTH id and clientId.
    const where = prisma.expense.findMany.mock.calls[0][0].where;
    expect(where.accountId).toBe('acc-1');
    expect(where.isDeleted).toBe(false);
    expect(where.OR).toEqual([
      { id: { in: ['client-1', 'client-2'] } },
      { clientId: { in: ['client-1', 'client-2'] } },
    ]);

    // The update must run on the RESOLVED server PKs and set isDeleted.
    expect(tx.expense.updateMany).toHaveBeenCalledTimes(1);
    const upd = tx.expense.updateMany.mock.calls[0][0];
    expect(upd.where.id.in).toEqual(['server-1', 'server-2']);
    expect(upd.data.isDeleted).toBe(true);

    expect(res).toEqual({ updated: 2, complete: true });
  });

  it('returns {updated:0} and performs no update when nothing matches', async () => {
    const { service, tx } = makeService([]);

    const res = await service.bulkUpdate('acc-1', { ids: ['unknown'], isDeleted: true });

    expect(res).toEqual({ updated: 0, complete: false });
    expect(tx.expense.updateMany).not.toHaveBeenCalled();
  });

  it('says the edit is incomplete when a tag is not known here', async () => {
    const known = makeService([{ id: 'e1' }], [{ id: 't1' }]);
    await expect(known.service.bulkUpdate('acc-1', { ids: ['e1'], tagIds: ['t1'] })).resolves.toEqual({ updated: 1, complete: true });
    const partly = makeService([{ id: 'e1' }], [{ id: 't1' }]);
    await expect(partly.service.bulkUpdate('acc-1', { ids: ['e1'], tagIds: ['t1', 'offline-tag'] })).resolves.toEqual({ updated: 1, complete: false });
  });

  it('resolves tagIds by clientId and links the resolved server ids', async () => {
    // Both the expense ids and tag ids arrive as mobile clientIds.
    const { service, tx } = makeService(
      [{ id: 'server-exp-1' }], // resolved expense PK
      [{ id: 'server-tag-1' }], // resolved tag PK
    );

    await service.bulkUpdate('acc-1', { ids: ['client-exp-1'], tagIds: ['client-tag-1'] });

    // Tag lookup must resolve by id OR clientId.
    const tagWhere = tx.tag.findMany.mock.calls[0][0].where;
    expect(tagWhere.accountId).toBe('acc-1');
    expect(tagWhere.OR).toEqual([
      { id: { in: ['client-tag-1'] } },
      { clientId: { in: ['client-tag-1'] } },
    ]);

    // The junction row must use the RESOLVED server PKs, not the client ids.
    expect(tx.expenseTag.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: { expenseId: 'server-exp-1', tagId: 'server-tag-1' } }),
    );
  });
});

describe('ExpenseBulkService.bulkUpdate tag usageCount', () => {
  const run = (links: Array<{ expenseId: string; tagId: string; isDeleted: boolean }>) => {
    // makeService is scoped to the first describe; rebuild the same shape here.
    const tx = {
      expense: { updateMany: jest.fn().mockResolvedValue({}) },
      tag: { findMany: jest.fn().mockResolvedValue([{ id: 't1' }]), update: jest.fn().mockResolvedValue({}) },
      expenseTag: { upsert: jest.fn().mockResolvedValue({}), findMany: jest.fn().mockResolvedValue(links) },
    };
    const prisma: any = {
      expense: { findMany: jest.fn().mockResolvedValue([{ id: 'e1' }, { id: 'e2' }, { id: 'e3' }]) },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };
    const cache: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn(), del: jest.fn() };
    return { service: new ExpenseBulkService(prisma, cache), tx };
  };

  it('increments by new links only: live skipped, soft-deleted re-activated once, missing created', async () => {
    const { service, tx } = run([
      { expenseId: 'e1', tagId: 't1', isDeleted: false },
      { expenseId: 'e2', tagId: 't1', isDeleted: true },
    ]);
    await service.bulkUpdate('acc', { ids: ['e1', 'e2', 'e3'], tagIds: ['t1'] });
    expect(tx.expenseTag.upsert).toHaveBeenCalledTimes(2);
    expect(tx.tag.update).toHaveBeenCalledWith({ where: { id: 't1' }, data: { usageCount: { increment: 2 } } });
  });

  it('does not touch usageCount when every link is already live', async () => {
    const { service, tx } = run(['e1', 'e2', 'e3'].map((expenseId) => ({ expenseId, tagId: 't1', isDeleted: false })));
    await service.bulkUpdate('acc', { ids: ['e1', 'e2', 'e3'], tagIds: ['t1'] });
    expect(tx.expenseTag.upsert).not.toHaveBeenCalled();
    expect(tx.tag.update).not.toHaveBeenCalled();
  });
});

describe('ExpenseBulkService.bulkUpdate merchant-rule learning', () => {
  function make(owned: Array<{ id: string; merchant: string | null }>) {
    const tx = { expense: { updateMany: jest.fn().mockResolvedValue({ count: owned.length }) } };
    const prisma: any = {
      expense: { findMany: jest.fn().mockResolvedValue(owned) },
      category: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue({ id: 'cat-1' }),
        findUnique: jest.fn().mockResolvedValue({ id: 'cat-1', accountId: 'acc' }),
      },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };
    const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn(), del: jest.fn() };
    const merchantRules: any = { upsertRule: jest.fn().mockResolvedValue(undefined) };
    return { service: new ExpenseBulkService(prisma, cacheService, merchantRules), merchantRules };
  }

  it('upserts one rule per distinct non-empty merchant when a category is set', async () => {
    const { service, merchantRules } = make([
      { id: 'e1', merchant: 'OBI' },
      { id: 'e2', merchant: ' obi ' },
      { id: 'e3', merchant: null },
      { id: 'e4', merchant: 'Castorama' },
    ]);
    await service.bulkUpdate('acc', { ids: ['e1', 'e2', 'e3', 'e4'], categoryId: 'cat-1' });
    await new Promise((r) => setImmediate(r));
    const calls = merchantRules.upsertRule.mock.calls.map((c: any[]) => c.slice(1));
    expect(calls).toEqual([['obi', 'cat-1'], ['castorama', 'cat-1']]);
  });

  it('learns nothing when clearing a category or deleting', async () => {
    const { service, merchantRules } = make([{ id: 'e1', merchant: 'OBI' }]);
    await service.bulkUpdate('acc', { ids: ['e1'], categoryId: null });
    await service.bulkUpdate('acc', { ids: ['e1'], isDeleted: true });
    expect(merchantRules.upsertRule).not.toHaveBeenCalled();
  });
});

describe('ExpenseBulkService.markCleared (ABA-944)', () => {
  it('ticks only the given rows, by id or clientId, scoped to the account', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 2 });
    const service = new ExpenseBulkService({ expense: { updateMany } } as any, {} as any);

    const res = await service.markCleared('acc-1', ['srv-1', 'local-2'], true);

    expect(res).toEqual({ updated: 2 });
    const arg = updateMany.mock.calls[0][0];
    expect(arg.where).toMatchObject({ accountId: 'acc-1', isDeleted: false, isPlanned: false, isCleared: false });
    expect(arg.where.OR).toEqual([{ id: { in: ['srv-1', 'local-2'] } }, { clientId: { in: ['srv-1', 'local-2'] } }]);
    expect(arg.where.date).toBeUndefined();
    expect(arg.data).toMatchObject({ isCleared: true, syncVersion: { increment: 1 } });
  });

  it('un-checking targets the checked rows', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const service = new ExpenseBulkService({ expense: { updateMany } } as any, {} as any);
    await service.markCleared('acc-1', ['a'], false);
    expect(updateMany.mock.calls[0][0].where.isCleared).toBe(true);
  });

  it('does nothing for an empty list', async () => {
    const updateMany = jest.fn();
    const service = new ExpenseBulkService({ expense: { updateMany } } as any, {} as any);
    expect(await service.markCleared('acc-1', [], true)).toEqual({ updated: 0 });
    expect(updateMany).not.toHaveBeenCalled();
  });
});

describe('ExpenseBulkService.bulkUpdate project', () => {
  function makeService(project: { id: string } | null) {
    const tx = {
      expense: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      projectExpense: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };
    const prisma: any = {
      expense: { findMany: jest.fn().mockResolvedValue([{ id: 'e1' }, { id: 'e2' }]) },
      project: { findFirst: jest.fn().mockResolvedValue(project) },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };
    const cacheService: any = {
      incr: jest.fn().mockResolvedValue(1),
      delByPrefix: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };
    return { service: new ExpenseBulkService(prisma, cacheService), prisma, tx };
  }

  it('moves the rows to a project resolved by clientId inside the account', async () => {
    const { service, prisma, tx } = makeService({ id: 'p-server' });

    await service.bulkUpdate('acc-1', { ids: ['c1', 'c2'], projectId: 'p-client' });

    expect(prisma.project.findFirst.mock.calls[0][0].where).toEqual({
      accountId: 'acc-1',
      isDeleted: false,
      OR: [{ id: 'p-client' }, { clientId: 'p-client' }],
    });
    expect(tx.projectExpense.updateMany.mock.calls[0][0].where).toEqual({
      expenseId: { in: ['e1', 'e2'] },
      isDeleted: false,
      projectId: { not: 'p-server' },
    });
    expect(tx.projectExpense.createMany.mock.calls[0][0]).toEqual({
      data: [
        { projectId: 'p-server', expenseId: 'e1' },
        { projectId: 'p-server', expenseId: 'e2' },
      ],
      skipDuplicates: true,
    });
    expect(tx.projectExpense.updateMany.mock.calls[1][0].data).toEqual({ isDeleted: false });
  });

  it('removes every link when projectId is null', async () => {
    const { service, prisma, tx } = makeService(null);

    await service.bulkUpdate('acc-1', { ids: ['c1', 'c2'], projectId: null });

    expect(prisma.project.findFirst).not.toHaveBeenCalled();
    expect(tx.projectExpense.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.projectExpense.updateMany.mock.calls[0][0].where).toEqual({
      expenseId: { in: ['e1', 'e2'] },
      isDeleted: false,
    });
    expect(tx.projectExpense.createMany).not.toHaveBeenCalled();
  });

  it('applies nothing for a project of another account', async () => {
    const { service, prisma } = makeService(null);

    await expect(
      service.bulkUpdate('acc-1', { ids: ['c1'], categoryId: null, projectId: 'foreign' }),
    ).rejects.toThrow('Project not found');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
