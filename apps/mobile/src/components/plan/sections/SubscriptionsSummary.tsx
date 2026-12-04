import React from 'react';
import { router } from 'expo-router';
import { formatCurrency } from '@budget/shared-utils';
import type { UserSubscription } from '@budget/shared-types';
import { getIntlLocale } from '@/i18n';
import { formatPlanDay } from '@/features/plan/planSummaries';
import { PlanRow } from '../PlanSection';

/** The next renewals: name, date, amount. */
export function SubscriptionsSummary({ subscriptions }: { subscriptions: UserSubscription[] }) {
  const locale = getIntlLocale();
  return (
    <>
      {subscriptions.map((sub) => (
        <PlanRow
          key={sub.id}
          title={sub.name}
          value={formatCurrency(sub.amount, sub.currencyCode)}
          caption={formatPlanDay(sub.nextRenewalDate, locale)}
          onPress={() => router.push(`/subscriptions/${encodeURIComponent(sub.id)}`)}
        />
      ))}
    </>
  );
}
