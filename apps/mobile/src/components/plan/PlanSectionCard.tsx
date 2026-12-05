import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PLAN_SECTION_ACTIONS, type PlanSectionId } from '@/features/plan/planSections';
import type { PlanScreenData } from '@/features/plan/usePlanScreenData';
import { PlanSection } from './PlanSection';
import { PlanSubscriptionsHint } from './PlanSubscriptionsHint';
import { BudgetsSummary } from './sections/BudgetsSummary';
import { planSectionAttention } from '@/features/plan/planSummaries';
import { CloseOutRow } from './sections/CloseOutRow';
import { DebtsSummary } from './sections/DebtsSummary';
import { GoalsSummary } from './sections/GoalsSummary';
import { GroupsSummary } from './sections/GroupsSummary';
import { PurchaseRequestsSummary } from './sections/PurchaseRequestsSummary';
import { ShoppingSummary } from './sections/ShoppingSummary';
import { SubscriptionsSummary } from './sections/SubscriptionsSummary';
import { WishlistSummary } from './sections/WishlistSummary';

/** i18n keys per section: title, empty invitation, and the "+" accessibility label (existing copy). */
/** `attention`: the word-only screen-reader label of the header dot, for a section that can show one. */
const SECTION_COPY: Record<PlanSectionId, { title: string; empty?: string; addLabel?: string; attention?: string }> = {
  budgets: { title: 'plan.sections.budgets', empty: 'plan.empty.budgets', addLabel: 'budgets.createBudget' },
  goals: { title: 'plan.sections.goals', empty: 'plan.empty.goals', addLabel: 'goals.createGoal' },
  debts: { title: 'plan.sections.debts', empty: 'plan.empty.debts', addLabel: 'debt.addDebt' },
  subscriptions: {
    title: 'plan.sections.subscriptions',
    empty: 'plan.empty.subscriptions',
    addLabel: 'subscriptionManager.addTitle',
  },
  wishlist: { title: 'plan.sections.wishlist', empty: 'plan.empty.wishlist', addLabel: 'wishlist.add' },
  groups: { title: 'plan.sections.groups', empty: 'plan.empty.groups', addLabel: 'groups.newGroup' },
  shopping: { title: 'plan.sections.shopping', empty: 'plan.empty.shopping', addLabel: 'shoppingList.addItem' },
  'purchase-requests': {
    title: 'plan.sections.purchaseRequests',
    empty: 'plan.empty.purchaseRequests',
    addLabel: 'purchaseRequests.new',
    attention: 'plan.purchaseRequests.attention',
  },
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
    case 'groups':
      return <GroupsSummary groups={data.groups} />;
    case 'shopping':
      return <ShoppingSummary items={data.shopping} />;
    case 'purchase-requests':
      return <PurchaseRequestsSummary requests={data.purchaseRequests} />;
  }
}

/**
 * Sections whose "+" a viewer (or an archived trip) keeps, matching the destination: any member may
 * add a shopping item (as on the list screen), and groups are not account-scoped. Purchase requests
 * are not here — their create endpoint is behind `ViewerBlockGuard`.
 */
const ADD_OPEN_TO_VIEWERS: ReadonlySet<PlanSectionId> = new Set<PlanSectionId>(['shopping', 'groups']);

/**
 * One Plan section wired to the screen data: its copy, "+" (editors, plus `ADD_OPEN_TO_VIEWERS`), "See all", retry and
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
  const mayAdd = data.canEdit || ADD_OPEN_TO_VIEWERS.has(id);
  return (
    <PlanSection
      title={t(copy.title)}
      state={data.state[id]}
      emptyText={copy.empty ? t(copy.empty) : undefined}
      onAdd={mayAdd && add ? () => router.push(add as never) : undefined}
      addLabel={copy.addLabel ? t(copy.addLabel) : undefined}
      onSeeAll={() => router.push(seeAll as never)}
      onRetry={data.onRefresh}
      style={style}
      hint={id === 'subscriptions' ? <PlanSubscriptionsHint /> : undefined}
      attention={planSectionAttention(id, { purchaseRequestsPending: data.purchaseRequestsPending })}
      attentionLabel={copy.attention ? t(copy.attention) : undefined}
    >
      {sectionBody(id, data)}
    </PlanSection>
  );
}
