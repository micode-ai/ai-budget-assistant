import { ActivityIndicator, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { EmptyState } from '@/components/shared/EmptyState';

/** Shown instead of budget figures until their expenses are loaded (web). */
export function BudgetProgressGate({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: theme.spacing[16] }}>
      {failed ? (
        <EmptyState
          icon="cloud-offline-outline"
          title={t('attachShared.loadFailed')}
          action={{ label: t('common.retry'), onPress: onRetry }}
        />
      ) : (
        <ActivityIndicator size="large" color={theme.colors.primary} />
      )}
    </View>
  );
}
