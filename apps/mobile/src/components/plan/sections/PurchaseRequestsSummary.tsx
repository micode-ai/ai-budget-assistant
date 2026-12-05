import React from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { PurchaseRequestRow } from '@/features/plan/planSummaries';
import { PlanRow } from '../PlanSection';

/** Pending requests — the ones waiting for my vote first, marked so — with their amount. */
export function PurchaseRequestsSummary({ requests }: { requests: PurchaseRequestRow[] }) {
  const { t } = useTranslation();
  return (
    <>
      {requests.map((request) => (
        <PlanRow
          key={request.id}
          title={request.title}
          value={formatCurrency(request.amount, request.currency)}
          caption={request.awaitingMyVote ? t('plan.purchaseRequests.awaitingVote') : undefined}
          captionTone={request.awaitingMyVote ? 'warning' : 'default'}
          onPress={() => router.push(`/purchase-requests/${encodeURIComponent(request.id)}` as never)}
        />
      ))}
    </>
  );
}
