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
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((n) => n + 1), []);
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
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `plans` and `version` are reload triggers
    }, [accountId, property, key, plans, version]),
  );
  // Another account's or property's figures are never shown while the new ones load.
  const costs = state?.key === key ? state.costs : null;
  // Bills the user took out keep the card on screen, or they could not be put back.
  return { costs: costs && (costs.services.length > 0 || costs.ignored.length > 0) ? costs : null, reload };
}
