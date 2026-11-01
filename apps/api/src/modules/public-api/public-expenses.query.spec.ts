import type { PrismaService } from '../../database/prisma.service';
import { decodeCursor, encodeCursor } from './cursor.util';
import { PublicApiError } from './public-api-error';
import { getPublicExpense, listPublicExpenses } from './public-expenses.query';

/**
 * A tiny in-memory evaluator for the subset of Prisma `where` this query emits on scalar
 * columns: equality, `lt`/`gte`/`lte`, `in`, `contains` (+ `mode: 'insensitive'`), `not: null`,
 * and `AND`/`OR`. Relation filters are not evaluated (the fixtures don't need them).
 */
type Row = Record<string, unknown>;
const cmp = (a: unknown, b: unknown) => {
  const av = a instanceof Date ? a.getTime() : (a as string);
  const bv = b instanceof Date ? b.getTime() : (b as string);
  return av < bv ? -1 : av > bv ? 1 : 0;
};
function matches(r: Row, where: Record<string, any>): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Row[]).every((w) => matches(r, w));
    if (key === 'OR') return (cond as Row[]).some((w) => matches(r, w));
    if (key === 'projectExpenses') return true;
    const v = r[key];
    if (cond === null || typeof cond !== 'object' || cond instanceof Date) return cmp(v, cond) === 0;
    return Object.entries(cond).every(([op, arg]) => {
      switch (op) {
        case 'lt':
          return cmp(v, arg) < 0;
        case 'gte':
          return cmp(v, arg) >= 0;
        case 'lte':
          return cmp(v, arg) <= 0;
        case 'in':
          return (arg as unknown[]).includes(v);
        case 'not':
          return arg === null ? v !== null && v !== undefined : cmp(v, arg) !== 0;
        case 'contains': {
          if (typeof v !== 'string') return false;
          return cond.mode === 'insensitive' ? v.toLowerCase().includes(String(arg).toLowerCase()) : v.includes(String(arg));
        }
        case 'mode':
          return true;
        default:
          throw new Error(`fake prisma: unsupported operator ${op}`);
      }
    });
  });
}

function fakePrisma(rows: Row[]) {
  const findMany = jest.fn(async (args: any) => {
    let out = rows.filter((r) => matches(r, args.where));
    if (args.orderBy) {
      const order: Array<Record<string, 'asc' | 'desc'>> = Array.isArray(args.orderBy) ? args.orderBy : [args.orderBy];
      out = [...out].sort((a, b) => {
        for (const o of order) {
          const [k, dir] = Object.entries(o)[0];
          const c = cmp(a[k], b[k]);
          if (c !== 0) return dir === 'desc' ? -c : c;
        }
        return 0;
      });
    }
    if (args.take !== undefined) out = out.slice(0, args.take);
    return out;
  });
  const findFirst = jest.fn(async (args: any) => (await findMany({ ...args, take: 1 }))[0] ?? null);
  return { prisma: { expense: { findMany, findFirst } } as unknown as PrismaService, findMany, findFirst };
}

const day = (d: string) => new Date(`${d}T00:00:00.000Z`);
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function expense(n: number, date: string, extra: Row = {}): Row {
  return {
    id: id(n),
    accountId: 'acc-1',
    date: day(date),
    isDeleted: false,
    isPlanned: false,
    merchant: null,
    description: null,
    notes: null,
    categoryId: null,
    receiptImage: null,
    ...extra,
  };
}

