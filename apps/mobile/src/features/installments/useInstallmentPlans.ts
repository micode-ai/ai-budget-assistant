import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { InstallmentPlan } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { useAccountStore } from '@/stores/accountStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { hydrateTransactions } from '@/stores/hydrateTransactions';
import { showAlert } from '@/utils/alert';
import { nextPendingPayment, splitActive } from './installmentDisplay';

/**
 * The Debts screen's instalment data (ABA-914). Called by the section ABOVE
 * its phone/desktop split, so a resize across 1024 never re-runs the load.
 */
export function useInstallmentPlans() {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const canEdit = useAccountStore((s) => s.canEdit());
  const plans = useInstallmentStore((s) => s.plans);
  const status = useInstallmentStore((s) => s.status);
  const committed = useInstallmentStore((s) => s.committed);
  const loadPlans = useInstallmentStore((s) => s.loadPlans);

  useEffect(() => {
    void loadPlans();
  }, [accountId, loadPlans]);

  // Back from the detail or create screen: pick up what changed there.
  useFocusEffect(
    useCallback(() => {
      void loadPlans();
    }, [loadPlans]),
  );

  const { active, finished } = useMemo(() => splitActive(plans), [plans]);
  return { active, finished, status, committed, canEdit, retry: loadPlans };
}

export type InstallmentPlansData = ReturnType<typeof useInstallmentPlans>;

/** Confirm-then-run for "Pay next instalment" and "Cancel plan". Errors surface as an alert. */
export function useInstallmentActions(plan: InstallmentPlan | null, onCancelled?: () => void) {
  const { t } = useTranslation();
  const payPayment = useInstallmentStore((s) => s.payPayment);
  const cancelPlan = useInstallmentStore((s) => s.cancelPlan);
  const [busy, setBusy] = useState<'pay' | 'cancel' | null>(null);
  const next = plan ? nextPendingPayment(plan) : null;

  const confirmPay = useCallback(() => {
    if (!plan || !next) return;
    showAlert(
      t('installments.payConfirmTitle', { seq: next.seq, total: plan.paymentCount }),
      t('installments.payConfirmBody', { amount: formatCurrency(next.amount, plan.currencyCode) }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('installments.pay'),
          onPress: async () => {
            setBusy('pay');
            try {
              await payPayment(plan.id, next.id);
              // The expense was booked on the server: pull it into the local list.
              void hydrateTransactions({ force: true }).catch((e: unknown) =>
                console.warn('[installments] transaction refresh failed', e),
              );
              showAlert(t('installments.paidTitle'), t('installments.paidBody'));
            } catch (e) {
              console.warn('[installments] pay failed', e);
              showAlert(t('common.error'), t('installments.errorGeneric'));
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  }, [plan, next, payPayment, t]);

  const confirmCancel = useCallback(() => {
    if (!plan) return;
    showAlert(t('installments.cancelConfirmTitle'), t('installments.cancelConfirmBody'), [
      { text: t('installments.keepPlan'), style: 'cancel' },
      {
        text: t('installments.cancelPlan'),
        style: 'destructive',
        onPress: async () => {
          setBusy('cancel');
          try {
            await cancelPlan(plan.id);
            onCancelled?.();
          } catch (e) {
            console.warn('[installments] cancel failed', e);
            showAlert(t('common.error'), t('installments.errorGeneric'));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }, [plan, cancelPlan, onCancelled, t]);

  return { next, busy, confirmPay, confirmCancel };
}
