import React, { useEffect } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { useInstallmentStore } from '@/stores/installmentStore';
import { InstallmentPlanDetail } from '@/components/installments/InstallmentPlanDetail';

/**
 * One instalment plan (ABA-914). Thin: the body is `InstallmentPlanDetail`,
 * which the desktop dialog hosts too; the header (title + back) is registered
 * in `app/_layout.tsx`. Also the target of an instalment reminder push.
 */
export default function InstallmentPlanScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const isService = useInstallmentStore((s) => !!s.plans.find((p) => p.id === id)?.service);
  useEffect(() => {
    if (isService) navigation.setOptions({ title: t('servicePlans.detailTitle') });
  }, [isService, navigation, t]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <InstallmentPlanDetail planId={String(id ?? '')} />
    </SafeAreaView>
  );
}
