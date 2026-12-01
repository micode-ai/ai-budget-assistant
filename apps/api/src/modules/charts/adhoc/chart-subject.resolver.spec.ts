import { Logger } from '@nestjs/common';
import { ChartSubjectResolver, normalizeName } from './chart-subject.resolver';

const named = (id: string, name: string) => ({ id, name });

function setup(
  data: {
    projects?: { id: string; name: string }[];
    categories?: { id: string; name: string; parentId?: string | null }[];
    tags?: { id: string; name: string }[];
    merchants?: { merchant: string; count: number }[];
    matched?: number[] | null | Error;
  } = {},
) {
  const prisma = {
    project: { findMany: jest.fn().mockResolvedValue(data.projects ?? []) },
    tag: { findMany: jest.fn().mockResolvedValue(data.tags ?? []) },
    category: {
      findMany: jest
        .fn()
        .mockResolvedValue((data.categories ?? []).map((c) => ({ parentId: null, ...c }))),
    },
    expense: {
      groupBy: jest
        .fn()
        .mockResolvedValue(
          (data.merchants ?? []).map((m) => ({ merchant: m.merchant, _count: m.count })),
        ),
    },
  };
  const store = new Map<string, unknown>();
  const cache = {
    get: jest.fn(async (k: string) => (store.has(k) ? store.get(k) : null)),
    set: jest.fn(async (k: string, v: unknown, _ttl: number) => {
      store.set(k, v);
    }),
  };
  const matcher = {
    match: jest.fn(async () => {
      if (data.matched instanceof Error) throw data.matched;
      return data.matched === undefined ? [] : data.matched;
    }),
  };
  return {
    prisma,
    cache,
    matcher,
    resolver: new ChartSubjectResolver(prisma as never, cache as never, matcher as never),
  };
}

describe('normalizeName', () => {
  it('lowercases, strips emoji and collapses spaces', () => {
    expect(normalizeName('  Ремонт   🔨 ')).toBe('ремонт');
  });
});

