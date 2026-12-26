import i18n from '@/i18n';
import { api } from '@/services/api';
import { useInstallmentStore } from '@/stores/installmentStore';
import { showAlert } from '@/utils/alert';

/**
 * Called after the user deletes one expense: if it was booked by an instalment payment, ask whether
 * that payment should become unpaid again. Silent when it was not, or when the server cannot be
 * reached — the plan detail then offers "Reopen" on the payment whose expense is gone.
 */
export async function offerReopenInstallment(expenseId: string): Promise<void> {
  try {
    const { payment } = await api.getInstallmentByExpense(expenseId);
    if (!payment) return;
    showAlert(
      i18n.t('installments.reopenTitle'),
      (payment.payoffCount ?? 1) > 1
        ? i18n.t('installments.payoff.reopenBody', { name: payment.planName, count: payment.payoffCount })
        : i18n.t('installments.reopenBody', {
            name: payment.planName,
            seq: payment.seq,
            total: payment.paymentCount,
          }),
      [
        { text: i18n.t('installments.keepPaid'), style: 'cancel' },
        {
          text: i18n.t('installments.reopen'),
          onPress: async () => {
            try {
              // `true`: the delete may still be on its way to the server.
              await useInstallmentStore.getState().undoPayment(payment.planId, payment.paymentId, true);
            } catch (e) {
              console.warn('[installments] reopen failed', e);
              showAlert(i18n.t('common.error'), i18n.t('installments.errorGeneric'));
            }
          },
        },
      ],
    );
  } catch (e) {
    console.warn('[installments] expense lookup failed', e);
  }
}
