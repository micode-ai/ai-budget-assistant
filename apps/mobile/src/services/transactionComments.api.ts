import type { CommentEntityType, TransactionComment } from '@budget/shared-types';
import { httpClient } from './http-client';

/**
 * Transaction comment threads (ABA-917). Online REST only — no SQLite mirror.
 * Every call names its account explicitly: a thread belongs to the account
 * the transaction lives in, never to whichever account happens to be current
 * when the request resolves.
 */
const scoped = (accountId: string) => ({ headers: { 'X-Account-Id': accountId } });

export const transactionCommentsApi = {
  getTransactionComments(accountId: string, entityType: CommentEntityType, entityId: string) {
    const q = `entityType=${entityType}&entityId=${encodeURIComponent(entityId)}`;
    return httpClient.request<TransactionComment[]>(`/transaction-comments?${q}`, scoped(accountId));
  },

  addTransactionComment(accountId: string, entityType: CommentEntityType, entityId: string, body: string) {
    return httpClient.request<TransactionComment>('/transaction-comments', {
      method: 'POST',
      body: JSON.stringify({ entityType, entityId, body }),
      ...scoped(accountId),
    });
  },

  deleteTransactionComment(accountId: string, commentId: string) {
    return httpClient.request<{ deleted: true }>(`/transaction-comments/${commentId}`, {
      method: 'DELETE',
      ...scoped(accountId),
    });
  },

  /** Counts keyed by the ids sent (server PK or clientId), for list badges. One call for the visible list. */
  getTransactionCommentCounts(accountId: string, entityType: CommentEntityType, ids: string[]) {
    const q = `entityType=${entityType}&ids=${ids.map(encodeURIComponent).join(',')}`;
    return httpClient.request<Record<string, number>>(`/transaction-comments/counts?${q}`, scoped(accountId));
  },
};
