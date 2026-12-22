import React, { useMemo, useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Loan } from '@budget/shared-types';
import { useStyles } from '@/theme';
import { overpaymentEffect, parseLoanNumber } from '@/features/loans/amortization';
import { loanDate, loanDuration, loanMoney } from '@/features/loans/loanText';
import { LoanChips } from './LoanChips';
import { createLoanStyles } from './loanStyles';

/** Shares of the instalment offered as one-tap overpayments, rounded to tens. */
const QUICK_SHARES = [0.1, 0.25, 0.5];

export function OverpaymentCard({ loan, instalment, today }: { loan: Loan; instalment: number; today: string }) {
  const { t } = useTranslation();
  const styles = useStyles(createLoanStyles);
  const [extra, setExtra] = useState('');
  const amount = parseLoanNumber(extra);
  const effect = useMemo(() => overpaymentEffect(loan, amount, today), [loan, amount, today]);
  const quick = [...new Set(QUICK_SHARES.map((s) => String(Math.max(10, Math.round((instalment * s) / 10) * 10))))];

  return (
    <View style={styles.card}>
      <Text style={styles.name}>{t('loans.overpayTitle')}</Text>
      <TextInput
        style={styles.input}
        value={extra}
        onChangeText={setExtra}
        keyboardType="decimal-pad"
        placeholder="0"
        accessibilityLabel={t('loans.overpayTitle')}
      />
      <LoanChips options={quick} value={extra} label={(v) => `+${loanMoney(Number(v), loan.currencyCode)}`} onChange={setExtra} />
      {amount > 0 && effect.payoffDate && (
        <Text style={styles.label}>
          {t(effect.monthsSaved > 0 ? 'loans.overpayResult' : 'loans.overpayInterestOnly', {
            duration: loanDuration(effect.monthsSaved, t),
            interest: loanMoney(effect.interestSaved, loan.currencyCode),
            date: loanDate(effect.payoffDate),
          })}
        </Text>
      )}
    </View>
  );
}
