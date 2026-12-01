import { Logger } from '@nestjs/common';
import { AdhocChartService, isFreeSpec } from './adhoc-chart.service';
import type { AdhocChartSpec, AdhocLoaded, ResolvedSubject } from './adhoc-chart.types';

const PNG = Buffer.from('png-bytes');

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
const today = new Date().toISOString().slice(0, 10);

function loaded(over: Partial<AdhocLoaded> = {}): AdhocLoaded {
  return {
    measure: 'expense',
    units: [
      {
        expenseId: 'e1',
        amount: 60,
        date: new Date(`${today}T00:00:00.000Z`),
        categoryId: 'c1',
        merchant: 'Lidl',
        parts: [{ categoryId: 'c1', amount: 60 }],
      },
      {
        expenseId: 'e2',
        amount: 40,
        date: new Date(`${today}T00:00:00.000Z`),
        categoryId: 'c2',
        merchant: 'Biedronka',
        parts: [{ categoryId: 'c2', amount: 40 }],
      },
    ],
    refunds: [],
    fxApproximate: false,
    truncated: false,
    truncatedLimit: null,
    earliest: today,
    matchedCount: null,
    ...over,
  };
}

const TWO = [
  { userId: 'u1', user: { name: 'Anna' } },
  { userId: 'u2', user: { name: 'Bob' } },
];
const PROJECT: ResolvedSubject = { kind: 'project', id: 'p1', name: 'Ремонт', alternatives: [] };
const CATEGORY: ResolvedSubject = { kind: 'category', ids: ['c1'], name: 'Food', alternatives: [] };

function setup(
  over: {
    tier?: string;
    encryptionTier?: number;
    accountType?: string;
    members?: { userId: string; user: { name: string | null } }[];
    resolved?: ResolvedSubject;
    cached?: Record<string, unknown>;
    hits?: number;
    incrErr?: boolean;
    load?: AdhocLoaded;
    /** Simulate a semantic-cache miss: the resolver calls beforeModelCall, then the matcher. */
    semanticMiss?: boolean;
  } = {}
) {
  const prisma = {
    user: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ currencyCode: 'EUR', language: 'en', timezone: 'UTC' }),
    },
    account: {
      findFirst: jest.fn().mockResolvedValue({
        encryptionTier: over.encryptionTier ?? 0,
        type: over.accountType ?? 'personal',
      }),
    },
    accountMember: { findMany: jest.fn().mockResolvedValue(over.members ?? []) },
    category: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'c1', name: 'Food', parentId: null },
        { id: 'c2', name: 'Home', parentId: null },
      ]),
    },
  };
  const subs = {
    getOrCreateSubscription: jest.fn().mockResolvedValue({ tier: over.tier ?? 'pro' }),
  };
  const store = new Map<string, unknown>(Object.entries(over.cached ?? {}));
  const cache = {
    get: jest.fn(async (k: string) => (store.has(k) ? store.get(k) : null)),
    set: jest.fn(async (k: string, v: unknown) => {
      store.set(k, v);
    }),
    incrementWindow: over.incrErr
      ? jest.fn().mockRejectedValue(new Error('redis'))
      : jest.fn().mockResolvedValue(over.hits ?? 1),
  };
  const budgets = { getAccountAnchorDay: jest.fn().mockResolvedValue(null) };
  const render = { renderPng: jest.fn().mockResolvedValue(PNG) };
  const matcher = jest.fn();
  const resolver = {
    resolve: jest.fn(
      async (
        _a: string,
        _m: string,
        _s: string | undefined,
        _k: string,
        opts?: { beforeModelCall?: () => Promise<boolean> }
      ) => {
        if (over.semanticMiss) {
          if (opts?.beforeModelCall && !(await opts.beforeModelCall())) {
            return { kind: 'rate_limited' };
          }
          matcher();
        }
        return over.resolved ?? { kind: 'none' };
      }
    ),
  };
  const loader = { load: jest.fn().mockResolvedValue(over.load ?? loaded()) };
  const svc = new AdhocChartService(
    prisma as any,
    subs as any,
    cache as any,
    budgets as any,
    render as any,
    resolver as any,
    loader as any
  );
  return { svc, prisma, subs, cache, budgets, render, resolver, loader, store, matcher };
}

