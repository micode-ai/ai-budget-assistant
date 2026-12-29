import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTheme } from '@/theme';
import { ServicePlanForm } from '@/components/installments/ServicePlanForm';

/** New advance-payment plan. Thin: the desktop dialog hosts the same form. */
export default function NewServicePlanScreen() {
  const theme = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <ServicePlanForm
        onDone={(plan) => router.replace({ pathname: '/installments/[id]', params: { id: plan.id } } as never)}
      />
    </SafeAreaView>
  );
}
