import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { formatPlanDay } from '@/features/plan/planSummaries';
import { PLAN_SECTION_ACTIONS } from '@/features/plan/planSections';
import type { PlanDebts } from '@/features/plan/usePlanScreenData';
import { useStyles, type Theme } from '@/theme';
import { PlanRow } from '../PlanSection';

/**
 * Debts and instalments: what is owed each way (in the display currency, converted as on the
 * debts screen) and the nearest payment due, debt or instalment, overdue first.
 */
export function DebtsSummary({ debts }: { debts: PlanDebts }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const { overview, currencyCode, next } = debts;
  const openDebts = () => router.push(PLAN_SECTION_ACTIONS.debts.seeAll);

  return (
    <>
      <TouchableOpacity style={styles.totals} onPress={openDebts} activeOpacity={0.7} accessibilityRole="button">
        <View style={styles.total}>
          <Text style={styles.totalLabel}>{t('plan.debts.owedToYou')}</Text>
          <Text style={[styles.totalValue, styles.positive]} numberOfLines={1}>
            {formatCurrency(overview.owedToYou, currencyCode)}
          </Text>
        </View>
        <View style={styles.total}>
          <Text style={styles.totalLabel}>{t('plan.debts.youOwe')}</Text>
          <Text style={[styles.totalValue, styles.negative]} numberOfLines={1}>
            {formatCurrency(overview.youOwe, currencyCode)}
          </Text>
        </View>
      </TouchableOpacity>
      {next && (
        <PlanRow
          title={next.name}
          value={formatCurrency(next.amount, next.currencyCode)}
          caption={`${t('plan.debts.next')} · ${formatPlanDay(next.date, getIntlLocale())}${
            next.overdue ? ` · ${t('installments.overdue')}` : ''
          }`}
          captionTone={next.overdue ? 'danger' : 'default'}
          onPress={() => router.push(next.href)}
        />
      )}
    </>
  );
}

const createStyles = (theme: Theme) => ({
  totals: { flexDirection: 'row' as const, gap: theme.spacing[3], paddingVertical: theme.spacing[1] },
  total: { flex: 1, gap: theme.spacing[0.5] },
  totalLabel: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  totalValue: { ...theme.textStyles.bodyLargeSemiBold },
  positive: { color: theme.colors.success },
  negative: { color: theme.colors.danger },
});
