import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme } from '@/theme';
import { UNCATEGORIZED_CATEGORY_FILTER } from '@/stores/expenseStore';
import { categoryLabel } from '@/utils/entityLabel';
import { fontFamilies } from '@/theme/typography';
import { getIntlLocale } from '@/i18n';
import type { ExpenseFilters } from '@/stores/expenseStore.types';
import { transactionDay } from '@/features/analytics/localDayKey';
import { useClearedControls } from '@/features/expenses/useClearedControls';
import { CLEARED_EXPENSE_FILTERS } from '@/features/expenses/clearFilters';
import { usePaymentFilter } from '@/features/expenses/usePaymentFilter';
import { ExpenseFilterSheet } from './ExpenseFilterSheet';
import { SORT_LABEL_KEYS, type TransactionSort } from '@/features/expenses/amountSort';
import { MerchantVariantHint } from '@/components/merchants/MerchantVariantHint';
import { replaceMergedMerchants } from '@/features/contextHints/merchantHints';

type DateRange = 'week' | 'month' | 'year' | 'all' | 'custom';

interface IncomeFilters {
  dateRange: DateRange;
  categoryId: string | null;
  searchQuery: string;
  customMonth?: number;
  customYear?: number;
}

export interface Category {
  id: string;
  name: string;
  icon?: string | null;
  type: string;
  isDeleted?: boolean;
}

const MONTH_KEYS = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
] as const;
const DATE_RANGES: DateRange[] = ['week', 'month', 'year', 'all', 'custom'];

interface Props {
  activeTab: 'expenses' | 'income';
  expenseFilters: ExpenseFilters;
  setExpenseFilters: (update: Partial<ExpenseFilters>) => void;
  incomeFilters: IncomeFilters;
  setIncomeFilters: (update: Partial<IncomeFilters>) => void;
  categories: Category[];
  merchantList: string[];
  /** `null` while the rows it sums are not known. */
  filteredTotal: number | null;
  baseCurrency: string;
  /** A slot ranked above H6 draws its hint (one hint per screen, `pickScreenSlot`). */
  merchantHintSuppressed?: boolean;
  sort: TransactionSort;
  onSort: (sort: TransactionSort) => void;
}

