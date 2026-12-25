import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useStyles, type Theme } from '@/theme';
import { hasActiveFilters, receiptTitle } from '@/features/receipt/receiptVault';
import type { useReceiptVault } from '@/hooks/useReceiptVault';
import { ReceiptThumb } from './ReceiptThumb';
import { ReceiptVaultFilters } from './ReceiptVaultFilters';
import { ReceiptVaultExportButton } from './ReceiptVaultExportButton';
import { ReceiptVaultStates } from './ReceiptVaultStates';
import { fontFamilies } from '@/theme/typography';

export function ReceiptVaultMobile({
  vault,
  includeIncome,
  onToggleIncome,
}: {
  vault: ReturnType<typeof useReceiptVault>;
  includeIncome: boolean;
  onToggleIncome: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const { filters, setFilters, items, total, loading, error, loaded, refresh, loadMore, merchants } = vault;
  return (
    <FlatList
      data={items}
      keyExtractor={(r) => r.id}
      numColumns={2}
      columnWrapperStyle={styles.col}
      contentContainerStyle={styles.content}
      onEndReached={loadMore}
      onEndReachedThreshold={0.6}
      refreshControl={<RefreshControl refreshing={loading && loaded} onRefresh={refresh} />}
      ListHeaderComponent={
        <View>
          <ReceiptVaultFilters filters={filters} onChange={setFilters} merchants={merchants} compact />
          <ReceiptVaultExportButton
            filters={filters}
            disabled={!loaded || (items.length === 0 && !includeIncome)}
            includeIncome={includeIncome}
            onToggleIncome={onToggleIncome}
          />
          {loaded && items.length > 0 && <Text style={styles.count}>{t('receiptVault.count', { count: total })}</Text>}
        </View>
      }
      ListEmptyComponent={
        <ReceiptVaultStates
          loaded={loaded}
          loading={loading}
          error={error}
          count={items.length}
          filtered={hasActiveFilters(filters)}
          onRetry={refresh}
        />
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => router.push(`/expense/${item.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`${receiptTitle(item)} ${item.date.slice(0, 10)}`}
        >
          <ReceiptThumb expenseId={item.id} encrypted={item.encrypted} isPdf={item.isPdf} style={styles.thumb} />
          <View style={styles.meta}>
            <Text style={styles.title} numberOfLines={1}>
              {item.encrypted ? t('receiptVault.encrypted') : receiptTitle(item) || t('receiptVault.untitled')}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {item.date.slice(0, 10)}
              {item.encrypted ? '' : ` · ${formatCurrency(item.amount, item.currencyCode)}`}
            </Text>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

const createStyles = (theme: Theme) => ({
  content: { paddingBottom: theme.spacing[6] },
  col: { gap: theme.spacing[3], paddingHorizontal: theme.spacing[4], marginBottom: theme.spacing[3] },
  count: { color: theme.colors.textTertiary, fontFamily: fontFamilies.regular, fontSize: 12, paddingHorizontal: theme.spacing[4], marginBottom: theme.spacing[2] },
  card: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    overflow: 'hidden' as const,
  },
  thumb: { height: 160, width: '100%' as const },
  meta: { padding: theme.spacing[3], gap: 2 },
  title: { color: theme.colors.textPrimary, fontFamily: fontFamilies.semiBold, fontSize: 14 },
  sub: { color: theme.colors.textTertiary, fontFamily: fontFamilies.regular, fontSize: 12 },
});
