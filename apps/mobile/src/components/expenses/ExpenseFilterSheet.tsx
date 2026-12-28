import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme, type Theme } from '@/theme';
import { SheetDialog } from '@/components/SheetDialog';
import { Button } from '@/components/shared/Button';
import { UNCATEGORIZED_CATEGORY_FILTER } from '@/stores/expenseStore';
import { categoryLabel } from '@/utils/entityLabel';
import type { usePaymentFilter } from '@/features/expenses/usePaymentFilter';
import { SORT_LABEL_KEYS, TRANSACTION_SORTS, type TransactionSort } from '@/features/expenses/amountSort';
import type { Category } from './ExpenseFilterBar';

type IconName = keyof typeof Ionicons.glyphMap;
type Section = 'sort' | 'category' | 'merchant' | 'payment';

interface Props {
  visible: boolean;
  onClose: () => void;
  isExpense: boolean;
  categories: Category[];
  categoryId: string | null;
  categoryText: string;
  onCategory: (id: string | null) => void;
  merchantList: string[];
  merchants: string[];
  onMerchants: (names: string[]) => void;
  payment: ReturnType<typeof usePaymentFilter>;
  uncheckedOnly: boolean;
  recurringOnly: boolean;
  onToggle: (update: { uncheckedOnly?: boolean; recurringOnly?: boolean }) => void;
  activeCount: number;
  onClearAll: () => void;
  sort: TransactionSort;
  onSort: (sort: TransactionSort) => void;
}

/**
 * Every filter of the phone Transactions screen except the period, behind one button so the list
 * gets the height. Sections open in place: a second modal over this one would not open on iOS.
 */
