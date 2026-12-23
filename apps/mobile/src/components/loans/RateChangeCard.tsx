import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Loan, LoanRateChange, LoanRateKeep } from '@budget/shared-types';
import { useStyles } from '@/theme';
import { useLoanStore } from '@/stores/loanStore';
import { DatePicker } from '@/components/DatePicker';
import { Button } from '@/components/shared/Button';
import { showAlert } from '@/utils/alert';
import { parseLoanNumber, rateChangeEffects } from '@/features/loans/amortization';
import { loanDate, loanMoney, loanRate } from '@/features/loans/loanText';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import { LoanChips } from './LoanChips';
import { createLoanStyles } from './loanStyles';

const KEEP: readonly LoanRateKeep[] = ['term', 'instalment'];

/** New rates with the date each applies from, and what each did to the instalment or the payoff date. */
export function RateChangeCard({ loan, today, canEdit }: { loan: Loan; today: string; canEdit: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles(createLoanStyles);
  const updateLoan = useLoanStore((s) => s.updateLoan);
  const [rate, setRate] = useState('');
  const [date, setDate] = useState(today);
  const [keep, setKeep] = useState<LoanRateKeep>('term');
  const [showPicker, setShowPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const effects = useMemo(() => rateChangeEffects(loan), [loan]);
  const changes = effects.map((effect) => effect.change);

  const store = async (rateChanges: LoanRateChange[]) => {
    setSaving(true);
    try {
      await updateLoan(loan.id, { rateChanges });
      setRate('');
    } catch (e) {
      showAlert(t('common.error'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    const annualRate = parseLoanNumber(rate, 3);
    if (!(annualRate >= 0 && annualRate <= 100)) showAlert(t('common.error'), t('loans.errorRate'));
    else if (date < loan.startDate) showAlert(t('common.error'), t('loans.errorRateDate'));
    // A second entry for the same date replaces the first.
    else store([...changes.filter((c) => c.date !== date), { date, annualRate, keep }]);
  };

  const describe = (change: LoanRateChange) =>
    t('loans.rateRow', { rate: loanRate(change.annualRate), date: loanDate(change.date) });

  const confirmRemove = (change: LoanRateChange) =>
    showAlert(t('common.delete'), describe(change), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => store(changes.filter((c) => c !== change)) },
    ]);

  return (
    <View style={styles.card}>
      <Text style={styles.name}>{t('loans.rateTitle')}</Text>
      {effects.map(({ change, before, after, payoffBefore, payoffAfter }) => (
        <View key={change.date} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>{describe(change)}</Text>
            {before !== null && after !== null && before !== after && (
              <Text style={styles.caption}>
                {t('loans.rateInstalment', {
                  from: loanMoney(before, loan.currencyCode),
                  to: loanMoney(after, loan.currencyCode),
                })}
              </Text>
            )}
            {payoffBefore && payoffAfter && payoffBefore !== payoffAfter && (
              <Text style={styles.caption}>
                {t('loans.ratePayoff', { from: loanDate(payoffBefore), to: loanDate(payoffAfter) })}
              </Text>
            )}
          </View>
          {canEdit && (
            <Button label={t('common.delete')} size="sm" variant="secondary" onPress={() => confirmRemove(change)} disabled={saving} />
          )}
        </View>
      ))}

      {canEdit && (
        <>
          <Text style={styles.caption}>{t('loans.rateHint')}</Text>
          <Text style={styles.label}>{t('loans.rateNew')}</Text>
          <TextInput
            style={styles.input}
            value={rate}
            onChangeText={setRate}
            keyboardType="decimal-pad"
            accessibilityLabel={t('loans.rateNew')}
          />
          <Text style={styles.label}>{t('loans.rateDate')}</Text>
          <TouchableOpacity style={styles.input} onPress={() => setShowPicker(true)} accessibilityRole="button">
            <Text style={styles.name}>{loanDate(date)}</Text>
          </TouchableOpacity>
          {showPicker && (
            <DatePicker
              value={fromDateInputValue(date, new Date()) ?? new Date()}
              onChange={(selected) => {
                setShowPicker(Platform.OS === 'ios');
                if (selected) setDate(toDateInputValue(selected));
              }}
            />
          )}
          <LoanChips options={KEEP} value={keep} label={(k) => t(`loans.rateKeep.${k}`)} onChange={setKeep} />
          <Button label={t('loans.rateSave')} size="sm" onPress={save} loading={saving} disabled={!rate.trim()} />
        </>
      )}
    </View>
  );
}
