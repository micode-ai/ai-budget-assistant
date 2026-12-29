import React from 'react';
import { View, Text, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { InstallmentPlan } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { planTitle } from '@/features/installments/servicePlan';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { toDateInputValue } from '@/utils/dateInput';
import {
  formatPlanDate,
  isPaymentOverdue,
  nextPendingPayment,
  paidCount,
  paidRatio,
} from '@/features/installments/installmentDisplay';

interface Props {
  plan: InstallmentPlan;
  onPress: (plan: InstallmentPlan) => void;
  style?: StyleProp<ViewStyle>;
}

/** One plan in the Debts screen card — the same row on the phone and in the desktop grid. */
export function InstallmentPlanRow({ plan, onPress, style }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const next = nextPendingPayment(plan);
  const overdue = next ? isPaymentOverdue(next, toDateInputValue(new Date())) : false;
  const active = plan.status === 'active';

  return (
    <TouchableOpacity
      style={[styles.row, style]}
      activeOpacity={0.7}
      onPress={() => onPress(plan)}
      accessibilityRole="button"
      accessibilityLabel={planTitle(plan.name, plan.service, t)}
    >
      <View style={styles.topLine}>
        <Text style={styles.name} numberOfLines={1}>
          {planTitle(plan.name, plan.service, t)}
        </Text>
        <Text style={styles.remaining} numberOfLines={1}>
          {active
            ? t('installments.remaining', { amount: formatCurrency(plan.remainingAmount, plan.currencyCode) })
            : formatCurrency(plan.totalAmount, plan.currencyCode)}
        </Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${Math.round(paidRatio(plan) * 100)}%`, backgroundColor: active ? theme.colors.primary : theme.colors.textTertiary },
          ]}
        />
      </View>
      <View style={styles.bottomLine}>
        <Text style={styles.meta}>
          {t('installments.paidOf', { paid: paidCount(plan), total: plan.paymentCount })}
        </Text>
        {active && next ? (
          <View style={styles.nextWrap}>
            {overdue ? <Ionicons name="alert-circle" size={14} color={theme.colors.danger} /> : null}
            <Text style={[styles.meta, overdue && styles.overdue]} numberOfLines={1}>
              {t('installments.next', {
                amount: formatCurrency(next.amount, plan.currencyCode),
                date: formatPlanDate(next.dueDate, locale),
              })}
            </Text>
          </View>
        ) : (
          <Text style={styles.meta}>{t(`installments.status.${plan.status}`)}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    paddingVertical: theme.spacing[3],
    gap: theme.spacing[2],
  },
  topLine: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  name: {
    ...theme.textStyles.bodyLargeMedium,
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  remaining: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.progressTrack,
    overflow: 'hidden' as const,
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
  bottomLine: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  nextWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    flexShrink: 1,
  },
  meta: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  overdue: {
    color: theme.colors.danger,
  },
});