describe('ChartSubjectResolver', () => {
  it('returns none without a subject', async () => {
    const { resolver } = setup();
    expect(await resolver.resolve('a1', 'expense', undefined, 'auto')).toEqual({ kind: 'none' });
    expect(await resolver.resolve('a1', 'expense', '  ', 'auto')).toEqual({ kind: 'none' });
  });

  it('prefers a project over a category and lists the category as alternative', async () => {
    const { resolver } = setup({
      projects: [named('p1', 'Ремонт')],
      categories: [named('c1', 'Ремонт')],
    });
    expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual({
      kind: 'project',
      id: 'p1',
      name: 'Ремонт',
      alternatives: [{ kind: 'category', name: 'Ремонт' }],
    });
  });

  it('subjectKind category searches only categories', async () => {
    const { resolver, prisma } = setup({
      projects: [named('p1', 'Ремонт')],
      categories: [named('c1', 'Ремонт')],
    });
    const r = await resolver.resolve('a1', 'expense', 'ремонт', 'category');
    expect(r).toMatchObject({ kind: 'category', ids: ['c1'], alternatives: [] });
    expect(prisma.project.findMany).not.toHaveBeenCalled();
  });

  it('falls through to text when the forced level has no match', async () => {
    const { resolver } = setup({ projects: [named('p1', 'Ремонт')] });
    expect(await resolver.resolve('a1', 'expense', 'ремонт', 'tag')).toEqual({
      kind: 'text',
      text: 'ремонт',
      name: 'ремонт',
    });
  });

  it('is ambiguous when several substring matches exist', async () => {
    const { resolver } = setup({
      categories: [named('c1', 'Ремонт кухни'), named('c2', 'Ремонт ванной')],
    });
    expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual({
      kind: 'ambiguous',
      names: ['Ремонт кухни', 'Ремонт ванной'],
    });
  });

  it('exact match beats substring', async () => {
    const { resolver } = setup({
      categories: [named('c2', 'Ремонт авто'), named('c1', 'Ремонт')],
    });
    expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toMatchObject({
      kind: 'category',
      ids: ['c1'],
    });
  });

  it('matches through emoji and whitespace in the subject', async () => {
    const { resolver } = setup({ categories: [named('c1', 'Ремонт')] });
    expect(await resolver.resolve('a1', 'expense', '  ремонт 🔨', 'auto')).toMatchObject({
      kind: 'category',
      ids: ['c1'],
    });
  });

  it('includes child categories', async () => {
    const { resolver } = setup({
      categories: [
        named('c1', 'Дом'),
        { id: 'c2', name: 'Мебель', parentId: 'c1' },
        { id: 'c3', name: 'Еда', parentId: 'other' },
      ],
    });
    expect(await resolver.resolve('a1', 'expense', 'дом', 'auto')).toMatchObject({
      kind: 'category',
      ids: ['c1', 'c2'],
    });
  });

  it('income queries income categories only and never merchants', async () => {
    const { resolver, prisma } = setup({
      categories: [named('c1', 'Biedronka')],
      merchants: [{ merchant: 'Biedronka', count: 3 }],
    });
    const r = await resolver.resolve('a1', 'income', 'biedronka', 'auto');
    expect(r).toMatchObject({ kind: 'category', alternatives: [] });
    expect(prisma.category.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { accountId: 'a1', isDeleted: false, type: 'income' },
      }),
    );
    expect(prisma.expense.groupBy).not.toHaveBeenCalled();
  });

  it('income with subjectKind merchant becomes text', async () => {
    const { resolver, prisma } = setup({ merchants: [{ merchant: 'Biedronka', count: 3 }] });
    expect(await resolver.resolve('a1', 'income', 'biedronka', 'merchant')).toMatchObject({
      kind: 'text',
      text: 'biedronka',
    });
    expect(prisma.expense.groupBy).not.toHaveBeenCalled();
  });

  it('merges merchant spellings into one subject named by the most frequent one', async () => {
    const { resolver, prisma } = setup({
      merchants: [
        { merchant: 'Biedronka 1234 ', count: 2 },
        { merchant: 'BIEDRONKA WARSZAWA', count: 9 },
        { merchant: 'Lidl', count: 50 },
      ],
    });
    expect(await resolver.resolve('a1', 'expense', 'biedronka', 'auto')).toEqual({
      kind: 'merchant',
      keys: ['biedronka 1234', 'biedronka warszawa'],
      spellings: ['Biedronka 1234 ', 'BIEDRONKA WARSZAWA'],
      name: 'BIEDRONKA WARSZAWA',
      alternatives: [],
    });
    expect(prisma.expense.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { accountId: 'a1', isDeleted: false, merchant: { not: null } },
      }),
    );
  });

  it('unions an exact merchant spelling with longer ones', async () => {
    const { resolver } = setup({
      merchants: [
        { merchant: 'Biedronka', count: 5 },
        { merchant: 'Biedronka 1234', count: 2 },
      ],
    });
    expect(await resolver.resolve('a1', 'expense', 'biedronka', 'auto')).toMatchObject({
      kind: 'merchant',
      keys: ['biedronka', 'biedronka 1234'],
      spellings: ['Biedronka', 'Biedronka 1234'],
      name: 'Biedronka',
    });
  });

  it('lists lower levels as alternatives, never higher ones', async () => {
    const { resolver } = setup({
      categories: [named('c1', 'Кофе')],
      tags: [named('t1', 'Кофе')],
      merchants: [{ merchant: 'Кофе', count: 1 }],
    });
    const r = await resolver.resolve('a1', 'expense', 'кофе', 'auto');
    expect(r).toMatchObject({
      kind: 'category',
      alternatives: [
        { kind: 'tag', name: 'Кофе' },
        { kind: 'merchant', name: 'Кофе' },
      ],
    });
  });

  it('subjectKind text skips the name levels', async () => {
    const { resolver, prisma } = setup({ projects: [named('p1', 'Ремонт')] });
    expect(await resolver.resolve('a1', 'expense', 'Ремонт', 'text')).toEqual({
      kind: 'text',
      text: 'ремонт',
      name: 'Ремонт',
    });
    expect(prisma.project.findMany).not.toHaveBeenCalled();
  });

  it('falls back to text when nothing matches', async () => {
    const { resolver } = setup();
    expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual({
      kind: 'text',
      text: 'ремонт',
      name: 'ремонт',
    });
  });

  it('scopes every query by accountId and isDeleted', async () => {
    const { resolver, prisma } = setup();
    await resolver.resolve('a1', 'expense', 'x', 'auto');
    for (const m of [prisma.project.findMany, prisma.tag.findMany, prisma.category.findMany]) {
      expect(m).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ accountId: 'a1', isDeleted: false }),
        }),
      );
    }
    expect(prisma.category.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ type: 'expense' }) }),
    );
  });

  describe('semantic category step', () => {
    const remont = [
      named('c1', 'Zakupy budowlane'),
      named('c2', 'Plytka'),
      named('c3', 'Jedzenie'),
      { id: 'c4', name: 'Farby', parentId: 'c1' },
    ];
    const textRemont = { kind: 'text', text: 'ремонт', name: 'ремонт' };

    it('unions the categories the model maps a foreign-language topic to, with children', async () => {
      const { resolver, matcher, cache } = setup({ categories: remont, matched: [0, 1] });
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual({
        kind: 'category',
        ids: ['c1', 'c4', 'c2'],
        name: 'Zakupy budowlane + Plytka',
        alternatives: [],
      });
      expect(matcher.match).toHaveBeenCalledWith(
        ['Zakupy budowlane', 'Plytka', 'Jedzenie', 'Farby'],
        'ремонт',
      );
      expect(cache.set).toHaveBeenCalledWith('chart-subj:a1:expense:ремонт', ['c1', 'c2'], 600);
    });

    it('falls through to text when the matcher throws', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      const { resolver, cache } = setup({ categories: remont, matched: new Error('boom') });
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual(textRemont);
      expect(warn).toHaveBeenCalled();
      expect(cache.set).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    it('falls through to text and caches nothing when the matcher reports a failure (null)', async () => {
      const { resolver, matcher, cache } = setup({ categories: remont, matched: null });
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual(textRemont);
      expect(cache.set).not.toHaveBeenCalled();
      await resolver.resolve('a1', 'expense', 'ремонт', 'auto');
      expect(matcher.match).toHaveBeenCalledTimes(2);
    });

    it('falls through to text when the matcher finds nothing', async () => {
      const { resolver, cache } = setup({ categories: remont, matched: [] });
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual(textRemont);
      expect(cache.set).toHaveBeenCalledWith('chart-subj:a1:expense:ремонт', [], 600);
    });

    it('treats "every category" of a 3+ category account as no match', async () => {
      const { resolver } = setup({
        categories: [named('c1', 'A'), named('c2', 'B'), named('c3', 'C')],
        matched: [0, 1, 2],
      });
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual(textRemont);
    });

    it('never calls the matcher when a literal level matched', async () => {
      const { resolver, matcher } = setup({
        projects: [named('p1', 'Ремонт')],
        categories: remont,
        matched: [0],
      });
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toMatchObject({
        kind: 'project',
        id: 'p1',
      });
      expect(matcher.match).not.toHaveBeenCalled();
    });

    it('never calls the matcher for an explicit subject kind', async () => {
      const { resolver, matcher } = setup({ categories: remont, matched: [0] });
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'text')).toEqual(textRemont);
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'category')).toEqual(textRemont);
      expect(matcher.match).not.toHaveBeenCalled();
    });

    it('income passes income categories to the matcher and keys the cache by measure', async () => {
      const { resolver, prisma, cache } = setup({
        categories: [named('i1', 'Wynagrodzenie')],
        matched: [0],
      });
      expect(await resolver.resolve('a1', 'income', 'зарплата', 'auto')).toMatchObject({
        kind: 'category',
        ids: ['i1'],
        name: 'Wynagrodzenie',
      });
      for (const call of prisma.category.findMany.mock.calls) {
        expect(call[0].where).toEqual({ accountId: 'a1', isDeleted: false, type: 'income' });
      }
      expect(cache.set).toHaveBeenCalledWith('chart-subj:a1:income:зарплата', ['i1'], 600);
    });

    it('a second resolve hits the cache and does not call the matcher', async () => {
      const { resolver, matcher } = setup({ categories: remont, matched: [0, 1] });
      const first = await resolver.resolve('a1', 'expense', 'ремонт', 'auto');
      const second = await resolver.resolve('a1', 'expense', 'Ремонт 🔨', 'auto');
      expect(second).toEqual(first);
      expect(matcher.match).toHaveBeenCalledTimes(1);
    });

    it('a cached "no match" is honoured without a model call', async () => {
      const { resolver, matcher, cache } = setup({ categories: remont, matched: [0] });
      await cache.set('chart-subj:a1:expense:ремонт', [], 600);
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual(textRemont);
      expect(matcher.match).not.toHaveBeenCalled();
    });

    it('drops cached ids that no longer exist, rebuilding from the current list', async () => {
      const { resolver, matcher, cache } = setup({ categories: remont, matched: [0] });
      await cache.set('chart-subj:a1:expense:ремонт', ['gone', 'c2'], 600);
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual({
        kind: 'category',
        ids: ['c2'],
        name: 'Plytka',
        alternatives: [],
      });
      expect(matcher.match).not.toHaveBeenCalled();
    });

    it('is text when none of the cached ids exist any more', async () => {
      const { resolver, matcher, cache } = setup({ categories: remont, matched: [0] });
      await cache.set('chart-subj:a1:expense:ремонт', ['gone'], 600);
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual(textRemont);
      expect(matcher.match).not.toHaveBeenCalled();
    });
  });

  describe('semantic step metering (beforeModelCall)', () => {
    const cats = [named('c1', 'Zakupy budowlane'), named('c2', 'Plytka'), named('c3', 'Jedzenie')];

    it('calls beforeModelCall once, before the matcher, on a semantic-cache miss', async () => {
      const { resolver, matcher } = setup({ categories: cats, matched: [0] });
      const before = jest.fn().mockResolvedValue(true);
      expect(
        await resolver.resolve('a1', 'expense', 'ремонт', 'auto', { beforeModelCall: before }),
      ).toMatchObject({ kind: 'category', ids: ['c1'] });
      expect(before).toHaveBeenCalledTimes(1);
      expect(before.mock.invocationCallOrder[0]).toBeLessThan(
        matcher.match.mock.invocationCallOrder[0],
      );
    });

    it('returns rate_limited and never calls the matcher when beforeModelCall says no', async () => {
      const { resolver, matcher, cache } = setup({ categories: cats, matched: [0] });
      const before = jest.fn().mockResolvedValue(false);
      expect(
        await resolver.resolve('a1', 'expense', 'ремонт', 'auto', { beforeModelCall: before }),
      ).toEqual({ kind: 'rate_limited' });
      expect(matcher.match).not.toHaveBeenCalled();
      expect(cache.set).not.toHaveBeenCalled();
    });

    it('does not call beforeModelCall on a semantic-cache hit or a literal match', async () => {
      const { resolver, cache } = setup({
        projects: [named('p1', 'Dom')],
        categories: cats,
        matched: [0],
      });
      await cache.set('chart-subj:a1:expense:ремонт', ['c2'], 600);
      const before = jest.fn().mockResolvedValue(true);
      expect(
        await resolver.resolve('a1', 'expense', 'ремонт', 'auto', { beforeModelCall: before }),
      ).toMatchObject({ kind: 'category', ids: ['c2'] });
      expect(
        await resolver.resolve('a1', 'expense', 'dom', 'auto', { beforeModelCall: before }),
      ).toMatchObject({ kind: 'project' });
      expect(before).not.toHaveBeenCalled();
    });
  });

  describe('semantic step shape', () => {
    it('treats every top-level category picked (children not listed) as "everything"', async () => {
      const { resolver } = setup({
        categories: [
          named('c1', 'A'),
          named('c2', 'B'),
          named('c3', 'C'),
          { id: 'c4', name: 'A1', parentId: 'c1' },
        ],
        matched: [0, 1, 2],
      });
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual({
        kind: 'text',
        text: 'ремонт',
        name: 'ремонт',
      });
    });

    it('drops a picked child whose parent is also picked', async () => {
      const { resolver, cache } = setup({
        categories: [
          named('c1', 'Dom'),
          { id: 'c2', name: 'Farby', parentId: 'c1' },
          named('c3', 'Jedzenie'),
          named('c4', 'Auto'),
        ],
        matched: [0, 1],
      });
      expect(await resolver.resolve('a1', 'expense', 'ремонт', 'auto')).toEqual({
        kind: 'category',
        ids: ['c1', 'c2'],
        name: 'Dom',
        alternatives: [],
      });
      expect(cache.set).toHaveBeenCalledWith('chart-subj:a1:expense:ремонт', ['c1'], 600);
    });

    it('loads categories once on the semantic fall-through path', async () => {
      const { resolver, prisma } = setup({
        categories: [named('c1', 'Zakupy budowlane'), named('c2', 'Jedzenie')],
        matched: [0],
      });
      await resolver.resolve('a1', 'expense', 'ремонт', 'auto');
      expect(prisma.category.findMany).toHaveBeenCalledTimes(1);
    });
  });
});
