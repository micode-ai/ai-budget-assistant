import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';

/** Empty / error / first-load states. A failed load is never shown as "no receipts". */
export function ReceiptVaultStates({
  loaded,
  loading,
  error,
  count,
  filtered,
  onRetry,
  income,
}: {
  income?: boolean;
  loaded: boolean;
  loading: boolean;
  error: boolean;
  count: number;
  filtered: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (count > 0) return null;
  const box = { padding: 32, alignItems: 'center' as const, gap: 8 };
  if (error) {
    return (
      <View style={box}>
        <Text style={{ color: theme.colors.textSecondary }}>{t(income ? 'receiptVault.incomeLoadError' : 'receiptVault.loadError')}</Text>
        <TouchableOpacity onPress={onRetry} accessibilityRole="button">
          <Text style={{ color: theme.colors.primary, fontWeight: '600' }}>{t('receiptVault.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }
  if (!loaded || loading) {
    return (
      <View style={box}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }
  return (
    <View style={box}>
      <Text style={{ color: theme.colors.textSecondary, textAlign: 'center' }}>
        {t(
          income
            ? filtered
              ? 'receiptVault.incomeNoMatches'
              : 'receiptVault.incomeEmpty'
            : filtered
              ? 'receiptVault.noMatches'
              : 'receiptVault.empty',
        )}
      </Text>
    </View>
  );
}
