import React, { useState } from 'react';
import { router } from 'expo-router';
import { useInstallmentPlans, type PlanScope } from '@/features/installments/useInstallmentPlans';
import { useIsDesktopWeb } from '../webLayout.constants';
import { InstallmentPlansCard } from './InstallmentPlansCard';
import { InstallmentDialogs, type InstallmentDialogState } from './desktop/InstallmentDialogs';

/**
 * Web: the one place that decides on width. The data hook runs ABOVE the
 * split, so a resize across 1024 swaps the layout without re-loading. Below
 * 1024 it is exactly the phone (routes); on desktop the rows sit in a grid and
 * a plan or the create form opens in a dialog over the screen.
 */
export function InstallmentPlansSection({ scope = 'purchases' }: { scope?: PlanScope }) {
  const data = useInstallmentPlans(scope);
  const isDesktop = useIsDesktopWeb();
  const [dialog, setDialog] = useState<InstallmentDialogState>(null);

  if (!isDesktop) {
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

  return (
    <>
      <InstallmentPlansCard
        data={data}
        scope={scope}
        layout="desktop"
        onOpenPlan={(plan) => setDialog({ kind: 'plan', planId: plan.id })}
        onAdd={() => setDialog({ kind: 'create', scope })}
      />
      <InstallmentDialogs state={dialog} onChange={setDialog} />
    </>
  );
}