const spec = (over: Partial<AdhocChartSpec> = {}): AdhocChartSpec => ({
  measure: 'expense',
  subjectKind: 'auto',
  groupBy: 'category',
  form: 'pie',
  period: 'this_month',
  ...over,
});

describe('isFreeSpec', () => {
  it('expense + no/category subject + category grouping + this_week/this_month only', () => {
    expect(isFreeSpec(spec(), { kind: 'none' })).toBe(true);
    expect(isFreeSpec(spec({ groupBy: 'subcategory', period: 'this_week' }), CATEGORY)).toBe(true);
    expect(isFreeSpec(spec(), PROJECT)).toBe(false);
    expect(isFreeSpec(spec({ period: 'last_month' }), { kind: 'none' })).toBe(false);
    expect(isFreeSpec(spec({ measure: 'income' }), { kind: 'none' })).toBe(false);
    expect(isFreeSpec(spec({ groupBy: 'day', form: 'bar' }), { kind: 'none' })).toBe(false);
    expect(isFreeSpec(spec(), { kind: 'text', text: 'x', name: 'x' })).toBe(false);
  });
  it('item, weekday and member groupings are never free', () => {
    for (const groupBy of ['item', 'weekday', 'member'] as const) {
      expect(isFreeSpec(spec({ groupBy }), { kind: 'none' })).toBe(false);
    }
  });
});