export function ExpenseFilterBar({
  activeTab,
  expenseFilters,
  setExpenseFilters,
  incomeFilters,
  setIncomeFilters,
  categories,
  merchantList,
  filteredTotal,
  baseCurrency,
  merchantHintSuppressed = false,
  sort,
  onSort,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  const payment = usePaymentFilter();
  const cleared = useClearedControls();

  const isExpense = activeTab === 'expenses';
  const currentFilters = isExpense ? expenseFilters : incomeFilters;
  const setCurrentFilters = isExpense
    ? (u: Partial<ExpenseFilters>) => setExpenseFilters(u)
    : (u: Partial<IncomeFilters>) => setIncomeFilters(u);

  const selectedCategory = categories.find((c) => c.id === currentFilters.categoryId);
  const hasMerchants = expenseFilters.merchants.length > 0;
  // "No category" is offered on both tabs and stored as a sentinel id.
  const categoryText =
    currentFilters.categoryId === UNCATEGORIZED_CATEGORY_FILTER
      ? t('expenses.categoryNone')
      : selectedCategory
        ? categoryLabel(selectedCategory)
        : t('expenses.categoryAll');

  const formatDay = (day: string) =>
    transactionDay(day).toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

  // Whatever narrows the list is named above it: the controls themselves are behind the button.
  const active: { key: string; label: string; clear: () => void }[] = [];
  if (currentFilters.categoryId !== null) {
    active.push({ key: 'category', label: categoryText, clear: () => setCurrentFilters({ categoryId: null }) });
  }
  if (isExpense) {
    const { merchants, uncheckedOnly, recurringOnly } = expenseFilters;
    if (hasMerchants) {
      active.push({
        key: 'merchants',
        label: merchants.length === 1 ? merchants[0] : `${t('expenses.merchant')}: ${merchants.length}`,
        clear: () => setExpenseFilters({ merchants: [] }),
      });
    }
    if (payment.payment) {
      active.push({ key: 'payment', label: payment.selectedLabel, clear: () => payment.setPayment(null) });
    }
    if (uncheckedOnly) {
      active.push({
        key: 'unchecked',
        label: t('expenses.clearedUncheckedOnly'),
        clear: () => setExpenseFilters({ uncheckedOnly: false }),
      });
    }
    if (recurringOnly) {
      active.push({
        key: 'recurring',
        label: t('expenses.recurringOnly'),
        clear: () => setExpenseFilters({ recurringOnly: false }),
      });
    }
  }
  const activeCount = active.length;
  // Fixed dates (an Analytics slice, an imported statement) replace the period; they are not set in the sheet.
  const fixedRange = !isExpense
    ? null
    : cleared.range
      ? { ...cleared.range, clear: cleared.clearRange }
      : payment.dayRange
        ? { ...payment.dayRange, clear: payment.clearDayRange }
        : null;
  if (fixedRange) {
    active.unshift({
      key: 'range',
      label: `${formatDay(fixedRange.from)} – ${formatDay(fixedRange.to)}`,
      clear: fixedRange.clear,
    });
  }

  // The sort gets a chip too, but it narrows nothing: not counted on the button, not "cleared".
  const chips =
    sort === 'newest'
      ? active
      : [...active, { key: 'sort', label: t(SORT_LABEL_KEYS[sort]), clear: () => onSort('newest') }];

  const clearAll = () => {
    if (isExpense) {
      setExpenseFilters(CLEARED_EXPENSE_FILTERS);
    } else {
      setIncomeFilters({ categoryId: null });
    }
  };

  const customMonth = currentFilters.customMonth ?? new Date().getMonth();
  const customYear = currentFilters.customYear ?? new Date().getFullYear();

  const goPrevMonth = () => {
    const prevMonth = customMonth === 0 ? 11 : customMonth - 1;
    const prevYear = customMonth === 0 ? customYear - 1 : customYear;
    setCurrentFilters({ customMonth: prevMonth, customYear: prevYear });
  };

  const goNextMonth = () => {
    const nextMonth = customMonth === 11 ? 0 : customMonth + 1;
    const nextYear = customMonth === 11 ? customYear + 1 : customYear;
    setCurrentFilters({ customMonth: nextMonth, customYear: nextYear });
  };

  return (
    <>
      {/* Filters button, then the period chips */}
      <View style={styles.topRow}>
      <TouchableOpacity
        style={[
          styles.filterButton,
          { backgroundColor: theme.colors.surfaceSecondary, borderColor: theme.colors.borderLight },
          activeCount > 0 && { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primary },
        ]}
        onPress={() => setSheetOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={activeCount > 0 ? `${t('expenses.filters')}: ${activeCount}` : t('expenses.filters')}
      >
        <Ionicons
          name="options-outline"
          size={16}
          color={activeCount > 0 ? theme.colors.primary : theme.colors.textSecondary}
        />
        <Text
          style={[
            styles.periodChipText,
            { color: activeCount > 0 ? theme.colors.primary : theme.colors.textSecondary },
          ]}
        >
          {activeCount > 0 ? `${t('expenses.filters')} · ${activeCount}` : t('expenses.filters')}
        </Text>
      </TouchableOpacity>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.periodScroll}
        contentContainerStyle={styles.periodRow}
      >
        {DATE_RANGES.map((range) => {
          const isActive = currentFilters.dateRange === range;
          return (
            <TouchableOpacity
              key={range}
              style={[
                styles.periodChip,
                { backgroundColor: theme.colors.surfaceSecondary, borderColor: theme.colors.borderLight },
                isActive && { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primary },
              ]}
              onPress={() => {
                const now = new Date();
                const update =
                  range === 'custom'
                    ? { dateRange: range, customMonth: now.getMonth(), customYear: now.getFullYear() }
                    : { dateRange: range };
                setCurrentFilters(update);
              }}
            >
              <Text
                style={[
                  styles.periodChipText,
                  { color: theme.colors.textTertiary },
                  isActive && { color: theme.colors.primary },
                ]}
              >
                {t(`expenses.period${range.charAt(0).toUpperCase()}${range.slice(1)}` as any)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      </View>

      {/* What is applied now, each with its own way out */}
      {(chips.length > 0 || (isExpense && payment.untagged > 0)) && (
        <View style={styles.activeRow}>
          {chips.map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={f.clear}
              accessibilityRole="button"
              accessibilityLabel={`${t(f.key === 'sort' ? 'expenses.sortReset' : 'expenses.clearFilters')}: ${f.label}`}
              style={[
                styles.activeChip,
                { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primary },
              ]}
            >
              <Text style={[styles.activeChipText, { color: theme.colors.primary }]} numberOfLines={1}>
                {f.label}
              </Text>
              <Ionicons name="close" size={14} color={theme.colors.primary} />
            </TouchableOpacity>
          ))}
          {isExpense && payment.untagged > 0 && (
            <Text style={[styles.note, { color: theme.colors.textSecondary }]}>
              {t('paymentMethod.filterUntagged', { count: payment.untagged })}
            </Text>
          )}
        </View>
      )}

      {/* One line: checked with the bank, and the total of what is listed */}
      <View style={styles.summaryRow}>
        {isExpense && cleared.total > 0 && (
          <Text style={[styles.summaryText, { color: theme.colors.textSecondary }]} numberOfLines={1}>
            {t('expenses.clearedProgress', { checked: cleared.checked, total: cleared.total })}
          </Text>
        )}
        {isExpense && cleared.canMarkAll && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('expenses.clearedMarkAll')}
            onPress={cleared.markAll}
            hitSlop={10}
          >
            <Ionicons name="checkmark-done-outline" size={20} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
        <Text style={[styles.filterTotal, { color: theme.colors.textPrimary }]} numberOfLines={1}>
          {filteredTotal === null ? '—' : formatCurrency(filteredTotal, baseCurrency)}
        </Text>
      </View>

      {/* H6: the picked merchant has look-alike names — offer the merge sheet. */}
      {isExpense && hasMerchants && (
        <MerchantVariantHint
          picked={expenseFilters.merchants}
          containerStyle={styles.hintWrapper}
          suppressed={merchantHintSuppressed}
          onMerged={(sources, target) =>
            setExpenseFilters({ merchants: replaceMergedMerchants(expenseFilters.merchants, sources, target) })
          }
        />
      )}

      {/* Month/Year Navigator (visible when dateRange === 'custom') */}
      {currentFilters.dateRange === 'custom' && (
        <View style={styles.monthNav}>
          <TouchableOpacity
            accessibilityRole="button" accessibilityLabel={t('a11y.previous')}
            onPress={goPrevMonth}
            style={[styles.monthNavBtn, { backgroundColor: theme.colors.surfaceSecondary }]}
          >
            <Ionicons name="chevron-back" size={22} color={theme.colors.primary} />
          </TouchableOpacity>
          <Text style={[styles.monthNavLabel, { color: theme.colors.textPrimary }]}>
            {t(`analytics.months.${MONTH_KEYS[customMonth]}` as any)} {customYear}
          </Text>
          <TouchableOpacity
            accessibilityRole="button" accessibilityLabel={t('a11y.next')}
            onPress={goNextMonth}
            style={[styles.monthNavBtn, { backgroundColor: theme.colors.surfaceSecondary }]}
          >
            <Ionicons name="chevron-forward" size={22} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>
      )}

      <ExpenseFilterSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        isExpense={isExpense}
        categories={categories}
        categoryId={currentFilters.categoryId}
        categoryText={categoryText}
        onCategory={(categoryId) => setCurrentFilters({ categoryId })}
        merchantList={merchantList}
        merchants={expenseFilters.merchants}
        onMerchants={(merchants) => setExpenseFilters({ merchants })}
        payment={payment}
        uncheckedOnly={!!expenseFilters.uncheckedOnly}
        recurringOnly={!!expenseFilters.recurringOnly}
        onToggle={setExpenseFilters}
        activeCount={activeCount}
        onClearAll={clearAll}
        sort={sort}
        onSort={onSort}
      />
    </>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingVertical: 6,
    gap: 8,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 24,
    borderWidth: 1,
  },
  periodScroll: {
    flexGrow: 1,
    flexShrink: 1,
  },
  periodRow: {
    flexDirection: 'row',
    paddingRight: 16,
    gap: 8,
  },
  periodChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 24,
    borderWidth: 1,
  },
  periodChipText: {
    fontSize: 13,
    fontFamily: fontFamilies.medium,
  },
  activeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  activeChipText: {
    fontSize: 13,
    fontFamily: fontFamilies.medium,
    flexShrink: 1,
  },
  note: {
    fontSize: 13,
    fontFamily: fontFamilies.regular,
    flexShrink: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    minHeight: 26,
  },
  summaryText: {
    fontSize: 13,
    fontFamily: fontFamilies.regular,
    flexShrink: 1,
  },
  filterTotal: {
    marginLeft: 'auto',
    paddingLeft: 8,
    fontSize: 15,
    fontFamily: fontFamilies.bold,
    flexShrink: 0,
  },
  hintWrapper: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 12,
  },
  monthNavBtn: {
    padding: 8,
    borderRadius: 12,
  },
  monthNavLabel: {
    fontSize: 15,
    fontFamily: fontFamilies.medium,
    minWidth: 120,
    textAlign: 'center',
  },
});
