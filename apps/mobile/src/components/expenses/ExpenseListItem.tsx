import { HIDDEN_AMOUNT, isHiddenExpense } from '@/features/expenses/privateExpense';
import { useAuthStore } from '@/stores/authStore';
import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatCurrency, formatDate } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { useTranslation } from 'react-i18next';
import type { Expense } from '@budget/shared-types';
import { useTheme } from '@/theme';
import { merchantBesideTitle } from '@/features/expenses/merchantBesideTitle';
import { groupTransactionMark } from '@/features/groups/groupBudgetMirror';
import { fontFamilies } from '@/theme/typography';
import { useExpenseStore } from '@/stores/expenseStore';
import { useAccountStore } from '@/stores/accountStore';
import { useHomeEquivalent } from '@/hooks/useHomeEquivalent';
import { CommentCountBadge } from '@/components/transactionComments/CommentCountBadge';

interface Props {
  item: Expense;
  isMultiSelect: boolean;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onLongPress: (item: Expense) => void;
}

export function ExpenseListItem({ item, isMultiSelect, isSelected, onToggleSelect, onLongPress }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  // ABA-661: a budget-mirror share row, or a payment linked to a group leg (left out of totals).
  const groupMark = groupTransactionMark(item, 'expense');
  const canEdit = useAccountStore((s) => s.canEdit)();
  const updateExpense = useExpenseStore((s) => s.updateExpense);
  const cleared = !!item.isCleared;
  const hidden = isHiddenExpense(item, useAuthStore((s) => s.user?.id));
  const merchantLine = merchantBesideTitle(item.description, item.merchant);
  const homeEquivalentLine = useHomeEquivalent()(item.amount, item.currencyCode);

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: theme.colors.surface, ...theme.shadows.sm as any },
        isMultiSelect && isSelected && { backgroundColor: theme.colors.primaryLight },
      ]}
      onPress={() => {
        if (isMultiSelect) {
          onToggleSelect(item.id);
        } else {
          router.push(`/expense/${item.id}`);
        }
      }}
      onLongPress={hidden ? undefined : () => onLongPress(item)}
      delayLongPress={400}
      activeOpacity={0.7}
    >
      {isMultiSelect && (
        <View style={styles.checkboxContainer}>
          <View
            style={[
              styles.checkbox,
              { borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
              isSelected && { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
            ]}
          >
            {isSelected && <Ionicons name="checkmark" size={14} color={theme.colors.textInverse} />}
          </View>
        </View>
      )}
      <View style={[styles.icon, { backgroundColor: theme.colors.surfaceSecondary }]}>
        {item.source === 'ocr' ? (
          <Image
            source={require('../../../assets/icons/scan-receipt.png')}
            style={{ width: 24, height: 24 }}
            resizeMode="contain"
          />
        ) : groupMark === 'share' ? (
          <Ionicons name="people-outline" size={24} color={theme.colors.primary} />
        ) : groupMark === 'linked' ? (
          <Ionicons name="link-outline" size={24} color={theme.colors.textSecondary} />
        ) : item.isSplitReceivable ? (
          <Ionicons name="warning-outline" size={24} color={theme.colors.textSecondary} />
        ) : (
          <Ionicons name="receipt-outline" size={24} color={theme.colors.primary} />
        )}
      </View>
      <View style={styles.details}>
        <View style={styles.descriptionRow}>
          <Text style={[styles.description, styles.descriptionText, { color: theme.colors.textPrimary }]} numberOfLines={1}>
            {hidden ? t('privateExpense.title') : item.description || 'Expense'}
          </Text>
          {item.isRecurring ? (
            <Ionicons
              name="repeat-outline"
              size={14}
              color={theme.colors.textTertiary}
              accessibilityLabel={t('recurring.rowLabel')}
            />
          ) : null}
        </View>
        {/* Date first: a long merchant is what gets cut, never the date. */}
        <Text style={[styles.date, { color: theme.colors.textTertiary }]} numberOfLines={1}>
          {formatDate(item.date, undefined, getIntlLocale())}
          {merchantLine ? <Text style={{ color: theme.colors.textSecondary }}>{` · ${merchantLine}`}</Text> : null}
        </Text>
        {groupMark && (
          <Text style={[styles.sourceBadge, { color: theme.colors.textTertiary }]}>
            {groupMark === 'share' ? t('groupBudget.badgeShare') : t('groupBudget.badgeLinked')}
          </Text>
        )}
        {(item.source === 'import' || item.source === 'notification' || item.source === 'api') && (
          <Text style={[styles.sourceBadge, { color: theme.colors.textTertiary }]}>
            {item.source === 'import'
              ? t('expenseDetail.sourceImport')
              : item.source === 'api'
                ? t('expenseDetail.sourceApi')
                : t('expenseDetail.sourceNotification')}
          </Text>
        )}
        <CommentCountBadge entityType="expense" item={item} />
      </View>
      <View style={styles.amountContainer}>
        {item.isSplitReceivable && groupMark !== 'linked' && (
          <Text style={[styles.receivableBadge, { color: theme.colors.textSecondary }]}>
            {t('expenses.receivable')}
          </Text>
        )}
        <View style={styles.amountColumn}>
          <Text style={[styles.amount, { color: theme.colors.danger }]}>
            {hidden ? HIDDEN_AMOUNT : `-${formatCurrency(item.amount, item.currencyCode)}`}
          </Text>
          {homeEquivalentLine && !hidden ? (
            <Text style={[styles.homeEquivalent, { color: theme.colors.textTertiary }]} numberOfLines={1}>
              {homeEquivalentLine}
            </Text>
          ) : null}
        </View>
        {!isMultiSelect && !item.isPlanned && !hidden && (
          <TouchableOpacity
            accessibilityRole="checkbox"
            accessibilityState={{ checked: cleared, disabled: !canEdit }}
            accessibilityLabel={cleared ? t('expenses.clearedUntoggle') : t('expenses.clearedToggle')}
            disabled={!canEdit}
            hitSlop={10}
            onPress={() => void updateExpense(item.id, { isCleared: !cleared })}
          >
            <Ionicons
              name={cleared ? 'checkmark-circle' : 'ellipse-outline'}
              size={22}
              color={cleared ? theme.colors.success : theme.colors.textTertiary}
            />
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkboxContainer: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  details: {
    flex: 1,
  },
  descriptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  descriptionText: {
    flexShrink: 1,
  },
  description: {
    fontSize: 15,
    fontFamily: fontFamilies.medium,
    marginBottom: 2,
  },
  date: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  sourceBadge: {
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    marginTop: 1,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  receivableBadge: {
    fontSize: 11,
    fontFamily: fontFamilies.semiBold,
    textTransform: 'uppercase',
  },
  amountColumn: {
    alignItems: 'flex-end',
  },
  homeEquivalent: {
    fontSize: 12,
    fontFamily: fontFamilies.regular,
  },
  amount: {
    fontSize: 15,
    fontFamily: fontFamilies.semiBold,
  },
});
