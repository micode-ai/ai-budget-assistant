import { ContextHintsService } from './context-hints.service';

type Member = { role?: string; account: { id: string; encryptionTier: number; name?: string; tripStatus?: string | null } };

function make(opts: {
  tier?: number;
  memberships?: Member[];
  expenseHit?: boolean;
  incomeHit?: boolean;
  cached?: unknown;
  userCached?: boolean | null;
  user2Cached?: unknown;
  version?: number;
  mirrorIncomes?: unknown[];
  mirrorExpenses?: unknown[];
  visibleCategories?: unknown[];
  expenseUse?: { categoryId: string; _max: { date: Date } }[];
  splitUse?: { category_id: string; last_used: Date | null }[];
  allocations?: { categoryId: string }[];
  subCategories?: { categoryId: string }[];
  rules?: { categoryId: string }[];
  transfers?: unknown[];
  merchantGroups?: { accountId: string; merchant: string | null; _count: { _all: number }; _max: { date: Date | null } }[];
}) {
  const prisma: any = {
    account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: opts.tier ?? 0 }) },
    category: {
      findMany: jest.fn(async (args: any) =>
        args?.where?.OR
          ? (opts.visibleCategories ?? []) // the unused-categories read (system + account categories)
          : [
              { id: 'a', name: 'Cafe', type: 'expense' },
              { id: 'b', name: 'cafe', type: 'expense' },
            ],
      ),
    },
    accountMember: {
      findMany: jest.fn().mockResolvedValue(
        (opts.memberships ?? []).map((m) => ({
          role: m.role ?? 'owner',
          account: { name: m.account.id, tripStatus: null, ...m.account },
        })),
      ),
    },
    $queryRaw: jest.fn().mockResolvedValue(opts.splitUse ?? []),
    expense: {
      groupBy: jest.fn(async (args: any) =>
        args?.by?.includes('accountId') ? (opts.merchantGroups ?? []) : args?._max ? (opts.expenseUse ?? []) : [],
      ),
      findMany: jest.fn(async (args: any) => (args?.where?.amount ? (opts.mirrorExpenses ?? []) : [])),
      findFirst: jest.fn().mockResolvedValue(opts.expenseHit ? { id: 'e' } : null),
    },
    income: {
      groupBy: jest.fn().mockResolvedValue([]),
      findMany: jest.fn().mockResolvedValue(opts.mirrorIncomes ?? []),
      findFirst: jest.fn().mockResolvedValue(opts.incomeHit ? { id: 'i' } : null),
    },
    accountTransfer: { findMany: jest.fn().mockResolvedValue(opts.transfers ?? []) },
    expenseCategorySplit: { findMany: jest.fn().mockResolvedValue([]) },
    budgetCategory: { findMany: jest.fn().mockResolvedValue(opts.allocations ?? []) },
    userSubscription: {
      findMany: jest.fn(async (args: any) => (args?.where?.categoryId ? (opts.subCategories ?? []) : [])),
    },
    merchantCategoryRule: { findMany: jest.fn().mockResolvedValue(opts.rules ?? []) },
  };
  const cache: any = {
    get: jest.fn(async (k: string) =>
      k.startsWith('chat:ver:')
        ? (opts.version ?? 0)
        : k.startsWith('hints:user:')
          ? (opts.userCached ?? null)
          : k.startsWith('hints:user2:')
            ? (opts.user2Cached ?? null)
            : (opts.cached ?? null),
    ),
    set: jest.fn().mockResolvedValue(undefined),
  };
  return { svc: new ContextHintsService(prisma, cache), prisma, cache };
}

const user = { id: 'u1', currencyCode: 'USD' };
const range = { from: '2026-12-01', to: '2026-12-31', exclude: [] as string[] };
const other = (id: string, encryptionTier = 0, extra: { role?: string; tripStatus?: string | null } = {}): Member => ({
  role: extra.role,
  account: { id, encryptionTier, tripStatus: extra.tripStatus ?? null },
});
const ACCOUNT_KEY = (v: number) => `chat:hints:acc:v${v}:USD:{"v":2}`;
const rangeFindFirst = (prisma: any) =>
  prisma.expense.findFirst.mock.calls.map((c: any[]) => c[0]).find((a: any) => a.where.date);

