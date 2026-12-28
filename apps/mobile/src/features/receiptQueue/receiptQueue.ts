/**
 * Receipts photographed without a connection, waiting to be read — the pure half.
 * Contract: `docs/contracts/offline-receipt-scan-queue.md`.
 */
export interface QueuedReceipt {
  id: string;
  userId: string;
  accountId: string;
  /** When the photo was queued; the expense date when the receipt prints none. */
  capturedAt: number;
  /** Storage keys of the photos, top part first. */
  files: string[];
}

export const MAX_QUEUED_RECEIPTS = 20;

/** The waiting receipts of one user in one account, oldest first. */
export function queuedFor(
  items: QueuedReceipt[],
  userId?: string | null,
  accountId?: string | null,
): QueuedReceipt[] {
  if (!userId || !accountId) return [];
  return items
    .filter((i) => i.userId === userId && i.accountId === accountId)
    .sort((a, b) => a.capturedAt - b.capturedAt);
}

/**
 * True when the request never got an answer from the server: `fetch` rejects with
 * a TypeError, and a gateway answers 502/503/504 while the API is away. Anything
 * the server itself decided (limit, validation, unreadable photo) is not this.
 */
export function isUnreachableError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  if (status !== undefined) return status === 502 || status === 503 || status === 504;
  return error instanceof TypeError && /network|fetch|load failed/i.test(error.message);
}

export interface AnnounceInput {
  /** Waiting receipts not yet announced in this launch. */
  pending: QueuedReceipt[];
  status: 'online' | 'offline' | 'unknown';
  /** The app has been offline since the last announcement. */
  wasOffline: boolean;
  launchedAt: number;
}

/** Tell the user when the connection returns, or about receipts left from an earlier launch. */
export function shouldAnnounce({ pending, status, wasOffline, launchedAt }: AnnounceInput): boolean {
  if (status !== 'online' || pending.length === 0) return false;
  return wasOffline || pending.some((i) => i.capturedAt < launchedAt);
}
