import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { useExpenseStore } from '@/stores/expenseStore';
import type { BillsChecklistResponse } from '@budget/shared-types';

const REFRESH_DEBOUNCE_MS = 1500;

/**
 * This financial month's bills from `GET /insights/bills-checklist`. `null`
 * while loading, offline, on error, for an encrypted account and when the
 * account has no bills at all — the card is then not drawn. No device-side
 * fallback: ticking needs the server's view of every source together.
 *
 * The Analytics tab stays mounted, so it refetches on focus and (debounced)
 * whenever the expense list changes, so a newly booked bill ticks at once.
 */
export function useBillsChecklist(enabled: boolean): BillsChecklistResponse | null {
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const expenses = useExpenseStore((s) => s.expenses);
  const plans = useInstallmentStore((s) => s.plans);
  const [state, setState] = useState<{ accountId: string; data: BillsChecklistResponse } | null>(null);
  const [tick, setTick] = useState(0);
  const firstFocus = useRef(true);

  // Refetch when the screen regains focus (skip the initial focus: the fetch effect covers it).
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      setTick((n) => n + 1);
    }, []),
  );

  // Refetch (debounced) when the expense list or a payment plan changes.
  const firstList = useRef(true);
  useEffect(() => {
    if (firstList.current) {
      firstList.current = false;
      return;
    }
    const id = setTimeout(() => setTick((n) => n + 1), REFRESH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [expenses, plans]);

  useEffect(() => {
    if (!enabled || !currentAccountId) return;
    let cancelled = false;
    api
      .getBillsChecklist()
      .then((data) => {
        if (!cancelled) setState({ accountId: currentAccountId, data });
      })
      .catch((err) => {
        console.warn('Bills checklist unavailable', err);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, currentAccountId, tick]);

  if (!enabled || !state || state.accountId !== currentAccountId) return null;
  if (state.data.encryptionRestricted || !state.data.items?.length) return null;
  return state.data;
}
