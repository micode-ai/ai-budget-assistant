import { Text, type StyleProp, type TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { Expense } from '@budget/shared-types';

interface ExpenseAmountNotesProps {
  expense: Pick<Expense, 'discountAmount' | 'depositAmount' | 'paymentMethod' | 'paymentCard' | 'tipAmount' | 'currencyCode'>;
  /** The host's own note style: the phone header and the desktop dialog draw them differently. */
  textStyle: StyleProp<TextStyle>;
}

/**
 * The lines under an expense's amount — discount, deposit, how it was paid, tip. ONE
 * definition for the phone route (`app/expense/[id].tsx`) and the desktop `ExpenseDialog`,
 * which mirrors that header: the payment and tip rows once existed on the phone only, so a
 * method the receipt scan had filled in was invisible on desktop web (ABA-964).
 */
export function ExpenseAmountNotes({ expense, textStyle }: ExpenseAmountNotesProps) {
  const { t } = useTranslation();
  return (
    <>
      {expense.discountAmount != null && expense.discountAmount > 0 && (
        <Text style={textStyle}>
          {t('receipt.discount')}: -{formatCurrency(expense.discountAmount, expense.currencyCode)}
        </Text>
      )}
      {expense.depositAmount != null && expense.depositAmount > 0 && (
        <Text style={textStyle}>
          {t('receipt.deposit')}: {formatCurrency(expense.depositAmount, expense.currencyCode)}
        </Text>
      )}
      {expense.paymentMethod && (
        <Text style={textStyle}>
          {t('paymentMethod.label')}: {t(`paymentMethod.${expense.paymentMethod}`)}
          {expense.paymentCard ? ` · ${expense.paymentCard}` : ''}
        </Text>
      )}
      {expense.tipAmount != null && expense.tipAmount > 0 && (
        <Text style={textStyle}>
          {t('tip.label')}: {formatCurrency(expense.tipAmount, expense.currencyCode)}
        </Text>
      )}
    </>
  );
}