describe('ContextHintsService', () => {
  it('returns no pairs on an encrypted account', async () => {
    const { svc, prisma } = make({ tier: 1 });
    const r = await svc.getHints('acc', user, range);
    expect(r.similarCategories).toEqual([]);
    expect(prisma.category.findMany).not.toHaveBeenCalled();
  });

  it('otherAccountsActive is true when another counted account has an expense in range', async () => {
    const { svc, prisma } = make({ memberships: [other('acc'), other('o1')], expenseHit: true });
    const r = await svc.getHints('acc', user, range);
    expect(r.otherAccountsActive).toBe(true);
    expect(rangeFindFirst(prisma).where.accountId).toEqual({ in: ['o1'] });
  });

  it('ignores excluded and tier-2 accounts for otherAccountsActive', async () => {
    const { svc, prisma } = make({
      memberships: [other('acc'), other('o1'), other('o2', 2)],
      expenseHit: true,
    });
    const r = await svc.getHints('acc', user, { ...range, exclude: ['o1'] });
    expect(r.otherAccountsActive).toBe(false);
    expect(rangeFindFirst(prisma)).toBeUndefined();
  });

  it('counts a tier-1 account, like the all-accounts total does', async () => {
    const { svc, prisma } = make({ memberships: [other('acc'), other('o1', 1)], expenseHit: true });
    const r = await svc.getHints('acc', user, range);
    expect(r.otherAccountsActive).toBe(true);
    expect(rangeFindFirst(prisma).where.accountId).toEqual({ in: ['o1'] });
  });

  it('does not share the user-part cache entry between two accounts', async () => {
    const { svc, cache } = make({ memberships: [other('accA'), other('accB')], expenseHit: true });
    await svc.getHints('accA', user, { ...range, exclude: ['x'] });
    await svc.getHints('accB', user, { ...range, exclude: ['x'] });
    const keys = cache.set.mock.calls.map((c: unknown[]) => c[0] as string).filter((k: string) => k.startsWith('hints:user:'));
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
    expect(keys[0]).toContain(':accA:');
    expect(keys[1]).toContain(':accB:');
  });

  it('keys the exclude list by a short stable hash, order-insensitive', async () => {
    const a = make({ memberships: [other('o1')] });
    await a.svc.getHints('acc', user, { ...range, exclude: ['z', 'a'] });
    const b = make({ memberships: [other('o1')] });
    await b.svc.getHints('acc', user, { ...range, exclude: ['a', 'z'] });
    const keyA = a.cache.set.mock.calls.find((c: unknown[]) => String(c[0]).startsWith('hints:user:'))[0] as string;
    const keyB = b.cache.set.mock.calls.find((c: unknown[]) => String(c[0]).startsWith('hints:user:'))[0] as string;
    expect(keyA).toBe(keyB);
    expect(keyA).toMatch(/^hints:user:u1:acc:2026-12-01:2026-12-31:[0-9a-f]{16}$/);
    expect(keyA).not.toContain('a,z');
  });

  it('serves the account part from cache keyed by the account version', async () => {
    const pairs = [{ sourceId: 'x', targetId: 'y', reason: 'sameName', sharedMerchants: [] }];
    const recurring = [{ merchant: 'N', merchantKey: 'n', amount: 1, currencyCode: 'USD', expenseIds: ['1', '2', '3'] }];
    const cached = { similarCategories: pairs, recurringCandidates: recurring, unusedCategories: [] };
    const { svc, prisma, cache } = make({ cached, version: 7 });
    const r = await svc.getHints('acc', user, range);
    expect(r.similarCategories).toEqual(pairs);
    expect(r.recurringCandidates).toEqual(recurring);
    expect(cache.get).toHaveBeenCalledWith(ACCOUNT_KEY(7));
    expect(prisma.category.findMany).not.toHaveBeenCalled();
  });

  it('computes and caches on a miss', async () => {
    const { svc, cache } = make({ version: 2 });
    const r = await svc.getHints('acc', user, range);
    expect(r.similarCategories).toHaveLength(1);
    expect(cache.set).toHaveBeenCalledWith(
      ACCOUNT_KEY(2),
      { similarCategories: r.similarCategories, recurringCandidates: [], unusedCategories: [] },
      600,
    );
  });

  it('is false for a missing range', async () => {
    const { svc, prisma } = make({ memberships: [other('o1')], expenseHit: true });
    const r = await svc.getHints('acc', user, { exclude: [] });
    expect(r.otherAccountsActive).toBe(false);
    // Only the range-free facts read memberships; no ranged query runs.
    expect(rangeFindFirst(prisma)).toBeUndefined();
  });

  it('serves the user part from cache and caches a miss for 600s', async () => {
    const hit = make({ userCached: true, memberships: [other('o1')] });
    expect((await hit.svc.getHints('acc', user, range)).otherAccountsActive).toBe(true);
    expect(rangeFindFirst(hit.prisma)).toBeUndefined();

    const miss = make({ memberships: [other('o1')], incomeHit: true });
    const r = await miss.svc.getHints('acc', user, { ...range, exclude: ['z', 'a'] });
    expect(r.otherAccountsActive).toBe(true);
    expect(miss.cache.set).toHaveBeenCalledWith(
      expect.stringMatching(/^hints:user:u1:acc:2026-12-01:2026-12-31:[0-9a-f]{16}$/),
      true,
      600,
    );
  });

  it('does not serve cached pairs once the account is encrypted', async () => {
    const { svc, cache } = make({ tier: 1, cached: [{ sourceId: 'x', targetId: 'y', reason: 'sameName', sharedMerchants: [] }] });
    const r = await svc.getHints('acc', user, range);
    expect(r.similarCategories).toEqual([]);
    expect(cache.get).not.toHaveBeenCalledWith(expect.stringContaining('chat:hints:'));
  });

  it('ignores a wave-1 array cached under the old key', async () => {
    const wave1 = [{ sourceId: 'a', targetId: 'b', reason: 'sameName', sharedMerchants: [] }];
    const { svc, cache } = make({ version: 3 });
    cache.get.mockImplementation(async (k: string) => (k === 'chat:hints:acc:v3:USD:{}' ? wave1 : k.startsWith('chat:ver:') ? 3 : null));
    const r = await svc.getHints('acc', user, range);
    expect(cache.get).toHaveBeenCalledWith(ACCOUNT_KEY(3));
    expect(cache.get).not.toHaveBeenCalledWith('chat:hints:acc:v3:USD:{}');
    expect(r.recurringCandidates).toEqual([]);
    expect(r.unusedCategories).toEqual([]);
    expect(Array.isArray(r.similarCategories)).toBe(true);
  });

  it('a malformed cached account part is a miss', async () => {
    const { svc, prisma, cache } = make({ cached: { similarCategories: [] } });
    const r = await svc.getHints('acc', user, range);
    expect(prisma.category.findMany).toHaveBeenCalled();
    expect(r.similarCategories).toHaveLength(1);
    expect(cache.set).toHaveBeenCalledWith(ACCOUNT_KEY(0), expect.objectContaining({ unusedCategories: [] }), 600);
  });

  it('returns no mirror pairs, recurring or unused categories on an encrypted account, before any cache read', async () => {
    const { svc, prisma, cache } = make({
      tier: 1,
      memberships: [other('acc', 1), other('o1')],
      expenseHit: true,
      cached: { similarCategories: [{ sourceId: 'x' }], recurringCandidates: [{ merchant: 'N' }], unusedCategories: [{ categoryId: 'c' }] },
      user2Cached: { mirrorPairs: [{ amount: 1 }], currentAccountHasTransactions: true, otherAccountsHaveTransactions: true },
    });
    const r = await svc.getHints('acc', user, range);
    expect(r.similarCategories).toEqual([]);
    expect(r.recurringCandidates).toEqual([]);
    expect(r.unusedCategories).toEqual([]);
    expect(r.mirrorPairs).toEqual([]);
    expect(r.otherAccountMerchants).toEqual([]);
    const keys = cache.get.mock.calls.map((c: unknown[]) => String(c[0]));
    expect(keys.some((k: string) => k.startsWith('chat:hints:') || k.startsWith('hints:user2:'))).toBe(false);
    expect(prisma.income.findMany).not.toHaveBeenCalled();
    // The two facts read no names, so they are still answered.
    expect(r.currentAccountHasTransactions).toBe(true);
    expect(r.otherAccountsHaveTransactions).toBe(true);
  });

  it('mirror pairs skip viewer, excluded, archived and encrypted accounts', async () => {
    const day = new Date('2026-11-10T00:00:00.000Z');
    const { svc, prisma } = make({
      memberships: [
        other('acc'),
        other('ok'),
        other('viewer', 0, { role: 'viewer' }),
        other('excl'),
        other('arch', 0, { tripStatus: 'archived' }),
        other('enc', 1),
      ],
      mirrorIncomes: [{ id: 'i1', clientId: 'ci1', accountId: 'ok', date: day, amount: 50, currencyCode: 'PLN', description: 'from acc' }],
      mirrorExpenses: [{ id: 'e1', clientId: 'ce1', accountId: 'acc', date: day, amount: 50, currencyCode: 'PLN', description: null }],
    });
    const r = await svc.getHints('acc', user, { ...range, exclude: ['excl'] });
    const incWhere = prisma.income.findMany.mock.calls[0][0].where;
    expect([...incWhere.accountId.in].sort()).toEqual(['acc', 'ok']);
    expect(incWhere).toMatchObject({ isDeleted: false, isDebt: false, isSplitReceivable: false, isDebtRepayment: false });
    expect(incWhere.NOT).toEqual({ clientId: { startsWith: 'transfer-income-' } });
    const expWhere = prisma.expense.findMany.mock.calls.find((c: any[]) => c[0].where.amount)[0].where;
    expect([...expWhere.accountId.in].sort()).toEqual(['acc', 'ok']);
    expect(expWhere).toMatchObject({ isPlanned: false, amount: { in: [50] }, currencyCode: { in: ['PLN'] } });
    // A shared-group share row (`source: 'group'`) belongs to the group's mirror: never paired, never deleted.
    expect(expWhere.source).toEqual({ not: 'group' });
    expect(r.mirrorPairs).toEqual([
      {
        expense: { id: 'e1', clientId: 'ce1', accountId: 'acc', accountName: 'acc', date: '2026-11-10', description: null },
        income: { id: 'i1', clientId: 'ci1', accountId: 'ok', accountName: 'ok', date: '2026-11-10', description: 'from acc' },
        amount: 50,
        currencyCode: 'PLN',
      },
    ]);
  });

  it('returns no mirror pairs when the current account itself is not eligible', async () => {
    const { svc, prisma } = make({ memberships: [other('acc', 0, { role: 'viewer' }), other('ok')] });
    const r = await svc.getHints('acc', user, range);
    expect(r.mirrorPairs).toEqual([]);
    expect(prisma.income.findMany).not.toHaveBeenCalled();
  });

  it('currentAccountHasTransactions and otherAccountsHaveTransactions ignore planned expenses', async () => {
    const { svc, prisma } = make({ memberships: [other('acc'), other('o1'), other('o2', 2)] });
    const r = await svc.getHints('acc', user, { exclude: [] });
    expect(r.currentAccountHasTransactions).toBe(false);
    expect(r.otherAccountsHaveTransactions).toBe(false);
    const expCalls = prisma.expense.findFirst.mock.calls.map((c: any[]) => c[0].where);
    expect(expCalls).toEqual(
      expect.arrayContaining([
        { accountId: 'acc', isDeleted: false, isPlanned: false },
        { accountId: { in: ['o1'] }, isDeleted: false, isPlanned: false },
      ]),
    );
    const incCalls = prisma.income.findFirst.mock.calls.map((c: any[]) => c[0].where);
    expect(incCalls).toEqual(expect.arrayContaining([{ accountId: 'acc', isDeleted: false }, { accountId: { in: ['o1'] }, isDeleted: false }]));
  });

  it('caches the range-free user part under hints:user2:{userId}:{accountId}:{excludeHash}', async () => {
    const { svc, cache } = make({ memberships: [other('acc'), other('o1')], incomeHit: true });
    const r = await svc.getHints('acc', user, { ...range, exclude: ['z', 'a'] });
    const call = cache.set.mock.calls.find((c: unknown[]) => String(c[0]).startsWith('hints:user2:'));
    expect(call[0]).toMatch(/^hints:user2:u1:acc:[0-9a-f]{16}$/);
    expect(call[1]).toEqual({
      mirrorPairs: [],
      otherAccountMerchants: [],
      currentAccountHasTransactions: true,
      otherAccountsHaveTransactions: true,
    });
    expect(call[2]).toBe(600);
    expect(r.currentAccountHasTransactions).toBe(true);
    // Same exclude hash as the range user part.
    const userKey = cache.set.mock.calls.find((c: unknown[]) => String(c[0]).startsWith('hints:user:'))[0] as string;
    expect(String(call[0]).split(':').pop()).toBe(userKey.split(':').pop());
  });

  it('serves a well-formed cached user2 part without touching Prisma for it', async () => {
    const cachedPart = {
      mirrorPairs: [],
      otherAccountMerchants: [],
      currentAccountHasTransactions: true,
      otherAccountsHaveTransactions: false,
    };
    const { svc, prisma } = make({ user2Cached: cachedPart });
    const r = await svc.getHints('acc', user, { exclude: [] });
    expect(r).toMatchObject(cachedPart);
    expect(prisma.accountMember.findMany).not.toHaveBeenCalled();
  });

  describe('other-account merchants (H15)', () => {
    const g = (accountId: string, merchant: string, n: number) => ({
      accountId,
      merchant,
      _count: { _all: n },
      _max: { date: new Date('2026-12-01') },
    });

    it('offers a merchant booked on another writable account', async () => {
      const { svc, prisma } = make({
        memberships: [other('acc'), other('fam')],
        merchantGroups: [g('fam', 'Biedronka', 5), g('acc', 'Lidl', 4)],
      });
      const r = await svc.getHints('acc', user, range);
      expect(r.otherAccountMerchants).toEqual([
        { merchantKey: 'biedronka', merchant: 'Biedronka', accountId: 'fam', accountName: 'fam' },
      ]);
      const args = prisma.expense.groupBy.mock.calls.map((c: any[]) => c[0]).find((a: any) => a.by.includes('accountId'));
      expect(args.where.accountId).toEqual({ in: ['acc', 'fam'] });
      expect(args.where).toMatchObject({ isDeleted: false, isPlanned: false, isDebt: false, isSplitReceivable: false });
    });

    it('leaves out viewer, encrypted and archived accounts, and is empty when the current one is a viewer', async () => {
      const { svc, prisma } = make({
        memberships: [other('acc'), other('v', 0, { role: 'viewer' }), other('e', 1), other('t', 0, { tripStatus: 'archived' })],
      });
      const r = await svc.getHints('acc', user, range);
      expect(r.otherAccountMerchants).toEqual([]);
      expect(prisma.expense.groupBy.mock.calls.some((c: any[]) => c[0].by.includes('accountId'))).toBe(false);

      const viewer = make({ memberships: [other('acc', 0, { role: 'viewer' }), other('fam')], merchantGroups: [g('fam', 'X', 9)] });
      expect((await viewer.svc.getHints('acc', user, range)).otherAccountMerchants).toEqual([]);
    });

    it('treats a cached user2 part without the field as a miss', async () => {
      const { svc, prisma } = make({
        memberships: [other('acc'), other('fam')],
        user2Cached: { mirrorPairs: [], currentAccountHasTransactions: true, otherAccountsHaveTransactions: true },
        merchantGroups: [g('fam', 'Biedronka', 3)],
      });
      const r = await svc.getHints('acc', user, range);
      expect(r.otherAccountMerchants).toHaveLength(1);
      expect(prisma.accountMember.findMany).toHaveBeenCalled();
    });
  });

  describe('unused categories wiring', () => {
    const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
    const cat = (id: string) => ({ id, type: 'expense', isSystem: false, systemKey: null, parentId: null, createdAt: daysAgo(400) });
    const base = {
      visibleCategories: [cat('old'), cat('live')],
      expenseUse: [{ categoryId: 'live', _max: { date: daysAgo(10) } }],
    };

    it('flags a category with no recent use (baseline)', async () => {
      const { svc } = make(base);
      const r = await svc.getHints('acc', user, range);
      expect(r.unusedCategories).toEqual([{ categoryId: 'old', type: 'expense', lastUsedAt: null }]);
    });

    it('a split dated within 182 days keeps a category from being flagged', async () => {
      const { svc, prisma } = make({ ...base, splitUse: [{ category_id: 'old', last_used: daysAgo(30) }] });
      const r = await svc.getHints('acc', user, range);
      expect(r.unusedCategories).toEqual([]);
      const sql = prisma.$queryRaw.mock.calls[0][0];
      const text = sql.strings.join('?');
      expect(text).toMatch(/FROM expense_category_splits s\s+JOIN expenses e ON e\.id = s\.expense_id/);
      expect(text).toContain('NOT e.is_planned');
      expect(text).toContain('NOT e.is_deleted');
      expect(text).toContain('NOT s.is_deleted');
      expect(sql.values).toEqual(['acc']);
    });

    it('an old split use is reported as lastUsedAt', async () => {
      const used = new Date('2025-01-15T00:00:00.000Z');
      const { svc } = make({ ...base, splitUse: [{ category_id: 'old', last_used: used }] });
      const r = await svc.getHints('acc', user, range);
      expect(r.unusedCategories).toEqual([{ categoryId: 'old', type: 'expense', lastUsedAt: '2025-01-15' }]);
    });

    it('a merchant rule, an active budget allocation or a subscription pins a category', async () => {
      for (const pin of [
        { rules: [{ categoryId: 'old' }] },
        { allocations: [{ categoryId: 'old' }] },
        { subCategories: [{ categoryId: 'old' }] },
      ]) {
        const { svc, prisma } = make({ ...base, ...pin });
        const r = await svc.getHints('acc', user, range);
        expect(r.unusedCategories).toEqual([]);
        expect(prisma.budgetCategory.findMany.mock.calls[0][0].where).toEqual({
          isDeleted: false,
          budget: { accountId: 'acc', isActive: true, isDeleted: false },
        });
        expect(prisma.merchantCategoryRule.findMany.mock.calls[0][0].where).toEqual({ accountId: 'acc' });
      }
    });
  });

  it('the recurring query excludes series, planned, split-receivable and merchant-less rows within 120 days', async () => {
    const { svc, prisma } = make({});
    const before = Date.now();
    await svc.getHints('acc', user, range);
    const call = prisma.expense.findMany.mock.calls.find((c: any[]) => c[0].where.isRecurring === false);
    expect(call).toBeDefined();
    const where = call[0].where;
    expect(where).toMatchObject({
      accountId: 'acc',
      isDeleted: false,
      isPlanned: false,
      isSplitReceivable: false,
      isRecurring: false,
      recurringId: null,
      AND: [{ merchant: { not: null } }, { merchant: { not: '' } }],
    });
    const ageDays = (before - where.date.gte.getTime()) / (24 * 60 * 60 * 1000);
    expect(ageDays).toBeGreaterThan(119.9);
    expect(ageDays).toBeLessThan(120.1);
    expect(prisma.userSubscription.findMany).toHaveBeenCalledWith({ where: { accountId: 'acc', isActive: true }, select: { name: true } });
  });

  it('mirror pairs skip a pair a recorded transfer covers, querying only eligible accounts and the window', async () => {
    const day = new Date('2026-11-10T00:00:00.000Z');
    const before = Date.now();
    const { svc, prisma } = make({
      memberships: [other('acc'), other('ok'), other('viewer', 0, { role: 'viewer' }), other('enc', 1)],
      mirrorIncomes: [{ id: 'i1', clientId: 'ci1', accountId: 'ok', date: day, amount: 50, currencyCode: 'PLN', description: null }],
      mirrorExpenses: [{ id: 'e1', clientId: 'ce1', accountId: 'acc', date: day, amount: 50, currencyCode: 'PLN', description: null }],
      transfers: [
        { fromAccountId: 'acc', fromCurrency: 'PLN', fromAmount: '50.00', toAccountId: 'ok', toCurrency: 'PLN', toAmount: '50.00', date: day },
      ],
    });
    const r = await svc.getHints('acc', user, range);
    expect(r.mirrorPairs).toEqual([]);
    const where = prisma.accountTransfer.findMany.mock.calls[0][0].where;
    expect(where.isDeleted).toBe(false);
    expect([...where.fromAccountId.in].sort()).toEqual(['acc', 'ok']);
    expect([...where.toAccountId.in].sort()).toEqual(['acc', 'ok']);
    const ageDays = (before - where.date.gte.getTime()) / (24 * 60 * 60 * 1000);
    expect(ageDays).toBeGreaterThan(92.9);
    expect(ageDays).toBeLessThan(93.1);
  });
});