describe('AdhocChartService.getSeries — gates', () => {
  it('free + project subject -> tier_required, cache never read', async () => {
    const t = setup({ tier: 'free', resolved: PROJECT });
    const r = await t.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }));
    expect(r).toEqual({ ok: false, refusal: 'tier_required' });
    expect(t.cache.get).not.toHaveBeenCalled();
    expect(t.cache.incrementWindow).not.toHaveBeenCalled();
  });

  it('free + category subject + this_month + category grouping -> allowed', async () => {
    const t = setup({ tier: 'free', resolved: CATEGORY });
    const r = await t.svc.getSeries('u', 'a', spec({ subject: 'food' }));
    expect(r.ok).toBe(true);
  });

  it.each([
    ['last_month', spec({ period: 'last_month' }), { kind: 'none' }],
    ['income', spec({ measure: 'income' }), { kind: 'none' }],
    ['text', spec({ subject: 'coffee' }), { kind: 'text', text: 'coffee', name: 'coffee' }],
    ['explicit project kind', spec({ subject: 'x', subjectKind: 'project' }), PROJECT],
  ] as const)('free + %s -> tier_required', async (_n, s, resolved) => {
    const t = setup({ tier: 'free', resolved: resolved as ResolvedSubject });
    expect(await t.svc.getSeries('u', 'a', s)).toEqual({ ok: false, refusal: 'tier_required' });
    expect(t.cache.get).not.toHaveBeenCalled();
    expect(t.loader.load).not.toHaveBeenCalled();
  });

  it('free + period-only refusal never resolves the subject (pre-check before resolve)', async () => {
    const t = setup({ tier: 'free' });
    await t.svc.getSeries('u', 'a', spec({ period: 'last_month', subject: 'x' }));
    expect(t.resolver.resolve).not.toHaveBeenCalled();
  });

  it('business counts as pro', async () => {
    const t = setup({ tier: 'business', resolved: PROJECT });
    expect((await t.svc.getSeries('u', 'a', spec({ subject: 'x' }))).ok).toBe(true);
  });

  it('invalid custom period -> invalid_period (pro)', async () => {
    const t = setup();
    const r = await t.svc.getSeries(
      'u',
      'a',
      spec({ period: 'custom', startDate: '2026-02-30', endDate: '2026-03-10' })
    );
    expect(r).toEqual({ ok: false, refusal: 'invalid_period' });
    expect(t.resolver.resolve).not.toHaveBeenCalled();
  });

  it('free + invalid custom -> tier_required, not invalid_period', async () => {
    const t = setup({ tier: 'free' });
    const r = await t.svc.getSeries('u', 'a', spec({ period: 'custom', startDate: 'bad' }));
    expect(r).toEqual({ ok: false, refusal: 'tier_required' });
  });

  it('encryption tier 2 -> encrypted_full before resolve', async () => {
    const t = setup({ encryptionTier: 2 });
    const r = await t.svc.getSeries('u', 'a', spec({ groupBy: 'day', form: 'bar' }));
    expect(r).toEqual({ ok: false, refusal: 'encrypted_full' });
    expect(t.resolver.resolve).not.toHaveBeenCalled();
    expect(t.cache.get).not.toHaveBeenCalled();
  });

  it.each(['category', 'merchant', 'text'] as const)(
    'encryption tier 1 + %s subject -> encrypted_names',
    async (subjectKind) => {
      const t = setup({ encryptionTier: 1 });
      const r = await t.svc.getSeries(
        'u',
        'a',
        spec({ subject: 'x', subjectKind, groupBy: 'day', form: 'bar' })
      );
      expect(r).toEqual({ ok: false, refusal: 'encrypted_names' });
      expect(t.resolver.resolve).not.toHaveBeenCalled();
    }
  );

  it('encryption tier 1 + name grouping without subject -> encrypted_names', async () => {
    const t = setup({ encryptionTier: 1 });
    expect(await t.svc.getSeries('u', 'a', spec())).toEqual({
      ok: false,
      refusal: 'encrypted_names',
    });
  });

  it.each(['day', 'week', 'month'] as const)(
    'encryption tier 1 + no subject + %s -> allowed',
    async (groupBy) => {
      const t = setup({ encryptionTier: 1 });
      const r = await t.svc.getSeries('u', 'a', spec({ groupBy, form: 'bar' }));
      expect(r.ok).toBe(true);
    }
  );

  it('encryption tier 1 + item -> encrypted_names', async () => {
    const t = setup({ encryptionTier: 1 });
    expect(await t.svc.getSeries('u', 'a', spec({ groupBy: 'item', form: 'bar' }))).toEqual({
      ok: false,
      refusal: 'encrypted_names',
    });
  });

  it('encryption tier 1 + no subject + weekday -> allowed', async () => {
    const t = setup({ encryptionTier: 1 });
    expect((await t.svc.getSeries('u', 'a', spec({ groupBy: 'weekday', form: 'bar' }))).ok).toBe(
      true
    );
  });

  it('encryption tier 1 + subject + weekday -> encrypted_names', async () => {
    const t = setup({ encryptionTier: 1 });
    const r = await t.svc.getSeries(
      'u',
      'a',
      spec({ groupBy: 'weekday', form: 'bar', subject: 'x', subjectKind: 'merchant' })
    );
    expect(r).toEqual({ ok: false, refusal: 'encrypted_names' });
  });

  it('encryption tier 1 + no subject + member on a shared account -> allowed', async () => {
    const t = setup({ encryptionTier: 1, accountType: 'shared', members: TWO });
    expect((await t.svc.getSeries('u', 'a', spec({ groupBy: 'member', form: 'bar' }))).ok).toBe(
      true
    );
  });

  it.each(['item', 'weekday', 'member'] as const)(
    'free + %s -> tier_required before the account, the cache and the limiter',
    async (groupBy) => {
      const t = setup({ tier: 'free' });
      expect(await t.svc.getSeries('u', 'a', spec({ groupBy, form: 'bar' }))).toEqual({
        ok: false,
        refusal: 'tier_required',
      });
      expect(t.prisma.account.findFirst).not.toHaveBeenCalled();
      expect(t.cache.get).not.toHaveBeenCalled();
      expect(t.cache.incrementWindow).not.toHaveBeenCalled();
    }
  );

  it('member on a personal account -> not_shared before resolve, cache, limiter and loader', async () => {
    const t = setup({ accountType: 'personal', members: TWO });
    expect(await t.svc.getSeries('u', 'a', spec({ groupBy: 'member', form: 'bar' }))).toEqual({
      ok: false,
      refusal: 'not_shared',
    });
    expect(t.resolver.resolve).not.toHaveBeenCalled();
    expect(t.cache.get).not.toHaveBeenCalled();
    expect(t.cache.incrementWindow).not.toHaveBeenCalled();
    expect(t.loader.load).not.toHaveBeenCalled();
  });

  it('member on a shared account with one member -> not_shared', async () => {
    const t = setup({ accountType: 'shared', members: [TWO[0]] });
    expect(await t.svc.getSeries('u', 'a', spec({ groupBy: 'member', form: 'bar' }))).toEqual({
      ok: false,
      refusal: 'not_shared',
    });
    expect(t.loader.load).not.toHaveBeenCalled();
  });

  it('member names come from the account members; blank -> Unnamed; non-member -> Former member', async () => {
    const day = new Date(`${today}T00:00:00.000Z`);
    const unit = (id: string, payer: string | null, amount: number) => ({
      expenseId: id,
      amount,
      date: day,
      categoryId: 'c1',
      merchant: null,
      parts: [{ categoryId: 'c1', amount }],
      payerId: payer,
    });
    const t = setup({
      accountType: 'shared',
      members: [
        { userId: 'u1', user: { name: '  Anna ' } },
        { userId: 'u2', user: { name: '  ' } },
      ],
      load: loaded({
        units: [unit('e1', 'u1', 50), unit('e2', 'u2', 30), unit('e3', 'gone', 20)] as any,
      }),
    });
    const r = await t.svc.getSeries('u', 'a', spec({ groupBy: 'member', form: 'bar' }));
    expect(t.prisma.accountMember.findMany).toHaveBeenCalledWith({
      where: { accountId: 'a' },
      select: { userId: true, user: { select: { name: true } } },
    });
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect(r.series.rows.map((x) => x.label).sort()).toEqual(['Anna', 'Former member', 'Unnamed']);
  });

  it('carries refundsNotNetted from the aggregation to the series', async () => {
    const t = setup({
      load: loaded({
        refunds: [{ expenseId: 'e1', amount: 5, date: new Date(`${today}T00:00:00.000Z`) }] as any,
      }),
    });
    const r = await t.svc.getSeries('u', 'a', spec({ groupBy: 'item', form: 'bar' }));
    if (!r.ok) throw new Error(JSON.stringify(r));
    expect(r.series.refundsNotNetted).toBe(true);
  });

  it('income + merchant subject -> no_data before the cache and the limiter', async () => {
    const t = setup({
      resolved: {
        kind: 'merchant',
        keys: ['lidl'],
        spellings: ['Lidl'],
        name: 'Lidl',
        alternatives: [],
      },
    });
    const r = await t.svc.getSeries('u', 'a', spec({ measure: 'income', subject: 'lidl' }));
    expect(r).toEqual({ ok: false, refusal: 'no_data' });
    expect(t.cache.get).not.toHaveBeenCalled();
    expect(t.cache.incrementWindow).not.toHaveBeenCalled();
    expect(t.loader.load).not.toHaveBeenCalled();
  });

  it('ambiguous -> needsClarification, no cache, no rate-limit hit', async () => {
    const t = setup({ resolved: { kind: 'ambiguous', names: ['Car', 'Car wash'] } });
    const r = await t.svc.getSeries('u', 'a', spec({ subject: 'car' }));
    expect(r).toEqual({ ok: false, needsClarification: true, names: ['Car', 'Car wash'] });
    expect(t.cache.incrementWindow).not.toHaveBeenCalled();
    expect(t.cache.get).not.toHaveBeenCalled();
    expect(t.loader.load).not.toHaveBeenCalled();
  });

  it('empty aggregation -> no_data, counts one limiter hit (it was computed), nothing cached', async () => {
    const t = setup({ load: loaded({ units: [], earliest: null }) });
    expect(await t.svc.getSeries('u', 'a', spec())).toEqual({ ok: false, refusal: 'no_data' });
    expect(t.cache.incrementWindow).toHaveBeenCalledTimes(1);
    expect(t.cache.set).not.toHaveBeenCalled();
  });

  it('incrementWindow throwing -> rate_limited (fail closed), no load', async () => {
    const t = setup({ incrErr: true });
    expect(await t.svc.getSeries('u', 'a', spec())).toEqual({
      ok: false,
      refusal: 'rate_limited',
    });
    expect(t.loader.load).not.toHaveBeenCalled();
  });

  it('11th computation -> rate_limited', async () => {
    const t = setup({ hits: 11 });
    expect(await t.svc.getSeries('u', 'a', spec())).toEqual({
      ok: false,
      refusal: 'rate_limited',
    });
    expect(t.cache.incrementWindow).toHaveBeenCalledWith('chart-rl:u', 600_000);
  });

  it('order: subscription -> account -> resolve -> cache -> rate limit -> load', async () => {
    const t = setup({ resolved: CATEGORY });
    await t.svc.getSeries('u', 'a', spec({ subject: 'food' }));
    const order = [
      t.subs.getOrCreateSubscription,
      t.prisma.account.findFirst,
      t.resolver.resolve,
      t.cache.get,
      t.cache.incrementWindow,
      t.loader.load,
    ].map((f) => f.mock.invocationCallOrder[0]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
});

describe('AdhocChartService.getSeries — data and cache', () => {
  it('builds a series: rows, title, window and caches it for 600 s', async () => {
    const t = setup({ resolved: PROJECT });
    const r = await t.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }));
    if (!r.ok || !('series' in r)) throw new Error('expected series');
    const s = r.series;
    expect(s.rows.map((x) => x.label)).toEqual(['Food', 'Home']);
    expect(s.total).toBe(100);
    expect(s.appliedForm).toBe('pie');
    expect(s.appliedGroupBy).toBe('category');
    expect(s.subjectKind).toBe('project');
    expect(s.subjectLabel).toBe('Ремонт');
    expect(s.currency).toBe('EUR');
    expect(s.title.startsWith('Project “Ремонт” · by category · ')).toBe(true);
    expect(s.startDate <= today && s.endDate >= today).toBe(true);
    expect(t.loader.load).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: 'a',
        currency: 'EUR',
        measure: 'expense',
        subject: PROJECT,
      })
    );
    expect(t.cache.set).toHaveBeenCalledWith(
      expect.stringMatching(/^chart:a:EUR:en:UTC:adhoc:[0-9a-f]{40}$/),
      expect.any(String),
      600
    );
  });

  it('cache hit returns the series without a rate-limit hit or a load', async () => {
    const first = setup({ resolved: PROJECT });
    await first.svc.getSeries('u', 'a', spec({ subject: 'x' }));
    const [key, value] = first.cache.set.mock.calls[0];
    const t = setup({ resolved: PROJECT, cached: { [key as string]: value } });
    const r = await t.svc.getSeries('u', 'a', spec({ subject: 'x' }));
    expect(r.ok).toBe(true);
    expect(t.cache.incrementWindow).not.toHaveBeenCalled();
    expect(t.loader.load).not.toHaveBeenCalled();
  });

  it('"ремонт" and "Ремонт" resolving to one project share a key', async () => {
    const a = setup({ resolved: PROJECT });
    await a.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }));
    const b = setup({ resolved: PROJECT });
    await b.svc.getSeries('u', 'a', spec({ subject: 'Ремонт' }));
    expect(a.cache.set.mock.calls[0][0]).toBe(b.cache.set.mock.calls[0][0]);
  });

  it('a text subject keys on its normalised text, not the raw spelling', async () => {
    const a = setup({ resolved: { kind: 'text', text: 'кофе', name: 'Кофе' } });
    await a.svc.getSeries('u', 'a', spec({ subject: 'Кофе' }));
    const b = setup({ resolved: { kind: 'text', text: 'кофе', name: 'кофе ' } });
    await b.svc.getSeries('u', 'a', spec({ subject: 'кофе ' }));
    const c = setup({ resolved: { kind: 'text', text: 'чай', name: 'чай' } });
    await c.svc.getSeries('u', 'a', spec({ subject: 'чай' }));
    expect(a.cache.set.mock.calls[0][0]).toBe(b.cache.set.mock.calls[0][0]);
    expect(a.cache.set.mock.calls[0][0]).not.toBe(c.cache.set.mock.calls[0][0]);
  });

  it('different groupBy -> different key', async () => {
    const a = setup();
    await a.svc.getSeries('u', 'a', spec());
    const b = setup();
    await b.svc.getSeries('u', 'a', spec({ groupBy: 'subcategory' }));
    expect(a.cache.set.mock.calls[0][0]).not.toBe(b.cache.set.mock.calls[0][0]);
  });

  it('a one-slice pie is reported as a bar', async () => {
    const one = loaded();
    one.units = [{ ...one.units[0], merchant: null }];
    const t = setup({ load: one });
    const r = await t.svc.getSeries('u', 'a', spec());
    if (!r.ok || !('series' in r)) throw new Error('expected series');
    expect(r.series.rows).toHaveLength(1);
    expect(r.series.appliedForm).toBe('bar');
  });

  it('all_time loads a wide window once and takes the chart window from the earliest day', async () => {
    const t = setup({ load: loaded({ earliest: '2025-03-04' }) });
    const r = await t.svc.getSeries('u', 'a', spec({ period: 'all_time' }));
    expect(t.loader.load).toHaveBeenCalledTimes(1);
    expect(t.loader.load).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2000-01-01', to: today })
    );
    if (!r.ok || !('series' in r)) throw new Error('expected series');
    expect(r.series.startDate).toBe('2025-03-04');
    expect(r.series.endDate).toBe(today);
  });
});

