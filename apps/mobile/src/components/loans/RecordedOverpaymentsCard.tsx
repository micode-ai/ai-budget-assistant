import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Loan, LoanOverpayment, LoanOverpaymentCandidate, LoanRateKeep } from '@budget/shared-types';
import { useStyles } from '@/theme';
import { useLoanStore } from '@/stores/loanStore';
import { api } from '@/services/api';
import { DatePicker } from '@/components/DatePicker';
import { Button } from '@/components/shared/Button';
import { showAlert } from '@/utils/alert';
import { overpaymentHistory, parseLoanNumber } from '@/features/loans/amortization';
import { loanDate, loanDuration, loanMoney } from '@/features/loans/loanText';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import { LoanChips } from './LoanChips';
import { createLoanStyles } from './loanStyles';

// 'instalment' kept means a shorter term; it is the usual choice, so it goes first.
const KEEP: readonly LoanRateKeep[] = ['instalment', 'term'];

/** Money really paid on top of the instalments, and what each payment saved. */
export function RecordedOverpaymentsCard({ loan, today, canEdit }: { loan: Loan; today: string; canEdit: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles(createLoanStyles);
  const updateLoan = useLoanStore((s) => s.updateLoan);
  const [text, setText] = useState('');
  const [date, setDate] = useState(today);
  const [keep, setKeep] = useState<LoanRateKeep>('instalment');
  const [candidates, setCandidates] = useState<LoanOverpaymentCandidate[]>([]);
  const [expenseId, setExpenseId] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const history = useMemo(() => overpaymentHistory(loan), [loan]);
  const overpayments = loan.overpayments ?? [];
  const amount = parseLoanNumber(text);

  useEffect(() => {
    setCandidates([]);
    setExpenseId(null);
    if (!canEdit || !(amount > 0)) return;
    let stale = false;
    const timer = setTimeout(() => {
      // Only an offer: a failed lookup shows nothing and the payment can still be recorded.
      api
        .getLoanOverpaymentCandidates(loan.id, date, amount)
        .then((found) => !stale && setCandidates(found))
        .catch((e) => console.warn('[loans] overpayment candidates', e));
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [loan.id, date, amount, canEdit]);

  const store = async (next: LoanOverpayment[]) => {
    setSaving(true);
    try {
      await updateLoan(loan.id, { overpayments: next });
      setText('');
    } catch (e) {
      showAlert(t('common.error'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    if (!(amount > 0)) showAlert(t('common.error'), t('loans.errorPaidAmount'));
    else if (date < loan.startDate || date > today) showAlert(t('common.error'), t('loans.errorPaidDate'));
    else store([...overpayments, { date, amount, keep, expenseId }]);
  };

  const money = (value: number) => loanMoney(value, loan.currencyCode);
  const describe = (o: LoanOverpayment) => t('loans.paidRow', { amount: money(o.amount), date: loanDate(o.date) });
  const saved = (interestSaved: number, monthsSaved: number) =>
    t(monthsSaved > 0 ? 'loans.paidSavedMonths' : 'loans.paidSaved', {
      interest: money(interestSaved),
      duration: loanDuration(monthsSaved, t),
    });

  const confirmRemove = (overpayment: LoanOverpayment) =>
    showAlert(t('common.delete'), describe(overpayment), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => store(overpayments.filter((o) => o !== overpayment)),
      },
    ]);

  return (
    <View style={styles.card}>
      <Text style={styles.name}>{t('loans.paidTitle')}</Text>
      {history.records.map(({ overpayment, interestSaved, monthsSaved }, index) => (
        <View key={index} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>{describe(overpayment)}</Text>
            <Text style={styles.caption}>{t(`loans.paidKeep.${overpayment.keep}`)}</Text>
            <Text style={styles.caption}>{saved(interestSaved, monthsSaved)}</Text>
            {!!overpayment.expenseId && <Text style={styles.caption}>{t('loans.paidLinked')}</Text>}
          </View>
          {canEdit && (
            <Button label={t('common.delete')} size="sm" variant="secondary" onPress={() => confirmRemove(overpayment)} disabled={saving} />
          )}
        </View>
      ))}
      {history.records.length > 1 && (
        <Text style={styles.value}>
          {t('loans.paidTotal')}: {saved(history.interestSaved, history.monthsSaved)}
        </Text>
      )}

      {canEdit && (
        <>
          <Text style={styles.caption}>{t('loans.paidHint')}</Text>
          <Text style={styles.label}>{t('loans.paidAmount')}</Text>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            accessibilityLabel={t('loans.paidAmount')}
          />
          <Text style={styles.label}>{t('loans.paidDate')}</Text>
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
          <LoanChips options={KEEP} value={keep} label={(k) => t(`loans.paidKeep.${k}`)} onChange={setKeep} />
          {candidates.length > 0 && (
            <>
              <Text style={styles.label}>{t('loans.paidLink')}</Text>
              <LoanChips
                options={candidates.map((c) => c.id)}
                value={expenseId}
                label={(id) => {
                  const found = candidates.find((c) => c.id === id)!;
                  return [found.title, loanDate(found.date)].filter(Boolean).join(' · ');
                }}
                // A second tap takes the link off.
                onChange={(id) => setExpenseId(id === expenseId ? null : id)}
              />
            </>
          )}
          <Button label={t('loans.paidSave')} size="sm" onPress={save} loading={saving} disabled={!text.trim()} />
        </>
      )}
    </View>
  );
}
