import React from 'react';
import { useTranslation } from 'react-i18next';
import { DesktopDialogFrame } from '@/components/DesktopDialogFrame';
import { useInstallmentStore } from '@/stores/installmentStore';
import { InstallmentPlanDetail } from '../InstallmentPlanDetail';
import { InstallmentPlanForm } from '../InstallmentPlanForm';

export type InstallmentDialogState = { kind: 'plan'; planId: string } | { kind: 'create' } | null;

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
  const planName = useInstallmentStore((s) =>
    state?.kind === 'plan' ? s.plans.find((p) => p.id === state.planId)?.name : undefined,
  );
  if (!state) return null;

  if (state.kind === 'create') {
    return (
      <DesktopDialogFrame
        title={t('installments.newTitle')}
        titleId="installment-create-dialog-title"
        onRequestClose={() => onChange(null)}
        width={560}
      >
        <InstallmentPlanForm onDone={(plan) => onChange({ kind: 'plan', planId: plan.id })} />
      </DesktopDialogFrame>
    );
  }

  return (
    <DesktopDialogFrame
      title={planName ?? t('installments.detailTitle')}
      titleId="installment-plan-dialog-title"
      onRequestClose={() => onChange(null)}
      width={560}
    >
      <InstallmentPlanDetail planId={state.planId} />
    </DesktopDialogFrame>
  );
}
