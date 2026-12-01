import { ChartSubjectResolver, normalizeName } from './chart-subject.resolver';

const named = (id: string, name: string) => ({ id, name });

function setup(
  data: {
    projects?: { id: string; name: string }[];
    categories?: { id: string; name: string; parentId?: string | null }[];
    tags?: { id: string; name: string }[];
    merchants?: { merchant: string; count: number }[];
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
  return { prisma, resolver: new ChartSubjectResolver(prisma as never) };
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
});
