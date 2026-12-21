import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { useExpenseStore } from '@/stores/expenseStore';
import { useAccountStore } from '@/stores/accountStore';
import { clearedProgress, uncheckedIds } from '@/features/expenses/clearedMark';
import { showAlert } from '@/utils/alert';
import { useIncomeStore } from '@/stores/incomeStore';
import { getIntlLocale } from '@/i18n';
import { transactionDay } from '@/features/analytics/localDayKey';

/**
 * "12 of 48 checked" counter, "Unchecked only" filter and the bulk tick (ABA-944).
 * Self-contained so the phone and desktop transactions screens share one definition.
 */
export function ClearedBar() {
  const theme = useTheme();
  const { t } = useTranslation();
  const uncheckedOnly = useExpenseStore((s) => !!s.filters.uncheckedOnly);
  const recurringOnly = useExpenseStore((s) => !!s.filters.recurringOnly);
  const setFilters = useExpenseStore((s) => s.setFilters);
  const range = useExpenseStore((s) => s.filters.statementRange);
  const formatDay = (day: string) =>
    transactionDay(day).toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short' });
  const markCleared = useExpenseStore((s) => s.markCleared);
  // Subscribe to the list so the counter follows every tick.
  useExpenseStore((s) => s.expenses);
  useExpenseStore((s) => s.filters);
  const canEdit = useAccountStore((s) => s.canEdit)();
  const periodRows = useExpenseStore.getState().getFilteredExpenses({ ignoreUnchecked: true });
  const { checked, total } = clearedProgress(periodRows);
  // With a statement's dates applied the bar stays, or there would be no way to remove them.
  if (total === 0 && !range) return null;

  const clearRange = () => {
    useIncomeStore.getState().setFilters({ dateRange: 'month' });
    setFilters({ dateRange: 'month', uncheckedOnly: false });
  };

  const onMarkAll = () => {
    const ids = uncheckedIds(periodRows);
    if (!ids) return;
    // showAlert, not Alert.alert: RN's Alert is a no-op on web, where the desktop screen uses this bar.
    showAlert(t('expenses.clearedMarkAllTitle'), t('expenses.clearedMarkAllBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm'), onPress: () => void markCleared(ids) },
    ]);
  };

  return (
    <View style={styles.row}>
      <Text style={[styles.text, { color: theme.colors.textSecondary }]}>
        {t('expenses.clearedProgress', { checked, total })}
      </Text>
      <View style={styles.actions}>
        {range && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            onPress={clearRange}
            style={[styles.chip, styles.rangeChip, { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryLight }]}
          >
            <Text style={[styles.chipText, { color: theme.colors.primary }]}>
              {`${formatDay(range.from)} – ${formatDay(range.to)}`}
            </Text>
            <Ionicons name="close" size={14} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          accessibilityRole="switch"
          accessibilityState={{ checked: uncheckedOnly }}
          onPress={() => setFilters({ uncheckedOnly: !uncheckedOnly })}
          style={[
            styles.chip,
            { borderColor: uncheckedOnly ? theme.colors.primary : theme.colors.border },
            uncheckedOnly && { backgroundColor: theme.colors.primaryLight },
          ]}
        >
          <Text style={[styles.chipText, { color: uncheckedOnly ? theme.colors.primary : theme.colors.textSecondary }]}>
            {t('expenses.clearedUncheckedOnly')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="switch"
          accessibilityState={{ checked: recurringOnly }}
          onPress={() => setFilters({ recurringOnly: !recurringOnly })}
          style={[
            styles.chip,
            { borderColor: recurringOnly ? theme.colors.primary : theme.colors.border },
            recurringOnly && { backgroundColor: theme.colors.primaryLight },
          ]}
        >
          <Text style={[styles.chipText, { color: recurringOnly ? theme.colors.primary : theme.colors.textSecondary }]}>
            {t('expenses.recurringOnly')}
          </Text>
        </TouchableOpacity>
        {canEdit && checked < total && (
          <TouchableOpacity
            accessibilityLabel={t('expenses.clearedMarkAll')}
            onPress={onMarkAll}
            hitSlop={8}
          >
            <Ionicons name="checkmark-done-outline" size={22} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 6 },
  text: { fontSize: 13, fontFamily: fontFamilies.medium },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', flexShrink: 1, gap: 12 },
  rangeChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chip: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 13, fontFamily: fontFamilies.medium },
});
