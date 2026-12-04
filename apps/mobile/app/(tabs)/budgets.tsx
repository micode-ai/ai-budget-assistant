import { Redirect } from 'expo-router';

import { ALL_BUDGETS_ROUTE } from '@/features/plan/planRoutes';

/**
 * The old budgets tab, hidden from the tab bar (`href: null`). Kept so a persisted or external
 * link to it still lands on the budgets list, now at All budgets.
 */
export default function LegacyBudgetsTab() {
  return <Redirect href={ALL_BUDGETS_ROUTE} />;
}
