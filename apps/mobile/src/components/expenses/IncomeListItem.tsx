import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatCurrency, formatDate } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import type { Income } from '@budget/shared-types';
import { useTheme } from '@/theme';
import { useTranslation } from 'react-i18next';
import { groupTransactionMark } from '@/features/groups/groupBudgetMirror';
import { fontFamilies } from '@/theme/typography';
import { useHomeEquivalent } from '@/hooks/useHomeEquivalent';
import { useHasIncomeDocument } from '@/hooks/useIncomeDocumentMarks';
import { CommentCountBadge } from '@/components/transactionComments/CommentCountBadge';

interface Props {
  item: Income;
  onLongPress: (item: Income) => void;
}

export function IncomeListItem({ item, onLongPress }: Props) {
  const theme = useTheme();
  const homeEquivalentLine = useHomeEquivalent()(item.amount, item.currencyCode);
  const { t } = useTranslation();
  const hasDocument = useHasIncomeDocument(item);
  // ABA-661: a settlement I received, linked to its group leg, so it is left out of income totals.
  const linked = groupTransactionMark(item, 'income') === 'linked';

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: theme.colors.surface, ...theme.shadows.sm as any }]}
      onPress={() => router.push(`/income/${item.id}`)}
      onLongPress={() => onLongPress(item)}
      delayLongPress={400}
    >
      <View style={[styles.icon, { backgroundColor: theme.colors.success + '18' }]}>
        <Ionicons name={linked ? 'link-outline' : 'trending-up-outline'} size={24} color={theme.colors.success} />
      </View>
      <View style={styles.details}>
        <View style={styles.descriptionLine}>
          <Text style={[styles.description, { color: theme.colors.textPrimary }]} numberOfLines={1}>
            {item.description || 'Income'}
          </Text>
          {hasDocument && (
            <Ionicons
              name="attach-outline"
              size={16}
              color={theme.colors.textTertiary}
              accessibilityLabel={t('incomeDocuments.rowLabel')}
            />
          )}
        </View>
        <Text style={[styles.date, { color: theme.colors.textTertiary }]}>
          {formatDate(item.date, undefined, getIntlLocale())}
        </Text>
        {linked && (
          <Text style={[styles.badge, { color: theme.colors.textTertiary }]}>{t('groupBudget.badgeLinked')}</Text>
        )}
        <CommentCountBadge entityType="income" item={item} />
      </View>
      <View style={styles.amountColumn}>
        <Text style={[styles.amount, { color: theme.colors.success }]}>
          +{formatCurrency(item.amount, item.currencyCode)}
        </Text>
        {homeEquivalentLine ? (
          <Text style={[styles.homeEquivalent, { color: theme.colors.textTertiary }]} numberOfLines={1}>
            {homeEquivalentLine}
          </Text>
        ) : null}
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
  descriptionLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  description: {
    flexShrink: 1,
    fontSize: 15,
    fontFamily: fontFamilies.medium,
    marginBottom: 2,
  },
  date: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  badge: {
    fontSize: 11,
    fontFamily: fontFamilies.semiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2,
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
