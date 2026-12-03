import React from 'react';
import { router } from 'expo-router';
import { useInstallmentPlans } from '@/features/installments/useInstallmentPlans';
import { InstallmentPlansCard } from './InstallmentPlansCard';

/**
 * Native: the instalment-plans card on the Debts screen. A plan opens its own
 * screen, "Add plan" the create screen. The web sibling decides on width and
 * opens dialogs on desktop instead.
 */
export function InstallmentPlansSection() {
  const data = useInstallmentPlans();
  return (
    <InstallmentPlansCard
      data={data}
      layout="phone"
      onOpenPlan={(plan) => router.push({ pathname: '/installments/[id]', params: { id: plan.id } } as never)}
      onAdd={() => router.push('/installments/new' as never)}
    />
  );
}
