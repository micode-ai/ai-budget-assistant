import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import type { ServiceCostSummary } from '@budget/shared-types';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import { useInstallmentStore } from '@/stores/installmentStore';

/**
 * What household services cost over the last 12 months. Null until loaded or when the load failed: the card is
 * then left out, never drawn as zero. Read again on focus and when a plan changes (a payment made or linked).
 */
export function useServiceCosts(property?: string) {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const plans = useInstallmentStore((s) => s.plans);
  const [state, setState] = useState<{ key: string; costs: ServiceCostSummary } | null>(null);
  const key = `${accountId}|${property ?? ''}`;

  useFocusEffect(
    useCallback(() => {
      if (!accountId) return;
      let stale = false;
      api
        .getServiceCosts(property)
        .then((costs) => {
          if (!stale) setState({ key, costs });
        })
        .catch((e: unknown) => console.warn('[utilities] costs load failed', e));
      return () => {
        stale = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `plans` is the reload trigger
    }, [accountId, property, key, plans]),
  );
  // Another account's or property's figures are never shown while the new ones load.
  return { costs: state?.key === key ? state.costs : null };
}
