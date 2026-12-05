import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PLAN_SECTION_ACTIONS, type PlanSectionId } from '@/features/plan/planSections';
import type { PlanScreenData } from '@/features/plan/usePlanScreenData';
import { PlanSection } from './PlanSection';
import { PlanSubscriptionsHint } from './PlanSubscriptionsHint';
import { BudgetsSummary } from './sections/BudgetsSummary';
import { CloseOutRow } from './sections/CloseOutRow';
import { DebtsSummary } from './sections/DebtsSummary';
import { GoalsSummary } from './sections/GoalsSummary';
import { SubscriptionsSummary } from './sections/SubscriptionsSummary';
import { WishlistSummary } from './sections/WishlistSummary';

/** i18n keys per section: title, empty invitation, and the "+" accessibility label (existing copy). */
const SECTION_COPY: Record<PlanSectionId, { title: string; empty?: string; addLabel?: string }> = {
  budgets: { title: 'plan.sections.budgets', empty: 'plan.empty.budgets', addLabel: 'budgets.createBudget' },
  goals: { title: 'plan.sections.goals', empty: 'plan.empty.goals', addLabel: 'goals.createGoal' },
  debts: { title: 'plan.sections.debts', empty: 'plan.empty.debts', addLabel: 'debt.addDebt' },
  subscriptions: {
    title: 'plan.sections.subscriptions',
    empty: 'plan.empty.subscriptions',
    addLabel: 'subscriptionManager.addTitle',
  },
  wishlist: { title: 'plan.sections.wishlist', empty: 'plan.empty.wishlist', addLabel: 'wishlist.add' },
  'close-out': { title: 'plan.sections.closeOut' },
};

function sectionBody(id: PlanSectionId, data: PlanScreenData) {
  switch (id) {
    case 'budgets':
      return <BudgetsSummary rows={data.budgets} />;
    case 'goals':
      return <GoalsSummary goals={data.goals} />;
    case 'debts':
      return <DebtsSummary debts={data.debts} />;
    case 'subscriptions':
      return <SubscriptionsSummary subscriptions={data.subscriptions} />;
    case 'wishlist':
      return <WishlistSummary items={data.wishlist} />;
    case 'close-out':
      return <CloseOutRow emphasised={data.closeOutNow} />;
  }
}

/**
 * One Plan section wired to the screen data: its copy, "+" (editors only), "See all", retry and
 * body. The ONE definition both layouts render — `PlanMobile` stacks them, `PlanDesktop` splits
 * them into two columns and passes the desktop card `style`.
 */
export function PlanSectionCard({
  id,
  data,
  style,
}: {
  id: PlanSectionId;
  data: PlanScreenData;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const copy = SECTION_COPY[id];
  const { add, seeAll } = PLAN_SECTION_ACTIONS[id];
  return (
    <PlanSection
      title={t(copy.title)}
      state={data.state[id]}
      emptyText={copy.empty ? t(copy.empty) : undefined}
      onAdd={data.canEdit && add ? () => router.push(add as never) : undefined}
      addLabel={copy.addLabel ? t(copy.addLabel) : undefined}
      onSeeAll={() => router.push(seeAll as never)}
      onRetry={data.onRefresh}
      style={style}
      hint={id === 'subscriptions' ? <PlanSubscriptionsHint /> : undefined}
    >
      {sectionBody(id, data)}
    </PlanSection>
  );
}
