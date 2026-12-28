import { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { RecurringEndFields } from '@/components/expenses/RecurringEndFields';
import { Button } from '@/components/shared/Button';
import { resolveSeriesEnd } from '@/features/expenses/recurringEnd';
import { seriesStatus } from '@/features/expenses/seriesStatus';
import { useRecurringExpenseFields } from '@/hooks/useRecurringExpenseFields';
import { getIntlLocale } from '@/i18n';
import { useExpenseStore } from '@/stores/expenseStore';
import { useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { showAlert } from '@/utils/alert';
import { fromDateInputValue } from '@/utils/dateInput';
import { formatDate } from '@budget/shared-utils';
import type { Expense } from '@budget/shared-types';

interface Props {
  expense: Expense;
  canEdit: boolean;
}

/** What is left of a series, and the editor for its end (ABA-1068). Phone and desktop. */
export function RecurringSeriesEnd({ expense, canEdit }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const expenses = useExpenseStore((s) => s.expenses);
  const setRecurringEnd = useExpenseStore((s) => s.setRecurringEnd);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fields = useRecurringExpenseFields();

  const { anchor, endsOn, left } = seriesStatus(expense, expenses, new Date());
  const period = expense.recurringPeriod ?? 'monthly';
  const endDate = endsOn ? fromDateInputValue(endsOn, new Date(2000, 0, 1, 12)) : null;

  let status = t('recurring.endsNeverStatus');
  if (endDate) {
    const date = formatDate(endDate, undefined, getIntlLocale());
    status = left ? t('recurring.paymentsLeft', { left, date }) : t('recurring.seriesEnded', { date });
  }

  const open = () => {
    fields.setEndsMode(endDate ? 'date' : 'never');
    fields.setEndsDate(endDate ?? new Date());
    fields.setEndsCount('');
    setIsEditing(true);
  };

  const save = async () => {
    const next = resolveSeriesEnd(fields, anchor, period, 0);
    if (next === undefined) {
      showAlert(t('common.error'), t('recurring.endsCountInvalid'));
      return;
    }
    setIsSaving(true);
    try {
      await setRecurringEnd(expense.id, next);
      setIsEditing(false);
    } catch {
      showAlert(t('common.error'), t('errors.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View>
      <View style={styles.statusRow}>
        <Text style={styles.status}>{status}</Text>
        {canEdit && !isEditing && (
          <TouchableOpacity onPress={open} accessibilityRole="button">
            <Text style={styles.change}>{t('recurring.changeEnd')}</Text>
          </TouchableOpacity>
        )}
      </View>
      {canEdit && isEditing && (
        <View style={styles.editor}>
          <RecurringEndFields {...fields} minimumDate={new Date()} countLabel={t('recurring.endsCountLeft')} />
          <View style={styles.actions}>
            <Button label={t('common.cancel')} size="sm" variant="secondary" onPress={() => setIsEditing(false)} />
            <Button label={t('common.save')} size="sm" onPress={save} loading={isSaving} />
          </View>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  statusRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
  },
  status: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: theme.colors.textPrimary,
  },
  change: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    color: theme.colors.primary,
    paddingVertical: theme.spacing[1],
  },
  editor: {
    gap: theme.spacing[3],
  },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing[2],
  },
});
