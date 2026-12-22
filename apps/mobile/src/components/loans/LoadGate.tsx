import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme } from '@/theme';
import { EmptyState } from '@/components/shared/EmptyState';
import { createLoanStyles } from './loanStyles';

/** What a loan screen shows until this account's loans are in: a spinner, or a retry. */
export function LoadGate({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createLoanStyles);
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.center}>
        {failed ? (
          <EmptyState icon="cloud-offline-outline" title={t('loans.loadFailed')} action={{ label: t('common.retry'), onPress: onRetry }} />
        ) : (
          <ActivityIndicator size="large" color={theme.colors.primary} />
        )}
      </View>
    </SafeAreaView>
  );
}
