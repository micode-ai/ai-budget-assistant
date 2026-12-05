import React from 'react';
import { ContextHint } from '@/components/shared/ContextHint';
import { useTrackSubscriptionHint } from '@/features/contextHints/useTrackSubscriptionHint';

/**
 * H9 in the Plan tab's Subscriptions section (slot `planSubscriptions`): the first merchant charged
 * monthly that is not tracked yet. Rendered by `PlanSectionCard`, so `PlanMobile` and `PlanDesktop`
 * both get it; `ContextHint` adapts to the width itself.
 */
export function PlanSubscriptionsHint() {
  const { view } = useTrackSubscriptionHint({ slot: 'planSubscriptions' });
  if (!view) return null;
  return (
    <ContextHint
      variant="inline"
      text={view.text}
      actionLabel={view.actionLabel}
      onAction={view.onAction}
      onDismiss={view.onDismiss}
    />
  );
}
