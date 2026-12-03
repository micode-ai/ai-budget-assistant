/**
 * Pure rules for transaction comment threads (ABA-917). No React, no store:
 * everything here is unit-tested in `__tests__/transactionComments.test.ts`.
 */
import type { AccountType, CommentEntityType } from '@budget/shared-types';

/** The server keeps at most this many characters per comment (`COMMENT_MAX_LENGTH`). */
export const COMMENT_MAX_LENGTH = 1000;

/** The counts endpoint reads at most 200 ids per call; anything past it is ignored server-side. */
export const COUNTS_BATCH_LIMIT = 200;

/**
 * Whether the comment surface exists for an account. Mirrors the server's
 * `assertEnabled`: never on a personal account, never on an encrypted one
 * (the server cannot encrypt a comment body). `encryptionTier === null` means
 * "not known yet" and keeps the surface hidden, so nothing flashes in and out.
 */
export function commentsAvailable(
  accountType: AccountType | null | undefined,
  encryptionTier: number | null,
): boolean {
  if (!accountType || accountType === 'personal') return false;
  if (encryptionTier === null) return false;
  return encryptionTier === 0;
}

/**
 * The id the API should be given for a transaction. The server resolves an id
 * OR a clientId inside the account, so the server PK (`serverId`) is preferred
 * and the local row id — the clientId on a device — is the fallback.
 */
export function commentEntityRef(item: { id: string; serverId?: string | null }): string {
  return item.serverId || item.id;
}

/**
 * The store key for a thread AND for its list-badge count. Both are keyed by the
 * ref the client sent (`commentEntityRef`): the counts endpoint answers by the
 * incoming id, resolving a clientId to the server PK itself.
 */
export function threadKey(accountId: string, entityType: CommentEntityType, entityRef: string): string {
  return `${accountId}:${entityType}:${entityRef}`;
}

/** Refs to ask counts for, deduped, capped at the server's limit. */
export function countRequestIds(items: { serverId?: string | null; id: string }[]): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const ref = commentEntityRef(item);
    if (seen.has(ref)) continue;
    seen.add(ref);
    ids.push(ref);
    if (ids.length >= COUNTS_BATCH_LIMIT) break;
  }
  return ids;
}

export type CommentTime =
  | { kind: 'justNow' }
  | { kind: 'minutes'; n: number }
  | { kind: 'hours'; n: number }
  | { kind: 'date' };

/** How long ago a comment was written, bucketed for display. A future time (clock skew) is "just now". */
export function commentTime(createdAt: string | Date, now: Date = new Date()): CommentTime {
  const ms = now.getTime() - new Date(createdAt).getTime();
  if (!Number.isFinite(ms) || ms < 60_000) return { kind: 'justNow' };
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return { kind: 'minutes', n: minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { kind: 'hours', n: hours };
  return { kind: 'date' };
}

/** A trimmed body is sendable when it is non-empty and within the server limit. */
export function canSendComment(body: string): boolean {
  const trimmed = body.trim();
  return trimmed.length > 0 && trimmed.length <= COMMENT_MAX_LENGTH;
}

export interface CommentPushData {
  transactionCommentEntityType?: unknown;
  transactionCommentEntityId?: unknown;
  accountId?: unknown;
}

export interface CommentPushRoute {
  pathname: '/expense/[id]' | '/income/[id]';
  params: { id: string; openComments: '1' };
  accountId?: string;
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined);

/**
 * Where a comment push opens: the transaction's detail with its thread opened.
 * `null` when the payload is not a comment push (an ordinary `shared_expense`).
 * Untrusted input — it is push payload.
 */
export function commentPushRoute(data: CommentPushData): CommentPushRoute | null {
  const type = data.transactionCommentEntityType;
  const id = str(data.transactionCommentEntityId);
  if ((type !== 'expense' && type !== 'income') || !id) return null;
  return {
    pathname: type === 'expense' ? '/expense/[id]' : '/income/[id]',
    params: { id, openComments: '1' },
    accountId: str(data.accountId),
  };
}
