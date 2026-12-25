import { useMemo, useState } from 'react';
import { View, TextInput, TouchableOpacity, Text, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { DatePicker } from '@/components/DatePicker';
import { MerchantPickerSheet } from '@/components/MerchantPickerSheet';
import { useCategoryStore } from '@/stores/categoryStore';
import { categoryLabel } from '@/utils/entityLabel';
import { getIntlLocale } from '@/i18n';
import { toDateInputValue, fromDateInputValue } from '@/utils/dateInput';
import {
  EMPTY_VAULT_FILTERS,
  VAULT_PERIODS,
  categoryFilter,
  hasActiveFilters,
  type ReceiptVaultFilters as Filters,
  type ReceiptVaultMerchant,
  type VaultPeriod,
  type VaultMode,
  incomeVaultFilters,
} from '@/features/receipt/receiptVault';
import { fontFamilies } from '@/theme/typography';

const PERIOD_LABEL: Record<VaultPeriod, string> = {
  all: 'receiptVault.periodAll',
  thisMonth: 'receiptVault.periodThisMonth',
  lastMonth: 'receiptVault.periodLastMonth',
  last3Months: 'receiptVault.period3Months',
  thisYear: 'receiptVault.periodThisYear',
  lastYear: 'receiptVault.periodLastYear',
  custom: 'receiptVault.periodCustom',
};

/** `YYYY-MM-DD` shown as a localized day; read as a calendar day, never through UTC. */
function formatDay(value: string): string {
  const d = fromDateInputValue(value, new Date());
  return d ? d.toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : value;
}

/**
 * The vault's filters, shared by the phone and desktop layouts: free-text search, a period
 * picked from chips (or two days from a calendar), a merchant picked from the merchants that
 * actually have receipts, a category picked from the account's expense categories, and an
 * amount range. Only the search and the amounts are typed.
 */
export function ReceiptVaultFilters({
  filters,
  onChange,
  merchants,
  mode = 'expenses',
}: {
  mode?: VaultMode;
  filters: Filters;
  onChange: (f: Filters) => void;
  merchants: ReceiptVaultMerchant[];
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const categories = useCategoryStore((s) => s.categories);
  const [picking, setPicking] = useState<'start' | 'end' | null>(null);
  const [merchantOpen, setMerchantOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);

  const income = mode === 'income';
  const searchLabel = income ? 'receiptVault.incomeSearchPlaceholder' : 'receiptVault.searchPlaceholder';

  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  const expenseCategories = useMemo(
    () =>
      categories
        .filter((c) => c.type === 'expense' && !c.isDeleted)
        .sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b))),
    [categories],
  );
  const selectedCategory = filters.categoryId
    ? expenseCategories.find((c) => c.id === filters.categoryId)
    : filters.categoryName
      ? expenseCategories.find((c) => c.name === filters.categoryName)
      : undefined;
  const hasCategory = !!(filters.categoryId || filters.categoryName);

  const chip = (active: boolean) => [styles.chip, active && styles.chipActive];
  const chipText = (active: boolean) => [styles.chipText, active && styles.chipTextActive];

  const amountField = (key: 'minAmount' | 'maxAmount', placeholder: string) => (
    <TextInput
      style={[styles.input, styles.amountInput]}
      value={filters[key]}
      onChangeText={(v) => set({ [key]: v } as Partial<Filters>)}
      placeholder={placeholder}
      placeholderTextColor={theme.colors.textTertiary}
      keyboardType="decimal-pad"
      accessibilityLabel={placeholder}
    />
  );

  const dayButton = (which: 'start' | 'end') => {
    const value = which === 'start' ? filters.startDate : filters.endDate;
    const label = which === 'start' ? t('receiptVault.dateFromLabel') : t('receiptVault.dateToLabel');
    return (
      <TouchableOpacity
        style={[styles.input, styles.dayButton]}
        onPress={() => setPicking(picking === which ? null : which)}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Ionicons name="calendar-outline" size={16} color={theme.colors.textSecondary} />
        <Text style={value ? styles.dayText : styles.dayPlaceholder} numberOfLines={1}>
          {value ? `${label} ${formatDay(value)}` : label}
        </Text>
      </TouchableOpacity>
    );
  };

  const pickerValue = (() => {
    const raw = picking === 'start' ? filters.startDate : filters.endDate;
    return (raw && fromDateInputValue(raw, new Date())) || new Date();
  })();

  return (
    <View style={styles.wrap}>
      <View style={styles.searchRow}>
        <Ionicons name="search" size={16} color={theme.colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          value={filters.search}
          onChangeText={(v) => set({ search: v })}
          placeholder={t(searchLabel)}
          placeholderTextColor={theme.colors.textTertiary}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={t(searchLabel)}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {VAULT_PERIODS.map((p) => (
          <TouchableOpacity
            key={p}
            style={chip(filters.period === p)}
            onPress={() => {
              set({ period: p });
              setPicking(p === 'custom' && !filters.startDate ? 'start' : null);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: filters.period === p }}
          >
            <Text style={chipText(filters.period === p)}>{t(PERIOD_LABEL[p])}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filters.period === 'custom' && (
        <View style={styles.row}>
          {dayButton('start')}
          {dayButton('end')}
        </View>
      )}
      {filters.period === 'custom' && picking && (
        <DatePicker
          value={pickerValue}
          maximumDate={new Date()}
          onChange={(d) => {
            const which = picking;
            setPicking(null);
            if (!d) return;
            set(which === 'start' ? { startDate: toDateInputValue(d) } : { endDate: toDateInputValue(d) });
          }}
        />
      )}

      {/* Merchant and category describe expenses only. */}
      {!income && (
      <View style={styles.row}>
        <TouchableOpacity
          style={[chip(!!filters.merchant), styles.pill]}
          onPress={() => setMerchantOpen(true)}
          accessibilityRole="button"
        >
          <Ionicons name="storefront-outline" size={14} color={filters.merchant ? theme.colors.primary : theme.colors.textTertiary} />
          <Text style={[chipText(!!filters.merchant), styles.pillText]} numberOfLines={1}>
            {filters.merchant || t('receiptVault.merchantAll')}
          </Text>
          {filters.merchant ? (
            <TouchableOpacity onPress={() => set({ merchant: '' })} hitSlop={8} accessibilityLabel={t('receiptVault.clearFilters')}>
              <Ionicons name="close-circle" size={14} color={theme.colors.primary} />
            </TouchableOpacity>
          ) : (
            <Ionicons name="chevron-down" size={14} color={theme.colors.textTertiary} />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[chip(hasCategory), styles.pill]}
          onPress={() => setCategoryOpen((v) => !v)}
          accessibilityRole="button"
        >
          <Ionicons name="pricetag-outline" size={14} color={hasCategory ? theme.colors.primary : theme.colors.textTertiary} />
          <Text style={[chipText(hasCategory), styles.pillText]} numberOfLines={1}>
            {selectedCategory ? categoryLabel(selectedCategory) : filters.categoryName || t('receiptVault.categoryAll')}
          </Text>
          <Ionicons name={categoryOpen ? 'chevron-up' : 'chevron-down'} size={14} color={hasCategory ? theme.colors.primary : theme.colors.textTertiary} />
        </TouchableOpacity>
      </View>
      )}

      {!income && categoryOpen && (
        <View style={styles.categoryWrap}>
          <TouchableOpacity
            style={chip(!hasCategory)}
            onPress={() => {
              set(categoryFilter(null));
              setCategoryOpen(false);
            }}
          >
            <Text style={chipText(!hasCategory)}>{t('receiptVault.categoryAll')}</Text>
          </TouchableOpacity>
          {expenseCategories.map((c) => {
            const active = selectedCategory?.id === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={chip(active)}
                onPress={() => {
                  set(categoryFilter(c));
                  setCategoryOpen(false);
                }}
              >
                <Text style={chipText(active)}>{categoryLabel(c)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <View style={styles.row}>
        {amountField('minAmount', t('receiptVault.amountMin'))}
        {amountField('maxAmount', t('receiptVault.amountMax'))}
      </View>

      {hasActiveFilters(income ? incomeVaultFilters(filters) : filters) && (
        <TouchableOpacity onPress={() => onChange(EMPTY_VAULT_FILTERS)} accessibilityRole="button">
          <Text style={styles.clear}>{t('receiptVault.clearFilters')}</Text>
        </TouchableOpacity>
      )}

      <MerchantPickerSheet
        visible={merchantOpen}
        merchants={merchants.map((m) => m.name)}
        onSelect={(name) => {
          set({ merchant: name });
          setMerchantOpen(false);
        }}
        onClose={() => setMerchantOpen(false)}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  wrap: { gap: theme.spacing[2], paddingHorizontal: theme.spacing[4], paddingVertical: theme.spacing[3] },
  row: { flexDirection: 'row' as const, gap: theme.spacing[2] },
  searchRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: 8,
    paddingHorizontal: theme.spacing[3],
  },
  searchInput: { flex: 1, paddingVertical: theme.spacing[2], color: theme.colors.textPrimary, fontFamily: fontFamilies.regular, fontSize: 14 },
  chipRow: { gap: theme.spacing[2] },
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 24,
    borderWidth: 1,
    backgroundColor: theme.colors.surfaceSecondary,
    borderColor: theme.colors.borderLight,
  },
  chipActive: { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primary },
  chipText: { fontSize: 13, fontFamily: fontFamilies.medium, color: theme.colors.textTertiary },
  chipTextActive: { color: theme.colors.primary },
  pill: { gap: 6, flexShrink: 1, minWidth: 0 },
  pillText: { flexShrink: 1 },
  categoryWrap: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: 8,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
  },
  amountInput: { flex: 1, minWidth: 80 },
  dayButton: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  dayText: { color: theme.colors.textPrimary, fontFamily: theme.fonts.regular, fontSize: 14, flexShrink: 1 },
  dayPlaceholder: { color: theme.colors.textTertiary, fontFamily: theme.fonts.regular, fontSize: 14, flexShrink: 1 },
  clear: { color: theme.colors.primary, fontSize: 13, fontFamily: fontFamilies.semiBold },
});
