/**
 * Deletes the server has not confirmed, on web. Native keeps them as `pending` soft-deleted rows in
 * SQLite; web has none, so a delete made offline was forgotten and the next pull brought the row
 * back. Only ids are stored, per account, and they survive a page reload.
 */
import { Platform } from 'react-native';
import { MMKV } from 'react-native-mmkv';
import type { RowSyncState } from './pullProtection';

type Kind = 'expense' | 'income';

let opened: MMKV | null = null;
/** Opened on first use: native never needs it. */
const storage = (): MMKV => (opened ??= new MMKV({ id: 'web-pending-deletes' }));
const keyOf = (kind: Kind, accountId: string) => `${kind}:${accountId}`;

/** Used when the browser refuses storage, and always the first copy read. */
const memory = new Map<string, string[]>();
/** When a delete was confirmed: a list requested before that still holds the row. */
const confirmedAt = new Map<string, number>();

function read(key: string): string[] {
  const held = memory.get(key);
  if (held) return held;
  try {
    const parsed: unknown = JSON.parse(storage().getString(key) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function write(key: string, ids: string[]): void {
  memory.set(key, ids);
  try {
    if (ids.length > 0) storage().set(key, JSON.stringify(ids));
    else storage().delete(key);
  } catch (e) {
    console.warn('[webPendingDeletes] not stored:', e instanceof Error ? e.message : String(e));
  }
}

export function rememberWebDelete(kind: Kind, accountId: string | null | undefined, id: string): void {
  if (Platform.OS !== 'web' || !accountId) return;
  const key = keyOf(kind, accountId);
  write(key, [id, ...read(key).filter((x) => x !== id)]);
}

export function settleWebDelete(kind: Kind, accountId: string | null | undefined, id: string): void {
  if (Platform.OS !== 'web' || !accountId) return;
  const key = keyOf(kind, accountId);
  write(key, read(key).filter((x) => x !== id));
  confirmedAt.set(`${kind}:${id}`, Date.now());
}

/** The server refused it for good: the row is still there and must be shown again. */
export function dropWebDelete(kind: Kind, accountId: string, id: string): void {
  const key = keyOf(kind, accountId);
  write(key, read(key).filter((x) => x !== id));
}

export const pendingWebDeletes = (kind: Kind, accountId: string): string[] => read(keyOf(kind, accountId));

/**
 * The deletes a pull must respect, in the shape `protectedRowIds` reads: those not confirmed yet
 * and, given the time the list was requested, those confirmed after it.
 */
export function webDeleteStates(kind: Kind, accountId: string, requestedAt?: number): RowSyncState[] {
  const ids = new Set(pendingWebDeletes(kind, accountId));
  if (requestedAt !== undefined) {
    for (const [key, at] of confirmedAt) {
      if (at >= requestedAt && key.startsWith(`${kind}:`)) ids.add(key.slice(kind.length + 1));
    }
  }
  return [...ids].map((id) => ({ id, syncStatus: 'pending', updatedAt: 0 }));
}
