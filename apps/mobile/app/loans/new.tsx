import React from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LoadGate } from '@/components/loans/LoadGate';
import { LoanForm } from '@/components/loans/LoanForm';
import { useLoans } from '@/features/loans/useLoans';

/** `/loans/new` adds; `/loans/new?id=` edits. */
export default function LoanFormScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { loans, loaded, failed, reload } = useLoans();

  if (!id) return <LoanForm />;
  const loan = loans.find((l) => l.id === id);
  // The form takes its initial values once, so it mounts only when the loan is in.
  if (!loaded || !loan) return <LoadGate failed={failed || loaded} onRetry={reload} />;
  return (
    <>
      <Stack.Screen options={{ title: t('loans.editTitle') }} />
      <LoanForm key={loan.id} loan={loan} />
    </>
  );
}
