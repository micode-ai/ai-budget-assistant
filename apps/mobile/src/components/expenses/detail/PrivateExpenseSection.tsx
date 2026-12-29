import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Expense } from '@budget/shared-types';
import { PrivateExpenseField } from '@/components/expenses/PrivateExpenseField';
import { isHiddenExpense } from '@/features/expenses/privateExpense';
import { useCanMarkPrivate } from '@/features/expenses/useCanMarkPrivate';
import { useAuthStore } from '@/stores/authStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

/** Detail screen and desktop dialog: the author switches privacy; others are told why the row is empty. */
export function PrivateExpenseSection({ expense, canEdit }: { expense: Expense; canEdit: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const userId = useAuthStore((s) => s.user?.id);
  const offered = useCanMarkPrivate();
  const updateExpense = useExpenseStore((s) => s.updateExpense);

  if (isHiddenExpense(expense, userId)) {
    return (
      <View style={styles.notice}>
        <Text style={styles.noticeText}>{t('privateExpense.hiddenNotice')}</Text>
      </View>
    );
  }
  const eligible =
    offered &&
    expense.userId === userId &&
    !expense.isDebt &&
    !expense.isDebtRepayment &&
    !expense.isRecurring &&
    expense.source !== 'group';
  if (!canEdit || !eligible) return null;

  return (
    <View style={styles.field}>
      <PrivateExpenseField
        isPrivate={!!expense.isPrivate}
        privateUntil={expense.privateUntil ?? null}
        onChange={(isPrivate, privateUntil) => void updateExpense(expense.id, { isPrivate, privateUntil })}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  field: { marginBottom: theme.spacing[4] },
  notice: {
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    borderRadius: 12,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  noticeText: {
    fontSize: 13,
    fontFamily: fontFamilies.regular,
    color: theme.colors.textSecondary,
  },
});
