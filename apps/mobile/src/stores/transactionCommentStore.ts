import { create } from 'zustand';
import type { CommentEntityType, TransactionComment } from '@budget/shared-types';
import { api } from '../services/api';
import { threadKey } from '@/features/transactionComments/transactionComments';

/**
 * Transaction comment threads (ABA-917). Online REST, no SQLite mirror: a
 * comment is a conversation between members, and an offline queue would post
 * it after the moment it was about has passed.
 *
 * Every key carries the accountId, so a thread or a count from one account can
 * never be read under another — `reset()` (called on an account switch and on
 * sign-out) only frees memory.
 */
export type ThreadStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'error'
  /** 403: a personal or encrypted account. The surface hides itself. */
  | 'disabled'
  /** 404: the transaction has not reached the server yet. */
  | 'notSynced';

export interface ThreadState {
  status: ThreadStatus;
  comments: TransactionComment[];
}

const EMPTY_THREAD: ThreadState = { status: 'idle', comments: [] };

interface TransactionCommentState {
  threads: Record<string, ThreadState>;
  counts: Record<string, number>;
  loadThread: (accountId: string, entityType: CommentEntityType, entityRef: string) => Promise<void>;
  /** Resolves `true` on success; the caller keeps the draft on `false`. */
  addComment: (
    accountId: string,
    entityType: CommentEntityType,
    entityRef: string,
    body: string,
  ) => Promise<boolean>;
  deleteComment: (
    accountId: string,
    entityType: CommentEntityType,
    entityRef: string,
    commentId: string,
  ) => Promise<boolean>;
  /** `refs` are `commentEntityRef` values; the answer is keyed by them. */
  loadCounts: (accountId: string, entityType: CommentEntityType, refs: string[]) => Promise<void>;
  reset: () => void;
}

const statusOf = (e: unknown): number | undefined =>
  typeof (e as { status?: unknown })?.status === 'number' ? (e as { status: number }).status : undefined;

export function selectThread(
  state: Pick<TransactionCommentState, 'threads'>,
  accountId: string | null,
  entityType: CommentEntityType,
  entityRef: string,
): ThreadState {
  if (!accountId) return EMPTY_THREAD;
  return state.threads[threadKey(accountId, entityType, entityRef)] ?? EMPTY_THREAD;
}

export const useTransactionCommentStore = create<TransactionCommentState>()((set, get) => ({
  threads: {},
  counts: {},

  loadThread: async (accountId, entityType, entityRef) => {
    const key = threadKey(accountId, entityType, entityRef);
    const prev = get().threads[key];
    set((s) => ({
      threads: { ...s.threads, [key]: { status: 'loading', comments: prev?.comments ?? [] } },
    }));
    try {
      const comments = await api.getTransactionComments(accountId, entityType, entityRef);
      set((s) => ({
        threads: { ...s.threads, [key]: { status: 'ready', comments } },
        // Keep the list badge honest: it is keyed by the same ref as the thread.
        counts: { ...s.counts, [key]: comments.length },
      }));
    } catch (e) {
      const code = statusOf(e);
      const status: ThreadStatus = code === 403 ? 'disabled' : code === 404 ? 'notSynced' : 'error';
      // Expected while offline — never console.error (LogBox reads it as a crash).
      console.warn('[transactionComments] load failed:', e);
      set((s) => ({ threads: { ...s.threads, [key]: { status, comments: prev?.comments ?? [] } } }));
    }
  },

  addComment: async (accountId, entityType, entityRef, body) => {
    const key = threadKey(accountId, entityType, entityRef);
    try {
      const created = await api.addTransactionComment(accountId, entityType, entityRef, body.trim());
      set((s) => {
        const thread = s.threads[key] ?? EMPTY_THREAD;
        const comments = [...thread.comments, created];
        return {
          threads: { ...s.threads, [key]: { status: 'ready', comments } },
          counts: { ...s.counts, [key]: comments.length },
        };
      });
      return true;
    } catch (e) {
      console.warn('[transactionComments] add failed:', e);
      return false;
    }
  },

  deleteComment: async (accountId, entityType, entityRef, commentId) => {
    const key = threadKey(accountId, entityType, entityRef);
    try {
      await api.deleteTransactionComment(accountId, commentId);
      set((s) => {
        const thread = s.threads[key] ?? EMPTY_THREAD;
        const comments = thread.comments.filter((c) => c.id !== commentId);
        return {
          threads: { ...s.threads, [key]: { ...thread, comments } },
          counts: { ...s.counts, [key]: comments.length },
        };
      });
      return true;
    } catch (e) {
      console.warn('[transactionComments] delete failed:', e);
      return false;
    }
  },

  loadCounts: async (accountId, entityType, refs) => {
    if (refs.length === 0) return;
    try {
      const result = await api.getTransactionCommentCounts(accountId, entityType, refs);
      set((s) => {
        const counts = { ...s.counts };
        // An id absent from the answer has no comments: clear a stale badge.
        for (const ref of refs) counts[threadKey(accountId, entityType, ref)] = result?.[ref] ?? 0;
        return { counts };
      });
    } catch (e) {
      // A badge is decoration: a failed count leaves the list exactly as it was.
      console.warn('[transactionComments] counts failed:', e);
    }
  },

  reset: () => set({ threads: {}, counts: {} }),
}));
