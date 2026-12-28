import { executeSql } from './client';
import { ENTITY_QUEUE_TYPES_SQL } from './entityQueue.constants';

export type QueuedEntityType = 'tag' | 'project';
export type QueuedEntityOperation = 'create' | 'update' | 'delete';

export interface NewQueuedEntityChange {
  entityType: QueuedEntityType;
  entityId: string;
  operation: QueuedEntityOperation;
  accountId: string;
  payload: {
    /** The row as it was right after the change. Absent for a delete. */
    row?: Record<string, any>;
    /** The fields an update changed. Names, not values: a cleared field must survive JSON. */
    keys?: string[];
  };
}

export interface QueuedEntityChange extends NewQueuedEntityChange {
  id: string;
  attempts: number;
}

interface QueueRow {
  id: string;
  entity_type: string;
  entity_id: string;
  operation: string;
  payload: string;
  account_id: string;
  attempts: number | null;
}

let queueSeq = 0;
function queueId(): string {
  queueSeq = (queueSeq + 1) % 1_000_000;
  return `eq-${Date.now().toString(36)}-${queueSeq.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function enqueueEntityChange(change: NewQueuedEntityChange): Promise<void> {
  // A delete makes the earlier changes of the row moot, and one of them being held must not hold it.
  if (change.operation === 'delete') {
    await executeSql('DELETE FROM sync_queue WHERE entity_type = ? AND entity_id = ?', [
      change.entityType,
      change.entityId,
    ]);
  }
  await executeSql(
    `INSERT INTO sync_queue (
      id, entity_type, entity_id, operation, payload, account_id, created_at, attempts
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      queueId(),
      change.entityType,
      change.entityId,
      change.operation,
      JSON.stringify(change.payload),
      change.accountId,
      Date.now(),
      0,
    ],
  );
}

/** The account's queued tag and project changes in the order they were made. */
export async function getQueuedEntityChanges(accountId: string): Promise<QueuedEntityChange[]> {
  const rows = await executeSql<QueueRow>(
    `SELECT id, entity_type, entity_id, operation, payload, account_id, attempts FROM sync_queue
     WHERE account_id = ? AND entity_type IN ${ENTITY_QUEUE_TYPES_SQL}
     ORDER BY created_at ASC, rowid ASC`,
    [accountId],
  );
  return rows.map((r) => ({
    id: r.id,
    entityType: r.entity_type as QueuedEntityType,
    entityId: r.entity_id,
    operation: r.operation as QueuedEntityOperation,
    payload: JSON.parse(r.payload),
    accountId: r.account_id,
    attempts: r.attempts ?? 0,
  }));
}

/** Ids of rows with a queued change. A pull must not overwrite them with the server's older copy. */
export async function getPendingEntityIds(entityType: QueuedEntityType): Promise<Set<string>> {
  const rows = await executeSql<{ entity_id: string }>(
    'SELECT entity_id FROM sync_queue WHERE entity_type = ?',
    [entityType],
  );
  return new Set(rows.map((r) => r.entity_id));
}

export async function deleteQueuedEntityChange(id: string): Promise<void> {
  await executeSql('DELETE FROM sync_queue WHERE id = ?', [id]);
}

export async function recordEntityQueueFailure(id: string, error: string): Promise<void> {
  await executeSql(
    'UPDATE sync_queue SET attempts = attempts + 1, last_error = ?, last_attempt_at = ? WHERE id = ?',
    [error, Date.now(), id],
  );
}

/** Point the queued changes of a row at the id the server answers to. */
export async function retargetEntityChanges(
  entityType: QueuedEntityType,
  fromId: string,
  toId: string,
): Promise<void> {
  await executeSql('UPDATE sync_queue SET entity_id = ? WHERE entity_type = ? AND entity_id = ?', [
    toId,
    entityType,
    fromId,
  ]);
}

export async function markEntitySynced(entityType: QueuedEntityType, id: string): Promise<void> {
  const table = entityType === 'tag' ? 'tags' : 'projects';
  await executeSql(`UPDATE ${table} SET sync_status = 'synced' WHERE id = ?`, [id]);
}

/** Sign-in on a shared device: the previous user's queued names must not stay or be sent. */
export async function clearEntityQueue(): Promise<void> {
  await executeSql(`DELETE FROM sync_queue WHERE entity_type IN ${ENTITY_QUEUE_TYPES_SQL}`, []);
}
