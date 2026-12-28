/** In-memory `sync_queue` for store tests: `jest.mock('../../db/entityQueueRepository')`. */
import type { NewQueuedEntityChange, QueuedEntityChange, QueuedEntityType } from '../entityQueueRepository';

export let queue: QueuedEntityChange[] = [];
let seq = 0;

export function resetQueue(): void {
  queue = [];
}

export const enqueueEntityChange = jest.fn(async (change: NewQueuedEntityChange) => {
  if (change.operation === 'delete') {
    queue = queue.filter((e) => e.entityType !== change.entityType || e.entityId !== change.entityId);
  }
  queue.push({ ...change, payload: JSON.parse(JSON.stringify(change.payload)), id: `q-${++seq}`, attempts: 0 });
});
export const getQueuedEntityChanges = jest.fn(async (accountId: string) =>
  queue.filter((e) => e.accountId === accountId).map((e) => ({ ...e })),
);
export const getPendingEntityIds = jest.fn(
  async (type: QueuedEntityType) => new Set(queue.filter((e) => e.entityType === type).map((e) => e.entityId)),
);
export const deleteQueuedEntityChange = jest.fn(async (id: string) => {
  queue = queue.filter((e) => e.id !== id);
});
export const recordEntityQueueFailure = jest.fn(async (id: string) => {
  const entry = queue.find((e) => e.id === id);
  if (entry) entry.attempts += 1;
});
export const retargetEntityChanges = jest.fn(async (type: QueuedEntityType, from: string, to: string) => {
  for (const e of queue) if (e.entityType === type && e.entityId === from) e.entityId = to;
});
export const markEntitySynced = jest.fn(async () => undefined);
export const clearEntityQueue = jest.fn(async () => resetQueue());
