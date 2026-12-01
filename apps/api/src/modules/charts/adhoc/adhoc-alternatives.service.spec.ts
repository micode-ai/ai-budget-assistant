import { AdhocAlternativesService, ADHOC_ALT_TTL_SEC } from './adhoc-alternatives.service';
import type { AdhocChartSpec } from './adhoc-chart.types';

function make(member = true) {
  const store = new Map<string, unknown>();
  const cache = {
    setIfAbsent: jest.fn(async (key: string) => (store.has(key) ? false : (store.set(key, 1), true))),
    set: jest.fn(async (key: string, value: unknown) => {
      store.set(key, JSON.parse(JSON.stringify(value)));
    }),
    get: jest.fn(async (key: string) => store.get(key) ?? null),
  };
  const prisma = {
    accountMember: { findUnique: jest.fn().mockResolvedValue(member ? { id: 'm1' } : null) },
  };
  const svc = new AdhocAlternativesService(cache as never, prisma as never);
  return { svc, cache, prisma, store };
}

const spec: AdhocChartSpec = {
  measure: 'expense',
  subject: 'ремонт',
  subjectKind: 'auto',
  groupBy: 'category',
  form: 'pie',
  period: 'this_month',
};

describe('AdhocAlternativesService', () => {
  it('stores under chart-alt:{16-hex id} for 24 h and loads it back with the kind forced', async () => {
    const { svc, cache } = make();
    const id = await svc.store('u1', 'a1', spec, { kind: 'category', name: 'Ремонт' });
    expect(id).toMatch(/^[0-9a-f]{16}$/);
    expect(cache.setIfAbsent).toHaveBeenCalledWith(`chart-alt:${id}`, ADHOC_ALT_TTL_SEC);
    expect(cache.set).toHaveBeenCalledWith(`chart-alt:${id}`, expect.anything(), ADHOC_ALT_TTL_SEC);
    expect(ADHOC_ALT_TTL_SEC).toBe(86400);
    const loaded = await svc.load(id, 'u1');
    expect(loaded).toEqual({
      accountId: 'a1',
      spec: { ...spec, subjectKind: 'category' },
    });
  });

  it("keeps the user's original subject word: a merchant alternative forces only the kind", async () => {
    const { svc } = make();
    const id = await svc.store('u1', 'a1', { ...spec, subject: 'biedronka' }, {
      kind: 'merchant',
      name: 'Biedronka Sp. z o.o.',
    });
    const loaded = await svc.load(id, 'u1');
    expect(loaded?.spec.subject).toBe('biedronka');
    expect(loaded?.spec.subjectKind).toBe('merchant');
  });

  it('returns null for another user, without a membership lookup', async () => {
    const { svc, prisma } = make();
    const id = await svc.store('u1', 'a1', spec, { kind: 'category', name: 'Ремонт' });
    expect(await svc.load(id, 'u2')).toBeNull();
    expect(prisma.accountMember.findUnique).not.toHaveBeenCalled();
  });

  it('returns null when the id expired (nothing in Redis)', async () => {
    const { svc } = make();
    expect(await svc.load('abcd1234abcd1234', 'u1')).toBeNull();
  });

  it('returns null when the user no longer belongs to the stored account', async () => {
    const { svc, prisma } = make(false);
    const id = await svc.store('u1', 'a1', spec, { kind: 'project', name: 'Ремонт' });
    expect(await svc.load(id, 'u1')).toBeNull();
    expect(prisma.accountMember.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { accountId_userId: { accountId: 'a1', userId: 'u1' } } })
    );
  });

  it('retries once on an id collision, never overwriting the existing entry', async () => {
    const { svc, cache } = make();
    cache.setIfAbsent.mockResolvedValueOnce(false);
    const id = await svc.store('u1', 'a1', spec, { kind: 'category', name: 'Ремонт' });
    expect(cache.setIfAbsent).toHaveBeenCalledTimes(2);
    expect(cache.set).toHaveBeenCalledTimes(1);
    expect(cache.set.mock.calls[0][0]).toBe(`chart-alt:${id}`);
  });

  it('throws when both claims fail (collision twice or Redis down), writing nothing', async () => {
    const { svc, cache } = make();
    cache.setIfAbsent.mockResolvedValue(false);
    await expect(svc.store('u1', 'a1', spec, { kind: 'category', name: 'R' })).rejects.toThrow();
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('a claimed id not yet written reads as expired', async () => {
    const { svc, store } = make();
    store.set('chart-alt:abcd1234abcd1234', 1);
    expect(await svc.load('abcd1234abcd1234', 'u1')).toBeNull();
  });

  it('rejects a malformed id without touching Redis', async () => {
    const { svc, cache } = make();
    expect(await svc.load('../x', 'u1')).toBeNull();
    expect(await svc.load('abcd1234', 'u1')).toBeNull();
    expect(cache.get).not.toHaveBeenCalled();
  });
});
