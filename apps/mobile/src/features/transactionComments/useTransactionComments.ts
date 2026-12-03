import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CommentEntityType } from '@budget/shared-types';
import { useAccountStore } from '@/stores/accountStore';
import { selectThread, useTransactionCommentStore } from '@/stores/transactionCommentStore';
import { getAccountEncryptionTier } from '@/services/encryptionHelper';
import { commentsAvailable, countRequestIds, threadKey } from './transactionComments';

/**
 * Whether the current account has comment threads at all (ABA-917): a
 * non-personal account that is not end-to-end encrypted. The tier is fetched
 * (and cached for a minute by `encryptionHelper`) only for non-personal
 * accounts, so a personal account never pays a request for a hidden feature.
 */
export function useCommentsAvailability(): { accountId: string | null; available: boolean } {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const accountType = useAccountStore((s) => s.currentAccount()?.type);
  const [tier, setTier] = useState<number | null>(null);

  useEffect(() => {
    setTier(null);
    if (!accountId || !accountType || accountType === 'personal') return;
    let alive = true;
    getAccountEncryptionTier(accountId)
      .then((t) => alive && setTier(t))
      .catch(() => alive && setTier(0));
    return () => {
      alive = false;
    };
  }, [accountId, accountType]);

  return { accountId, available: commentsAvailable(accountType, tier) };
}

/** One transaction's thread: loads on mount, exposes add/remove bound to it. */
export function useTransactionCommentThread(
  accountId: string | null,
  entityType: CommentEntityType,
  entityRef: string,
) {
  const thread = useTransactionCommentStore((s) => selectThread(s, accountId, entityType, entityRef));
  const loadThread = useTransactionCommentStore((s) => s.loadThread);
  const addComment = useTransactionCommentStore((s) => s.addComment);
  const deleteComment = useTransactionCommentStore((s) => s.deleteComment);

  const reload = useCallback(() => {
    if (accountId) void loadThread(accountId, entityType, entityRef);
  }, [accountId, entityType, entityRef, loadThread]);

  useEffect(() => {
    reload();
  }, [reload]);

  const add = useCallback(
    (body: string) => (accountId ? addComment(accountId, entityType, entityRef, body) : Promise.resolve(false)),
    [accountId, entityType, entityRef, addComment],
  );
  const remove = useCallback(
    (commentId: string) =>
      accountId ? deleteComment(accountId, entityType, entityRef, commentId) : Promise.resolve(false),
    [accountId, entityType, entityRef, deleteComment],
  );

  return { thread, reload, add, remove };
}

/** The badge count for one transaction, or 0 when unknown. */
export function useCommentCount(
  accountId: string | null,
  entityType: CommentEntityType,
  entityRef: string,
): number {
  return useTransactionCommentStore((s) =>
    accountId ? (s.counts[threadKey(accountId, entityType, entityRef)] ?? 0) : 0,
  );
}

/**
 * Loads list-badge counts for the rows on screen in ONE call per entity type.
 * Re-asks only when the set of refs changes, never per render.
 */
export function useCommentCounts(
  entityType: CommentEntityType,
  items: { id: string; serverId?: string | null }[],
): void {
  const { accountId, available } = useCommentsAvailability();
  const loadCounts = useTransactionCommentStore((s) => s.loadCounts);
  const refs = useMemo(() => countRequestIds(items), [items]);
  const refsKey = refs.join(',');

  useEffect(() => {
    if (!available || !accountId || refs.length === 0) return;
    void loadCounts(accountId, entityType, refs);
    // refsKey stands in for refs: an equal set must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [available, accountId, entityType, refsKey, loadCounts]);
}