describe('AdhocChartService — time grouping coarsening', () => {
  it('this_year + day -> appliedGroupBy week, at most 53 slots', async () => {
    const t = setup();
    const r = await t.svc.getSeries(
      'u',
      'a',
      spec({ groupBy: 'day', form: 'bar', period: 'this_year' })
    );
    if (!r.ok || !('series' in r)) throw new Error('expected series');
    expect(r.series.appliedGroupBy).toBe('week');
    expect(r.series.rows.length).toBeLessThanOrEqual(53);
    expect(r.series.title).toContain('by week');
  });

  it('all_time over six years + week -> appliedGroupBy month', async () => {
    const earliest = `${Number(today.slice(0, 4)) - 6}-01-15`;
    const t = setup({ load: loaded({ earliest }) });
    const r = await t.svc.getSeries(
      'u',
      'a',
      spec({ groupBy: 'week', form: 'bar', period: 'all_time' })
    );
    if (!r.ok || !('series' in r)) throw new Error('expected series');
    expect(r.series.appliedGroupBy).toBe('month');
    expect(r.series.rows.length).toBeGreaterThan(60);
  });

  it('this_month + day stays by day', async () => {
    const t = setup();
    const r = await t.svc.getSeries('u', 'a', spec({ groupBy: 'day', form: 'bar' }));
    if (!r.ok || !('series' in r)) throw new Error('expected series');
    expect(r.series.appliedGroupBy).toBe('day');
  });
});

