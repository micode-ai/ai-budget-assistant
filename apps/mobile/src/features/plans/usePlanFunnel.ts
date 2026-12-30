import { useCallback, useEffect, useRef } from 'react';
import { trackAction } from '@/services/telemetry';
import { openBilling } from './openBilling';

/** Where plans were offered: the upgrade sheet, the screen after sign-up, Manage Plan. */
export type PlanSurface = 'paywall' | 'plans_welcome' | 'plans_screen';

/**
 * Reports one surface of the payment funnel and opens its checkout.
 *
 * Surface flow: `started` = plans were shown, `completed` = a plan was tapped (each once per mount).
 * `checkout` flow, per attempt: `completed` = the payment page opened, `failed` = it did not.
 * Whether the user PAID is not known here; that is read from the subscriptions table.
 */
export function usePlanFunnel(surface: PlanSurface, shown: boolean) {
  const reportedShown = useRef(false);
  const reportedTap = useRef(false);

  useEffect(() => {
    if (!shown || reportedShown.current) return;
    reportedShown.current = true;
    trackAction(surface, 'started');
  }, [surface, shown]);

  return useCallback(
    async <T,>(getUrl: () => Promise<string>, open: (url: string) => Promise<T>): Promise<T | null> => {
      if (!reportedTap.current) {
        reportedTap.current = true;
        trackAction(surface, 'completed');
      }
      trackAction('checkout', 'started');
      const result = await openBilling(getUrl, open);
      trackAction('checkout', result === null ? 'failed' : 'completed');
      return result;
    },
    [surface],
  );
}
