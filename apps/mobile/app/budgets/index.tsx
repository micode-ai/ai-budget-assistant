import { BudgetsView } from '@/components/budgets/BudgetsView';

import { PrivacyBoundary } from '@/components/PrivacyBoundary';

/** All budgets: today's budgets screen, one tap below the Plan tab. Header in `app/_layout.tsx`. */
export default function AllBudgetsScreen() {
  return <PrivacyBoundary><BudgetsView /></PrivacyBoundary>;
}
