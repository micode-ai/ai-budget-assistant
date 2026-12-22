import { defer, firstValueFrom, from } from 'rxjs';
import { currentViewerId, privacyStorage, runExternalRefLookup, runRedacted } from './privacy-context';
import { PrivacyContextInterceptor } from './privacy-context.interceptor';
import { privateExpenseMiddleware } from './private-expense.middleware';

const row = () => ({
  id: 'e1',
  userId: 'author',
  isPrivate: true,
  amount: 500,
  merchant: 'Jeweller',
  description: 'ring',
  notes: 'for May',
  items: [{ description: 'gold ring' }],
});

async function run(viewer: string | undefined, params: any, result: unknown) {
  const next = jest.fn().mockResolvedValue(result);
  const out = await privacyStorage.run({ viewerId: viewer, actorId: viewer }, async () =>
    privateExpenseMiddleware()({ dataPath: [], runInTransaction: false, ...params }, next),
  );
  return { out: out as any, args: next.mock.calls[0][0].args };
}

const find = (args: any = {}) => ({ model: 'Expense', action: 'findMany', args });

describe('private expense middleware', () => {
  it('keeps the amount and drops the details for another member', async () => {
    const { out } = await run('partner', find(), [row()]);
    expect(out[0]).toMatchObject({
      amount: 500, merchant: null, notes: null, description: 'Private expense', items: [],
    });
  });

  it('shows the author their own row', async () => {
    const { out } = await run('author', find(), [row()]);
    expect(out[0]).toMatchObject({ merchant: 'Jeweller', description: 'ring' });
  });

  it('redacts when nobody is looking (bots, crons)', async () => {
    const { out } = await run(undefined, find(), [row()]);
    expect(out[0].merchant).toBeNull();
  });

  it('redacts an expense nested under another model, and removes the keys it added', async () => {
    const { out, args } = await run(
      'partner',
      { model: 'FuelLog', action: 'findMany', args: { include: { expense: { select: { merchant: true } } } } },
      [{ expense: { merchant: 'Shell', isPrivate: true, userId: 'author' } }],
    );
    expect(args.include.expense.select).toEqual({ merchant: true, isPrivate: true, userId: true });
    expect(out[0].expense).toEqual({ merchant: null });
  });

  it.each([
    ['a search', { where: { OR: [{ merchant: { contains: 'Jew' } }] } }],
    ['a relation filter', { where: { items: { some: { description: 'gold' } } } }],
    ['a sort', { orderBy: { merchant: 'asc' } }],
  ])('limits %s to rows the viewer may read', async (_name, query) => {
    const { args } = await run('partner', find(query), []);
    expect(args.where.AND).toContainEqual({ OR: [{ isPrivate: false }, { userId: 'partner' }] });
  });

  it('does not limit totals', async () => {
    const { args } = await run('partner', { model: 'Expense', action: 'aggregate', args: { where: { accountId: 'a' }, _sum: { amount: true } } }, {});
    expect(args.where).toEqual({ accountId: 'a' });
  });

  it('filters line items through their expense', async () => {
    const { args } = await run(undefined, { model: 'ExpenseItem', action: 'findMany', args: {} }, []);
    expect(args.where.AND).toEqual([{ expense: { is: { isPrivate: false } } }]);
  });

  it('narrows a single-row write to what the actor may change', async () => {
    const { args } = await run('partner', { model: 'Expense', action: 'update', args: { where: { id: 'e1' }, data: {} } }, null);
    expect(args.where).toEqual({ id: 'e1', AND: [{ OR: [{ isPrivate: false }, { userId: 'partner' }] }] });
  });

  it('runRedacted hides the author from their own row but keeps them as the writer', async () => {
    await privacyStorage.run({ viewerId: 'author', actorId: 'author' }, () =>
      runRedacted(async () => {
        expect(privacyStorage.getStore()).toEqual({ actorId: 'author' });
      }),
    );
  });

  it('the interceptor makes req.user the viewer of the handler', async () => {
    const context = {
      getType: () => 'http',
      switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1' } }) }),
    } as any;
    const handler = { handle: () => defer(() => from((async () => currentViewerId())())) };
    await expect(firstValueFrom(new PrivacyContextInterceptor().intercept(context, handler))).resolves.toBe('u1');
  });
});

describe('private expense middleware, bulk and child writes', () => {
  const author = { OR: [{ isPrivate: false }, { userId: 'partner' }] };

  it('keeps a bulk delete off another member\'s private rows', async () => {
    const { args } = await run('partner', { model: 'Expense', action: 'updateMany', args: { where: { importBatchId: 'b' }, data: { isDeleted: true } } }, { count: 0 });
    expect(args.where.AND).toContainEqual(author);
  });

  it('lets a category merge move every row', async () => {
    const where = { categoryId: 'old' };
    for (const model of ['Expense', 'ExpenseItem', 'ExpenseCategorySplit']) {
      const { args } = await run('partner', { model, action: 'updateMany', args: { where, data: { categoryId: 'new' } } }, { count: 1 });
      expect(args.where).toEqual(where);
    }
  });

  it('refuses a child removal on somebody else\'s private expense', async () => {
    const { args } = await run('partner', { model: 'ExpenseCategorySplit', action: 'updateMany', args: { where: { id: 's' }, data: { isDeleted: true } } }, { count: 0 });
    expect(args.where.AND).toEqual([{ expense: { is: author } }]);
  });
});

describe('private expense middleware, review findings', () => {
  const author = { OR: [{ isPrivate: false }, { userId: 'partner' }] };
  const bulk = (args: any) => run('partner', { model: 'Expense', action: 'updateMany', args }, { count: 1 });

  it('does not narrow the real category merge, which skips encrypted rows', async () => {
    const where = { accountId: 'a', categoryId: 'old', encryptedPayload: null };
    const { args } = await bulk({ where, data: { categoryId: 'new', updatedAt: new Date() } });
    expect(args.where).toEqual(where);
  });

  it('lets a parent be touched when its hidden children moved', async () => {
    const where = { OR: [{ items: { some: { categoryId: 'old' } } }], accountId: 'a' };
    expect((await bulk({ where, data: { updatedAt: new Date() } })).args.where).toEqual(where);
  });

  it('still narrows a merchant rule applied to history', async () => {
    const { args } = await bulk({ where: { merchant: 'Jeweller' }, data: { categoryId: 'new' } });
    expect(args.where.AND).toContainEqual(author);
  });

  it('an import duplicate check finds a hidden ref and nothing else', async () => {
    const params = { ...find({ where: { externalRef: { in: ['r1'] } } }), dataPath: [], runInTransaction: false } as any;
    const next = jest.fn().mockResolvedValue([{ ...row(), externalRef: 'r1' }]);
    const out: any = await privacyStorage.run({ viewerId: 'partner', actorId: 'partner' }, () =>
      runExternalRefLookup(() => privateExpenseMiddleware()(params, next) as Promise<any>),
    );
    expect(next.mock.calls[0][0].args.where).toEqual({ externalRef: { in: ['r1'] } });
    expect(out[0]).toMatchObject({ externalRef: 'r1', merchant: null, notes: null, items: [] });
    expect((await run('partner', find({ where: { externalRef: 'r1' } }), [])).args.where.AND).toContainEqual(author);
  });
});
