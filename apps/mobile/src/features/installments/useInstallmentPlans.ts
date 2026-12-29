import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { InstallmentPayment, InstallmentPlan } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { useAccountStore } from '@/stores/accountStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { hydrateTransactions } from '@/stores/hydrateTransactions';
import { useExpenseStore } from '@/stores/expenseStore';
import { api } from '@/services/api';
import { getIntlLocale } from '@/i18n';
import { showAlert } from '@/utils/alert';
import { toDateInputValue } from '@/utils/dateInput';
import { committedOf, formatPlanDate, nextPendingPayment, splitActive } from './installmentDisplay';

/** `purchases` = bought in instalments (Debts); `services` = advance payments (Utilities). */
export type PlanScope = 'purchases' | 'services';

/**
 * A plans card's data (ABA-914). Called by the section ABOVE
 * its phone/desktop split, so a resize across 1024 never re-runs the load.
 */
export function useInstallmentPlans(scope: PlanScope = 'purchases') {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const canEdit = useAccountStore((s) => s.canEdit());
  const plans = useInstallmentStore((s) => s.plans);
  const status = useInstallmentStore((s) => s.status);
  const serverCommitted = useInstallmentStore((s) => s.committed);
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

  const { active, finished } = useMemo(
    () => splitActive(plans.filter((p) => (scope === 'services') === !!p.service)),
    [plans, scope],
  );
  const committed = useMemo(
    () => (scope === 'services' ? committedOf(active, new Date()) : serverCommitted),
    [scope, active, serverCommitted],
  );
  return { active, finished, status, committed, canEdit, retry: loadPlans };
}

export type InstallmentPlansData = ReturnType<typeof useInstallmentPlans>;

