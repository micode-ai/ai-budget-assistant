import i18n from '@/i18n';
import { useExpenseStore } from '@/stores/expenseStore';
import { showAlert } from '@/utils/alert';

/**
 * Asked after a repeating expense is tied to a plan: the plan expects the next payments, and so does the
 * repeat, so forecasts would count the bill twice. `expenseIds` are server ids.
 */
export function offerStopRepeating(expenseIds: string[]): void {
  if (expenseIds.length === 0) return;
  const stop = async () => {
    const { expenses, stopRecurringExpense } = useExpenseStore.getState();
    const local = (id: string) => expenses.find((e) => e.id === id || e.serverId === id)?.id ?? id;
    const results = await Promise.allSettled(expenseIds.map((id) => stopRecurringExpense(local(id))));
    if (results.some((r) => r.status === 'rejected')) {
      showAlert(i18n.t('common.error'), i18n.t('servicePlans.repeat.failed'));
    }
  };
  showAlert(i18n.t('servicePlans.repeat.title'), i18n.t('servicePlans.repeat.body'), [
    { text: i18n.t('servicePlans.repeat.keep'), style: 'cancel' },
    { text: i18n.t('servicePlans.repeat.stop'), onPress: () => void stop() },
  ]);
}
