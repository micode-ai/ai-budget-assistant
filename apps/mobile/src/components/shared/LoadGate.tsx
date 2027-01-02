import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { EmptyState } from './EmptyState';
import { Skeleton } from './Skeleton';

/** Stands in for a list or figures that are not known yet: placeholder rows, or "could not load" with a retry. */
export function LoadGate({ failed, onRetry, rows = 5 }: { failed: boolean; onRetry: () => void; rows?: number }) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (failed) {
    return (
      <EmptyState
        icon="cloud-offline-outline"
        title={t('common.loadFailed')}
        action={{ label: t('common.retry'), onPress: onRetry }}
        style={{ paddingVertical: theme.spacing[16], paddingHorizontal: theme.spacing[4] }}
      />
    );
  }
  return (
    <View style={{ alignSelf: 'stretch', gap: theme.spacing[3], padding: theme.spacing[4] }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={56} />
      ))}
    </View>
  );
}
