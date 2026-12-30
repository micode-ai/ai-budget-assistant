import type { Ionicons } from '@expo/vector-icons';
import type { PlanDto } from '@budget/shared-types';

type IconName = keyof typeof Ionicons.glyphMap;

export interface PlanFeature {
  icon: IconName;
  /** Key under `subscription.features`. */
  key: string;
}

/**
 * What a paid plan really unlocks. List only what a free user cannot do: each entry is backed by
 * a server-side gate (the usage, account and member limits, or `RequireTier`). Anomaly detection
 * and currencies used to be listed here although every user has them.
 */
export const PLAN_FEATURES: Record<PlanDto['tier'], PlanFeature[]> = {
  pro: [
    { icon: 'sparkles-outline', key: 'aiRequests300' },
    { icon: 'people-outline', key: 'accounts5' },
    { icon: 'person-add-outline', key: 'members5' },
    { icon: 'analytics-outline', key: 'aiInsights' },
    { icon: 'document-attach-outline', key: 'pdfImport' },
    { icon: 'cart-outline', key: 'basketCompare' },
  ],
  business: [
    { icon: 'infinite-outline', key: 'unlimitedAi' },
    { icon: 'business-outline', key: 'unlimitedAccounts' },
    { icon: 'people-outline', key: 'unlimitedMembers' },
    { icon: 'mail-outline', key: 'weeklyReport' },
  ],
};

/**
 * Whole-percent saving of the yearly price against twelve monthly ones, or null when there is
 * none to show. Never hardcode it: Pro and Business have different ratios.
 */
export function yearlyDiscountPercent(plan: Pick<PlanDto, 'monthly' | 'yearly'>): number | null {
  const full = plan.monthly.amount * 12;
  if (!(full > 0)) return null;
  const percent = Math.round((1 - plan.yearly.amount / full) * 100);
  return percent > 0 ? percent : null;
}
