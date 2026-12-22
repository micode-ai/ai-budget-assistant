import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CategoriesService } from './categories.service';

type Row = Record<string, any>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));
    if (key === 'AND') return (want as Row[]).every((w) => matches(row, w));
    if (want && typeof want === 'object' && 'in' in want) return (want.in as unknown[]).includes(row[key]);
    return (row[key] ?? null) === want;
  });
}

function makeService(seed: Row[]) {
  const rows: Row[] = seed.map((r) => ({
    accountId: 'acc-1', type: 'expense', isDeleted: false, isArchived: false, isSystem: false, parentId: null, ...r,
  }));
  const category = {
    findFirst: jest.fn(async ({ where }: any) => rows.find((r) => matches(r, where)) ?? null),
    findMany: jest.fn(async ({ where }: any) => rows.filter((r) => matches(r, where))),
    updateMany: jest.fn(async ({ where, data }: any) => {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    }),
    create: jest.fn(),
  };
  const cacheService: any = { incr: jest.fn().mockResolvedValue(1) };
  const service = new CategoriesService({ category } as any, { embedAndStore: jest.fn() } as any, cacheService);
  const archived = () => rows.filter((r) => r.isArchived).map((r) => r.id).sort();
  return { service, category, archived, cacheService };
}

const tree = () => [
  { id: 'food', name: 'Food' },
  { id: 'bread', name: 'Bread', parentId: 'food' },
  { id: 'cheese', name: 'Cheese', parentId: 'food' },
  { id: 'car', name: 'Car' },
];

describe('CategoriesService.archive / restore', () => {
  it('archives a parent with its subcategories and nothing else', async () => {
    const { service, archived, cacheService } = makeService(tree());
    const result = await service.archive('acc-1', 'food');
    expect(archived()).toEqual(['bread', 'cheese', 'food']);
    expect(result.categories).toHaveLength(3);
    expect(result.categories[0].updatedAt).toBeInstanceOf(Date);
    expect(cacheService.incr).toHaveBeenCalled();
  });

  it('restoring a subcategory also restores its parent, not its siblings', async () => {
    const { service, archived } = makeService(tree());
    await service.archive('acc-1', 'food');
    await service.restore('acc-1', 'bread');
    expect(archived()).toEqual(['cheese']);
  });

  it('resolves a clientId and refuses a global or foreign category', async () => {
    const { service, archived } = makeService([
      { id: 'srv', clientId: 'local', name: 'Car' },
      { id: 'global', name: 'Other', accountId: null, isSystem: true },
      { id: 'foreign', name: 'X', accountId: 'acc-2' },
    ]);
    await service.archive('acc-1', 'local');
    expect(archived()).toEqual(['srv']);
    await expect(service.archive('acc-1', 'global')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.archive('acc-1', 'foreign')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creating the name of an archived category restores it instead of duplicating', async () => {
    const { service, category, archived } = makeService([{ id: 'car', name: 'Car', isArchived: true }]);
    const created = await service.create('acc-1', 'u1', { name: 'car', type: 'expense' });
    expect(created).toEqual(expect.objectContaining({ id: 'car', isArchived: false }));
    expect(archived()).toEqual([]);
    expect(category.create).not.toHaveBeenCalled();
  });
});
