import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { api } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { openDocument } from '@/features/receipt/openDocument';
import {
  hasActiveFilters,
  incomeVaultFilters,
  type IncomeVaultItem,
  type ReceiptVaultFilters as Filters,
} from '@/features/receipt/receiptVault';
import type { useIncomeVault } from '@/hooks/useIncomeVault';
import { useStyles, useTheme, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { ReceiptVaultFilters } from './ReceiptVaultFilters';
import { ReceiptVaultExportButton } from './ReceiptVaultExportButton';
import { ReceiptVaultStates } from './ReceiptVaultStates';

/**
 * The files attached to the caller's incomes: cards on the phone, a table on desktop web. The row
 * opens the income, the button hands over the file itself.
 */
export function IncomeVaultList({
  vault,
  filters,
  onChange,
  desktop,
}: {
  vault: ReturnType<typeof useIncomeVault>;
  filters: Filters;
  onChange: (f: Filters) => void;
  desktop?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { items, total, loading, error, loaded, refresh, loadMore } = vault;
  const [opening, setOpening] = useState<string | null>(null);

  const open = async (item: IncomeVaultItem) => {
    if (opening) return;
    setOpening(item.documentId);
    try {
      const doc = await api.getIncomeDocument(item.incomeId, item.documentId);
      await openDocument(item.name, doc.dataBase64, doc.mimeType);
    } catch (e) {
      console.warn('[incomeVault] open failed:', e instanceof Error ? e.message : String(e));
      showAlert(t('common.error'), t('receiptVault.openFileError'));
    } finally {
      setOpening(null);
    }
  };

  const title = (item: IncomeVaultItem) =>
    item.encrypted
      ? t('receiptVault.incomeEncrypted')
      : item.description?.trim() || item.category || t('receiptVault.incomeUntitled');
  const amount = (item: IncomeVaultItem) => (item.encrypted ? '—' : formatCurrency(item.amount, item.currencyCode));

  const fileButton = (item: IncomeVaultItem) => (
    <TouchableOpacity
      style={styles.fileButton}
      onPress={() => void open(item)}
      accessibilityRole="button"
      accessibilityLabel={`${t('receiptVault.openFile')} ${item.name}`}
    >
      {opening === item.documentId ? (
        <ActivityIndicator size="small" color={theme.colors.primary} />
      ) : (
        <Ionicons name="download-outline" size={20} color={theme.colors.primary} />
      )}
    </TouchableOpacity>
  );

  return (
    <FlatList
      data={items}
      keyExtractor={(r) => r.documentId}
      contentContainerStyle={[styles.content, desktop && styles.contentDesktop]}
      onEndReached={loadMore}
      onEndReachedThreshold={0.6}
      refreshControl={<RefreshControl refreshing={loading && loaded} onRefresh={refresh} />}
      ListHeaderComponent={
        <View>
          <ReceiptVaultFilters filters={filters} onChange={onChange} merchants={[]} mode="income" />
          <ReceiptVaultExportButton filters={filters} mode="income" disabled={!loaded || items.length === 0} />
          <Text style={styles.note}>{t('receiptVault.incomeOwnOnly')}</Text>
          {loaded && items.length > 0 && <Text style={styles.note}>{t('receiptVault.incomeCount', { count: total })}</Text>}
          {desktop && (
            <View style={[styles.row, styles.headRow]}>
              <Text style={[styles.th, styles.cDate]}>{t('receiptVault.colDate')}</Text>
              <Text style={[styles.th, styles.cName]}>{t('receiptVault.colDescription')}</Text>
              <Text style={[styles.th, styles.cName]}>{t('receiptVault.colFile')}</Text>
              <Text style={[styles.th, styles.cAmount]}>{t('receiptVault.colAmount')}</Text>
              <View style={styles.fileButton} />
            </View>
          )}
        </View>
      }
      ListEmptyComponent={
        <ReceiptVaultStates
          income
          loaded={loaded}
          loading={loading}
          error={error}
          count={items.length}
          filtered={hasActiveFilters(incomeVaultFilters(filters))}
          onRetry={refresh}
        />
      }
      renderItem={({ item }) => (
        <View style={[styles.row, !desktop && styles.card]}>
          <TouchableOpacity
            style={styles.open}
            onPress={() => router.push(`/income/${item.incomeId}`)}
            accessibilityRole="button"
            accessibilityLabel={`${title(item)} ${item.date.slice(0, 10)}`}
          >
            {desktop ? (
              <>
                <Text style={[styles.td, styles.cDate]}>{item.date.slice(0, 10)}</Text>
                <Text style={[styles.td, styles.cName]} numberOfLines={1}>{title(item)}</Text>
                <Text style={[styles.td, styles.cName]} numberOfLines={1}>{item.name}</Text>
                <Text style={[styles.td, styles.cAmount]}>{amount(item)}</Text>
              </>
            ) : (
              <>
                <Ionicons
                  name={item.mimeType === 'application/pdf' ? 'document-text-outline' : 'image-outline'}
                  size={28}
                  color={theme.colors.textTertiary}
                />
                <View style={styles.meta}>
                  <Text style={styles.title} numberOfLines={1}>{title(item)}</Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {item.date.slice(0, 10)} · {amount(item)}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>{item.name}</Text>
                </View>
              </>
            )}
          </TouchableOpacity>
          {fileButton(item)}
        </View>
      )}
    />
  );
}

const createStyles = (theme: Theme) => ({
  content: { paddingBottom: theme.spacing[6] },
  contentDesktop: { paddingHorizontal: theme.spacing[4] },
  note: { color: theme.colors.textTertiary, fontFamily: fontFamilies.regular, fontSize: 12, paddingHorizontal: theme.spacing[4], marginBottom: theme.spacing[2] },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  headRow: { gap: theme.spacing[3] },
  card: {
    marginHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    paddingHorizontal: theme.spacing[3],
  },
  open: { flex: 1, minWidth: 0, flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3] },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: theme.colors.textPrimary, fontFamily: fontFamilies.semiBold, fontSize: 14 },
  sub: { color: theme.colors.textTertiary, fontFamily: fontFamilies.regular, fontSize: 12 },
  th: { color: theme.colors.textTertiary, fontSize: 12, fontFamily: fontFamilies.semiBold },
  td: { color: theme.colors.textPrimary, fontFamily: fontFamilies.regular, fontSize: 14 },
  cDate: { width: 110 },
  cName: { flex: 1, minWidth: 0 },
  cAmount: { width: 120, textAlign: 'right' as const },
  fileButton: { width: 44, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const },
});
