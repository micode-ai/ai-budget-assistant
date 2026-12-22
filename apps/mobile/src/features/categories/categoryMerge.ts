import type { Category } from '@budget/shared-types';

/**
 * Categories `source` may be merged into (ABA-915): live, the same type, not
 * itself. Mirrors the server's preconditions so the picker never offers a
 * target `POST /categories/:id/merge` would refuse for a reason the user can
 * see. A child of the source is allowed — the server makes it a root.
 */
export function mergeTargets(
  categories: Category[],
  source: Pick<Category, 'id' | 'type'> | null | undefined,
): Category[] {
  if (!source) return [];
  return categories.filter((c) => !c.isDeleted && !c.isArchived && c.type === source.type && c.id !== source.id);
}

/** The fields of a `GET /categories` row the resolution below reads. */
export interface ServerCategoryRow {
  id: string;
  clientId?: string | null;
  accountId?: string | null;
  name: string;
  type: string;
  isSystem?: boolean;
  isDeleted?: boolean;
  systemKey?: string | null;
}

/**
 * The server's row for a category this device holds, or `null` when the
 * server has no such category (it never left this device).
 *
 * A local id is not always a server id: a category created on the phone keeps
 * its clientId as its local id, and one created before clientId support keeps
 * a device id the server has never seen (`docs/wiki/features/category-id-resolution.md`).
 * So: the id itself, then the clientId either way round, then the twin by
 * name+type — the one thing both sides still share — and by system key, but
 * never for the device's own `default-*` seed, whose key twin is the account's
 * real standard category (the same exclusion `deleteCategory` makes).
 */
export function resolveServerCategory(
  local: Pick<Category, 'id' | 'clientId' | 'name' | 'type' | 'systemKey'>,
  serverCategories: ServerCategoryRow[],
): ServerCategoryRow | null {
  const live = serverCategories.filter((c) => !c.isDeleted);
  const byId = live.find(
    (c) =>
      c.id === local.id ||
      c.clientId === local.id ||
      (!!local.clientId && (c.id === local.clientId || c.clientId === local.clientId)),
  );
  if (byId) return byId;
  const sameType = live.filter((c) => c.type === local.type);
  const byName = sameType.find((c) => c.name === local.name);
  if (byName) return byName;
  if (local.systemKey && !local.id.startsWith('default-')) {
    return sameType.find((c) => c.systemKey === local.systemKey) ?? null;
  }
  return null;
}

/** A global (system) server row: never a merge source, the server refuses it. */
export function isGlobalCategory(row: ServerCategoryRow): boolean {
  return !!row.isSystem && !row.accountId;
}

/** Why a merge did not happen, for the screen to word. */
export type CategoryMergeFailure =
  | 'offline'
  | 'system'
  | 'targetNotSynced'
  | 'refused'
  | 'failed';

export class CategoryMergeError extends Error {
  constructor(public readonly reason: CategoryMergeFailure, public readonly status?: number) {
    super(`Category merge failed: ${reason}`);
    this.name = 'CategoryMergeError';
  }
}

/**
 * The target the merge sheet opens on (H4 preselects one): its id when it is one of `targets`
 * (live, same type, not the source), else `null` — the picker, as when no target is given.
 */
export function initialMergeTargetId(
  targets: readonly Pick<Category, 'id'>[],
  target: Pick<Category, 'id'> | null | undefined,
): string | null {
  if (!target) return null;
  return targets.some((c) => c.id === target.id) ? target.id : null;
}
