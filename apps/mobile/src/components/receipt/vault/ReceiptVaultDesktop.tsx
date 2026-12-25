import { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useStyles, type Theme } from '@/theme';
import { hasActiveFilters, receiptTitle } from '@/features/receipt/receiptVault';
import type { useReceiptVault } from '@/hooks/useReceiptVault';
import { ReceiptThumb } from './ReceiptThumb';
import { ReceiptPdfPreview } from './ReceiptPdfPreview';
import { ReceiptVaultFilters } from './ReceiptVaultFilters';
import { ReceiptVaultExportButton } from './ReceiptVaultExportButton';
import { ReceiptVaultStates } from './ReceiptVaultStates';
import { fontFamilies } from '@/theme/typography';

/** Desktop web (>=1024): dense table on the left, preview pane on the right. */
export function ReceiptVaultDesktop({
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = items.find((r) => r.id === selectedId) ?? items[0] ?? null;

  return (
    <View style={styles.root}>
      <View style={styles.main}>
        <ReceiptVaultFilters filters={filters} onChange={setFilters} merchants={merchants} />
        <ReceiptVaultExportButton
            filters={filters}
            disabled={!loaded || (items.length === 0 && !includeIncome)}
            includeIncome={includeIncome}
            onToggleIncome={onToggleIncome}
          />
        <View style={styles.headRow}>
          <Text style={[styles.th, styles.cDate]}>{t('receiptVault.colDate')}</Text>
          <Text style={[styles.th, styles.cName]}>{t('receiptVault.colMerchant')}</Text>
          <Text style={[styles.th, styles.cAmount]}>{t('receiptVault.colAmount')}</Text>
        </View>
        <FlatList
          data={items}
          keyExtractor={(r) => r.id}
          onEndReached={loadMore}
          onEndReachedThreshold={0.6}
          ListFooterComponent={
            loaded && items.length > 0 ? <Text style={styles.count}>{t('receiptVault.count', { count: total })}</Text> : null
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
              style={[styles.row, selected?.id === item.id && styles.rowSelected]}
              onPress={() => setSelectedId(item.id)}
              accessibilityRole="button"
            >
              <Text style={[styles.td, styles.cDate]}>{item.date.slice(0, 10)}</Text>
              <Text style={[styles.td, styles.cName]} numberOfLines={1}>
                {item.isPdf ? 'PDF · ' : ''}
                {item.encrypted ? t('receiptVault.encrypted') : receiptTitle(item) || t('receiptVault.untitled')}
              </Text>
              <Text style={[styles.td, styles.cAmount]}>
                {item.encrypted ? '—' : formatCurrency(item.amount, item.currencyCode)}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>
      <View style={styles.preview}>
        {selected ? (
          <>
            {selected.isPdf ? (
              <ReceiptPdfPreview key={selected.id} expenseId={selected.id} style={styles.previewImg} />
            ) : (
              <ReceiptThumb key={selected.id} expenseId={selected.id} encrypted={selected.encrypted} style={styles.previewImg} />
            )}
            <TouchableOpacity style={styles.open} onPress={() => router.push(`/expense/${selected.id}`)} accessibilityRole="button">
              <Text style={styles.openText}>{t('receiptVault.openExpense')}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <Text style={styles.td}>{t('receiptVault.selectHint')}</Text>
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  root: { flex: 1, flexDirection: 'row' as const, gap: theme.spacing[4], padding: theme.spacing[4] },
  main: { flex: 1, minWidth: 0 },
  headRow: {
    flexDirection: 'row' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  row: {
    flexDirection: 'row' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  rowSelected: { backgroundColor: theme.colors.primaryLight },
  th: { color: theme.colors.textTertiary, fontSize: 12, fontFamily: fontFamilies.semiBold },
  td: { color: theme.colors.textPrimary, fontFamily: fontFamilies.regular, fontSize: 14 },
  cDate: { width: 110 },
  cName: { flex: 1 },
  cAmount: { width: 120, textAlign: 'right' as const },
  count: { color: theme.colors.textTertiary, fontFamily: fontFamilies.regular, fontSize: 12, padding: theme.spacing[3] },
  preview: { width: 360, gap: theme.spacing[3] },
  previewImg: { width: '100%' as const, height: 480, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.borderLight },
  open: { backgroundColor: theme.colors.primary, borderRadius: 8, paddingVertical: theme.spacing[3], alignItems: 'center' as const },
  openText: { color: theme.colors.textInverse, fontWeight: '600' as const },
});
