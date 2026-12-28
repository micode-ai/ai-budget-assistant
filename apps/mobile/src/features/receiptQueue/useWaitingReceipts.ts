import { useMemo } from 'react';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { useReceiptQueueStore } from '@/stores/receiptQueueStore';
import { queuedFor, type QueuedReceipt } from './receiptQueue';

/** The waiting receipts of the signed-in user in the current account. */
export function useWaitingReceipts(): QueuedReceipt[] {
  const items = useReceiptQueueStore((s) => s.items);
  const userId = useAuthStore((s) => s.user?.id);
  const accountId = useAccountStore((s) => s.currentAccountId);
  return useMemo(() => queuedFor(items, userId, accountId), [items, userId, accountId]);
}
