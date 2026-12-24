import { View, Text, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { ShoppingListItem } from '@budget/shared-types';
import {
  computeBudgetCapStatus,
  computeShoppingListTotals,
} from '@/features/shopping-list/listTotals';
import { useTheme, useStyles, type Theme } from '@/theme';

interface ShoppingTotalsCardProps {
  items: ShoppingListItem[];
  budgetCap: number | null;
  currency: string;
  /** Absent for a member who may not edit the cap. */
  onEditBudgetCap?: () => void;
}

/** Budget-cap and price totals above the items. Draws nothing when there is nothing to say. */
export function ShoppingTotalsCard({
  items,
  budgetCap,
  currency,
  onEditBudgetCap,
}: ShoppingTotalsCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const totals = computeShoppingListTotals(items);
  const capStatus = computeBudgetCapStatus(items, budgetCap);
  if (!totals.hasAnyPrice && !capStatus && !onEditBudgetCap) return null;

  return (
    <View style={styles.totalsCard} accessibilityRole="summary">
      {capStatus && (
        <View style={styles.totalsRow} accessibilityLiveRegion="polite">
          <Text style={styles.totalsLabel}>
            {t(capStatus.left < 0 ? 'shoppingList.budgetOver' : 'shoppingList.budgetLeft', {
              cap: formatCurrency(budgetCap ?? 0, currency),
            })}
          </Text>
          <Text
            style={[
              styles.totalsValue,
              capStatus.level === 'warn' && { color: theme.colors.warning },
              capStatus.level === 'over' && { color: theme.colors.danger },
            ]}
          >
            {formatCurrency(Math.abs(capStatus.left), currency)}
          </Text>
        </View>
      )}
      {capStatus && capStatus.partial && (
        <Text style={styles.totalsNote}>{t('shoppingList.budgetPartial')}</Text>
      )}
      {totals.hasAnyPrice && (
        <View style={styles.totalsRow}>
          <Text style={styles.totalsLabel}>{t('shoppingList.totalRemaining')}</Text>
          <Text style={styles.totalsValue}>{formatCurrency(totals.remaining, currency)}</Text>
        </View>
      )}
      {totals.hasAnyPrice && totals.remaining !== totals.total && (
        <View style={styles.totalsRow}>
          <Text style={styles.totalsSubLabel}>{t('shoppingList.totalAll')}</Text>
          <Text style={styles.totalsSubValue}>{formatCurrency(totals.total, currency)}</Text>
        </View>
      )}
      {onEditBudgetCap && (
        <TouchableOpacity accessibilityRole="button" onPress={onEditBudgetCap}>
          <Text style={[styles.totalsNote, { color: theme.colors.primary }]}>
            {t(budgetCap == null ? 'shoppingList.budgetSet' : 'shoppingList.budgetEdit')}
          </Text>
        </TouchableOpacity>
      )}
      {totals.unpricedCount > 0 && (
        <Text style={styles.totalsNote}>
          {t('shoppingList.unpricedCount', { count: totals.unpricedCount })}
        </Text>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  totalsCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    marginBottom: theme.spacing[3],
    gap: theme.spacing[1],
  },
  totalsRow: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
  },
  totalsLabel: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, flexShrink: 1 },
  totalsValue: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  totalsSubLabel: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, flexShrink: 1 },
  totalsSubValue: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  totalsNote: { ...theme.textStyles.bodySm, color: theme.colors.textTertiary },
});
