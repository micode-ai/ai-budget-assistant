import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTheme } from '@/theme';
import { InstallmentPlanForm } from '@/components/installments/InstallmentPlanForm';

/**
 * New instalment plan (ABA-914). Thin: the form is `InstallmentPlanForm`,
 * which the desktop dialog hosts too; the header (title + back) is registered
 * in `app/_layout.tsx`. A created plan replaces this screen with its detail.
 */
export default function NewInstallmentPlanScreen() {
  const theme = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <InstallmentPlanForm
        onDone={(plan) => router.replace({ pathname: '/installments/[id]', params: { id: plan.id } } as never)}
      />
    </SafeAreaView>
  );
}
