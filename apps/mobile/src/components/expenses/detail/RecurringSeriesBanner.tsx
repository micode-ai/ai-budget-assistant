import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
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
    <View style={styles.recurringBanner}>
      <View style={styles.recurringBannerHeader}>
        <Ionicons name="repeat-outline" size={16} color={theme.colors.primary} />
        <View style={styles.recurringBannerInfo}>
          <Text style={styles.recurringBannerText}>{t('recurring.seriesBanner')}</Text>
          {expense.recurringPeriod && (
            <Text style={styles.recurringBannerPeriod}>
              {t('recurring.seriesPeriod', { period: t(`recurring.${expense.recurringPeriod}`) })}
            </Text>
          )}
        </View>
      </View>
      <RecurringSeriesEnd expense={expense} canEdit={canEdit} />
      {canEdit && (
        <TouchableOpacity onPress={handleStopRecurring} style={styles.recurringStopButton} activeOpacity={0.7}>
          <Text style={styles.recurringStopText} numberOfLines={1}>
            {t('recurring.stopRecurring')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  recurringBanner: {
    backgroundColor: theme.colors.primaryLight || theme.colors.surfaceSecondary,
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    marginTop: theme.spacing[3],
    gap: theme.spacing[3],
  },
  recurringBannerHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  recurringBannerInfo: {
    flex: 1,
  },
  recurringBannerText: {
    fontSize: 14,
    fontFamily: fontFamilies.medium,
    color: theme.colors.primary,
  },
  recurringBannerPeriod: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  recurringStopButton: {
    alignSelf: 'flex-start' as const,
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.danger,
  },
  recurringStopText: {
    fontSize: 13,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.danger,
  },
});
