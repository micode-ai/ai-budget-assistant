import React, { useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Loan } from '@budget/shared-types';
import { useStyles } from '@/theme';
import { useLoanStore } from '@/stores/loanStore';
import { Button } from '@/components/shared/Button';
import { showAlert } from '@/utils/alert';
import { parseLoanNumber } from '@/features/loans/amortization';
import { loanDate } from '@/features/loans/loanText';
import { createLoanStyles } from './loanStyles';

/** The schedule is an estimate; this replaces its balance with what the bank says today. */
export function TrueUpCard({ loan, today }: { loan: Loan; today: string }) {
  const { t } = useTranslation();
  const styles = useStyles(createLoanStyles);
  const updateLoan = useLoanStore((s) => s.updateLoan);
  const [balance, setBalance] = useState('');
  const [saving, setSaving] = useState(false);

  const apply = async (value: number | null) => {
    setSaving(true);
    try {
      await updateLoan(loan.id, { balanceOverride: value, balanceAsOf: value === null ? null : today });
      setBalance('');
    } catch (e) {
      showAlert(t('common.error'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    const value = parseLoanNumber(balance);
    if (!(value >= 0)) showAlert(t('common.error'), t('loans.errorBalance'));
    else apply(value);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.name}>{t('loans.trueUpTitle')}</Text>
      <Text style={styles.caption}>
        {loan.balanceAsOf ? t('loans.trueUpSince', { date: loanDate(loan.balanceAsOf) }) : t('loans.trueUpHint')}
      </Text>
      <TextInput
        style={styles.input}
        value={balance}
        onChangeText={setBalance}
        keyboardType="decimal-pad"
        accessibilityLabel={t('loans.trueUpTitle')}
      />
      <Button label={t('loans.trueUpSave')} size="sm" onPress={save} loading={saving} disabled={!balance.trim()} />
      {loan.balanceAsOf && (
        <Button label={t('loans.trueUpClear')} size="sm" variant="secondary" onPress={() => apply(null)} disabled={saving} />
      )}
    </View>
  );
}
