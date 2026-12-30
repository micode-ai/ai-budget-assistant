import { useEffect } from 'react';
import { AppState } from 'react-native';
import { ensureConnectivityListeners, useConnectivityStore } from '@/services/connectivity';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { useWalletStore } from '@/stores/walletStore';
import { createTransferQueueFlusher } from '@/features/wallet/transferQueueFlusher';

/**
 * Sends what was recorded offline (account transfers, expenses, incomes) when connectivity
 * returns or the app comes back to the foreground, instead of waiting for the next wallet
 * screen load, pull-to-refresh or cold start. Push only: it does not pull.
 * Only the trigger is new; the queue and its idempotency live in
 * `syncPendingTransfersAction`.
 */
export function useTransferQueueAutoFlush(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    ensureConnectivityListeners();
    const flusher = createTransferQueueFlusher({
      flush: async () => {
        await Promise.allSettled([
          useWalletStore.getState().syncPendingTransfers(),
          useExpenseStore.getState().syncPendingExpenses(),
          useIncomeStore.getState().syncPendingIncomes(),
        ]);
      },
      now: () => Date.now(),
    });

    const unsubscribe = useConnectivityStore.subscribe((state, prev) => {
      if (state.status === 'online' && prev.status === 'offline') void flusher.request();
    });
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') void flusher.request();
    });
    return () => {
      unsubscribe();
      appState.remove();
    };
  }, [enabled]);
}
