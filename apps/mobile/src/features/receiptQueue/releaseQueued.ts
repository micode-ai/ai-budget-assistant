import { Platform } from 'react-native';
import { waitForServerCreate } from '@/features/expenses/waitForServerCreate';
import { useReceiptQueueStore } from '@/stores/receiptQueueStore';

/** The expense exists: let the photo go. On web it lives only in memory until the server has it. */
export function releaseQueued(id: string, expenseId: string): void {
  if (Platform.OS !== 'web') {
    useReceiptQueueStore.getState().remove(id);
    return;
  }
  void waitForServerCreate(expenseId, 60_000)
    .then((serverId) => {
      if (serverId) useReceiptQueueStore.getState().remove(id);
    })
    .catch((e) => console.warn('[receiptQueue] photo kept:', e instanceof Error ? e.message : String(e)));
}