/** Confirm-then-run for pay, undo/reopen and "Cancel plan". Errors surface as an alert. */
export function useInstallmentActions(plan: InstallmentPlan | null, onCancelled?: () => void) {
  const { t } = useTranslation();
  const payPayment = useInstallmentStore((s) => s.payPayment);
  const cancelPlan = useInstallmentStore((s) => s.cancelPlan);
  const undoPayment = useInstallmentStore((s) => s.undoPayment);
  const [busy, setBusy] = useState<'pay' | 'cancel' | 'undo' | null>(null);
  const next = plan ? nextPendingPayment(plan) : null;

  const confirmPay = useCallback(async () => {
    if (!plan || !next) return;
    const copy = plan.service ? 'servicePlans' : 'installments';
    const pay = async (expenseId?: string) => {
      setBusy('pay');
      try {
        await payPayment(plan.id, next.id, expenseId);
        // The expense was booked on the server: pull it into the local list.
        if (!expenseId) {
          void hydrateTransactions({ force: true }).catch((e: unknown) =>
            console.warn('[installments] transaction refresh failed', e),
          );
        }
        showAlert(t(`${copy}.paidTitle`), t(expenseId ? 'servicePlans.linkedBody' : 'installments.paidBody'));
      } catch (e) {
        console.warn('[installments] pay failed', e);
        showAlert(t('common.error'), t('installments.errorGeneric'));
      } finally {
        setBusy(null);
      }
    };
    // A transfer already in the list (a bank import, a scan) is linked, not booked twice. It is looked
    // for around today and around the due date: the payment may be marked long after it was made.
    setBusy('pay');
    const days = [...new Set([toDateInputValue(new Date()), next.dueDate])];
    const lookups = await Promise.allSettled(
      days.map((day) => api.getInstallmentPayoffCandidates(plan.id, day, next.amount)),
    );
    setBusy(null);
    const found = lookups.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))[0];
    const failed = lookups.some((r) => r.status === 'rejected');
    const amount = formatCurrency(next.amount, plan.currencyCode);
    const title = t(`${copy}.payConfirmTitle`, { seq: next.seq, total: plan.paymentCount });
    const cancel = { text: t('common.cancel'), style: 'cancel' as const };
    if (found) {
      const date = formatPlanDate(found.date, getIntlLocale());
      showAlert(title, t('servicePlans.foundBody', { title: found.title || plan.name, date, amount }), [
        cancel,
        { text: t('servicePlans.recordNew'), onPress: () => void pay() },
        { text: t('servicePlans.link'), onPress: () => void pay(found.id) },
      ]);
      return;
    }
    const body = t('installments.payConfirmBody', { amount });
    showAlert(title, failed ? `${body} ${t('installments.payoff.lookupFailed')}` : body, [
      cancel,
      { text: t(plan.service ? 'servicePlans.confirmPaid' : 'installments.pay'), onPress: () => void pay() },
    ]);
  }, [plan, next, payPayment, t]);

  const confirmCancel = useCallback(() => {
    if (!plan) return;
    showAlert(t(plan?.service ? 'servicePlans.cancelConfirmTitle' : 'installments.cancelConfirmTitle'), t('installments.cancelConfirmBody'), [
      { text: t('installments.keepPlan'), style: 'cancel' },
      {
        text: t(plan?.service ? 'servicePlans.cancelPlan' : 'installments.cancelPlan'),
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

  const confirmUndo = useCallback(
    (payment: InstallmentPayment) => {
      if (!plan) return;
      const run = async (removeExpense: boolean) => {
        setBusy('undo');
        try {
          await undoPayment(plan.id, payment.id, removeExpense);
          if (removeExpense && !payment.payoffLinked && payment.expenseId) {
            // The server deleted it: drop the local copy too, then pull.
            await useExpenseStore.getState().dropServerDeletedExpense(payment.expenseId);
            void hydrateTransactions({ force: true }).catch((e: unknown) =>
              console.warn('[installments] transaction refresh failed', e),
            );
          }
        } catch (e) {
          console.warn('[installments] undo failed', e);
          showAlert(t('common.error'), t('installments.errorGeneric'));
        } finally {
          setBusy(null);
        }
      };
      const cancel = { text: t('common.cancel'), style: 'cancel' as const };
      // A payoff is one expense for several payments: the wording says all of them reopen.
      const count = payment.payoffId
        ? plan.payments.filter((p) => p.payoffId === payment.payoffId).length
        : 0;
      if (payment.expenseState === 'deleted') {
        const body = count
          ? t('installments.payoff.deletedBody', { count })
          : t('installments.reopenDeletedBody');
        showAlert(t('installments.reopenTitle'), body, [
          cancel,
          { text: t('installments.reopen'), onPress: () => void run(false) },
        ]);
        return;
      }
      if (count && payment.payoffLinked) {
        showAlert(t('installments.payoff.undoTitle'), t('installments.payoff.undoLinkedBody', { count }), [
          cancel,
          { text: t('installments.undo'), style: 'destructive', onPress: () => void run(false) },
        ]);
        return;
      }
      // Paid before the plan was entered, or linked to an expense the user recorded: nothing to remove.
      if (!payment.expenseId || payment.payoffLinked) {
        showAlert(
          t('installments.undoTitle'),
          t(payment.expenseId ? 'servicePlans.undoLinkedBody' : 'servicePlans.undoPlainBody'),
          [cancel, { text: t('installments.undo'), style: 'destructive', onPress: () => void run(false) }],
        );
        return;
      }
      const changed = payment.expenseState === 'changed';
      const title = t(count ? 'installments.payoff.undoTitle' : 'installments.undoTitle');
      const body = count
        ? t(changed ? 'installments.payoff.undoChangedBody' : 'installments.payoff.undoBody', { count })
        : t(changed ? 'installments.undoChangedBody' : 'installments.undoBody');
      showAlert(title, body, [
        cancel,
        ...(changed ? [{ text: t('installments.keepExpense'), onPress: () => void run(false) }] : []),
        {
          text: t(changed ? 'installments.removeExpense' : 'installments.undo'),
          style: 'destructive' as const,
          onPress: () => void run(true),
        },
      ]);
    },
    [plan, undoPayment, t],
  );

  return { next, busy, confirmPay, confirmCancel, confirmUndo };
}
