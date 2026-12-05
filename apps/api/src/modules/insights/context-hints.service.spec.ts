import { ContextHintsService } from './context-hints.service';

function make(opts: {
  tier?: number;
  memberships?: { account: { id: string; encryptionTier: number } }[];
  expenseHit?: boolean;
  incomeHit?: boolean;
  cached?: unknown;
  userCached?: boolean | null;
  version?: number;
}) {
  const prisma: any = {
    account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: opts.tier ?? 0 }) },
    category: { findMany: jest.fn().mockResolvedValue([{ id: 'a', name: 'Cafe', type: 'expense' }, { id: 'b', name: 'cafe', type: 'expense' }]) },
    accountMember: { findMany: jest.fn().mockResolvedValue(opts.memberships ?? []) },
    expense: {
      groupBy: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(opts.expenseHit ? { id: 'e' } : null),
    },
    income: { findFirst: jest.fn().mockResolvedValue(opts.incomeHit ? { id: 'i' } : null) },
  };
  const cache: any = {
    get: jest.fn(async (k: string) => (k.startsWith('chat:ver:') ? (opts.version ?? 0) : k.startsWith('hints:user:') ? (opts.userCached ?? null) : (opts.cached ?? null))),
    set: jest.fn().mockResolvedValue(undefined),
  };
  return { svc: new ContextHintsService(prisma, cache), prisma, cache };
}

const user = { id: 'u1', currencyCode: 'USD' };
const range = { from: '2026-12-01', to: '2026-12-31', exclude: [] as string[] };
const other = (id: string, encryptionTier = 0) => ({ account: { id, encryptionTier } });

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
    expect(prisma.expense.findFirst.mock.calls[0][0].where.accountId).toEqual({ in: ['o1'] });
  });

  it('ignores excluded and tier-2 accounts for otherAccountsActive', async () => {
    const { svc, prisma } = make({
      memberships: [other('acc'), other('o1'), other('o2', 2)],
      expenseHit: true,
    });
    const r = await svc.getHints('acc', user, { ...range, exclude: ['o1'] });
    expect(r.otherAccountsActive).toBe(false);
    expect(prisma.expense.findFirst).not.toHaveBeenCalled();
  });

  it('counts a tier-1 account, like the all-accounts total does', async () => {
    const { svc, prisma } = make({ memberships: [other('acc'), other('o1', 1)], expenseHit: true });
    const r = await svc.getHints('acc', user, range);
    expect(r.otherAccountsActive).toBe(true);
    expect(prisma.expense.findFirst.mock.calls[0][0].where.accountId).toEqual({ in: ['o1'] });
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
    const cached = [{ sourceId: 'x', targetId: 'y', reason: 'sameName', sharedMerchants: [] }];
    const { svc, prisma, cache } = make({ cached, version: 7 });
    const r = await svc.getHints('acc', user, range);
    expect(r.similarCategories).toEqual(cached);
    expect(cache.get).toHaveBeenCalledWith('chat:hints:acc:v7:USD:{}');
    expect(prisma.category.findMany).not.toHaveBeenCalled();
  });

  it('computes and caches on a miss', async () => {
    const { svc, cache } = make({ version: 2 });
    const r = await svc.getHints('acc', user, range);
    expect(r.similarCategories).toHaveLength(1);
    expect(cache.set).toHaveBeenCalledWith('chat:hints:acc:v2:USD:{}', r.similarCategories, 600);
  });

  it('is false for a missing range', async () => {
    const { svc, prisma } = make({ memberships: [other('o1')], expenseHit: true });
    const r = await svc.getHints('acc', user, { exclude: [] });
    expect(r.otherAccountsActive).toBe(false);
    expect(prisma.accountMember.findMany).not.toHaveBeenCalled();
  });

  it('serves the user part from cache and caches a miss for 600s', async () => {
    const hit = make({ userCached: true, memberships: [other('o1')] });
    expect((await hit.svc.getHints('acc', user, range)).otherAccountsActive).toBe(true);
    expect(hit.prisma.accountMember.findMany).not.toHaveBeenCalled();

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
});