describe('listPublicExpenses', () => {
  it('excludes planned and deleted expenses and other accounts', async () => {
    const { prisma } = fakePrisma([
      expense(1, '2026-10-01'),
      expense(2, '2026-10-02', { isPlanned: true }),
      expense(3, '2026-10-03', { isDeleted: true }),
      expense(4, '2026-10-04', { accountId: 'acc-2' }),
    ]);
    const page = await listPublicExpenses(prisma, 'acc-1', {});
    expect(page.rows.map((r) => r.id)).toEqual([id(1)]);
    expect(page.hasMore).toBe(false);
    expect(page.nextCursor).toBeNull();
  });

  it('puts isPlanned:false in the query itself', async () => {
    const { prisma, findMany } = fakePrisma([]);
    await listPublicExpenses(prisma, 'acc-1', {});
    expect(findMany.mock.calls[0][0].where).toMatchObject({ accountId: 'acc-1', isDeleted: false, isPlanned: false });
  });

  it('merchant filter is a case-insensitive contains', async () => {
    const { prisma, findMany } = fakePrisma([
      expense(1, '2026-10-01', { merchant: 'BIEDRONKA 123' }),
      expense(2, '2026-10-02', { merchant: 'Lidl' }),
      expense(3, '2026-10-03', { merchant: 'biedronka' }),
    ]);
    const page = await listPublicExpenses(prisma, 'acc-1', { merchant: 'Biedronka' });
    expect(page.rows.map((r) => r.id)).toEqual([id(3), id(1)]);
    expect(findMany.mock.calls[0][0].where.merchant).toEqual({ contains: 'Biedronka', mode: 'insensitive' });
  });

  it('date range is inclusive', async () => {
    const { prisma } = fakePrisma([
      expense(1, '2026-09-30'),
      expense(2, '2026-10-01'),
      expense(3, '2026-10-31'),
      expense(4, '2026-11-01'),
    ]);
    const page = await listPublicExpenses(prisma, 'acc-1', { date_from: '2026-10-01', date_to: '2026-10-31' });
    expect(page.rows.map((r) => r.id)).toEqual([id(3), id(2)]);
  });

  it('orders date desc, id desc and keyset page 2 starts right after page 1 with equal dates', async () => {
    const rows = [
      expense(1, '2026-10-05'),
      expense(2, '2026-10-05'),
      expense(3, '2026-10-05'),
      expense(4, '2026-10-05'),
      expense(5, '2026-10-04'),
      expense(6, '2026-10-06'),
    ];
    const { prisma } = fakePrisma(rows);

    const p1 = await listPublicExpenses(prisma, 'acc-1', { limit: 3 });
    expect(p1.rows.map((r) => r.id)).toEqual([id(6), id(4), id(3)]);
    expect(p1.hasMore).toBe(true);
    expect(decodeCursor(p1.nextCursor!, 2)).toEqual(['2026-10-05', id(3)]);

    const p2 = await listPublicExpenses(prisma, 'acc-1', { limit: 3, cursor: p1.nextCursor! });
    expect(p2.rows.map((r) => r.id)).toEqual([id(2), id(1), id(5)]);
    expect(p2.hasMore).toBe(false);
    expect(p2.nextCursor).toBeNull();
  });

  it('defaults to 50 and fetches one extra row to know has_more', async () => {
    const { prisma, findMany } = fakePrisma([]);
    await listPublicExpenses(prisma, 'acc-1', {});
    expect(findMany.mock.calls[0][0].take).toBe(51);
  });

  it('keeps search and the cursor predicate both applied (AND, not a clobbered OR)', async () => {
    const { prisma } = fakePrisma([
      expense(1, '2026-10-01', { description: 'coffee' }),
      expense(2, '2026-10-02', { notes: 'Coffee beans' }),
      expense(3, '2026-10-03', { description: 'tea' }),
      expense(4, '2026-10-04', { description: 'COFFEE' }),
    ]);
    const p1 = await listPublicExpenses(prisma, 'acc-1', { search: 'coffee', limit: 1 });
    expect(p1.rows.map((r) => r.id)).toEqual([id(4)]);
    const p2 = await listPublicExpenses(prisma, 'acc-1', { search: 'coffee', limit: 5, cursor: p1.nextCursor! });
    expect(p2.rows.map((r) => r.id)).toEqual([id(2), id(1)]);
  });

  it('marks has_receipt from receiptImage IS NOT NULL without selecting the bytes', async () => {
    const { prisma, findMany } = fakePrisma([
      expense(1, '2026-10-01', { receiptImage: Buffer.from('x') }),
      expense(2, '2026-10-02'),
    ]);
    const page = await listPublicExpenses(prisma, 'acc-1', {});
    expect(page.rows.map((r) => [r.id, r.hasReceipt])).toEqual([
      [id(2), false],
      [id(1), true],
    ]);
    for (const call of findMany.mock.calls) {
      expect(JSON.stringify(call[0].select)).not.toContain('receiptImage');
    }
  });

  it.each([
    ['a non-date first part', encodeCursor(['yesterday', id(1)])],
    ['an impossible date', encodeCursor(['2026-02-30', id(1)])],
    ['an empty id', encodeCursor(['2026-10-01', ''])],
    ['garbage', '%%%'],
  ])('rejects a cursor with %s as invalid_cursor', async (_label, cursor) => {
    const { prisma } = fakePrisma([]);
    await expect(listPublicExpenses(prisma, 'acc-1', { cursor })).rejects.toMatchObject({ code: 'invalid_cursor' });
  });
});

describe('getPublicExpense', () => {
  it('matches the server id only and returns the row with items selected', async () => {
    const { prisma, findFirst } = fakePrisma([expense(1, '2026-10-01')]);
    const r = await getPublicExpense(prisma, 'acc-1', id(1));
    expect(r.id).toBe(id(1));
    expect(r.hasReceipt).toBe(false);
    const where = findFirst.mock.calls[0][0].where;
    expect(where).toEqual({ id: id(1), accountId: 'acc-1', isDeleted: false, isPlanned: false });
    expect(findFirst.mock.calls[0][0].select.items).toBeDefined();
  });

  it.each([
    ['planned', { isPlanned: true }],
    ['deleted', { isDeleted: true }],
    ['in another account', { accountId: 'acc-2' }],
  ])('404s an expense that is %s', async (_label, extra) => {
    const { prisma } = fakePrisma([expense(1, '2026-10-01', extra)]);
    const err = await getPublicExpense(prisma, 'acc-1', id(1)).catch((e) => e);
    expect(err).toBeInstanceOf(PublicApiError);
    expect(err.getStatus()).toBe(404);
    expect(err.code).toBe('not_found');
  });

  it('does not resolve by clientId', async () => {
    const { prisma } = fakePrisma([expense(1, '2026-10-01', { clientId: 'local-1' })]);
    await expect(getPublicExpense(prisma, 'acc-1', 'local-1')).rejects.toMatchObject({ code: 'not_found' });
  });
});