describe('AdhocChartService.getPng', () => {
  it('cached series -> rendered with NO rate-limit hit, PNG cached under :png with the caption', async () => {
    const first = setup();
    await first.svc.getSeries('u', 'a', spec());
    const [key, value] = first.cache.set.mock.calls[0];
    const t = setup({ cached: { [key as string]: value } });
    const r = await t.svc.getPng('u', 'a', spec());
    expect(r.ok).toBe(true);
    if (!r.ok || !('png' in r)) throw new Error('expected png');
    expect(r.png).toEqual(PNG);
    expect(r.caption).toMatch(/^All spending · by category · .+ · €100$/);
    expect(r.caption.length).toBeLessThanOrEqual(200);
    expect(t.cache.incrementWindow).not.toHaveBeenCalled();
    expect(t.loader.load).not.toHaveBeenCalled();
    expect(t.cache.set).toHaveBeenCalledWith(`${key}:png`, expect.any(String), 600);
  });

  it('cached PNG -> no rate-limit hit, no render', async () => {
    const first = setup();
    await first.svc.getPng('u', 'a', spec());
    const pngEntry = first.cache.set.mock.calls.find(([k]) => String(k).endsWith(':png'))!;
    const t = setup({ cached: { [pngEntry[0] as string]: pngEntry[1] } });
    const r = await t.svc.getPng('u', 'a', spec());
    expect(r.ok).toBe(true);
    expect(t.cache.incrementWindow).not.toHaveBeenCalled();
    expect(t.render.renderPng).not.toHaveBeenCalled();
  });

  it('returns the series alternatives, fresh and from the cached PNG entry', async () => {
    const alternatives = [{ kind: 'category' as const, name: 'Ремонт' }];
    const resolved = { kind: 'project' as const, id: 'p1', name: 'Ремонт', alternatives };
    const first = setup({ resolved });
    const r1 = await first.svc.getPng('u', 'a', spec({ subject: 'ремонт' }));
    if (!r1.ok || !('png' in r1)) throw new Error('expected png');
    expect(r1.alternatives).toEqual(alternatives);
    const pngEntry = first.cache.set.mock.calls.find(([k]) => String(k).endsWith(':png'))!;
    const t = setup({ resolved, cached: { [pngEntry[0] as string]: pngEntry[1] } });
    const r2 = await t.svc.getPng('u', 'a', spec({ subject: 'ремонт' }));
    if (!r2.ok || !('png' in r2)) throw new Error('expected png');
    expect(r2.alternatives).toEqual(alternatives);
    expect(t.render.renderPng).not.toHaveBeenCalled();
  });

  it('a PNG entry cached before alternatives falls back to the cached series', async () => {
    const alternatives = [{ kind: 'category' as const, name: 'Ремонт' }];
    const resolved = { kind: 'project' as const, id: 'p1', name: 'Ремонт', alternatives };
    const first = setup({ resolved });
    await first.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }));
    const [key, value] = first.cache.set.mock.calls[0];
    const legacyPng = JSON.stringify({ png: PNG.toString('base64'), caption: 'c' });
    const t = setup({ resolved, cached: { [key as string]: value, [`${key}:png`]: legacyPng } });
    const r = await t.svc.getPng('u', 'a', spec({ subject: 'ремонт' }));
    if (!r.ok || !('png' in r)) throw new Error('expected png');
    expect(r.alternatives).toEqual(alternatives);
  });

  it('uncached -> computes and renders on one rate-limit hit', async () => {
    const t = setup();
    const r = await t.svc.getPng('u', 'a', spec());
    expect(r.ok).toBe(true);
    expect(t.cache.incrementWindow).toHaveBeenCalledTimes(1);
    expect(t.render.renderPng).toHaveBeenCalledTimes(1);
  });

  it('caption carries the truncation and match notes', async () => {
    const t = setup({
      resolved: { kind: 'text', text: 'coffee', name: 'coffee' },
      load: loaded({ truncated: true, truncatedLimit: 1500, matchedCount: 12 }),
    });
    const r = await t.svc.getPng('u', 'a', spec({ subject: 'coffee' }));
    if (!r.ok || !('png' in r)) throw new Error('expected png');
    expect(r.caption).toContain('12 purchases');
    expect(r.caption).toContain('Based on the latest 1500');
  });

  it('caption carries the refunds-not-netted note on an item chart with refunds', async () => {
    const t = setup({
      load: loaded({
        refunds: [{ expenseId: 'e1', amount: 5, date: new Date(`${today}T00:00:00.000Z`) }] as any,
      }),
    });
    const r = await t.svc.getPng('u', 'a', spec({ groupBy: 'item', form: 'bar' }));
    if (!r.ok || !('png' in r)) throw new Error('expected png');
    expect(r.caption).toContain('Refunds are not subtracted per item');
    expect(Array.from(r.caption).length).toBeLessThanOrEqual(200);
    const plain = await setup().svc.getPng('u', 'a', spec({ groupBy: 'item', form: 'bar' }));
    if (!plain.ok || !('png' in plain)) throw new Error('expected png');
    expect(plain.caption).not.toContain('Refunds are not subtracted');
  });

  it('caption names the cap that actually hit: the row cap on a text subject', async () => {
    const t = setup({
      resolved: { kind: 'text', text: 'coffee', name: 'coffee' },
      load: loaded({ truncated: true, truncatedLimit: 5000, matchedCount: 12 }),
    });
    const r = await t.svc.getPng('u', 'a', spec({ subject: 'coffee' }));
    if (!r.ok || !('png' in r)) throw new Error('expected png');
    expect(r.caption).toContain('Based on the latest 5000');
  });

  it('getSeries then getPng (the bot path) costs exactly one rate-limit hit in total', async () => {
    const t = setup();
    expect((await t.svc.getSeries('u', 'a', spec())).ok).toBe(true);
    const r = await t.svc.getPng('u', 'a', spec());
    expect(r.ok).toBe(true);
    expect(t.cache.incrementWindow).toHaveBeenCalledTimes(1);
    expect(t.loader.load).toHaveBeenCalledTimes(1);
    expect(t.render.renderPng).toHaveBeenCalledTimes(1);
  });

  it('a cached series renders even when the window is exhausted (no refusal after the reply)', async () => {
    const first = setup();
    await first.svc.getSeries('u', 'a', spec());
    const [key, value] = first.cache.set.mock.calls[0];
    const t = setup({ cached: { [key as string]: value }, hits: 11 });
    const r = await t.svc.getPng('u', 'a', spec());
    expect(r.ok).toBe(true);
    expect(t.cache.incrementWindow).not.toHaveBeenCalled();
    expect(t.render.renderPng).toHaveBeenCalledTimes(1);
  });

  it('caption is cut by code points: an emoji at the 200 boundary is never split', async () => {
    // Shift the name so an emoji straddles UTF-16 unit 200 in at least one of these runs.
    for (let pad = 180; pad <= 184; pad++) {
      const name = 'a'.repeat(pad) + '\u{1F600}'.repeat(20);
      const t = setup({ resolved: { kind: 'project', id: 'p1', name, alternatives: [] } });
      const r = await t.svc.getPng('u', 'a', spec({ subject: 'x' }));
      if (!r.ok || !('png' in r)) throw new Error('expected png');
      expect(Array.from(r.caption)).toHaveLength(200);
      expect(r.caption).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
      expect(r.caption).not.toMatch(/(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
    }
  });

  it('refusals pass through', async () => {
    const t = setup({ tier: 'free', resolved: PROJECT });
    expect(await t.svc.getPng('u', 'a', spec({ subject: 'x' }))).toEqual({
      ok: false,
      refusal: 'tier_required',
    });
    expect(t.render.renderPng).not.toHaveBeenCalled();
  });

  it('rate limited when an uncached getPng has to compute', async () => {
    const t = setup({ hits: 11 });
    expect(await t.svc.getPng('u', 'a', spec())).toEqual({ ok: false, refusal: 'rate_limited' });
    expect(t.loader.load).not.toHaveBeenCalled();
    expect(t.render.renderPng).not.toHaveBeenCalled();
  });
});

