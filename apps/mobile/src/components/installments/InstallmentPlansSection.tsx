import React from 'react';
import { router } from 'expo-router';
import { useInstallmentPlans, type PlanScope } from '@/features/installments/useInstallmentPlans';
import { InstallmentPlansCard } from './InstallmentPlansCard';

/**
 * Native: the plans card on the Debts and Utilities screens. A plan opens its own
 * screen, "Add plan" the create screen. The web sibling decides on width and
 * opens dialogs on desktop instead.
 */
export function InstallmentPlansSection({ scope = 'purchases' }: { scope?: PlanScope }) {
  const data = useInstallmentPlans(scope);
  return (
    <InstallmentPlansCard
      data={data}
      scope={scope}
      layout="phone"
      onOpenPlan={(plan) => router.push({ pathname: '/installments/[id]', params: { id: plan.id } } as never)}
      onAdd={() => router.push((scope === 'services' ? '/utilities/new-plan' : '/installments/new') as never)}
    />
  );
}
