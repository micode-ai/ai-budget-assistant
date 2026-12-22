import type { Category } from '@budget/shared-types';

/**
 * What a picker offers: live, not archived — plus the `keepIds`, so a form
 * editing a record that already sits in an archived category still shows it.
 * Never use this to LABEL existing records: they resolve against the full list.
 */
export function pickableCategories<T extends Pick<Category, 'id' | 'isDeleted' | 'isArchived'>>(
  categories: readonly T[],
  keepIds: ReadonlyArray<string | null | undefined> = [],
): T[] {
  const keep = new Set(keepIds);
  return categories.filter((c) => !c.isDeleted && (!c.isArchived || keep.has(c.id)));
}

/**
 * The ids an archive or restore of `id` changes on this device — the server's
 * rule: archive takes the subcategories along, restore also brings the parent.
 */
export function archiveCascadeIds(
  categories: ReadonlyArray<Pick<Category, 'id' | 'parentId'>>,
  id: string,
  archived: boolean,
): string[] {
  const self = categories.find((c) => c.id === id);
  const ids = [id, ...categories.filter((c) => c.parentId === id).map((c) => c.id)];
  if (!archived && self?.parentId) ids.push(self.parentId);
  return ids;
}
