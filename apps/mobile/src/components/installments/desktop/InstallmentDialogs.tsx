import React from 'react';
import { useTranslation } from 'react-i18next';
import { DesktopDialogFrame } from '@/components/DesktopDialogFrame';
import { useInstallmentStore } from '@/stores/installmentStore';
import type { PlanScope } from '@/features/installments/useInstallmentPlans';
import { planTitle } from '@/features/installments/servicePlan';
import { ServicePlanForm } from '../ServicePlanForm';
import { InstallmentPlanDetail } from '../InstallmentPlanDetail';
import { InstallmentPlanForm } from '../InstallmentPlanForm';

export type InstallmentDialogState = { kind: 'plan'; planId: string } | { kind: 'create'; scope: PlanScope } | null;

/**
 * Desktop web only (reached from `InstallmentPlansSection.web.tsx`): the plan
 * and create dialogs HOST the same `InstallmentPlanDetail` / `InstallmentPlanForm`
 * the phone routes render — never a second implementation. A created plan
 * opens straight into its detail.
 */
export function InstallmentDialogs({
  state,
  onChange,
}: {
  state: InstallmentDialogState;
  onChange: (next: InstallmentDialogState) => void;
}) {
  const { t } = useTranslation();
  const plan = useInstallmentStore((s) =>
    state?.kind === 'plan' ? s.plans.find((p) => p.id === state.planId) : undefined,
  );
  if (!state) return null;

  if (state.kind === 'create') {
    const Form = state.scope === 'services' ? ServicePlanForm : InstallmentPlanForm;
    return (
      <DesktopDialogFrame
        title={t(state.scope === 'services' ? 'servicePlans.newTitle' : 'installments.newTitle')}
        titleId="installment-create-dialog-title"
        onRequestClose={() => onChange(null)}
        width={560}
      >
        <Form onDone={(plan) => onChange({ kind: 'plan', planId: plan.id })} />
      </DesktopDialogFrame>
    );
  }

  return (
    <DesktopDialogFrame
      title={plan ? planTitle(plan.name, plan.service, t) : t('installments.detailTitle')}
      titleId="installment-plan-dialog-title"
      onRequestClose={() => onChange(null)}
      width={560}
    >
      <InstallmentPlanDetail planId={state.planId} />
    </DesktopDialogFrame>
  );
}
