import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Modal, StyleSheet } from 'react-native';
import type { Expense } from '@budget/shared-types';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { getIntlLocale } from '@/i18n';
import { transactionDay } from '@/features/analytics/localDayKey';
import { usePaymentFilter } from '@/features/expenses/usePaymentFilter';

/**
 * The "Paid by" list filter on the desktop transactions screen (the phone has it in
 * `ExpenseFilterSheet`). Draws nothing
 * until at least one expense carries a method. With a filter on it also says how many expenses of
 * the same period have no method, so the total is not read as complete.
 */
export function PaymentFilterBar({ narrow }: { narrow?: (list: Expense[]) => Expense[] }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const { payment, setPayment, options, selectedLabel, available, untagged, dayRange, clearDayRange } =
    usePaymentFilter(narrow);

  if (!available && !dayRange) return null;

  const tint = payment ? theme.colors.primary : theme.colors.textSecondary;
  const formatDay = (day: string) =>
    transactionDay(day).toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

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
            onPress={clearDayRange}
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
                    setPayment(o.value);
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
