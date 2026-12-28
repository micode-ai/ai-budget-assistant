import { executeSql } from './client';
import { CHILD_QUEUE_MAX_ATTEMPTS, CHILD_QUEUE_TYPES_SQL } from './childQueue.constants';
import { ENTITY_QUEUE_MAX_ATTEMPTS, ENTITY_QUEUE_TYPES_SQL } from './entityQueue.constants';
import type { PendingEntity, PendingRow } from '@/features/syncStatus/pendingSyncSummary';

/** Tables whose `sync_status` is a trustworthy pending marker (all have updated_at). */
export const PENDING_SYNC_TABLES: PendingEntity[] = [
  'expenses',
  'incomes',
  'account_transfers',
  'currency_exchanges',
  'budgets',
  'investment_transactions',
];

/**
 * Rows not yet acknowledged by the server, grouped per table and status. Web mock returns [].
 *
 * Soft-deleted rows are left out: a delete is sent once at delete time and its row is never
 * marked synced afterwards, and the push loops skip `isDeleted` rows, so a deleted row stays
 * `pending` forever. Counting them showed "Waiting to sync: 52" right after a successful sync
 * (ABA-729). The count must match what a sync would actually upload.
 */
export async function loadPendingRows(): Promise<PendingRow[]> {
  const out: PendingRow[] = [];
  for (const entity of PENDING_SYNC_TABLES) {
    // Sequential on purpose: one SQLite connection (see offline-first-sync wiki).
    const rows = await executeSql<{ status: string; n: number; oldest: number | null }>(
      `SELECT sync_status AS status, COUNT(*) AS n, MIN(updated_at) AS oldest
       FROM ${entity} WHERE sync_status IN ('pending', 'error') AND is_deleted = 0
       GROUP BY sync_status`,
    );
    for (const r of rows) {
      out.push({
        entity,
        status: r.status === 'error' ? 'error' : 'pending',
        count: Number(r.n),
        oldestUpdatedAt: Number(r.oldest ?? 0),
      });
    }
  }
  out.push(...(await loadPendingQueueRows('child_costs', CHILD_QUEUE_TYPES_SQL, CHILD_QUEUE_MAX_ATTEMPTS)));
  out.push(...(await loadPendingQueueRows('tags_projects', ENTITY_QUEUE_TYPES_SQL, ENTITY_QUEUE_MAX_ATTEMPTS)));
  return out;
}

/**
 * Child costs (ABA-747), tags and projects sync through the device `sync_queue`, not a
 * `sync_status` column, so the tables above never see them (ABA-994). A change still in good
 * standing counts: one the drain will drop (attempts at the cap) does not, since no sync uploads
 * it. A change the server has rejected at least once is `error`; one never tried, or waiting for
 * its expense to reach the server, is `pending`. Counted per queued change, across accounts, like
 * the tables.
 */
async function loadPendingQueueRows(
  entity: PendingEntity,
  typesSql: string,
  maxAttempts: number,
): Promise<PendingRow[]> {
  const rows = await executeSql<{ status: string; n: number; oldest: number | null }>(
    `SELECT CASE WHEN attempts > 0 THEN 'error' ELSE 'pending' END AS status, COUNT(*) AS n, MIN(created_at) AS oldest
     FROM sync_queue WHERE entity_type IN ${typesSql} AND COALESCE(attempts, 0) < ?
     GROUP BY 1`,
    [maxAttempts],
  );
  return rows.map((r) => ({
    entity,
    status: r.status === 'error' ? ('error' as const) : ('pending' as const),
    count: Number(r.n),
    oldestUpdatedAt: Number(r.oldest ?? 0),
  }));
}
