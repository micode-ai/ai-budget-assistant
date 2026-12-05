import type { Category } from '@budget/shared-types';
import { initialMergeTargetId, mergeTargets } from '../categoryMerge';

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

const list = [cat('food'), cat('groceries'), cat('cafe'), cat('salary', { type: 'income' }), cat('gone', { isDeleted: true })];

describe('CategoryMergeSheet target', () => {
  it('merge sheet preselects the given target and still allows changing it', () => {
    const targets = mergeTargets(list, list[1]);
    expect(initialMergeTargetId(targets, list[0])).toBe('food');
    // "Back" clears the pick: the picker then offers every target, not only the preselected one.
    expect(targets.map((c) => c.id)).toEqual(['food', 'cafe']);
  });

  it('merge sheet without target behaves as before', () => {
    const targets = mergeTargets(list, list[1]);
    expect(initialMergeTargetId(targets, undefined)).toBeNull();
    expect(initialMergeTargetId(targets, null)).toBeNull();
  });

  it('opens at the picker when the given target is not a valid target', () => {
    const targets = mergeTargets(list, list[1]);
    expect(initialMergeTargetId(targets, list[3])).toBeNull(); // other type
    expect(initialMergeTargetId(targets, list[4])).toBeNull(); // deleted
    expect(initialMergeTargetId(targets, list[1])).toBeNull(); // the source itself
  });
});
