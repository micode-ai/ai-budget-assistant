import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { showAlert } from '@/utils/alert';
import { useAccountStore } from '@/stores/accountStore';
import { useConnectivityStore, ensureConnectivityListeners } from '@/services/connectivity';
import { useReceiptQueueStore } from '@/stores/receiptQueueStore';
import { useWaitingReceipts } from '@/features/receiptQueue/useWaitingReceipts';
import { shouldAnnounce } from '@/features/receiptQueue/receiptQueue';

/** Says once that receipts are waiting, when the connection returns or after a restart. */
export function useWaitingReceiptsNotice(enabled: boolean): void {
  const { t } = useTranslation();
  const waiting = useWaitingReceipts();
  const status = useConnectivityStore((s) => s.status);
  const canEdit = useAccountStore((s) => s.canEdit());
  const launchedAt = useRef(Date.now()).current;
  const wasOffline = useRef(false);
  const announced = useRef(new Set<string>());

  useEffect(() => {
    // The offline backoff probe is what notices the connection coming back.
    if (waiting.length > 0) ensureConnectivityListeners();
  }, [waiting.length]);

  useEffect(() => {
    if (status === 'offline') wasOffline.current = true;
    if (!enabled || !canEdit) return;
    const pending = waiting.filter((i) => !announced.current.has(i.id));
    const announce = shouldAnnounce({ pending, status, wasOffline: wasOffline.current, launchedAt });
    // One return of the connection is used up here, whether or not anything was waiting.
    if (status === 'online') wasOffline.current = false;
    if (!announce) return;
    pending.forEach((i) => announced.current.add(i.id));
    if (useReceiptQueueStore.getState().reading) return;
    const first = waiting[0].id;
    showAlert(t('receiptQueue.readyTitle'), t('receiptQueue.readyBody', { count: waiting.length }), [
      { text: t('receiptQueue.later'), style: 'cancel' },
      {
        text: t('receiptQueue.open'),
        onPress: () => router.push({ pathname: '/expense/receipt', params: { queued: first } }),
      },
    ]);
  }, [enabled, canEdit, status, waiting, launchedAt, t]);
}
