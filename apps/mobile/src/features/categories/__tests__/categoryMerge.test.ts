import type { Category } from '@budget/shared-types';
import {
  isGlobalCategory,
  mergeTargets,
  resolveServerCategory,
  type ServerCategoryRow,
} from '../categoryMerge';

const cat = (id: string, over: Partial<Category> = {}): Category =>
  ({
    id,
    name: id,
    type: 'expense',
    isSystem: false,
    isDeleted: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    syncVersion: 0,
    ...over,
  }) as Category;

describe('mergeTargets', () => {
  const list = [
    cat('food'),
    cat('cafe', { parentId: 'food' }),
    cat('salary', { type: 'income' }),
    cat('gone', { isDeleted: true }),
    cat('travel'),
  ];

  it('offers only live categories of the same type, never the source itself', () => {
    expect(mergeTargets(list, list[0]).map((c) => c.id)).toEqual(['cafe', 'travel']);
  });

  it('keeps a child of the source (the server makes it a root)', () => {
    expect(mergeTargets(list, list[0]).some((c) => c.id === 'cafe')).toBe(true);
  });

  it('filters by the source type for income', () => {
    expect(mergeTargets([...list, cat('bonus', { type: 'income' })], list[2]).map((c) => c.id)).toEqual(['bonus']);
  });

  it('is empty without a source or without a candidate', () => {
    expect(mergeTargets(list, null)).toEqual([]);
    expect(mergeTargets([cat('only')], cat('only'))).toEqual([]);
  });
});

describe('resolveServerCategory', () => {
  const server: ServerCategoryRow[] = [
    { id: 'srv-1', clientId: 'local-1', name: 'Food', type: 'expense', accountId: 'acc' },
    { id: 'srv-2', name: 'Travel', type: 'expense', accountId: 'acc' },
    { id: 'srv-3', name: 'Travel', type: 'income', accountId: 'acc' },
    { id: 'srv-4', name: 'Kids', type: 'expense', accountId: 'acc', systemKey: 'kids' },
    { id: 'srv-dead', name: 'Old', type: 'expense', accountId: 'acc', isDeleted: true },
  ];

  it('matches the server id directly', () => {
    expect(resolveServerCategory(cat('srv-2', { name: 'x' }), server)?.id).toBe('srv-2');
  });

  it('matches a local id that is the server row clientId', () => {
    expect(resolveServerCategory(cat('local-1', { name: 'renamed' }), server)?.id).toBe('srv-1');
  });

  it('falls back to the name+type twin, honouring the type', () => {
    expect(resolveServerCategory(cat('device-x', { name: 'Travel' }), server)?.id).toBe('srv-2');
    expect(resolveServerCategory(cat('device-y', { name: 'Travel', type: 'income' }), server)?.id).toBe('srv-3');
  });

  it('matches by system key, but never for the device own seed', () => {
    expect(resolveServerCategory(cat('device-z', { name: 'Children', systemKey: 'kids' }), server)?.id).toBe('srv-4');
    expect(resolveServerCategory(cat('default-exp-kids', { name: 'Children', systemKey: 'kids' }), server)).toBeNull();
  });

  it('never resolves to a deleted server row, and returns null for a local-only category', () => {
    expect(resolveServerCategory(cat('srv-dead', { name: 'Old' }), server)).toBeNull();
    expect(resolveServerCategory(cat('never-synced', { name: 'Brand new' }), server)).toBeNull();
  });
});

describe('isGlobalCategory', () => {
  it('is true only for a system row with no account', () => {
    expect(isGlobalCategory({ id: 's', name: 'x', type: 'expense', isSystem: true, accountId: null })).toBe(true);
    expect(isGlobalCategory({ id: 's', name: 'x', type: 'expense', isSystem: true, accountId: 'acc' })).toBe(false);
    expect(isGlobalCategory({ id: 's', name: 'x', type: 'expense', accountId: null })).toBe(false);
  });
});