export function ExpenseFilterSheet(p: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState<Section | null>(null);

  useEffect(() => {
    if (!p.visible) setOpen(null);
  }, [p.visible]);

  const section = (id: Section, icon: IconName, label: string, value: string, active: boolean) => (
    <TouchableOpacity
      style={styles.row}
      accessibilityRole="button"
      aria-expanded={open === id}
      onPress={() => setOpen(open === id ? null : id)}
    >
      <Ionicons name={icon} size={20} color={theme.colors.textSecondary} />
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, active && styles.valueActive]} numberOfLines={1}>
        {value}
      </Text>
      <Ionicons name={open === id ? 'chevron-up' : 'chevron-down'} size={16} color={theme.colors.textTertiary} />
    </TouchableOpacity>
  );

  const option = (key: string, label: string, selected: boolean, onPress: () => void, icon?: IconName) => (
    <TouchableOpacity
      key={key}
      style={styles.option}
      accessibilityRole="button"
      aria-selected={selected}
      onPress={onPress}
    >
      {icon && <Ionicons name={icon} size={18} color={selected ? theme.colors.primary : theme.colors.textSecondary} />}
      <Text style={[styles.optionText, selected && styles.valueActive]} numberOfLines={1}>
        {label}
      </Text>
      {selected && <Ionicons name="checkmark" size={18} color={theme.colors.primary} />}
    </TouchableOpacity>
  );

  const toggle = (icon: IconName, label: string, on: boolean, onPress: () => void) => (
    <TouchableOpacity
      style={styles.row}
      accessibilityRole="checkbox"
      aria-checked={on}
      onPress={onPress}
    >
      <Ionicons name={icon} size={20} color={theme.colors.textSecondary} />
      <Text style={[styles.label, styles.toggleLabel]}>{label}</Text>
      <Ionicons
        name={on ? 'checkbox' : 'square-outline'}
        size={22}
        color={on ? theme.colors.primary : theme.colors.textTertiary}
      />
    </TouchableOpacity>
  );

  const pickCategory = (id: string | null) => {
    p.onCategory(id);
    setOpen(null);
  };

  return (
    <SheetDialog visible={p.visible} onClose={p.onClose}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('expenses.filters')}</Text>
        {p.activeCount > 0 && (
          <TouchableOpacity onPress={p.onClearAll} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.clear}>{t('expenses.clearFilters')}</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={{ maxHeight: height * 0.6, flexGrow: 0 }} keyboardShouldPersistTaps="handled">
        {section('sort', 'swap-vertical-outline', t('expenses.sort'), t(SORT_LABEL_KEYS[p.sort]), p.sort !== 'newest')}
        {open === 'sort' && (
          <View style={styles.options}>
            {TRANSACTION_SORTS.map((value) =>
              option(value, t(SORT_LABEL_KEYS[value]), p.sort === value, () => {
                p.onSort(value);
                setOpen(null);
              }),
            )}
          </View>
        )}

        {section('category', 'pricetag-outline', t('expenseDetail.category'), p.categoryText, p.categoryId !== null)}
        {open === 'category' && (
          <View style={styles.options}>
            {option('all', t('expenses.categoryAll'), p.categoryId === null, () => pickCategory(null), 'list-outline')}
            {/* Offered on both tabs: income needs sorting as much as expenses do (ABA-567). */}
            {option(
              'none',
              t('expenses.categoryNone'),
              p.categoryId === UNCATEGORIZED_CATEGORY_FILTER,
              () => pickCategory(UNCATEGORIZED_CATEGORY_FILTER),
              'pricetag-outline',
            )}
            {p.categories.map((c) =>
              option(
                c.id,
                categoryLabel(c),
                p.categoryId === c.id,
                () => pickCategory(c.id),
                (c.icon as IconName) || 'pricetag-outline',
              ),
            )}
          </View>
        )}

        {p.isExpense && (
          <>
            {section(
              'merchant',
              'storefront-outline',
              t('expenses.merchant'),
              p.merchants.length > 0
                ? t('expenses.merchantsSelected', { count: p.merchants.length })
                : t('expenses.merchantAll'),
              p.merchants.length > 0,
            )}
            {open === 'merchant' && (
              <View style={styles.options}>
                {option('all', t('expenses.merchantAll'), p.merchants.length === 0, () => p.onMerchants([]))}
                {p.merchantList.map((m) => {
                  const selected = p.merchants.includes(m);
                  return option(`m:${m}`, m, selected, () =>
                    p.onMerchants(selected ? p.merchants.filter((x) => x !== m) : [...p.merchants, m]),
                  );
                })}
                {p.merchantList.length === 0 && <Text style={styles.empty}>{t('expenses.merchantNone')}</Text>}
              </View>
            )}

            {p.payment.available &&
              section(
                'payment',
                'card-outline',
                t('paymentMethod.label'),
                p.payment.selectedLabel,
                p.payment.payment !== null,
              )}
            {open === 'payment' && (
              <View style={styles.options}>
                {p.payment.options.map((o) =>
                  option(o.value ?? 'all', o.label, o.value === p.payment.payment, () => {
                    p.payment.setPayment(o.value);
                    setOpen(null);
                  }),
                )}
              </View>
            )}

            {toggle('checkmark-done-outline', t('expenses.clearedUncheckedOnly'), p.uncheckedOnly, () =>
              p.onToggle({ uncheckedOnly: !p.uncheckedOnly }),
            )}
            {toggle('repeat-outline', t('expenses.recurringOnly'), p.recurringOnly, () =>
              p.onToggle({ recurringOnly: !p.recurringOnly }),
            )}
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button label={t('common.done')} onPress={p.onClose} />
      </View>
    </SheetDialog>
  );
}

const createStyles = (theme: Theme) => ({
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[2],
  },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  clear: { ...theme.textStyles.bodySmMedium, color: theme.colors.primary },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  label: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  toggleLabel: { flex: 1 },
  value: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    flex: 1,
    textAlign: 'right' as const,
  },
  valueActive: { color: theme.colors.primary },
  options: { backgroundColor: theme.colors.surfaceSecondary, borderRadius: theme.borderRadius.lg },
  option: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    minHeight: 44,
    paddingHorizontal: theme.spacing[4],
  },
  optionText: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, flex: 1 },
  empty: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
    padding: theme.spacing[4],
  },
  footer: { marginTop: theme.spacing[4] },
});
