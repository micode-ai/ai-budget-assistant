import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Modal, StyleSheet } from 'react-native';
import type { Expense } from '@budget/shared-types';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { getIntlLocale } from '@/i18n';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { transactionDay } from '@/features/analytics/localDayKey';
import { PAYMENT_METHOD_OPTIONS } from '@/features/expenses/paymentMethod';
import { cardOptions, countUntagged, type PaymentFilterValue } from '@/features/expenses/paymentFilter';

/**
 * The "Paid by" list filter, shared by the phone and desktop transactions screens. Draws nothing
 * until at least one expense carries a method. With a filter on it also says how many expenses of
 * the same period have no method, so the total is not read as complete.
 */
export function PaymentFilterBar({ narrow }: { narrow?: (list: Expense[]) => Expense[] }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const expenses = useExpenseStore((s) => s.expenses);
  const payment = useExpenseStore((s) => s.filters.payment ?? null);
  const dayRange = useExpenseStore((s) => s.filters.dayRange);
  // The untagged count follows every other filter.
  useExpenseStore((s) => s.filters);
  const setFilters = useExpenseStore((s) => s.setFilters);

  const live = useMemo(() => expenses.filter((e) => !e.isDeleted), [expenses]);
  const cards = useMemo(() => cardOptions(live), [live]);
  const anyTagged = useMemo(() => live.some((e) => !!e.paymentMethod), [live]);

  if (!anyTagged && !payment && !dayRange) return null;

  const untagged =
    payment && payment !== 'unspecified'
      ? countUntagged(
          (narrow ?? ((list: Expense[]) => list))(
            useExpenseStore.getState().getFilteredExpenses({ ignorePayment: true }),
          ),
        )
      : 0;

  const options: { value: PaymentFilterValue | null; label: string }[] = [
    { value: null, label: t('paymentMethod.filterAll') },
    ...PAYMENT_METHOD_OPTIONS.map((m) => ({ value: m, label: t(`paymentMethod.${m}`) })),
    ...cards,
    { value: 'unspecified' as const, label: t('paymentMethod.unspecified') },
  ];
  const selectedLabel = payment
    ? (options.find((o) => o.value === payment)?.label ?? t('paymentMethod.card'))
    : t('paymentMethod.filterAll');
  const tint = payment ? theme.colors.primary : theme.colors.textSecondary;

  const formatDay = (day: string) =>
    transactionDay(day).toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
  const clearRange = () => {
    useIncomeStore.getState().setFilters({ dateRange: 'month' });
    setFilters({ dateRange: 'month' });
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`${t('paymentMethod.label')}: ${selectedLabel}`}
          onPress={() => setOpen(true)}
          style={[
            styles.chip,
            { borderColor: payment ? theme.colors.primary : theme.colors.border },
            !!payment && { backgroundColor: theme.colors.primaryLight },
          ]}
        >
          <Ionicons name="card-outline" size={14} color={tint} />
          <Text style={[styles.chipText, { color: tint }]} numberOfLines={1}>
            {selectedLabel}
          </Text>
          <Ionicons name="chevron-down" size={14} color={tint} />
        </TouchableOpacity>
        {dayRange && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            onPress={clearRange}
            style={[styles.chip, { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryLight }]}
          >
            <Text style={[styles.chipText, { color: theme.colors.primary }]}>
              {`${formatDay(dayRange.from)} – ${formatDay(dayRange.to)}`}
            </Text>
            <Ionicons name="close" size={14} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
        {untagged > 0 && (
          <Text style={[styles.note, { color: theme.colors.textSecondary }]}>
            {t('paymentMethod.filterUntagged', { count: untagged })}
          </Text>
        )}
      </View>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={[styles.sheet, { backgroundColor: theme.colors.surface, paddingBottom: 20 + insets.bottom }]}>
            <Text style={[styles.title, { color: theme.colors.textPrimary }]}>{t('paymentMethod.label')}</Text>
            <ScrollView style={styles.scroll}>
              {options.map((o) => (
                <TouchableOpacity
                  key={o.value ?? 'all'}
                  accessibilityRole="button"
                  accessibilityState={{ selected: o.value === payment }}
                  style={[styles.option, { borderBottomColor: theme.colors.divider }]}
                  onPress={() => {
                    setFilters({ payment: o.value });
                    setOpen(false);
                  }}
                >
                  <Text style={[styles.optionText, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                    {o.label}
                  </Text>
                  {o.value === payment && <Ionicons name="checkmark" size={18} color={theme.colors.primary} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { paddingHorizontal: 16, paddingVertical: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipText: { fontSize: 13, fontFamily: fontFamilies.medium },
  note: { fontSize: 13, fontFamily: fontFamilies.regular, flexShrink: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 480, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  title: { fontSize: 16, fontFamily: fontFamilies.semiBold, marginBottom: 8 },
  scroll: { maxHeight: 360 },
  option: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  optionText: { flex: 1, fontSize: 15, fontFamily: fontFamilies.regular, marginRight: 8 },
});
