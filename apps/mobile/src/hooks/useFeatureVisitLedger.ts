import { useEffect } from 'react';
import { useNavigationContainerRef } from 'expo-router';
import { featuresForRouteName, type RouteParams } from '@/features/catalog/featureStatus';
import { useFeatureVisitStore } from '@/stores/featureVisitStore';

/**
 * Feeds the "All features" catalog's visit ledger: marks every feature whose route matches the
 * current screen. Same navigation-ref listener shape as `useTelemetryScreenViews` (never
 * `usePathname()` in `RootNavigator`), but it is independent of telemetry and of the "Share usage
 * statistics" switch — it sends nothing and the ledger never leaves the device. Only the first
 * visit date per feature id is kept, never a count. Gated on sign-in so a signed-out screen is not
 * recorded; the ledger is cleared on sign-out.
 */
export function useFeatureVisitLedger(gateOpen: boolean): void {
  const navigationRef = useNavigationContainerRef();

  useEffect(() => {
    if (!gateOpen) return;
    const record = () => {
      const route = navigationRef.getCurrentRoute();
      if (!route?.name) return;
      // Params let a dynamic route (`help/[id]`) match one specific registry route.
      const ids = featuresForRouteName(route.name, route.params as RouteParams);
      if (ids.length > 0) useFeatureVisitStore.getState().markVisited(ids);
    };
    record();
    return navigationRef.addListener('state', record);
  }, [gateOpen, navigationRef]);
}