describe('AdhocChartService — semantic subject metering', () => {
  it('a semantic-cache miss takes one hit, and the computation does not take a second', async () => {
    const t = setup({ resolved: CATEGORY, semanticMiss: true });
    const r = await t.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }));
    expect(r.ok).toBe(true);
    expect(t.matcher).toHaveBeenCalledTimes(1);
    expect(t.cache.incrementWindow).toHaveBeenCalledTimes(1);
    expect(t.cache.incrementWindow).toHaveBeenCalledWith('chart-rl:u', 600_000);
  });

  it('getPng with a semantic-cache miss also takes exactly one hit', async () => {
    const t = setup({ resolved: CATEGORY, semanticMiss: true });
    const r = await t.svc.getPng('u', 'a', spec({ subject: 'ремонт' }));
    expect(r.ok).toBe(true);
    expect(t.cache.incrementWindow).toHaveBeenCalledTimes(1);
  });

  it('a semantic-cache hit plus a computation takes one hit', async () => {
    const t = setup({ resolved: CATEGORY });
    expect((await t.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }))).ok).toBe(true);
    expect(t.cache.incrementWindow).toHaveBeenCalledTimes(1);
  });

  it('limiter exhausted -> rate_limited, matcher not called, nothing loaded', async () => {
    const t = setup({ resolved: CATEGORY, semanticMiss: true, hits: 11 });
    expect(await t.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }))).toEqual({
      ok: false,
      refusal: 'rate_limited',
    });
    expect(t.matcher).not.toHaveBeenCalled();
    expect(t.cache.incrementWindow).toHaveBeenCalledTimes(1);
    expect(t.loader.load).not.toHaveBeenCalled();
  });

  it('limiter Redis error -> rate_limited, matcher not called', async () => {
    const t = setup({ resolved: CATEGORY, semanticMiss: true, incrErr: true });
    expect(await t.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }))).toEqual({
      ok: false,
      refusal: 'rate_limited',
    });
    expect(t.matcher).not.toHaveBeenCalled();
  });

  it('a semantic-cache miss whose series is already cached pays only the model hit', async () => {
    const t = setup({ resolved: CATEGORY, semanticMiss: true });
    await t.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }));
    const t2 = setup({
      resolved: CATEGORY,
      semanticMiss: true,
      cached: Object.fromEntries(t.store),
    });
    expect((await t2.svc.getSeries('u', 'a', spec({ subject: 'ремонт' }))).ok).toBe(true);
    expect(t2.cache.incrementWindow).toHaveBeenCalledTimes(1);
  });
});
