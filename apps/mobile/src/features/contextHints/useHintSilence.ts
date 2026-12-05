import { useMemo } from 'react';
import { useAccountStore } from '../../stores/accountStore';
import { useWhatsNewStore } from '../../stores/whatsNewStore';
import { isDemoAccountId } from '../demo/demoAccount';
import type { HintSilence } from './hintTypes';

/**
 * The silence inputs every hint surface shares. The screen passes what only it knows: whether it
 * draws the first-week card or an anomaly alert (absent = not drawn).
 */
export function useHintSilence(screen: { firstWeekVisible?: boolean; anomalyVisible?: boolean } = {}): HintSilence {
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  // The selector re-runs on every account-store change, so a role or trip-status change re-renders.
  const canEdit = useAccountStore((s) => s.canEdit());
  const whatsNewSession = useWhatsNewStore((s) => s.shownThisSession);
  const firstWeekVisible = screen.firstWeekVisible ?? false;
  const anomalyVisible = screen.anomalyVisible ?? false;
  return useMemo(
    () => ({
      canEdit,
      demo: isDemoAccountId(currentAccountId),
      firstWeekVisible,
      anomalyVisible,
      whatsNewSession,
    }),
    [canEdit, currentAccountId, firstWeekVisible, anomalyVisible, whatsNewSession],
  );
}
