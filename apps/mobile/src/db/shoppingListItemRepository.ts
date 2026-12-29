import { executeSql } from './client';
import type { ShoppingListItem, SyncStatus } from '@budget/shared-types';

interface ShoppingListItemRow {
  id: string;
  account_id: string;
  shopping_list_id: string;
  client_id: string;
  canonical_name: string | null;
  raw_label: string;
  quantity: number;
  unit_price: number | null;
  note: string | null;
  link_url: string | null;
  photo_key: string | null;
  photo_pending: number | null;
  link_pending: number | null;
  is_checked: number;
  added_by_user_id: string | null;
  sort_order: number;
  is_deleted: number;
  sync_status: string;
  sync_version: number;
  created_at: number;
  updated_at: number;
}

// Local-only bookkeeping fields layered on top of the shared-types `ShoppingListItem`
// DTO, which carries no `accountId`/sync/timestamp metadata. Mirrors
// `shoppingListRepository.ts`'s `ShoppingListLocal`.
export interface ShoppingListItemLocal extends ShoppingListItem {
  accountId: string;
  /** `photoKey` (a photo, or its removal) is not on the server yet. */
  photoPending: boolean;
  /** The link was edited here and is not on the server yet. */
  linkPending: boolean;
  isDeleted: boolean;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export function rowToShoppingListItem(row: ShoppingListItemRow): ShoppingListItem {
  return {
    id: row.id,
    shoppingListId: row.shopping_list_id,
    clientId: row.client_id,
    canonicalName: row.canonical_name,
    rawLabel: row.raw_label,
    quantity: row.quantity,
    unitPrice: row.unit_price ?? null,
    note: row.note,
    linkUrl: row.link_url ?? null,
    photoKey: row.photo_key ?? null,
    isChecked: row.is_checked === 1,
    addedByUserId: row.added_by_user_id ?? '',
    sortOrder: row.sort_order,
  };
}

function rowToShoppingListItemLocal(row: ShoppingListItemRow): ShoppingListItemLocal {
  return {
    ...rowToShoppingListItem(row),
    accountId: row.account_id,
    photoPending: row.photo_pending === 1,
    linkPending: row.link_pending === 1,
    isDeleted: row.is_deleted === 1,
    syncStatus: row.sync_status as SyncStatus,
    syncVersion: row.sync_version,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function shoppingListItemToParams(item: ShoppingListItemLocal): (string | number | null)[] {
  return [
    item.id,
    item.accountId,
    item.shoppingListId,
    item.clientId,
    item.canonicalName ?? null,
    item.rawLabel,
    item.quantity,
    item.unitPrice ?? null,
    item.note ?? null,
    item.linkUrl ?? null,
    item.photoKey ?? null,
    item.photoPending ? 1 : 0,
    item.linkPending ? 1 : 0,
    item.isChecked ? 1 : 0,
    item.addedByUserId ?? null,
    item.sortOrder,
    item.isDeleted ? 1 : 0,
    item.syncStatus,
    item.syncVersion,
    item.createdAt.getTime(),
    item.updatedAt.getTime(),
  ];
}

export async function upsertShoppingListItem(item: ShoppingListItemLocal): Promise<void> {
  await executeSql(
    `INSERT INTO shopping_list_items (
      id, account_id, shopping_list_id, client_id, canonical_name, raw_label,
      quantity, unit_price, note, link_url, photo_key, photo_pending, link_pending, is_checked, added_by_user_id, sort_order,
      is_deleted, sync_status, sync_version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      account_id = excluded.account_id,
      shopping_list_id = excluded.shopping_list_id,
      client_id = excluded.client_id,
      canonical_name = excluded.canonical_name,
      raw_label = excluded.raw_label,
      quantity = excluded.quantity,
      unit_price = excluded.unit_price,
      note = excluded.note,
      link_url = excluded.link_url,
      photo_key = excluded.photo_key,
      photo_pending = excluded.photo_pending,
      link_pending = excluded.link_pending,
      is_checked = excluded.is_checked,
      added_by_user_id = excluded.added_by_user_id,
      sort_order = excluded.sort_order,
      is_deleted = excluded.is_deleted,
      sync_status = excluded.sync_status,
      sync_version = excluded.sync_version,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at`,
    shoppingListItemToParams(item),
  );
}

/**
 * Yes/no: does the account hold at least one live item on a live list? A cheap local read for the
 * feature catalog's "You use this" seeding (the server creates an empty default list on first
 * hydrate, so a list alone says nothing).
 */
export async function hasShoppingListItems(accountId: string): Promise<boolean> {
  const rows = await executeSql<{ one: number }>(
    `SELECT 1 AS one FROM shopping_list_items i
       JOIN shopping_lists l ON l.id = i.shopping_list_id
      WHERE i.account_id = ? AND i.is_deleted = 0 AND l.is_deleted = 0
      LIMIT 1`,
    [accountId],
  );
  return rows.length > 0;
}

export async function getItemsForList(listId: string): Promise<ShoppingListItem[]> {
  const rows = await executeSql<ShoppingListItemRow>(
    'SELECT * FROM shopping_list_items WHERE shopping_list_id = ? AND is_deleted = 0 ORDER BY sort_order, created_at',
    [listId],
  );
  return rows.map(rowToShoppingListItem);
}

export async function updateShoppingListItem(
  id: string,
  patch: Partial<ShoppingListItem>,
): Promise<void> {
  const setClauses: string[] = [];
  const params: (string | number | null)[] = [];

  if (patch.canonicalName !== undefined) {
    setClauses.push('canonical_name = ?');
    params.push(patch.canonicalName);
  }
  if (patch.rawLabel !== undefined) {
    setClauses.push('raw_label = ?');
    params.push(patch.rawLabel);
  }
  if (patch.quantity !== undefined) {
    setClauses.push('quantity = ?');
    params.push(patch.quantity);
  }
  if (patch.unitPrice !== undefined) {
    setClauses.push('unit_price = ?');
    params.push(patch.unitPrice);
  }
  if (patch.note !== undefined) {
    setClauses.push('note = ?');
    params.push(patch.note);
  }
  if (patch.linkUrl !== undefined) {
    setClauses.push('link_url = ?', 'link_pending = 1');
    params.push(patch.linkUrl);
  }
  if (patch.isChecked !== undefined) {
    setClauses.push('is_checked = ?');
    params.push(patch.isChecked ? 1 : 0);
  }
  if (patch.sortOrder !== undefined) {
    setClauses.push('sort_order = ?');
    params.push(patch.sortOrder);
  }

  setClauses.push('sync_status = ?');
  params.push('pending');
  setClauses.push('updated_at = ?');
  params.push(Date.now());

  params.push(id);

  await executeSql(
    `UPDATE shopping_list_items SET ${setClauses.join(', ')} WHERE id = ?`,
    params,
  );
}

export async function softDeleteShoppingListItem(id: string): Promise<void> {
  await executeSql(
    `UPDATE shopping_list_items SET is_deleted = 1, sync_status = 'pending', updated_at = ? WHERE id = ?`,
    [Date.now(), id],
  );
}

export async function getPendingShoppingListItems(accountId: string): Promise<ShoppingListItemLocal[]> {
  const rows = await executeSql<ShoppingListItemRow>(
    `SELECT * FROM shopping_list_items WHERE account_id = ? AND sync_status = 'pending'`,
    [accountId],
  );
  return rows.map(rowToShoppingListItemLocal);
}

/** Sets (or with null clears) the photo locally; the row stays pending until it is pushed. */
export async function setShoppingListItemPhotoLocal(id: string, photoKey: string | null): Promise<void> {
  await executeSql(
    `UPDATE shopping_list_items SET photo_key = ?, photo_pending = 1, sync_status = 'pending', updated_at = ? WHERE id = ?`,
    [photoKey, Date.now(), id],
  );
}

/** The server has this photo. A photo changed again meanwhile keeps its own pending mark. */
export async function markShoppingListItemPhotoPushed(id: string, photoKey: string | null): Promise<void> {
  await executeSql(
    `UPDATE shopping_list_items SET photo_pending = 0 WHERE id = ? AND photo_key IS ?`,
    [id, photoKey],
  );
}

/** The server refused the photo for good: the item goes on without it. */
export async function dropShoppingListItemPhoto(id: string, photoKey: string | null): Promise<void> {
  await executeSql(
    `UPDATE shopping_list_items SET photo_key = NULL, photo_pending = 0 WHERE id = ? AND photo_key IS ?`,
    [id, photoKey],
  );
}

/** Photo keys of every live item of every account: the files to keep. */
export async function getShoppingListItemPhotoKeys(): Promise<Set<string>> {
  const rows = await executeSql<{ photo_key: string }>(
    `SELECT photo_key FROM shopping_list_items WHERE photo_key IS NOT NULL AND is_deleted = 0`,
  );
  return new Set(rows.map((r) => r.photo_key));
}

/** A row whose photo is still to be pushed stays pending, or the next pull would wipe the photo. */
export async function markShoppingListItemSynced(id: string, serverId?: string): Promise<void> {
  await executeSql(
    `UPDATE shopping_list_items SET sync_status = CASE WHEN photo_pending = 1 THEN 'pending' ELSE 'synced' END, link_pending = 0, id = COALESCE(?, id) WHERE id = ?`,
    [serverId ?? null, id],
  );
}

// clientId -> created_at (ms epoch), for every local item row regardless of
// deleted/sync_status. Used by the pull-merge to preserve a known row's
// original createdAt instead of re-stamping it on every hydrate().
export async function getShoppingListItemCreatedAtMap(
  accountId: string,
): Promise<Map<string, number>> {
  const rows = await executeSql<{ client_id: string; created_at: number }>(
    'SELECT client_id, created_at FROM shopping_list_items WHERE account_id = ?',
    [accountId],
  );
  const map = new Map<string, number>();
  for (const row of rows) map.set(row.client_id, row.created_at);
  return map;
}
