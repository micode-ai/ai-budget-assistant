/**
 * What a server pull may not touch (ABA-1102). Shared by the expense and income
 * merges, so both decide alike which local rows are newer than the server's list.
 */

/** A row's sync marker as SQLite holds it, deleted rows included. */
export interface RowSyncState {
  id: string;
  syncStatus: string;
  updatedAt: number;
}

/**
 * The income a counted transfer creates. The transfer owns it: the server makes it together
 * with the transfer and refuses it on `POST /incomes` (its id is not a UUID). So it is never
 * pushed, and the server's copy always replaces the local one.
 */
export const isTransferIncomeId = (id: string): boolean => id.startsWith('transfer-income-');

/** How long a pull waits for the push before it. Past this the unsent rows are simply protected. */
export const PUSH_BEFORE_PULL_MS = 10_000;

/**
 * Wait for the push, so the list requested next already holds what it sent. Bounded:
 * a stalled push must not keep the pull from running. Never rejects.
 */
export async function settlePush(
  push: Promise<unknown>,
  /** Stops the wait early: the user switched accounts, and the new one loads after this run. */
  isStale: () => boolean = () => false,
  maxMs: number = PUSH_BEFORE_PULL_MS,
): Promise<void> {
  let timer: ReturnType<typeof setInterval> | undefined;
  const startedAt = Date.now();
  const limit = new Promise<void>((resolve) => {
    timer = setInterval(() => {
      if (isStale() || Date.now() - startedAt >= maxMs) resolve();
    }, Math.min(200, maxMs));
  });
  const done = push.then(
    () => undefined,
    (e) => console.warn('[sync] push before pull failed:', e instanceof Error ? e.message : String(e)),
  );
  await Promise.race([done, limit]);
  clearInterval(timer);
}

/**
 * Ids the pull must leave alone: rows the server has not acknowledged, and rows
 * written since `before` was read — the server's list was requested before that
 * write, so its copy is older. `before` is read just ahead of the request.
 */
export function protectedRowIds(before: RowSyncState[], now: RowSyncState[]): Set<string> {
  const earlier = new Map(before.map((r) => [r.id, r]));
  const ids = new Set<string>();
  for (const r of before) if (r.syncStatus !== 'synced') ids.add(r.id);
  for (const r of now) {
    const was = earlier.get(r.id);
    if (r.syncStatus !== 'synced' || (was && was.updatedAt !== r.updatedAt)) ids.add(r.id);
  }
  return ids;
}

/**
 * The list is newest first and capped. When it was cut off, a local row at or before
 * the oldest returned date may exist on the server without being in the list, so its
 * absence proves nothing. Returns that date, or null when the list is complete.
 */
export function truncatedBefore(result: {
  data: { date: Date | string }[];
  pagination?: { total: number };
}): number | null {
  const total = result.pagination?.total;
  if (total === undefined || total <= result.data.length) return null;
  return result.data.reduce((min, r) => Math.min(min, new Date(r.date).getTime()), Infinity);
}

/**
 * Whether a row was edited or deleted while its push was in flight: the answer then speaks
 * for the older values, and must not mark the newer edit (or the delete) as sent.
 */
export function changedDuringPush<T extends { id: string; updatedAt?: Date | string }>(
  sent: T,
  inStoreBefore: T[],
  inStoreNow: T[],
): boolean {
  const current = inStoreNow.find((r) => r.id === sent.id);
  if (!current) return inStoreBefore.some((r) => r.id === sent.id);
  return new Date(current.updatedAt ?? 0).getTime() !== new Date(sent.updatedAt ?? 0).getTime();
}

/**
 * Web has no SQLite: the store is the only copy of a row not sent yet, and replacing it
 * with the server's list dropped that row. Unsent rows keep their local version.
 */
export function keepUnsentInMemory<T extends { id: string; syncStatus: string }>(
  server: T[],
  inMemory: T[],
  isUnsent: (row: T) => boolean,
): T[] {
  const listed = new Set(server.map((r) => r.id));
  // A synced row the server lists is the server's; a row it does not list yet is kept.
  const kept = inMemory.filter((r) => isUnsent(r) && (r.syncStatus !== 'synced' || !listed.has(r.id)));
  if (kept.length === 0) return server;
  const keptIds = new Set(kept.map((r) => r.id));
  return [...kept, ...server.filter((r) => !keptIds.has(r.id))];
}
