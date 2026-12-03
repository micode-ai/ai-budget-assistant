import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/theme';
import { InstallmentPlanDetail } from '@/components/installments/InstallmentPlanDetail';

/**
 * One instalment plan (ABA-914). Thin: the body is `InstallmentPlanDetail`,
 * which the desktop dialog hosts too; the header (title + back) is registered
 * in `app/_layout.tsx`. Also the target of an instalment reminder push.
 */
export default function InstallmentPlanScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <InstallmentPlanDetail planId={String(id ?? '')} />
    </SafeAreaView>
  );
}
