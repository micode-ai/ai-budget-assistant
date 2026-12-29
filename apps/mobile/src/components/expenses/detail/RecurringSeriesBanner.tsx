import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { useExpenseStore } from '@/stores/expenseStore';
import { showAlert } from '@/utils/alert';
import type { Expense } from '@budget/shared-types';
import { RecurringSeriesEnd } from './RecurringSeriesEnd';

interface Props {
  expense: Expense;
  canEdit: boolean;
}

/**
 * "Part of a recurring series" banner with the period and a Stop Recurring button (ABA-946).
 * Shared by the phone detail route and the desktop expense dialog. showAlert, not Alert.alert:
 * RN's Alert is a no-op on web. Viewers see the banner without the button.
 */
export function RecurringSeriesBanner({ expense, canEdit }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const stopRecurringExpense = useExpenseStore((s) => s.stopRecurringExpense);

  if (!expense.isRecurring || !expense.recurringId) return null;

  const handleStopRecurring = () => {
    showAlert(t('recurring.stopRecurring'), t('recurring.stopRecurringConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('recurring.stopRecurring'),
        style: 'destructive',
        onPress: async () => {
          try {
            await stopRecurringExpense(expense.id);
            showAlert('', t('recurring.stopped'));
          } catch {
            showAlert(t('common.error'), t('errors.saveFailed'));
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconCircle}>
          <Ionicons name="repeat-outline" size={20} color={theme.colors.primary} />
        </View>
        <View style={styles.info}>
          <Text style={styles.title}>{t('recurring.seriesBanner')}</Text>
          {expense.recurringPeriod && (
            <Text style={styles.period}>{t(`recurring.${expense.recurringPeriod}`)}</Text>
          )}
        </View>
      </View>
      <View style={styles.divider} />
      <RecurringSeriesEnd expense={expense} canEdit={canEdit} />
      {canEdit && (
        <Button
          label={t('recurring.stopRecurring')}
          icon="stop-circle-outline"
          variant="secondary"
          size="sm"
          onPress={handleStopRecurring}
        />
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing[4],
    borderRadius: theme.borderRadius.xl,
    marginBottom: theme.spacing[4],
    gap: theme.spacing[3],
  },
  header: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3] },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.primaryLight,
  },
  info: { flex: 1, gap: 2 },
  title: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  period: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  divider: { height: 1, backgroundColor: theme.colors.divider },
});
